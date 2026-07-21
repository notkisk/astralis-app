import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bot, Check, Circle, CircleStop, CornerDownLeft, RefreshCw, SendHorizontal, Sparkles, TriangleAlert, X } from 'lucide-react'
import { askMissionAssistant } from '../../services/ai/qwenClient'
import { executeAiSceneActionPlan } from '../../services/ai/aiScenePlanner'
import { buildAiExplorationContext } from '../../services/ai/aiContext'
import { useSolarStore } from '../../store/useSolarStore'

const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds))
let messageSequence = 0
const createMessageId = (role) => `${role}-${Date.now()}-${messageSequence++}`

function AnimatedAssistantText({ text }) {
  const [visible, setVisible] = useState('')

  useEffect(() => {
    setVisible('')
    let index = 0
    const step = Math.max(2, Math.ceil(text.length / 100))
    const timer = window.setInterval(() => {
      index = Math.min(text.length, index + step)
      setVisible(text.slice(0, index))
      if (index >= text.length) window.clearInterval(timer)
    }, 18)
    return () => window.clearInterval(timer)
  }, [text])

  return <p className="whitespace-pre-wrap text-[13px] leading-6 text-cyan-50/82">{visible}<span className={visible.length < text.length ? 'ml-0.5 inline-block h-3.5 w-px animate-pulse bg-cyan-200' : 'hidden'} /></p>
}

function ProcessingState({ subject }) {
  const [stage, setStage] = useState(0)
  const stages = [`Analyzing ${subject}...`, 'Retrieving contextual telemetry...', 'Forming concise response...']
  useEffect(() => {
    const timer = window.setInterval(() => setStage((current) => Math.min(stages.length - 1, current + 1)), 380)
    return () => window.clearInterval(timer)
  }, [stages.length])
  return <div className="border border-cyan-300/18 bg-cyan-300/[0.035] p-4 font-mono">
    <div className="flex items-center justify-between text-[9px] uppercase tracking-[0.22em]"><span className="text-cyan-300">Science Assistant</span><span className="flex items-center gap-2 text-emerald-200/75"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />Online</span></div>
    <div className="mt-4 space-y-2">{stages.map((item, index) => <p key={item} className={`text-[10px] uppercase tracking-[0.13em] transition duration-300 ${index <= stage ? 'text-cyan-50/75' : 'text-cyan-100/20'}`}><span className="mr-2 text-cyan-300/60">{index < stage ? '•' : index === stage ? '›' : '·'}</span>{item}</p>)}</div>
  </div>
}

function ActionProgress({ progress, running, onCancel }) {
  if (!progress.length) return null
  return <section className="border border-amber-200/22 bg-amber-200/[0.035] p-4">
    <div className="flex items-center justify-between gap-3"><div><p className="text-[9px] uppercase tracking-[0.24em] text-amber-200/72">Visual Action Sequence</p><p className="mt-1 text-[10px] text-amber-50/45">Validated scene tools only</p></div>{running && <button type="button" onClick={onCancel} className="flex items-center gap-2 border border-rose-200/25 px-2.5 py-2 text-[9px] uppercase tracking-[0.12em] text-rose-100/80 transition hover:bg-rose-200/10"><CircleStop size={12} />Stop</button>}</div>
    <div className="mt-4 space-y-2">{progress.map((item) => {
      const Icon = item.status === 'complete' ? Check : item.status === 'failed' ? TriangleAlert : item.status === 'cancelled' ? X : Circle
      return <div key={item.id} className={`flex items-start gap-3 border-l px-3 py-2 text-[11px] transition ${item.status === 'running' ? 'border-cyan-200 bg-cyan-300/[0.055] text-cyan-50' : item.status === 'complete' ? 'border-emerald-300/60 text-emerald-100/75' : item.status === 'failed' ? 'border-rose-300/60 text-rose-100/75' : 'border-white/10 text-cyan-100/38'}`}><Icon size={12} className={item.status === 'running' ? 'mt-0.5 animate-pulse text-cyan-200' : 'mt-0.5'} /><div><p>{item.label}</p>{item.result?.message && <p className="mt-1 text-[9px] leading-4 opacity-60">{item.result.message}</p>}</div></div>
    })}</div>
  </section>
}

function Message({ message }) {
  if (message.role === 'user') return <div className="ml-6 border-r-2 border-cyan-300/45 bg-cyan-300/[0.06] px-3 py-2.5 text-right"><p className="text-[8px] uppercase tracking-[0.15em] text-cyan-300/56">Operator</p><p className="mt-1.5 text-[12px] leading-5 text-white/86">{message.text}</p></div>
  return <div className="mr-3 border-l-2 border-cyan-300/48 bg-black/25 px-3 py-2.5"><div className="mb-2 flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-[8px] uppercase tracking-[0.16em] text-cyan-300/70"><Bot size={11} />Astra Science</span><span className="text-[8px] uppercase tracking-[0.12em] text-cyan-100/28">{message.source}</span></div><AnimatedAssistantText text={message.text} /></div>
}

