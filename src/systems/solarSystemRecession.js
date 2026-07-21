export const SOLAR_FADE_START_SCALE = 12.9
export const SOLAR_FADE_END_SCALE = 14.55
export const SOLAR_RECESSION_UNMOUNT_SCALE = 14.82

const smoothstep = (start, end, value) => {
  const amount = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return amount * amount * (3 - 2 * amount)
}

export function solarSystemFadeOpacity(scale, enabled = true) {
  if (!Number.isFinite(scale)) throw new RangeError('Cosmic scale must be finite')
  if (!enabled) return 1
  return 1 - smoothstep(SOLAR_FADE_START_SCALE, SOLAR_FADE_END_SCALE, scale)
}

export function solarSystemDomainVisible(scale, enabled = true) {
  if (!Number.isFinite(scale)) throw new RangeError('Cosmic scale must be finite')
  return !enabled || scale < SOLAR_RECESSION_UNMOUNT_SCALE
}
