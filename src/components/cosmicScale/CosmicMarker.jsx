import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GpuPointCloud } from './GpuPointCloud'

const LABEL_STYLE = {
  background: 'rgba(2, 8, 17, 0.82)',
  border: '1px solid rgba(135, 220, 255, 0.34)',
  color: '#e8f7ff',
  fontFamily: 'ui-sans-serif, system-ui, sans-serif',
  fontSize: '10px',
  letterSpacing: '0',
  lineHeight: 1.25,
  padding: '5px 7px',
  pointerEvents: 'none',
  textAlign: 'left',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
}

const SECONDARY_STYLE = {
  color: 'rgba(183, 226, 246, 0.7)',
  fontSize: '8px',
  marginTop: '2px',
}

export function CosmicMarker({
  id,
  label,
  secondary,
  position = [0, 0, 0],
  color = '#dff6ff',
  size = 1,
  opacity = 1,
  selected = false,
  hovered = false,
  visible = true,
  labelVisible = true,
  interactive = false,
  interactionRadius = 0.7,
  minHitSizePx = 22,
  labelOffset = [0, 0.9, 0],
  labelDistanceFactor = 70,
  minPointSize = 5.5,
  maxPointSize = 34,
  textured = false,
  spikeStrength = 0.22,
  metadata,
  onSelect,
  onContextMenu,
  onPointerEnter,
  onPointerLeave,
  renderOrder = 8,
}) {
  const hitTarget = useRef()
  const worldPosition = useMemo(() => new THREE.Vector3(), [])
  const worldScale = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size: viewportSize }) => {
    if (!hitTarget.current || !interactive) return
    hitTarget.current.getWorldPosition(worldPosition)
    hitTarget.current.parent?.getWorldScale(worldScale)
    const distance = Math.max(0.01, camera.position.distanceTo(worldPosition))
    const fov = THREE.MathUtils.degToRad(camera.fov ?? 48)
    const desiredWorldRadius = distance * Math.tan(fov * 0.5) * (minHitSizePx * 2 / Math.max(viewportSize.height, 1))
    const parentScale = Math.max(worldScale.x, worldScale.y, worldScale.z, 0.0001)
    const localScale = Math.max(1, desiredWorldRadius / Math.max(interactionRadius * parentScale, 0.0001))
    hitTarget.current.scale.setScalar(localScale)
  })
  const pointData = useMemo(() => {
    const markerColor = new THREE.Color(color)
    return {
      positions: new Float32Array([0, 0, 0]),
      colors: new Float32Array([markerColor.r, markerColor.g, markerColor.b]),
      sizes: new Float32Array([size * 5.5 * (selected ? 1.5 : hovered ? 1.28 : 1)]),
      alphas: new Float32Array([1]),
    }
  }, [color, hovered, selected, size])
  const marker = useMemo(() => ({ id, label, position, metadata }), [id, label, metadata, position])

  return (
    <group name={`cosmic-marker-${id}`} position={position} visible={visible}>
      <GpuPointCloud
        name={`${id}-visual`}
        data={pointData}
        opacity={Math.min(1, opacity * (selected ? 1.2 : hovered ? 1.12 : 1))}
        attenuation={105}
        minPointSize={selected ? Math.max(minPointSize * 1.5, 12) : hovered ? Math.max(minPointSize * 1.25, 10) : minPointSize}
        maxPointSize={selected ? Math.max(maxPointSize, 42) : hovered ? Math.max(maxPointSize, 36) : maxPointSize}
        brightness={textured ? 1.08 : 0.8}
        coreBoost={textured ? 3.25 : 2.2}
        coreRadius={textured ? 0.17 : 0.12}
        coreStrength={textured ? 1 : 0.85}
        haloPower={textured ? 1.82 : 2.15}
        surfaceDetail={textured ? 1 : 0}
        spikeStrength={textured ? spikeStrength : 0}
        depthTest={!textured}
        renderOrder={renderOrder}
        frustumCulled={false}
      />
      {interactive && (
        <mesh
          ref={hitTarget}
          name={`${id}-hit-target`}
          userData={marker}
          onClick={(event) => { event.stopPropagation(); onSelect?.(marker, event) }}
          onContextMenu={(event) => {
            event.nativeEvent.preventDefault()
            event.stopPropagation()
            onContextMenu?.(marker, event)
          }}
          onPointerOver={(event) => { event.stopPropagation(); onPointerEnter?.(marker, event) }}
          onPointerOut={(event) => { event.stopPropagation(); onPointerLeave?.(marker, event) }}
        >
          <sphereGeometry args={[interactionRadius, 12, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}
      {(labelVisible || selected) && opacity > 0 && (
        <Html
          position={labelOffset}
          center
          {...(Number.isFinite(labelDistanceFactor) ? { distanceFactor: labelDistanceFactor } : {})}
          zIndexRange={[0, 4]}
          style={{ pointerEvents: interactive ? 'auto' : 'none' }}
        >
          <div
            onClick={interactive ? (event) => { event.stopPropagation(); onSelect?.(marker, event) } : undefined}
            onContextMenu={interactive ? (event) => { event.preventDefault(); event.stopPropagation(); onContextMenu?.(marker, { nativeEvent: event }) } : undefined}
            onPointerEnter={interactive ? (event) => { event.stopPropagation(); onPointerEnter?.(marker, event) } : undefined}
            onPointerLeave={interactive ? (event) => { event.stopPropagation(); onPointerLeave?.(marker, event) } : undefined}
            style={{ ...LABEL_STYLE, pointerEvents: interactive ? 'auto' : 'none', cursor: interactive ? 'pointer' : 'default', border: selected || hovered ? '1px solid rgba(111, 240, 255, 0.72)' : LABEL_STYLE.border, boxShadow: selected || hovered ? '0 0 18px rgba(79, 216,255,0.24)' : 'none', opacity: Math.min(1, opacity * 1.2), transform: hovered && !selected ? 'scale(1.035)' : 'none', transition: 'border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease' }}
          >
            <div>{label}</div>
            {secondary && <div style={SECONDARY_STYLE}>{secondary}</div>}
          </div>
        </Html>
      )}
    </group>
  )
}
