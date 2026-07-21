import { Suspense, useMemo, useRef } from 'react'
import { Html, Line, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as THREE from 'three'
import { missionObjects } from '../data/missions/missionObjects'
import { timelineRuntime } from '../systems/time/timelineRuntime'
import { useSolarStore } from '../store/useSolarStore'

function prepareTrajectory(trajectory) {
  return trajectory.map((point) => ({ time: Date.parse(point.date), position: new THREE.Vector3(...point.position) }))
}

function interpolateTrajectory(samples, timeMs, target) {
  if (timeMs <= samples[0].time) return target.copy(samples[0].position)
  if (timeMs >= samples[samples.length - 1].time) return target.copy(samples[samples.length - 1].position)
  const nextIndex = samples.findIndex((sample) => sample.time >= timeMs)
  const previousIndex = Math.max(0, nextIndex - 1)
  const amount = THREE.MathUtils.clamp((timeMs - samples[previousIndex].time) / (samples[nextIndex].time - samples[previousIndex].time), 0, 1)
  return target.lerpVectors(samples[previousIndex].position, samples[nextIndex].position, amount)
}

function MissionModel({ mission, positionsRef }) {
  const gltf = useGLTF(mission.modelUrl)
  const rootRef = useRef()
  const visualRef = useRef()
  const labelRef = useRef()
  const selectedName = useSolarStore((state) => state.selectedName)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const labelMode = useSolarStore((state) => state.labelMode)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const model = useMemo(() => {
    const next = clone(gltf.scene)
    next.updateMatrixWorld(true)
    const oversizedSourceDecorations = []
    next.traverse((child) => {
      if (!child.isMesh) return
      const sourceSize = new THREE.Box3().setFromObject(child).getSize(new THREE.Vector3())
      // The Voyager asset contains four enormous Sketchfab presentation
      // shells. They are not spacecraft geometry and made the real probe
      // normalize down to a nearly invisible speck.
      if (Math.max(sourceSize.x, sourceSize.y, sourceSize.z) > 50) {
        oversizedSourceDecorations.push(child)
        return
      }
      child.castShadow = false
      child.receiveShadow = false
      child.frustumCulled = false
      if (child.material) {
        child.material = child.material.clone()
        child.material.side = THREE.DoubleSide
        child.material.transparent = false
        child.material.opacity = 1
        if (child.material.color) {
          const luminance = child.material.color.r * 0.2126 + child.material.color.g * 0.7152 + child.material.color.b * 0.0722
          if (luminance < 0.16) child.material.color.lerp(new THREE.Color('#aebbc5'), 0.42)
          else child.material.color.lerp(new THREE.Color('#eef6fa'), 0.08)
        }
        if ('metalness' in child.material) child.material.metalness = Math.min(child.material.metalness ?? 0.45, 0.72)
        if ('roughness' in child.material) child.material.roughness = THREE.MathUtils.clamp(child.material.roughness ?? 0.48, 0.28, 0.68)
        if (child.material.emissive) {
          child.material.emissive.copy(child.material.color ?? new THREE.Color('#d7eef5')).multiplyScalar(0.22)
          child.material.emissiveIntensity = Math.max(child.material.emissiveIntensity ?? 0, 0.34)
        }
        child.material.needsUpdate = true
      }
    })
    oversizedSourceDecorations.forEach((child) => child.parent?.remove(child))
    next.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(next)
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    const maxDimension = Math.max(size.x, size.y, size.z, 0.001)
    const normalizedScale = mission.displayScale / maxDimension
    next.position.copy(center).multiplyScalar(-normalizedScale)
    next.scale.setScalar(normalizedScale)
    return next
  }, [gltf.scene, mission.displayScale])
  const position = useMemo(() => new THREE.Vector3(), [])
  const previous = useMemo(() => new THREE.Vector3(), [])
  const velocity = useMemo(() => new THREE.Vector3(), [])
  const orientation = useMemo(() => new THREE.Quaternion(), [])
  const forwardAxis = useMemo(() => new THREE.Vector3(0, 0, 1), [])
  const samples = useMemo(() => prepareTrajectory(mission.trajectory), [mission.trajectory])
  const selected = selectedName === mission.name
  const hovered = hoveredName === mission.name

  useFrame((_, delta) => {
    if (!rootRef.current) return
    previous.copy(position)
    interpolateTrajectory(samples, timelineRuntime.getCurrentTimeMs(), position)
    rootRef.current.position.copy(position)
    const storedPosition = positionsRef.current[mission.id] ?? new THREE.Vector3()
    storedPosition.copy(position)
    positionsRef.current[mission.name] = storedPosition
    positionsRef.current[mission.id] = storedPosition
    if (visualRef.current) {
      const target = hovered || selected ? 1.08 : 1
      visualRef.current.scale.setScalar(THREE.MathUtils.damp(visualRef.current.scale.x, target, 8, delta))
      velocity.copy(position).sub(previous)
      if (velocity.lengthSq() > 0.000001) visualRef.current.quaternion.slerp(orientation.setFromUnitVectors(forwardAxis, velocity.normalize()), 1 - Math.exp(-delta * 3))
    }
    if (labelRef.current) labelRef.current.style.opacity = labelMode === 'off' ? '0' : hovered || selected ? '1' : '0.72'
  })

  const interact = {
    onClick: (event) => { event.stopPropagation(); selectBody(mission.name) },
    onContextMenu: (event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: mission.id, objectType: 'spacecraft' }) },
    onPointerOver: (event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredName(mission.name) },
    onPointerOut: (event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName(mission.name) },
  }

  return (
    <group ref={rootRef}>
      <group ref={visualRef}>
        <group rotation={mission.modelRotation}>
          <primitive object={model} />
        </group>
        <group visible={hovered || selected} raycast={() => null}>
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={mission.displayScale * 0.42}>
            <torusGeometry args={[1, 0.005, 8, 96]} />
            <meshBasicMaterial color={mission.color} transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]} scale={mission.displayScale * 0.42}>
            <torusGeometry args={[1, 0.003, 8, 96]} />
            <meshBasicMaterial color={mission.color} transparent opacity={0.08} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
        <directionalLight color="#f2fbff" intensity={2.8} position={[3, 4, 5]} />
        <directionalLight color="#78bce8" intensity={1.25} position={[-4, 1, -3]} />
        <pointLight color={mission.color} intensity={hovered || selected ? 3.4 : 1.2} distance={5.5} decay={1.6} />
      </group>
      <mesh scale={Math.max(0.72, mission.displayScale * 0.7)} {...interact}>
        <sphereGeometry args={[1, 18, 18]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {labelMode !== 'off' && <HtmlLabel labelRef={labelRef} mission={mission} detailed={labelMode === 'detailed'} selected={selected} />}
    </group>
  )
}

