import assert from 'node:assert/strict'
import test from 'node:test'
import { answerQuestion } from '../server/ai.js'

const context = {
  object: { id: 'Mars', name: 'Mars', objectType: 'planet', type: 'Terrestrial planet', facts: [], data: {} },
  viewMode: 'solar',
}

test('Qwen service reports missing configuration and parses a mocked compatible response', async () => {
  const originalKey = process.env.QWEN_API_KEY
  const originalFetch = global.fetch
  delete process.env.QWEN_API_KEY

  const missing = await answerQuestion({ context, question: 'Give me a custom analysis.' })
  assert.equal(missing.status, 503)
  assert.equal(missing.body.configurationRequired, true)
  assert.equal(missing.body.code, 'AI_NOT_CONFIGURED')

  process.env.QWEN_API_KEY = 'test-key'
  global.fetch = async () => new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify({
      answer: 'Mars has a thin atmosphere and an oxidized surface. Its visual context makes those traits easy to inspect.',
      actions: [{ id: 'focus-mars', label: 'Focusing Mars', tool: 'focusObject', args: { id: 'Mars' } }],
      explanationMode: 'visual-demo',
    }) } }],
  }), { status: 200, headers: { 'content-type': 'application/json' } })

  const mocked = await answerQuestion({ context, question: 'Create a custom visual analysis.' })
  assert.equal(mocked.body.source, 'qwen')
  assert.equal(mocked.body.plan.actions[0].tool, 'focusObject')
  assert.equal(mocked.body.plan.actions[0].args.id, 'Mars')

  global.fetch = originalFetch
  if (originalKey == null) delete process.env.QWEN_API_KEY
  else process.env.QWEN_API_KEY = originalKey
})

test('browser-prefixed secrets are never accepted by the server provider', async () => {
  const originalKey = process.env.QWEN_API_KEY
  const originalBrowserKey = process.env.VITE_QWEN_API_KEY
  delete process.env.QWEN_API_KEY
  process.env.VITE_QWEN_API_KEY = 'must-not-be-used'
  const missing = await answerQuestion({ context, question: 'This must require a server key.' })
  assert.equal(missing.status, 503)
  assert.equal(missing.body.code, 'AI_NOT_CONFIGURED')
  if (originalKey == null) delete process.env.QWEN_API_KEY
  else process.env.QWEN_API_KEY = originalKey
  if (originalBrowserKey == null) delete process.env.VITE_QWEN_API_KEY
  else process.env.VITE_QWEN_API_KEY = originalBrowserKey
})
