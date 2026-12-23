/**
 * Everything that grows on a building site. A bush bends under a machine and springs back, or stays flat once a track
 * went over it; a tree topples with its own weight, bounces on its crown and lies there like the log it has become;
 * and what loses the earth around its roots comes down by itself.
 */
import type { Soil } from './soil.ts';

export interface Plant {
  x: number;
  y: number;
  z: number;
  tall: number;
  /** Radius of the crown. */
  crown: number;
  tree: boolean;
  /** Which way it leans, and by what angle. */
  a: number;
  lean: number;
  /** Speed of the fall, or of the swing. */
  v: number;
  rooted: boolean;
  /** Angle a crushed plant keeps. */
  set: number;
  /** Ground level when it was planted. */
  foot: number;
  /** Height speed once torn off. */
  vy: number;
}
/** The machine at work, as plants feel it. */
export interface Heavy {
  x: number;
  z: number;
  a: number;
  v: number;
  /** Half width, front and back of what touches plants. */
  half: number;
  nose: number;
  tail: number;
}
export const FLAT = 1.52;
const PULL = 3.4;
const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b));

export class Plants {
  readonly list: Plant[] = [];
  /** Trees that hit the ground since last time, with the place where the crown landed. */
  readonly thuds: { x: number; z: number; size: number }[] = [];
  private beat = 0;
  constructor(private soil: Soil) {}
  add(x: number, y: number, z: number, tall: number, crown: number, tree: boolean): Plant {
    const p: Plant = {
      x,
      y,
      z,
      tall,
      crown,
      tree,
      a: 0,
      lean: 0,
      v: 0,
      rooted: true,
      set: 0,
      foot: this.soil.y(x, z),
      vy: 0,
    };
    this.list.push(p);
    return p;
  }
  /** Returns how many trees just gave way under the machine. */
  step(dt: number, m: Heavy | null): number {
    let gave = 0;
    this.beat = (this.beat + 1) % 12;
    this.list.forEach((p, i) => {
      // The ground is looked at in turn: nothing falls faster than that.
      if (i % 12 === this.beat && p.rooted) this.roots(p);
      if (m && this.meet(p, m, dt)) gave++;
      if (!p.rooted) this.drop(p, dt);
      else if (!p.tree && (p.lean !== p.set || p.v)) {
        // A stem is a damped spring around the angle it has kept.
        p.v += ((p.set - p.lean) * 90 - p.v * 7) * dt;
        p.lean = clamp(p.lean + p.v * dt, 0, FLAT);
        if (Math.abs(p.v) < 0.01 && Math.abs(p.lean - p.set) < 0.002) {
          p.v = 0;
          p.lean = p.set;
        }
      }
    });
    return gave;
  }
  /** Dug away, the earth no longer holds the plant: it leans towards the hole. */
  private roots(p: Plant) {
    const gone = p.foot - this.soil.y(p.x, p.z),
      [a, b] = this.soil.slope(p.x, p.z, 0.1);
    if (gone < (p.tree ? 0.07 : 0.025) && !(p.tree && Math.hypot(a, b) > 1.1)) return;
    this.tear(p, Math.hypot(a, b) > 0.02 ? Math.atan2(-a, -b) : p.x * 37);
  }
  private tear(p: Plant, a: number) {
    if (!p.rooted) return;
    p.rooted = false;
    if (p.lean < 0.1) p.a = a;
    p.v = Math.max(p.v, 0.35);
    if (!p.tree) return;
    // The roots come out with their earth.
    const r = 0.04,
      vol = this.soil.cut(p.x, p.z, Math.sin(a), Math.cos(a), r, r * 2, this.soil.y(p.x, p.z) - 0.025, 0.0004);
    for (let k = 0; k < 8 && vol; k++) {
      const w = k * 0.785;
      this.soil.spill(p.x, p.y + 0.02, p.z, Math.sin(w) * 0.14, Math.cos(w) * 0.14, vol / 8, 0.35);
    }
  }
  /** The machine meets the plant. True: a tree gave way. */
  private meet(p: Plant, m: Heavy, dt: number) {
    const reach = p.rooted ? 0 : p.tall;
    if (Math.abs(p.x - m.x) + Math.abs(p.z - m.z) > 1.2 + reach) return false;
    const s = Math.sin(m.a),
      c = Math.cos(m.a),
      way = m.v < 0 ? -1 : 1;
    if (p.rooted) {
      const X = p.x - m.x,
        Z = p.z - m.z,
        f = X * s + Z * c,
        r = X * c - Z * s,
        wide = m.half + p.crown * (p.tree ? 0.15 : 0.6);
      if (Math.abs(r) > wide || f > m.nose + p.crown * 0.3 || f < -m.tail - p.crown * 0.3) return false;
      const a = m.a + (way < 0 ? Math.PI : 0) + clamp(r / wide, -1, 1) * 0.6 * way;
      if (p.tree) {
        if (Math.abs(m.v) < 0.05) return false;
        this.tear(p, a);
        return true;
      }
      // Bent ahead of the machine; what goes right under it never stands up again.
      if (p.lean < 0.2) p.a = a;
      const under = Math.min(m.nose - f, f + m.tail) > 0.06 && Math.abs(r) < m.half,
        to = under ? FLAT - 0.12 : 0.9;
      p.lean = Math.max(p.lean, Math.min(to, p.lean + dt * 9));
      p.v = 0;
      if (under) p.set = Math.max(p.set, 1.1 + ((p.x * 53) % 1) * 0.3);
      return false;
    }
    if (Math.abs(m.v) < 0.02) return false;
    // Lying down: a log pushed by one end turns around, pushed in the middle it goes straight.
    const L = p.tall * Math.sin(p.lean),
      dx = Math.sin(p.a),
      dz = Math.cos(p.a);
    for (const u of [0, 0.35, 0.7, 1]) {
      const X = p.x + dx * L * u - m.x,
        Z = p.z + dz * L * u - m.z,
        f = X * s + Z * c;
      if (Math.abs(X * c - Z * s) > m.half || f > m.nose + 0.03 || f < -m.tail - 0.03) continue;
      // Only what stands at the front of the movement is pushed: the rest is driven over.
      if (way > 0 ? f < m.nose - 0.16 : f > -m.tail + 0.16) continue;
      const by = m.v * dt,
        k = u - 0.5;
      p.x += s * by * (1 - Math.abs(k) * 0.6);
      p.z += c * by * (1 - Math.abs(k) * 0.6);
      if (L > 0.05) p.a += ((s * dz - c * dx) * by * k * 2.4) / L;
      break;
    }
    return false;
  }
  /** A fall is a pendulum upside down: slow at first, then all at once, until the crown meets the ground. */
  private drop(p: Plant, dt: number) {
    const o = this.soil,
      base = o.y(p.x, p.z);
    if (p.y > base) {
      p.vy -= PULL * dt;
      p.y = Math.max(base, p.y + p.vy * dt);
    } else {
      // Buried or not, it never sinks through what it was pushed onto.
      p.vy = 0;
      if (base - p.y < 0.05) p.y = base;
    }
    const s = p.tall * Math.sin(p.lean),
      tip = o.y(p.x + Math.sin(p.a) * s, p.z + Math.cos(p.a) * s),
      // Lowest the crown can go: branches give way by half.
      rest = Math.acos(clamp((tip + p.crown * 0.5 - p.y) / p.tall, -0.6, 0.98));
    if (p.lean < rest - 0.004) {
      p.v += ((PULL * 1.5) / p.tall) * Math.sin(Math.max(0.05, p.lean)) * dt;
      p.v *= 1 - 0.25 * dt; // Leaves hold the air.
      p.lean += p.v * dt;
      if (p.lean < rest) return;
      p.lean = rest;
      if (p.tree && p.v > 0.8)
        this.thuds.push({ x: p.x + Math.sin(p.a) * s * 0.75, z: p.z + Math.cos(p.a) * s * 0.75, size: p.tall });
      p.v = p.v > 0.5 ? -p.v * 0.22 : 0;
      p.lean += p.v * dt;
    } else {
      if (p.v < 0) p.lean += p.v * dt;
      p.v = p.v < -0.02 ? p.v + PULL * dt : 0;
      if (p.lean > rest) p.lean += (rest - p.lean) * Math.min(1, dt * 12);
    }
  }
}
