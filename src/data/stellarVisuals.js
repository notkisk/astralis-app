const defaultVisual = {
  geometrySegments: 96,
  markerScale: 1,
  surfaceIntensity: 1,
  granulationScale: 12,
  granulationStrength: 0.32,
  flowSpeed: 0.16,
  distortion: 0.012,
  coronaScale: 1.12,
  coronaOpacity: 0.12,
  coronaParticles: 76,
  flareParticles: 14,
  flareScale: 2.8,
  flareSpeed: 0.38,
  limbGlow: 0.26,
  pulseStrength: 0.018,
  pulseSpeed: 0.5,
  rotationSpeed: 0.06,
}

const presets = {
  'red-dwarf': {
    markerScale: 0.76, surfaceIntensity: 0.62, granulationScale: 18, granulationStrength: 0.42, flowSpeed: 0.3,
    distortion: 0.018, coronaScale: 1.18, coronaOpacity: 0.13, coronaParticles: 50, flareParticles: 30,
    flareScale: 3.4, flareSpeed: 0.72, limbGlow: 0.3, pulseStrength: 0.032, pulseSpeed: 1.15, rotationSpeed: 0.12,
  },
  'yellow-main-sequence': {
    surfaceIntensity: 1.05, granulationScale: 15, granulationStrength: 0.34, flowSpeed: 0.18,
    coronaScale: 1.14, coronaOpacity: 0.14, coronaParticles: 88, flareParticles: 18, limbGlow: 0.28,
  },
  'blue-main-sequence': {
    markerScale: 1.06, surfaceIntensity: 1.24, granulationScale: 23, granulationStrength: 0.24, flowSpeed: 0.32,
    distortion: 0.009, coronaScale: 1.2, coronaOpacity: 0.2, coronaParticles: 92, flareParticles: 22,
    flareScale: 3.3, flareSpeed: 0.56, limbGlow: 0.38, pulseStrength: 0.02, rotationSpeed: 0.11,
  },
  'red-giant': {
    markerScale: 1.32, surfaceIntensity: 0.92, granulationScale: 4.8, granulationStrength: 0.58, flowSpeed: 0.07,
    distortion: 0.042, coronaScale: 1.24, coronaOpacity: 0.16, coronaParticles: 128, flareParticles: 26,
    flareScale: 3.9, flareSpeed: 0.22, limbGlow: 0.34, pulseStrength: 0.052, pulseSpeed: 0.25, rotationSpeed: 0.022,
  },
  'red-supergiant': {
    geometrySegments: 112, markerScale: 1.52, surfaceIntensity: 1.06, granulationScale: 2.8, granulationStrength: 0.7, flowSpeed: 0.045,
    distortion: 0.085, coronaScale: 1.33, coronaOpacity: 0.22, coronaParticles: 170, flareParticles: 46,
    flareScale: 4.6, flareSpeed: 0.18, limbGlow: 0.4, pulseStrength: 0.09, pulseSpeed: 0.18, rotationSpeed: 0.012,
  },
  'blue-giant': {
    markerScale: 1.24, surfaceIntensity: 1.38, granulationScale: 26, granulationStrength: 0.22, flowSpeed: 0.36,
    distortion: 0.012, coronaScale: 1.28, coronaOpacity: 0.23, coronaParticles: 132, flareParticles: 34,
    flareScale: 4.1, flareSpeed: 0.56, limbGlow: 0.44, pulseStrength: 0.026, pulseSpeed: 0.48, rotationSpeed: 0.08,
  },
  'blue-supergiant': {
    geometrySegments: 112, markerScale: 1.45, surfaceIntensity: 1.62, granulationScale: 30, granulationStrength: 0.2, flowSpeed: 0.46,
    distortion: 0.017, coronaScale: 1.4, coronaOpacity: 0.3, coronaParticles: 190, flareParticles: 58,
    flareScale: 5.1, flareSpeed: 0.74, limbGlow: 0.52, pulseStrength: 0.045, pulseSpeed: 0.38, rotationSpeed: 0.055,
  },
  variable: {
    markerScale: 1.35, surfaceIntensity: 1.32, granulationScale: 10, granulationStrength: 0.48, flowSpeed: 0.26,
    distortion: 0.056, coronaScale: 1.42, coronaOpacity: 0.28, coronaParticles: 180, flareParticles: 64,
    flareScale: 5.4, flareSpeed: 0.72, limbGlow: 0.48, pulseStrength: 0.11, pulseSpeed: 0.6, rotationSpeed: 0.04,
  },
  hypergiant: {
    geometrySegments: 116, markerScale: 1.62, surfaceIntensity: 1.75, granulationScale: 18, granulationStrength: 0.58, flowSpeed: 0.4,
    distortion: 0.075, coronaScale: 1.54, coronaOpacity: 0.36, coronaParticles: 230, flareParticles: 84,
    flareScale: 6.2, flareSpeed: 0.84, limbGlow: 0.58, pulseStrength: 0.07, pulseSpeed: 0.42, rotationSpeed: 0.032,
  },
  'wolf-rayet': {
    geometrySegments: 116, markerScale: 1.48, surfaceIntensity: 1.92, granulationScale: 38, granulationStrength: 0.38, flowSpeed: 0.62,
    distortion: 0.028, coronaScale: 1.58, coronaOpacity: 0.4, coronaParticles: 250, flareParticles: 96,
    flareScale: 6.6, flareSpeed: 1, limbGlow: 0.66, pulseStrength: 0.04, pulseSpeed: 0.7, rotationSpeed: 0.09,
  },
}

