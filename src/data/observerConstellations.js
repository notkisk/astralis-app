// J2000 coordinates for a compact set of recognized naked-eye guide patterns.
// These are an observer overlay, not decorative scene-space connections.
const guideStarDistanceLy = {
  Betelgeuse: 548, Bellatrix: 250, Alnitak: 1260, Alnilam: 2000, Mintaka: 1200, Saiph: 650, Rigel: 860,
  Dubhe: 123, Merak: 79.7, Phecda: 83.2, Megrez: 80.5, Alioth: 82.6, Mizar: 82.9, Alkaid: 104,
  Caph: 54.7, Schedar: 228, Navi: 550, Ruchbah: 100, Segin: 442, Vega: 25.0, Sheliak: 960, Sulafat: 620,
  Deneb: 2615, Sadr: 1800, Albireo: 430, 'Gienah Cygni': 73, 'Delta Cygni': 165,
}

const star = (name, raDeg, decDeg, magnitude, color = '#dce9ff') => ({
  id: `guide-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  name,
  rightAscensionDeg: raDeg,
  declinationDeg: decDeg,
  apparentMagnitude: magnitude,
  distanceLightYears: guideStarDistanceLy[name],
  color,
  objectType: 'star',
  catalogName: 'J2000 guide star',
  summary: `${name} is a recognized naked-eye star used in the Earth celestial guide overlay.`,
})

export const observerGuideStars = Object.freeze([
  star('Betelgeuse', 88.7929, 7.4071, 0.42, '#ff9b68'), star('Bellatrix', 81.2828, 6.3497, 1.64),
  star('Alnitak', 85.1897, -1.9426, 1.74), star('Alnilam', 84.0534, -1.2019, 1.69), star('Mintaka', 83.0017, -0.2991, 2.23),
  star('Saiph', 86.9391, -9.6696, 2.06), star('Rigel', 78.6345, -8.2016, 0.13),
  star('Dubhe', 165.932, 61.751, 1.79, '#fff0ca'), star('Merak', 165.46, 56.382, 2.37), star('Phecda', 178.458, 53.695, 2.44),
  star('Megrez', 183.856, 57.033, 3.31), star('Alioth', 193.507, 55.96, 1.76), star('Mizar', 200.981, 54.925, 2.23), star('Alkaid', 206.885, 49.313, 1.85),
  star('Caph', 2.2945, 59.1498, 2.28), star('Schedar', 10.126, 56.5373, 2.24, '#ffd69a'), star('Navi', 14.177, 60.7167, 2.15),
  star('Ruchbah', 21.454, 60.2353, 2.68), star('Segin', 28.599, 63.67, 3.35),
  star('Vega', 279.2347, 38.7837, 0.03), star('Sheliak', 282.52, 33.3627, 3.52), star('Sulafat', 284.736, 32.6896, 3.25),
  star('Deneb', 310.358, 45.2803, 1.25), star('Sadr', 305.557, 40.2567, 2.23), star('Albireo', 292.68, 27.9597, 3.05, '#ffd9a0'),
  star('Gienah Cygni', 311.553, 33.9703, 2.48), star('Delta Cygni', 296.244, 45.1308, 2.87),
])

const byName = Object.fromEntries(observerGuideStars.map((item) => [item.name, item]))
const pattern = (id, name, names, connections) => ({ id, name, stars: names.map((starName) => byName[starName]), connections })

export const observerConstellations = Object.freeze([
  pattern('orion', 'Orion', ['Betelgeuse', 'Bellatrix', 'Alnitak', 'Alnilam', 'Mintaka', 'Saiph', 'Rigel'], [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]]),
  pattern('ursa-major', 'Ursa Major', ['Dubhe', 'Merak', 'Phecda', 'Megrez', 'Alioth', 'Mizar', 'Alkaid'], [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]]),
  pattern('cassiopeia', 'Cassiopeia', ['Caph', 'Schedar', 'Navi', 'Ruchbah', 'Segin'], [[0, 1], [1, 2], [2, 3], [3, 4]]),
  pattern('lyra', 'Lyra', ['Vega', 'Sheliak', 'Sulafat'], [[0, 1], [1, 2], [2, 0]]),
  pattern('cygnus', 'Cygnus', ['Deneb', 'Sadr', 'Albireo', 'Gienah Cygni', 'Delta Cygni'], [[0, 1], [1, 2], [1, 3], [1, 4]]),
])
