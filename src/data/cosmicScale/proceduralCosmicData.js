const TAU = Math.PI * 2

const STAR_PALETTE = [
  { limit: 0.7, color: [1, 0.42, 0.24], size: 0.72 },
  { limit: 0.84, color: [1, 0.68, 0.36], size: 0.88 },
  { limit: 0.93, color: [1, 0.86, 0.56], size: 1 },
  { limit: 0.975, color: [0.9, 0.94, 1], size: 1.14 },
  { limit: 0.996, color: [0.62, 0.76, 1], size: 1.32 },
  { limit: 1, color: [0.4, 0.58, 1], size: 1.52 },
]

const GALAXY_COLORS = {
  bulge: [[1, 0.76, 0.43], [1, 0.9, 0.68], [1, 0.58, 0.3]],
  disk: [[0.62, 0.78, 1], [0.9, 0.93, 1], [1, 0.76, 0.48]],
  arm: [[0.46, 0.7, 1], [0.75, 0.86, 1], [1, 0.84, 0.58]],
  haze: [[0.34, 0.5, 0.82], [0.78, 0.58, 0.36], [0.48, 0.66, 0.94]],
  dust: [[0.018, 0.012, 0.02], [0.045, 0.025, 0.025], [0.065, 0.038, 0.024]],
}

function equatorialPosition(rightAscensionDeg, declinationDeg, distanceLightYears) {
  const ra = rightAscensionDeg * Math.PI / 180
  const dec = declinationDeg * Math.PI / 180
  const planar = distanceLightYears * Math.cos(dec)
  return [planar * Math.cos(ra), distanceLightYears * Math.sin(dec), planar * Math.sin(ra)]
}

export const FEATURED_LOCAL_STARS = Object.freeze([
  { id: 'sun', name: 'Sun', spectralClass: 'G2V', distanceLightYears: 0, color: '#ffd66c', size: 1.35, positionLy: [0, 0, 0] },
  { id: 'proxima-centauri', name: 'Proxima Centauri', spectralClass: 'M5.5V', distanceLightYears: 4.24, color: '#ff6546', size: 0.92, positionLy: equatorialPosition(217.43, -62.68, 4.24) },
  { id: 'alpha-centauri-a', name: 'Alpha Centauri A', spectralClass: 'G2V', distanceLightYears: 4.37, color: '#ffe5a0', size: 1.2, positionLy: equatorialPosition(219.9, -60.83, 4.37) },
  { id: 'alpha-centauri-b', name: 'Alpha Centauri B', spectralClass: 'K1V', distanceLightYears: 4.37, color: '#ffbd65', size: 1.08, positionLy: equatorialPosition(220.18, -60.7, 4.37) },
  { id: 'barnards-star', name: "Barnard's Star", spectralClass: 'M4V', distanceLightYears: 5.96, color: '#ff7750', size: 0.88, positionLy: equatorialPosition(269.45, 4.69, 5.96) },
  { id: 'wolf-359', name: 'Wolf 359', spectralClass: 'M6V', distanceLightYears: 7.86, color: '#ff5c42', size: 0.84, positionLy: equatorialPosition(247.04, 7.01, 7.86) },
  { id: 'sirius', name: 'Sirius', spectralClass: 'A1V', distanceLightYears: 8.6, color: '#d9e8ff', size: 1.48, positionLy: equatorialPosition(101.29, -16.72, 8.6) },
  { id: 'procyon', name: 'Procyon', spectralClass: 'F5IV-V', distanceLightYears: 11.46, color: '#fff0c5', size: 1.22, positionLy: equatorialPosition(114.83, 5.22, 11.46) },
  { id: 'altair', name: 'Altair', spectralClass: 'A7V', distanceLightYears: 16.73, color: '#e7efff', size: 1.26, positionLy: equatorialPosition(297.7, 8.87, 16.73) },
  { id: 'vega', name: 'Vega', spectralClass: 'A0V', distanceLightYears: 25.04, color: '#cddfff', size: 1.42, positionLy: equatorialPosition(279.23, 38.78, 25.04) },
  { id: 'fomalhaut', name: 'Fomalhaut', spectralClass: 'A3V', distanceLightYears: 25.1, color: '#dbe8ff', size: 1.31, positionLy: equatorialPosition(344.41, -29.62, 25.1) },
  { id: 'arcturus', name: 'Arcturus', spectralClass: 'K1.5III', distanceLightYears: 36.7, color: '#ff9d52', size: 1.52, positionLy: equatorialPosition(213.9, 19.18, 36.7) },
])

