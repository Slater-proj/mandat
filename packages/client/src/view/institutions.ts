/** The great houses of a town: school, courts, exchange, railway station, market. Two cells wide, the front towards +z. */

import * as T from 'three';
import { flat, type P2, type P3, type Paint, rect, ring } from './carve.ts';
import { type Head, Mason, sides } from './masonry.ts';
import type { Kit } from './models.ts';

type Rows = [y: number, w: number, h: number, head: Head][];
const STONE: Paint = ['#f0e6d0', 5],
  TRIM: Paint = ['#efe8d8', 8],
  SLATE: Paint = ['#5d7180', 2],
  IRON = '#38444b',
  GLASS: Paint = ['#a9c6d2', 12];

/** Portico: columns from `y0` to `y1` under a pediment, before a wall whose face is at `z`. Gives the front of the triangle. */
function portico(m: Mason, z: number, w: number, deep: number, y0: number, y1: number, n: number, rise: number) {
  const r = 0.03;
  m.rise(rect(w + 0.06, deep + 0.05, 0, z + deep / 2), 0.01, y0, m.trim);
  for (let i = 0; i < n; i++)
    m.column((i / (n - 1) - 0.5) * (w - r * 2.6), y0, z + deep - 0.045, r, y1 - y0, m.trim, 18);
  m.cornice(0, z + deep / 2, w, deep, y1, 0.08, 0.04);
  const on = flat(0, z + deep + 0.015),
    a = w / 2 + 0.045,
    y = y1 + 0.08,
    l: P2[] = [
      [-a, y],
      [a, y],
      [0, y + rise],
    ];
  m.plate(on, l, 0.02, m.trim);
  // The field is a step back from its frame.
  m.plate(
    on,
    [
      [-a * 0.8, y + rise * 0.09],
      [a * 0.8, y + rise * 0.09],
      [0, y + rise * 0.86],
    ],
    0.003,
    m.wall,
    0,
    0.02,
  );
  for (const s of [-1, 1]) {
    const p = (u: number, Y: number, Z: number): P3 => [u * s, Y, z + Z],
      q = [
        p(a + 0.015, y - 0.006, deep + 0.045),
        p(a + 0.015, y - 0.006, -0.2),
        p(0, y + rise + 0.014, -0.2),
        p(0, y + rise + 0.014, deep + 0.045),
      ];
    m.face(s > 0 ? q : q.reverse(), m.roof);
  }
  return { on: flat(0, z + deep + 0.038), y };
}
/** A lamp of the square: iron post, glass globe. */
const lamp = (m: Mason, x: number, z: number, h = 0.3) =>
  m.rod([x, 0.02, z], [x, h, z], 0.009, IRON, 10, 0.006).ball(x, h + 0.018, z, 0.021, '#fff1c4', 12, 0.95);
/** Bronze figure on a pedestal, draped, one arm up. */
function figure(m: Mason, x: number, z: number, arm: number) {
  const B = '#5c8272';
  m.rise(rect(0.12, 0.12, x, z), 0.02, 0.05, m.trim)
    .rise(rect(0.09, 0.09, x, z), 0.05, 0.16, m.wall)
    .rise(rect(0.11, 0.11, x, z), 0.16, 0.18, m.trim);
  m.spin(
    x,
    0.18,
    z,
    [
      [0.034, 0],
      [0.027, 0.05],
      [0.02, 0.1],
      [0.027, 0.145],
      [0.022, 0.165],
      [0.008, 0.172],
      [0.008, 0.18],
    ],
    B,
    14,
  ).ball(x, 0.372, z, 0.0155, B, 12);
  m.rod([x + arm * 0.022, 0.34, z], [x + arm * 0.06, 0.39, z + 0.02], 0.0075, B, 8, 0.0055).rod(
    [x - arm * 0.022, 0.338, z],
    [x - arm * 0.034, 0.27, z + 0.02],
    0.0075,
    B,
    8,
    0.0055,
  );
}

