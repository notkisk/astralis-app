const DEG = Math.PI / 180
const RAD = 180 / Math.PI
const J2000_MS = Date.parse('2000-01-01T12:00:00Z')
const DAY_MS = 86_400_000

export const normalizeDegrees = (value) => ((value % 360) + 360) % 360

export function observerDateTimeMs(dateMs, localHours, longitudeDeg = 0) {
  const date = new Date(dateMs)
  const midnightUtc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  return midnightUtc + (localHours - longitudeDeg / 15) * 3_600_000
}

export function julianDate(dateMs) {
  return 2451545 + (dateMs - J2000_MS) / DAY_MS
}

export function greenwichSiderealTimeDeg(dateMs) {
  const jd = julianDate(dateMs)
  const centuries = (jd - 2451545) / 36525
  return normalizeDegrees(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * centuries ** 2 - centuries ** 3 / 38_710_000)
}

export function equatorialToHorizontal(raDeg, decDeg, dateMs, latitudeDeg, longitudeDeg) {
  const hourAngle = normalizeDegrees(greenwichSiderealTimeDeg(dateMs) + longitudeDeg - raDeg) * DEG
  const latitude = latitudeDeg * DEG
  const declination = decDeg * DEG
  const sinAltitude = Math.sin(declination) * Math.sin(latitude) + Math.cos(declination) * Math.cos(latitude) * Math.cos(hourAngle)
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude)))
  const azimuth = Math.atan2(
    -Math.sin(hourAngle) * Math.cos(declination),
    Math.sin(declination) * Math.cos(latitude) - Math.cos(declination) * Math.sin(latitude) * Math.cos(hourAngle),
  )
  return { azimuthDeg: normalizeDegrees(azimuth * RAD), altitudeDeg: altitude * RAD }
}

const ORBITS = {
  Mercury: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  Venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  Earth: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  Mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  Jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  Saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  Uranus: [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  Neptune: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
}

function solveEccentricAnomaly(meanAnomaly, eccentricity) {
  let eccentricAnomaly = meanAnomaly
  for (let iteration = 0; iteration < 8; iteration += 1) eccentricAnomaly -= (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) / (1 - eccentricity * Math.cos(eccentricAnomaly))
  return eccentricAnomaly
}

export function heliocentricEclipticPosition(bodyName, dateMs) {
  const orbit = ORBITS[bodyName]
  if (!orbit) return null
  const centuries = (julianDate(dateMs) - 2451545) / 36525
  const [base, rate] = orbit
  const [a, e, inclinationDeg, longitudeDeg, perihelionDeg, nodeDeg] = base.map((value, index) => value + rate[index] * centuries)
  const meanAnomaly = normalizeDegrees(longitudeDeg - perihelionDeg) * DEG
  const eccentricAnomaly = solveEccentricAnomaly(meanAnomaly, e)
  const orbitalX = a * (Math.cos(eccentricAnomaly) - e)
  const orbitalY = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly)
  const argumentPerihelion = (perihelionDeg - nodeDeg) * DEG
  const node = nodeDeg * DEG
  const inclination = inclinationDeg * DEG
  const x1 = orbitalX * Math.cos(argumentPerihelion) - orbitalY * Math.sin(argumentPerihelion)
  const y1 = orbitalX * Math.sin(argumentPerihelion) + orbitalY * Math.cos(argumentPerihelion)
  return [
    (Math.cos(node) * x1 - Math.sin(node) * y1 * Math.cos(inclination)),
    (Math.sin(node) * x1 + Math.cos(node) * y1 * Math.cos(inclination)),
    y1 * Math.sin(inclination),
  ]
}

function moonGeocentricEcliptic(dateMs) {
  const days = (dateMs - J2000_MS) / DAY_MS
  const meanLongitude = normalizeDegrees(218.316 + 13.176396 * days)
  const meanAnomaly = normalizeDegrees(134.963 + 13.064993 * days) * DEG
  const argumentLatitude = normalizeDegrees(93.272 + 13.22935 * days) * DEG
  const longitude = (meanLongitude + 6.289 * Math.sin(meanAnomaly)) * DEG
  const latitude = 5.128 * Math.sin(argumentLatitude) * DEG
  const distanceAu = (385001 - 20905 * Math.cos(meanAnomaly)) / 149_597_870.7
  return [distanceAu * Math.cos(latitude) * Math.cos(longitude), distanceAu * Math.cos(latitude) * Math.sin(longitude), distanceAu * Math.sin(latitude)]
}

