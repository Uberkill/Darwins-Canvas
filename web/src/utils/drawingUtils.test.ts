import { describe, it, expect } from 'vitest';
import { hexToRgb, floodFill, mirrorXPositions, hitTestDecal, clampDecalCenter, checkIsEmpty, getPixelBounds } from './drawingUtils';
import type { Decal } from '../types';

function makeDecal(x: number, y: number, scale = 100): Decal {
  return { type: 'EYE', style: 'CARNIVORE_EYE', x, y, scale, rotation: 0 };
}

describe('flood fill edge cases', () => {
  it('ignores out-of-bounds start points', () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    const before = data.slice();
    floodFill(data, -1, 0, 1, 2, 3, 4, 4);
    floodFill(data, 4, 0, 1, 2, 3, 4, 4);
    expect(data).toEqual(before);
  });

  it('does not fill a pixel that already has the fill colour', () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    data[0] = 255; data[3] = 255;
    const before = data.slice();
    floodFill(data, 0, 0, 255, 0, 0, 4, 4);
    expect(data).toEqual(before);
  });

  it('dilates the boundary so anti-aliased edges are covered', () => {
    const width = 6, height = 6;
    const data = new Uint8ClampedArray(width * height * 4);
    // Opaque wall at x=3 splits the canvas.
    for (let y = 0; y < height; y++) data[(y * width + 3) * 4 + 3] = 255;

    floodFill(data, 0, 0, 255, 0, 0, width, height);

    // The unreachable pixel right of the wall was dilated into the fill colour.
    const idx = (2 * width + 4) * 4;
    expect(data[idx + 3]).toBe(255);
    expect(data[idx]).toBe(255);
  });
});

describe('getPixelBounds', () => {
  it('unions drawn pixels with decal extents', () => {
    const width = 4, height = 4;
    const data = new Uint8ClampedArray(width * height * 4);
    data[(1 * width + 2) * 4 + 3] = 255;
    const ctx = { getImageData: () => ({ data }) } as unknown as CanvasRenderingContext2D;

    const bounds = getPixelBounds(ctx, width, height, [makeDecal(10, 10, 4)]);

    expect(bounds.minX).toBe(2);
    expect(bounds.maxX).toBe(12);
    expect(bounds.minY).toBe(1);
    expect(bounds.maxY).toBe(12);
  });
});

describe('drawingUtils', () => {
  describe('hexToRgb', () => {
    it('converts basic hex colors to RGB correctly', () => {
      expect(hexToRgb('#000000')).toEqual([0, 0, 0]);
      expect(hexToRgb('#FFFFFF')).toEqual([255, 255, 255]);
      expect(hexToRgb('#FF0000')).toEqual([255, 0, 0]);
    });
  });

  describe('floodFill', () => {
    it('correctly fills a bounded area in a Uint8ClampedArray buffer', () => {
      const width = 4;
      const height = 4;
      // 4x4 canvas, 4 bytes per pixel (RGBA) = 64 bytes
      const data = new Uint8ClampedArray(width * height * 4);
      
      // Draw a vertical boundary line at x=2 with alpha=255
      for (let y = 0; y < height; y++) {
        const idx = (y * width + 2) * 4;
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 255;
      }

      // Flood fill at (0,0) with red (255, 0, 0)
      floodFill(data, 0, 0, 255, 0, 0, width, height, 30);

      // Verify (0,0) is red
      expect(data[0]).toBe(255);
      expect(data[1]).toBe(0);
      expect(data[2]).toBe(0);
      expect(data[3]).toBe(255);

      // Verify (1,0) is red
      expect(data[4]).toBe(255);
      expect(data[5]).toBe(0);
      expect(data[6]).toBe(0);
      
      // Verify boundary (2,0) is untouched (black)
      expect(data[8]).toBe(0);
      expect(data[9]).toBe(0);
      expect(data[10]).toBe(0);

      // Verify beyond boundary (3,0) is untouched (transparent)
      expect(data[12]).toBe(0);
      expect(data[13]).toBe(0);
      expect(data[14]).toBe(0);
      expect(data[15]).toBe(0);
    });

    it('resets its reused scratch buffers between fills', () => {
      const width = 4;
      const height = 4;
      const data = new Uint8ClampedArray(width * height * 4);
      // Boundary at x=2 splits the buffer into two independent regions.
      for (let y = 0; y < height; y++) {
        const idx = (y * width + 2) * 4;
        data[idx + 3] = 255;
      }

      floodFill(data, 0, 0, 255, 0, 0, width, height, 30); // left region red
      floodFill(data, 3, 0, 0, 0, 255, width, height, 30); // right region blue

      // Left stays red, right is blue: stale visited/edge state would break this.
      expect(Array.from(data.slice(0, 4))).toEqual([255, 0, 0, 255]);
      expect(Array.from(data.slice(12, 16))).toEqual([0, 0, 255, 255]);
    });
  });

  describe('mirrorXPositions', () => {
    it('mirrors a point across the vertical axis', () => {
      expect(mirrorXPositions(300, 1024)).toEqual([300, 724]);
    });

    it('collapses to one position near the axis to avoid overlap', () => {
      expect(mirrorXPositions(510, 1024)).toEqual([510]);
    });
  });

  describe('hitTestDecal', () => {
    it('returns the topmost decal under a point', () => {
      const decals = [makeDecal(100, 100), makeDecal(110, 100)];
      expect(hitTestDecal(decals, 112, 100)).toBe(1); // overlap: later stamp wins
      expect(hitTestDecal(decals, 55, 100)).toBe(0);
      expect(hitTestDecal(decals, 400, 400)).toBe(-1);
    });

    it('honours padding for finger-sized targets', () => {
      const decals = [makeDecal(100, 100, 40)];
      expect(hitTestDecal(decals, 130, 100)).toBe(-1);
      expect(hitTestDecal(decals, 130, 100, 10)).toBe(0);
    });
  });

  describe('clampDecalCenter', () => {
    it('keeps the whole decal square inside the canvas', () => {
      expect(clampDecalCenter(-50, 100, 1024)).toBe(50);
      expect(clampDecalCenter(1200, 100, 1024)).toBe(974);
      expect(clampDecalCenter(512, 100, 1024)).toBe(512);
    });
  });

  describe('checkIsEmpty', () => {
    const canvas = { width: 2, height: 2 } as HTMLCanvasElement;
    const ctxWith = (data: Uint8ClampedArray) =>
      ({ getImageData: () => ({ data }) }) as unknown as CanvasRenderingContext2D;

    it('detects a single small mark (the old 17-pixel stride missed these)', () => {
      const data = new Uint8ClampedArray(2 * 2 * 4);
      data[4 + 3] = 255; // second pixel only
      expect(checkIsEmpty(ctxWith(data), canvas)).toBe(false);
    });

    it('reports a fully transparent canvas as empty', () => {
      expect(checkIsEmpty(ctxWith(new Uint8ClampedArray(2 * 2 * 4)), canvas)).toBe(true);
    });
  });
});
