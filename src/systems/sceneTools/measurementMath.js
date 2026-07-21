const AU_KM = 149_597_870.7
const LIGHT_SPEED_KM_S = 299_792.458
const LIGHT_YEAR_KM = 9.4607304725808e12
const SOLAR_RADIUS_KM = 696_340
const J2000_MS = Date.parse('2000-01-01T12:00:00Z')

const moonOrbitKm = {
  Moon: 384_400, Phobos: 9_376, Deimos: 23_463, Io: 421_700, Europa: 671_100,
  Ganymede: 1_070_400, Callisto: 1_882_700, Titan: 1_221_870, Enceladus: 238_020,
  Titania: 435_910, Triton: 354_759,
}

const moonPeriodDays = {
  Moon: 27.3217, Phobos: 0.3189, Deimos: 1.263, Io: 1.769, Europa: 3.551,
  Ganymede: 7.155, Callisto: 16.689, Titan: 15.945, Enceladus: 1.37,
  Titania: 8.706, Triton: 5.877,
}

// JPL's published low-precision Keplerian elements and century rates (J2000;
// intended for educational positions over the app's modern mission timeline).
const planetElements = {
  Mercury: [[.38709927, .00000037], [.20563593, .00001906], [7.00497902, -.00594749], [252.2503235, 149472.67411175], [77.45779628, .16047689], [48.33076593, -.12534081]],
  Venus: [[.72333566, .0000039], [.00677672, -.00004107], [3.39467605, -.0007889], [181.9790995, 58517.81538729], [131.60246718, .00268329], [76.67984255, -.27769418]],
  Earth: [[1.00000261, .00000562], [.01671123, -.00004392], [-.00001531, -.01294668], [100.46457166, 35999.37244981], [102.93768193, .32327364], [0, 0]],
  Mars: [[1.52371034, .00001847], [.0933941, .00007882], [1.84969142, -.00813131], [-4.55343205, 19140.30268499], [-23.94362959, .44441088], [49.55953891, -.29257343]],
  Jupiter: [[5.202887, -.00011607], [.04838624, -.00013253], [1.30439695, -.00183714], [34.39644051, 3034.74612775], [14.72847983, .21252668], [100.47390909, .20469106]],
  Saturn: [[9.53667594, -.0012506], [.05386179, -.00050991], [2.48599187, .00193609], [49.95424423, 1222.49362201], [92.59887831, -.41897216], [113.66242448, -.28867794]],
  Uranus: [[19.18916464, -.00196176], [.04725744, -.00004397], [.77263783, -.00242939], [313.23810451, 428.48202785], [170.9542763, .40805281], [74.01692503, .04240589]],
  Neptune: [[30.06992276, .00026291], [.00859048, .00005105], [1.77004347, .00035372], [-55.12002969, 218.45945325], [44.96476227, -.32241464], [131.78422574, -.00508664]],
}

const numericValue = (value) => Number(String(value ?? '').replace(/,/g, '').match(/[\d.]+/)?.[0])
const daysSinceJ2000 = (dateMs) => (dateMs - J2000_MS) / 86_400_000
const add = (a, b) => a.map((value, index) => value + b[index])

export function radiusInKm(value) {
  const numeric = numericValue(value)
  if (!Number.isFinite(numeric) || numeric <= 0) return null
  return /solar\s+radi/i.test(String(value)) ? numeric * SOLAR_RADIUS_KM : numeric
}

export function compareRadii(fromName, fromRadius, toName, toRadius) {
  const fromKm = radiusInKm(fromRadius)
  const toKm = radiusInKm(toRadius)
  if (!fromKm || !toKm) return null
  const ratio = fromKm / toKm
  const larger = ratio >= 1
  const factor = larger ? ratio : 1 / ratio
  const precision = factor >= 100 ? 0 : factor >= 10 ? 1 : 2
  return {
    fromKm, toKm, ratio,
    message: larger
      ? `${fromName}'s radius is about ${factor.toFixed(precision)}x ${toName}'s radius.`
      : `${fromName}'s radius is about ${ratio.toPrecision(3)}x ${toName}'s radius; ${toName} is about ${factor.toFixed(precision)}x larger.`,
  }
}

