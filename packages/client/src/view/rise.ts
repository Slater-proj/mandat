/**
 * Building sites that go up. What stands on a site is the very building that will open there, cut at the height the works
 * have reached: its walls rise floor by floor under a bare slab, and its roof comes last.
 */
import { type BuildingDTO, isGreen, isMarvel, sharesOf } from '@mandat/shared';
import type * as T from 'three';
import { Raw } from './build.ts';
import { opening } from './estates.ts';
import { Kit, model, TREE } from './models.ts';

/** Arrays of a drawing, one entry per corner. See Raw in build.ts. */
export interface Mesh {
  p: number[];
  n: number[];
  c: number[];
  g: number[];
  w: number[];
}
/** Steps of a site: foundations, each floor, then the finishing under scaffolding. */
export const steps = (b: { f: number; lv: number; type?: string }) =>
  // A marvel is watched for days: it grows by small steps.
  b.type && isMarvel(b.type) ? 16 : 2 + Math.max(2, Math.min(9, b.f || b.lv + 1));
/** Step reached at a tick, from 0. Renovations are short works: they start on a building that already stands. */
export function step(b: BuildingDTO, tick: number) {
  const all = steps(b);
  if (b.site) {
    const { k, phase } = b.site,
      u = progress(b, tick);
    // Works on a building that stands: it is only wrapped in scaffolding.
    if (k !== 'new' && k !== 'raise') return all - 1;
    const walls = sharesOf(k),
      // Digging and foundations first, then the floors as the frame goes up, the finishing once the roof is on.
      from = walls[0] + walls[1],
      up = walls[2] + walls[3],
      // The new storeys start on top of the old ones.
      low = k === 'raise' ? Math.min(all - 3, b.lv > 2 ? 4 : 2) : 0;
    if (phase > 3 || u >= from + up) return all - 1;
    return Math.min(all - 2, low + Math.floor((Math.max(0, u - from) / up) * (all - 1 - low)));
  }
  if (!b.till) return 0;
  const left = (b.till - tick) / Math.max(1, b.long),
    // A marvel carried off comes down the same way it went up.
    done = b.down ? left : 1 - left;
  return Math.max(0, Math.min(steps(b) - 1, Math.floor(done * steps(b))));
}
/** Anything with a site around it, open or closed. */
export const inWorks = (b: BuildingDTO) => b.st === 1 || !!b.site;
/** Share of the works done at a tick: the server gives the pace, and tells when it changes. */
export function progress(b: BuildingDTO, tick: number): number {
  const s = b.site;
  if (!s) return b.till ? Math.max(0, Math.min(1, 1 - (b.till - tick) / Math.max(1, b.long))) : 1;
  // Never further than one hour ahead of what is known.
  return Math.max(0, Math.min(1, s.p + s.rate * Math.max(0, Math.min(30, tick - s.at))));
}
/** Somebody is at work there right now. */
export const busy = (b: BuildingDTO) => (b.site ? b.site.rate > 0 : b.st === 1);
/** Is there a crane above these works? Houses are built by hand, and a front is painted from its scaffolding. */
export const craned = (b: BuildingDTO) =>
  inWorks(b) &&
  !((b.n === 1 && b.lv < 2) || b.site?.k === 'mend' || b.site?.k === 'gear' || isGreen(b.type) || b.type === 'quarry');
const SLAB = [0.44, 0.42, 0.38];
/**
 * Cuts what was drawn from corner `from` on at height `H`. Whatever was above and faced the sky comes down as the slab of
 * the last floor.
 */
