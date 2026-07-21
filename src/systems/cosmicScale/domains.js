import { assertFiniteNumber, clamp, scaleToMeters } from './constants.js'

export const COSMIC_SCALE_LIMITS = Object.freeze({
  minScale: 5.5,
  maxScale: 21.5,
  minMeters: scaleToMeters(5.5),
  maxMeters: scaleToMeters(21.5),
})

const domainSpecs = [
  {
    id: 'planetary', label: 'Planetary', description: 'A selected world, its atmosphere, moons, rings, and local spacecraft.',
    minScale: 5.5, maxScale: 8.7, fullOpacityMinScale: 5.5, fullOpacityMaxScale: 8.3, focusScale: 7.3,
    coordinateUnit: 'km', visibleLayers: ['selected-body', 'atmosphere', 'moons', 'rings', 'spacecraft'], labelDensity: 1,
    maxVisibleLabels: 18, preloadScale: 8.05, renderScale: 1, objectSizeMode: 'physical',
    camera: { near: 0.01, far: 220, movementMultiplier: 0.2 }, referenceFrameId: 'planetary',
  },
  {
    id: 'inner-solar-system', label: 'Inner Solar System', description: 'The Sun, rocky planets, major moons, and Main Asteroid Belt.',
    minScale: 8.3, maxScale: 10.9, fullOpacityMinScale: 8.7, fullOpacityMaxScale: 10.5, focusScale: 9.7,
    coordinateUnit: 'au', visibleLayers: ['sun', 'inner-planets', 'major-moons', 'asteroid-belt', 'au-grid'], labelDensity: 0.88,
    maxVisibleLabels: 16, preloadScale: 10.2, renderScale: 1, objectSizeMode: 'exaggerated',
    camera: { near: 0.03, far: 320, movementMultiplier: 0.55 }, referenceFrameId: 'inner-solar-system',
  },
  {
    id: 'outer-solar-system', label: 'Outer Solar System', description: 'All planets, dwarf planets, Kuiper Belt, and deep-space missions.',
    minScale: 10.5, maxScale: 12.8, fullOpacityMinScale: 10.9, fullOpacityMaxScale: 12.4, focusScale: 11.75,
    coordinateUnit: 'au', visibleLayers: ['sun', 'planets', 'dwarf-planets', 'kuiper-belt', 'voyager-trajectories'], labelDensity: 0.72,
    maxVisibleLabels: 14, preloadScale: 12.1, renderScale: 0.86, objectSizeMode: 'exaggerated',
    camera: { near: 0.05, far: 420, movementMultiplier: 0.9 }, referenceFrameId: 'outer-solar-system',
  },
  {
    id: 'trans-neptunian', label: 'Trans-Neptunian Region', description: 'The heliosphere, scattered disk, distant dwarf planets, and Voyager missions.',
    minScale: 12.4, maxScale: 14.2, fullOpacityMinScale: 12.8, fullOpacityMaxScale: 13.8, focusScale: 13.3,
    coordinateUnit: 'au', visibleLayers: ['solar-marker', 'dwarf-planets', 'scattered-disk', 'heliosphere', 'voyager-trajectories'], labelDensity: 0.56,
    maxVisibleLabels: 11, preloadScale: 13.55, renderScale: 0.68, objectSizeMode: 'marker',
    camera: { near: 0.08, far: 520, movementMultiplier: 1.25 }, referenceFrameId: 'trans-neptunian',
  },
  {
    id: 'oort-cloud', label: 'Oort Cloud', description: 'An illustrative reconstruction of the distant cometary shell.',
    minScale: 13.8, maxScale: 15, fullOpacityMinScale: 14.2, fullOpacityMaxScale: 14.6, focusScale: 14.38,
    coordinateUnit: 'au', visibleLayers: ['solar-marker', 'oort-cloud', 'heliopause', 'voyager-markers', 'thousand-au-grid'], labelDensity: 0.42,
    maxVisibleLabels: 8, preloadScale: 14.4, renderScale: 0.5, objectSizeMode: 'marker',
    camera: { near: 0.08, far: 620, movementMultiplier: 1.6 }, referenceFrameId: 'oort-cloud',
  },
  {
    id: 'interstellar', label: 'Interstellar Boundary', description: 'The Solar System collapses to a point before the first nearby stars emerge.',
    minScale: 14.6, maxScale: 15.8, fullOpacityMinScale: 15, fullOpacityMaxScale: 15.4, focusScale: 15.18,
    coordinateUnit: 'ly', visibleLayers: ['solar-marker', 'fading-oort-cloud', 'nearest-star-markers', 'light-year-grid'], labelDensity: 0.3,
    maxVisibleLabels: 6, preloadScale: 15.2, renderScale: 0.42, objectSizeMode: 'marker',
    camera: { near: 0.08, far: 680, movementMultiplier: 1.9 }, referenceFrameId: 'interstellar',
  },
  {
    id: 'local-stars', label: 'Local Stars', description: 'Nearby stellar systems in three-dimensional Sun-centered space.',
    minScale: 15.4, maxScale: 17.1, fullOpacityMinScale: 15.8, fullOpacityMaxScale: 16.7, focusScale: 16.25,
    coordinateUnit: 'ly', visibleLayers: ['solar-marker', 'nearby-stars', 'stellar-routes', 'light-year-grid'], labelDensity: 0.42,
    maxVisibleLabels: 12, preloadScale: 16.45, renderScale: 0.36, objectSizeMode: 'marker',
    camera: { near: 0.08, far: 740, movementMultiplier: 2.25 }, referenceFrameId: 'local-stars',
  },
  {
    id: 'stellar-neighborhood', label: 'Stellar Neighborhood', description: 'A denser region of stars, clusters, nebulae, and the Orion Spur.',
    minScale: 16.7, maxScale: 18, fullOpacityMinScale: 17.1, fullOpacityMaxScale: 17.6, focusScale: 17.35,
    coordinateUnit: 'ly', visibleLayers: ['stellar-cloud', 'clusters', 'nebulae', 'orion-spur', 'regional-grid'], labelDensity: 0.3,
    maxVisibleLabels: 10, preloadScale: 17.35, renderScale: 0.28, objectSizeMode: 'marker',
    camera: { near: 0.08, far: 820, movementMultiplier: 2.65 }, referenceFrameId: 'stellar-neighborhood',
  },
  {
    id: 'galactic-region', label: 'Galactic Region', description: 'Local spiral arms, galactic dust, Messier objects, and the path to the center.',
    minScale: 17.6, maxScale: 19, fullOpacityMinScale: 18, fullOpacityMaxScale: 18.6, focusScale: 18.3,
    coordinateUnit: 'ly', visibleLayers: ['regional-star-cloud', 'spiral-arms', 'dust', 'messier-objects', 'galactic-grid'], labelDensity: 0.22,
    maxVisibleLabels: 9, preloadScale: 18.3, renderScale: 0.22, objectSizeMode: 'marker',
    camera: { near: 0.08, far: 900, movementMultiplier: 3 }, referenceFrameId: 'galactic-region',
  },
  {
    id: 'milky-way', label: 'Milky Way', description: 'The full galactic disk, spiral arms, dust lanes, central bulge, and the Sun location.',
    minScale: 18.6, maxScale: 20.1, fullOpacityMinScale: 19, fullOpacityMaxScale: 19.7, focusScale: 19.64,
    coordinateUnit: 'kly', visibleLayers: ['milky-way', 'galactic-grid', 'solar-location', 'galactic-center-marker'], labelDensity: 0.16,
    maxVisibleLabels: 7, preloadScale: 19.4, renderScale: 0.16, objectSizeMode: 'marker',
    camera: { near: 0.08, far: 980, movementMultiplier: 3.35 }, referenceFrameId: 'milky-way',
  },
  {
    id: 'galactic-center', label: 'Galactic Center', description: 'The inward journey from the Milky Way toward Sagittarius A*.',
    minScale: 19.68, maxScale: 20.94, fullOpacityMinScale: 20.28, fullOpacityMaxScale: 20.58, focusScale: 20.46,
    coordinateUnit: 'kly', visibleLayers: ['galactic-center', 'expanding-dust', 'central-bulge', 'black-hole-preload'], labelDensity: 0.1,
    maxVisibleLabels: 4, preloadScale: 20.05, renderScale: 0.1, objectSizeMode: 'marker',
    camera: { near: 0.05, far: 920, movementMultiplier: 2.4 }, referenceFrameId: 'galactic-center',
  },
  {
    id: 'black-hole', label: 'Black Hole Laboratory', description: 'The detailed Sagittarius A* observatory and interactive experiments.',
    minScale: 20.5, maxScale: 21.5, fullOpacityMinScale: 20.9, fullOpacityMaxScale: 21.5, focusScale: 21,
    coordinateUnit: 'km', visibleLayers: ['black-hole-observatory'], labelDensity: 0.08,
    maxVisibleLabels: 3, preloadScale: 20.5, renderScale: 1, objectSizeMode: 'exaggerated',
    camera: { near: 0.015, far: 900, movementMultiplier: 1.4 }, referenceFrameId: 'black-hole',
  },
]

