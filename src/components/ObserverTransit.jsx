import { useEffect, useMemo, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { observerLocationById } from '../data/observerLocations.js'
import { useSolarStore } from '../store/useSolarStore.js'

const seeded = (index, salt = 0) => {
  const value = Math.sin(index * 91.731 + salt * 17.19) * 43758.5453
  return value - Math.floor(value)
}

const clamp01 = (value) => Math.max(0, Math.min(1, value))
const smoothstep = (value) => {
  const next = clamp01(value)
  return next * next * (3 - 2 * next)
}
const phaseForProgress = (progress) => progress < 0.18 ? 'elevating' : progress < 0.7 ? 'warping' : 'arriving'

function drawTransitFrame(context, width, height, progress, particles, destinationColor, reducedMotion) {
  context.clearRect(0, 0, width, height)
  context.fillStyle = '#01040b'
  context.fillRect(0, 0, width, height)
  const phase = phaseForProgress(progress)
  const warpPosition = clamp01((progress - 0.18) / 0.52)
  const warp = phase === 'warping' ? Math.sin(warpPosition * Math.PI) : 0
  const arrival = smoothstep((progress - 0.7) / 0.3)
  const elevation = smoothstep(progress / 0.18)
  const centerX = width * (0.5 + Math.sin(progress * Math.PI * 3.2) * 0.009 * warp)
  const centerY = height * (0.7 - elevation * 0.21 + arrival * 0.11)
  const maxRadius = Math.hypot(width, height) * 0.82
  const speed = reducedMotion ? 0.3 : 1

  const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, maxRadius * 0.74)
  glow.addColorStop(0, `rgba(218,250,255,${0.13 + warp * 0.3})`)
  glow.addColorStop(0.09, `rgba(61,211,255,${0.08 + warp * 0.24})`)
  glow.addColorStop(0.34, `rgba(12,55,88,${0.08 + warp * 0.12})`)
  glow.addColorStop(0.72, 'rgba(3,12,27,0.12)')
  glow.addColorStop(1, 'rgba(0,0,0,0.92)')
  context.fillStyle = glow
  context.fillRect(0, 0, width, height)

  context.save()
  context.globalCompositeOperation = 'screen'
  for (let stream = 0; stream < 9; stream += 1) {
    const phaseOffset = stream / 9
    const angle = phaseOffset * Math.PI * 2 + progress * (0.32 + stream * 0.006)
    const reach = maxRadius * (0.38 + stream % 3 * 0.12)
    const startRadius = 26 + warp * 22
    context.strokeStyle = stream % 3 === 0
      ? `rgba(252,211,158,${warp * 0.15})`
      : `rgba(76,217,255,${warp * 0.1})`
    context.lineWidth = 0.6 + warp * 1.1
    context.beginPath()
    context.moveTo(centerX + Math.cos(angle) * startRadius, centerY + Math.sin(angle) * startRadius * 0.52)
    context.bezierCurveTo(
      centerX + Math.cos(angle + 0.38) * reach * 0.28,
      centerY + Math.sin(angle + 0.38) * reach * 0.13,
      centerX + Math.cos(angle + 0.12) * reach * 0.7,
      centerY + Math.sin(angle + 0.12) * reach * 0.44,
      centerX + Math.cos(angle) * reach,
      centerY + Math.sin(angle) * reach * 0.67,
    )
    context.stroke()
  }
  context.restore()

  context.save()
  context.globalCompositeOperation = 'lighter'
  particles.forEach((particle, index) => {
    const travel = (particle.depth + progress * (2.2 + particle.speed * 4.5) * speed) % 1
    const radial = Math.pow(travel, 2.32) * maxRadius
    const stretch = 2 + (elevation * 8 + warp * (52 + particle.speed * 112)) * travel
    const angle = particle.angle + Math.sin(progress * 5 + particle.twist) * 0.024 * warp + warp * particle.vortex
    const cosine = Math.cos(angle)
    const sine = Math.sin(angle)
    const x = centerX + cosine * radial * particle.lane
    const y = centerY + sine * radial * 0.69
    const previousX = centerX + cosine * Math.max(0, radial - stretch)
    const previousY = centerY + sine * Math.max(0, radial - stretch) * 0.72
    const opacity = Math.min(0.96, 0.08 + travel * 0.8) * (1 - arrival * 0.58)
    const primary = particle.warm ? `rgba(255,219,158,${opacity})` : `rgba(156,232,255,${opacity})`
    if (index % 17 === 0 && warp > 0.08) {
      context.strokeStyle = `rgba(255,85,180,${opacity * warp * 0.22})`
      context.lineWidth = particle.width * 1.45
      context.beginPath()
      context.moveTo(previousX - 3.5 * warp, previousY)
      context.lineTo(x - 1.5 * warp, y)
      context.stroke()
      context.strokeStyle = `rgba(65,235,255,${opacity * warp * 0.28})`
      context.beginPath()
      context.moveTo(previousX + 3.5 * warp, previousY)
      context.lineTo(x + 1.5 * warp, y)
      context.stroke()
    }
    context.strokeStyle = primary
    context.lineWidth = particle.width + warp * particle.width * 1.8
    context.beginPath()
    context.moveTo(previousX, previousY)
    context.lineTo(x, y)
    context.stroke()
    if (travel > 0.78) {
      context.fillStyle = primary
      context.beginPath()
      context.arc(x, y, particle.width * (0.55 + warp * 0.5), 0, Math.PI * 2)
      context.fill()
    }
  })
  context.restore()

  const ringProgress = (progress * 4.4) % 1
  for (let ring = 0; ring < 6; ring += 1) {
    const ringPhase = (ringProgress + ring / 6) % 1
    const radius = 22 + ringPhase * maxRadius * (0.24 + warp * 0.31)
    context.strokeStyle = ring % 3 === 0
      ? `rgba(255,219,160,${(1 - ringPhase) * warp * 0.2})`
      : `rgba(95,225,255,${(1 - ringPhase) * (0.14 + warp * 0.42)})`
    context.lineWidth = 0.7 + warp * 1.7
    context.beginPath()
    context.ellipse(centerX, centerY, radius, radius * (0.28 + arrival * 0.08), 0, 0, Math.PI * 2)
    context.stroke()
  }

  const coreRadius = 34 + warp * 72
  const core = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, coreRadius)
  core.addColorStop(0, `rgba(255,255,255,${0.74 + warp * 0.2})`)
  core.addColorStop(0.08, `rgba(145,239,255,${0.48 + warp * 0.3})`)
  core.addColorStop(0.34, `rgba(42,182,255,${0.16 + warp * 0.18})`)
  core.addColorStop(1, 'rgba(12,42,84,0)')
  context.fillStyle = core
  context.fillRect(centerX - coreRadius, centerY - coreRadius, coreRadius * 2, coreRadius * 2)

  if (arrival > 0) {
    const destinationGlow = context.createLinearGradient(0, height, 0, height * 0.35)
    destinationGlow.addColorStop(0, destinationColor)
    destinationGlow.addColorStop(0.32, `${destinationColor}66`)
    destinationGlow.addColorStop(1, 'rgba(0,0,0,0)')
    context.globalAlpha = Math.min(0.62, arrival * 0.7)
    context.fillStyle = destinationGlow
    context.fillRect(0, height * 0.35, width, height * 0.65)
    context.globalAlpha = 1
    context.strokeStyle = `rgba(220,248,255,${arrival * 0.42})`
    context.lineWidth = 1.2
    context.beginPath()
    context.ellipse(width * 0.5, height * 1.08, width * 0.72, height * 0.42, 0, Math.PI * 1.08, Math.PI * 1.92)
    context.stroke()
  }
}

