import { planets } from './solarSystem.js'

const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

export const SKY_FROM_PLANET_NAMES = Object.freeze(['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon'])

export function isSkyFromPlanetObject(object) {
  return Boolean(object && SKY_FROM_PLANET_NAMES.includes(object.name))
}

const starBody = (name, color, apparentDiameterDeg, azimuthDeg, altitudeDeg, extra = {}) => ({
  id: slug(name), name, kind: 'star', color, apparentDiameterDeg, azimuthDeg, altitudeDeg, ...extra,
})

const worldBody = (name, color, apparentDiameterDeg, azimuthDeg, altitudeDeg, extra = {}) => ({
  id: slug(name), name, kind: 'world', color, apparentDiameterDeg, azimuthDeg, altitudeDeg, ...extra,
})

export const SKY_OBSERVER_PRESETS = Object.freeze([
  {
    id: 'earth-surface', sourceIds: ['Earth'], name: 'Earth', eyebrow: 'Home Sky', systemLabel: 'Solar System', hostStarId: 'sun',
    directionModel: 'earth-topocentric', latitudeDeg: 51.4779, longitudeDeg: 0,
    atmosphere: 'earth', surfaceColor: '#3f4931', horizonColor: '#79a9c7', zenithColor: '#183e69', nightColor: '#01040a', milkyWayTiltDeg: 57,
    defaultTime: 21.5, latitudeLabel: 'Default site: Greenwich · 51.48° N', homeLabel: 'Earth', homeDirection: { azimuthDeg: 0, altitudeDeg: -90 },
    summary: 'A date-aware sky from the Greenwich reference site. Catalog stars use J2000 coordinates, while the Sun, Moon, and planets use a low-order date-aware ephemeris and local horizon transform.',
    fact: 'The Milky Way is strongest at night and fades naturally in daylight and atmospheric haze.',
    disclosure: 'Directions use a low-order topocentric astronomy model suitable for education, not observatory pointing or navigation.',
    bodies: [
      starBody('Sun', '#fff2bd', 0.533, 180, 24, { altitudeAmplitudeDeg: 58 }),
      worldBody('Moon', '#d6d2c7', 0.52, 118, 28, { orbitSpeed: 0.93, periodDays: 27.3217, phaseOffsetDeg: 31 }),
      worldBody('Mercury', '#c8b49d', 0.025, 196, 9, { orbitSpeed: 1.04, periodDays: 115.88, phaseOffsetDeg: 84 }),
      worldBody('Venus', '#fff0c2', 0.04, 224, 14, { orbitSpeed: 0.98, periodDays: 583.92, phaseOffsetDeg: 143 }),
      worldBody('Mars', '#ef7657', 0.02, 154, 18, { orbitSpeed: 0.91, periodDays: 779.94, phaseOffsetDeg: 225 }),
      worldBody('Jupiter', '#f1d7aa', 0.035, 93, 21, { orbitSpeed: 0.83, periodDays: 398.88, phaseOffsetDeg: 290 }),
      worldBody('Saturn', '#e6cf94', 0.018, 58, 16, { orbitSpeed: 0.79, periodDays: 378.09, phaseOffsetDeg: 17, rings: true }),
      worldBody('Uranus', '#8fd4de', 0.01, 42, 12),
      worldBody('Neptune', '#5f86ff', 0.008, 36, 10),
    ],
  },
  {
    id: 'mars-surface', sourceIds: ['Mars'], name: 'Mars', eyebrow: 'Rust Desert', systemLabel: 'Solar System', hostStarId: 'sun',
    atmosphere: 'mars', surfaceColor: '#7b2e1e', horizonColor: '#c86d3d', zenithColor: '#3a1a1b', nightColor: '#03050a', milkyWayTiltDeg: 61,
    defaultTime: 17.4, latitudeLabel: 'Jezero-like mid-latitude site', homeLabel: 'Earth', homeDirection: { azimuthDeg: 74, altitudeDeg: 24 },
    summary: 'A thin, dusty carbon-dioxide atmosphere turns the horizon amber while the Sun appears only about two-thirds its Earth-sky diameter.',
    fact: 'Phobos crosses the Martian sky quickly and can produce brief, partial solar eclipses.',
    disclosure: 'Atmospheric color and moon spacing are physically motivated educational approximations.',
    bodies: [starBody('Sun', '#ffd69a', 0.35, 258, 8, { altitudeAmplitudeDeg: 48 }), worldBody('Phobos', '#a69786', 0.2, 118, 48, { orbitSpeed: 2.8 }), worldBody('Deimos', '#c2b49b', 0.06, 212, 31, { orbitSpeed: 1.15 })],
  },
  {
    id: 'moon-surface', sourceIds: ['Moon'], name: 'Moon', eyebrow: 'Airless Horizon', systemLabel: 'Earth-Moon System', hostStarId: 'sun',
    directionModel: 'lunar-topocentric',
    atmosphere: 'airless', surfaceColor: '#6d6f73', horizonColor: '#090b10', zenithColor: '#020307', nightColor: '#010205', milkyWayTiltDeg: 28,
    defaultTime: 9.8, latitudeLabel: 'Near-side equatorial site', homeLabel: 'Earth', homeDirection: { azimuthDeg: 112, altitudeDeg: 38 },
    summary: 'With no atmosphere to scatter sunlight, the sky remains black even while the ground and nearby Earth are brilliantly illuminated.',
    fact: 'Earth appears roughly 3.7 times wider than the Moon appears from Earth.', disclosure: 'The near-side reference site uses a lunar topocentric frame; surface relief and angular diameters are illustrative.',
    bodies: [
      starBody('Sun', '#fff0b7', 0.53, 244, 18), worldBody('Earth', '#5ba6ff', 1.9, 0, 86, { clouds: true }),
      worldBody('Mercury', '#c8b49d', 0.02, 190, 8), worldBody('Venus', '#fff0c2', 0.035, 220, 12), worldBody('Mars', '#ef7657', 0.018, 150, 15),
      worldBody('Jupiter', '#f1d7aa', 0.03, 90, 18), worldBody('Saturn', '#e6cf94', 0.016, 55, 14, { rings: true }),
    ],
  },
  {
    id: 'europa-surface', sourceIds: ['Europa'], name: 'Europa', eyebrow: 'Jovian Overlook', systemLabel: 'Jupiter System', hostStarId: 'sun',
    atmosphere: 'airless', surfaceColor: '#b8aa8e', horizonColor: '#080b12', zenithColor: '#02040a', nightColor: '#010207', milkyWayTiltDeg: 43,
    defaultTime: 11.6, latitudeLabel: 'Leading-hemisphere ice plain', homeLabel: 'Earth', homeDirection: { azimuthDeg: 298, altitudeDeg: 19 },
    summary: 'Jupiter spans roughly twelve degrees from Europa—about twenty-four times the apparent diameter of our Moon—while the distant Sun looks much smaller.',
    fact: 'Europa is tidally locked, so Jupiter hangs in nearly the same region of its sky.', disclosure: 'Jupiter uses mean orbital distance and a compressed lighting model; radiation is not visualized.',
    bodies: [starBody('Sun', '#fff1c8', 0.1, 231, 24, { altitudeAmplitudeDeg: 42 }), worldBody('Jupiter', '#d7a26f', 11.8, 0, 28, { bands: true, locked: true }), worldBody('Io', '#f3ce76', 0.34, 146, 12, { orbitSpeed: 1.8 }), worldBody('Ganymede', '#a99079', 0.52, 22, 17, { orbitSpeed: 0.72 })],
  },
  {
    id: 'titan-surface', sourceIds: ['Titan'], name: 'Titan', eyebrow: 'Methane Twilight', systemLabel: 'Saturn System', hostStarId: 'sun',
    atmosphere: 'titan', surfaceColor: '#5c351b', horizonColor: '#d18a34', zenithColor: '#8d4d18', nightColor: '#100704', milkyWayTiltDeg: 75,
    defaultTime: 18, latitudeLabel: 'Equatorial dune field', homeLabel: 'Earth', homeDirection: { azimuthDeg: 306, altitudeDeg: 17 },
    summary: 'Titan’s thick nitrogen-methane haze turns daylight into a muted amber glow and often hides all but the brightest celestial objects.',
    fact: 'Saturn’s rings are dramatic from orbit but can be strongly muted through Titan’s haze.', disclosure: 'Haze opacity is adjustable so the obscured and clear-sky views can be compared.',
    bodies: [starBody('Sun', '#ffe4aa', 0.056, 267, 5, { altitudeAmplitudeDeg: 38 }), worldBody('Saturn', '#e1c58c', 5.3, 0, 28, { rings: true, locked: true }), worldBody('Rhea', '#c9c5b9', 0.08, 166, 17, { orbitSpeed: 1.2 })],
  },
  {
    id: 'trappist-1e-surface', sourceIds: ['trappist-1', 'TRAPPIST-1'], name: 'TRAPPIST-1e', eyebrow: 'Ultracool Red Sky', systemLabel: 'TRAPPIST-1 System', hostStarId: 'trappist-1',
    atmosphere: 'temperate', surfaceColor: '#30261f', horizonColor: '#9f533a', zenithColor: '#351725', nightColor: '#040208', milkyWayTiltDeg: 14,
    defaultTime: 18.3, latitudeLabel: 'Terminator-region concept', homeLabel: 'The Sun',
    summary: 'The ultracool red dwarf appears several times wider than our Sun, and tightly packed neighboring planets can become naked-eye disks.',
    fact: 'TRAPPIST-1e is likely tidally locked; a habitable climate, atmosphere, and surface remain unconfirmed.', disclosure: 'Surface and atmosphere are a concept visualization; planet angular sizes vary strongly with orbital configuration.',
    bodies: [starBody('TRAPPIST-1', '#ff5d3b', 2.15, 0, 12, { locked: true }), worldBody('TRAPPIST-1f', '#b98963', 1.25, 24, 34, { orbitSpeed: 0.62 }), worldBody('TRAPPIST-1d', '#d6b796', 0.82, 181, 22, { orbitSpeed: 1.35 }), worldBody('TRAPPIST-1g', '#7f9aa6', 0.48, 327, 16, { orbitSpeed: 0.38 })],
  },
  {
    id: 'proxima-b-surface', sourceIds: ['proxima-centauri', 'Proxima Centauri'], name: 'Proxima b', eyebrow: 'Nearest Alien Sunset', systemLabel: 'Proxima Centauri System', hostStarId: 'proxima-centauri',
    atmosphere: 'temperate', surfaceColor: '#332724', horizonColor: '#ab503f', zenithColor: '#24152d', nightColor: '#030207', milkyWayTiltDeg: 47,
    defaultTime: 18.1, latitudeLabel: 'Terminator-region concept', homeLabel: 'The Sun',
    summary: 'Proxima Centauri looms larger and redder than our Sun. From here, the Sun is only a bright point among the stars of northern Centaurus.',
    fact: 'Proxima b receives intense stellar activity; its atmosphere and surface conditions are unknown.', disclosure: 'The landscape is conceptual. Stellar directions are reprojected from the catalog using the Proxima-system vantage point.',
    bodies: [starBody('Proxima Centauri', '#ff5e42', 1.55, 0, 10, { locked: true }), worldBody('Proxima d', '#918071', 0.32, 24, 29, { orbitSpeed: 1.5 })],
  },
  {
    id: 'alpha-centauri-world', sourceIds: ['alpha-centauri-a', 'alpha-centauri-b', 'Alpha Centauri A', 'Alpha Centauri B'], name: 'Alpha Centauri World', eyebrow: 'Binary Sunset', systemLabel: 'Alpha Centauri System', hostStarId: 'alpha-centauri-a',
    atmosphere: 'temperate', surfaceColor: '#27322e', horizonColor: '#b8784e', zenithColor: '#29435b', nightColor: '#03050a', milkyWayTiltDeg: 39,
    defaultTime: 17.7, latitudeLabel: 'Hypothetical rocky-world surface', homeLabel: 'The Sun',
    summary: 'A Sun-like primary shares the sky with a warm orange companion, creating the system’s defining double-star perspective.',
    fact: 'No confirmed Earth-like planet around Alpha Centauri A is represented here; this is a physically framed observer concept.', disclosure: 'Companion separation changes throughout the 79.9-year binary orbit and is compressed for a dramatic educational preset.',
    bodies: [starBody('Alpha Centauri A', '#ffe8ad', 0.72, 252, 11, { altitudeAmplitudeDeg: 44 }), starBody('Alpha Centauri B', '#ffad52', 0.38, 289, 18, { orbitSpeed: 0.16 }), worldBody('Proxima Centauri', '#ff6347', 0.04, 78, 31, { orbitSpeed: 0.04 })],
  },
  {
    id: 'sirius-world', sourceIds: ['sirius', 'Sirius'], name: 'Sirius World', eyebrow: 'Blue-White Binary', systemLabel: 'Sirius System', hostStarId: 'sirius',
    atmosphere: 'temperate', surfaceColor: '#202733', horizonColor: '#879fd1', zenithColor: '#172b52', nightColor: '#02040a', milkyWayTiltDeg: 69,
    defaultTime: 17.2, latitudeLabel: 'Hypothetical orbital-world surface', homeLabel: 'The Sun',
    summary: 'A brilliant blue-white primary dominates the sky while tiny Sirius B contributes an intensely hot companion point.',
    fact: 'No confirmed planet is known in this preset; it is included to demonstrate a binary-star sky.', disclosure: 'This is explicitly a hypothetical world. Binary separation and planet conditions are illustrative.',
    bodies: [starBody('Sirius A', '#d8eaff', 1.18, 249, 13, { altitudeAmplitudeDeg: 48 }), starBody('Sirius B', '#f3f7ff', 0.08, 286, 23, { orbitSpeed: 0.22 })],
  },
])

