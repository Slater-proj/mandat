/**
 * What people who work with their hands do, as they do it: feet planted, back bent, both hands on the handle. A gesture is
 * a few stances in centimetres, the ground being the origin and +z the front, +x the left hand side; every limb is solved
 * from the bones of the body, so that the hands are on the tool whoever holds it. The tool itself is drawn from the same
 * numbers, see handtools.ts.
 */
import * as T from 'three';
import { type Bones, frame, joint } from './mount.ts';

type P3 = readonly [number, number, number];
interface Stance {
  /** Lean of the back, turn of the shoulders to the left, in radians; how far the hips go down, forward and sideways. */
  lean: number;
  twist: number;
  low: number;
  fore: number;
  aside: number;
  /** Down with the head: 0 looks ahead. */
  nod: number;
  /** Left and right foot, on the ground. */
  l: P3;
  r: P3;
  /** The tool: where its near end is, and a point its far end looks at. */
  from: P3;
  to: P3;
  /** Turned about its own length. */
  roll?: number;
  /** What each hand holds: a distance along the tool from its near end, or a place of its own. */
  left: number | P3;
  right: number | P3;
}
export interface Gesture {
  /** Seconds, pictures, and centimetres per second for those who walk. */
  s: number;
  n: number;
  v: number;
  at(u: number): Stance;
}
const REST: Stance = {
  lean: 0.1,
  twist: 0,
  low: 2,
  fore: 0,
  aside: 0,
  nod: 0.25,
  l: [13, 0, 14],
  r: [-13, 0, -10],
  from: [-12, 95, 10],
  to: [6, 0, 95],
  left: 60,
  right: 6,
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k,
  mix3 = (a: P3, b: P3, k: number): P3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)],
  soft = (k: number) => k * k * (3 - 2 * k),
  hand = (a: number | P3, b: number | P3, k: number): number | P3 =>
    typeof a === 'number' ? (typeof b === 'number' ? mix(a, b, k) : b) : typeof b === 'number' ? b : mix3(a, b, k);
function between(a: Stance, b: Stance, k: number): Stance {
  const n = (f: 'lean' | 'twist' | 'low' | 'fore' | 'aside' | 'nod') => mix(a[f], b[f], k);
  return {
    lean: n('lean'),
    twist: n('twist'),
    low: n('low'),
    fore: n('fore'),
    aside: n('aside'),
    nod: n('nod'),
    l: mix3(a.l, b.l, k),
    r: mix3(a.r, b.r, k),
    from: mix3(a.from, b.from, k),
    to: mix3(a.to, b.to, k),
    left: hand(a.left, b.left, k),
    right: hand(a.right, b.right, k),
  };
}
/** Stances one after the other, each at its share of the cycle, from the last back to the first. */
const reel = (s: number, base: Partial<Stance>, keys: [number, Partial<Stance>][], n = 24): Gesture => {
  const l = keys.map(([u, k]) => [u, { ...REST, ...base, ...k }] as const);
  return {
    s,
    n,
    v: 0,
    at(u) {
      let i = l.length - 1;
      while (i > 0 && l[i][0] > u) i--;
      const [a, A] = l[i],
        [b, Z] = i + 1 < l.length ? l[i + 1] : [1, l[0][1]];
      return between(A, Z, b > a ? soft((u - a) / (b - a)) : 0);
    },
  };
};
const wave = (u: number, times = 1) => Math.sin(u * times * Math.PI * 2);
/** On the move, `load` in the hands: one step with each foot, `long` centimetres a second. */
const march = (v: number, base: Partial<Stance>, more?: (u: number) => Partial<Stance>): Gesture => {
  const s = v > 60 ? 1.06 : 1.7,
    // Share of the step a foot spends on the ground, and what it covers meanwhile.
    down = 0.62,
    half = (v * s * down) / 2,
    foot = (u: number, x: number): P3 => {
      const w = ((u % 1) + 1) % 1;
      if (w < down) return [x, 0, half - (w / down) * half * 2];
      const k = (w - down) / (1 - down);
      return [x, Math.sin(k * Math.PI) * Math.min(13, half * 0.5), -half + soft(k) * half * 2];
    };
  return {
    s,
    n: 24,
    v,
    at: (u) => ({
      ...REST,
      nod: 0.08,
      ...base,
      // Highest when the legs pass each other.
      low: (base.low ?? 3) + Math.min(3, half * 0.12) * Math.cos(u * Math.PI * 4),
      l: foot(u, 8),
      r: foot(u + 0.5, -8),
      ...more?.(u),
    }),
  };
};
const KNEEL: Partial<Stance> = { low: 50, fore: -2, lean: 1, nod: 0.3, l: [17, 0, 30], r: [-14, 0, -36] };

