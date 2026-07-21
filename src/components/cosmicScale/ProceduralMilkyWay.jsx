import { Html } from '@react-three/drei'
import { useLayoutEffect, useMemo, useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { COSMIC_SCALE_DEFAULTS } from '../../data/cosmicScale/proceduralCosmicData'
import { CosmicMarker } from './CosmicMarker'
import { GpuPointCloud } from './GpuPointCloud'
import { useCosmicPointData } from './useCosmicPointData'

const densityVertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const densityFragmentShader = `
  precision highp float;
  varying vec2 vUv;
  uniform float uOpacity;
  uniform float uPhase;

  float hash21(vec2 point) {
    point = fract(point * vec2(123.34, 456.21));
    point += dot(point, point + 45.32);
    return fract(point.x * point.y);
  }

  float noise21(vec2 point) {
    vec2 cell = floor(point);
    vec2 local = fract(point);
    local = local * local * (3.0 - 2.0 * local);
    return mix(
      mix(hash21(cell), hash21(cell + vec2(1.0, 0.0)), local.x),
      mix(hash21(cell + vec2(0.0, 1.0)), hash21(cell + vec2(1.0)), local.x),
      local.y
    );
  }

  void main() {
    vec2 point = (vUv - 0.5) * 2.0;
    float radius = length(point);
    if (radius > 1.0) discard;

    float angle = atan(point.y, point.x);
    float spiralPhase = angle * 4.0 - log(radius + 0.075) * 8.2 + uPhase;
    float broadArms = pow(0.5 + 0.5 * cos(spiralPhase), 3.6);
    float companionArms = pow(0.5 + 0.5 * cos(spiralPhase + 0.46), 8.0);
    float mottling = mix(noise21(point * 9.0), noise21(point * 23.0), 0.42);
    float edge = smoothstep(1.0, 0.68, radius);
    float disk = exp(-radius * 1.55) * (0.16 + broadArms * 0.5 + companionArms * 0.18);
    float bulge = exp(-radius * 10.0) * 1.08 + exp(-radius * 4.5) * 0.26;
    float dustLane = smoothstep(0.68, 0.96, cos(spiralPhase + 0.18)) * smoothstep(0.08, 0.24, radius);
    float density = max(0.0, disk * (0.66 + mottling * 0.52) + bulge - dustLane * disk * 0.46);

    vec3 coolDisk = vec3(0.18, 0.34, 0.62);
    vec3 paleArm = vec3(0.55, 0.72, 0.94);
    vec3 warmCore = vec3(0.96, 0.78, 0.5);
    vec3 color = mix(coolDisk, paleArm, broadArms * 0.72 + mottling * 0.16);
    color = mix(color, warmCore, smoothstep(0.34, 0.0, radius));

    float alpha = min(0.74, density * edge * uOpacity * 1.36);
    if (alpha < 0.002) discard;
    float emission = 0.66 + min(1.2, bulge) * 0.16;
    gl_FragColor = vec4(color * emission, alpha);
  }
`

function MilkyWayDensityDisk({ radius, opacity, height = 0, phase = 0, scale = 1 }) {
  const uniforms = useMemo(() => ({ uOpacity: { value: 0 }, uPhase: { value: phase } }), [phase])
  useLayoutEffect(() => {
    uniforms.uOpacity.value = opacity
    uniforms.uPhase.value = phase
  }, [opacity, phase, uniforms])

  return (
    <mesh
      name="milky-way-procedural-density"
      position={[0, height, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={scale}
      renderOrder={-1}
      raycast={() => null}
    >
      <circleGeometry args={[radius, 192]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={densityVertexShader}
        fragmentShader={densityFragmentShader}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={THREE.NormalBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  )
}

function GalacticTitle({ radius, opacity, visible }) {
  if (!visible) return null
  return (
    <Html position={[-radius * 0.18, radius * 0.055, -radius * 0.82]} center distanceFactor={145} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}>
      <div className="whitespace-nowrap border-l border-cyan-200/45 bg-[#02070d]/76 px-3 py-2 text-left shadow-[0_10px_28px_rgba(0,0,0,.42)] backdrop-blur-sm" style={{ opacity: Math.min(0.9, opacity) }}>
        <p className="text-[15px] font-semibold uppercase tracking-[0.2em] text-cyan-50">Milky Way</p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-cyan-200/60">Barred spiral galaxy · view scale compressed</p>
      </div>
    </Html>
  )
}

const GALACTIC_REFERENCE_RINGS = [
  { ratio: 0.18, color: '#ffd19a', opacity: 0.18 },
  { ratio: 0.56, color: '#63f4d1', opacity: 0.15 },
  { ratio: 0.82, color: '#77bfff', opacity: 0.09 },
]

const SATELLITE_GALAXIES = [
  { id: 'large-magellanic-cloud', label: 'Large Magellanic Cloud', position: [0.92, 0.15, -0.84], scale: [0.13, 0.035, 0.09], color: '#8fbaff' },
  { id: 'small-magellanic-cloud', label: 'Small Magellanic Cloud', position: [1.08, -0.1, -0.58], scale: [0.075, 0.025, 0.055], color: '#b7ceff' },
]

function GalacticContextLayer({ radius, opacity, showLabels }) {
  return <group name="milky-way-context-layer" raycast={() => null}>
    <mesh name="milky-way-central-bar" rotation={[0, Math.PI * 0.31, 0]} scale={[radius * 0.28, radius * 0.028, radius * 0.075]} renderOrder={3}>
      <sphereGeometry args={[1, 48, 20]} />
      <meshBasicMaterial color="#ffd59a" transparent opacity={opacity * 0.2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
    {GALACTIC_REFERENCE_RINGS.map((ring) => <mesh key={ring.ratio} rotation={[Math.PI / 2, 0, 0]} renderOrder={4}>
      <torusGeometry args={[radius * ring.ratio, Math.max(0.035, radius * 0.0007), 6, 192]} />
      <meshBasicMaterial color={ring.color} transparent opacity={opacity * ring.opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>)}
    <mesh scale={[radius * 1.04, radius * 0.16, radius * 1.04]} renderOrder={-2}>
      <sphereGeometry args={[1, 40, 20]} />
      <meshBasicMaterial color="#315a9b" transparent opacity={opacity * 0.018} depthWrite={false} side={THREE.BackSide} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
    {SATELLITE_GALAXIES.map((satellite) => <group key={satellite.id} position={satellite.position.map((value) => value * radius)}>
      <mesh scale={satellite.scale.map((value) => value * radius)} rotation={[0.2, -0.35, -0.16]} renderOrder={3}>
        <sphereGeometry args={[1, 28, 14]} />
        <meshBasicMaterial color={satellite.color} transparent opacity={opacity * 0.14} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {showLabels && <Html center position={[0, radius * 0.045, 0]} distanceFactor={120} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border-l border-cyan-200/28 bg-[#02070d]/68 px-2 py-1 text-[9px] uppercase tracking-[0.12em] text-cyan-100/65 backdrop-blur-sm">{satellite.label}</div></Html>}
    </group>)}
  </group>
}

export function ProceduralMilkyWay({
  visible = true,
  interactive = false,
  opacity = 1,
  starOpacity = 1,
  hazeOpacity = 1,
  dustOpacity = 1,
  densityOpacity = 1,
  markerOpacity = 1,
  showStars = true,
  showHaze = true,
  showDust = true,
  showSolarMarker = true,
  showLabels = true,
  selectedName = null,
  radius = COSMIC_SCALE_DEFAULTS.milkyWayRadius,
  starCount = 36000,
  hazeCount = 7200,
  dustCount = 8600,
  seed = 0x6a1ac71c,
  position,
  rotation,
  scale,
  onSolarSystemSelect,
  onSolarSystemContextMenu,
  onSolarSystemPointerEnter,
  onSolarSystemPointerLeave,
  onGalacticCoreSelect,
  onGalacticCoreContextMenu,
  onGalacticCorePointerEnter,
  onGalacticCorePointerLeave,
}) {
  const canvas = useThree((state) => state.gl.domElement)
  const pointDataOptions = useMemo(() => ({
    dataVersion: 2,
    starCount,
    hazeCount,
    dustCount,
    radius,
    seed,
  }), [dustCount, hazeCount, radius, seed, starCount])
  const pointData = useCosmicPointData('galaxy', pointDataOptions)
  useEffect(() => {
    canvas.dataset.milkyWayPointDataReady = String(Boolean(pointData))
    canvas.dataset.milkyWayParticleGroups = pointData ? '6' : '0'
  }, [canvas, pointData])

  return (
    <group name="cosmic-procedural-milky-way" visible={visible} position={position} rotation={rotation} scale={scale}>
      <MilkyWayDensityDisk radius={radius} opacity={opacity * densityOpacity * 0.92} />
      <MilkyWayDensityDisk radius={radius * 0.985} opacity={opacity * densityOpacity * 0.32} height={radius * 0.018} phase={0.34} scale={0.99} />
      <MilkyWayDensityDisk radius={radius * 0.98} opacity={opacity * densityOpacity * 0.27} height={-radius * 0.018} phase={-0.28} scale={0.985} />
      <GalacticContextLayer radius={radius} opacity={opacity * densityOpacity} showLabels={showLabels && opacity > 0.58} />
      <mesh name="milky-way-central-bulge" scale={[1.22, 0.4, 1]} renderOrder={3} raycast={() => null}>
        <sphereGeometry args={[radius * 0.115, 48, 24]} />
        <meshBasicMaterial
          color="#f6d39b"
          transparent
          opacity={opacity * densityOpacity * 0.12}
          depthWrite={false}
          depthTest
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <GalacticTitle radius={radius} opacity={opacity} visible={showLabels && opacity > 0.48} />
      <CosmicMarker
        id="galactic-center"
        label="Sagittarius A*"
        secondary="Galactic Core | 26,000 ly from the Sun"
        position={[0, 0, 0]}
        color="#ffc36f"
        size={1.75}
        selected={selectedName === 'Astra Black Hole' || selectedName === 'Sagittarius A*'}
        opacity={opacity * markerOpacity}
        labelVisible={showLabels}
        interactive={interactive}
        interactionRadius={Math.max(1.6, radius * 0.026)}
        labelOffset={[0, Math.max(1.5, radius * 0.03), 0]}
        labelDistanceFactor={150}
        metadata={{ kind: 'galactic-center', distanceFromSunLightYears: 26000 }}
        onSelect={onGalacticCoreSelect}
        onContextMenu={onGalacticCoreContextMenu}
        onPointerEnter={onGalacticCorePointerEnter}
        onPointerLeave={onGalacticCorePointerLeave}
        renderOrder={10}
      />
      {showHaze && pointData && (
        <GpuPointCloud
          name="milky-way-diffuse-haze"
          data={pointData.haze}
          opacity={opacity * hazeOpacity * 0.86}
          attenuation={150}
          pointScale={1.5}
          minPointSize={1.15}
          maxPointSize={12}
          brightness={0.6}
          coreBoost={0.46}
          coreRadius={0.18}
          coreStrength={0.14}
          haloPower={1.45}
          depthTest={false}
          renderOrder={0}
          frustumCulled={false}
        />
      )}
      {showStars && pointData && (
        <>
          <GpuPointCloud
            name="milky-way-disk-stars"
            data={pointData.diskStars}
            opacity={opacity * starOpacity}
            attenuation={150}
            minPointSize={0.62}
            maxPointSize={6.5}
            brightness={0.72}
            coreBoost={1.3}
            coreStrength={0.72}
            haloPower={2.6}
            renderOrder={1}
            frustumCulled={false}
          />
          <GpuPointCloud
            name="milky-way-spiral-arm-stars"
            data={pointData.armStars}
            opacity={opacity * starOpacity}
            attenuation={158}
            minPointSize={0.78}
            maxPointSize={8.5}
            brightness={0.92}
            coreBoost={1.75}
            coreStrength={0.82}
            haloPower={2.8}
            renderOrder={2}
            frustumCulled={false}
          />
          <GpuPointCloud
            name="milky-way-bulge-stars"
            data={pointData.bulgeStars}
            opacity={opacity * starOpacity}
            attenuation={162}
            minPointSize={0.82}
            maxPointSize={9.5}
            brightness={0.9}
            coreBoost={1.5}
            coreStrength={0.84}
            haloPower={2.65}
            renderOrder={3}
            frustumCulled={false}
          />
          <GpuPointCloud
            name="milky-way-stellar-halo"
            data={pointData.haloStars}
            opacity={opacity * starOpacity * 0.68}
            attenuation={148}
            minPointSize={0.52}
            maxPointSize={7}
            brightness={0.7}
            coreBoost={1.35}
            coreStrength={0.72}
            haloPower={2.7}
            renderOrder={0}
            frustumCulled={false}
          />
          <GpuPointCloud
            name="milky-way-nebula-regions"
            data={pointData.nebulae}
            opacity={opacity * hazeOpacity * 0.8}
            attenuation={155}
            minPointSize={1.8}
            maxPointSize={15}
            brightness={0.58}
            coreBoost={0.22}
            coreRadius={0.24}
            coreStrength={0.12}
            haloPower={1.6}
            depthTest={false}
            renderOrder={1}
            frustumCulled={false}
          />
        </>
      )}
      {showDust && pointData && (
        <GpuPointCloud
          name="milky-way-dust-lanes"
          data={pointData.dust}
          opacity={opacity * dustOpacity * 0.9}
          attenuation={145}
          minPointSize={1.4}
          maxPointSize={17}
          brightness={0.66}
          coreBoost={0}
          coreRadius={0.2}
          coreStrength={0}
          haloPower={1.35}
          blending={THREE.NormalBlending}
          depthTest={false}
          renderOrder={2}
          frustumCulled={false}
        />
      )}
      {showSolarMarker && pointData && (
        <CosmicMarker
          id="solar-system-location"
          label="Solar System"
          secondary="Orion Spur"
          position={pointData.solarPosition}
          color="#63f4d1"
          size={1.28}
          selected={selectedName === 'Sun' || selectedName === 'Solar System'}
          opacity={opacity * markerOpacity}
          labelVisible={showLabels}
          interactive={interactive}
          interactionRadius={Math.max(1, radius * 0.018)}
          labelOffset={[0, Math.max(1.2, radius * 0.025), 0]}
          labelDistanceFactor={135}
          metadata={{
            kind: 'solar-system-location',
            galacticRegion: 'Orion Spur',
            galactocentricRadiusRatio: COSMIC_SCALE_DEFAULTS.solarGalacticRadiusRatio,
          }}
          onSelect={onSolarSystemSelect}
          onContextMenu={onSolarSystemContextMenu}
          onPointerEnter={onSolarSystemPointerEnter}
          onPointerLeave={onSolarSystemPointerLeave}
          renderOrder={9}
        />
      )}
    </group>
  )
}
