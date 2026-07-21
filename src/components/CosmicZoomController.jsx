import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { cosmicScaleRuntime, cosmicScaleForDomain, cosmicUiSnapshot, SOLAR_OVERVIEW_SCALE } from '../systems/cosmicScaleRuntime'
import { cosmicCameraDistanceForScale } from '../systems/cosmicScale'
import { cosmicCameraLandingDirection } from '../systems/cosmicScale/cameraLanding'
import { useSolarStore } from '../store/useSolarStore'

const clampWheelDelta = (value) => Math.max(-180, Math.min(180, value))
const normalizedWheelDelta = (event) => event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1)
const cloneControlsTarget = (controlsRef, fallback) => controlsRef.current?.target.clone() ?? fallback.clone()
const smoothstep = (start, end, value) => {
  const t = THREE.MathUtils.clamp((value - start) / (end - start), 0, 1)
  return t * t * (3 - 2 * t)
}

export function CosmicZoomController({ controlsRef, positionsRef }) {
  const { camera, gl } = useThree()
  const cosmicZoomEnabled = useSolarStore((state) => state.cosmicZoomEnabled)
  const cosmicJumpRequest = useSolarStore((state) => state.cosmicJumpRequest)
  const cameraMode = useSolarStore((state) => state.cameraMode)
  const structureModeOpen = useSolarStore((state) => state.structureModeOpen)
  const solarTourStep = useSolarStore((state) => state.solarTourStep)
  const selectedName = useSolarStore((state) => state.selectedName)
  const selectedObjectId = useSolarStore((state) => state.selectedObjectId)
  const selectedDeepSkyObjectId = useSolarStore((state) => state.selectedDeepSkyObjectId)
  const explorerMode = useSolarStore((state) => state.explorerMode)
  const starView = useSolarStore((state) => state.starView)
  const publishCosmicSnapshot = useSolarStore((state) => state.publishCosmicSnapshot)
  const consumeCosmicJumpRequest = useSolarStore((state) => state.consumeCosmicJumpRequest)
  const setCosmicCameraLandingActive = useSolarStore((state) => state.setCosmicCameraLandingActive)
  const syncCosmicExplorerMode = useSolarStore((state) => state.syncCosmicExplorerMode)
  const publishAccumulator = useRef(1)
  const instantJumpRef = useRef(false)
  const touchDistanceRef = useRef(null)
  const lastScaleRef = useRef(cosmicScaleRuntime.getSnapshot().scale)
  const lastDomainRef = useRef(cosmicScaleRuntime.getSnapshot().domainId)
  const pendingCameraSyncRef = useRef(false)
  const jumpLandingRef = useRef(null)
  const offsetDirection = useMemo(() => new THREE.Vector3(0, 0.36, 1).normalize(), [])
  const landingStepRotation = useMemo(() => new THREE.Quaternion(), [])
  const identityRotation = useMemo(() => new THREE.Quaternion(), [])
  const currentDirection = useMemo(() => new THREE.Vector3(), [])
  const desiredPosition = useMemo(() => new THREE.Vector3(), [])
  const originTarget = useMemo(() => new THREE.Vector3(), [])
  const isolatedStarView = explorerMode === 'stars' && starView === 'observatory'

  useEffect(() => {
    publishCosmicSnapshot(cosmicUiSnapshot())
  }, [publishCosmicSnapshot])

  useEffect(() => {
    if (!cosmicJumpRequest) return
    const target = Number.isFinite(cosmicJumpRequest.scale)
      ? cosmicJumpRequest.scale
      : cosmicScaleForDomain(cosmicJumpRequest.domainId)
    const startTarget = cloneControlsTarget(controlsRef, originTarget)
    const startDirection = camera.position.clone().sub(originTarget)
    if (startDirection.lengthSq() < 0.001) startDirection.copy(offsetDirection)
    else startDirection.normalize()
    const endDirection = new THREE.Vector3(...cosmicCameraLandingDirection(cosmicJumpRequest.domainId)).normalize()
    jumpLandingRef.current = {
      domainId: cosmicJumpRequest.domainId,
      elapsed: 0,
      duration: 1.35,
      startTarget,
      startDirection,
      rotation: new THREE.Quaternion().setFromUnitVectors(startDirection, endDirection),
    }
    setCosmicCameraLandingActive(true)
    pendingCameraSyncRef.current = true
    instantJumpRef.current = Boolean(cosmicJumpRequest.instant)
    if (cosmicJumpRequest.instant) cosmicScaleRuntime.setScale(target)
    else cosmicScaleRuntime.setTargetScale(target)
    consumeCosmicJumpRequest(cosmicJumpRequest.id)
  }, [camera, consumeCosmicJumpRequest, controlsRef, cosmicJumpRequest, offsetDirection, originTarget, setCosmicCameraLandingActive])

  useEffect(() => {
    const canvas = gl.domElement
    const canNavigate = (event) => cosmicZoomEnabled
      && !(explorerMode === 'stars' && starView === 'observatory')
      && !selectedDeepSkyObjectId
      && cameraMode === 'orbit'
      && !structureModeOpen
      && solarTourStep < 0
      && !(event.target instanceof Element && event.target.closest('[data-ui-surface]'))

    const onWheel = (event) => {
      if (!canNavigate(event)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const modifier = event.shiftKey ? 2.7 : event.ctrlKey || event.metaKey ? 0.24 : 1
      const liveScale = cosmicScaleRuntime.getSnapshot().scale
      const galacticCorridor = smoothstep(19.15, 19.55, liveScale) * (1 - smoothstep(20.58, 20.9, liveScale))
      const corridorTravelGain = THREE.MathUtils.lerp(1, 0.62, galacticCorridor)
      // Browser wheel-down has a positive delta: advance to a larger cosmic
      // scale and a farther camera distance. Wheel-up does the exact inverse.
      cosmicScaleRuntime.applyZoomInput(clampWheelDelta(normalizedWheelDelta(event)) * modifier * corridorTravelGain)
    }

    const onTouchStart = (event) => {
      if (event.touches.length !== 2 || !canNavigate(event)) return
      touchDistanceRef.current = Math.hypot(
        event.touches[0].clientX - event.touches[1].clientX,
        event.touches[0].clientY - event.touches[1].clientY,
      )
    }

    const onTouchMove = (event) => {
      if (event.touches.length !== 2 || touchDistanceRef.current == null || !canNavigate(event)) return
      const distance = Math.hypot(
        event.touches[0].clientX - event.touches[1].clientX,
        event.touches[0].clientY - event.touches[1].clientY,
      )
      event.preventDefault()
      cosmicScaleRuntime.applyZoomInput((touchDistanceRef.current - distance) * 1.6)
      touchDistanceRef.current = distance
    }

    const clearTouch = () => { touchDistanceRef.current = null }
    canvas.addEventListener('wheel', onWheel, { capture: true, passive: false })
    canvas.addEventListener('touchstart', onTouchStart, { capture: true, passive: true })
    canvas.addEventListener('touchmove', onTouchMove, { capture: true, passive: false })
    canvas.addEventListener('touchend', clearTouch, { capture: true, passive: true })
    canvas.addEventListener('touchcancel', clearTouch, { capture: true, passive: true })
    return () => {
      canvas.removeEventListener('wheel', onWheel, true)
      canvas.removeEventListener('touchstart', onTouchStart, true)
      canvas.removeEventListener('touchmove', onTouchMove, true)
      canvas.removeEventListener('touchend', clearTouch, true)
      canvas.removeEventListener('touchcancel', clearTouch, true)
    }
  }, [cameraMode, cosmicZoomEnabled, explorerMode, gl.domElement, selectedDeepSkyObjectId, solarTourStep, starView, structureModeOpen])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || event.target?.closest?.('[data-ui-surface]')) return
      if (solarTourStep >= 0) return
      if (event.key === 'Home') cosmicScaleRuntime.setTargetScale(SOLAR_OVERVIEW_SCALE)
      if (event.key.toLowerCase() === 'g') cosmicScaleRuntime.setTargetScale(cosmicScaleForDomain('milky-way'))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [solarTourStep])

  useFrame((_, delta) => {
    const snapshot = cosmicScaleRuntime.update(delta)
    const liveCameraTransitionActive = useSolarStore.getState().cameraTransitionActive
    const focusedMapStar = explorerMode === 'stars' && starView === 'map' && Boolean(selectedObjectId)
    const scaleChanged = Math.abs(snapshot.scale - lastScaleRef.current) > 0.00001
    const instantJump = scaleChanged && instantJumpRef.current
    if (scaleChanged) instantJumpRef.current = false
    if (instantJump || (focusedMapStar && liveCameraTransitionActive)) pendingCameraSyncRef.current = false
    else if (scaleChanged && liveCameraTransitionActive) pendingCameraSyncRef.current = true
    lastScaleRef.current = snapshot.scale
    if (snapshot.domainId !== lastDomainRef.current) {
      lastDomainRef.current = snapshot.domainId
      if (snapshot.domainId === 'black-hole') syncCosmicExplorerMode('deep-space', 'Astra Black Hole')
      else if (snapshot.domainId === 'interstellar' || snapshot.domainId === 'local-stars' || snapshot.domainId === 'stellar-neighborhood' || snapshot.domainId === 'galactic-region' || snapshot.domainId === 'milky-way' || snapshot.domainId === 'galactic-center') syncCosmicExplorerMode('stars')
      else syncCosmicExplorerMode('solar')
      camera.near = snapshot.domain.camera.near
      camera.far = snapshot.domain.camera.far
      camera.updateProjectionMatrix()
    }

    const activeJumpLanding = jumpLandingRef.current
    const shouldSyncCamera = scaleChanged || pendingCameraSyncRef.current || Boolean(activeJumpLanding)
    if (cosmicZoomEnabled && !isolatedStarView && controlsRef.current && cameraMode === 'orbit' && !liveCameraTransitionActive && shouldSyncCamera && !instantJump) {
      const controls = controlsRef.current
      const recenter = smoothstep(13.15, 14.35, snapshot.scale)
      const selectedCosmicTarget = explorerMode === 'stars' && selectedName
        ? positionsRef?.current?.[selectedObjectId] ?? positionsRef?.current?.[selectedName]
        : null
      if (activeJumpLanding) {
        activeJumpLanding.elapsed += Math.min(delta, 0.05)
        const landingProgress = smoothstep(0, activeJumpLanding.duration, activeJumpLanding.elapsed)
        controls.target.lerpVectors(activeJumpLanding.startTarget, originTarget, landingProgress)
        landingStepRotation.slerpQuaternions(identityRotation, activeJumpLanding.rotation, landingProgress)
        currentDirection.copy(activeJumpLanding.startDirection).applyQuaternion(landingStepRotation).normalize()
      }
      else if (selectedCosmicTarget) controls.target.lerp(selectedCosmicTarget, 1 - Math.exp(-delta * 6.8))
      else if (recenter > 0) controls.target.lerp(originTarget, 1 - Math.exp(-delta * (2.4 + recenter * 3.2)))
      else if (snapshot.scale < 12.6 && explorerMode === 'solar' && selectedName && positionsRef?.current?.[selectedName]) {
        const focusRestore = 1 - smoothstep(11.8, 12.6, snapshot.scale)
        controls.target.lerp(positionsRef.current[selectedName], 1 - Math.exp(-delta * (1.8 + focusRestore * 3.4)))
      }
      if (!activeJumpLanding) {
        currentDirection.copy(camera.position).sub(controls.target)
        if (currentDirection.lengthSq() < 0.001) currentDirection.copy(offsetDirection)
        else currentDirection.normalize()
        currentDirection.lerp(offsetDirection, recenter * 0.018).normalize()
      }
      desiredPosition.copy(controls.target).addScaledVector(currentDirection, cosmicCameraDistanceForScale(snapshot.scale))
      const galacticCorridor = smoothstep(19.15, 19.55, snapshot.scale) * (1 - smoothstep(20.58, 20.9, snapshot.scale))
      const cameraResponse = THREE.MathUtils.lerp(9.8, 7.2, galacticCorridor)
      const visualDelta = Math.min(delta, 1 / 30)
      camera.position.lerp(desiredPosition, 1 - Math.exp(-visualDelta * cameraResponse))
      controls.update()
      const remainingCameraError = camera.position.distanceTo(desiredPosition)
      const remainingTargetError = controls.target.distanceTo(originTarget)
      const landingSettled = activeJumpLanding && snapshot.atRest && remainingCameraError <= 0.025 && remainingTargetError <= 0.01
      if (landingSettled) {
        jumpLandingRef.current = null
        setCosmicCameraLandingActive(false)
      }
      pendingCameraSyncRef.current = scaleChanged || remainingCameraError > 0.025 || Boolean(activeJumpLanding && !landingSettled)
    }

    publishAccumulator.current += delta
    const inGalacticCorridor = snapshot.scale >= 19.05 && snapshot.scale <= 20.95
    const galacticFrameDue = inGalacticCorridor && !snapshot.atRest && publishAccumulator.current >= 0.05
    if (publishAccumulator.current >= 0.12 || galacticFrameDue || snapshot.domainId !== useSolarStore.getState().cosmicDomainId) {
      publishAccumulator.current = 0
      if (controlsRef.current) {
        gl.domElement.dataset.cosmicCameraTarget = controlsRef.current.target.toArray().map((value) => value.toFixed(2)).join(',')
        gl.domElement.dataset.cosmicCameraDistance = camera.position.distanceTo(controlsRef.current.target).toFixed(2)
        gl.domElement.dataset.cosmicCameraTransition = String(liveCameraTransitionActive)
        gl.domElement.dataset.cosmicCameraSyncPending = String(pendingCameraSyncRef.current)
      }
      publishCosmicSnapshot(cosmicUiSnapshot(snapshot))
    }
  })

  return null
}
