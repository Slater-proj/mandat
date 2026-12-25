/**
 * Fifty tons on two tracks: an engine, grip, a hull that sways on its springs and a turret that has to be set moving
 * and stopped. Pure calculation in kilograms, newtons, metres and seconds; places in cells of ten metres.
 */
import { G, M } from './ballistics.ts';
import type { Terrain } from './trooper.ts';

const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b)),
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export interface HullSpec {
  /** Half length and half width, in cells. */
  long: number;
  wide: number;
  /** Kilograms, watts at the sprockets, m/s on a road. */
  mass: number;
  power: number;
  top: number;
  /** Radians per second: hull on the spot, turret, barrel. */
  turn: number;
  swing: number;
  raise: number;
  /** Lowest and highest barrel against the hull. */
  lift: [number, number];
}
export const HULLS: Record<string, Omit<HullSpec, 'long' | 'wide'>> = {
  tank: { mass: 46e3, power: 700e3, top: 18, turn: 0.75, swing: 0.72, raise: 0.42, lift: [-0.17, 0.35] },
  heavy: { mass: 62e3, power: 820e3, top: 14, turn: 0.6, swing: 0.6, raise: 0.36, lift: [-0.17, 0.35] },
  art: { mass: 42e3, power: 480e3, top: 14, turn: 0.6, swing: 0.45, raise: 0.3, lift: [-0.05, 1.15] },
  aa: { mass: 34e3, power: 610e3, top: 18, turn: 0.85, swing: 1.2, raise: 0.9, lift: [-0.12, 1.3] },
};
/** Springs of the hull: a slow heavy sway, twice a second at most, gone after two or three. */
const SPRING = 52,
  DAMP = 5.2;