const freezeDomain = (spec, index) => Object.freeze({
  ...spec,
  index,
  enterThreshold: spec.minScale,
  exitThreshold: spec.maxScale,
  preloadThreshold: spec.preloadScale,
  scaleRange: Object.freeze([spec.minScale, spec.maxScale]),
  fullOpacityRange: Object.freeze([spec.fullOpacityMinScale, spec.fullOpacityMaxScale]),
  distanceRangeMeters: Object.freeze([scaleToMeters(spec.minScale), scaleToMeters(spec.maxScale)]),
  focusDistanceMeters: scaleToMeters(spec.focusScale),
})

export const COSMIC_DOMAINS = Object.freeze(domainSpecs.map(freezeDomain))
export const COSMIC_DOMAIN_IDS = Object.freeze(COSMIC_DOMAINS.map((domain) => domain.id))
export const COSMIC_DOMAIN_BY_ID = Object.freeze(Object.fromEntries(COSMIC_DOMAINS.map((domain) => [domain.id, domain])))

export const COSMIC_DOMAIN_ALIASES = Object.freeze({
  planet: 'planetary',
  solar: 'outer-solar-system',
  'solar-system': 'outer-solar-system',
  stellar: 'local-stars',
  galactic: 'milky-way',
  galaxy: 'milky-way',
  'galactic-neighborhood': 'galactic-region',
  'galactic-core': 'galactic-center',
  core: 'galactic-center',
})

