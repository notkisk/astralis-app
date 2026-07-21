import express from 'express'
import { resolve } from 'node:path'
import { answerQuestion } from './ai.js'

const app = express()
const port = Number(process.env.PORT || 4173)
const dist = resolve('dist')

app.disable('x-powered-by')
app.use(express.json({ limit: '128kb' }))
app.post('/api/ask', async (req, res) => {
  const result = await answerQuestion(req.body ?? {})
  res.status(result.status).json(result.body)
})
app.use(express.static(dist, { index: false, maxAge: '1h' }))
app.get('*path', (_req, res) => res.sendFile(resolve(dist, 'index.html')))

app.listen(port, '127.0.0.1', () => {
  console.log(`Production preview available at http://127.0.0.1:${port}`)
})
