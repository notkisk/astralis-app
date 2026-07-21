import { getSceneObject } from '../../data/sceneObjectCatalog'
import { executeSceneTool } from '../../systems/sceneTools/sceneToolRuntime'
import { useSolarStore } from '../../store/useSolarStore'
import type { AiActionProgress, AiExplorationContext, AiSceneAction, AiSceneActionPlan } from '../../types/ai'
import type { SceneToolName } from '../../types/sceneTools'

const allowedTools: ReadonlySet<SceneToolName> = new Set([
  'focusObject', 'setTimeScale', 'pauseSimulation', 'resumeSimulation', 'showOrbit', 'hideOrbit',
  'showTrajectory', 'drawVector', 'drawSunlightRays', 'showMeasurement', 'showLightTravelTime',
  'compareSizes', 'showGravityField', 'showMagneticField', 'showHabitableZone',
  'showEducationalOverlay',
  'openInternalStructure', 'closeInternalStructure', 'jumpToTimelineEvent', 'createCameraSequence', 'viewFromObject',
])

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const action = (id: string, label: string, tool: SceneToolName, args: Record<string, unknown>, delayMs = 420): AiSceneAction => ({ id, label, tool, args, delayMs })

function commonFocusActions(objectId: string): AiSceneAction[] {
  return [
    action('focus-target', 'Locking visual target', 'focusObject', { id: objectId }, 520),
    action('documentary-layer', 'Building the object-specific explainer', 'showEducationalOverlay', { id: objectId }),
  ]
}

