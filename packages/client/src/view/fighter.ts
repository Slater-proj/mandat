/**
 * The player at war: eyes, hands and weapons of a soldier, turret of a tank, nose of a helicopter. What they do is drawn
 * at once; what it changes is asked to the server, a few times per second, and only its answer lights the hit marker.
 */
import { type Command, type FxDTO, idx, inMap, MAP, MEN, UNITS } from '@mandat/shared';
import * as T from 'three';
import {
  GUNS,
  Gun,
  type GunKey,
  type Hold,
  KITS,
  type Kit,
  type Lungs,
  lungs,
  MODES,
  ROLES,
  sway,
  TURRETS,
} from '../drive/arsenal.ts';
import {
  blastAt,
  cracks,
  fly,
  G,
  launch,
  M,
  type Matter,
  type Meet,
  type Missile,
  type Round,
  SOUND,
  steer,
  type Thrown,
  toss,
  type V3,
  worth,
  zoneOf,
} from '../drive/ballistics.ts';
import { bang, deafen, type Sound } from '../drive/bang.ts';
import type { Streets } from '../drive/car.ts';
import { type Act, Hands } from '../drive/hands.ts';
import { type Block, Copter, HULLS, Hull, hits, type Terrain, Trooper } from '../drive/trooper.ts';
import { ask, cmd, S, toast, type UnitView } from '../state.ts';
import { Armour, Chopper } from './arms.ts';
import type { Dust } from './dust.ts';
import { uni } from './look.ts';
import { type Struck, Works } from './parapets.ts';
import { gait, kneel, march, type Pose, prone } from './poses.ts';
import { Shots } from './shots.ts';
import { type Bulk, bulkRay, MAN } from './solids.ts';
import type { View } from './view.ts';
import { type Held, held, LAYOUT, trinket } from './weapons.ts';

const SEA = 2.55 * 0.34;
/** What the head-up display shows. */
export interface Scope {
  hp: number;
  men: number;
  gun: string;
  left: number;
  clip: number;
  /** Rounds in the pouches. */
  stock: number;
  mode: string;
  /** 0 to 1 while reloading, or while the hands do something else: `task` says what. */
  loading: number;
  task: string;
  low: number;
  breath: number;
  /** Held breath, 0 to 1. */
  air: number;
  aim: boolean;
  /** What the eye looks through. */
  lens: '' | 'scope' | 'tube' | 'gunner' | 'glass';
  /** Metres to what is in the middle of the picture. */
  range: number;
  /** Half-width of the crosshair, in pixels. */
  open: number;
  /** Where the barrel really points, on the screen. */
  mark: [number, number] | null;
  hit: number;
  hurt: number;
  /** Where the last shots came from, against the direction of the eye, and when. */
  from: { a: number; t: number }[];
  nade: number;
  /** Seconds the grenade in the hand still has, 0 without one. */
  cook: number;
  fog: number;
  aid: number;
  rest: boolean;
  cover: boolean;
  climb: string;
  war: boolean;
  stress: number;
  help: boolean;
  kit: Kit | null;
  kits: Kit[];
  /** Order wheel: sector under the hand, -1 for none. */
  radio: number | null;
  squad: number;
  /** Radar: right and front, in cells; `f`: enemy. */
  dots: { x: number; y: number; f: boolean }[];
}
/** Orders on the radio, clockwise from the top. */
export const RADIO = [
  ['Feu à volonté', 'escouade'],
  ['Clouez-les au sol', 'escouade'],
  ['Cessez le feu', 'escouade'],
  ['Suivez-moi', 'renforts'],
  ['Attaquez là', 'renforts'],
  ['Tenez la position', 'renforts'],
  ['Occupez ce bâtiment', 'renforts'],
] as const;
interface Shell {
  p: V3;
  /** m/s. */
  v: V3;
  kind: 'arrow' | 'blast' | 'lob' | 'missile';
  t: number;
  guided?: Missile;
}
type Mark = ReturnType<View['targets']> extends Generator<infer Q> ? Q : never;
interface Found extends Meet {
  foe?: number;
  at?: number;
  mark?: Mark;
  work?: Struck['work'];
}
/** Seconds a hand grenade burns, and between two throws the server counts. */
const FUSE = 4,
  AGAIN = 4.6,
  VEIL = 38,
  DRESS = 13;
type Job = { k: 'aid' | 'build' | 'melee' | 'throw' | 'veil'; t: number; long: number; done?: boolean };
const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b)),
  ease = (dt: number, k: number) => 1 - Math.exp(-dt * k),
  mix = (a: number, b: number, k: number) => a + (b - a) * k;

