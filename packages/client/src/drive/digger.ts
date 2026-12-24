/**
 * The machines of a building site, without their picture: backhoe loader (front bucket, rear arm), bulldozer, tracked
 * excavator, tipper lorry and roller.
 * Every figure is in cells and seconds. The machine sits on the ground it digs: ruts, slopes and mud slow it down.
 */
import { type Bin, SITE, type Soil, type Stone } from './soil.ts';

export type Machine = 'loader' | 'dozer' | 'shovel' | 'truck' | 'roller';
export const MACHINES: Machine[] = ['loader', 'dozer', 'shovel', 'truck', 'roller'];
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
  shovel: { base: 0.5, track: 0.42, power: 1.9, top: 0.5, wide: 0.2, long: 0, cap: 0, nose: 0.34 },
  truck: { base: 0.66, track: 0.34, power: 2.3, top: 1.5, wide: 0.15, long: 0, cap: 0.3, nose: 0.52 },
  roller: { base: 0.5, track: 0.34, power: 1.5, top: 0.75, wide: 0.19, long: 0, cap: 0, nose: 0.36 },
} as const;
/** Digging arms. `back`: which way they point at rest; `pivot`: where they stand, behind the middle of the machine. */
export const ARMS = {
  loader: {
    min: 0.42,
    max: 1.25,
    deep: -0.95,
    high: 0.6,
    wide: 0.12,
    cap: 0.036,
    pivot: 0.36,
    back: Math.PI,
    sweep: 1.45,
  },
  shovel: { min: 0.5, max: 1.6, deep: -1.3, high: 0.8, wide: 0.15, cap: 0.075, pivot: 0, back: 0, sweep: Infinity },
} as const;
const tracked = (k: Machine) => k === 'dozer' || k === 'shovel';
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
  /** What kind of earth is on board, see `Soil.tone`. */
  tone = 0;
  armTone = 0;
  swing = 0;
  reach = 0.7;
  drop = 0.25;
  armTilt = 0;
  /** Earth rolling ahead of the blade or of a full bucket: on the ground, not on board. */
  push = 0;
  /** Hydraulics have weight behind them: speed of each movement, which follows the lever with a delay. */
  private rate = { lift: 0, swing: 0, reach: 0, drop: 0 };
  private guard = 0;
  /** What the slope assist and the guard add to the lever. */
  private level = 0;
  /** Speed at which the body rises, pitches and rolls on its suspension. */
  private sway = { y: 0, pitch: 0, roll: 0 };
  /** Total moved since arrival. */
  moved = 0;
  /** 0 to 1: how hard the engine works, how much the wheels spin. For sound and smoke. */
  effort = 0;
  slip = 0;
  roller = 0;
  /** Steering angle of the wheels, for drawing. */
  steer = 0;
  /** Levers, as last held. */
  ask: Hands = { go: 0, turn: 0, lift: 0, tip: false };
  readonly bin: Bin | null = null;
  constructor(
    readonly kind: Machine,
    x: number,
    z: number,
    a: number,
  ) {
    this.x = x;
    this.z = z;
    this.a = a;
    if (kind === 'shovel') this.tool = 'arm';
    if (kind === 'truck')
      this.bin = { x, z, a, w: 0.16, l: 0.27, top: 0.4, cap: SPECS.truck.cap, hold: this, rocks: [], open: false };
  }
  get arm() {
    return this.kind === 'loader' || this.kind === 'shovel' ? ARMS[this.kind] : null;
  }
  get spec() {
    return SPECS[this.kind];
  }
  /** Where the earth is being moved. */
  working() {
    const [x, , z] = this.tool === 'arm' && this.arm ? this.tip() : this.lip();
    return { x, z };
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
    const m = this.arm ?? ARMS.loader,
      b = this.a + m.back + this.swing;
    return [
      this.x - Math.sin(this.a) * m.pivot + Math.sin(b) * this.reach,
      this.y + this.drop,
      this.z - Math.cos(this.a) * m.pivot + Math.cos(b) * this.reach,
    ];
  }
  step(soil: Soil, q: Hands, dt: number, blocked: (x: number, z: number) => boolean) {
    this.ask = q;
    const arm = this.tool === 'arm',
      drive = arm ? { go: 0, turn: 0 } : q;
    this.travel(soil, drive.go, drive.turn, dt, blocked);
    if (arm) this.backhoe(soil, q, dt);
    else if (this.bin) this.unload(soil, q, dt);
    else if (this.kind === 'loader' || this.kind === 'dozer') this.shovel(soil, q, dt);
    else if (this.kind === 'roller' && Math.abs(this.v) > 0.02)
      for (const f of [0.22, -0.2])
        soil.pack(
          this.x + Math.sin(this.a) * f,
          this.z + Math.cos(this.a) * f,
          Math.sin(this.a),
          Math.cos(this.a),
          0.17,
        );
    if (this.bin)
      Object.assign(this.bin, {
        x: this.x - Math.sin(this.a) * 0.13,
        z: this.z - Math.cos(this.a) * 0.13,
        a: this.a,
        top: this.y + 0.36,
        open: this.tilt > 0.55,
      });
  }
  private travel(soil: Soil, go: number, turn: number, dt: number, blocked: (x: number, z: number) => boolean) {
    const s = this.spec,
      [sx, sz] = soil.slope(this.x, this.z, 0.16),
      dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      up = sx * dx + sz * dz,
      mud = soil.damp(this.x, this.z),
      deep = soil.depth(this.x, this.z),
      grip = (tracked(this.kind) ? 1.25 : 1) * (1 - 0.55 * mud) * (deep > 0.12 ? 0.6 : 1),
      full = 1 - 0.25 * (s.cap ? this.load / s.cap : 0),
      want = go * s.power * full,
      // The heap in front weighs on the blade: past its measure, the tracks spin.
      heap = this.v > 0 && s.cap ? Math.min(1.6, this.push / s.cap) * s.power * 0.62 : 0,
      push = clamp(want, -grip * 2.2, grip * 2.2) - (up * 2.4) / (1 + Math.abs(up)) - heap,
      was = this.v;
    this.slip = Math.max(0, Math.abs(want) - grip * 2.2) + (Math.abs(go) > 0.1 && Math.abs(this.v) < 0.08 ? 0.5 : 0);
    if (heap > 0.4 && go > 0) this.slip = Math.max(this.slip, heap * 0.35);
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
      (tracked(this.kind)
        ? 1.05
        : this.kind === 'truck'
          ? Math.min(0.95, Math.abs(this.v) * 1.9)
          : 0.35 + Math.min(1, Math.abs(this.v) * 2.4)) *
      (this.v < -0.05 ? -1 : 1);
    this.steer += (turn * 0.5 - this.steer) * Math.min(1, dt * 6);
    const X = clamp(this.x + dx * this.v * dt, 0.7, SITE - 0.7),
      Z = clamp(this.z + dz * this.v * dt, 0.7, SITE - 0.7);
    if (blocked(X + dx * Math.sign(this.v) * s.base * 0.7, Z + dz * Math.sign(this.v) * s.base * 0.7)) this.v = 0;
    else {
      this.x = X;
      this.z = Z;
    }
    this.roller += this.v * dt;
    // The machine lies on its four corners; its marks run the whole length of the tracks.
    const crawls = tracked(this.kind),
      rolling = Math.abs(this.v) > 0.03,
      c = (f: number, r: number) => {
        const px = this.x + dx * f * s.base * 0.5 + dz * r * s.track * 0.5,
          pz = this.z + dz * f * s.base * 0.5 - dx * r * s.track * 0.5;
        if (rolling) soil.press(px, pz, dx, dz, 0.0035 + mud * 0.01, crawls ? 0.044 : 0.034, crawls ? 1 : 2);
        return soil.y(px, pz);
      },
      fl = c(1, -1),
      fr = c(1, 1),
      bl = c(-1, -1),
      br = c(-1, 1),
      // Braking dips the nose, pulling away lifts it.
      jerk = clamp((this.v - was) / dt, -2, 2) * 0.016,
      side = this.tool === 'arm' && this.arm ? Math.sin(this.swing) * (0.012 + this.armLoad * 0.35) : 0;
    if (!this.y) this.y = (fl + fr + bl + br) / 4;
    this.spring('y', (fl + fr + bl + br) / 4, dt);
    this.spring('pitch', Math.atan2((bl + br - fl - fr) / 2, s.base) - jerk, dt);
    this.spring('roll', Math.atan2((fr + br - fl - bl) / 2, s.track) - side, dt);
    this.bump(soil, dt);
  }
  /** Stones in the bucket and in the claw of the arm. */
  private cargo: { s: Stone; arm: boolean; x: number }[] = [];
  /** The machine against stones: it pushes them, big ones slow it down, a bucket picks up the small ones. */
  private bump(soil: Soil, dt: number) {
    const s = this.spec,
      dx = Math.sin(this.a),
      dz = Math.cos(this.a),
      half = s.track * 0.5 + 0.05,
      tool = this.lift < 0.16 && (this.kind === 'loader' || this.kind === 'dozer'),
      nose = tool ? s.nose : s.base * 0.5 + 0.08,
      tail = s.base * 0.5 + 0.08;
    for (const o of soil.stones) {
      if (o.held) continue;
      const ex = o.x - this.x,
        ez = o.z - this.z;
      if (Math.abs(ex) + Math.abs(ez) > 1.5) continue;
      const f = ex * dx + ez * dz,
        r = ex * dz - ez * dx,
        // The blade is wider than the machine.
        side = (tool && f > s.nose - 0.12 ? Math.max(half, s.wide) : half) + o.r;
      if (o.y - o.r > this.y + 0.3 || f > nose + o.r || f < -tail - o.r || Math.abs(r) > side) continue;
      if (
        this.kind === 'loader' &&
        tool &&
        this.v > 0.02 &&
        !this.ask.tip &&
        o.r < 0.06 &&
        f > s.nose - 0.08 &&
        Math.abs(r) < s.wide - o.r * 0.6 &&
        this.cargo.length < 4
      ) {
        this.cargo.push({ s: o, arm: false, x: r });
        o.held = true;
        continue;
      }
      // Out by the shortest way.
      const front = nose + o.r - f,
        back = f + tail + o.r,
        flank = side - Math.abs(r),
        weight = Math.min(0.5, (o.r / 0.13) ** 3 * 0.09),
        go = Math.min(front, back) < flank ? (front < back ? 1 : -1) : 0;
      if (go) {
        const by = Math.min(go > 0 ? front : back, 0.05);
        o.x += dx * go * by;
        o.z += dz * go * by;
        if (this.v * go > 0) {
          o.vx = dx * this.v * 1.05 + dz * r * 0.6;
          o.vz = dz * this.v * 1.05 - dx * r * 0.6;
          this.v *= 1 - weight;
          this.effort = Math.min(1, this.effort + weight);
        }
      } else {
        const by = Math.sign(r) * Math.min(flank, 0.03);
        o.x += dz * by;
        o.z -= dx * by;
        o.vx += (dz * by) / dt / 6;
        o.vz -= (dx * by) / dt / 6;
      }
      // Pushed, a stone climbs out of the hole it lay in.
      o.y = Math.max(o.y, soil.y(o.x, o.z) + o.r * 0.55);
    }
    this.haul(soil);
  }
  /** Carried stones follow the bucket, and leave it with the earth. */
  private haul(soil: Soil) {
    const [x, y, z] = this.lip(),
      [X, Y, Z] = this.arm ? this.tip() : [0, 0, 0],
      dx = Math.sin(this.a),
      dz = Math.cos(this.a);
    if (this.tool === 'arm' && this.arm && !this.ask.tip && this.ask.go <= 0)
      for (const o of soil.stones)
        if (
          !o.held &&
          o.r < 0.062 &&
          Math.hypot(o.x - X, o.z - Z) < this.arm.wide + 0.03 &&
          Math.abs(o.y - Y) < 0.08 &&
          this.cargo.length < 3
        ) {
          o.held = true;
          this.cargo.push({ s: o, arm: true, x: 0 });
        }
    this.cargo = this.cargo.filter((c) => {
      const s = c.s,
        up = (c.arm ? this.armLoad / this.arm!.cap : this.load / Math.max(0.01, this.spec.cap)) * 0.05 + s.r * 0.7;
      if (c.arm) [s.x, s.y, s.z] = [X, Y + up, Z];
      else [s.x, s.y, s.z] = [x - dx * 0.075 + dz * c.x, y + up, z - dz * 0.075 - dx * c.x];
      if ((c.arm ? this.armTilt : this.tilt) < 0.45) return true;
      const k = c.arm ? 0 : 0.35 + this.v;
      Object.assign(s, { held: false, vx: dx * k, vz: dz * k, vy: -0.05, w: [4, 1, 2] });
      if (!c.arm) {
        s.x += dx * 0.12;
        s.z += dz * 0.12;
      }
      return false;
    });
  }
  /** Mass on springs: tyres bounce a little, tracks hardly do. */
  private spring(k: 'y' | 'pitch' | 'roll', to: number, dt: number) {
    const w = tracked(this.kind) ? 15 : 12,
      soft = tracked(this.kind) ? 0.9 : 0.6;
    this.sway[k] += ((to - this[k]) * w * w - 2 * soft * w * this.sway[k]) * dt;
    this[k] += this.sway[k] * dt;
  }
  /** What a lever really gives, once the oil has moved. */
  private oil(k: keyof Digger['rate'], want: number, dt: number, slow = 0.09) {
    this.rate[k] += (want - this.rate[k]) * (1 - Math.exp(-dt / slow));
    return this.rate[k];
  }
  private shovel(soil: Soil, q: Hands, dt: number) {
    const s = this.spec;
    const blade = this.kind === 'dozer';
    // Slope assist, as on modern machines: the blade keeps its grade while the tracks climb or dive.
    const level = blade ? clamp(Math.sin(this.pitch) * s.nose * 0.8, -0.12, 0.16) : 0;
    this.lift =
      level +
      clamp(
        this.lift - this.level + this.oil('lift', q.lift, dt) * dt * 0.42,
        blade ? -0.09 : -0.14,
        blade ? 0.3 : 0.62,
      );
    // The hydraulics only let the lip bite so deep: a machine that digs its own grave is no fun to drive. What they add
    // goes away with the obstacle, and the lever finds its place again.
    const [bx, by, bz] = this.lip();
    // Stiff clay and frozen ground let it in a finger at a time.
    this.guard = Math.max(
      this.guard * Math.exp(-dt * 4),
      soil.firm(bx, bz) - BITE / Math.max(1, soil.tough(bx, bz)) - by,
      0,
    );
    this.lift += this.guard;
    this.level = level + this.guard;
    this.tilt += ((q.tip ? 1 : 0) - this.tilt) * (1 - Math.exp(-dt * 6));
    const [x, y, z] = this.lip(),
      dx = Math.sin(this.a),
      dz = Math.cos(this.a);
    if (this.v > 0.01 && !q.tip) {
      // The bucket fills first. A blade carries nothing, and neither does a full bucket: earth rolls ahead of them.
      let got = blade ? 0 : soil.cut(x, z, dx, dz, s.wide, s.long + this.v * dt, y, s.cap - this.load);
      this.load += got;
      if (got) this.tone += ((soil.taken - this.tone) * got) / this.load;
      if (blade || this.load > s.cap * 0.995) got += soil.shove(x, z, dx, dz, s.wide, s.long, y);
      this.moved += got * (blade ? 0.1 : 1);
      // Cutting deep stalls the engine.
      this.v *= 1 - Math.min(0.06, got * (blade ? 1.2 : 14));
      this.effort = Math.min(1, this.effort + got * (blade ? 8 : 120));
    }
    const near = y - soil.y(x + dx * 0.03, z + dz * 0.03) < 0.02;
    this.push = near && (blade || this.load > s.cap * 0.995) ? soil.ahead(x, z, dx, dz, s.wide, y) : 0;
    this.empty(
      soil,
      'load',
      this.tilt > 0.45 && !blade ? 0.09 : 0,
      dt,
      x + dx * 0.05,
      Math.max(y, soil.y(x, z) + 0.02),
      z + dz * 0.05,
      s.wide,
      dz,
      -dx,
    );
  }
  /** The bed goes up, and the load slides out behind. */
  private unload(soil: Soil, q: Hands, dt: number) {
    this.tilt += ((q.tip ? 1 : 0) - this.tilt) * (1 - Math.exp(-dt * 2.2));
    const dx = Math.sin(this.a),
      dz = Math.cos(this.a);
    this.empty(
      soil,
      'load',
      this.tilt > 0.55 ? 0.13 : 0,
      dt,
      this.x - dx * 0.5,
      this.y + 0.17,
      this.z - dz * 0.5,
      0.15,
      dz,
      -dx,
    );
  }
  private backhoe(soil: Soil, q: Hands, dt: number) {
    const ARM = this.arm!;
    const turn = this.oil('swing', q.turn, dt, 0.16 + this.armLoad * 2),
      out = this.oil('reach', q.go, dt),
      up = this.oil('drop', q.lift, dt);
    this.swing = clamp(this.swing - turn * dt * 1.15, -ARM.sweep, ARM.sweep);
    this.armTilt += ((q.tip ? 1 : 0) - this.armTilt) * (1 - Math.exp(-dt * 6));
    const [ox, , oz] = this.tip(),
      ground = soil.y(ox, oz) - this.y,
      buried = this.drop < ground,
      // Earth pushes back: more the deeper the teeth go in, much more where nobody has dug yet, less once it is mud.
      bite = Math.max(0, ground - this.drop),
      force = bite * soil.tough(ox, oz) * 11,
      pace = 0.85 / (1 + force);
    this.reach = clamp(this.reach + out * dt * pace, ARM.min, ARM.max);
    this.drop = clamp(
      this.drop + up * dt * (up < 0 ? 0.6 / (1 + force * 1.6) : 0.6 / (1 + this.armLoad * 3)),
      ARM.deep,
      ARM.high,
    );
    // Never deeper than a bite below the ground.
    this.drop = Math.max(this.drop, ground - 0.16);
    const [x, y, z] = this.tip(),
      b = this.a + ARM.back + this.swing,
      dx = -Math.sin(b),
      dz = -Math.cos(b);
    this.effort +=
      ((buried
        ? Math.min(1, 0.45 + force * 0.4)
        : Math.min(0.5, Math.abs(q.go) + Math.abs(q.lift) + Math.abs(q.turn))) -
        this.effort) *
      dt *
      5;
    if (!q.tip && (q.go < 0 || q.lift < 0)) {
      const got = soil.cut(x, z, dx, dz, ARM.wide, 0.09, y, ARM.cap - this.armLoad, 0.008);
      this.armLoad += got;
      if (got) this.armTone += ((soil.taken - this.armTone) * got) / this.armLoad;
      // Full, it goes on scraping: the earth heaps up in front of it.
      if (this.armLoad > ARM.cap * 0.995 && out < 0) soil.shove(x, z, dx, dz, ARM.wide, 0.09, y);
      // The machine leans towards what it pulls on.
      if (buried) this.sway.pitch += Math.cos(b - this.a) * Math.min(0.6, force) * 0.35 * dt;
      this.moved += got;
    }
    // A heaped bucket loses crumbs on the way.
    const shaken = Math.abs(turn) + Math.abs(up) * 0.6 + Math.abs(out) * 0.6;
    if (!buried && this.armTilt < 0.2 && this.armLoad > ARM.cap * 0.8 && Math.random() < shaken * 0.25) {
      const bit = Math.min(this.armLoad, 0.00004);
      this.armLoad -= bit;
      const side = (Math.random() * 2 - 1) * ARM.wide;
      soil.spill(x + dz * side, y + 0.03, z - dx * side, 0, 0, bit, -0.1, this.armTone);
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
      n = 7;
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
        -0.1,
        k === 'load' ? this.tone : this.armTone,
      );
    }
    if (this[k] === 0) return;
  }
}
