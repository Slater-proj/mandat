/**
 * Bodies of the legends, in metres (see flesh.ts): joints, volumes, colours. Modelled standing at rest, arms and legs
 * apart so that the clay does not stick them together; the poses belong to haunts.ts.
 */
import * as T from 'three';
import { type Fur, type Hide, type Joint, type Lump, Skin, type V3 } from './flesh.ts';

export interface Body {
  joints: Joint[];
  geometry: T.BufferGeometry;
}
const C = (c: string) => new T.Color(c),
  h3 = (x: number, y: number, z: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  },
  /** Soft patches, for coats that are never of one colour. */
  patch = (x: number, y: number, z: number) =>
    0.5 + 0.25 * Math.sin(x * 3.1 + y * 1.7 + 1) + 0.25 * Math.sin(z * 2.7 - y * 2.3 + x * 1.1);
const soft = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const flip = (v: V3): V3 => [-v[0], v[1], v[2]];

// --- On two legs ------------------------------------------------------------------------------------------------------
export interface Biped {
  /** Heights of the hip, of the shoulders and of the middle of the head; half-widths of hips and shoulders. */
  hip: number;
  shoulder: number;
  head: number;
  hips: number;
  wide: number;
  /** Lengths: thigh, shin, upper arm, forearm. */
  limbs: [number, number, number, number];
  /** Thickness of the trunk, of an arm, of a leg. */
  girth: [number, number, number];
  skull: number;
  /** Head pushed forward. */
  stoop: number;
  fur: [string, string, string];
  skin: string;
  eye: string;
  glow: number;
  claw?: string;
}
export const YETI: Biped = {
  hip: 1.2,
  shoulder: 2.02,
  head: 2.36,
  hips: 0.23,
  wide: 0.46,
  limbs: [0.56, 0.52, 0.66, 0.6],
  girth: [0.37, 0.155, 0.2],
  skull: 0.2,
  stoop: 0.17,
  fur: ['#f4f2ea', '#d5d2c8', '#a9a79f'],
  skin: '#5d6a78',
  eye: '#1b2733',
  glow: 0.35,
  claw: '#3c4147',
};
export const BIGFOOT: Biped = {
  hip: 1.12,
  shoulder: 1.86,
  head: 2.17,
  hips: 0.2,
  wide: 0.4,
  limbs: [0.52, 0.5, 0.6, 0.56],
  girth: [0.31, 0.125, 0.165],
  skull: 0.175,
  stoop: 0.12,
  fur: ['#7a4a2b', '#52301b', '#2f1c12'],
  skin: '#4a352b',
  eye: '#1a0f08',
  glow: 0.3,
  claw: '#2a1f19',
};
const bipedJoints = (o: Biped): Joint[] => {
  const s = Math.SQRT1_2,
    [th, sh, ua, fa] = o.limbs,
    foot = o.hip - 0.02 - th - sh,
    l: Joint[] = [
      { name: 'hip', at: [0, o.hip, 0] },
      { name: 'waist', at: [0, o.hip + 0.2, -0.02], up: 'hip' },
      { name: 'chest', at: [0, o.shoulder - 0.28, -0.02], up: 'waist' },
      { name: 'neck', at: [0, o.shoulder + 0.08, o.stoop * 0.3], up: 'chest' },
      { name: 'head', at: [0, o.head - o.skull * 0.6, o.stoop * 0.8], up: 'neck' },
    ];
  for (const k of [1, -1]) {
    const n = k > 0 ? 'L' : 'R',
      a: V3 = [k * o.wide, o.shoulder - 0.05, -0.02],
      b: V3 = [a[0] + k * ua * s, a[1] - ua * s, a[2] - 0.02],
      c: V3 = [b[0] + k * fa * s, b[1] - fa * s, b[2] + 0.05];
    l.push(
      { name: `arm${n}`, at: a, up: 'chest' },
      { name: `fore${n}`, at: b, up: `arm${n}` },
      { name: `hand${n}`, at: c, up: `fore${n}` },
      { name: `leg${n}`, at: [k * o.hips, o.hip - 0.02, 0], up: 'hip' },
      { name: `shin${n}`, at: [k * o.hips * 1.08, o.hip - 0.02 - th, 0.04], up: `leg${n}` },
      { name: `foot${n}`, at: [k * o.hips * 1.08, foot, 0], up: `shin${n}` },
    );
  }
  return l;
};
export function biped(o: Biped, cell: number, fine: boolean): Body {
  const joints = bipedJoints(o),
    at = (n: string) => joints.find((j) => j.name === n)!.at,
    [g, ga, gl] = o.girth,
    H = at('head'),
    r = o.skull,
    y = o.shoulder,
    lumps: Lump[] = [
      {
        bone: 'hip',
        a: [-o.hips * 0.6, o.hip + 0.03, -0.02],
        b: [o.hips * 0.6, o.hip + 0.03, -0.02],
        ra: g * 0.76,
        rb: g * 0.76,
      },
      { bone: 'waist', a: [0, o.hip + 0.14, 0.03], b: [0, o.hip + 0.42, 0.03], ra: g * 0.88, rb: g * 0.94, flat: 1.1 },
      {
        bone: 'chest',
        a: [-o.wide * 0.42, y - 0.2, -0.01],
        b: [o.wide * 0.42, y - 0.2, -0.01],
        ra: g * 0.92,
        rb: g * 0.92,
      },
      {
        bone: 'chest',
        a: [-o.wide * 0.85, y - 0.04, -0.03],
        b: [o.wide * 0.85, y - 0.04, -0.03],
        ra: ga * 1.3,
        rb: ga * 1.3,
      },
      { bone: 'neck', a: [0, y - 0.02, -0.02], b: [H[0], H[1] + 0.02, H[2]], ra: g * 0.62, rb: r * 0.85 },
    ];
  for (const n of ['L', 'R']) {
    const [a, b, c] = [at(`arm${n}`), at(`fore${n}`), at(`hand${n}`)],
      [p, q, f] = [at(`leg${n}`), at(`shin${n}`), at(`foot${n}`)],
      k = n === 'L' ? 1 : -1;
    lumps.push(
      { bone: `arm${n}`, a, b, ra: ga * 1.15, rb: ga * 0.9 },
      { bone: `fore${n}`, a: b, b: lerp(b, c, 0.55), ra: ga * 0.92, rb: ga * 0.98 },
      { bone: `fore${n}`, a: lerp(b, c, 0.5), b: c, ra: ga * 0.98, rb: ga * 0.62 },
      { bone: `hand${n}`, a: c, b: [c[0] + k * 0.1, c[1] - 0.11, c[2] + 0.02], ra: ga * 0.6, rb: ga * 0.55, flat: 0.8 },
      { bone: `leg${n}`, a: p, b: q, ra: gl * 1.12, rb: gl * 0.8 },
      { bone: `shin${n}`, a: q, b: [f[0], f[1] + 0.05, f[2]], ra: gl * 0.8, rb: gl * 0.62 },
      { bone: `foot${n}`, a: [f[0], 0.085, -0.08], b: [f[0] + k * 0.02, 0.07, 0.2], ra: 0.085, rb: 0.07, flat: 1.25 },
    );
  }
  const fur = o.fur.map(C),
    skin = C(o.skin),
    out = new T.Color(),
    hide: Hide = (x, Y, z, _nx, ny, nz, bone) => {
      const face =
        bone === 'head' || bone === 'neck'
          ? soft(0.15, 0.5, nz) *
            (1 - soft(r * 0.62, r * 0.92, Math.hypot(x * 0.95, (Y - H[1] - r * 0.52) * 0.82))) *
            soft(H[2] + r * 0.2, H[2] + r * 0.5, z)
          : 0;
      out
        .copy(fur[1])
        .lerp(fur[0], soft(-0.3, 0.9, ny) * 0.6 + patch(x, Y, z) * 0.4)
        .lerp(fur[2], soft(0.5, -0.9, ny) * 0.45 + (1 - soft(0.1, 0.9, Y)) * 0.3);
      // Palms, soles and face are bare.
      if (bone.startsWith('hand')) out.lerp(skin, 0.75);
      if (bone.startsWith('foot') && Y < 0.05) out.lerp(skin, 0.8);
      // Hollows under the brow, around the mouth.
      const deep =
        face *
        Math.max(
          soft(0.3, 0.12, Math.hypot(Math.abs(x) / r - 0.31, (Y - H[1]) / r - 0.68)),
          soft(0.07, 0.02, Math.abs((Y - H[1]) / r - 0.1)),
        );
      return out.lerp(skin, face).multiplyScalar(1 - deep * 0.5);
    },
    hair: Fur = (x, Y, z, _nx, _ny, nz, bone) => {
      if (bone.startsWith('hand')) return 0;
      if (bone.startsWith('foot')) return Y < 0.09 ? 0 : 0.5;
      if (bone !== 'head') return bone === 'chest' || bone === 'waist' ? 0.85 : 1;
      const bald =
        soft(0.1, 0.4, nz) * (1 - soft(r * 0.62, r * 0.95, Math.hypot(x * 0.95, (Y - H[1] - r * 0.52) * 0.82)));
      return 0.6 * (1 - bald * soft(H[2] + r * 0.1, H[2] + r * 0.4, z));
    },
    s = new Skin(joints).wrap(lumps, cell, 0.09, hide, 0.12, hair),
    // The face has a skin of its own, finer: a brow, sunken eyes, a flat nose, a heavy muzzle.
    on = (x: number, y: number, z: number): V3 => [x * r, H[1] + y * r, H[2] + z * r],
    head = (a: V3, b: V3, ra: number, rb: number, flat = 1): Lump => ({
      bone: 'head',
      a: on(...a),
      b: on(...b),
      ra: ra * r,
      rb: rb * r,
      flat,
    });
  s.wrap(
    [
      head([0, 0.45, -0.05], [0, 1.12, -0.12], 0.98, 0.72),
      head([0, 0.17, 0.62], [0, 0.17, 0.74], 0.44, 0.43, 1.2),
      head([0, -0.12, 0.5], [0, -0.1, 0.64], 0.38, 0.33, 1.15),
      head([0, 0.8, 0.84], [0, 0.46, 1.02], 0.09, 0.13),
      ...[1, -1].flatMap((k) => [
        head([k * 0.06, 0.93, 0.84], [k * 0.5, 0.84, 0.64], 0.17, 0.14),
        head([k * 0.4, 0.4, 0.64], [k * 0.52, 0.5, 0.5], 0.22, 0.2),
        head([k * 0.1, 0.4, 1.05], [k * 0.13, 0.38, 1.04], 0.1, 0.09),
      ]),
    ],
    cell * 0.5,
    0.16 * r,
    hide,
    0.05,
    hair,
  );
  for (const k of [1, -1]) {
    const n = k > 0 ? 'L' : 'R',
      f = at(`foot${n}`),
      c = at(`hand${n}`);
    s.ball('head', on(k * 0.31, 0.68, 0.84), r * 0.12, o.eye, o.glow);
    if (!fine) continue;
    s.ball('head', on(k * 0.31 + 0.03, 0.72, 0.945), r * 0.028, '#ffffff', 0.8);
    s.ball('head', on(k * 0.1, 0.37, 1.12), r * 0.055, '#16171b');
    // Five toes, four fingers and a thumb.
    for (let t = 0; t < 5; t++)
      s.ball(
        `foot${n}`,
        [f[0] + k * (0.075 - t * 0.037), 0.045, 0.27 - Math.abs(t - 1) * 0.014],
        0.03 - t * 0.003,
        skin,
        0,
        [1, 0.9, 1.3],
      );
    for (let t = 0; t < 4; t++) {
      const z = c[2] - 0.055 + t * 0.042,
        d = (l: number, dy: number, rad: number): [number, number, number, number] => [c[0] + k * l, c[1] - dy, z, rad];
      s.horn(
        `hand${n}`,
        [d(0.09, 0.1, 0.024), d(0.15, 0.17, 0.023), d(0.165, 0.24, 0.019), d(0.155, 0.285, 0.008)],
        skin,
        6,
      );
    }
    s.horn(
      `hand${n}`,
      [
        [c[0] + k * 0.03, c[1] - 0.05, c[2] + 0.07, 0.025],
        [c[0] + k * 0.06, c[1] - 0.12, c[2] + 0.115, 0.022],
        [c[0] + k * 0.075, c[1] - 0.17, c[2] + 0.12, 0.008],
      ],
      skin,
      6,
    );
  }
  if (fine)
    s.horn(
      'head',
      [-1, -0.5, 0, 0.5, 1].map((t) => [...on(t * 0.36, 0.1 - 0.05 * t * t, 1.165 - 0.14 * t * t), r * 0.028]),
      '#2b2226',
      5,
    );
  return { joints, geometry: s.done() };
}