export function createCuratedVisualizationPlan(context: AiExplorationContext, question: string): AiSceneActionPlan | null {
  const object = context.object
  if (!object) return null
  const prompt = normalize(question)
  const targetId = object.id

  if (object.name === 'Moon' && (prompt.includes('fall') || prompt.includes('orbit') || prompt.includes('earth'))) {
    return {
      answer: 'The Moon is continuously falling toward Earth while moving sideways fast enough to keep missing it. The vectors and orbit below separate those two parts of the motion.',
      explanationMode: 'visual-demo',
      actions: [
        ...commonFocusActions(targetId),
        action('slow-time', 'Slowing the orbital timeline', 'setTimeScale', { value: 0.18 }),
        action('show-orbit', 'Revealing the Moon’s orbital path', 'showOrbit', { id: targetId }),
        action('show-velocity', 'Drawing the Moon’s velocity vector', 'drawVector', { id: targetId }),
        action('show-gravity', 'Visualizing Earth’s gravity field', 'showGravityField', { id: 'Earth' }),
      ],
    }
  }

  if (object.name === 'Saturn' && prompt.includes('ring')) {
    return {
      answer: 'Saturn’s rings are a flattened population of orbiting ice and rock. This view slows the system and highlights the orbital structure and sunlight that make the ring plane readable.',
      explanationMode: 'visual-demo',
      actions: [
        ...commonFocusActions(targetId),
        action('slow-time', 'Slowing Saturn’s motion', 'setTimeScale', { value: 0.22 }),
        action('show-orbit', 'Highlighting Saturn’s orbit', 'showOrbit', { id: targetId }),
        action('show-light', 'Tracing sunlight across the ring plane', 'drawSunlightRays', { id: targetId }),
      ],
    }
  }

  if (object.name === 'Earth' && (prompt.includes('season') || prompt.includes('tilt'))) {
    return {
      answer: 'Earth’s seasons come from its tilted rotation axis, not from large changes in distance to the Sun. The sunlight and motion vectors make the changing illumination geometry easier to inspect.',
      explanationMode: 'visual-demo',
      actions: [
        ...commonFocusActions(targetId),
        action('slow-time', 'Slowing Earth’s year', 'setTimeScale', { value: 0.2 }),
        action('show-orbit', 'Showing Earth’s orbital path', 'showOrbit', { id: targetId }),
        action('show-axis', 'Drawing Earth’s orientation vector', 'drawVector', { id: targetId }),
        action('show-light', 'Tracing incoming sunlight', 'drawSunlightRays', { id: targetId }),
      ],
    }
  }

  if (object.name === 'Mars' && (prompt.includes('red') || prompt.includes('color'))) {
    return {
      answer: 'Iron-rich dust oxidized across Mars and now coats much of the surface. The focused lighting view emphasizes the copper dust against darker terrain and the planet’s thin atmospheric rim.',
      explanationMode: 'visual-demo',
      actions: [
        ...commonFocusActions(targetId),
        action('pause-time', 'Holding Mars for surface inspection', 'pauseSimulation', {}),
        action('show-light', 'Tracing sunlight over the oxidized surface', 'drawSunlightRays', { id: targetId }),
      ],
    }
  }

  if (object.name === 'Jupiter' && prompt.includes('magnetic')) {
    return {
      answer: 'Jupiter’s rapid rotation and deep electrically conducting metallic hydrogen power an enormous magnetic dynamo. The field overlay shows its scale while the slower timeline keeps the planet readable.',
      explanationMode: 'visual-demo',
      actions: [
        ...commonFocusActions(targetId),
        action('slow-time', 'Slowing Jupiter’s motion', 'setTimeScale', { value: 0.25 }),
        action('show-field', 'Mapping Jupiter’s magnetic field', 'showMagneticField', { id: targetId }),
        action('show-orbit', 'Showing the Jovian orbit', 'showOrbit', { id: targetId }),
      ],
    }
  }

  if (object.objectType === 'star' && object.name !== 'Sun') {
    return {
      answer: `${object.name} differs from the Sun in temperature, radius, luminosity, and evolutionary state. Astra will frame the star, reveal its habitable-zone estimate, and place it into a shared-scale comparison with the Sun.`,
      explanationMode: 'comparison',
      actions: [
        ...commonFocusActions(targetId),
        action('habitable-zone', 'Showing the estimated habitable zone', 'showHabitableZone', { id: targetId }),
        action('compare-sun', 'Comparing radius with the Sun', 'compareSizes', { fromId: targetId, toId: 'Sun' }, 620),
      ],
    }
  }

  const genericActions = [...commonFocusActions(targetId)]
  if (object.objectType === 'spacecraft') genericActions.push(action('show-trajectory', 'Revealing the reconstructed trajectory', 'showTrajectory', { id: targetId }))
  else if (object.objectType === 'planet' || object.objectType === 'moon') {
    genericActions.push(action('show-orbit', `Showing ${object.name}’s orbit`, 'showOrbit', { id: targetId }))
    genericActions.push(action('show-vector', 'Drawing the active motion vector', 'drawVector', { id: targetId }))
  } else if (!['nebula', 'open-cluster', 'globular-cluster', 'galaxy'].includes(object.objectType)) {
    genericActions.push(action('show-field', 'Revealing the local gravity field', 'showGravityField', { id: targetId }))
  }

  return {
    answer: `I’ll connect ${object.name}’s explanation to the scene using only validated navigation and visualization tools. The display is educational and uses compressed scale where literal distances would be impractical.`,
    explanationMode: 'visual-demo',
    actions: genericActions,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function argumentsAreSafe(tool: SceneToolName, args: Record<string, unknown>): boolean {
  const objectKeys = ['id', 'objectId', 'targetId', 'fromId', 'toId']
  for (const key of objectKeys) {
    if (args[key] != null && (typeof args[key] !== 'string' || !getSceneObject(args[key] as string))) return false
  }
  if (tool === 'setTimeScale') {
    const value = Number(args.value)
    return Number.isFinite(value) && value >= -3650 && value <= 3650
  }
  const requiresId = new Set<SceneToolName>([
    'focusObject', 'showOrbit', 'hideOrbit', 'showTrajectory', 'drawVector', 'drawSunlightRays',
    'showGravityField', 'showMagneticField', 'showHabitableZone', 'openInternalStructure',
    'showEducationalOverlay',
    'createCameraSequence', 'viewFromObject',
  ])
  if (requiresId.has(tool) && typeof args.id !== 'string') return false
  const object = typeof args.id === 'string' ? getSceneObject(args.id) : null
  if (tool === 'showHabitableZone' && object?.objectType !== 'star') return false
  if ((tool === 'showOrbit' || tool === 'hideOrbit') && !['planet', 'moon', 'star'].includes(object?.objectType ?? '')) return false
  if (tool === 'showTrajectory' && object?.objectType !== 'spacecraft') return false
  if (['showMeasurement', 'showLightTravelTime', 'compareSizes'].includes(tool)) {
    if (typeof args.fromId !== 'string' || typeof args.toId !== 'string') return false
  }
  if (tool === 'jumpToTimelineEvent' && typeof args.eventId !== 'string') return false
  return true
}

export function validateAiSceneActionPlan(candidate: unknown): AiSceneActionPlan | null {
  if (!isRecord(candidate) || typeof candidate.answer !== 'string' || !Array.isArray(candidate.actions)) return null
  const actions: AiSceneAction[] = []
  for (const [index, rawAction] of candidate.actions.entries()) {
    if (!isRecord(rawAction) || typeof rawAction.tool !== 'string' || !allowedTools.has(rawAction.tool as SceneToolName)) return null
    const args = isRecord(rawAction.args) ? rawAction.args : {}
    const tool = rawAction.tool as SceneToolName
    if (!argumentsAreSafe(tool, args)) return null
    actions.push({
      id: typeof rawAction.id === 'string' ? rawAction.id : `ai-action-${index}`,
      label: typeof rawAction.label === 'string' ? rawAction.label : `Running ${tool}`,
      tool,
      args,
      delayMs: typeof rawAction.delayMs === 'number' ? Math.max(0, Math.min(rawAction.delayMs, 1600)) : 420,
    })
  }
  return {
    answer: candidate.answer,
    actions: actions.slice(0, 8),
    explanationMode: ['text-only', 'visual-demo', 'mission', 'comparison'].includes(String(candidate.explanationMode))
      ? candidate.explanationMode as AiSceneActionPlan['explanationMode']
      : actions.length ? 'visual-demo' : 'text-only',
  }
}

const wait = (milliseconds: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = window.setTimeout(resolve, milliseconds)
  signal?.addEventListener('abort', () => {
    window.clearTimeout(timer)
    reject(new DOMException('Action sequence cancelled', 'AbortError'))
  }, { once: true })
})

export async function executeAiSceneActionPlan(
  plan: AiSceneActionPlan,
  options: { signal?: AbortSignal; onProgress: (progress: AiActionProgress[]) => void },
): Promise<AiActionProgress[]> {
  let progress: AiActionProgress[] = plan.actions.map((item) => ({ id: item.id, label: item.label, status: 'queued' }))
  options.onProgress(progress)

  for (const item of plan.actions) {
    if (options.signal?.aborted) break
    progress = progress.map((entry) => entry.id === item.id ? { ...entry, status: 'running' } : entry)
    options.onProgress(progress)
    const preserveAssistant = useSolarStore.getState().chatOpen
    const result = executeSceneTool(item.tool, item.args)
    if (preserveAssistant) useSolarStore.getState().setChatOpen(true)
    progress = progress.map((entry) => entry.id === item.id ? { ...entry, status: result.success ? 'complete' : 'failed', result } : entry)
    options.onProgress(progress)
    if (item.delayMs) {
      try { await wait(item.delayMs, options.signal) } catch { break }
    }
  }

  if (options.signal?.aborted) {
    progress = progress.map((entry) => entry.status === 'queued' || entry.status === 'running' ? { ...entry, status: 'cancelled' } : entry)
    options.onProgress(progress)
  }
  return progress
}
