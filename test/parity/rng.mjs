export default function rng(s) {
  let a = s;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 5; i++) {
    next();
  }
  const chance = p => next() < p;
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = x => x[Math.floor(next() * x.length)];
  const some = (x, n) => Array.from({ length: n }, () => pick(x));
  const num = (lo, hi) => {
    const v = lo + next() * (hi - lo);
    return chance(0.6) ? Math.round(v) : Number(v.toFixed(int(1, 3)));
  };
  return { chance, int, pick, some, num };
}
