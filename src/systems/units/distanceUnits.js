import { measurementConstants } from '../sceneTools/measurementMath.js'

export const DISTANCE_UNITS = Object.freeze([
  { id: 'km', shortLabel: 'km', label: 'Kilometers' },
  { id: 'mi', shortLabel: 'mi', label: 'Miles' },
  { id: 'au', shortLabel: 'AU', label: 'Astronomical Units' },
])

export function convertDistanceFromKm(distanceKm, unit = 'km') {
  if (!Number.isFinite(distanceKm)) return null
  if (unit === 'mi') return distanceKm / 1.609344
  if (unit === 'au') return distanceKm / measurementConstants.AU_KM
  return distanceKm
}

const significantFractionDigits = (value, unit) => {
  if (unit === 'au') return value >= 100 ? 1 : value >= 1 ? 3 : 5
  if (value < .01) return 6
  if (value < 1) return 4
  if (value >= 1e9) return 1
  if (value >= 1e6) return 1
  if (value >= 10_000) return 0
  if (value >= 100) return 1
  return 2
}

export function formatDistanceKm(distanceKm, unit = 'km', options = {}) {
  const value = convertDistanceFromKm(distanceKm, unit)
  if (!Number.isFinite(value)) return 'Unavailable'
  const label = unit === 'mi' ? 'mi' : unit === 'au' ? 'AU' : 'km'
  const compact = options.compact !== false
  const maximumFractionDigits = options.maximumFractionDigits ?? significantFractionDigits(Math.abs(value), unit)
  if (unit === 'au' && value !== 0 && Math.abs(value) < .00001) return `${value.toExponential(2)} ${label}`
  if (compact && unit !== 'au' && Math.abs(value) >= 1e9) return `${(value / 1e9).toLocaleString('en-US', { maximumFractionDigits })} billion ${label}`
  if (compact && unit !== 'au' && Math.abs(value) >= 1e6) return `${(value / 1e6).toLocaleString('en-US', { maximumFractionDigits })} million ${label}`
  return `${value.toLocaleString('en-US', { maximumFractionDigits })} ${label}`
}

export function distanceUnitLabel(unit) {
  return DISTANCE_UNITS.find((candidate) => candidate.id === unit)?.label ?? 'Kilometers'
}