export const COSMIC_SCALE_DEFAULTS = Object.freeze({
  heliosphereRadius: 7.5,
  oortInnerRadius: 24,
  oortOuterRadius: 42,
  localNeighborhoodRadius: 42,
  milkyWayRadius: 72,
  solarGalacticRadiusRatio: 0.56,
})

export function createSeededRandom(seed = 0x51a7e11a) {
  let value = Number(seed) >>> 0
  return () => {
    value += 0x6d2b79f5
    let result = value
    result = Math.imul(result ^ (result >>> 15), result | 1)
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61)
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296
  }
}

function gaussian(random) {
  const u = Math.max(random(), 1e-7)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * random())
}

function createAttributes(count) {
  return {
    positions: new Float32Array(count * 3),
    colors: new Float32Array(count * 3),
    sizes: new Float32Array(count),
    alphas: new Float32Array(count),
  }
}

function setPosition(attributes, index, x, y, z) {
  const offset = index * 3
  attributes.positions[offset] = x
  attributes.positions[offset + 1] = y
  attributes.positions[offset + 2] = z
}

function setColor(attributes, index, color, intensity = 1) {
  const offset = index * 3
  attributes.colors[offset] = color[0] * intensity
  attributes.colors[offset + 1] = color[1] * intensity
  attributes.colors[offset + 2] = color[2] * intensity
}

function chooseColor(colors, random) {
  return colors[Math.min(colors.length - 1, Math.floor(random() * colors.length))]
}

function chooseStellarProfile(random) {
  const value = random()
  return STAR_PALETTE.find((profile) => value <= profile.limit) ?? STAR_PALETTE[0]
}

export function createHeliospherePointData({
  heliosphereCount = 2600,
  oortCount = 9200,
  heliosphereRadius = COSMIC_SCALE_DEFAULTS.heliosphereRadius,
  oortInnerRadius = COSMIC_SCALE_DEFAULTS.oortInnerRadius,
  oortOuterRadius = COSMIC_SCALE_DEFAULTS.oortOuterRadius,
  seed = 0x0a0f7c10,
} = {}) {
  const shellCount = Math.max(1, Math.floor(heliosphereCount))
  const cloudCount = Math.max(1, Math.floor(oortCount))
  const random = createSeededRandom(seed)
  const heliosphere = createAttributes(shellCount)
  const oort = createAttributes(cloudCount)

  for (let index = 0; index < shellCount; index += 1) {
    const yDirection = random() * 2 - 1
    const angle = random() * TAU
    const horizontal = Math.sqrt(Math.max(0, 1 - yDirection * yDirection))
    const xDirection = horizontal * Math.cos(angle)
    const zDirection = horizontal * Math.sin(angle)
    const jitter = 0.94 + random() * 0.12
    const xScale = xDirection >= 0 ? 1.25 : 2.15
    const x = xDirection * heliosphereRadius * xScale * jitter - heliosphereRadius * 0.34
    const y = yDirection * heliosphereRadius * 0.78 * jitter
    const z = zDirection * heliosphereRadius * 0.82 * jitter
    const nose = Math.max(0, xDirection)

    setPosition(heliosphere, index, x, y, z)
    setColor(heliosphere, index, nose > 0.45 ? [0.35, 0.92, 1] : [0.22, 0.56, 0.9], 0.72 + random() * 0.45)
    heliosphere.sizes[index] = 0.55 + Math.pow(random(), 2.4) * 1.4
    heliosphere.alphas[index] = 0.24 + nose * 0.28 + random() * 0.32
  }

  for (let index = 0; index < cloudCount; index += 1) {
    const yDirection = random() * 2 - 1
    const angle = random() * TAU
    const horizontal = Math.sqrt(Math.max(0, 1 - yDirection * yDirection))
    const radialMix = Math.pow(random(), 0.82)
    const radius = oortInnerRadius + (oortOuterRadius - oortInnerRadius) * radialMix
    const polarCompression = 0.92 + random() * 0.12

    setPosition(
      oort,
      index,
      radius * horizontal * Math.cos(angle),
      radius * yDirection * polarCompression,
      radius * horizontal * Math.sin(angle),
    )
    setColor(oort, index, random() > 0.16 ? [0.58, 0.78, 1] : [0.9, 0.82, 0.62], 0.62 + random() * 0.48)
    oort.sizes[index] = 0.34 + Math.pow(random(), 4) * 1.5
    oort.alphas[index] = 0.13 + Math.pow(random(), 1.8) * 0.55
  }

  return { heliosphere, oort }
}

