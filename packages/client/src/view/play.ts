/**
 * What happens where people go out. Everybody drawn here is really there: the server says who, this file gives each of
 * them a place in the game under way (a lane, a side of the pitch, a turn in the line) and moves what they play with.
 * All of it follows from the clock alone: the ball goes where somebody is running to.
 */
import {
  type BuildingDTO,
  filmOf,
  isCarPark,
  opened,
  sight,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  venueOf,
} from '@mandat/shared';
import * as T from 'three';
import { now, S } from '../state.ts';
import { depthOn, type Flight, flight, GATES, stones } from './access.ts';
import type { Deed } from './crowd.ts';
import { hash, stroll } from './gaits.ts';
import { relief } from './kerb.ts';
import { Kit } from './models.ts';
import { berth, groundOf, kitOf, stewards } from './stadium.ts';
import { Seats } from './tribune.ts';
import {
  AISLE,
  ALLEY,
  BELTS,
  CABINETS,
  CLIMB,
  COURT,
  HALLS,
  MAZE,
  PITCH,
  POSTERS,
  panes,
  pin,
  queueAt,
  RACK,
  STALLS,
  terrace,
} from './venues.ts';
import type { View } from './view.ts';

/** Ranks in the list of the server: at leisure, shopping, at work there, in line outside. */
const FREE = sight('leisure'),
  SHOPS = sight('shop'),
  STAFF = sight('work');
export const IN_LINE = sight('queue');
const FLOOR = 0.036,
  GROUND = 0.027;
/** Where somebody stands, which way they look, and what they do. Without a deed, they move with the ground they cover. */
export interface Spot {
  x: number;
  z: number;
  a: number;
  y?: number;
  act?: Deed;
  /** Up in the stands: one gets there by the stairs behind the wall, out of sight. */
  climb?: true;
  /** Shirt and trousers of a team. */
  kit?: ReturnType<typeof kitOf>;
}
interface Thing {
  draw: (k: Kit) => void;
  most: number;
  shadow?: true;
}
const box =
  (w: number, h: number, d: number, c = '#ffffff', glow = 0) =>
  (k: Kit) =>
    void k.box(0, -h / 2, 0, w, h, d, c, glow);
const THINGS = {
  pin: { draw: (k) => pin(k), most: 240, shadow: true },
  bowl: { draw: (k) => void k.add(new T.SphereGeometry(0.0078, 16, 12), '#ffffff', 0.12), most: 24, shadow: true },
  football: {
    draw: (k) =>
      void k.add(new T.SphereGeometry(0.0082, 16, 12), '#fbfaf6').add(new T.IcosahedronGeometry(0.00835, 0), '#23272b'),
    most: 6,
    shadow: true,
  },
  basketball: { draw: (k) => void k.add(new T.SphereGeometry(0.0088, 16, 12), '#d9722b', 0.1), most: 6, shadow: true },
  ray: { draw: box(0.0022, 0.0022, 1, '#ffffff', 1), most: 60 },
  vest: { draw: box(0.026, 0.004, 0.02, '#ffffff', 1), most: 60 },
  screen: { draw: box(0.046, 0.034, 0.002, '#ffffff', 1), most: 90 },
  puck: { draw: (k) => void k.cyl(0, 0, 0, 0.0036, 0.0036, 0.0016, '#d8433b', 14), most: 10 },
  gun: {
    draw: (k) =>
      void k.box(0, 0, 0.004, 0.0024, 0.0036, 0.015, '#23272b').box(0, -0.006, -0.001, 0.0022, 0.007, 0.004, '#3a4147'),
    most: 30,
  },
  flash: { draw: (k) => void k.add(new T.OctahedronGeometry(0.007).scale(0.7, 0.7, 1.8), '#ffe08a', 1), most: 30 },
  bulb: { draw: (k) => void k.add(new T.SphereGeometry(0.0062, 10, 8), '#ffffff', 1), most: 200 },
  sheet: { draw: box(0.14, 0.21, 0.002, '#ffffff', 0.7), most: 12 },
  sun: { draw: (k) => void k.add(new T.CircleGeometry(0.036, 28), '#ffffff', 0.8), most: 12 },
  figure: { draw: box(0.022, 0.08, 0.002, '#1d2125', 0.03), most: 24 },
  stone: { draw: box(1, 1, 1, '#c3beb0'), most: 500, shadow: true },
  rail: { draw: box(1, 1, 1, '#4d565c'), most: 400, shadow: true },
  title: { draw: box(0.11, 0.018, 0.002, '#fffbe8', 0.9), most: 12 },
} as const satisfies Record<string, Thing>;
type Name = keyof typeof THINGS;
const NAMES = Object.keys(THINGS) as Name[];
const HUES = ['#ff4fa0', '#4fd8ff', '#9dff5a', '#ffd24a', '#b07aff', '#ff7a4a'],
  BALLS = ['#2a6f97', '#c4302b', '#2f7d57', '#7a3f8c', '#e8a321', '#23272b'];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t,
  ramp = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

