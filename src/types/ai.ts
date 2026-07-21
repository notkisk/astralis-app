import type { SceneToolName, SceneToolResult } from './sceneTools'

export type AiObjectType = 'planet' | 'moon' | 'star' | 'spacecraft' | 'black-hole' | 'constellation' | 'nebula' | 'open-cluster' | 'globular-cluster' | 'galaxy' | 'system'

export type AiObjectContext = {
  id: string
  name: string
  objectType: AiObjectType
  type: string
  parentName?: string | null
  summary?: string
  facts: string[]
  data: Record<string, unknown>
}

export type AiExplorationContext = {
  object: AiObjectContext | null
  viewMode: string
  currentView?: string
  cameraMode: string
  scaleMode: string
  timeScale: number
  currentDateIso: string
  internalStructure: {
    open: boolean
    bodyName?: string | null
    selectedLayer?: Record<string, unknown> | null
  }
  activeOverlays: string[]
  selectedConstellation?: string | null
}

export type AiSceneAction = {
  id: string
  label: string
  tool: SceneToolName
  args: Record<string, unknown>
  delayMs?: number
}

export type AiSceneActionPlan = {
  answer: string
  actions: AiSceneAction[]
  explanationMode?: 'text-only' | 'visual-demo' | 'mission' | 'comparison'
}

export type AiActionProgress = {
  id: string
  label: string
  status: 'queued' | 'running' | 'complete' | 'failed' | 'cancelled'
  result?: SceneToolResult
}

export type AiAssistantResponse = {
  answer: string
  source: 'prebuilt' | 'qwen' | 'configuration' | 'fallback'
  plan?: AiSceneActionPlan
  configurationRequired?: boolean
  fallback?: boolean
}
