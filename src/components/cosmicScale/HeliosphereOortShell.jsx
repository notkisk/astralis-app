import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import { COSMIC_SCALE_DEFAULTS } from '../../data/cosmicScale/proceduralCosmicData'
import { CosmicMarker } from './CosmicMarker'
import { GpuPointCloud } from './GpuPointCloud'
import { useCosmicPointData } from './useCosmicPointData'

export function HeliosphereOortShell({
  visible = true,
  interactive = false,
  opacity = 1,
  heliosphereOpacity = 1,
  oortOpacity = 1,
  showHeliosphere = true,
  showOortCloud = true,
  showSolarMarker = true,
  solarMarkerOpacity = 1,
  solarSelected = false,
  showLabels = true,
  heliosphereRadius = COSMIC_SCALE_DEFAULTS.heliosphereRadius,
  oortInnerRadius = COSMIC_SCALE_DEFAULTS.oortInnerRadius,
  oortOuterRadius = COSMIC_SCALE_DEFAULTS.oortOuterRadius,
  heliospherePointCount = 2600,
  oortPointCount = 9200,
  seed = 0x0a0f7c10,
  position,
  rotation,
  scale,
  onMarkerSelect,
  onMarkerContextMenu,
  onMarkerPointerEnter,
  onMarkerPointerLeave,
}) {
  const pointDataOptions = useMemo(() => ({
    heliosphereCount: heliospherePointCount,
    oortCount: oortPointCount,
    heliosphereRadius,
    oortInnerRadius,
    oortOuterRadius,
    seed,
  }), [heliospherePointCount, heliosphereRadius, oortInnerRadius, oortOuterRadius, oortPointCount, seed])
  const pointData = useCosmicPointData('heliosphere', pointDataOptions)

  const heliopausePosition = useMemo(() => [heliosphereRadius * 0.92, 0, 0], [heliosphereRadius])
  const oortMarkerPosition = useMemo(() => [0, oortOuterRadius * 0.67, oortOuterRadius * 0.34], [oortOuterRadius])
  const voyagerMarkers = useMemo(() => [
    { id: 'voyager-1-cosmic', label: 'Voyager 1', secondary: 'Interstellar mission | trajectory compressed', position: [heliosphereRadius * 1.72, heliosphereRadius * 0.21, -heliosphereRadius * 0.84], color: '#ffd18a' },
    { id: 'voyager-2-cosmic', label: 'Voyager 2', secondary: 'Interstellar mission | trajectory compressed', position: [-heliosphereRadius * 1.28, -heliosphereRadius * 0.34, heliosphereRadius * 1.04], color: '#8ddcff' },
  ], [heliosphereRadius])

  return (
    <group name="cosmic-heliosphere-oort-shell" visible={visible} position={position} rotation={rotation} scale={scale}>
      {showSolarMarker && (
        <CosmicMarker
          id="solar-system"
          label="Solar System"
          secondary="Sun-centered system"
          position={[0, 0, 0]}
          color="#ffd66c"
          size={1.12}
          selected={solarSelected}
          opacity={opacity * solarMarkerOpacity}
          labelVisible={showLabels}
          interactive={interactive}
          interactionRadius={1.15}
          labelOffset={[0, 1.2, 0]}
          labelDistanceFactor={58}
          metadata={{ kind: 'solar-system-marker' }}
          onSelect={onMarkerSelect}
          onContextMenu={onMarkerContextMenu}
          onPointerEnter={onMarkerPointerEnter}
          onPointerLeave={onMarkerPointerLeave}
          renderOrder={8}
        />
      )}
      {showHeliosphere && pointData && (
        <GpuPointCloud
          name="heliosphere-particle-shell"
          data={pointData.heliosphere}
          opacity={opacity * heliosphereOpacity}
          attenuation={105}
          minPointSize={0.6}
          maxPointSize={5.6}
          pointScale={1.15}
          brightness={0.62}
          coreBoost={1.45}
          coreStrength={0.72}
          haloPower={2.25}
          renderOrder={1}
        />
      )}
      {showOortCloud && pointData && (
        <GpuPointCloud
          name="oort-cloud-particles"
          data={pointData.oort}
          opacity={opacity * oortOpacity}
          attenuation={125}
          minPointSize={0.45}
          maxPointSize={4.2}
          brightness={0.7}
          coreBoost={1.3}
          coreStrength={0.64}
          haloPower={2.7}
          renderOrder={0}
        />
      )}
      {showHeliosphere && (
        <CosmicMarker
          id="heliopause"
          label="Heliopause"
          secondary="Solar wind boundary"
          position={heliopausePosition}
          color="#62e8ff"
          size={0.82}
          opacity={opacity * heliosphereOpacity}
          labelVisible={showLabels}
          interactive={interactive}
          interactionRadius={Math.max(0.55, heliosphereRadius * 0.075)}
          labelOffset={[0, 0.85, 0]}
          labelDistanceFactor={58}
          metadata={{ kind: 'heliopause', radius: heliosphereRadius }}
          onSelect={onMarkerSelect}
          onPointerEnter={onMarkerPointerEnter}
          onPointerLeave={onMarkerPointerLeave}
        />
      )}
      {showOortCloud && (
        <CosmicMarker
          id="oort-cloud"
          label="Oort Cloud"
          secondary="Illustrative reconstruction"
          position={oortMarkerPosition}
          color="#b8d8ff"
          size={0.72}
          opacity={opacity * oortOpacity}
          labelVisible={showLabels}
          interactive={interactive}
          interactionRadius={Math.max(0.8, oortOuterRadius * 0.035)}
          labelOffset={[0, 1.1, 0]}
          labelDistanceFactor={70}
          metadata={{ kind: 'oort-cloud', innerRadius: oortInnerRadius, outerRadius: oortOuterRadius }}
          onSelect={onMarkerSelect}
          onPointerEnter={onMarkerPointerEnter}
          onPointerLeave={onMarkerPointerLeave}
        />
      )}
      {showHeliosphere && voyagerMarkers.map((voyager) => (
        <group key={voyager.id}>
          <Line
            points={[[0, 0, 0], voyager.position]}
            color={voyager.color}
            lineWidth={0.7}
            transparent
            opacity={opacity * heliosphereOpacity * 0.36}
            depthWrite={false}
            toneMapped={false}
            raycast={() => null}
          />
          <CosmicMarker
            {...voyager}
            size={0.76}
            opacity={opacity * heliosphereOpacity}
            labelVisible={showLabels}
            interactive={interactive}
            interactionRadius={0.9}
            labelOffset={[0, 1.05, 0]}
            labelDistanceFactor={78}
            metadata={{ kind: 'spacecraft', mission: voyager.label }}
            onSelect={onMarkerSelect}
            onContextMenu={onMarkerContextMenu}
            onPointerEnter={onMarkerPointerEnter}
            onPointerLeave={onMarkerPointerLeave}
          />
        </group>
      ))}
    </group>
  )
}
