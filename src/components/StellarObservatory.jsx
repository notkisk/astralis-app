import { Html, Line, Sparkles } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { featuredStars, navigationStars, resolveStar, starByName, starPosition } from '../data/stellarCatalog'
import { stellarVisualFor } from '../data/stellarVisuals'
import { useSolarStore } from '../store/useSolarStore'
import { stellarScaleWindowForDistance, stellarStageOpacity } from '../systems/stellarLod.js'
import { stellarObservatoryFramingFor, stellarShapeFor } from '../systems/stellarAppearance.js'
import { layoutStellarLabels } from '../systems/stellarLabels.js'
import { stellarWorldsFor } from '../systems/stellarPlanetarySystem.js'

const FAMOUS_MAP_STARS = new Set(['Sun', 'Sirius', 'Proxima Centauri', 'Alpha Centauri A', 'Alpha Centauri B', "Barnard's Star", 'Wolf 359', 'Vega', 'Procyon', 'Betelgeuse', 'Rigel', 'Polaris'])
const HOVER_ENTER_DELAY_MS = 70
const HOVER_LEAVE_DELAY_MS = 150
const STELLAR_TIME_UNIFORM = { value: 0 }
const MAP_HIT_GEOMETRY = new THREE.SphereGeometry(1, 12, 8)
const MAP_CORE_GEOMETRY = new THREE.SphereGeometry(1, 32, 32)
const MAP_CORONA_GEOMETRY = new THREE.SphereGeometry(1, 36, 36)
const MAP_HIT_MATERIAL = new THREE.MeshBasicMaterial({ visible: false })

function StellarAnimationClock() {
  useFrame(({ clock }) => { STELLAR_TIME_UNIFORM.value = clock.elapsedTime })
  return null
}

export function StellarSurfaceMaterial({ star, mapMode = false, opacity = 1 }) {
  const visual = useMemo(() => stellarVisualFor(star), [star])
  const shape = useMemo(() => stellarShapeFor(star), [star])
  const hotColor = useMemo(() => new THREE.Color(star.color).lerp(
    new THREE.Color(star.temperatureKelvin >= 7500 ? '#eef7ff' : '#fff0b6'),
    star.temperatureKelvin >= 7500 ? 0.58 : 0.36,
  ), [star])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: STELLAR_TIME_UNIFORM, uColor: { value: new THREE.Color(star.color) }, uHotColor: { value: hotColor }, uActivity: { value: star.surfaceActivity },
      uGranulationScale: { value: visual.granulationScale }, uGranulationStrength: { value: visual.granulationStrength }, uFlowSpeed: { value: visual.flowSpeed },
      uSurfaceIntensity: { value: visual.surfaceIntensity }, uLimbGlow: { value: visual.limbGlow }, uDistortion: { value: visual.distortion },
      uPulseStrength: { value: visual.pulseStrength }, uPulseSpeed: { value: visual.pulseSpeed }, uMapMode: { value: mapMode ? 1 : 0 },
      uShapeSeed: { value: shape.seed * 17.3 }, uMapIrregularity: { value: shape.irregularity },
      uOpacity: { value: 1 },
    },
    vertexShader: `varying vec3 vNormal; varying vec3 vView; varying vec3 vPos; uniform float uTime; uniform float uActivity; uniform float uFlowSpeed; uniform float uDistortion; uniform float uMapMode; uniform float uShapeSeed; uniform float uMapIrregularity; void main(){ float t=uTime*uFlowSpeed*(1.0-uMapMode*.55); float broad=sin(position.y*3.7+t)*sin(position.x*4.4-t*.72); float fine=sin(position.z*10.0+t*1.35); float asymmetric=sin(position.x*(2.1+fract(uShapeSeed)*2.7)+uShapeSeed)*sin(position.y*3.3-position.z*2.4+uShapeSeed*.73); float amplitude=uDistortion*(.48+.52*uActivity)*(1.0-uMapMode*.72); float displacement=(broad*.72+fine*.28)*amplitude+asymmetric*uMapIrregularity*uMapMode; vec3 p=position+normal*displacement; vec4 mvPosition=modelViewMatrix*vec4(p,1.0); vNormal=normalize(normalMatrix*normal); vView=normalize(-mvPosition.xyz); vPos=p; gl_Position=projectionMatrix*mvPosition; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform vec3 uHotColor; uniform float uActivity; uniform float uGranulationScale; uniform float uGranulationStrength; uniform float uFlowSpeed; uniform float uSurfaceIntensity; uniform float uLimbGlow; uniform float uPulseStrength; uniform float uPulseSpeed; uniform float uMapMode; uniform float uOpacity; varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
      float hash31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      float noise3(vec3 p){ vec3 i=floor(p); vec3 f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float value=0.0; float amplitude=.56; for(int i=0;i<4;i++){ value+=noise3(p)*amplitude; p=p*2.03+vec3(7.1,3.7,5.3); amplitude*=.47; } return value; }
      void main(){ vec3 spherePos=normalize(vPos+vec3(.0001)); float t=uTime*uFlowSpeed*(1.0-uMapMode*.55); float detailedScale=max(uGranulationScale,2.0); float mapScale=mix(3.8,6.4,clamp(uActivity,0.0,1.0)); float scale=mix(detailedScale,mapScale,uMapMode); float cells=fbm(spherePos*scale+vec3(t,-t*.44,t*.27)); float flow=fbm(spherePos*(scale*.43)+vec3(-t*.31,t*.2,t*.18)); float broad=fbm(spherePos*2.25+vec3(t*.12,0.0,-t*.08)); float granulesRaw=smoothstep(.34,.78,cells+flow*.16); float granules=mix(.4+granulesRaw*.42,.12+granulesRaw*.88,clamp(uGranulationStrength*.75,0.0,.78)); float boundary=(1.0-smoothstep(.025,.16,abs(cells-flow*.92-.035)))*uGranulationStrength*(1.0-uMapMode*.48); float spots=smoothstep(.8,.97,(1.0-cells)*flow+broad*.12)*uActivity*(1.0-uMapMode*.45); float facing=max(dot(normalize(vNormal),normalize(vView)),0.0); float limb=pow(1.0-facing,2.8); float floorLight=mix(.38,.68,clamp((uSurfaceIntensity-.55)/1.65,0.0,1.0)); vec3 warm=mix(uColor,uHotColor,.28+broad*.38); vec3 base=mix(uColor*floorLight*.72,warm*(1.0+uSurfaceIntensity*.8),granules); base*=.78+flow*.42; base*=1.0-boundary*.24; base+=uHotColor*pow(granulesRaw,2.35)*(.12+uSurfaceIntensity*.24)*(1.0-uMapMode*.42); base=mix(base,uColor*.3,spots*.48); base*=.68+.32*pow(facing,.36); vec3 mapBase=mix(uColor*.92,uHotColor*1.42,pow(facing,.7))*(.88+broad*.22); base=mix(base,mapBase,uMapMode*.24); base+=uHotColor*limb*(.08+uLimbGlow*.42); float pulse=1.0+sin(uTime*uPulseSpeed+broad*2.8)*uPulseStrength*.18*(1.0-uMapMode*.45); vec3 radiance=base*pulse; vec3 detailedRadiance=vec3(1.0)-exp(-radiance*.78); gl_FragColor=vec4(mix(detailedRadiance,radiance,uMapMode),uOpacity); }`,
    toneMapped: false,
    transparent: mapMode,
    depthTest: !mapMode,
    depthWrite: !mapMode,
  }), [hotColor, mapMode, shape, star, visual])
  useEffect(() => { material.uniforms.uOpacity.value = opacity }, [material, opacity])
  useEffect(() => () => material.dispose(), [material])
  return <primitive attach="material" object={material} />
}

