import {
  createHeliospherePointData,
  createLocalNeighborhoodPointData,
  createMilkyWayPointData,
  createRegionalStellarPointData,
} from '../../data/cosmicScale/proceduralCosmicData'

const generators = {
  heliosphere: createHeliospherePointData,
  local: createLocalNeighborhoodPointData,
  regional: createRegionalStellarPointData,
  galaxy: createMilkyWayPointData,
}

const collectTransferables = (value, buffers = new Set()) => {
  if (ArrayBuffer.isView(value)) buffers.add(value.buffer)
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectTransferables(item, buffers))
  return [...buffers]
}

self.onmessage = ({ data }) => {
  const { id, kind, options } = data ?? {}
  const generator = generators[kind]
  if (!generator) {
    self.postMessage({ id, error: `Unknown cosmic point-data request: ${kind}` })
    return
  }

  try {
    const result = generator(options)
    self.postMessage({ id, result }, collectTransferables(result))
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) })
  }
}