/** Walls and roofs that go together: the same house in another street, or in another town. */
const DRESS: [Paint, Paint][] = [
  [
    ['#eed9ae', 8],
    ['#c25b40', 1],
  ],
  [['#a8604a', 3], SLATE],
  [STONE, ['#7d8a90', 2]],
  [
    ['#dfe3dc', 8],
    ['#8a4a38', 1],
  ],
];

function school(k: Kit, v: number) {
  const m = new Mason(k, DRESS[v % 4][0], TRIM, DRESS[v % 4][1]);
  m.rise(rect(1.998, 1.998), -1.2, 0.02, ['#d9d4c6', 6], { top: ['#d5cdb8', 6] });
  const rows: Rows = [
    [0.13, 0.085, 0.18, 'cap'],
    [0.4, 0.085, 0.17, 'cap'],
  ];
  const top = m.block(
    -0.2,
    -0.56,
    1.44,
    0.6,
    0.62,
    rows,
    0.17,
    (s, u) => s === 0 && (u < -0.32 || Math.abs(u - 0.1) < 0.1),
  );
  m.hipped(-0.2, top, -0.56, 1.44, 0.6, 0.26, 0.04);
  const wing = m.block(-0.7, 0.18, 0.44, 0.94, 0.36, [rows[0]], 0.17, (s) => s === 2);
  m.hipped(-0.7, wing, 0.14, 0.44, 1.02, 0.2, 0.035);
  // Stair tower, clock on three sides, the school bell in its little arch.
  const [x, z] = [-0.1, -0.24];
  m.rise(rect(0.27, 0.16, x, z), 0.01, 0.86, m.wall).cornice(x, z, 0.27, 0.16, 0.86, 0.04, 0.03);
  const on = flat(x, z + 0.08);
  m.door(on, 0, 0.04, 0.13, 0.23)
    .window(on, 0, 0.4, 0.085, 0.18, 'arch')
    .clock(on, 0, 0.735, 0.07)
    .quoins(on, 0.27, 0.04, 0.86);
  m.steps(x, z + 0.14, 0.2, 0.04, 2);
  if (v % 3 === 1) {
    // An open belfry: the bell is seen from the yard.
    for (const s of [-1, 1])
      for (const e of [-1, 1]) m.rise(rect(0.035, 0.035, x + s * 0.09, z + e * 0.05), 0.9, 1.02, m.trim);
    m.spin(
      x,
      0.93,
      z,
      [
        [0.034, 0],
        [0.026, 0.02],
        [0.018, 0.045],
        [0.004, 0.055],
      ],
      '#b98a3a',
      16,
    );
    m.spire((r) => rect(r * 2, r * 1.35, x, z), x, 1.02, z, 0.13, 0.14);
  } else m.spire((r) => rect(r * 2, r * 1.35, x, z), x, 0.9, z, 0.135, v % 3 ? 0.13 : 0.24);
  for (const u of [-0.62, 0.3, 0.02].slice(0, 1 + ((v + 1) % 3))) m.chimney(u, top + 0.16, -0.68, 0.18, 3);
  // Playground: a court, hopscotch, benches under the trees, a covered corner for rainy days.
  const court = rect(0.86, 0.84, 0.46, 0.42);
  m.lid(court, 0.0225, '#b5694a');
  const line = (l: P2[], w = 0.009) => {
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]),
        [nx, nz] = [((b[1] - a[1]) / d) * w * 0.5, (-(b[0] - a[0]) / d) * w * 0.5];
      const q: P3[] = [
        [a[0] - nx, 0.0245, a[1] - nz],
        [b[0] - nx, 0.0245, b[1] - nz],
        [b[0] + nx, 0.0245, b[1] + nz],
        [a[0] + nx, 0.0245, a[1] + nz],
      ];
      m.face(q, '#f6f4ec').face([...q].reverse(), '#f6f4ec');
    }
  };
  line([
    [0.08, 0.04],
    [0.84, 0.04],
    [0.84, 0.8],
    [0.08, 0.8],
    [0.08, 0.04],
  ]);
  line([
    [0.46, 0.04],
    [0.46, 0.8],
  ]);
  line(
    Array.from(
      { length: 25 },
      (_, i): P2 => [0.46 + Math.sin((i / 24) * 6.2832) * 0.11, 0.42 + Math.cos((i / 24) * 6.2832) * 0.11],
    ),
  );
  for (const s of [-1, 1]) {
    const X = 0.46 + s * 0.4;
    m.rod([X, 0.02, 0.42], [X, 0.27, 0.42], 0.008, IRON, 10);
    m.plate(
      flat(X - s * 0.012, 0.42, (-s * Math.PI) / 2),
      [
        [-0.045, 0.24],
        [0.045, 0.24],
        [0.045, 0.305],
        [-0.045, 0.305],
      ],
      0.006,
      '#f4f4f0',
    );
    k.add(
      new T.TorusGeometry(0.017, 0.0026, 6, 18).rotateX(Math.PI / 2).translate(X - s * 0.037, 0.255, 0.42),
      '#d8622c',
    );
  }
  k.bench(0.34, -0.12).bench(0.62, -0.12);
  k.tree(0.88, -0.24, 1.6).tree(-0.3, 0.84, 1.3).tree(0.88, 0.88, 1.2);
  // Low wall and railing along the street, open before the door.
  for (const [a, b] of [
    [-0.46, -0.24],
    [0.06, 0.95],
  ]) {
    m.rise(rect(b - a, 0.03, (a + b) / 2, 0.955), 0.02, 0.055, m.wall);
    for (let i = 0; i <= Math.round((b - a) / 0.03); i++)
      m.bar([a + 0.005 + i * 0.0299, 0.05, 0.955], [a + 0.005 + i * 0.0299, 0.125, 0.955], 0.005, '#2f5a4c');
    m.bar([a, 0.115, 0.955], [b, 0.115, 0.955], 0.007, '#2f5a4c');
  }
}