function StellarCoronaMaterial({ star, visual, opacity = visual.coronaOpacity }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(star.color) },
      uOpacity: { value: opacity },
    },
    vertexShader: `varying vec3 vNormal; varying vec3 vView; void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.0); vNormal=normalize(normalMatrix*normal); vView=normalize(-mvPosition.xyz); gl_Position=projectionMatrix*mvPosition; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec3 vNormal; varying vec3 vView; void main(){ float facing=max(dot(normalize(vNormal),normalize(vView)),0.0); float edge=pow(1.0-facing,3.4); float alpha=smoothstep(.18,.96,edge)*uOpacity; gl_FragColor=vec4(uColor*(1.25+edge*1.55),alpha); }`,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }), [opacity, star])
  useEffect(() => () => material.dispose(), [material])
  return <primitive attach="material" object={material} />
}

function AccentMaterial({ color, opacity, wireframe = false }) {
  return <meshBasicMaterial color={color} transparent opacity={opacity} wireframe={wireframe} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} />
}

function StellarModelAccents({ star, radius = 1, mapMode = false, opacity = 1 }) {
  const group = useRef()
  const pulse = useRef()
  const shape = useMemo(() => stellarShapeFor(star), [star])
  const accentOpacity = opacity * (mapMode ? 0.12 : 0.2)
  const lineWidth = mapMode ? 0.012 : 0.016

  useFrame(({ clock }, delta) => {
    if (!group.current) return
    group.current.rotation.y += delta * (0.055 + shape.seed * 0.045)
    if (pulse.current) {
      const amount = 1 + Math.sin(clock.elapsedTime * (0.55 + shape.seed * 0.35)) * 0.035
      pulse.current.scale.setScalar(amount)
    }
  })

  return <group ref={group} scale={radius} name={`stellar-model-${shape.model}`} raycast={() => null}>
    {shape.model === 'granular-corona' && <>
      <mesh rotation={[Math.PI / 2.8, 0.3, 0]}><torusGeometry args={[1.08, lineWidth, 7, 52, Math.PI * 1.35]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.72} /></mesh>
      <mesh rotation={[-Math.PI / 2.6, -0.5, 1.7]}><torusGeometry args={[1.1, lineWidth * 0.8, 7, 48, Math.PI * 1.15]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.52} /></mesh>
    </>}
    {shape.model === 'magnetic-loops' && <>
      {[-0.62, 0, 0.62].map((tilt, index) => <mesh key={tilt} rotation={[Math.PI / 2 + tilt * 0.22, tilt, index * 1.05]}><torusGeometry args={[1.12 + index * 0.025, lineWidth * 1.15, 8, 58, Math.PI * 1.28]} /><AccentMaterial color={star.color} opacity={accentOpacity * (0.95 - index * 0.18)} /></mesh>)}
    </>}
    {shape.model === 'equatorial-corona' && <>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.13, lineWidth, 8, 72]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.9} /></mesh>
      <mesh rotation={[Math.PI / 2.18, 0.24, 0.12]}><torusGeometry args={[1.2, lineWidth * 0.62, 7, 72]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.42} /></mesh>
    </>}
    {shape.model === 'convective-shell' && <>
      <mesh scale={1.1}><icosahedronGeometry args={[1, mapMode ? 1 : 3]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.36} wireframe /></mesh>
      <mesh scale={1.18}><sphereGeometry args={[1, 30, 20]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.18} wireframe /></mesh>
    </>}
    {shape.model === 'pulsation-shell' && <group ref={pulse}>
      <mesh scale={1.12}><sphereGeometry args={[1, 32, 24]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.48} wireframe /></mesh>
      <mesh scale={1.24}><sphereGeometry args={[1, 28, 18]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.2} wireframe /></mesh>
    </group>}
    {shape.model === 'layered-envelope' && <>
      {[1.1, 1.2, 1.31].map((scale, index) => <mesh key={scale} scale={scale} rotation={[index * 0.25, index * 0.4, index * 0.18]}><icosahedronGeometry args={[1, mapMode ? 1 : 2]} /><AccentMaterial color={star.color} opacity={accentOpacity * (0.42 - index * 0.1)} wireframe /></mesh>)}
    </>}
    {shape.model === 'stellar-wind' && <>
      {[1.12, 1.25, 1.4].map((scale, index) => <mesh key={scale} scale={scale} rotation={[index * 0.46, index * 0.7, index * 0.28]}><sphereGeometry args={[1, 28, 18]} /><AccentMaterial color={star.color} opacity={accentOpacity * (0.42 - index * 0.1)} wireframe /></mesh>)}
      <mesh rotation={[Math.PI / 2.25, 0.4, 0.2]}><torusGeometry args={[1.42, lineWidth * 0.9, 7, 72]} /><AccentMaterial color={star.color} opacity={accentOpacity * 0.54} /></mesh>
    </>}
  </group>
}

