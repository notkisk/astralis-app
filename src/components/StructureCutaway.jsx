import { useEffect, useMemo, useRef } from 'react'
import { Html, Line, useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { getInteriorConfig } from '../data/interiorConfigs'
import { CUTAWAY_SURFACE_TEXTURES, PLANET_SURFACE_BUMP, PLANET_SURFACE_ROUGHNESS } from '../data/planetVisuals'
import { useSolarStore } from '../store/useSolarStore'
import { createSphericalShellSector } from '../systems/internalStructure/createSphericalSectorGeometry'
import { getInteriorMaterialPreset, getInteriorTextureSet } from '../systems/internalStructure/internalStructureMaterials'

const cutawayAxis = new THREE.Vector3(0, 0, 1)
const upAxis = new THREE.Vector3(0, 1, 0)
const inspectionOffset = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, -0.62, 0.03))

function smoothProgress(value, start, end) {
  return THREE.MathUtils.smoothstep(value, start, end)
}

function useCutawaySurfaceTexture(bodyName) {
  const texture = useTexture(CUTAWAY_SURFACE_TEXTURES[bodyName])
  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 16
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.ClampToEdgeWrapping
    texture.needsUpdate = true
  }, [texture])
  return texture
}

function useLayerMaterials(layer, bodyName, exteriorTexture, isOuterLayer) {
  const materials = useMemo(() => {
    const preset = getInteriorMaterialPreset(layer)
    const surfaceTextures = getInteriorTextureSet(layer, false)
    const cutTextures = getInteriorTextureSet(layer, true)
    const atmosphere = layer.materialType === 'atmosphere'
    const naturallyHot = ['molten-rock', 'liquid-metal', 'plasma'].includes(layer.materialType)
    const common = {
      color: '#ffffff',
      roughness: layer.roughness ?? preset.roughness,
      metalness: layer.metalness ?? preset.metalness,
      transparent: true,
      opacity: 0,
      depthWrite: !atmosphere,
      side: THREE.FrontSide,
      emissive: new THREE.Color(naturallyHot ? layer.emissive : '#000000'),
      emissiveIntensity: 0,
    }
    const exteriorBump = PLANET_SURFACE_BUMP[bodyName]
    const surface = new THREE.MeshStandardMaterial({
      ...common,
      map: isOuterLayer ? exteriorTexture : surfaceTextures.colorMap,
      bumpMap: isOuterLayer && exteriorBump ? exteriorTexture : surfaceTextures.bumpMap,
      bumpScale: isOuterLayer ? exteriorBump ?? 0 : preset.bumpScale * 0.58,
      roughness: isOuterLayer ? PLANET_SURFACE_ROUGHNESS[bodyName] ?? common.roughness : common.roughness,
    })
    const cut = new THREE.MeshStandardMaterial({
      ...common,
      map: cutTextures.colorMap,
      bumpMap: cutTextures.bumpMap,
      bumpScale: preset.bumpScale,
      roughness: Math.min(1, (layer.roughness ?? preset.roughness) + 0.04),
      side: THREE.DoubleSide,
    })
    surface.name = `${layer.id}-curved-surface`
    cut.name = `${layer.id}-exposed-cut-face`
    return [surface, cut]
  }, [bodyName, exteriorTexture, isOuterLayer, layer])

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials])
  return materials
}

function FullBodyPreview({ bodyName, outerLayer, radius, openingRef, texture }) {
  const materialRef = useRef()
  useFrame((_, delta) => {
    if (!materialRef.current) return
    const target = 1 - smoothProgress(openingRef.current, 0.06, 0.44)
    materialRef.current.opacity = THREE.MathUtils.damp(materialRef.current.opacity, target, 10, delta)
  })

  return (
    <mesh scale={radius} raycast={() => null} renderOrder={8}>
      <sphereGeometry args={[1, 72, 48]} />
      <meshStandardMaterial
        ref={materialRef}
        map={texture}
        bumpMap={PLANET_SURFACE_BUMP[bodyName] ? texture : null}
        bumpScale={PLANET_SURFACE_BUMP[bodyName] ?? 0}
        color="#ffffff"
        roughness={PLANET_SURFACE_ROUGHNESS[bodyName] ?? outerLayer.roughness}
        metalness={outerLayer.metalness}
        transparent
        opacity={1}
      />
    </mesh>
  )
}