export const SKY_OBSERVER_PRESET_BY_ID = Object.freeze(Object.fromEntries(SKY_OBSERVER_PRESETS.map((preset) => [preset.id, preset])))

const presetForSource = (sourceId) => SKY_OBSERVER_PRESETS.find((preset) => preset.sourceIds.some((candidate) => candidate.toLowerCase() === String(sourceId).toLowerCase()))

export function observerLocationForObject(object) {
  if (!isSkyFromPlanetObject(object)) return null
  const exact = presetForSource(object.id) ?? presetForSource(object.name)
  if (exact) return exact
  const planet = planets.find((candidate) => candidate.name === object.name)
  if (!planet) return null
  const angularSun = 0.533 / Math.max(planet.semiMajorAxisAu, 0.1)
  const profiles = {
    Mercury: { atmosphere: 'airless', surfaceKind: 'craters', surfaceColor: '#75665c', horizonColor: '#242128', zenithColor: '#020307', defaultTime: 22, latitudeLabel: 'Caloris Planitia reference site', fact: 'With virtually no atmosphere, sunlight and shadow meet across a razor-sharp, black horizon.', bodies: [] },
    Venus: { atmosphere: 'cloud-deck', surfaceKind: 'venus-clouds', surfaceColor: '#a96527', horizonColor: '#d78a36', zenithColor: '#734019', defaultTime: 13.5, latitudeLabel: 'Lower cloud-deck reference level', fact: 'A dense carbon-dioxide atmosphere and sulfuric-acid clouds turn the daylight sky yellow-orange.', bodies: [worldBody('Earth', '#6fa7dc', 0.015, 102, 18, { orbitSpeed: .15 })] },
    Jupiter: { atmosphere: 'cloud-deck', surfaceKind: 'banded-clouds', surfaceColor: '#a96a42', horizonColor: '#c68452', zenithColor: '#473042', defaultTime: 18.5, latitudeLabel: 'One-bar cloud-top reference level', fact: 'Jupiter has no solid surface; this view is anchored at its visible cloud tops beneath immense, banded weather.', bodies: [worldBody('Io', '#e7bf6f', .36, 83, 34, { orbitSpeed: 1.8 }), worldBody('Europa', '#c7b491', .27, 146, 24, { orbitSpeed: 1.15 }), worldBody('Ganymede', '#a98c74', .42, 210, 18, { orbitSpeed: .74 })] },
    Saturn: { atmosphere: 'cloud-deck', surfaceKind: 'banded-clouds', surfaceColor: '#b89663', horizonColor: '#d0ad73', zenithColor: '#4b3a3d', defaultTime: 18.8, latitudeLabel: 'One-bar cloud-top reference level', fact: 'Saturn’s pale cloud decks sit beneath the most spectacular ring system in the Solar System.', bodies: [worldBody('Titan', '#c98d46', .18, 116, 31, { orbitSpeed: .52 }), worldBody('Rhea', '#cfc7b8', .05, 226, 23, { orbitSpeed: 1.1 })] },
    Uranus: { atmosphere: 'cloud-deck', surfaceKind: 'ice-clouds', surfaceColor: '#70b8c3', horizonColor: '#78bfc9', zenithColor: '#1a4e69', defaultTime: 19.5, latitudeLabel: 'Methane cloud-top reference level', fact: 'Methane high in Uranus’s atmosphere gives its cloud tops their calm blue-green color.', bodies: [worldBody('Titania', '#b0b8b6', .05, 164, 28, { orbitSpeed: .56 })] },
    Neptune: { atmosphere: 'cloud-deck', surfaceKind: 'storm-clouds', surfaceColor: '#3169c5', horizonColor: '#326dbd', zenithColor: '#102653', defaultTime: 19.5, latitudeLabel: 'Upper cloud-top reference level', fact: 'Neptune’s blue atmosphere hosts the fastest measured winds in the Solar System.', bodies: [worldBody('Triton', '#b7b8b4', .08, 124, 26, { orbitSpeed: .48 })] },
  }
  const profile = profiles[planet.name] ?? {}
  return {
    id: `solar-${slug(planet.name)}`, sourceIds: [planet.name], name: planet.name, eyebrow: 'Planetary Night Sky', systemLabel: 'Solar System', hostStarId: 'sun',
    directionModel: 'educational-orbital',
    atmosphere: profile.atmosphere ?? 'temperate', surfaceKind: profile.surfaceKind ?? 'earth-terrain', surfaceColor: profile.surfaceColor ?? planet.color,
    horizonColor: profile.horizonColor ?? planet.color, zenithColor: profile.zenithColor ?? '#13263e', nightColor: '#02040a', milkyWayTiltDeg: planet.name === 'Mercury' ? 31 : 42,
    defaultTime: profile.defaultTime ?? 20.8, latitudeLabel: profile.latitudeLabel ?? 'Equatorial reference site', homeLabel: 'Earth', homeDirection: { azimuthDeg: 72, altitudeDeg: 21 },
    summary: `A cinematic, physically guided night-sky view from ${planet.name}, using its mean solar distance, atmosphere, and characteristic horizon.`,
    fact: profile.fact ?? `The Sun appears about ${angularSun.toFixed(2)}° wide at ${planet.name}’s mean orbital distance.`, disclosure: 'Local weather, season, terrain, and orbital phase are simplified for an immersive educational view.',
    bodies: [starBody('Sun', '#ffe0a1', angularSun, 257, 9, { altitudeAmplitudeDeg: 48 }), ...(profile.bodies ?? [])],
  }
}

export function observerLocationById(locationId) {
  const preset = SKY_OBSERVER_PRESET_BY_ID[locationId]
  if (preset) return preset
  if (locationId?.startsWith('solar-')) {
    const planet = planets.find((candidate) => `solar-${slug(candidate.name)}` === locationId)
    return observerLocationForObject(planet)
  }
  return null
}

export function observerTravelDestinations() {
  const destinations = [...SKY_OBSERVER_PRESETS, ...planets.map((planet) => observerLocationForObject(planet)).filter(Boolean)]
  return [...new Map(destinations.map((destination) => [destination.id, destination])).values()]
}

export function observerTravelDestinationForObject(object, currentLocationId = null) {
  if (!object) return null
  const identities = [object.id, String(object.id ?? '').replace(/^local-/, ''), object.name]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase())
  return observerTravelDestinations().find((destination) => destination.id !== currentLocationId
    && destination.sourceIds.some((sourceId) => identities.includes(String(sourceId).toLowerCase()))) ?? null
}
