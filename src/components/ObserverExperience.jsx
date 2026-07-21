import { Html, Line, useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Compass, Crosshair, Eye, EyeOff, Mountain, Rocket, Ruler, Volume2, VolumeX, Waypoints, X } from 'lucide-react'
import * as THREE from 'three'
import { observerLocationById, observerTravelDestinations, SKY_OBSERVER_PRESETS } from '../data/observerLocations'
import { featuredStars, resolveStar } from '../data/stellarCatalog'
import { observerConstellations, observerGuideStars } from '../data/observerConstellations'
import { useSolarStore } from '../store/useSolarStore'
import { DistanceUnitToggle } from './DistanceUnitToggle'
import { formatDistanceKm } from '../systems/units/distanceUnits.js'
import { formatDuration } from '../systems/sceneTools/measurementMath.js'
import { earthSkyDirection, lunarSkyDirection, observerDateTimeMs, starSkyDirection } from '../systems/astronomy/observerSky.js'
import { angularSeparationDegrees, fullMoonWidthsForAngle } from '../systems/astronomy/angularSeparation.js'

const DEG = Math.PI / 180
const AU_KM = 149_597_870.7
const LIGHT_YEAR_KM = 9.4607304725808e12
const SURFACE_HORIZON_CLEARANCE_DEG = 1.25
const CELESTIAL_RADIUS_KM = {
  Sun: 696340, Mercury: 2439.7, Venus: 6051.8, Earth: 6371, Moon: 1737.4, Mars: 3389.5,
  Jupiter: 69911, Saturn: 58232, Uranus: 25362, Neptune: 24622, Phobos: 11.267, Deimos: 6.2,
  Io: 1821.6, Europa: 1560.8, Ganymede: 2634.1, Titan: 2574.7, Rhea: 763.8, Triton: 1353.4,
  'TRAPPIST-1': 83480, 'Alpha Centauri A': 852350, 'Alpha Centauri B': 602000, 'Proxima Centauri': 107280,
  'Sirius A': 1190000, 'Sirius B': 5800,
}
const premiumSkyboxUrls = [
  new URL('../assets/textures/skybox-2k/right.png', import.meta.url).href,
  new URL('../assets/textures/skybox-2k/left.png', import.meta.url).href,
  new URL('../assets/textures/skybox-2k/top.png', import.meta.url).href,
  new URL('../assets/textures/skybox-2k/bottom.png', import.meta.url).href,
  new URL('../assets/textures/skybox-2k/front.png', import.meta.url).href,
  new URL('../assets/textures/skybox-2k/back.png', import.meta.url).href,
]
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const OBSERVER_FIELD_TILT_AXIS = new THREE.Vector3(0, 0, 1)
const OBSERVER_FIELD_NEUTRAL_COLOR = new THREE.Color('#dce7f2')
const seeded = (value) => {
  const x = Math.sin(value * 128.731 + 19.17) * 43758.5453
  return x - Math.floor(x)
}
const hashText = (value) => [...value].reduce((sum, character) => sum + character.charCodeAt(0) * 17, 31)

function sphericalPosition(azimuthDeg, altitudeDeg, radius = 64) {
  const azimuth = azimuthDeg * DEG
  const altitude = altitudeDeg * DEG
  const horizontal = Math.cos(altitude) * radius
  return new THREE.Vector3(Math.sin(azimuth) * horizontal, Math.sin(altitude) * radius, -Math.cos(azimuth) * horizontal)
}

function catalogVectorLightYears(star) {
  if (!star?.distanceLightYears) return new THREE.Vector3(0, 0, 0)
  const ra = star.rightAscensionDeg * DEG
  const dec = star.declinationDeg * DEG
  return new THREE.Vector3(
    star.distanceLightYears * Math.cos(dec) * Math.cos(ra),
    star.distanceLightYears * Math.sin(dec),
    star.distanceLightYears * Math.cos(dec) * Math.sin(ra),
  )
}

function fallbackBodySkyPosition(body, timeOfDay, dateMs = Date.now(), radius = 54) {
  if (body.locked) return sphericalPosition(body.azimuthDeg, body.altitudeDeg, radius)
  const dayAngle = ((timeOfDay - 6) / 24) * Math.PI * 2
  const speed = body.orbitSpeed ?? 1
  const orbitalPhase = body.periodDays
    ? ((dateMs - Date.parse('2000-01-01T12:00:00Z')) / 86_400_000 / body.periodDays) * Math.PI * 2 + (body.phaseOffsetDeg ?? 0) * DEG
    : 0
  const altitude = body.kind === 'star' && body.altitudeAmplitudeDeg
    ? -7 + Math.sin(dayAngle) * body.altitudeAmplitudeDeg
    : body.altitudeDeg + Math.sin(dayAngle * speed + body.azimuthDeg * DEG + orbitalPhase) * Math.min(24, 8 + speed * 8)
  const azimuth = body.azimuthDeg + (timeOfDay - 12) * 15 * speed + orbitalPhase / DEG
  return sphericalPosition(azimuth, clamp(altitude, -18, 84), radius)
}

function bodySkyData(body, location, timeOfDay, dateMs = Date.now(), radius = 54) {
  const direction = location.directionModel === 'earth-topocentric'
    ? earthSkyDirection(body.name, dateMs, timeOfDay, location.latitudeDeg, location.longitudeDeg)
    : location.directionModel === 'lunar-topocentric'
      ? lunarSkyDirection(body.name, observerDateTimeMs(dateMs, timeOfDay, 0))
      : null
  const position = direction
    ? sphericalPosition(direction.azimuthDeg, direction.altitudeDeg, radius)
    : fallbackBodySkyPosition(body, timeOfDay, dateMs, radius)
  const physicalRadiusKm = CELESTIAL_RADIUS_KM[body.name]
  const angularRadius = Number(body.apparentDiameterDeg) * DEG * .5
  const angularDistanceKm = Number.isFinite(physicalRadiusKm) && angularRadius > 0 ? physicalRadiusKm / Math.tan(angularRadius) : null
  const distanceKm = Number.isFinite(direction?.distanceAu) ? direction.distanceAu * AU_KM
    : Number.isFinite(body.distanceKm) ? body.distanceKm
      : Number.isFinite(body.distanceAu) ? body.distanceAu * AU_KM
        : angularDistanceKm
  const normalized = position.clone().normalize()
  return {
    position,
    azimuthDeg: direction?.azimuthDeg ?? ((Math.atan2(normalized.x, -normalized.z) / DEG + 360) % 360),
    altitudeDeg: direction?.altitudeDeg ?? Math.asin(normalized.y) / DEG,
    distanceKm,
    distanceModel: Number.isFinite(direction?.distanceAu) ? direction.model : Number.isFinite(angularDistanceKm) ? 'angular-size estimate' : 'modeled configuration',
  }
}

function bodySkyPosition(...args) { return bodySkyData(...args).position }

const observerInteractionBlocked = (event) => useSolarStore.getState().observerCameraDragging
  || performance.now() < Number(event?.nativeEvent?.target?.dataset?.skyObserverSuppressClickUntil ?? 0)

function projectedCatalog(location, dateMs, timeOfDay) {
  const origin = catalogVectorLightYears(resolveStar(location.hostStarId))
  const supported = [...new Map([...featuredStars, ...observerGuideStars].map((star) => [star.name, star])).values()]
  return supported.map((star) => {
    const topocentric = starSkyDirection(star, location, dateMs, timeOfDay)
    if (topocentric) {
      if (!location.orbitalObserver && topocentric.altitudeDeg < SURFACE_HORIZON_CLEARANCE_DEG) return null
      const position = sphericalPosition(topocentric.azimuthDeg, topocentric.altitudeDeg, 66)
      return {
        ...star,
        objectType: 'star',
        catalogName: star.catalogName ?? star.spectralClass ?? 'J2000 guide star',
        distanceFromObserver: star.distanceLightYears ?? null,
        distanceModel: 'catalog distance',
        apparentMagnitude: star.apparentMagnitude,
        azimuthDeg: topocentric.azimuthDeg,
        altitudeDeg: topocentric.altitudeDeg,
        position,
        pointSize: star.id?.startsWith('guide-')
          ? clamp(25 - Number(star.apparentMagnitude ?? 3) * 2.7, 13, 25)
          : clamp(14 - Number(star.apparentMagnitude ?? 3) * 1.3, 7, 15.5),
        detail: `${topocentric.azimuthDeg.toFixed(1)}° azimuth · ${topocentric.altitudeDeg.toFixed(1)}° altitude`,
      }
    }
    const relative = catalogVectorLightYears(star).sub(origin)
    const distance = relative.length()
    if (distance < 0.03 || !Number.isFinite(distance)) return null
    const position = relative.normalize().multiplyScalar(66)
    const altitudeDeg = Math.asin(position.y / position.length()) / DEG
    if (!location.orbitalObserver && altitudeDeg < SURFACE_HORIZON_CLEARANCE_DEG) return null
    const apparentMagnitude = Number(star.absoluteMagnitude ?? 4.8) + 5 * Math.log10(Math.max(distance / 3.26156, 0.01)) - 5
    return {
      ...star,
      objectType: 'star',
      catalogName: star.spectralClass,
      distanceFromObserver: distance,
      distanceModel: 'catalog parallax distance',
      apparentMagnitude,
      altitudeDeg,
      position,
      pointSize: star.id?.startsWith('guide-')
        ? clamp(23 - apparentMagnitude * 2.4, 12, 24)
        : clamp(10.5 - apparentMagnitude * 0.68, 3.2, 12),
      detail: `${distance.toFixed(distance < 100 ? 1 : 0)} light-years from this viewpoint`,
    }
  }).filter(Boolean)
}

