import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value))
const smooth = (start, end, value) => {
  const t = clamp((value - start) / (end - start))
  return t * t * (3 - 2 * t)
}
const seeded = (value) => {
  const x = Math.sin(value * 91.371 + 7.13) * 43758.5453
  return x - Math.floor(x)
}

function PointDomain({ count, color, opacity, generator, size = .14, name }) {
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    for (let index = 0; index < count; index += 1) {
      const point = generator(index)
      positions.set(point, index * 3)
      new THREE.Color(Array.isArray(color) ? color[index % color.length] : color).multiplyScalar(.65 + seeded(index + count) * .6).toArray(colors, index * 3)
    }
    const next = new THREE.BufferGeometry()
    next.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    next.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    next.computeBoundingSphere()
    return next
  }, [color, count, generator])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <points name={name} geometry={geometry} raycast={() => null}><pointsMaterial size={size} vertexColors transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
}

function StageLabel({ title, scale, detail, position = [0, 24, 0], opacity }) {
  if (opacity < .52) return null
  return <Html position={position} center zIndexRange={[0, 4]} style={{ pointerEvents: 'none', opacity }}><div className="min-w-56 border border-cyan-300/32 bg-[#020812]/88 px-4 py-3 text-center text-cyan-50 shadow-[0_0_42px_rgba(79,216,255,.12)] backdrop-blur-xl"><p className="text-[8px] uppercase tracking-[.34em] text-cyan-300/60">Cosmic scale transition</p><p className="mt-2 text-sm uppercase tracking-[.18em] text-white">{title}</p><p className="mt-1 text-[9px] uppercase tracking-[.12em] text-cyan-100/45">{scale}</p><p className="mt-2 border-t border-white/10 pt-2 text-[9px] leading-4 text-white/52">{detail}</p></div></Html>
}

const galaxyDisc = (index, center, radius, flatten = .16, phase = 0) => {
  const arm = index % 3
  const radial = Math.sqrt(seeded(index * 3 + 1)) * radius
  const angle = seeded(index * 3 + 2) * Math.PI * 2 + radial * .42 + arm * Math.PI * 2 / 3 + phase
  return [center[0] + Math.cos(angle) * radial, center[1] + (seeded(index * 3 + 3) - .5) * radius * flatten, center[2] + Math.sin(angle) * radial]
}

function LocalGroup({ opacity }) {
  const milkyGenerator = useMemo(() => (index) => galaxyDisc(index, [-10, 0, 0], 10, .12, .2), [])
  const andromedaGenerator = useMemo(() => (index) => galaxyDisc(index, [12, 5, -4], 12, .15, 1.1), [])
  const dwarfGenerator = useMemo(() => (index) => {
    const angle = seeded(index + 9) * Math.PI * 2
    const radius = 8 + seeded(index + 10) * 23
    return [Math.cos(angle) * radius, (seeded(index + 11) - .5) * 16, Math.sin(angle) * radius]
  }, [])
  return <group name="cosmic-local-group" rotation={[.28, -.42, .1]}>
    <PointDomain count={1800} color={['#ffd39c', '#a9caff', '#f2f6ff']} opacity={opacity * .78} generator={milkyGenerator} size={.12} />
    <PointDomain count={2200} color={['#d9e7ff', '#92b8ff', '#fff0ce']} opacity={opacity * .82} generator={andromedaGenerator} size={.12} />
    <PointDomain count={110} color="#b7d6ff" opacity={opacity * .7} generator={dwarfGenerator} size={.22} />
    <StageLabel title="Local Group" scale="~10 million light-years" detail="The Milky Way, Andromeda, Triangulum, and dozens of dwarf galaxies become one gravitational neighborhood." opacity={opacity} />
  </group>
}

function VirgoSupercluster({ opacity }) {
  const generator = useMemo(() => (index) => {
    const cluster = index % 7
    const centerAngle = cluster / 7 * Math.PI * 2
    const centerRadius = cluster === 0 ? 0 : 10 + cluster * 3.2
    const scatter = Math.pow(seeded(index * 4 + 1), 1.8) * (cluster === 0 ? 10 : 6)
    const angle = seeded(index * 4 + 2) * Math.PI * 2
    return [Math.cos(centerAngle) * centerRadius + Math.cos(angle) * scatter, (seeded(index * 4 + 3) - .5) * scatter * .8, Math.sin(centerAngle) * centerRadius + Math.sin(angle) * scatter]
  }, [])
  return <group name="cosmic-virgo-supercluster" rotation={[.1, .2, -.18]}><PointDomain count={2600} color={['#f5f7ff', '#a8c7ff', '#ffd7a2']} opacity={opacity * .78} generator={generator} size={.1} /><StageLabel title="Virgo Supercluster" scale="~110 million light-years" detail="Galaxy groups gather into clusters around the Virgo region; each point now represents an entire galaxy." opacity={opacity} /></group>
}

