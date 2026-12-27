/**
 * What makes a machine move: a diesel with its governor, a torque converter or a clutch with its gears, and an oil pump
 * that feeds the rams. Pure figures: newton-metres, revolutions per minute, litres.
 */
import { clamp } from './scale.ts';

const RAD = Math.PI / 30;
export interface EngineSpec {
  /** Kilowatts at the rated speed. */
  power: number;
  idle: number;
  rated: number;
  /** Litres in the tank. */
  tank: number;
}
export class Engine {
  rpm = 0;
  on = false;
  /** Seconds the starter still turns. */
  crank = 0;
  fuel: number;
  /** Water, in degrees. */
  heat = 20;
  /** Pressure of the turbo, 0 to 1: it follows the work with a delay. */
  boost = 0;
  /** 0 to 1: work asked from the engine, for the sound, the smoke and the gauges. */
  work = 0;
  /** Speed asked from the governor. */
  aim = 0;
  /** Seconds since it stalled, for the message. */
  stalled = 0;
  readonly inertia: number;
  constructor(readonly spec: EngineSpec) {
    this.fuel = spec.tank * 0.85;
    this.inertia = 0.6 + spec.power * 0.012;
  }
  /** Strongest torque, reached a good third below the rated speed. */
  get best() {
    return (this.spec.power * 1000) / (this.spec.rated * RAD) / 0.82;
  }
  /** Share of the best torque at a given speed: weak at idle, a broad hump, then the governor cuts. */
  torque(rpm = this.rpm) {
    const { idle, rated } = this.spec,
      x = (rpm - idle) / (rated - idle),
      hump =
        x < 0.45
          ? 0.62 + 0.38 * Math.sin((clamp(x, -0.6, 0.45) / 0.45) * 1.5708)
          : 1 - 0.18 * ((x - 0.45) / 0.55) ** 1.6;
    return this.best * Math.max(0, hump) * (0.62 + 0.38 * this.boost);
  }
  start() {
    if (!this.on && !this.crank) this.crank = 0.9;
  }
  stop() {
    this.on = false;
    this.crank = 0;
  }
  /**
   * `hand`: speed asked, 0 idle to 1 rated. `load`: torque taken from the shaft. `tied`: the wheels hold the shaft, they
   * say how fast it turns. Returns the torque left over.
   */
  step(hand: number, load: number, dt: number, tied = false) {
    const { idle, rated } = this.spec;
    if (this.crank > 0) {
      this.crank = Math.max(0, this.crank - dt);
      this.rpm += (260 - this.rpm) * Math.min(1, dt * 8);
      if (!this.crank && this.fuel > 0) {
        this.on = true;
        this.rpm = idle * 0.9;
        this.stalled = 0;
      }
    }
    this.aim = idle + (rated - idle) * clamp(hand, 0, 1);
    const aim = this.aim,
      // The governor opens the pump wider the further the engine falls behind.
      rack = this.on ? clamp((aim * 1.03 - this.rpm) / (rated * 0.05), 0, 1) : 0,
      make = rack * this.torque(),
      rub = this.rpm > 1 ? this.best * (0.05 + 0.06 * (this.rpm / rated)) : 0;
    this.boost += (rack * clamp((this.rpm - idle * 0.8) / (rated * 0.5), 0, 1) - this.boost) * Math.min(1, dt * 1.6);
    this.work += (clamp(make / this.best, 0, 1) - this.work) * Math.min(1, dt * 9);
    const net = make - rub - load;
    if (!tied) this.rpm = clamp(this.rpm + ((net / this.inertia) * dt) / RAD, 0, rated * 1.15);
    if (this.on && this.rpm < idle * 0.55) {
      this.on = false;
      this.stalled = 4;
    }
    this.stalled = Math.max(0, this.stalled - dt);
    // Two hundred grams per kilowatt-hour; the clock of the site runs sixty times faster than ours.
    const kW = (make * this.rpm * RAD) / 1000;
    if (this.on) this.fuel = Math.max(0, this.fuel - ((kW * 0.24 + 2) / 3600) * dt * 60);
    if (this.on && this.fuel <= 0) this.on = false;
    const to = this.on ? 78 + 26 * this.work ** 2 : 20;
    this.heat += (to - this.heat) * dt * (this.on ? 0.02 : 0.004);
    return net;
  }
  /** 1 while it keeps up, 0 once it falls a quarter below what is asked: pumps and oil motors give way before it stalls. */
  get ease() {
    return clamp((this.rpm / (this.aim || 1) - 0.76) / 0.16, 0, 1);
  }
  get turn() {
    return this.rpm * RAD;
  }
}

