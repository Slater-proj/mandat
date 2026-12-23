/**
 * The two machines of a building site, without their picture: a backhoe loader (front bucket, rear arm) and a bulldozer.
 * Every figure is in cells and seconds. The machine sits on the ground it digs: ruts, slopes and mud slow it down.
 */
import { SITE, type Soil } from './soil.ts';

export type Machine = 'loader' | 'dozer';
/** Front bucket or blade, or the arm at the back. */
export type Tool = 'front' | 'arm';
/** What the driver asks for, from -1 to 1. In arm mode, `turn` swings it and `go` stretches it. */
export interface Hands {
  go: number;
  turn: number;
  lift: number;
  /** Empties the bucket. */
  tip: boolean;
}
export const SPECS = {
  loader: { base: 0.46, track: 0.36, power: 1.5, top: 0.95, wide: 0.24, long: 0.12, cap: 0.05, nose: 0.52 },
  dozer: { base: 0.5, track: 0.44, power: 2.1, top: 0.7, wide: 0.34, long: 0.1, cap: 0.14, nose: 0.44 },
} as const;
export const ARM = { min: 0.42, max: 1.25, deep: -0.95, high: 0.6, wide: 0.12, cap: 0.036, pivot: 0.36 };
/** Deepest cut of a bucket or a blade in one pass. */
const BITE = 0.055;
const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b));

