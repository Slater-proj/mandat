/**
 * What a machine works with: a digging arm, a bucket or a blade in front, a tipping bed, a crane. Each one is moved by
 * its rams, feels the earth, and hands the force it meets back to the machine: pressed down, a bucket lifts the tracks.
 */
import { type Drag, type Foot, foot, type Rigid, type V3 } from './body.ts';
import { type Move, move } from './engine.ts';
import { clamp, METRES } from './scale.ts';
import { type Bin, Soil, type Stone } from './soil.ts';
import { type ArmSpec, type CraneSpec, type FrontSpec, GEARS, type Gear } from './specs.ts';

/** Levers, from -1 to 1. Missing: untouched. */
export type Orders = Record<string, number>;
/** What a tool sees of the machine that carries it. */
export interface Host {
  body: Rigid;
  /** Angle of the front half against the back one, on machines that bend. */
  bow: number;
  rnd: () => number;
  /** Something firm was struck, for the ear and the eye. */
  knock(k: 'stone' | 'steel' | 'wall', p: V3, size: number): void;
  /** A blow of the breaker against masonry, in kilojoules. False: nothing there. */
  chisel?(p: V3, work: number): boolean;
}
/** Something held by a claw or a hook: a block, a trunk. */
export interface Held {
  mass: number;
  /** Half height, to hang it. */
  r: number;
  put(p: V3, a: number): void;
  drop(v: V3): void;
}
/** Finds what lies within reach of a claw. `saw`: it may be a tree still standing. */
export type Grab = (p: V3, r: number, saw: boolean) => Held | null;
/** Cubic metres in a cubic cell. */
export const CUBE = METRES ** 3;
/** Newtons of a cubic metre, as it lay in the ground. */
const WEIGHT = 17000;
export type Part = [number, V3];
const cells = (v: number) => v / METRES;
/** Speed of a tool made of a joint turning at `w`, seen in a plane: along, up. */
const swing = (w: number, z: number, y: number): [number, number] => [-w * y, w * z];