// --- Ball games ---------------------------------------------------------------------------------
interface Field {
  x: number;
  z: number;
  w: number;
  d: number;
}
/** Part of a pass during which the ball stays at somebody's feet. */
const HELD = 0.35;
/** Where pass number `k` of a game ends. One in seven is a shot. */
function aim(seed: number, k: number, F: Field): { x: number; z: number; shot: boolean } {
  const n = ((k % 7) + 7) % 7,
    side = Math.floor(k / 7) % 2 ? 1 : -1;
  if (n === 6) return { x: F.x + side * F.w, z: F.z + (hash(seed + k) - 0.5) * 0.1, shot: true };
  if (n === 0) return { x: F.x, z: F.z, shot: false };
  // The game drifts towards the goal that will be shot at.
  return {
    x: F.x + (side * (n - 2) * 0.17 + (hash(seed + k * 3.1) - 0.5) * 0.7) * F.w,
    z: F.z + (hash(seed + k * 7.7) - 0.5) * 1.5 * F.d,
    shot: false,
  };
}
/** Place of player `i` of `n` when nothing happens on their side. Even numbers defend the left. */
function post(i: number, n: number, F: Field): [number, number] {
  const team = i % 2 ? 1 : -1,
    j = i >> 1,
    each = Math.ceil(n / 2);
  // With enough people, the first one of each side keeps the goal.
  if (n >= 6 && j === 0) return [F.x + team * (F.w - Math.min(0.05, F.w * 0.05)), F.z];
  const m = n >= 6 ? each - 1 : each,
    q = n >= 6 ? j - 1 : j,
    line = q % 3,
    row = Math.floor(q / 3),
    wide = Math.min(3, m - row * 3);
  return [F.x + team * F.w * (0.62 - row * 0.42), F.z + (wide > 1 ? line / (wide - 1) - 0.5 : 0) * 1.3 * F.d];
}
export class Match {
  private k: number;
  private f: number;
  readonly ball: { x: number; z: number; up: number; held: boolean; shot: boolean };
  constructor(
    private seed: number,
    private t: number,
    private n: number,
    private F: Field,
    private every: number,
  ) {
    const p = t / every;
    this.k = Math.floor(p);
    this.f = p - this.k;
    const from = aim(seed, this.k, F),
      to = aim(seed, this.k + 1, F),
      u = Math.max(0, (this.f - HELD) / (1 - HELD));
    this.ball = {
      x: lerp(from.x, to.x, u),
      z: lerp(from.z, to.z, u),
      up: 4 * u * (1 - u),
      held: u === 0,
      shot: to.shot,
    };
  }
  /** Who goes to the end of pass `k`: the closest one, and the keeper only when it comes to the goal. */
  private chaser(k: number) {
    const to = aim(this.seed, k, this.F);
    let best = 0,
      top = 1e9;
    for (let i = 0; i < this.n; i++) {
      if (this.n >= 6 && i < 2) continue;
      const [x, z] = post(i, this.n, this.F),
        d = Math.hypot(x - to.x, z - to.z);
      if (d < top) [top, best] = [d, i];
    }
    return best;
  }
  private where(i: number, t: number): [number, number] {
    const p = t / this.every,
      k = Math.floor(p),
      f = p - k,
      from = aim(this.seed, k, this.F),
      to = aim(this.seed, k + 1, this.F),
      u = ramp(HELD, 1, f),
      [hx, hz] = post(i, this.n, this.F),
      keeper = this.n >= 6 && i < 2,
      bx = lerp(from.x, to.x, u),
      bz = lerp(from.z, to.z, u),
      pull = keeper ? 0.05 : 0.3;
    let x = hx + (bx - hx) * pull + Math.sin(t * 0.5 + i * 2.1) * (keeper ? 0.004 : 0.045),
      z = hz + (bz - hz) * (keeper ? 0.12 : pull) + Math.cos(t * 0.43 + i * 1.7) * (keeper ? 0.02 : 0.045);
    const near = (q: { x: number; z: number; shot: boolean }, w: number) => {
      // Nobody runs into the net after the ball, and one stands behind it, not on it.
      const gx = q.shot ? this.F.x + (q.x - this.F.x) * 0.8 : q.x,
        s = Math.sign(this.F.x + (i % 2 ? 1 : -1) * 9 - gx) * 0.022;
      x = lerp(x, gx + s, w);
      z = lerp(z, q.z, w);
    };
    const holds = this.chaser(k) === i;
    if (holds) near(from, 1 - ramp(HELD, 0.95, f));
    // Whoever has the ball plays it before running after it.
    if (this.chaser(k + 1) === i) near(to, ramp(holds ? HELD : 0, 0.95, f));
    return [x, z];
  }
  player(i: number): Spot {
    const [x, z] = this.where(i, this.t),
      [px, pz] = this.where(i, this.t - 0.12),
      v = Math.hypot(x - px, z - pz) / 0.12;
    return {
      x,
      z,
      // Eyes on the ball, unless one is running.
      a: v > 0.05 ? Math.atan2(x - px, z - pz) : Math.atan2(this.ball.x - x, this.ball.z - z),
      act: v > 0.02 ? undefined : 'idle',
    };
  }
}

