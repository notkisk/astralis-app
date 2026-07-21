import { lazy, memo, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Line, OrbitControls, Sparkles, useTexture } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { explorerStars, majorMoons, planets, sunData } from '../data/solarSystem'
import { PLANET_SURFACE_BUMP, PLANET_SURFACE_ROUGHNESS, PLANET_SURFACE_TEXTURES } from '../data/planetVisuals'
import { constellationById, constellationData } from '../data/constellations'
import { resolveStar } from '../data/stellarCatalog'
import { blackHoleData, deepSpaceBodies } from '../data/sceneObjectCatalog'
import { deepSkyObjectById, regionalRotation, regionalVisualScale } from '../data/deepSkyObjects'
import { missionObjectByName, missionObjects } from '../data/missions/missionObjects'
import { timelineRuntime } from '../systems/time/timelineRuntime'
import { planetOrbitRadius, planetVisualRadius, solarBeltScale, solarOrbitRadiusFromAu } from '../systems/solarVisualScale'
import { blackHoleRevealStagesForCosmicScale, blackHoleVisualScaleForCameraDistance } from '../systems/cosmicScale'
import { cosmicScaleRuntime } from '../systems/cosmicScaleRuntime'
import { stellarObservatoryFramingFor } from '../systems/stellarAppearance.js'
import { advanceStellarFocus, stellarFocusDurationForDistance } from '../systems/stellarFocusTransition.js'
import { solarSystemDomainVisible, solarSystemFadeOpacity } from '../systems/solarSystemRecession.js'
import { useSolarStore } from '../store/useSolarStore'
import { CelestialBodyCutaway } from './StructureCutaway'
import { SceneToolVisualLayer } from './sceneTools/SceneVisualizations'
import { DeepSpaceSkybox } from './space/DeepSpaceSkybox'
import { CosmicZoomController } from './CosmicZoomController'
import { CosmicExpansionLayers } from './CosmicExpansionLayers'

const LazyBlackHoleShowcase = lazy(() => import('./BlackHoleShowcase'))
const LazyStellarObservatoryScene = lazy(() => import('./StellarObservatory').then((module) => ({ default: module.StellarObservatoryScene })))
const LazyMissionSpacecraftLayer = lazy(() => import('./SpacecraftModels').then((module) => ({ default: module.MissionSpacecraftLayer })))
const LazySkyFromHereScene = lazy(() => import('./SkyFromHere').then((module) => ({ default: module.SkyFromHereScene })))

const defaultCamera = new THREE.Vector3(0, 22, 46)
const BLACK_HOLE_PRESENTATION_SCALE = 2.05
const BLACK_HOLE_MIN_CAMERA_DISTANCE = 4.8
const BLACK_HOLE_MAX_CAMERA_DISTANCE = 260
const defaultTarget = new THREE.Vector3(0, 0, 0)
const starExplorerCamera = new THREE.Vector3(0, 7, 48)
const starExplorerTarget = new THREE.Vector3(0, 0, 0)
const cameraPresets = {
  system: { position: [0, 22, 46], target: [0, 0, 0] },
  top: { position: [0, 58, 0.2], target: [0, 0, 0] },
  ecliptic: { position: [0, 7.2, 55], target: [0, 0, 0] },
  inner: { position: [0, 11.5, 23], target: [0, 0, 0] },
  outer: { position: [0, 31, 59], target: [0, 0, 0] },
  asteroid: { position: [0, 18, 28], target: [0, 0, 0] },
}
const moonPeriodDays = { Moon: 27.3, Phobos: 0.31875, Deimos: 1.2625, Io: 1.77, Europa: 3.55, Ganymede: 7.15, Callisto: 16.69, Titan: 15.95, Enceladus: 1.37, Titania: 8.71, Triton: -5.88 }
const orbitalRuntime = { elapsedDays: 0 }
const sharedSphereGeometry = {
  hit: new THREE.SphereGeometry(1, 24, 24),
  marker: new THREE.SphereGeometry(1, 32, 32),
  medium: new THREE.SphereGeometry(1, 40, 40),
  atmosphere: new THREE.SphereGeometry(1, 32, 32),
  atmosphereDetailed: new THREE.SphereGeometry(1, 56, 56),
  clouds: new THREE.SphereGeometry(1, 48, 48),
  cloudsDetailed: new THREE.SphereGeometry(1, 96, 96),
  detailed: new THREE.SphereGeometry(1, 72, 72),
  solar: new THREE.SphereGeometry(2, 96, 96),
}
const orbitalAngleFor = (body, phase = 0) => phase + (orbitalRuntime.elapsedDays / (body.orbitalPeriodDays ?? moonPeriodDays[body.name] ?? 365.25)) * Math.PI * 2
const cameraSnapshots = new Map()

function configureTexture(texture) {
  if (!texture) return
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 16
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
}

function useConfiguredTexture(path) {
  const texture = useTexture(path)
  useEffect(() => configureTexture(texture), [texture])
  return texture
}

function makeCloudTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < 360; i += 1) {
    const x = (Math.sin(i * 19.17) * 0.5 + 0.5) * canvas.width
    const y = (Math.cos(i * 9.73) * 0.5 + 0.5) * canvas.height
    const w = 35 + ((i * 37) % 140)
    const h = 7 + ((i * 17) % 34)
    const alpha = 0.05 + ((i * 13) % 22) / 100
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, w)
    gradient.addColorStop(0, `rgba(255,255,255,${alpha})`)
    gradient.addColorStop(0.62, `rgba(255,255,255,${alpha * 0.55})`)
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, Math.sin(i * 3.1) * 0.5, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 16
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  return texture
}

function GlowMaterial({ color = '#4fd8ff', intensity = 1.1, opacity = 0.85, power = 2.4, side = THREE.BackSide }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          glowColor: { value: new THREE.Color(color) },
          intensity: { value: intensity },
          opacity: { value: opacity },
          power: { value: power },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewPosition = normalize(-mvPosition.xyz);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 glowColor;
          uniform float intensity;
          uniform float opacity;
          uniform float power;
          varying vec3 vNormal;
          varying vec3 vViewPosition;
          void main() {
            // abs() keeps the Fresnel profile correct for both front- and
            // back-face atmosphere shells. Clamping a back-face dot product
            // to zero made the whole sphere glow at full strength.
            float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
            float glow = clamp(pow(rim, power) * intensity, 0.0, 1.35);
            gl_FragColor = vec4(glowColor * glow, clamp(glow * opacity, 0.0, 0.95));
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side,
        toneMapped: false,
      }),
    [color, intensity, opacity, power, side],
  )

  useEffect(() => {
    material.uniforms.glowColor.value.set(color)
    material.uniforms.intensity.value = intensity
    material.uniforms.opacity.value = opacity
    material.uniforms.power.value = power
  }, [color, intensity, material, opacity, power])

  return <primitive object={material} attach="material" />
}

function SolarSurfaceMaterial({ map }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec2 flowUv = vec2(vUv.x + sin(vUv.y * 24.0 + uTime * 0.13) * 0.003, vUv.y);
        vec3 tex = texture2D(uMap, flowUv).rgb;
        float cells = sin(vUv.x * 190.0 + uTime * 0.45) * sin(vUv.y * 125.0 - uTime * 0.28);
        float granulation = smoothstep(-1.0, 1.0, cells) * 0.18;
        float activeRegion = smoothstep(0.75, 0.98, sin(vUv.x * 42.0 - vUv.y * 31.0 + uTime * 0.15));
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), vView), 0.0), 3.1);
        vec3 surface = tex * (0.58 + granulation * 0.72) - vec3(activeRegion * 0.045, activeRegion * 0.008, 0.0);
        surface += vec3(1.0, 0.22, 0.01) * fresnel * 0.14;
        gl_FragColor = vec4(surface, 1.0);
      }
    `,
    toneMapped: false,
  }), [map])

  useFrame(({ clock }) => { material.uniforms.uTime.value = clock.elapsedTime })

  return <primitive object={material} attach="material" />
}

function SolarCorona() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#ff9f21') } },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vPosition;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mvPosition.xyz);
        vPosition = position;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vPosition;
      void main() {
        float rim = pow(1.0 - max(dot(normalize(vNormal), vView), 0.0), 2.35);
        float wisps = sin(atan(vPosition.z, vPosition.x) * 15.0 + uTime * 0.25) * 0.5 + 0.5;
        float noise = sin(vPosition.y * 13.0 - uTime * 0.19) * 0.5 + 0.5;
        float glow = rim * (0.24 + wisps * noise * 0.38);
        gl_FragColor = vec4(uColor * (0.65 + wisps * 0.45), glow * 0.62);
      }
    `,
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }), [])

  useFrame(({ clock }) => { material.uniforms.uTime.value = clock.elapsedTime })

  return <mesh scale={1.34}><sphereGeometry args={[2, 72, 72]} /><primitive object={material} attach="material" /></mesh>
}

function HoverRim({ radius, active, selected }) {
  const meshRef = useRef()
  const opacityRef = useRef(0)
  const targetScale = selected ? 1.03 : 1.022

  useFrame((_, delta) => {
    opacityRef.current = THREE.MathUtils.damp(opacityRef.current, active || selected ? 1 : 0, 8, delta)
    if (!meshRef.current) return
    meshRef.current.scale.setScalar(radius * THREE.MathUtils.lerp(1.02, targetScale, opacityRef.current))
    meshRef.current.material.uniforms.opacity.value = opacityRef.current * (selected ? 0.16 : 0.2)
    meshRef.current.visible = opacityRef.current > 0.015
  })

  return (
    <mesh ref={meshRef} visible={false}>
      <sphereGeometry args={[1, 64, 64]} />
      <GlowMaterial color={selected ? '#4fd8ff' : '#b8f3ff'} intensity={1.35} opacity={0} power={3.2} />
    </mesh>
  )
}

function EarthSurfaceMaterial({ dayMap }) {
  const nightMap = useConfiguredTexture('/textures/2k_earth_nightmap.jpg')
  return (
    <meshPhysicalMaterial
      map={dayMap}
      bumpMap={dayMap}
      bumpScale={0.012}
      roughness={0.78}
      metalness={0.015}
      clearcoat={0.12}
      clearcoatRoughness={0.42}
      sheen={0.04}
      sheenColor="#79bfff"
      emissive="#ff9a45"
      emissiveMap={nightMap}
      emissiveIntensity={0.3}
      color="#f6fbff"
      envMapIntensity={0.28}
    />
  )
}

function FadingLabel({ children, detail, prompt, position, visible, selected, compact = false, prominent = false, onClick = null }) {
  const labelMode = useSolarStore((state) => state.labelMode)
  const shouldShow = visible && labelMode !== 'off'
  const LabelElement = onClick ? 'button' : 'div'

  return (
    <group position={position}>
      <Html center distanceFactor={prominent ? 14 : 24} zIndexRange={[0, 4]} style={{ pointerEvents: onClick ? 'auto' : 'none' }}>
        <LabelElement
          type={onClick ? 'button' : undefined}
          onClick={onClick ? (event) => { event.stopPropagation(); onClick() } : undefined}
          className={`${onClick ? 'pointer-events-auto cursor-pointer hover:border-cyan-100/80 hover:bg-cyan-900/90' : 'pointer-events-none'} border shadow-[0_0_22px_rgba(79,216,255,.28)] transition-[opacity,transform,color,border-color,background-color] duration-150 ${prominent ? 'max-w-[310px] px-4 py-3 text-[16px] tracking-[0.2em]' : compact ? 'max-w-[180px] px-2.5 py-2 text-[11px] tracking-[0.15em]' : 'max-w-[280px] px-4 py-3 text-[14px] tracking-[0.16em]'} uppercase ${
            selected ? 'border-cyan-200/60 bg-cyan-950/85 text-white' : 'border-cyan-300/35 bg-slate-950/82 text-cyan-50'
          }`}
          style={{ opacity: shouldShow ? 1 : 0, transform: `translate3d(0, ${shouldShow ? 0 : 8}px, 0)` }}
          aria-label={onClick ? `Open ${children} constellation information` : undefined}
        >
          <span className="block font-medium">{children}</span>
          {detail && labelMode === 'detailed' && <span className={`block whitespace-normal normal-case tracking-normal text-cyan-50/78 ${compact ? 'mt-0.5 text-[9px] leading-3' : 'mt-1.5 text-[11px] leading-4'}`}>{detail}</span>}
          {prompt && labelMode === 'detailed' && !compact && <span className="mt-2 block text-[10px] uppercase tracking-[0.14em] text-cyan-200/70">{prompt}</span>}
        </LabelElement>
      </Html>
    </group>
  )
}

function OrbitPath({ planet }) {
  const groupRef = useRef()
  const markerRef = useRef()
  const markerGlowRef = useRef()
  const markerAngleRef = useRef(planet.orbitRadius)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const selectedName = useSolarStore((state) => state.selectedName)
  const hiddenOrbitIds = useSolarStore((state) => state.hiddenOrbitIds)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const orbitScaleRef = useRef(planetOrbitRadius(planet, scaleMode) / planet.orbitRadius)
  const active = hoveredName === planet.name || selectedName === planet.name
  const anotherTargetIsActive = Boolean(hoveredName || selectedName)
  const baseOpacity = planet.orbitRadius >= 21 ? 0.25 : planet.orbitRadius >= 18 ? 0.29 : 0.34
  const points = useMemo(() => {
    const curvePoints = []
    for (let i = 0; i <= 192; i += 1) {
      const angle = (i / 192) * Math.PI * 2
      const radius = planet.orbitRadius
      curvePoints.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius * planet.orbitScaleZ))
    }
    return curvePoints
  }, [planet])

  useFrame((_, delta) => {
    markerAngleRef.current = orbitalAngleFor(planet, planet.orbitRadius)
    orbitScaleRef.current = THREE.MathUtils.damp(orbitScaleRef.current, planetOrbitRadius(planet, scaleMode) / planet.orbitRadius, 4.5, delta)
    if (groupRef.current) groupRef.current.scale.set(orbitScaleRef.current, 1, orbitScaleRef.current)
    const markerRadius = planet.orbitRadius
    const markerX = Math.cos(markerAngleRef.current) * markerRadius
    const markerZ = Math.sin(markerAngleRef.current) * markerRadius * planet.orbitScaleZ
    if (markerRef.current) {
      markerRef.current.position.set(markerX, 0.035, markerZ)
      markerRef.current.visible = active
    }
    if (markerGlowRef.current) {
      markerGlowRef.current.position.set(markerX, 0.03, markerZ)
      markerGlowRef.current.visible = active
      markerGlowRef.current.material.opacity = THREE.MathUtils.damp(markerGlowRef.current.material.opacity, active ? 0.7 : 0, 8, delta)
    }
  })

  if (hiddenOrbitIds.includes(planet.name)) return null

  const orbitInteract = structureModeOpen
    ? { raycast: () => null }
    : {
        onClick: (event) => { event.stopPropagation(); selectBody(planet.name) },
        onContextMenu: (event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: planet.name, objectType: 'orbit' }) },
        onPointerOver: (event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredName(planet.name) },
        onPointerOut: (event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName(planet.name) },
      }

  return (
    <group ref={groupRef}>
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        scale={[planet.orbitRadius, 1, planet.orbitRadius * planet.orbitScaleZ]}
        {...orbitInteract}
      >
        <ringGeometry args={[0.93, 1.07, 192]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <line>
        <bufferGeometry attach="geometry" setFromPoints={points} />
        <lineBasicMaterial color="#0e4a65" transparent opacity={baseOpacity * 0.32} toneMapped={false} />
      </line>
      <Line
        points={points}
        color={active ? '#baf9ff' : '#3f9dc5'}
        lineWidth={active ? 1.9 : 1.05}
        transparent
        opacity={active ? 0.95 : anotherTargetIsActive ? baseOpacity * 0.35 : baseOpacity}
        depthWrite={false}
        toneMapped={false}
      />
      <mesh ref={markerGlowRef} scale={0.1} visible={false}>
        <sphereGeometry args={[1, 18, 18]} />
        <meshBasicMaterial color="#5ee9ff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={markerRef} scale={0.045 + planetVisualRadius(planet, scaleMode) * 0.035} visible={false}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color="#e8feff" toneMapped={false} />
      </mesh>
    </group>
  )
}

