/**
 * Buildings that are composed rather than drawn: a plan, volumes of different heights, a rhythm for the facade, a crown.
 * Each choice comes from the number of the building and the style of its district, so that no two streets are alike while
 * every one of them holds together. Same conventions as build.ts: one cell, front towards +z, ground at 0.02.
 */
import type { BuildingDTO } from '@mandat/shared';
import type { Around, Look, Raw } from './build.ts';

const FLOOR = 0.2,
  SIGN = ['#d8433b', '#1f6f8b', '#e8a321', '#2f7d57', '#7a4a9c', '#e2683c', '#c23a6b'],
  GLASS = ['#6fa7bd', '#7f9fc4', '#8fb8b4', '#5f8fb0', '#a9bccb', '#88b0a0'],
  GREEN = '#7fb060',
  PAVE = '#cfcdc4';
interface Mass {
  x: number;
  z: number;
  w: number;
  d: number;
  /** Share of the full height. */
  h: number;
}
const m = (x: number, z: number, w: number, d: number, h = 1): Mass => ({ x, z, w, d, h });
/** Ground plans, widest first. Every volume stays inside a square of 0.9 by 0.86. */
const PLANS: ((k: Raw, s: number) => Mass[])[] = [
  // Slab along the street, lower wing behind.
  (k, s) => [m(0, 0.14, 0.88, 0.4), m(s * 0.26, -0.24, 0.34, 0.36, k.rng(0.45, 0.75))],
  // Horseshoe around a planted court, open to the street.
  (k) => [m(0, -0.26, 0.88, 0.3), m(-0.31, 0.12, 0.26, 0.46, k.rng(0.6, 1)), m(0.31, 0.12, 0.26, 0.46, k.rng(0.6, 1))],
  // Corner building, one arm along each street.
  (k, s) => [m(0, 0.22, 0.88, 0.36), m(s * 0.26, -0.17, 0.36, 0.42, k.rng(0.75, 1))],
  // Tall core between two shoulders.
  (k) => [m(0, 0, 0.36, 0.78), m(-0.31, 0.04, 0.26, 0.58, k.rng(0.5, 0.8)), m(0.31, 0.04, 0.26, 0.58, k.rng(0.5, 0.8))],
  // Two bars joined by a glazed staircase.
  (k) => [m(-0.24, 0, 0.36, 0.8), m(0.24, 0, 0.36, 0.8, k.rng(0.65, 0.95)), m(0, 0, 0.14, 0.36, 0.6)],
  // Steps rising towards the back.
  () => [m(0, -0.24, 0.86, 0.34), m(0, 0.04, 0.86, 0.26, 0.68), m(0, 0.26, 0.86, 0.2, 0.38)],
  // Two long wings held together in the middle, like an H.
  (k) => [m(-0.3, 0, 0.28, 0.82), m(0.3, 0, 0.28, 0.82, k.rng(0.8, 1)), m(0, 0, 0.34, 0.26, k.rng(0.5, 0.85))],
  // Houses that slide past one another along the plot.
  (k) => [m(-0.3, -0.16, 0.27, 0.5, k.rng(0.6, 0.85)), m(0, 0, 0.33, 0.56), m(0.3, 0.14, 0.27, 0.5, k.rng(0.5, 0.8))],
  // Slim tower on a broad low base.
  (k, s) => [m(s * 0.2, -0.16, 0.42, 0.46), m(0, 0.06, 0.88, 0.7, k.rng(0.2, 0.34))],
  // Cloister: four wings around a garden.
  (k) => [
    m(0, -0.3, 0.88, 0.24),
    m(-0.32, 0.02, 0.24, 0.4, 0.8),
    m(0.32, 0.02, 0.24, 0.4, 0.8),
    m(0, 0.32, 0.88, 0.22, k.rng(0.4, 0.65)),
  ],
];
/** What finishes a volume at the top. */
function crown(k: Raw, L: Look, q: Mass, y: number, wall: string, roof: string, trim: string, high: boolean) {
  const t = high
    ? k.pick(['terrace', 'attic', 'plant', 'panels', 'garden'])
    : k.pick([...L.roofs, 'terrace', 'attic', 'garden']);
  if (t === 'gable') k.gable(q.x, y, q.z, q.w + 0.03, 0.15, q.d + 0.03, roof, wall, q.w < q.d);
  else if (t === 'hip') k.hip(q.x, y, q.z, q.w + 0.03, 0.14, q.d + 0.03, roof, 0.45);
  else if (t === 'mansard')
    k.hip(q.x, y, q.z, q.w + 0.02, 0.15, q.d + 0.02, roof, 0.78, '#8f9da8', {
      k: 1,
      u: Math.max(1, Math.round(q.w * 5)),
      v: 1,
    });
  else {
    k.rim(q.x, y, q.z, q.w, q.d, trim, 0.03, 0.02);
    if (t === 'attic') {
      // Last floor set back behind a terrace.
      k.box(q.x, y, q.z, q.w * 0.72, FLOOR * 0.85, q.d * 0.7, k.pick([wall, '#e9ecec', '#4a5156']), {
        win: { k: 2, u: Math.max(1, Math.round(q.w * 5)), v: 1 },
        top: '#c9c6bd',
      });
    } else if (t === 'garden' || t === 'green') {
      k.box(q.x, y, q.z, q.w * 0.9, 0.014, q.d * 0.9, GREEN);
      for (let i = 0; i < 3; i++)
        k.tree(q.x + k.rng(-0.36, 0.36) * q.w, q.z + k.rng(-0.36, 0.36) * q.d, k.rng(0.35, 0.6), y);
    } else if (t === 'terrace') {
      k.box(q.x, y, q.z, q.w * 0.86, 0.01, q.d * 0.86, '#b98f63');
      k.thing('table', q.x + q.w * 0.18, q.z, k.pick(SIGN), k.rng(0, 1.5), y + 0.01, 0.9);
      k.box(q.x - q.w * 0.22, y, q.z - q.d * 0.2, 0.14, 0.09, 0.14, '#d8d5cc', { win: { k: 1, u: 1, v: 1 } });
    } else if (t === 'panels')
      for (let i = 0; i < 3; i++)
        k.box(q.x + (i - 1) * q.w * 0.28, y + 0.02, q.z, q.w * 0.22, 0.014, q.d * 0.6, '#24407a', { top: '#2f5596' });
    else k.vent(q.x + 0.04, y, q.z);
  }
}
/** Draws a composed building of two floors or more. Returns false when the usual generator should work instead. */
export function grown(k: Raw, b: BuildingDTO, L: Look, a: Around, shop: boolean, high: boolean): boolean {
  // Terraced streets need party walls: a free plan would leave holes in them.
  if (a.left || a.right || !k.has(high ? 0.45 : 0.5)) return false;
  const s = k.has(0.5) ? 1 : -1,
    plan = k.pick(PLANS)(k, s),
    wall = k.pick(L.wall),
    second = k.pick(L.wall),
    base = k.pick(['#cfc8b8', '#8f8a80', '#b8664b', '#e8e4d8', '#6d7479', wall]),
    roof = k.pick(L.roof),
    trim = k.pick(L.trim),
    office = shop && high,
    kind = office || L.win === 2 ? 2 : L.win,
    skin = office ? k.pick(GLASS) : wall,
    F = Math.max(2, b.f),
    band = k.has(0.4) ? 2 + ((k.r() * 3) | 0) : 0,
    rhythm = k.pick(['bays', 'balconies', 'ribs', 'plain', 'galleries']),
    twoTone = k.has(0.45);
  k.box(0, -1.2, 0, 0.98, 1.22, 0.98, PAVE);
  if (a.green) k.box(0, 0.021, 0, 0.9, 0.004, 0.86, '#8dbb62');
  plan.forEach((q, i) => {
    const f = Math.max(1, Math.round(F * q.h)),
      c = i && twoTone ? second : skin,
      front = q.z + q.d / 2,
      u = Math.max(1, Math.round(q.w * 7)),
      v = Math.max(1, Math.round(q.d * 7)),
      top = 0.02 + f * FLOOR;
    k.box(q.x, 0.02, q.z, q.w, FLOOR, q.d, base, {
      win: { k: shop ? 3 : kind, u: shop ? Math.max(1, Math.round(q.w * 4)) : u, v: 1, d: v },
    });
    if (f > 1) {
      if (twoTone && f > 4) {
        const low = Math.round(f * k.rng(0.35, 0.65));
        k.box(q.x, 0.02 + FLOOR, q.z, q.w, (low - 1) * FLOOR, q.d, c, {
          win: { k: kind, u, v: Math.max(1, low - 1), d: v },
        });
        k.box(q.x, 0.02 + low * FLOOR, q.z, q.w * 0.94, (f - low) * FLOOR, q.d * 0.94, second, {
          win: { k: kind, u, v: f - low, d: v },
        });
        // A cornice where the material changes, or the building looks sawn through.
        k.rim(q.x, 0.02 + low * FLOOR, q.z, q.w + 0.014, q.d + 0.014, trim, 0.026, 0.026);
      } else k.box(q.x, 0.02 + FLOOR, q.z, q.w, (f - 1) * FLOOR, q.d, c, { win: { k: kind, u, v: f - 1, d: v } });
    }
    if (band)
      for (let y = band; y < f; y += band) k.box(q.x, 0.012 + y * FLOOR, q.z, q.w + 0.024, 0.018, q.d + 0.024, trim);
    // The facade seen from the street gets its rhythm; volumes hidden behind another do not.
    const seen = !plan.some((o) => o !== q && o.z > q.z && Math.abs(o.x - q.x) < (o.w + q.w) / 2 - 0.05 && o.h >= q.h);
    if (seen && f > 1) {
      if (rhythm === 'bays')
        for (const e of q.w > 0.5 ? [-0.3, 0.3] : [0])
          k.box(q.x + e * q.w, 0.02 + FLOOR, front + 0.022, 0.13, (f - 1) * FLOOR * 0.92, 0.05, c, {
            win: { k: 1, u: 1, v: f - 1, d: 1 },
            top: roof,
          });
      else if (rhythm === 'balconies')
        for (let y = 1; y < f; y += high ? 2 : 1)
          for (const e of q.w > 0.5 ? [-0.28, 0.28] : [(y % 2 ? 1 : -1) * 0.16])
            k.box(q.x + e * q.w, 0.02 + y * FLOOR, front + 0.028, 0.17, 0.012, 0.06, '#e9e6dc').box(
              q.x + e * q.w,
              0.032 + y * FLOOR,
              front + 0.055,
              0.17,
              0.045,
              0.006,
              trim,
            );
      else if (rhythm === 'galleries')
        for (let y = 1; y < f; y += high ? 2 : 1)
          k.box(q.x, 0.02 + y * FLOOR, front + 0.03, q.w * 0.96, 0.014, 0.065, '#efece4').box(
            q.x,
            0.034 + y * FLOOR,
            front + 0.06,
            q.w * 0.96,
            0.035,
            0.005,
            y % 2 ? trim : second,
          );
      else if (rhythm === 'ribs')
        for (let e = 0; e <= u; e += high ? 2 : 1)
          k.box(q.x + (e / u - 0.5) * q.w, 0.02 + FLOOR, front + 0.01, 0.014, (f - 1) * FLOOR, 0.022, trim);
    }
    crown(k, L, q, top, c, roof, trim, high);
  });
  const lead = plan.reduce((p, q) => (q.z + q.d / 2 > p.z + p.d / 2 ? q : p)),
    z = lead.z + lead.d / 2;
  // Way in, sign, and what stands on the pavement.
  if (shop) {
    const c = k.pick(SIGN);
    k.box(lead.x, 0.2, z + 0.05, lead.w * 0.9, 0.016, 0.1, c).box(
      lead.x,
      0.215,
      z + 0.012,
      lead.w * 0.5,
      0.05,
      0.014,
      c,
      { glow: 0.6 },
    );
  } else {
    k.box(lead.x, 0.02, z + 0.006, 0.09, 0.15, 0.014, k.pick(['#7b4a32', '#2f5d50', '#30455e', '#8c2f2f']));
    k.box(lead.x, 0.18, z + 0.04, 0.16, 0.014, 0.08, trim);
  }
  for (let i = 0; i < 2 + a.green; i++) {
    const x = k.rng(-0.42, 0.42),
      y = k.rng(-0.42, 0.42);
    if (!plan.some((q) => Math.abs(x - q.x) < q.w / 2 + 0.06 && Math.abs(y - q.z) < q.d / 2 + 0.06))
      k.tree(x, y, k.rng(0.6, 1.1));
  }
  return true;
}

