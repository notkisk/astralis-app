import * as THREE from 'three'
import { STELLAR_MAP_UNITS_PER_OCTAVE, stellarMapRadiusForLightYears } from '../systems/stellarLod.js'
import { stellarColorFromTemperature } from '../systems/stellarAppearance.js'

const spectralTemperature = { O: 35_000, B: 18_000, A: 8_500, F: 6_800, G: 5_700, K: 4_500, M: 3_200 }
const spectral = Object.fromEntries(Object.entries(spectralTemperature).map(([type, temperature]) => [type, stellarColorFromTemperature(temperature)]))

const rendererPresetFor = (name, spectralClass, starType) => {
  if (name === 'R136a1') return 'wolf-rayet'
  if (['Eta Carinae', 'Pistol Star'].includes(name)) return 'hypergiant'
  if (starType === 'main-sequence') return ['A', 'B', 'O'].includes(spectralClass[0]) ? 'blue-main-sequence' : 'yellow-main-sequence'
  return starType
}

const normalizeCompanion = (companion) => ({
  id: companion.id ?? companion.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name: companion.name,
  color: companion.temperatureKelvin
    ? stellarColorFromTemperature(companion.temperatureKelvin)
    : companion.color ?? spectral[companion.spectralClass?.[0]] ?? '#f3f6ff',
  spectralClass: companion.spectralClass ?? 'unknown',
  starType: companion.starType ?? 'companion-star',
  temperatureKelvin: companion.temperatureKelvin ?? null,
  radiusSolar: companion.radiusSolar ?? companion.radius ?? null,
  massSolar: companion.massSolar ?? null,
  luminositySolar: companion.luminositySolar ?? null,
  radius: companion.radius ?? companion.radiusSolar ?? 0.28,
  orbit: companion.orbit ?? 3.2,
  period: companion.period ?? null,
  type: companion.type ?? companion.starType?.replace(/-/g, ' ') ?? 'Companion star',
})

const record = (name, ra, dec, distance, spectralClass, starType, details = {}) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name,
  rightAscensionDeg: ra,
  declinationDeg: dec,
  distanceLightYears: distance,
  spectralClass,
  starType,
  color: stellarColorFromTemperature(details.temperatureKelvin ?? 5800),
  temperatureKelvin: details.temperatureKelvin ?? 5800,
  radiusSolar: details.radiusSolar ?? 1,
  massSolar: details.massSolar ?? 1,
  luminositySolar: details.luminositySolar ?? 1,
  apparentMagnitude: details.apparentMagnitude ?? 2,
  absoluteMagnitude: details.absoluteMagnitude ?? 4.8,
  ageBillionsYears: details.ageBillionsYears ?? 4,
  constellation: details.constellation ?? 'Local sky',
  systemType: details.systemType ?? 'single',
  knownPlanetCount: details.knownPlanetCount ?? 0,
  lifecycleStage: details.lifecycleStage ?? 'main sequence',
  expectedFate: details.expectedFate ?? 'white dwarf',
  surfaceActivity: details.surfaceActivity ?? 0.35,
  summary: details.summary ?? `${name} is a curated stellar target in this compressed navigation map.`,
  facts: details.facts ?? [],
  suggestions: details.suggestions ?? ['Why is this star this color?', 'How large is it compared with the Sun?', 'What will happen when it dies?', 'Explain this star like I am 10.'],
  companions: (details.companions ?? []).map(normalizeCompanion),
  planets: details.planets ?? [],
  rendererPreset: details.rendererPreset ?? rendererPresetFor(name, spectralClass, starType),
  shaderPreset: details.rendererPreset ?? rendererPresetFor(name, spectralClass, starType),
  visualScale: details.visualScale ?? 1,
  type: `${starType.replace(/-/g, ' ')} star`,
  radiusKm: `${details.radiusSolar ?? 1} solar radii`,
  mass: `${details.massSolar ?? 1} Suns`,
  gravity: 'Stellar surface gravity',
  avgTemp: `${details.temperatureKelvin ?? 5800} K`,
  moonCount: 0,
  orbitalPeriod: details.systemType && details.systemType !== 'single' ? `${details.systemType} stellar system` : 'Galactic stellar orbit',
  displayRadius: Math.max(1.2, Math.min(3.2, 1.4 + Math.log2((details.radiusSolar ?? 1) + 1) * 0.36)) * (details.visualScale ?? 1),
  emissive: stellarColorFromTemperature(details.temperatureKelvin ?? 5800),
  isStar: true,
  catalogKind: 'star',
})

