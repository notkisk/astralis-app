import test from 'node:test'
import assert from 'node:assert/strict'
import { planetOrbitRadius, planetVisualRadius, solarOrbitRadiusFromAu } from '../src/systems/solarVisualScale.js'

test('relative orbital spacing expands the outer solar system without literal scale', () => {
  const mercury = solarOrbitRadiusFromAu(0.387, 'relative')
  const earth = solarOrbitRadiusFromAu(1, 'relative')
  const jupiter = solarOrbitRadiusFromAu(5.203, 'relative')
  const neptune = solarOrbitRadiusFromAu(30.069, 'relative')
  assert.ok(mercury < earth && earth < jupiter && jupiter < neptune)
  assert.ok(neptune - jupiter > earth - mercury)
  assert.ok(neptune < 45)
})

test('relative planet radii preserve physical ordering with readable compression', () => {
  const earth = planetVisualRadius({ radiusKm: '6,371', displayRadius: 0.68 }, 'relative')
  const mercury = planetVisualRadius({ radiusKm: '2,440', displayRadius: 0.38 }, 'relative')
  const jupiter = planetVisualRadius({ radiusKm: '69,911', displayRadius: 1.32 }, 'relative')
  assert.ok(mercury < earth)
  assert.ok(jupiter > earth * 3)
  assert.ok(jupiter < earth * 4)
})

test('planet helper uses semi-major axis in relative mode', () => {
  const body = { semiMajorAxisAu: 9.537, orbitRadius: 18.3 }
  assert.equal(planetOrbitRadius(body, 'relative'), solarOrbitRadiusFromAu(9.537, 'relative'))
})
