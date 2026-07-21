import {
  assertFiniteNumber,
  METERS_PER_ASTRONOMICAL_UNIT,
  METERS_PER_KILOMETER,
  METERS_PER_KILOPARSEC,
  METERS_PER_LIGHT_DAY,
  METERS_PER_LIGHT_HOUR,
  METERS_PER_LIGHT_MINUTE,
  METERS_PER_LIGHT_SECOND,
  METERS_PER_LIGHT_YEAR,
  METERS_PER_MEGAPARSEC,
  METERS_PER_PARSEC,
  scaleToMeters,
} from './constants.js'

const unitSpecs = [
  { id: 'm', symbol: 'm', name: 'meter', meters: 1 },
  { id: 'km', symbol: 'km', name: 'kilometer', meters: METERS_PER_KILOMETER },
  { id: 'light-second', symbol: 'light-sec', name: 'light-second', meters: METERS_PER_LIGHT_SECOND },
  { id: 'light-minute', symbol: 'light-min', name: 'light-minute', meters: METERS_PER_LIGHT_MINUTE },
  { id: 'light-hour', symbol: 'light-hour', name: 'light-hour', meters: METERS_PER_LIGHT_HOUR },
  { id: 'light-day', symbol: 'light-day', name: 'light-day', meters: METERS_PER_LIGHT_DAY },
  { id: 'au', symbol: 'AU', name: 'astronomical unit', meters: METERS_PER_ASTRONOMICAL_UNIT },
  { id: 'ly', symbol: 'ly', name: 'light-year', meters: METERS_PER_LIGHT_YEAR },
  { id: 'pc', symbol: 'pc', name: 'parsec', meters: METERS_PER_PARSEC },
  { id: 'kly', symbol: 'kly', name: 'thousand light-years', meters: METERS_PER_LIGHT_YEAR * 1_000 },
  { id: 'kpc', symbol: 'kpc', name: 'kiloparsec', meters: METERS_PER_KILOPARSEC },
  { id: 'mly', symbol: 'Mly', name: 'million light-years', meters: METERS_PER_LIGHT_YEAR * 1_000_000 },
  { id: 'mpc', symbol: 'Mpc', name: 'megaparsec', meters: METERS_PER_MEGAPARSEC },
]

export const DISTANCE_UNITS = Object.freeze(Object.fromEntries(unitSpecs.map((unit) => [unit.id, Object.freeze(unit)])))

const unitAliases = Object.freeze({
  meter: 'm', meters: 'm', kilometre: 'km', kilometer: 'km', kilometres: 'km', kilometers: 'km',
  astronomical: 'au', astronomicalunit: 'au', 'astronomical-unit': 'au',
  'light-year': 'ly', lightyear: 'ly', 'light-years': 'ly',
  parsec: 'pc', parsecs: 'pc', kiloparsec: 'kpc', kiloparsecs: 'kpc',
  megaparsec: 'mpc', megaparsecs: 'mpc',
})

function resolveUnit(unitId) {
  const raw = String(unitId ?? '').trim().toLowerCase()
  const normalized = unitAliases[raw] ?? raw
  const unit = DISTANCE_UNITS[normalized]
  if (!unit) throw new RangeError(`Unknown distance unit: ${unitId}`)
  return unit
}

function automaticUnit(meters, preferParsecs) {
  const magnitude = Math.abs(meters)
  if (magnitude < METERS_PER_KILOMETER) return DISTANCE_UNITS.m
  if (magnitude < METERS_PER_ASTRONOMICAL_UNIT * 0.01) return DISTANCE_UNITS.km
  if (magnitude < METERS_PER_LIGHT_YEAR * 0.1) return DISTANCE_UNITS.au
  if (preferParsecs) {
    if (magnitude < METERS_PER_KILOPARSEC) return DISTANCE_UNITS.pc
    if (magnitude < METERS_PER_MEGAPARSEC) return DISTANCE_UNITS.kpc
    return DISTANCE_UNITS.mpc
  }
  if (magnitude < METERS_PER_LIGHT_YEAR * 1_000) return DISTANCE_UNITS.ly
  if (magnitude < METERS_PER_LIGHT_YEAR * 1_000_000) return DISTANCE_UNITS.kly
  return DISTANCE_UNITS.mly
}

function formatNumber(value, options) {
  if (value === 0) return '0'
  const magnitude = Math.abs(value)
  if (magnitude >= 1e12 || magnitude < 1e-3) {
    return value.toExponential(Math.max(0, (options.significantDigits ?? 3) - 1))
  }
  return new Intl.NumberFormat(options.locale ?? 'en-US', {
    maximumSignificantDigits: options.significantDigits ?? 3,
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
    maximumFractionDigits: options.maximumFractionDigits ?? 6,
    useGrouping: options.useGrouping ?? true,
  }).format(value)
}

export function convertDistance(value, fromUnit, toUnit) {
  assertFiniteNumber(value, 'value')
  const from = resolveUnit(fromUnit)
  const to = resolveUnit(toUnit)
  return value * from.meters / to.meters
}

export function formatDistanceParts(meters, options = {}) {
  assertFiniteNumber(meters, 'meters')
  const unit = !options.unit || options.unit === 'auto'
    ? automaticUnit(meters, options.preferParsecs === true)
    : resolveUnit(options.unit)
  const value = meters / unit.meters
  const valueLabel = formatNumber(value, options)
  return Object.freeze({
    meters,
    value,
    valueLabel,
    unit: unit.id,
    symbol: unit.symbol,
    label: `${valueLabel} ${unit.symbol}`,
  })
}

export function formatDistance(meters, options) {
  return formatDistanceParts(meters, options).label
}

export function formatScaleParts(scale, options = {}) {
  assertFiniteNumber(scale, 'scale')
  const decimals = options.scaleDecimals ?? 2
  const powerLabel = `10^${scale.toFixed(decimals)} m`
  const distance = formatDistanceParts(scaleToMeters(scale), options)
  return Object.freeze({
    scale,
    meters: distance.meters,
    powerLabel,
    distance,
    label: `${powerLabel} (${distance.label})`,
  })
}

export function formatScale(scale, options = {}) {
  const parts = formatScaleParts(scale, options)
  if (options.notation === 'power') return parts.powerLabel
  if (options.notation === 'distance') return parts.distance.label
  return parts.label
}
