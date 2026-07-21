const smoothstep = (start, end, value) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

const lerp = (start, end, amount) => start + (end - start) * amount

const blackHoleRevealStep = (start, end, value) => {
  const amount = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return amount * amount * (3 - 2 * amount)
}

export function cosmicCameraDistanceForScale(scale) {
  if (scale <= 8.5) return lerp(2.8, 10, smoothstep(5.5, 8.5, scale))
  if (scale <= 10.7) return lerp(10, 24, smoothstep(8.5, 10.7, scale))
  if (scale <= 12.6) return lerp(24, 56, smoothstep(10.7, 12.6, scale))
  if (scale <= 14) return lerp(56, 78, smoothstep(12.6, 14, scale))
  if (scale <= 14.8) return lerp(78, 98, smoothstep(14, 14.8, scale))
  if (scale <= 15.6) return lerp(98, 116, smoothstep(14.8, 15.6, scale))
  if (scale <= 16.9) return lerp(116, 142, smoothstep(15.6, 16.9, scale))
  if (scale <= 17.8) return lerp(142, 162, smoothstep(16.9, 17.8, scale))
  if (scale <= 18.8) return lerp(162, 176, smoothstep(17.8, 18.8, scale))
  if (scale <= 19.72) return lerp(176, 194, smoothstep(18.8, 19.72, scale))
  if (scale <= 20.46) return lerp(194, 216, smoothstep(19.72, 20.46, scale))
  if (scale <= 20.84) return lerp(216, 230, smoothstep(20.46, 20.84, scale))
  return lerp(230, 242, smoothstep(20.84, 21.12, scale))
}

export function milkyWayVisualScaleForCosmicScale(scale) {
  if (!Number.isFinite(scale)) throw new RangeError('Milky Way visual scale must be finite')
  return lerp(3.35, 1.5, smoothstep(19.25, 19.75, scale))
}

export function blackHoleVisualScaleForCameraDistance(distance) {
  if (!Number.isFinite(distance) || distance < 0) throw new RangeError('Black-hole camera distance must be a finite non-negative number')
  return Math.max(1, Math.min(6, distance / 40))
}

/**
 * Stagger the observatory reveal across the galactic-center/black-hole overlap.
 * The wide lensing signature arrives before the detailed model so a lazy-loaded
 * black-hole scene can never appear as a single binary pop.
 */
export function blackHoleRevealStagesForCosmicScale(scale) {
  if (!Number.isFinite(scale)) throw new RangeError('Black-hole reveal scale must be finite')
  return Object.freeze({
    approach: blackHoleRevealStep(20.34, 20.65, scale),
    accretion: blackHoleRevealStep(20.48, 20.8, scale),
    horizon: blackHoleRevealStep(20.62, 20.92, scale),
    settled: blackHoleRevealStep(20.78, 21, scale),
  })
}
