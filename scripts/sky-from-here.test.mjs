import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { isSkyFromPlanetObject, observerLocationById, observerLocationForObject, observerTravelDestinationForObject, observerTravelDestinations, SKY_FROM_PLANET_NAMES, SKY_OBSERVER_PRESETS } from '../src/data/observerLocations.js'
import { planets, majorMoons } from '../src/data/solarSystem.js'
import { featuredStars } from '../src/data/stellarCatalog.js'
import { earthSkyDirection, lunarSkyDirection } from '../src/systems/astronomy/observerSky.js'
import { observerConstellations, observerGuideStars } from '../src/data/observerConstellations.js'
import { angularSeparationDegrees, fullMoonWidthsForAngle } from '../src/systems/astronomy/angularSeparation.js'
import { useSolarStore } from '../src/store/useSolarStore.js'

test('defines the headline Sky From Here presets with stable identities', () => {
  assert.deepEqual(SKY_OBSERVER_PRESETS.map((preset) => preset.id), [
    'earth-surface',
    'mars-surface',
    'moon-surface',
    'europa-surface',
    'titan-surface',
    'trappist-1e-surface',
    'proxima-b-surface',
    'alpha-centauri-world',
    'sirius-world',
  ])
  assert.equal(new Set(SKY_OBSERVER_PRESETS.map((preset) => preset.id)).size, SKY_OBSERVER_PRESETS.length)
  for (const preset of SKY_OBSERVER_PRESETS) {
    assert.equal(observerLocationById(preset.id), preset)
    assert.ok(preset.bodies.length >= 2)
    assert.ok(preset.bodies.every((body) => body.apparentDiameterDeg > 0))
    assert.ok(preset.summary.length > 40)
    assert.ok(preset.disclosure.length > 20)
  }
})

test('allows the eight Solar System planets and the Moon to open a surface sky', () => {
  assert.deepEqual(SKY_FROM_PLANET_NAMES, [...planets.map((planet) => planet.name), 'Moon'])
  for (const object of planets) {
    const location = observerLocationForObject(object)
    assert.ok(location, `missing observer location for ${object.name}`)
    assert.ok(observerLocationById(location.id), `observer location ${location.id} cannot be restored`)
    assert.equal(isSkyFromPlanetObject(object), true)
  }
  const moon = majorMoons.find((object) => object.name === 'Moon')
  assert.equal(isSkyFromPlanetObject(moon), true)
  assert.equal(observerLocationForObject(moon)?.id, 'moon-surface')
  for (const object of [...majorMoons.filter((candidate) => candidate.name !== 'Moon'), ...featuredStars]) {
    assert.equal(isSkyFromPlanetObject(object), false, `${object.name} must not expose a sky-from-surface entry`)
    assert.equal(observerLocationForObject(object), null)
  }
})

