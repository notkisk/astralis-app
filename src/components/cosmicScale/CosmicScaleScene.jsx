import { HeliosphereOortShell } from './HeliosphereOortShell'
import { LocalStellarNeighborhood } from './LocalStellarNeighborhood'
import { ProceduralMilkyWay } from './ProceduralMilkyWay'

const DEFAULT_LAYER_VISIBILITY = {
  heliosphere: true,
  neighborhood: true,
  milkyWay: true,
}

const DEFAULT_LAYER_INTERACTION = {
  heliosphere: true,
  neighborhood: true,
  milkyWay: true,
}

const DEFAULT_LAYER_OPACITY = {
  heliosphere: 1,
  neighborhood: 1,
  milkyWay: 1,
}

export function CosmicScaleScene({
  visible = true,
  interactive = false,
  opacity = 1,
  layerVisibility = DEFAULT_LAYER_VISIBILITY,
  layerInteraction = DEFAULT_LAYER_INTERACTION,
  layerOpacity = DEFAULT_LAYER_OPACITY,
  heliosphereProps,
  neighborhoodProps,
  milkyWayProps,
  position,
  rotation,
  scale,
  onMarkerSelect,
  onMarkerPointerEnter,
  onMarkerPointerLeave,
}) {
  const markerHandler = (layer, handler) => (marker, event) => handler?.({ ...marker, layer }, event)

  return (
    <group name="cosmic-scale-scene" visible={visible} position={position} rotation={rotation} scale={scale}>
      <HeliosphereOortShell
        {...heliosphereProps}
        visible={layerVisibility.heliosphere ?? true}
        interactive={interactive && (layerInteraction.heliosphere ?? true)}
        opacity={opacity * (layerOpacity.heliosphere ?? 1)}
        onMarkerSelect={markerHandler('heliosphere', onMarkerSelect)}
        onMarkerPointerEnter={markerHandler('heliosphere', onMarkerPointerEnter)}
        onMarkerPointerLeave={markerHandler('heliosphere', onMarkerPointerLeave)}
      />
      <LocalStellarNeighborhood
        {...neighborhoodProps}
        visible={layerVisibility.neighborhood ?? true}
        interactive={interactive && (layerInteraction.neighborhood ?? true)}
        opacity={opacity * (layerOpacity.neighborhood ?? 1)}
        onStarSelect={markerHandler('neighborhood', onMarkerSelect)}
        onStarPointerEnter={markerHandler('neighborhood', onMarkerPointerEnter)}
        onStarPointerLeave={markerHandler('neighborhood', onMarkerPointerLeave)}
      />
      <ProceduralMilkyWay
        {...milkyWayProps}
        visible={layerVisibility.milkyWay ?? true}
        interactive={interactive && (layerInteraction.milkyWay ?? true)}
        opacity={opacity * (layerOpacity.milkyWay ?? 1)}
        onSolarSystemSelect={markerHandler('milkyWay', onMarkerSelect)}
        onSolarSystemPointerEnter={markerHandler('milkyWay', onMarkerPointerEnter)}
        onSolarSystemPointerLeave={markerHandler('milkyWay', onMarkerPointerLeave)}
      />
    </group>
  )
}

export const CosmicScaleVisuals = CosmicScaleScene
