import type { WorldState } from '../types'
import { BASE_RENDER_SIZE, CAMERA_TILT } from '../constants'

/**
 * lightingPass.ts - the global illumination overlay.
 *
 * Renders darkness into an offscreen canvas, punches light holes out of it
 * (lure, boss and carnivore glows), then composites it over the main canvas.
 */
export class LightingPass {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private gradientCache = new Map<string, CanvasGradient>()

  constructor() {
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D
  }

  resize(logicalW: number, logicalH: number, dpr: number): void {
    this.canvas.width = logicalW * dpr
    this.canvas.height = logicalH * dpr
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D
    this.gradientCache.clear()
  }

  private getGradient(key: string, createFn: () => CanvasGradient): CanvasGradient {
    const cached = this.gradientCache.get(key);
    if (cached) {
      // LRU: refresh recency so stable gradients survive zoom churn.
      this.gradientCache.delete(key);
      this.gradientCache.set(key, cached);
      return cached;
    }
    if (this.gradientCache.size >= 128) {
      const oldest = this.gradientCache.keys().next().value;
      if (oldest !== undefined) this.gradientCache.delete(oldest);
    }
    const grad = createFn();
    this.gradientCache.set(key, grad);
    return grad;
  }

  /** Quantized radius: keys change in 4px buckets instead of every frame. */
  private bucket(radius: number): number {
    return Math.max(1, Math.round(radius / 4) * 4);
  }

  draw(
    mainCtx: CanvasRenderingContext2D,
    world: Readonly<WorldState>,
    nightAlpha: number,
    logicalW: number,
    logicalH: number,
    camera: Readonly<WorldState['camera']>,
    dpr: number,
  ): void {
    // 1. Clear and fill darkness
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.fillStyle = `rgba(10, 10, 40, ${nightAlpha})`;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.ctx.save();
    this.ctx.globalCompositeOperation = 'destination-out';
    // Scale by dpr so we can draw in logical coordinates
    this.ctx.scale(dpr, dpr);

    // Draw Lure Glow
    if (world.activeLure) {
      const { x, y } = world.activeLure;
      const screenX = (x - camera.x) * camera.zoom + logicalW / 2;
      const screenY = (y * CAMERA_TILT - camera.y) * camera.zoom + logicalH / 2;

      const radius = this.bucket(100 * camera.zoom);
      const grad = this.getGradient(`lure_${radius}`, () => {
        const g = this.ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        return g;
      });
      this.ctx.translate(screenX, screenY);
      this.ctx.fillStyle = grad;
      this.ctx.beginPath();
      this.ctx.arc(0, 0, radius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.translate(-screenX, -screenY);
    }

    // Draw Creature Glows
    for (let i = 0; i < world.creatures.length; i++) {
      const creature = world.creatures[i];
      if (creature.level >= 5 || creature.diet === 'CARNIVORE') {
        const screenX = (creature.x - camera.x) * camera.zoom + logicalW / 2;
        const screenY = (creature.y * CAMERA_TILT - creature.z - camera.y) * camera.zoom + logicalH / 2;
        const size = BASE_RENDER_SIZE * creature.renderScale * (creature.currentScale || 1.0) * camera.zoom;

        // Off-screen glow: skip the gradient/fill work entirely.
        if (screenX < -size * 3 || screenX > logicalW + size * 3 ||
            screenY < -size * 3 || screenY > logicalH + size * 3) continue;

        if (creature.level >= 5) {
          const radius = this.bucket(size * 2);
          const grad = this.getGradient(`boss_${radius}`, () => {
            const g = this.ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            return g;
          });
          this.ctx.translate(screenX, screenY - size / 2);
          this.ctx.fillStyle = grad;
          this.ctx.beginPath();
          this.ctx.arc(0, 0, radius, 0, Math.PI * 2);
          this.ctx.fill();
          this.ctx.translate(-screenX, -(screenY - size / 2));
        } else if (creature.diet === 'CARNIVORE') {
          const radius = this.bucket(size * 0.4);
          const grad = this.getGradient(`carn_${radius}`, () => {
            const g = this.ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
            g.addColorStop(0, 'rgba(255,255,255,0.8)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            return g;
          });
          const eyeOffset = size * 0.15;
          const headY = screenY - size * 0.7;

          this.ctx.fillStyle = grad;
          this.ctx.translate(screenX - eyeOffset, headY);
          this.ctx.beginPath(); this.ctx.arc(0, 0, radius, 0, Math.PI*2); this.ctx.fill();
          this.ctx.translate(eyeOffset * 2, 0);
          this.ctx.beginPath(); this.ctx.arc(0, 0, radius, 0, Math.PI*2); this.ctx.fill();
          this.ctx.translate(-(screenX + eyeOffset), -headY);
        }
      }
    }

    this.ctx.restore();

    mainCtx.save();
    mainCtx.setTransform(1, 0, 0, 1, 0, 0); // physical
    mainCtx.drawImage(this.canvas, 0, 0);
    mainCtx.restore();
  }

  dispose(): void {
    this.gradientCache.clear()
  }
}
