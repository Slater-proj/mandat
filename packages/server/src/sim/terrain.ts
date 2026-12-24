import {
  ALDER,
  APPLE,
  ASHTREE,
  BEECH,
  BIRCH,
  CELLS,
  CHERRY,
  CHESTNUT,
  CYPRESS,
  idx,
  inMap,
  LARCH,
  LINDEN,
  MAP,
  MAPLE,
  OAK,
  PINE,
  POPLAR,
  ROWAN,
  SPRUCE,
  THORN,
  TREELINE,
  WATER,
  WILLOW,
} from '@mandat/shared';
import { lerp, type Rng } from './rng.ts';

/** Smooth value noise over the unit square, `size` waves across. */
export function noise(rng: Rng, size: number) {
  const g = Array.from({ length: (size + 2) * (size + 2) }, () => rng.next());
  return (u: number, v: number) => {
    const x = u * size,
      y = v * size,
      xi = Math.floor(x),
      yi = Math.floor(y);
    const f = (t: number) => t * t * (3 - 2 * t),
      a = f(x - xi),
      b = f(y - yi),
      w = size + 2;
    return lerp(
      lerp(g[yi * w + xi], g[yi * w + xi + 1], a),
      lerp(g[(yi + 1) * w + xi], g[(yi + 1) * w + xi + 1], a),
      b,
    );
  };
}

/** Rain at work: thousands of drops run downhill, dig where they are fast and drop their load where they slow down. */
export function erode(rng: Rng, f: Float32Array, drops: number) {
  const at = (x: number, y: number) => f[(y | 0) * MAP + (x | 0)];
  for (let n = 0; n < drops; n++) {
    let x = rng.range(2, MAP - 3),
      y = rng.range(2, MAP - 3),
      vx = 0,
      vy = 0,
      load = 0;
    for (let k = 0; k < 40; k++) {
      const h = at(x, y),
        gx = at(x + 1, y) - at(x - 1, y),
        gy = at(x, y + 1) - at(x, y - 1);
      vx = vx * 0.55 - gx * 0.45;
      vy = vy * 0.55 - gy * 0.45;
      const l = Math.hypot(vx, vy);
      if (l < 0.02 || h < WATER - 1) {
        f[(y | 0) * MAP + (x | 0)] += load * 0.5;
        break;
      }
      const X = x + vx / l,
        Y = y + vy / l;
      if (X < 2 || Y < 2 || X > MAP - 3 || Y > MAP - 3) break;
      const fall = h - at(X, Y),
        can = Math.max(0, fall) * 0.5,
        cell = (y | 0) * MAP + (x | 0);
      if (load > can || fall < 0) {
        const put = fall < 0 ? Math.min(load, -fall) : (load - can) * 0.3;
        f[cell] += put;
        load -= put;
      } else {
        const dig = Math.min((can - load) * 0.25, fall * 0.4);
        f[cell] -= dig;
        load += dig;
      }
      x = X;
      y = Y;
    }
  }
}
/** Repeatable pseudo-random value in [0, 1) for a cell: no generator state involved. */
export const hash01 = (n: number) => (Math.imul(n ^ (n >>> 13), 1274126177) >>> 0) / 4294967296;
/**
 * Natural species of each cell, by altitude and closeness to water, in patches: willows and alders along rivers,
 * maritime pines and cypresses behind the beaches, oak and beech on the plains, birch, rowan and pine on the hills,
 * spruce up to the tree line. It only depends on the terrain.
 */
export function speciesAt(height: Uint8Array, x: number, y: number): number {
  const h = height[idx(x, y)];
  let near = 0,
    wide = 0;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      if (!inMap(x + dx, y + dy) || height[idx(x + dx, y + dy)] >= WATER) continue;
      wide++;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 3) near++;
    }
  // Smooth waves draw patches of dominant species, the cell hash mixes in a few strangers.
  const patch = Math.sin(x * 0.19 + Math.sin(y * 0.11) * 2) + Math.cos(y * 0.23 + Math.sin(x * 0.13) * 2),
    odd = hash01(idx(x, y) * 7 + 3);
  // Salt, sand and wind: only pines and thorns hold on beside open water.
  if (wide > 15) return odd < 0.6 ? PINE : odd < 0.78 ? CYPRESS : THORN;
  if (h >= TREELINE - 2) return odd < 0.4 ? LARCH : odd < 0.8 ? SPRUCE : PINE;
  // Trees in blossom are a surprise, on the edge of a wood: a forest is not an orchard.
  if (odd < 0.012) return h < 8 && patch > 0 ? APPLE : CHERRY;
  if (odd < 0.035) return THORN;
  if (near && h < 9) return odd < 0.45 ? WILLOW : odd < 0.8 ? ALDER : POPLAR;
  if (h >= 12) return patch > 0.6 ? LARCH : odd < 0.85 ? SPRUCE : PINE;
  if (h >= 8 && odd > 0.93) return ROWAN;
  if (h >= 8) return patch > 0.5 ? PINE : patch > -0.4 ? BEECH : odd < 0.6 ? BIRCH : SPRUCE;
  if (odd > 0.8) return odd > 0.95 ? LINDEN : odd > 0.9 ? MAPLE : odd > 0.85 ? CHESTNUT : ASHTREE;
  return patch > 0.7 ? BEECH : patch < -0.9 ? BIRCH : patch < -0.6 && odd > 0.6 ? POPLAR : OAK;
}
export function seedFlora(height: Uint8Array) {
  const flora = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) if (height[i] >= WATER) flora[i] = speciesAt(height, i % MAP, (i / MAP) | 0);
  return flora;
}
export function neighbors4(x: number, y: number): number[] {
  const r: number[] = [];
  if (x > 0) r.push(idx(x - 1, y));
  if (x < MAP - 1) r.push(idx(x + 1, y));
  if (y > 0) r.push(idx(x, y - 1));
  if (y < MAP - 1) r.push(idx(x, y + 1));
  return r;
}
export { inMap };
/** Cells the water reaches when it rises by `level` steps, from the rivers outward. Ramparts hold it back. */
export function reached(height: Uint8Array, wall: Uint8Array, level: number): Set<number> {
  const wet = new Set<number>();
  if (level <= 0) return wet;
  let front: number[] = [];
  for (let i = 0; i < CELLS; i++) if (height[i] < WATER) front.push(i);
  while (front.length) {
    const next: number[] = [];
    for (const i of front)
      for (const j of neighbors4(i % MAP, (i / MAP) | 0)) {
        if (wet.has(j) || height[j] < WATER || height[j] >= WATER + level || wall[j]) continue;
        wet.add(j);
        next.push(j);
      }
    front = next;
  }
  return wet;
}