function MapCatalogPoints() {
  const cosmicScale = useSolarStore((state) => state.cosmicScale)
  const geometry = useMemo(() => {
    const positions = new Float32Array(navigationStars.length * 3)
    const colors = new Float32Array(navigationStars.length * 3)
    const fadeInStarts = new Float32Array(navigationStars.length)
    const fullStarts = new Float32Array(navigationStars.length)
    const fadeOutStarts = new Float32Array(navigationStars.length)
    const fadeOutEnds = new Float32Array(navigationStars.length)
    navigationStars.forEach((star, index) => {
      positions.set(star.position, index * 3)
      new THREE.Color(star.color).toArray(colors, index * 3)
      const window = stellarScaleWindowForDistance(star.distanceLightYears)
      fadeInStarts[index] = window.fadeInStart
      fullStarts[index] = window.fullStart
      fadeOutStarts[index] = window.fadeOutStart
      fadeOutEnds[index] = window.fadeOutEnd
    })
    const buffer = new THREE.BufferGeometry()
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    buffer.setAttribute('aFadeInStart', new THREE.BufferAttribute(fadeInStarts, 1))
    buffer.setAttribute('aFullStart', new THREE.BufferAttribute(fullStarts, 1))
    buffer.setAttribute('aFadeOutStart', new THREE.BufferAttribute(fadeOutStarts, 1))
    buffer.setAttribute('aFadeOutEnd', new THREE.BufferAttribute(fadeOutEnds, 1))
    return buffer
  }, [])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uCosmicScale: { value: 16.25 } },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: `attribute float aFadeInStart; attribute float aFullStart; attribute float aFadeOutStart; attribute float aFadeOutEnd; varying vec3 vColor; varying float vStageOpacity; uniform float uCosmicScale; void main(){ vColor=color; float fadeIn=smoothstep(aFadeInStart,aFullStart,uCosmicScale); float fadeOut=1.0-smoothstep(aFadeOutStart,aFadeOutEnd,uCosmicScale); vStageOpacity=fadeIn*fadeOut; vec4 mvPosition=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(170.0/max(-mvPosition.z,1.0),2.4,7.4)*step(.004,vStageOpacity); gl_Position=projectionMatrix*mvPosition; }`,
    fragmentShader: `varying vec3 vColor; varying float vStageOpacity; void main(){ if(vStageOpacity<.004) discard; float d=distance(gl_PointCoord,vec2(.5)); if(d>.5) discard; float core=smoothstep(.34,.015,d); float halo=smoothstep(.5,.1,d); gl_FragColor=vec4(vColor*(.82+core*2.15),halo*.82*vStageOpacity); }`,
  }), [])
  useEffect(() => { material.uniforms.uCosmicScale.value = cosmicScale }, [cosmicScale, material])
  useEffect(() => () => material.dispose(), [material])
  return <points geometry={geometry} material={material} raycast={() => null} />
}

