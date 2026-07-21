import { Html, Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { missionObjectByName } from '../../data/missions/missionObjects'
import { getSceneObject } from '../../data/sceneObjectCatalog'
import { formatDuration } from '../../systems/sceneTools/measurementMath.js'
import { formatDistanceKm } from '../../systems/units/distanceUnits.js'
import { useSolarStore } from '../../store/useSolarStore'

const resolvePosition = (positionsRef, id) => {
  const live = positionsRef.current[id] ?? positionsRef.current[missionObjectByName[id]?.id]
  if (live) return live
  const rawPosition = getSceneObject(id)?.raw?.position
  return Array.isArray(rawPosition) ? new THREE.Vector3(...rawPosition) : null
}

function FollowPosition({ objectId, positionsRef, children }) {
  const ref = useRef()
  useFrame(() => {
    const position = resolvePosition(positionsRef, objectId)
    if (ref.current && position) ref.current.position.copy(position)
  })
  return <group ref={ref}>{children}</group>
}

function MeasurementLabel({ overlay }) {
  const metadata = overlay.metadata ?? {}
  const lightTime = overlay.type === 'light-travel'
  const distanceUnit = useSolarStore((state) => state.distanceUnit)
  return <div className={`min-w-64 border px-3 py-2.5 text-left shadow-[0_0_24px_rgba(79,216,255,.14)] backdrop-blur-md ${lightTime ? 'border-amber-200/45 bg-[#120d04]/92 text-amber-50' : 'border-cyan-300/40 bg-[#020812]/92 text-cyan-50'}`}>
    <p className="text-[9px] uppercase tracking-[0.22em] opacity-60">{lightTime ? 'Photon Link' : 'Spatial Measurement'}</p>
    <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.13em]">{metadata.fromName} to {metadata.toName}</p>
    {lightTime
      ? <><p className="mt-2 text-sm">{formatDuration(metadata.oneWaySeconds)} one way</p><p className="text-[10px] opacity-65">Round trip: {formatDuration(metadata.roundTripSeconds)}</p><p className="text-[10px] opacity-65">Separation: {formatDistanceKm(metadata.distanceKm, distanceUnit)}</p></>
      : <><p className="mt-2 text-sm">{formatDistanceKm(metadata.distanceKm, distanceUnit)}</p><p className="text-[10px] opacity-65">Scientific data-space distance</p></>}
    <p className="mt-2 text-[8px] uppercase tracking-[0.12em] opacity-45">{new Date(metadata.dateIso).toLocaleString()} {metadata.reconstructed ? '· reconstructed mission estimate' : ''}</p>
  </div>
}

function DynamicConnection({ overlay, positionsRef }) {
  const geometryRef = useRef()
  const midpointRef = useRef()
  const startRef = useRef()
  const endRef = useRef()
  const photonRef = useRef()
  const from = useMemo(() => new THREE.Vector3(), [])
  const to = useMemo(() => new THREE.Vector3(), [])
  const lightTime = overlay.type === 'light-travel'

  useFrame(({ clock }) => {
    const nextFrom = resolvePosition(positionsRef, overlay.targetIds[0])
    const nextTo = resolvePosition(positionsRef, overlay.targetIds[1])
    if (!nextFrom || !nextTo || !geometryRef.current) return
    from.copy(nextFrom)
    to.copy(nextTo)
    const attribute = geometryRef.current.attributes.position
    attribute.setXYZ(0, from.x, from.y, from.z)
    attribute.setXYZ(1, to.x, to.y, to.z)
    attribute.needsUpdate = true
    geometryRef.current.computeBoundingSphere()
    startRef.current?.position.copy(from)
    endRef.current?.position.copy(to)
    midpointRef.current?.position.copy(from).add(to).multiplyScalar(0.5)
    if (photonRef.current) {
      const phase = (clock.elapsedTime * 0.34) % 1
      photonRef.current.position.lerpVectors(from, to, phase)
      photonRef.current.scale.setScalar(0.8 + Math.sin(phase * Math.PI) * 0.7)
    }
  })

  const color = lightTime ? '#ffd57d' : '#85f5ff'
  return <group>
    <line renderOrder={18}><bufferGeometry ref={geometryRef}><bufferAttribute attach="attributes-position" args={[new Float32Array(6), 3]} /></bufferGeometry><lineBasicMaterial color={color} transparent opacity={0.9} depthTest={false} depthWrite={false} toneMapped={false} /></line>
    <mesh ref={startRef} scale={0.1} renderOrder={19}><sphereGeometry args={[1, 18, 18]} /><meshBasicMaterial color={color} depthTest={false} toneMapped={false} /></mesh>
    <mesh ref={endRef} scale={0.1} renderOrder={19}><sphereGeometry args={[1, 18, 18]} /><meshBasicMaterial color={color} depthTest={false} toneMapped={false} /></mesh>
    {lightTime && <mesh ref={photonRef} scale={0.16} renderOrder={20}><sphereGeometry args={[1, 20, 20]} /><meshBasicMaterial color="#fff7c7" transparent opacity={0.96} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>}
    <group ref={midpointRef}><Html center zIndexRange={[0, 5]} style={{ pointerEvents: 'none' }}><MeasurementLabel overlay={overlay} /></Html></group>
  </group>
}