export function cut(k: Mesh, from: number, H: number) {
  const [p, n, c, g, w] = [k.p, k.n, k.c, k.g, k.w].map((l, i) => l.splice(from * (i === 3 ? 1 : 3)));
  /** One corner: position, normal, colour, glow, window. */
  const at = (i: number) => [
    ...p.slice(i * 3, i * 3 + 3),
    ...n.slice(i * 3, i * 3 + 3),
    ...c.slice(i * 3, i * 3 + 3),
    g[i],
    ...w.slice(i * 3, i * 3 + 3),
  ];
  const push = (v: number[]) => {
    k.p.push(v[0], v[1], v[2]);
    k.n.push(v[3], v[4], v[5]);
    k.c.push(v[6], v[7], v[8]);
    k.g.push(v[9]);
    k.w.push(v[10], v[11], v[12]);
  };
  for (let i = 0; i < g.length; i += 3) {
    const t = [at(i), at(i + 1), at(i + 2)],
      low = Math.min(t[0][1], t[1][1], t[2][1]),
      high = Math.max(t[0][1], t[1][1], t[2][1]);
    if (high <= H) {
      t.forEach(push);
      continue;
    }
    if (low >= H) {
      if (t[0][4] > 0.3) for (const v of t) push([v[0], H, v[2], 0, 1, 0, SLAB[0], SLAB[1], SLAB[2], 0, 0, 0, 0]);
      continue;
    }
    // Across the cut: what is below stays, its windows in their place.
    const out: number[][] = [];
    for (let e = 0; e < 3; e++) {
      const [a, b] = [t[e], t[(e + 1) % 3]];
      if (a[1] <= H) out.push(a);
      if (a[1] <= H !== b[1] <= H) {
        const u = (H - a[1]) / (b[1] - a[1]);
        // The kind of window, and the material, are numbers of a list: they are never blended.
        out.push(a.map((q, j) => (j === 9 || j === 12 ? q : q + (b[j] - q) * u)));
      }
    }
    for (let e = 2; e < out.length; e++) for (const v of [out[0], out[e - 1], out[e]]) push(v);
  }
}
/** Colour of the earth of a site. */
const EARTH = [0.24, 0.17, 0.11];
/**
 * Nothing grows on a site before its last step: lawns and pitches are bare earth, trees and shrubs are not planted yet.
 * From corner `from` on. `ground`: height of the ground of the plot.
 */
export function bare(k: Mesh, from: number, ground = 0) {
  let to = from;
  for (let i = from; i < k.g.length; i += 3) {
    const g = k.g[i];
    if (Math.abs(k.w[i * 3 + 2] - TREE) < 0.001 || g === -10) continue;
    const [r, v, u] = k.c.slice(i * 3, i * 3 + 3),
      flat = k.n[i * 3 + 1] > 0.9,
      soil =
        g === -9 ||
        g === -7 ||
        // A pitch in its own green, then the lines painted on it.
        (g <= 0 &&
          flat &&
          (v - Math.max(r, u * 1.6) > 0.05 || (Math.min(r, v, u) > 0.9 && k.p[i * 3 + 1] - ground < 0.1)));
    for (let j = 0; j < 3; j++, to++) {
      k.g[to] = soil ? 0 : k.g[i + j];
      for (let q = 0; q < 3; q++) {
        const [a, b] = [to * 3 + q, (i + j) * 3 + q];
        k.p[a] = k.p[b];
        k.n[a] = k.n[b];
        k.c[a] = soil ? EARTH[q] : k.c[b];
        k.w[a] = k.w[b];
      }
    }
  }
  k.g.length = to;
  for (const l of [k.p, k.n, k.c, k.w]) l.length = to * 3;
}
/** Highest point drawn since corner `from`. */
export function top(k: Mesh, from: number) {
  let y = -99;
  for (let i = from * 3 + 1; i < k.p.length; i += 3) y = Math.max(y, k.p[i]);
  return y;
}
/**
 * A crane at work, in seconds: it lifts a load from the ground, swings it over the slab, sets it down, and comes back empty.
 * `hook`: height of the hook. `turn`: how far it has swung. `full`: something hangs from it.
 */
export function hoist(sec: number, slab: number, jib: number) {
  const t = (((sec % 24) + 24) % 24) / 24,
    ease = (a: number, b: number) => {
      const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
      return u * u * (3 - 2 * u);
    },
    high = Math.max(slab + 0.12, jib - 0.16),
    low = 0.1,
    set = Math.min(slab + 0.09, jib - 0.05),
    // Up from the ground, down on the slab, up again, back to the ground.
    hook =
      low +
      (high - low) * ease(0.04, 0.28) -
      (high - set) * ease(0.44, 0.54) +
      (high - set) * ease(0.6, 0.68) -
      (high - low) * ease(0.84, 1);
  return { hook, turn: 1.1 * (ease(0.26, 0.46) - ease(0.66, 0.86)), full: t < 0.57 };
}
/** Lengths of mast, each `piece` high, under a crane whose jib stands at `jib`, so that it clears the slab. */
export const mast = (slab: number, jib: number, piece: number) =>
  Math.max(0, Math.min(40, Math.ceil((slab + 0.6 - jib) / piece)));
/** A place where somebody can stand: from the middle of the plot, and height above its ground. */
export interface Spot {
  x: number;
  z: number;
  y: number;
}
/** Where one walks on a site: the slab the works have reached, and the open ground around. */
export interface Floor {
  h: number;
  step: number;
  high: Spot[];
  low: Spot[];
  /** What stands there already: each volume, and its height. */
  walls: Volume[];
}
interface Volume {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  h: number;
}
/** Height of a step nobody notices, and of a station platform. */
const LOW = 0.14;
/**
 * Reads a drawing, from corner `from` on, as those who work there do: what is under each point of the plot. `size`: side
 * of the plot, around (`cx`, `cz`); `ground`: height of its ground; `h`: height of the slab.
 */
