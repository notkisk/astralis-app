import { useEffect, useMemo, useRef } from 'react'
import { Html, Line, Sparkles } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { blackHoleData, deepSpaceBodies } from '../data/sceneObjectCatalog'
import { useSolarStore } from '../store/useSolarStore'
import { advanceBlackHoleSimulationClock } from '../systems/blackHole/simulationClock'

const EVENT_HORIZON_RADIUS = 3.0
const blackHoleSimulationClock = { elapsedSeconds: 0, deltaSeconds: 0 }

function BlackHoleSimulationClock() {
  const isPlaying = useSolarStore((state) => state.isPlaying)
  const timeScale = useSolarStore((state) => state.timeScale)
  useFrame((_, delta) => {
    advanceBlackHoleSimulationClock(blackHoleSimulationClock, delta, isPlaying, timeScale)
  }, -1000)
  useEffect(() => () => { blackHoleSimulationClock.deltaSeconds = 0 }, [])
  return null
}

function SimulationSparkles(props) {
  const sparklesRef = useRef()
  useFrame(() => {
    const material = sparklesRef.current?.material
    if (material?.uniforms?.time) material.uniforms.time.value = blackHoleSimulationClock.elapsedSeconds
  })
  return <Sparkles ref={sparklesRef} {...props} />
}