function courthouse(k: Kit, v: number) {
  const wall: Paint = ([STONE, ['#e8e4da', 5], ['#dccba6', 5]] as Paint[])[v % 3],
    m = new Mason(k, wall, TRIM, v % 2 ? ['#7fa593', 2] : SLATE);
  m.rise(rect(1.998, 1.998), -1.2, 0.02, ['#d9d4c6', 6]);
  const [z, w, d, h] = [-0.36, 1.66, 0.8, 0.86];
  m.rise(rect(w + 0.08, d + 0.08, 0, z), 0.01, 0.16, ['#b0a999', 5]).rise(rect(w, d, 0, z), 0.16, h, STONE);
  for (const [on, l, s] of sides(0, z, w, d)) {
    const n = Math.round(l / 0.166),
      mid = (u: number) => s === 0 && Math.abs(u) < 0.47;
    m.row(on, l - 0.05, n, 0.22, 0.076, 0.24, 'gable', mid).row(on, l - 0.05, n, 0.6, 0.076, 0.15, 'cap', mid);
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * (l - 0.05);
      if (!mid(u))
        m.band(on, u - 0.018, u + 0.018, 0.16, h - 0.18, 0.02).band(on, u - 0.026, u + 0.026, h - 0.055, 0.035, 0.03);
    }
  }
  m.cornice(0, z, w, d, h, 0.08, 0.055);
  // An attic set back, then the roof.
  m.rise(rect(w - 0.16, d - 0.16, 0, z), h + 0.08, h + 0.17, STONE).hipped(
    0,
    h + 0.17,
    z,
    w - 0.16,
    d - 0.16,
    0.2,
    0.03,
  );
  for (const [on, l] of sides(0, z, w, d)) m.balusters(on, l, h + 0.08, 0.07, -0.02);
  if (v % 3 === 1) {
    // A drum of windows and its dome over the great hall.
    const y = h + 0.24;
    m.rise(ring(0.25, 32, 0, z), h + 0.1, y + 0.16, wall).rise(ring(0.275, 32, 0, z), y + 0.16, y + 0.19, m.trim);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      m.window(flat(Math.sin(a) * 0.25, z + Math.cos(a) * 0.25, a), 0, y + 0.03, 0.05, 0.1, 'plain');
    }
    m.spin(
      0,
      y + 0.19,
      z,
      Array.from({ length: 10 }, (_, i): P2 => [Math.cos((i / 9) * 1.45) * 0.255, Math.sin((i / 9) * 1.45) * 0.25]),
      ['#7fa593', 12],
      32,
    );
    m.spin(
      0,
      y + 0.43,
      z,
      [
        [0.03, 0],
        [0.03, 0.05],
        [0.036, 0.055],
        [0.004, 0.11],
      ],
      m.trim,
      14,
    );
  }
  const front = z + d / 2;
  m.door(flat(0, front), 0, 0.16, 0.15, 0.36);
  for (const u of [-0.29, 0.29])
    m.door(flat(0, front), u, 0.16, 0.1, 0.28).window(flat(0, front), u, 0.6, 0.08, 0.15, 'cap');
  m.window(flat(0, front), 0, 0.62, 0.1, 0.14, 'cap');
  const { on, y } = portico(m, front, 1.0, 0.28, 0.16, h, 6 + (v % 3) * 2 - (v % 3 === 2 ? 6 : 0), 0.25);
  // The scales, in gilded bronze.
  const G = '#d9a53a';
  m.bar(on(0, y + 0.04, 0.004), on(0, y + 0.165, 0.004), 0.008, G)
    .bar(on(-0.09, y + 0.15, 0.004), on(0.09, y + 0.15, 0.004), 0.006, G)
    .bar(on(-0.035, y + 0.04, 0.004), on(0.035, y + 0.04, 0.004), 0.009, G);
  for (const s of [-1, 1]) {
    for (const e of [-0.026, 0.026])
      m.bar(on(s * 0.088, y + 0.15, 0.004), on(s * 0.088 + e, y + 0.085, 0.004), 0.003, G);
    m.plate(
      on,
      Array.from(
        { length: 9 },
        (_, i): P2 => [s * 0.088 - Math.cos((i / 8) * Math.PI) * 0.032, y + 0.085 - Math.sin((i / 8) * Math.PI) * 0.02],
      ),
      0.006,
      G,
    );
  }
  m.steps(0, front + 0.3, 1.06, 0.16, 7, 0.034);
  for (const x of [-0.72, 0.72]) figure(m, x, 0.62, -Math.sign(x));
  for (const x of [-0.9, 0.9]) k.tree(x, 0.84, 1.25);
  for (const x of [-0.42, 0.42]) lamp(m, x, 0.88);
}

