import assert from 'node:assert/strict'
import test from 'node:test'
import { compareRadii, measureObjects, measurementConstants, physicalPositionKm, radiusInKm } from '../src/systems/sceneTools/measurementMath.js'
import { convertDistanceFromKm, formatDistanceKm } from '../src/systems/units/distanceUnits.js'

test('converts solar radii before comparing with kilometers', () => {
  assert.equal(radiusInKm('1 solar radii'), measurementConstants.SOLAR_RADIUS_KM)
  const result = compareRadii('Sun', '696,340', 'Mars', '3,390')
  assert.ok(result)
  assert.ok(Math.abs(result.ratio - 205.41) < 0.1)
  assert.match(result.message, /Sun's radius is about 205x Mars's radius/)
})

test('describes the smaller object without reversing the relationship', () => {
  const result = compareRadii('Mars', '3,390', 'Sun', '696,340')
  assert.ok(result)
  assert.ok(result.ratio < 0.005)
  assert.match(result.message, /Sun is about 205x larger/)
})

test('rejects missing or non-physical radii', () => {
  assert.equal(radiusInKm('Illustrative scale'), null)
  assert.equal(compareRadii('A', 'unknown', 'B', '3,390'), null)
})

const earth = {
  id: 'Earth', name: 'Earth', objectType: 'planet',
  raw: { name: 'Earth', semiMajorAxisAu: 1, orbitalPeriodDays: 365.25, orbitRadius: 8.4 },
}

const voyager = {
  id: 'voyager-1', name: 'Voyager 1', objectType: 'spacecraft',
  raw: {
    name: 'Voyager 1',
    ephemeris: [
      { date: '2012-08-25T00:00:00Z', positionKm: [-3889905731.070188, -14394702539.8607, 10420695968.68827], referenceFrame: 'heliocentric', source: 'JPL Horizons', quality: 'ephemeris' },
      { date: '2026-07-18T00:00:00Z', positionKm: [-4798104172.800462, -20380466897.73331, 14745762510.32349], referenceFrame: 'heliocentric', source: 'JPL Horizons', quality: 'ephemeris' },
      { date: '2035-01-01T00:00:00Z', positionKm: [-5346106617.916236, -24007169562.52787, 17366298702.92953], referenceFrame: 'heliocentric', source: 'JPL Horizons', quality: 'ephemeris' },
    ],
  },
}

test('uses scientific ephemerides rather than compressed display coordinates for Voyager 1', () => {
  const result = measureObjects(earth, voyager, Date.parse('2026-07-18T00:00:00Z'), () => null)
  assert.equal(result.available, true)
  assert.ok(Math.abs(result.distanceKm - 25_511_743_682) < 100_000, result.distanceKm)
  assert.ok(result.distanceAu > 170 && result.distanceAu < 173)
  assert.equal(result.quality, 'ephemeris-backed')
  assert.match(result.measurementFrame, /never render-space/)
})

test('interpolates within an ephemeris but reports dates outside its range', () => {
  const middle = physicalPositionKm(voyager, Date.parse('2020-01-01T00:00:00Z'), () => null)
  assert.equal(middle.available, true)
  const beforeLaunch = physicalPositionKm(voyager, Date.parse('1970-01-01T00:00:00Z'), () => null)
  assert.equal(beforeLaunch.available, false)
  assert.match(beforeLaunch.message, /available from/)
})

test('formats one canonical kilometer distance as km, miles, or AU without unreadable precision', () => {
  const distanceKm = 25_500_000_000
  assert.equal(formatDistanceKm(distanceKm, 'km'), '25.5 billion km')
  assert.equal(formatDistanceKm(distanceKm, 'mi'), '15.8 billion mi')
  assert.equal(formatDistanceKm(distanceKm, 'au'), '170.5 AU')
  assert.ok(Math.abs(convertDistanceFromKm(1.609344, 'mi') - 1) < 1e-10)
})
