import { createCosmicScaleRuntime, formatDistance, getCosmicDomain } from './cosmicScale/index.js'

export const SOLAR_OVERVIEW_SCALE = 12.15

export const cosmicScaleRuntime = createCosmicScaleRuntime({
  scale: SOLAR_OVERVIEW_SCALE,
  zoom: {
    inputSensitivity: 0.00155,
    velocitySensitivity: 0.00024,
    responseHz: 2.05,
    maxVelocity: 4.8,
  },
})

export function cosmicUiSnapshot(snapshot = cosmicScaleRuntime.getSnapshot()) {
  const velocity = snapshot.velocity
  const zoomDirection = velocity > 0.001 ? 'out' : velocity < -0.001 ? 'in' : 'idle'
  const distanceToTarget = Math.abs(snapshot.targetScale - snapshot.scale)
  const transitionProgress = snapshot.atRest ? 1 : Math.max(0.04, Math.min(0.98, 1 - distanceToTarget / 2.2))
  return {
    ...snapshot,
    displayScale: formatDistance(snapshot.distanceMeters, { significantDigits: 3 }),
    transitionProgress,
    transitionStatus: snapshot.atRest ? 'idle' : Math.abs(velocity) > 0.035 ? 'traversing' : 'settling',
    zoomDirection,
  }
}

export function cosmicScaleForDomain(domainId) {
  return getCosmicDomain(domainId)?.focusScale ?? SOLAR_OVERVIEW_SCALE
}
