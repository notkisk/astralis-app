import { Billboard } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { starByName } from '../../data/stellarCatalog'
import { StellarSurfaceMaterial } from '../StellarObservatory'
import {
  COSMIC_SCALE_DEFAULTS,
  FEATURED_LOCAL_STARS,
} from '../../data/cosmicScale/proceduralCosmicData'
import { CosmicMarker } from './CosmicMarker'
import { GpuPointCloud } from './GpuPointCloud'
import { useCosmicPointData } from './useCosmicPointData'

const signatureVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const signatureFragmentShader = `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uKind;
  uniform float uOpacity;
  uniform float uTime;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float angle = atan(p.y, p.x);

    // Altair: a hot, rapidly rotating oblate photosphere with subtle spikes.
    float altairRadius = length(vec2(p.x, p.y * 1.38));
    float altairHalo = pow(max(0.0, 1.0 - altairRadius), 3.2);
    float horizontalSpike = exp(-abs(p.y) * 30.0) * pow(max(0.0, 1.0 - abs(p.x)), 2.2);
    float verticalSpike = exp(-abs(p.x) * 42.0) * pow(max(0.0, 1.0 - abs(p.y)), 3.0) * 0.34;
    float altairAlpha = altairHalo * 0.72 + horizontalSpike * 0.22 + verticalSpike * 0.12;

    // Arcturus: a warm giant with a turbulent, breathing chromosphere.
    float convection = sin(angle * 11.0 + uTime * 0.34) * 0.028 + (hash21(vec2(floor(angle * 8.0), 4.2)) - 0.5) * 0.035;
    float arcturusRadius = length(p) * (1.0 + convection);
    float arcturusHalo = pow(max(0.0, 1.0 - arcturusRadius), 2.25);
    float corona = pow(max(0.0, 1.0 - arcturusRadius * 1.32), 1.35);
    float arcturusAlpha = arcturusHalo * 0.58 + corona * 0.46;

    // Other catalog stars: a clear round photosphere with a soft breathing halo.
    float genericRadius = length(p);
    float genericHalo = pow(max(0.0, 1.0 - genericRadius), 2.8);
    float genericPulse = 0.94 + sin(uTime * 0.42 + angle * 7.0) * 0.06;
    float genericAlpha = genericHalo * genericPulse * 0.82;

    float chosenAlpha = uKind < 0.5
      ? altairAlpha
      : uKind < 1.5 ? arcturusAlpha : genericAlpha;
    float chosenHalo = uKind < 0.5
      ? altairHalo
      : uKind < 1.5 ? arcturusHalo : genericHalo;
    float alpha = chosenAlpha * uOpacity;
    float core = pow(max(0.0, 1.0 - length(p) * 2.25), 3.0);
    vec3 color = uColor * (0.74 + core * 1.75 + chosenHalo * 0.52);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color * alpha, alpha);
  }
`

const catalogStarGeometry = new THREE.SphereGeometry(1, 48, 48)

function LocalCatalogStarSphere({ star, position, opacity, selected, hovered }) {
  const group = useRef()
  const worldPosition = useMemo(() => new THREE.Vector3(), [])
  const parentScale = useMemo(() => new THREE.Vector3(), [])
  const definition = starByName[star.name]

  useFrame(({ camera, size }, delta) => {
    if (!group.current || !definition) return
    group.current.getWorldPosition(worldPosition)
    group.current.parent?.getWorldScale(parentScale)
    const distance = Math.max(0.01, camera.position.distanceTo(worldPosition))
    const worldPerPixel = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov ?? 48) * 0.5) / Math.max(size.height, 1)
    const radiusPx = selected ? 16 : hovered ? 14 : 11.5
    const localRadius = worldPerPixel * radiusPx / Math.max(parentScale.x, parentScale.y, parentScale.z, 0.0001)
    group.current.scale.setScalar(THREE.MathUtils.damp(group.current.scale.x, localRadius, 9, delta))
    group.current.rotation.y += delta * (0.05 + definition.surfaceActivity * 0.04)
  })

  if (!definition || opacity < 0.16) return null
  return (
    <group ref={group} name={`local-star-surface-${star.id}`} position={position} renderOrder={8}>
      <mesh geometry={catalogStarGeometry} frustumCulled={false} raycast={() => null}>
        <StellarSurfaceMaterial star={definition} mapMode opacity={Math.min(1, opacity * (selected ? 1.18 : hovered ? 1.08 : 0.92))} />
      </mesh>
    </group>
  )
}

function StellarSignature({ star, position, opacity, selected, hovered }) {
  const kind = star.id === 'arcturus' ? 1 : star.id === 'altair' ? 0 : 2
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(star.color) },
      uKind: { value: kind },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
    },
    vertexShader: signatureVertexShader,
    fragmentShader: signatureFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    premultipliedAlpha: true,
  }), [kind, star.color])

  useFrame(({ clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime
    material.uniforms.uOpacity.value = opacity * (selected ? 1.24 : hovered ? 1.12 : 1)
  })
  useEffect(() => () => material.dispose(), [material])

  const visualScale = star.id === 'arcturus'
    ? [5.8, 5.8, 1]
    : star.id === 'altair'
      ? [4.8, 3.45, 1]
      : [3.25 + star.size * 0.72, 3.25 + star.size * 0.72, 1]

  return (
    <Billboard position={position} follow lockX={false} lockY={false} lockZ={false}>
      <mesh scale={visualScale} raycast={() => null} renderOrder={6}>
        <planeGeometry args={[1, 1]} />
        <primitive attach="material" object={material} />
      </mesh>
    </Billboard>
  )
}