const thresholdSpecs = [
  { from: 'planetary', to: 'inner-solar-system', scale: 8.5, overlapMinScale: 8.3, overlapMaxScale: 8.7, hysteresisDex: 0.07 },
  { from: 'inner-solar-system', to: 'outer-solar-system', scale: 10.7, overlapMinScale: 10.5, overlapMaxScale: 10.9, hysteresisDex: 0.07 },
  { from: 'outer-solar-system', to: 'trans-neptunian', scale: 12.6, overlapMinScale: 12.4, overlapMaxScale: 12.8, hysteresisDex: 0.07 },
  { from: 'trans-neptunian', to: 'oort-cloud', scale: 14, overlapMinScale: 13.8, overlapMaxScale: 14.2, hysteresisDex: 0.07 },
  { from: 'oort-cloud', to: 'interstellar', scale: 14.8, overlapMinScale: 14.6, overlapMaxScale: 15, hysteresisDex: 0.07 },
  { from: 'interstellar', to: 'local-stars', scale: 15.6, overlapMinScale: 15.4, overlapMaxScale: 15.8, hysteresisDex: 0.07 },
  { from: 'local-stars', to: 'stellar-neighborhood', scale: 16.9, overlapMinScale: 16.7, overlapMaxScale: 17.1, hysteresisDex: 0.075 },
  { from: 'stellar-neighborhood', to: 'galactic-region', scale: 17.8, overlapMinScale: 17.6, overlapMaxScale: 18, hysteresisDex: 0.075 },
  { from: 'galactic-region', to: 'milky-way', scale: 18.8, overlapMinScale: 18.6, overlapMaxScale: 19, hysteresisDex: 0.075 },
  { from: 'milky-way', to: 'galactic-center', scale: 19.98, overlapMinScale: 19.68, overlapMaxScale: 20.28, hysteresisDex: 0.07 },
  { from: 'galactic-center', to: 'black-hole', scale: 20.7, overlapMinScale: 20.5, overlapMaxScale: 20.9, hysteresisDex: 0.07 },
]

