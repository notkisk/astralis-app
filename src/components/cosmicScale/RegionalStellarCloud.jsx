import { Billboard, Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { CosmicMarker } from './CosmicMarker'
import { GpuPointCloud } from './GpuPointCloud'
import { useCosmicPointData } from './useCosmicPointData'
import { deepSkyObjects } from '../../data/deepSkyObjects'
import { deepSkyStageOpacity } from '../../systems/stellarLod.js'

function seededRandom(seed) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

const nebulaVertexShader = `
  varying vec2 vUv;
  varying vec3 vLocalPosition;
  void main() {
    vUv = uv;
    vLocalPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const nebulaFragmentShader = `
  precision highp float;
  varying vec3 vLocalPosition;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uOpacity;
  uniform float uSeed;
  uniform float uTime;
  uniform vec3 uLocalCamera;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.58;
    for (int i = 0; i < 3; i++) {
      value += noise3(p) * amplitude;
      p = p * 2.07 + vec3(7.17, 3.31, 5.73);
      amplitude *= 0.46;
    }
    return value;
  }

  vec2 intersectBox(vec3 origin, vec3 direction) {
    vec3 inverseDirection = 1.0 / direction;
    vec3 first = (-vec3(0.5) - origin) * inverseDirection;
    vec3 second = (vec3(0.5) - origin) * inverseDirection;
    vec3 nearPlane = min(first, second);
    vec3 farPlane = max(first, second);
    return vec2(max(max(nearPlane.x, nearPlane.y), nearPlane.z), min(min(farPlane.x, farPlane.y), farPlane.z));
  }

  void main() {
    vec3 rayDirection = normalize(vLocalPosition - uLocalCamera);
    vec2 bounds = intersectBox(uLocalCamera, rayDirection);
    if (bounds.x > bounds.y || bounds.y < 0.0) discard;
    float rayStart = max(bounds.x, 0.0);
    float rayLength = max(0.0, bounds.y - rayStart);
    float stepLength = rayLength / 18.0;
    vec3 samplePosition = uLocalCamera + rayDirection * (rayStart + stepLength * 0.5);
    float accumulated = 0.0;
    vec3 accumulatedColor = vec3(0.0);
    float drift = uTime * 0.008;

    for (int sampleIndex = 0; sampleIndex < 18; sampleIndex++) {
      float radius = length(samplePosition * vec3(1.08, 1.18, 0.9)) * 2.0;
      float envelope = 1.0 - smoothstep(0.5, 1.0, radius);
      float broad = fbm(samplePosition * 3.3 + vec3(uSeed * 1.7 + drift, -uSeed, uSeed * 2.1 - drift));
      float detail = noise3(samplePosition * 9.5 + vec3(-uSeed, uSeed * 2.4, drift));
      float filament = pow(max(0.0, 1.0 - abs(sin((samplePosition.x - samplePosition.y * 0.7 + broad) * 12.0))), 3.0);
      float dust = smoothstep(0.43, 0.72, noise3(samplePosition * 5.1 + vec3(4.2, -2.4, uSeed)));
      float density = envelope * smoothstep(0.3, 0.82, broad * 0.72 + detail * 0.25 + filament * 0.18) * (1.0 - dust * 0.58);
      float contribution = density * stepLength * 3.1 * (1.0 - accumulated);
      vec3 gas = mix(uColor * 0.58, uAccent * 1.22, smoothstep(0.32, 0.9, detail + broad * 0.34));
      accumulatedColor += gas * contribution;
      accumulated += contribution;
      samplePosition += rayDirection * stepLength;
    }

    float alpha = min(accumulated * uOpacity, 0.92);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(accumulatedColor * uOpacity, alpha);
  }
`

const clusterFragmentShader = `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uOpacity;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float radius = length(p);
    float halo = pow(max(0.0, 1.0 - radius), 2.6);
    float core = pow(max(0.0, 1.0 - radius * 2.6), 1.4);
    float alpha = (halo * 0.28 + core * 0.72) * uOpacity;
    if (alpha < 0.003) discard;
    vec3 glow = mix(uColor, vec3(1.0, 0.91, 0.72), core * 0.68);
    gl_FragColor = vec4(glow * alpha, alpha);
  }
