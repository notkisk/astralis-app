import { blackHoleData, getSceneObject } from '../../data/sceneObjectCatalog'
import type { AiExplorationContext, AiObjectContext, AiObjectType } from '../../types/ai'

const supportedTypes = new Set<AiObjectType>(['planet', 'moon', 'star', 'spacecraft', 'black-hole', 'constellation', 'nebula', 'open-cluster', 'globular-cluster', 'galaxy'])

function serializableRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object') return {}
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => ['string', 'number', 'boolean'].includes(typeof item) || item == null || Array.isArray(item))
      .slice(0, 36),
  )
}

export function buildAiObjectContext(objectId: string | null | undefined): AiObjectContext | null {
  const object = getSceneObject(objectId)
  if (!object) return null
  const raw = object.raw
  const objectType = supportedTypes.has(object.objectType as AiObjectType) ? object.objectType as AiObjectType : 'system'
  const rawFacts = Array.isArray(raw.funFacts) ? raw.funFacts : Array.isArray(raw.facts) ? raw.facts : []
  const facts = rawFacts.filter((fact): fact is string => typeof fact === 'string')
  return {
    id: object.id,
    name: object.name,
    objectType,
    type: object.type,
    parentName: object.parentName ?? null,
    summary: object.summary ?? (typeof raw.summary === 'string' ? raw.summary : undefined),
    facts,
    data: serializableRecord(raw),
  }
}

export function buildAiExplorationContext(input: {
  objectId?: string | null
  viewMode: string
  currentView?: string
  cameraMode: string
  scaleMode: string
  timeScale: number
  currentDateMs: number
  structureOpen: boolean
  structureBodyName?: string | null
  selectedLayer?: Record<string, unknown> | null
  activeOverlays?: Array<{ type?: string }>
  selectedConstellation?: string | null
}): AiExplorationContext {
  const contextualObjectId = input.objectId ?? (
    input.viewMode === 'deep-space' && input.currentView === 'deep-space-observatory'
      ? blackHoleData.id
      : null
  )

  return {
    object: buildAiObjectContext(contextualObjectId),
    viewMode: input.viewMode,
    currentView: input.currentView,
    cameraMode: input.cameraMode,
    scaleMode: input.scaleMode,
    timeScale: input.timeScale,
    currentDateIso: new Date(input.currentDateMs).toISOString(),
    internalStructure: {
      open: input.structureOpen,
      bodyName: input.structureBodyName,
      selectedLayer: input.selectedLayer,
    },
    activeOverlays: (input.activeOverlays ?? []).map((overlay) => overlay.type).filter((type): type is string => Boolean(type)),
    selectedConstellation: input.selectedConstellation,
  }
}
