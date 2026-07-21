export type SceneOverlayType =
  | 'measurement'
  | 'light-travel'
  | 'comparison'
  | 'gravity-field'
  | 'magnetic-field'
  | 'sunlight-rays'
  | 'trajectory'
  | 'habitable-zone'
  | 'vector'

export type SceneMode = 'solar' | 'stars' | 'deep-space'

export type SceneOverlay = {
  id: string
  type: SceneOverlayType
  targetIds: string[]
  persistent: boolean
  createdInMode: SceneMode
  metadata?: Record<string, unknown>
}