export function ObserverTransitOverlay() {
  const transit = useSolarStore((state) => state.observerTransit)
  const setPhase = useSolarStore((state) => state.setObserverTransitPhase)
  const commitDestination = useSolarStore((state) => state.commitObserverTransitDestination)
  const finishTransit = useSolarStore((state) => state.finishObserverTransit)
  const audioEnabled = useSolarStore((state) => state.audioEnabled)
  const setAudioEnabled = useSolarStore((state) => state.setAudioEnabled)
  const canvasRef = useRef(null)
  const progressRef = useRef(null)
  const [displayPhase, setDisplayPhase] = useState('elevating')
  const phaseRef = useRef('elevating')
  const destinations = useMemo(() => ({
    from: observerLocationById(transit.fromId),
    to: observerLocationById(transit.toId),
  }), [transit.fromId, transit.toId])
  const particles = useMemo(() => Array.from({ length: 420 }, (_, index) => ({
    angle: seeded(index, 1) * Math.PI * 2,
    depth: seeded(index, 2),
    speed: 0.35 + seeded(index, 3) * 0.95,
    width: 0.45 + seeded(index, 4) * 1.2,
    twist: seeded(index, 5) * Math.PI * 2,
    lane: 0.84 + seeded(index, 6) * 0.24,
    vortex: (seeded(index, 7) - 0.5) * 0.08,
    warm: seeded(index, 8) > 0.88,
  })), [])

  useEffect(() => {
    if (!transit.active || !canvasRef.current || !destinations.to) return undefined
    const canvas = canvasRef.current
    const context = canvas.getContext('2d', { alpha: false })
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = reducedMotion ? 2600 : 6700
    const revealDuration = reducedMotion ? 450 : 1400
    const startedAt = performance.now()
    let animationFrame = 0
    let committed = false
    let revealStartedAt = 0
    let lastWidth = 0
    let lastHeight = 0
    phaseRef.current = 'elevating'
    setDisplayPhase('elevating')
    setPhase('elevating')
    document.documentElement.dataset.observerTransit = 'elevating'

    const render = (now) => {
      const elapsed = now - startedAt
      const progress = Math.min(1, elapsed / duration)
      const nextPhase = phaseForProgress(progress)
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75)
      const width = Math.max(1, Math.floor(canvas.clientWidth * pixelRatio))
      const height = Math.max(1, Math.floor(canvas.clientHeight * pixelRatio))
      if (width !== lastWidth || height !== lastHeight) {
        canvas.width = width
        canvas.height = height
        lastWidth = width
        lastHeight = height
      }
      drawTransitFrame(context, width, height, progress, particles, destinations.to.horizonColor ?? '#55c8ff', reducedMotion)
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${progress.toFixed(4)})`

      if (!revealStartedAt && nextPhase !== phaseRef.current) {
        phaseRef.current = nextPhase
        setDisplayPhase(nextPhase)
        setPhase(nextPhase)
        document.documentElement.dataset.observerTransit = nextPhase
      }
      if (!committed && progress >= 0.58) {
        committed = true
        commitDestination()
      }
      const ready = useSolarStore.getState().observerSceneReady
      if (!revealStartedAt && progress >= 1 && (ready || elapsed > duration + 5000)) {
        revealStartedAt = now
        phaseRef.current = 'revealing'
        setDisplayPhase('revealing')
        setPhase('revealing')
        document.documentElement.dataset.observerTransit = 'revealing'
      }
      if (revealStartedAt && now - revealStartedAt >= revealDuration) {
        finishTransit()
        delete document.documentElement.dataset.observerTransit
        return
      }
      animationFrame = window.requestAnimationFrame(render)
    }
    animationFrame = window.requestAnimationFrame(render)
    return () => {
      window.cancelAnimationFrame(animationFrame)
      delete document.documentElement.dataset.observerTransit
    }
  }, [commitDestination, destinations.to, finishTransit, particles, setPhase, transit.active])

  if (!transit.active || !destinations.from || !destinations.to) return null
  const labels = {
    elevating: ['Departure burn', `Climbing above ${destinations.from.name}`],
    warping: ['Interstellar transit', `Folding the route to ${destinations.to.name}`],
    arriving: ['Atmospheric insertion', `Descending toward ${destinations.to.name}`],
    revealing: ['Arrival complete', `Welcome to ${destinations.to.name}`],
  }
  return <div className="observer-transit-overlay pointer-events-auto fixed inset-0 z-[95] overflow-hidden bg-[#01040b]" data-observer-transit={displayPhase} role="status" aria-live="polite" aria-label={`Traveling from ${destinations.from.name} to ${destinations.to.name}`}>
    <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0,transparent_24%,rgba(0,5,14,.34)_58%,rgba(0,2,8,.94)_100%)]" />
    <div className="observer-transit-scan absolute inset-0 opacity-30" aria-hidden="true" />
    <div className="observer-transit-chromatic absolute inset-0" aria-hidden="true" />
    <div className="observer-transit-flare absolute left-1/2 top-1/2" aria-hidden="true" />
    <div className="observer-transit-horizon" aria-hidden="true" />
    <button type="button" onClick={() => setAudioEnabled(!audioEnabled)} aria-pressed={audioEnabled} className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center border border-cyan-300/24 bg-[#020913]/72 text-cyan-100/58 backdrop-blur-xl transition hover:border-cyan-200/55 hover:text-white" aria-label={audioEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}>{audioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}</button>
    <div className="absolute left-1/2 top-1/2 h-[min(48vw,560px)] w-[min(48vw,560px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-200/12 shadow-[0_0_90px_rgba(79,216,255,.12),inset_0_0_90px_rgba(79,216,255,.08)]" aria-hidden="true" />
    <div className="absolute inset-x-0 top-[11%] text-center">
      <p className="text-[9px] uppercase tracking-[.55em] text-cyan-200/58">Observer transit network</p>
      <div className="mx-auto mt-3 flex w-[min(620px,calc(100vw-2rem))] items-center gap-4 text-[10px] uppercase tracking-[.2em]"><span className="flex-1 text-right text-cyan-100/48">{destinations.from.name}</span><span className="h-px flex-[1.6] bg-gradient-to-r from-cyan-300/10 via-cyan-200/80 to-cyan-300/10 shadow-[0_0_12px_rgba(103,232,249,.45)]" /><span className="flex-1 text-left text-cyan-50">{destinations.to.name}</span></div>
    </div>
    <div className="absolute inset-x-0 bottom-[12%] text-center">
      <p className="text-[10px] uppercase tracking-[.42em] text-cyan-300/75">{labels[displayPhase][0]}</p>
      <p className="mt-3 text-lg font-light tracking-[.16em] text-white/90">{labels[displayPhase][1]}</p>
      <div className="mx-auto mt-5 h-px w-[min(420px,60vw)] overflow-hidden bg-cyan-300/12"><span ref={progressRef} className="observer-transit-progress block h-full origin-left bg-gradient-to-r from-cyan-400 via-white to-amber-200 shadow-[0_0_12px_rgba(103,232,249,.7)]" /></div>
    </div>
  </div>
}
