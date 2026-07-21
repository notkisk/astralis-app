import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, AudioWaveform, BookOpen, Bot, ChevronLeft, ChevronRight, CircleDot, GitBranch, GitCompareArrows, Gauge, LineChart, Minus, Orbit, PanelRightOpen, Pause, Play, Plus, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { explorerStars, majorMoons, planets, sunData } from '../data/solarSystem'
import { blackHoleData, deepSpaceBodies, getSceneObject } from '../data/sceneObjectCatalog'
import { missionObjects } from '../data/missions/missionObjects'
import { constellationById } from '../data/constellations'
import { deepSkyObjectById } from '../data/deepSkyObjects'
import { getInteriorConfig } from '../data/interiorConfigs'
import { featuredStars, spectralLegend } from '../data/stellarCatalog'
import { isSkyFromPlanetObject, observerLocationForObject } from '../data/observerLocations'
import { useSolarStore } from '../store/useSolarStore'
import { executeSceneTool } from '../systems/sceneTools/sceneToolRuntime'
import { measureObjects } from '../systems/sceneTools/measurementMath.js'
import { formatDistanceKm } from '../systems/units/distanceUnits.js'
import { stellarWorldsFor } from '../systems/stellarPlanetarySystem.js'
import { ConnectedAiChatPanel } from './ai/AiChatPanel'
import { DistanceUnitToggle } from './DistanceUnitToggle'

const generalQuestions = [
  'Why does this object look like this?',
  'What makes this object unique?',
  'Compare this with Earth',
  'Could humans survive here?',
  'What should I notice visually?',
  "Explain this simply",
]

const formatComparisonRatio = (value) => (value >= 100 ? Math.round(value).toLocaleString() : Number(value.toPrecision(3)).toString())

const encyclopedia = {
  Mercury: {
    intro: 'Mercury is a battered rocky world with extreme sunlight, deep shadows, and almost no air to soften the temperature swings.',
    physical: ['Diameter: 4,879 km', 'Density: 5.43 g/cm3', 'Escape velocity: 4.25 km/s'],
    orbit: ['Distance from Sun: 57.9 million km', 'Rotation period: 58.6 Earth days', 'Orbital speed: 47.4 km/s'],
    environment: ['Atmosphere: trace exosphere', 'Temperature range: -173 C to 427 C', 'Surface pressure: near vacuum', 'Magnetic field: weak global field', 'Rings: none'],
    composition: 'Iron-rich core, silicate mantle, and heavily cratered rocky crust.',
    structure: 'Large metallic core beneath a comparatively thin rocky shell.',
    missions: 'Mariner 10, MESSENGER, and BepiColombo.',
    future: 'BepiColombo will keep refining Mercury maps and magnetic-field data.',
    nearby: 'Venus inward/outward neighbor pair with the Sun dominating the sky.',
  },
  Venus: {
    intro: 'Venus is Earth-sized but wrapped in crushing golden clouds and a runaway greenhouse atmosphere.',
    physical: ['Diameter: 12,104 km', 'Density: 5.24 g/cm3', 'Escape velocity: 10.36 km/s'],
    orbit: ['Distance from Sun: 108.2 million km', 'Rotation period: 243 Earth days, retrograde', 'Orbital speed: 35 km/s'],
    environment: ['Atmosphere: CO2 and sulfuric-acid clouds', 'Temperature range: about 464 C', 'Surface pressure: 92 Earth atmospheres', 'Magnetic field: induced, not global', 'Rings: none'],
    composition: 'Rocky mantle and crust, likely with an iron core.',
    structure: 'Earth-like interior is possible, but hidden by the opaque atmosphere.',
    missions: 'Venera, Magellan, Venus Express, Akatsuki.',
    future: 'DAVINCI, VERITAS, and EnVision are planned to revisit Venus.',
    nearby: 'Mercury inward, Earth outward.',
  },
  Earth: {
    intro: 'Earth is the ocean world: blue water, active geology, protective atmosphere, and the only known biosphere.',
    physical: ['Diameter: 12,742 km', 'Density: 5.51 g/cm3', 'Escape velocity: 11.2 km/s'],
    orbit: ['Distance from Sun: 149.6 million km', 'Rotation period: 23h 56m', 'Orbital speed: 29.8 km/s'],
    environment: ['Atmosphere: nitrogen and oxygen', 'Temperature range: -89 C to 57 C', 'Surface pressure: 1 atmosphere', 'Magnetic field: strong global field', 'Rings: none'],
    composition: 'Rock, metal, water, atmosphere, and a thin living surface layer.',
    structure: 'Crust, mantle, liquid outer core, and solid inner core.',
    missions: 'Thousands of Earth-observing satellites and crewed orbital missions.',
    future: 'Climate, weather, ocean, and biosphere monitoring missions keep expanding.',
    nearby: 'The Moon, near-Earth asteroids, Venus, and Mars.',
  },
  Mars: {
    intro: 'Mars is a cold desert world with rusty dust, giant volcanoes, deep canyons, and evidence of ancient water.',
    physical: ['Diameter: 6,779 km', 'Density: 3.93 g/cm3', 'Escape velocity: 5.03 km/s'],
    orbit: ['Distance from Sun: 227.9 million km', 'Rotation period: 24h 37m', 'Orbital speed: 24.1 km/s'],
    environment: ['Atmosphere: thin CO2', 'Temperature range: -125 C to 20 C', 'Surface pressure: less than 1% of Earth', 'Magnetic field: crustal remnants', 'Moons: Phobos and Deimos'],
    composition: 'Iron-rich basaltic rock, dust, ice, and polar caps.',
    structure: 'Crust, mantle, and core with uncertain present-day activity.',
    missions: 'Viking, Pathfinder, Spirit, Opportunity, Curiosity, Perseverance, orbiters.',
    future: 'Sample-return planning and human exploration studies remain active.',
    nearby: 'Phobos, Deimos, and the asteroid belt beyond.',
  },
  Jupiter: {
    intro: 'Jupiter is a huge turbulent gas giant with powerful storms, striped clouds, and a magnetic field like a miniature solar system.',
    physical: ['Diameter: 139,820 km', 'Density: 1.33 g/cm3', 'Escape velocity: 59.5 km/s'],
    orbit: ['Distance from Sun: 778.5 million km', 'Rotation period: 9h 56m', 'Orbital speed: 13.1 km/s'],
    environment: ['Atmosphere: hydrogen and helium', 'Temperature: about -110 C at cloud tops', 'Surface pressure: no solid surface', 'Magnetic field: extremely strong', 'Rings: faint dust rings'],
    composition: 'Hydrogen, helium, metallic hydrogen, and a possible diffuse core.',
    structure: 'Layered atmosphere, metallic hydrogen interior, and deep compressed core region.',
    missions: 'Pioneer, Voyager, Galileo, Juno.',
    future: 'JUICE and Europa Clipper study the Jovian system.',
    nearby: 'Io, Europa, Ganymede, Callisto, and many smaller moons.',
  },
  Saturn: {
    intro: 'Saturn is a warm beige gas giant famous for a vast, delicate ring system made mostly of ice.',
    physical: ['Diameter: 116,460 km', 'Density: 0.69 g/cm3', 'Escape velocity: 35.5 km/s'],
    orbit: ['Distance from Sun: 1.43 billion km', 'Rotation period: about 10h 33m', 'Orbital speed: 9.7 km/s'],
    environment: ['Atmosphere: hydrogen and helium', 'Temperature: about -140 C at cloud tops', 'Surface pressure: no solid surface', 'Magnetic field: strong global field', 'Rings: bright icy rings'],
    composition: 'Hydrogen, helium, trace ices, rocky/metal core material, and icy rings.',
    structure: 'Gas envelope, metallic hydrogen layer, and a heavy-element core region.',
    missions: 'Pioneer 11, Voyager 1 and 2, Cassini-Huygens.',
    future: 'Dragonfly will explore Titan, Saturn’s largest moon.',
    nearby: 'Titan, Enceladus, Rhea, Iapetus, and ring moonlets.',
  },
  Uranus: {
    intro: 'Uranus is a tilted cyan ice giant whose seasons are extreme because it rolls around the Sun on its side.',
    physical: ['Diameter: 50,724 km', 'Density: 1.27 g/cm3', 'Escape velocity: 21.3 km/s'],
    orbit: ['Distance from Sun: 2.87 billion km', 'Rotation period: 17h 14m, retrograde', 'Orbital speed: 6.8 km/s'],
    environment: ['Atmosphere: hydrogen, helium, methane', 'Temperature: about -195 C', 'Surface pressure: no solid surface', 'Magnetic field: tilted and offset', 'Rings: dark narrow rings'],
    composition: 'Water, ammonia, methane ices with hydrogen-helium atmosphere.',
    structure: 'Ice-rich mantle around a rocky core, wrapped by gas.',
    missions: 'Voyager 2 is the only spacecraft flyby so far.',
    future: 'A Uranus orbiter is a high-priority future concept.',
    nearby: 'Miranda, Ariel, Umbriel, Titania, Oberon, and rings.',
  },
  Neptune: {
    intro: 'Neptune is a deep blue ice giant with fast winds, storms, methane haze, and a distant moon system.',
    physical: ['Diameter: 49,244 km', 'Density: 1.64 g/cm3', 'Escape velocity: 23.5 km/s'],
    orbit: ['Distance from Sun: 4.5 billion km', 'Rotation period: 16h 6m', 'Orbital speed: 5.4 km/s'],
    environment: ['Atmosphere: hydrogen, helium, methane', 'Temperature: about -200 C', 'Surface pressure: no solid surface', 'Magnetic field: tilted and offset', 'Rings: faint arcs and rings'],
    composition: 'Ices, rock, hydrogen, helium, and methane.',
    structure: 'Ice-rich interior with a small rocky core and dynamic atmosphere.',
    missions: 'Voyager 2 remains the only spacecraft flyby.',
    future: 'Future orbiter concepts target Neptune and Triton.',
    nearby: 'Triton, Nereid, faint rings, and Kuiper Belt objects.',
  },
}

function profileFor(body) {
  if (body.deepSpaceBody) {
    return {
      intro: body.summary,
      physical: [`Radius: ${body.radiusKm} km`, `Mass: ${body.mass}`, `Surface gravity: ${body.gravity}`],
      orbit: [`Parent environment: ${body.parentName}`, `Orbital period: ${body.orbitalPeriod}`, 'Orbit and inward drift are compressed educational visualizations.'],
      environment: [`Temperature: ${body.avgTemp}`, 'Strong tidal gradients', 'High-energy accretion radiation'],
      composition: 'Rock, metal, and thermally altered material modeled with an illustrative surface treatment.',
      structure: 'A dense rocky body under tidal stress; this showcase does not claim a measured internal profile.',
      missions: 'No direct mission has visited this fictional observatory object.',
      future: 'Used to explain orbital decay, heating, and hazards near a black hole.',
      nearby: `${blackHoleData.name}, its photon region, and the luminous accretion flow.`,
    }
  }
  if (body.type === 'spacecraft') {
    return {
      intro: body.summary,
      physical: [`Size reference: ${body.radiusKm} km`, `Mass: ${body.mass}`, 'Crew: uncrewed robotic or orbital vehicle'],
      orbit: [body.orbitalPeriod, 'Trajectory positions are reconstructed for educational visualization.', `Mission: ${body.mission}`],
      environment: [`Thermal state: ${body.avgTemp}`, 'Power, communications, and attitude depend on mission design.', 'Scene scale is intentionally enlarged for selection.'],
      composition: 'Engineered metals, composites, thermal blankets, instruments, antennas, and propulsion systems.',
      structure: 'The imported GLB preserves the spacecraft silhouette and major external hardware.',
      missions: body.mission,
      future: body.endDate ? 'This historical mission is visualized within its operational date range.' : 'The mission continues on its reconstructed outbound trajectory.',
      nearby: 'Nearby objects depend on the selected point in the universal timeline.',
    }
  }
  if (body.objectType === 'black-hole') {
    return {
      intro: body.summary,
      physical: ['Event-horizon size depends on mass', 'Mass: visualization model', 'Escape velocity at horizon: speed of light'],
      orbit: ['Accretion flow shown at illustrative scale', 'Camera distances are compressed for safe navigation.', 'The model is an educational showcase, not a measured target.'],
      environment: ['Accretion plasma can reach millions of kelvin', 'Extreme gravity bends light and time', 'Magnetic fields can launch relativistic jets'],
      composition: 'A black hole is described by mass, spin, and charge; visible matter remains outside the event horizon.',
      structure: 'Event horizon, photon region, accretion flow, and surrounding relativistic environment.',
      missions: 'Observed remotely by radio, X-ray, infrared, and gravitational-wave observatories.',
      future: 'Future telescope arrays will sharpen event-horizon and jet measurements.',
      nearby: 'Isolated deep-space observatory scene.',
    }
  }
  if (body.isStar) {
    return {
      intro: `${body.name} is a luminous stellar beacon in the local star explorer. Select it to inspect its scale, temperature, and stellar character.`,
      physical: [`Radius: ${body.radiusKm}`, `Mass: ${body.mass}`, `Surface gravity: ${body.gravity}`],
      orbit: [body.orbitalPeriod, 'Its apparent sky position changes very slowly on human timescales.', 'Stellar motion is driven by the galaxy, not this display.'],
      environment: [`Surface temperature: ${body.avgTemp}`, 'Atmosphere: hot plasma', 'Magnetic field: active stellar field', 'Moons: not part of this explorer view'],
      composition: 'Primarily hydrogen and helium plasma, with heavier elements forged by earlier generations of stars.',
      structure: 'A fusion-powered core, radiative and convective layers, then a luminous photosphere and outer atmosphere.',
      missions: 'Observed by ground telescopes, space observatories, and stellar spectroscopy programs.',
      future: 'Future surveys will refine its companions, motion, chemistry, and planet-hosting potential.',
      nearby: 'Displayed as part of a curated nearby-bright-star visualizer.',
    }
  }
  if (body.parentName) {
    return {
      intro: `${body.name} is a major satellite of ${body.parentName}. It is rendered only while its parent system is in focus so the wide solar-system view remains readable.`,
      physical: [`Diameter: approximately ${Number(String(body.radiusKm).replace(/,/g, '')) * 2 || body.radiusKm} km`, `Mass: ${body.mass}`, `Surface gravity: ${body.gravity}`],
      orbit: [`Parent: ${body.parentName}`, `Orbital period: ${body.orbitalPeriod}`, 'Its local orbit is visually enlarged for educational readability.'],
      environment: [`Average temperature: ${body.avgTemp}`, 'Atmosphere: varies by moon', 'Surface pressure: generally extremely low', 'Rings: none'],
      composition: 'A mix of rock, ice, and other materials shaped by its parent planets gravity and radiation environment.',
      structure: 'A differentiated interior is plausible for larger moons; the exact layering depends on its composition and history.',
      missions: `Telescopic observations and planetary missions studying the ${body.parentName} system.`,
      future: `Future missions may target the ${body.parentName} system for closer flybys, landers, or ocean studies.`,
      nearby: `${body.parentName} and its local moon system.`,
    }
  }
  return encyclopedia[body.name] ?? {
    intro: `${body.name} is the central energy source of this system view.`,
    physical: ['Diameter: 1.39 million km', 'Density: 1.41 g/cm3', 'Escape velocity: 617.5 km/s'],
    orbit: ['Galactic orbit: about 230 million years', 'Rotation: roughly 25 days at equator', 'Solar wind: fills the heliosphere'],
    environment: ['Atmosphere: photosphere, chromosphere, corona', 'Temperature range: 5,500 C surface to millions C corona', 'Magnetic field: active and cyclic', 'Moons: none'],
    composition: 'Mostly hydrogen and helium plasma.',
    structure: 'Core, radiative zone, convective zone, photosphere, chromosphere, corona.',
    missions: 'SOHO, SDO, Parker Solar Probe, Solar Orbiter.',
    future: 'Solar probes will keep measuring the corona and solar wind.',
    nearby: 'Mercury, solar wind, and the inner heliosphere.',
  }
}

function InfoLine({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/8 py-2.5">
      <span className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/42">{label}</span>
      <span className="text-right text-[12px] font-medium leading-5 text-cyan-50">{value}</span>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section className="border-t border-cyan-200/12 pt-3">
      <h3 className="mb-1.5 text-[9px] font-medium uppercase tracking-[0.22em] text-cyan-300/70">{title}</h3>
      <div className="text-[12px] leading-5 text-white/68">{children}</div>
    </section>
  )
}

function QuestionButton({ question, onAsk, disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onAsk(question)}
      className="group flex w-full items-center justify-between border border-cyan-300/16 bg-white/[0.025] px-2.5 py-1.5 text-left text-[10px] leading-4 text-cyan-50/78 transition duration-300 hover:border-cyan-300/45 hover:bg-cyan-300/8 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span>{question}</span>
      <ArrowUpRight size={12} className="shrink-0 text-cyan-300/50 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cyan-100" />
    </button>
  )
}

function SkyFromHereButton({ object, compact = false }) {
  const openObserverMode = useSolarStore((state) => state.openObserverMode)
  const location = useMemo(() => observerLocationForObject(object), [object])
  if (!isSkyFromPlanetObject(object) || !location) return null
  const enter = () => openObserverMode(location.id, { viewMode: 'surface', defaultTime: location.defaultTime })
  return <div data-sky-from-here-entry={location.id} className={`border border-cyan-200/28 bg-gradient-to-r from-cyan-300/[0.08] to-indigo-300/[0.04] ${compact ? 'p-2' : 'p-2.5'}`}>
    {!compact && <div className="mb-2"><p className="text-[8px] uppercase tracking-[0.25em] text-cyan-300/72">Perspective Shift</p><p className="mt-1 text-[11px] leading-4 text-cyan-50/68">Stand on this world and explore its local sky from the surface.</p></div>}
    <button type="button" onClick={enter} className="flex w-full items-center justify-center gap-2 border border-cyan-200/55 bg-cyan-300/12 px-3 py-2 text-[9px] uppercase tracking-[0.13em] text-cyan-50 transition hover:bg-cyan-300/22"><Sparkles size={12} /> View Sky From Surface</button>
  </div>
}