// --- Bowling ------------------------------------------------------------------------------------
/** Seconds of one throw, and what happens when. */
const TURN = 10,
  RELEASE = 3,
  HIT = 5.1,
  SWEEP = 7.4;
function lane(id: number, j: number, t: number) {
  const s = t + j * 2.7 + hash(id + j) * 9,
    k = Math.floor(s / TURN);
  return { k, s: s - k * TURN };
}

// --- Laser --------------------------------------------------------------------------------------
/** Round of one player through the corridors: corner to corner, a halt at each of them to look round it and fire. */
function prowl(id: number, i: number, t: number): Spot & { aims: boolean; far: number; tick: number } {
  const X = MAZE.x,
    Z = MAZE.z,
    a = i % 3,
    b = (i * 2 + Math.floor(i / 3)) % 3,
    c = a + 1 + (hash(id + i) < 0.4 && a < 2 ? 1 : 0),
    d = b + 1 + (hash(id + i * 3) < 0.4 && b < 2 ? 1 : 0),
    turn = i % 2 === 0,
    round: [number, number][] = [
      [X[a], Z[b]],
      [X[c], Z[b]],
      [X[c], Z[d]],
      [X[a], Z[d]],
    ];
  if (turn) round.reverse();
  const HALT = 1.6,
    PACE = 0.2,
    legs = round.map((p, q) => {
      const n = round[(q + 1) % 4];
      return Math.hypot(n[0] - p[0], n[1] - p[1]) / PACE + HALT;
    }),
    all = legs.reduce((v, q) => v + q, 0);
  let s = (t + hash(id * 1.3 + i) * all) % all,
    q = 0;
  while (s > legs[q]) s -= legs[q++];
  const from = round[q],
    to = round[(q + 1) % 4],
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    u = Math.max(0, s - HALT) / (legs[q] - HALT),
    dx = (to[0] - from[0]) / long,
    dz = (to[1] - from[1]) / long;
  return {
    x: lerp(from[0], to[0], u),
    z: lerp(from[1], to[1], u),
    y: FLOOR,
    a: Math.atan2(dx, dz),
    act: s < HALT ? 'shoot' : undefined,
    aims: s < HALT,
    // As far as the corridor goes.
    far: dx ? (dx > 0 ? 0.86 - from[0] : from[0] - 0.02) : dz > 0 ? 0.38 - from[1] : from[1] + 0.87,
    tick: s,
  };
}

/** From the map to the axes of a plot, and back. */
export function inPlot(b: { x: number; y: number; n: number }, rot: number, X: number, Z: number): [number, number] {
  const [dx, dz, c, s] = [X - b.x - b.n / 2, Z - b.y - b.n / 2, Math.cos(rot), Math.sin(rot)];
  return [dx * c - dz * s, dx * s + dz * c];
}
export function outOf(b: { x: number; y: number; n: number }, rot: number, x: number, z: number) {
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  return { x: b.x + b.n / 2 + x * c + z * s, z: b.y + b.n / 2 - x * s + z * c };
}

