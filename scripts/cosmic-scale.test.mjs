import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import * as THREE from 'three'
import {
  applyZoomInput,
  blackHoleRevealStagesForCosmicScale,
  blackHoleVisualScaleForCameraDistance,
  calculateDomainOpacities,
  cosmicCameraLandingDirection,
  cosmicCameraDistanceForScale,
  convertPositionBetweenFrames,
  COSMIC_DOMAINS,
  COSMIC_THRESHOLDS,
  createCosmicScaleRuntime,
  createReferenceFrame,
  createZoomState,
  formatDistance,
  formatScale,
  frameToWorldPosition,
  integrateZoom,
  METERS_PER_ASTRONOMICAL_UNIT,
  METERS_PER_PARSEC,
  metersToScale,
  milkyWayVisualScaleForCosmicScale,
  resolveCosmicDomain,
  worldToFramePosition,
} from '../src/systems/cosmicScale/index.js'
import { FEATURED_LOCAL_STARS } from '../src/data/cosmicScale/proceduralCosmicData.js'
import { starByName } from '../src/data/stellarCatalog.js'
import {
  SOLAR_FADE_END_SCALE,
  SOLAR_FADE_START_SCALE,
  SOLAR_RECESSION_UNMOUNT_SCALE,
  solarSystemDomainVisible,
  solarSystemFadeOpacity,
} from '../src/systems/solarSystemRecession.js'

