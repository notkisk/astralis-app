import { useEffect } from 'react'
import { BookOpen, Bot, CheckCircle2, ChevronLeft, ChevronRight, EyeOff, Layers3, MousePointer2, X, XCircle } from 'lucide-react'
import { getSceneObject } from '../../data/sceneObjectCatalog'
import { executeSceneTool } from '../../systems/sceneTools/sceneToolRuntime'
import { useSolarStore } from '../../store/useSolarStore'

const lessonChaptersFor = (object) => {
  if (object?.objectType === 'star') return [
    { id: 'structure', label: 'Structure', title: 'Scale and stellar body', description: 'Compare the visible stellar surface with its true radius and nested zones of influence.', cue: 'Cyan shells trace the star and its surrounding influence zones.', inquiry: 'How does this star’s radius compare with the Sun?' },
    { id: 'energy', label: 'Energy', title: 'Energy leaves the core', description: 'Follow an animated photon pathway from fusion-powered interior to radiating surface.', cue: 'The bright moving point follows the simplified energy pathway.', inquiry: 'Why does a hotter photosphere appear a different color?' },
    { id: 'climate', label: 'Climate', title: 'The liquid-water band', description: 'Inspect how luminosity shifts the simplified orbital region where temperate flux is possible.', cue: 'The green ring marks a luminosity-based temperate-flux estimate.', inquiry: 'What additional conditions are needed for true habitability?' },
  ]
  if (object?.objectType === 'planet' || object?.objectType === 'moon') return [
    { id: 'geometry', label: 'Geometry', title: 'Read the rotating world', description: 'See the spin axis, day-night boundary, and the scale of the modeled globe.', cue: 'The cyan loop follows the equator; the gold half-ring is the day–night boundary.', inquiry: 'Which feature stays fixed while the world rotates?' },
    { id: 'atmosphere', label: 'Air', title: 'Atmosphere as a system', description: 'Reveal the atmospheric shell and how it mediates incoming and outgoing energy.', cue: 'The translucent cyan shell represents the modeled atmosphere.', inquiry: 'How would this view change for an airless world?' },
    { id: 'seasons', label: 'Seasons', title: 'Tilt changes illumination', description: 'Connect axial tilt to changing solar angle instead of distance alone.', cue: 'The tilted gold axis controls the seasonal illumination angle.', inquiry: 'Why is distance from the Sun not the main cause of seasons on Earth?' },
  ]
  return [
    { id: 'composition', label: 'Matter', title: 'What the structure contains', description: 'Separate luminous material, dust, stars, and the compressed visual boundary.', cue: 'Points and shells separate the model’s main material components.', inquiry: 'Which component is emitting light, and which is absorbing or scattering it?' },
    { id: 'scale', label: 'Scale', title: 'From view to physical extent', description: 'Use the boundary guide to distinguish display enlargement from catalog distance.', cue: 'The dashed boundary is a scale guide, not a hard physical edge.', inquiry: 'Which measurements remain literal when the display geometry is compressed?' },
    { id: 'evolution', label: 'Change', title: 'How this object evolves', description: 'Trace the forces and motion that reshape the object over astronomical time.', cue: 'The animated field is a conceptual time cue, not real-time motion.', inquiry: 'Which force most strongly shapes this object over long periods?' },
  ]
}

