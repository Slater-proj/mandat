import {
  BEECH,
  BIRCH,
  CELLS,
  CHERRY,
  HILLS,
  idx,
  inMap,
  MAP,
  OAK,
  PINE,
  POPLAR,
  SPRUCE,
  THORN,
  WATER,
  WILLOW,
} from '@mandat/shared';
import { clamp, lerp, type Rng } from './rng.ts';

function noise(rng: Rng, size: number) {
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

/** Random terrain: hills, lakes, winding river, forests, and four flat city sites. */
export function generateTerrain(rng: Rng) {
  const height = new Uint8Array(CELLS),
    tree = new Uint8Array(CELLS),
    f = new Float32Array(CELLS);
  const o = [3, 6, 12, 26].map((s) => noise(rng, s)),
    forest = [noise(rng, 9), noise(rng, 30)],
    riv = noise(rng, 4),
    riv2 = noise(rng, 11);
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const u = x / MAP,
        v = y / MAP;
      f[idx(x, y)] = 1.2 + (o[0](u, v) * 0.5 + o[1](u, v) * 0.28 + o[2](u, v) * 0.15 + o[3](u, v) * 0.07) * 11.5;
    }
  // One site per quadrant: the flattest and closest to plain altitude.
  const sites: { x: number; y: number }[] = [];
  for (const [qx, qy] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]) {
    let best = -1e9,
      bx = 0,
      by = 0;
    for (let k = 0; k < 90; k++) {
      const x = rng.int(28, 52) + qx * 80,
        y = rng.int(28, 52) + qy * 80;
      let s = 0;
      for (let dy = -12; dy <= 12; dy += 4)
        for (let dx = -12; dx <= 12; dx += 4) s -= Math.abs(f[idx(x + dx, y + dy)] - 6);
      if (s > best) {
        best = s;
        bx = x;
        by = y;
      }
    }
    sites.push({ x: bx, y: by });
  }
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const i = idx(x, y),
        u = x / MAP,
        v = y / MAP;
      const r = Math.abs(riv(u, v) * 0.8 + riv2(u, v) * 0.2 - 0.5);
      let h = f[i];
      if (r < 0.055) h = Math.min(h, lerp(0.8, h, clamp((r - 0.014) / 0.041, 0, 1)));
      let d = 99;
      for (const s of sites) d = Math.min(d, Math.hypot(x - s.x, y - s.y));
      if (d < 24) h = lerp(clamp(f[i], 4.4, 6.4), h, clamp((d - 13) / 11, 0, 1));
      height[i] = clamp(Math.round(h), 0, HILLS);
      if (height[i] >= WATER) {
        const t = forest[0](u, v) * 0.7 + forest[1](u, v) * 0.3;
        const p = d < 9 ? 0.02 : t > 0.56 ? 0.75 : t > 0.48 ? 0.28 : 0.035;
        if (rng.chance(p)) tree[i] = rng.int(1, 3);
      }
    }
  rng.shuffle(sites);
  return { height, tree, sites, flora: seedFlora(height) };
}
/** Repeatable pseudo-random value in [0, 1) for a cell: no generator state involved. */
export const hash01 = (n: number) => (Math.imul(n ^ (n >>> 13), 1274126177) >>> 0) / 4294967296;
/**
 * Natural species of each cell, by altitude and closeness to water, in patches: willows on the banks, oak and beech on
 * the plains, birch and pine on the hills, spruce on the heights. It only depends on the terrain.
 */
export function speciesAt(height: Uint8Array, x: number, y: number): number {
  const h = height[idx(x, y)];
  let bank = false;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) if (inMap(x + dx, y + dy) && height[idx(x + dx, y + dy)] < WATER) bank = true;
  // Smooth waves draw patches of dominant species, the cell hash mixes in a few strangers.
  const patch = Math.sin(x * 0.19 + Math.sin(y * 0.11) * 2) + Math.cos(y * 0.23 + Math.sin(x * 0.13) * 2),
    odd = hash01(idx(x, y) * 7 + 3);
  if (odd < 0.05) return CHERRY;
  if (odd < 0.1) return THORN;
  if (bank) return odd < 0.7 ? WILLOW : POPLAR;
  if (h >= 10) return odd < 0.8 ? SPRUCE : PINE;
  if (h >= 8) return patch > 0.2 ? PINE : odd < 0.6 ? BIRCH : SPRUCE;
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
