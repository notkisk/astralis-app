import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const { actionsForObjectType } = await vite.ssrLoadModule('/src/systems/contextActions/contextActionCatalog.ts')
const { fitContextMenuToViewport } = await vite.ssrLoadModule('/src/systems/contextActions/contextMenuLayout.js')
const { executeSceneTool } = await vite.ssrLoadModule('/src/systems/sceneTools/sceneToolRuntime.ts')
const { getSceneObject } = await vite.ssrLoadModule('/src/data/sceneObjectCatalog.ts')
const { useSolarStore } = await vite.ssrLoadModule('/src/store/useSolarStore.js')
const { deepSkyObjects } = await vite.ssrLoadModule('/src/data/deepSkyObjects.js')
const { constellationData } = await vite.ssrLoadModule('/src/data/constellations.js')
test.after(() => vite.close())

test('Mars moons are visual-only targets and always resolve to Mars', () => {
  const store = useSolarStore.getState()
  store.clearSelection()
  store.selectBody('Phobos')
  assert.equal(useSolarStore.getState().selectedName, 'Mars')
  store.selectBody('Deimos')
  assert.equal(useSolarStore.getState().selectedName, 'Mars')
})

test('cinematic command retains its target and starts a camera sequence', () => {
  const store = useSolarStore.getState()
  store.clearSelection()
  const result = executeSceneTool('createCameraSequence', { id: 'Mars' })
  const state = useSolarStore.getState()
  assert.equal(result.success, true)
  assert.equal(state.selectedName, 'Mars')
  assert.equal(state.cameraSequence.targetId, 'Mars')
  assert.equal(state.cameraSequence.active, true)
})

test('context commands vary by celestial object and catalog deep-sky targets', () => {
  const planetActions = actionsForObjectType('planet').map((action) => action.id)
  const starActions = actionsForObjectType('star').map((action) => action.id)
  const nebulaActions = actionsForObjectType('nebula').map((action) => action.id)
  assert.deepEqual(['guided-tour', 'surface-view'].every((id) => planetActions.includes(id)), true)
  assert.equal(planetActions.includes('orbit-view'), false)
  assert.equal(planetActions.includes('scientific-data'), false)
  assert.equal(starActions.includes('surface-view'), false)
  assert.equal(starActions.includes('guided-tour'), false)
  assert.equal(nebulaActions.includes('sunlight'), false)
  assert.equal(nebulaActions.includes('cinematic'), false)
  assert.equal(actionsForObjectType('planet').some((action) => action.id === 'visualize'), true)
  assert.equal(actionsForObjectType('spacecraft').some((action) => action.id === 'visualize'), false)
  assert.equal(getSceneObject('orion-nebula')?.objectType, 'nebula')
})

test('deep-sky targets cannot start cinematic camera sequences', () => {
  const store = useSolarStore.getState()
  store.completeCameraSequence(store.cameraSequence.id)
  const result = executeSceneTool('createCameraSequence', { id: 'orion-nebula' })
  assert.equal(result.success, false)
  assert.equal(useSolarStore.getState().cameraSequence.active, false)
})

test('star magnetic-field action toggles a star-targeted scene overlay', () => {
  const store = useSolarStore.getState()
  store.clearSceneOverlays()
  const enabled = executeSceneTool('showMagneticField', { id: 'sirius' })
  assert.equal(enabled.success, true)
  assert.equal(useSolarStore.getState().sceneOverlays.some((overlay) => overlay.type === 'magnetic-field' && overlay.targetIds.includes('sirius')), true)
  const disabled = executeSceneTool('showMagneticField', { id: 'sirius' })
  assert.equal(disabled.success, true)
  assert.equal(useSolarStore.getState().sceneOverlays.some((overlay) => overlay.type === 'magnetic-field' && overlay.targetIds.includes('sirius')), false)
})