const EDGE = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];
export class Hull {
  y = 0;
  /** Speed ahead, in cells per second. */
  v = 0;
  pitch = 0;
  roll = 0;
  /** Turret and barrel, in world directions. */
  top: number;
  lift = 0;
  /** Distance run by the tracks, and what the right one does more, the left one less, in a bend; in cells. */
  roller = 0;
  twist = 0;
  rock = 0;
  /** Speed of the last collision, in cells per second. */
  bump = 0;
  /** 0 idling, 1 all the engine has. */
  effort = 0;
  /** Tracks that turn without moving the hull as much, 0 to 1. */
  slip = 0;
  /** Turn of the hull and of the turret, rad/s. */
  yaw = 0;
  swing = 0;
  wet = 0;
  private raise = 0;
  /** Speed across the hull, m/s. */
  private side = 0;
  private pv = 0;
  private rv = 0;
  private yv = 0;
  private born = true;
  constructor(
    public x: number,
    public z: number,
    public a: number,
    readonly spec: HullSpec,
  ) {
    this.top = a;
  }
  /** `worn`: 0 as new, 1 about to burn; a broken track pulls to one side. */
  step(
    q: { go: number; turn: number; brake?: boolean },
    aim: number,
    lift: number,
    worn: number,
    t: Terrain,
    dt: number,
    others: { x: number; z: number }[] = [],
  ) {
    const s = this.spec,
      lame = worn > 0.7 ? 1 : 0,
      paved = t.paved(this.x, this.z),
      dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      at = (a: number, b: number) => t.y(this.x + dx * a + dz * b, this.z + dz * a - dx * b),
      fr = at(s.long, 0),
      bk = at(-s.long, 0),
      rt = at(0, -s.wide),
      lf = at(0, s.wide),
      grade = (fr - bk) / (2 * s.long),
      wet = t.deep?.(this.x, this.z) ?? 0;
    this.wet = wet;
    let v = this.v / M;
    // --- Engine and ground, along the hull ---
    const top = s.top * (paved ? 1 : 0.62) * (lame ? 0.3 : worn > 0.4 ? 0.75 : 1) * (1 - clamp(wet / 1.6, 0, 0.7)),
      // Tracks bite: earth holds better than wet tarmac.
      hold = (paved ? 0.8 : 0.72) * Math.min(1, t.grip * 1.1) * G,
      cos = 1 / Math.hypot(1, grade),
      drag = (paved ? 0.022 : 0.07) * G * cos,
      against = q.go * v < -0.4,
      want = q.go * top * (q.go < 0 ? 0.32 : 1),
      // Beyond what the gearbox allows, the governor closes the throttle.
      ask = q.brake || against ? 0 : clamp((want - v) * 0.9 * Math.sign(q.go), 0, 1) * Math.sign(q.go),
      push = Math.min(hold * cos, (s.power * (1 - worn * 0.35)) / s.mass / Math.max(1.2, Math.abs(v))),
      brake = q.brake || against ? 0.62 * hold : q.go ? 0 : 0.9;
    let acc = ask * push - G * grade * cos;
    const rub = (drag + brake + Math.abs(this.yaw) * 0.55) * dt;
    v += acc * dt;
    // Friction stops a tank, it never throws it backwards.
    const slowed = Math.sign(v) * Math.max(0, Math.abs(v) - rub);
    acc += (slowed - v) / dt;
    v = slowed;
    if (!q.go && Math.abs(v) < 0.12 && Math.abs(G * grade) < hold * 0.8) v = 0;
    this.effort +=
      (clamp(Math.abs(ask) * 0.85 + Math.abs(q.turn) * 0.35, 0, 1) - this.effort) * (1 - Math.exp(-dt * 3));
    this.slip = clamp(Math.abs(ask) * (Math.abs(want) > Math.abs(v) + 3 ? 0.5 : 0) + Math.abs(this.yaw) * 0.5, 0, 1);
    // --- Steering: one track pulls, the other holds ---
    const most = Math.min(s.turn, (0.42 * hold) / Math.max(0.1, Math.abs(v))),
      yaw = -(q.turn * most * (v < -0.4 ? -1 : 1) + lame * clamp(v, -3, 3) * 0.09) * (wet > 0.8 ? 0.6 : 1);
    this.yaw += clamp(yaw - this.yaw, -2 * dt, 2 * dt);
    let turn = this.yaw * dt;
    // The corners of the hull do not swing through a wall.
    if (turn && !this.touch(t, this.x, this.z, this.a) && this.touch(t, this.x, this.z, this.a + turn)) {
      this.bump = Math.max(this.bump, Math.abs(this.yaw) * s.long * 0.5);
      this.yaw = turn = 0;
    }
    this.a += turn;
    // What was forward is now a little sideways: the tracks scrape until it has gone.
    const w = v * Math.cos(turn) + this.side * Math.sin(turn);
    this.side = v * Math.sin(-turn) + this.side * Math.cos(turn);
    v = w;
    this.side -= Math.sign(this.side) * Math.min(Math.abs(this.side), hold * dt);
    // --- What stands in the way ---
    const X = this.x + (dx * v + dz * this.side) * dt * M,
      Z = this.z + (dz * v - dx * this.side) * dt * M,
      f = Math.sign(v) * s.long,
      hit =
        [-1, 0, 1].some((r) => t.solid(X + dx * f + dz * r * s.wide, Z + dz * f - dx * r * s.wide)) ||
        (this.touch(t, X, Z, this.a) && !this.touch(t, this.x, this.z, this.a)) ||
        (t.deep?.(X + dx * f, Z + dz * f) ?? 0) > 1.4 ||
        others.some((o) => (o.x - X) ** 2 + (o.z - Z) ** 2 < 0.05 && ((o.x - X) * dx + (o.z - Z) * dz) * v > 0);
    if (hit) {
      this.bump = Math.max(this.bump, Math.abs(v) * M);
      this.pv += clamp(v, -6, 6) * 0.05;
      v = v * -0.08;
      this.side = 0;
    } else {
      this.x = X;
      this.z = Z;
    }
    this.v = v * M;
    this.roller += this.v * dt;
    this.twist += this.yaw * dt * s.wide * 0.86;
    // --- Turret: heavy, set in motion then stopped ---
    const d = wrap(aim - this.top),
      rate = clamp(d * 5, -s.swing, s.swing) * (worn > 0.8 ? 0.5 : 1);
    this.swing += clamp(rate - this.swing, -2.6 * dt, 2.6 * dt);
    this.top += Math.abs(d) < 0.0006 && Math.abs(this.swing) < 0.02 ? d : this.swing * dt;
    // The barrel is held between two stops of the hull, which leans under it.
    const lean = -this.pitch * Math.cos(this.top - this.a) + this.roll * Math.sin(this.top - this.a),
      up = clamp(lift, s.lift[0] + lean, s.lift[1] + lean) - this.lift;
    this.raise += clamp(clamp(up * 6, -s.raise, s.raise) - this.raise, -2.4 * dt, 2.4 * dt);
    this.lift += this.raise * dt;
    // --- The hull on its springs ---
    const y = (fr + bk + rt + lf) / 4,
      tilt = Math.atan2(bk - fr, s.long * 2) - clamp(acc, -7, 7) * 0.0075,
      bank = Math.atan2(rt - lf, s.wide * 2) * -1 + lame * 0.05 + clamp(this.yaw * v, -4, 4) * 0.006;
    if (this.born) [this.y, this.pitch, this.roll, this.born] = [y, tilt, bank, false];
    // Solved at the end of the step, so that no pace of the picture can make it explode.
    const settle = (p: number, w: number, to: number, k: number, c: number): [number, number] => {
      const n = (w - k * dt * (p - to)) / (1 + c * dt + k * dt * dt);
      return [p + n * dt, n];
    };
    [this.pitch, this.pv] = settle(this.pitch, this.pv, tilt, SPRING, DAMP);
    [this.roll, this.rv] = settle(this.roll, this.rv, bank, SPRING * 1.2, DAMP);
    [this.y, this.yv] = settle(this.y, this.yv, y, 260, 22);
    if (this.y < y - 0.006) [this.y, this.yv] = [y - 0.006, Math.max(0, this.yv)];
  }
  /** Something solid under the edge of the hull. */
  private touch(t: Terrain, x: number, z: number, a: number) {
    const s = Math.sin(a),
      c = Math.cos(a);
    return EDGE.some(([p, q]) => {
      const u = p * this.spec.long,
        w = q * this.spec.wide;
      return t.solid(x + s * u + c * w, z + c * u - s * w);
    });
  }
  /** The gun fires: `push` in newton-seconds, against the turret ring. */
  recoil(push: number) {
    const d = this.top - this.a,
      v = push / this.spec.mass;
    this.v -= v * Math.cos(d) * M;
    this.side -= v * Math.sin(d);
    // The nose rises when the gun fires ahead, the hull rolls when it fires across.
    this.pv -= v * 1.35 * Math.cos(d);
    this.rv += v * 1.7 * Math.sin(d);
  }
}
