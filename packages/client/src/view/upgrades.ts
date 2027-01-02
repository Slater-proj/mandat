/**
 * What time and money add to a building: wings of a public service, then the marks of its generation. Every age has its
 * own light and its own shapes, drawn from its number alone: they never stop changing.
 */

import type { BuildingDTO } from '@mandat/shared';
import { eraHue } from '@mandat/shared';
import * as T from 'three';
import { Plan } from './adjoin.ts';
import type { Raw } from './build.ts';
import { DOOR, HOME, m } from './measures.ts';
import { solar } from './millwork.ts';
import type { Kit } from './models.ts';

/** A strip of light seen by day: frosted glass, not neon. It only shines after dark. */
const OFF = '#a9b2b0';
/** Above this generation, a building shows its age of technology. */
const SHOWS = 2;

/** Paint of a landing pad: nothing is ever put on it. */
export const PAD = '#4d6b5c';
const PADS = new T.Color(PAD);

/** Vertices of what was just drawn, whoever drew it. */
interface Mesh {
  p: number[];
  n: number[];
  c: number[];
  g: number[];
}
/** Width of a square of the roof plan, in cells. */
const SQUARE = 0.125;
/**
 * Tells the height of what lies under a point, 0 where there is nothing. Hundreds of places are tried on a big roof, made
 * of tens of thousands of triangles: these are sorted by square first, and only those over the point are looked at.
 */
