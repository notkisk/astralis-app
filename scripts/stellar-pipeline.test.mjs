import assert from 'node:assert/strict'
import test from 'node:test'
import {
  featuredStars,
  resolveStar,
  starById,
  starByName,
  validateStarDefinition,
} from '../src/data/stellarCatalog.js'
import { stellarRendererPresets, stellarVisualFor } from '../src/data/stellarVisuals.js'
import { useSolarStore } from '../src/store/useSolarStore.js'
import { stellarColorFromTemperature, stellarObservatoryFramingFor, stellarShapeFor } from '../src/systems/stellarAppearance.js'
import {
  stellarMapRadiusForLightYears,
  stellarScaleWindowForDistance,
  stellarStageOpacity,
} from '../src/systems/stellarLod.js'
import { layoutStellarLabels, stellarLabelRectsOverlap } from '../src/systems/stellarLabels.js'
import { advanceStellarFocus, stellarFocusDurationForDistance, STELLAR_FOCUS_MAX_FRAME_STEP } from '../src/systems/stellarFocusTransition.js'

test('every catalog star has a unique validated identity and renderer preset', () => {
  assert.equal(new Set(featuredStars.map((star) => star.id)).size, featuredStars.length)
  assert.equal(new Set(featuredStars.map((star) => star.name)).size, featuredStars.length)

  for (const star of featuredStars) {
    assert.equal(validateStarDefinition(star), true, `${star.name} is incomplete`)
    assert.equal(resolveStar(star.id), star)
    assert.equal(resolveStar(star.name), star)
    assert.equal(starById[star.id], star)
    assert.equal(starByName[star.name], star)
    assert.ok(stellarRendererPresets.includes(star.rendererPreset), `${star.name} has an unknown renderer preset`)
    assert.ok(stellarVisualFor(star).geometrySegments >= 48)
  }
})

test('Sirius resolves exactly and its white-dwarf companion is fully defined', () => {
  const sirius = resolveStar('Sirius')
  assert.equal(sirius.id, 'sirius')
  assert.equal(sirius.spectralClass, 'A1V')
  assert.equal(sirius.rendererPreset, 'blue-main-sequence')
  const siriusB = sirius.companions.find((companion) => companion.name === 'Sirius B')
  assert.ok(siriusB)
  assert.equal(siriusB.starType, 'white-dwarf')
  assert.ok(siriusB.radiusSolar > 0)
  assert.ok(siriusB.temperatureKelvin > sirius.temperatureKelvin)
  assert.ok(siriusB.massSolar > 0)
})

test('exploring Proxima uses Proxima data and never falls back to the Sun', () => {
  const store = useSolarStore.getState()
  store.syncCosmicExplorerMode('stars')
  const started = useSolarStore.getState().exploreStar('Proxima Centauri')
  assert.equal(started, true)
  let state = useSolarStore.getState()
  assert.equal(state.selectedName, 'Proxima Centauri')
  assert.equal(state.selectedStarId, 'proxima-centauri')
  assert.notEqual(state.selectedStarId, 'sun')
  const selected = resolveStar(state.selectedStarId)
  assert.equal(selected.radiusSolar, 0.15)
  assert.equal(selected.temperatureKelvin, 3042)
  assert.equal(selected.spectralClass, 'M5.5V')
  useSolarStore.getState().returnToStellarMap()
})

test('missing star identifiers fail closed instead of rendering the Sun', () => {
  useSolarStore.getState().clearSelection()
  const started = useSolarStore.getState().exploreStar('not-a-real-star')
  const state = useSolarStore.getState()
  assert.equal(started, false)
  assert.equal(state.selectedStarId, null)
  assert.equal(state.selectedName, null)
  assert.equal(state.starView, 'map')
})

test('star selection opens the matching panel identity', () => {
  useSolarStore.getState().syncCosmicExplorerMode('stars')
  useSolarStore.getState().selectBody('Sirius')
  const state = useSolarStore.getState()
  assert.equal(state.selectedName, 'Sirius')
  assert.equal(state.selectedObjectId, 'sirius')
  assert.equal(state.selectedStarId, 'sirius')
  assert.equal(state.selectedDeepSkyObjectId, null)
  assert.equal(state.infoPanelState, 'open')
})

