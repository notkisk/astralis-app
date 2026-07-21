import { useEffect, useMemo, useState } from 'react'
import {
  cosmicPointDataKey,
  getCachedCosmicPointData,
  requestCosmicPointData,
} from '../../systems/cosmicScale/pointDataClient'

export function useCosmicPointData(kind, options) {
  const key = cosmicPointDataKey(kind, options)
  const stableOptions = useMemo(() => JSON.parse(key.slice(kind.length + 1)), [key, kind])
  const [data, setData] = useState(() => getCachedCosmicPointData(kind, options))

  useEffect(() => {
    let active = true
    const cached = getCachedCosmicPointData(kind, stableOptions)
    setData(cached)
    if (!cached) {
      requestCosmicPointData(kind, stableOptions)
        .then((result) => { if (active) setData(result) })
        .catch((error) => { if (active) console.error(error) })
    }
    return () => { active = false }
  }, [key, kind, stableOptions])

  return data
}