// --- On four legs -----------------------------------------------------------------------------------------------------
type Leg = readonly [V3, V3, V3, V3];
export interface Quad {
  /** Middle of the trunk, chest, then the neck up to the head, and the tail. */
  body: V3;
  chest: V3;
  neck: readonly V3[];
  head: V3;
  tail: readonly V3[];
  /** Left legs from top to fetlock: shoulder or hip, elbow or knee, wrist or hock, fetlock. */
  fore: Leg;
  hind: Leg;
}
const quadJoints = (o: Quad): Joint[] => {
  const l: Joint[] = [
    { name: 'body', at: o.body },
    { name: 'chest', at: o.chest, up: 'body' },
  ];
  o.neck.forEach((at, i) => {
    l.push({ name: `neck${i}`, at, up: i ? `neck${i - 1}` : 'chest' });
  });
  l.push({ name: 'head', at: o.head, up: `neck${o.neck.length - 1}` });
  o.tail.forEach((at, i) => {
    l.push({ name: `tail${i}`, at, up: i ? `tail${i - 1}` : 'body' });
  });
  for (const [k, side] of [
    ['L', (v: V3) => v],
    ['R', flip],
  ] as const) {
    o.fore.forEach((v, i) => {
      l.push({ name: `f${k}${i}`, at: side(v), up: i ? `f${k}${i - 1}` : 'chest' });
    });
    o.hind.forEach((v, i) => {
      l.push({ name: `h${k}${i}`, at: side(v), up: i ? `h${k}${i - 1}` : 'body' });
    });
  }
  return l;
};
const both = (n: string, l: Omit<Lump, 'bone'>): Lump[] => [
  { ...l, bone: n.replace('?', 'L') },
  { ...l, bone: n.replace('?', 'R'), a: flip(l.a), b: flip(l.b) },
];
/** Radii of a leg, from top to bottom. */
const leg = (n: string, l: Leg, r: readonly number[]): Lump[] =>
  [0, 1, 2].flatMap((i) => both(`${n}?${i}`, { a: l[i], b: l[i + 1], ra: r[i], rb: r[i + 1] }));

