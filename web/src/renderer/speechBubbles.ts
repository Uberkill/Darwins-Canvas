import type { WorldState } from '../types'
import { BASE_RENDER_SIZE, CAMERA_TILT, DEPTH_SCALE_FAR, DEPTH_SCALE_NEAR } from '../constants'

/**
 * speechBubbles.ts - short intent bubbles above a few creatures.
 *
 * Purely presentational: the engine decides who speaks (speechUntil), we cap
 * how many show. Drawn in logical screen space.
 */
export function drawSpeechBubbles(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  world: Readonly<WorldState>,
  camera: Readonly<WorldState['camera']>,
  logicalW: number,
  logicalH: number,
): void {
  const MAX_BUBBLES = 6;
  const now = world.totalTime;
  let shown = 0;

  ctx.save();
  // Set the transform explicitly: the world pass leaves the stack in an
  // unknown state, and bubbles must always land in logical screen space.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = '800 11px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const creature of world.creatures) {
    if (shown >= MAX_BUBBLES) break;
    if ((creature.speechUntil ?? 0) <= now || !creature.intent) continue;

    const depthT = Math.max(0, Math.min(1, creature.y / world.worldHeight));
    const depthScale = DEPTH_SCALE_FAR + (DEPTH_SCALE_NEAR - DEPTH_SCALE_FAR) * depthT;
    const size = BASE_RENDER_SIZE * creature.renderScale * (creature.currentScale || 1) * depthScale;

    const screenX = (creature.x - camera.x) * camera.zoom + logicalW / 2;
    const screenY = (creature.y * CAMERA_TILT - creature.z - camera.y) * camera.zoom + logicalH / 2
      - size * camera.zoom - 14;

    if (screenX < 70 || screenX > logicalW - 70 || screenY < 24 || screenY > logicalH - 48) continue;

    const text = creature.intent.length > 28 ? creature.intent.slice(0, 27) + '…' : creature.intent;
    const boxW = ctx.measureText(text).width + 14;
    const boxH = 18;
    const x0 = Math.round(screenX - boxW / 2);
    const y0 = Math.round(screenY - boxH);

    ctx.beginPath();
    ctx.rect(x0, y0, boxW, boxH);
    ctx.moveTo(screenX - 4, y0 + boxH);
    ctx.lineTo(screenX + 4, y0 + boxH);
    ctx.lineTo(screenX, y0 + boxH + 6);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#4A3B32';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4A3B32';
    ctx.fillText(text, screenX, y0 + boxH / 2);
    shown++;
  }

  ctx.restore();
}