export function footing(
  p: ArrayLike<number>,
  from: number,
  size: number,
  h: number,
  cx = 0,
  cz = 0,
  ground = 0,
): Floor {
  const m = Math.max(6, Math.round(size * 6)),
    step = size / m,
    top = new Float32Array(m * m).fill(0.02),
    // Middle of a column of points.
    at = (i: number) => (i + 0.5) * step - size / 2;
  for (let i = from * 3; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, dx, dy, dz] = Array.from({ length: 9 }, (_, j) => p[i + j]),
      area = (bz - az) * (dx - ax) - (bx - ax) * (dz - az);
    // Walls, and what looks down.
    if (area < 1e-7) continue;
    const span = (a: number, b: number, d: number, c: number) => [
      Math.max(0, Math.ceil((Math.min(a, b, d) - c + size / 2) / step - 0.5)),
      Math.min(m - 1, Math.floor((Math.max(a, b, d) - c + size / 2) / step - 0.5)),
    ];
    const [x0, x1] = span(ax, bx, dx, cx),
      [z0, z1] = span(az, bz, dz, cz);
    for (let v = z0; v <= z1; v++)
      for (let u = x0; u <= x1; u++) {
        const X = at(u) + cx - ax,
          Z = at(v) + cz - az,
          s = (Z * (dx - ax) - X * (dz - az)) / area,
          t = ((bz - az) * X - (bx - ax) * Z) / area;
        if (s < 0 || t < 0 || s + t > 1) continue;
        top[v * m + u] = Math.max(top[v * m + u], ay + s * (by - ay) + t * (dy - ay) - ground);
      }
  }
  const f: Floor = { h, step, high: [], low: [], walls: volumes(top, m, step, size) };
  // Not on the very edge, where the scaffolding stands.
  for (let v = 1; v < m - 1; v++)
    for (let u = 1; u < m - 1; u++) {
      const y = top[v * m + u];
      if (y < LOW) f.low.push({ x: at(u), z: at(v), y });
      else if (Math.abs(y - h) < 0.05) f.high.push({ x: at(u), z: at(v), y });
    }
  return f;
}
/** The volumes higher than a man, largest first: points that touch each other, and the box around them. */
function volumes(top: Float32Array, m: number, step: number, size: number): Volume[] {
  const seen = new Uint8Array(m * m),
    out: (Volume & { n: number })[] = [];
  for (let i = 0; i < m * m; i++) {
    if (seen[i] || top[i] < 0.24) continue;
    const l = [i];
    seen[i] = 1;
    const b = { x0: m, x1: 0, z0: m, z1: 0, h: 0, n: 0 };
    for (let k = 0; k < l.length; k++) {
      const u = l[k] % m,
        v = Math.floor(l[k] / m);
      b.x0 = Math.min(b.x0, u);
      b.x1 = Math.max(b.x1, u + 1);
      b.z0 = Math.min(b.z0, v);
      b.z1 = Math.max(b.z1, v + 1);
      b.h = Math.max(b.h, top[l[k]]);
      for (const [d, ok] of [
        [-1, u > 0],
        [1, u < m - 1],
        [-m, v > 0],
        [m, v < m - 1],
      ] as const)
        if (ok && !seen[l[k] + d] && top[l[k] + d] >= 0.24) {
          seen[l[k] + d] = 1;
          l.push(l[k] + d);
        }
    }
    const at = (c: number) => c * step - size / 2;
    // Posts and masts need no scaffolding.
    if (l.length > 5) out.push({ x0: at(b.x0), x1: at(b.x1), z0: at(b.z0), z1: at(b.z1), h: b.h, n: l.length });
  }
  return out.sort((a, b) => b.n - a.n).slice(0, 4);
}
/** The same floor under a building turned by `a`. */
export function turned(f: Floor, a: number): Floor {
  const [s, c] = [Math.sin(a), Math.cos(a)],
    go = (l: Spot[]) => l.map(({ x, z, y }) => ({ x: x * c + z * s, z: z * c - x * s, y }));
  return {
    ...f,
    high: go(f.high),
    low: go(f.low),
    walls: f.walls.map((b) => {
      const [p, q] = go([
        { x: b.x0, z: b.z0, y: 0 },
        { x: b.x1, z: b.z1, y: 0 },
      ]);
      return {
        x0: Math.min(p.x, q.x),
        x1: Math.max(p.x, q.x),
        z0: Math.min(p.z, q.z),
        z1: Math.max(p.z, q.z),
        h: b.h,
      };
    }),
  };
}
const [STEEL, PLANK] = ['#8b979d', '#d8b27a'];
/**
 * What surrounds the works on a plot `size` wide: scaffolding that follows the walls up to `h`, starter bars above the
 * slab, bricks and sand on the ground. `floor`: where that slab is, in the axes of the drawing. `lane`: way of the cars,
 * which passes under the planks: middle, width and far end.
 */