export function roofs(m: Pick<Mesh, 'p' | 'n'> & { c?: number[] }): (x: number, z: number) => number {
  const { p, n, c } = m,
    pad = (i: number) =>
      !!c && Math.abs(c[i] - PADS.r) + Math.abs(c[i + 1] - PADS.g) + Math.abs(c[i + 2] - PADS.b) < 0.004,
    squares = new Map<number, number[]>(),
    key = (a: number, b: number) => a * 4096 + b,
    q = (v: number) => Math.floor(v / SQUARE);
  for (let i = 0; i < p.length; i += 9) {
    if (n[i + 1] < 0.45) continue;
    const [x0, x1] = [Math.min(p[i], p[i + 3], p[i + 6]), Math.max(p[i], p[i + 3], p[i + 6])],
      [z0, z1] = [Math.min(p[i + 2], p[i + 5], p[i + 8]), Math.max(p[i + 2], p[i + 5], p[i + 8])];
    for (let a = q(x0); a <= q(x1); a++)
      for (let b = q(z0); b <= q(z1); b++) {
        const l = squares.get(key(a, b));
        if (l) l.push(i);
        else squares.set(key(a, b), [i]);
      }
  }
  return (x, z) => {
    let [best, top] = [0, -1];
    for (const i of squares.get(key(q(x), q(z))) ?? []) {
      const s = (p[i + 3] - p[i]) * (z - p[i + 2]) - (p[i + 5] - p[i + 2]) * (x - p[i]),
        t = (p[i + 6] - p[i + 3]) * (z - p[i + 5]) - (p[i + 8] - p[i + 5]) * (x - p[i + 3]),
        u = (p[i] - p[i + 6]) * (z - p[i + 8]) - (p[i + 2] - p[i + 8]) * (x - p[i + 6]);
      if (!((s >= 0 && t >= 0 && u >= 0) || (s <= 0 && t <= 0 && u <= 0)) || !(s + t + u)) continue;
      const y = (p[i + 1] * t + p[i + 4] * u + p[i + 7] * s) / (s + t + u);
      if (y > best) [best, top] = [y, i];
    }
    return top >= 0 && pad(top) ? 0 : best;
  };
}
/** Level of a place of the roof that is free and flat all over, or 0. A lift shaft or a helipad is left alone. */
function free(
  at: (x: number, z: number) => number,
  x: number,
  z: number,
  w: number,
  d: number,
  loose: readonly number[] = [],
) {
  const y = at(x, z);
  if (y < 0.3) return 0;
  // A container leaves with the next ship.
  for (let i = 0; i < loose.length; i += 4)
    if (x + w / 2 > loose[i] && x - w / 2 < loose[i + 2] && z + d / 2 > loose[i + 1] && z - d / 2 < loose[i + 3])
      return 0;
  for (const a of [-0.55, 0, 0.55])
    for (const b of [-0.55, 0, 0.55]) if (Math.abs(at(x + a * w, z + b * d) - y) > 0.0015) return 0;
  return y;
}
/** A solar panel on its frame, for `Kit`, which has no such thing. Same proportions as in the workshops. */
function panel(k: Kit, x: number, y: number, z: number, w: number, d: number) {
  const g = new T.BoxGeometry(w, 0.005, d);
  g.rotateX(0.26);
  g.translate(x, y + 0.03, z);
  k.add(g, '#c9d0d2');
  for (const u of [-0.25, 0.25])
    for (const v of [-0.25, 0.25]) {
      const c = new T.BoxGeometry(w * 0.46, 0.002, d * 0.45);
      c.translate(u * w, 0.0035, v * d);
      c.rotateX(0.26);
      c.translate(x, y + 0.03, z);
      k.add(c, '#24406f');
    }
  for (const s of [-1, 1])
    k.box(x + s * w * 0.36, y, z - d * 0.36, 0.006, 0.036, 0.006, '#8b979d').box(
      x + s * w * 0.36,
      y,
      z + d * 0.36,
      0.006,
      0.018,
      0.006,
      '#8b979d',
    );
}
/** One more floor over a flat part of the roof, set back from its edges. */
function raise(k: Kit, n: number, i: number) {
  const at = roofs(k);
  for (const [w, d] of [
    [0.44, 0.26],
    [0.3, 0.2],
    [0.2, 0.16],
  ])
    for (let z = -n / 2 + d / 2 + 0.06; z < n / 2 - d / 2 - 0.1; z += 0.05)
      for (let x = -n / 2 + w / 2 + 0.05; x < n / 2 - w / 2 - 0.04; x += 0.05) {
        const y = free(at, x, z, w, d, k.loose);
        if (!y || y > 1.4) continue;
        k.box(x, y - 0.004, z, w, HOME * 0.9, d, ['#e8e2d4', '#d9dde0', '#e6d3bd'][i])
          .windows(x, y, z, w, d, 1, HOME * 0.8, Math.max(2, Math.round(w * 7)), 2, '#48607a', 0.52)
          .box(x, y + HOME * 0.9 - 0.004, z, w + 0.024, 0.014, d + 0.024, '#7b848a');
        return;
      }
}
/** Pools, ponds and courts are flat, but nobody builds on them: told by their blue, or by their white rims and lines. */
function spare(k: Pick<Kit, 'p' | 'n' | 'c'>, plan: Plan) {
  const { p, n, c } = k;
  for (let i = 0; i < p.length; i += 9) {
    const top = Math.max(p[i + 1], p[i + 4], p[i + 7]),
      [r, g, b] = [c[i], c[i + 1], c[i + 2]];
    if (n[i + 1] < 0.9 || top > 0.08 || top < 0.015) continue;
    if (!(b > r * 1.8 && b > g * 0.9) && Math.min(r, g, b) < 0.97) continue;
    const [x0, x1] = [Math.min(p[i], p[i + 3], p[i + 6]), Math.max(p[i], p[i + 3], p[i + 6])],
      [z0, z1] = [Math.min(p[i + 2], p[i + 5], p[i + 8]), Math.max(p[i + 2], p[i + 5], p[i + 8])];
    // Room to walk around it.
    plan.fill((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + 0.06, (z1 - z0) / 2 + 0.06);
  }
}
/** Added on the plot of a public building of `n` cells: wings behind, equipment on the roof and by the kerb. */
export function annex(k: Kit, ext: number, gen: number, n: number) {
  const plan = ext ? new Plan(k.p, n, k.yard, k.trees) : null;
  if (plan) spare(k, plan);
  for (let i = 0; i < ext && plan; i++) {
    // Against a wall of the building, on ground nobody uses: a base, windows, a roof edge, its own plant.
    const h = 0.3 + 0.1 * (n > 1 ? 1 : 0) + i * 0.06,
      long = Math.min(0.62, n * 0.3),
      s = plan.spot(long, 0.26, h) ?? plan.spot(long * 0.62, 0.2, h);
    // A full plot grows upwards, as in any town centre.
    if (!s) {
      raise(k, n, i);
      break;
    }
    plan.fill(s.x, s.z, s.w / 2, s.d / 2, h);
    // It goes into the wall it leans on, by the width of a hand: no light between the two.
    const [i0, j0] = s.to ?? [0, 0],
      w = s.w + Math.abs(i0) * 0.03,
      d = s.d + Math.abs(j0) * 0.03,
      x = s.x + i0 * 0.015,
      z = s.z + j0 * 0.015,
      c = ['#e8e2d4', '#d9dde0', '#e6d3bd'][i];
    k.box(x, 0, z, w + 0.012, 0.045, d + 0.012, '#9b978d')
      .box(x, 0.045, z, w, h - 0.045, d, c)
      .windows(
        x,
        0.06,
        z,
        w,
        d,
        h > 0.4 ? 2 : 1,
        h > 0.4 ? h / 2.3 : h * 0.8,
        Math.max(2, Math.round(w * 7)),
        Math.max(2, Math.round(d * 7)),
        '#48607a',
        0.52,
      )
      .box(x, h, z, w, 0.004, d, '#8e938f');
    // Parapet: four low walls under their coping, never a lid.
    for (const s of [-1, 1]) {
      const [Z, X] = [z + s * (d / 2 - 0.003), x + s * (w / 2 + 0.001)];
      k.box(x, h, Z, w + 0.016, 0.03, 0.014, c).box(x, h + 0.03, Z, w + 0.024, 0.006, 0.02, '#7b848a');
      k.box(X, h, z, 0.014, 0.03, d - 0.02, c).box(X, h + 0.03, z, 0.02, 0.006, d - 0.024, '#7b848a');
    }
    // Its own door, on the side the garden looks at.
    const [u, v] = i0 ? [-i0, 0] : [0, -j0 || -1];
    k.box(
      x + u * (w / 2 + 0.003),
      0.02,
      z + v * (d / 2 + 0.003),
      u ? 0.008 : DOOR.w,
      DOOR.h + 0.02,
      u ? DOOR.w : 0.008,
      '#4a5560',
    );
    k.vent(x + w * 0.24, h + 0.004, z);
  }
  if (gen < SHOWS) return;
  // Panels in rows wherever the roof is free, more of them as the ages go by.
  const at = roofs(k),
    [w, d] = [0.17, 0.12],
    most = Math.round((3 + gen * 2) * Math.min(3, Math.max(1, n * 0.7))),
    spots: [number, number, number][] = [];
  for (let z = -n / 2 + 0.12; z < n / 2 - 0.1 && spots.length < most; z += 0.19)
    for (let x = -n / 2 + 0.14; x < n / 2 - 0.1 && spots.length < most; x += 0.18) {
      const y = free(at, x, z, w, d, k.loose);
      if (y) spots.push([x, y, z]);
    }
  for (const [x, y, z] of spots) panel(k, x, y, z, w, d);
}
/** A vertical wind turbine, the quiet kind that towns accept on their roofs. */
function turbine(k: Raw, x: number, y: number, z: number) {
  k.cyl(x, y, z, 0.006, 0.005, 0.2, '#dfe4e6', 7);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 5; j++) {
      // Each blade turns by a third of a round from its foot to its tip.
      const p = (q: number, r: number) => {
          const a = (i / 3 + q / 15) * 6.2832;
          return [x + Math.sin(a) * r, y + 0.07 + q * 0.026, z + Math.cos(a) * r];
        },
        f = [p(j, 0.034), p(j, 0.05), p(j + 1, 0.05), p(j + 1, 0.034)];
      k.face(f, '#eef1f2').face([...f].reverse(), '#dfe4e6');
    }
}
/** Same thing on homes, shops and workshops, which are drawn one by one. `from`: first
 * corner of the building in `k.p`; whatever is added hangs on its real walls and stands on its real roof. */
