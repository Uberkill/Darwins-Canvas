import { vi } from 'vitest'

/**
 * fakeCanvas.ts - test harness for canvas-bound modules.
 *
 * jsdom ships no 2D implementation, so renderer tests stub the context and the
 * image loader instead of skipping the code entirely.
 */

export function createFakeContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop: vi.fn() }
  return {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    filter: 'none',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    transform: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    putImageData: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    createLinearGradient: vi.fn(() => gradient),
    createRadialGradient: vi.fn(() => gradient),
    createPattern: vi.fn(() => ({})),
    createImageData: vi.fn((w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })),
    measureText: vi.fn(() => ({ width: 10 })),
    fillText: vi.fn(),
  } as unknown as CanvasRenderingContext2D
}

/** Makes every canvas return `ctx` from getContext and `png` from toDataURL. */
export function stubCanvasContext(
  ctx: CanvasRenderingContext2D = createFakeContext(),
  png = 'data:image/png;base64,baked',
): CanvasRenderingContext2D {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(png)
  return ctx
}

/**
 * Stubs Image: assigning `src` schedules `onload` (jsdom never loads images).
 * The stubbed image reports the given natural size.
 */
export function stubImageLoader(width = 128, height = 128): void {
  class FakeImage {
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    crossOrigin = ''
    width = width
    height = height
    set src(_value: string) {
      queueMicrotask(() => this.onload?.())
    }
  }
  vi.stubGlobal('Image', FakeImage)
}
