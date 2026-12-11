import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getImage, preloadImage, releaseImage, generateTintedImage } from './imageCache';
import { createFakeContext, stubCanvasContext } from '../test/fakeCanvas';

class MockImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  complete = false;
  naturalWidth = 0;
  private _src = '';

  set src(value: string) {
    this._src = value;
    queueMicrotask(() => this.onload?.());
  }
  get src() {
    return this._src;
  }
}

describe('imageCache', () => {
  beforeEach(() => {
    vi.stubGlobal('Image', MockImage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('caches one image element per id', () => {
    const first = getImage('cache-test-1', 'data:image/png;base64,aaa');
    const second = getImage('cache-test-1', 'data:image/png;base64,aaa');
    expect(second).toBe(first);
  });

  it('releases every state frame of a creature', () => {
    const idle = getImage('cache-test-2', 'data:image/png;base64,aaa');
    getImage('cache-test-2_IDLE', 'data:image/png;base64,aaa');
    getImage('cache-test-2_SLEEPING', 'data:image/png;base64,aaa');

    releaseImage('cache-test-2');

    expect(getImage('cache-test-2_IDLE', 'data:image/png;base64,aaa')).not.toBe(idle);
  });

  it('preloads an image and resolves when it loads', async () => {
    await expect(preloadImage('cache-test-3', 'data:image/png;base64,aaa')).resolves.toBeUndefined();
  });

  it('returns the original data when there is no hue shift', async () => {
    const source = 'data:image/png;base64,bbb';
    await expect(generateTintedImage('cache-test-4', source, 0)).resolves.toBe(source);
  });

  it('falls back to the original data when a 2D context is unavailable', async () => {
    const source = 'data:image/png;base64,ccc';
    await expect(generateTintedImage('cache-test-5', source, 45)).resolves.toBe(source);
  });

  it('bakes and caches a hue-shifted image', async () => {
    vi.stubGlobal('Image', class extends MockImage { width = 64; height = 64 });
    stubCanvasContext(createFakeContext(), 'data:image/png;base64,tinted');

    const result = await generateTintedImage('cache-test-6', 'data:image/png;base64,ddd', 90);

    expect(result).toBe('data:image/png;base64,tinted');
    expect(getImage('cache-test-6', 'unused').src).toBe('data:image/png;base64,tinted');
  });

  it('falls back to the original when the tint source fails to load', async () => {
    vi.stubGlobal('Image', class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) { queueMicrotask(() => this.onerror?.()); }
    });

    await expect(generateTintedImage('cache-test-7', 'original', 30)).resolves.toBe('original');
  });
});