export class Play {
  private m = {} as Record<Name, T.InstancedMesh>;
  private n = {} as Record<Name, number>;
  private glass: Record<string, T.InstancedMesh> = {};
  private seats = new Map<number, Seats>();
  /** Those who work at a stadium: the players first. */
  private clubs = new Map<number, Seats>();
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private c = new T.Color();
  /** Players drawn at their place in the last picture: nothing is worn or fired by somebody still on the way there. */
  private ready = new Set<number>();
  /** Those who have gone up to their seat. */
  readonly seated = new Set<number>();
  /** Foot of the stairs that lead to the seats of a stadium, on the map. */
  stairs(b: { x: number; y: number; n: number }, id: number) {
    const { field: F, curve, wall } = groundOf(b.n).size;
    return outOf(b, this.v.facing(b as never), id % 2 ? 0.045 : -0.045, F.z + curve[1] + wall - 0.25);
  }
  /** Tells that this visitor of `b` stands where the game wants them. */
  there(b: number, id: number) {
    this.ready.add(b * 256 + (this.seats.get(b)?.at(id) ?? 255));
  }
  private set = (b: number, i: number) => this.ready.has(b * 256 + i);
  /** People of each place, in line outside or in the game. */
  private count = new Map<number, number>();
  constructor(
    private v: View,
    mat: T.Material,
  ) {
    relief.floor = (b) => v.yBase(b.x, b.y, b.n) + 0.02;
    relief.drop = (b, x, z) => {
      const p = outOf(b, v.facing(b), x, z);
      return relief.floor(b) - v.yRoad(p.x, p.z);
    };
    for (const k of NAMES) {
      const kit = new Kit(),
        t: Thing = THINGS[k];
      t.draw(kit);
      const i = new T.InstancedMesh(kit.build(), mat, t.most);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = !!t.shadow;
      this.m[k] = i;
      v.scene.add(i);
    }
    const sheet = new T.MeshStandardMaterial({
      color: '#cfe6ee',
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.1,
      side: T.DoubleSide,
      depthWrite: false,
    });
    for (const [k, h] of Object.entries(HALLS)) {
      const i = new T.InstancedMesh(panes(h), sheet, 24);
      i.count = 0;
      i.frustumCulled = false;
      i.renderOrder = 3;
      this.glass[k] = i;
      v.scene.add(i);
    }
  }
  /** Gives a place to everybody who has arrived. `near`: buildings on the picture. */
  gather(near: Set<number>) {
    // The ground may have been dug since: measured again now and then.
    if (this.v.lived - this.fresh > 5) {
      this.fresh = this.v.lived;
      this.flights.clear();
    }
    const came = new Map<number, number[]>(),
      teams = new Map<number, number[]>(),
      l = S.crowd;
    for (let i = 0; i < l.length; i += 3) {
      const b = S.buildings.get(l[i + 1]),
        act = l[i + 2] & 31;
      if (!b || !near.has(b.id) || S.trips.has(l[i])) continue;
      if (b.type === 'stadium' && act === STAFF) {
        const q = teams.get(b.id);
        if (q) q.push(l[i]);
        else teams.set(b.id, [l[i]]);
        continue;
      }
      if (b.type !== 'stadium' && !venueOf(b.type)) continue;
      // Those who sit in the dark of the cinema are not on the picture.
      if (b.type === 'cinema' ? act !== IN_LINE : act !== FREE && act !== SHOPS) continue;
      const q = came.get(b.id);
      if (q) q.push(l[i]);
      else came.set(b.id, [l[i]]);
    }
    for (const id of [...this.seats.keys()]) if (!came.has(id)) this.seats.delete(id);
    for (const id of [...this.clubs.keys()]) if (!teams.has(id)) this.clubs.delete(id);
    for (const [id, list] of teams) {
      const s = this.clubs.get(id) ?? new Seats();
      s.fill(list);
      this.clubs.set(id, s);
    }
    this.count.clear();
    for (const [id, list] of came) {
      const s = this.seats.get(id) ?? new Seats();
      s.fill(list);
      this.seats.set(id, s);
      this.count.set(id, list.length);
    }
  }
  /** Where to draw this visitor of `b`, in the axes of the plot. Null: out of sight. Undefined: no business of ours. */
  spot(b: { id: number; type: string; n: number }, id: number, act: number): Spot | null | undefined {
    if (b.type === 'stadium') return this.arena(b.id, id, act, S.buildings.get(b.id)?.v ?? 0);
    if (!venueOf(b.type as never) || b.type === 'pool' || isCarPark(b.type as never)) return undefined;
    const t = this.v.lived;
    if (act === STAFF) return this.staff(b, id);
    const i = this.seats.get(b.id)?.at(id) ?? -1;
    if (i < 0) return null;
    const all = this.count.get(b.id) ?? 1,
      chat: Deed = id % 4 === 0 ? 'phone' : id % 2 ? 'talk' : 'idle';
    switch (b.type) {
      case 'cinema': {
        const p = queueAt(i);
        return p && { ...p, y: GROUND, act: chat };
      }
      case 'bowling':
        return this.bowler(b.id, i, all, t, chat);
      case 'arcade':
        return this.gamer(b.id, i, t, chat);
      case 'gym':
        return this.athlete(b.id, i, all, t);
      case 'range':
        return this.shooter(i, t);
      case 'pitch': {
        const n = Math.min(14, all);
        if (i < 14) return { ...new Match(b.id, t, n, PITCH, 2.4).player(i), y: GROUND };
        if (i >= 56) return null;
        const p = terrace(i - 14),
          up = new Match(b.id, t, n, PITCH, 2.4).ball.shot;
        return { x: p.x, z: p.z, y: p.y, a: Math.PI, act: up && id % 3 ? 'cheer' : 'sit' };
      }
      case 'mall': {
        // One walks on the right: up one side of the fountain and the benches, down the other.
        const g = stroll(id, t, 16 + hash(id) * 14, AISLE.x * 0.95, 0.03, 0.12),
          side = id % 2 ? 1 : -1;
        return {
          x: g.x,
          z: AISLE.z + side * 0.152 + g.z,
          y: FLOOR,
          // Standing still, one looks at the closest shop window.
          a: g.on ? g.a : side < 0 ? Math.PI : 0,
          act: g.on ? undefined : chat,
        };
      }
    }
    return undefined;
  }
  /** People on the grass of a stadium: a match when the team is there, passes between a few otherwise. */
  private team(b: number) {
    const all = this.clubs.get(b)?.size ?? 0;
    return all < 4 ? all : Math.min(this.size(b).team, all - Math.min(4, all >> 2));
  }
  private size(b: number) {
    return groundOf(S.buildings.get(b)?.n ?? 4).size;
  }
  /** Is the stage of a concert up on the grass? */
  private staged(b: number) {
    const t = now();
    return S.wild.gatherings.some((g) => g.b === b && t > g.at - 6 * TICKS_PER_HOUR && t < g.u);
  }
  /** The players on the grass, the others at the bench and at the gates, those who came to watch in their seats. */
  private arena(b: number, id: number, act: number, v: number): Spot | null {
    if (this.staged(b)) return null;
    const n = this.team(b),
      t = this.v.lived,
      { field, pace } = this.size(b),
      side = S.buildings.get(b)?.n ?? 4,
      game = n ? new Match(b, t, n, field, pace) : null;
    if (act === STAFF) {
      const i = this.clubs.get(b)?.at(id) ?? -1;
      if (i < 0) return null;
      if (game && i < n) return { ...game.player(i), y: GROUND, kit: kitOf(i, v) };
      const s = stewards(side)[i - n];
      return s ? { x: s[0], z: s[1], y: GROUND, a: s[2], act: i % 2 ? 'note' : 'talk' } : null;
    }
    const s = berth(side, this.seats.get(b)?.at(id) ?? -1);
    return s && { ...s, climb: true, act: game?.ball.shot && id % 3 ? 'cheer' : id % 9 === 0 ? 'phone' : 'sit' };
  }
  /** Behind the counter, beside the belts, on the line of the range. */
  private staff(b: { id: number; type: string }, id: number): Spot | null {
    const k = id % 2;
    switch (b.type) {
      case 'cinema':
        return { x: k ? 0.36 : -0.36, z: 0.185, y: FLOOR, a: 0, act: 'work' };
      case 'bowling':
        return { x: 0.22 + k * 0.16, z: 0.222, y: FLOOR, a: Math.PI, act: 'work' };
      case 'arcade':
        return { x: -0.7 + k * 0.16, z: 0.24, y: FLOOR, a: 0, act: 'work' };
      case 'gym':
        return { x: COURT.x, z: COURT.z + COURT.d + 0.05, y: FLOOR, a: Math.PI, act: 'note' };
      case 'range':
        return { x: -0.02 + k * 0.4, z: 0.42, y: 0.03, a: Math.PI, act: 'note' };
      case 'pitch':
        return { x: k ? -0.6 : 0.6, z: 0.71, y: GROUND, a: Math.PI, act: k ? 'note' : 'talk' };
      default:
        // Shop assistants wait at the door of their shop.
        return { x: -1.4 + (id % 7) * 0.4 + 0.07, z: AISLE.z - AISLE.half - 0.01, y: FLOOR, a: 0, act: 'idle' };
    }
  }
  private bowler(b: number, i: number, all: number, t: number, chat: Deed): Spot | null {
    const lanes = Math.min(ALLEY.n, Math.max(1, Math.ceil(all / 4))),
      j = i % lanes,
      q = Math.floor(i / lanes),
      n = Math.max(1, Math.min(3, Math.ceil((all - j) / lanes))),
      { k, s } = lane(b, j, t),
      z = ALLEY.z(j);
    // The others drink something at the tables.
    if (q >= 3) {
      const m = i - lanes * 3;
      return m < 12
        ? {
            x: -0.72 + (m % 3) * 0.22 + (m % 2 ? 0.055 : -0.055),
            z: 0.18 + (m % 4 > 1 ? 0.03 : -0.03),
            y: FLOOR,
            a: m % 2 ? -1.57 : 1.57,
            act: chat,
          }
        : null;
    }
    if (k % n === q && s > 0.4 && s < 7) {
      // Up to the line, the arm goes back, the ball leaves, and one watches it all the way.
      const run = ramp(1.2, RELEASE - 0.15, s);
      return {
        x: ALLEY.foul + 0.15 - run * 0.125,
        z,
        y: FLOOR,
        a: -Math.PI / 2,
        act:
          s < 1.2
            ? 'idle'
            : s < RELEASE - 0.3
              ? undefined
              : s < RELEASE + 0.7
                ? 'bowl'
                : s > HIT && this.fallen(b, j, k) > 6
                  ? 'cheer'
                  : 'idle',
      };
    }
    return { x: ALLEY.foul + 0.3, z: z + 0.02 + q * 0.042 - 0.05, y: FLOOR, a: -Math.PI / 2, act: 'sit' };
  }
  /** Pins that throw number `k` brings down. */
  private fallen = (b: number, j: number, k: number) => Math.round(2 + 8 * hash(b + j * 5.3 + k * 1.9) ** 0.6);
  private gamer(b: number, i: number, t: number, chat: Deed): Spot | null {
    // One out of two goes into the maze, as long as there is room.
    if (i % 2 && i < 24) return prowl(b, i >> 1, t);
    const m = i < 24 ? i >> 1 : i - 12;
    if (m < 4) {
      const s = m % 2 ? 1 : -1;
      return { x: (m > 1 ? -0.3 : -0.62) + s * 0.115, z: 0.03, y: FLOOR, a: -s * 1.5708, act: 'work' };
    }
    const c = CABINETS[((m - 4) * 5) % CABINETS.length];
    if (m - 4 < CABINETS.length)
      return {
        x: c[0] + Math.sin(c[2]) * 0.06,
        z: c[1] + Math.cos(c[2]) * 0.06,
        y: FLOOR,
        a: c[2] + Math.PI,
        act: 'work',
      };
    const w = m - 4 - CABINETS.length;
    return w < 10 ? { x: -0.78 + w * 0.07, z: 0.16, y: FLOOR, a: Math.PI, act: chat } : null;
  }
  private athlete(b: number, i: number, all: number, t: number): Spot | null {
    const team = Math.min(8, Math.max(2, Math.floor(all * 0.55)));
    if (i < team) return { ...new Match(b, t, team, COURT, 1.9).player(i), y: FLOOR };
    let m = i - team;
    if (m < BELTS.length) return { x: BELTS[m][0], z: BELTS[m][1], y: 0.043, a: -Math.PI / 2, act: 'run' };
    m -= BELTS.length;
    if (m < 3) {
      // Up hold by hold, a rest at the top, down on the rope.
      const s = (t * 0.045 + m * 0.37 + hash(b + m)) % 1,
        h = s < 0.6 ? Math.floor(s * 20 + ramp(0, 0.5, (s * 20) % 1)) / 12 : s < 0.75 ? 1 : 1 - (s - 0.75) / 0.25;
      return {
        x: CLIMB.x + (m - 1) * 0.12,
        z: CLIMB.z + 0.04,
        y: 0.05 + h * (CLIMB.h - 0.17),
        a: Math.PI,
        act: 'climb',
      };
    }
    m -= 3;
    return m < 20
      ? {
          x: COURT.x - 0.45 + (m % 10) * 0.1,
          z: COURT.z + COURT.d + 0.14 + Math.floor(m / 10) * 0.05,
          y: 0.034 + Math.floor(m / 10) * 0.026,
          a: Math.PI,
          act: 'sit',
        }
      : null;
  }
  private shooter(i: number, t: number): Spot | null {
    if (i < STALLS.n)
      return {
        x: STALLS.x(i) - 0.005,
        z: STALLS.z,
        y: 0.031,
        a: Math.PI,
        act: (t + i * 3.1) % 14 < 10 ? 'shoot' : 'work',
      };
    const m = i - STALLS.n;
    return m < 9
      ? { x: -0.58 + m * 0.095 + Math.floor(m / 2) * 0.03, z: 0.485, y: 0.031, a: Math.PI, act: 'sit' }
      : null;
  }

