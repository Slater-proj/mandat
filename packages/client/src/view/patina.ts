/**
 * What time leaves on a building. Damp climbs from the ground, moss settles on the roofs, plaster falls off; once nobody
 * lives there windows are boarded up, the roof gives way and ivy takes the walls. Everything is cut into the building's
 * own triangles, whatever its shape: see `scars` in grown.ts, which does the same for shells and fire.
 */
import type { BuildingDTO } from '@mandat/shared';
import type { Raw } from './build.ts';
import { hidden } from './grown.ts';

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  /** a + b·s + c·t + n·u */
  go = (a: V, b: V, s: number, c: V, t: number, n: V, u: number): V =>
    [0, 1, 2].map((i) => a[i] + b[i] * s + c[i] * t + n[i] * u) as V,
  mix = (a: number, b: number, t: number) => a + (b - a) * t;
const at = (l: number[], i: number): V => [l[i], l[i + 1], l[i + 2]];

/** One triangle, facing `n` whatever the order of its corners. `glow`: material, see SURFACE in view.ts. */
function facet(k: Raw, a: V, b: V, c: V, n: V, col: V | V[], glow = 0) {
  const ok = dot(cross(sub(b, a), sub(c, a)), n) >= 0,
    l = [a, b, c];
  for (const q of ok ? [0, 1, 2] : [0, 2, 1]) {
    k.p.push(...l[q]);
    k.n.push(...n);
    k.c.push(...((Array.isArray(col[0]) ? col[q] : col) as V));
    k.g.push(glow);
    k.w.push(0, 0, 0);
  }
}
/** Lawns, leaves, water and rock do not age; reed does. */
const live = (g: number) => g < -8.5 && g !== -14;
/** Draws triangles among those that `want` accepts, the larger the more often. Null when there is none. */
function lottery(k: Raw, from: number, end: number, want: (n: V, low: number, high: number) => boolean) {
  const sum: number[] = [],
    who: number[] = [];
  let total = 0;
  for (let i = from; i < end; i += 9) {
    const [a, b, c] = [at(k.p, i), at(k.p, i + 3), at(k.p, i + 6)];
    // Leaves and lawns are not walls, and lamps are not either.
    if (k.g[i / 3] > 0 || live(k.g[i / 3])) continue;
    if (!want(at(k.n, i), Math.min(a[1], b[1], c[1]) - k.floor, Math.max(a[1], b[1], c[1]) - k.floor)) continue;
    total += Math.hypot(...cross(sub(b, a), sub(c, a))) / 2;
    sum.push(total);
    who.push(i);
  }
  return total
    ? () => {
        const q = k.r() * total;
        return who[sum.findIndex((x) => x >= q)] ?? who[0];
      }
    : null;
}
/** Does this place of a triangle fall on a window, or too close to one? Shares of its corners: `s` of the second, `t` of the third. */
function glazed(k: Raw, i: number, s: number, t: number, wide: number) {
  const kind = Math.floor(k.w[i + 2]) % 10;
  if (!kind) return false;
  if (kind === 2 || kind === 6) return true;
  const at = (o: number) => k.w[i + o] + (k.w[i + 3 + o] - k.w[i + o]) * s + (k.w[i + 6 + o] - k.w[i + o]) * t,
    side = Math.abs((((at(0) % 1) + 1) % 1) - 0.5),
    up = ((at(1) % 1) + 1) % 1;
  return side < 0.3 + wide && up > 0.12 && up < 0.92;
}
/** Irregular spot laid on triangle `i`, inside its inscribed circle; its rim melts into the wall. False when nothing fits. */
function spot(
  k: Raw,
  i: number,
  size: number,
  col: V,
  lift = 0.0035,
  stretch = 1,
  soft = false,
  hole = false,
  from = 0,
) {
  const [a, b, c] = [at(k.p, i), at(k.p, i + 3), at(k.p, i + 6)],
    n = at(k.n, i),
    [x, y, z] = [Math.hypot(...sub(b, a)), Math.hypot(...sub(c, b)), Math.hypot(...sub(a, c))],
    per = x + y + z,
    half = per / 2,
    R = Math.sqrt(Math.max(0, ((half - x) * (half - y) * (half - z)) / half)),
    r = Math.min(R, size);
  if (r < 0.018) return false;
  const mid = [0, 1, 2].map((q) => (a[q] * y + b[q] * z + c[q] * x) / per) as V,
    u = sub(b, a).map((q) => q / (x || 1)) as V,
    w = cross(n, u),
    e2 = sub(c, a),
    area = dot(cross(sub(b, a), e2), n);
  // Not always in the middle: anywhere the spot still fits, along both directions, and never over a window.
  let o: V | null = null;
  for (let q = 0; q < 5 && !o; q++) {
    const p = go(mid, u, k.rng(-0.7, 0.7) * (R - r), w, k.rng(-0.7, 0.7) * (R - r), n, 0),
      s = dot(cross(sub(p, a), e2), n) / area,
      t = dot(cross(sub(b, a), sub(p, a)), n) / area;
    if (!glazed(k, i, s, t, 0.08) && !(hole && hidden(k.p, from, k.p.length, p, n, r))) o = go(p, n, lift, u, 0, w, 0);
  }
  if (!o) return false;
  const N = soft ? 14 : 11,
    seed = k.r() * 9,
    ring = Array.from({ length: N }, (_, q) => {
      const t = (q / N) * Math.PI * 2,
        e = r * (0.74 + 0.14 * Math.sin(t * 2 + seed) + 0.12 * Math.sin(t * 5 + seed * 3));
      return [Math.cos(t) * e, Math.sin(t) * e * stretch];
    }),
    place = o,
    put = (q: number, f: number) => go(place, u, ring[q % N][0] * f, w, ring[q % N][1] * f, n, 0),
    wall = at(k.c, i),
    mat = k.g[i / 3];
  for (let q = 0; q < N; q++) {
    if (!soft) {
      // Inside a roof it is dark whatever the weather: neither snow nor sunlight lies on it.
      facet(k, place, put(q, 1), put(q + 1, 1), n, col, hole ? 0.12 : 0);
      if (hole) {
        // The broken edge of the covering, lighter than the rest.
        const rim = (f: number) => [put(q, f), put(q + 1, f)];
        const [[a1, b1], [a2, b2]] = [rim(0.9), rim(1.06)],
          torn = wall.map((v) => v * (q % 2 ? 0.55 : 0.8)) as V;
        for (const l of [
          [a1, a2, b2],
          [a1, b2, b1],
        ])
          facet(k, ...(l.map((v) => go(v, n, 0.001, u, 0, w, 0)) as [V, V, V]), n, torn, mat);
      }
      continue;
    }
    // The heart of the stain, then a band that fades to the colour of the wall, in the same render or brick.
    const [a1, b1, a2, b2] = [put(q, 0.45), put(q + 1, 0.45), put(q, 1), put(q + 1, 1)];
    facet(k, place, a1, b1, n, col, mat);
    facet(k, a1, a2, b2, n, [col, wall, wall], mat);
    facet(k, a1, b2, b1, n, [col, wall, col], mat);
  }
  if (hole) {
    // The rafters still stand, bare, from the ridge down to the gutter.
    const fall = [-n[0] * n[1], 1 - n[1] * n[1], -n[2] * n[1]] as V,
      L = Math.hypot(...fall) || 1,
      up = fall.map((v) => v / L) as V,
      side = cross(up, n);
    for (const t of [-0.45, 0.05, 0.5]) {
      const h = r * 0.72 * Math.sqrt(1 - t * t),
        P = (s: number, e: number) => go(place, side, t * r * 0.8 + s * 0.005, up, e * h, n, 0.0015);
      facet(k, P(-1, -1), P(1, -1), P(1, 1), n, [0.09, 0.055, 0.03]);
      facet(k, P(-1, -1), P(1, 1), P(-1, 1), n, [0.09, 0.055, 0.03]);
    }
  }
  return true;
}
/** Planks nailed over windows. The grid of the windows is read from the wall itself, so that each one covers a real opening. */
function board(k: Raw, i: number) {
  const j = (i / 9) | 0,
    P = [0, 3, 6].map((o) => at(k.p, i + o)),
    W = [0, 3, 6].map((o) => [k.w[i + o], k.w[i + o + 1]]),
    [u1, v1, u2, v2] = [W[1][0] - W[0][0], W[1][1] - W[0][1], W[2][0] - W[0][0], W[2][1] - W[0][1]],
    det = u1 * v2 - u2 * v1;
  if (Math.abs(det) < 1e-6) return;
  // Position of a window from its column and its floor, along the two sides of the triangle.
  const [e1, e2] = [sub(P[1], P[0]), sub(P[2], P[0])],
    along = (u: number, v: number) => [(u * v2 - v * u2) / det, (v * u1 - u * v1) / det],
    dir = (u: number, v: number) => {
      const [s, t] = along(u, v);
      return [0, 1, 2].map((q) => e1[q] * s + e2[q] * t) as V;
    },
    [U, H] = [dir(1, 0), dir(0, 1)],
    us = W.map((q) => q[0]),
    vs = W.map((q) => q[1]),
    cu = Math.floor(k.rng(Math.min(...us), Math.max(...us))) + 0.5,
    cv = Math.floor(k.rng(Math.min(...vs), Math.max(...vs))) + 0.5,
    [s, t] = along(cu - W[0][0], cv - W[0][1]);
  // The other half of the wall belongs to the next triangle.
  if (s < 0 || t < 0 || s + t > 1) return;
  const n = at(k.n, i),
    o = go(P[0], e1, s, e2, t, n, 0),
    tilt = k.rng(-0.12, 0.12),
    grey = k.rng(0.8, 1.1);
  for (const [q, [h, lean]] of [
    [-0.2, tilt],
    [0.02, -tilt * 0.6],
    [0.24, tilt * 1.4],
  ].entries()) {
    const c = (x: number, y: number) => go(o, U, x, H, h + y + lean * x * 2, n, 0.006 + q * 0.002),
      [a, b, d, e] = [c(-0.4, -0.085), c(0.4, -0.085), c(0.4, 0.085), c(-0.4, 0.085)],
      col: V = [0.36 * grey, 0.25 * grey, 0.15 * grey];
    facet(k, a, b, d, n, col, j % 2 ? -4 : 0);
    facet(k, a, d, e, n, col, j % 2 ? -4 : 0);
  }
}
/** Ivy: leaves that climb from the ground, higher as years go by. */
function ivy(k: Raw, i: number, high: number) {
  const P = [0, 3, 6].map((o) => at(k.p, i + o)),
    n = at(k.n, i);
  let [s, t] = [k.r(), k.r()];
  if (s + t > 1) [s, t] = [1 - s, 1 - t];
  const o = go(P[0], sub(P[1], P[0]), s, sub(P[2], P[0]), t, n, 0.012);
  if (o[1] - k.floor > high) return;
  const side = cross([0, 1, 0], n),
    r = k.rng(0.035, 0.075),
    tone = k.rng(0.75, 1.15),
    heart = go(o, n, 0.02, side, 0, n, 0),
    N = 6;
  for (let q = 0; q < N; q++) {
    const c = (x: number) => {
      const a = (x / N) * Math.PI * 2,
        e = r * (0.7 + 0.3 * Math.sin(x * 2.1 + s * 9));
      return go(o, side, Math.cos(a) * e, [0, 1, 0], Math.sin(a) * e * 1.25, n, 0);
    };
    facet(k, heart, c(q), c((q + 1) % N), n, [0.09 * tone, 0.19 * tone, 0.045 * tone], -10);
  }
}

