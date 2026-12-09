import { DEPTH_SCALE_FAR, DEPTH_SCALE_NEAR, CAMERA_TILT } from '../constants'

/**
 * getDepthScale — returns the visual scale multiplier for an entity at world Y.
 */
export function getDepthScale(worldY: number, worldHeight: number): number {
  if (!Number.isFinite(worldY) || !Number.isFinite(worldHeight) || worldHeight <= 0) return 1.0;
  const t = Math.max(0, Math.min(1, worldY / worldHeight));
  return DEPTH_SCALE_FAR + (DEPTH_SCALE_NEAR - DEPTH_SCALE_FAR) * t;
}

export function getSpawnOffsetY(age: number): number {
  if (!Number.isFinite(age) || age < 0) return 0;
  if (age >= 0.4) return 0;
  
  const t = age / 0.4;
  const n1 = 7.5625;
  const d1 = 2.75;
  let bounce = 0;
  if (t < 1 / d1) {
    bounce = n1 * t * t;
  } else if (t < 2 / d1) {
    const t2 = t - 1.5 / d1;
    bounce = n1 * t2 * t2 + 0.75;
  } else if (t < 2.5 / d1) {
    const t2 = t - 2.25 / d1;
    bounce = n1 * t2 * t2 + 0.9375;
  } else {
    const t2 = t - 2.625 / d1;
    bounce = n1 * t2 * t2 + 0.984375;
  }
  return (1 - bounce) * 600;
}

export function getWobbleRotation(state: string, vx: number): number {
  if (!Number.isFinite(vx) || state !== 'MOVING') return 0;
  const wobbleDir = vx > 0 ? 1 : -1;
  return (5 * Math.PI / 180) * wobbleDir;
}

export function getSquashStretch(
  movement: string,
  state: string,
  hopPhase: number,
  out: { scaleX: number, scaleY: number } = { scaleX: 1, scaleY: 1 },
): { scaleX: number, scaleY: number } {
  if (movement === 'HOPPER' && state === 'JUMPING' && Number.isFinite(hopPhase)) {
    const phase = ((hopPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const ascending = phase < Math.PI / 2;
    out.scaleY = ascending ? 1.3 : 0.75;
    out.scaleX = ascending ? 0.85 : 1.2;
    return out;
  }
  out.scaleX = 1;
  out.scaleY = 1;
  return out;
}

export function getBreatheScale(age: number): number {
  if (!Number.isFinite(age)) return 1;
  return 1 + Math.sin(age * Math.PI) * 0.025;
}

export function getBossAuraRadius(level: number, age: number, baseSize: number): number {
  if (!Number.isFinite(level) || !Number.isFinite(age) || !Number.isFinite(baseSize)) return 0;
  if (level < 5) return 0;
  const pulse = 0.5 + 0.5 * Math.sin(age * 3);
  return Math.max(0, baseSize * 0.6 + baseSize * 0.1 * pulse);
}

export function getProjectedY(worldY: number, z: number, cameraTilt: number, spawnOffsetY: number): number {
  if (!Number.isFinite(worldY) || !Number.isFinite(z) || !Number.isFinite(cameraTilt) || !Number.isFinite(spawnOffsetY)) return 0;
  return (worldY * cameraTilt) - z - spawnOffsetY;
}

/**
 * getShakeOffset - deterministic camera shake for a given trauma level.
 *
 * Trauma decays in the caller; the offset uses its square so small knocks are
 * subtle and big ones hit hard. There is no randomness: the same trauma and
 * time always produce the same offset, which keeps visual replays reproducible.
 * Writes into `out` to stay allocation-free in the render loop.
 */
export function getShakeOffset(
  trauma: number,
  time: number,
  out: { x: number; y: number },
  maxOffset: number = 8,
): void {
  if (!Number.isFinite(trauma) || !Number.isFinite(time) || trauma <= 0) {
    out.x = 0;
    out.y = 0;
    return;
  }
  const amount = Math.min(1, trauma) ** 2;
  const phase = time * 60;
  out.x = maxOffset * amount * Math.sin(phase * 1.13 + 0.7);
  out.y = maxOffset * amount * Math.cos(phase * 1.71 + 2.3);
}

/**
 * getViewRect - world-space rectangle currently visible through the camera.
 *
 * The camera sits in visual space (the ground plane is tilted), so the vertical
 * half-extent is divided by CAMERA_TILT. `margin` covers sprite height, jump z
 * and a bit of overdraw so nothing pops at the edges.
 */
export function getViewRect(
  camera: { x: number; y: number; zoom: number },
  logicalW: number,
  logicalH: number,
  margin = 400,
): { minX: number; maxX: number; minY: number; maxY: number } {
  const halfW = logicalW / (2 * camera.zoom)
  const halfH = logicalH / (2 * camera.zoom)
  return {
    minX: camera.x - halfW - margin,
    maxX: camera.x + halfW + margin,
    minY: (camera.y - halfH) / CAMERA_TILT - margin,
    maxY: (camera.y + halfH) / CAMERA_TILT + margin,
  }
}

/** Whether a world position lies inside a view rect (with its margin). */
export function isInView(
  x: number,
  y: number,
  view: { minX: number; maxX: number; minY: number; maxY: number },
): boolean {
  return x >= view.minX && x <= view.maxX && y >= view.minY && y <= view.maxY
}

/**
 * getBakeScale - resolution multiplier for offscreen terrain baking.
 *
 * The terrain bake used to allocate three canvases at full world resolution
 * (~250 MB at 2x map size, ~560 MB at 3x). Capping the longest baked edge
 * keeps memory bounded; the result is upscaled when drawn.
 */
export function getBakeScale(worldWidth: number, worldHeight: number, maxDimension: number): number {
  if (!Number.isFinite(worldWidth) || !Number.isFinite(worldHeight) || maxDimension <= 0) return 1;
  const longest = Math.max(worldWidth, worldHeight);
  if (longest <= maxDimension) return 1;
  return maxDimension / longest;
}