function Laniakea({ opacity }) {
  const generator = useMemo(() => (index) => {
    const filament = index % 9
    const t = seeded(index * 4 + 1) * 2 - 1
    const angle = filament / 9 * Math.PI * 2 + Math.sin(t * 2.4) * .28
    const radius = 7 + Math.abs(t) * 31
    const jitter = (seeded(index * 4 + 2) - .5) * 3.4
    return [Math.cos(angle) * radius + jitter, t * 22 + (seeded(index * 4 + 3) - .5) * 3, Math.sin(angle) * radius + jitter]
  }, [])
  return <group name="cosmic-laniakea" rotation={[.36, -.15, .08]}><PointDomain count={7200} color={['#7fdcff', '#b6a9ff', '#fff3ca']} opacity={opacity * .46} generator={generator} size={.075} /><mesh raycast={() => null}><sphereGeometry args={[8, 32, 20]} /><meshBasicMaterial color="#b9efff" transparent opacity={opacity * .045} blending={THREE.AdditiveBlending} depthWrite={false} /></mesh><StageLabel title="Laniakea" scale="~520 million light-years" detail="Galaxy flows trace enormous filaments toward shared gravitational basins across our home supercluster." opacity={opacity} /></group>
}

function ObservableUniverse({ opacity }) {
  const generator = useMemo(() => (index) => {
    const y = seeded(index * 3 + 1) * 2 - 1
    const angle = seeded(index * 3 + 2) * Math.PI * 2
    const radius = 24 + seeded(index * 3 + 3) * 28
    const horizontal = Math.sqrt(1 - y * y) * radius
    return [Math.cos(angle) * horizontal, y * radius, Math.sin(angle) * horizontal]
  }, [])
  return <group name="cosmic-observable-universe"><PointDomain count={18000} color={['#83cfff', '#d1bdff', '#ffc89e', '#f4f7ff']} opacity={opacity * .34} generator={generator} size={.055} /><mesh scale={52} raycast={() => null}><sphereGeometry args={[1, 48, 32]} /><meshBasicMaterial color="#789cff" wireframe transparent opacity={opacity * .035} depthWrite={false} /></mesh><StageLabel title="Observable Universe" scale="~93 billion light-years across" detail="The cosmic web approaches a horizon set by light-travel time and the expansion history of space." opacity={opacity} /></group>
}

function VolumetricTransit({ scale }) {
  const { camera } = useThree()
  const ref = useRef()
  const followTarget = useMemo(() => new THREE.Vector3(), [])
  const generator = useMemo(() => (index) => {
    const y = seeded(index * 3 + 1) * 2 - 1
    const angle = seeded(index * 3 + 2) * Math.PI * 2
    const radius = 6 + seeded(index * 3 + 3) * 34
    const horizontal = Math.sqrt(1 - y * y) * radius
    return [Math.cos(angle) * horizontal, y * radius, Math.sin(angle) * horizontal]
  }, [])
  const opacity = smooth(10.5, 12.5, scale) * (1 - smooth(20.68, 20.88, scale))
  useFrame(({ clock }, delta) => {
    if (!ref.current) return
    followTarget.copy(camera.position).multiplyScalar(.88)
    ref.current.position.lerp(followTarget, 1 - Math.exp(-Math.min(delta, 1 / 30) * 2.1))
    ref.current.rotation.y = clock.elapsedTime * .006
  })
  return <group ref={ref} name="volumetric-cosmic-transit"><PointDomain count={2800} color={['#d8edff', '#77cfff', '#ffd7a1']} opacity={opacity * .2} generator={generator} size={.045} /></group>
}

export function BeyondMilkyWay({ scale }) {
  const localGroup = smooth(19.72, 19.82, scale) * (1 - smooth(20.0, 20.1, scale))
  const virgo = smooth(20.02, 20.12, scale) * (1 - smooth(20.28, 20.38, scale))
  const laniakea = smooth(20.3, 20.4, scale) * (1 - smooth(20.53, 20.62, scale))
  const universe = smooth(20.55, 20.65, scale) * (1 - smooth(20.78, 20.88, scale))
  return <group name="beyond-milky-way-progression">
    <VolumetricTransit scale={scale} />
    {localGroup > .004 && <LocalGroup opacity={localGroup} />}
    {virgo > .004 && <VirgoSupercluster opacity={virgo} />}
    {laniakea > .004 && <Laniakea opacity={laniakea} />}
    {universe > .004 && <ObservableUniverse opacity={universe} />}
  </group>
}
