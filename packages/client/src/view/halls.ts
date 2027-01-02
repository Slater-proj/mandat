/** Town halls, as each mayor wants theirs: six shapes, eight stones, eight roofs, and what stands on the square. */
import { CABIN, HALL_ROOFS, HALL_WALLS, hallLook } from '@mandat/shared';
import * as T from 'three';
import { flat, type P2, type P3, type Paint, rect, ring, type Wall } from './carve.ts';
import { type Head, Mason, sides } from './masonry.ts';
import type { Kit } from './models.ts';

/** Flower beds, from the heart to the rim. */
const BLOOMS = ['#f4efe2', '#f2c84b', '#d9566a'];

const TRIM = '#fbf5e6',
  GLASS = '#48607a';
/** A mast with its ball, and a cloth caught in the wind: waves that grow away from the mast, the same on both faces. */
const flag = (k: Kit, x: number, y: number, z: number) => {
  k.cyl(x, y, z, 0.008, 0.005, 0.37, '#e4e6e6', 12).add(
    new T.SphereGeometry(0.011, 12, 8).translate(x, y + 0.375, z),
    '#d9a53a',
  );
  const N = 5,
    wide = 0.06,
    at = (u: number) => {
      const s = u / 0.18;
      return [x + 0.006 + u * 0.97, y + 0.345 - s * s * 0.012, z + Math.sin(u * 46) * 0.017 * Math.min(1, s * 1.6)];
    };
  ['#2747a0', '#ffffff', '#d8362f'].forEach((c, i) => {
    const p: number[] = [],
      n: number[] = [];
    for (let j = 0; j < N; j++) {
      const [a, b] = [at((i + j / N) * wide), at((i + (j + 1) / N) * wide)],
        l = Math.hypot(b[0] - a[0], b[2] - a[2]),
        side = [-(b[2] - a[2]) / l, 0, (b[0] - a[0]) / l],
        [A, B, C, D] = [a, b, [b[0], b[1] - 0.12, b[2]], [a[0], a[1] - 0.12, a[2]]];
      for (const s of [1, -1])
        for (const q of s > 0 ? [A, D, C, A, C, B] : [A, C, D, A, B, C]) {
          p.push(q[0] + side[0] * s * 0.0008, q[1], q[2] + side[2] * s * 0.0008);
          n.push(side[0] * s, 0, side[2] * s);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.userData.round = true;
    k.add(g, c);
  });
};
/** The founder of the town in bronze, coat to the knees, a plan rolled in one hand, the other showing where it all goes. */
const founder = (k: Kit, x: number, y: number, z: number, c: string) => {
  const limb = (a: [number, number, number], b: [number, number, number], r0: number, r1: number) => {
      const A = new T.Vector3(...a),
        d = new T.Vector3(...b).sub(A),
        g = new T.CylinderGeometry(r1, r0, d.length(), 12);
      g.translate(0, d.length() / 2, 0);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
      k.add(g.translate(x + a[0], y + a[1], z + a[2]), c);
    },
    ball = (u: number, v: number, w: number, r: number, sy = 1) =>
      k.add(new T.SphereGeometry(r, 14, 10).scale(1, sy, 1).translate(x + u, y + v, z + w), c);
  for (const s of [-1, 1]) {
    limb([s * 0.014, 0.004, s * 0.006], [s * 0.012, 0.09, 0], 0.0085, 0.012);
    k.box(x + s * 0.014, y, z + s * 0.006 + 0.006, 0.013, 0.008, 0.03, c);
  }
  // Coat, chest, shoulders, collar, head and hat.
  limb([0, 0.062, 0], [0, 0.128, 0], 0.031, 0.0215);
  limb([0, 0.124, 0], [0, 0.182, 0], 0.0215, 0.0285);
  for (const s of [-1, 1]) ball(s * 0.0245, 0.18, 0, 0.0115);
  ball(0, 0.183, 0, 0.026, 0.42);
  limb([0, 0.186, 0], [0, 0.203, 0.001], 0.0105, 0.009);
  ball(0, 0.216, 0.002, 0.0145, 1.2);
  k.cyl(x, y + 0.224, z + 0.001, 0.022, 0.0215, 0.003, c, 16).cyl(
    x,
    y + 0.226,
    z + 0.001,
    0.0145,
    0.0125,
    0.016,
    c,
    14,
  );
  limb([0.029, 0.178, 0], [0.056, 0.168, 0.026], 0.0092, 0.0078);
  limb([0.056, 0.168, 0.026], [0.074, 0.182, 0.062], 0.0076, 0.0056);
  ball(0.0755, 0.183, 0.065, 0.0068);
  limb([-0.03, 0.178, 0], [-0.038, 0.132, 0.004], 0.0092, 0.0078);
  limb([-0.038, 0.132, 0.004], [-0.026, 0.112, 0.034], 0.0076, 0.006);
  limb([-0.044, 0.108, 0.036], [-0.006, 0.116, 0.036], 0.0052, 0.0052);
};
/** What the stones and the roofs a mayor may choose are made of: the same order as in evolve.ts. */
const WALL_OF = [5, 5, 3, 5, 8, 8, 8, 5],
  ROOF_OF = [2, 1, 2, 2, 1, 1, 2, 2];
export function hall(k: Kit, look: number, regime: number) {
  const { shape, wall, roof, yard } = hallLook(look),
    W: Paint = [HALL_WALLS[wall], WALL_OF[wall]],
    R: Paint = [HALL_ROOFS[roof], ROOF_OF[roof]],
    m = new Mason(k, W, [wall === 0 || wall === 5 ? '#d8ccb2' : TRIM, 8], R),
    // Domes and thin slabs are of sheet metal or concrete, whatever the slopes are covered with.
    SHEET: Paint = [HALL_ROOFS[roof], 0],
    BASE: Paint = ['#b0a999', 5];
  k.box(0, -1.2, 0, 1.96, 1.22, 1.96, '#d9d4c6');
  const block = m.block.bind(m);
  switch (shape) {
    case 1: {
      // Belfry of the north: stepped gables, an arcade, and one tall tower with its bells.
      const [x, z, w, d, h] = [0.16, -0.28, 1.26, 0.72, 0.68];
      m.rise(rect(w + 0.03, d + 0.03, x, z), 0.01, 0.09, BASE).rise(rect(w, d, x, z), 0.09, h, W);
      for (const [on, l, s] of sides(x, z, w, d)) {
        const n = Math.round(l / 0.155);
        m.row(on, l - 0.06, n, 0.12, 0.084, 0.2, 'arch', (u) => s === 0 && Math.abs(u) < 0.09).row(
          on,
          l - 0.06,
          n,
          0.42,
          0.074,
          0.18,
          'cap',
        );
        m.band(on, -l / 2, l / 2, 0.365, 0.02, 0.014).band(on, -l / 2, l / 2, h - 0.026, 0.026, 0.02);
      }
      m.door(flat(x, z + d / 2), 0, 0.09, 0.13, 0.24).steps(x, z + d / 2 + 0.1, 0.22, 0.09, 4);
      // Steep roof between two gables that climb in steps, each step under its stone.
      const top = 0.5,
        [a, b] = [w / 2, d / 2];
      for (const s of [1, -1])
        m.face(
          (
            [
              [-a, h, s * (b + 0.035)],
              [a, h, s * (b + 0.035)],
              [a, h + top, 0],
              [-a, h + top, 0],
            ] as const
          ).map(([X, Y, Z]): P3 => [x + X * s, Y, z + Z]),
          R,
        );
      m.bar([x - a, h + top, z], [x + a, h + top, z], 0.018, '#6f7a80');
      const stairs = (on: Wall, l: number, H: number, n: number, t: number, out: number) => {
        for (let i = 0; i < n; i++) {
          const e = (l / 2) * (1 - i / n);
          m.band(on, -e, e, h + (H * i) / n, H / n, t, W, out).band(
            on,
            -e - 0.008,
            e + 0.008,
            h + (H * (i + 1)) / n,
            0.014,
            t + 0.016,
            m.trim,
            out - 0.008,
          );
        }
      };
      for (const s of [1, 3]) {
        const on = flat(x + (s === 1 ? a : -a), z, (s * Math.PI) / 2);
        stairs(on, d + 0.05, top + 0.08, 8, 0.05, -0.05);
        for (const u of [-0.11, 0.11]) m.window(on, u, h + 0.06, 0.07, 0.15, 'arch', 0.001);
      }
      for (const u of [-0.36, 0.05, 0.42]) {
        const on = flat(x + u, z + b);
        // Dormers with gables of their own, flush with the wall below.
        m.rise(rect(0.23, 0.4, x + u, z + b - 0.199), h - 0.02, h + 0.17, W);
        stairs(flat(x + u, z + b, 0), 0.23, 0.26, 5, 0.03, -0.028);
        m.face(
          [on(-0.115, h + 0.17, 0), on(0, h + 0.27, 0), on(0, h + 0.27, -0.34), on(-0.115, h + 0.17, -0.34)].reverse(),
          R,
        ).face(
          [on(0.115, h + 0.17, -0.34), on(0, h + 0.27, -0.34), on(0, h + 0.27, 0), on(0.115, h + 0.17, 0)].reverse(),
          R,
        );
        m.window(on, 0, h + 0.02, 0.075, 0.14, 'arch', 0.003);
      }
      for (const u of [-0.18, 0.24]) m.chimney(x + u, h + 0.28, z - 0.13, 0.32, 3);
      // The belfry: buttresses, slits, clock, bells behind louvres, a gallery and its corner turrets, then the spire.
      const [tx, tz, t, th] = [-0.64, -0.12, 0.36, 1.52];
      m.rise(rect(t + 0.05, t + 0.05, tx, tz), 0.01, 0.16, BASE).rise(rect(t, t, tx, tz), 0.16, th, W);
      for (const [on, , s] of sides(tx, tz, t, t)) {
        for (const e of [-1, 1])
          m.band(on, e * (t / 2) - (e > 0 ? 0.052 : 0), e * (t / 2) + (e > 0 ? 0 : 0.052), 0.16, th - 0.2, 0.022, W);
        if (s) m.window(on, 0, 0.24, 0.05, 0.16, 'arch');
        else m.door(on, 0, 0.09, 0.12, 0.23);
        m.window(on, 0, 0.56, 0.05, 0.16, 'arch')
          .band(on, -t / 2, t / 2, 0.46, 0.02, 0.028)
          .band(on, -t / 2, t / 2, 0.8, 0.02, 0.028);
        m.clock(on, 0, 0.955, 0.094);
        for (const u of [-0.062, 0.062]) {
          m.arch(on, u, 1.12, 0.085, 0.28, '#2c2f33', { out: 0.003 }).hood(on, u, 1.12, 0.085, 0.28, 0.016, m.trim, {
            out: 0.02,
          });
          for (let i = 0; i < 6; i++) m.band(on, u - 0.04, u + 0.04, 1.135 + i * 0.034, 0.009, 0.013, '#7b6a55');
        }
      }
      m.cornice(tx, tz, t, t, th, 0.06, 0.05);
      for (const [on] of sides(tx, tz, t + 0.06, t + 0.06)) m.balusters(on, t + 0.08, th + 0.06, 0.075, -0.012);
      for (const s of [-1, 1])
        for (const e of [-1, 1]) {
          const [X, Z] = [tx + s * 0.2, tz + e * 0.2];
          m.spin(
            X,
            th - 0.09,
            Z,
            [
              [0.012, 0],
              [0.036, 0.07],
              [0.036, 0.23],
              [0.044, 0.24],
            ],
            W,
            12,
          );
          m.cone(X, th + 0.15, Z, 0.042, 0.17);
        }
      m.rise(ring(0.145, 8, tx, tz, Math.PI / 8), th + 0.06, th + 0.26, W);
      for (let i = 0; i < 8; i++) m.window(flat(tx, tz, (i * Math.PI) / 4), 0, th + 0.1, 0.045, 0.12, 'arch', 0.134);
      m.spire((r) => ring(r, 8, tx, tz, Math.PI / 8), tx, th + 0.26, tz, 0.165, 0.62);
      flag(k, tx, th + 0.92, tz);
      break;
    }
    case 2: {
      // Castle: a tall house under a steep roof, round towers at its corners, a gatehouse in the middle.
      const [z, w, d, h] = [-0.27, 1.18, 0.7, 0.72];
      const top = block(
        0,
        z,
        w,
        d,
        h,
        [
          [0.15, 0.07, 0.19, 'cap'],
          [0.45, 0.07, 0.2, 'gable'],
        ],
        0.165,
        (s, u) => s === 0 && Math.abs(u) < 0.2,
      );
      m.hipped(0, top, z, w, d, 0.56, 0.03);
      for (const [on, l, s] of sides(0, z, w, d)) {
        if (s % 2) continue;
        for (const e of [-0.44, -0.29, 0.29, 0.44])
          if (Math.abs(e) < l / 2) m.dormer(on, e, top - 0.01, 0.105, 0.17, 0.005, 0.22);
      }
      for (const u of [-0.3, 0.3]) m.chimney(u, top + 0.24, z - 0.06, 0.48, 4, true, W);
      // Towers: windows that follow the wall, a gallery on corbels, a pointed roof.
      for (const [x, tz, th] of [
        [-0.65, 0.09, 0.98],
        [0.65, 0.09, 0.98],
        [-0.65, -0.64, 0.86],
        [0.65, -0.64, 0.86],
      ]) {
        m.spin(
          x,
          0.01,
          tz,
          [
            [0.19, 0],
            [0.165, 0.13],
            [0.165, th - 0.1],
          ],
          W,
          32,
        );
        for (let i = 0; i < 16; i++) {
          const on = flat(x, tz, (i / 16) * 6.2832);
          m.band(on, -0.013, 0.013, th - 0.16, 0.07, 0.03, m.trim, 0.16);
        }
        m.spin(
          x,
          th - 0.1,
          tz,
          [
            [0.165, 0],
            [0.196, 0.012],
            [0.196, 0.13],
            [0.206, 0.135],
            [0.206, 0.155],
            [0.15, 0.156],
          ],
          W,
          32,
        );
        for (let i = 0; i < 12; i++) {
          const a = ((i + 0.5) / 12) * 6.2832;
          m.band(flat(x, tz, a), -0.014, 0.014, th - 0.055, 0.045, 0.004, '#3b4046', 0.193);
        }
        const out = Math.atan2(x, tz - z);
        for (const [i, y] of [
          [0, 0.24],
          [0, 0.56],
          [1, 0.4],
          [-1, 0.4],
        ])
          m.window(flat(x, tz, out + i * 0.95), 0, y, 0.046, 0.13, 'arch', 0.1645);
        m.cone(x, th + 0.055, tz, 0.185, 0.5);
      }
      // Gatehouse.
      const gz = 0.11;
      m.rise(rect(0.36, 0.16, 0, gz), 0.01, 0.94, W);
      const on = flat(0, gz + 0.08);
      m.door(on, 0, 0.05, 0.16, 0.27)
        .window(on, -0.075, 0.42, 0.075, 0.2, 'arch')
        .window(on, 0.075, 0.42, 0.075, 0.2, 'arch')
        .clock(on, 0, 0.79, 0.08);
      m.quoins(on, 0.36, 0.05, 0.94)
        .band(on, -0.18, 0.18, 0.36, 0.022, 0.02)
        .cornice(0, gz, 0.36, 0.16, 0.94, 0.04, 0.03);
      m.spire((r) => rect(r * 2.2, r * 1.7, 0, gz - 0.03), 0, 0.98, gz - 0.03, 0.165, 0.44);
      m.steps(0, gz + 0.16, 0.24, 0.05, 3);
      flag(k, 0, 1.42, gz - 0.03);
      break;
    }
    case 3: {
      // Capitol: a wide portico, wings behind pilasters, a ribbed dome on its ring of columns.
      const [z, w, d, h] = [-0.27, 1.52, 0.74, 0.72];
      m.rise(rect(w + 0.14, d + 0.14, 0, z), 0.01, 0.12, BASE).rise(rect(w, d, 0, z), 0.12, h, W);
      for (const [on, l, s] of sides(0, z, w, d)) {
        const n = Math.round(l / 0.15),
          mid = (u: number) => s === 0 && Math.abs(u) < 0.38;
        m.row(on, l - 0.05, n, 0.18, 0.066, 0.2, 'gable', mid).row(on, l - 0.05, n, 0.5, 0.066, 0.13, 'cap', mid);
        for (let i = 0; i <= n; i++) {
          const u = (i / n - 0.5) * (l - 0.05);
          if (mid(u)) continue;
          m.band(on, u - 0.017, u + 0.017, 0.12, h - 0.14, 0.018).band(on, u - 0.025, u + 0.025, h - 0.05, 0.03, 0.026);
        }
      }
      m.cornice(0, z, w, d, h, 0.07, 0.05);
      m.lid(rect(w, d, 0, z), h + 0.071, ['#cfcdc4', 6]);
      for (const [on, l] of sides(0, z, w, d)) m.balusters(on, l, h + 0.07, 0.075, -0.02);
      // Portico: six columns, a pediment with its relief, doors behind.
      const front = z + d / 2;
      m.rise(rect(0.8, 0.26, 0, front + 0.13), 0.01, 0.12, m.trim);
      for (let i = 0; i < 6; i++) m.column(-0.34 + i * 0.136, 0.12, front + 0.21, 0.027, h - 0.12, m.trim, 16);
      m.door(flat(0, front), 0, 0.12, 0.12, 0.28);
      for (const u of [-0.22, 0.22]) m.window(flat(0, front), u, 0.16, 0.07, 0.24, 'arch');
      m.row(flat(0, front), 0.6, 4, 0.5, 0.06, 0.13, 'cap');
      m.cornice(0, front + 0.12, 0.78, 0.26, h, 0.07, 0.035);
      const ped = flat(0, front + 0.25);
      m.plate(
        ped,
        [
          [-0.42, h + 0.07],
          [0.42, h + 0.07],
          [0, h + 0.27],
        ],
        0.02,
        m.trim,
      ).plate(
        ped,
        [
          [-0.32, h + 0.09],
          [0.32, h + 0.09],
          [0, h + 0.235],
        ],
        0.004,
        W,
        0,
        0.02,
      );
      m.clock(ped, 0, h + 0.14, 0.04, 0.022);
      for (const s of [-1, 1]) {
        const p = (u: number, Y: number, o: number): P3 => [u * s, Y, front + o],
          q = [p(0.43, h + 0.065, 0.285), p(0.43, h + 0.065, -0.1), p(0, h + 0.285, -0.1), p(0, h + 0.285, 0.285)];
        m.face(s > 0 ? q : q.reverse(), R);
      }
      m.steps(0, front + 0.26, 0.84, 0.12, 5);
      // Drum, columns, dome, ribs, lantern.
      const y = h + 0.07;
      m.spin(
        0,
        y,
        z,
        [
          [0.36, 0],
          [0.36, 0.1],
          [0.34, 0.11],
        ],
        m.trim,
        36,
      ).spin(
        0,
        y + 0.1,
        z,
        [
          [0.255, 0],
          [0.255, 0.27],
        ],
        W,
        36,
      );
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.2832;
        m.column(Math.sin(a) * 0.305, y + 0.1, z + Math.cos(a) * 0.305, 0.0165, 0.25, m.trim, 10);
        m.window(flat(0, z, a + Math.PI / 16), 0, y + 0.15, 0.052, 0.15, 'arch', 0.2535);
      }
      m.spin(
        0,
        y + 0.35,
        z,
        [
          [0.25, 0],
          [0.34, 0.001],
          [0.345, 0.03],
          [0.36, 0.045],
          [0.29, 0.05],
          [0.285, 0.12],
        ],
        m.trim,
        36,
      );
      const D = 0.28,
        arc = (r: number): P2[] =>
          Array.from(
            { length: 13 },
            (_, i): P2 => [Math.max(0.05, Math.cos((i / 12) * 1.4) * r), Math.sin((i / 12) * 1.4) * r * 1.16],
          );
      m.spin(0, y + 0.46, z, arc(D), SHEET, 40);
      const rib = arc(D + 0.005);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.2832;
        for (let j = 0; j < 12; j++)
          m.bar(
            [Math.sin(a) * rib[j][0], y + 0.46 + rib[j][1], z + Math.cos(a) * rib[j][0]],
            [Math.sin(a) * rib[j + 1][0], y + 0.46 + rib[j + 1][1], z + Math.cos(a) * rib[j + 1][0]],
            0.012,
            m.trim,
          );
      }
      const L = y + 0.46 + rib[12][1] - 0.01;
      m.spin(
        0,
        L,
        z,
        [
          [0.07, 0],
          [0.07, 0.025],
          [0.036, 0.026],
          [0.036, 0.13],
        ],
        m.trim,
        20,
      );
      for (let i = 0; i < 8; i++)
        m.column(
          Math.sin((i / 8) * 6.2832) * 0.054,
          L + 0.025,
          z + Math.cos((i / 8) * 6.2832) * 0.054,
          0.007,
          0.1,
          m.trim,
          8,
        );
      m.spin(
        0,
        L + 0.125,
        z,
        [
          [0.036, 0],
          [0.068, 0.001],
          [0.068, 0.014],
          [0.055, 0.03],
          [0.034, 0.056],
          [0.006, 0.075],
        ],
        R,
        20,
      );
      flag(k, 0, L + 0.19, z);
      break;
    }
    case 4: {
      // Modern: glass behind stone fins, a roof that floats over it, a planted terrace, a slender clock tower.
      const [x, z, w, d, h] = [-0.12, -0.27, 1.26, 0.72, 0.94],
        CONC: Paint = ['#d5d6d2', 8],
        WOOD: Paint = ['#b98a5a', 4],
        DARK = '#3b444b';
      m.rise(rect(1.7, 1.04, 0, -0.23), 0.01, 0.05, ['#cfcdc4', 6]);
      m.rise(rect(w, d, x, z), 0.05, h, '#7f97a6', { win: { k: 5, w: 0.105, h: 0.297 }, top: CONC });
      for (const [on, l, s] of sides(x, z, w, d)) {
        const n = Math.round(l / 0.21);
        for (let i = 0; i <= n; i++) {
          const u = (i / n - 0.5) * (l + 0.02);
          if (s === 0 && Math.abs(u - 0.08) < 0.2) m.band(on, u - 0.014, u + 0.014, 0.4, h - 0.4, 0.075, W);
          else m.band(on, u - 0.014, u + 0.014, 0.05, h - 0.05, 0.075, W);
        }
        for (let f = 1; f < 3; f++) m.band(on, -l / 2, l / 2, 0.05 + f * 0.297 - 0.018, 0.036, 0.022, CONC);
      }
      // The roof: a thin plate, timber underneath, plants and solar panels on it.
      const slab = rect(w + 0.36, d + 0.34, x, z + 0.02);
      m.rise(slab, h + 0.01, h + 0.05, SHEET).lid([...slab].reverse(), h + 0.008, WOOD);
      m.rise(rect(0.62, 0.5, x - 0.24, z), h + 0.05, h + 0.075, DARK, { top: ['#8dbb62', 7] });
      for (let i = 0; i < 26; i++) {
        const [a, b] = [k.rnd(), k.rnd()];
        m.tuft(x - 0.53 + a * 0.58, h + 0.075, z - 0.23 + b * 0.46, 0.018 + k.rnd() * 0.022);
      }
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const [X, Z] = [x + 0.24 + i * 0.155, z - 0.2 + j * 0.17];
          m.face(
            [
              [X - 0.07, h + 0.065, Z + 0.055],
              [X + 0.07, h + 0.065, Z + 0.055],
              [X + 0.07, h + 0.125, Z - 0.055],
              [X - 0.07, h + 0.125, Z - 0.055],
            ],
            ['#1d2f4d', 12],
          )
            .bar([X - 0.05, h + 0.05, Z - 0.05], [X - 0.05, h + 0.122, Z - 0.05], 0.006, DARK)
            .bar([X + 0.05, h + 0.05, Z - 0.05], [X + 0.05, h + 0.122, Z - 0.05], 0.006, DARK)
            .face(
              [
                [X + 0.07, h + 0.062, Z + 0.055],
                [X - 0.07, h + 0.062, Z + 0.055],
                [X - 0.07, h + 0.122, Z - 0.055],
                [X + 0.07, h + 0.122, Z - 0.055],
              ],
              '#9aa3a8',
            );
        }
      // Entrance: glass doors under a canopy on slender posts.
      const on = flat(x + 0.08, z + d / 2);
      for (const u of [-0.075, 0.075])
        m.pane(on, u, 0.06, 0.13, 0.27, 0.012)
          .band(on, u - 0.07, u - 0.062, 0.05, 0.3, 0.018, DARK)
          .band(on, u + 0.062, u + 0.07, 0.05, 0.3, 0.018, DARK);
      const cover = rect(0.6, 0.34, x + 0.08, z + d / 2 + 0.17);
      m.rise(cover, 0.37, 0.395, SHEET).lid([...cover].reverse(), 0.369, WOOD);
      for (const u of [-0.25, 0.25])
        m.rod([x + 0.08 + u, 0.05, z + d / 2 + 0.3], [x + 0.08 + u, 0.37, z + d / 2 + 0.3], 0.009, DARK, 12);
      // The tower: two blades of stone, a strip of glass between them, the hour at the top.
      const [tx, tz] = [0.75, 0.0];
      for (const s of [-1, 1]) m.rise(rect(0.065, 0.2, tx + s * 0.055, tz), 0.05, s > 0 ? 1.62 : 1.5, W);
      m.rise(rect(0.05, 0.15, tx, tz), 0.05, 1.44, '#7f97a6', { win: { k: 5, w: 0.05, h: 0.2 } });
      for (const s of [0, Math.PI]) {
        const f = flat(tx, tz, s);
        m.rise(rect(0.19, 0.21, tx, tz), 1.2, 1.4, CONC).clock(f, 0, 1.3, 0.075, 0.105);
      }
      flag(k, tx + 0.055, 1.62, tz);
      break;
    }
    case 5: {
      // Belle Époque: corner pavilions under swelling roofs, a crowned centre, a lantern over the clock.
      const z = -0.27,
        rows: [number, number, number, Head][] = [
          [0.14, 0.076, 0.2, 'arch'],
          [0.44, 0.07, 0.19, 'gable'],
        ],
        top = block(0, z, 1.1, 0.62, 0.72, rows, 0.15, (s, u) => s % 2 === 1 || (s === 0 && Math.abs(u) < 0.25));
      m.mansard(0, top, z, 1.12, 0.66, 0.24, 0.12);
      for (const [on, l, s] of sides(0, z, 1.12, 0.66))
        if (s % 2 === 0)
          for (const u of [-0.36, -0.245, 0.245, 0.36])
            if (Math.abs(u) < l / 2) m.dormer(on, u, top + 0.005, 0.085, 0.13, 0.002, 0.13, true);
      for (const x of [-0.71, 0.71]) {
        const y = block(x, z + 0.02, 0.38, 0.82, 0.8, rows, 0.16);
        m.mansard(x, y, z + 0.02, 0.4, 0.84, 0.36, 0.1);
        for (const [on, l, s] of sides(x, z + 0.02, 0.4, 0.84))
          for (const u of s % 2 ? [-l * 0.24, l * 0.24] : [0]) m.dormer(on, u, y + 0.01, 0.12, 0.16, 0.004, 0.14, true);
        // Iron crest along the top.
        for (const [on, l] of sides(x, z + 0.02, 0.2, 0.64))
          for (let i = 0; i <= 8; i++)
            m.bar(on((i / 8 - 0.5) * l, y + 0.37, 0), on((i / 8 - 0.5) * l, y + 0.42, 0), 0.005, '#2f353a');
      }
      for (const u of [-0.34, 0.34]) m.chimney(u, top + 0.1, z - 0.18, 0.34, 4);
      // The centre: three doors, a balcony for speeches, tall windows between columns, the clock in its frame.
      const cz = 0.06,
        on = flat(0, cz + 0.07);
      m.rise(rect(0.52, 0.16, 0, cz), 0.01, 0.98, W);
      for (const u of [-0.16, 0, 0.16]) {
        m.door(on, u, 0.09, 0.1, 0.24, 0.01).window(on, u, 0.45, 0.085, 0.25, 'arch', 0.01);
      }
      m.rise(rect(0.54, 0.1, 0, cz + 0.12), 0.37, 0.395, m.trim).balusters(
        flat(0, cz + 0.17),
        0.52,
        0.395,
        0.065,
        -0.022,
      );
      for (const u of [-0.24, -0.08, 0.08, 0.24]) {
        m.column(u, 0.395, cz + 0.1, 0.014, 0.34, m.trim, 12);
        m.scroll(on, u, 0.37, 0.026, 0.085, 0.092);
      }
      m.cornice(0, cz + 0.02, 0.52, 0.18, 0.74, 0.05, 0.03);
      m.clock(on, 0, 0.9, 0.085, 0.01);
      for (const s of [-1, 1]) m.band(on, s * 0.16 - 0.03, s * 0.16 + 0.03, 0.8, 0.16, 0.03);
      m.cornice(0, cz, 0.52, 0.16, 0.98, 0.04, 0.025);
      m.mansard(0, 1.02, cz - 0.06, 0.5, 0.3, 0.24, 0.09);
      const y = 1.27;
      m.rise(ring(0.1, 8, 0, cz - 0.06, Math.PI / 8), y, y + 0.05, m.trim);
      for (let i = 0; i < 8; i++)
        m.column(
          Math.sin((i / 8) * 6.2832) * 0.08,
          y + 0.05,
          cz - 0.06 + Math.cos((i / 8) * 6.2832) * 0.08,
          0.009,
          0.15,
          m.trim,
          8,
        );
      k.cyl(0, y + 0.1, cz - 0.06, 0.036, 0.022, 0.05, '#b08a3e', 14);
      m.spin(
        0,
        y + 0.2,
        cz - 0.06,
        [
          [0.02, 0],
          [0.105, 0.001],
          [0.105, 0.016],
          [0.098, 0.03],
          [0.09, 0.07],
          [0.066, 0.115],
          [0.03, 0.145],
          [0.012, 0.2],
          [0.004, 0.24],
        ],
        R,
        24,
      );
      flag(k, 0, y + 0.42, cz - 0.06);
      m.steps(0, cz + 0.18, 0.56, 0.09, 4);
      break;
    }
    case CABIN: {
      cabin(k, HALL_WALLS[wall], HALL_ROOFS[roof]);
      return;
    }
    default: {
      // The town hall of a republic: arcades, tall windows, a balcony under the clock, a bell turret on the ridge.
      const [z, w, d, h] = [-0.27, 1.4, 0.74, 0.76],
        top = block(
          0,
          z,
          w,
          d,
          h,
          [
            [0.15, 0.08, 0.22, 'arch'],
            [0.47, 0.072, 0.21, 'gable'],
          ],
          0.155,
          (s, u) => s === 0 && Math.abs(u) < 0.26,
        );
      m.hipped(0, top, z, w, d, 0.34, 0.045);
      for (const [on, , s] of sides(0, z, w, d))
        if (s % 2 === 0) for (const u of [-0.5, -0.34, 0.34, 0.5]) m.dormer(on, u, top + 0.012, 0.1, 0.12, -0.045, 0.2);
      for (const u of [-0.46, 0.46]) m.chimney(u, top + 0.18, z - 0.1, 0.26, 4);
      const cz = 0.09,
        on = flat(0, cz + 0.08);
      m.rise(rect(0.53, 0.19, 0, cz + 0.005), 0.01, 0.09, BASE).rise(rect(0.5, 0.16, 0, cz), 0.09, h + 0.02, W);
      for (const u of [-0.155, 0, 0.155]) m.door(on, u, 0.09, 0.1, 0.25).window(on, u, 0.47, 0.08, 0.23, 'cap');
      m.quoins(on, 0.5, 0.09, h);
      m.rise(rect(0.5, 0.1, 0, cz + 0.12), 0.385, 0.41, m.trim).balusters(
        flat(0, cz + 0.17),
        0.48,
        0.41,
        0.066,
        -0.022,
      );
      for (const u of [-0.232, -0.078, 0.078, 0.232]) m.scroll(on, u, 0.386, 0.024, 0.08, 0.082);
      m.cornice(0, cz, 0.5, 0.16, h + 0.02, 0.05, 0.035);
      // Pediment, with the hour in the middle of it.
      const y = h + 0.07;
      m.plate(
        on,
        [
          [-0.29, y],
          [0.29, y],
          [0, y + 0.23],
        ],
        0.03,
        m.trim,
      ).plate(
        on,
        [
          [-0.21, y + 0.022],
          [0.21, y + 0.022],
          [0, y + 0.19],
        ],
        0.003,
        W,
        0,
        0.03,
      );
      m.clock(on, 0, y + 0.082, 0.056, 0.033);
      for (const s of [-1, 1]) {
        const p = (u: number, Y: number, Z: number): P3 => [u * s, Y, cz + Z],
          q = [p(0.3, y - 0.004, 0.13), p(0.3, y - 0.004, -0.24), p(0, y + 0.243, -0.36), p(0, y + 0.243, 0.13)];
        m.face(s > 0 ? q : q.reverse(), R);
      }
      // Bell turret: square base, open arches, a small dome.
      const b = top + 0.24;
      m.rise(rect(0.25, 0.25, 0, z), b, b + 0.17, W).cornice(0, z, 0.25, 0.25, b + 0.17, 0.03, 0.02);
      for (const [f, , s] of sides(0, z, 0.25, 0.25)) if (s) m.window(f, 0, b + 0.05, 0.06, 0.1, 'plain');
      m.rise(ring(0.1, 8, 0, z, Math.PI / 8), b + 0.2, b + 0.24, m.trim);
      for (let i = 0; i < 8; i++)
        m.column(
          Math.sin((i + 0.5) * 0.7854) * 0.088,
          b + 0.24,
          z + Math.cos((i + 0.5) * 0.7854) * 0.088,
          0.012,
          0.17,
          m.trim,
          10,
        );
      k.cyl(0, b + 0.3, z, 0.042, 0.024, 0.06, '#b08a3e', 14);
      m.spin(
        0,
        b + 0.41,
        z,
        [
          [0.02, 0],
          [0.118, 0.001],
          [0.118, 0.018],
          [0.106, 0.026],
          [0.1, 0.06],
          [0.078, 0.1],
          [0.04, 0.13],
          [0.014, 0.17],
          [0.004, 0.2],
        ],
        R,
        24,
      );
      flag(k, 0, b + 0.59, z);
      m.steps(0, cz + 0.18, 0.54, 0.09, 4);
    }
  }
  square(k, yard);
  if (regime === 2) {
    // A hard regime: tall banners, loudspeakers, sentry boxes.
    for (const x of [-0.56, -0.38, 0.38, 0.56])
      k.cyl(x, 0.02, 0.36, 0.008, 0.008, 0.72, '#4a5156', 5)
        .box(x + 0.055, 0.2, 0.36, 0.1, 0.5, 0.008, '#2f4a3a')
        .box(x + 0.055, 0.22, 0.366, 0.022, 0.46, 0.004, '#d9a53a');
    for (const x of [-0.92, 0.92])
      k.cyl(x, 0.02, 0.9, 0.012, 0.01, 0.62, '#4a5156', 5)
        .box(x, 0.6, 0.9, 0.09, 0.05, 0.05, '#59636a')
        .box(x * 0.84, 0.02, 0.88, 0.11, 0.22, 0.11, '#39424a')
        .hip(x * 0.84, 0.24, 0.88, 0.14, 0.06, 0.14, '#2f4a3a', 0.2);
  } else if (regime === 1)
    // An open city: garlands across the square.
    for (let i = 0; i < 14; i++) {
      const t = i / 13,
        y = 0.62 - Math.sin(t * Math.PI) * 0.16;
      k.box(
        -0.86 + t * 1.72,
        y,
        0.56,
        0.04,
        0.05,
        0.004,
        ['#d8433b', '#f2c84b', '#2f7d57', '#1f6f8b', '#c96f8c'][i % 5],
      );
      if (i === 0 || i === 13) k.cyl(-0.86 + t * 1.72, 0.02, 0.56, 0.012, 0.01, 0.64, '#c9a878', 5);
    }
}
/** Where it all begins: one room under a steep roof, a lean-to, a vegetable patch, and a flag because one has to start. */
function cabin(k: Kit, wall: string, roof: string) {
  const LOG = '#8a6242',
    DARK = '#5e4330';
  k.box(0, 0.02, 0, 1.9, 0.012, 1.9, '#8fae66').box(-0.1, 0.034, 0.52, 0.2, 0.008, 0.86, '#c2a878');
  // Dry stone under logs, plastered gables the colour the mayor chose.
  k.box(-0.1, 0.03, -0.25, 0.86, 0.07, 0.62, '#a9a294');
  for (let i = 0; i < 6; i++) k.box(-0.1, 0.1 + i * 0.05, -0.25, i % 2 ? 0.8 : 0.83, 0.046, i % 2 ? 0.59 : 0.56, LOG);
  k.gable(-0.1, 0.4, -0.25, 0.96, 0.34, 0.74, roof).box(-0.1, 0.4, 0.045, 0.3, 0.13, 0.02, wall);
  k.box(-0.1, 0.1, 0.05, 0.13, 0.24, 0.02, DARK)
    .box(-0.36, 0.2, 0.045, 0.13, 0.12, 0.014, GLASS, 1)
    .box(0.16, 0.2, 0.045, 0.13, 0.12, 0.014, GLASS, 1);
  k.box(0.22, 0.3, -0.38, 0.13, 0.52, 0.13, '#a08f7e').box(0.22, 0.82, -0.38, 0.16, 0.03, 0.16, '#84786b');
  // The porch, its two posts and its bench.
  k.box(-0.1, 0.36, 0.16, 0.5, 0.025, 0.26, roof);
  for (const x of [-0.32, 0.12]) k.cyl(x, 0.03, 0.27, 0.014, 0.014, 0.34, DARK, 5);
  k.box(-0.42, 0.1, 0.12, 0.22, 0.02, 0.07, LOG);
  // Lean-to with firewood, sawhorse, and the axe where it was left.
  k.box(-0.68, 0.28, -0.3, 0.32, 0.025, 0.46, roof);
  for (const z of [-0.5, -0.1]) k.cyl(-0.81, 0.03, z, 0.012, 0.012, 0.26, DARK, 5);
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 4; i++)
      k.box(-0.68, 0.035 + r * 0.05, -0.46 + i * 0.1, 0.2, 0.044, 0.085, r % 2 ? '#a77b52' : '#96693f');
  k.cyl(-0.7, 0.03, 0.2, 0.07, 0.075, 0.09, '#94704c', 9).box(-0.68, 0.12, 0.2, 0.014, 0.14, 0.014, '#c9a878');
  // Four rows of vegetables behind a low fence.
  k.box(0.6, 0.034, 0.36, 0.56, 0.014, 0.8, '#6b4f38');
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 6; j++)
      k.cyl(
        0.4 + i * 0.13,
        0.045,
        0.05 + j * 0.125,
        0.034,
        0.012,
        0.05 + ((i * 3 + j) % 3) * 0.012,
        i % 2 ? '#6f9a45' : '#4f8447',
        5,
      );
  for (let i = 0; i < 6; i++) k.box(0.9, 0.03, -0.05 + i * 0.16, 0.018, 0.13, 0.018, '#c9a878');
  k.box(0.9, 0.11, 0.35, 0.012, 0.018, 0.84, '#c9a878');
  // The well.
  k.cyl(-0.62, 0.03, 0.62, 0.11, 0.11, 0.1, '#a9a294', 10);
  for (const x of [-0.72, -0.52]) k.cyl(x, 0.12, 0.62, 0.01, 0.01, 0.17, DARK, 5);
  k.gable(-0.62, 0.29, 0.62, 0.28, 0.08, 0.2, roof);
  k.tree(0.68, -0.62, 1.7, '#5f9f4f');
  flag(k, 0.36, 0.03, 0.2);
}
function square(k: Kit, yard: number) {
  const trees = () => {
    for (const x of [-0.8, -0.46, 0.46]) k.tree(x, 0.74, 1.35, '#5f9f4f');
  };
  switch (yard) {
    case 1:
      // Formal garden: lawns, box hedges, flower beds.
      for (const x of [-0.46, 0.36]) {
        k.box(x, 0.02, 0.7, 0.62, 0.012, 0.44, '#79a85a');
        for (const z of [0.5, 0.9]) k.hedge(x, z, 0.64, 0.06, 0.034, '#4d7a3c');
        // Two beds of dark soil: cushions of leaves, and small round blooms on top of them.
        for (const s of [-1, 1]) {
          k.box(x + s * 0.16, 0.03, 0.7, 0.24, 0.006, 0.16, '#6b4f38');
          for (let i = 0; i < 22; i++) {
            const a = i * 2.4,
              r = Math.sqrt((i + 0.5) / 22),
              u = x + s * 0.16 + Math.sin(a) * r * 0.115,
              v = 0.7 + Math.cos(a) * r * 0.066;
            if (i % 2) k.cyl(u, 0.034, v, 0.02, 0.012, 0.014, '#5d8f45', 6);
            k.cyl(u, 0.045, v, 0.005, 0.0125, 0.009, BLOOMS[Math.floor(r * 2.99)], 6);
          }
        }
        k.cyl(x, 0.03, 0.7, 0.05, 0.005, 0.24, '#4d7a3c', 8);
      }
      break;
    case 2:
      trees();
      k.box(0, 0.02, 0.74, 0.26, 0.05, 0.26, '#cfc7b4').box(0, 0.07, 0.74, 0.15, 0.17, 0.15, '#bdb4a0');
      k.box(0, 0.24, 0.74, 0.19, 0.016, 0.19, '#cfc7b4').box(0, 0.12, 0.8155, 0.09, 0.05, 0.004, '#4f8a78');
      founder(k, 0, 0.256, 0.74, '#4f8a78');
      break;
    case 3:
      // A chequered floor: slabs of two metres, side by side, a thumb above the joints.
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 4; j++)
          k.box(
            -0.825 + i * 0.15,
            0.016,
            0.49 + j * 0.145,
            0.1475,
            0.0065,
            0.1425,
            (i + j) % 2 ? '#c6bca6' : '#e2dac8',
          );
      for (const x of [-0.86, -0.4, 0.24, 0.64]) k.lantern(x, 0.9, 0.3, 0.028, 0.02, '#39424a', 0.9);
      break;
    case 4: {
      // One old tree the town was built around.
      k.cyl(0, 0.02, 0.72, 0.2, 0.2, 0.04, '#cfc7b4', 14);
      k.tree(0, 0.72, 2.7, '#5d8f48', 0.05);
      break;
    }
    case 5:
      k.box(0, 0.02, 0.72, 1.24, 0.04, 0.4, '#cfc7b4').box(0, 0.045, 0.72, 1.16, 0.02, 0.32, '#5cb7d6');
      for (const x of [-0.8]) k.tree(x, 0.74, 1.35, '#5f9f4f');
      break;
    default: {
      // Two basins, one above the other, and the water that falls from one into the next.
      trees();
      const m = new Mason(k, '#cfc7b4', '#cfc7b4', '#cfc7b4'),
        [x, z] = [0, 0.76],
        STONE: Paint = ['#cfc7b4', 5];
      m.spin(
        x,
        0.02,
        z,
        [
          [0.2, 0],
          [0.2, 0.015],
          [0.18, 0.016],
          [0.17, 0.05],
          [0.185, 0.062],
          [0.185, 0.072],
          [0.152, 0.072],
          [0.15, 0.03],
        ],
        STONE,
        32,
      );
      m.lid(ring(0.152, 32, x, z), 0.078, ['#5cb7d6', 11]);
      m.spin(
        x,
        0.05,
        z,
        [
          [0.045, 0],
          [0.028, 0.03],
          [0.02, 0.08],
          [0.03, 0.12],
          [0.085, 0.15],
          [0.092, 0.158],
          [0.08, 0.158],
          [0.03, 0.15],
        ],
        STONE,
        24,
      );
      m.lid(ring(0.08, 24, x, z), 0.204, ['#5cb7d6', 11]);
      m.spin(
        x,
        0.2,
        z,
        [
          [0.012, 0],
          [0.01, 0.05],
          [0.032, 0.066],
          [0.034, 0.072],
          [0.006, 0.072],
          [0.008, 0.1],
          [0, 0.108],
        ],
        STONE,
        16,
      );
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.2832,
          at = (R: number, y: number): P3 => [x + Math.sin(a) * R, y, z + Math.cos(a) * R];
        m.rod(at(0.09, 0.206), at(0.104, 0.17), 0.0022, '#dff1f7', 5, 0.003, 0.12).rod(
          at(0.104, 0.17),
          at(0.11, 0.08),
          0.003,
          '#dff1f7',
          5,
          0.004,
          0.12,
        );
      }
    }
  }
}
