/**
 * A heavy thing that stands, slides, climbs and tips over: one rigid body, the feet it stands on (wheels, pads of a
 * track, stabilisers, the heel of a bucket) and what holds it (a drawbar, a cable). Metres, kilos, seconds, newtons.
 * Everything is solved as impulses that can only stop a movement, never start one: no speed comes out of nowhere,
 * whatever the time step.
 */
export type V3 = [number, number, number];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const unit = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

export class Rigid {
  /** Centre of mass, in the world, and in the frame of the machine whose origin lies on the ground under it. */
  p: V3 = [0, 0, 0];
  com: V3 = [0, 1, 0];
  v: V3 = [0, 0, 0];
  w: V3 = [0, 0, 0];
  q: [number, number, number, number] = [0, 0, 0, 1];
  /** Columns of the rotation. */
  x: V3 = [1, 0, 0];
  y: V3 = [0, 1, 0];
  z: V3 = [0, 0, 1];
  constructor(
    public m: number,
    /** Moments of inertia around its own axes. */
    public i: V3,
  ) {}
  /** Stands at rest at a place, heading `a`, on ground whose normal is `n`. */
  place(x: number, y: number, z: number, a: number, n: V3 = [0, 1, 0]) {
    // The shortest turn from upright to the slope, after the heading.
    const [h, c] = [Math.sin(a / 2), Math.cos(a / 2)],
      up = unit(n),
      w = Math.sqrt((1 + up[1]) / 2),
      [i, k] = [up[2] / (2 * w), -up[0] / (2 * w)];
    this.q = [i * c - k * h, w * h, i * h + k * c, w * c];
    this.turn();
    this.p = plus([x, y, z], this.out(this.com));
    this.v = [0, 0, 0];
    this.w = [0, 0, 0];
  }
  /** Direction of the machine, in the world. */
  out(d: V3): V3 {
    const { x, y, z } = this;
    return [
      x[0] * d[0] + y[0] * d[1] + z[0] * d[2],
      x[1] * d[0] + y[1] * d[1] + z[1] * d[2],
      x[2] * d[0] + y[2] * d[1] + z[2] * d[2],
    ];
  }
  /** Direction of the world, in the machine. */
  in(d: V3): V3 {
    return [dot(this.x, d), dot(this.y, d), dot(this.z, d)];
  }
  /** Point of the machine, in the world. */
  at(l: V3): V3 {
    return plus(this.p, this.out(sub(l, this.com)));
  }
  get origin(): V3 {
    return this.at([0, 0, 0]);
  }
  /** Speed of a point of the machine given in the world. */
  speed(p: V3): V3 {
    return plus(this.v, cross(this.w, sub(p, this.p)));
  }
  /** The mass moved about, a bucket went up: same place, same movement, another balance. */
  balance(m: number, com: V3, i: V3) {
    const o = this.out(sub(com, this.com));
    this.v = plus(this.v, cross(this.w, o));
    this.p = plus(this.p, o);
    this.com = com;
    this.m = m;
    this.i = i;
  }
  private spin(t: V3): V3 {
    const l = this.in(t);
    return this.out([l[0] / this.i[0], l[1] / this.i[1], l[2] / this.i[2]]);
  }
  push(j: V3, p: V3) {
    this.v = plus(this.v, j, 1 / this.m);
    this.w = plus(this.w, this.spin(cross(sub(p, this.p), j)));
  }
  twist(t: V3) {
    this.w = plus(this.w, this.spin(t));
  }
  /** How easily a push along `n` at `p` moves that point: the inverse of a mass. */
  ease(p: V3, n: V3) {
    const r = cross(sub(p, this.p), n);
    return 1 / this.m + dot(r, this.spin(r));
  }
  move(dt: number) {
    this.p = plus(this.p, this.v, dt);
    const [x, y, z, w] = this.q,
      [a, b, c] = this.w,
      h = dt / 2,
      q: Rigid['q'] = [
        x + h * (a * w + b * z - c * y),
        y + h * (b * w + c * x - a * z),
        z + h * (c * w + a * y - b * x),
        w - h * (a * x + b * y + c * z),
      ],
      n = Math.hypot(...q);
    this.q = [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
    this.turn();
  }
  private turn() {
    const [x, y, z, w] = this.q;
    this.x = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)];
    this.y = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)];
    this.z = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  }
  /** Movement and height, in joules. */
  energy(g = 9.81) {
    const l = this.in(this.w);
    return (
      0.5 * this.m * dot(this.v, this.v) +
      0.5 * (this.i[0] * l[0] ** 2 + this.i[1] * l[1] ** 2 + this.i[2] * l[2] ** 2) +
      this.m * g * this.p[1]
    );
  }
}

