// Ashfall Duel — small seeded random source.
// Mulberry32: deterministic, so a screenshot seed replays the same embers,
// the same torch flicker and the same autopilot decisions every time.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function chance(rng, p) {
  return rng() < p;
}

// A cheap deterministic wobble for idle animation and torch flames:
// same (t, phase) always gives the same value, no RNG state consumed.
export function wobble(t, phase) {
  return Math.sin(t * 2.1 + phase) * 0.5 + Math.sin(t * 3.7 + phase * 2.3) * 0.3 + Math.sin(t * 5.3 + phase * 4.1) * 0.2;
}
