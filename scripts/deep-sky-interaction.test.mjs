import assert from 'node:assert/strict'
import test from 'node:test'
import { deepSkyObjectById, deepSkyObjects } from '../src/data/deepSkyObjects.js'
import { useSolarStore } from '../src/store/useSolarStore.js'
import { deepSkyScaleWindowForDistance, deepSkyStageOpacity } from '../src/systems/stellarLod.js'

const REQUIRED_TARGETS = [
  ['eagle-nebula', 'Eagle Nebula'],
  ['lagoon-nebula', 'Lagoon Nebula'],
  ['orion-nebula', 'Orion Nebula'],
  ['pleiades', 'Pleiades'],
  ['hercules-cluster', 'Hercules Cluster'],
]

test('deep-sky landmarks have unique identities, positions, and focus distances', () => {
  assert.equal(new Set(deepSkyObjects.map((object) => object.id)).size, deepSkyObjects.length)
  assert.equal(new Set(deepSkyObjects.map((object) => object.position.join(','))).size, deepSkyObjects.length)

  for (const [id, name] of REQUIRED_TARGETS) {
    const object = deepSkyObjectById[id]
    assert.ok(object, `${name} is missing from the catalog`)
    assert.equal(object.name, name)
    assert.equal(object.position.length, 3)
    assert.equal(object.position.every(Number.isFinite), true)
    assert.ok(object.focusDistance > 0)
    assert.ok(object.distanceLy > 0)
    assert.ok(object.description)
  }
})

test('selecting a deep-sky landmark preserves its exact identity and opens one panel', () => {
  const store = useSolarStore.getState()
  for (const [id, name] of REQUIRED_TARGETS) {
    store.selectDeepSkyObject(id)
    const state = useSolarStore.getState()
    assert.equal(state.selectedDeepSkyObjectId, id)
    assert.equal(state.selectedObjectId, id)
    assert.equal(state.selectedName, name)
    assert.equal(state.infoPanelState, 'open')
    assert.notEqual(state.selectedName, 'Sagittarius A*')
  }
})

test('a scale checkpoint releases deep-sky focus before moving the cosmic camera', () => {
  const store = useSolarStore.getState()
  store.selectDeepSkyObject('orion-nebula')
  store.requestCosmicJump('milky-way')
  const state = useSolarStore.getState()
  assert.equal(state.selectedDeepSkyObjectId, null)
  assert.equal(state.selectedObjectId, null)
  assert.equal(state.selectedName, null)
  assert.equal(state.infoPanelState, 'closed')
  assert.equal(state.cameraSequence.active, false)
  assert.equal(state.cosmicJumpRequest.domainId, 'milky-way')
  useSolarStore.setState({ cosmicJumpRequest: null, cosmicCameraLandingActive: false })
})

test('deep-sky focus keeps wheel zoom local and removes its cinematic side-panel action', async () => {
  const [controller, scene, hud] = await Promise.all([
    import('node:fs/promises').then(({ readFile }) => readFile(new URL('../src/components/CosmicZoomController.jsx', import.meta.url), 'utf8')),
    import('node:fs/promises').then(({ readFile }) => readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8')),
    import('node:fs/promises').then(({ readFile }) => readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8')),
  ])
  assert.match(controller, /const selectedDeepSkyObjectId = useSolarStore/)
  assert.match(controller, /&& !selectedDeepSkyObjectId[\s\S]*&& cameraMode === 'orbit'/)
  assert.match(scene, /enableZoom=\{Boolean\(selectedDeepSkyObjectId\) \|\| \(!cosmicZoomEnabled/)
  const panel = hud.slice(hud.indexOf('function DeepSkyObjectPanel'), hud.indexOf('export function StatPanel'))
  assert.doesNotMatch(panel, /Cinematic Fly-To|createCameraSequence/)
})

test('information panel uses a valid open, minimized, or closed state', () => {
  const setPanelState = useSolarStore.getState().setInfoPanelState
  for (const state of ['open', 'minimized', 'closed']) {
    setPanelState(state)
    assert.equal(useSolarStore.getState().infoPanelState, state)
  }
})

test('deep-sky landmarks arrive in distance stages after the local-star scene', () => {
  const hyades = deepSkyScaleWindowForDistance(153, 'open-cluster')
  const orion = deepSkyScaleWindowForDistance(1_344, 'nebula')
  const carina = deepSkyScaleWindowForDistance(7_500, 'nebula')
  assert.ok(hyades.fullStart < orion.fullStart)
  assert.ok(orion.fullStart < carina.fullStart)
  assert.equal(deepSkyStageOpacity(1_344, 18.1, 'nebula'), 0)
  assert.ok(deepSkyStageOpacity(1_344, orion.fullStart, 'nebula') > 0.99)
})