export function AiChatPanel({ context, suggestions = [], onClose, compact = false }) {
  const queuedPrompt = useSolarStore((state) => state.aiPromptRequest)
  const consumePrompt = useSolarStore((state) => state.consumeAiPromptRequest)
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState([])
  const [actionsRunning, setActionsRunning] = useState(false)
  const [lastRequest, setLastRequest] = useState(null)
  const scrollRef = useRef(null)
  const actionController = useRef(null)
  const planStartTimer = useRef(0)
  const mountedRef = useRef(false)
  const handledPromptIds = useRef(new Set())
  const contextId = context.object?.id ?? 'solar-system'
  const contextScopeId = `${contextId}:${context.viewMode}`
  const subject = context.object?.name ?? 'the current scene'
  const contextSuggestions = useMemo(() => [...new Set(suggestions)].slice(0, compact ? 5 : 8), [compact, suggestions])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      window.clearTimeout(planStartTimer.current)
      actionController.current?.abort()
    }
  }, [])

  useEffect(() => {
    window.clearTimeout(planStartTimer.current)
    actionController.current?.abort()
    setMessages([])
    setQuestion('')
    setError('')
    setProgress([])
    setActionsRunning(false)
  }, [contextScopeId])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [actionsRunning, error, loading, messages, progress])

  const runPlan = useCallback(async (plan) => {
    if (!mountedRef.current) return
    actionController.current?.abort()
    const controller = new AbortController()
    actionController.current = controller
    setActionsRunning(true)
    try {
      await executeAiSceneActionPlan(plan, { signal: controller.signal, onProgress: setProgress })
    } finally {
      if (mountedRef.current) setActionsRunning(false)
    }
  }, [])

  const ask = useCallback(async (nextQuestion, forceVisualization = false) => {
    const prompt = nextQuestion.trim()
    if (!prompt || loading) return
    const request = { question: prompt, forceVisualization }
    setLastRequest(request)
    setQuestion('')
    setError('')
    setProgress([])
    setMessages((current) => [...current, { id: createMessageId('user'), role: 'user', text: prompt }])
    setLoading(true)
    const startedAt = Date.now()
    try {
      const response = await askMissionAssistant({ context, question: prompt, forceVisualization })
      await wait(Math.max(0, 520 - (Date.now() - startedAt)))
      setMessages((current) => [...current, { id: createMessageId('assistant'), role: 'assistant', text: response.answer, source: response.source }])
      if (response.plan?.actions.length) {
        window.clearTimeout(planStartTimer.current)
        planStartTimer.current = window.setTimeout(() => {
          if (mountedRef.current) runPlan(response.plan)
        }, 180)
      }
    } catch (requestError) {
      await wait(Math.max(0, 420 - (Date.now() - startedAt)))
      setError(requestError instanceof Error ? requestError.message : 'The mission assistant could not complete that request.')
    } finally {
      setLoading(false)
    }
  }, [context, loading, runPlan])

  useEffect(() => {
    if (!queuedPrompt || (queuedPrompt.objectId && queuedPrompt.objectId !== context.object?.id)) return
    if (handledPromptIds.current.has(queuedPrompt.id)) return
    handledPromptIds.current.add(queuedPrompt.id)
    consumePrompt(queuedPrompt.id)
    if (queuedPrompt.question) ask(queuedPrompt.question, queuedPrompt.forceVisualization)
  }, [ask, consumePrompt, context.object?.id, queuedPrompt])

  return <div className="flex h-full min-h-0 flex-col">
    <header className={`border-b border-cyan-300/16 ${compact ? 'px-1 pb-3' : 'px-3 py-3'}`}>
      <div className="flex items-start justify-between gap-2.5"><div className="min-w-0"><p className="text-[8px] uppercase tracking-[0.25em] text-cyan-300/72">Mission Science Assistant</p><h3 className="mt-1.5 text-sm font-medium tracking-[0.08em] text-white">{context.object ? `Analyzing ${subject}` : 'General Observatory Link'}</h3></div>{onClose && <button type="button" onClick={onClose} className="shrink-0 border border-cyan-300/18 p-1.5 text-cyan-100/65 transition hover:border-cyan-300/50 hover:text-white" aria-label="Close AI assistant"><X size={14} /></button>}</div>
      <div className="mt-3 flex items-center gap-1.5 border border-cyan-300/16 bg-cyan-300/[0.035] px-2.5 py-1.5 text-[8px] uppercase tracking-[0.13em] text-cyan-100/55"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,.8)]" /><span className="truncate">Context: {subject}</span><span className="ml-auto shrink-0 text-cyan-300/45">{context.viewMode}</span></div>
    </header>

    <div ref={scrollRef} className={`min-h-0 flex-1 overflow-y-auto [scrollbar-color:rgba(79,216,255,.32)_transparent] ${compact ? 'space-y-3 py-3' : 'space-y-3 px-3 py-3'}`}>
      {!messages.length && !loading && <div className="border border-cyan-300/14 bg-cyan-300/[0.025] p-2.5"><div className="flex items-center gap-1.5 text-cyan-200"><Sparkles size={13} /><p className="text-[8px] uppercase tracking-[0.16em]">Context link established</p></div><p className="mt-1.5 text-[11px] leading-4.5 text-cyan-50/55">{context.object ? `Ask about ${subject}, or request a visual demonstration. Scene actions are validated before they run.` : 'Select an object for precise telemetry, or ask a general question about the current exploration scene.'}</p></div>}
      {contextSuggestions.length > 0 && messages.length === 0 && <section><p className="mb-1.5 text-[8px] uppercase tracking-[0.18em] text-cyan-300/50">Suggested uplinks</p><div className="flex flex-wrap gap-1">{contextSuggestions.map((item) => <button key={item} type="button" disabled={loading} onClick={() => ask(item)} className="border border-cyan-300/14 bg-white/[0.014] px-2 py-1 text-left text-[8px] leading-[1.3] text-cyan-50/62 shadow-[inset_0_0_12px_rgba(77,220,255,.015)] transition hover:border-cyan-300/38 hover:bg-cyan-300/[0.055] hover:text-white disabled:opacity-40">{item}</button>)}</div></section>}
      {messages.map((message) => <Message key={message.id} message={message} />)}
      {loading && <ProcessingState subject={subject} />}
      {error && <div className="border border-rose-200/24 bg-rose-200/[0.045] p-4"><div className="flex items-start gap-3"><TriangleAlert size={15} className="mt-0.5 shrink-0 text-rose-200" /><div><p className="text-[10px] uppercase tracking-[0.17em] text-rose-100">Transmission interrupted</p><p className="mt-2 text-[12px] leading-5 text-rose-100/65">{error}</p></div></div>{lastRequest && <button type="button" onClick={() => ask(lastRequest.question, lastRequest.forceVisualization)} className="mt-4 flex items-center gap-2 border border-rose-200/25 px-3 py-2 text-[9px] uppercase tracking-[0.15em] text-rose-100/80 transition hover:bg-rose-200/10"><RefreshCw size={11} />Retry uplink</button>}</div>}
      <ActionProgress progress={progress} running={actionsRunning} onCancel={() => actionController.current?.abort()} />
    </div>

    <form onSubmit={(event) => { event.preventDefault(); ask(question) }} className={`border-t border-cyan-300/16 bg-[#02070d]/96 ${compact ? 'pt-3' : 'p-3'}`}>
      <div className="flex items-end gap-1.5 border border-cyan-300/25 bg-black/35 p-1.5 shadow-[inset_0_0_24px_rgba(0,0,0,.3),0_0_22px_rgba(79,216,255,.04)] focus-within:border-cyan-300/58"><input value={question} onChange={(event) => setQuestion(event.target.value)} disabled={loading} placeholder={context.object ? `Ask about ${subject}...` : 'Ask mission control...'} className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-[11px] text-white outline-none placeholder:text-cyan-100/30 disabled:opacity-45" aria-label="Mission assistant question" /><button type="submit" disabled={loading || !question.trim()} className="flex h-8 w-8 shrink-0 items-center justify-center border border-cyan-300/45 bg-cyan-300/12 text-cyan-50 shadow-[0_0_18px_rgba(79,216,255,.1)] transition enabled:hover:bg-cyan-300/24 disabled:cursor-not-allowed disabled:opacity-30" aria-label="Transmit question"><SendHorizontal size={14} /></button></div>
      <div className="mt-1.5 flex items-center justify-between text-[7px] uppercase tracking-[0.12em] text-cyan-100/30"><span className="flex items-center gap-1"><CornerDownLeft size={9} />Enter to transmit</span><button type="button" disabled={loading || !question.trim()} onClick={() => ask(`${question} Explain with visualization.`, true)} className="text-cyan-300/55 transition enabled:hover:text-cyan-100 disabled:opacity-25">Visualize</button></div>
    </form>
  </div>
}

export function ConnectedAiChatPanel({ objectId = null, currentView = 'overview', selectedLayer = null, suggestions = [], onClose, compact = false }) {
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const cameraMode = useSolarStore((state) => state.cameraMode)
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const timeScale = useSolarStore((state) => state.timeScale)
  const currentDateMs = useSolarStore((state) => state.currentDateMs)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const structureBodyName = useSolarStore((state) => state.structureBodyName)
  const sceneOverlays = useSolarStore((state) => state.sceneOverlays)
  const selectedConstellationId = useSolarStore((state) => state.selectedConstellationId)
  const context = useMemo(() => buildAiExplorationContext({
    objectId,
    viewMode: explorerMode,
    currentView,
    cameraMode,
    scaleMode,
    timeScale,
    currentDateMs,
    structureOpen: structureModeOpen,
    structureBodyName,
    selectedLayer,
    activeOverlays: sceneOverlays,
    selectedConstellation: selectedConstellationId,
  }), [cameraMode, currentDateMs, currentView, explorerMode, objectId, scaleMode, sceneOverlays, selectedConstellationId, selectedLayer, structureBodyName, structureModeOpen, timeScale])
  return <AiChatPanel context={context} suggestions={suggestions} onClose={onClose} compact={compact} />
}
