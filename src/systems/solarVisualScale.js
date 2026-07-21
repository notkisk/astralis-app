const EARTH_RADIUS_KM = 6371

const parseRadiusKm = (body) => Number(String(body?.radiusKm ?? '').replaceAll(',', '').match(/[\d.]+/)?.[0] ?? 0)

export function solarOrbitRadiusFromAu(au, mode = 'relative') {
  const distanceAu = Math.max(0.01, Number(au) || 0.01)
  if (mode === 'educational') {
    return 3.35 + Math.log2(distanceAu + 1) * 5.05
  }
  // Preserve the enormous growth of orbital gaps without making Neptune
  // hundreds of screen widths away. The power curve is intentionally gentler
  // than literal AU while remaining much less compressed than the old layout.
  return 4.8 + Math.pow(distanceAu, 0.62) * 4
}

export function planetOrbitRadius(body, mode = 'relative') {
  if (!body?.semiMajorAxisAu) return Number(body?.orbitRadius) || 0
  return solarOrbitRadiusFromAu(body.semiMajorAxisAu, mode)
}

export function planetVisualRadius(body, mode = 'relative') {
  if (mode === 'educational') return Number(body?.displayRadius) || 0.5
  const radiusRatio = Math.max(0.02, parseRadiusKm(body) / EARTH_RADIUS_KM)
  // A square-root-like compression keeps rocky planets readable while making
  // the giant-planet hierarchy substantially more honest.
  return 0.43 * Math.pow(radiusRatio, 0.52)
}

export function solarBeltScale(kind, mode = 'relative') {
  if (mode === 'educational') {
    if (kind === 'kuiper') return 0.76
    if (kind === 'outer-debris') return 0.72
    return 0.72
  }
  if (kind === 'kuiper') return 1.42
  if (kind === 'outer-debris') return 1.35
  return 0.93
}

export function solarSystemExtent(mode = 'relative') {
  return solarOrbitRadiusFromAu(30.069, mode)
}
