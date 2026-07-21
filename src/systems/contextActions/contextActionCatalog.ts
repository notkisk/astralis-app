import type { ContextActionDefinition, SceneObjectType } from '../../types/contextActions'

export const contextActionCatalog: ContextActionDefinition[] = [
  { id: 'focus', label: 'Focus / Fly To', tool: 'focusObject', supportedTypes: ['star', 'planet', 'moon', 'spacecraft', 'black-hole', 'constellation', 'orbit', 'nebula', 'open-cluster', 'globular-cluster', 'galaxy'] },
  { id: 'ask-ai', label: 'Ask AI About This', supportedTypes: ['star', 'planet', 'moon', 'spacecraft', 'black-hole', 'constellation', 'nebula', 'open-cluster', 'globular-cluster', 'galaxy'] },
  { id: 'measure', label: 'Measure Distance To...', supportedTypes: ['star', 'planet', 'moon', 'spacecraft', 'black-hole'], multiStep: 'measure' },
  { id: 'light-time', label: 'Light Travel Time To...', supportedTypes: ['star', 'planet', 'moon', 'spacecraft', 'black-hole'], multiStep: 'light-time' },
  { id: 'compare', label: 'Compare Size With...', supportedTypes: ['star', 'planet', 'moon', 'black-hole'], multiStep: 'compare' },
  { id: 'trajectory', label: 'Show Trajectory', tool: 'showTrajectory', supportedTypes: ['spacecraft'] },
  { id: 'gravity', label: 'Show Gravity Field', tool: 'showGravityField', supportedTypes: ['star', 'planet', 'moon', 'black-hole'] },
  { id: 'magnetic', label: 'Show Magnetic Field', tool: 'showMagneticField', supportedTypes: ['star', 'planet', 'moon'] },
  { id: 'sunlight', label: 'Show Sunlight Rays', tool: 'drawSunlightRays', supportedTypes: ['planet', 'moon', 'spacecraft'] },
  { id: 'habitable-zone', label: 'Show Habitable Zone', tool: 'showHabitableZone', supportedTypes: ['star'] },
  { id: 'structure', label: 'Open Internal Structure', tool: 'openInternalStructure', supportedTypes: ['star', 'planet', 'moon'] },
  { id: 'guided-tour', label: 'Guided Tour', supportedTypes: ['planet'] },
  { id: 'surface-view', label: 'Sky From Here', supportedTypes: ['planet'] },
  { id: 'view-from', label: 'View From Here', tool: 'viewFromObject', supportedTypes: ['spacecraft'] },
  { id: 'visualize', label: 'Explain With Visualization', supportedTypes: ['planet'] },
  { id: 'cinematic', label: 'Create Cinematic Fly-To', tool: 'createCameraSequence', supportedTypes: ['star', 'planet', 'moon', 'spacecraft', 'black-hole', 'constellation'] },
]

export function actionsForObjectType(type: SceneObjectType): ContextActionDefinition[] {
  return contextActionCatalog.filter((action) => action.supportedTypes.includes(type))
}
