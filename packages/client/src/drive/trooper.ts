/**
 * Bodies and engines of war under the player's hands: a soldier on foot, a tracked vehicle with its turret, a
 * helicopter, and the weapons they carry. Pure calculation; the town is known through `Streets`, the enemy not at all.
 */
import { MAP } from '@mandat/shared';
import type { Streets } from './car.ts';

const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b)),
  ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
/** Eyes above the ground: standing, crouching, flat. */
export const EYES = [0.172, 0.118, 0.04];
export type Low = 0 | 1 | 2;
export interface Steps {
  go: number;
  /** To the right. */
  side: number;
  run: boolean;
  jump: boolean;
}
export class Trooper {
  y = 0;
  /** Direction the body looks in. */
  a: number;
  /** Up is positive. */
  pitch = 0;
  low: Low = 0;
  eye = EYES[0];
  v = 0;
  /** Phase of the stride, for the picture and the footsteps. */
  p = 0;
  breath = 1;
  private vx = 0;
  private vz = 0;
  private vy = 0;
  private up = 0;
  constructor(
    public x: number,
    public z: number,
    a: number,
  ) {
    this.a = a;
  }
  get aloft() {
    return this.up > 0.002;
  }
  step(q: Steps, t: Streets, dt: number) {
    const m = Math.min(1, Math.hypot(q.go, q.side)),
      run = q.run && q.go > 0 && !this.low && this.breath > 0.05,
      top = [run ? 0.62 : 0.3, 0.15, 0.06][this.low],
      s = Math.sin(this.a),
      c = Math.cos(this.a),
      n = m / (Math.hypot(q.go, q.side) || 1),
      wx = (s * q.go - c * q.side) * n * top,
      wz = (c * q.go + s * q.side) * n * top,
      k = ease(dt, this.aloft ? 1.2 : 11 * Math.max(0.5, t.grip));
    this.breath = clamp(this.breath + (run && m ? -dt / 9 : dt / 6), 0, 1);
    this.vx += (wx - this.vx) * k;
    this.vz += (wz - this.vz) * k;
    const X = this.x + this.vx * dt,
      Z = this.z + this.vz * dt,
      r = 0.035;
    if (!t.solid(X + Math.sign(this.vx) * r, this.z)) this.x = X;
    else this.vx = 0;
    if (!t.solid(this.x, Z + Math.sign(this.vz) * r)) this.z = Z;
    else this.vz = 0;
    this.v = Math.hypot(this.vx, this.vz);
    this.p += this.v * dt * 26;
    if (q.jump && !this.aloft && this.low < 2) {
      this.vy = 0.42;
      this.up = 0.003;
      if (this.low) this.low = 0;
    }
    if (this.up > 0) {
      this.vy -= 1.5 * dt;
      this.up = Math.max(0, this.up + this.vy * dt);
    }
    const g = t.y(this.x, this.z) + this.up;
    this.y = this.y ? this.y + (g - this.y) * (this.up ? 1 : ease(dt, 16)) : g;
    this.eye += (EYES[this.low] - this.eye) * ease(dt, 9);
  }
  duck() {
    this.low = ((this.low + 1) % 3) as Low;
  }
}