function generatedField(location, count = 6200) {
  const locationSeed = hashText(location.id)
  const spectral = [
    ['#ff7959', 'M', 0.36], ['#ffb36f', 'K', 0.20], ['#ffe3a5', 'G', 0.18],
    ['#fff2d8', 'F', 0.12], ['#dce9ff', 'A', 0.09], ['#9fc2ff', 'B', 0.05],
  ]
  return Array.from({ length: count }, (_, index) => {
    const key = locationSeed + index * 13
    const longitude = seeded(key + 1) * Math.PI * 2
    const inGalacticPlane = seeded(key + 2) < 0.74
    const latitude = inGalacticPlane
      ? (seeded(key + 3) - 0.5) * (0.1 + seeded(key + 4) ** 3 * 0.56)
      : Math.asin(seeded(key + 5) * 2 - 1)
    const direction = new THREE.Vector3(
      Math.cos(latitude) * Math.cos(longitude),
      Math.sin(latitude),
      Math.cos(latitude) * Math.sin(longitude),
    )
    direction.applyAxisAngle(OBSERVER_FIELD_TILT_AXIS, location.milkyWayTiltDeg * DEG)
    let choice = seeded(key + 6)
    const profile = spectral.find(([, , frequency]) => ((choice -= frequency) <= 0)) ?? spectral[0]
    const magnitude = 1.2 + seeded(key + 7) ** 0.37 * 7.8
    const distance = 18 + seeded(key + 8) ** 1.8 * 4800
    return {
      id: `field-${location.id}-${index}`,
      name: `Galactic field source ${String(index + 1).padStart(4, '0')}`,
      objectType: 'star',
      catalogName: `${profile[1]}-class modeled source`,
      spectralClass: profile[1],
      color: new THREE.Color(profile[0]).lerp(OBSERVER_FIELD_NEUTRAL_COLOR, clamp((magnitude - 3) / 7, 0, .72)),
      apparentMagnitude: magnitude,
      distanceFromObserver: distance,
      position: direction.multiplyScalar(72 + seeded(key + 9) * 4),
      pointSize: clamp(6.8 - magnitude * .54 + seeded(key + 10) * 1.8, .68, 5.6),
      detail: `${distance.toFixed(0)} light-years · apparent magnitude ${magnitude.toFixed(1)}`,
      summary: 'A non-interactive density source used only to reproduce the visual structure of the Galactic background.',
    }
  })
}

const skyVertexShader = `varying vec3 vDirection; void main(){vDirection=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
const skyFragmentShader = `
  uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uNight; uniform vec3 uSunDirection;
  uniform float uDaylight; uniform float uAtmosphere; uniform float uHaze; varying vec3 vDirection;
  float noise(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
  void main(){
    vec3 d=normalize(vDirection); float height=d.y*.5+.5;
    float horizon=exp(-pow(abs(d.y)*mix(6.0,14.0,1.0-uHaze),1.28));
    vec3 daylight=mix(uHorizon,uZenith,smoothstep(.16,.94,height));
    daylight=mix(daylight,uHorizon*1.18,horizon*uHaze);
    float forward=max(dot(d,normalize(uSunDirection)),0.0);
    float solar=pow(forward,mix(90.0,18.0,uHaze));
    float aureole=pow(forward,5.0)*horizon;
    daylight+=mix(vec3(1.,.42,.16),vec3(1.,.84,.58),uAtmosphere)*(solar*.8+aureole*.18);
    float grain=(noise(d*430.0)-.5)*.012*uAtmosphere;
    vec3 color=mix(uNight,daylight,uDaylight*uAtmosphere)+grain;
    // Keep the real panorama visible at night, while the procedural layer
    // supplies daylight scattering and a soft atmospheric horizon.
    float opacity=clamp(uDaylight*uAtmosphere+horizon*uAtmosphere*.28,0.,1.);
    gl_FragColor=vec4(color,opacity);
  }`

function SkyDome({ location, daylight, atmosphereStrength, sunDirection }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uHorizon: { value: new THREE.Color(location.horizonColor) }, uZenith: { value: new THREE.Color(location.zenithColor) },
      uNight: { value: new THREE.Color(location.nightColor) }, uSunDirection: { value: new THREE.Vector3(0, 0, -1) },
      uDaylight: { value: 0 }, uAtmosphere: { value: 0 },
      uHaze: { value: location.atmosphere === 'titan' ? 1 : location.atmosphere === 'mars' ? .68 : location.atmosphere === 'cloud-deck' ? .9 : location.atmosphere === 'earth' ? .46 : .3 },
    }, vertexShader: skyVertexShader, fragmentShader: skyFragmentShader, side: THREE.BackSide, depthWrite: false, depthTest: true, transparent: true,
  }), [location])
  useEffect(() => {
    material.uniforms.uDaylight.value = daylight
    material.uniforms.uAtmosphere.value = atmosphereStrength
    material.uniforms.uSunDirection.value.copy(sunDirection).normalize()
  }, [atmosphereStrength, daylight, material, sunDirection])
  useEffect(() => () => material.dispose(), [material])
  return <mesh scale={98} renderOrder={-30} material={material} raycast={() => null}><sphereGeometry args={[1, 64, 40]} /></mesh>
}

function PremiumCubeSky({ location, opacity }) {
  const textures = useTexture(premiumSkyboxUrls)
  const materials = useMemo(() => textures.map((texture) => new THREE.MeshBasicMaterial({
    map: texture,
    color: '#dceaff',
    side: THREE.BackSide,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  })), [textures])
  useEffect(() => {
    textures.forEach((texture) => {
      texture.colorSpace = THREE.SRGBColorSpace
      texture.minFilter = THREE.LinearMipmapLinearFilter
      texture.magFilter = THREE.LinearFilter
      texture.anisotropy = Math.min(8, texture.anisotropy || 1)
      texture.needsUpdate = true
    })
  }, [textures])
  useEffect(() => { materials.forEach((material) => { material.opacity = opacity }) }, [materials, opacity])
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials])
  return <mesh material={materials} rotation={[0, location.milkyWayTiltDeg * DEG, 0]} renderOrder={-32} raycast={() => null}>
    <boxGeometry args={[190, 190, 190]} />
  </mesh>
}

const starVertexShader = `
  attribute float aSize; attribute float aPhase; varying vec3 vColor; varying float vPhase;
  uniform float uTime; void main(){vColor=color;vPhase=aPhase;vec4 mv=modelViewMatrix*vec4(position,1.0);
  float pulse=.88+.12*sin(uTime*(1.1+aPhase*.7)+aPhase*19.0);gl_PointSize=aSize*pulse;gl_Position=projectionMatrix*mv;}`
const starFragmentShader = `
  uniform float uOpacity; varying vec3 vColor; varying float vPhase; void main(){float d=distance(gl_PointCoord,vec2(.5));if(d>.5)discard;
  float core=smoothstep(.24,.015,d);float halo=smoothstep(.5,.1,d);gl_FragColor=vec4(vColor*(.72+core*2.8),halo*uOpacity);}`

const beaconVertexShader = `uniform float uSize; void main(){gl_PointSize=uSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`
const beaconFragmentShader = `
  uniform vec3 uColor; uniform float uOpacity; uniform float uSelected;
  void main(){
    float d=distance(gl_PointCoord,vec2(.5)); if(d>.5) discard;
    float core=smoothstep(.22,.015,d);
    float halo=smoothstep(.5,.08,d)*.62;
    float ring=smoothstep(.48,.40,d)*smoothstep(.30,.38,d)*uSelected;
    vec3 color=mix(uColor,vec3(1.0,.97,.82),core*.72+uSelected*.22);
    gl_FragColor=vec4(color*(1.0+core*2.2+ring),max(core,halo+ring)*uOpacity);
  }`

function SkyObjectBeacon({ color, selected, hovered, visibility, kind }) {
  const geometry = useMemo(() => {
    const next = new THREE.BufferGeometry()
    next.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3))
    return next
  }, [])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 }, uSelected: { value: 0 }, uSize: { value: kind === 'star' ? 15 : 10 } },
    vertexShader: beaconVertexShader,
    fragmentShader: beaconFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }), [color, kind])
  useEffect(() => {
    material.uniforms.uOpacity.value = visibility
    material.uniforms.uSelected.value = selected ? 1 : 0
    material.uniforms.uSize.value = (kind === 'star' ? 15 : 10) + (selected ? 7 : hovered ? 4 : 0)
  }, [hovered, kind, material, selected, visibility])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  return <points geometry={geometry} material={material} renderOrder={12} raycast={() => null} />
}

function InteractiveStarCloud({ objects, opacity, interactive = true, field = false }) {
  const pointsRef = useRef()
  const lastHover = useRef(null)
  const setHovered = useSolarStore((state) => state.setObserverHoveredSkyObject)
  const select = useSolarStore((state) => state.selectObserverSkyObject)
  const cameraDragging = useSolarStore((state) => state.observerCameraDragging)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const geometry = useMemo(() => {
    const positions = new Float32Array(objects.length * 3)
    const colors = new Float32Array(objects.length * 3)
    const sizes = new Float32Array(objects.length)
    const phases = new Float32Array(objects.length)
    const color = new THREE.Color()
    objects.forEach((object, index) => {
      object.position.toArray(positions, index * 3)
      color.set(object.color).toArray(colors, index * 3)
      sizes[index] = object.pointSize
      phases[index] = seeded(index + objects.length)
    })
    const next = new THREE.BufferGeometry()
    next.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    next.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    next.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    next.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    next.computeBoundingSphere()
    return next
  }, [objects])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 } }, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: starVertexShader, fragmentShader: starFragmentShader,
  }), [])
  useFrame(({ clock }) => { material.uniforms.uTime.value = clock.elapsedTime; material.uniforms.uOpacity.value = opacity })
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  const objectAt = (event) => objects[event.index]
  const hover = (event) => {
    event.stopPropagation()
    if (cameraDragging) return
    const object = objectAt(event)
    if (!object || lastHover.current === object.id) return
    lastHover.current = object.id
    document.body.style.cursor = 'crosshair'
    setHovered({ id: object.id, name: object.name, objectType: object.objectType, catalogName: object.catalogName, detail: object.detail })
  }
  const leave = () => {
    lastHover.current = null
    document.body.style.cursor = ''
    setHovered(null)
  }
  const interactions = interactive ? {
    onPointerMove: hover,
    onPointerOut: leave,
    onClick: (event) => {
      event.stopPropagation()
      const object = objectAt(event)
      if (!object || observerInteractionBlocked(event)) return
      select({ id: object.id, name: object.name, objectType: 'star', type: object.catalogName, catalogName: object.catalogName, detail: object.detail, summary: object.summary, color: object.color, apparentMagnitude: object.apparentMagnitude, azimuthDeg: object.azimuthDeg, altitudeDeg: object.altitudeDeg, distanceKm: Number.isFinite(object.distanceFromObserver) ? object.distanceFromObserver * LIGHT_YEAR_KM : null, distanceModel: object.distanceModel ?? 'catalog distance', observerName: locationNameFromStore() }, object.position.clone().normalize().toArray())
    },
    onContextMenu: (event) => {
      event.nativeEvent.preventDefault(); event.stopPropagation()
      const object = objectAt(event)
      if (!object || observerInteractionBlocked(event)) return
      const objectData = { id: object.id, name: object.name, objectType: 'star', type: object.catalogName, catalogName: object.catalogName, detail: object.detail, summary: object.summary, apparentMagnitude: object.apparentMagnitude, azimuthDeg: object.azimuthDeg, altitudeDeg: object.altitudeDeg, distanceKm: Number.isFinite(object.distanceFromObserver) ? object.distanceFromObserver * LIGHT_YEAR_KM : null, distanceModel: object.distanceModel ?? 'catalog distance', observerName: locationNameFromStore() }
      select(objectData, object.position.clone().normalize().toArray())
      openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: object.id, objectType: 'star', context: 'observer', objectData })
    },
  } : {}
  return <points ref={pointsRef} geometry={geometry} material={material} raycast={interactive ? undefined : () => null}
    {...interactions} data-field={field ? 'visual-density-only' : 'supported-celestial-stars'} />
}

const locationNameFromStore = () => observerLocationById(useSolarStore.getState().observerLocationId)?.name ?? 'Observer'

function SupportedStarLabels({ objects, opacity }) {
  const selectedId = useSolarStore((state) => state.observerSelectedSkyObject?.id)
  const hoveredId = useSolarStore((state) => state.observerHoveredSkyObject?.id)
  const select = useSolarStore((state) => state.selectObserverSkyObject)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const labeled = useMemo(() => objects.filter((object) => Number(object.apparentMagnitude ?? 9) <= 1.8).sort((a, b) => a.apparentMagnitude - b.apparentMagnitude).slice(0, 12), [objects])
  if (opacity < .05) return null
  return <group name="supported-star-labels">{labeled.map((object) => {
    const active = selectedId === object.id || hoveredId === object.id
    const objectData = { id: object.id, name: object.name, objectType: 'star', type: object.catalogName, catalogName: object.catalogName, detail: object.detail, summary: object.summary, apparentMagnitude: object.apparentMagnitude, azimuthDeg: object.azimuthDeg, altitudeDeg: object.altitudeDeg, distanceKm: Number.isFinite(object.distanceFromObserver) ? object.distanceFromObserver * LIGHT_YEAR_KM : null, distanceModel: object.distanceModel ?? 'catalog distance', observerName: locationNameFromStore() }
    return <Html key={object.id} position={object.position} center distanceFactor={72} zIndexRange={[55, 70]} style={{ pointerEvents: 'auto' }}><button data-ui-surface data-observer-hit-target="star-label" type="button" aria-pressed={selectedId === object.id} title={`Select ${object.name}`} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); select(objectData, object.position.clone().normalize().toArray()) }} onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); select(objectData, object.position.clone().normalize().toArray()); openContextMenu({ x: event.clientX, y: event.clientY, objectId: object.id, objectType: 'star', context: 'observer', objectData }) }} className={`pointer-events-auto whitespace-nowrap border-0 bg-transparent px-2 py-1 text-[13px] font-semibold tracking-[.08em] text-white [text-shadow:0_1px_3px_#000,0_0_10px_rgba(255,255,255,.65)] transition ${active ? 'scale-110' : 'opacity-90 hover:scale-105 hover:opacity-100'}`}>{object.name}</button></Html>
  })}</group>
}

