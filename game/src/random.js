// Seeded random number generator (mulberry32). Every deterministic scene
// in the game — clouds, ground speckles, demo layouts, shot setups — draws
// from an instance seeded with a fixed number, so the same seed always
// rebuilds the same yard. Interactive play uses a separate instance seeded
// from the clock so each session feels fresh.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [min, max] inclusive, from a seeded rng.
export function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Float in [min, max) from a seeded rng.
export function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one element of an array, deterministically for a given rng stream.
export function rngPick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Fisher-Yates shuffle of a copy, driven by a seeded rng.
export function rngShuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A tiny deterministic hash of a string, used to turn a shot name into a
// seed so each named scene is stable across runs and machines.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