export function createLocalNeighborhoodPointData({
  count = 6200,
  radius = COSMIC_SCALE_DEFAULTS.localNeighborhoodRadius,
  seed = 0x10ca157a,
} = {}) {
  const pointCount = Math.max(1, Math.floor(count))
  const random = createSeededRandom(seed)
  const stars = createAttributes(pointCount)

  for (let index = 0; index < pointCount; index += 1) {
    let yDirection = random() * 2 - 1
    const angle = random() * TAU
    const diskBiased = random() < 0.36
    if (diskBiased) yDirection *= 0.28
    const horizontal = Math.sqrt(Math.max(0, 1 - yDirection * yDirection))
    const distance = Math.max(radius * 0.035, radius * Math.cbrt(random()))
    const profile = chooseStellarProfile(random)
    const rareBrightness = Math.pow(random(), 6.5)

    setPosition(
      stars,
      index,
      distance * horizontal * Math.cos(angle),
      distance * yDirection,
      distance * horizontal * Math.sin(angle),
    )
    setColor(stars, index, profile.color, 0.62 + rareBrightness * 0.9 + random() * 0.28)
    stars.sizes[index] = profile.size * (0.42 + random() * 0.5 + rareBrightness * 1.9)
    stars.alphas[index] = 0.24 + random() * 0.42 + rareBrightness * 0.32
  }

  return stars
}

export function createRegionalStellarPointData({
  count = 14000,
  radius = 58,
  seed = 0x0f10a5f3,
} = {}) {
  const pointCount = Math.max(1, Math.floor(count))
  const random = createSeededRandom(seed)
  const stars = createAttributes(pointCount)

  for (let index = 0; index < pointCount; index += 1) {
    const clusterIndex = index % 9
    const clustered = random() < 0.28
    const armProgress = random() * 1.24 - 0.12
    const angle = -0.72 + armProgress * 1.16
    const radial = radius * (0.18 + armProgress * 0.72)
    const armSpread = gaussian(random) * radius * (clustered ? 0.018 : 0.065)
    const clusterAngle = clusterIndex / 9 * TAU
    const clusterRadius = radius * (0.2 + (clusterIndex % 4) * 0.13)
    const clusterMix = clustered ? 0.78 : 0
    const armX = Math.cos(angle) * radial + Math.cos(angle + Math.PI / 2) * armSpread
    const armZ = Math.sin(angle) * radial + Math.sin(angle + Math.PI / 2) * armSpread
    const clusterX = Math.cos(clusterAngle) * clusterRadius + gaussian(random) * radius * 0.024
    const clusterZ = Math.sin(clusterAngle) * clusterRadius + gaussian(random) * radius * 0.024
    const x = armX * (1 - clusterMix) + clusterX * clusterMix
    const z = armZ * (1 - clusterMix) + clusterZ * clusterMix
    const y = gaussian(random) * radius * (clustered ? 0.018 : 0.052)
    const profile = chooseStellarProfile(random)
    const hero = Math.pow(random(), 7.2)

    setPosition(stars, index, x, y, z)
    setColor(stars, index, profile.color, 0.48 + random() * 0.42 + hero * 1.18)
    stars.sizes[index] = profile.size * (0.32 + random() * 0.38 + hero * 2.1)
    stars.alphas[index] = 0.13 + random() * 0.34 + hero * 0.4
  }

  return stars
}

function fillBulgePoint(attributes, index, radius, random, haze = false) {
  const radial = radius * (haze ? 0.34 : 0.29) * Math.pow(random(), haze ? 1.8 : 2.35)
  const angle = random() * TAU
  const height = gaussian(random) * radius * (haze ? 0.065 : 0.042) * (1 - radial / (radius * 0.4))
  setPosition(attributes, index, Math.cos(angle) * radial, height, Math.sin(angle) * radial)
  setColor(attributes, index, chooseColor(haze ? GALAXY_COLORS.haze : GALAXY_COLORS.bulge, random), 0.72 + random() * 0.65)
  attributes.sizes[index] = haze ? 3.2 + random() * 7.5 : 0.72 + Math.pow(random(), 2.4) * 2.8
  attributes.alphas[index] = haze ? 0.035 + random() * 0.08 : 0.38 + random() * 0.54
}

