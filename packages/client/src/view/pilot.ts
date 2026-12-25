/**
 * Hands on the controls: the town seen from a digger, from a car or on foot. The simulation goes on around; it only
 * hears about the result, once the player gives the wheel back.
 */
import { type Command, cx, cy, EARTH, HAND_SITE, idx, inMap, LEAD, MAP, toSteps, UNITS } from '@mandat/shared';
import * as T from 'three';
import { Car, KMH, type Streets, Walker } from '../drive/car.ts';
import { Digger, MACHINES, type Machine } from '../drive/digger.ts';
import { Pads } from '../drive/input.ts';
import { Motor } from '../drive/motor.ts';
import { type Level, measure, type Power } from '../drive/power.ts';
import { SITE, Soil } from '../drive/soil.ts';
import { ask, isGod, notify, S, toast } from '../state.ts';
import type { Kind, Who } from './cast.ts';
import { Dust } from './dust.ts';
import { Fighter, type Scope } from './fighter.ts';
import { TEAM } from './life.ts';
import { uni } from './look.ts';
import { gait, type Pose, pose, SEATED } from './poses.ts';
import type { Puppets } from './puppets.ts';
import { Rig } from './rigs.ts';
import { Saloon } from './saloon.ts';
import type { Site } from './site.ts';
import type { View } from './view.ts';

/** Height of one step of the map, in the units of the picture. */
const HS = 0.34,
  SEA = 2.55 * HS,
  /** Part of the price a mayor saves by driving: same figure as the server. */
  BY_HAND = 0.4;
export type Eye = 'chase' | 'seat';
export interface Dash {
  kind: 'digger' | 'car' | 'foot' | 'war';
  name: string;
  speed: number;
  body: number;
  load: number;
  tool: 'front' | 'arm';
  machine: Machine;
  up: number;
  down: number;
  cost: number;
  eye: Eye;
  busy: boolean;
  /** Machines on this site. */
  fleet: Machine[];
  war: Scope | null;
  /** Where the seat is: on foot, in a tank, in the air. */
  seat: 'foot' | 'hull' | 'air';
}
export const NAMES: Record<Machine, string> = {
  loader: 'Tractopelle',
  dozer: 'Bulldozer',
  shovel: 'Pelleteuse',
  truck: 'Camion-benne',
  roller: 'Compacteur',
};
const CLOTHES = ['#4f7cac', '#b5523b', '#5f8d5a', '#d8b04a', '#8a5a83', '#e8e4da'],
  mobile = matchMedia('(pointer: coarse)').matches;
