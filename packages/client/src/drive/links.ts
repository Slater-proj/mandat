/**
 * Where the rams of each machine are pinned, and what follows from it: the same figures draw the models (tools/rigs),
 * move them on screen and are checked by a test. Metres; points are (along, up) in the plane of an arm.
 */
import type { Machine } from './specs.ts';
import type { Vehicle } from './vehicle.ts';

export type P2 = [number, number];
/** What a pin is welded to. `frame` does not move; `post` slews; `arms` carry a front bucket. */
export type Frame = 'frame' | 'post' | 'boom' | 'stick' | 'lever' | 'tool' | 'arms' | 'scoop' | 'bed';
export interface RamSpec {
  id: string;
  a: [Frame, number, number];
  b: [Frame, number, number];
  /** Places across the machine, one ram at each. */
  x: number[];
  /** Radius and length of the barrel; the rod is as long. `stages`: a telescopic ram has several rods. */
  r: number;
  tube: number;
  stages?: number;
}
export const RAMS: Partial<Record<Machine, RamSpec[]>> = {
  shovel: [
    { id: 'boom', a: ['post', 0.74, 1.25], b: ['boom', 2.45, 0.45], x: [0.33, -0.33], r: 0.085, tube: 1.5 },
    { id: 'stick', a: ['boom', 2.55, 1.16], b: ['stick', -0.74, 0.12], x: [0], r: 0.095, tube: 2.3 },
    { id: 'bucket', a: ['stick', 0.42, 0.44], b: ['lever', 0, 0], x: [0], r: 0.08, tube: 1.42 },
  ],
  loader: [
    { id: 'lift', a: ['frame', 0.195, 0.77], b: ['arms', 1.05, -0.05], x: [0.53, -0.53], r: 0.05, tube: 0.87 },
    { id: 'curl', a: ['frame', 0.3, 1.64], b: ['scoop', -0.05, 0.42], x: [0.645, -0.645], r: 0.042, tube: 1.5 },
    { id: 'boom', a: ['post', 0.21, 0.6], b: ['boom', 1.04, -0.15], x: [0], r: 0.055, tube: 0.72 },
    { id: 'stick', a: ['boom', 1.0, 0.5], b: ['stick', -0.4, 0.08], x: [0], r: 0.05, tube: 1.28 },
    { id: 'bucket', a: ['stick', 0.24, 0.27], b: ['lever', 0, 0], x: [0], r: 0.042, tube: 1.04 },
  ],
  wheeler: [
    { id: 'lift', a: ['frame', 0.57, 1.27], b: ['arms', 1.4, -0.12], x: [0.5, -0.5], r: 0.075, tube: 1.06 },
    { id: 'curl', a: ['frame', 0.86, 2.2], b: ['scoop', -0.05, 0.5], x: [0], r: 0.09, tube: 1.72 },
  ],
  dozer: [{ id: 'lift', a: ['frame', 1.25, 1.75], b: ['scoop', -0.3, 0.55], x: [0.66, -0.66], r: 0.06, tube: 1.02 }],
  grader: [{ id: 'lift', a: ['frame', 0.95, 2.1], b: ['scoop', -0.2, 0.74], x: [0.62, -0.62], r: 0.05, tube: 0.9 }],
  crane: [{ id: 'luff', a: ['post', 0.9, 1.95], b: ['boom', 4.2, -0.36], x: [0], r: 0.13, tube: 2.35 }],
  truck: [{ id: 'tip', a: ['frame', 1.3, 0.92], b: ['bed', 5.22, 0.95], x: [0], r: 0.1, tube: 1.18, stages: 4 }],
};
/**
 * Tilt linkage of a digging bucket: a lever on the stick, `back` metres before its end, a link, and the ear of the
 * bucket. Without it a ram could not turn a bucket by half a circle.
 */
