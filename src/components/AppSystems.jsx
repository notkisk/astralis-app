import { useEffect, useRef } from 'react'
import { preloadSceneAssets } from '../services/assetPreloader'
import { useSolarStore } from '../store/useSolarStore'

export function UIInteractionGuard() {
  const setUiInteracting = useSolarStore((state) => state.setUiInteracting)

  useEffect(() => {
    let pointerActive = false
    let formFocusActive = false
    let wheelTimer
    const publish = () => setUiInteracting(pointerActive || formFocusActive)
    const isUiTarget = (target) => target instanceof Element && Boolean(target.closest('button, input, select, textarea, [data-ui-surface]'))
    const isFormTarget = (target) => target instanceof Element && Boolean(target.closest('input, select, textarea'))
    const onPointerDown = (event) => {
      pointerActive = isUiTarget(event.target)
      publish()
    }
    const onPointerEnd = () => {
      pointerActive = false
      publish()
    }
    const onFocusIn = (event) => {
      formFocusActive = isFormTarget(event.target)
      publish()
    }
    const onFocusOut = () => {
      formFocusActive = false
      publish()
    }
    const resetInteraction = () => {
      pointerActive = false
      if (document.visibilityState === 'hidden') formFocusActive = false
      window.clearTimeout(wheelTimer)
      publish()
    }
    const onWheel = (event) => {
      if (!isUiTarget(event.target)) return
      pointerActive = true
      publish()
      window.clearTimeout(wheelTimer)
      wheelTimer = window.setTimeout(() => {
        pointerActive = false
        publish()
      }, 140)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('pointerup', onPointerEnd, true)
    window.addEventListener('pointercancel', onPointerEnd, true)
    document.addEventListener('focusin', onFocusIn, true)
    document.addEventListener('focusout', onFocusOut, true)
    document.addEventListener('wheel', onWheel, { capture: true, passive: true })
    window.addEventListener('blur', resetInteraction)
    document.addEventListener('visibilitychange', resetInteraction)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointerup', onPointerEnd, true)
      window.removeEventListener('pointercancel', onPointerEnd, true)
      document.removeEventListener('focusin', onFocusIn, true)
      document.removeEventListener('focusout', onFocusOut, true)
      document.removeEventListener('wheel', onWheel, true)
      window.removeEventListener('blur', resetInteraction)
      document.removeEventListener('visibilitychange', resetInteraction)
      window.clearTimeout(wheelTimer)
      setUiInteracting(false)
    }
  }, [setUiInteracting])

  return null
}

export function SceneTransitionManager() {
  const transition = useSolarStore((state) => state.sceneTransition)
  const beginFadeOut = useSolarStore((state) => state.beginSceneFadeOut)
  const commit = useSolarStore((state) => state.commitSceneTransition)
  const beginFadeIn = useSolarStore((state) => state.beginSceneFadeIn)
  const finish = useSolarStore((state) => state.finishSceneTransition)

  useEffect(() => {
    if (transition.phase !== 'preloading') return undefined
    let cancelled = false
    preloadSceneAssets(transition.to).finally(() => {
      if (!cancelled) beginFadeOut()
    })
    return () => { cancelled = true }
  }, [beginFadeOut, transition.phase, transition.to])

  useEffect(() => {
    if (transition.phase !== 'fading-out') return undefined
    const timer = window.setTimeout(commit, 420)
    return () => window.clearTimeout(timer)
  }, [commit, transition.phase])

  useEffect(() => {
    if (transition.phase !== 'switching') return undefined
    const timer = window.setTimeout(beginFadeIn, 110)
    return () => window.clearTimeout(timer)
  }, [beginFadeIn, transition.phase])

  useEffect(() => {
    if (transition.phase !== 'fading-in') return undefined
    const timer = window.setTimeout(finish, 620)
    return () => window.clearTimeout(timer)
  }, [finish, transition.phase])

  const active = transition.phase !== 'idle'
  const opaque = transition.phase === 'fading-out' || transition.phase === 'switching'
  return <div
    className={`pointer-events-none absolute inset-0 z-[60] flex items-center justify-center bg-[#01040a] transition-opacity ${active ? 'visible' : 'invisible'} ${opaque ? 'opacity-100 duration-[420ms]' : 'opacity-0 duration-[620ms]'}`}
    aria-hidden="true"
  >
    {transition.phase === 'switching' && <div className="border-y border-cyan-300/16 px-8 py-4 text-center"><p className="text-[9px] uppercase tracking-[0.38em] text-cyan-300/60">Navigation transfer</p><p className="mt-2 text-sm uppercase tracking-[0.22em] text-cyan-50/78">{transition.to.replace('-', ' ')}</p></div>}
  </div>
}

export function AmbientAudioSynth() {
  const enabled = useSolarStore((state) => state.audioEnabled)
  const volume = useSolarStore((state) => state.audioVolume)
  const graphRef = useRef(null)

  useEffect(() => {
    if (!enabled) {
      if (graphRef.current) {
        const { context, master, oscillators } = graphRef.current
        master.gain.cancelScheduledValues(context.currentTime)
        master.gain.linearRampToValueAtTime(0, context.currentTime + 0.7)
        window.setTimeout(() => {
          oscillators.forEach((oscillator) => { try { oscillator.stop() } catch {} })
          context.close()
        }, 760)
        graphRef.current = null
      }
      return undefined
    }

    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext || graphRef.current) return undefined
    const context = new AudioContext()
    const master = context.createGain()
    const filter = context.createBiquadFilter()
    const compressor = context.createDynamicsCompressor()
    filter.type = 'lowpass'
    filter.frequency.value = 720
    filter.Q.value = 0.7
    compressor.threshold.value = -24
    compressor.ratio.value = 5
    master.gain.value = 0
    master.connect(filter).connect(compressor).connect(context.destination)
    const frequencies = [55, 82.41, 110]
    const oscillators = frequencies.map((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = index === 1 ? 'triangle' : 'sine'
      oscillator.frequency.value = frequency
      oscillator.detune.value = index === 2 ? -7 : index * 4
      gain.gain.value = [0.34, 0.16, 0.08][index]
      oscillator.connect(gain).connect(master)
      oscillator.start()
      return oscillator
    })
    context.resume()
    master.gain.linearRampToValueAtTime(volume * 0.12, context.currentTime + 1.4)
    graphRef.current = { context, master, oscillators }
    return undefined
  }, [enabled, volume])

  useEffect(() => {
    const graph = graphRef.current
    if (!graph) return
    graph.master.gain.cancelScheduledValues(graph.context.currentTime)
    graph.master.gain.linearRampToValueAtTime(volume * 0.12, graph.context.currentTime + 0.22)
  }, [volume])

  useEffect(() => () => {
    const graph = graphRef.current
    if (!graph) return
    graph.oscillators.forEach((oscillator) => { try { oscillator.stop() } catch {} })
    graph.context.close()
  }, [])

  return null
}