const positionResult = (positionKm, options = {}) => ({
  available: true,
  positionKm,
  referenceFrame: 'heliocentric',
  quality: 'modeled',
  source: 'Analytic educational ephemeris',
  ...options,
})

const unavailable = (message, options = {}) => ({ available: false, message, ...options })

function stellarPositionKm(raw) {
  if (!Number.isFinite(raw?.distanceLightYears)) return unavailable('No catalog distance is available for this star.')
  const distanceKm = raw.distanceLightYears * LIGHT_YEAR_KM
  const ra = (raw.rightAscensionDeg ?? 0) * Math.PI / 180
  const dec = (raw.declinationDeg ?? 0) * Math.PI / 180
  return positionResult([
    distanceKm * Math.cos(dec) * Math.cos(ra),
    distanceKm * Math.sin(dec),
    distanceKm * Math.cos(dec) * Math.sin(ra),
  ], { quality: 'catalog', source: 'Catalog distance and equatorial direction', referenceFrame: 'heliocentric catalog approximation' })
}

function planetPositionKm(raw, dateMs) {
  if (!Number.isFinite(raw?.semiMajorAxisAu) || !Number.isFinite(raw?.orbitalPeriodDays)) return unavailable('No orbital elements are available for this planet.')
  const elements = planetElements[raw.name]
  if (!elements) return unavailable(`No low-precision scientific elements are configured for ${raw.name}.`)
  const centuries = daysSinceJ2000(dateMs) / 36_525
  const [a, e, inclination, meanLongitude, longitudePerihelion, longitudeNode] = elements.map(([base, rate]) => base + rate * centuries)
  const toRadians = Math.PI / 180
  const meanAnomaly = ((meanLongitude - longitudePerihelion) % 360 + 360) % 360 * toRadians
  let eccentricAnomaly = meanAnomaly
  for (let iteration = 0; iteration < 8; iteration += 1) eccentricAnomaly -= (eccentricAnomaly - e * Math.sin(eccentricAnomaly) - meanAnomaly) / (1 - e * Math.cos(eccentricAnomaly))
  const orbitalX = a * (Math.cos(eccentricAnomaly) - e)
  const orbitalY = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly)
  const node = longitudeNode * toRadians
  const argumentPerihelion = (longitudePerihelion - longitudeNode) * toRadians
  const tilt = inclination * toRadians
  const cosNode = Math.cos(node); const sinNode = Math.sin(node)
  const cosPeri = Math.cos(argumentPerihelion); const sinPeri = Math.sin(argumentPerihelion)
  const cosTilt = Math.cos(tilt); const sinTilt = Math.sin(tilt)
  const x = (cosPeri * cosNode - sinPeri * sinNode * cosTilt) * orbitalX + (-sinPeri * cosNode - cosPeri * sinNode * cosTilt) * orbitalY
  const y = (cosPeri * sinNode + sinPeri * cosNode * cosTilt) * orbitalX + (-sinPeri * sinNode + cosPeri * cosNode * cosTilt) * orbitalY
  const z = sinPeri * sinTilt * orbitalX + cosPeri * sinTilt * orbitalY
  return positionResult([x * AU_KM, y * AU_KM, z * AU_KM], {
    quality: 'modeled',
    source: 'JPL low-precision Keplerian elements (J2000 century rates)',
    referenceFrame: 'heliocentric ecliptic J2000 approximation',
  })
}

