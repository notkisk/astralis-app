import { explorerStars, majorMoons, planets, sunData } from './solarSystem'
import { constellationData } from './constellations'
import { missionObjects } from './missions/missionObjects'
import { deepSkyObjects } from './deepSkyObjects.js'
import type { SceneObjectType } from '../types/contextActions'

export type SceneCatalogObject = {
  id: string
  name: string
  objectType: SceneObjectType
  type: string
  radiusKm?: string
  mass?: string
  avgTemp?: string
  parentName?: string
  summary?: string
  raw: Record<string, unknown>
}

export const blackHoleData = {
  id: 'black-hole-showcase',
  name: 'Astra Black Hole',
  type: 'Black hole visualization',
  objectType: 'black-hole' as const,
  radiusKm: 'Illustrative scale',
  mass: 'Visualization model',
  gravity: 'Extreme spacetime curvature',
  avgTemp: 'Accretion disk: millions of K',
  moonCount: 0,
  orbitalPeriod: 'Isolated observatory target',
  color: '#ffb45b',
  summary: 'A cinematic educational visualization of a black hole and its luminous accretion environment.',
  funFacts: [
    'The event horizon is a boundary beyond which light cannot escape.',
    'Most visible light comes from superheated matter outside the black hole, not the black hole itself.',
    'The experiments in this observatory use compressed, illustrative time and distance scales.',
  ],
  suggestions: [
    'Why can no light escape from the event horizon?',
    'Why does the accretion disk glow so brightly?',
    'How does this black hole bend the light behind it?',
    'What is the photon sphere shown around the black hole?',
    'How does time dilation change near the event horizon?',
    'What causes spaghettification during infall?',
    'How does a rotating black hole drag spacetime?',
    'Could a spacecraft orbit this black hole safely?',
  ],
}

export const deepSpaceBodies = [
  {
    id: 'cinder-world',
    name: 'Cinder World',
    type: 'Tidally heated planetoid',
    objectType: 'planet' as const,
    deepSpaceBody: true,
    parentName: blackHoleData.name,
    displayRadius: 0.42,
    radiusKm: '1,460',
    mass: '0.018 Earth masses',
    gravity: '1.7 m/s2',
    avgTemp: '1,180 C dayside',
    moonCount: 0,
    orbitalPeriod: '18.4 hours (illustrative)',
    color: '#d96b38',
    summary: 'A fictional educational planetoid on a stressed orbit near the accretion flow, used to illustrate tidal heating and orbital hazards.',
    funFacts: ['Tidal flexing can heat a world from within.', 'Its scene orbit is compressed and is not a stable-system prediction.'],
    suggestions: ['Why is this world so hot?', 'Could a planet orbit a black hole?', 'What would tides feel like here?', 'Why is its orbit dangerous?'],
  },
  {
    id: 'shepherd-fragment',
    name: 'Shepherd Fragment',
    type: 'Captured rocky fragment',
    objectType: 'planet' as const,
    deepSpaceBody: true,
    parentName: blackHoleData.name,
    displayRadius: 0.22,
    radiusKm: '340',
    mass: 'Reconstructed estimate',
    gravity: 'Very low',
    avgTemp: '620 C',
    moonCount: 0,
    orbitalPeriod: '7.2 hours (illustrative)',
    color: '#9e8878',
    summary: 'A captured fragment tracing the outer accretion environment and the gradual loss of orbital energy.',
    funFacts: ['Accretion disks can contain dust, gas, and disrupted material.', 'The visible inward drift is deliberately accelerated for the observatory.'],
    suggestions: ['Why is it spiraling inward?', 'What happens at the event horizon?', 'How hot is the disk?', 'Could this fragment escape?'],
  },
]

const normalizeId = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')

const catalogObjects: SceneCatalogObject[] = [
  { id: 'sun', name: 'Sun', objectType: 'star', type: sunData.type, radiusKm: sunData.radiusKm, mass: sunData.mass, avgTemp: sunData.avgTemp, raw: sunData },
  ...planets.map((body) => ({ id: body.name, name: body.name, objectType: 'planet' as const, type: body.type, radiusKm: body.radiusKm, mass: body.mass, avgTemp: body.avgTemp, raw: body })),
  ...majorMoons.map((body) => ({ id: body.name, name: body.name, objectType: 'moon' as const, type: body.type, radiusKm: body.radiusKm, mass: body.mass, avgTemp: body.avgTemp, parentName: body.parentName, raw: body })),
  ...explorerStars.filter((body) => body.id !== 'sun').map((body) => ({ id: body.id, name: body.name, objectType: 'star' as const, type: body.starType ?? body.type, radiusKm: body.radiusKm, mass: body.mass, avgTemp: body.avgTemp, summary: body.summary, raw: body })),
  ...missionObjects.map((body) => ({ id: body.id, name: body.name, objectType: 'spacecraft' as const, type: body.mission, radiusKm: body.radiusKm, mass: body.mass, avgTemp: body.avgTemp, summary: body.summary, raw: body })),
  ...constellationData.map((item) => ({ id: item.id, name: item.name, objectType: 'constellation' as const, type: 'Celestial navigation pattern', summary: item.summary, raw: item })),
  ...deepSkyObjects.map((item) => ({ id: item.id, name: item.name, objectType: item.type as SceneObjectType, type: item.typeLabel, summary: item.description, raw: item })),
  ...deepSpaceBodies.map((body) => ({ id: body.id, name: body.name, objectType: body.objectType, type: body.type, radiusKm: body.radiusKm, mass: body.mass, avgTemp: body.avgTemp, parentName: body.parentName, summary: body.summary, raw: body })),
  { id: blackHoleData.id, name: blackHoleData.name, objectType: 'black-hole', type: blackHoleData.type, radiusKm: blackHoleData.radiusKm, mass: blackHoleData.mass, avgTemp: blackHoleData.avgTemp, summary: blackHoleData.summary, raw: blackHoleData },
]

const aliases = new Map<string, SceneCatalogObject>()
for (const object of catalogObjects) {
  aliases.set(object.id, object)
  aliases.set(object.name, object)
  aliases.set(normalizeId(object.id), object)
  aliases.set(normalizeId(object.name), object)
}

export function getSceneObject(id: string | null | undefined): SceneCatalogObject | null {
  if (!id) return null
  return aliases.get(id) ?? aliases.get(normalizeId(id)) ?? null
}

export function isSceneObjectId(id: string): boolean {
  return Boolean(getSceneObject(id))
}

export function parseNumericRadius(value?: string): number | null {
  if (!value) return null
  const parsed = Number(value.replace(/,/g, '').match(/[\d.]+/)?.[0])
  return Number.isFinite(parsed) ? parsed : null
}

export const sceneObjectCatalog = catalogObjects
