/**
 * A machine at work: a heavy body on its wheels or tracks, an engine, oil, and tools that feel the earth. It stands on
 * the ground it digs, lifts itself on its own bucket, sinks in mud, slips, tips over. No drawing here.
 * Inside: metres, kilos, newtons. What the picture reads (`x`, `y`, `z`, `v`) is in cells, like the rest of the game.
 */
import { type Belt, belt, type Drag, dot, type Foot, foot, type Link, Rigid, settle, unit, type V3 } from './body.ts';
import { Engine, Gearbox, type Move, Pump } from './engine.ts';
import { clamp, METRES } from './scale.ts';
import { SITE, type Soil, type Stone } from './soil.ts';
import { HITCHES, type Hitch, type Machine, SPECS, type Spec } from './specs.ts';
import { Arm, Bed, Boom, CUBE, Front, type Host, type Orders, type Part, plane } from './tools.ts';

const cells = (v: number) => v / METRES;
/** Slices of a sixtieth of a second: stiff springs and fast oil need them. */
const SUB = 4;
/** What surrounds the machine: walls, houses, others. In cells of the site. */
export type Blocked = (x: number, z: number) => boolean;
export const KILO = (r: number) => 2600 * 3.6 * r ** 3;

/** Upward normal of the plane that passes best through some points of the ground. */
function lie(l: V3[]): V3 {
  const [x, y, z] = [0, 1, 2].map((i) => l.reduce((s, p) => s + p[i], 0) / l.length);
  let [xx, zz, xz, xy, zy] = [1e-6, 1e-6, 0, 0, 0];
  for (const p of l) {
    const [a, b, c] = [p[0] - x, p[1] - y, p[2] - z];
    xx += a * a;
    zz += c * c;
    xz += a * c;
    xy += a * b;
    zy += c * b;
  }
  const d = xx * zz - xz * xz || 1;
  return unit([-(xy * zz - zy * xz) / d, 1, -(zy * xx - xy * xz) / d]);
}
/** A foot under a wheel or a pad, and what it has already pressed. */
interface Sole {
  o: Foot;
  /** Half width, contact length, 1 track or 2 tyre, radius of the wheel. */
  w: number;
  long: number;
  kind: 1 | 2 | 3;
  r: number;
  /** Way covered and slipped since the ground was last pressed. */
  run: number;
  slid: number;
  drag: number;
  x: number;
  z: number;
  steer: number;
}
export class Trailer implements Host {
  readonly body = new Rigid(3900, [5200, 6400, 2600]);
  readonly belts = [belt(120), belt(120)];
  readonly soles: Sole[] = [];
  readonly hull: Foot[] = [];
  readonly bed = new Bed({ z: 0, w: 1.12, l: 2.2, y: 1.05, cap: 9 });
  readonly link: Link;
  bow = 0;
  constructor(
    to: Rigid,
    private host: Host,
  ) {
    this.body.com = [0, 1, 0.25];
    this.link = { a: to, pa: [0, 0.55, -2.35], b: this.body, pb: [0, 0.55, 3.75], f: 0 };
    for (const s of [0, 1])
      for (const z of [-1.1, 0.1]) this.soles.push(sole([s ? -0.92 : 0.92, 0, z], 0.5, 0.42, this.belts[s], 0, 480000));
    for (const x of [-1.1, 1.1]) for (const z of [-2.2, 2.2]) this.hull.push(foot([x, 1.0, z], 3e5, 3e4, null));
  }
  rnd = () => this.host.rnd();
  knock: Host['knock'] = (k, p, n) => this.host.knock(k, p, n);
}
const sole = (l: V3, r: number, w: number, b: Belt | null, steer: number, k: number): Sole => ({
  o: foot(l, k, k * 0.055, b),
  w: w / 2,
  long: Math.max(0.24, r * 0.62),
  kind: 2,
  r,
  run: 9,
  slid: 0,
  drag: 0,
  x: l[0],
  z: l[2],
  steer,
});

