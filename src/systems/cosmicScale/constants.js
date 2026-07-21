export const METERS_PER_KILOMETER = 1_000
export const METERS_PER_ASTRONOMICAL_UNIT = 149_597_870_700
export const METERS_PER_LIGHT_SECOND = 299_792_458
export const METERS_PER_LIGHT_MINUTE = METERS_PER_LIGHT_SECOND * 60
export const METERS_PER_LIGHT_HOUR = METERS_PER_LIGHT_MINUTE * 60
export const METERS_PER_LIGHT_DAY = METERS_PER_LIGHT_HOUR * 24
export const METERS_PER_LIGHT_YEAR = 9.460_730_472_580_8e15
export const METERS_PER_PARSEC = 3.085_677_581_491_367e16
export const METERS_PER_KILOPARSEC = METERS_PER_PARSEC * 1_000
export const METERS_PER_MEGAPARSEC = METERS_PER_PARSEC * 1_000_000

export const DISTANCE_CONSTANTS = Object.freeze({
  METERS_PER_KILOMETER,
  METERS_PER_ASTRONOMICAL_UNIT,
  METERS_PER_LIGHT_SECOND,
  METERS_PER_LIGHT_MINUTE,
  METERS_PER_LIGHT_HOUR,
  METERS_PER_LIGHT_DAY,
  METERS_PER_LIGHT_YEAR,
  METERS_PER_PARSEC,
  METERS_PER_KILOPARSEC,
  METERS_PER_MEGAPARSEC,
})

export function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value))
}

export function assertFiniteNumber(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`)
  }
  return value
}

export function metersToScale(meters) {
  assertFiniteNumber(meters, 'meters')
  if (meters <= 0) throw new RangeError('meters must be greater than zero')
  return Math.log10(meters)
}

export function scaleToMeters(scale) {
  assertFiniteNumber(scale, 'scale')
  return 10 ** scale
}
