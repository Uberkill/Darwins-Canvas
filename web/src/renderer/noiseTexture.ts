/**
 * Deterministic grain for the baked terrain texture.
 *
 * The bake used Math.random(), so the same world looked subtly different on
 * every reload and pixel-snapshot tests could never match. This is a stateless
 * integer hash: the same index gives the same value on every run and device.
 */
export function createNoiseTexture(size = 64): Uint8ClampedArray {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let i = 0, pixel = 0; i < data.length; i += 4, pixel++) {
    // xorshift-multiply avalanche over the pixel index.
    let h = (pixel + 0x9e3779b9) >>> 0
    h = Math.imul(h ^ (h >>> 16), 0x21f0aaad) >>> 0
    h = Math.imul(h ^ (h >>> 15), 0x735a2d97) >>> 0
    h ^= h >>> 15
    const value = h & 0xff
    data[i] = value
    data[i + 1] = value
    data[i + 2] = value
    data[i + 3] = 15 // Extremely subtle 6% opacity
  }
  return data
}
