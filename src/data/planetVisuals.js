export const PLANET_SURFACE_TEXTURES = Object.freeze({
  Sun: '/textures/2k_sun.jpg',
  Mercury: '/textures/2k_mercury.jpg',
  Venus: '/textures/2k_venus_surface.jpg',
  Earth: '/textures/2k_earth_daymap.jpg',
  Mars: '/textures/2k_mars.jpg',
  Jupiter: '/textures/2k_jupiter.jpg',
  Saturn: '/textures/2k_saturn.jpg',
  Uranus: '/textures/2k_uranus.jpg',
  Neptune: '/textures/2k_neptune.jpg',
})

export const CUTAWAY_SURFACE_TEXTURES = Object.freeze({
  ...PLANET_SURFACE_TEXTURES,
  Venus: '/textures/2k_venus_atmosphere.jpg',
})

export const PLANET_SURFACE_ROUGHNESS = Object.freeze({
  Sun: 0.54,
  Mercury: 0.92,
  Venus: 0.7,
  Earth: 0.46,
  Mars: 0.86,
  Jupiter: 0.68,
  Saturn: 0.74,
  Uranus: 0.78,
  Neptune: 0.72,
})

export const PLANET_SURFACE_BUMP = Object.freeze({
  Mercury: 0.045,
  Mars: 0.025,
})
