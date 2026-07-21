import { requestQwenCompletion } from './qwenProvider.js'

const allowedTools = new Set([
  'focusObject', 'setTimeScale', 'pauseSimulation', 'resumeSimulation', 'showOrbit', 'hideOrbit',
  'showTrajectory', 'drawVector', 'drawSunlightRays', 'showMeasurement', 'showLightTravelTime',
  'compareSizes', 'showGravityField', 'showMagneticField', 'showHabitableZone',
  'openInternalStructure', 'closeInternalStructure', 'jumpToTimelineEvent', 'createCameraSequence', 'viewFromObject',
])

function clampSentences(text) {
  const fallback = text?.trim() || 'I do not have enough verified context for a precise answer. Select an object and try a more specific science question.'
  const sentences = fallback.match(/[^.!?]+[.!?]+(?:\s|$)/g) ?? [fallback]
  return sentences.slice(0, 4).join(' ').replace(/\s+/g, ' ').trim()
}

function safeContext(value) {
  if (!value || typeof value !== 'object') return null
  const serialized = JSON.stringify(value)
  if (serialized.length > 24000) return JSON.parse(serialized.slice(0, 24000).replace(/[,\s][^,{}]*$/, '') + '}')
  return value
}

function buildSystemPrompt(context) {
  return [
    'You are Astra, a concise science officer inside an interactive 3D universe explorer.',
    'Return one JSON object only. Never use markdown fences.',
    'Schema: {"answer":"2 to 4 short accurate sentences","actions":[],"explanationMode":"text-only|visual-demo|mission|comparison"}.',
    'Actions are optional. Use them only when a visualization materially helps the answer.',
    'For ordinary text questions, return an empty actions array. Add actions only when the user explicitly asks to show, visualize, focus, compare, or demonstrate something.',
    `Allowed tools: ${[...allowedTools].join(', ')}.`,
    'Each action must be {"id":"short-id","label":"visible progress label","tool":"allowed tool","args":{}}.',
    'Never invent object IDs. Reuse exact IDs present in the supplied context. Never include code, URLs, or secret values.',
    'Every focusObject, createCameraSequence, viewFromObject, field, orbit, trajectory, or habitable-zone action must include args.id. Deep-sky objects support focusObject and createCameraSequence, not habitable zones or orbital overlays.',
    'If an action is not clearly safe or supported, return an empty actions array and answer with text only.',
    'Scientific scale in the scene may be compressed; disclose this when relevant.',
    `Current exploration context: ${JSON.stringify(context)}`,
  ].join('\n')
}

function parseJsonContent(content) {
  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim()
  try { return JSON.parse(cleaned) } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try { return JSON.parse(cleaned.slice(start, end + 1)) } catch { return null }
    }
    return null
  }
}

function sanitizePlan(candidate) {
  if (!candidate || typeof candidate !== 'object') return null
  const answer = clampSentences(typeof candidate.answer === 'string' ? candidate.answer : '')
  const actions = Array.isArray(candidate.actions) ? candidate.actions.slice(0, 8).flatMap((item, index) => {
    if (!item || typeof item !== 'object' || typeof item.tool !== 'string' || !allowedTools.has(item.tool)) return []
    const args = item.args && typeof item.args === 'object' && !Array.isArray(item.args) ? item.args : {}
    const safeArgs = Object.fromEntries(Object.entries(args).filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value)))
    return [{
      id: typeof item.id === 'string' ? item.id.slice(0, 80) : `qwen-action-${index}`,
      label: typeof item.label === 'string' ? item.label.slice(0, 140) : `Running ${item.tool}`,
      tool: item.tool,
      args: safeArgs,
    }]
  }) : []
  return {
    answer,
    actions,
    explanationMode: ['text-only', 'visual-demo', 'mission', 'comparison'].includes(candidate.explanationMode)
      ? candidate.explanationMode
      : actions.length ? 'visual-demo' : 'text-only',
  }
}

function fallbackAnswer(context) {
  const object = context?.object
  if (!object) return 'The live Qwen link is unavailable, but Astra’s built-in mission prompts still work without a network request. Select a target and choose one of the suggested questions for an immediate contextual explanation.'
  const firstFact = Array.isArray(object.facts) ? object.facts[0] : null
  return `${object.name} is currently identified as ${object.type}. ${firstFact ?? object.summary ?? 'Its catalog data remains available in the information panel while the live assistant link recovers.'}`
}

export async function answerQuestion({ context, question, planet }) {
  const normalizedContext = safeContext(context ?? (planet ? { object: { id: planet.id ?? planet.name, name: planet.name, type: planet.type, objectType: planet.objectType ?? 'planet', data: planet, facts: planet.funFacts ?? [] }, viewMode: planet.visualContext?.mode ?? 'solar' } : null))
  if (!question?.trim()) return { status: 400, body: { error: 'A question is required.' } }

  try {
    const completion = await requestQwenCompletion({ systemPrompt: buildSystemPrompt(normalizedContext), question: question.trim() })
    if (completion.configurationRequired) {
      return {
        status: 503,
        body: {
          error: 'The live science assistant is not configured on this server. Built-in science prompts remain available.',
          code: 'AI_NOT_CONFIGURED',
          configurationRequired: true,
        },
      }
    }
    const parsed = sanitizePlan(parseJsonContent(completion.content))
    if (!parsed) return { status: 200, body: { answer: clampSentences(completion.content), source: 'qwen' } }
    return { status: 200, body: { answer: parsed.answer, plan: parsed, source: 'qwen', model: completion.model } }
  } catch (error) {
    console.error('Qwen request failed:', error instanceof Error ? error.message : error)
    const development = process.env.NODE_ENV !== 'production' && process.env.CONTEXT !== 'production'
    return {
      status: 502,
      body: {
        error: development && error instanceof Error
          ? `The live science service failed: ${error.message}`
          : 'The live science service is temporarily unavailable. Please retry shortly.',
        code: 'AI_PROVIDER_ERROR',
        fallbackAnswer: clampSentences(fallbackAnswer(normalizedContext)),
      },
    }
  }
}
