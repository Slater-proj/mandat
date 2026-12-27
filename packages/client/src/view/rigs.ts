/** The machines one can drive, in separate parts so that every joint moves. All face +z, wheels on the ground at y = 0. */

import * as T from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AUGER_AT, BURIED, DRILL, GUN_AT, HOPPER, RACK, RAISE, type RoadKit, SCREED_AT } from '../drive/roadkit.ts';
import { clamp, METRES } from '../drive/scale.ts';
import { HITCHES } from '../drive/specs.ts';
import type { Vehicle } from '../drive/vehicle.ts';
import { say } from '../lang/index.ts';
import { Body, Ram, type Stuff, tyre } from './shop.ts';
import { hue } from './site.ts';

const YELLOW = '#f0a512',
  SHADE = '#c27f0c',
  DARK = '#24272b',
  STEEL = '#8d9398',
  IRON = '#5a5f64',
  WHITE = '#d8dde0',
  EARTH = '#5d3f27',
  GREEN = '#2f7d3a';
/** Bucket seen from the side. Its lip is the origin, the opening looks towards +z. */
const bucket = (w: number, h: number, d: number, teeth: number) => {
  const b = new Body(true),
    curve: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 0.62;
    curve.push([-d * 0.45 - Math.sin(a) * d * 0.55, h * 0.5 - Math.cos(a) * h * 0.5]);
  }
  const back: [number, number][] = [
    [0, 0],
    ...curve,
    [-d * 0.72, h],
    ...curve.map(([z, y]) => [z * 0.93, y * 0.93 + h * 0.035] as [number, number]).reverse(),
    [0, 0.007],
  ];
  b.slab('steel', back, w, IRON, 0, 0);
  const side: [number, number][] = [[0, 0], ...curve, [-d * 0.72, h], [-d * 0.2, h * 0.62]];
  for (const s of [-1, 1]) b.slab('paint', side, 0.012, SHADE, (s * w) / 2, 0.002);
  b.box('steel', 0, -0.003, -0.006, w + 0.008, 0.009, 0.026, STEEL);
  for (let i = 0; i < teeth; i++) {
    const x = ((i + 0.5) / teeth - 0.5) * w * 0.95;
    b.box('steel', x, -0.004, 0.014, 0.014, 0.011, 0.03, '#b3b7ba').box(
      'steel',
      x,
      -0.002,
      0.034,
      0.008,
      0.006,
      0.02,
      '#d5d8da',
    );
  }
  return b.build();
};
/** Heap on board: a rough dome that grows with the load. */
const heap = (w: number, d: number) => {
  // Welded, so that a heap is round and not cut like a gem.
  const raw = new T.IcosahedronGeometry(0.5, 9);
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const g = mergeVertices(raw, 1e-4),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      n = 1 + 0.12 * Math.sin(x * 13 + z * 9) * Math.cos(y * 11) + 0.06 * Math.sin(x * 41) * Math.sin(z * 37 + y * 20);
    p.setXYZ(i, x * w * n, Math.max(0, y) * n, z * d * n);
  }
  g.computeVertexNormals();
  return new Body(true).add('earth', g, EARTH).build();
};
/** Earth on board has the colour of the layer it was dug from. */
const stain = (heap: T.Object3D, tone: number) =>
  heap.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    // Its own material, made the first time: the others keep the colour of topsoil.
    if (m.userData.of !== m.material) m.userData.of = m.material = (m.material as T.MeshLambertMaterial).clone();
    const c = hue(tone);
    (m.material as T.MeshLambertMaterial).color.setRGB(c.r / BROWN.r, c.g / BROWN.g, c.b / BROWN.b);
  });
const BROWN = new T.Color(EARTH);
/** What the driver holds: two joysticks, a steering wheel, or a wheel in front and sticks behind. */
type Gear = 'sticks' | 'wheel' | 'both';
/** Dirt gathers near the ground: tells a part drawn around its own origin how high it really stands. */
const high = <O extends T.Object3D>(o: O, y: number) => {
  for (const m of o.children as T.Mesh[]) {
    m.geometry.translate(0, y, 0);
    m.position.y -= y;
  }
  return o;
};
/** Seat and wheel, the floor of the cab being at y = 0 and its middle at z = 0. */
const fittings = (l: number, gear: Gear) => {
  const b = new Body(true),
    chair = new Body(),
    s = -l * 0.14;
  // Drawn around its own axis: on a backhoe, it turns to face the arm.
  chair
    .box('matte', 0, 0.012, -0.004, 0.075, 0.034, 0.07, '#565c63')
    .box('matte', 0, 0.044, -0.004, 0.082, 0.012, 0.08, '#6d747b')
    .box('matte', 0, 0.05, -0.044, 0.078, 0.092, 0.014, '#6d747b', -0.1);
  if (gear !== 'wheel')
    for (const a of [-1, 1])
      b.box('matte', a * 0.062, 0.0, s + 0.02, 0.024, 0.058, 0.075, '#4e545a').box(
        'matte',
        a * 0.062,
        0.056,
        s + 0.012,
        0.026,
        0.007,
        0.06,
        '#6d747b',
      );
  if (gear !== 'sticks') {
    // Dashboard and its dials, low enough to see the bucket.
    b.box('matte', 0, 0.0, l * 0.42, 0.1, 0.075, 0.026, '#454b51')
      .box('matte', 0, 0.07, l * 0.415, 0.112, 0.014, 0.036, '#565c63')
      .rod('steel', [0, 0.05, l * 0.38], [0, 0.082, l * 0.3], 0.005, IRON);
    for (const a of [-1, 0, 1])
      b.rod('lamp', [a * 0.028, 0.0755, l * 0.404], [a * 0.028, 0.086, l * 0.4], 0.008, '#dfe8d8');
  }
  // Pedals.
  for (const a of [-1, 1]) b.box('steel', a * 0.022, 0.006, l * 0.33, 0.016, 0.004, 0.026, IRON, -0.5);
  return [high(b.build(), 0.24), chair.build()] as const;
};
/** Cab with real windows. `tight`: a boom moves along its right side, nothing may stick out there. The panes are apart: from the seat, a clean windscreen is one nobody sees. */
const cab = (w: number, h: number, l: number, frame = YELLOW, tight = false) => {
  const b = new Body(true),
    glass = new Body(),
    W = w / 2,
    L = l / 2;
  // A roof that sheds the rain: thin at the eaves, crowned in the middle.
  b.slab(
    'paint',
    [
      [-L - 0.02, h - 0.004],
      [L + 0.02, h - 0.004],
      [L + 0.022, h + 0.006],
      [L * 0.72, h + 0.016],
      [L * 0.2, h + 0.021],
      [-L * 0.4, h + 0.021],
      [-L * 0.8, h + 0.015],
      [-L - 0.022, h + 0.006],
    ],
    w + 0.026,
    frame,
    0,
    0.006,
  )
    .box('matte', 0, h - 0.009, 0, w - 0.01, 0.006, l - 0.01, '#b9bdbf')
    .box('matte', 0, -0.004, 0, w, 0.01, l, '#5c6268');
  for (const a of [-1, 1]) {
    b.rod('paint', [a * W, 0, L], [a * W * 0.95, h, L * 0.86], 0.0065, DARK)
      .rod('paint', [a * W, 0, -L], [a * W, h, -L], 0.0065, DARK)
      .rod('paint', [a * W, h * 0.24, L * 0.98], [a * W, h * 0.24, -L], 0.004, DARK)
      .box('paint', a * W, 0, 0, 0.008, h * 0.24, l, frame)
      .box('lamp', a * W * 0.72, h + 0.014, L * 0.95, 0.024, 0.015, 0.014, '#fff4d8');
    glass.box('glass', a * W, h * 0.25, 0, 0.002, h * 0.74, l * 0.93, '#b8d3dc');
    if (tight && a < 0) continue;
    b.rod('steel', [a * (W + 0.02), 0.05, L * 0.6], [a * (W + 0.02), 0.14, L * 0.6], 0.003, STEEL)
      .rod('steel', [a * W, h * 0.72, L], [a * (W + 0.03), h * 0.72, L * 1.05], 0.0025, IRON)
      .box('matte', a * (W + 0.03), h * 0.58, L * 1.05, 0.026, 0.046, 0.006, DARK)
      .box('mirror', a * (W + 0.03), h * 0.58 + 0.002, L * 1.05 - 0.0035, 0.023, 0.042, 0.001, '#ffffff', 0, a * 0.25);
  }
  glass
    .box('glass', 0, h * 0.1, L * 0.95, w * 0.94, h * 0.88, 0.002, '#b8d3dc', -0.05)
    .box('glass', 0, h * 0.3, -L, w * 0.94, h * 0.66, 0.002, '#b8d3dc');
  b.rod('lamp', [W * 0.6, h + 0.014, -L * 0.5], [W * 0.6, h + 0.034, -L * 0.5], 0.01, '#ff8a1c')
    // Wiper, parked at the bottom of the windscreen.
    .rod('matte', [-W * 0.5, h * 0.13, L * 1.0], [W * 0.45, h * 0.17, L * 1.0], 0.0022, '#111');
  return [high(b.build(), 0.2), glass.build()] as const;
};
type P3 = [number, number, number];
/** The same workshop, measured in metres. */
class Shop extends Body {
  constructor() {
    super(true);
  }
  b(k: Stuff, [x, y, z]: P3, [w, h, d]: P3, c: string, rx = 0, ry = 0, rz = 0) {
    return this.box(k, x / 10, y / 10, z / 10, w / 10, h / 10, d / 10, c, rx, ry, rz);
  }
  r(k: Stuff, a: P3, b: P3, r: number, c: string, r2 = r, n = 16) {
    const f = (p: P3): P3 => [p[0] / 10, p[1] / 10, p[2] / 10];
    return this.rod(k, f(a), f(b), r / 10, c, r2 / 10, n);
  }
  s(k: Stuff, pts: [number, number][], w: number, c: string, x = 0, soft = 0.03) {
    return this.slab(
      k,
      pts.map(([z, y]) => [z / 10, y / 10] as [number, number]),
      w / 10,
      c,
      x / 10,
      soft / 10,
    );
  }
}
/** Handrails, steps, mirrors: what makes a machine a workplace. */
const rail = (k: Shop, pts: P3[], r = 0.018) => {
  for (let i = 1; i < pts.length; i++) k.r('matte', pts[i - 1], pts[i], r, '#2b2e31', r, 8);
};
const lamps = (k: Shop, l: P3[], w = 0.2) => {
  for (const p of l)
    k.b('matte', [p[0], p[1] - 0.02, p[2] - 0.03], [w + 0.05, 0.17, 0.07], '#1b1d1f').b(
      'lamp',
      p,
      [w, 0.13, 0.06],
      '#fff4d8',
    );
};
const grille = (k: Shop, x: number, y: number, z: number, w: number, h: number) => {
  k.b('matte', [x, y, z], [w, h, 0.03], '#17191b');
  for (let i = 0; i < 7; i++)
    k.b('steel', [x, y + 0.04 + (i / 7) * h, z + Math.sign(z) * 0.015], [w * 0.94, 0.018, 0.02], IRON);
};
/** Digging bucket: pin at the origin, teeth at `C` along +z, its mouth towards -y. */
const scoop = (wide: number, C: number, deep: number, teeth: number) => {
  const b = new Shop(),
    line: [number, number][] = [
      [-0.12, 0.02],
      [-0.08, deep * 0.42],
      [C * 0.16, deep * 0.82],
      [C * 0.4, deep],
      [C * 0.64, deep * 0.9],
      [C * 0.84, deep * 0.55],
      [C * 0.93, 0.05],
    ],
    inner = line.map(([z, y]) => [z + (z < C * 0.3 ? 0.045 : -0.02), y - 0.045] as [number, number]).reverse();
  b.s('steel', [...line, ...inner], wide, IRON, 0, 0);
  for (const s of [-1, 1]) {
    b.s('paint', [...line, [C * 0.55, -0.1], [0.05, -0.12]], 0.035, SHADE, (s * wide) / 2, 0.01);
    b.s(
      'paint',
      [
        [-0.16, -0.12],
        [0.18, -0.12],
        [0.3, deep * 0.7],
        [0, deep * 0.6],
      ],
      0.04,
      SHADE,
      s * 0.17,
      0.01,
    );
  }
  b.b('steel', [0, 0.0, C * 0.92], [wide + 0.05, 0.05, 0.14], STEEL);
  b.r('steel', [-0.24, 0, 0], [0.24, 0, 0], 0.055, STEEL).r(
    'steel',
    [-0.24, 0.28, -0.02],
    [0.24, 0.28, -0.02],
    0.045,
    STEEL,
  );
  for (let i = 0; i < teeth; i++) {
    const x = ((i + 0.5) / teeth - 0.5) * wide * 0.94;
    b.b('steel', [x, 0.0, C * 0.95], [0.09, 0.07, 0.16], '#8f9498').b(
      'steel',
      [x, 0.018, C * 1.0],
      [0.06, 0.035, 0.16],
      '#c9cdd0',
    );
  }
  return b.build();
};
/** Steel boom seen from the side: `bow` metres above the straight line, on the way from its foot to its head. */
const beam = (L: number, w: number, h: number, bow: number, c = YELLOW, tail = 0) => {
  const up: [number, number][] = [],
    down: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8,
      y = bow * Math.sin(Math.PI * t ** 0.8),
      e = h * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12))) * 0.5;
    up.push([-tail + t * (L + tail), y + e]);
    down.push([-tail + t * (L + tail), y - e]);
  }
  const b = new Shop().s('paint', [...up, ...down.reverse()], w, c, 0, 0.025);
  // Weld plates and pins.
  for (const z of [0, L]) b.r('steel', [-w * 0.72, 0, z], [w * 0.72, 0, z], h * 0.17, STEEL);
  // Oil lines run along the top.
  for (const x of [-0.05, 0.05])
    for (let i = 1; i < 8; i++)
      b.r(
        'matte',
        [x, up[i][1] + 0.03, up[i][0]],
        [x, up[i + 1]?.[1] + 0.03 || up[i][1], up[i + 1]?.[0] ?? up[i][0]],
        0.016,
        '#1c1e20',
        0.016,
        6,
      );
  return high(b.build(), 0.13);
};
/** Section of a telescopic boom, `L` metres long: sheet steel, flat on top, folded five times underneath. */
const folded = (w: number, h: number, L: number) => {
  const p: [number, number][] = [
      [-0.5, 0.42],
      [-0.42, 0.5],
      [0.42, 0.5],
      [0.5, 0.42],
      [0.5, -0.12],
      [0.38, -0.36],
      [0.16, -0.5],
      [-0.16, -0.5],
      [-0.38, -0.36],
      [-0.5, -0.12],
    ],
    f = new T.Shape(p.map(([x, y]) => new T.Vector2(c10(x * w), c10(y * h))));
  return new T.ExtrudeGeometry(f, { depth: c10(L), bevelEnabled: false });
};
/** A mudguard seen from the side, around a wheel whose hub is at `z, y`. */
const arch = (z: number, y: number, r: number, thick: number): [number, number][] => {
  const at = (q: number, R: number): [number, number] => {
      const a = (0.12 + (q / 12) * 0.76) * Math.PI;
      return [z + Math.cos(a) * R, y + Math.sin(a) * R];
    },
    all = [...Array(13).keys()];
  return [...all.map((q) => at(q, r + thick)), ...all.reverse().map((q) => at(q, r))];
};
/** Frame of a track: sprocket, idler, rollers. The shoes are drawn apart since they run. */
interface Belted {
  x: number;
  l: number;
  r: number;
  w: number;
}
const crawler = (k: Shop, t: Belted) => {
  const h = t.l / 2;
  for (const s of [-1, 1]) {
    k.b('paint', [s * t.x, t.r * 0.62, 0], [t.w * 0.55, t.r * 0.75, t.l * 0.92], SHADE).b(
      'paint',
      [s * t.x, t.r * 1.5, 0],
      [t.w * 0.5, 0.06, t.l * 0.5],
      DARK,
    );
    const wheel = (z: number, y: number, r: number) =>
      k.r('steel', [s * (t.x - t.w * 0.34), y, z], [s * (t.x + t.w * 0.34), y, z], r, IRON, r, 20);
    wheel(-h, t.r, t.r * 0.82);
    wheel(h, t.r, t.r * 0.82);
    for (let i = 0; i < 7; i++) wheel(((i + 0.5) / 7 - 0.5) * t.l * 0.86, 0.15, 0.12);
    for (const z of [-0.2, 0.2]) wheel(z * t.l, t.r * 1.78, 0.08);
    for (const z of [-h, h])
      k.r('paint', [s * (t.x + t.w * 0.33), t.r, z], [s * (t.x + t.w * 0.4), t.r, z], t.r * 0.45, SHADE);
  }
};
const TRACKS = {
  shovel: { x: 1.2, l: 3.7, r: 0.45, w: 0.6 },
  dozer: { x: 1.0, l: 2.95, r: 0.46, w: 0.61 },
  paver: { x: 0.98, l: 2.7, r: 0.36, w: 0.32 },
};
/** Standing height of a pole above the ground, its thickness at the foot and at the top, in metres. */
export const POLE = { tall: 8.6, r: 0.13, top: 0.085 };
const WOOD = '#6e543a';
/** A pole of treated pine, its foot at the origin: iron bands, cross arm, three insulators of brown porcelain. */
export function mast(): T.Group {
  const k = new Shop(),
    H = POLE.tall;
  k.r('matte', [0, -BURIED * METRES, 0], [0, H, 0], POLE.r, WOOD, POLE.top, 14)
    .b('matte', [0, H - 0.75, 0.1], [2.1, 0.13, 0.1], '#5d4630')
    .r('steel', [-0.55, H - 0.7, 0.12], [0, H - 1.35, 0.1], 0.018, IRON, 0.018, 6)
    .r('steel', [0.55, H - 0.7, 0.12], [0, H - 1.35, 0.1], 0.018, IRON, 0.018, 6)
    .r('steel', [0, H - 0.02, 0], [0, H + 0.04, 0], 0.1, '#3a3f44', 0.07, 14)
    .b('steel', [0, 2.1, 0.135], [0.2, 0.26, 0.012], '#e8c21c');
  for (const x of WIRES) {
    const y = x ? H - 0.62 : H + 0.04,
      z = x ? 0.1 : 0;
    k.r('steel', [x, y, z], [x, y + 0.1, z], 0.014, IRON, 0.014, 6);
    for (let i = 0; i < 3; i++)
      k.r('paint', [x, y + 0.09 + i * 0.045, z], [x, y + 0.125 + i * 0.045, z], 0.06 - i * 0.008, '#5a2f1c', 0.035, 12);
  }
  return k.build();
}
/** Where the three wires hold on the arm, from its middle, in metres; the middle one sits on the head of the pole. */
export const WIRES = [-0.92, 0, 0.92];
/** Height of a wire on its insulator. */
export const wireAt = (x: number) => (x ? POLE.tall - 0.39 : POLE.tall + 0.27);
/** An earth screw, its tip at the origin, `L` metres long. */
const screw = (L: number, r: number) => {
  const p: number[] = [],
    ix: number[] = [],
    n = Math.round(L * 34);
  for (let i = 0; i <= n; i++) {
    const a = i * 0.46,
      y = (i / n) * L,
      R = r * Math.min(1, 0.45 + y * 1.4);
    p.push(Math.sin(a) * 0.03, y + 0.02, Math.cos(a) * 0.03, Math.sin(a) * R, y, Math.cos(a) * R);
    const o = i * 2;
    if (i < n) ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 1, o, o + 3, o + 1, o + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      p.map((v) => v / 10),
      3,
    ),
  );
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return new Shop()
    .add('steel', g, STEEL)
    .r('steel', [0, 0.04, 0], [0, L, 0], 0.045, IRON, 0.045, 12)
    .r('steel', [0, -0.12, 0], [0, 0.05, 0], 0.005, '#c9cdd0', 0.05, 8)
    .build();
};
const c10 = (v: number) => v / METRES;

