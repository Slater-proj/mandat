/**
 * Driving through town, and walking in it. A bicycle model with real grip: the car slides on ice, sinks into mud and
 * leans in its bends. Pure calculation, like the soil: the town is only known through `Streets`.
 */
export interface Streets {
  /** Height of the ground or of the road. */
  y: (x: number, z: number) => number;
  /** Paved: a street, a square, a car park. */
  paved: (x: number, z: number) => boolean;
  /** A wall, a trunk, deep water, the edge of the map. */
  solid: (x: number, z: number) => boolean;
  /** 1 on dry tarmac, 0.3 on ice. */
  grip: number;
}
export interface Wheel {
  go: number;
  turn: number;
  brake: boolean;
}
const G = 1.15,
  LONG = 0.17,
  WIDE = 0.075,
  clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b));
/** Cells per second shown as km/h: a cell is a plot, about twelve metres. */
export const KMH = 34;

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
    ].map(([f, r]) => [x + s * f * LONG * 0.5 + c * r * WIDE * 0.5, z + c * f * LONG * 0.5 - s * r * WIDE * 0.5]);
  }
  step(q: Wheel, t: Streets, dt: number, others: { x: number; z: number }[] = []) {
    const road = t.paved(this.x, this.z),
      hold = t.grip * (road ? 1 : 0.62),
      top = road ? 3.3 : 1.3,
      was = this.v;
    // Quick hands at low speed, small corrections at high speed.
    const lock = 0.62 / (1 + Math.abs(this.v) * 0.75);
    this.steer += (q.turn * lock - this.steer) * (1 - Math.exp(-dt * 7));
    const engine = q.go > 0 ? q.go * 1.9 * (1 - Math.max(0, this.v) / top) : q.go * (this.v > 0.05 ? 3.2 : 1.1),
      force = clamp(engine, -hold * 2.6, hold * 2.6);
    this.v += force * dt;
    if (q.brake) this.v -= clamp(this.v, -hold * 3 * dt, hold * 3 * dt);
    this.v *= Math.exp(-dt * (road ? 0.16 : 1.1));
    this.v = clamp(this.v, -0.9, top);
    if (!q.go && Math.abs(this.v) < 0.02) this.v = 0;
    const spin = (this.v * Math.tan(this.steer)) / (LONG * 0.95);
    // Beyond what the tyres hold, the car goes straight on.
    const pull = spin * this.v,
      most = hold * 3.4 * (q.brake ? 0.55 : 1),
      kept = Math.abs(pull) > most ? most / Math.abs(pull) : 1;
    this.skid +=
      ((kept < 1 ? 1 - kept * 0.6 : q.brake && Math.abs(this.v) > 0.6 ? 0.5 : 0) - this.skid) * (1 - Math.exp(-dt * 9));
    this.a -= spin * kept * dt;
    this.side += (pull * (1 - kept) * 0.35 - this.side) * (1 - Math.exp(-dt * 5));
    const dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      X = this.x + (dx * this.v + dz * this.side) * dt,
      Z = this.z + (dz * this.v - dx * this.side) * dt;
    const free = (x: number, z: number) =>
      !this.corners(x, z).some(([p, r]) => t.solid(p, r)) &&
      !others.some(
        (o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 0.016 && (o.x - x) * dx * this.v + (o.z - z) * dz * this.v > 0,
      );
    if (free(X, Z)) {
      this.x = X;
      this.z = Z;
    } else {
      this.hit(Math.abs(this.v));
      // Along the wall if possible, otherwise a short recoil.
      if (free(X, this.z)) this.x = X;
      else if (free(this.x, Z)) this.z = Z;
      this.v *= -0.28;
      this.side = 0;
    }
    this.lie(t, dt, (this.v - was) / dt, pull * kept);
  }
  private hit(v: number) {
    if (v < 0.25) return;
    this.bump = Math.max(this.bump, Math.min(1, v / 2.4));
    this.body = Math.max(20, this.body - v * v * 6);
  }
  /** Body on its springs: it dives, squats and leans. */
  private lie(t: Streets, dt: number, push: number, pull: number) {
    const dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      f = t.y(this.x + dx * 0.07, this.z + dz * 0.07),
      b = t.y(this.x - dx * 0.07, this.z - dz * 0.07),
      r = t.y(this.x + dz * 0.035, this.z - dx * 0.035),
      l = t.y(this.x - dz * 0.035, this.z + dx * 0.035),
      k = 1 - Math.exp(-dt * 10);
    this.y += ((f + b) / 2 - this.y) * (this.y ? k : 1);
    this.pitch += (Math.atan2(b - f, 0.14) - clamp(push * 0.018, -0.06, 0.06) - this.pitch) * k;
    this.roll += (Math.atan2(r - l, 0.07) + clamp(pull * 0.022, -0.09, 0.09) - this.roll) * k;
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
      want = m * (q.brake ? 0.62 : 0.3) * (back ? 0.6 : 1);
    this.v += (want - this.v) * (1 - Math.exp(-dt * 8));
    this.p += this.v * dt * (back ? -26 : 26);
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
    this.y += (t.y(this.x, this.z) - this.y) * (this.y ? 1 - Math.exp(-dt * G * 12) : 1);
  }
}
