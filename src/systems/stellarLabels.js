const DEFAULT_OPTIONS = Object.freeze({
  collisionPadding: 12,
  markerPadding: 6,
  maxLabels: 6,
  viewportPadding: 16,
})

export function stellarLabelRect(candidate) {
  const { x, y, width, height, offsetY = 14 } = candidate
  const placement = candidate.placement ?? 'right'
  const gap = candidate.anchorGap ?? offsetY
  if (placement === 'left') return { left: x - gap - width, right: x - gap, top: y - height / 2, bottom: y + height / 2 }
  if (placement === 'above') return { left: x - width / 2, right: x + width / 2, top: y - gap - height, bottom: y - gap }
  if (placement === 'below') return { left: x - width / 2, right: x + width / 2, top: y + gap, bottom: y + gap + height }
  return { left: x + gap, right: x + gap + width, top: y - height / 2, bottom: y + height / 2 }
}

export function stellarLabelRectsOverlap(first, second, padding = 0) {
  return first.left < second.right + padding
    && first.right > second.left - padding
    && first.top < second.bottom + padding
    && first.bottom > second.top - padding
}

function stellarLabelCoversMarker(rect, marker, padding = 0) {
  const radius = Math.max(0, Number(marker.anchorRadius) || 0) + padding
  const closestX = Math.max(rect.left, Math.min(marker.x, rect.right))
  const closestY = Math.max(rect.top, Math.min(marker.y, rect.bottom))
  return (marker.x - closestX) ** 2 + (marker.y - closestY) ** 2 < radius ** 2
}

export function layoutStellarLabels(candidates, viewport, options = {}) {
  const config = { ...DEFAULT_OPTIONS, ...options }
  const accepted = []
  const sorted = [...candidates].sort((first, second) => (
    first.priority - second.priority
    || (first.rank ?? 0) - (second.rank ?? 0)
    || first.id.localeCompare(second.id)
  ))

  for (const candidate of sorted) {
    if (accepted.length >= config.maxLabels) break
    const anchorInsideViewport = candidate.x >= config.viewportPadding
      && candidate.x <= viewport.width - config.viewportPadding
      && candidate.y >= config.viewportPadding
      && candidate.y <= viewport.height - config.viewportPadding
    if (!anchorInsideViewport) continue
    const placements = candidate.placements ?? ['right', 'left', 'above', 'below']
    let acceptedPlacement = null
    for (const placement of placements) {
      const rect = stellarLabelRect({ ...candidate, placement })
      const insideViewport = rect.left >= config.viewportPadding
        && rect.right <= viewport.width - config.viewportPadding
        && rect.top >= config.viewportPadding
        && rect.bottom <= viewport.height - config.viewportPadding
      if (!insideViewport) continue
      if (accepted.some((label) => stellarLabelRectsOverlap(rect, label.rect, config.collisionPadding))) continue
      // A card that clears other cards can still hide the star it refers to.
      // Keep every visible marker clear so labels stay unambiguous at a glance.
      if (candidates.some((marker) => marker.id !== candidate.id && stellarLabelCoversMarker(rect, marker, config.markerPadding))) continue
      acceptedPlacement = { placement, rect }
      break
    }
    if (!acceptedPlacement) continue
    accepted.push({ ...candidate, ...acceptedPlacement })
  }

  return accepted
}
