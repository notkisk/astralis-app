const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value))

export function fitContextMenuToViewport({ x, y, menuWidth, menuHeight, viewportWidth, viewportHeight, padding = 8 }) {
  const values = [x, y, menuWidth, menuHeight, viewportWidth, viewportHeight, padding]
  if (!values.every(Number.isFinite)) throw new RangeError('Context menu layout values must be finite numbers')
  if (menuWidth < 0 || menuHeight < 0 || viewportWidth < 0 || viewportHeight < 0 || padding < 0) throw new RangeError('Context menu dimensions must be non-negative')
  const visibleWidth = Math.min(menuWidth, Math.max(0, viewportWidth - padding * 2))
  const visibleHeight = Math.min(menuHeight, Math.max(0, viewportHeight - padding * 2))
  return {
    left: clamp(x, padding, Math.max(padding, viewportWidth - padding - visibleWidth)),
    top: clamp(y, padding, Math.max(padding, viewportHeight - padding - visibleHeight)),
    maxWidth: visibleWidth,
    maxHeight: visibleHeight,
  }
}
