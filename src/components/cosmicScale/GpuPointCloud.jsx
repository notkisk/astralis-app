import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'

const pointVertexShader = `
  attribute float aSize;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uAttenuation;
  uniform float uMaxPointSize;
  uniform float uMinPointSize;
  uniform float uPixelRatio;
  uniform float uPointScale;
  uniform float uRevealRadius;
  uniform float uRevealSoftness;
  uniform float uHideInnerRadius;
  uniform float uInnerSoftness;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    float perspective = uAttenuation / max(1.0, -viewPosition.z);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp(aSize * uPointScale * uPixelRatio * perspective, uMinPointSize, uMaxPointSize);
    vColor = color;
    float pointDistance = length(position);
    float revealStart = uRevealRadius * max(0.01, 1.0 - uRevealSoftness);
    float outerFade = 1.0 - smoothstep(revealStart, uRevealRadius, pointDistance);
    float innerStart = uHideInnerRadius * max(0.01, 1.0 - uInnerSoftness);
    float innerFade = uHideInnerRadius <= 0.0 ? 1.0 : smoothstep(innerStart, uHideInnerRadius, pointDistance);
    vAlpha = aAlpha * outerFade * innerFade;
  }
`

const pointFragmentShader = `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uBrightness;
  uniform float uCoreBoost;
  uniform float uCoreRadius;
  uniform float uCoreStrength;
  uniform float uHaloPower;
  uniform float uOpacity;
  uniform float uSurfaceDetail;
  uniform float uSpikeStrength;

  void main() {
    vec2 point = gl_PointCoord - 0.5;
    float radius = length(point);
    if (radius > 0.5) discard;
    float halo = pow(smoothstep(0.5, 0.0, radius), uHaloPower);
    float core = smoothstep(uCoreRadius, 0.0, radius);
    float photosphere = smoothstep(0.34, 0.12, radius);
    float limb = pow(max(0.0, 1.0 - radius / 0.36), 0.42);
    float granulation = 0.5 + 0.5 * sin(point.x * 91.0 + sin(point.y * 73.0) * 2.4) * sin(point.y * 83.0 - point.x * 19.0);
    float horizontalSpike = exp(-abs(point.y) * 74.0) * pow(max(0.0, 1.0 - abs(point.x) * 2.0), 2.4);
    float verticalSpike = exp(-abs(point.x) * 88.0) * pow(max(0.0, 1.0 - abs(point.y) * 2.0), 2.8);
    float spikes = (horizontalSpike + verticalSpike * 0.58) * uSpikeStrength;
    float texturedCore = photosphere * (0.54 + limb * 0.52) * uSurfaceDetail;
    float alpha = min(1.0, (halo + core * uCoreStrength + texturedCore * 0.72 + spikes) * vAlpha * uOpacity);
    vec3 surface = vColor * (uBrightness + core * uCoreBoost + texturedCore * (0.82 + granulation * 0.42));
    surface += vColor * spikes * 1.7;
    gl_FragColor = vec4(surface, alpha);
  }
`

const disableRaycast = () => null

function createGeometry(data) {
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(data.positions, 3)
  const color = new THREE.BufferAttribute(data.colors, 3)
  const size = new THREE.BufferAttribute(data.sizes, 1)
  const alpha = new THREE.BufferAttribute(data.alphas, 1)

  position.setUsage(THREE.StaticDrawUsage)
  color.setUsage(THREE.StaticDrawUsage)
  size.setUsage(THREE.StaticDrawUsage)
  alpha.setUsage(THREE.StaticDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', color)
  geometry.setAttribute('aSize', size)
  geometry.setAttribute('aAlpha', alpha)
  geometry.computeBoundingSphere()
  return geometry
}

export function GpuPointCloud({
  data,
  visible = true,
  opacity = 1,
  pointScale = 1,
  revealRadius = 1000000,
  revealSoftness = 0.16,
  hideInnerRadius = 0,
  innerSoftness = 0.2,
  attenuation = 115,
  minPointSize = 0.65,
  maxPointSize = 8,
  brightness = 0.72,
  coreBoost = 1.3,
  coreRadius = 0.13,
  coreStrength = 0.7,
  haloPower = 2.4,
  surfaceDetail = 0,
  spikeStrength = 0,
  blending = THREE.AdditiveBlending,
  depthTest = true,
  renderOrder = 0,
  frustumCulled = true,
  name,
  position,
  rotation,
  scale,
}) {
  const pixelRatio = useThree((state) => Math.min(state.gl.getPixelRatio(), 2))
  const geometry = useMemo(() => createGeometry(data), [data])
  const uniforms = useMemo(() => ({
    uAttenuation: { value: attenuation },
    uBrightness: { value: brightness },
    uCoreBoost: { value: coreBoost },
    uCoreRadius: { value: coreRadius },
    uCoreStrength: { value: coreStrength },
    uHaloPower: { value: haloPower },
    uMaxPointSize: { value: maxPointSize },
    uMinPointSize: { value: minPointSize },
    uOpacity: { value: opacity },
    uPixelRatio: { value: pixelRatio },
    uPointScale: { value: pointScale },
    uRevealRadius: { value: revealRadius },
    uRevealSoftness: { value: revealSoftness },
    uHideInnerRadius: { value: hideInnerRadius },
    uInnerSoftness: { value: innerSoftness },
    uSpikeStrength: { value: spikeStrength },
    uSurfaceDetail: { value: surfaceDetail },
  // Uniform objects stay stable so opacity crossfades never replace shader state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [])

  useLayoutEffect(() => {
    uniforms.uAttenuation.value = attenuation
    uniforms.uBrightness.value = brightness
    uniforms.uCoreBoost.value = coreBoost
    uniforms.uCoreRadius.value = coreRadius
    uniforms.uCoreStrength.value = coreStrength
    uniforms.uHaloPower.value = haloPower
    uniforms.uMaxPointSize.value = maxPointSize
    uniforms.uMinPointSize.value = minPointSize
    uniforms.uOpacity.value = opacity
    uniforms.uPixelRatio.value = pixelRatio
    uniforms.uPointScale.value = pointScale
    uniforms.uRevealRadius.value = revealRadius
    uniforms.uRevealSoftness.value = revealSoftness
    uniforms.uHideInnerRadius.value = hideInnerRadius
    uniforms.uInnerSoftness.value = innerSoftness
    uniforms.uSpikeStrength.value = spikeStrength
    uniforms.uSurfaceDetail.value = surfaceDetail
  }, [attenuation, brightness, coreBoost, coreRadius, coreStrength, haloPower, hideInnerRadius, innerSoftness, maxPointSize, minPointSize, opacity, pixelRatio, pointScale, revealRadius, revealSoftness, spikeStrength, surfaceDetail, uniforms])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <points
      name={name}
      geometry={geometry}
      visible={visible}
      position={position}
      rotation={rotation}
      scale={scale}
      renderOrder={renderOrder}
      frustumCulled={frustumCulled}
      raycast={disableRaycast}
    >
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={pointVertexShader}
        fragmentShader={pointFragmentShader}
        vertexColors
        transparent
        depthWrite={false}
        depthTest={depthTest}
        blending={blending}
        toneMapped={false}
      />
    </points>
  )
}
