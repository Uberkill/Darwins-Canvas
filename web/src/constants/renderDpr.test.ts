import { describe, it, expect, afterEach } from 'vitest';
import { getRenderDpr, MAX_RENDER_DPR } from './index';

describe('getRenderDpr', () => {
  const original = window.devicePixelRatio;

  afterEach(() => {
    Object.defineProperty(window, 'devicePixelRatio', { value: original, configurable: true });
  });

  it('caps high-density screens', () => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    expect(getRenderDpr()).toBe(MAX_RENDER_DPR);
    expect(getRenderDpr()).toBeLessThan(3);
  });

  it('keeps lower densities untouched', () => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 1.5, configurable: true });
    expect(getRenderDpr()).toBe(1.5);
  });
});
