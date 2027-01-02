/**
 * A car seen from the pavement and from its own seats: the same bodywork as in the street (see bodywork.ts), with real
 * glass, wheels that roll and steer, and a cabin one can sit in. Metres inside, reduced to the scale of the town.
 */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Car } from '../drive/car.ts';
import { KMH, METRES } from '../drive/scale.ts';
import { crest, hollow, type Shape, unwheeled, wheel } from './bodywork.ts';
import { type CarKind, shapeOf, sketch } from './fleet.ts';
import { CARS } from './gaits.ts';
import { uni } from './look.ts';
import { Kit } from './models.ts';
import { Body, type Stuff } from './shop.ts';

/** Metres in one unit of the models of the fleet. */
const UNIT = METRES * CARS,
  DARK = '#1b1d20',
  SOFT = '#2b2e32',
  TRIM = '#3a3e43',
  CLOTH = ['#4b4f55', '#7d7060', '#3c4654', '#5b4438'],
  LINING = '#8f8b83',
  CHROME = '#c3c8cc';
/** What the outside is made of, sorted by the colours of the model. */
type Part = 'paint' | 'trim' | 'glass' | 'lamp' | 'stop';
interface Bare {
  parts: Map<Part, T.BufferGeometry>;
  wheel: T.BufferGeometry[];
  cabin: T.Group;
}
const bodies = new Map<string, Bare>(),
  paints = new Map<string, T.Material>();
let mats: { trim: T.Material; glass: T.Material; pane: T.Material; lamp: T.MeshStandardMaterial } | null = null;
const outside = () =>
  (mats ??= {
    trim: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }),
    // From the pavement a windscreen mirrors the sky; from the seat it is hardly there.
    glass: new T.MeshPhysicalMaterial({
      color: '#26333b',
      roughness: 0.04,
      transparent: true,
      opacity: 0.5,
      envMapIntensity: 1.5,
      depthWrite: false,
    }),
    pane: new T.MeshPhysicalMaterial({
      color: '#a9c0c4',
      roughness: 0.03,
      transparent: true,
      opacity: 0.07,
      envMapIntensity: 0.5,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    lamp: new T.MeshStandardMaterial({
      color: '#9aa7ae',
      emissive: '#fff0d0',
      emissiveIntensity: 0.02,
      roughness: 0.1,
    }),
  });
