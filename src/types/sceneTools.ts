export type SceneToolName =
  | 'focusObject'
  | 'setTimeScale'
  | 'pauseSimulation'
  | 'resumeSimulation'
  | 'showOrbit'
  | 'hideOrbit'
  | 'showTrajectory'
  | 'drawVector'
  | 'drawSunlightRays'
  | 'showMeasurement'
  | 'showLightTravelTime'
  | 'compareSizes'
  | 'showGravityField'
  | 'showMagneticField'
  | 'showHabitableZone'
  | 'showEducationalOverlay'
  | 'openInternalStructure'
  | 'closeInternalStructure'
  | 'jumpToTimelineEvent'
  | 'createCameraSequence'
  | 'viewFromObject'

export type SceneToolResult = {
  success: boolean
  message: string
  kind?: 'info' | 'measurement' | 'comparison' | 'event' | 'error'
  data?: Record<string, unknown>
}

export type PendingSceneActionType = 'measure' | 'light-time' | 'compare'

export type PendingSceneAction = {
  type: PendingSceneActionType
  sourceId: string
  prompt: string
}
