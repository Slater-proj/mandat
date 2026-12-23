/**
 * Hands on the controls: the town seen from a digger, from a car or on foot. The simulation goes on around; it only
 * hears about the result, once the player gives the wheel back.
 */
import { type Command, cx, cy, EARTH, HAND_SITE, idx, inMap, MAP, toSteps } from '@mandat/shared';
import * as T from 'three';
import { Car, KMH, type Streets, Walker } from '../drive/car.ts';
import { ARM, Digger, type Machine } from '../drive/digger.ts';
import { Motor } from '../drive/motor.ts';
import { SITE, Soil } from '../drive/soil.ts';
import { ask, isGod, notify, S, toast } from '../state.ts';
import { Dust } from './dust.ts';
import { uni } from './look.ts';
import { Rig } from './rigs.ts';
import type { Site } from './site.ts';
import type { View } from './view.ts';

/** Height of one step of the map, in the units of the picture. */
const HS = 0.34,
  SEA = 2.55 * HS,
  /** Part of the price a mayor saves by driving: same figure as the server. */
  BY_HAND = 0.4;
export type Eye = 'chase' | 'seat';
export interface Dash {
  kind: 'digger' | 'car' | 'foot';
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
}
type Pad = 'go' | 'back' | 'left' | 'right' | 'up' | 'down' | 'tip' | 'brake';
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
};

