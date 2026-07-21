const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value))

const smoothstep = (start, end, value) => {
  const amount = clamp((value - start) / (end - start), 0, 1)
  return amount * amount * (3 - 2 * amount)
}

export const STELLAR_MAP_UNITS_PER_OCTAVE = 12.6
export const STELLAR_LOCAL_MAP_MAX_DISTANCE_LY = 250_000

export function stellarMapRadiusForLightYears(distanceLightYears) {
  if (!Number.isFinite(distanceLightYears) || distanceLightYears < 0) throw new RangeError('Stellar distance must be a finite non-negative number')
  return Math.log2(distanceLightYears + 1) * STELLAR_MAP_UNITS_PER_OCTAVE
}

export function stellarScaleWindowForDistance(distanceLightYears) {
  if (!Number.isFinite(distanceLightYears) || distanceLightYears < 0) throw new RangeError('Stellar distance must be a finite non-negative number')
  if (distanceLightYears > STELLAR_LOCAL_MAP_MAX_DISTANCE_LY) {
    return Object.freeze({ fadeInStart: 99, fullStart: 99.1, fadeOutStart: 99.2, fadeOutEnd: 99.3 })
  }
  if (distanceLightYears === 0) {
    return Object.freeze({ fadeInStart: 15.3, fullStart: 15.48, fadeOutStart: 16.08, fadeOutEnd: 16.34 })
  }

  const center = clamp(15.82 + Math.log10(distanceLightYears / 4.24) * 0.62, 15.82, 18.55)
  return Object.freeze({
    fadeInStart: center - 0.18,
    fullStart: center + 0.08,
    fadeOutStart: center + 0.62,
    fadeOutEnd: center + 0.92,
  })
}

export function stellarStageOpacity(distanceLightYears, cosmicScale) {
  if (!Number.isFinite(cosmicScale)) throw new RangeError('Cosmic scale must be finite')
  const window = stellarScaleWindowForDistance(distanceLightYears)
  return smoothstep(window.fadeInStart, window.fullStart, cosmicScale)
    * (1 - smoothstep(window.fadeOutStart, window.fadeOutEnd, cosmicScale))
}

export function deepSkyScaleWindowForDistance(distanceLightYears, type = 'nebula') {
  if (!Number.isFinite(distanceLightYears) || distanceLightYears <= 0) throw new RangeError('Deep-sky distance must be a finite positive number')
  const distanceStage = 18.08 + Math.log10(distanceLightYears / 150) * 0.29
  const center = clamp(type === 'nebula' ? Math.max(18.38, distanceStage) : distanceStage, 18.08, 18.88)
  return Object.freeze({
    fadeInStart: center - 0.12,
    fullStart: center + 0.1,
    fadeOutStart: center + 0.58,
    fadeOutEnd: center + 0.82,
  })
}

export function deepSkyStageOpacity(distanceLightYears, cosmicScale, type = 'nebula') {
  if (!Number.isFinite(cosmicScale)) throw new RangeError('Cosmic scale must be finite')
  const window = deepSkyScaleWindowForDistance(distanceLightYears, type)
  return smoothstep(window.fadeInStart, window.fullStart, cosmicScale)
    * (1 - smoothstep(window.fadeOutStart, window.fadeOutEnd, cosmicScale))
}
