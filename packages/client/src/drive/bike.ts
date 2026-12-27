/**
 * A trail bike on the ground of a building site: two wheels on long springs, an engine that lifts the front, a rider who
 * leans into the bends and shifts their weight in the air. Metres and seconds inside; places in cells outside.
 */
import { clamp, G, METRES } from './scale.ts';
import { FINE, NODES, SITE, type Soil } from './soil.ts';

/** Wheelbase, travel of the suspension, height of the axles, weight with its rider. */
const BASE = 1.42,
  TRAVEL = 0.3,
  RADIUS = 0.33,
  MASS = 185;
const TOP = 26,
  SPRING = 21000,
  DAMP = 1500;
export interface Ride {
  go: number;
  turn: number;
  brake: boolean;
}
export interface Dirt {
  y(x: number, z: number): number;
  /** Grip 0 to 1, and how much the ground holds the wheels back. */
  grip(x: number, z: number): [number, number];
  solid(x: number, z: number): boolean;
}
/** The ground of a site as two tyres feel it. */
export const dirt = (soil: Soil, solid: (x: number, z: number) => boolean): Dirt => ({
  y: (x, z) => soil.y(x, z),
  grip: (x, z) => {
    const n = Math.round(clamp(z, 0, SITE) * FINE) * NODES + Math.round(clamp(x, 0, SITE) * FINE),
      hard = soil.paved[n] === 1,
      loose = clamp(soil.loose[n] * METRES * 3, 0, 1),
      wet = soil.damp(x, z);
    return hard
      ? [1 - wet * 0.3, 0]
      : [clamp(0.82 - loose * 0.22 - wet * 0.35, 0.25, 1), 0.02 + loose * 0.12 + wet * 0.05];
  },
  solid,
});
export class Bike {
  /** Height of the middle of the frame, vertical speed, pitch (nose up is negative) and its speed. */
  y = 0;
  vy = 0;
  pitch = 0;
  private spin = 0;
  roll = 0;
  v = 0;
  steer = 0;
  /** The rear wheel digs instead of pushing. */
  slip = 0;
  /** Wheels on the ground: 0, 1 or 2. Seconds spent in the air, and the longest jump of the ride. */
  on = 0;
  air = 0;
  best = 0;
  /** Springs, 0 stretched to 1 crushed: front, rear. */
  squat: [number, number] = [0.3, 0.3];
  /** Thrown off: seconds left on the ground. */
  down = 0;
  /** Strength of the last landing or bump, for the camera and the ear. */
  bump = 0;
  throttle = 0;
  constructor(
    public x: number,
    public z: number,
    public a: number,
    ground: number,
  ) {
    this.y = ground * METRES + RADIUS + TRAVEL * 0.7;
  }
  step(q: Ride, t: Dirt, dt: number) {
    if (this.down > 0) {
      this.down -= dt;
      this.v *= Math.exp(-dt * 4);
      this.spin = 0;
      this.roll += (Math.sign(this.roll || 1) * 1.35 - this.roll) * (1 - Math.exp(-dt * 7));
      this.pitch *= Math.exp(-dt * 6);
      // It lies on its side, on a foot peg and the end of the bars.
      this.y = t.y(this.x, this.z) * METRES + 0.72;
      this.vy = 0;
      if (this.down <= 0) this.roll = 0;
      return;
    }
    const v = this.v,
      [s, c] = [Math.sin(this.a), Math.cos(this.a)],
      flat = Math.cos(this.pitch),
      half = (BASE / 2) * flat,
      [grip, drag] = t.grip(this.x, this.z),
      wheel = (k: 1 | -1) => {
        const [x, z] = [this.x + (s * half * k) / METRES, this.z + (c * half * k) / METRES],
          ground = t.y(x, z) * METRES,
          axle = this.y - Math.sin(this.pitch) * (BASE / 2) * k - TRAVEL,
          deep = ground + RADIUS - axle,
          vy = this.vy - this.spin * flat * (BASE / 2) * k;
        return { deep, vy, f: deep > 0 ? Math.max(0, deep * SPRING - (vy - this.climb(t, x, z)) * DAMP) : 0 };
      },
      F = wheel(1),
      R = wheel(-1);
    this.squat = [clamp(F.deep / TRAVEL, 0, 1), clamp(R.deep / TRAVEL, 0, 1)];
    this.on = +(F.f > 0) + +(R.f > 0);
    this.throttle += (Math.max(q.go, 0) - this.throttle) * (1 - Math.exp(-dt * 9));
    // The rear wheel pushes as long as the ground holds: a lot in the low gears, less and less with speed.
    const want = this.throttle * MASS * 7.5 * Math.max(0, 1 - Math.max(0, v) / TOP),
      hold = R.f * grip,
      push = Math.min(want, hold);
    this.slip = want > 40 ? clamp(1 - push / want, 0, 1) : 0;
    let f = push;
    if (q.brake || (q.go < 0 && v > 0.4))
      f -= Math.min((F.f + R.f) * grip * 0.95, MASS * 9) * Math.sign(v) * +(Math.abs(v) > 0.15);
    // Feet on the ground, one walks it backwards.
    else if (q.go < 0 && this.on) f -= MASS * 2.2 * +(v > -1.3);
    f -=
      v * Math.abs(v) * 0.42 + (this.on ? Math.sign(v) * MASS * G * (0.015 + drag) * Math.min(1, Math.abs(v) * 3) : 0);
    // The slope pulls or holds back.
    if (this.on) f -= MASS * G * Math.sin(-this.pitch) * 0.95;
    this.v += (f / MASS) * dt;
    if (!q.go && Math.abs(this.v) < 0.12 && this.on) this.v = 0;
    // --- up, down and round its own middle ---
    this.vy += ((F.f + R.f) / MASS - G) * dt;
    const inertia = MASS * 0.36,
      // The chain lifts the front, brakes plunge it; in the air the rider pulls or pushes the bars.
      lift = push * 0.42 - (f < 0 && this.on ? Math.min(-f, MASS * 8) * 0.3 : 0),
      body = this.on ? 0 : -(q.go > 0 ? 1 : q.go < 0 || q.brake ? -1 : 0) * MASS * 0.55;
    this.spin += ((-(F.f - R.f) * (BASE / 2) * flat - lift + body) / inertia) * dt;
    this.spin *= Math.exp(-dt * (this.on ? 3.4 : 1.1));
    this.pitch += this.spin * dt;
    this.y += this.vy * dt;
    const floor = t.y(this.x, this.z) * METRES + RADIUS * 0.75;
    if (this.y < floor) {
      this.y = floor;
      if (this.vy < 0) {
        this.bump = Math.max(this.bump, -this.vy);
        this.vy = 0;
      }
    }
    // --- jumps ---
    if (!this.on) this.air += dt;
    else if (this.air) {
      if (this.air > 0.25) {
        this.best = Math.max(this.best, this.air);
        this.bump = Math.max(this.bump, Math.min(6, Math.abs(this.vy)));
      }
      this.air = 0;
      // Nose first or upside down: nobody stays in the saddle.
      if (Math.abs(this.pitch - this.lie(t)) > 0.95) this.fall();
    }
    if (Math.abs(this.pitch) > 1.35) this.fall();
    // --- bends: the lean that balances the speed ---
    const fast = Math.abs(this.v),
      tight = 1 / (1 + (fast / 5.5) ** 2);
    this.steer += (q.turn * 0.62 * tight - this.steer) * (1 - Math.exp(-dt * 7));
    if (this.on) {
      const most = (grip * G * 1.05) / Math.max(1, fast),
        yaw = clamp((this.v * Math.tan(this.steer * 1.5)) / BASE, -most, most) * (this.slip > 0.4 ? 1.35 : 1);
      this.a -= yaw * dt;
      this.roll += (clamp(Math.atan((yaw * this.v) / G), -0.85, 0.85) - this.roll) * (1 - Math.exp(-dt * 6));
    }
    // --- what is in the way ---
    const X = this.x + (Math.sin(this.a) * this.v * flat * dt) / METRES,
      Z = this.z + (Math.cos(this.a) * this.v * flat * dt) / METRES,
      way = Math.sign(this.v) || 1,
      nose = (0.95 * way) / METRES;
    if (t.solid(X + Math.sin(this.a) * nose, Z + Math.cos(this.a) * nose)) {
      if (fast > 6) this.fall();
      this.bump = Math.max(this.bump, fast);
      this.v *= -0.2;
    } else {
      this.x = clamp(X, 0.25, 11.75);
      this.z = clamp(Z, 0.25, 11.75);
      if (this.x !== X || this.z !== Z) this.v *= 0.9;
    }
  }
  /** Speed at which the ground rises under a wheel. */
  private climb(t: Dirt, x: number, z: number) {
    const d = this.v * 0.02,
      [s, c] = [Math.sin(this.a), Math.cos(this.a)];
    return ((t.y(x + (s * d) / METRES, z + (c * d) / METRES) - t.y(x, z)) * METRES) / 0.02;
  }
  /** Pitch of the ground under it. */
  private lie(t: Dirt) {
    const [s, c] = [(Math.sin(this.a) * BASE) / 2 / METRES, (Math.cos(this.a) * BASE) / 2 / METRES];
    return -Math.atan(((t.y(this.x + s, this.z + c) - t.y(this.x - s, this.z - c)) * METRES) / BASE);
  }
  private fall() {
    if (this.down > 0) return;
    this.down = 1.8;
    this.bump = Math.max(this.bump, 5);
    this.air = 0;
  }
}