export interface Tilt {
  back: number;
  lever: number;
  link: number;
  /** Ear of the tool, from its pin. */
  ear: P2;
}
const BIG: Tilt = { back: 0.42, lever: 0.6, link: 0.62, ear: [-0.08, 0.45] };
export const TILT: Partial<Record<Machine, Tilt>> = {
  shovel: BIG,
  loader: { back: 0.26, lever: 0.372, link: 0.384, ear: [-0.05, 0.28] },
};
/** Feet of a backhoe loader: pin, length, and angle above the ground when folded and when set down. */
export const FEET = {
  x: 0.5,
  y: 0.75,
  z: -1.95,
  long: 1.41,
  up: 1.1,
  down: -0.74,
  ram: [0.463, 0.33] as P2,
  at: 0.75,
  tube: 0.585,
};

/** Cab: where its floor is, its size, and where the driver sits and holds on. Metres, from the middle of the floor. */
export interface Cab {
  at: [number, number, number];
  size: [number, number, number];
  /** What it turns with. */
  on: 'frame' | 'post';
  seat: number;
  helm?: { y: number; z: number; tilt: number };
  sticks?: { x: number; y: number; z: number };
  dial: { at: [number, number, number]; turn: [number, number]; w: number };
  light: [number, number, number];
  /** No walls and no panes of its own. */
  open?: boolean;
}
const HELM = { y: 0.74, z: 0.34, tilt: 1.02 };
const STICKS = { x: 0.33, y: 0.68, z: 0.2 };
const SIDE: Cab['dial'] = { at: [-0.4, 0.9, 0.52], turn: [-0.2, Math.PI + 0.55], w: 0.24 };
const DASH: Cab['dial'] = { at: [0, 0.86, 0.6], turn: [-0.55, Math.PI], w: 0.22 };
export const CABS: Record<Machine, Cab> = {
  shovel: {
    at: [0.92, 1.2, 0.2],
    size: [0.94, 1.74, 1.72],
    on: 'post',
    seat: -0.2,
    sticks: STICKS,
    dial: { ...SIDE, at: [-0.34, 0.92, 0.56] },
    light: [0.25, 1.84, -0.62],
  },
  loader: {
    at: [0, 1.08, -0.62],
    size: [1.5, 1.78, 1.5],
    on: 'frame',
    seat: -0.12,
    helm: { ...HELM, z: 0.36 },
    sticks: { x: 0.33, y: 0.68, z: 0.2 },
    dial: DASH,
    light: [-0.45, 1.88, -0.5],
  },
  dozer: {
    at: [0, 1.42, -0.72],
    size: [1.5, 1.62, 1.45],
    on: 'frame',
    seat: -0.16,
    sticks: STICKS,
    dial: { ...SIDE, at: [0, 0.84, 0.6], turn: [-0.5, Math.PI] },
    light: [-0.45, 1.72, -0.5],
  },
  wheeler: {
    at: [0, 1.52, -0.38],
    size: [1.45, 1.72, 1.5],
    on: 'frame',
    seat: -0.16,
    helm: HELM,
    dial: { ...SIDE, at: [-0.5, 0.94, 0.5] },
    light: [0.45, 1.82, -0.5],
  },
  truck: {
    at: [0.55, 1.12, 2.72],
    size: [2.4, 1.9, 1.75],
    on: 'frame',
    seat: -0.25,
    helm: { y: 0.82, z: 0.3, tilt: 0.85 },
    dial: { ...DASH, at: [0, 0.92, 0.58] },
    light: [0, 2.2, -0.2],
    open: true,
  },
  poler: {
    at: [0.55, 1.12, 2.72],
    size: [2.4, 1.9, 1.75],
    on: 'frame',
    seat: -0.25,
    helm: { y: 0.82, z: 0.3, tilt: 0.85 },
    dial: { ...DASH, at: [0, 0.92, 0.58] },
    light: [0, 2.2, -0.2],
    open: true,
  },
  tractor: {
    at: [0, 1.2, -0.72],
    size: [1.5, 1.68, 1.5],
    on: 'frame',
    seat: -0.2,
    helm: HELM,
    dial: DASH,
    light: [0.5, 1.78, -0.45],
  },
  roller: {
    at: [0, 1.4, -0.6],
    size: [1.5, 1.64, 1.4],
    on: 'frame',
    seat: -0.16,
    helm: HELM,
    dial: DASH,
    light: [0.45, 1.74, -0.4],
  },
  grader: {
    at: [0, 1.5, -0.85],
    size: [1.5, 1.72, 1.5],
    on: 'frame',
    seat: -0.18,
    helm: HELM,
    sticks: STICKS,
    dial: DASH,
    light: [0.45, 1.82, -0.45],
  },
  crane: {
    at: [0.8, 1.72, 0.25],
    size: [0.9, 1.66, 1.7],
    on: 'post',
    seat: -0.2,
    sticks: STICKS,
    dial: { ...SIDE, at: [-0.3, 0.92, 0.56] },
    light: [0.2, 1.76, -0.6],
  },
  paver: {
    at: [0.5, 1.6, -0.95],
    size: [1.0, 1.5, 1.2],
    on: 'frame',
    seat: -0.15,
    helm: HELM,
    dial: DASH,
    light: [-1.1, 1.62, 0.3],
    open: true,
  },
  marker: {
    at: [0, 0.54, -0.36],
    size: [0.9, 1.3, 1.0],
    on: 'frame',
    seat: -0.2,
    helm: { y: 0.66, z: 0.3, tilt: 0.95 },
    dial: { ...DASH, at: [0, 0.72, 0.46], w: 0.16 },
    light: [0, 1.42, -0.62],
    open: true,
  },
};