export const featuredStars = [
  record('Sun', 0, 0, 0, 'G2V', 'main-sequence', { temperatureKelvin: 5772, radiusSolar: 1, massSolar: 1, luminositySolar: 1, apparentMagnitude: -26.74, constellation: 'Solar System', knownPlanetCount: 8, surfaceActivity: 0.48, summary: 'Our local G-type main-sequence star and the calibration point for stellar physics.', facts: ['The Sun holds 99.86% of the solar systems mass.', 'Its light reaches Earth in about 8 minutes.'], planets: [{ name: 'Earth', type: 'Rocky world', period: '365 days' }] }),
  record('Sirius', 101.29, -16.72, 8.6, 'A1V', 'main-sequence', { temperatureKelvin: 9940, radiusSolar: 1.71, massSolar: 2.06, luminositySolar: 25.4, apparentMagnitude: -1.46, constellation: 'Canis Major', systemType: 'binary', surfaceActivity: 0.24, summary: 'The brightest star in Earths night sky, paired with a compact white-dwarf companion.', facts: ['Sirius B was the first white dwarf discovered.', 'The pair orbit every 50 years.'], companions: [{ name: 'Sirius B', color: '#e8f2ff', spectralClass: 'DA2', starType: 'white-dwarf', temperatureKelvin: 25200, radiusSolar: 0.0084, massSolar: 1.02, luminositySolar: 0.026, radius: 0.22, orbit: 3.4, period: 49.6, type: 'White dwarf' }] }),
  record('Alpha Centauri A', 219.9, -60.83, 4.37, 'G2V', 'main-sequence', { temperatureKelvin: 5790, radiusSolar: 1.22, massSolar: 1.1, luminositySolar: 1.52, apparentMagnitude: -0.01, constellation: 'Centaurus', systemType: 'triple', knownPlanetCount: 1, surfaceActivity: 0.38, summary: 'The Sun-like primary in the nearest stellar system.', companions: [{ name: 'Alpha Centauri B', color: '#ffbd65', radius: 0.83, orbit: 3.6, period: 79.9, type: 'K-type main sequence' }] }),
  record('Alpha Centauri B', 219.9, -60.83, 4.37, 'K1V', 'main-sequence', { temperatureKelvin: 5260, radiusSolar: 0.86, massSolar: 0.91, luminositySolar: 0.5, apparentMagnitude: 1.33, constellation: 'Centaurus', systemType: 'triple', knownPlanetCount: 1, surfaceActivity: 0.42, summary: 'The warm orange companion star in the Alpha Centauri system.' }),
  record('Proxima Centauri', 217.43, -62.68, 4.24, 'M5.5V', 'red-dwarf', { temperatureKelvin: 3042, radiusSolar: 0.15, massSolar: 0.12, luminositySolar: 0.0017, apparentMagnitude: 11.13, constellation: 'Centaurus', knownPlanetCount: 3, surfaceActivity: 0.88, summary: 'The closest known star to the Sun, a magnetically active red dwarf.', planets: [{ name: 'Proxima b', type: 'Rocky candidate', period: '11.2 days' }, { name: 'Proxima d', type: 'Sub-Earth', period: '5.1 days' }] }),
  record('Betelgeuse', 88.79, 7.41, 642, 'M1', 'red-supergiant', { temperatureKelvin: 3500, radiusSolar: 764, massSolar: 16.5, luminositySolar: 126000, apparentMagnitude: 0.42, constellation: 'Orion', lifecycleStage: 'red supergiant', expectedFate: 'core-collapse supernova', surfaceActivity: 0.78, visualScale: 2.2, summary: 'A pulsating red supergiant with enormous convective cells and an uncertain final timetable.', facts: ['If placed at the Sun, its surface could extend beyond Mars orbit.', 'Its dimming episode in 2019 was linked to dust and surface change.'] }),
  record('Rigel', 78.63, -8.2, 860, 'B8Ia', 'blue-supergiant', { temperatureKelvin: 12100, radiusSolar: 79, massSolar: 21, luminositySolar: 120000, apparentMagnitude: 0.13, constellation: 'Orion', systemType: 'multiple', lifecycleStage: 'blue supergiant', expectedFate: 'core-collapse supernova', surfaceActivity: 0.62, visualScale: 1.9, summary: 'A very luminous blue supergiant illuminating the lower edge of Orion.' }),
  record('Vega', 279.23, 38.78, 25.0, 'A0V', 'main-sequence', { temperatureKelvin: 9600, radiusSolar: 2.36, massSolar: 2.14, luminositySolar: 40.1, apparentMagnitude: 0.03, constellation: 'Lyra', surfaceActivity: 0.2, summary: 'A rapidly rotating blue-white star used historically as a brightness reference.' }),
  record('Arcturus', 213.92, 19.18, 36.7, 'K1.5III', 'red-giant', { temperatureKelvin: 4286, radiusSolar: 25.4, massSolar: 1.08, luminositySolar: 170, apparentMagnitude: -0.05, constellation: 'Bootes', lifecycleStage: 'red giant', surfaceActivity: 0.28, visualScale: 1.55, summary: 'A nearby orange giant nearing the later chapters of stellar evolution.' }),
  record('Canopus', 95.99, -52.7, 310, 'A9II', 'blue-giant', { temperatureKelvin: 7350, radiusSolar: 71, massSolar: 8, luminositySolar: 10700, apparentMagnitude: -0.74, constellation: 'Carina', lifecycleStage: 'bright giant', surfaceActivity: 0.34, visualScale: 1.7, summary: 'A bright southern giant and one of the most luminous nearby stars.' }),
  record('Capella', 79.17, 45.99, 42.9, 'G8III', 'red-giant', { temperatureKelvin: 4900, radiusSolar: 12, massSolar: 2.6, luminositySolar: 79, apparentMagnitude: 0.08, constellation: 'Auriga', systemType: 'multiple', lifecycleStage: 'giant binary', surfaceActivity: 0.35, summary: 'A bright multiple system whose visible pair are evolved yellow giants.', companions: [{ name: 'Capella Ab', color: '#ffd66c', radius: 0.9, orbit: 2.8, period: 0.28, type: 'Giant companion' }] }),
  record('Aldebaran', 68.98, 16.51, 65.1, 'K5III', 'red-giant', { temperatureKelvin: 3910, radiusSolar: 44, massSolar: 1.16, luminositySolar: 518, apparentMagnitude: 0.86, constellation: 'Taurus', lifecycleStage: 'red giant', visualScale: 1.35, summary: 'The orange eye of Taurus, seen in front of the Hyades cluster.' }),
  record('Antares', 247.35, -26.43, 550, 'M1.5Iab', 'red-supergiant', { temperatureKelvin: 3660, radiusSolar: 680, massSolar: 12, luminositySolar: 75000, apparentMagnitude: 1.09, constellation: 'Scorpius', systemType: 'binary', lifecycleStage: 'red supergiant', expectedFate: 'core-collapse supernova', visualScale: 2.05, summary: 'A deep orange-red supergiant with a hot blue companion.' }),
  record('Polaris', 37.95, 89.26, 433, 'F7Ib', 'variable', { temperatureKelvin: 6015, radiusSolar: 46, massSolar: 5.4, luminositySolar: 2200, apparentMagnitude: 1.98, constellation: 'Ursa Minor', systemType: 'multiple', lifecycleStage: 'Cepheid supergiant', surfaceActivity: 0.5, summary: 'The current North Star and a gently pulsating Cepheid variable.' }),
  record('Altair', 297.7, 8.87, 16.7, 'A7V', 'main-sequence', { temperatureKelvin: 7550, radiusSolar: 1.79, massSolar: 1.86, luminositySolar: 10.6, apparentMagnitude: 0.77, constellation: 'Aquila', surfaceActivity: 0.3, summary: 'A rapidly rotating star flattened by its fast spin.' }),
  record('Procyon', 114.83, 5.22, 11.46, 'F5IV-V', 'main-sequence', { temperatureKelvin: 6530, radiusSolar: 2.05, massSolar: 1.5, luminositySolar: 6.9, apparentMagnitude: 0.34, constellation: 'Canis Minor', systemType: 'binary', surfaceActivity: 0.3, summary: 'A nearby yellow-white star with a white dwarf companion.', companions: [{ name: 'Procyon B', color: '#d8e7ff', radius: 0.24, orbit: 3.1, period: 40.8, type: 'White dwarf' }] }),
  record('Spica', 201.3, -11.16, 250, 'B1III-IV', 'blue-giant', { temperatureKelvin: 25400, radiusSolar: 7.5, massSolar: 11.4, luminositySolar: 20500, apparentMagnitude: 0.97, constellation: 'Virgo', systemType: 'binary', lifecycleStage: 'blue giant binary', surfaceActivity: 0.64, summary: 'A hot close binary whose components orbit in just four days.' }),
  record('Fomalhaut', 344.41, -29.62, 25.1, 'A3V', 'main-sequence', { temperatureKelvin: 8590, radiusSolar: 1.84, massSolar: 1.92, luminositySolar: 16.6, apparentMagnitude: 1.16, constellation: 'Piscis Austrinus', knownPlanetCount: 1, surfaceActivity: 0.22, summary: 'A bright nearby star with a famous debris disk.' }),
  record('Deneb', 310.36, 45.28, 2615, 'A2Ia', 'blue-supergiant', { temperatureKelvin: 8525, radiusSolar: 203, massSolar: 19, luminositySolar: 196000, apparentMagnitude: 1.25, constellation: 'Cygnus', lifecycleStage: 'blue supergiant', expectedFate: 'core-collapse supernova', visualScale: 2, summary: 'An extremely luminous blue supergiant at the heart of the Summer Triangle.' }),
  record('TRAPPIST-1', 346.62, -5.04, 40.7, 'M8V', 'red-dwarf', { temperatureKelvin: 2559, radiusSolar: 0.12, massSolar: 0.09, luminositySolar: 0.00052, apparentMagnitude: 18.8, constellation: 'Aquarius', knownPlanetCount: 7, surfaceActivity: 0.74, summary: 'An ultracool dwarf with seven known terrestrial-size planets.', planets: [{ name: 'TRAPPIST-1 e', type: 'Rocky planet', period: '6.1 days' }, { name: 'TRAPPIST-1 f', type: 'Rocky planet', period: '9.2 days' }] }),
  record('Stephenson 2-18', 274.68, -28.14, 19000, 'M6', 'red-supergiant', { temperatureKelvin: 3200, radiusSolar: 2150, massSolar: 30, luminositySolar: 440000, ageBillionsYears: 0.02, constellation: 'Scutum', lifecycleStage: 'red supergiant', expectedFate: 'core-collapse supernova', surfaceActivity: 0.84, visualScale: 2.35, summary: 'An extremely large red supergiant candidate whose exact dimensions remain uncertain because of its distance and dusty environment.', facts: ['Its quoted radius is model-dependent and should be treated as an estimate.', 'If its size estimate holds, it ranks among the largest known stars.'], suggestions: ['How can astronomers estimate a star this far away?', 'How large could Stephenson 2-18 be?', 'Why are red supergiants so large?', 'What happens when it dies?'] }),
  record('Earendel', 151.68, 2.05, 12900000000, 'B', 'blue-giant', { temperatureKelvin: 15000, radiusSolar: 10, massSolar: 50, luminositySolar: 1000000, ageBillionsYears: 0.003, constellation: 'Cetus', lifecycleStage: 'massive main sequence', expectedFate: 'core-collapse supernova', surfaceActivity: 0.6, visualScale: 1.75, summary: 'A highly magnified individual star observed through gravitational lensing in a very distant galaxy.', facts: ['Its apparent visibility depends on a foreground galaxy cluster acting as a cosmic lens.', 'Its distance is represented here as a cosmological observation scale, not a literal local-map distance.'], suggestions: ['How can a single star be seen so far away?', 'What is gravitational lensing?', 'Why does Earendel look blue?', 'How old was the universe when its light began traveling?'] }),
  record('UY Scuti', 277.45, -12.03, 9500, 'M4', 'red-supergiant', { temperatureKelvin: 3365, radiusSolar: 1708, massSolar: 10, luminositySolar: 340000, ageBillionsYears: 0.01, constellation: 'Scutum', lifecycleStage: 'red supergiant', expectedFate: 'core-collapse supernova', surfaceActivity: 0.8, visualScale: 2.25, summary: 'A vast pulsating red supergiant often listed among the largest known stars.', facts: ['Its outer atmosphere is extended and difficult to define precisely.', 'A visual comparison to the Solar System is intentionally approximate.'] }),
  record('VY Canis Majoris', 110.74, -25.77, 3840, 'M5', 'red-supergiant', { temperatureKelvin: 3490, radiusSolar: 1420, massSolar: 17, luminositySolar: 270000, ageBillionsYears: 0.008, constellation: 'Canis Major', lifecycleStage: 'red hypergiant', expectedFate: 'core-collapse supernova', surfaceActivity: 0.9, visualScale: 2.25, summary: 'A dusty, unstable red hypergiant with a complex outflowing envelope.', facts: ['It is shedding material through powerful stellar winds.', 'Its irregular atmosphere makes its radius uncertain.'] }),
  record('R136a1', 84.68, -69.1, 163000, 'WN5h', 'blue-supergiant', { temperatureKelvin: 46000, radiusSolar: 35, massSolar: 196, luminositySolar: 8700000, ageBillionsYears: 0.001, constellation: 'Dorado', lifecycleStage: 'very massive main sequence', expectedFate: 'black hole or supernova remnant', surfaceActivity: 0.72, visualScale: 1.8, summary: 'One of the most massive known stars, located in the R136 cluster of the Large Magellanic Cloud.', facts: ['It produces an intense ultraviolet radiation field.', 'Its mass is inferred from detailed stellar atmosphere modeling.'], suggestions: ['How can a star be this massive?', 'Why is R136a1 so hot?', 'Could it become a black hole?', 'What is a Wolf-Rayet spectrum?'] }),
  record('Eta Carinae', 161.27, -59.68, 7500, 'B', 'variable', { temperatureKelvin: 35000, radiusSolar: 100, massSolar: 100, luminositySolar: 5000000, ageBillionsYears: 0.003, constellation: 'Carina', systemType: 'binary', lifecycleStage: 'luminous blue variable', expectedFate: 'supernova or collapse', surfaceActivity: 0.95, visualScale: 1.95, summary: 'A violently variable massive binary system surrounded by the Homunculus Nebula.', facts: ['Its nineteenth-century Great Eruption briefly made it one of the brightest stars in the sky.', 'The compressed binary spacing is educational, not literal.'] }),
  record('Pistol Star', 266.54, -28.83, 25000, 'B2Ia+', 'blue-supergiant', { temperatureKelvin: 12000, radiusSolar: 300, massSolar: 100, luminositySolar: 3300000, ageBillionsYears: 0.004, constellation: 'Sagittarius', lifecycleStage: 'blue hypergiant', expectedFate: 'core-collapse supernova', surfaceActivity: 0.78, visualScale: 1.9, summary: 'A highly luminous blue hypergiant near the Galactic Center, hidden behind heavy dust.', facts: ['It is named for the shape of its surrounding ionized nebula.', 'Its true luminosity is corrected for intense interstellar extinction.'] }),
  record('Wolf 359', 247.04, 7.01, 7.86, 'M6V', 'red-dwarf', { temperatureKelvin: 2800, radiusSolar: 0.14, massSolar: 0.09, luminositySolar: 0.0011, ageBillionsYears: 1, constellation: 'Leo', surfaceActivity: 0.82, summary: 'A faint but nearby red dwarf, invisible to the unaided eye despite its proximity.', facts: ['It is among the closest stellar systems to the Sun.', 'Its low luminosity makes its habitable zone extremely close in.'] }),
  record("Barnard's Star", 269.45, 4.69, 5.96, 'M4V', 'red-dwarf', { temperatureKelvin: 3195, radiusSolar: 0.19, massSolar: 0.16, luminositySolar: 0.0035, ageBillionsYears: 10, constellation: 'Ophiuchus', knownPlanetCount: 1, surfaceActivity: 0.52, summary: 'A nearby ancient red dwarf famous for having the largest proper motion of any known star.', facts: ['Its rapid apparent motion across the sky reflects its nearby passage through the solar neighborhood.', 'It is much older and dimmer than the Sun.'] }),
]

