import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const { buildAiExplorationContext } = await vite.ssrLoadModule('/src/services/ai/aiContext.ts')
const { createCuratedVisualizationPlan, validateAiSceneActionPlan } = await vite.ssrLoadModule('/src/services/ai/aiScenePlanner.ts')
const { getPrebuiltResponse } = await vite.ssrLoadModule('/src/services/ai/prebuiltResponses.ts')
test.after(() => vite.close())

const contextFor = (objectId) => buildAiExplorationContext({
  objectId,
  viewMode: 'solar',
  cameraMode: 'orbit',
  scaleMode: 'educational',
  timeScale: 1,
  currentDateMs: Date.UTC(2026, 6, 15),
  structureOpen: false,
  activeOverlays: [],
})

test('prebuilt answers use the selected object context', () => {
  const mars = getPrebuiltResponse(contextFor('Mars'), 'Why is this object red?')
  assert.match(mars, /iron-bearing minerals/i)
  assert.match(mars, /Mars/i)

  const moon = getPrebuiltResponse(contextFor('Moon'), 'How does it compare to its parent planet?')
  assert.match(moon, /Earth/i)
  assert.match(moon, /orbits/i)

  const sirius = getPrebuiltResponse(contextFor('Sirius'), 'How old is this star?')
  assert.match(sirius, /billion years old/i)
})

test('deep-space observatory implicitly gives the AI its fixed black-hole target', () => {
  const context = buildAiExplorationContext({
    objectId: null,
    viewMode: 'deep-space',
    currentView: 'deep-space-observatory',
    cameraMode: 'orbit',
    scaleMode: 'educational',
    timeScale: 1,
    currentDateMs: Date.UTC(2026, 6, 15),
    structureOpen: false,
    activeOverlays: [],
  })

  assert.equal(context.object?.id, 'black-hole-showcase')
  assert.equal(context.object?.name, 'Astra Black Hole')
  assert.equal(context.object?.objectType, 'black-hole')
  assert.match(getPrebuiltResponse(context, 'What makes this object unique?'), /event horizon/i)
})

test('black-hole observatory exposes questions tied to its visible relativistic modules', async () => {
  const [hud, catalog] = await Promise.all([
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/data/sceneObjectCatalog.ts', import.meta.url), 'utf8'),
  ])

  assert.match(hud, /explorerMode === 'deep-space'[\s\S]*\? assistantSuggestions/)
  assert.match(hud, /explorerMode === 'deep-space' \? blackHoleData\.id : null/)
  for (const topic of ['accretion disk', 'bend the light', 'photon sphere', 'time dilation', 'spaghettification', 'drag spacetime']) {
    assert.match(catalog, new RegExp(topic, 'i'))
  }
})

test('curated Moon visualization uses a transparent multi-step plan', () => {
  const plan = createCuratedVisualizationPlan(contextFor('Moon'), 'Why does the Moon not fall into Earth?')
  assert.ok(plan)
  assert.equal(plan.explanationMode, 'visual-demo')
  assert.deepEqual(plan.actions.map((item) => item.tool), ['focusObject', 'showEducationalOverlay', 'setTimeScale', 'showOrbit', 'drawVector', 'showGravityField'])
})

test('AI plans reject unknown tools and object ids', () => {
  assert.equal(validateAiSceneActionPlan({ answer: 'Unsafe', actions: [{ tool: 'runArbitraryCode', args: {} }] }), null)
  assert.equal(validateAiSceneActionPlan({ answer: 'Unknown target', actions: [{ tool: 'focusObject', args: { id: 'not-a-real-object' } }] }), null)
  assert.equal(validateAiSceneActionPlan({ answer: 'Missing target', actions: [{ tool: 'focusObject', args: {} }] }), null)
  assert.equal(validateAiSceneActionPlan({ answer: 'Wrong object type', actions: [{ tool: 'showHabitableZone', args: { id: 'hercules-cluster' } }] }), null)

  const valid = validateAiSceneActionPlan({
    answer: 'Safe visual sequence.',
    actions: [{ id: 'focus', label: 'Focusing Mars', tool: 'focusObject', args: { id: 'Mars' } }],
    explanationMode: 'visual-demo',
  })
  assert.equal(valid?.actions[0].tool, 'focusObject')
  assert.equal(valid?.actions[0].args.id, 'Mars')
})
