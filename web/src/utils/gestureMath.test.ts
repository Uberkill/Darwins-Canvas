import { describe, it, expect } from 'vitest';
import { distance, midpoint, pinchScale, clampZoom } from './gestureMath';

describe('gestureMath', () => {
  it('measures distance and midpoint between two touches', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(midpoint({ x: 0, y: 0 }, { x: 10, y: 20 })).toEqual({ x: 5, y: 10 });
  });

  it('computes the pinch ratio', () => {
    expect(pinchScale(100, 150)).toBe(1.5);
    expect(pinchScale(100, 50)).toBe(0.5);
  });

  it('returns 1 for degenerate pinch input', () => {
    expect(pinchScale(0, 100)).toBe(1);
    expect(pinchScale(100, 0)).toBe(1);
    expect(pinchScale(NaN, 100)).toBe(1);
    expect(pinchScale(100, Infinity)).toBe(1);
  });

  it('clamps zoom to cover the viewport and respect the maximum', () => {
    const viewport = { width: 1000, height: 500 };
    const world = { width: 1000, height: 1000 };
    const tilt = 0.5;

    // Fully zoomed out: the tilted world (500px tall) fills the viewport.
    expect(clampZoom(0.1, viewport, world, tilt)).toBe(1);
    // Zoomed in beyond the cap.
    expect(clampZoom(99, viewport, world, tilt)).toBe(4);
    // Within range.
    expect(clampZoom(2, viewport, world, tilt)).toBe(2);
  });

  it('falls back to 1 for non-finite zoom', () => {
    expect(clampZoom(NaN, { width: 10, height: 10 }, { width: 10, height: 10 }, 0.5)).toBe(1);
  });
});
