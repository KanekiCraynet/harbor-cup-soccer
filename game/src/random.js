// Harbor Cup Soccer — a small seeded random helper so a fixed seed
// always replays the same match (screenshots, replays, debugging).
export function makeRandom(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x9e3779b9;
  return {
    // Uniform float in [0, 1).
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Uniform float in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // Uniform integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    // Pick one element of an array.
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}
