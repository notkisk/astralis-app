import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useSolarStore } from '../../store/useSolarStore'

import skyboxRight from '../../assets/textures/skybox-2k/right.png?url'
import skyboxLeft from '../../assets/textures/skybox-2k/left.png?url'
import skyboxTop from '../../assets/textures/skybox-2k/top.png?url'
import skyboxBottom from '../../assets/textures/skybox-2k/bottom.png?url'
import skyboxFront from '../../assets/textures/skybox-2k/front.png?url'
import skyboxBack from '../../assets/textures/skybox-2k/back.png?url'

const SKYBOX_FACES = [
  skyboxRight,
  skyboxLeft,
  skyboxTop,
  skyboxBottom,
  skyboxFront,
  skyboxBack,
]

const MODE_TUNING = {
  solar: { backgroundIntensity: 0.72, accentOpacity: 0.42 },
  stars: { backgroundIntensity: 0.82, accentOpacity: 0.58 },
  'deep-space': { backgroundIntensity: 0.46, accentOpacity: 0.26 },
}

function mulberry32(seed) {
  let value = seed >>> 0
  return () => {
    value += 0x6d2b79f5
    let result = value
    result = Math.imul(result ^ (result >>> 15), result | 1)
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61)
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296
  }
}

function createAccentStarGeometry() {
  const count = 720
  const random = mulberry32(0xa57a5b0)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const palette = ['#dcecff', '#b9d9ff', '#fff0c2', '#f2c8aa']
  const color = new THREE.Color()

  for (let index = 0; index < count; index += 1) {
    const radius = THREE.MathUtils.lerp(125, 165, random())
    const y = random() * 2 - 1
    const theta = random() * Math.PI * 2
    const horizontal = Math.sqrt(Math.max(0, 1 - y * y))

    positions[index * 3] = radius * horizontal * Math.cos(theta)
    positions[index * 3 + 1] = radius * y
    positions[index * 3 + 2] = radius * horizontal * Math.sin(theta)

    color.set(palette[Math.floor(random() * palette.length)])
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b
    sizes[index] = THREE.MathUtils.lerp(1.2, 3.6, Math.pow(random(), 2.8))
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geometry.computeBoundingSphere()
  return geometry
}

const accentStarVertex = `
  attribute float aSize;
  attribute vec3 color;
  varying vec3 vColor;
  uniform float uPixelRatio;
  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (90.0 / max(20.0, -viewPosition.z)), 1.0, 3.4);
    vColor = color;
  }
`

const accentStarFragment = `
  precision highp float;
  varying vec3 vColor;
  uniform float uOpacity;
  void main() {
    vec2 point = gl_PointCoord - 0.5;
    float radius = length(point);
    if (radius > 0.5) discard;
    float core = smoothstep(0.14, 0.0, radius);
    float halo = pow(smoothstep(0.5, 0.06, radius), 3.4);
    float alpha = (core * 0.85 + halo * 0.45) * uOpacity;
    gl_FragColor = vec4(vColor * (0.7 + core * 0.55), alpha);
  }
`

function CubeSkyBackground({ mode }) {
  const scene = useThree((state) => state.scene)
  const tuning = MODE_TUNING[mode] ?? MODE_TUNING.solar
  const cubeTexture = useMemo(() => {
    const texture = new THREE.CubeTextureLoader().load(SKYBOX_FACES)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.mapping = THREE.CubeReflectionMapping
    texture.generateMipmaps = false
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    return texture
  }, [])

  useEffect(() => {
    const previousBackground = scene.background
    const previousIntensity = scene.backgroundIntensity
    scene.background = cubeTexture
    scene.backgroundIntensity = tuning.backgroundIntensity

    return () => {
      if (scene.background === cubeTexture) scene.background = previousBackground
      scene.backgroundIntensity = previousIntensity
    }
  }, [cubeTexture, scene, tuning.backgroundIntensity])

  useEffect(() => () => cubeTexture.dispose(), [cubeTexture])
  return null
}

function AccentStars({ mode }) {
  const materialRef = useRef()
  const geometry = useMemo(() => createAccentStarGeometry(), [])
  const tuning = MODE_TUNING[mode] ?? MODE_TUNING.solar
  const uniforms = useMemo(() => ({
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.6) },
    uOpacity: { value: tuning.accentOpacity },
  }), [tuning.accentOpacity])

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((_, delta) => {
    if (!materialRef.current) return
    materialRef.current.uniforms.uOpacity.value = THREE.MathUtils.damp(
      materialRef.current.uniforms.uOpacity.value,
      tuning.accentOpacity,
      3,
      delta,
    )
  })

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={-20} raycast={() => {}}>
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={accentStarVertex}
        fragmentShader={accentStarFragment}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}

export function DeepSpaceSkybox() {
  const accentRef = useRef()
  const camera = useThree((state) => state.camera)
  const mode = useSolarStore((state) => state.explorerMode)

  useFrame(() => {
    if (accentRef.current) accentRef.current.position.copy(camera.position)
  })

  return (
    <>
      <CubeSkyBackground mode={mode} />
      <group ref={accentRef} name="decorative-deep-space-accents">
        <AccentStars mode={mode} />
      </group>
    </>
  )
}
