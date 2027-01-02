/**
 * What makes the town solid. Every vehicle, post, stall and trunk that is drawn is written down here as a hull, every
 * wall is known from the model on screen, and nobody is drawn before this file has said where their feet really are.
 *
 * The game says where somebody should be; the body walks there at the speed of a body. It goes round a car by its
 * corners, slides along a wall, waits for nobody, and two people who meet push each other aside. Whoever is caught by
 * something that has just arrived steps out by the shortest way. No drawing here, so that every rule can be tested.
 */
/** A box on the ground: middle, heading, half length ahead, half width, foot and height. In cells. */
export interface Hull {
  x: number;
  z: number;
  a: number;
  long: number;
  wide: number;
  y: number;
  tall: number;
}
/** Shoulders of an adult, in cells: 27 cm on each side. */
export const GIRTH = 0.019;
/** Cells per second of somebody who catches up with their place. */
const HURRY = 0.3,
  /** Beyond this distance they are somewhere else altogether: nobody walks there under our eyes. */
  FAR = 1.1,
  /** Seconds of pushing against a wall after which the way must be another one. */
  STUCK = 2.5,
  /** A hair, so that touching is not entering. */
  HAIR = 0.0015;
/** Somebody as they stand on the picture. */
interface Body {
  x: number;
  z: number;
  a: number;
  /** Where the game wanted them last time. */
  wx: number;
  wz: number;
  /** How far the neighbours have pushed them from there. */
  ox: number;
  oz: number;
  seen: number;
  jam: number;
  y: number;
  r: number;
  /** On a seat, on a stage: the others go round them, nobody moves them. */
  fixed: boolean;
}
type P = [number, number];
/** Of a hull, seen from its own middle: how far to the right and ahead a point is. */
const local = (h: Hull, x: number, z: number): P => {
  const [s, c] = [Math.sin(h.a), Math.cos(h.a)],
    [dx, dz] = [x - h.x, z - h.z];
  return [dx * c - dz * s, dx * s + dz * c];
};
const world = (h: Hull, u: number, v: number): P => {
  const [s, c] = [Math.sin(h.a), Math.cos(h.a)];
  return [h.x + u * c + v * s, h.z - u * s + v * c];
};
/** Is this point within `r` of the hull? */
export function inside(h: Hull, x: number, z: number, r = 0): boolean {
  const [u, v] = local(h, x, z);
  return Math.abs(u) < h.wide + r && Math.abs(v) < h.long + r;
}
/** Out of the hull by the nearest side. */
export function leave(h: Hull, x: number, z: number, r: number): P {
  const [u, v] = local(h, x, z),
    [w, l] = [h.wide + r - Math.abs(u), h.long + r - Math.abs(v)];
  if (w <= 0 || l <= 0) return [x, z];
  return w < l
    ? world(h, (u < 0 ? -1 : 1) * (h.wide + r + HAIR), v)
    : world(h, u, (v < 0 ? -1 : 1) * (h.long + r + HAIR));
}
/** Does the straight way from one point to another go through the hull? */
export function crosses(h: Hull, a: P, b: P, r: number): boolean {
  const [ux, uz] = local(h, a[0], a[1]),
    [vx, vz] = local(h, b[0], b[1]);
  let [t0, t1] = [0, 1];
  for (const [p, q, e] of [
    [ux, vx, h.wide + r],
    [uz, vz, h.long + r],
  ]) {
    const d = q - p;
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p) >= e) return false;
      continue;
    }
    const [m, n] = [(-e - p) / d, (e - p) / d];
    t0 = Math.max(t0, Math.min(m, n));
    t1 = Math.min(t1, Math.max(m, n));
  }
  return t1 - t0 > 1e-6;
}
/** Do two hulls overlap by more than `slack`? Used by the audit: a line that separates them is one of their sides. */
export function overlap(a: Hull, b: Hull, slack = 0): boolean {
  if (a.y > b.y + b.tall || b.y > a.y + a.tall) return false;
  // Asked for thousands of times per picture: no list, no corner, only the four sides that could part them.
  const x = b.x - a.x,
    z = b.z - a.z,
    far = a.wide + a.long + b.wide + b.long;
  if (x > far || x < -far || z > far || z < -far) return false;
  const sa = Math.sin(a.a),
    ca = Math.cos(a.a),
    sb = Math.sin(b.a),
    cb = Math.cos(b.a),
    // How much the sides of one lean on those of the other.
    c = Math.abs(ca * cb + sa * sb),
    s = Math.abs(sa * cb - ca * sb);
  return !(
    Math.abs(x * ca - z * sa) > a.wide + b.wide * c + b.long * s - slack ||
    Math.abs(x * sa + z * ca) > a.long + b.wide * s + b.long * c - slack ||
    Math.abs(x * cb - z * sb) > b.wide + a.wide * c + a.long * s - slack ||
    Math.abs(x * sb + z * cb) > b.long + a.wide * s + a.long * c - slack
  );
}