test('every catalog star, including TRAPPIST-1 onward, keeps its own canonical target', () => {
  const store = useSolarStore.getState()
  store.syncCosmicExplorerMode('stars')
  const start = featuredStars.findIndex((star) => star.id === 'trappist-1')
  assert.ok(start >= 0)
  for (const star of featuredStars.slice(start)) {
    store.selectBody(star.id)
    const state = useSolarStore.getState()
    assert.equal(state.selectedObjectId, star.id, `${star.name} lost its canonical object id`)
    assert.equal(state.selectedStarId, star.id, `${star.name} lost its star id`)
    assert.equal(state.selectedName, star.name, `${star.name} resolved to another display target`)
    assert.notEqual(state.selectedObjectId, 'sun', `${star.name} fell back to the Sun`)
  }
})

test('star catalog auto-docks at galactic scale and restores locally', () => {
  const publish = useSolarStore.getState().publishCosmicSnapshot
  publish({ scale: 18.2, targetScale: 18.2, velocity: 0, domainId: 'milky-way', domainOpacities: {}, atRest: true })
  assert.equal(useSolarStore.getState().starCatalogExpanded, false)
  useSolarStore.getState().setStarCatalogExpanded(true)
  assert.equal(useSolarStore.getState().starCatalogExpanded, true)
  assert.equal(useSolarStore.getState().starCatalogManualExpanded, true)
  publish({ scale: 16.2, targetScale: 16.2, velocity: 0, domainId: 'local-stars', domainOpacities: {}, atRest: true })
  assert.equal(useSolarStore.getState().starCatalogExpanded, true)
  assert.equal(useSolarStore.getState().starCatalogManualExpanded, false)
})

test('stellar map reveals distance shells in order and retires nearer shells', () => {
  const proximaWindow = stellarScaleWindowForDistance(4.24)
  const siriusWindow = stellarScaleWindowForDistance(8.6)
  const betelgeuseWindow = stellarScaleWindowForDistance(642)
  assert.ok(proximaWindow.fullStart < siriusWindow.fullStart)
  assert.ok(siriusWindow.fullStart < betelgeuseWindow.fullStart)
  assert.ok(stellarStageOpacity(4.24, 16.05) > 0.95)
  assert.ok(stellarStageOpacity(4.24, 17.1) < 0.01)
  assert.ok(stellarStageOpacity(642, 17.1) > stellarStageOpacity(4.24, 17.1))
})

test('light-year marker radii share the exact stellar map transform', () => {
  assert.equal(stellarMapRadiusForLightYears(0), 0)
  assert.ok(stellarMapRadiusForLightYears(10) > stellarMapRadiusForLightYears(1))
  assert.ok(stellarMapRadiusForLightYears(1_000) > stellarMapRadiusForLightYears(100))
  assert.throws(() => stellarMapRadiusForLightYears(-1), RangeError)
})

test('catalog colors are derived from effective temperature rather than a repeated class swatch', () => {
  for (const star of featuredStars) {
    assert.equal(star.color, stellarColorFromTemperature(star.temperatureKelvin), `${star.name} does not use its temperature color`)
  }
  const cool = stellarColorFromTemperature(3_000).slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16))
  const solar = stellarColorFromTemperature(5_772).slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16))
  const hot = stellarColorFromTemperature(25_000).slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16))
  assert.ok(cool[0] > cool[2], 'cool stars should be warmer than blue')
  assert.ok(hot[2] > hot[0], 'hot stars should be bluer than red')
  assert.ok(solar[0] >= solar[2], 'the Sun should remain warm white')
  assert.throws(() => stellarColorFromTemperature(0), RangeError)
})

test('stellar cores stay spherical while atmosphere models encode class differences', () => {
  const vega = stellarShapeFor(resolveStar('Vega'))
  const altair = stellarShapeFor(resolveStar('Altair'))
  const proxima = stellarShapeFor(resolveStar('Proxima Centauri'))
  const betelgeuse = stellarShapeFor(resolveStar('Betelgeuse'))
  const sirius = stellarShapeFor(resolveStar('Sirius'))
  assert.equal(vega.profile, 'rapid-rotator')
  assert.deepEqual(vega.scale, [1, 1, 1])
  assert.deepEqual(altair.scale, [1, 1, 1])
  assert.ok(featuredStars.every((star) => stellarShapeFor(star).scale.every((value) => value === 1)))
  assert.equal(proxima.profile, 'compact-dwarf')
  assert.equal(betelgeuse.profile, 'supergiant-convection')
  assert.ok(betelgeuse.irregularity > sirius.irregularity)
  assert.ok(new Set(featuredStars.map((star) => stellarShapeFor(star).model)).size >= 6)
})