/** Share of the jerk of the arm that the machine feels: rams and hoses swallow the rest. */
const NOD = 0.55;
export class Arm {
  swing = 0;
  /** Speed of the slewing ring. */
  turn = 0;
  boom = 0.62;
  stick = -1.75;
  bucket = -1.15;
  /** Lean of a tilting bucket, and turn of a claw. */
  lean = 0;
  /** 0 closed, 1 open. */
  claw = 1;
  gear: Gear = 'bucket';
  /** Earth on board, in cubic metres as they lay in the ground. */
  load = 0;
  tone = 0;
  held: Held | null = null;
  readonly m: { boom: Move; stick: Move; bucket: Move };
  readonly drag: Drag;
  readonly bear: Foot;
  /** Depth of the teeth in the ground, in metres. */
  under = 0;
  /** Blows of the breaker. */
  beat = 0;
  /** Seconds since the saw started. */
  sawing = 0;
  grab: Grab | null = null;
  /** The boom gives a little by itself while the stick pulls: the teeth keep a bite the machine can take. */
  assist = true;
  private f: V3 = [0, 0, 0];
  private inertia = 60000;
  /** Speed the boom had a moment ago. */
  private pace = 0;
  private q: Orders = {};
  constructor(
    readonly s: ArmSpec,
    b: Rigid,
  ) {
    this.m = { boom: move(s.rams.boom), stick: move(s.rams.stick), bucket: move(s.rams.bucket) };
    this.drag = { b, p: [0, 0, 0], d: [0, 0, 1], v: 0, most: 0, f: 0 };
    this.bear = foot([0, 0, 0], 1.4e6, 7e4, null);
    this.bear.grip = this.bear.side = 0.3;
    if (s.back) [this.boom, this.stick, this.bucket] = [1.2, -2.6, -1.3];
  }
  get g() {
    return GEARS[this.gear];
  }
  /** Size of the tools: those of a backhoe loader are half those of an excavator. */
  get k() {
    return this.s.back ? 0.62 : 1;
  }
  get wide() {
    return this.g.wide * (this.s.back ? 0.5 : 1);
  }
  get cap() {
    return this.g.cap * (this.s.back ? 0.2 : 1);
  }
  get yaw() {
    return (this.s.back ? Math.PI : 0) + this.swing;
  }
  /** Joints, in the plane of the arm: distance from the ring and height. */
  joints() {
    const { A, B, pz, py } = this.s,
      s = this.boom + this.stick,
      k = s + this.bucket,
      e: [number, number] = [pz + A * Math.cos(this.boom), py + A * Math.sin(this.boom)],
      w: [number, number] = [e[0] + B * Math.cos(s), e[1] + B * Math.sin(s)],
      C = this.g.C * this.k;
    return { elbow: e, wrist: w, tip: [w[0] + C * Math.cos(k), w[1] + C * Math.sin(k)] as [number, number] };
  }
  /** Point of the plane of the arm, in the frame of the machine. */
  local([r, y]: [number, number], side = 0): V3 {
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    return [s * r + c * side, y, this.s.ring + c * r - s * side];
  }
  /** Where the teeth point, on the machine. */
  private edge(): V3 {
    const k = this.boom + this.stick + this.bucket;
    return [Math.sin(this.yaw) * Math.cos(k), Math.sin(k), Math.cos(this.yaw) * Math.cos(k)];
  }
  /** How well the bucket holds its load: 1 with its mouth to the sky, 0 upside down. */
  get keeps() {
    const k = this.boom + this.stick + this.bucket;
    return k < -Math.PI ? 1 : clamp((-Math.cos(k) - 0.2) / 0.55, 0, 1);
  }
  parts(): Part[] {
    const j = this.joints(),
      s = this.s,
      mid = (a: [number, number], b: [number, number], k: number): [number, number] => [
        a[0] + (b[0] - a[0]) * k,
        a[1] + (b[1] - a[1]) * k,
      ],
      foot: [number, number] = [s.pz, s.py],
      l: Part[] = [
        [s.mA, this.local(mid(foot, j.elbow, 0.45))],
        [s.mB, this.local(mid(j.elbow, j.wrist, 0.4))],
        [
          this.g.mass * (s.back ? 0.2 : 1) + (this.load * WEIGHT) / 9.81 + (this.held?.mass ?? 0),
          this.local(mid(j.wrist, j.tip, 0.55)),
        ],
      ];
    if (s.house) l.push([s.house, this.local([s.hz, s.py * 0.95])]);
    this.inertia = s.house * 3.2 + l.reduce((n, [m, p]) => n + m * (p[0] ** 2 + (p[2] - s.ring) ** 2), 0) + 500;
    return l;
  }
  /** Force at which the boom stops pressing: a share of the weight of the machine, as its relief valve is set. */
  private press = 0;
  /** Where the one-key pass has got to. */
  pass: '' | 'reach' | 'bite' | 'pull' | 'lift' | 'done' | 'empty' = '';
  /**
   * The boom presses with a share of the weight of the machine, as on real excavators: past it the valve opens, and the
   * machine rests on its bucket instead of climbing on it. Stick and bucket keep all their strength: whatever they push
   * down, the boom gives way.
   */
  order(q: Orders, weight = 2e5) {
    // The further out it presses, the sooner the machine would tip: the valve of a real one knows that lever too.
    const base = this.s.back ? 1.5 : 1.2;
    this.press =
      weight * (this.assist ? Math.min(0.135, (0.5 * base) / Math.max(1, this.joints().tip[0] - base)) : 0.42);
    if (q.dig) q = { ...q, ...this.plan() };
    else this.pass = '';
    this.q = q;
    const ease = clamp((this.press - this.bear.load) / (this.press * 0.4), 0, 1);
    this.m.boom.want = (q.boom ?? 0) * (q.boom && q.boom < 0 ? ease : 1);
    this.m.stick.want = q.stick ?? 0;
    this.m.bucket.want = q.bucket || this.curls();
  }
  /** Angle of the teeth in the plane of the arm: straight down at -π/2, lying flat and looking at the machine at -π. */
  get bite() {
    return this.boom + this.stick + this.bucket;
  }
  /** What an operator does without thinking: while the stick comes in, the bucket closes on what it has gathered. */
  private curls() {
    if (!this.assist || !this.g.cap || !(this.m.stick.want < -0.1) || this.under < -0.5) return 0;
    const full = (this.load * Soil.bulk(this.tone)) / this.cap,
      // Teeth a little ahead of the vertical to go in, then flatter and flatter, mouth up at the end.
      to = full > 0.8 ? -3.75 : -1.95 - full * 1.1;
    return clamp((to - this.bite) * 2.2, -1, this.under > 0 ? 0 : 0.6);
  }
  /** One whole pass, held on a single key: reach out, teeth in, pull, close, lift. A full bucket is emptied instead. */
  private plan(): Orders {
    const s = this.s,
      full = (this.load * Soil.bulk(this.tone)) / (this.cap || 1),
      out = s.stick[1] - (s.back ? 0.75 : 0.5),
      near = (v: number) => clamp(v * 3, -1, 1);
    if (!this.pass) this.pass = full > 0.45 ? 'empty' : this.under > 0.03 ? 'pull' : 'reach';
    if (this.pass === 'empty')
      return this.load > 0
        ? // Above its own heap, and the stick finishes what the bucket cannot open any further.
          { bucket: 1, stick: this.bucket > 0.45 ? 1 : 0, boom: this.under > -0.7 ? 1 : 0 }
        : {};
    if (this.pass === 'reach') {
      if (this.stick > out - 0.08 && Math.abs(this.bite + 1.75) < 0.2) this.pass = 'bite';
      // High enough not to scrape the ground on the way out.
      else return { stick: near(out - this.stick), bucket: near(-1.75 - this.bite), boom: this.under > -0.5 ? 0.7 : 0 };
    }
    if (this.pass === 'bite') {
      if (this.under > (s.back ? 0.1 : 0.16) || (this.bear.load > this.press * 0.85 && this.under > 0))
        this.pass = 'pull';
      else return { boom: -1, bucket: near(-1.75 - this.bite) * 0.5 };
    }
    if (this.pass === 'pull') {
      if (full > 0.9 || this.stick < s.stick[0] + 0.12) this.pass = 'lift';
      else return { stick: -1, boom: 0, bucket: 0 };
    }
    if (this.pass === 'lift') {
      if (this.under < -1.3 && this.keeps > 0.97) this.pass = 'done';
      else return { bucket: this.bite > -3.9 ? -1 : 0, boom: 1, stick: 0 };
    }
    return {};
  }
  sub(dt: number, h: Host, live: number) {
    const s = this.s,
      j = this.joints(),
      m = this.m,
      go = (k: 'boom' | 'stick' | 'bucket', lim: [number, number]) => {
        const to = this[k] + m[k].rate * dt;
        this[k] = clamp(to, ...lim);
        if (this[k] !== to) m[k].rate = 0;
      };
    // Slewing: heavy things start slowly and stop slowly.
    const top = this.torqueOf() / this.inertia,
      want = -(this.q.swing ?? 0) * s.slew * live,
      acc = clamp((want - this.turn) * 7, -top, top) * (live || !this.turn ? 1 : 0.6);
    this.turn += acc * dt;
    this.swing += this.turn * dt;
    if (Math.abs(this.swing) > s.sweep) {
      this.swing = clamp(this.swing, -s.sweep, s.sweep);
      this.turn = 0;
    }
    const y = h.body.y,
      back = -this.inertia * acc * dt;
    h.body.twist([y[0] * back, y[1] * back, y[2] * back]);
    if (this.assist && m.stick.want < 0 && !m.boom.want && this.g.cap && this.under > -0.4) {
      // The stick draws an arc: the boom follows it, up and down, so that the teeth keep the depth that fills a bucket.
      const full = (this.load * Soil.bulk(this.tone)) / this.cap,
        deep = (s.back ? 0.24 : 0.34) * (full > 0.8 ? 0 : 1);
      this.boom = clamp(this.boom + clamp((this.under - deep) * 1.5, -0.24, 0.34) * live * dt, ...s.boom);
    }
    // Pushed up harder than its valve allows, the boom gives way: the machine never climbs on its own arm.
    const over = this.bear.load / (this.press || 1) - 1;
    if (over > 0) this.boom = clamp(this.boom + Math.min(0.55, over * 0.5) * live * dt, ...s.boom);
    const was = m.boom.rate - this.pace;
    go('boom', s.boom);
    go('stick', s.stick);
    go('bucket', [-2.75, 0.55]);
    // What sets the arm going pushes the machine the other way: it nods when a boom stops short.
    this.pace += was;
    if (was) {
      const heave = (n: number, [r, y]: [number, number]) => n * ((r - s.pz) ** 2 + (y - s.py) ** 2),
        arm =
          heave(s.mA * 0.33, j.elbow) +
          heave(s.mB, j.elbow) +
          heave(this.g.mass * (s.back ? 0.2 : 1) + (this.load * WEIGHT) / 9.81 + (this.held?.mass ?? 0), j.wrist),
        nod = h.body.out([-Math.cos(this.yaw), 0, Math.sin(this.yaw)]),
        k = -arm * was * NOD;
      h.body.twist([nod[0] * k, nod[1] * k, nod[2] * k]);
    }
    if (!s.back && this.gear === 'ditch') this.lean = clamp(this.lean + (this.q.lean ?? 0) * dt * 0.6, -0.75, 0.75);
    else if (this.gear === 'grapple' || this.gear === 'saw')
      this.lean = clamp(this.lean + (this.q.lean ?? 0) * dt * 1.4, -3.1, 3.1);
    else this.lean = 0;
    // Force on the teeth, brought back to the plane of the arm.
    const f = h.body.in(this.f),
      sy = Math.sin(this.yaw),
      cy = Math.cos(this.yaw),
      fr = f[0] * sy + f[2] * cy,
      fy = f[1],
      down = h.body.in([0, -9.81, 0])[1],
      foot: [number, number] = [s.pz, s.py],
      tool = this.g.mass * (s.back ? 0.2 : 1) + (this.load * WEIGHT) / 9.81 + (this.held?.mass ?? 0),
      about = (o: [number, number]) => (j.tip[0] - o[0]) * fy - (j.tip[1] - o[1]) * fr,
      lever = (o: [number, number], a: [number, number], b: [number, number], k: number) =>
        a[0] + (b[0] - a[0]) * k - o[0],
      wTool = (o: [number, number]) => tool * lever(o, j.wrist, j.tip, 0.55),
      wStick = (o: [number, number]) => s.mB * lever(o, j.elbow, j.wrist, 0.4);
    m.boom.load = -(about(foot) + down * (wTool(foot) + wStick(foot) + s.mA * lever(foot, foot, j.elbow, 0.45)));
    m.stick.load = -(about(j.elbow) + down * (wTool(j.elbow) + wStick(j.elbow)));
    m.bucket.load = -(about(j.wrist) + down * wTool(j.wrist));
    // Speed of the teeth on the machine.
    const v1 = swing(m.boom.rate, j.tip[0] - foot[0], j.tip[1] - foot[1]),
      v2 = swing(m.stick.rate, j.tip[0] - j.elbow[0], j.tip[1] - j.elbow[1]),
      v3 = swing(m.bucket.rate, j.tip[0] - j.wrist[0], j.tip[1] - j.wrist[1]),
      vr = v1[0] + v2[0] + v3[0],
      vy = v1[1] + v2[1] + v3[1],
      vs = this.turn * j.tip[0],
      l = this.local(j.tip),
      on = h.body.out([sy * vr + cy * vs, vy, cy * vr - sy * vs]),
      p = h.body.at(l),
      all = h.body.speed(p),
      d = this.drag;
    this.bear.l = l;
    this.bear.u = [sy * vr + cy * vs, vy, cy * vr - sy * vs];
    d.p = p;
    const w: V3 = [all[0] + on[0], all[1] + on[1], all[2] + on[2]],
      n = Math.hypot(...w);
    if (n > 0.004) d.d = [w[0] / n, w[1] / n, w[2] / n];
    d.v = on[0] * d.d[0] + on[1] * d.d[1] + on[2] * d.d[2];
    this.along = vr + h.body.in(all)[0] * sy + h.body.in(all)[2] * cy;
    this.sinks = -w[1];
  }
  private torqueOf() {
    return this.s.torque;
  }
  /** Speed of the teeth away from the machine, and downwards. */
  private along = 0;
  private sinks = 0;
  /** After the forces are known. */
  felt(b: Rigid) {
    const d = this.drag,
      k = 0.25,
      up = this.bear.load,
      to: V3 = [-d.d[0] * d.f, -d.d[1] * d.f + up, -d.d[2] * d.f];
    for (const i of [0, 1, 2] as const) this.f[i] += (to[i] - this.f[i]) * k;
    // A bucket stuck sideways stops the turntable.
    const side = b.in(this.f),
      r = this.joints().tip[0];
    this.turn += ((side[0] * Math.cos(this.yaw) - side[2] * Math.sin(this.yaw)) * r * 0.004) / this.inertia;
  }
  /** Teeth against the ground, once per picture of the physics. Volumes in cubic metres. */
  work(soil: Soil, dt: number, h: Host) {
    const j = this.joints(),
      tip = h.body.at(this.local(j.tip)),
      wrist = h.body.at(this.local(j.wrist)),
      [x, z] = [cells(tip[0]), cells(tip[2])],
      ground = soil.y(x, z) * METRES,
      c = h.body.out([Math.sin(this.yaw), 0, Math.cos(this.yaw)]),
      n = Math.hypot(c[0], c[2]) || 1,
      // Towards the machine: a bucket digs by pulling.
      dx = -c[0] / n,
      dz = -c[2] / n,
      wide = this.wide,
      tough = soil.tough(x, z, cells(Math.max(0.05, this.under))) * 1000,
      // Teeth that point down go in; the more a bucket lies on its floor, the more it rests on the earth like a foot.
      flat = 1 - clamp((h.body.out(this.edge())[1] * -1 - 0.12) / 0.3, 0, 1),
      dig = this.g.cap > 0;
    this.under = ground - tip[1];
    const under = Math.max(0, this.under);
    this.bear.most =
      under > 0
        ? // Points of steel go in with a fraction of what it takes to push a plate down.
          dig
          ? tough * wide * (0.07 + under * 0.34) * (1 - flat) + 210000 * wide * flat
          : tough * wide * (0.4 + under * 0.8) * (this.k + 0.2)
        : 0;
    dent(this.bear, soil, tip);
    this.drag.most = under > 0.005 ? tough * wide * Math.min(1.1, under) * 0.85 + this.load * WEIGHT * 0.4 : 0;
    if (dig) {
      const bulk = Soil.bulk(this.tone),
        // Pulled through the earth, the bucket holds what it scoops; driven straight down, it only pushes its teeth in.
        scoops = this.along < -0.04 && this.sinks < -this.along * 0.6,
        room = Math.max(0, (this.cap / bulk) * (scoops ? 1 : this.keeps) - this.load);
      if (under > 0.01 && (this.along < -0.04 || this.m.bucket.rate < -0.05)) {
        const got =
          soil.cut(
            x,
            z,
            dx,
            dz,
            cells(wide / 2),
            cells(this.g.C * this.k * 0.5),
            cells(tip[1]),
            // No more than what the edge has swept through.
            Math.min(room, wide * (under + 0.03) * Math.hypot(this.along, this.sinks) * dt * 1.35) / CUBE,
            this.gear === 'ditch' ? 0 : 0.003,
            0.35,
            Math.tan(this.lean),
          ) * CUBE;
        if (got > 0) {
          this.load += got;
          this.tone += ((soil.taken - this.tone) * got) / this.load;
        }
        if (scoops && room < 0.02 * this.cap)
          soil.shove(x, z, dx, dz, cells(wide / 2), cells(0.3), cells(tip[1]), Math.tan(this.lean));
      } else if (under > 0.01 && this.along > 0.05 && this.sinks < this.along * 0.5)
        // Pushed away, the back of the bucket levels.
        soil.shove(x, z, -dx, -dz, cells(wide / 2), cells(0.25), cells(tip[1]), Math.tan(this.lean));
      const keep =
        scoops && under > 0.05 ? 9 : (this.cap * Math.max(0, this.keeps * 1.05 - Math.abs(this.lean) * 0.35)) / bulk;
      if (this.load > keep) {
        // Wet clay sticks to the steel.
        const glue = 1 - 0.6 * soil.damp(x, z) * (Math.abs(this.tone - 0.4) < 0.2 ? 1 : 0),
          out = Math.min(this.load - keep, this.cap * 2.4 * glue * dt);
        this.load = this.load - out < 1e-5 ? 0 : this.load - out;
        pourOut(soil, h, out, this.tone, wrist, tip, wide, [dz, -dx]);
      }
    } else if (this.gear === 'hammer') this.strike(soil, dt, h, tip, under);
    else this.clutch(soil, dt, h, tip);
  }
  /** The breaker: ten blows a second once it is pressed on something. */
  private strike(soil: Soil, dt: number, h: Host, tip: V3, under: number) {
    const wall = !!h.chisel?.(tip, 0),
      on =
        (this.q.act ?? 0) > 0.5 &&
        (wall || under > 0.01 || soil.near3(cells(tip[0]), cells(tip[1]), cells(tip[2]), 0.012));
    this.beat = on ? this.beat + dt * 9 : 0;
    if (!on || Math.floor(this.beat) === Math.floor(this.beat - dt * 9)) return;
    h.knock('steel', tip, 0.5);
    if (wall) h.chisel?.(tip, 9);
    const s = soil.near3(cells(tip[0]), cells(tip[1]), cells(tip[2]), 0.02);
    if (s && h.rnd() < 0.09) soil.split(s);
    soil.loosen(cells(tip[0]), cells(tip[2]), 0.036, cells(under + 0.12));
  }
  /** Grapple and felling head. */
  private clutch(soil: Soil, dt: number, h: Host, tip: V3) {
    const shut = (this.q.act ?? 0) > 0.5;
    this.claw = clamp(this.claw + (shut ? -1 : 1) * dt * 1.6, 0, 1);
    if (shut && !this.held && this.claw < 0.5 && this.grab) {
      const saw = this.gear === 'saw';
      if (saw) this.sawing += dt;
      if (!saw || this.sawing > 1.6) {
        this.held = this.grab(tip, saw ? 0.75 : 0.65, saw) ?? grip(soil, tip, 0.65);
        if (this.held) h.knock('steel', tip, 0.4);
        this.sawing = saw && !this.held ? 1 : 0;
      }
    }
    if (!shut) this.sawing = 0;
    if (!this.held) return;
    if (this.claw > 0.6) {
      this.held.drop(h.body.speed(tip));
      this.held = null;
    } else this.held.put(tip, this.yaw + this.lean + Math.atan2(h.body.z[0], h.body.z[2]) + Math.PI / 2);
  }
}
/** Plane of the ground under a foot. */
export function plane(o: Foot, soil: Soil, p: V3, wide = 0.03) {
  const x = cells(p[0]),
    z = cells(p[2]),
    [a, b] = soil.slope(x, z, wide);
  o.g = [soil.y(x, z) * METRES, clamp(a, -2, 2), clamp(b, -2, 2), p[0], p[2]];
}
/** The same under a tool: earth gives way for good, it never springs back like a tyre. */
function dent(o: Foot, soil: Soil, p: V3) {
  plane(o, soil, p);
  o.g[0] = Math.min(o.g[0], p[1] + 0.02 + o.most / o.k);
}
/** A block picked up by a claw. */
export function grip(soil: Soil, p: V3, r: number): Held | null {
  const s = soil.near3(cells(p[0]), cells(p[1]), cells(p[2]), cells(r));
  return s ? holdStone(s) : null;
}
export function holdStone(s: Stone): Held {
  s.held = true;
  const r = s.r * METRES;
  return {
    mass: 2600 * 3.6 * r ** 3,
    r,
    put(p) {
      [s.x, s.y, s.z] = [cells(p[0]), cells(p[1]), cells(p[2])];
    },
    drop(v) {
      Object.assign(s, { held: false, vx: cells(v[0]), vy: cells(v[1]), vz: cells(v[2]) - 0.001 });
    },
  };
}
/** Earth leaves a bucket all along its lip. */
function pourOut(soil: Soil, h: Host, out: number, tone: number, a: V3, b: V3, wide: number, side: [number, number]) {
  const n = 7,
    v = h.body.speed(b);
  for (let i = 0; i < n; i++) {
    const r = (((i + h.rnd()) / n) * 2 - 1) * wide * 0.44,
      k = 0.55 + h.rnd() * 0.45;
    soil.spill(
      cells(a[0] + (b[0] - a[0]) * k + side[0] * r),
      Math.max(cells(Math.min(a[1], b[1])), soil.y(cells(b[0]), cells(b[2])) + 0.004),
      cells(a[2] + (b[2] - a[2]) * k + side[1] * r),
      cells(v[0]) + (h.rnd() - 0.5) * 0.05,
      cells(v[2]) + (h.rnd() - 0.5) * 0.05,
      out / n / CUBE,
      cells(v[1]) - 0.05,
      tone,
    );
  }
}