/** Gears between the engine and the wheels. `converter`: oil in between, it slips and multiplies the torque. */
export interface BoxSpec {
  converter: boolean;
  /** Metres per second at the rated speed of the engine, gear by gear. */
  up: number[];
  back: number[];
}
export class Gearbox {
  /** Gear engaged, from 0; -1, 0, 1: reverse, neutral, forward. */
  gear = 0;
  way: -1 | 0 | 1 = 0;
  auto = true;
  private hold = 0;
  /** Seconds since the last change of gear. */
  private since = 0;
  constructor(
    readonly spec: BoxSpec,
    private e: Engine,
  ) {}
  get gears() {
    return this.way < 0 ? this.spec.back : this.spec.up;
  }
  /** Radians of the engine per metre of road. */
  get ratio() {
    const l = this.gears;
    return (this.e.spec.rated * RAD) / l[Math.min(this.gear, l.length - 1)];
  }
  shift(by: number) {
    this.auto = false;
    this.gear = clamp(this.gear + by, 0, this.spec.up.length - 1);
    this.hold = 0.35;
  }
  set(way: -1 | 0 | 1) {
    if (way === this.way) return;
    this.way = way;
    this.hold = 0.4;
    if (this.auto) this.gear = 0;
  }
  /** Torque taken from the engine while the oil or the clutch slips. */
  load = 0;
  /** Engine and wheels turn as one: their inertias add up. */
  tied = false;
  private soft = 0;
  /** `u`: speed of the wheels along the road. Returns the force that slipping parts pass on to the ground. */
  step(u: number, throttle: number, dt: number): number {
    this.load = 0;
    this.hold = Math.max(0, this.hold - dt);
    if (!this.way || this.hold > 0.12) {
      this.tied = false;
      // Between two gears, a trained foot hardly lets go.
      this.soft = this.way ? 0.6 : 0;
      return 0;
    }
    const e = this.e,
      v = u * this.way,
      last = this.gears.length - 1;
    this.gear = Math.min(this.gear, last);
    this.since += dt;
    if (this.auto && !this.hold && this.since > 1.1) {
      const at = (v * this.ratio) / (e.spec.rated * RAD),
        climb = throttle > 0.2 && e.work > 0.9;
      if (at > (climb ? 0.92 : 0.8) && this.gear < last) {
        this.gear++;
        this.hold = 0.3;
        this.since = 0;
      } else if (this.gear > 0) {
        // Down when the engine would still turn below three quarters in the lower gear.
        const lower = (v * e.spec.rated * RAD) / this.gears[this.gear - 1] / (e.spec.rated * RAD);
        if (lower < (climb ? 0.82 : 0.62)) {
          this.gear--;
          this.hold = 0.3;
          this.since = 0;
        }
      }
    }
    const we = e.turn,
      wt = v * this.ratio,
      idle = e.spec.idle * RAD;
    this.soft = Math.min(1, this.soft + dt / 0.7);
    if (this.tied) {
      if (wt > idle * (this.spec.converter ? 1.05 : 0.7) && we > 1) return 0;
      this.tied = false;
    }
    if (this.spec.converter) {
      // The pump of the converter throws oil at the turbine: the more it slips, the more it multiplies.
      const s = we > 1 ? clamp(wt / we, 0, 1.3) : 0,
        K = (e.best * 0.95) / (e.spec.rated * 0.86 * RAD) ** 2;
      if (s > 0.93 && wt > idle * 1.25) {
        this.tied = true;
        return 0;
      }
      this.load = K * we * we * (1 - Math.min(1, s) ** 5 * 0.75);
      return this.load * Math.max(0.9, 2.4 - 1.5 * s) * this.ratio * 0.88 * this.way;
    }
    // A clutch that bites by itself above idle; too much load, and the engine stalls.
    const gap = we - wt,
      bite = clamp((e.rpm - e.spec.idle * 0.6) / (e.spec.idle * 0.5), 0, 1) * this.soft;
    if (Math.abs(gap) < e.spec.rated * RAD * 0.05 && wt > idle * 0.75) {
      this.tied = true;
      return 0;
    }
    this.load = Math.sign(gap) * e.best * 1.25 * bite;
    return this.load * this.ratio * 0.92 * this.way;
  }
  /** Mass the turning engine adds to the wheels, and speed the wheels give it. */
  get flywheel() {
    return this.tied ? this.e.inertia * this.ratio ** 2 : 0;
  }
  follow(u: number) {
    if (this.tied) this.e.rpm = Math.max(0, (u * this.way * this.ratio) / RAD);
  }
}