function AccretionDisk() {
  const settings = useSolarStore((state) => state.blackHoleDiskSettings)
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uTurbulence: { value: 0.62 },
      uRotationSpeed: { value: 1 },
      uTemperature: { value: 0.7 },
      uThickness: { value: 0.42 },
    },
    vertexShader: `
      varying vec3 vPosition;
      uniform float uTime;
      uniform float uRotationSpeed;
      uniform float uThickness;
      void main(){
        float radius = length(position.xy);
        float ring = clamp((radius - 2.85) / 5.55, 0.0, 1.0);
        float angle = atan(position.y, position.x);
        float edge = smoothstep(0.0, 0.1, ring) * (1.0 - smoothstep(0.78, 1.0, ring));
        vec3 displaced = position;
        displaced.z += sin(angle * 9.0 - ring * 42.0 - uTime * 2.2 * uRotationSpeed)
          * edge * uThickness * 0.22;
        vPosition = displaced;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPosition;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uTurbulence;
      uniform float uRotationSpeed;
      uniform float uTemperature;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
      }
      float fbm(vec2 p){ float v=0.; float a=.55; for(int i=0;i<4;i++){ v += noise(p) * a; p = p * 2.03 + 7.3; a *= .47; } return v; }
      mat2 rotate2d(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
      void main(){
        float radius = length(vPosition.xy);
        float ring = clamp((radius - 2.85) / 5.55, 0.0, 1.0);
        float angle = atan(vPosition.y, vPosition.x);
        vec2 radial = vec2(cos(angle), sin(angle));
        vec2 flow = rotate2d(-uTime * .2 * uRotationSpeed) * radial * (2.7 + ring * 5.4);
        float spiral = fbm(flow * mix(1.1, 2.2, uTurbulence) + vec2(ring * 7.0, ring * 13.0 - uTime * .14 * uRotationSpeed));
        float filaments = .5 + .5 * sin(angle * 18.0 - ring * 58.0 - uTime * 3.4 * uRotationSpeed + spiral * 7.0);
        float radialFade = smoothstep(0.0, .08, ring) * (1.0 - smoothstep(.78, 1.0, ring));
        float detail = clamp(spiral * mix(.48, .86, uTurbulence) + filaments * mix(.18, .38, uTurbulence), 0.0, 1.0);
        vec3 hot = mix(vec3(1.3, .72, .25), vec3(1.95, 1.55, .88), uTemperature);
        vec3 amber = mix(vec3(.82, .12, .035), vec3(1.42, .39, .045), uTemperature);
        vec3 cool = mix(vec3(.15, .018, .035), vec3(.35, .045, .07), uTemperature);
        vec3 color = mix(hot, amber, smoothstep(.04, .5, ring));
        color = mix(color, cool, smoothstep(.52, 1.0, ring));
        float doppler = .72 + .34 * smoothstep(-1.0, 1.0, cos(angle));
        color *= doppler * (.68 + detail * .76) * uIntensity;
        float alpha = radialFade * (.16 + detail * .78) * (1.0 - ring * .56);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  }), [])

  useFrame(() => {
    material.uniforms.uTime.value = blackHoleSimulationClock.elapsedSeconds
    material.uniforms.uTurbulence.value = settings.turbulence
    material.uniforms.uRotationSpeed.value = settings.rotationSpeed
    material.uniforms.uTemperature.value = settings.temperature
    material.uniforms.uThickness.value = settings.thickness
  })
  useEffect(() => () => material.dispose(), [material])
  return <mesh renderOrder={4} raycast={() => null}>
    <ringGeometry args={[2.85, 8.4, 256, 18]} />
    <primitive attach="material" object={material} />
  </mesh>
}

function InfallingDebris() {
  const pointsRef = useRef()
  const materialRef = useRef()
  const settings = useSolarStore((state) => state.blackHoleDiskSettings)
  const geometry = useMemo(() => {
    const count = 520
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const color = new THREE.Color()
    for (let index = 0; index < count; index += 1) {
      const progress = index / count
      const radius = 3.1 + Math.pow(progress, 0.72) * 7.5 + Math.sin(index * 19.31) * 0.42
      const angle = index * 2.399 + Math.sin(index * 4.7) * 0.18
      positions[index * 3] = Math.cos(angle) * radius
      positions[index * 3 + 1] = Math.sin(index * 3.17) * (0.08 + progress * 0.34)
      positions[index * 3 + 2] = Math.sin(angle) * radius
      color.set(index % 7 === 0 ? '#fff0c8' : index % 3 === 0 ? '#ff9b48' : '#b54a27')
      color.toArray(colors, index * 3)
    }
    const next = new THREE.BufferGeometry()
    next.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    next.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return next
  }, [])
  useFrame(() => {
    if (pointsRef.current) pointsRef.current.rotation.y -= blackHoleSimulationClock.deltaSeconds * 0.16 * settings.rotationSpeed
    if (materialRef.current) materialRef.current.opacity = 0.3 + settings.turbulence * 0.13 + Math.sin(blackHoleSimulationClock.elapsedSeconds * 1.4) * 0.04
  })
  useEffect(() => () => geometry.dispose(), [geometry])
  return <points ref={pointsRef} geometry={geometry} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
    <pointsMaterial ref={materialRef} size={0.055} vertexColors transparent opacity={0.38} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} sizeAttenuation />
  </points>
}

function PhotonRing() {
  const ringRef = useRef()
  useFrame(() => {
    if (!ringRef.current) return
    ringRef.current.rotation.z -= blackHoleSimulationClock.deltaSeconds * 0.2
    ringRef.current.scale.setScalar(1 + Math.sin(blackHoleSimulationClock.elapsedSeconds * 1.8) * 0.012)
  })
  return <group ref={ringRef} raycast={() => null} name="photon-sphere-accurate-scale">
    <mesh renderOrder={7}><torusGeometry args={[2.72, 0.045, 12, 180]} /><meshBasicMaterial color="#fff4ca" transparent opacity={0.9} depthWrite={false} toneMapped={false} /></mesh>
    <mesh scale={1.018} renderOrder={6}><torusGeometry args={[2.72, 0.115, 12, 180]} /><meshBasicMaterial color="#ff8b32" transparent opacity={0.15} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
  </group>
}

function PhotonPath({ points, color, label = null, delay = 0, captured = false, lineWidth = 1.15, opacity = 0.78 }) {
  const pulseRefs = useRef([])
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, 'catmullrom', 0.44), [points])
  const linePoints = useMemo(() => curve.getPoints(160).map((point) => point.toArray()), [curve])
  useFrame(() => {
    pulseRefs.current.forEach((pulse, index) => {
      if (!pulse) return
      const progress = (blackHoleSimulationClock.elapsedSeconds * (captured ? 0.12 : 0.16) + delay + index / 3) % 1
      pulse.position.copy(curve.getPoint(progress))
      const fade = captured ? 1 - THREE.MathUtils.smoothstep(progress, 0.55, 1) : 1
      pulse.scale.setScalar(fade * (0.82 + Math.sin(blackHoleSimulationClock.elapsedSeconds * 9 + index * 2.1) * 0.13))
    })
  })
  const labelPoint = linePoints[Math.floor(linePoints.length * 0.82)]
  return <group raycast={() => null}>
    <Line points={linePoints} color={color} lineWidth={lineWidth * 4.2} transparent opacity={opacity * 0.12} depthWrite={false} toneMapped={false} />
    <Line points={linePoints} color={color} lineWidth={lineWidth} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    {Array.from({ length: 3 }, (_, index) => <mesh key={index} ref={(node) => { pulseRefs.current[index] = node }} renderOrder={12}><sphereGeometry args={[0.105, 14, 14]} /><meshBasicMaterial color={color} transparent opacity={0.95 - index * 0.16} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>)}
    {label && <Html center position={labelPoint} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-amber-100/30 bg-black/78 px-2 py-1 text-[8px] uppercase tracking-[0.18em] text-amber-50 shadow-[0_0_18px_rgba(255,188,102,.16)]">{label}</div></Html>}
  </group>
}

function LensingCausticField() {
  const settings = useSolarStore((state) => state.blackHoleLensingSettings)
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uMass: { value: 6.5 }, uSourceOffset: { value: .12 }, uObserverAngle: { value: 8 },
      uStrength: { value: .78 }, uDensity: { value: .58 }, uChromatic: { value: .28 }, uBrightness: { value: .88 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uMass;
      uniform float uSourceOffset;
      uniform float uObserverAngle;
      uniform float uStrength;
      uniform float uDensity;
      uniform float uChromatic;
      uniform float uBrightness;
      float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
      float starField(vec2 p, float seed){
        vec2 cell=floor(p*mix(34.0,72.0,uDensity));
        float star=step(mix(.985,.945,uDensity),hash21(cell+seed));
        vec2 local=fract(p*mix(34.0,72.0,uDensity))-.5;
        return star*exp(-dot(local,local)*95.0);
      }
      mat2 rotate2d(float a){ float c=cos(a),s=sin(a);return mat2(c,-s,s,c); }
      float sourceLight(vec2 beta, vec2 source, float angle){
        vec2 q=rotate2d(angle)*(beta-source);
        float disk=exp(-length(vec2(q.x*2.7,q.y*.72))*7.5);
        float core=exp(-dot(q,q)*130.0);
        float knots=.58+.42*sin(atan(q.y,q.x)*5.0+length(q)*52.0-uTime*.18);
        return disk*(.64+knots*.36)+core*1.8;
      }
      vec2 lensMap(vec2 p,float thetaE){
        float r2=max(dot(p,p),.0025);
        return p-p*(thetaE*thetaE/r2);
      }
      void main(){
        vec2 p=(vUv-.5)*vec2(1.55,1.0)*2.0;
        float observerRadians=radians(uObserverAngle);
        p=rotate2d(observerRadians*.32)*p;
        float r=length(p);
        float a=atan(p.y,p.x);
        float massScale=clamp((uMass-1.0)/11.0,0.0,1.0);
        float thetaE=mix(.19,.42,massScale)*mix(.62,1.38,clamp((uStrength-.15)/1.2,0.0,1.0));
        vec2 source=vec2(uSourceOffset*.30,0.0);
        float fringe=uChromatic*.012;
        vec2 betaR=lensMap(p,thetaE+fringe);
        vec2 betaG=lensMap(p,thetaE);
        vec2 betaB=lensMap(p,max(.08,thetaE-fringe));
        float sourceAngle=observerRadians*.9+.18;
        vec3 galaxy=vec3(sourceLight(betaR,source,sourceAngle),sourceLight(betaG,source,sourceAngle),sourceLight(betaB,source,sourceAngle));
        vec3 lensedStars=vec3(starField(betaR*1.35+vec2(.07,-.03),1.7),starField(betaG*1.35+vec2(.07,-.03),1.7),starField(betaB*1.35+vec2(.07,-.03),1.7));
        float critical=exp(-abs(r-thetaE)*76.0);
        float halo=exp(-abs(r-thetaE*1.34)*18.0)*.28;
        float alignment=exp(-abs(uSourceOffset)*2.8);
        float arcTexture=.76+.24*sin(a*13.0-uTime*.35);
        vec3 heat=mix(vec3(.28,.74,1.25),vec3(1.35,.48,.12),smoothstep(-.7,.7,p.x));
        float sourceMask=max(max(galaxy.r,galaxy.g),galaxy.b);
        float starMask=max(max(lensedStars.r,lensedStars.g),lensedStars.b);
        float alpha=(sourceMask*1.15+starMask*.86+critical*.18*alignment+halo*.18)*uBrightness;
        vec3 finalColor=galaxy*vec3(.72,.91,1.18)*2.15+lensedStars*2.35+heat*(critical*alignment*.34+halo*.16)*arcTexture;
        alpha*=smoothstep(.11,.17,r);
        gl_FragColor=vec4(finalColor*uBrightness,alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }), [])
  useFrame((_, delta) => {
    material.uniforms.uTime.value = blackHoleSimulationClock.elapsedSeconds
    const smooth = (name, value) => { material.uniforms[name].value = THREE.MathUtils.damp(material.uniforms[name].value, value, 9, delta) }
    smooth('uMass', settings.mass)
    smooth('uSourceOffset', settings.sourcePosition)
    smooth('uObserverAngle', settings.observerAngle)
    smooth('uStrength', settings.strength)
    smooth('uDensity', settings.sourceDensity)
    smooth('uChromatic', settings.chromaticShift)
    smooth('uBrightness', settings.arcBrightness)
  })
  useEffect(() => () => material.dispose(), [material])
  return <mesh position={[0, 0, -0.8]} scale={[18, 13, 1]} renderOrder={2} raycast={() => null}><planeGeometry args={[1, 1]} /><primitive attach="material" object={material} /></mesh>
}

function LensedSource() {
  const sourceRef = useRef()
  const settings = useSolarStore((state) => state.blackHoleLensingSettings)
  useFrame((_, delta) => {
    if (!sourceRef.current) return
    sourceRef.current.rotation.z += blackHoleSimulationClock.deltaSeconds * 0.16
    sourceRef.current.position.y = THREE.MathUtils.damp(sourceRef.current.position.y, settings.sourcePosition * 2.7, 8, delta)
  })
  return <group ref={sourceRef} position={[-11.2, -0.2, 0.18]} raycast={() => null}>
    <mesh><sphereGeometry args={[0.22, 18, 18]} /><meshBasicMaterial color="#bfefff" toneMapped={false} /></mesh>
    {[0, 1, 2].map((index) => <mesh key={index} rotation={[0, 0, index * 1.03]}><torusGeometry args={[0.48 + index * 0.22, 0.035, 8, 72, Math.PI * 1.38]} /><meshBasicMaterial color={index === 0 ? '#d9f7ff' : index === 1 ? '#8bcfff' : '#fff1b8'} transparent opacity={0.72 - index * 0.14} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>)}
    <SimulationSparkles count={26} scale={2.4} size={1.3} speed={0.18} color="#bcecff" opacity={0.45} />
    <Html center position={[0, -1.25, 0]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-cyan-100/25 bg-black/72 px-2 py-1 text-[8px] uppercase tracking-[0.17em] text-cyan-50">Background source</div></Html>
  </group>
}

function OriginalPhotonPath({ points }) {
  return <group raycast={() => null}>
    <Line points={points} color="#d8e2e8" lineWidth={.72} dashed dashSize={.28} gapSize={.18} transparent opacity={.46} depthWrite={false} toneMapped={false} />
    <Html center position={points[Math.floor(points.length / 2)]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-slate-100/20 bg-black/72 px-2 py-1 text-[8px] uppercase tracking-[0.16em] text-slate-100/70">Original path · no lens</div></Html>
  </group>
}

function LightBendingExperiment() {
  const rootRef = useRef()
  const settings = useSolarStore((state) => state.blackHoleLensingSettings)
  const paths = useMemo(() => {
    const sourceY = settings.sourcePosition * 2.7
    const observerY = Math.tan(settings.observerAngle * Math.PI / 180) * 5.2
    const massScale = (settings.mass - 1) / 11
    const bend = 2.9 + massScale * 1.25 + settings.strength * .72
    const original = [[-10.8, sourceY, .42], [-5.4, sourceY + (observerY - sourceY) * .25, .42], [0, sourceY + (observerY - sourceY) * .5, .42], [5.4, sourceY + (observerY - sourceY) * .75, .42], [10.8, observerY, .42]]
    const bent = (sign) => [[-10.8, sourceY, .26], [-7.2, sourceY * .72 + sign * .45, .26], [-3.7, sign * bend * .84, .26], [0, sign * bend, .26], [3.7, sign * bend * .82 + observerY * .18, .26], [7.2, observerY * .62 + sign * .5, .26], [10.8, observerY, .26]]
    const weak = (sign) => [[-11, sourceY + sign * 5.8, .08], [-5.8, sourceY + sign * 5.5, .08], [0, sign * (5.0 + settings.strength * .35), .08], [5.8, observerY + sign * 5.5, .08], [11, observerY + sign * 5.9, .08]]
    return { original, upper: bent(1), lower: bent(-1), weakUpper: weak(1), weakLower: weak(-1), ringRadius: 3.1 + massScale * .7 + settings.strength * .34 }
  }, [settings.mass, settings.observerAngle, settings.sourcePosition, settings.strength])
  useFrame((_, delta) => {
    if (!rootRef.current) return
    rootRef.current.rotation.y = THREE.MathUtils.damp(rootRef.current.rotation.y, settings.observerAngle * Math.PI / 180 * .24, 7, delta)
  })
  return <group ref={rootRef} position={[0, 0, 0.32]} name="light-bending-experiment">
    <LensingCausticField />
    <LensedSource />
    <OriginalPhotonPath points={paths.original} />
    <mesh renderOrder={10} raycast={() => null}><torusGeometry args={[paths.ringRadius, 0.045, 12, 220]} /><meshBasicMaterial color="#fff1c7" transparent opacity={0.72 * settings.arcBrightness} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    <mesh scale={1.025} renderOrder={9} raycast={() => null}><torusGeometry args={[paths.ringRadius, 0.15, 12, 220]} /><meshBasicMaterial color="#6fcfff" transparent opacity={0.15 * settings.arcBrightness} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    <PhotonPath color="#bceeff" label="Weak deflection" lineWidth={0.82} points={paths.weakUpper} />
    <PhotonPath color="#8ddcff" delay={0.12} lineWidth={0.68} opacity={0.58} points={paths.weakLower} />
    <PhotonPath color="#ffe2a0" label="Bent image A" delay={0.27} lineWidth={1.35} points={paths.upper} />
    <PhotonPath color="#ffc56e" label="Bent image B" delay={0.44} lineWidth={1.1} opacity={0.8} points={paths.lower} />
  </group>
}

function FrameDraggingExperiment() {
  const ringsRef = useRef()
  const probeRef = useRef()
  useFrame(() => {
    if (ringsRef.current) ringsRef.current.children.forEach((ring, index) => { ring.rotation.z += blackHoleSimulationClock.deltaSeconds * (.32 / (index + 1)) })
    const angle = blackHoleSimulationClock.elapsedSeconds * .32
    probeRef.current?.position.set(Math.cos(angle) * 6.8, Math.sin(angle) * 6.8, .6)
    if (probeRef.current) probeRef.current.rotation.z = angle + Math.PI / 2
  })
  return <group name="frame-dragging-experiment">
    <group ref={ringsRef}>{[3.35, 4.2, 5.3, 6.7, 8.2].map((radius, index) => <group key={radius}><mesh><torusGeometry args={[radius, .022, 6, 128]} /><meshBasicMaterial color={index < 2 ? '#ff9e62' : '#78dfff'} transparent opacity={.42 - index * .05} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>{Array.from({ length: 5 }, (_, marker) => { const angle = marker / 5 * Math.PI * 2; return <mesh key={marker} position={[Math.cos(angle) * radius, Math.sin(angle) * radius, .08]} rotation={[0, 0, angle - Math.PI / 2]}><coneGeometry args={[.07, .28, 10]} /><meshBasicMaterial color={index < 2 ? '#ffd19a' : '#8fe9ff'} transparent opacity={.74} toneMapped={false} /></mesh> })}</group>)}</group>
    <group ref={probeRef}><mesh><octahedronGeometry args={[.3, 1]} /><meshStandardMaterial color="#c8f4ff" emissive="#62dfff" emissiveIntensity={.7} metalness={.72} roughness={.22} /></mesh><Line points={[[0, 0, 0], [1.5, 0, 0]]} color="#fff0ad" lineWidth={1.5} transparent opacity={.9} depthWrite={false} /></group>
    <Html center position={[7.2, 4.8, .4]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="w-52 border border-cyan-200/28 bg-black/82 p-3 text-left"><p className="text-[8px] uppercase tracking-[.2em] text-cyan-200/66">Kerr frame dragging</p><p className="mt-2 text-[9px] leading-4 text-cyan-50/72">The rotating mass twists local inertial frames. Inner arrows precess faster; the probe cannot remain fixed relative to distant stars.</p></div></Html>
  </group>
}

function RedshiftExperiment() {
  const probeRef = useRef()
  const beamRef = useRef()
  useFrame(() => {
    const phase = (Math.sin(blackHoleSimulationClock.elapsedSeconds * .45) + 1) * .5
    const radius = THREE.MathUtils.lerp(8.5, 3.25, phase)
    probeRef.current?.position.set(radius, 0, .75)
    if (beamRef.current) beamRef.current.material.color.setHSL(THREE.MathUtils.lerp(.58, .01, phase), .92, .62)
  })
  return <group name="redshift-experiment">
    <Line points={[[9.4, 0, .7], [3.15, 0, .7]]} color="#89dcff" lineWidth={4.5} transparent opacity={.08} depthWrite={false} />
    <Line ref={beamRef} points={[[9.4, 0, .72], [3.15, 0, .72]]} color="#89dcff" lineWidth={1.1} transparent opacity={.8} depthWrite={false} />
    <group ref={probeRef}><mesh><sphereGeometry args={[.28, 20, 16]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh><SimulationSparkles count={18} scale={1.5} size={1.1} speed={.22} color="#ffb06b" /></group>
    <Html center position={[0, -5.2, .4]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="w-72 border border-orange-200/28 bg-black/84 p-3"><p className="text-[8px] uppercase tracking-[.2em] text-orange-100/66">Gravitational redshift scanner</p><div className="mt-3 h-2 bg-[linear-gradient(90deg,#635bff,#47caff,#7dffbc,#fff277,#ff9148,#ff3e38)]" /><p className="mt-2 text-[9px] leading-4 text-orange-50/65">As the emitter descends, photons received far away lose energy and shift toward longer, redder wavelengths.</p></div></Html>
  </group>
}

function ClockReadout({ position, title, valueRef, accent }) {
  return <group position={position}>
    <mesh><sphereGeometry args={[0.18, 16, 16]} /><meshBasicMaterial color={accent} toneMapped={false} /></mesh>
    <Html center position={[0, 0.7, 0]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="w-40 border border-amber-100/25 bg-[#090603]/88 px-3 py-2 text-center shadow-[0_0_26px_rgba(255,164,64,.12)]"><p className="text-[8px] uppercase tracking-[0.2em] text-amber-100/60">{title}</p><p ref={valueRef} className="mt-1 font-mono text-sm text-white">00.00 s</p></div></Html>
  </group>
}

function TimeDilationGrid() {
  const groupRef = useRef()
  useFrame(() => {
    if (!groupRef.current) return
    groupRef.current.rotation.z += blackHoleSimulationClock.deltaSeconds * 0.025
    groupRef.current.scale.setScalar(1 + Math.sin(blackHoleSimulationClock.elapsedSeconds * 0.6) * 0.008)
  })
  const radii = [3.05, 3.65, 4.45, 5.45, 6.7, 8.2]
  const spokes = Array.from({ length: 12 }, (_, index) => {
    const angle = index / 12 * Math.PI * 2
    return [[Math.cos(angle) * 2.9, Math.sin(angle) * 2.9, -0.08], [Math.cos(angle) * 8.4, Math.sin(angle) * 8.4, -0.08]]
  })
  return <group ref={groupRef} name="time-dilation-grid" raycast={() => null}>
    {radii.map((radius, index) => <mesh key={radius}><torusGeometry args={[radius, 0.018 + index * 0.002, 6, 128]} /><meshBasicMaterial color={index < 2 ? '#ff9b5b' : index < 4 ? '#ffd58b' : '#86dfff'} transparent opacity={0.34 - index * 0.03} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>)}
    {spokes.map((points, index) => <Line key={index} points={points} color={index % 2 ? '#ffc477' : '#77dfff'} lineWidth={0.38} transparent opacity={0.11} depthWrite={false} toneMapped={false} />)}
    <SimulationSparkles count={70} scale={[17, 17, 2]} size={0.7} speed={0.08} color="#bfeeff" opacity={0.16} />
    <Html center position={[0, -4.25, 0.15]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="border border-orange-200/25 bg-black/75 px-3 py-2 text-center"><p className="text-[8px] uppercase tracking-[0.2em] text-orange-100/70">Proper-time gradient</p><p className="mt-1 text-[8px] text-cyan-100/58">closer rings · slower local clock</p></div></Html>
  </group>
}

function TimeDilationExperiment() {
  const runId = useSolarStore((state) => state.blackHoleExperimentRunId)
  const probeRef = useRef()
  const nearClockRef = useRef()
  const farClockRef = useRef()
  const factorRef = useRef()
  const startedRef = useRef(null)
  useEffect(() => { startedRef.current = null }, [runId])
  useFrame(() => {
    if (startedRef.current == null) startedRef.current = blackHoleSimulationClock.elapsedSeconds
    const elapsed = blackHoleSimulationClock.elapsedSeconds - startedRef.current
    const cycle = (Math.sin(elapsed * 0.42 - Math.PI / 2) + 1) * 0.5
    const radius = THREE.MathUtils.lerp(8.2, 2.82, cycle)
    const factor = Math.sqrt(Math.max(0.035, 1 - EVENT_HORIZON_RADIUS / radius))
    const angle = elapsed * 0.28
    probeRef.current?.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.55)
    if (nearClockRef.current) nearClockRef.current.textContent = `${(elapsed * factor).toFixed(2)} s`
    if (farClockRef.current) farClockRef.current.textContent = `${elapsed.toFixed(2)} s`
    if (factorRef.current) factorRef.current.textContent = `${factor.toFixed(3)}x local rate`
  })
  return <group name="time-dilation-experiment">
    <TimeDilationGrid />
    <ClockReadout position={[-8.8, 1.8, 0.8]} title="Far-field clock" valueRef={farClockRef} accent="#8be7ff" />
    <group ref={probeRef}>
      <mesh rotation={[0, 0, Math.PI / 4]}><octahedronGeometry args={[0.26, 1]} /><meshStandardMaterial color="#ffb868" emissive="#ff7040" emissiveIntensity={0.5} metalness={0.7} roughness={0.24} /></mesh>
      <mesh scale={1.8} raycast={() => null}><sphereGeometry args={[0.26, 18, 18]} /><meshBasicMaterial color="#ff9a58" transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
      <SimulationSparkles count={18} scale={1.8} size={1.1} speed={0.32} color="#ffd39a" opacity={0.48} />
      <Html center position={[0, 0.7, 0]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="w-40 border border-orange-200/28 bg-[#090603]/90 px-3 py-2 text-center"><p className="text-[8px] uppercase tracking-[0.18em] text-orange-100/65">Near-horizon probe</p><p ref={nearClockRef} className="mt-1 font-mono text-sm text-white">00.00 s</p><p ref={factorRef} className="mt-1 text-[8px] uppercase tracking-[0.14em] text-orange-200/70">1.000x local rate</p></div></Html>
    </group>
    <Line points={[[-8.8, 1.8, 0.8], [8.8, 1.8, 0.8]]} color="#8be7ff" lineWidth={0.55} transparent opacity={0.18} depthWrite={false} />
  </group>
}

function InfallGuideField() {
  const fieldRef = useRef()
  useFrame(() => { if (fieldRef.current) fieldRef.current.rotation.z -= blackHoleSimulationClock.deltaSeconds * 0.018 })
  return <group ref={fieldRef} name="infall-guide-field" raycast={() => null}>
    {[3.1, 4.1, 5.3, 6.8, 8.5, 10.4].map((radius, index) => <mesh key={radius}><torusGeometry args={[radius, 0.018, 6, 128]} /><meshBasicMaterial color={index < 2 ? '#ff744f' : index < 4 ? '#ffad62' : '#86dfff'} transparent opacity={0.25 - index * 0.025} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>)}
    <Line points={[[11, -0.7, 2.2], [8.2, 0.5, 2.35], [5.5, 0.95, 2.38], [3.45, 0.2, 2.32], [2.15, -0.58, 2.2]]} color="#ffb66e" lineWidth={3.2} transparent opacity={0.08} depthWrite={false} toneMapped={false} />
    <Line points={[[11, -0.7, 2.2], [8.2, 0.5, 2.35], [5.5, 0.95, 2.38], [3.45, 0.2, 2.32], [2.15, -0.58, 2.2]]} color="#ffd5a2" lineWidth={0.75} transparent opacity={0.52} depthWrite={false} toneMapped={false} />
  </group>
}

function InfallObject() {
  const runId = useSolarStore((state) => state.blackHoleExperimentRunId)
  const objectType = useSolarStore((state) => state.blackHoleInfallType)
  const rootRef = useRef()
  const visualRef = useRef()
  const materialRef = useRef()
  const stretchReadoutRef = useRef()
  const startedRef = useRef(null)
  const baseColor = useMemo(() => new THREE.Color(objectType === 'probe' ? '#d9edff' : objectType === 'fragment' ? '#b8a294' : '#8f7866'), [objectType])
  const redColor = useMemo(() => new THREE.Color('#7a0d08'), [])
  useEffect(() => {
    startedRef.current = null
    if (rootRef.current) rootRef.current.visible = true
  }, [runId, objectType])
  useFrame(() => {
    if (!rootRef.current || !materialRef.current) return
    if (startedRef.current == null) startedRef.current = blackHoleSimulationClock.elapsedSeconds
    const elapsed = blackHoleSimulationClock.elapsedSeconds - startedRef.current
    const t = Math.min(1, elapsed / 6.2)
    const accelerated = 1 - Math.pow(1 - t, 2.35)
    const radius = THREE.MathUtils.lerp(10.6, 1.85, accelerated)
    const arc = Math.sin(accelerated * Math.PI) * 1.7
    rootRef.current.position.set(radius, arc - 0.7, 2.2 + Math.sin(accelerated * Math.PI * 2) * 0.24)
    rootRef.current.rotation.z -= blackHoleSimulationClock.deltaSeconds * (1.2 + accelerated * 5.5)
    const stretch = 1 + Math.pow(accelerated, 4) * 4.8
    visualRef.current?.scale.set(stretch, 1 / Math.sqrt(stretch), 1 / Math.sqrt(stretch))
    materialRef.current.color.lerpColors(baseColor, redColor, accelerated)
    materialRef.current.emissiveIntensity = Math.pow(accelerated, 3) * 0.75
    materialRef.current.opacity = 1 - THREE.MathUtils.smoothstep(accelerated, 0.86, 1)
    if (stretchReadoutRef.current) stretchReadoutRef.current.textContent = `${stretch.toFixed(2)}x tidal stretch`
    if (t >= 1) rootRef.current.visible = false
  })
  return <group name="infall-experiment">
    <InfallGuideField />
    <group ref={rootRef} raycast={() => null}>
    <group ref={visualRef}>
    <mesh>
      {objectType === 'probe' ? <boxGeometry args={[0.62, 0.26, 0.3]} /> : objectType === 'fragment' ? <tetrahedronGeometry args={[0.42, 1]} /> : <dodecahedronGeometry args={[0.46, 2]} />}
      <meshStandardMaterial ref={materialRef} transparent color="#8f7866" emissive="#ff341e" emissiveIntensity={0} metalness={objectType === 'probe' ? 0.7 : 0.08} roughness={objectType === 'probe' ? 0.25 : 0.92} />
    </mesh>
    <mesh scale={1.45} raycast={() => null}><sphereGeometry args={[0.42, 14, 14]} /><meshBasicMaterial color="#ff8057" transparent opacity={0.12} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    {objectType === 'probe' && <mesh position={[0.5, 0, 0]}><cylinderGeometry args={[0.23, 0.23, 0.04, 24]} /><meshStandardMaterial color="#9fc7d7" metalness={0.8} roughness={0.2} /></mesh>}
    {Array.from({ length: 9 }, (_, index) => <mesh key={index} position={[-0.48 - index * 0.22, Math.sin(index * 2.1) * 0.16, Math.cos(index * 1.7) * 0.12]} scale={Math.max(0.04, 0.14 - index * 0.011)}><tetrahedronGeometry args={[1, 0]} /><meshBasicMaterial color={index < 3 ? '#fff1c8' : '#ff7b48'} transparent opacity={0.74 - index * 0.055} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>)}
    <SimulationSparkles count={34} scale={[3.8, 1.2, 1.2]} position={[-1.1, 0, 0]} size={0.95} speed={0.54} color="#ff8b57" opacity={0.52} />
    </group>
    <Html center position={[0, 0.92, 0]} zIndexRange={[0, 2]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-orange-200/30 bg-black/82 px-2 py-1 text-center text-[8px] uppercase tracking-[0.16em] text-orange-50 shadow-[0_0_20px_rgba(255,103,57,.18)]"><span className="block">Infalling {objectType}</span><span ref={stretchReadoutRef} className="mt-1 block font-mono text-[7px] tracking-[0.12em] text-orange-200/75">1.00x tidal stretch</span></div></Html>
    </group>
  </group>
}

const anatomyItems = [
  { id: 'photon-sphere', name: 'Photon sphere', description: 'A region where light can orbit along unstable curved paths.', point: [0, 2.75, 0.15], label: [7.6, 4.5, 1] },
  { id: 'accretion-disk', name: 'Accretion disk', description: 'Superheated matter radiating as it loses energy and spirals inward.', point: [6.4, 0, 0], label: [7.6, 2.4, 1] },
  { id: 'event-horizon', name: 'Event horizon', description: 'The one-way boundary beyond which outward paths no longer escape.', point: [0, -2.45, 0.2], label: [7.6, 0.2, 1] },
  { id: 'lensing-region', name: 'Lensing region', description: 'Strong curvature redirects background light into arcs and rings.', point: [-3.6, 0.5, 0.2], label: [7.6, -2.1, 1] },
  { id: 'relativistic-jets', name: 'Relativistic jets', description: 'Collimated plasma is launched along the rotation axis outside the horizon.', point: [0, 0, 5.2], label: [7.6, -4.4, 1] },
]

function RelativisticJets() {
  return <group raycast={() => null}>
    <mesh position={[0, 0, 5.15]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.7, 7.4, 24, 1, true]} /><meshBasicMaterial color="#8edfff" transparent opacity={0.045} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    <mesh position={[0, 0, -5.15]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.7, 7.4, 24, 1, true]} /><meshBasicMaterial color="#ffb36f" transparent opacity={0.035} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
  </group>
}

function AnatomyOverlay() {
  const visible = useSolarStore((state) => state.blackHoleAnatomyVisible)
  const focus = useSolarStore((state) => state.blackHoleAnatomyFocus)
  const setFocus = useSolarStore((state) => state.setBlackHoleAnatomyFocus)
  if (!visible) return null
  return <group>
    {anatomyItems.map((item) => {
      const active = focus === item.id
      return <group key={item.id}>
        <Line points={[item.point, item.label]} color={active ? '#fff0b0' : '#f2ad64'} lineWidth={active ? 1.25 : 0.65} transparent opacity={active ? 0.88 : 0.42} depthWrite={false} toneMapped={false} raycast={() => null} />
        <mesh position={item.point} scale={active ? 1.35 : 1} raycast={() => null}><sphereGeometry args={[0.09, 12, 12]} /><meshBasicMaterial color={active ? '#ffffff' : '#ffc477'} toneMapped={false} /></mesh>
        <Html center position={item.label} zIndexRange={[0, 2]}><button type="button" onClick={(event) => { event.stopPropagation(); setFocus(item.id) }} title={item.description} className={`w-36 border px-3 py-2 text-center transition ${active ? 'border-amber-100/60 bg-amber-950/92 text-white' : 'border-amber-200/24 bg-[#090603]/88 text-amber-50 hover:border-amber-100/50'}`}><span className="block text-[8px] uppercase tracking-[0.14em]">{item.name}</span></button></Html>
      </group>
    })}
  </group>
}

function OrbitingBody({ body, radius, speed, phase, vertical, positionsRef }) {
  const rootRef = useRef()
  const visualRef = useRef()
  const selectedName = useSolarStore((state) => state.selectedName)
  const hoveredName = useSolarStore((state) => state.hoveredName)
  const labelMode = useSolarStore((state) => state.labelMode)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const selected = selectedName === body.name
  const hovered = hoveredName === body.name
  const orbitPoints = useMemo(() => Array.from({ length: 96 }, (_, index) => {
    const angle = (index / 95) * Math.PI * 2
    return [Math.cos(angle) * radius, Math.sin(angle * 2) * vertical, Math.sin(angle) * radius * 0.48]
  }), [radius, vertical])

  useFrame((_, delta) => {
    if (!rootRef.current) return
    const angle = phase + blackHoleSimulationClock.elapsedSeconds * speed
    rootRef.current.position.set(Math.cos(angle) * radius, Math.sin(angle * 2) * vertical, Math.sin(angle) * radius * 0.48)
    rootRef.current.rotation.y += blackHoleSimulationClock.deltaSeconds * 0.36
    const stored = positionsRef.current[body.name] ?? new THREE.Vector3()
    rootRef.current.getWorldPosition(stored)
    positionsRef.current[body.name] = stored
    if (visualRef.current) visualRef.current.scale.setScalar(THREE.MathUtils.damp(visualRef.current.scale.x, hovered || selected ? 1.08 : 1, 8, delta))
  })

  const interact = {
    onClick: (event) => { event.stopPropagation(); selectBody(body.name) },
    onPointerOver: (event) => { event.stopPropagation(); document.body.style.cursor = 'crosshair'; setHoveredName(body.name) },
    onPointerOut: (event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName(body.name) },
  }
  return <>
    <Line points={orbitPoints} color={selected ? '#ffe4a3' : '#a95f46'} lineWidth={selected ? 1.2 : 0.55} transparent opacity={selected ? 0.52 : 0.11} depthWrite={false} toneMapped={false} raycast={() => null} />
    <group ref={rootRef}>
      <group ref={visualRef}><mesh {...interact}><dodecahedronGeometry args={[body.displayRadius, 3]} /><meshStandardMaterial color={body.color} roughness={0.88} metalness={0.08} emissive={body.color} emissiveIntensity={selected ? 0.22 : 0.07} /></mesh></group>
      <mesh scale={Math.max(body.displayRadius * 2.2, 0.72)} {...interact}><sphereGeometry args={[1, 16, 16]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
      {labelMode !== 'off' && (selected || hovered || selectedName !== blackHoleData.name) && <Html center position={[0, body.displayRadius + 0.34, 0]} distanceFactor={8} zIndexRange={[0, 3]} style={{ pointerEvents: 'auto' }}><button type="button" onClick={(event) => { event.stopPropagation(); selectBody(body.name) }} onPointerDown={(event) => event.stopPropagation()} className={`whitespace-nowrap border px-3 py-2 uppercase backdrop-blur-md transition ${selected ? 'border-amber-100/60 bg-amber-950/82 text-white' : 'border-amber-200/25 bg-[#090603]/78 text-amber-50 hover:border-amber-100/55'}`}><span className="block text-[10px] tracking-[0.18em]">{body.name}</span></button></Html>}
    </group>
  </>
}

export default function BlackHoleShowcase({ positionsRef }) {
  const experiment = useSolarStore((state) => state.blackHoleExperiment)
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectBody = useSolarStore((state) => state.selectBody)
  const setHoveredName = useSolarStore((state) => state.setHoveredName)
  const clearHoveredName = useSolarStore((state) => state.clearHoveredName)
  const labelMode = useSolarStore((state) => state.labelMode)
  const cameraMode = useSolarStore((state) => state.cameraMode)
  useEffect(() => {
    const positions = positionsRef.current
    positions[blackHoleData.name] = new THREE.Vector3(0, 0, 0)
    return () => { delete positions[blackHoleData.name]; deepSpaceBodies.forEach((body) => delete positions[body.name]) }
  }, [positionsRef])
  const interact = {
    onClick: (event) => {
      event.stopPropagation()
      if (cameraMode === 'fly' || event.delta > 4) return
      selectBody(blackHoleData.name)
    },
    onPointerOver: (event) => {
      event.stopPropagation()
      if (cameraMode === 'fly') return
      document.body.style.cursor = 'crosshair'
      setHoveredName(blackHoleData.name)
    },
    onPointerOut: (event) => { event.stopPropagation(); document.body.style.cursor = 'default'; clearHoveredName(blackHoleData.name) },
  }

  return <group rotation={[-0.42, 0.05, 0.1]} name="black-hole-observatory-scale">
    <BlackHoleSimulationClock />
    <AccretionDisk />
    <PhotonRing />
    <InfallingDebris />
    <RelativisticJets />
    {experiment === 'light-bending' && <LightBendingExperiment />}
    {experiment === 'time-dilation' && <TimeDilationExperiment />}
    {experiment === 'infall' && <InfallObject />}
    {experiment === 'frame-dragging' && <FrameDraggingExperiment />}
    {experiment === 'redshift' && <RedshiftExperiment />}
    <AnatomyOverlay />
    <mesh scale={EVENT_HORIZON_RADIUS} renderOrder={9} {...interact}><sphereGeometry args={[1, 64, 64]} /><meshBasicMaterial color="#000000" /></mesh>
    <mesh scale={2.9} renderOrder={8} raycast={() => null}><sphereGeometry args={[1, 48, 48]} /><meshBasicMaterial color="#ffb061" side={THREE.BackSide} transparent opacity={0.035} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
    <mesh scale={4.6} {...interact}><sphereGeometry args={[1, 28, 28]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
    <SimulationSparkles count={72} scale={[17, 7, 17]} size={1.25} speed={0.06} color="#ffc47a" opacity={0.09} raycast={() => null} />
    {deepSpaceBodies.map((body, index) => <OrbitingBody key={body.id} body={body} radius={index === 0 ? 10.2 : 7.9} speed={index === 0 ? 0.11 : -0.17} phase={index * 2.4 + 0.7} vertical={index === 0 ? 1.15 : 0.7} positionsRef={positionsRef} />)}
    {labelMode !== 'off' && selectedName !== blackHoleData.name && <Html center position={[0, 5.4, 0]} distanceFactor={14} zIndexRange={[0, 3]} style={{ pointerEvents: 'none' }}><div className="whitespace-nowrap border border-amber-200/35 bg-[#090603]/86 px-4 py-3 text-center text-amber-50 shadow-[0_0_34px_rgba(255,169,70,.16)]"><span className="block text-sm uppercase tracking-[0.2em]">{blackHoleData.name}</span>{labelMode === 'detailed' && <span className="mt-1 block text-[9px] tracking-[0.08em] text-amber-100/62">Event-horizon observatory - illustrative scale</span>}</div></Html>}
    <pointLight position={[2, 4, 5]} color="#ffb46d" intensity={selectedName === blackHoleData.name ? 24 : 14} distance={28} decay={2} />
  </group>
}