function MapStarMarker({ star, positionsRef, dimmed = false, stageOpacity = 1 }) {
  const group = useRef()
  const core = useRef()
  const visualGroup = useRef()
  const hitTarget = useRef()
  const hoverTimers = useRef({ enter: null, leave: null })
  const worldPosition = useMemo(() => new THREE.Vector3(), [])
  const selectedStarId = useSolarStore((state) => state.selectedStarId)
  const cosmicScale = useSolarStore((state) => state.cosmicScale)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const selectBody = useSolarStore((state) => state.selectBody)
  const exploreStar = useSolarStore((state) => state.exploreStar)
  const position = useMemo(() => starPosition(star), [star])
  const visual = useMemo(() => stellarVisualFor(star), [star])
  const shape = useMemo(() => stellarShapeFor(star), [star])
  const galacticLod = THREE.MathUtils.smoothstep(cosmicScale, 16.15, 18.1)
  const localMarkerRadiusPx = 10 + Math.min(Math.log10(star.luminositySolar + 1) * 3.2, 8)
  const markerRadiusPx = THREE.MathUtils.lerp(localMarkerRadiusPx, Math.max(3.2, localMarkerRadiusPx * 0.34), galacticLod)
  const visualOpacity = (dimmed ? 0.2 : THREE.MathUtils.lerp(1, 0.62, galacticLod)) * stageOpacity
  const selected = selectedStarId === star.id
  const hovered = hoveredName === star.name

  const beginHover = (event) => {
    event.stopPropagation()
    document.body.style.cursor = 'pointer'
    window.clearTimeout(hoverTimers.current.leave)
    if (useSolarStore.getState().hoveredName === star.name) return
    window.clearTimeout(hoverTimers.current.enter)
    hoverTimers.current.enter = window.setTimeout(() => setHoveredName(star.name), HOVER_ENTER_DELAY_MS)
  }

  const endHover = (event) => {
    event.stopPropagation()
    window.clearTimeout(hoverTimers.current.enter)
    window.clearTimeout(hoverTimers.current.leave)
    hoverTimers.current.leave = window.setTimeout(() => {
      const ownsHover = useSolarStore.getState().hoveredName === star.name
      clearHoveredName(star.name)
      if (ownsHover) document.body.style.cursor = 'default'
    }, HOVER_LEAVE_DELAY_MS)
  }

  useEffect(() => {
    positionsRef.current[star.name] = new THREE.Vector3(...position)
    positionsRef.current[star.id] = new THREE.Vector3(...position)
  }, [position, positionsRef, star.id, star.name])

  useEffect(() => () => {
    window.clearTimeout(hoverTimers.current.enter)
    window.clearTimeout(hoverTimers.current.leave)
  }, [])

  useFrame(({ camera, size }, delta) => {
    if (!group.current || !core.current || !visualGroup.current || !hitTarget.current) return
    group.current.getWorldPosition(worldPosition)
    positionsRef.current[star.name]?.copy(worldPosition)
    positionsRef.current[star.id]?.copy(worldPosition)
    const distance = Math.max(0.01, camera.position.distanceTo(worldPosition))
    const worldPerPixel = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov ?? 48) * 0.5) / Math.max(size.height, 1)
    const visualRadius = worldPerPixel * markerRadiusPx * (selected ? 1.28 : hovered ? 1.16 : 1)
    const hitRadius = worldPerPixel * THREE.MathUtils.lerp(selected ? 30 : hovered ? 28 : 24, selected ? 24 : hovered ? 22 : 18, galacticLod)
    visualGroup.current.scale.setScalar(THREE.MathUtils.damp(visualGroup.current.scale.x, visualRadius, 10, delta))
    hitTarget.current.scale.setScalar(hitRadius)
    core.current.scale.setScalar(1 + Math.sin(performance.now() * 0.0015 + star.rightAscensionDeg) * 0.018)
  })

  return (
    <group ref={group} position={position} visible={stageOpacity > 0.025}>
      <mesh
        ref={hitTarget}
        onClick={(event) => { event.stopPropagation(); selectBody(star.id) }}
        onDoubleClick={(event) => { event.stopPropagation(); selectBody(star.id); exploreStar(star.id) }}
        onPointerOver={beginHover}
        onPointerOut={endHover}
      >
        <primitive object={MAP_HIT_GEOMETRY} attach="geometry" />
        <primitive object={MAP_HIT_MATERIAL} attach="material" />
      </mesh>
      <group ref={visualGroup}>
      <group scale={shape.scale} rotation={shape.rotation} name={`stellar-shape-${shape.profile}`}>
      <mesh ref={core} raycast={() => null}>
        <primitive object={MAP_CORE_GEOMETRY} attach="geometry" />
        <StellarSurfaceMaterial star={star} mapMode opacity={visualOpacity} />
      </mesh>
      <mesh scale={1.12} renderOrder={2} raycast={() => null}>
        <primitive object={MAP_CORONA_GEOMETRY} attach="geometry" />
        <StellarCoronaMaterial star={star} visual={visual} opacity={(hovered || selected ? Math.min(visual.coronaOpacity * 0.42, 0.14) : Math.min(visual.coronaOpacity * 0.13, 0.045)) * visualOpacity} />
      </mesh>
      <StellarModelAccents star={star} radius={1.04} mapMode opacity={visualOpacity} />
      </group>
      {(hovered || selected) && <Sparkles count={Math.min(22, Math.max(8, Math.round(visual.flareParticles / 5)))} scale={Math.min(visual.flareScale, 3.1)} size={0.58 + visual.markerScale * 0.14} speed={visual.flareSpeed * 0.55} color={star.color} opacity={0.34} />}
      </group>
    </group>
  )
}

function stellarMapCalloutOffset(placement, cameraRight, cameraUp, distance) {
  const horizontal = placement === 'left' ? -1 : placement === 'right' ? 1 : 0
  const vertical = placement === 'above' ? 1 : placement === 'below' ? -1 : .32
  return [
    cameraRight[0] * distance * horizontal + cameraUp[0] * distance * vertical,
    cameraRight[1] * distance * horizontal + cameraUp[1] * distance * vertical,
    cameraRight[2] * distance * horizontal + cameraUp[2] * distance * vertical,
  ]
}