function LayerLabel({ layer, bodyRadius, index, count, visibleAngle, active, labelsVisible, openingRef }) {
  const cardRef = useRef()
  const lineRef = useRef()
  const missingHalf = (Math.PI * 2 - visibleAngle) / 2
  const averageRadius = bodyRadius * (layer.innerRadius + layer.outerRadius) * 0.5
  const labelY = count === 1 ? 0 : -bodyRadius * 0.52 + (index / (count - 1)) * bodyRadius * 1.04
  const anchorY = THREE.MathUtils.clamp(labelY * 0.23, -averageRadius * 0.58, averageRadius * 0.58)
  const horizontalRadius = Math.sqrt(Math.max(averageRadius * averageRadius - anchorY * anchorY, 0))
  const boundaryAngle = -missingHalf
  const anchor = [horizontalRadius * Math.sin(boundaryAngle), anchorY, horizontalRadius * Math.cos(boundaryAngle)]
  const end = [-bodyRadius * 1.38, labelY, bodyRadius * 0.36]
  const elbow = [end[0] + bodyRadius * 0.28, labelY, anchor[2]]

  useFrame((_, delta) => {
    const threshold = 0.58 + index * 0.035
    const target = labelsVisible ? smoothProgress(openingRef.current, threshold, Math.min(0.98, threshold + 0.24)) : 0
    if (cardRef.current) {
      const current = Number(cardRef.current.dataset.opacity ?? 0)
      const opacity = THREE.MathUtils.damp(current, target, 9, delta)
      cardRef.current.dataset.opacity = String(opacity)
      cardRef.current.style.opacity = opacity
      cardRef.current.style.transform = `translate3d(${Math.round((1 - opacity) * -8)}px, 0, 0)`
    }
    if (lineRef.current?.material) {
      lineRef.current.material.opacity = THREE.MathUtils.damp(lineRef.current.material.opacity, target * (active ? 0.92 : 0.5), 8, delta)
    }
  })

  return (
    <group raycast={() => null}>
      <Line ref={lineRef} points={[anchor, elbow, end]} color={active ? layer.cutColor : '#73cfe2'} lineWidth={active ? 1.45 : 0.8} transparent opacity={0} depthWrite={false} toneMapped={false} />
      <Html position={end} center={false} distanceFactor={3.35} zIndexRange={[10, 20]}>
        <div
          ref={cardRef}
          data-opacity="0"
          data-structure-layer-label={layer.id}
          className={`internal-layer-label pointer-events-none w-56 border-l-2 bg-[#02070d]/96 px-4 py-3 shadow-[0_14px_40px_rgba(0,0,0,.58),0_0_18px_rgba(79,216,255,.08)] backdrop-blur-md ${active ? 'text-white' : 'border-cyan-300/68 text-cyan-50'}`}
          style={{ opacity: 0, borderColor: active ? layer.cutColor : undefined }}
        >
          <p className="text-[12px] font-semibold uppercase tracking-[0.15em] text-white">{layer.name}</p>
          <p className="mt-1.5 text-[12px] leading-5 text-cyan-50/86">{layer.composition}</p>
        </div>
      </Html>
    </group>
  )
}

function LayerBoundary({ layer, bodyRadius, visibleAngle, openingRef, active }) {
  const lineRefs = useRef([])
  const missingHalf = (Math.PI * 2 - visibleAngle) / 2
  const points = useMemo(() => [-missingHalf, missingHalf].map((azimuth) => Array.from({ length: 49 }, (_, pointIndex) => {
    const polar = (pointIndex / 48) * Math.PI
    const sinPolar = Math.sin(polar)
    const radius = bodyRadius * layer.outerRadius * 1.002
    return [
      radius * sinPolar * Math.sin(azimuth),
      radius * Math.cos(polar),
      radius * sinPolar * Math.cos(azimuth),
    ]
  })), [bodyRadius, layer.outerRadius, missingHalf])

  useFrame((_, delta) => {
    const target = smoothProgress(openingRef.current, 0.35, 0.72) * (active ? 0.72 : 0.26)
    lineRefs.current.forEach((line) => {
      if (line?.material) line.material.opacity = THREE.MathUtils.damp(line.material.opacity, target, 8, delta)
    })
  })

  return points.map((linePoints, index) => (
    <Line
      key={`${layer.id}-boundary-${index}`}
      ref={(node) => { lineRefs.current[index] = node }}
      points={linePoints}
      color={active ? layer.cutColor : '#d9e5e8'}
      lineWidth={active ? 0.9 : 0.45}
      transparent
      opacity={0}
      depthWrite={false}
      toneMapped={false}
      raycast={() => null}
    />
  ))
}