test('observer mode keeps a natural sky with deliberate click selection', async () => {
  const [experience, store, app] = await Promise.all([
    readFile(new URL('../src/components/ObserverExperience.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/store/useSolarStore.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(experience, /generatedField\(location, count = 6200\)/)
  assert.match(experience, /interactive=\{false\} field/)
  assert.match(experience, /raycast=\{interactive \? undefined : \(\) => null\}/)
  assert.match(experience, /selectObserverSkyObject/)
  assert.match(experience, /const activeObject = selected/)
  assert.doesNotMatch(experience, /const activeObject = selected \?\? hovered/)
  assert.match(experience, /observerCameraDragging/)
  assert.match(experience, /skyObserverSuppressClickUntil/)
  assert.match(experience, /PremiumSkyControls/)
  assert.match(experience, /SurfaceTerrain/)
  assert.match(experience, /SURFACE_HORIZON_CLEARANCE_DEG/)
  assert.match(experience, /altitudeDeg < SURFACE_HORIZON_CLEARANCE_DEG/)
  assert.match(experience, /depthWrite=\{false\} depthTest renderOrder=\{21\}/)
  assert.match(experience, /premiumSkyboxUrls/)
  assert.match(experience, /skybox-2k\/front\.png/)
  assert.match(experience, /function PremiumCubeSky/)
  assert.match(experience, /skyObserverPanorama = 'premium-2k-cubemap'/)
  assert.match(experience, /function ObserverCelestialGuides/)
  assert.match(experience, /observerConstellations/)
  assert.match(experience, /data-sky-compass/)
  assert.match(experience, /skyObserverDeepSkyRender = 'disabled-for-natural-sky'/)
  assert.match(store, /observerViewMode: 'surface'/)
  assert.match(store, /observerAtmosphereEnabled: false/)
  assert.match(store, /state\.observerSelectedSkyObject\?\.id === nextObject\?\.id/)
  assert.doesNotMatch(store, /selectObserverSkyObject:[\s\S]*?observerFocusRequest: direction/)
  assert.match(store, /focusObserverSkyObject:[\s\S]*?observerFocusRequest/)
  assert.match(store, /setObserverCameraDragging/)
  assert.match(store, /observerSceneReady: false/)
  assert.match(store, /setObserverSceneReady/)
  assert.match(app, /data-observer-loading/)
  assert.match(app, /aria-label="Loading Sky From Here"/)
  assert.match(app, /Preparing observer sky/)
  assert.equal(observerLocationById('sun-orbit'), null)
})

test('guide and local-time changes preserve the manually chosen observer camera', async () => {
  const source = await readFile(new URL('../src/components/ObserverExperience.jsx', import.meta.url), 'utf8')
  assert.match(source, /function PremiumSkyControls\(\{ initialDirection, initialViewKey, focusRequest \}\)/)
  assert.match(source, /if \(appliedInitialViewKey\.current === initialViewKey\) return/)
  assert.match(source, /appliedInitialViewKey\.current = initialViewKey/)
  assert.match(source, /initialViewKey=\{location\.id\}/)
  assert.doesNotMatch(source, /useEffect\(\(\) => \{ aimAt\(initialDirection, true\) \}, \[initialDirection\]\)/)
  assert.match(source, /setObserverTimeOfDay\(Number\(event\.target\.value\)\)/)
  assert.match(source, /onClick=\{toggleObserverGuides\}/)
})

test('Earth and lunar observer directions use date-aware topocentric models', () => {
  const solstice = Date.parse('2026-06-21T00:00:00Z')
  const noonSun = earthSkyDirection('Sun', solstice, 12, 51.4779, 0)
  assert.ok(noonSun.altitudeDeg > 61 && noonSun.altitudeDeg < 63)
  assert.ok(noonSun.azimuthDeg > 178 && noonSun.azimuthDeg < 182)
  const lunarEarth = lunarSkyDirection('Earth', solstice)
  assert.ok(lunarEarth.altitudeDeg > 89)
  assert.equal(lunarEarth.model, 'lunar-topocentric')
})

test('celestial guides connect stable real-star coordinates', () => {
  const ids = new Set(observerGuideStars.map((star) => star.id))
  assert.equal(ids.size, observerGuideStars.length)
  assert.ok(observerConstellations.length >= 5)
  for (const constellation of observerConstellations) {
    assert.ok(constellation.stars.every((star) => star && Number.isFinite(star.rightAscensionDeg) && Number.isFinite(star.declinationDeg)))
    assert.ok(constellation.connections.every(([from, to]) => constellation.stars[from] && constellation.stars[to]))
  }
})

test('uses physically recognizable angular-scale anchors for featured skies', () => {
  const europa = observerLocationById('europa-surface')
  const moon = observerLocationById('moon-surface')
  const trappist = observerLocationById('trappist-1e-surface')
  const earth = observerLocationById('earth-surface')
  assert.ok(europa.bodies.find((body) => body.name === 'Jupiter').apparentDiameterDeg > 10)
  assert.ok(moon.bodies.find((body) => body.name === 'Earth').apparentDiameterDeg > 1.8)
  assert.ok(trappist.bodies.find((body) => body.name === 'TRAPPIST-1').apparentDiameterDeg > 2)
  assert.ok(earth.bodies.some((body) => body.name === 'Moon' && body.periodDays > 20))
  assert.ok(earth.bodies.filter((body) => ['Venus', 'Mars', 'Jupiter', 'Saturn'].includes(body.name)).length >= 4)
})

test('angular ruler calculates real great-circle separations and Moon-width equivalents', () => {
  assert.equal(angularSeparationDegrees([1, 0, 0], [0, 1, 0]), 90)
  assert.equal(angularSeparationDegrees([2, 0, 0], [4, 0, 0]), 0)
  assert.equal(fullMoonWidthsForAngle(12.5), 25)
  assert.equal(angularSeparationDegrees([0, 0, 0], [1, 0, 0]), null)
})

test('observer measurement mode captures two deliberate sky selections and then starts a new pair', () => {
  const store = useSolarStore.getState()
  store.openObserverMode('earth-surface')
  useSolarStore.getState().toggleObserverAngularMeasure()
  useSolarStore.getState().selectObserverSkyObject({ id: 'a', name: 'A' }, [1, 0, 0])
  useSolarStore.getState().selectObserverSkyObject({ id: 'b', name: 'B' }, [0, 1, 0])
  assert.deepEqual(useSolarStore.getState().observerAngularMeasurePoints.map((point) => point.id), ['a', 'b'])
  useSolarStore.getState().selectObserverSkyObject({ id: 'c', name: 'C' }, [0, 0, 1])
  assert.deepEqual(useSolarStore.getState().observerAngularMeasurePoints.map((point) => point.id), ['c'])
  useSolarStore.getState().closeObserverMode()
  assert.equal(useSolarStore.getState().observerAngularMeasureEnabled, false)
  assert.deepEqual(useSolarStore.getState().observerAngularMeasurePoints, [])
})

test('View Sky uses a compact education HUD and renders the angular lesson in the scene', async () => {
  const source = await readFile(new URL('../src/components/ObserverExperience.jsx', import.meta.url), 'utf8')
  assert.match(source, /data-sky-control-density="compact"/)
  assert.match(source, /w-\[min\(760px,calc\(100vw-1\.5rem\)\)\]/)
  assert.match(source, /function ObserverAngularMeasurement\(\)/)
  assert.match(source, /<ObserverAngularMeasurement \/>/)
  assert.match(source, /full Moons/)
  assert.match(source, /Atmospheric path/)
  assert.match(source, /\[\[0, 'Night'\], \[6, 'Dawn'\], \[12, 'Noon'\], \[19, 'Dusk'\]\]/)
})

test('observer transit exposes every supported destination exactly once', () => {
  const destinations = observerTravelDestinations()
  assert.equal(new Set(destinations.map((destination) => destination.id)).size, destinations.length)
  assert.ok(destinations.some((destination) => destination.id === 'earth-surface'))
  assert.ok(destinations.some((destination) => destination.id === 'solar-neptune'))
  assert.ok(destinations.some((destination) => destination.hostStarId !== 'sun'))
  assert.ok(destinations.every((destination) => destination.name && destination.horizonColor))
})

test('right-click travel resolves only eligible sky objects and never the current location', () => {
  assert.equal(observerTravelDestinationForObject({ id: 'local-mars', name: 'Mars' }, 'earth-surface')?.id, 'mars-surface')
  assert.equal(observerTravelDestinationForObject({ id: 'proxima-centauri', name: 'Proxima Centauri' }, 'earth-surface')?.id, 'proxima-b-surface')
  assert.equal(observerTravelDestinationForObject({ id: 'local-mars', name: 'Mars' }, 'mars-surface'), null)
  assert.equal(observerTravelDestinationForObject({ id: 'local-sun', name: 'Sun' }, 'earth-surface'), null)
  assert.equal(observerTravelDestinationForObject({ id: 'local-phobos', name: 'Phobos' }, 'mars-surface'), null)
})

test('observer transit keeps its curtain up while the destination scene becomes ready', () => {
  useSolarStore.getState().openObserverMode('earth-surface')
  useSolarStore.getState().startObserverTransit('mars-surface')
  assert.deepEqual(useSolarStore.getState().observerTransit, {
    active: true, phase: 'elevating', fromId: 'earth-surface', toId: 'mars-surface',
  })
  useSolarStore.getState().setObserverTransitPhase('warping')
  useSolarStore.getState().commitObserverTransitDestination()
  assert.equal(useSolarStore.getState().observerLocationId, 'mars-surface')
  assert.equal(useSolarStore.getState().observerSceneReady, false)
  assert.equal(useSolarStore.getState().observerTransit.phase, 'arriving')
  useSolarStore.getState().setObserverSceneReady(true)
  useSolarStore.getState().finishObserverTransit()
  assert.equal(useSolarStore.getState().observerTransit.active, false)
  useSolarStore.getState().closeObserverMode()
})