function StellarMapLabels({ stagedStars, positionsRef }) {
  const { camera, size } = useThree()
  const [labels, setLabels] = useState([])
  const updateAccumulator = useRef(1)
  const signature = useRef('')
  const projected = useMemo(() => new THREE.Vector3(), [])
  const cameraRight = useMemo(() => new THREE.Vector3(), [])
  const cameraUp = useMemo(() => new THREE.Vector3(), [])
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const selectedStarId = useSolarStore((state) => state.selectedStarId)
  const cosmicScale = useSolarStore((state) => state.cosmicScale)
  const labelsVisible = useSolarStore((state) => state.stellarLabelsVisible)
  const labelMode = useSolarStore((state) => state.labelMode)
  const famousObjectLabelsVisible = useSolarStore((state) => state.famousObjectLabelsVisible)
  const cameraTransitionActive = useSolarStore((state) => state.cameraTransitionActive)
  const viewSignature = useRef('')

  useFrame((_, delta) => {
    updateAccumulator.current += delta
    // Labels must remain locked to their projected marker while the camera is
    // traveling. The old 10 fps refresh made them visibly trail the stars.
    if (updateAccumulator.current < (cameraTransitionActive ? 1 / 60 : 0.075)) return
    updateAccumulator.current = 0
    if (!labelsVisible || labelMode === 'off') {
      viewSignature.current = ''
      if (signature.current !== '') {
        signature.current = ''
        setLabels([])
      }
      return
    }

    const nextViewSignature = `${camera.position.toArray().map((value) => value.toFixed(3)).join(',')}:${camera.quaternion.toArray().map((value) => value.toFixed(4)).join(',')}:${size.width}x${size.height}:${hoveredName ?? ''}:${selectedStarId ?? ''}:${cosmicScale.toFixed(3)}:${labelMode}:${famousObjectLabelsVisible}`
    if (nextViewSignature === viewSignature.current) return
    viewSignature.current = nextViewSignature
    cameraRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
    cameraUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize()

    const candidates = stagedStars.flatMap(({ star, opacity }) => {
      const hovered = hoveredName === star.name
      const selected = selectedStarId === star.id
      const famous = FAMOUS_MAP_STARS.has(star.name)
      const persistent = cosmicScale < 17.25
        ? labelMode !== 'famous-only' || famous
        : cosmicScale < 17.75 && famous && famousObjectLabelsVisible
      if ((!hovered && !selected && !persistent) || opacity < 0.025) return []
      const markerPosition = positionsRef.current[star.id] ?? positionsRef.current[star.name]
      if (!markerPosition) return []
      projected.copy(markerPosition).project(camera)
      if (projected.z < -1 || projected.z > 1) return []
      const priority = hovered ? 0 : selected ? 1 : 2
      const detailed = labelMode === 'detailed' && priority < 2
      const galacticLod = THREE.MathUtils.smoothstep(cosmicScale, 16.15, 18.1)
      const localMarkerRadiusPx = 10 + Math.min(Math.log10(star.luminositySolar + 1) * 3.2, 8)
      const markerRadiusPx = THREE.MathUtils.lerp(localMarkerRadiusPx, Math.max(3.2, localMarkerRadiusPx * 0.34), galacticLod)
      const cameraDistance = Math.max(0.01, camera.position.distanceTo(markerPosition))
      const worldPerPixel = 2 * cameraDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov ?? 48) * 0.5) / Math.max(size.height, 1)
      return [{
        id: star.id,
        star,
        priority,
        rank: star.distanceLightYears,
        detailed,
        x: (projected.x * 0.5 + 0.5) * size.width,
        y: (-projected.y * 0.5 + 0.5) * size.height,
        width: detailed ? Math.max(148, star.name.length * 7 + 20) : Math.max(74, star.name.length * 7 + 20),
        height: detailed ? 39 : 25,
        anchorGap: Math.ceil(markerRadiusPx * (selected ? 1.28 : hovered ? 1.16 : 1) + 4),
        anchorRadius: markerRadiusPx,
        markerPosition: markerPosition.toArray(),
        cameraRight: cameraRight.toArray(),
        cameraUp: cameraUp.toArray(),
        calloutDistance: worldPerPixel * (markerRadiusPx * (selected ? 1.3 : hovered ? 1.18 : 1) + 18),
      }]
    })
    const nextLabels = layoutStellarLabels(candidates, size, {
      // A map label earns its place only when its source and nearby stars stay
      // legible. Hover and selection still take priority over persistent names.
      maxLabels: cosmicScale < 17.25 ? 8 : 6,
      collisionPadding: cosmicScale < 17.25 ? 12 : 16,
      markerPadding: cosmicScale < 17.25 ? 7 : 9,
    })
    const physicalLabels = nextLabels.map((label) => ({
      ...label,
      calloutOffset: stellarMapCalloutOffset(label.placement, label.cameraRight, label.cameraUp, label.calloutDistance),
    }))
    const nextSignature = physicalLabels.map((label) => `${label.id}:${Math.round(label.x)}:${Math.round(label.y)}:${label.placement}:${label.detailed}:${label.calloutOffset.map((value) => value.toFixed(3)).join(',')}`).join('|')
    if (nextSignature === signature.current) return
    signature.current = nextSignature
    setLabels(physicalLabels)
  })

  return <group name="stellar-map-label-callouts">
    {labels.map(({ id, star, detailed, priority, width, markerPosition, calloutOffset }) => <group key={id} position={markerPosition}>
      <Line
        points={[[0, 0, 0], calloutOffset]}
        color="#8ce8ff"
        lineWidth={priority < 2 ? 1.1 : 0.7}
        transparent
        opacity={priority < 2 ? 0.68 : 0.34}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        raycast={() => null}
      />
      <Html center position={calloutOffset} distanceFactor={128} zIndexRange={[0, 4]} style={{ pointerEvents: 'none' }}>
        <div
          aria-hidden="true"
          className={`pointer-events-none min-w-max whitespace-nowrap border bg-[#020811]/90 px-2 py-1 text-left uppercase text-cyan-50 shadow-[0_0_12px_rgba(79,216,255,.16)] backdrop-blur-md ${priority < 2 ? 'border-cyan-100/62 text-[10px]' : 'border-cyan-200/30 text-[9px]'}`}
          style={{ minWidth: width }}
        >
          <p className="font-medium tracking-[0.1em]">{star.name}</p>
          {detailed && <p className="mt-0.5 text-[8px] tracking-[0.07em] text-cyan-200/68">{star.spectralClass} · {star.distanceLightYears.toLocaleString('en-US')} ly</p>}
        </div>
      </Html>
    </group>)}
  </group>
}