const DEER: Quad = {
  body: [0, 1.12, -0.3],
  chest: [0, 1.14, 0.38],
  neck: [
    [0, 1.3, 0.58],
    [0, 1.56, 0.78],
  ],
  head: [0, 1.8, 0.92],
  tail: [
    [0, 1.2, -0.92],
    [0, 1.08, -1.0],
  ],
  fore: [
    [0.15, 1.02, 0.5],
    [0.15, 0.76, 0.36],
    [0.135, 0.42, 0.42],
    [0.13, 0.1, 0.4],
  ],
  hind: [
    [0.15, 1.1, -0.62],
    [0.16, 0.8, -0.44],
    [0.14, 0.52, -0.76],
    [0.13, 0.1, -0.7],
  ],
};
/** The white stag: a tall red deer without a single red hair. */
export function stag(cell: number, fine: boolean): Body {
  const o = DEER,
    joints = quadJoints(o),
    lumps: Lump[] = [
      { bone: 'body', a: [0, 1.13, -0.62], b: [0, 1.1, -0.1], ra: 0.235, rb: 0.255, flat: 0.86 },
      { bone: 'chest', a: [0, 1.1, 0.0], b: [0, 1.13, 0.42], ra: 0.26, rb: 0.235, flat: 0.8 },
      { bone: 'neck0', a: [0, 1.2, 0.45], b: o.neck[1], ra: 0.2, rb: 0.135, flat: 0.72 },
      { bone: 'neck1', a: o.neck[1], b: [0, 1.79, 0.9], ra: 0.135, rb: 0.092, flat: 0.8 },
      { bone: 'head', a: [0, 1.84, 0.94], b: [0, 1.75, 1.14], ra: 0.09, rb: 0.056, flat: 0.86 },
      { bone: 'head', a: [0, 1.75, 1.14], b: [0, 1.7, 1.26], ra: 0.054, rb: 0.043 },
      { bone: 'tail0', a: [0, 1.22, -0.84], b: [0, 1.06, -0.96], ra: 0.055, rb: 0.03 },
      ...both('f?0', { a: [0.1, 1.12, 0.46], b: o.fore[1], ra: 0.135, rb: 0.075 }),
      ...both('h?0', { a: [0.1, 1.12, -0.62], b: o.hind[1], ra: 0.185, rb: 0.1 }),
      ...leg('f', o.fore, [0.09, 0.062, 0.04, 0.03]),
      ...leg('h', o.hind, [0.11, 0.075, 0.045, 0.031]),
      ...both('f?3', { a: [0.13, 0.1, 0.4], b: [0.13, 0.03, 0.44], ra: 0.034, rb: 0.04 }),
      ...both('h?3', { a: [0.13, 0.1, -0.7], b: [0.13, 0.03, -0.66], ra: 0.034, rb: 0.04 }),
    ],
    [W, S, U] = [C('#fbf8f0'), C('#e2ddd2'), C('#c4bfb6')],
    out = new T.Color(),
    s = new Skin(joints).wrap(
      lumps,
      cell,
      0.06,
      (x, y, z, _nx, ny, _nz, b) => {
        out.copy(S).lerp(W, soft(-0.5, 0.6, ny) * 0.8 + patch(x, y, z) * 0.2);
        out.lerp(U, soft(-0.4, -1, ny) * 0.4 + (b.endsWith('3') || y < 0.07 ? 0.75 : 0));
        if (b === 'head' && z > 1.24) out.lerp(C('#8c7c7a'), 0.8);
        return out;
      },
      0.05,
      (_x, y, z, _nx, _ny, _nz, b) =>
        /^neck|chest/.test(b)
          ? 0.75
          : /^[fh]..?$/.test(b)
            ? 0.12
            : b === 'head'
              ? z > 1.1
                ? 0
                : 0.15
              : b === 'tail0'
                ? 0.8
                : 0.3 * soft(0.2, 0.8, y),
    );
  for (const k of [1, -1]) {
    s.ball('head', [k * 0.078, 1.845, 1.01], 0.021, '#e8b84a', 0.9);
    s.solid(
      'head',
      new T.SphereGeometry(0.075, 8, 6)
        .scale(0.3, 1.45, 0.6)
        .rotateX(-0.25)
        .rotateZ(k * -1.05)
        .translate(k * 0.155, 1.9, 0.86),
      '#efe9df',
    );
    // Beam curving out, back and in again, then tines: twelve points in all.
    const beam: [number, number, number, number][] = [
        [k * 0.05, 1.91, 0.93, 0.03],
        [k * 0.14, 2.05, 0.85, 0.026],
        [k * 0.29, 2.24, 0.76, 0.023],
        [k * 0.4, 2.47, 0.74, 0.02],
        [k * 0.43, 2.68, 0.79, 0.016],
        [k * 0.38, 2.86, 0.88, 0.006],
      ],
      bone = '#efe2c4',
      seg = fine ? 7 : 5,
      tine = (l: [number, number, number, number][]) =>
        s.horn(
          'head',
          l.map(([x, y, z, r]) => [k * x, y, z, r]),
          bone,
          seg,
        );
    s.horn('head', beam, bone, seg);
    tine([
      [0.07, 1.94, 0.92, 0.02],
      [0.11, 1.97, 1.07, 0.016],
      [0.13, 2.06, 1.18, 0.004],
    ]);
    tine([
      [0.15, 2.07, 0.85, 0.018],
      [0.2, 2.13, 0.99, 0.014],
      [0.21, 2.24, 1.08, 0.004],
    ]);
    tine([
      [0.32, 2.29, 0.755, 0.018],
      [0.4, 2.36, 0.9, 0.013],
      [0.42, 2.49, 0.98, 0.004],
    ]);
    tine([
      [0.41, 2.52, 0.745, 0.017],
      [0.53, 2.63, 0.75, 0.012],
      [0.59, 2.78, 0.81, 0.004],
    ]);
    tine([
      [0.43, 2.66, 0.785, 0.014],
      [0.49, 2.8, 0.7, 0.01],
      [0.5, 2.93, 0.67, 0.004],
    ]);
  }
  return { joints, geometry: s.done() };
}

const BEAST: Quad = {
  body: [0, 0.98, -0.3],
  chest: [0, 1.08, 0.32],
  neck: [
    [0, 1.14, 0.52],
    [0, 1.24, 0.78],
  ],
  head: [0, 1.3, 0.98],
  tail: [
    [0, 0.98, -0.78],
    [0, 0.78, -1.02],
    [0, 0.56, -1.18],
    [0, 0.44, -1.38],
  ],
  fore: [
    [0.17, 1.0, 0.42],
    [0.18, 0.68, 0.3],
    [0.17, 0.34, 0.34],
    [0.17, 0.09, 0.32],
  ],
  hind: [
    [0.15, 0.94, -0.56],
    [0.17, 0.64, -0.36],
    [0.155, 0.38, -0.68],
    [0.15, 0.09, -0.62],
  ],
};
/** The Beast: higher at the shoulder than behind, a wide head, a black line on a reddish back. */
export function brute(cell: number, fine: boolean): Body {
  const o = BEAST,
    joints = quadJoints(o),
    lumps: Lump[] = [
      { bone: 'body', a: [0, 0.96, -0.54], b: [0, 0.97, -0.08], ra: 0.19, rb: 0.23, flat: 0.86 },
      { bone: 'chest', a: [0, 1.0, 0.05], b: [0, 1.05, 0.4], ra: 0.27, rb: 0.27, flat: 0.84 },
      { bone: 'chest', a: [0, 1.22, 0.02], b: [0, 1.28, 0.4], ra: 0.12, rb: 0.16, flat: 0.7 },
      { bone: 'neck0', a: [0, 1.12, 0.42], b: o.neck[1], ra: 0.235, rb: 0.185, flat: 0.86 },
      { bone: 'neck1', a: o.neck[1], b: [0, 1.31, 0.94], ra: 0.185, rb: 0.15 },
      { bone: 'head', a: [0, 1.33, 0.98], b: [0, 1.3, 1.12], ra: 0.15, rb: 0.115, flat: 1.12 },
      { bone: 'head', a: [0, 1.28, 1.12], b: [0, 1.23, 1.35], ra: 0.09, rb: 0.062, flat: 0.95 },
      { bone: 'head', a: [0, 1.2, 1.08], b: [0, 1.165, 1.3], ra: 0.055, rb: 0.038 },
      ...both('f?0', { a: [0.13, 1.08, 0.38], b: o.fore[1], ra: 0.15, rb: 0.085 }),
      ...both('h?0', { a: [0.1, 0.95, -0.54], b: o.hind[1], ra: 0.165, rb: 0.095 }),
      ...leg('f', o.fore, [0.11, 0.075, 0.056, 0.05]),
      ...leg('h', o.hind, [0.11, 0.075, 0.05, 0.047]),
      ...both('f?3', { a: [0.17, 0.06, 0.32], b: [0.17, 0.048, 0.43], ra: 0.055, rb: 0.05, flat: 1.2 }),
      ...both('h?3', { a: [0.15, 0.06, -0.62], b: [0.15, 0.048, -0.52], ra: 0.052, rb: 0.048, flat: 1.2 }),
      { bone: 'tail0', a: [0, 0.98, -0.7], b: o.tail[1], ra: 0.065, rb: 0.05 },
      { bone: 'tail1', a: o.tail[1], b: o.tail[2], ra: 0.05, rb: 0.055 },
      { bone: 'tail2', a: o.tail[2], b: o.tail[3], ra: 0.055, rb: 0.06 },
      { bone: 'tail3', a: o.tail[3], b: [0, 0.42, -1.56], ra: 0.06, rb: 0.025 },
    ],
    [R, D, B, K] = [C('#8a4f2d'), C('#5b3220'), C('#1c1512'), C('#b98a62')],
    out = new T.Color(),
    s = new Skin(joints).wrap(
      lumps,
      cell,
      0.065,
      (x, y, z, nx, ny, _nz, b) => {
        out.copy(R).lerp(D, 0.25 + patch(x, y, z) * 0.45);
        // Belly and throat paler, back striped, socks and muzzle black.
        out.lerp(K, soft(-0.2, -0.95, ny) * 0.55);
        if (!/^[fh]/.test(b)) {
          out.lerp(B, soft(0.075, 0.03, Math.abs(x)) * soft(0.3, 0.8, ny));
          const band = Math.sin(z * 21 + Math.abs(x) * 5);
          if (b === 'body' || b === 'chest')
            out.lerp(B, soft(0.45, 0.8, band) * soft(0.2, 0.75, Math.abs(nx) + ny) * soft(-0.9, -0.1, ny) * 0.65);
        }
        if (/^[fh]/.test(b)) out.lerp(B, soft(0.5, 0.2, y) * 0.75);
        if (b === 'tail3' || b === 'tail2') out.lerp(B, 0.6);
        if (b === 'head') out.lerp(B, soft(1.2, 1.36, z) * 0.85);
        return out;
      },
      0.05,
      (_x, _y, z, _nx, ny, _nz, b) =>
        /^tail/.test(b)
          ? 1
          : /^[fh]/.test(b)
            ? 0.25
            : b === 'head'
              ? z > 1.12
                ? 0
                : 0.4
              : 0.45 + 0.55 * soft(0.2, 0.9, ny),
    );
  s.ball('head', [0, 1.262, 1.41], 0.028, '#0d0b0b', 0, [1.3, 0.9, 0.9]);
  for (const k of [1, -1]) {
    s.ball('head', [k * 0.088, 1.362, 1.135], 0.021, '#f0a52a', 1.6);
    s.horn(
      'head',
      [
        [k * 0.12, 1.42, 0.98, 0.05],
        [k * 0.145, 1.5, 0.965, 0.035],
        [k * 0.155, 1.57, 0.96, 0.008],
      ],
      '#3a2318',
      6,
    );
    if (!fine) continue;
    s.horn(
      'head',
      [
        [k * 0.042, 1.21, 1.325, 0.011],
        [k * 0.044, 1.165, 1.335, 0.003],
      ],
      '#e9e2cf',
      5,
    );
    for (const [p, z] of [
      ['f', 0.47],
      ['h', -0.475],
    ] as const)
      for (const d of [-0.035, 0, 0.035])
        s.horn(
          `${p}${k > 0 ? 'L' : 'R'}3`,
          [
            [k * (p === 'f' ? 0.17 : 0.15) + d, 0.045, z, 0.011],
            [k * (p === 'f' ? 0.17 : 0.15) + d, 0.02, z + 0.045, 0.003],
          ],
          '#191514',
          4,
        );
  }
  return { joints, geometry: s.done() };
}

