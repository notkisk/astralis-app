export function advanceBlackHoleSimulationClock(clock, deltaSeconds, isPlaying, timeScale) {
  const safeDelta = Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0
  const safeTimeScale = Number.isFinite(timeScale) ? Math.max(0, timeScale) : 1
  clock.deltaSeconds = isPlaying ? safeDelta * safeTimeScale : 0
  clock.elapsedSeconds += clock.deltaSeconds
  return clock
}
