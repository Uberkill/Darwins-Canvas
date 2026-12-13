let _randomFn = Math.random;

/** 
 * Replaces the PRNG for deterministic testing.
 * Do not call in production.
 */
export function setRandomFn(fn: () => number) {
  _randomFn = fn;
}

/**
 * Mulberry32 - small, fast, seedable 32-bit PRNG.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Starts a deterministic session (expeditions, daily runs). Every engine
 * `random()` call after this is reproducible from the seed until
 * `resetRandom()` restores normal sandbox randomness.
 */
export function seedSession(seed: number): void {
  _randomFn = mulberry32(seed);
}

/** Restores non-deterministic randomness for normal sandbox play. */
export function resetRandom(): void {
  _randomFn = Math.random;
}

/**
 * The current generator. Used to restore exactly this closure after a
 * temporary seed - a seeded run keeps its own sequence.
 */
export function currentRandomFn(): () => number {
  return _randomFn;
}

/** Stable 32-bit seed from an arbitrary string (e.g. a date key). */
export function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Game engine specific random function.
 * Use this instead of Math.random() for physics determinism.
 */
export function random(): number {
  return _randomFn();
}
