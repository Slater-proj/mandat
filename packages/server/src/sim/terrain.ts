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

/** The six great landscapes a world can be born with. */
export const LANDSCAPES = ['valley', 'lakes', 'coast', 'range', 'terraces', 'downs'] as const;
export type Landscape = (typeof LANDSCAPES)[number];
const FLAT = 6;

/** Raw relief of one kind of landscape. Coordinates are bent by noise first, which breaks every straight line. */
function relief(rng: Rng, kind: Landscape): Float32Array {
  const f = new Float32Array(CELLS),
    o = [3, 6, 12, 26].map((s) => noise(rng, s)),
    bend = [noise(rng, 4), noise(rng, 4)],
    ridge = noise(rng, 5),
    pond = noise(rng, 6),
    // Direction of the sea, or of the mountains.
    way = rng.range(0, Math.PI * 2),
    dx = Math.cos(way),
    dy = Math.sin(way),
    side = rng.range(0.3, 0.42);
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const u0 = x / MAP,
        v0 = y / MAP,
        u = clamp(u0 + (bend[0](u0, v0) - 0.5) * 0.22, 0, 1),
        v = clamp(v0 + (bend[1](u0, v0) - 0.5) * 0.22, 0, 1),
        base = o[0](u, v) * 0.5 + o[1](u, v) * 0.28 + o[2](u, v) * 0.15 + o[3](u0, v0) * 0.07,
        // Position across the map along `way`, from -0.7 to 0.7.
        t = (u - 0.5) * dx + (v - 0.5) * dy;
      let h = 1.2 + base * 11.5;
      if (kind === 'lakes') {
        const p = pond(u, v);
        h = 3.6 + base * 6.5 - Math.max(0, p - 0.6) * 24;
      } else if (kind === 'coast') h = h * 0.75 + 2.2 - Math.max(0, t - side + 0.05) * 46;
      else if (kind === 'range') {
        // Sharp crests where the noise crosses its middle, only on one side.
        const crest = 1 - Math.abs(ridge(u, v) * 2 - 1);
        h = 3.2 + base * 4.6 + crest ** 3 * 9.5 * clamp(t * 2.4 + 0.45, 0, 1);
      } else if (kind === 'terraces') {
        const q = 2 + base * 11,
          step = 2.6,
          k = Math.floor(q / step),
          e = q / step - k;
        // Wide benches joined by short, steep slopes.
        h = (k + clamp((e - 0.72) / 0.28, 0, 1)) * step + 0.5;
      } else if (kind === 'downs') h = 4.4 + base * 4.4;
      f[idx(x, y)] = h;
    }
  return f;
}
/** Rain at work: thousands of drops run downhill, dig where they are fast and drop their load where they slow down. */
function erode(rng: Rng, f: Float32Array, drops: number) {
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
/** Digs a river from one point to another along the easiest way down, wider as it goes. */
function river(rng: Rng, f: Float32Array, from: number, to: number, width: number, keep: (i: number) => number) {
  const rough = noise(rng, 14),
    cost = new Float32Array(CELLS).fill(1e9),
    back = new Int32Array(CELLS).fill(-1),
    // Buckets of nearly equal cost: enough order for water, and much faster than a sorted queue.
    buckets: number[][] = [[from]];
  cost[from] = 0;
  for (let b = 0; b < buckets.length && back[to] < 0; b++) {
    for (const i of buckets[b] ?? []) {
      if (cost[i] < b) continue; // a better way was found since
      const x = i % MAP,
        y = (i / MAP) | 0;
      for (const j of neighbors4(x, y)) {
        const c =
          cost[i] + 1 + Math.max(0, f[j] - 3) * 1.6 + rough((j % MAP) / MAP, ((j / MAP) | 0) / MAP) * 9 + keep(j);
        if (c >= cost[j]) continue;
        cost[j] = c;
        back[j] = i;
        const k = Math.floor(c);
        (buckets[k] ??= []).push(j);
      }
    }
  }
  const path: number[] = [];
  for (let i = to; i >= 0 && path.length < CELLS; i = back[i]) path.push(i);
  path.reverse();
  // One point in seven, moved aside a little, joined by smooth curves: the river meanders instead of climbing stairs.
  const knots = path.filter((_, n) => n % 7 === 0 || n === path.length - 1).map((i) => [i % MAP, (i / MAP) | 0]);
  for (let pass = 0; pass < 2; pass++)
    for (let n = 1; n < knots.length - 1; n++)
      for (const c of [0, 1]) knots[n][c] = (knots[n - 1][c] + knots[n][c] * 2 + knots[n + 1][c]) / 4;
  const swing = knots.map((_, n) => (n && n < knots.length - 1 ? rng.range(-2.4, 2.4) : 0)),
    line = knots.map(([x, y], n) => {
      const [a, b] = knots[Math.max(0, n - 1)],
        [e, g] = knots[Math.min(knots.length - 1, n + 1)],
        l = Math.hypot(e - a, g - b) || 1;
      return [x - ((g - b) / l) * swing[n], y + ((e - a) / l) * swing[n]];
    }),
    at = (n: number) => line[clamp(n, 0, line.length - 1)];
  for (let n = 0; n < line.length - 1; n++)
    for (let q = 0; q < 14; q++) {
      const t = q / 14,
        // Catmull-Rom: passes through every knot without a corner.
        [px, py] = [0, 1].map((c) => {
          const [a, b, d, e] = [at(n - 1)[c], at(n)[c], at(n + 1)[c], at(n + 2)[c]];
          return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
        }),
        w =
          width * (0.6 + (0.7 * n) / line.length) * (0.85 + 0.3 * rough(clamp(px / MAP, 0, 1), clamp(py / MAP, 0, 1))),
        R = Math.ceil(w + 5);
      for (let y = Math.floor(py) - R; y <= py + R; y++)
        for (let x = Math.floor(px) - R; x <= px + R; x++) {
          if (!inMap(x, y)) continue;
          const j = idx(x, y),
            d = Math.hypot(x - px, y - py),
            bed = d <= w ? WATER - 1.7 : WATER - 0.6 + (d - w) * 1.05;
          if (f[j] > bed) f[j] = bed;
        }
    }
}
/** A cell of the edge of the map, on a given side, away from the corners. */
const border = (rng: Rng, side: number) => {
  const k = rng.int(18, MAP - 19);
  return side === 0 ? idx(k, 0) : side === 1 ? idx(MAP - 1, k) : side === 2 ? idx(k, MAP - 1) : idx(0, k);
};

/** Random terrain: one of six landscapes, worn by rain, crossed by rivers, with woods and four flat city sites. */
export function generateTerrain(rng: Rng, kind: Landscape = rng.pick([...LANDSCAPES])) {
  const height = new Uint8Array(CELLS),
    tree = new Uint8Array(CELLS),
    forest = [noise(rng, 9), noise(rng, 30)],
    // Some worlds are wooded, others are open country.
    woods = rng.range(-0.06, 0.05),
    f = relief(rng, kind);
  erode(rng, f, 9000);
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
        for (let dx = -12; dx <= 12; dx += 4) s -= Math.abs(f[idx(x + dx, y + dy)] - FLAT);
      if (s > best) {
        best = s;
        bx = x;
        by = y;
      }
    }
    sites.push({ x: bx, y: by });
  }
  const town = (i: number) => {
    let d = 99;
    for (const s of sites) d = Math.min(d, Math.hypot((i % MAP) - s.x, ((i / MAP) | 0) - s.y));
    return d;
  };
  // Rivers keep out of the first streets but pass near towns: every city needs water within reach.
  const away = (i: number) => {
      const d = town(i);
      return d < 17 ? 60 : d < 26 ? 0 : 5;
    },
    first = rng.int(0, 3);
  river(rng, f, border(rng, first), border(rng, (first + 2) % 4), 1.5, away);
  if (kind !== 'coast' || rng.chance(0.5))
    river(rng, f, border(rng, (first + 1) % 4), border(rng, (first + 3) % 4), 1.1, away);
  // A town still far from any water gets a pond of its own.
  for (const s of sites) {
    let d = 99;
    for (let i = 0; i < CELLS; i++)
      if (f[i] < WATER - 0.5) d = Math.min(d, Math.hypot((i % MAP) - s.x, ((i / MAP) | 0) - s.y));
    if (d < 34) continue;
    const a = rng.range(0, Math.PI * 2),
      X = clamp(s.x + Math.cos(a) * 25, 8, MAP - 9),
      Y = clamp(s.y + Math.sin(a) * 25, 8, MAP - 9),
      R = rng.range(3.5, 6);
    for (let y = Math.floor(Y - R - 6); y <= Y + R + 6; y++)
      for (let x = Math.floor(X - R - 6); x <= X + R + 6; x++) {
        if (!inMap(x, y)) continue;
        const i = idx(x, y),
          e = Math.hypot(x - X, (y - Y) * 1.25) + forest[1](x / MAP, y / MAP) * 2.5 - R,
          bed = e < 0 ? WATER - 1.6 : WATER - 0.6 + e * 1.05;
        if (f[i] > bed) f[i] = bed;
      }
  }
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const i = idx(x, y),
        u = x / MAP,
        v = y / MAP,
        d = town(i);
      let h = f[i];
      if (d < 24) h = lerp(clamp(f[i], 4.4, 6.4), h, clamp((d - 13) / 11, 0, 1));
      height[i] = clamp(Math.round(h), 0, HILLS);
      if (height[i] >= WATER) {
        const t = forest[0](u, v) * 0.7 + forest[1](u, v) * 0.3 + woods;
        const p = d < 9 ? 0.02 : t > 0.56 ? 0.75 : t > 0.48 ? 0.28 : 0.035;
        if (rng.chance(p)) tree[i] = rng.int(1, 3);
      }
    }
  rng.shuffle(sites);
  return { height, tree, sites, flora: seedFlora(height), kind };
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