export class Vehicle implements Host {
  readonly spec: Spec;
  readonly body: Rigid;
  readonly engine: Engine;
  readonly pump: Pump;
  readonly box: Gearbox | null;
  readonly soles: Sole[] = [];
  /** Left side, then right side. */
  readonly belts: [Belt, Belt];
  private free: [Belt, Belt] = [belt(90), belt(90)];
  /** Corners of the hull and of the roof: what a machine lies on once it has tipped over. */
  private hull: Foot[] = [];
  /** Stabilisers. */
  private props: { o: Foot; up: number; down: number }[] = [];
  readonly arm: Arm | null;
  readonly front: Front | null;
  readonly bed: Bed | null;
  readonly boom: Boom | null;
  readonly hook = new Rigid(250, [40, 40, 40]);
  private rope: Link | null = null;
  trailer: Trailer | null = null;
  hitch: Hitch = 'none';
  /** Implement raised, 0 to 1. Ripper out of the ground, the same. */
  raised = 1;
  ripper = 1;
  legs = 0;
  /** Power take-off, vibration of a drum. */
  spin = false;
  /** Work with the arm rather than drive, on machines that do both. */
  arming = false;
  park = true;
  lights = false;
  beacon = true;
  bow = 0;
  private helps = true;
  /** Helps of modern machines: blade that keeps its height, bucket that lies flat, engine that idles by itself. */
  get assist() {
    return this.helps;
  }
  set assist(v: boolean) {
    this.helps = v;
    if (this.front) this.front.level = v;
    if (this.arm) this.arm.assist = v;
  }
  /** Steering angle, positive to the left. */
  steer = 0;
  orders: Orders = {};
  /** Force found at the last step against trees and blocks. */
  readonly push: Drag;
  private tow: Drag;
  private hits: { p: V3; n: V3 }[] = [];
  private blocks: { s: Stone; arm: boolean; x: number }[] = [];
  /** Cubic metres moved since arrival. */
  moved = 0;
  private asleep = 0;
  private stand: number[] = [];
  private born = false;
  /** For the ear: what was struck, in cells. */
  readonly noises: { k: 'stone' | 'steel' | 'wall'; x: number; z: number; size: number }[] = [];
  constructor(
    readonly kind: Machine,
    private x0: number,
    private z0: number,
    private a0: number,
    readonly rnd: () => number = Math.random,
  ) {
    const s = (this.spec = SPECS[kind]),
      [w, h, l] = s.size,
      box = (m: number): V3 => [(m * (h * h + l * l)) / 13, (m * (w * w + l * l)) / 13, (m * (w * w + h * h)) / 13];
    this.body = new Rigid(s.mass, box(s.mass));
    this.body.com = [0, ...s.com];
    this.engine = new Engine(s.engine);
    this.engine.on = true;
    this.engine.rpm = s.engine.idle;
    this.engine.heat = 70;
    this.pump = new Pump(s.pump[0], s.pump[1], this.engine);
    this.box = s.box ? new Gearbox(s.box, this.engine) : null;
    this.arm = s.arm ? new Arm(s.arm, this.body) : null;
    this.front = s.front ? new Front(s.front, this.body) : null;
    this.bed = s.bed ? new Bed(s.bed) : null;
    this.boom = s.crane ? new Boom(s.crane, this.hook) : null;
    if (this.boom) this.rope = { a: this.body, pa: [0, 9, 5], b: this.hook, pb: [0, 0, 0], rope: 4, f: 0 };
    this.arming = kind === 'shovel';
    const heavy = s.mass + (s.arm?.house ?? 0) + (s.front?.mass ?? 0) + (s.crane ? s.crane.house + s.crane.boom : 0);
    this.belts = s.tracks ? [belt(1300), belt(1300)] : [belt(260), belt(260)];
    if (s.tracks) {
      const n = 5,
        k = (heavy * 9.81) / (n * 2) / 0.025;
      for (const q of [0, 1])
        for (let i = 0; i < n; i++) {
          const o = sole(
            [(q ? -1 : 1) * s.tracks.x, 0, (i / (n - 1) - 0.5) * s.tracks.l],
            0.45,
            s.tracks.w,
            this.belts[q],
            0,
            k,
          );
          this.soles.push(Object.assign(o, { kind: 1 as const, long: s.tracks.l / n }));
        }
    }
    const k = (heavy * 9.81) / (s.wheels?.length ?? 1) / 0.035;
    for (const q of s.wheels ?? [])
      this.soles.push(
        Object.assign(sole([q.x, 0, q.z], q.r, q.w, (q.drive ? this.belts : this.free)[q.x > 0 ? 0 : 1], q.steer, k), {
          kind: kind === 'roller' && q.z > 0 ? (3 as const) : (2 as const),
        }),
      );
    for (const x of [-w / 2, w / 2])
      for (const z of [-l / 2, l / 2])
        for (const y of [0.42, h * 0.96])
          this.hull.push(
            Object.assign(foot([x * (y > 1 ? 0.8 : 1), y, z * (y > 1 ? 0.5 : 1)], k * 2, k * 0.12, null), {
              grip: 0.45,
              side: 0.45,
            }),
          );
    if (kind === 'loader')
      for (const x of [-1.55, 1.55])
        this.props.push({ o: foot([x, 0.5, -1.95], 9e5, 5e4, null), up: 0.55, down: -0.2 });
    if (s.crane)
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          this.props.push({
            o: foot([x * s.crane.legs[0], 0.6, z * s.crane.legs[1]], 2.4e6, 1.4e5, null),
            up: 0.6,
            down: -0.16,
          });
    const drag = (): Drag => ({ b: this.body, p: [0, 0, 0], d: [0, 0, 1], v: 0, most: 0, f: 0 });
    this.push = drag();
    this.tow = drag();
    this.assist = true;
  }

  // --- What the picture and the game read, in cells ---
  get x() {
    return this.born ? cells(this.body.origin[0]) : this.x0;
  }
  get y() {
    return cells(this.body.origin[1]);
  }
  get z() {
    return this.born ? cells(this.body.origin[2]) : this.z0;
  }
  /** Heading, 0 towards +z. */
  get a() {
    return this.born ? Math.atan2(this.body.z[0], this.body.z[2]) : this.a0;
  }
  get pitch() {
    return Math.asin(clamp(-this.body.z[1], -1, 1));
  }
  get roll() {
    return Math.asin(clamp(this.body.x[1], -1, 1));
  }
  /** Speed along the machine, in cells per second. */
  get v() {
    return cells(this.speed);
  }
  private get speed() {
    return dot(this.body.v, this.body.z);
  }
  get effort() {
    return this.engine.work;
  }
  /** On its side or on its roof. */
  get over() {
    return this.born && this.body.y[1] < 0.5;
  }
  /** 0 to 1: how much of the measure of the tool is full. */
  get load() {
    if (this.arming && this.arm) return this.arm.cap ? (this.arm.load * 1.2) / this.arm.cap : +!!this.arm.held;
    if (this.front) return Math.max(this.front.load * 1.2, this.front.push) / this.front.cap;
    const b = this.bed ?? this.trailer?.bed;
    if (b) return (b.load * 1.2) / b.s.cap;
    return this.boom ? (this.boom.held?.mass ?? 0) / this.boom.allows : 0;
  }
  /** Slip of the wheels, for the ear and the dust: metres per second. */
  slip = 0;
  /** Where the work goes on, in cells. */
  working() {
    const p = this.boom
      ? this.hook.p
      : this.arming && this.arm
        ? this.body.at(this.arm.local(this.arm.joints().tip))
        : this.front
          ? this.body.at(this.front.lip(this))
          : this.body.p;
    return { x: cells(p[0]), z: cells(p[2]) };
  }
  /** Front, back and half width of what bumps into things, in metres. */
  hullOf() {
    const [w, , l] = this.spec.size,
      f = this.front;
    return {
      nose: f && f.s.kind !== 'mid' ? Math.max(l / 2, this.front!.lip(this)[2]) : l / 2,
      tail: l / 2,
      half: Math.max(w / 2, f && f.s.kind === 'blade' ? f.s.wide / 2 : 0),
    };
  }
  knock(k: 'stone' | 'steel' | 'wall', p: V3, size: number) {
    if (this.noises.length < 12) this.noises.push({ k, x: cells(p[0]), z: cells(p[2]), size });
  }

