/**
 * The body of a soldier under the player's hands: weight, breath, slopes, water, walls to climb and ground to fall on;
 * and a helicopter. Pure calculation in real units: places are in cells, everything else in metres,
 * seconds and kilograms. The town is known through `Terrain`, the enemy not at all.
 */
import { gapTo, MAP } from '@mandat/shared';
import { G, M } from './ballistics.ts';
import type { Streets } from './car.ts';

export type { HullSpec } from './hull.ts';
export { HULLS, Hull } from './hull.ts';

const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b)),
  ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
/** Something with a top one can climb on. Lengths in cells, `a`: direction its thin side faces. */
export interface Block {
  x: number;
  y: number;
  a: number;
  long: number;
  wide: number;
  /** Height of its foot, and of its top. */
  foot: number;
  top: number;
}
export interface Terrain extends Streets {
  /** Depth of the water, in metres. */
  deep?: (x: number, z: number) => number;
  /** Walls, logs, barriers around a point. */
  blocks?: (x: number, z: number) => Block[];
}
/** Eyes above the ground, in cells: standing, crouching, flat. */
export const EYES = [1.72 * M, 1.12 * M, 0.36 * M];
export type Low = 0 | 1 | 2;
export interface Steps {
  go: number;
  /** To the right. */
  side: number;
  run: boolean;
  jump: boolean;
  /** -1 to the left, 1 to the right. */
  lean?: number;
  /** Eye on the sights: small careful steps. */
  aim?: boolean;
}
/** Metres per second with twenty kilos on the back: jog, crouched, crawling, and sprint. */
export const PACE = { walk: [2.7, 1.45, 0.42], sprint: 5.9, aim: 1.25 };
/** Water: slows from the ankles, stops above the belt. */
export const WADE = { slow: 0.15, stop: 1.15 };
/** Metres: what a step takes in its stride, what is vaulted with one hand, what is climbed. */
export const CLIMB = { step: 0.34, vault: 1.25, top: 2.1 };
export interface Climbing {
  /** Seconds since it began, and in all. */
  t: number;
  long: number;
  from: [number, number, number];
  to: [number, number, number];
  /** Height the body has to pass, in cells. */
  over: number;
  vault: boolean;
}
const RADIUS = 0.25 * M,
  /** Twelve points around the body: enough to know which way a wall faces. */
  ROUND = Array.from({ length: 12 }, (_, i) => [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)]);
