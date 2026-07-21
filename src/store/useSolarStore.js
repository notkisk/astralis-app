import { create } from 'zustand'
import { deepSkyObjectById } from '../data/deepSkyObjects.js'
import { resolveStar } from '../data/stellarCatalog.js'
import { observerLocationById } from '../data/observerLocations.js'

let structureCloseTimer = null
let stellarTransitTimers = []
let stellarFocusFrames = []

const clearStellarTransitTimers = () => {
  stellarTransitTimers.forEach((timer) => globalThis.clearTimeout(timer))
  stellarTransitTimers = []
}

const clearStellarFocusFrames = () => {
  if (typeof globalThis.cancelAnimationFrame === 'function') {
    stellarFocusFrames.forEach((frame) => globalThis.cancelAnimationFrame(frame))
  }
  stellarFocusFrames = []
}

// The first stellar selection also mounts the information UI and warms several
// scene materials. Start camera travel only after those layout/paint frames have
// completed so that first-use work cannot produce a visible hitch in the move.
const scheduleStellarMapFocus = () => {
  clearStellarFocusFrames()
  if (typeof globalThis.requestAnimationFrame !== 'function') {
    useSolarStore.setState((state) => ({ transitionId: state.transitionId + 1 }))
    return
  }
  const firstFrame = globalThis.requestAnimationFrame(() => {
    const secondFrame = globalThis.requestAnimationFrame(() => {
      stellarFocusFrames = []
      useSolarStore.setState((state) => ({ transitionId: state.transitionId + 1 }))
    })
    stellarFocusFrames.push(secondFrame)
  })
  stellarFocusFrames.push(firstFrame)
}

const readStoredNumber = (key, fallback) => {
  if (typeof window === 'undefined') return fallback
  const value = Number(window.localStorage.getItem(key))
  return Number.isFinite(value) ? value : fallback
}

const readStoredBoolean = (key, fallback) => {
  if (typeof window === 'undefined') return fallback
  const value = window.localStorage.getItem(key)
  return value == null ? fallback : value === 'true'
}

const readSessionString = (key, fallback, allowed) => {
  if (typeof window === 'undefined') return fallback
  const value = window.sessionStorage.getItem(key)
  return allowed.includes(value) ? value : fallback
}