const HORSE: Quad = {
  body: [0, 1.32, -0.4],
  chest: [0, 1.34, 0.4],
  neck: [
    [0, 1.5, 0.66],
    [0, 1.86, 0.95],
  ],
  head: [0, 2.12, 1.14],
  tail: [
    [0, 1.45, -0.98],
    [0, 1.2, -1.12],
    [0, 0.9, -1.18],
    [0, 0.62, -1.18],
  ],
  fore: [
    [0.19, 1.18, 0.6],
    [0.19, 0.9, 0.44],
    [0.175, 0.5, 0.5],
    [0.17, 0.13, 0.47],
  ],
  hind: [
    [0.19, 1.28, -0.74],
    [0.21, 0.94, -0.52],
    [0.18, 0.6, -0.9],
    [0.17, 0.13, -0.82],
  ],
};
/** A black horse, its rider and his cloak: one body, for they never part. The collar is empty. */
export function rider(cell: number, fine: boolean): Body {
  const o = HORSE,
    joints = quadJoints(o),
    seat: V3 = [0, 1.66, -0.06],
    J = (name: string, at: V3, up: string) => joints.push({ name, at, up });
  J('seat', seat, 'body');
  J('trunk', [0, 1.95, -0.08], 'seat');
  J('collar', [0, 2.34, -0.06], 'trunk');
  for (const k of [1, -1]) {
    const n = k > 0 ? 'L' : 'R';
    J(`rarm${n}`, [k * 0.25, 2.24, -0.08], 'trunk');
    J(`rfore${n}`, [k * 0.42, 1.99, -0.04], `rarm${n}`);
    J(`rhand${n}`, [k * 0.44, 1.78, 0.14], `rfore${n}`);
  }
  for (let i = 0; i < 5; i++) J(`cape${i}`, [0, 2.26 - i * 0.24, -0.26 - i * 0.16], i ? `cape${i - 1}` : 'trunk');
  const lumps: Lump[] = [
      { bone: 'body', a: [0, 1.34, -0.74], b: [0, 1.29, -0.1], ra: 0.3, rb: 0.31, flat: 0.92 },
      { bone: 'chest', a: [0, 1.29, -0.02], b: [0, 1.34, 0.48], ra: 0.31, rb: 0.275, flat: 0.84 },
      { bone: 'neck0', a: [0, 1.42, 0.52], b: o.neck[1], ra: 0.25, rb: 0.165, flat: 0.62 },
      { bone: 'neck1', a: o.neck[1], b: [0, 2.13, 1.1], ra: 0.165, rb: 0.12, flat: 0.66 },
      { bone: 'head', a: [0, 2.12, 1.15], b: [0, 1.98, 1.36], ra: 0.125, rb: 0.085, flat: 0.78 },
      { bone: 'head', a: [0, 1.98, 1.36], b: [0, 1.83, 1.53], ra: 0.082, rb: 0.07, flat: 0.86 },
      ...both('f?0', { a: [0.13, 1.32, 0.52], b: o.fore[1], ra: 0.175, rb: 0.1 }),
      ...both('h?0', { a: [0.13, 1.34, -0.72], b: o.hind[1], ra: 0.235, rb: 0.13 }),
      ...leg('f', o.fore, [0.12, 0.085, 0.056, 0.042]),
      ...leg('h', o.hind, [0.14, 0.1, 0.062, 0.044]),
      ...both('f?3', { a: [0.17, 0.12, 0.47], b: [0.17, 0.045, 0.52], ra: 0.05, rb: 0.068 }),
      ...both('h?3', { a: [0.17, 0.12, -0.82], b: [0.17, 0.045, -0.77], ra: 0.05, rb: 0.068 }),
      { bone: 'tail0', a: [0, 1.46, -0.94], b: o.tail[1], ra: 0.055, rb: 0.075 },
      { bone: 'tail1', a: o.tail[1], b: o.tail[2], ra: 0.075, rb: 0.085 },
      { bone: 'tail2', a: o.tail[2], b: o.tail[3], ra: 0.085, rb: 0.07 },
      { bone: 'tail3', a: o.tail[3], b: [0, 0.38, -1.16], ra: 0.07, rb: 0.02 },
    ],
    [K, G, H] = [C('#17151a'), C('#37343e'), C('#0c0b0e')],
    out = new T.Color(),
    s = new Skin(joints).wrap(
      lumps,
      cell,
      0.075,
      (x, y, z, _nx, ny, _nz, b) => {
        out.copy(K).lerp(G, soft(0.1, 1, ny) * 0.75 + patch(x, y, z) * 0.12);
        if (/tail/.test(b) || y < 0.09) out.copy(H);
        return out;
      },
      0.06,
    );
  // The mane falls on one side, lock after lock.
  for (let i = 0; i < (fine ? 15 : 7); i++) {
    const t = i / (fine ? 14 : 6),
      a =
        t < 0.55
          ? lerp([0, 1.74, 0.5], [0, 2.02, 0.84], t / 0.55)
          : lerp([0, 2.02, 0.84], [0, 2.25, 1.08], (t - 0.55) / 0.45),
      n = t < 0.5 ? 'neck0' : 'neck1',
      j = h3(i, 1, 2) * 0.05;
    s.horn(
      n,
      [
        [0.0, a[1] - 0.02, a[2], 0.03],
        [0.07, a[1] + 0.03, a[2] - 0.03, 0.036],
        [0.15, a[1] - 0.09 - j, a[2] - 0.06, 0.032],
        [0.17, a[1] - 0.24 - j, a[2] - 0.08, 0.006],
      ],
      i % 2 ? '#0d0c10' : '#15131a',
      5,
    );
  }
  s.horn(
    'head',
    [
      [0, 2.24, 1.2, 0.03],
      [0.02, 2.16, 1.32, 0.03],
      [0.02, 2.04, 1.4, 0.006],
    ],
    '#0d0c10',
    5,
  );
  for (const k of [1, -1]) {
    s.horn(
      'head',
      [
        [k * 0.055, 2.22, 1.12, 0.034],
        [k * 0.065, 2.31, 1.13, 0.026],
        [k * 0.06, 2.37, 1.15, 0.005],
      ],
      '#19171c',
      6,
    );
    s.ball('head', [k * 0.083, 2.1, 1.24], 0.024, '#ff5a2a', 1.3);
    s.ball('head', [k * 0.045, 1.83, 1.59], 0.016, '#050505');
    // Reins, saddle cloth and a boot in its stirrup.
    s.horn(
      'neck1',
      [
        [k * 0.07, 1.86, 1.42, 0.008],
        [k * 0.15, 1.86, 0.95, 0.008],
      ],
      '#3d2a1c',
      4,
    );
    s.horn(
      'chest',
      [
        [k * 0.15, 1.87, 0.9, 0.008],
        [k * 0.12, 1.82, 0.42, 0.008],
        [k * 0.05, 1.8, 0.26, 0.008],
      ],
      '#3d2a1c',
      4,
    );
  }
  s.solid('body', new T.SphereGeometry(0.34, 14, 8).scale(0.93, 0.62, 1.05).translate(0, 1.45, -0.1), '#4a1518');
  s.solid('body', new T.SphereGeometry(0.2, 12, 8).scale(0.95, 0.42, 1.3).translate(0, 1.64, -0.08), '#2c1a10');
  // The rider.
  const coat = '#1e2029',
    rl: Lump[] = [
      { bone: 'seat', a: [0, 1.72, -0.08], b: [0, 1.84, -0.08], ra: 0.17, rb: 0.16, flat: 1.15 },
      { bone: 'trunk', a: [0, 1.9, -0.08], b: [0, 2.16, -0.07], ra: 0.165, rb: 0.185, flat: 1.2 },
      { bone: 'trunk', a: [-0.2, 2.24, -0.08], b: [0.2, 2.24, -0.08], ra: 0.085, rb: 0.085 },
      ...both('rarm?', { a: [0.25, 2.23, -0.08], b: [0.42, 1.99, -0.04], ra: 0.08, rb: 0.066 }),
      ...both('rfore?', { a: [0.42, 1.99, -0.04], b: [0.44, 1.8, 0.12], ra: 0.066, rb: 0.06 }),
      ...both('seat', { a: [0.11, 1.74, -0.04], b: [0.33, 1.52, 0.24], ra: 0.115, rb: 0.085 }),
      ...both('seat', { a: [0.33, 1.52, 0.24], b: [0.37, 1.12, 0.12], ra: 0.082, rb: 0.062 }),
      ...both('seat', { a: [0.37, 1.07, 0.1], b: [0.38, 1.03, 0.28], ra: 0.058, rb: 0.045 }),
    ],
    base = C(coat);
  s.wrap(
    rl,
    Math.min(cell, 0.042),
    0.05,
    (_x, y, _z, _nx, ny) =>
      out
        .copy(base)
        .lerp(C('#3a3d4b'), soft(0, 1, ny) * 0.6)
        .lerp(C('#120c09'), soft(1.42, 1.3, y) * 0.95),
    0.05,
  );
  for (const k of [1, -1]) {
    const n = k > 0 ? 'L' : 'R';
    s.ball(`rhand${n}`, [k * 0.44, 1.755, 0.17], 0.055, '#6b5646', 0, [0.8, 1, 1.15]);
    s.horn(
      `rfore${n}`,
      [
        [k * 0.44, 1.85, 0.08, 0.066],
        [k * 0.44, 1.795, 0.13, 0.078],
      ],
      '#c9c2b2',
      8,
    );
  }
  // A high collar around nothing: a ring of cloth, dark inside, with a white scarf.
  s.solid(
    'collar',
    new T.LatheGeometry(
      [
        [0.085, 0.02],
        [0.13, -0.1],
        [0.15, 0.03],
        [0.165, 0.12],
        [0.152, 0.125],
        [0.12, 0.03],
        [0.085, 0.02],
      ].map((p) => new T.Vector2(p[0], p[1])),
      14,
    )
      .scale(1, 1, 0.92)
      .translate(0, 2.38, -0.06),
    '#5a1620',
  );
  s.solid('collar', new T.CylinderGeometry(0.115, 0.1, 0.03, 12).translate(0, 2.385, -0.06), '#030304');
  s.horn(
    'collar',
    [
      [0.05, 2.36, 0.08, 0.04],
      [0.03, 2.28, 0.13, 0.035],
      [0.0, 2.17, 0.135, 0.012],
    ],
    '#d8d2c4',
    6,
  );
  // The cloak, from the shoulders to well behind the saddle.
  const rows: [number, number, number, string, string?, number?][][] = [];
  for (let r = 0; r <= 8; r++) {
    const t = r / 2,
      i = Math.min(4, Math.floor(t)),
      row: [number, number, number, string, string?, number?][] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 4 - 1,
        w = 0.27 + r * 0.045,
        fold = Math.sin(k * 2.2) * 0.012 * r;
      row.push([
        u * w,
        2.32 - r * 0.12 - Math.abs(u) * 0.03,
        -0.2 - r * 0.08 + (r < 2 ? Math.abs(u) ** 2 * 0.17 : Math.abs(u) ** 2 * 0.1) + fold,
        `cape${i}`,
        `cape${Math.min(4, i + 1)}`,
        t - i,
      ]);
    }
    rows.push(row);
  }
  s.sheet(
    rows,
    (u, v) => new T.Color('#5a1018').lerp(new T.Color('#1a0508'), 0.25 + 0.5 * Math.abs(Math.sin(u * 9)) * v),
    0.02,
  );
  // His hat, in the left hand; his lantern, in the right one.
  s.solid('rhandL', new T.CylinderGeometry(0.09, 0.105, 0.12, 12).translate(0.46, 1.73, 0.26), '#121116');
  s.solid('rhandL', new T.SphereGeometry(0.2, 14, 8).scale(1, 0.11, 1).translate(0.46, 1.68, 0.26), '#17151b');
  s.horn(
    'rhandR',
    [
      [-0.44, 1.75, 0.18, 0.006],
      [-0.44, 1.62, 0.2, 0.006],
    ],
    '#6d5a36',
    4,
  );
  s.solid('rhandR', new T.CylinderGeometry(0.045, 0.045, 0.12, 8).translate(-0.44, 1.52, 0.2), '#ffd27a', 5);
  s.solid('rhandR', new T.ConeGeometry(0.07, 0.06, 8).translate(-0.44, 1.61, 0.2), '#3a2e1c');
  s.solid('rhandR', new T.CylinderGeometry(0.062, 0.062, 0.02, 8).translate(-0.44, 1.45, 0.2), '#3a2e1c');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.785;
    s.horn(
      'rhandR',
      [
        [-0.44 + Math.cos(a) * 0.054, 1.45, 0.2 + Math.sin(a) * 0.054, 0.006],
        [-0.44 + Math.cos(a) * 0.054, 1.58, 0.2 + Math.sin(a) * 0.054, 0.006],
      ],
      '#3a2e1c',
      4,
    );
  }
  return { joints, geometry: s.done() };
}

