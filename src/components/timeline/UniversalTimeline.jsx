import { useEffect, useMemo } from 'react'
import { CalendarClock, ChevronDown, ChevronUp, Pause, Play, Radio, RotateCcw } from 'lucide-react'
import { missionTimelineEvents } from '../../data/missions/missionTimeline'
import { executeSceneTool } from '../../systems/sceneTools/sceneToolRuntime'
import { useSolarStore } from '../../store/useSolarStore'

const timelineStart = Date.parse('1977-01-01T00:00:00Z')
const timelineEnd = Date.parse('2035-01-01T00:00:00Z')
const playbackRates = [1, 10, 30, 120, 365]

function formatDate(value) {
  return new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value))
}

export function UniversalTimeline() {
  const currentDateMs = useSolarStore((state) => state.currentDateMs)
  const timeScale = useSolarStore((state) => state.timelinePlaybackSpeed)
  const isPlaying = useSolarStore((state) => state.timelinePlaying)
  const displayMode = useSolarStore((state) => state.timelineDisplayMode)
  const activeEventId = useSolarStore((state) => state.activeTimelineEventId)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const selectedName = useSolarStore((state) => state.selectedName)
  const setCurrentDate = useSolarStore((state) => state.setCurrentDate)
  const setTimeScale = useSolarStore((state) => state.setTimelinePlaybackSpeed)
  const togglePlay = useSolarStore((state) => state.toggleTimeline)
  const setDisplayMode = useSolarStore((state) => state.setTimelineDisplayMode)
  const registerTimelineEvents = useSolarStore((state) => state.registerTimelineEvents)
  const progress = Math.min(1, Math.max(0, (currentDateMs - timelineStart) / (timelineEnd - timelineStart)))
  const visibleEvents = useMemo(() => missionTimelineEvents.filter((event) => {
    const date = Date.parse(event.date)
    return date >= timelineStart && date <= timelineEnd
  }), [])

  useEffect(() => { registerTimelineEvents(missionTimelineEvents) }, [registerTimelineEvents])
  if (explorerMode !== 'solar' || displayMode === 'hidden') return null
  const expanded = displayMode === 'full'

  return (
    <section
      data-ui-surface
      data-universal-timeline
      data-timeline-density="compact"
      className={`pointer-events-auto absolute bottom-2 z-20 -translate-x-1/2 rounded-md border border-cyan-300/16 bg-[#030912]/82 text-cyan-50 shadow-[0_12px_44px_rgba(0,0,0,.48)] backdrop-blur-xl ${selectedName ? 'max-md:hidden' : ''}`}
      style={{
        left: 'calc((100vw - var(--viewport-right)) / 2)',
        width: 'min(680px, calc(100vw - var(--viewport-right) - 2rem))',
      }}
    >
      <div className={`flex items-center gap-2 px-2.5 ${expanded ? 'border-b border-cyan-300/10 py-1.5' : 'py-1'}`}>
        <button type="button" onClick={togglePlay} className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-cyan-300/28 bg-cyan-300/8 text-cyan-50 transition hover:bg-cyan-300/18" aria-label={isPlaying ? 'Pause universal timeline' : 'Play universal timeline'}>
          {isPlaying ? <Pause size={12} /> : <Play size={12} />}
        </button>

        <div className="w-[106px] shrink-0 leading-none max-sm:hidden">
          <p className="text-[7px] uppercase tracking-[0.22em] text-cyan-300/55">Universal Timeline</p>
          <p className="mt-1 font-mono text-[10px] tracking-[0.03em] text-white">{formatDate(currentDateMs)}</p>
        </div>

        <div className="relative h-6 min-w-0 flex-1" aria-label="Mission timeline rail">
          <div className="absolute inset-x-0 top-[11px] h-px bg-cyan-300/15" />
          <div className="absolute left-0 top-[11px] h-px bg-cyan-200/62 shadow-[0_0_6px_rgba(79,216,255,.28)]" style={{ width: `${progress * 100}%` }} />
          {visibleEvents.map((event) => {
            const left = ((Date.parse(event.date) - timelineStart) / (timelineEnd - timelineStart)) * 100
            return <button key={event.id} type="button" onClick={() => executeSceneTool('jumpToTimelineEvent', { eventId: event.id })} className={`group absolute top-[7px] z-10 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border transition ${activeEventId === event.id ? 'border-amber-100 bg-amber-200 shadow-[0_0_12px_rgba(251,191,36,.7)]' : 'border-cyan-200/45 bg-[#07111b] hover:border-white hover:bg-cyan-200'}`} style={{ left: `${left}%` }} aria-label={`${event.title}, ${formatDate(Date.parse(event.date))}`}>
              <span className="pointer-events-none absolute bottom-4 left-1/2 hidden w-44 -translate-x-1/2 -rotate-45 border border-cyan-300/20 bg-[#02070d]/98 px-2.5 py-2 text-left text-[9px] normal-case tracking-normal text-cyan-50 shadow-xl group-hover:block"><strong className="block uppercase tracking-[0.1em] text-white">{event.title}</strong><span className="mt-1 block text-cyan-100/55">{formatDate(Date.parse(event.date))}</span></span>
            </button>
          })}
          <input type="range" min={timelineStart} max={timelineEnd} step={86_400_000} value={Math.min(timelineEnd, Math.max(timelineStart, currentDateMs))} onChange={(event) => setCurrentDate(Number(event.target.value))} className="absolute inset-x-0 top-0 z-0 h-6 w-full cursor-ew-resize opacity-0" aria-label="Scrub universal timeline" />
          <div className="pointer-events-none absolute top-[5px] h-3.5 w-px bg-white shadow-[0_0_10px_#4fd8ff]" style={{ left: `${progress * 100}%` }} />
        </div>

        <div className="relative max-sm:hidden">
          <select value={timeScale} onChange={(event) => setTimeScale(Number(event.target.value))} className="timeline-playback-select h-7 text-[7px] uppercase tracking-[0.07em] outline-none" aria-label="Timeline playback rate">
            {playbackRates.map((rate) => <option key={rate} value={rate}>{rate} d/s</option>)}
          </select>
          <ChevronDown size={10} className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-cyan-200/60" aria-hidden="true" />
        </div>
        <button type="button" onClick={() => setCurrentDate(Date.now())} className="flex h-7 items-center gap-1 border border-cyan-300/16 px-1.5 text-[7px] uppercase tracking-[0.08em] text-cyan-100/68 transition hover:border-cyan-300/45 hover:text-white max-sm:hidden"><RotateCcw size={10} />Now</button>
        <button type="button" onClick={() => setDisplayMode(expanded ? 'docked' : 'full')} className="flex h-7 w-7 shrink-0 items-center justify-center border border-cyan-300/16 text-cyan-100/58 transition hover:border-cyan-300/45 hover:text-white" aria-label={expanded ? 'Compact universal timeline' : 'Expand universal timeline'}>{expanded ? <ChevronDown size={12} /> : <ChevronUp size={12} />}</button>
      </div>

      {expanded && <div className="flex items-center justify-between px-3 py-1 text-[7px] uppercase tracking-[0.14em] text-cyan-100/38 max-sm:hidden"><span className="flex items-center gap-1.5"><CalendarClock size={10} />1977</span><span className="flex items-center gap-1.5 text-cyan-100/48"><Radio size={10} />Reconstructed or illustrative mission paths</span><span>2035</span></div>}
    </section>
  )
}