function exchange(k: Kit, v: number) {
  const m = new Mason(k, STONE, TRIM, ['#7fa593', 2]);
  m.rise(rect(1.998, 1.998), -1.2, 0.02, ['#d9d4c6', 6]);
  // A temple to trade, and the tower that outgrew it: glass between fins, two set-backs, a mast.
  for (const [w, d, y0, y1] of [
    [1.36, 0.56, 0.02, 1.5],
    [1.1, 0.46, 1.5, 2.0],
    [0.7, 0.36, 2.0, 2.3],
  ]) {
    const n = Math.round((y1 - y0) / 0.25);
    m.rise(rect(w, d, 0.05, -0.62), y0, y1, '#6f8fa0', { win: { k: 5, w: 0.09, h: 0.25 }, top: '#c9cdca' });
    for (const [on, l] of sides(0.05, -0.62, w, d)) {
      for (let i = 0; i <= Math.round(l / 0.18); i++) {
        const u = (i / Math.round(l / 0.18) - 0.5) * (l + 0.01);
        m.band(on, u - 0.009, u + 0.009, y0, y1 - y0 + 0.05, 0.03, ['#e3e5e2', 8]);
      }
      for (let f = 1; f < n; f++) m.band(on, -l / 2, l / 2, y0 + f * 0.25 - 0.012, 0.024, 0.012, ['#d3d8d6', 8]);
      m.band(on, -l / 2 - 0.02, l / 2 + 0.02, y1 - 0.01, 0.04, 0.034, ['#e3e5e2', 8]);
    }
  }
  k.vent(0.25, 2.3, -0.62).vent(-0.15, 2.3, -0.66);
  m.rod([0.05, 2.3, -0.62], [0.05, 2.75, -0.62], 0.012, '#c9cfd1', 10, 0.004).ball(
    0.05,
    2.75,
    -0.62,
    0.012,
    '#ff5a4a',
    8,
    1,
  );
  const [z, w, d, h] = [0.0, 1.5, 0.62, 0.74];
  m.rise(rect(w + 0.08, d + 0.08, 0, z), 0.01, 0.14, ['#b0a999', 5]).rise(rect(w, d, 0, z), 0.14, h, STONE);
  for (const [on, l, s] of sides(0, z, w, d)) {
    if (s === 2) continue;
    const n = Math.round(l / 0.18),
      mid = (u: number) => s === 0 && Math.abs(u) < 0.56;
    m.row(on, l - 0.04, n, 0.24, 0.09, 0.34, 'arch', mid);
  }
  for (const u of [-0.4, -0.2, 0, 0.2, 0.4]) if (u) m.window(flat(0, z + d / 2), u, 0.2, 0.09, 0.36, 'arch');
  m.door(flat(0, z + d / 2), 0, 0.14, 0.14, 0.36);
  m.cornice(0, z, w, d, h, 0.07, 0.05).hipped(0, h + 0.07, z, w, d, 0.16, 0.03);
  const { on, y } = portico(m, z + d / 2, 1.2, 0.24, 0.14, h, 7 - (v % 2) * 2, 0.24);
  // The rates of the day run along the frieze after dark.
  m.band(on, -0.5, 0.5, h + 0.02, 0.032, 0.006, '#1c2a24');
  for (let i = 0; i < 24; i++)
    m.plate(
      flat(0, z + d / 2 + 0.24 + 0.045),
      [
        [-0.48 + i * 0.04, h + 0.028],
        [-0.455 + i * 0.04, h + 0.028],
        [-0.455 + i * 0.04, h + 0.044],
        [-0.48 + i * 0.04, h + 0.044],
      ],
      0.002,
      i % 5 === 3 ? '#ff8a6b' : '#8dffb0',
      0.9,
    );
  // A sheaf of wheat and two coins in the pediment.
  for (let i = -3; i <= 3; i++)
    m.bar(on(0, y + 0.035, 0.004), on(i * 0.026, y + 0.14 - Math.abs(i) * 0.008, 0.004), 0.007, '#d9a53a');
  m.steps(0, z + d / 2 + 0.26, 1.26, 0.14, 6, 0.032);
  for (const x of [-0.84, 0.84]) {
    k.tree(x, 0.8, 1.2);
    lamp(m, x * 0.62, 0.88);
  }
}