function StellarMapContext() {
  const gridVisible = useSolarStore((state) => state.stellarGridVisible)
  const cosmicScale = useSolarStore((state) => state.cosmicScale)
  const mapContextOpacity = 1 - THREE.MathUtils.smoothstep(cosmicScale, 17.35, 18.35)
  const rings = useMemo(() => [16, 32, 48, 64].map((radius) => Array.from({ length: 96 }, (_, index) => {
    const angle = (index / 95) * Math.PI * 2
    return new THREE.Vector3(Math.cos(angle) * radius, -0.02, Math.sin(angle) * radius)
  })), [])
  return <group>
    {gridVisible && mapContextOpacity > 0.45 && <gridHelper args={[136, 34, '#123853', '#071827']} position={[0, -10.5, 0]} />}
    {gridVisible && mapContextOpacity > 0.01 && rings.map((points, index) => <line key={index}><bufferGeometry attach="geometry" setFromPoints={points} /><lineBasicMaterial color="#2d93c2" transparent opacity={0.1 * mapContextOpacity} toneMapped={false} /></line>)}
    {gridVisible && mapContextOpacity > 0.2 && <Html position={[0, -9.8, 0]} center distanceFactor={14} zIndexRange={[0, 2]} style={{ pointerEvents: 'none', opacity: mapContextOpacity }}><div className="pointer-events-none text-[9px] uppercase tracking-[0.28em] text-cyan-300/70">Expanded logarithmic distance map · light-years</div></Html>}
  </group>
}

function TransitStreaks() {
  const group = useRef()
  const transit = useSolarStore((state) => state.stellarTransit)
  const observatoryReady = useSolarStore((state) => state.stellarObservatoryReady)
  const { camera } = useThree()
  const streaks = useMemo(() => Array.from({ length: 86 }, (_, index) => ({ x: ((index * 19) % 33 - 16) * 0.12, y: ((index * 11) % 25 - 12) * 0.1, z: -4 - (index % 19) * 1.4, length: 0.5 + (index % 7) * 0.23 })), [])
  useFrame((_, delta) => {
    if (!group.current) return
    group.current.visible = transit && !observatoryReady
    group.current.position.copy(camera.position)
    group.current.quaternion.copy(camera.quaternion)
    if (!transit || observatoryReady) return
    group.current.children.forEach((line, index) => {
      line.position.z += delta * (42 + (index % 7) * 8)
      if (line.position.z > -2) line.position.z = -30 - (index % 19)
    })
  })
  return <group ref={group} visible={false}>{streaks.map((streak, index) => <line key={index} position={[streak.x, streak.y, streak.z]}><bufferGeometry attach="geometry" setFromPoints={[new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -streak.length)]} /><lineBasicMaterial color="#bcecff" transparent opacity={0.5} blending={THREE.AdditiveBlending} toneMapped={false} /></line>)}</group>
}

function HabitableZoneProbe({ star, size }) {
  const orbitRef = useRef()
  const probe = useSolarStore((state) => state.stellarHabitableProbe)
  const active = probe?.starId === star.id ? probe : null
  const mapDistance = (distanceAu) => {
    if (!active) return size * 3.8
    const range = Math.max(0.000001, active.maximumAu - active.minimumAu)
    return size * THREE.MathUtils.lerp(2.35, 5.75, THREE.MathUtils.clamp((distanceAu - active.minimumAu) / range, 0, 1))
  }
  const radii = active ? {
    probe: mapDistance(active.distanceAu),
    inner: mapDistance(active.innerEdgeAu),
    outer: mapDistance(active.outerEdgeAu),
  } : null
  useFrame((_, delta) => {
    if (orbitRef.current && active) orbitRef.current.rotation.y += delta * 0.2
  })
  if (!active || !radii) return null
  const probeColor = active.distanceAu < active.innerEdgeAu ? '#ff9d62' : active.distanceAu > active.outerEdgeAu ? '#70c9ff' : '#71ffd0'
  return <group raycast={() => null}>
    <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={3}><ringGeometry args={[radii.inner, radii.outer, 128]} /><meshBasicMaterial color="#67efbd" transparent opacity={0.13} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={4}><ringGeometry args={[radii.probe - 0.014, radii.probe + 0.014, 128]} /><meshBasicMaterial color={probeColor} transparent opacity={0.72} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
    <group ref={orbitRef}><mesh position={[radii.probe, 0, 0]} scale={Math.max(0.075, size * 0.065)} renderOrder={5}><sphereGeometry args={[1, 20, 20]} /><meshBasicMaterial color={probeColor} toneMapped={false} /></mesh><pointLight position={[radii.probe, 0, 0]} color={probeColor} intensity={2.2} distance={2.8} decay={2} /></group>
    <Html position={[radii.probe, Math.max(0.55, size * 0.45), 0]} center distanceFactor={8} zIndexRange={[0, 4]} style={{ pointerEvents: 'none' }}><div className="pointer-events-none whitespace-nowrap border border-emerald-200/30 bg-[#020a11]/88 px-2 py-1 text-[8px] uppercase tracking-[0.13em] text-emerald-50 shadow-[0_0_14px_rgba(86,255,197,.14)]">Climate probe · {active.distanceAu.toFixed(active.maximumAu < 1 ? 3 : 2)} AU</div></Html>
  </group>
}

const PLANET_COLORS = ['#d59061', '#65b6dc', '#72d3b1', '#c6a67a', '#a88dd7', '#e5c76b', '#7fa4d9', '#c77f73']

