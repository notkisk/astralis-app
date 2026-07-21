import { answerQuestion } from '../../server/ai.js'

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  },
})

export default async function handler(request) {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' }, 405)
  try {
    const body = await request.json()
    const result = await answerQuestion(body ?? {})
    return json(result.body, result.status)
  } catch (error) {
    console.error('Netlify AI function failed:', error instanceof Error ? error.message : error)
    return json({ error: 'The science-assistant request could not be processed.', code: 'AI_ROUTE_ERROR' }, 500)
  }
}