export function renewed(k: Raw, b: BuildingDTO, from: number) {
  const front = k.back(from, true),
    on = (x: number, z: number) => k.deck(from, x, z);
  if (b.ext && b.lv === 1) {
    // Against the back wall, never through it: a conservatory for a home, a lean-to for a workshop, then a room beside it.
    const q = k.back(from),
      deep = q ? Math.min(m(2.6), q.z + 0.475) : 0;
    if (q && q.y0 < 0.09 && deep > m(1.4)) {
      const wide = q.x1 - q.x0,
        n = b.ext > 1 && wide > 0.42 ? 2 : 1,
        w = Math.min(0.34, (wide - 0.04) / n),
        high = Math.min(q.y1 - 0.05, m(2.5)),
        home = b.type === 'res';
      for (let i = 0; i < n; i++) {
        const x = n > 1 ? (q.x0 + q.x1) / 2 + (i ? 1 : -1) * (w / 2 + 0.01) : q.x0 + 0.02 + w / 2,
          glass = home && !i,
          y = 0.02 + high,
          z = q.z - deep,
          wall = glass ? '#cfe3ea' : home ? '#e8dcc4' : '#a9a294',
          top = glass ? '#86a9b8' : home ? '#8a765c' : '#7f8a90',
          rise = Math.min(0.045, q.y1 - y),
          P = (a: number, h: number, c: number) => [x + (a * w) / 2, h, c];
        k.box(x, 0.02, q.z - deep / 2, w, high, deep, wall, {
          win: { k: glass ? 2 : home ? 1 : 5, u: glass ? 4 : 2, v: 1 },
        });
        // One slope, down towards the garden, closed at both ends.
        k.face([P(1, y, z - 0.012), P(-1, y, z - 0.012), P(-1, y + rise, q.z), P(1, y + rise, q.z)], top);
        k.face([P(1, y, q.z), P(1, y, z), P(1, y + rise, q.z)], wall);
        k.face([P(-1, y, z), P(-1, y, q.z), P(-1, y + rise, q.z)], wall);
        if (glass)
          for (let j = 0; j <= 4; j++)
            k.face(
              [-0.004, 0.004]
                .map((o) => x - w / 2 + (w * j) / 4 + o)
                .flatMap((X, o) => {
                  const l = [
                    [X, y + 0.003, z - 0.012],
                    [X, y + rise + 0.003, q.z],
                  ];
                  return o ? l.reverse() : l;
                })
                .reverse(),
              '#f1f3f1',
            );
      }
    }
  } else if (b.ext)
    for (let i = 0; i < b.ext; i++) {
      const x = (i ? 1 : -1) * 0.16,
        y = on(x, -0.08);
      // On a flat roof only: the four corners must rest on it.
      if (y < 0.3 || [-0.1, 0.1].some((q) => Math.abs(on(x + q, 0.02) - y) + Math.abs(on(x + q, -0.18) - y) > 0.03))
        continue;
      k.box(x, y - 0.01, -0.08, 0.22, 0.13, 0.26, '#dfe4e4', { win: { k: 3, u: 3, v: 1 }, top: '#7f8a72' });
    }
  if (b.gen < SHOWS) return;
  if (b.lv > 1) {
    // The roof works: panels first, then a garden in troughs, then the wind.
    let left = Math.min(6, 1 + b.gen),
      green = b.gen > 2 ? 2 : 0,
      wind = b.gen > 3 ? 1 : 0;
    for (const z of [-0.3, -0.12, 0.06, 0.24])
      for (const x of [-0.3, -0.1, 0.1, 0.3]) {
        const y = free(on, x, z, 0.16, 0.12, k.loose);
        if (!y) continue;
        if (wind && (b.g + Math.round(x * 10)) % 3 === 0) {
          wind = 0;
          turbine(k, x, y, z);
        } else if (green && z > 0) {
          green--;
          k.box(x, y, z, 0.15, 0.022, 0.05, '#8a7a66', { top: '#4a3c30' });
          for (const q of [-0.05, 0, 0.05]) k.shrub(x + q, y + 0.018, z, 0.021);
        } else if (left) {
          left--;
          solar(k, x, y, z, 0.15, 0.1);
        }
      }
    // In the ages to come, a thread of light runs under the cornice after dark.
    if (b.gen > 4 && front && front.y1 - front.y0 > 0.25)
      k.box((front.x0 + front.x1) / 2, front.y1 - 0.012, front.z + 0.003, front.x1 - front.x0, 0.006, 0.006, OFF, {
        glow: 0.8,
      });
    return;
  }
  // A house: panels on the slope that looks at the street, and a socket for the car.
  const wide = Math.min(4, b.gen);
  for (let i = 0; i < wide; i++) {
    const x = (i - (wide - 1) / 2) * 0.1,
      lay = [-0.045, 0.045].flatMap((a) => [0, 1].map((e) => [x + a, e] as const)),
      seat = slope(on, x);
    if (!seat) continue;
    const y = (e: number, X: number) => on(X, seat[e]) + 0.006,
      q = [0, 2, 3, 1].map((n) => [lay[n][0], y(lay[n][1], lay[n][0]), seat[lay[n][1]]]);
    // The four corners lie on one plane, or a dormer is in the way.
    if (Math.abs(q[0][1] - q[1][1]) + Math.abs(q[2][1] - q[3][1]) > 0.006) continue;
    k.face(q, '#24406f');
    for (const m of [1 / 3, 2 / 3]) {
      const at = (X: number, e: number) => [
        X,
        q[0][1] + (q[3][1] - q[0][1]) * e + 0.0012,
        seat[0] + (seat[1] - seat[0]) * e,
      ];
      k.face(
        [at(x - 0.045, m - 0.012), at(x + 0.045, m - 0.012), at(x + 0.045, m + 0.012), at(x - 0.045, m + 0.012)],
        '#c9d0d2',
      );
    }
  }
  // On the garden side of the drive, or the first car would take it away.
  const l = k.yard?.mouth,
    X = l ? l[0] - Math.sign(l[0]) * (l[1] / 2 + 0.085) : 0.455;
  k.box(X, 0.02, 0.4, 0.034, 0.105, 0.022, '#eef0ee').box(X, 0.092, 0.412, 0.022, 0.018, 0.003, '#2d3b44');
  k.box(X, 0.05, 0.413, 0.012, 0.03, 0.006, '#2b2f33');
}
/** Bottom and top, along z, of a free stretch of the slope that faces the street above `x`. Null on any other roof. */
function slope(on: (x: number, z: number) => number, x: number): [number, number] | null {
  for (let z = 0.2; z > -0.2; z -= 0.03) {
    const [a, m, b] = [on(x, z), on(x, z - 0.06), on(x, z - 0.12)];
    if (a > 0.16 && m - a > 0.015 && m - a < 0.09 && Math.abs(b - 2 * m + a) < 0.002) return [z, z - 0.12];
  }
  return null;
}
/** Flat roofs turn into gardens or white membranes; slopes keep to slate, zinc and dark solar tiles. */
const FLATS = ['#7f9a6a', '#e2e7e7', '#a8b6bd'].map((c) => new T.Color(c)),
  SLOPES = ['#3b4a5e', '#5d666c', '#7b868c'].map((c) => new T.Color(c)),
  shell = new T.Color();
