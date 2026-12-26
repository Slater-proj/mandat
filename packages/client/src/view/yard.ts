/**
 * The building site under the hands of the player: who sits in which machine, what each lever does, what is heard and
 * seen when steel meets earth. The physics is in `drive/`, the models in `rigs.ts`; the pilot opens and closes the site.
 */
import { idx, isGreen, MAP } from '@mandat/shared';
import * as T from 'three';
import type { Bulk } from '../drive/bulk.ts';
import { cap, help, layout, orders, type Seat, type Tap } from '../drive/controls.ts';
import { lever, type Pads } from '../drive/input.ts';
import type { Motor } from '../drive/motor.ts';
import type { Plant } from '../drive/plants.ts';
import { clamp, METRES } from '../drive/scale.ts';
import { SITE, type Soil } from '../drive/soil.ts';
import { GEARS, type Gear, HITCHES, type Hitch, type Machine, SPECS } from '../drive/specs.ts';
import { type Grab, type Held, holdStone } from '../drive/tools.ts';
import { KILO, Vehicle } from '../drive/vehicle.ts';
import { notify, S, toast } from '../state.ts';
import type { Dust } from './dust.ts';
import { Rig } from './rigs.ts';
import type { Site } from './site.ts';
import type { View } from './view.ts';

export type Thumb = 'lx' | 'ly' | 'rx' | 'ry';
/** What the screen tells about the machine. */
export interface Cab {
  seat: Seat;
  rpm: number;
  /** Speed at which the engine is happy. */
  rated: number;
  fuel: number;
  heat: number;
  gear: string;
  on: boolean;
  park: boolean;
  lights: boolean;
  spin: boolean;
  tool: string;
  /** Something the driver must know now. */
  warn: string;
  /** Next thing worth trying, for a beginner. */
  hint: string;
}
/** What to do first in each seat, in the order a beginner discovers it. */
const STEPS: Record<string, string[]> = {
  shovel: [
    'Tendez le balancier et ouvrez le godet',
    'Baissez la flèche jusqu’à planter les dents',
    'Ramenez le balancier : le godet se remplit',
    'Fermez le godet puis levez la flèche',
    'Pivotez et ouvrez le godet pour vider',
  ],
  dozer: ['Baissez un peu la lame', 'Avancez : la terre roule devant vous', 'Relevez la lame pour étaler le tas'],
  wheeler: [
    'Baissez le godet à plat',
    'Avancez dans le tas',
    'Cabrez le godet, levez, puis reculez',
    'Videz où vous voulez',
  ],
  loader: [
    'Baissez le godet à plat',
    'Avancez dans le tas',
    'Cabrez le godet et levez',
    'X : le bras arrière creuse les tranchées',
  ],
  truck: ['Faites charger la benne par la pelleteuse', 'Roulez jusqu’au remblai', 'Levez la benne : la terre glisse'],
  tractor: ['Baissez l’outil', 'Avancez au pas', 'N : changez d’outil'],
  roller: ['Lancez la vibration', 'Passez et repassez sur la terre remuée'],
  grader: [
    'Baissez la lame au ras du sol',
    'Avancez lentement : elle rabote',
    'Orientez la lame pour rejeter la terre de côté',
  ],
  crane: ['X : passez à la flèche', 'Sortez les stabilisateurs', 'Amenez le crochet sur un rocher et accrochez'],
};
const GEAR_LIST = Object.keys(GEARS) as Gear[],
  HITCH_LIST = Object.keys(HITCHES) as Hitch[];