function Sun({ positionsRef }) {
  const meshRef = useRef()
  const { camera } = useThree()
  const clippingProgress = useRef(0)
  const origin = useMemo(() => new THREE.Vector3(), [])
  const clipNormal = useMemo(() => new THREE.Vector3(), [])
  const clipPoint = useMemo(() => new THREE.Vector3(), [])
  const texture = useConfiguredTexture('/textures/2k_sun.jpg')
  const clippingPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), -1000), [])
  const selectedName = useSolarStore((state) => state.selectedName)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const panelOpen = useSolarStore((state) => Boolean(state.selectedName) || state.chatOpen)
  const famousObjectLabelsVisible = useSolarStore((state) => state.famousObjectLabelsVisible)
  const isSelected = selectedName === 'Sun'
  const isStructureActive = structureModeOpen

  useFrame((_, delta) => {
    if (meshRef.current && !isStructureActive) meshRef.current.rotation.y = (orbitalRuntime.elapsedDays * 0.018) % (Math.PI * 2)
    positionsRef.current.Sun = origin
    clippingProgress.current = THREE.MathUtils.damp(clippingProgress.current, isStructureActive ? 1 : 0, 3.8, delta)
    clipNormal.copy(camera.position).multiplyScalar(-1).normalize()
    clipPoint.copy(clipNormal).multiplyScalar(2 * (1.35 - 1.35 * clippingProgress.current))
    clippingPlane.setFromNormalAndCoplanarPoint(clipNormal, clipPoint)
  })

  const interact = {
    onClick: (event) => { event.stopPropagation(); if (!structureModeOpen) selectBody('Sun') },
    onContextMenu: (event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: 'Sun', objectType: 'star' }) },
    onPointerOver: (event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredName('Sun') },
    onPointerOut: (event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName('Sun') },
  }
  const meshInteract = isStructureActive ? { raycast: () => null } : interact

  return (
    <group>
      <pointLight color="#ffd38a" intensity={structureModeOpen ? 0 : 26} distance={72} decay={2} />
      <mesh scale={2.5} geometry={sharedSphereGeometry.marker} {...meshInteract}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={meshRef} geometry={sharedSphereGeometry.solar} visible={!isStructureActive}>
        {isStructureActive
          ? <meshBasicMaterial map={texture} color="#ffbc39" transparent opacity={0.08} depthWrite={false} clippingPlanes={[clippingPlane]} toneMapped={false} />
          : <SolarSurfaceMaterial map={texture} />}
      </mesh>
      {!isStructureActive && <SolarCorona />}
      {!isStructureActive && [[0.36, 0.8, -0.35], [-0.48, -0.52, 0.52]].map((rotation, index) => <mesh key={index} rotation={rotation} scale={2.18 + index * 0.16}><torusGeometry args={[1, 0.02, 8, 72, Math.PI * 1.05]} /><meshBasicMaterial color="#ffb43f" transparent opacity={0.26} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>)}
      <FadingLabel position={[0, 2.8, 0]} visible={!panelOpen && famousObjectLabelsVisible} selected={isSelected} detail="Yellow dwarf star">Sun</FadingLabel>
    </group>
  )
}

function EarthCutaway({ planet, clippingPlane, visible }) {
  const { camera } = useThree()
  const groupRef = useRef()
  const setActiveLayer = useSolarStore((state) => state.setActiveLayer)
  const activeLayer = useSolarStore((state) => state.activeLayer)

  useFrame(() => {
    if (groupRef.current) groupRef.current.quaternion.copy(camera.quaternion)
  })

  return (
    <group visible={visible}>
      {[...planet.layers].reverse().map((layer) => {
        const layerRadius = planet.displayRadius * layer.radius
        return (
          <mesh
            key={layer.name}
            scale={layerRadius}
            onPointerOver={(event) => {
              event.stopPropagation()
              setActiveLayer(layer.name)
            }}
            onPointerOut={(event) => {
              event.stopPropagation()
              setActiveLayer(null)
            }}
          >
            <sphereGeometry args={[1, 64, 64]} />
            <meshStandardMaterial
              color={layer.color}
              emissive={layer.color}
              emissiveIntensity={layer.name === 'Inner core' ? 3.2 : 1.25}
              transparent
              opacity={0.46}
              roughness={0.55}
              metalness={0.08}
              clippingPlanes={[clippingPlane]}
              toneMapped={false}
            />
          </mesh>
        )
      })}
      <group ref={groupRef} position={[0, 0, planet.displayRadius * 0.08]} renderOrder={8}>
        {planet.layers.map((layer, index) => {
          const active = activeLayer === layer.name
          return (
            <mesh
              key={`${layer.name}-disk`}
              position={[0, 0, index * 0.01]}
              scale={planet.displayRadius * layer.radius * (active ? 1.04 : 1)}
              onPointerOver={(event) => {
                event.stopPropagation()
                setActiveLayer(layer.name)
              }}
              onPointerOut={(event) => {
                event.stopPropagation()
                setActiveLayer(null)
              }}
            >
              <circleGeometry args={[1, 96]} />
              <meshBasicMaterial
                color={layer.color}
                transparent
                opacity={active ? 0.96 : 0.82}
                side={THREE.DoubleSide}
                depthTest={false}
                blending={index > 1 ? THREE.AdditiveBlending : THREE.NormalBlending}
                toneMapped={false}
              />
            </mesh>
          )
        })}
        <mesh scale={planet.displayRadius * 1.13} position={[0, 0, 0.04]}>
          <ringGeometry args={[0.98, 1.14, 128]} />
          <meshBasicMaterial color="#9df7ff" transparent opacity={0.34} side={THREE.DoubleSide} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
        <mesh scale={planet.displayRadius * 1.01} position={[0, 0, -0.02]}>
          <ringGeometry args={[0.94, 1.01, 128]} />
          <meshBasicMaterial color="#4fd8ff" transparent opacity={0.84} side={THREE.DoubleSide} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function EarthNightLights({ radius, dimmed = false, planetGroupRef, bodyRef }) {
  const meshRef = useRef()
  const materialRef = useRef()
  const worldPosition = useRef(new THREE.Vector3())
  const texture = useConfiguredTexture('/textures/2k_earth_nightmap.jpg')
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uNightMap: { value: texture },
      uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
      uOpacity: { value: dimmed ? 0.015 : 0.82 },
    },
    vertexShader: `varying vec2 vUv; varying vec3 vWorldNormal; void main(){ vUv=uv; vWorldNormal=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D uNightMap; uniform vec3 uSunDirection; uniform float uOpacity; varying vec2 vUv; varying vec3 vWorldNormal; void main(){ float daylight=dot(normalize(vWorldNormal),normalize(uSunDirection)); float darkness=1.0-smoothstep(-.16,.18,daylight); vec3 lights=pow(texture2D(uNightMap,vUv).rgb,vec3(1.55))*vec3(.62,.88,1.0); float alpha=max(max(lights.r,lights.g),lights.b)*darkness*uOpacity; gl_FragColor=vec4(lights*darkness*1.18,alpha); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }), [dimmed, texture])

  useFrame(() => {
    if (!meshRef.current || !bodyRef.current || !planetGroupRef.current || !materialRef.current) return
    meshRef.current.rotation.copy(bodyRef.current.rotation)
    planetGroupRef.current.getWorldPosition(worldPosition.current)
    materialRef.current.uniforms.uSunDirection.value.copy(worldPosition.current).multiplyScalar(-1).normalize()
  })

  return (
    <mesh ref={meshRef} scale={radius * 1.004}>
      <sphereGeometry args={[1, 72, 72]} />
      <primitive ref={materialRef} attach="material" object={material} />
    </mesh>
  )
}

function EarthClouds({ radius, dimmed = false, bodyRef, detailed = false }) {
  const meshRef = useRef()
  const cloudRotation = useRef(0)
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: dimmed ? 0.025 : 0.52 } },
    vertexShader: `varying vec3 vNormalObject; varying vec3 vWorldNormal; varying vec3 vWorldPosition; void main(){ vNormalObject=normal; vec4 world=modelMatrix*vec4(position,1.0); vWorldPosition=world.xyz; vWorldNormal=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*world; }`,
    fragmentShader: `
      uniform float uTime; uniform float uOpacity; varying vec3 vNormalObject; varying vec3 vWorldNormal; varying vec3 vWorldPosition;
      float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float v=0.0,a=.54; for(int i=0;i<5;i++){v+=noise(p)*a;p=p*2.03+vec3(5.2,1.7,3.4);a*=.48;}return v;}
      void main(){
        vec3 p=normalize(vNormalObject);
        float broad=fbm(p*3.2+vec3(uTime*.012,0.0,-uTime*.008));
        float detail=fbm(p*10.5+vec3(-uTime*.02,uTime*.006,uTime*.014));
        float latitude=abs(p.y);
        float belt=.5+.5*sin(p.y*22.0+broad*5.0);
        float coverage=broad*.72+detail*.32+belt*.06-latitude*.08;
        float cloud=smoothstep(.56,.72,coverage);
        cloud*=smoothstep(.99,.78,latitude);
        vec3 lightDirection=normalize(-vWorldPosition);
        float light=.42+.58*smoothstep(-.18,.34,dot(normalize(vWorldNormal),lightDirection));
        vec3 color=mix(vec3(.48,.56,.64),vec3(1.0,.99,.96),light);
        gl_FragColor=vec4(color,cloud*uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  }), [dimmed])

  useFrame(({ clock }, delta) => {
    if (!meshRef.current || !bodyRef.current) return
    cloudRotation.current += delta * 0.045
    meshRef.current.rotation.copy(bodyRef.current.rotation)
    meshRef.current.rotation.y += cloudRotation.current
    material.uniforms.uTime.value = clock.elapsedTime
  })

  useEffect(() => () => material.dispose(), [material])

  return (
    <mesh ref={meshRef} geometry={detailed ? sharedSphereGeometry.cloudsDetailed : sharedSphereGeometry.clouds} scale={radius * 1.018}>
      <primitive attach="material" object={material} />
    </mesh>
  )
}

function VenusAtmosphere({ radius, dimmed = false, detailed = false }) {
  const texture = useConfiguredTexture('/textures/2k_venus_atmosphere.jpg')

  return (
    <mesh geometry={detailed ? sharedSphereGeometry.detailed : sharedSphereGeometry.medium} scale={radius * 1.018}>
      <meshBasicMaterial map={texture} color="#ffd080" transparent opacity={dimmed ? 0.035 : 0.34} depthWrite={false} />
    </mesh>
  )
}

function PlanetAtmosphere({ planet, radius = planet.displayRadius, dimmed = false, detailed = false }) {
  const atmosphere = {
    Mercury: { color: '#baa68e', opacity: 0.025, intensity: 0.52 },
    Venus: { color: '#ffd279', opacity: 0.18, intensity: 1.22 },
    Earth: { color: '#67caff', opacity: 0.075, intensity: 0.82 },
    Mars: { color: '#f28c65', opacity: 0.075, intensity: 0.82 },
    Jupiter: { color: '#eac28d', opacity: 0.065, intensity: 0.72 },
    Saturn: { color: '#f8d39a', opacity: 0.075, intensity: 0.72 },
    Uranus: { color: '#93edff', opacity: 0.13, intensity: 0.95 },
    Neptune: { color: '#6ca7ff', opacity: 0.14, intensity: 1.05 },
  }[planet.name]

  return (
    <mesh geometry={detailed ? sharedSphereGeometry.atmosphereDetailed : sharedSphereGeometry.atmosphere} scale={radius * 1.045} visible={!dimmed}>
      <GlowMaterial color={atmosphere.color} intensity={atmosphere.intensity} opacity={atmosphere.opacity} power={3.1} side={THREE.BackSide} />
    </mesh>
  )
}

