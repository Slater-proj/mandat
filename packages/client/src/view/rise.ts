/**
 * Building sites that go up. What stands on a site is the very building that will open there, cut at the height the works
 * have reached: its walls rise floor by floor under a bare slab, and its roof comes last.
 */
import type { BuildingDTO } from '@mandat/shared';
import type * as T from 'three';
import { Raw } from './build.ts';
import { model } from './models.ts';

/** Arrays of a drawing, one entry per corner. See Raw in build.ts. */
export interface Mesh {
  p: number[];
  n: number[];
  c: number[];
  g: number[];
  w: number[];
}
/** Steps of a site: foundations, each floor, then the finishing under scaffolding. */
export const steps = (b: { f: number; lv: number }) => 2 + Math.max(2, Math.min(9, b.f || b.lv + 1));
/** Step reached at a tick, from 0. Renovations are short works: they start on a building that already stands. */
export function step(b: BuildingDTO, tick: number) {
  if (!b.till) return 0;
  const done = 1 - (b.till - tick) / Math.max(1, b.long);
  return Math.max(0, Math.min(steps(b) - 1, Math.floor(done * steps(b))));
}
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
const [STEEL, PLANK] = ['#8b979d', '#d8b27a'];
/**
 * What surrounds the works on a plot `size` wide: scaffolding that follows the walls up to `h`, starter bars above the
 * slab, bricks and sand on the ground.
 */
export function props(k: Raw, size: number, h: number, last: boolean) {
  const r = size / 2 - 0.035,
    n = Math.max(3, Math.round(size * 3)),
    up = h + (last ? 0.02 : 0.13);
  for (let i = 0; i <= n; i++) {
    const t = -r + (i * 2 * r) / n;
    k.box(t, 0.01, r, 0.011, up, 0.011, STEEL);
    k.box(r, 0.01, t, 0.011, up, 0.011, STEEL);
  }
  for (let y = 0.22; y < up; y += 0.24) {
    k.box(0, y, r - 0.022, r * 2, 0.01, 0.05, PLANK);
    k.box(r - 0.022, y, 0, 0.05, 0.01, r * 2, PLANK);
    if (y + 0.08 > up) continue;
    k.box(0, y + 0.07, r, r * 2, 0.007, 0.007, STEEL);
    k.box(r, y + 0.07, 0, 0.007, 0.007, r * 2, STEEL);
  }
  if (last) return;
  for (const x of [-0.24, 0, 0.24])
    for (const z of [-0.22, 0.12]) k.box(x * size, Math.max(0.02, h - 0.01), z * size, 0.016, 0.075, 0.016, '#7a5a48');
  k.box(-r + 0.09, 0.02, r - 0.12, 0.12, 0.06, 0.08, '#b5563f').box(-r + 0.1, 0.02, r - 0.24, 0.1, 0.035, 0.07, PLANK);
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
  const whole = model(t, lv, v, size, ext, gen),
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
  whole.dispose();
  const full = top(k, 0),
    last = at >= all - 1,
    // Low installations have no floors: they are only fenced.
    h = last ? full : 0.06 + (Math.min(full, 3) - 0.06) * (at / (all - 1));
  if (!last) cut(k, 0, h);
  props(k, size, Math.min(h, full * 0.8, 2.2), last);
  const g = k.build();
  g.userData.level = h;
  return g;
}
