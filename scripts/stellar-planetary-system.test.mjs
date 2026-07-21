import assert from 'node:assert/strict'
import test from 'node:test'
import { starByName } from '../src/data/stellarCatalog.js'
import { stellarWorldsFor } from '../src/systems/stellarPlanetarySystem.js'

test('planetary-system visualization fills missing catalog entries without inventing orbital properties', () => {
  const barnardsWorlds = stellarWorldsFor(starByName["Barnard's Star"])
  assert.equal(barnardsWorlds.length, 1)
  assert.equal(barnardsWorlds[0].curated, false)
  assert.equal(barnardsWorlds[0].period, 'Details not curated')

  const proximaWorlds = stellarWorldsFor(starByName['Proxima Centauri'])
  assert.equal(proximaWorlds.length, 3)
  assert.equal(proximaWorlds[0].name, 'Proxima b')
  assert.equal(proximaWorlds[0].curated, true)
  assert.equal(proximaWorlds[2].curated, false)
})

test('planetary-system visualization stays empty for stars with no known worlds', () => {
  assert.deepEqual(stellarWorldsFor(starByName.Sirius), [])
  assert.deepEqual(stellarWorldsFor(null), [])
})
