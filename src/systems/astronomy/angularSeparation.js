const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value))

export function angularSeparationDegrees(firstDirection, secondDirection) {
  if (!Array.isArray(firstDirection) || !Array.isArray(secondDirection) || firstDirection.length !== 3 || secondDirection.length !== 3) return null
  const firstLength = Math.hypot(...firstDirection)
  const secondLength = Math.hypot(...secondDirection)
  if (firstLength === 0 || secondLength === 0 || !Number.isFinite(firstLength) || !Number.isFinite(secondLength)) return null
  const dot = firstDirection.reduce((sum, value, index) => sum + value * secondDirection[index], 0) / (firstLength * secondLength)
  return Math.acos(clamp(dot, -1, 1)) * 180 / Math.PI
}

export function fullMoonWidthsForAngle(angleDegrees) {
  return Number.isFinite(angleDegrees) ? angleDegrees / 0.5 : null
}
