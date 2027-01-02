/** Everything that moves outside trips: crowds, wildlife, boats, planes, building sites, armies, explosions, underground. */

import {
  type BuildingDTO,
  cx,
  cy,
  FIELD,
  type FxDTO,
  greenLook,
  heart,
  idx,
  inMap,
  isGreen,
  isHarbour,
  isMarvel,
  MAP,
  OLD_STANDS,
  OPEN_AIR,
  PACK,
  quayOf,
  ROUTE_HUES,
  type Side,
  STANDS,
  TICKS_PER_DAY,
  UNIONS,
  UNIT_KINDS,
  UNITS,
  WATER,
  type WildDTO,
} from '@mandat/shared';
import * as T from 'three';
import { on, S } from '../state.ts';
import { reachOf } from './beasts.ts';
import { wake } from './boats.ts';
import { Raw } from './build.ts';
import { Convoys } from './convoy.ts';
import { Drift } from './drift.ts';
import { Dust, disc, fireball, soft } from './dust.ts';
import { FOOT, stroke } from './excavator.ts';
import { CLOSE_UP, Field, type PutVehicle } from './field.ts';
import { FOLK, GAIT, stroll, tread } from './gaits.ts';
import { Gale } from './gale.ts';
import { Garrisons } from './garrison.ts';
import { type Clocks, PENS, phase, rides } from './leisure.ts';
import { uni } from './look.ts';
import { Menagerie } from './menagerie.ts';
import { Meteor } from './meteor.ts';
import { gear, MAST } from './models.ts';
import type { Sign } from './parade.ts';
import { Repairs } from './repairs.ts';
import { busy, craned, hoist, mast } from './rise.ts';
import { Rockets } from './rockets.ts';
import { Ruins } from './ruins.ts';
import { inkFor, Slogans, wordsFor } from './slogans.ts';
import { AIR } from './solids.ts';
import { TEAMS } from './teams.ts';
import { bore, depthOf } from './tunnel.ts';
import type { View } from './view.ts';
import { beam, FOUNTAIN, POLES, WHEEL } from './wonders.ts';
import { Yards } from './yards.ts';

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
export const TEAM = TEAMS;
/** How much larger than their drawing the fishing boats and yachts are, some ten metres long, and the ships at war. */
const BOAT = 2.3,
  WARSHIP = 2.4;
export const SEA = (WATER - 0.45) * 0.34;
interface Boat {
  port: number;
  k: 'sail' | 'trawler';
  x: number;
  z: number;
  a: number;
  /** Berth, and where it is going. */
  hx: number;
  hz: number;
  tx: number;
  tz: number;
  /** 0 moored, 1 going out, 2 fishing, 3 coming home. */
  mode: number;
  until: number;
  v: number;
}
const UP = new T.Vector3(0, 1, 0);
/** Paints of shopping and school bags, briefcases and flowers. */
const BAGS = ['#f0ece0', '#c8372f', '#5d8a56', '#d9a441', '#2f6fae', '#b9855a'],
  CASES = ['#4a3222', '#23252b', '#6b4526'],
  BLOOMS = ['#e0567a', '#f2c14e', '#ffffff', '#b06ac0'];
/** What people come to see from the sky. */
interface Fx {
  k: FxDTO['k'] | 'open' | 'flag';
  t: number;
  x: number;
  y: number;
  z: number;
  r: number;
  X: number;
  Y: number;
  Z: number;
  arc: number;
}

/** Painted in the colours of their army, see camo.ts. */
const ARMY = new Set(['rocket', 'eng', 'heavy', 'heavyTop', 'tankTop', 'aa', 'heli', 'inf', 'tank', 'art', 'air']);
/** Parts drawn in white on these models take the colour of the instance. */
const TINTED = new Set([
  'rocket',
  'eng',
  'heavy',
  'heavyTop',
  'tankTop',
  'aa',
  'heli',
  'inf',
  'tank',
  'art',
  'air',
  'ship',
  'sub',
  'dog',
  'basset',
  'cat',
  'goat',
  'hen',
  'bird',
  'gull',
  'pigeon',
  'cow',
  'sheep',
  'pig',
  'rabbit',
  'deer',
  'boar',
  'fox',
  'wolf',
  'bear',
  'goose',
  'stork',
  'horse',
  'chamois',
  'elephant',
  'giraffe',
  'zebra',
  'cart',
  'horsey',
  'lynx',
  'duck',
  'squirrel',
  'butterfly',
  'gooseUp',
  'storkUp',
  'salmon',
  'tractor',
  'trawler',
  'sail',
  'sign',
  'umbrella',
  'parasol',
  'bag',
  'satchel',
  'bouquet',
  'muzzle',
  'towel',
  'spark',
]);