function vectorToRaDec([x, y, z], dateMs) {
  const centuries = (julianDate(dateMs) - 2451545) / 36525
  const obliquity = (23.439291 - 0.0130042 * centuries) * DEG
  const equatorialY = y * Math.cos(obliquity) - z * Math.sin(obliquity)
  const equatorialZ = y * Math.sin(obliquity) + z * Math.cos(obliquity)
  return {
    raDeg: normalizeDegrees(Math.atan2(equatorialY, x) * RAD),
    decDeg: Math.atan2(equatorialZ, Math.hypot(x, equatorialY)) * RAD,
  }
}

export function solarSystemEquatorial(bodyName, dateMs) {
  const earth = heliocentricEclipticPosition('Earth', dateMs)
  let relative
  if (bodyName === 'Sun') relative = earth.map((value) => -value)
  else if (bodyName === 'Moon') relative = moonGeocentricEcliptic(dateMs)
  else {
    const target = heliocentricEclipticPosition(bodyName, dateMs)
    if (!target) return null
    relative = target.map((value, index) => value - earth[index])
  }
  return { ...vectorToRaDec(relative, dateMs), distanceAu: Math.hypot(...relative), model: 'low-order-ephemeris' }
}

export function earthSkyDirection(bodyName, dateMs, localHours, latitudeDeg = 51.4779, longitudeDeg = 0) {
  const instant = observerDateTimeMs(dateMs, localHours, longitudeDeg)
  const equatorial = solarSystemEquatorial(bodyName, instant)
  if (!equatorial) return null
  return { ...equatorialToHorizontal(equatorial.raDeg, equatorial.decDeg, instant, latitudeDeg, longitudeDeg), distanceAu: equatorial.distanceAu, model: equatorial.model }
}

const normalize = ([x, y, z]) => {
  const length = Math.hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}
const subtract = (a, b) => a.map((value, index) => value - b[index])
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

export function lunarSkyDirection(bodyName, dateMs) {
  const earth = heliocentricEclipticPosition('Earth', dateMs)
  const moonOffset = moonGeocentricEcliptic(dateMs)
  const moon = earth.map((value, index) => value + moonOffset[index])
  const zenith = normalize(moonOffset.map((value) => -value))
  const north = normalize(subtract([0, 0, 1], zenith.map((value) => value * dot([0, 0, 1], zenith))))
  const east = normalize(cross(north, zenith))
  let relative
  if (bodyName === 'Earth') relative = subtract(earth, moon)
  else if (bodyName === 'Sun') relative = moon.map((value) => -value)
  else {
    const target = heliocentricEclipticPosition(bodyName, dateMs)
    if (!target) return null
    relative = subtract(target, moon)
  }
  const direction = normalize(relative)
  const altitude = Math.asin(Math.max(-1, Math.min(1, dot(direction, zenith))))
  return {
    azimuthDeg: normalizeDegrees(Math.atan2(dot(direction, east), dot(direction, north)) * RAD),
    altitudeDeg: altitude * RAD,
    distanceAu: Math.hypot(...relative),
    model: 'lunar-topocentric',
  }
}

export function starSkyDirection(star, location, dateMs, localHours) {
  if (!star || !Number.isFinite(star.rightAscensionDeg) || !Number.isFinite(star.declinationDeg)) return null
  if (location.directionModel === 'earth-topocentric') {
    const instant = observerDateTimeMs(dateMs, localHours, location.longitudeDeg ?? 0)
    return { ...equatorialToHorizontal(star.rightAscensionDeg, star.declinationDeg, instant, location.latitudeDeg ?? 51.4779, location.longitudeDeg ?? 0), model: 'catalog-j2000' }
  }
  return null
}
