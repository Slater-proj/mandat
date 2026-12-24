/**
 * What time and money add to a building: wings of a public service, then the marks of its generation. Every age has its
 * own light and its own shapes, drawn from its number alone: they never stop changing.
 */

import type { BuildingDTO } from '@mandat/shared';
import { eraHue } from '@mandat/shared';
import * as T from 'three';
import type { Raw } from './build.ts';
import type { Kit } from './models.ts';

const hex = (h: number, s: number, l: number) => `#${new T.Color().setHSL(h, s, l).getHexString()}`;
const light = (gen: number) => hex(eraHue(gen), 0.75, 0.62);
/** A strip of light seen by day: frosted glass, not neon. It only shines after dark. */
const OFF = '#a9b2b0';
/** Above this generation, a building shows its age of technology. */
const SHOWS = 2;

/** Added on the plot of a public building of `n` cells: wings behind, equipment around. */
export function annex(k: Kit, ext: number, gen: number, n: number) {
  const e = n / 2 - 0.13;
  for (let i = 0; i < ext; i++) {
    // Along the back fence, one after the other.
    const w = Math.min(0.62, n * 0.3),
      h = 0.3 + 0.1 * (n > 1 ? 1 : 0) + i * 0.06,
      x = (i - 1) * (n / 3.1),
      z = -n / 2 + 0.16;
    k.box(x, 0, z, w, h, 0.26, ['#e8e2d4', '#d9dde0', '#e6d3bd'][i])
      .windows(
        x,
        0.06,
        z,
        w,
        0.26,
        h > 0.4 ? 2 : 1,
        h > 0.4 ? h / 2.3 : h * 0.8,
        Math.max(2, Math.round(w * 7)),
        2,
        '#48607a',
        0.52,
      )
      .box(x, h, z, w + 0.02, 0.025, 0.28, '#7b848a')
      .box(x + w * 0.2, h + 0.025, z, 0.08, 0.05, 0.08, '#aab2b6');
  }
  if (gen < SHOWS) return;
  const L = light(gen),
    big = Math.min(1, (gen - 1) / 6);
  // Lit studs along the pavement.
  for (const s of [-1, 1]) {
    k.box(s * (n / 2 - 0.03), 0.02, 0, 0.012, 0.012, n * 0.86, OFF, 0.9);
    k.box(0, 0.02, s * (n / 2 - 0.03), n * 0.86, 0.012, 0.012, OFF, 0.9);
  }
  for (const s of [-1, 1]) {
    const h = 0.42 + big * 0.5;
    k.cyl(s * e, 0, e, 0.022, 0.009, h, '#eef1f2', 8).cyl(s * e, h, e, 0.03, 0.03, 0.05, L, 8, 1);
  }
  if (gen < 4) return;
  // The emblem stands on its own mast, in the corner of the plot.
  const h = 0.62 + big * 0.35 + n * 0.08;
  k.cyl(-e, 0, -n / 2 + 0.13, 0.024, 0.012, h, '#eef1f2', 8);
  emblem(k, gen, 0.13, h, -e, -n / 2 + 0.13);
}
/** The emblem of an age, on top of its mast: ring, sails, lens, spiral, cluster. */
function emblem(k: Kit, gen: number, r: number, y: number, X: number, Z: number) {
  const L = light(gen),
    W = '#f2f5f6',
    many = 3 + (gen % 4);
  switch (gen % 5) {
    case 0: {
      const g = new T.TorusGeometry(r, 0.014, 6, 24);
      g.rotateX(Math.PI / 2);
      g.translate(X, y, Z);
      k.add(g, L, 0.9);
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2;
        k.box(X + Math.sin(a) * r * 0.5, y - 0.004, Z + Math.cos(a) * r * 0.5, 0.008, 0.008, r, W, 0, a);
      }
      break;
    }
    case 1:
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2,
          g = new T.CylinderGeometry(0.004, 0.045, 0.24, 3);
        g.scale(1, 1, 0.16);
        g.rotateX(0.35);
        g.rotateY(a);
        g.translate(X + Math.sin(a) * r * 0.5, y + 0.08, Z + Math.cos(a) * r * 0.5);
        k.add(g, i % 2 ? W : L, i % 2 ? 0 : 0.7);
      }
      break;
    case 2: {
      const g = new T.SphereGeometry(r, 16, 8);
      g.scale(1, 0.28, 1);
      g.translate(X, y, Z);
      k.add(g, W).cyl(X, y - 0.01, Z, r * 1.04, r * 1.04, 0.014, L, 20, 0.9);
      break;
    }
    case 3:
      for (let i = 0; i < 14; i++) {
        const a = i * 0.75,
          q = r * (0.25 + i * 0.05);
        k.box(
          X + Math.sin(a) * q,
          y - 0.2 + i * 0.02,
          Z + Math.cos(a) * q,
          0.06,
          0.01,
          0.035,
          i % 3 ? W : L,
          i % 3 ? 0 : 0.9,
          a,
        );
      }
      break;
    default:
      for (let i = 0; i < many + 3; i++) {
        const a = i * 2.399,
          q = r * 0.2 * Math.sqrt(i),
          g = new T.IcosahedronGeometry(0.022 + (i % 3) * 0.012, 1);
        g.translate(X + Math.sin(a) * q * 1.6, y + ((i * 7) % 5) * 0.022, Z + Math.cos(a) * q * 1.6);
        k.add(g, i % 2 ? W : L, i % 2 ? 0 : 0.85);
      }
  }
}
/** Same thing on homes, shops and workshops, which are drawn one by one. `from`: first
 * corner of the building in `k.p`; whatever is added hangs on its real walls and stands on its real roof. */