function SkyBody({ body, location, timeOfDay, dateMs, visibility = 1 }) {
  const skyData = useMemo(() => bodySkyData(body, location, timeOfDay, dateMs), [body, dateMs, location, timeOfDay])
  const position = skyData.position
  const hovered = useSolarStore((state) => state.observerHoveredSkyObject?.id === `local-${body.id}`)
  const selected = useSolarStore((state) => state.observerSelectedSkyObject?.id === `local-${body.id}`)
  const setHovered = useSolarStore((state) => state.setObserverHoveredSkyObject)
  const select = useSolarStore((state) => state.selectObserverSkyObject)
  const cameraDragging = useSolarStore((state) => state.observerCameraDragging)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  if (!location.orbitalObserver && skyData.altitudeDeg < SURFACE_HORIZON_CLEARANCE_DEG) return null
  const diameter = Math.max(body.kind === 'star' ? .1 : .05, 2 * 54 * Math.tan((body.apparentDiameterDeg * DEG) / 2))
  const radius = diameter / 2
  const object = { id: `local-${body.id}`, name: body.name, objectType: body.kind === 'star' ? 'star' : 'planet', type: body.kind === 'star' ? 'Local host star' : 'Local sky world', catalogName: body.kind === 'star' ? 'Local host star' : 'Local sky world', detail: `${body.apparentDiameterDeg}° apparent diameter`, summary: `${body.name} as seen from ${location.name}.`, color: body.color, apparentDiameterDeg: body.apparentDiameterDeg, azimuthDeg: skyData.azimuthDeg, altitudeDeg: skyData.altitudeDeg, distanceKm: skyData.distanceKm, distanceModel: skyData.distanceModel, observerName: location.name }
  const selectObject = (event) => { event.stopPropagation(); if (observerInteractionBlocked(event)) return; select(object, position.clone().normalize().toArray()) }
  const contextObject = (event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); if (observerInteractionBlocked(event)) return; select(object, position.clone().normalize().toArray()); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: object.id, objectType: object.objectType, context: 'observer', objectData: object }) }
  return <group position={position}>
    <SkyObjectBeacon color={body.color} selected={selected} hovered={hovered} visibility={visibility} kind={body.kind} />
    <mesh scale={radius * (hovered || selected ? 1.08 : 1)} renderOrder={6}
      onPointerOver={(event) => { event.stopPropagation(); if (cameraDragging) return; document.body.style.cursor = 'crosshair'; setHovered(object) }}
      onPointerOut={() => { document.body.style.cursor = ''; setHovered(null) }}
      onClick={selectObject} onContextMenu={contextObject}>
      <sphereGeometry args={[1, 48, 36]} />
      <meshStandardMaterial color={body.color} emissive={body.color} emissiveIntensity={body.kind === 'star' ? 1.8 : .15} roughness={body.kind === 'star' ? .3 : .92} toneMapped={body.kind !== 'star'} />
    </mesh>
    <mesh scale={Math.max(radius * 2.4, .62)}
      onPointerOver={(event) => { event.stopPropagation(); if (cameraDragging) return; document.body.style.cursor = 'crosshair'; setHovered(object) }}
      onPointerOut={() => { document.body.style.cursor = ''; setHovered(null) }}
      onClick={selectObject} onContextMenu={contextObject}>
      <sphereGeometry args={[1, 20, 16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
    {body.kind === 'star' && <><mesh scale={Math.max(radius * 1.8, .35)} raycast={() => null}><sphereGeometry args={[1, 28, 24]} /><meshBasicMaterial color={body.color} transparent opacity={.1 * visibility} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh><pointLight color={body.color} intensity={4} distance={24} /></>}
    {body.rings && <mesh rotation={[1.12, .08, .25]} renderOrder={5} raycast={() => null}><ringGeometry args={[radius * 1.25, radius * 2.25, 72]} /><meshBasicMaterial color="#e8d7a6" side={THREE.DoubleSide} transparent opacity={.68 * visibility} depthWrite={false} /></mesh>}
    <Html center position={[0, Math.max(radius * 1.75, .9), 0]} distanceFactor={46} zIndexRange={[1, 5]}><button type="button" onClick={selectObject} onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); select(object, position.clone().normalize().toArray()); openContextMenu({ x: event.clientX, y: event.clientY, objectId: object.id, objectType: object.objectType, context: 'observer', objectData: object }) }} className={`pointer-events-auto whitespace-nowrap border px-3 py-2 text-[11px] font-semibold uppercase tracking-[.18em] shadow-[0_0_24px_rgba(79,216,255,.2)] backdrop-blur-md transition ${selected ? 'border-cyan-100/80 bg-cyan-950/95 text-white' : 'border-cyan-300/45 bg-[#020812]/88 text-cyan-50 hover:border-cyan-100/80'}`}>{body.name}<span className="ml-2 text-[8px] font-normal text-cyan-200/55">{body.apparentDiameterDeg}°</span></button></Html>
  </group>
}