const closeTo = (actual, expected, epsilon = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} is not within ${epsilon} of ${expected}`)
}

test('defines contiguous cosmic domains and explicit transition overlaps', () => {
  assert.deepEqual(COSMIC_DOMAINS.map((domain) => domain.id), [
    'planetary',
    'inner-solar-system',
    'outer-solar-system',
    'trans-neptunian',
    'oort-cloud',
    'interstellar',
    'local-stars',
    'stellar-neighborhood',
    'galactic-region',
    'milky-way',
    'galactic-center',
    'black-hole',
  ])
  assert.equal(COSMIC_THRESHOLDS.length, COSMIC_DOMAINS.length - 1)
  for (const threshold of COSMIC_THRESHOLDS) {
    assert.ok(threshold.overlap.minScale < threshold.scale)
    assert.ok(threshold.overlap.maxScale > threshold.scale)
    assert.ok(threshold.hysteresis.backwardScale < threshold.scale)
    assert.ok(threshold.hysteresis.forwardScale > threshold.scale)
  }
})

test('uses hysteresis to prevent domain chatter around thresholds', () => {
  const threshold = COSMIC_THRESHOLDS[0]
  assert.equal(resolveCosmicDomain(threshold.scale + 0.01, 'planetary').id, 'planetary')
  assert.equal(resolveCosmicDomain(threshold.hysteresis.forwardScale + 0.001, 'planetary').id, 'inner-solar-system')
  assert.equal(resolveCosmicDomain(threshold.scale - 0.01, 'inner-solar-system').id, 'inner-solar-system')
  assert.equal(resolveCosmicDomain(threshold.hysteresis.backwardScale - 0.001, 'inner-solar-system').id, 'planetary')
})

test('crossfades only adjacent domains and preserves total opacity', () => {
  for (const threshold of COSMIC_THRESHOLDS) {
    const opacities = calculateDomainOpacities(threshold.scale)
    closeTo(opacities[threshold.from], 0.5)
    closeTo(opacities[threshold.to], 0.5)
    closeTo(Object.values(opacities).reduce((sum, value) => sum + value, 0), 1)
    assert.equal(Object.values(opacities).filter((value) => value > 0).length, 2)
  }
})

test('formats physical distances and logarithmic scales with astronomical units', () => {
  assert.equal(formatDistance(METERS_PER_ASTRONOMICAL_UNIT), '1 AU')
  assert.equal(formatDistance(METERS_PER_PARSEC, { unit: 'pc' }), '1 pc')
  const label = formatScale(metersToScale(METERS_PER_ASTRONOMICAL_UNIT))
  assert.match(label, /^10\^11\.17 m \(1 AU\)$/)
})

test('integrates zoom target and velocity consistently across frame rates', () => {
  const initial = applyZoomInput(createZoomState(11), 300)
  assert.ok(initial.targetScale > initial.scale)
  assert.ok(initial.velocity > 0)

  const wheelUp = applyZoomInput(createZoomState(11), -300)
  assert.ok(wheelUp.targetScale < wheelUp.scale, 'wheel up must zoom inward')
  assert.ok(wheelUp.velocity < 0)

  let at60Fps = initial
  let at120Fps = initial
  for (let index = 0; index < 120; index += 1) at60Fps = integrateZoom(at60Fps, 1 / 60)
  for (let index = 0; index < 240; index += 1) at120Fps = integrateZoom(at120Fps, 1 / 120)
  closeTo(at60Fps.scale, at120Fps.scale, 1e-10)
  closeTo(at60Fps.velocity, at120Fps.velocity, 1e-10)
  closeTo(at60Fps.scale, initial.targetScale, 1e-4)
})

test('keeps camera distance monotonic across the full cosmic zoom range', () => {
  let previousDistance = cosmicCameraDistanceForScale(5.5)
  for (let scale = 5.51; scale <= 21; scale += 0.01) {
    const distance = cosmicCameraDistanceForScale(scale)
    assert.ok(distance >= previousDistance, `camera distance reversed near scale ${scale.toFixed(2)}`)
    previousDistance = distance
  }
})

test('Milky Way destination lands on a visible, framed galactic disk', () => {
  const domain = COSMIC_DOMAINS.find((candidate) => candidate.id === 'milky-way')
  assert.equal(domain.focusScale, 19.64)
  const galaxyRadius = 72 * milkyWayVisualScaleForCosmicScale(domain.focusScale)
  assert.ok(galaxyRadius < cosmicCameraDistanceForScale(domain.focusScale) / 1.5)
  assert.throws(() => milkyWayVisualScaleForCosmicScale(Number.NaN), RangeError)
})

test('cosmic checkpoints use stable destination-facing camera directions', () => {
  const solar = cosmicCameraLandingDirection('solar-system')
  const galaxy = cosmicCameraLandingDirection('milky-way')
  const core = cosmicCameraLandingDirection('galactic-core')

  assert.deepEqual(solar, cosmicCameraLandingDirection('outer-solar-system'))
  assert.deepEqual(core, cosmicCameraLandingDirection('galactic-center'))
  assert.ok(galaxy[1] > solar[1], 'Milky Way landing should reveal the disk from above')
  assert.ok(galaxy[2] > 0, 'Milky Way landing must face the galactic origin')

  const destination = new THREE.Vector3(...galaxy).normalize()
  const oppositeStart = destination.clone().negate()
  const fullRotation = new THREE.Quaternion().setFromUnitVectors(oppositeStart, destination)
  const halfwayRotation = new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), fullRotation, 0.5)
  const halfwayDirection = oppositeStart.clone().applyQuaternion(halfwayRotation).normalize()
  assert.ok(halfwayDirection.toArray().every(Number.isFinite), 'opposite-facing Travel poses must follow a finite landing arc')
  assert.ok(Math.abs(halfwayDirection.length() - 1) < 1e-9)
})

test('keeps the Solar System fixed while fading it naturally into the distance', () => {
  assert.equal(solarSystemFadeOpacity(12.15), 1)
  assert.equal(solarSystemFadeOpacity(SOLAR_FADE_START_SCALE), 1)
  assert.equal(solarSystemFadeOpacity(SOLAR_FADE_END_SCALE), 0)
  assert.equal(solarSystemDomainVisible(SOLAR_RECESSION_UNMOUNT_SCALE - 0.01), true)
  assert.equal(solarSystemDomainVisible(SOLAR_RECESSION_UNMOUNT_SCALE), false)
  let previousOpacity = 1
  for (let scale = SOLAR_FADE_START_SCALE; scale <= SOLAR_FADE_END_SCALE; scale += 0.01) {
    const opacity = solarSystemFadeOpacity(scale)
    assert.ok(opacity <= previousOpacity, `Solar System fade reversed near ${scale.toFixed(2)}`)
    previousOpacity = opacity
  }
  assert.equal(solarSystemFadeOpacity(20, false), 1)
  assert.throws(() => solarSystemFadeOpacity(Number.NaN), RangeError)
})

test('keeps the black hole readable at maximum camera distance without enlarging the close observatory', () => {
  assert.equal(blackHoleVisualScaleForCameraDistance(24.35), 1)
  assert.equal(blackHoleVisualScaleForCameraDistance(241.37), 6)
  assert.ok(blackHoleVisualScaleForCameraDistance(120) > 1)
  assert.throws(() => blackHoleVisualScaleForCameraDistance(Number.NaN), RangeError)
})

test('reveals the black-hole observatory in ordered, continuous stages', () => {
  const beforeApproach = blackHoleRevealStagesForCosmicScale(20.3)
  const galacticApproach = blackHoleRevealStagesForCosmicScale(20.42)
  const transition = blackHoleRevealStagesForCosmicScale(20.72)
  const observatory = blackHoleRevealStagesForCosmicScale(21)

  assert.deepEqual(beforeApproach, { approach: 0, accretion: 0, horizon: 0, settled: 0 })
  assert.ok(galacticApproach.approach > galacticApproach.accretion)
  assert.equal(galacticApproach.horizon, 0)
  assert.ok(transition.approach > transition.accretion)
  assert.ok(transition.accretion > transition.horizon)
  assert.equal(observatory.approach, 1)
  assert.equal(observatory.accretion, 1)
  assert.equal(observatory.horizon, 1)
  assert.equal(observatory.settled, 1)

  let previous = blackHoleRevealStagesForCosmicScale(20.3)
  for (let scale = 20.31; scale <= 21; scale += 0.01) {
    const current = blackHoleRevealStagesForCosmicScale(scale)
    for (const stage of Object.keys(current)) assert.ok(current[stage] >= previous[stage], `${stage} reveal reversed near ${scale.toFixed(2)}`)
    previous = current
  }
  assert.throws(() => blackHoleRevealStagesForCosmicScale(Number.NaN), RangeError)
})

test('stages the post-galactic universe before the black-hole observatory', async () => {
  const source = await readFile(new URL('../src/components/cosmicScale/BeyondMilkyWay.jsx', import.meta.url), 'utf8')
  const stages = ['Local Group', 'Virgo Supercluster', 'Laniakea', 'Observable Universe']
  let previous = -1
  for (const stage of stages) {
    const index = source.indexOf(`title="${stage}"`)
    assert.ok(index > previous, `${stage} must follow the prior cosmic stage`)
    previous = index
  }
  assert.match(source, /VolumetricTransit/)
  assert.match(source, /beyond-milky-way-progression/)
  assert.match(source, /localGroup = smooth\(19\.72, 19\.82, scale\)/)
  assert.match(source, /universe = smooth\(20\.55, 20\.65, scale\)/)
})

test('round-trips positions through translated and rotated reference frames', () => {
  const frame = createReferenceFrame({
    id: 'rotated',
    originMeters: [1_000, 2_000, 3_000],
    metersPerUnit: 100,
    basis: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  })
  const render = worldToFramePosition([1_500, 1_800, 3_100], frame)
  assert.deepEqual(render, [1, -2, -5])
  assert.deepEqual(frameToWorldPosition(render, frame), [1_500, 1_800, 3_100])

  const target = createReferenceFrame({ originMeters: [1_000, 2_000, 3_000], metersPerUnit: 50 })
  assert.deepEqual(convertPositionBetweenFrames(render, frame, target), [10, -4, 2])

  const vectorLike = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this } }
  assert.equal(worldToFramePosition([1_500, 1_800, 3_100], frame, vectorLike), vectorLike)
  assert.deepEqual([vectorLike.x, vectorLike.y, vectorLike.z], render)
})

test('runtime exposes cached snapshots, subscriptions, and automatic frame changes', () => {
  const threshold = COSMIC_THRESHOLDS[0]
  const runtime = createCosmicScaleRuntime({ scale: threshold.scale - 0.2 })
  let notifications = 0
  const unsubscribe = runtime.subscribe(() => { notifications += 1 })
  const originalSnapshot = runtime.getSnapshot()
  assert.equal(originalSnapshot.domainId, 'planetary')
  assert.equal(runtime.getSnapshot(), originalSnapshot)

  runtime.setTargetScale(threshold.scale + 0.4)
  for (let index = 0; index < 120; index += 1) runtime.update(1 / 60)
  const snapshot = runtime.getSnapshot()
  assert.equal(snapshot.domainId, 'inner-solar-system')
  assert.equal(snapshot.referenceFrame.id, 'inner-solar-system')
  closeTo(Object.values(snapshot.domainOpacities).reduce((sum, value) => sum + value, 0), 1)
  assert.ok(notifications > 1)

  unsubscribe()
  runtime.destroy()
})

test('every interactive local-star marker resolves to one exact catalog target', () => {
  const requiredTargets = [
    'Sun',
    'Sirius',
    'Proxima Centauri',
    'Alpha Centauri A',
    'Alpha Centauri B',
    "Barnard's Star",
    'Wolf 359',
    'Vega',
    'Procyon',
  ]
  const markerNames = FEATURED_LOCAL_STARS.map((star) => star.name)
  assert.equal(new Set(markerNames).size, markerNames.length)
  requiredTargets.forEach((name) => assert.ok(markerNames.includes(name), `Missing local marker for ${name}`))
  FEATURED_LOCAL_STARS.forEach((marker) => {
    assert.equal(starByName[marker.name]?.name, marker.name, `Marker ${marker.id} does not resolve exactly`)
  })
})
