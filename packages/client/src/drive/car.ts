/**
 * Driving through town, and walking in it. A bicycle model with real grip: the car slides on ice, sinks into mud and
 * leans in its bends. Pure calculation, like the soil: the town is only known through `Streets`.
 */
import { type Bulk, clear } from './bulk.ts';
import { clamp, KMH, METRES } from './scale.ts';

export interface Streets {
  /** Height of the ground or of the road. */
  y: (x: number, z: number) => number;
  /** Paved: a street, a square, a car park. */
  paved: (x: number, z: number) => boolean;
  /** A wall, a trunk, deep water, the edge of the map. */
  solid: (x: number, z: number) => boolean;
  /** Vehicles somebody on foot walks around. */
  bulks?: Bulk[];
  /** 1 on dry tarmac, 0.3 on ice. */
  grip: number;
}
/** Something to bump into: a point, or a box when it has a size. */
export interface Block {
  x: number;
  z: number;
  a?: number;
  long?: number;
  wide?: number;
  /** Whose vehicle it is, for one that can be pushed. */
  who?: number;
}
/** Weight in kilograms of a vehicle of that length and width, in metres: a car of 4.20 m, 1.3 t; a bus of 12 m, 12 t. */
export const weigh = (long: number, wide: number) => 45 * (long * wide) ** 1.65;
/** What is left of the bounce: bodywork folds, it hardly springs back. */
const SPRING = 0.13;
/**
 * A vehicle runs into another one that stands still: what it keeps of its speed (below zero, it is sent back), and what
 * the other one takes. The momentum before and after is the same, whatever they weigh.
 */
export const share = (v: number, mine = 1, its = 1) => ({
  kept: (v * (mine - SPRING * its)) / (mine + its),
  given: (v * (1 + SPRING) * mine) / (mine + its),
});
export interface Wheel {
  go: number;
  turn: number;
  brake: boolean;
}
/** What an ordinary car does on dry tarmac, in m/s² and km/h: a little livelier than the real one, for the fun of it. */
const PUSH = 5.2 / METRES,
  BRAKE = 9.2 / METRES,
  HOLD = 9 / METRES,
  TOP = 150 / KMH,
  ROUGH = 45 / KMH,
  BACK = 25 / KMH,
  /** Shoulders of somebody on foot, in cells. */
  SHOULDER = 0.26 / METRES;

export { KMH } from './scale.ts';

