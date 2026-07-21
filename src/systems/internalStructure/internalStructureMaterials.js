import * as THREE from 'three'

const textureCache = new Map()

const materialPresets = {
  rock: { roughness: 0.88, metalness: 0.02, bumpScale: 0.055, detail: 'granular' },
  'molten-rock': { roughness: 0.58, metalness: 0.04, bumpScale: 0.035, detail: 'flow' },
  'solid-metal': { roughness: 0.42, metalness: 0.62, bumpScale: 0.022, detail: 'grain' },
  'liquid-metal': { roughness: 0.3, metalness: 0.48, bumpScale: 0.018, detail: 'flow' },
  'molecular-gas': { roughness: 0.7, metalness: 0, bumpScale: 0.015, detail: 'bands' },
  'metallic-hydrogen': { roughness: 0.36, metalness: 0.32, bumpScale: 0.018, detail: 'bands' },
  'ice-mixture': { roughness: 0.82, metalness: 0.02, bumpScale: 0.045, detail: 'crystal' },
  atmosphere: { roughness: 0.74, metalness: 0, bumpScale: 0.01, detail: 'bands' },
  plasma: { roughness: 0.46, metalness: 0, bumpScale: 0.02, detail: 'flow' },
}

function hashString(value) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function randomFrom(seed) {
  let state = seed || 1
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function layeredSignal(x, y, random, detail) {
  const base = random() * 0.42 + random() * 0.2
  if (detail === 'bands') return base + Math.sin(y * 0.16 + Math.sin(x * 0.035) * 1.6) * 0.24
  if (detail === 'flow') return base + Math.sin(x * 0.08 + y * 0.045 + Math.sin(y * 0.025) * 2.4) * 0.22
  if (detail === 'grain') return base + Math.sin(y * 0.72 + random() * 0.7) * 0.1
  if (detail === 'crystal') {
    const cell = Math.abs(Math.sin(x * 0.17) * Math.cos(y * 0.14))
    return base + cell * 0.3
  }
  const fracture = Math.abs(Math.sin((x + y * 0.31) * 0.12) * Math.cos((y - x * 0.19) * 0.1))
  return base + Math.max(0, fracture - 0.76) * 0.9
}

function makeTextureSet(layer, face) {
  const size = 192
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const context = canvas.getContext('2d')
  const bumpContext = bumpCanvas.getContext('2d')
  const image = context.createImageData(size, size)
  const bumpImage = bumpContext.createImageData(size, size)
  const base = new THREE.Color(face ? (layer.cutColor ?? layer.color) : layer.color)
  const preset = materialPresets[layer.materialType] ?? materialPresets.rock
  const random = randomFrom(hashString(`${layer.id}:${layer.color}:${face ? 'face' : 'surface'}`))

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4
      const signal = THREE.MathUtils.clamp(layeredSignal(x, y, random, preset.detail), 0, 1)
      const contrast = face ? 0.3 : 0.2
      const brightness = 0.9 + signal * contrast
      image.data[offset] = Math.round(THREE.MathUtils.clamp(base.r * brightness, 0, 1) * 255)
      image.data[offset + 1] = Math.round(THREE.MathUtils.clamp(base.g * brightness, 0, 1) * 255)
      image.data[offset + 2] = Math.round(THREE.MathUtils.clamp(base.b * brightness, 0, 1) * 255)
      image.data[offset + 3] = 255
      const bump = Math.round((0.28 + signal * 0.65) * 255)
      bumpImage.data[offset] = bump
      bumpImage.data[offset + 1] = bump
      bumpImage.data[offset + 2] = bump
      bumpImage.data[offset + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  bumpContext.putImageData(bumpImage, 0, 0)

  const colorMap = new THREE.CanvasTexture(canvas)
  colorMap.colorSpace = THREE.SRGBColorSpace
  colorMap.wrapS = THREE.RepeatWrapping
  colorMap.wrapT = THREE.RepeatWrapping
  colorMap.repeat.set(face ? 1.4 : 2.2, face ? 1.8 : 1.35)
  colorMap.anisotropy = 4
  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.colorSpace = THREE.NoColorSpace
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.copy(colorMap.repeat)
  bumpMap.anisotropy = 4
  return { colorMap, bumpMap }
}

export function getInteriorMaterialPreset(layer) {
  return materialPresets[layer.materialType] ?? materialPresets.rock
}

export function getInteriorTextureSet(layer, face = false) {
  const key = `${layer.id}:${layer.color}:${layer.cutColor ?? ''}:${layer.materialType}:${face ? 'face' : 'surface'}`
  if (!textureCache.has(key)) textureCache.set(key, makeTextureSet(layer, face))
  return textureCache.get(key)
}
