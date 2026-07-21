import { assertFiniteNumber, clamp, metersToScale, scaleToMeters } from './constants.js'
import { calculateDomainOpacities, getCosmicDomain, resolveCosmicDomain } from './domains.js'
import {
  createReferenceFrame,
  frameToWorldPosition,
  REFERENCE_FRAMES,
  referenceFrameForDomain,
  worldToFramePosition,
} from './referenceFrames.js'
import {
  applyZoomInput,
  createZoomState,
  integrateZoom,
  isZoomAtRest,
  resolveZoomOptions,
  setZoomTarget,
  shiftZoomTarget,
} from './zoom.js'

function statesEqual(left, right) {
  return left.scale === right.scale && left.targetScale === right.targetScale && left.velocity === right.velocity
}

export class CosmicScaleRuntime {
  constructor(options = {}) {
    this.zoomOptions = resolveZoomOptions(options.zoom)
    const scale = options.scale ?? 11.2
    this.zoomState = createZoomState(scale, {
      ...this.zoomOptions,
      targetScale: options.targetScale ?? scale,
      velocity: options.velocity ?? 0,
    })
    this.domain = resolveCosmicDomain(this.zoomState.scale, options.domainId)
    this.automaticReferenceFrame = options.referenceFrame == null
    this.referenceFrame = options.referenceFrame == null
      ? referenceFrameForDomain(this.domain.id)
      : this.resolveReferenceFrame(options.referenceFrame)
    this.listeners = new Set()
    this.snapshot = this.createSnapshot()
    if (typeof options.onChange === 'function') this.listeners.add(options.onChange)
  }

  resolveReferenceFrame(frame) {
    if (typeof frame === 'string') {
      const existing = REFERENCE_FRAMES[frame]
      if (!existing) throw new RangeError(`Unknown reference frame: ${frame}`)
      return existing
    }
    if (frame?.metersPerUnit && frame?.originMeters && frame?.basis) return frame
    return createReferenceFrame(frame)
  }

  createSnapshot() {
    const opacities = Object.freeze(calculateDomainOpacities(this.zoomState.scale))
    return Object.freeze({
      scale: this.zoomState.scale,
      targetScale: this.zoomState.targetScale,
      velocity: this.zoomState.velocity,
      distanceMeters: scaleToMeters(this.zoomState.scale),
      targetDistanceMeters: scaleToMeters(this.zoomState.targetScale),
      domainId: this.domain.id,
      domain: this.domain,
      domainOpacities: opacities,
      referenceFrame: this.referenceFrame,
      atRest: isZoomAtRest(this.zoomState, this.zoomOptions),
    })
  }

  commit(previousSnapshot) {
    this.snapshot = this.createSnapshot()
    for (const listener of [...this.listeners]) listener(this.snapshot, previousSnapshot)
    return this.snapshot
  }

  getSnapshot = () => this.snapshot

  subscribe = (listener, options = {}) => {
    if (typeof listener !== 'function') throw new TypeError('listener must be a function')
    this.listeners.add(listener)
    if (options.emitCurrent === true) listener(this.snapshot, this.snapshot)
    return () => this.listeners.delete(listener)
  }

  update(deltaSeconds) {
    const previousSnapshot = this.snapshot
    const nextState = integrateZoom(this.zoomState, deltaSeconds, this.zoomOptions)
    const nextDomain = resolveCosmicDomain(nextState.scale, this.domain.id)
    const domainChanged = nextDomain.id !== this.domain.id
    if (statesEqual(nextState, this.zoomState) && !domainChanged) return this.snapshot
    this.zoomState = nextState
    this.domain = nextDomain
    if (domainChanged && this.automaticReferenceFrame) this.referenceFrame = referenceFrameForDomain(nextDomain.id)
    return this.commit(previousSnapshot)
  }

  tick(deltaSeconds) {
    return this.update(deltaSeconds)
  }

  applyZoomInput(inputDelta, options = {}) {
    const previousSnapshot = this.snapshot
    this.zoomState = applyZoomInput(this.zoomState, inputDelta, { ...this.zoomOptions, ...options })
    return this.commit(previousSnapshot)
  }

  zoomBy(deltaScale, options = {}) {
    const previousSnapshot = this.snapshot
    this.zoomState = shiftZoomTarget(this.zoomState, deltaScale, { ...this.zoomOptions, ...options })
    return this.commit(previousSnapshot)
  }

  setTargetScale(targetScale) {
    const previousSnapshot = this.snapshot
    this.zoomState = setZoomTarget(this.zoomState, targetScale, this.zoomOptions)
    return this.commit(previousSnapshot)
  }

  setTargetDistanceMeters(meters) {
    return this.setTargetScale(metersToScale(meters))
  }

  setScale(scale, options = {}) {
    assertFiniteNumber(scale, 'scale')
    const previousSnapshot = this.snapshot
    const nextScale = clamp(scale, this.zoomOptions.minScale, this.zoomOptions.maxScale)
    this.zoomState = createZoomState(nextScale, {
      ...this.zoomOptions,
      targetScale: options.preserveTarget ? this.zoomState.targetScale : nextScale,
      velocity: options.preserveVelocity ? this.zoomState.velocity : 0,
    })
    this.domain = resolveCosmicDomain(nextScale, options.preserveDomain ? this.domain.id : null)
    if (this.automaticReferenceFrame) this.referenceFrame = referenceFrameForDomain(this.domain.id)
    return this.commit(previousSnapshot)
  }

  setDistanceMeters(meters, options) {
    return this.setScale(metersToScale(meters), options)
  }

  setDomain(domainId, options = {}) {
    const domain = getCosmicDomain(domainId)
    if (!domain) throw new RangeError(`Unknown cosmic domain: ${domainId}`)
    if (options.moveScale === false) {
      const previousSnapshot = this.snapshot
      this.domain = domain
      if (this.automaticReferenceFrame) this.referenceFrame = referenceFrameForDomain(domain.id)
      return this.commit(previousSnapshot)
    }
    return this.setScale(domain.focusScale)
  }

  setReferenceFrame(frame) {
    const previousSnapshot = this.snapshot
    this.referenceFrame = this.resolveReferenceFrame(frame)
    this.automaticReferenceFrame = false
    return this.commit(previousSnapshot)
  }

  useAutomaticReferenceFrame() {
    const previousSnapshot = this.snapshot
    this.automaticReferenceFrame = true
    this.referenceFrame = referenceFrameForDomain(this.domain.id)
    return this.commit(previousSnapshot)
  }

  toRenderPosition(worldPositionMeters, output) {
    return worldToFramePosition(worldPositionMeters, this.referenceFrame, output)
  }

  toWorldPosition(renderPosition, output) {
    return frameToWorldPosition(renderPosition, this.referenceFrame, output)
  }

  destroy() {
    this.listeners.clear()
  }
}

export function createCosmicScaleRuntime(options) {
  return new CosmicScaleRuntime(options)
}
