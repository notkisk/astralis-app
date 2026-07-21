import { Html } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { CosmicMarker } from './CosmicMarker'

const TAU = Math.PI * 2
const ARM_NAMES = ['Orion Spur', 'Sagittarius Arm', 'Perseus Arm', 'Scutum-Centaurus Arm', 'Norma Arm']
const ARM_PHASES = [0, TAU / 4, TAU / 2, TAU * 0.75, TAU * 0.88]
const MESSIER_OBJECTS = [
  { id: 'm42', label: 'M42', position: [29, 0.8, -13], color: '#68cfff' },
  { id: 'm8', label: 'M8', position: [10, 0.65, 25], color: '#ff85a8' },
  { id: 'm13', label: 'M13', position: [-28, 2.2, 8], color: '#d9e6ff' },
  { id: 'm45', label: 'M45', position: [34, 1.4, 18], color: '#8dbaff' },
  { id: 'm54', label: 'M54', position: [-8, 1.1, -32], color: '#ffd2a0' },
]

function createArmGeometry(armIndex, radius) {
  const segments = 96
  const positions = new Float32Array(segments * 3)
  for (let index = 0; index < segments; index += 1) {
    const progress = index / (segments - 1)
    const normalizedRadius = 0.16 + progress * 0.78
    const radial = radius * normalizedRadius
    const angle = ARM_PHASES[armIndex] + Math.log(normalizedRadius / 0.1) * 1.72
    positions[index * 3] = Math.cos(angle) * radial
    positions[index * 3 + 1] = 0.26
    positions[index * 3 + 2] = Math.sin(angle) * radial
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  return geometry
}

function armLabelPosition(armIndex, radius) {
  const normalizedRadius = 0.58
  const radial = radius * normalizedRadius
  const angle = ARM_PHASES[armIndex] + Math.log(normalizedRadius / 0.1) * 1.72
  return [Math.cos(angle) * radial, 1.2, Math.sin(angle) * radial]
}

function SpiralArm({ armIndex, radius, opacity }) {
  const geometry = useMemo(() => createArmGeometry(armIndex, radius), [armIndex, radius])
  const labelPosition = useMemo(() => armLabelPosition(armIndex, radius), [armIndex, radius])
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group>
      <line geometry={geometry} renderOrder={3} raycast={() => null}>
        <lineBasicMaterial color="#4bd9ff" transparent opacity={opacity * 0.075} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </line>
      <line geometry={geometry} renderOrder={4} raycast={() => null}>
        <lineBasicMaterial color="#b8f1ff" transparent opacity={opacity * 0.18} depthWrite={false} toneMapped={false} />
      </line>
      {opacity > 0.3 && (
        <Html position={labelPosition} center distanceFactor={16} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}>
          <div style={{
            color: '#95eaff',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '14px',
            letterSpacing: '0.07em',
            opacity: Math.min(0.82, opacity),
            textShadow: '0 0 12px rgba(62, 207, 235, 0.38)',
            whiteSpace: 'nowrap',
          }}>
            {ARM_NAMES[armIndex]}
          </div>
        </Html>
      )}
    </group>
  )
}

export function GalacticStructureOverlay({
  visible = true,
  opacity = 1,
  radius = 72,
  showLabels = true,
  position,
  rotation,
  scale,
}) {
  if (!visible) return null
  return (
    <group name="galactic-structure-overlay" position={position} rotation={rotation} scale={scale}>
      {ARM_NAMES.map((name, armIndex) => (
        <SpiralArm key={name} armIndex={armIndex} radius={radius} opacity={opacity} />
      ))}
      {MESSIER_OBJECTS.map((object) => (
        <CosmicMarker
          key={object.id}
          id={object.id}
          label={object.label}
          secondary="Deep-space object"
          position={object.position}
          color={object.color}
          size={0.9}
          opacity={opacity * 0.86}
          labelVisible={showLabels && opacity > 0.48}
          interactive={false}
          labelOffset={[0, 1.1, 0]}
          labelDistanceFactor={28}
          metadata={{ kind: 'messier-object' }}
          renderOrder={7}
        />
      ))}
    </group>
  )
}