export function LocalStellarNeighborhood({
  visible = true,
  interactive = false,
  opacity = 1,
  cloudOpacity = 1,
  markerOpacity = 1,
  showPointCloud = true,
  showFeaturedMarkers = true,
  showLabels = true,
  radiusLightYears = COSMIC_SCALE_DEFAULTS.localNeighborhoodRadius,
  revealRadiusLightYears = COSMIC_SCALE_DEFAULTS.localNeighborhoodRadius,
  hideInnerRadiusLightYears = 0,
  unitsPerLightYear = 1,
  pointCount = 6200,
  maxVisibleLabels = 12,
  selectedName = null,
  hoveredName = null,
  featuredStars = FEATURED_LOCAL_STARS,
  seed = 0x10ca157a,
  position,
  rotation,
  scale,
  positionsRef,
  onStarSelect,
  onStarContextMenu,
  onStarPointerEnter,
  onStarPointerLeave,
}) {
  const worldRadius = radiusLightYears * unitsPerLightYear
  const pointDataOptions = useMemo(() => ({
    count: pointCount,
    radius: worldRadius,
    seed,
  }), [pointCount, seed, worldRadius])
  const pointData = useCosmicPointData('local', pointDataOptions)
  const visibleFeaturedStars = useMemo(() => featuredStars
    .filter((star) => star.distanceLightYears <= radiusLightYears)
    .sort((left, right) => {
      if (left.name === selectedName) return -1
      if (right.name === selectedName) return 1
      if (left.id === 'sun') return -1
      if (right.id === 'sun') return 1
      return right.size - left.size || left.distanceLightYears - right.distanceLightYears
    }), [featuredStars, radiusLightYears, selectedName])
  const revealRadius = revealRadiusLightYears * unitsPerLightYear

  useEffect(() => {
    if (!positionsRef?.current) return
    visibleFeaturedStars.forEach((star) => {
      positionsRef.current[star.name] = new THREE.Vector3(
        ...star.positionLy.map((coordinate) => coordinate * unitsPerLightYear),
      )
    })
  }, [positionsRef, unitsPerLightYear, visibleFeaturedStars])

  return (
    <group name="cosmic-local-stellar-neighborhood" visible={visible} position={position} rotation={rotation} scale={scale}>
      {showPointCloud && pointData && (
        <GpuPointCloud
          name="local-neighborhood-star-field"
          data={pointData}
          opacity={opacity * cloudOpacity}
          revealRadius={revealRadius}
          revealSoftness={0.2}
          hideInnerRadius={hideInnerRadiusLightYears * unitsPerLightYear}
          innerSoftness={0.28}
          attenuation={148}
          pointScale={1.34}
          minPointSize={1.45}
          maxPointSize={11.5}
          brightness={0.92}
          coreBoost={2.35}
          coreStrength={0.86}
          haloPower={2.35}
          surfaceDetail={0.16}
          spikeStrength={0.025}
          renderOrder={1}
        />
      )}
      {showFeaturedMarkers && visibleFeaturedStars.map((star, index) => {
          const markerPosition = star.positionLy.map((coordinate) => coordinate * unitsPerLightYear)
          const revealStart = revealRadiusLightYears * 0.8
          const revealProgress = Math.max(0, Math.min(1, (revealRadiusLightYears - star.distanceLightYears) / Math.max(0.25, revealRadiusLightYears - revealStart)))
          const starReveal = revealProgress * revealProgress * (3 - 2 * revealProgress)
          const distanceLabel = star.distanceLightYears === 0
            ? star.spectralClass
            : `${star.distanceLightYears} ly | ${star.spectralClass}`
          if (starReveal <= 0.002) return null
          return (
            <group key={star.id}>
              <LocalCatalogStarSphere
                star={star}
                position={markerPosition}
                opacity={opacity * markerOpacity * starReveal}
                selected={star.name === selectedName}
                hovered={star.name === hoveredName}
              />
              <StellarSignature
                star={star}
                position={markerPosition}
                opacity={opacity * markerOpacity * starReveal * (star.id === 'altair' || star.id === 'arcturus' ? 0.78 : 0.48)}
                selected={star.name === selectedName}
                hovered={star.name === hoveredName}
              />
              <CosmicMarker
                id={star.id}
                label={star.name}
                secondary={distanceLabel}
                position={markerPosition}
                color={star.color}
                size={star.size * (star.id === 'arcturus' ? 2.25 : star.id === 'altair' ? 2.08 : 1.9)}
                selected={star.name === selectedName}
                hovered={star.name === hoveredName}
                opacity={opacity * markerOpacity * starReveal}
                labelVisible={showLabels && index < maxVisibleLabels && starReveal > 0.45}
                interactive={interactive && starReveal > 0.28}
                interactionRadius={Math.max(1.5, star.size * unitsPerLightYear * 1.1)}
                labelOffset={[
                  0,
                  star.name === selectedName
                    ? Math.max(1.8, star.size * 1.35)
                    : Math.max(0.9, star.size * 0.86) + (index % 3 - 1) * 0.34,
                  0,
                ]}
                labelDistanceFactor={null}
                minPointSize={star.id === 'arcturus' ? 24 : star.id === 'altair' ? 22 : 19}
                maxPointSize={star.id === 'arcturus' ? 72 : star.id === 'altair' ? 68 : 62}
                textured
                spikeStrength={star.spectralClass.startsWith('A') ? 0.34 : star.spectralClass.startsWith('G') || star.spectralClass.startsWith('F') ? 0.22 : 0.14}
                metadata={{ ...star, kind: 'featured-star', positionLy: star.positionLy }}
                onSelect={onStarSelect}
                onContextMenu={onStarContextMenu}
                onPointerEnter={onStarPointerEnter}
                onPointerLeave={onStarPointerLeave}
                renderOrder={7}
              />
            </group>
          )
        })}
    </group>
  )
}