function StructureExplorerPanel({ body, config }) {
  const selectedLayerId = useSolarStore((state) => state.structureSelectedLayer)
  const hoveredLayerId = useSolarStore((state) => state.structureHoveredLayer)
  const labelsVisible = useSolarStore((state) => state.structureLabelsVisible)
  const autoRotate = useSolarStore((state) => state.structureAutoRotate)
  const isolation = useSolarStore((state) => state.structureIsolation)
  const setSelectedLayer = useSolarStore((state) => state.setStructureSelectedLayer)
  const closeStructureMode = useSolarStore((state) => state.closeStructureMode)
  const toggleStructureLabels = useSolarStore((state) => state.toggleStructureLabels)
  const toggleStructureAutoRotate = useSolarStore((state) => state.toggleStructureAutoRotate)
  const toggleStructureIsolation = useSolarStore((state) => state.toggleStructureIsolation)
  const resetStructureView = useSolarStore((state) => state.resetStructureView)
  const activeLayer = config.layers.find((layer) => layer.id === selectedLayerId) ?? config.layers.find((layer) => layer.id === hoveredLayerId) ?? config.layers[0]
  const confidenceLabel = activeLayer.confidence === 'high' ? 'High confidence' : activeLayer.confidence === 'model-dependent' ? 'Model-dependent' : 'Inferred'
  const confidenceClass = activeLayer.confidence === 'high' ? 'border-emerald-200/35 text-emerald-100/75' : activeLayer.confidence === 'model-dependent' ? 'border-amber-200/35 text-amber-100/75' : 'border-sky-200/28 text-sky-100/65'

  return (
    <div className="space-y-4" data-structure-panel={body.name} data-structure-layer-count={config.layers.length}>
      <div className="border bg-black/32 p-4 shadow-[0_0_30px_rgba(79,216,255,.06)]" style={{ borderColor: `${activeLayer.cutColor}88` }}>
        <p className="text-[10px] uppercase tracking-[0.28em] text-cyan-300/80">{body.name} Internal Structure</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-lg text-cyan-50">{activeLayer.name}</p>
          <span className={`shrink-0 border px-2 py-1 text-[8px] uppercase tracking-[0.15em] ${confidenceClass}`}>{confidenceLabel}</span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-cyan-50/72">{activeLayer.summary}</p>
        <div className="mt-4 h-1.5 overflow-hidden bg-white/8" aria-label={`${activeLayer.name} radial position`}>
          <span className="block h-full" style={{ marginLeft: `${activeLayer.innerRadius * 100}%`, width: `${Math.max(3, (activeLayer.outerRadius - activeLayer.innerRadius) * 100)}%`, backgroundColor: activeLayer.cutColor }} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div><p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/60">Range</p><p>{activeLayer.approximateThickness}</p></div>
        <div><p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/60">Temperature</p><p>{activeLayer.approximateTemperature}</p></div>
        <div><p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/60">State</p><p>{activeLayer.state}</p></div>
        <div><p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/60">Transfer</p><p>{activeLayer.energyTransfer}</p></div>
      </div>
      <div className="border-y border-cyan-300/12 py-3">
        <p className="text-[9px] uppercase tracking-[0.2em] text-cyan-300/58">Composition</p>
        <p className="mt-1 text-sm leading-relaxed text-cyan-50/72">{activeLayer.composition}</p>
        <p className="mt-2 text-sm leading-relaxed text-cyan-50/62">{activeLayer.description}</p>
        {activeLayer.visualNote && <p className="mt-2 text-[10px] uppercase tracking-[0.12em] text-amber-100/62">Display note: {activeLayer.visualNote}</p>}
      </div>
      <p className="border-l border-amber-200/45 pl-3 text-xs leading-relaxed text-amber-100/72">{activeLayer.uncertaintyNote ?? config.scientificDisclaimer}</p>
      <div className="space-y-2">
        {config.layers.map((layer) => (
          <button
            key={layer.id}
            type="button"
            onClick={() => setSelectedLayer(layer.id)}
            data-structure-layer-button={layer.id}
            aria-pressed={selectedLayerId === layer.id}
            className={`flex w-full items-center justify-between border px-3 py-2 text-left text-sm transition ${selectedLayerId === layer.id ? 'bg-white/[0.08] text-white' : 'border-cyan-300/18 bg-white/[0.02] text-cyan-50/72 hover:border-cyan-300/45'}`}
            style={selectedLayerId === layer.id ? { borderColor: layer.cutColor, boxShadow: `inset 3px 0 0 ${layer.cutColor}` } : undefined}
          >
            <span>
              <span className="block">{layer.name}</span>
              <span className="mt-1 block h-1 w-28 overflow-hidden bg-cyan-950/80"><span className="block h-full" style={{ width: `${Math.max(7, Math.round((layer.outerRadius - layer.innerRadius) * 100))}%`, backgroundColor: layer.cutColor }} /></span>
            </span>
            <span className="text-[10px] text-cyan-100/55">{Math.round((layer.outerRadius - layer.innerRadius) * 100)}%</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 text-[10px] uppercase tracking-[0.14em]">
        <button type="button" onClick={resetStructureView} className="border border-cyan-300/25 px-2 py-2 text-cyan-100/80 transition hover:bg-cyan-300/10">Reset View</button>
        <button type="button" onClick={toggleStructureLabels} aria-pressed={labelsVisible} className="border border-cyan-300/25 px-2 py-2 text-cyan-100/80 transition hover:bg-cyan-300/10">Labels {labelsVisible ? 'On' : 'Off'}</button>
        <button type="button" onClick={toggleStructureAutoRotate} className="border border-cyan-300/25 px-2 py-2 text-cyan-100/80 transition hover:bg-cyan-300/10">Auto Rotate {autoRotate ? 'On' : 'Off'}</button>
        <button type="button" onClick={toggleStructureIsolation} className={`border px-2 py-2 transition ${isolation ? 'border-amber-200/65 bg-amber-200/12 text-amber-100' : 'border-cyan-300/25 text-cyan-100/80 hover:bg-cyan-300/10'}`}>Isolate {isolation ? 'On' : 'Off'}</button>
        <button type="button" onClick={closeStructureMode} className="col-span-2 border border-amber-200/35 px-2 py-2.5 text-amber-100/85 transition hover:bg-amber-200/10">Close Cutaway</button>
      </div>
    </div>
  )
}

export function TopHud() {
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const pendingExplorerMode = useSolarStore((state) => state.pendingExplorerMode)
  const starView = useSolarStore((state) => state.starView)
  const setExplorerMode = useSolarStore((state) => state.setExplorerMode)
  const setChatOpen = useSolarStore((state) => state.setChatOpen)
  const audioEnabled = useSolarStore((state) => state.audioEnabled)
  const audioVolume = useSolarStore((state) => state.audioVolume)
  const setAudioEnabled = useSolarStore((state) => state.setAudioEnabled)
  const setAudioVolume = useSolarStore((state) => state.setAudioVolume)
  const [audioOpen, setAudioOpen] = useState(false)
  const activeMode = pendingExplorerMode ?? explorerMode

  return (
    <header className="pointer-events-none absolute left-0 top-0 z-50 w-full px-4 pt-4 sm:px-6" data-ui-surface>
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto border-l border-cyan-300/40 bg-black/10 px-4 py-2 backdrop-blur-sm">
          <p className="text-[10px] uppercase tracking-[0.42em] text-cyan-300/80">Navigation Core</p>
          <h1 className="mt-1 text-2xl font-medium tracking-[0.08em] text-white sm:text-3xl">{explorerMode === 'stars' ? starView === 'observatory' ? 'Stellar Observatory' : 'Star Explorer' : explorerMode === 'deep-space' ? 'Black Hole Observatory' : 'Solar System'}</h1>
        </div>
        <div className="pointer-events-auto hud-panel flex rounded-md p-0.5">
          <button
            type="button"
            onClick={() => setExplorerMode('solar')}
            className={`px-2 py-1 text-[8px] uppercase tracking-[0.16em] transition ${activeMode === 'solar' ? 'bg-cyan-300/18 text-white' : 'text-cyan-100/60 hover:text-cyan-50'}`}
          >
            Solar System
          </button>
          <button
            type="button"
            onClick={() => setExplorerMode('stars')}
            className={`px-2 py-1 text-[8px] uppercase tracking-[0.16em] transition ${activeMode === 'stars' ? 'bg-cyan-300/18 text-white' : 'text-cyan-100/60 hover:text-cyan-50'}`}
          >
            Star Explorer
          </button>
          <button type="button" onClick={() => setChatOpen(true)} className="flex items-center gap-1 border-l border-cyan-300/14 px-2 py-1 text-[8px] uppercase tracking-[0.14em] text-cyan-100/65 transition hover:bg-cyan-300/10 hover:text-white" aria-label="Open mission AI assistant"><Bot size={11} />AI</button>
          <div className="relative border-l border-cyan-300/14">
            <button type="button" onClick={() => setAudioOpen((value) => !value)} className="flex h-full items-center px-2 text-cyan-100/60 transition hover:bg-cyan-300/10 hover:text-white" aria-label="Sound controls">{audioEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}</button>
            {audioOpen && <div className="absolute right-0 top-[calc(100%+.45rem)] w-56 border border-cyan-300/24 bg-[#030912]/96 p-3 shadow-[0_18px_54px_rgba(0,0,0,.58)] backdrop-blur-xl">
              <div className="flex items-center justify-between gap-3 text-[9px] uppercase tracking-[0.17em] text-cyan-100/62"><span>Ambient audio</span><button type="button" onClick={() => setAudioEnabled(!audioEnabled)} className={`border px-2 py-1 ${audioEnabled ? 'border-cyan-200/55 bg-cyan-300/12 text-white' : 'border-white/12 text-cyan-100/45'}`}>{audioEnabled ? 'On' : 'Off'}</button></div>
              <label className="mt-3 block text-[8px] uppercase tracking-[0.16em] text-cyan-100/45"><span className="mb-2 flex justify-between"><span>Volume</span><span>{Math.round(audioVolume * 100)}%</span></span><input type="range" min="0" max="1" step="0.01" value={audioVolume} onChange={(event) => setAudioVolume(Number(event.target.value))} className="range-cyan h-2 w-full" /></label>
            </div>}
          </div>
        </div>
      </div>
    </header>
  )
}

export function StellarObservatoryContextLauncher() {
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const starView = useSolarStore((state) => state.starView)
  const selectedStarId = useSolarStore((state) => state.selectedStarId)
  const selectedName = useSolarStore((state) => state.selectedName)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const [performance, setPerformance] = useState({ fps: '—', p95: '—', calls: '—' })
  const star = useMemo(() => featuredStars.find((candidate) => candidate.id === selectedStarId || candidate.name === selectedName), [selectedName, selectedStarId])
  const visible = explorerMode === 'stars' && starView === 'observatory' && Boolean(star)

  useEffect(() => {
    if (!visible) return undefined
    const publish = () => {
      const canvas = document.querySelector('canvas')
      if (!canvas) return
      setPerformance({
        fps: canvas.dataset.renderFps ?? '—',
        p95: canvas.dataset.renderFrameP95Ms ?? '—',
        calls: canvas.dataset.perfDrawCalls ?? '—',
      })
    }
    publish()
    const timer = window.setInterval(publish, 1000)
    return () => window.clearInterval(timer)
  }, [visible])

  if (!visible) return null
  const open = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    openContextMenu({ x: bounds.left, y: bounds.bottom + 8, objectId: star.id, objectType: 'star', context: 'stellar-observatory' })
  }
  return <aside data-ui-surface data-stellar-observatory-context className="pointer-events-auto absolute left-4 top-28 z-30 hidden w-[220px] border border-cyan-300/22 bg-[#02070d]/92 p-3 text-cyan-50 shadow-[0_20px_60px_rgba(0,0,0,.4)] backdrop-blur-xl lg:block">
    <div className="flex items-center justify-between gap-3"><div><p className="text-[8px] uppercase tracking-[0.26em] text-cyan-300/65">Observatory Context</p><p className="mt-1 truncate text-[11px] text-white/85">{star.name}</p></div><Gauge size={15} className="text-cyan-300/70" /></div>
    <div className="mt-3 grid grid-cols-3 gap-px bg-cyan-300/12 text-center"><div className="bg-[#02070d] px-1 py-2"><p className="text-[11px] text-emerald-200">{performance.fps}</p><p className="mt-0.5 text-[7px] uppercase tracking-[0.14em] text-cyan-100/42">FPS</p></div><div className="bg-[#02070d] px-1 py-2"><p className="text-[11px] text-cyan-100">{performance.p95}</p><p className="mt-0.5 text-[7px] uppercase tracking-[0.14em] text-cyan-100/42">P95 ms</p></div><div className="bg-[#02070d] px-1 py-2"><p className="text-[11px] text-cyan-100">{performance.calls}</p><p className="mt-0.5 text-[7px] uppercase tracking-[0.14em] text-cyan-100/42">Calls</p></div></div>
    <button type="button" onClick={open} className="mt-3 flex w-full items-center justify-center gap-2 border border-cyan-300/35 bg-cyan-300/[0.08] px-3 py-2 text-[9px] uppercase tracking-[0.16em] text-cyan-50 transition hover:bg-cyan-300/16"><Sparkles size={12} /> Open Star Controls</button>
    <p className="mt-2 text-[8px] leading-3 text-cyan-100/38">Right-click the star to open this menu at the pointer.</p>
  </aside>
}

export function TimeControls() {
  const isPlaying = useSolarStore((state) => state.isPlaying)
  const timeScale = useSolarStore((state) => state.timeScale)
  const cameraMode = useSolarStore((state) => state.cameraMode)
  const scaleMode = useSolarStore((state) => state.scaleMode)
  const selectedName = useSolarStore((state) => state.selectedName)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const timelineDisplayMode = useSolarStore((state) => state.timelineDisplayMode)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const cosmicZoomEnabled = useSolarStore((state) => state.cosmicZoomEnabled)
  const flySpeed = useSolarStore((state) => state.flySpeed)
  const labelMode = useSolarStore((state) => state.labelMode)
  const cameraTelemetry = useSolarStore((state) => state.cameraTelemetry)
  const togglePlay = useSolarStore((state) => state.togglePlay)
  const setTimeScale = useSolarStore((state) => state.setTimeScale)
  const setCameraMode = useSolarStore((state) => state.setCameraMode)
  const setScaleMode = useSolarStore((state) => state.setScaleMode)
  const startSolarTour = useSolarStore((state) => state.startSolarTour)
  const cycleLabelMode = useSolarStore((state) => state.cycleLabelMode)
  const toggleNavigationGrid = useSolarStore((state) => state.toggleNavigationGrid)
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const selectBody = useSolarStore((state) => state.selectBody)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return
      if (event.key === 'Escape') clearSelection()
      if (event.code === 'Space' && !structureModeOpen) { event.preventDefault(); togglePlay() }
      if (event.key.toLowerCase() === 'r') clearSelection()
      if (event.key.toLowerCase() === 'f' && selectedName) selectBody(selectedName)
      if (event.key.toLowerCase() === 'l') cycleLabelMode()
      if (!cosmicZoomEnabled && explorerMode === 'solar' && event.key.toLowerCase() === 'g') toggleNavigationGrid()
      if (explorerMode === 'solar' && event.key.toLowerCase() === 't') startSolarTour()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [clearSelection, cosmicZoomEnabled, cycleLabelMode, explorerMode, selectedName, selectBody, startSolarTour, structureModeOpen, toggleNavigationGrid, togglePlay])
  const setFlySpeed = useSolarStore((state) => state.setFlySpeed)
  const controlsBottom = explorerMode === 'solar'
    ? timelineDisplayMode === 'full' ? 'bottom-[76px]' : 'bottom-[54px]'
    : 'bottom-4'

  return (
    <div
      data-ui-surface
      data-time-controls
      className={`pointer-events-auto absolute z-20 -translate-x-1/2 transition-[bottom] duration-500 ease-[cubic-bezier(.2,.85,.2,1)] max-md:hidden ${controlsBottom}`}
      style={{
        left: 'calc((100vw - var(--viewport-right)) / 2)',
        width: 'min(500px, calc(100vw - var(--viewport-right) - 2rem))',
      }}
    >
      <div className="hud-panel rounded-md px-2.5 py-1.5">
        <div className="grid gap-1.5 md:grid-cols-[auto_1fr_auto_1fr] md:items-center">
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-7 w-7 items-center justify-center rounded border border-cyan-300/35 bg-cyan-300/10 text-cyan-100 transition hover:bg-cyan-300/20"
            aria-label={isPlaying ? 'Pause orbital motion' : 'Play orbital motion'}
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          </button>
          <label className="min-w-0">
            <div className="mb-0.5 flex items-center justify-between gap-2 text-[8px] uppercase tracking-[0.18em] text-cyan-200/75">
              <span>Orbital motion</span>
              <span>{timeScale.toFixed(1)}x</span>
            </div>
            <input className="range-cyan h-1.5 w-full" type="range" min="0.2" max="4" step="0.1" value={timeScale} onChange={(event) => setTimeScale(Number(event.target.value))} />
          </label>
          <button
            type="button"
            onClick={() => setCameraMode(cameraMode === 'fly' ? 'orbit' : 'fly')}
            className={`flex h-7 items-center justify-center gap-1 rounded border px-1.5 text-[8px] uppercase tracking-[0.13em] transition ${
              cameraMode === 'fly' ? 'border-cyan-200 bg-cyan-300/20 text-white' : 'border-cyan-300/35 bg-white/5 text-cyan-100/75 hover:bg-cyan-300/10'
            }`}
          >
            <Gauge size={11} />
            {cameraMode === 'fly' ? 'Fly Mode' : 'Orbit Mode'}
          </button>
          <label className="min-w-0">
            <div className="mb-0.5 flex items-center justify-between gap-2 text-[8px] uppercase tracking-[0.18em] text-cyan-200/75">
              <span>Thrust</span>
              <span>{flySpeed.toFixed(1)}x</span>
            </div>
            <input className="range-cyan h-1.5 w-full" type="range" min="0.4" max="4" step="0.1" value={flySpeed} onChange={(event) => setFlySpeed(Number(event.target.value))} />
          </label>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 border-t border-cyan-300/10 pt-1 text-[7px] uppercase tracking-[0.12em] text-cyan-100/60">
          <div className="flex min-w-0 items-center gap-3"><span>{selectedName ? 'Target Lock' : 'Target'} <strong className="ml-1 font-medium text-cyan-50">{selectedName ?? 'Solar System'}</strong></span><span className="hidden truncate text-cyan-100/44 2xl:inline">Distance from {cameraTelemetry.reference}: <strong className="font-mono font-medium text-cyan-100/78">{cameraTelemetry.label}</strong></span></div>
          <div className="flex items-center gap-1.5">
            {explorerMode !== 'deep-space' && <DistanceUnitToggle />}
            <button type="button" onClick={cycleLabelMode} className="border border-cyan-300/25 px-1.5 py-1 text-[7px] text-cyan-100/85 transition hover:bg-cyan-300/10">Labels {labelMode}</button>
            <button type="button" onClick={clearSelection} className="flex items-center gap-1 border border-cyan-300/25 px-1.5 py-1 text-[7px] text-cyan-100/85 transition hover:bg-cyan-300/10" aria-label="Reset camera view"><RotateCcw size={10} />Reset View</button>
            {explorerMode === 'solar' && <button type="button" onClick={startSolarTour} className="border border-amber-200/30 px-1.5 py-1 text-[7px] text-amber-100/85 transition hover:bg-amber-100/10">{selectedName ? 'Guided Tour' : 'Start Tour'}</button>}
            {explorerMode === 'solar' && <div className="flex border border-cyan-300/20">
              <button type="button" onClick={() => setScaleMode('educational')} className={`px-1.5 py-1 transition ${scaleMode === 'educational' ? 'bg-cyan-300/16 text-white' : 'text-cyan-100/48 hover:text-cyan-50'}`}>Educational</button>
              <button type="button" onClick={() => setScaleMode('relative')} className={`border-l border-cyan-300/20 px-1.5 py-1 transition ${scaleMode === 'relative' ? 'bg-cyan-300/16 text-white' : 'text-cyan-100/48 hover:text-cyan-50'}`}>Relative</button>
            </div>}
          </div>
        </div>
      </div>
    </div>
  )
}

function SpectrumStrip({ star }) {
  const peak = Math.max(16, Math.min(85, 100 - ((star.temperatureKelvin - 2500) / 26000) * 86))
  const [inspection, setInspection] = useState(null)
  const inspectSpectrum = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / Math.max(bounds.width, 1)))
    const wavelength = Math.round(400 + ratio * 300)
    const band = wavelength < 450 ? 'Violet' : wavelength < 485 ? 'Blue' : wavelength < 500 ? 'Cyan' : wavelength < 565 ? 'Green' : wavelength < 590 ? 'Yellow' : wavelength < 625 ? 'Orange' : 'Red'
    const peakNm = 2898000 / star.temperatureKelvin
    const relativeIntensity = Math.max(0.04, Math.exp(-Math.pow((wavelength - Math.max(400, Math.min(700, peakNm))) / 145, 2)))
    setInspection({ ratio, wavelength, band, relativeIntensity, clientX: event.clientX, graphTop: bounds.top })
  }
  return (
    <div className="space-y-2">
      <div className="relative cursor-crosshair touch-none" onPointerMove={inspectSpectrum} onPointerLeave={() => setInspection(null)}>
      <div className="relative h-5 overflow-hidden border border-white/10 bg-[linear-gradient(90deg,#6435ad,#3c6fff,#61c8ff,#65d69c,#f1f2ce,#ffc55d,#ef633f)] shadow-[inset_0_0_9px_rgba(0,0,0,.48)]">
        {[22, 39, 64, 81].map((left) => <span key={left} className="absolute top-0 h-full w-px bg-slate-950/85" style={{ left: `${left}%` }} />)}
        <span className="absolute -top-1 h-7 w-px bg-white shadow-[0_0_10px_white]" style={{ left: `${peak}%` }} />
        {inspection && <span className="absolute -top-1 h-7 w-px bg-cyan-50 shadow-[0_0_8px_rgba(184,244,255,.9)]" style={{ left: `${inspection.ratio * 100}%` }} />}
      </div>
      {inspection && typeof document !== 'undefined' && createPortal(<div role="status" className="pointer-events-none fixed z-[100] min-w-[118px] -translate-x-1/2 -translate-y-full border border-cyan-200/35 bg-[#020912]/98 px-2.5 py-2 text-[9px] shadow-[0_10px_30px_rgba(0,0,0,.62),0_0_18px_rgba(69,218,255,.12)] backdrop-blur-xl" style={{ left: Math.max(68, Math.min(window.innerWidth - 68, inspection.clientX)), top: Math.max(68, inspection.graphTop - 7) }}><p className="uppercase tracking-[0.15em] text-cyan-300/65">{inspection.band} band</p><div className="mt-1 flex justify-between gap-3 text-cyan-50"><span>{inspection.wavelength} nm</span><span>{Math.round(inspection.relativeIntensity * 100)}% rel.</span></div></div>, document.body)}
      </div>
      <div className="flex justify-between text-[10px] uppercase tracking-[0.18em] text-cyan-100/55"><span>400 nm</span><span>Peak ~{Math.round(2898000 / star.temperatureKelvin)} nm</span><span>700 nm</span></div>
      <p className="text-[9px] leading-4 text-cyan-100/42">Hover or drag across the spectrum to inspect wavelength and approximate relative output.</p>
    </div>
  )
}