/** Bucket on lift arms, blade of a bulldozer, blade of a grader. */
export class Front {
  /** Angle of the arms, or height of the lip of a blade. */
  lift: number;
  /** Floor of the bucket against the level of the machine: 0 flat, positive curled back. Blades keep it at 0. */
  curl = 0.5;
  /** Blade: turned around the vertical, and one corner lower than the other. Positive: to the left, left up. */
  yaw = 0;
  cant = 0;
  shift = 0;
  load = 0;
  tone = 0;
  /** Cubic metres rolling ahead. */
  push = 0;
  under = 0;
  /** The blade keeps the height it had when the player let go of the lever: worked out from the slope of the machine. */
  level = false;
  private keep: number | null = null;
  /** Height the line of stakes asks for under the lip, in metres, and way it leans: the machine follows it by itself. */
  aim: { y: number; cant: number } | null = null;
  float = false;
  readonly m: { lift: Move; curl: Move };
  readonly drag: Drag;
  readonly bear: Foot;
  private f: V3 = [0, 0, 0];
  private q: Orders = {};
  constructor(
    readonly s: FrontSpec,
    b: Rigid,
  ) {
    this.m = { lift: move(s.rams.lift), curl: move(s.rams.curl) };
    this.lift = s.kind === 'bucket' ? s.lift[0] + 0.17 : 0.3;
    if (s.kind !== 'bucket') this.curl = 0;
    // A grader casts to the side what it cuts: its blade is never set square.
    if (s.kind === 'mid') this.yaw = 0.45;
    this.drag = { b, p: [0, 0, 0], d: [0, 0, 1], v: 0, most: 0, f: 0 };
    this.bear = foot([0, 0, 0], 1.6e6, 8e4, null);
    this.bear.grip = this.bear.side = 0.25;
  }
  get cap() {
    return this.s.cap;
  }
  /** Pin and lip, in the frame of the machine, `side` metres to the left of the middle. */
  pin(): [number, number] {
    const s = this.s;
    return s.kind === 'bucket'
      ? [s.pz + s.A * Math.cos(this.lift), s.py + s.A * Math.sin(this.lift)]
      : [s.pz + s.A, this.lift + s.up];
  }
  lip(h: Host, side = 0): V3 {
    const s = this.s,
      [z, y] = this.pin();
    let L = z,
      Y = y;
    if (s.kind === 'bucket') {
      const c = Math.cos(this.curl),
        n = Math.sin(this.curl);
      L = z + s.C * c + s.up * n;
      Y = y + s.C * n - s.up * c;
    } else {
      L = z + s.C;
      Y = y - s.up;
    }
    const a = this.yaw,
      p: V3 = [Math.cos(a) * side + this.shift, Y + side * Math.tan(this.cant), L - Math.sin(a) * side];
    if (!h.bow) return p;
    // The front half has turned around the joint.
    const c = Math.cos(h.bow),
      n = Math.sin(h.bow);
    return [p[0] * c + p[2] * n, p[1], p[2] * c - p[0] * n];
  }
  get keeps() {
    return clamp((this.curl + 0.42) / 0.85, 0, 1);
  }
  parts(h: Host): Part[] {
    const p = this.lip(h),
      m = this.s.mass + (this.load * WEIGHT) / 9.81;
    return [[m, [p[0] * 0.8, p[1] + 0.45, p[2] * 0.82]]];
  }
  order(q: Orders) {
    this.q = q;
    this.m.lift.want = q.lift ?? 0;
    this.m.curl.want = this.s.kind === 'bucket' ? q.curl || this.crowds(q) : 0;
  }
  /** What a loader driver does without thinking: driven into the earth, the bucket rolls back as it fills. */
  private crowds(q: Orders) {
    if (!this.level || !((q.go ?? 0) > 0.1) || this.under < 0.01 || this.fill < 0.7) return 0;
    // Rolled back too early, the lip would leave the ground half empty.
    return this.curl < (this.fill > 0.93 ? 0.62 : 0.08) ? 0.7 : 0;
  }
  private pass: '' | 'down' | 'push' | 'up' | 'empty' = '';
  /** One whole pass held on a single key: edge down, forward until it is full, then up. A full bucket is emptied. */
  plan(q: Orders, v: number): Orders {
    const bucket = this.s.kind === 'bucket',
      // The key was let go for a while: a new pass begins.
      fresh = !this.q.dig;
    if (fresh) this.pass = bucket && this.fill > 0.45 && this.under < 0 ? 'empty' : 'down';
    if (this.pass === 'empty') return { dig: 1, curl: this.load > 0 ? -1 : 0, lift: this.under > -1.2 ? 1 : 0 };
    if (this.pass === 'down') {
      if (this.under > 0.02 || this.lift < this.s.lift[0] + 0.02) this.pass = 'push';
      else return { dig: 1, lift: -1 };
    }
    if (this.pass === 'push') {
      if (bucket && this.fill > 0.96) this.pass = 'up';
      else {
        const deep = bucket ? 0.14 : 0.17;
        return { dig: 1, go: q.go || 0.8, lift: clamp((this.under - deep) * 9, -0.8, 0.5) };
      }
    }
    return { dig: 1, curl: this.curl < 0.7 ? 1 : 0, lift: this.under > -0.6 ? 0.8 : 0, go: 0, brake: v > 0.1 ? 1 : 0 };
  }
  /** Share of the bucket that is full, as the earth lies in it: loose. */
  get fill() {
    return (this.load * Soil.bulk(this.tone)) / this.cap;
  }
  sub(dt: number, h: Host) {
    const s = this.s,
      m = this.m,
      f = h.body.in(this.f),
      lip = this.lip(h),
      w = (s.mass + (this.load * WEIGHT) / 9.81) * -h.body.in([0, -9.81, 0])[1];
    let vy = 0,
      vz = 0;
    if (s.kind === 'bucket') {
      const [z, y] = this.pin(),
        r = lip[2] - s.pz,
        ry = lip[1] - s.py;
      m.lift.load = -(r * f[1] - ry * f[2]) + w * (r - 0.4);
      m.curl.load = -((lip[2] - z) * f[1] - (lip[1] - y) * f[2]) + w * 0.45;
      const to = this.lift + m.lift.rate * dt;
      this.lift = clamp(to, ...s.lift);
      if (this.lift !== to) m.lift.rate = 0;
      // Brought down, the bucket lies flat by itself, as on real loaders: ready to go in.
      if (this.level && m.lift.want < 0 && !m.curl.want && this.lift < s.lift[0] + 0.3)
        this.curl += clamp(-this.curl, -0.5 * dt, 0.5 * dt);
      const c = this.curl + m.curl.rate * dt;
      this.curl = clamp(c, -0.85, 0.8);
      if (this.curl !== c) m.curl.rate = 0;
      const a = swing(m.lift.rate, r, ry),
        b = swing(m.curl.rate, lip[2] - z, lip[1] - y);
      vz = a[0] + b[0];
      vy = a[1] + b[1];
    } else {
      m.lift.load = w - f[1];
      if (this.float && !m.lift.want) this.lift = Math.max(this.lift - dt * 0.4, s.lift[0]);
      const to = this.lift + m.lift.rate * dt;
      this.lift = clamp(to, ...s.lift);
      if (this.lift !== to) m.lift.rate = 0;
      vy = m.lift.rate;
      this.cant = clamp(this.cant + (this.q.tilt ?? 0) * dt * 0.12, -0.2, 0.2);
      this.yaw = clamp(
        this.yaw - (this.q.angle ?? 0) * dt * (s.kind === 'mid' ? 0.45 : 0.3),
        s.kind === 'mid' ? -1.1 : -0.44,
        s.kind === 'mid' ? 1.1 : 0.44,
      );
      if (s.kind === 'mid') this.shift = clamp(this.shift - (this.q.shift ?? 0) * dt * 0.35, -0.9, 0.9);
      // Slope assist: a grade is held although the tracks pitch over the bumps.
      if (this.level && !m.lift.want && this.under > -0.4) {
        const now = h.body.at(lip)[1],
          grade = Math.asin(clamp(h.body.z[1], -1, 1));
        this.keep ??= now;
        if (this.aim) {
          this.keep = this.aim.y;
          this.cant += clamp(this.aim.cant - this.cant, -0.2 * dt, 0.2 * dt);
        }
        this.lift = clamp(this.lift + clamp(this.keep - now, -0.3 * dt, 0.3 * dt), ...s.lift);
        // Before the tracks spin, the blade lets go of a little earth.
        if (this.drag.f > this.drag.b.m * 9.81 * 0.44) this.keep += 0.12 * dt;
        this.keep += Math.sin(grade) * h.body.in(h.body.speed(h.body.p))[2] * dt * 0.25;
      } else this.keep = null;
    }
    const d = this.drag,
      p = h.body.at(lip),
      on = h.body.out([0, vy, vz]),
      all = h.body.speed(p),
      v: V3 = [all[0] + on[0], all[1] + on[1], all[2] + on[2]],
      n = Math.hypot(...v);
    this.bear.l = lip;
    this.bear.u = [0, vy, vz];
    d.p = p;
    if (n > 0.004) d.d = [v[0] / n, v[1] / n, v[2] / n];
    d.v = on[0] * d.d[0] + on[1] * d.d[1] + on[2] * d.d[2];
    this.along = h.body.in(all)[2] + vz;
    this.rises = vy;
  }
  private along = 0;
  private rises = 0;
  felt() {
    const d = this.drag,
      to: V3 = [-d.d[0] * d.f, -d.d[1] * d.f + this.bear.load, -d.d[2] * d.f];
    for (const i of [0, 1, 2] as const) this.f[i] += (to[i] - this.f[i]) * 0.25;
  }
  work(soil: Soil, dt: number, h: Host) {
    const s = this.s,
      blade = s.kind !== 'bucket',
      half = s.wide / 2,
      lip = h.body.at(this.lip(h)),
      a = h.bow + (blade ? this.yaw : 0),
      f = h.body.out([Math.sin(a), 0, Math.cos(a)]),
      n = Math.hypot(f[0], f[2]) || 1,
      dx = f[0] / n,
      dz = f[2] / n,
      [x, z] = [cells(lip[0]), cells(lip[2])],
      left = h.body.at(this.lip(h, half)),
      // Slope of the edge from the middle to the left, in the world.
      cant = clamp((left[1] - lip[1]) / half, -0.6, 0.6),
      y = cells(lip[1]);
    let under = 0,
      tough = 0;
    for (const r of [-0.8, 0, 0.8]) {
      const X = x + dx * 0.012 + dz * r * cells(half),
        Z = z + dz * 0.012 - dx * r * cells(half),
        // A blade cuts what is in place, the heap before it only weighs.
        u = Math.max(0, (blade ? soil.firm(X, Z) : soil.y(X, Z)) - y - cant * r * cells(half)) * METRES;
      under += u / 3;
      if (u) tough += (soil.tough(X, Z, cells(u)) * u) / 3;
    }
    this.under =
      under || lip[1] < soil.y(x, z) * METRES
        ? under
        : lip[1] - soil.y(x, z) * METRES > 0
          ? -(lip[1] - soil.y(x, z) * METRES)
          : 0;
    const face = under ? tough / under : 0;
    // The edge sinks in while the machine moves; standing still, it only lifts the nose of the machine.
    const moving = clamp(Math.abs(this.along) * 4, 0, 1);
    this.bear.most =
      under > 0.004
        ? (blade || Math.abs(this.curl) > 0.12
            ? (face * 1000 * s.wide * 0.3 + 9000) * (1 - moving * 0.72)
            : // Pressed down while it moves, the edge bites; let go, it floats on the ground.
              (this.m.lift.want < 0 ? 46000 : 190000) * s.wide * (1 - moving * 0.8)) *
          (1 + under)
        : 0;
    dent(this.bear, soil, lip);
    // Earth above the lip has to be torn off, then lifted or rolled ahead.
    this.drag.most =
      under > 0.004
        ? face * 1000 * s.wide * Math.min(under, blade ? 0.5 : 0.35) +
          0.5 * WEIGHT * Math.min(under, s.tall) ** 2 * 2.2 * s.wide * (blade ? 0 : 1)
        : 0;
    this.drag.most += this.push * WEIGHT * 0.62;
    if (blade) {
      // Level with a track, the edge planes it: nobody has to dig the street to do so.
      if (this.along > 0.01 && this.under > -0.05) soil.grade(x, z, dx, dz, cells(half));
      if (this.along > 0.01 && under > 0) {
        soil.shove(x, z, dx, dz, cells(half), cells(0.45), y, cant, cells(s.tall));
        this.push = soil.ahead(x, z, dx, dz, cells(half), y, cant) * CUBE * 0.85;
      } else if (this.along < -0.05 && under > 0) {
        soil.shove(x, z, -dx, -dz, cells(half), cells(0.3), y, -cant);
        this.push *= 0.9;
      } else this.push = this.along > 0.01 ? soil.ahead(x, z, dx, dz, cells(half), y, cant) * CUBE * 0.85 : 0;
      return;
    }
    const bulk = Soil.bulk(this.tone),
      room = Math.max(0, this.cap / bulk - this.load);
    if (
      under > 0.004 &&
      this.curl > -0.6 &&
      (this.along > 0.01 || this.m.curl.rate > 0.02 || this.m.lift.rate > 0.02)
    ) {
      const got =
        soil.cut(
          x,
          z,
          dx,
          dz,
          cells(half),
          cells(s.C * 0.85),
          y,
          Math.min(room, s.wide * (under + 0.04) * (Math.abs(this.along) + Math.abs(this.rises)) * dt * 1.5) / CUBE,
          0.002,
          Math.max(-0.05, Math.tan(this.curl)),
          cant,
        ) * CUBE;
      if (got > 0) {
        this.load += got;
        this.tone += ((soil.taken - this.tone) * got) / this.load;
      }
      if (room < 0.03 * this.cap && this.along > 0.02)
        soil.shove(x, z, dx, dz, cells(half), cells(0.3), y, cant, cells(s.tall));
      this.push =
        room < 0.03 * this.cap && this.along > 0.02 ? soil.ahead(x, z, dx, dz, cells(half), y, cant) * CUBE * 0.6 : 0;
    } else {
      this.push = 0;
      if (under > 0.004 && this.along < -0.05) soil.shove(x, z, -dx, -dz, cells(half), cells(0.3), y, -cant);
    }
    const tip = Math.asin(clamp(f[1], -1, 1)),
      // Pushed through the earth, what stands before the mouth holds what is inside.
      held = under > 0.004 && this.along > 0.02 && this.curl > -0.15,
      keep = (this.cap * (held ? 1 : clamp((this.curl + tip + 0.62) / 0.85, 0, 1)) * 1.02) / bulk;
    if (this.load > keep) {
      const out = Math.min(this.load - keep, this.cap * 1.9 * dt);
      this.load = this.load - out < 1e-5 ? 0 : this.load - out;
      pourOut(soil, h, out, this.tone, lip, [lip[0] + dx * 0.2, lip[1], lip[2] + dz * 0.2], s.wide, [dz, -dx]);
    }
  }
}

