import {
  assertFiniteNumber,
  METERS_PER_ASTRONOMICAL_UNIT,
  METERS_PER_KILOPARSEC,
  METERS_PER_LIGHT_YEAR,
  METERS_PER_PARSEC,
} from './constants.js'
import { normalizeDomainId } from './domains.js'

const IDENTITY_BASIS = Object.freeze([
  Object.freeze([1, 0, 0]),
  Object.freeze([0, 1, 0]),
  Object.freeze([0, 0, 1]),
])

function readVector3(value, name) {
  const vector = Array.isArray(value) || ArrayBuffer.isView(value)
    ? [value[0], value[1], value[2]]
    : [value?.x, value?.y, value?.z]
  vector.forEach((component, index) => assertFiniteNumber(component, `${name}[${index}]`))
  return vector
}

function normalizeAxis(axis, name) {
  const vector = readVector3(axis, name)
  const length = Math.hypot(vector[0], vector[1], vector[2])
  if (length < 1e-12) throw new RangeError(`${name} must have non-zero length`)
  return vector.map((component) => component / length)
}

function normalizeBasis(value) {
  if (value == null) return IDENTITY_BASIS
  const axes = Array.isArray(value) && value.length === 9 && !Array.isArray(value[0])
    ? [value.slice(0, 3), value.slice(3, 6), value.slice(6, 9)]
    : value
  if (!Array.isArray(axes) || axes.length !== 3) throw new TypeError('basis must contain three axes')
  const basis = axes.map((axis, index) => normalizeAxis(axis, `basis[${index}]`))
  const dot = (left, right) => left[0] * right[0] + left[1] * right[1] + left[2] * right[2]
  if (Math.abs(dot(basis[0], basis[1])) > 1e-7 || Math.abs(dot(basis[0], basis[2])) > 1e-7 || Math.abs(dot(basis[1], basis[2])) > 1e-7) {
    throw new RangeError('basis axes must be orthogonal')
  }
  return Object.freeze(basis.map((axis) => Object.freeze(axis)))
}

function writeVector3(output, x, y, z) {
  if (!output) return [x, y, z]
  if (typeof output.set === 'function') {
    output.set(x, y, z)
    return output
  }
  if (Array.isArray(output) || ArrayBuffer.isView(output)) {
    output[0] = x
    output[1] = y
    output[2] = z
    return output
  }
  output.x = x
  output.y = y
  output.z = z
  return output
}

export function createReferenceFrame(options = {}) {
  const metersPerUnit = options.metersPerUnit ?? 1
  assertFiniteNumber(metersPerUnit, 'metersPerUnit')
  if (metersPerUnit <= 0) throw new RangeError('metersPerUnit must be greater than zero')
  const originMeters = Object.freeze(readVector3(options.originMeters ?? [0, 0, 0], 'originMeters'))
  return Object.freeze({
    id: String(options.id ?? 'custom'),
    label: String(options.label ?? options.id ?? 'Custom frame'),
    originMeters,
    metersPerUnit,
    basis: normalizeBasis(options.basis),
  })
}

export const REFERENCE_FRAMES = Object.freeze({
  planetary: createReferenceFrame({ id: 'planetary', label: 'Body-centered planetary frame', metersPerUnit: 1_000_000 }),
  'inner-solar-system': createReferenceFrame({ id: 'inner-solar-system', label: 'Inner heliocentric frame', metersPerUnit: METERS_PER_ASTRONOMICAL_UNIT }),
  'outer-solar-system': createReferenceFrame({ id: 'outer-solar-system', label: 'Outer heliocentric frame', metersPerUnit: METERS_PER_ASTRONOMICAL_UNIT }),
  'trans-neptunian': createReferenceFrame({ id: 'trans-neptunian', label: 'Trans-Neptunian heliocentric frame', metersPerUnit: METERS_PER_ASTRONOMICAL_UNIT * 100 }),
  'oort-cloud': createReferenceFrame({ id: 'oort-cloud', label: 'Oort Cloud frame', metersPerUnit: METERS_PER_ASTRONOMICAL_UNIT * 1_000 }),
  interstellar: createReferenceFrame({ id: 'interstellar', label: 'Interstellar boundary frame', metersPerUnit: METERS_PER_LIGHT_YEAR * 0.1 }),
  'local-stars': createReferenceFrame({ id: 'local-stars', label: 'Sun-centered stellar frame', metersPerUnit: METERS_PER_LIGHT_YEAR }),
  'stellar-neighborhood': createReferenceFrame({ id: 'stellar-neighborhood', label: 'Extended stellar-neighborhood frame', metersPerUnit: METERS_PER_LIGHT_YEAR * 100 }),
  'galactic-region': createReferenceFrame({ id: 'galactic-region', label: 'Local galactic-region frame', metersPerUnit: METERS_PER_LIGHT_YEAR * 1_000 }),
  'milky-way': createReferenceFrame({ id: 'milky-way', label: 'Milky Way frame', metersPerUnit: METERS_PER_KILOPARSEC }),
  'galactic-center': createReferenceFrame({ id: 'galactic-center', label: 'Galactic-center approach frame', metersPerUnit: METERS_PER_KILOPARSEC }),
  'black-hole': createReferenceFrame({ id: 'black-hole', label: 'Black-hole laboratory frame', metersPerUnit: METERS_PER_PARSEC }),
})