test('every isolated star uses the same centered observatory framing contract', () => {
  for (const star of featuredStars) {
    const framing = stellarObservatoryFramingFor(star)
    assert.ok(framing.radius >= 1.65)
    assert.ok(framing.cameraDistance > framing.radius * 4)
    assert.ok(framing.minOrbitDistance < framing.cameraDistance)
  }
})

test('clicking the already isolated star preserves observatory mode', () => {
  const store = useSolarStore.getState()
  const siriusId = starByName.Sirius.id
  store.syncCosmicExplorerMode('stars')
  store.selectBody(siriusId)
  useSolarStore.setState({ starView: 'observatory' })
  const beforeTransition = useSolarStore.getState().transitionId
  useSolarStore.getState().selectBody(siriusId)
  const state = useSolarStore.getState()
  assert.equal(state.starView, 'observatory')
  assert.equal(state.selectedStarId, siriusId)
  assert.equal(state.transitionId, beforeTransition)
})

test('stellar label layout rejects overlaps while preserving interaction priority', () => {
  const labels = layoutStellarLabels([
    { id: 'persistent', x: 300, y: 250, width: 120, height: 25, priority: 2, rank: 1 },
    { id: 'hovered', x: 304, y: 252, width: 110, height: 25, priority: 0, rank: 20 },
    { id: 'separate', x: 520, y: 250, width: 100, height: 25, priority: 2, rank: 2 },
  ], { width: 800, height: 600 })
  assert.equal(labels[0].id, 'hovered')
  assert.equal(labels.some((label) => label.id === 'separate'), true)
  for (let first = 0; first < labels.length; first += 1) {
    for (let second = first + 1; second < labels.length; second += 1) {
      assert.equal(stellarLabelRectsOverlap(labels[first].rect, labels[second].rect, 8), false)
    }
  }
})

test('stellar labels stay beside their marker with a bounded edge gap', () => {
  const [label] = layoutStellarLabels([
    { id: 'sirius', x: 400, y: 280, width: 100, height: 25, anchorGap: 16, priority: 0 },
  ], { width: 900, height: 600 })
  assert.equal(label.placement, 'right')
  assert.equal(label.rect.left, 416)
  assert.equal(label.rect.top, 267.5)
})

test('stellar labels do not cover a nearby visible marker', () => {
  const labels = layoutStellarLabels([
    { id: 'label', x: 100, y: 100, width: 100, height: 25, anchorGap: 10, priority: 0, placements: ['right'] },
    { id: 'nearby-marker', x: 160, y: 100, width: 1, height: 1, anchorRadius: 14, priority: 1, placements: [] },
  ], { width: 600, height: 400 })
  assert.equal(labels.some((label) => label.id === 'label'), false)
})

test('first star focus uses a smooth duration and never catches up in one stalled frame', () => {
  assert.equal(stellarFocusDurationForDistance(0), 1.2)
  assert.ok(Math.abs(stellarFocusDurationForDistance(120) - 1.8) < 1e-12)
  const first = advanceStellarFocus(0, 0.5, 1.2)
  assert.equal(first.elapsed, STELLAR_FOCUS_MAX_FRAME_STEP)
  assert.ok(first.eased > 0 && first.eased < 0.001)
  const midpoint = advanceStellarFocus(0.5666666666666667, 1 / 30, 1.2)
  assert.ok(Math.abs(midpoint.eased - 0.5) < 1e-9)
  assert.equal(advanceStellarFocus(1.19, 1 / 30, 1.2).complete, true)
})

test('stellar label layout enforces its viewport and label budgets', () => {
  const candidates = Array.from({ length: 12 }, (_, index) => ({
    id: `label-${index}`,
    x: 60 + index * 90,
    y: 250,
    width: 60,
    height: 25,
    priority: 2,
    rank: index,
  }))
  candidates.unshift({ id: 'offscreen', x: 3, y: 3, width: 80, height: 25, priority: 0, rank: 0 })
  const labels = layoutStellarLabels(candidates, { width: 1200, height: 600 })
  assert.equal(labels.length, 6)
  assert.equal(labels.some((label) => label.id === 'offscreen'), false)
})