function station(k: Kit, v: number) {
  const m = new Mason(k, DRESS[v % 4][0], TRIM, SLATE);
  m.rise(rect(1.998, 1.998), -1.2, 0.02, ['#cfcdc4', 6]);
  const rows: Rows = [[0.12, 0.09, 0.24, 'arch']];
  for (const s of [-1, 1]) {
    const x = s * 0.58,
      top = m.block(x, 0.34, 0.64, 0.56, 0.46, rows, 0.16, (side) => side === (s > 0 ? 3 : 1));
    m.hipped(x, top, 0.34, 0.64, 0.56, 0.2, 0.035);
    if (s > 0 || v % 2 === 0) m.chimney(x + s * 0.12, top + 0.1, 0.24, 0.18, 3);
  }
  // The great hall: three bays of glass as high as the room, the clock in the gable, a roof with a glazed ridge.
  const [z, w, d, h] = [0.36, 0.6, 0.72, 0.66];
  m.rise(rect(w + 0.03, d + 0.03, 0, z), 0.01, 0.08, ['#b0a999', 5]).rise(rect(w, d, 0, z), 0.08, h, STONE);
  for (const [on, , s] of sides(0, z, w, d)) {
    if (s % 2) continue;
    for (const u of [-0.17, 0, 0.17]) {
      m.arch(on, u, 0.27, 0.125, 0.34, '#54656f', { out: 0.004, glow: 0.6 }).hood(
        on,
        u,
        0.27,
        0.125,
        0.34,
        0.018,
        m.trim,
        { out: 0.018 },
      );
      for (const e of [-0.031, 0, 0.031]) m.band(on, u + e - 0.002, u + e + 0.002, 0.27, 0.3, 0.004, '#e9e4d8', 0.005);
      for (const y of [0.36, 0.45]) m.band(on, u - 0.062, u + 0.062, y, 0.004, 0.004, '#e9e4d8', 0.005);
      m.pane(on, u, 0.09, 0.1, 0.15, 0.005).band(on, u - 0.0015, u + 0.0015, 0.08, 0.16, 0.008, IRON);
    }
    m.quoins(on, w, 0.08, h).band(on, -w / 2, w / 2, 0.245, 0.018, 0.016);
    // Glass awning over the doors.
    const p = (u: number, Y: number, o: number) => on(u, Y, o);
    m.leaf([p(-0.29, 0.25, 0), p(-0.29, 0.215, 0.13), p(0.29, 0.215, 0.13), p(0.29, 0.25, 0)], GLASS);
    for (let i = 0; i <= 6; i++)
      m.bar(p(-0.29 + i * 0.0967, 0.252, 0), p(-0.29 + i * 0.0967, 0.217, 0.13), 0.005, IRON);
    m.bar(p(-0.29, 0.215, 0.13), p(0.29, 0.215, 0.13), 0.008, IRON);
    const g: P2[] = [
      [-w / 2 - 0.03, h],
      [w / 2 + 0.03, h],
      [w / 2 + 0.03, h + 0.03],
      [0, h + 0.27],
      [-w / 2 - 0.03, h + 0.03],
    ];
    m.plate(on, g, 0.022, m.trim, 0, -0.012).clock(on, 0, h + 0.115, 0.066, 0.011);
  }
  for (const s of [-1, 1]) {
    const p = (u: number, Y: number, Z: number): P3 => [u * s, Y, z + Z],
      a = w / 2 + 0.045,
      o = d / 2 + 0.03,
      quad = (u0: number, y0: number, u1: number, y1: number, c: Paint) => {
        const q = [p(u0, y0, o), p(u0, y0, -o), p(u1, y1, -o), p(u1, y1, o)];
        m.face(s > 0 ? q : q.reverse(), c);
      };
    quad(a, h + 0.02, 0.1, h + 0.2, SLATE);
    quad(0.1, h + 0.215, 0, h + 0.3, GLASS);
    m.bar(p(0.1, h + 0.208, o), p(0.1, h + 0.208, -o), 0.016, IRON);
  }
  // Platforms: canopies like open wings on cast-iron posts, benches, the yellow line, lamps under the roof.
  for (const pz of [-0.2, -0.72]) {
    m.rise(rect(1.92, 0.26, 0, pz), 0.02, 0.09, ['#dcd8cd', 6]);
    for (const e of [-1, 1]) m.rise(rect(1.92, 0.014, 0, pz + e * 0.118), 0.089, 0.0905, '#f5cf57');
    for (const x of [-0.78, -0.26, 0.26, 0.78]) {
      m.rod([x, 0.09, pz], [x, 0.36, pz], 0.011, '#2f5a4c', 12, 0.008);
      for (const e of [-1, 1]) m.rod([x, 0.31, pz], [x, 0.383, pz + e * 0.13], 0.005, '#2f5a4c', 6);
      k.box(x + 0.13, 0.345, pz, 0.09, 0.008, 0.014, '#fff3d0', 0.9);
    }
    for (const e of [-1, 1]) {
      const q: P3[] = [
        [-0.92, 0.36, pz],
        [0.92, 0.36, pz],
        [0.92, 0.4, pz + e * 0.17],
        [-0.92, 0.4, pz + e * 0.17],
      ];
      if (e > 0) q.reverse();
      m.leaf(q, ['#8fa3ac', 2]).bar([-0.92, 0.398, pz + e * 0.17], [0.92, 0.398, pz + e * 0.17], 0.014, '#2f5a4c');
      for (let i = 0; i < 46; i++)
        m.plate(
          flat(-0.9 + i * 0.04, pz + e * 0.177, e > 0 ? 0 : Math.PI),
          [
            [-0.016, 0.372],
            [0, 0.36],
            [0.016, 0.372],
            [0.016, 0.396],
            [-0.016, 0.396],
          ],
          0.002,
          '#e9e4d8',
        );
    }
    k.bench(-0.5, pz).bench(0.5, pz);
  }
  for (const rz of [-0.41, -0.5]) k.box(0, 0.035, rz, 1.96, 0.02, 0.014, '#b9bec1');
  m.rise(rect(1.96, 0.2, 0, -0.455), 0.02, 0.028, ['#8f897d', 13]);
  for (let i = 0; i < 28; i++) k.box(-0.945 + i * 0.07, 0.027, -0.455, 0.024, 0.01, 0.15, '#6b5a49');
  for (const x of [-0.85, 0.85]) {
    k.tree(x, 0.84, 1.1);
    lamp(m, x * 0.5, 0.88);
  }
}

