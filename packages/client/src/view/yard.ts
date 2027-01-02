/**
 * The building site under the hands of the player: who sits in which machine, what each lever does, what is heard and
 * seen when steel meets earth. The physics is in `drive/`, the models in `rigs.ts`; the pilot opens and closes the site.
 */
import { type BuildingDTO, CONDEMNED, idx, isGreen, MAP } from '@mandat/shared';
import * as T from 'three';
import { Bike, dirt } from '../drive/bike.ts';
import type { Bulk } from '../drive/bulk.ts';
import { cap, help, layout, orders, type Seat, type Tap } from '../drive/controls.ts';
import { lever, type Pads } from '../drive/input.ts';
import type { Motor } from '../drive/motor.ts';
import type { Plant } from '../drive/plants.ts';
import { FILL, HOPPER, RACK, RoadKit } from '../drive/roadkit.ts';
import {
  inspect,
  levels,
  Marks,
  PATTERNS,
  type Pole,
  type Progress,
  SCREED,
  type Stake,
  Survey,
} from '../drive/roadwork.ts';
import { clamp, METRES } from '../drive/scale.ts';
import { FINE, NODES, SITE, type Soil } from '../drive/soil.ts';
import { GEARS, type Gear, HITCHES, type Hitch, type Machine, SPECS } from '../drive/specs.ts';
import { CUBE, type Grab, type Held, holdStone } from '../drive/tools.ts';
import { KILO, Vehicle } from '../drive/vehicle.ts';
import { isGod, notify, S, toast } from '../state.ts';
import { Cycle } from './cycle.ts';
import type { Dust } from './dust.ts';
import { Works } from './pavers.ts';
import { swap } from './real.ts';
import { Rig } from './rigs.ts';
import type { Site } from './site.ts';
import { Topple } from './topple.ts';
import type { View } from './view.ts';
import { Wreck } from './wreck.ts';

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
  /** Centimetres between the ground before the blade and the string; null: no string here. */
  line: number | null;
  /** Tarmac or poles left on board, 0 to 1; -1: carries none. */
  stock: number;
  /** Something the driver must know now. */
  warn: string;
  /** Next thing worth trying, for a beginner. */
  hint: string;
}
/** What to do first in each seat, in the order a beginner discovers it. */
const STEPS: Record<string, string[]> = {
  shovel: [
    'Maintenez C : l’engin creuse, ferme le godet et lève',
    'Pivotez, puis maintenez C pour vider',
    'Aux leviers : baissez la flèche jusqu’à planter les dents',
    'Ramenez le balancier : le godet se remplit et se ferme',
    'Levez la flèche, pivotez, ouvrez le godet',
  ],
  dozer: [
    'Maintenez C pour pousser, ou baissez un peu la lame',
    'Avancez : la terre roule devant vous',
    'Relevez la lame pour étaler le tas',
  ],
  wheeler: [
    'Maintenez C pour charger, ou baissez le godet à plat',
    'Avancez : le godet se remplit et se cabre tout seul',
    'Levez, puis reculez',
    'Videz où vous voulez',
  ],
  loader: [
    'Maintenez C pour charger, ou baissez le godet à plat',
    'Avancez : le godet se remplit et se cabre tout seul',
    'Levez le godet',
    'X : le bras arrière. Puis maintenez C pour creuser',
  ],
  truck: ['Faites charger la benne par la pelleteuse', 'Roulez jusqu’au remblai', 'Levez la benne : la terre glisse'],
  tractor: ['Baissez l’outil', 'Avancez au pas', 'N : changez d’outil'],
  roller: ['Lancez la vibration', 'Passez et repassez sur la terre remuée'],
  grader: [
    'Baissez la lame au ras du sol',
    'Avancez lentement : elle rabote',
    'Orientez la lame pour rejeter la terre de côté',
  ],
  paver: [
    'Placez l’engin sur le cordeau, moteur en marche',
    'C : le tapis d’enrobé sort derrière vous',
    'Trémie basse ? N : un camion la remplit',
  ],
  marker: ['Longez le cordeau, sur l’enrobé', 'C : la peinture coule', 'N : axe, ligne continue ou passage piéton'],
  poler: [
    'Reculez jusqu’à l’endroit du poteau',
    'C : la tarière fore, puis le poteau se dresse',
    'Avancez d’une trentaine de mètres et recommencez',
  ],
  crane: ['X : passez à la flèche', 'Sortez les stabilisateurs', 'Amenez le crochet sur un rocher et accrochez'],
};
const AROUND = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  cell = (X: number, Z: number) => idx(clamp(Math.floor(X), 0, MAP - 1), clamp(Math.floor(Z), 0, MAP - 1));
const GEAR_LIST = Object.keys(GEARS) as Gear[],
  HITCH_LIST = Object.keys(HITCHES) as Hitch[];

