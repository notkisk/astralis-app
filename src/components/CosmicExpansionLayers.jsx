import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BeyondMilkyWay, GalacticStructureOverlay, HeliosphereOortShell, LocalStellarNeighborhood, ProceduralMilkyWay, RegionalStellarCloud, ScaleAwareGrid } from './cosmicScale'
import { useSolarStore } from '../store/useSolarStore'
import { regionalRotation, regionalVisualScale } from '../data/deepSkyObjects'
import { milkyWayVisualScaleForCosmicScale } from '../systems/cosmicScale'

const smoothstep = (start, end, value) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export function CosmicExpansionLayers({ positionsRef }) {
  const canvas = useThree((state) => state.gl.domElement)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const scale = useSolarStore((state) => state.cosmicScale)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const starView = useSolarStore((state) => state.starView)
  const labelMode = useSolarStore((state) => state.labelMode)
  const selectedName = useSolarStore((state) => state.selectedName)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const selectedDeepSkyObjectId = useSolarStore((state) => state.selectedDeepSkyObjectId)
  const navigationGridVisible = useSolarStore((state) => state.navigationGridVisible)
  const selectBody = useSolarStore((state) => state.selectBody)
  const selectDeepSkyObject = useSolarStore((state) => state.selectDeepSkyObject)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const syncCosmicExplorerMode = useSolarStore((state) => state.syncCosmicExplorerMode)
  const requestCosmicJump = useSolarStore((state) => state.requestCosmicJump)
  const outerOpacity = useMemo(
    () => smoothstep(12.45, 13.05, scale) * (1 - smoothstep(15.65, 16.15, scale)),
    [scale],
  )
  const observingStar = explorerMode === 'stars' && starView === 'observatory'
  const stellarOpacity = observingStar
    ? 0
    : smoothstep(16.05, 16.65, scale) * (1 - smoothstep(17.95, 18.35, scale))
  const regionalOpacity = smoothstep(18.05, 18.55, scale) * (1 - smoothstep(19.25, 19.6, scale))
  const galacticOpacity = smoothstep(19.25, 19.65, scale) * (1 - smoothstep(19.78, 20.38, scale))
  const localRevealRadius = 2.2 + smoothstep(16.05, 17.45, scale) * 39.8
  const localHideInnerRadius = smoothstep(16.35, 17.55, scale) * Math.max(0, localRevealRadius - 11)
  const regionalRevealRadius = 8 + smoothstep(18.05, 19.2, scale) * 50
  const regionalScale = regionalVisualScale(scale)
  const galaxyScale = milkyWayVisualScaleForCosmicScale(scale)
  const galaxyStructureOpacity = smoothstep(19.35, 19.75, scale)
  const heliosphereOpacity = 1 - smoothstep(14.75, 15.55, scale)
  const oortOpacity = smoothstep(13.45, 14.25, scale) * (1 - smoothstep(15.55, 16.15, scale))
  const solarMarkerOpacity = smoothstep(12.55, 13.2, scale) * (1 - smoothstep(17.45, 18.05, scale))
  const showLabels = labelMode !== 'off'

  useEffect(() => {
    const cameraDirection = camera.getWorldDirection(camera.userData.cosmicDirection ??= camera.position.clone())
    canvas.dataset.cosmicScale = scale.toFixed(3)
    canvas.dataset.cosmicOuterOpacity = outerOpacity.toFixed(3)
    canvas.dataset.cosmicStellarOpacity = stellarOpacity.toFixed(3)
    canvas.dataset.cosmicRegionalOpacity = regionalOpacity.toFixed(3)
    canvas.dataset.cosmicGalacticOpacity = galacticOpacity.toFixed(3)
    const galacticObject = scene.getObjectByName('cosmic-procedural-milky-way')
    const localStarSurfaceCount = scene.getObjectByName('cosmic-local-stellar-neighborhood') ? 1 : 0
    canvas.dataset.cosmicGalacticMounted = String(Boolean(galacticObject))
    canvas.dataset.cosmicGalacticVisible = String(galacticObject?.visible ?? false)
    canvas.dataset.cosmicLocalStarSurfaces = String(localStarSurfaceCount)
    canvas.dataset.cosmicCameraPosition = camera.position.toArray().map((value) => value.toFixed(2)).join(',')
    canvas.dataset.cosmicCameraDirection = cameraDirection.toArray().map((value) => value.toFixed(3)).join(',')
  }, [camera, canvas, galacticOpacity, localRevealRadius, outerOpacity, regionalOpacity, scale, scene, stellarOpacity])

  const onSelect = (marker) => {
    if (marker.layer === 'deep-sky') {
      selectDeepSkyObject(marker.id)
      return
    }
    if (marker.layer === 'neighborhood' && marker.label) {
      syncCosmicExplorerMode('stars')
      selectBody(marker.label)
      return
    }
    if (marker.id === 'galactic-center') {
      // Sagittarius A* is intentionally not a shortcut: crossing into the
      // black-hole domain remains a discovery made by zooming through scale.
      requestCosmicJump('galactic-center')
      return
    }
    if (marker.layer === 'milkyWay' || marker.id === 'sun' || marker.id === 'solar-system') {
      requestCosmicJump('solar-system')
      syncCosmicExplorerMode('solar', 'Sun')
      selectBody('Sun')
    }
  }

  const onPointerEnter = (marker) => {
    document.body.style.cursor = 'pointer'
    if (marker.label) setHoveredName(marker.label)
  }

  const onPointerLeave = (marker) => {
    document.body.style.cursor = 'default'
    if (marker.label) clearHoveredName(marker.label)
  }

  const onContextMenu = (marker, event) => {
    const nativeEvent = event.nativeEvent
    if (marker.layer === 'neighborhood') {
      openContextMenu({ x: nativeEvent.clientX, y: nativeEvent.clientY, objectId: marker.label, objectType: 'star' })
      return
    }
    if (marker.layer === 'deep-sky') {
      openContextMenu({ x: nativeEvent.clientX, y: nativeEvent.clientY, objectId: marker.id, objectType: marker.type })
      return
    }
    if (marker.id === 'galactic-center') {
      openContextMenu({ x: nativeEvent.clientX, y: nativeEvent.clientY, objectId: 'Astra Black Hole', objectType: 'black-hole' })
      return
    }
    if (marker.id === 'solar-system' || marker.id === 'solar-system-location') {
      openContextMenu({ x: nativeEvent.clientX, y: nativeEvent.clientY, objectId: 'Sun', objectType: 'star' })
    }
  }

  if (observingStar) return null

  return (
    <group name="cosmic-expansion-layers">
      <ScaleAwareGrid scale={scale} visible={navigationGridVisible && scale >= 11.3 && scale <= 19.1} />
      {scale >= 12 && scale <= 16.2 && <HeliosphereOortShell
        visible={outerOpacity > 0.006}
        opacity={outerOpacity * 0.72}
        heliosphereOpacity={heliosphereOpacity}
        oortOpacity={oortOpacity}
        solarMarkerOpacity={solarMarkerOpacity}
        solarSelected={Boolean(selectedName)}
        interactive={outerOpacity > 0.35}
        showLabels={showLabels && outerOpacity > 0.46}
        heliospherePointCount={1800}
        oortPointCount={6200}
        onMarkerSelect={(marker, event) => onSelect({ ...marker, layer: 'heliosphere' }, event)}
        onMarkerContextMenu={(marker, event) => onContextMenu({ ...marker, layer: 'heliosphere' }, event)}
        onMarkerPointerEnter={(marker, event) => onPointerEnter({ ...marker, layer: 'heliosphere' }, event)}
        onMarkerPointerLeave={(marker, event) => onPointerLeave({ ...marker, layer: 'heliosphere' }, event)}
      />}
      {scale >= 15.85 && scale <= 18.45 && <LocalStellarNeighborhood
        visible={stellarOpacity > 0.006}
        opacity={stellarOpacity}
        revealRadiusLightYears={localRevealRadius}
        hideInnerRadiusLightYears={localHideInnerRadius}
        unitsPerLightYear={3.05}
        maxVisibleLabels={scale < 17.15 ? 5 : 10}
        selectedName={selectedName}
        hoveredName={hoveredName}
        interactive={stellarOpacity > 0.44}
        showFeaturedMarkers={explorerMode !== 'stars'}
        showLabels={showLabels && scale >= 16.75 && stellarOpacity > 0.48}
        pointCount={7600}
        positionsRef={positionsRef}
        onStarSelect={(marker, event) => onSelect({ ...marker, layer: 'neighborhood' }, event)}
        onStarContextMenu={(marker, event) => onContextMenu({ ...marker, layer: 'neighborhood' }, event)}
        onStarPointerEnter={(marker, event) => onPointerEnter({ ...marker, layer: 'neighborhood' }, event)}
        onStarPointerLeave={(marker, event) => onPointerLeave({ ...marker, layer: 'neighborhood' }, event)}
      />}
      {((scale >= 17.9 && scale <= 19.64) || (selectedDeepSkyObjectId && scale <= 20.2)) && <RegionalStellarCloud
        cosmicScale={scale}
        visible={regionalOpacity > 0.006 || Boolean(selectedDeepSkyObjectId)}
        opacity={selectedDeepSkyObjectId ? Math.max(0.32, regionalOpacity) : regionalOpacity}
        revealRadius={regionalRevealRadius}
        showLabels={showLabels && scale >= 18.65 && regionalOpacity > 0.48}
        pointCount={24000}
        rotation={regionalRotation}
        scale={[regionalScale, regionalScale, regionalScale]}
        selectedId={selectedDeepSkyObjectId}
        hoveredName={hoveredName}
        interactive={regionalOpacity > 0.35}
        onLandmarkSelect={(marker) => onSelect({ ...marker, layer: 'deep-sky' })}
        onLandmarkContextMenu={(marker, event) => onContextMenu({ ...marker, layer: 'deep-sky' }, event)}
        onLandmarkPointerEnter={(marker) => onPointerEnter({ ...marker, label: marker.name, layer: 'deep-sky' })}
        onLandmarkPointerLeave={(marker) => onPointerLeave({ ...marker, label: marker.name, layer: 'deep-sky' })}
      />}
      {scale >= 19.1 && scale <= 20.4 && <ProceduralMilkyWay
        visible={scale >= 19.25 && scale <= 20.4 && galacticOpacity > 0.006}
        opacity={galacticOpacity}
        densityOpacity={galaxyStructureOpacity}
        hazeOpacity={galaxyStructureOpacity}
        dustOpacity={galaxyStructureOpacity}
        interactive={galacticOpacity > 0.5}
        showLabels={showLabels && scale >= 19.58 && galacticOpacity > 0.5}
        selectedName={selectedName}
        starCount={56000}
        hazeCount={8200}
        dustCount={9800}
        rotation={[0.2, -0.36, 0.08]}
        scale={[galaxyScale, galaxyScale, galaxyScale]}
        onSolarSystemSelect={(marker, event) => onSelect({ ...marker, layer: 'milkyWay' }, event)}
        onSolarSystemContextMenu={(marker, event) => onContextMenu({ ...marker, layer: 'milkyWay' }, event)}
        onSolarSystemPointerEnter={(marker, event) => onPointerEnter({ ...marker, layer: 'milkyWay' }, event)}
        onSolarSystemPointerLeave={(marker, event) => onPointerLeave({ ...marker, layer: 'milkyWay' }, event)}
        onGalacticCoreSelect={(marker, event) => onSelect({ ...marker, layer: 'milkyWay' }, event)}
        onGalacticCoreContextMenu={(marker, event) => onContextMenu({ ...marker, layer: 'milkyWay' }, event)}
        onGalacticCorePointerEnter={(marker, event) => onPointerEnter({ ...marker, layer: 'milkyWay' }, event)}
        onGalacticCorePointerLeave={(marker, event) => onPointerLeave({ ...marker, layer: 'milkyWay' }, event)}
      />}
      {scale >= 19.25 && scale <= 20.58 && <GalacticStructureOverlay
        visible={galacticOpacity > 0.08}
        opacity={galacticOpacity * galaxyStructureOpacity}
        showLabels={showLabels && scale >= 19.72 && scale <= 20.25}
        rotation={[0.2, -0.36, 0.08]}
        scale={[galaxyScale, galaxyScale, galaxyScale]}
      />}
      {scale >= 19.65 && scale <= 20.9 && <BeyondMilkyWay scale={scale} />}
    </group>
  )
}