function MoonSystem({ parent, parentGroupRef, positionsRef, hidden }) {
  const moons = useMemo(() => majorMoons.filter((moon) => moon.parentName === parent.name), [parent.name])
  const moonRefs = useRef({})
  const anglesRef = useRef(Object.fromEntries(moons.map((moon, index) => [moon.name, index * 1.87 + parent.orbitRadius])))
  const localPositionsRef = useRef(Object.fromEntries(moons.map((moon) => [moon.name, new THREE.Vector3()])))
  const worldPositionsRef = useRef(Object.fromEntries(moons.map((moon) => [moon.name, new THREE.Vector3()])))
  const selectedName = useSolarStore((state) => state.selectedName)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const famousObjectLabelsVisible = useSolarStore((state) => state.famousObjectLabelsVisible)
  const active = !hidden && (selectedName === parent.name || moons.some((moon) => moon.name === selectedName))
  const sceneInteractionEnabled = active
  const panelOpen = Boolean(selectedName)

  useFrame(() => {
    const parentPosition = parentGroupRef.current?.position
    if (!parentPosition) return
    moons.forEach((moon) => {
      const angle = orbitalAngleFor(moon, anglesRef.current[moon.name])
      const position = localPositionsRef.current[moon.name]
      position.set(Math.cos(angle) * moon.localOrbit, Math.sin(angle * 1.9) * 0.13, Math.sin(angle) * moon.localOrbit * 0.82)
      const ref = moonRefs.current[moon.name]
      if (ref) ref.position.copy(position)
      const worldPosition = worldPositionsRef.current[moon.name]
      worldPosition.copy(parentPosition).add(position)
      positionsRef.current[moon.name] = worldPosition
    })
  })

  if (!moons.length) return null

  return (
    <group visible={active}>
      {moons.map((moon) => {
        const visualOnly = parent.name === 'Mars' && (moon.name === 'Phobos' || moon.name === 'Deimos')
        const moonSelected = selectedName === moon.name
        const moonHovered = hoveredName === moon.name
        return (
          <group key={moon.name}>
            <mesh rotation={[Math.PI / 2, 0, 0]} raycast={visualOnly ? () => null : undefined}>
              <ringGeometry args={[moon.localOrbit - 0.008, moon.localOrbit + 0.008, 96]} />
              <meshBasicMaterial color={moonSelected || moonHovered ? '#baf9ff' : '#457b92'} transparent opacity={moonSelected || moonHovered ? 0.72 : 0.28} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
            <mesh
              ref={(node) => { moonRefs.current[moon.name] = node }}
              scale={moon.displayRadius * (moonSelected || moonHovered ? 1.1 : 1)}
              raycast={visualOnly ? () => null : undefined}
            >
              <sphereGeometry args={[1, 32, 32]} />
              <meshStandardMaterial color={moon.color} roughness={0.92} metalness={0.02} emissive={moonSelected || moonHovered ? '#163e51' : '#000000'} emissiveIntensity={moonSelected || moonHovered ? 0.5 : 0} />
              <mesh
                scale={Math.max(9.5, 0.54 / moon.displayRadius)}
                {...(sceneInteractionEnabled && !visualOnly ? {} : { raycast: () => null })}
                onClick={(event) => { event.stopPropagation(); selectBody(moon.name) }}
                onContextMenu={(event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: moon.name, objectType: 'moon' }) }}
                onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredName(moon.name) }}
                onPointerOut={(event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName(moon.name) }}
              >
                <sphereGeometry args={[1, 18, 18]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
              {!visualOnly && <FadingLabel position={[0, moon.displayRadius + 0.14, 0]} visible={!panelOpen && (moonSelected || moonHovered || (famousObjectLabelsVisible && active))} selected={moonSelected} detail={`${moon.type} · ${moon.orbitalPeriod}`} prompt="Click to focus">{moon.name}</FadingLabel>}
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function SaturnRings({ radius, dimmed = false, detailed = false }) {
  const ringTexture = useConfiguredTexture('/textures/2k_saturn_ring_alpha.png')

  return (
    <group rotation={[Math.PI / 2.08, 0, 0.42]}>
      <mesh>
        <ringGeometry args={[radius * 1.2, radius * 2.42, detailed ? 256 : 128]} />
        <meshBasicMaterial map={ringTexture} alphaMap={ringTexture} color="#d8b887" transparent opacity={dimmed ? 0.18 : 0.82} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh rotation={[0, 0, 0.018]}>
        <ringGeometry args={[radius * 1.36, radius * 2.28, detailed ? 192 : 96]} />
        <meshBasicMaterial color="#9e6e50" transparent opacity={dimmed ? 0.04 : 0.12} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh rotation={[0, 0, -0.014]}>
        <ringGeometry args={[radius * 1.74, radius * 1.84, detailed ? 192 : 96]} />
        <meshBasicMaterial color="#e4d0aa" transparent opacity={dimmed ? 0.06 : 0.2} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  )
}

function Planet({ planet, positionsRef }) {
  const { camera } = useThree()
  const groupRef = useRef()
  const bodyRef = useRef()
  const clippingProgress = useRef(0)
  const orbitAngleRef = useRef(planet.orbitRadius)
  const storedPosition = useMemo(() => new THREE.Vector3(), [])
  const clipNormal = useMemo(() => new THREE.Vector3(), [])
  const clipPoint = useMemo(() => new THREE.Vector3(), [])
  const texture = useConfiguredTexture(PLANET_SURFACE_TEXTURES[planet.name])
  const clippingPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), -1000), [])
  const selectedName = useSolarStore((state) => state.selectedName)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const orbitScaleRef = useRef(planetOrbitRadius(planet, scaleMode) / planet.orbitRadius)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const famousObjectLabelsVisible = useSolarStore((state) => state.famousObjectLabelsVisible)
  const isSelected = selectedName === planet.name
  const isHovered = hoveredName === planet.name
  const panelOpen = Boolean(selectedName) || chatOpen
  // A cutaway is a dedicated inspection scene. Hide the live-system bodies so no
  // surface, atmosphere, or moon mesh can obscure the isolated scientific model.
  const isStructureActive = structureModeOpen
  const visualRadius = planetVisualRadius(planet, scaleMode)
  const persistentLabel = famousObjectLabelsVisible && !isHovered && !isSelected
  const moonSystemActive = isSelected || majorMoons.some((moon) => moon.parentName === planet.name && moon.name === selectedName)
  // Small worlds need a forgiving target, while giant planets must not cast an
  // oversized invisible sphere across neighboring objects in screen space. Once
  // a moon system is open, tighten the parent target so it cannot cover its moons.
  const interactionRadius = planet.name === 'Mars'
    ? Math.max(visualRadius * 1.55, ...majorMoons.filter((moon) => moon.parentName === 'Mars').map((moon) => moon.localOrbit + moon.displayRadius * 2.4))
    : moonSystemActive
    ? visualRadius * 1.04
    : Math.max(visualRadius * 1.55, visualRadius + 0.26)
  const surfaceRoughness = PLANET_SURFACE_ROUGHNESS[planet.name]

  useFrame((_, delta) => {
    orbitAngleRef.current = orbitalAngleFor(planet, planet.orbitRadius)
    const angle = orbitAngleRef.current
    orbitScaleRef.current = THREE.MathUtils.damp(orbitScaleRef.current, planetOrbitRadius(planet, scaleMode) / planet.orbitRadius, 4.5, delta)
    const radius = planet.orbitRadius * orbitScaleRef.current
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius * planet.orbitScaleZ
    groupRef.current.position.set(x, 0, z)
    if (bodyRef.current) bodyRef.current.visible = !isStructureActive
    if (!isStructureActive && bodyRef.current) bodyRef.current.rotation.y = (orbitalRuntime.elapsedDays * planet.rotationSpeed * 0.7) % (Math.PI * 2)
    // Hover feedback is rendered by HoverRim only. Scaling the surface mesh
    // independently made Earth appear to outgrow its cloud shell and changed
    // Venus's apparent saturation.
    const visualScale = visualRadius
    if (bodyRef.current) bodyRef.current.scale.setScalar(THREE.MathUtils.damp(bodyRef.current.scale.x, visualScale, 9, delta))
    storedPosition.copy(groupRef.current.position)
    positionsRef.current[planet.name] = storedPosition

    const target = isStructureActive ? 1 : 0
    clippingProgress.current = THREE.MathUtils.damp(clippingProgress.current, target, 3.8, delta)
    const center = groupRef.current.position
    clipNormal.copy(center).sub(camera.position).normalize()
    clipPoint.copy(center).addScaledVector(clipNormal, visualRadius * (1.35 - 1.35 * clippingProgress.current))
    clippingPlane.setFromNormalAndCoplanarPoint(clipNormal, clipPoint)
  })

  const planetInteract = isStructureActive
    ? { raycast: () => null }
    : {
        onClick: (event) => {
          event.stopPropagation()
          selectBody(planet.name)
        },
        onContextMenu: (event) => {
          event.nativeEvent.preventDefault()
          event.stopPropagation()
          openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: planet.name, objectType: 'planet' })
        },
        onPointerOver: (event) => {
          event.stopPropagation()
          document.body.style.cursor = 'crosshair'
          setHoveredName(planet.name)
        },
        onPointerOut: (event) => {
          event.stopPropagation()
          document.body.style.cursor = 'default'
          clearHoveredName(planet.name)
        },
      }

  return (
    <group ref={groupRef}>
      {!isStructureActive && <>
      <HoverRim radius={visualRadius} active={isHovered} selected={isSelected} />
      <mesh
        geometry={sharedSphereGeometry.hit}
        scale={interactionRadius}
        {...planetInteract}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh
        ref={bodyRef}
        geometry={isSelected ? sharedSphereGeometry.detailed : sharedSphereGeometry.medium}
        scale={visualRadius}
      >
        {planet.name === 'Earth' ? <EarthSurfaceMaterial dayMap={texture} /> : <meshStandardMaterial
          map={texture}
          color="#ffffff"
          roughness={surfaceRoughness}
          metalness={0.03}
          emissive={planet.emissive}
          emissiveIntensity={0.018}
          bumpMap={PLANET_SURFACE_BUMP[planet.name] ? texture : null}
          bumpScale={PLANET_SURFACE_BUMP[planet.name] ?? 0}
          transparent={isStructureActive}
          opacity={isStructureActive ? 0.04 : 1}
          depthWrite={!isStructureActive}
          clippingPlanes={isStructureActive ? [clippingPlane] : []}
        />}
      </mesh>
      <PlanetAtmosphere planet={planet} radius={visualRadius} detailed={isSelected} />
      {planet.name === 'Earth' && <EarthClouds radius={visualRadius} bodyRef={bodyRef} detailed={isSelected} />}
      {planet.name === 'Venus' && <VenusAtmosphere radius={visualRadius} detailed={isSelected} />}
      {planet.rings && <SaturnRings radius={visualRadius} detailed={isSelected} />}
      <MoonSystem parent={planet} parentGroupRef={groupRef} positionsRef={positionsRef} hidden={false} />
      </>}
      <FadingLabel
        position={[0, visualRadius + 0.42, 0]}
        visible={!panelOpen && !isStructureActive && (isHovered || isSelected || persistentLabel)}
        selected={isSelected}
        compact={persistentLabel}
        prompt="Click to explore"
        detail={persistentLabel ? planet.type : `${planet.type} · ${planet.semiMajorAxisAu.toFixed(2)} AU · ${planet.moonCount} ${planet.moonCount === 1 ? 'moon' : 'moons'}`}
      >
        {planet.name}
      </FadingLabel>
    </group>
  )
}

function EclipticGrid() {
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const ringData = useMemo(() => [0.387, 1, 5, 10, 30].map((au) => ({
    radius: solarOrbitRadiusFromAu(au, scaleMode),
    label: au === 0.387 ? null : `${au} AU`,
  })), [scaleMode])
  const rings = useMemo(() => ringData.map(({ radius: rawRadius }) => {
    const radius = rawRadius
    return Array.from({ length: 128 }, (_, index) => {
      const angle = (index / 127) * Math.PI * 2
      return new THREE.Vector3(Math.cos(angle) * radius, -1.82, Math.sin(angle) * radius * 0.92)
    })
  }), [ringData])
  const spokes = useMemo(() => Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2
    const extent = solarOrbitRadiusFromAu(30, scaleMode)
    return [new THREE.Vector3(0, -1.82, 0), new THREE.Vector3(Math.cos(angle) * extent, -1.82, Math.sin(angle) * extent * 0.92)]
  }), [scaleMode])
  return (
    <group>
      {rings.map((points, index) => <line key={`ring-${index}`}><bufferGeometry attach="geometry" setFromPoints={points} /><lineBasicMaterial color="#244e62" transparent opacity={index === 0 ? 0.2 : 0.1} toneMapped={false} /></line>)}
      {spokes.map((points, index) => <line key={`spoke-${index}`}><bufferGeometry attach="geometry" setFromPoints={points} /><lineBasicMaterial color="#173442" transparent opacity={0.055} toneMapped={false} /></line>)}
      {ringData.filter((ring) => ring.label).map((ring) => {
        const radius = ring.radius
        return (
          <Html key={ring.label} position={[radius * 0.72, -1.74, -radius * 0.92 * 0.7]} center distanceFactor={15} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}>
            <div className="pointer-events-none whitespace-nowrap text-[8px] uppercase tracking-[0.24em] text-cyan-300/42">{ring.label}</div>
          </Html>
        )
      })}
    </group>
  )
}

function ConstellationPattern({ constellation, opacity = 1 }) {
  const [hoveredNodeId, setHoveredNodeId] = useState(null)
  const selectedConstellationId = useSolarStore((state) => state.selectedConstellationId)
  const hoveredConstellationId = useSolarStore((state) => state.hoveredConstellationId)
  const constellationLinesVisible = useSolarStore((state) => state.constellationLinesVisible)
  const constellationLabelsVisible = useSolarStore((state) => state.constellationLabelsVisible)
  const selectedName = useSolarStore((state) => state.selectedName)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const setHoveredConstellationId = useSolarStore((state) => state.setHoveredConstellationId)
  const clearHoveredConstellationId = useSolarStore((state) => state.clearHoveredConstellationId)
  const selectConstellation = useSolarStore((state) => state.selectConstellation)
  const selectBody = useSolarStore((state) => state.selectBody)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const points = useMemo(() => constellation.nodes.map((node) => new THREE.Vector3(...node.position).normalize().multiplyScalar(245)), [constellation])
  const center = useMemo(() => points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length), [points])
  const connectionHits = useMemo(() => constellation.connections.map(([from, to]) => {
    const start = points[from]
    const end = points[to]
    const direction = end.clone().sub(start)
    return {
      midpoint: start.clone().add(end).multiplyScalar(0.5),
      length: direction.length(),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()),
    }
  }), [constellation, points])
  const active = selectedConstellationId === constellation.id || hoveredConstellationId === constellation.id
  const someConstellationActive = Boolean(selectedConstellationId || hoveredConstellationId)
  const panelOpen = Boolean(selectedName) || chatOpen
  const featuredPattern = ['orion', 'ursa-major', 'scorpius', 'cygnus', 'cassiopeia', 'crux'].includes(constellation.id)
  const showLabel = opacity > 0.52 && constellationLabelsVisible && !panelOpen && (active || featuredPattern)
  const interactive = opacity > 0.42

  return (
    <group>
      {constellationLinesVisible && constellation.connections.map(([from, to], index) => (
        <Line
          key={`${constellation.id}-connection-${index}`}
          points={[points[from], points[to]]}
          color={active ? '#f0feff' : '#55cfee'}
          lineWidth={active ? 2.35 : 1.2}
          transparent
          opacity={(active ? 1 : someConstellationActive ? 0.18 : 0.52) * opacity}
          depthWrite={false}
          depthTest={false}
          renderOrder={18}
          toneMapped={false}
          onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredConstellationId(constellation.id) }}
          onPointerOut={(event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredConstellationId(constellation.id) }}
          onClick={(event) => { event.stopPropagation(); selectConstellation(constellation.id) }}
          onContextMenu={(event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: constellation.id, objectType: 'constellation' }) }}
          userData={{
            purpose: 'Recognized constellation outline',
            constellationId: constellation.id,
            fromId: constellation.nodes[from].id,
            toId: constellation.nodes[to].id,
          }}
        />
      ))}
      {interactive && constellationLinesVisible && connectionHits.map((hit, index) => (
        <mesh
          key={`${constellation.id}-hit-${index}`}
          position={hit.midpoint}
          quaternion={hit.quaternion}
          userData={{ purpose: 'Recognized constellation outline', constellationId: constellation.id }}
          onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredConstellationId(constellation.id) }}
          onPointerOut={(event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredConstellationId(constellation.id) }}
          onClick={(event) => { event.stopPropagation(); selectConstellation(constellation.id) }}
          onContextMenu={(event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: constellation.id, objectType: 'constellation' }) }}
        >
          <cylinderGeometry args={[4.8, 4.8, hit.length, 10, 1, true]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      {points.map((point, index) => {
        const node = constellation.nodes[index]
        return (
          <group key={node.id} position={point}>
            <mesh scale={0.46 + node.brightness * 0.34} renderOrder={20}>
              <sphereGeometry args={[1, 18, 18]} />
              <meshBasicMaterial color={active ? '#f4ffff' : '#b9f5ff'} transparent opacity={(active ? 1 : 0.9) * opacity} depthTest={false} depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh scale={1.05 + node.brightness * 0.72} renderOrder={19}>
              <sphereGeometry args={[1, 18, 18]} />
              <meshBasicMaterial color="#56dfff" transparent opacity={(active ? 0.3 : 0.17) * opacity} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} />
            </mesh>
            {interactive && <mesh
              scale={2.35}
              userData={{ purpose: 'Constellation endpoint', objectId: node.id, objectName: node.name, constellationId: constellation.id }}
              onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredNodeId(node.id); setHoveredConstellationId(constellation.id) }}
              onPointerOut={(event) => { event.stopPropagation(); document.body.style.cursor = 'default'; setHoveredNodeId(null); clearHoveredConstellationId(constellation.id) }}
              onClick={(event) => {
                event.stopPropagation()
                const catalogStar = resolveStar(node.name)
                if (catalogStar) selectBody(catalogStar.id)
                else selectConstellation(constellation.id)
              }}
              onContextMenu={(event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: constellation.id, objectType: 'constellation' }) }}
            >
              <sphereGeometry args={[1, 14, 14]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>}
            {(hoveredNodeId === node.id || selectedConstellationId === constellation.id) && <Html center position={[0, 2.1, 0]} zIndexRange={[1, 4]} style={{ pointerEvents: 'none' }}><div className="pointer-events-none whitespace-nowrap border border-cyan-200/38 bg-[#020811]/92 px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] text-cyan-50 shadow-[0_0_18px_rgba(79,216,255,.18)]">{node.name}<span className="ml-2 text-cyan-200/55">mag {node.apparentMagnitude.toFixed(2)}</span></div></Html>}
          </group>
        )
      })}
      <FadingLabel
        position={center}
        visible={showLabel}
        selected={selectedConstellationId === constellation.id}
        prominent
        onClick={() => selectConstellation(constellation.id)}
        detail={`Recognized outline · ${constellation.brightestStar}`}
      >
        {constellation.name}
      </FadingLabel>
    </group>
  )
}