export class Contact {
  private hulls = new Map<number, Hull[]>();
  private all = new Map<number, Body>();
  private n = 0;
  private dt = 0;
  /** `wall`: is there a wall or a trunk here? `aside`: nearest place out of it, or null. */
  constructor(
    private wall: (x: number, z: number) => boolean,
    private aside: (x: number, z: number) => P | null,
    /** What never moves on this cell: trunks. */
    private rooted: (x: number, z: number) => readonly Hull[] = () => NONE,
  ) {}
  begin(dt: number) {
    this.n++;
    this.dt = dt;
  }
  /** A new list of everything that stands in the street. */
  clear() {
    this.hulls.clear();
  }
  add(h: Hull) {
    const r = Math.hypot(h.long, h.wide) + 0.05;
    for (let z = Math.floor(h.z - r); z <= Math.floor(h.z + r); z++)
      for (let x = Math.floor(h.x - r); x <= Math.floor(h.x + r); x++) {
        const k = z * 4096 + x,
          l = this.hulls.get(k);
        if (l) l.push(h);
        else this.hulls.set(k, [h]);
      }
  }
  private near(x: number, z: number): readonly Hull[] {
    const l = this.hulls.get(Math.floor(z) * 4096 + Math.floor(x)) ?? NONE,
      t = this.rooted(Math.floor(x), Math.floor(z));
    return t.length ? (l.length ? [...l, ...t] : t) : l;
  }
  /** What stands on this very spot. `y`: height of the feet: one walks under a bridge and on a stage. */
  at(x: number, y: number, z: number, r = GIRTH): Hull | null {
    for (const h of this.near(x, z)) if (y < h.y + h.tall - 0.02 && y > h.y - 0.15 && inside(h, x, z, r)) return h;
    return null;
  }
  free(x: number, y: number, z: number, r = GIRTH): boolean {
    return !this.at(x, y, z, r) && !this.wall(x, z);
  }
  /** The nearest place where one can stand. Where there is none within reach, the place itself. */
  nearest(x: number, y: number, z: number, r = GIRTH): P {
    let p: P = [x, z];
    for (let k = 0; k < 5; k++) {
      const h = this.at(p[0], y, p[1], r);
      if (h) p = leave(h, p[0], p[1], r);
      else if (this.wall(p[0], p[1])) p = this.aside(p[0], p[1]) ?? p;
      else return p;
    }
    // Between a wall and two cars: the first gap, further and further away.
    for (let d = 0.04; d < 0.7; d += 0.04)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2,
          [X, Z] = [x + Math.sin(a) * d, z + Math.cos(a) * d];
        if (this.free(X, y, Z, r)) return [X, Z];
      }
    return [x, z];
  }
  /** Next point of the way: the goal, or the corner of whatever stands in between. */
  private turn(from: P, to: P, y: number, r: number): P {
    let best: P = to,
      left = Number.POSITIVE_INFINITY;
    for (const h of this.near(from[0], from[1])) {
      if (y >= h.y + h.tall - 0.02 || y <= h.y - 0.15 || !crosses(h, from, to, r)) continue;
      const d = Math.hypot(h.x - from[0], h.z - from[1]);
      if (d >= left) continue;
      left = d;
      let least = Number.POSITIVE_INFINITY;
      for (const [u, v] of CORNERS) {
        const c = world(h, u * (h.wide + r + HAIR * 2), v * (h.long + r + HAIR * 2));
        if (crosses(h, from, c, r)) continue;
        const reached = Math.hypot(c[0] - from[0], c[1] - from[1]) < HAIR * 2,
          // From this corner the goal may still be behind: one more side to walk along.
          far =
            Math.hypot(c[0] - from[0], c[1] - from[1]) +
            Math.hypot(to[0] - c[0], to[1] - c[1]) +
            (crosses(h, c, to, r) ? Math.min(h.wide, h.long) * 2 : 0);
        if (!reached && far < least) [least, best] = [far, c];
      }
    }
    return best;
  }
  /**
   * Where somebody really is, wanted at (x, z) and looking towards `a`. Asked twice on the same picture, the answer is
   * the same. `coast`: seen from above, not their turn to look where they go: they keep their distance from the way, as
   * long as nothing has come to stand there.
   */
  step(id: number, x: number, y: number, z: number, a: number, r = GIRTH, coast = false): Readonly<Body> {
    let s = this.all.get(id);
    if (s?.seen === this.n) return s;
    if (coast && s && !s.fixed && this.n - s.seen < 5 && Math.hypot(x - s.wx, z - s.wz) < 0.3) {
      const [X, Z] = [s.x + x - s.wx, s.z + z - s.wz];
      if (this.free(X, y, Z, r)) {
        Object.assign(s, { x: X, z: Z, wx: x, wz: z, a, y, seen: this.n });
        return s;
      }
    }
    const lost = s && Math.hypot(x - s.x, z - s.z) > FAR;
    if (!s || lost || this.n - s.seen > 30 || s.jam > STUCK) {
      const [X, Z] = this.nearest(x, y, z, r);
      s = { x: X, z: Z, a, wx: x, wz: z, ox: 0, oz: 0, seen: this.n, jam: 0, y, r, fixed: false };
      this.all.set(id, s);
      return s;
    }
    const goal = this.nearest(x + s.ox, y, z + s.oz, r),
      far = Math.hypot(goal[0] - s.x, goal[1] - s.z),
      // As fast as the game moves them, and a little more to catch up.
      go = Math.hypot(x - s.wx, z - s.wz) * 1.4 + HURRY * this.dt,
      from: P = [s.x, s.z];
    s.a = a;
    if (far > 1e-5) {
      let left = go;
      // Round a corner within the same picture, when time runs fast.
      for (let k = 0; k < 4 && left > 1e-6; k++) {
        const to = this.turn([s.x, s.z], goal, y, r),
          d = Math.hypot(to[0] - s.x, to[1] - s.z);
        if (d < 1e-9) break;
        const q = Math.min(1, left / d);
        s.x += (to[0] - s.x) * q;
        s.z += (to[1] - s.z) * q;
        left -= d * q;
      }
    }
    // Whatever has just arrived here, a car that parks, pushes them out.
    if (!this.free(s.x, y, s.z, r)) [s.x, s.z] = this.nearest(s.x, y, s.z, r);
    const [dx, dz] = [s.x - from[0], s.z - from[1]],
      did = Math.hypot(dx, dz);
    // Somebody on a detour looks where they walk.
    if (far > 0.03 && did > go * 0.3 && did > 1e-4) s.a = Math.atan2(dx, dz);
    s.jam = far > 0.05 && did < go * 0.2 ? s.jam + this.dt : 0;
    Object.assign(s, { wx: x, wz: z, seen: this.n, y, r, fixed: false });
    return s;
  }
  /** Somebody who does not move from there, whatever comes: on a seat, on a stage, at the wheel. */
  sit(id: number, x: number, y: number, z: number, a: number) {
    this.all.set(id, {
      ...{ x, z, a, wx: x, wz: z, ox: 0, oz: 0, seen: this.n, jam: 0, y, r: GIRTH },
      fixed: true,
    });
  }
  /** Last place given to somebody, if they are on this picture. */
  where(id: number): Readonly<Body> | undefined {
    const s = this.all.get(id);
    return s?.seen === this.n ? s : undefined;
  }
  /** People of this picture. */
  *here() {
    for (const [id, s] of this.all) if (s.seen === this.n) yield [id, s] as const;
  }
  /** Shoulders: those who stand too close part a little, and come back to their place once there is room. */
  end() {
    const grid = new Map<number, Body[]>(),
      key = (x: number, z: number) => Math.floor(z / CLOSE) * 65536 + Math.floor(x / CLOSE),
      l: [number, Body][] = [];
    for (const [id, s] of this.all) {
      if (s.seen !== this.n) {
        if (this.n - s.seen > 60) this.all.delete(id);
        continue;
      }
      l.push([id, s]);
      const k = key(s.x, s.z),
        q = grid.get(k);
      if (q) q.push(s);
      else grid.set(k, [s]);
    }
    const quick = Math.min(1, this.dt * 7);
    for (const [id, s] of l) {
      if (s.fixed) continue;
      let [px, pz, close] = [0, 0, false];
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++)
          for (const o of grid.get(key(s.x + a * CLOSE, s.z + b * CLOSE)) ?? NOBODY) {
            if (o === s || Math.abs(o.y - s.y) > 0.1) continue;
            const room = s.r + o.r,
              [dx, dz] = [s.x - o.x, s.z - o.z],
              d = Math.hypot(dx, dz);
            if (d < room * 1.2) close = true;
            if (d >= room) continue;
            // On the very same spot they part by their numbers.
            const q = id * 2.399,
              k = ((room - d) * (o.fixed ? 1 : 0.5)) / (d || 1);
            px += d > 1e-4 ? dx * k : Math.sin(q) * room * 0.5;
            pz += d > 1e-4 ? dz * k : Math.cos(q) * room * 0.5;
          }
      s.ox += px * quick;
      s.oz += pz * quick;
      if (!close) {
        s.ox *= 1 - Math.min(1, this.dt * 0.9);
        s.oz *= 1 - Math.min(1, this.dt * 0.9);
      }
      const far = Math.hypot(s.ox, s.oz);
      if (far > MOST) {
        s.ox *= MOST / far;
        s.oz *= MOST / far;
      }
    }
  }
  reset() {
    this.all.clear();
    this.hulls.clear();
  }
}
const NONE: readonly Hull[] = [],
  NOBODY: readonly Body[] = [],
  /** Side of the squares in which neighbours are looked for, and how far they may push somebody. */
  CLOSE = 0.05,
  MOST = 0.35,
  CORNERS = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const;
/** The four corners of a hull on the ground. */
export const corners = (h: { x: number; z: number; a: number; long: number; wide: number }): [number, number][] => {
  const [s, c] = [Math.sin(h.a), Math.cos(h.a)];
  return [
    [h.long, h.wide],
    [h.long, -h.wide],
    [-h.long, -h.wide],
    [-h.long, h.wide],
  ].map(([f, r]) => [h.x + s * f + c * r, h.z + c * f - s * r]);
};