// --- Long ones --------------------------------------------------------------------------------------------------------
/** The beast of the lake lies straight along z, tail first; haunts.ts bends it along its way. */
export const EEL = { back: 11, neck: 7, step: 0.95, rise: 0.62 };
export function serpent(cell: number, fine: boolean): Body {
  const joints: Joint[] = [],
    lumps: Lump[] = [],
    z = (i: number) => i * EEL.step,
    // Thin at the tail, full in the middle, and slim again where the neck begins.
    girth = (t: number) => 0.09 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.98)) ** 1.35;
  for (let i = 0; i < EEL.back; i++) joints.push({ name: `b${i}`, at: [0, 0, z(i)], ...(i && { up: `b${i - 1}` }) });
  const from = z(EEL.back - 1);
  for (let i = 0; i < EEL.neck; i++)
    joints.push({ name: `n${i}`, at: [0, 0, from + (i + 1) * EEL.rise], up: i ? `n${i - 1}` : `b${EEL.back - 1}` });
  const tip = from + EEL.neck * EEL.rise;
  joints.push({ name: 'head', at: [0, 0, tip + 0.3], up: `n${EEL.neck - 1}` });
  for (let i = 0; i < EEL.back - 1; i++)
    lumps.push({
      bone: `b${i}`,
      a: [0, 0, z(i)],
      b: [0, 0, z(i + 1)],
      ra: girth(i / 10),
      rb: girth((i + 1) / 10),
      flat: 0.92,
    });
  const thin = (i: number) => 0.24 - 0.02 * i + (i === 0 ? 0.03 : 0);
  lumps.push({
    bone: `b${EEL.back - 1}`,
    a: [0, 0, from],
    b: [0, 0, from + EEL.rise],
    ra: Math.max(girth(1), 0.3),
    rb: thin(0),
  });
  for (let i = 0; i < EEL.neck; i++)
    lumps.push({
      bone: `n${i}`,
      a: [0, 0, from + (i + 1) * EEL.rise],
      b: [0, 0, from + (i + 2) * EEL.rise - (i === EEL.neck - 1 ? 0.3 : 0)],
      ra: thin(i),
      rb: thin(i + 1),
    });
  lumps.push(
    { bone: 'head', a: [0, 0.03, tip + 0.36], b: [0, 0, tip + 0.62], ra: 0.17, rb: 0.115, flat: 1.05 },
    { bone: 'head', a: [0, -0.01, tip + 0.62], b: [0, -0.03, tip + 0.86], ra: 0.115, rb: 0.088, flat: 1.12 },
  );
  // Flippers, under the water most of the time.
  for (const [i, l] of [
    [3, 0.8],
    [7, 1.1],
  ] as const)
    lumps.push(
      ...[1, -1].map(
        (k): Lump => ({
          bone: `b${i}`,
          a: [k * 0.35, -0.25, z(i)],
          b: [k * (0.5 + l), -0.55, z(i) - 0.45],
          ra: 0.17,
          rb: 0.07,
        }),
      ),
    );
  const [D, M, P] = [C('#1f3a34'), C('#3f6a58'), C('#a9b48c')],
    out = new T.Color(),
    s = new Skin(joints).wrap(
      lumps,
      cell,
      0.12,
      (x, y, zz, _nx, ny) => {
        out
          .copy(M)
          .lerp(D, soft(-0.1, 0.9, ny) * 0.75)
          .lerp(P, soft(-0.15, -0.8, ny) * 0.85);
        const spot = Math.sin(zz * 5.3 + Math.sin(x * 9) * 1.4) * Math.sin(x * 7.1 + zz * 2.3 + 1);
        return out.lerp(D, soft(0.35, 0.75, spot) * 0.5 * soft(-0.4, 0.2, ny + y * 0.1));
      },
      0.22,
    );
  // A low crest along the back, and two soft horns.
  for (let i = 1; i < EEL.back * 2 + 6; i++) {
    const zz = i * 0.48 + 0.1;
    if (zz > from + 1.2) break;
    const r = girth(zz / from),
      j = Math.min(EEL.back - 1, Math.floor(zz / EEL.step));
    s.horn(
      `b${j}`,
      [
        [0, r * 0.86, zz + 0.09, 0.055],
        [0, r + 0.06, zz - 0.02, 0.045],
        [0, r + 0.15, zz - 0.13, 0.008],
      ],
      '#2b5a49',
      fine ? 6 : 4,
    );
  }
  for (const k of [1, -1]) {
    s.ball('head', [k * 0.128, 0.105, tip + 0.5], 0.04, '#f3d36b', 0.7);
    s.ball('head', [k * 0.15, 0.112, tip + 0.518], 0.02, '#0a0f0c');
    s.ball('head', [k * 0.045, 0.045, tip + 0.925], 0.016, '#0c1512');
    s.horn(
      'head',
      [
        [k * 0.08, 0.15, tip + 0.36, 0.035],
        [k * 0.12, 0.27, tip + 0.3, 0.024],
        [k * 0.13, 0.34, tip + 0.27, 0.03],
      ],
      '#4c7a66',
      6,
    );
  }
  if (fine)
    s.horn(
      'head',
      [-1, -0.5, 0, 0.5, 1].map((t) => [t * 0.1, -0.055 + Math.abs(t) * 0.02, tip + 0.95 - t * t * 0.2, 0.01]),
      '#132521',
      4,
    );
  return { joints, geometry: s.done() };
}
/** One arm of the kraken, straight up; it curls as it moves. */
export const ARM = { n: 13, step: 0.72 };
export function tentacle(cell: number, fine: boolean): Body {
  const joints: Joint[] = [],
    lumps: Lump[] = [],
    r = (t: number) => 0.46 * (1 - t) ** 1.15 + 0.045;
  for (let i = 0; i < ARM.n; i++)
    joints.push({ name: `a${i}`, at: [0, i * ARM.step, 0], ...(i && { up: `a${i - 1}` }) });
  for (let i = 0; i < ARM.n; i++)
    lumps.push({
      bone: `a${i}`,
      a: [0, i * ARM.step, 0],
      b: [0, (i + 1) * ARM.step, 0],
      ra: r(i / ARM.n),
      rb: r((i + 1) / ARM.n),
    });
  const [D, M, P] = [C('#4a1f2c'), C('#8a3b45'), C('#e0b2a0')],
    out = new T.Color(),
    s = new Skin(joints).wrap(
      lumps,
      cell,
      0.06,
      (x, y, z, _nx, _ny, nz) =>
        out
          .copy(M)
          .lerp(D, soft(0.2, -0.9, nz) * 0.7 + patch(x * 3, y * 2, z * 3) * 0.25)
          .lerp(P, soft(0.35, 0.9, nz) * 0.75),
      0.25,
    );
  // Two rows of suckers on the inner side.
  for (let i = 0; i < (fine ? 34 : 16); i++) {
    const t = (i + 0.5) / (fine ? 34 : 16),
      y = t * ARM.n * ARM.step * 0.93,
      q = r(t),
      k = i % 2 ? 1 : -1,
      g = new T.TorusGeometry(q * 0.27, q * 0.1, 5, fine ? 9 : 6).rotateY(k * 0.42).translate(k * q * 0.4, y, q * 0.9);
    s.solid(`a${Math.min(ARM.n - 1, Math.floor(y / ARM.step))}`, g, '#f1d3c1');
  }
  return { joints, geometry: s.done() };
}