/** A weapon, from the trigger to the empty magazine. */
export interface GunSpec {
  name: string;
  clip: number;
  /** Seconds between two rounds, and to reload. */
  gap: number;
  reload: number;
  auto: boolean;
  /** Scatter at rest, in radians, and what each round adds. */
  loose: number;
  kick: number;
  /** Cells per second of what is fired; 0: a bullet, seen as instant. */
  shell: number;
  reach: number;
}
export const GUNS = {
  rifle: {
    name: 'Fusil d’assaut',
    clip: 30,
    gap: 0.11,
    reload: 2.1,
    auto: true,
    loose: 0.004,
    kick: 0.006,
    shell: 0,
    reach: 6,
  },
  tube: {
    name: 'Lance-missiles',
    clip: 1,
    gap: 0.5,
    reload: 4,
    auto: false,
    loose: 0.002,
    kick: 0.03,
    shell: 6,
    reach: 7,
  },
  cannon: { name: 'Canon', clip: 1, gap: 0.2, reload: 3.2, auto: false, loose: 0.001, kick: 0.02, shell: 16, reach: 8 },
  howitzer: {
    name: 'Obusier',
    clip: 1,
    gap: 0.2,
    reload: 6,
    auto: false,
    loose: 0.002,
    kick: 0.03,
    shell: 9,
    reach: 12,
  },
  twin: { name: 'Bitube', clip: 60, gap: 0.08, reload: 3, auto: true, loose: 0.008, kick: 0.003, shell: 0, reach: 7 },
  pods: {
    name: 'Mitrailleuse de nez',
    clip: 80,
    gap: 0.09,
    reload: 3.5,
    auto: true,
    loose: 0.012,
    kick: 0.002,
    shell: 0,
    reach: 6,
  },
} satisfies Record<string, GunSpec>;
export class Gun {
  left: number;
  /** Seconds before the next round. */
  wait = 0;
  loading = 0;
  heat = 0;
  /** 1 at the moment of a shot, 0 a little later. */
  jolt = 0;
  private held = false;
  constructor(readonly spec: GunSpec) {
    this.left = spec.clip;
  }
  /** Scatter of the next round: `aim` 1 with the eye on the sights, `move` 0 to 1. */
  spread(aim: number, move: number) {
    return this.spec.loose * (1 - aim * 0.75) * (1 + move * 2.5) + this.heat * this.spec.kick * (1 - aim * 0.45);
  }
  reload() {
    if (!this.loading && this.left < this.spec.clip) this.loading = this.spec.reload;
  }
  /** True when a round leaves the barrel. */
  step(trigger: boolean, dt: number): boolean {
    this.wait = Math.max(0, this.wait - dt);
    this.heat = Math.max(0, this.heat - dt * 5);
    this.jolt = Math.max(0, this.jolt - dt * 9);
    const press = trigger && (this.spec.auto || !this.held);
    this.held = trigger;
    if (this.loading) {
      this.loading = Math.max(0, this.loading - dt);
      if (!this.loading) this.left = this.spec.clip;
      return false;
    }
    if (!this.left) {
      this.reload();
      return false;
    }
    if (!press || this.wait > 0) return false;
    this.left--;
    this.wait = this.spec.gap;
    this.heat = Math.min(6, this.heat + 1);
    this.jolt = 1;
    if (!this.left) this.reload();
    return true;
  }
}