  // --- Buttons ---
  /** Puts the machine back on its wheels, where it lies. */
  recover(soil: Soil) {
    const [x, , z] = this.body.p,
      a = Math.atan2(this.body.z[0], this.body.z[2]);
    this.settleAt(soil, clamp(x, 6, SITE * METRES - 6), clamp(z, 6, SITE * METRES - 6), a);
  }
  private settleAt(soil: Soil, x: number, z: number, a: number) {
    this.balance();
    // It lies along the slope, as low as its wheels allow.
    const at: V3[] = this.soles.map((q) => {
        const X = x + Math.cos(a) * q.x + Math.sin(a) * q.z,
          Z = z - Math.sin(a) * q.x + Math.cos(a) * q.z;
        return [X, soil.y(cells(X), cells(Z)) * METRES, Z];
      }),
      n = lie(at),
      y = Math.max(...at.map((p) => p[1] + ((p[0] - x) * n[0] + (p[2] - z) * n[2]) / n[1]));
    this.body.place(x, y + 0.02, z, a, n);
    this.born = true;
    this.asleep = 0;
    const t = this.trailer;
    if (t) t.body.place(x - Math.sin(a) * 6.1, y + 0.05, z - Math.cos(a) * 6.1, a);
    if (this.boom) {
      const h = this.body.at(this.boom.head());
      this.hook.place(h[0], h[1] - this.boom.rope, h[2], 0);
    }
  }
  /** Hangs an implement behind the tractor. */
  couple(h: Hitch, soil: Soil) {
    if (this.kind !== 'tractor' || h === this.hitch) return;
    const old = this.trailer;
    if (old) {
      if (old.bed.load) soil.pour(cells(old.body.p[0]), cells(old.body.p[2]), old.bed.load / CUBE, 0.15, old.bed.tone);
      soil.bins.splice(soil.bins.indexOf(old.bed.bin), 1);
    }
    this.hitch = h;
    this.raised = 1;
    this.spin = false;
    this.trailer = h === 'trailer' ? new Trailer(this.body, this) : null;
    if (this.trailer) {
      soil.bins.push(this.trailer.bed.bin);
      const a = this.a,
        [x, y, z] = this.body.origin;
      this.trailer.body.place(x - Math.sin(a) * 6.1, y + 0.05, z - Math.cos(a) * 6.1, a);
    }
    this.asleep = 0;
  }