function StellarPlanetarySystem({ star, size, labelsVisible }) {
  const orbitRefs = useRef([])
  const worlds = useMemo(() => stellarWorldsFor(star), [star])
  const orbitSpecs = useMemo(() => worlds.map((world, index) => ({
    world,
    radius: size * (2.25 + Math.pow(index + 1, 0.72) * 0.72),
    speed: 0.19 / Math.pow(index + 1, 0.42),
    phase: (index * 2.399963) % (Math.PI * 2),
    tilt: ((index % 3) - 1) * 0.055,
    size: Math.max(0.065, Math.min(0.13, size * 0.055 + index * 0.004)),
    color: PLANET_COLORS[index % PLANET_COLORS.length],
  })), [size, worlds])

  useFrame(({ clock }) => {
    orbitRefs.current.forEach((orbit, index) => {
      const spec = orbitSpecs[index]
      if (orbit && spec) orbit.rotation.y = spec.phase + clock.elapsedTime * spec.speed
    })
  })

  return <group name={`stellar-planetary-system-${star.id}`} userData={{ starId: star.id, worldCount: worlds.length }} raycast={() => null}>
    {orbitSpecs.map((spec, index) => <group key={`${spec.world.name}-${index}`} ref={(node) => { orbitRefs.current[index] = node }} rotation={[spec.tilt, spec.phase, spec.tilt * 0.45]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={3}><ringGeometry args={[spec.radius - 0.009, spec.radius + 0.009, 128]} /><meshBasicMaterial color="#57d8ff" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
      <group position={[spec.radius, 0, 0]}>
        <mesh scale={spec.size} renderOrder={4}><sphereGeometry args={[1, 24, 20]} /><meshStandardMaterial color={spec.color} emissive={spec.color} emissiveIntensity={0.08} roughness={0.7} metalness={0.03} /></mesh>
        <mesh scale={spec.size * 1.65} renderOrder={3}><sphereGeometry args={[1, 18, 14]} /><meshBasicMaterial color={spec.color} transparent opacity={0.055} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
        {labelsVisible && <Html position={[0, spec.size + 0.25, 0]} center distanceFactor={7} zIndexRange={[0, 3]} style={{ pointerEvents: 'none' }}><div className="pointer-events-none whitespace-nowrap border border-cyan-300/20 bg-[#020a11]/82 px-1.5 py-0.5 text-[7px] uppercase tracking-[0.1em] text-cyan-50/78">{spec.world.curated ? spec.world.name : `World ${index + 1}`}</div></Html>}
      </group>
    </group>)}
  </group>
}

function DetailedStar({ star, positionsRef, transit }) {
  const group = useRef()
  const transitElapsed = useRef(0)
  const compareWithSun = useSolarStore((state) => state.compareWithSun)
  const starComparisonTarget = useSolarStore((state) => state.starComparisonTarget)
  const showSystem = useSolarStore((state) => state.showPlanetarySystem)
  const showOrbits = useSolarStore((state) => state.showSystemOrbits)
  const labelsVisible = useSolarStore((state) => state.stellarLabelsVisible)
  const stellarAutoRotate = useSolarStore((state) => state.stellarAutoRotate)
  const markStellarObservatoryReady = useSolarStore((state) => state.markStellarObservatoryReady)
  const openContextMenu = useSolarStore((state) => state.openContextMenu)
  const readyPublishedRef = useRef(false)
  const publishedPosition = useMemo(() => new THREE.Vector3(), [])
  const visual = useMemo(() => stellarVisualFor(star), [star])
  const framing = useMemo(() => stellarObservatoryFramingFor(star), [star])
  const size = framing.radius
  const companion = star.companions?.[0]
  const comparisonStar = starComparisonTarget && starComparisonTarget !== star.name ? starByName[starComparisonTarget] : null
  const comparisonVisual = comparisonStar ? stellarVisualFor(comparisonStar) : null
  const comparisonScale = comparisonStar
    ? size * THREE.MathUtils.clamp(Math.pow(comparisonStar.radiusSolar / star.radiusSolar, 0.35), 0.22, 2.4)
    : 0
  useFrame(({ clock }, delta) => {
    if (!group.current) return
    if (transit) transitElapsed.current = Math.min(1, transitElapsed.current + delta / 1.58)
    else transitElapsed.current = 1
    const journey = THREE.MathUtils.smoothstep(transitElapsed.current, 0, 1)
    group.current.position.set(0, 0, 0)
    if (stellarAutoRotate) group.current.rotation.y += delta * visual.rotationSpeed
    const pulse = 1 + Math.sin(clock.elapsedTime * visual.pulseSpeed) * Math.min(visual.pulseStrength * 0.12, 0.012)
    group.current.scale.setScalar(THREE.MathUtils.lerp(0.26, pulse, journey))
    group.current.getWorldPosition(publishedPosition)
    positionsRef.current[star.name] = publishedPosition
    positionsRef.current[star.id] = publishedPosition
    if (!readyPublishedRef.current && journey > 0.94) {
      readyPublishedRef.current = true
      markStellarObservatoryReady()
    }
    if (companion) {
      const target = group.current.getObjectByName('companion')
      if (target) target.position.set(Math.cos(clock.elapsedTime * 0.28) * companion.orbit, 0.18 * Math.sin(clock.elapsedTime * 0.28), Math.sin(clock.elapsedTime * 0.28) * companion.orbit)
    }
  })
  return <group ref={group} onClick={(event) => event.stopPropagation()} onContextMenu={(event) => { event.nativeEvent.preventDefault(); event.stopPropagation(); openContextMenu({ x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, objectId: star.id, objectType: 'star', context: 'stellar-observatory' }) }} name={`detailed-star-${star.id}`} userData={{ starId: star.id, starName: star.name, radiusSolar: star.radiusSolar, temperatureKelvin: star.temperatureKelvin, spectralClass: star.spectralClass, rendererPreset: star.rendererPreset }}>
    <pointLight color={star.color} intensity={38} distance={42} decay={1.7} />
    <mesh scale={size} renderOrder={1} frustumCulled={false}><sphereGeometry args={[1, visual.geometrySegments, visual.geometrySegments]} /><StellarSurfaceMaterial star={star} /></mesh>
    <mesh scale={size * (1 + Math.min((visual.coronaScale - 1) * 0.14, 0.08))} renderOrder={2} raycast={() => null} frustumCulled={false}><sphereGeometry args={[1, Math.max(48, visual.geometrySegments - 28), Math.max(48, visual.geometrySegments - 28)]} /><StellarCoronaMaterial star={star} visual={visual} opacity={Math.min(visual.coronaOpacity * 0.4, 0.12)} /></mesh>
    <StellarModelAccents star={star} radius={size} />
    <Sparkles count={Math.min(96, visual.coronaParticles)} scale={size * Math.min(visual.flareScale, 3.35)} size={1.15 + visual.markerScale * 0.28} speed={visual.flareSpeed * 0.62} color={star.color} opacity={0.2} />
    {companion && <group name="companion"><mesh scale={companion.radius}><sphereGeometry args={[1, 52, 52]} /><meshBasicMaterial color={companion.color} toneMapped={false} /></mesh>{showOrbits && <mesh rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[companion.orbit - 0.012, companion.orbit + 0.012, 96]} /><meshBasicMaterial color="#5fd9ff" transparent opacity={0.35} side={THREE.DoubleSide} toneMapped={false} /></mesh>}{labelsVisible && <Html position={[0, companion.radius + 0.55, 0]} center distanceFactor={7} zIndexRange={[0, 3]} style={{ pointerEvents: 'none' }}><div className="pointer-events-none text-[9px] uppercase tracking-[0.18em] text-cyan-50">{companion.name}</div></Html>}</group>}
    {showSystem && (star.knownPlanetCount > 0 || star.planets?.length > 0) && <StellarPlanetarySystem star={star} size={size} labelsVisible={labelsVisible} />}
    <HabitableZoneProbe star={star} size={size} />
    {compareWithSun && comparisonStar && comparisonVisual && <group position={[size * 3.2 + 2.2, 0, 0]}><pointLight color={comparisonStar.color} intensity={12} distance={24} decay={1.8} /><mesh scale={comparisonScale}><sphereGeometry args={[1, comparisonVisual.geometrySegments, comparisonVisual.geometrySegments]} /><StellarSurfaceMaterial star={comparisonStar} /></mesh><mesh scale={comparisonScale * comparisonVisual.coronaScale}><sphereGeometry args={[1, Math.max(48, comparisonVisual.geometrySegments - 28), Math.max(48, comparisonVisual.geometrySegments - 28)]} /><StellarCoronaMaterial star={comparisonStar} visual={comparisonVisual} /></mesh><StellarModelAccents star={comparisonStar} radius={comparisonScale} />{labelsVisible && <Html position={[0, Math.max(comparisonScale + 0.55, 0.85), 0]} center distanceFactor={7} zIndexRange={[0, 3]} style={{ pointerEvents: 'none' }}><div className="pointer-events-none whitespace-nowrap text-[9px] uppercase tracking-[0.18em] text-cyan-50">{comparisonStar.name} · {comparisonStar.radiusSolar} solar radii</div></Html>}</group>}
  </group>
}