export function referenceFrameForDomain(domainId) {
  const normalized = normalizeDomainId(domainId)
  if (!normalized) throw new RangeError(`Unknown cosmic domain: ${domainId}`)
  return REFERENCE_FRAMES[normalized]
}

export function metersToRenderUnits(meters, frameOrMetersPerUnit) {
  assertFiniteNumber(meters, 'meters')
  const scale = typeof frameOrMetersPerUnit === 'number' ? frameOrMetersPerUnit : frameOrMetersPerUnit?.metersPerUnit
  assertFiniteNumber(scale, 'metersPerUnit')
  if (scale <= 0) throw new RangeError('metersPerUnit must be greater than zero')
  return meters / scale
}

export function renderUnitsToMeters(units, frameOrMetersPerUnit) {
  assertFiniteNumber(units, 'units')
  const scale = typeof frameOrMetersPerUnit === 'number' ? frameOrMetersPerUnit : frameOrMetersPerUnit?.metersPerUnit
  assertFiniteNumber(scale, 'metersPerUnit')
  if (scale <= 0) throw new RangeError('metersPerUnit must be greater than zero')
  return units * scale
}

export function worldToFrameVector(worldVectorMeters, frame, output) {
  const vector = readVector3(worldVectorMeters, 'worldVectorMeters')
  const { basis, metersPerUnit } = frame
  return writeVector3(
    output,
    (vector[0] * basis[0][0] + vector[1] * basis[0][1] + vector[2] * basis[0][2]) / metersPerUnit,
    (vector[0] * basis[1][0] + vector[1] * basis[1][1] + vector[2] * basis[1][2]) / metersPerUnit,
    (vector[0] * basis[2][0] + vector[1] * basis[2][1] + vector[2] * basis[2][2]) / metersPerUnit,
  )
}

export function frameToWorldVector(frameVector, frame, output) {
  const vector = readVector3(frameVector, 'frameVector')
  const { basis, metersPerUnit } = frame
  const x = vector[0] * metersPerUnit
  const y = vector[1] * metersPerUnit
  const z = vector[2] * metersPerUnit
  return writeVector3(
    output,
    basis[0][0] * x + basis[1][0] * y + basis[2][0] * z,
    basis[0][1] * x + basis[1][1] * y + basis[2][1] * z,
    basis[0][2] * x + basis[1][2] * y + basis[2][2] * z,
  )
}

export function worldToFramePosition(worldPositionMeters, frame, output) {
  const world = readVector3(worldPositionMeters, 'worldPositionMeters')
  const relative = [
    world[0] - frame.originMeters[0],
    world[1] - frame.originMeters[1],
    world[2] - frame.originMeters[2],
  ]
  return worldToFrameVector(relative, frame, output)
}

export function frameToWorldPosition(framePosition, frame, output) {
  const worldVector = frameToWorldVector(framePosition, frame)
  return writeVector3(
    output,
    worldVector[0] + frame.originMeters[0],
    worldVector[1] + frame.originMeters[1],
    worldVector[2] + frame.originMeters[2],
  )
}

export function convertPositionBetweenFrames(position, fromFrame, toFrame, output) {
  return worldToFramePosition(frameToWorldPosition(position, fromFrame), toFrame, output)
}

export function convertVectorBetweenFrames(vector, fromFrame, toFrame, output) {
  return worldToFrameVector(frameToWorldVector(vector, fromFrame), toFrame, output)
}

export const toRenderPosition = worldToFramePosition
export const toWorldPosition = frameToWorldPosition
