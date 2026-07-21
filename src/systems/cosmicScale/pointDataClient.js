import {
  createHeliospherePointData,
  createLocalNeighborhoodPointData,
  createMilkyWayPointData,
  createRegionalStellarPointData,
} from '../../data/cosmicScale/proceduralCosmicData'

const fallbackGenerators = {
  heliosphere: createHeliospherePointData,
  local: createLocalNeighborhoodPointData,
  regional: createRegionalStellarPointData,
  galaxy: createMilkyWayPointData,
}

const cache = new Map()
const pendingByKey = new Map()
const requestsById = new Map()
const MAX_CACHE_ENTRIES = 6
let worker = null
let workerDisabled = false
let requestId = 0
let workerIdleTimer = null

const cacheResult = (key, result) => {
  if (cache.has(key)) cache.delete(key)
  cache.set(key, result)
  while (cache.size > MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value)
}

const scheduleWorkerIdleShutdown = () => {
  if (workerIdleTimer) clearTimeout(workerIdleTimer)
  if (!worker || requestsById.size) return
  workerIdleTimer = setTimeout(() => {
    if (requestsById.size) return
    worker?.terminate()
    worker = null
    workerIdleTimer = null
  }, 15000)
}

export const cosmicPointDataKey = (kind, options) => `${kind}:${JSON.stringify(options)}`

const ensureWorker = () => {
  if (worker || workerDisabled || typeof Worker === 'undefined') return worker
  worker = new Worker(new URL('./pointDataWorker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    const pending = requestsById.get(data.id)
    if (!pending) return
    requestsById.delete(data.id)
    pendingByKey.delete(pending.key)
    if (data.error) {
      const generator = fallbackGenerators[pending.kind]
      try {
        const result = generator(pending.options)
        cacheResult(pending.key, result)
        pending.resolve(result)
      } catch (error) {
        pending.reject(error)
      }
      return
    }
    cacheResult(pending.key, data.result)
    pending.resolve(data.result)
    scheduleWorkerIdleShutdown()
  }
  worker.onerror = (event) => {
    const error = new Error(event.message || 'Cosmic scale data worker failed.')
    workerDisabled = true
    for (const pending of requestsById.values()) {
      const generator = fallbackGenerators[pending.kind]
      try {
        const result = generator(pending.options)
        cacheResult(pending.key, result)
        pending.resolve(result)
      } catch {
        pending.reject(error)
      }
    }
    requestsById.clear()
    pendingByKey.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

export const getCachedCosmicPointData = (kind, options) => cache.get(cosmicPointDataKey(kind, options)) ?? null

export function requestCosmicPointData(kind, options) {
  const key = cosmicPointDataKey(kind, options)
  if (cache.has(key)) return Promise.resolve(cache.get(key))
  if (pendingByKey.has(key)) return pendingByKey.get(key)

  const activeWorker = ensureWorker()
  const promise = new Promise((resolve, reject) => {
    if (!activeWorker) {
      const generator = fallbackGenerators[kind]
      if (!generator) {
        reject(new Error(`Unknown cosmic point-data request: ${kind}`))
        return
      }
      Promise.resolve().then(() => {
        const result = generator(options)
        cacheResult(key, result)
        resolve(result)
      }).catch(reject)
      return
    }

    requestId += 1
    requestsById.set(requestId, { key, kind, options, resolve, reject })
    activeWorker.postMessage({ id: requestId, kind, options })
  })
  pendingByKey.set(key, promise)
  return promise
}

export function disposeCosmicPointDataRuntime({ clearCache = false } = {}) {
  if (workerIdleTimer) clearTimeout(workerIdleTimer)
  workerIdleTimer = null
  worker?.terminate()
  worker = null
  if (clearCache) cache.clear()
}
