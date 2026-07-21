import { answerQuestion } from '../server/ai.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).json({ error: 'Method not allowed.' })
    return
  }

  const result = await answerQuestion(req.body)
  res.status(result.status).json(result.body)
}