function moonPositionKm(raw, dateMs, getObject) {
  const parent = getObject(raw?.parentName)
  const parentPosition = parent ? physicalPositionKm(parent, dateMs, getObject) : null
  const distanceKm = moonOrbitKm[raw?.name]
  const periodDays = moonPeriodDays[raw?.name]
  if (!parentPosition?.available || !distanceKm || !periodDays) return unavailable(`No supported physical orbit is available for ${raw?.name ?? 'this moon'}.`)
  const angle = (raw.localOrbit ?? 0) + daysSinceJ2000(dateMs) / periodDays * Math.PI * 2
  return positionResult(add(parentPosition.positionKm, [Math.cos(angle) * distanceKm, Math.sin(angle) * distanceKm, 0]), {
    quality: 'modeled', source: 'Mean parent-relative circular orbit model', referenceFrame: 'heliocentric ecliptic approximation',
  })
}

function ephemerisSampleHeliocentric(sample, getObject) {
  if (sample.referenceFrame === 'heliocentric' || sample.referenceFrame === 'barycentric') return sample.positionKm
  if (sample.referenceFrame === 'planetocentric' && sample.centerId) {
    const center = getObject(sample.centerId)
    const centerPosition = physicalPositionKm(center, Date.parse(sample.date), getObject)
    return centerPosition.available ? add(centerPosition.positionKm, sample.positionKm) : null
  }
  return null
}

function interpolateEphemeris(raw, dateMs, getObject) {
  const samples = raw?.ephemeris
  if (!Array.isArray(samples) || samples.length < 2) return null
  const ordered = [...samples].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  const firstMs = Date.parse(ordered[0].date)
  const lastMs = Date.parse(ordered.at(-1).date)
  if (dateMs < firstMs || dateMs > lastMs) {
    return unavailable(`${raw.name} scientific position is available from ${new Date(firstMs).toLocaleDateString('en-US')} to ${new Date(lastMs).toLocaleDateString('en-US')}.`, {
      validFrom: ordered[0].date, validTo: ordered.at(-1).date,
    })
  }
  const right = Math.max(1, ordered.findIndex((sample) => Date.parse(sample.date) >= dateMs))
  const left = right - 1
  const from = ordered[left]
  const to = ordered[right]
  const fromKm = ephemerisSampleHeliocentric(from, getObject)
  const toKm = ephemerisSampleHeliocentric(to, getObject)
  if (!fromKm || !toKm) return unavailable(`${raw.name} ephemeris sample reference frame could not be converted to heliocentric coordinates.`)
  const fromMs = Date.parse(from.date)
  const toMs = Date.parse(to.date)
  const amount = Math.max(0, Math.min(1, (dateMs - fromMs) / Math.max(1, toMs - fromMs)))
  return positionResult(fromKm.map((value, index) => value + (toKm[index] - value) * amount), {
    quality: from.quality === 'ephemeris' && to.quality === 'ephemeris' ? 'ephemeris' : 'reconstructed',
    source: from.source === to.source ? from.source : `${from.source}; ${to.source}`,
    referenceFrame: 'heliocentric ecliptic J2000 after source-frame conversion',
    validFrom: ordered[0].date,
    validTo: ordered.at(-1).date,
  })
}

function modeledEarthOrbit(raw, dateMs, getObject) {
  const model = raw?.ephemerisModel
  if (!model || model.type !== 'earth-orbit') return null
  const startMs = Date.parse(raw.startDate)
  const endMs = Date.parse(raw.endDate)
  if (dateMs < startMs || dateMs > endMs) return unavailable(`${raw.name} modeled orbit is only available during its operational interval.`, { validFrom: raw.startDate, validTo: raw.endDate })
  const earth = getObject('earth') ?? getObject('Earth')
  const earthPosition = physicalPositionKm(earth, dateMs, getObject)
  if (!earthPosition?.available) return unavailable('Earth position is unavailable for the spacecraft reference-frame conversion.')
  const phase = (dateMs - Date.parse(model.epoch)) / (model.periodMinutes * 60_000) * Math.PI * 2
  const inclination = model.inclinationDeg * Math.PI / 180
  const node = model.ascendingNodeDeg * Math.PI / 180
  const local = [
    model.radiusKm * (Math.cos(node) * Math.cos(phase) - Math.sin(node) * Math.sin(phase) * Math.cos(inclination)),
    model.radiusKm * Math.sin(phase) * Math.sin(inclination),
    model.radiusKm * (Math.sin(node) * Math.cos(phase) + Math.cos(node) * Math.sin(phase) * Math.cos(inclination)),
  ]
  return positionResult(add(earthPosition.positionKm, local), {
    quality: model.quality,
    source: model.source,
    referenceFrame: 'heliocentric after Earth-centered model conversion',
    validFrom: raw.startDate,
    validTo: raw.endDate,
  })
}