const magneticFieldCache = new Map()

function magneticFieldPaths(strength) {
  const key = strength.toFixed(2)
  if (magneticFieldCache.has(key)) return magneticFieldCache.get(key)
  const curves = Array.from({ length: 14 }, (_, index) => {
    const azimuth = index / 14 * Math.PI * 2
    const shell = (1.3 + (index % 4) * 0.34) * strength
    return new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, pointIndex) => {
      const theta = 0.24 + pointIndex / 47 * (Math.PI - 0.48)
      const radius = shell * Math.sin(theta) ** 2
      return new THREE.Vector3(radius * Math.sin(theta) * Math.cos(azimuth), radius * Math.cos(theta), radius * Math.sin(theta) * Math.sin(azimuth))
    }))
  })
  const value = { curves, points: curves.map((curve) => curve.getPoints(58)) }
  magneticFieldCache.set(key, value)
  return value
}

;[1, 1.7, 1.38, 1.18, 1.22, 0.86].forEach(magneticFieldPaths)

function MagneticField({ objectId, positionsRef }) {
  const groupRef = useRef()
  const particlesRef = useRef([])
  const object = getSceneObject(objectId)
  const objectName = object?.name ?? objectId
  const rawDisplayRadius = Number(object?.raw?.displayRadius)
  const strength = object?.objectType === 'star'
    ? Math.max(1.65, (Number.isFinite(rawDisplayRadius) ? rawDisplayRadius : 1.4) * 1.42)
    : ({ Earth: 1, Jupiter: 1.7, Saturn: 1.38, Uranus: 1.18, Neptune: 1.22 }[objectName] ?? 0.86)
  const { curves, points } = magneticFieldPaths(strength)

  useFrame(({ clock }, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.045
    groupRef.current?.traverse((child) => {
      if (child.material?.dashed && Number.isFinite(child.material.dashOffset)) child.material.dashOffset -= delta * 0.38
    })
    particlesRef.current.forEach((particle, index) => {
      if (!particle) return
      const phase = (clock.elapsedTime * (0.07 + (index % 3) * 0.012) + index / curves.length) % 1
      particle.position.copy(curves[index].getPointAt(phase))
    })
  })

  return <FollowPosition objectId={objectId} positionsRef={positionsRef}><group ref={groupRef} rotation={[0.08, 0, -0.12]} renderOrder={16}>
    {points.map((path, index) => <Line key={index} points={path} color={index % 4 === 0 ? '#d9fbff' : '#42d9ff'} lineWidth={index % 4 === 0 ? 1.45 : 0.82} transparent opacity={index % 4 === 0 ? 0.76 : 0.42} dashed dashSize={Math.max(0.16, strength * 0.075)} gapSize={Math.max(0.1, strength * 0.045)} depthTest={false} depthWrite={false} renderOrder={16} toneMapped={false} />)}
    {curves.map((_, index) => <mesh key={`pulse-${index}`} ref={(node) => { particlesRef.current[index] = node }} scale={(index % 4 === 0 ? 0.055 : 0.036) * Math.max(1, strength * 0.72)} renderOrder={17}><sphereGeometry args={[1, 12, 12]} /><meshBasicMaterial color="#d7fbff" transparent opacity={0.92} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} /></mesh>)}
    <pointLight position={[0, strength * 1.8, 0]} color="#5edfff" intensity={2.2} distance={strength * 5} decay={2} />
    <pointLight position={[0, -strength * 1.8, 0]} color="#5edfff" intensity={2.2} distance={strength * 5} decay={2} />
  </group></FollowPosition>
}