  // --- One step ---
  step(soil: Soil, q: Orders, dt: number, blocked: Blocked) {
    if (!this.born) this.settleAt(soil, this.x0 * METRES, this.z0 * METRES, this.a0);
    if (q.dig) q = this.digs(q);
    this.orders = q;
    let busy = false;
    for (const k in q) if (q[k]) busy = true;
    // Somebody is loading it.
    const b = this.bed;
    if (b && Math.abs(b.bin.hold.load * CUBE - b.load) > 0.001) busy = true;
    // Parked and still: it costs nothing until the ground moves under it.
    if (!busy && !this.moving()) {
      this.asleep++;
      if (this.asleep > 90) {
        if (this.asleep % 20) return;
        const now = this.soles.map((s) => soil.y(cells(this.body.at(s.o.l)[0]), cells(this.body.at(s.o.l)[2])));
        if (this.asleep > 120 && now.every((v, i) => Math.abs(v - this.stand[i]) < 6e-4)) return;
        this.stand = now;
      }
    } else this.asleep = 0;
    this.balance();
    this.pose(q, dt);
    this.ground(soil);
    this.walls(blocked, dt);
    this.stones(soil, dt);
    this.arm?.order(this.arming || this.kind === 'shovel' ? q : {}, this.body.m * 9.81);
    this.front?.order(this.arming ? {} : q);
    this.bed?.order(q.tip ?? 0);
    this.trailer?.bed.order(q.tip ?? 0);
    this.boom?.order(q);
    const moves: Move[] = [
        ...(this.arm ? Object.values(this.arm.m) : []),
        ...(this.front ? Object.values(this.front.m) : []),
        ...(this.bed ? [this.bed.m] : []),
        ...(this.trailer ? [this.trailer.bed.m] : []),
        ...(this.boom ? Object.values(this.boom.m) : []),
      ],
      oil = moves.some((m) => m.want) || !!q.swing,
      feet: Foot[] = [
        ...this.soles.map((s) => s.o),
        ...this.hull,
        ...this.props.map((p) => p.o),
        ...(this.arm ? [this.arm.bear] : []),
        ...(this.front ? [this.front.bear] : []),
      ],
      drags = [
        this.push,
        this.tow,
        ...(this.arm ? [this.arm.drag] : []),
        ...(this.front ? [this.front.drag] : []),
      ].filter((d) => d.most > 0),
      bodies = [{ b: this.body, feet }],
      belts: Belt[] = [...this.belts, ...this.free],
      links: Link[] = [];
    if (this.trailer) {
      bodies.push({ b: this.trailer.body, feet: [...this.trailer.soles.map((s) => s.o), ...this.trailer.hull] });
      belts.push(...this.trailer.belts);
      links.push(this.trailer.link);
    }
    if (this.boom && this.rope) {
      const f = this.catch;
      f.l = [0, -(this.boom.held?.r ?? 0.25), 0];
      plane(f, soil, this.hook.at(f.l));
      bodies.push({ b: this.hook, feet: [f] });
      links.push(this.rope);
      this.rope.pa = this.boom.head();
      this.rope.rope = this.boom.rope;
      const m = 250 + (this.boom.held?.mass ?? 0);
      if (m !== this.hook.m) this.hook.balance(m, this.hook.com, [m * 0.4, m * 0.4, m * 0.4]);
      // Air and the twist of the cable calm it down in the end.
      this.hook.v = this.hook.v.map((v) => v * (1 - dt * 0.12)) as V3;
      this.hook.w = [0, 0, 0];
    }
    const h = dt / SUB,
      was = this.stance();
    for (let k = 0; k < SUB; k++) {
      this.power(q, h, oil);
      this.pump.step(moves, h);
      const live = clamp(this.engine.rpm / this.spec.engine.rated, 0, 1);
      this.arm?.sub(h, this, live);
      this.front?.sub(h, this);
      this.bed?.sub(h);
      this.trailer?.bed.sub(h);
      this.boom?.sub(h, this, live);
      for (const w of this.hits) {
        const v = dot(this.body.speed(w.p), w.n);
        if (v < 0.05) {
          const j = (0.05 - v) / this.body.ease(w.p, w.n);
          this.body.push([w.n[0] * j, 0, w.n[2] * j], w.p);
        }
      }
      settle(bodies, belts, drags, links, h);
      this.box?.follow((this.belts[0].u + this.belts[1].u) / 2);
      this.arm?.felt(this.body);
      this.front?.felt();
    }
    this.clash(was);
    // The edge of the site is the end of the world for a machine.
    const [px, , pz] = this.body.p,
      far = SITE * METRES - 5;
    if (px < 5 || pz < 5 || px > far || pz > far) {
      this.body.p = [clamp(px, 5, far), this.body.p[1], clamp(pz, 5, far)];
      this.body.v = [px < 5 || px > far ? 0 : this.body.v[0], this.body.v[1], pz < 5 || pz > far ? 0 : this.body.v[2]];
    }
    const had = (this.arm?.load ?? 0) + (this.front?.load ?? 0);
    this.arm?.work(soil, dt, this);
    this.front?.work(soil, dt, this);
    this.moved +=
      Math.max(0, (this.arm?.load ?? 0) + (this.front?.load ?? 0) - had) + (this.front?.push ?? 0) * dt * 0.2;
    this.bed?.work(soil, dt, this, this.a);
    const t = this.trailer;
    t?.bed.work(soil, dt, t, Math.atan2(t.body.z[0], t.body.z[2]));
    this.implement(soil, q, dt);
    this.hoist();
    this.haul();
  }
  /** One key does the work of both hands: see `Arm.plan` and `Front.plan`. */
  private digs(q: Orders): Orders {
    const { dig, ...own } = q;
    if (this.arm && (this.arming || this.kind === 'shovel')) {
      // Nobody digs with a backhoe before its feet are down.
      if (this.props.length && this.legs < 0.95) return { ...own, legs: 1 };
      return q;
    }
    return this.front ? { ...own, ...this.front.plan(q, this.speed) } : own;
  }
  private catch = foot([0, -0.25, 0], 3e5, 2e4, null);
  private moving() {
    const b = this.body;
    return (
      Math.hypot(...b.v) > 0.03 ||
      Math.hypot(...b.w) > 0.02 ||
      (this.boom ? Math.hypot(...this.hook.v) > 0.05 : false) ||
      [this.arm?.turn, ...(this.arm ? Object.values(this.arm.m) : []).map((m) => m.rate)].some(
        (v) => Math.abs(v ?? 0) > 0.005,
      )
    );
  }
  /** Weighs the machine as it stands now: a bucket out at arm's length moves the balance. */
  private balance() {
    const s = this.spec,
      l: Part[] = [
        [s.mass, [0, ...s.com]],
        ...(this.arm?.parts() ?? []),
        ...(this.front?.parts(this) ?? []),
        ...(this.bed?.parts() ?? []),
        ...(this.boom?.parts() ?? []),
      ];
    if (this.hitch !== 'none' && this.hitch !== 'trailer') {
      const q = HITCHES[this.hitch];
      // In the ground, it carries itself.
      l.push([q.mass * (0.25 + 0.75 * this.raised), [0, 0.45 + this.raised * 0.55, q.z]]);
    }
    let m = 0;
    const c: V3 = [0, 0, 0];
    for (const [w, p] of l) {
      m += w;
      for (const i of [0, 1, 2] as const) c[i] += p[i] * w;
    }
    for (const i of [0, 1, 2] as const) c[i] /= m;
    const [w, h, long] = s.size,
      I: V3 = [
        (s.mass * (h * h + long * long)) / 13,
        (s.mass * (w * w + long * long)) / 13,
        (s.mass * (w * w + h * h)) / 13,
      ];
    for (const [k, p] of l) {
      const [x, y, z] = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      I[0] += k * (y * y + z * z);
      I[1] += k * (x * x + z * z);
      I[2] += k * (x * x + y * y);
    }
    this.body.balance(m, c, I);
  }
  /** Steering, stabilisers, implements: slow things moved by oil. */
  private pose(q: Orders, dt: number) {
    const s = this.spec,
      live = clamp(this.engine.rpm / s.engine.idle, 0, 1),
      v = Math.abs(this.speed),
      want = -(q.turn ?? 0) * s.steer * (s.bend === undefined ? 1 / (1 + (v / 9) ** 2) : 1),
      by = clamp(want - this.steer, -dt * live, dt * live) * (s.bend === undefined ? 1.1 : 0.62);
    this.steer += by;
    const L = s.wheels ? Math.max(...s.wheels.map((w) => w.z)) - Math.min(...s.wheels.map((w) => w.z)) : 1;
    if (s.bend !== undefined) this.bow = this.steer;
    for (const o of this.soles) {
      if (s.bend !== undefined && o.z > s.bend) {
        const n = Math.sin(this.bow),
          c = Math.cos(this.bow),
          r = by / dt;
        o.o.l = [o.x * c + o.z * n, 0, o.z * c - o.x * n];
        o.o.u = [r * o.o.l[2], 0, -r * o.o.l[0]];
        o.o.a = this.bow;
      } else if (o.steer) {
        // The inner wheel turns more than the outer one: both follow circles around the same point.
        const t = Math.tan(this.steer);
        o.o.a = Math.abs(t) < 1e-4 ? 0 : Math.atan(L / (L / t - o.x)) * o.steer;
      }
    }
    if (q.legs) this.legs = clamp(this.legs + q.legs * dt * 0.4 * live, 0, 1);
    if (this.boom) this.boom.legs = this.legs;
    for (const p of this.props) p.o.l[1] = p.up + (p.down - p.up) * this.legs;
    if (q.hitch) this.raised = clamp(this.raised + q.hitch * dt * 0.55 * live, 0, 1);
    if (q.rip) this.ripper = clamp(this.ripper + q.rip * dt * 0.6 * live, 0, 1);
  }
  private static WHOLE = new Set(['go', 'turn', 'left', 'right']);
  /** Seconds since a lever was last moved: the engine goes down to idle by itself. */
  private rest = 9;
  /** From the pedal to the ground. */
  private power(q: Orders, dt: number, oil: boolean) {
    const s = this.spec,
      e = this.engine,
      go = q.go ?? 0,
      v = this.speed;
    let hold = 0,
      hand: number;
    this.rest = oil || Object.keys(q).some((k) => q[k] && Vehicle.WHOLE.has(k)) ? 0 : this.rest + dt;
    if (s.tracks || s.hydro) {
      // An oil motor at each side: the levers ask for a speed, the engine gives what force it can.
      const { force, top } = s.tracks ?? s.hydro!,
        turn = s.tracks ? (q.turn ?? 0) * 0.8 : 0,
        // A paver creeps while it lays: its screed needs an even pace.
        ask = [(q.left ?? 0) + go + turn, (q.right ?? 0) + go - turn].map(
          (v) => v * (this.kind === 'paver' && this.spin ? 0.6 : 1),
        ),
        over = Math.max(1, Math.abs(ask[0]), Math.abs(ask[1])),
        live = clamp(e.rpm / s.engine.rated, 0, 1.05),
        most = s.engine.power * 820 * live * e.ease;
      let work = 0;
      this.belts.forEach((b, i) => {
        const to = (ask[i] / over) * top * Math.min(1, live * 1.1),
          // Twenty tons do not jump: it takes a second and more to reach a walking pace.
          f = clamp((to - b.u) * force * 0.95, -force, force),
          cap = most / 2 / Math.max(0.15, Math.abs(b.u));
        b.force = e.on ? clamp(f, -cap, cap) : 0;
        b.hold = ask[i] && e.on ? 0 : force * 0.8;
        if (q.brake || this.park) {
          b.force = 0;
          b.hold = force;
        }
        work += Math.max(0, b.force * b.u);
      });
      hand = this.assist && this.rest > 4 ? 0.12 : 0.88;
      this.pull(e, hand, this.pump.load + (e.turn > 5 ? work / 0.8 / e.turn : 0) + this.shaft(), dt);
    } else {
      const g = this.box!;
      let gas = 0,
        brake = q.brake ?? 0;
      if (go && !this.park) {
        const way = go > 0 ? 1 : -1;
        if (v * way > -0.4) {
          g.set(way);
          gas = Math.abs(go);
        } else brake = Math.max(brake, Math.abs(go));
      } else {
        // Foot off the pedal: the engine holds the machine back, then the brake keeps it where it stopped.
        if (Math.abs(v) < 2.5 || oil) g.set(0);
        brake = Math.max(brake, Math.abs(v) < 0.25 ? 1 : Math.abs(v) < 2.5 ? 0.22 : 0.1);
      }
      if (brake > 0.3) g.set(0);
      if (this.park) brake = 1;
      hold = s.brake * brake;
      hand = Math.max(gas, oil ? 0.62 : 0, this.spin ? 0.75 : 0);
      const u = (this.belts[0].u + this.belts[1].u) / 2,
        f = g.step(u, gas, dt),
        left = this.pull(e, hand, this.pump.load + g.load + this.shaft(), dt, g.tied),
        push = g.tied ? left * g.ratio * 0.9 * g.way : f;
      for (const b of this.belts) {
        b.m = 260 + g.flywheel / 2;
        b.force = push / 2;
        b.hold = hold * 0.3;
      }
      for (const b of this.free) b.hold = hold * 0.2;
      for (const b of this.trailer?.belts ?? []) b.hold = hold * 0.12;
    }
    for (const o of [...this.soles, ...(this.trailer?.soles ?? [])]) if (o.o.belt) o.o.belt.hold += o.drag;
    if (this.kind === 'loader' && this.legs > 0.6) for (const b of this.belts) b.hold += 2e4;
  }
  /** What a drum or a power take-off takes from the shaft. */
  private shaft() {
    if (this.kind === 'marker' || this.kind === 'poler') return this.spin ? 6 : 0;
    return this.spin ? (this.kind === 'roller' || this.kind === 'paver' ? 60 : this.raised < 0.5 ? 190 : 40) : 0;
  }
  private pull(e: Engine, hand: number, load: number, dt: number, tied = false) {
    return e.step(hand, load, dt, tied);
  }
  /** What each wheel finds under itself, and the rut it leaves. */
  private ground(soil: Soil) {
    this.slip = 0;
    const under = (o: Sole, b: Rigid) => {
      const f = o.o,
        p = b.at(f.l),
        u = b.speed(p),
        dt = 1 / 60;
      plane(f, soil, p, o.kind === 1 ? 0.035 : 0.025);
      // A short wheel feels every clod; the ground under it is what its whole length lies on.
      o.run += Math.hypot(u[0], u[2]) * dt;
      o.slid += Math.abs(f.slip) * dt;
      if (f.load > 100) this.slip = Math.max(this.slip, Math.abs(f.slip));
      if (f.load < 60) {
        o.drag = 0;
        return;
      }
      if (o.run < 0.1 && o.slid < 0.12) return;
      const d = b.out([Math.sin(f.a), 0, Math.cos(f.a)]),
        n = Math.hypot(d[0], d[2]) || 1,
        [x, z, dx, dz] = [cells(p[0]), cells(p[2]), d[0] / n, d[2] / n];
      if (o.kind === 3) {
        // Vibration doubles what a drum presses.
        const kPa = (f.load / (o.w * 2) / 0.22 / 1000) * (this.spin ? 2.4 : 1);
        soil.pack(x, z, dx, dz, cells(o.w), kPa);
        f.grip = 0.42;
        f.side = 0.42;
        o.drag = f.load * 0.03;
      } else {
        const kPa = f.load / (o.w * 2 * o.long) / 1000,
          got = soil.press(x, z, dx, dz, kPa, cells(o.w), o.kind, cells(o.slid)),
          hard = o.kind === 1 ? 1.32 : 1.12;
        f.grip = got.grip * hard;
        // Cleats hold less sideways: that is how a track turns.
        f.side = got.grip * (o.kind === 1 ? 0.52 : 1.1);
        o.drag = Math.min(f.load * 0.4, got.drag * 1000 * o.w * 2 + f.load * 0.018);
      }
      o.run = o.slid = 0;
    };
    for (const o of this.soles) under(o, this.body);
    for (const o of this.trailer?.soles ?? []) under(o, this.trailer!.body);
    const low = [
      ...this.hull.map((o) => [o, this.body] as const),
      ...this.props.map((p) => [p.o, this.body] as const),
      ...(this.trailer?.hull ?? []).map((o) => [o, this.trailer!.body] as const),
    ];
    for (const [o, b] of low) plane(o, soil, b.at(o.l));
  }
  /**
   * Masonry in the way: `work` kilojoules at a place, pushed towards `dx, dz`; all in cells. True when it gave way.
   * Without it, or when it always says no, a wall is a wall.
   */
  batter: ((x: number, z: number, y: number, work: number, dx: number, dz: number) => boolean) | null = null;
  /** Point of the breaker on a wall: it bites a hand's breadth around, and forward. */
  chisel(p: V3, work: number): boolean {
    if (!this.solid || !this.batter || !this.arm) return false;
    const elbow = this.body.at(this.arm.local(this.arm.joints().elbow)),
      d = [p[0] - elbow[0], p[2] - elbow[2]],
      n = Math.hypot(d[0], d[1]) || 1;
    for (const [out, up] of [
      [0.12, 0],
      [0.3, 0],
      [0.15, -0.2],
      [0, -0.3],
      [0.15, 0.2],
    ]) {
      const [x, z, y] = [p[0] + (d[0] / n) * out, p[2] + (d[1] / n) * out, p[1] + up].map(cells);
      if (!this.solid(x, z, y)) continue;
      if (work) this.batter(x, z, y, work, d[0] / n, d[1] / n);
      return true;
    }
    return false;
  }
  /** Houses, walls, deep water, other machines. */
  private walls(blocked: Blocked, dt: number) {
    this.hits.length = 0;
    const [w, , l] = this.spec.size,
      half = this.front?.s.kind === 'blade' ? this.front.s.wide / 2 : w / 2,
      at: [V3, boolean][] = [];
    for (const [x, z] of [
      [half, l / 2],
      [0, l / 2],
      [-half, l / 2],
      [half, -l / 2],
      [0, -l / 2],
      [-half, -l / 2],
      [half, 0],
      [-half, 0],
    ])
      at.push([[x, 0.8, z], false]);
    for (const p of this.tips()) at.push([p, true]);
    if (this.trailer) for (const x of [-1.2, 1.2]) for (const z of [-2.6, 0, 2.6]) at.push([[x, 0.8, z], false]);
    at.forEach(([q, tool], k) => {
      // The last six belong to the trailer.
      const own = !this.trailer || k < at.length - 6,
        p = (own ? this.body : this.trailer!.body).at(q),
        [X, Z] = [cells(p[0]), cells(p[2])],
        full = (x: number, z: number) => (tool ? !!this.solid?.(x, z, cells(p[1])) : blocked(x, z));
      if (!full(X, Z)) return;
      // The way out: towards whatever is free around.
      let a = 0,
        b = 0;
      for (let k = 0; k < 12; k++) {
        const u = Math.sin(k * 0.5236) * 0.09,
          w = Math.cos(k * 0.5236) * 0.09;
        if (!full(X + u, Z + w)) {
          a += u;
          b += w;
        }
      }
      if (!a && !b) [a, b] = [this.body.p[0] - p[0], this.body.p[2] - p[2]];
      const n = Math.hypot(a, b) || 1,
        w: V3 = [a / n, 0, b / n];
      const into = -dot(this.body.speed(p), w);
      if (into > 0.6) this.knock('wall', p, 0.6);
      // What it had gathered hits at once; then the engine leans on the wall, a third of a metre a second.
      const lean = this.orders.go || this.orders.left || this.orders.right ? 0.55 * 9.81 * 0.35 * dt : 0,
        work = (this.body.m * (0.5 * Math.max(0, into) ** 2 + lean)) / 1000;
      if (work > 0.02 && this.batter?.(X, Z, cells(p[1]), work, -w[0], -w[2])) {
        for (const k of [0, 2]) this.body.v[k] *= 0.88;
        this.knock('wall', p, 0.7);
        return;
      }
      this.hits.push({ p, n: w });
    });
  }
  /** Is there a wall, or another machine, at this place and height? All in cells. Set by whoever owns the site. */
  solid: ((x: number, z: number, y: number) => boolean) | null = null;
  /** Where its tools are, in metres of the site. */
  reach(): V3[] {
    return this.tips().map((p) => this.body.at(p));
  }
  /** The boom from its foot to the tip of the tool, in metres. Nothing for a machine without one. */
  limbs(): V3[] {
    const a = this.arm;
    if (!a) return [];
    const { elbow, wrist, tip } = a.joints();
    return [[a.s.pz, a.s.py] as [number, number], elbow, wrist, tip].map((p) => this.body.at(a.local(p)));
  }
  /** What reaches out of the machine, seen from it: joints and lip of its tools. */
  private tips(): V3[] {
    const a = this.arm,
      f = this.front,
      B = this.boom,
      out: V3[] = [];
    if (a) {
      const { elbow, wrist, tip } = a.joints(),
        w = a.wide / 2;
      out.push(a.local(elbow), a.local([(elbow[0] + wrist[0]) / 2, (elbow[1] + wrist[1]) / 2]), a.local(wrist));
      out.push(a.local(tip, w), a.local(tip, -w));
    }
    if (f && f.s.kind !== 'mid') for (const s of [-1, 0, 1]) out.push(f.lip(this, (s * f.s.wide) / 2));
    if (B) {
      const h = B.head();
      out.push(h, [h[0] * 0.6, h[1] * 0.6 + B.s.py * 0.4, h[2] * 0.6 + B.s.ring * 0.4]);
    }
    return out;
  }
  /** A tool that has just met something hard goes back where it was, and its oil stops. */
  private clash(was: number[]) {
    if (!this.solid) return;
    const tips = this.tips(),
      met = tips.filter((p) => this.touches(p));
    if (!met.length) return;
    const now = this.stance();
    this.stance(was);
    const old = this.tips();
    // It was in there already: let it out.
    if (old.some((p) => this.touches(p))) return void this.stance(now);
    // The strength of its rams, over the way it would have gone: masonry gives in before steel does.
    let held = false;
    for (const p of met) {
      const [a, b] = [this.body.at(p), this.body.at(old[tips.indexOf(p)])],
        d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
        far = Math.max(0.007, Math.hypot(d[0], d[1], d[2])),
        n = Math.hypot(d[0], d[2]) || 1;
      if (this.batter?.(cells(a[0]), cells(a[2]), cells(a[1]), (this.body.m * 6.5 * far) / 1000, d[0] / n, d[2] / n))
        this.knock('wall', a, 0.6);
      else held = true;
    }
    if (!held) return void this.stance(now);
    for (const m of [this.arm?.m, this.front?.m, this.boom?.m].flatMap((q) =>
      q ? (Object.values(q) as Move[]) : [],
    )) {
      if (Math.abs(m.rate) > 0.25) this.knock('steel', this.body.at(this.tips()[0]), 0.5);
      m.rate = 0;
    }
    if (this.arm) this.arm.turn = 0;
    if (this.boom) this.boom.turn = 0;
  }
  private touches(p: V3) {
    const q = this.body.at(p);
    return this.solid!(cells(q[0]), cells(q[2]), cells(q[1]));
  }
  /** Angles of the tools, read or put back. */
  private stance(to?: number[]): number[] {
    const { arm: a, front: f, boom: b } = this;
    if (to) {
      if (a) [a.swing, a.boom, a.stick, a.bucket] = to;
      if (f) [f.lift, f.curl, f.yaw, f.cant] = to.slice(4);
      if (b) [b.swing, b.luff, b.long] = to.slice(8);
      return to;
    }
    return [
      ...(a ? [a.swing, a.boom, a.stick, a.bucket] : [0, 0, 0, 0]),
      ...(f ? [f.lift, f.curl, f.yaw, f.cant] : [0, 0, 0, 0]),
      ...(b ? [b.swing, b.luff, b.long] : [0, 0, 0]),
    ];
  }
  /** Blocks: pushed, they slow the machine by their weight; small ones go into the bucket. */
  private stones(soil: Soil, dt: number) {
    const b = this.body,
      { half, nose, tail } = this.hullOf(),
      f = this.front,
      lip = f?.lip(this),
      dug = !this.arming && f && lip && f.s.kind === 'bucket';
    for (const o of soil.stones) {
      if (o.held) continue;
      const p: V3 = [o.x * METRES, o.y * METRES, o.z * METRES],
        d: V3 = [p[0] - b.p[0], p[1] - b.p[1], p[2] - b.p[2]];
      if (Math.abs(d[0]) + Math.abs(d[2]) > 16) continue;
      const r = o.r * METRES,
        l = b.in(d);
      l[0] += b.com[0];
      l[1] += b.com[1];
      l[2] += b.com[2];
      if (this.arming && this.arm?.g.cap && this.arm.keeps > 0.4 && r < this.arm.wide * 0.36) {
        const tip = b.at(this.arm.local(this.arm.joints().tip));
        if (Math.hypot(tip[0] - p[0], tip[1] - p[1], tip[2] - p[2]) < 0.55 + r && this.blocks.length < 4) {
          o.held = true;
          this.blocks.push({ s: o, arm: true, x: 0 });
          this.knock('steel', p, r);
          continue;
        }
      }
      if (
        dug &&
        r < 0.5 &&
        f.keeps > 0.3 &&
        Math.abs(l[0] - lip[0]) < f.s.wide / 2 - r * 0.5 &&
        l[2] > lip[2] - 0.7 &&
        l[2] < lip[2] + 0.25 + r * 0.4 &&
        l[1] > lip[1] - r &&
        l[1] < lip[1] + 0.9 &&
        this.blocks.length < 5
      ) {
        o.held = true;
        this.blocks.push({ s: o, arm: false, x: l[0] - lip[0] });
        this.knock('steel', p, r);
        continue;
      }
      // Low enough, it goes between the wheels.
      const blade = lip && l[2] > lip[2] - 0.6 && lip[1] < l[1] + r;
      if (l[2] > nose + r || l[2] < -tail - r || Math.abs(l[0]) > half + r || l[1] > 2.4) continue;
      if (l[1] + r < 0.45 && !blade) continue;
      const out = [nose + r - l[2], l[2] + tail + r, half + r - l[0], l[0] + half + r],
        k = out.indexOf(Math.min(...out)),
        n = b.out(
          (
            [
              [0, 0, 1],
              [0, 0, -1],
              [1, 0, 0],
              [-1, 0, 0],
            ] as V3[]
          )[k],
        ),
        m = KILO(r),
        v = dot(b.speed(p), n) - (o.vx * n[0] + o.vz * n[2]) * METRES,
        by = Math.min(out[k], 0.06);
      o.x += cells(n[0] * by);
      o.z += cells(n[2] * by);
      o.y = Math.max(o.y, soil.y(o.x, o.z) + o.r * 0.55);
      if (v <= 0) continue;
      const j = v / (1 / m + b.ease(p, n)) + m * 9.81 * 0.35 * dt,
        go = v * (1 / m / (1 / m + b.ease(p, n)));
      b.push([-n[0] * j, 0, -n[2] * j], p);
      o.vx += cells(n[0] * go * 1.02);
      o.vz += cells(n[2] * go * 1.02);
      if (v > 0.5) this.knock('stone', p, Math.min(1, r * v));
    }
  }
  /** Blocks on board follow the bucket, and leave it with the earth. */
  private haul() {
    this.blocks = this.blocks.filter((c, i) => {
      const s = c.s,
        arm = this.arm,
        f = this.front;
      let p: V3, keep: number;
      if (c.arm && arm) {
        const j = arm.joints();
        p = this.body.at(arm.local([(j.wrist[0] + j.tip[0]) / 2, (j.wrist[1] + j.tip[1]) / 2], (i % 3) * 0.3 - 0.3));
        keep = arm.keeps;
      } else {
        const l = f!.lip(this, c.x);
        p = this.body.at([l[0], l[1] + s.r * 7, l[2] - 0.55]);
        keep = f!.keeps;
      }
      [s.x, s.y, s.z] = [cells(p[0]), cells(p[1]), cells(p[2])];
      if (keep > 0.25) return true;
      const v = this.body.speed(p),
        z = this.body.out([Math.sin(this.bow), 0, Math.cos(this.bow)]),
        k = c.arm ? 0 : 0.6;
      Object.assign(s, {
        held: false,
        vx: cells(v[0] + z[0] * k),
        vz: cells(v[2] + z[2] * k),
        vy: cells(v[1]) - 0.02,
        w: [3, 1, 2],
      });
      return false;
    });
  }
  /** Way covered by the implement since it last touched the ground. */
  private track = 0;
  /** Plough, harrow, mower, ripper. */
  private implement(soil: Soil, _q: Orders, dt: number) {
    const b = this.body,
      v = this.speed;
    this.tow.most = 0;
    const deep = this.kind === 'dozer' ? (1 - this.ripper) * 0.55 : 0;
    this.track += Math.abs(v) * dt;
    const tick = this.track > 0.12;
    if (tick) this.track = 0;
    const at = (x: number, z: number) => {
        const p = b.at([x, 0, z]);
        return [cells(p[0]), cells(p[2])] as const;
      },
      n = Math.hypot(b.z[0], b.z[2]) || 1,
      [dx, dz] = [b.z[0] / n, b.z[2] / n],
      drag = (z: number, most: number) => {
        this.tow.p = b.at([0, 0, z]);
        this.tow.d = [dx * Math.sign(v || 1), 0, dz * Math.sign(v || 1)];
        this.tow.most = most;
      };
    if (deep > 0.06) {
      const [x, z] = at(0, -2.9);
      drag(-2.9, Math.min(2.6e5, soil.tough(x, z, cells(deep)) * 1000 * 0.09 * 3 * deep * 2.2));
      if (tick && v > 0.05) for (const s of [-0.8, 0, 0.8]) soil.loosen(...at(s, -2.9), 0.04, cells(deep));
      return;
    }
    if (this.kind !== 'tractor' || this.hitch === 'none' || this.trailer || this.raised > 0.35) return;
    const t = HITCHES[this.hitch],
      [x, z] = at(0, t.z);
    if (this.hitch === 'plough') {
      drag(t.z, soil.tough(x, z, 0.025) * 1000 * t.wide * 0.26 * 0.62);
      if (tick && v > 0.1)
        for (let k = 0; k < 4; k++) soil.loosen(...at(0.66 - k * 0.44, t.z - k * 0.5 + 0.8), 0.028, 0.027);
    } else if (this.hitch === 'harrow') {
      drag(t.z, 9000);
      if (!tick || !this.spin || v < 0.05) return;
      for (let k = -3; k <= 3; k++) soil.loosen(...at(k * 0.45, t.z), 0.03, 0.009);
      for (const s of [0.35, 0.6]) soil.pack(...at(0, t.z - s), dx, dz, cells(t.wide / 2), 14, 0);
    } else if (this.spin && tick && v > 0.05) soil.mow(x, z, dx, dz, cells(t.wide / 2));
  }
  /** The hook of the crane takes what lies under it, and lets it down where one wants. */
  private hooked = false;
  private hoist() {
    const c = this.boom;
    if (!c) return;
    const on = (this.orders.act ?? 0) > 0.5;
    if (on && !this.hooked) {
      if (c.held) {
        c.held.drop(this.hook.v);
        c.held = null;
      } else {
        const p = this.hook.p;
        c.held = c.grab?.([p[0], p[1] - 0.6, p[2]], 1.5, false) ?? null;
        if (c.held) {
          this.knock('steel', p, 0.5);
          c.rope = Math.max(1.2, c.rope);
        }
      }
    }
    this.hooked = on;
    c.held?.put([this.hook.p[0], this.hook.p[1] - 0.3, this.hook.p[2]], c.swing + this.a + Math.PI / 2);
  }
}
