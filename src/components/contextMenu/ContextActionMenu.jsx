import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Aperture, ArrowLeft, Bot, CircleDot, Compass, Eye, Film, Gauge, GitCompareArrows, Magnet, Orbit, RadioTower, Rocket, RotateCw, Ruler, ScanLine, Sparkles, SunMedium, Telescope } from 'lucide-react'
import { getSceneObject } from '../../data/sceneObjectCatalog'
import { isSkyFromPlanetObject, observerLocationForObject, observerTravelDestinationForObject } from '../../data/observerLocations'
import { actionsForObjectType } from '../../systems/contextActions/contextActionCatalog'
import { fitContextMenuToViewport } from '../../systems/contextActions/contextMenuLayout.js'
import { executeSceneTool } from '../../systems/sceneTools/sceneToolRuntime'
import { formatDuration } from '../../systems/sceneTools/measurementMath.js'
import { formatDistanceKm } from '../../systems/units/distanceUnits.js'
import { useSolarStore } from '../../store/useSolarStore'

const icons = {
  focus: Aperture,
  'ask-ai': Bot,
  measure: Ruler,
  'light-time': RadioTower,
  compare: GitCompareArrows,
  orbit: Orbit,
  trajectory: Compass,
  gravity: Gauge,
  magnetic: Magnet,
  sunlight: SunMedium,
  'habitable-zone': CircleDot,
  structure: ScanLine,
  'view-from': Telescope,
  'surface-view': Telescope,
  visualize: Sparkles,
  cinematic: Film,
  'return-map': ArrowLeft,
  'toggle-labels': Eye,
  'toggle-rotation': RotateCw,
  'toggle-worlds': Orbit,
  'compare-sun': GitCompareArrows,
  travel: Rocket,
}

const observerActions = [
  { id: 'focus', label: 'Center In Sky' },
  { id: 'measure', label: 'Distance From Observer' },
  { id: 'light-time', label: 'Photon Travel Time' },
]

const MENU_WIDTH = 204
const MENU_HEADER_HEIGHT = 42
const MENU_ACTION_HEIGHT = 24
const VIEWPORT_PADDING = 8

