import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import handler from '../netlify/functions/ask.mjs'

test('Netlify function exposes the same secure /api contract', async () => {
  const originalKey = process.env.QWEN_API_KEY
  delete process.env.QWEN_API_KEY
  const response = await handler(new Request('https://astralis.example/.netlify/functions/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'A custom question', context: { viewMode: 'stars' } }),
  }))
  const payload = await response.json()
  assert.equal(response.status, 503)
  assert.equal(payload.code, 'AI_NOT_CONFIGURED')
  if (originalKey == null) delete process.env.QWEN_API_KEY
  else process.env.QWEN_API_KEY = originalKey
})

test('Netlify routing maps /api/ask to the server-side function before the SPA fallback', async () => {
  const config = await readFile(new URL('../netlify.toml', import.meta.url), 'utf8')
  assert.match(config, /from\s*=\s*"\/api\/\*"[\s\S]*to\s*=\s*"\/\.netlify\/functions\/:splat"/)
  assert.ok(config.indexOf('from = "/api/*"') < config.indexOf('from = "/*"'))
})

test('production browser assets contain no configured provider secret', async () => {
  const env = await readFile(new URL('../.env', import.meta.url), 'utf8').catch(() => '')
  const secret = env.match(/^QWEN_API_KEY=(.+)$/m)?.[1]?.trim()
  if (!secret) return
  const assetsDirectory = new URL('../dist/assets/', import.meta.url)
  const files = await readdir(assetsDirectory)
  for (const file of files.filter((name) => /\.(?:js|css)$/.test(name))) {
    const content = await readFile(join(assetsDirectory.pathname.slice(1), file), 'utf8')
    assert.equal(content.includes(secret), false, `${file} exposes QWEN_API_KEY`)
  }
})