/** Part of a mouldboard between two heights: upright at the share, then it leans over and turns the slice of earth. */
function share(x: number, z: number, from: number, to: number): T.BufferGeometry {
  const at = (u: number, v: number, back: number): P3 => {
    const y = from + (to - from) * v,
      lean = (y / 0.56) ** 1.7 * (0.06 + u * 0.3);
    return [
      x - 0.02 - u * 0.36 - lean + Math.sin(u * Math.PI) * 0.03 + back * 0.018,
      y + u * 0.05,
      z + 0.3 - u * 0.78 - v * 0.05 - back * 0.012,
    ];
  };
  const p: number[] = [],
    quad = (a: P3, b: P3, c: P3, d: P3) => {
      for (const q of [a, b, c, a, c, d]) p.push(q[0] / 10, q[1] / 10, q[2] / 10);
    },
    [N, M] = [10, 5];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const [a, b, c, d] = [i / N, (i + 1) / N, j / M, (j + 1) / M];
      quad(at(a, c, 0), at(b, c, 0), at(b, d, 0), at(a, d, 0));
      quad(at(a, d, 1), at(b, d, 1), at(b, c, 1), at(a, c, 1));
      if (!j) quad(at(a, 0, 1), at(b, 0, 1), at(b, 0, 0), at(a, 0, 0));
      if (j === M - 1) quad(at(a, 1, 0), at(b, 1, 0), at(b, 1, 1), at(a, 1, 1));
      if (!i) quad(at(0, c, 1), at(0, c, 0), at(0, d, 0), at(0, d, 1));
      if (i === N - 1) quad(at(1, c, 0), at(1, c, 1), at(1, d, 1), at(1, d, 0));
    }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'uv',
    new T.Float32BufferAttribute(
      p.flatMap((_, i) => (i % 3 ? [] : [p[i + 2], p[i + 1]])),
      2,
    ),
  );
  g.computeVertexNormals();
  return g;
}
export class Rig {
  readonly group = new T.Group();
  /** What would stand in the way of the driver's eyes. */
  /** The front half of a machine that bends in the middle. */
  private nose = new T.Group();
  private wheels: { m: T.Object3D; n: number }[] = [];
  private lifts = new T.Group();
  private scoop = new T.Group();
  private pile: T.Object3D | null = null;
  /** Everything that turns with the arm. */
  private post = new T.Group();
  private boom: T.Object3D | null = null;
  private stick: T.Object3D | null = null;
  private claw = new T.Group();
  private armPile: T.Object3D | null = null;
  private jaws: T.Object3D[] = [];
  private hung = '';
  private bed: T.Group | null = null;
  private bedPile: T.Object3D | null = null;
  private pads: T.InstancedMesh | null = null;
  private rams: Record<string, Ram[]> = {};
  private legs: T.Object3D[] = [];
  private tail = new T.Group();
  private tele: T.Object3D[] = [];
  private cable: T.Mesh | null = null;
  private hook: T.Object3D | null = null;
  private rip: T.Object3D | null = null;
  private wagon: { g: T.Group; bed: T.Group; pile: T.Object3D; wheels: T.Object3D[] } | null = null;
  private flash: T.Mesh | null = null;
  private wiper: T.Object3D | null = null;
  /** Hopper, gun or auger of the road builders, set by the site. */
  kit: RoadKit | null = null;
  private mixPile: T.Object3D | null = null;
  private plate = new T.Group();
  private gun = new T.Group();
  private derrick: { arm: T.Group; screw: T.Object3D; rod: T.Object3D; pole: T.Object3D; rack: T.Object3D[] } | null =
    null;
  constructor(private d: Vehicle) {
    this.nose.add(this.lifts, this.scoop);
    this.group.add(this.nose, this.post, this.tail);
    this[d.kind]();
    const s = d.soles;
    s.forEach((o, n) => {
      if (o.kind === 1) return;
      const m = new T.Group();
      if (o.kind === 3) {
        if (o.x < 0) return;
        m.add(this.drum());
        m.position.set(0, c10(o.r), c10(o.z));
      } else {
        m.add(
          tyre(
            c10(o.r),
            c10(o.w * 2),
            d.kind === 'truck' || d.kind === 'poler' ? '#c9ced1' : d.kind === 'tractor' ? '#d9d2bd' : '#e9e4d8',
            d.kind === 'truck' || d.kind === 'poler' ? 12 : o.r > 0.6 ? 18 : 14,
          ),
        );
        m.position.set(c10(o.x), c10(o.r), c10(o.z));
      }
      m.rotation.order = 'YXZ';
      (d.spec.bend !== undefined && o.z > 0 ? this.nose : this.group).add(m);
      this.wheels.push({ m, n });
    });
  }
  private put(o: T.Object3D | Body, to: T.Object3D = this.group) {
    const m = o instanceof Body ? o.build() : o;
    to.add(m);
    return m;
  }
  /** Floor of the cab, and what the driver holds. */
  private booth = new T.Group();
  private panes: T.Object3D | null = null;
  private sticks: T.Object3D[] = [];
  private helm: T.Object3D | null = null;
  private chair: T.Object3D | null = null;
  private dial: { g: CanvasRenderingContext2D; t: T.CanvasTexture } | null = null;
  private told = 0;
  private room = 0.2;
  private cabin(at: P3, [w, h, l]: P3, gear: Gear, to: T.Object3D = this.group, shell = true) {
    const [inside, chair] = fittings(l, gear);
    chair.position.z = -l * 0.14;
    this.chair = chair;
    this.room = l;
    this.booth.position.set(c10(at[0]), c10(at[1]), c10(at[2]));
    this.booth.add(inside, chair);
    if (shell) {
      const [box, panes] = cab(
        w,
        h,
        l,
        this.d.kind === 'tractor' ? GREEN : YELLOW,
        this.d.kind === 'shovel' || this.d.kind === 'crane',
      );
      this.booth.add(box, panes);
      this.panes = panes;
    }
    // The screen every driver looks at: engine speed, water, fuel.
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 112;
      const g = c.getContext('2d');
      if (g) {
        const t = new T.CanvasTexture(c),
          m = new T.Mesh(new T.PlaneGeometry(0.03, 0.021), new T.MeshBasicMaterial({ map: t, toneMapped: false }));
        t.colorSpace = T.SRGBColorSpace;
        const right = -w * 0.36;
        m.position.set(
          gear === 'sticks' ? right : -0.034,
          gear === 'sticks' ? 0.078 : 0.098,
          l * (gear === 'sticks' ? 0.34 : 0.4),
        );
        m.rotation.set(-0.35, Math.PI + (gear === 'sticks' ? -0.5 : -0.2), 0, 'YXZ');
        // Its box turns with it.
        m.add(new Body().box('matte', 0, -0.0125, -0.0032, 0.034, 0.025, 0.005, '#202326').build());
        this.booth.add(m);
        this.dial = { g, t };
      }
    }
    // Two lights: the ceiling lamp of the cab, always on while the engine runs, softens the shade of the roof.
    const amber = new T.Mesh(
      new T.CylinderGeometry(0.0075, 0.009, 0.014, 14),
      new T.MeshStandardMaterial({ color: '#ff8a1c', emissive: '#ff7a10', emissiveIntensity: 0, roughness: 0.3 }),
    );
    amber.position.set(shell ? w * 0.3 : 0, h + 0.03, shell ? -l * 0.25 : 0);
    this.flash = amber;
    this.booth.add(amber);
    const wipe = new Body().rod('matte', [0, 0, 0], [0, h * 0.5, -l * 0.02], 0.0018, '#111').build();
    wipe.position.set(-w * 0.1, h * 0.2, l * 0.5 + 0.001);
    this.wiper = wipe;
    if (shell) this.booth.add(wipe);
    const s = -l * 0.14,
      // The sticks of a backhoe stand behind the seat, which turns round.
      turned = gear === 'both' ? -1 : 1;
    if (gear !== 'wheel')
      for (const a of [-1, 1]) {
        const g = new T.Group();
        g.add(
          new Body()
            .rod('steel', [0, 0, 0], [0, 0.026, 0], 0.0026, STEEL)
            .rod('matte', [0, 0.022, 0], [0, 0.046, 0.002], 0.0056, '#121315', 0.0046)
            .box('lamp', 0, 0.045, 0.002, 0.003, 0.002, 0.003, '#d33')
            .build(),
        );
        g.position.set(a * 0.062 * turned, 0.06, s + 0.036 * turned);
        this.sticks.push(g);
        this.booth.add(g);
      }
    if (gear !== 'sticks') {
      const rim = new T.TorusGeometry(0.032, 0.0036, 10, 36),
        g = new T.Group();
      g.add(
        new Body()
          .add('matte', rim, '#17191b')
          .box('matte', 0, -0.004, 0, 0.06, 0.007, 0.004, '#22262a')
          .rod('matte', [0, 0, -0.004], [0, 0, 0.006], 0.009, '#22262a')
          .build(),
      );
      g.position.set(0, 0.086, l * 0.29);
      g.rotation.order = 'YXZ';
      g.rotation.x = 1.05;
      this.helm = g;
      this.booth.add(g);
    }
    to.add(this.booth);
  }
  /** Where the driver sits, looks from, and what their hands hold, in the world. `eye`: where the head really is. */
  driver() {
    this.group.updateMatrixWorld(true);
    const back = this.d.arming && this.d.kind === 'loader',
      s = -this.room * 0.14,
      base = new T.Matrix4()
        .makeRotationY(back ? Math.PI : 0)
        .setPosition(0, 0, s)
        .premultiply(this.booth.matrixWorld),
      at = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(base),
      round = (a: number) =>
        // A hand at a quarter to three.
        new T.Matrix4()
          .makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-a, 0, 0), new T.Vector3(-a * 0.35, 0.1, 0.93).normalize())
          .setPosition(a * 0.032, 0.008, -0.007)
          .premultiply(this.helm!.matrixWorld),
      over = (k: number, a: number) =>
        new T.Matrix4()
          .makeBasis(
            new T.Vector3(-a, 0.25, 0).normalize(),
            new T.Vector3(a * 0.55, 0.8, -0.2).normalize(),
            new T.Vector3(-a * 0.2, -0.3, 0.93).normalize(),
          )
          .setPosition(a * 0.006, 0.05, -0.009)
          .premultiply(
            new T.Matrix4()
              .extractRotation(base)
              .setPosition(new T.Vector3().setFromMatrixPosition(this.sticks[k].matrixWorld)),
          ),
      hold = this.sticks.length && (!this.helm || back),
      m = base.elements;
    // Right hand on the side of -x.
    return {
      seat: at(0, 0.048, 0),
      eye: at(0, 0.158, 0.014),
      a: Math.atan2(m[8], m[10]),
      hands: hold ? { right: over(0, -1), left: over(1, 1) } : { right: round(-1), left: round(1) },
    };
  }
  private ram(k: string, r: number, n = 1, to: T.Object3D = this.group) {
    this.rams[k] = Array.from({ length: n }, () => {
      const q = new Ram(c10(r));
      to.add(q.group);
      return q;
    });
  }
  private set(k: string, i: number, a: P3, b: P3) {
    this.rams[k][i].set(c10(a[0]), c10(a[1]), c10(a[2]), c10(b[0]), c10(b[1]), c10(b[2]));
  }

  // --- One model each. Metres; the left of the machine is +x ---
  private loader() {
    const k = new Shop()
      .b('matte', [0, 0.62, 0.1], [0.75, 0.42, 4.1], DARK)
      .s(
        'paint',
        [
          [0.15, 1.0],
          [2.05, 0.95],
          [2.12, 1.3],
          [1.95, 1.52],
          [0.15, 1.75],
        ],
        0.95,
        YELLOW,
      )
      .r('steel', [0.3, 1.5, 1.2], [0.3, 2.35, 1.16], 0.045, IRON)
      .r('matte', [-0.05, 1.6, 0.85], [-0.05, 1.82, 0.85], 0.1, DARK)
      .b('paint', [0, 0.98, -0.55], [1.35, 0.14, 1.35], SHADE)
      .b('paint', [0, 0.42, -1.6], [2.1, 0.75, 0.2], YELLOW)
      .b('steel', [0, 0.75, -1.72], [1.9, 0.12, 0.12], STEEL);
    grille(k, 0, 1.0, 2.13, 0.7, 0.36);
    lamps(
      k,
      [
        [0.36, 1.36, 2.02],
        [-0.36, 1.36, 2.02],
      ],
      0.18,
    );
    for (const s of [-1, 1]) {
      k.b('paint', [s * 0.86, 1.5, -0.82], [0.56, 0.06, 1.35], YELLOW).b(
        'paint',
        [s * 0.62, 0.55, 0.15],
        [0.3, 0.4, 0.75],
        DARK,
      );
      for (const y of [0.42, 0.75]) k.b('steel', [s * 0.78, y, 0.02], [0.28, 0.03, 0.3], IRON);
      const a = this.put(beam(2.1, 0.13, 0.26, 0.12), this.lifts);
      a.position.x = s * c10(0.56);
      a.userData.arm = true;
    }
    this.put(k);
    this.cabin([0, 1.12, -0.55], [0.142, 0.182, 0.17], 'both');
    this.ram('lift', 0.055, 2);
    this.ram('curl', 0.045, 2);
    this.shovelHead(9);
    this.limb();
    for (const s of [-1, 1]) {
      const g = this.put(
        new Shop()
          .r('paint', [0, 0, 0], [0, -0.75, 0], 0.09, YELLOW)
          .r('steel', [0, -0.7, 0], [0, -0.95, 0], 0.055, STEEL)
          .b('steel', [0, -1.0, 0], [0.42, 0.06, 0.42], IRON),
      );
      g.userData.x = s;
      this.legs.push(g);
    }
  }
  /** Bucket in front of a loader: hung at its pin, lip at `C` ahead and `up` below. */
  private shovelHead(teeth: number) {
    const s = this.d.spec.front!,
      b = bucket(c10(s.wide), c10(s.tall), c10(s.C + 0.12), teeth);
    b.position.set(0, -c10(s.up), c10(s.C));
    this.scoop.add(b);
    this.pile = this.put(heap(c10(s.wide * 0.94), c10(s.C)), this.scoop);
  }
  /** The digging arm: boom, stick, tool and their rams. */
  private limb() {
    const a = this.d.arm!,
      s = a.s,
      small = s.back;
    this.post.position.z = c10(s.ring);
    if (small)
      this.put(
        new Shop()
          .r('paint', [0, 0.4, 0.05], [0, 1.15, 0.05], 0.16, SHADE)
          .b('paint', [0, 0.5, 0.2], [0.5, 0.5, 0.25], SHADE),
        this.post,
      );
    this.boom = this.put(beam(s.A, small ? 0.2 : 0.46, small ? 0.36 : 0.72, small ? 0.34 : 0.62), this.post);
    this.stick = this.put(
      beam(s.B, small ? 0.17 : 0.36, small ? 0.26 : 0.5, 0.0, YELLOW, small ? 0.35 : 0.75),
      this.post,
    );
    this.post.add(this.claw);
    this.ram('boom', small ? 0.06 : 0.085, small ? 1 : 2, this.post);
    this.ram('stick', small ? 0.05 : 0.085, 1, this.post);
    this.ram('bucket', small ? 0.042 : 0.07, 1, this.post);
  }
  /** Changes the tool at the end of the arm. */
  private hang() {
    const a = this.d.arm!;
    if (this.hung === a.gear) return;
    this.hung = a.gear;
    for (const o of [...this.claw.children]) {
      o.removeFromParent();
      o.traverse((m) => m instanceof T.Mesh && m.geometry.dispose());
    }
    this.jaws = [];
    this.armPile = null;
    const C = a.g.C * a.k,
      w = a.wide;
    if (a.g.cap) {
      this.put(
        scoop(
          w,
          C,
          C * (a.gear === 'ditch' ? 0.48 : 0.58),
          a.gear === 'ditch' ? 0 : a.gear === 'trench' ? 3 : a.s.back ? 4 : 5,
        ),
        this.claw,
      );
      this.armPile = this.put(heap(c10(w * 0.94), c10(C * 0.86)), this.claw);
    } else if (a.gear === 'hammer')
      this.put(
        new Shop()
          .b('paint', [0, -0.24, 0.55], [0.42, 0.48, 1.15], SHADE)
          .b('steel', [0, -0.27, -0.02], [0.5, 0.54, 0.16], IRON)
          .r('steel', [0, 0, 1.1], [0, 0, 1.82], 0.075, STEEL)
          .r('steel', [0, 0, 1.8], [0, 0, 2.0], 0.075, '#c9cdd0', 0.012)
          .r('matte', [0.12, 0.25, 0.1], [0.1, 0.3, -0.5], 0.03, '#1c1e20'),
        this.claw,
      );
    else {
      const saw = a.gear === 'saw';
      this.put(
        new Shop()
          .r('steel', [0, 0, 0], [0, 0, 0.32], 0.2, IRON)
          .b('paint', [0, -0.28, 0.3], [0.6, 0.56, 0.24], saw ? '#c23b22' : SHADE)
          .r('matte', [0.16, 0.2, 0.3], [0.1, 0.3, -0.4], 0.03, '#1c1e20'),
        this.claw,
      );
      for (const s of [-1, 1]) {
        const j = this.put(
          new Shop()
            .s(
              'steel',
              [
                [0, -0.1],
                [0.45, -0.32],
                [0.95, -0.16],
                [0.98, 0.02],
                [0.7, -0.02],
                [0.4, -0.08],
                [0.02, 0.12],
              ],
              saw ? 0.12 : 0.5,
              IRON,
              0,
              0.01,
            )
            .b('steel', [0, 0, 0.95], [saw ? 0.14 : 0.56, 0.03, 0.12], STEEL),
          this.claw,
        );
        j.position.set(saw ? c10(s * 0.12) : 0, c10(s * -0.2), c10(0.42));
        j.userData.s = s;
        this.jaws.push(j);
      }
    }
  }
  private shoes(t: Belted) {
    const g = new Shop()
      .b('steel', [0, -0.02, 0], [t.w, 0.045, 0.19], '#43484d')
      .b('steel', [0, -0.055, 0.02], [t.w, 0.045, 0.035], '#5b6065')
      .build();
    const m = g.children[0] as T.Mesh,
      n = Math.round((2 * t.l + 2 * Math.PI * t.r) / 0.2);
    this.pads = new T.InstancedMesh(m.geometry, m.material, n * 2);
    this.pads.castShadow = this.pads.receiveShadow = true;
    this.pads.frustumCulled = false;
    this.pads.userData.t = t;
    this.group.add(this.pads);
  }
  private dozer() {
    const k = new Shop()
      .b('matte', [0, 0.55, -0.1], [1.3, 0.55, 3.2], DARK)
      .s(
        'paint',
        [
          [-0.05, 1.05],
          [1.72, 1.02],
          [1.76, 1.62],
          [1.6, 1.75],
          [-0.05, 1.98],
        ],
        1.1,
        YELLOW,
      )
      .b('paint', [0, 1.05, -1.25], [1.7, 0.42, 0.9], YELLOW)
      .r('steel', [0.4, 1.7, 0.9], [0.4, 2.55, 0.86], 0.055, IRON)
      .r('matte', [-0.36, 1.68, 0.95], [-0.36, 1.95, 0.95], 0.1, DARK);
    grille(k, 0, 1.08, 1.77, 0.86, 0.5);
    crawler(k, TRACKS.dozer);
    lamps(
      k,
      [
        [0.36, 1.64, 1.66],
        [-0.36, 1.64, 1.66],
      ],
      0.18,
    );
    for (const s of [-1, 1]) {
      k.b('paint', [s * 1.0, 1.0, -0.5], [0.66, 0.06, 2.0], YELLOW).b(
        'steel',
        [s * 1.18, 0.72, 0.4],
        [0.3, 0.04, 0.4],
        IRON,
      );
      rail(k, [
        [s * 0.8, 1.06, 0.1],
        [s * 0.8, 1.95, 0.06],
        [s * 0.72, 1.95, -0.05],
      ]);
      const a = this.put(new Shop().b('paint', [0, -0.12, 1.2], [0.16, 0.24, 2.45], SHADE).build(), this.lifts);
      a.position.x = c10(s * 1.42);
    }
    this.put(k);
    this.rip = this.put(
      new Shop()
        .b('paint', [0, 0.55, -0.35], [1.9, 0.22, 0.22], SHADE)
        .b('paint', [0.45, 0.4, 0.0], [0.12, 0.2, 0.8], SHADE)
        .b('paint', [-0.45, 0.4, 0.0], [0.12, 0.2, 0.8], SHADE)
        .b('steel', [0, -0.3, -0.42], [0.08, 0.95, 0.16], IRON, 0.12)
        .b('steel', [0.8, -0.3, -0.42], [0.08, 0.95, 0.16], IRON, 0.12)
        .b('steel', [-0.8, -0.3, -0.42], [0.08, 0.95, 0.16], IRON, 0.12),
    );
    this.cabin([0, 1.42, -0.7], [0.15, 0.17, 0.16], 'sticks');
    this.shoes(TRACKS.dozer);
    this.ram('lift', 0.055, 2);
    this.blade();
  }
  /** Blade: lip at the origin of its group. */
  private blade() {
    const f = this.d.spec.front!,
      b = new Shop(),
      face: [number, number][] = [],
      H = f.tall,
      w = f.wide;
    for (let i = 0; i <= 10; i++)
      face.push([-Math.sin((i / 10) * Math.PI) * H * 0.17 + (i / 10) * 0.08, 0.06 + (i / 10) * (H - 0.06)]);
    b.s('paint', [...face, ...face.map(([z, y]) => [z - 0.07, y] as [number, number]).reverse()], w, YELLOW, 0, 0.01).b(
      'steel',
      [0, -0.02, 0.0],
      [w + 0.03, 0.16, 0.05],
      STEEL,
      -0.2,
    );
    for (let i = 0; i < 9; i++)
      b.r(
        'steel',
        [(i / 8 - 0.5) * w * 0.94, 0.09, 0.02],
        [(i / 8 - 0.5) * w * 0.94, 0.09, 0.05],
        0.022,
        '#dfe2e4',
        0.022,
        8,
      );
    if (f.kind === 'blade') {
      for (const s of [-1, 1])
        b.s(
          'paint',
          [
            [0.06, 0],
            [0.16, H * 0.5],
            [0.08, H],
            [-0.28, H * 0.86],
            [-0.28, 0.1],
          ],
          0.05,
          SHADE,
          (s * w) / 2,
          0.01,
        );
      for (const x of [-0.3, -0.1, 0.1, 0.3]) b.b('paint', [x * w, 0.15, -0.32], [0.1, H * 0.72, 0.16], SHADE);
    } else b.b('steel', [0, H * 0.45, -0.22], [w * 0.7, 0.12, 0.16], IRON);
    this.put(b, this.scoop);
  }
  private shovel() {
    const t = TRACKS.shovel,
      k = new Shop()
        .b('matte', [0, 0.52, 0], [1.9, 0.42, 1.5], DARK)
        .b('matte', [0, 0.5, 0.85], [1.75, 0.3, 0.35], DARK, 0, 0.2)
        .b('matte', [0, 0.5, -0.85], [1.75, 0.3, 0.35], DARK, 0, -0.2)
        .r('steel', [0, 0.9, 0], [0, 1.08, 0], 0.62, IRON, 0.62, 30);
    crawler(k, t);
    this.put(k);
    this.shoes(t);
    this.limb();
    const h = new Shop()
      .b('paint', [0, 1.05, -0.65], [2.65, 0.16, 3.5], SHADE)
      // Engine bay and counterweight.
      .s(
        'paint',
        [
          [-2.45, 1.15],
          [-0.62, 1.15],
          [-0.62, 2.12],
          [-1.9, 2.16],
          [-2.45, 1.95],
        ],
        2.7,
        YELLOW,
        0,
        0.05,
      )
      .s(
        'matte',
        [
          [-2.72, 1.12],
          [-2.3, 1.12],
          [-2.3, 1.95],
          [-2.6, 1.86],
          [-2.76, 1.5],
        ],
        2.6,
        '#3a3f44',
        0,
        0.06,
      )
      .b('paint', [-0.98, 1.16, 0.12], [0.7, 0.78, 1.35], YELLOW)
      .b('steel', [0, 1.2, 0.28], [0.62, 0.42, 0.55], IRON)
      .r('steel', [-0.9, 2.1, -1.5], [-0.9, 2.62, -1.53], 0.06, IRON)
      .b('matte', [0.2, 2.13, -1.3], [1.1, 0.05, 0.8], '#26292c');
    for (let i = 0; i < 7; i++) h.b('steel', [1.36, 1.3 + i * 0.09, -1.5], [0.03, 0.025, 1.1], IRON);
    rail(h, [
      [-1.28, 1.95, 0.7],
      [-1.28, 2.35, 0.7],
      [-1.28, 2.35, -0.6],
      [-1.28, 2.1, -0.6],
    ]);
    rail(h, [
      [-1.2, 2.15, -0.7],
      [-1.2, 2.55, -0.7],
      [-1.2, 2.55, -2.1],
      [1.2, 2.55, -2.1],
      [1.2, 2.1, -2.1],
    ]);
    lamps(h, [[-0.98, 1.95, 0.74]], 0.2);
    this.put(h, this.post);
    // The cab sits on the left of the boom, as on real ones.
    this.cabin([0.93, 1.16, 0.22], [0.1, 0.178, 0.175], 'sticks', this.post);
  }
  private wheeler() {
    const k = new Shop()
      .b('matte', [0, 0.65, -1.4], [0.95, 0.5, 2.7], DARK)
      .s(
        'paint',
        [
          [-2.75, 1.0],
          [-0.95, 1.1],
          [-0.95, 2.05],
          [-2.3, 1.98],
          [-2.75, 1.7],
        ],
        1.45,
        YELLOW,
        0,
        0.05,
      )
      .s(
        'matte',
        [
          [-2.95, 0.62],
          [-2.5, 0.62],
          [-2.5, 1.25],
          [-2.9, 1.2],
        ],
        2.3,
        '#3a3f44',
        0,
        0.05,
      )
      .r('steel', [0.45, 2.0, -1.7], [0.45, 2.65, -1.74], 0.06, IRON)
      .b('paint', [0, 1.32, -0.3], [1.7, 0.16, 1.5], SHADE);
    grille(k, 0, 1.3, -2.77, 0.95, 0.45);
    for (const s of [-1, 1]) {
      k.b('paint', [s * 1.02, 1.5, -1.55], [0.64, 0.06, 1.5], YELLOW);
      for (const y of [0.55, 0.9, 1.22]) k.b('steel', [s * 1.0, y, -0.28], [0.35, 0.035, 0.42], IRON);
      rail(k, [
        [s * 1.18, 1.1, -0.05],
        [s * 1.18, 2.3, -0.05],
        [s * 1.0, 2.3, -0.05],
      ]);
    }
    this.put(k);
    const n = new Shop().b('matte', [0, 0.65, 0.9], [0.85, 0.55, 1.9], DARK).s(
      'paint',
      [
        [0.25, 1.1],
        [1.05, 1.1],
        [1.0, 2.1],
        [0.6, 2.12],
      ],
      0.9,
      YELLOW,
      0,
      0.04,
    );
    for (const s of [-1, 1]) {
      n.b('paint', [s * 1.02, 1.5, 1.55], [0.64, 0.06, 1.35], YELLOW).b(
        'paint',
        [s * 0.95, 1.55, 0.95],
        [0.1, 0.5, 0.1],
        DARK,
      );
      lamps(n, [[s * 0.98, 2.0, 1.0]], 0.2);
      const a = this.put(beam(2.45, 0.16, 0.42, 0.2), this.lifts);
      a.position.x = c10(s * 0.5);
    }
    this.put(n, this.nose);
    this.cabin([0, 1.48, -0.42], [0.148, 0.178, 0.165], 'wheel');
    this.ram('lift', 0.075, 2, this.nose);
    this.ram('curl', 0.085, 1, this.nose);
    this.shovelHead(9);
  }
  private truck() {
    this.lorry();
    this.hopper(this.d.spec.bed!, this.group, true);
    this.ram('tip', 0.1);
  }
  /** Chassis and hollow cab of a lorry, whatever it carries. */
  private lorry() {
    const k = new Shop()
      .b('matte', [0, 0.72, -0.4], [0.85, 0.32, 7.0], DARK)
      // A hollow cab: lower half, pillars, roof.
      .s(
        'paint',
        [
          [3.55, 1.0],
          [3.72, 1.0],
          [3.78, 2.02],
          [3.68, 2.06],
        ],
        2.45,
        WHITE,
        0,
        0.03,
      )
      .b('paint', [0, 1.0, 1.95], [2.45, 1.15, 0.1], WHITE)
      .s(
        'paint',
        [
          [1.9, 3.0],
          [3.55, 3.0],
          [3.68, 3.05],
          [3.4, 3.2],
          [2.9, 3.27],
          [1.95, 3.27],
        ],
        2.48,
        WHITE,
        0,
        0.06,
      )
      // Visor over the windscreen, bar of the bumper.
      .b('glass', [0, 2.88, 3.72], [2.3, 0.02, 0.3], '#2b3238', 0.5)
      .r('steel', [-1.2, 0.98, 3.8], [1.2, 0.98, 3.8], 0.035, STEEL)
      .b('matte', [0, 1.05, 2.85], [2.35, 0.07, 1.7], '#5c6268')
      .b('matte', [0, 1.72, 3.46], [2.32, 0.34, 0.36], '#4c5258')
      .b('paint', [0, 0.55, 3.66], [2.5, 0.42, 0.3], DARK)
      .b('steel', [0.95, 0.65, 0.9], [0.5, 0.5, 1.0], '#9aa0a5')
      .r('steel', [-0.95, 1.0, 1.72], [-0.95, 3.2, 1.72], 0.075, STEEL);
    grille(k, 0, 1.08, 3.76, 1.7, 0.55);
    lamps(
      k,
      [
        [0.95, 0.72, 3.8],
        [-0.95, 0.72, 3.8],
      ],
      0.32,
    );
    for (const s of [-1, 1]) {
      k.r('paint', [s * 1.17, 2.05, 3.7], [s * 1.13, 3.02, 3.42], 0.045, WHITE)
        .r('paint', [s * 1.16, 2.1, 2.0], [s * 1.16, 3.02, 2.0], 0.055, WHITE)
        .b('paint', [s * 1.2, 1.0, 2.85], [0.06, 1.02, 1.8], WHITE)
        // Door: its handle, its seam, and the arch of the front wheel under it.
        .b('matte', [s * 1.232, 1.62, 2.18], [0.02, 0.05, 0.2], '#17191b')
        .b('matte', [s * 1.231, 1.04, 2.06], [0.006, 0.96, 0.02], '#8f979c')
        .s(
          'matte',
          arch(this.d.soles.find((o) => o.z > 1)?.z ?? 2.4, 0.55, 0.62, 0.06),
          0.42,
          '#1d2022',
          s * 1.03,
          0.01,
        )
        .b('matte', [s * 1.42, 2.1, 3.55], [0.12, 0.55, 0.22], DARK)
        .b('mirror', [s * 1.42, 2.13, 3.435], [0.1, 0.48, 0.01], '#ffffff')
        .b('steel', [s * 1.15, 0.62, 2.0], [0.3, 0.04, 0.4], IRON);
      k.b('matte', [s * 0.98, 1.1, -1.88], [0.64, 0.04, 2.5], '#26292c');
    }
    this.put(k);
    this.cabin([0.55, 1.1, 2.72], [0.24, 0.19, 0.165], 'wheel', this.group, false);
    const g = new Shop()
      .b('glass', [0, 2.05, 3.58], [2.28, 0.98, 0.02], '#9fb9c4', -0.28)
      .b('glass', [1.19, 2.08, 2.85], [0.02, 0.92, 1.55], '#9fb9c4')
      .b('glass', [-1.19, 2.08, 2.85], [0.02, 0.92, 1.55], '#9fb9c4');
    this.panes = this.put(g);
  }
  /** Tipping bed, hinged at the back. */
  private hopper(s: { z: number; w: number; l: number; y: number }, to: T.Object3D, roof: boolean) {
    const g = new T.Group(),
      L = s.l * 2,
      W = s.w * 2,
      b = new Shop()
        .b('steel', [0, 0, L / 2], [W, 0.1, L], IRON)
        .b('paint', [0, 0, L], [W, 1.3, 0.09], YELLOW)
        .b('paint', [0, 0.05, 0], [W - 0.05, 0.95, 0.08], SHADE);
    if (roof) b.b('paint', [0, 1.28, L + 0.38], [W, 0.08, 0.85], YELLOW);
    for (const x of [-1, 1]) {
      b.b('paint', [x * s.w, 0, L / 2], [0.08, 1.15, L], YELLOW).b(
        'paint',
        [x * (s.w + 0.02), 1.1, L / 2],
        [0.14, 0.1, L],
        SHADE,
      );
      for (let i = 0; i < 7; i++)
        b.b('paint', [x * (s.w + 0.05), 0.05, 0.25 + (i / 6) * (L - 0.5)], [0.07, 1.05, 0.1], SHADE);
    }
    this.put(b, g);
    g.position.set(0, c10(s.y - 0.1), c10(s.z - s.l));
    const pile = this.put(heap(c10(W * 0.94), c10(L * 0.93)), g);
    to.add(g);
    if (roof) {
      this.bed = g;
      this.bedPile = pile;
    }
    return { g, pile };
  }
  private tractor() {
    const k = new Shop()
      .b('matte', [0, 0.62, 0.3], [0.6, 0.55, 3.2], DARK)
      .s(
        'paint',
        [
          [0.05, 1.02],
          [2.0, 0.98],
          [2.1, 1.08],
          [2.13, 1.3],
          [2.06, 1.47],
          [1.88, 1.59],
          [1.2, 1.72],
          [0.05, 1.82],
        ],
        0.82,
        GREEN,
        0,
        0.07,
      )
      // The bonnet has a spine, and breathes through its sides.
      .s(
        'paint',
        [
          [0.05, 1.7],
          [1.9, 1.5],
          [1.72, 1.66],
          [1.1, 1.8],
          [0.05, 1.89],
        ],
        0.42,
        GREEN,
        0,
        0.05,
      )
      .b('matte', [0, 0.72, 2.22], [0.8, 0.5, 0.35], '#3a3f44')
      .r('steel', [-0.52, 1.5, 0.3], [-0.52, 2.75, 0.28], 0.05, IRON)
      .b('matte', [0, 0.6, -1.5], [0.7, 0.6, 0.6], DARK)
      .r('steel', [0, 0.68, -1.75], [0, 0.68, -2.05], 0.035, STEEL);
    grille(k, 0, 1.05, 2.11, 0.62, 0.42);
    lamps(
      k,
      [
        [0.28, 1.45, 2.03],
        [-0.28, 1.45, 2.03],
      ],
      0.17,
    );
    for (const s of [-1, 1]) {
      k.s(
        'paint',
        [
          [-2.05, 1.5],
          [-1.75, 1.95],
          [-1.0, 2.02],
          [-0.4, 1.75],
          [-0.42, 1.68],
          [-1.02, 1.94],
          [-1.72, 1.87],
          [-1.98, 1.46],
        ],
        0.62,
        GREEN,
        s * 0.92,
        0.01,
      )
        .s('paint', arch(1.45, 0.68, 0.76, 0.05), 0.48, GREEN, s * 0.92, 0.01)
        .b('matte', [s * 0.41, 1.12, 1.15], [0.03, 0.34, 1.1], '#17191b')
        .b('lamp', [s * 0.92, 1.72, -2.02], [0.16, 0.09, 0.05], '#c5281c')
        .b('steel', [s * 0.62, 0.55, 0.0], [0.32, 0.03, 0.3], IRON)
        .b('steel', [s * 0.62, 0.88, -0.05], [0.32, 0.03, 0.3], IRON);
      for (const z of [0, 1])
        k.r('steel', [s * 0.42, 0.55 + z * 0.4, -1.6], [s * 0.42, 0.55 + z * 0.15, -2.15], 0.035, IRON);
    }
    this.put(k);
    this.cabin([0, 1.2, -0.72], [0.148, 0.172, 0.155], 'wheel');
  }
  /** What hangs behind the tractor. */
  private towed() {
    const h = this.d.hitch;
    if (this.hung === h) return;
    this.hung = h;
    for (const o of [...this.tail.children]) o.removeFromParent();
    this.wagon?.g.removeFromParent();
    this.wagon = null;
    const z = HITCHES[h].z,
      b = new Shop();
    if (h === 'trailer') {
      const g = new T.Group(),
        f = new Shop()
          .b('matte', [0, 0.72, 0.5], [0.7, 0.25, 5.2], DARK)
          .s(
            'paint',
            [
              [2.6, 0.72],
              [3.75, 0.5],
              [3.75, 0.6],
              [2.6, 0.95],
            ],
            0.3,
            '#2f7d3a',
          )
          .r('steel', [0, 0.45, 3.75], [0, 0.65, 3.75], 0.09, STEEL);
      this.put(f, g);
      const t = this.d.trailer!,
        { g: bed, pile } = this.hopper(t.bed.s, g, false),
        wheels = t.soles.map((o) => {
          const m = new T.Group();
          m.add(tyre(c10(o.r), c10(o.w * 2), '#c9ced1', 12));
          m.position.set(c10(o.x), c10(o.r), c10(o.z));
          g.add(m);
          return m;
        });
      this.group.parent?.add(g);
      this.wagon = { g, bed, pile, wheels };
      return;
    }
    if (h === 'none') return;
    // Three points hold it: two arms below, one above, tied by a frame.
    const RED = '#b5392b',
      EDGE = '#8f2c21';
    b.b('paint', [0, 0.52, -2.22], [1.02, 0.12, 0.12], RED).b('paint', [0, 1.12, -2.3], [0.2, 0.14, 0.1], EDGE);
    for (const e of [-1, 1])
      b.r('paint', [e * 0.44, 0.56, -2.22], [e * 0.07, 1.14, -2.3], 0.045, RED)
        .r('steel', [e * 0.44, 0.58, -2.12], [e * 0.44, 0.58, -2.3], 0.05, STEEL)
        .r('paint', [e * 0.07, 1.14, -2.3], [e * 0.2, 0.5, z + 0.1], 0.03, RED);
    if (h === 'plough') {
      b.b('paint', [0, 0.66, z - 0.05], [0.17, 0.17, 2.36], RED, 0, 0.72).r(
        'paint',
        [-0.5, 0.72, -2.42],
        [0.62, 0.72, -2.42],
        0.05,
        EDGE,
      );
      for (let i = 0; i < 4; i++) {
        const [x, zz] = [0.66 - i * 0.44, z + 0.8 - i * 0.5];
        b.s(
          'paint',
          [
            [zz - 0.06, 0.16],
            [zz + 0.12, 0.16],
            [zz + 0.02, 0.66],
            [zz - 0.12, 0.8],
            [zz - 0.24, 0.7],
          ],
          0.05,
          EDGE,
          x,
          0.01,
        )
          .add('steel', share(x, zz, 0.02, 0.18), '#c3c8cb')
          .add('steel', share(x, zz, 0.18, 0.56), '#8f979b')
          .s(
            'steel',
            [
              [zz - 0.5, 0.02],
              [zz + 0.16, 0.02],
              [zz + 0.16, 0.09],
              [zz - 0.5, 0.13],
            ],
            0.03,
            IRON,
            x + 0.05,
            0.004,
          );
        // The disc that cuts the edge of the furrow ahead of each share.
        if (i === 3)
          b.r('steel', [x + 0.05, 0.2, zz + 0.5], [x + 0.07, 0.2, zz + 0.5], 0.22, STEEL, 0.22, 24).r(
            'paint',
            [x + 0.09, 0.2, zz + 0.5],
            [x + 0.09, 0.72, zz + 0.36],
            0.025,
            RED,
          );
      }
      // Its wheel keeps the depth.
      b.r('matte', [-1.02, 0.28, z - 0.1], [-0.88, 0.28, z - 0.1], 0.28, '#1c1e20', 0.28, 24)
        .r('paint', [-1.03, 0.28, z - 0.1], [-0.87, 0.28, z - 0.1], 0.14, '#e8e2d2', 0.14, 18)
        .r('paint', [-0.84, 0.28, z - 0.1], [-0.5, 0.74, z - 0.3], 0.03, RED);
    } else if (h === 'harrow') {
      b.s(
        'paint',
        [
          [z - 0.24, 0.26],
          [z + 0.24, 0.26],
          [z + 0.24, 0.4],
          [z + 0.1, 0.5],
          [z - 0.1, 0.5],
          [z - 0.24, 0.4],
        ],
        3.0,
        RED,
        0,
        0.015,
      )
        .b('matte', [0, 0.5, z], [0.34, 0.16, 0.3], DARK)
        .r('steel', [0, 0.66, z], [0, 0.7, z], 0.09, STEEL);
      // Tines in pairs, each pair on its rotor.
      for (let i = 0; i < 12; i++) {
        const x = ((i + 0.5) / 12 - 0.5) * 2.86;
        b.r('steel', [x, 0.2, z], [x, 0.27, z], 0.075, IRON, 0.075, 14);
        for (const e of [-1, 1]) {
          const a = i * 0.8,
            [u, w] = [Math.cos(a) * 0.08 * e, Math.sin(a) * 0.08 * e];
          b.r('steel', [x + u, 0.24, z + w], [x + u * 1.12, 0, z + w * 1.12 - 0.03], 0.016, STEEL, 0.009, 8);
        }
      }
      // A roller of toothed rings follows and firms the seed bed.
      const back = z - 0.62;
      b.r('steel', [-1.45, 0.24, back], [1.45, 0.24, back], 0.15, IRON, 0.15, 20);
      for (let i = 0; i < 15; i++) {
        const x = (i / 14 - 0.5) * 2.8;
        b.r('steel', [x - 0.02, 0.24, back], [x + 0.02, 0.24, back], 0.235, STEEL, 0.235, 18);
      }
      for (const e of [-1, 1])
        b.s(
          'paint',
          [
            [back - 0.1, 0.16],
            [back + 0.1, 0.14],
            [z + 0.3, 0.16],
            [z + 0.3, 0.44],
            [z - 0.1, 0.48],
            [back - 0.1, 0.36],
          ],
          0.05,
          EDGE,
          e * 1.52,
          0.01,
        );
      b.r('paint', [-1.5, 0.52, back + 0.05], [1.5, 0.52, back + 0.05], 0.035, RED);
    } else {
      // The deck: a low hood of folded sheet, higher over the drive, with its skids and its rubber skirts.
      b.s(
        'paint',
        [
          [z + 0.62, 0.17],
          [z + 0.62, 0.24],
          [z + 0.42, 0.36],
          [z - 0.42, 0.36],
          [z - 0.62, 0.26],
          [z - 0.62, 0.17],
        ],
        2.72,
        RED,
        0,
        0.015,
      )
        .s(
          'paint',
          [
            [z + 0.3, 0.35],
            [z - 0.3, 0.35],
            [z - 0.2, 0.44],
            [z + 0.2, 0.44],
          ],
          1.9,
          EDGE,
          0,
          0.01,
        )
        .b('matte', [0, 0.44, z], [0.3, 0.2, 0.34], DARK)
        .r('steel', [0, 0.64, z], [0, 0.68, z], 0.1, STEEL, 0.1, 16);
      for (const x of [-0.72, 0.72])
        b.r('matte', [x, 0.44, z], [x, 0.48, z], 0.17, DARK, 0.15, 20).r(
          'steel',
          [x, 0.48, z],
          [x, 0.53, z],
          0.05,
          STEEL,
        );
      for (const e of [-1, 1]) {
        b.s(
          'steel',
          [
            [z - 0.62, 0.03],
            [z + 0.5, 0.03],
            [z + 0.7, 0.14],
            [z + 0.62, 0.3],
            [z - 0.62, 0.27],
          ],
          0.035,
          IRON,
          e * 1.38,
          0.01,
        )
          // Plates in red and white: the machine is wider than the tractor.
          .b('paint', [e * 1.14, 0.4, z - 0.6], [0.28, 0.28, 0.02], '#f1ede4');
        for (const q of [-0.08, 0.06]) b.b('paint', [e * 1.14 + q, 0.4, z - 0.612], [0.07, 0.28, 0.006], '#c4302b');
        b.b('steel', [e * 1.14, 0.28, z - 0.59], [0.04, 0.14, 0.02], IRON);
      }
      for (let i = 0; i < 18; i++)
        for (const e of [-1, 1])
          b.b('matte', [((i + 0.5) / 18 - 0.5) * 2.7, 0.035, z + e * 0.605], [0.142, 0.15, 0.012], '#1c1e20');
      b.r('steel', [-1.3, 0.09, z - 0.76], [1.3, 0.09, z - 0.76], 0.075, STEEL, 0.075, 18);
      for (const e of [-1, 1]) b.b('paint', [e * 1.32, 0.06, z - 0.68], [0.04, 0.12, 0.24], EDGE);
    }
    // The shaft that turns it, in its yellow guard, a cone at each end.
    if (h !== 'plough')
      b.r('matte', [0, 0.66, -1.9], [0, 0.62, z + 0.36], 0.05, '#e0b020')
        .r('matte', [0, 0.66, -1.84], [0, 0.655, -2.0], 0.1, '#1c1e20', 0.055)
        .r('matte', [0, 0.625, z + 0.42], [0, 0.62, z + 0.18], 0.055, '#1c1e20', 0.1);
    this.put(b, this.tail);
  }
  private drum() {
    const k = new Shop().r('steel', [-1.07, 0, 0], [1.07, 0, 0], 0.75, STEEL, 0.75, 48);
    for (const s of [-1, 1]) {
      k.r('paint', [s * 1.075, 0, 0], [s * 1.1, 0, 0], 0.32, SHADE);
      for (let i = 0; i < 6; i++)
        k.r(
          'steel',
          [s * 1.08, Math.sin(i * 1.047) * 0.5, Math.cos(i * 1.047) * 0.5],
          [s * 1.1, Math.sin(i * 1.047) * 0.5, Math.cos(i * 1.047) * 0.5],
          0.05,
          IRON,
          0.05,
          8,
        );
    }
    return k.build();
  }
  private roller() {
    const k = new Shop()
      .b('matte', [0, 0.72, -1.1], [0.9, 0.4, 2.2], DARK)
      .s(
        'paint',
        [
          [-2.6, 0.95],
          [-0.95, 0.95],
          [-0.95, 1.95],
          [-2.2, 1.82],
          [-2.6, 1.55],
        ],
        1.35,
        YELLOW,
        0,
        0.05,
      )
      .r('steel', [0.4, 1.8, -1.8], [0.4, 2.45, -1.83], 0.055, IRON)
      .b('paint', [0, 1.28, -0.5], [1.7, 0.14, 1.2], SHADE);
    grille(k, 0, 1.05, -2.62, 0.95, 0.45);
    for (const s of [-1, 1]) for (const y of [0.55, 0.92]) k.b('steel', [s * 0.8, y, -0.35], [0.3, 0.03, 0.35], IRON);
    this.put(k);
    const n = new Shop()
      .b('paint', [0, 0.68, 0.45], [2.25, 0.4, 0.22], YELLOW)
      .b('paint', [0, 0.68, 2.42], [2.25, 0.4, 0.2], YELLOW)
      .b('steel', [0, 1.1, 2.3], [2.05, 0.05, 0.14], IRON)
      .b('matte', [0, 0.72, 0.1], [0.5, 0.35, 0.7], DARK);
    for (const s of [-1, 1]) n.b('paint', [s * 1.16, 0.62, 1.45], [0.11, 0.46, 2.0], YELLOW);
    lamps(
      n,
      [
        [0.8, 0.98, 2.52],
        [-0.8, 0.98, 2.52],
      ],
      0.2,
    );
    this.put(n, this.nose);
    this.cabin([0, 1.42, -0.55], [0.148, 0.17, 0.155], 'wheel');
  }
  /** Paver: hopper with folding wings, engine across, open platform under a canopy, augers and a heated screed behind. */
  private paver() {
    const k = new Shop()
      .b('matte', [0, 0.42, 0], [1.5, 0.5, 3.9], DARK)
      // Hopper: a sloping floor, two wings, the rollers that push the lorry.
      .b('steel', [0, 0.62, 2.0], [1.9, 0.06, 1.9], IRON, 0.05)
      .b('paint', [0, 0.66, 1.02], [2.5, 0.72, 0.08], YELLOW)
      .r('steel', [-1.05, 0.5, 3.05], [1.05, 0.5, 3.05], 0.09, STEEL, 0.09, 18)
      .b('paint', [0, 0.32, 2.93], [2.3, 0.16, 0.12], SHADE)
      // Engine under a hood with rounded shoulders.
      .s(
        'paint',
        [
          [-0.55, 0.9],
          [0.95, 0.9],
          [0.95, 1.52],
          [0.8, 1.66],
          [-0.4, 1.7],
          [-0.55, 1.62],
        ],
        2.3,
        YELLOW,
        0,
        0.05,
      )
      .r('steel', [-0.85, 1.6, 0.6], [-0.85, 2.55, 0.56], 0.055, IRON)
      // Platform of the driver, tread plate, rails.
      .b('paint', [0, 1.48, -1.15], [2.45, 0.1, 1.3], SHADE)
      .b('steel', [0, 1.58, -1.15], [2.4, 0.012, 1.25], IRON)
      .b('paint', [0, 0.95, -1.4], [2.1, 0.52, 0.8], YELLOW)
      // Canopy on four posts.
      .s(
        'paint',
        [
          [-1.95, 3.02],
          [0.15, 3.02],
          [0.2, 3.06],
          [0, 3.14],
          [-1.8, 3.14],
          [-2.0, 3.06],
        ],
        2.45,
        WHITE,
        0,
        0.03,
      );
    grille(k, 0.3, 1.0, 0.98, 1.2, 0.42);
    for (const s of [-1, 1]) {
      // Wings of the hopper, leaning out.
      k.b('paint', [s * 1.18, 0.62, 2.0], [0.07, 0.95, 1.95], YELLOW, 0, 0, s * -0.32)
        .r('steel', [s * 0.75, 0.6, 1.55], [s * 1.1, 0.98, 1.55], 0.045, STEEL)
        .b('matte', [s * 1.19, 1.1, 0.2], [0.02, 0.34, 0.7], '#17191b')
        .r('matte', [s * 1.12, 1.55, -1.82], [s * 1.12, 3.04, -1.82], 0.03, '#2b2e31')
        .r('matte', [s * 1.12, 1.55, -0.02], [s * 1.12, 3.04, -0.02], 0.03, '#2b2e31')
        // Tow arm: from the middle of the machine to the screed, this is what makes it float.
        .b('paint', [s * 1.16, 0.5, -1.1], [0.09, 0.2, 2.7], SHADE, 0.03)
        .b('steel', [s * 0.98, 0.8, -1.98], [0.42, 0.03, 0.3], IRON);
      rail(k, [
        [s * 1.18, 1.58, -0.6],
        [s * 1.18, 2.35, -0.6],
        [s * 1.18, 2.35, -1.7],
        [s * 1.18, 1.58, -1.7],
      ]);
    }
    lamps(
      k,
      [
        [0.95, 2.98, 0.17],
        [-0.95, 2.98, 0.17],
      ],
      0.2,
    );
    crawler(k, TRACKS.paver);
    this.put(k);
    this.shoes(TRACKS.paver);
    // Screed and its walkway, on their own: they ride on the mat.
    const s = new Shop()
      .b('steel', [0, 0.0, 0], [2.72, 0.09, 0.55], '#3d4247')
      .b('paint', [0, 0.09, 0.02], [2.7, 0.3, 0.42], YELLOW)
      .b('steel', [0, 0.2, -0.36], [2.6, 0.03, 0.32], IRON)
      .b('matte', [0, 0.4, 0.02], [2.5, 0.05, 0.3], DARK)
      .r('steel', [-1.3, 0.16, 0.5], [1.3, 0.16, 0.5], 0.05, STEEL);
    // Augers that spread the mix in front of it.
    for (let i = -12; i <= 12; i++)
      if (i) k.r('steel', [i * 0.1, 0.32, -2.42], [i * 0.1 + 0.02 * Math.sign(i), 0.32, -2.42], 0.17, IRON, 0.17, 14);
    for (const x of [-1.33, 1.33])
      s.b('paint', [x, 0.02, 0.1], [0.05, 0.42, 1.0], SHADE).r('steel', [x, 0.42, 0.1], [x, 0.95, 0.1], 0.025, STEEL);
    this.put(s, this.plate);
    this.group.add(this.plate);
    this.mixPile = this.put(heap(0.19, 0.185));
    this.cabin([0.45, 1.6, -1.05], [0.12, 0.14, 0.12], 'wheel', this.group, false);
  }
  /** Ride-on line marker: a pressure tank of paint, a seat, and a gun at the end of an arm. */
  private marker() {
    const k = new Shop()
      .b('paint', [0, 0.36, 0.05], [0.62, 0.14, 1.9], SHADE)
      .b('paint', [0, 0.5, -0.78], [0.86, 0.5, 0.62], YELLOW)
      .b('steel', [0, 0.52, 0.02], [0.8, 0.02, 0.6], IRON)
      // Tank of paint lying across the front, filler cap, gauge.
      .r('paint', [-0.4, 0.86, 0.72], [0.4, 0.86, 0.72], 0.27, WHITE, 0.27, 28)
      .r('steel', [-0.42, 0.86, 0.72], [-0.4, 0.86, 0.72], 0.2, STEEL, 0.24, 24)
      .r('steel', [0.4, 0.86, 0.72], [0.42, 0.86, 0.72], 0.24, STEEL, 0.2, 24)
      .r('steel', [0.1, 1.1, 0.72], [0.1, 1.2, 0.72], 0.08, IRON, 0.07, 16)
      .r('lamp', [-0.18, 1.12, 0.62], [-0.18, 1.14, 0.58], 0.05, '#eef2f0', 0.05, 14)
      .r('steel', [0.3, 0.98, -0.95], [0.3, 1.32, -0.98], 0.03, IRON)
      // Roll bar with its warning light.
      .r('matte', [-0.42, 0.95, -1.0], [-0.4, 1.86, -1.0], 0.025, '#2b2e31')
      .r('matte', [0.42, 0.95, -1.0], [0.4, 1.86, -1.0], 0.025, '#2b2e31')
      .r('matte', [-0.4, 1.86, -1.0], [0.4, 1.86, -1.0], 0.025, '#2b2e31');
    grille(k, 0, 0.58, -1.1, 0.6, 0.32);
    lamps(
      k,
      [
        [0.3, 0.52, 1.03],
        [-0.3, 0.52, 1.03],
      ],
      0.13,
    );
    for (const s of [-1, 1])
      k.s('paint', arch(0.72, 0.24, 0.29, 0.03), 0.2, YELLOW, s * 0.46, 0.008).s(
        'paint',
        arch(-0.68, 0.26, 0.32, 0.03),
        0.24,
        YELLOW,
        s * 0.48,
        0.008,
      );
    this.put(k);
    const [x, z] = GUN_AT,
      g = new Shop()
        .b('steel', [x - 0.24, 0.42, z], [0.55, 0.05, 0.06], STEEL)
        .r('steel', [x, 0.46, z], [x, 0.16, z], 0.022, STEEL)
        .r('paint', [x, 0.34, z], [x, 0.24, z], 0.05, '#c23b22', 0.04)
        .r('steel', [x, 0.17, z], [x, 0.11, z], 0.03, IRON, 0.012)
        // Two discs keep the edge of the line sharp.
        .r('steel', [x - 0.08, 0.1, z], [x - 0.074, 0.1, z], 0.09, IRON, 0.09, 20)
        .r('steel', [x + 0.074, 0.1, z], [x + 0.08, 0.1, z], 0.09, IRON, 0.09, 20)
        .r('rubber', [x, 0.32, z], [0.3, 0.62, 0.4], 0.013, '#17191b');
    this.put(g, this.gun);
    this.group.add(this.gun);
    this.cabin([0, 0.54, -0.42], [0.09, 0.1, 0.1], 'wheel', this.group, false);
    // The warning light stands on the roll bar.
    this.flash!.position.set(0, c10(1.41), c10(-0.58));
  }
  /** Lorry that plants poles: they lie on two trestles over the cab, a boom behind carries the screw. */
  private poler() {
    this.lorry();
    const k = new Shop()
      .b('paint', [0, 1.02, -1.05], [2.45, 0.14, 5.4], YELLOW)
      .b('steel', [0, 1.16, -1.05], [2.4, 0.015, 5.3], IRON)
      .r('steel', [0, 1.16, -2.35], [0, 2.05, -2.35], 0.3, SHADE, 0.24, 24)
      .b('paint', [0.5, 0.45, 1.0], [0.9, 0.5, 0.6], SHADE);
    for (const s of [-1, 1]) {
      k.b('paint', [s * 1.12, 1.17, 0.2], [0.2, 0.55, 2.6], YELLOW)
        .b('matte', [s * 1.225, 1.4, 0.2], [0.012, 0.05, 2.3], '#17191b')
        .b('lamp', [s * 0.95, 0.95, -3.78], [0.3, 0.12, 0.03], '#c8231b');
      // Trestles, before and behind the cab.
      for (const z of [1.62, -3.4])
        k.r('paint', [s * 1.02, 1.15, z], [s * 1.02, 3.36, z], 0.06, SHADE)
          .r('paint', [s * 1.02, 2.2, z], [s * 0.55, 3.34, z], 0.035, SHADE)
          .b('paint', [s * 0.8, 3.34, z], [0.75, 0.09, 0.14], SHADE)
          .r('steel', [s * 1.14, 3.4, z], [s * 1.14, 3.85, z], 0.025, STEEL);
    }
    this.put(k);
    const arm = new T.Group(),
      a = new Shop()
        .b('paint', [0, -0.16, 1.5], [0.3, 0.32, 3.2], YELLOW)
        .b('paint', [0, -0.1, 3.0], [0.2, 0.2, 0.5], SHADE)
        .r('steel', [-0.24, 0, 0], [0.24, 0, 0], 0.1, STEEL)
        .r('steel', [0, -0.3, 0.7], [0, -0.22, 2.1], 0.06, STEEL);
    this.put(a, arm);
    arm.position.set(0, c10(2.15), c10(-2.35));
    const bit = screw(1.9, 0.27),
      rod = new Shop().r('steel', [0, 0, 0], [0, 1, 0], 0.04, STEEL, 0.04, 10).build(),
      pole = mast(),
      rack = Array.from({ length: RACK }, (_, i) => {
        const p = new Shop()
          .r('matte', [0, 0, 4.1], [0, 0, 4.1 - POLE.tall - BURIED * METRES], POLE.top, WOOD, POLE.r, 12)
          .build();
        const n = i % 4,
          s = i < 4 ? 1 : -1;
        p.position.set(c10(s * (0.62 + (n % 3) * 0.27 + (n === 3 ? 0.13 : 0))), c10(3.52 + (n === 3 ? 0.23 : 0)), 0);
        this.group.add(p);
        return p;
      });
    this.group.add(arm, bit, rod, pole);
    pole.visible = false;
    this.derrick = { arm, screw: bit, rod, pole, rack };
  }
  private swung = 0;
  /** What the road builders do, from the state of their tools. */
  private roadwork(k: RoadKit) {
    const t = performance.now() / 1000;
    if (this.mixPile) {
      const f = k.mix / HOPPER;
      this.mixPile.visible = f > 0.01;
      this.mixPile.position.set(0, c10(0.66), c10(1.98));
      this.mixPile.scale.set(0.85 + 0.15 * f, 0.03 + 0.42 * f, 0.7 + 0.3 * f);
      if (!this.mixPile.userData.tar) {
        this.mixPile.userData.tar = true;
        this.mixPile.traverse((o) => {
          const m = o as T.Mesh;
          if (!m.isMesh) return;
          m.material = (m.material as T.MeshStandardMaterial).clone();
          (m.material as T.MeshStandardMaterial).color.setRGB(0.22, 0.24, 0.3);
          (m.material as T.MeshStandardMaterial).roughness = 0.55;
        });
      }
      // Up while travelling, on the mat while laying; the tamper shakes it.
      const to = this.d.spin ? 0.1 + (k.laying ? Math.sin(t * 90) * 0.006 : 0) : 0.42;
      this.plate.position.set(0, this.plate.position.y + (c10(to) - this.plate.position.y) * 0.12, c10(SCREED_AT));
    }
    if (this.d.kind === 'marker') this.gun.position.y += ((this.d.spin ? 0 : c10(0.16)) - this.gun.position.y) * 0.2;
    const q = this.derrick;
    if (!q) return;
    q.rack.forEach((p, i) => {
      p.visible = i < k.rack - (k.stage === 'raise' || k.stage === 'pack' ? 1 : 0);
    });
    // Folded forward over the deck at rest, over the hole at work.
    const work = k.stage ? 1 : 0;
    this.swung += (work - this.swung) * 0.06;
    const lift = -0.06 - this.swung * (Math.PI - 0.62);
    q.arm.rotation.x = lift;
    const L = 3.1,
      tip = [2.15 - Math.sin(lift) * L, -2.35 + Math.cos(lift) * L],
      down = k.stage === 'drill' ? Math.min(1, k.t / DRILL) * BURIED * METRES : 0,
      over = this.swung > 0.93 && k.stage === 'drill';
    // Out of work, the screw lies along the boom.
    if (over) {
      q.screw.position.set(0, c10(-down), c10(AUGER_AT));
      q.screw.rotation.set(0, t * 9, 0);
      q.rod.visible = true;
      const from = 1.9 - down;
      q.rod.position.set(0, c10(from), c10(AUGER_AT));
      q.rod.scale.y = Math.max(0.05, tip[0] - from);
    } else {
      q.rod.visible = false;
      q.screw.rotation.set(lift + Math.PI / 2, 0, 0);
      q.screw.position.set(
        0,
        c10(2.15 - Math.sin(lift) * 0.9 - Math.cos(lift) * 0.42),
        c10(-2.35 + Math.cos(lift) * 0.9 - Math.sin(lift) * 0.42),
      );
    }
    q.pole.visible = k.stage === 'raise' || k.stage === 'pack';
    if (!q.pole.visible) return;
    // From the rack to upright over the hole, then down into it.
    const u = k.stage === 'raise' ? k.t / RAISE : 1,
      ease = (v: number) => v * v * (3 - 2 * v),
      up = ease(Math.min(1, u / 0.7)),
      sink = ease(clamp((u - 0.7) / 0.3, 0, 1)),
      foot = BURIED * METRES;
    q.pole.rotation.set((1 - up) * (Math.PI / 2), 0, 0);
    // It turns up beside the boom, then comes into its claw.
    const beside = 0.46 * (1 - ease(clamp((u - 0.55) / 0.2, 0, 1)));
    q.pole.position.set(
      c10(beside),
      c10((1 - up) * 3.6 + up * (foot + 0.2) * (1 - sink)),
      c10(AUGER_AT + (1 - up) * 0.6),
    );
  }
  private grader() {
    const k = new Shop()
      .b('matte', [0, 0.75, -2.6], [0.9, 0.45, 3.2], DARK)
      .s(
        'paint',
        [
          [-4.2, 1.1],
          [-1.6, 1.1],
          [-1.6, 2.05],
          [-3.7, 2.0],
          [-4.2, 1.7],
        ],
        1.35,
        YELLOW,
        0,
        0.05,
      )
      // The long neck, from the cab to the front axle.
      .s(
        'paint',
        [
          [-1.7, 1.15],
          [0.6, 1.85],
          [3.3, 1.35],
          [3.95, 0.95],
          [3.95, 1.3],
          [3.4, 1.75],
          [0.7, 2.25],
          [-1.7, 1.75],
        ],
        0.36,
        YELLOW,
        0,
        0.03,
      )
      .b('matte', [0, 0.55, 3.55], [1.7, 0.18, 0.2], DARK)
      .r('steel', [0.42, 2.0, -3.0], [0.42, 2.65, -3.04], 0.06, IRON)
      .b('paint', [0, 1.42, -0.95], [1.6, 0.12, 1.4], SHADE);
    grille(k, 0, 1.25, -4.22, 0.95, 0.45);
    lamps(
      k,
      [
        [0.32, 1.35, 4.0],
        [-0.32, 1.35, 4.0],
      ],
      0.2,
    );
    for (const s of [-1, 1]) {
      k.b('paint', [s * 1.05, 0.62, -2.55], [0.24, 0.3, 2.1], SHADE);
      for (const y of [0.6, 1.0]) k.b('steel', [s * 0.85, y, -1.05], [0.35, 0.03, 0.4], IRON);
      k.b('paint', [s * 0.75, 1.75, 0.35], [0.5, 0.12, 0.14], SHADE);
    }
    this.put(k);
    this.cabin([0, 1.5, -0.95], [0.145, 0.175, 0.15], 'both');
    // The circle that carries the blade.
    const ring = new T.TorusGeometry(0.062, 0.0065, 8, 36);
    ring.rotateX(Math.PI / 2);
    this.put(new Shop().add('steel', ring, IRON), this.lifts);
    this.ram('lift', 0.055, 2);
    this.blade();
  }
  private crane() {
    const k = new Shop()
      // Two rails, axles, tanks between the wheels.
      .b('matte', [0, 1.0, 0], [1.0, 0.42, 5.9], DARK)
      .b('matte', [0, 0.7, 1.9], [1.7, 0.3, 0.4], '#1b1d1f')
      .b('matte', [0, 0.7, -1.9], [1.7, 0.3, 0.4], '#1b1d1f')
      // A deck with rounded ends, dark tread plate on top.
      .s(
        'paint',
        [
          [-3.02, 1.16],
          [3.02, 1.16],
          [3.1, 1.24],
          [3.02, 1.42],
          [-3.02, 1.42],
          [-3.1, 1.24],
        ],
        2.4,
        YELLOW,
        0,
        0.04,
      )
      .b('steel', [0, 1.42, 1.75], [1.25, 0.025, 2.3], IRON)
      .b('steel', [0, 1.42, -1.95], [1.25, 0.025, 1.9], IRON)
      // Bearing of the turntable and its bolts.
      .r('steel', [0, 1.42, 0], [0, 1.58, 0], 0.86, IRON, 0.86, 36)
      .r('steel', [0, 1.58, 0], [0, 1.72, 0], 0.72, STEEL, 0.72, 36);
    for (let q = 0; q < 14; q++) {
      const a = (q / 14) * 6.283;
      k.r(
        'steel',
        [Math.sin(a) * 0.79, 1.58, Math.cos(a) * 0.79],
        [Math.sin(a) * 0.79, 1.61, Math.cos(a) * 0.79],
        0.03,
        STEEL,
        0.03,
        6,
      );
    }
    for (const s of [-1, 1]) {
      lamps(k, [[s * 0.98, 1.0, 3.06]], 0.22);
      k.b('lamp', [s * 1.0, 0.98, -3.1], [0.26, 0.1, 0.03], '#c5281c')
        // Boxes the outriggers slide in, with their stripes.
        .b('paint', [0, 0.72, s * 3.05], [2.46, 0.3, 0.3], DARK)
        .b('paint', [s * 1.06, 0.735, 3.205], [0.34, 0.27, 0.012], '#d8332a')
        .b('paint', [s * 1.06, 0.735, -3.205], [0.34, 0.27, 0.012], '#d8332a')
        // Tool lockers and steps between the wheels.
        .b('paint', [s * 1.0, 0.74, 0], [0.42, 0.46, 1.5], YELLOW)
        .b('steel', [s * 1.215, 0.93, 0.36], [0.015, 0.05, 0.16], STEEL)
        .b('steel', [s * 1.215, 0.93, -0.36], [0.015, 0.05, 0.16], STEEL)
        .b('steel', [s * 1.24, 0.6, 0.95], [0.2, 0.03, 0.34], IRON)
        .b('steel', [s * 1.24, 0.95, 0.95], [0.2, 0.03, 0.34], IRON);
      for (const z of [1.9, -1.9]) {
        k.s('matte', arch(z, 0.76, 0.92, 0.06), 0.62, '#1d2022', s * 1.05, 0.01);
      }
      for (const z of [-1, 1]) {
        const g = this.put(
          new Shop()
            .b('paint', [0, 0.05, 0], [1.35, 0.2, 0.2], YELLOW)
            .r('steel', [s * 0.62, 0.42, 0], [s * 0.62, -0.1, 0], 0.095, DARK, 0.095, 18)
            .r('steel', [s * 0.62, -0.05, 0], [s * 0.62, -0.74, 0], 0.06, '#d9dde0', 0.06, 18)
            .r('steel', [s * 0.62, -0.72, 0], [s * 0.62, -0.79, 0], 0.13, IRON, 0.3, 22)
            .r('steel', [s * 0.62, -0.79, 0], [s * 0.62, -0.84, 0], 0.32, IRON, 0.32, 22),
        );
        g.userData.x = s;
        g.userData.z = z;
        this.legs.push(g);
      }
    }
    this.put(k);
    const s = this.d.spec.crane!,
      cheek: [number, number][] = [
        [-2.0, 1.86],
        [0.62, 1.86],
        [0.5, 2.05],
        [-0.45, 2.22],
        [-0.62, 2.62],
        [-1.1, 2.66],
        [-1.75, 2.3],
        [-2.0, 2.25],
      ],
      h = new Shop()
        .b('paint', [0, 1.72, -0.55], [2.0, 0.16, 3.0], DARK)
        // Engine under its bonnet, on the side away from the cab.
        .s(
          'paint',
          [
            [-1.95, 1.88],
            [0.72, 1.88],
            [0.78, 2.1],
            [0.62, 2.52],
            [0.4, 2.62],
            [-1.95, 2.62],
          ],
          0.62,
          YELLOW,
          -0.74,
          0.05,
        )
        .r('steel', [-0.78, 2.6, 0.1], [-0.78, 3.05, 0.06], 0.045, IRON)
        .r('matte', [-0.78, 2.6, -0.6], [-0.78, 2.84, -0.6], 0.1, DARK, 0.12)
        // Counterweight: cast iron, bolted, striped at both corners.
        .s(
          'matte',
          [
            [-2.72, 1.72],
            [-2.02, 1.72],
            [-2.02, 2.72],
            [-2.55, 2.66],
            [-2.72, 2.45],
          ],
          2.24,
          '#4a5056',
          0,
          0.06,
        );
    for (let q = 0; q < 5; q++) h.b('matte', [-1.055, 2.02 + q * 0.085, -0.3], [0.02, 0.035, 0.95], '#17191b');
    for (const x of [-1, 1]) {
      // Two cheeks carry the pin of the boom; the winches turn between them.
      h.s('paint', cheek, 0.07, YELLOW, x * 0.4, 0.02).r(
        'steel',
        [x * 0.36, s.py, s.pz],
        [x * 0.5, s.py, s.pz],
        0.13,
        STEEL,
        0.13,
        20,
      );
      for (let q = 0; q < 3; q++)
        h.b(
          'paint',
          [x * (0.62 + q * 0.17), 1.95, -2.735],
          [0.085, 0.42, 0.012],
          q % 2 ? '#f2f0ea' : '#d8332a',
          0,
          0,
          x * 0.45,
        );
      h.b('lamp', [x * 0.95, 2.5, -2.64], [0.2, 0.08, 0.03], '#c5281c');
    }
    for (const z of [-1.55, -1.95]) {
      h.r('steel', [-0.33, 2.52, z], [0.33, 2.52, z], 0.13, '#3a3d40', 0.13, 22);
      for (let q = 0; q < 9; q++)
        h.r('steel', [-0.27 + q * 0.06, 2.52, z], [-0.225 + q * 0.06, 2.52, z], 0.165, '#6f7579', 0.165, 22);
      for (const x of [-1, 1]) h.r('steel', [x * 0.3, 2.52, z], [x * 0.33, 2.52, z], 0.22, IRON, 0.22, 24);
    }
    rail(h, [
      [-1.0, 2.62, 0.3],
      [-1.0, 3.05, 0.3],
      [-1.0, 3.05, -1.85],
      [-1.0, 2.62, -1.85],
    ]);
    this.put(h, this.post);
    // Sections of the boom, one inside the other: flat on top, folded underneath, a collar at each end.
    for (let i = 0; i < 4; i++) {
      const w = 0.6 - i * 0.085,
        t = w * 1.24,
        L = s.long[0] * 0.98,
        c = i ? '#e4e1d8' : YELLOW,
        b = new Shop()
          .add('paint', folded(w, t, L), c)
          .add('paint', folded(w + 0.07, t + 0.07, 0.2).translate(0, 0, c10(L - 0.2)), i ? '#cfcbc0' : SHADE);
      if (!i) {
        b.b('paint', [0, t * 0.3, 2.6], [w + 0.012, 0.16, 2.6], DARK)
          .b('steel', [0, -t / 2 - 0.1, 4.2], [0.3, 0.24, 0.5], IRON)
          .r('steel', [-0.2, -t / 2 - 0.08, 4.2], [0.2, -t / 2 - 0.08, 4.2], 0.09, STEEL);
        // The hose of the hook lies on its reel.
        b.r('matte', [w / 2, 0.02, 1.1], [w / 2 + 0.1, 0.02, 1.1], 0.24, '#1b1d1f', 0.24, 24);
      }
      if (i === 3) {
        for (const x of [-1, 1])
          b.s(
            'steel',
            [
              [L - 0.1, 0.24],
              [L + 0.3, 0.12],
              [L + 0.34, -0.42],
              [L + 0.05, -0.52],
              [L - 0.1, -0.2],
            ],
            0.03,
            IRON,
            x * 0.16,
            0.01,
          );
        // Sheaves: the rope comes over the first one, and falls from the second.
        b.r('steel', [-0.14, 0.1, L + 0.05], [0.14, 0.1, L + 0.05], 0.15, STEEL, 0.15, 24).r(
          'steel',
          [-0.14, -0.32, L + 0.12],
          [0.14, -0.32, L + 0.12],
          0.18,
          STEEL,
          0.18,
          24,
        );
      }
      const g = high(b.build(), 0.2);
      this.tele.push(g);
      this.post.add(g);
    }
    this.ram('luff', 0.12, 1, this.post);
    this.cabin([0.82, 1.62, 0.1], [0.085, 0.17, 0.165], 'sticks', this.post);
    const block = new Shop()
      .r('steel', [-0.13, 0.24, 0], [0.13, 0.24, 0], 0.19, STEEL, 0.19, 26)
      .r('steel', [-0.16, 0.24, 0], [0.16, 0.24, 0], 0.05, IRON)
      .r('steel', [0, 0.0, 0], [0, -0.22, 0], 0.05, IRON)
      .add('steel', new T.TorusGeometry(0.0125, 0.0036, 10, 26, 4.5).rotateZ(-0.7).translate(0, -0.034, 0), IRON)
      // Latch: what hangs there does not jump out.
      .r('steel', [0.1, -0.28, 0], [0.02, -0.22, 0], 0.012, '#d9dde0');
    for (const x of [-1, 1]) {
      block.s(
        'paint',
        [
          [-0.2, 0.2],
          [-0.12, -0.04],
          [0.12, -0.04],
          [0.2, 0.2],
          [0.2, 0.36],
          [0.1, 0.5],
          [-0.1, 0.5],
          [-0.2, 0.36],
        ],
        0.045,
        '#f0b81e',
        x * 0.12,
        0.012,
      );
      for (const q of [0.04, 0.18, 0.32]) block.b('paint', [x * 0.146, q, 0], [0.006, 0.05, 0.3], DARK, 0.6);
    }
    this.hook = high(block.build(), 0.3);
    this.cable = new T.Mesh(
      new T.CylinderGeometry(0.0016, 0.0016, 1, 6),
      new T.MeshStandardMaterial({ color: '#2b2d2f', roughness: 0.6, metalness: 0.6 }),
    );
    this.cable.castShadow = true;
    this.cable.frustumCulled = false;
  }

  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private ex = new T.Vector3(1, 0, 0);
  private feel: Record<string, number> = {};
  /** `x0, z0`: corner of the site on the map. `seat`: seen from the driver's seat. `alone`: nobody on board. */
  update(x0: number, z0: number, seat: boolean, alone = false) {
    const d = this.d,
      g = this.group,
      b = d.body,
      o = b.origin,
      t = performance.now() / 1000,
      up = this.v3;
    g.position.set(x0 + c10(o[0]), c10(o[1]), z0 + c10(o[2]));
    this.m4.makeBasis(new T.Vector3(...b.x), new T.Vector3(...b.y), new T.Vector3(...b.z));
    g.quaternion.setFromRotationMatrix(this.m4);
    if (this.panes) this.panes.visible = !seat;
    const turned = d.kind === 'loader' && d.arming;
    if (this.chair) this.chair.rotation.y = turned ? Math.PI : 0;
    // A running engine shakes the whole machine, a little more when it strains and near idle.
    if (d.engine.on) {
      g.position.y += Math.sin(t * d.engine.rpm * 0.052) * 0.00022 * (1 + d.effort * 1.4);
      g.position.x += Math.sin(t * 71) * 0.00012 * (1 + d.effort);
    }
    // Levers follow the hand, not the order.
    const f = this.feel,
      ask = d.orders;
    for (const k of [
      'swing',
      'stick',
      'boom',
      'bucket',
      'lift',
      'curl',
      'tilt',
      'go',
      'turn',
      'luff',
      'hoist',
      'left',
      'right',
    ])
      f[k] = (f[k] ?? 0) + ((alone ? 0 : (ask[k] ?? 0)) - (f[k] ?? 0)) * 0.2;
    // sticks[0] stands under the right hand.
    this.sticks[0]?.rotation.set(-(f.boom + f.lift + f.hoist) * 0.3, 0, -(f.bucket + f.curl + f.tilt) * 0.3);
    this.sticks[1]?.rotation.set(
      (f.stick + f.luff + (d.kind === 'dozer' ? f.go : 0)) * 0.3,
      0,
      -(f.swing + (d.kind === 'dozer' ? f.turn : 0)) * 0.3,
    );
    if (this.helm) this.helm.rotation.z = d.steer * 4.2;
    if (this.flash)
      (this.flash.material as T.MeshStandardMaterial).emissiveIntensity =
        d.beacon && d.lights ? Math.max(0, Math.sin(t * 9)) ** 6 * 7 : 0;
    if (this.wiper) this.wiper.rotation.z = this.rain ? Math.sin(t * 2.6) * 0.75 + 0.2 : 1.3;
    if (seat && t - this.told > 0.2) this.gauges(t);
    this.nose.rotation.y = d.bow;
    for (const w of this.wheels) {
      const s = d.soles[w.n];
      w.m.rotation.set((s.o.belt?.run ?? 0) / s.r, d.spec.bend !== undefined ? 0 : s.o.a, 0);
    }
    if (this.pads) this.tracks();
    if (d.front) d.front.s.kind === 'bucket' ? this.lifter() : this.graded();
    if (d.arm) this.reach();
    if (d.kind === 'tractor') this.towed();
    this.tail.position.y = c10(d.raised * 0.6 - 0.12);
    if (this.rip) {
      this.rip.position.set(0, c10(0.12 + d.ripper * 0.62), c10(-2.05));
      this.rip.rotation.x = d.ripper * -0.3;
    }
    if (this.bed && d.bed)
      this.tipping(this.bed, this.bedPile!, d.bed.tip, (d.bed.load * 1.2) / d.bed.s.cap, d.bed.tone);
    if (this.bed && this.rams.tip) {
      const s = d.spec.bed!,
        tip = d.bed!.tip,
        L = s.l * 2 - 0.3;
      this.set('tip', 0, [0, 0.95, s.z + s.l - 0.9], [0, s.y + Math.sin(tip) * L, s.z - s.l + Math.cos(tip) * L]);
    }
    if (d.trailer && this.wagon) {
      const w = this.wagon,
        q = d.trailer.body,
        p = q.origin;
      if (!w.g.parent) g.parent?.add(w.g);
      w.g.position.set(x0 + c10(p[0]), c10(p[1]), z0 + c10(p[2]));
      this.m4.makeBasis(new T.Vector3(...q.x), new T.Vector3(...q.y), new T.Vector3(...q.z));
      w.g.quaternion.setFromRotationMatrix(this.m4);
      this.tipping(
        w.bed,
        w.pile,
        d.trailer.bed.tip,
        (d.trailer.bed.load * 1.2) / d.trailer.bed.s.cap,
        d.trailer.bed.tone,
      );
      w.wheels.forEach((m, i) => {
        m.rotation.x = (d.trailer!.soles[i].o.belt?.run ?? 0) / d.trailer!.soles[i].r;
      });
    }
    for (const l of this.legs) {
      const s = l.userData.x as number;
      if (d.kind === 'loader') {
        // They swing out and down, one on each side.
        l.position.set(c10(s * 0.95), c10(1.0), c10(-1.85));
        l.rotation.z = s * (0.05 + d.legs * 0.62);
        l.scale.y = 0.72 + d.legs * 0.6;
      } else
        l.position.set(
          c10(s * (0.75 + d.legs * 1.6)),
          c10(0.82 - d.legs * 0.16),
          c10((l.userData.z as number) * d.spec.crane!.legs[1]),
        );
    }
    if (d.boom) this.lifting(x0, z0, up);
    if (this.kit) this.roadwork(this.kit);
  }
  /** Set by the weather: the wiper runs. */
  rain = false;
  private v3 = new T.Vector3();
  private tipping(bed: T.Object3D, pile: T.Object3D, tip: number, f: number, tone: number) {
    bed.rotation.x = -tip;
    pile.visible = f > 0.02;
    stain(pile, tone);
    pile.position.set(0, 0.008, c10(2.55) - tip * 0.1);
    pile.scale.set(0.8 + 0.2 * f, 0.02 + 0.26 * f, 0.6 + 0.4 * f);
  }
  /** Lift arms and bucket of a loader. */
  private lifter() {
    const d = this.d,
      f = d.front!,
      s = f.s,
      [z, y] = f.pin();
    this.lifts.position.set(0, c10(s.py), c10(s.pz));
    this.lifts.rotation.x = -f.lift;
    this.scoop.position.set(0, c10(y), c10(z));
    this.scoop.rotation.x = -f.curl;
    const fill = (f.load * 1.2) / s.cap;
    this.pile!.visible = fill > 0.02;
    stain(this.pile!, f.tone);
    this.pile!.position.set(0, c10(-s.up + 0.06), c10(s.C * 0.42));
    this.pile!.scale.set(0.7 + 0.3 * fill, 0.02 + c10(s.tall) * 1.5 * fill, 0.62 + 0.38 * fill);
    const c = Math.cos(f.lift),
      n = Math.sin(f.lift),
      small = d.kind === 'loader',
      x = small ? 0.56 : 0.5,
      base = small ? 0.8 : 1.0;
    for (const i of [0, 1])
      this.set(
        'lift',
        i,
        [(i ? 1 : -1) * x, base, s.pz + 0.35],
        [(i ? 1 : -1) * x, s.py + n * s.A * 0.5 - 0.08, s.pz + c * s.A * 0.5],
      );
    // Tilt rams work above the arms, on the back of the bucket.
    const bz = z + Math.sin(-f.curl) * 0.42 * -1 - 0.08,
      by = y + Math.cos(f.curl) * 0.46;
    this.rams.curl.forEach((_, i) => {
      const X = this.rams.curl.length > 1 ? (i ? 1 : -1) * 0.38 : 0;
      this.set('curl', i, [X, s.py + 0.28, s.pz + 0.15], [X, by, bz]);
    });
  }
  /** A blade, in front or under the belly. */
  private graded() {
    const d = this.d,
      f = d.front!,
      s = f.s,
      z = s.pz + s.A + s.C;
    this.scoop.position.set(c10(f.shift), c10(f.lift), c10(z));
    this.scoop.rotation.set(0, f.yaw, f.cant, 'YXZ');
    if (s.kind === 'blade') {
      this.lifts.position.set(0, c10(s.py - 0.1), 0);
      this.lifts.rotation.x = -Math.atan2(f.lift + 0.32 - s.py, z - 0.35);
      for (const i of [0, 1])
        this.set('lift', i, [(i ? 1 : -1) * 0.62, 1.7, 1.45], [(i ? 1 : -1) * 0.62, f.lift + 0.85, z - 0.32]);
    } else {
      this.lifts.position.set(c10(f.shift * 0.5), c10(f.lift + s.tall + 0.12), c10(z - 0.15));
      for (const i of [0, 1])
        this.set(
          'lift',
          i,
          [(i ? 1 : -1) * 0.75, 1.85, 0.35],
          [(i ? 1 : -1) * 0.75 + f.shift * 0.5, f.lift + s.tall + 0.1, z - 0.3],
        );
    }
  }
  /** Boom, stick, tool: angles straight from the physics. */
  private reach() {
    this.hang();
    const a = this.d.arm!,
      s = a.s,
      j = a.joints(),
      A = this.boom!,
      B = this.stick!,
      st = a.boom + a.stick,
      k = st + a.bucket,
      big = !s.back;
    this.post.rotation.y = a.yaw;
    A.position.set(0, c10(s.py), c10(s.pz));
    A.rotation.x = -a.boom;
    B.position.set(0, c10(j.elbow[1]), c10(j.elbow[0]));
    B.rotation.x = -st;
    this.claw.position.set(0, c10(j.wrist[1]), c10(j.wrist[0]));
    this.claw.rotation.set(-k, 0, 0);
    if (a.lean) this.claw.rotateZ(a.gear === 'ditch' ? a.lean : a.lean);
    if (this.armPile) {
      const f = (a.load * 1.2) / a.cap,
        C = a.g.C * a.k;
      this.armPile.visible = f > 0.03;
      stain(this.armPile, a.tone);
      this.armPile.rotation.x = Math.PI;
      this.armPile.position.set(0, c10(C * 0.3 * (1 - f * 0.7)), c10(C * 0.44));
      this.armPile.scale.set(0.75 + 0.25 * f, 0.02 + c10(C) * 0.72 * f, 0.6 + 0.4 * f);
    }
    for (const w of this.jaws) w.rotation.x = -(w.userData.s as number) * (a.claw * 0.95 - 0.12);
    if (a.gear === 'hammer' && a.beat) this.claw.position.y += Math.sin(a.beat * 6.283) * 0.0022;
    // Rams: from the house to the back of the boom, along the boom, along the stick.
    const at = (o: [number, number], g: number, u: number, v: number): [number, number] => [
        o[0] + Math.cos(g) * u - Math.sin(g) * v,
        o[1] + Math.sin(g) * u + Math.cos(g) * v,
      ],
      P: [number, number] = [s.pz, s.py],
      m = at(P, a.boom, s.A * 0.42, big ? 0.5 : 0.18),
      e = at(j.elbow, st, big ? -0.62 : -0.3, big ? 0.06 : 0.02),
      c = at(j.elbow, st, s.B * 0.16, big ? 0.4 : 0.24),
      w = at(j.wrist, k, 0.0, big ? 0.28 : 0.17),
      put = (n: string, i: number, x: number, p: [number, number], q: [number, number]) =>
        this.set(n, i, [x, p[1], p[0]], [x, q[1], q[0]]);
    if (big) for (const i of [0, 1]) put('boom', i, i ? 0.33 : -0.33, [s.pz + 0.75, 1.32], m);
    else put('boom', 0, 0, [s.pz - 0.1, 0.62], at(P, a.boom, s.A * 0.42, 0.42));
    put('stick', 0, 0, at(P, a.boom, s.A * 0.46, big ? 1.05 : 0.62), e);
    put('bucket', 0, 0, c, w);
  }
  /** Boom of a crane, its cable and its hook, which hang in the world and not on the machine. */
  private lifting(x0: number, z0: number, v: T.Vector3) {
    const d = this.d,
      b = d.boom!,
      s = b.s;
    this.post.rotation.y = b.swing;
    const out = b.long - s.long[0];
    this.tele.forEach((g, i) => {
      const u = (out * i) / 3;
      g.position.set(0, c10(s.py + Math.sin(b.luff) * u), c10(s.pz + Math.cos(b.luff) * u));
      g.rotation.x = -b.luff;
      // The dirt of the lower parts is measured from the ground: `high` has moved them.
    });
    this.set('luff', 0, [0, 1.95, 0.9], [0, s.py + Math.sin(b.luff) * 4.2 - 0.35, s.pz + Math.cos(b.luff) * 4.2]);
    const to = this.group.parent;
    if (!to || !this.hook || !this.cable) return;
    if (this.hook.parent !== to) to.add(this.hook, this.cable);
    const p = d.hook.p,
      h = d.body.at(b.head());
    this.hook.position.set(x0 + c10(p[0]), c10(p[1]), z0 + c10(p[2]));
    this.hook.rotation.y = b.swing + d.a;
    const e = v.set(x0 + c10(h[0]), c10(h[1]) - 0.03, z0 + c10(h[2])),
      w = this.w3.copy(this.hook.position);
    w.y += 0.04;
    this.cable.position.copy(e).add(w).multiplyScalar(0.5);
    const L = e.distanceTo(w);
    this.cable.scale.y = L;
    this.cable.quaternion.setFromUnitVectors(this.ey, e.sub(w).normalize());
  }
  private w3 = new T.Vector3();
  private ey = new T.Vector3(0, 1, 0);
  /** Redraws the screen of the cab. */
  private gauges(t: number) {
    this.told = t;
    const q = this.dial;
    if (!q) return;
    const { g } = q,
      e = this.d.engine,
      bar = (y: number, k: number, name: string, c: string) => {
        g.fillStyle = '#9fb4bd';
        g.fillText(say(name), 10, y);
        g.fillStyle = '#26343b';
        g.fillRect(62, y - 9, 88, 9);
        g.fillStyle = c;
        g.fillRect(62, y - 9, 88 * clamp(k, 0, 1), 9);
      };
    g.fillStyle = '#0d1519';
    g.fillRect(0, 0, 160, 112);
    g.font = '700 26px system-ui';
    g.fillStyle = '#e9f4f7';
    g.fillText(`${Math.round(e.rpm / 10) * 10}`, 10, 32);
    g.font = '11px system-ui';
    g.fillStyle = '#9fb4bd';
    g.fillText(say('tr/min'), 78, 32);
    const x = this.d.box;
    g.fillStyle = '#ffd45c';
    g.fillText(
      x
        ? x.way
          ? `${x.way > 0 ? say('AV') : say('AR')} ${x.gear + 1}`
          : 'N'
        : `${(Math.abs(this.d.v) * 36).toFixed(0)} km/h`,
      122,
      32,
    );
    bar(54, (e.heat - 40) / 80, 'EAU', e.heat > 103 ? '#ff5a3c' : '#58c48a');
    bar(72, e.fuel / e.spec.tank, 'GAZOLE', '#58c48a');
    bar(90, this.d.pump.bar / this.d.pump.relief, 'HUILE', this.d.pump.squeal ? '#ff5a3c' : '#5aa9e0');
    g.fillStyle = this.d.park ? '#ff5a3c' : '#2f4149';
    g.fillText(say('FREIN'), 10, 106);
    q.t.needsUpdate = true;
  }
  /** Shoes of the tracks run around their two wheels. */
  private tracks() {
    const t = this.pads!.userData.t as Belted,
      n = this.pads!.count / 2,
      L = c10(t.l),
      R = c10(t.r) - 0.002,
      P = 2 * L + 2 * Math.PI * R;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < n; i++) {
        let u = ((i / n) * P - c10(this.d.belts[k].run)) % P;
        if (u < 0) u += P;
        let y: number, z: number, a: number;
        if (u < L) [y, z, a] = [0, L / 2 - u, 0];
        else if (u < L + Math.PI * R) {
          a = (u - L) / R;
          [y, z] = [R - Math.cos(a) * R, -L / 2 - Math.sin(a) * R];
        } else if (u < 2 * L + Math.PI * R) {
          // The upper run sags a little between its rollers.
          const w = (u - L - Math.PI * R) / L;
          [y, z, a] = [2 * R - Math.abs(Math.sin(w * Math.PI * 3)) * 0.0022, -L / 2 + w * L, Math.PI];
        } else {
          a = Math.PI + (u - 2 * L - Math.PI * R) / R;
          [y, z] = [R - Math.cos(a) * R, L / 2 - Math.sin(a) * R];
        }
        this.q.setFromAxisAngle(this.ex, a);
        this.m4.makeRotationFromQuaternion(this.q).setPosition((k ? -1 : 1) * c10(t.x), y + 0.004, z);
        this.pads!.setMatrixAt(k * n + i, this.m4);
      }
    this.pads!.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    for (const g of [this.group, this.hook, this.cable, this.wagon?.g]) {
      g?.removeFromParent();
      g?.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
    }
    this.dial?.t.dispose();
  }
}
