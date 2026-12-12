/**
 * worldMap.ts - pure geometry for the World Map overlay.
 *
 * Map space is the game's VISUAL space: x is world x, y is world y squashed by
 * the 2.5D camera tilt. The camera already lives in that space, so a click on
 * the map can move it without any tilt conversion.
 */
export interface MapTransform {
  scale: number
  offsetX: number
  offsetY: number
  worldWidth: number
  worldHeight: number
}

export interface MapPoint {
  x: number
  y: number
}

export interface WorldRect {
  x: number
  y: number
  w: number
  h: number
}

/** Fits the world into the canvas, preserving aspect ratio and centring it. */
export function mapTransform(
  worldWidth: number, worldHeight: number, canvasWidth: number, canvasHeight: number,
): MapTransform {
  const w = Math.max(0, worldWidth)
  const h = Math.max(0, worldHeight)
  if (w === 0 || h === 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return { scale: 0, offsetX: 0, offsetY: 0, worldWidth: w, worldHeight: h }
  }
  const scale = Math.min(canvasWidth / w, canvasHeight / h)
  return {
    scale,
    offsetX: (canvasWidth - w * scale) / 2,
    offsetY: (canvasHeight - h * scale) / 2,
    worldWidth: w,
    worldHeight: h,
  }
}

export function worldToMapPoint(transform: MapTransform, x: number, y: number): MapPoint {
  return { x: transform.offsetX + x * transform.scale, y: transform.offsetY + y * transform.scale }
}

/** Inverse of `worldToMapPoint`, clamped to the world bounds. */
export function mapToWorldPoint(transform: MapTransform, px: number, py: number): MapPoint {
  if (transform.scale <= 0) return { x: 0, y: 0 }
  const x = (px - transform.offsetX) / transform.scale
  const y = (py - transform.offsetY) / transform.scale
  return {
    x: Math.max(0, Math.min(transform.worldWidth, x)),
    y: Math.max(0, Math.min(transform.worldHeight, y)),
  }
}

/** The camera's visible rectangle, in visual space. */
export function cameraViewport(
  cameraX: number, cameraY: number, zoom: number,
  viewportWidth: number, viewportHeight: number,
): WorldRect {
  const safeZoom = Math.max(zoom, 0.0001)
  const w = viewportWidth / safeZoom
  const h = viewportHeight / safeZoom
  return { x: cameraX - w / 2, y: cameraY - h / 2, w, h }
}