// --- The dragon -------------------------------------------------------------------------------------------------------
export const DRAGON = { neck: 5, tail: 8, span: 10.4 };
export function dragon(cell: number, fine: boolean): Body {
  const joints: Joint[] = [
      { name: 'body', at: [0, 0, 0] },
      { name: 'chest', at: [0, 0.05, 1.3], up: 'body' },
    ],
    neck = (i: number): V3 => [0, 0.2 + i * 0.16, 2.0 + i * 0.62],
    tail = (i: number): V3 => [0, -0.02 * i, -1.5 - i * 0.82];
  for (let i = 0; i < DRAGON.neck; i++)
    joints.push({ name: `neck${i}`, at: neck(i), up: i ? `neck${i - 1}` : 'chest' });
  const H = neck(DRAGON.neck);
  joints.push(
    { name: 'head', at: H, up: `neck${DRAGON.neck - 1}` },
    { name: 'jaw', at: [0, H[1] - 0.1, H[2] + 0.12], up: 'head' },
  );
  for (let i = 0; i < DRAGON.tail; i++) joints.push({ name: `tail${i}`, at: tail(i), up: i ? `tail${i - 1}` : 'body' });
  const W: Record<string, V3> = { w0: [0.55, 0.42, 1.25], w1: [2.7, 0.75, 0.75], w2: [5.1, 0.85, 1.75] };
  for (const k of ['L', 'R']) {
    const f = (v: V3) => (k === 'L' ? v : flip(v));
    joints.push(
      { name: `w0${k}`, at: f(W.w0), up: 'chest' },
      { name: `w1${k}`, at: f(W.w1), up: `w0${k}` },
      { name: `w2${k}`, at: f(W.w2), up: `w1${k}` },
      { name: `wt${k}`, at: f([7.9, 0.75, 1.0]), up: `w2${k}` },
    );
  }
  const thick = (t: number) => 0.36 * (1 - t) ** 1.2 + 0.035,
    lumps: Lump[] = [
      { bone: 'body', a: [0, -0.02, -1.0], b: [0, 0, 0.5], ra: 0.46, rb: 0.66, flat: 0.92 },
      { bone: 'chest', a: [0, 0.0, 0.6], b: [0, 0.12, 1.5], ra: 0.68, rb: 0.52, flat: 0.95 },
      { bone: 'neck0', a: [0, 0.1, 1.6], b: neck(1), ra: 0.46, rb: 0.3 },
      {
        bone: 'head',
        a: [H[0], H[1] + 0.04, H[2] - 0.05],
        b: [0, H[1] + 0.02, H[2] + 0.4],
        ra: 0.25,
        rb: 0.19,
        flat: 1.05,
      },
      {
        bone: 'head',
        a: [0, H[1] + 0.02, H[2] + 0.4],
        b: [0, H[1] - 0.02, H[2] + 0.98],
        ra: 0.17,
        rb: 0.11,
        flat: 1.1,
      },
      { bone: 'jaw', a: [0, H[1] - 0.17, H[2] + 0.12], b: [0, H[1] - 0.2, H[2] + 0.86], ra: 0.1, rb: 0.06, flat: 1.2 },
      { bone: 'body', a: [0, -0.02, -0.9], b: tail(0), ra: 0.46, rb: 0.37 },
    ];
  for (let i = 1; i < DRAGON.neck; i++)
    lumps.push({ bone: `neck${i}`, a: neck(i), b: neck(i + 1), ra: 0.31 - i * 0.022, rb: 0.29 - i * 0.022 });
  for (let i = 0; i < DRAGON.tail; i++)
    lumps.push({
      bone: `tail${i}`,
      a: tail(i),
      b: tail(i + 1),
      ra: thick(i / DRAGON.tail),
      rb: thick((i + 1) / DRAGON.tail),
    });
  lumps.push(
    ...both('w0?', { a: W.w0, b: W.w1, ra: 0.25, rb: 0.13 }),
    ...both('w1?', { a: W.w1, b: W.w2, ra: 0.13, rb: 0.085 }),
    // Legs folded against the belly, claws behind.
    ...both('body', { a: [0.42, -0.3, -0.55], b: [0.62, -0.62, -1.15], ra: 0.27, rb: 0.15 }),
    ...both('body', { a: [0.62, -0.62, -1.15], b: [0.58, -0.6, -1.85], ra: 0.14, rb: 0.085 }),
    ...both('chest', { a: [0.42, -0.32, 1.1], b: [0.56, -0.62, 0.72], ra: 0.2, rb: 0.11 }),
    ...both('chest', { a: [0.56, -0.62, 0.72], b: [0.5, -0.66, 0.2], ra: 0.1, rb: 0.07 }),
  );
  const [R, D, G] = [C('#7d2a20'), C('#331216'), C('#d39a55')],
    out = new T.Color(),
    s = new Skin(joints).wrap(
      lumps,
      cell,
      0.14,
      (x, y, z, _nx, ny) => {
        // Plates under the belly, scales on the back.
        const plate = 0.5 + 0.5 * Math.sin(z * 13),
          scale = h3(Math.round(x * 7), Math.round(y * 7), Math.round(z * 7));
        return out
          .copy(R)
          .lerp(D, soft(0.15, 0.95, ny) * 0.6 + scale * 0.22)
          .lerp(G, soft(-0.35, -0.85, ny) * (0.72 + plate * 0.28));
      },
      0.2,
    );
  // Spines from the neck to the tail, and an arrow at its end.
  for (let i = 0; i < (fine ? 30 : 16); i++) {
    const t = i / (fine ? 29 : 15),
      z = 4.6 - t * 12.2,
      tailward = z < -1.5,
      j = tailward ? Math.min(DRAGON.tail - 1, Math.floor((-1.5 - z) / 0.82)) : -1,
      n = z > 2 ? Math.min(DRAGON.neck - 1, Math.floor((z - 2) / 0.62)) : -1,
      bone = j >= 0 ? `tail${j}` : n >= 0 ? `neck${n}` : z > 0.8 ? 'chest' : 'body',
      y =
        j >= 0
          ? -0.02 * j + thick(Math.min(1, (-1.5 - z) / 6.56))
          : n >= 0
            ? 0.2 + ((z - 2) / 0.62) * 0.16 + 0.24
            : 0.52,
      q = 0.12 + 0.22 * Math.sin(Math.PI * Math.min(1, t + 0.12));
    s.horn(
      bone,
      [
        [0, y - 0.07, z + 0.05, 0.075 * (q + 0.55)],
        [0, y + q * 0.5, z - 0.06, 0.05 * (q + 0.5)],
        [0, y + q, z - 0.2, 0.006],
      ],
      '#e0c08c',
      fine ? 5 : 4,
    );
  }
  const e = tail(DRAGON.tail);
  s.sheet(
    [
      [
        [-0.34, e[1], e[2] - 0.02, 'tail7'],
        [-0.13, e[1], e[2] + 0.12, 'tail7'],
        [0.13, e[1], e[2] + 0.12, 'tail7'],
        [0.34, e[1], e[2] - 0.02, 'tail7'],
      ],
      [
        [-0.03, e[1], e[2] - 0.62, 'tail7'],
        [-0.01, e[1], e[2] - 0.64, 'tail7'],
        [0.01, e[1], e[2] - 0.64, 'tail7'],
        [0.03, e[1], e[2] - 0.62, 'tail7'],
      ],
    ],
    () => C('#8f3524'),
    0.05,
  );
  for (const k of [1, -1]) {
    s.horn(
      'head',
      [
        [k * 0.13, H[1] + 0.2, H[2] + 0.02, 0.07],
        [k * 0.2, H[1] + 0.38, H[2] - 0.24, 0.052],
        [k * 0.23, H[1] + 0.5, H[2] - 0.56, 0.03],
        [k * 0.21, H[1] + 0.63, H[2] - 0.8, 0.005],
      ],
      '#e7cf9f',
      7,
    );
    s.horn(
      'head',
      [
        [k * 0.22, H[1] - 0.02, H[2] - 0.05, 0.045],
        [k * 0.34, H[1] - 0.02, H[2] - 0.26, 0.028],
        [k * 0.38, H[1] + 0.02, H[2] - 0.42, 0.004],
      ],
      '#d9b984',
      5,
    );
    s.ball('head', [k * 0.185, H[1] + 0.115, H[2] + 0.36], 0.045, '#ffc93a', 1.6);
    s.ball('head', [k * 0.055, H[1] + 0.055, H[2] + 1.06], 0.026, '#1a0908');
    if (fine)
      for (let i = 0; i < 6; i++) {
        s.horn(
          'head',
          [
            [k * (0.13 - i * 0.009), H[1] - 0.08, H[2] + 0.5 + i * 0.09, 0.018],
            [k * (0.13 - i * 0.009), H[1] - 0.17, H[2] + 0.5 + i * 0.09, 0.002],
          ],
          '#f6ecd6',
          4,
        );
        if (i < 5)
          s.horn(
            'jaw',
            [
              [k * (0.095 - i * 0.008), H[1] - 0.14, H[2] + 0.5 + i * 0.08, 0.016],
              [k * (0.095 - i * 0.008), H[1] - 0.06, H[2] + 0.5 + i * 0.08, 0.002],
            ],
            '#f6ecd6',
            4,
          );
      }
    for (const t of [-0.07, 0, 0.07]) {
      s.horn(
        'body',
        [
          [k * 0.58 + t, -0.6, -1.85, 0.045],
          [k * 0.58 + t * 1.6, -0.66, -2.05, 0.03],
          [k * 0.58 + t * 1.8, -0.76, -2.16, 0.004],
        ],
        '#e7cf9f',
        5,
      );
      s.horn(
        'chest',
        [
          [k * 0.5 + t, -0.66, 0.2, 0.036],
          [k * 0.5 + t * 1.6, -0.7, 0.04, 0.024],
          [k * 0.5 + t * 1.8, -0.78, -0.04, 0.004],
        ],
        '#e7cf9f',
        5,
      );
    }
    const n = k > 0 ? 'L' : 'R',
      X = (v: V3): V3 => [v[0] * k, v[1], v[2]],
      // Three long fingers hold the sail.
      tips: V3[] = [
        [4.55, 0.35, -2.75],
        [7.35, 0.4, -2.0],
        [9.1, 0.5, -0.55],
        [DRAGON.span, 0.62, 0.9],
      ],
      w: V3 = W.w2;
    for (const t of tips) {
      const m = lerp(w, t, 0.5);
      s.horn(
        `w2${n}`,
        [
          [w[0] * k, w[1], w[2], 0.075],
          [m[0] * k, m[1] + 0.16, m[2], 0.05],
          [t[0] * k, t[1], t[2], 0.012],
        ],
        '#6d251d',
        fine ? 6 : 4,
      );
    }
    s.horn(
      `w2${n}`,
      [
        [w[0] * k, w[1], w[2], 0.06],
        [w[0] * k, w[1] + 0.12, w[2] + 0.28, 0.035],
        [w[0] * k + 0.02, w[1] + 0.1, w[2] + 0.45, 0.004],
      ],
      '#e7cf9f',
      5,
    );
    // Outer sail: rays from the wrist to the fingers, hollow between two of them. Inner sail: from the arm to the flank.
    const RAY = 6,
      side = (rows: [number, number, number, string, string?, number?][][]) =>
        k > 0 ? rows : rows.map((q) => [...q].reverse()),
      veil = (u: number, v: number) => C('#a5472c').lerp(C('#54191a'), 0.3 + 0.5 * v * u),
      outer: [number, number, number, string][][] = [],
      inner: [number, number, number, string, string?, number?][][] = [];
    for (let q = 0; q <= (tips.length - 1) * 4; q++) {
      const i = Math.min(tips.length - 2, Math.floor(q / 4)),
        f = q / 4 - i,
        t = lerp(tips[i], tips[i + 1], f),
        hollow = 1 - 0.2 * Math.sin(Math.PI * f),
        row: [number, number, number, string][] = [];
      for (let c = 0; c <= RAY; c++) {
        const u = (c / RAY) * hollow,
          p = X(lerp(w, t, u));
        row.push([
          p[0],
          p[1] + 0.32 * Math.sin(Math.PI * Math.min(1, u * 0.95)) * (0.5 + 0.35 * Math.sin(Math.PI * f)),
          p[2],
          `w2${n}`,
        ]);
      }
      outer.push(row);
    }
    s.sheet(side(outer), veil, 0.03);
    const lead = (t: number): V3 => (t < 0.45 ? lerp(W.w0, W.w1, t / 0.45) : lerp(W.w1, W.w2, (t - 0.45) / 0.55));
    for (let q = 0; q <= 10; q++) {
      const t = q / 10,
        a = lead(t),
        b = lerp([0.38, 0.02, -1.25], tips[0], t),
        row: [number, number, number, string, string?, number?][] = [],
        hollow = 1 - 0.17 * Math.sin(Math.PI * t);
      for (let c = 0; c <= RAY; c++) {
        const u = (c / RAY) * hollow,
          p = X(lerp(a, b, u)),
          y = p[1] + 0.25 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, t + 0.15));
        row.push(
          t < 0.45
            ? [p[0], y, p[2], c ? 'chest' : `w0${n}`, `w0${n}`, Math.min(1, t / 0.2)]
            : [p[0], y, p[2], `w0${n}`, `w1${n}`, Math.min(1, (t - 0.45) / 0.3)],
        );
        if (t > 0.75)
          row[row.length - 1] = [p[0], y, p[2], `w1${n}`, `w2${n}`, ((t - 0.75) / 0.25) * (0.35 + 0.65 * u)];
      }
      inner.push(row);
    }
    s.sheet(side(inner), veil, 0.03);
  }
  return { joints, geometry: s.done() };
}
/** One of the visitors: a large head, thin limbs, and no malice at all. */
export function visitor(cell: number): Body {
  const joints = bipedJoints({
      ...YETI,
      hip: 0.56,
      shoulder: 0.86,
      head: 1.12,
      hips: 0.065,
      wide: 0.13,
      limbs: [0.27, 0.25, 0.26, 0.26],
      skull: 0.17,
      stoop: 0.02,
    }).map((j) =>
      j.name === 'waist' ? { ...j, at: [0, 0.64, 0] as V3 } : j.name === 'chest' ? { ...j, at: [0, 0.74, 0] as V3 } : j,
    ),
    at = (n: string) => joints.find((j) => j.name === n)!.at,
    H = at('head'),
    lumps: Lump[] = [
      { bone: 'hip', a: [0, 0.56, 0], b: [0, 0.68, 0], ra: 0.075, rb: 0.065 },
      { bone: 'chest', a: [0, 0.72, 0], b: [0, 0.83, 0], ra: 0.075, rb: 0.085, flat: 1.25 },
      { bone: 'neck', a: [0, 0.86, 0], b: [0, 0.99, 0.005], ra: 0.038, rb: 0.034 },
      { bone: 'head', a: [0, 1.17, -0.01], b: [0, 1.05, 0.045], ra: 0.155, rb: 0.075, flat: 1.08 },
    ];
  for (const n of ['L', 'R']) {
    const [a, b, c] = [at(`arm${n}`), at(`fore${n}`), at(`hand${n}`)],
      [p, q, f] = [at(`leg${n}`), at(`shin${n}`), at(`foot${n}`)];
    lumps.push(
      { bone: `arm${n}`, a: [a[0] * 0.7, a[1], a[2]], b, ra: 0.036, rb: 0.026 },
      { bone: `fore${n}`, a: b, b: c, ra: 0.026, rb: 0.022 },
      { bone: `hand${n}`, a: c, b: [c[0] * 1.12, c[1] - 0.05, c[2]], ra: 0.03, rb: 0.018 },
      { bone: `leg${n}`, a: p, b: q, ra: 0.045, rb: 0.032 },
      { bone: `shin${n}`, a: q, b: f, ra: 0.032, rb: 0.026 },
      { bone: `foot${n}`, a: [f[0], 0.035, 0], b: [f[0], 0.028, 0.08], ra: 0.034, rb: 0.028 },
    );
  }
  const [G, S] = [C('#a9b8b4'), C('#76878a')],
    out = new T.Color(),
    s = new Skin(joints).wrap(
      lumps,
      cell,
      0.03,
      (_x, _y, _z, _nx, ny) => out.copy(S).lerp(G, soft(-0.6, 0.7, ny)),
      0.03,
    );
  for (const k of [1, -1])
    s.solid(
      'head',
      new T.SphereGeometry(0.052, 12, 8)
        .scale(0.72, 1.15, 0.5)
        .rotateZ(k * 0.5)
        .rotateY(k * 0.42)
        .translate(k * 0.073, H[1] + 0.07, 0.115),
      '#0b0d14',
    );
  return { joints, geometry: s.done() };
}