export const GESTURES = {
  /** Teeth of the shovel in the ground, weight on the handle, up, and over the left shoulder side. */
  dig: reel(3.6, { l: [15, 0, 30], r: [-15, 0, -16], left: 66, right: 5 }, [
    [0, { from: [-8, 98, 2], to: [10, 14, 98], lean: 0.42, low: 7, twist: -0.4 }],
    [0.16, { from: [-7, 76, 20], to: [10, -14, 104], lean: 0.72, low: 16, fore: 4, nod: 0.35, twist: -0.4 }],
    [0.32, { from: [-9, 62, 6], to: [10, 0, 114], lean: 0.8, low: 21, fore: -4, nod: 0.3, twist: -0.45 }],
    [0.5, { from: [-14, 84, 2], to: [30, 58, 108], lean: 0.42, low: 9, twist: -0.1, fore: -4 }],
    [0.62, { from: [-10, 94, 20], to: [96, 66, 78], lean: 0.32, low: 6, twist: 0.45, aside: 4 }],
    [0.7, { from: [-10, 92, 20], to: [98, 44, 74], lean: 0.34, low: 6, twist: 0.5, aside: 4 }],
  ]),
  /** A sledgehammer on a stake: it takes its time to go up, none to come down. */
  strike: reel(2.3, { l: [16, 0, 20], r: [-16, 0, -12], left: 5 }, [
    [0, { from: [2, 86, 38], to: [0, 62, 110], right: 34, lean: 0.42, low: 10 }],
    [0.12, { from: [2, 86, 38], to: [0, 62, 110], right: 34, lean: 0.42, low: 10 }],
    [0.5, { from: [-6, 150, 26], to: [-26, 226, -4], right: 40, lean: -0.06, low: 1, twist: -0.25, nod: -0.05 }],
    [0.6, { from: [-4, 158, 24], to: [-22, 230, -20], right: 34, lean: -0.1, low: 0, twist: -0.25, nod: -0.05 }],
    [0.71, { from: [2, 88, 38], to: [0, 60, 112], right: 24, lean: 0.46, low: 11 }],
  ]),
  /** On one knee: four blows on a nail, then the next nail. */
  nail: {
    s: 2.6,
    n: 40,
    v: 0,
    at: (u) => {
      const blow = u < 0.72 ? Math.abs(Math.cos(u * (4 / 0.72) * Math.PI)) ** 0.7 : 1,
        next = u < 0.72 ? 0 : Math.sin(((u - 0.72) / 0.28) * Math.PI);
      return {
        ...REST,
        ...KNEEL,
        left: [11 + next * 6, 17 + next * 16, 52 - next * 16],
        right: 5,
        from: [-15, 22 + blow * 22, 38 + blow * 2],
        to: mix3([9, 15, 57], [-12, 84, 50], blow),
      };
    },
  },
  /** One brick from the stack on the left, onto the bed of mortar, two taps of the trowel. */
  lay: reel(5.6, { l: [16, 0, 8], r: [-15, 0, -8], right: 4 }, [
    [0, { left: [8, 62, 50], from: [-20, 74, 40], to: [-6, 70, 70], lean: 0.55, low: 12 }],
    [0.2, { left: [58, 36, 22], from: [-22, 78, 26], to: [-14, 66, 54], lean: 0.85, twist: 0.8, low: 32, aside: 6 }],
    [0.3, { left: [58, 33, 22], from: [-22, 78, 26], to: [-14, 66, 54], lean: 0.87, twist: 0.8, low: 34, aside: 6 }],
    [0.48, { left: [8, 78, 46], from: [-20, 78, 34], to: [-8, 66, 62], lean: 0.4, low: 6 }],
    [0.58, { left: [8, 64, 51], from: [-20, 82, 40], to: [-6, 74, 70], lean: 0.55, low: 12 }],
    [0.68, { left: [8, 63, 51], from: [-18, 76, 42], to: [-4, 66, 72], lean: 0.57, low: 12 }],
    [0.76, { left: [8, 63, 51], from: [-18, 86, 42], to: [-4, 80, 72], lean: 0.55, low: 12 }],
    [0.84, { left: [8, 62, 51], from: [-18, 76, 42], to: [-4, 65, 72], lean: 0.57, low: 12 }],
  ]),
  /** A plank across the trestles, the left hand on it. */
  saw: {
    s: 1.05,
    n: 20,
    v: 0,
    at: (u) => {
      const k = wave(u);
      return {
        ...REST,
        lean: 0.5 + k * 0.05,
        twist: -0.12 * k,
        low: 9,
        nod: 0.45,
        l: [16, 0, 24],
        r: [-15, 0, -20],
        left: [26, 77, 48],
        right: 6,
        from: [-13, 88 - k * 9, 32 + k * 13],
        to: [-13, 58 - k * 9, 96 + k * 13],
      };
    },
  },
  /** Long pulls towards oneself: fresh concrete, gravel, hot tarmac, leaves. */
  rake: reel(2.4, { l: [14, 0, 26], r: [-14, 0, -18], left: 62, right: 12 }, [
    [0, { from: [-14, 104, 8], to: [2, 3, 136], lean: 0.4, fore: 6, low: 8 }],
    [0.55, { from: [-16, 106, -26], to: [2, 3, 92], lean: 0.12, fore: -7, low: 6 }],
    [0.68, { from: [-16, 108, -22], to: [2, 16, 98], lean: 0.14, fore: -6, low: 5 }],
    [0.9, { from: [-14, 108, 6], to: [2, 15, 134], lean: 0.36, fore: 5, low: 7 }],
  ]),
  /** Short strokes of the broom from right to left. */
  sweep: reel(1.7, { l: [14, 0, 16], r: [-14, 0, -8], left: 60, right: 14, low: 4 }, [
    [0, { from: [-6, 124, 16], to: [-40, 2, 78], lean: 0.2, twist: -0.28 }],
    [0.45, { from: [-14, 122, 20], to: [38, 2, 84], lean: 0.26, twist: 0.3 }],
    [0.6, { from: [-14, 124, 18], to: [38, 12, 82], lean: 0.22, twist: 0.26 }],
    [0.88, { from: [-6, 126, 16], to: [-40, 12, 78], lean: 0.18, twist: -0.28 }],
  ]),
  /** The road drill: both hands on the bar, and everything shakes. */
  drill: {
    s: 0.3,
    n: 6,
    v: 0,
    at: (u) => {
      const k = wave(u, 2) * 0.9;
      return {
        ...REST,
        lean: 0.24,
        low: 7,
        nod: 0.5,
        l: [19, 0, 12],
        r: [-19, 0, -4],
        from: [0, 103 + k, 34],
        to: [0, 0, 41],
        left: [19, 102 + k, 34],
        right: [-19, 102 + k, 34],
      };
    },
  },
  /** The one the crane driver watches: a raised arm that turns, the other held out. */
  guide: reel(3.2, { nod: -0.32, low: 1, lean: -0.02, l: [15, 0, 4], r: [-15, 0, 0] }, [
    [0, { right: [-34, 196, 16], left: [58, 134, 26] }],
    [0.25, { right: [-24, 198, 28], left: [60, 138, 26] }],
    [0.5, { right: [-18, 197, 12], left: [58, 134, 26] }],
    [0.75, { right: [-28, 196, 2], left: [60, 130, 26] }],
  ]),
  /** A beam on the right shoulder. */
  plank: march(118, { lean: 0.07, right: [-27, 143, 30], from: [-24, 153, -118], to: [-24, 153, 118] }, (u) => ({
    left: [21, 84 + Math.abs(wave(u)) * 4, 6 - Math.cos(u * Math.PI * 2) * 24],
    twist: 0.06 * Math.cos(u * Math.PI * 2),
  })),
  /** A bag of cement against the belly. */
  sack: march(98, {
    lean: -0.08,
    low: 5,
    from: [0, 106, 30],
    to: [0, 106, 60],
    left: [19, 98, 34],
    right: [-19, 98, 34],
  }),
  /** Behind a wheelbarrow. */
  cart: march(104, {
    lean: 0.16,
    low: 5,
    from: [0, 62, 16],
    to: [0, 62, 100],
    left: [27, 65, 14],
    right: [-27, 65, 14],
  }),
  /** Empty hands, on the way back. */
  back: march(122, { lean: 0.03 }, (u) => {
    const k = Math.cos(u * Math.PI * 2) * 23;
    return { left: [22, 82 + Math.abs(k) * 0.16, 4 - k], right: [-22, 82 + Math.abs(k) * 0.16, 4 + k] };
  }),
  /** Behind a plate compactor, step by step. */
  tamp: march(22, { lean: 0.22, nod: 0.4, from: [0, 98, 34], to: [0, 98, 88] }, (u) => ({
    left: [17, 98 + wave(u, 12) * 0.7, 34],
    right: [-17, 98 + wave(u, 12) * 0.7, 34],
  })),
  /** A roller on its pole, up and down a wall. */
  paint: reel(2.8, { l: [14, 0, 8], r: [-14, 0, -12], left: 58, right: 10, nod: -0.1 }, [
    [0, { from: [-14, 88, 12], to: [2, 56, 66], lean: 0.26, low: 8, nod: 0.3 }],
    [0.5, { from: [-14, 128, 14], to: [4, 214, 62], lean: 0, low: 1, nod: -0.35 }],
  ]),
  /** Along a hedge with a trimmer. */
  trim: reel(3, { l: [15, 0, 14], r: [-15, 0, -8], left: 34, right: 6, low: 5 }, [
    [0, { from: [-24, 104, 26], to: [-34, 104, 100], lean: 0.12, twist: -0.3 }],
    [0.5, { from: [-12, 104, 28], to: [54, 108, 88], lean: 0.12, twist: 0.35 }],
  ]),
  /** A saw on a pole, into the crown of a tree. */
  lop: reel(1.8, { l: [15, 0, 12], r: [-15, 0, -8], left: 66, right: 12, nod: -0.5, low: 2 }, [
    [0, { from: [-14, 108, 22], to: [8, 236, 76], lean: -0.04 }],
    [0.5, { from: [-14, 96, 18], to: [8, 224, 72], lean: 0.03 }],
  ]),
  /** Both hands above the head, on a lamp or a cable. */
  reach: reel(2.6, { l: [14, 0, 6], r: [-14, 0, -6], nod: -0.55, low: 0, lean: -0.03 }, [
    [0, { left: [9, 196, 34], right: [-9, 194, 34] }],
    [0.5, { left: [6, 199, 36], right: [-14, 190, 30] }],
  ]),
  /** The long key of a valve in the street: round it goes. */
  turn: {
    s: 3.4,
    n: 28,
    v: 0,
    at: (u) => {
      const a = u * Math.PI * 2,
        [x, z] = [Math.cos(a) * 19, Math.sin(a) * 19];
      return {
        ...REST,
        lean: 0.36 + 0.05 * Math.sin(a),
        twist: 0.16 * Math.cos(a),
        low: 11,
        nod: 0.45,
        l: [18, 0, 8],
        r: [-18, 0, -4],
        from: [0, 88, 44],
        to: [0, 0, 44],
        roll: a,
        // The hands change places on the bar as it goes round: each keeps to its own side.
        left: [Math.abs(x) + 3, 88, 44 + (x > 0 ? z : -z) * 0.8],
        right: [-Math.abs(x) - 3, 88, 44 + (x > 0 ? -z : z) * 0.8],
      };
    },
  },
  /** On one knee, both hands in the earth or in a cabinet. */
  tend: reel(3, { ...KNEEL }, [
    [0, { left: [13, 17, 52], right: [-11, 14, 50] }],
    [0.3, { left: [10, 13, 54], right: [-14, 19, 50], lean: 1.05 }],
    [0.6, { left: [15, 19, 49], right: [-8, 12, 54] }],
  ]),
} satisfies Record<string, Gesture>;
export type Gestured = keyof typeof GESTURES;
export const isGesture = (k: string): k is Gestured => k in GESTURES;