test('catalog controls and relationship rendering have no hidden hover or orphan-line path', async () => {
  const [solarScene, hud, regionalCloud, stellarObservatory] = await Promise.all([
    readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/cosmicScale/RegionalStellarCloud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/StellarObservatory.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(solarScene, /const visualScale = visualRadius/)
  assert.doesNotMatch(solarScene, /visualRadius \* \(isHovered/)
  assert.doesNotMatch(hud, /if \(selectedName\) setCatalogExpanded\(false\)/)
  assert.match(hud, /aria-label="Close planet catalog"/)
  assert.match(hud, /aria-label="Collapse planet catalog"/)
  assert.match(hud, /aria-label="Expand planet catalog"/)
  assert.match(hud, /aria-label="Close star catalog"/)
  assert.match(hud, /aria-label="Collapse star catalog"/)
  assert.match(hud, /aria-label="Expand star catalog"/)
  assert.match(hud, /explorerMode !== 'deep-space' && <DistanceUnitToggle/)
  assert.match(hud, /explorerMode === 'solar' && <div className="flex border border-cyan-300\/20">/)
  assert.doesNotMatch(regionalCloud, /CatmullRomCurve3|createSpurGeometry|regionalRelationships/)
  assert.match(solarScene, /Recognized constellation outline/)
  assert.doesNotMatch(solarScene, /<CelestialNavigationOverlay opacity=\{constellationOpacity\}/)
  assert.match(solarScene, /canvas\.dataset\.constellationEndpointsValid/)
  assert.match(solarScene, /canvas\.dataset\.renderFrameP95Ms/)
  assert.match(solarScene, /function easeInOutCubic/)
  assert.doesNotMatch(solarScene, /easeOutBack/)
  assert.match(solarScene, /modeSwitchRef\.current/)
  assert.match(stellarObservatory, /const persistent = cosmicScale < 17\.25/)
  assert.match(stellarObservatory, /layoutStellarLabels\(candidates, size(?:,|\))/)
  assert.match(stellarObservatory, /mapContextOpacity = 1 - THREE\.MathUtils\.smoothstep/)
  assert.equal(deepSkyObjects.every((object) => Array.isArray(object.associations) && object.associations.length > 0), true)
})

test('constellation outlines use identifiable real-star endpoints with no orphan connections', () => {
  assert.ok(constellationData.length >= 6)
  for (const constellation of constellationData) {
    assert.equal(constellation.layerKind, 'recognized-constellation-outline')
    assert.ok(constellation.nodes.length >= 4)
    assert.equal(new Set(constellation.nodes.map((node) => node.id)).size, constellation.nodes.length)
    for (const node of constellation.nodes) {
      assert.match(node.id, /^sky-star-/)
      assert.ok(node.name.length >= 3)
      assert.equal(node.catalogKind, 'sky-reference-star')
      assert.ok(Number.isFinite(node.rightAscensionDeg) && node.rightAscensionDeg >= 0 && node.rightAscensionDeg < 360)
      assert.ok(Number.isFinite(node.declinationDeg) && node.declinationDeg >= -90 && node.declinationDeg <= 90)
      assert.ok(Number.isFinite(node.apparentMagnitude))
      assert.ok(Math.abs(Math.hypot(...node.position) - 1) < 1e-9)
    }
    for (const [from, to] of constellation.connections) {
      assert.ok(constellation.nodes[from], `${constellation.name} has an orphan start endpoint`)
      assert.ok(constellation.nodes[to], `${constellation.name} has an orphan end endpoint`)
      assert.notEqual(from, to)
    }
  }
})

test('constellation selection opens a dedicated panel in Star Explorer without stealing the camera', () => {
  useSolarStore.getState().syncCosmicExplorerMode('stars')
  const before = useSolarStore.getState().transitionId
  useSolarStore.getState().selectConstellation('orion')
  const state = useSolarStore.getState()
  assert.equal(state.selectedConstellationId, 'orion')
  assert.equal(state.selectedStarId, null)
  assert.equal(state.infoPanelState, 'open')
  assert.equal(state.transitionId, before)
  useSolarStore.getState().selectConstellation(null)
})

test('AI and information panels share one responsive fixed layout contract', async () => {
  const [app, hud, timeline, css] = await Promise.all([
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/timeline/UniversalTimeline.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
  ])
  assert.match(app, /data-info-open=/)
  assert.doesNotMatch(app, /data-info-docked=/)
  assert.match(app, /data-ai-open=/)
  assert.match(css, /--viewport-right: calc\(var\(--info-panel-width\) \+ var\(--ai-panel-width\)\)/)
  assert.match(css, /@property --viewport-right/)
  assert.match(css, /transition:\s*--viewport-right var\(--panel-motion-duration\)/)
  assert.match(css, /\.scene-viewport > div\s*{[^}]*var\(--viewport-shift\)/s)
  assert.match(css, /\.ai-assistant-panel\s*{[^}]*translate3d\(100%/s)
  assert.match(hud, /data-open={chatOpen}/)
  assert.match(hud, /inert={!chatOpen/)
  assert.doesNotMatch(hud, /if \(!chatOpen\) return null/)
  assert.match(hud, /data-time-controls[\s\S]*var\(--viewport-right\)/)
  assert.match(timeline, /data-universal-timeline[\s\S]*var\(--viewport-right\)/)
  assert.doesNotMatch(timeline, /reservedPanelWidth|const chatOpen/)
  assert.match(css, /\.explorer-workspace\[data-info-open="true"\] \.ai-assistant-panel/)
  assert.match(css, /@media \(max-width: 899px\)/)
  assert.match(css, /\.explorer-workspace\[data-info-open="true"\]\[data-ai-open="true"\] \.celestial-info-panel/)
  assert.doesNotMatch(hud, /right-\[460px\]|right-\[390px\]/)
  assert.doesNotMatch(hud, /toggleInfoPanelDocked|Float information panel|Dock information panel/)
})

test('auxiliary side panels stay compact while the Solar System planet catalog keeps its width', async () => {
  const [app, hud, observer, overlay, css] = await Promise.all([
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/ObserverExperience.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/sceneTools/SceneToolOverlay.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
  ])
  assert.match(app, /\? 344 : 336/)
  assert.match(app, /explorerMode === 'deep-space' \? 304/)
  assert.match(css, /--ai-panel-width: 312px/)
  assert.match(hud, /catalogExpanded \? 'w-\[268px\]' : 'w-\[52px\]'/)
  assert.match(hud, /w-\[min\(336px,calc\(100vw-2rem\)\)\]/)
  assert.match(observer, /w-\[min\(320px,calc\(100vw-2rem\)\)\]/)
  assert.match(overlay, /w-\[min\(276px,calc\(100vw-2rem\)\)\]/)
  assert.match(hud, /catalogExpanded \? 'w-52' : 'w-\[52px\]'/)
})

test('star selection lands on the selected star without a Sun route and the catalog stays in the viewport', async () => {
  const [scene, zoomController, observatory, hud] = await Promise.all([
    readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/CosmicZoomController.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/StellarObservatory.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(scene, /positionsRef\.current\[selectedBody\.id\] \?\? positionsRef\.current\[selectedBody\.name\]/)
  assert.match(scene, /starView === 'observatory' \? 0\.82 : 0\.74/)
  assert.match(scene, /mapStarDuration = stellarFocusDurationForDistance\(travelDistance\)/)
  assert.match(scene, /const bodyPosition = observingStar[\s\S]*\? new THREE\.Vector3\(\)/)
  assert.match(scene, /const currentOrbitOffset = camera\.position\.clone\(\)\.sub\(controlsRef\.current\.target\)/)
  assert.match(scene, /if \(focusingMapStar\) cosmicScaleRuntime\.setScale\(cosmicScaleRuntime\.getSnapshot\(\)\.scale\)/)
  assert.doesNotMatch(scene, /addScaledVector\(viewDirection\.normalize\(\), 42\)/)
  assert.match(scene, /OrbitZoomTuning controlsRef=\{controlsRef\} inertial=\{isolatedStarView\}/)
  assert.match(scene, /zoomVelocityRef\.current \*= Math\.exp\(-7\.2 \* delta\)/)
  assert.match(scene, /starView !== 'observatory'/)
  assert.match(zoomController, /positionsRef\?\.current\?\.\[selectedObjectId\] \?\? positionsRef\?\.current\?\.\[selectedName\]/)
  assert.doesNotMatch(observatory, /selected-star-navigation-route|dashed\s+dashSize/)
  assert.match(observatory, /maxLabels: cosmicScale < 17\.25 \? 8 : 6/)
  assert.match(observatory, /markerPadding: cosmicScale < 17\.25 \? 7 : 9/)
  assert.match(hud, /max-h-\[calc\(100svh-8rem\)\] flex-col overflow-hidden/)
  assert.match(hud, /star-catalog-scroll mt-2 min-h-0 flex-1/)
  assert.doesNotMatch(hud, /max-h-\[45vh\]|>Routes</)
})

test('star focus has exclusive camera ownership and does not combine with panel motion', async () => {
  const [zoomController, css, app] = await Promise.all([
    readFile(new URL('../src/components/CosmicZoomController.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(zoomController, /const liveCameraTransitionActive = useSolarStore\.getState\(\)\.cameraTransitionActive/)
  assert.match(zoomController, /focusedMapStar && liveCameraTransitionActive/)
  assert.doesNotMatch(zoomController, /!cameraTransitionActive && shouldSyncCamera/)
  assert.match(app, /data-star-view=\{starView\}/)
  assert.match(zoomController, /pendingCameraSyncRef\.current = false/)
  assert.match(css, /data-star-view="map"[\s\S]*--viewport-right: 0px[\s\S]*--viewport-shift: 0px/)
  const scene = await readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8')
  assert.match(scene, /mapStarFocus: false/)
  assert.match(scene, /skipAdvance = transitionRef\.current\.mapStarFocus/)
  assert.match(scene, /advanceStellarFocus\(transitionRef\.current\.elapsed, delta, transitionRef\.current\.mapStarDuration\)/)
  assert.match(scene, /if \(modeSwitchRef\.current && !transitionRef\.current\.mapStarFocus\)/)
  assert.doesNotMatch(scene, /settleCriticalDamping\(camera\.position/)
})

test('isolated stars load behind a readiness gate and expose observatory-only context controls', async () => {
  const [app, hud, observatory, contextMenu, visualizations, store] = await Promise.all([
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/StellarObservatory.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/contextMenu/ContextActionMenu.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/sceneTools/SceneVisualizations.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/store/useSolarStore.js', import.meta.url), 'utf8'),
  ])
  assert.match(app, /data-stellar-observatory-loading="true"/)
  assert.match(app, /stellarPresentationReady/)
  assert.match(app, /requestAnimationFrame\(\(\) => setStellarPresentationReady\(true\)\)/)
  assert.match(store, /stellarObservatoryReady: false/)
  assert.match(observatory, /markStellarObservatoryReady\(\)/)
  assert.match(hud, /data-stellar-observatory-context/)
  assert.match(contextMenu, /menu\.context === 'stellar-observatory'/)
  assert.match(contextMenu, /menu\.objectType === 'star' && !stellarObservatoryContext && !observerContext/)
  assert.match(observatory, /\(starView === 'map' \|\| !selectedStar\)/)
  assert.match(observatory, /delta \/ 1\.58/)
  assert.match(visualizations, /object\?\.objectType === 'star'/)
  assert.match(visualizations, /rawDisplayRadius/)
  assert.match(visualizations, /depthTest=\{false\}/)
  assert.doesNotMatch(observatory.slice(observatory.indexOf('function MapStarMarker'), observatory.indexOf('function StellarMapLabels')), /onContextMenu/)
})

test('stellar map reuses invisible interaction assets and one shader clock without reducing visible model detail', async () => {
  const observatory = await readFile(new URL('../src/components/StellarObservatory.jsx', import.meta.url), 'utf8')
  assert.match(observatory, /const MAP_HIT_GEOMETRY = new THREE\.SphereGeometry\(1, 12, 8\)/)
  assert.match(observatory, /const MAP_CORE_GEOMETRY = new THREE\.SphereGeometry\(1, 32, 32\)/)
  assert.match(observatory, /const MAP_CORONA_GEOMETRY = new THREE\.SphereGeometry\(1, 36, 36\)/)
  assert.match(observatory, /new THREE\.MeshBasicMaterial\(\{ visible: false \}\)/)
  assert.match(observatory, /function StellarAnimationClock\(\)/)
  assert.match(observatory, /uTime: STELLAR_TIME_UNIFORM/)
  assert.match(observatory, /<StellarModelAccents star=\{star\}/)
})

test('star observatory tabs use container-scoped smooth navigation and never scroll the page viewport', async () => {
  const [hud, css] = await Promise.all([
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
  ])
  assert.match(hud, /STAR_OBSERVATORY_TABS/)
  assert.match(hud, /id: 'Light Curve'/)
  assert.doesNotMatch(hud, /scrollIntoView/)
  assert.match(hud, /scroller\.scrollTo\(\{ left: Math\.max\(0, Math\.min\(centeredScrollLeft, maxScrollLeft\)\), behavior: 'smooth' \}\)/)
  assert.match(hud, /nextIndicator = \{ left: selectedTab\.offsetLeft, width: selectedTab\.offsetWidth, ready: true \}/)
  assert.match(hud, /star-tab-indicator/)
  assert.match(hud, /moreTabsAvailable/)
  assert.match(hud, /previousTabsAvailable/)
  assert.match(hud, /Show previous observatory tabs/)
  assert.match(css, /scrollbar-width: none/)
  assert.match(css, /transform 400ms cubic-bezier\(0\.22, 1, 0\.36, 1\)/)
  assert.match(css, /width 400ms cubic-bezier\(0\.22, 1, 0\.36, 1\)/)
})

test('stellar education controls drive live scene lessons and black-hole UI shares one observatory theme', async () => {
  const [hud, store, observatory, menu, overlay, visualizations, app, css] = await Promise.all([
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/store/useSolarStore.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/StellarObservatory.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/contextMenu/ContextActionMenu.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/sceneTools/SceneToolOverlay.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/sceneTools/SceneVisualizations.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
  ])
  assert.match(store, /stellarHabitableProbe: null/)
  assert.match(store, /setStellarHabitableProbe:/)
  assert.match(hud, /Live scene probe/)
  assert.match(observatory, /function HabitableZoneProbe/)
  assert.match(observatory, /Climate probe/)
  assert.doesNotMatch(observatory, /ringGeometry args=\{\[size \* 3\.8, size \* 4\.7/)
  assert.match(menu, /object\?\.raw\?\.companions\?\.length \|\| compareWithSun/)
  assert.doesNotMatch(menu, /Companion Labels:/)
  assert.match(overlay, /data-visual-lesson=/)
  assert.match(overlay, /scene-visualization-controller/)
  assert.match(overlay, />Interactive visual lesson</)
  assert.match(overlay, /auxiliaryOverlays/)
  assert.match(overlay, /upsertSceneOverlay\(\{ \.\.\.educational/)
  assert.match(visualizations, /chapter === 'energy'/)
  assert.match(visualizations, /chapter === 'climate'/)
  assert.match(hud, /BLACK_HOLE_TABS/)
  assert.match(hud, /data-black-hole-panel/)
  assert.match(hud, /data-ui-surface\s+data-time-controls/)
  assert.match(hud, /text-\[7px\][^\n]*tracking-\[0\.055em\]/)
  assert.match(hud, /whitespace-nowrap">\{label\}/)
  assert.doesNotMatch(hud.slice(hud.indexOf('BLACK_HOLE_TABS'), hud.indexOf('ref={labScrollRef}')), /<span className="truncate">\{label\}/)
  assert.match(app, /black-hole-theme-wash/)
  assert.match(css, /data-explorer-mode="deep-space"[\s\S]*hue-rotate\(210deg\)/)
  assert.match(css, /black-hole-theme-arrival 1450ms/)
  assert.match(css, /\.scene-visualization-controller\s*\{[\s\S]*left: calc\(var\(--catalog-left\) \+ var\(--catalog-width\) \+ var\(--tool-rail-gap\)\)/)
  assert.match(css, /data-explorer-mode="solar"\] \.scene-visualization-controller\s*\{[\s\S]*bottom: 10\.75rem/)
})

test('star observatory Ask AI is a real active tab with contextual actions', async () => {
  const hud = await readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8')
  assert.match(hud, /\{ setTab\(id\); setChatOpen\(id === 'Ask AI'\) \}/)
  assert.match(hud, /tab === 'Ask AI'/)
  assert.match(hud, /Mission Science Assistant/)
  assert.match(hud, /queueAiPrompt\(\{ objectId: star\.id, question: nextQuestion \}\)/)
  assert.match(hud, /Habitable Zone Lab/)
  assert.match(hud, /function SolarObjectLab\(\{ body \}\)/)
  assert.match(hud, /Light Time/)
  assert.match(hud, /499\.0047838/)
})

test('Sky From Here exposes observing presets, exposure, and night vision without replacing the sky style', async () => {
  const [observer, store] = await Promise.all([
    readFile(new URL('../src/components/ObserverExperience.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/store/useSolarStore.js', import.meta.url), 'utf8'),
  ])
  assert.match(store, /observerExposure: 1/)
  assert.match(store, /observerNightVision: false/)
  assert.match(observer, /Observer star exposure/)
  assert.match(observer, /Night \{observerNightVision \? 'On' : 'Off'\}/)
  assert.match(observer, /\[\[0, 'Night'\], \[6, 'Dawn'\], \[12, 'Noon'\], \[19, 'Dusk'\]\]/)
  assert.match(observer, /naturalStarOpacity \* observerExposure/)
  assert.match(observer, /data-sky-control-density="compact"/)
  assert.match(observer, /ObserverAngularMeasurement/)
})

test('View Sky travel is a production control with a loading-safe reveal', async () => {
  const [observer, transit] = await Promise.all([
    readFile(new URL('../src/components/ObserverExperience.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/ObserverTransit.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(observer, /data-observer-transit-picker/)
  assert.match(observer, /startObserverTransit\(destination\.id\)/)
  assert.match(transit, /phaseForProgress/)
  assert.match(transit, /commitDestination\(\)/)
  assert.match(transit, /Arrival complete/)
  assert.match(transit, /dataset\.observerTransit = 'revealing'/)
})

test('synthesized travel and interaction sound effects stay removed', async () => {
  const [app, systems, transit] = await Promise.all([
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/AppSystems.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/ObserverTransit.jsx', import.meta.url), 'utf8'),
  ])
  assert.doesNotMatch(app, /InteractionSoundManager/)
  assert.doesNotMatch(systems, /playInteractionSound|astralis:sfx/)
  assert.doesNotMatch(transit, /travel-launch|travel-warp|travel-arrival|dispatchInteractionSound/)
})

test('View Sky context travel appears only for a resolved observer destination', async () => {
  const menu = await readFile(new URL('../src/components/contextMenu/ContextActionMenu.jsx', import.meta.url), 'utf8')
  assert.match(menu, /observerTravelDestinationForObject\(object, observerLocationId\)/)
  assert.match(menu, /observerTravelDestination \? \[\{ id: 'travel'/)
  assert.match(menu, /startObserverTransit\(observerTravelDestination\.id\)/)
  assert.match(menu, /Travel to \$\{observerTravelDestination\.name\}/)
  assert.match(menu, /data-context-menu-density="compact"/)
  assert.match(menu, /w-\[204px\]/)
  assert.match(menu, /min-h-6[^\n]*px-2 py-0\.5[^\n]*text-\[8px\]/)
  assert.match(menu, /truncate whitespace-nowrap/)
  assert.match(menu, />2x<\/span>/)
  assert.match(menu, /fitContextMenuToViewport/)
  assert.match(menu, /getBoundingClientRect\(\)/)
  assert.match(menu, /maxHeight: Math\.max\(0, window\.innerHeight - VIEWPORT_PADDING \* 2\)/)
  assert.doesNotMatch(menu, /w-\[280px\]|max-h-\[480px\]|actions\.length \* 43/)
})

test('context menu placement stays inside every viewport edge', () => {
  const size = { menuWidth: 204, menuHeight: 320, viewportWidth: 1280, viewportHeight: 720, padding: 8 }
  assert.deepEqual(fitContextMenuToViewport({ ...size, x: -50, y: -20 }), { left: 8, top: 8, maxWidth: 204, maxHeight: 320 })
  assert.deepEqual(fitContextMenuToViewport({ ...size, x: 1270, y: 710 }), { left: 1068, top: 392, maxWidth: 204, maxHeight: 320 })
  const shortViewport = fitContextMenuToViewport({ x: 500, y: 590, menuWidth: 204, menuHeight: 700, viewportWidth: 900, viewportHeight: 600, padding: 8 })
  assert.deepEqual(shortViewport, { left: 500, top: 8, maxWidth: 204, maxHeight: 584 })
})

test('planet actions are compact and cutaway labels remain readable', async () => {
  const [hud, cutaway] = await Promise.all([
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/StructureCutaway.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(hud, /px-3 py-2\.5 text-\[11px\]/)
  assert.match(hud, /px-3 py-2 text-\[10px\]/)
  assert.match(hud, /data-solar-catalog-density="compact"/)
  assert.match(hud, /space-y-1\.5/)
  assert.match(hud, /px-1\.5 py-1 text-left transition/)
  assert.match(cutaway, /distanceFactor=\{3\.35\}/)
  assert.match(cutaway, /internal-layer-label[^\n]*w-56[^\n]*px-4 py-3/)
  assert.match(cutaway, /text-\[12px\][^\n]*\{layer\.name\}/)
  assert.match(cutaway, /text-\[12px\] leading-5 text-cyan-50\/86/)
})

test('black-hole observatory exits through cosmic zoom while isolated stars keep local zoom', async () => {
  const [blackHole, scene, zoomController] = await Promise.all([
    readFile(new URL('../src/components/BlackHoleShowcase.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/CosmicZoomController.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(blackHole, /torusGeometry args=\{\[2\.72, 0\.045/)
  assert.match(blackHole, /name="photon-sphere-accurate-scale"/)
  assert.match(scene, /BLACK_HOLE_PRESENTATION_SCALE = 2\.05/)
  assert.match(scene, /distanceScale \* BLACK_HOLE_PRESENTATION_SCALE/)
  assert.match(scene, /enableZoom=\{Boolean\(selectedDeepSkyObjectId\) \|\| \(!cosmicZoomEnabled && !isolatedStarView\)\}/)
  assert.match(scene, /BLACK_HOLE_MIN_CAMERA_DISTANCE = 4\.8/)
  assert.match(scene, /BLACK_HOLE_MAX_CAMERA_DISTANCE = 260/)
  assert.match(zoomController, /!\(explorerMode === 'stars' && starView === 'observatory'\)/)
  assert.doesNotMatch(zoomController, /explorerMode !== 'deep-space'/)
  assert.doesNotMatch(blackHole, /<mesh scale=\{5\.4\}>|<mesh scale=\{6\.1\}>/)
})

test('zoomed-out featured stars use smaller, physically varied 3D markers', async () => {
  const observatory = await readFile(new URL('../src/components/StellarObservatory.jsx', import.meta.url), 'utf8')
  assert.match(observatory, /smoothstep\(cosmicScale, 16\.15, 18\.1\)/)
  assert.match(observatory, /Math\.max\(3\.2, localMarkerRadiusPx \* 0\.34\)/)
  assert.match(observatory, /stellarShapeFor\(star\)/)
  assert.match(observatory, /name=\{`stellar-shape-\$\{shape\.profile\}`\}/)
  assert.match(observatory, /uMapIrregularity/)
})

test('stellar map labels use collision layout and stable non-interactive hover feedback', async () => {
  const [observatory, labels] = await Promise.all([
    readFile(new URL('../src/components/StellarObservatory.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/systems/stellarLabels.js', import.meta.url), 'utf8'),
  ])
  assert.match(observatory, /HOVER_ENTER_DELAY_MS = 70/)
  assert.match(observatory, /HOVER_LEAVE_DELAY_MS = 150/)
  assert.match(observatory, /<StellarMapLabels stagedStars=\{stagedFeaturedStars\}/)
  assert.match(observatory, /function stellarMapCalloutOffset/)
  assert.match(observatory, /<group name="stellar-map-label-callouts">/)
  assert.match(observatory, /<Line\s+points=\{\[\[0, 0, 0\], calloutOffset\]\}/)
  assert.match(observatory, /<Html center position=\{calloutOffset\} distanceFactor=\{128\}/)
  assert.match(observatory, /projected\.copy\(markerPosition\)\.project\(camera\)/)
  assert.match(observatory, /markerPosition: markerPosition\.toArray\(\)/)
  assert.match(observatory, /calloutOffset: stellarMapCalloutOffset/)
  assert.match(observatory, /<mesh ref=\{core\} raycast=\{\(\) => null\}/)
  assert.match(labels, /stellarLabelRectsOverlap/)
  assert.match(labels, /accepted\.some\(\(label\) => stellarLabelRectsOverlap/)
})

test('cosmic scale uses a minimal horizontal strip and zoom input always reconciles the camera', async () => {
  const [hud, css, scene, zoomController, appSystems] = await Promise.all([
    readFile(new URL('../src/components/cosmicScale/CosmicScaleHUD.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/CosmicZoomController.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/AppSystems.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(hud, /data-cosmic-scale-layout="horizontal-strip"/)
  assert.match(hud, /className="cosmic-scale-strip pointer-events-auto absolute z-30/)
  assert.doesNotMatch(hud, /ChevronLeft|ChevronRight|expanded/)
  assert.doesNotMatch(hud, /cosmic-scale-strip[^"\n]*border/)
  assert.doesNotMatch(hud, /disabled=\{typeof onJump !== 'function' \|\| isTransitioning\}/)
  assert.match(css, /\.cosmic-scale-strip\s*\{[\s\S]*top: 4\.75rem;[\s\S]*width: min\(520px/s)
  assert.match(hud, /bg-gradient-to-r from-transparent via-cyan-300\/24 to-transparent/)
  assert.match(scene, /<SolarSystemDomain cosmicScale=\{cosmicScale\}/)
  assert.match(scene, /solarSystemFadeOpacity\(cosmicScale, cosmicZoomEnabled\)/)
  assert.match(scene, /rootRef\.current\.position\.set\(0, 0, 0\)/)
  assert.doesNotMatch(scene, /scale=\{solarLodScale\}/)
  assert.match(scene, /if \(cosmicCameraLandingActive\)[\s\S]*transitionRef\.current\.active = false/)
  assert.match(scene, /enabled=\{cameraMode === 'orbit'[\s\S]*&& !cosmicCameraLandingActive\}/)
  assert.doesNotMatch(zoomController, /&& !isInteractingWithUI/)
  assert.match(zoomController, /pendingCameraSyncRef/)
  assert.match(zoomController, /jumpLandingRef/)
  assert.match(zoomController, /setFromUnitVectors\(startDirection, endDirection\)/)
  assert.match(zoomController, /slerpQuaternions\(identityRotation, activeJumpLanding\.rotation, landingProgress\)/)
  assert.match(zoomController, /controls\.target\.lerpVectors\(activeJumpLanding\.startTarget, originTarget, landingProgress\)/)
  assert.doesNotMatch(zoomController, /currentDirection\.lerp\(landingDirection/)
  assert.match(zoomController, /remainingCameraError > 0\.025/)
  assert.match(appSystems, /window\.addEventListener\('blur', resetInteraction\)/)
})

test('bottom HUD is compact and cosmic checkpoints can leave an isolated star', async () => {
  const [app, hud, timeline] = await Promise.all([
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/timeline/UniversalTimeline.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(hud, /width: 'min\(500px,/)
  assert.match(hud, /aria-label="Reset camera view"/)
  assert.doesNotMatch(hud, /export function ResetButton/)
  assert.doesNotMatch(app, /<ResetButton/)
  assert.match(timeline, /data-timeline-density="compact"/)
  assert.match(timeline, /width: 'min\(680px,/)
  assert.doesNotMatch(timeline, /Gauge/)
  assert.match(app, /if \(starView === 'observatory' \|\| domainId !== 'planet'\) clearSelection\(\)/)
  assert.match(app, /onJump=\{jumpToCosmicDomain\}/)
})

test('cosmic checkpoint requests leave Travel mode before camera landing', () => {
  useSolarStore.setState({ cameraMode: 'fly', cameraTransitionActive: true, cosmicJumpRequest: null })
  useSolarStore.getState().requestCosmicJump('milky-way')
  const state = useSolarStore.getState()
  assert.equal(state.cameraMode, 'orbit')
  assert.equal(state.cameraTransitionActive, false)
  assert.equal(state.cosmicCameraLandingActive, true)
  assert.equal(state.cosmicJumpRequest?.domainId, 'milky-way')
  useSolarStore.setState({ cosmicJumpRequest: null, cosmicCameraLandingActive: false })
})

test('top navigation gives the cosmic landing sole ownership of the camera handoff', async () => {
  const scene = await readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8')
  useSolarStore.setState({
    explorerMode: 'solar',
    pendingExplorerMode: null,
    solarTourStep: -1,
    cameraMode: 'fly',
    cameraTransitionActive: true,
    cosmicCameraLandingActive: false,
    cameraSequence: { id: 41, active: true, targetId: 'Mars', style: 'cinematic-fly-to' },
  })

  useSolarStore.getState().setExplorerMode('stars')
  const pendingState = useSolarStore.getState()
  assert.equal(pendingState.pendingExplorerMode, 'stars')
  assert.equal(pendingState.cameraSequence.active, false)
  assert.equal(pendingState.cameraTransitionActive, false)
  useSolarStore.getState().commitSceneTransition()
  const state = useSolarStore.getState()
  assert.equal(state.explorerMode, 'stars')
  assert.equal(state.cameraMode, 'orbit')
  assert.equal(state.cameraTransitionActive, false)
  assert.equal(state.cosmicCameraLandingActive, true)
  assert.equal(state.cosmicJumpRequest?.domainId, 'local-stars')
  assert.equal(state.cosmicJumpRequest?.instant, true)
  assert.match(scene, /if \(cosmicCameraLandingActive\) \{[\s\S]*previousModeRef\.current = explorerMode[\s\S]*modeSwitchRef\.current = false[\s\S]*transitionRef\.current\.id = transitionId/)

  useSolarStore.setState({
    explorerMode: 'solar',
    pendingExplorerMode: null,
    cosmicJumpRequest: null,
    cosmicCameraLandingActive: false,
    cameraSequence: { ...state.cameraSequence, active: false },
  })
})

test('Milky Way scale removes the stellar catalog and presents a richer galactic landmark layer', async () => {
  const [app, hud, css, galaxy, store] = await Promise.all([
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/Hud.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/cosmicScale/ProceduralMilkyWay.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/store/useSolarStore.js', import.meta.url), 'utf8'),
  ])
  assert.match(hud, /\['milky-way', 'galactic-center', 'black-hole'\]\.includes\(cosmicDomainId\)/)
  assert.match(app, /data-catalog-hidden=\{galacticCatalogHidden\}/)
  assert.match(css, /\[data-catalog-hidden="true"\][\s\S]*--catalog-width: 0px/)
  assert.match(store, /requestCosmicJump:[\s\S]*cameraMode: 'orbit'/)
  assert.match(galaxy, /name="milky-way-context-layer"/)
  assert.match(galaxy, /name="milky-way-central-bar"/)
  assert.match(galaxy, /Large Magellanic Cloud/)
  assert.match(galaxy, /Small Magellanic Cloud/)
})

test('constellation guides stay out of Star Explorer and use a stronger Sky View treatment', async () => {
  const [scene, observer] = await Promise.all([
    readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/ObserverExperience.jsx', import.meta.url), 'utf8'),
  ])
  assert.doesNotMatch(scene, /<CelestialNavigationOverlay opacity=\{constellationOpacity\}/)
  assert.match(observer, /star\.id\?\.startsWith\('guide-'\)/)
  assert.match(observer, /apparentMagnitude \?\? 9\) <= 1\.8/)
  assert.match(observer, /border-0 bg-transparent/)
  assert.match(observer, /text-\[13px\] font-semibold uppercase/)
})