export class Digger {
  x: number;
  z: number;
  /** Heading, 0 towards +z. */
  a: number;
  y = 0;
  pitch = 0;
  roll = 0;
  v = 0;
  tool: Tool = 'front';
  /** Height of the lip above the wheels, and bucket opening from 0 (curled) to 1 (emptied). */
  lift = 0.12;
  tilt = 0;
  /** Earth on board of each tool. */
  load = 0;
  armLoad = 0;
  swing = 0;
  reach = 0.7;
  drop = 0.25;
  armTilt = 0;
  /** Total moved since arrival. */
  moved = 0;
  /** 0 to 1: how hard the engine works, how much the wheels spin. For sound and smoke. */
  effort = 0;
  slip = 0;
  roller = 0;
  constructor(
    readonly kind: Machine,
    x: number,
    z: number,
    a: number,
  ) {
    this.x = x;
    this.z = z;
    this.a = a;
  }
  get spec() {
    return SPECS[this.kind];
  }
  /** Middle of the front lip, on the ground plan. */
  lip(): [number, number, number] {
    const n = this.spec.nose;
    return [
      this.x + Math.sin(this.a) * n,
      this.y + this.lift - Math.sin(this.pitch) * n,
      this.z + Math.cos(this.a) * n,
    ];
  }
  /** Tip of the arm, which works behind the machine. */
  tip(): [number, number, number] {
    const b = this.a + Math.PI + this.swing;
    return [
      this.x - Math.sin(this.a) * ARM.pivot + Math.sin(b) * this.reach,
      this.y + this.drop,
      this.z - Math.cos(this.a) * ARM.pivot + Math.cos(b) * this.reach,
    ];
  }
  step(soil: Soil, q: Hands, dt: number, blocked: (x: number, z: number) => boolean) {
    const arm = this.tool === 'arm',
      drive = arm ? { go: 0, turn: 0 } : q;
    this.travel(soil, drive.go, drive.turn, dt, blocked);
    if (arm) this.backhoe(soil, q, dt);
    else this.shovel(soil, q, dt);
  }
  private travel(soil: Soil, go: number, turn: number, dt: number, blocked: (x: number, z: number) => boolean) {
    const s = this.spec,
      [sx, sz] = soil.slope(this.x, this.z, 0.16),
      dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      up = sx * dx + sz * dz,
      mud = soil.damp(this.x, this.z),
      deep = soil.depth(this.x, this.z),
      grip = (this.kind === 'dozer' ? 1.25 : 1) * (1 - 0.55 * mud) * (deep > 0.12 ? 0.6 : 1),
      full = 1 - 0.25 * (this.load / s.cap),
      want = go * s.power * full,
      push = clamp(want, -grip * 2.2, grip * 2.2) - (up * 2.4) / (1 + Math.abs(up));
    this.slip = Math.max(0, Math.abs(want) - grip * 2.2) + (Math.abs(go) > 0.1 && Math.abs(this.v) < 0.08 ? 0.5 : 0);
    // Rolling resistance holds a parked machine on moderate slopes.
    const hold = go ? -0.38 : 1.1 * (1 - 0.6 * mud);
    this.v += push * dt;
    this.v -= clamp(this.v, -(hold + 0.5) * dt * 2.2, (hold + 0.5) * dt * 2.2);
    this.v = clamp(this.v * Math.exp(-dt * (0.7 + deep * 6)), -s.top * 0.7, s.top);
    this.effort += (Math.min(1, Math.abs(go) * 0.6 + Math.abs(up) * 0.4 + this.slip * 0.3) - this.effort) * dt * 4;
    // Tracks turn on the spot, wheels need to roll.
    this.a -=
      turn *
      dt *
      (this.kind === 'dozer' ? 1.05 : 0.35 + Math.min(1, Math.abs(this.v) * 2.4)) *
      (this.v < -0.05 ? -1 : 1);
    const X = clamp(this.x + dx * this.v * dt, 0.7, SITE - 0.7),
      Z = clamp(this.z + dz * this.v * dt, 0.7, SITE - 0.7);
    if (blocked(X + dx * Math.sign(this.v) * s.base * 0.7, Z + dz * Math.sign(this.v) * s.base * 0.7)) this.v = 0;
    else {
      this.x = X;
      this.z = Z;
    }
    this.roller += this.v * dt;
    // The machine lies on its four corners.
    const c = (f: number, r: number) => {
        const px = this.x + dx * f * s.base * 0.5 + dz * r * s.track * 0.5,
          pz = this.z + dz * f * s.base * 0.5 - dx * r * s.track * 0.5;
        if (Math.abs(this.v) > 0.03) soil.press(px, pz, dx, dz, 0.006 + mud * 0.012);
        return soil.y(px, pz);
      },
      fl = c(1, -1),
      fr = c(1, 1),
      bl = c(-1, -1),
      br = c(-1, 1),
      ease = 1 - Math.exp(-dt * 11);
    this.y += ((fl + fr + bl + br) / 4 - this.y) * (this.y ? ease : 1);
    this.pitch += (Math.atan2((bl + br - fl - fr) / 2, s.base) - this.pitch) * ease;
    this.roll += (Math.atan2((fr + br - fl - bl) / 2, s.track) - this.roll) * ease;
    // Stones are heavy, but not that heavy.
    for (const o of soil.stones) {
      const ex = o.x - this.x,
        ez = o.z - this.z,
        f = ex * dx + ez * dz,
        r = ex * dz - ez * dx;
      if (Math.abs(f) < s.nose + o.r && Math.abs(r) < s.track * 0.6 + o.r && f * this.v > 0 && this.lift < 0.14) {
        o.vx = dx * this.v * 1.1 + (dz * Math.sign(r) * Math.abs(this.v)) / 5;
        o.vz = dz * this.v * 1.1 - (dx * Math.sign(r) * Math.abs(this.v)) / 5;
      }
    }
  }
  private shovel(soil: Soil, q: Hands, dt: number) {
    const s = this.spec;
    this.lift = clamp(this.lift + q.lift * dt * 0.42, -0.14, this.kind === 'dozer' ? 0.3 : 0.62);
    // The hydraulics only let the lip bite so deep: a machine that digs its own grave is no fun to drive.
    const [bx, by, bz] = this.lip();
    this.lift += Math.max(0, soil.y(bx, bz) - BITE - by);
    this.tilt += ((q.tip ? 1 : 0) - this.tilt) * (1 - Math.exp(-dt * 6));
    const [x, y, z] = this.lip(),
      dx = Math.sin(this.a),
      dz = Math.cos(this.a);
    if (this.v > 0.01 && !q.tip) {
      const got = soil.cut(x, z, dx, dz, s.wide, s.long + this.v * dt, y, s.cap * 1.25 - this.load);
      this.load += got;
      this.moved += got;
      // Cutting deep stalls the engine.
      this.v *= 1 - Math.min(0.12, got * 14);
      this.effort = Math.min(1, this.effort + got * 120);
      // Full: earth rolls off on both sides, or piles up in front.
      if (this.load > s.cap) {
        const over = this.load - s.cap;
        this.load = s.cap;
        for (const r of [-1, 1])
          soil.pour(x + dx * 0.07 + dz * r * s.wide, z + dz * 0.07 - dx * r * s.wide, over / 2, 0.07);
      }
    }
    const high = y - soil.y(x, z),
      // A blade only holds what the ground helps it to hold.
      leak = this.kind === 'dozer' && high > 0.09 ? 0.12 : 0;
    this.empty(
      soil,
      'load',
      this.tilt > 0.45 ? 0.09 : leak,
      dt,
      x + dx * 0.05,
      Math.max(y, soil.y(x, z) + 0.02),
      z + dz * 0.05,
      s.wide,
      dz,
      -dx,
    );
  }
  private backhoe(soil: Soil, q: Hands, dt: number) {
    this.swing = clamp(this.swing + q.turn * dt * 1.15, -1.45, 1.45);
    this.armTilt += ((q.tip ? 1 : 0) - this.armTilt) * (1 - Math.exp(-dt * 6));
    const [ox, , oz] = this.tip(),
      ground = soil.y(ox, oz) - this.y,
      buried = this.drop < ground,
      // The arm pulls through earth more slowly than through air.
      pace = buried ? 0.42 : 0.85;
    this.reach = clamp(this.reach + q.go * dt * pace, ARM.min, ARM.max);
    this.drop = clamp(this.drop + q.lift * dt * (buried && q.lift < 0 ? 0.24 : 0.6), ARM.deep, ARM.high);
    // Never deeper than a bite below the ground.
    this.drop = Math.max(this.drop, ground - 0.16);
    const [x, y, z] = this.tip(),
      b = this.a + Math.PI + this.swing,
      dx = -Math.sin(b),
      dz = -Math.cos(b);
    this.effort +=
      ((buried ? 0.9 : Math.min(0.5, Math.abs(q.go) + Math.abs(q.lift) + Math.abs(q.turn))) - this.effort) * dt * 5;
    if (!q.tip && (q.go < 0 || q.lift < 0)) {
      const got = soil.cut(x, z, dx, dz, ARM.wide, 0.09, y, ARM.cap - this.armLoad);
      this.armLoad += got;
      this.moved += got;
    }
    this.empty(
      soil,
      'armLoad',
      this.armTilt > 0.45 ? 0.08 : 0,
      dt,
      x,
      Math.max(y, soil.y(x, z) + 0.02),
      z,
      ARM.wide,
      dz,
      -dx,
    );
  }
  private empty(
    soil: Soil,
    k: 'load' | 'armLoad',
    rate: number,
    dt: number,
    x: number,
    y: number,
    z: number,
    wide: number,
    sx: number,
    sz: number,
  ) {
    if (!rate || this[k] <= 0) return;
    const out = Math.min(this[k], rate * dt),
      n = 4;
    this[k] = this[k] - out < 1e-7 ? 0 : this[k] - out;
    for (let i = 0; i < n; i++) {
      const r = ((i + Math.random()) / n) * 2 - 1;
      soil.spill(
        x + sx * r * wide * 0.85,
        y,
        z + sz * r * wide * 0.85,
        (Math.random() - 0.5) * 0.12,
        (Math.random() - 0.5) * 0.12,
        out / n,
      );
    }
    if (this[k] === 0) return;
  }
}