export const STELLAR_MAP_DISTANCE_SCALE = STELLAR_MAP_UNITS_PER_OCTAVE

export function starPosition(star, distanceScale = STELLAR_MAP_DISTANCE_SCALE) {
  const ra = THREE.MathUtils.degToRad(star.rightAscensionDeg)
  const dec = THREE.MathUtils.degToRad(star.declinationDeg)
  const visualDistance = distanceScale === STELLAR_MAP_DISTANCE_SCALE
    ? stellarMapRadiusForLightYears(star.distanceLightYears)
    : Math.log2(star.distanceLightYears + 1) * distanceScale
  return [visualDistance * Math.cos(dec) * Math.cos(ra), visualDistance * Math.sin(dec), visualDistance * Math.cos(dec) * Math.sin(ra)]
}

const seeded = (value) => {
  const x = Math.sin(value * 999.91) * 43758.5453
  return x - Math.floor(x)
}

export const navigationStars = Array.from({ length: 300 }, (_, index) => {
  const spectralClass = ['M', 'K', 'G', 'F', 'A', 'B'][Math.floor(seeded(index + 9) * 6)]
  const temperatureKelvin = spectralTemperature[spectralClass] * (0.88 + seeded(index + 13) * 0.24)
  const distanceLightYears = 8 + seeded(index + 17) * 3200
  const ra = seeded(index + 29) * 360
  const dec = Math.asin(seeded(index + 41) * 2 - 1) * (180 / Math.PI)
  const point = starPosition({ rightAscensionDeg: ra, declinationDeg: dec, distanceLightYears })
  return { id: `catalog-${index}`, position: point, color: stellarColorFromTemperature(temperatureKelvin), size: 0.045 + seeded(index + 53) * 0.095, spectralClass: `${spectralClass}${Math.floor(seeded(index + 71) * 8)}`, temperatureKelvin, distanceLightYears }
})

export const starByName = Object.fromEntries(featuredStars.map((star) => [star.name, star]))
export const starById = Object.fromEntries(featuredStars.map((star) => [star.id, star]))

export function resolveStar(identifier) {
  if (!identifier) return null
  if (typeof identifier === 'object') {
    return starById[identifier.id] ?? starByName[identifier.name] ?? null
  }
  return starByName[identifier] ?? starById[identifier] ?? null
}

export function validateStarDefinition(star) {
  if (!star || star.catalogKind !== 'star' || !star.id || !star.name) return false
  if (!Number.isFinite(star.radiusSolar) || star.radiusSolar <= 0) return false
  if (!Number.isFinite(star.temperatureKelvin) || star.temperatureKelvin <= 0) return false
  if (!Number.isFinite(star.luminositySolar) || star.luminositySolar < 0) return false
  if (!star.spectralClass || !star.rendererPreset || !star.shaderPreset || !star.color) return false
  return true
}
export const spectralLegend = Object.entries(spectral).map(([id, color]) => ({ id, color }))