function GravityField({ objectId, positionsRef }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.children.forEach((child, index) => {
      child.scale.setScalar((1.15 + index * 0.48) * (1 + Math.sin(clock.elapsedTime * 0.9 - index * 0.8) * 0.035))
      child.material.opacity = 0.16 - index * 0.022
    })
  })
  return <FollowPosition objectId={objectId} positionsRef={positionsRef}><group ref={ref}>{Array.from({ length: 5 }, (_, index) => <mesh key={index}><sphereGeometry args={[1, 30, 20]} /><meshBasicMaterial color="#8ea7ff" wireframe transparent opacity={0.12} depthWrite={false} toneMapped={false} /></mesh>)}</group></FollowPosition>
}

function SunlightRays({ targetId, positionsRef }) {
  const geometryRefs = useRef([])
  const targetGlowRef = useRef()
  const pulseRef = useRef()
  const offsets = useMemo(() => [-0.18, -0.09, 0, 0.09, 0.18], [])
  const start = useMemo(() => new THREE.Vector3(), [])
  const end = useMemo(() => new THREE.Vector3(), [])
  const side = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  useFrame(({ clock }) => {
    const sun = resolvePosition(positionsRef, 'Sun')
    const target = resolvePosition(positionsRef, targetId)
    if (!sun || !target) return
    start.copy(sun); end.copy(target)
    side.copy(end).sub(start).normalize().cross(up)
    if (side.lengthSq() < 0.001) side.set(1, 0, 0)
    side.normalize()
    geometryRefs.current.forEach((geometry, index) => {
      if (!geometry) return
      const amount = offsets[index]
      const attribute = geometry.attributes.position
      attribute.setXYZ(0, start.x + side.x * amount, start.y + side.y * amount, start.z + side.z * amount)
      attribute.setXYZ(1, end.x + side.x * amount * 0.2, end.y + side.y * amount * 0.2, end.z + side.z * amount * 0.2)
      attribute.needsUpdate = true
      geometry.computeBoundingSphere()
    })
    targetGlowRef.current?.position.copy(end)
    pulseRef.current?.position.lerpVectors(start, end, (clock.elapsedTime * 0.22) % 1)
  })
  return <group>
    {offsets.map((_, index) => <line key={index} renderOrder={14}><bufferGeometry ref={(node) => { geometryRefs.current[index] = node }}><bufferAttribute attach="attributes-position" args={[new Float32Array(6), 3]} /></bufferGeometry><lineBasicMaterial color={index === 2 ? '#fff3b0' : '#ffd36c'} transparent opacity={index === 2 ? 0.62 : 0.22} depthTest={false} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></line>)}
    <mesh ref={pulseRef} scale={0.11}><sphereGeometry args={[1, 16, 16]} /><meshBasicMaterial color="#fff7d0" transparent opacity={0.9} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    <mesh ref={targetGlowRef} scale={0.32}><sphereGeometry args={[1, 22, 22]} /><meshBasicMaterial color="#ffd777" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
  </group>
}

function VectorOverlay({ objectId, positionsRef }) {
  return <FollowPosition objectId={objectId} positionsRef={positionsRef}><group><Line points={[[0, 0, 0], [0, 2.8, 0]]} color="#a9fbff" lineWidth={1.8} transparent opacity={0.88} depthWrite={false} toneMapped={false} /><mesh position={[0, 2.95, 0]}><coneGeometry args={[0.18, 0.42, 16]} /><meshBasicMaterial color="#a9fbff" transparent opacity={0.92} depthWrite={false} toneMapped={false} /></mesh></group></FollowPosition>
}

function HabitableZone({ objectId, positionsRef }) {
  return <FollowPosition objectId={objectId} positionsRef={positionsRef}><group rotation={[Math.PI / 2, 0, 0]}><mesh><ringGeometry args={[7.1, 9.7, 128]} /><meshBasicMaterial color="#4de5a6" transparent opacity={0.09} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh><Line points={Array.from({ length: 129 }, (_, index) => { const angle = index / 128 * Math.PI * 2; return [Math.cos(angle) * 8.4, 0, Math.sin(angle) * 8.4] })} color="#6fffd1" lineWidth={0.8} transparent opacity={0.42} toneMapped={false} /></group></FollowPosition>
}