const nameOverrides = {
  Sun: { granulationScale: 16, granulationStrength: 0.4, flowSpeed: 0.19, coronaParticles: 116, flareParticles: 28, coronaOpacity: 0.18 },
  Sirius: { markerScale: 1.14, coronaScale: 1.28, coronaOpacity: 0.26, limbGlow: 0.46, granulationScale: 29 },
  Betelgeuse: { distortion: 0.022, surfaceIntensity: 1.68, granulationScale: 2.5, coronaScale: 1.3, flareParticles: 60, pulseStrength: 0.055 },
  Rigel: { surfaceIntensity: 1.76, coronaScale: 1.48, coronaOpacity: 0.36, limbGlow: 0.62, flareParticles: 70 },
  'Proxima Centauri': { surfaceIntensity: 0.56, flareParticles: 46, flareSpeed: 1.05, pulseStrength: 0.05 },
  R136a1: { surfaceIntensity: 2.18, coronaScale: 1.72, coronaOpacity: 0.46, flareParticles: 118, flareScale: 7.1 },
  'Eta Carinae': { coronaScale: 1.86, coronaOpacity: 0.42, distortion: 0.032, flareParticles: 132, pulseStrength: 0.075 },
  'Pistol Star': { coronaScale: 1.68, coronaOpacity: 0.4, flareParticles: 104, flareScale: 6.8 },
  'VY Canis Majoris': { distortion: 0.03, coronaScale: 1.54, coronaParticles: 240, pulseStrength: 0.065 },
}

export function stellarVisualFor(star) {
  const spectralClass = star.spectralClass?.[0] ?? 'G'
  const kind = star.rendererPreset ?? star.shaderPreset ?? (star.name === 'R136a1'
    ? 'wolf-rayet'
    : ['Eta Carinae', 'Pistol Star'].includes(star.name)
      ? 'hypergiant'
      : star.starType === 'main-sequence'
        ? ['A', 'B', 'O'].includes(spectralClass) ? 'blue-main-sequence' : 'yellow-main-sequence'
        : star.starType)
  return { ...defaultVisual, ...(presets[kind] ?? defaultVisual), ...(nameOverrides[star.name] ?? {}) }
}

export const stellarRendererPresets = Object.freeze(Object.keys(presets))