export class Pilot {
  readonly cam = new T.PerspectiveCamera(58, 1, 0.02, 150);
  dash: Dash | null = null;
  /** Resident being driven, 0 for none. */
  who = 0;
  private held = new Map<Pad, number>();
  private eye: Eye = 'chase';
  private orbit = { a: 0, h: 0 };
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
      else if (e.code === 'KeyC') this.swap();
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
    this.orbit = { a: 0, h: 0 };
    this.fresh = true;
    notify();
  }
  arm() {
    const d = this.digger;
    if (d?.kind !== 'loader') return;
    d.tool = d.tool === 'front' ? 'arm' : 'front';
    this.orbit.a = 0;
    notify();
  }
  /** The mouse or a finger turns the head. */
  turn(dx: number, dy: number) {
    this.orbit.a -= dx * 0.005;
    this.orbit.h = Math.max(-0.35, Math.min(1.1, this.orbit.h + dy * 0.004));
  }

  // --- Taking and giving back the wheel ---
  /** Opens a building site around the centre of the picture. */
  dig(kind: Machine): string {
    const x0 = Math.max(0, Math.min(MAP - SITE, Math.round(this.v.target.x) - SITE / 2)),
      z0 = Math.max(0, Math.min(MAP - SITE, Math.round(this.v.target.z) - SITE / 2)),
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
      rnd: Math.random,
    });
    this.digger = new Digger(kind, sx, sz, Math.atan2(SITE / 2 - sx, SITE / 2 - sz));
    this.site = this.v.openSite(this.soil, x0, z0, cells);
    this.rig = new Rig(this.digger, this.v.paint);
    this.v.scene.add(this.rig.group);
    this.motor = new Motor(kind === 'dozer' ? 31 : 38);
    this.begin({ kind: 'digger', name: kind === 'dozer' ? 'Bulldozer' : 'Tractopelle', machine: kind });
    return '';
  }
  /** Takes the place of a resident, where they are now. */
  embody(a: { id: number; name: string; age: number; at: number }): string {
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
    this.adult = a.age >= 18;
    if (this.adult) this.car = new Car(px, pz, h);
    else this.walker = new Walker(X + 0.5 - Math.cos(h) * 0.38, Z + 0.5 + Math.sin(h) * 0.38, h);
    if (this.adult) this.motor = new Motor(52);
    this.begin({ kind: this.adult ? 'car' : 'foot', name: a.name });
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
        const d = Math.hypot(X + 0.5 - x, Z + 0.5 - z);
        if (d < bd) [best, bd] = [idx(X, Z), d];
      }
    return best;
  }
  private begin(d: Pick<Dash, 'kind' | 'name'> & { machine?: Machine }) {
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
    this.fresh = true;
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
    if (!keep) return this.close();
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
    this.rig?.dispose();
    this.motor?.stop();
    if (this.who) S.trips.delete(this.who);
    this.site = this.rig = this.soil = this.digger = this.car = this.walker = this.motor = null;
    this.who = 0;
    this.dash = null;
    this.v.hands(false);
    this.v.look(p.x, p.z, 15);
    notify();
  }
  private place() {
    if (this.digger) return { x: this.x0 + this.digger.x, z: this.z0 + this.digger.z };
    return this.walker ?? this.car ?? { x: this.v.target.x, z: this.v.target.z };
  }

  // --- Every frame ---
  private axis(a: Pad, b: Pad) {
    return (this.held.get(a) ?? 0) - (this.held.get(b) ?? 0);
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
        for (let k = 0; k < S.tree[i]; k++) {
          const [a, c] = v.trunk(i, k);
          if ((a - x) ** 2 + (c - z) ** 2 < 0.0025) return true;
        }
        return false;
      },
    };
  }
  /** One step of the ride, by slices of a sixtieth of a second whatever the pace of the picture. */
  update(dt: number, sec: number) {
    const d = this.dash;
    if (!d) return;
    this.left = Math.min(0.12, this.left + dt);
    const go = this.axis('go', 'back'),
      turn = this.axis('right', 'left'),
      tip = this.held.has('tip');
    let work = 0,
      rub = 0,
      rev = 0;
    while (this.left >= 1 / 60) {
      this.left -= 1 / 60;
      if (this.digger && this.soil) this.build(go, turn, tip);
      else if (d.kind === 'car' && this.car)
        this.car.step({ go, turn, brake: tip }, this.streets(), 1 / 60, this.v.near(this.car, this.who));
      else if (this.walker) this.walker.step({ go, turn, brake: tip }, this.streets(), 1 / 60, this.head());
    }
    if (this.digger && this.soil && this.site && this.rig) {
      const m = this.digger;
      this.site.update(dt, this.cam.position);
      this.rig.update(this.x0, this.z0, this.eye === 'seat');
      d.speed = Math.abs(m.v) * KMH * 0.5;
      d.load = m.tool === 'arm' ? m.armLoad / ARM.cap : m.load / m.spec.cap;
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
  private build(go: number, turn: number, tip: boolean) {
    const m = this.digger!,
      s = this.soil!,
      wall = (x: number, z: number) => {
        const X = this.x0 + x,
          Z = this.z0 + z,
          i = idx(Math.min(MAP - 1, Math.floor(X)), Math.min(MAP - 1, Math.floor(Z)));
        return !!(S.at[i] && S.buildings.get(S.at[i])?.type !== 'park') || S.wall[i] > 0 || s.depth(x, z) > 0.34;
      };
    m.step(s, { go, turn, lift: this.axis('up', 'down'), tip }, 1 / 60, wall);
    s.step(1 / 60, /storm/.test(S.weather.kind) ? 0.006 : /rain/.test(S.weather.kind) ? 0.003 : 0);
    if (Math.abs(m.v) > 0.05) {
      const f = Math.sign(m.v) * m.spec.nose * 0.8,
        n = this.site!.knock(m.x + Math.sin(m.a) * f, m.z + Math.cos(m.a) * f, 0.3, m.a + (m.v < 0 ? Math.PI : 0));
      if (n) {
        m.v *= 0.4;
        this.v.jolt(0.02);
      }
    }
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
  /** Where the player looks, on the ground plan. */
  private head() {
    return Math.atan2(this.look.x - this.seat.x, this.look.z - this.seat.z);
  }
  /** The camera follows on a spring, looks further ahead at speed, and never enters a house. */
  private film(dt: number) {
    const cam = this.cam,
      m = this.digger,
      seat = this.eye === 'seat',
      p = this.place(),
      foot = this.dash!.kind === 'foot',
      who = m ?? (foot ? this.walker! : this.car!),
      back = m?.tool === 'arm',
      a = who.a + (back ? Math.PI + m!.swing * 0.55 : 0) + this.orbit.a,
      sin = Math.sin(a),
      cos = Math.cos(a),
      v = m ? 0 : Math.abs((who as Car).v);
    let far: number, high: number, aim: number;
    if (seat)
      [far, high, aim] = m
        ? [back ? 0.02 : -0.05, back ? 0.36 : 0.4, 0.62]
        : foot
          ? [-0.02, 0.155, 1]
          : [-0.1, 0.094, 1];
    else
      [far, high, aim] = m
        ? [back ? 0.75 : 1.35, back ? 0.95 : 0.78, back ? 0.75 : 0.35]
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
        y + (seat ? high - (m ? 0.3 : 0.02) - this.orbit.h * 0.6 : m ? 0.12 : foot ? 0.14 : 0.08),
        p.z + cos * aim,
      ),
      this.fresh || seat ? 1 : 1 - Math.exp(-dt * 9),
    );
    this.fresh = false;
    cam.aspect = innerWidth / innerHeight;
    cam.fov = (cam.aspect < 1 ? 74 : 56) + v * 4;
    cam.near = seat ? 0.012 : 0.04;
    cam.position.copy(this.seat);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.look);
    if (seat && !foot) cam.rotateZ(-(who as Car).roll * 0.7);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.v.target.set(p.x, 1, p.z);
    this.v.yaw = this.v.yawTo = Math.atan2(this.seat.x - this.look.x, this.seat.z - this.look.z);
  }
  private v3 = new T.Vector3();
  /** The player among the actors of the street: kind, id, place, heading, pitch, lean, walking or not. */
  *actors(): Generator<[number, number, number, number, number, number, number, boolean]> {
    if (!this.who) return;
    const c = this.car,
      w = this.walker;
    if (c) yield [1, this.who, c.x, c.z, c.a, c.pitch, c.roll, true];
    if (w && this.eye === 'chase') yield [0, this.who, w.x, w.z, w.a, 0, 0, w.v > 0.04];
  }
  /** What traffic has to wait behind. */
  get hurdle() {
    return this.who ? (this.car ?? this.walker) : null;
  }
}
