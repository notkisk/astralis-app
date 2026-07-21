const pattern = (id, name, brightestStar, region, summary, positions, connections) => ({
  id,
  name,
  brightestStar,
  region,
  summary,
  nodes: positions.map((position, index) => ({ id: `${id}-${index}`, position, brightness: index === 0 ? 1 : 0.45 + ((index * 17) % 45) / 100 })),
  connections,
})

const constellationPatterns = [
  pattern('ursa-major', 'Ursa Major', 'Alioth', 'Northern sky', 'The seven-star Big Dipper asterism, shown inside Ursa Major.', [[-0.9, 0.52, -0.62], [-0.78, 0.46, -0.72], [-0.66, 0.5, -0.78], [-0.54, 0.43, -0.85], [-0.45, 0.56, -0.72], [-0.34, 0.61, -0.68], [-0.24, 0.6, -0.7]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]),
  pattern('orion', 'Orion', 'Rigel', 'Celestial equator', 'The recognized hunter outline, including the two shoulder stars, the three-star belt, and the two bright feet.', [[-0.16, 0.22, -1], [0.08, 0.34, -0.95], [-0.12, 0.03, -1], [0.1, 0.05, -0.99], [0.16, 0.04, -0.98], [-0.02, -0.11, -1], [0.18, -0.3, -0.94]], [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]]),
  pattern('cassiopeia', 'Cassiopeia', 'Schedar', 'Northern sky', 'The familiar five-star W asterism in the northern constellation Cassiopeia.', [[0.64, 0.64, -0.63], [0.76, 0.52, -0.69], [0.88, 0.68, -0.58], [1, 0.52, -0.56], [1.08, 0.64, -0.5]], [[0, 1], [1, 2], [2, 3], [3, 4]]),
  pattern('scorpius', 'Scorpius', 'Antares', 'Southern sky', 'A hooked southern outline passing through the red supergiant Antares.', [[0.74, 0.04, -0.85], [0.84, -0.1, -0.8], [0.82, -0.27, -0.78], [0.94, -0.4, -0.7], [0.86, -0.55, -0.67], [0.7, -0.6, -0.72]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]),
  pattern('cygnus', 'Cygnus', 'Deneb', 'Northern sky', 'The Northern Cross asterism traced through Cygnus from Deneb to Albireo.', [[-0.12, 0.9, -0.72], [-0.1, 0.64, -0.9], [-0.08, 0.38, -1], [-0.34, 0.56, -0.94], [0.18, 0.54, -0.94]], [[0, 1], [1, 2], [1, 3], [1, 4]]),
  pattern('lyra', 'Lyra', 'Vega', 'Northern sky', 'The compact Lyra outline anchored by the blue-white star Vega.', [[0.36, 0.92, -0.5], [0.5, 0.8, -0.55], [0.44, 0.66, -0.66], [0.28, 0.72, -0.62]], [[0, 1], [1, 2], [2, 3], [3, 0]]),
  pattern('andromeda', 'Andromeda', 'Alpheratz', 'Upper West', 'A chained pattern pointing toward the Andromeda galaxy region.', [[-0.86, 0.78, -0.48], [-0.66, 0.68, -0.64], [-0.46, 0.62, -0.78], [-0.24, 0.7, -0.72], [-0.1, 0.8, -0.65]], [[0, 1], [1, 2], [2, 3], [3, 4]]),
  pattern('pegasus', 'Pegasus', 'Enif', 'Upper Center', 'A great square-like guide pattern for the northern autumn sky.', [[0.02, 0.66, -1], [0.22, 0.68, -0.88], [0.26, 0.48, -0.95], [0.04, 0.46, -1], [-0.12, 0.56, -0.96]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]),
  pattern('leo', 'Leo', 'Regulus', 'West', 'A curved lion-shaped marker with a bright heart star.', [[-1.04, 0.04, -0.45], [-0.92, 0.12, -0.58], [-0.78, 0.02, -0.72], [-0.82, -0.16, -0.74], [-0.64, -0.24, -0.76]], [[0, 1], [1, 2], [2, 3], [3, 4]]),
  pattern('taurus', 'Taurus', 'Aldebaran', 'Northern sky', 'A V-shaped outline through Aldebaran and the apparent Hyades foreground.', [[-0.58, 0.2, -0.9], [-0.46, 0.08, -0.98], [-0.34, 0.18, -0.93], [-0.22, 0.06, -0.98], [-0.36, -0.1, -1]], [[0, 1], [1, 2], [2, 3], [1, 4]]),
  pattern('sagittarius', 'Sagittarius', 'Kaus Australis', 'South', 'A teapot-shaped direction cue toward the galactic center.', [[0.22, -0.28, -1], [0.42, -0.18, -0.96], [0.58, -0.34, -0.88], [0.5, -0.54, -0.86], [0.3, -0.56, -0.94], [0.16, -0.45, -0.98]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]),
  pattern('aquarius', 'Aquarius', 'Sadalsuud', 'East', 'A loose water-bearer pattern for orienting the ecliptic region.', [[0.9, 0.26, -0.58], [1.06, 0.17, -0.48], [1.12, 0, -0.5], [0.98, -0.12, -0.62], [0.82, -0.04, -0.72]], [[0, 1], [1, 2], [2, 3], [3, 4]]),
  pattern('crux', 'Crux', 'Acrux', 'Southern sky', 'The compact Southern Cross, a major navigation pattern in the far southern sky.', [[-0.08, -0.72, -0.96], [0.06, -0.52, -1], [0.18, -0.78, -0.92], [-0.24, -0.58, -0.96]], [[0, 1], [1, 2], [1, 3]]),
  pattern('gemini', 'Gemini', 'Pollux', 'Southwest', 'Parallel lines representing the twin-star navigation pattern.', [[-0.3, -0.04, -1], [-0.2, -0.18, -1], [-0.12, -0.35, -0.98], [-0.46, -0.12, -0.95], [-0.4, -0.3, -0.95]], [[0, 1], [1, 2], [0, 3], [3, 4]]),
  pattern('canis-major', 'Canis Major', 'Sirius', 'Southern sky', 'A bright southern outline led by Sirius, the brightest star in Earths night sky.', [[0.18, -0.02, -1], [0.34, -0.12, -0.97], [0.3, -0.3, -0.95], [0.12, -0.38, -0.99], [0.02, -0.22, -1]], [[0, 1], [1, 2], [2, 3], [3, 4]]),
]

