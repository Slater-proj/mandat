/**
 * Hands on the controls: the town seen from a digger, from a car or on foot. The simulation goes on around; it only
 * hears about the result, once the player gives the wheel back.
 */

import {
  type Command,
  cx,
  cy,
  DIG,
  DIG_FUEL,
  DIG_M3,
  DIG_MAX,
  DIG_UNIT,
  HAND_SITE,
  HS,
  idx,
  inMap,
  LEAD,
  RIPPED,
  taken,
  UNITS,
} from '@mandat/shared';
import * as T from 'three';
import type { Bike } from '../drive/bike.ts';
import type { Bulk } from '../drive/bulk.ts';
import { Car, KMH, type Streets, Walker } from '../drive/car.ts';
import { Pads } from '../drive/input.ts';
import { Motor } from '../drive/motor.ts';
import { type Level, learn, measure, type Power, recall } from '../drive/power.ts';
import { METRES } from '../drive/scale.ts';
import { FINE, NODES, SITE, Soil } from '../drive/soil.ts';
import { MACHINES, type Machine } from '../drive/specs.ts';
import { ask, isGod, notify, S, toast } from '../state.ts';
import type { Kind, Who } from './cast.ts';
import { CHORES, type Chore, type ChoreKind, cornerOf, Duty, roadStep } from './chores.ts';
import { bare, lay } from './decks.ts';
import { Dust } from './dust.ts';
import { Fighter, type Scope } from './fighter.ts';
import { isCar } from './fleet.ts';
import { TEAM } from './life.ts';
import { uni } from './look.ts';
import { ASTRIDE, type Pose, pose, SEATED } from './poses.ts';
import type { Puppets } from './puppets.ts';
import { Saloon } from './saloon.ts';
import type { Site } from './site.ts';
import { Street } from './street.ts';
import type { View } from './view.ts';
import { type Cab, type Thumb, Yard } from './yard.ts';

/** Height of one step of the map, in the units of the picture. */
const SEA = 2.55 * HS;
export type Eye = 'chase' | 'seat';
export interface Dash {
  /** `foot` and `bike` also happen on a building site, between two machines. */
  kind: 'digger' | 'car' | 'foot' | 'bike' | 'war';
  name: string;
  speed: number;
  body: number;
  load: number;
  machine: Machine;
  /** Gauges and levers of the machine, null elsewhere. */
  cab: Cab | null;
  /** Cubic metres raised and dug, fuel, cells of street torn away, and how much of the worst hit house is down (%). */
  up: number;
  down: number;
  cost: number;
  ripped: number;
  razed: number;
  /** The job this site was opened for, and how far it has gone, from 0 to 1. */
  job: { k: ChoreKind; done: number; tip?: string } | null;
  /** What the key under the finger would do here: climb in, take the bike. */
  prompt: string;
  eye: Eye;
  busy: boolean;
  /** Machines on this site. */
  fleet: Machine[];
  war: Scope | null;
  /** Where the seat is: on foot, in a tank, in the air. */
  seat: 'foot' | 'hull' | 'air';
}
/** A lorry to load, and what loads it. */
const LOADING: Machine[] = ['truck', 'shovel', 'wheeler'];
export const NAMES: Record<Machine, string> = {
  shovel: 'Pelleteuse',
  dozer: 'Bulldozer',
  wheeler: 'Chargeuse',
  loader: 'Tractopelle',
  truck: 'Camion-benne',
  tractor: 'Tracteur',
  roller: 'Compacteur',
  grader: 'Niveleuse',
  crane: 'Grue mobile',
  paver: 'Finisseur',
  marker: 'Traceuse',
  poler: 'Camion à poteaux',
};
const mobile = matchMedia('(pointer: coarse)').matches;
type Pad = 'go' | 'back' | 'left' | 'right' | 'up' | 'down' | 'tip' | 'run';
/** Physical keys, so that WASD and ZQSD are the same place on the keyboard. */
const KEYS: Record<string, Pad> = {
  KeyW: 'go',
  ArrowUp: 'go',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyE: 'up',
  PageUp: 'up',
  KeyQ: 'down',
  PageDown: 'down',
  Space: 'tip',
  ShiftLeft: 'run',
  ShiftRight: 'run',
};

type Resident = { id: number; name: string; age: number; at: number; sex?: number; job?: string };
/** The clothes of a trade. */
function trade(a: Resident): Kind {
  const j = a.job ?? '';
  if (a.age < 14) return a.sex ? 'girl' : 'boy';
  if (/polic|gendarm/i.test(j)) return 'police';
  if (/pompier/i.test(j)) return 'fire';
  if (/médec|infirm|soign|ambulan/i.test(j)) return 'medic';
  if (/ouvri|chantier|maçon|mineur/i.test(j)) return 'builder';
  if (/soldat|milit/i.test(j)) return 'soldier';
  if (/cadre|banqu|avocat|patron|maire|directeur|directrice/i.test(j) && !a.sex) return 'suit';
  return a.sex ? 'woman' : 'man';
}

