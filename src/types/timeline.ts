export type TimelineEventType =
  | 'launch'
  | 'flyby'
  | 'landing'
  | 'impact'
  | 'discovery'
  | 'communication'
  | 'milestone'

export type MissionTimelineEvent = {
  id: string
  title: string
  description: string
  date: string
  type: TimelineEventType
  targetIds: string[]
  cameraPreset?: string
  relatedMissionId?: string
  reconstructed?: boolean
}

export type MissionTrajectoryPoint = {
  date: string
  position: [number, number, number]
  label?: string
}

export type EphemerisReferenceFrame = 'heliocentric' | 'barycentric' | 'planetocentric'

export type EphemerisSample = {
  date: string
  positionKm: [number, number, number]
  referenceFrame: EphemerisReferenceFrame
  centerId?: string
  source?: string
  quality?: 'ephemeris' | 'reconstructed' | 'modeled'
}

export type MissionEphemerisModel = {
  type: 'earth-orbit'
  referenceFrame: 'planetocentric'
  centerId: 'earth'
  radiusKm: number
  periodMinutes: number
  inclinationDeg: number
  ascendingNodeDeg: number
  epoch: string
  source: string
  quality: 'modeled'
}

export type MissionObject = {
  id: string
  name: string
  type: 'spacecraft'
  mission: string
  modelUrl: string
  modelRotation: [number, number, number]
  displayScale: number
  displayRadius: number
  startDate: string
  endDate?: string
  trajectory: MissionTrajectoryPoint[]
  ephemeris?: EphemerisSample[]
  ephemerisModel?: MissionEphemerisModel
  summary: string
  radiusKm: string
  mass: string
  gravity: string
  avgTemp: string
  orbitalPeriod: string
  color: string
  funFacts: string[]
  suggestions: string[]
}
