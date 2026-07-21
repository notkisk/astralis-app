import { Profiler, useCallback, useEffect, useState } from 'react'
import { ChatPanel, ConstellationInfoPanel, MiniMap, SolarGuidedTour, StatPanel, StellarObservatoryContextLauncher, TimeControls, TopHud } from './components/Hud'
import { AmbientAudioSynth, SceneTransitionManager, UIInteractionGuard } from './components/AppSystems'
import { ContextActionMenu } from './components/contextMenu/ContextActionMenu'
import { SceneToolOverlay } from './components/sceneTools/SceneToolOverlay'
import { UniversalTimeline } from './components/timeline/UniversalTimeline'
import { LoadingScreen } from './components/LoadingScreen'
import { SolarScene } from './components/SolarScene'
import { CosmicScaleHUD } from './components/cosmicScale/CosmicScaleHUD'
import { SkyFromHereHud } from './components/SkyFromHere'
import { ObserverTransitOverlay } from './components/ObserverTransit'
import { useSolarStore } from './store/useSolarStore'
import { getCosmicDomain } from './systems/cosmicScale'
import { planets } from './data/solarSystem'

const cosmicHudDomain = {
  planetary: 'planet',
  'inner-solar-system': 'solar-system',
  'outer-solar-system': 'solar-system',
  'trans-neptunian': 'solar-system',
  'oort-cloud': 'solar-system',
  interstellar: 'local-stars',
  'local-stars': 'local-stars',
  'stellar-neighborhood': 'local-stars',
  'galactic-region': 'milky-way',
  'milky-way': 'milky-way',
  'galactic-center': 'galactic-core',
  'black-hole': 'galactic-core',
}

const cosmicJumpDomain = {
  planet: 'planetary',
  'solar-system': 'outer-solar-system',
  'local-stars': 'local-stars',
  'milky-way': 'milky-way',
  // The final checkpoint must land in the destination experience rather than
  // the sparse transition range immediately before it.
  'galactic-core': 'black-hole',
}

const reactProfile = { commits: 0, totalMs: 0, maxMs: 0, lastPublish: 0 }
function recordSceneRender(_id, _phase, actualDuration) {
  reactProfile.commits += 1
  reactProfile.totalMs += actualDuration
  reactProfile.maxMs = Math.max(reactProfile.maxMs, actualDuration)
  const now = performance.now()
  if (now - reactProfile.lastPublish < 1000) return
  reactProfile.lastPublish = now
  const root = document.querySelector('.explorer-workspace')
  if (!root) return
  root.dataset.perfReactCommits = String(reactProfile.commits)
  root.dataset.perfReactTotalMs = reactProfile.totalMs.toFixed(1)
  root.dataset.perfReactMaxMs = reactProfile.maxMs.toFixed(1)
}

function CosmicScaleNavigation() {
  const enabled = useSolarStore((state) => state.cosmicZoomEnabled)
  const logScale = useSolarStore((state) => state.cosmicScale)
  const activeDomain = useSolarStore((state) => state.cosmicDomainId)
  const displayScale = useSolarStore((state) => state.cosmicDisplayScale)
  const zoomDirection = useSolarStore((state) => state.cosmicZoomDirection)
  const zoomProgress = useSolarStore((state) => state.cosmicTransitionProgress)
  const transitionStatus = useSolarStore((state) => state.cosmicTransitionStatus)
  const requestCosmicJump = useSolarStore((state) => state.requestCosmicJump)
  const starView = useSolarStore((state) => state.starView)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const selectedName = useSolarStore((state) => state.selectedName)
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const [requestedDestination, setRequestedDestination] = useState(null)
  // A focused solar-system world is a local camera state, not a request to
  // change the global cosmic zoom. Reflect it in the navigator without
  // disturbing the camera scale the user was already exploring at.
  const focusedPlanet = explorerMode === 'solar' && planets.some((planet) => planet.name === selectedName)
  const hudDomain = focusedPlanet ? 'planet' : (cosmicHudDomain[activeDomain] ?? 'solar-system')
  const jumpToCosmicDomain = (domainId) => {
    if (starView === 'observatory' || domainId !== 'planet') clearSelection()
    setRequestedDestination(domainId)
    requestCosmicJump(cosmicJumpDomain[domainId] ?? 'solar-system')
  }
  useEffect(() => {
    if (requestedDestination === hudDomain && transitionStatus === 'idle') setRequestedDestination(null)
  }, [hudDomain, requestedDestination, transitionStatus])
  if (!enabled) return null
  return <CosmicScaleHUD
    logScale={logScale}
    activeDomain={hudDomain}
    domainLabel={focusedPlanet ? `${selectedName} focus` : getCosmicDomain(activeDomain)?.label}
    displayScale={displayScale}
    zoomDirection={zoomDirection}
    zoomProgress={zoomProgress}
    transitionStatus={transitionStatus}
    requestedDestination={requestedDestination}
    onJump={jumpToCosmicDomain}
  />
}