function paint(c: string) {
  let m = paints.get(c);
  if (!m)
    paints.set(
      c,
      (m = new T.MeshPhysicalMaterial({
        color: c,
        roughness: 0.36,
        metalness: 0.25,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
      })),
    );
  return m;
}
const geo = (p: number[], n: number[], c: number[]) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
};
const GLASS = new T.Color('#1d2831');
/** Cuts the model of the fleet into what is painted, what is glazed and what shines. */
function parts(k: Kit) {
  const l = new Map<Part, [number[], number[], number[]]>();
  for (let i = 0; i < k.g.length; i += 3) {
    const [r, g, b] = [k.c[i * 3], k.c[i * 3 + 1], k.c[i * 3 + 2]],
      what: Part =
        k.g[i] > 0
          ? r > g * 2
            ? 'stop'
            : 'lamp'
          : Math.abs(r - GLASS.r) + Math.abs(g - GLASS.g) + Math.abs(b - GLASS.b) < 0.004
            ? 'glass'
            : r > 0.98 && g > 0.98 && b > 0.98
              ? 'paint'
              : 'trim';
    let q = l.get(what);
    if (!q) l.set(what, (q = [[], [], []]));
    for (const [n, from] of [k.p, k.n, k.c].entries()) for (let j = i * 3; j < i * 3 + 9; j++) q[n].push(from[j]);
  }
  return new Map([...l].map(([w, [p, n, c]]) => [w, geo(p, n, c)]));
}
function bare(kind: CarKind): Bare {
  let b = bodies.get(kind);
  if (b) return b;
  const k = new Kit(),
    s = shapeOf(kind);
  unwheeled(() => sketch(k, kind, true));
  b = {
    parts: parts(k),
    wheel: [-1, 1].map((q) => {
      const w = new Kit();
      wheel(w, q * 0.0001, 0, s.r ?? 0.0245);
      return geo(w.p, w.n, w.c).translate(0, -(s.r ?? 0.0245), 0);
    }),
    cabin: cabin(kind),
  };
  bodies.set(kind, b);
  return b;
}
/** The room inside, in metres: where the driver looks from, the wheel, the edges of the glass. */
export function roomOf(s: Shape) {
  const [t0, t1, top] = s.roof.map((v) => v * UNIT),
    [b0, b1] = [s.glass[0][0], s.glass[s.glass.length - 1][0]].map((v) => v * UNIT),
    half = (s.half ?? 0.063) * UNIT,
    belt = Math.min(crest(s.body, s.glass[0][0]), crest(s.body, b1 / UNIT)) * UNIT,
    z = Math.min(t1 - 0.36, b1 - 1.12),
    y = Math.max(belt + 0.2, top - 0.29);
  return { t0, t1, top, b0, b1, half, belt, eye: [half * 0.4, y, z] as const, dash: Math.min(belt + 0.03, y - 0.21) };
}
type P3 = [number, number, number];
/** A plate of any outline, seen from above, and a wall that follows a line: both given for the left half, x then z. */
function plate(half: [number, number][], y: number, thick: number): T.BufferGeometry {
  const s = new T.Shape(
    [...half, ...half.map(([x, z]): [number, number] => [-x, z]).reverse()].map(([x, z]) => new T.Vector2(x, z)),
  );
  return new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y, 0);
}
function wall(outer: [number, number][], inner: [number, number][], y0: number, y1: number): T.BufferGeometry {
  const all = (l: [number, number][]) => [...l, ...l.map(([x, z]): [number, number] => [-x, z]).reverse()],
    s = new T.Shape([...all(outer), ...all(inner).reverse()].map(([x, z]) => new T.Vector2(x, z)));
  return new T.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y1, 0);
}
/** The cabin at the scale of the models of the fleet, to check it against the metal. */
export function cabinOf(kind: CarKind): T.Group {
  const g = cabin(kind);
  g.scale.setScalar(1 / UNIT);
  return g;
}
function cabin(kind: CarKind): T.Group {
  const s = shapeOf(kind),
    { t0, t1, top, b0, b1, half, belt, eye, dash } = roomOf(s),
    [ex, ey, ez] = eye,
    cloth = CLOTH[kind.length % CLOTH.length],
    b = new Body(),
    // Padding: edges as round as foam makes them.
    pad = (
      k: Stuff,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r: number,
      c: string,
      rx = 0,
    ) => {
      const g = new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
      if (rx) g.rotateX(rx);
      b.add(k, g.translate(x, y, z), c);
    },
    face = ez + 0.7,
    wide = half * 1.76,
    door = half * 0.9,
    room = hollow(s),
    /** The inside of the metal at a height, in metres: from the flank round the corner to the middle of the back. */
    rim = (y: number, gap: number) =>
      room.rim(y / UNIT, gap / UNIT).map(([x, z]): [number, number] => [x * UNIT, z * UNIT]),
    /** Half width between the side windows at a height, and the middle of a pillar. */
    pane = (y: number, gap: number) => room.cabin(y / UNIT) * UNIT - gap,
    stanchion = (y: number, gap: number, k: 'fore' | 'aft'): P3 => {
      const [x, z] = room.pillar(y / UNIT, gap / UNIT, k);
      return [x * UNIT, y, z * UNIT];
    },
    flip = ([x, y, z]: P3, q: number): P3 => [x * q, y, z],
    /** How far a point comes out of the metal or of the glass, in metres. */
    over = (x: number, y: number, z: number) => room.over(x / UNIT, y / UNIT, z / UNIT) * UNIT,
    /** Slides a corner along the car, or down, until it is a little inside. */
    slide = (from: number, step: number, out: (v: number) => number) => {
      let v = from;
      for (let i = 0; i < 80 && out(v) > -0.015; i++) v += step;
      return v;
    };
  // --- Floor, bulkhead, dashboard: one moulding, drawn from the side ---
  b.add('matte', plate([[half * 0.85, b1], ...rim(0.2, half * 0.15)], 0.24, 0.04), '#17181a');
  b.slab(
    'matte',
    profile(face, b1, dash).map(([z, y]): [number, number] => [
      Math.min(
        z,
        slide(z, -0.01, (v) => over(0, y, v)),
      ),
      y,
    ]),
    wide,
    SOFT,
    0,
    0.012,
    // Round the corners of the windscreen.
    (z, y) => slide(wide / 2, -0.01, (v) => over(v, y, z)),
  );
  // A paler band under the soft top, and a fine line of metal on it.
  pad('matte', 0, dash - 0.125, face - 0.004, wide - 0.05, 0.085, 0.03, 0.012, TRIM);
  b.box('steel', 0, dash - 0.17, face - 0.016, wide - 0.08, 0.006, 0.012, CHROME);
  for (const x of [-half * 0.76, -0.155, 0.155, half * 0.76]) {
    b.add('steel', new T.TorusGeometry(0.043, 0.005, 10, 32).translate(x, dash - 0.125, face - 0.02), CHROME);
    b.rod('matte', [x, dash - 0.125, face - 0.012], [x, dash - 0.125, face - 0.022], 0.04, '#0d0e0f', 0.04, 30);
    for (let i = -2; i <= 2; i++)
      b.box(
        'matte',
        x,
        dash - 0.127 + i * 0.0145,
        face - 0.026,
        0.078 * Math.sqrt(1 - (i / 3) ** 2),
        0.004,
        0.012,
        TRIM,
        0.25,
      );
  }
  // Glovebox, on the side of the passenger, and the seam of the airbag above.
  b.box('matte', -half * 0.48, dash - 0.36, face + 0.012, 0.46, 0.15, 0.016, '#2f3236', 0.1);
  b.box('steel', -half * 0.48, dash - 0.232, face - 0.003, 0.09, 0.012, 0.01, CHROME, 0.1);
  // Hood over the dials.
  const hood = slide(face + 0.22, -0.01, (v) => over(ex + 0.21, dash + 0.05, v));
  pad('matte', ex, dash + 0.022, (hood + face - 0.07) / 2, 0.42, 0.04, hood - face + 0.07, 0.019, DARK, -0.06);
  for (const q of [-1, 1]) pad('matte', ex + q * 0.195, dash - 0.045, face + 0.06, 0.03, 0.14, 0.2, 0.012, DARK);
  // --- Between the seats ---
  const back = ez - 0.32;
  b.slab(
    'matte',
    [
      [face + 0.12, 0.24],
      [face + 0.05, dash - 0.24],
      [face - 0.04, dash - 0.27],
      [face - 0.2, 0.56],
      [back, 0.6],
      [back, 0.24],
    ],
    0.2,
    TRIM,
    0,
    0.012,
  );
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.062;
    b.rod('matte', [x, dash - 0.248, face - 0.02], [x, dash - 0.252, face - 0.045], 0.021, DARK, 0.019, 26).add(
      'steel',
      new T.TorusGeometry(0.021, 0.0018, 8, 28).translate(x, dash - 0.249, face - 0.024),
      CHROME,
    );
  }
  const lever: P3 = [0, 0.58, face - 0.33];
  b.add('matte', new T.ConeGeometry(0.048, 0.07, 24).translate(lever[0], lever[1] + 0.03, lever[2]), '#141516')
    .rod('steel', [0, 0.62, lever[2]], [0, 0.72, lever[2] - 0.02], 0.007, CHROME)
    .add(
      'matte',
      new T.SphereGeometry(0.024, 22, 16).scale(1, 1.25, 1.05).translate(0, 0.735, lever[2] - 0.024),
      '#101112',
    );
  for (const z of [lever[2] - 0.13, lever[2] - 0.23])
    b.rod('matte', [0, 0.598, z], [0, 0.603, z], 0.04, '#0b0c0d', 0.04, 28).add(
      'steel',
      new T.TorusGeometry(0.041, 0.0028, 8, 30).rotateX(Math.PI / 2).translate(0, 0.604, z),
      CHROME,
    );
  // Pedals.
  for (const [x, w] of [
    [ex - 0.1, 0.045],
    [ex + 0.02, 0.07],
  ])
    b.box('rubber', x, 0.3, face + 0.26, w, 0.1, 0.012, '#111213', 0.5).rod(
      'steel',
      [x, 0.37, face + 0.27],
      [x, 0.55, face + 0.36],
      0.006,
      '#7e858a',
    );
  // --- Seats ---
  const seat = (x: number, z: number, w: number, tall: number) => {
    const y = ey - 0.72;
    pad('matte', x, y - 0.02, z + 0.2, w * 0.66, 0.13, 0.52, 0.05, cloth, -0.1);
    pad('matte', x, y + 0.3, z - 0.1, w * 0.62, 0.62, 0.12, 0.05, cloth, -0.2);
    for (const q of [-1, 1]) {
      pad('matte', x + q * w * 0.4, y + 0.0, z + 0.18, w * 0.17, 0.17, 0.5, 0.05, SOFT, -0.1);
      pad('matte', x + q * w * 0.38, y + 0.26, z - 0.07, w * 0.17, 0.5, 0.17, 0.05, SOFT, -0.2);
    }
    // Two seams across the back rest.
    for (const h of [0.16, 0.34]) b.box('matte', x, y + h, z - 0.035 - h * 0.19, w * 0.56, 0.004, 0.012, SOFT, -0.2);
    pad('matte', x, y + 0.12, z - 0.16, w * 0.8, 0.66, 0.05, 0.024, DARK, -0.2);
    if (tall < y + 0.6) return;
    const h = Math.min(tall, y + 0.78);
    for (const q of [-1, 1])
      b.rod('steel', [x + q * 0.05, y + 0.56, z - 0.175], [x + q * 0.05, h, z - 0.2], 0.006, CHROME);
    pad('matte', x, h, z - 0.2, 0.25, 0.17, 0.09, 0.04, cloth, -0.12);
  };
  for (const q of [-1, 1]) seat(q * ex, ez, 0.52, top - 0.16);
  if (t0 < -0.85) {
    // Behind: a bench for three and its shelf.
    const z = Math.max(b0 + 0.42, ez - 0.92),
      y = ey - 0.72;
    pad('matte', 0, y, z + 0.2, half * 1.5, 0.15, 0.48, 0.06, cloth, -0.08);
    pad('matte', 0, y + 0.3, z - 0.1, half * 1.46, 0.6, 0.14, 0.06, cloth, -0.24);
    const head = slide(y + 0.65, -0.01, (v) => over(half * 0.46 + 0.12, v + 0.07, z - 0.25));
    for (const q of [-1, 1]) pad('matte', q * half * 0.46, head, z - 0.2, 0.24, 0.13, 0.08, 0.035, cloth, -0.15);
    if (z - 0.2 > b0 + 0.05)
      b.add(
        'matte',
        plate([[half * 0.8, z - 0.2], ...rim(0.3, half * 0.2).filter((p) => p[1] < z - 0.2)], belt - 0.03, 0.025),
        DARK,
      );
  }
  // Behind the last seats the trim follows the metal round both corners.
  b.add('matte', wall(rim(0.3, half * 0.09), rim(0.3, half * 0.14), 0.24, belt - 0.05), DARK);
  // --- Doors, glass sills, pillars, lining ---
  for (const q of [-1, 1]) {
    const x = q * door,
      // Where the metal starts to turn in.
      to = rim(0.3, half * 0.09)[0][1],
      from = face + 0.25,
      mid = (from + to) / 2,
      // The padding at the foot of the side window ends where the glass turns in, before the door does.
      sill = pane(belt + 0.01, 0.022),
      [aft, fore] = [-1, 1].map((w) => slide(w < 0 ? to : from, -w * 0.01, (v) => over(sill, belt + 0.01, v)));
    // Under the shoulder of the metal, and no further than where the bonnet dips.
    const lip = slide(belt - 0.03, -0.004, (v) => over(door + 0.025, v, mid)),
      nose = slide(from, -0.01, (v) => over(door + 0.025, lip, v));
    b.box('matte', x, 0.24, (nose + to) / 2, 0.05, lip - 0.24, nose - to, SOFT);
    pad('matte', q * (sill - 0.0375), belt - 0.022, (fore + aft) / 2, 0.075, 0.044, fore - aft, 0.02, DARK);
    pad('matte', x - q * 0.03, belt - 0.2, ez + 0.32, 0.03, 0.13, 0.72, 0.014, cloth);
    pad('matte', x - q * 0.055, belt - 0.31, ez + 0.24, 0.085, 0.05, 0.42, 0.022, TRIM);
    b.box('steel', x - q * 0.035, belt - 0.115, ez + 0.52, 0.016, 0.022, 0.11, CHROME);
    for (let i = 0; i < 2; i++)
      b.box('matte', x - q * 0.06, belt - 0.284, ez + 0.36 + i * 0.045, 0.03, 0.007, 0.03, '#0c0d0e');
    b.rod('matte', [x - q * 0.022, 0.42, ez + 0.52], [x - q * 0.03, 0.42, ez + 0.52], 0.075, '#111213', 0.075, 28);
    // From the foot of the windscreen over the door to the back.
    const foot = flip(stanchion(belt + 0.01, 0.05, 'fore'), q),
      brow = flip(stanchion(top - 0.09, 0.06, 'fore'), q),
      nape = flip(stanchion(top - 0.09, 0.06, 'aft'), q),
      heel = flip(stanchion(belt + 0.01, 0.055, 'aft'), q),
      post = t0 + (t1 - t0) * 0.44;
    b.rod('matte', foot, brow, 0.027, LINING, 0.026, 18)
      .rod('matte', brow, nape, 0.03, LINING, 0.03, 16)
      .rod('matte', nape, heel, 0.03, LINING, 0.035, 16);
    if (post < ez - 0.1)
      b.rod(
        'matte',
        [q * pane(belt + 0.01, 0.05), belt - 0.02, post],
        [q * pane(top - 0.08, 0.055), top - 0.08, post],
        0.032,
        LINING,
      ).rod(
        'matte',
        [q * pane(top - 0.2, 0.09), top - 0.2, post + 0.03],
        [q * half * 0.82, 0.36, post + 0.06],
        0.012,
        '#17181a',
      );
    // Handle over the door, visor folded against the roof.
    b.rod('matte', [q * half * 0.66, top - 0.085, ez + 0.02], [q * half * 0.66, top - 0.085, ez + 0.2], 0.009, TRIM);
    const sun = slide(t1 - 0.01, -0.01, (v) => over(ex + 0.17, top - 0.05, v));
    pad('matte', q * ex, top - 0.066, sun - 0.065, 0.34, 0.014, 0.13, 0.006, '#a5a198', -0.1);
  }
  b.add(
    'matte',
    plate(
      [
        ...[0.4, 0.7, 0.88, 1].map((n): [number, number] => {
          const x = pane(top - 0.045, 0.05) * n;
          return [x, slide(t1 - 0.03, -0.01, (v) => over(x, top - 0.045, v))];
        }),
        ...rim(top - 0.06, 0.05),
      ],
      top - 0.045,
      0.012,
    ),
    LINING,
  );
  // As wide as the straight part of the windscreen: it would come out where the roof turns in.
  const bar = slide(t1, -0.005, (v) => over(half * 0.43, top - 0.045, v));
  pad('matte', 0, top - 0.06, bar - 0.025, half * 0.86, 0.03, 0.05, 0.012, LINING);
  // Mirror: glass in a rounded shell, on its foot.
  const my = top - 0.135;
  b.rod('matte', [0, top - 0.06, t1 + 0.0], [0, my + 0.02, t1 - 0.03], 0.009, DARK);
  pad('matte', 0, my, t1 - 0.045, 0.25, 0.068, 0.03, 0.014, DARK, 0.12);
  b.box('mirror', 0, my - 0.026, t1 - 0.0625, 0.232, 0.052, 0.002, '#dfe7ea', 0.12);
  // Frame of the screen.
  b.box('matte', 0, dash - 0.03, face + 0.004, 0.29, 0.172, 0.014, '#0a0b0c', 0.1);
  const g = b.build(false);
  if (typeof document !== 'undefined') {
    // Dials behind the wheel, and the screen in the middle.
    const dials = panel(0.33, 0.115, draw(512, 178, cluster)),
      screen = panel(0.27, 0.15, draw(540, 300, chart));
    dials.position.set(ex, dash - 0.052, face - 0.002);
    dials.rotation.x = 0.2;
    screen.position.set(0, dash + 0.056, face - 0.0095);
    screen.rotation.x = 0.1;
    g.add(dials, screen);
  }
  return g;
}
/** Side view of the dashboard: flat under the windscreen, round towards the driver, hollow above the knees. */
function profile(face: number, far: number, y: number): [number, number][] {
  const l: [number, number][] = [
    [far - 0.03, y - 0.55],
    [far - 0.03, y - 0.03],
    ...[0, 0.25, 0.5, 0.75, 1].map((q): [number, number] => [far - 0.12 + (face + 0.21 - far) * q, y]),
  ];
  for (let i = 1; i <= 7; i++) {
    const a = (i / 7) * (Math.PI / 2);
    l.push([face + 0.09 - Math.sin(a) * 0.075, y - 0.07 + Math.cos(a) * 0.07]);
  }
  l.push([face + 0.02, y - 0.17], [face + 0.05, y - 0.2], [face + 0.05, y - 0.36], [face + 0.16, y - 0.5]);
  return l;
}
/** A lit surface facing the driver. */
function panel(w: number, h: number, map: T.Texture) {
  return new T.Mesh(new T.PlaneGeometry(w, h).rotateY(Math.PI), new T.MeshBasicMaterial({ map, toneMapped: false }));
}
const sheets = new Map<unknown, T.Texture>();
function draw(w: number, h: number, by: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  let t = sheets.get(by);
  if (t) return t;
  const e = document.createElement('canvas');
  e.width = w;
  e.height = h;
  by(e.getContext('2d')!, w, h);
  t = new T.CanvasTexture(e);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  sheets.set(by, t);
  return t;
}
/** Where the needles turn on the dials, as shares of the panel, and the arc they sweep. */
const DIAL = [0.235, 0.765],
  SWEEP: [number, number] = [2.25, -2.25];
