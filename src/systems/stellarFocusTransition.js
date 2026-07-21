export const STELLAR_FOCUS_MAX_FRAME_STEP = 1 / 30

const clamp01 = (value) => Math.max(0, Math.min(1, value))

export function stellarFocusDurationForDistance(distance) {
  if (!Number.isFinite(distance) || distance < 0) throw new RangeError('Stellar focus distance must be a finite non-negative number')
  return 1.2 + clamp01(distance / 120) * 0.6
}

export function advanceStellarFocus(elapsed, delta, duration) {
  if (!Number.isFinite(elapsed) || elapsed < 0) throw new RangeError('Stellar focus elapsed time must be finite and non-negative')
  if (!Number.isFinite(delta) || delta < 0) throw new RangeError('Stellar focus frame delta must be finite and non-negative')
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Stellar focus duration must be finite and positive')
  const nextElapsed = Math.min(duration, elapsed + Math.min(delta, STELLAR_FOCUS_MAX_FRAME_STEP))
  const progress = clamp01(nextElapsed / duration)
  const eased = progress * progress * progress * (progress * (progress * 6 - 15) + 10)
  return { elapsed: nextElapsed, progress, eased, complete: progress >= 1 }
}
