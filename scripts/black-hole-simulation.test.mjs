import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { advanceBlackHoleSimulationClock } from '../src/systems/blackHole/simulationClock.js'

test('black-hole simulation clock pauses and respects the orbital-motion speed', () => {
  const clock = { elapsedSeconds: 4, deltaSeconds: 0 }

  advanceBlackHoleSimulationClock(clock, 0.5, true, 2)
  assert.deepEqual(clock, { elapsedSeconds: 5, deltaSeconds: 1 })

  advanceBlackHoleSimulationClock(clock, 0.5, false, 4)
  assert.deepEqual(clock, { elapsedSeconds: 5, deltaSeconds: 0 })
})

test('black-hole observatory animations use the controlled simulation clock', async () => {
  const source = await readFile(new URL('../src/components/BlackHoleShowcase.jsx', import.meta.url), 'utf8')

  assert.match(source, /advanceBlackHoleSimulationClock\(blackHoleSimulationClock, delta, isPlaying, timeScale\)/)
  assert.match(source, /const angle = phase \+ blackHoleSimulationClock\.elapsedSeconds \* speed/)
  assert.match(source, /material\.uniforms\.uTime\.value = blackHoleSimulationClock\.elapsedSeconds/)
  assert.match(source, /material\.uniforms\.time\.value = blackHoleSimulationClock\.elapsedSeconds/)
  assert.equal(source.match(/<Sparkles\s/g)?.length, 1)
  assert.doesNotMatch(source, /clock\.elapsedTime/)
})