function cluster(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#07090b';
  c.fillRect(0, 0, w, h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [i, x] of DIAL.entries()) {
    const X = x * w,
      Y = h * 0.52,
      R = h * 0.44,
      n = i ? 8 : 10;
    const g = c.createRadialGradient(X, Y, R * 0.2, X, Y, R);
    g.addColorStop(0, '#12171b');
    g.addColorStop(1, '#0a0d10');
    c.fillStyle = g;
    c.beginPath();
    c.arc(X, Y, R, 0, 7);
    c.fill();
    c.strokeStyle = '#3d474e';
    c.lineWidth = 2;
    c.stroke();
    for (let k = 0; k <= n * 2; k++) {
      const a = SWEEP[0] + ((SWEEP[1] - SWEEP[0]) * k) / (n * 2),
        [s, q] = [-Math.sin(a), -Math.cos(a)],
        big = k % 2 === 0;
      c.strokeStyle = i && k > n * 1.6 ? '#ff5340' : '#e8eef0';
      c.lineWidth = big ? 2.4 : 1.2;
      c.beginPath();
      c.moveTo(X + s * R * 0.94, Y + q * R * 0.94);
      c.lineTo(X + s * R * (big ? 0.82 : 0.88), Y + q * R * (big ? 0.82 : 0.88));
      c.stroke();
      if (!big) continue;
      c.fillStyle = '#e8eef0';
      c.font = `600 ${i ? 14 : 12}px system-ui, sans-serif`;
      c.fillText(String(i ? k / 2 : k * 10), X + s * R * 0.67, Y + q * R * 0.67);
    }
    c.fillStyle = '#90a0a8';
    c.font = '500 10px system-ui, sans-serif';
    c.fillText(i ? 'x1000' : 'km/h', X, Y + R * 0.52);
  }
  c.fillStyle = '#59c08a';
  c.fillRect(w * 0.462, h * 0.74, w * 0.052, 5);
  c.strokeStyle = '#33404a';
  c.strokeRect(w * 0.462, h * 0.74, w * 0.076, 5);
}
/** A town map that belongs to no real place. */
function chart(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#dfe5df';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#bcd8b4';
  c.fillRect(w * 0.62, h * 0.05, w * 0.3, h * 0.34);
  c.strokeStyle = '#a7cbe0';
  c.lineWidth = 34;
  c.beginPath();
  c.moveTo(-10, h * 0.86);
  c.bezierCurveTo(w * 0.3, h * 0.6, w * 0.5, h * 1.02, w + 10, h * 0.66);
  c.stroke();
  for (const [wide, tone] of [
    [13, '#b9bfc0'],
    [10, '#ffffff'],
  ] as const) {
    c.strokeStyle = tone;
    c.lineWidth = wide;
    c.beginPath();
    for (const x of [0.12, 0.33, 0.56, 0.8]) {
      c.moveTo(w * x, 0);
      c.lineTo(w * (x + 0.03), h);
    }
    for (const y of [0.16, 0.44, 0.72]) {
      c.moveTo(0, h * y);
      c.lineTo(w, h * (y - 0.05));
    }
    c.stroke();
  }
  c.strokeStyle = '#2f7fd8';
  c.lineWidth = 9;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(w * 0.355, h);
  c.lineTo(w * 0.342, h * 0.42);
  c.lineTo(w * 0.57, h * 0.405);
  c.lineTo(w * 0.562, 0);
  c.stroke();
  c.fillStyle = '#1b5fb4';
  c.beginPath();
  c.moveTo(w * 0.35, h * 0.55);
  c.lineTo(w * 0.375, h * 0.67);
  c.lineTo(w * 0.35, h * 0.64);
  c.lineTo(w * 0.325, h * 0.67);
  c.fill();
  c.fillStyle = 'rgba(16,20,24,.86)';
  c.fillRect(0, 0, w, 34);
}
export class Saloon {
  readonly group = new T.Group();
  private front: T.Group[] = [];
  private wheels: T.Object3D[] = [];
  private helm = new T.Group();
  private needles: T.Object3D[] = [];
  private stop: T.MeshStandardMaterial;
  private roll = 0;
  private glass: T.Mesh | null = null;
  private room = new T.Group();
  readonly shape: Shape;
  private inside = false;
  constructor(
    readonly kind: CarKind,
    colour: string,
  ) {
    const b = bare(kind),
      m = outside(),
      s = (this.shape = shapeOf(kind)),
      r = s.r ?? 0.0245,
      shell = new T.Group();
    this.stop = new T.MeshStandardMaterial({
      color: '#8d1812',
      emissive: '#ff2a18',
      emissiveIntensity: 0.25,
      roughness: 0.2,
    });
    for (const [k, g] of b.parts) {
      const o = new T.Mesh(g, k === 'paint' ? paint(colour) : k === 'stop' ? this.stop : m[k]);
      o.castShadow = k !== 'glass';
      o.receiveShadow = true;
      if (k === 'glass') {
        o.renderOrder = 2;
        this.glass = o;
      }
      shell.add(o);
    }
    for (const z of s.wheels)
      for (const q of [-1, 1]) {
        const hub = new T.Group(),
          o = new T.Mesh(b.wheel[q < 0 ? 0 : 1], m.trim);
        o.castShadow = true;
        hub.position.set(q * ((s.half ?? 0.063) - 0.0125), r, z);
        hub.add(o);
        shell.add(hub);
        this.wheels.push(o);
        if (z > 0) this.front.push(hub);
      }
    shell.scale.setScalar(CARS);
    this.room.scale.setScalar(1 / METRES);
    this.room.add(b.cabin.clone());
    this.steering();
    this.group.add(shell, this.room);
  }
  private steering() {
    const { eye, dash } = roomOf(this.shape),
      [ex, , ez] = eye,
      face = ez + 0.7,
      h = new Body(),
      column = new T.Group();
    h.add('matte', new T.TorusGeometry(0.183, 0.0155, 16, 56), '#141517')
      .box('matte', 0, -0.048, 0.006, 0.12, 0.088, 0.04, '#1c1e21')
      .box('matte', 0, -0.016, 0.004, 0.35, 0.03, 0.016, '#1c1e21')
      .box('steel', 0, -0.175, 0.004, 0.032, 0.14, 0.012, '#9fa6ab')
      .add('steel', new T.TorusGeometry(0.015, 0.0025, 8, 26).translate(0, 0.0, -0.0165), CHROME);
    for (const q of [-1, 1]) h.box('matte', q * 0.105, -0.01, -0.006, 0.04, 0.018, 0.008, '#0b0c0d');
    const helm = h.build(false);
    this.helm.add(helm);
    column.add(this.helm);
    column.add(
      new Body()
        .rod('matte', [0, 0, 0.02], [0, 0, 0.26], 0.036, '#17181a', 0.045, 20)
        .rod('matte', [0.03, 0.01, 0.06], [0.15, 0.03, 0.05], 0.007, '#17181a')
        .rod('matte', [-0.03, 0.01, 0.06], [-0.15, 0.03, 0.05], 0.007, '#17181a')
        .build(false),
    );
    column.position.set(ex, dash - 0.168, face - 0.2);
    column.rotation.x = 0.42;
    this.room.add(column);
    for (const x of DIAL) {
      const n = new T.Mesh(
        new T.BoxGeometry(0.0022, 0.04, 0.001).translate(0, 0.016, 0),
        new T.MeshBasicMaterial({ color: '#ff5a36', toneMapped: false }),
      );
      // Seen from behind the wheel, the left of the panel is on the side of +x.
      n.position.set(ex + (0.5 - x) * 0.33, dash - 0.054, face - 0.007);
      this.needles.push(n);
      this.room.add(n);
    }
  }
  /** What the driving needs to know, in cells. */
  get size() {
    const z = this.shape.body.map((q) => q[0]),
      [back, front] = this.shape.wheels;
    return {
      long: (Math.max(...z) - Math.min(...z)) * CARS,
      wide: (this.shape.half ?? 0.063) * 2 * CARS,
      base: (front - back) * CARS,
    };
  }
  /** Seen from the driver's seat, or from the street. */
  sit(on: boolean) {
    if (on === this.inside) return;
    this.inside = on;
    if (this.glass) this.glass.material = on ? outside().pane : outside().glass;
  }
  update(c: Pick<Car, 'x' | 'y' | 'z' | 'a' | 'v' | 'pitch' | 'roll' | 'steer'>, dt: number, braking: boolean) {
    const g = this.group;
    g.position.set(c.x, c.y, c.z);
    g.rotation.set(c.pitch, c.a, c.roll, 'YXZ');
    this.roll += (c.v * dt) / ((this.shape.r ?? 0.0245) * CARS);
    for (const w of this.wheels) w.rotation.x = this.roll;
    for (const f of this.front) f.rotation.y = -c.steer;
    this.helm.rotation.z = c.steer * 7;
    const v = Math.abs(c.v) * KMH,
      // Six gears of an automatic box.
      rev = v < 1 ? 0.8 : 1.3 + ((v % 32) / 32) * 2.4;
    for (const [i, n] of this.needles.entries())
      n.rotation.z = -(SWEEP[0] + (SWEEP[1] - SWEEP[0]) * Math.min(1, i ? rev / 8 : v / 200));
    this.stop.emissiveIntensity = braking ? 2.6 : 0.2 + uni.night.value * 0.7;
    outside().lamp.emissiveIntensity = 0.02 + uni.night.value * 2.4;
  }
  /** Where the driver sits and what their hands hold, in the world. */
  driver() {
    this.group.updateMatrixWorld(true);
    const hand = (s: number) =>
        new T.Matrix4()
          .makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-s, 0, 0), new T.Vector3(-s * 0.35, 0.1, 0.93).normalize())
          .setPosition(s * 0.188, 0.03, -0.035)
          .premultiply(this.helm.matrixWorld),
      [x, y, z] = roomOf(this.shape).eye;
    return {
      seat: new T.Vector3(x, 0.2, z).applyMatrix4(this.room.matrixWorld),
      hands: { right: hand(-1), left: hand(1) },
      eye: new T.Vector3(x, y, z).applyMatrix4(this.room.matrixWorld),
    };
  }
  /** Geometry and paint are shared by every car of the kind. */
  dispose() {
    this.group.removeFromParent();
    this.stop.dispose();
  }
}