function App() {
  const [loaded, setLoaded] = useState(false)
  const [initialSceneReady, setInitialSceneReady] = useState(false)
  const [stellarPresentationReady, setStellarPresentationReady] = useState(false)
  const finishLoading = useCallback(() => setLoaded(true), [])
  const markInitialSceneReady = useCallback(() => setInitialSceneReady(true), [])
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const catalogExpanded = useSolarStore((state) => state.catalogExpanded)
  const starCatalogExpanded = useSolarStore((state) => state.starCatalogExpanded)
  const selectedName = useSolarStore((state) => state.selectedName)
  const infoPanelState = useSolarStore((state) => state.infoPanelState)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const starView = useSolarStore((state) => state.starView)
  const stellarTransit = useSolarStore((state) => state.stellarTransit)
  const stellarObservatoryReady = useSolarStore((state) => state.stellarObservatoryReady)
  const observerActive = useSolarStore((state) => state.observerActive)
  const observerSceneReady = useSolarStore((state) => state.observerSceneReady)
  const cosmicDomainId = useSolarStore((state) => state.cosmicDomainId)
  const galacticCatalogHidden = explorerMode === 'stars' && ['milky-way', 'galactic-center', 'black-hole'].includes(cosmicDomainId)
  const infoPanelOpen = !observerActive && Boolean(selectedName) && infoPanelState === 'open'
  const infoPanelWidth = explorerMode === 'deep-space' ? 304 : explorerMode === 'stars' && starView === 'observatory' ? 344 : 336
  const stellarObservatoryLoading = explorerMode === 'stars' && !stellarPresentationReady && (stellarTransit || starView === 'observatory')

  useEffect(() => {
    window.scrollTo(0, 0)
    document.documentElement.scrollLeft = 0
    document.documentElement.scrollTop = 0
    document.body.scrollLeft = 0
    document.body.scrollTop = 0
  }, [explorerMode, starView])

  useEffect(() => {
    if (explorerMode !== 'stars' || starView !== 'observatory' || !stellarObservatoryReady) {
      setStellarPresentationReady(false)
      return undefined
    }
    let settleFrame = 0
    const renderFrame = window.requestAnimationFrame(() => {
      settleFrame = window.requestAnimationFrame(() => setStellarPresentationReady(true))
    })
    return () => {
      window.cancelAnimationFrame(renderFrame)
      window.cancelAnimationFrame(settleFrame)
    }
  }, [explorerMode, starView, stellarObservatoryReady])

  return (
    <main
      className="explorer-workspace scanline relative h-svh w-screen overflow-hidden bg-[#02050d]"
      data-explorer-mode={explorerMode}
      data-star-view={starView}
      data-catalog-collapsed={!galacticCatalogHidden && ((explorerMode === 'solar' && !catalogExpanded) || (explorerMode === 'stars' && !starCatalogExpanded))}
      data-catalog-hidden={galacticCatalogHidden}
      data-info-open={infoPanelOpen}
      data-ai-open={chatOpen}
      data-observer-active={observerActive}
      style={{
        '--info-panel-width': `${infoPanelWidth}px`,
        '--info-panel-half-width': `${infoPanelWidth / 2}px`,
      }}
    >
      {!loaded && <LoadingScreen onDone={finishLoading} sceneReady={initialSceneReady} />}
      <div className="black-hole-theme-wash pointer-events-none absolute inset-0 z-[72]" aria-hidden="true" />
      <div className="scene-viewport absolute inset-0"><Profiler id="AstraScene" onRender={recordSceneRender}><SolarScene onInitialSceneReady={markInitialSceneReady} /></Profiler></div>
      <UIInteractionGuard />
      <AmbientAudioSynth />
      <SceneTransitionManager />
      {observerActive && <div
        role="status"
        aria-live="polite"
        aria-label="Loading Sky From Here"
        data-observer-loading={String(!observerSceneReady)}
        className={`absolute inset-0 z-[80] flex items-center justify-center bg-[#01050b] transition-opacity duration-300 ${observerSceneReady ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'}`}
      >
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border border-cyan-300/20 border-t-cyan-200 shadow-[0_0_36px_rgba(79,216,255,.18)]" />
          <p className="mt-5 text-[10px] uppercase tracking-[.42em] text-cyan-300/72">Preparing observer sky</p>
          <p className="mt-2 text-xs uppercase tracking-[.2em] text-cyan-50/55">Loading terrain, atmosphere, and celestial field</p>
        </div>
      </div>}
      {stellarObservatoryLoading && <div
        role="status"
        aria-live="polite"
        aria-label={`Loading ${selectedName ?? 'star'} observatory`}
        data-stellar-observatory-loading="true"
        className="fixed inset-0 z-[79] flex h-svh w-screen items-center justify-center bg-[#01050b]/98"
      >
        <div className="w-[min(420px,calc(100vw-2rem))] text-center">
          <div className="relative mx-auto h-16 w-16"><span className="absolute inset-0 animate-ping rounded-full border border-cyan-300/24" /><span className="absolute inset-2 animate-spin rounded-full border border-cyan-300/18 border-t-cyan-100 shadow-[0_0_42px_rgba(79,216,255,.2)]" /><span className="absolute inset-[27px] rounded-full bg-white shadow-[0_0_18px_6px_rgba(170,230,255,.75)]" /></div>
          <p className="mt-6 text-[10px] uppercase tracking-[.42em] text-cyan-300/78">Preparing stellar observatory</p>
          <p className="mt-2 text-xs uppercase tracking-[.18em] text-cyan-50/58">Compiling {selectedName ?? 'stellar'} surface, corona, and local system</p>
          <div className="mx-auto mt-5 h-px w-64 overflow-hidden bg-cyan-300/12"><span className="block h-full w-1/2 animate-[loading-sweep_1.1s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-cyan-200 to-transparent" /></div>
        </div>
      </div>}
      {observerActive ? <SkyFromHereHud /> : <>
        <TopHud />
        <CosmicScaleNavigation />
        <MiniMap />
        <StatPanel />
        <StellarObservatoryContextLauncher />
        <ConstellationInfoPanel />
        <SolarGuidedTour />
        <ChatPanel />
        <TimeControls />
        <UniversalTimeline />
      </>}
      <ObserverTransitOverlay />
      <ContextActionMenu />
      <SceneToolOverlay />
    </main>
  )
}

export default App