function MissionProxyMarker({ mission, positionsRef, loading = false }) {
  const rootRef = useRef()
  const pulseRef = useRef()
  const position = useMemo(() => new THREE.Vector3(), [])
  const updateAccumulator = useRef(1)
  const samples = useMemo(() => prepareTrajectory(mission.trajectory), [mission.trajectory])
  const selectedName = useSolarStore((state) => state.selectedName)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const labelMode = useSolarStore((state) => state.labelMode)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const selected = selectedName === mission.name
  const hovered = hoveredName === mission.name
  useFrame(({ clock }, delta) => {
    updateAccumulator.current += delta
    if (updateAccumulator.current < 0.1 && !selected) return
    updateAccumulator.current = 0
    interpolateTrajectory(samples, timelineRuntime.getCurrentTimeMs(), position)
    if (rootRef.current) rootRef.current.position.copy(position)
    if (pulseRef.current) {
      const pulse = 0.88 + (Math.sin(clock.elapsedTime * 3.4) * 0.5 + 0.5) * 0.32
      pulseRef.current.scale.setScalar(pulse)
    }
    const stored = positionsRef.current[mission.id] ?? new THREE.Vector3()
    stored.copy(position)
    positionsRef.current[mission.name] = stored
    positionsRef.current[mission.id] = stored
  })
  const interact = {
    onClick: (event) => { event.stopPropagation(); selectBody(mission.name) },
    onPointerOver: (event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredName(mission.name) },
    onPointerOut: (event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName(mission.name) },
  }
  return <group ref={rootRef}>
    <mesh ref={pulseRef} scale={hovered || selected ? 0.86 : 0.72} {...interact}><octahedronGeometry args={[1, 1]} /><meshBasicMaterial color={mission.color} wireframe transparent opacity={0.52} depthWrite={false} toneMapped={false} /></mesh>
    <mesh scale={0.16}><sphereGeometry args={[1, 16, 16]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
    <pointLight color={mission.color} intensity={2.4} distance={4} decay={2} />
    {labelMode !== 'off' && <Html center position={[0, 1.05, 0]} distanceFactor={6} zIndexRange={[0, 3]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-cyan-300/32 bg-[#020812]/90 px-3 py-2 text-[9px] uppercase tracking-[0.16em] text-cyan-50">{mission.name}{loading && <span className="ml-2 text-cyan-200/48">Loading detail</span>}</div></Html>}
  </group>
}

function HtmlLabel({ labelRef, mission, detailed, selected }) {
  return <Html center position={[0, mission.displayScale * 0.8 + 0.32, 0]} distanceFactor={6} zIndexRange={[0, 3]} style={{ pointerEvents: 'none' }}><div ref={labelRef} className={`max-w-[260px] border px-3 py-2 uppercase shadow-[0_0_20px_rgba(79,216,255,.18)] ${selected ? 'border-cyan-200/65 bg-cyan-950/90 text-white' : 'border-cyan-300/30 bg-[#020812]/86 text-cyan-50'}`}><span className="block whitespace-nowrap text-[11px] tracking-[0.18em]">{mission.name}</span>{detailed && <span className="mt-1 block whitespace-nowrap text-[8px] normal-case tracking-normal text-cyan-100/62">{mission.mission} · reconstructed path</span>}</div></Html>
}

function MissionTrajectory({ mission }) {
  const visibleTrajectoryIds = useSolarStore((state) => state.visibleTrajectoryIds)
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const curve = useMemo(() => new THREE.CatmullRomCurve3(mission.trajectory.map((point) => new THREE.Vector3(...point.position))), [mission.trajectory])
  if (!visibleTrajectoryIds.includes(mission.id) && selectedName !== mission.name) return null
  const interact = {
    onClick: (event) => { event.stopPropagation(); selectBody(mission.name) },
    onContextMenu: (event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: mission.id, objectType: 'spacecraft' }) },
    onPointerOver: (event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredName(mission.name) },
    onPointerOut: (event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName(mission.name) },
  }
  return (
    <group>
      <Line points={mission.trajectory.map((point) => point.position)} color={selectedName === mission.name ? '#d9f7ff' : mission.color} lineWidth={selectedName === mission.name ? 1.15 : 0.8} transparent opacity={selectedName === mission.name ? 0.48 : 0.28} depthWrite={false} toneMapped={false} />
      <mesh {...interact}>
        <tubeGeometry args={[curve, 72, 0.13, 6, false]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}

export function MissionSpacecraftLayer({ positionsRef }) {
  const currentDateMs = useSolarStore((state) => state.currentDateMs)
  const selectedName = useSolarStore((state) => state.selectedName)
  const activeMissions = missionObjects.filter((mission) => {
    const started = currentDateMs >= Date.parse(mission.startDate)
    const notEnded = !mission.endDate || currentDateMs <= Date.parse(mission.endDate)
    return (started && notEnded) || selectedName === mission.name
  })
  return <group>{activeMissions.map((mission) => <group key={mission.id}>
    <MissionTrajectory mission={mission} />
    {selectedName === mission.name
      ? <Suspense fallback={<MissionProxyMarker mission={mission} positionsRef={positionsRef} loading />}><MissionModel mission={mission} positionsRef={positionsRef} /></Suspense>
      : <MissionProxyMarker mission={mission} positionsRef={positionsRef} />}
  </group>)}</group>
}