export function SceneToolOverlay() {
  const pending = useSolarStore((state) => state.pendingSceneAction)
  const completion = useSolarStore((state) => state.pendingSceneCompletion)
  const result = useSolarStore((state) => state.sceneToolResult)
  const cancel = useSolarStore((state) => state.cancelPendingSceneAction)
  const clearCompletion = useSolarStore((state) => state.clearPendingSceneCompletion)
  const dismiss = useSolarStore((state) => state.dismissSceneToolResult)
  const overlays = useSolarStore((state) => state.sceneOverlays)
  const clearOverlays = useSolarStore((state) => state.clearSceneOverlays)
  const removeOverlay = useSolarStore((state) => state.removeSceneOverlay)
  const upsertSceneOverlay = useSolarStore((state) => state.upsertSceneOverlay)
  const queueAiPrompt = useSolarStore((state) => state.queueAiPrompt)
  const educational = overlays.find((overlay) => overlay.type === 'educational-explain')
  const auxiliaryOverlays = overlays.filter((overlay) => overlay.type !== 'educational-explain')
  const educationalObject = educational ? getSceneObject(educational.targetIds[0]) : null
  const chapters = lessonChaptersFor(educationalObject)
  const chapterIndex = Math.max(0, chapters.findIndex((chapter) => chapter.id === educational?.metadata?.chapter))
  const chapter = chapters[chapterIndex]
  const selectChapter = (index) => {
    if (!educational) return
    const nextChapter = chapters[(index + chapters.length) % chapters.length]
    upsertSceneOverlay({ ...educational, metadata: { ...(educational.metadata ?? {}), chapter: nextChapter.id } })
  }

  const overlayLabel = (overlay) => {
    const names = overlay.targetIds.map((id) => getSceneObject(id)?.name ?? id)
    const type = String(overlay.type).replace(/-/g, ' ')
    return `${type} · ${names.join(' → ')}`
  }

  useEffect(() => {
    if (!completion) return
    const tool = completion.action.type === 'measure' ? 'showMeasurement' : completion.action.type === 'light-time' ? 'showLightTravelTime' : 'compareSizes'
    executeSceneTool(tool, { fromId: completion.action.sourceId, toId: completion.targetId })
    clearCompletion()
  }, [clearCompletion, completion])

  useEffect(() => {
    if (!pending) return undefined
    const onKey = (event) => { if (event.key === 'Escape') cancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cancel, pending])

  useEffect(() => {
    if (!result || result.kind === 'measurement' || result.kind === 'comparison' || !result.success) return undefined
    const timeout = window.setTimeout(dismiss, 5200)
    return () => window.clearTimeout(timeout)
  }, [dismiss, result])

  return (
    <>
      {pending && <div data-ui-surface className="pointer-events-auto absolute left-1/2 top-6 z-40 flex -translate-x-1/2 items-center gap-3 border border-cyan-200/45 bg-[#03101b]/94 px-4 py-3 text-cyan-50 shadow-[0_0_32px_rgba(79,216,255,.14)] backdrop-blur-xl"><MousePointer2 size={17} className="animate-pulse text-cyan-200" /><div><p className="text-[9px] uppercase tracking-[0.3em] text-cyan-300/65">Second Target Required</p><p className="mt-1 text-xs text-white">{pending.prompt}</p></div><button type="button" onClick={cancel} className="ml-3 border border-cyan-300/20 p-1.5 text-cyan-100/60 hover:text-white" aria-label="Cancel pending action"><X size={14} /></button></div>}
      {result && <div data-ui-surface className={`pointer-events-auto absolute left-1/2 top-20 z-40 w-[min(350px,calc(100vw-2rem))] -translate-x-1/2 border bg-[#030a12]/96 p-3 text-cyan-50 shadow-[0_20px_64px_rgba(0,0,0,.56)] backdrop-blur-xl ${result.success ? 'border-cyan-300/35' : 'border-rose-300/35'}`}>
        <div className="flex items-start gap-3">{result.success ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-cyan-300" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-rose-300" />}<div className="min-w-0 flex-1"><p className="text-[9px] uppercase tracking-[0.28em] text-cyan-300/60">Scene Tool Result</p><p className="mt-2 text-sm leading-6 text-white/82">{result.message}</p></div><button type="button" onClick={dismiss} className="text-cyan-100/45 hover:text-white" aria-label="Dismiss result"><X size={15} /></button></div>
      </div>}
      {overlays.length > 0 && <aside data-ui-surface data-visual-lesson={educational ? 'active' : 'inactive'} className="scene-visualization-controller pointer-events-auto absolute z-30 w-[min(276px,calc(100vw-2rem))] overflow-hidden border border-cyan-300/22 bg-[#020a13]/95 text-cyan-50 shadow-[0_18px_52px_rgba(0,0,0,.52),0_0_22px_rgba(79,216,255,.07)] backdrop-blur-xl">
        {educational && chapter ? <>
          <header className="border-b border-cyan-300/12 bg-[linear-gradient(120deg,rgba(66,218,255,.08),transparent_68%)] px-3 py-3">
            <div className="flex items-center gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center border border-cyan-300/25 bg-cyan-300/[0.055] text-cyan-200"><BookOpen size={12} /></span><div className="min-w-0 flex-1"><p className="text-[8px] uppercase tracking-[0.18em] text-cyan-300/58">Interactive visual lesson</p><h3 className="mt-0.5 truncate text-[11px] font-medium uppercase tracking-[0.1em] text-white">{educationalObject?.name}</h3></div><span className="font-mono text-[8px] tabular-nums text-cyan-100/42">{String(chapterIndex + 1).padStart(2, '0')}/{String(chapters.length).padStart(2, '0')}</span><button type="button" onClick={() => removeOverlay(educational.id)} className="flex h-6 w-6 items-center justify-center text-cyan-100/38 transition hover:bg-cyan-300/8 hover:text-white" aria-label="Close visual lesson"><X size={12} /></button></div>
            <div className="mt-2.5 flex gap-1" aria-hidden="true">{chapters.map((item, index) => <span key={item.id} className={`h-px flex-1 transition-[background-color,box-shadow] duration-300 ${index === chapterIndex ? 'bg-cyan-100 shadow-[0_0_6px_rgba(100,225,255,.72)]' : index < chapterIndex ? 'bg-cyan-400/38' : 'bg-white/10'}`} />)}</div>
          </header>
          <section className="p-3">
            <div className="grid grid-cols-3 gap-1" role="tablist" aria-label={`${educationalObject?.name} visual lesson chapters`}>{chapters.map((item, index) => <button key={item.id} type="button" role="tab" aria-selected={index === chapterIndex} onClick={() => selectChapter(index)} className={`group relative flex min-h-9 min-w-0 items-center justify-center overflow-hidden border px-1.5 py-1.5 text-center transition-[color,background-color,border-color,box-shadow] duration-300 ${index === chapterIndex ? 'border-cyan-200/42 bg-cyan-300/[0.09] text-white shadow-[inset_0_0_12px_rgba(67,220,255,.055),0_0_10px_rgba(67,220,255,.05)]' : 'border-white/[0.065] text-cyan-100/42 hover:border-cyan-300/20 hover:bg-cyan-300/[0.025] hover:text-cyan-50'}`}><span className="truncate text-[8px] font-medium uppercase leading-none tracking-[0.08em]">{item.label}</span>{index === chapterIndex && <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-px bg-cyan-100 shadow-[0_0_7px_rgba(100,225,255,.72)]" />}</button>)}</div>
            <div key={chapter.id} className="mt-3 animate-[context-in_.22s_cubic-bezier(.22,1,.36,1)] border-l border-cyan-300/42 bg-cyan-300/[0.018] py-1.5 pl-2.5 pr-1"><p className="text-[10px] font-medium leading-4 tracking-[0.025em] text-cyan-50">{chapter.title}</p><p className="mt-1 text-[9px] leading-4 text-cyan-100/58">{chapter.description}</p></div>
            <div className="mt-2 border border-cyan-300/12 bg-black/15 px-2.5 py-2"><p className="text-[7px] uppercase tracking-[0.15em] text-cyan-300/55">Visible in scene</p><p className="mt-1 text-[8px] leading-4 text-cyan-50/62">{chapter.cue}</p><p className="mt-1.5 text-[8px] leading-4 text-cyan-100/48"><span className="text-cyan-200/72">Try it:</span> {chapter.inquiry}</p></div>
            <div className="mt-2.5 flex items-center gap-1"><button type="button" onClick={() => selectChapter(chapterIndex - 1)} className="flex h-7 w-8 items-center justify-center border border-cyan-300/16 text-cyan-100/48 transition hover:border-cyan-200/42 hover:text-white" aria-label="Previous lesson chapter"><ChevronLeft size={12} /></button><button type="button" onClick={() => selectChapter(chapterIndex + 1)} className="flex h-7 w-8 items-center justify-center border border-cyan-300/16 text-cyan-100/48 transition hover:border-cyan-200/42 hover:text-white" aria-label="Next lesson chapter"><ChevronRight size={12} /></button><button type="button" onClick={() => queueAiPrompt({ objectId: educationalObject?.id, question: `Teach me the ${chapter.label.toLowerCase()} chapter for ${educationalObject?.name}, using the visible scene annotations.` })} className="ml-auto flex h-7 items-center gap-1.5 border border-cyan-300/18 px-2 text-[8px] uppercase tracking-[0.09em] text-cyan-100/52 transition hover:border-cyan-200/44 hover:bg-cyan-300/[0.055] hover:text-white"><Bot size={10} />Ask AI</button></div>
          </section>
          {auxiliaryOverlays.length > 0 && <div className="border-t border-cyan-300/10 px-2 py-1.5"><p className="px-1 text-[7px] uppercase tracking-[0.16em] text-cyan-100/30">Other layers · {auxiliaryOverlays.length}</p>{auxiliaryOverlays.map((overlay) => <div key={overlay.id} className="mt-1 flex items-center gap-2 px-1 py-1"><span className="min-w-0 flex-1 truncate text-[7px] uppercase tracking-[0.1em] text-cyan-50/48">{overlayLabel(overlay)}</span><button type="button" onClick={() => removeOverlay(overlay.id)} className="text-cyan-100/32 transition hover:text-white" aria-label={`Hide ${overlayLabel(overlay)}`}><EyeOff size={10} /></button></div>)}</div>}
        </> : <>
          <div className="flex items-center justify-between border-b border-cyan-300/12 px-2.5 py-2"><span className="flex items-center gap-2 text-[8px] uppercase tracking-[0.17em] text-cyan-200/68"><Layers3 size={11} />Active layers <strong className="font-mono text-cyan-50">{overlays.length}</strong></span><button type="button" onClick={clearOverlays} className="text-[7px] uppercase tracking-[0.13em] text-cyan-100/42 transition hover:text-white">Clear all</button></div>
          <div className="max-h-36 space-y-1 overflow-y-auto p-1.5 [scrollbar-color:rgba(79,216,255,.3)_transparent]">{overlays.map((overlay) => <div key={overlay.id} className="flex items-center gap-2 border border-cyan-300/9 bg-white/[0.02] px-2 py-1.5"><span className="min-w-0 flex-1 truncate text-[8px] uppercase tracking-[0.1em] text-cyan-50/66">{overlayLabel(overlay)}</span><button type="button" onClick={() => removeOverlay(overlay.id)} className="flex shrink-0 items-center gap-1 border border-cyan-300/15 px-1.5 py-1 text-[7px] uppercase tracking-[0.1em] text-cyan-100/48 transition hover:border-cyan-200/42 hover:text-white"><EyeOff size={9} />Hide</button></div>)}</div>
        </>}
      </aside>}
    </>
  )
}