type Pad = 'go' | 'back' | 'left' | 'right' | 'up' | 'down' | 'tip' | 'run' | 'fire' | 'aim';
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
  private digger: Digger | null = null;
  private soil: Soil | null = null;
  private site: Site | null = null;
  private rig: Rig | null = null;
  private saloon: Saloon | null = null;
  private fleet: { d: Digger; rig: Rig }[] = [];
  /** At war: a unit led in person. */
  private war: Fighter | null = null;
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
  constructor(private v: View) {
    this.dust = new Dust(v.scene);
    addEventListener('keydown', (e) => {
      if (!this.dash || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '')) return;
      const k = KEYS[e.code];
      if (k) this.held.set(k, 1);
      else if (e.code === 'KeyV' || (e.code === 'KeyC' && !this.war?.foot)) this.swap();
      else if (e.code === 'KeyC' || e.code === 'ControlLeft') this.crouch();
      else if (e.code === 'KeyR') this.war?.reload();
      else if (e.code === 'KeyG') this.grenade();
      else if (/^Digit[1-5]$/.test(e.code)) this.ride(MACHINES[+e.code[5] - 1]);
      else if (e.code === 'KeyX') this.arm();
      else if (e.code === 'KeyF') this.step();
      else if (e.code === 'KeyH') this.motor?.horn(S.opts.volume);
      else return;
      e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      const k = KEYS[e.code];
      if (k) this.held.delete(k);
    });
    addEventListener('blur', () => this.held.clear());
    // At war and on foot, the mouse is the head; at war, it is the trigger too.
    const el = v.canvas,
      button = (n: number): Pad | null => (n === 0 ? 'fire' : n === 2 ? 'aim' : null);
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
      if (this.war && k && document.pointerLockElement === el) this.held.set(k, 1);
    });
    addEventListener('mouseup', (e) => {
      const k = button(e.button);
      if (k) this.held.delete(k);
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
  arm() {
    const d = this.digger;
    if (!d?.arm) return;
    d.tool = d.tool === 'front' ? 'arm' : 'front';
    this.orbit.a = 0;
    notify();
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

  crouch() {
    this.war?.foot?.duck();
  }
  grenade() {
    this.war?.grenade(performance.now() / 1000);
  }
  reload() {
    this.war?.reload();
  }
  /** The picture is too slow: a lighter scenery first. False when nothing is left to give up here. */
  slower(fps: number): boolean {
    if (performance.now() - this.since < 6000) return true;
    if (this.level < 2 || fps > 23) return false;
    this.since = performance.now();
    this.level = (this.level - 1) as Level;
    this.v.dress(this.level);
    toast('Votre machine peine : j’allège le décor');
    return true;
  }
  /** Checks once that this computer can take it, and says so honestly when it cannot. */
  private enter(run: () => string): string {
    const p = measure(mobile),
      deep = S.opts.deep ?? -1;
    this.level = (deep >= 0 ? deep : p.level) as Level;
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

  // --- Taking and giving back the wheel ---
  dig(kind: Machine): string {
    return this.enter(() => this.open(kind));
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
    const w = this.walker;
    if (w && this.eye === 'chase' && this.level) {
      const top = Math.min(1.8, w.v / 0.22);
      people.put(
        this.adult ? 'adult' : 'child',
        w.x,
        w.y,
        w.z,
        w.a,
        1,
        gait(w.p, top),
        CLOTHES[this.who % CLOTHES.length],
      );
    }
    const p = this.war?.pose();
    if (!p || this.eye === 'seat') return;
    const b = this.war!.body;
    people.put(this.war!.k === 'rocket' ? 'gunner' : 'soldier', b.x, b.y, b.z, b.a, 1, p, TEAM[(S.me?.city ?? 0) % 4]);
  }
  /** Where the headlights of the player shine from, and which way. */
  beam(): { x: number; y: number; z: number; a: number } | null {
    const c = this.car ?? this.digger;
    return c && this.dash?.kind !== 'foot' ? c : null;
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
    if (f && o) {
      const b = this.war!.body,
        gun = this.war!.k === 'rocket' ? 'tube' : 'rifle';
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
    else if (this.rig && this.digger) {
      if (!cast.ready) return;
      const d = this.rig.driver();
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
        0.76,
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
        let n = 0;
        for (let b = 1 - SITE / 2; b < SITE / 2 - 1; b++)
          for (let a = 1 - SITE / 2; a < SITE / 2 - 1; a++) {
            const i = inMap(X + a, Z + b) ? idx(X + a, Z + b) : -1;
            if (i < 0 || S.at[i] || S.road[i] || S.rail[i] || S.wall[i] || !(isGod() || S.owner[i] === me)) continue;
            if (this.v.yAt(X + a + 0.5, Z + b + 0.5) > SEA) n++;
          }
        return n;
      };
    // An empty field a little further beats a garden between two houses.
    for (const enough of [0.62, 0.4])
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
  private open(kind: Machine): string {
    const [mx, mz] = this.ground(),
      x0 = Math.max(0, Math.min(MAP - SITE, mx - SITE / 2)),
      z0 = Math.max(0, Math.min(MAP - SITE, mz - SITE / 2)),
      at = (x: number, z: number) => idx(x0 + x, z0 + z),
      locked = (x: number, z: number) => {
        if (x < 0 || z < 0 || x >= SITE || z >= SITE) return true;
        const i = at(x, z);
        return (
          !!(S.at[i] || S.road[i] || S.rail[i] || S.wall[i]) || !(isGod() || S.owner[i] === (S.me?.city ?? -1) + 1)
        );
      },
      fits: [number, number, number][] = [];
    for (let z = 1; z < SITE - 1; z++)
      for (let x = 1; x < SITE - 1; x++)
        if (!locked(x, z) && this.v.yAt(x0 + x + 0.5, z0 + z + 0.5) > SEA)
          fits.push([x, z, Math.hypot(x + 0.5 - SITE / 2, z + 0.5 - SITE / 2)]);
    if (fits.length < 6) return 'Pas assez de terrain libre ici : centrez la vue sur un terrain vide de votre ville';
    fits.sort((a, b) => a[2] - b[2]);
    // Start on the edge of the free ground nearest to the middle, facing it.
    const start = fits[Math.min(fits.length - 1, 14)],
      [sx, sz] = [start[0] + 0.5, start[1] + 0.5],
      cells = [...Array(SITE * SITE).keys()]
        .filter((n) => !locked(n % SITE, (n / SITE) | 0))
        .map((n) => at(n % SITE, (n / SITE) | 0)),
      rain = /rain|storm|drizzle/.test(S.weather.kind);
    this.x0 = x0;
    this.z0 = z0;
    this.soil = new Soil({
      ground: (x, z) => this.v.yAt(x0 + x, z0 + z),
      paved: (x, z) => x >= 0 && z >= 0 && x < SITE && z < SITE && !!(S.road[at(x, z)] || S.rail[at(x, z)]),
      locked,
      sea: SEA + uni.flood.value * HS,
      wet: rain ? 0.6 : 0.18,
      frost: Math.max(0, Math.min(1, -S.weather.temp / 5)),
      rnd: Math.random,
    });
    // The chosen machine first, then the others wherever there is room to park them.
    const spots: [number, number][] = [[sx, sz]];
    for (const m of [kind, ...MACHINES.filter((k) => k !== kind)]) {
      const s =
        m === kind
          ? spots[0]
          : fits
              .map(([x, z]) => [x + 0.5, z + 0.5] as [number, number])
              .find(([x, z]) => spots.every(([a, b]) => Math.hypot(a - x, b - z) > 1.7) && this.clear(x0 + x, z0 + z));
      if (!s) continue;
      if (m !== kind) spots.push(s);
      const d = new Digger(m, s[0], s[1], Math.atan2(SITE / 2 - s[0], SITE / 2 - s[1])),
        rig = new Rig(d);
      if (d.bin) this.soil.bins.push(d.bin);
      this.v.scene.add(rig.group);
      this.fleet.push({ d, rig });
    }
    this.digger = this.fleet[0].d;
    this.rig = this.fleet[0].rig;
    this.motor = new Motor(38);
    this.begin({
      kind: 'digger',
      name: NAMES[kind],
      machine: kind,
      fleet: MACHINES.filter((m) => this.fleet.some((f) => f.d.kind === m)),
    });
    this.site = this.v.openSite(this.soil, x0, z0, cells);
    this.v.scenery?.site(this.site.field);
    return '';
  }
  /** No tree where a machine is parked. */
  private clear(x: number, z: number) {
    const i = idx(Math.floor(x), Math.floor(z));
    return !S.tree[i];
  }
  /** Climbs down from one machine and into another. */
  ride(k: Machine) {
    const f = this.fleet.find((q) => q.d.kind === k);
    if (!f || !this.dash || f.d === this.digger) return;
    this.digger = f.d;
    this.rig = f.rig;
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
      px = X + 0.5 - Math.cos(h) * 0.14,
      pz = Z + 0.5 + Math.sin(h) * 0.14;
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
      this.saloon = new Saloon(a.id);
      this.v.scene.add(this.saloon.group);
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
      tool: 'front',
      machine: 'loader',
      up: 0,
      down: 0,
      cost: 0,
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
    if (!this.who || !this.dash || !this.adult) return;
    if (this.dash.kind === 'car' && this.car) {
      if (Math.abs(this.car.v) > 0.3) return toast('Arrêtez-vous d’abord', true);
      const c = this.car,
        t = this.streets(),
        spots = [1, -1].map((s) => [c.x + Math.cos(c.a) * 0.13 * s, c.z - Math.sin(c.a) * 0.13 * s]),
        [x, z] = spots.find(([a, b]) => !t.solid(a, b)) ?? spots[0];
      c.v = 0;
      this.walker = new Walker(x, z, c.a);
      this.dash.kind = 'foot';
    } else if (this.walker && this.car) {
      if (Math.hypot(this.walker.x - this.car.x, this.walker.z - this.car.z) > 0.45)
        return toast('La voiture est trop loin', true);
      this.walker = null;
      this.dash.kind = 'car';
    }
    this.settle();
    notify();
  }
  /** Change of each cell, in steps of the map, as the server will read it. */
  private steps() {
    return Array.from(this.soil!.rise(), (r) => toSteps(r / HS));
  }
  /** End of the ride. `keep`: the relief goes to the map, or the resident pushes the nearest door. */
  finish(keep: boolean) {
    const d = this.dash;
    if (!d || d.busy) return;
    if (!keep || this.war) return this.close();
    let c: Extract<Command, { k: 'earth' | 'leave' }>;
    if (this.soil) {
      const steps = this.steps(),
        f = [...this.site!.felled].map((i) => (cy(i) - this.z0) * HAND_SITE + cx(i) - this.x0);
      if (!steps.some(Boolean) && !f.length) {
        toast('Le relief n’a pas assez changé : la carte reste comme elle était');
        return this.close();
      }
      c = { k: 'earth', x: this.x0, y: this.z0, d: steps, f };
    } else {
      const p = this.walker ?? this.car!;
      c = { k: 'leave', id: this.who, x: Math.floor(p.x), y: Math.floor(p.z) };
    }
    // Hours of digging are not lost to a refusal: the machine stays there until the town hall agrees.
    d.busy = true;
    notify();
    ask(c, (ok) => {
      d.busy = false;
      // Bare earth stays visible on the map for a while, like any fresh ground.
      if (ok && c.k === 'earth')
        c.d.forEach((v, n) => {
          const i = idx(c.x + (n % HAND_SITE), c.y + ((n / HAND_SITE) | 0));
          if (v && !S.road[i] && !S.at[i]) S.scar[i] = Math.max(S.scar[i], 150);
        });
      if (ok && this.dash === d) this.close();
      notify();
    });
  }
  close() {
    const p = this.place();
    this.site?.dispose();
    for (const f of this.fleet) f.rig.dispose();
    this.fleet = [];
    this.war?.dispose();
    this.saloon?.dispose();
    this.saloon = null;
    if (document.pointerLockElement) document.exitPointerLock();
    this.motor?.stop();
    if (this.who) S.trips.delete(this.who);
    this.site = this.rig = this.soil = this.digger = this.car = this.walker = this.motor = this.war = null;
    this.who = 0;
    this.dash = null;
    this.v.hands(false);
    this.v.look(p.x, p.z, 15);
    notify();
  }
  private place() {
    if (this.war) return this.war.body;
    if (this.digger) return { x: this.x0 + this.digger.x, z: this.z0 + this.digger.z };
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
    if (d.kind === 'digger') return;
    const car = d.kind === 'car';
    both(car ? p.axis('rt') - p.axis('lt') : p.axis('ly'), 'go', 'back');
    both(p.axis('lx'), 'right', 'left');
    if (p.held('A') || (d.kind === 'foot' && p.held('L3'))) s.set('tip', 1);
    // About a turn in two seconds with the stick pushed to the end.
    const [rx, ry] = [p.axis('rx') * dt * 900, p.axis('ry') * dt * -650];
    if (rx || ry) this.grabs ? this.head(rx, ry) : this.turn(rx * 0.6, ry * 0.6);
    if (this.war) {
      if (p.held('L3')) s.set('run', 1);
      if (p.axis('rt') > 0.3) s.set('fire', 1);
      if (p.axis('lt') > 0.3) s.set('aim', 1);
      both((p.held('RB') ? 1 : 0) - (p.held('LB') ? 1 : 0), 'up', 'down');
      if (p.hit('B')) this.crouch();
      if (p.hit('X')) this.reload();
      if (p.hit('RB') && this.war.foot) this.grenade();
    } else {
      if (p.hit('Y')) this.step();
      if (car && p.hit('X')) this.motor?.horn(S.opts.volume);
    }
  }
  /** The town as a car or a walker feels it. */
  private streets(): Streets {
    const v = this.v,
      W = S.weather;
    return {
      y: (x, z) => v.yRoad(x, z),
      paved: (x, z) => inMap(Math.floor(x), Math.floor(z)) && S.road[idx(Math.floor(x), Math.floor(z))] > 0,
      grip: Math.max(
        0.28,
        1 - uni.snow.value * 0.6 - uni.ice.value * 0.3 - (/rain|storm|hail/.test(W.kind) ? 0.22 : 0),
      ),
      solid: (x, z) => {
        const X = Math.floor(x),
          Z = Math.floor(z);
        if (!inMap(X, Z) || x < 0.4 || z < 0.4 || x > MAP - 0.4 || z > MAP - 0.4) return true;
        const i = idx(X, Z),
          b = S.at[i] ? S.buildings.get(S.at[i]) : undefined,
          e = 0.09;
        if (b && b.type !== 'park') return x > b.x + e && x < b.x + b.n - e && z > b.y + e && z < b.y + b.n - e;
        if (S.road[i]) return false;
        if (S.wall[i]) return true;
        if (v.yAt(x, z) < SEA - 0.08) return true;
        for (let k = 0, n = v.stems(i); k < n; k++) {
          const [a, c] = v.trunk(i, k);
          if ((a - x) ** 2 + (c - z) ** 2 < 0.0025) return true;
        }
        return false;
      },
    };
  }
  /** One step of the ride, by slices of a sixtieth of a second whatever the pace of the picture. */
  update(dt: number, sec: number) {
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
      this.digger ? 0.24 : this.war?.hull ? 0.26 : this.dash?.kind === 'car' ? 0.13 : this.war?.copter ? 0 : 0.045,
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
        if (this.fight(sec)) continue;
        toast('Votre unité est tombée au combat', true);
        return this.close();
      }
      if (this.digger && this.soil) this.build(go, turn, tip);
      else if (d.kind === 'car' && this.car)
        this.car.step({ go, turn, brake: tip }, this.streets(), 1 / 60, this.v.near(this.car, this.who));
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
    if (this.digger && this.soil && this.site && this.rig) {
      const m = this.digger;
      this.site.update(dt, this.cam.position, m.working());
      for (const f of this.fleet)
        f.rig.update(this.x0, this.z0, f.d === m && this.eye === 'seat', f.d !== m, this.dressed);
      d.speed = Math.abs(m.v) * KMH * 0.5;
      d.load = m.tool === 'arm' ? m.armLoad / m.arm!.cap : m.spec.cap ? Math.max(m.load, m.push) / m.spec.cap : 0;
      d.tool = m.tool;
      [rev, work, rub] = [m.effort * 0.8, m.effort, Math.min(1, m.slip + (m.v > 0.05 && m.load ? 0.3 : 0))];
      if (sec - this.tally > 0.5) {
        this.tally = sec;
        const l = this.steps();
        d.up = l.reduce((s, q) => s + Math.max(0, q), 0);
        d.down = l.reduce((s, q) => s - Math.min(0, q), 0);
        d.cost = Math.round(
          (d.down * EARTH.dig + Math.min(d.up, d.down) * EARTH.reuse + Math.max(0, d.up - d.down) * EARTH.fill) *
            BY_HAND,
        );
        notify();
      }
    } else {
      const c = this.car,
        v = d.kind === 'car' && c ? Math.abs(c.v) : (this.walker?.v ?? 0);
      if (c) this.saloon?.update(c, dt, d.kind === 'car' && (tip || (go < 0 && c.v > 0.05)));
      d.speed = d.kind === 'car' ? v * KMH : (v * KMH) / 2;
      d.body = c?.body ?? 100;
      if (c) {
        if (c.bump > 0.05) {
          this.v.jolt(c.bump * 0.05);
          c.bump = 0;
        }
        const off = !this.streets().paved(c.x, c.z);
        if (v > 0.5 && (off || c.skid > 0.3) && Math.random() < 0.5)
          this.dust.puff({
            x: c.x - Math.sin(c.a) * 0.12,
            y: c.y + 0.01,
            z: c.z - Math.cos(c.a) * 0.12,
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
        rev = d.kind === 'car' ? 0.12 + ((v * 1.15) % 1) * 0.6 + Math.min(0.3, v * 0.1) : 0;
        work = d.kind === 'car' ? Math.abs(go) * 0.7 : 0;
        rub = d.kind === 'car' ? c.skid * 0.8 + (off ? v * 0.2 : 0) : 0;
      }
      if (sec - this.tally > 0.15) {
        this.tally = sec;
        notify();
      }
    }
    d.eye = this.eye;
    this.motor?.set(rev, work, rub, S.opts.sound && d.kind !== 'foot' ? S.opts.volume : 0);
    this.dust.update(sec);
    this.film(dt);
  }
  private fight(sec: number) {
    return this.war!.step(
      {
        go: this.axis('go', 'back'),
        turn: this.axis('right', 'left'),
        up: this.axis('up', 'down'),
        run: this.pressed('run'),
        jump: this.pressed('tip'),
        fire: this.pressed('fire'),
        aim: this.pressed('aim'),
      },
      this.streets(),
      1 / 60,
      sec,
    );
  }
  private build(go: number, turn: number, tip: boolean) {
    const m = this.digger!,
      s = this.soil!,
      wall = (x: number, z: number) => {
        const X = this.x0 + x,
          Z = this.z0 + z,
          i = idx(Math.min(MAP - 1, Math.floor(X)), Math.min(MAP - 1, Math.floor(Z)));
        return !!(S.at[i] && S.buildings.get(S.at[i])?.type !== 'park') || S.wall[i] > 0 || s.depth(x, z) > 0.34;
      },
      // Machines do not drive through each other.
      busy = (x: number, z: number) =>
        wall(x, z) || this.fleet.some((f) => f.d !== m && Math.hypot(f.d.x - x, f.d.z - z) < 0.42);
    m.step(s, { go, turn, lift: this.axis('up', 'down'), tip }, 1 / 60, busy);
    for (const f of this.fleet) if (f.d !== m) f.d.step(s, { go: 0, turn: 0, lift: 0, tip: false }, 1 / 60, wall);
    s.step(1 / 60, /storm/.test(S.weather.kind) ? 0.006 : /rain/.test(S.weather.kind) ? 0.003 : 0);
    // Plants feel the machine; a tree does not give way without a jolt.
    const bed = m.spec,
      down = this.site!.plants.step(1 / 60, {
        x: m.x,
        z: m.z,
        a: m.a,
        v: m.v,
        half: Math.max(bed.track / 2 + 0.05, bed.wide),
        nose: bed.nose,
        tail: bed.base / 2 + 0.08,
      });
    if (down) {
      m.v *= 0.4 ** Math.min(2, down);
      this.v.jolt(0.02);
      this.thump(260, 0.3, 0.5, m);
    }
    this.knocks();
    // Exhaust, then dust where dry earth is moved.
    if (Math.random() < 0.06 + m.effort * 0.22) {
      const k = m.kind === 'dozer' ? 0.15 : 0.24;
      this.dust.puff({
        x: this.x0 + m.x + Math.sin(m.a) * k,
        y: m.y + 0.38,
        z: this.z0 + m.z + Math.cos(m.a) * k,
        vx: 0,
        vy: 0.28,
        vz: 0,
        life: 1.3,
        from: 0.03,
        to: 0.24,
        alpha: 0.12 + m.effort * 0.3,
        c: [0.25, 0.24, 0.23],
      });
    }
    if (s.clods.length && Math.random() < 0.25) {
      const c = s.clods[(Math.random() * s.clods.length) | 0],
        dry = 1 - s.damp(c.x, c.z);
      this.dust.puff({
        x: this.x0 + c.x,
        y: s.y(c.x, c.z) + 0.03,
        z: this.z0 + c.z,
        vx: Math.random() * 0.2 - 0.1,
        vy: 0.05,
        vz: Math.random() * 0.2 - 0.1,
        life: 1.1,
        from: 0.05,
        to: 0.3,
        alpha: 0.32 * dry,
        c: [0.55, 0.42, 0.3],
      });
    }
  }
  /** A sound from a place on the site, fainter with the distance. */
  private thump(f: number, loud: number, length: number, at: { x: number; z: number }) {
    const c = this.cam.position,
      d = Math.hypot(this.x0 + at.x - c.x, this.z0 + at.z - c.z);
    if (S.opts.sound) this.motor?.thump(f, (loud * S.opts.volume) / (1 + d * d * 0.5), length);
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
    const cam = this.cam,
      m = this.digger,
      seat = this.eye === 'seat',
      p = this.place(),
      foot = this.dash!.kind === 'foot',
      who = m ?? (foot ? this.walker! : this.car!),
      arm = m?.tool === 'arm',
      // The arm of the backhoe works behind the machine, that of the excavator in front.
      back = arm && m!.kind === 'loader',
      big = arm && m!.kind === 'shovel',
      a = who.a + (arm ? m!.arm!.back + m!.swing * (big ? 1 : 0.55) : 0) + this.orbit.a,
      sin = Math.sin(a),
      cos = Math.cos(a),
      v = m ? 0 : Math.abs((who as Car).v);
    let far: number, high: number, aim: number;
    if (seat)
      [far, high, aim] = m
        ? [
            back ? 0.02 : big ? -0.04 : m.kind === 'truck' ? -0.2 : -0.05,
            back ? 0.36 : m.kind === 'truck' ? 0.33 : 0.36,
            big ? 1 : 0.62,
          ]
        : foot
          ? [-0.02, 0.155, 1]
          : [-0.1, 0.094, 1];
    else
      [far, high, aim] = m
        ? [back ? 0.75 : big ? 1.25 : 1.35, back ? 0.95 : big ? 1.0 : 0.78, back ? 0.75 : big ? 0.7 : 0.35]
        : foot
          ? [0.5, 0.27, 0.25]
          : [0.62 + v * 0.09, 0.27 + v * 0.02, 0.35 + v * 0.12];
    const y = who.y || this.v.yRoad(p.x, p.z);
    let x = p.x - sin * far,
      z = p.z - cos * far;
    if (!seat) {
      const t = this.streets();
      for (let k = 0; k < 7 && !m && t.solid(x, z); k++) {
        far *= 0.78;
        x = p.x - sin * far;
        z = p.z - cos * far;
      }
    }
    high += this.orbit.h * (seat ? 0 : 1.1);
    const floor = this.v.yAt(x, z) + 0.07,
      k = this.fresh || seat ? 1 : 1 - Math.exp(-dt * 6);
    this.seat.lerp(this.v3.set(x, Math.max(floor, y + high), z), k);
    this.look.lerp(
      this.v3.set(
        p.x + sin * aim,
        y +
          (seat
            ? high - (m?.kind === 'truck' ? 0.12 : m ? 0.3 : 0.02) - this.orbit.h * 0.6
            : m
              ? 0.12
              : foot
                ? 0.14
                : 0.08),
        p.z + cos * aim,
      ),
      this.fresh || seat ? 1 : 1 - Math.exp(-dt * 9),
    );
    this.fresh = false;
    cam.aspect = innerWidth / innerHeight;
    cam.fov = (cam.aspect < 1 ? 74 : 56) + v * 4;
    cam.near = seat ? 0.012 : 0.04;
    if (seat && this.saloon && !foot) {
      // Behind the wheel, on the left.
      const c = this.car!,
        s = Math.sin(c.a),
        k = Math.cos(c.a);
      this.seat.set(c.x + k * 0.0266 - s * 0.03, y + 0.103, c.z - s * 0.0266 - k * 0.03);
      this.look.set(this.seat.x + sin, this.seat.y - 0.1 - this.orbit.h * 0.6, this.seat.z + cos);
      cam.near = 0.006;
      cam.fov = cam.aspect < 1 ? 84 : 70;
    }
    if (seat && m) {
      // In the cab, at the height of the driver's eyes; the mouse turns the head.
      const d = this.rig!.driver(),
        way = d.a + this.orbit.a,
        // The work is at the foot of an excavator, further ahead of the others.
        down = (m.tool === 'arm' ? -0.42 : m.kind === 'truck' ? -0.2 : -0.36) - this.orbit.h * 0.9;
      this.seat.copy(d.eye);
      this.look.set(this.seat.x + Math.sin(way), this.seat.y + down, this.seat.z + Math.cos(way));
      cam.near = 0.006;
      cam.fov = cam.aspect < 1 ? 88 : 76;
    }
    if (seat && foot) {
      const w = this.walker!,
        up = this.gaze.h,
        flat = Math.cos(up),
        gait = S.opts.bob === false ? 0 : Math.min(1, w.v * 2.4),
        side = Math.sin(w.p) * 0.0011 * gait,
        s = Math.sin(this.gaze.a),
        k = Math.cos(this.gaze.a);
      // Heel to toe: the head sinks at each step and sways from one foot to the other.
      this.seat.set(
        w.x - k * side,
        y + (this.adult ? 0.168 : 0.125) - Math.abs(Math.cos(w.p)) * 0.003 * gait,
        w.z + s * side,
      );
      this.look.set(this.seat.x + s * flat, this.seat.y + Math.sin(up), this.seat.z + k * flat);
      cam.near = 0.006;
      cam.fov = (cam.aspect < 1 ? 84 : 72) + (w.v > 0.45 ? 4 : 0);
    }
    cam.position.copy(this.seat);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.look);
    if (seat && !foot) cam.rotateZ(-(who as Car).roll * 0.7);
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
      d = w.ray(),
      seat = this.eye === 'seat',
      k = w.aiming,
      sx = -Math.cos(w.a),
      sz = Math.sin(w.a);
    let wide = 68;
    if (w.foot && seat) {
      const f = w.foot,
        bob = f.aloft || f.low === 2 ? 0 : Math.abs(Math.cos(f.p)) * Math.min(1, f.v * 2.4) * 0.0035 * (1 - k * 0.7);
      this.seat.set(b.x + sx * Math.sin(f.p) * 0.0012, b.y + f.eye - bob, b.z + sz * Math.sin(f.p) * 0.0012);
      wide = 72 - k * 34 + (f.v > 0.45 ? 5 : 0);
    } else if (w.foot) {
      const far = this.free(b, w.foot.eye + 0.06, d, 0.52 - k * 0.24);
      this.seat.set(b.x - d[0] * far + sx * 0.07, b.y + w.foot.eye + 0.055 - d[1] * far, b.z - d[2] * far + sz * 0.07);
      wide = 62 - k * 18;
    } else if (w.hull) {
      const far = this.free(b, 0.42, d, seat ? 0 : 1.15 - k * 0.3);
      if (seat) this.seat.set(b.x + d[0] * 0.12 + sx * 0.05, b.y + 0.27, b.z + d[2] * 0.12 + sz * 0.05);
      else this.seat.set(b.x - d[0] * far, b.y + 0.44 - d[1] * far, b.z - d[2] * far);
      wide = seat ? 46 - k * 30 : 58 - k * 28;
    } else {
      const c = w.copter!;
      if (seat) this.seat.set(b.x + Math.sin(c.a) * 0.21, b.y + 0.075, b.z + Math.cos(c.a) * 0.21);
      else this.seat.set(b.x - d[0] * 1.5, b.y + 0.42 - d[1] * 1.5, b.z - d[2] * 1.5);
      wide = 64 - k * 30;
    }
    const g = this.v.yAt(this.seat.x, this.seat.z) + 0.03;
    if (this.seat.y < g) this.seat.y = g;
    cam.aspect = innerWidth / innerHeight;
    const want = wide * (cam.aspect < 1 ? 1.2 : 1);
    cam.fov += (want - cam.fov) * (this.fresh ? 1 : 1 - Math.exp(-dt * 14));
    this.fresh = false;
    cam.near = w.foot && seat ? 0.006 : 0.02;
    cam.position.copy(this.seat);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.seat.x + d[0], this.seat.y + d[1], this.seat.z + d[2]);
    if (w.copter && seat) cam.rotateZ(-w.copter.roll);
    this.tremble();
    this.widen();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.v.target.set(b.x, 1, b.z);
    this.v.yaw = this.v.yawTo = Math.atan2(-d[0], -d[2]);
  }
  /** How far back the camera can go without entering a house. */
  private free(b: { x: number; z: number }, up: number, d: [number, number, number], far: number) {
    const t = this.streets();
    for (let k = far; k > 0.12; k *= 0.82) if (up < 0 || !t.solid(b.x - d[0] * k, b.z - d[2] * k)) return k;
    return Math.min(far, 0.12);
  }
  private v3 = new T.Vector3();
  /** The player among the actors of the street: kind, id, place, heading, pitch, lean, walking or not. */
  *actors(): Generator<[number, number, number, number, number, number, number, boolean]> {
    if (!this.who) return;
    const c = this.car,
      w = this.walker;
    if (c && !this.saloon) yield [1, this.who, c.x, c.z, c.a, c.pitch, c.roll, true];
    if (w && this.eye === 'chase' && !this.level) yield [0, this.who, w.x, w.z, w.a, 0, 0, w.v > 0.04];
  }
  /** What traffic has to wait behind. */
  get hurdle() {
    if (this.war) return this.war.copter ? null : this.war.body;
    return this.who ? (this.car ?? this.walker) : null;
  }
}
