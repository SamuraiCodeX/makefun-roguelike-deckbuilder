// Star Cartographer — shared constants and the seeded random helper.
// One job: the numbers every other module agrees on, and one deterministic
// random source so staged screenshots and tests replay exactly.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

export const PLAYER_MAX_HP = 60;
export const ENERGY_PER_TURN = 3;
export const HAND_SIZE = 5;
export const MAP_ROWS = 8;
export const BOSS_ROW = MAP_ROWS - 1;

/** Mulberry32: a small deterministic PRNG. `seed` is any integer. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one element of `items` using `rand`. */
export function pick(rand, items) {
  return items[Math.floor(rand() * items.length)];
}

/** Fisher-Yates shuffle of a copy of `items`, using `rand`. */
export function shuffled(rand, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Clamp `v` into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
