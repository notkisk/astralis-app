import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { getInteriorConfig } from '../src/data/interiorConfigs.js'
import {
  createSphericalShellSector,
  getSphericalSectorCacheSize,
} from '../src/systems/internalStructure/createSphericalSectorGeometry.js'

const PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']

test('keeps animated cutaway materials outside the Solar System fade cache', async () => {
  const scene = await readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8')
  assert.match(scene, /userData=\{\{ preserveDynamicMaterials: true \}\}/)
  assert.match(scene, /owner\.userData\?\.preserveDynamicMaterials/)
  assert.ok(
    scene.indexOf('owner.userData?.preserveDynamicMaterials') < scene.indexOf('materialStates.current.has(material)'),
    'dynamic cutaway materials must be excluded before opacity is cached',
  )
})

test('internal cutaway mode removes background orbit hit targets', async () => {
  const scene = await readFile(new URL('../src/components/SolarScene.jsx', import.meta.url), 'utf8')
  const orbitPath = scene.match(/function OrbitPath\([\s\S]*?function Sun\(/)?.[0] ?? ''
  assert.match(orbitPath, /const structureModeOpen = useSolarStore/)
  assert.match(orbitPath, /const orbitInteract = structureModeOpen\s*\? \{ raycast: \(\) => null \}/)
  assert.match(orbitPath, /<mesh[\s\S]*?\{\.\.\.orbitInteract\}/)
  assert.doesNotMatch(orbitPath, /scale=\{\[planet\.orbitRadius[\s\S]*?onClick=/)
})

test('defines ordered, contiguous, planet-specific layers for all eight planets', () => {
  const signatures = new Set()

  for (const planetName of PLANETS) {
    const config = getInteriorConfig(planetName)
    assert.ok(config, `${planetName} is missing an internal structure configuration`)
    assert.ok(config.layers.length >= 3, `${planetName} needs at least three layers`)
    assert.match(config.scientificDisclaimer, /simplified for visualization/i)

    let previousOuterRadius = 0
    for (const layer of config.layers) {
      assert.equal(layer.innerRadius, previousOuterRadius, `${planetName}/${layer.id} is not contiguous`)
      assert.ok(layer.outerRadius > layer.innerRadius, `${planetName}/${layer.id} has no thickness`)
      assert.ok(layer.outerRadius <= 1, `${planetName}/${layer.id} exceeds the planet radius`)
      assert.ok(layer.materialType, `${planetName}/${layer.id} has no material type`)
      assert.ok(layer.composition, `${planetName}/${layer.id} has no composition`)
      assert.ok(['high', 'model-dependent', 'inferred'].includes(layer.confidence))
      previousOuterRadius = layer.outerRadius
    }

    assert.equal(previousOuterRadius, 1, `${planetName} does not reach the exterior surface`)
    signatures.add(config.layers.map((layer) => `${layer.materialType}:${layer.outerRadius}`).join('|'))
  }

  assert.equal(signatures.size, PLANETS.length, 'Every planet should have a distinct interior profile')
})

test('encodes the key planet-specific proportions and material identities', () => {
  assert.ok(getInteriorConfig('Mercury').layers[0].outerRadius >= 0.8)
  assert.equal(getInteriorConfig('Earth').layers.length, 5)
  assert.equal(getInteriorConfig('Earth').layers[1].materialType, 'liquid-metal')
  assert.equal(getInteriorConfig('Jupiter').layers[0].boundaryStyle, 'diffuse')
  assert.equal(getInteriorConfig('Saturn').layers[2].id, 'helium-rain')
  assert.equal(getInteriorConfig('Uranus').layers[1].materialType, 'ice-mixture')
  assert.equal(getInteriorConfig('Neptune').layers[1].materialType, 'ice-mixture')
})

test('builds closed spherical shell sectors with curved and cut-face material groups', () => {
  const visibleAngle = Math.PI * 1.42
  const geometry = createSphericalShellSector({
    innerRadius: 0.45,
    outerRadius: 1.3,
    visibleAngle,
    radialSegments: 28,
    verticalSegments: 20,
  })

  assert.equal(geometry.groups.length, 2)
  assert.equal(geometry.groups[0].materialIndex, 0)
  assert.equal(geometry.groups[1].materialIndex, 1)
  assert.ok(geometry.groups[0].count > 0)
  assert.ok(geometry.groups[1].count > 0)
  assert.equal(geometry.groups[0].count + geometry.groups[1].count, geometry.index.count)
  assert.equal(geometry.userData.internalStructure.closedCutFaces, true)

  const positions = geometry.getAttribute('position').array
  let maximumVertexRadius = 0
  for (let index = 0; index < positions.length; index += 3) {
    maximumVertexRadius = Math.max(maximumVertexRadius, Math.hypot(positions[index], positions[index + 1], positions[index + 2]))
  }
  assert.ok(Math.abs(maximumVertexRadius - 1.3) < 1e-5)

  for (const attributeName of ['position', 'normal', 'uv']) {
    const values = geometry.getAttribute(attributeName).array
    assert.equal(Array.from(values).every(Number.isFinite), true, `${attributeName} contains a non-finite value`)
  }
})

test('generates valid cached geometry for every layer of every planet', () => {
  const before = getSphericalSectorCacheSize()
  const generated = []

  for (const planetName of PLANETS) {
    const config = getInteriorConfig(planetName)
    const visibleAngle = config.visibleAngleDeg * Math.PI / 180
    for (const layer of config.layers) {
      const geometry = createSphericalShellSector({
        innerRadius: layer.innerRadius * 1.42,
        outerRadius: layer.outerRadius * 1.42,
        visibleAngle,
        radialSegments: 24,
        verticalSegments: 16,
      })
      assert.equal(geometry.userData.internalStructure.closedCutFaces, true)
      assert.ok(geometry.index.count > 0)
      generated.push(geometry)
    }
  }

  const afterGeneration = getSphericalSectorCacheSize()
  assert.ok(afterGeneration > before)

  const firstLayer = getInteriorConfig('Earth').layers[0]
  const first = createSphericalShellSector({
    innerRadius: firstLayer.innerRadius * 1.42,
    outerRadius: firstLayer.outerRadius * 1.42,
    visibleAngle: getInteriorConfig('Earth').visibleAngleDeg * Math.PI / 180,
    radialSegments: 24,
    verticalSegments: 16,
  })
  assert.equal(first, generated[getInteriorConfig('Mercury').layers.length + getInteriorConfig('Venus').layers.length])
  assert.equal(getSphericalSectorCacheSize(), afterGeneration)
})

test('rejects invalid sector dimensions', () => {
  assert.throws(() => createSphericalShellSector({ innerRadius: 1, outerRadius: 1 }), RangeError)
  assert.throws(() => createSphericalShellSector({ innerRadius: -0.1, outerRadius: 1 }), RangeError)
  assert.throws(() => createSphericalShellSector({ visibleAngle: Math.PI * 2 }), RangeError)
})
