/**
 * Riding on two wheels: seat on the saddle, hands around the grips, feet on the pedals, whatever the length of the arms and
 * legs. Every limb is solved from the bones of the body itself, in centimetres, the ground under the machine being the
 * origin and +z the front.
 */
import * as T from 'three';

/** A person of 175 cm is 0.126 cell tall on the map. */
const PER_CELL = 175 / 0.126;
type P3 = readonly [number, number, number];
const cm = (...p: [number, number, number]): P3 => [p[0] * PER_CELL, p[1] * PER_CELL, p[2] * PER_CELL];
/** The turning part of a bicycle, in cells: see twowheels.ts, which draws it. */
export const CRANK = { y: 0.021, z: -0.005, r: 0.0105, side: 0.0088 };
interface Mount {
  /** Where the hips turn, the middle of a grip and of a foot rest, on the left of whoever rides. */
  hips: P3;
  grip: P3;
  rest: P3;
  /** Radius of the pedals, 0 when the feet rest. */
  crank: number;
  /** Lean of the back, and how far the knees open. */
  lean: number;
  open: number;
  /** How far the left foot stands ahead of the right one. */
  stride?: number;
}
const PEDAL = 0.002;
export type Astride = 'ride' | 'moto' | 'kick';
export const MOUNTS: Record<Astride, Mount> = {
  ride: {
    hips: cm(0, 0.0725, -0.0195),
    grip: cm(0.0182, 0.0735, 0.0196),
    rest: cm(CRANK.side, CRANK.y + PEDAL, CRANK.z),
    crank: CRANK.r * PER_CELL,
    lean: 0.5,
    open: 0.12,
  },
  moto: {
    hips: cm(0, 0.0645, -0.0185),
    grip: cm(0.0227, 0.0779, 0.0236),
    rest: cm(0.0135, 0.0225, -0.004),
    crank: 0,
    lean: 0.26,
    open: 0.62,
  },
  // Standing on the deck of a scooter, one foot behind the other.
  kick: {
    hips: cm(0, 0.0725, -0.006),
    grip: cm(0.016, 0.0755, 0.0225),
    rest: cm(0.0036, 0.0125, 0.001),
    crank: 0,
    lean: 0.1,
    open: 0.05,
    stride: 9,
  },
};
export interface Bones {
  parents: number[];
  /** Index of a bone by its short name. */
  B: Record<string, number>;
  /** Seven numbers a bone: where it stands from its parent first. */
  rest: Float32Array;
  inv: Float32Array;
}
const X = new T.Vector3(1, 0, 0),
  M = new T.Matrix4(),
  ONE = new T.Vector3();