function InternalLayer({ bodyName, exteriorTexture, layer, bodyRadius, index, count, visibleAngle, labelsVisible, openingRef }) {
  const meshRef = useRef()
  const materials = useLayerMaterials(layer, bodyName, exteriorTexture, index === count - 1)
  const geometry = useMemo(() => createSphericalShellSector({
    innerRadius: bodyRadius * layer.innerRadius,
    outerRadius: bodyRadius * layer.outerRadius,
    visibleAngle,
    radialSegments: 72,
    verticalSegments: 48,
  }), [bodyRadius, layer.innerRadius, layer.outerRadius, visibleAngle])
  const hoveredLayer = useSolarStore((state) => state.structureHoveredLayer)
  const selectedLayer = useSolarStore((state) => state.structureSelectedLayer)
  const isolation = useSolarStore((state) => state.structureIsolation)
  const setHoveredLayer = useSolarStore((state) => state.setStructureHoveredLayer)
  const setSelectedLayer = useSolarStore((state) => state.setStructureSelectedLayer)
  const active = hoveredLayer === layer.id || selectedLayer === layer.id
  const dimmed = isolation && Boolean(selectedLayer) && selectedLayer !== layer.id

  useFrame((_, delta) => {
    const layerOpening = smoothProgress(openingRef.current, 0.2 + index * 0.055, 0.66 + index * 0.045)
    const opacity = layer.opacity * layerOpening * (dimmed ? 0.38 : 1)
    const naturallyHot = ['molten-rock', 'liquid-metal', 'plasma'].includes(layer.materialType)
    materials.forEach((material, materialIndex) => {
      const isExteriorSurface = index === count - 1 && materialIndex === 0
      const targetOpacity = isExteriorSurface ? layerOpening * (dimmed ? 0.48 : 1) : opacity
      material.opacity = THREE.MathUtils.damp(material.opacity, targetOpacity, 10, delta)
      material.depthWrite = layer.materialType !== 'atmosphere' && material.opacity > 0.82
      const targetEmission = naturallyHot
        ? (layer.emissiveIntensity ?? 0) * (active ? 1.15 : 0.68) * (materialIndex === 1 ? 1 : 0.55)
        : active ? (materialIndex === 1 ? 0.085 : 0.045) : 0
      if (!naturallyHot) material.emissive.set(active ? layer.cutColor : '#000000')
      material.emissiveIntensity = THREE.MathUtils.damp(material.emissiveIntensity, targetEmission, 8, delta)
    })
    if (meshRef.current) {
      const targetScale = (0.93 + layerOpening * 0.07) * (active ? 1.012 : 1)
      meshRef.current.scale.setScalar(THREE.MathUtils.damp(meshRef.current.scale.x, targetScale, 9, delta))
    }
  })

  const interact = {
    onPointerOver: (event) => {
      event.stopPropagation()
      document.body.style.cursor = 'crosshair'
      setHoveredLayer(layer.id)
    },
    onPointerOut: (event) => {
      event.stopPropagation()
      document.body.style.cursor = 'default'
      setHoveredLayer(null)
    },
    onClick: (event) => {
      event.stopPropagation()
      setSelectedLayer(layer.id)
    },
  }

  return (
    <group>
      <mesh
        ref={meshRef}
        geometry={geometry}
        material={materials}
        dispose={null}
        renderOrder={12 + index}
        userData={{ structureLayerId: layer.id, materialType: layer.materialType, closedCutFaces: true }}
        {...interact}
      />
      <LayerBoundary layer={layer} bodyRadius={bodyRadius} visibleAngle={visibleAngle} openingRef={openingRef} active={active} />
      <LayerLabel
        layer={layer}
        bodyRadius={bodyRadius}
        index={index}
        count={count}
        visibleAngle={visibleAngle}
        active={active}
        labelsVisible={labelsVisible}
        openingRef={openingRef}
      />
    </group>
  )
}