/** Ages what was drawn since corner `from`. `b.age`: 0 like new, 4 falling to pieces. */
export function patina(k: Raw, b: BuildingDTO, from: number) {
  const dead = b.st === 2,
    age = dead ? Math.max(3, b.age) : b.age;
  if (!age) return;
  const end = k.p.length;
  for (let i = from; i < end; i += 3) {
    const g = k.g[i / 3],
      y = k.p[i + 1] - k.floor,
      up = k.n[i + 1];
    if (g > 0 || live(g) || y < 0.03) continue;
    const c = at(k.c, i),
      lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    if (up > 0.3) {
      // Roofs lose their colour first, then turn green.
      const moss = age * 0.05 + (dead ? b.w * 0.003 : 0);
      k.c[i] = mix(mix(c[0], lum, age * 0.07), 0.13, moss);
      k.c[i + 1] = mix(mix(c[1], lum, age * 0.07), 0.17, moss);
      k.c[i + 2] = mix(mix(c[2], lum, age * 0.07), 0.07, moss);
    } else {
      const damp = Math.max(0, 1 - y / 0.3) * age * 0.075,
        dull = age * 0.035,
        f = 1 - dull - damp;
      k.c[i] = mix(c[0], lum, dull * 1.4) * f;
      k.c[i + 1] = mix(c[1], lum, dull * 1.4) * (f + damp * 0.12);
      k.c[i + 2] = mix(c[2], lum, dull * 1.4) * (f - dull * 0.25);
    }
  }
  if (age < 2) return;
  const wall = lottery(k, from, end, (n, low, high) => Math.abs(n[1]) < 0.2 && low > -0.05 && high - low > 0.09);
  // A facade in relief is cut into many pieces: one that has no room for a stain leaves it to another.
  if (wall)
    for (let q = 0, tries = 0; q < [0, 0, 3, 7, 12][age] && tries < 60; tries++) {
      const i = wall(),
        c = at(k.c, i),
        // Fallen plaster shows bricks; elsewhere, only soot and rust under the gutters.
        bare = k.has(0.45),
        d = k.rng(0.55, 0.75),
        laid = spot(
          k,
          i,
          k.rng(0.03, 0.055 + age * 0.012),
          bare ? [0.3 * d, 0.15 * d, 0.1 * d] : [c[0] * d, c[1] * d, c[2] * d * 0.92],
          0.0035,
          bare ? 0.8 : 1.5,
          !bare,
        );
      if (laid) q++;
    }
  if (!dead) return;
  const glass = lottery(k, from, end, (n, low) => Math.abs(n[1]) < 0.1 && low > -0.05),
    open = (i: number) => [1, 3, 4].includes(Math.floor(k.w[i + 2]) % 10);
  if (glass)
    for (let q = 0; q < 28 * b.lv; q++) {
      const i = glass();
      if (open(i)) board(k, i);
    }
  // The roof goes tile by tile: through the holes, only darkness.
  const roof = lottery(k, from, end, (n, low) => n[1] > 0.3 && low > 0.16);
  if (roof)
    for (let q = 0; q < Math.round(Math.max(0, b.w - 18) / 9); q++) {
      const i = roof(),
        size = k.rng(0.04, 0.06 + b.w * 0.0007);
      spot(k, i, size, [0.012, 0.01, 0.009], 0.004, 1, false, true, from);
    }
  const climb = lottery(k, from, end, (n, low, high) => Math.abs(n[1]) < 0.2 && low < 0.4 && high - low > 0.09);
  if (climb) for (let q = 0; q < b.w * (0.6 + b.lv * 0.4); q++) ivy(k, climb(), 0.06 + b.w * 0.007);
}