export function ContextActionMenu() {
  const menu = useSolarStore((state) => state.contextMenu)
  const close = useSolarStore((state) => state.closeContextMenu)
  const startPending = useSolarStore((state) => state.startPendingSceneAction)
  const selectBody = useSolarStore((state) => state.selectBody)
  const selectConstellation = useSolarStore((state) => state.selectConstellation)
  const queueAiPrompt = useSolarStore((state) => state.queueAiPrompt)
  const distanceUnit = useSolarStore((state) => state.distanceUnit)
  const setSceneToolResult = useSolarStore((state) => state.setSceneToolResult)
  const focusObserverSkyObject = useSolarStore((state) => state.focusObserverSkyObject)
  const observerLocationId = useSolarStore((state) => state.observerLocationId)
  const startObserverTransit = useSolarStore((state) => state.startObserverTransit)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const starView = useSolarStore((state) => state.starView)
  const stellarLabelsVisible = useSolarStore((state) => state.stellarLabelsVisible)
  const stellarAutoRotate = useSolarStore((state) => state.stellarAutoRotate)
  const showPlanetarySystem = useSolarStore((state) => state.showPlanetarySystem)
  const compareWithSun = useSolarStore((state) => state.compareWithSun)
  const setCameraPreset = useSolarStore((state) => state.setCameraPreset)
  const toggleStellarLabels = useSolarStore((state) => state.toggleStellarLabels)
  const toggleStellarAutoRotate = useSolarStore((state) => state.toggleStellarAutoRotate)
  const togglePlanetarySystem = useSolarStore((state) => state.togglePlanetarySystem)
  const toggleStarComparison = useSolarStore((state) => state.toggleStarComparison)
  const returnToStellarMap = useSolarStore((state) => state.returnToStellarMap)
  const ref = useRef(null)
  const [measuredPosition, setMeasuredPosition] = useState(null)
  const object = useMemo(() => menu.objectData ?? getSceneObject(menu.objectId), [menu.objectData, menu.objectId])
  const observerContext = menu.context === 'observer'
  const stellarObservatoryContext = menu.context === 'stellar-observatory' && explorerMode === 'stars' && starView === 'observatory'
  const observerTravelDestination = useMemo(
    () => observerContext ? observerTravelDestinationForObject(object, observerLocationId) : null,
    [object, observerContext, observerLocationId],
  )
  const actions = useMemo(() => {
    if (observerContext) return [
      ...observerActions,
      ...(observerTravelDestination ? [{ id: 'travel', label: `Travel to ${observerTravelDestination.name}` }] : []),
    ]
    if (stellarObservatoryContext) return [
      { id: 'focus', label: 'Recenter Observatory' },
      { id: 'toggle-rotation', label: `Surface Rotation: ${stellarAutoRotate ? 'On' : 'Off'}` },
      ...(object?.raw?.companions?.length || compareWithSun ? [{ id: 'toggle-labels', label: `System Labels: ${stellarLabelsVisible ? 'On' : 'Off'}` }] : []),
      ...(object?.raw?.knownPlanetCount > 0 ? [{ id: 'toggle-worlds', label: `Known Worlds: ${showPlanetarySystem ? 'Shown' : 'Hidden'}` }] : []),
      { id: 'compare-sun', label: `${compareWithSun ? 'Hide' : 'Compare With'} ${object?.name === 'Sun' ? 'Sirius' : 'Sun'}` },
      { id: 'magnetic', label: 'Toggle Magnetic Field', tool: 'showMagneticField' },
      { id: 'habitable-zone', label: 'Toggle Habitable Zone', tool: 'showHabitableZone' },
      { id: 'ask-ai', label: 'Ask AI About This Star' },
      { id: 'return-map', label: 'Return To Stellar Map' },
    ]
    return (menu.objectType ? actionsForObjectType(menu.objectType) : [])
      .filter((action) => action.id !== 'surface-view' || isSkyFromPlanetObject(object))
  }, [compareWithSun, menu.objectType, object, observerContext, observerTravelDestination, showPlanetarySystem, stellarAutoRotate, stellarLabelsVisible, stellarObservatoryContext])

  useEffect(() => {
    if (!menu.open) return undefined
    const closeOutside = (event) => { if (!ref.current?.contains(event.target)) close() }
    const onKey = (event) => { if (event.key === 'Escape') close() }
    window.addEventListener('pointerdown', closeOutside)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('pointerdown', closeOutside); window.removeEventListener('keydown', onKey) }
  }, [close, menu.open])

  const positionKey = `${menu.x}:${menu.y}:${menu.objectId ?? ''}:${actions.length}`
  const estimatedPosition = fitContextMenuToViewport({
    x: menu.x,
    y: menu.y,
    menuWidth: MENU_WIDTH,
    menuHeight: Math.min(window.innerHeight - VIEWPORT_PADDING * 2, MENU_HEADER_HEIGHT + actions.length * MENU_ACTION_HEIGHT),
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    padding: VIEWPORT_PADDING,
  })

  useLayoutEffect(() => {
    if (!menu.open || !ref.current) return undefined
    const placeMenu = () => {
      if (!ref.current) return
      const bounds = ref.current.getBoundingClientRect()
      const next = fitContextMenuToViewport({
        x: menu.x,
        y: menu.y,
        menuWidth: bounds.width,
        menuHeight: bounds.height,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        padding: VIEWPORT_PADDING,
      })
      setMeasuredPosition((current) => current?.key === positionKey
        && current.left === next.left
        && current.top === next.top
        && current.maxHeight === next.maxHeight
        ? current
        : { key: positionKey, ...next })
    }
    placeMenu()
    window.addEventListener('resize', placeMenu)
    return () => window.removeEventListener('resize', placeMenu)
  }, [menu.open, menu.x, menu.y, positionKey])

  if (!menu.open || !object || !menu.objectType || (menu.objectType === 'star' && !stellarObservatoryContext && !observerContext)) return null
  const position = measuredPosition?.key === positionKey ? measuredPosition : estimatedPosition

  const run = (action) => {
    if (observerContext) {
      if (action.id === 'travel' && observerTravelDestination) startObserverTransit(observerTravelDestination.id)
      else if (action.id === 'focus') focusObserverSkyObject()
      else if (!Number.isFinite(object.distanceKm)) {
        setSceneToolResult({ success: false, kind: 'error', message: `A defensible distance is not available for ${object.name} in this modeled sky configuration.` })
      } else if (action.id === 'measure') {
        setSceneToolResult({ success: true, kind: 'measurement', message: `${object.name} is ${formatDistanceKm(object.distanceKm, distanceUnit)} from ${object.observerName ?? 'the observer'}.`, data: { distanceKm: object.distanceKm, distanceModel: object.distanceModel, fromName: object.observerName ?? 'Observer', toName: object.name } })
      } else if (action.id === 'light-time') {
        const seconds = object.distanceKm / 299792.458
        setSceneToolResult({ success: true, kind: 'measurement', message: `Light from ${object.name} takes ${formatDuration(seconds)} to reach ${object.observerName ?? 'the observer'}.`, data: { distanceKm: object.distanceKm, oneWaySeconds: seconds, distanceModel: object.distanceModel, fromName: object.name, toName: object.observerName ?? 'Observer' } })
      }
      close()
      return
    }
    if (stellarObservatoryContext) {
      if (action.id === 'focus') setCameraPreset('system')
      else if (action.id === 'toggle-rotation') toggleStellarAutoRotate()
      else if (action.id === 'toggle-labels') toggleStellarLabels()
      else if (action.id === 'toggle-worlds') togglePlanetarySystem()
      else if (action.id === 'compare-sun') toggleStarComparison(object.name === 'Sun' ? 'Sirius' : 'Sun')
      else if (action.id === 'return-map') returnToStellarMap()
      else if (action.id === 'ask-ai') queueAiPrompt({ objectId: object.id })
      else if (action.id === 'visualize') {
        executeSceneTool('showEducationalOverlay', { id: object.id, objectId: object.id, targetId: object.id })
      } else if (action.tool) executeSceneTool(action.tool, { id: object.id, objectId: object.id, targetId: object.id })
      close()
      return
    }
    if (action.multiStep) {
      startPending({ type: action.multiStep, sourceId: object.id, prompt: `Select another object to ${action.multiStep === 'measure' ? 'measure distance from' : action.multiStep === 'light-time' ? 'calculate light travel time from' : 'compare with'} ${object.name}` })
      return
    }
    if (action.id === 'ask-ai') {
      if (object.objectType === 'constellation') selectConstellation(object.id)
      else if (['nebula', 'open-cluster', 'globular-cluster', 'galaxy'].includes(object.objectType)) useSolarStore.getState().selectDeepSkyObject(object.id)
      else selectBody(object.name)
      queueAiPrompt({ objectId: object.id })
      close()
      return
    }
    if (action.id === 'visualize') {
      if (object.objectType === 'constellation') selectConstellation(object.id)
      else if (['nebula', 'open-cluster', 'globular-cluster', 'galaxy'].includes(object.objectType)) useSolarStore.getState().selectDeepSkyObject(object.id)
      else selectBody(object.name)
      executeSceneTool('showEducationalOverlay', { id: object.id, objectId: object.id, targetId: object.id })
      close()
      return
    }
    if (action.id === 'guided-tour') {
      selectBody(object.name)
      useSolarStore.getState().startSolarTour()
      close()
      return
    }
    if (action.id === 'surface-view') {
      const location = observerLocationForObject(object)
      if (location) {
        selectBody(object.name)
        useSolarStore.getState().openObserverMode(location.id, { viewMode: 'surface', defaultTime: location.defaultTime })
      }
      close()
      return
    }
    if (action.tool) executeSceneTool(action.tool, { id: object.id, objectId: object.id, targetId: object.id })
    close()
  }

  return (
    <aside ref={ref} data-ui-surface data-context-menu-density="compact" className="fixed z-50 flex w-[204px] max-w-[calc(100vw-1rem)] origin-top-left animate-[context-in_.16s_cubic-bezier(.2,.85,.2,1)] flex-col overflow-hidden border border-cyan-300/28 bg-[#020812]/97 text-cyan-50 shadow-[0_14px_44px_rgba(0,0,0,.66),0_0_20px_rgba(79,216,255,.065)] backdrop-blur-xl" style={{ left: position.left, top: position.top, maxHeight: Math.max(0, window.innerHeight - VIEWPORT_PADDING * 2) }}>
      <header className="shrink-0 border-b border-cyan-300/13 bg-cyan-300/[0.035] px-2 py-1.5">
        <p className="text-[6px] uppercase tracking-[0.22em] text-cyan-300/58">{observerContext ? 'Sky Object Context' : stellarObservatoryContext ? 'Stellar Observatory Context' : 'Context Command'}</p>
        <div className="mt-1 flex items-center gap-1.5"><span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center border border-cyan-300/18 bg-cyan-300/[0.04]"><Sparkles size={9} className="text-cyan-300/78" /></span><div className="min-w-0"><h2 className="truncate text-[10px] font-medium leading-3 tracking-[0.06em] text-white">{object.name}</h2><p className="truncate text-[6px] uppercase leading-3 tracking-[0.1em] text-cyan-100/42">{object.type}</p></div></div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto py-px [scrollbar-color:rgba(79,216,255,.26)_transparent]">
        {actions.map((action) => {
          const Icon = icons[action.id] ?? Aperture
          return <button key={action.id} type="button" title={action.label} onClick={() => run(action)} className="group flex min-h-6 w-full items-center gap-1.5 border-l-2 border-transparent px-2 py-0.5 text-left text-[8px] leading-3 tracking-[0.015em] text-cyan-50/72 transition-[color,background-color,border-color] duration-150 hover:border-cyan-300/85 hover:bg-cyan-300/[0.07] hover:text-white focus-visible:border-cyan-200 focus-visible:bg-cyan-300/[0.08] focus-visible:outline-none"><Icon size={10} strokeWidth={1.7} className="shrink-0 text-cyan-300/58 transition group-hover:text-cyan-200" /><span className="min-w-0 flex-1 truncate whitespace-nowrap">{action.label}</span>{action.multiStep && <span title="Requires two targets" className="shrink-0 text-[6px] uppercase tracking-[0.06em] text-cyan-300/38">2x</span>}</button>
        })}
      </div>
    </aside>
  )
}