export class Trooper {
  y = 0;
  /** Direction the body looks in. */
  a: number;
  /** Up is positive. */
  pitch = 0;
  low: Low = 0;
  eye = EYES[0];
  /** Cells per second over the ground. */
  v = 0;
  /** Phase of the stride, for the picture and the footsteps. */
  p = 0;
  breath = 1;
  /** Out of the axis of the body, -1 to 1. */
  lean = 0;
  climb: Climbing | null = null;
  /** Going down a slope against one's will. */
  slide = false;
  /** Metres of water around the legs, and whether it was too deep to go on. */
  wet = 0;
  barred = 0;
  /** Speed of the last landing, m/s, until somebody reads it. */
  thud = 0;
  /** Seconds of limping left after a bad fall. */
  lame = 0;
  /** Seconds before the body has finished getting up or lying down. */
  moving = 0;
  /** Knees that give way at each landing, in cells. */
  dip = 0;
  private dipV = 0;
  private vx = 0;
  private vz = 0;
  private vy = 0;
  /** In the air, falling. */
  private air = false;
  private born = true;
  constructor(
    public x: number,
    public z: number,
    a: number,
    /** Kilograms on the back. */
    readonly load = 22,
  ) {
    this.a = a;
  }
  get aloft() {
    return this.air;
  }
  /** Neither arms nor legs are free. */
  get busy() {
    return !!this.climb;
  }
  /** What a heavier load costs: twenty kilos are the measure. */
  get heft() {
    return clamp(1 - (this.load - 20) * 0.011, 0.7, 1.08);
  }
  step(q: Steps, t: Terrain, dt: number) {
    this.moving = Math.max(0, this.moving - dt);
    this.lame = Math.max(0, this.lame - dt);
    this.barred = Math.max(0, this.barred - dt);
    if (this.climb) this.hoist(dt);
    else {
      this.walk(q, t, dt);
      if (q.jump) this.leap(t);
    }
    // The eye: posture, then knees.
    const want = EYES[this.low];
    this.eye += (want - this.eye) * ease(dt, this.low === 2 || this.eye < EYES[1] ? 4.6 : 8);
    this.dipV += (-this.dip * 190 - this.dipV * 19) * dt;
    this.dip += this.dipV * dt;
    const peek = q.lean && this.low < 2 && !q.run && !this.air ? q.lean : 0,
      s = Math.cos(this.a),
      c = -Math.sin(this.a),
      // Nobody leans through a wall.
      free = !peek || !t.solid(this.x - s * peek * 0.45 * M, this.z - c * peek * 0.45 * M) ? peek : 0;
    this.lean += (free - this.lean) * ease(dt, 9);
    this.born = false;
  }
  /** Height of what carries the feet: the ground, or the top of a wall low enough to be under them. */
  private under(t: Terrain, x: number, z: number, y: number) {
    let g = t.y(x, z);
    for (const b of t.blocks?.(x, z) ?? [])
      if (b.top > g && b.top <= y + CLIMB.step * M && gapTo(b, x, z) < RADIUS * 0.5) g = b.top;
    return g;
  }
  private walk(q: Steps, t: Terrain, dt: number) {
    const m = Math.min(1, Math.hypot(q.go, q.side)),
      s = Math.sin(this.a),
      c = Math.cos(this.a),
      n = m / (Math.hypot(q.go, q.side) || 1),
      dx = (s * q.go - c * q.side) * n,
      dz = (c * q.go + s * q.side) * n,
      e = 0.3 * M,
      // Slope under the feet: metres up per metre along x and z.
      gx = (t.y(this.x + e, this.z) - t.y(this.x - e, this.z)) / (2 * e),
      gz = (t.y(this.x, this.z + e) - t.y(this.x, this.z - e)) / (2 * e),
      steep = Math.hypot(gx, gz),
      up = m ? (dx * gx + dz * gz) / m : 0,
      wet = t.deep?.(this.x, this.z) ?? 0,
      grip = t.grip;
    this.wet = wet;
    if (wet > 0.35 && this.low === 2) this.low = 1;
    if (wet > 0.75 && this.low) this.low = 0;
    const run = q.run && q.go > 0.3 && Math.abs(q.side) <= q.go && !this.low && !q.aim && !this.lame && wet < 0.45,
      sprint = run && this.breath > 0.04,
      // Legs are faster on the level or gently down, and backwards or sideways slower.
      hill = Math.exp(-3.2 * Math.abs(up + 0.05)) / Math.exp(-0.16),
      way = q.go < 0 ? 0.72 : q.go < 0.3 ? 0.85 : 1,
      top =
        (sprint
          ? PACE.sprint * (0.8 + Math.min(1, this.breath * 3) * 0.2)
          : q.aim
            ? Math.min(PACE.aim, PACE.walk[this.low])
            : PACE.walk[this.low]) *
        this.heft *
        hill *
        way *
        (this.lame ? 0.45 : 1) *
        (this.moving ? 0.35 : 1) *
        (1 - 0.72 * clamp((wet - WADE.slow) / (WADE.stop - WADE.slow), 0, 1));
    // Work asked from the heart: kilos lifted uphill and thrown forward at each stride.
    const pace = this.v / M,
      heavy = (80 + this.load) / 100,
      work = (pace * (0.9 + Math.max(0, up) * 6.5 + wet * 1.2) + Math.max(0, pace - 3.4) * 3.1) * heavy * heavy;
    this.breath = clamp(this.breath + (work > 5 ? -(work - 5) / 145 : (1 - work / 6.5) / 15) * dt, 0, 1);
    if (this.air) {
      // Nobody steers in the air.
      this.vy -= G * dt;
    } else {
      const slip = 0.85 * grip,
        hold = this.low === 2 ? 1.25 : 1;
      this.slide = steep > slip * hold;
      const ax = dx * top - this.vx,
        az = dz * top - this.vz,
        want = Math.hypot(ax, az),
        // Boots push on the ground no harder than they grip it: leaning a body takes time, more with a load.
        push = Math.min((m ? 9 : 12) * this.heft, 0.85 * G * grip) * (this.slide ? 0.1 : 1) * dt,
        k = want > push ? push / want : 1;
      this.vx += ax * k;
      this.vz += az * k;
      if (this.slide) {
        // Down the line of the slope, held back by what friction is left.
        const f = 1 / Math.hypot(1, steep),
          pull = G * f * f * (steep - 0.6 * slip) * dt;
        this.vx -= (gx / steep) * pull;
        this.vz -= (gz / steep) * pull;
      }
    }
    this.travel(t, dt);
    const g = this.under(t, this.x, this.z, this.y);
    if (this.born) this.y = g;
    if (this.air) {
      this.y += this.vy * dt * M;
      if (this.y <= g) this.land(g);
    } else if (this.y - g > 0.3 * M) {
      // The ground is gone.
      this.air = true;
      this.vy = 0;
    } else this.y = g;
    this.v = Math.hypot(this.vx, this.vz) * M;
    if (!this.air) this.p += (this.v / M) * dt * (Math.PI / stride(this.v / M));
  }
  /** Moves the body, sliding along whatever stands in the way. */
  private travel(t: Terrain, dt: number) {
    const go = Math.hypot(this.vx, this.vz) * dt * M;
    if (!go) return;
    const n = Math.max(1, Math.ceil(go / (0.12 * M)));
    for (let k = 0; k < n; k++) {
      const X = this.x + (this.vx * dt * M) / n,
        Z = this.z + (this.vz * dt * M) / n,
        d = t.deep?.(X, Z) ?? 0;
      if (d > WADE.stop && d > this.wet) {
        // Nobody swims with twenty kilos of steel.
        this.vx = this.vz = 0;
        this.barred = 1.2;
        return;
      }
      let nx = 0,
        nz = 0;
      for (const [a, b] of ROUND)
        if (t.solid(X + a * RADIUS, Z + b * RADIUS)) {
          nx -= a;
          nz -= b;
        }
      const l = Math.hypot(nx, nz);
      if (l > 0.01) this.brush(nx / l, nz / l);
      else if (t.solid(X, Z)) {
        this.vx = this.vz = 0;
        return;
      }
      let x = this.x + (this.vx * dt * M) / n,
        z = this.z + (this.vz * dt * M) / n;
      if (l > 0.01 && ROUND.some(([a, b]) => t.solid(x + a * RADIUS * 0.8, z + b * RADIUS * 0.8))) {
        // In a corner: away from it, a hair at a time.
        x = this.x + (nx / l) * 0.02 * M;
        z = this.z + (nz / l) * 0.02 * M;
        if (t.solid(x, z)) return;
      }
      for (const b of t.blocks?.(x, z) ?? []) {
        if (b.top <= this.y + CLIMB.step * M || b.foot > this.y + EYES[this.low]) continue;
        const s = Math.sin(b.a),
          c = Math.cos(b.a),
          u = (x - b.x) * c - (z - b.y) * s,
          w = (x - b.x) * s + (z - b.y) * c,
          pu = clamp(u, -b.long, b.long),
          pw = clamp(w, -b.wide, b.wide);
        let eu = u - pu,
          ew = w - pw,
          far = Math.hypot(eu, ew);
        if (far >= RADIUS) continue;
        let out = RADIUS - far;
        if (far < 1e-6) {
          // Inside: by the nearest side.
          const a = b.long - Math.abs(u),
            q = b.wide - Math.abs(w);
          [eu, ew, far] = a < q ? [Math.sign(u) || 1, 0, 1] : [0, Math.sign(w) || 1, 1];
          out = Math.min(a, q) + RADIUS;
        }
        const ox = (eu * c + ew * s) / far,
          oz = (-eu * s + ew * c) / far;
        // Shoved aside by a car, not thrown across the street.
        out = Math.min(out, 0.2 * M);
        x += ox * out;
        z += oz * out;
        this.brush(ox, oz);
      }
      // Pushed by one thing into another: better stay where we are.
      if (t.solid(x, z) && !t.solid(this.x, this.z)) return;
      this.x = x;
      this.z = z;
    }
  }
  /** Keeps the part of the speed that goes along a wall. */
  private brush(nx: number, nz: number) {
    const k = this.vx * nx + this.vz * nz;
    if (k >= 0) return;
    this.vx -= k * nx;
    this.vz -= k * nz;
  }
  private land(g: number) {
    const v = -this.vy;
    this.y = g;
    this.air = false;
    this.vy = 0;
    this.thud = Math.max(this.thud, v);
    this.dipV -= Math.min(0.5, v * 0.045);
    // Two metres and a half with a full kit: ankles remember it.
    if (v > 7) this.lame = Math.max(this.lame, (v - 6) * 3);
    const keep = clamp(1.25 - v * 0.13, 0.2, 1);
    this.vx *= keep;
    this.vz *= keep;
  }
  /** Over the wall in front, onto it, or simply up. */
  private leap(t: Terrain) {
    if (this.air || this.moving) return;
    if (this.low) {
      this.rise();
      return;
    }
    if (this.breath < 0.08) return;
    const c = this.reach(t);
    if (c) {
      this.climb = c;
      this.breath = Math.max(0, this.breath - (c.vault ? 0.06 : 0.14) / this.heft);
      return;
    }
    if (this.wet > 0.4 || this.lame) return;
    this.air = true;
    // Forty-five centimetres without a load, twenty-five with a machine gun.
    this.vy = 2.95 * this.heft ** 1.2;
    this.breath = Math.max(0, this.breath - 0.045);
  }
  /** What can be climbed in front, if anything. */
  reach(t: Terrain): Climbing | null {
    const s = Math.sin(this.a),
      c = Math.cos(this.a),
      eye = 0.85 * M;
    let best: Climbing | null = null,
      near = 9;
    for (const b of t.blocks?.(this.x, this.z) ?? []) {
      const h = (b.top - this.y) / M;
      if (h < CLIMB.step || h > CLIMB.top * this.heft) continue;
      // First and last points of the wall on the way ahead.
      let first = -1,
        last = -1;
      for (let d = 0; d <= 3.2 * M; d += 0.05 * M)
        if (gapTo(b, this.x + s * d, this.z + c * d) < 0.04 * M) {
          if (first < 0) first = d;
          last = d;
        }
      if (first < 0 || first > eye || first > near) continue;
      near = first;
      const thin = last - first < 1 * M,
        beyond = last + 0.45 * M,
        [fx, fz] = [this.x + s * beyond, this.z + c * beyond],
        vault = h <= CLIMB.vault && thin && !t.solid(fx, fz) && (t.deep?.(fx, fz) ?? 0) < WADE.stop,
        d = vault ? beyond : first + Math.min(0.3 * M, b.wide),
        [x, z] = [this.x + s * d, this.z + c * d];
      if (t.solid(x, z)) continue;
      best = {
        t: 0,
        long: (vault ? 0.62 + h * 0.34 : 0.75 + h * 0.62) / this.heft,
        from: [this.x, this.y, this.z],
        to: [x, vault ? this.y : b.top, z],
        over: b.top,
        vault,
      };
    }
    return best;
  }
  /** Hands on the wall, a knee, then the other side. */
  private hoist(dt: number) {
    const q = this.climb!;
    q.t += dt;
    const k = Math.min(1, q.t / q.long),
      // Up first, forward later.
      f = k < 0.3 ? 0.12 * (k / 0.3) : 0.12 + 0.88 * smooth((k - 0.3) / 0.7),
      u = smooth(Math.min(1, k / 0.55)),
      top = q.over + (q.vault ? 0.12 * M : 0);
    this.x = q.from[0] + (q.to[0] - q.from[0]) * f;
    this.z = q.from[2] + (q.to[2] - q.from[2]) * f;
    this.y =
      q.vault && k > 0.62 ? top + (q.to[1] - top) * smooth((k - 0.62) / 0.38) : q.from[1] + (top - q.from[1]) * u;
    this.vx = ((q.to[0] - q.from[0]) / q.long / M) * (q.vault ? 0.8 : 0);
    this.vz = ((q.to[2] - q.from[2]) / q.long / M) * (q.vault ? 0.8 : 0);
    this.v = 0;
    this.p += dt * 5;
    if (k < 1) return;
    this.climb = null;
    // The ground on the other side may be lower: the last part is a drop.
    this.air = true;
    this.vy = 0;
    this.dipV -= 0.05;
  }
  /** Standing, crouching, standing: one key. */
  duck() {
    this.go(this.low === 1 ? 0 : 1);
  }
  /** On the belly, and up again. */
  lie() {
    this.go(this.low === 2 ? 0 : 2);
  }
  rise() {
    this.go(this.low === 2 ? 1 : 0);
  }
  private go(l: Low) {
    if (this.climb || this.air || l === this.low) return;
    // Getting up from the ground with a pack takes more than a second.
    this.moving = (l === 2 ? 0.75 : this.low === 2 ? (l ? 0.7 : 1.25) : 0.28) / this.heft;
    this.low = l;
  }
  /** Thrown to the ground, or shoved by a blast: m/s. */
  shove(vx: number, vy: number, vz: number) {
    if (this.climb) return;
    this.vx += vx;
    this.vz += vz;
    if (vy > 0.8) {
      this.air = true;
      this.vy = Math.max(this.vy, vy);
    }
  }
}
const smooth = (k: number) => {
  const q = clamp(k, 0, 1);
  return q * q * (3 - 2 * q);
};
/** Length of one step at this pace, in metres: longer strides when one runs, not only quicker ones. */
export const stride = (v: number) => clamp(0.42 + v * 0.235, 0.42, 1.75);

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
  /** `lift`: up or down. Tilting is what makes it move; `aim`: where the pilot looks, the nose follows. */
  step(
    q: { go: number; side: number; lift: number },
    aim: number,
    floor: (x: number, z: number) => number,
    dt: number,
  ) {
    const s = Math.sin(this.a),
      c = Math.cos(this.a),
      d = Math.atan2(Math.sin(aim - this.a), Math.cos(aim - this.a)),
      low = this.y < floor(this.x, this.z) + 1.2 * M;
    // Speed ahead and to the right, m/s. Hands off the stick, the pilot tilts back until the machine hangs still.
    const go = (this.vx * s + this.vz * c) / M,
      side = (this.vz * s - this.vx * c) / M,
      wish = (k: number, v: number, most: number) => (k ? k * most : clamp(v * -0.05, -0.26, 0.26)) * (low ? 0.2 : 1);
    this.a += d * ease(dt, 2.6);
    this.pitch += (wish(q.go, go, 0.36) - this.pitch) * ease(dt, 2.2);
    this.roll += (wish(q.side, side, 0.42) + clamp(d, -0.5, 0.5) * -0.3 - this.roll) * ease(dt, 2.2);
    // The rotor carries the weight; whatever is tilted pulls: g times the slope, against the air.
    const pull = Math.tan(this.pitch) * G,
      over = Math.tan(this.roll) * G,
      air = 0.0021 * Math.hypot(go, side) + 0.012;
    this.vx += ((s * pull - c * over) * M - this.vx * air) * dt;
    this.vz += ((c * pull + s * over) * M - this.vz * air) * dt;
    this.vy += (q.lift * 1.1 - this.vy) * ease(dt, 2.2);
    this.x = clamp(this.x + this.vx * dt, 1, MAP - 1);
    this.z = clamp(this.z + this.vz * dt, 1, MAP - 1);
    const g = floor(this.x, this.z);
    this.y = clamp(this.y + this.vy * dt, g + 0.3 * M, g + 6);
    if (this.y <= g + 0.4 * M) {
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