function market(k: Kit, v: number) {
  const ROOF = (['#5d7180', '#5f8f7e', '#7d4a38'] as const)[v % 3],
    m = new Mason(k, ['#a5573f', 3], TRIM, [ROOF, 2]),
    [z, w, d, h] = [-0.42, 1.74, 0.92, 0.46];
  m.rise(rect(1.998, 1.998), -1.2, 0.02, ['#d9d4c6', 6]);
  // A hall of the iron age: brick up to the waist, tall panes in iron frames, louvres and a lantern along the ridge.
  m.rise(rect(w, d, 0, z), 0.01, 0.12, m.wall);
  for (const [on, l, s] of sides(0, z, w - 0.03, d - 0.03)) {
    const n = Math.round(l / 0.17);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * l,
        gate = s === 0 && (i === 2 || i === n - 3);
      if (gate) m.door(on, u, 0.03, 0.12, 0.27, 0.016, false).pane(on, u, 0.33, l / n - 0.02, 0.1);
      else m.pane(on, u, 0.13, l / n - 0.02, 0.2).pane(on, u, 0.345, l / n - 0.02, 0.09);
    }
    for (let i = 0; i <= n; i++)
      m.band(on, (i / n - 0.5) * l - 0.011, (i / n - 0.5) * l + 0.011, 0.02, h - 0.02, 0.022, '#33473a');
    for (const y of [0.115, 0.33, h - 0.025]) m.band(on, -l / 2 - 0.01, l / 2 + 0.01, y, 0.018, 0.026, '#33473a');
  }
  const slope = (y0: number, y1: number, a0: number, a1: number, o: number, c: Paint) => {
    for (const s of [-1, 1]) {
      const q: P3[] = [
        [-o, y0, z + s * a0],
        [o, y0, z + s * a0],
        [o, y1, z + s * a1],
        [-o, y1, z + s * a1],
      ];
      m.face(s > 0 ? q : q.reverse(), c);
    }
  };
  slope(h, h + 0.2, d / 2 + 0.05, 0.16, w / 2 + 0.05, m.roof);
  m.rise(rect(w - 0.1, 0.3, 0, z), h + 0.12, h + 0.27, '#33473a');
  for (const [on, l, s] of sides(0, z, w - 0.1, 0.3))
    if (s % 2 === 0)
      for (let i = 0; i < 12; i++) m.pane(on, ((i + 0.5) / 12 - 0.5) * l, h + 0.205, l / 12 - 0.014, 0.055, 0.003);
  slope(h + 0.27, h + 0.36, 0.19, 0, w / 2, m.roof);
  for (const s of [-1, 1]) {
    const on = flat((s * (w - 0.03)) / 2, z, (s * Math.PI) / 2),
      a = d / 2 + 0.02;
    // Gable: a fan of glass between iron ribs.
    m.face([on(-a, h, 0.008), on(a, h, 0.008), on(0.16, h + 0.2, 0.008), on(-0.16, h + 0.2, 0.008)], ['#7f97a6', 12]);
    for (let i = -4; i <= 4; i++)
      m.bar(on(i * 0.1, h, 0.012), on(i * 0.034, h + 0.2 - (Math.abs(i) > 3 ? 0.02 : 0), 0.012), 0.009, '#33473a');
    const cap = flat((s * w) / 2, z, (s * Math.PI) / 2);
    m.face([cap(-0.19, h + 0.27, -0.001), cap(0.19, h + 0.27, -0.001), cap(0, h + 0.36, -0.001)], '#33473a');
  }
  // Stalls on the square: striped awnings on poles, sloping trays of fruit, crates behind.
  const cloth = ['#c8423a', '#2f7d57', '#d99a2f', '#3b7a9e'];
  for (let i = 0; i < 6; i++) {
    const [x, sz, c] = [-0.68 + (i % 3) * 0.5 + (i > 2 ? 0.08 : 0), 0.36 + (i > 2 ? 0.34 : 0), cloth[(i + v) % 4]];
    for (const a of [-0.17, 0.17])
      for (const b of [-0.09, 0.09])
        m.rod([x + a, 0.02, sz + b], [x + a, b > 0 ? 0.21 : 0.26, sz + b], 0.005, '#8a939a', 8);
    for (let j = 0; j < 10; j++) {
      const [a, b] = [x - 0.19 + j * 0.038, x - 0.152 + j * 0.038],
        q: P3[] = [
          [a, 0.205, sz + 0.12],
          [b, 0.205, sz + 0.12],
          [b, 0.268, sz - 0.11],
          [a, 0.268, sz - 0.11],
        ];
      m.leaf(q, j % 2 ? '#f3efe6' : c);
      m.leaf([q[0], [q[0][0], 0.183, q[0][2]], [q[1][0], 0.183, q[1][2]], q[1]], j % 2 ? '#f3efe6' : c);
    }
    m.rise(rect(0.32, 0.13, x, sz), 0.02, 0.085, ['#9b7146', 4]);
    for (let j = 0; j < 4; j++) {
      const fx = x - 0.118 + j * 0.079,
        ink = ['#c23f2f', '#e0b63a', '#6fa04a', '#dd7a30', '#7d4a78'][(i + j) % 5];
      m.rise(rect(0.072, 0.12, fx, sz), 0.085, 0.1, ['#b98a5a', 4]);
      for (let q = 0; q < 12; q++)
        k.add(
          new T.SphereGeometry(0.0105, 8, 6).translate(
            fx - 0.022 + (q % 3) * 0.022,
            0.105,
            sz - 0.044 + (q >> 2) * 0.03 + (q % 2) * 0.004,
          ),
          ink,
        );
    }
  }
  k.tree(-0.88, 0.9, 1.1);
}
/** Draws the building if it is one of these. */
export function institution(k: Kit, type: string, v: number): boolean {
  const draw = { school, courthouse, exchange, station, market }[type as 'school'];
  if (!draw) return false;
  (draw as (k: Kit, v: number) => void)(k, v);
  return true;
}
