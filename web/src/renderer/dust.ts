import type { WorldState } from '../types'

const WIND_DIR = 0.3;
const PARTICLE_COUNT = 150;

interface DustParticle {
  sx: number;
  sy: number;
  speed: number;
  size: number;
  depth: number;
  alpha: number;
  phaseX: number;
  phaseY: number;
}

/**
 * dust.ts - floating pollen motes, drawn in two parallax layers.
 *
 * Owns its particle field and a tiny offscreen sprite that is re-baked with
 * the current time-of-day tint once per frame (cheaper than 150 arcs).
 */
export class DustField {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private particles: DustParticle[] = []

  constructor(dpr: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 32 * dpr;
    this.canvas.height = 32 * dpr;
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.ctx.scale(dpr, dpr);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        sx: Math.random() * 2000,
        sy: Math.random() * 2000,
        speed: 20 + Math.random() * 30,
        size: 1 + Math.random() * 3,
        depth: Math.random(),
        alpha: 0.12 + Math.random() * 0.13,
        phaseX: Math.random() * Math.PI * 2,
        phaseY: Math.random() * Math.PI * 2,
      });
    }
  }

  draw(
    mainCtx: CanvasRenderingContext2D,
    dpr: number,
    dt: number,
    isBackground: boolean,
    logicalW: number,
    logicalH: number,
    world: Readonly<WorldState>,
  ): void {
    mainCtx.save();
    mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0); // Raw screen space

    // Time of day tint (once per frame). Day = golden pollen, dusk = orange,
    // night = blue, dawn = back to gold.
    let r = 255, g = 235, b = 180; // Daytime
    const t = world.timeOfDay;

    if (t >= 0.5 && t < 0.6) {
      const mix = (t - 0.5) / 0.1;
      r = 255 - (75 * mix);
      g = 235 - (55 * mix);
      b = 180 + (75 * mix);
    } else if (t >= 0.6 && t < 0.9) {
      r = 180; g = 180; b = 255;
    } else if (t >= 0.9 && t <= 1.0) {
      const mix = (t - 0.9) / 0.1;
      r = 180 + (75 * mix);
      g = 180 + (55 * mix);
      b = 255 - (75 * mix);
    }

    const rgb = `${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)}`;

    // Re-bake the 32x32 sprite for the current tint.
    this.ctx.clearRect(0, 0, 32, 32);

    // 1. Tiny drop shadow
    this.ctx.beginPath();
    this.ctx.arc(16, 17.5, 3, 0, Math.PI * 2);
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.ctx.fill();

    // 2. Core mote
    this.ctx.beginPath();
    this.ctx.arc(16, 16, 3, 0, Math.PI * 2);
    this.ctx.fillStyle = `rgba(${rgb}, 1.0)`;
    this.ctx.fill();

    // 3. Foreground soft blur
    if (!isBackground) {
      this.ctx.beginPath();
      this.ctx.arc(16, 16, 9, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(${rgb}, 0.2)`;
      this.ctx.fill();
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (isBackground ? p.depth <= 0.5 : p.depth > 0.5) continue;

      // Brownian motion (dt-scaled: the wobble used to depend on frame rate)
      p.sx += (p.speed * WIND_DIR * dt) + Math.sin(world.totalTime * 2 + p.phaseX) * 0.5 * dt;
      p.sy -= (p.speed * 0.3 * dt) + Math.cos(world.totalTime * 1.5 + p.phaseY) * 0.2 * dt;

      if (p.sx > logicalW + 50) p.sx = -50;
      else if (p.sx < -50) p.sx = logicalW + 50;

      if (p.sy < -50) p.sy = logicalH + 50;
      else if (p.sy > logicalH + 50) p.sy = -50;

      const parallaxScale = 0.5 + p.depth * 0.5;
      const actualSize = p.size * parallaxScale;

      const pulse = Math.abs(Math.sin(world.totalTime * 0.8 + p.phaseY));
      mainCtx.globalAlpha = p.alpha * pulse;

      const scale = actualSize / 3; // baked core radius is 3
      const renderSize = 32 * scale;
      mainCtx.drawImage(this.canvas, p.sx - renderSize / 2, p.sy - renderSize / 2, renderSize, renderSize);
    }

    mainCtx.globalAlpha = 1.0;
    mainCtx.restore();
  }

  dispose(): void {
    this.particles = [];
  }
}
