/**
 * Everything that grows on a building site. A bush bends under a machine and springs back, or stays flat once a track
 * went over it. A tree pushes back with the strength of its trunk: a light machine only bends it, a strong one breaks
 * it or tears it out with a disc of earth. It topples with its own weight, bounces on its crown and lies there like the
 * log it has become. What loses the earth around its roots comes down by itself.
 */
import { clamp, GRAVITY, METRES } from './scale.ts';
import type { Soil } from './soil.ts';

/** Newtons per square metre at which green wood gives way, and what a trunk weighs. */
const WOOD = 50e6,
  GREEN = 950;
/** Bend of a trunk when it breaks or leaves the ground, in radians. */
const YIELD = 0.13;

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
  /** Thickness of the trunk at the foot, and weight, in metres and kilos. */
  thick: number;
  mass: number;
  /** Broken above the ground: height of the stump. Torn out with its roots: 0. */
  stump: number;
  /** Radius of the disc of earth the roots lifted with them, 0 while it stands or if it broke. */
  plate: number;
  /** How much its leaves still tremble. */
  shake: number;
  /** Cleared of its branches, carried by a claw or a hook. */
  held: boolean;
  /** Buried under tarmac: no longer there. */
  gone: boolean;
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
  /** Height above the ground at which it pushes, and its weight, in metres and kilos. */
  high: number;
  mass: number;
  /** Top of the cab above the ground, in cells: a trunk that comes down on it stays on it. */
  roof?: number;
  /** Middle of the boom, the stick and the tool, from the foot to the tip, in cells. */
  limbs?: [number, number, number][];
}
/** Half thickness of a boom, in cells. */
const BEAM = 0.22 / METRES;
export const FLAT = 1.52;
const PULL = GRAVITY;