export class Pilot {
  readonly cam = new T.PerspectiveCamera(58, 1, 0.02, 150);
  dash: Dash | null = null;
  /** Resident being driven, 0 for none. */
  who = 0;
  private held = new Map<Pad, number>();
  /** The same orders from a gamepad, strong or weak. */
  private soft = new Map<Pad, number>();
  readonly pads = new Pads();
  eye: Eye = 'chase';
  private orbit = { a: 0, h: 0 };
  /** Where a resident on foot looks, seen from the inside. */
  private gaze = { a: 0, h: 0 };
  private seat = new T.Vector3();
  private look = new T.Vector3();
  private fresh = true;
  private left = 0;
  private dust: Dust;
  // Building site
  yard: Yard | null = null;
  private soil: Soil | null = null;
  private site: Site | null = null;
  private saloon: Saloon | null = null;
  /** At war: a unit led in person. */
  war: Fighter | null = null;
  /** The computer is too weak: the player decides, knowing it. */
  gate: { power: Power; go: () => void } | null = null;
  private warned = false;
  /** Body of the resident being led. */
  private kind: Kind = 'man';
  level: Level = 1;
  private since = 0;
  private x0 = 0;
  private z0 = 0;
  // In town
  private car: Car | null = null;
  private walker: Walker | null = null;
  private adult = true;
  private motor: Motor | null = null;
  private tally = 0;
  private told = 0;
  /** Those around, and what one can do to them. */
  readonly street = new Street(
    () => {
      const o = this.walker ?? this.car;
      return { id: this.who, x: o?.x ?? 0, z: o?.z ?? 0, a: o?.a ?? 0 };
    },
    (x, z) => this.v.solids.solid(x, z),
    () => this.close(),
    () => this.finish(true),
  );
  constructor(private v: View) {
    this.dust = new Dust(v.scene);
    addEventListener('keydown', (e) => {
      if (!this.dash || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '')) return;
      if (this.war) {
        // Escape leaves the mouse, and the page keeps its own shortcuts.
        if (!e.metaKey && !e.altKey && this.war.hands.key(e.code, true)) e.preventDefault();
        return;
      }
      const k = KEYS[e.code];
      if (this.yard && !e.repeat && !e.ctrlKey && !e.metaKey && this.onSite(e.code)) return e.preventDefault();
      if (
        this.yard &&
        !this.yard.empty &&
        e.code !== 'KeyV' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        this.yard.key(e.code)
      ) {
        e.preventDefault();
        return;
      }
      if (this.yard?.codes.has(e.code)) return e.preventDefault();
      if (k) this.held.set(k, 1);
      else if (e.code === 'KeyV' || e.code === 'KeyC') this.swap();
      else if (/^Digit[1-9]$/.test(e.code) && this.who) this.street.take(+e.code[5] - 1);
      else if (/^Digit[1-9]$/.test(e.code)) this.ride(MACHINES[+e.code[5] - 1]);
      else if (e.code === 'KeyF') this.step();
      else if (e.code === 'KeyH') this.motor?.horn(S.opts.volume);
      else return;
      e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      this.war?.hands.key(e.code, false);
      const k = KEYS[e.code];
      if (k) this.held.delete(k);
      this.yard?.codes.delete(e.code);
    });
    addEventListener('blur', () => {
      this.held.clear();
      this.yard?.codes.clear();
      this.war?.hands.free();
    });
    // At war and on foot, the mouse is the head; at war, it is the trigger too.
    const el = v.canvas,
      button = (n: number) => (n === 0 ? 'fire' : n === 2 ? 'aim' : null);
    el.addEventListener('pointerdown', (e) => {
      if (!this.grabs || e.pointerType !== 'mouse') return;
      if (document.pointerLockElement !== el) {
        // Refused while the browser is still leaving the previous lock: the next click will do.
        Promise.resolve(el.requestPointerLock()).catch(() => {});
        return;
      }
    });
    el.addEventListener('mousedown', (e) => {
      const k = button(e.button);
      if (k && document.pointerLockElement === el) this.war?.hands.press(k, true);
    });
    addEventListener('mouseup', (e) => {
      const k = button(e.button);
      if (k) this.war?.hands.press(k, false);
    });
    let notch = 0;
    el.addEventListener('wheel', (e) => {
      // One weapon for one turn of the finger, however many events it makes.
      if (!this.war || e.timeStamp - notch < 220) return;
      notch = e.timeStamp;
      this.war.hands.tap('swap');
    });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== el) return;
      // Browsers sometimes report a leap of half a screen when they take the mouse: no hand does that in one event.
      if (Math.abs(e.movementX) > 260 || Math.abs(e.movementY) > 260) return;
      this.head(e.movementX, e.movementY);
    });
  }
  /** On foot, through the eyes of the resident. */
  get strolls() {
    return this.eye === 'seat' && this.dash?.kind === 'foot' && !!this.walker;
  }
  /** The mouse turns the head: a click takes it. */
  get grabs() {
    return !!this.war || this.strolls;
  }
  /** Turns the head of whoever is on foot or at war, at the speed the player likes. */
  private head(dx: number, dy: number) {
    const k = S.opts.sense ?? 1,
      y = S.opts.invert ? -dy : dy;
    if (this.war) this.war.turn(dx * k, y * k);
    else if (this.strolls) this.glance(dx * k, y * k);
  }
  private glance(dx: number, dy: number) {
    this.gaze.a -= dx * 0.003;
    this.gaze.h = Math.max(-1.25, Math.min(1.25, this.gaze.h - dy * 0.003));
  }
  /** Eyes level, straight ahead; and the mouse is given back when nothing needs it. */
  private settle() {
    this.orbit = { a: 0, h: 0 };
    this.gaze = { a: this.walker?.a ?? 0, h: 0 };
    this.fresh = true;
    if (!this.war && !this.strolls && document.pointerLockElement) document.exitPointerLock();
  }
  get on() {
    return !!this.dash;
  }
  /** Buttons on the screen of a phone. */
  press(k: Pad, down: boolean) {
    if (down) this.held.set(k, 1);
    else this.held.delete(k);
  }
  swap() {
    this.eye = this.eye === 'chase' ? 'seat' : 'chase';
    this.settle();
    notify();
  }
  /** A stick under a thumb, from -1 to 1. */
  thumb(k: Thumb, v: number) {
    if (this.yard) this.yard.thumb[k] = v;
  }
  /** The mouse or a finger turns the head. */
  turn(dx: number, dy: number) {
    if (this.grabs) {
      if (document.pointerLockElement !== this.v.canvas) this.head(dx * 1.6, dy * 1.6);
      return;
    }
    const k = S.opts.sense ?? 1;
    this.orbit.a -= dx * 0.005 * k;
    this.orbit.h = Math.max(-0.35, Math.min(1.1, this.orbit.h + dy * 0.004 * k * (S.opts.invert ? -1 : 1)));
  }

  /** The picture is too slow: a lighter scenery first. False when nothing is left to give up here. */
  slower(fps: number): boolean {
    if (performance.now() - this.since < 6000) return true;
    if (this.level < 2 || fps > 23) return false;
    this.since = performance.now();
    this.level = (this.level - 1) as Level;
    learn(measure(mobile).name, this.level);
    this.v.dress(this.level);
    toast('Votre machine peine : j’allège le décor');
    return true;
  }
  private easy = 0;
  /** Smooth for half a minute: the next walk may try one step higher. Never this one, a new picture takes seconds. */
  swift(fps: number) {
    this.easy = fps > 50 ? this.easy + 1 : 0;
    if (this.easy < 30) return;
    this.easy = Number.NEGATIVE_INFINITY;
    const card = measure(mobile).name;
    if (this.level < 3 && recall(card) === this.level) learn(card, (this.level + 1) as Level);
  }
  /** Checks once that this computer can take it, and says so honestly when it cannot. */
  private enter(run: () => string): string {
    const p = measure(mobile),
      deep = S.opts.deep ?? -1;
    // What the card can do, and no more than what the player has asked for on the map.
    this.level = (deep >= 0 ? deep : Math.min(p.level, S.opts.look + 1, recall(p.name))) as Level;
    this.easy = 0;
    if (p.level || deep >= 0 || this.warned) return run();
    this.gate = {
      power: p,
      go: () => {
        this.gate = null;
        this.warned = true;
        toast(run(), true);
        notify();
      },
    };
    notify();
    return '';
  }
  refuse() {
    this.gate = null;
    notify();
  }

  // --- On a site, out of the cab ---
  /** Is a finger on this key? The keyboard drawn on the screen lights up with the real one. */
  down(code: string): boolean {
    const k = KEYS[code];
    return !!this.yard?.codes.has(code) || (!!k && !this.yard?.codes.size && this.held.has(k));
  }
  /** Keys that mean something on a building site only. */
  private onSite(code: string): boolean {
    const y = this.yard!;
    if (code === 'KeyB' || (code === 'KeyF' && y.empty)) this.step();
    else if (!y.empty) return false;
    else if (code === 'KeyC') this.peg();
    else if (code === 'KeyG') this.bikeUp();
    else return false;
    return true;
  }
  /** Plants or pulls out a stake where the player stands. */
  peg() {
    const y = this.yard,
      p = this.walker;
    if (!y?.empty || !p) return;
    const [x, z] = [p.x - this.x0, p.z - this.z0];
    if (x < 0.2 || z < 0.2 || x > SITE - 0.2 || z > SITE - 0.2) return toast('Hors du chantier', true);
    toast(y.stake(x, z));
  }
  /** Brings the trail bike beside the player. */
  bikeUp() {
    const y = this.yard,
      p = this.walker;
    if (!y || !p) return;
    const t = this.land(),
      a = p.a,
      l = [1, -1].map((s) => [p.x + Math.cos(a) * 0.12 * s, p.z - Math.sin(a) * 0.12 * s]),
      [x, z] = l.find(([u, v]) => !t.solid(u, v)) ?? l[0];
    y.wheelIn(Math.max(0.3, Math.min(SITE - 0.3, x - this.x0)), Math.max(0.3, Math.min(SITE - 0.3, z - this.z0)), a);
    toast('La moto est à côté de vous');
  }
  /** Down from the cab or from the bike, up into the nearest one. */
  private climbs() {
    const y = this.yard!,
      d = this.dash!,
      t = this.land(),
      down = (x: number, z: number, a: number) => {
        this.walker = new Walker(this.x0 + x, this.z0 + z, a);
        this.gaze = { a, h: 0 };
        this.kind = 'builder';
        this.adult = true;
        d.kind = 'foot';
        d.name = 'À pied sur le chantier';
      },
      free = (x: number, z: number) => !t.solid(this.x0 + x, this.z0 + z);
    if (d.kind === 'bike' && y.bike) {
      const b = y.bike.b;
      if (Math.abs(b.v) > 2.5) return toast('Arrêtez-vous d’abord', true);
      b.v = 0;
      b.roll = 0;
      y.bike.on = false;
      const l = [1, -1].map((s) => [b.x + Math.cos(b.a) * 0.08 * s, b.z - Math.sin(b.a) * 0.08 * s] as const),
        [x, z] = l.find(([u, v]) => free(u, v)) ?? l[0];
      down(x, z, b.a);
    } else if (!y.empty) {
      const m = y.me.d;
      if (Math.abs(m.v) > 0.05) return toast('Arrêtez-vous d’abord', true);
      y.leave();
      down(...y.door(free), m.a);
      if (!y.bike) {
        // The bike waits a few steps away, on its stand.
        const w = this.walker!,
          spot = [0.3, -0.3, 0.45, -0.45, 0.6]
            .map((k) => [w.x - this.x0 + Math.sin(m.a) * k, w.z - this.z0 + Math.cos(m.a) * k])
            .find(([u, v]) => u > 0.4 && v > 0.4 && u < SITE - 0.4 && v < SITE - 0.4 && free(u, v));
        if (spot) y.wheelIn(spot[0], spot[1], m.a + 0.6);
      }
    } else {
      const w = this.walker;
      if (!w) return;
      const q = y.within(w.x - this.x0, w.z - this.z0);
      if (!q) return toast('Rien à conduire ici : approchez-vous d’un engin, ou G pour la moto', true);
      this.walker = null;
      if (q === 'bike') {
        y.bike!.on = true;
        d.kind = 'bike';
        d.name = 'Moto de cross';
      } else {
        const k = q.d.kind;
        y.climb(k);
        d.kind = 'digger';
        d.machine = k;
        d.name = NAMES[k];
      }
      if (document.pointerLockElement) document.exitPointerLock();
    }
    this.fresh = true;
    this.orbit = { a: 0, h: 0 };
    this.held.clear();
    notify();
  }
  /** The site as boots feel it: its own ground, its machines and its poles; the town around it. */
  private land(): Streets {
    const t = this.streets(),
      y = this.yard;
    if (!y) return t;
    const on = (x: number, z: number) => x > this.x0 && z > this.z0 && x < this.x0 + SITE && z < this.z0 + SITE;
    return {
      ...t,
      y: (x, z) => (on(x, z) ? y.soil.y(x - this.x0, z - this.z0) : t.y(x, z)),
      solid: (x, z) => (on(x, z) ? y.taken(x - this.x0, z - this.z0, 0.12) : t.solid(x, z)),
    };
  }
  // --- Taking and giving back the wheel ---
  dig(kind: Machine, chore: Chore | null = null): string {
    return this.enter(() => this.open(kind, chore));
  }
  embody(a: Resident): string {
    return this.enter(() => this.live(a));
  }
  /** Leads one of our units in person. */
  lead(id: number): string {
    return this.enter(() => {
      const u = S.units.get(id);
      if (!u || u.c !== S.me?.city) return 'Cette unité n’est plus là';
      if (!LEAD[u.k]) return 'Cette unité ne se dirige pas à la main';
      this.war = new Fighter(this.v, this.dust, id, u.k, u, TEAM[u.c % 4]);
      const seat = this.war.foot ? 'foot' : this.war.hull ? 'hull' : 'air';
      this.motor = seat === 'foot' ? null : new Motor(seat === 'hull' ? 27 : 58);
      this.begin({ kind: 'war', name: UNITS[u.k].name, seat });
      this.eye = seat === 'foot' ? 'seat' : 'chase';
      return '';
    });
  }
  /** Where the led unit really is, for the rest of the picture. */
  led(id: number) {
    return this.war?.id === id ? this.war.body : null;
  }
  pose(people: Puppets) {
    // A real body is drawn after the camera has moved, see `body`.
    if (this.dressed) return;
    const p = this.war?.pose();
    if (!p || this.eye === 'seat') return;
    const b = this.war!.body;
    const team = TEAM[(S.me?.city ?? 0) % 4],
      tube = this.war!.gun.spec.model === 'tube';
    people.put(tube ? 'gunner' : 'soldier', b.x, b.y, b.z, b.a, 1, p, {
      ...{ key: 'me', kind: 'soldier' as const, gun: tube ? ('tube' as const) : ('rifle' as const), blood: 0, team },
    });
  }
  /** Where the headlights of the player shine from, and which way. */
  beam(): { x: number; y: number; z: number; a: number; works?: boolean } | null {
    const m = this.yard?.me.d;
    if (m)
      return m.lights
        ? {
            x: this.yard!.x0 + m.x,
            y: m.y,
            z: this.yard!.z0 + m.z,
            a: m.a + m.bow + (m.kind === 'shovel' ? (m.arm?.yaw ?? 0) : 0),
            works: true,
          }
        : null;
    return this.car && this.dash?.kind !== 'foot' ? this.car : null;
  }
  /** Scanned bodies are there, or on their way: the simple hands are not needed. */
  get bodies() {
    return this.level > 0 && this.v.cast.ready;
  }
  private dressed = false;
  /** The player's own body: whole from behind, without its head from inside. */
  private body() {
    const seat = this.eye === 'seat',
      cast = this.v.cast,
      put = (w: Who, p: { x: number; y: number; z: number; a: number }, sc: number, o: Pose, back = 0) =>
        cast.put(w, p.x - Math.sin(p.a) * back, p.y, p.z - Math.cos(p.a) * back, p.a, sc, o, 0);
    this.dressed = false;
    if (!this.level) return;
    const f = this.war?.foot,
      o = this.war?.pose();
    if (seat && this.war?.blind) {
      // An eye against a lens sees neither hands nor boots.
      this.dressed = true;
      return;
    }
    if (f && o) {
      const b = this.war!.body,
        gun = this.war!.gun.spec.model ?? 'rifle';
      this.dressed = put(
        {
          key: 'me',
          kind: 'soldier',
          gun: seat ? undefined : gun,
          self: seat ? this.war!.grip() : undefined,
          eye: seat ? this.cam.position : undefined,
          pitch: this.war!.p,
          team: TEAM[(S.me?.city ?? 0) % 4],
          blood: Math.max(0, 0.5 - (this.war!.scope.hp / 100) * 0.8),
        },
        b,
        1,
        o,
        seat ? (o.lay ? 0.095 : 0.016) : 0,
      );
    } else if (this.walker && this.dash?.kind === 'foot')
      this.dressed = put(
        { key: 'me', kind: this.kind, self: seat ? true : undefined, eye: seat ? this.cam.position : undefined },
        this.walker,
        1,
        pose(),
        seat ? 0.014 : 0,
      );
    else if (this.yard?.bike?.on) {
      if (!cast.ready) return;
      const b = this.yard.bike,
        d = b.c.driver(),
        // Up on the pegs over the bumps, seated otherwise.
        up = b.b.on < 2 || b.b.bump > 1 ? 0.012 : 0;
      this.dressed = cast.put(
        {
          key: 'me',
          kind: 'builder',
          self: { ...d.hands, feet: d.feet, seen: !seat },
          eye: seat ? this.cam.position : d.eye,
        },
        d.seat.x,
        d.seat.y + up,
        d.seat.z,
        b.b.a,
        1,
        ASTRIDE,
        0,
      );
    } else if (this.yard && !this.yard.empty) {
      if (!cast.ready) return;
      const d = this.yard.me.rig.driver();
      this.dressed = cast.put(
        { key: 'me', kind: 'builder', self: { ...d.hands, seen: !seat }, eye: seat ? this.cam.position : d.eye },
        d.seat.x,
        d.seat.y,
        d.seat.z,
        d.a,
        0.92,
        SEATED,
        0,
      );
    } else if (this.saloon && this.car) {
      if (!cast.ready) return;
      const d = this.saloon.driver();
      this.dressed = cast.put(
        { key: 'me', kind: this.kind, self: { ...d.hands, seen: !seat }, eye: seat ? this.cam.position : d.eye },
        d.seat.x,
        d.seat.y,
        d.seat.z,
        this.car.a,
        1,
        SEATED,
        0,
      );
    }
  }
  /** Middle of the free ground nearest to the centre of the picture: nobody should have to look for it. */
  private ground(): [number, number] {
    const x = Math.round(this.v.target.x),
      z = Math.round(this.v.target.z),
      me = (S.me?.city ?? -1) + 1,
      free = (X: number, Z: number) => {
        let n = 0,
          [low, high] = [1e9, -1e9];
        for (let b = 1 - SITE / 2; b < SITE / 2 - 1; b++)
          for (let a = 1 - SITE / 2; a < SITE / 2 - 1; a++) {
            const i = inMap(X + a, Z + b) ? idx(X + a, Z + b) : -1;
            if (i < 0 || S.at[i] || S.road[i] || S.rail[i] || S.wall[i] || !(isGod() || S.owner[i] === me)) continue;
            const y = this.v.yAt(X + a + 0.5, Z + b + 0.5);
            if (y <= SEA) continue;
            // Nobody opens a site in the middle of a wood when there is a field next to it.
            n += S.tree[i] ? 0.2 : 1;
            if (Math.abs(a) < 3 && Math.abs(b) < 3) [low, high] = [Math.min(low, y), Math.max(high, y)];
          }
        return high - low > HS * 2.5 ? n * 0.6 : n;
      };
    // An empty field a little further beats a garden between two houses.
    for (const enough of [0.6, 0.45, 0.3, 0.12])
      for (let r = 0; r <= 40; r += 3)
        for (let k = 0; k < Math.max(1, r * 2); k++) {
          const a = (k / Math.max(1, r * 2)) * Math.PI * 2,
            X = Math.round(x + Math.sin(a) * r),
            Z = Math.round(z + Math.cos(a) * r);
          if (free(X, Z) >= enough * SITE * SITE) return [X, Z];
        }
    return [x, z];
  }
  /** Opens a building site on the free ground nearest to the centre of the picture. */
  private open(kind: Machine, chore: Chore | null): string {
    const [mx, mz] = chore ? [chore.x, chore.z] : this.ground(),
      [x0, z0] = cornerOf(mx, mz),
      pit = chore?.k === 'pit' ? chore.id : 0,
      at = (x: number, z: number) => idx(x0 + x, z0 + z),
      locked = (x: number, z: number) => {
        if (x < 0 || z < 0 || x >= SITE || z >= SITE) return true;
        const i = at(x, z);
        return (
          !!((S.at[i] && S.at[i] !== pit) || S.rail[i] || S.wall[i] || (S.road[i] && taken(S.span[i]))) ||
          !(isGod() || S.owner[i] === (S.me?.city ?? -1) + 1)
        );
      },
      fits: [number, number, number][] = [];
    const heaped = S.wild.ruins.filter((q) => Duty.whole(q, x0, z0)),
      onStreet = chore?.k === 'street' || chore?.k === 'track',
      [cX, cZ] = chore ? [chore.x - x0, chore.z - z0] : [SITE / 2, SITE / 2];
    for (let z = 1; z < SITE - 1; z++)
      for (let x = 1; x < SITE - 1; x++) {
        const i = at(x, z),
          [X, Z] = [x0 + x, z0 + z];
        if (locked(x, z) || this.v.yAt(X + 0.5, Z + 0.5) <= SEA || (S.at[i] && S.at[i] === pit)) continue;
        if (heaped.some((q) => X >= q.x && Z >= q.y && X < q.x + q.n && Z < q.y + q.n)) continue;
        // In the middle of houses, machines may have to wait in the street.
        if (S.road[i] && !chore) continue;
        fits.push([x, z, Math.hypot(x + 0.5 - cX, z + 0.5 - cZ) + (S.road[i] && !onStreet ? 1.5 : 0)]);
      }
    if (fits.length < (chore ? 2 : 6))
      return 'Pas assez de terrain libre ici : centrez la vue sur un terrain vide de votre ville';
    fits.sort((a, b) => a[2] - b[2]);
    // Start on the edge of the free ground nearest to the middle, facing it.
    const plot = chore ? (S.buildings.get(chore.id)?.n ?? S.wild.ruins.find((q) => q.i === chore.id)?.n ?? 0) : 0,
      job = chore && !onStreet && chore.k !== 'lawn' ? fits.find((f) => f[2] > plot / 2 + 0.9) : fits[0],
      start = (chore ? job : null) ?? fits[Math.min(fits.length - 1, 14)],
      [sx, sz] = [start[0] + 0.5, start[1] + 0.5],
      along = (a: number, b: number) =>
        inMap(x0 + start[0] + a, z0 + start[1] + b) && S.road[at(start[0] + a, start[1] + b)],
      // On a street one starts along it; elsewhere, facing the work.
      heading = !onStreet
        ? Math.atan2(cX - sx, cZ - sz) || 0
        : along(1, 0) || along(-1, 0)
          ? (along(1, 0) ? 1 : -1) * (Math.PI / 2)
          : along(0, 1)
            ? 0
            : Math.PI,
      cells = [...Array(SITE * SITE).keys()]
        .filter((n) => !locked(n % SITE, (n / SITE) | 0))
        .map((n) => at(n % SITE, (n / SITE) | 0)),
      rain = /rain|storm|drizzle/.test(S.weather.kind);
    this.x0 = x0;
    this.z0 = z0;
    // Streets are where their drawing says: a machine rolls on the very tarmac one sees.
    const laid = bare();
    for (const g of this.v.ways.decks) lay(laid, g, x0, z0, (x, y, z) => Math.abs(y - this.v.yAt(x, z)) < 0.12);
    this.soil = new Soil({
      ground: (x, z) => this.v.yAt(x0 + x, z0 + z),
      deck: (x, z) => laid[Math.round(z * FINE) * NODES + Math.round(x * FINE)],
      locked,
      sea: SEA + uni.flood.value * HS,
      wet: rain ? 0.6 : 0.18,
      frost: Math.max(0, Math.min(1, -S.weather.temp / 5)),
      rnd: Math.random,
      // Rock comes close to the surface on the heights, sand near the water.
      rocky: Math.max(0, Math.min(1, (this.v.yAt(x0 + sx, z0 + sz) - SEA) / HS / 9 - 0.15)),
      sandy: Math.max(0.1, 0.75 - (this.v.yAt(x0 + sx, z0 + sz) - SEA) / HS / 4),
    });
    let at0: [number, number, number] = [sx, sz, heading];
    this.fits = fits.map(([x, z]) => [x + 0.5, z + 0.5]);
    this.motor = new Motor(38);
    // A street to build is driven along, from the end that touches the town.
    const line = chore?.line?.map(([x, z]) => [x - x0, z - z0] as [number, number]);
    if (line) {
      const [p, q] = line,
        n = Math.hypot(q[0] - p[0], q[1] - p[1]);
      at0 = [
        p[0] + ((q[0] - p[0]) / n) * 1.15,
        p[1] + ((q[1] - p[1]) / n) * 1.15,
        Math.atan2(q[0] - p[0], q[1] - p[1]),
      ];
    }
    this.yard = new Yard(this.v, this.soil, x0, z0, this.dust, this.pads, this.motor, kind, at0);
    if (line) this.yard.stakeOut(line, true);
    // The right implement already hangs behind the tractor.
    if (chore?.k === 'lawn') this.yard.me.d.couple('mower', this.soil);
    this.duty = new Duty(this.v, this.soil, x0, z0, chore);
    this.yard.dug = this.duty.pit;
    this.duty.stock(
      this.fits.filter(([x, z]) => {
        const d = Math.hypot(x - sx, z - sz);
        return d > 0.9 && d < 2.4 && this.clear(x0 + x, z0 + z);
      }),
    );
    // A lorry to load, and an excavator to load it: the others come when they are called.
    const crew: Machine[] = onStreet
      ? ['roller']
      : chore?.k === 'road'
        ? ['paver', 'roller']
        : chore && !['pit', 'rubble', 'wreck'].includes(chore.k)
          ? []
          : LOADING;
    for (const m of crew) if (this.yard.fleet.length < 3 && m !== kind) this.call(m);
    this.begin({ kind: 'digger', name: NAMES[kind], machine: kind, fleet: MACHINES, cab: this.yard.cab() });
    if (chore) this.dash!.job = { k: chore.k, done: 0 };
    if (kind === 'shovel') this.eye = 'chase';
    this.site = this.v.openSite(this.soil, x0, z0, cells);
    this.yard.site = this.site;
    this.v.scenery?.site(this.site.field, this.site.marks);
    return '';
  }
  /** What this site was opened for. */
  private duty: Duty | null = null;
  /** Free spots of the site, the best first. */
  private fits: [number, number][] = [];
  /** Brings a machine on the site, next to the player's one. False: no room left. */
  private call(k: Machine) {
    const y = this.yard!,
      me = y.me.d,
      s = this.fits
        // Nobody parks where the street will be.
        .filter(([x, z]) => !y.survey?.at(x, z, 0.62))
        .filter(([x, z]) => y.fleet.every((f) => Math.hypot(f.d.x - x, f.d.z - z) > 1.15))
        .filter(([x, z]) => this.clear(this.x0 + x, this.z0 + z))
        .sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.z) - Math.hypot(b[0] - me.x, b[1] - me.z))[0];
    if (!s) return false;
    y.bring(k, [s[0], s[1], Math.atan2(me.x - s[0], me.z - s[1])]);
    return true;
  }
  /** No tree where a machine is parked. */
  private clear(x: number, z: number) {
    const i = idx(Math.floor(x), Math.floor(z));
    return !S.tree[i];
  }
  /** Climbs down from one machine and into another. */
  ride(k: Machine) {
    const y = this.yard;
    if (!y || !this.dash || (y.me.d.kind === k && !y.empty)) return;
    if (!y.fleet.some((f) => f.d.kind === k)) {
      if (!this.call(k)) return toast('Plus de place pour un engin de plus', true);
      toast(`${NAMES[k]} : livraison sur le chantier`);
    }
    y.climb(k);
    this.walker = null;
    this.dash.kind = 'digger';
    this.dash.machine = k;
    this.dash.name = NAMES[k];
    this.fresh = true;
    this.orbit = { a: 0, h: 0 };
    notify();
  }
  /** Takes the place of a resident, where they are now. */
  private live(a: Resident): string {
    const t = S.trips.get(a.id),
      b = S.buildings.get(a.at);
    let x: number, z: number;
    if (t) {
      const p = this.v.whereIs(t);
      [x, z] = [p.x, p.z];
    } else if (b) [x, z] = [b.x + b.n / 2, b.y + b.n / 2];
    else return 'Cette personne est introuvable pour le moment';
    const r = this.nearRoad(x, z);
    if (r < 0) return 'Aucune rue près de cette personne';
    // On the right-hand side of the street, along it.
    const X = cx(r),
      Z = cy(r),
      ew = (inMap(X + 1, Z) && S.road[r + 1]) || (inMap(X - 1, Z) && S.road[r - 1]),
      h = ew ? Math.PI / 2 : 0,
      px = X + 0.5 - Math.cos(h) * 0.13,
      pz = Z + 0.5 + Math.sin(h) * 0.13;
    this.who = a.id;
    this.kind = trade(a);
    this.adult = a.age >= 18;
    if (this.adult) this.car = new Car(px, pz, h);
    else this.walker = new Walker(X + 0.5 - Math.cos(h) * 0.38, Z + 0.5 + Math.sin(h) * 0.38, h);
    if (this.adult) this.motor = new Motor(52);
    this.begin({ kind: this.adult ? 'car' : 'foot', name: a.name });
    // Living somebody's life starts behind their eyes.
    this.eye = 'seat';
    this.settle();
    if (this.car && this.level) {
      const { kind, colour } = this.v.carOf(a.id, px, pz);
      this.saloon = new Saloon(isCar(kind) ? kind : 'sedan', colour);
      this.v.scene.add(this.saloon.group);
      Object.assign(this.car, this.saloon.size);
    }
    return '';
  }
  private nearRoad(x: number, z: number) {
    let best = -1,
      bd = 1e9;
    for (let b = -7; b <= 7; b++)
      for (let a = -7; a <= 7; a++) {
        const X = Math.floor(x) + a,
          Z = Math.floor(z) + b;
        if (!inMap(X, Z) || !S.road[idx(X, Z)]) continue;
        // Troops on parade are no place to start a car: the next street will do.
        let d = Math.hypot(X + 0.5 - x, Z + 0.5 - z);
        for (const u of S.units.values()) if (Math.hypot(u.x - X - 0.5, u.y - Z - 0.5) < 1.3) d += 6;
        if (d < bd) [best, bd] = [idx(X, Z), d];
      }
    return best;
  }
  private begin(d: Pick<Dash, 'kind' | 'name'> & Partial<Dash>) {
    this.since = performance.now();
    this.v.dress(this.level);
    this.held.clear();
    this.eye = 'chase';
    this.orbit = { a: 0, h: 0 };
    this.fresh = true;
    S.follow = 0;
    S.agent = null;
    S.building = null;
    S.panel = '';
    S.tool = null;
    this.dash = {
      speed: 0,
      body: 100,
      load: 0,
      machine: 'shovel',
      cab: null,
      up: 0,
      down: 0,
      cost: 0,
      ripped: 0,
      razed: 0,
      job: null,
      prompt: '',
      eye: 'chase',
      busy: false,
      fleet: [],
      war: null,
      seat: 'foot',
      ...d,
    };
    this.v.hands(true);
    notify();
  }
  /** Out of the car, or back in when it is close enough. */
  step() {
    if (this.yard && this.dash) return this.climbs();
    if (!this.who || !this.dash || !this.adult) return;
    if (this.dash.kind === 'car' && this.car) {
      if (Math.abs(this.car.v) > 0.15) return toast('Arrêtez-vous d’abord', true);
      const c = this.car,
        t = this.streets(),
        // By the door of the driver, or the other one along a wall.
        out = c.wide / 2 + 0.45 / METRES,
        spots = [1, -1].map((s) => [c.x + Math.cos(c.a) * out * s, c.z - Math.sin(c.a) * out * s]),
        [x, z] = spots.find(([a, b]) => !t.solid(a, b)) ?? spots[0];
      c.v = 0;
      this.walker = new Walker(x, z, c.a);
      this.dash.kind = 'foot';
    } else if (this.walker && this.car) {
      if (Math.hypot(this.walker.x - this.car.x, this.walker.z - this.car.z) > 0.32)
        return toast('La voiture est trop loin', true);
      this.walker = null;
      this.dash.kind = 'car';
    }
    this.settle();
    notify();
  }
  /** What the site has become, as the map will show it: earth moved, streets torn open, houses bitten into. */
  private works() {
    const soil = this.soil!,
      rise = soil.rise(DIG),
      share = (v: number) => Math.min(100, Math.round(v * 100)),
      d: [number, number[]][] = [],
      r: [number, number][] = [],
      b: [number, number][] = [];
    for (let n = 0; n < HAND_SITE ** 2; n++) {
      const l = Array.from(rise.subarray(n * DIG * DIG, (n + 1) * DIG * DIG), (v) =>
        Math.max(-DIG_MAX, Math.min(DIG_MAX, Math.round(v / DIG_UNIT))),
      );
      if (l.some(Boolean)) d.push([n, l]);
    }
    soil.broken().forEach((v, n) => {
      if (share(v)) r.push([n, share(v)]);
    });
    for (const [id, q] of this.yard!.wrecks) if (share(q.down)) b.push([id, share(q.down)]);
    // A heap of rubble and a pit have accounts of their own: the map does not keep them twice.
    const own = new Set(this.duty?.kept()),
      pit = this.duty?.pit ?? 0,
      rest = d.filter(([n]) => !own.has(n) && (!pit || S.at[this.cell(n)] !== pit));
    return { d: rest, r, b };
  }
  /** Cell of the map under a cell of the site. */
  private cell(n: number) {
    return idx(this.x0 + (n % HAND_SITE), this.z0 + ((n / HAND_SITE) | 0));
  }
  /** Whatever a machine knocked over stays on the ground, even when the street is drawn again. */
  fell() {
    this.yard?.topple.hide();
  }
  /** Is this cell of the site open ground? What lies on a street or in a house stays out of the accounts. */
  private unbuilt(n: number) {
    const i = this.cell(n);
    return !S.road[i] && !S.at[i] && !S.rail[i] && !S.wall[i];
  }
  /** End of the ride. `keep`: the relief goes to the map, or the resident pushes the nearest door. */
  finish(keep: boolean) {
    const d = this.dash;
    if (!d || d.busy) return;
    if (!keep || this.war) return this.close();
    let c: Extract<Command, { k: 'earth' | 'leave' }>;
    if (this.soil) {
      const w = this.works(),
        o = this.duty?.report(this.yard!.poles) ?? {},
        f = [...this.site!.felled].map((i) => (cy(i) - this.z0) * HAND_SITE + cx(i) - this.x0);
      if (!w.d.some(([n]) => this.unbuilt(n)) && !w.r.length && !w.b.length && !f.length && !Object.keys(o).length) {
        toast('Le relief n’a pas assez changé : la carte reste comme elle était');
        return this.close();
      }
      c = { k: 'earth', x: this.x0, y: this.z0, ...w, f, ...o };
    } else {
      const p = this.walker ?? this.car!;
      c = { k: 'leave', id: this.who, x: Math.floor(p.x), y: Math.floor(p.z) };
    }
    // Hours of digging are not lost to a refusal: the machine stays there until the town hall agrees.
    d.busy = true;
    notify();
    ask(c, (ok) => {
      d.busy = false;
      if (ok && this.dash === d) this.close(true);
      notify();
    });
  }
  /** `kept`: the town hall took note of the works. */
  close(kept = false) {
    const p = this.place();
    this.site?.dispose();
    if (this.yard) this.v.scenery?.site(null);
    this.yard?.dispose(kept);
    this.duty?.dispose();
    this.duty = null;
    this.war?.dispose();
    this.saloon?.dispose();
    this.saloon = null;
    if (document.pointerLockElement) document.exitPointerLock();
    this.motor?.stop();
    if (this.who) S.trips.delete(this.who);
    this.site = this.yard = this.soil = this.car = this.walker = this.motor = this.war = null;
    this.who = 0;
    this.street.clear();
    S.agent = null;
    this.dash = null;
    this.v.hands(false);
    this.v.look(p.x, p.z, 15);
    notify();
  }
  private place() {
    if (this.war) return this.war.body;
    const y = this.yard;
    if (y?.bike?.on) return { x: this.x0 + y.bike.b.x, z: this.z0 + y.bike.b.z };
    const m = y?.empty ? null : y?.me.d;
    if (m) return { x: this.x0 + m.x, z: this.z0 + m.z };
    return this.walker ?? this.car ?? { x: this.v.target.x, z: this.v.target.z };
  }

  // --- Every frame ---
  private axis(a: Pad, b: Pad) {
    const of = (k: Pad) => Math.max(this.held.get(k) ?? 0, this.soft.get(k) ?? 0);
    return of(a) - of(b);
  }
  private pressed(k: Pad) {
    return this.held.has(k) || (this.soft.get(k) ?? 0) > 0.3;
  }
  /** A gamepad plays the same part as the keys, with a lighter touch. */
  private gamepad(dt: number) {
    // Soldiers, gunners and pilots have hands of their own.
    if (this.war) return;
    const p = this.pads,
      d = this.dash!,
      s = this.soft;
    p.poll();
    s.clear();
    if (!p.state) return;
    const both = (v: number, more: Pad, less: Pad) => {
      if (v) s.set(v > 0 ? more : less, Math.abs(v));
    };
    if (p.hit('BACK')) this.swap();
    if (this.yard && p.hit('BACK') === false && this.yard.empty && p.hit('Y')) return this.step();
    if (this.yard && !this.yard.empty) {
      this.yard.buttons();
      // Both sticks hold levers: the cross turns the head.
      const x = +p.held('RIGHT') - +p.held('LEFT'),
        y = +p.held('DOWN') - +p.held('UP');
      if (x || y) this.turn(x * dt * 420, y * dt * -300);
      return;
    }
    const car = d.kind === 'car';
    both(car ? p.axis('rt') - p.axis('lt') : p.axis('ly'), 'go', 'back');
    both(p.axis('lx'), 'right', 'left');
    if (p.held('A') || (d.kind === 'foot' && p.held('L3'))) s.set('tip', 1);
    // About a turn in two seconds with the stick pushed to the end.
    const [rx, ry] = [p.axis('rx') * dt * 900, p.axis('ry') * dt * -650];
    if (rx || ry) this.grabs ? this.head(rx, ry) : this.turn(rx * 0.6, ry * 0.6);
    if (p.hit('Y')) this.step();
    if (car && p.hit('X')) this.motor?.horn(S.opts.volume);
  }
  /** Vehicles around somebody on foot, their own car included, asked once a picture. */
  private parked(): Bulk[] {
    if (this.around.n !== this.frame0) {
      const w = this.walker!;
      this.around = {
        n: this.frame0,
        l: this.v.near(w, -1).map((o) => ({ x: o.x, z: o.z, a: o.a, w: o.wide, l: o.long })),
      };
      const c = this.car;
      if (c) this.around.l.push({ x: c.x, z: c.z, a: c.a, w: c.wide / 2, l: c.long / 2 });
    }
    return this.around.l;
  }
  private around: { n: number; l: Bulk[] } = { n: -1, l: [] };
  /** Number of the picture. */
  private frame0 = 0;
  /** The town as a car or a walker feels it. */
  private streets(): Streets {
    const v = this.v,
      W = S.weather;
    return {
      y: (x, z) => v.yRoad(x, z),
      bulks: this.dash?.kind === 'foot' && this.walker ? this.parked() : undefined,
      paved: (x, z) => inMap(Math.floor(x), Math.floor(z)) && S.road[idx(Math.floor(x), Math.floor(z))] > 0,
      grip: Math.max(
        0.28,
        1 - uni.snow.value * 0.6 - uni.ice.value * 0.3 - (/rain|storm|hail/.test(W.kind) ? 0.22 : 0),
      ),
      // Walls, hedges and trunks as they are drawn; water up to the knees at most.
      solid: (x, z) =>
        v.solids.solid(x, z) ||
        v.solids.wet(x, z) ||
        (!S.road[idx(Math.floor(x), Math.floor(z))] &&
          !S.at[idx(Math.floor(x), Math.floor(z))] &&
          v.yAt(x, z) < SEA - 0.08),
    };
  }
  /** One step of the ride, by slices of a sixtieth of a second whatever the pace of the picture. */
  update(dt: number, sec: number) {
    this.frame0++;
    this.drive(dt, sec);
    if (this.on) this.body();
    if (!this.on || !this.v.scenery) return;
    const p = this.place(),
      c = this.cam.position;
    // Centred a little ahead of the eye: no blade is wasted behind it.
    const f = this.cam.getWorldDirection(this.v3),
      r = this.v.scenery.ahead;
    this.v.scenery.update(
      c.x + f.x * r,
      c.z + f.z * r,
      p,
      // The grass of the site keeps its own marks.
      this.yard ? 0.001 : this.war?.hull ? 0.26 : this.dash?.kind === 'car' ? 0.13 : this.war?.copter ? 0 : 0.032,
    );
  }
  private drive(dt: number, sec: number) {
    const d = this.dash;
    if (!d) return;
    this.left = Math.min(0.12, this.left + dt);
    this.gamepad(dt);
    if (this.dash !== d) return;
    const go = this.axis('go', 'back'),
      turn = this.axis('right', 'left'),
      tip = this.pressed('tip');
    let work = 0,
      rub = 0,
      rev = 0;
    while (this.left >= 1 / 60) {
      this.left -= 1 / 60;
      if (this.war) {
        if (this.war.step(this.streets(), 1 / 60, sec)) continue;
        toast('Votre unité est tombée au combat', true);
        return this.close();
      }
      if (this.yard) {
        this.yard.dim(uni.night.value > 0.3);
        this.yard.run(1 / 60);
        this.knocks();
        if (this.yard.bike?.on) {
          this.yard.spur({ go, turn, brake: tip }, 1 / 60);
          this.thud(this.yard.bike.b);
        } else if (this.yard.empty && this.walker) {
          const inside = this.strolls;
          this.walker.step(
            { go, turn, brake: tip },
            this.land(),
            1 / 60,
            inside ? this.gaze.a : this.bearing(),
            inside,
          );
        }
      } else if (d.kind === 'car' && this.car)
        this.car.step({ go, turn, brake: tip }, this.streets(), 1 / 60, [
          ...this.v.near(this.car, this.who),
          ...this.v.men(this.car.x, this.car.z),
        ]);
      else if (this.walker) {
        const inside = this.strolls;
        this.walker.step(
          { go, turn, brake: tip },
          this.streets(),
          1 / 60,
          inside ? this.gaze.a : this.bearing(),
          inside,
        );
      }
    }
    if (this.war) {
      const w = this.war,
        v = w.hull ? Math.abs(w.hull.v) : w.copter ? Math.hypot(w.copter.vx, w.copter.vz) : (w.foot?.v ?? 0);
      d.war = w.scope;
      d.speed = v * KMH;
      [rev, work, rub] = [
        w.copter ? 0.9 : 0.15 + Math.abs(go) * 0.45,
        w.copter ? 0.5 : Math.abs(go) * 0.8,
        w.copter ? 0.25 : v * 0.5,
      ];
      this.dust.update(sec);
      this.film(dt);
      w.draw(sec, dt, this.cam, this.eye === 'seat');
      if (sec - this.tally > 0.08) {
        this.tally = sec;
        notify();
      }
      d.eye = this.eye;
      this.motor?.set(rev, work, rub, S.opts.sound ? S.opts.volume : 0);
      return;
    }
    if (this.yard && this.site) {
      const y = this.yard,
        m = y.me.d,
        e = m.engine;
      if (this.duty?.step(dt)) toast('Une palette de plus en haut : l’équipe la prend');
      this.site.update(dt, this.cam.position, m.working(), this.eye === 'seat');
      y.draw(this.eye === 'seat', dt);
      d.speed = Math.abs(m.v) * KMH;
      d.load = m.load;
      [rev, work, rub] = [e.rpm / e.spec.rated, m.effort, Math.min(1, m.slip * 0.35 + Math.abs(m.v) * 0.25)];
      const b = y.bike;
      if (b?.on) {
        const v = Math.abs(b.b.v);
        d.speed = v * 3.6;
        [rev, work, rub] = [0.22 + ((v * 0.16) % 1) * 0.6 + b.b.throttle * 0.25, b.b.throttle, b.b.slip * 0.6];
      } else if (y.empty) d.speed = ((this.walker?.v ?? 0) * KMH) / 2;
      if (sec - this.told > 0.12) {
        this.told = sec;
        d.cab = y.empty ? null : y.cab();
        d.prompt = this.offer(y);
        notify();
      }
      if (sec - this.tally > 0.5) {
        this.tally = sec;
        const w = this.works();
        d.up = d.down = 0;
        for (const [n, l] of w.d)
          if (this.unbuilt(n))
            for (const v of l) {
              if (v > 0) d.up += v * DIG_M3;
              else d.down -= v * DIG_M3;
            }
        d.cost = isGod() ? 0 : Math.round((d.up + d.down) * DIG_FUEL);
        d.ripped = w.r.filter(([, v]) => v >= RIPPED * 100).length;
        d.razed = Math.max(0, ...w.b.map(([, v]) => v));
        const p = this.yard.progress;
        if (p && (!d.job || d.job.k === 'road')) {
          const s = roadStep(p),
            was = d.job?.done ?? 0;
          d.job = { k: 'road', done: s.done, tip: s.tip };
          if (was < 0.995 && s.done >= 0.995)
            toast(`${CHORES.road.done}. Terminez le chantier pour la remettre à la ville`);
        } else if (d.job?.k === 'road') d.job = null;
        else if (d.job && this.duty) {
          const was = d.job.done;
          d.job.done = this.duty.progress((w.b.find(([id]) => id === this.duty!.chore?.id)?.[1] ?? 0) / 100);
          if (was < 1 && d.job.done >= 1)
            toast(`${CHORES[d.job.k].done}. Terminez le chantier pour le remettre à la ville`);
        }
        notify();
      }
    } else {
      this.street.step(dt, this.v.people, d.kind === 'foot');
      if (this.car && d.kind === 'car') this.street.run(this.car);
      const c = this.car,
        v = d.kind === 'car' && c ? Math.abs(c.v) : (this.walker?.v ?? 0);
      if (c) this.saloon?.update(c, dt, d.kind === 'car' && (tip || (go < 0 && c.v > 0.02)));
      d.speed = v * KMH;
      d.body = c?.body ?? 100;
      if (c) {
        if (c.bump > 0.05) {
          this.v.jolt(c.bump * 0.05);
          c.bump = 0;
        }
        const off = !this.streets().paved(c.x, c.z);
        if (v > 0.35 && (off || c.skid > 0.3) && Math.random() < 0.5)
          this.dust.puff({
            x: c.x - Math.sin(c.a) * 0.14,
            y: c.y + 0.01,
            z: c.z - Math.cos(c.a) * 0.14,
            vx: 0,
            vy: 0.04,
            vz: 0,
            life: 0.9,
            from: 0.04,
            to: 0.22,
            alpha: 0.35,
            c: off ? [0.6, 0.5, 0.38] : [0.8, 0.8, 0.8],
          });
        // Gears: the engine note climbs, then falls back.
        rev = d.kind === 'car' ? 0.12 + ((v * 1.55) % 1) * 0.6 + Math.min(0.3, v * 0.1) : 0;
        work = d.kind === 'car' ? Math.abs(go) * 0.7 : 0;
        rub = d.kind === 'car' ? c.skid * 0.8 + (off ? v * 0.2 : 0) : 0;
      }
      if (sec - this.tally > 0.15) {
        this.tally = sec;
        notify();
      }
    }
    d.eye = this.eye;
    this.motor?.set(
      rev,
      work,
      rub,
      S.opts.sound && d.kind !== 'foot' && (!this.yard || d.kind === 'bike' || this.yard.me.d.engine.rpm > 40)
        ? S.opts.volume
        : 0,
    );
    this.dust.update(sec);
    this.film(dt);
  }
  /** What the player could climb into from here, with the key that does it. */
  private offer(y: Yard): string {
    const w = this.walker;
    if (!y.empty || !w) return '';
    const q = y.within(w.x - this.x0, w.z - this.z0);
    return q === 'bike' ? 'Prendre la moto' : q ? `Monter : ${NAMES[q.d.kind]}` : '';
  }
  /** Landings and stones under the wheels of the bike; earth thrown behind when it digs. */
  private thud(b: Bike) {
    if (b.bump > 1.2) {
      const k = Math.min(1, b.bump / 7);
      this.thump(260 - k * 120, 0.5 * k + 0.1, 0.14, b);
      this.v.jolt(0.02 * k);
    }
    b.bump = 0;
    const v = Math.abs(b.v),
      s = this.soil!,
      dry = 1 - s.damp(b.x, b.z) * 1.8;
    if (!b.on || (v < 3 && b.slip < 0.25) || Math.random() > 0.2 + b.slip * 0.5 || dry <= 0) return;
    const [x, z] = [b.x - Math.sin(b.a) * 0.07, b.z - Math.cos(b.a) * 0.07],
      n = Math.round(z * FINE) * NODES + Math.round(x * FINE);
    if (s.paved[n] === 1) return;
    this.dust.puff({
      x: this.x0 + x,
      y: s.y(x, z) + 0.015,
      z: this.z0 + z,
      vx: -Math.sin(b.a) * 0.12 * b.slip + (Math.random() - 0.5) * 0.06,
      vy: 0.05 + b.slip * 0.12,
      vz: -Math.cos(b.a) * 0.12 * b.slip + (Math.random() - 0.5) * 0.06,
      life: 0.9 + Math.random() * 0.8,
      from: 0.03,
      to: 0.2 + v * 0.008,
      alpha: 0.28 * dry,
      c: [0.58, 0.47, 0.34],
    });
  }
  /** A sound from a place on the site, fainter with the distance. */
  private thump(f: number, loud: number, length: number, at: { x: number; z: number }) {
    this.yard?.thump(f, loud, length, at);
  }
  /** Stones that land, splashes, walls that give way, trees that hit the ground: seen, heard, felt. */
  private knocks() {
    const s = this.soil!,
      cloud = (
        x: number,
        z: number,
        n: number,
        size: number,
        c: [number, number, number],
        alpha: number,
        up: number,
      ) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.28,
            v = size * (0.5 + Math.random());
          this.dust.puff({
            x: this.x0 + x + Math.sin(a) * size * 0.2,
            y: s.y(x, z) + s.depth(x, z) + 0.015,
            z: this.z0 + z + Math.cos(a) * size * 0.2,
            vx: Math.sin(a) * v,
            vy: up * (0.5 + Math.random() * 0.5),
            vz: Math.cos(a) * v,
            life: 0.5 + Math.random() * 0.8,
            from: size * 0.12,
            to: size * 0.9,
            alpha,
            c,
          });
        }
      };
    for (const k of s.knocks) {
      const big = Math.min(1, k.size);
      if (k.k === 'splash') {
        cloud(k.x, k.z, 4, 0.06 + big * 0.12, [0.72, 0.74, 0.72], 0.4, 0.5);
        this.thump(1100, 0.12 * big, 0.3, k);
        continue;
      }
      const dry = 1 - s.damp(k.x, k.z);
      cloud(k.x, k.z, 3, 0.1 + big * 0.15, [0.55, 0.43, 0.31], 0.3 * dry, 0.06);
      this.thump(k.k === 'wall' ? 240 : 700 - big * 450, 0.35 * big, 0.12 + big * 0.2, k);
    }
    s.knocks.length = 0;
    const fell = this.site!.plants.thuds;
    for (const k of fell) {
      cloud(k.x, k.z, 14, k.size * 0.6, [0.52, 0.45, 0.33], 0.32, 0.12);
      cloud(k.x, k.z, 8, k.size * 0.3, [0.32, 0.38, 0.16], 0.5, 0.4);
      this.thump(190, 0.8, 0.7, k);
      this.v.jolt(0.03);
    }
    fell.length = 0;
  }
  /** Where the player looks, on the ground plan. */
  private bearing() {
    return Math.atan2(this.look.x - this.seat.x, this.look.z - this.seat.z);
  }
  /** The camera follows on a spring, looks further ahead at speed, and never enters a house. */
  private film(dt: number) {
    if (this.war) return this.sight(dt);
    if (this.yard && !this.yard.empty) return this.shoot(dt, this.yard);
    const moto = this.yard?.bike?.on ? this.yard.bike : null;
    const cam = this.cam,
      seat = this.eye === 'seat',
      p = this.place(),
      foot = this.dash!.kind === 'foot',
      who = (
        foot
          ? this.walker!
          : moto
            ? { a: moto.b.a, y: (moto.b.y - 0.587) / METRES, v: moto.b.v / METRES, roll: moto.b.roll }
            : this.car!
      ) as Pick<Car, 'a' | 'y' | 'v' | 'roll'>,
      a = who.a + this.orbit.a,
      sin = Math.sin(a),
      cos = Math.cos(a),
      v = Math.abs(who.v);
    let [far, high, aim] = seat
      ? foot
        ? [-0.014, 0.11, 1]
        : [-0.07, 0.085, 1]
      : foot
        ? [0.3, 0.17, 0.2]
        : moto
          ? [0.36 + v * 0.07, 0.17 + v * 0.02, 0.3 + v * 0.1]
          : [0.5 + v * 0.1, 0.18 + v * 0.025, 0.3 + v * 0.15];
    const y = who.y || this.v.yRoad(p.x, p.z);
    let x = p.x - sin * far,
      z = p.z - cos * far;
    if (!seat) {
      const t = this.land();
      for (let k = 0; k < 7 && t.solid(x, z); k++) {
        far *= 0.78;
        x = p.x - sin * far;
        z = p.z - cos * far;
      }
    }
    high += this.orbit.h * (seat ? 0 : 1.1);
    const floor = this.land().y(x, z) + 0.035,
      k = this.fresh || seat ? 1 : 1 - Math.exp(-dt * 6);
    this.seat.lerp(this.v3.set(x, Math.max(floor, y + high), z), k);
    this.look.lerp(
      this.v3.set(
        p.x + sin * aim,
        y + (seat ? high - 0.02 - this.orbit.h * 0.6 : foot ? 0.1 : moto ? 0.085 : 0.075),
        p.z + cos * aim,
      ),
      this.fresh || seat ? 1 : 1 - Math.exp(-dt * 9),
    );
    this.fresh = false;
    cam.aspect = innerWidth / innerHeight;
    cam.fov = (cam.aspect < 1 ? 74 : 56) + v * 4;
    cam.near = seat ? 0.01 : 0.025;
    this.saloon?.sit(seat && !foot);
    if (seat && this.saloon && !foot) {
      // Behind the wheel, on the left.
      this.seat.copy(this.saloon.driver().eye);
      this.look.set(
        this.seat.x + sin,
        this.seat.y - 0.09 - this.orbit.h * 0.6 - Math.sin(this.car!.pitch) * 0.7,
        this.seat.z + cos,
      );
      cam.near = 0.004;
      cam.fov = cam.aspect < 1 ? 86 : 72;
    }
    if (seat && moto) {
      // Through the visor: the head stays level longer than the bike.
      const q = moto.c.driver();
      this.seat.copy(q.eye);
      this.look.set(q.eye.x + sin, q.eye.y - 0.16 - this.orbit.h * 0.6 - moto.b.pitch * 0.5, q.eye.z + cos);
      cam.near = 0.0045;
      cam.fov = (cam.aspect < 1 ? 84 : 76) + v * 3;
    }
    if (seat && foot) {
      const w = this.walker!,
        up = this.gaze.h,
        flat = Math.cos(up),
        gait = S.opts.bob === false ? 0 : Math.min(1, w.v * 3.4),
        side = Math.sin(w.p) * 0.0008 * gait,
        s = Math.sin(this.gaze.a),
        k = Math.cos(this.gaze.a);
      // Heel to toe: the head sinks at each step and sways from one foot to the other.
      this.seat.set(
        w.x - k * side,
        y + (this.adult ? 1.66 : 1.2) / METRES - Math.abs(Math.cos(w.p)) * 0.0022 * gait,
        w.z + s * side,
      );
      this.look.set(this.seat.x + s * flat, this.seat.y + Math.sin(up), this.seat.z + k * flat);
      cam.near = 0.0045;
      cam.fov = (cam.aspect < 1 ? 84 : 72) + (w.v > 0.3 ? 4 : 0);
    }
    cam.position.copy(this.seat);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.look);
    if (seat && !foot) cam.rotateZ(-who.roll * 0.7);
    else if (moto) cam.rotateZ(-who.roll * 0.12);
    this.tremble();
    this.widen();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.v.target.set(p.x, 1, p.z);
    this.v.yaw = this.v.yawTo = Math.atan2(this.seat.x - this.look.x, this.seat.z - this.look.z);
  }
  /** The eye at a building site: in the cab, it moves with it; outside, it follows on a spring. */
  private shoot(dt: number, y: Yard) {
    const cam = this.cam,
      inside = this.eye === 'seat',
      p = this.place(),
      q = y.eye(inside, this.orbit, this.v3, this.w3),
      snap = this.fresh || inside,
      floor = this.v.yAt(this.v3.x, this.v3.z) + 0.05;
    if (!inside) {
      const g = y.soil,
        [X, Z] = [this.v3.x - y.x0, this.v3.z - y.z0];
      this.v3.y = Math.max(floor, X > 0 && Z > 0 && X < SITE && Z < SITE ? g.y(X, Z) + 0.05 : floor, this.v3.y);
    }
    this.seat.lerp(this.v3, snap ? 1 : 1 - Math.exp(-dt * 5));
    this.look.lerp(this.w3, snap ? 1 : 1 - Math.exp(-dt * 8));
    this.fresh = false;
    cam.aspect = innerWidth / innerHeight;
    cam.fov = q.fov * (cam.aspect < 1 ? 1.24 : 1);
    cam.near = q.near;
    cam.position.copy(this.seat);
    cam.up.copy(q.up);
    cam.lookAt(this.look);
    cam.up.set(0, 1, 0);
    this.tremble();
    this.widen();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.v.target.set(p.x, 1, p.z);
    this.v.yaw = this.v.yawTo = Math.atan2(this.seat.x - this.look.x, this.seat.z - this.look.z);
  }
  /** The angle of view the player prefers, on top of what the seat asks for. */
  private widen() {
    this.cam.fov = Math.max(20, Math.min(110, this.cam.fov + (S.opts.fov ?? 0)));
  }
  /** A blast nearby turns the head by a hair, never the picture upside down. */
  private tremble() {
    const q = Math.min(0.06, this.v.shake * 0.35);
    if (q < 0.002) return;
    this.cam.rotateX((Math.random() - 0.5) * q);
    this.cam.rotateY((Math.random() - 0.5) * q);
    this.cam.rotateZ((Math.random() - 0.5) * q * 0.6);
  }
  /** The eye of a soldier, of a gunner or of a pilot. */
  private sight(dt: number) {
    const w = this.war!,
      cam = this.cam,
      b = w.body,
      d = w.ray();
    w.sight(cam, this.eye === 'seat', dt, Math.min(1, this.left * 60));
    this.fresh = false;
    this.tremble();
    this.widen();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.v.target.set(b.x, 1, b.z);
    this.v.yaw = this.v.yawTo = Math.atan2(-d[0], -d[2]);
  }
  private v3 = new T.Vector3();
  private w3 = new T.Vector3();
  /** The player among the actors of the street: kind, id, place, heading, pitch, lean, walking or not. */
  *actors(): Generator<[number, number, number, number, number, number, number, boolean]> {
    if (!this.who) return;
    const c = this.car,
      w = this.walker;
    if (c && !this.saloon) yield [1, this.who, c.x, c.z, c.a, c.pitch, c.roll, true];
    if (w && this.eye === 'chase' && !this.level) yield [0, this.who, w.x, w.z, w.a, 0, 0, w.v > 0.04];
  }
  /** What traffic has to wait behind. */
  get hurdle(): Bulk[] {
    if (this.yard) {
      const p = this.yard.empty ? this.place() : null;
      return [...this.yard.bulks(), ...(p ? [{ x: p.x, z: p.z, a: 0, w: 0.02, l: 0.03 }] : [])];
    }
    const o = this.war ? (this.war.copter ? null : this.war.body) : this.who ? (this.car ?? this.walker) : null,
      size = this.war?.hull ? [0.12, 0.24] : this.car ? [this.car.wide / 2, this.car.long / 2] : [0.02, 0.02],
      l = o ? [{ x: o.x, z: o.z, a: o.a, w: size[0], l: size[1] }] : [];
    // Out of their car, somebody is still in the way.
    if (this.car && this.walker) l.push({ x: this.walker.x, z: this.walker.z, a: 0, w: 0.02, l: 0.02 });
    return l;
  }
}
