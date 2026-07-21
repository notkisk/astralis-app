import { getInteriorConfig } from '../../data/interiorConfigs'
import { getSceneObject } from '../../data/sceneObjectCatalog'
import { missionEventById } from '../../data/missions/missionTimeline'
import { useSolarStore } from '../../store/useSolarStore'
import type { SceneToolName, SceneToolResult } from '../../types/sceneTools'
import { compareRadii, formatDuration, measureObjects } from './measurementMath.js'
import { formatDistanceKm } from '../units/distanceUnits.js'

const ok = (message: string, kind: SceneToolResult['kind'] = 'info', data?: Record<string, unknown>): SceneToolResult => ({ success: true, message, kind, data })
const fail = (message: string): SceneToolResult => ({ success: false, message, kind: 'error' })

function requireObject(id: unknown) {
  return typeof id === 'string' ? getSceneObject(id) : null
}

function focusObject(id: string): SceneToolResult {
  const object = getSceneObject(id)
  if (!object) return fail(`Unknown scene object: ${id}`)
  const store = useSolarStore.getState()
  if (object.objectType === 'constellation') {
    store.setExplorerMode('solar')
    store.selectConstellation(object.id)
  } else if (['nebula', 'open-cluster', 'globular-cluster', 'galaxy'].includes(object.objectType)) {
    store.requestCosmicJump('galactic-region')
    store.syncCosmicExplorerMode('stars')
    store.selectDeepSkyObject(object.id)
  } else if (object.objectType === 'black-hole' || object.raw.deepSpaceBody) {
    store.setExplorerMode('deep-space')
    store.selectBody(object.name)
  } else {
    store.setExplorerMode(object.raw.isStar && object.name !== 'Sun' ? 'stars' : 'solar')
    store.selectBody(object.name)
  }
  return ok(`Target locked: ${object.name}`)
}

function pairResult(fromId: string, toId: string, mode: 'measurement' | 'light-time' | 'comparison'): SceneToolResult {
  const from = getSceneObject(fromId)
  const to = getSceneObject(toId)
  if (!from || !to) return fail('Both scene objects must be valid.')
  if (from.id === to.id) return fail('Choose a different second object.')
  const store = useSolarStore.getState()
  if (mode === 'comparison') {
    const comparison = compareRadii(from.name, from.radiusKm, to.name, to.radiusKm)
    if (!comparison) return fail('A reliable physical radius is not available for both objects.')
    const overlayId = `comparison:${from.id}:${to.id}`
    store.upsertSceneOverlay({ id: overlayId, type: 'comparison', targetIds: [from.id, to.id], persistent: false, createdInMode: store.explorerMode, metadata: comparison })
    return ok(comparison.message, 'comparison', { fromId: from.id, toId: to.id, overlayId, ...comparison })
  }
  const measurement = measureObjects(from, to, store.currentDateMs, getSceneObject)
  if (!measurement.available) return fail(measurement.message ?? 'A scientific position is not available for both objects at this date.')
  const overlayType = mode === 'light-time' ? 'light-travel' : 'measurement'
  const overlayId = `${overlayType}:${from.id}:${to.id}`
  const metadata = { ...measurement, fromName: from.name, toName: to.name }
  store.upsertSceneOverlay({ id: overlayId, type: overlayType, targetIds: [from.id, to.id], persistent: false, createdInMode: store.explorerMode, metadata })
  const qualifier = measurement.reconstructed ? 'Modeled/reconstructed timeline position' : 'Ephemeris-backed timeline position'
  const message = mode === 'light-time'
    ? `${from.name} to ${to.name}: ${formatDuration(measurement.oneWaySeconds)} one way, ${formatDuration(measurement.roundTripSeconds)} round trip.`
    : `${qualifier}: ${formatDistanceKm(measurement.distanceKm, store.distanceUnit)} from ${from.name} to ${to.name}.`
  return ok(message, 'measurement', { fromId: from.id, toId: to.id, measurementType: mode, overlayId, ...metadata })
}

function toggleOverlay(type: string, object: ReturnType<typeof getSceneObject>, store: ReturnType<typeof useSolarStore.getState>, message: string): SceneToolResult {
  if (!object) return fail('A valid target is required.')
  const id = `${type}:${object.id}`
  const wasVisible = store.sceneOverlays.some((overlay) => overlay.id === id)
  store.toggleSceneOverlay({ id, type, targetIds: [object.id], persistent: false, createdInMode: store.explorerMode })
  return ok(`${message} ${wasVisible ? 'hidden' : 'enabled'} for ${object.name}.`, 'info', { overlayId: id, visible: !wasVisible })
}