/** Tipping bed of a lorry or of a trailer. */
export class Bed {
  /** Radians. */
  tip = 0;
  load = 0;
  tone = 0;
  readonly m = move({ oil: 26, fast: 0.075 });
  readonly bin: Bin;
  constructor(readonly s: { z: number; w: number; l: number; y: number; cap: number }) {
    this.bin = {
      x: 0,
      z: 0,
      a: 0,
      w: cells(s.w),
      l: cells(s.l),
      top: 0,
      cap: s.cap / CUBE,
      hold: { load: 0, tone: 0 },
      rocks: [],
      open: false,
    };
  }
  parts(): Part[] {
    const m = (this.load * WEIGHT) / 9.81,
      back = Math.sin(this.tip) * this.s.l * 0.4;
    return m ? [[m, [0, this.s.y + 0.55 + Math.sin(this.tip) * this.s.l, this.s.z - back]]] : [];
  }
  order(up: number) {
    this.m.want = up;
  }
  sub(dt: number) {
    this.m.load = (this.load * WEIGHT + 14000) * this.s.l * Math.cos(this.tip) * (1 - this.tip * 0.5);
    const to = this.tip + this.m.rate * dt;
    this.tip = clamp(to, 0, 0.88);
    if (to !== this.tip) this.m.rate = 0;
  }
  /** `a`: heading of what carries it. */
  work(soil: Soil, dt: number, h: Host, a: number) {
    const b = this.bin,
      mid = h.body.at([0, this.s.y, this.s.z]);
    b.a = a;
    b.x = cells(mid[0]);
    b.z = cells(mid[2]);
    b.top = cells(mid[1] + 1.05);
    b.open = this.tip > 0.5;
    this.load = b.hold.load * CUBE;
    this.tone = b.hold.tone;
    // Earth slides on steel once the bed is steeper than about thirty degrees; wet clay asks for more.
    const steep = this.tip - Math.asin(clamp(h.body.z[1], -1, 1)),
      need = 0.5 + (Math.abs(this.tone - 0.4) < 0.2 ? 0.12 : 0);
    if (steep < need || !b.hold.load) return;
    const out = Math.min(b.hold.load * CUBE, (this.s.cap * 0.35 * (steep - need + 0.08) + 0.6) * dt * 1.6),
      tail = h.body.at([0, this.s.y + 0.1, this.s.z - this.s.l - 0.15]),
      v = h.body.speed(tail),
      s = Math.sin(a),
      c = Math.cos(a),
      n = 9;
    b.hold.load = b.hold.load * CUBE - out < 1e-5 ? 0 : b.hold.load - out / CUBE;
    this.load = b.hold.load * CUBE;
    for (let i = 0; i < n; i++) {
      const r = (((i + h.rnd()) / n) * 2 - 1) * this.s.w * 0.92;
      soil.spill(
        cells(tail[0] + c * r),
        cells(tail[1]) + h.rnd() * 0.01,
        cells(tail[2] - s * r),
        cells(v[0] - s * 0.9) + (h.rnd() - 0.5) * 0.04,
        cells(v[2] - c * 0.9) + (h.rnd() - 0.5) * 0.04,
        out / n / CUBE,
        -0.04,
        this.tone,
      );
    }
  }
}