function fillSpiralPoint(attributes, index, radius, random, haze = false, angleOffset = 0) {
  const armIndex = Math.floor(random() * 4)
  const normalizedRadius = 0.1 + Math.pow(random(), 0.7) * 0.9
  const radial = radius * normalizedRadius
  const armAngle = armIndex * TAU / 4 + Math.log(normalizedRadius / 0.1) * 1.72 + angleOffset
  const spread = gaussian(random) * (haze ? 0.12 : 0.075) * (0.35 + normalizedRadius)
  const angle = armAngle + spread
  const height = gaussian(random) * radius * (haze ? 0.022 : 0.013) * (0.55 + normalizedRadius)
  const edgeFade = Math.max(0.08, 1 - Math.pow(normalizedRadius, 4.5))

  setPosition(attributes, index, Math.cos(angle) * radial, height, Math.sin(angle) * radial)
  setColor(attributes, index, chooseColor(haze ? GALAXY_COLORS.haze : GALAXY_COLORS.arm, random), 0.58 + random() * 0.82)
  attributes.sizes[index] = haze ? 2.8 + random() * 7.2 : 0.4 + Math.pow(random(), 2.8) * 2.25
  attributes.alphas[index] = (haze ? 0.025 + random() * 0.075 : 0.27 + random() * 0.62) * edgeFade
}

function fillDiskPoint(attributes, index, radius, random) {
  const normalizedRadius = Math.pow(random(), 0.6)
  const radial = radius * normalizedRadius
  const angle = random() * TAU
  const centralThickness = 0.055 * Math.exp(-normalizedRadius * 2.8)
  const height = gaussian(random) * radius * (0.008 + centralThickness)
  const laneSignal = Math.abs(Math.sin(angle * 2.0 - Math.log(normalizedRadius + 0.08) * 3.5))

  setPosition(attributes, index, Math.cos(angle) * radial, height, Math.sin(angle) * radial)
  setColor(attributes, index, chooseColor(GALAXY_COLORS.disk, random), 0.48 + random() * 0.72)
  attributes.sizes[index] = 0.34 + Math.pow(random(), 3.1) * 1.7
  attributes.alphas[index] = (0.18 + random() * 0.55) * (0.55 + laneSignal * 0.45) * Math.max(0.12, 1 - Math.pow(normalizedRadius, 5))
}

function fillHaloPoint(attributes, index, radius, random) {
  const distance = radius * (0.24 + Math.pow(random(), 0.62) * 0.94)
  const verticalDirection = random() * 2 - 1
  const angle = random() * TAU
  const horizontal = Math.sqrt(Math.max(0, 1 - verticalDirection * verticalDirection))
  const clustered = random() < 0.18
  const clusterPhase = Math.floor(random() * 11) / 11 * TAU
  const clusterRadius = radius * (0.38 + (index % 5) * 0.12)
  const x = clustered
    ? Math.cos(clusterPhase) * clusterRadius + gaussian(random) * radius * 0.018
    : Math.cos(angle) * horizontal * distance
  const z = clustered
    ? Math.sin(clusterPhase) * clusterRadius + gaussian(random) * radius * 0.018
    : Math.sin(angle) * horizontal * distance
  const y = clustered
    ? gaussian(random) * radius * 0.075
    : verticalDirection * distance * 0.42

  setPosition(attributes, index, x, y, z)
  setColor(attributes, index, chooseColor([[1, 0.88, 0.62], [0.9, 0.94, 1], [1, 0.72, 0.46]], random), 0.5 + random() * 0.52)
  attributes.sizes[index] = clustered ? 0.85 + random() * 1.7 : 0.34 + Math.pow(random(), 4) * 1.25
  attributes.alphas[index] = clustered ? 0.32 + random() * 0.42 : 0.08 + random() * 0.25
}