const freezeThreshold = (spec, index) => Object.freeze({
  ...spec,
  id: `${spec.from}-to-${spec.to}`,
  index,
  distanceMeters: scaleToMeters(spec.scale),
  overlap: Object.freeze({
    minScale: spec.overlapMinScale,
    maxScale: spec.overlapMaxScale,
    minMeters: scaleToMeters(spec.overlapMinScale),
    maxMeters: scaleToMeters(spec.overlapMaxScale),
  }),
  hysteresis: Object.freeze({
    dex: spec.hysteresisDex,
    forwardScale: spec.scale + spec.hysteresisDex,
    backwardScale: spec.scale - spec.hysteresisDex,
  }),
})

export const COSMIC_THRESHOLDS = Object.freeze(thresholdSpecs.map(freezeThreshold))

export function normalizeDomainId(domainId) {
  if (typeof domainId !== 'string') return null
  const normalized = domainId.trim().toLowerCase()
  const canonical = COSMIC_DOMAIN_ALIASES[normalized] ?? normalized
  return COSMIC_DOMAIN_BY_ID[canonical] ? canonical : null
}

export function getCosmicDomain(domainId) {
  const normalized = normalizeDomainId(domainId)
  return normalized ? COSMIC_DOMAIN_BY_ID[normalized] : null
}

export function resolveCosmicDomain(scale, previousDomainId = null) {
  assertFiniteNumber(scale, 'scale')
  const previousId = normalizeDomainId(previousDomainId)

  if (!previousId) {
    const index = COSMIC_THRESHOLDS.findIndex((threshold) => scale < threshold.scale)
    return COSMIC_DOMAINS[index < 0 ? COSMIC_DOMAINS.length - 1 : index]
  }

  let index = COSMIC_DOMAIN_BY_ID[previousId].index
  while (index < COSMIC_THRESHOLDS.length && scale >= COSMIC_THRESHOLDS[index].hysteresis.forwardScale) {
    index += 1
  }
  while (index > 0 && scale <= COSMIC_THRESHOLDS[index - 1].hysteresis.backwardScale) {
    index -= 1
  }
  return COSMIC_DOMAINS[index]
}

const linearStep = (start, end, value) => clamp((value - start) / (end - start), 0, 1)
const smoothStep = (start, end, value) => {
  const amount = linearStep(start, end, value)
  return amount * amount * (3 - 2 * amount)
}

export function calculateDomainOpacities(scale, options = {}) {
  assertFiniteNumber(scale, 'scale')
  const easing = options.easing === 'linear' ? linearStep : smoothStep
  const opacities = Object.fromEntries(COSMIC_DOMAIN_IDS.map((id) => [id, 0]))

  if (scale <= COSMIC_THRESHOLDS[0].overlap.minScale) {
    opacities[COSMIC_DOMAIN_IDS[0]] = 1
    return opacities
  }

  for (const threshold of COSMIC_THRESHOLDS) {
    const { minScale, maxScale } = threshold.overlap
    if (scale <= maxScale && scale >= minScale) {
      const nextOpacity = easing(minScale, maxScale, scale)
      opacities[threshold.from] = 1 - nextOpacity
      opacities[threshold.to] = nextOpacity
      return opacities
    }
    if (scale < minScale) {
      opacities[threshold.from] = 1
      return opacities
    }
  }

  opacities[COSMIC_DOMAIN_IDS[COSMIC_DOMAIN_IDS.length - 1]] = 1
  return opacities
}

export function calculateDomainOpacity(domainId, scale, options) {
  const normalized = normalizeDomainId(domainId)
  if (!normalized) throw new RangeError(`Unknown cosmic domain: ${domainId}`)
  return calculateDomainOpacities(scale, options)[normalized]
}

export function calculateDomainVisibility(scale, options = {}) {
  const epsilon = options.epsilon ?? 0.001
  assertFiniteNumber(epsilon, 'epsilon')
  const opacities = calculateDomainOpacities(scale, options)
  return COSMIC_DOMAINS.map((domain) => Object.freeze({
    domain,
    opacity: opacities[domain.id],
    visible: opacities[domain.id] > epsilon,
  }))
}