function CelestialNavigationOverlay({ opacity = 1 }) {
  const celestialOverlayVisible = useSolarStore((state) => state.celestialOverlayVisible)
  const canvas = useThree((state) => state.gl.domElement)

  useEffect(() => {
    canvas.dataset.constellationOutlines = String(constellationData.length)
    canvas.dataset.constellationEndpointsValid = String(constellationData.every((constellation) => constellation.connections.every(([from, to]) => constellation.nodes[from] && constellation.nodes[to])))
    canvas.dataset.constellationReferenceFrame = 'fixed-stellar-coordinate-frame'
    canvas.dataset.constellationOverlayPurpose = 'recognized-curated-outlines'
    canvas.dataset.constellationOverlayActive = String(celestialOverlayVisible && opacity >= 0.004)
    canvas.dataset.constellationScaleGate = 'stellar-scale-only'
  }, [canvas, celestialOverlayVisible, opacity])

  if (!celestialOverlayVisible || opacity < 0.004) return null

  return (
    <group name="stellar-coordinate-constellations">
      {constellationData.map((constellation) => <ConstellationPattern key={constellation.id} constellation={constellation} opacity={opacity} />)}
    </group>
  )
}

function RenderPerformanceTelemetry() {
  const { gl, scene } = useThree()
  const canvas = gl.domElement
  const samplesRef = useRef(new Float32Array(120))
  const cursorRef = useRef(0)
  const countRef = useRef(0)
  const lastPublishRef = useRef(0)
  const renderedFramesRef = useRef(0)
  const longTasksRef = useRef({ count: 0, totalMs: 0, maxMs: 0 })

  useEffect(() => {
    const previousAutoReset = gl.info.autoReset
    gl.info.autoReset = false
    gl.info.reset()
    return () => {
      gl.info.autoReset = previousAutoReset
      gl.info.reset()
    }
  }, [gl])

  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return undefined
    let observer
    try {
      observer = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          longTasksRef.current.count += 1
          longTasksRef.current.totalMs += entry.duration
          longTasksRef.current.maxMs = Math.max(longTasksRef.current.maxMs, entry.duration)
        })
      })
      observer.observe({ type: 'longtask', buffered: true })
    } catch {
      return undefined
    }
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const publishResources = () => {
      const entries = performance.getEntriesByType?.('resource') ?? []
      const assets = entries.filter((entry) => /\.(?:glb|gltf|png|jpe?g|webp|ktx2)(?:\?|$)/i.test(entry.name))
      const transferBytes = assets.reduce((sum, entry) => sum + (entry.transferSize || 0), 0)
      const decodedBytes = assets.reduce((sum, entry) => sum + (entry.decodedBodySize || 0), 0)
      const slowest = assets.reduce((max, entry) => Math.max(max, entry.duration || 0), 0)
      canvas.dataset.perfAssetRequests = String(assets.length)
      canvas.dataset.perfAssetTransferMb = (transferBytes / 1048576).toFixed(2)
      canvas.dataset.perfAssetDecodedMb = (decodedBytes / 1048576).toFixed(2)
      canvas.dataset.perfSlowestAssetMs = slowest.toFixed(1)
      canvas.dataset.perfNavigationMs = (performance.getEntriesByType?.('navigation')?.[0]?.duration || 0).toFixed(1)
    }
    publishResources()
    const timer = window.setTimeout(publishResources, 2500)
    return () => window.clearTimeout(timer)
  }, [canvas])

  useFrame(({ clock }, delta) => {
    renderedFramesRef.current += 1
    samplesRef.current[cursorRef.current] = Math.min(250, delta * 1000)
    cursorRef.current = (cursorRef.current + 1) % samplesRef.current.length
    countRef.current = Math.min(samplesRef.current.length, countRef.current + 1)
    if (clock.elapsedTime - lastPublishRef.current < 1 || countRef.current < 30) return
    lastPublishRef.current = clock.elapsedTime
    const samples = Array.from(samplesRef.current.slice(0, countRef.current)).sort((a, b) => a - b)
    const averageMs = samples.reduce((sum, sample) => sum + sample, 0) / samples.length
    canvas.dataset.renderFps = String(Math.round(1000 / Math.max(averageMs, 0.01)))
    canvas.dataset.renderFrameAverageMs = averageMs.toFixed(1)
    canvas.dataset.renderFrameP95Ms = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))].toFixed(1)
    const renderedFrames = Math.max(1, renderedFramesRef.current)
    canvas.dataset.perfDrawCalls = String(Math.round(gl.info.render.calls / renderedFrames))
    canvas.dataset.perfTriangles = String(Math.round(gl.info.render.triangles / renderedFrames))
    canvas.dataset.perfPoints = String(Math.round(gl.info.render.points / renderedFrames))
    canvas.dataset.perfLines = String(Math.round(gl.info.render.lines / renderedFrames))
    canvas.dataset.perfGeometries = String(gl.info.memory.geometries)
    canvas.dataset.perfTextures = String(gl.info.memory.textures)
    canvas.dataset.perfPrograms = String(gl.info.programs?.length ?? 0)
    canvas.dataset.perfDpr = gl.getPixelRatio().toFixed(2)
    canvas.dataset.perfSceneObjects = String(scene.children.reduce((count, child) => count + 1 + child.children.length, 0))
    canvas.dataset.perfLongTasks = String(longTasksRef.current.count)
    canvas.dataset.perfLongTaskTotalMs = longTasksRef.current.totalMs.toFixed(1)
    canvas.dataset.perfLongTaskMaxMs = longTasksRef.current.maxMs.toFixed(1)
    const memory = performance.memory
    if (memory) canvas.dataset.perfHeapMb = (memory.usedJSHeapSize / 1048576).toFixed(1)
    renderedFramesRef.current = 0
    gl.info.reset()
  })

  return null
}

function AsteroidBelt() {
  const groupRef = useRef()
  const meshRef = useRef()
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const beltScaleRef = useRef(solarBeltScale('asteroid', scaleMode))
  const asteroidData = useMemo(() => {
    const dummy = new THREE.Object3D()
    const matrices = []
    const colors = []
    const color = new THREE.Color()
    for (let i = 0; i < 2400; i += 1) {
      const pseudo = (Math.sin(i * 12.9898) * 43758.5453) % 1
      const spread = pseudo < 0 ? pseudo + 1 : pseudo
      const angle = i * 2.399963 + Math.sin(i * 0.091) * 0.42 + (spread - 0.5) * 0.38
      const radius = 11.35 + spread * 3.25 + Math.sin(i * 0.37) * 0.43 + Math.sin(i * 0.013) * 0.56
      const scale = 0.006 + ((i * 17) % 100) / 3100 + (i % 137 === 0 ? 0.035 : 0)
      dummy.position.set(Math.cos(angle) * radius, Math.sin(i * 0.71) * (0.2 + spread * 0.58) + ((i * 23) % 100) / 220 - 0.23, Math.sin(angle) * radius * (0.84 + Math.sin(i * 0.21) * 0.11))
      dummy.rotation.set(i * 0.37 + spread, i * 0.91, i * 0.23 + spread * 2)
      dummy.scale.set(scale * (0.7 + spread * 0.82), scale * (0.54 + ((i * 19) % 100) / 125), scale * (0.65 + ((i * 29) % 100) / 150))
      dummy.updateMatrix()
      matrices.push(dummy.matrix.clone())
      color.setHSL(0.055 + spread * 0.06, 0.1 + spread * 0.14, 0.29 + spread * 0.22)
      colors.push(color.clone())
    }
    return { matrices, colors }
  }, [])

  useEffect(() => {
    if (!meshRef.current) return
    asteroidData.matrices.forEach((matrix, index) => {
      meshRef.current.setMatrixAt(index, matrix)
      meshRef.current.setColorAt(index, asteroidData.colors[index])
    })
    meshRef.current.instanceMatrix.needsUpdate = true
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true
  }, [asteroidData])

  useFrame((_, delta) => {
    if (!meshRef.current) return
    beltScaleRef.current = THREE.MathUtils.damp(beltScaleRef.current, solarBeltScale('asteroid', scaleMode), 4.5, delta)
    if (groupRef.current) groupRef.current.scale.set(beltScaleRef.current, 1, beltScaleRef.current)
    meshRef.current.rotation.y += delta * 0.008
    meshRef.current.rotation.x = Math.sin(performance.now() * 0.00006) * 0.012
  })

  return (
    <group ref={groupRef}>
      <instancedMesh ref={meshRef} args={[null, null, asteroidData.matrices.length]} frustumCulled={false} raycast={() => null}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial vertexColors roughness={0.96} metalness={0.04} />
      </instancedMesh>
    </group>
  )
}

function KuiperBelt() {
  const groupRef = useRef()
  const meshRef = useRef()
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const beltScaleRef = useRef(solarBeltScale('kuiper', scaleMode))
  const debris = useMemo(() => {
    const dummy = new THREE.Object3D()
    const matrices = []
    const colors = []
    const color = new THREE.Color()
    for (let i = 0; i < 1250; i += 1) {
      const pseudo = (Math.sin(i * 43.137) * 19341.712) % 1
      const spread = pseudo < 0 ? pseudo + 1 : pseudo
      const angle = i * 2.399963 + Math.sin(i * 0.17) * 0.62
      const radius = 28.8 + spread * 13.4 + Math.sin(i * 0.057) * 1.35
      const scale = 0.005 + ((i * 29) % 100) / 4200 + (i % 251 === 0 ? 0.022 : 0)
      dummy.position.set(Math.cos(angle) * radius, THREE.MathUtils.randFloatSpread(1.1) + Math.sin(i * 0.31) * 0.26, Math.sin(angle) * radius * (0.78 + Math.sin(i * 0.13) * 0.15))
      dummy.rotation.set(i * 0.19, i * 0.53, i * 0.11)
      dummy.scale.set(scale * (0.55 + spread), scale * (0.5 + ((i * 7) % 100) / 120), scale * (0.6 + ((i * 11) % 100) / 130))
      dummy.updateMatrix()
      matrices.push(dummy.matrix.clone())
      color.setHSL(0.52 + spread * 0.08, 0.12 + spread * 0.18, 0.38 + spread * 0.28)
      colors.push(color.clone())
    }
    return { matrices, colors }
  }, [])
  const landmarks = useMemo(() => [
    { name: 'Pluto', position: [-31.4, 0.22, -16.8], color: '#c8d8ee' },
    { name: 'Haumea', position: [26.4, 0.48, -30.8], color: '#bde9f2' },
    { name: 'Makemake', position: [36.2, -0.34, 9.6], color: '#c79972' },
    { name: 'Eris', position: [-37.8, 0.68, 16.5], color: '#d4e4ef' },
  ], [])

  useEffect(() => {
    if (!meshRef.current) return
    debris.matrices.forEach((matrix, index) => {
      meshRef.current.setMatrixAt(index, matrix)
      meshRef.current.setColorAt(index, debris.colors[index])
    })
    meshRef.current.instanceMatrix.needsUpdate = true
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true
  }, [debris])

  useFrame((_, delta) => {
    beltScaleRef.current = THREE.MathUtils.damp(beltScaleRef.current, solarBeltScale('kuiper', scaleMode), 4.5, delta)
    if (groupRef.current) groupRef.current.scale.set(beltScaleRef.current, 1, beltScaleRef.current)
    if (meshRef.current) meshRef.current.rotation.y -= delta * 0.0024
  })

  return <group ref={groupRef}>
    <instancedMesh ref={meshRef} args={[null, null, debris.matrices.length]} frustumCulled={false} raycast={() => null}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial vertexColors roughness={0.82} metalness={0.08} />
    </instancedMesh>
    {landmarks.map((object) => <group key={object.name} position={object.position}>
      <mesh scale={0.12}><sphereGeometry args={[1, 20, 20]} /><meshStandardMaterial color={object.color} roughness={0.84} /></mesh>
    </group>)}
  </group>
}

