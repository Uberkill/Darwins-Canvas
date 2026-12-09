export interface Point {
  x: number;
  y: number;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Zoom ratio for a two-finger pinch. Returns 1 for degenerate input. */
export function pinchScale(previousDistance: number, nextDistance: number): number {
  if (!Number.isFinite(previousDistance) || !Number.isFinite(nextDistance)) return 1;
  if (previousDistance <= 0 || nextDistance <= 0) return 1;
  return nextDistance / previousDistance;
}

/** Keeps the world covering the viewport without exceeding the max zoom. */
export function clampZoom(
  zoom: number,
  viewport: { width: number; height: number },
  world: { width: number; height: number },
  cameraTilt: number,
  maxZoom = 4
): number {
  if (!Number.isFinite(zoom)) return 1;
  const minZoomX = viewport.width / world.width;
  const minZoomY = viewport.height / (world.height * cameraTilt);
  const minZoom = Math.max(minZoomX, minZoomY);
  return Math.max(minZoom, Math.min(maxZoom, zoom));
}
