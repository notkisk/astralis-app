const J2000_MS = Date.parse('2000-01-01T12:00:00Z')
const DAY_MS = 86_400_000

class TimelineRuntime {
  private currentTimeMs = Date.now()

  getCurrentTimeMs(): number {
    return this.currentTimeMs
  }

  setCurrentTime(value: number | string | Date): number {
    const next = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value)
    if (!Number.isFinite(next)) return this.currentTimeMs
    this.currentTimeMs = next
    return this.currentTimeMs
  }

  tick(deltaSeconds: number, playing: boolean, daysPerSecond: number): number {
    if (playing && Number.isFinite(deltaSeconds) && Number.isFinite(daysPerSecond)) {
      this.currentTimeMs += deltaSeconds * daysPerSecond * DAY_MS
    }
    return this.currentTimeMs
  }

  daysSinceJ2000(): number {
    return (this.currentTimeMs - J2000_MS) / DAY_MS
  }
}

export const timelineRuntime = new TimelineRuntime()
export const timelineConstants = { J2000_MS, DAY_MS }