// An inclined outer disk beyond the Kuiper Belt. It provides a clear visual
// edge to the familiar planetary system without turning the region into
// another selectable layer.
function OuterDebrisBelt() {
  const groupRef = useRef()
  const meshRef = useRef()
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const famousObjectLabelsVisible = useSolarStore((state) => state.famousObjectLabelsVisible)
  const selectedName = useSolarStore((state) => state.selectedName)
  const beltScaleRef = useRef(solarBeltScale('outer-debris', scaleMode))
  const debris = useMemo(() => {
    const dummy = new THREE.Object3D()
    const matrices = []
    const colors = []
    const color = new THREE.Color()
    for (let i = 0; i < 1800; i += 1) {
      const pseudo = (Math.sin(i * 61.731) * 27391.185) % 1
      const spread = pseudo < 0 ? pseudo + 1 : pseudo
      const angle = i * 2.399963 + Math.sin(i * 0.067) * 0.78
      const radius = 49 + spread * 30 + Math.sin(i * 0.113) * 2.1
      const height = Math.sin(i * 0.47) * (0.45 + spread * 1.55) + Math.cos(i * 0.023) * 0.48
      const scale = 0.008 + ((i * 37) % 100) / 4400 + (i % 311 === 0 ? 0.018 : 0)
      const ellipse = 0.75 + Math.sin(i * 0.19) * 0.08
      dummy.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius * ellipse)
      dummy.rotation.set(i * 0.17, i * 0.41 + spread, i * 0.29)
      dummy.scale.set(scale * (0.55 + spread), scale * (0.48 + spread * 0.55), scale * (0.6 + spread * 0.64))
      dummy.updateMatrix()
      matrices.push(dummy.matrix.clone())
      color.setHSL(0.56 + spread * 0.07, 0.2 + spread * 0.16, 0.42 + spread * 0.24)
      colors.push(color.clone())
    }
    return { matrices, colors }
  }, [])

  useEffect(() => {
    if (!meshRef.current) return
    debris.matrices.forEach((matrix, index) => {
      meshRef.current.setMatrixAt(index, matrix)
      meshRef.current.setColorAt(index, debris.colors[index])
    })
    meshRef.current.instanceMatrix.needsUpdate = true
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true
  }, [debris])

  useFrame((_, delta) => {
    beltScaleRef.current = THREE.MathUtils.damp(beltScaleRef.current, solarBeltScale('outer-debris', scaleMode), 4.5, delta)
    if (groupRef.current) groupRef.current.scale.set(beltScaleRef.current, 1, beltScaleRef.current)
    if (meshRef.current) meshRef.current.rotation.y -= delta * 0.00115
  })

  return <group ref={groupRef} rotation={[0.055, -0.11, 0.028]}>
    <instancedMesh ref={meshRef} args={[null, null, debris.matrices.length]} frustumCulled={false} raycast={() => null}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial vertexColors roughness={0.84} metalness={0.04} emissive="#17445f" emissiveIntensity={0.32} transparent opacity={0.94} depthWrite={false} />
    </instancedMesh>
    <FadingLabel position={[0, 1.6, -69]} visible={!selectedName && famousObjectLabelsVisible} detail="Sparse icy bodies beyond the Kuiper Belt">Outer debris disk</FadingLabel>
  </group>
}

function DeepSpaceBackground() {
  const groupRef = useRef()
  const { camera } = useThree()
  const starsTexture = useConfiguredTexture('/textures/2k_stars.jpg')
  const milkyWayTexture = useConfiguredTexture('/textures/2k_stars_milky_way.jpg')

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return
    groupRef.current.position.lerp(camera.position, 1 - Math.exp(-delta * 1.8))
    groupRef.current.rotation.y = Math.sin(clock.elapsedTime * 0.008) * 0.035
  })

  return (
    <group ref={groupRef}>
      <mesh scale={118} renderOrder={-30}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial map={starsTexture} color="#d5e9ff" side={THREE.BackSide} transparent opacity={0.68} depthWrite={false} depthTest={false} toneMapped={false} />
      </mesh>
      <mesh scale={116} rotation={[0.18, -0.65, 0.08]} renderOrder={-29}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial map={milkyWayTexture} color="#8ecaff" side={THREE.BackSide} transparent opacity={0.26} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh scale={88} rotation={[0.3, -0.8, 0.2]} renderOrder={-28}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial color="#1b3857" side={THREE.BackSide} transparent opacity={0.1} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
}

function DenseStarField() {
  const pointsRef = useRef()
  const driftTarget = useRef(new THREE.Vector3())
  const { camera } = useThree()
  const { positions, colors } = useMemo(() => {
    const starCount = 8200
    const positionsArray = new Float32Array(starCount * 3)
    const colorsArray = new Float32Array(starCount * 3)
    const color = new THREE.Color()
    for (let i = 0; i < starCount; i += 1) {
      const radius = 46 + Math.random() * 78
      const theta = Math.random() * Math.PI * 2
      const inGalacticBand = i < starCount * 0.62
      const latitude = inGalacticBand
        ? ((Math.random() + Math.random() + Math.random()) - 1.5) * 0.18
        : THREE.MathUtils.randFloatSpread(1.45)
      positionsArray[i * 3] = radius * Math.cos(latitude) * Math.cos(theta)
      positionsArray[i * 3 + 1] = radius * Math.sin(latitude)
      positionsArray[i * 3 + 2] = radius * Math.cos(latitude) * Math.sin(theta)
      color.setHSL(0.54 + Math.random() * 0.16, 0.18 + Math.random() * 0.42, 0.54 + Math.random() * 0.32)
      colorsArray[i * 3] = color.r
      colorsArray[i * 3 + 1] = color.g
      colorsArray[i * 3 + 2] = color.b
    }
    return { positions: positionsArray, colors: colorsArray }
  }, [])

  useFrame(({ clock }, delta) => {
    if (!pointsRef.current) return
    driftTarget.current.copy(camera.position).multiplyScalar(0.055)
    pointsRef.current.position.lerp(driftTarget.current, 1 - Math.exp(-delta * 0.4))
    pointsRef.current.rotation.y = clock.elapsedTime * 0.0013
    pointsRef.current.material.opacity = 0.72
  })

  return (
    <points ref={pointsRef} renderOrder={-27}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
      <pointsMaterial size={0.072} sizeAttenuation vertexColors transparent opacity={0.72} depthWrite={false} depthTest blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  )
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function FlyControlsRig({ controlsRef }) {
  const { camera, gl } = useThree()
  const cameraMode = useSolarStore((state) => state.cameraMode)
  const flySpeed = useSolarStore((state) => state.flySpeed)
  const isInteractingWithUI = useSolarStore((state) => state.isInteractingWithUI)
  const cameraTransitionActive = useSolarStore((state) => state.cameraTransitionActive)
  const solarTourStep = useSolarStore((state) => state.solarTourStep)
  const setFlyBoost = useSolarStore((state) => state.setFlyBoost)
  const setCameraMode = useSolarStore((state) => state.setCameraMode)
  const keysRef = useRef({})
  const velocityRef = useRef(new THREE.Vector3())
  const yawRef = useRef(0)
  const pitchRef = useRef(0)
  const bankRef = useRef(0)
  const inputRef = useRef(new THREE.Vector3())
  const forwardRef = useRef(new THREE.Vector3())
  const rightRef = useRef(new THREE.Vector3())
  const upRef = useRef(new THREE.Vector3(0, 1, 0))
  const desiredRef = useRef(new THREE.Vector3())
  const eulerRef = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const wasTransitioningRef = useRef(false)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || event.target?.closest?.('[data-ui-surface]')) return
      if (event.code === 'Escape' && cameraMode === 'fly') {
        document.exitPointerLock?.()
        setCameraMode('orbit')
        return
      }
      keysRef.current[event.code] = true
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') setFlyBoost(true)
    }
    const onKeyUp = (event) => {
      keysRef.current[event.code] = false
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') setFlyBoost(false)
    }
    const onMouseMove = (event) => {
      if (cameraMode !== 'fly' || isInteractingWithUI || cameraTransitionActive || solarTourStep >= 0) return
      if (event.buttons !== 1) return
      yawRef.current -= event.movementX * 0.002
      pitchRef.current -= event.movementY * 0.002
      pitchRef.current = THREE.MathUtils.clamp(pitchRef.current, -Math.PI / 2 + 0.03, Math.PI / 2 - 0.03)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('mousemove', onMouseMove)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('mousemove', onMouseMove)
      setFlyBoost(false)
    }
  }, [cameraMode, cameraTransitionActive, gl.domElement, isInteractingWithUI, setCameraMode, setFlyBoost, solarTourStep])

  useEffect(() => {
    if (cameraMode !== 'fly' && document.pointerLockElement === gl.domElement) document.exitPointerLock?.()
    return () => {
      if (document.pointerLockElement === gl.domElement) document.exitPointerLock?.()
    }
  }, [cameraMode, gl.domElement])

  useEffect(() => {
    const euler = eulerRef.current.setFromQuaternion(camera.quaternion, 'YXZ')
    yawRef.current = euler.y
    pitchRef.current = euler.x
  }, [camera, cameraMode])

  useFrame((_, delta) => {
    if (cameraMode !== 'fly' || isInteractingWithUI || cameraTransitionActive || solarTourStep >= 0) {
      if (cameraMode === 'fly' && cameraTransitionActive) wasTransitioningRef.current = true
      velocityRef.current.multiplyScalar(Math.exp(-delta * 8))
      return
    }
    // CameraRig owns the camera while focusing a selected object. Once that
    // tween hands control back, fly mode used to apply its old yaw/pitch on
    // the very next frame, producing a visible snap away from the planet.
    // Rebase the free-flight orientation on the completed camera pose first.
    if (wasTransitioningRef.current) {
      const euler = eulerRef.current.setFromQuaternion(camera.quaternion, 'YXZ')
      yawRef.current = euler.y
      pitchRef.current = euler.x
      bankRef.current = euler.z
      velocityRef.current.set(0, 0, 0)
      wasTransitioningRef.current = false
    }
    const keys = keysRef.current
    const input = inputRef.current.set(
      (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
      (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0),
      (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0),
    )
    if (input.lengthSq() > 0) input.normalize()
    const boosting = keys.ShiftLeft || keys.ShiftRight
    const bankTarget = -input.x * 0.13
    bankRef.current = THREE.MathUtils.damp(bankRef.current, bankTarget, 5.5, delta)
    camera.quaternion.setFromEuler(eulerRef.current.set(pitchRef.current, yawRef.current, bankRef.current, 'YXZ'))
    const forward = forwardRef.current.set(0, 0, -1).applyQuaternion(camera.quaternion)
    const right = rightRef.current.set(1, 0, 0).applyQuaternion(camera.quaternion)
    const up = upRef.current
    const desired = desiredRef.current.set(0, 0, 0)
      .addScaledVector(right, input.x)
      .addScaledVector(up, input.y)
      .addScaledVector(forward, -input.z)
      .multiplyScalar(flySpeed * (boosting ? 35 : 9.5))
    velocityRef.current.lerp(desired, 1 - Math.exp(-delta * (boosting ? 4.2 : 5.2)))
    camera.position.addScaledVector(velocityRef.current, delta)
    if (controlsRef.current) {
      controlsRef.current.target.copy(camera.position).add(forward.multiplyScalar(8))
    }
  })

  return null
}

function FlightStreaks() {
  const { camera } = useThree()
  const groupRef = useRef()
  const cameraMode = useSolarStore((state) => state.cameraMode)
  const flyBoost = useSolarStore((state) => state.flyBoost)
  const streaks = useMemo(
    () =>
      Array.from({ length: 26 }, (_, index) => ({
        x: (((index * 31) % 100) / 100 - 0.5) * 13,
        y: (((index * 47) % 100) / 100 - 0.5) * 8,
        z: -5 - ((index * 19) % 100) / 3,
        length: 0.7 + ((index * 13) % 100) / 58,
      })),
    [],
  )

  useFrame((_, delta) => {
    if (!groupRef.current) return
    groupRef.current.visible = cameraMode === 'fly' && flyBoost
    if (!groupRef.current.visible) return
    groupRef.current.position.copy(camera.position)
    groupRef.current.quaternion.copy(camera.quaternion)
    groupRef.current.children.forEach((line, index) => {
      line.position.z += delta * (20 + (index % 5) * 7)
      if (line.position.z > -3) line.position.z = -32 - (index % 7) * 2.5
    })
  })

  return (
    <group ref={groupRef} visible={false}>
      {streaks.map((streak, index) => (
        <line key={index} position={[streak.x, streak.y, streak.z]}>
          <bufferGeometry attach="geometry" setFromPoints={[new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -streak.length)]} />
          <lineBasicMaterial color="#bffbff" transparent opacity={0.34} blending={THREE.AdditiveBlending} toneMapped={false} />
        </line>
      ))}
    </group>
  )
}

function OrbitZoomTuning({ controlsRef, inertial = false }) {
  const { camera, gl } = useThree()
  const zoomVelocityRef = useRef(0)
  const zoomDirection = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    if (!inertial || !controlsRef.current || Math.abs(zoomVelocityRef.current) < 0.0005) return
    const controls = controlsRef.current
    zoomDirection.copy(camera.position).sub(controls.target)
    const distance = Math.max(0.001, zoomDirection.length())
    const minimum = Math.max(0.001, controls.minDistance ?? 0.001)
    const maximum = Number.isFinite(controls.maxDistance) ? controls.maxDistance : 180
    const nextDistance = THREE.MathUtils.clamp(
      distance * Math.exp(zoomVelocityRef.current * Math.min(delta, 0.05)),
      minimum,
      maximum,
    )
    camera.position.copy(controls.target).addScaledVector(zoomDirection.normalize(), nextDistance)
    controls.update()
    if ((nextDistance === minimum && zoomVelocityRef.current < 0) || (nextDistance === maximum && zoomVelocityRef.current > 0)) {
      zoomVelocityRef.current = 0
      return
    }
    zoomVelocityRef.current *= Math.exp(-7.2 * delta)
  })

  useEffect(() => {
    let resetFrame = 0
    const onWheel = (event) => {
      if (!controlsRef.current) return
      if (inertial) {
        event.preventDefault()
        event.stopImmediatePropagation()
        const normalizedDelta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1)
        const boundedDelta = THREE.MathUtils.clamp(normalizedDelta, -180, 180)
        const acceleration = 0.0085 * (1 + Math.min(Math.abs(boundedDelta) / 160, 1) * 0.65)
        zoomVelocityRef.current = THREE.MathUtils.clamp(
          zoomVelocityRef.current + boundedDelta * acceleration,
          -4.5,
          4.5,
        )
        return
      }
      controlsRef.current.zoomSpeed = event.shiftKey ? 1.28 : (event.ctrlKey || event.metaKey) ? 0.2 : 0.58
      window.cancelAnimationFrame(resetFrame)
      resetFrame = window.requestAnimationFrame(() => {
        if (controlsRef.current) controlsRef.current.zoomSpeed = 0.58
      })
    }
    gl.domElement.addEventListener('wheel', onWheel, { capture: true, passive: !inertial })
    return () => {
      gl.domElement.removeEventListener('wheel', onWheel, true)
      window.cancelAnimationFrame(resetFrame)
    }
  }, [controlsRef, gl.domElement, inertial])
  return null
}

