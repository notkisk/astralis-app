import { useTexture } from '@react-three/drei'
import * as THREE from 'three'

export const criticalTextureUrls = [
  '/textures/2k_sun.jpg',
  '/textures/2k_earth_daymap.jpg',
  '/textures/2k_stars.jpg',
]

let criticalPromise = null
const scenePromises = new Map()

function warmR3fCaches() {
  THREE.Cache.enabled = true
  criticalTextureUrls.forEach((url) => useTexture.preload(url))
}

async function fetchIntoBrowserCache(url, index, total, onProgress) {
  const response = await fetch(url, { cache: 'force-cache' })
  if (!response.ok) throw new Error(`Unable to preload ${url}`)
  await response.blob()
  onProgress?.({ loaded: index + 1, total, url })
}

export function preloadCriticalAssets(onProgress) {
  if (criticalPromise) return criticalPromise
  warmR3fCaches()
  const assets = [...criticalTextureUrls]
  criticalPromise = Promise.allSettled(assets.map((url, index) => fetchIntoBrowserCache(url, index, assets.length, onProgress)))
    .then((results) => ({
      total: results.length,
      loaded: results.filter((result) => result.status === 'fulfilled').length,
      failed: results.filter((result) => result.status === 'rejected').length,
    }))
  return criticalPromise
}

export function preloadSceneAssets(mode) {
  if (scenePromises.has(mode)) return scenePromises.get(mode)
  let promise
  if (mode === 'deep-space') {
    promise = Promise.allSettled([import('../components/BlackHoleShowcase')])
  } else if (mode === 'stars') {
    promise = Promise.allSettled([import('../components/StellarObservatory')])
  } else {
    warmR3fCaches()
    promise = Promise.allSettled([import('../components/SolarScene')])
  }
  scenePromises.set(mode, promise)
  return promise
}

export function preloadLikelyScenes() {
  const run = () => preloadSceneAssets('stars')
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2500 })
  else window.setTimeout(run, 1400)
}