function InspectionLights({ radius }) {
  return (
    <group raycast={() => null}>
      <directionalLight position={[-radius * 3.8, radius * 4.5, radius * 4.2]} color="#f4eee1" intensity={1.18} />
      <directionalLight position={[radius * 4, -radius * 0.8, radius * 2.4]} color="#b9d5df" intensity={0.56} />
      <directionalLight position={[0, radius * 2.4, -radius * 4]} color="#8fb8ca" intensity={0.32} />
      <hemisphereLight args={['#d8edf5', '#30241f', 0.48]} />
      <ambientLight color="#9db7bf" intensity={0.32} />
    </group>
  )
}

export function CelestialBodyCutaway({ bodyName, bodyRadius, active = true }) {
  const { camera } = useThree()
  const config = getInteriorConfig(bodyName)
  const exteriorTexture = useCutawaySurfaceTexture(bodyName)
  const cutawayRef = useRef()
  const openingRef = useRef(0)
  const structureAutoRotate = useSolarStore((state) => state.structureAutoRotate)
  const interactionState = useSolarStore((state) => state.structureInteractionState)
  const setInteractionState = useSolarStore((state) => state.setStructureInteractionState)
  const labelsVisible = useSolarStore((state) => state.structureLabelsVisible)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const selectedLayer = useSolarStore((state) => state.structureSelectedLayer)
  const setSelectedLayer = useSolarStore((state) => state.setStructureSelectedLayer)
  const transitionId = useSolarStore((state) => state.transitionId)
  const worldPosition = useMemo(() => new THREE.Vector3(), [])
  const cameraDirection = useMemo(() => new THREE.Vector3(), [])
  const presentationQuaternion = useMemo(() => new THREE.Quaternion(), [])
  const autoRotation = useMemo(() => new THREE.Quaternion(), [])
  const readyPublishedRef = useRef(false)
  const visibleAngle = useMemo(() => THREE.MathUtils.degToRad(config?.visibleAngleDeg ?? 258), [config?.visibleAngleDeg])

  useEffect(() => {
    if (active && config && !selectedLayer) setSelectedLayer(config.layers[0].id)
  }, [active, config, selectedLayer, setSelectedLayer])

  useEffect(() => {
    if (active) {
      openingRef.current = Math.max(openingRef.current, 0.025)
      readyPublishedRef.current = false
    }
  }, [active, bodyName, transitionId])

  useEffect(() => () => {
    document.body.style.cursor = 'default'
  }, [])

  useFrame((_, delta) => {
    openingRef.current = THREE.MathUtils.damp(openingRef.current, active ? 1 : 0, active ? 3.9 : 4.4, delta)
    if (!cutawayRef.current || openingRef.current < 0.001) return

    const allowAutomaticAlignment = interactionState === 'opening' || interactionState === 'closing'
    if (allowAutomaticAlignment) {
      cutawayRef.current.getWorldPosition(worldPosition)
      cameraDirection.copy(camera.position).sub(worldPosition).normalize()
      presentationQuaternion.setFromUnitVectors(cutawayAxis, cameraDirection)
      presentationQuaternion.multiply(inspectionOffset)
      cutawayRef.current.quaternion.slerp(presentationQuaternion, 1 - Math.exp(-delta * 6.2))
    } else if (active && structureAutoRotate) {
      autoRotation.setFromAxisAngle(upAxis, delta * 0.12)
      cutawayRef.current.quaternion.multiply(autoRotation)
    }

    if (active && interactionState === 'opening' && openingRef.current > 0.965 && !readyPublishedRef.current) {
      readyPublishedRef.current = true
      setInteractionState('ready')
    }
  })

  if (!config) return null
  const outerLayer = config.layers[config.layers.length - 1]
  return (
    <group
      ref={cutawayRef}
      renderOrder={10}
      userData={{ structureBodyName: bodyName, layerCount: config.layers.length, geometryType: 'closed-spherical-sector' }}
    >
      <InspectionLights radius={bodyRadius} />
      <FullBodyPreview bodyName={bodyName} outerLayer={outerLayer} radius={bodyRadius} openingRef={openingRef} texture={exteriorTexture} />
      {config.layers.map((item, index) => (
        <InternalLayer
          key={item.id}
          bodyName={bodyName}
          exteriorTexture={exteriorTexture}
          layer={item}
          bodyRadius={bodyRadius}
          index={index}
          count={config.layers.length}
          visibleAngle={visibleAngle}
          labelsVisible={active && labelsVisible && !chatOpen}
          openingRef={openingRef}
        />
      ))}
    </group>
  )
}