export class Fighter {
  readonly foot: Trooper | null = null;
  readonly hull: Hull | null = null;
  readonly copter: Copter | null = null;
  readonly hands: Hands;
  guns: Gun[] = [];
  private pick = 0;
  /** Where the player looks. */
  a: number;
  p = 0;
  aiming = 0;
  scope: Scope;
  private kit: Kit | null = null;
  private nades = 0;
  private fogs = 0;
  private aids = 0;
  private arms: Held | null = null;
  private things = new Map<string, T.Group>();
  private armour: Armour | null = null;
  private chopper: Chopper | null = null;
  private shots: Shots;
  private works: Works;
  private rounds: Round[] = [];
  private shells: Shell[] = [];
  private thrown: Thrown[] = [];
  private bulks: Bulk[] = [];
  private pending = new Map<string, { foe?: number; at?: number; small?: boolean; n: number }>();
  private said = 0;
  private hp = 100;
  private nadeAt = -99;
  private fogAt = -99;
  private aidAt = -99;
  private safe = 99;
  private cook = 0;
  private job: Job | null = null;
  private lung: Lungs = { breath: 1, air: 5, holding: false };
  private rest = false;
  private glass = false;
  private stress = 0;
  private now = 0;
  private wheel: [number, number] | null = null;
  private band = new Set<number>();
  private banded = 0;
  private inert = { x: 0, y: 0 };
  /** Barrel against the eye: breath, pulse and recoil. */
  private off: [number, number] = [0, 0];
  private was = { x: 0, y: 0, z: 0, eye: 0.17, lean: 0, dip: 0 };
  /** What the turret is asked to point at. */
  private spot: V3 | null = null;
  private range = 0;
  private late: { t: number; run: () => void }[] = [];
  private eyeAt = new T.Vector3();
  private fresh = true;
  private v3 = new T.Vector3();
  private terrain: Terrain | null = null;
  constructor(
    private v: View,
    dust: Dust,
    readonly id: number,
    readonly k: UnitView['k'],
    u: UnitView,
    team: string,
  ) {
    this.a = u.a;
    this.hp = u.h;
    this.shots = new Shots(v.scene, dust);
    this.works = new Works(v.scene, v.land, (x, z) => v.yAt(x, z) + 0.01);
    const skin = UNITS[k].skin;
    this.hands = new Hands(skin === 'foot' ? 'foot' : k === 'heli' ? 'air' : 'hull');
    if (skin === 'foot') {
      const [x, z] = this.free(u.X, u.Z);
      this.kit = ROLES[k]?.[0] ?? 'rifleman';
      this.foot = new Trooper(x, z, u.a, KITS[this.kit].load);
      this.equip(this.kit);
    } else {
      this.guns = (TURRETS[k] ?? ['twin']).map((g) => new Gun(GUNS[g as GunKey]));
      if (k === 'heli') {
        // Taken in hand as it leaves, it is already above whatever stands there.
        const over = v.landing(u.X, u.Z) ? 0 : v.clearance(u.X, u.Z);
        this.copter = new Copter(u.X, Math.max(u.Y, v.yAt(u.X, u.Z) + 0.08 + over), u.Z, u.a);
        this.chopper = new Chopper(team);
        v.scene.add(this.chopper.group);
      } else {
        this.armour = new Armour(k, team);
        const s = this.armour.size;
        this.hull = new Hull(u.X, u.Z, u.a, { ...(HULLS[k] ?? HULLS.tank), long: 2.6 * M * s, wide: 1.4 * M * s });
        v.scene.add(this.armour.group);
      }
    }
    const b = this.body;
    Object.assign(this.was, { x: b.x, y: b.y, z: b.z });
    this.scope = {
      hp: u.h,
      men: 0,
      gun: '',
      left: 0,
      clip: 0,
      stock: 0,
      mode: '',
      loading: 0,
      task: '',
      low: 0,
      breath: 1,
      air: 1,
      aim: false,
      lens: '',
      range: 0,
      open: 8,
      mark: null,
      hit: 0,
      hurt: 0,
      from: [],
      nade: 0,
      cook: 0,
      fog: 0,
      aid: 0,
      rest: false,
      cover: false,
      climb: '',
      war: false,
      stress: 0,
      help: false,
      kit: this.kit,
      kits: ROLES[k] ?? [],
      radio: null,
      squad: 1,
      dots: [],
    };
  }
  get gun() {
    return this.guns[this.pick];
  }
  get body() {
    const b = this.foot ?? this.hull ?? this.copter!;
    return { x: b.x, y: b.y, z: b.z, a: this.foot ? this.a : b.a };
  }
  /** The eye is behind a lens: neither weapon nor hands are seen. */
  get blind() {
    return this.scope.lens !== '';
  }
  /** Nearest place that is not inside something. */
  private free(x: number, z: number): [number, number] {
    for (let r = 0; r < 1.6; r += 0.06)
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * 6.283,
          [X, Z] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
        if (ROOM.every(([p, q]) => !this.v.solids.solid(X + p * 0.4 * M, Z + q * 0.4 * M))) return [X, Z];
      }
    return [x, z];
  }
  /** Weapons, grenades and dressings of a trade. */
  equip(k: Kit) {
    const s = KITS[k];
    this.kit = k;
    this.guns = s.guns.map((g) => new Gun(GUNS[g]));
    this.pick = 0;
    this.nades = s.nades;
    this.fogs = s.fogs;
    this.aids = s.aid;
    if (this.foot) (this.foot as { load: number }).load = s.load;
    this.rest = this.glass = false;
    this.arm();
  }
  /** Another trade, at home and out of the fire. */
  choose(k: Kit) {
    const b = this.body,
      i = idx(Math.floor(b.x), Math.floor(b.z));
    if (k === this.kit) return;
    if (this.safe < 6) return toast('Pas sous le feu : attendez que ça se calme', true);
    if (S.owner[i] !== (S.me?.city ?? -1) + 1) return toast('Changez d’équipement sur vos terres', true);
    this.equip(k);
    bang('cloth', this.vol());
  }
  private bare = false;
  private arm() {
    const m = this.gun.spec.model;
    if (this.arms) this.v.scene.remove(this.arms.g);
    this.arms = null;
    if (!m) return;
    this.bare = this.v.pilot.bodies;
    this.arms = held(m, this.bare);
    this.v.scene.add(this.arms.g);
    this.gun.draw();
  }
  private vol(k = 1) {
    return S.opts.sound ? S.opts.volume * k : 0;
  }
  /** A sound somewhere in the world, from its side and after its delay. */
  private noise(k: Sound, x: number, z: number, loud = 1) {
    const e = this.eyeAt,
      dx = x - e.x,
      dz = z - e.z,
      far = Math.hypot(dx, dz),
      side = far > 0.02 ? (-dx * Math.cos(this.a) + dz * Math.sin(this.a)) / far : 0;
    bang(k, this.vol(loud), far, side * 0.8);
  }
  turn(dx: number, dy: number) {
    if (this.wheel) {
      // The hand chooses an order instead of turning the head.
      this.wheel = [clamp(this.wheel[0] + dx, -90, 90), clamp(this.wheel[1] + dy, -90, 90)];
      return;
    }
    const k = 0.0026 * (this.fov / 72);
    this.a -= dx * k;
    this.p = clamp(this.p - dy * k, -1.35, 1.35);
    this.inert.x = clamp(this.inert.x + dx * 0.02, -1, 1);
    this.inert.y = clamp(this.inert.y + dy * 0.02, -1, 1);
  }
  private fov = 72;
  /** Line of sight, weapon and breath included. */
  ray(): V3 {
    const a = this.a + this.off[0],
      p = clamp(this.p + this.off[1], -1.45, 1.45),
      c = Math.cos(p);
    return [Math.sin(a) * c, Math.sin(p), Math.cos(a) * c];
  }

  // --- One sixtieth of a second ---
  /** Returns false once the unit is lost. */
  step(t: Streets, dt: number, sec: number): boolean {
    const u = S.units.get(this.id),
      h = this.hands;
    if (!u) return false;
    this.now = sec;
    h.poll(pad(), dt);
    if (h.look[0] || h.look[1]) this.turn(h.look[0] * 620 * dt, h.look[1] * 460 * dt);
    let jump = false;
    for (const a of h.take()) {
      if (a === 'jump') jump = true;
      this.act(a);
    }
    this.radio();
    this.stress = Math.max(0, this.stress - dt * 0.22);
    this.safe += dt;
    const b = this.body,
      f = this.foot;
    Object.assign(this.was, { x: b.x, y: b.y, z: b.z });
    if (f) Object.assign(this.was, { eye: f.eye, lean: f.lean, dip: f.dip });
    const [go, side] = h.axes,
      g = this.gun,
      sprint = !!f && h.rush && go > 0.3 && !h.held('aim') && !h.held('fire') && !f.low,
      rushing = sprint && f.v / M > 4,
      free = !this.job && !this.glass && !this.cook && !rushing && !f?.busy,
      aim = h.held('aim') && !this.job && !f?.busy && !rushing && (g.phase === 'ready' || !!g.spec.load);
    this.aiming = clamp(this.aiming + ((aim ? 1 : -1.4) * dt) / g.spec.raise, 0, 1);
    this.terrain = this.land(t);
    if (f) this.walk(f, go, side, sprint, aim, jump, dt);
    else if (this.hull) this.roll(this.hull, go, side, u, dt);
    else if (this.copter)
      this.copter.step(
        { go, side, lift: (h.held('up') ? 1 : 0) - (h.held('down') ? 1 : 0) },
        this.a,
        (x, z) => this.v.solids.top(x, z),
        dt,
      );
    const grip = this.grips(u);
    if (g.step(h.held('fire') && free, dt, grip)) this.shoot(grip);
    this.a += g.climb[0];
    this.p = clamp(this.p + g.climb[1], -1.35, 1.35);
    g.climb = [0, 0];
    this.clack(g);
    // Breath and heart.
    if (f) {
      this.lung.breath = f.breath;
      const was = this.lung.holding;
      lungs(this.lung, this.aiming > 0.6 && h.held('breath'), dt);
      if (was && !this.lung.holding) bang('breath', this.vol());
      const s = sway(sec, grip, this.lung, 1 - u.h / 100),
        k = this.aiming * (this.glass ? 0.6 : 1);
      this.off = [-g.drift + s[0] * k, g.rise + s[1] * k];
    } else this.off = [0, 0];
    this.work(dt);
    this.shoots(dt);
    return true;
  }
  private walk(f: Trooper, go: number, side: number, run: boolean, aim: boolean, jump: boolean, dt: number) {
    const h = this.hands,
      hurt = this.job?.k === 'aid' || this.job?.k === 'build';
    f.a = this.a;
    f.pitch = this.p;
    const step = Math.floor(f.p / Math.PI),
      climbed = !!f.climb;
    if (this.rest && (go || side || jump)) this.rest = false;
    f.step(
      {
        go: hurt ? go * 0.35 : go,
        side: hurt ? side * 0.35 : side,
        run: run && !hurt,
        jump: jump && !this.job,
        lean: (h.held('leanR') ? 1 : 0) - (h.held('leanL') ? 1 : 0),
        aim: aim || this.cook > 0,
      },
      this.terrain!,
      dt,
    );
    if (f.climb && !climbed) {
      bang('cloth', this.vol());
      this.gun.drop();
      this.rest = false;
    }
    if (Math.floor(f.p / Math.PI) !== step && !f.aloft && !f.climb && f.v > 0.4 * M) {
      const X = Math.floor(f.x),
        Z = Math.floor(f.z),
        loud = f.low === 2 ? 0.25 : f.low ? 0.4 : f.v > 4 * M ? 1 : 0.6;
      bang(f.wet > 0.05 ? 'splash' : this.paved(X, Z) ? 'gravel' : 'grass', this.vol(loud));
    }
    if (f.thud > 1.6) {
      bang('land', this.vol(Math.min(1, f.thud / 6)));
      if (f.lame && f.thud > 7) toast('Mauvaise chute : vous boitez', true);
    }
    f.thud = 0;
  }
  private roll(h: Hull, go: number, turn: number, u: UnitView, dt: number) {
    const near = this.bulks.filter((o) => o.unit !== this.id && Math.hypot(o.x - h.x, o.z - h.z) > 1.2 * M);
    // The gun looks at the point the eye looks at, and above it by what the shell will fall.
    let top = this.a,
      lift = this.p;
    if (this.spot) {
      const y = h.y + 1.7 * M * (this.armour?.size ?? 1),
        dx = this.spot[0] - h.x,
        dz = this.spot[2] - h.z,
        far = Math.max(3 * M, Math.hypot(dx, dz));
      top = Math.atan2(dx, dz);
      lift = Math.atan2(this.spot[1] - y, far) + this.drop(far);
    }
    h.step({ go, turn, brake: this.hands.held('brake') }, top, lift, 1 - u.h / 100, this.terrain!, dt, near);
    if (h.bump > 0.12) {
      this.v.jolt(Math.min(0.08, h.bump * 0.08));
      this.noise('clang', h.x, h.z, Math.min(1, h.bump));
    }
    h.bump = 0;
    // Fifty tons do not go round a wall of sandbags, nor round a lamp post.
    for (const p of this.v.solids.mow(h.x, h.z, h.a, h.spec.long, h.spec.wide)) {
      this.noise('clang', p.x, p.z, 0.7);
      this.v.jolt(0.02);
    }
    if (Math.abs(h.v) > 0.5 * M)
      for (const s of this.works.crush(
        h.x + Math.sin(h.a) * h.spec.long * Math.sign(h.v),
        h.z + Math.cos(h.a) * h.spec.long * Math.sign(h.v),
        0.13,
        4e7 * dt,
      )) {
        this.shots.impact([s.x, s.foot + 0.3 * M, s.y], [0, 1, 0], 'stone', 5);
        this.noise('knock', s.x, s.y);
        this.v.jolt(0.03);
      }
  }
  /** Angle above the line of sight for a shell to reach `far` cells. */
  private drop(far: number) {
    const s = this.gun.spec,
      v = s.speed ?? s.load?.speed ?? 900;
    return 0.5 * Math.asin(clamp((G * (far / M)) / (v * v), 0, 0.98));
  }
  private paved(X: number, Z: number) {
    return inMap(X, Z) && (S.road[idx(X, Z)] > 0 || S.at[idx(X, Z)] > 0);
  }
  /** The town as a soldier feels it. */
  private land(t: Streets): Terrain {
    const s = this.v.solids,
      high = this.foot?.low === 2 ? 0.5 * M : this.foot?.low ? 1.15 * M : 1.65 * M,
      sea = SEA + uni.flood.value * 0.34;
    return {
      ...t,
      y: (x, z) => (this.foot ? s.ground(x, z) - 0.018 : t.y(x, z)),
      solid: (x, z) => s.solid(x, z, high, !!this.foot),
      deep: (x, z) => {
        const X = Math.floor(x),
          Z = Math.floor(z);
        if (inMap(X, Z) && S.at[idx(X, Z)]) return s.deep(x, z);
        if (!inMap(X, Z) || S.road[idx(X, Z)]) return 0;
        return Math.max(0, (sea - this.v.yAt(x, z)) / M);
      },
      blocks: (x, z) => this.blocks(x, z),
    };
  }
  private blocks(x: number, z: number): Block[] {
    const l = this.works.blocks(x, z);
    for (const b of this.bulks)
      if (b.unit !== this.id && Math.abs(b.x - x) + Math.abs(b.z - z) < 0.7)
        // The thin side of a wall faces its direction: for a car, that is its length.
        l.push({
          x: b.x,
          y: b.z,
          a: b.a,
          long: b.wide,
          wide: b.long,
          foot: b.y,
          top: b.y + (b.unit === -1 ? 9 : b.tall),
        });
    return l;
  }
  private grips(u: UnitView): Hold {
    const f = this.foot;
    return {
      aim: this.aiming,
      pace: f ? f.v / M : 0,
      low: f?.low ?? 0,
      rest: this.rest || !f,
      aloft: !!f?.aloft,
      stress: clamp(this.stress + (1 - u.h / 100) * 0.3, 0, 1),
    };
  }

  // --- What the keys ask ---
  private act(a: Act) {
    const f = this.foot,
      g = this.gun;
    switch (a) {
      case 'crouch':
        f?.duck();
        bang('cloth', this.vol());
        break;
      case 'prone':
        f?.lie();
        bang('cloth', this.vol());
        break;
      case 'reload':
        if (!this.job && g.reload()) this.rest = false;
        break;
      case 'mode':
        if (g.spec.modes.length > 1) {
          g.next();
          bang('click', this.vol());
        }
        break;
      case 'swap':
        this.take((this.pick + 1) % this.guns.length);
        break;
      case 'gun1':
        this.take(0);
        break;
      case 'gun2':
        this.take(1);
        break;
      case 'gun3':
        this.take(2);
        break;
      case 'bipod':
        this.lay();
        break;
      case 'melee':
        if (f && !this.job && !f.busy) {
          this.job = { k: 'melee', t: 0, long: 0.55 };
          bang('cloth', this.vol());
        }
        break;
      case 'nade':
        if (!f || this.job || f.busy || this.cook) break;
        if (!this.nades) toast('Plus de grenades', true);
        else if (this.now - this.nadeAt > AGAIN) {
          this.cook = FUSE;
          bang('click', this.vol());
        }
        break;
      case 'fog':
        this.veil();
        break;
      case 'aid':
        if (!f || this.job || f.busy) break;
        if (!this.aids) toast('Plus de pansements', true);
        else if (this.hp > 99.5) toast('Aucune blessure à panser');
        else if (this.now - this.aidAt > DRESS) {
          this.job = { k: 'aid', t: 0, long: KITS[this.kit!].dress };
          bang('tear', this.vol());
        }
        break;
      case 'glass':
        if (f && !this.job) this.glass = !this.glass;
        break;
      case 'build':
        if (!f || this.job) break;
        if (this.k !== 'eng') toast('Seuls les sapeurs portent une pelle', true);
        else this.job = { k: 'build', t: 0, long: 5 };
        break;
      case 'view':
        this.v.pilot.swap();
        break;
      case 'help':
        this.scope.help = !this.scope.help;
        if (this.scope.help && document.pointerLockElement) document.exitPointerLock();
        break;
    }
  }
  private take(i: number) {
    if (i === this.pick || !this.guns[i] || this.job || this.foot?.busy) return;
    this.gun.drop();
    this.pick = i;
    this.rest = false;
    if (this.foot) {
      this.arm();
      bang('cloth', this.vol());
    } else {
      this.gun.draw();
      bang('breech', this.vol(0.6));
    }
  }
  /** On its bipod, or on the wall in front. */
  private lay() {
    const f = this.foot;
    if (!f) return;
    if (this.rest) {
      this.rest = false;
      return;
    }
    const s = this.works.cover(f.x + Math.sin(this.a) * 0.5 * M, f.z + Math.cos(this.a) * 0.5 * M, 0.5 * M);
    if ((this.gun.spec.bipod && f.low === 2) || (s && f.low < 2)) {
      this.rest = true;
      bang('click', this.vol());
    } else
      toast(this.gun.spec.bipod ? 'Couchez-vous, ou approchez d’un muret' : 'Approchez d’un muret pour appuyer l’arme');
  }
  /** Smoke: thrown by hand, or fired by the pots of a turret. */
  private veil() {
    if (this.copter || this.job) return;
    if (this.now - this.fogAt < VEIL) return toast('Fumigène : patientez', true);
    if (this.foot && !this.fogs) return toast('Plus de fumigènes', true);
    this.fogAt = this.now;
    if (this.foot) {
      this.fogs--;
      this.job = { k: 'veil', t: 0, long: 0.7 };
      return;
    }
    const h = this.hull!;
    for (const k of [-0.5, 0, 0.5]) {
      const a = h.top + k;
      this.thrown.push({
        p: [h.x, h.y + 2.5 * M, h.z],
        v: [Math.sin(a) * 13, 6, Math.cos(a) * 13],
        fuse: 1.4,
        kind: 'fog',
        spin: 0,
        bounces: k ? 9 : 0,
      });
    }
    bang('launch', this.vol(0.5));
  }
  private hurl(kind: 'nade' | 'fog', fuse: number) {
    const f = this.foot!,
      d = this.ray(),
      // Fifteen metres a second at best, less from the ground.
      v = [15, 13.5, 9][f.low],
      up = clamp(this.p + 0.24, -1, 1.2),
      c = Math.cos(up),
      s = Math.sin(this.a),
      k = Math.cos(this.a);
    this.thrown.push({
      p: [f.x + d[0] * 0.3 * M - k * 0.2 * M, f.y + f.eye + 0.1 * M, f.z + d[2] * 0.3 * M + s * 0.2 * M],
      v: [s * c * v, Math.sin(up) * v, k * c * v],
      fuse,
      kind,
      spin: 0,
      bounces: 0,
    });
    bang('cloth', this.vol());
  }
  /** Hands busy with something else than the weapon. */
  private work(dt: number) {
    if (this.cook) {
      // Pulled pin: it burns in the hand.
      this.cook -= dt;
      if (this.cook <= 0) {
        this.cook = 0;
        this.nades--;
        this.nadeAt = this.now;
        const b = this.body;
        this.burst([b.x + Math.sin(this.a) * 0.5 * M, b.y + 1 * M, b.z + Math.cos(this.a) * 0.5 * M], 0.8, true);
      } else if (!this.hands.held('nade')) {
        this.hurl('nade', this.cook);
        this.cook = 0;
        this.nades--;
        this.nadeAt = this.now;
        this.job = { k: 'throw', t: 0, long: 0.5 };
      }
    }
    const j = this.job;
    if (!j) return;
    j.t += dt;
    if (j.k === 'veil' && !j.done && j.t > 0.35) {
      j.done = true;
      this.hurl('fog', 1.6);
    }
    if (j.k === 'melee' && !j.done && j.t > 0.18) {
      j.done = true;
      const b = this.body,
        near = [...this.v.targets(S.me?.city ?? -1)].find((m) => {
          const d = Math.hypot(m.x - b.x, m.z - b.z);
          return d < 2 * M && ((m.x - b.x) * Math.sin(this.a) + (m.z - b.z) * Math.cos(this.a)) / (d || 1) > 0.6;
        });
      if (near) {
        bang('hit', this.vol());
        this.score(near.id, undefined, 8);
      }
    }
    if (j.t < j.long) return;
    this.job = null;
    if (j.k === 'aid') {
      this.aids--;
      this.aidAt = this.now;
      this.tell({ aid: true });
    }
    if (j.k === 'build') {
      const f = this.foot!,
        a = this.a;
      this.tell({ build: Math.atan2(Math.sin(a), Math.cos(a)) }, () => {
        this.works.build(f.x + Math.sin(a) * 0.9 * M, f.z + Math.cos(a) * 0.9 * M, a);
        bang('knock', this.vol());
      });
    }
  }
  /** Magazine, bolt and breech, each at its moment. */
  private phase = 'ready';
  private clack(g: Gun) {
    if (g.phase === this.phase) return;
    this.phase = g.phase;
    if (g.phase === 'ready' || g.phase === 'draw') return;
    if (!g.spec.model && g.spec.clip === 1) {
      if (g.phase === 'in') bang('breech', this.vol(0.8));
    } else bang(g.phase, this.vol(0.8));
  }

  // --- Radio ---
  private radio() {
    const on = this.hands.held('radio');
    if (on && !this.wheel) this.wheel = [0, 0];
    if (this.wheel) {
      const [x, y] = this.wheel;
      if (this.hands.look[0] || this.hands.look[1]) this.wheel = [this.hands.look[0] * 80, this.hands.look[1] * 80];
      const n = RADIO.length;
      this.scope.radio =
        Math.hypot(x, y) < 22 ? -1 : Math.round(((Math.atan2(x, -y) + Math.PI * 2) / (Math.PI * 2)) * n) % n;
      if (!on) {
        const r = this.scope.radio;
        this.wheel = null;
        this.scope.radio = null;
        if (r >= 0) this.call(r);
      }
    }
    // Those who follow keep following.
    if (this.band.size && this.now - this.banded > 3) {
      this.banded = this.now;
      const b = this.body,
        ids = [...this.band].filter((i) => S.units.has(i) && i !== this.id);
      if (ids.length)
        cmd({
          k: 'order',
          ids,
          v: 'move',
          x: Math.floor(b.x - Math.sin(this.a) * 1.2),
          y: Math.floor(b.z - Math.cos(this.a) * 1.2),
        });
      else this.band.clear();
    }
  }
  call(i: number) {
    bang('radio', this.vol());
    if (i < 3) {
      this.scope.squad = [1, 2, 0][i];
      this.tell({ squad: this.scope.squad });
      return;
    }
    const b = this.body,
      near = [...S.units.values()].filter(
        (u) => u.c === S.me?.city && u.i !== this.id && Math.hypot(u.X - b.x, u.Z - b.z) < 14,
      ),
      e = this.eyeAt,
      h = this.look([e.x, e.y, e.z], this.ray(), 22),
      d = this.ray(),
      x = clamp(Math.floor(e.x + d[0] * h.t), 0, MAP - 1),
      y = clamp(Math.floor(e.z + d[2] * h.t), 0, MAP - 1);
    if (!near.length) return toast('Aucune unité à portée de voix', true);
    for (const u of near) this.band.delete(u.i);
    const ids = near.map((u) => u.i).slice(0, 120);
    if (i === 3) {
      for (const u of near) if (UNITS[u.k].skin !== 'air') this.band.add(u.i);
      this.banded = -9;
      toast(`${this.band.size} ${this.band.size > 1 ? 'unités vous suivent' : 'unité vous suit'}`);
    } else if (i === 4) cmd({ k: 'order', ids, v: 'attack', x, y, ...(h.foe ? { foe: h.foe } : {}) });
    else if (i === 5) cmd({ k: 'order', ids, v: 'hold' });
    else {
      const target = h.at ?? (S.at[idx(x, y)] || 0),
        men = near.filter((u) => UNITS[u.k].skin === 'foot').map((u) => u.i);
      if (!target) return toast('Regardez le bâtiment à occuper', true);
      if (!men.length) return toast('Aucune unité à pied à portée de voix', true);
      cmd({ k: 'order', ids: men, v: 'enter', target });
    }
  }

  // --- What a line meets ---
  /** First thing on a ray, whatever it is. */
  private look(o: V3, d: V3, far: number, mine = false): Found {
    let best: Found = { t: far, matter: 'earth', n: [0, 1, 0], deep: Number.POSITIVE_INFINITY };
    const sky = far;
    for (const m of this.v.targets(S.me?.city ?? -1)) {
      const t = hits(o, d, m.x, m.y, m.z, m.h, m.r);
      if (t < best.t && t < far) {
        const man = m.r < 0.1;
        best = {
          t,
          matter: man ? 'flesh' : 'steel',
          n: [-d[0], -d[1], -d[2]],
          deep: man ? 0.22 : Number.POSITIVE_INFINITY,
          foe: m.id,
          mark: m,
        };
      }
    }
    const w = this.works.trace(o, d, best.t);
    if (w) best = w;
    for (const b of this.bulks) {
      if (b.unit !== undefined && (!mine || b.unit === this.id)) continue;
      const h = bulkRay(b, o, d, best.t);
      if (h) best = { ...h, matter: 'steel', deep: 0.004 };
    }
    // People at a window stand a hand behind the wall that is drawn.
    const slack = best.foe ? best.t - 1.3 * M : best.t,
      h = slack > 0 ? this.v.solids.ray(o, d, slack) : null;
    if (h)
      best = {
        t: h.t,
        n: h.n,
        at: h.id,
        matter: h.thin ? 'wood' : 'brick',
        deep: h.thin ? 0.04 : Number.POSITIVE_INFINITY,
      };
    const s = this.v.solids.stem(o, d, best.t);
    if (s) best = { ...s, matter: 'wood', deep: 0.35 };
    // The ground, felt every few steps, then closer.
    const y = (t: number) => o[1] + d[1] * t - this.v.yRoad(o[0] + d[0] * t, o[2] + d[2] * t) + 0.018;
    if (y(0) > 0)
      for (let t = 0.04; t < best.t + 0.06; t += 0.06) {
        if (y(t) > 0) continue;
        let lo = Math.max(0, t - 0.06),
          hi = t;
        for (let k = 0; k < 7; k++) {
          const m = (lo + hi) / 2;
          if (y(m) > 0) lo = m;
          else hi = m;
        }
        if (hi < best.t) best = { ...this.soil(o[0] + d[0] * hi, o[2] + d[2] * hi), t: hi };
        break;
      }
    if (best.t >= sky) best.t = sky;
    return best;
  }
  private soil(x: number, z: number): Found {
    const X = Math.floor(x),
      Z = Math.floor(z),
      e = 0.02,
      y = (a: number, b: number) => this.v.yRoad(a, b),
      sx = (y(x + e, z) - y(x - e, z)) / (2 * e),
      sz = (y(x, z + e) - y(x, z - e)) / (2 * e),
      l = Math.hypot(sx, 1, sz),
      i = inMap(X, Z) ? idx(X, Z) : -1,
      matter: Matter =
        i < 0 ? 'earth' : S.road[i] ? 'tarmac' : this.v.yAt(x, z) < SEA ? 'water' : S.at[i] ? 'concrete' : 'grass';
    return { t: 0, matter, n: [-sx / l, 1 / l, -sz / l], deep: Number.POSITIVE_INFINITY };
  }

  // --- Shooting ---
  /** Where the round starts, and where it goes. */
  private barrel(): { o: V3; d: V3 } {
    if (this.hull && this.armour) return this.armour.muzzle(this.hull);
    const d = this.ray();
    if (this.copter) {
      const c = this.copter,
        o: V3 = [c.x + Math.sin(c.a) * 2.4 * M, c.y + 0.3 * M, c.z + Math.cos(c.a) * 2.4 * M],
        s = this.spot;
      if (!s) return { o, d };
      const l = Math.hypot(s[0] - o[0], s[1] - o[1], s[2] - o[2]) || 1;
      return { o, d: [(s[0] - o[0]) / l, (s[1] - o[1]) / l, (s[2] - o[2]) / l] };
    }
    const f = this.foot!,
      r = f.lean * 0.45 * M;
    return { o: [f.x - Math.cos(this.a) * r, f.y + f.eye + f.dip, f.z + Math.sin(this.a) * r], d };
  }
  /** Tip of the weapon as it is seen. */
  private mouth(): V3 {
    if (this.arms && this.v.pilot.eye === 'seat') {
      const m = LAYOUT[this.arms.model].muzzle;
      this.arms.g.updateMatrixWorld();
      this.arms.g.localToWorld(this.v3.set(m[0] * M, m[1] * M, m[2] * M));
      return [this.v3.x, this.v3.y, this.v3.z];
    }
    const { o, d } = this.barrel(),
      k = this.foot ? 0.9 * M : 0.1 * M;
    return [o[0] + d[0] * k, o[1] + d[1] * k - (this.foot ? 0.12 * M : 0), o[2] + d[2] * k];
  }
  private shoot(grip: Hold) {
    const g = this.gun,
      s = g.spec,
      { o, d } = this.barrel(),
      wide = g.spread(this.foot ? grip : { ...grip, aim: 1 }),
      a = Math.random() * 6.283,
      r = Math.sqrt(Math.random()) * wide,
      e = this.v3.set(...d),
      side = new T.Vector3(e.z, 0, -e.x).normalize(),
      up = new T.Vector3().crossVectors(e, side).negate(),
      // The sights are set for sixty metres.
      zero = this.foot && s.load ? (G * 60) / 2 / s.load.speed ** 2 : 0;
    e.addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r + zero);
    e.normalize();
    const q: V3 = [e.x, e.y, e.z],
      m = this.mouth();
    this.safe = Math.min(this.safe, 3);
    this.v.jolt(s.shell && s.shell !== 'missile' ? 0.05 : this.foot ? 0.002 : 0.004);
    this.shots.muzzle(m, q, s.shell === 'missile' ? 4 : s.shell ? 9 : s.load!.mass > 0.02 ? 2 : 1);
    const big = s.shell && s.shell !== 'missile';
    bang(
      big
        ? 'cannon'
        : s.shell
          ? 'launch'
          : s.model === 'pistol'
            ? 'pistol'
            : s.model === 'marksman'
              ? 'marksman'
              : s.load!.bore > 0.007
                ? 'mg'
                : 'rifle',
      this.vol(),
    );
    if (big) deafen(0.12, this.vol());
    if (this.hull && big) this.hull.recoil(s.shell === 'lob' ? 14e3 : 24e3);
    if (s.shell) {
      const v = s.speed!;
      this.shells.push({
        p: [...o],
        v: [q[0] * v, q[1] * v, q[2] * v],
        kind: s.shell,
        t: 0,
        ...(s.shell === 'missile' ? { guided: { p: [...m], d: [...q], v, t: 0, far: 0 } as Missile } : {}),
      });
      return;
    }
    if (this.foot && Math.random() < 0.5) this.later(0.35, () => bang('case', this.vol(0.5)));
    this.rounds.push(launch(o, q, s.load!, g.tracer));
  }
  private later(t: number, run: () => void) {
    this.late.push({ t: this.now + t, run });
  }
  /** Bullets, shells and grenades in the air. */
  private shoots(dt: number) {
    this.late = this.late.filter((l) => {
      if (l.t > this.now) return true;
      l.run();
      return false;
    });
    this.rounds = this.rounds.filter((r) => {
      const from: V3 = [...r.p],
        first = r.far === 0;
      let seen: V3 | null = null;
      const on = fly(
        r,
        dt,
        (o, d, far) => {
          const h = this.look(o, d, far + 1e-6);
          return h.t < far ? h : null;
        },
        (m, at, fate, joules) => {
          seen ??= at;
          this.strikes(m as Found, at, joules, fate);
        },
        Math.random,
      );
      if (r.bright || (first && Math.random() < 0.3))
        this.shots.streak(first ? this.mouth() : from, seen ?? r.p, r.bright ? 0.8 : 0.25);
      return on;
    });
    this.shells = this.shells.filter((s) => this.shell(s, dt));
    this.thrown = this.thrown.filter((g) => {
      const was: V3 = [...g.p],
        k = toss(
          g,
          dt,
          (x, z) => this.v.solids.ground(x, z) - 0.016,
          (o, d, l) => {
            const h = this.look(o, d, l, true);
            return h.t < l && h.matter !== 'grass' && !h.foe ? { t: h.t, n: h.n } : null;
          },
        );
      if (k === 'knock') this.noise('knock', was[0], was[2], 0.7);
      if (g.fuse > 0) return true;
      if (g.kind === 'nade') this.burst(g.p, 0.8, true);
      else {
        this.shots.smoke(...g.p);
        this.noise('fizz', g.p[0], g.p[2]);
        if (g.bounces < 9) this.tell({ smoke: true, X: r2(g.p[0]), Y: r2(g.p[2]) });
      }
      return false;
    });
  }
  /** One bullet on one surface. */
  private strikes(m: Found, at: V3, joules: number, fate: string) {
    this.shots.impact(at, m.n, m.matter, clamp(joules / 1800, 0.5, 2.2));
    const e = this.eyeAt,
      far = Math.hypot(at[0] - e.x, at[2] - e.z);
    if (far < 9 && m.matter !== 'flesh')
      this.later((far / M / SOUND) * 0.2, () =>
        this.noise(
          m.matter === 'steel'
            ? 'clang'
            : m.matter === 'water'
              ? 'splash'
              : m.matter === 'earth' || m.matter === 'grass' || m.matter === 'sand'
                ? 'dirt'
                : 'chip',
          at[0],
          at[2],
        ),
      );
    if (fate === 'bounce') this.noise('whine', at[0], at[2]);
    if (m.work && this.works.wear(m.work, joules)) this.noise('knock', at[0], at[2]);
    if (m.foe && m.mark) {
      const q = m.mark,
        up = clamp((at[1] - q.y) / q.h, 0, 1),
        man = q.r < 0.1;
      this.score(m.foe, undefined, man ? worth(zoneOf(up, 0.4, q.h < 0.1), joules) : 1);
    } else if (m.at) this.score(undefined, m.at, 1);
  }
  private shell(s: Shell, dt: number): boolean {
    s.t += dt;
    const from: V3 = [...s.p];
    if (s.guided) {
      const g = s.guided,
        e = this.eyeAt;
      // Whoever puts the launcher down lets the missile go straight on.
      steer(g, [e.x, e.y, e.z], this.aiming > 0.4 && this.gun.spec.shell === 'missile' ? this.ray() : [...g.d], dt);
      s.v = [g.d[0] * g.v, g.d[1] * g.v, g.d[2] * g.v];
    } else s.v[1] -= G * dt;
    const v = Math.hypot(...s.v),
      d: V3 = [s.v[0] / v, s.v[1] / v, s.v[2] / v],
      l = v * dt * M,
      h = this.look(s.p, d, l);
    if (h.t < l || s.t > 9) {
      const at: V3 = [from[0] + d[0] * h.t, from[1] + d[1] * h.t, from[2] + d[2] * h.t];
      if (s.guided) this.guide(s, at);
      if (s.kind !== 'missile' && s.t < 0.4) this.shots.streak(from, at, 1.5);
      if (s.kind === 'arrow') {
        this.shots.impact(at, h.n, h.matter, 7);
        this.noise(h.matter === 'steel' ? 'clang' : 'boom', at[0], at[2]);
        if (h.work) this.works.wear(h.work, 9e6);
        if (h.foe || h.at) this.score(h.foe, h.at, 1);
        return false;
      }
      if (s.guided && s.guided.far < 12) {
        // Not armed yet: it bounces off like a brick.
        this.noise('clang', at[0], at[2]);
        return false;
      }
      this.burst(at, s.kind === 'lob' ? 1.5 : 1.1, false, h);
      return false;
    }
    for (let k = 0; k < 3; k++) s.p[k] += d[k] * l;
    if (s.guided) this.guide(s, s.p);
    else if (s.kind !== 'lob') this.shots.streak(from, [...s.p], 1.5);
    return true;
  }
  private guide(s: Shell, p: V3) {
    s.guided!.p = [...p];
    s.p = [...p];
  }
  /** An explosion: walls come down, bodies are thrown back, ears ring. */
  private burst(p: V3, size: number, nade: boolean, h?: Found) {
    const b = this.body,
      far = Math.hypot(p[0] - b.x, p[1] - b.y, p[2] - b.z);
    this.shots.boom(p, size);
    this.later(far / M / SOUND, () => {
      this.noise('boom', p[0], p[2]);
      this.v.jolt(0.14 / (1 + far * 1.4));
    });
    for (const s of this.works.crush(p[0], p[2], 4.2 * M * size, 6e6))
      this.shots.impact([s.x, s.foot + 0.04, s.y], [0, 1, 0], 'stone', 6);
    const near = blastAt(far / M, 7 * size);
    if (near > 0.05) {
      deafen(near, this.vol());
      this.stress = Math.min(1, this.stress + near * 1.5);
      if (this.foot && far > 0.01)
        this.foot.shove(((b.x - p[0]) / far) * near * 7, near * 3, ((b.z - p[2]) / far) * near * 7);
    }
    if (nade) return this.tell({ n: 1, nade: true, X: r2(p[0]), Y: r2(p[2]) }, undefined, true);
    let foe = h?.foe,
      bd = 0.55 * size;
    if (!foe)
      for (const m of this.v.targets(S.me?.city ?? -1)) {
        const d = Math.hypot(m.x - p[0], m.z - p[2]);
        if (d < bd) [foe, bd] = [m.id, d];
      }
    if (foe || h?.at) this.score(foe, foe ? undefined : h?.at, 1);
  }
  private score(foe: number | undefined, at: number | undefined, n: number) {
    // Our own walls stop a bullet too, but there is nothing to tell the server.
    const b = at ? S.buildings.get(at) : undefined;
    if (!foe && (!b || S.owner[idx(b.x, b.y)] - 1 === S.me?.city)) return;
    const small = (this.k === 'tank' || this.k === 'heavy' || this.k === 'rocket') && !this.gun.spec.shell,
      k = `${foe ?? 0}:${at ?? 0}:${small}`,
      e = this.pending.get(k) ?? { foe, at, n: 0, ...(small ? { small } : {}) };
    e.n = Math.min(12, e.n + n);
    this.pending.set(k, e);
  }
  private tell(o: Partial<Extract<Command, { k: 'lead' }>>, then?: () => void, hit = !!o.n) {
    const b = this.body,
      f = this.foot,
      c = {
        k: 'lead' as const,
        u: this.id,
        x: r2(clamp(b.x, 0, MAP - 0.01)),
        y: r2(clamp(b.z, 0, MAP - 0.01)),
        s: f?.low ?? 0,
        cover: this.scope.cover,
        ...o,
      };
    if (!hit && !then) return cmd(c);
    ask(c, (ok) => {
      if (!ok) return;
      then?.();
      if (!hit) return;
      this.scope.hit = performance.now();
      bang('hit', this.vol());
    });
  }
  /** Shots and explosions of the others: cracks, dust, fear, and where they come from. */
  hear(f: FxDTO) {
    const b = this.body,
      sec = this.now;
    if (f.k === 'shot') {
      const away = Math.hypot(f.x - b.x, f.y - b.z);
      if (away > 26 || (f.x === b.x && f.y === b.z)) return;
      const gun: Sound = /tank|heavy|art|ship/.test(f.u)
          ? 'cannon'
          : f.u === 'rocket'
            ? 'launch'
            : f.u === 'aa' || f.u === 'heli'
              ? 'mg'
              : 'rifle',
        n = gun === 'rifle' || gun === 'mg' ? 4 : 1,
        near = Math.hypot(f.X - b.x, f.Y - b.z);
      for (let i = 0; i < n; i++)
        this.later(away / M / SOUND + i * 0.09 + Math.random() * 0.02, () => this.noise(gun, f.x, f.y));
      if (near > 0.9 || away < 0.6) return;
      // Meant for us, or for somebody very close.
      this.stress = Math.min(1, this.stress + (n > 1 ? 0.22 : 0.4));
      this.safe = 0;
      const a = Math.atan2(f.x - b.x, f.y - b.z);
      this.scope.from = [
        ...this.scope.from.filter((q) => performance.now() - q.t < 1500),
        { a, t: performance.now() },
      ].slice(-5);
      for (let i = 0; i < n; i++)
        this.later(i * 0.09, () => {
          const y = this.v.yRoad(f.x, f.y) + 1.3 * M,
            to: V3 = [
              b.x + (Math.random() - 5 * M) * 0.5,
              b.y + 0.2 * M + Math.random() * 2 * M,
              b.z + (Math.random() - 5 * M) * 0.5,
            ],
            o: V3 = [f.x, y, f.y],
            l = Math.hypot(to[0] - o[0], to[1] - o[1], to[2] - o[2]),
            d: V3 = [(to[0] - o[0]) / l, (to[1] - o[1]) / l, (to[2] - o[2]) / l],
            h = this.look(o, d, l + 2.5),
            at: V3 = [o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t];
          this.shots.streak(o, at, 0.7);
          if (h.t < l + 2.4) this.shots.impact(at, h.n, h.matter, 1);
          bang(n > 1 && cracks(launch(o, d, GUNS.rifle.load)) ? 'crack' : 'hiss', this.vol(), 0.1, Math.random() - 0.5);
        });
      return;
    }
    if (f.k !== 'boom' && f.k !== 'hit') return;
    const far = Math.hypot(f.x - b.x, f.y - b.z);
    this.stress = Math.min(1, this.stress + 0.5 / (1 + far * 2));
    this.later(far / M / SOUND, () => this.noise('boom', f.x, f.y));
    if (this.foot && far < 1 && sec) {
      const near = blastAt(far / M, 7);
      deafen(near, this.vol());
      this.foot.shove(((b.x - f.x) / (far || 1)) * near * 6, near * 2, ((b.z - f.y) / (far || 1)) * near * 6);
    }
  }

  // --- Once per picture: network, gauges, models ---
  draw(sec: number, dt: number, cam: T.PerspectiveCamera, seat: boolean) {
    const u = S.units.get(this.id),
      s = this.scope,
      b = this.body,
      g = this.gun,
      f = this.foot;
    // Soldiers count one by one, not squad by squad.
    this.bulks = this.v.near(b, -1).filter((o) => o.tall !== MAN.tall || o.unit === undefined);
    if (this.foot) this.bulks.push(...this.v.men(b.x, b.z));
    this.works.sync(S.wild.heaps);
    this.works.draw(b.x, b.z);
    s.cover = !!f && !!this.works.cover(f.x, f.z);
    if (sec - this.said > 0.28) {
      this.said = sec;
      const [k, e] = [...this.pending.entries()].sort((x, y) => y[1].n - x[1].n)[0] ?? ['', null];
      this.pending.delete(k);
      this.tell(e ?? {});
    }
    if (u) {
      if (u.h < this.hp - 0.5) {
        s.hurt = performance.now();
        this.safe = 0;
        this.stress = Math.min(1, this.stress + 0.35);
        this.v.jolt(0.05);
        bang('hurt', this.vol());
        if (this.job?.k === 'aid') this.job = null;
      }
      this.hp = u.h;
      s.hp = u.h;
      s.men = f ? Math.max(1, Math.ceil((u.h / 100) * MEN[this.k as 'inf'] - 0.05)) : 0;
    }
    const c = S.cities[S.me?.city ?? -1];
    s.war = !!c && S.wars.some((w) => w.a === c.id || w.b === c.id);
    s.gun = g.spec.name;
    s.left = g.left;
    s.clip = g.spec.clip;
    s.stock = g.stock;
    s.mode = g.spec.modes.length > 1 ? MODES[g.mode] : '';
    const j = this.job;
    s.loading = j && (j.k === 'aid' || j.k === 'build') ? j.t / j.long : g.loading ? g.done : 0;
    s.task = j?.k === 'aid' ? 'Pansement' : j?.k === 'build' ? 'Sacs de sable' : g.loading ? 'Rechargement' : '';
    s.low = f?.low ?? 0;
    s.breath = f?.breath ?? 1;
    s.air = this.lung.air / 5;
    s.aim = this.aiming > 0.6;
    s.nade = this.nades;
    s.cook = this.cook;
    s.fog = f ? this.fogs : sec - this.fogAt > VEIL ? 1 : 0;
    s.aid = this.aids;
    s.rest = this.rest;
    s.stress = this.stress;
    s.kit = this.kit;
    const r = f && !f.low && !f.climb && this.terrain ? f.reach(this.terrain) : null;
    s.climb = r ? (r.vault ? 'enjamber' : 'grimper') : '';
    s.lens = !seat
      ? ''
      : this.glass
        ? 'glass'
        : g.spec.scope && this.aiming > 0.85 && g.phase === 'ready'
          ? !f
            ? 'gunner'
            : g.spec.model === 'tube'
              ? 'tube'
              : 'scope'
          : '';
    if (u) s.open = (g.spread(this.grips(u)) / ((cam.fov * Math.PI) / 360)) * innerHeight * 0.5 + 3;
    this.dots(b, c?.id ?? -1);
    // What the eye looks at, and where the barrel points.
    const e = this.eyeAt,
      d = this.ray(),
      skip = f ? 0 : Math.max(0, Math.hypot(e.x - b.x, e.z - b.z) - 0.05) + 0.4,
      o: V3 = [e.x + d[0] * skip, e.y + d[1] * skip, e.z + d[2] * skip],
      h = this.look(o, d, 26);
    this.spot = [o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t];
    this.range = (h.t + skip) / M;
    s.range = h.t < 26 ? Math.round(this.range) : 0;
    s.mark = null;
    if (this.hull && this.armour) {
      const m = this.armour.muzzle(this.hull),
        far = Math.max(1, Math.hypot(this.spot[0] - m.o[0], this.spot[2] - m.o[2])),
        up = this.hull.lift - this.drop(far),
        cu = Math.cos(up);
      this.v3
        .set(
          m.o[0] + Math.sin(this.hull.top) * cu * far,
          m.o[1] + Math.sin(up) * far,
          m.o[2] + Math.cos(this.hull.top) * cu * far,
        )
        .project(cam);
      if (this.v3.z < 1) s.mark = [((this.v3.x + 1) / 2) * innerWidth, ((1 - this.v3.y) / 2) * innerHeight];
    }
    if (this.arms) this.hold(dt, cam, seat);
    if (this.hull) this.armour!.update(this.hull, g.spec.shell ? g.jolt : g.jolt * 0.2);
    if (this.armour) this.armour.group.visible = !seat;
    if (this.copter) {
      this.chopper!.update(this.copter, sec, false);
      this.chopper!.group.visible = !seat;
    }
    this.shots.draw(
      dt,
      this.eyeAt,
      this.shells.map((q) => {
        const v = Math.hypot(...q.v) || 1;
        return { p: q.p, d: [q.v[0] / v, q.v[1] / v, q.v[2] / v] as V3, light: !!q.guided };
      }),
    );
    this.loose();
  }
  private dots(b: { x: number; z: number }, me: number) {
    const sin = Math.sin(this.a),
      cos = Math.cos(this.a);
    this.scope.dots = [...S.units.values()]
      .filter((q) => q.i !== this.id && Math.hypot(q.X - b.x, q.Z - b.z) < 14)
      .slice(0, 40)
      .map((q) => ({
        x: -(q.X - b.x) * cos + (q.Z - b.z) * sin,
        y: (q.X - b.x) * sin + (q.Z - b.z) * cos,
        f: q.c !== me,
      }));
  }
  /** Things out of the hands: grenades that roll. */
  private loose() {
    let n = 0;
    for (const g of this.thrown) {
      const t = this.thing(`${g.kind}${n++}`, g.kind);
      t.visible = true;
      t.position.set(...g.p);
      t.rotation.set(g.spin, 0, g.spin * 0.7);
    }
    for (const [k, t] of this.things) if (/^(nade|fog)\d+$/.test(k) && +k.replace(/\D/g, '') >= n) t.visible = false;
  }
  private thing(key: string, k: 'nade' | 'fog' | 'aid') {
    let t = this.things.get(key);
    if (!t) {
      this.things.set(key, (t = trinket(k)));
      this.v.scene.add(t);
    }
    return t;
  }

  // --- The eye ---
  /** The eye of a soldier, of a gunner or of a pilot. `k`: how far we are between two steps. */
  sight(cam: T.PerspectiveCamera, seat: boolean, dt: number, k: number) {
    const w = this.was,
      b = this.body,
      f = this.foot,
      d = this.ray(),
      q = this.aiming,
      x = mix(w.x, b.x, k),
      y = mix(w.y, b.y, k),
      z = mix(w.z, b.z, k),
      sx = -Math.cos(this.a),
      sz = Math.sin(this.a),
      e = this.eyeAt,
      s = this.gun.spec;
    let wide = 68,
      roll = 0;
    if (f && seat) {
      const pace = Math.min(1, f.v * 2.2),
        bob = f.aloft || f.climb ? 0 : pace * (1 - q * 0.75),
        lean = mix(w.lean, f.lean, k),
        up = Math.abs(Math.cos(f.p)) * bob * (f.low === 2 ? 0.012 * M : 0.032 * M),
        go = Math.sin(f.p) * bob * 0.013 * M;
      e.set(
        x + sx * (go + lean * 0.45 * M),
        y + mix(w.eye, f.eye, k) + mix(w.dip, f.dip, k) - up - Math.abs(lean) * 0.07 * M,
        z + sz * (go + lean * 0.45 * M),
      );
      roll =
        -lean * 0.15 +
        Math.sin(f.p) * bob * 0.004 +
        (f.climb ? Math.sin((f.climb.t / f.climb.long) * Math.PI) * 0.07 : 0);
      wide = this.glass ? 8 : mix(72 + (f.v > 4.2 * M ? 5 : 0), s.view, q * q * (3 - 2 * q));
    } else if (f) {
      const far = this.back(x, y + f.eye + 0.5 * M, z, d, 5 * M - q * 2.2 * M);
      e.set(x - d[0] * far + sx * 0.65 * M, y + f.eye + 0.5 * M - d[1] * far, z - d[2] * far + sz * 0.65 * M);
      wide = 62 - q * 18;
    } else if (this.hull) {
      const h = this.hull,
        c = Math.sin(h.top),
        v = Math.cos(h.top);
      if (seat) {
        e.set(x + c * 1 * M - v * 0.5 * M, y + 2.5 * M, z + v * 1 * M + c * 0.5 * M);
        wide = mix(46, s.view, q);
        roll = -h.roll * 0.5;
      } else {
        const far = this.back(x, y + 4.2 * M, z, d, 11.5 * M - q * 3 * M);
        e.set(x - d[0] * far, y + 4.2 * M - d[1] * far, z - d[2] * far);
        wide = 58 - q * 28;
      }
    } else {
      const c = this.copter!;
      if (seat) {
        e.set(x + Math.sin(c.a) * 2.1 * M, y + 0.75 * M, z + Math.cos(c.a) * 2.1 * M);
        roll = -c.roll;
        wide = mix(64, s.view, q);
      } else {
        const far = this.back(x, y + 4.2 * M, z, d, 15 * M);
        e.set(x - d[0] * far, y + 4.2 * M - d[1] * far, z - d[2] * far);
        wide = 64 - q * 30;
      }
    }
    const g = this.v.yAt(e.x, e.z) + (f?.low === 2 ? 0.22 * M : 0.3 * M);
    if (e.y < g) e.y = g;
    cam.aspect = innerWidth / innerHeight;
    const want = wide * (cam.aspect < 1 && wide > 30 ? 1.2 : 1);
    this.fov += (want - this.fov) * (this.fresh || this.glass ? 1 : ease(dt, 22));
    cam.fov = this.fov;
    this.fresh = false;
    cam.near = f && seat ? 0.006 : 0.02;
    cam.position.copy(e);
    cam.up.set(0, 1, 0);
    cam.lookAt(e.x + d[0], e.y + d[1], e.z + d[2]);
    if (roll) cam.rotateZ(roll);
  }
  /** How far back the camera can go without entering anything. */
  private back(x: number, y: number, z: number, d: V3, far: number) {
    const h = this.look([x, y, z], [-d[0], -d[1], -d[2]], far + 0.4 * M, true);
    return Math.max(1 * M, Math.min(far, h.t - 0.4 * M));
  }
  /** Hands and weapon in front of the eye: they lag behind the head, come up to aim, drop to run. */
  private shown = { run: 0, away: 0, x: 0, y: 0 };
  private hold(dt: number, cam: T.PerspectiveCamera, seat: boolean) {
    if (this.v.pilot.bodies !== this.bare) this.arm();
    const w = this.arms!,
      f = this.foot!,
      g = this.gun,
      q = this.aiming * this.aiming * (3 - 2 * this.aiming),
      hip = 1 - q,
      l = this.shown,
      run = f.v > 4 * M && !q && !f.low ? 1 : 0,
      away = f.climb || this.cook || this.job ? 1 : g.drawing ? Math.min(1, g.drawing * 2.4) : 0,
      load = g.loading ? Math.sin(Math.min(1, g.done * 1.12) * Math.PI) ** 0.6 : 0,
      bob = Math.min(1, (f.v / M) * 0.3) * (f.aloft ? 0 : 1) * mix(1, 0.12, q),
      hit = this.job?.k === 'melee' ? Math.sin(Math.min(1, this.job.t / this.job.long) * Math.PI) : 0;
    l.run += (run - l.run) * ease(dt, 7);
    l.away += ((hit ? 0 : away) - l.away) * ease(dt, 11);
    this.inert.x *= Math.exp(-dt * 9);
    this.inert.y *= Math.exp(-dt * 9);
    l.x += (this.inert.x - l.x) * ease(dt, 16);
    l.y += (this.inert.y - l.y) * ease(dt, 16);
    w.g.visible = seat && !this.blind;
    w.g.quaternion.copy(cam.quaternion);
    w.g.rotateY(Math.PI);
    const pistol = w.model === 'pistol',
      side = pistol ? 0.06 * M : w.model === 'tube' ? 0.03 * M : 0.105 * M,
      down = pistol ? 0.06 * M : w.model === 'tube' ? 0.035 * M : 0.086 * M;
    this.v3.set(
      -side * hip + Math.sin(f.p) * 0.009 * M * bob + l.x * 0.022 * M * hip - l.run * 0.03 * M,
      -down * hip -
        Math.abs(Math.cos(f.p)) * 0.011 * M * bob +
        l.y * 0.016 * M * hip -
        l.away * 0.24 * M -
        load * 0.035 * M -
        l.run * 0.03 * M,
      (w.model === 'mg' ? 0.04 * M : 0.06 * M) * hip -
        g.jolt * (w.model === 'pistol' ? 0.012 * M : 0.026 * M) * (1 - q * 0.45) +
        hit * 0.22 * M,
    );
    this.v3.applyQuaternion(w.g.quaternion);
    w.g.position.copy(cam.position).add(this.v3);
    // The muzzle climbs with the recoil, dives to run, tips over to show the magazine.
    w.g.rotateX(
      -g.jolt * 0.02 * (1 - q * 0.75) + l.run * 0.32 + l.y * 0.03 * hip + l.away * 0.5 + load * -0.16 + hit * 0.25,
    );
    w.g.rotateY(l.run * 0.55 - l.x * 0.035 * hip + load * 0.1);
    w.g.rotateZ(load * 0.38 - l.run * 0.15 + hit * 0.9);
    if (w.bolt) w.bolt.position.z = g.left ? -g.jolt * 0.06 : g.loading && g.phase !== 'cock' ? -0.055 : -g.jolt * 0.06;
    if (w.mag) {
      const k = g.done,
        out = !g.loading ? 0 : k < 0.12 ? 0 : k < 0.36 ? (k - 0.12) / 0.24 : k < 0.62 ? 1 - (k - 0.36) / 0.26 : 0;
      w.mag.position.set(out * 0.05, -out * 0.4, -out * 0.08);
      w.mag.rotation.x = out * 0.4;
    }
    const o = this.thing('hand', 'nade'),
      dress = this.thing('dress', 'aid'),
      nade = seat && (this.cook > 0 || (this.job?.k === 'veil' && !this.job.done)),
      aid = seat && this.job?.k === 'aid';
    for (const [t, on] of [
      [o, nade],
      [dress, aid],
    ] as const) {
      t.visible = !!on;
      if (!on) continue;
      const m = this.left();
      t.position.set(m[0], m[1], m[2]).multiplyScalar(M).applyMatrix4(this.eyes(cam));
      t.quaternion.copy(cam.quaternion);
    }
  }
  /** Axes of the eye with the look along +z, as weapons are drawn. */
  private eyes(cam: T.PerspectiveCamera) {
    return new T.Matrix4().compose(cam.position, cam.quaternion, new T.Vector3(1, 1, 1)).multiply(TURN);
  }
  /** The left hand when it is not on the weapon, in metres from the eye. */
  private left(): V3 {
    const j = this.job;
    if (j?.k === 'throw' || j?.k === 'veil') {
      const u = Math.min(1, j.t / j.long);
      return [0.12 + u * 0.05, -0.1 + Math.sin(u * Math.PI) * 0.16, 0.3 + Math.sin(u * Math.PI) * 0.35];
    }
    if (j?.k === 'aid') {
      const a = j.t * 5.5;
      return [0.02 + Math.sin(a) * 0.05, -0.2 + Math.cos(a) * 0.05, 0.36];
    }
    return [0.1, -0.13, 0.33];
  }
  /** Where the hands are, for the body of the player. */
  grip(): { right: T.Matrix4; left: T.Matrix4 } | true {
    const w = this.arms,
      cam = this.v.pilot.cam;
    if (!w) return true;
    w.g.updateMatrixWorld(true);
    const L = LAYOUT[w.model],
      at = (p: V3, thumb: V3, fingers: V3, m: T.Matrix4) => {
        const z = new T.Vector3(...fingers).normalize(),
          x = new T.Vector3(...thumb).addScaledVector(z, -new T.Vector3(...thumb).dot(z)).normalize();
        return new T.Matrix4()
          .makeBasis(x, new T.Vector3().crossVectors(z, x), z)
          .setPosition(p[0] * M, p[1] * M, p[2] * M)
          .premultiply(m);
      },
      j = this.job?.k,
      g = this.gun;
    if (this.cook || j === 'throw' || j === 'veil' || j === 'aid') {
      const e = this.eyes(cam),
        l = this.left(),
        r: V3 = j === 'aid' ? [-0.06, -0.24, 0.38] : [-0.2, -0.36, 0.25];
      return {
        right: at(r, [0, 1, 0], j === 'aid' ? [0.9, 0.1, 0.4] : [0.2, 0, 1], e),
        left: at([l[0] + 0.02, l[1] - 0.03, l[2] - 0.05], [0.2, 0.9, 0.2], [-0.25, 0.35, 0.9], e),
      };
    }
    // The left hand leaves the barrel for the magazine, the pouch, then the bolt.
    let l = L.left.p;
    if (g.loading) {
      const k = g.done,
        pouch: V3 = [0.12, -0.52, 0.12],
        go = (a: V3, b: V3, u: number): V3 => {
          const s = u * u * (3 - 2 * u);
          return [mix(a[0], b[0], s), mix(a[1], b[1], s), mix(a[2], b[2], s)];
        };
      l =
        k < 0.12
          ? go(L.left.p, L.well, k / 0.12)
          : k < 0.36
            ? go(L.well, pouch, (k - 0.12) / 0.24)
            : k < 0.62
              ? go(pouch, L.well, (k - 0.36) / 0.26)
              : g.phase === 'cock'
                ? go(L.well, L.port, Math.min(1, (k - 0.72) / 0.1))
                : go(L.well, L.left.p, clamp((k - 0.88) / 0.12, 0, 1));
    }
    return {
      right: at(L.right.p, L.right.thumb, L.right.fingers, w.g.matrixWorld),
      left: at(l, L.left.thumb, L.left.fingers, w.g.matrixWorld),
    };
  }
  /** The soldier as others would see them, for the view from behind. */
  pose(): Pose | null {
    const f = this.foot;
    if (!f) return null;
    if (f.low === 2) return prone(f.v > 0.15 * M ? f.p * 0.8 : 0);
    if (f.low === 1 && f.v < 0.3 * M) return kneel(1, this.gun.jolt);
    if (f.v > 3.8 * M) return gait(f.p, 1.8);
    return march(f.p, Math.min(1, f.v / (2.5 * M)), this.aiming > 0.4 || this.gun.jolt > 0 ? 1 : 0.4);
  }
  dispose() {
    this.tell({ off: true });
    this.shots.dispose();
    this.works.dispose();
    for (const o of [this.arms?.g, this.armour?.group, this.chopper?.group, ...this.things.values()])
      if (o) this.v.scene.remove(o);
    for (const o of [this.armour?.group, this.chopper?.group])
      o?.traverse((m: T.Object3D) => {
        if (m instanceof T.Mesh) m.geometry.dispose();
      });
  }
}
const r2 = (v: number) => Math.round(v * 100) / 100,
  TURN = new T.Matrix4().makeRotationY(Math.PI),
  ROOM = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
/** The first gamepad with a stick, if the browser gives any. */
const pad = () => {
  for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.axes.length >= 4) return p;
  return null;
};
