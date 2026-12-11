import type { WorldState } from '../types'
import { getBakeScale } from './math2_5d'
import { createNoiseTexture } from './noiseTexture'

// Terrain is baked into offscreen canvases. Keeping the longest baked edge at
// or below this bounds the memory those three canvases can ever use while the
// result is upscaled when drawn.
const MAX_TERRAIN_BAKE_DIMENSION = 2560;

/**
 * FNV-1a over the terrain cells and dimensions.
 *
 * The bake is the expensive part of loading a world; if the player quits and
 * reloads the same save, the terrain is identical and the multi-pass filtered
 * bake can be skipped entirely.
 */
export function hashTerrainCells(
  terrain: Uint8Array,
  tw: number,
  th: number,
  worldWidth: number,
  worldHeight: number,
): number {
  let hash = 0x811c9dc5
  const mix = (value: number) => {
    hash ^= value & 0xff
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  const mix32 = (value: number) => {
    for (let i = 0; i < 4; i++) mix(value >>> (i * 8))
  }
  mix32(tw)
  mix32(th)
  mix32(worldWidth)
  mix32(worldHeight)
  for (let i = 0; i < terrain.length; i++) mix(terrain[i])
  return hash >>> 0
}

/**
 * terrainBaker.ts - bakes the terrain grid into a soft, painterly canvas.
 *
 * Runs O(cells) but only when the terrain changes. The metaball melt uses an
 * SVG filter (GPU) with a flat-fill fallback for browsers without
 * `ctx.filter`.
 */
export class TerrainBaker {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private offscreen: HTMLCanvasElement
  private offscreenCtx: CanvasRenderingContext2D
  private threshold: HTMLCanvasElement
  private thresholdCtx: CanvasRenderingContext2D
  private isBaked = false
  private noisePattern: CanvasPattern | null = null
  private lastTerrainHash: number | null = null

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.offscreen = document.createElement('canvas');
    this.offscreenCtx = this.offscreen.getContext('2d', { alpha: true }) as CanvasRenderingContext2D;
    this.threshold = document.createElement('canvas');
    this.thresholdCtx = this.threshold.getContext('2d', { alpha: true }) as CanvasRenderingContext2D;
    this.injectSVGFilter();
  }

  get baked(): boolean {
    return this.isBaked
  }

  invalidate(): void {
    this.isBaked = false
    this.lastTerrainHash = null
  }

  drawTo(ctx: CanvasRenderingContext2D, worldWidth: number, worldHeight: number): void {
    ctx.drawImage(this.canvas, 0, 0, worldWidth, worldHeight);
  }

  private injectSVGFilter(): void {
    if (document.getElementById('terrain-svg-filters')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'terrain-svg-filters';
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    svg.innerHTML = `<filter id="terrain-metaball-filter">
      <feGaussianBlur in="SourceGraphic" stdDeviation="15" result="blur"/>
      <feColorMatrix in="blur" type="matrix"
        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 50 -20"
        result="threshold"/>
    </filter>`;
    document.body.appendChild(svg);
  }

  bake(world: Readonly<WorldState>): void {
    const { worldWidth, worldHeight } = world;
    const terrain = world.scratchpad.terrain;
    const tw = world.scratchpad.terrainWidth;
    const th = world.scratchpad.terrainHeight;

    const bakeScale = getBakeScale(worldWidth, worldHeight, MAX_TERRAIN_BAKE_DIMENSION);
    const bakeW = Math.max(1, Math.round(worldWidth * bakeScale));
    const bakeH = Math.max(1, Math.round(worldHeight * bakeScale));

    // Bake at the capped resolution; the result is upscaled when drawn.
    if (this.canvas.width !== bakeW || this.canvas.height !== bakeH) {
      this.canvas.width = bakeW;
      this.canvas.height = bakeH;
      this.offscreen.width = bakeW;
      this.offscreen.height = bakeH;
      this.threshold.width = bakeW;
      this.threshold.height = bakeH;
    }

    if (!terrain || !tw || !th) {
      // Fallback if terrain is not initialized
      const floorGrad = this.ctx.createLinearGradient(0, 0, 0, bakeH);
      floorGrad.addColorStop(0.0, '#ccc4aa');
      floorGrad.addColorStop(0.4, '#d8d0ba');
      floorGrad.addColorStop(1.0, '#ece6d8');
      this.ctx.fillStyle = floorGrad;
      this.ctx.fillRect(0, 0, bakeW, bakeH);
      this.isBaked = true;
      this.lastTerrainHash = null;
      return;
    }

    // Same terrain as the last bake (e.g. quit and reload the same save):
    // the filtered multi-pass result is still on the canvas, reuse it.
    const terrainHash = hashTerrainCells(terrain, tw, th, worldWidth, worldHeight);
    if (this.isBaked && terrainHash === this.lastTerrainHash) return;
    this.lastTerrainHash = terrainHash;

    // TERRAIN_COLORS mapping: 0=Water, 1=Dirt, 2=Grass, 3=Rock, 4=Thicket
    const colors = ['#4CA8D1', '#D6A675', '#84C270', '#979A9E', '#2F6B3A'];
    const highlightColors = ['#45A3CC', '#CF6A48', '#2AB35B', '#42494F', '#24552D'];

    // 1. Fill entire base with Water (index 0). Use the baked dimensions: the
    // canvas may be smaller than the world when the bake is downscaled.
    this.ctx.fillStyle = colors[0];
    this.ctx.fillRect(0, 0, bakeW, bakeH);

    // Filter fallback for older Safari
    const supportsFilter = typeof this.ctx.filter === 'string';

    const CELL_SIZE = (worldWidth / tw) * bakeScale;
    const OVERLAP = 5 * bakeScale;

    // Keep the metaball melt visually identical at any bake scale: the SVG
    // blur is expressed in baked pixels, so it must shrink with the scale.
    const blurEl = document.querySelector<SVGFEGaussianBlurElement>('#terrain-metaball-filter feGaussianBlur');
    if (blurEl) blurEl.setAttribute('stdDeviation', String(15 * bakeScale));

    // 2. Render Dirt, Grass, Rock, Thicket
    for (let layerIdx = 1; layerIdx <= 4; layerIdx++) {
      this.offscreenCtx.clearRect(0, 0, bakeW, bakeH);
      this.thresholdCtx.clearRect(0, 0, bakeW, bakeH);

      this.offscreenCtx.fillStyle = '#FFFFFF';

      // Step A: Draw slightly oversized blocks so neighbors overlap
      this.offscreenCtx.beginPath();
      let cells = 0;
      for (let y = 0; y < th; y++) {
        for (let x = 0; x < tw; x++) {
          if (terrain[y * tw + x] >= layerIdx) {
            this.offscreenCtx.fillRect(
              x * CELL_SIZE - OVERLAP,
              y * CELL_SIZE - OVERLAP,
              CELL_SIZE + OVERLAP * 2,
              CELL_SIZE + OVERLAP * 2
            )
            cells++
          }
        }
      }

      // No rock on this map, for example: skip three full-resolution filter
      // passes that would only process an empty canvas.
      if (cells === 0) continue;

      // Step B: Melt & Snap using GPU
      if (supportsFilter) {
        this.thresholdCtx.filter = 'url(#terrain-metaball-filter)';
      }
      this.thresholdCtx.drawImage(this.offscreen, 0, 0);
      if (supportsFilter) {
        this.thresholdCtx.filter = 'none';
      }

      // Color the shape
      this.thresholdCtx.globalCompositeOperation = 'source-in';
      this.thresholdCtx.fillStyle = colors[layerIdx];
      this.thresholdCtx.fillRect(0, 0, bakeW, bakeH);
      this.thresholdCtx.globalCompositeOperation = 'source-over';

      // Step C & D: Draw to main canvas with GPU Bevels & Shadows!
      // To maintain the 3D diorama pop WITHOUT drawing any jagged grid lines,
      // we use a clever dual drop-shadow technique.
      this.ctx.save();
      if (supportsFilter) {
        // Pass 1: The Top-Edge Bevel Highlight
        // We draw the shape with an upwards-pointing drop shadow in the highlight color.
        this.ctx.filter = `drop-shadow(0px ${-3 * bakeScale}px 0px ${highlightColors[layerIdx]})`;
        this.ctx.drawImage(this.threshold, 0, 0);

        // Pass 2: The Main Elevation Shadow
        // We draw the shape AGAIN exactly on top, with a massive downwards drop shadow.
        // This covers the main body of Pass 1, leaving only the top highlight exposed!
        const shadowY = layerIdx * 10 * bakeScale;
        this.ctx.filter = `drop-shadow(0px ${shadowY}px 0px rgba(0,0,0,0.6))`;
        this.ctx.drawImage(this.threshold, 0, 0);
      } else {
        this.ctx.drawImage(this.threshold, 0, 0);
      }
      this.ctx.restore();
    }

    // Bake Global Noise Texture
    if (!this.noisePattern) {
      const noiseCanvas = document.createElement('canvas');
      noiseCanvas.width = 64;
      noiseCanvas.height = 64;
      const nCtx = noiseCanvas.getContext('2d');
      if (nCtx) {
        const nData = nCtx.createImageData(64, 64);
        // Deterministic grain: the same world must bake to the same pixels.
        nData.data.set(createNoiseTexture(64));
        nCtx.putImageData(nData, 0, 0);
        this.noisePattern = this.ctx.createPattern(noiseCanvas, 'repeat');
      }
    }

    if (this.noisePattern) {
      this.ctx.save();
      try {
        this.ctx.globalCompositeOperation = 'multiply';
        this.ctx.fillStyle = this.noisePattern;
        this.ctx.fillRect(0, 0, bakeW, bakeH);
      } finally {
        this.ctx.restore();
      }
    }

    this.isBaked = true;
  }

  dispose(): void {
    this.noisePattern = null;
    document.getElementById('terrain-svg-filters')?.remove();
  }
}