export class Yard {
  readonly fleet: { d: Vehicle; rig: Rig }[] = [];
  site: Site | null = null;
  /** Physical keys held down. */
  readonly codes = new Set<string>();
  /** Two sticks under the thumbs, and buttons held on the screen, by order. */
  readonly thumb: Record<Thumb, number> = { lx: 0, ly: 0, rx: 0, ry: 0 };
  readonly held = new Map<string, number>();
  private now: Record<string, number> = {};
  private act = false;
  private step = 0;
  private stage = 0;
  private stuck = 0;
  /** Cubic metres loaded when the current step of the lesson began. */
  me: { d: Vehicle; rig: Rig };
  constructor(
    private v: View,
    readonly soil: Soil,
    readonly x0: number,
    readonly z0: number,
    private dust: Dust,
    private pads: Pads,
    private motor: Motor,
    kind: Machine,
    at: [number, number, number],
  ) {
    this.me = this.bring(kind, at);
  }
  /** Parks a machine on the site. `at`: place and heading. */
  bring(kind: Machine, at: [number, number, number]) {
    const d = new Vehicle(kind, ...at),
      rig = new Rig(d),
      f = { d, rig };
    if (d.bed) this.soil.bins.push(d.bed.bin);
    if (d.arm) d.arm.grab = this.grab;
    if (d.boom) d.boom.grab = this.grab;
    this.v.scene.add(rig.group);
    this.fleet.push(f);
    return f;
  }
  climb(k: Machine) {
    const f = this.fleet.find((q) => q.d.kind === k);
    if (!f || f === this.me) return false;
    this.me.d.park = true;
    this.me.d.orders = {};
    this.me = f;
    this.now = {};
    this.act = false;
    this.stage = 0;
    this.step = 0;
    return true;
  }
  get seat(): Seat {
    const d = this.me.d;
    return {
      kind: d.kind,
      arming: d.arming,
      sae: S.opts.sae,
      gear: d.arm && !d.arm.s.back ? d.arm.gear : undefined,
      hitch: d.hitch,
      over: d.over,
    };
  }
  /** Lines of the help panel, for the hands the player uses now. */
  help(): [string, string][] {
    return help(this.seat, !!this.pads.state);
  }
  /** A key was pressed. True when it means something here. */
  key(code: string): boolean {
    this.codes.add(code);
    const s = layout(this.seat),
      t = s.taps.find((q) => q.key === code);
    if (t) this.tap(t.id);
    return !!t || s.levers.some((l) => l.keys.includes(code)) || /^(Space|Shift)/.test(code);
  }
  tap(id: Tap['id']) {
    const d = this.me.d;
    if (id === 'act') this.act = !this.act;
    else if (id === 'arm') {
      if (Math.abs(d.v) > 0.05) return toast('Arrêtez-vous d’abord', true);
      d.arming = !d.arming;
      this.now = {};
      if (d.kind !== 'shovel') d.park = d.arming;
    } else if (id === 'spin') {
      if (d.kind === 'tractor' && d.raised > 0.5 && !d.spin && d.hitch !== 'none')
        toast('Baissez l’outil : il ne travaille qu’au sol');
      d.spin = !d.spin;
    } else if (id === 'park') d.park = !d.park;
    else if (id === 'lights') d.lights = !d.lights;
    else if (id === 'horn') this.motor.horn(S.opts.volume);
    else if (id === 'engine') d.engine.on ? d.engine.stop() : d.engine.start();
    else if (id === 'right') d.recover(this.soil);
    else if (id === 'gearup') d.box?.shift(1);
    else if (id === 'geardown') d.box?.shift(-1);
    else if (id === 'tool') this.next();
    notify();
  }
  /** Next tool of an excavator or of a tractor. */
  private next() {
    const d = this.me.d;
    if (d.arm && d.kind === 'shovel') {
      if (d.arm.load > 0.05 || d.arm.held) return toast('Videz d’abord l’outil', true);
      if (d.arm.under > -0.2) return toast('Levez l’outil avant d’en changer', true);
      d.arm.gear = GEAR_LIST[(GEAR_LIST.indexOf(d.arm.gear) + 1) % GEAR_LIST.length];
      this.act = false;
      toast(`${GEARS[d.arm.gear].name} : ${GEARS[d.arm.gear].use}`);
    } else if (d.kind === 'tractor') {
      if (Math.abs(d.v) > 0.05) return toast('Arrêtez-vous d’abord', true);
      const h = HITCH_LIST[(HITCH_LIST.indexOf(d.hitch) + 1) % HITCH_LIST.length];
      d.couple(h, this.soil);
      toast(HITCHES[h].use ? `${HITCHES[h].name} : ${HITCHES[h].use}` : HITCHES[h].name);
    }
  }
  /** What a claw or a hook can take: a block, a trunk on the ground, or a standing tree once sawn. */
  private grab: Grab = (p, r, saw) => {
    const [x, y, z] = [p[0] / METRES, p[1] / METRES, p[2] / METRES],
      s = this.soil.near3(x, y, z, r / METRES);
    if (s && !saw) return holdStone(s);
    const l = this.site?.plants,
      t = l?.within(x, y, z, (r + 0.6) / METRES);
    if (!l || !t || (t.rooted && !saw)) return null;
    if (t.rooted) l.snap(t, 0.35);
    return trunk(t);
  };
  /** Reads the hands, a sixtieth of a second at a time. */
  private read(dt: number) {
    const d = this.me.d,
      fine = this.codes.has('ShiftLeft') || this.codes.has('ShiftRight'),
      // The arrows of a keyboard are all or nothing: levers follow them with the speed of a hand.
      q = orders(
        this.seat,
        (c) => this.codes.has(c),
        this.pads.state ? this.pads : null,
        (k) => this.thumb[k],
        (k) => this.held.get(k) ?? 0,
      );
    for (const k of new Set([...Object.keys(this.now), ...Object.keys(q)])) {
      const to = q[k] ?? 0;
      this.now[k] = Math.abs(to) < 1 && to ? to : lever(this.now[k] ?? 0, to, dt, fine);
      if (!to && Math.abs(this.now[k]) < 0.02) this.now[k] = 0;
    }
    // On a hammer, the button is held; a claw closes at one press and opens at the next.
    const hammer = d.arm?.gear === 'hammer' && d.kind === 'shovel',
      act = hammer ? this.codes.has('KeyC') || !!this.pads.held('A') || (this.held.get('act') ?? 0) > 0 : this.act;
    if (
      (this.now.go || this.now.left || this.now.right || (this.now.turn && SPECS[d.kind].tracks)) &&
      d.park &&
      !d.arming
    ) {
      d.park = false;
      notify();
    }
    if ((this.now.left || this.now.right) && d.park) d.park = false;
    return { ...this.now, act: act ? 1 : 0 };
  }
  /** Buttons of the gamepad that are pressed once. */
  buttons() {
    const s = this.seat;
    for (const t of layout(s).taps) if (t.pad && this.pads.hit(t.pad)) this.tap(t.id);
  }
  run(dt: number) {
    const m = this.me.d,
      s = this.soil,
      built = (x: number, z: number) => {
        const [X, Z] = [this.x0 + x, this.z0 + z],
          i = idx(clamp(Math.floor(X), 0, MAP - 1), clamp(Math.floor(Z), 0, MAP - 1));
        // Awnings and porches reach out of their plot: the plans of the models know.
        return (
          !!(S.at[i] && !isGreen(S.buildings.get(S.at[i])?.type ?? '')) || S.wall[i] > 0 || this.v.walls.solid(X, Z)
        );
      },
      wall = (x: number, z: number) => built(x, z) || s.depth(x, z) > 0.2,
      /** Another machine stands there: how high it reaches, in cells above its own feet. 0: nobody. */
      other = (x: number, z: number, room: number) => {
        for (const { d } of this.fleet) {
          if (d === m) continue;
          const X = x - d.x,
            Z = z - d.z,
            [w, h, l] = d.spec.size,
            along = (X * Math.sin(d.a) + Z * Math.cos(d.a)) * METRES;
          if (Math.abs(X * Math.cos(d.a) - Z * Math.sin(d.a)) * METRES > w / 2 + room || Math.abs(along) > l / 2 + room)
            continue;
          // Over the bed of a lorry, a bucket may come down to its floor.
          const b = d.spec.bed;
          return d.y + (b && Math.abs(along - b.z) < b.l ? b.y + 0.1 : h) / METRES;
        }
        return -9;
      },
      // Machines do not drive through each other.
      busy = (x: number, z: number) => wall(x, z) || other(x, z, 0.15) > -9;
    m.solid = (x, z, y) => (built(x, z) && y < s.y(x, z) + 1.5) || y < other(x, z, 0);
    m.assist = S.opts.assist !== false;
    m.step(s, this.read(dt), dt, busy);
    for (const f of this.fleet) if (f.d !== m) f.d.step(s, {}, dt, wall);
    s.step(dt, /storm/.test(S.weather.kind) ? 0.006 : /rain/.test(S.weather.kind) ? 0.003 : 0);
    this.woods(dt, m);
    this.heard(m);
    this.smoke(m);
    this.teach(m);
  }
  /** Plants feel the machine, and the machine feels them. */
  private woods(dt: number, m: Vehicle) {
    const h = m.hullOf(),
      f = m.front,
      l = this.site!.plants,
      gave = l.step(dt, {
        x: m.x,
        z: m.z,
        a: m.a,
        v: m.v,
        half: h.half / METRES,
        nose: h.nose / METRES,
        tail: h.tail / METRES,
        // A raised blade pushes higher up the trunk: more leverage.
        high: f ? Math.max(0.5, m.body.at(f.lip(m))[1] - m.body.origin[1] + 0.55) : 0.9,
        mass: m.body.m,
      }),
      w = m.v < 0 ? -1 : 1,
      b = m.body;
    m.push.most = l.force;
    if (l.force) {
      m.push.p = b.at([0, 0.8, w > 0 ? h.nose : -h.tail]);
      m.push.d = [b.z[0] * w, 0, b.z[2] * w];
    }
    if (gave) this.v.jolt(0.02);
    for (const c of l.cracks) {
      this.thump(420, 0.5 + c.size, 0.25, c);
      this.thump(1500, 0.25 + c.size, 0.09, c);
    }
    l.cracks.length = 0;
  }
  private heard(m: Vehicle) {
    for (const n of m.noises) {
      const k = clamp(n.size, 0.1, 1);
      this.thump(
        n.k === 'steel' ? 1700 : n.k === 'stone' ? 900 - k * 400 : 300,
        0.4 * k,
        n.k === 'steel' ? 0.09 : 0.2,
        n,
      );
      if (k > 0.45) this.v.jolt(0.008 * k);
    }
    m.noises.length = 0;
  }
  /** A sound from a place on the site, fainter with the distance. */
  thump(f: number, loud: number, length: number, at: { x: number; z: number }) {
    const c = this.v.pilot.cam.position,
      d = Math.hypot(this.x0 + at.x - c.x, this.z0 + at.z - c.z);
    if (S.opts.sound) this.motor.thump(f, (loud * S.opts.volume) / (1 + d * d * 0.5), length);
  }
  /** Exhaust, dust behind the wheels of a dry site, and where earth falls. */
  private smoke(m: Vehicle) {
    const s = this.soil,
      puff = (
        p: { x: number; y: number; z: number },
        up: number,
        life: number,
        to: number,
        alpha: number,
        c: [number, number, number],
      ) =>
        this.dust.puff({
          x: this.x0 + p.x,
          y: p.y,
          z: this.z0 + p.z,
          vx: Math.random() * 0.1 - 0.05,
          vy: up,
          vz: Math.random() * 0.1 - 0.05,
          life,
          from: to * 0.18,
          to,
          alpha,
          c,
        }),
      e = m.engine;
    if (e.on && Math.random() < 0.05 + m.effort * 0.2) {
      const [, h, l] = m.spec.size,
        p = m.body.at([
          m.kind === 'tractor' ? -0.52 : 0.4,
          h * 0.95,
          m.kind === 'dozer' || m.kind === 'loader' || m.kind === 'tractor' ? 0.8 : -l * 0.3,
        ]);
      // Black while the turbo runs after the work.
      const black = clamp(m.effort - e.boost, 0, 1);
      puff(
        { x: p[0] / METRES, y: p[1] / METRES, z: p[2] / METRES },
        0.22,
        1.2,
        0.17,
        0.05 + m.effort * 0.12 + black * 0.4,
        [0.24, 0.23, 0.22],
      );
    }
    const fast = Math.abs(m.v) * METRES;
    if (Math.random() < Math.min(0.5, fast * 0.05 + m.slip * 0.12)) {
      const o = m.soles[(Math.random() * m.soles.length) | 0],
        p = m.body.at(o.o.l),
        [x, z] = [p[0] / METRES, p[2] / METRES],
        dry = 1 - s.damp(x, z) * 2.2;
      if (dry > 0.1 && o.o.load > 0)
        puff({ x, y: s.y(x, z) + 0.012, z }, 0.035, 1.6, 0.16 + fast * 0.03, 0.22 * dry, [0.56, 0.45, 0.33]);
    }
    if (s.clods.length && Math.random() < 0.25) {
      const c = s.clods[(Math.random() * s.clods.length) | 0],
        dry = 1 - s.damp(c.x, c.z) * 1.6;
      if (dry > 0) puff({ x: c.x, y: s.y(c.x, c.z) + 0.03, z: c.z }, 0.05, 1.1, 0.3, 0.3 * dry, [0.55, 0.42, 0.3]);
    }
  }
  /** Where a beginner stands in the lesson: each step is passed by doing it. */
  private teach(m: Vehicle) {
    if (++this.stage % 20) return;
    const q = this.now,
      did = (...k: string[]) => k.some((n) => Math.abs(q[n] ?? 0) > 0.3),
      l = STEPS[m.kind],
      a = m.arm,
      f = m.front,
      pass: Record<string, () => boolean> = {
        shovel0: () => did('stick', 'bucket'),
        shovel1: () => !!a && a.under > 0.08,
        shovel2: () => !!a && a.load > a.cap * 0.45,
        shovel3: () => !!a && a.under < -0.8 && a.load > a.cap * 0.3,
        shovel4: () => !!a && a.load < 0.05,
        dozer0: () => !!f && f.under > 0.01,
        dozer1: () => !!f && f.push > 1.2,
        dozer2: () => did('lift'),
        wheeler0: () => !!f && f.under > -0.12,
        wheeler1: () => !!f && f.load > 0.6,
        wheeler2: () => !!f && f.under < -0.8,
        wheeler3: () => !!f && f.load < 0.05,
        loader0: () => !!f && f.under > -0.12,
        loader1: () => !!f && f.load > 0.25,
        loader2: () => !!f && f.under < -0.7,
        loader3: () => m.arming,
        truck0: () => m.load > 0.3,
        truck1: () => did('go') && Math.abs(m.v) > 0.2,
        truck2: () => (m.bed?.tip ?? 0) > 0.6,
        tractor0: () => m.raised < 0.3 || m.hitch === 'none',
        tractor1: () => Math.abs(m.v) > 0.1,
        tractor2: () => m.hitch !== 'plough',
        roller0: () => m.spin,
        roller1: () => m.spin && Math.abs(m.v) > 0.15,
        grader0: () => !!f && f.under > -0.03,
        grader1: () => !!f && f.push > 0.1 && Math.abs(m.v) > 0.05,
        grader2: () => did('angle'),
        crane0: () => m.arming,
        crane1: () => m.legs > 0.95,
        crane2: () => !!m.boom?.held,
      };
    if (this.step < l.length && pass[m.kind + this.step]?.()) this.step++;
  }
  /** Skips the lesson. */
  learnt() {
    this.step = 9;
    notify();
  }
  /** For the gauges on the screen. */
  cab(): Cab {
    const d = this.me.d,
      e = d.engine,
      g = d.box,
      B = d.boom;
    this.stuck = d.slip > 0.5 && Math.abs(d.v) < 0.02 ? this.stuck + 1 : 0;
    const warn = d.over
      ? `L’engin a basculé. ${cap('KeyU')} pour le redresser.`
      : e.stalled > 0 || !e.on
        ? e.fuel <= 0
          ? 'Panne sèche'
          : `Moteur arrêté. ${cap('KeyI')} pour le relancer.`
        : B?.held && B.held.mass > B.allows
          ? 'Surcharge : rentrez la flèche'
          : B && d.arming && d.legs < 0.95 && B.held
            ? 'Stabilisateurs rentrés : la grue peut basculer'
            : Math.max(Math.abs(d.pitch), Math.abs(d.roll)) > 0.42
              ? 'Pente dangereuse'
              : d.pump.squeal
                ? 'Pression maximale : l’huile n’en peut plus'
                : this.stuck > 3
                  ? 'Ça patine : allégez la charge ou reculez'
                  : '';
    return {
      seat: this.seat,
      rpm: e.rpm,
      rated: e.spec.rated,
      fuel: e.fuel / e.spec.tank,
      heat: e.heat,
      gear: g
        ? g.way
          ? `${g.way > 0 ? 'AV' : 'AR'}${g.gear + 1}${g.auto ? '' : ' man.'}`
          : 'N'
        : d.v * 36 < -0.3
          ? 'AR'
          : 'AV',
      on: e.on,
      park: d.park,
      lights: d.lights,
      spin: d.spin,
      tool: d.kind === 'shovel' ? d.arm!.g.name : d.kind === 'tractor' ? HITCHES[d.hitch].name : '',
      warn,
      hint: S.opts.lesson === false ? '' : (STEPS[d.kind][this.step] ?? ''),
    };
  }
  /** Draws the machines. `inside`: the camera sits in the cab. */
  draw(inside: boolean) {
    const rain = /rain|storm|drizzle|snow/.test(S.weather.kind);
    for (const f of this.fleet) {
      f.rig.rain = rain && f === this.me;
      f.rig.update(this.x0, this.z0, f === this.me && inside, f !== this.me);
    }
  }
  /** Where the eye goes, on the map. `orbit`: how far the player turned their head. */
  eye(
    inside: boolean,
    orbit: { a: number; h: number },
    seat: T.Vector3,
    look: T.Vector3,
  ): { near: number; fov: number; up: T.Vector3 } {
    const d = this.me.d,
      a = d.arm,
      B = d.boom,
      work = d.arming && (!!a || !!B),
      yaw = d.a + (work ? (a ? a.yaw : B!.swing) : d.bow * 0.6) + orbit.a,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      x = this.x0 + d.x,
      z = this.z0 + d.z,
      up = new T.Vector3(...d.body.y);
    if (inside) {
      const q = this.me.rig.driver(),
        // On a turning cab the seat turns too: the head only adds its own way.
        way =
          (d.kind === 'loader' && work
            ? d.a + Math.PI + (a?.swing ?? 0) * 0.5
            : work
              ? yaw - orbit.a
              : d.a + d.bow * 0.35) + orbit.a,
        down = (work && a ? -0.45 : B && work ? 0.12 : d.kind === 'truck' ? -0.16 : -0.3) - orbit.h * 0.9;
      seat.copy(q.eye);
      // The head leans with the cab, in the plane the player looks along.
      const f = new T.Vector3(Math.sin(way), down, Math.cos(way));
      look.copy(seat).add(f);
      return { near: 0.006, fov: 74, up };
    }
    const l = d.spec.size[2] / METRES,
      far =
        (B ? 1.5 : a && work && !a.s.back ? 1.15 : 0.62 + l * 0.9) +
        (d.trailer ? 0.6 : 0) +
        Math.min(0.4, Math.abs(d.v) * 0.16),
      high = (B && work ? 0.95 : 0.42 + l * 0.32) + orbit.h * 1.1,
      // From the side of the cab, so that the machine does not hide its own bucket.
      round = a && work && !a.s.back ? yaw - 0.75 : yaw,
      ahead = B && work ? 0.6 : a && work ? 0.42 : 0.3;
    seat.set(x - Math.sin(round) * far, d.y + high, z - Math.cos(round) * far);
    look.set(x + s * ahead, d.y + (B && work ? 0.5 : 0.13), z + c * ahead);
    return { near: 0.03, fov: 54, up: new T.Vector3(0, 1, 0) };
  }
  /** Room every machine takes on the map, for cars and people: middle, heading, half width, half length. */
  *bulks(): Generator<Bulk> {
    for (const { d } of this.fleet) {
      yield { x: this.x0 + d.x, z: this.z0 + d.z, a: d.a, w: d.hullOf().half / METRES, l: d.spec.size[2] / 2 / METRES };
      const t = d.trailer?.body;
      if (t)
        yield {
          x: this.x0 + t.p[0] / METRES,
          z: this.z0 + t.p[2] / METRES,
          a: Math.atan2(t.z[0], t.z[2]),
          w: 0.13,
          l: 0.29,
        };
    }
  }
  dispose() {
    for (const f of this.fleet) f.rig.dispose();
  }
}
/** A trunk held by the middle: its weight is that of the wood. */
function trunk(t: Plant): Held {
  t.held = true;
  t.plate = 0;
  const L = t.tall;
  return {
    mass: t.mass,
    r: t.thick / 2 + 0.05,
    put(p, a) {
      t.lean = 1.5;
      t.a = a;
      t.shake = Math.max(t.shake, 0.08);
      t.x = p[0] / METRES - Math.sin(a) * L * 0.38;
      t.z = p[2] / METRES - Math.cos(a) * L * 0.38;
      t.y = p[1] / METRES - 0.02;
    },
    drop() {
      t.held = false;
      t.stump = 0;
      t.vy = 0;
      t.v = 0.05;
    },
  };
}

export { KILO, SITE };