const circlePoints = (radius, count = 96, tilt = 0) => Array.from({ length: count + 1 }, (_, index) => {
  const angle = index / count * Math.PI * 2
  return [Math.cos(angle) * radius, Math.sin(angle) * Math.sin(tilt) * radius, Math.sin(angle) * Math.cos(tilt) * radius]
})

function ExplainerCard({ eyebrow, title, rows, accent = 'cyan' }) {
  const amber = accent === 'amber'
  return <div className={`w-72 border bg-[#020812]/94 p-3 text-left shadow-[0_18px_56px_rgba(0,0,0,.58)] backdrop-blur-xl ${amber ? 'border-amber-200/38 text-amber-50' : 'border-cyan-300/38 text-cyan-50'}`}>
    <p className={`text-[8px] uppercase tracking-[0.28em] ${amber ? 'text-amber-200/62' : 'text-cyan-300/62'}`}>{eyebrow}</p>
    <p className="mt-1.5 text-[12px] font-medium uppercase tracking-[0.12em] text-white">{title}</p>
    <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5">{rows.map(([label, value]) => <div key={label} className="flex items-start justify-between gap-4 text-[9px] leading-4"><span className="uppercase tracking-[0.12em] opacity-45">{label}</span><strong className="text-right font-normal text-white/78">{value}</strong></div>)}</div>
  </div>
}

function StellarDocumentary({ object, positionsRef, chapter = 'structure' }) {
  const raw = object.raw
  const radiusScale = Math.max(1.1, Math.min(3.8, 1.05 + Math.log10((raw.radiusSolar ?? 1) + 1)))
  const habitable = Math.max(2.7, Math.min(8.5, Math.sqrt(Math.max(raw.luminositySolar ?? 1, .001)) * 2.9))
  const ref = useRef()
  const photonRef = useRef()
  const climateProbeRef = useRef()
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * .08
    if (photonRef.current) photonRef.current.position.y = radiusScale * (.2 + ((clock.elapsedTime * .32) % 1) * 3.7)
    if (climateProbeRef.current) climateProbeRef.current.rotation.y = clock.elapsedTime * .22
  })
  return <FollowPosition objectId={object.id} positionsRef={positionsRef}><group ref={ref}>
    <mesh scale={radiusScale * 1.12} raycast={() => null}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial color={raw.color ?? '#ffd66c'} wireframe transparent opacity={chapter === 'structure' ? .32 : .1} depthWrite={false} toneMapped={false} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[habitable * .78, habitable * 1.22, 96]} /><meshBasicMaterial color="#64ffc9" transparent opacity={chapter === 'climate' ? .22 : .04} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
    <Line points={circlePoints(habitable)} color="#73ffd1" lineWidth={chapter === 'climate' ? 1.55 : .72} transparent opacity={chapter === 'climate' ? .9 : .2} depthWrite={false} toneMapped={false} />
    {[1.55, 2.05, 2.55].map((shell) => <mesh key={shell} scale={radiusScale * shell} raycast={() => null}><sphereGeometry args={[1, 22, 16]} /><meshBasicMaterial color={chapter === 'energy' ? '#ffd77e' : '#79d9ff'} wireframe transparent opacity={chapter === 'energy' ? .13 : chapter === 'structure' ? .085 : .025} depthWrite={false} toneMapped={false} /></mesh>)}
    <Line points={[[0, 0, 0], [0, radiusScale * 4.2, 0]]} color="#fff4c8" lineWidth={chapter === 'energy' ? 2 : 1.1} transparent opacity={chapter === 'climate' ? .22 : .76} depthWrite={false} />
    {chapter === 'energy' && <mesh ref={photonRef} scale={.13} renderOrder={22}><sphereGeometry args={[1, 16, 16]} /><meshBasicMaterial color="#fff4b0" transparent opacity={.96} blending={THREE.AdditiveBlending} depthTest={false} toneMapped={false} /></mesh>}
    {chapter === 'climate' && <group ref={climateProbeRef}><mesh position={[habitable, 0, 0]} scale={.16}><sphereGeometry args={[1, 18, 18]} /><meshBasicMaterial color="#8fffd8" toneMapped={false} /></mesh><pointLight position={[habitable, 0, 0]} color="#6fffd0" intensity={2} distance={2.5} /></group>}
    <Html position={[habitable + 1.2, radiusScale * 1.2, 0]} zIndexRange={[0, 6]} style={{ pointerEvents: 'none' }}><ExplainerCard eyebrow={`Stellar physics · ${chapter}`} title={object.name} rows={[
      ['Radius', `${raw.radiusSolar ?? 1} × Sun`], ['Temperature', `${Number(raw.temperatureKelvin ?? 5800).toLocaleString()} K`],
      ['Luminosity', `${Number(raw.luminositySolar ?? 1).toLocaleString()} × Sun`], ['Green band', 'Estimated liquid-water zone'], ['Outer shells', 'Stellar-wind influence'],
    ]} /></Html>
  </group></FollowPosition>
}

