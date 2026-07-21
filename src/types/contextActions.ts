import type { SceneToolName } from './sceneTools'

export type SceneObjectType =
  | 'star'
  | 'planet'
  | 'moon'
  | 'spacecraft'
  | 'orbit'
  | 'constellation'
  | 'black-hole'
  | 'nebula'
  | 'open-cluster'
  | 'globular-cluster'
  | 'galaxy'

export type ContextActionId =
  | 'focus'
  | 'ask-ai'
  | 'measure'
  | 'light-time'
  | 'compare'
  | 'orbit'
  | 'trajectory'
  | 'gravity'
  | 'magnetic'
  | 'sunlight'
  | 'habitable-zone'
  | 'structure'
  | 'view-from'
  | 'visualize'
  | 'cinematic'
  | 'guided-tour'
  | 'scientific-data'
  | 'orbit-view'
  | 'surface-view'

export type ContextActionDefinition = {
  id: ContextActionId
  label: string
  tool?: SceneToolName
  supportedTypes: SceneObjectType[]
  multiStep?: 'measure' | 'light-time' | 'compare'
}

export type ContextMenuState = {
  open: boolean
  x: number
  y: number
  objectId: string | null
  objectType: SceneObjectType | null
}