// Keep the sky-navigation layer limited to recognizable outlines whose
// endpoints can be identified by real stellar names. These are projected sky
// directions rather than local-neighborhood distance markers.
const nodeNamesByConstellation = {
  'ursa-major': ['Alkaid', 'Mizar', 'Alioth', 'Megrez', 'Dubhe', 'Merak', 'Phecda'],
  orion: ['Betelgeuse', 'Bellatrix', 'Alnitak', 'Alnilam', 'Mintaka', 'Saiph', 'Rigel'],
  cassiopeia: ['Caph', 'Schedar', 'Navi', 'Ruchbah', 'Segin'],
  scorpius: ['Acrab', 'Dschubba', 'Antares', 'Sargas', 'Shaula', 'Lesath'],
  cygnus: ['Deneb', 'Sadr', 'Albireo', 'Gienah Cygni', 'Delta Cygni'],
  lyra: ['Vega', 'Sheliak', 'Sulafat', 'Delta2 Lyrae'],
  taurus: ['Elnath', 'Aldebaran', 'Ain', 'Hyadum I', 'Hyadum II'],
  crux: ['Gacrux', 'Acrux', 'Mimosa', 'Imai'],
  'canis-major': ['Sirius', 'Mirzam', 'Wezen', 'Aludra', 'Adhara'],
}