function ExplorerStar({ star, positionsRef }) {
  const coreRef = useRef()
  const groupRef = useRef()
  const selectedName = useSolarStore((state) => state.selectedName)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const setChatOpen = useSolarStore((state) => state.setChatOpen)
  const isSelected = selectedName === star.name
  const isHovered = hoveredName === star.name
  const panelOpen = Boolean(selectedName) || chatOpen

  useFrame(({ clock }, delta) => {
    if (!groupRef.current || !coreRef.current) return
    groupRef.current.position.fromArray(star.position)
    positionsRef.current[star.name] = groupRef.current.position.clone()
    coreRef.current.rotation.y += delta * 0.1
    const pulse = 1 + Math.sin(clock.elapsedTime * (1.1 + star.displayRadius * 0.18) + star.position[0]) * 0.018
    coreRef.current.scale.setScalar(star.displayRadius * (isHovered ? 1.025 : 1) * pulse)
  })

  const interact = {
    onClick: (event) => {
      event.stopPropagation()
      selectBody(star.name)
    },
    onContextMenu: (event) => {
      event.nativeEvent.preventDefault()
      event.stopPropagation()
      selectBody(star.name)
      setChatOpen(true)
    },
    onPointerOver: (event) => {
      event.stopPropagation()
      document.body.style.cursor = 'crosshair'
      setHoveredName(star.name)
    },
    onPointerOut: (event) => {
      event.stopPropagation()
      document.body.style.cursor = 'default'
      clearHoveredName(star.name)
    },
  }

  return (
    <group ref={groupRef}>
      <pointLight color={star.emissive} intensity={isSelected ? 16 : 8} distance={13} decay={2} />
      <mesh scale={Math.max(star.displayRadius * 1.8, 1.1)} {...interact}>
        <sphereGeometry args={[1, 28, 28]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={coreRef}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial color={star.color} toneMapped={false} />
      </mesh>
      <mesh scale={star.displayRadius * 1.48}>
        <sphereGeometry args={[1, 48, 48]} />
        <GlowMaterial color={star.emissive} intensity={1.7} opacity={isSelected ? 0.62 : 0.42} power={2.2} side={THREE.FrontSide} />
      </mesh>
      <mesh scale={star.displayRadius * (isHovered || isSelected ? 1.25 : 1.12)}>
        <sphereGeometry args={[1, 48, 48]} />
        <GlowMaterial color="#bff6ff" intensity={1.25} opacity={isHovered || isSelected ? 0.24 : 0.08} power={3.8} />
      </mesh>
      <Sparkles count={isSelected ? 38 : 18} scale={[star.displayRadius * 3.4, star.displayRadius * 3.4, star.displayRadius * 3.4]} size={3.2} speed={0.55} color={star.emissive} />
      <FadingLabel position={[0, star.displayRadius + 0.58, 0]} visible={!panelOpen && (isHovered || isSelected)} selected={isSelected}>
        {star.name}
      </FadingLabel>
    </group>
  )
}

function StarExplorerScene({ positionsRef }) {
  return <Suspense fallback={null}><LazyStellarObservatoryScene positionsRef={positionsRef} /></Suspense>
}

function CameraRig({ controlsRef, positionsRef }) {
  const { camera } = useThree()
  const selectedObjectId = useSolarStore((state) => state.selectedObjectId)
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectedDeepSkyObjectId = useSolarStore((state) => state.selectedDeepSkyObjectId)
  const transitionId = useSolarStore((state) => state.transitionId)
  const cameraMode = useSolarStore((state) => state.cameraMode)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const starView = useSolarStore((state) => state.starView)
  const cameraPreset = useSolarStore((state) => state.cameraPreset)
  const cameraSequence = useSolarStore((state) => state.cameraSequence)
  const selectedConstellationId = useSolarStore((state) => state.selectedConstellationId)
  const setCameraTransitionActive = useSolarStore((state) => state.setCameraTransitionActive)
  const completeCameraSequence = useSolarStore((state) => state.completeCameraSequence)
  const cosmicCameraLandingActive = useSolarStore((state) => state.cosmicCameraLandingActive)
  const availableBodies = explorerMode === 'stars'
    ? explorerStars
    : explorerMode === 'deep-space'
      ? [{ ...blackHoleData, displayRadius: 8.5 }, ...deepSpaceBodies]
      : [sunData, ...planets, ...majorMoons, ...missionObjects]
  const selectedBody = availableBodies.find((body) => body.id === selectedObjectId || body.name === selectedName)
  const selectedDeepSkyObject = deepSkyObjectById[selectedDeepSkyObjectId]
  const selectedConstellation = constellationById[selectedConstellationId]
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const structureBodyName = useSolarStore((state) => state.structureBodyName)
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const cosmicScale = useSolarStore((state) => state.cosmicScale)
  const transitionRef = useRef({
    id: -1,
    active: false,
    elapsed: 0,
    duration: 1.7,
    mapStarFocus: false,
    skipAdvance: false,
    mapStarDuration: 1.4,
    springOffset: new THREE.Vector3(),
    springStep: new THREE.Vector3(),
    targetOffset: new THREE.Vector3(),
    startPosition: defaultCamera.clone(),
    startTarget: defaultTarget.clone(),
    endPosition: defaultCamera.clone(),
    endTarget: defaultTarget.clone(),
  })
  const followRef = useRef({
    active: false,
    bodyName: null,
    lastPosition: new THREE.Vector3(),
    delta: new THREE.Vector3(),
  })
  const previousModeRef = useRef(explorerMode)
  const modeSwitchRef = useRef(false)
  const previousStructureOpenRef = useRef(structureModeOpen)
  const structureSnapshotRef = useRef(null)
  const restoringStructureRef = useRef(false)
  const cinematicRef = useRef({
    id: -1,
    active: false,
    elapsed: 0,
    startPosition: defaultCamera.clone(),
    startTarget: defaultTarget.clone(),
    target: new THREE.Vector3(),
    desiredPosition: new THREE.Vector3(),
    nodeDirection: new THREE.Vector3(),
    regionalEuler: new THREE.Euler(...regionalRotation),
    hasTarget: false,
  })

  const isMovingBodyTarget = Boolean(selectedBody) && cosmicScale < 13.2

  const beginFollowing = () => {
    if (!isMovingBodyTarget) {
      followRef.current.active = false
      followRef.current.bodyName = null
      return
    }
    const bodyPosition = positionsRef.current[selectedBody.id] ?? positionsRef.current[selectedBody.name]
    if (!bodyPosition) return
    followRef.current.active = true
    followRef.current.bodyName = selectedBody.name
    followRef.current.lastPosition.copy(bodyPosition)
  }

  const resolveCinematicTarget = (output) => {
    const targetId = cameraSequence.targetId
    if (!targetId) return null
    const deepSkyTarget = deepSkyObjectById[targetId]
    if (deepSkyTarget) return output.set(...deepSkyTarget.position)
      .multiplyScalar(regionalVisualScale(cosmicScale))
      .applyEuler(cinematicRef.current.regionalEuler)
    const constellationTarget = constellationById[targetId]
    if (constellationTarget) {
      output.set(0, 0, 0)
      constellationTarget.nodes.forEach((node) => output.add(cinematicRef.current.nodeDirection.set(...node.position).normalize()))
      return output.normalize().multiplyScalar(245)
    }
    const body = availableBodies.find((candidate) => candidate.id === targetId || candidate.name === targetId)
    const bodyPosition = body ? positionsRef.current[body.id] ?? positionsRef.current[body.name] : null
    return bodyPosition ? output.copy(bodyPosition) : null
  }

  useFrame((_, delta) => {
    if (!controlsRef.current) return
    if (cosmicCameraLandingActive) {
      if (previousModeRef.current !== explorerMode) {
        cameraSnapshots.set(previousModeRef.current, {
          position: camera.position.clone(),
          target: controlsRef.current.target.clone(),
        })
        previousModeRef.current = explorerMode
      }
      modeSwitchRef.current = false
      transitionRef.current.id = transitionId
      transitionRef.current.active = false
      cinematicRef.current.active = false
      followRef.current.active = false
      return
    }
    if (previousStructureOpenRef.current !== structureModeOpen) {
      if (structureModeOpen) {
        structureSnapshotRef.current = {
          position: camera.position.clone(),
          target: controlsRef.current.target.clone(),
        }
        restoringStructureRef.current = false
      } else if (structureSnapshotRef.current) {
        restoringStructureRef.current = true
      }
      previousStructureOpenRef.current = structureModeOpen
    }
    if (previousModeRef.current !== explorerMode) {
      cameraSnapshots.set(previousModeRef.current, {
        position: camera.position.clone(),
        target: controlsRef.current.target.clone(),
      })
      previousModeRef.current = explorerMode
      modeSwitchRef.current = true
    }
    if (cameraSequence.active && cinematicRef.current.id !== cameraSequence.id) {
      cinematicRef.current.id = cameraSequence.id
      cinematicRef.current.active = true
      cinematicRef.current.elapsed = 0
      cinematicRef.current.startPosition.copy(camera.position)
      cinematicRef.current.startTarget.copy(controlsRef.current.target)
      cinematicRef.current.hasTarget = Boolean(resolveCinematicTarget(cinematicRef.current.target))
      transitionRef.current.active = false
      followRef.current.active = false
      if (cinematicRef.current.hasTarget) setCameraTransitionActive(true)
      else {
        cinematicRef.current.active = false
        completeCameraSequence(cameraSequence.id)
      }
    }
    if (cinematicRef.current.active) {
      const target = resolveCinematicTarget(cinematicRef.current.target)
      if (!target) {
        cinematicRef.current.active = false
        completeCameraSequence(cameraSequence.id)
        setCameraTransitionActive(false)
        return
      }
      const sequenceBody = availableBodies.find((candidate) => candidate.id === cameraSequence.targetId || candidate.name === cameraSequence.targetId)
      const sequenceDeepSky = deepSkyObjectById[cameraSequence.targetId]
      const radius = sequenceBody?.semiMajorAxisAu
        ? planetVisualRadius(sequenceBody, scaleMode)
        : sequenceBody?.displayRadius ?? 1.4
      const distance = sequenceDeepSky?.focusDistance ?? Math.max(4.8, radius * 5.6)
      cinematicRef.current.elapsed += delta
      const approach = THREE.MathUtils.smoothstep(Math.min(1, cinematicRef.current.elapsed / 1.55), 0, 1)
      const orbitProgress = Math.max(0, (cinematicRef.current.elapsed - 0.7) / 7.2)
      const angle = orbitProgress * Math.PI * 1.65 + 0.62
      const desiredPosition = cinematicRef.current.desiredPosition.set(
        target.x + Math.cos(angle) * distance,
        target.y + distance * (0.34 + Math.sin(angle * 1.7) * 0.16),
        target.z + Math.sin(angle) * distance,
      )
      camera.position.lerpVectors(cinematicRef.current.startPosition, desiredPosition, approach)
      controlsRef.current.target.lerpVectors(cinematicRef.current.startTarget, target, approach)
      controlsRef.current.update()
      if (cinematicRef.current.elapsed >= 8.4) {
        cinematicRef.current.active = false
        completeCameraSequence(cameraSequence.id)
        beginFollowing()
      }
      return
    }
    if (transitionRef.current.id !== transitionId) {
      transitionRef.current.id = transitionId
      transitionRef.current.active = true
      transitionRef.current.elapsed = 0
      transitionRef.current.mapStarFocus = explorerMode === 'stars' && starView === 'map' && Boolean(selectedBody?.isStar)
      transitionRef.current.skipAdvance = transitionRef.current.mapStarFocus
      transitionRef.current.duration = explorerMode === 'stars' && selectedBody?.isStar
        ? (starView === 'observatory' ? 0.82 : 0.74)
        : 1.7
      setCameraTransitionActive(true)
      transitionRef.current.startPosition.copy(camera.position)
      transitionRef.current.startTarget.copy(controlsRef.current.target)
      followRef.current.active = false
      followRef.current.bodyName = null
      const endTarget = new THREE.Vector3()
      const endPosition = new THREE.Vector3()
      if (restoringStructureRef.current && structureSnapshotRef.current) {
        endTarget.copy(structureSnapshotRef.current.target)
        endPosition.copy(structureSnapshotRef.current.position)
      } else if (selectedConstellation) {
        const direction = selectedConstellation.nodes.reduce((sum, node) => sum.add(new THREE.Vector3(...node.position).normalize()), new THREE.Vector3()).normalize()
        const overviewDistance = defaultCamera.length()
        endTarget.copy(defaultTarget)
        endPosition.copy(defaultTarget).add(direction.multiplyScalar(-overviewDistance))
      } else if (selectedDeepSkyObject) {
        const regionalEuler = new THREE.Euler(...regionalRotation)
        const visualPosition = new THREE.Vector3(...selectedDeepSkyObject.position)
          .multiplyScalar(regionalVisualScale(cosmicScale))
          .applyEuler(regionalEuler)
        const approachDirection = camera.position.clone().sub(visualPosition)
        if (approachDirection.lengthSq() < 0.01) approachDirection.set(0.72, 0.3, 0.62)
        approachDirection.normalize()
        endTarget.copy(visualPosition)
        endPosition
          .copy(visualPosition)
          .addScaledVector(approachDirection, selectedDeepSkyObject.focusDistance)
          .add(new THREE.Vector3(0, selectedDeepSkyObject.focusDistance * 0.16, 0))
      } else if (selectedBody) {
        const observingStar = explorerMode === 'stars' && starView === 'observatory' && selectedBody.isStar
        const focusingMapStar = explorerMode === 'stars' && starView === 'map' && selectedBody.isStar
        if (focusingMapStar) cosmicScaleRuntime.setScale(cosmicScaleRuntime.getSnapshot().scale)
        // Observatory stars are always presented at the local origin. Resolve
        // that pose directly instead of reusing the marker's previous map
        // position, which made some fly-to transitions land off-center.
        const bodyPosition = observingStar
          ? new THREE.Vector3()
          : positionsRef.current[selectedBody.id] ?? positionsRef.current[selectedBody.name]
        if (!bodyPosition) {
          if (import.meta.env.DEV) console.error(`[camera] No rendered position registered for ${selectedBody.id ?? selectedBody.name}.`)
          transitionRef.current.active = false
          setCameraTransitionActive(false)
          return
        }
        endTarget.copy(bodyPosition)
        const radial = bodyPosition.clone().normalize()
        if (radial.lengthSq() < 0.1) radial.set(1, 0.18, 1).normalize()
        const displayRadius = selectedBody.semiMajorAxisAu ? planetVisualRadius(selectedBody, scaleMode) : selectedBody.displayRadius ?? 2
        const stellarFraming = observingStar ? stellarObservatoryFramingFor(selectedBody) : null
        const structureFocus = structureModeOpen && structureBodyName === selectedBody.name
        const surfaceView = cameraPreset === 'view-from'
        const orbitView = cameraPreset === 'orbit-view'
        const blackHoleFocus = explorerMode === 'deep-space' && selectedBody.objectType === 'black-hole'
        const distance = structureFocus
          ? selectedBody.name === 'Sun' ? 7.1 : 4.75
          : surfaceView
            ? Math.max(selectedBody.name === 'Sun' ? 3.1 : 1.35, displayRadius * 1.52)
            : orbitView
              ? Math.max(7.5, displayRadius * 8.2)
          : observingStar
            ? stellarFraming.cameraDistance
            : Math.max(3.0, displayRadius * (blackHoleFocus ? 3.9 : 4.65))
        if (observingStar) {
          const viewDirection = new THREE.Vector3(0.74, 0.22, 0.64).normalize()
          endPosition.copy(bodyPosition).addScaledVector(viewDirection, distance)
        } else if (focusingMapStar) {
          // Move the whole camera frame by the target delta. Keeping the
          // current orbit offset prevents a second zoom correction after the
          // focus transition, which previously looked like an overshoot.
          const currentOrbitOffset = camera.position.clone().sub(controlsRef.current.target)
          if (currentOrbitOffset.lengthSq() < 0.01) currentOrbitOffset.set(0, 7, 48)
          endPosition.copy(bodyPosition).add(currentOrbitOffset)
        } else {
          const viewRadial = orbitView ? new THREE.Vector3(0, 1, 0) : radial
          const tangent = new THREE.Vector3(-viewRadial.z, 0, viewRadial.x).multiplyScalar(orbitView ? 0 : distance * 0.32)
          endPosition
            .copy(bodyPosition)
            .add(viewRadial.multiplyScalar(orbitView ? distance : -distance))
            .add(tangent)
            .add(new THREE.Vector3(0, displayRadius * (structureFocus ? 0.78 : orbitView ? 0 : 1.15), distance * (surfaceView ? 0.015 : 0.1)))
        }
      } else {
        const saved = cameraSnapshots.get(explorerMode)
        const preset = cameraPresets[cameraPreset] ?? cameraPresets.system
        endTarget.copy(saved?.target ?? (explorerMode === 'stars' ? starExplorerTarget : new THREE.Vector3(...preset.target)))
        endPosition.copy(saved?.position ?? (explorerMode === 'stars' ? starExplorerCamera : explorerMode === 'deep-space' ? new THREE.Vector3(11.2, 4.7, 13.8) : new THREE.Vector3(...preset.position)))
      }
      transitionRef.current.endTarget.copy(endTarget)
      transitionRef.current.endPosition.copy(endPosition)
      if (transitionRef.current.mapStarFocus) {
        const travelDistance = transitionRef.current.startTarget.distanceTo(endTarget)
        transitionRef.current.mapStarDuration = stellarFocusDurationForDistance(travelDistance)
      }
      if (modeSwitchRef.current && !transitionRef.current.mapStarFocus) {
        camera.position.copy(endPosition)
        controlsRef.current.target.copy(endTarget)
        controlsRef.current.update()
        transitionRef.current.active = false
        modeSwitchRef.current = false
        setCameraTransitionActive(false)
        beginFollowing()
        return
      }
      if (modeSwitchRef.current) modeSwitchRef.current = false
    }

    if (cameraMode === 'fly' && !transitionRef.current.active) {
      followRef.current.active = false
      setCameraTransitionActive(false)
      return
    }

    if (!transitionRef.current.active) {
      if (!isMovingBodyTarget) {
        followRef.current.active = false
        followRef.current.bodyName = null
        return
      }

      const bodyPosition = positionsRef.current[selectedBody.id] ?? positionsRef.current[selectedBody.name]
      if (!bodyPosition) return

      if (!followRef.current.active || followRef.current.bodyName !== selectedBody.name) {
        followRef.current.active = true
        followRef.current.bodyName = selectedBody.name
        followRef.current.lastPosition.copy(bodyPosition)
        return
      }

      const worldDelta = followRef.current.delta.copy(bodyPosition).sub(followRef.current.lastPosition)
      if (worldDelta.lengthSq() > 0) {
        // Preserve the user's orbit, pan, and zoom by translating the whole local camera frame.
        camera.position.add(worldDelta)
        controlsRef.current.target.add(worldDelta)
        followRef.current.lastPosition.copy(bodyPosition)
      }
      return
    }

    if (selectedBody && !restoringStructureRef.current) {
      const observingStar = explorerMode === 'stars' && starView === 'observatory' && selectedBody.isStar
      const bodyPosition = observingStar
        ? defaultTarget
        : positionsRef.current[selectedBody.id] ?? positionsRef.current[selectedBody.name]
      if (bodyPosition) {
        transitionRef.current.endTarget.copy(bodyPosition)
        const focusingMapStar = explorerMode === 'stars' && starView === 'map' && selectedBody.isStar
        const radial = transitionRef.current.springOffset
        if (observingStar) radial.set(0.74, 0.22, 0.64)
        else radial.copy(bodyPosition)
        radial.normalize()
        if (radial.lengthSq() < 0.1) radial.set(1, 0.18, 1).normalize()
        const displayRadius = selectedBody.semiMajorAxisAu ? planetVisualRadius(selectedBody, scaleMode) : selectedBody.displayRadius ?? 2
        const structureFocus = structureModeOpen && structureBodyName === selectedBody.name
        const surfaceView = cameraPreset === 'view-from'
        const orbitView = cameraPreset === 'orbit-view'
        const distance = structureFocus
          ? selectedBody.name === 'Sun' ? 7.1 : 4.75
          : surfaceView
            ? Math.max(selectedBody.name === 'Sun' ? 3.1 : 1.35, displayRadius * 1.52)
            : orbitView
              ? Math.max(7.5, displayRadius * 8.2)
          : observingStar
            ? stellarObservatoryFramingFor(selectedBody).cameraDistance
            : Math.max(3.0, displayRadius * 4.65)
        if (observingStar) {
          transitionRef.current.endPosition.copy(bodyPosition).addScaledVector(radial, distance)
        } else if (!focusingMapStar) {
          const viewRadial = orbitView ? new THREE.Vector3(0, 1, 0) : radial
          const tangent = transitionRef.current.springStep.set(-viewRadial.z, 0, viewRadial.x).multiplyScalar(orbitView ? 0 : distance * 0.32)
          transitionRef.current.endPosition
            .copy(bodyPosition)
            .add(viewRadial.multiplyScalar(orbitView ? distance : -distance))
            .add(tangent)
            .add(transitionRef.current.targetOffset.set(0, displayRadius * (structureFocus ? 0.78 : orbitView ? 0 : 1.15), distance * (surfaceView ? 0.015 : 0.1)))
        }
      }
    }

    if (transitionRef.current.skipAdvance) {
      transitionRef.current.skipAdvance = false
      return
    }
    if (transitionRef.current.mapStarFocus) {
      const focusStep = advanceStellarFocus(transitionRef.current.elapsed, delta, transitionRef.current.mapStarDuration)
      transitionRef.current.elapsed = focusStep.elapsed
      camera.position.lerpVectors(transitionRef.current.startPosition, transitionRef.current.endPosition, focusStep.eased)
      controlsRef.current.target.lerpVectors(transitionRef.current.startTarget, transitionRef.current.endTarget, focusStep.eased)
      controlsRef.current.update()
      if (focusStep.complete) {
        camera.position.copy(transitionRef.current.endPosition)
        controlsRef.current.target.copy(transitionRef.current.endTarget)
        controlsRef.current.update()
        transitionRef.current.active = false
        setCameraTransitionActive(false)
        beginFollowing()
      }
      return
    }
    transitionRef.current.elapsed += delta
    const raw = Math.min(transitionRef.current.elapsed / transitionRef.current.duration, 1)
    const eased = easeInOutCubic(raw)
    camera.position.lerpVectors(transitionRef.current.startPosition, transitionRef.current.endPosition, eased)
    controlsRef.current.target.lerpVectors(transitionRef.current.startTarget, transitionRef.current.endTarget, eased)
    controlsRef.current.update()
    if (raw >= 1) {
      transitionRef.current.active = false
      setCameraTransitionActive(false)
      if (restoringStructureRef.current) {
        restoringStructureRef.current = false
        structureSnapshotRef.current = null
      }
      beginFollowing()
    }
  })

  return null
}

function StructureStage({ positionsRef }) {
  const stageRef = useRef()
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const structureRenderBodyName = useSolarStore((state) => state.structureRenderBodyName)
  const selectedName = useSolarStore((state) => state.selectedName)
  const bodyName = structureRenderBodyName || selectedName
  const body = useMemo(() => [sunData, ...planets].find((candidate) => candidate.name === bodyName), [bodyName])

  useFrame(() => {
    if (!stageRef.current || !body) return
    if (body.name === 'Sun') {
      stageRef.current.position.set(0, 0, 0)
      return
    }
    const livePosition = positionsRef.current[body.name]
    if (livePosition) stageRef.current.position.copy(livePosition)
  })

  if (!structureRenderBodyName || !body) return null

  return (
    <group ref={stageRef} renderOrder={20} userData={{ preserveDynamicMaterials: true }}>
      <CelestialBodyCutaway
        bodyName={body.name}
        bodyRadius={body.name === 'Sun' ? 2 : 1.42}
        active={structureModeOpen}
      />
    </group>
  )
}

function TimelineClockBridge() {
  const orbitPlaying = useSolarStore((state) => state.isPlaying)
  const orbitSpeed = useSolarStore((state) => state.timeScale)
  const timelinePlaying = useSolarStore((state) => state.timelinePlaying)
  const timelineSpeed = useSolarStore((state) => state.timelinePlaybackSpeed)
  const currentDateMs = useSolarStore((state) => state.currentDateMs)
  const seekToken = useSolarStore((state) => state.timelineSeekToken)
  const publishTimelineTime = useSolarStore((state) => state.publishTimelineTime)
  const publishAccumulator = useRef(0)

  useEffect(() => { timelineRuntime.setCurrentTime(currentDateMs) }, [currentDateMs, seekToken])
  useFrame((_, delta) => {
    if (orbitPlaying) orbitalRuntime.elapsedDays += delta * orbitSpeed
    timelineRuntime.tick(delta, timelinePlaying, timelineSpeed)
    if (!timelinePlaying) return
    publishAccumulator.current += delta
    if (publishAccumulator.current >= 0.12) {
      publishAccumulator.current = 0
      publishTimelineTime(timelineRuntime.getCurrentTimeMs())
    }
  })
  return null
}

function LegacyMeasurementLine({ fromId, toId, positionsRef, lightTime }) {
  const geometryRef = useRef()
  const midpointRef = useRef()
  useFrame(() => {
    const from = positionsRef.current[fromId] ?? positionsRef.current[missionObjectByName[fromId]?.id]
    const to = positionsRef.current[toId] ?? positionsRef.current[missionObjectByName[toId]?.id]
    if (!from || !to || !geometryRef.current) return
    const attribute = geometryRef.current.attributes.position
    attribute.setXYZ(0, from.x, from.y, from.z)
    attribute.setXYZ(1, to.x, to.y, to.z)
    attribute.needsUpdate = true
    geometryRef.current.computeBoundingSphere()
    if (midpointRef.current) midpointRef.current.position.copy(from).add(to).multiplyScalar(0.5)
  })
  return <>
    <line renderOrder={8}><bufferGeometry ref={geometryRef}><bufferAttribute attach="attributes-position" args={[new Float32Array(6), 3]} /></bufferGeometry><lineBasicMaterial color={lightTime ? '#ffd37a' : '#8ff8ff'} transparent opacity={0.92} depthTest={false} depthWrite={false} toneMapped={false} /></line>
    <group ref={midpointRef}><Html center zIndexRange={[0, 4]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-cyan-300/35 bg-[#020812]/92 px-3 py-2 text-[9px] uppercase tracking-[0.16em] text-cyan-50">{lightTime ? 'Light path · compressed scene scale' : 'Scene distance · reconstructed positions'}</div></Html></group>
  </>
}

function SceneToolVisuals({ positionsRef }) {
  return <SceneToolVisualLayer positionsRef={positionsRef} />
}

function CameraTelemetry({ positionsRef }) {
  const { camera } = useThree()
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const selectedName = useSolarStore((state) => state.selectedName)
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const setCameraTelemetry = useSolarStore((state) => state.setCameraTelemetry)
  const accumulatorRef = useRef(0)
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    accumulatorRef.current += delta
    if (accumulatorRef.current < 0.18) return
    accumulatorRef.current = 0
    const liveTarget = selectedName ? positionsRef.current[selectedName] : null
    target.copy(liveTarget ?? defaultTarget)
    const visualDistance = camera.position.distanceTo(target)
    let label = String(visualDistance.toFixed(1)) + ' visual units'
    let unit = 'visual'
    if (explorerMode === 'solar') {
      const au = visualDistance / solarOrbitRadiusFromAu(1, scaleMode)
      if (au < 0.001) {
        label = Math.max(1, Math.round(au * 149597870.7)).toLocaleString() + ' km · compressed'
        unit = 'km'
      } else if (au < 0.12) {
        label = (au * 8.3167).toFixed(2) + ' light-min · compressed'
        unit = 'light-min'
      } else if (au < 12) {
        label = au.toFixed(2) + ' AU · compressed'
        unit = 'AU'
      } else {
        label = (au * 8.3167 / 60).toFixed(1) + ' light-hours · compressed'
        unit = 'light-hours'
      }
    } else if (explorerMode === 'stars' && selectedName) {
      const star = explorerStars.find((candidate) => candidate.id === useSolarStore.getState().selectedObjectId || candidate.name === selectedName)
      if (star?.distanceLightYears) {
        label = Number(star.distanceLightYears).toLocaleString() + ' ly catalog · ' + visualDistance.toFixed(1) + ' visual'
        unit = 'ly'
      }
    }
    setCameraTelemetry({ distance: visualDistance, unit, reference: selectedName ?? (explorerMode === 'deep-space' ? 'black-hole origin' : explorerMode === 'stars' ? 'stellar map origin' : 'Sun'), label })
  })
  return null
}

const blackHolePreludeVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const blackHolePreludeFragmentShader = `
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float radius = length(centered);
    float angle = atan(centered.y, centered.x);
    float ripple = sin(angle * 7.0 - uTime * 0.42) * 0.012;
    float innerRing = exp(-pow((radius - 0.50 - ripple) * 13.0, 2.0));
    float outerRing = exp(-pow((radius - 0.76 + ripple * 0.6) * 18.0, 2.0));
    float warpedGlow = exp(-pow(radius * 1.72, 2.0)) * 0.34;
    float edgeFade = 1.0 - smoothstep(0.78, 1.02, radius);
    float energy = (innerRing * 0.66 + outerRing * 0.24 + warpedGlow) * edgeFade;
    vec3 amber = vec3(1.0, 0.46, 0.12);
    vec3 hot = vec3(1.0, 0.82, 0.52);
    vec3 color = mix(amber, hot, clamp(innerRing + warpedGlow, 0.0, 1.0));
    gl_FragColor = vec4(color * energy, energy * uOpacity);
  }
`

function BlackHoleDomain({ revealStages, children }) {
  const rootRef = useRef()
  const showcaseRef = useRef()
  const preludeRef = useRef()
  const preludeMaterialRef = useRef()
  const transitionRef = useRef({ approach: 0, accretion: 0, horizon: 0, settled: 0 })
  const { camera, gl } = useThree()
  const preludeUniforms = useMemo(() => ({ uOpacity: { value: 0 }, uTime: { value: 0 } }), [])
  useEffect(() => () => {
    delete gl.domElement.dataset.blackHoleVisualScale
    delete gl.domElement.dataset.blackHoleReveal
    delete gl.domElement.dataset.blackHoleLensingReveal
    delete gl.domElement.dataset.blackHoleHorizonReveal
  }, [gl])
  useFrame(({ clock }, delta) => {
    if (!rootRef.current || !showcaseRef.current) return
    const cameraDistance = Math.max(0.01, camera.position.length())
    // The cosmic fly-through still receives distance compensation, but the
    // dedicated laboratory keeps a fixed presentation scale so local camera
    // dollying produces a real, visible zoom instead of being cancelled out.
    const distanceScale = blackHoleVisualScaleForCameraDistance(cameraDistance)
    const targetScale = distanceScale * BLACK_HOLE_PRESENTATION_SCALE
    const current = transitionRef.current
    current.approach = THREE.MathUtils.damp(current.approach, revealStages.approach, 4.8, delta)
    current.accretion = THREE.MathUtils.damp(current.accretion, revealStages.accretion, 4.25, delta)
    current.horizon = THREE.MathUtils.damp(current.horizon, revealStages.horizon, 4.6, delta)
    current.settled = THREE.MathUtils.damp(current.settled, revealStages.settled, 3.8, delta)

    const nextScale = THREE.MathUtils.damp(rootRef.current.scale.x, targetScale, 6.5, delta)
    rootRef.current.scale.setScalar(nextScale)
    rootRef.current.visible = current.approach > 0.001

    const revealScale = THREE.MathUtils.lerp(0.035, 1, current.accretion)
    showcaseRef.current.scale.setScalar(revealScale)
    showcaseRef.current.rotation.z = (1 - current.settled) * 0.16
    showcaseRef.current.position.z = (1 - current.horizon) * -1.8
    showcaseRef.current.visible = current.accretion > 0.001

    if (preludeRef.current) {
      preludeRef.current.quaternion.copy(camera.quaternion)
      preludeRef.current.scale.setScalar(THREE.MathUtils.lerp(1.34, 0.92, current.settled))
    }
    if (preludeMaterialRef.current) {
      preludeMaterialRef.current.uniforms.uTime.value = clock.elapsedTime
      preludeMaterialRef.current.uniforms.uOpacity.value = current.approach * THREE.MathUtils.lerp(0.92, 0.28, current.horizon)
    }

    gl.domElement.dataset.blackHoleVisualScale = nextScale.toFixed(3)
    gl.domElement.dataset.blackHoleReveal = current.accretion.toFixed(3)
    gl.domElement.dataset.blackHoleLensingReveal = current.approach.toFixed(3)
    gl.domElement.dataset.blackHoleHorizonReveal = current.horizon.toFixed(3)
  })
  return (
    <group ref={rootRef} name="black-hole-domain" visible={false}>
      <mesh ref={preludeRef} scale={1.34} renderOrder={4} raycast={() => null}>
        <planeGeometry args={[18, 18, 1, 1]} />
        <shaderMaterial
          ref={preludeMaterialRef}
          uniforms={preludeUniforms}
          vertexShader={blackHolePreludeVertexShader}
          fragmentShader={blackHolePreludeFragmentShader}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <group ref={showcaseRef} visible={false}>{children}</group>
    </group>
  )
}

function SolarSystemDomain({ cosmicScale, cosmicZoomEnabled, children }) {
  const rootRef = useRef()
  const canvas = useThree((state) => state.gl.domElement)
  const materialStates = useRef(new Map())

  useEffect(() => () => {
    materialStates.current.forEach((state, material) => {
      material.opacity = state.opacity
      material.transparent = state.transparent
      material.depthWrite = state.depthWrite
      if (state.uniformOpacityKey) material.uniforms[state.uniformOpacityKey].value = state.uniformOpacity
      material.needsUpdate = true
    })
    materialStates.current.clear()
  }, [])

  useFrame(() => {
    if (!rootRef.current) return
    const fadeOpacity = solarSystemFadeOpacity(cosmicScale, cosmicZoomEnabled)
    rootRef.current.position.set(0, 0, 0)
    rootRef.current.scale.setScalar(1)
    rootRef.current.visible = fadeOpacity > 0.003
    rootRef.current.traverse((object) => {
      if (!object.material) return
      let owner = object
      while (owner && owner !== rootRef.current) {
        if (owner.userData?.preserveDynamicMaterials) return
        owner = owner.parent
      }
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => {
        if (!materialStates.current.has(material)) {
          materialStates.current.set(material, {
            opacity: material.opacity,
            transparent: material.transparent,
            depthWrite: material.depthWrite,
            uniformOpacityKey: material.uniforms?.uOpacity ? 'uOpacity' : material.uniforms?.opacity ? 'opacity' : null,
            uniformOpacity: material.uniforms?.uOpacity?.value ?? material.uniforms?.opacity?.value ?? null,
          })
        }
        const state = materialStates.current.get(material)
        material.opacity = state.opacity * fadeOpacity
        const nextTransparent = state.transparent || fadeOpacity < 0.999
        if (material.transparent !== nextTransparent) {
          material.transparent = nextTransparent
          material.needsUpdate = true
        }
        material.depthWrite = fadeOpacity > 0.96 ? state.depthWrite : false
        if (state.uniformOpacityKey) material.uniforms[state.uniformOpacityKey].value = state.uniformOpacity * fadeOpacity
      })
    })
    canvas.dataset.solarSystemFadeOpacity = fadeOpacity.toFixed(3)
    canvas.dataset.solarSystemRecessionDistance = '0.00'
    canvas.dataset.solarSystemDomainScale = '1.000'
  })

  return <group ref={rootRef} name="solar-system-domain">{children}</group>
}

