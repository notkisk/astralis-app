import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const source = (path) => readFile(new URL(path, root), 'utf8')

test('initial loading excludes mission models and the black-hole laboratory', async () => {
  const preloader = await source('src/services/assetPreloader.js')
  const loadingScreen = await source('src/components/LoadingScreen.jsx')
  const criticalList = preloader.match(/criticalTextureUrls\s*=\s*\[([\s\S]*?)\]/)?.[1] ?? ''
  assert.equal((criticalList.match(/\/textures\//g) ?? []).length, 3)
  assert.doesNotMatch(criticalList, /moon|mars|jupiter|saturn|uranus|neptune|milky_way/i)
  assert.doesNotMatch(preloader, /missionObjects\.map|criticalModelUrls/)
  assert.doesNotMatch(preloader.match(/preloadLikelyScenes[\s\S]*$/)?.[0] ?? '', /deep-space/)
  assert.match(loadingScreen, /onDone\(\)[\s\S]*preloadLikelyScenes\(\)/)
})

test('startup loader stays mounted until the populated Solar System has rendered', async () => {
  const [app, loadingScreen, solarScene] = await Promise.all([
    source('src/App.jsx'),
    source('src/components/LoadingScreen.jsx'),
    source('src/components/SolarScene.jsx'),
  ])
  assert.doesNotMatch(app, /if \(!loaded\) return <LoadingScreen/)
  assert.match(app, /<LoadingScreen onDone=\{finishLoading\} sceneReady=\{initialSceneReady\} \/>/)
  assert.match(app, /<SolarScene onInitialSceneReady=\{markInitialSceneReady\} \/>/)
  assert.match(loadingScreen, /if \(!assetsReady \|\| !sceneReady\) return undefined/)
  assert.match(solarScene, /gl\.info\.render\.calls < 1/)
  assert.match(solarScene, /renderedFramesRef\.current < 2/)
  assert.match(solarScene, /<InitialSceneReady onReady=\{onInitialSceneReady\} \/>/)
})

test('heavy scene systems and spacecraft details are demand-loaded', async () => {
  const solarScene = await source('src/components/SolarScene.jsx')
  const spacecraft = await source('src/components/SpacecraftModels.jsx')
  assert.match(solarScene, /lazy\(\(\) => import\('\.\/StellarObservatory'\)/)
  assert.match(solarScene, /lazy\(\(\) => import\('\.\/SpacecraftModels'\)/)
  assert.match(solarScene, /lazy\(\(\) => import\('\.\/SkyFromHere'\)/)
  assert.doesNotMatch(spacecraft, /missionObjects\.forEach[\s\S]*useGLTF\.preload/)
  assert.match(spacecraft, /selectedName === mission\.name[\s\S]*MissionModel/)
})

test('runtime model loading stays within its loading budgets', async () => {
  const models = [
    ['voyager_space_satellite__draft.glb', 2_500_000],
    ['cassinihuygens_space_probe.glb', 5_000_000],
    ['salyut_7.glb', 1_000_000],
  ]
  for (const [name, budget] of models) {
    const info = await stat(new URL(`src/assets/space 3d models/${name}`, root))
    assert.ok(info.size <= budget, `${name} exceeded its ${budget}-byte budget`)
  }
})

test('the observer panorama is present and stays within the sky texture budget', async () => {
  const panorama = await stat(new URL('src/assets/textures/sky/milky_way_panorama.jpg', root))
  assert.ok(panorama.size > 1_000_000)
  assert.ok(panorama.size < 3_000_000)
})

test('invisible galactic domains do not remain mounted across the full zoom range', async () => {
  const layers = await source('src/components/CosmicExpansionLayers.jsx')
  const controller = await source('src/components/CosmicZoomController.jsx')
  assert.match(layers, /scale >= 19\.1 && scale <= 20\.4 && <ProceduralMilkyWay/)
  assert.match(layers, /scale >= 19\.65 && scale <= 20\.9 && <BeyondMilkyWay/)
  assert.match(layers, /scale >= 16\.75 && stellarOpacity > 0\.48/)
  assert.match(controller, /publishAccumulator\.current >= 0\.12/)
})

test('selected planets keep detailed LOD while unselected planets use the shared medium mesh', async () => {
  const solarScene = await source('src/components/SolarScene.jsx')
  assert.match(solarScene, /geometry=\{isSelected \? sharedSphereGeometry\.detailed : sharedSphereGeometry\.medium\}/)
  assert.match(solarScene, /detailed=\{isSelected\}/)
  assert.doesNotMatch(solarScene.match(/function FadingLabel[\s\S]*?function OrbitPath/)?.[0] ?? '', /useFrame/)
})

test('Solar System mode keeps the full deep-space skybox', async () => {
  const skybox = await source('src/components/space/DeepSpaceSkybox.jsx')
  assert.match(skybox, /<CubeSkyBackground mode=\{mode\} \/>/)
  assert.doesNotMatch(skybox, /mode !== ['"]solar['"]\s*&&\s*<CubeSkyBackground/)
})

test('camera and observatory hot paths reuse vector scratch space', async () => {
  const [solarScene, observatory, observer] = await Promise.all([
    source('src/components/SolarScene.jsx'),
    source('src/components/StellarObservatory.jsx'),
    source('src/components/ObserverExperience.jsx'),
  ])
  assert.match(solarScene, /advanceStellarFocus/)
  assert.match(solarScene, /delta: new THREE\.Vector3\(\)/)
  assert.match(solarScene, /followRef\.current\.delta\.copy\(bodyPosition\)\.sub\(followRef\.current\.lastPosition\)/)
  assert.match(solarScene, /desiredPosition: new THREE\.Vector3\(\)/)
  assert.match(solarScene, /regionalEuler: new THREE\.Euler\(\.\.\.regionalRotation\)/)
  assert.match(solarScene, /const target = resolveCinematicTarget\(cinematicRef\.current\.target\)/)
  assert.match(observatory, /const publishedPosition = useMemo\(\(\) => new THREE\.Vector3\(\), \[\]\)/)
  assert.doesNotMatch(observatory, /positionsRef\.current\[star\.name\] = group\.current\.position\.clone\(\)/)
  assert.match(observer, /const color = new THREE\.Color\(\)/)
  assert.match(observer, /const directionalLightPosition = useMemo/)
  assert.match(observer, /OBSERVER_FIELD_TILT_AXIS/)
  assert.match(observer, /OBSERVER_FIELD_NEUTRAL_COLOR/)
  assert.doesNotMatch(observer, /useEffect\(\(\) => \(\) => \{ geometry\.dispose\(\); material\.dispose\(\)/)
})

test('observer transit animates locally without publishing frame-by-frame React state', async () => {
  const transit = await source('src/components/ObserverTransit.jsx')
  assert.match(transit, /Array\.from\(\{ length: 420 \}/)
  assert.match(transit, /Math\.min\(window\.devicePixelRatio \|\| 1, 1\.75\)/)
  assert.match(transit, /progressRef\.current\.style\.transform/)
  assert.doesNotMatch(transit, /setObserverTransitProgress/)
  assert.match(transit, /const ready = useSolarStore\.getState\(\)\.observerSceneReady/)
  assert.match(transit, /revealStartedAt/)
  assert.match(transit, /revealDuration/)
})