export const useSolarStore = create((set) => ({
  // Canonical selection identity. selectedName remains a derived display value
  // for legacy presentation components, never an independent selection source.
  selectedObjectId: null,
  selectedName: null,
  selectedStarId: null,
  selectedDeepSkyObjectId: null,
  hoveredName: null,
  timeScale: 1,
  isPlaying: true,
  timelinePlaybackSpeed: 1,
  timelinePlaying: true,
  timelineDisplayMode: 'docked',
  currentDateMs: Date.now(),
  timelineSeekToken: 0,
  activeTimelineEventId: null,
  timelineEvents: [],
  chatOpen: false,
  aiPromptRequest: null,
  explorerMode: 'solar',
  pendingExplorerMode: null,
  sceneTransition: { from: null, to: 'solar', phase: 'idle', progress: 1 },
  starView: 'map',
  stellarTransit: false,
  stellarTransitPhase: 'idle',
  stellarObservatoryReady: false,
  stellarAutoRotate: true,
  stellarGridVisible: true,
  stellarConnectionsVisible: true,
  stellarLabelsVisible: true,
  celestialOverlayVisible: true,
  constellationLinesVisible: true,
  constellationLabelsVisible: true,
  famousObjectLabelsVisible: true,
  labelMode: 'minimal',
  navigationGridVisible: true,
  selectedConstellationId: null,
  hoveredConstellationId: null,
  showSystemOrbits: true,
  showPlanetarySystem: false,
  stellarHabitableProbe: null,
  compareWithSun: false,
  starComparisonTarget: null,
  cameraMode: 'orbit',
  cameraPreset: 'system',
  cameraSequence: { id: 0, targetId: null, active: false },
  scaleMode: 'relative',
  solarTourStep: -1,
  flySpeed: 1,
  flyBoost: false,
  isInteractingWithUI: false,
  cameraTransitionActive: false,
  cameraTelemetry: { distance: 0, unit: 'AU', reference: 'Sun', label: '0 AU' },
  distanceUnit: readSessionString('astra-distance-unit', 'km', ['km', 'mi', 'au']),
  observerActive: false,
  observerLocationId: null,
  observerViewMode: 'surface',
  observerTimeOfDay: 18,
  observerAtmosphereEnabled: false,
  observerGuidesVisible: true,
  observerExposure: 1,
  observerNightVision: false,
  observerAngularMeasureEnabled: false,
  observerAngularMeasurePoints: [],
  observerSelectedSkyObject: null,
  observerHoveredSkyObject: null,
  observerFocusRequest: null,
  observerSceneReady: false,
  observerCameraDragging: false,
  observerTransit: { active: false, phase: 'idle', fromId: null, toId: null },
  observerPreviousPlaying: true,
  cosmicZoomEnabled: true,
  cosmicScale: 12.15,
  cosmicTargetScale: 12.15,
  cosmicZoomVelocity: 0,
  cosmicDomainId: 'outer-solar-system',
  cosmicPreviousDomainId: null,
  cosmicDomainOpacities: {
    planetary: 0,
    'inner-solar-system': 0,
    'outer-solar-system': 1,
    'trans-neptunian': 0,
    'oort-cloud': 0,
    interstellar: 0,
    'local-stars': 0,
    'stellar-neighborhood': 0,
    'galactic-region': 0,
    'milky-way': 0,
    'galactic-center': 0,
    'black-hole': 0,
  },
  cosmicDisplayScale: '9.46 AU',
  cosmicTransitionProgress: 1,
  cosmicTransitionStatus: 'idle',
  cosmicZoomDirection: 'idle',
  cosmicReferenceFrameId: 'outer-solar-system',
  cosmicJumpRequest: null,
  cosmicCameraLandingActive: false,
  cosmicModeSelections: {
    solar: null,
    stars: null,
    'deep-space': 'Astra Black Hole',
  },
  transitionId: 0,
  cutawayOpen: false,
  activeLayer: null,
  structureModeOpen: false,
  structureInteractionState: 'ready',
  structureBodyName: null,
  structureRenderBodyName: null,
  structureClosing: false,
  structureHoveredLayer: null,
  structureSelectedLayer: null,
  structureLabelsVisible: true,
  structureAutoRotate: false,
  structureIsolation: false,
  structurePreviousPlaying: true,
  contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null, context: 'scene', objectData: null },
  pendingSceneAction: null,
  pendingSceneCompletion: null,
  sceneToolResult: null,
  sceneOverlays: [],
  hiddenOrbitIds: [],
  visibleTrajectoryIds: ['voyager-1'],
  visualToolOverlays: { gravity: [], magnetic: [], sunlight: [], habitable: [], vector: [] },
  blackHoleExperiment: 'overview',
  blackHoleExperimentRunId: 0,
  blackHoleDiskSettings: { turbulence: 0.62, rotationSpeed: 1, temperature: 0.7, thickness: 0.42 },
  blackHoleLensingSettings: { mass: 6.5, sourcePosition: 0.12, observerAngle: 8, strength: 0.78, sourceDensity: 0.58, chromaticShift: 0.28, arcBrightness: 0.88 },
  blackHoleAnatomyVisible: false,
  blackHoleAnatomyFocus: null,
  blackHoleInfallType: 'asteroid',
  infoPanelState: 'open',
  // Start with the scene, not a wall of controls. Catalogs remain one click
  // away and retain the user's preferred local-scale state afterwards.
  catalogExpanded: false,
  starCatalogExpanded: false,
  starCatalogLocalExpanded: false,
  starCatalogManualExpanded: false,
  starCatalogSearch: '',
  starCatalogCategory: 'Featured',
  starCatalogSort: 'distance',
  audioEnabled: readStoredBoolean('astralis.audio.enabled', false),
  audioVolume: Math.min(1, Math.max(0, readStoredNumber('astralis.audio.volume', 0.16))),
  selectBody: (requestedName) => {
    const requested = requestedName === 'Phobos' || requestedName === 'Deimos' ? 'Mars' : requestedName
    let deferStellarMapFocus = false
    const result = set((state) => {
      clearStellarTransitTimers()
      const resolvedStar = resolveStar(requested)
      const selectingStar = state.explorerMode === 'stars' || state.pendingExplorerMode === 'stars'
      const star = selectingStar || resolvedStar?.id === 'sun' ? resolvedStar : null
      if (selectingStar && !star) {
        if (typeof process === 'undefined' || process.env?.NODE_ENV !== 'production') console.error(`[selection] No catalog star resolves "${requested}".`)
        return {}
      }
      const name = star?.name ?? requested
      const objectId = star?.id ?? (name === 'Astra Black Hole' ? 'black-hole-showcase' : name === 'Sun' ? 'sun' : name)
      const preserveIsolatedStarView = state.explorerMode === 'stars'
        && state.starView === 'observatory'
        && star?.id === state.selectedStarId
      deferStellarMapFocus = state.explorerMode === 'stars'
        && state.starView === 'map'
        && Boolean(star)
        && !preserveIsolatedStarView
        && !(state.pendingSceneAction && state.pendingSceneAction.sourceId !== objectId)
      if (!deferStellarMapFocus) clearStellarFocusFrames()
      return state.pendingSceneAction && state.pendingSceneAction.sourceId !== objectId ? {
      pendingSceneCompletion: {
        action: state.pendingSceneAction,
        targetId: objectId,
        nonce: Date.now(),
      },
      pendingSceneAction: null,
      contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null },
    } : ({
      selectedObjectId: objectId,
      selectedName: name,
      selectedStarId: star?.id ?? null,
      selectedDeepSkyObjectId: null,
      cosmicModeSelections: { ...state.cosmicModeSelections, [state.explorerMode]: name },
      hoveredName: null,
      cutawayOpen: false,
      activeLayer: null,
      chatOpen: false,
      infoPanelState: 'open',
      aiPromptRequest: null,
      transitionId: preserveIsolatedStarView || deferStellarMapFocus ? state.transitionId : state.transitionId + 1,
      structureModeOpen: false,
      structureInteractionState: 'ready',
      structureBodyName: null,
      structureRenderBodyName: null,
      structureClosing: false,
      structureHoveredLayer: null,
      structureSelectedLayer: null,
      structureIsolation: false,
      isPlaying: state.structureModeOpen ? state.structurePreviousPlaying : state.isPlaying,
      selectedConstellationId: null,
      hoveredConstellationId: null,
      solarTourStep: state.solarTourStep,
      starView: state.explorerMode === 'stars' && !preserveIsolatedStarView ? 'map' : state.starView,
      stellarTransit: false,
      stellarTransitPhase: 'idle',
      stellarObservatoryReady: preserveIsolatedStarView ? state.stellarObservatoryReady : false,
      compareWithSun: false,
      starComparisonTarget: null,
      cameraPreset: 'system',
      observerActive: false,
    })
    })
    if (deferStellarMapFocus) scheduleStellarMapFocus()
    return result
  },
  clearSelection: () =>
    set((state) => (clearStellarTransitTimers(), clearStellarFocusFrames(), ({
      selectedObjectId: null,
      selectedName: null,
      selectedStarId: null,
      selectedDeepSkyObjectId: null,
      cosmicModeSelections: { ...state.cosmicModeSelections, [state.explorerMode]: null },
      hoveredName: null,
      chatOpen: false,
      aiPromptRequest: null,
      cutawayOpen: false,
      activeLayer: null,
      structureModeOpen: false,
      structureInteractionState: 'ready',
      structureBodyName: null,
      structureRenderBodyName: null,
      structureClosing: false,
      structureHoveredLayer: null,
      structureSelectedLayer: null,
      structureIsolation: false,
      isPlaying: state.structureModeOpen ? state.structurePreviousPlaying : state.isPlaying,
      selectedConstellationId: null,
      hoveredConstellationId: null,
      compareWithSun: false,
      starComparisonTarget: null,
      solarTourStep: -1,
      contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null },
      pendingSceneAction: null,
      pendingSceneCompletion: null,
      sceneToolResult: null,
      sceneOverlays: [],
      blackHoleExperiment: 'overview',
      blackHoleAnatomyVisible: false,
      blackHoleAnatomyFocus: null,
      infoPanelState: 'closed',
      starView: 'map',
      stellarTransit: false,
      stellarTransitPhase: 'idle',
      stellarObservatoryReady: false,
      observerActive: false,
      observerLocationId: null,
      transitionId: state.transitionId + 1,
    }))),
  // Pointer-out events can arrive after another target has already been entered.
  // Only the object that owns the hover state is allowed to clear it.
  setHoveredName: (name) => set((state) => (state.hoveredName === name ? {} : { hoveredName: name })),
  clearHoveredName: (name) => set((state) => (state.hoveredName === name ? { hoveredName: null } : {})),
  setTimeScale: (timeScale) => set({ timeScale }),
  setTimelinePlaybackSpeed: (timelinePlaybackSpeed) => set({ timelinePlaybackSpeed }),
  setTimelineDisplayMode: (timelineDisplayMode) => set({ timelineDisplayMode }),
  setCurrentDate: (value) => set((state) => {
    const currentDateMs = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value)
    return Number.isFinite(currentDateMs) ? { currentDateMs, timelineSeekToken: state.timelineSeekToken + 1 } : {}
  }),
  publishTimelineTime: (currentDateMs) => set({ currentDateMs }),
  pauseTime: () => set({ isPlaying: false }),
  resumeTime: () => set({ isPlaying: true }),
  togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
  pauseTimeline: () => set({ timelinePlaying: false }),
  resumeTimeline: () => set({ timelinePlaying: true }),
  toggleTimeline: () => set((state) => ({ timelinePlaying: !state.timelinePlaying })),
  registerTimelineEvents: (timelineEvents) => set({ timelineEvents }),
  jumpToTimelineEvent: (activeTimelineEventId, currentDateMs, targetId) => set((state) => ({
    activeTimelineEventId,
    currentDateMs,
    timelineSeekToken: state.timelineSeekToken + 1,
    selectedObjectId: targetId ? (resolveStar(targetId)?.id ?? (targetId === 'Sun' ? 'sun' : targetId)) : state.selectedObjectId,
    selectedName: targetId ?? state.selectedName,
    hoveredName: null,
    transitionId: state.transitionId + 1,
    contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null },
  })),
  setChatOpen: (chatOpen) => set({ chatOpen }),
  queueAiPrompt: ({ objectId = null, question = '', forceVisualization = false } = {}) => set({
    chatOpen: true,
    aiPromptRequest: {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      objectId,
      question,
      forceVisualization,
    },
  }),
  consumeAiPromptRequest: (id) => set((state) => state.aiPromptRequest?.id === id ? { aiPromptRequest: null } : {}),
  setExplorerMode: (explorerMode) =>
    set((state) => {
      clearStellarFocusFrames()
      if (state.solarTourStep >= 0) return {}
      if (explorerMode === state.explorerMode && !state.pendingExplorerMode) return {}
      return {
      pendingExplorerMode: explorerMode,
      sceneTransition: { from: state.explorerMode, to: explorerMode, phase: 'preloading', progress: 0 },
      selectedObjectId: explorerMode === 'deep-space' ? 'black-hole-showcase' : null,
      selectedName: explorerMode === 'deep-space' ? 'Astra Black Hole' : null,
      selectedStarId: null,
      selectedDeepSkyObjectId: null,
      selectedConstellationId: null,
      hoveredConstellationId: null,
      hoveredName: null,
      chatOpen: false,
      infoPanelState: 'open',
      catalogExpanded: state.catalogExpanded,
      aiPromptRequest: null,
      cameraSequence: { ...state.cameraSequence, active: false },
      cameraTransitionActive: false,
      cutawayOpen: false,
      activeLayer: null,
      structureModeOpen: false,
      structureInteractionState: 'ready',
      structureBodyName: null,
      structureRenderBodyName: null,
      structureClosing: false,
      structureHoveredLayer: null,
      structureSelectedLayer: null,
      structureIsolation: false,
      isPlaying: state.structureModeOpen ? state.structurePreviousPlaying : state.isPlaying,
      starView: 'map',
      stellarTransit: false,
      stellarTransitPhase: 'idle',
      stellarObservatoryReady: false,
      compareWithSun: false,
      starComparisonTarget: null,
      contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null },
      pendingSceneAction: null,
      pendingSceneCompletion: null,
      sceneToolResult: null,
      blackHoleExperiment: explorerMode === 'deep-space' ? 'overview' : state.blackHoleExperiment,
      blackHoleAnatomyVisible: false,
      blackHoleAnatomyFocus: null,
      observerActive: false,
      observerLocationId: null,
      observerSceneReady: false,
    }}),
  beginSceneFadeOut: () => set((state) => state.pendingExplorerMode ? {
    sceneTransition: { ...state.sceneTransition, phase: 'fading-out', progress: 0.45 },
  } : {}),
  commitSceneTransition: () => set((state) => {
    if (!state.pendingExplorerMode) return {}
    const explorerMode = state.pendingExplorerMode
    return {
      explorerMode,
      sceneTransition: { ...state.sceneTransition, phase: 'switching', progress: 0.62 },
      sceneOverlays: state.sceneOverlays.filter((overlay) => overlay.persistent),
      transitionId: state.transitionId + 1,
      cosmicCameraLandingActive: true,
      cameraMode: 'orbit',
      cameraTransitionActive: false,
      cosmicJumpRequest: {
        id: Date.now(),
        domainId: explorerMode === 'deep-space' ? 'black-hole' : explorerMode === 'stars' ? 'local-stars' : 'outer-solar-system',
        scale: explorerMode === 'deep-space' ? 21 : explorerMode === 'stars' ? 16.25 : 12.15,
        instant: true,
      },
    }
  }),
  beginSceneFadeIn: () => set((state) => ({ sceneTransition: { ...state.sceneTransition, phase: 'fading-in', progress: 0.78 } })),
  finishSceneTransition: () => set((state) => ({
    pendingExplorerMode: null,
    sceneTransition: { from: null, to: state.explorerMode, phase: 'idle', progress: 1 },
    cameraTransitionActive: false,
  })),
  setCameraMode: (cameraMode) => set((state) => state.solarTourStep >= 0 && cameraMode !== 'orbit' ? {} : { cameraMode }),
  setUiInteracting: (isInteractingWithUI) => set((state) => state.isInteractingWithUI === isInteractingWithUI ? {} : { isInteractingWithUI }),
  setCameraTransitionActive: (cameraTransitionActive) => set((state) => state.cameraTransitionActive === cameraTransitionActive ? {} : { cameraTransitionActive }),
  setCameraTelemetry: (cameraTelemetry) => set((state) => state.cameraTelemetry.label === cameraTelemetry.label && state.cameraTelemetry.reference === cameraTelemetry.reference ? {} : { cameraTelemetry }),
  setDistanceUnit: (distanceUnit) => set(() => {
    const next = ['km', 'mi', 'au'].includes(distanceUnit) ? distanceUnit : 'km'
    if (typeof window !== 'undefined') window.sessionStorage.setItem('astra-distance-unit', next)
    return { distanceUnit: next }
  }),
  openObserverMode: (locationId, options = {}) => set((state) => {
    const location = observerLocationById(locationId)
    if (!location) return {}
    return ({
    observerActive: true,
    observerLocationId: locationId,
    observerViewMode: 'surface',
    observerTimeOfDay: options.defaultTime ?? state.observerTimeOfDay,
    observerAtmosphereEnabled: options.atmosphereEnabled ?? (state.observerActive ? state.observerAtmosphereEnabled : false),
    observerSelectedSkyObject: null,
    observerHoveredSkyObject: null,
    observerAngularMeasureEnabled: false,
    observerAngularMeasurePoints: [],
    observerFocusRequest: null,
    observerSceneReady: false,
    observerCameraDragging: false,
    observerTransit: { active: false, phase: 'idle', fromId: null, toId: null },
    observerPreviousPlaying: state.observerActive ? state.observerPreviousPlaying : state.isPlaying,
    isPlaying: false,
    chatOpen: false,
    cameraTransitionActive: false,
  })}),
  closeObserverMode: () => set((state) => ({
    observerActive: false,
    observerLocationId: null,
    observerSelectedSkyObject: null,
    observerHoveredSkyObject: null,
    observerAngularMeasureEnabled: false,
    observerAngularMeasurePoints: [],
    observerFocusRequest: null,
    observerSceneReady: false,
    observerCameraDragging: false,
    observerTransit: { active: false, phase: 'idle', fromId: null, toId: null },
    isPlaying: state.observerPreviousPlaying,
    infoPanelState: state.selectedName ? 'open' : state.infoPanelState,
  })),
  selectObserverLocation: (observerLocationId, defaultTime = null) => set((state) => {
    const location = observerLocationById(observerLocationId)
    if (!location) return {}
    return ({
    observerLocationId,
    observerTimeOfDay: defaultTime ?? state.observerTimeOfDay,
    observerViewMode: 'surface',
    observerSelectedSkyObject: null,
    observerHoveredSkyObject: null,
    observerAngularMeasureEnabled: false,
    observerAngularMeasurePoints: [],
    observerFocusRequest: null,
    observerSceneReady: false,
    observerCameraDragging: false,
    observerTransit: { active: false, phase: 'idle', fromId: null, toId: null },
  })}),
  setObserverTimeOfDay: (observerTimeOfDay) => set({ observerTimeOfDay: Math.max(0, Math.min(24, observerTimeOfDay)) }),
  setObserverExposure: (observerExposure) => set({ observerExposure: Math.max(0.55, Math.min(1.6, observerExposure)) }),
  toggleObserverNightVision: () => set((state) => ({ observerNightVision: !state.observerNightVision })),
  toggleObserverAngularMeasure: () => set((state) => ({
    observerAngularMeasureEnabled: !state.observerAngularMeasureEnabled,
    observerAngularMeasurePoints: [],
  })),
  clearObserverAngularMeasure: () => set({ observerAngularMeasurePoints: [] }),
  startObserverTransit: (toId) => set((state) => {
    if (!state.observerActive || state.observerTransit.active || !observerLocationById(toId) || toId === state.observerLocationId) return {}
    return { observerTransit: { active: true, phase: 'elevating', fromId: state.observerLocationId, toId } }
  }),
  setObserverTransitPhase: (phase) => set((state) => state.observerTransit.active ? { observerTransit: { ...state.observerTransit, phase } } : {}),
  commitObserverTransitDestination: () => set((state) => {
    if (!state.observerTransit.active || state.observerTransit.phase === 'arriving') return {}
    const destination = observerLocationById(state.observerTransit.toId)
    if (!destination) return { observerTransit: { active: false, phase: 'idle', fromId: null, toId: null } }
    return {
      observerLocationId: destination.id,
      observerTimeOfDay: destination.defaultTime ?? state.observerTimeOfDay,
      observerSelectedSkyObject: null,
      observerHoveredSkyObject: null,
      observerFocusRequest: null,
      observerAngularMeasureEnabled: false,
      observerAngularMeasurePoints: [],
      observerSceneReady: false,
      observerCameraDragging: false,
      contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null, context: 'scene', objectData: null },
      observerTransit: { ...state.observerTransit, phase: 'arriving' },
    }
  }),
  finishObserverTransit: () => set((state) => state.observerTransit.active ? { observerTransit: { active: false, phase: 'idle', fromId: null, toId: null } } : {}),
  toggleObserverAtmosphere: () => set((state) => ({ observerAtmosphereEnabled: !state.observerAtmosphereEnabled })),
  toggleObserverGuides: () => set((state) => ({ observerGuidesVisible: !state.observerGuidesVisible })),
  setObserverSceneReady: (observerSceneReady) => set((state) => state.observerSceneReady === observerSceneReady ? {} : { observerSceneReady }),
  selectObserverSkyObject: (object, direction) => set((state) => {
    const nextObject = object ? { ...object, direction: direction ? [...direction] : object.direction } : null
    let measurementUpdate = {}
    if (state.observerAngularMeasureEnabled && nextObject && Array.isArray(nextObject.direction) && nextObject.direction.length === 3) {
      const point = { id: nextObject.id, name: nextObject.name, direction: [...nextObject.direction] }
      const current = state.observerAngularMeasurePoints
      const points = current.length === 1 && current[0].id !== point.id ? [current[0], point] : [point]
      measurementUpdate = { observerAngularMeasurePoints: points }
    }
    if (state.observerSelectedSkyObject?.id === nextObject?.id) {
      return state.observerHoveredSkyObject ? { ...measurementUpdate, observerHoveredSkyObject: null } : measurementUpdate
    }
    return {
      ...measurementUpdate,
      observerSelectedSkyObject: nextObject,
      observerHoveredSkyObject: null,
    }
  }),
  focusObserverSkyObject: () => set((state) => {
    const direction = state.observerSelectedSkyObject?.direction
    return Array.isArray(direction) && direction.length === 3
      ? { observerFocusRequest: { id: state.observerSelectedSkyObject.id, direction: [...direction], nonce: Date.now() } }
      : {}
  }),
  setObserverHoveredSkyObject: (observerHoveredSkyObject) => set({ observerHoveredSkyObject }),
  setObserverCameraDragging: (observerCameraDragging) => set((state) => ({
    observerCameraDragging,
    observerHoveredSkyObject: observerCameraDragging ? null : state.observerHoveredSkyObject,
  })),
  publishCosmicSnapshot: (snapshot) => set((state) => {
    if (!snapshot) return {}
    const domainChanged = snapshot.domainId !== state.cosmicDomainId
    const galacticCatalogScale = snapshot.scale >= 17.9
    const next = {
      cosmicScale: snapshot.scale,
      cosmicTargetScale: snapshot.targetScale,
      cosmicZoomVelocity: snapshot.velocity,
      cosmicDomainId: snapshot.domainId,
      cosmicPreviousDomainId: domainChanged ? state.cosmicDomainId : state.cosmicPreviousDomainId,
      cosmicDomainOpacities: snapshot.domainOpacities,
      cosmicDisplayScale: snapshot.displayScale ?? state.cosmicDisplayScale,
      cosmicTransitionProgress: snapshot.transitionProgress ?? (snapshot.atRest ? 1 : 0),
      cosmicTransitionStatus: snapshot.transitionStatus ?? (snapshot.atRest ? 'idle' : 'transitioning'),
      cosmicZoomDirection: snapshot.zoomDirection ?? (snapshot.velocity > 0.001 ? 'out' : snapshot.velocity < -0.001 ? 'in' : 'idle'),
      cosmicReferenceFrameId: snapshot.referenceFrame?.id ?? state.cosmicReferenceFrameId,
      starCatalogExpanded: galacticCatalogScale
        ? (state.starCatalogManualExpanded ? state.starCatalogExpanded : false)
        : state.starCatalogLocalExpanded,
      starCatalogManualExpanded: galacticCatalogScale ? state.starCatalogManualExpanded : false,
    }
    const sameScale = Math.abs(next.cosmicScale - state.cosmicScale) < 0.0005
    const sameTarget = Math.abs(next.cosmicTargetScale - state.cosmicTargetScale) < 0.0005
    const sameVelocity = Math.abs(next.cosmicZoomVelocity - state.cosmicZoomVelocity) < 0.001
    const sameStatus = next.cosmicDomainId === state.cosmicDomainId
      && next.cosmicTransitionStatus === state.cosmicTransitionStatus
      && next.cosmicZoomDirection === state.cosmicZoomDirection
      && next.cosmicDisplayScale === state.cosmicDisplayScale
    return sameScale && sameTarget && sameVelocity && sameStatus ? {} : next
  }),
  requestCosmicJump: (domainId, scale = null) => set((state) => ({
    cosmicJumpRequest: { id: Date.now(), domainId, scale },
    cosmicCameraLandingActive: true,
    cameraMode: 'orbit',
    cameraTransitionActive: false,
    ...(state.selectedDeepSkyObjectId ? {
      selectedObjectId: null,
      selectedName: null,
      selectedDeepSkyObjectId: null,
      hoveredName: null,
      infoPanelState: 'closed',
      chatOpen: false,
      cameraSequence: { ...state.cameraSequence, active: false },
      transitionId: state.transitionId + 1,
    } : {}),
  })),
  consumeCosmicJumpRequest: (id) => set((state) => state.cosmicJumpRequest?.id === id ? { cosmicJumpRequest: null } : {}),
  setCosmicCameraLandingActive: (cosmicCameraLandingActive) => set({ cosmicCameraLandingActive }),
  setCosmicZoomEnabled: (cosmicZoomEnabled) => set({ cosmicZoomEnabled }),
  resetCosmicScale: () => set({
    cosmicJumpRequest: { id: Date.now(), domainId: 'outer-solar-system', scale: 12.15 },
    cosmicCameraLandingActive: true,
    cameraMode: 'orbit',
    cameraTransitionActive: false,
  }),
  syncCosmicExplorerMode: (explorerMode, defaultSelection = null) => set((state) => {
    if (state.pendingExplorerMode || state.sceneTransition.phase !== 'idle') return {}
    if (state.explorerMode === explorerMode) return {}
    const parkedSelections = { ...state.cosmicModeSelections, [state.explorerMode]: state.selectedName }
    const selectedName = defaultSelection ?? (
      explorerMode === 'stars' && state.explorerMode === 'solar' && state.selectedName === 'Sun'
        ? 'Sun'
        : null
    )
    const selectedStar = explorerMode === 'stars' ? resolveStar(selectedName) : null
    return {
      explorerMode,
      selectedObjectId: selectedStar?.id ?? (explorerMode === 'deep-space' && selectedName === 'Astra Black Hole' ? 'black-hole-showcase' : selectedName ? (selectedName === 'Sun' ? 'sun' : selectedName) : null),
      selectedName: selectedStar?.name ?? selectedName,
      selectedStarId: selectedStar?.id ?? null,
      selectedDeepSkyObjectId: explorerMode === 'stars' ? state.selectedDeepSkyObjectId : null,
      hoveredName: null,
      cosmicModeSelections: parkedSelections,
      starView: explorerMode === 'stars' ? 'map' : state.starView,
      stellarTransit: false,
      stellarTransitPhase: 'idle',
      structureModeOpen: false,
      structureInteractionState: 'ready',
      structureBodyName: null,
      structureRenderBodyName: null,
      structureClosing: false,
      selectedConstellationId: null,
      hoveredConstellationId: null,
      cameraTransitionActive: false,
    }
  }),
  setCameraPreset: (cameraPreset) => set((state) => ({ cameraPreset, selectedConstellationId: null, transitionId: state.transitionId + 1 })),
  startCameraSequence: (targetId) => set((state) => ({
    cameraMode: 'orbit',
    cameraSequence: { id: state.cameraSequence.id + 1, targetId, active: true },
    cameraTransitionActive: true,
  })),
  completeCameraSequence: (id) => set((state) => state.cameraSequence.id === id ? {
    cameraSequence: { ...state.cameraSequence, active: false },
    cameraTransitionActive: false,
  } : {}),
  setScaleMode: (scaleMode) => set((state) => ({ scaleMode, transitionId: state.transitionId + 1 })),
  startSolarTour: () => set({ solarTourStep: 0, selectedConstellationId: null, chatOpen: false, cameraMode: 'orbit' }),
  setSolarTourStep: (solarTourStep) => set({ solarTourStep }),
  stopSolarTour: () => set({ solarTourStep: -1 }),
  setFlySpeed: (flySpeed) => set({ flySpeed }),
  setFlyBoost: (flyBoost) => set({ flyBoost }),
  exploreStar: (name) => {
    clearStellarTransitTimers()
    clearStellarFocusFrames()
    const requested = resolveStar(name ?? useSolarStore.getState().selectedName)
    if (!requested) {
      set({ starView: 'map', stellarTransit: false, stellarTransitPhase: 'idle' })
      return false
    }
    set((state) => {
      const nextName = requested.name
      const switchingTarget = nextName !== state.selectedName
      return {
        selectedObjectId: requested.id,
        selectedName: nextName,
        selectedStarId: requested.id,
        selectedDeepSkyObjectId: null,
        starView: 'map',
        stellarTransit: true,
        stellarTransitPhase: 'preloading',
        stellarObservatoryReady: false,
        chatOpen: false,
        infoPanelState: 'open',
        stellarHabitableProbe: switchingTarget ? null : state.stellarHabitableProbe,
        compareWithSun: switchingTarget ? false : state.compareWithSun,
        starComparisonTarget: switchingTarget ? null : state.starComparisonTarget,
      }
    })
    stellarTransitTimers.push(globalThis.setTimeout(() => set((state) => ({
      starView: 'observatory',
      stellarTransitPhase: 'transit',
      transitionId: state.transitionId + 1,
    })), 260))
    stellarTransitTimers.push(globalThis.setTimeout(() => set({ stellarTransit: false, stellarTransitPhase: 'arrival' }), 2040))
    stellarTransitTimers.push(globalThis.setTimeout(() => set({ stellarTransitPhase: 'idle' }), 2280))
    return true
  },
  returnToStellarMap: () => {
    clearStellarTransitTimers()
    clearStellarFocusFrames()
    set((state) => ({ starView: 'map', stellarTransit: false, stellarTransitPhase: 'idle', stellarObservatoryReady: false, compareWithSun: false, starComparisonTarget: null, showPlanetarySystem: false, stellarHabitableProbe: null, transitionId: state.transitionId + 1 }))
  },
  markStellarObservatoryReady: () => set((state) => state.stellarObservatoryReady ? {} : { stellarObservatoryReady: true }),
  toggleStellarAutoRotate: () => set((state) => ({ stellarAutoRotate: !state.stellarAutoRotate })),
  toggleStellarGrid: () => set((state) => ({ stellarGridVisible: !state.stellarGridVisible })),
  toggleStellarConnections: () => set((state) => ({ stellarConnectionsVisible: !state.stellarConnectionsVisible })),
  toggleStellarLabels: () => set((state) => ({ stellarLabelsVisible: !state.stellarLabelsVisible })),
  toggleCelestialOverlay: () => set((state) => ({ celestialOverlayVisible: !state.celestialOverlayVisible })),
  toggleConstellationLines: () => set((state) => ({ constellationLinesVisible: !state.constellationLinesVisible })),
  toggleConstellationLabels: () => set((state) => ({ constellationLabelsVisible: !state.constellationLabelsVisible })),
  toggleFamousObjectLabels: () => set((state) => ({ famousObjectLabelsVisible: !state.famousObjectLabelsVisible })),
  cycleLabelMode: () => set((state) => {
    const labelMode = state.labelMode === 'off' ? 'minimal' : state.labelMode === 'minimal' ? 'detailed' : state.labelMode === 'detailed' ? 'famous-only' : 'off'
    return { labelMode, famousObjectLabelsVisible: labelMode !== 'off', constellationLabelsVisible: labelMode !== 'off', stellarLabelsVisible: labelMode !== 'off' }
  }),
  setLabelMode: (labelMode) => set({ labelMode, famousObjectLabelsVisible: labelMode !== 'off', constellationLabelsVisible: labelMode !== 'off', stellarLabelsVisible: labelMode !== 'off' }),
  toggleNavigationGrid: () => set((state) => ({ navigationGridVisible: !state.navigationGridVisible })),
  setHoveredConstellationId: (hoveredConstellationId) => set((state) => (state.hoveredConstellationId === hoveredConstellationId ? {} : { hoveredConstellationId })),
  clearHoveredConstellationId: (constellationId) => set((state) => (state.hoveredConstellationId === constellationId ? { hoveredConstellationId: null } : {})),
  selectConstellation: (selectedConstellationId) => set({
    selectedObjectId: selectedConstellationId,
    selectedConstellationId,
    selectedName: null,
    selectedStarId: null,
    selectedDeepSkyObjectId: null,
    hoveredConstellationId: null,
    infoPanelState: selectedConstellationId ? 'open' : 'closed',
    chatOpen: false,
  }),
  selectDeepSkyObject: (id) => set((state) => {
    const object = deepSkyObjectById[id]
    if (!object) return {}
    return {
      selectedObjectId: id,
      selectedDeepSkyObjectId: id,
      selectedName: object.name,
      selectedStarId: null,
      hoveredName: null,
      chatOpen: false,
      infoPanelState: 'open',
      starView: 'map',
      transitionId: state.transitionId + 1,
    }
  }),
  toggleSystemOrbits: () => set((state) => ({ showSystemOrbits: !state.showSystemOrbits })),
  togglePlanetarySystem: () => set((state) => ({ showPlanetarySystem: !state.showPlanetarySystem })),
  setStellarHabitableProbe: (stellarHabitableProbe) => set({ stellarHabitableProbe }),
  setStarComparisonTarget: (starComparisonTarget) => set((state) => {
    const targetIsValid = Boolean(starComparisonTarget) && starComparisonTarget !== state.selectedName
    return {
      compareWithSun: targetIsValid,
      starComparisonTarget: targetIsValid ? starComparisonTarget : null,
    }
  }),
  toggleStarComparison: (fallbackTarget) => set((state) => {
    const target = state.starComparisonTarget && state.starComparisonTarget !== state.selectedName
      ? state.starComparisonTarget
      : fallbackTarget && fallbackTarget !== state.selectedName ? fallbackTarget : null
    if (!target) return { compareWithSun: false, starComparisonTarget: null }
    if (state.compareWithSun && state.starComparisonTarget === target) return { compareWithSun: false, starComparisonTarget: null }
    return { compareWithSun: true, starComparisonTarget: target }
  }),
  setCutawayOpen: (cutawayOpen) => set({ cutawayOpen, activeLayer: null }),
  setActiveLayer: (activeLayer) => set({ activeLayer }),
  openStructureMode: (bodyName) =>
    set((state) => {
      if (structureCloseTimer) window.clearTimeout(structureCloseTimer)
      return {
      structureModeOpen: true,
      structureInteractionState: 'opening',
      structureBodyName: bodyName,
      structureRenderBodyName: bodyName,
      structureClosing: false,
      structureHoveredLayer: null,
      structureSelectedLayer: null,
      structureIsolation: false,
      hoveredName: null,
      contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null },
      structurePreviousPlaying: state.structureModeOpen || state.structureClosing
        ? state.structurePreviousPlaying
        : state.isPlaying,
      chatOpen: false,
      isPlaying: false,
      transitionId: state.transitionId + 1,
    }}),
  closeStructureMode: () => {
    let resumePlayback = false
    set((state) => {
      resumePlayback = state.structurePreviousPlaying
      return {
        structureModeOpen: false,
        structureInteractionState: 'closing',
        structureBodyName: null,
        structureClosing: true,
        structureHoveredLayer: null,
        structureSelectedLayer: null,
        structureIsolation: false,
        transitionId: state.transitionId + 1,
      }
    })
    if (structureCloseTimer) window.clearTimeout(structureCloseTimer)
    structureCloseTimer = window.setTimeout(() => set({ structureRenderBodyName: null, structureClosing: false, isPlaying: resumePlayback }), 1050)
  },
  setStructureHoveredLayer: (structureHoveredLayer) => set({ structureHoveredLayer }),
  setStructureInteractionState: (structureInteractionState) => set({ structureInteractionState }),
  setStructureSelectedLayer: (structureSelectedLayer) => set({ structureSelectedLayer }),
  toggleStructureLabels: () => set((state) => ({ structureLabelsVisible: !state.structureLabelsVisible })),
  toggleStructureAutoRotate: () => set((state) => ({ structureAutoRotate: !state.structureAutoRotate })),
  toggleStructureIsolation: () => set((state) => ({ structureIsolation: !state.structureIsolation })),
  resetStructureView: () => set((state) => ({ transitionId: state.transitionId + 1 })),
  setBlackHoleExperiment: (blackHoleExperiment) => set({ blackHoleExperiment }),
  runBlackHoleExperiment: (blackHoleExperiment) => set((state) => ({
    blackHoleExperiment,
    blackHoleExperimentRunId: state.blackHoleExperimentRunId + 1,
  })),
  setBlackHoleDiskSetting: (key, value) => set((state) => ({
    blackHoleDiskSettings: { ...state.blackHoleDiskSettings, [key]: value },
  })),
  setBlackHoleLensingSetting: (key, value) => set((state) => ({
    blackHoleLensingSettings: { ...state.blackHoleLensingSettings, [key]: value },
  })),
  toggleBlackHoleAnatomy: () => set((state) => ({
    blackHoleAnatomyVisible: !state.blackHoleAnatomyVisible,
    blackHoleAnatomyFocus: state.blackHoleAnatomyVisible ? null : state.blackHoleAnatomyFocus,
  })),
  setBlackHoleAnatomyFocus: (blackHoleAnatomyFocus) => set({ blackHoleAnatomyFocus }),
  setBlackHoleInfallType: (blackHoleInfallType) => set({ blackHoleInfallType }),
  resetBlackHoleLab: () => set((state) => ({
    blackHoleExperiment: 'overview',
    blackHoleExperimentRunId: state.blackHoleExperimentRunId + 1,
    blackHoleAnatomyVisible: false,
    blackHoleAnatomyFocus: null,
    blackHoleDiskSettings: { turbulence: 0.62, rotationSpeed: 1, temperature: 0.7, thickness: 0.42 },
    blackHoleLensingSettings: { mass: 6.5, sourcePosition: 0.12, observerAngle: 8, strength: 0.78, sourceDensity: 0.58, chromaticShift: 0.28, arcBrightness: 0.88 },
  })),
  setInfoPanelState: (infoPanelState) => set({ infoPanelState }),
  setCatalogExpanded: (catalogExpanded) => set({ catalogExpanded }),
  setStarCatalogExpanded: (starCatalogExpanded) => set((state) => ({
    starCatalogExpanded,
    // A deliberate expand/collapse action is a preference, regardless of the
    // current scale. Restore that preference when the user returns locally.
    starCatalogLocalExpanded: starCatalogExpanded,
    starCatalogManualExpanded: state.cosmicScale >= 17.9 ? starCatalogExpanded : false,
  })),
  setStarCatalogSearch: (starCatalogSearch) => set({ starCatalogSearch }),
  setStarCatalogCategory: (starCatalogCategory) => set({ starCatalogCategory }),
  setStarCatalogSort: (starCatalogSort) => set({ starCatalogSort }),
  setAudioEnabled: (audioEnabled) => {
    if (typeof window !== 'undefined') window.localStorage.setItem('astralis.audio.enabled', String(audioEnabled))
    set({ audioEnabled })
  },
  setAudioVolume: (audioVolume) => {
    const value = Math.min(1, Math.max(0, Number(audioVolume) || 0))
    if (typeof window !== 'undefined') window.localStorage.setItem('astralis.audio.volume', String(value))
    set({ audioVolume: value })
  },
  openContextMenu: ({ x, y, objectId, objectType, context = 'scene', objectData = null }) => set({ contextMenu: { open: true, x, y, objectId, objectType, context, objectData } }),
  closeContextMenu: () => set({ contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null, context: 'scene', objectData: null } }),
  startPendingSceneAction: (pendingSceneAction) => set({ pendingSceneAction, pendingSceneCompletion: null, sceneToolResult: null, contextMenu: { open: false, x: 0, y: 0, objectId: null, objectType: null } }),
  cancelPendingSceneAction: () => set({ pendingSceneAction: null, pendingSceneCompletion: null }),
  clearPendingSceneCompletion: () => set({ pendingSceneCompletion: null }),
  setSceneToolResult: (sceneToolResult) => set({ sceneToolResult }),
  dismissSceneToolResult: () => set({ sceneToolResult: null }),
  upsertSceneOverlay: (overlay) => set((state) => ({ sceneOverlays: [...state.sceneOverlays.filter((item) => item.id !== overlay.id), overlay] })),
  removeSceneOverlay: (id) => set((state) => ({ sceneOverlays: state.sceneOverlays.filter((overlay) => overlay.id !== id) })),
  clearSceneOverlays: () => set({ sceneOverlays: [], visualToolOverlays: { gravity: [], magnetic: [], sunlight: [], habitable: [], vector: [] } }),
  toggleSceneOverlay: (overlay) => set((state) => ({
    sceneOverlays: state.sceneOverlays.some((item) => item.id === overlay.id)
      ? state.sceneOverlays.filter((item) => item.id !== overlay.id)
      : [...state.sceneOverlays, overlay],
  })),
  showOrbit: (id) => set((state) => ({ hiddenOrbitIds: state.hiddenOrbitIds.filter((item) => item !== id) })),
  hideOrbit: (id) => set((state) => ({ hiddenOrbitIds: state.hiddenOrbitIds.includes(id) ? state.hiddenOrbitIds : [...state.hiddenOrbitIds, id] })),
  showTrajectory: (id) => set((state) => ({ visibleTrajectoryIds: state.visibleTrajectoryIds.includes(id) ? state.visibleTrajectoryIds : [...state.visibleTrajectoryIds, id] })),
  toggleVisualOverlay: (kind, id) => set((state) => {
    const current = state.visualToolOverlays[kind] ?? []
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    return { visualToolOverlays: { ...state.visualToolOverlays, [kind]: next } }
  }),
}))
