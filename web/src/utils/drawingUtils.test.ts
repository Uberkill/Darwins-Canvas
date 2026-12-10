import { describe, it, expect } from 'vitest';
import { hexToRgb, floodFill, mirrorXPositions, hitTestDecal, clampDecalCenter, checkIsEmpty } from './drawingUtils';
import type { Decal } from '../types';

function makeDecal(x: number, y: number, scale = 100): Decal {
  return { type: 'EYE', style: 'CARNIVORE_EYE', x, y, scale, rotation: 0 };
}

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