function LightCurvePlot({ star }) {
  const [hoveredSample, setHoveredSample] = useState(null)
  const samples = useMemo(() => {
    const phase = (star.temperatureKelvin % 1700) / 1700 * Math.PI
    return Array.from({ length: 48 }, (_, index) => {
      const x = index / 47 * 100
      const activity = Math.max(0.12, Math.min(0.9, star.surfaceActivity ?? 0.4))
      const baseline = Math.sin(index * 0.48 + phase) * (2.5 + activity * 3.2)
      const detail = Math.sin(index * 1.37 + phase * 0.4) * activity * 1.7
      const variation = baseline + detail
      return { index, x, y: 20 + variation, flux: 1 - variation / 1000 }
    })
  }, [star.surfaceActivity, star.temperatureKelvin])
  const points = samples.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  const inspectCurve = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / Math.max(bounds.width, 1)))
    setHoveredSample(samples[Math.round(ratio * (samples.length - 1))])
  }
  return <div className="border border-cyan-300/14 bg-cyan-300/[0.025] p-3">
    <div className="relative cursor-crosshair touch-none" onPointerMove={inspectCurve} onPointerLeave={() => setHoveredSample(null)}>
    <svg viewBox="0 0 100 40" className="h-24 w-full overflow-visible" role="img" aria-label={`Interactive illustrative brightness curve for ${star.name}`}>
      {[10, 20, 30].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="rgba(110,220,245,.12)" strokeWidth=".35" />)}
      <polyline points={points} fill="none" stroke="#79eaff" strokeWidth="1.15" vectorEffect="non-scaling-stroke" className="drop-shadow-[0_0_4px_rgba(91,225,255,.65)]" />
      {hoveredSample && <><line x1={hoveredSample.x} x2={hoveredSample.x} y1="4" y2="36" stroke="rgba(176,242,255,.48)" strokeWidth=".45" strokeDasharray="1.4 1.4" /><circle cx={hoveredSample.x} cy={hoveredSample.y} r="1.7" fill="#d9faff" stroke="#32d9ff" strokeWidth=".65" className="drop-shadow-[0_0_4px_rgba(91,225,255,.9)]" /></>}
    </svg>
    {hoveredSample && <div className="pointer-events-none absolute top-1 z-10 min-w-[104px] -translate-x-1/2 border border-cyan-200/28 bg-[#020912]/96 px-2.5 py-2 text-[9px] shadow-[0_8px_24px_rgba(0,0,0,.4),0_0_16px_rgba(68,216,255,.08)] backdrop-blur-md" style={{ left: `${Math.max(18, Math.min(82, hoveredSample.x))}%` }}><p className="uppercase tracking-[0.16em] text-cyan-300/68">Phase {Math.round(hoveredSample.x)}%</p><p className="mt-1 font-medium tracking-[0.08em] text-cyan-50">{hoveredSample.flux.toFixed(4)} flux</p></div>}
    </div>
    <div className="mt-1 flex justify-between text-[9px] uppercase tracking-[0.16em] text-cyan-100/45"><span>Earlier</span><span>Relative brightness</span><span>Now</span></div>
  </div>
}

const STAR_OBSERVATORY_TABS = [
  { id: 'Overview', label: 'Overview', Icon: CircleDot },
  { id: 'System', label: 'System', Icon: Orbit },
  { id: 'Spectrum', label: 'Spectrum', Icon: AudioWaveform },
  { id: 'Light Curve', label: 'Light Curve', Icon: LineChart },
  { id: 'Lifecycle', label: 'Lifecycle', Icon: GitBranch },
  { id: 'Compare', label: 'Compare', Icon: GitCompareArrows },
  { id: 'Encyclopedia', label: 'Encyclopedia', Icon: BookOpen },
  { id: 'Ask AI', label: 'Ask AI', Icon: Bot },
]

const STELLAR_TOUR_STEPS = [
  { id: 'identity', tab: 'Overview', title: 'Build an observational identity', description: 'Read the star as astronomers do: distance tells us how faint it appears, while temperature, radius, luminosity, and mass explain what it is.', prompt: 'Look for the relationship between temperature, color, and luminosity.' },
  { id: 'system', tab: 'System', title: 'Survey the local system', description: 'The observatory now reveals the navigable orbital model. Compare the star’s scale with the much wider, deliberately compressed paths of any known worlds.', prompt: 'Switch the orbital model on and identify whether this target has curated worlds.' },
  { id: 'spectrum', tab: 'Spectrum', title: 'Turn color into physics', description: 'Use the spectral plot to connect a star’s visible color with surface temperature. The peak is an educational blackbody estimate, not a calibrated spectrum.', prompt: 'Hover across the strip and locate the temperature marker.' },
  { id: 'variability', tab: 'Light Curve', title: 'Read the changing signal', description: 'Brightness is rarely perfectly constant. The interactive curve translates subtle variation into possible rotation, starspots, pulsation, or transit clues.', prompt: 'Move across the curve and compare the relative-brightness readout at a peak and a dip.' },
  { id: 'lifecycle', tab: 'Lifecycle', title: 'Place it on a stellar timeline', description: 'Stars evolve according to mass. Follow the stages to see which transitions are likely for this star and why its future is not the same as the Sun’s.', prompt: 'Select the current stage, then contrast it with the likely final remnant.' },
  { id: 'comparison', tab: 'Compare', title: 'Test scale with a control star', description: 'Finish by placing this target beside a comparison star on one physical-radius scale. This separates a dramatic apparent glow from real stellar size.', prompt: 'Choose a contrasting star, then explain which physical quantity the view is actually comparing.' },
]

const lifecycleDescriptions = {
  'Stellar nebula': 'Cold gas and dust begin collapsing under gravity, seeding a new stellar system.',
  Protostar: 'A contracting stellar embryo heats up before sustained hydrogen fusion begins.',
  'Main sequence': 'Stable hydrogen fusion balances gravity through most of the star’s lifetime.',
  'Massive main sequence': 'Rapid hydrogen fusion powers an extremely luminous but comparatively short-lived star.',
  'Red giant': 'Core hydrogen is depleted; the outer envelope expands while shell fusion intensifies.',
  'Red supergiant': 'A massive evolved star builds heavier elements in successive fusion shells.',
  Supernova: 'Core collapse releases enormous energy and disperses newly formed elements into space.',
  'White dwarf': 'A dense, Earth-sized remnant slowly cools after the outer atmosphere is lost.',
  'Compact remnant': 'The collapsed core persists as a neutron star or black hole, depending on its final mass.',
}

function StellarLifecycleExplorer({ star, stages }) {
  const inferredCurrent = stages.findIndex((stage) => {
    const stageName = stage.toLowerCase()
    const current = star.lifecycleStage.toLowerCase()
    return current.includes(stageName) || stageName.includes(current)
  })
  const currentIndex = inferredCurrent >= 0 ? inferredCurrent : 2
  const [selectedIndex, setSelectedIndex] = useState(currentIndex)
  useEffect(() => setSelectedIndex(currentIndex), [currentIndex, star.id])
  const selectedStage = stages[selectedIndex]
  const relation = selectedIndex < currentIndex ? 'Past stage' : selectedIndex === currentIndex ? 'Current stage' : 'Future stage'
  return <div className="space-y-3">
    <div className="grid grid-cols-5 gap-1" role="list" aria-label={`${star.name} lifecycle stages`}>
      {stages.map((stage, index) => <button key={stage} type="button" aria-pressed={selectedIndex === index} onClick={() => setSelectedIndex(index)} className={`group relative min-h-14 border px-1 py-2 text-center transition duration-300 ${selectedIndex === index ? 'border-cyan-300/50 bg-cyan-300/[0.1] text-cyan-50 shadow-[0_0_14px_rgba(62,213,246,.08)]' : 'border-white/[0.07] bg-white/[0.012] text-cyan-100/40 hover:border-cyan-300/22 hover:text-cyan-100/75'}`}><span className={`mx-auto mb-1.5 block h-1.5 w-1.5 rounded-full ${index === currentIndex ? 'bg-cyan-200 shadow-[0_0_8px_rgba(99,228,255,.85)]' : 'bg-current opacity-55'}`} /><span className="block text-[7px] uppercase leading-3 tracking-[0.08em]">{stage}</span></button>)}
    </div>
    <div className="border border-cyan-300/16 bg-cyan-300/[0.028] p-3">
      <div className="flex items-center justify-between gap-3"><p className="text-[10px] font-medium uppercase tracking-[0.16em] text-cyan-50">{selectedStage}</p><span className={`text-[8px] uppercase tracking-[0.14em] ${selectedIndex === currentIndex ? 'text-cyan-300' : 'text-cyan-100/42'}`}>{relation}</span></div>
      <p className="mt-2 text-[11px] leading-5 text-cyan-50/62">{lifecycleDescriptions[selectedStage] ?? 'This stage marks a major change in stellar structure, fuel use, and energy output.'}</p>
    </div>
  </div>
}

function StellarHabitableZoneLab({ star }) {
  const setStellarHabitableProbe = useSolarStore((state) => state.setStellarHabitableProbe)
  const luminosity = Math.max(0.0001, Number(star.luminositySolar) || 1)
  const innerEdge = Math.sqrt(luminosity / 1.1)
  const outerEdge = Math.sqrt(luminosity / 0.53)
  const minimum = Math.max(0.001, innerEdge * 0.35)
  const maximum = Math.max(minimum * 1.5, outerEdge * 1.8)
  const [distance, setDistance] = useState((innerEdge + outerEdge) / 2)
  useEffect(() => setDistance((innerEdge + outerEdge) / 2), [innerEdge, outerEdge, star.id])
  const flux = luminosity / Math.max(distance * distance, 0.000001)
  const equilibriumTemperature = 278 * Math.pow(luminosity, 0.25) / Math.sqrt(Math.max(distance, 0.001))
  const orbitalYears = Math.sqrt(Math.pow(distance, 3) / Math.max(Number(star.massSolar) || 1, 0.01))
  const orbitalPeriod = orbitalYears < 2 ? `${Math.round(orbitalYears * 365.25)} days` : `${orbitalYears.toFixed(1)} years`
  const zone = distance < innerEdge ? 'Inner hot zone' : distance > outerEdge ? 'Outer cold zone' : 'Temperate flux band'
  const zoneClass = distance < innerEdge ? 'text-orange-200' : distance > outerEdge ? 'text-sky-200' : 'text-emerald-200'
  const precision = maximum < 1 ? 3 : maximum < 20 ? 2 : 1
  useEffect(() => {
    setStellarHabitableProbe({ starId: star.id, distanceAu: distance, innerEdgeAu: innerEdge, outerEdgeAu: outerEdge, minimumAu: minimum, maximumAu: maximum, zone })
  }, [distance, innerEdge, maximum, minimum, outerEdge, setStellarHabitableProbe, star.id, zone])
  return <div className="border border-cyan-300/16 bg-cyan-300/[0.025] p-3">
    <div className="flex items-start justify-between gap-3"><div><p className="text-[9px] uppercase tracking-[0.18em] text-cyan-300/62">Orbital climate explorer</p><p className={`mt-1 text-[11px] font-medium ${zoneClass}`}>{zone}</p></div><div className="text-right"><p className="font-mono text-[10px] text-cyan-50">{distance.toFixed(precision)} AU</p><p className="mt-1 text-[7px] uppercase tracking-[0.13em] text-cyan-300/55">Live scene probe</p></div></div>
    <input type="range" min={minimum} max={maximum} step={(maximum - minimum) / 160} value={distance} onChange={(event) => setDistance(Number(event.target.value))} className="mt-3 h-1 w-full cursor-pointer accent-cyan-300" aria-label={`Orbital distance around ${star.name}`} />
    <div className="mt-3 grid grid-cols-3 gap-1 text-[8px]"><div className="border border-white/8 px-2 py-2"><p className="uppercase tracking-[0.12em] text-cyan-100/40">Flux</p><p className="mt-1 text-cyan-50">{flux.toFixed(flux < 0.1 ? 3 : 2)} Earths</p></div><div className="border border-white/8 px-2 py-2"><p className="uppercase tracking-[0.12em] text-cyan-100/40">Equilibrium</p><p className="mt-1 text-cyan-50">~{Math.round(equilibriumTemperature)} K</p></div><div className="border border-white/8 px-2 py-2"><p className="uppercase tracking-[0.12em] text-cyan-100/40">Orbit</p><p className="mt-1 text-cyan-50">{orbitalPeriod}</p></div></div>
    <div className="relative mt-3 h-1 bg-gradient-to-r from-orange-300/50 via-emerald-300/55 to-sky-300/45"><span className="absolute -top-1 h-3 w-px bg-white shadow-[0_0_6px_white]" style={{ left: `${((distance - minimum) / (maximum - minimum)) * 100}%` }} /></div>
    <p className="mt-2 text-[9px] leading-4 text-cyan-100/42">This estimates stellar energy only. Atmosphere, albedo, orbit, and geology still determine real habitability.</p>
  </div>
}

