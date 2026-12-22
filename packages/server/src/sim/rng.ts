/** Deterministic generator (mulberry32): same seed + same commands = same history. */
export class Rng {
  constructor(public state: number) {
    this.state >>>= 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a: number, b: number) {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  range(a: number, b: number) {
    return a + this.next() * (b - a);
  }
  chance(p: number) {
    return this.next() < p;
  }
  pick<T>(l: readonly T[]): T {
    return l[Math.floor(this.next() * l.length)];
  }
  /** Gaussian approximation, mean m, standard deviation s. */
  gauss(m: number, s: number) {
    return m + (this.next() + this.next() + this.next() + this.next() - 2) * s * 1.73;
  }
  shuffle<T>(l: T[]): T[] {
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  }
}
export const clamp = (v: number, a = 0, b = 100) => (v < a ? a : Math.min(v, b));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