interface Track {
  x: number;
  z: number;
  a: number;
  up: number;
  seen: number;
}
type Herd = WildDTO['herds'][number];
/** Colours of the four cities. */
const FLAGS = ['#2f5fa8', '#c0392f', '#2f7d57', '#d79a2b'];
/** Buildings with a part that moves, besides those that fly a flag. */
/** Models of the cars at rest, and their paint. */
const MOVERS = new Set(['wheel', 'observatory', 'lighthouse', 'fountain', ...OPEN_AIR, 'fair', 'zoo']);
/** Distance from the start of a line to its `n`th corner. */
function lengthTo(p: number[], n: number) {
  let l = 0;
  for (let k = 1; k <= n; k++) l += Math.hypot(cx(p[k]) - cx(p[k - 1]), cy(p[k]) - cy(p[k - 1]));
  return l;
}
export class Life {
  private m: Record<string, T.InstancedMesh> = {};
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private e = new T.Euler();
  private c = new T.Color();
  /** Smoothed position of each herd and each rescue vehicle. */
  private tracks = new Map<string, Track>();
  private dark!: T.InstancedMesh;
  private boats: Boat[] = [];
  private foam!: T.InstancedMesh;
  readonly zoo: Menagerie;
  /** Clocks of the rides of each funfair in sight: train, carousel, tower. */
  readonly fairs = new Map<number, Clocks>();
  /** Seconds since the last picture, on the clock of the town. */
  private step = 0;
  /** A ride that is running ends its run, even when it rains or when the park closes: then it stays at its platform. */
  private fairClock(id: number, open: boolean): Clocks {
    let t = this.fairs.get(id);
    if (!t) this.fairs.set(id, (t = [id * 7, id * 11, id * 5]));
    for (const i of [0, 1, 2]) if (open || !phase(t[i], i)[1]) t[i] += this.step;
    return t;
  }
  private was = 0;
  private aloft = 0;
  private sailed = 0;
  private fly = 5;
  private flights: { x: number; z: number; y?: number; up: number; t: number; id: number }[] = [];
  private fx: Fx[] = [];
  private lines: T.LineSegments;
  private blast: T.InstancedMesh;
  private bits: T.InstancedMesh;
  private puff: T.InstancedMesh;
  private walls: T.Mesh;
  private pylons: T.Mesh;
  private wires: T.LineSegments;
  private rainfall!: T.InstancedMesh;
  private jets: T.InstancedMesh;
  private v3 = new T.Vector3();
  private up = new T.Vector3(0, 1, 0);
  private beams = beam();
  private under = new T.Group();
  private bars!: T.InstancedMesh;
  private rings!: T.InstancedMesh;
  ruins!: Ruins;
  /** Soldiers and vehicles seen up close. */
  field!: Field;
  private drilled = 0;
  gale!: Gale;
  meteor!: Meteor;
  private last = 0;
  private popAt = 0;
  shake = 0;
  readonly repairs: Repairs;
  /** What a flood carries. */
  readonly drift: Drift;
  private yards: Yards;
  constructor(
    private v: View,
    private mat: T.Material,
    people: T.Material,
    army: T.Material,
  ) {
    for (const [k, n] of [
      ['inf', 260],
      ['rocket', 160],
      ['eng', 80],
      ['tank', 240],
      ['heavy', 160],
      ['heavyTop', 160],
      ['tankTop', 240],
      ['aa', 120],
      ['heli', 80],
      ['rotor', 80],
      ['digger', 60],
      ['house', 60],
      ['boom', 60],
      ['stick', 60],
      ['art', 120],
      ['air', 80],
      ['ship', 80],
      ['sub', 60],
      ['rabbit', 260],
      ['deer', 160],
      ['boar', 120],
      ['fox', 60],
      ['wolf', 60],
      ['bear', 24],
      ['goose', 160],
      ['stork', 40],
      ['horse', 60],
      ['chamois', 120],
      ['lynx', 24],
      ['elephant', 24],
      ['giraffe', 32],
      ['zebra', 40],
      ['cart', 40],
      ['horsey', 112],
      ['lift', 8],
      ['duck', 160],
      ['squirrel', 120],
      ['butterfly', 90],
      ['firefly', 160],
      ['gooseUp', 160],
      ['storkUp', 40],
      ['salmon', 80],
      ['plane', 60],
      ['planeDown', 44],
      ['spray', 160],
      ['dog', 90],
      ['basset', 60],
      ['cat', 60],
      ['goat', 60],
      ['hen', 160],
      ['bird', 220],
      ['gull', 60],
      ['pigeon', 120],
      ['cow', 120],
      ['sheep', 160],
      ['pig', 120],
      ['sail', 40],
      ['trawler', 40],
      ['plank', 160],
      ['balloon', 6],
      ['snowman', 90],
      ['umbrella', 900],
      ['bag', 700],
      ['satchel', 500],
      ['bouquet', 120],
      ['parasol', 160],
      ['rifle', 60],
      ['muzzle', 12],
      ['towel', 320],
      ['spark', 1500],
      ['sign', 300],
      ['podium', 8],
      ['crane', 60],
      ['mast', 400],
      ['load', 60],
      ['cable', 60],
      ['wheel', 8],
      ['gondola', 96],
      ['dome', 8],
      ['pole', 160],
      ['cloth', 1280],
      ['kite', 40],
      ['tractor', 40],
      ['telecab', 160],
      ['skis', 160],
      ['board', 60],
      ['groomer', 8],
    ] as const) {
      // Sparks shine by themselves; everything else takes the light of the scene.
      const own =
          k === 'spark' || k === 'spray' || k === 'firefly'
            ? new T.MeshBasicMaterial({ toneMapped: false })
            : ARMY.has(k)
              ? army
              : TINTED.has(k)
                ? people
                : mat,
        i = new T.InstancedMesh(gear(k), own, n);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = true;
      i.receiveShadow = true;
      this.m[k] = i;
      v.scene.add(i);
    }
    const add = (g: T.BufferGeometry, m: T.Material, n: number) => {
      const i = new T.InstancedMesh(g, m, n);
      i.count = 0;
      i.frustumCulled = false;
      v.scene.add(i);
      return i;
    };
    this.zoo = new Menagerie(v, this);
    const wash = new T.MeshBasicMaterial({ color: '#eef8fa', transparent: true, opacity: 0.55, depthWrite: false });
    wash.vertexColors = true;
    wash.side = T.DoubleSide;
    wash.forceSinglePass = true;
    this.foam = add(wake(), wash, 80);
    this.blast = add(new T.PlaneGeometry(2, 2), fireball(), 80);
    this.bits = add(new T.DodecahedronGeometry(0.045, 0), new T.MeshLambertMaterial({ color: '#6b5a4c' }), 600);
    this.puff = add(disc(0.3), soft('#8d857b', 0.55), 600);
    this.rainfall = add(
      new T.BoxGeometry(0.05, 0.05, 0.05),
      new T.MeshBasicMaterial({ color: '#cfe9f5', transparent: true, opacity: 0.8 }),
      400,
    );
    this.dark = add(disc(0.34), soft('#3a3734', 0.42), 2400);
    this.jets = add(
      new T.SphereGeometry(1, 6, 5),
      new T.MeshLambertMaterial({
        color: '#e4f3f8',
        emissive: '#5f8794',
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
      2400,
    );
    const flat = { depthTest: false, transparent: true, toneMapped: false };
    this.bars = add(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(flat), 600);
    this.bars.renderOrder = 8;
    const ring = new T.RingGeometry(0.86, 1, 32);
    ring.rotateX(-Math.PI / 2);
    this.rings = add(ring, new T.MeshBasicMaterial({ ...flat, color: '#8dffb0', opacity: 0.9 }), 200);
    this.rings.renderOrder = 7;
    const dust = new Dust(v.scene);
    this.field = new Field(
      v.scene,
      dust,
      (x, z) => Math.max(SEA, v.yRoad(x, z)) - 0.02,
      (x, z) => Math.max(SEA, v.pilot.on ? v.solids.stairs(x, z) : v.yRoad(x, z)) - AIR,
      (x, z, id) => v.around(x, z, id),
    );
    this.yards = new Yards(v.scene, mat, v);
    this.repairs = new Repairs(v.scene, mat, (x, z) => v.yRoad(x, z), v.paving);
    this.drift = new Drift(v.scene, mat, (x, z) => v.yAt(x, z));
    this.garrisons = new Garrisons(
      v.scene,
      dust,
      {
        shape: (id) => v.shape(id),
        base: (b) => v.yBase(b.x, b.y, b.n),
        tall: (b) => v.tall(b),
        facing: (b) => v.facing(b),
      },
      (x, y, z, r, sec) => this.field.muzzle(x, y, z, r, sec),
    );
    this.convoys = new Convoys(
      v.scene,
      mat,
      (x, z) => v.yRoad(x, z),
      (x, z) => v.yAt(x, z),
    );
    this.ruins = new Ruins(v.scene, mat, () => v.shell(), v, dust);
    this.rockets = new Rockets(v.scene, dust, (x, z) => Math.max(SEA, v.yAt(x, z)));
    this.gale = new Gale(v.scene, dust, (x, z) => Math.max(SEA, v.yAt(x, z)));
    this.meteor = new Meteor(
      v.scene,
      dust,
      (x, z) => Math.max(SEA, v.yAt(x, z)),
      () => this.rockets.blind(),
      SEA,
    );
    this.beams.count = 0;
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 4;
    v.scene.add(this.beams);
    const lg = new T.BufferGeometry();
    lg.setAttribute('position', new T.BufferAttribute(new Float32Array(200 * 6), 3));
    this.lines = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#ffe08a', toneMapped: false }));
    this.lines.frustumCulled = false;
    v.scene.add(this.lines);
    this.walls = new T.Mesh(new T.BufferGeometry(), mat);
    this.walls.castShadow = this.walls.receiveShadow = true;
    this.walls.frustumCulled = false;
    this.under.visible = false;
    this.pylons = new T.Mesh(new T.BufferGeometry(), mat);
    this.pylons.castShadow = true;
    this.pylons.frustumCulled = false;
    this.wires = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#4a5257' }));
    this.wires.frustumCulled = false;
    v.scene.add(this.walls, this.under, this.pylons, this.wires);
    on('fx', (l?: never) => {
      for (const f of (l ?? []) as FxDTO[]) this.boom(f);
    });
  }
  readonly garrisons: Garrisons;
  private convoys: Convoys;
  private rockets: Rockets;
  private boom(f: FxDTO) {
    this.v.pilot?.war?.hear(f);
    const window = this.garrisons.hear(f, performance.now() / 1000);
    if (!window) this.field.hear(f, performance.now() / 1000);
    const t = performance.now() / 1000 + Math.random() * 0.5;
    if (this.fx.length > 160) this.fx.shift();
    const g = (x: number, y: number) => Math.max(SEA, this.v.yAt(x, y)) + 0.12;
    if (f.k === 'shot') {
      const hi = f.u === 'art' || f.u === 'ship' ? 2.4 : 0;
      this.fx.push({
        k: 'shot',
        t,
        x: window?.x ?? f.x,
        y: window ? window.y + 0.06 : g(f.x, f.y),
        z: window?.z ?? f.y,
        X: f.X,
        Y: f.u === 'sam' ? 6 : (this.garrisons.height(f.X, f.Y) ?? g(f.X, f.Y)),
        Z: f.Y,
        r: 0,
        arc: hi,
      });
      return;
    }
    const sec = performance.now() / 1000;
    if (f.k === 'toil') return this.v.outdoors.begin(f);
    if (f.k === 'street') return this.v.streets.begin(f);
    if (f.k === 'mend') {
      if (this.v.paving.length < 40) this.v.paving.push({ x: f.x, z: f.y, till: sec + 45 });
      return;
    }
    if (f.k === 'smoke') return this.garrisons.fumes(f.id ?? 0, sec);
    if (f.k === 'boom' || f.k === 'nuke' || f.k === 'meteor') this.v.shock.blast(f.x, f.y, f.r, sec);
    if (f.k === 'nuke') return this.rockets.nuke(f.x, f.y, sec);
    if (f.k === 'meteor') return this.meteor.land(f.x, f.y, f.r, sec);
    if (f.k === 'launch') return this.rockets.launch(f.x, f.y, sec, f.r);
    if ((f.k === 'collapse' || f.k === 'raze') && f.id) {
      // Brought down by the player, blow after blow: it does not fall a second time.
      if (this.v.razed.delete(f.id)) return void S.fallen.delete(f.id);
      this.ruins.fall(f.id, performance.now() / 1000, f.k === 'raze');
      return;
    }
    this.fx.push({ k: f.k, t, x: f.x, y: g(f.x, f.y), z: f.y, r: f.r, X: 0, Y: 0, Z: 0, arc: 0 });
    if (f.k === 'quake' || f.k === 'collapse') {
      const d = Math.hypot(f.x - this.v.target.x, f.y - this.v.target.z);
      this.shake = Math.max(
        this.shake,
        Math.max(0, 1 - d / (this.v.zoom * (f.k === 'quake' ? 3 : 1))) * (f.k === 'quake' ? 1.1 : 0.3),
      );
    }
    if (f.k === 'boom') {
      const d = Math.hypot(f.x - this.v.target.x, f.y - this.v.target.z);
      this.shake = Math.max(this.shake, Math.max(0, 1 - d / this.v.zoom) * 0.35);
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++) {
          const X = Math.floor(f.x) + a,
            Y = Math.floor(f.y) + b;
          if (inMap(X, Y) && Math.hypot(a, b) <= f.r)
            S.scar[idx(X, Y)] = Math.min(255, S.scar[idx(X, Y)] + 150 - Math.hypot(a, b) * 45);
        }
    }
  }
  /** Mark on the ground where an order was given. */
  flag(x: number, z: number, attack: unknown) {
    this.fx.push({
      k: 'flag',
      t: performance.now() / 1000,
      x,
      y: Math.max(SEA, this.v.yAt(x, z)) + 0.05,
      z,
      r: attack ? 1 : 0,
      X: 0,
      Y: 0,
      Z: 0,
      arc: 0,
    });
  }
  /** Time of each crane, in seconds of work. It finishes what it holds, then stands still until somebody is back. */
  private cranes = new Map<number, number>();
  private swing(b: BuildingDTO, dt: number): number {
    const t = this.cranes.get(b.id) ?? (b.id * 7.3) % 24,
      next = busy(b) || t % 24 > 0.5 ? t + dt : t;
    this.cranes.set(b.id, next);
    return next;
  }
  put(
    k: string,
    i: number,
    x: number,
    y: number,
    z: number,
    ry: number,
    sc = 1,
    col?: string | number | T.Color,
    rx = 0,
    rz = 0,
    /** What the body does, see GAIT in view.ts. */
    gait = 1,
    /** Which animal it is: its legs then follow the ground it covers. */
    who = -1,
  ) {
    const m = this.m[k];
    if (i >= m.instanceMatrix.count) return;
    if (who >= 0) this.walks(m, k, i, who, x, z, sc, gait);
    this.m4.compose(
      this.p.set(x, y, z),
      this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')),
      this.s.set(sc, sc * gait, sc),
    );
    m.setMatrixAt(i, this.m4);
    if (col) m.setColorAt(i, this.c.set(col));
  }
  /** Where each animal was when last drawn, and how far its step had gone. */
  private treads = new Map<string, Map<number, [x: number, z: number, phase: number]>>();
  /** Reach of the legs of each kind, measured on its model. */
  private reaches = new Map<string, number>();
  private walks(m: T.InstancedMesh, k: string, i: number, who: number, x: number, z: number, sc: number, gait: number) {
    const g = m.geometry;
    let a = g.getAttribute('trod') as T.InstancedBufferAttribute | undefined;
    if (!a) {
      a = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count), 1);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute('trod', a);
      this.reaches.set(k, reachOf(g));
    }
    let l = this.treads.get(k);
    if (!l) this.treads.set(k, (l = new Map()));
    const o = l.get(who);
    if (!o) {
      if (l.size > 900) l.clear();
      l.set(who, [x, z, 1 + (who % 6)]);
      a.setX(i, 1 + (who % 6));
      return;
    }
    const way = Math.hypot(x - o[0], z - o[1]);
    // Lost from sight and found again elsewhere: it did not run there.
    if (gait > 1 && way < 0.6)
      o[2] = 1 + ((o[2] - 1 + tread(way, this.reaches.get(k)! * sc * (gait >= GAIT.run ? 1.5 : 1))) % (Math.PI * 2));
    [o[0], o[1]] = [x, z];
    a.setX(i, o[2]);
  }
  done(k: string, n: number) {
    const m = this.m[k];
    m.count = Math.min(n, m.instanceMatrix.count);
    const steps = m.geometry.getAttribute('trod');
    if (n && steps) steps.needsUpdate = true;
    if (n) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  /** Floating pontoons for the small boats, beside each port: x, y, z, heading, pitch. */
  private jetties: number[][] = [];
  /** From the shore, straight to the water, and a little further. */
  private jetty(x0: number, z0: number, a: number, long: number, top: number) {
    const m = Math.round(long / 0.262),
      low = SEA + 0.07,
      slope = 4;
    for (let i = 0; i <= m; i++) {
      const d = (i + 0.5) * 0.262,
        x = x0 + Math.sin(a) * d,
        z = z0 + Math.cos(a) * d;
      this.jetties.push([
        x,
        Math.max(top + (low - top) * Math.min(1, i / slope), low),
        z,
        a,
        i < slope ? Math.atan2((top - low) / slope, 0.262) : 0,
      ]);
    }
  }
  /**
   * Where the fishing boats and the yachts of a port moor: on both sides of a pontoon that carries on from its quay, or
   * from the land beside it. Ships need that quay for themselves.
   */
  private marina(p: BuildingDTO): [x: number, z: number, a: number][] {
    const top = this.v.yBase(p.x, p.y, p.n) + 0.02,
      open = (x: number, z: number) => this.wet(x, z);
    if (isHarbour(p.type, p.n) && p.look) {
      const q = quayOf(p, ((p.look - 1) & 3) as Side);
      for (const s of [1, -1]) {
        const at = (k: number, far: number) =>
          [q.x + q.a * s * (p.n / 2 + k) + q.u * far, q.z + q.c * s * (p.n / 2 + k) + q.v * far] as const;
        // Three cells of water beside the quay, a little back from it.
        let free = true;
        for (let k = 0.5; k < 3.6; k++) for (const f of [-1.5, -0.5, 0.5]) free &&= open(...at(k, f));
        if (!free) continue;
        const [x, z] = at(0, -0.55),
          a = Math.atan2(q.a * s, q.c * s),
          out = Math.atan2(q.u, q.v);
        this.jetty(x, z, a, 3.3, top);
        return [1.45, 2.25, 3.05].flatMap((k) => [
          [...at(k, 0.05), out] as [number, number, number],
          [...at(k, -1.15), out + Math.PI] as [number, number, number],
        ]);
      }
      return [];
    }
    // A port of an older game: straight from its edge to the nearest water.
    let best: [number, number] | null = null,
      bd = 5;
    for (let z = p.y - 3; z < p.y + p.n + 3; z++)
      for (let x = p.x - 3; x < p.x + p.n + 3; x++) {
        const d = Math.max(p.x - x - 0.5, x + 0.5 - p.x - p.n, 0) + Math.max(p.y - z - 0.5, z + 0.5 - p.y - p.n, 0);
        if (d < bd && open(x + 0.5, z + 0.5)) [best, bd] = [[x + 0.5, z + 0.5], d];
      }
    if (!best) return [];
    const [cx, cz] = [p.x + p.n / 2, p.y + p.n / 2],
      east = Math.abs(best[0] - cx) > Math.abs(best[1] - cz),
      [u, w] = east ? [Math.sign(best[0] - cx), 0] : [0, Math.sign(best[1] - cz)],
      from = east ? [cx + (u * p.n) / 2, best[1]] : [best[0], cz + (w * p.n) / 2],
      a = Math.atan2(u, w);
    this.jetty(from[0], from[1], a, bd + 2.2, top);
    return [0.7, 1.5].flatMap((k) =>
      [-1, 1].map((s): [number, number, number] => [
        from[0] + u * (bd + k) + w * s * 0.55,
        from[1] + w * (bd + k) - u * s * 0.55,
        a + (s * Math.PI) / 2,
      ]),
    );
  }
  /** Boats belong to a port: no port, no boat. Each has its berth, and a fishing ground it can reach in a straight line. */
  private populate() {
    const ports = [...S.buildings.values()].filter((b) => b.type === 'port' && !b.st);
    this.boats = this.boats.filter((b) => ports.some((p) => p.id === b.port));
    this.jetties.length = 0;
    for (const p of ports) {
      const berths = this.marina(p).filter(([x, z]) => this.wet(x, z));
      if (this.boats.some((b) => b.port === p.id)) continue;
      for (const [i, [x, z, a]] of berths.entries()) {
        this.boats.push({
          port: p.id,
          k: i % 2 ? 'sail' : 'trawler',
          x,
          z,
          a,
          hx: x,
          hz: z,
          tx: x,
          tz: z,
          mode: 0,
          until: this.v.roamed + Math.random() * 25,
          v: 0.28 + Math.random() * 0.14,
        });
      }
    }
  }
  private wet = (x: number, z: number) =>
    x > 0 &&
    z > 0 &&
    x < MAP &&
    z < MAP &&
    S.h[idx(Math.floor(x), Math.floor(z))] < WATER &&
    !S.at[idx(Math.floor(x), Math.floor(z))];
  /** Open water all the way, with room on both sides. */
  private clear(x: number, z: number, X: number, Z: number) {
    const d = Math.hypot(X - x, Z - z),
      n = Math.ceil(d / 0.4),
      u = ((Z - z) / d) * 0.45,
      w = (-(X - x) / d) * 0.45;
    for (let i = 1; i <= n; i++) {
      const a = x + ((X - x) * i) / n,
        b = z + ((Z - z) * i) / n;
      if (!this.wet(a, b) || (i > 3 && (!this.wet(a + u, b + w) || !this.wet(a - u, b - w)))) return false;
    }
    return true;
  }
  /** At the quay, on the way out, on the fishing ground, on the way home. */
  private harbour(t: number, dt: number, sec: number) {
    this.v.traffic.channels.freeze(dt, uni.ice.value);
    const n = { sail: 0, trawler: 0 };
    let foam = 0;
    const pack = uni.ice.value > PACK * 0.7,
      rough = pack || /storm|snow|hail/.test(S.weather.kind);
    for (const [i, b] of this.boats.entries()) {
      if (b.mode % 2 === 0 && t > b.until && !(b.mode === 0 && rough)) {
        if (b.mode === 2) [b.tx, b.tz, b.mode] = [b.hx, b.hz, 3];
        else
          for (let k = 0; k < 14 && !b.mode; k++) {
            const a = Math.random() * 6.283,
              r = 5 + Math.random() * 20,
              x = b.x + Math.sin(a) * r,
              z = b.z + Math.cos(a) * r;
            if (this.clear(b.x, b.z, x, z)) [b.tx, b.tz, b.mode] = [x, z, 1];
          }
        if (!b.mode) b.until = t + 8;
      }
      const go = b.mode % 2 === 1,
        left = Math.hypot(b.tx - b.x, b.tz - b.z);
      if (go) {
        const want = Math.atan2(b.tx - b.x, b.tz - b.z) - b.a,
          da = Math.atan2(Math.sin(want), Math.cos(want)),
          // A ship on its course has the right of way: nobody stops sixty metres of steel.
          held = this.v.traffic.afloat.some(
            (s) =>
              Math.hypot(s.x - b.x, s.z - b.z) < 3.4 && (s.x - b.x) * Math.sin(b.a) + (s.z - b.z) * Math.cos(b.a) > 0.2,
          ),
          v = held ? 0 : Math.min(b.v, 0.05 + left * 0.35) * (Math.abs(da) > 0.5 ? 0.12 : 1) * dt;
        b.a += Math.max(-1, Math.min(1, da * 2)) * Math.min(1, dt * 0.8);
        b.x += Math.sin(b.a) * v;
        b.z += Math.cos(b.a) * v;
        if (uni.ice.value > 0.06) this.v.traffic.channels.cut(b.x, b.z, b.a, 0.06 * BOAT, 0.16 * BOAT);
        if (left < 0.12) {
          b.mode = b.mode === 1 ? 2 : 0;
          b.until = t + (b.mode ? 14 : 18) + Math.random() * 25;
        }
      } else if (b.mode === 2 && pack) [b.tx, b.tz, b.mode] = [b.hx, b.hz, 3];
      else if (b.mode === 2) b.a += Math.sin(t * 0.1 + i) * 0.05 * dt;
      // Caught at its berth, a boat no longer rocks.
      const swell = (1 + S.weather.wind * 1.6) * (1 - Math.min(1, uni.ice.value * 2)),
        y = SEA + 0.004 + Math.sin(sec * 1.3 + i) * 0.008 * swell,
        big = BOAT;
      this.put(
        b.k,
        n[b.k]++,
        b.x,
        y,
        b.z,
        b.a,
        big,
        [0xffffff, 0xffe9d8, 0xdfeefa][i % 3] - i,
        Math.sin(sec * 1.1 + i * 2) * 0.03 * swell,
        Math.sin(sec * 0.9 + i) * 0.045 * swell,
      );
      if (go && dt && left > 0.6 && foam < 80) {
        this.m4.compose(this.p.set(b.x, SEA + 0.012, b.z), this.q.setFromAxisAngle(UP, b.a), this.s.setScalar(big));
        this.foam.setMatrixAt(foam++, this.m4);
      }
    }
    this.jetties.forEach((j, i) => {
      this.put('plank', i, j[0], j[1], j[2], j[3], 1, undefined, j[4]);
    });
    this.done('plank', this.jetties.length);
    this.done('sail', n.sail);
    this.done('trawler', n.trawler);
    this.foam.count = foam;
    if (foam) this.foam.instanceMatrix.needsUpdate = true;
  }
  /** See `Rockets.gaze`. */
  gaze(sec: number) {
    return this.rockets.gaze(this.v.target.x, this.v.target.z, sec);
  }
  update(sec: number, night: number) {
    this.rockets.update(sec);
    this.convoys.update(this.v.below);
    this.shake = Math.max(this.shake, Math.max(this.rockets.shake, this.meteor.shake) * 0.9);
    this.ruins.update(sec);
    for (const [x, z, k] of this.ruins.shocks) {
      const d = Math.hypot(x - this.v.target.x, z - this.v.target.z);
      this.shake = Math.max(this.shake, Math.max(0, 1 - d / (this.v.zoom * 1.6)) * k * 0.4);
    }
    let dig = 0;
    const { x: tx, z: tz } = this.v.target;
    this.repairs.update(
      sec,
      Math.min(0.1, sec - this.last),
      tx,
      tz,
      this.v.zoom < 45 ? this.v.zoom * 1.7 + 8 : 0,
      this.v.below,
    );
    this.drift.update(Math.min(0.1, sec - this.last), sec, tx, tz, this.v.zoom * 1.5 + 4, this.v.below);
    this.yards.update(sec, Math.min(0.1, sec - this.last), tx, tz, this.v.zoom, this.v.yaw, night, this.v.below);
    // `way`: where the tracks point, when the house has turned on them.
    for (const [x, y, z, a, reach, way = a] of [...this.ruins.diggers(sec), ...this.yards.digging]) {
      const arm = stroke(reach),
        at = (side: number, on: number) =>
          [x + Math.cos(a) * side + Math.sin(a) * on, z - Math.sin(a) * side + Math.cos(a) * on] as const,
        [bx, bz] = at(FOOT.x, FOOT.z),
        [sx, sz] = at(FOOT.x, arm.pin[0]);
      this.put('digger', dig, x, y, z, way);
      this.put('house', dig, x, y, z, a);
      this.put('boom', dig, bx, y + FOOT.y, bz, a, 1, undefined, arm.boom);
      this.put('stick', dig++, sx, y + arm.pin[1], sz, a, 1, undefined, arm.stick);
    }
    for (const k of ['digger', 'house', 'boom', 'stick']) this.done(k, dig);
    if (this.v.below) {
      for (const k in this.m) this.m[k].count = 0;
      this.jets.count = this.beams.count = this.foam.count = 0;
      this.last = sec;
      return;
    }
    const dt = Math.min(0.05, sec - this.last),
      Z = this.v.zoom,
      near = Z < 60;
    this.last = sec;
    if (sec - this.popAt > 12) {
      this.popAt = sec;
      this.populate();
    }
    const lived = this.v.lived,
      step = Math.min(0.2, Math.max(0, lived - this.was)),
      sailed = Math.min(1.5, Math.max(0, this.v.roamed - this.sailed));
    this.was = lived;
    this.sailed = this.v.roamed;
    this.step = step;
    this.wildlife(sec, dt, near);
    this.zoo.update(lived, step, sec, night);
    this.harbour(this.v.roamed, sailed, sec);
    this.season(night);
    this.townscape(sec, night, near);
    // Building sites
    let n = 0,
      lengths = 0;
    for (const b of S.buildings.values()) {
      if (!craned(b) || n >= 60) continue;
      const k = b.n,
        size = 0.55 + b.f * 0.11 + k * 0.2 + (isMarvel(b.type) ? 0.6 : 0),
        y = this.v.yBase(b.x, b.y, k),
        slab = this.v.decks.get(b.id)?.h ?? 0.1,
        // It climbs with the works, one length of mast at a time.
        up = Math.min(400 - lengths, mast(slab, 1.45 * size, MAST * size)),
        lift = up * MAST * size,
        jib = lift + 1.45 * size,
        c = hoist(this.swing(b, dt), slab, jib),
        // It swings from the pile in the corner to the middle of the works.
        a = b.id % 4 > 1 ? 2.4 + c.turn : 2.4 - c.turn,
        [X, Z] = [b.x + k - 0.08, b.y + 0.08],
        [x, z] = [X + Math.cos(a) * 0.6 * size, Z - Math.sin(a) * 0.6 * size];
      for (let i = 0; i < up; i++) this.put('mast', lengths++, X, y + i * MAST * size, Z, a, size);
      this.put('crane', n, X, y + lift, Z, a, size);
      this.put('load', n, x, y + c.hook, z, a, c.full ? 1 : 0.001);
      this.m4.makeScale(1, Math.max(0.01, jib - c.hook), 1).setPosition(x, y + c.hook, z);
      this.m.cable.setMatrixAt(n++, this.m4);
    }
    this.done('crane', n);
    this.done('mast', lengths);
    this.done('load', n);
    this.done('cable', n);
    this.units(sec);
    this.effects(sec);
    this.shake *= 0.9;
  }
  /** A building opens: a little dust, and confetti when somebody is close enough to see. */
  built(b: BuildingDTO) {
    if (this.v.zoom > 45 || Math.abs(b.x - this.v.target.x) + Math.abs(b.y - this.v.target.z) > this.v.zoom * 1.5)
      return;
    if (this.fx.length > 120) return;
    const k = b.n,
      y = this.v.yBase(b.x, b.y, k) + 0.1;
    this.fx.push({
      k: 'open',
      t: performance.now() / 1000,
      x: b.x + k / 2,
      y,
      z: b.y + k / 2,
      r: k,
      X: 0,
      Y: 0,
      Z: 0,
      arc: 0,
    });
  }
  /** What moves in a town that lives: monuments, fountains, flags in the wind, kites, tractors. */
  private townscape(sec: number, night: number, near: boolean) {
    const n = {
        wheel: 0,
        gondola: 0,
        dome: 0,
        pole: 0,
        cloth: 0,
        kite: 0,
        cart: 0,
        horsey: 0,
        lift: 0,
        elephant: 0,
        giraffe: 0,
        zebra: 0,
      },
      W = S.weather,
      R = this.v.zoom * 1.7,
      calm = !/rain|storm|hail|snow|fog/.test(W.kind),
      // Same convention as the balloons: the wind blows along (cos, sin) of its direction.
      blow = Math.atan2(Math.cos(W.dir), Math.sin(W.dir));
    let drops = 0,
      lights = 0;
    /** One jet: drops along a parabola, falling back to the basin. */
    const jet = (x: number, y: number, z: number, a: number, out: number, up: number, m: number) => {
      // A thread of water: long drops that touch one another on the way up, and come apart as they fall.
      const n = m * 3;
      for (let i = 0; i < n && drops < 2400; i++) {
        const t = (sec * 0.9 + (i + h1(i * 5.1) * 0.7) / n) % 1,
          h = up * 4 * t * (1 - t) - t * t * 0.1,
          shake = (h1(i * 3.7) - 0.5) * 0.034 * t;
        this.v3.set(Math.sin(a) * out, up * 4 * (1 - 2 * t) - 0.2 * t, Math.cos(a) * out);
        const speed = this.v3.length();
        this.m4.compose(
          this.p.set(x + Math.sin(a) * out * t + shake, y + h, z + Math.cos(a) * out * t - shake),
          this.q.setFromUnitVectors(this.up, this.v3.normalize()),
          this.s.set(
            0.0062 - t * 0.0018,
            Math.min(0.045, (0.42 * speed) / n + 0.007) * (1.1 - t * 0.5),
            0.0062 - t * 0.0018,
          ),
        );
        this.jets.setMatrixAt(drops++, this.m4);
      }
    };
    for (const b of S.buildings.values()) {
      if (b.st || Math.abs(b.x - this.v.target.x) + Math.abs(b.y - this.v.target.z) > R + 4) continue;
      const poles = POLES[b.type];
      if (!poles && !MOVERS.has(b.type)) continue;
      const k = b.n,
        rot = this.v.facing(b),
        c = Math.cos(rot),
        s = Math.sin(rot),
        X = b.x + k / 2,
        Z = b.y + k / 2,
        y = this.v.yBase(b.x, b.y, k);
      if (b.type === 'wheel') {
        const a = b.on ? sec * 0.12 + b.id : b.id;
        this.put('wheel', n.wheel++, X, y + WHEEL.y, Z, rot, 1, undefined, 0, -a);
        for (let i = 0; i < WHEEL.n; i++) {
          const t = a + (i / WHEEL.n) * 6.2832,
            u = Math.sin(t) * WHEEL.r;
          this.put(
            'gondola',
            n.gondola++,
            X + u * c,
            y + WHEEL.y + Math.cos(t) * WHEEL.r,
            Z - u * s,
            rot,
            1,
            ['#d8433b', '#f2c84b', '#2f7d57', '#3b7a9e'][i % 4],
            0,
            Math.sin(sec * 1.3 + i) * 0.07,
          );
        }
      } else if (b.type === 'fair') {
        // Closed for the night, in the rain, or without staff: everything waits at the station.
        rides(this.fairClock(b.id, !!b.on && calm), (m, u, up, w, ry, rx, col) =>
          this.put(m, n[m]++, X + u * c + w * s, y + up, Z - u * s + w * c, rot + ry, 1, col, rx),
        );
      } else if (b.type === 'zoo') {
        if (near)
          PENS.forEach((q, j) => {
            for (let i = 0; i < q.m; i++) {
              const id = b.id * 31 + j * 11 + i,
                g = stroll(id, this.v.lived, 26 + i * 5, q.w * 0.72, q.d * 0.6, q.k === 'zebra' ? 0.11 : 0.07),
                u = q.x + g.x,
                w = q.z + g.z + q.d * 0.14,
                // The last one of each pen is still a child.
                size = i && i === q.m - 1 ? 0.55 : 0.92 + h1(id) * 0.14;
              this.put(
                q.k,
                n[q.k]++,
                X + u * c + w * s,
                y + 0.026,
                Z - u * s + w * c,
                rot + g.a,
                size,
                0xffffff - Math.floor(h1(id + 2) * 14) * 0x010101,
                0,
                0,
                g.on ? GAIT.walk : GAIT.stand,
                id,
              );
            }
          });
      } else if (b.type === 'observatory')
        this.put('dome', n.dome++, X - 0.02 * s, y + 0.41, Z - 0.02 * c, rot + sec * 0.05, 1);
      else if (b.type === 'lighthouse' && b.on && night > 0.25 && lights < 12) {
        this.m4.compose(
          this.p.set(X, y + 1.36, Z),
          this.q.setFromEuler(this.e.set(0, sec * 0.55, 0)),
          this.s.setScalar(1),
        );
        this.beams.setMatrixAt(lights++, this.m4);
      } else if (near && b.type === 'fountain' && b.on) {
        const { big } = FOUNTAIN;
        jet(X, y + 0.02 + 0.2 * big, Z, 0, 0, 0.26, 10);
        for (let i = 0; i < 8; i++) jet(X, y + 0.02 + 0.122 * big, Z, (i / 8) * 6.283, 0.11, 0.07, 8);
      } else if (near && isGreen(b.type)) {
        // The fountain is turned off when it freezes, and for the night.
        const l = greenLook(b.look, b.v);
        if (!l.centre && W.temp > 1 && night < 0.92 && !b.st) {
          const big = Math.min(2.6, heart(0, b.n) / 0.17);
          jet(X, y + 0.02 + 0.2 * big, Z, 0, 0, 0.07 * big, 8);
          for (let i = 0; i < 8; i++) jet(X, y + 0.02 + 0.122 * big, Z, (i / 8) * 6.283, 0.05 * big, 0.03 * big, 5);
        }
        // Kites need a breeze, daylight and no rain.
        if (calm && night < 0.4 && W.wind > 0.25 && b.id % 3 === 0) {
          const sway = Math.sin(sec * 0.6 + b.id) * 0.4;
          this.put(
            'kite',
            n.kite++,
            X + Math.sin(blow + sway) * 1.1,
            y + 1.5 + Math.sin(sec * 0.9 + b.id) * 0.18,
            Z + Math.cos(blow + sway) * 1.1,
            blow + sway,
            0.8,
            ['#e2683c', '#3b7a9e', '#c23a6b', '#f2c84b'][b.id % 4],
            0,
            Math.sin(sec * 1.7 + b.id) * 0.3,
          );
        }
      }
      if (!poles || !near) continue;
      const col = FLAGS[b.city % FLAGS.length];
      for (const [u, w] of poles) {
        const px = X + u * c + w * s,
          pz = Z - u * s + w * c;
        this.put('pole', n.pole++, px, y, pz, 0, 1);
        // Eight strips, each hinged on the one before: the wave travels along the cloth, and droops without wind.
        const pull = Math.min(1, 0.35 + W.wind);
        let fx = px,
          fz = pz,
          fy = y + 0.475;
        for (let i = 0; i < 8; i++) {
          const a = blow + Math.sin(sec * (2 + W.wind * 5) - i * 0.55 + b.id) * (0.14 + i * 0.05),
            d = 0.033 * (0.55 + pull * 0.45);
          this.put('cloth', n.cloth++, fx, fy, fz, a, 1, i > 2 && i < 5 ? '#ffffff' : col, (1 - pull) * 0.9);
          fx += Math.sin(a) * d;
          fz += Math.cos(a) * d;
          fy -= (1 - pull) * 0.025;
        }
      }
    }
    for (const k in n) this.done(k, n[k as keyof typeof n]);
    this.jets.count = drops;
    if (drops) this.jets.instanceMatrix.needsUpdate = true;
    this.beams.count = lights;
    (this.beams.material as T.MeshBasicMaterial).opacity = 0.36 * night;
    if (lights) this.beams.instanceMatrix.needsUpdate = true;
  }
  /** What the weather leaves behind: snowmen in the parks, balloons over the fields on calm fine days. */
  private season(night: number) {
    let n = 0;
    if (S.wild.snow > 8 && this.v.zoom < 40)
      for (const b of S.buildings.values()) {
        if (b.type !== 'park' && !(b.type === 'res' && b.lv === 1 && b.id % 6 === 0)) continue;
        const x = b.x + (b.type === 'park' ? 0.3 : 0.87),
          z = b.y + (b.type === 'park' ? 0.62 : 0.87);
        this.put('snowman', n++, x, this.v.yAt(x, z) + 0.015, z, h1(b.id) * 6, 1.3 + h1(b.id + 1) * 0.5);
      }
    this.done('snowman', n);
    this.balloons(night);
  }
  /**
   * Balloons are flown by the funfair, on calm fine days: filled on its lawn, they climb, drift with the wind and leave
   * the region. None ever fades away under the eyes of the player.
   */
  private balloons(night: number) {
    const W = S.weather,
      t = this.v.roamed,
      fine = W.kind === 'clear' && W.wind < 0.5 && W.temp > 9 && night < 0.4,
      dt = Math.min(1.5, Math.max(0, t - this.aloft));
    this.aloft = t;
    if (fine && this.flights.length < 5 && t > this.fly) {
      this.fly = t + 60;
      const sights = [...S.buildings.values()].filter((b) => b.type === 'fair' && !b.st && b.on),
        b = sights[Math.floor(Math.random() * sights.length)];
      if (b) this.flights.push({ x: b.x + b.n / 2, z: b.y + b.n + 0.3, up: 0, t: 0, id: b.id });
    }
    let n = 0;
    this.flights = this.flights.filter((f) => {
      f.t += dt;
      // Filled on the ground, then the climb and a long drift; bad weather sends everybody home faster.
      if (f.t > 9) f.up += Math.min(0.26, (8 + h1(f.id) * 4 - f.up) * 0.12) * dt;
      const v = (fine ? 0.3 : 1.2) * Math.min(1, f.up / 1.5) * (0.4 + W.wind);
      f.x += Math.cos(W.dir) * v * dt;
      f.z += Math.sin(W.dir) * v * dt;
      const y = Math.max(SEA, this.v.yAt(f.x, f.z)),
        size = Math.min(1, f.t / 8);
      if (f.x < -40 || f.z < -40 || f.x > MAP + 40 || f.z > MAP + 40) return false;
      f.y = f.y === undefined ? y : f.y + (y - f.y) * Math.min(1, dt * 0.4);
      this.put('balloon', n++, f.x, f.y + Math.max(0, f.up), f.z, f.id + t * 0.02, 1.15 * size);
      return true;
    });
    this.done('balloon', n);
  }
  umbrellas(l: number[]) {
    for (let i = 0; i < l.length; i += 5)
      this.put(
        'umbrella',
        i / 5,
        l[i],
        l[i + 1],
        l[i + 2],
        l[i + 3],
        this.v.larger * FOLK,
        ['#23252b', '#c8372f', '#2747a0', '#f2b43c', '#5d8a56', '#23252b'][l[i + 4] % 6],
      );
    this.done('umbrella', l.length / 5);
  }
  /** What people carry: x, y, z, heading, identity, load, size of who carries it. */
  loads(l: number[]) {
    const n = { bag: 0, satchel: 0, bouquet: 0 },
      sc = this.v.larger * FOLK;
    for (let i = 0; i < l.length; i += 7) {
      const [x, y, z, a, id, h, tall] = l.slice(i, i + 7),
        k = h === 2 ? 'satchel' : h === 4 ? 'bouquet' : 'bag',
        c = h === 3 ? CASES : k === 'bouquet' ? BLOOMS : BAGS;
      this.put(k, n[k]++, x, y, z, a, sc * tall, c[id % c.length]);
    }
    for (const k of ['bag', 'satchel', 'bouquet'] as const) this.done(k, n[k]);
  }
  /** Follows a moving thing smoothly between two messages of the server. */
  private track(key: string, x: number, z: number, sec: number, dt: number, speed: number) {
    let t = this.tracks.get(key);
    if (!t || Math.hypot(t.x - x, t.z - z) > 14) {
      t = { x, z, a: h1(x + z) * 6, up: 0, seen: sec };
      this.tracks.set(key, t);
    }
    const dx = x - t.x,
      dz = z - t.z,
      d = Math.hypot(dx, dz),
      // The server moves it once per step: when steps rush by, it must keep up instead of trailing ten steps behind.
      f = Math.min(1, dt * Math.max(speed, 1400 / Math.max(60, S.ms || 2500)));
    if (d > 0.03) {
      const da = Math.atan2(dx, dz) - t.a;
      t.a += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 5);
    }
    t.x += dx * f;
    t.z += dz * f;
    t.seen = sec;
    return t;
  }
  /** Water bombers on their stands, wheels down. Those in the air leave theirs empty; those in the workshop too. */
  private hangars(n: Record<string, number>) {
    const Z = this.v.zoom,
      day = S.tick / TICKS_PER_DAY;
    if (Z > 60) return;
    for (const q of S.wild.planes) {
      const b = S.buildings.get(q.b);
      if (
        b?.type !== 'rescue' ||
        q.o ||
        (q.d && q.d > day) ||
        Math.abs(b.x - this.v.target.x) + Math.abs(b.y - this.v.target.z) > Z * 1.8 + 5
      )
        continue;
      const [x, z] = (b.n >= FIELD ? STANDS : OLD_STANDS)[q.s] ?? STANDS[0],
        a = this.v.facing(b),
        X = b.x + b.n / 2 + x * Math.cos(a) + z * Math.sin(a),
        P = b.y + b.n / 2 - x * Math.sin(a) + z * Math.cos(a),
        y = this.v.yBase(b.x, b.y, b.n) + 0.055;
      // Noses towards the runway: ready to go.
      this.put('plane', n.plane++, X, y, P, a + Math.PI, 1);
      this.put('planeDown', n.planeDown++, X, y, P, a + Math.PI, 1);
    }
  }
  /** Migrating birds: a V in the sky, wings beating one after the other. */
  private flock(h: Herd, t: Track, n: Record<string, number>, sec: number, dt: number, big: number) {
    t.up += (4.5 - t.up) * Math.min(1, dt);
    const k = `${h.k}Up`,
      s = Math.sin(t.a),
      c = Math.cos(t.a);
    for (let i = 0; i < h.n; i++) {
      const row = Math.ceil(i / 2),
        side = (i % 2 ? 1 : -1) * row * 0.42 * big,
        back = -row * 0.36 * big,
        x = t.x + c * side + s * back,
        z = t.z - s * side + c * back;
      this.put(
        k,
        n[k]++,
        x,
        Math.max(SEA, this.v.yAt(t.x, t.z)) + t.up + Math.sin(sec * 2 - row * 0.7) * 0.1,
        z,
        t.a,
        1.2 * big,
        0xffffff - ((i * 4099) % 0x101010),
      );
    }
  }
  /** Salmon leap out of the water in turn on their way up the river. */
  private shoal(h: Herd, t: Track, n: Record<string, number>, sec: number, big: number) {
    for (let i = 0; i < h.n; i++) {
      const p = (sec * 0.55 + h1(i + h.i) * 3) % 3,
        x = t.x + (h1(i * 3 + h.i) - 0.5) * 1.6,
        z = t.z + (h1(i * 7 + h.i) - 0.5) * 1.6;
      if (p > 0.6 || !inMap(Math.floor(x), Math.floor(z)) || S.h[idx(Math.floor(x), Math.floor(z))] >= WATER) continue;
      const u = p / 0.6;
      this.put(
        'salmon',
        n.salmon++,
        x + Math.sin(t.a) * (u - 0.5) * 0.5,
        SEA + Math.sin(u * Math.PI) * 0.28 - 0.03,
        z + Math.cos(t.a) * (u - 0.5) * 0.5,
        t.a,
        1.1 * big,
        '#ffffff',
        (u - 0.5) * 2,
      );
    }
  }
  /** Herds and rescue teams, at the very place where the simulation puts them. */
  private wildlife(sec: number, dt: number, near: boolean) {
    const n: Record<string, number> = {
        gooseUp: 0,
        storkUp: 0,
        salmon: 0,
        plane: 0,
        planeDown: 0,
        spray: 0,
      },
      Z = this.v.zoom,
      big = Math.max(1, Math.min(1.8, Z / 16));
    for (const h of S.wild.herds) {
      // A bear asleep is in its den, out of sight.
      if (h.s === 1) continue;
      // Herds on the ground are played animal by animal, see menagerie.ts.
      if (h.s !== 2 && h.k !== 'salmon') continue;
      const t = this.track(`h${h.i}`, h.x, h.y, sec, dt, 0.7);
      if (!near || Math.abs(t.x - this.v.target.x) + Math.abs(t.z - this.v.target.z) > Z * 1.8) continue;
      if (h.s === 2) this.flock(h, t, n, sec, dt, big);
      else this.shoal(h, t, n, sec, big);
    }
    for (const c of S.wild.crews) {
      // Those on wheels are part of the traffic, see sirens.ts.
      if (c.p || c.k !== 'plane') continue;
      const base = S.buildings.get(c.h),
        t = this.track(`c${c.i}`, c.x, c.y, sec, dt, 1.6),
        ground = this.v.yAt(t.x, t.z),
        low = ground < SEA - 0.02 && !c.b && !c.r,
        // Down to skim the water with the scoops out, up over the trees, back to the runway at the end.
        home = base && c.r ? Math.hypot(base.x + base.n / 2 - t.x, base.y + base.n / 2 - t.z) : 99,
        goal = low ? 0.03 : home < 3 ? 0.4 : c.b ? 2.6 : 3.4;
      t.up += (goal - t.up) * Math.min(1, dt * (low ? 2.4 : 1.1));
      const y = Math.max(ground, SEA) + 0.03 + t.up,
        roll = Math.sin(sec * 0.9 + c.i) * 0.1 * Math.min(1, t.up);
      this.put(
        'plane',
        n.plane++,
        t.x,
        y,
        t.z,
        t.a,
        1,
        undefined,
        low ? 0.02 : -Math.min(0.16, (goal - t.up) * 0.08),
        roll,
      );
      if (low && t.up < 0.4)
        for (let i = 0; i < 10; i++) {
          // Two wakes of spray behind the hull.
          const u = (sec * 1.7 + h1(i * 3 + c.i)) % 1,
            s = i % 2 ? 1 : -1,
            back = 0.1 + u * 0.8;
          this.put(
            'spray',
            n.spray++,
            t.x - Math.sin(t.a) * back + Math.cos(t.a) * s * (0.04 + u * 0.16),
            SEA + 0.03 + Math.sin(u * Math.PI) * 0.12,
            t.z - Math.cos(t.a) * back - Math.sin(t.a) * s * (0.04 + u * 0.16),
            sec + i,
            0.9,
            '#eef7fb',
          );
        }
    }
    this.hangars(n);
    for (const k in n) this.done(k, n[k]);
    if (this.tracks.size > 400) for (const [k, t] of this.tracks) if (sec - t.seen > 5) this.tracks.delete(k);
  }
  /** Dark smoke above every fire. */
  soot(fires: [number, number, number, number][], sec: number) {
    let n = 0;
    const each = fires.length > 260 ? 2 : 4,
      skip = Math.max(1, Math.ceil((fires.length * each) / 2380)),
      wind = 0.5 + S.weather.wind * 3.2,
      wx = Math.cos(S.weather.dir) * wind,
      wz = Math.sin(S.weather.dir) * wind;
    // The column leans with the wind; the hotter the fire, the higher and thicker its smoke.
    for (let i = 0; i < fires.length; i += skip) {
      const [x, y, z, s] = fires[i];
      for (let j = 0; j < each && n < 2390; j++) {
        const f = (sec * 0.2 + j / each + h1(i)) % 1;
        this.m4.compose(
          this.p.set(x + f * wx * s, y + 0.3 * s + f * (1.4 + s * 1.1), z + f * wz * s),
          this.q.identity(),
          this.s.setScalar((0.35 + f * 1.9) * (1 - f * 0.55) * (0.55 + s * 0.4)),
        );
        this.dark.setMatrixAt(n++, this.m4);
      }
    }
    // Fresh ruins, and damaged vehicles, smoke more discreetly.
    const wisp = (x: number, y: number, z: number, s: number, seed: number) => {
      for (let j = 0; j < 3 && n < 2390; j++) {
        const f = (sec * 0.24 + j / 3 + h1(seed)) % 1;
        this.m4.compose(
          this.p.set(x + f * wx * 0.5, y + f * 1.3 * s, z + f * wz * 0.5),
          this.q.identity(),
          this.s.setScalar(s * (0.3 + f * 1.1) * (1 - f * 0.7)),
        );
        this.dark.setMatrixAt(n++, this.m4);
      }
    };
    for (const [x, y, z, s] of this.ruins.smoulder(sec)) wisp(x, y, z, 0.6 + s * 0.8, x * 7 + z);
    for (const [x, y, z, n] of this.v.wounded) wisp(x + 0.1, y, z - 0.1, 0.7 + n * 0.25, x * 3 + z);
    for (const u of S.units.values())
      if (u.h < 45 && u.X && /air|heli|ship|sub/.test(u.k)) wisp(u.X, u.Y + 0.1, u.Z, 0.45, u.i);
    this.dark.count = this.v.below ? 0 : n;
    this.dark.instanceMatrix.needsUpdate = true;
  }
  private units(sec: number) {
    // Turrets too: whoever is drawn in detail must leave nothing of its simple model behind.
    const n: Record<string, number> = {
        rotor: 0,
        tankTop: 0,
        heavyTop: 0,
        ...Object.fromEntries(UNIT_KINDS.map((k) => [k, 0])),
      },
      pn = performance.now(),
      sc = this.v.pilot.on ? 1 : Math.max(1, Math.min(2.6, this.v.zoom / 22)),
      near = this.v.zoom < CLOSE_UP && !this.v.below,
      dt = Math.min(0.1, Math.max(0, sec - this.drilled)),
      put: PutVehicle = (k, x, y, z, a, s, c, soot, pitch = 0, roll = 0) => {
        n[k] ??= 0;
        this.put(k, n[k], x, y, z, a, s, TEAM[c % 4], pitch, roll);
        // Soot travels in the matrix: a hull one hundredth wider is a hull one third blacker, and nobody sees the width.
        if (soot && n[k] < this.m[k].instanceMatrix.count) {
          this.m[k].getMatrixAt(n[k], this.m4);
          this.m[k].setMatrixAt(n[k], this.m4.scale(this.s.set(1 + soot * 0.03, 1, 1)));
        }
        n[k]++;
      };
    this.drilled = sec;
    // Real bodies and the detailed armour, around the player on the ground and in the middle of a close picture.
    const on = this.v.pilot.on,
      close = !on && this.v.zoom < 11 && this.v.cast.limit > 0;
    this.field.people.eye = on && this.v.pilot.level ? this.v.pilot.cam.position : close ? this.v.target : null;
    this.v.cast.reach = close ? 12 : 5;
    this.field.foot = on ? 1 : Math.min(1.45, Math.max(1, 1 + (this.v.zoom - 11) * 0.044));
    this.field.people.begin(sec, this.v.cell);
    this.garrisons.begin();
    const moles = [...S.buildings.values()]
      .filter((b) => b.type === 'navy' && isHarbour(b.type, b.n) && b.look)
      .map((b) => quayOf(b, ((b.look - 1) & 3) as Side));
    for (const u of S.units.values()) {
      if (u.b) {
        // Drawn at the windows of its building; its badge floats over the roof, next to those of its comrades.
        [u.X, u.Y, u.Z] = this.garrisons.badge(u, sc);
        u.up = 0;
        continue;
      }
      const f = Math.min(1, (pn - u.at) / Math.max(60, Math.min(1000, S.ms || 60))),
        led = this.v.pilot.led(u.i),
        x = led ? led.x : u.px + (u.x - u.px) * f,
        z = led ? led.z : u.py + (u.y - u.py) * f,
        dx = u.x - u.px,
        dz = u.y - u.py;
      if (dx * dx + dz * dz > 1e-5) {
        let d = Math.atan2(dx, dz) - u.a;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        u.a += d * 0.14;
      } else if (u.k === 'ship' || u.k === 'sub') {
        // Moored: along the quay, whichever end is nearer.
        const q = moles.find((m) => Math.abs(x - m.x) < 4 && Math.abs(z - m.z) < 4);
        if (q) u.a += Math.atan(Math.tan(q.head - u.a)) * 0.05;
      }
      if (led) {
        u.a = led.a;
        if (UNITS[u.k].skin !== 'foot') {
          [u.X, u.Y, u.Z] = [x, led.y, z];
          continue;
        }
      }
      const sea = u.k === 'ship' || u.k === 'sub',
        fly = u.k === 'air' && dx * dx + dz * dz > 0.02;
      // Nobody flies through a tower, nor lands on a roof: over the houses a helicopter hovers.
      const wing = u.k === 'air' || u.k === 'heli',
        roof =
          wing && !this.v.landing(x, z)
            ? Math.max(this.v.clearance(x, z), this.v.clearance(x + dx * 3, z + dz * 3))
            : 0;
      if (u.k === 'air') u.up += ((fly ? Math.max(5.2, roof) : 0) - u.up) * 0.05;
      if (u.k === 'heli') u.up += (Math.max(pn - u.go < 5000 ? 1.25 : 0, roof) - u.up) * (roof > u.up ? 0.12 : 0.04);
      const y = sea
        ? SEA + (u.k === 'sub' ? -0.07 : 0.0) + Math.sin(sec * 1.4 + u.i) * 0.012
        : Math.max(this.v.yAt(x, z), SEA + 0.02) +
          (u.k === 'air' || u.k === 'heli' ? 0.08 + u.up : 0.03) +
          (u.k === 'heli' && u.up > 0.3 ? Math.sin(sec * 1.7 + u.i) * 0.05 : 0) +
          ((u.k === 'inf' || u.k === 'rocket') && f < 1 ? Math.abs(Math.sin(sec * 9 + u.i)) * 0.01 : 0);
      const lean = u.k === 'heli' && f < 1 && pn - u.go < 700 ? 0.16 : 0;
      if (!this.field.unit(u.i, u, x, y, z, sc, sec, dt, put, TEAM[u.c % 4], near, !!led))
        this.put(u.k, n[u.k]++, x, y, z, u.a, sea ? Math.max(sc, WARSHIP) : sc, TEAM[u.c % 4], lean);
      if (u.k === 'heli') this.put('rotor', n.rotor++, x, y + 0.19 * sc, z, u.up > 0.05 ? sec * 26 + u.i : u.i, sc);
      u.X = x;
      u.Y = y;
      u.Z = z;
    }
    this.garrisons.draw(this.field.people, sec, dt, near, sc * this.field.foot, this.v.zoom, (c) => TEAM[c % 4]);
    this.v.pilot.pose(this.field.people);
    this.field.finish(sec, sc, near, put, (c) => TEAM[c % 4]);
    this.field.people.end(this.v.below);
    this.badges(sc);
    for (const k in n) this.done(k, n[k]);
  }
  /** Life bars, stripes and selection rings, always facing the eye. */
  private badges(sc: number) {
    // Their size on the screen stops growing when one looks from very close.
    const z = sc * Math.min(1, 0.25 + this.v.zoom / 16),
      q = this.v.lens.quaternion,
      war = S.wars.length > 0,
      near = this.v.zoom < 46 && !this.v.pilot.on;
    let nb = 0,
      nr = 0,
      ns = 0;
    for (const u of S.units.values()) {
      const on = S.sel.has(u.i);
      if (on && u.b && nr < 200) {
        // On the ground in front of its door.
        const b = S.buildings.get(u.b);
        if (b) {
          const r = 0.3,
            a = this.v.facing(b),
            d = b.n / 2 + 0.1;
          this.m4.compose(
            this.p.set(
              b.x + b.n / 2 + Math.sin(a) * d,
              this.v.yBase(b.x, b.y, b.n) + 0.05,
              b.y + b.n / 2 + Math.cos(a) * d,
            ),
            this.q.identity(),
            this.s.set(r, 1, r),
          );
          this.rings.setMatrixAt(nr++, this.m4);
        }
      } else if (on && nr < 200) {
        const r = (u.k === 'ship' || u.k === 'heavy' || u.k === 'air' ? 0.42 : 0.3) * sc;
        this.m4.compose(this.p.set(u.X, u.Y - u.up + 0.02, u.Z), this.q.identity(), this.s.set(r, 1, r));
        this.rings.setMatrixAt(nr++, this.m4);
      }
      if (!near || !(on || u.b || (war && u.h < 100)) || nb > 596) continue;
      const w = 0.42 * z,
        y = u.Y + (UNITS[u.k].skin === 'foot' ? 0.14 * sc + 0.2 * z : 0.34 * sc),
        bar = (len: number, h: number, off: number, c: string, up = 0) => {
          this.p.set(off, up, 0).applyQuaternion(q);
          this.m4.compose(this.p.add(this.s.set(u.X, y, u.Z)), q, this.s.set(len, h, 1));
          this.bars.setMatrixAt(nb, this.m4);
          this.bars.setColorAt(nb++, this.c.set(c));
        },
        v = Math.max(0.04, u.h / 100);
      bar(w + 0.03 * z, 0.075 * z, 0, '#10161c');
      bar(w * v, 0.045 * z, (-w * (1 - v)) / 2, v > 0.6 ? '#4fd27a' : v > 0.3 ? '#f2c12e' : '#f0503c');
      for (let i = 0; i < u.r && ns < 300; i++, ns++)
        bar(0.045 * z, 0.045 * z, -w / 2 + (0.03 + i * 0.07) * z, '#ffd24a', 0.08 * z);
    }
    this.bars.count = nb;
    this.rings.count = nr;
    if (nb) {
      this.bars.instanceMatrix.needsUpdate = true;
      if (this.bars.instanceColor) this.bars.instanceColor.needsUpdate = true;
    }
    if (nr) this.rings.instanceMatrix.needsUpdate = true;
  }
  private effects(sec: number) {
    let nb = 0,
      nd = 0,
      np = 0,
      nl = 0,
      nw = 0,
      ns = 0;
    const P = this.lines.geometry.attributes.position as T.BufferAttribute;
    this.fx = this.fx.filter((f) => sec - f.t < (f.k === 'shot' || f.k === 'bolt' ? 0.5 : 4));
    for (const [x, y, z, k] of this.ruins.charges(sec)) {
      if (nb >= 80) break;
      this.m4.compose(this.p.set(x, y, z), this.q.identity(), this.s.setScalar(0.1 + k * 0.12));
      this.blast.setMatrixAt(nb, this.m4);
      this.blast.setColorAt(nb++, this.c.setRGB(1 - k, k * 0.1, 0));
    }
    for (const f of this.fx) {
      const t = sec - f.t;
      if (t < 0) continue;
      if (f.k === 'shot') {
        if (nl >= 198) continue;
        const at = (q: number) => [
            f.x + (f.X - f.x) * q,
            f.y + (f.Y - f.y) * q + Math.sin(q * Math.PI) * f.arc,
            f.z + (f.Z - f.z) * q,
          ],
          q = t / 0.5,
          a = at(q),
          b = at(Math.min(1, q + 0.16));
        P.setXYZ(nl++, a[0], a[1], a[2]);
        P.setXYZ(nl++, b[0], b[1], b[2]);
        continue;
      }
      if (f.k === 'flag') {
        // A ring that closes on the spot.
        if (t > 0.7) continue;
        const e = 0.55 - t * 0.6;
        for (let i = 0; i < 10 && ns < 1500; i++)
          this.put(
            'spark',
            ns++,
            f.x + Math.sin(i * 0.628) * e,
            f.y,
            f.z + Math.cos(i * 0.628) * e,
            i * 0.628,
            1.3,
            f.r ? '#ff5a3c' : '#8dffb0',
          );
        continue;
      }
      if (f.k === 'bolt') {
        // Broken line from the clouds, redrawn a few times: that is what makes it flash.
        const w = Math.floor(t * 14);
        let X = f.x + 0.5 + (h1(w) - 0.5) * 2,
          Z = f.z + 0.5;
        for (let i = 7; i > 0 && nl < 198; i--) {
          const X2 = i === 1 ? f.x + 0.5 : X + (h1(i * 3 + w) - 0.5) * 0.9,
            Z2 = i === 1 ? f.z + 0.5 : Z + (h1(i * 5 + w) - 0.5) * 0.9;
          P.setXYZ(nl++, X, f.y + i * 1.3, Z);
          P.setXYZ(nl++, X2, f.y + (i - 1) * 1.3, Z2);
          X = X2;
          Z = Z2;
        }
        continue;
      }
      if (f.k === 'firework') {
        // A rocket, then a sphere of sparks that slows down in the air and falls.
        const up = 0.7,
          H = 4 + h1(f.t * 7) * 2.2;
        if (t < up) this.put('spark', ns++, f.x, f.y + (H * t) / up, f.z, 0, 0.7, '#ffe9a8');
        else {
          const u = t - up,
            reach = f.r * 1.7 * (1 - Math.exp(-u * 2.6)),
            hue = h1(f.t * 3);
          for (let i = 0; i < 46 && u < 2.4; i++) {
            const a = i * 2.4,
              h = 1 - (2 * (i + 0.5)) / 46,
              w = Math.sqrt(1 - h * h);
            this.put(
              'spark',
              ns++,
              f.x + Math.sin(a) * w * reach,
              f.y + H + h * reach - u * u * 0.32,
              f.z + Math.cos(a) * w * reach,
              0,
              Math.max(0.05, 1.1 - u * 0.44),
              this.c.setHSL((hue + (i % 3 === 0 ? 0.12 : 0)) % 1, 1, 0.62),
            );
          }
        }
        continue;
      }
      if (f.k === 'drop') {
        // Tons of water let go in one curtain.
        for (let i = 0; i < 40 && nw < 400; i++) {
          const q = t * 1.5 - i * 0.02;
          if (q < 0 || q > 1.1) continue;
          this.m4.compose(
            this.p.set(
              f.x + (h1(i) - 0.5) * 2.4 + 0.5,
              f.y + 3.4 * (1 - q * q * 0.85),
              f.z + (h1(i * 3) - 0.5) * 2.4 + 0.5,
            ),
            this.q.identity(),
            this.s.set(0.7, 2.4, 0.7),
          );
          this.rainfall.setMatrixAt(nw++, this.m4);
        }
        continue;
      }
      if (f.k === 'open') {
        if (t < 2.6)
          for (let i = 0; i < 34 && ns < 1500; i++) {
            const a = h1(i + f.t) * 6.28,
              v = (0.15 + h1(i * 3 + f.t) * 0.4) * f.r;
            this.put(
              'spark',
              ns++,
              f.x + Math.sin(a) * v * Math.min(1.4, t * 1.6) + Math.sin(t * 5 + i) * 0.03,
              Math.max(f.y, f.y + 0.3 + (1.5 + h1(i * 7)) * t - 0.95 * t * t),
              f.z + Math.cos(a) * v * Math.min(1.4, t * 1.6),
              t * 4 + i,
              0.8 * Math.min(1, (2.6 - t) * 2),
              ['#d8433b', '#f2c84b', '#3b7a9e', '#2f7d57', '#ffffff'][i % 5],
              t * 6 + i,
            );
          }
        for (let i = 0; i < 6 && np < 600 && t < 1.6; i++) {
          const g = t / 1.6,
            a = (i / 6) * 6.28;
          this.m4.compose(
            this.p.set(
              f.x + Math.sin(a) * f.r * (0.4 + g * 0.35),
              f.y + g * 0.2,
              f.z + Math.cos(a) * f.r * (0.4 + g * 0.35),
            ),
            this.q.identity(),
            this.s.setScalar(0.5 * (1 - g)),
          );
          this.puff.setMatrixAt(np++, this.m4);
        }
        continue;
      }
      const dusty = f.k === 'collapse' || f.k === 'quake' || f.k === 'crash';
      if (!dusty && t < 0.6 && nb < 80) {
        this.m4.compose(
          this.p.set(f.x, f.y + t * 0.6, f.z),
          this.q.identity(),
          this.s.setScalar(f.r * (0.5 + 1.3 * (1 - (1 - t / 0.6) ** 3))),
        );
        this.blast.setMatrixAt(nb, this.m4);
        this.blast.setColorAt(nb++, this.c.setRGB(t / 0.6, h1(f.t), 0));
      }
      if (f.k === 'quake') {
        // The reach covers whole districts: dust rises in many small places, never as one giant cloud.
        for (let i = 0; i < 45 && np < 600; i++) {
          const g = t / 4,
            a = h1(i * 5 + f.t) * 6.28,
            d = Math.sqrt(h1(i * 11 + f.t)) * f.r,
            x = f.x + Math.sin(a) * d,
            z = f.z + Math.cos(a) * d;
          if (!inMap(Math.floor(x), Math.floor(z))) continue;
          this.m4.compose(
            this.p.set(x + g * 0.4, this.v.yAt(x, z) + 0.05 + g * 0.7, z),
            this.q.identity(),
            this.s.setScalar((0.35 + g * 1.1) * (1 - g)),
          );
          this.puff.setMatrixAt(np++, this.m4);
        }
        continue;
      }
      if (t < 1.4)
        for (let i = 0; i < 9 && nd < 600; i++) {
          const a = h1(i + f.t) * 6.28,
            v = 0.6 + h1(i * 3 + f.t) * 1.4;
          this.m4.compose(
            this.p.set(
              f.x + Math.sin(a) * v * t * f.r,
              Math.max(f.y - 0.1, f.y + (2.4 + h1(i * 7) * 1.5) * t - 3.6 * t * t),
              f.z + Math.cos(a) * v * t * f.r,
            ),
            this.q.setFromEuler(this.e.set(t * 7 + i, t * 5, 0)),
            this.s.set(1, 0.6, 0.8).multiplyScalar((1.4 - t * 0.7) * (this.v.pilot.on ? 0.3 + h1(i) * 0.4 : 1)),
          );
          this.bits.setMatrixAt(nd++, this.m4);
        }
      for (let i = 0; i < 6 && np < 600; i++) {
        const g = t / 4,
          a = h1(i * 5 + f.t) * 6.28;
        this.m4.compose(
          this.p.set(f.x + Math.sin(a) * g * f.r + g * 0.7, f.y + g * (1.5 + i * 0.35), f.z + Math.cos(a) * g * f.r),
          this.q.identity(),
          this.s.setScalar(f.r * (0.6 + g * 2.4) * (1 - g)),
        );
        this.puff.setMatrixAt(np++, this.m4);
      }
    }
    this.done('spark', ns);
    this.blast.count = nb;
    this.bits.count = nd;
    this.puff.count = np;
    this.rainfall.count = nw;
    if (nw) this.rainfall.instanceMatrix.needsUpdate = true;
    if (nb) {
      this.blast.instanceMatrix.needsUpdate = true;
      if (this.blast.instanceColor) this.blast.instanceColor.needsUpdate = true;
    }
    if (nd) this.bits.instanceMatrix.needsUpdate = true;
    if (np) this.puff.instanceMatrix.needsUpdate = true;
    this.lines.geometry.setDrawRange(0, nl);
    if (nl) P.needsUpdate = true;
  }
  /** Platforms of the mayors who speak tonight. */
  podiums(l: [number, number, number, number][]) {
    l.forEach(([x, y, z, a], i) => {
      this.put('podium', i, x, y, z, a);
    });
    this.done('podium', l.length);
  }
  private slogans?: Slogans;
  signs(l: Sign[]) {
    if (l.length) this.slogans ??= new Slogans(this.v.scene);
    l.forEach(([x, y, z, a, u = -1], i) => {
      // Nobody holds a board quite straight.
      const turn = a + (((i * 37) % 11) - 5) * 0.05,
        size = 1.3 * FOLK;
      this.put('sign', i, x, y, z, turn, size, UNIONS[u]?.color ?? ['#f4f1e8', '#f0cf5a', '#e9a08e'][i % 3]);
      this.slogans!.put(wordsFor(u, i), x, y, z, turn, size, inkFor(u));
    });
    this.done('sign', l.length);
    this.slogans?.done();
  }

  /** Ramparts: taller and crenellated near roads, which remain gates. */
  buildWalls() {
    const k = new Raw(),
      W = S.wall;
    let any = false;
    for (let i = 0; i < MAP * MAP; i++) {
      if (!W[i]) continue;
      any = true;
      const x = cx(i),
        y = cy(i),
        hp = W[i] / 100,
        H = 0.34 + 0.3 * hp,
        on = (a: number, b: number) =>
          inMap(x + a, y + b) && (W[idx(x + a, y + b)] > 0 || S.road[idx(x + a, y + b)] > 0),
        gate = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([a, b]) => inMap(x + a, y + b) && S.road[idx(x + a, y + b)] > 0),
        Y = this.v.yBase(x, y, 1);
      k.at(x + 0.5, Y, y + 0.5, 0, i, 0.6 + 0.4 * hp);
      const c = '#cfc8b6',
        d = '#b8b09c',
        alone = !on(1, 0) && !on(-1, 0) && !on(0, 1) && !on(0, -1);
      if (gate || alone || (x + y) % 5 === 0) {
        k.box(0, -0.9, 0, 0.42, H + 1.12, 0.42, c, { top: '#a49c88' });
        for (const [a, b] of [
          [-0.16, -0.16],
          [0.16, -0.16],
          [-0.16, 0.16],
          [0.16, 0.16],
        ])
          k.box(a, H + 0.22, b, 0.09, 0.08, 0.09, d);
        if (gate) k.box(0, H + 0.24, 0, 0.1, 0.1, 0.1, '#ffd98a', { glow: 1 });
      }
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (on(a, b) && !S.road[inMap(x + a, y + b) ? idx(x + a, y + b) : 0]) {
          k.box(a * 0.25, -0.9, b * 0.25, a ? 0.5 : 0.24, H + 0.9, b ? 0.5 : 0.24, c, { top: '#a49c88' });
          for (const q of [0.12, 0.38]) k.box(a * q, H, b * q, a ? 0.12 : 0.25, 0.07, b ? 0.12 : 0.25, d);
        }
    }
    this.walls.geometry.dispose();
    this.walls.geometry = any ? k.build() : new T.BufferGeometry();
    this.walls.visible = any;
  }
  /** Overhead lines: a lattice pylon at every bend, end and third cell, wires that hang between them, markers over gas pipes. */
  buildLines() {
    const k = new Raw(),
      wires: number[] = [],
      steel = '#8d979c',
      live = (x: number, y: number) => inMap(x, y) && (S.net[idx(x, y)] & 1) > 0,
      air = (x: number, y: number) =>
        live(x, y) && !S.road[idx(x, y)] && !S.at[idx(x, y)] && !S.span[idx(x, y)] && !S.rail[idx(x, y)],
      foot = (x: number, y: number) => Math.max(this.v.yAt(x + 0.5, y + 0.5), SEA);
    /** The next cell of open line that way: it may jump over a street or a track, never over a building. */
    const next = (x: number, y: number, a: number, b: number) => {
      for (let d = 1; d < 5; d++) {
        const [X, Y] = [x + a * d, y + b * d];
        if (air(X, Y)) return d;
        if (!live(X, Y) || S.at[idx(X, Y)]) return 0;
      }
      return 0;
    };
    const WAYS = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const;
    const tall = (x: number, y: number) => {
      const [e, s, w, n] = WAYS.map(([a, b]) => next(x, y, a, b));
      // Free on both sides, in line, and nothing to jump over: the wires hang past.
      return !((e === 1 && w === 1 && !n && !s) || (n === 1 && s === 1 && !e && !w)) || (x + y) % 3 === 0;
    };
    /** Way the arms point: across the line, and on the bisector of a bend. */
    const turn = (x: number, y: number) => {
      const [e, s, w, n] = WAYS.map(([a, b]) => next(x, y, a, b) > 0);
      if ((e || w) && (n || s)) return (e && s) || (w && n) ? -Math.PI / 4 : Math.PI / 4;
      return e || w || (!n && !s && (live(x + 1, y) || live(x - 1, y))) ? Math.PI / 2 : 0;
    };
    const strut = (a: [number, number, number], b: [number, number, number], t: number, c = steel) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = Math.hypot(d[0], d[1], d[2]),
        // Any two directions square to the bar will do.
        flat = Math.hypot(d[0], d[2]),
        u = flat > 1e-4 ? [-d[2] / flat, 0, d[0] / flat] : [1, 0, 0],
        v = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l],
        at = (q: number[], i: number, j: number) => [0, 1, 2].map((n) => q[n] + (u[n] * i + v[n] * j) * t * 0.5);
      for (const [i, j, I, J] of [
        [-1, -1, 1, -1],
        [1, -1, 1, 1],
        [1, 1, -1, 1],
        [-1, 1, -1, -1],
      ])
        k.face([at(a, i, j), at(a, I, J), at(b, I, J), at(b, i, j)], c);
    };
    /** Conductors: half-width of the arm and height where the wire hangs. The last one is the earth wire, on the peak. */
    const ARMS = [
        [0.27, 1.06],
        [0.19, 1.32],
      ] as const,
      PEAK = 1.56;
    const wide = (y: number) => (y < 0.95 ? 0.14 - (y / 0.95) * 0.102 : 0.038 - (Math.max(0, y - 1.4) / 0.16) * 0.03);
    let any = false;
    for (let i = 0; i < MAP * MAP; i++) {
      const x = cx(i),
        y = cy(i);
      if (S.net[i] & 4 && !S.road[i] && !S.at[i] && !S.span[i] && (x + y) % 4 === 0 && S.h[i] >= WATER) {
        any = true;
        k.at(x + 0.3, this.v.yAt(x + 0.3, y + 0.3), y + 0.3, 0, i)
          .box(0, -0.1, 0, 0.05, 0.36, 0.05, '#f2c230')
          .box(0, 0.26, 0, 0.09, 0.05, 0.09, '#e2803c');
      }
      if (!air(x, y) || !tall(x, y)) continue;
      any = true;
      const rot = turn(x, y);
      k.at(x + 0.5, foot(x, y), y + 0.5, rot, i);
      // Four legs on concrete feet that lean in, panels of crossed bars, shorter as they climb.
      const levels = [-0.1, 0.2, 0.44, 0.63, 0.79, 0.95, 1.12, 1.25, 1.4, PEAK],
        CORNER = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ];
      for (const [a, b] of CORNER) k.box(a * 0.143, -0.3, b * 0.143, 0.05, 0.33, 0.05, '#b9b6ab');
      for (let l = 0; l + 1 < levels.length; l++) {
        const [y0, y1] = [levels[l], levels[l + 1]],
          [r0, r1] = [wide(y0), wide(y1)];
        CORNER.forEach(([a, b], c) => {
          const [A, B] = CORNER[(c + 1) % 4];
          strut([a * r0, y0, b * r0], [a * r1, y1, b * r1], y0 < 0.9 ? 0.017 : 0.013);
          if (l > 7) return;
          strut([a * r0, y0, b * r0], [A * r1, y1, B * r1], 0.008);
          strut([A * r0, y0, B * r0], [a * r1, y1, b * r1], 0.008);
          if (l) strut([a * r0, y0, b * r0], [A * r0, y0, B * r0], 0.009);
        });
      }
      for (const [r, h] of ARMS)
        for (const s of [-1, 1]) {
          const tip: [number, number, number] = [s * r, h + 0.075, 0];
          for (const b of [-1, 1]) {
            strut([s * 0.036, h + 0.06, b * 0.036], tip, 0.011);
            strut([s * 0.036, h + 0.14, b * 0.036], tip, 0.009);
          }
          // String of glass discs.
          k.cyl(s * r, h, 0, 0.004, 0.004, 0.075, '#5b656a', 6);
          for (let q = 0; q < 4; q++) k.cyl(s * r, h + 0.008 + q * 0.015, 0, 0.0125, 0.006, 0.007, '#7fa8a2', 10);
        }
      // Where the line goes to ground: the cables run down the mast into a cabinet.
      if (WAYS.some(([a, b]) => live(x + a, y + b) && !next(x, y, a, b))) {
        for (const s of [-1, 1]) strut([s * 0.03, 1.1, 0.04], [s * 0.11, 0.02, 0.15], 0.012, '#30363a');
        k.box(0, -0.1, 0.17, 0.16, 0.3, 0.09, '#6f7f78').box(0, 0.2, 0.17, 0.18, 0.012, 0.11, '#59665f');
      }
      for (const [a, b] of WAYS.slice(0, 2)) {
        let [X, Y] = [x, y],
          d = next(X, Y, a, b);
        while (d) {
          X += a * d;
          Y += b * d;
          if (tall(X, Y)) break;
          d = next(X, Y, a, b);
        }
        if (!d) continue;
        const far = turn(X, Y),
          end = (q: number, r: number, s: number) => {
            // Left stays left, whatever way each pylon faces.
            const [c, n] = [Math.cos(q), -Math.sin(q)],
              side = Math.sign(c * -b + n * a) || 1;
            return [c * r * s * side, n * r * s * side];
          },
          [y0, y1] = [foot(x, y), foot(X, Y)],
          sag = 0.035 * Math.min(4, Math.hypot(X - x, Y - y)) ** 1.5;
        for (const [r, h, s] of [
          ...ARMS.flatMap(([r, h]) => [[r, h, -1] as const, [r, h, 1] as const]),
          [0, PEAK, 1] as const,
        ]) {
          const [p, q] = [end(rot, r, s), end(far, r, s)];
          let was: number[] | null = null;
          for (let t = 0; t <= 8; t++) {
            const f = t / 8,
              to = [
                x + 0.5 + p[0] + (X - x + q[0] - p[0]) * f,
                y0 + (y1 - y0) * f + h - sag * 4 * f * (1 - f),
                y + 0.5 + p[1] + (Y - y + q[1] - p[1]) * f,
              ];
            if (was) wires.push(...was, ...to);
            was = to;
          }
        }
      }
    }
    this.pylons.geometry.dispose();
    this.pylons.geometry = any ? k.build() : new T.BufferGeometry();
    this.pylons.visible = any;
    this.wires.geometry.dispose();
    this.wires.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(wires, 3));
    this.wires.visible = wires.length > 0;
  }
  /** Cutaway view: pipes under the streets, cellars, shelters and mine galleries. */
  underground(show: boolean) {
    this.under.visible = show;
    for (const c of [...this.under.children]) {
      (c as T.Mesh).geometry.dispose();
      this.under.remove(c);
    }
    if (!show) return;
    const k = new Raw(),
      R = S.road,
      N = S.net;
    // One tube per utility, side by side and at different depths, exactly where the network layer has them.
    const TUBES = [
      { bit: 2, c: '#3f9fd0', w: 0.12, o: -0.2, y: 0, glow: 0.3 },
      { bit: 1, c: '#ffcf4a', w: 0.055, o: 0, y: 0.12, glow: 0.8 },
      { bit: 4, c: '#e2803c', w: 0.08, o: 0.2, y: 0.03, glow: 0.35 },
    ];
    for (let i = 0; i < MAP * MAP; i++) {
      if (!N[i]) continue;
      const x = cx(i),
        y = cy(i),
        Y = Math.max(this.v.yAt(x + 0.5, y + 0.5), SEA) - 0.55;
      k.at(x + 0.5, Y, y + 0.5, 0, i);
      for (const t of TUBES) {
        if (!(N[i] & t.bit)) continue;
        const on = (a: number, b: number) => inMap(x + a, y + b) && (N[idx(x + a, y + b)] & t.bit) > 0;
        let n = 0;
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (!on(a, b)) continue;
          n++;
          // From its own lane at the centre of the cell to the edge.
          const way = a + b,
            len = 0.5 - way * t.o,
            mid = (t.o + way * 0.5) / 2;
          if (way > 0) {
            // A step in the ground: a short riser joins both depths.
            const dy = Math.max(this.v.yAt(x + a + 0.5, y + b + 0.5), SEA) - 0.55 - Y;
            if (Math.abs(dy) > 0.03)
              k.box(a ? 0.5 : t.o, t.y + Math.min(0, dy), b ? 0.5 : t.o, t.w, Math.abs(dy) + t.w, t.w, t.c, {
                glow: t.glow,
              });
          }
          k.box(a ? mid : t.o, t.y, b ? mid : t.o, a ? len : t.w, t.w, b ? len : t.w, t.c, { glow: t.glow });
        }
        // A stub joined to nothing shows in red: the first thing to look for when a district is in the dark.
        if (n < 2) k.box(t.o, t.y - 0.02, t.o, t.w + 0.09, t.w + 0.09, t.w + 0.09, n ? t.c : '#e23c32', { glow: 0.8 });
      }
      if (R[i] >= 2) k.box(0, -0.42, 0, 0.9, 0.22, 0.9, '#a59c8c');
    }
    // Metro: two tubes from station to station in the colour of the line, and the platforms.
    const tubes = new Map(S.cities.flatMap((c) => c.routes.map((r) => [r.id, r] as const)));
    for (const l of S.lines) {
      const r = l.k === 'metro' && l.route ? tubes.get(l.route) : undefined;
      if (!r) continue;
      const hue = ROUTE_HUES[r.hue % ROUTE_HUES.length],
        high = (x: number, z: number) => Math.max(this.v.yAt(x, z), SEA),
        stops = r.stops.map((_, i) => lengthTo(l.p, i)),
        /** Stands on the line between two distances, facing along it. Returns the length of the piece. */
        lay = (d: number, e: number) => {
          const [p, q] = [bore(l.p, d), bore(l.p, e)];
          k.at(
            (p.x + q.x) / 2 + 0.5,
            (depthOf(l.p, d, high) + depthOf(l.p, e, high)) / 2,
            (p.y + q.y) / 2 + 0.5,
            Math.atan2(q.x - p.x, q.y - p.y),
            d,
          );
          return Math.hypot(q.x - p.x, q.y - p.y) + 0.04;
        };
      for (let d = 0, e = 0; d < l.len - 0.01; d = e) {
        // Shorter pieces where it bends.
        e = Math.min(l.len, d + (stops.some((s) => Math.abs(s - d) < 5.2) ? 0.2 : 0.5));
        const long = lay(d, e);
        // An open cutaway: floor, kerbs of light, and the rails.
        k.box(0, -0.05, 0, 0.62, 0.05, long, '#59636a');
        for (const s of [-1, 1]) {
          k.box(s * 0.32, -0.05, 0, 0.05, 0.13, long + 0.03, hue, { glow: 0.55 });
          for (const o of [0.075, 0.185]) k.box(s * o, 0, 0, 0.014, 0.02, long, '#c7ced3');
        }
      }
      for (const [n, i] of r.stops.entries()) {
        // The platforms follow the track. At the end of the line, they stop with it.
        const [from, to] = [Math.max(0, stops[n] - 0.95), Math.min(l.len, stops[n] + 0.95)],
          part = (to - from) / 8;
        for (let j = 0; j < 8; j++) {
          const long = lay(from + part * j, from + part * (j + 1));
          for (const s of [-1, 1])
            k.box(s * 0.5, -0.05, 0, 0.32, 0.14, long + 0.05, '#e9edf0', { glow: 0.35 }).box(
              s * 0.35,
              0.09,
              0,
              0.02,
              0.006,
              long,
              '#ffc933',
              { glow: 0.6 },
            );
        }
        const mid = Math.min(to - 0.05, Math.max(from + 0.05, stops[n]));
        lay(mid - 0.05, mid + 0.05);
        const drop = high(cx(i) + 0.5, cy(i) + 0.5) - depthOf(l.p, mid, high);
        for (const s of [-1, 1]) k.box(s * 0.62, 0.09, 0, 0.05, drop - 0.1, 0.05, hue, { glow: 0.5 });
        k.box(0, drop - 0.04, 0, 1.3, 0.03, 0.12, hue, { glow: 0.6 });
      }
    }
    for (const b of S.buildings.values()) {
      const n = b.n,
        Y = this.v.yBase(b.x, b.y, n),
        c = b.x + n / 2,
        d = b.y + n / 2;
      k.at(c, Y, d, 0, b.g);
      if (b.type === 'bunker') {
        k.box(0, -1.5, 0, 1.6, 0.6, 1.6, '#c9c4b4', { win: { k: 3, u: 5, v: 1 } }).box(
          0,
          -0.95,
          0.3,
          0.2,
          0.95,
          0.2,
          '#8b979d',
        );
        for (let i = 0; i < 6; i++)
          k.box(-0.6 + (i % 3) * 0.6, -0.88, -0.4 + ((i / 3) | 0) * 0.8, 0.24, 0.05, 0.34, '#6fae7d');
      } else if (b.type === 'mine') {
        k.cyl(-0.3, -2.0, -0.2, 0.14, 0.14, 2, '#5b4636', 8);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * 6.28 + b.id,
            L = 1.2 + k.r() * 1.6;
          k.box(
            -0.3 + Math.sin(a) * L * 0.5,
            -0.8 - (i % 3) * 0.5,
            -0.2 + Math.cos(a) * L * 0.5,
            0.16,
            0.16,
            L,
            '#7a5a40',
            { ry: a },
          ).box(
            -0.3 + Math.sin(a) * L,
            -0.8 - (i % 3) * 0.5,
            -0.2 + Math.cos(a) * L,
            0.2,
            0.2,
            0.2,
            ['#ffcf4a', '#9be0ff', '#e88a4a'][i % 3],
            { glow: 0.8 },
          );
        }
      } else if (b.type === 'fusion') k.cyl(0, -1.3, 0, 0.7, 0.7, 0.9, '#5ce0ff', 14, { glow: 0.9 });
      else if (!isGreen(b.type) && b.type !== 'solar' && b.type !== 'wind' && b.lv > 1)
        k.box(0, -0.18 * b.lv, 0, n * 0.8, 0.18 * b.lv, n * 0.8, '#b7ab98', { win: { k: 1, u: 3, v: b.lv } });
    }
    const m = new T.Mesh(k.build(), this.mat);
    m.frustumCulled = false;
    const g = new T.PlaneGeometry(MAP, MAP);
    g.rotateX(-Math.PI / 2);
    g.translate(MAP / 2, -2.2, MAP / 2);
    const f = new T.Mesh(g, new T.MeshLambertMaterial({ color: '#7a6552' }));
    this.under.add(m, f);
  }
}