function PlanetaryDocumentary({ object, positionsRef, chapter = 'geometry' }) {
  const raw = object.raw
  const radius = Math.max(.65, Math.min(2.5, (raw.displayRadius ?? .75) * 1.45))
  const atmosphere = !/airless|none/i.test(String(raw.atmosphere ?? ''))
  const tilt = ({ Earth: 23.4, Mars: 25.2, Saturn: 26.7, Uranus: 97.8 }[object.name] ?? 8) * Math.PI / 180
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.y = clock.elapsedTime * .12 })
  return <FollowPosition objectId={object.id} positionsRef={positionsRef}><group ref={ref}>
    <mesh scale={radius * 1.03} raycast={() => null}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial color="#66dfff" wireframe transparent opacity={chapter === 'geometry' ? .3 : .11} depthWrite={false} toneMapped={false} /></mesh>
    {atmosphere && <mesh scale={radius * 1.18} raycast={() => null}><sphereGeometry args={[1, 28, 20]} /><meshBasicMaterial color="#73d9ff" transparent opacity={chapter === 'atmosphere' ? .2 : .045} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>}
    <group rotation={[0, 0, -tilt]}><Line points={[[0, -radius * 2.2, 0], [0, radius * 2.2, 0]]} color="#fff1b0" lineWidth={chapter === 'seasons' ? 2 : 1.3} transparent opacity={chapter === 'atmosphere' ? .28 : .82} depthWrite={false} /><mesh position={[0, radius * 2.35, 0]}><coneGeometry args={[.1, .32, 14]} /><meshBasicMaterial color="#fff1b0" toneMapped={false} /></mesh></group>
    <Line points={circlePoints(radius * 1.52, 96, .18)} color="#66f3ff" lineWidth={chapter === 'geometry' ? 1.5 : .8} transparent opacity={chapter === 'geometry' ? .82 : .28} depthWrite={false} />
    <mesh rotation={[0, Math.PI / 2, 0]} scale={radius * 1.06} raycast={() => null}><ringGeometry args={[.98, 1.02, 64, 1, 0, Math.PI]} /><meshBasicMaterial color="#ffd77a" side={THREE.DoubleSide} transparent opacity={.7} depthWrite={false} toneMapped={false} /></mesh>
    <Html position={[radius * 2.2, radius * 1.8, 0]} zIndexRange={[0, 6]} style={{ pointerEvents: 'none' }}><ExplainerCard eyebrow={`World system · ${chapter}`} title={object.name} rows={[
      ['Axis', `${(tilt / Math.PI * 180).toFixed(1)}° axial tilt`], ['Cyan loop', 'Rotation and local day'], ['Gold arc', 'Day–night terminator'],
      ['Atmosphere', atmosphere ? String(raw.atmosphere ?? 'Modeled shell') : 'No substantial atmosphere'], ['Season driver', 'Tilt + orbital position'],
    ]} /></Html>
  </group></FollowPosition>
}