export function executeSceneTool(tool: SceneToolName, args: Record<string, unknown> = {}): SceneToolResult {
  const store = useSolarStore.getState()
  let result: SceneToolResult
  const object = requireObject(args.id ?? args.objectId ?? args.targetId)

  switch (tool) {
    case 'focusObject': result = typeof args.id === 'string' ? focusObject(args.id) : fail('focusObject requires an object id.'); break
    case 'setTimeScale': {
      const value = Number(args.value)
      if (!Number.isFinite(value) || value < -3650 || value > 3650) result = fail('Time scale must be between -3650 and 3650 days per second.')
      else { store.setTimeScale(value); result = ok(`Timeline rate set to ${value} days per second.`) }
      break
    }
    case 'pauseSimulation': store.pauseTime(); result = ok('Universal timeline paused.'); break
    case 'resumeSimulation': store.resumeTime(); result = ok('Universal timeline resumed.'); break
    case 'showOrbit': if (!object) result = fail('A valid orbiting object is required.'); else { store.showOrbit(object.name); result = ok(`${object.name} orbit is visible.`) } break
    case 'hideOrbit': if (!object) result = fail('A valid orbiting object is required.'); else { store.hideOrbit(object.name); result = ok(`${object.name} orbit is hidden.`) } break
    case 'showTrajectory': if (!object || object.objectType !== 'spacecraft') result = fail('Trajectory is only available for mission spacecraft.'); else { store.showTrajectory(object.id); result = ok(`${object.name} reconstructed trajectory is visible.`) } break
    case 'drawVector': result = toggleOverlay('vector', object, store, 'Vector visualization'); break
    case 'drawSunlightRays': result = object?.name === 'Sun' ? fail('Choose a target illuminated by the Sun.') : toggleOverlay('sunlight-rays', object, store, 'Sunlight-ray visualization'); break
    case 'showGravityField': result = toggleOverlay('gravity-field', object, store, 'Gravity-field visualization'); break
    case 'showMagneticField': result = toggleOverlay('magnetic-field', object, store, 'Magnetic-field visualization'); break
    case 'showHabitableZone': result = !object || object.objectType !== 'star' ? fail('Habitable zones are available for stars.') : toggleOverlay('habitable-zone', object, store, 'Habitable-zone estimate'); break
    case 'showEducationalOverlay': result = toggleOverlay('educational-explain', object, store, 'Documentary visualization'); break
    case 'showMeasurement': result = pairResult(String(args.fromId ?? ''), String(args.toId ?? ''), 'measurement'); break
    case 'showLightTravelTime': result = pairResult(String(args.fromId ?? ''), String(args.toId ?? ''), 'light-time'); break
    case 'compareSizes': result = pairResult(String(args.fromId ?? ''), String(args.toId ?? ''), 'comparison'); break
    case 'openInternalStructure': {
      if (!object || !getInteriorConfig(object.name)) result = fail('No curated internal structure is available for this object.')
      else { focusObject(object.id); useSolarStore.getState().openStructureMode(object.name); result = ok(`Internal structure opened for ${object.name}.`) }
      break
    }
    case 'closeInternalStructure': store.closeStructureMode(); result = ok('Internal structure closed.'); break
    case 'jumpToTimelineEvent': {
      const event = typeof args.eventId === 'string' ? missionEventById[args.eventId] : null
      if (!event) result = fail('Unknown timeline event.')
      else {
        store.jumpToTimelineEvent(event.id, Date.parse(event.date), null)
        const primaryTarget = getSceneObject(event.targetIds[0])
        if (primaryTarget) focusObject(primaryTarget.id)
        result = ok(event.description, 'event', { eventId: event.id })
      }
      break
    }
    case 'createCameraSequence': {
      if (!object) result = fail('A valid destination is required.')
      else if (['nebula', 'open-cluster', 'globular-cluster', 'galaxy'].includes(object.objectType)) result = fail('Cinematic fly-to is not available for deep-sky map targets.')
      else { focusObject(object.id); useSolarStore.getState().startCameraSequence(object.id); result = ok(`Cinematic fly-to started for ${object.name}.`) }
      break
    }
    case 'viewFromObject': {
      if (!object) result = fail('A valid viewing location is required.')
      else { focusObject(object.id); store.setCameraPreset('view-from'); result = ok(`Camera is moving to ${object.name}.`) }
      break
    }
    default: result = fail(`Unsupported scene tool: ${tool}`)
  }

  store.setSceneToolResult(result)
  return result
}