`

function NebulaVolume({ color, accent, opacity, seed, position, rotation, scale }) {
  const mesh = useRef()
  const localCamera = useMemo(() => new THREE.Vector3(), [])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accent) },
      uOpacity: { value: 1 },
      uSeed: { value: seed },
      uTime: { value: 0 },
      uLocalCamera: { value: new THREE.Vector3() },
    },
    vertexShader: nebulaVertexShader,
    fragmentShader: nebulaFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    side: THREE.BackSide,
    toneMapped: false,
    premultipliedAlpha: true,
  }), [accent, color, seed])

  useFrame(({ camera, clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime
    material.uniforms.uOpacity.value = opacity
    if (mesh.current) {
      localCamera.copy(camera.position)
      mesh.current.worldToLocal(localCamera)
      material.uniforms.uLocalCamera.value.copy(localCamera)
    }
  })
  useEffect(() => () => material.dispose(), [material])

  return (
    <mesh ref={mesh} position={position} rotation={rotation} scale={scale} raycast={() => null} renderOrder={4}>
      <boxGeometry args={[1, 1, 1]} />
      <primitive attach="material" object={material} />
    </mesh>
  )
}

function NebulaCloud({ landmark, index, opacity }) {
  if (landmark.type !== 'nebula') return null
  const palettes = {
    'orion-nebula': ['#15365c', '#79cfff', '#d6a7ff'],
    'lagoon-nebula': ['#5a173b', '#ff9ab4', '#ffd7b0'],
    'eagle-nebula': ['#24372f', '#e0a06f', '#78b8af'],
    'carina-nebula': ['#5a2032', '#ff9a74', '#8bd7ff'],
    'crab-nebula': ['#153a42', '#67d6e8', '#ff9a72'],
  }
  const palette = palettes[landmark.id] ?? ['#213352', landmark.color, '#d6a7ff']
  const dimensions = {
    'lagoon-nebula': [11.5, 6.6],
    'eagle-nebula': [10.2, 7.4],
    'carina-nebula': [13.2, 8.2],
    'crab-nebula': [8.4, 6.8],
  }
  const [width, height] = dimensions[landmark.id] ?? [10.8, 6.6]

  return (
    <NebulaVolume
      color={palette[0]}
      accent={palette[1]}
      opacity={opacity * 0.78}
      seed={index * 0.91 + 0.4}
      position={landmark.position}
      rotation={[0.16 + index * 0.07, -0.34 + index * 0.11, 0.08 - index * 0.05]}
      scale={[width, height, width * 0.58]}
    />
  )
}

function ClusterHalo({ landmark, opacity }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(landmark.color) },
      uOpacity: { value: 1 },
    },
    vertexShader: nebulaVertexShader,
    fragmentShader: clusterFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    premultipliedAlpha: true,
  }), [landmark.color])

  useFrame(() => { material.uniforms.uOpacity.value = opacity })
  useEffect(() => () => material.dispose(), [material])

  return (
    <Billboard position={landmark.position} follow lockX={false} lockY={false} lockZ={false}>
      <mesh scale={landmark.id === 'hercules-cluster' ? [5.8, 5.8, 1] : [3.4, 3.4, 1]} raycast={() => null} renderOrder={4}>
        <planeGeometry args={[1, 1]} />
        <primitive attach="material" object={material} />
      </mesh>
    </Billboard>
  )
}

function DeepSkyLandmark({ landmark, index, opacity }) {
  const pointData = useMemo(() => {
    const random = seededRandom(8803 + index * 907)
    const isGlobular = landmark.type === 'globular-cluster'
    const isOpen = landmark.type === 'open-cluster'
    const count = isGlobular ? 1200 : isOpen ? 320 : 180
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const alphas = new Float32Array(count)
    const baseColor = new THREE.Color(landmark.color)

    for (let pointIndex = 0; pointIndex < count; pointIndex += 1) {
      const radius = Math.pow(random(), isGlobular ? 2.65 : 1.45) * (isGlobular ? 4.2 : isOpen ? 2.6 : 3.1)
      const angle = random() * Math.PI * 2
      const vertical = random() * 2 - 1
      const horizontal = Math.sqrt(Math.max(0, 1 - vertical * vertical))
      const offset = pointIndex * 3
      positions[offset] = Math.cos(angle) * horizontal * radius
      positions[offset + 1] = vertical * radius * (isGlobular ? 1 : 0.34)
      positions[offset + 2] = Math.sin(angle) * horizontal * radius * (isGlobular ? 1 : 0.72)

      const coreWeight = 1 - Math.min(1, radius / (isGlobular ? 4.2 : 3.1))
      const tint = baseColor.clone().lerp(new THREE.Color(isGlobular ? '#ffe8bd' : '#ffffff'), 0.2 + random() * 0.42 + coreWeight * 0.2)
      colors[offset] = tint.r
      colors[offset + 1] = tint.g
      colors[offset + 2] = tint.b
      sizes[pointIndex] = (isGlobular ? 0.55 : 0.72) + random() * (isGlobular ? 1.45 : 1.9) + coreWeight * 0.7
      alphas[pointIndex] = Math.min(1, 0.34 + random() * 0.5 + coreWeight * 0.32)
    }
    return { positions, colors, sizes, alphas }
  }, [index, landmark.color, landmark.type])

  return (
    <>
      {landmark.type === 'globular-cluster' && <ClusterHalo landmark={landmark} opacity={opacity * 0.72} />}
      <GpuPointCloud
        name={`${landmark.id}-stellar-signature`}
        data={pointData}
        position={landmark.position}
        opacity={opacity * (landmark.type === 'globular-cluster' ? 0.94 : 0.78)}
        attenuation={landmark.type === 'globular-cluster' ? 118 : 98}
        minPointSize={landmark.type === 'globular-cluster' ? 0.9 : 0.72}
        maxPointSize={landmark.type === 'globular-cluster' ? 7.2 : 6}
        brightness={landmark.type === 'globular-cluster' ? 0.86 : 0.72}
        coreBoost={landmark.type === 'globular-cluster' ? 2.4 : 1.75}
        coreStrength={0.82}
        haloPower={2.45}
        renderOrder={5}
        frustumCulled={false}
      />
    </>
  )
}

export function RegionalStellarCloud({
  cosmicScale = 17.5,
  visible = true,
  opacity = 1,
  showLabels = true,
  pointCount = 14000,
  radius = 58,
  revealRadius = 58,
  position,
  rotation,
  scale,
  selectedId = null,
  hoveredName = null,
  interactive = false,
  onLandmarkSelect,
  onLandmarkContextMenu,
  onLandmarkPointerEnter,
  onLandmarkPointerLeave,
}) {
  const pointDataOptions = useMemo(() => ({ count: pointCount, radius }), [pointCount, radius])
  const pointData = useCosmicPointData('regional', pointDataOptions)
  const persistentLabelBudget = cosmicScale >= 18.75 ? 2 : cosmicScale >= 18.2 ? 3 : 5
  if (!visible) return null
  return (
    <group name="cosmic-regional-stellar-cloud" position={position} rotation={rotation} scale={scale}>
      {pointData && <GpuPointCloud
        name="regional-stellar-density"
        data={pointData}
        opacity={opacity}
        revealRadius={revealRadius}
        revealSoftness={0.18}
        attenuation={105}
        minPointSize={0.34}
        maxPointSize={4.8}
        brightness={0.48}
        coreBoost={1.08}
        coreStrength={0.58}
        haloPower={2.9}
        renderOrder={1}
      />}
      {showLabels && opacity > 0.3 && (
        <Html position={[9, 1.2, -4]} center distanceFactor={14} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}>
          <div style={{ color: '#b7f4ff', fontSize: '14px', letterSpacing: '0.08em', opacity: Math.min(0.84, opacity), textShadow: '0 0 14px rgba(62, 213, 242, 0.46)', whiteSpace: 'nowrap' }}>
            ORION SPUR
          </div>
        </Html>
      )}
      {deepSkyObjects.map((landmark, index) => {
        const stageOpacity = deepSkyStageOpacity(landmark.distanceLy, cosmicScale, landmark.type)
        const landmarkOpacity = opacity * stageOpacity
        if (landmarkOpacity <= 0.004) return null
        return (
        <group key={landmark.id} name={`deep-sky-stage-${landmark.id}`}>
          <NebulaCloud landmark={landmark} index={index} opacity={landmarkOpacity} />
          <DeepSkyLandmark landmark={landmark} index={index} opacity={landmarkOpacity} />
          <CosmicMarker
            id={landmark.id}
            label={landmark.name}
            secondary={`${landmark.catalogName} | ${landmark.distanceLy.toLocaleString('en-US')} ly | ${landmark.typeLabel}`}
            position={landmark.position}
            color={landmark.color}
            size={selectedId === landmark.id ? 1.18 : 0.9}
            opacity={landmarkOpacity * 0.9}
            selected={selectedId === landmark.id}
            hovered={hoveredName === landmark.name}
            labelVisible={showLabels && landmarkOpacity > 0.46 && (index < persistentLabelBudget || selectedId === landmark.id || hoveredName === landmark.name)}
            interactive={interactive && landmarkOpacity > 0.3}
            interactionRadius={2.8}
            labelOffset={[0, 1.4 + index * 0.14, 0]}
            labelDistanceFactor={null}
            metadata={{ kind: 'deep-sky-object', objectId: landmark.id, objectType: landmark.type }}
            onSelect={() => onLandmarkSelect?.(landmark)}
            onContextMenu={(_, event) => onLandmarkContextMenu?.(landmark, event)}
            onPointerEnter={() => onLandmarkPointerEnter?.(landmark)}
            onPointerLeave={() => onLandmarkPointerLeave?.(landmark)}
            renderOrder={6}
          />
        </group>
        )
      })}
    </group>
  )
}