const on = ([z, y, a]: [number, number, number], u: number, v: number): P2 => [
  z + Math.cos(a) * u - Math.sin(a) * v,
  y + Math.sin(a) * u + Math.cos(a) * v,
];
/** Tip of the lever, where the ram, the lever and the link meet: on the outer side of the stick. */
export function tip(t: Tilt, pivot: P2, ear: P2): P2 {
  const dz = ear[0] - pivot[0],
    dy = ear[1] - pivot[1],
    d = Math.hypot(dz, dy) || 1e-6,
    u = (d * d + t.lever ** 2 - t.link ** 2) / (2 * d),
    h = Math.sqrt(Math.max(0, t.lever ** 2 - u * u));
  return [pivot[0] + (dz * u - dy * h) / d, pivot[1] + (dy * u + dz * h) / d];
}
/** Place and angle of everything that moves in the plane of an arm: along, up, angle. */
export type Frames = Partial<Record<Frame, [number, number, number]>>;
export function frames(d: Pick<Vehicle, 'kind' | 'spec' | 'arm' | 'front' | 'bed' | 'boom'>): Frames {
  const f: Frames = { frame: [0, 0, 0], post: [0, 0, 0] },
    { arm, front, bed, boom } = d;
  if (front) {
    const s = front.s,
      [z, y] = front.pin();
    if (s.kind === 'bucket') {
      f.arms = [s.pz, s.py, front.lift];
      f.scoop = [z, y, front.curl];
    } else f.scoop = [z + s.C, front.lift, 0];
  }
  if (arm) {
    const j = arm.joints(),
      a = arm.boom + arm.stick,
      t = TILT[d.kind];
    f.boom = [arm.s.pz, arm.s.py, arm.boom];
    f.stick = [...j.elbow, a];
    f.tool = [...j.wrist, a + arm.bucket];
    if (t) f.lever = [...tip(t, on(f.stick, arm.s.B - t.back, 0), on(f.tool, ...t.ear)), 0];
  }
  if (boom) f.boom = [boom.s.pz, boom.s.py, boom.luff];
  // Hinged at the back, it rises in front.
  if (bed) f.bed = [bed.s.z - bed.s.l, bed.s.y - 0.1, bed.tip];
  return f;
}
/** Both ends of a ram. */
export const ends = (r: RamSpec, f: Frames): [P2, P2] => [
  on(f[r.a[0]] ?? [0, 0, 0], r.a[1], r.a[2]),
  on(f[r.b[0]] ?? [0, 0, 0], r.b[1], r.b[2]),
];
/** Longest a ram can be before its rod leaves the barrel. */
export const most = (r: RamSpec) => r.tube * (1 + (r.stages ?? 1) * 0.97);