export function renewed(k: Raw, b: BuildingDTO, from: number) {
  const front = k.back(from, true),
    on = (x: number, z: number) => k.deck(from, x, z);
  if (b.ext && b.lv === 1) {
    // Conservatory on the garden side, then a room over it.
    k.box(-0.25, 0.02, -0.4, 0.3, 0.15, 0.14, '#cfe3ea', { win: { k: 3, u: 4, v: 1 }, top: '#e9f1f3' });
    if (b.ext > 1) k.box(0.26, 0.02, -0.4, 0.26, 0.24, 0.14, '#e8dcc4', { win: { k: 1, u: 2, v: 1 }, top: '#8a765c' });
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
  const L = light(b.gen);
  if (b.lv > 1) {
    // Lines of light down the corners, and something alive on the roof.
    if (front && front.y1 - front.y0 > 0.25)
      for (const x of [front.x0, front.x1])
        k.box(x, Math.max(0.05, front.y0), front.z + 0.004, 0.012, front.y1 - Math.max(0.05, front.y0), 0.012, L, {
          glow: 0.9,
        });
    if (b.gen > 2)
      for (let i = 0; i < 4; i++) {
        const x = -0.24 + i * 0.16,
          y = on(x, 0.12);
        if (y > 0.3) k.box(x, y - 0.004, 0.12, 0.1, 0.05 + (i % 2) * 0.04, 0.1, i % 2 ? '#6d9a58' : '#86ad63');
      }
    const top = on(0, 0.02);
    if (b.gen > 3 && top > 0.3)
      k.box(0, top, 0.02, 0.018, 0.22 + (b.g % 5) * 0.05, 0.018, '#eef1f2').box(
        0,
        top + 0.22 + (b.g % 5) * 0.05,
        0.02,
        0.05,
        0.03,
        0.05,
        L,
        { glow: 1 },
      );
  } else {
    // A charging post and a thread of light along the fence.
    k.box(0.44, 0.02, 0.4, 0.028, 0.12, 0.028, '#eef1f2').box(0.44, 0.11, 0.416, 0.02, 0.02, 0.006, L, { glow: 1 });
    k.box(0, 0.021, 0.485, 0.8, 0.008, 0.008, OFF, { glow: 0.8 });
    if (b.gen > 3)
      k.box(-0.43, 0.02, 0.38, 0.05, 0.3, 0.05, '#e6eaeb').box(-0.43, 0.32, 0.38, 0.12, 0.012, 0.12, L, { glow: 0.7 });
  }
}
/** Vertices of what was just drawn, whoever drew it. */
interface Mesh {
  p: number[];
  n: number[];
  c: number[];
  g: number[];
}
const ROOFS = ['#27456b', '#6f9a58', '#e6ecee', '#2c5a5e', '#a8b6bd'].map((c) => new T.Color(c)),
  shell = new T.Color();
/**
 * Brings the skin of a building to its generation: walls get clearer and take a hint of the colour of the age, roofs
 * turn into solar tiles, gardens or white membranes. The shape remains, so that a street keeps its history.
 */
export function reskin(m: Mesh, from: number, floor: number, gen: number, seed: number) {
  if (gen < SHOWS) return;
  const t = Math.min(0.78, (gen - 1) * 0.13),
    roof = ROOFS[(gen + seed) % ROOFS.length];
  shell.setHSL(eraHue(gen), 0.25, 0.9);
  for (let i = from; i < m.p.length; i += 3) {
    const [r, g, b] = [m.c[i], m.c[i + 1], m.c[i + 2]];
    // Lit panes stay lit, lawns and hedges stay green, the ground stays the ground.
    if (m.g[i / 3] > 0 || g > Math.max(r, b) * 1.12 || m.p[i + 1] - floor < 0.05) continue;
    // Doors and dark metalwork keep their contrast.
    if (r + g + b < 0.16) continue;
    const up = m.n[i + 1] > 0.3;
    if (up && m.p[i + 1] - floor < 0.16) continue;
    const to = up ? roof : shell,
      // Streets keep their own colours, even in the age of robots.
      k = up ? t : Math.min(0.28, t * 0.5);
    m.c[i] = r + (to.r - r) * k;
    m.c[i + 1] = g + (to.g - g) * k;
    m.c[i + 2] = b + (to.b - b) * k;
  }
}
/** Vehicle of the ages to come: a closed shell without a driver, a band of light instead of headlamps. */
export function pod(k: Kit) {
  const g = new T.SphereGeometry(0.5, 16, 10);
  g.scale(0.14, 0.12, 0.29);
  g.translate(0, 0.062, 0);
  k.add(g, '#ffffff');
  const c = new T.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  c.scale(0.118, 0.115, 0.21);
  c.translate(0, 0.073, 0.012);
  k.add(c, '#1e2a34');
  k.box(0, 0.012, 0, 0.09, 0.016, 0.2, '#2b2f35')
    .box(0, 0.056, 0.139, 0.075, 0.009, 0.012, '#dff6ff', 1)
    .box(0, 0.056, -0.139, 0.075, 0.009, 0.012, '#ff4b3e', 0.9);
  return k;
}