/**
 * Brings the skin of a building to its generation: walls get clearer and take a hint of the colour of the age, roofs
 * are laid again with the materials of the time. The shape remains, so that a street keeps its history.
 */
export function reskin(m: Mesh, from: number, floor: number, gen: number, seed: number) {
  if (gen < SHOWS) return;
  const t = Math.min(0.78, (gen - 1) * 0.13),
    flat = FLATS[(gen + seed) % FLATS.length],
    pitch = SLOPES[(gen + seed) % SLOPES.length];
  shell.setHSL(eraHue(gen), 0.12, 0.88);
  for (let i = from; i < m.p.length; i += 3) {
    const [r, g, b] = [m.c[i], m.c[i + 1], m.c[i + 2]];
    // Lit panes stay lit, lawns and hedges stay green, the ground stays the ground.
    if (m.g[i / 3] > 0 || g > Math.max(r, b) * 1.12 || m.p[i + 1] - floor < 0.05) continue;
    // Doors and dark metalwork keep their contrast.
    if (r + g + b < 0.16) continue;
    const up = m.n[i + 1] > 0.3;
    if (up && m.p[i + 1] - floor < 0.16) continue;
    const to = up ? (m.n[i + 1] > 0.97 ? flat : pitch) : shell,
      // Streets keep their own colours, even in the age of robots.
      k = up ? t : Math.min(0.28, t * 0.5);
    m.c[i] = r + (to.r - r) * k;
    m.c[i + 1] = g + (to.g - g) * k;
    m.c[i + 2] = b + (to.b - b) * k;
  }
}
