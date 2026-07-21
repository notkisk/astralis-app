const MAX_RENDERED_WORLDS = 12

const fallbackWorldName = (starName, index) => `${starName} world ${index + 1}`

export function stellarWorldsFor(star) {
  if (!star) return []
  const curatedWorlds = Array.isArray(star.planets) ? star.planets : []
  const catalogCount = Number.isFinite(Number(star.knownPlanetCount))
    ? Math.max(0, Math.floor(Number(star.knownPlanetCount)))
    : 0
  const worldCount = Math.min(MAX_RENDERED_WORLDS, Math.max(catalogCount, curatedWorlds.length))

  return Array.from({ length: worldCount }, (_, index) => {
    const curated = curatedWorlds[index]
    if (curated) return { ...curated, catalogIndex: index, curated: true }
    return {
      name: fallbackWorldName(star.name, index),
      type: 'Catalog world',
      period: 'Details not curated',
      catalogIndex: index,
      curated: false,
    }
  })
}