/** Wheels that turn together, or a track: speed of its surface, and the mass that speed carries with it. */
export interface Belt {
  u: number;
  m: number;
  /** Force of the engine, and what brakes, mud and bearings can hold back, in newtons. */
  force: number;
  hold: number;
  /** Way covered by the surface, for the picture. */
  run: number;
  /** Impulse already given by the brake in this step. */
  j: number;
}
export const belt = (m: number): Belt => ({ u: 0, m, force: 0, hold: 0, run: 0, j: 0 });
/** Where a machine touches the ground. */
export interface Foot {
  /** Bottom of the wheel, spring at rest, in the frame of the machine, and how fast it moves there. */
  l: V3;
  u: V3;
  /** Stiffness and damping. */
  k: number;
  c: number;
  /** Which way it rolls: angle around the vertical of the machine. */
  a: number;
  belt: Belt | null;
  /** Grip forward and sideways, given by the ground. */
  grip: number;
  side: number;
  /** Largest force it can bear: beyond, it goes through the ground (teeth). */
  most: number;
  /** Weight on it in newtons, smoothed over a few steps, how far it is pressed in, and how fast it slips. */
  load: number;
  sag: number;
  slip: number;
  /** Plane of the ground under it: height, slope to x and z, and where it was measured. */
  g: [number, number, number, number, number];
}
export const foot = (l: V3, k: number, c: number, b: Belt | null): Foot => ({
  l,
  u: [0, 0, 0],
  k,
  c,
  a: 0,
  belt: b,
  grip: 0.6,
  side: 0.6,
  most: Infinity,
  load: 0,
  sag: 0,
  slip: 0,
  g: [0, 0, 0, 0, 0],
});
/** Something torn or pushed: it resists movement along `d` up to `most`, and never pushes back. */
export interface Drag {
  b: Rigid;
  p: V3;
  d: V3;
  /** Speed of the tool on the machine, along `d`. */
  v: number;
  most: number;
  /** Force found, in newtons. */
  f: number;
}
/** Two points held together. `rope`: only when they are further apart than `long`. */
export interface Link {
  a: Rigid;
  pa: V3;
  b: Rigid;
  pb: V3;
  rope?: number;
  /** Tension of the last step, in newtons. */
  f: number;
}
interface Row {
  b: Rigid;
  o: Foot;
  p: V3;
  n: V3;
  t: V3;
  s: V3;
  /** Speed of the foot on its machine, in the world. */
  u: V3;
  en: number;
  et: number;
  es: number;
  bias: number;
  soft: number;
  jn: number;
  jt: number;
  js: number;
}
const AXES: V3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
/** One step for bodies that touch each other through links. Gravity is part of it. */
export function settle(
  bodies: { b: Rigid; feet: Foot[] }[],
  belts: Belt[],
  drags: Drag[],
  links: Link[],
  dt: number,
  rounds = 6,
  g = 9.81,
) {
  const rows: Row[] = [];
  for (const { b, feet } of bodies) {
    b.v[1] -= g * dt;
    for (const o of feet) {
      const p = b.at(o.l),
        [h, sx, sz, x, z] = o.g,
        n = unit([-sx, 1, -sz]),
        deep = (h + sx * (p[0] - x) + sz * (p[2] - z) - p[1]) * n[1];
      if (deep <= 0) {
        o.sag = 0;
        o.slip = 0;
        o.load *= 0.7;
        continue;
      }
      const f = b.out([Math.sin(o.a), 0, Math.cos(o.a)]),
        t = unit(plus(f, n, -dot(f, n))),
        s = cross(n, t),
        k = 1 / (dt * (o.c + dt * o.k));
      rows.push({
        b,
        o,
        p,
        n,
        t,
        s,
        u: b.out(o.u),
        en: b.ease(p, n) + k,
        et: b.ease(p, t) + (o.belt ? 1 / o.belt.m : 0),
        es: b.ease(p, s),
        bias: (deep * o.k) / (o.c + dt * o.k),
        soft: k,
        jn: 0,
        jt: 0,
        js: 0,
      });
      o.sag = deep;
    }
  }
  for (const q of belts) {
    q.u += (q.force * dt) / q.m;
    q.j = 0;
  }
  const pull = drags.map((d) => ({ d, e: d.b.ease(d.p, d.d), j: 0 })),
    ties = links.map((l) => {
      const A = l.a.at(l.pa),
        B = l.b.at(l.pb),
        gap = sub(B, A),
        far = Math.hypot(...gap),
        dirs = l.rope === undefined ? AXES : far > l.rope ? [unit(gap)] : [];
      return {
        l,
        A,
        B,
        rows: dirs.map((n) => ({
          n,
          e: l.a.ease(A, n) + l.b.ease(B, n),
          bias: ((l.rope === undefined ? dot(gap, n) : far - l.rope) * 0.18) / dt,
          j: 0,
        })),
      };
    });
  for (let r = 0; r < rounds; r++) {
    for (const t of ties)
      for (const w of t.rows) {
        const v = dot(sub(t.l.b.speed(t.B), t.l.a.speed(t.A)), w.n);
        let j = -(v + w.bias) / w.e;
        // A rope pulls, it never pushes.
        if (t.l.rope !== undefined) j = Math.min(0, w.j + j) - w.j;
        w.j += j;
        t.l.b.push([w.n[0] * j, w.n[1] * j, w.n[2] * j], t.B);
        t.l.a.push([-w.n[0] * j, -w.n[1] * j, -w.n[2] * j], t.A);
      }
    for (const k of pull) {
      const v = dot(k.d.b.speed(k.d.p), k.d.d) + k.d.v,
        j = Math.max(-k.d.most * dt, Math.min(0, k.j - v / k.e)) - k.j;
      k.j += j;
      k.d.b.push([k.d.d[0] * j, k.d.d[1] * j, k.d.d[2] * j], k.d.p);
    }
    for (const w of rows) {
      const { b, o } = w,
        vn = dot(b.speed(w.p), w.n) + dot(w.u, w.n),
        jn = Math.min(o.most * dt, Math.max(0, w.jn - (vn - w.bias + w.jn * w.soft) / w.en)) - w.jn;
      w.jn += jn;
      b.push([w.n[0] * jn, w.n[1] * jn, w.n[2] * jn], w.p);
      const v = b.speed(w.p),
        // The surface of the wheel must follow the ground, unless it slips.
        slip = dot(v, w.t) + dot(w.u, w.t) - (o.belt?.u ?? 0),
        free = -slip / w.et,
        aside = dot(v, w.s) + dot(w.u, w.s),
        T = w.jt + free,
        S = w.js - aside / w.es,
        // The grip is shared between pulling and holding sideways. Beyond it the foot slides, and rubs against the way it goes.
        slides = Math.hypot(T / (o.grip || 1e-6), S / (o.side || 1e-6)) > w.jn,
        fast = Math.hypot(slip, aside) || 1,
        dt1 = slides ? ((-slip / fast) * o.grip * w.jn - w.jt) * 0.6 : free,
        ds = slides ? ((-aside / fast) * o.side * w.jn - w.js) * 0.6 : S - w.js;
      w.jt += dt1;
      w.js += ds;
      b.push([w.t[0] * dt1 + w.s[0] * ds, w.t[1] * dt1 + w.s[1] * ds, w.t[2] * dt1 + w.s[2] * ds], w.p);
      if (o.belt) o.belt.u -= dt1 / o.belt.m;
      o.slip = slip;
    }
    for (const q of belts) {
      const j = Math.max(-q.hold * dt, Math.min(q.hold * dt, q.j - q.u * q.m)) - q.j;
      q.j += j;
      q.u += j / q.m;
    }
  }
  for (const w of rows) w.o.load += (w.jn / dt - w.o.load) * 0.3;
  for (const k of pull) k.d.f = -k.j / dt;
  for (const t of ties) t.l.f = Math.hypot(...t.rows.map((w) => w.j)) / dt;
  for (const q of belts) q.run += q.u * dt;
  for (const { b } of bodies) b.move(dt);
}
