import { vi } from 'vitest'

/**
 * Drives requestAnimationFrame manually in tests: `next()` returns the pending
 * callback so the test can run exactly one frame inside act().
 */
export function stubRaf() {
  const frames: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => {
    frames.push(cb)
    return frames.length
  }))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  return {
    frames,
    next: () => frames.shift(),
  }
}
