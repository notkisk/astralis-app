const DOMAINS = [
  { id: 'planet', label: 'Planet' },
  { id: 'solar-system', label: 'Solar System' },
  { id: 'local-stars', label: 'Local Stars' },
  { id: 'milky-way', label: 'Milky Way' },
  { id: 'galactic-core', label: 'Galactic Core' },
]

const normalizeDomain = (value) => String(value ?? '')
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')

export function CosmicScaleHUD({
  logScale = 0,
  activeDomain = 'solar-system',
  domainLabel,
  displayScale,
  onJump,
  zoomDirection = 'idle',
  zoomProgress = 1,
  transitionStatus = 'idle',
  requestedDestination = null,
}) {
  const normalizedDomain = normalizeDomain(activeDomain)
  const activeIndex = Math.max(0, DOMAINS.findIndex((domain) => domain.id === normalizedDomain))
  const numericLogScale = Number(logScale)
  const direction = normalizeDomain(zoomDirection)
  const isZoomingIn = direction === 'in' || direction === 'zoom-in' || direction === 'closer'
  const isZoomingOut = direction === 'out' || direction === 'zoom-out' || direction === 'farther'
  let directionLabel = isZoomingIn ? 'Inward' : isZoomingOut ? 'Outward' : 'Steady'
  let progressionLabel = Number.isFinite(numericLogScale)
    ? numericLogScale >= 20.5 ? 'Black Hole Laboratory'
      : numericLogScale >= 19.68 ? 'Galactic Center'
        : numericLogScale >= 18.6 ? 'Milky Way'
          : domainLabel
    : domainLabel
  const fallbackScale = Number.isFinite(numericLogScale) ? `10^${numericLogScale.toFixed(1)} m` : 'Scale unavailable'
  const scaleLabel = displayScale || fallbackScale
  const activeTrackProgress = `${(activeIndex / (DOMAINS.length - 1)) * 100}%`
  const requestedLabel = DOMAINS.find((domain) => domain.id === normalizeDomain(requestedDestination))?.label
  const routing = Boolean(requestedLabel) && (transitionStatus !== 'idle' || requestedLabel !== DOMAINS[activeIndex]?.label)
  if (routing) {
    directionLabel = 'Routing'
    progressionLabel = `${requestedLabel === 'Galactic Core' ? 'Sagittarius A* laboratory' : requestedLabel} ${Math.round(Math.max(0, Math.min(1, Number(zoomProgress) || 0)) * 100)}%`
  }

  return (
    <aside
      data-ui-surface
      data-cosmic-scale-layout="horizontal-strip"
      aria-label="Cosmic scale navigator"
      className="cosmic-scale-strip pointer-events-auto absolute z-30 -translate-x-1/2 text-cyan-50"
    >
      <div className="flex h-11 items-center [filter:drop-shadow(0_2px_9px_rgba(0,0,0,.9))]">
        <div className="flex w-[102px] shrink-0 flex-col items-end justify-center pr-3 text-right">
          <p className="truncate font-mono text-[9px] tracking-[0.06em] text-cyan-50/88">{scaleLabel}</p>
          <p className="mt-0.5 truncate text-[6px] uppercase tracking-[0.14em] text-cyan-200/42">{directionLabel} · {progressionLabel || 'Cosmic scale'}</p>
        </div>

        <nav aria-label="Cosmic destinations" className="relative flex min-w-0 flex-1 self-stretch px-1">
          <div className="pointer-events-none absolute left-[10%] right-[10%] top-[14px] h-px bg-gradient-to-r from-transparent via-cyan-300/24 to-transparent" aria-hidden="true">
            <div className="h-px bg-cyan-200/65 shadow-[0_0_8px_rgba(103,232,249,.44)] transition-[width] duration-500" style={{ width: activeTrackProgress }} />
          </div>
          {DOMAINS.map((domain, index) => {
            const active = index === activeIndex
            const reached = index <= activeIndex
            return <button
              key={domain.id}
              type="button"
              onClick={() => onJump?.(domain.id)}
              disabled={typeof onJump !== 'function'}
              aria-current={active ? 'location' : undefined}
              aria-label={`Jump to ${domain.label}${domain.id === 'galactic-core' ? ' / Black Hole Laboratory' : ''}`}
              title={domain.id === 'galactic-core' ? 'Travel through the Galactic Core to the Sagittarius A* laboratory' : `Travel to ${domain.label}`}
              className={`group relative flex min-w-0 flex-1 flex-col items-center justify-end pb-1 outline-none transition disabled:cursor-default ${active ? 'text-white' : 'text-cyan-100/38 hover:text-cyan-50/82'} focus-visible:text-white`}
            >
              <span className={`absolute top-[11px] h-[7px] w-[7px] rounded-full ring-1 ring-inset transition ${active ? 'scale-125 bg-cyan-100 ring-cyan-50 shadow-[0_0_11px_rgba(103,232,249,.85)]' : reached ? 'bg-cyan-300/55 ring-cyan-100/60' : 'bg-[#020812] ring-cyan-300/28 group-hover:bg-cyan-300/30 group-hover:ring-cyan-200/60'}`} aria-hidden="true" />
              <span className={`truncate text-[7px] uppercase tracking-[0.11em] ${active ? 'font-medium' : ''}`}>{domain.label}</span>
            </button>
          })}
        </nav>
      </div>
    </aside>
  )
}