function fillNebulaPoint(attributes, index, radius, random) {
  const regionIndex = index % 12
  const armIndex = regionIndex % 4
  const normalizedRadius = 0.28 + (regionIndex % 6) * 0.105
  const radial = radius * normalizedRadius
  const baseAngle = armIndex * TAU / 4 + Math.log(normalizedRadius / 0.1) * 1.72
  const alongArm = gaussian(random) * radius * 0.022
  const acrossArm = gaussian(random) * radius * 0.014
  const tangentX = -Math.sin(baseAngle)
  const tangentZ = Math.cos(baseAngle)
  const radialX = Math.cos(baseAngle)
  const radialZ = Math.sin(baseAngle)
  const palettes = [
    [0.3, 0.62, 1],
    [0.54, 0.78, 1],
    [0.92, 0.56, 0.5],
    [0.72, 0.83, 1],
  ]

  setPosition(
    attributes,
    index,
    radialX * radial + tangentX * alongArm + radialX * acrossArm,
    gaussian(random) * radius * 0.012,
    radialZ * radial + tangentZ * alongArm + radialZ * acrossArm,
  )
  setColor(attributes, index, palettes[regionIndex % palettes.length], 0.5 + random() * 0.42)
  attributes.sizes[index] = 2.4 + Math.pow(random(), 1.8) * 5.8
  attributes.alphas[index] = 0.025 + random() * 0.075
}

export function createMilkyWayPointData({
  starCount = 36000,
  hazeCount = 7200,
  dustCount = 8600,
  radius = COSMIC_SCALE_DEFAULTS.milkyWayRadius,
  seed = 0x6a1ac71c,
} = {}) {
  const luminousCount = Math.max(8, Math.floor(starCount))
  const diffuseCount = Math.max(1, Math.floor(hazeCount))
  const laneCount = Math.max(1, Math.floor(dustCount))
  const random = createSeededRandom(seed)
  const diskCount = Math.max(1, Math.floor(luminousCount * 0.3))
  const armCount = Math.max(1, Math.floor(luminousCount * 0.44))
  const bulgeCount = Math.max(1, Math.floor(luminousCount * 0.19))
  const haloCount = Math.max(1, luminousCount - diskCount - armCount - bulgeCount)
  const diskStars = createAttributes(diskCount)
  const armStars = createAttributes(armCount)
  const bulgeStars = createAttributes(bulgeCount)
  const haloStars = createAttributes(haloCount)
  const haze = createAttributes(diffuseCount)
  const dust = createAttributes(laneCount)
  const nebulae = createAttributes(Math.max(720, Math.floor(diffuseCount * 0.32)))

  for (let index = 0; index < diskCount; index += 1) fillDiskPoint(diskStars, index, radius, random)
  for (let index = 0; index < armCount; index += 1) fillSpiralPoint(armStars, index, radius, random)
  for (let index = 0; index < bulgeCount; index += 1) fillBulgePoint(bulgeStars, index, radius, random)
  for (let index = 0; index < haloCount; index += 1) fillHaloPoint(haloStars, index, radius, random)

  for (let index = 0; index < diffuseCount; index += 1) {
    if (random() < 0.44) fillBulgePoint(haze, index, radius, random, true)
    else fillSpiralPoint(haze, index, radius, random, true, 0.035)
  }

  for (let index = 0; index < laneCount; index += 1) {
    const armIndex = Math.floor(random() * 4)
    const normalizedRadius = 0.16 + Math.pow(random(), 0.78) * 0.8
    const radial = radius * normalizedRadius
    const angle = armIndex * TAU / 4 + Math.log(normalizedRadius / 0.1) * 1.72 + 0.105 + gaussian(random) * 0.035
    const height = gaussian(random) * radius * 0.009 * (0.65 + normalizedRadius)
    const clump = 0.35 + Math.pow(random(), 2.4) * 0.65

    setPosition(dust, index, Math.cos(angle) * radial, height, Math.sin(angle) * radial)
    setColor(dust, index, chooseColor(GALAXY_COLORS.dust, random), 0.72 + random() * 0.4)
    dust.sizes[index] = 2.1 + clump * 7.4
    dust.alphas[index] = (0.055 + random() * 0.16) * Math.max(0.18, 1 - Math.pow(normalizedRadius, 5))
  }

  for (let index = 0; index < nebulae.sizes.length; index += 1) fillNebulaPoint(nebulae, index, radius, random)

  const solarRadius = radius * COSMIC_SCALE_DEFAULTS.solarGalacticRadiusRatio
  const solarAngle = -0.38
  const solarPosition = [Math.cos(solarAngle) * solarRadius, radius * 0.008, Math.sin(solarAngle) * solarRadius]

  return { diskStars, armStars, bulgeStars, haloStars, haze, dust, nebulae, solarPosition }
}
