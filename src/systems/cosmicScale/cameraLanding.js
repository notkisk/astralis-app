const LANDING_DIRECTIONS = Object.freeze({
  planetary: Object.freeze([0.08, 0.28, 1]),
  'inner-solar-system': Object.freeze([0.08, 0.4, 1]),
  'outer-solar-system': Object.freeze([0.08, 0.4, 1]),
  'local-stars': Object.freeze([0.14, 0.42, 1]),
  'milky-way': Object.freeze([0.16, 0.82, 1]),
  'galactic-center': Object.freeze([0.12, 0.52, 1]),
  'black-hole': Object.freeze([0.08, 0.34, 1]),
})

const DOMAIN_ALIASES = Object.freeze({
  planet: 'planetary',
  'solar-system': 'outer-solar-system',
  'local-stars': 'local-stars',
  'milky-way': 'milky-way',
  'galactic-core': 'galactic-center',
})

export function cosmicCameraLandingDirection(domainId) {
  const canonicalId = DOMAIN_ALIASES[domainId] ?? domainId
  return LANDING_DIRECTIONS[canonicalId] ?? LANDING_DIRECTIONS['outer-solar-system']
}