/** Does something stand on this face, within `r` of `o`: a dormer, a chimney, a balcony? A hole goes beside it. */
export function hidden(p: number[], from: number, end: number, o: number[], n: number[], r: number) {
  for (let i = from; i < end; i += 3) {
    const [x, y, z] = [p[i] - o[0], p[i + 1] - o[1], p[i + 2] - o[2]],
      out = x * n[0] + y * n[1] + z * n[2];
    if (out > 0.008 && out < 0.3 && x * x + y * y + z * z - out * out < (r * 1.15) ** 2) return true;
  }
  return false;
}
/**
 * Marks of fire and shells on a building still standing. They are cut into its own walls and roofs: a triangle is drawn
 * by lot according to its size, and a hole with burnt edges is laid on it. `from`: where the building starts in `k.p`.
 */
export function scars(k: Raw, from: number, hp: number) {
  if (hp >= 75) return;
  const sum: number[] = [],
    end = k.p.length,
    P = k.p;
  let total = 0;
  for (let i = from; i < end; i += 9) {
    const a = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]],
      b = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]],
      area = Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2;
    // Walls and pitched roofs; neither the ground nor what lies under it.
    if (k.n[i + 1] < 0.9 && k.n[i + 1] > -0.1 && P[i + 1] + P[i + 4] + P[i + 7] > k.floor * 3 + 0.12) total += area;
    sum.push(total);
  }
  if (!total) return;
  const count = hp < 30 ? 16 : hp < 50 ? 11 : 5;
  for (let h = 0; h < count; h++) {
    const at = k.r() * total,
      i = from + sum.findIndex((x) => x > at) * 9,
      v = [0, 3, 6].map((o) => [P[i + o], P[i + o + 1], P[i + o + 2]]),
      edge = v.map((q, j) => q.map((x, c) => v[(j + 1) % 3][c] - x)),
      len = edge.map((e) => Math.hypot(...e)),
      // The centre of the inscribed circle keeps the hole inside its triangle.
      per = len[0] + len[1] + len[2],
      mid = [0, 1, 2].map((c) => (v[0][c] * len[1] + v[1][c] * len[2] + v[2][c] * len[0]) / per),
      half = per / 2,
      R = Math.sqrt(Math.max(0, ((half - len[0]) * (half - len[1]) * (half - len[2])) / half)),
      r = Math.min(R, k.rng(0.045, 0.1)),
      n = [k.n[i], k.n[i + 1], k.n[i + 2]],
      u = edge[0].map((x) => x / (len[0] || 1)),
      w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]],
      // Anywhere it still fits, not always in the middle of the roof.
      [go, rise] = [k.rng(-0.8, 0.8) * (R - r), k.rng(-0.8, 0.8) * (R - r)],
      o = [0, 1, 2].map((c) => mid[c] + u[c] * go + w[c] * rise);
    if (r < 0.03 || hidden(P, from, end, o, n, r)) continue;
    for (const [size, lift, dark] of [
      [1, 0.004, 0.05],
      [0.66, 0.007, 0.008],
    ]) {
      const N = 17,
        ring = Array.from({ length: N }, (_, q) => {
          const t = (q / N) * Math.PI * 2,
            e = r * size * (0.68 + 0.2 * Math.sin(t * 2 + h * 1.7) + 0.12 * Math.sin(q * 2.3 + h));
          return [0, 1, 2].map((c) => o[c] + u[c] * Math.cos(t) * e + w[c] * Math.sin(t) * e + n[c] * lift);
        }),
        heart = o.map((x, c) => x + n[c] * lift);
      for (let q = 0; q < N; q++)
        for (const x of [heart, ring[q], ring[(q + 1) % N]]) {
          k.p.push(...x);
          k.n.push(...n);
          k.c.push(dark, dark * 0.85, dark * 0.75);
          // Soot takes the light of the day; behind the hole it is dark whatever the weather.
          k.g.push(size < 1 ? 0.12 : 0);
          k.w.push(0, 0, 0);
        }
    }
    // Under a pitched roof the rafters are left bare, from the ridge down to the gutter.
    if (n[1] < 0.2) continue;
    const L = Math.hypot(n[0], n[2]) || 1,
      up = [(-n[0] * n[1]) / L, L, (-n[2] * n[1]) / L],
      side = [n[2] / L, 0, -n[0] / L];
    for (const t of [-0.4, 0.05, 0.45]) {
      const high = r * 0.62 * Math.sqrt(1 - t * t),
        c = (s: number, e: number) =>
          [0, 1, 2].map((q) => o[q] + side[q] * (t * r * 0.7 + s * 0.006) + up[q] * e * high + n[q] * 0.009),
        four = [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)];
      for (const q of [0, 1, 2, 0, 2, 3]) {
        k.p.push(...four[q]);
        k.n.push(...n);
        k.c.push(0.15, 0.095, 0.05);
        k.g.push(0);
        k.w.push(0, 0, 0);
      }
    }
  }
}