/** Telescopic crane: turntable, boom, winch, and a load that swings at the end of its cable. */
export class Boom {
  swing = 0;
  turn = 0;
  luff = 0.35;
  long: number;
  /** Cable between the head of the boom and the hook. */
  rope = 4;
  /** Stabilisers out, 0 to 1. */
  legs = 0;
  held: Held | null = null;
  grab: Grab | null = null;
  readonly m: { luff: Move; tele: Move; hoist: Move };
  private q: Orders = {};
  constructor(
    readonly s: CraneSpec,
    readonly hook: Rigid,
  ) {
    this.long = s.long[0];
    this.m = {
      luff: move({ oil: 60, fast: 0.06 }),
      tele: move({ oil: 9, fast: 0.42 }),
      hoist: move({ oil: 3.2, fast: 1.1 }),
    };
  }
  head(): V3 {
    const r = this.s.pz + this.long * Math.cos(this.luff),
      y = this.s.py + this.long * Math.sin(this.luff);
    return [Math.sin(this.swing) * r, y, this.s.ring + Math.cos(this.swing) * r];
  }
  get reach() {
    return this.s.pz + this.long * Math.cos(this.luff);
  }
  /** What the table of the maker allows here, in kilos: strength of the boom far in, balance of the machine far out. */
  get allows() {
    const r = Math.max(2.5, this.reach);
    return (
      clamp((this.legs > 0.95 ? 62000 : 21000) / Math.max(0.6, r - (this.legs > 0.95 ? 2.6 : 1.1)), 200, 30000) * 0.95
    );
  }
  parts(): Part[] {
    const s = this.s,
      mid = this.long * 0.42,
      r = s.pz + mid * Math.cos(this.luff),
      a = Math.sin(this.swing),
      c = Math.cos(this.swing);
    return [
      [s.house, [a * s.hz, s.py * 0.9, s.ring + c * s.hz]],
      [s.boom, [a * r, s.py + mid * Math.sin(this.luff), s.ring + c * r]],
    ];
  }
  order(q: Orders) {
    this.q = q;
    this.m.luff.want = q.luff ?? 0;
    this.m.tele.want = q.tele ?? 0;
    this.m.hoist.want = q.hoist ?? 0;
  }
  sub(dt: number, h: Host, live: number) {
    const s = this.s,
      I = 1.2e5 + s.boom * (this.long * 0.4) ** 2 + (this.held?.mass ?? 0) * this.reach ** 2,
      top = 95000 / I,
      acc = clamp((-(this.q.swing ?? 0) * 0.24 * live - this.turn) * 3, -top, top);
    this.turn += acc * dt;
    this.swing += this.turn * dt;
    const y = h.body.y,
      back = -I * acc * dt;
    h.body.twist([y[0] * back, y[1] * back, y[2] * back]);
    const w = ((this.held?.mass ?? 0) + 250) * 9.81,
      go = (v: number, m: Move, lo: number, hi: number) => {
        const to = v + m.rate * dt,
          n = clamp(to, lo, hi);
        if (n !== to) m.rate = 0;
        return n;
      };
    this.m.luff.load = w * this.reach + s.boom * 9.81 * this.long * 0.42 * Math.cos(this.luff);
    this.m.tele.load = (s.boom * 4 + w) * Math.sin(this.luff);
    this.m.hoist.load = w;
    this.luff = go(this.luff, this.m.luff, ...s.luff);
    this.long = go(this.long, this.m.tele, ...s.long);
    this.rope = clamp(this.rope - this.m.hoist.rate * dt, 1.2, 40);
    this.legs = clamp(this.legs + (this.q.legs ?? 0) * dt * 0.35, 0, 1);
  }
}