function InteractiveGuideLine({ constellation, points, index }) {
  const [hovered, setHovered] = useState(false)
  const select = useSolarStore((state) => state.selectObserverSkyObject)
  const midpoint = useMemo(() => points[0].clone().add(points[1]).multiplyScalar(.5), [points])
  const direction = useMemo(() => midpoint.clone().normalize().toArray(), [midpoint])
  const hit = useMemo(() => {
    const segment = points[1].clone().sub(points[0])
    return {
      length: segment.length(),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), segment.normalize()),
    }
  }, [points])
  const object = { id: `observer-constellation-${constellation.id}`, name: constellation.name, objectType: 'constellation', type: 'Recognized constellation', catalogName: 'J2000 guide pattern', detail: `${constellation.stars.length} connected guide stars`, summary: `${constellation.name} connects the cataloged stars rendered in this observer sky.` }
  return <group>
    <Line points={points} color="#38c8ff" lineWidth={hovered ? 5.2 : 4} transparent opacity={hovered ? .32 : .2} depthWrite={false} depthTest renderOrder={20} toneMapped={false} raycast={() => null} />
    <Line points={points} color={hovered ? '#ffffff' : '#8be7ff'} lineWidth={hovered ? 2.5 : 1.75} transparent opacity={hovered ? 1 : .88} depthWrite={false} depthTest renderOrder={21} toneMapped={false} raycast={() => null} />
    <mesh position={midpoint} quaternion={hit.quaternion} onPointerOver={(event) => { event.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer' }} onPointerOut={(event) => { event.stopPropagation(); setHovered(false); document.body.style.cursor = '' }} onClick={(event) => { event.stopPropagation(); select(object, direction) }}>
      <cylinderGeometry args={[2.6, 2.6, hit.length, 10, 1, true]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
    </mesh>
    {index === 0 && <Html center position={midpoint} distanceFactor={58} zIndexRange={[0, 4]} style={{ pointerEvents: 'none' }}><div className={`whitespace-nowrap text-[13px] font-semibold uppercase tracking-[.14em] text-white [text-shadow:0_1px_3px_#000,0_0_12px_rgba(255,255,255,.7)] transition ${hovered ? 'scale-110 opacity-100' : 'opacity-90'}`}>{constellation.name}</div></Html>}
  </group>
}

function ObserverCelestialGuides({ objects, visible }) {
  const guides = useMemo(() => {
    if (!visible) return []
    const visiblePositions = new Map(objects.map((object) => [object.name, object.position]))
    return observerConstellations.map((constellation) => {
      const positions = constellation.stars.map((star) => visiblePositions.get(star.name) ?? null)
      const segments = constellation.connections
        .map(([from, to]) => positions[from] && positions[to] ? [positions[from], positions[to]] : null)
        .filter(Boolean)
      return { ...constellation, segments }
    }).filter((constellation) => constellation.segments.length)
  }, [objects, visible])
  if (!guides.length) return null
  return <group name="observer-celestial-guide-overlay">
    {guides.flatMap((constellation) => constellation.segments.map((points, index) => (
      <InteractiveGuideLine key={`${constellation.id}-${index}`} constellation={constellation} points={points} index={index} />
    )))}
  </group>
}

function ObserverAngularMeasurement() {
  const enabled = useSolarStore((state) => state.observerAngularMeasureEnabled)
  const points = useSolarStore((state) => state.observerAngularMeasurePoints)
  const visual = useMemo(() => {
    if (!enabled || points.length === 0) return null
    const start = new THREE.Vector3(...points[0].direction).normalize()
    if (points.length === 1) return { start: start.multiplyScalar(66), arc: null, midpoint: null, angle: null }
    const end = new THREE.Vector3(...points[1].direction).normalize()
    const angle = angularSeparationDegrees(points[0].direction, points[1].direction)
    if (!Number.isFinite(angle)) return null
    const radians = angle * DEG
    const sine = Math.sin(radians)
    const arc = Array.from({ length: 49 }, (_, index) => {
      const progress = index / 48
      const direction = Math.abs(sine) > 0.0001
        ? start.clone().multiplyScalar(Math.sin((1 - progress) * radians) / sine).addScaledVector(end, Math.sin(progress * radians) / sine)
        : start.clone().lerp(end, progress)
      return direction.normalize().multiplyScalar(66)
    })
    return { start: arc[0], end: arc.at(-1), arc, midpoint: arc[24], angle }
  }, [enabled, points])
  if (!visual) return null
  return <group name="observer-angular-measurement">
    <mesh position={visual.start} renderOrder={28} raycast={() => null}><sphereGeometry args={[.34, 16, 12]} /><meshBasicMaterial color="#67e8f9" transparent opacity={.95} depthTest={false} toneMapped={false} /></mesh>
    {visual.end && <mesh position={visual.end} renderOrder={28} raycast={() => null}><sphereGeometry args={[.34, 16, 12]} /><meshBasicMaterial color="#fcd34d" transparent opacity={.95} depthTest={false} toneMapped={false} /></mesh>}
    {visual.arc && <Line points={visual.arc} color="#8be7ff" lineWidth={2.2} transparent opacity={.9} depthWrite={false} depthTest={false} renderOrder={27} toneMapped={false} raycast={() => null} />}
    {visual.midpoint && <Html center position={visual.midpoint} distanceFactor={54} zIndexRange={[2, 6]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-cyan-200/35 bg-[#020913]/88 px-2 py-1 text-center font-mono text-[10px] text-cyan-50 shadow-[0_0_18px_rgba(79,216,255,.2)] backdrop-blur-md"><span className="block">{visual.angle.toFixed(2)}°</span><span className="mt-0.5 block text-[7px] text-cyan-100/48">{fullMoonWidthsForAngle(visual.angle).toFixed(1)} full Moons</span></div></Html>}
  </group>
}

function terrainKind(location) {
  if (location.surfaceKind) return location.surfaceKind
  if (location.name === 'Earth') return 'earth-terrain'
  if (location.atmosphere === 'mars') return 'dunes'
  if (location.atmosphere === 'titan') return 'haze'
  if (location.name.includes('Europa')) return 'ice'
  if (location.atmosphere === 'cloud-deck') return 'banded-clouds'
  return 'craters'
}

function terrainHeight(kind, x, z, seed) {
  const distance = Math.hypot(x, z)
  const noise = seeded(seed + Math.floor((x + 70) * 3.1) * 11 + Math.floor((z + 70) * 2.7) * 17) - .5
  const horizonLift = clamp((distance - 16) / 68, 0, 1)
  if (kind === 'dunes') return -1.2 + Math.sin(z * .18 + Math.sin(x * .09) * 2.2) * .55 + Math.sin(x * .31) * .13 + horizonLift * 3.8 + noise * .16
  if (kind === 'earth-terrain') return -1.25 + Math.sin(x * .08) * .26 + Math.cos(z * .11) * .22 + Math.sin((x + z) * .035) * .48 + horizonLift * 3.35 + noise * .16
  if (kind === 'venus-clouds') return -1.25 + Math.sin(x * .055 + z * .035) * .18 + Math.cos(z * .08) * .14 + horizonLift * 2.25 + noise * .08
  if (kind === 'banded-clouds') return -1.32 + Math.sin(z * .17) * .17 + Math.sin(z * .035 + x * .08) * .14 + horizonLift * 2.1 + noise * .06
  if (kind === 'ice-clouds') return -1.3 + Math.sin(z * .1) * .1 + Math.cos(x * .055 + z * .04) * .1 + horizonLift * 2.05 + noise * .05
  if (kind === 'storm-clouds') return -1.28 + Math.sin(z * .12 + Math.sin(x * .06) * 2) * .2 + horizonLift * 2.15 + noise * .09
  if (kind === 'ice') return -1.15 + Math.abs(Math.sin(x * .21) * Math.cos(z * .16)) * .24 + horizonLift * 2.7 + noise * .22
  if (kind === 'clouds') return -1.35 + Math.sin(x * .08 + z * .04) * .32 + horizonLift * 2 + noise * .12
  if (kind === 'haze') return -1.2 + Math.sin(z * .1) * .25 + horizonLift * 2.4 + noise * .18
  const craters = -Math.exp(-((x - 8) ** 2 + (z + 18) ** 2) / 42) * .9 - Math.exp(-((x + 18) ** 2 + (z - 25) ** 2) / 90) * .7
  return -1.15 + craters + horizonLift * 4.2 + noise * .3
}

function EarthHorizonDetail({ daylight, seed }) {
  const ridgeGeometry = useMemo(() => {
    const segments = 240
    const positions = new Float32Array((segments + 1) * 2 * 3)
    const colors = new Float32Array((segments + 1) * 2 * 3)
    const indices = []
    const baseColor = new THREE.Color('#081418')
    const ridgeColor = new THREE.Color('#132827')
    for (let index = 0; index <= segments; index += 1) {
      const progress = index / segments
      const angle = progress * Math.PI * 2
      const ridgeSeed = seed + index * 17
      const radius = 69 + seeded(ridgeSeed) * 9
      const x = Math.sin(angle) * radius
      const z = Math.cos(angle) * radius
      // Keep this silhouette above the procedural ground plane.  Previously its
      // ridge and settlement lights sat inside the terrain, leaving Earth with a
      // flat, green-black horizon at night.
      const ridgeHeight = 3.05
        + Math.sin(angle * 3 + seed * .03) * .68
        + Math.sin(angle * 7 - seed * .018) * .38
        + Math.sin(angle * 15 + seed * .011) * .16
        + Math.max(0, Math.sin(angle * 1.7 + seed * .007)) * 1.9
      positions.set([x, -1.65, z, x, ridgeHeight, z], index * 6)
      baseColor.toArray(colors, index * 6)
      ridgeColor.clone().lerp(baseColor, seeded(ridgeSeed + 4) * .45).toArray(colors, index * 6 + 3)
      if (index < segments) {
        const lower = index * 2
        indices.push(lower, lower + 2, lower + 1, lower + 1, lower + 2, lower + 3)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  }, [seed])
  const lightsGeometry = useMemo(() => {
    const positions = new Float32Array(132 * 3)
    for (let index = 0; index < 132; index += 1) {
      const angle = seeded(seed + index * 21) * Math.PI * 2
      const radius = 65 + seeded(seed + index * 21 + 1) * 17
      positions.set([
        Math.sin(angle) * radius,
        2.7 + seeded(seed + index * 21 + 2) * 1.55,
        Math.cos(angle) * radius,
      ], index * 3)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return geometry
  }, [seed])
  useEffect(() => () => ridgeGeometry.dispose(), [ridgeGeometry])
  useEffect(() => () => lightsGeometry.dispose(), [lightsGeometry])
  const night = 1 - daylight
  return <group name="earth-distant-horizon">
    <mesh geometry={ridgeGeometry} renderOrder={1} raycast={() => null}>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} emissive="#091b1a" emissiveIntensity={.045 + night * .075} side={THREE.DoubleSide} />
    </mesh>
    <points geometry={lightsGeometry} renderOrder={2} raycast={() => null}>
      <pointsMaterial color="#f7d89b" size={.18} sizeAttenuation transparent opacity={night * .58} depthWrite={false} toneMapped={false} />
    </points>
    <mesh position={[0, .35, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[58, 90, 160]} />
      <meshBasicMaterial color="#7aaeb6" transparent opacity={.045 + daylight * .065} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
    </mesh>
  </group>
}

function SurfaceTerrain({ location, daylight }) {
  const kind = terrainKind(location)
  const seed = hashText(location.id)
  const geometry = useMemo(() => {
    const segments = 90
    const size = 150
    const positions = new Float32Array((segments + 1) ** 2 * 3)
    const colors = new Float32Array((segments + 1) ** 2 * 3)
    const base = new THREE.Color(location.surfaceColor)
    for (let row = 0; row <= segments; row += 1) for (let column = 0; column <= segments; column += 1) {
      const index = row * (segments + 1) + column
      const x = (column / segments - .5) * size
      const z = (row / segments - .5) * size
      const y = terrainHeight(kind, x, z, seed)
      positions.set([x, y, z], index * 3)
      const shade = .44 + clamp((y + 1.5) / 7, 0, 1) * .46 + seeded(seed + index) * .12
      const color = base.clone().multiplyScalar(shade)
      if (kind === 'earth-terrain') {
        const watershed = Math.sin(x * .047) + Math.cos(z * .063) + Math.sin((x - z) * .021)
        const highland = y > .45 + Math.sin(x * .025) * .16
        const woodland = seeded(seed + index * 3) > .54
        const biome = watershed < -.84
          ? '#12323d'
          : highland
            ? '#465044'
            : woodland ? '#1b3b32' : '#6b7650'
        color.lerp(new THREE.Color(biome), watershed < -.84 ? .8 : highland ? .46 : .58)
      } else if (['banded-clouds', 'ice-clouds', 'storm-clouds', 'venus-clouds'].includes(kind)) {
        const band = .5 + .5 * Math.sin(z * (kind === 'banded-clouds' ? .25 : .13) + x * .035)
        color.lerp(new THREE.Color(kind === 'storm-clouds' ? '#1d4f9b' : kind === 'venus-clouds' ? '#e0a049' : '#b8d8df'), band * .36)
      }
      color.toArray(colors, index * 3)
    }
    const indices = []
    for (let row = 0; row < segments; row += 1) for (let column = 0; column < segments; column += 1) {
      const a = row * (segments + 1) + column
      const b = a + 1
      const c = a + segments + 1
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
    const next = new THREE.BufferGeometry()
    next.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    next.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    next.setIndex(indices)
    next.computeVertexNormals()
    return next
  }, [kind, location.surfaceColor, seed])
  useEffect(() => () => geometry.dispose(), [geometry])
  const rocks = useMemo(() => Array.from({ length: 42 }, (_, index) => {
    const angle = seeded(seed + index * 4) * Math.PI * 2
    const radius = 4 + seeded(seed + index * 4 + 1) ** .6 * 47
    const x = Math.sin(angle) * radius
    const z = Math.cos(angle) * radius
    return { position: [x, terrainHeight(kind, x, z, seed) + .12, z], scale: .12 + seeded(seed + index * 4 + 2) ** 2 * .75, rotation: seeded(seed + index * 4 + 3) * Math.PI }
  }), [kind, seed])
  return <group>
    <mesh geometry={geometry} receiveShadow><meshStandardMaterial vertexColors roughness={1} metalness={kind === 'ice' ? .08 : 0} emissive={kind === 'earth-terrain' ? '#071511' : location.surfaceColor} emissiveIntensity={kind === 'earth-terrain' ? .05 + (1 - daylight) * .09 : .07 + (1 - daylight) * .17} /></mesh>
    {!['clouds', 'venus-clouds', 'banded-clouds', 'ice-clouds', 'storm-clouds'].includes(kind) && rocks.map((rock, index) => <mesh key={index} position={rock.position} rotation={[rock.rotation * .25, rock.rotation, rock.rotation * .1]} scale={[rock.scale * 1.5, rock.scale, rock.scale]} castShadow receiveShadow raycast={() => null}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color={location.surfaceColor} emissive={location.surfaceColor} emissiveIntensity={.05 + (1 - daylight) * .12} roughness={.98} /></mesh>)}
    {kind === 'earth-terrain' && <EarthHorizonDetail daylight={daylight} seed={seed} />}
    <mesh position={[0, 1.1, -70]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[53, 77, 128]} /><meshBasicMaterial color={location.horizonColor} transparent opacity={(kind === 'haze' ? .22 : .08) * (0.35 + daylight)} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} /></mesh>
  </group>
}

function SolarOrbitalEnvironment({ direction }) {
  const position = useMemo(() => direction.clone().normalize().multiplyScalar(72), [direction])
  return <>
    <group position={position}>
      <mesh raycast={() => null} scale={7}><sphereGeometry args={[1, 48, 36]} /><meshBasicMaterial color="#fff2c2" toneMapped={false} /></mesh>
      <mesh raycast={() => null} scale={13}><sphereGeometry args={[1, 36, 28]} /><meshBasicMaterial color="#ffb05c" transparent opacity={.2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
      <pointLight color="#ffd39a" intensity={18} distance={170} decay={1.2} />
    </group>
    <group position={[0, -.72, 0]}>
      <mesh receiveShadow><cylinderGeometry args={[5.8, 6.3, .38, 72]} /><meshStandardMaterial color="#313a45" metalness={.82} roughness={.34} /></mesh>
      <mesh position={[0, .23, 0]}><ringGeometry args={[2.4, 5.35, 72]} /><meshStandardMaterial color="#738597" metalness={.9} roughness={.27} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, .42, -2.2]} rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[5.8, 2.4, .1]} /><meshStandardMaterial color="#234769" emissive="#123459" emissiveIntensity={.7} metalness={.45} roughness={.34} /></mesh>
    </group>
  </>
}

function PremiumSkyControls({ initialDirection, initialViewKey, focusRequest }) {
  const { camera, gl, raycaster } = useThree()
  const state = useRef({ yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, yawVelocity: 0, pitchVelocity: 0, dragging: false, pointerId: null, lastX: 0, lastY: 0, targetFov: 58 })
  const appliedInitialViewKey = useRef(null)
  const pointThresholdBefore = useRef(raycaster.params.Points.threshold)
  const setCameraDragging = useSolarStore((store) => store.setObserverCameraDragging)
  const aimAt = (direction, immediate = false) => {
    const normalized = direction.clone().normalize()
    const nextYaw = Math.atan2(normalized.x, -normalized.z)
    const nextPitch = Math.asin(clamp(normalized.y, -1, 1))
    state.current.targetYaw = nextYaw
    state.current.targetPitch = nextPitch
    if (immediate) { state.current.yaw = nextYaw; state.current.pitch = nextPitch }
    state.current.yawVelocity = 0
    state.current.pitchVelocity = 0
  }
  useEffect(() => {
    if (appliedInitialViewKey.current === initialViewKey) return
    appliedInitialViewKey.current = initialViewKey
    aimAt(initialDirection, true)
  }, [initialDirection, initialViewKey])
  useEffect(() => { if (focusRequest?.direction) aimAt(new THREE.Vector3(...focusRequest.direction)) }, [focusRequest])
  useEffect(() => {
    camera.position.set(0, 2.15, .02)
    camera.fov = 58
    camera.near = .02
    camera.far = 360
    camera.updateProjectionMatrix()
    raycaster.params.Points.threshold = .42
    const element = gl.domElement
    const onDown = (event) => {
      if (event.target instanceof Element && event.target.closest('[data-ui-surface],[data-observer-hit-target]')) return
      if (event.button !== 0) return
      const current = state.current
      current.dragging = true; current.pointerId = event.pointerId; current.lastX = event.clientX; current.lastY = event.clientY; current.dragDistance = 0
      setCameraDragging(true)
      element.setPointerCapture?.(event.pointerId)
    }
    const onMove = (event) => {
      const current = state.current
      if (!current.dragging || current.pointerId !== event.pointerId) return
      const dx = event.clientX - current.lastX
      const dy = event.clientY - current.lastY
      current.dragDistance += Math.hypot(dx, dy)
      current.lastX = event.clientX; current.lastY = event.clientY
      const acceleration = .0028 + Math.min(1.7, Math.hypot(dx, dy) / 24) * .0014
      current.yawVelocity = -dx * acceleration
      current.pitchVelocity = dy * acceleration * .82
      current.targetYaw += current.yawVelocity
      current.targetPitch = clamp(current.targetPitch + current.pitchVelocity, -Math.PI * .46, Math.PI * .46)
    }
    const onUp = (event) => {
      const current = state.current
      if (current.pointerId !== event.pointerId) return
      current.dragging = false; current.pointerId = null
      if (current.dragDistance > 4) element.dataset.skyObserverSuppressClickUntil = String(performance.now() + 180)
      setCameraDragging(false)
      element.releasePointerCapture?.(event.pointerId)
    }
    const onWheel = (event) => {
      event.preventDefault()
      state.current.targetFov = clamp(state.current.targetFov + event.deltaY * .018, 34, 72)
    }
    element.addEventListener('pointerdown', onDown)
    element.addEventListener('pointermove', onMove)
    element.addEventListener('pointerup', onUp)
    element.addEventListener('pointercancel', onUp)
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      document.body.style.cursor = ''
      setCameraDragging(false)
      raycaster.params.Points.threshold = pointThresholdBefore.current
      element.removeEventListener('pointerdown', onDown); element.removeEventListener('pointermove', onMove)
      element.removeEventListener('pointerup', onUp); element.removeEventListener('pointercancel', onUp); element.removeEventListener('wheel', onWheel)
    }
  }, [camera, gl, raycaster, setCameraDragging])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const lookDirection = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, delta) => {
    const current = state.current
    if (!current.dragging) {
      current.targetYaw += current.yawVelocity * delta * 7
      current.targetPitch = clamp(current.targetPitch + current.pitchVelocity * delta * 7, -Math.PI * .46, Math.PI * .46)
      current.yawVelocity = THREE.MathUtils.damp(current.yawVelocity, 0, 5.4, delta)
      current.pitchVelocity = THREE.MathUtils.damp(current.pitchVelocity, 0, 5.8, delta)
    }
    current.yaw = THREE.MathUtils.damp(current.yaw, current.targetYaw, 8.5, delta)
    current.pitch = THREE.MathUtils.damp(current.pitch, current.targetPitch, 8.5, delta)
    camera.fov = THREE.MathUtils.damp(camera.fov, current.targetFov, 7, delta)
    const horizontal = Math.cos(current.pitch)
    lookDirection.set(Math.sin(current.yaw) * horizontal, Math.sin(current.pitch), -Math.cos(current.yaw) * horizontal)
    camera.lookAt(lookTarget.copy(camera.position).add(lookDirection))
    camera.updateProjectionMatrix()
    const compass = document.querySelector('[data-sky-compass]')
    if (compass) {
      const heading = ((current.yaw * 180 / Math.PI) % 360 + 360) % 360
      compass.style.setProperty('--sky-heading', `${heading}deg`)
      compass.dataset.heading = String(Math.round(heading))
    }
  })
  return null
}

function ObserverPerformanceTelemetry() {
  const { gl } = useThree()
  const samples = useRef([])
  useFrame((_, delta) => {
    samples.current.push(delta * 1000)
    if (samples.current.length < 120) return
    const ordered = [...samples.current].sort((a, b) => a - b)
    const average = samples.current.reduce((sum, value) => sum + value, 0) / samples.current.length
    gl.domElement.dataset.skyObserverFps = String(Math.round(1000 / Math.max(average, .01)))
    gl.domElement.dataset.skyObserverFrameP95Ms = ordered[Math.floor(ordered.length * .95)].toFixed(1)
    samples.current.length = 0
  })
  return null
}

const atmosphereStrengthFor = (location, enabled) => {
  if (!enabled || location.atmosphere === 'airless' || location.atmosphere === 'solar-orbit') return 0
  if (location.atmosphere === 'titan') return 1
  if (location.atmosphere === 'mars') return .72
  if (location.atmosphere === 'cloud-deck') return .95
  return .9
}

export function SkyFromHereScene() {
  const locationId = useSolarStore((state) => state.observerLocationId)
  const timeOfDay = useSolarStore((state) => state.observerTimeOfDay)
  const atmosphereEnabled = useSolarStore((state) => state.observerAtmosphereEnabled)
  const observerExposure = useSolarStore((state) => state.observerExposure)
  const guidesVisible = useSolarStore((state) => state.observerGuidesVisible)
  const focusRequest = useSolarStore((state) => state.observerFocusRequest)
  const setObserverSceneReady = useSolarStore((state) => state.setObserverSceneReady)
  const currentDateMs = useSolarStore((state) => state.currentDateMs)
  const location = observerLocationById(locationId) ?? SKY_OBSERVER_PRESETS[0]
  const { camera, gl } = useThree()
  const primaryStar = location.bodies.find((body) => body.kind === 'star')
  const focalBody = useMemo(() => location.bodies.reduce((largest, body) => body.apparentDiameterDeg > largest.apparentDiameterDeg ? body : largest, location.bodies[0]), [location])
  const focusDirection = useMemo(() => {
    const direction = bodySkyPosition(focalBody, location, location.defaultTime, currentDateMs).normalize()
    direction.y = clamp(direction.y, -.08, .22)
    return direction.normalize()
  }, [currentDateMs, focalBody, location])
  const featured = useMemo(() => projectedCatalog(location, currentDateMs, timeOfDay), [currentDateMs, location, timeOfDay])
  const initialViewDirection = useMemo(() => {
    if (!guidesVisible) return focusDirection
    const visiblePositions = new Map(featured.map((object) => [object.name, object.position]))
    const candidateDirections = observerConstellations.flatMap((constellation) => constellation.connections.map(([from, to]) => {
      const start = visiblePositions.get(constellation.stars[from]?.name)
      const end = visiblePositions.get(constellation.stars[to]?.name)
      if (!start || !end) return null
      const candidate = start.clone().add(end).normalize()
      return candidate.y > -.05 ? candidate : null
    }).filter(Boolean))
    const selectedDirection = candidateDirections.reduce((best, candidate) => candidate.dot(focusDirection) > best.dot(focusDirection) ? candidate : best, candidateDirections[0] ?? focusDirection).clone()
    selectedDirection.y = clamp(selectedDirection.y, -.04, .18)
    return selectedDirection.normalize()
  }, [featured, focusDirection, guidesVisible])
  const field = useMemo(() => generatedField(location), [location])
  const sunDirection = useMemo(() => primaryStar ? bodySkyPosition(primaryStar, location, timeOfDay, currentDateMs) : sphericalPosition(250, 12), [currentDateMs, location, primaryStar, timeOfDay])
  const solarElevation = sunDirection.y / Math.max(sunDirection.length(), .001)
  const directionalLightPosition = useMemo(() => sunDirection.clone().normalize().multiplyScalar(35), [sunDirection])
  const daylight = clamp((solarElevation + .18) / 1.18, 0, 1)
  const atmosphereStrength = atmosphereStrengthFor(location, atmosphereEnabled)
  const naturalStarOpacity = location.orbitalObserver ? .72 : clamp(1 - daylight * atmosphereStrength * (location.atmosphere === 'titan' ? .997 : .94), .018, 1)
  const starOpacity = clamp(naturalStarOpacity * observerExposure, .01, 1.35)
  useEffect(() => {
    gl.domElement.dataset.skyObserverLocation = location.id
    gl.domElement.dataset.skyObserverView = 'surface'
    gl.domElement.dataset.skyObserverStars = String(field.length + featured.length)
    gl.domElement.dataset.skyObserverInteractive = 'true'
    gl.domElement.dataset.skyObserverTime = timeOfDay.toFixed(2)
    gl.domElement.dataset.skyObserverDate = new Date(currentDateMs).toISOString()
    gl.domElement.dataset.skyObserverSelectionPolicy = 'explicit-click-only'
    gl.domElement.dataset.skyObserverBackgroundPicking = 'disabled'
    gl.domElement.dataset.skyObserverDirectionModel = location.directionModel ?? 'educational-orbital'
    gl.domElement.dataset.skyObserverGuides = guidesVisible ? 'recognized-constellations' : 'off'
    gl.domElement.dataset.skyObserverDeepSkyRender = 'disabled-for-natural-sky'
    gl.domElement.dataset.skyObserverDeepSkyObjects = '0'
    gl.domElement.dataset.skyObserverSurface = location.orbitalObserver ? 'solar-orbital-platform' : terrainKind(location)
    gl.domElement.dataset.skyObserverPanorama = 'premium-2k-cubemap'
    gl.domElement.dataset.skyObserverExposure = observerExposure.toFixed(2)
  }, [currentDateMs, featured.length, field.length, gl, guidesVisible, location, observerExposure, timeOfDay])
  useEffect(() => { camera.position.set(0, 2.15, .02) }, [camera, location.id])
  useEffect(() => {
    let timer
    const frame = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => setObserverSceneReady(true), 450)
    })
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [location.id, setObserverSceneReady])
  return <>
    <color attach="background" args={[location.nightColor]} />
    <PremiumCubeSky location={location} opacity={clamp(.56 + starOpacity * .44, .56, 1)} />
    <SkyDome location={location} daylight={daylight} atmosphereStrength={atmosphereStrength} sunDirection={sunDirection} />
    <InteractiveStarCloud objects={field} opacity={starOpacity * .72} interactive={false} field />
    <InteractiveStarCloud objects={featured} opacity={starOpacity} />
    <SupportedStarLabels objects={featured} opacity={starOpacity} />
    <ObserverCelestialGuides objects={featured} visible={guidesVisible} />
    <ObserverAngularMeasurement />
    {location.bodies.map((body) => <SkyBody key={body.id} body={body} location={location} timeOfDay={timeOfDay} dateMs={currentDateMs} visibility={1} />)}
    <hemisphereLight args={[location.horizonColor, location.surfaceColor, .28 + daylight * .75]} />
    <directionalLight position={directionalLightPosition} color={primaryStar?.color ?? '#fff3d4'} intensity={.35 + daylight * 2.4} castShadow />
    {location.orbitalObserver ? <SolarOrbitalEnvironment direction={sunDirection} /> : <SurfaceTerrain location={location} daylight={daylight} />}
    <PremiumSkyControls initialDirection={initialViewDirection} initialViewKey={location.id} focusRequest={focusRequest} />
    <ObserverPerformanceTelemetry />
  </>
}

const timeLabel = (time) => time < 5 || time >= 21 ? 'Night' : time < 8 ? 'Sunrise' : time < 16 ? 'Daylight' : time < 20 ? 'Sunset' : 'Twilight'
const typeLabel = (type) => ({ star: 'Stellar target', planet: 'Local world', nebula: 'Deep-sky nebula', 'open-cluster': 'Open cluster', 'globular-cluster': 'Globular cluster', galaxy: 'Galaxy' }[type] ?? 'Celestial target')

function ObserverObjectPanel({ object }) {
  const distanceUnit = useSolarStore((state) => state.distanceUnit)
  const locationId = useSolarStore((state) => state.observerLocationId)
  const focusObserverSkyObject = useSolarStore((state) => state.focusObserverSkyObject)
  if (!object) return null
  const lightTime = Number.isFinite(object.distanceKm) ? formatDuration(object.distanceKm / 299792.458) : null
  const location = observerLocationById(locationId)
  const hasAtmosphericPath = !location?.orbitalObserver && location?.atmosphere !== 'airless' && Number.isFinite(object.altitudeDeg) && object.altitudeDeg > 0
  const airmass = hasAtmosphericPath ? Math.min(10, 1 / Math.max(Math.sin(object.altitudeDeg * DEG), .1)) : null
  return <aside data-ui-surface className="pointer-events-auto absolute right-5 top-32 w-[min(320px,calc(100vw-2rem))] border border-cyan-300/26 bg-[#020913]/88 p-4 shadow-[-20px_20px_70px_rgba(0,0,0,.52)] backdrop-blur-2xl max-lg:right-3 max-lg:top-28 max-md:hidden">
    <div className="flex items-start gap-3"><Crosshair size={17} className="mt-1 shrink-0 text-cyan-300" /><div className="min-w-0"><p className="text-[8px] uppercase tracking-[.3em] text-cyan-300/65">{typeLabel(object.objectType)}</p><h2 className="mt-2 text-xl font-medium tracking-[.08em] text-white">{object.name}</h2><p className="mt-1 text-[9px] uppercase tracking-[.16em] text-cyan-100/45">{object.catalogName}</p></div></div>
    <p className="mt-4 border-l border-cyan-300/35 pl-3 text-xs leading-5 text-white/68">{object.summary ?? 'A selectable celestial source in the observer sky.'}</p>
    {Number.isFinite(object.distanceKm) && <div className="mt-3 flex justify-end"><DistanceUnitToggle /></div>}
    <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-[9px] uppercase tracking-[.12em]"><dt className="text-cyan-100/40">Observer data</dt><dd className="text-right text-cyan-50/72">{object.detail}</dd>{Number.isFinite(object.azimuthDeg) && <><dt className="text-cyan-100/40">Direction</dt><dd className="text-right text-cyan-50/72">{object.azimuthDeg.toFixed(1)}° az · {object.altitudeDeg.toFixed(1)}° alt</dd></>}{Number.isFinite(airmass) && <><dt className="text-cyan-100/40">Atmospheric path</dt><dd className="text-right text-cyan-50/72">≈ {airmass.toFixed(2)}× zenith</dd></>}{Number.isFinite(object.apparentMagnitude) && <><dt className="text-cyan-100/40">Brightness</dt><dd className="text-right text-cyan-50/72">Magnitude {Number(object.apparentMagnitude).toFixed(2)}</dd></>}{Number.isFinite(object.distanceKm) && <><dt className="text-cyan-100/40">Distance</dt><dd className="text-right text-cyan-50/72">{formatDistanceKm(object.distanceKm, distanceUnit)}</dd><dt className="text-cyan-100/40">Light time</dt><dd className="text-right text-cyan-50/72">{lightTime}</dd><dt className="text-cyan-100/40">Source</dt><dd className="text-right text-cyan-50/72">{object.distanceModel ?? 'catalog / ephemeris'}</dd></>}<dt className="text-cyan-100/40">Interaction</dt><dd className="text-right text-cyan-50/72">Click selects · Angle tool compares</dd></dl>
    <button type="button" onClick={focusObserverSkyObject} className="mt-4 flex w-full items-center justify-center gap-2 border border-cyan-200/35 bg-cyan-300/[.08] px-3 py-2 text-[9px] uppercase tracking-[.14em] text-cyan-50 transition hover:border-cyan-200/65 hover:bg-cyan-300/[.16]"><Crosshair size={13} /> Recenter object</button>
  </aside>
}

export function SkyFromHereHud() {
  const locationId = useSolarStore((state) => state.observerLocationId)
  const timeOfDay = useSolarStore((state) => state.observerTimeOfDay)
  const atmosphereEnabled = useSolarStore((state) => state.observerAtmosphereEnabled)
  const guidesVisible = useSolarStore((state) => state.observerGuidesVisible)
  const observerExposure = useSolarStore((state) => state.observerExposure)
  const observerNightVision = useSolarStore((state) => state.observerNightVision)
  const measurementEnabled = useSolarStore((state) => state.observerAngularMeasureEnabled)
  const measurementPoints = useSolarStore((state) => state.observerAngularMeasurePoints)
  const transit = useSolarStore((state) => state.observerTransit)
  const audioEnabled = useSolarStore((state) => state.audioEnabled)
  const selected = useSolarStore((state) => state.observerSelectedSkyObject)
  const closeObserverMode = useSolarStore((state) => state.closeObserverMode)
  const setObserverTimeOfDay = useSolarStore((state) => state.setObserverTimeOfDay)
  const setObserverExposure = useSolarStore((state) => state.setObserverExposure)
  const toggleObserverNightVision = useSolarStore((state) => state.toggleObserverNightVision)
  const toggleObserverAngularMeasure = useSolarStore((state) => state.toggleObserverAngularMeasure)
  const clearObserverAngularMeasure = useSolarStore((state) => state.clearObserverAngularMeasure)
  const startObserverTransit = useSolarStore((state) => state.startObserverTransit)
  const setAudioEnabled = useSolarStore((state) => state.setAudioEnabled)
  const toggleObserverAtmosphere = useSolarStore((state) => state.toggleObserverAtmosphere)
  const toggleObserverGuides = useSolarStore((state) => state.toggleObserverGuides)
  const currentDateMs = useSolarStore((state) => state.currentDateMs)
  const [transitPickerOpen, setTransitPickerOpen] = useState(false)
  const location = observerLocationById(locationId) ?? SKY_OBSERVER_PRESETS[0]
  const travelDestinations = useMemo(() => observerTravelDestinations().filter((destination) => destination.id !== location.id), [location.id])
  const solarDestinations = travelDestinations.filter((destination) => destination.hostStarId === 'sun')
  const stellarDestinations = travelDestinations.filter((destination) => destination.hostStarId !== 'sun')
  const atmosphereAvailable = location.atmosphere !== 'airless'
  const activeObject = selected
  const measuredAngle = measurementPoints.length === 2 ? angularSeparationDegrees(measurementPoints[0].direction, measurementPoints[1].direction) : null
  const measurementStatus = measurementPoints.length === 0
    ? 'Select first target'
    : measurementPoints.length === 1
      ? `${measurementPoints[0].name} · select second target`
      : `${measurementPoints[0].name} ↔ ${measurementPoints[1].name} · ${measuredAngle.toFixed(2)}° · ${fullMoonWidthsForAngle(measuredAngle).toFixed(1)} Moons · ${(measuredAngle / 10).toFixed(1)} fists at arm's length`
  useEffect(() => { setTransitPickerOpen(false) }, [location.id, transit.active])
  useEffect(() => {
    if (!transitPickerOpen) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape') setTransitPickerOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [transitPickerOpen])
  return <div className="pointer-events-none absolute inset-0 z-50 text-cyan-50" data-sky-from-here={location.id} data-night-vision={observerNightVision ? 'on' : 'off'}>
    {observerNightVision && <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(rgba(90,0,0,.24),rgba(22,0,0,.38)),repeating-linear-gradient(180deg,transparent_0,transparent_3px,rgba(255,60,45,.018)_4px)] mix-blend-color" />}
    <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/84 via-black/24 to-transparent" />
    <header data-ui-surface className="pointer-events-auto absolute left-5 right-5 top-5 flex items-start justify-between gap-4 max-sm:left-3 max-sm:right-3 max-sm:top-3">
      <div className="border-l border-cyan-300/65 bg-black/18 px-5 py-3 backdrop-blur-sm"><p className="text-[9px] uppercase tracking-[.44em] text-cyan-300/75">Sky From Here · {location.orbitalObserver ? 'Orbital Observer' : 'Surface Observer'}</p><h1 className="mt-2 text-3xl font-medium tracking-[.13em] text-white max-sm:text-xl">{location.name}</h1><p className="mt-1 text-[9px] uppercase tracking-[.24em] text-cyan-100/55">{location.latitudeLabel} · {timeLabel(timeOfDay)} · {new Date(currentDateMs).toLocaleDateString()}</p></div>
      <div className="flex items-stretch gap-2"><button type="button" onClick={() => setAudioEnabled(!audioEnabled)} aria-pressed={audioEnabled} className={`flex w-11 items-center justify-center border bg-[#03101a]/82 backdrop-blur-xl transition ${audioEnabled ? 'border-cyan-200/45 text-cyan-50' : 'border-cyan-300/20 text-cyan-100/42 hover:text-cyan-50'}`} aria-label={audioEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}>{audioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}</button><button type="button" onClick={closeObserverMode} className="flex items-center gap-2 border border-cyan-300/30 bg-[#03101a]/82 px-4 py-3 text-[10px] uppercase tracking-[.18em] text-cyan-100 backdrop-blur-xl transition hover:border-cyan-200/65 hover:bg-cyan-300/12" aria-label="Exit Sky From Here"><X size={15} /> Exit Observer</button></div>
    </header>
    <div data-sky-compass className="absolute bottom-24 right-5 h-20 w-20 rounded-full border border-cyan-200/28 bg-[#020b15]/72 shadow-[0_0_34px_rgba(79,216,255,.12)] backdrop-blur-xl [--sky-heading:0deg] max-sm:bottom-32 max-sm:right-3 max-sm:scale-75">
      <div className="absolute inset-2 rounded-full border border-cyan-100/12" />
      <div className="absolute inset-0 transition-transform duration-100" style={{ transform: 'rotate(calc(-1 * var(--sky-heading)))' }}>
        <span className="absolute left-1/2 top-1 -translate-x-1/2 text-[9px] font-semibold tracking-[.12em] text-cyan-100">N</span>
        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] text-cyan-100/55">S</span>
        <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] text-cyan-100/55">E</span>
        <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[8px] text-cyan-100/55">W</span>
      </div>
      <Compass size={15} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-cyan-200/78" />
      <span className="absolute left-1/2 top-0 h-2 w-px -translate-x-1/2 bg-cyan-200 shadow-[0_0_8px_#67e8f9]" />
    </div>
    {activeObject ? <ObserverObjectPanel object={activeObject} /> : <aside data-ui-surface className="pointer-events-auto absolute right-5 top-32 w-[min(310px,calc(100vw-2rem))] border border-cyan-300/22 bg-[#020913]/78 p-4 shadow-[-20px_20px_70px_rgba(0,0,0,.4)] backdrop-blur-xl max-lg:hidden"><p className="text-[9px] uppercase tracking-[.28em] text-cyan-300/72">Perspective Briefing</p><p className="mt-3 text-[13px] leading-6 text-white/76">{location.summary}</p><div className="mt-4 border-l border-amber-200/45 pl-3 text-xs leading-5 text-amber-50/70">{location.fact}</div><p className="mt-4 border-t border-white/10 pt-3 text-[9px] leading-4 tracking-[.08em] text-cyan-100/42">{location.disclosure}</p></aside>}
    {transitPickerOpen && <aside data-ui-surface data-observer-transit-picker className="pointer-events-auto absolute bottom-24 left-1/2 z-10 max-h-[min(520px,calc(100svh-9rem))] w-[min(760px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-md border border-cyan-300/30 bg-[#020913]/96 shadow-[0_24px_90px_rgba(0,0,0,.72),0_0_45px_rgba(79,216,255,.09)] backdrop-blur-2xl">
      <header className="flex items-center justify-between border-b border-cyan-300/14 px-4 py-3"><div><p className="text-[9px] uppercase tracking-[.34em] text-cyan-300/68">Observer Transit Network</p><p className="mt-1 text-xs text-cyan-50/62">Choose a destination with a curated surface-sky model.</p></div><button type="button" onClick={() => setTransitPickerOpen(false)} className="flex h-8 w-8 items-center justify-center border border-cyan-300/20 text-cyan-100/55 transition hover:border-cyan-200/45 hover:text-white" aria-label="Close transit destinations"><X size={13} /></button></header>
      <div className="max-h-[min(440px,calc(100svh-14rem))] space-y-4 overflow-y-auto p-4 [scrollbar-color:rgba(79,216,255,.3)_transparent]">
        {[['Solar System', solarDestinations], ['Stellar Viewpoints', stellarDestinations]].map(([label, destinations]) => <section key={label}><p className="mb-2 text-[8px] uppercase tracking-[.28em] text-cyan-100/42">{label}</p><div className="grid grid-cols-3 gap-2 max-sm:grid-cols-2">{destinations.map((destination) => <button key={destination.id} type="button" onClick={() => startObserverTransit(destination.id)} className="group border border-cyan-300/15 bg-white/[.018] px-3 py-2.5 text-left transition hover:border-cyan-200/45 hover:bg-cyan-300/[.07]"><span className="block text-[10px] font-medium tracking-[.1em] text-cyan-50">{destination.name}</span><span className="mt-1 block truncate text-[7px] uppercase tracking-[.16em] text-cyan-100/38">{destination.eyebrow} · {destination.systemLabel}</span></button>)}</div></section>)}
      </div>
    </aside>}
    <div data-ui-surface data-sky-control-density="compact" className="pointer-events-auto absolute bottom-3 left-1/2 w-[min(760px,calc(100vw-1.5rem))] -translate-x-1/2 rounded-md border border-cyan-300/24 bg-[#020b15]/90 shadow-[0_16px_60px_rgba(0,0,0,.48),0_0_28px_rgba(79,216,255,.07)] backdrop-blur-2xl max-sm:bottom-1">
      <div className="grid grid-cols-[auto_minmax(180px,1fr)_auto] items-center gap-2 px-2.5 py-1.5">
        <div className="flex items-center gap-1"><div className="flex h-7 items-center gap-1.5 rounded border border-cyan-200/30 bg-cyan-300/[.07] px-2 text-[8px] uppercase tracking-[.12em] text-cyan-50 max-md:hidden"><Mountain size={11} /> {location.orbitalObserver ? 'Orbit' : 'Surface'}</div><button type="button" onClick={() => setTransitPickerOpen((open) => !open)} aria-expanded={transitPickerOpen} className={`flex h-7 items-center gap-1 border px-2 text-[8px] uppercase tracking-[.1em] transition ${transitPickerOpen ? 'border-amber-200/45 bg-amber-200/10 text-amber-50' : 'border-cyan-300/22 text-cyan-100/55 hover:border-cyan-200/45 hover:text-white'}`}><Rocket size={11} /> Travel</button></div>
        <label className="min-w-0"><span className="mb-0.5 flex items-center justify-between text-[8px] uppercase tracking-[.14em] text-cyan-100/52"><span>Local time</span><strong className="font-mono text-cyan-50">{String(Math.floor(timeOfDay)).padStart(2, '0')}:{String(Math.round((timeOfDay % 1) * 60)).padStart(2, '0')} · {timeLabel(timeOfDay)}</strong></span><input type="range" min="0" max="24" step=".1" value={timeOfDay} onChange={(event) => setObserverTimeOfDay(Number(event.target.value))} className="h-1 w-full cursor-pointer accent-cyan-300" aria-label="Observer local time" /></label>
        <div className="flex items-center justify-end gap-1"><button type="button" onClick={toggleObserverGuides} aria-pressed={guidesVisible} title="Toggle constellation guides" className={`flex h-7 items-center gap-1 border px-2 text-[8px] uppercase tracking-[.09em] transition ${guidesVisible ? 'border-cyan-300/40 bg-cyan-300/10 text-cyan-50' : 'border-white/10 text-cyan-100/48'}`}><Waypoints size={11} /> Guides</button><button type="button" disabled={!atmosphereAvailable || location.orbitalObserver} onClick={toggleObserverAtmosphere} aria-pressed={atmosphereEnabled && atmosphereAvailable} title={atmosphereAvailable ? 'Toggle atmospheric scattering' : 'This viewpoint has no atmosphere'} className={`flex h-7 items-center gap-1 border px-2 text-[8px] uppercase tracking-[.09em] transition enabled:hover:text-white disabled:opacity-30 ${atmosphereEnabled && atmosphereAvailable ? 'border-cyan-300/40 bg-cyan-300/10 text-cyan-50' : 'border-white/10 text-cyan-100/48'}`}>{atmosphereEnabled && atmosphereAvailable ? <Eye size={11} /> : <EyeOff size={11} />} Air</button></div>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(105px,.7fr)_auto] items-center gap-2 border-t border-white/8 px-2.5 py-1.5 max-sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="flex overflow-hidden border border-white/10 max-sm:hidden">{[[0, 'Night'], [6, 'Dawn'], [12, 'Noon'], [19, 'Dusk']].map(([hour, label], index) => <button key={label} type="button" onClick={() => setObserverTimeOfDay(hour)} className={`h-7 min-w-11 px-2 text-[7px] uppercase tracking-[.08em] transition ${index ? 'border-l border-white/10' : ''} ${Math.abs(timeOfDay - hour) < 1 ? 'bg-cyan-300/14 text-cyan-50' : 'text-cyan-100/45 hover:bg-cyan-300/7 hover:text-cyan-50'}`}>{label}</button>)}</div>
        <div className="flex min-w-0 items-center gap-1.5"><button type="button" onClick={toggleObserverAngularMeasure} aria-pressed={measurementEnabled} className={`flex h-7 shrink-0 items-center gap-1 border px-2 text-[8px] uppercase tracking-[.1em] transition ${measurementEnabled ? 'border-amber-200/45 bg-amber-200/10 text-amber-50' : 'border-white/10 text-cyan-100/48 hover:text-cyan-50'}`}><Ruler size={11} /> Angle</button>{measurementEnabled && <><span className="min-w-0 truncate text-[8px] text-cyan-100/58">{measurementStatus}</span>{measurementPoints.length > 0 && <button type="button" onClick={clearObserverAngularMeasure} className="shrink-0 text-[7px] uppercase tracking-[.08em] text-cyan-100/38 hover:text-cyan-50">Clear</button>}</>}</div>
        <label className="flex min-w-0 items-center gap-2"><span className="shrink-0 text-[8px] uppercase tracking-[.1em] text-cyan-100/42">Stars</span><input type="range" min=".55" max="1.6" step=".05" value={observerExposure} onChange={(event) => setObserverExposure(Number(event.target.value))} className="h-1 min-w-12 flex-1 cursor-pointer accent-cyan-300" aria-label="Observer star exposure" /><strong className="w-7 font-mono text-[8px] text-cyan-50/68">{observerExposure.toFixed(2)}x</strong></label>
        <button type="button" onClick={toggleObserverNightVision} aria-pressed={observerNightVision} className={`h-7 border px-2 text-[8px] uppercase tracking-[.09em] transition ${observerNightVision ? 'border-red-300/45 bg-red-400/10 text-red-100' : 'border-white/10 text-cyan-100/45 hover:text-cyan-50'}`}>Night {observerNightVision ? 'On' : 'Off'}</button>
      </div>
    </div>
  </div>
}
