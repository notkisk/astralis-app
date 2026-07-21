import { assertFiniteNumber, clamp } from './constants.js'
import { COSMIC_SCALE_LIMITS } from './domains.js'

export const DEFAULT_ZOOM_OPTIONS = Object.freeze({
  minScale: COSMIC_SCALE_LIMITS.minScale,
  maxScale: COSMIC_SCALE_LIMITS.maxScale,
  responseHz: 3.15,
  inputSensitivity: 0.00205,
  velocitySensitivity: 0.00042,
  maxVelocity: 7,
  maxDeltaSeconds: 0.25,
  restScaleEpsilon: 0.0001,
  restVelocityEpsilon: 0.0001,
})

export function resolveZoomOptions(options = {}) {
  const resolved = { ...DEFAULT_ZOOM_OPTIONS, ...options }
  const finiteKeys = ['minScale', 'maxScale', 'responseHz', 'inputSensitivity', 'velocitySensitivity', 'maxVelocity', 'maxDeltaSeconds', 'restScaleEpsilon', 'restVelocityEpsilon']
  finiteKeys.forEach((key) => assertFiniteNumber(resolved[key], key))
  if (resolved.maxScale <= resolved.minScale) throw new RangeError('maxScale must be greater than minScale')
  if (resolved.responseHz <= 0) throw new RangeError('responseHz must be greater than zero')
  if (resolved.maxVelocity <= 0) throw new RangeError('maxVelocity must be greater than zero')
  if (resolved.maxDeltaSeconds <= 0) throw new RangeError('maxDeltaSeconds must be greater than zero')
  if (resolved.restScaleEpsilon < 0 || resolved.restVelocityEpsilon < 0) throw new RangeError('rest epsilons cannot be negative')
  return Object.freeze(resolved)
}

export function createZoomState(scale, options = {}) {
  const config = resolveZoomOptions(options)
  assertFiniteNumber(scale, 'scale')
  const targetScale = options.targetScale ?? scale
  const velocity = options.velocity ?? 0
  assertFiniteNumber(targetScale, 'targetScale')
  assertFiniteNumber(velocity, 'velocity')
  return Object.freeze({
    scale: clamp(scale, config.minScale, config.maxScale),
    targetScale: clamp(targetScale, config.minScale, config.maxScale),
    velocity: clamp(velocity, -config.maxVelocity, config.maxVelocity),
  })
}

function readZoomState(state, config) {
  if (!state || typeof state !== 'object') throw new TypeError('state must be a zoom state object')
  assertFiniteNumber(state.scale, 'state.scale')
  assertFiniteNumber(state.targetScale, 'state.targetScale')
  assertFiniteNumber(state.velocity, 'state.velocity')
  return {
    scale: clamp(state.scale, config.minScale, config.maxScale),
    targetScale: clamp(state.targetScale, config.minScale, config.maxScale),
    velocity: clamp(state.velocity, -config.maxVelocity, config.maxVelocity),
  }
}

export function setZoomTarget(state, targetScale, options = {}) {
  const config = resolveZoomOptions(options)
  const current = readZoomState(state, config)
  assertFiniteNumber(targetScale, 'targetScale')
  return Object.freeze({ ...current, targetScale: clamp(targetScale, config.minScale, config.maxScale) })
}

export function shiftZoomTarget(state, deltaScale, options = {}) {
  const config = resolveZoomOptions(options)
  const current = readZoomState(state, config)
  assertFiniteNumber(deltaScale, 'deltaScale')
  const velocityImpulse = options.velocityImpulse ?? 0
  assertFiniteNumber(velocityImpulse, 'velocityImpulse')
  return Object.freeze({
    ...current,
    targetScale: clamp(current.targetScale + deltaScale, config.minScale, config.maxScale),
    velocity: clamp(current.velocity + velocityImpulse, -config.maxVelocity, config.maxVelocity),
  })
}

export function applyZoomInput(state, inputDelta, options = {}) {
  const config = resolveZoomOptions(options)
  assertFiniteNumber(inputDelta, 'inputDelta')
  return shiftZoomTarget(state, inputDelta * config.inputSensitivity, {
    ...config,
    velocityImpulse: inputDelta * config.velocitySensitivity,
  })
}

export function isZoomAtRest(state, options = {}) {
  const config = resolveZoomOptions(options)
  const current = readZoomState(state, config)
  return Math.abs(current.targetScale - current.scale) <= config.restScaleEpsilon
    && Math.abs(current.velocity) <= config.restVelocityEpsilon
}

export function integrateZoom(state, deltaSeconds, options = {}) {
  const config = resolveZoomOptions(options)
  const current = readZoomState(state, config)
  assertFiniteNumber(deltaSeconds, 'deltaSeconds')
  if (deltaSeconds < 0) throw new RangeError('deltaSeconds cannot be negative')
  if (deltaSeconds === 0) return Object.freeze(current)

  const delta = Math.min(deltaSeconds, config.maxDeltaSeconds)
  const omega = Math.PI * 2 * config.responseHz
  const error = current.scale - current.targetScale
  const coefficient = current.velocity + omega * error
  const decay = Math.exp(-omega * delta)
  let scale = current.targetScale + (error + coefficient * delta) * decay
  let velocity = (current.velocity - omega * coefficient * delta) * decay

  scale = clamp(scale, config.minScale, config.maxScale)
  velocity = clamp(velocity, -config.maxVelocity, config.maxVelocity)
  if ((scale <= config.minScale && velocity < 0) || (scale >= config.maxScale && velocity > 0)) velocity = 0

  if (Math.abs(current.targetScale - scale) <= config.restScaleEpsilon && Math.abs(velocity) <= config.restVelocityEpsilon) {
    scale = current.targetScale
    velocity = 0
  }

  return Object.freeze({ scale, targetScale: current.targetScale, velocity })
}