function spacecraftPositionKm(raw, dateMs, getObject) {
  return interpolateEphemeris(raw, dateMs, getObject) ?? modeledEarthOrbit(raw, dateMs, getObject) ?? unavailable(`No scientific ephemeris is configured for ${raw?.name ?? 'this spacecraft'}.`)
}

export function physicalPositionKm(object, dateMs, getObject) {
  if (!object) return unavailable('Unknown scene object.')
  if (object.name === 'Sun') return positionResult([0, 0, 0], { quality: 'reference', source: 'Heliocentric origin', referenceFrame: 'heliocentric' })
  if (object.objectType === 'planet') return planetPositionKm(object.raw, dateMs)
  if (object.objectType === 'moon') return moonPositionKm(object.raw, dateMs, getObject)
  if (object.objectType === 'star') return stellarPositionKm(object.raw)
  if (object.objectType === 'spacecraft') return spacecraftPositionKm(object.raw, dateMs, getObject)
  return unavailable(`No scientific position model is configured for ${object.name}.`)
}

export function physicalPositionAu(object, dateMs, getObject) {
  const result = physicalPositionKm(object, dateMs, getObject)
  return result.available ? result.positionKm.map((value) => value / AU_KM) : null
}

export function measureObjects(from, to, dateMs, getObject) {
  const fromPosition = physicalPositionKm(from, dateMs, getObject)
  const toPosition = physicalPositionKm(to, dateMs, getObject)
  if (!fromPosition.available || !toPosition.available) {
    return unavailable(!fromPosition.available ? fromPosition.message : toPosition.message, {
      fromStatus: fromPosition, toStatus: toPosition,
    })
  }
  const distanceKm = Math.hypot(
    fromPosition.positionKm[0] - toPosition.positionKm[0],
    fromPosition.positionKm[1] - toPosition.positionKm[1],
    fromPosition.positionKm[2] - toPosition.positionKm[2],
  )
  return {
    available: true,
    distanceKm,
    distanceAu: distanceKm / AU_KM,
    oneWaySeconds: distanceKm / LIGHT_SPEED_KM_S,
    roundTripSeconds: distanceKm / LIGHT_SPEED_KM_S * 2,
    dateIso: new Date(dateMs).toISOString(),
    reconstructed: ['reconstructed', 'modeled'].includes(fromPosition.quality) || ['reconstructed', 'modeled'].includes(toPosition.quality),
    quality: fromPosition.quality === 'ephemeris' || toPosition.quality === 'ephemeris' ? 'ephemeris-backed' : 'modeled',
    measurementFrame: 'scientific/data-space positions; never render-space coordinates',
    fromPositionSource: fromPosition.source,
    toPositionSource: toPosition.source,
  }
}

export function formatDistanceValue(value, digits = 3) {
  if (!Number.isFinite(value)) return 'Unavailable'
  return value.toLocaleString('en-US', { maximumFractionDigits: digits })
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return 'Unavailable'
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 2 : 1)} seconds`
  if (seconds < 3600) return `${(seconds / 60).toFixed(2)} minutes`
  if (seconds < 86_400) return `${(seconds / 3600).toFixed(2)} hours`
  if (seconds < 31_557_600) return `${(seconds / 86_400).toFixed(2)} days`
  return `${(seconds / 31_557_600).toFixed(2)} years`
}

export const measurementConstants = { AU_KM, LIGHT_SPEED_KM_S, LIGHT_YEAR_KM, SOLAR_RADIUS_KM }
