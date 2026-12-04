// Seeded randomness, so every roll can be reproduced from the number filed with it.
export function rng(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return {
    seed,
    next,
    int: n => Math.floor(next() * n),
    pick: arr => arr[Math.floor(next() * arr.length)],
    sample(arr, k) { const a = [...arr], out = []; while (out.length < k && a.length) out.push(a.splice(Math.floor(next() * a.length), 1)[0]); return out; }
  };
}
export const newSeed = () => (Math.random() * 2 ** 32) >>> 0;
