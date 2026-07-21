import type { AiAssistantResponse, AiExplorationContext } from '../../types/ai'
import { createCuratedVisualizationPlan, validateAiSceneActionPlan } from './aiScenePlanner'
import { getPrebuiltResponse } from './prebuiltResponses'

export class AiServiceError extends Error {
  code: 'NETWORK' | 'API' | 'CONFIGURATION' | 'EMPTY_RESPONSE'

  constructor(message: string, code: AiServiceError['code']) {
    super(message)
    this.name = 'AiServiceError'
    this.code = code
  }
}

// Every assistant surface uses this one client. Production can point a static
// deployment at its serverless API without exposing any provider credentials.
function resolveAssistantEndpoint() {
  const configured = (import.meta.env.VITE_AI_API_URL || '').trim()
  if (!configured) return '/api/ask'
  try {
    const url = new URL(configured, window.location.origin)
    if (url.origin !== window.location.origin) {
      if (import.meta.env.DEV) console.error('VITE_AI_API_URL must be same-origin so credentials and CORS remain secure.')
      return '/api/ask'
    }
    return `${url.pathname}${url.search}`
  } catch {
    if (import.meta.env.DEV) console.error('VITE_AI_API_URL is invalid; using /api/ask.')
    return '/api/ask'
  }
}

export async function askMissionAssistant(input: {
  context: AiExplorationContext
  question: string
  forceVisualization?: boolean
}): Promise<AiAssistantResponse> {
  const question = input.question.trim()
  const prebuilt = getPrebuiltResponse(input.context, question)
  const requestsVisualization = input.forceVisualization || /\b(visuali[sz]e|show me|demonstrate|scene demo|with visualization)\b/i.test(question)
  const localPlan = requestsVisualization ? createCuratedVisualizationPlan(input.context, question) : null

  if (prebuilt || localPlan) {
    return {
      answer: localPlan?.answer ?? prebuilt ?? '',
      source: 'prebuilt',
      plan: localPlan ?? undefined,
    }
  }

  let response: Response
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 22000)
  try {
    response = await fetch(resolveAssistantEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: input.context, question }),
      signal: controller.signal,
    })
  } catch (error) {
    if (import.meta.env.DEV) console.error('Mission assistant request failed:', error)
    const timedOut = error instanceof DOMException && error.name === 'AbortError'
    throw new AiServiceError(timedOut ? 'The live science service took too long to respond. Please retry.' : 'The mission-assistant link is offline. Built-in science prompts are still available.', 'NETWORK')
  } finally {
    window.clearTimeout(timeout)
  }

  const payload = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok) {
    if (import.meta.env.DEV) console.error('Mission assistant API error:', response.status, payload.code ?? 'UNKNOWN')
    const configuration = payload.code === 'AI_NOT_CONFIGURED' || payload.configurationRequired === true
    throw new AiServiceError(
      typeof payload.error === 'string' ? payload.error : 'The live science service rejected the request.',
      configuration ? 'CONFIGURATION' : 'API',
    )
  }
  if (typeof payload.answer !== 'string' || !payload.answer.trim()) throw new AiServiceError('The assistant returned an empty response.', 'EMPTY_RESPONSE')

  const plan = validateAiSceneActionPlan(payload.plan)
  return {
    answer: payload.answer,
    source: payload.source === 'qwen' ? 'qwen' : payload.source === 'configuration' ? 'configuration' : 'fallback',
    plan: plan ?? undefined,
    configurationRequired: payload.configurationRequired === true,
    fallback: payload.fallback === true,
  }
}
