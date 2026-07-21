export function getQwenConfig() {
  return {
    // Provider credentials are intentionally server-only. VITE_* variables are
    // browser-visible and must never be accepted as a secret source.
    apiKey: process.env.QWEN_API_KEY || '',
    baseUrl: process.env.QWEN_BASE_URL || 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    model: process.env.QWEN_MODEL || 'qwen-plus',
  }
}

export async function requestQwenCompletion({ systemPrompt, question }) {
  const config = getQwenConfig()
  if (!config.apiKey) return { configurationRequired: true }

  let endpoint
  try {
    endpoint = new URL(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`)
  } catch {
    throw new Error('QWEN_BASE_URL is not a valid URL.')
  }
  if (endpoint.protocol !== 'https:' && endpoint.hostname !== '127.0.0.1' && endpoint.hostname !== 'localhost') {
    throw new Error('QWEN_BASE_URL must use HTTPS.')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 20000)

  let response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 420,
        temperature: 0.35,
        // Qwen 3.5 Flash enables hybrid thinking by default. Short educational
        // UI answers should skip the hidden reasoning phase for low latency.
        enable_thinking: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: question },
        ],
      }),
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('Qwen request timed out after 20 seconds.')
    throw error
  } finally {
    clearTimeout(timeout)
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Qwen API error ${response.status}${detail ? `: ${detail.slice(0, 180)}` : ''}`)
  }
  const data = await response.json()
  const content = data.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('Qwen returned an empty response.')
  return { content, model: config.model }
}