export function StellarObservatoryScene({ positionsRef }) {
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectedStarId = useSolarStore((state) => state.selectedStarId)
  const starView = useSolarStore((state) => state.starView)
  const transit = useSolarStore((state) => state.stellarTransit)
  const transitPhase = useSolarStore((state) => state.stellarTransitPhase)
  const cosmicScale = useSolarStore((state) => state.cosmicScale)
  const canvas = useThree((state) => state.gl.domElement)
  const selectedStar = resolveStar(selectedStarId ?? selectedName)
  const stagedFeaturedStars = useMemo(() => featuredStars
    .map((star) => ({ star, opacity: stellarStageOpacity(star.distanceLightYears, cosmicScale) }))
    .filter(({ opacity }) => opacity > 0.025), [cosmicScale])
  useEffect(() => {
    canvas.dataset.renderedCatalogStars = String(stagedFeaturedStars.length)
    canvas.dataset.catalogStarTotal = String(featuredStars.length)
    canvas.dataset.selectedStarName = selectedStar?.name ?? ''
    canvas.dataset.selectedStarId = selectedStar?.id ?? ''
    canvas.dataset.selectedStarRadius = selectedStar ? String(selectedStar.radiusSolar) : ''
    canvas.dataset.selectedStarTemperature = selectedStar ? String(selectedStar.temperatureKelvin) : ''
    canvas.dataset.selectedStarClass = selectedStar?.spectralClass ?? ''
    canvas.dataset.selectedStarRenderer = selectedStar?.rendererPreset ?? ''
    canvas.dataset.stellarTransitPhase = transitPhase
  }, [canvas, selectedStar, stagedFeaturedStars.length, transitPhase])
  return <group>
    <StellarAnimationClock />
    <ambientLight intensity={0.1} color="#9bc7ff" />
    <TransitStreaks />
    {(starView === 'map' || !selectedStar) && <><StellarMapContext /><MapCatalogPoints />{stagedFeaturedStars.filter(({ star }) => !(transit && star.id === selectedStarId)).map(({ star, opacity }) => <MapStarMarker key={star.id} star={star} positionsRef={positionsRef} dimmed={transit} stageOpacity={opacity} />)}<StellarMapLabels stagedStars={stagedFeaturedStars} positionsRef={positionsRef} /></>}
    {starView === 'observatory' && selectedStar && <DetailedStar key={selectedStar.id} star={selectedStar} positionsRef={positionsRef} transit={transit} />}
  </group>
}
