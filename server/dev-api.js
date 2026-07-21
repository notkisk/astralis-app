import express from 'express'
import { answerQuestion } from './ai.js'

const app = express()
const port = Number(process.env.API_PORT || 8787)

app.use(express.json({ limit: '128kb' }))

app.post('/api/ask', async (req, res) => {
  try {
    const result = await answerQuestion(req.body ?? {})
    res.status(result.status).json(result.body)
  } catch (error) {
    console.error('Local AI route failed:', error)
    res.status(500).json({ error: 'The local science-assistant route failed.', code: 'AI_ROUTE_ERROR' })
  }
})

app.listen(port, '127.0.0.1', () => {
  console.log(`AI API listening at http://127.0.0.1:${port}`)
})