  // --- Steps to the street ---
  private flights = new Map<number, Flight | null>();
  /** Steps in front of a place, as long as neither it nor its street has moved. */
  private flight(b: BuildingDTO): Flight | null {
    let f = this.flights.get(b.id);
    if (f !== undefined) return f;
    f = flight(b.type, b.n, (x, z) => relief.drop(b, x, z));
    this.flights.set(b.id, f);
    return f;
  }
  /** Height of the ground under somebody who comes in or out: floor, step, or null for the street. */
  footing(b: BuildingDTO, X: number, Z: number): number | null {
    if (!GATES[b.type]) return null;
    const v = this.v,
      [x, z] = inPlot(b, v.facing(b), X, Z),
      base = v.yBase(b.x, b.y, b.n),
      f = this.flight(b);
    if (z < b.n / 2 - 0.02) return Math.abs(x) < b.n / 2 ? base + 0.03 : null;
    const d = f && depthOn(f, x, z);
    return d === null ? null : base + 0.022 - d;
  }
  // --- What they play with ---
  private put(
    k: Name,
    x: number,
    y: number,
    z: number,
    a = 0,
    col?: string,
    tilt = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    roll = 0,
  ) {
    const i = this.n[k];
    if (i >= THINGS[k].most) return;
    const { ox, oy, oz, rot } = this.at,
      [c, s] = [Math.cos(rot), Math.sin(rot)];
    this.m4.compose(
      this.p.set(ox + x * c + z * s, oy + y, oz - x * s + z * c),
      this.q.setFromEuler(this.e.set(tilt, a + rot, roll, 'YXZ')),
      this.s.set(sx, sy, sz),
    );
    this.m[k].setMatrixAt(i, this.m4);
    if (col) this.m[k].setColorAt(i, this.c.set(col));
    else if (this.m[k].instanceColor) this.m[k].setColorAt(i, this.c.set('#ffffff'));
    this.n[k]++;
  }
  private fresh = 0;
  private at = { ox: 0, oy: 0, oz: 0, rot: 0 };
  draw(wide: boolean) {
    for (const k of NAMES) this.n[k] = 0;
    const panes: Record<string, number> = {},
      v = this.v,
      tick = now(),
      day = Math.floor(tick / TICKS_PER_DAY),
      hour = (tick % TICKS_PER_DAY) / TICKS_PER_HOUR,
      off = day % 7 >= 5;
    if (!wide)
      for (const b of S.buildings.values()) {
        if (b.st || !GATES[b.type]) continue;
        if (Math.abs(b.x - v.target.x) + Math.abs(b.y - v.target.z) > v.zoom * 1.7 + 8) continue;
        this.at = { ox: b.x + b.n / 2, oy: v.yBase(b.x, b.y, b.n), oz: b.y + b.n / 2, rot: v.facing(b) };
        const g = this.glass[b.type];
        if (g && (panes[b.type] ?? 0) < 24) {
          this.m4.compose(
            this.p.set(this.at.ox, this.at.oy, this.at.oz),
            this.q.setFromEuler(this.e.set(0, this.at.rot, 0)),
            this.s.setScalar(1),
          );
          g.setMatrixAt(panes[b.type] ?? 0, this.m4);
          panes[b.type] = (panes[b.type] ?? 0) + 1;
        }
        if (v.zoom > 34) continue;
        const f = this.flight(b);
        if (f)
          stones(f, (rail, x, y, z, w, h, d, roll = 0) =>
            this.put(rail ? 'rail' : 'stone', x, y + 0.02, z, 0, undefined, 0, w, h, d, roll),
          );
        this.scene(b, v.lived, !!b.on && opened(b.type, hour, off), day);
      }
    this.ready.clear();
    for (const k of NAMES) {
      const m = this.m[k];
      m.count = this.n[k];
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const [k, g] of Object.entries(this.glass)) {
      g.count = panes[k] ?? 0;
      if (g.count) g.instanceMatrix.needsUpdate = true;
    }
  }
  private scene(b: { id: number; type: string }, t: number, open: boolean, day: number) {
    const all = this.count.get(b.id) ?? 0;
    switch (b.type) {
      case 'bowling': {
        const lanes = all ? Math.min(ALLEY.n, Math.max(1, Math.ceil(all / 4))) : 0;
        for (let j = 0; j < ALLEY.n; j++) this.pins(b.id, j, j < lanes ? t : -1, all);
        break;
      }
      case 'arcade': {
        for (const [i, [x, z, a]] of CABINETS.entries()) {
          const c = open ? HUES[Math.floor(hash(i * 3 + Math.floor(t * 2.3 + i * 0.37)) * HUES.length)] : '#1d2125';
          this.put('screen', x + Math.sin(a) * -0.0022, 0.118, z + Math.cos(a) * -0.0022, a, c);
        }
        for (const [i, x] of [-0.62, -0.3].entries()) {
          if (all < 3 + i * 4) continue;
          // From one side to the other, off the cushions.
          const s = (t * 0.9 + i * 0.6) % 2,
            u = s < 1 ? s : 2 - s;
          this.put('puck', x + (u - 0.5) * 0.14, 0.085, 0.03 + (Math.abs(((t * 1.3 + i) % 2) - 1) - 0.5) * 0.06);
        }
        const n = Math.min(12, Math.floor(all / 2));
        for (let i = 0; i < n; i++) {
          const p = prowl(b.id, i, t),
            col = i % 2 ? '#ff4a4a' : '#4ad0ff';
          if (!this.set(b.id, i * 2 + 1)) continue;
          this.put('vest', p.x, FLOOR + 0.088, p.z, p.a, col);
          this.put('gun', p.x + Math.sin(p.a) * 0.045, FLOOR + 0.1, p.z + Math.cos(p.a) * 0.045, p.a);
          // Three short bursts at each corner.
          if (!p.aims || p.tick < 0.35 || p.tick % 0.4 > 0.12) continue;
          this.put(
            'ray',
            p.x + Math.sin(p.a) * (0.05 + p.far / 2),
            FLOOR + 0.1,
            p.z + Math.cos(p.a) * (0.05 + p.far / 2),
            p.a,
            col,
            0,
            1,
            1,
            Math.max(0.05, p.far - 0.05),
          );
        }
        break;
      }
      case 'gym': {
        const m = new Match(b.id, t, Math.min(8, Math.max(2, Math.floor(all * 0.55))), COURT, 1.9),
          q = m.ball;
        if (!all) this.put('basketball', COURT.x + 0.3, FLOOR + 0.009, COURT.z + 0.2);
        else
          this.put(
            'basketball',
            q.x,
            FLOOR +
              (q.held
                ? 0.01 + Math.abs(Math.sin(t * 6)) * 0.055
                : 0.08 + q.up * (q.shot ? 0.2 : 0.05) + (q.shot ? 0.12 : 0) * Math.min(1, q.up * 2)),
            q.z,
            t * 3,
            undefined,
            t * 5,
          );
        break;
      }
      case 'stadium':
      case 'pitch': {
        const arena = b.type === 'stadium',
          n = !arena ? Math.min(14, all) : this.staged(b.id) ? 0 : this.team(b.id);
        if (!n) break;
        const q = new Match(b.id, t, n, arena ? this.size(b.id).field : PITCH, arena ? this.size(b.id).pace : 2.4).ball;
        this.put(
          'football',
          q.x,
          GROUND + 0.0085 + q.up * (q.shot ? 0.07 : 0.045),
          q.z,
          t * 2,
          undefined,
          t * (q.held ? 2 : 9),
        );
        break;
      }
      case 'range':
        for (let j = 0; j < Math.min(STALLS.n, all); j++) {
          if ((t + j * 3.1) % 14 >= 10 || !this.set(b.id, j)) continue;
          const x = STALLS.x(j) - 0.005,
            s = (t + j * 0.83) % (1.7 + hash(j + b.id));
          this.put('gun', x, 0.031 + 0.1035, STALLS.z - 0.052, Math.PI, undefined, s < 0.1 ? -0.25 : 0);
          if (s < 0.06) this.put('flash', x, 0.031 + 0.106, STALLS.z - 0.068, Math.PI);
        }
        break;
      case 'cinema': {
        // Bulbs that run around the canopy, four at a time.
        const step = Math.floor(t * 5);
        for (let i = 0; i < 40; i++) {
          const u = i / 40,
            x = u < 0.7 ? -0.56 + (u / 0.7) * 1.12 : u < 0.85 ? 0.565 : -0.565,
            z = u < 0.7 ? 0.664 : 0.66 - ((u < 0.85 ? u - 0.7 : u - 0.85) / 0.15) * 0.19;
          this.put('bulb', x, 0.347, z, 0, !open ? '#6b6455' : (i + step) % 4 ? '#ffe9b0' : '#8a6a3a');
        }
        // The film of the week on both showcases: a sky, a moon, two silhouettes.
        const [title] = filmOf(b.id, day),
          h = hash(title.length * 3.3 + title.charCodeAt(3));
        for (const [x, z] of POSTERS) {
          const sky = `hsl(${Math.round(h * 360)}, 55%, 42%)`,
            moon = `hsl(${Math.round(h * 360 + 150) % 360}, 80%, 68%)`;
          this.put('sheet', x, 0.2, z - 0.012, 0, sky);
          this.put('sun', x + (h - 0.5) * 0.05, 0.225, z - 0.0105, 0, moon);
          this.put('figure', x - 0.022 + h * 0.01, 0.17, z - 0.0095);
          this.put('figure', x + 0.024, 0.162, z - 0.0095, 0, undefined, 0, 1, 0.8);
          this.put('title', x, 0.116, z - 0.0095);
        }
      }
    }
  }
  /** One lane: the ball on its way, the pins it scatters, the rack that sets them up again. `t` below 0: nobody plays. */
  private pins(b: number, j: number, t: number, _all: number) {
    const { k, s } = t < 0 ? { k: 0, s: 0 } : lane(b, j, t),
      z = ALLEY.z(j),
      y = ALLEY.y,
      down = this.fallen(b, j, k),
      curl = (hash(k + j * 3.3) - 0.5) * 0.03,
      along = Math.max(0, Math.min(1, (s - RELEASE) / (HIT - RELEASE)));
    if (t >= 0 && s > 1.2 && s < HIT + 0.35) {
      // Carried, then rolling: it slows down a little and curls.
      const x =
          s < RELEASE
            ? ALLEY.foul +
              0.15 -
              ramp(1.2, RELEASE - 0.15, s) * 0.125 -
              0.02 +
              (s > RELEASE - 0.8 ? 0.05 * Math.sin((s - RELEASE + 0.8) * 3.9) : 0)
            : lerp(ALLEY.foul - 0.01, ALLEY.pins - 0.05, along * (1.12 - 0.12 * along) + (s > HIT ? 0.05 : 0)),
        up = s < RELEASE ? 0.05 * (1 - ramp(RELEASE - 0.5, RELEASE, s)) : 0;
      this.put(
        'bowl',
        x,
        y + 0.0078 + up,
        z + (s < RELEASE ? 0.024 : curl * Math.sin(along * 2.4) + 0.024 * (1 - ramp(0, 0.3, along))),
        0,
        BALLS[(j + k) % 6],
        0,
        1,
        1,
        1,
        along * 90,
      );
    }
    RACK.forEach(([x, w], i) => {
      const r = hash(k * 1.7 + i * 3.9 + j),
        hit = i < down && s > HIT,
        age = Math.max(0, s - HIT - i * 0.02),
        fall = hit ? Math.min(1, age * (3 + r * 3)) : 0,
        // Lifted, cleared, then set down again for the next one.
        lift =
          s > SWEEP && t >= 0
            ? (s < SWEEP + 0.8 ? ramp(SWEEP, SWEEP + 0.8, s) : 1 - ramp(TURN - 1.2, TURN - 0.1, s)) * 0.075
            : 0,
        gone = hit && s > SWEEP;
      if (gone && s < TURN - 1.2) return;
      const lies = gone ? 0 : fall,
        way = r * 6.28;
      this.put(
        'pin',
        ALLEY.pins + x - lies * (0.012 + r * 0.03),
        y + lift + Math.sin(lies * Math.PI) * 0.014 * r + lies * 0.0042,
        z + w + lies * Math.sin(way) * 0.028,
        lies ? way : 0,
        undefined,
        lies * 1.5708,
      );
    });
  }
}