/** Tracks, a hull that lies on the ground, and a turret that takes its time. */
export class Hull {
  y = 0;
  v = 0;
  pitch = 0;
  roll = 0;
  /** Turret and barrel, in world directions. */
  top: number;
  lift = 0;
  roller = 0;
  /** Recoil still in the hull. */
  rock = 0;
  bump = 0;
  constructor(
    public x: number,
    public z: number,
    public a: number,
    readonly spec: { top: number; long: number; wide: number; turn: number },
  ) {
    this.top = a;
  }
  /** `worn`: 0 as new, 1 about to burn; a broken track pulls to one side. */
  step(
    q: { go: number; turn: number },
    aim: number,
    lift: number,
    worn: number,
    t: Streets,
    dt: number,
    others: { x: number; z: number }[] = [],
  ) {
    const s = this.spec,
      lame = worn > 0.7 ? 1 : 0,
      top = s.top * (worn > 0.7 ? 0.45 : worn > 0.4 ? 0.8 : 1) * (t.paved(this.x, this.z) ? 1.2 : 1),
      was = this.v;
    this.v += clamp(q.go * top * (q.go < 0 ? 0.5 : 1) - this.v, -dt * 1.6, dt * (q.go ? 0.7 : 1.1));
    this.a -= (q.turn * s.turn * (this.v < -0.05 ? -1 : 1) + lame * this.v * 0.35) * dt;
    const dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      X = this.x + dx * this.v * dt,
      Z = this.z + dz * this.v * dt,
      f = Math.sign(this.v) * s.long,
      hit =
        [-1, 0, 1].some((r) => t.solid(X + dx * f + dz * r * s.wide, Z + dz * f - dx * r * s.wide)) ||
        others.some((o) => (o.x - X) ** 2 + (o.z - Z) ** 2 < 0.05 && ((o.x - X) * dx + (o.z - Z) * dz) * this.v > 0);
    if (hit) {
      this.bump = Math.max(this.bump, Math.abs(this.v));
      this.v = 0;
    } else {
      this.x = X;
      this.z = Z;
    }
    this.roller += this.v * dt;
    this.rock = Math.max(0, this.rock - dt * 3);
    const d = Math.atan2(Math.sin(aim - this.top), Math.cos(aim - this.top));
    this.top += clamp(d, -1.1 * dt, 1.1 * dt);
    this.lift += clamp(clamp(lift, -0.12, 0.45) - this.lift, -0.5 * dt, 0.5 * dt);
    const at = (a: number, b: number) => t.y(this.x + dx * a + dz * b, this.z + dz * a - dx * b),
      fr = at(s.long, 0),
      bk = at(-s.long, 0),
      r = at(0, s.wide),
      l = at(0, -s.wide),
      k = ease(dt, 9);
    this.y = this.y ? this.y + ((fr + bk + r + l) / 4 - this.y) * k : (fr + bk) / 2;
    this.pitch += (Math.atan2(bk - fr, s.long * 2) - clamp(((this.v - was) / dt) * 0.03, -0.05, 0.05) - this.pitch) * k;
    this.roll += (Math.atan2(r - l, s.wide * 2) + lame * 0.07 - this.roll) * k;
  }
}
export class Copter {
  vx = 0;
  vz = 0;
  vy = 0;
  pitch = 0;
  roll = 0;
  constructor(
    public x: number,
    public y: number,
    public z: number,
    public a: number,
  ) {}
  /** `lift`: up or down. Tilting is what makes it move. */
  step(
    q: { go: number; side: number; lift: number },
    aim: number,
    floor: (x: number, z: number) => number,
    dt: number,
  ) {
    const s = Math.sin(this.a),
      c = Math.cos(this.a),
      d = Math.atan2(Math.sin(aim - this.a), Math.cos(aim - this.a)),
      low = this.y < floor(this.x, this.z) + 0.12;
    this.a += d * ease(dt, 2.6);
    this.pitch += (q.go * 0.32 * (low ? 0.2 : 1) - this.pitch) * ease(dt, 2.4);
    this.roll += (q.side * 0.34 * (low ? 0.2 : 1) + clamp(d, -0.5, 0.5) * -0.3 - this.roll) * ease(dt, 2.4);
    this.vx += ((s * this.pitch - c * this.roll) * 7 - this.vx * 1.05) * dt;
    this.vz += ((c * this.pitch + s * this.roll) * 7 - this.vz * 1.05) * dt;
    this.vy += (q.lift * 1.1 - this.vy) * ease(dt, 2.2);
    this.x = clamp(this.x + this.vx * dt, 1, MAP - 1);
    this.z = clamp(this.z + this.vz * dt, 1, MAP - 1);
    const g = floor(this.x, this.z);
    this.y = clamp(this.y + this.vy * dt, g + 0.03, g + 6);
    if (this.y <= g + 0.04) {
      this.vx *= Math.exp(-dt * 6);
      this.vz *= Math.exp(-dt * 6);
    }
  }
}
/** Distance along a ray to an upright capsule, or Infinity. All lengths in cells; `d` is of length 1. */
export function hits(
  o: [number, number, number],
  d: [number, number, number],
  x: number,
  y: number,
  z: number,
  h: number,
  r: number,
): number {
  const flat = d[0] ** 2 + d[2] ** 2;
  if (flat < 1e-6) return Infinity;
  const t = ((x - o[0]) * d[0] + (z - o[2]) * d[2]) / flat;
  if (t < 0) return Infinity;
  const ex = o[0] + d[0] * t - x,
    ez = o[2] + d[2] * t - z,
    ey = o[1] + d[1] * t;
  return ex * ex + ez * ez < r * r && ey > y - r * 0.3 && ey < y + h ? t : Infinity;
}
