import { Html } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { stellarMapRadiusForLightYears } from '../../systems/stellarLod.js'

const MARKERS = [
  { id: '100-au', label: '100 AU', radius: 15, fadeIn: [11.55, 12.25], fadeOut: [13.25, 13.85] },
  { id: '1000-au', label: '1,000 AU', radius: 24, fadeIn: [12.25, 12.95], fadeOut: [14.15, 14.65] },
  { id: '10000-au', label: '10,000 AU', radius: 34, fadeIn: [13.15, 13.85], fadeOut: [14.75, 15.25] },
  { id: '1-ly', label: '1 LIGHT-YEAR', radius: stellarMapRadiusForLightYears(1), fadeIn: [14.35, 14.95], fadeOut: [15.85, 16.35] },
  { id: '10-ly', label: '10 LIGHT-YEARS', radius: stellarMapRadiusForLightYears(10), fadeIn: [15.45, 16.05], fadeOut: [17.15, 17.65] },
  { id: '100-ly', label: '100 LIGHT-YEARS', radius: stellarMapRadiusForLightYears(100), fadeIn: [16.45, 17.05], fadeOut: [18.1, 18.6] },
  { id: '1000-ly', label: '1,000 LIGHT-YEARS', radius: stellarMapRadiusForLightYears(1_000), fadeIn: [17.15, 17.7], fadeOut: [18.95, 19.4] },
  { id: '10000-ly', label: '10,000 LIGHT-YEARS', radius: stellarMapRadiusForLightYears(10_000), fadeIn: [17.75, 18.35], fadeOut: [19.75, 20.25] },
  { id: '100000-ly', label: '100,000 LIGHT-YEARS', radius: stellarMapRadiusForLightYears(100_000), fadeIn: [18.65, 19.2], fadeOut: [20.3, 20.75] },
]

const GRID_TIERS = [
  { id: 'au', radius: 42, rings: 9, spokes: 16, fadeIn: [11.15, 11.75], fadeOut: [14.15, 14.7], y: -2.72 },
  { id: 'ly', radius: stellarMapRadiusForLightYears(100), rings: 8, spokes: 18, fadeIn: [14.25, 14.8], fadeOut: [17.95, 18.5], y: -2.66 },
  { id: 'kly', radius: stellarMapRadiusForLightYears(100_000), rings: 5, spokes: 10, fadeIn: [17.8, 18.35], fadeOut: [20.15, 20.55], y: -2.6 },
]

const smoothstep = (start, end, value) => {
  const amount = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return amount * amount * (3 - 2 * amount)
}

const windowOpacity = (scale, marker) => smoothstep(marker.fadeIn[0], marker.fadeIn[1], scale)
  * (1 - smoothstep(marker.fadeOut[0], marker.fadeOut[1], scale))

function SpatialScaleRing({ label, radius, opacity }) {
  const geometry = useMemo(() => {
    const segments = 144
    const positions = new Float32Array(segments * 3)
    for (let index = 0; index < segments; index += 1) {
      const angle = index / segments * Math.PI * 2
      positions[index * 3] = Math.cos(angle) * radius
      positions[index * 3 + 1] = 0
      positions[index * 3 + 2] = Math.sin(angle) * radius
    }
    const result = new THREE.BufferGeometry()
    result.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return result
  }, [radius])

  useEffect(() => () => geometry.dispose(), [geometry])

  if (opacity < 0.002) return null
  return (
    <group name={`cosmic-scale-ring-${label}`}>
      <lineLoop geometry={geometry} renderOrder={-2} raycast={() => null}>
        <lineBasicMaterial
          color="#63d9ee"
          transparent
          opacity={opacity * 0.12}
          depthWrite={false}
          toneMapped={false}
        />
      </lineLoop>
      <Html
        position={[0, 0.45, radius]}
        center
        distanceFactor={140}
        zIndexRange={[0, 2]}
        style={{ pointerEvents: 'none' }}
      >
        <div
          style={{
            color: '#8cecff',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '10px',
            letterSpacing: '0.08em',
            opacity: Math.min(0.78, opacity),
            textShadow: '0 0 12px rgba(62, 213, 242, 0.42)',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </div>
      </Html>
    </group>
  )
}

function createGridGeometry(radius, ringCount, spokeCount) {
  const segments = 96
  const positions = []
  for (let ringIndex = 1; ringIndex <= ringCount; ringIndex += 1) {
    const ringRadius = radius * ringIndex / ringCount
    for (let segment = 0; segment < segments; segment += 1) {
      const start = segment / segments * Math.PI * 2
      const end = (segment + 1) / segments * Math.PI * 2
      positions.push(Math.cos(start) * ringRadius, 0, Math.sin(start) * ringRadius)
      positions.push(Math.cos(end) * ringRadius, 0, Math.sin(end) * ringRadius)
    }
  }
  for (let spoke = 0; spoke < spokeCount; spoke += 1) {
    const angle = spoke / spokeCount * Math.PI * 2
    positions.push(0, 0, 0, Math.cos(angle) * radius, 0, Math.sin(angle) * radius)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return geometry
}

function NavigationGridTier({ tier, opacity }) {
  const geometry = useMemo(() => createGridGeometry(tier.radius, tier.rings, tier.spokes), [tier])
  useEffect(() => () => geometry.dispose(), [geometry])
  if (opacity < 0.002) return null
  return (
    <lineSegments geometry={geometry} position={[0, tier.y, 0]} renderOrder={-4} raycast={() => null}>
      <lineBasicMaterial color="#4cc7df" transparent opacity={opacity * 0.045} depthWrite={false} toneMapped={false} />
    </lineSegments>
  )
}

export function ScaleAwareGrid({ scale, visible = true }) {
  if (!visible) return null
  return (
    <group name="cosmic-scale-aware-grid">
      {GRID_TIERS.map((tier) => (
        <NavigationGridTier key={tier.id} tier={tier} opacity={windowOpacity(scale, tier)} />
      ))}
      <group position={[0, -2.6, 0]}>
      {MARKERS.map((marker) => (
        <SpatialScaleRing
          key={marker.id}
          label={marker.label}
          radius={marker.radius}
          opacity={windowOpacity(scale, marker)}
        />
      ))}
      </group>
    </group>
  )
}