function SceneContent() {
  const controlsRef = useRef()
  const positionsRef = useRef({})
  const cameraMode = useSolarStore((state) => state.cameraMode)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const navigationGridVisible = useSolarStore((state) => state.navigationGridVisible)
  const isInteractingWithUI = useSolarStore((state) => state.isInteractingWithUI)
  const cameraTransitionActive = useSolarStore((state) => state.cameraTransitionActive)
  const cosmicCameraLandingActive = useSolarStore((state) => state.cosmicCameraLandingActive)
  const solarTourStep = useSolarStore((state) => state.solarTourStep)
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectedDeepSkyObjectId = useSolarStore((state) => state.selectedDeepSkyObjectId)
  const starView = useSolarStore((state) => state.starView)
  const cosmicZoomEnabled = useSolarStore((state) => state.cosmicZoomEnabled)
  const cosmicScale = useSolarStore((state) => state.cosmicScale)
  const cosmicDomainOpacities = useSolarStore((state) => state.cosmicDomainOpacities)
  const galacticCenterOpacity = cosmicDomainOpacities['galactic-center'] ?? 0
  const coreDomainOpacity = cosmicDomainOpacities['black-hole'] ?? 0
  const solarVisible = cosmicZoomEnabled ? solarSystemDomainVisible(cosmicScale) : explorerMode === 'solar'
  const blackHoleMounted = cosmicZoomEnabled ? galacticCenterOpacity + coreDomainOpacity > 0.004 : explorerMode === 'deep-space'
  const blackHoleRevealStages = cosmicZoomEnabled
    ? blackHoleRevealStagesForCosmicScale(cosmicScale)
    : { approach: explorerMode === 'deep-space' ? 1 : 0, accretion: explorerMode === 'deep-space' ? 1 : 0, horizon: explorerMode === 'deep-space' ? 1 : 0, settled: explorerMode === 'deep-space' ? 1 : 0 }
  const selectedObjectId = useSolarStore((state) => state.selectedObjectId)
  const selectedBody = explorerMode === 'stars'
    ? explorerStars.find((star) => star.id === selectedObjectId || star.name === selectedName)
    : explorerMode === 'deep-space' ? [{ ...blackHoleData, displayRadius: 8.5 }, ...deepSpaceBodies].find((body) => body.name === selectedName)
      : selectedName === 'Sun' ? sunData : [...planets, ...majorMoons, ...missionObjects].find((body) => body.name === selectedName)
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const selectedVisualRadius = selectedBody?.semiMajorAxisAu ? planetVisualRadius(selectedBody, scaleMode) : selectedBody?.displayRadius
  const selectedStarFraming = explorerMode === 'stars' && selectedBody?.isStar ? stellarObservatoryFramingFor(selectedBody) : null
  const blackHoleLocalView = explorerMode === 'deep-space'
  const isolatedStarView = explorerMode === 'stars' && starView === 'observatory'
  const minOrbitDistance = blackHoleLocalView
    ? BLACK_HOLE_MIN_CAMERA_DISTANCE
    : selectedBody
    ? (selectedName === 'Sun'
      ? 2.65
      : explorerMode === 'stars' && starView === 'observatory'
        ? selectedStarFraming.minOrbitDistance
        : Math.max(0.28, (selectedVisualRadius ?? 0.7) * 1.28))
    : 0.22

  return (
    <>
      <color attach="background" args={['#02050d']} />
      <fog attach="fog" args={['#02050d', 120, 360]} />
      <ambientLight intensity={0.13} color="#9fc8ec" />
      <hemisphereLight args={['#82b8dd', '#120a14', 0.28]} />
      <directionalLight position={[0, 12, 20]} color="#d8efff" intensity={0.22} />
      <DeepSpaceSkybox />
      <TimelineClockBridge />
      <RenderPerformanceTelemetry />
      <CameraTelemetry positionsRef={positionsRef} />
      {cosmicZoomEnabled && <CosmicExpansionLayers positionsRef={positionsRef} />}
      {solarVisible && (
        <SolarSystemDomain cosmicScale={cosmicScale} cosmicZoomEnabled={cosmicZoomEnabled}>
          {!structureModeOpen && navigationGridVisible && <EclipticGrid />}
          {!structureModeOpen && !selectedName && <AsteroidBelt />}
          {!structureModeOpen && !selectedName && <KuiperBelt />}
          {!structureModeOpen && !selectedName && <OuterDebrisBelt />}
          <Sun positionsRef={positionsRef} />
          {planets.map((planet) => (
            <OrbitPath key={`${planet.name}-orbit`} planet={planet} />
          ))}
          {planets.map((planet) => (
            <Planet key={planet.name} planet={planet} positionsRef={positionsRef} />
          ))}
          {!structureModeOpen && <Suspense fallback={null}><LazyMissionSpacecraftLayer positionsRef={positionsRef} /></Suspense>}
          <StructureStage positionsRef={positionsRef} />
        </SolarSystemDomain>
      )}
      {explorerMode === 'stars' && (
        <StarExplorerScene positionsRef={positionsRef} />
      )}
      {blackHoleMounted && (
        <BlackHoleDomain revealStages={blackHoleRevealStages}>
          <Suspense fallback={null}><LazyBlackHoleShowcase positionsRef={positionsRef} /></Suspense>
        </BlackHoleDomain>
      )}
      <SceneToolVisuals positionsRef={positionsRef} />
      <CameraRig controlsRef={controlsRef} positionsRef={positionsRef} />
      <FlyControlsRig controlsRef={controlsRef} />
      <CosmicZoomController controlsRef={controlsRef} positionsRef={positionsRef} />
      {(!cosmicZoomEnabled || isolatedStarView) && <OrbitZoomTuning controlsRef={controlsRef} inertial={isolatedStarView} />}
      <FlightStreaks />
      <OrbitControls
        ref={controlsRef}
        enabled={cameraMode === 'orbit' && solarTourStep < 0 && !isInteractingWithUI && !cameraTransitionActive && !cosmicCameraLandingActive}
        enableDamping
        enablePan
        enableZoom={Boolean(selectedDeepSkyObjectId) || (!cosmicZoomEnabled && !isolatedStarView)}
        enableRotate
        dampingFactor={0.075}
        zoomSpeed={0.58}
        rotateSpeed={0.58}
        panSpeed={0.72}
        minDistance={minOrbitDistance}
        maxDistance={blackHoleLocalView ? BLACK_HOLE_MAX_CAMERA_DISTANCE : isolatedStarView ? Math.max(84, (selectedStarFraming?.cameraDistance ?? 8.4) * 10) : Infinity}
      />
      <EffectComposer multisampling={0} resolutionScale={explorerMode === 'deep-space' ? 0.78 : 0.68}>
        <Bloom
          intensity={explorerMode === 'solar' ? 0.92 : 0.82}
          luminanceThreshold={explorerMode === 'solar' ? 0.72 : 0.58}
          luminanceSmoothing={explorerMode === 'solar' ? 0.18 : 0.24}
          mipmapBlur
        />
        <Vignette eskil={false} offset={0.18} darkness={0.76} />
      </EffectComposer>
    </>
  )
}

