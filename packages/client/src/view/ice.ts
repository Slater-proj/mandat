/**
 * Ice on the water, seen from the boats: a hull leaves an open channel behind it, full of brash, and the frost closes it
 * again hour after hour. How thick the ice is comes from the server; where it is broken is only drawn.
 */
import { MAP } from '@mandat/shared';
import { uni } from './look.ts';

/** Points of the map of channels along the side of a cell. */
export const FINE = 6;
const SIDE = MAP * FINE;
/** Seconds of the walk of time (see View.lived) before a channel has frozen over, in a hard winter. */
const HEALS = 70;
/** Broken water, 0 to 255, by point: the ones that are not yet closed are kept apart, a map would take too long to read. */
export class Channels {
  readonly data = uni.floes.value.image.data as Uint8Array;
  private open = new Set<number>();
  private due = 0;
  /** A hull passes here: `half` its width, `long` its length, `a` its way. */
  cut(x: number, z: number, a: number, half: number, long: number) {
    const s = Math.sin(a),
      c = Math.cos(a),
      r = Math.ceil((long + half) * FINE);
    let news = false;
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const X = Math.floor(x * FINE) + i,
          Z = Math.floor(z * FINE) + j;
        if (X < 0 || Z < 0 || X >= SIDE || Z >= SIDE) continue;
        const dx = (X + 0.5) / FINE - x,
          dz = (Z + 0.5) / FINE - z,
          ahead = dx * s + dz * c,
          aside = Math.abs(dx * c - dz * s);
        if (Math.abs(ahead) > long || aside > half * 2) continue;
        // Open under the hull, cracked on both sides of it.
        const v = Math.round(255 * Math.min(1, (half * 2 - aside) / half)),
          k = Z * SIDE + X;
        if (v <= this.data[k]) continue;
        this.data[k] = v;
        this.open.add(k);
        news = true;
      }
    if (news) uni.floes.value.needsUpdate = true;
  }
  /** Lets the frost work: `dt` seconds more, under ice this thick. Warm water has no channel to remember. */
  freeze(dt: number, ice: number) {
    if (!this.open.size) return;
    this.due += (dt * 255 * (0.35 + ice)) / HEALS;
    if (this.due < 4 && ice > 0) return;
    const by = ice > 0 ? Math.floor(this.due) : 255;
    this.due -= Math.min(this.due, by);
    for (const k of this.open) {
      this.data[k] = Math.max(0, this.data[k] - by);
      if (!this.data[k]) this.open.delete(k);
    }
    uni.floes.value.needsUpdate = true;
  }
  /** Is the ice broken at this point? */
  broken(x: number, z: number) {
    return this.data[Math.floor(z * FINE) * SIDE + Math.floor(x * FINE)] > 90;
  }
}
/** Plates of ice pushed aside by a bow: place along the hull, distance from it, tilt. `u` runs from 0 to 1 as they pass. */
export function plate(i: number, run: number, half: number, long: number) {
  const u = (run * 0.8 + i * 0.137) % 1,
    side = i % 2 ? 1 : -1,
    jolt = Math.sin(i * 12.9) * 0.5 + 0.5;
  return {
    ahead: long * (1.04 - u * 1.9),
    aside: side * (half * (0.35 + Math.min(1, u * 5) * 0.8) + jolt * 0.05 + u * 0.03),
    // It rears up against the stem, falls back, then rocks in the wash.
    tilt: side * (Math.max(0, 1 - u * 4) * 0.9 + Math.sin(u * 14 + i) * 0.1 * (1 - u)),
    size: 0.6 + jolt * 0.8,
  };
}