/** Middle joint of a limb from `a` to `b`, bent towards `pole`. */
export function joint(a: T.Vector3, b: T.Vector3, l1: number, l2: number, pole: T.Vector3) {
  const way = b.clone().sub(a),
    d = Math.min(l1 + l2 - 0.05, Math.max(Math.abs(l1 - l2) + 0.05, way.length())),
    k = (l1 * l1 + d * d - l2 * l2) / (2 * d);
  way.normalize();
  const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize();
  return a
    .clone()
    .addScaledVector(way, k)
    .addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
}
/** Turn that brings two perpendicular-ish directions onto two others: the first exactly, the second as well as it can. */
export function frame(d: T.Vector3, s: T.Vector3) {
  const x = d.clone().normalize(),
    y = s.clone().addScaledVector(x, -s.dot(x)).normalize();
  return new T.Matrix4().makeBasis(x, y, x.clone().cross(y));
}
/** Places and headings of every bone of somebody in the saddle; `u`: share of a turn of the pedals. */
export function astride({ parents, B, rest, inv }: Bones, q: Mount, u: number) {
  const N = parents.length,
    bind = Array.from({ length: N }, (_, b) => {
      const w = new T.Quaternion();
      M.fromArray(inv, b * 16)
        .invert()
        .decompose(new T.Vector3(), w, ONE);
      return w;
    }),
    p = Array.from({ length: N }, () => new T.Vector3()),
    r = bind.map((w) => w.clone()),
    from = (b: number) => new T.Vector3(rest[b * 7], rest[b * 7 + 1], rest[b * 7 + 2]),
    /** Turns that take the place of the one inherited: heading of the bone in the world. */
    turn = new Map<number, () => T.Quaternion>(),
    about = (b: number, a: number) => bind[b].clone().premultiply(new T.Quaternion().setFromAxisAngle(X, a)),
    /** So turned that the next joint lies towards `to`. */
    aim = (b: number, next: number, to: () => T.Vector3) => {
      turn.set(b, () => {
        const now = from(next).applyQuaternion(r[b]).normalize(),
          want = to().sub(p[b]).normalize();
        return r[b].clone().premultiply(new T.Quaternion().setFromUnitVectors(now, want));
      });
    };
  turn.set(B.Pelvis, () => about(B.Pelvis, q.lean * 0.3));
  turn.set(B.Spine, () => about(B.Spine, q.lean * 0.55));
  turn.set(B.Spine1, () => about(B.Spine1, q.lean * 0.85));
  turn.set(B.Spine2, () => about(B.Spine2, q.lean * 1.15));
  // The back leans, the eyes stay on the road.
  turn.set(B.Neck, () => about(B.Neck, q.lean * 0.75));
  turn.set(B.Head, () => about(B.Head, 0.1));
  for (const [s, k] of [
    [1, 'L_'],
    [-1, 'R_'],
  ] as const) {
    const b = (n: string) => B[k + n],
      // One foot is up when the other is down, and the wheel turns forward.
      w = u * Math.PI * 2 + (s > 0 ? 0 : Math.PI),
      // The heel drops under the push and lifts on the way up.
      tilt = q.crank ? 0.22 - 0.16 * Math.sin(w) : -0.05,
      sole = new T.Vector3(
        s * q.rest[0],
        q.rest[1] + Math.cos(w) * q.crank,
        q.rest[2] + Math.sin(w) * q.crank + (s * (q.stride ?? 0)) / 2,
      ),
      flat = about(b('Foot'), tilt),
      // The ball of the foot stands on the pedal, the ankle above and behind.
      ankle = sole
        .clone()
        .sub(from(b('Toe0')).applyQuaternion(flat))
        .setX(s * q.rest[0])
        .add(new T.Vector3(0, 1.4, 0)),
      len = (n: string) => from(b(n)).length(),
      knee = new T.Vector3(s * q.open, 0.35, 1);
    aim(b('Thigh'), b('Calf'), () => joint(p[b('Thigh')], ankle, len('Calf'), len('Foot'), knee));
    aim(b('Calf'), b('Foot'), () => ankle.clone());
    turn.set(b('Foot'), () => flat.clone());
    turn.set(b('Toe0'), () => about(b('Toe0'), tilt * 0.4));
    // The bar lies across the palm: the wrist is behind it and a little above.
    const wrist = new T.Vector3(s * q.grip[0], q.grip[1] + 3.2, q.grip[2] - 7.6),
      out = new T.Vector3(s * 0.75, -0.9, -0.35);
    aim(b('UpperArm'), b('Forearm'), () => joint(p[b('UpperArm')], wrist, len('Forearm'), len('Hand'), out));
    aim(b('Forearm'), b('Hand'), () => wrist.clone());
    turn.set(b('Hand'), () => {
      const h = bind[b('Hand')],
        at = (n: string) => from(b(n)).applyQuaternion(h),
        // Along the fingers, then from the little finger to the index: towards the middle of the bar.
        now = frame(at('Finger2'), at('Finger1').sub(at('Finger4'))),
        want = frame(new T.Vector3(0, -0.28, 1), new T.Vector3(-s, 0, 0)),
        m = want.multiply(now.transpose());
      return h.clone().premultiply(new T.Quaternion().setFromRotationMatrix(m));
    });
    for (const f of ['1', '2', '3', '4'])
      for (const [n, a] of [
        [`Finger${f}`, 1.05],
        [`Finger${f}1`, 1.25],
      ] as const)
        turn.set(b(n), () => r[b(n)].clone().premultiply(new T.Quaternion().setFromAxisAngle(X, a)));
    turn.set(b('Finger0'), () => r[b('Finger0')].clone().premultiply(new T.Quaternion().setFromAxisAngle(X, 0.7)));
  }
  const solve = (b: number) => {
    const o = parents[b];
    if (b) {
      p[b] = from(b).applyQuaternion(r[o]).add(p[o]);
      // What the parent did to its own heading is handed down.
      r[b] = bind[b].clone().premultiply(r[o].clone().multiply(bind[o].clone().invert()));
    }
    const t = turn.get(b);
    if (t) r[b] = t();
  };
  // The hips decide where the whole body is; every limb is solved from there.
  for (let b = 0; b < N; b++) solve(b);
  p[0].add(new T.Vector3(...q.hips)).sub(p[B.L_Thigh].clone().add(p[B.R_Thigh]).multiplyScalar(0.5));
  for (let b = 0; b < N; b++) solve(b);
  return { p, r };
}
