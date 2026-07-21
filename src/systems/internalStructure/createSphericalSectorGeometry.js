import * as THREE from 'three'

const geometryCache = new Map()

const roundKey = (value) => Number(value).toFixed(5)

function sphericalPoint(radius, polar, azimuth) {
  const sinPolar = Math.sin(polar)
  return [
    radius * sinPolar * Math.sin(azimuth),
    radius * Math.cos(polar),
    radius * sinPolar * Math.cos(azimuth),
  ]
}

function addVertex(target, position, normal, uv) {
  const index = target.positions.length / 3
  target.positions.push(...position)
  target.normals.push(...normal)
  target.uvs.push(...uv)
  return index
}

function addShellSurface(target, radius, startAngle, visibleAngle, radialSegments, verticalSegments, inward = false) {
  const rowLength = radialSegments + 1
  const firstVertex = target.positions.length / 3

  for (let polarIndex = 0; polarIndex <= verticalSegments; polarIndex += 1) {
    const polar = (polarIndex / verticalSegments) * Math.PI
    for (let radialIndex = 0; radialIndex <= radialSegments; radialIndex += 1) {
      const azimuth = startAngle + (radialIndex / radialSegments) * visibleAngle
      const position = sphericalPoint(radius, polar, azimuth)
      const normalScale = inward ? -1 / Math.max(radius, 0.00001) : 1 / Math.max(radius, 0.00001)
      const sphericalU = ((azimuth / (Math.PI * 2)) % 1 + 1) % 1
      addVertex(
        target,
        position,
        position.map((component) => component * normalScale),
        [sphericalU, 1 - polarIndex / verticalSegments],
      )
    }
  }

  for (let polarIndex = 0; polarIndex < verticalSegments; polarIndex += 1) {
    for (let radialIndex = 0; radialIndex < radialSegments; radialIndex += 1) {
      const a = firstVertex + polarIndex * rowLength + radialIndex
      const b = a + rowLength
      const c = b + 1
      const d = a + 1
      if (inward) target.indices.push(a, d, b, b, d, c)
      else target.indices.push(a, b, d, b, c, d)
    }
  }
}

function addCutFace(target, innerRadius, outerRadius, azimuth, verticalSegments, side) {
  const firstVertex = target.positions.length / 3
  const normal = side === 'start'
    ? [-Math.cos(azimuth), 0, Math.sin(azimuth)]
    : [Math.cos(azimuth), 0, -Math.sin(azimuth)]

  for (let polarIndex = 0; polarIndex <= verticalSegments; polarIndex += 1) {
    const polar = (polarIndex / verticalSegments) * Math.PI
    const outer = sphericalPoint(outerRadius, polar, azimuth)
    const inner = sphericalPoint(innerRadius, polar, azimuth)
    addVertex(target, outer, normal, [1, polarIndex / verticalSegments])
    addVertex(target, inner, normal, [innerRadius / Math.max(outerRadius, 0.00001), polarIndex / verticalSegments])
  }

  for (let polarIndex = 0; polarIndex < verticalSegments; polarIndex += 1) {
    const outerA = firstVertex + polarIndex * 2
    const innerA = outerA + 1
    const outerB = outerA + 2
    const innerB = outerA + 3
    if (side === 'start') target.indices.push(outerA, innerA, outerB, outerB, innerA, innerB)
    else target.indices.push(outerA, outerB, innerA, outerB, innerB, innerA)
  }
}

export function createSphericalShellSector({
  innerRadius = 0,
  outerRadius = 1,
  visibleAngle = THREE.MathUtils.degToRad(260),
  startAngle = (Math.PI * 2 - visibleAngle) / 2,
  radialSegments = 72,
  verticalSegments = 48,
} = {}) {
  if (!(outerRadius > 0) || innerRadius < 0 || innerRadius >= outerRadius) {
    throw new RangeError('Spherical sectors require 0 <= innerRadius < outerRadius.')
  }
  if (!(visibleAngle > 0) || visibleAngle >= Math.PI * 2) {
    throw new RangeError('visibleAngle must be greater than 0 and less than 2 PI.')
  }

  const safeRadialSegments = Math.max(12, Math.floor(radialSegments))
  const safeVerticalSegments = Math.max(8, Math.floor(verticalSegments))
  const key = [innerRadius, outerRadius, visibleAngle, startAngle].map(roundKey).join(':') + `:${safeRadialSegments}:${safeVerticalSegments}`
  const cached = geometryCache.get(key)
  if (cached) return cached

  const target = { positions: [], normals: [], uvs: [], indices: [] }
  addShellSurface(target, outerRadius, startAngle, visibleAngle, safeRadialSegments, safeVerticalSegments)
  if (innerRadius > 0.00001) {
    addShellSurface(target, innerRadius, startAngle, visibleAngle, safeRadialSegments, safeVerticalSegments, true)
  }
  const curvedIndexCount = target.indices.length
  addCutFace(target, innerRadius, outerRadius, startAngle, safeVerticalSegments, 'start')
  addCutFace(target, innerRadius, outerRadius, startAngle + visibleAngle, safeVerticalSegments, 'end')

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(target.positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(target.normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(target.uvs, 2))
  geometry.setIndex(target.indices)
  geometry.clearGroups()
  geometry.addGroup(0, curvedIndexCount, 0)
  geometry.addGroup(curvedIndexCount, target.indices.length - curvedIndexCount, 1)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  geometry.userData.internalStructure = {
    innerRadius,
    outerRadius,
    visibleAngle,
    startAngle,
    closedCutFaces: true,
  }
  geometryCache.set(key, geometry)
  return geometry
}

export function getSphericalSectorCacheSize() {
  return geometryCache.size
}
