/** The triumphal arch of a town that won something: one great vault, columns, reliefs, an attic and its bronze crown. */
import * as T from 'three';
import { rect } from './carve.ts';
import { rod } from './forge.ts';
import { Mason, sides } from './masonry.ts';
import type { Kit } from './models.ts';
import { smooth } from './sculpt.ts';

const STONE = '#efe6d2',
  TRIM = '#f8f1e0',
  SHADE = '#d8cdb6',
  BRONZE = '#5f8f7e',
  /** Half the width and the depth of the block, half the width of the passage, where its vault begins, top of the wall. */
  W = 0.7,
  D = 0.25,
  R = 0.27,
  SPRING = 0.55,
  TOP = 0.9;

/** Somebody carved in the stone, half out of the wall. `u`: along it; `arm`: raised or not. */
function carved(k: Kit, x: number, y: number, z: number, s: 1 | -1, h: number, arm: boolean) {
  const geo = (g: T.BufferGeometry, X: number, Y: number) => {
    g.userData.round = true;
    k.add(g.translate(x + X * s, y + Y, z), TRIM);
  };
  geo(new T.CylinderGeometry(h * 0.1, h * 0.17, h * 0.5, 8).scale(1, 1, 0.6), 0, h * 0.25);
  geo(new T.CylinderGeometry(h * 0.13, h * 0.1, h * 0.28, 8).scale(1, 1, 0.6), 0, h * 0.63);
  geo(new T.SphereGeometry(h * 0.085, 8, 6), 0, h * 0.88);
  const A: [number, number, number] = [x + s * h * 0.12, y + h * 0.72, z],
    B: [number, number, number] = [x + s * h * 0.27, y + h * (arm ? 0.98 : 0.5), z + (z > 0 ? 0.004 : -0.004)];
  rod(k, A, B, h * 0.035, TRIM, h * 0.03, 6);
  if (arm) rod(k, [B[0], y + h * 0.7, B[2]], [B[0], y + h * 1.25, B[2]], h * 0.014, TRIM, h * 0.014, 5);
}
export function triumph(k: Kit) {
  const m = new Mason(k, STONE, TRIM, SHADE);
  // Ground: rings of slabs around it, steps up to the passage.
  k.box(0, -1.2, 0, 1.96, 1.22, 1.96, '#cfcdc4');
  k.cyl(0, 0.02, 0, 0.95, 0.95, 0.008, '#d9d4c6', 48).cyl(0, 0.021, 0, 0.9, 0.9, 0.0085, '#c6bfae', 48);
  k.cyl(0, 0.022, 0, 0.87, 0.87, 0.009, '#d9d4c6', 48);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    k.box(Math.sin(a) * 0.86, 0.024, Math.cos(a) * 0.86, 0.006, 0.0075, 0.1, '#c6bfae', 0, a);
  }
  // The block, with the passage cut through it from front to back.
  const s = new T.Shape([
      new T.Vector2(-W, 0.03),
      new T.Vector2(-R, 0.03),
      ...Array.from(
        { length: 21 },
        (_, i) => new T.Vector2(-Math.cos((i / 20) * Math.PI) * R, SPRING + Math.sin((i / 20) * Math.PI) * R),
      ),
      new T.Vector2(R, 0.03),
      new T.Vector2(W, 0.03),
      new T.Vector2(W, TOP),
      new T.Vector2(-W, TOP),
    ]),
    g = new T.ExtrudeGeometry(s, { depth: D * 2, bevelEnabled: false });
  k.add(g.translate(0, 0, -D), STONE);
  // Coffers of the vault: rows of small squares sunk between ribs.
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    for (const z of [-0.16, 0, 0.16]) {
      const q = new T.BoxGeometry(0.07, 0.006, 0.1).rotateZ(a + Math.PI / 2);
      k.add(q.translate(Math.cos(a) * (R - 0.002), SPRING + Math.sin(a) * (R - 0.002), z), i % 2 ? TRIM : SHADE);
    }
  }
  const walls = sides(0, 0, W * 2, D * 2);
  for (const e of [-1, 1]) {
    const mid = (e * (W + R)) / 2,
      w = W - R;
    // Plinth of each pier, and the moulding its vault rests on.
    m.cornice(mid, 0, w, D * 2, 0.105, 0.03, 0.022);
    m.rise(rect(w + 0.04, D * 2 + 0.04, mid, 0), 0.028, 0.105, TRIM).lid(
      rect(w + 0.04, D * 2 + 0.04, mid, 0),
      0.105,
      TRIM,
    );
    k.box(e * (R - 0.004), SPRING - 0.028, 0, 0.02, 0.028, D * 2 + 0.02, TRIM);
  }
  for (const [on, l, side] of walls) {
    if (side % 2) {
      // The ends: a tall sunk panel under a garland.
      m.band(on, -0.15, 0.15, 0.19, 0.012, 0.01).band(on, -0.15, 0.15, 0.62, 0.012, 0.01);
      for (const u of [-0.15, 0.138]) m.band(on, u, u + 0.012, 0.19, 0.44, 0.01);
      const z = on(0, 0, 0),
        way = Math.sign(z[0]);
      for (let i = 0; i <= 10; i++) {
        const t = i / 10 - 0.5,
          p = on(t * 0.24, 0.5 - Math.cos(t * Math.PI) * 0.09 + 0.05, 0.008);
        const b = new T.SphereGeometry(0.015 + 0.006 * Math.cos(t * Math.PI), 7, 5);
        smooth(k, b.translate(p[0] + way * 0.002, p[1], p[2]), TRIM);
      }
      continue;
    }
    // Archivolt, its keystone, and the winged spandrels as raised panels.
    m.hood(on, 0, SPRING, R * 2, R, 0.05, TRIM, { out: 0.02 }).hood(
      on,
      0,
      SPRING,
      R * 2 + 0.1,
      R + 0.05,
      0.012,
      SHADE,
      { out: 0.028 },
    );
    m.plate(
      on,
      [
        [-0.028, SPRING + R - 0.02],
        [0.028, SPRING + R - 0.02],
        [0.042, TOP],
        [-0.042, TOP],
      ],
      0.045,
      TRIM,
    );
    const f = Math.sign(on(0, 0, 0.1)[2]) as 1 | -1;
    for (const e of [-1, 1]) {
      const u = e * ((W + R) / 2);
      // Two columns on their pedestal frame each relief.
      for (const d of [-0.15, 0.15]) {
        const [x, , z] = on(u + d, 0, 0.038);
        k.box(x, 0.028, z, 0.098, 0.13, 0.09, TRIM).box(x, 0.155, z, 0.108, 0.014, 0.1, SHADE);
        m.column(x, 0.169, z, 0.029, TOP - 0.169, TRIM, 18, 1.5);
      }
      // Frame, dark ground, three people in relief; a roundel above them.
      m.band(on, u - 0.098, u + 0.098, 0.2, 0.3, 0.004, SHADE);
      for (const y of [0.19, 0.5]) m.band(on, u - 0.106, u + 0.106, y, 0.012, 0.014);
      for (const d of [-0.106, 0.096]) m.band(on, u + d, u + d + 0.01, 0.2, 0.3, 0.014);
      for (let i = 0; i < 3; i++) {
        const [x, , z] = on(u + (i - 1) * 0.056, 0, 0.008);
        carved(k, x, 0.206, z, i === 2 ? -1 : 1, 0.2 + (i === 1 ? 0.035 : 0), i === 1);
      }
      const [cx, , cz] = on(u, 0, 0.006),
        disc = (r: number, t: number, c: string) => {
          const q = new T.CylinderGeometry(r, r, t, 28).rotateX(Math.PI / 2);
          k.add(q.translate(cx, 0.655, cz), c);
        };
      disc(0.07, 0.022, TRIM);
      disc(0.058, 0.026, SHADE);
      const head = new T.SphereGeometry(0.03, 10, 8).scale(0.85, 1.15, 0.6);
      smooth(k, head.translate(cx, 0.66, cz + f * 0.012), TRIM);
    }
    // Attic: an inscription in bronze between two framed panels.
    for (const [a, b] of [
      [-0.6, -0.4],
      [0.4, 0.6],
    ])
      for (let i = 0; i < 3; i++) {
        const [x, , z] = on(a + ((i + 0.5) * (b - a)) / 3, 0, -0.012);
        carved(k, x, 1.075, z, i % 2 ? -1 : 1, 0.12, false);
      }
    const face = walls[side][0];
    m.band(face, -0.345, 0.345, 1.075, 0.14, 0.002, SHADE, -0.012);
    for (const [y, half] of [
      [1.182, 0.2],
      [1.145, 0.3],
      [1.108, 0.26],
    ])
      for (let i = 0, u = -half; u < half; i++) {
        // Words cut in the stone, too far to read, never too far to be seen.
        const w = 0.03 + ((i * 7) % 5) * 0.013,
          end = Math.min(half, u + w);
        for (let q = u; q < end - 0.004; q += 0.0105) m.band(face, q, q + 0.0068, y, 0.02, 0.0025, '#a9803a', -0.01);
        u = end + 0.013;
      }
    // Blocks under the cornice.
    for (let i = 0; i < 35; i++) {
      const u = -l / 2 + ((i + 0.5) * l) / 35;
      m.band(on, u - 0.011, u + 0.011, TOP + 0.092, 0.018, 0.034);
    }
  }
  // Entablature over the columns, attic, crowning cornice.
  const top = rect(W * 2 + 0.17, D * 2 + 0.17);
  m.rise(top, TOP, TOP + 0.09, STONE).lid([...top].reverse(), TOP, TRIM);
  k.box(0, TOP + 0.03, 0, W * 2 + 0.182, 0.008, D * 2 + 0.182, TRIM);
  m.cornice(0, 0, W * 2 + 0.17, D * 2 + 0.17, TOP + 0.108, 0.036, 0.034);
  m.lid(rect(W * 2 + 0.238, D * 2 + 0.238), TOP + 0.144, TRIM);
  k.box(0, TOP + 0.144, 0, W * 2 - 0.03, 0.2, D * 2 - 0.03, STONE);
  m.cornice(0, 0, W * 2 - 0.03, D * 2 - 0.03, TOP + 0.33, 0.03, 0.03);
  m.lid(rect(W * 2 + 0.03, D * 2 + 0.03), TOP + 0.36, TRIM);
  // Crown of laurel on its base: two branches of leaves, tied at the foot.
  const y = TOP + 0.36;
  k.box(0, y, 0, 0.46, 0.05, 0.24, STONE).box(0, y + 0.05, 0, 0.5, 0.014, 0.28, TRIM);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + e * (0.12 + (i / 12) * 2.72),
        [cx, cy] = [Math.cos(a) * 0.14, y + 0.225 + Math.sin(a) * 0.15];
      for (const o of [-1, 1]) {
        const leaf = new T.SphereGeometry(1, 7, 5).scale(0.032, 0.0125, 0.011);
        leaf.rotateZ(a + e * (Math.PI / 2) + o * 0.55);
        leaf.translate(cx + Math.cos(a) * o * 0.017, cy + Math.sin(a) * o * 0.017, 0);
        smooth(k, leaf, BRONZE);
      }
    }
    // Eagles would be too much: two standards with their pennants.
    rod(k, [e * 0.2, y + 0.06, 0], [e * 0.2, y + 0.4, 0], 0.006, BRONZE, 0.005, 10);
    smooth(k, new T.SphereGeometry(0.013, 10, 8).translate(e * 0.2, y + 0.41, 0), BRONZE);
  }
  const ring = new T.TorusGeometry(0.145, 0.007, 8, 40);
  smooth(k, ring.translate(0, y + 0.225, 0), BRONZE);
  // Bollards and their chains keep the wheels away, a lamp at each corner.
  for (let i = 0; i < 4; i++) {
    const at = (t: number): [number, number] => {
      const a = Math.PI / 4 + (i * Math.PI) / 2 + t;
      return [Math.sin(a) * 0.83, Math.cos(a) * 0.83];
    };
    for (const t of [-0.42, -0.14, 0.14, 0.42]) {
      const [x, z] = at(t);
      k.cyl(x, 0.03, z, 0.013, 0.011, 0.06, SHADE, 12);
      smooth(k, new T.SphereGeometry(0.014, 10, 7).translate(x, 0.096, z), SHADE);
      if (t > 0.3) continue;
      const [X, Z] = at(t + 0.28);
      let last: [number, number, number] = [x, 0.082, z];
      for (let q = 1; q <= 6; q++) {
        const v = q / 6,
          next: [number, number, number] = [x + (X - x) * v, 0.082 - Math.sin(v * Math.PI) * 0.026, z + (Z - z) * v];
        rod(k, last, next, 0.0026, '#4a4f55', 0.0026, 5);
        last = next;
      }
    }
    k.lantern(
      ...([
        Math.sin(Math.PI / 4 + (i * Math.PI) / 2) * 1.22,
        Math.cos(Math.PI / 4 + (i * Math.PI) / 2) * 1.22,
        0.4,
      ] as const),
    );
  }
}