function SolarObjectLab({ body }) {
  const [mode, setMode] = useState('gravity')
  const [testMass, setTestMass] = useState(70)
  const [roundTripSignal, setRoundTripSignal] = useState(false)
  const timeScale = useSolarStore((state) => state.timeScale)
  const isPlaying = useSolarStore((state) => state.isPlaying)
  const setTimeScale = useSolarStore((state) => state.setTimeScale)
  const pauseTime = useSolarStore((state) => state.pauseTime)
  const resumeTime = useSolarStore((state) => state.resumeTime)
  const gravity = Number.parseFloat(String(body.gravity))
  const signalDistanceAu = body.name === 'Sun' ? 1 : Number(body.semiMajorAxisAu)
  const signalSeconds = signalDistanceAu * 499.0047838 * (roundTripSignal ? 2 : 1)
  const signalLabel = signalSeconds < 120 ? `${signalSeconds.toFixed(1)} seconds` : signalSeconds < 7200 ? `${(signalSeconds / 60).toFixed(1)} minutes` : `${(signalSeconds / 3600).toFixed(1)} hours`
  return <Section title="Interactive Lab">
    <div className="mb-3 grid grid-cols-3 gap-1 text-[8px] uppercase tracking-[0.12em]"><button type="button" onClick={() => setMode('gravity')} className={`border px-1.5 py-1.5 transition ${mode === 'gravity' ? 'border-cyan-300/48 bg-cyan-300/10 text-cyan-50' : 'border-white/8 text-cyan-100/42 hover:text-cyan-50'}`}>Gravity</button><button type="button" onClick={() => setMode('orbit')} className={`border px-1.5 py-1.5 transition ${mode === 'orbit' ? 'border-cyan-300/48 bg-cyan-300/10 text-cyan-50' : 'border-white/8 text-cyan-100/42 hover:text-cyan-50'}`}>Orbit</button><button type="button" onClick={() => setMode('signal')} className={`border px-1.5 py-1.5 transition ${mode === 'signal' ? 'border-cyan-300/48 bg-cyan-300/10 text-cyan-50' : 'border-white/8 text-cyan-100/42 hover:text-cyan-50'}`}>Light Time</button></div>
    {mode === 'gravity' && Number.isFinite(gravity) && <div><div className="flex items-center justify-between text-[10px]"><span className="text-cyan-100/52">Test mass</span><strong className="font-mono font-medium text-cyan-50">{testMass} kg</strong></div><input type="range" min="10" max="150" step="1" value={testMass} onChange={(event) => setTestMass(Number(event.target.value))} className="mt-3 h-1 w-full cursor-pointer accent-cyan-300" aria-label="Gravity lab test mass" /><div className="mt-3 grid grid-cols-2 gap-2"><div className="border border-white/8 p-2"><p className="text-[8px] uppercase tracking-[0.14em] text-cyan-100/40">Force here</p><p className="mt-1 text-xs text-cyan-50">{Math.round(testMass * gravity).toLocaleString()} N</p></div><div className="border border-white/8 p-2"><p className="text-[8px] uppercase tracking-[0.14em] text-cyan-100/40">Earth-scale reading</p><p className="mt-1 text-xs text-cyan-50">{(testMass * gravity / 9.80665).toFixed(1)} kg</p></div></div><p className="mt-2 text-[9px] leading-4 text-cyan-100/42">{body.name === 'Jupiter' || body.name === 'Saturn' || body.name === 'Uranus' || body.name === 'Neptune' ? 'Uses the reference gravity near the visible cloud level; this world has no solid surface.' : 'Mass stays constant; the scale reading changes with local gravitational acceleration.'}</p></div>}
    {mode === 'gravity' && !Number.isFinite(gravity) && <p className="text-[10px] leading-5 text-cyan-100/52">No reliable local-gravity value is available for this target.</p>}
    {mode === 'orbit' && <div><div className="flex items-center justify-between"><div><p className="text-[8px] uppercase tracking-[0.16em] text-cyan-100/42">Scene clock</p><p className="mt-1 text-[11px] text-cyan-50">{isPlaying ? `${timeScale}x orbital motion` : 'Paused'}</p></div><button type="button" onClick={isPlaying ? pauseTime : resumeTime} className="flex items-center gap-2 border border-cyan-300/28 px-2.5 py-2 text-[8px] uppercase tracking-[0.14em] text-cyan-100/72 transition hover:bg-cyan-300/8">{isPlaying ? <Pause size={11} /> : <Play size={11} />}{isPlaying ? 'Pause' : 'Resume'}</button></div><div className="mt-3 grid grid-cols-4 gap-1">{[0.25, 1, 10, 100].map((speed) => <button key={speed} type="button" onClick={() => { setTimeScale(speed); resumeTime() }} className={`border px-1 py-1.5 text-[8px] transition ${timeScale === speed && isPlaying ? 'border-cyan-300/50 bg-cyan-300/12 text-cyan-50' : 'border-white/8 text-cyan-100/45 hover:text-cyan-50'}`}>{speed}x</button>)}</div><p className="mt-2 text-[9px] leading-4 text-cyan-100/42">Change simulation speed without leaving the selected object. Physical telemetry remains unchanged.</p></div>}
    {mode === 'signal' && Number.isFinite(signalDistanceAu) && <div><div className="flex items-start justify-between gap-3"><div><p className="text-[8px] uppercase tracking-[0.16em] text-cyan-100/42">{body.name === 'Sun' ? 'Sun to Earth reference' : `Sun to ${body.name}`}</p><p className="mt-1 text-lg font-light text-cyan-50">{signalLabel}</p></div><button type="button" onClick={() => setRoundTripSignal((value) => !value)} aria-pressed={roundTripSignal} className={`border px-2 py-1.5 text-[8px] uppercase tracking-[0.12em] transition ${roundTripSignal ? 'border-amber-200/40 bg-amber-200/10 text-amber-50' : 'border-cyan-300/24 text-cyan-100/58'}`}>{roundTripSignal ? 'Round trip' : 'One way'}</button></div><div className="mt-3 flex items-center justify-between text-[7px] uppercase tracking-[.12em] text-cyan-100/38"><span>Sun</span><span>{body.name === 'Sun' ? 'Earth' : body.name}</span></div><div className="signal-track relative mt-1 h-3 overflow-hidden border-x border-cyan-300/18 bg-gradient-to-r from-amber-200/12 via-cyan-300/8 to-cyan-200/12" data-round-trip={roundTripSignal ? 'true' : 'false'}><span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-gradient-to-r from-amber-200/35 via-white/20 to-cyan-200/35" /><span className="signal-photon absolute left-0 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_3px_rgba(125,225,255,.8)]" /></div><p className="mt-2 text-[9px] leading-4 text-cyan-100/42">Radio signals travel at light speed. This uses the average orbital distance of {signalDistanceAu.toLocaleString()} AU, so real mission delay changes across the orbit.</p></div>}
    {mode === 'signal' && !Number.isFinite(signalDistanceAu) && <p className="text-[10px] leading-5 text-cyan-100/52">No orbital-distance estimate is available for this target.</p>}
  </Section>
}

function StarCatalog() {
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const starView = useSolarStore((state) => state.starView)
  const cosmicDomainId = useSolarStore((state) => state.cosmicDomainId)
  const selectedName = useSolarStore((state) => state.selectedName)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const selectBody = useSolarStore((state) => state.selectBody)
  const exploreStar = useSolarStore((state) => state.exploreStar)
  const stellarGridVisible = useSolarStore((state) => state.stellarGridVisible)
  const toggleStellarGrid = useSolarStore((state) => state.toggleStellarGrid)
  const catalogExpanded = useSolarStore((state) => state.starCatalogExpanded)
  const search = useSolarStore((state) => state.starCatalogSearch)
  const category = useSolarStore((state) => state.starCatalogCategory)
  const sort = useSolarStore((state) => state.starCatalogSort)
  const setCatalogExpanded = useSolarStore((state) => state.setStarCatalogExpanded)
  const setSearch = useSolarStore((state) => state.setStarCatalogSearch)
  const setCategory = useSolarStore((state) => state.setStarCatalogCategory)
  const setSort = useSolarStore((state) => state.setStarCatalogSort)
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const beyondStellarCatalog = ['milky-way', 'galactic-center', 'black-hole'].includes(cosmicDomainId)
  if (explorerMode !== 'stars' || starView !== 'map' || beyondStellarCatalog) return null
  const filtered = featuredStars.filter((star) => {
    const query = search.trim().toLowerCase()
    const categoryMatch = category === 'Featured' || (category === 'Nearby' && star.distanceLightYears < 50) || (category === 'Brightest' && star.apparentMagnitude < 1.2) || (category === 'Largest' && star.radiusSolar > 40) || (category === 'Hottest' && star.temperatureKelvin > 9000) || (category === 'Coolest' && star.temperatureKelvin < 4500) || (category === 'Known Planets' && star.knownPlanetCount > 0) || (category === 'Multiple' && star.systemType !== 'single')
    return categoryMatch && (!query || `${star.name} ${star.spectralClass} ${star.constellation}`.toLowerCase().includes(query))
  }).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'temperature' ? b.temperatureKelvin - a.temperatureKelvin : sort === 'radius' ? b.radiusSolar - a.radiusSolar : a.distanceLightYears - b.distanceLightYears)
  const handleCatalogKeyScroll = (event) => {
    const container = event.currentTarget
    const page = Math.max(container.clientHeight * 0.82, 160)
    const offsets = {
      ArrowDown: 56,
      ArrowUp: -56,
      PageDown: page,
      PageUp: -page,
    }
    if (event.key === 'Home') {
      event.preventDefault()
      container.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
      return
    }
    if (!(event.key in offsets)) return
    event.preventDefault()
    container.scrollBy({ top: offsets[event.key], behavior: 'smooth' })
  }
  return (
    <aside data-ui-surface data-star-catalog={catalogExpanded ? 'expanded' : 'docked'} onPointerDown={(event) => event.stopPropagation()} onWheel={(event) => event.stopPropagation()} className={`pointer-events-auto absolute left-4 top-28 z-20 hidden max-h-[calc(100svh-8rem)] flex-col overflow-hidden border border-cyan-300/18 bg-[#03070d]/88 p-3 text-cyan-50 backdrop-blur-xl transition-[width] duration-300 ease-out lg:flex ${catalogExpanded ? 'w-[268px]' : 'w-[52px]'}`}>
      <div className={`mb-2 flex ${catalogExpanded ? 'justify-end gap-1' : 'justify-center'}`}>
        {catalogExpanded ? <><button type="button" onClick={() => { clearSelection(); setCatalogExpanded(false) }} className="border border-cyan-300/20 p-2 text-cyan-200/70 transition hover:border-cyan-200/55 hover:text-white" aria-label="Close star catalog"><X size={15} /></button><button type="button" onClick={() => setCatalogExpanded(false)} className="border border-cyan-300/20 p-2 text-cyan-200/70 transition hover:border-cyan-200/55 hover:text-white" aria-label="Collapse star catalog"><Minus size={15} /></button></> : <button type="button" onClick={() => setCatalogExpanded(true)} title="Open Star Catalog" className="flex h-7 w-7 shrink-0 items-center justify-center border border-cyan-300/20 p-0 text-cyan-200/70 transition hover:border-cyan-200/55 hover:text-white" aria-label="Expand star catalog"><Plus size={16} /></button>}
      </div>
      {catalogExpanded && (
      <div className="flex items-center justify-between border-b border-cyan-300/15 pb-3"><div><p className="text-[10px] uppercase tracking-[0.34em] text-cyan-300/80">Star Catalog</p><p className="mt-1 text-[10px] text-cyan-50/55">{filtered.length} of {featuredStars.length} interactive targets · 300 background references</p></div><span className="text-[10px] uppercase tracking-[0.2em] text-cyan-200/55">Map</span></div>
      )}
      {catalogExpanded && <>
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search stars..." className="mt-3 w-full border border-cyan-300/22 bg-black/35 px-3 py-2 text-[10px] text-cyan-50 outline-none placeholder:text-cyan-100/35 focus:border-cyan-300/65" />
      <div className="mt-2 flex flex-wrap gap-1">{['Featured', 'Nearby', 'Brightest', 'Largest', 'Hottest', 'Coolest', 'Known Planets', 'Multiple'].map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`border px-2 py-1 text-[9px] uppercase tracking-[0.14em] transition ${category === item ? 'border-cyan-300/55 bg-cyan-300/14 text-cyan-50' : 'border-white/10 text-cyan-100/48 hover:text-cyan-50'}`}>{item}</button>)}</div>
      <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-cyan-100/55"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)} className="border border-cyan-300/18 bg-[#07111b] px-2 py-1 text-cyan-50 outline-none"><option value="distance">Distance</option><option value="temperature">Temperature</option><option value="radius">Radius</option><option value="name">A-Z</option></select></div>
      <div className="star-catalog-scroll mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto pr-2" tabIndex={0} aria-label="Scrollable star catalog" onKeyDown={handleCatalogKeyScroll}>{filtered.map((star) => <button key={star.id} type="button" data-star-id={star.id} onMouseEnter={() => setHoveredName(star.name)} onMouseLeave={() => setHoveredName(null)} onClick={() => selectBody(star.id)} onDoubleClick={() => exploreStar(star.id)} className={`w-full border px-2.5 py-2 text-left transition ${selectedName === star.name ? 'border-cyan-300/50 bg-cyan-300/12' : 'border-transparent hover:border-cyan-300/24 hover:bg-white/[0.035]'}`}><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full shadow-[0_0_9px_currentColor]" style={{ color: star.color, backgroundColor: star.color }} /><span className="text-[10px] font-medium tracking-[0.08em] text-cyan-50">{star.name}</span><span className="ml-auto text-[8px] text-cyan-100/45">{star.distanceLightYears} ly</span></div><p className="mt-1 pl-4 text-[8px] uppercase tracking-[0.13em] text-cyan-100/55">{star.spectralClass} · {star.starType.replace(/-/g, ' ')}</p></button>)}</div>
      <div className="mt-3 flex items-center justify-between border-t border-cyan-300/12 pt-2"><div className="flex gap-2">{spectralLegend.map((entry) => <span key={entry.id} className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} title={entry.id} />)}</div><button type="button" onClick={toggleStellarGrid} className={`text-[9px] uppercase tracking-[0.16em] ${stellarGridVisible ? 'text-cyan-200' : 'text-cyan-100/40'}`}>Grid</button></div>
      </>}
    </aside>
  )
}

const planetaryLifecycle = {
  Sun: { age: '~4.57 billion years', stage: 'Main-sequence star', timescale: '~5 billion years before red-giant expansion', future: 'Planetary nebula, then a white dwarf' },
  Mercury: { age: '~4.5 billion years', stage: 'Differentiated rocky world', timescale: 'Geologically ancient; no fixed expiration date', future: 'Slow cooling and impact-driven surface evolution' },
  Venus: { age: '~4.5 billion years', stage: 'Mature terrestrial planet', timescale: 'Atmospheric evolution over billions of years', future: 'Continued cloud and surface evolution as the Sun brightens' },
  Earth: { age: '~4.54 billion years', stage: 'Active terrestrial planet', timescale: 'Complex biosphere; solar brightening matters over ~1 billion years', future: 'Long-term ocean loss as the Sun becomes brighter' },
  Mars: { age: '~4.5 billion years', stage: 'Cold terrestrial planet', timescale: 'Ancient surface; climate changes over millions to billions of years', future: 'Continued atmospheric escape and surface cooling' },
  Jupiter: { age: '~4.57 billion years', stage: 'Gas giant', timescale: 'Stable structure over billions of years', future: 'Slow thermal cooling as the Sun leaves the main sequence' },
  Saturn: { age: '~4.57 billion years', stage: 'Gas giant', timescale: 'Stable structure over billions of years', future: 'Slow thermal cooling and ring evolution' },
  Uranus: { age: '~4.5 billion years', stage: 'Ice giant', timescale: 'Stable structure over billions of years', future: 'Slow thermal cooling and atmospheric change' },
  Neptune: { age: '~4.5 billion years', stage: 'Ice giant', timescale: 'Stable structure over billions of years', future: 'Slow thermal cooling and atmospheric change' },
  Moon: { age: '~4.51 billion years', stage: 'Airless rocky satellite', timescale: 'Geologically quiet compared with early history', future: 'Continues drifting slowly outward from Earth' },
  Phobos: { age: 'Uncertain; likely ancient', stage: 'Small captured or impact-formed moon', timescale: 'Orbital decay over roughly tens of millions of years', future: 'Likely breaks up or impacts Mars' },
  Deimos: { age: 'Uncertain; likely ancient', stage: 'Small Martian moon', timescale: 'Stable orbit over very long timescales', future: 'Continues slowly evolving as a small airless body' },
  Io: { age: '~4.5 billion years', stage: 'Volcanically active moon', timescale: 'Tidal heating persists while orbital resonance continues', future: 'Long-term volcanic and tidal evolution' },
  Europa: { age: '~4.5 billion years', stage: 'Ice-covered ocean world', timescale: 'Subsurface ocean may persist for billions of years', future: 'Gradual cooling and ice-shell evolution' },
  Ganymede: { age: '~4.5 billion years', stage: 'Differentiated icy moon', timescale: 'Ancient surface with slow internal evolution', future: 'Continued cooling and orbital evolution' },
  Callisto: { age: '~4.5 billion years', stage: 'Ancient icy moon', timescale: 'One of the most geologically quiet major moons', future: 'Slow cooling and impact evolution' },
  Titan: { age: '~4.5 billion years', stage: 'Atmospheric moon', timescale: 'Methane weather cycle changes over millions of years', future: 'Atmospheric chemistry will evolve as methane is consumed' },
  Enceladus: { age: '~4.5 billion years', stage: 'Active ocean moon', timescale: 'Plume activity depends on continuing tidal heat', future: 'Cooling may eventually reduce plume activity' },
  Titania: { age: '~4.5 billion years', stage: 'Icy moon', timescale: 'Ancient surface with slow geological evolution', future: 'Continued cooling and orbital evolution' },
  Triton: { age: '~4.5 billion years', stage: 'Captured icy moon', timescale: 'Seasonal atmosphere changes over decades', future: 'Slow orbital decay toward Neptune' },
}

function stellarLifetimeFor(star) {
  const mass = Number(star.massSolar) || 1
  if (mass >= 20) return 'Likely a few million years on the main sequence; final lifetime is model-dependent'
  if (mass >= 8) return 'Roughly tens of millions of years before core collapse'
  if (mass >= 2) return 'Roughly hundreds of millions to a few billion years'
  return 'Roughly 10 billion years or more on the main sequence'
}