function CloudDocumentary({ object, positionsRef, chapter = 'composition' }) {
  const isCluster = object.objectType.includes('cluster')
  const points = useMemo(() => {
    const values = new Float32Array(360 * 3)
    for (let index = 0; index < 360; index += 1) {
      const radius = Math.pow((index * .61803398875) % 1, isCluster ? 2.1 : .75) * 3.2
      const angle = index * 2.39996
      values.set([Math.cos(angle) * radius, (Math.sin(index * 5.17) * radius) * .54, Math.sin(angle) * radius], index * 3)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(values, 3))
    return geometry
  }, [isCluster])
  useEffect(() => () => points.dispose(), [points])
  const ref = useRef()
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.y = clock.elapsedTime * .035 })
  return <FollowPosition objectId={object.id} positionsRef={positionsRef}><group ref={ref}>
    <points geometry={points} raycast={() => null}><pointsMaterial size={isCluster ? .075 : .14} color={object.raw.color ?? '#9edcff'} transparent opacity={chapter === 'composition' ? .82 : .5} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
    {!isCluster && [1.4, 2.3, 3.1].map((scale, index) => <mesh key={scale} scale={[scale, scale * .54, scale * .72]} rotation={[index * .7, index, index * .31]} raycast={() => null}><icosahedronGeometry args={[1, 2]} /><meshBasicMaterial color={object.raw.color ?? '#8bdcff'} wireframe transparent opacity={.08} depthWrite={false} /></mesh>)}
    <Line points={circlePoints(3.8)} color={isCluster ? '#ffe4ae' : '#77e7ff'} lineWidth={chapter === 'scale' ? 1.6 : .8} dashed dashSize={.15} gapSize={.12} transparent opacity={chapter === 'scale' ? .88 : .38} depthWrite={false} />
    <Html position={[4.3, 2.1, 0]} zIndexRange={[0, 6]} style={{ pointerEvents: 'none' }}><ExplainerCard eyebrow={`${isCluster ? 'Stellar population' : 'Gas structure'} · ${chapter}`} title={object.name} rows={[
      ['Catalog', object.raw.catalogName ?? object.name], ['Distance', `${Number(object.raw.distanceLy ?? 0).toLocaleString()} light-years`],
      ['Particles', isCluster ? 'Bound member-star density' : 'Ionized gas and dark dust'], ['Boundary', 'Compressed physical extent'], ['Motion', isCluster ? 'Shared Galactic orbit' : 'Radiation + stellar winds'],
    ]} accent="amber" /></Html>
  </group></FollowPosition>
}

function EducationalVisualization({ overlay, positionsRef }) {
  const objectId = overlay.targetIds[0]
  const object = getSceneObject(objectId)
  if (!object) return null
  const chapter = overlay.metadata?.chapter
  if (object.objectType === 'star') return <StellarDocumentary object={object} positionsRef={positionsRef} chapter={chapter ?? 'structure'} />
  if (object.objectType === 'planet' || object.objectType === 'moon') return <PlanetaryDocumentary object={object} positionsRef={positionsRef} chapter={chapter ?? 'geometry'} />
  if (['nebula', 'open-cluster', 'globular-cluster', 'galaxy'].includes(object.objectType)) return <CloudDocumentary object={object} positionsRef={positionsRef} chapter={chapter ?? 'composition'} />
  return <GravityField objectId={objectId} positionsRef={positionsRef} />
}

export function SceneToolVisualLayer({ positionsRef }) {
  const overlays = useSolarStore((state) => state.sceneOverlays)
  return <group>{overlays.map((overlay) => {
    if (overlay.type === 'measurement' || overlay.type === 'light-travel') return <DynamicConnection key={overlay.id} overlay={overlay} positionsRef={positionsRef} />
    if (overlay.type === 'magnetic-field') return <MagneticField key={overlay.id} objectId={overlay.targetIds[0]} positionsRef={positionsRef} />
    if (overlay.type === 'gravity-field') return <GravityField key={overlay.id} objectId={overlay.targetIds[0]} positionsRef={positionsRef} />
    if (overlay.type === 'sunlight-rays') return <SunlightRays key={overlay.id} targetId={overlay.targetIds[0]} positionsRef={positionsRef} />
    if (overlay.type === 'vector') return <VectorOverlay key={overlay.id} objectId={overlay.targetIds[0]} positionsRef={positionsRef} />
    if (overlay.type === 'habitable-zone') return <HabitableZone key={overlay.id} objectId={overlay.targetIds[0]} positionsRef={positionsRef} />
    if (overlay.type === 'educational-explain') return <EducationalVisualization key={overlay.id} overlay={overlay} positionsRef={positionsRef} />
    return null
  })}</group>
}