export class Yard {
  readonly fleet: { d: Vehicle; rig: Rig; kit: RoadKit | null }[] = [];
  /** The street being built: its line, the paint and the poles. */
  survey: Survey | null = null;
  readonly marks = new Marks();
  readonly poles: Pole[] = [];
  private works: Works;
  /** Nobody in the cab: the player walks about, or rides the bike. */
  empty = false;
  /** The trail bike of the site, and whether the player sits on it. */
  bike: { b: Bike; c: Cycle; on: boolean } | null = null;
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
  me: { d: Vehicle; rig: Rig; kit: RoadKit | null };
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
    this.topple = new Topple(v.scene, () => v.upright);
    this.works = new Works(v.scene, x0, z0);
    this.me = this.bring(kind, at);
  }
  /** Parks a machine on the site. `at`: place and heading. */
  bring(kind: Machine, at: [number, number, number]) {
    const d = new Vehicle(kind, ...at),
      rig = new Rig(d),
      kit = kind === 'paver' || kind === 'marker' || kind === 'poler' ? new RoadKit(d) : null,
      f = { d, rig, kit };
    rig.kit = kit;
    if (d.bed) this.soil.bins.push(d.bed.bin);
    if (d.arm) d.arm.grab = this.grab;
    if (d.boom) d.boom.grab = this.grab;
    this.v.scene.add(rig.group);
    this.fleet.push(f);
    return f;
  }
  climb(k: Machine) {
    const f = this.fleet.find((q) => q.d.kind === k);
    if (!f || (f === this.me && !this.empty)) return false;
    this.empty = false;
    if (this.bike) this.bike.on = false;
    this.me.d.park = true;
    this.me.d.orders = {};
    // Whoever climbs from one machine into another finds its lamps as the last one's.
    f.d.lights ||= this.me.d.lights;
    this.me = f;
    this.now = {};
    this.act = false;
    this.stage = 0;
    this.step = 0;
    return true;
  }
  /** Leaves the cab: the machine stays where it is, brake on. */
  leave() {
    this.empty = true;
    this.me.d.park = true;
    this.me.d.orders = {};
    this.now = {};
    this.act = false;
    this.codes.clear();
  }
  /** Side of the machine where one climbs down, on the site, free of walls if there is one. */
  door(free: (x: number, z: number) => boolean): [number, number] {
    const d = this.me.d,
      w = (d.hullOf().half + 0.7) / METRES,
      [s, c] = [Math.sin(d.a), Math.cos(d.a)],
      l = [
        [w, 0],
        [-w, 0],
        [0, -(d.spec.size[2] / 2 + 0.8) / METRES],
      ].map(([a, b]) => [d.x + c * a + s * b, d.z - s * a + c * b] as [number, number]);
    return l.find(([x, z]) => free(x, z)) ?? l[0];
  }
  /** What stands within reach of somebody at `x, z` on the site: a machine, or the bike. */
  within(x: number, z: number): { d: Vehicle } | 'bike' | null {
    const b = this.bike;
    let best: { d: Vehicle } | null = null,
      far = 0.115;
    for (const f of this.fleet) {
      const [u, v] = [x - f.d.x, z - f.d.z],
        [s, c] = [Math.sin(f.d.a), Math.cos(f.d.a)],
        side = Math.max(0, Math.abs(u * c - v * s) - f.d.hullOf().half / METRES),
        along = Math.max(0, Math.abs(u * s + v * c) - f.d.spec.size[2] / 2 / METRES),
        d = Math.hypot(side, along);
      if (d < far) {
        far = d;
        best = f;
      }
    }
    return b && !b.on && Math.hypot(b.b.x - x, b.b.z - z) < Math.min(0.17, far + 0.086) ? 'bike' : best;
  }
  /** Parks the trail bike on the site, or brings it back beside the player. */
  wheelIn(x: number, z: number, a: number) {
    if (!this.bike) {
      const c = new Cycle(1, true, true);
      this.v.scene.add(c.group);
      this.bike = { b: new Bike(x, z, a, this.soil.y(x, z)), c, on: false };
    } else Object.assign(this.bike.b, new Bike(x, z, a, this.soil.y(x, z)));
  }
  /** Is this place of the site taken by a machine, a wall or a pole? */
  taken(x: number, z: number, room = 0.3): boolean {
    const y = this.soil.y(x, z);
    return this.stands(x, z, y + 0.022, y + 0.11) || this.other(x, z, room, null) > -9;
  }

  // --- The line of the street ---
  private pegs: Stake[] = [];
  /** Lays the line through these places of the site. `from`: the first one is a street that is already there. */
  stakeOut(l: [number, number][], from: boolean) {
    this.pegs = levels(l, (x, z) => this.soil.y(clamp(x, 0, SITE), clamp(z, 0, SITE)), from);
    this.survey = l.length > 1 ? new Survey(this.pegs) : null;
    this.look = 0;
  }
  /** Plants a stake in the middle of the cell somebody stands on; on the last stake, pulls it out. Says what happened. */
  stake(x: number, z: number): string {
    const was = this.pegs,
      road = (a: number, b: number) => {
        const [X, Z] = [Math.floor(this.x0 + a), Math.floor(this.z0 + b)];
        return X >= 0 && Z >= 0 && X < MAP && Z < MAP && S.road[idx(X, Z)] > 0;
      };
    let [X, Z] = [Math.floor(x) + 0.5, Math.floor(z) + 0.5];
    const last = was[was.length - 1];
    if (last && last.x === X && last.z === Z) {
      // The street it starts from goes with the first stake.
      const rest = was.length === 2 && road(was[0].x, was[0].z) ? [] : was.slice(0, -1);
      this.stakeOut(
        rest.map((p) => [p.x, p.z]),
        rest.length > 0 && road(rest[0].x, rest[0].z),
      );
      return 'Piquet retiré';
    }
    // Streets go straight from cell to cell: a stake lines up with the one before.
    if (last) {
      if (Math.abs(X - last.x) >= Math.abs(Z - last.z)) Z = last.z;
      else X = last.x;
    }
    const l = was.map((p) => [p.x, p.z] as [number, number]);
    if (!l.length)
      for (const [a, b] of AROUND)
        if (road(X + a, Z + b) && !road(X, Z)) {
          l.push([X + a, Z + b]);
          break;
        }
    l.push([X, Z]);
    this.stakeOut(l, road(l[0][0], l[0][1]));
    return l.length > 1
      ? `Cordeau tendu : ${Math.round(this.survey!.long * METRES)} m. Les engins suivent sa hauteur`
      : 'Premier piquet : plantez le suivant plus loin';
  }
  /** How far the street along the string has come. Read again a few times a second at most. */
  get progress(): Progress | null {
    if (!this.survey) return (this.done = null);
    if (this.look-- <= 0 || !this.done) {
      this.look = 3;
      this.done = inspect(this.soil, this.survey, this.marks);
    }
    return this.done;
  }
  private done: Progress | null = null;
  private look = 0;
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
    if (id === 'dig') return;
    if (id === 'act') this.act = !this.act;
    else if (id === 'arm') {
      if (Math.abs(d.v) > 0.05) return toast('Arrêtez-vous d’abord', true);
      d.arming = !d.arming;
      this.now = {};
      if (d.kind !== 'shovel') d.park = d.arming;
    } else if (id === 'load') this.supply();
    else if (id === 'spin') {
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
  /** Tarmac for a paver, gravel for a lorry that waits at the edge of the site. */
  private supply() {
    const { d, kit } = this.me;
    if (Math.abs(d.v) > 0.05) return toast('Arrêtez-vous d’abord', true);
    if (kit) {
      if (kit.mix > HOPPER * 0.95) return toast('La trémie est pleine');
      kit.filling = true;
      return toast(`L’enrobé arrive : ${Math.ceil((HOPPER - kit.mix) / FILL)} secondes, sans bouger`);
    }
    const b = d.bed?.bin;
    if (!b) return;
    if (Math.min(d.x, d.z, SITE - d.x, SITE - d.z) > 1.6)
      return toast('Le gravier se charge au bord du chantier : la route de la carrière passe là', true);
    if (b.hold.load * CUBE > 1) return toast('Videz d’abord la benne', true);
    b.hold.load = (d.bed!.s.cap * 0.8) / CUBE;
    b.hold.tone = 0.85;
    this.gravel = true;
    toast('9 m³ de gravier à bord : versez-les sous la future rue, puis étalez');
  }
  /** Next tool of an excavator or of a tractor. */
  private next() {
    const d = this.me.d;
    if (this.me.kit && d.kind === 'marker') {
      const p = this.me.kit.nextPattern();
      return toast(`${p.name} : ${p.use}`);
    }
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
    if (this.empty) return {};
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
    const digs =
      layout(this.seat).taps.some((t) => t.id === 'dig') &&
      (this.codes.has('KeyC') || !!this.pads.held('A') || (this.held.get('dig') ?? 0) > 0);
    return { ...this.now, act: act ? 1 : 0, dig: digs ? 1 : 0 };
  }
  /** Buttons of the gamepad that are pressed once. */
  buttons() {
    if (this.empty) return;
    const s = this.seat;
    for (const t of layout(s).taps) if (t.pad && this.pads.hit(t.pad)) this.tap(t.id);
  }
  /** Masonry at a place, between two heights in cells. A building that was hit is what is left of it. */
  private stands(x: number, z: number, low: number, high: number) {
    const [X, Z] = [this.x0 + x, this.z0 + z],
      i = cell(X, Z);
    for (const q of this.wrecks.values()) if (q.stands(X, Z, low, high)) return true;
    if (this.dug && this.near(X, Z)) return false;
    if (S.wall[i]) return true;
    if (this.wrecks.has(S.at[i])) return false;
    // Awnings and porches reach out of their plot: the plans of the models know.
    return (
      !!(S.at[i] && !isGreen(S.buildings.get(S.at[i])?.type ?? '')) ||
      (!this.beside(X, Z) && this.v.walls.solid(X, Z)) ||
      this.poles.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.0002 && low < p.y + 0.86)
    );
  }
  /** Another machine stands there: how high it reaches, in cells above its own feet. -9: nobody. */
  private other(x: number, z: number, room: number, but: Vehicle | null) {
    for (const { d } of this.fleet) {
      if (d === but) continue;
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
  }
  private dusk = false;
  /** Lamps come on by themselves at nightfall and go out in the morning; in between, the switch is the driver's. */
  dim(dark: boolean) {
    if (dark === this.dusk) return;
    this.dusk = dark;
    this.me.d.lights = dark;
  }
  run(dt: number) {
    const m = this.me.d,
      s = this.soil,
      built = (x: number, z: number, low: number, high: number) => this.stands(x, z, low, high),
      wall = (x: number, z: number) => {
        const y = s.y(x, z);
        return built(x, z, y + 0.036, y + 0.19) || s.depth(x, z) > 0.15;
      },
      other = (x: number, z: number, room: number) => this.other(x, z, room, m),
      // Machines do not drive through each other.
      busy = (x: number, z: number) => wall(x, z) || other(x, z, 0.15) > -9;
    m.solid = (x, z, y) => (y < s.y(x, z) + 6 && built(x, z, y - 0.01, y + 0.01)) || y < other(x, z, 0);
    m.batter = (x, z, y, work, dx, dz) => this.batter(x, z, y, work, dx, dz);
    m.assist = S.opts.assist !== false;
    this.guide(m);
    m.step(s, this.read(dt), dt, busy);
    for (const f of this.fleet) if (f.d !== m) f.d.step(s, {}, dt, wall);
    s.step(dt, /storm/.test(S.weather.kind) ? 0.006 : /rain/.test(S.weather.kind) ? 0.003 : 0);
    this.woods(dt, m);
    this.furniture(dt, m);
    this.falling(dt);
    this.haul(dt);
    for (const f of this.fleet) if (f.kit) this.build(f.kit, dt);
    this.heard(m);
    this.smoke(m);
    if (!this.empty) this.teach(m);
  }
  /** One step of the bike, under the player or left on its stand. */
  spur(q: { go: number; turn: number; brake: boolean }, dt: number) {
    const b = this.bike;
    if (b?.on)
      b.b.step(
        q,
        dirt(this.soil, (x, z) => this.taken(x, z, 0.1)),
        dt,
      );
  }
  /** A blade over the string cuts to its height by itself, less the thickness of the tarmac to come. */
  private guide(m: Vehicle) {
    const f = m.front;
    if (!f || f.s.kind === 'bucket') return;
    const p = m.body.at(f.lip(m)),
      fix = m.assist ? this.survey?.at(p[0] / METRES, p[2] / METRES, 0.42) : null;
    f.aim = fix ? { y: fix.y * METRES, cant: 0 } : null;
  }
  private offLine(m: Vehicle): number | null {
    const f = m.front;
    if (!this.survey || !f?.aim) return null;
    const p = m.body.at([0, 0, f.lip(m)[2] + 0.5]);
    return Math.round((this.soil.y(p[0] / METRES, p[2] / METRES) * METRES - f.aim.y) * 100);
  }
  private steam = 0;
  /** Paver, marker and pole lorry at work: heat, noise, and why they refuse. */
  private build(k: RoadKit, dt: number) {
    const mine = k.d === this.me.d,
      n = this.poles.length;
    k.step(this.soil, this.survey, this.marks, this.poles, dt);
    if (this.poles.length > n) toast(n ? 'Poteau planté : les fils sont tirés' : 'Premier poteau planté');
    if (k.why && !k.d.spin && mine) toast(k.why, true);
    const hot = k.laying || k.filling;
    if (hot && (this.steam += dt) > 0.05) {
      this.steam = 0;
      const [s, c] = [Math.sin(k.d.a), Math.cos(k.d.a)],
        side = (Math.random() - 0.5) * 2 * SCREED,
        back = k.laying && Math.random() < 0.75 ? -0.33 - Math.random() * 0.35 : 0.2;
      this.dust.puff({
        x: this.x0 + k.d.x + c * side + s * back,
        y: k.d.y + (back > 0 ? 0.12 : 0.02),
        z: this.z0 + k.d.z - s * side + c * back,
        vx: Math.random() * 0.04 - 0.02,
        vy: 0.07 + Math.random() * 0.05,
        vz: Math.random() * 0.04 - 0.02,
        life: 1.5 + Math.random(),
        from: 0.022,
        to: 0.19,
        alpha: 0.16,
        c: [0.78, 0.8, 0.84],
      });
    }
  }
  /** Buildings a machine has bitten into, by id. */
  readonly wrecks = new Map<number, Wreck>();
  readonly topple: Topple;
  private refused = new Set<number>();
  /** Building site whose foundations are being dug: its plot is ground, whatever the plan says. */
  dug = 0;
  private near(X: number, Z: number) {
    const b = S.buildings.get(this.dug);
    return !!b && X > b.x - 0.2 && Z > b.y - 0.2 && X < b.x + b.n + 0.2 && Z < b.y + b.n + 0.2;
  }
  /** Loads taken away from the site, and how long a lorry has been waiting at its edge. */
  hauled = 0;
  private leaving = 0;
  /** A loaded lorry that stops at the edge of the site has its load taken to the tip, and comes back empty. */
  /** The lorry came in with gravel: it does not go to the tip. */
  private gravel = false;
  private haul(dt: number) {
    const f = this.fleet.find((q) => q.d.bed),
      d = f?.d,
      bin = d?.bed?.bin,
      out = !!d && Math.min(d.x, d.z, SITE - d.x, SITE - d.z) < 1.2 && Math.abs(d.v) < 0.06;
    if (this.gravel && (!bin || bin.hold.load * CUBE < 0.5)) this.gravel = false;
    this.leaving = !this.gravel && out && bin && !bin.open && bin.hold.load * CUBE > 0.8 ? this.leaving + dt : 0;
    if (this.leaving < 1.5 || !bin) return;
    this.leaving = 0;
    const m3 = bin.hold.load * CUBE;
    this.hauled += m3;
    for (const { s } of bin.rocks) {
      const i = this.soil.stones.indexOf(s);
      if (i >= 0) this.soil.stones.splice(i, 1);
    }
    bin.rocks.length = 0;
    bin.hold.load = 0;
    toast(`${Math.round(m3)} m³ partis à la décharge : la benne est vide`);
  }
  /** Beside a building that is being torn down, its old plan no longer counts. */
  private beside(X: number, Z: number) {
    for (const q of this.wrecks.values()) if (Math.hypot(X - q.at.x, Z - q.at.z) < q.reach) return true;
    return false;
  }
  /** Why this building may not be touched, or nothing. The server has the last word when the work is handed in. */
  private barred(b: BuildingDTO): string {
    if (!isGod() && b.city !== S.me?.city) return 'Ce bâtiment n’est pas dans votre ville';
    if (b.type === 'hall') return 'On ne démolit pas la mairie';
    if (b.l) return 'Bâtiment classé : il faut d’abord le déclasser';
    if (b.st === 1) return 'Un chantier est en cours ici : ses ouvriers sont à l’intérieur';
    return '';
  }
  /** Steel against masonry. The first blow turns the house into what it is made of. */
  private batter(x: number, z: number, y: number, work: number, dx: number, dz: number): boolean {
    const [X, Z] = [this.x0 + x, this.z0 + z];
    let id = S.at[cell(X, Z)];
    // A porch over the pavement belongs to the nearest house.
    if (!id || isGreen(S.buildings.get(id)?.type ?? ''))
      for (const [a, b] of AROUND) id ||= S.at[cell(X + a * 0.35, Z + b * 0.35)];
    const all = [this.wrecks.get(id), ...this.wrecks.values()].filter((q) => !!q);
    if (id && !this.wrecks.has(id)) {
      const q = this.break(id);
      if (q) all.unshift(q);
    }
    const from = this.soil.y(x, z) + 0.05;
    for (const q of all)
      for (const h of [y, y + 0.05, y - 0.05, from, from + 0.1, from + 0.2])
        if (q.block(X, h, Z) >= 0) return q.strike(X, h, Z, work, dx, dz, this.soil);
    return false;
  }
  private break(id: number): Wreck | null {
    const b = S.buildings.get(id);
    if (!b || this.refused.has(id)) return null;
    const why = this.barred(b),
      shape = why ? null : this.v.carved(id);
    if (!shape || !this.site) {
      this.refused.add(id);
      if (why) toast(why, true);
      return null;
    }
    const q = new Wreck(
      shape,
      { x: b.x + b.n / 2, y: this.v.yBase(b.x, b.y, b.n), z: b.y + b.n / 2, id },
      { x: this.x0, z: this.z0 },
      this.v.shell(),
      { value: this.site.torn },
      // A tower of concrete is not a cottage of bricks.
      1 + Math.min(2, (b.lv - 1) * 0.35 + (b.n - 1) * 0.15),
    );
    this.v.raze(id);
    // Dressed like the walls it was cut from, before anybody sees it.
    swap(q.mesh, !!this.v.scenery);
    this.v.scene.add(q.mesh);
    this.wrecks.set(id, q);
    toast('Démolition commencée : les occupants sont évacués');
    return q;
  }
  /** What comes down: seen, heard, felt. */
  private falling(dt: number) {
    for (const [id, q] of this.wrecks) {
      const hit = q.update(dt, this.soil);
      if (hit > 0.02) {
        this.thump(120 + Math.random() * 90, Math.min(1, 0.25 + hit), 0.35, {
          x: q.at.x - this.x0,
          z: q.at.z - this.z0,
        });
        this.v.jolt(Math.min(0.06, hit * 0.06));
      }
      for (const [x, y, z, k] of q.dust)
        this.dust.puff({
          ...{ x, y: y + 0.02, z, vx: Math.random() * 0.24 - 0.12, vy: 0.04 + Math.random() * 0.08 },
          ...{ vz: Math.random() * 0.24 - 0.12, life: 1.6 + Math.random() * 1.6, from: 0.05, to: 0.3 + k * 0.35 },
          ...{ alpha: 0.32, c: [0.72, 0.68, 0.62] as [number, number, number] },
        });
      q.dust.length = 0;
      // Nothing left to hold: the plot is ground like any other.
      if (!q.cleared && q.down > 0.9) {
        q.cleared = true;
        const b = S.buildings.get(id);
        this.soil.free((x, z) => S.at[cell(this.x0 + x + 0.5, this.z0 + z + 0.5)] === id || !b);
      }
    }
  }
  private looked = 0;
  /** Lamp posts, signs, barriers: whatever a machine runs into goes down. */
  private furniture(dt: number, m: Vehicle) {
    const [X, Z] = [this.x0 + m.x, this.z0 + m.z],
      t = this.topple;
    if (this.looked++ % 15 === 0) t.look(X, Z, 1.6);
    const { half, nose, tail } = m.hullOf(),
      [s, c] = [Math.sin(m.a), Math.cos(m.a)],
      tips = m.reach().map((p) => [this.x0 + p[0] / METRES, p[1] / METRES, this.z0 + p[2] / METRES]),
      h = t.find((o) => {
        const [u, v] = [o.x - X, o.z - Z],
          side = (u * c - v * s) * METRES,
          along = (u * s + v * c) * METRES,
          room = Math.max(o.wide, o.long) * METRES;
        if (Math.abs(side) < half + room && along < nose + room && along > -tail - room) return true;
        return tips.some(
          ([x, y, z]) => Math.hypot(x - o.x, z - o.z) < room / METRES + 0.02 && y < o.y + o.tall && y > o.y - 0.05,
        );
      });
    if (h) {
      const [u, v] = [h.x - X, h.z - Z],
        w = Math.sign(m.v) || 1,
        under = Math.hypot(u, v) * METRES < nose + 0.6;
      const tall = under ? t.push(h, s * w, c * w, Math.abs(m.v) + 0.1) : t.push(h, u, v, 0.15);
      this.thump(900, 0.7, 0.2, m);
      this.v.jolt(0.01 + Math.min(0.02, tall * 0.02));
    }
    if (t.update(dt, (x, z) => this.ground(x, z))) this.thump(1300, 0.5, 0.3, m);
  }
  private ground(X: number, Z: number) {
    const [x, z] = [X - this.x0, Z - this.z0];
    return x > 0 && z > 0 && x < SITE && z < SITE ? this.soil.y(x, z) : this.v.yRoad(X, Z);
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
        roof: m.body.origin[1] / METRES + (m.spec.size[1] * 0.95) / METRES,
        limbs: m.limbs().map((p) => [p[0] / METRES, p[1] / METRES, p[2] / METRES]),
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
      if (dry > 0.1 && o.o.load > 0 && !s.hard(Math.round(z * FINE) * NODES + Math.round(x * FINE)))
        puff({ x, y: s.y(x, z) + 0.009, z }, 0.025, 1.6, 0.115 + fast * 0.022, 0.22 * dry, [0.56, 0.45, 0.33]);
    }
    if (s.clods.length && Math.random() < 0.25) {
      const c = s.clods[(Math.random() * s.clods.length) | 0],
        dry = 1 - s.damp(c.x, c.z) * 1.6;
      if (dry > 0 && !s.tarred(c.x, c.z))
        puff({ x: c.x, y: s.y(c.x, c.z) + 0.022, z: c.z }, 0.036, 1.1, 0.215, 0.3 * dry, [0.55, 0.42, 0.3]);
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
        shovel0: () => !!a && a.under < -0.6 && a.load > a.cap * 0.3,
        shovel1: () => !!a && a.load < 0.05,
        shovel2: () => !!a && a.under > 0.08,
        shovel3: () => !!a && a.load > a.cap * 0.45,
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
        paver0: () => !!this.survey?.at(m.x, m.z, 0.2) || !this.survey,
        paver1: () => !!this.me.kit?.laying,
        paver2: () => !!this.me.kit?.filling,
        marker0: () => did('go'),
        marker1: () => !!this.me.kit?.painting,
        marker2: () => this.me.kit?.pattern !== 'axis',
        poler0: () => did('go'),
        poler1: () => this.poles.length > 0,
        poler2: () => this.poles.length > 1,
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
              : this.me.kit?.why
                ? this.me.kit.why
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
      tool:
        d.kind === 'shovel'
          ? d.arm!.g.name
          : d.kind === 'tractor'
            ? HITCHES[d.hitch].name
            : d.kind === 'marker'
              ? PATTERNS[this.me.kit!.pattern].name
              : '',
      line: this.offLine(d),
      stock:
        this.me.kit && d.kind === 'paver'
          ? this.me.kit.mix / HOPPER
          : this.me.kit && d.kind === 'poler'
            ? this.me.kit.rack / RACK
            : -1,
      warn,
      hint: S.opts.lesson === false ? '' : (STEPS[d.kind][this.step] ?? ''),
    };
  }
  /** Draws the machines. `inside`: the camera sits in the cab. */
  draw(inside: boolean, dt = 0) {
    this.bike?.c.worn(this.bike.on && !inside);
    this.works.update(dt, this.soil, this.survey, this.marks, this.poles);
    const b = this.bike;
    if (b) b.c.update({ ...pick(b.b), x: this.x0 + b.b.x, z: this.z0 + b.b.z, y: (b.b.y - 0.587) / METRES }, dt);
    const rain = /rain|storm|drizzle|snow/.test(S.weather.kind);
    for (const f of this.fleet) {
      f.rig.rain = rain && f === this.me;
      f.rig.update(this.x0, this.z0, f === this.me && inside && !this.empty, f !== this.me || this.empty);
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
      return { near: 0.0045, fov: 74, up };
    }
    const l = d.spec.size[2] / METRES,
      far =
        (B ? 1.1 : a && work && !a.s.back ? 0.84 : 0.45 + l * 0.9) +
        (d.trailer ? 0.43 : 0) +
        Math.min(0.4, Math.abs(d.v) * 0.16),
      high = (B && work ? 0.7 : 0.3 + l * 0.32) + orbit.h * 1.1,
      // From the side of the cab, so that the machine does not hide its own bucket.
      round = a && work && !a.s.back ? yaw - 0.75 : yaw,
      ahead = B && work ? 0.43 : a && work ? 0.3 : 0.21;
    seat.set(x - Math.sin(round) * far, d.y + high, z - Math.cos(round) * far);
    look.set(x + s * ahead, d.y + (B && work ? 0.36 : 0.095), z + c * ahead);
    return { near: 0.022, fov: 54, up: new T.Vector3(0, 1, 0) };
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
          w: 1.3 / METRES,
          l: 2.9 / METRES,
        };
    }
  }
  /** `kept`: houses that were brought down are gone for good; any other one comes back to the picture of the town. */
  dispose(kept: boolean) {
    for (const f of this.fleet) f.rig.dispose();
    this.topple.dispose();
    this.works.dispose();
    this.bike?.c.dispose();
    for (const [id, q] of this.wrecks) {
      if (!kept || q.down < CONDEMNED) this.v.raze(id, false);
      this.v.scene.remove(q.mesh);
      q.dispose();
    }
  }
}
/** The bike as its model wants it: its wheels already touch the ground. */
const pick = (b: Bike) => ({ a: b.a, pitch: b.pitch, roll: b.roll, v: b.v / METRES, steer: b.steer });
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
