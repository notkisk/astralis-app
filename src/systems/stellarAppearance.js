const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value))

const colorChannel = (value) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, '0')

// Approximate a black-body radiator in display sRGB. This intentionally keeps
// bright stars close to white: the strongly saturated spectral-class palette
// used previously exaggerated colors beyond what a human observer would see.
export function stellarColorFromTemperature(temperatureKelvin) {
  if (!Number.isFinite(temperatureKelvin) || temperatureKelvin <= 0) throw new RangeError('Stellar temperature must be a finite positive number')
  const temperature = clamp(temperatureKelvin, 1_000, 40_000) / 100
  const red = temperature <= 66
    ? 255
    : 329.698727446 * ((temperature - 60) ** -0.1332047592)
  const green = temperature <= 66
    ? 99.4708025861 * Math.log(temperature) - 161.1195681661
    : 288.1221695283 * ((temperature - 60) ** -0.0755148492)
  const blue = temperature >= 66
    ? 255
    : temperature <= 19
      ? 0
      : 138.5177312231 * Math.log(temperature - 10) - 305.0447927307
  return `#${colorChannel(red)}${colorChannel(green)}${colorChannel(blue)}`
}

const hashName = (name = '') => {
  let hash = 2166136261
  for (let index = 0; index < name.length; index += 1) {
    hash ^= name.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 4294967295
}

const RAPID_ROTATORS = new Set(['Altair', 'Vega'])

const modelForProfile = (profile) => ({
  'rapid-rotator': 'equatorial-corona',
  'wind-dominated': 'stellar-wind',
  'hypergiant-envelope': 'layered-envelope',
  'supergiant-convection': 'convective-shell',
  'pulsating-variable': 'pulsation-shell',
  'giant-envelope': 'convective-shell',
  'compact-dwarf': 'magnetic-loops',
  'hot-main-sequence': 'equatorial-corona',
  'solar-like': 'granular-corona',
}[profile] ?? 'granular-corona')

export function stellarShapeFor(star) {
  if (!star || typeof star !== 'object') throw new TypeError('Star definition is required')
  const kind = star.rendererPreset ?? star.shaderPreset ?? star.starType ?? 'main-sequence'
  const seed = hashName(star.name)
  let profile = 'solar-like'
  let irregularity = 0.008

  if (RAPID_ROTATORS.has(star.name)) {
    profile = 'rapid-rotator'
    irregularity = 0.004
  } else if (kind === 'wolf-rayet') {
    profile = 'wind-dominated'
    irregularity = 0.014
  } else if (kind === 'hypergiant') {
    profile = 'hypergiant-envelope'
    irregularity = 0.015
  } else if (kind.includes('supergiant')) {
    profile = 'supergiant-convection'
    irregularity = 0.014
  } else if (kind === 'variable') {
    profile = 'pulsating-variable'
    irregularity = 0.012
  } else if (kind.includes('giant')) {
    profile = 'giant-envelope'
    irregularity = 0.011
  } else if (kind === 'red-dwarf') {
    profile = 'compact-dwarf'
    irregularity = 0.009
  } else if (kind === 'blue-main-sequence') {
    profile = 'hot-main-sequence'
    irregularity = 0.006
  }

  const rotation = [0.08 + seed * 0.32, seed * Math.PI * 2, -0.16 + seed * 0.3]
  return Object.freeze({
    profile,
    model: modelForProfile(profile),
    seed,
    irregularity,
    // A star can have a distinct atmosphere without turning its photosphere
    // into an egg. Keep every core isotropic and express class differences in
    // the surrounding 3D model instead.
    scale: Object.freeze([1, 1, 1]),
    rotation: Object.freeze(rotation),
  })
}

export function stellarObservatoryFramingFor(star) {
  if (!star || typeof star !== 'object') throw new TypeError('Star definition is required')
  const displayRadius = Number.isFinite(star.displayRadius) ? star.displayRadius : 1.4
  const radius = Math.max(1.65, displayRadius * 1.42)
  return Object.freeze({
    radius,
    cameraDistance: Math.max(8.4, radius * 4.65),
    minOrbitDistance: Math.max(2.15, radius * 1.08),
  })
}