// J2000 equatorial coordinates for every rendered guide star. Constellation
// lines are angular sky references: the stars share a unit celestial sphere,
// while the Star Explorer's large stellar bodies use a separate distance map.
// Values are rounded for rendering, with enough precision to preserve each
// recognized outline and its actual orientation.
const equatorialSkyStars = {
  Alkaid: [206.89, 49.31, 1.86], Mizar: [200.98, 54.93, 2.23], Alioth: [193.51, 55.96, 1.76], Megrez: [183.86, 57.03, 3.31], Dubhe: [165.93, 61.75, 1.79], Merak: [165.46, 56.38, 2.37], Phecda: [178.46, 53.69, 2.44],
  Betelgeuse: [88.79, 7.41, 0.42], Bellatrix: [81.28, 6.35, 1.64], Alnitak: [85.19, -1.94, 1.74], Alnilam: [84.05, -1.2, 1.69], Mintaka: [83.0, -0.3, 2.23], Saiph: [86.94, -9.67, 2.06], Rigel: [78.63, -8.2, 0.13],
  Caph: [2.29, 59.15, 2.28], Schedar: [10.13, 56.54, 2.24], Navi: [14.18, 60.72, 2.15], Ruchbah: [21.45, 60.24, 2.68], Segin: [28.6, 63.67, 3.35],
  Acrab: [241.36, -19.81, 2.56], Dschubba: [240.08, -22.62, 2.29], Antares: [247.35, -26.43, 1.09], Sargas: [263.73, -42.99, 1.86], Shaula: [263.4, -37.1, 1.62], Lesath: [264.33, -37.3, 2.7],
  Deneb: [310.36, 45.28, 1.25], Sadr: [305.56, 40.26, 2.23], Albireo: [292.68, 27.96, 3.05], 'Gienah Cygni': [311.55, 33.97, 2.48], 'Delta Cygni': [296.24, 45.13, 2.87],
  Vega: [279.23, 38.78, 0.03], Sheliak: [282.52, 33.36, 3.45], Sulafat: [284.74, 32.69, 3.24], 'Delta2 Lyrae': [283.63, 36.9, 4.3],
  Elnath: [81.57, 28.61, 1.65], Aldebaran: [68.98, 16.51, 0.86], Ain: [67.15, 19.18, 3.53], 'Hyadum I': [64.95, 15.63, 3.65], 'Hyadum II': [65.73, 17.54, 3.76],
  Gacrux: [187.79, -57.11, 1.63], Acrux: [186.65, -63.1, 0.77], Mimosa: [191.93, -59.69, 1.25], Imai: [183.79, -58.75, 2.79],
  Sirius: [101.29, -16.72, -1.46], Mirzam: [95.67, -17.96, 1.98], Wezen: [107.1, -26.39, 1.83], Aludra: [111.02, -29.3, 2.45], Adhara: [104.66, -28.97, 1.5],
}

const equatorialDirection = (rightAscensionDeg, declinationDeg) => {
  const ra = rightAscensionDeg * Math.PI / 180
  const dec = declinationDeg * Math.PI / 180
  const cosDec = Math.cos(dec)
  return [cosDec * Math.cos(ra), Math.sin(dec), -cosDec * Math.sin(ra)]
}

const recognizedConnections = {
  'ursa-major': [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  orion: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]],
}

const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

export const constellationData = constellationPatterns
  .filter((constellation) => nodeNamesByConstellation[constellation.id])
  .map((constellation) => ({
    ...constellation,
    layerKind: 'recognized-constellation-outline',
    connections: recognizedConnections[constellation.id] ?? constellation.connections,
    nodes: constellation.nodes.map((node, index) => {
      const name = nodeNamesByConstellation[constellation.id][index]
      const [rightAscensionDeg, declinationDeg, apparentMagnitude] = equatorialSkyStars[name]
      return {
        ...node,
        id: `sky-star-${slug(name)}`,
        name,
        rightAscensionDeg,
        declinationDeg,
        apparentMagnitude,
        position: equatorialDirection(rightAscensionDeg, declinationDeg),
        brightness: Math.max(0.28, Math.min(1, 1 - (apparentMagnitude + 1.5) / 7)),
        catalogKind: 'sky-reference-star',
      }
    }),
  }))

export const constellationById = Object.fromEntries(constellationData.map((constellation) => [constellation.id, constellation]))