const Y = new T.Vector3(0, 1, 0),
  M = new T.Matrix4(),
  ONE = new T.Vector3();
const vec = (p: P3) => new T.Vector3(p[0], p[1], p[2]);
/** Where the tool is, in the space of the body: its near end at the origin, along +z, its upper side towards the sky. */
export function toolOf(q: Pick<Stance, 'from' | 'to' | 'roll'>, out: T.Matrix4): T.Matrix4 {
  const z = vec(q.to).sub(vec(q.from)).normalize(),
    x = new T.Vector3().crossVectors(Math.abs(z.y) > 0.97 ? new T.Vector3(0, 0, -Math.sign(z.y)) : Y, z).normalize();
  if (q.roll) x.applyAxisAngle(z, q.roll);
  return out.makeBasis(x, z.clone().cross(x), z).setPosition(...q.from);
}
/** Places and headings of every bone of somebody in that stance. */
export function posture({ parents, B, rest, inv }: Bones, q: Stance) {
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
    len = (b: number) => from(b).length(),
    turn = new Map<number, () => T.Quaternion>(),
    /** Heading at rest, leaning by `a` once turned by `t`. */
    held = (b: number, a: number, t = 0) =>
      bind[b].clone().premultiply(new T.Quaternion().setFromEuler(new T.Euler(a, t, 0, 'YXZ'))),
    aim = (b: number, next: number, to: () => T.Vector3) => {
      turn.set(b, () => {
        const now = from(next).applyQuaternion(r[b]).normalize(),
          want = to().sub(p[b]).normalize();
        return r[b].clone().premultiply(new T.Quaternion().setFromUnitVectors(now, want));
      });
    },
    along = vec(q.to).sub(vec(q.from)).normalize(),
    /** Where the left and the right hand end up. */
    hold: T.Vector3[] = [];
  // The back folds from the hips up, and turns more and more towards the shoulders.
  turn.set(B.Pelvis, () => held(B.Pelvis, q.lean * 0.45, q.twist * 0.25));
  turn.set(B.Spine, () => held(B.Spine, q.lean * 0.7, q.twist * 0.45));
  turn.set(B.Spine1, () => held(B.Spine1, q.lean * 0.95, q.twist * 0.7));
  turn.set(B.Spine2, () => held(B.Spine2, q.lean * 1.15, q.twist));
  turn.set(B.Neck, () => held(B.Neck, q.lean * 0.6 + q.nod * 0.5, q.twist * 0.8));
  turn.set(B.Head, () => held(B.Head, q.lean * 0.25 + q.nod, q.twist * 0.7));
  for (const [s, k] of [
    [1, 'L_'],
    [-1, 'R_'],
  ] as const) {
    const b = (n: string) => B[k + n],
      foot = s > 0 ? q.l : q.r,
      // A foot well behind stands on its toes.
      tilt = Math.max(0, Math.min(1.05, (-foot[2] - 14) / 26 + foot[1] * 0.03)),
      flat = held(b('Foot'), tilt, s * 0.14),
      ankle = vec(foot)
        .sub(from(b('Toe0')).applyQuaternion(flat))
        .setX(foot[0])
        .add(new T.Vector3(0, 1.6, 0)),
      knee = new T.Vector3(s * 0.22, 0.15, 1);
    aim(b('Thigh'), b('Calf'), () => joint(p[b('Thigh')], ankle, len(b('Calf')), len(b('Foot')), knee));
    aim(b('Calf'), b('Foot'), () => ankle.clone());
    turn.set(b('Foot'), () => flat.clone());
    turn.set(b('Toe0'), () => held(b('Toe0'), 0, s * 0.14));
    const what = s > 0 ? q.left : q.right,
      free = typeof what !== 'number',
      grip = free ? vec(what) : vec(q.from).addScaledVector(along, what);
    hold.push(grip);
    let index = new T.Vector3(),
      reach = new T.Vector3(),
      wrist = new T.Vector3();
    /** The handle lies across the palm; the fingers go round it, from the side the arm comes from. */
    const palm = () => {
      if (typeof what === 'number') {
        // Short arms slide along the handle as far as they need to.
        const near = vec(q.from).sub(p[b('UpperArm')]),
          mid = -near.dot(along),
          off = near.addScaledVector(along, mid).length(),
          arm = len(b('Forearm')) + len(b('Hand')) + 4,
          room = Math.sqrt(Math.max(0, arm * arm - off * off));
        grip.copy(vec(q.from)).addScaledVector(along, Math.max(mid - room, Math.min(mid + room, what)));
      }
      const to = grip.clone().sub(p[b('UpperArm')]).normalize();
      index = free ? new T.Vector3(-s, 0.25, 0).normalize() : along.clone();
      reach = to.addScaledVector(index, -to.dot(index)).normalize();
      const back = reach.clone().cross(index).multiplyScalar(-s);
      wrist = grip.clone().addScaledVector(reach, -7.6).addScaledVector(back, 3);
    };
    aim(b('UpperArm'), b('Forearm'), () => {
      palm();
      const out = new T.Vector3(s * 0.8, -0.8, -0.45);
      return joint(p[b('UpperArm')], wrist, len(b('Forearm')), len(b('Hand')), out);
    });
    aim(b('Forearm'), b('Hand'), () => wrist.clone());
    turn.set(b('Hand'), () => {
      const h = bind[b('Hand')],
        at = (n: string) => from(b(n)).applyQuaternion(h),
        now = frame(at('Finger2'), at('Finger1').sub(at('Finger4'))),
        m = frame(reach, index).multiply(now.transpose());
      return h.clone().premultiply(new T.Quaternion().setFromRotationMatrix(m));
    });
    const curl = (n: string, a: number) =>
      turn.set(b(n), () =>
        r[b(n)].clone().premultiply(new T.Quaternion().setFromAxisAngle(index.clone().multiplyScalar(-s), a)),
      );
    // Empty hands are half open.
    const shut = free ? 0.45 : 1;
    for (const f of ['1', '2', '3', '4']) {
      curl(`Finger${f}`, 1.05 * shut);
      curl(`Finger${f}1`, 1.25 * shut);
    }
    curl('Finger0', 0.6 * shut);
  }
  const solve = (b: number) => {
    const o = parents[b];
    if (b) {
      p[b] = from(b).applyQuaternion(r[o]).add(p[o]);
      r[b] = bind[b].clone().premultiply(r[o].clone().multiply(bind[o].clone().invert()));
    }
    const t = turn.get(b);
    if (t) r[b] = t();
  };
  for (let b = 0; b < N; b++) solve(b);
  // Legs almost straight, less what the stance asks for; and the hips go back as the back goes forward.
  const tall = len(B.L_Calf) + len(B.L_Foot) + 7.5;
  p[0]
    .add(new T.Vector3(q.aside, tall - 1.5 - q.low, q.fore - Math.sin(q.lean) * 9))
    .sub(p[B.L_Thigh].clone().add(p[B.R_Thigh]).multiplyScalar(0.5));
  for (let b = 0; b < N; b++) solve(b);
  return { p, r, hold };
}