export class Plants {
  readonly list: Plant[] = [];
  /** Trees that hit the ground since last time, with the place where the crown landed. */
  readonly thuds: { x: number; z: number; size: number }[] = [];
  /** Trunks that broke or roots that let go, for the ear. */
  readonly cracks: { x: number; z: number; size: number }[] = [];
  /** Force the plants opposed to the machine at the last step, in newtons. */
  force = 0;
  private beat = 0;
  constructor(private soil: Soil) {}
  add(x: number, y: number, z: number, tall: number, crown: number, tree: boolean): Plant {
    // A tree ten metres high has a trunk of about twenty-five centimetres.
    const H = tall * METRES,
      thick = tree ? 0.02 + H * 0.0235 * (0.85 + ((x * 31 + z * 17) % 1) * 0.35) : 0.012 + H * 0.012,
      p: Plant = {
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
        thick,
        mass: 0.785 * thick * thick * H * 0.55 * GREEN * 1.5,
        stump: 0,
        plate: 0,
        shake: 0,
        held: false,
        gone: false,
      };
    this.list.push(p);
    return p;
  }
  /** Moment the trunk stands before it snaps, and the roots before they let go: less in soaked earth. In newton-metres. */
  static strength(p: Plant, wet: number): { stem: number; roots: number } {
    const stem = (WOOD * Math.PI * p.thick ** 3) / 32,
      // Some have deep roots, some shallow ones.
      deep = 0.72 + ((p.x * 53 + p.z * 29) % 1) * 0.62;
    return { stem, roots: stem * deep * (1 - 0.55 * wet) };
  }
  /** Returns how many trees just gave way under the machine. */
  step(dt: number, m: Heavy | null): number {
    let gave = 0;
    this.force = 0;
    this.beat = (this.beat + 1) % 12;
    this.list.forEach((p, i) => {
      if (p.shake) p.shake = p.shake < 0.002 ? 0 : p.shake * Math.exp(-dt * 1.6);
      if (p.held || p.gone) return;
      if (i % 12 === this.beat && !p.tree && this.soil.tarred(p.x, p.z)) {
        p.gone = true;
        return;
      }
      // The ground is looked at in turn: nothing falls faster than that.
      if (i % 12 === this.beat && p.rooted) this.roots(p);
      const touched = m ? this.meet(p, m, dt) || this.brush(p, m) : 0;
      if (touched === 2) gave++;
      if (!p.rooted) this.drop(p, dt, m);
      else if (!touched && (p.lean !== p.set || p.v)) {
        // A stem is a damped spring around the angle it has kept: a tall tree swings slowly.
        const w = p.tree ? 26 / Math.max(0.4, p.tall) : 90;
        p.v += ((p.set - p.lean) * w - p.v * (p.tree ? 1.8 : 7)) * dt;
        p.lean = clamp(p.lean + p.v * dt, p.tree ? -FLAT : 0, FLAT);
        if (Math.abs(p.v) < 0.004 && Math.abs(p.lean - p.set) < 0.002) {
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
  /** Out of the ground, roots and earth together. */
  private tear(p: Plant, a: number) {
    if (!p.rooted) return;
    p.rooted = false;
    if (p.lean < 0.02) p.a = a;
    p.v = Math.max(p.v, 0.12);
    if (!p.tree) return;
    p.shake = 1;
    p.plate = clamp((p.thick * 3.4) / METRES, 0.03, 0.16);
    this.cracks.push({ x: p.x, z: p.z, size: p.thick });
    const r = p.plate * 0.8,
      s = Math.sin(p.a),
      c = Math.cos(p.a),
      vol = this.soil.cut(p.x, p.z, s, c, r, r * 2, this.soil.y(p.x, p.z) - r * 0.45, 0.0025, 0.004);
    // Most of it stays between the roots for a while, then crumbles at the foot of the hole.
    for (let k = 0; k < 14 && vol; k++) {
      const w = (k / 14) * 6.283;
      this.soil.spill(
        p.x - s * r * 1.2 + Math.sin(w) * r * 0.8,
        p.y + 0.02 + (k % 3) * 0.012,
        p.z - c * r * 1.2 + Math.cos(w) * r * 0.8,
        -s * 0.05,
        -c * 0.05,
        vol / 14,
        0.02,
        this.soil.taken,
      );
    }
  }
  /** The trunk breaks at `h` metres: the stump stays. */
  snap(p: Plant, h: number) {
    if (!p.rooted) return;
    p.rooted = false;
    p.stump = clamp(h / METRES, 0.01, p.tall * 0.4);
    p.y += p.stump;
    p.v = Math.max(p.v, 0.25);
    p.shake = 1;
    this.cracks.push({ x: p.x, z: p.z, size: p.thick * 1.4 });
  }
  /** Tree standing or lying within `r` of a point, all in cells. */
  within(x: number, y: number, z: number, r: number): Plant | null {
    let best: Plant | null = null,
      d = r;
    for (const p of this.list) {
      if (!p.tree || p.held) continue;
      const sx = Math.sin(p.a) * Math.sin(p.lean),
        sz = Math.cos(p.a) * Math.sin(p.lean),
        sy = Math.cos(p.lean),
        u = clamp((x - p.x) * sx + (y - p.y) * sy + (z - p.z) * sz, 0, p.tall * 0.8),
        q = Math.hypot(p.x + sx * u - x, p.y + sy * u - y, p.z + sz * u - z);
      if (q < d) [best, d] = [p, q];
    }
    return best;
  }
  /** The machine meets the plant. 0: nothing, 1: it bends or is pushed, 2: a tree gave way. */
  private meet(p: Plant, m: Heavy, dt: number): 0 | 1 | 2 {
    const reach = p.rooted ? 0 : p.tall;
    if (Math.abs(p.x - m.x) + Math.abs(p.z - m.z) > 1.2 + reach) return 0;
    const s = Math.sin(m.a),
      c = Math.cos(m.a),
      way = m.v < 0 ? -1 : 1;
    if (p.rooted) {
      const X = p.x - m.x,
        Z = p.z - m.z,
        f = X * s + Z * c,
        r = X * c - Z * s,
        wide = m.half + (p.tree ? p.thick / METRES / 2 : p.crown * 0.6),
        leaves = p.crown * (p.tree ? 0 : 0.3);
      if (
        p.tree &&
        !p.shake &&
        Math.abs(r) < m.half + p.crown &&
        Math.abs(f) < m.nose + p.crown &&
        Math.abs(m.v) > 0.02
      )
        p.shake = 0.15; // Brushed by the cab.
      if (Math.abs(r) > wide || f > m.nose + leaves || f < -m.tail - leaves) return 0;
      const a = m.a + (way < 0 ? Math.PI : 0) + clamp(r / wide, -1, 1) * (p.tree ? 0.25 : 0.6) * way;
      if (p.tree) {
        // How far the machine has come beyond the foot of the trunk says how far it bends it.
        const over = (way > 0 ? m.nose - f : f + m.tail) * METRES,
          high = clamp(m.high, 0.35, p.tall * METRES * 0.5),
          lean = Math.atan(Math.max(0, over) / high);
        if (p.lean < 0.01) p.a = a;
        const { stem, roots } = Plants.strength(p, this.soil.damp(p.x, p.z)),
          weak = Math.min(stem, roots),
          bent = Math.max(p.lean, lean);
        p.v = Math.max(0, (bent - p.lean) / dt);
        p.v = Math.min(p.v, 1.2);
        p.lean = bent;
        p.shake = Math.max(p.shake, 0.35);
        if (bent < YIELD) {
          this.force += ((weak / YIELD) * bent) / high;
          return 1;
        }
        this.force += weak / high;
        if (stem < roots) this.snap(p, Math.max(0.25, high * 0.55));
        else this.tear(p, a);
        return 2;
      }
      // Bent ahead of the machine; what goes right under it never stands up again.
      if (p.lean < 0.2) p.a = a;
      const under = Math.min(m.nose - f, f + m.tail) > 0.06 && Math.abs(r) < m.half,
        to = under ? FLAT - 0.12 : 0.9;
      p.lean = Math.max(p.lean, Math.min(to, p.lean + dt * 9));
      p.v = 0;
      p.shake = Math.max(p.shake, 0.4);
      this.force += p.mass * 12;
      // The heavier the machine, the less it stands up again.
      if (under) p.set = Math.max(p.set, clamp(m.mass / 9000, 0.4, 1) * (1.1 + ((p.x * 53) % 1) * 0.3));
      return 1;
    }
    if (Math.abs(m.v) < 0.02) return 0;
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
      // Branches dig in: half its weight, dragged.
      this.force += p.mass * 9.81 * 0.55;
      p.shake = Math.max(p.shake, 0.3);
      p.x += s * by * (1 - Math.abs(k) * 0.6);
      p.z += c * by * (1 - Math.abs(k) * 0.6);
      if (L > 0.05) p.a += ((s * dz - c * dx) * by * k * 2.4) / L;
      return 1;
    }
    return 0;
  }
  /** The boom swings into a trunk: it leans, then breaks at that height or comes out with its roots. */
  private brush(p: Plant, m: Heavy): 0 | 1 | 2 {
    const l = m.limbs;
    if (!l || !p.tree || !p.rooted) return 0;
    const room = BEAM + p.thick / METRES / 2;
    let deep = 0,
      high = 0,
      a = 0;
    for (let i = 1; i < l.length; i++) {
      const [A, B] = [l[i - 1], l[i]],
        [dx, dz] = [B[0] - A[0], B[2] - A[2]],
        n = dx * dx + dz * dz,
        u = n ? clamp(((p.x - A[0]) * dx + (p.z - A[2]) * dz) / n, 0, 1) : 0,
        y = A[1] + (B[1] - A[1]) * u - p.y,
        [X, Z] = [p.x - A[0] - dx * u, p.z - A[2] - dz * u],
        d = Math.hypot(X, Z);
      if (room - d <= deep || y < 0.01 || y > p.tall * 0.9) continue;
      deep = room - d;
      high = y;
      a = d > 1e-4 ? Math.atan2(X, Z) : m.a + Math.PI / 2;
    }
    if (!deep) return 0;
    const lean = Math.max(p.lean, Math.atan(deep / high));
    if (p.lean < 0.01) p.a = a;
    p.lean = lean;
    p.v = 0;
    p.shake = Math.max(p.shake, 0.4);
    const { stem, roots } = Plants.strength(p, this.soil.damp(p.x, p.z));
    if (lean < YIELD) return 1;
    if (stem < roots) this.snap(p, Math.max(0.25, high * METRES * 0.8));
    else this.tear(p, a);
    return 2;
  }
  /** How far it can lean before it lies on the machine. */
  private rests(p: Plant, m: Heavy): number {
    if (!m.roof) return FLAT;
    const [dx, dz] = [Math.sin(p.a), Math.cos(p.a)],
      [s, c] = [Math.sin(m.a), Math.cos(m.a)],
      up = m.roof - p.y;
    if (up <= 0) return FLAT;
    for (let u = 0.03; u < p.tall; u += 0.02) {
      const X = p.x + dx * u - m.x,
        Z = p.z + dz * u - m.z,
        f = X * s + Z * c;
      if (Math.abs(X * c - Z * s) > m.half || f > m.nose || f < -m.tail) continue;
      return Math.hypot(u, up) < p.tall ? Math.atan2(u, up) : FLAT;
    }
    return FLAT;
  }
  /** A fall is a pendulum upside down: slow at first, then all at once, until the crown meets the ground. */
  private drop(p: Plant, dt: number, m: Heavy | null = null) {
    const o = this.soil,
      // A broken trunk stays on its stump until it has come down.
      base = o.y(p.x, p.z) + (p.stump && p.lean < 1.1 ? p.stump : 0);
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
      flat = Math.acos(clamp((tip + p.crown * 0.5 - p.y) / p.tall, -0.6, 0.98)),
      held = m && p.tree ? this.rests(p, m) : FLAT,
      // Already lower than the roof when the machine comes: it is pushed, not lifted.
      rest = held < flat && p.lean < held + 0.06 ? held : flat;
    if (p.lean < rest - 0.004) {
      p.v += ((PULL * 1.5) / p.tall) * Math.sin(Math.max(0.05, p.lean)) * dt;
      p.v *= 1 - 0.25 * dt; // Leaves hold the air.
      p.lean += p.v * dt;
      if (p.lean < rest) return;
      p.lean = rest;
      p.shake = Math.max(p.shake, Math.min(1, p.v));
      if (p.tree && p.v > 0.45)
        this.thuds.push({ x: p.x + Math.sin(p.a) * s * 0.75, z: p.z + Math.cos(p.a) * s * 0.75, size: p.tall });
      p.v = p.v > 0.3 ? -p.v * 0.22 : 0;
      p.lean += p.v * dt;
    } else {
      if (p.v < 0) p.lean += p.v * dt;
      p.v = p.v < -0.02 ? p.v + PULL * dt : 0;
      if (p.lean > rest) p.lean += (rest - p.lean) * Math.min(1, dt * 12);
    }
  }
}