function StarObservatoryPanel({ star }) {
  const starView = useSolarStore((state) => state.starView)
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const returnToStellarMap = useSolarStore((state) => state.returnToStellarMap)
  const exploreStar = useSolarStore((state) => state.exploreStar)
  const compareWithSun = useSolarStore((state) => state.compareWithSun)
  const starComparisonTarget = useSolarStore((state) => state.starComparisonTarget)
  const showPlanetarySystem = useSolarStore((state) => state.showPlanetarySystem)
  const showSystemOrbits = useSolarStore((state) => state.showSystemOrbits)
  const setStarComparisonTarget = useSolarStore((state) => state.setStarComparisonTarget)
  const toggleStarComparison = useSolarStore((state) => state.toggleStarComparison)
  const togglePlanetarySystem = useSolarStore((state) => state.togglePlanetarySystem)
  const toggleSystemOrbits = useSolarStore((state) => state.toggleSystemOrbits)
  const toggleStellarLabels = useSolarStore((state) => state.toggleStellarLabels)
  const toggleStellarGrid = useSolarStore((state) => state.toggleStellarGrid)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const setChatOpen = useSolarStore((state) => state.setChatOpen)
  const queueAiPrompt = useSolarStore((state) => state.queueAiPrompt)
  const infoPanelState = useSolarStore((state) => state.infoPanelState)
  const setInfoPanelState = useSolarStore((state) => state.setInfoPanelState)
  const [tab, setTab] = useState('Overview')
  const [tourStep, setTourStep] = useState(-1)
  const [tourPaused, setTourPaused] = useState(false)
  const tabScrollerRef = useRef(null)
  const tabRefs = useRef(new Map())
  const [tabIndicator, setTabIndicator] = useState({ left: 0, width: 0, ready: false })
  const [previousTabsAvailable, setPreviousTabsAvailable] = useState(false)
  const [moreTabsAvailable, setMoreTabsAvailable] = useState(false)
  const comparisonCandidates = featuredStars.filter((candidate) => candidate.name !== star.name)
  const planetaryWorlds = useMemo(() => stellarWorldsFor(star), [star])
  const hasPlanetarySystem = planetaryWorlds.length > 0
  const defaultComparisonTarget = star.name === 'Sun'
    ? comparisonCandidates.find((candidate) => candidate.name === 'Sirius') ?? comparisonCandidates[0]
    : comparisonCandidates.find((candidate) => candidate.name === 'Sun') ?? comparisonCandidates[0]
  const comparisonTarget = comparisonCandidates.find((candidate) => candidate.name === starComparisonTarget) ?? defaultComparisonTarget
  const comparisonRatio = comparisonTarget ? star.radiusSolar / comparisonTarget.radiusSolar : null
  const comparisonSummary = comparisonTarget && comparisonRatio
    ? comparisonRatio >= 1
      ? `${star.name} is ${formatComparisonRatio(comparisonRatio)} times the radius of ${comparisonTarget.name}.`
      : `${comparisonTarget.name} is ${formatComparisonRatio(1 / comparisonRatio)} times the radius of ${star.name}.`
    : 'No valid comparison target is available for this star.'
  useEffect(() => {
    if (tourStep < 0) return undefined
    if (tourStep >= STELLAR_TOUR_STEPS.length) { setTourStep(-1); return undefined }
    const step = STELLAR_TOUR_STEPS[tourStep]
    setTab(step.tab)
    setChatOpen(false)
    // The system stop controls the rendered observatory rather than merely
    // describing it, so the tour has a genuine scene-level moment.
    if (step.id === 'system') {
      if (!showSystemOrbits) toggleSystemOrbits()
      if (hasPlanetarySystem && !showPlanetarySystem) togglePlanetarySystem()
    }
    if (tourPaused) return undefined
    const timer = window.setTimeout(() => setTourStep((current) => current + 1), 7800)
    return () => window.clearTimeout(timer)
  }, [hasPlanetarySystem, setChatOpen, showPlanetarySystem, showSystemOrbits, togglePlanetarySystem, toggleSystemOrbits, tourPaused, tourStep])
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      if (event.key === 'Escape') { returnToStellarMap(); clearSelection() }
      if (event.key.toLowerCase() === 'f') exploreStar(star.name)
      if (event.key.toLowerCase() === 'l') toggleStellarLabels()
      if (event.key.toLowerCase() === 'g') toggleStellarGrid()
      if (event.key.toLowerCase() === 'c') toggleStarComparison(comparisonTarget?.name)
      if (event.key.toLowerCase() === 't') { setTourPaused(false); setTourStep(0) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [clearSelection, comparisonTarget?.name, exploreStar, returnToStellarMap, star.name, toggleStarComparison, toggleStellarGrid, toggleStellarLabels])
  useEffect(() => {
    const scroller = tabScrollerRef.current
    const selectedTab = tabRefs.current.get(tab)
    if (!scroller || !selectedTab) return undefined
    let layoutFrame = 0
    const syncNavigation = () => {
      const nextIndicator = { left: selectedTab.offsetLeft, width: selectedTab.offsetWidth, ready: true }
      setTabIndicator((current) => current.left === nextIndicator.left && current.width === nextIndicator.width && current.ready
        ? current
        : nextIndicator)
      const canScrollRight = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 3
      const canScrollLeft = scroller.scrollLeft > 3
      setPreviousTabsAvailable((current) => current === canScrollLeft ? current : canScrollLeft)
      setMoreTabsAvailable((current) => current === canScrollRight ? current : canScrollRight)
    }
    const revealFrame = window.requestAnimationFrame(() => {
      const centeredScrollLeft = selectedTab.offsetLeft - (scroller.clientWidth - selectedTab.offsetWidth) / 2
      const maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
      scroller.scrollTo({ left: Math.max(0, Math.min(centeredScrollLeft, maxScrollLeft)), behavior: 'smooth' })
      syncNavigation()
      layoutFrame = window.requestAnimationFrame(syncNavigation)
    })
    scroller.addEventListener('scroll', syncNavigation, { passive: true })
    window.addEventListener('resize', syncNavigation)
    return () => {
      window.cancelAnimationFrame(revealFrame)
      window.cancelAnimationFrame(layoutFrame)
      scroller.removeEventListener('scroll', syncNavigation)
      window.removeEventListener('resize', syncNavigation)
    }
  }, [infoPanelState, star.id, starView, tab])
  const scrollTabsForward = () => {
    const scroller = tabScrollerRef.current
    if (!scroller) return
    scroller.scrollBy({ left: Math.max(150, scroller.clientWidth * 0.72), behavior: 'smooth' })
  }
  const scrollTabsBackward = () => {
    const scroller = tabScrollerRef.current
    if (!scroller) return
    scroller.scrollBy({ left: -Math.max(150, scroller.clientWidth * 0.72), behavior: 'smooth' })
  }
  if (infoPanelState === 'minimized') return <button data-ui-surface type="button" onClick={() => setInfoPanelState('open')} className="pointer-events-auto absolute right-4 top-24 z-30 flex h-11 w-11 items-center justify-center border border-cyan-300/28 bg-[#03070d]/96 text-cyan-50 shadow-[-18px_18px_60px_rgba(0,0,0,.38)] backdrop-blur-xl transition hover:border-cyan-200/60 hover:bg-cyan-300/10" aria-label={`Restore ${star.name} information`}><PanelRightOpen size={16} /></button>
  const panelPlacement = 'right-0 top-20 h-[calc(100svh-5rem)] border-l'
  const panelBase = `celestial-info-panel pointer-events-auto absolute z-30 flex flex-col border-cyan-300/25 bg-[#03070d]/94 text-cyan-50 shadow-[-24px_0_80px_rgba(0,0,0,.42)] backdrop-blur-xl transition-[right,top,height,transform,opacity] duration-500 ease-[cubic-bezier(.2,.85,.2,1)] max-md:bottom-0 max-md:right-0 max-md:top-auto max-md:h-[72svh] max-md:w-full max-md:border-x-0 max-md:border-b-0 max-md:border-t ${panelPlacement}`
  if (starView === 'map') return (
    <aside data-ui-surface className={panelBase}>
      <div className="flex items-start justify-between gap-3 border-b border-cyan-300/14 px-4 py-4">
        <div className="min-w-0"><p className="text-[9px] uppercase tracking-[0.34em] text-cyan-300/85">Target Locked</p><h2 className="mt-2 truncate text-xl font-medium tracking-[0.07em] text-white" title={star.name}>{star.name}</h2><p className="mt-1 text-[10px] uppercase tracking-[0.22em]" style={{ color: star.color }}>{star.spectralClass} · {star.distanceLightYears} ly</p></div>
        <div className="flex shrink-0 gap-2"><button type="button" onClick={() => setInfoPanelState('minimized')} className="border border-cyan-300/18 p-2 text-cyan-200/75 transition hover:border-cyan-300/50 hover:text-white" aria-label={`Minimize ${star.name} information`}><Minus size={16} /></button><button type="button" onClick={clearSelection} className="border border-cyan-300/18 p-2 text-cyan-200/75 transition hover:border-cyan-300/50 hover:text-white" aria-label="Clear target"><X size={17} /></button></div>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4"><p className="text-[13px] leading-6 text-cyan-50/76">{star.summary}</p><div className="grid grid-cols-2 gap-x-3"><InfoLine label="Type" value={star.starType.replace(/-/g, ' ')} /><InfoLine label="Temp" value={`${star.temperatureKelvin.toLocaleString()} K`} /><InfoLine label="Radius" value={`${star.radiusSolar} Suns`} /><InfoLine label="System" value={star.systemType} /></div><div className="border border-cyan-300/16 bg-cyan-300/[0.035] p-3 text-[9px] uppercase tracking-[0.17em] text-cyan-100/65">Compressed map distance · {star.distanceLightYears} light-years</div></div>
      <div className="space-y-2 border-t border-cyan-300/12 p-4"><SkyFromHereButton object={star} compact /><button type="button" onClick={() => exploreStar(star.name)} className="flex w-full items-center justify-center gap-2 border border-cyan-300/55 bg-cyan-300/12 px-3 py-2.5 text-xs uppercase tracking-[0.19em] text-cyan-50 transition hover:bg-cyan-300/20"><Sparkles size={14} /> Explore Star</button><p className="text-center text-[9px] uppercase tracking-[0.14em] text-cyan-100/42">Double-click a marker for direct transit</p></div>
    </aside>
  )
  const lifecycle = star.starType.includes('supergiant') || star.starType.includes('giant') ? ['Stellar nebula', 'Massive main sequence', 'Red supergiant', 'Supernova', 'Compact remnant'] : ['Stellar nebula', 'Protostar', 'Main sequence', 'Red giant', 'White dwarf']
  const stellarAge = star.ageBillionsYears == null ? 'Not precisely constrained' : `~${star.ageBillionsYears} billion years`
  return <aside data-ui-surface className={panelBase}>
    <div className="flex items-start justify-between gap-3 border-b border-cyan-300/14 px-4 py-4"><div className="min-w-0"><p className="text-[9px] uppercase tracking-[0.34em] text-cyan-300/85">Star Observatory</p><h2 className="mt-2 truncate text-xl font-medium tracking-[0.07em] text-white" title={star.name}>{star.name}</h2><p className="mt-1 text-[10px] uppercase tracking-[0.22em]" style={{ color: star.color }}>{star.spectralClass} · {star.starType.replace(/-/g, ' ')}</p></div><div className="flex shrink-0 gap-2"><button type="button" onClick={() => setInfoPanelState('minimized')} className="border border-cyan-300/18 p-2 text-cyan-200/75 transition hover:border-cyan-300/50 hover:text-white" aria-label={`Minimize ${star.name} information`}><Minus size={16} /></button><button type="button" onClick={() => { returnToStellarMap(); clearSelection() }} className="border border-cyan-300/18 p-2 text-cyan-200/75 transition hover:border-cyan-300/50" aria-label="Return to stellar map"><X size={17} /></button></div></div>
    <div className="relative border-b border-cyan-300/12 bg-[#020912]/48">
      <div ref={tabScrollerRef} className="star-tab-scroll overflow-x-auto scroll-smooth" aria-label="Star observatory sections">
        <div className="relative flex min-w-max items-center gap-1 px-3 pb-3 pt-2.5" role="tablist">
          {STAR_OBSERVATORY_TABS.map(({ id, label, Icon }) => <button
            key={id}
            ref={(node) => { if (node) tabRefs.current.set(id, node); else tabRefs.current.delete(id) }}
            type="button"
            role="tab"
            aria-selected={tab === id}
            tabIndex={0}
            onClick={() => { setTab(id); setChatOpen(id === 'Ask AI') }}
            className={`group flex shrink-0 items-center gap-2 border px-3 py-2 text-[9px] font-medium uppercase tracking-[0.14em] outline-none transition-[color,background-color,border-color,box-shadow] duration-300 focus-visible:border-cyan-100/70 focus-visible:text-white ${tab === id ? 'border-cyan-300/45 bg-cyan-300/[0.09] text-cyan-50 shadow-[inset_0_0_16px_rgba(75,219,255,.055),0_0_14px_rgba(55,207,240,.08)]' : 'border-transparent text-cyan-100/45 hover:border-cyan-300/12 hover:bg-white/[0.025] hover:text-cyan-50/85'}`}
          >
            <Icon size={13} strokeWidth={1.65} className={tab === id ? 'text-cyan-300 drop-shadow-[0_0_5px_rgba(73,221,255,.5)]' : 'text-cyan-100/38 transition-colors group-hover:text-cyan-200/70'} />
            <span>{label}</span>
          </button>)}
          <span
            aria-hidden="true"
            className="star-tab-indicator pointer-events-none absolute bottom-0 left-0 h-px bg-gradient-to-r from-cyan-400/35 via-cyan-100 to-cyan-400/35 shadow-[0_0_8px_rgba(77,226,255,.8)]"
            style={{ width: tabIndicator.width, transform: `translateX(${tabIndicator.left}px)`, opacity: tabIndicator.ready ? 1 : 0 }}
          />
        </div>
      </div>
      <button type="button" onClick={scrollTabsBackward} aria-label="Show previous observatory tabs" tabIndex={previousTabsAvailable ? 0 : -1} className={`absolute inset-y-0 left-0 flex w-10 items-center justify-start bg-gradient-to-r from-[#020912] via-[#020912]/95 to-transparent pl-1.5 text-cyan-200/65 transition-[opacity,color] duration-300 hover:text-cyan-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-cyan-200/55 ${previousTabsAvailable ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}><ChevronLeft size={15} className="drop-shadow-[0_0_5px_rgba(73,221,255,.4)]" /></button>
      <button type="button" onClick={scrollTabsForward} aria-label="Show more observatory tabs" tabIndex={moreTabsAvailable ? 0 : -1} className={`absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-[#020912] via-[#020912]/95 to-transparent pr-1.5 text-cyan-200/65 transition-[opacity,color] duration-300 hover:text-cyan-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-cyan-200/55 ${moreTabsAvailable ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}><ChevronRight size={15} className="drop-shadow-[0_0_5px_rgba(73,221,255,.4)]" /></button>
    </div>
    {tourStep >= 0 && STELLAR_TOUR_STEPS[tourStep] && <div className="border-b border-amber-200/20 bg-[linear-gradient(90deg,rgba(255,199,111,.07),rgba(255,199,111,.025))] px-4 py-3">
      <div className="flex items-start justify-between gap-3"><div><p className="text-[8px] uppercase tracking-[0.2em] text-amber-200/58">Stellar field guide · {tourStep + 1} of {STELLAR_TOUR_STEPS.length}</p><p className="mt-1 text-[11px] font-medium tracking-[0.08em] text-amber-50/92">{STELLAR_TOUR_STEPS[tourStep].title}</p></div><button type="button" onClick={() => setTourStep(-1)} className="p-1 text-amber-100/45 transition hover:text-amber-50" aria-label="Exit guided tour"><X size={13} /></button></div>
      <p className="mt-2 text-[10px] leading-4 text-amber-50/58">{STELLAR_TOUR_STEPS[tourStep].description}</p>
      <div className="mt-2 border-l border-amber-200/35 bg-amber-100/[0.025] px-2.5 py-2"><p className="text-[7px] uppercase tracking-[0.16em] text-amber-200/55">Observe</p><p className="mt-1 text-[9px] leading-4 text-amber-50/76">{STELLAR_TOUR_STEPS[tourStep].prompt}</p></div>
      <div className="mt-3 flex items-center gap-1.5"><button type="button" disabled={tourStep === 0} onClick={() => setTourStep((current) => Math.max(0, current - 1))} className="border border-amber-200/16 px-2 py-1 text-[8px] uppercase tracking-[0.12em] text-amber-100/55 disabled:opacity-25">Back</button><button type="button" onClick={() => setTourPaused((current) => !current)} className="border border-amber-200/16 px-2 py-1 text-[8px] uppercase tracking-[0.12em] text-amber-100/70">{tourPaused ? 'Resume' : 'Pause'}</button><button type="button" onClick={() => tourStep === STELLAR_TOUR_STEPS.length - 1 ? setTourStep(-1) : setTourStep((current) => current + 1)} className="ml-auto border border-amber-200/28 bg-amber-200/[0.045] px-2 py-1 text-[8px] uppercase tracking-[0.12em] text-amber-50/85">{tourStep === STELLAR_TOUR_STEPS.length - 1 ? 'Finish' : 'Next'}</button></div>
      <div className="mt-2 grid grid-cols-6 gap-1">{STELLAR_TOUR_STEPS.map((step, index) => <button key={step.tab} type="button" onClick={() => setTourStep(index)} aria-label={`Go to tour step ${index + 1}: ${step.title}`} className={`h-px transition-colors ${index <= tourStep ? 'bg-amber-200/70' : 'bg-white/10'}`} />)}</div>
    </div>}
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 [scrollbar-color:rgba(79,216,255,.35)_rgba(255,255,255,.05)]">
      {tab === 'Overview' && <><p className="text-[13px] leading-6 text-cyan-50/76">{star.summary}</p><div className="grid grid-cols-2 gap-x-3"><InfoLine label="Distance" value={`${star.distanceLightYears} ly`} /><InfoLine label="Temperature" value={`${star.temperatureKelvin.toLocaleString()} K`} /><InfoLine label="Radius" value={`${star.radiusSolar} Suns`} /><InfoLine label="Luminosity" value={`${star.luminositySolar.toLocaleString()} Suns`} /><InfoLine label="Mass" value={`${star.massSolar} Suns`} /><InfoLine label="Constellation" value={star.constellation} /></div><Section title="Interesting Facts"><ul className="space-y-2 border-l border-cyan-300/35 pl-3">{(star.facts.length ? star.facts : [`${star.name} is visualized with compressed interstellar distances for navigation.`]).map((fact) => <li key={fact}>{fact}</li>)}</ul></Section></>}
      {tab === 'System' && <><Section title="Stellar System"><p>{star.systemType === 'single' ? 'Single-star system in this observatory model.' : `${star.systemType} system. Orbital spacing is compressed for readability.`}</p></Section><div className="grid grid-cols-2 gap-2 text-[10px] uppercase tracking-[0.14em]"><button type="button" onClick={toggleSystemOrbits} className={`border px-2 py-2 transition ${showSystemOrbits ? 'border-cyan-300/48 bg-cyan-300/10 text-cyan-50' : 'border-cyan-300/18 text-cyan-100/52'}`}>System Orbits {showSystemOrbits ? 'On' : 'Off'}</button><button type="button" disabled={!hasPlanetarySystem} onClick={togglePlanetarySystem} className={`border px-2 py-2 transition disabled:cursor-not-allowed disabled:border-white/8 disabled:text-cyan-100/24 ${showPlanetarySystem && hasPlanetarySystem ? 'border-cyan-300/48 bg-cyan-300/10 text-cyan-50' : 'border-cyan-300/18 text-cyan-100/52'}`}>{hasPlanetarySystem ? `Planetary System ${showPlanetarySystem ? 'On' : 'Off'}` : 'No Known Worlds'}</button></div><Section title="Known Worlds">{hasPlanetarySystem ? <div className="space-y-2">{planetaryWorlds.map((planet) => <p key={`${planet.name}-${planet.catalogIndex}`}><span className="text-cyan-100">{planet.curated ? planet.name : `Catalog world ${planet.catalogIndex + 1}`}</span> · {planet.type} · {planet.period}</p>)}{planetaryWorlds.some((planet) => !planet.curated) && <p className="border-l border-cyan-300/35 pl-3 text-cyan-100/55">Uncurated catalog worlds use representative markers; no orbital properties are invented.</p>}<p className="border-l border-emerald-300/45 pl-3 text-emerald-100/75">The cyan-green band is a simplified habitable-zone estimate. It does not establish habitability.</p></div> : 'No known planetary system is available for this target.'}</Section><Section title="Habitable Zone Lab"><StellarHabitableZoneLab star={star} /></Section></>}
      {tab === 'Spectrum' && <><Section title="Visible Spectrum"><SpectrumStrip star={star} /></Section><Section title="Spectral Class"><p>{star.spectralClass} indicates a {star.starType.replace(/-/g, ' ')} temperature regime. The marker shows the approximate blackbody peak, not a measured spectrum.</p></Section></>}
      {tab === 'Light Curve' && <><Section title="Brightness Over Time"><LightCurvePlot star={star} /></Section><Section title="Reading the Signal"><p>This normalized educational trace uses the star's activity profile to show how small brightness variations can reveal rotation, surface activity, pulsation, or transits. It is not a measured light curve.</p></Section></>}
      {tab === 'Lifecycle' && <><Section title="Stellar Lifecycle"><StellarLifecycleExplorer star={star} stages={lifecycle} /></Section><InfoLine label="Current stage" value={star.lifecycleStage} /><InfoLine label="Expected fate" value={star.expectedFate} /><InfoLine label="Estimated age" value={stellarAge} /><InfoLine label="Typical lifetime" value={stellarLifetimeFor(star)} /><p className="border-l border-amber-200/35 pl-3 text-xs leading-5 text-amber-100/65">Timescales are approximate stellar-evolution estimates. For rare, distant, or variable stars, age and final fate can remain uncertain.</p></>}
      {tab === 'Compare' && <><Section title="Scale Comparison"><p>{comparisonSummary}</p><p className="mt-3 text-[11px] leading-5 text-cyan-100/55">Both stars use a shared physical radius scale. Very small references may appear as a fine point at this distance.</p></Section>{comparisonTarget && <label className="block border border-cyan-300/16 bg-black/20 p-3 text-[10px] uppercase tracking-[0.17em] text-cyan-100/58"><span className="mb-2 block">Comparison target</span><select value={comparisonTarget.name} onChange={(event) => setStarComparisonTarget(event.target.value)} className="w-full border border-cyan-300/24 bg-[#07111b] px-2 py-2 text-xs normal-case tracking-normal text-cyan-50 outline-none focus:border-cyan-300/60">{comparisonCandidates.map((candidate) => <option key={candidate.id} value={candidate.name}>{candidate.name} - {candidate.spectralClass} - {candidate.radiusSolar} solar radii</option>)}</select></label>}<button type="button" disabled={!comparisonTarget} onClick={() => toggleStarComparison(comparisonTarget?.name)} className="flex w-full items-center justify-center border border-cyan-300/45 bg-cyan-300/10 px-3 py-3 text-[10px] uppercase tracking-[0.2em] text-cyan-50 transition enabled:hover:bg-cyan-300/20 disabled:cursor-not-allowed disabled:border-white/10 disabled:text-cyan-100/35">{compareWithSun && starComparisonTarget === comparisonTarget?.name ? `Hide ${comparisonTarget.name} Comparison` : `Compare to ${comparisonTarget?.name ?? 'a star'}`}</button></>}
      {tab === 'Encyclopedia' && <><Section title="Observatory Notes"><p>{star.summary}</p></Section><Section title="Scientific Context"><p>Distances are scientific catalog values. Scene positions and binary spacing are intentionally compressed so the observatory remains navigable.</p></Section></>}
      {tab === 'Ask AI' && <><Section title="Mission Science Assistant"><p>Ask a focused question about {star.name}. The assistant receives this observatory target and the current scene as context.</p><button type="button" onClick={() => setChatOpen(true)} className={`mt-3 flex w-full items-center justify-center gap-2 border px-3 py-2 text-[9px] uppercase tracking-[0.16em] transition ${chatOpen ? 'border-cyan-200/55 bg-cyan-300/14 text-white' : 'border-cyan-300/28 text-cyan-100/75 hover:border-cyan-200/55 hover:bg-cyan-300/8'}`}><Bot size={12} />{chatOpen ? 'Assistant Open' : 'Open Assistant'}</button></Section><Section title="Suggested Investigations"><div className="space-y-2">{(star.suggestions ?? []).slice(0, 4).map((question) => <QuestionButton key={question} question={question} onAsk={(nextQuestion) => queueAiPrompt({ objectId: star.id, question: nextQuestion })} />)}</div></Section></>}
    </div>
    <div className="space-y-2 border-t border-cyan-300/12 p-4"><SkyFromHereButton object={star} compact /><div className="grid grid-cols-2 gap-2 text-[10px] uppercase tracking-[0.16em]"><button type="button" onClick={() => exploreStar(star.name)} className="border border-cyan-300/38 py-2 text-cyan-50">Refocus</button><button type="button" onClick={() => { setTourPaused(false); setTourStep(0) }} className="border border-amber-200/30 py-2 text-amber-100/85">Start Guided Tour</button></div></div>
  </aside>
}

const blackHoleExperiments = [
  { id: 'light-bending', title: 'Gravitational Lensing', summary: 'Watch photon bundles form mirrored arcs, an Einstein ring, photon-sphere loops, and captured spirals.' },
  { id: 'time-dilation', title: 'Time Dilation Field', summary: 'Compare clocks while a luminous spacetime grid reveals the steep proper-time gradient near the horizon.' },
  { id: 'infall', title: 'Tidal Infall Laboratory', summary: 'Launch matter through a curvature field and watch acceleration, debris shedding, spaghettification, redshift, and horizon crossing.' },
  { id: 'frame-dragging', title: 'Frame-Dragging Array', summary: 'Probe how a rotating Kerr black hole twists local inertial frames and forces orbital precession.' },
  { id: 'redshift', title: 'Redshift Spectrometer', summary: 'Move a photon emitter through the gravity well and watch its received spectrum lose energy.' },
]

const blackHoleAnatomy = [
  ['event-horizon', 'Event horizon', 'The one-way boundary; it is not a material surface.'],
  ['photon-sphere', 'Photon sphere', 'A region of unstable circular light paths.'],
  ['accretion-disk', 'Accretion disk', 'Hot orbiting matter radiating before it falls inward.'],
  ['lensing-region', 'Lensing region', 'Curved spacetime redirects light from the background.'],
  ['relativistic-jets', 'Relativistic jets', 'Plasma launched along the rotation axis outside the horizon.'],
]

const BLACK_HOLE_TABS = [
  { id: 'Overview', label: 'Overview', Icon: CircleDot },
  { id: 'Experiments', label: 'Lab', Icon: Gauge },
  { id: 'Accretion', label: 'Disk', Icon: Orbit },
  { id: 'Anatomy', label: 'Anatomy', Icon: GitBranch },
]

function LabRange({ label, value, min, max, step, unit, formatValue, onChange }) {
  const percentage = ((value - min) / (max - min)) * 100
  const updateValue = (event) => onChange(Number(event.currentTarget.value))
  return <label className="block border border-amber-100/12 bg-black/20 p-2.5">
    <span className="flex items-center justify-between text-[9px] uppercase tracking-[0.17em] text-amber-100/58"><span>{label}</span><span className="font-mono text-amber-50">{formatValue ? formatValue(value) : `${Number(value).toFixed(step < 0.1 ? 2 : 1)}${unit ?? ''}`}</span></span>
    <input type="range" value={value} min={min} max={max} step={step} onInput={updateValue} onChange={updateValue} className="mt-3 h-1 w-full cursor-pointer accent-amber-300" style={{ background: `linear-gradient(90deg, rgba(255,193,107,.9) ${percentage}%, rgba(255,255,255,.12) ${percentage}%)` }} />
  </label>
}

function BlackHoleLabPanel({ body }) {
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const experiment = useSolarStore((state) => state.blackHoleExperiment)
  const runExperiment = useSolarStore((state) => state.runBlackHoleExperiment)
  const diskSettings = useSolarStore((state) => state.blackHoleDiskSettings)
  const setDiskSetting = useSolarStore((state) => state.setBlackHoleDiskSetting)
  const lensingSettings = useSolarStore((state) => state.blackHoleLensingSettings)
  const setLensingSetting = useSolarStore((state) => state.setBlackHoleLensingSetting)
  const anatomyVisible = useSolarStore((state) => state.blackHoleAnatomyVisible)
  const anatomyFocus = useSolarStore((state) => state.blackHoleAnatomyFocus)
  const toggleAnatomy = useSolarStore((state) => state.toggleBlackHoleAnatomy)
  const setAnatomyFocus = useSolarStore((state) => state.setBlackHoleAnatomyFocus)
  const infallType = useSolarStore((state) => state.blackHoleInfallType)
  const setInfallType = useSolarStore((state) => state.setBlackHoleInfallType)
  const resetLab = useSolarStore((state) => state.resetBlackHoleLab)
  const infoPanelState = useSolarStore((state) => state.infoPanelState)
  const setInfoPanelState = useSolarStore((state) => state.setInfoPanelState)
  const [tab, setTab] = useState('Experiments')
  const labScrollRef = useRef(null)
  const savedScrollTopRef = useRef(0)
  const activeExperiment = blackHoleExperiments.find((item) => item.id === experiment)
  const activeTabIndex = Math.max(0, BLACK_HOLE_TABS.findIndex((item) => item.id === tab))

  useEffect(() => {
    labScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [tab])

  useEffect(() => {
    if (infoPanelState !== 'open') return undefined
    const frame = window.requestAnimationFrame(() => {
      if (labScrollRef.current) labScrollRef.current.scrollTop = savedScrollTopRef.current
    })
    return () => window.cancelAnimationFrame(frame)
  }, [infoPanelState])

  if (infoPanelState === 'closed') return null
  if (infoPanelState === 'minimized') return <button data-ui-surface data-black-hole-panel type="button" onClick={() => setInfoPanelState('open')} className="pointer-events-auto absolute right-4 top-24 z-30 flex h-10 w-10 items-center justify-center border border-amber-200/28 bg-[#070503]/96 text-amber-50 shadow-[-18px_18px_60px_rgba(0,0,0,.42)] backdrop-blur-xl transition hover:border-amber-100/60 hover:bg-amber-100/10" aria-label="Restore black hole observatory"><PanelRightOpen size={15} /></button>

  return <aside data-ui-surface data-black-hole-panel className="celestial-info-panel pointer-events-auto absolute top-20 z-30 flex h-[calc(100svh-5rem)] flex-col border border-amber-200/24 bg-[#070503]/94 text-amber-50 shadow-[-24px_0_80px_rgba(0,0,0,.48)] backdrop-blur-xl max-md:top-auto max-md:bottom-0 max-md:h-[76svh] max-md:w-full max-md:border-l-0 max-md:border-t">
    <div className="flex items-start justify-between border-b border-amber-100/14 px-3 py-3">
      <div className="min-w-0"><p className="text-[8px] uppercase tracking-[0.27em] text-amber-200/68">Relativistic Observatory</p><h2 className="mt-1.5 truncate text-lg font-medium tracking-[0.07em] text-white">{body.name}</h2><p className="mt-1 text-[8px] uppercase tracking-[0.16em] text-orange-200/62">Interactive educational model</p></div>
      <div className="flex shrink-0 gap-1.5"><button type="button" onClick={() => { savedScrollTopRef.current = labScrollRef.current?.scrollTop ?? 0; setInfoPanelState('minimized') }} className="border border-amber-100/18 p-1.5 text-amber-100/70 transition hover:border-amber-100/50 hover:text-white" aria-label="Minimize black hole observatory panel"><Minus size={14} /></button><button type="button" onClick={() => { setInfoPanelState('closed'); clearSelection() }} className="border border-amber-100/18 p-1.5 text-amber-100/70 transition hover:border-amber-100/50 hover:text-white" aria-label="Close black hole observatory panel"><X size={14} /></button></div>
    </div>
    <div className="relative border-b border-amber-100/12 bg-[#090603]/48">
      <div className="grid grid-cols-4 gap-1.5 px-2 pb-3 pt-2.5" role="tablist" aria-label="Black hole observatory sections">
      {BLACK_HOLE_TABS.map(({ id, label, Icon }) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); if (id !== 'Experiments') runExperiment('overview'); if (id !== 'Anatomy' && anatomyVisible) toggleAnatomy() }} style={{ fontSize: '6.5px' }} className={`group flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 border px-1 py-1.5 text-[7px] font-medium uppercase leading-none tracking-[0.055em] transition-[color,background-color,border-color,box-shadow] duration-300 ${tab === id ? 'border-amber-200/45 bg-amber-200/[0.09] text-white shadow-[inset_0_0_14px_rgba(255,187,92,.055),0_0_12px_rgba(255,177,76,.08)]' : 'border-transparent text-amber-100/42 hover:border-amber-200/14 hover:bg-white/[0.025] hover:text-amber-50'}`}><span className={`flex h-3.5 w-3.5 items-center justify-center transition-colors ${tab === id ? 'text-amber-200 drop-shadow-[0_0_5px_rgba(255,190,95,.45)]' : 'text-amber-100/32 group-hover:text-amber-100/60'}`}><Icon size={10} strokeWidth={1.55} /></span><span className="whitespace-nowrap">{label}</span></button>)}
      <span aria-hidden="true" className="pointer-events-none absolute bottom-0 h-px bg-gradient-to-r from-amber-400/30 via-amber-100 to-amber-400/30 shadow-[0_0_8px_rgba(255,183,82,.78)] transition-[transform,width] duration-[400ms] ease-[cubic-bezier(.22,1,.36,1)]" style={{ left: '2.5%', width: '20.5%', transform: `translateX(${activeTabIndex * 121.95}%)` }} />
      </div>
    </div>
    <div ref={labScrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 text-[11px] [scrollbar-color:rgba(255,183,92,.35)_rgba(255,255,255,.04)]">
      {tab === 'Overview' && <>
        <p className="text-sm leading-7 text-amber-50/74">{body.summary}</p>
        <div className="grid grid-cols-2 gap-2"><div className="border border-amber-100/12 bg-amber-100/[0.025] p-3"><p className="text-[8px] uppercase tracking-[0.18em] text-amber-200/55">Mass</p><p className="mt-2 text-xs text-white">Illustrative model</p></div><div className="border border-amber-100/12 bg-amber-100/[0.025] p-3"><p className="text-[8px] uppercase tracking-[0.18em] text-amber-200/55">Disk temperature</p><p className="mt-2 text-xs text-white">Millions of K</p></div></div>
        <Section title="What You Are Seeing"><p>The dark center represents the event-horizon region. The luminous disk is heated matter outside it; the pale ring highlights the strongest photon-orbit region.</p></Section>
        <Section title="Scale Disclosure"><p className="border-l border-amber-200/40 pl-3">Distances, durations, and object sizes are compressed so relativistic effects remain visible and interactive. Readouts show educational approximations, not a specific measured black hole.</p></Section>
        <Section title="Observatory Modules"><div className="space-y-2">{blackHoleExperiments.map((item) => <button key={item.id} type="button" onClick={() => { setTab('Experiments'); runExperiment(item.id) }} className="w-full border border-amber-100/16 px-3 py-3 text-left transition hover:border-amber-100/42 hover:bg-amber-100/[0.05]"><span className="block text-[10px] uppercase tracking-[0.14em] text-white">{item.title}</span><span className="mt-1 block text-[10px] leading-4 text-amber-100/50">{item.summary}</span></button>)}</div></Section>
      </>}
      {tab === 'Experiments' && <>
        <div className="border border-amber-200/24 bg-amber-200/[0.045] p-4"><p className="text-[8px] uppercase tracking-[0.2em] text-amber-200/62">Active laboratory</p><p className="mt-2 text-sm uppercase tracking-[0.14em] text-white">{activeExperiment?.title ?? 'Select an experiment'}</p><p className="mt-2 text-xs leading-5 text-amber-50/60">{activeExperiment?.summary ?? 'Choose a module below. The scene will update immediately.'}</p></div>
        <div className="space-y-2">{blackHoleExperiments.map((item) => <button key={item.id} type="button" onClick={() => runExperiment(item.id)} className={`flex w-full items-center gap-3 border px-3 py-3 text-left transition ${experiment === item.id ? 'border-amber-100/55 bg-amber-100/10' : 'border-amber-100/14 hover:border-amber-100/36 hover:bg-amber-100/[0.035]'}`}><span className={`flex h-7 w-7 shrink-0 items-center justify-center border ${experiment === item.id ? 'border-amber-100/55 text-white' : 'border-amber-100/16 text-amber-100/45'}`}><Play size={12} /></span><span><span className="block text-[10px] uppercase tracking-[0.14em] text-white">{item.title}</span><span className="mt-1 block text-[9px] leading-4 text-amber-100/48">{item.summary}</span></span></button>)}</div>
        {experiment === 'light-bending' && <><Section title="Photon Outcomes"><div className="space-y-2"><InfoLine label="Dashed line" value="Original path" /><InfoLine label="Colored bundles" value="Bent paths" /><InfoLine label="Aligned source" value="Einstein ring" /><p className="mt-2 text-[11px] leading-5 text-amber-100/58">The GPU thin-lens shader remaps the background source through the lens equation. Near alignment, the stretched images merge into a bright Einstein ring.</p></div></Section><LabRange label="Lens mass" value={lensingSettings.mass} min={1} max={12} step={.1} unit=" billion M☉" onChange={(value) => setLensingSetting('mass', value)} /><LabRange label="Light-source offset" value={lensingSettings.sourcePosition} min={-1.5} max={1.5} step={.01} unit="″" onChange={(value) => setLensingSetting('sourcePosition', value)} /><LabRange label="Observer angle" value={lensingSettings.observerAngle} min={-32} max={32} step={1} unit="°" onChange={(value) => setLensingSetting('observerAngle', value)} /><LabRange label="Deflection strength" value={lensingSettings.strength} min={.15} max={1.35} step={.01} unit="×" onChange={(value) => setLensingSetting('strength', value)} /><LabRange label="Source density" value={lensingSettings.sourceDensity} min={.1} max={1} step={.01} formatValue={(value) => `${Math.round(value * 100)}%`} onChange={(value) => setLensingSetting('sourceDensity', value)} /><LabRange label="Chromatic fringe" value={lensingSettings.chromaticShift} min={0} max={1} step={.01} formatValue={(value) => `${Math.round(value * 100)}%`} onChange={(value) => setLensingSetting('chromaticShift', value)} /><LabRange label="Arc brightness" value={lensingSettings.arcBrightness} min={.2} max={1.2} step={.01} formatValue={(value) => `${Math.round(value * 100)}%`} onChange={(value) => setLensingSetting('arcBrightness', value)} /></>}
        {experiment === 'time-dilation' && <Section title="Clock Comparison"><p>The rotating field rings visualize a steep proper-time gradient. The near-horizon probe clock advances more slowly than the far-field clock using a simplified non-spinning black-hole approximation.</p></Section>}
        {experiment === 'frame-dragging' && <Section title="Rotating Spacetime"><p>Each arrow ring represents a local inertial frame. The inward rise in angular rate is an educational Kerr-inspired visualization of the Lense–Thirring effect.</p></Section>}
        {experiment === 'redshift' && <Section title="Photon Energy"><p>The emitter moves between the far field and near-horizon region. Its outgoing beam shifts from blue-white toward red as the received photon frequency decreases.</p></Section>}
        {experiment === 'infall' && <>
          <Section title="Object Type"><div className="grid grid-cols-3 gap-2">{['asteroid', 'probe', 'fragment'].map((item) => <button key={item} type="button" onClick={() => setInfallType(item)} className={`border px-2 py-2 text-[8px] uppercase tracking-[0.12em] transition ${infallType === item ? 'border-amber-100/55 bg-amber-100/10 text-white' : 'border-amber-100/14 text-amber-100/52 hover:border-amber-100/35'}`}>{item}</button>)}</div></Section>
          <button type="button" onClick={() => runExperiment('infall')} className="flex w-full items-center justify-center gap-2 border border-orange-200/50 bg-orange-200/10 px-3 py-3 text-[10px] uppercase tracking-[0.18em] text-orange-50 transition hover:bg-orange-200/18"><RotateCcw size={13} />Launch / Replay</button>
          <Section title="Visible Sequence"><p>Acceleration increases inward, the live tidal-stretch readout rises, fragments shear into a glowing debris tail, emitted light shifts toward red, and the model disappears after horizon crossing.</p></Section>
        </>}
      </>}
      {tab === 'Accretion' && <>
        <p className="text-sm leading-6 text-amber-50/68">Tune the procedural plasma model. Every control updates the disk shader in real time.</p>
        <LabRange label="Turbulence" value={diskSettings.turbulence} min={0.05} max={1} step={0.01} onChange={(value) => setDiskSetting('turbulence', value)} />
        <LabRange label="Rotation speed" value={diskSettings.rotationSpeed} min={0.15} max={2.4} step={0.05} unit="x" onChange={(value) => setDiskSetting('rotationSpeed', value)} />
        <LabRange label="Temperature" value={diskSettings.temperature} min={0} max={1} step={0.01} onChange={(value) => setDiskSetting('temperature', value)} />
        <LabRange label="Disk thickness" value={diskSettings.thickness} min={0.05} max={1} step={0.01} onChange={(value) => setDiskSetting('thickness', value)} />
        <Section title="Interpretation"><p>Temperature shifts the color ramp from deep red to white-hot. Thickness changes vertical plasma waves; it does not claim a literal geometric scale.</p></Section>
      </>}
      {tab === 'Anatomy' && <>
        <button type="button" onClick={toggleAnatomy} className={`flex w-full items-center justify-center gap-2 border px-3 py-3 text-[10px] uppercase tracking-[0.18em] transition ${anatomyVisible ? 'border-amber-100/60 bg-amber-100/12 text-white' : 'border-amber-100/25 text-amber-100/70 hover:border-amber-100/45'}`}><Sparkles size={13} />Anatomy overlay {anatomyVisible ? 'On' : 'Off'}</button>
        <div className="space-y-2">{blackHoleAnatomy.map(([id, name, description]) => <button key={id} type="button" onClick={() => { if (!anatomyVisible) toggleAnatomy(); setAnatomyFocus(id) }} className={`w-full border px-3 py-3 text-left transition ${anatomyFocus === id ? 'border-amber-100/55 bg-amber-100/10' : 'border-amber-100/14 hover:border-amber-100/35'}`}><span className="block text-[10px] uppercase tracking-[0.15em] text-white">{name}</span><span className="mt-1 block text-[9px] leading-4 text-amber-100/52">{description}</span></button>)}</div>
      </>}
    </div>
    <div className="flex items-center justify-between gap-2 border-t border-amber-100/12 px-3 py-2.5"><div><p className="text-[7px] uppercase tracking-[0.16em] text-amber-100/42">Display scale</p><p className="mt-1 text-[8px] uppercase tracking-[0.11em] text-amber-50/68">Compressed / illustrative</p></div><button type="button" onClick={resetLab} className="flex items-center gap-1.5 border border-amber-100/20 px-2.5 py-1.5 text-[8px] uppercase tracking-[0.12em] text-amber-100/62 transition hover:border-amber-100/42 hover:text-white"><RotateCcw size={11} />Reset Lab</button></div>
  </aside>
}

function DeepSkyObjectPanel({ object }) {
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const infoPanelState = useSolarStore((state) => state.infoPanelState)
  const setInfoPanelState = useSolarStore((state) => state.setInfoPanelState)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const setChatOpen = useSolarStore((state) => state.setChatOpen)
  const queueAiPrompt = useSolarStore((state) => state.queueAiPrompt)

  if (infoPanelState === 'closed') return null
  if (infoPanelState === 'minimized') return <button data-ui-surface type="button" onClick={() => setInfoPanelState('open')} className="pointer-events-auto absolute right-4 top-24 z-30 flex h-11 w-11 items-center justify-center border border-cyan-300/28 bg-[#03070d]/96 text-cyan-50 shadow-[-18px_18px_60px_rgba(0,0,0,.42)] backdrop-blur-xl transition hover:border-cyan-200/60 hover:bg-cyan-300/10" aria-label={`Restore ${object.name} information`}><PanelRightOpen size={17} /></button>

  const suggestions = [
    `What makes ${object.name} scientifically important?`,
    `How did ${object.name} form?`,
    `What would ${object.name} look like up close?`,
  ]
  const focusObject = () => executeSceneTool('focusObject', { id: object.id, objectId: object.id, targetId: object.id })

  return <aside data-ui-surface className="celestial-info-panel pointer-events-auto absolute top-20 z-30 flex h-[calc(100svh-5rem)] flex-col border border-cyan-300/25 bg-[#03070d]/94 text-cyan-50 shadow-[-24px_0_80px_rgba(0,0,0,.48)] backdrop-blur-xl max-md:top-auto max-md:bottom-0 max-md:h-[72svh] max-md:w-full max-md:border-l-0 max-md:border-t">
    <div className="flex items-start justify-between border-b border-cyan-300/14 px-4 py-4">
      <div><p className="text-[9px] uppercase tracking-[0.36em] text-cyan-300/68">Deep-Sky Target</p><h2 className="mt-2 text-2xl font-medium tracking-[0.08em] text-white">{object.name}</h2><p className="mt-1 text-[9px] uppercase tracking-[0.2em] text-cyan-200/62">{object.catalogName} · {object.typeLabel}</p></div>
      <div className="flex gap-2"><button type="button" onClick={() => setInfoPanelState('minimized')} className="border border-cyan-300/18 p-2 text-cyan-100/70 transition hover:border-cyan-200/50 hover:text-white" aria-label={`Minimize ${object.name} information`}><Minus size={16} /></button><button type="button" onClick={() => { setInfoPanelState('closed'); clearSelection() }} className="border border-cyan-300/18 p-2 text-cyan-100/70 transition hover:border-cyan-200/50 hover:text-white" aria-label={`Close ${object.name} information`}><X size={16} /></button></div>
    </div>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
      <p className="text-[13px] leading-6 text-cyan-50/74">{object.description}</p>
      <section><h3 className="mb-2 text-[10px] uppercase tracking-[0.24em] text-cyan-300/68">Observation Data</h3><InfoLine label="Catalog" value={object.catalogName} /><InfoLine label="Classification" value={object.typeLabel} /><InfoLine label="Distance" value={`${object.distanceLy.toLocaleString()} light-years`} /><InfoLine label="Map position" value="Galactic region" /></section>
      {object.associations?.length > 0 && <Section title="Associated Structure"><ul className="space-y-1 border-l border-cyan-300/35 pl-3">{object.associations.map((association) => <li key={association}>{association}</li>)}</ul></Section>}
      <Section title="What To Notice"><p>{object.fact}</p></Section>
      <Section title="Visualization"><p className="border-l border-cyan-300/35 pl-3">The camera is focused on this object&apos;s own catalog position. Its rendered size and density are enlarged for inspection.</p></Section>
      <Section title="Navigation"><button type="button" onClick={focusObject} className="w-full border border-cyan-300/28 px-3 py-2 text-[9px] uppercase tracking-[0.14em] text-cyan-100/80 transition hover:bg-cyan-300/10">Refocus Target</button></Section>
      <Section title="Ask About This Target"><div className="space-y-2">{suggestions.map((question) => <QuestionButton key={question} question={question} onAsk={(nextQuestion) => { queueAiPrompt({ objectId: object.id, question: nextQuestion }); setChatOpen(true) }} />)}</div></Section>
    </div>
    <div className="border-t border-cyan-300/12 p-4"><button type="button" onClick={() => setChatOpen(!chatOpen)} className="flex w-full items-center justify-center gap-2 border border-cyan-300/45 bg-cyan-300/10 px-3 py-2.5 text-[11px] uppercase tracking-[0.2em] text-cyan-50 transition hover:bg-cyan-300/18"><Bot size={14} />Ask AI</button></div>
  </aside>
}

export function StatPanel() {
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectedDeepSkyObjectId = useSolarStore((state) => state.selectedDeepSkyObjectId)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const setChatOpen = useSolarStore((state) => state.setChatOpen)
  const queueAiPrompt = useSolarStore((state) => state.queueAiPrompt)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const structureBodyName = useSolarStore((state) => state.structureBodyName)
  const structureSelectedLayer = useSolarStore((state) => state.structureSelectedLayer)
  const openStructureMode = useSolarStore((state) => state.openStructureMode)
  const closeStructureMode = useSolarStore((state) => state.closeStructureMode)
  const setStructureSelectedLayer = useSolarStore((state) => state.setStructureSelectedLayer)
  const toggleStructureLabels = useSolarStore((state) => state.toggleStructureLabels)
  const toggleStructureAutoRotate = useSolarStore((state) => state.toggleStructureAutoRotate)
  const resetStructureView = useSolarStore((state) => state.resetStructureView)
  const distanceUnit = useSolarStore((state) => state.distanceUnit)
  const currentDateMs = useSolarStore((state) => state.currentDateMs)
  const body = selectedName ? (explorerMode === 'stars'
    ? explorerStars.find((star) => star.name === selectedName)
    : explorerMode === 'deep-space'
      ? [blackHoleData, ...deepSpaceBodies].find((candidate) => candidate.name === selectedName)
      : selectedName === 'Sun' ? sunData : [...planets, ...majorMoons, ...missionObjects].find((planet) => planet.name === selectedName)) : null
  const infoPanelState = useSolarStore((state) => state.infoPanelState)
  const setInfoPanelState = useSolarStore((state) => state.setInfoPanelState)
  const detailsScrollRef = useRef(null)
  const profile = useMemo(() => (body ? profileFor(body) : null), [body])
  const structureConfig = useMemo(() => (body ? getInteriorConfig(body.name) : null), [body])
  const structureOpenForBody = structureModeOpen && structureBodyName === body?.name
  const missionDistance = useMemo(() => body?.type === 'spacecraft'
    ? measureObjects(getSceneObject('earth'), getSceneObject(body.id), currentDateMs, getSceneObject)
    : null, [body, currentDateMs])
  const selectedStructureLayer = useMemo(() => structureConfig?.layers.find((layer) => layer.id === structureSelectedLayer) ?? null, [structureConfig, structureSelectedLayer])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      if (event.key === 'Escape') {
        if (structureOpenForBody) closeStructureMode()
        else clearSelection()
      }
      if (!structureOpenForBody) return
      if (event.key.toLowerCase() === 'l') toggleStructureLabels()
      if (event.key.toLowerCase() === 'r') resetStructureView()
      if (event.code === 'Space') {
        event.preventDefault()
        toggleStructureAutoRotate()
      }
      const layerIndex = Number(event.key) - 1
      if (Number.isInteger(layerIndex) && layerIndex >= 0 && layerIndex < structureConfig?.layers.length) {
        setStructureSelectedLayer(structureConfig.layers[layerIndex].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [clearSelection, closeStructureMode, resetStructureView, setStructureSelectedLayer, structureConfig, structureOpenForBody, toggleStructureAutoRotate, toggleStructureLabels])

  useEffect(() => {
    if (selectedName) setInfoPanelState('open')
  }, [selectedName, setInfoPanelState])

  useEffect(() => {
    detailsScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [selectedName, structureOpenForBody])

  const deepSkyObject = deepSkyObjectById[selectedDeepSkyObjectId]
  if (deepSkyObject) return <DeepSkyObjectPanel object={deepSkyObject} />
  if (!body || !profile || infoPanelState === 'closed') return null
  if (explorerMode === 'stars' && body.isStar) return <StarObservatoryPanel star={body} />
  if (explorerMode === 'deep-space' && body.objectType === 'black-hole') return <BlackHoleLabPanel body={body} />

  if (infoPanelState === 'minimized') return <button data-ui-surface type="button" onClick={() => setInfoPanelState('open')} className="pointer-events-auto absolute right-4 top-24 z-30 flex h-11 w-11 items-center justify-center border border-cyan-300/28 bg-[#03070d]/96 text-cyan-50 shadow-[-18px_18px_60px_rgba(0,0,0,.38)] backdrop-blur-xl transition hover:border-cyan-200/60 hover:bg-cyan-300/10" aria-label={`Restore ${body.name} information`}><PanelRightOpen size={16} /></button>

  const structureQuestions = selectedStructureLayer
    ? [`What is ${selectedStructureLayer.name} made of?`, 'How do scientists know this layer exists?', `Compare ${selectedStructureLayer.name} to Earths equivalent.`, "Explain this layer like I'm 10."]
    : []
  const suggestedQuestions = [...new Set([...structureQuestions, ...generalQuestions, ...(body.suggestions ?? [])])].slice(0, 8)

  function askAi(nextQuestion) {
    const prompt = nextQuestion.trim()
    if (!prompt) return
    queueAiPrompt({ objectId: body.id ?? body.name, question: prompt })
  }

  return (
    <aside
      data-ui-surface
      className="celestial-info-panel pointer-events-auto absolute top-20 z-30 flex h-[calc(100svh-5rem)] border border-cyan-300/25 bg-[#03070d]/92 text-cyan-50 shadow-[-24px_0_80px_rgba(0,0,0,.42)] backdrop-blur-xl transition-[right,transform,opacity] duration-500 ease-[cubic-bezier(.2,.85,.2,1)] max-md:top-auto max-md:bottom-0 max-md:h-[72svh] max-md:w-full max-md:border-l-0 max-md:border-t"
    >
      <div className="flex h-full min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between border-b border-cyan-300/12 px-4 py-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.42em] text-cyan-300/85">Focus</p>
            <h2 className="mt-2 text-3xl font-medium tracking-[0.1em] text-white">{body.name}</h2>
            <p className="mt-1 text-[11px] uppercase tracking-[0.34em] text-cyan-300/80">{body.type}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setInfoPanelState('minimized')} className="border border-cyan-300/18 p-2 text-cyan-200/75 transition hover:border-cyan-300/50 hover:text-white" aria-label="Minimize information panel"><Minus size={17} /></button>
            <button type="button" onClick={() => { setInfoPanelState('closed'); clearSelection() }} className="border border-cyan-300/18 p-2 text-cyan-200/75 transition hover:border-cyan-300/50 hover:text-white" aria-label="Back to solar system"><X size={17} /></button>
          </div>
        </div>
        {structureConfig && (
          <div className="border-b border-cyan-300/25 bg-cyan-300/[0.075] px-4 py-2.5 shadow-[0_12px_26px_rgba(0,0,0,.16)]">
            <button
              type="button"
              onClick={() => structureOpenForBody ? closeStructureMode() : openStructureMode(body.name)}
              data-testid="internal-cutaway-toggle"
              aria-pressed={structureOpenForBody}
              className={`flex w-full items-center justify-center gap-2 border px-3 py-2.5 text-[11px] uppercase tracking-[0.17em] transition ${
                structureOpenForBody ? 'border-amber-200/55 bg-amber-200/12 text-amber-100 shadow-[0_0_30px_rgba(251,191,36,.08)] hover:bg-amber-200/18' : 'border-cyan-200/80 bg-cyan-300/20 text-cyan-50 shadow-[0_0_30px_rgba(79,216,255,.2)] hover:bg-cyan-300/28'
              }`}
            >
              <Sparkles size={14} />
              {structureOpenForBody ? 'Close Internal Cutaway' : 'Open Internal Cutaway'}
            </button>
          </div>
        )}

        <div className="border-b border-cyan-300/16 px-4 py-2.5"><SkyFromHereButton object={body} /></div>

        <div ref={detailsScrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 [scrollbar-color:rgba(79,216,255,.35)_rgba(255,255,255,.05)]">
          {structureConfig && structureOpenForBody && <StructureExplorerPanel body={body} config={structureConfig} />}
          <p className="text-[13px] leading-6 text-white/72">{profile.intro}</p>

          <section>
            <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.28em] text-cyan-300/70">At a Glance</h3>
            <InfoLine label="Radius" value={Number.isFinite(Number(String(body.radiusKm).replace(/,/g, ''))) ? formatDistanceKm(Number(String(body.radiusKm).replace(/,/g, '')), distanceUnit, { compact: false }) : String(body.radiusKm)} />
            {body.type === 'spacecraft' && <InfoLine label="Earth distance" value={missionDistance?.available ? formatDistanceKm(missionDistance.distanceKm, distanceUnit) : (missionDistance?.message ?? 'Unavailable for this date')} />}
            {body.type === 'spacecraft' && <InfoLine label="Distance basis" value={missionDistance?.available ? (missionDistance.reconstructed ? 'Ephemeris + modeled reference-body position' : 'Ephemeris-backed') : 'Outside supported data range'} />}
            <InfoLine label="Mass" value={body.mass} />
            <InfoLine label="Gravity" value={body.gravity} />
            <InfoLine label="Avg Temp" value={body.avgTemp} />
            <InfoLine label="Moons" value={body.moonCount} />
          </section>

          {body.type !== 'spacecraft' && <SolarObjectLab body={body} />}

          <Section title="Physical">
            <ul className="space-y-1">{profile.physical.map((item) => <li key={item}>{item}</li>)}</ul>
          </Section>
          <Section title="Orbit">
            <ul className="space-y-1">
              <li>Orbital period: {body.orbitalPeriod}</li>
              {Number.isFinite(body.semiMajorAxisAu) && <li>Mean distance from Sun: {formatDistanceKm(body.semiMajorAxisAu * 149_597_870.7, distanceUnit)}</li>}
              {profile.orbit.filter((item) => !Number.isFinite(body.semiMajorAxisAu) || !item.startsWith('Distance from Sun:')).map((item) => <li key={item}>{item}</li>)}
            </ul>
          </Section>
          <Section title="Environment">
            <ul className="space-y-1">
              {profile.environment.map((item) => <li key={item}>{item}</li>)}
              <li>Moons: {body.moonCount}</li>
            </ul>
          </Section>
          <Section title="Composition">{profile.composition}</Section>
          {planetaryLifecycle[body.name] && (
            <Section title="Lifecycle">
              <div className="space-y-3">
                <InfoLine label="Estimated age" value={planetaryLifecycle[body.name].age} />
                <InfoLine label="Current stage" value={planetaryLifecycle[body.name].stage} />
                <InfoLine label="Timescale" value={planetaryLifecycle[body.name].timescale} />
                <InfoLine label="Future" value={planetaryLifecycle[body.name].future} />
                <p className="border-l border-amber-200/35 pl-3 text-xs leading-5 text-amber-100/65">
                  Planetary timescales are approximate educational estimates; formation and future evolution vary by model.
                </p>
              </div>
            </Section>
          )}
          <Section title="Internal Structure">
            <div className="space-y-3">
              <p>{profile.structure}</p>
              {structureConfig && <p className="text-xs uppercase tracking-[0.16em] text-cyan-100/48">Use the highlighted control above to inspect the modeled layers.</p>}
            </div>
          </Section>
          <Section title="Interesting Facts">
            <ul className="space-y-2 border-l border-cyan-300/35 pl-4">
              {body.funFacts.map((fact) => <li key={fact}>{fact}</li>)}
            </ul>
          </Section>
          <Section title="Historical Missions">{profile.missions}</Section>
          <Section title="Future Missions">{profile.future}</Section>
          <Section title="Nearby Celestial Bodies">{profile.nearby}</Section>
          <Section title="Suggested Questions">
            <div className="space-y-2">
              {suggestedQuestions.map((item) => <QuestionButton key={item} question={item} onAsk={askAi} />)}
            </div>
          </Section>
        </div>

        <div className="border-t border-cyan-300/12 p-3">
          <button
            type="button"
            onClick={() => setChatOpen(!chatOpen)}
            className="flex w-full items-center justify-center gap-2 border border-cyan-300/55 bg-cyan-300/12 px-3 py-2 text-[10px] uppercase tracking-[0.18em] text-cyan-50 transition hover:bg-cyan-300/20"
          >
            <Bot size={13} />
            Ask AI
          </button>
        </div>
      </div>
    </aside>
  )
}

export function ChatPanel() {
  const chatOpen = useSolarStore((state) => state.chatOpen)
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectedObjectId = useSolarStore((state) => state.selectedObjectId)
  const selectedConstellationId = useSolarStore((state) => state.selectedConstellationId)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const setChatOpen = useSolarStore((state) => state.setChatOpen)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const selectedLayer = useSolarStore((state) => state.structureSelectedLayer)
  const selectedDeepSkyObjectId = useSolarStore((state) => state.selectedDeepSkyObjectId)
  const assistantObjectId = selectedDeepSkyObjectId ?? selectedConstellationId ?? selectedObjectId ?? selectedName ?? (explorerMode === 'deep-space' ? blackHoleData.id : null)
  const assistantObject = getSceneObject(assistantObjectId)
  const assistantSuggestions = Array.isArray(assistantObject?.raw?.suggestions) ? assistantObject.raw.suggestions : []
  const star = explorerMode === 'stars' ? explorerStars.find((item) => item.name === selectedName) : null
  const suggestions = explorerMode === 'deep-space'
    ? assistantSuggestions
    : [...generalQuestions, ...(star?.suggestions ?? []), 'Explain this with visualization']
  return <aside
    data-ui-surface
    data-open={chatOpen}
    aria-hidden={!chatOpen}
    inert={!chatOpen ? '' : undefined}
    className="ai-assistant-panel absolute top-20 z-40 h-[calc(100svh-5rem)] border-l border-cyan-300/25 bg-[#03070d]/96 text-cyan-50 shadow-[-24px_0_80px_rgba(0,0,0,.52)] backdrop-blur-2xl"
  >
    <ConnectedAiChatPanel objectId={assistantObjectId} currentView={explorerMode === 'stars' ? 'star-observatory' : explorerMode === 'deep-space' ? 'deep-space-observatory' : structureModeOpen ? 'internal-structure' : selectedConstellationId ? 'celestial-navigation' : 'system-overview'} selectedLayer={selectedLayer} suggestions={suggestions} onClose={() => setChatOpen(false)} />
  </aside>
}

const solarTourStops = [
  { name: 'Sun', title: 'Solar anchor', narration: 'The Sun is the systems fusion-powered anchor, illuminating every orbital path in this compressed navigation view.' },
  { name: 'Mercury', title: 'Inner frontier', narration: 'Mercury races through the hottest, fastest orbit, where sunlight and shadow make extreme conditions side by side.' },
  { name: 'Earth', title: 'Ocean world', narration: 'Earth is presented with its atmosphere, cloud layer, and Moon: a small living world in a wide system.' },
  { name: 'Mars', title: 'Rust-red neighbor', narration: 'Mars records a geological story of volcanic plains, ancient water, and a thin modern atmosphere.' },
  { preset: 'asteroid', title: 'Asteroid belt', narration: 'This is a volumetric field of rock and ice fragments between the inner worlds and the gas giants, shown at an educational density.' },
  { name: 'Jupiter', title: 'Giant guardian', narration: 'Jupiter brings the scale of the outer system into view, along with a family of remarkable major moons.' },
  { name: 'Saturn', title: 'Ring system', narration: 'Saturns ice-rich rings turn orbital mechanics into one of the solar systems clearest visual signatures.' },
  { name: 'Neptune', title: 'Deep frontier', narration: 'Neptune closes the route with deep blue weather, distant moons, and the edge of the familiar planetary system.' },
]

export function SolarGuidedTour() {
  const solarTourStep = useSolarStore((state) => state.solarTourStep)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setSolarTourStep = useSolarStore((state) => state.setSolarTourStep)
  const stopSolarTour = useSolarStore((state) => state.stopSolarTour)
  const clearSelection = useSolarStore((state) => state.clearSelection)
  const setCameraPreset = useSolarStore((state) => state.setCameraPreset)

  useEffect(() => {
    if (solarTourStep < 0) return undefined
    const stop = solarTourStops[solarTourStep]
    if (!stop) {
      clearSelection()
      stopSolarTour()
      return undefined
    }
    if (stop.name) selectBody(stop.name)
    if (stop.preset) setCameraPreset(stop.preset)
    const timer = window.setTimeout(() => setSolarTourStep(solarTourStep + 1), 6500)
    return () => window.clearTimeout(timer)
  }, [clearSelection, selectBody, setCameraPreset, setSolarTourStep, solarTourStep, stopSolarTour])

  if (solarTourStep < 0 || !solarTourStops[solarTourStep]) return null
  const stop = solarTourStops[solarTourStep]
  return (
    <div className="pointer-events-auto absolute left-1/2 top-28 z-40 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 border border-amber-200/30 bg-[#071015]/90 px-4 py-3 text-cyan-50 shadow-[0_0_30px_rgba(255,188,86,.08)] backdrop-blur-xl">
      <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] uppercase tracking-[0.28em] text-amber-100/80">Guided Solar Tour {solarTourStep + 1}/{solarTourStops.length}</p><p className="mt-1 text-sm uppercase tracking-[0.16em] text-white">{stop.title}</p></div><button type="button" onClick={stopSolarTour} className="border border-amber-100/28 px-2 py-1 text-[9px] uppercase tracking-[0.14em] text-amber-100/80 transition hover:bg-amber-100/10">Exit</button></div>
      <p className="mt-2 text-xs leading-5 text-cyan-50/70">{stop.narration}</p>
    </div>
  )
}

export function ConstellationInfoPanel() {
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const selectedConstellationId = useSolarStore((state) => state.selectedConstellationId)
  const selectConstellation = useSolarStore((state) => state.selectConstellation)
  const constellationLabelsVisible = useSolarStore((state) => state.constellationLabelsVisible)
  const constellationLinesVisible = useSolarStore((state) => state.constellationLinesVisible)
  const toggleConstellationLabels = useSolarStore((state) => state.toggleConstellationLabels)
  const toggleConstellationLines = useSolarStore((state) => state.toggleConstellationLines)
  const constellation = constellationById[selectedConstellationId]

  if (!['solar', 'stars'].includes(explorerMode) || !constellation) return null

  return (
    <aside className="pointer-events-auto absolute right-4 top-24 z-20 hidden w-[min(336px,calc(100vw-2rem))] border border-cyan-300/28 bg-[#03070d]/94 p-4 text-cyan-50 shadow-[-18px_18px_70px_rgba(0,0,0,.4)] backdrop-blur-xl lg:block">
      <div className="flex items-start justify-between border-b border-cyan-300/18 pb-5">
        <div>
          <p className="text-[10px] uppercase tracking-[0.38em] text-cyan-300/85">Celestial Navigation</p>
          <h2 className="mt-2 text-2xl tracking-[0.12em] text-white">{constellation.name}</h2>
          <p className="mt-2 text-[10px] uppercase tracking-[0.24em] text-cyan-100/56">J2000 equatorial sky guide</p>
        </div>
        <button type="button" onClick={() => selectConstellation(null)} className="border border-cyan-300/20 p-2 text-cyan-200/70 transition hover:border-cyan-300/55 hover:text-white" aria-label="Close constellation information"><X size={15} /></button>
      </div>
      <div className="space-y-4 pt-4 text-[13px] leading-6 text-cyan-50/78">
        <div className="grid grid-cols-2 gap-3 border border-cyan-300/14 bg-cyan-300/[0.035] p-3">
          <div><p className="text-[10px] uppercase tracking-[0.2em] text-cyan-300/65">Brightest star</p><p className="mt-1 text-cyan-50">{constellation.brightestStar}</p></div>
          <div><p className="text-[10px] uppercase tracking-[0.2em] text-cyan-300/65">Sky region</p><p className="mt-1 text-cyan-50">{constellation.region}</p></div>
          <div><p className="text-[10px] uppercase tracking-[0.2em] text-cyan-300/65">Navigation nodes</p><p className="mt-1 text-cyan-50">{constellation.nodes.length}</p></div>
          <div><p className="text-[10px] uppercase tracking-[0.2em] text-cyan-300/65">Connections</p><p className="mt-1 text-cyan-50">{constellation.connections.length}</p></div>
        </div>
        <section className="border-l border-cyan-300/45 pl-4"><p className="text-[10px] uppercase tracking-[0.23em] text-cyan-300/70">Overview</p><p className="mt-2">{constellation.summary}</p></section>
        <section className="space-y-2"><p className="text-[10px] uppercase tracking-[0.23em] text-cyan-300/70">Guide stars</p><p className="text-xs leading-5 text-cyan-50/72">{constellation.nodes.map((node) => node.name).join(' · ')}</p></section>
        <section className="space-y-2"><p className="text-[10px] uppercase tracking-[0.23em] text-cyan-300/70">Overlay context</p><InfoLine label="Reference frame" value="Equatorial J2000" /><InfoLine label="Coordinates" value="Right ascension / declination" /><InfoLine label="Projection" value="Unit celestial sphere" /></section>
        <section className="border-l border-amber-200/40 pl-3 text-xs leading-5 text-amber-100/75"><p className="font-medium uppercase tracking-[0.18em]">How to read this</p><p className="mt-1">The small white-cyan points are the named stars joined by this outline. The large colored spheres belong to the separate logarithmic 3-D distance map, so they do not occupy the same screen position.</p></section>
        <div className="grid grid-cols-2 gap-2 border-t border-cyan-300/14 pt-4 text-[10px] uppercase tracking-[0.16em]">
          <button type="button" onClick={toggleConstellationLabels} className="border border-cyan-300/28 px-3 py-2.5 text-cyan-100/80 transition hover:bg-cyan-300/10">Labels {constellationLabelsVisible ? 'On' : 'Off'}</button>
          <button type="button" onClick={toggleConstellationLines} className="border border-cyan-300/28 px-3 py-2.5 text-cyan-100/80 transition hover:bg-cyan-300/10">Lines {constellationLinesVisible ? 'On' : 'Off'}</button>
        </div>
      </div>
    </aside>
  )
}

export function MiniMap() {
  const selectBody = useSolarStore((state) => state.selectBody)
  const selectedName = useSolarStore((state) => state.selectedName)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const setExplorerMode = useSolarStore((state) => state.setExplorerMode)
  const celestialOverlayVisible = useSolarStore((state) => state.celestialOverlayVisible)
  const constellationLinesVisible = useSolarStore((state) => state.constellationLinesVisible)
  const constellationLabelsVisible = useSolarStore((state) => state.constellationLabelsVisible)
  const famousObjectLabelsVisible = useSolarStore((state) => state.famousObjectLabelsVisible)
  const navigationGridVisible = useSolarStore((state) => state.navigationGridVisible)
  const toggleCelestialOverlay = useSolarStore((state) => state.toggleCelestialOverlay)
  const toggleConstellationLines = useSolarStore((state) => state.toggleConstellationLines)
  const toggleConstellationLabels = useSolarStore((state) => state.toggleConstellationLabels)
  const toggleFamousObjectLabels = useSolarStore((state) => state.toggleFamousObjectLabels)
  const toggleNavigationGrid = useSolarStore((state) => state.toggleNavigationGrid)
  const catalogExpanded = useSolarStore((state) => state.catalogExpanded)
  const setCatalogExpanded = useSolarStore((state) => state.setCatalogExpanded)
  const clearSelection = useSolarStore((state) => state.clearSelection)
  if (explorerMode === 'stars') return <StarCatalog />
  if (explorerMode !== 'solar') return null
  const catalogSections = [
    { label: 'Star', bodies: [sunData] },
    { label: 'Rocky Planets', bodies: planets.filter((planet) => ['Mercury', 'Venus', 'Earth', 'Mars'].includes(planet.name)) },
    { label: 'Gas Giants', bodies: planets.filter((planet) => ['Jupiter', 'Saturn'].includes(planet.name)) },
    { label: 'Ice Giants', bodies: planets.filter((planet) => ['Uranus', 'Neptune'].includes(planet.name)) },
  ]
  const moonsFor = (bodyName) => majorMoons.filter((moon) => moon.parentName === bodyName)

  return (
    <div data-ui-surface data-solar-catalog-density="compact" data-solar-catalog={catalogExpanded ? 'expanded' : 'docked'} onPointerDown={(event) => event.stopPropagation()} onWheel={(event) => event.stopPropagation()} className={`pointer-events-auto absolute left-4 top-32 z-10 hidden max-h-[calc(100svh-9rem)] overflow-y-auto border border-cyan-300/18 bg-black/20 p-2.5 text-[9px] uppercase tracking-[0.14em] text-cyan-100/50 backdrop-blur transition-[width] duration-300 ease-out [scrollbar-color:rgba(79,216,255,.35)_rgba(255,255,255,.04)] md:block ${catalogExpanded ? 'w-52' : 'w-[52px]'}`}>
      <div className="mb-2 flex items-center justify-between">
        {catalogExpanded && <span>Planet Catalog</span>}
        {catalogExpanded ? <div className="ml-auto flex items-center gap-1"><button type="button" onClick={() => { clearSelection(); setCatalogExpanded(false) }} className="p-1 text-cyan-200/65 transition hover:text-cyan-50" aria-label="Close planet catalog"><X size={14} /></button><button type="button" onClick={() => setCatalogExpanded(false)} className="p-1 text-cyan-200/65 transition hover:text-cyan-50" aria-label="Collapse planet catalog"><Minus size={15} /></button></div> : <button type="button" onClick={() => setCatalogExpanded(true)} title="Open Planet Catalog" className="mx-auto flex h-7 w-7 items-center justify-center p-0 text-cyan-200/65 transition hover:text-cyan-50" aria-label="Expand planet catalog"><Plus size={16} /></button>}
      </div>
      {catalogExpanded && <div className="space-y-1.5">
        {catalogSections.map((section) => (
          <div key={section.label}>
            <p className="mb-0.5 text-[7px] tracking-[0.2em] text-cyan-300/65">{section.label}</p>
            {section.bodies.map((body) => (
              <div key={body.name}>
                <button type="button" onMouseEnter={() => setHoveredName(body.name)} onMouseLeave={() => setHoveredName(null)} onClick={() => selectBody(body.name)} onDoubleClick={() => selectBody(body.name)} className={`w-full border px-1.5 py-1 text-left transition ${selectedName === body.name ? 'border-cyan-300/52 bg-cyan-300/12 text-cyan-50' : 'border-transparent hover:border-cyan-300/24 hover:bg-cyan-300/8 hover:text-cyan-50'}`}>
                  <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: body.color }} /><strong className="font-medium tracking-[0.09em]">{body.name}</strong></span>
                  <span className="mt-0.5 block pl-3 text-[7px] leading-3 normal-case tracking-normal text-cyan-100/48">{body.type}{body.name === 'Sun' ? '' : ` / ${body.semiMajorAxisAu.toFixed(2)} AU`}</span>
                </button>
                {moonsFor(body.name).filter((moon) => !['Phobos', 'Deimos'].includes(moon.name)).map((moon) => (
                  <button key={moon.name} type="button" onMouseEnter={() => setHoveredName(moon.name)} onMouseLeave={() => setHoveredName(null)} onClick={() => selectBody(moon.name)} className={`ml-3 flex w-[calc(100%-0.75rem)] items-center gap-1.5 border-l border-cyan-300/20 px-1.5 py-0.5 text-left text-[8px] normal-case tracking-normal transition ${selectedName === moon.name ? 'bg-cyan-300/10 text-cyan-50' : 'text-cyan-100/55 hover:bg-cyan-300/8 hover:text-cyan-50'}`}>
                    <span className="text-cyan-300/65">L-</span><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: moon.color }} /><span>{moon.name}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>}
      {catalogExpanded && <><button
        type="button"
        onClick={() => setExplorerMode(explorerMode === 'stars' ? 'solar' : 'stars')}
        className="mt-3 w-full border-t border-cyan-300/15 pt-2 text-left text-cyan-300/70 transition hover:text-cyan-50"
      >
        {explorerMode === 'stars' ? 'Return Solar System' : 'Open Star Explorer'}
      </button>
      <div className="mt-3 border-t border-cyan-300/15 pt-3">
        <p className="mb-1.5 text-[7px] tracking-[0.2em] text-cyan-300/60">VIEW LAYERS</p>
        <div className="grid grid-cols-2 gap-1 text-[7px] tracking-[0.1em]">
          <button type="button" onClick={toggleCelestialOverlay} className={`border px-1.5 py-1 text-left transition ${celestialOverlayVisible ? 'border-cyan-300/38 bg-cyan-300/10 text-cyan-50' : 'border-white/10 text-cyan-100/40'}`}>Overlay {celestialOverlayVisible ? 'ON' : 'OFF'}</button>
          <button type="button" onClick={toggleConstellationLines} className={`border px-1.5 py-1 text-left transition ${constellationLinesVisible ? 'border-cyan-300/38 bg-cyan-300/10 text-cyan-50' : 'border-white/10 text-cyan-100/40'}`}>Lines {constellationLinesVisible ? 'ON' : 'OFF'}</button>
          <button type="button" onClick={toggleConstellationLabels} className={`border px-1.5 py-1 text-left transition ${constellationLabelsVisible ? 'border-cyan-300/38 bg-cyan-300/10 text-cyan-50' : 'border-white/10 text-cyan-100/40'}`}>Labels {constellationLabelsVisible ? 'ON' : 'OFF'}</button>
          <button type="button" onClick={toggleNavigationGrid} className={`border px-1.5 py-1 text-left transition ${navigationGridVisible ? 'border-cyan-300/38 bg-cyan-300/10 text-cyan-50' : 'border-white/10 text-cyan-100/40'}`}>Grid {navigationGridVisible ? 'ON' : 'OFF'}</button>
          <button type="button" onClick={toggleFamousObjectLabels} className={`col-span-2 border px-1.5 py-1 text-left transition ${famousObjectLabelsVisible ? 'border-cyan-300/38 bg-cyan-300/10 text-cyan-50' : 'border-white/10 text-cyan-100/40'}`}>Famous Labels {famousObjectLabelsVisible ? 'ON' : 'OFF'}</button>
        </div>
      </div></>}
    </div>
  )
}