/** A ram, or an oil motor, seen from the joint it moves. */
export interface Ram {
  /** Oil it swallows per radian (or per metre): the larger, the stronger and the slower. In litres. */
  oil: number;
  /** Fastest, in radians or metres per second. */
  fast: number;
}
export interface Move extends Ram {
  /** Order of the lever, from -1 to 1, and torque (or force) that resists the movement, positive against an increase. */
  want: number;
  load: number;
  /** Speed obtained, and pressure in bars. */
  rate: number;
  bar: number;
  /** 1 free to move, 0 stalled against the relief valve. */
  give: number;
}
export const move = (r: Ram): Move => ({ ...r, want: 0, load: 0, rate: 0, bar: 0, give: 1 });
/**
 * One pump for every ram. `most`: litres per second at the rated speed; `relief`: bars at which the valve opens. The
 * flow is shared when too much is asked at once, and the pump gives way before it stalls the engine.
 */
export class Pump {
  /** Torque taken from the engine. */
  load = 0;
  bar = 0;
  flow = 0;
  /** True while a relief valve whistles. */
  squeal = 0;
  constructor(
    readonly most: number,
    readonly relief: number,
    private e: Engine,
  ) {}
  step(l: Move[], dt: number) {
    const e = this.e,
      live = clamp(e.rpm / e.spec.rated, 0, 1.05),
      can = this.most * live;
    let ask = 0;
    for (const m of l) ask += Math.abs(m.want) * m.fast * m.oil;
    let share = ask > can ? can / (ask || 1) : 1,
      kW = 0;
    for (const m of l) {
      // Pressure = torque over oil per radian: N·m / (l/rad) = kPa.
      const against = m.load * Math.sign(m.want || m.rate || 1);
      m.bar = Math.max(0, against / m.oil / 100);
      kW += Math.min(m.bar, this.relief) * 0.1 * Math.abs(m.want) * m.fast * m.oil * share;
    }
    // Hydraulics take what the engine can give, not more: it lugs, it does not stall.
    const top = e.spec.power * 0.9 * live * e.ease;
    if (kW > top) share *= top / kW;
    this.flow = 0;
    this.squeal = 0;
    let used = 0;
    for (const m of l) {
      const slack = this.relief - m.bar;
      m.give = clamp(m.give + (slack > this.relief * 0.05 ? 7 : slack > 0 ? 0 : -16) * dt, 0, 1);
      if (m.bar > this.relief * 0.98 && Math.abs(m.want) > 0.3) this.squeal = 1;
      const to = m.want * m.fast * share * m.give;
      // Oil and steel have weight: tons of arm gather speed over half a second, and stop a little sooner than they start.
      m.rate += (to - m.rate) * (1 - Math.exp(-dt / (Math.abs(to) > Math.abs(m.rate) ? 0.2 : 0.13)));
      if (Math.abs(m.rate) < 1e-5) m.rate = 0;
      const q = Math.abs(m.rate) * m.oil;
      this.flow += q;
      used += Math.min(m.bar, this.relief) * 0.1 * q;
    }
    this.bar +=
      (Math.min(this.relief, Math.max(18, ...l.map((m) => (m.want ? m.bar : 0)))) - this.bar) * Math.min(1, dt * 12);
    // Bars times litres per second make a tenth of a kilowatt.
    this.load =
      e.turn > 5 ? ((used + (this.squeal ? e.spec.power * 0.25 : 0) + e.spec.power * 0.02) * 1000) / 0.88 / e.turn : 0;
  }
}