export class Car {
  y = 0;
  pitch = 0;
  roll = 0;
  /** Speed along the car and across it. */
  v = 0;
  side = 0;
  steer = 0;
  /** Sliding, 0 to 1: tyre marks, noise. */
  skid = 0;
  /** Strength of the last shock, used up by the picture. */
  bump = 0;
  /** 100 as new. Dents are only bodywork: a car never explodes. */
  body = 100;
  /** Length, width and wheelbase, in cells; see `fit`. */
  long = 4.3 / METRES;
  wide = 1.9 / METRES;
  base = 2.6 / METRES;
  /** The vehicle hit since somebody last looked, and at what speed. */
  met: { o: Block; v: number; given: number } | null = null;
  constructor(
    public x: number,
    public z: number,
    public a: number,
  ) {}
  corners(x = this.x, z = this.z): [number, number][] {
    const s = Math.sin(this.a),
      c = Math.cos(this.a);
    return [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].map(([f, r]) => [
      x + s * f * this.long * 0.5 + c * r * this.wide * 0.5,
      z + c * f * this.long * 0.5 - s * r * this.wide * 0.5,
    ]);
  }
  /** Two boxes overlap unless a line parallel to one of their sides runs between them. */
  private meets(o: Block, x: number, z: number) {
    const X = o.x - x,
      Z = o.z - z,
      [l, w] = [this.long / 2, this.wide / 2],
      [L, W] = [o.long ?? SHOULDER, o.wide ?? SHOULDER];
    if (X * X + Z * Z > (l + w + L + W) ** 2) return false;
    const t = (o.a ?? this.a) - this.a,
      [c, s] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))],
      along = (a: number) => Math.abs(X * Math.sin(a) + Z * Math.cos(a)),
      across = (a: number) => Math.abs(X * Math.cos(a) - Z * Math.sin(a)),
      b = this.a + t;
    return (
      along(this.a) < l + L * c + W * s &&
      across(this.a) < w + L * s + W * c &&
      along(b) < L + l * c + w * s &&
      across(b) < W + l * s + w * c
    );
  }
  step(q: Wheel, t: Streets, dt: number, others: Block[] = []) {
    const road = t.paved(this.x, this.z),
      hold = t.grip * (road ? 1 : 0.62),
      top = road ? TOP : ROUGH,
      was = this.v;
    // Full lock to park, then never much more than what the tyres can hold.
    const lock = Math.min(0.62, Math.atan((this.base * HOLD * hold * 1.12) / Math.max(1e-4, this.v * this.v)));
    this.steer += (q.turn * lock - this.steer) * (1 - Math.exp(-dt * 7));
    const engine =
        q.go > 0
          ? q.go * (this.v < -0.02 ? BRAKE : PUSH * (1 - Math.max(0, this.v) / top))
          : q.go * (this.v > 0.02 ? BRAKE : PUSH * 0.6),
      force = clamp(engine, -hold * BRAKE, hold * BRAKE);
    this.v += force * dt;
    if (q.brake) this.v -= clamp(this.v, -hold * BRAKE * dt, hold * BRAKE * dt);
    this.v *= Math.exp(-dt * (road ? 0.05 : 0.6));
    this.v = clamp(this.v, -BACK, top);
    if (!q.go && Math.abs(this.v) < 0.012) this.v = 0;
    const spin = (this.v * Math.tan(this.steer)) / this.base;
    // Beyond what the tyres hold, the car goes straight on.
    const pull = spin * this.v,
      most = hold * HOLD * (q.brake ? 0.55 : 1),
      kept = Math.abs(pull) > most ? most / Math.abs(pull) : 1;
    this.skid +=
      ((kept < 1 ? 1 - kept * 0.6 : q.brake && Math.abs(this.v) > 0.4 ? 0.5 : 0) - this.skid) * (1 - Math.exp(-dt * 9));
    this.a -= spin * kept * dt;
    this.side += (pull * (1 - kept) * 0.35 - this.side) * (1 - Math.exp(-dt * 5));
    const dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      X = this.x + (dx * this.v + dz * this.side) * dt,
      Z = this.z + (dz * this.v - dx * this.side) * dt;
    const wall = (x: number, z: number) => this.corners(x, z).some(([p, r]) => t.solid(p, r)),
      inWay = (x: number, z: number) =>
        others.find(
          // What is already touching is only in the way when one drives into it.
          (o) => ((o.x - x) * dx + (o.z - z) * dz) * this.v > 0 && this.meets(o, x, z),
        ),
      free = (x: number, z: number) => !wall(x, z) && !inWay(x, z);
    if (free(X, Z)) {
      this.x = X;
      this.z = Z;
    } else {
      const o = wall(X, Z) ? undefined : inWay(X, Z);
      this.hit(Math.abs(this.v) * (o?.who ? 0.6 : 1));
      if (o?.who) {
        // Another car gives way: part of the speed goes with it.
        const mine = weigh(this.long * METRES, this.wide * METRES),
          its = o.long && o.wide ? weigh(o.long * 2 * METRES, o.wide * 2 * METRES) : mine,
          { kept, given } = share(this.v, mine, its);
        if (Math.abs(this.v) > 0.03) this.met = { o, v: this.v, given: Math.abs(given) };
        this.v = kept;
        this.side = 0;
        return this.lie(t, dt, (this.v - was) / dt, pull * kept);
      }
      // Along the wall if possible, otherwise a short recoil.
      if (free(X, this.z)) this.x = X;
      else if (free(this.x, Z)) this.z = Z;
      this.v *= -0.28;
      this.side = 0;
    }
    this.lie(t, dt, (this.v - was) / dt, pull * kept);
  }
  private hit(v: number) {
    if (v < 0.12) return;
    this.bump = Math.max(this.bump, Math.min(1, v / 1.6));
    this.body = Math.max(20, this.body - v * v * 12);
  }
  /** Body on its springs: it dives, squats and leans. */
  private lie(t: Streets, dt: number, push: number, pull: number) {
    const dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      [h, w] = [this.base / 2, this.wide * 0.42],
      f = t.y(this.x + dx * h, this.z + dz * h),
      b = t.y(this.x - dx * h, this.z - dz * h),
      r = t.y(this.x + dz * w, this.z - dx * w),
      l = t.y(this.x - dz * w, this.z + dx * w),
      k = 1 - Math.exp(-dt * 10);
    this.y += ((f + b) / 2 - this.y) * (this.y ? k : 1);
    this.pitch += (Math.atan2(b - f, h * 2) - clamp(push * 0.05, -0.035, 0.035) - this.pitch) * k;
    this.roll += (Math.atan2(r - l, w * 2) + clamp(pull * 0.09, -0.06, 0.06) - this.roll) * k;
  }
}
export class Walker {
  y = 0;
  v = 0;
  /** Phase of the stride. */
  p = 0;
  /** Way of the last step, relative to the body. */
  private to = 0;
  constructor(
    public x: number,
    public z: number,
    public a: number,
  ) {}
  /**
   * `turn` and `go` are given relative to `yaw`, the direction the eye looks in. `inside`: seen through the eyes of the
   * walker, who then faces where the player looks and steps aside or backwards instead of turning round.
   */
  step(q: Wheel, t: Streets, dt: number, yaw: number, inside = false) {
    const m = Math.min(1, Math.hypot(q.go, q.turn)),
      back = inside && q.go < 0,
      // A brisk step, or a run.
      want = ((m * (q.brake ? 6 : 2.5)) / METRES) * (back ? 0.6 : 1);
    this.v += (want - this.v) * (1 - Math.exp(-dt * 8));
    this.p += this.v * dt * (back ? -36 : 36);
    if (inside) {
      this.a = yaw;
      if (m > 0.05) this.to = Math.atan2(-q.turn, q.go);
    } else if (m > 0.05) {
      const to = yaw + Math.atan2(-q.turn, q.go),
        d = Math.atan2(Math.sin(to - this.a), Math.cos(to - this.a));
      this.a += d * (1 - Math.exp(-dt * 10));
      this.to = 0;
    }
    const X = this.x + Math.sin(this.a + this.to) * this.v * dt,
      Z = this.z + Math.cos(this.a + this.to) * this.v * dt;
    if (!t.solid(X, this.z)) this.x = X;
    if (!t.solid(this.x, Z)) this.z = Z;
    // Out of any car one leans against, along its side: also when it is the car that comes.
    for (const o of t.bulks ?? []) {
      const [x, z] = clear(o, this.x, this.z, SHOULDER);
      if (!t.solid(x, z)) [this.x, this.z] = [x, z];
    }
    this.y += (t.y(this.x, this.z) - this.y) * (this.y ? 1 - Math.exp(-dt * 14) : 1);
  }
}