function InitialSceneReady({ onReady }) {
  const gl = useThree((state) => state.gl)
  const renderedFramesRef = useRef(0)
  const publishedRef = useRef(false)

  useFrame(() => {
    if (!onReady || publishedRef.current) return
    if (gl.info.render.calls < 1) {
      renderedFramesRef.current = 0
      return
    }
    renderedFramesRef.current += 1
    if (renderedFramesRef.current < 2) return
    publishedRef.current = true
    onReady()
  })

  return null
}

export const SolarScene = memo(function SolarScene({ onInitialSceneReady }) {
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const observerActive = useSolarStore((state) => state.observerActive)
  const starView = useSolarStore((state) => state.starView)

  return (
    <Canvas
      camera={{ position: defaultCamera.toArray(), fov: 48, near: 0.1, far: 250 }}
      gl={{ antialias: true, localClippingEnabled: true }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.92
        gl.outputColorSpace = THREE.SRGBColorSpace
      }}
      dpr={[1, 1.5]}
      onPointerMissed={() => {
        if (!structureModeOpen && !observerActive && starView !== 'observatory') clearSelection()
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {observerActive ? <Suspense fallback={null}><LazySkyFromHereScene /></Suspense> : <SceneContent />}
      <InitialSceneReady onReady={onInitialSceneReady} />
    </Canvas>
  )
})