export function props(
  k: Raw,
  size: number,
  h: number,
  last: boolean,
  floor?: Floor,
  lane?: [number, number, number] | null,
) {
  const r = size / 2 - 0.035,
    // Around what stands, not around the garden. Without a drawing to read, around the whole plot.
    all = floor?.walls ?? [{ x0: -r, x1: r, z0: -r, z1: r, h }],
    post = (x: number, z: number, up: number) => {
      if (!lane || Math.abs(x - lane[0]) > lane[1] / 2 + 0.03 || z < lane[2])
        k.box(x, 0.01, z, 0.011, up, 0.011, STEEL);
    };
  for (const b of all) {
    const [x0, x1, z0, z1] = [b.x0, Math.min(r, b.x1 + 0.05), b.z0, Math.min(r, b.z1 + 0.05)],
      [w, d] = [x1 - x0, z1 - z0],
      [nx, nz] = [w, d].map((l) => Math.max(1, Math.round(l * 3))),
      up = Math.min(h, b.h) + (last ? 0.02 : 0.13);
    for (let i = 0; i <= nx; i++) post(x0 + (i * w) / nx, z1, up);
    for (let i = 0; i < nz; i++) post(x1, z0 + (i * d) / nz, up);
    for (let y = 0.22; y < up; y += 0.24) {
      k.box((x0 + x1) / 2, y, z1 - 0.022, w, 0.01, 0.05, PLANK);
      k.box(x1 - 0.022, y, (z0 + z1) / 2, 0.05, 0.01, d, PLANK);
      if (y + 0.08 > up) continue;
      k.box((x0 + x1) / 2, y + 0.07, z1, w, 0.007, 0.007, STEEL);
      k.box(x1, y + 0.07, (z0 + z1) / 2, 0.007, 0.007, d, STEEL);
    }
  }
  if (last) return;
  for (const x of [-0.24, 0, 0.24])
    for (const z of [-0.22, 0.12]) {
      const on = floor?.high.find((o) => Math.hypot(o.x - x * size, o.z - z * size) < floor.step);
      if (on) k.box(on.x, on.y - 0.01, on.z, 0.016, 0.075, 0.016, '#7a5a48');
    }
  k.box(-r + 0.09, 0.02, r - 0.12, 0.12, 0.06, 0.08, '#b5563f').box(-r + 0.1, 0.02, r - 0.24, 0.1, 0.035, 0.07, PLANK);
}
/** Finished buildings of the sites under way: every step is cut out of the same one. */
const finished = new Map<string, T.BufferGeometry>();
const SITES = 16;
function finishedOf(...q: Parameters<typeof model>): T.BufferGeometry {
  const key = q.join(),
    g = finished.get(key) ?? model(...q);
  // The latest asked for goes last: the first one is the one to forget.
  finished.delete(key);
  finished.set(key, g);
  if (finished.size > SITES) finished.delete(finished.keys().next().value!);
  return g;
}
/** Site of a public building: its model, cut at the height reached. Same arguments as `model`, then the step and how many. */
export function works(
  t: string,
  lv: number,
  v: number,
  size: number,
  ext: number,
  gen: number,
  at: number,
  all: number,
): T.BufferGeometry {
  if (t === 'quarry') {
    const pit = new Kit(v + 3);
    opening(pit, size, v, at / (all - 1));
    const g = pit.build();
    g.userData.floor = footing(pit.p, 0, size, 0.06);
    return g;
  }
  const whole = finishedOf(t, lv, v, size, ext, gen),
    k = new Raw().at(0, 0, 0, 0, 7),
    copy = (to: number[], name: string) => {
      const a = whole.getAttribute(name).array;
      for (let i = 0; i < a.length; i++) to.push(a[i]);
    };
  copy(k.p, 'position');
  copy(k.n, 'normal');
  copy(k.c, 'color');
  copy(k.g, 'glow');
  copy(k.w, 'win');
  const full = top(k, 0),
    last = at >= all - 1,
    // Low installations have no floors: they are only fenced.
    h = last ? full : 0.06 + (isMarvel(t) ? full : Math.min(full, 3) - 0.06) * (at / (all - 1));
  if (!last) {
    bare(k, 0);
    cut(k, 0, h);
  }
  const floor = footing(k.p, 0, size, h);
  props(k, size, Math.min(h, full * 0.8, 2.2), last, floor);
  const g = k.build();
  g.userData.floor = floor;
  return g;
}
