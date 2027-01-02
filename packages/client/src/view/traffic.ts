/**
 * Everything that follows a route: cars, motorbikes, cycles and buses on the roads, trains on their tracks, ships
 * between quays, airliners between runways. The server gives where each of them should be; here they obey physics:
 * they accelerate, brake, keep their distance, wait at junctions and at level crossings, lean into slopes and bends.
 */

import {
  airfieldOf,
  altitude,
  type BType,
  type BuildingDTO,
  busAt,
  CELLS,
  type CrewKind,
  cx,
  cy,
  fair,
  fleetOf,
  frontOf,
  HAUL_HUES,
  HIGHWAY,
  idx,
  inMap,
  isHarbour,
  isTrack,
  type LineDTO,
  levelAt,
  MAP,
  nextNode,
  onGround,
  PACK,
  pointAt,
  quayOf,
  type Rule,
  rolling,
  type Side,
  standsOf,
  TICKS_PER_DAY,
  type TripDTO,
  vehicleAt,
  vehiclesOn,
  WATER,
} from '@mandat/shared';
import * as T from 'three';
import type { Bulk } from '../drive/bulk.ts';
import { S } from '../state.ts';
import type { Clash } from './audit.ts';
import { bend, cellAt, cellsOf, length, motor, plaza, rings } from './bends.ts';
import { corners, GIRTH, type Hull, overlap, inside as within } from './contact.ts';
import { another, type Streets } from './detours.ts';
import { CARS } from './gaits.ts';
import { QUARTER } from './harbours.ts';
import { helm, type Quay } from './helm.ts';
import { Channels, plate } from './ice.ts';
import { AFAR, APPROACH, crosses, EXPRESS, inside, inward, type Journey, journey, outward } from './journeys.ts';
import { ACROSS, bars, doorOf, gateOf, gateway, keyOf, placed, relief, type Stand, stands, yards } from './kerb.ts';
import { uni } from './look.ts';
import { BUS_BAYS } from './lots.ts';
import {
  abreast,
  type Comer,
  dodge,
  FROM_RIGHT,
  headed,
  heading,
  justRed,
  leftToWalk,
  light,
  type Narrow,
  ringAt,
  ringBusy,
  signal,
  told,
  yields,
} from './manners.ts';
import { follow, into, out, type Pose, turn } from './manoeuvre.ts';
import { gear } from './models.ts';
import { kerbside, type Plan, plan, sideOf, whereabouts } from './pavement.ts';
import type { Block } from './repairs.ts';
import { bumpy, lights, ruleOf } from './rules.ts';
import { HULLS, type Vessel } from './ships.ts';
import { abroad, atWork, type Run, rushing, SWING, urgent } from './sirens.ts';
import type { Pole } from './solids.ts';
import { type Sway, slowing, sway, verve } from './sway.ts';
import { bore, depthOf } from './tunnel.ts';
import { TRACK } from './ways.ts';

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
/** Actor models on the road: 1 car, 2 bus, 3 cycle, 4 motorbike. Same numbers as the trip modes. */
const HALF = [0, 0.077, 0.09, 0.02, 0.028, 0.09, 0.08, 0.082, 0.077, 0.085, 0.08, 0.081];
/** Airliners fly this many times higher than the levels the server keeps apart. */
const HIGHER = 1.4;
/** Either end of a flight, and the way its runway points. */
interface Fix {
  x: number;
  z: number;
  dx: number;
  dz: number;
}
const LONG = [0, 0.28, 0.5, 0.12, 0.16, 1.3, 0.42, 0.3, 0.29, 0.46, 0.44, 0.29];
/** How far from its lane a crew at work stands, two wheels on the pavement. */
const ASIDE = 0.14;
/** Turning round, seen from the lane it ends in: ahead, to the right in widths of the turn, and where the bonnet points. */
const SWUNG = [
  [-0.2, -1, -Math.PI],
  [-0.37, -0.4, -2],
  [-0.4, -0.68, -0.9],
  [0, 0, 0],
];
const STILL = { kerb: 0, den: false, longer: 1, shed: undefined };
/** Emergency vehicles, drawn here with their lamps. */
/** Room kept before the barriers of a closed street: they stand half a cell outside it, see `Fair`. */
const BARRIER = 0.52;
const HELP: Partial<Record<CrewKind, number>> = { truck: 6, ambulance: 7, patrol: 8, plow: 9, van: 11 };
/** A bus or a tram of a line. `yard`: still between its depot and the line. */
interface Coach {
  l: LineDTO;
  n: number;
  d: number;
  back: boolean;
  gone: boolean;
  yard?: LineDTO['yard'];
}
/** Lorries of the companies: mode 5 of a trip, a number of their own here. */
export const HGV = 10;
/**
 * Seconds before those who hold each other, although everybody gave way, may squeeze past one another: under the eyes of
 * the player, and where nobody looks. No street stays locked for good.
 */
const KNOT = 10,
  UNSEEN = 5,
  /** Seconds before whoever is pulling out gives up and goes back into its place, and how long it waits there. */
  YIELD = 2,
  PATIENCE = 3,
  /** Seconds one looks for a way between the others before going on whatever happens. */
  TIGHT = 8,
  /** Whoever has stood still for this long, turn or no turn, gets through at once. */
  LOST = 40;
/** Where one checks for room when squeezing past somebody, in cells ahead. */
const AHEAD = [0.05, 0.12, 0.2, 0.3, 0.42];
/** An ice-breaker of thirty-five metres. */
const BREAKER = 3;
/** Below this zoom every vehicle in the picture is driven at every picture. The longest a driver may close the eyes, in seconds. */
const CLOSE = 40,
  LAG = 0.25;
/** A tramway is on the road like a bus, but bends in three parts and needs its own drawing. */
const TRAM = 5,
  PART = 0.44;
/** How far a vehicle of this half width can pull over before it touches the parked cars, in cells. */
export const aside = (half = 0.08) =>
    Math.max(0.012, Math.min(0.045, ACROSS.parked - 0.066 - ACROSS.car - half - 0.004)),
  /** Share of the way to the other side that puts a siren in the middle of an avenue. */
  MIDDLE = 0.65,
  /** The same in a street of two lanes, just enough to pass a bicycle against the parked cars. */
  ASTRIDE = 0.14,
  /** Seconds a siren waits behind somebody before it squeezes past. */
  HURRY = 1.5;
/** Seconds stuck before a driver looks for another way, how much longer the patient ones wait, and between two looks. */
const STUCK = 9,
  CALM = 14,
  AGAIN = 12,
  /** Changes of mind in one trip, at most. */
  MINDS = 4,
  /** Time to drive through a cell of street, avenue, motorway: the same scale as the server's. */
  THROUGH = [9, 4, 3, 2],
  /** From the middle of a junction, where it is too late to choose. */
  LATE = 0.64,
  /** How far ahead a siren is heard, in cells. */
  HEARD = 6;
/** Those whose crews leave in a hurry. */
const RESCUE = new Set<BType>(['fire', 'police', 'clinic', 'hospital']);
const AT_HOME: Partial<Record<BType, string>> = {
  fire: 'truck',
  police: 'patrol',
  clinic: 'ambulance',
  hospital: 'ambulance',
};
/** Distance between carriages, and number of them. */
export const CAR = 0.9,
  TRAIN = 5,
  FREIGHT = 7;

interface Drive {
  /** Where it is, where the timetable wants it, and its speed, in cells and cells per second. */
  e: number;
  want: number;
  v: number;
  /** Smoothed heading. */
  a: number;
  seen: number;
  /** A siren is right behind. */
  pressed?: boolean;
  /** Seconds spent stuck, at the pace of the town. */
  wait: number;
  /** Who stands in the way right now, and those one is allowed to squeeze past, to undo a knot. */
  by: Vehicle[];
  past: Set<string> | null;
  /** Its turn to squeeze past: it drives on until it is through, while those it passes stand still. */
  thru?: boolean;
  /** Seconds its turn has lasted without getting any further: in the end the others are ignored, for no street stays locked. */
  tight: number;
  /** How far it got since its turn began. */
  far?: number;
  /** May overlap those it passes: where nobody looks, or once nothing else has worked. */
  ghost?: boolean;
  /** Steered out of its line to get round somebody, to the right, in cells, and how much its nose points that way. */
  aside: number;
  yaw: number;
  /** Was it in sight on the last picture? */
  shown?: boolean;
  /** Going back into its place, or waiting there, for this many seconds more. */
  back: number;
  /** Brake lights stay on for this long, in seconds. */
  brake: number;
  /** Has it come to a halt at the line of this junction? */
  stood: boolean;
  /** 1 on the other side of the street, round something that closes the lane. */
  over: number;
  /** Pulled over to the right to let a siren through: 0 to 1. Below zero: overtaking those who did. */
  pull: number;
  /** Where it was drawn last, for the others to see. */
  hull: Hull | null;
  /** Seconds since it last looked around, its turn among those nobody watches, and its height above the street. */
  lag: number;
  turn: number;
  up: number;
  /** Inside a street closed for a feast: not on the picture until it is out. */
  hid?: boolean;
  /** 1 in its place, 0 in the lane. */
  kerb: number;
  /** On its way in through a gate. */
  den?: boolean;
  /** Where it points on the picture. */
  head?: number;
  /** Its body on the springs, while somebody looks from near. */
  sway?: Sway;
  /** The garage whose shutter it passes, close to either end of its trip. */
  shed?: Stand['shed'];
  /** First cell of its way: another one is another trip. */
  start?: number;
  /** Looked for another way at this second, and changed its way so many times. */
  looked?: number;
  minds?: number;
}
/** A vehicle nobody has seen yet. */
const FRESH = {
  ...{ e: 0, want: 0, v: 0, a: Number.NaN, seen: 0, wait: 0, back: 0, brake: 0, stood: false, pull: 0, over: 0 },
  ...{ aside: 0, yaw: 0, tight: 0, lag: 0, turn: 0, up: 0, kerb: 0 },
};
interface Vehicle {
  key: string;
  id: number;
  k: number;
  p: number[];
  d: number;
  back: boolean;
  len: number;
  s: Drive;
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** Trip of somebody, played at its own pace; null for a line and its timetable. */
  j: Journey | null;
  /** Fire engine, ambulance, patrol or plough, and whether its siren is on. */
  run: Run | null;
  hot: boolean;
  /** On a viaduct: whatever happens below is none of its business. */
  high: boolean;
  /** Seconds it has to live through in this picture; `off`: it stays where it is until its turn. */
  dt: number;
  off: boolean;
}
export type Draw = (
  k: number,
  id: number,
  x: number,
  z: number,
  a: number,
  pitch: number,
  lean: number,
  up: number,
  /** Is it moving? Cyclists turn their pedals. */
  goes?: boolean,
) => void;

/** Which pavement a walker follows, decided once from the doors at both ends of the trip. */
export function planOf(j: Journey): Plan {
  if (j.plan) return j.plan;
  const door = (id: number | undefined, d: number) => {
    const b = id ? S.buildings.get(id) : undefined,
      q = bend(j.p, d);
    return sideOf(b ? doorOf(b) : null, q.x, q.z, Math.atan2(q.dx, q.dz));
  };
  j.plan = plan(
    j.L,
    door(j.f, 0),
    door(j.t, j.L),
    j.p.flatMap((c, k) => (k && c < CELLS && links(c) > 2 && !plaza(c) && S.road[c] !== HIGHWAY ? [k] : [])),
  );
  return j.plan;
}

/** What nobody walks through: see hulls.ts. One goes into a shelter and down to a station between their walls. */
const HARD: Record<string, true | 'open'> = {
  ...{ tram: true, tramEnd: true, light: true, truck: true, ambulance: true, patrol: true, plow: true, van: true },
  ...{ signStop: true, signYield: true, stop: 'open', mouth: 'open' },
};
/** A small lamp as it is drawn. */
interface Bulb {
  x: number;
  y: number;
  z: number;
  a: number;
  color: string;
  k: number;
  tall: number;
}
export class Traffic {
  private drives = new Map<string, Drive>();
  private m: Record<string, T.InstancedMesh> = {};
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private p = new T.Vector3();
  private s = new T.Vector3(1, 1, 1);
  private e = new T.Euler();
  private gates: { x: number; z: number; ns: boolean; i: number; shut: number }[] = [];
  /** Cells of level crossings where a train passes or is about to. */
  private closed = new Set<number>();
  /** Junction cells and the axis of whoever is on them. */
  private busy = new Map<number, number>();
  /** Angles of whoever drives round each roundabout, and whoever comes close to each junction. */
  private round = new Map<number, number[]>();
  private comers = new Map<number, (Comer & { v: number; hot: boolean })[]>();
  /** Ways into a junction that somebody is crossing on foot. */
  private afoot = new Map<number, Set<number>>();
  /** `down`: thrown to the ground, and which way. */
  private signals: { i: number; r: Rule; axis: number; x: number; z: number; a: number; down?: number }[] = [];
  /** Small lamps: brakes, indicators and traffic lights. */
  private glow: T.InstancedMesh;
  private lit = 0;
  private c = new T.Color();
  private last = 0;
  constructor(
    scene: T.Scene,
    mat: T.Material,
    /** Height of the surface of roads and tracks. */
    private yDeck: (x: number, z: number) => number,
  ) {
    for (const [k, n] of [
      ['loco', 48],
      ['coach', 120],
      ['wagon', 160],
      ['ferry', 24],
      ['cargo', 16],
      ['barge', 16],
      ['shuttle', 24],
      ['breaker', 40],
      ['floe', 900],
      ['liner', 60],
      ['linerLegs', 60],
      ['locoMark', 24],
      ['wagonMark', 160],
      ['cargoMark', 16],
      ['bargeMark', 16],
      ['linerMark', 60],
      ['gate', 240],
      ['arm', 240],
      ['tram', 60],
      ['tramEnd', 120],
      ['stop', 160],
      ['mouth', 160],
      ['garage', 60],
      ['metro', 80],
      ['light', 400],
      ['truck', 120],
      ['ambulance', 120],
      ['patrol', 120],
      ['plow', 60],
      ['van', 60],
      ['signStop', 400],
      ['signYield', 400],
    ] as const) {
      const i = new T.InstancedMesh(gear(k), mat, n);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = i.receiveShadow = true;
      i.userData.hard = HARD[k];
      i.name = `${HARD[k] === true && !/light|sign/.test(k) ? 'town:' : ''}${k}`;
      if (k.endsWith('Mark')) i.setColorAt(0, this.c.set('#ffffff'));
      this.m[k] = i;
      scene.add(i);
    }
    this.glow = new T.InstancedMesh(
      new T.CylinderGeometry(0.01, 0.01, 0.01, 12).rotateX(Math.PI / 2).scale(1, 0.65, 1),
      new T.MeshBasicMaterial({ toneMapped: false }),
      1600,
    );
    this.glow.count = 0;
    this.glow.frustumCulled = false;
    this.glow.setColorAt(0, this.c);
    scene.add(this.glow);
  }

  /** Barriers wherever a street crosses a railway, one on each side, on the right of incoming traffic. */
  gate() {
    this.posts();
    this.gates = [];
    for (let i = 0; i < CELLS && this.gates.length < 120; i++) {
      if (!S.rail[i] || !S.road[i]) continue;
      const x = cx(i),
        y = cy(i),
        ns = (y > 0 && S.rail[i - MAP] > 0) || (y < MAP - 1 && S.rail[i + MAP] > 0);
      for (const s of [-1, 1])
        this.gates.push({
          i,
          ns,
          shut: 0,
          x: x + 0.5 + (ns ? s * 0.52 : -s * 0.44),
          z: y + 0.5 + (ns ? s * 0.44 : s * 0.52),
        });
    }
  }
  hide(on: boolean) {
    this.deep = on;
    for (const k in this.m) this.m[k].visible = k === 'metro' ? on : !on;
    this.glow.visible = !on;
  }
  /**
   * Lights and signs, on the pavement, on the right of whoever arrives, clear of the gates known so far. A street that is
   * laid again gets back those that were run over; otherwise, `keep`, they stay on the ground.
   */
  posts(keep = false) {
    const felled = new Map(
      (keep ? this.signals.filter((s) => s.down !== undefined) : []).map((s) => [`${s.i} ${s.a}`, s.down]),
    );
    this.signals = [];
    for (let i = 0; i < CELLS && this.signals.length < 1400; i++) {
      if (links(i) < 3 || plaza(i)) continue;
      for (let way = 0; way < 4; way++) {
        const a = heading(way),
          dx = Math.round(Math.sin(a)),
          dz = Math.round(Math.cos(a)),
          x = cx(i) - dx,
          y = cy(i) - dz,
          r = ruleOf(i, way);
        // Nobody puts a sign up on a dirt track.
        if (!inMap(x, y) || !S.road[idx(x, y)] || isTrack(S.surf[idx(x, y)]) || r === 'free' || r === 'right') continue;
        const back = r === 'light' ? 0.4 : 0.46,
          side = S.road[idx(x, y)] === 2 || S.road[i] === 2 ? 0.42 : 0.36,
          at = (d: number): [number, number] => [cx(i) + 0.5 - dx * d - dz * side, cy(i) + 0.5 - dz * d + dx * side],
          [X, Z] = [back, 0.55, 0.68, 0.8, 0.3].map(at).find(([u, v]) => !bars(u, v)) ?? at(back);
        this.signals.push({
          i,
          r,
          axis: way >> 1,
          a: a + Math.PI,
          x: X,
          z: Z,
          down: felled.get(`${i} ${a + Math.PI}`),
        });
      }
    }
  }
  /** Signals and signs that still stand around a point. */
  poles(x: number, z: number, r: number): Pole[] {
    return this.signals
      .filter((s) => s.down === undefined && Math.abs(s.x - x) < r && Math.abs(s.z - z) < r)
      .map((s) => ({
        x: s.x,
        z: s.z,
        fell: (a) => {
          s.down = a;
        },
      }));
  }
  /** Lamps lit on each vehicle the last time it was looked at, and those of the one being looked at. */
  private worn = new Map<Vehicle['key'], Bulb[]>();
  private noted: Bulb[] | null = null;
  private bulb(x: number, y: number, z: number, a: number, color: string, k = 1, tall = k) {
    this.noted?.push({ x, y, z, a, color, k, tall });
    if (this.lit >= this.glow.instanceMatrix.count) return;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, a, 0, 'YXZ')), this.s.set(k, tall, k));
    this.glow.setMatrixAt(this.lit, this.m4);
    this.glow.setColorAt(this.lit++, this.c.set(color));
  }
  private semaphores(n: Record<string, number>, seen: (x: number, z: number) => boolean) {
    for (const s of this.signals) {
      if (!seen(s.x, s.z)) continue;
      const y = this.yDeck(s.x, s.z);
      if (s.down !== undefined) {
        this.put(
          s.r === 'light' ? 'light' : s.r === 'stop' ? 'signStop' : 'signYield',
          n,
          s.x,
          y + 0.015,
          s.z,
          s.down,
          1.5,
        );
        continue;
      }
      if (s.r !== 'light') {
        this.put(s.r === 'stop' ? 'signStop' : 'signYield', n, s.x, y, s.z, s.a);
        continue;
      }
      const on = light(s.i, s.axis, this.phase),
        fx = Math.sin(s.a) * 0.0085,
        fz = Math.cos(s.a) * 0.0085;
      this.put('light', n, s.x, y, s.z, s.a);
      for (const [k, h, c, off] of [
        ['red', 0.33, '#ff3b2e', '#451512'],
        ['amber', 0.3, '#ffb020', '#43300c'],
        ['green', 0.27, '#35e07a', '#0e3a20'],
      ] as const)
        this.bulb(s.x + fx, y + h, s.z + fz, s.a, on === k ? c : off, 0.92, 1.42);
    }
  }

  /** What the player looks at. A car that crosses none of it is on the road all the same, but nobody has to drive it. */
  gaze = { x: 0, z: 0, r: MAP * 2, foot: false };
  /** Seconds of the lights. */
  private phase = 0;
  // --- Every frame --------------------------------------------------------------------------------
  update(
    t: number,
    sec: number,
    zoom: number,
    draw: Draw,
    beat: number,
    /** Is this place in the picture? */
    seen: (x: number, z: number) => boolean = () => true,
  ) {
    const dt = Math.min(0.1, Math.max(0.001, sec - this.last)),
      n: Record<string, number> = {};
    for (const k in this.m) n[k] = 0;
    this.last = sec;
    // Lights keep the pace of the cars: at ×16 a green would otherwise let one car through.
    this.phase += dt * beat;
    this.seen = seen;
    this.closed.clear();
    const buses: Coach[] = [];
    this.berth.clear();
    this.afloat.length = 0;
    for (const l of S.lines) {
      if (l.k === 'flight') {
        this.brand = l.firm ? (HAUL_HUES[S.haulers.find((h) => h.id === l.firm)?.hue ?? -1] ?? '') : TAILS[l.a % 4];
        this.flight(l, t, n);
        continue;
      }
      if (!l.on) continue;
      this.brand = l.firm ? (HAUL_HUES[S.haulers.find((h) => h.id === l.firm)?.hue ?? -1] ?? '') : '';
      for (let i = 0; i < vehiclesOn(l); i++) {
        if (l.k === 'bus') {
          this.bus(l, i, t, buses, draw);
          continue;
        }
        const v = vehicleAt(l, i, t);
        if (l.k === 'tram') buses.push({ l, n: i, ...v });
        else if (l.k === 'metro') this.deep && this.metro(l, v, n);
        else if (l.k === 'train' || l.k === 'freight') this.train(l, v, n);
        else this.ship(l, i, v, n, sec);
      }
    }
    this.idle(n);
    this.brand = '';
    this.barriers(dt, n);
    if (zoom < 80) this.shelters(n);
    this.lit = 0;
    this.walked += dt;
    // From above, nobody can tell whether they step off the kerb a picture earlier.
    if (zoom < 5 || ++this.rota % 3 === 0) {
      this.pedestrians(this.walked);
      this.walked = 0;
    }
    if (beat > EXPRESS) this.express(sec, dt, buses, zoom, draw, n, seen);
    // One time for everything that drives: played faster, a street carries as many cars an hour as when it runs slowly.
    else this.road(sec, Math.max(0.001, dt * beat), buses, zoom, draw, n, Math.min(1, beat), seen);
    this.horizon(dt * beat, draw, seen);
    this.garages(sec, dt, n);
    if (zoom < 75) this.ranks(n, zoom, seen);
    if (zoom < 30) this.semaphores(n, seen);
    this.glow.count = this.lit;
    if (this.lit) {
      this.glow.instanceMatrix.needsUpdate = true;
      this.glow.instanceColor!.needsUpdate = true;
    }
    for (const k in this.m) {
      this.m[k].count = Math.min(n[k], this.m[k].instanceMatrix.count);
      if (n[k]) this.m[k].instanceMatrix.needsUpdate = true;
      if (n[k] && this.m[k].instanceColor) this.m[k].instanceColor!.needsUpdate = true;
    }
  }
  /** Fire engines, patrols and ambulances that are at home: as many as the house owns, less those on the map. */
  private ranks(n: Record<string, number>, zoom: number, seen: (x: number, z: number) => boolean) {
    for (const [id, y] of yards) {
      if (!y.ranks) continue;
      const b = S.buildings.get(id),
        kind = b && AT_HOME[b.type];
      if (!b || !kind || b.st || !seen(b.x + b.n / 2, b.y + b.n / 2)) continue;
      const home = Math.max(0, fleetOf(b) - abroad(S.runs, id)),
        f = facing(b, b.n);
      y.ranks.slice(0, home).forEach(([u, v, a]) => {
        const [x, z] = placed(b, u, v);
        this.put(kind, n, x, relief.floor(b), z, f + a, 0, 0, CARS * Math.max(1, Math.min(1.2, zoom / 30)));
      });
    }
  }
  /** A shelter at each stop, on the pavement, open towards the street. */
  private shelters(n: Record<string, number>) {
    const seen = new Set<number>();
    for (const c of S.cities)
      for (const r of c.routes)
        for (const i of r.stops) {
          if (r.k === 'metro') {
            this.mouth(i, n);
            continue;
          }
          if (seen.has(i) || !S.road[i]) continue;
          seen.add(i);
          const x = cx(i),
            y = cy(i),
            ns = (inMap(x, y - 1) && S.road[i - MAP] > 0) || (inMap(x, y + 1) && S.road[i + MAP] > 0),
            X = x + 0.5 + (ns ? 0.42 : 0),
            Z = y + 0.5 + (ns ? 0 : 0.42);
          this.put('stop', n, X, this.yDeck(X, Z), Z, ns ? -Math.PI / 2 : Math.PI);
        }
  }
  /** Two stairs down to a station, one on each pavement, and those of the corner it stands at. */
  private mouth(i: number, n: Record<string, number>) {
    if (!S.road[i]) return;
    const x = cx(i),
      y = cy(i),
      ns = (inMap(x, y - 1) && S.road[i - MAP] > 0) || (inMap(x, y + 1) && S.road[i + MAP] > 0),
      // Against the houses where the carriageway is wide.
      far = S.road[i] > 1 ? 0.425 : 0.4;
    for (const s of [-1, 1]) {
      const X = x + 0.5 + s * (ns ? far : 0.2),
        Z = y + 0.5 + s * (ns ? 0.2 : far);
      this.put('mouth', n, X, this.yDeck(X, Z), Z, ns ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2);
    }
  }
  /** Set while the ground is transparent: that is when one sees the trains below. */
  deep = false;
  private metro(l: LineDTO, v: { d: number; back: boolean }, n: Record<string, number>) {
    const long = 0.53,
      way = v.back ? -1 : 1;
    for (let c = 0; c < 3; c++) {
      const d = Math.min(l.len - 0.3, Math.max(0.3, v.d + (c - 1) * long)),
        p = bore(l.p, d - 0.2),
        q = bore(l.p, d + 0.2),
        a = Math.atan2(q.x - p.x, q.y - p.y),
        x = (p.x + q.x) / 2 + 0.5 - Math.cos(a) * 0.13 * way,
        z = (p.y + q.y) / 2 + 0.5 + Math.sin(a) * 0.13 * way,
        y0 = depthOf(l.p, d - 0.2, this.yDeck),
        y1 = depthOf(l.p, d + 0.2, this.yDeck);
      this.put('metro', n, x, (y0 + y1) / 2 + 0.03, z, a, -Math.atan2(y1 - y0, 0.4));
    }
  }
  private put(
    k: string,
    n: Record<string, number>,
    x: number,
    y: number,
    z: number,
    a: number,
    rx = 0,
    rz = 0,
    sc = 1,
  ): boolean {
    const m = this.m[k];
    if (n[k] >= m.instanceMatrix.count) return false;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, a, rz, 'YXZ')), this.s.setScalar(sc));
    m.setMatrixAt(n[k]++, this.m4);
    const mark = this.brand && this.m[`${k}Mark`],
      i = n[`${k}Mark`];
    if (!mark || i >= mark.instanceMatrix.count) return true;
    mark.setMatrixAt(i, this.m4);
    mark.setColorAt(i, this.c.set(this.brand));
    n[`${k}Mark`]++;
    return true;
  }
  /** Colour of the transport company whose vehicles are being placed, or nothing. */
  private brand = '';

  /** A train is a chain: each carriage finds its own place on the track, so the whole bends in curves. */
  private train(l: LineDTO, v: { d: number; back: boolean; gone: boolean; past?: number }, n: Record<string, number>) {
    if (v.gone && v.past === undefined) return;
    const freight = l.k === 'freight',
      cars = freight ? FREIGHT : TRAIN,
      L = cars * CAR,
      s = v.d / l.len,
      // Towards the edge of the map the train drives all the way out; between two stations it stays on the line.
      tail = s * (l.b < 0 ? l.len : Math.max(0, l.len - L)) + (v.past ?? 0),
      way = v.back ? -1 : 1;
    for (let c = 0; c < cars; c++) {
      const d = tail + (c + 0.5) * CAR;
      if (d > l.len && l.b >= 0) continue;
      const p = railAt(l, d - 0.35),
        q = railAt(l, d + 0.35),
        a = Math.atan2((q.x - p.x) * way, (q.z - p.z) * way),
        off = pairs(l.p, Math.min(l.len, d)) * TRACK,
        x = (p.x + q.x) / 2 - Math.cos(a) * off,
        z = (p.z + q.z) / 2 + Math.sin(a) * off,
        rise =
          this.yDeck(x + Math.sin(a) * 0.3, z + Math.cos(a) * 0.3) -
          this.yDeck(x - Math.sin(a) * 0.3, z - Math.cos(a) * 0.3),
        head = c === (v.back ? 0 : cars - 1),
        end = c === (v.back ? cars - 1 : 0);
      // Engines at both ends for passengers, a single one in front for goods.
      this.put(
        head || (end && !freight) ? 'loco' : freight ? 'wagon' : 'coach',
        n,
        x,
        this.yDeck(x, z) + 0.0155,
        z,
        a + (end && !head ? Math.PI : 0),
        (end && !head ? 1 : -1) * Math.atan2(rise, 0.6),
      );
    }
    const front = v.back ? tail : tail + L;
    for (let d = v.back ? front - 3.4 : front - L; d <= (v.back ? front + L : front + 3.4); d += 0.5) {
      if (d < 0 || d > l.len) continue;
      const p = pointAt(l.p, d),
        i = idx(Math.round(p.x), Math.round(p.y));
      if (S.road[i]) this.closed.add(i);
    }
  }
  /** Buses already in the yard of each depot. */
  private berth = new Map<number, number>();
  /** One bus: on its line, on the way from its depot, or in its bay there. Nothing appears, nothing vanishes. */
  private bus(l: LineDTO, i: number, t: number, out: Coach[], draw: Draw) {
    const v = busAt(l, i, t),
      home = l.yard && S.buildings.get(l.yard.b),
      row = this.berth.get(l.yard?.b ?? 0) ?? 0;
    if (l.yard) this.berth.set(l.yard.b, row + 1);
    if (v.at === 'line') out.push({ l, n: i, d: v.d, back: v.back, gone: false });
    else if (v.at !== 'bay' && v.gate >= 1 && l.yard!.p.length > 1)
      out.push({ l, n: i, d: v.d, back: v.at === 'in', gone: false, yard: l.yard });
    else if (home && row < BUS_BAYS.length) {
      const [bx, bz] = BUS_BAYS[row],
        f = facing(home, home.n),
        road = home.n / 2 + 0.36,
        out0 = Math.min(-0.66, gateway(home)?.mouth?.[0] ?? -0.8),
        // Out of the bay, along the lane, through the gate, into the street.
        way: [number, number][] = [
          [bx, bz],
          [out0 + 0.2, bz],
          [out0, bz + 0.18],
          [out0, road - 0.14],
          [out0 + 0.14, road],
          [out0 + 0.4, road],
        ],
        u = v.at === 'bay' ? 0 : v.gate * v.gate * (3 - 2 * v.gate);
      let long = 0;
      for (let k = 1; k < way.length; k++) long += Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
      const at = (d: number): [number, number] => {
          let q = d;
          for (let k = 1; k < way.length; k++) {
            const [a, b] = [way[k - 1], way[k]],
              m = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (q <= m || k === way.length - 1) return [a[0] + ((b[0] - a[0]) * q) / m, a[1] + ((b[1] - a[1]) * q) / m];
            q -= m;
          }
          return way[0];
        },
        d = u * long,
        p = at(d - 0.14),
        q = at(d + 0.14),
        [s, c] = [Math.sin(f), Math.cos(f)],
        x = (p[0] + q[0]) / 2,
        z = (p[1] + q[1]) / 2,
        X = home.x + home.n / 2 + x * c + z * s,
        Z = home.y + home.n / 2 - x * s + z * c;
      let a = Math.atan2(q[0] - p[0], q[1] - p[1]);
      if (v.at === 'in') {
        // Home nose first as far as the lane, then backwards into its bay: ready for tomorrow.
        const w = Math.min(1, d / (Math.abs(out0 - bx) + 0.1));
        a = w < 1 ? (-Math.PI / 2) * (1 + w * w * (3 - 2 * w)) : a + Math.PI;
      }
      draw(2, 0, X, Z, f + a, 0, 0, 0.024);
    }
  }
  private barriers(dt: number, n: Record<string, number>) {
    for (const g of this.gates) {
      g.shut += ((this.closed.has(g.i) ? 1 : 0) - g.shut) * Math.min(1, dt * 2.5);
      const y = this.yDeck(g.x, g.z),
        // The arm rests across the lane, and points to the sky when open.
        a = g.ns ? (g.z % 1 > 0.5 ? Math.PI : 0) : g.x % 1 > 0.5 ? -Math.PI / 2 : Math.PI / 2;
      this.put('gate', n, g.x, y, g.z, a);
      this.put('arm', n, g.x, y + 0.1, g.z, a, -(1 - g.shut) * 1.45);
    }
  }
  /** What sails on each line, and its quays: known again whenever the line itself changes. */
  private fleets = new WeakMap<LineDTO['p'], { hull: Vessel; ends: [Quay | null, Quay | null] }>();
  private vesselOf(l: LineDTO) {
    let f = this.fleets.get(l.p);
    if (f) return f;
    const id = l.id.slice(l.k.length).split('#')[0].split('-').map(Number),
      ends = [0, 1].map((e) => {
        const b = S.buildings.get(id[e]);
        return b && isHarbour(b.type, b.n) && b.look ? quayOf(b, ((b.look - 1) & 3) as Side) : null;
      }) as [Quay | null, Quay | null],
      wet = (x: number, y: number) =>
        !inMap(x, y) || (S.h[idx(x, y)] < WATER && !S.road[idx(x, y)] && !S.rail[idx(x, y)]);
    // Sixty metres need quays, room on both sides, and nothing overhead.
    let wide = !!ends[0] && (l.b < 0 || !!ends[1]);
    for (let d = 5; wide && d < l.len - (l.b < 0 ? 0 : 5); d++) {
      const p = pointAt(l.p, d),
        [x, y] = [Math.round(p.x), Math.round(p.y)];
      for (let k = 0; k < 9; k++) wide &&= wet(x + (k % 3) - 1, y + Math.floor(k / 3) - 1);
    }
    f = { hull: l.k === 'ferry' ? (wide ? 'ferry' : 'shuttle') : wide ? 'cargo' : 'barge', ends };
    this.fleets.set(l.p, f);
    return f;
  }
  /** Where the ships of the lines are: smaller boats keep out of their way. */
  readonly afloat: { x: number; z: number }[] = [];
  /** Ships keep to their right, swing slowly, and roll with the swell. */
  private ship(
    l: LineDTO,
    i: number,
    v: { d: number; back: boolean; gone: boolean },
    n: Record<string, number>,
    sec: number,
  ) {
    if (v.gone) return;
    const { hull, ends } = this.vesselOf(l),
      { long, wide } = HULLS[hull],
      way = v.back ? -1 : 1,
      { x, z, a } = helm(l, v, ends, wide * 0.7),
      // Pack ice holds a hull still: no swell under it. The longer the hull, the less it moves.
      swell = ((0.01 + S.weather.wind * 0.035) * (1 - Math.min(1, uni.ice.value * 1.6))) / (0.6 + long * 0.5),
      level = (WATER - 0.45) * 0.34 + uni.flood.value * 0.34 - 0.02;
    this.afloat.push({ x, z });
    if (uni.ice.value > 0.06) {
      if (uni.ice.value > PACK) {
        // The ice-breaker opens the way ahead, and waits on the seaward side while the other is at its berth.
        const ahead = long / 2 + 2.2,
          d = Math.min(l.len, Math.max(0, v.d + way * ahead)),
          late = 1 - Math.min(1, Math.abs(d - v.d) / ahead),
          b = helm(l, { d, back: v.back }, ends, wide * 0.7),
          quay = ends[v.d > l.len / 2 ? 1 : 0],
          out = (wide / 2 + 0.55) * Math.min(1, late * 2),
          X = b.x + (quay ? quay.u : Math.cos(b.a)) * out,
          Z = b.z + (quay ? quay.v : -Math.sin(b.a)) * out;
        this.put('breaker', n, X, level + 0.02, Z, b.a, Math.sin(sec * 0.7 + i) * 0.02, 0, BREAKER);
        this.channels.cut(X, Z, b.a, 0.14 * BREAKER, 0.42 * BREAKER);
        this.floes(n, X, Z, b.a, 0.13 * BREAKER, 0.41 * BREAKER, level, v.d);
      } else this.floes(n, x, z, a, wide / 2, long / 2, level, v.d);
      this.channels.cut(x, z, a, wide / 2 + 0.03, long / 2);
    }
    this.put(
      hull,
      n,
      x,
      level + Math.sin(sec * 1.4 + i * 3) * swell * 0.4,
      z,
      a,
      Math.sin(sec * 1.1 + i) * swell * 0.4,
      Math.sin(sec * 0.9 + i * 2) * swell,
    );
  }
  /** Channels in the ice, shared by every boat of the map. */
  readonly channels = new Channels();
  /** Plates that rear up against a bow and slide along the hull. `run`: way covered, so that they stop with the ship. */
  private floes(
    n: Record<string, number>,
    x: number,
    z: number,
    a: number,
    half: number,
    long: number,
    level: number,
    run: number,
  ) {
    for (let i = 0; i < 14; i++) {
      const p = plate(i, Math.abs(run), half, long);
      this.put(
        'floe',
        n,
        x + Math.sin(a) * p.ahead + Math.cos(a) * p.aside,
        level + 0.026,
        z + Math.cos(a) * p.ahead - Math.sin(a) * p.aside,
        a + i * 1.7,
        0,
        p.tilt,
        p.size,
      );
    }
  }
  /** What the height of each line is multiplied by, so that it passes well above whatever mountain lies under it. */
  private over = new Map<string, { k: number; till: number }>();
  private clears(l: LineDTO, from: Fix, to: Fix, reach: number) {
    const key = `${l.p[0]} ${l.p[1]}`,
      had = this.over.get(key);
    if (had && S.tick < had.till) return had.k;
    let k = HIGHER;
    for (let i = 1; i < 40; i++) {
      const w = i / 40,
        y = altitude(l, w * l.len, false);
      if (y < 6) continue;
      const b = [(1 - w) ** 3, 3 * w * (1 - w) ** 2, 3 * w * w * (1 - w), w ** 3],
        x = from.x * b[0] + (from.x + from.dx * reach) * b[1] + (to.x + to.dx * reach) * b[2] + to.x * b[3],
        z = from.z * b[0] + (from.z + from.dz * reach) * b[1] + (to.z + to.dz * reach) * b[2] + to.z * b[3];
      k = Math.max(k, (this.yDeck(x, z) + 3 - this.yDeck(from.x, from.z)) / y);
    }
    k = Math.min(k, 4);
    this.over.set(key, { k, till: S.tick + TICKS_PER_DAY });
    return k;
  }
  /** Airliners take off along their runway, climb, turn, and line up again before landing. */
  private plane(l: LineDTO, v: { d: number; back: boolean }, n: Record<string, number>) {
    const A = S.buildings.get(S.at[l.p[0]]),
      B = l.b >= 0 ? S.buildings.get(S.at[l.p[1]]) : undefined;
    if (!A) return;
    const from = field(A, cx(l.p[1]), cy(l.p[1])),
      to = B ? field(B, cx(l.p[0]), cy(l.p[0])) : { x: cx(l.p[1]) + 0.5, z: cy(l.p[1]) + 0.5, dx: 0, dz: 0 },
      reach = Math.min(20, l.len * 0.35),
      f = v.d / l.len,
      high = this.clears(l, from, to, reach),
      at = (u: number) => {
        const w = Math.min(1, Math.max(0, u)),
          b = [(1 - w) ** 3, 3 * w * (1 - w) ** 2, 3 * w * w * (1 - w), w ** 3];
        return {
          x: from.x * b[0] + (from.x + from.dx * reach) * b[1] + (to.x + to.dx * reach) * b[2] + to.x * b[3],
          z: from.z * b[0] + (from.z + from.dz * reach) * b[1] + (to.z + to.dz * reach) * b[2] + to.z * b[3],
          y: altitude(l, w * l.len, v.back) * high,
        };
      },
      way = v.back ? -1 : 1,
      p = at(f - 0.012 * way),
      m = at(f),
      q = at(f + 0.012 * way),
      a = Math.atan2(q.x - p.x, q.z - p.z),
      far = Math.hypot(q.x - p.x, q.z - p.z) || 1,
      b0 = Math.atan2(m.x - p.x, m.z - p.z),
      b1 = Math.atan2(q.x - m.x, q.z - m.z),
      y0 = this.yDeck(from.x, from.z) * (1 - f) + (B ? this.yDeck(to.x, to.z) : 2) * f;
    const f0 = airfieldOf(A.type, A.n)!,
      y = Math.max(y0 + WHEELS(f0.scale) + m.y, m.y > 1 ? this.yDeck(m.x, m.z) + 1.2 : 0),
      pitch = -Math.atan2(q.y - p.y, far) * 0.7,
      roll = Math.max(-0.5, Math.min(0.5, turn(b1 - b0) * -7));
    this.liner(n, m.x, y, m.z, a, f0.scale, pitch, roll, m.y < 2);
  }
  private liner(
    n: Record<string, number>,
    x: number,
    y: number,
    z: number,
    a: number,
    s: number,
    rx = 0,
    rz = 0,
    legs = true,
  ) {
    this.put('liner', n, x, y, z, a, rx, rz, s);
    if (legs) this.put('linerLegs', n, x, y, z, a, rx, rz, s);
  }
  /**
   * Lines whose plane may not leave the ground, and the end where it waits. Weather or war never takes a plane out of the
   * sky: it lands first, and once the line opens again it leaves at its next departure, not half way.
   */
  private kept = new Map<string, 0 | 1>();
  private flight(l: LineDTO, t: number, n: Record<string, number>) {
    if (!l.pads) {
      this.kept.delete(l.id);
      return;
    }
    const g = onGround(l, t),
      held = this.kept.get(l.id);
    if (l.on && (held === undefined || g?.end === held)) this.kept.delete(l.id);
    else if (held === undefined && (g || !this.flying.has(l.id))) this.kept.set(l.id, g?.end ?? 0);
    const still = this.kept.get(l.id);
    if (still === undefined && !g) {
      this.flying.add(l.id);
      this.plane(l, vehicleAt(l, 0, t), n);
      return;
    }
    this.flying.delete(l.id);
    const end = still ?? g!.end;
    if (end && l.b < 0) return;
    const b = S.buildings.get(S.at[l.p[end ? 1 : 0]]),
      own = S.buildings.get(S.at[l.p[0]]),
      f = b && airfieldOf(b.type, b.n),
      s = own && airfieldOf(own.type, own.n)?.scale;
    if (!b || !f || !s) return;
    const far = l.p[end ? 0 : 1],
      side = field(b, cx(far), cy(far)).side;
    this.ground(
      b,
      rolling(f, l.pads[end], side, still === undefined ? g!.t : 99, still === undefined ? g!.left : 99),
      s,
      n,
    );
  }
  private flying = new Set<string>();
  /** A plane somewhere on its airfield, wheels on the tarmac. */
  private ground(b: BuildingDTO, q: { x: number; z: number; a: number }, s: number, n: Record<string, number>) {
    const r = facing(b, b.n),
      [sin, cos] = [Math.sin(r), Math.cos(r)],
      c = b.n / 2;
    this.liner(
      n,
      b.x + c + q.x * cos + q.z * sin,
      this.yDeck(b.x + c, b.y + c) + WHEELS(s),
      b.y + c - q.x * sin + q.z * cos,
      r + q.a,
      s,
    );
  }
  /** Those without a line wait on their stand. In the workshop, they are out of sight. */
  private idle(n: Record<string, number>) {
    const day = S.tick / TICKS_PER_DAY;
    for (const q of S.wild.planes) {
      if (q.l || (q.d && q.d > day)) continue;
      const b = S.buildings.get(q.b),
        f = b && airfieldOf(b.type, b.n),
        at = f && standsOf(f)[q.s];
      if (!at) continue;
      this.brand = TAILS[b.city % 4];
      this.ground(b, { x: at.x, z: at.z, a: 0 }, f.scale, n);
    }
  }

  /** People in the middle of the street, by cell: those of the last picture. */
  private folk = new Map<number, number[]>();
  meet(x: number, z: number) {
    if (!inMap(Math.floor(x), Math.floor(z))) return;
    const i = idx(Math.floor(x), Math.floor(z)),
      l = this.folk.get(i);
    if (l) l.push(x, z);
    else this.folk.set(i, [x, z]);
  }
  /** Is there somebody where this vehicle is about to park, or to pull out? One waits for them to step aside. */
  private peopled(v: Vehicle): boolean {
    if (!this.folk.size || v.s.kerb < 0.02 || v.s.kerb > 0.99) return false;
    const to = this.stance(v, Math.min(v.j?.L ?? length(v.p), v.s.e + 0.07));
    return this.treads(body(v, to.x, to.z, to.a, 0.03));
  }
  /** Does somebody on foot stand there? */
  private treads(room: Hull): boolean {
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const q = this.folk.get((Math.floor(room.z) + b) * MAP + Math.floor(room.x) + a) ?? [];
        for (let i = 0; i < q.length; i += 2) if (within(room, q[i], q[i + 1], GIRTH)) return true;
      }
    return false;
  }
  /** Speed that leaves time to stop before whoever is in front of the bonnet. */
  private beware(v: Vehicle): number {
    if (!this.folk.size) return 9;
    let go = 9;
    const usual = v.k === 3 ? ACROSS.bike : ACROSS.car,
      // Round something, one looks at the side of the street where one drives.
      lane = usual + (-0.135 - usual) * v.s.over,
      // A siren drives where there is room, not in its lane.
      [x, z] = v.hot && v.s.hull ? [v.s.hull.x, v.s.hull.z] : [v.x - v.dz * lane, v.z + v.dx * lane],
      l = [Math.floor(x), Math.floor(z)];
    for (const [a, b] of [
      [0, 0],
      [Math.round(v.dx), Math.round(v.dz)],
    ]) {
      if (!inMap(l[0] + a, l[1] + b)) continue;
      const q = this.folk.get(idx(l[0] + a, l[1] + b));
      if (q)
        for (let i = 0; i < q.length; i += 2) {
          const f = (q[i] - x) * v.dx + (q[i + 1] - z) * v.dz - v.len / 2,
            side = Math.abs((q[i] - x) * v.dz - (q[i + 1] - z) * v.dx);
          if (f > -0.02 && f < 0.8 && side < 0.1) go = Math.min(go, Math.max(0, f - 0.1) * 3);
        }
    }
    return go;
  }
  /** What the player drives, and the machines of their site. `l`: half its length. */
  hurdle: Bulk[] = [];
  /** Lanes closed by a trench or a crash (see repairs.ts). */
  blocks: Block[] = [];
  /** Vehicles that stay in the lane: a crew at work, somebody who has broken down. One drives round those too. */
  private standing: Block[] = [];
  private stalled = new Set<string>();
  /**
   * Narrow stretches where an officer lets one side through after the other: which one, for how long, when somebody of
   * each side was last seen waiting and last seen inside.
   */
  private flags = new Map<
    number,
    Narrow & { turn: 0 | 1; for: number; seen: number; came: [number, number]; within: [number, number] }
  >();
  /**
   * An officer stands beside this closed lane. Lets one side go until it is empty, or until the other has waited long
   * enough. Returns the side let through, or -1 while the passage empties.
   */
  flag(i: number): 0 | 1 | -1 {
    const own = this.blocks.find((o) => idx(Math.floor(o.x), Math.floor(o.z)) === i);
    if (!own) return -1;
    let q = this.flags.get(i);
    if (!q) {
      q = {
        ...{ x: cx(i) + 0.5, z: cy(i) + 0.5, half: own.half, side: -1, turn: 0, for: 0, seen: this.phase },
        ...{ came: [-9, -9], within: [-9, -9] },
      };
      this.flags.set(i, q);
    }
    // The vehicles of those who came belong to the same stretch, on whichever side of the street they stand.
    const [u, w] = [Math.abs(Math.sin(own.a)), Math.abs(Math.cos(own.a))];
    let [from, to] = [-own.half, own.half];
    for (const o of this.standing) {
      const [dx, dz] = [o.x - (cx(i) + 0.5), o.z - (cy(i) + 0.5)],
        f = dx * u + dz * w;
      if (Math.abs(dx * w - dz * u) > 0.45 || Math.abs(f) > 2.6) continue;
      from = Math.min(from, f - o.half);
      to = Math.max(to, f + o.half);
    }
    const mid = (from + to) / 2;
    [q.x, q.z, q.half] = [cx(i) + 0.5 + mid * u, cy(i) + 0.5 + mid * w, (to - from) / 2 + 0.05];
    q.for += Math.min(3, this.phase - q.seen);
    q.seen = this.phase;
    const other = q.turn ? 0 : 1,
      ago = (l: [number, number], s: 0 | 1) => this.phase - l[s];
    if (ago(q.came, other) < 1 && (q.for > 16 || (q.for > 4 && ago(q.came, q.turn) > 1))) {
      q.turn = other;
      q.for = 0;
    }
    // Nobody is called before the last of the others is out, unless that one never moves.
    q.side = q.for < 1.2 || (ago(q.within, q.turn ? 0 : 1) < 0.6 && q.for < 9) ? -1 : q.turn;
    return q.side;
  }
  /** What the officer of a narrow stretch says to this one: the speed it allows, and whether it is one's turn. */
  private called(v: Vehicle): { go: number; own: boolean } {
    const me = { ...v, over: v.s.over, wait: v.s.wait };
    for (const q of this.flags.values()) {
      if (this.phase - q.seen > 2) continue;
      const { at } = abreast(me, q);
      if (!at) continue;
      (at === 'in' ? q.within : q.came)[headed(v)] = this.phase;
      return { go: told(me, q), own: true };
    }
    return { go: 9, own: false };
  }
  /** Who stands in a lane and is not about to leave: a crew that has got out, or a car that waits for nothing one can see. */
  private mark(all: Vehicle[], lanes: Map<number, Vehicle[]>) {
    this.standing.length = 0;
    this.stalled.clear();
    const add = (v: Vehicle) => {
      const h = v.s.hull as Hull;
      this.standing.push({ x: h.x, z: h.z, a: h.a, half: h.long, by: v.key });
      this.stalled.add(v.key);
    };
    for (const v of all) {
      const h = v.s.hull;
      if (!h || v.high || !v.run || !settled(v)) continue;
      // Two wheels on the pavement: does what sticks out reach those who drive by?
      const right = (h.z - v.z) * v.dx - (h.x - v.x) * v.dz;
      const level = levelAt(S, idx(Math.floor(v.x), Math.floor(v.z))),
        lane = level === HIGHWAY ? 0.27 : level === 2 ? 0.17 : ACROSS.car;
      if (Math.abs(right) - h.wide < lane + HALF[1] + 0.012) add(v);
    }
    for (const l of lanes.values())
      for (const [n, v] of l.entries()) {
        if (v.s.wait < STALLED || !v.s.hull || v.high || v.k === TRAM || slim(v) || settled(v) || v.s.kerb > 0.05)
          continue;
        if (v.s.past || v.s.over > 0.05 || this.folk.has(idx(Math.floor(v.x), Math.floor(v.z)))) continue;
        const way = wayOf(v),
          q = approach(v, way);
        // The lights, the cars in front: those have a reason, and one waits behind them.
        if ((q && q.left < 1.3) || links(idx(Math.floor(v.x), Math.floor(v.z))) > 2) continue;
        const near = (o: Vehicle) => Math.hypot(o.x - v.x, o.z - v.z) < (o.len + v.len) / 2 + 0.7;
        if (l.some((o, m) => m < n && !slim(o) && near(o))) continue;
        if (this.blocks.some((o) => Math.hypot(o.x - v.x, o.z - v.z) < 2)) continue;
        add(v);
      }
  }
  /** Moves the vehicle round what closes its lane. Returns the speed that allows. */
  private detour(v: Vehicle, against: Vehicle[], dt: number): number {
    const s = v.s;
    let d = { go: 9, to: 0 };
    if ((this.blocks.length || this.standing.length) && !v.high && v.k !== TRAM && !v.j?.rest) {
      const reach = (o: Block) => o.by !== v.key && Math.abs(o.x - v.x) < 2.5 && Math.abs(o.z - v.z) < 2.5,
        near = [...this.blocks.filter(reach), ...this.standing.filter(reach)],
        // A siren stops for nobody.
        call = v.hot ? { go: 9, own: false } : this.called(v);
      if (near.length)
        d = dodge(
          { ...v, slim: slim(v), over: s.over, wait: s.wait },
          near,
          // Called, one goes: the others are held back.
          call.own
            ? []
            : against
                .filter((u) => u !== v && !u.high && !u.j?.rest)
                .map((u) => ({ ...u, over: u.s.over, wait: u.s.wait })),
        );
      if (call.go < 9) d = { go: Math.min(d.go, call.go), to: 0 };
      // Where it is going to stop and stay, it keeps to the kerb.
      if (v.run && v.j && v.j.L - s.e < 0.8) d.to = 0;
    }
    // Out of a knot on two wheels: one swings round whoever stands in the lane, and comes back in once past.
    if (
      s.thru &&
      slim(v) &&
      [...(s.past ?? [])].some((k) => {
        const o = this.drives.get(k)?.hull;
        return !!o && !!s.hull && Math.cos(o.a - s.hull.a) > 0.7;
      })
    )
      d.to = 1;
    // The wheels have to roll for that: nobody slides sideways.
    const far = (d.to - s.over) * Math.min(1, dt * (d.to > s.over ? 5 : 3.4)),
      most = (0.05 + Math.abs(s.v) * 4.5) * dt;
    s.over += Math.max(-most, Math.min(most, far));
    if (s.over < 0.004) s.over = 0;
    return d.go;
  }
  /** Middle of the lane at one cell of the way: cycles hug the kerb, a motorway has two lanes each way. */
  private laneAt(v: Vehicle, d: number): number {
    const cell = cellAt(v.p, d),
      wide = levelAt(S, cell);
    if (v.k === 3) return wide === HIGHWAY ? 0.4 : wide === 2 ? 0.3 : ACROSS.bike;
    // Most keep to the right, a few overtake.
    if (motor(cell)) return h1(v.id) > 0.35 ? 0.09 : -0.16;
    return wide === HIGHWAY ? (h1(v.id) > 0.45 ? 0.27 : 0.12) : wide === 2 ? 0.17 : ACROSS.car;
  }
  /**
   * A point of the lane, `e` cells after the start. Where the road widens, the lane drifts once on the wide part: before
   * its edge, cars are parked.
   */
  private lane(v: Vehicle, e: number) {
    const L = length(v.p),
      s = v.s,
      d = v.back ? L - e : e,
      w = v.back ? -1 : 1,
      at = bend(v.p, d, false, true),
      a = Math.atan2(at.dx * w, at.dz * w),
      n = Math.floor(d),
      t = d - n,
      from = this.laneAt(v, n),
      more = this.laneAt(v, n + 1) - from,
      drift = Math.max(0, Math.min(1, more > 0 ? t * 2 - 1 : t * 2)),
      usual =
        from +
        more * drift * drift * (3 - 2 * drift) +
        // Stopped where they are needed, two wheels on the pavement: the others can pass.
        (v.run && v.run.kind !== 'plow'
          ? v.run.swing !== undefined
            ? 0
            : // Both axles against the kerb where they stand.
              Math.max(0, Math.min(1, 1.25 - (v.run.home ? e - (v.run.off ?? 0) : v.j!.L - e) * 1.8)) * ASIDE
          : 0) +
        // As far as the parked cars, no further.
        s.pull * (s.pull > 0 ? (v.k === 3 ? 0.03 : aside(HALF[v.k])) : v.run && urgent(v.run) ? 0.26 : 0.09),
      // Round a trench, on the other side of the street.
      lane = usual + (-0.135 - usual) * s.over;
    return { x: at.x - Math.cos(a) * lane, z: at.z + Math.sin(a) * lane, a, up: at.up };
  }
  /**
   * Where a vehicle stands once it has driven `e` cells: in its lane, round a trench, or on the way to its place. It is
   * carried by two axles, both on the lane: in a bend the body follows them, and its tail cuts the corner a little.
   */
  private stance(v: Vehicle, e: number, turning: ReturnType<typeof circle> = null) {
    if (v.run?.swing !== undefined) return this.swung(v, e, v.run.swing);
    const at = turning ? { x: turning.x, z: turning.z, a: v.s.a, up: this.lane(v, e).up } : this.axles(v, e),
      j = v.high ? null : v.j,
      side = j && berth(j, e, (first, d) => this.axles(v, first ? d : j.L - d)),
      q = {
        ...{ x: at.x, z: at.z, a: at.a, up: at.up, kerb: 0, den: false, longer: 1 },
        ...side,
        shed: side?.shed,
      };
    return v.s.aside || v.s.yaw ? beside(q, v.s.aside, v.s.yaw) : q;
  }
  /** Turning round in three moves: forward across the street, back towards the kerb, then forward into the other lane. */
  private swung(v: Vehicle, e: number, t: number) {
    const q = this.axles(v, e),
      wide = 2 * this.laneAt(v, Math.floor(e)) + ASIDE,
      leg = Math.min(2, Math.floor(t * 3)),
      u = Math.min(1, t * 3 - leg),
      k = u * u * (3 - 2 * u),
      [f, r, turn] = [0, 1, 2].map((n) => SWUNG[leg][n] + (SWUNG[leg + 1][n] - SWUNG[leg][n]) * k),
      [s, c] = [Math.sin(q.a), Math.cos(q.a)];
    return { ...{ x: q.x + s * f - c * r * wide, z: q.z + c * f + s * r * wide, a: q.a + turn, up: q.up }, ...STILL };
  }
  /** On both axles, each of them in the lane. */
  private axles(v: Vehicle, e: number) {
    const half = v.len * 0.3,
      [f, b] = [this.lane(v, e + half), this.lane(v, e - half)];
    return { x: (f.x + b.x) / 2, z: (f.z + b.z) / 2, a: Math.atan2(f.x - b.x, f.z - b.z), up: (f.up + b.up) / 2 };
  }
  /** How sharply the way turns just ahead: 0 straight on, 1 at the corner of a street. Nobody takes one at full speed. */
  private sharp(v: Vehicle): number {
    const L = v.j?.L ?? length(v.p);
    if (L < 1) return 0;
    let most = 0,
      was = this.lane(v, v.s.e).a;
    const first = was;
    for (const far of [0.35, 0.7]) {
      const a = this.lane(v, Math.min(L, v.s.e + far)).a;
      most = Math.max(most, Math.abs(turn(a - was)), Math.abs(turn(a - first)) * 0.8);
      was = a;
    }
    return Math.min(1, most / 1.1);
  }
  /** Where somebody drives through a garage door right now. */
  doors: [number, number][] = [];
  /** Shutters of garages that are not down: how far up, and until when somebody needs them. */
  private shutters = new Map<number, { x: number; z: number; a: number; up: number; till: number }>();
  /** The shutter goes up in front of this one. Says whether it is high enough to pass. */
  private lifted(d: NonNullable<Stand['shed']>, sec: number): boolean {
    const o = this.shutters.get(d.id);
    if (o) o.till = sec + 0.8;
    else this.shutters.set(d.id, { ...d, up: 0, till: sec + 0.8 });
    return !!o && o.up > 0.9;
  }
  private garages(sec: number, dt: number, n: Record<string, number>) {
    for (const [id, o] of this.shutters) {
      o.up = Math.max(0, Math.min(1, o.up + (sec < o.till ? dt : -dt) * 1.1));
      if (!o.up && sec > o.till) this.shutters.delete(id);
      const m = this.m.garage,
        b = S.buildings.get(id);
      if (!b) this.shutters.delete(id);
      if (!b || n.garage >= m.instanceMatrix.count) continue;
      this.m4.compose(
        this.p.set(o.x, relief.floor(b) + 0.02, o.z),
        this.q.setFromEuler(this.e.set(0, o.a, 0, 'YXZ')),
        this.s.set(1, 0.118 * o.up, 1),
      );
      m.setMatrixAt(n.garage++, this.m4);
    }
  }
  /** Garages that let somebody out in this very picture. */
  private opening = new Set<number>();
  /** Is somebody right in front of the garage door of this building? */
  private crowded(b: number | undefined, lorry: boolean): boolean {
    const g = gate(b, lorry);
    if (!g || !b) return false;
    if (this.opening.has(b)) return true;
    this.opening.add(b);
    for (const s of this.drives.values()) if (s.hull && Math.hypot(s.hull.x - g.x, s.hull.z - g.z) < 0.46) return true;
    return false;
  }
  /** Does anybody stand in the lane that this crew is about to join? */
  private queued(r: Run): boolean {
    for (const s of this.drives.values())
      if (s.hull && s.kerb < 0.3 && Math.abs(s.v) < 0.35)
        for (const d of [0, 0.7, 1.4]) {
          const p = pointAt(r.p, Math.min(r.L, d));
          if (Math.hypot(s.hull.x - p.x - 0.5, s.hull.z - p.y - 0.5) < 0.45) return true;
        }
    return false;
  }
  /** Is another crew still in the doorway? The queue that drives by does not count: it makes way. */
  private jammed(b: number | undefined): boolean {
    const g = gate(b, false);
    if (!g || !b) return false;
    if (this.opening.has(b)) return true;
    this.opening.add(b);
    for (const [k, s] of this.drives)
      if (k[0] === 'r' && s.hull && s.kerb > 0.4 && Math.hypot(s.hull.x - g.x, s.hull.z - g.z) < 0.46) return true;
    return false;
  }
  /**
   * Whoever sits at the wheel looks ahead: nobody drives into what the others occupy, whatever lane it is in. When two of
   * them wait for each other, the one who came first goes.
   */
  private eyes(v: Vehicle, near: Map<number, Vehicle[]>): number {
    const s = v.s,
      L = length(v.p);
    if (settled(v) || rings[idx(Math.floor(v.x), Math.floor(v.z))]) return 9;
    let me = s.hull;
    if (!me) {
      const q = this.stance(v, s.e);
      me = body(v, q.x, q.z, q.a);
    }
    const pose = (far: number) => {
        return this.stance(v, Math.max(0, Math.min(L, s.e + far)));
      },
      // Whoever pulls out looks as far as the end of the manoeuvre, and at those who arrive.
      round = this.around(v, me, near, s.kerb > 0.8 ? 2.2 : 0.3 + Math.abs(s.v) * 0.5);
    if (!round.length) return 9;
    // Leaving its place: everybody else goes first.
    // Not a fire engine: when the doors open, the street stops.
    const leaves = !!v.j && !v.j.rest && !v.hot && s.kerb > 0.04 && s.e < v.j.L / 2,
      // In front of a busy station that would never end: after a while it takes its turn like anybody else.
      kind = s.wait < KNOT * 3;
    if (s.back > 0 && leaves) {
      // Back where it came from, if nobody took the room behind.
      if (s.e <= 0.001) return 0;
      const b = pose(-0.1),
        tail = body(v, b.x, b.z, b.a);
      for (const [o, it] of round)
        if (overlap(tail, it, 0.004) && Math.hypot(b.x - it.x, b.z - it.z) < Math.hypot(me.x - it.x, me.z - it.z)) {
          s.by.push(o);
          return 0;
        }
      return -0.4;
    }
    // Pulling out: one waits in one's place for a gap in the lane, unless nobody has let one in for long.
    // A siren does not wait for one: it noses out, and the street stops.
    if (v.j && !v.hot && s.kerb > 0.8 && s.e < v.j.L / 2 && s.wait < 14)
      for (const far of [0.3, 0.5, 0.75, 1]) {
        const q = pose(far);
        if (q.kerb > 0.9) continue;
        const next = body(v, q.x, q.z, q.a);
        for (const [o, it] of round)
          if (o.k !== 3 && (o.s.kerb < 0.5 || (o.j && !o.j.rest && o.s.e > o.j.L / 2)))
            for (const t of [0, 0.4 * o.s.v, 0.9 * o.s.v])
              if (overlap(next, { ...it, x: it.x + Math.sin(it.a) * t, z: it.z + Math.cos(it.a) * t })) return 0;
      }
    let go = 9;
    // Room to stop in, then what one slows down for.
    const stop = 0.06 + s.v * 0.22;
    for (const far of [stop, stop + 0.12 + s.v * 0.2]) {
      const q = pose(far),
        next = body(v, q.x, q.z, q.a, 0.035);
      for (const [o, it] of round) {
        if (!overlap(next, it, 0.004)) continue;
        const same = Math.cos(it.a - me.a);
        // Already touching: the one in front pulls away. In front: where one goes, which may be backwards.
        const front = (it.x - me.x) * (q.x - me.x) + (it.z - me.z) * (q.z - me.z);
        if (front < -0.0005 || (front < 0.0005 && v.key < o.key)) continue;
        // One of them is only leaving its place: it goes back, and the other one passes.
        const out = !!o.j && !o.j.rest && !o.hot && o.s.kerb > 0.04 && o.s.e < o.j.L / 2;
        if (far === stop && leaves && kind && !out && !settled(o) && s.wait > YIELD) {
          s.back = PATIENCE + h1(v.id) * PATIENCE;
          return 0;
        }
        // Both are leaving: the one who came last goes back.
        if (far === stop && leaves && kind && out && s.wait > YIELD * 1.5 && o.s.wait > 0.5 && v.key > o.key) {
          s.back = PATIENCE + h1(v.id) * PATIENCE;
          return 0;
        }
        // Face to face, or both across the same junction: one of them has to start.
        if (s.wait > 2 && same < 0.8 && !settled(o) && o.s.wait > 1 && v.key < o.key) continue;
        // Nose to nose: the other one goes first, and needs the room. Back a little, if nobody is behind.
        if (far === stop && s.wait > 3 && s.kerb < 0.9 && same < 0.3 && !settled(o)) {
          const b = pose(-0.12),
            tail = body(v, b.x, b.z, b.a, 0.02);
          if (s.e > 0.12 && !round.some(([u, h]) => u !== o && overlap(tail, h))) return -0.3;
        }
        if (far === stop) s.by.push(o);
        go = Math.min(go, far === stop ? 0 : Math.max(0.12, o.s.v * 0.7));
      }
    }
    return go;
  }
  /**
   * Drives in and out of every parking place around, on paper, from both ends of the street: what a few pictures of a
   * living town only show by chance. Says where a wall stands in the way. See audit.ts.
   */
  drill(
    X: number,
    Z: number,
    R: number,
    wall: (x: number, z: number) => boolean,
    posts: (x: number, z: number) => { x: number; z: number }[] = () => [],
  ): Clash[] {
    const out: Clash[] = [];
    for (const b of S.buildings.values()) {
      if (Math.abs(b.x - X) > R || Math.abs(b.y - Z) > R) continue;
      const d = doorOf(b),
        [s, c] = [Math.round(Math.sin(d.a)), Math.round(Math.cos(d.a))],
        /** Four cells of street from there, one way or the other. */
        along = (x0: number, z0: number, way: number) => {
          const p: number[] = [];
          for (let k = 0; k < 5 && inMap(x0 + c * k * way, z0 - s * k * way); k++) {
            const i = idx(x0 + c * k * way, z0 - s * k * way);
            if (!S.road[i]) break;
            p.push(i);
          }
          return p;
        };
      for (const way of [1, -1]) {
        for (const m of [1, 3, 5]) {
          const l: (Stand | null)[] = [...stands.every(b.id, m).filter((q) => !q.side), ...(m === 3 ? [] : [null])];
          l.forEach((q, n) => {
            // A trip starts in the street its gate opens on, not at the front door.
            const [X0, Z0] = (q ?? gateOf(b, m === 5)).via?.[0] ?? [d.x + s * 0.55, d.z + c * 0.55],
              p = along(Math.floor(X0), Math.floor(Z0), way);
            if (p.length < 3) return;
            for (const comes of [false, true]) {
              const j = {
                  ...journey({
                    i: 1,
                    m,
                    p: comes ? [...p].reverse() : p,
                    f: comes ? 0 : b.id,
                    t: comes ? b.id : 0,
                  } as TripDTO),
                  ends: { from: comes ? null : q, to: comes ? q : null },
                },
                v = {
                  k: m === 5 ? HGV : m,
                  id: 1,
                  p: j.p,
                  back: false,
                  len: LONG[m === 5 ? HGV : m],
                  j,
                  run: null,
                  hot: false,
                  high: false,
                } as unknown as Vehicle;
              v.s = { pull: 0, over: 0, aside: 0, yaw: 0 } as Drive;
              for (let e = 0; e <= j.L; e += 0.05) {
                const at = bend(j.p, e, false, true);
                [v.x, v.z] = [at.x, at.z];
                const o = this.stance(v, e);
                // The last stretch into a garage is out of sight.
                if (o.den && o.kerb > 0.1) continue;
                const h = body(v, o.x, o.z, o.a),
                  [u, w] = [Math.sin(o.a), Math.cos(o.a)],
                  // Where it leaves the lane: what stands at the corners of a street is not on its way.
                  post = m === 1 && o.kerb > 0.02 && posts(o.x, o.z).some((q) => within(h, q.x, q.z, 0.012)),
                  hit = [-0.92, -0.45, 0, 0.45, 0.92].some((f) =>
                    [-0.85, 0.85].some((r) =>
                      wall(o.x + r * h.wide * w + f * h.long * u, o.z - r * h.wide * u + f * h.long * w),
                    ),
                  );
                if (!hit && !post) continue;
                out.push({
                  // Not a text of the game: the console of whoever checks a town.
                  a: [
                    m === 1 ? 'car' : m === 5 ? 'lorry' : 'two',
                    q ? n : 'garage',
                    comes ? 'in' : 'out',
                    e.toFixed(2),
                    o.kerb.toFixed(2),
                  ].join(', '),
                  b: `${b.type} ${b.lv} v${b.v} ${b.x},${b.y} n${b.n}`,
                  x: +o.x.toFixed(3),
                  z: +o.z.toFixed(3),
                });
                break;
              }
            }
          });
        }
      }
    }
    return out;
  }
  /** Those who are within reach of a place, with the room they take right now. */
  private around(v: Vehicle, at: Hull, near: Map<number, Vehicle[]>, reach = 0.4, every = false): [Vehicle, Hull][] {
    const l: [Vehicle, Hull][] = [],
      here = idx(Math.floor(at.x), Math.floor(at.z));
    for (let c = 0; c < 9; c++)
      for (const o of near.get(here + (c % 3) - 1 + (Math.floor(c / 3) - 1) * MAP) ?? [])
        if (o !== v && o.s.hull && !o.high && o.k !== TRAM && (every || !ghosts(v, o))) {
          const h = o.s.hull,
            far = reach + at.long + h.long + 0.1;
          if (Math.abs(h.x - at.x) < far && Math.abs(h.z - at.z) < far) l.push([o, h]);
        }
    return l;
  }
  /**
   * The law of physics, whatever the driver decided: a step that would end inside another vehicle is not made. Those who
   * move after this one see where it is now, so that two of them never take the same gap. Returns false when it stays.
   */
  private seen: (x: number, z: number) => boolean = () => true;
  private step(v: Vehicle, near: Map<number, Vehicle[]>): boolean {
    const s = v.s;
    if (v.high || v.k === TRAM || settled(v) || circle(v)) return true;
    const q = this.stance(v, s.e);
    // Coming out of a garage is a step like any other: two of them never come through the same door at once.
    if (!s.hull && !(q.den && q.kerb > 0.5 && q.kerb <= 0.96)) return true;
    const next = body(v, q.x, q.z, q.a),
      me = s.hull ?? next;
    // Behind its garage door it meets nobody.
    if (!(q.den && q.kerb > 0.96))
      for (const [o, it] of this.around(v, me, near)) {
        if (!overlap(next, it, 0.004)) continue;
        // Touching already: only what takes them apart.
        if (
          s.hull &&
          overlap(me, it, 0.004) &&
          Math.hypot(next.x - it.x, next.z - it.z) > Math.hypot(me.x - it.x, me.z - it.z)
        )
          continue;
        s.by.push(o);
        return false;
      }
    s.hull = next;
    return true;
  }
  /** A knot nobody could undo: these two squeeze past each other, until they are apart. */
  private untie(v: Vehicle, near: Map<number, Vehicle[]>) {
    const s = v.s,
      me = s.hull;
    // Half way through somebody, one goes on to the end: stopping there is the one thing that must not happen.
    let amid = false;
    if (s.past && me) {
      const here = idx(Math.floor(me.x), Math.floor(me.z)),
        close = new Set<string>();
      for (let c = 0; c < 9; c++)
        for (const o of near.get(here + (c % 3) - 1 + (Math.floor(c / 3) - 1) * MAP) ?? [])
          if (
            s.past.has(o.key) &&
            o.s.hull &&
            Math.hypot(o.s.hull.x - me.x, o.s.hull.z - me.z) < (o.len + v.len) / 2 + 0.2 &&
            // Once apart, two that go the same way follow each other like anybody else, except a siren until it is past.
            ((s.thru && slim(v)) || v.hot || o.hot || Math.cos(o.s.hull.a - me.a) < 0.7 || overlap(me, o.s.hull, 0.002))
          ) {
            close.add(o.key);
            amid ||= overlap(me, o.s.hull, 0.004);
          }
      s.past = close.size ? close : null;
    }
    if (!s.past || settled(v)) s.thru = s.ghost = false;
    // From high above nobody can tell who let whom through, but everybody sees a queue.
    const watched = (this.low || s.wait < TANGLED) && this.seen(me?.x ?? v.x, me?.z ?? v.z);
    // Where nobody looks, knots open at once. Whoever comes into sight in the middle of one is put in order first.
    if (watched && !s.shown && me && !settled(v)) this.tidy(v, near);
    s.shown = watched;
    // Still behind its garage door, where somebody looks: it does not squeeze past those who are outside.
    if (!me && s.kerb > 0.9 && watched && s.wait < KNOT * 4) {
      s.past = null;
      return;
    }
    if (
      !s.by.length ||
      s.wait < (amid ? 0.6 : v.hot ? HURRY : me && watched ? (this.waved(me.x, me.z) ? UNSEEN : KNOT) : UNSEEN)
    )
      return;
    // In a queue one waits for the one in front, however long: it is up to the first of them to get out. Unless that one
    // is there to stay, waits for us, or stands at the kerb where we want to park: there, neither would ever move.
    if (
      watched &&
      !amid &&
      // A siren does not queue: whatever gap there is beside them, it takes it.
      !v.hot &&
      s.wait < KNOT * 3 &&
      s.kerb < 0.1 &&
      s.by.some((o) => {
        const it = o.s.hull;
        if (!me || !it || settled(o) || this.stalled.has(o.key) || o.s.kerb > 0.1 || o.s.by.includes(v)) return false;
        return Math.cos(it.a - me.a) > 0.7 && (it.x - me.x) * Math.sin(me.a) + (it.z - me.z) * Math.cos(me.a) > 0;
      })
    )
      return;
    // In sight, only when there is room behind the other one: nobody stops half way through. A ring where everybody waits
    // for everybody still opens in the end.
    // One at a time, as when somebody stands there and waves them on.
    if (
      watched &&
      !amid &&
      me &&
      s.wait < (v.hot ? KNOT : KNOT * 4) &&
      (this.busyThere(v, near) || !this.comesOut(v, near))
    )
      return;
    if (watched && me) {
      // Asked again while it has the turn already: the time it has lost still counts.
      if (!s.thru) [s.tight, s.far] = [0, s.e];
      s.thru = true;
    } else s.ghost = true;
    s.past ??= new Set();
    for (const o of s.by) {
      s.past.add(o.key);
      // Both know it, so that both help to end it.
      o.s.past ??= new Set();
      o.s.past.add(v.key);
    }
    s.back = 0;
    this.untied++;
  }
  /**
   * Junctions a siren is about to reach, and along which streets (1 east and west, 2 north and south, 3 both): the street
   * across stops, those ahead of it drive on, and nobody sets foot on the crossings.
   */
  private wail = new Map<number, number>();
  private hear(all: Vehicle[]) {
    this.wail.clear();
    for (const v of all) {
      // One that cannot move holds nobody up.
      if (!v.hot || v.high || v.s.wait > 8 || !v.j) continue;
      const cells = cellsOf(v.j.p);
      for (let k = Math.round(v.s.e); k < Math.min(cells.length, v.s.e + HEARD); k++)
        if (cells[k] < CELLS && links(cells[k]) > 2) {
          const from = k ? cells[k - 1] % CELLS : cells[k],
            axis = cy(from) === cy(cells[k]) ? 1 : 2;
          this.wail.set(cells[k], (this.wail.get(cells[k]) ?? 0) | axis);
        }
    }
  }
  /** Streets in front of the gates of those who leave in a hurry: a queue leaves them clear. */
  private exits = new Set<number>();
  private mapped = -99;
  private outlets(sec: number) {
    if (sec - this.mapped < 20 && sec >= this.mapped) return;
    this.mapped = sec;
    this.exits.clear();
    for (const b of S.buildings.values()) {
      if (!RESCUE.has(b.type)) continue;
      const d = doorOf(b),
        [x, z] = [Math.floor(d.x + Math.sin(d.a) * 0.55), Math.floor(d.z + Math.cos(d.a) * 0.55)];
      if (inMap(x, z) && S.road[idx(x, z)]) this.exits.add(idx(x, z));
    }
  }
  /** Vehicles at a standstill, by cell and direction: counted once a second. */
  private queues = new Map<number, number>();
  private counted = -9;
  /** One search per picture: the others look at the next one. */
  private asking = false;
  /** Cells with a closed lane: whoever can go another way does. */
  private shutLane = new Set<number>();
  private count(all: Vehicle[], sec: number) {
    this.asking = false;
    if (sec - this.counted < 1 && sec >= this.counted) return;
    this.counted = sec;
    this.queues.clear();
    this.shutLane.clear();
    for (const o of this.blocks) this.shutLane.add(idx(Math.floor(o.x), Math.floor(o.z)));
    for (const v of all) {
      if (v.s.wait < 2 || settled(v) || v.s.kerb > 0.3 || slim(v)) continue;
      const key = ((v.high ? CELLS : 0) + idx(Math.floor(v.x), Math.floor(v.z))) * 4 + wayOf(v);
      this.queues.set(key, (this.queues.get(key) ?? 0) + 1);
    }
  }
  private streets: Streets = {
    next: (n, k) => {
      const j = nextNode(S, n, k);
      return j >= 0 && fair(S, n, j, k) ? j : -1;
    },
    cost: (n) => THROUGH[levelAt(S, n)] + (n < CELLS && isTrack(S.surf[n]) ? 4 : 0),
    stuck: (n, k) =>
      n < CELLS && this.shut?.(cx(n) + 0.5, cy(n) + 0.5)
        ? Number.POSITIVE_INFINITY
        : // A train goes by: a moment to wait, no more.
          (this.queues.get(n * 4 + k) ?? 0) + (this.closed.has(n) ? 1 : 0) + (this.shutLane.has(n) ? 2 : 0),
  };
  /** Changes of way so far. */
  rerouted = 0;
  /** Stuck for a while: the driver turns at the next junction, when another way is clearly better. */
  private rethink(v: Vehicle, sec: number) {
    const s = v.s,
      j = v.j;
    if (!j || j.rest || v.back || s.kerb > 0.02 || s.past || this.asking) return;
    if (s.wait < (v.hot ? HURRY : STUCK + CALM * h1(v.id)) || (s.minds ?? 0) >= MINDS) return;
    if (s.looked !== undefined && sec - s.looked < (v.hot ? 3 : AGAIN)) return;
    const cells = cellsOf(j.p);
    let k = Math.ceil(s.e + LATE);
    while (k < cells.length - 1 && !(cells[k] < CELLS && links(cells[k]) > 2)) k++;
    s.looked = sec;
    this.asking = true;
    const p = another(cells, k, this.streets);
    if (!p) return;
    // A crew stops short of the end of its way: as short as before.
    j.L += length(p) - length(j.p);
    v.p = j.p = p;
    j.box = undefined;
    s.minds = (s.minds ?? 0) + 1;
    this.rerouted++;
  }
  /**
   * Getting out of a knot like a careful driver: the wheels turned, at a walking pace, through whatever gap there is
   * beside the others, two wheels on the pavement if need be. Without a gap it backs a little to have room to turn.
   */
  private weave(v: Vehicle, near: Map<number, Vehicle[]>, dt: number, beat: number): number {
    const s = v.s,
      me = s.hull;
    if (!me) return 0;
    const L = length(v.p),
      all = this.around(v, me, near, 0.6, true),
      [was, nose] = [s.aside, s.yaw];
    [s.aside, s.yaw] = [0, 0];
    const line = AHEAD.map((far) => this.stance(v, Math.min(L, s.e + far))),
      tail = this.stance(v, Math.max(0, s.e - 0.08));
    [s.aside, s.yaw] = [was, nose];
    // Touching already, from before: only what takes them apart.
    const clear = (q: { x: number; z: number; a: number }, room = 0.006) => {
      const h = body(v, q.x, q.z, q.a, room);
      return !all.some(
        ([, it]) =>
          overlap(h, it) &&
          !(overlap(me, it) && Math.hypot(q.x - it.x, q.z - it.z) > Math.hypot(me.x - it.x, me.z - it.z) + 1e-4),
      );
    };
    let best = 0,
      free = -1,
      cost = 9;
    for (let n = -14; n <= 9; n++) {
      const to = n * 0.02,
        slope = Math.max(-0.6, Math.min(0.6, (to - was) / 0.2));
      let k = 0;
      for (; k < line.length; k++) {
        const turned = Math.abs(to - was) > Math.abs(slope) * AHEAD[k];
        if (!clear(beside(line[k], turned ? was + slope * AHEAD[k] : to, turned ? slope : 0))) break;
      }
      const c = Math.abs(to - was) + Math.abs(to) * 0.4;
      if (k > free || (k === free && c < cost)) [best, free, cost] = [to, k, c];
    }
    const steer = Math.max(-0.6, Math.min(0.6, (best - was) / 0.2));
    // Seeing a gap is not enough: only ground gained counts, or two of them would try the same gap for ever.
    if (s.e > (s.far ?? s.e) + 0.03) [s.far, s.tight] = [s.e, Math.max(0, s.tight - 1)];
    else s.tight += dt;
    if (s.tight > (v.hot ? TIGHT / 2 : TIGHT) || s.wait > (v.hot ? KNOT : LOST)) s.ghost = true;
    if (free > 0) {
      s.yaw += (steer - s.yaw) * Math.min(1, dt * 6 * beat);
      s.aside += s.yaw * Math.max(0, s.v) * dt;
      return 0.45 * beat;
    }
    // Wheels straight and a little back.
    s.yaw -= s.yaw * Math.min(1, dt * 4 * beat);
    return s.e > 0.1 && clear(beside(tail, was, s.yaw)) ? -0.2 * beat : 0;
  }
  /** Back into its line once there is room, and out of the way of somebody who squeezes past. */
  private straighten(v: Vehicle, near: Map<number, Vehicle[]>, dt: number) {
    const s = v.s,
      me = s.hull;
    if (!me || settled(v)) return;
    let to = 0;
    if (s.past)
      for (const o of this.beside(me, near)) {
        const it = o.s.hull as Hull;
        if (!o.s.thru || o.s.ghost || !s.past.has(o.key) || Math.hypot(it.x - me.x, it.z - me.z) > 0.7) continue;
        const right = (it.z - me.z) * Math.sin(me.a) - (it.x - me.x) * Math.cos(me.a);
        to = right > 0 ? -0.05 : 0.05;
      }
    const far = to - s.aside,
      // The wheels have to roll for that: a car that stands only creeps.
      most = (0.03 + Math.abs(s.v) * 0.5) * dt;
    s.aside += Math.max(-most, Math.min(most, far));
    if (!to && Math.abs(s.aside) < 0.002) s.aside = 0;
    const nose = Math.abs(s.v) > 0.05 ? Math.max(-0.5, Math.min(0.5, far / 0.25)) : 0;
    s.yaw += (nose - s.yaw) * Math.min(1, dt * 5);
    if (!s.aside && Math.abs(s.yaw) < 0.004) s.yaw = 0;
  }
  /** Finds a free place on its own way, behind if there is one, for somebody who stands in another vehicle. */
  private tidy(v: Vehicle, near: Map<number, Vehicle[]>) {
    const s = v.s,
      L = length(v.p),
      free = (h: Hull) => !this.beside(h, near).some((o) => o !== v && overlap(h, o.s.hull as Hull, 0.004));
    if (!s.hull || free(s.hull)) return;
    for (let far = 0.1; far < 3; far += 0.1)
      for (const e of [s.e - far, s.e + far]) {
        if (e < 0 || e > L) continue;
        const q = this.stance(v, e),
          room = body(v, q.x, q.z, q.a, 0.02);
        if (q.kerb > 0.02 || !free(room)) continue;
        [s.e, s.v, s.hull, s.past, s.thru, s.ghost] = [e, 0, body(v, q.x, q.z, q.a), null, false, false];
        s.a = Number.NaN;
        s.head = undefined;
        return;
      }
  }
  /** Is somebody squeezing past this one right now? It then stands still. */
  private passed(v: Vehicle, near: Map<number, Vehicle[]>): boolean {
    const me = v.s.hull;
    return !!me && this.beside(me, near).some((o) => o.s.thru && v.s.past?.has(o.key) && overlap(me, o.s.hull as Hull));
  }
  /** Has somebody else within a few metres got the turn? */
  private busyThere(v: Vehicle, near: Map<number, Vehicle[]>): boolean {
    const me = v.s.hull;
    return !!me && this.beside(me, near).some((o) => o !== v && o.s.thru);
  }
  /** Everybody on the picture in the nine cells round a place, whoever is allowed to squeeze past whom. */
  private beside(at: Hull, near: Map<number, Vehicle[]>): Vehicle[] {
    const l: Vehicle[] = [],
      here = idx(Math.floor(at.x), Math.floor(at.z));
    for (let c = 0; c < 9; c++)
      for (const o of near.get(here + (c % 3) - 1 + (Math.floor(c / 3) - 1) * MAP) ?? []) if (o.s.hull) l.push(o);
    return l;
  }
  /** Would it come out on the other side of those in its way, without running into the next one? */
  private comesOut(v: Vehicle, near: Map<number, Vehicle[]>): boolean {
    const L = length(v.p);
    for (let far = 0.1; far < 1.6; far += 0.1) {
      if (v.s.e + far > L) return true;
      const q = this.stance(v, v.s.e + far),
        room = body(v, q.x, q.z, q.a, 0.02);
      if (v.s.by.some((o) => o.s.hull && overlap(room, o.s.hull))) continue;
      return !this.around(v, room, near).some(([, it]) => overlap(room, it));
    }
    return false;
  }
  /**
   * Two that squeezed past each other and now go the same way: without this they would drive on as one, for as long as
   * they share the lane. The one behind lets the other pull ahead, or backs off when that one cannot move.
   */
  private part(v: Vehicle, near: Map<number, Vehicle[]>): number {
    const s = v.s,
      me = s.hull;
    // Whoever has waited long for that goes on: two of them may each have the other in front.
    if (!me || !s.past || s.kerb > 0.9 || s.wait > UNSEEN) return 9;
    const here = idx(Math.floor(me.x), Math.floor(me.z));
    for (let c = 0; c < 9; c++)
      for (const o of near.get(here + (c % 3) - 1 + (Math.floor(c / 3) - 1) * MAP) ?? []) {
        const it = o.s.hull;
        if (o === v || !it || !s.past.has(o.key) || Math.cos(it.a - me.a) < 0.6 || !overlap(me, it, 0.004)) continue;
        const ahead = (it.x - me.x) * Math.sin(me.a) + (it.z - me.z) * Math.cos(me.a);
        if (ahead < -0.01 || (ahead <= 0.01 && v.key < o.key)) continue;
        if (o.s.v > 0.1) return o.s.v * 0.3;
        const b = this.stance(v, Math.max(0, s.e - 0.12)),
          tail = body(v, b.x, b.z, b.a, 0.02);
        return s.e > 0.12 && !this.around(v, tail, near).some(([, h]) => overlap(tail, h)) ? -0.25 : 0;
      }
    return 9;
  }
  /** Is a patrol there, directing the traffic? Everybody then goes when told to. */
  private waved(x: number, z: number): boolean {
    for (const r of S.runs.values()) {
      const i = r.p[r.p.length - 1];
      if (r.kind === 'patrol' && atWork(r) && Math.hypot(cx(i) + 0.5 - x, cy(i) + 0.5 - z) < 4) return true;
    }
    return false;
  }
  /** Knots undone that way so far: a town that drives well has next to none. */
  untied = 0;
  /** Rooms taken by those who set off in this very picture, and the last of them: the first step starts from there. */
  private fresh: Hull[] = [];
  private room: Hull | null = null;
  /**
   * Would this one appear on top of somebody? Then it waits a little before it sets off. `own`: the same vehicle, known by
   * another name until now, a crew on its way home.
   */
  private filled(j: Journey, k: number, own = ''): boolean {
    const at = bend(j.p, j.e, false, true),
      v = {
        k,
        id: j.i,
        p: j.p,
        back: false,
        len: LONG[k],
        j,
        run: null,
        hot: false,
        high: false,
      } as unknown as Vehicle;
    v.s = { pull: 0, over: 0, aside: 0, yaw: 0 } as Drive;
    [v.x, v.z] = [at.x, at.z];
    const q = this.stance(v, j.e),
      me = body(v, q.x, q.z, q.a);
    this.room = null;
    if (q.den && q.kerb > 0.96) return false;
    const meets = (o: Hull | null) => !!o && Math.abs(o.x - me.x) + Math.abs(o.z - me.z) < 1.2 && overlap(me, o, 0.004);
    // Whoever has arrived is parked, see kerb.ts: only those of the last picture still count.
    for (const [key, o] of this.drives) if (key !== own && o.seen >= this.drawn && meets(o.hull)) return true;
    if (this.fresh.some(meets)) return true;
    // Nor on top of somebody who crosses the street.
    if (q.kerb < 0.9 && this.treads(me)) return true;
    this.fresh.push((this.room = me));
    return false;
  }
  /**
   * Was it on the last picture, on this very trip? Whoever leaves again a moment after arriving starts from their own
   * place, and looks before they go like anybody else.
   */
  private known(key: string, j: Journey): boolean {
    const s = this.drives.get(key);
    if (s && s.seen >= this.drawn && s.start === j.p[0]) return true;
    this.drives.delete(key);
    return false;
  }
  /** Pictures drawn, and vehicles met: who looks around when. */
  private pictures = 0;
  private turns = 0;
  /** When the last picture was drawn. */
  private drawn = 0;
  // --- Beyond the edge ------------------------------------------------------------------------------
  /** Those who have left the map, and go on down the road until nobody can see them any more. */
  private gone = new Map<string, { k: number; id: number; x: number; z: number; a: number; v: number; d: number }>();
  /** Somebody reaches the edge: from here on there is no town, no junction and no clock. */
  private leave(key: string, tr: Journey, k: number): boolean {
    const s = this.drives.get(key),
      at = s?.hull;
    if (!s || !at || tr.L - tr.e > 0.3 || !outward(tr) || !outwards(at.x, at.z, at.a)) return false;
    this.gone.set(key, { k, id: tr.i, x: at.x, z: at.z, a: at.a, v: Math.max(0.6, s.v), d: 0 });
    this.drives.delete(key);
    tr.e = tr.L;
    return true;
  }
  /** Draws the road beyond the map: who has just left, and who is about to arrive. `dt`: seconds of the town. */
  private horizon(dt: number, draw: Draw, seen: (x: number, z: number) => boolean) {
    for (const [key, o] of this.gone) {
      o.v += (AFAR - o.v) * Math.min(1, dt * 0.8);
      o.d += o.v * dt;
      if (o.d > AFAR * APPROACH) {
        this.gone.delete(key);
        continue;
      }
      this.cruise(o.k, o.id, o.x + Math.sin(o.a) * o.d, o.z + Math.cos(o.a) * o.d, o.a, draw, seen);
    }
    for (const tr of S.trips.values()) {
      if (tr.age >= 0 || tr.age < -APPROACH || (tr.m !== 1 && tr.m !== 4 && tr.m !== 5) || !inward(tr)) continue;
      const k = tr.m === 5 ? HGV : tr.m;
      if (!tr.edge) {
        const v: Vehicle = {
          ...{ key: '', id: tr.i, k, p: tr.p, d: 0, back: false, len: LONG[k], x: 0, z: 0, dx: 0, dz: 0, high: false },
          ...{
            s: { ...FRESH, by: [], past: null, hull: null, turn: 0 },
            j: null,
            run: null,
            hot: false,
            dt,
            off: false,
          },
        };
        this.locate(v);
        const { x, z, a } = this.stance(v, 0);
        tr.edge = { x, z, a };
      }
      const { x, z, a } = tr.edge,
        d = tr.age * AFAR;
      if (outwards(x, z, a + Math.PI)) this.cruise(k, tr.i, x + Math.sin(a) * d, z + Math.cos(a) * d, a, draw, seen);
    }
  }
  private cruise(
    k: number,
    id: number,
    x: number,
    z: number,
    a: number,
    draw: Draw,
    seen: (x: number, z: number) => boolean,
  ) {
    if (!seen(x, z)) return;
    const [dx, dz] = [Math.sin(a) * 0.15, Math.cos(a) * 0.15];
    draw(k, id, x, z, a, -Math.atan2(this.yDeck(x + dx, z + dz) - this.yDeck(x - dx, z - dz), 0.3), 0, 0, true);
  }
  // --- Roads ----------------------------------------------------------------------------------------
  private road(
    sec: number,
    dt: number,
    buses: Coach[],
    zoom: number,
    draw: Draw,
    n: Record<string, number>,
    /** Speed of the game: 0 on pause. */
    beat: number,
    seen: (x: number, z: number) => boolean,
  ) {
    this.rush = beat;
    this.low = zoom < HIGH;
    const all: Vehicle[] = [],
      real = new Set(buses.map((b) => b.l.a)),
      add = (
        key: string,
        id: number,
        k: number,
        p: number[],
        d: number,
        back: boolean,
        j: Journey | null = null,
        run: Run | null = null,
      ) => {
        let s = this.drives.get(key);
        // New here, or too far from the timetable (pause, fast forward): straight to the right place.
        if (!s || Math.abs(d - s.e) > 3.5) {
          s = {
            e: d,
            want: d,
            v: 0,
            a: Number.NaN,
            seen: sec,
            wait: 0,
            by: [],
            past: null,
            back: 0,
            brake: 0,
            stood: false,
            pull: 0,
            over: 0,
            aside: 0,
            yaw: 0,
            tight: 0,
            // There from the first instant: the others see it before they move, and it goes nowhere without looking.
            hull: this.room,
            hid: !!this.shut,
            lag: 0,
            turn: this.turns++,
            up: 0,
            kerb: 0,
            start: j?.p[0],
          };
          this.drives.set(key, s);
        }
        this.room = null;
        all.push({
          key,
          id,
          k,
          p,
          d,
          back,
          len: LONG[k],
          s,
          x: 0,
          z: 0,
          dx: 0,
          dz: 0,
          high: false,
          j,
          run,
          hot: !!run && rushing(run),
          dt,
          off: false,
        });
      },
      close = zoom < CLOSE,
      // Out of the picture, a driver looks around five times a second; seen from very high, at every fourth picture or so.
      every = Math.max(1, Math.min(close ? 12 : 4, Math.round((close ? 0.2 : 0.07) / Math.max(dt, 0.001))));
    this.pictures++;
    this.opening.clear();
    this.fresh = [];
    this.doors.length = 0;
    for (const tr of S.trips.values()) {
      // At both ends it stands at the kerb, see `Kerb.where`.
      if (tr.rest || inside(tr)) continue;
      if (!tr.m || tr.p.length < 2) continue;
      const followed = S.agent?.id === tr.i || S.follow === tr.i;
      // Passengers are inside a scheduled bus. Without any line, one bus is drawn for nine of them.
      if (tr.m === 2 && !followed && (real.size || tr.i % 9)) continue;
      if (zoom > 75 && tr.m === 3) continue;
      if (!followed && !crosses(tr, this.gaze.x, this.gaze.z, this.gaze.r)) continue;
      if (this.leave(`t${tr.i}`, tr, tr.m === 5 ? HGV : tr.m)) continue;
      // Kept waiting in its place: it tries again ten times a second, not at every picture.
      if (tr.stuck && (this.pictures + tr.i) % Math.max(1, Math.round(0.1 / Math.max(dt, 0.001)))) {
        tr.driven = true;
        continue;
      }
      // Where it stands decides which way it goes: before anybody reads its route.
      stands.ends(tr);
      // One car after the other through a garage door: the next one stays inside until the way is free.
      if (
        !this.known(`t${tr.i}`, tr) &&
        ((!tr.e && !stands.ends(tr).from && this.crowded(tr.f, tr.m === 5)) || this.filled(tr, tr.m === 5 ? HGV : tr.m))
      ) {
        tr.driven = tr.stuck = true;
        continue;
      }
      tr.stuck = false;
      add(`t${tr.i}`, tr.i, tr.m === 5 ? HGV : tr.m, tr.p, tr.e, false, tr);
      tr.driven = true;
    }
    for (const r of S.runs.values()) {
      const key = `r${r.crew}${r.home ? 'b' : ''}`,
        kind = HELP[r.kind] ?? 6;
      if (
        !this.known(key, r) &&
        ((!r.e && !this.drives.has(`r${r.crew}`) && (urgent(r) ? this.jammed(r.f) : this.crowded(r.f, false))) ||
          // On its way back it is already in the street, for everyone to see: it does not wait for room to appear.
          (!r.home && this.filled(r, kind, `r${r.crew}`)))
      ) {
        r.driven = true;
        continue;
      }
      // Out of the station into a queue: between the two files that make way, not behind the last car of its own.
      const starts = !r.e && urgent(r) && !this.drives.has(key),
        flank = starts && this.queued(r) ? (levelAt(S, r.p[0]) === 2 ? -MIDDLE : -ASTRIDE) : 0;
      // The way out was drawn as if the street were empty.
      if (flank) r.moves = undefined;
      add(key, r.i, kind, r.p, r.e, false, r, r);
      const s = flank && this.drives.get(key);
      if (s) s.pull = flank;
      r.driven = true;
    }
    for (const b of buses)
      if (b.yard) add(`${b.l.id}/${b.n}/y${b.back ? 1 : 0}`, 0, 2, b.yard.p, b.back ? b.yard.len - b.d : b.d, b.back);
      else if (!b.gone)
        add(
          `${b.l.id}/${b.n}/${b.back ? 1 : 0}`,
          0,
          b.l.k === 'tram' ? TRAM : 2,
          b.l.p,
          b.back ? b.l.len - b.d : b.d,
          b.back,
        );
    // Sorted lane by lane, leader first.
    const lanes = new Map<number, Vehicle[]>();
    for (const v of all) {
      this.locate(v);
      const way = wayOf(v),
        key = (way + (v.high ? 4 : 0)) * MAP + Math.round(way < 2 ? v.z - 0.5 : v.x - 0.5),
        l = lanes.get(key);
      if (l) l.push(v);
      else lanes.set(key, [v]);
    }
    for (const l of lanes.values()) {
      const s = wayOf(l[0]) % 2 ? -1 : 1,
        q = wayOf(l[0]) < 2;
      l.sort((a, b) => ((q ? b.x : b.z) - (q ? a.x : a.z)) * s);
    }
    this.mark(all, lanes);
    this.count(all, sec);
    this.hear(all);
    this.outlets(sec);
    const near = new Map<number, Vehicle[]>();
    for (const v of all) {
      const at = v.s.hull ?? v,
        i = idx(Math.floor(at.x), Math.floor(at.z)),
        l = near.get(i);
      if (l) l.push(v);
      else near.set(i, [v]);
    }
    const next = new Map<number, number>(),
      round = new Map<number, number[]>();
    // Who is about to reach which junction: priorities are given knowing everybody.
    this.comers.clear();
    for (const v of all) {
      if (v.high || v.j?.rest) continue;
      const way = wayOf(v),
        q = approach(v, way);
      if (!q || q.left > 0.75) continue;
      const l = this.comers.get(q.i),
        o = { way, left: q.left, wait: v.s.wait, v: v.s.v, hot: v.hot };
      if (l) l.push(o);
      else this.comers.set(q.i, [o]);
    }
    // Whoever is in a junction, or on a roundabout, is seen by those who come.
    const present = (v: Vehicle, way: number) => {
      const here = idx(Math.floor(v.x), Math.floor(v.z));
      if (v.high) return;
      if (rings[here] > 0) {
        const q = circle(v);
        if (!q) return;
        const l = round.get(here);
        if (l) l.push(q.at);
        else round.set(here, [q.at]);
      } else if (links(here) > 2) next.set(here, way >> 1);
    };
    for (const [key, l] of lanes) {
      const way = Math.floor(key / MAP) % 4,
        sgn = way % 2 ? -1 : 1,
        along = (v: Vehicle) => (way < 2 ? v.x : v.z) * sgn;
      const sirens = l.filter((v) => v.hot);
      for (let i = 0; i < l.length; i++) {
        const v = l[i],
          s = v.s;
        s.lag += v.dt;
        const plain = !v.run && v.k !== TRAM && S.follow !== v.id && S.agent?.id !== v.id,
          calm = every > 1 && plain && !(close && seen(v.x, v.z)),
          // From the ground, the further down the street, the less often a driver looks around: in between, the car
          // rolls straight on.
          far = plain && this.gaze.foot ? Math.hypot(v.x - this.gaze.x, v.z - this.gaze.z) : 0,
          turn = calm
            ? every
            : far > 24
              ? Math.min(5, every)
              : far > 12
                ? Math.min(3, every)
                : far > 6
                  ? Math.min(2, every)
                  : 1;
        if (turn > 1 && s.hull && (this.pictures + s.turn) % turn) {
          v.off = true;
          s.seen = sec;
          present(v, way);
          continue;
        }
        // Everything that passed since it last looked around.
        const dt = Math.min(LAG, s.lag);
        v.dt = dt;
        s.lag = 0;
        const [pull, over, e] = [s.pull, s.over, s.e],
          cruise = v.j ? (v.j.rest ? 0 : v.j.v * beat * (v.j.next ? 1.35 : 1)) : 0,
          pace = v.j ? cruise : Math.max(0, (v.d - s.want) / dt),
          top = Math.max(0.5, pace * 1.6);
        // On a motorway one drives faster; at the end of a trip, one looks for a place along the kerb.
        let go = v.j
          ? Math.min(
              cruise * (levelAt(S, (v.high ? CELLS : 0) + idx(Math.floor(v.x), Math.floor(v.z))) === HIGHWAY ? 1.8 : 1),
              // Nobody crawls through a gate and blocks it for the next one.
              outward(v.j) || s.den ? 9 : (v.j.L - s.e) * 2.2 + 0.05,
            )
          : Math.min(top, Math.max(0, pace + (v.d - s.e) * 1.4));
        // Turning round: each move waits until nobody is in the way.
        if (v.run?.swing !== undefined && v.j) {
          go = 0;
          const was = v.run.swing;
          v.run.swing = Math.min(1, was + (dt * beat) / SWING);
          const q = this.stance(v, s.e),
            me = body(v, q.x, q.z, q.a);
          if (this.around(v, me, near, 0.3).some(([, h]) => overlap(me, h, 0.004)) || this.treads(me)) {
            // Held in the middle of the street for that long, it is the others who are stuck because of it.
            if (s.wait < KNOT * 3) v.run.swing = was;
          } else s.wait = 0;
        }
        // One slows down for a bend, whoever one is.
        if (v.k !== TRAM && !v.high && go > 0.3) go *= 1 - 0.55 * this.sharp(v);
        // A garage opens before one drives out of it, or into it.
        if (
          v.j &&
          !v.j.rest &&
          s.shed &&
          s.kerb > 0.02 &&
          !this.lifted(s.shed, sec) &&
          (s.kerb > 0.9 || s.kerb > 0.3 === s.e > v.j.L / 2)
        )
          go = 0;
        // At a walking pace into a bay, out of it and along the kerb.
        if (s.kerb > 0.02 && !v.hot) go = Math.min(go, (0.45 + 0.75 * (1 - s.kerb)) * Math.max(1, beat));
        // A siren behind: everybody slows down and pulls over to the right; the siren goes by on the left.
        const facing = lanes.get((way ^ 1) * MAP + (key % MAP)) ?? [],
          behind = sirens.some((o) => along(v) - along(o) > -0.1 && along(v) - along(o) < 2.6),
          ahead = facing.some((o) => o.hot && !o.s.kerb && along(o) - along(v) > -0.3 && along(o) - along(v) < 2.6),
          // An avenue has room for three abreast. In a street, whoever comes the other way had better be gone.
          broad = levelAt(S, idx(Math.floor(v.x), Math.floor(v.z))) === 2,
          chased = !v.hot && !v.j?.rest && (behind || (ahead && broad)),
          straight = Math.max(Math.abs(v.dx), Math.abs(v.dz)) > 0.99,
          // On the wrong side of the line only where nobody comes, never in a bend.
          free =
            s.pull < -0.7 ||
            (straight && !facing.some((o) => o.k !== 3 && along(o) > along(v) - 0.4 && along(o) - along(v) < 2.4)),
          passing =
            v.hot &&
            !s.kerb &&
            straight &&
            // Close to where it is needed, it comes back to the kerb: it will stand there for a while.
            (!v.j || v.j.L - s.e > 1.3) &&
            l.some((o, n) => n < i && along(o) - along(v) < 1.6 && o.s.pull > 0.2);
        s.pressed = !v.hot && !v.j?.rest && (behind || ahead);
        // Two queues against the kerbs of an avenue: the siren goes through between them, astride the line.
        const leaving = !!v.run && v.hot && s.kerb > 0 && s.e < v.run.L / 2;
        // Out of its station a crew follows the way it has chosen, to the end.
        s.pull +=
          ((leaving ? s.pull : chased ? 1 : passing ? (free ? -1 : broad ? -MIDDLE : -ASTRIDE) : 0) - s.pull) *
          Math.min(1, dt * 3);
        if (chased) go = Math.min(go, 0.3);
        // A bicycle alongside: a little towards the middle, and back once it is behind.
        if (
          v.k !== 3 &&
          !v.high &&
          !chased &&
          free &&
          l.some((o) => o.k === 3 && along(o) - along(v) < v.len / 2 + 0.5 && along(v) - along(o) < v.len / 2 + 0.14)
        )
          s.pull += (-0.72 - s.pull) * Math.min(1, dt * 5);
        s.by.length = 0;
        // Keep a distance that grows with speed. Bicycles have their own strip along the queue, except behind a tram.
        if (i && !(v.hot && l[i - 1].s.pull > 0.5)) {
          const lead = l.findLast(
            (o, n) =>
              n < i &&
              // Whoever stands in its place, or is about to, leaves the lane free: the eyes see what sticks out.
              o.s.kerb < 0.45 &&
              s.kerb < 0.45 &&
              !s.past?.has(o.key) &&
              !o.s.past?.has(v.key) &&
              // One drives round those who stay there.
              !this.stalled.has(o.key) &&
              (o.k !== 3 || (v.k !== 3 && s.pull > -0.55)),
          );
          if (lead) {
            const gap = along(lead) - along(v) - (lead.len + v.len) / 2 - 0.05;
            if (!settled(lead) && !settled(v) && gap < 2 && gap > -0.6) {
              const most = Math.max(0, gap * 3 + lead.s.v * 0.6);
              if (most < 0.05) s.by.push(lead);
              go = Math.min(go, most);
            }
          }
        }
        s.back = Math.max(0, s.back - dt * Math.max(1, beat));
        if (!v.high && v.k !== TRAM) go = Math.min(go, this.eyes(v, near));
        go = Math.min(go, this.detour(v, lanes.get((way ^ 1) * MAP + (key % MAP)) ?? [], dt));
        // Its turn to get out of a knot: straight through, at the pace of a car that is waved on.
        const [aside, yaw] = [s.aside, s.yaw];
        if (s.thru && s.ghost) go = Math.max(go, 0.9 * Math.max(1, beat));
        else if (s.thru) go = this.weave(v, near, dt, Math.max(1, beat));
        else if (s.aside || s.yaw || s.past) this.straighten(v, near, dt);
        const held = !s.thru && !!s.past && this.passed(v, near);
        if (held) go = 0;
        // Stopped where it is needed, among those who made way for it: it does not slide sideways into them.
        if (held || settled(v)) [s.pull, s.over] = [pull, over];
        // Somebody drives by hand: no timetable is worth a crash.
        for (const o of this.hurdle) {
          const f = (o.x - v.x) * v.dx + (o.z - v.z) * v.dz,
            side = Math.abs((o.x - v.x) * v.dz - (o.z - v.z) * v.dx + ACROSS.car),
            // Seen from the lane, a machine across the road is as long as it is wide.
            along = Math.abs(Math.sin(o.a) * v.dx + Math.cos(o.a) * v.dz),
            across = Math.sqrt(Math.max(0, 1 - along * along)),
            deep = o.l * along + o.w * across,
            wide = o.w * along + o.l * across;
          // Already one in the other, because somebody has just taken the wheel right there: it drives on, out of it.
          if (f < (v.len / 2 + deep) * 0.75) continue;
          if (f < 1.1 + deep && side < 0.05 + wide) go = Math.min(go, Math.max(0, f - v.len / 2 - deep - 0.04) * 3);
        }
        // Somebody walks in the street, on a crossing or not: nobody drives through them.
        // At the kerb one waits longer: whoever stands there steps aside, and there is no queue to hold up.
        // A crew noses forward: those who stand there step back.
        // A cyclist gets off and wheels the bicycle through; a car waits a little, then noses forward as crews do.
        if (!v.high && this.peopled(v)) {
          const patient = !slim(v) && !v.hot && s.wait < 5;
          go = patient || (v.hot && s.kerb >= 0.95) ? 0 : Math.min(go, v.hot ? 0.12 : 0.3);
        } else if (s.wait < 9 && !v.high) go = Math.min(go, this.beware(v));
        // Whoever has waited long enough goes: no junction stays locked for good.
        if (this.shut && !v.high) go = Math.min(go, Math.max(0, this.fence(v) * 4));
        const stop = v.high || s.thru || s.wait > 7 ? 9 : this.halt(v, way);
        if (stop < 9) go = Math.min(go, beat > 1 ? Math.max(0, stop * 4) : slowing(stop, pace));
        // Green or not, nobody enters a junction they could not leave: a queue never closes the street that crosses it.
        else if (!v.high && !v.hot && !s.thru && s.wait < KNOT * 0.7) {
          const q = this.boxed(v, way, near);
          if (q < 9) go = Math.min(go, beat > 1 ? Math.max(0, q * 4) : slowing(q, pace));
        }
        // Having stopped once at the line is enough, until the junction is behind.
        if (s.wait > 0.6) s.stood = true;
        else if (s.v > 0.5) s.stood = false;
        s.wait =
          Math.abs(s.v) < 0.05 && !v.j?.rest ? s.wait + dt * Math.max(1, beat) : s.wait > 7 && s.v < 0.8 ? s.wait : 0;
        const here = idx(Math.floor(v.x), Math.floor(v.z)),
          ring = !v.high && rings[here] > 0;
        if (ring) go = Math.min(go, 0.85 * Math.max(1, beat));
        if (!v.high && bumpy(here)) go = Math.min(go, 0.9 * Math.max(1, beat));
        // Even with the siren on, nobody goes blindly through a junction.
        if (v.hot && links(here) > 2) go = Math.min(go, 1.5 * Math.max(1, beat));
        if (s.past && !s.thru && !held) go = Math.min(go, this.part(v, near));
        const push = Math.max(pace, 0.8);
        // Foot on the brake: the lights stay on for a moment, and as long as one is stopped.
        s.brake = go < s.v - 0.12 || (s.v < 0.05 && !v.j?.rest) ? 0.3 : s.brake - dt;
        // A second and a half to get up to speed, longer with a load; braking stays firm, or nobody would stop at the line.
        const load = v.k === HGV ? 0.65 : v.k === 2 ? 0.8 : 1;
        s.v += Math.max(-push * 4.5 * dt, Math.min(push * 0.7 * load * verve(s.v, push) * dt, go - s.v));
        // Near a parking place the way is longer than the street beside it. The wheels turn no faster for that.
        const longer = v.j && !v.j.rest ? this.stance(v, s.e).longer : 1;
        s.e = Math.max(0, s.e + (s.v * dt) / Math.max(0.4, longer));
        s.want = v.d;
        if (v.j) s.e = Math.min(v.j.L, s.e);
        if (!this.step(v, near)) [s.pull, s.over, s.aside, s.yaw, s.e, s.v] = [pull, over, aside, yaw, e, 0];
        this.untie(v, near);
        if (v.j) v.j.e = s.e;
        this.rethink(v, sec);
        s.seen = sec;
        present(v, way);
      }
    }
    this.busy = next;
    this.folk.clear();
    this.round = round;
    for (const v of all) {
      this.locate(v);
      const s = v.s;
      if (v.off) {
        const q = s.hull;
        if (q && !s.hid && seen(q.x, q.z)) {
          const a = s.head ?? s.a,
            on = this.gaze.foot && s.v > 0.06 && !s.kerb ? s.v * Math.min(0.15, s.lag) : 0;
          draw(v.k, v.id, q.x + Math.sin(a) * on, q.z + Math.cos(a) * on, a, 0, 0, s.up, s.v > 0.06);
          // Its lamps stay lit in between, or they would flash in time with the pictures.
          for (const b of this.worn.get(v.key) ?? [])
            this.bulb(b.x + Math.sin(a) * on, b.y, b.z + Math.cos(a) * on, b.a, b.color, b.k, b.tall);
        }
        continue;
      }
      const dt = v.dt,
        L = length(v.p),
        at = bend(v.p, v.back ? L - s.e : s.e, false, v.k !== TRAM),
        w = v.back ? -1 : 1,
        turning = v.k === TRAM || v.high ? null : circle(v),
        a = turning ? turning.a : Math.atan2(at.dx * w, at.dz * w);
      if (Number.isNaN(s.a)) s.a = a;
      const da = turn(a - s.a);
      // The road itself bends: the vehicle points where the lane does.
      s.a += da * Math.min(1, dt * (8 + s.v * 9));
      if (v.k === TRAM) {
        this.tram(v, n);
        continue;
      }
      // It was parked there before the stalls came: whoever keeps the feast has moved it out of the way.
      if (this.shut && !v.high && this.shut(v.x, v.z)) {
        s.hull = null;
        s.hid = true;
        continue;
      }
      const { x, z, a: aim, kerb, up, den, shed } = this.stance(v, s.e, turning);
      // Seen again once all of it is clear of the barrier; a place right beside the barrier is left the same way, since
      // whoever turns out of it would sweep the fence with a corner.
      if (s.hid || (this.shut && !v.high && Math.min(s.e, (v.j?.L ?? 99) - s.e) < 1)) {
        s.hid = !!this.shut && corners(body(v, x, z, aim, s.hid ? 0.05 : -0.03)).some(([a, b]) => this.shut?.(a, b));
        if (s.hid) {
          s.hull = null;
          continue;
        }
      }
      const // Somebody who turns a bicycle round by hand takes a moment to do it.
        off = turn(aim - (s.head ?? aim)),
        most = 6 * dt * Math.max(1, beat),
        head = aim - Math.sign(off) * Math.max(0, Math.abs(off) - most),
        sx = Math.sin(head) * 0.15,
        sz = Math.cos(head) * 0.15,
        pitch = -Math.atan2(this.yDeck(x + sx, z + sz) - this.yDeck(x - sx, z - sz), 0.3);
      const room = body(v, x, z, head);
      // Whoever comes back into sight, past a barrier or out of a yard, does so where there is room: until then it is
      // still behind it.
      if (!s.hull && !v.high && !(den && kerb > 0.9) && s.wait < 14)
        if (this.around(v, room, near).some(([, it]) => overlap(room, it, 0.004))) continue;
      s.hull = room;
      s.kerb = kerb;
      s.up = up;
      s.den = den && s.e > (v.j?.L ?? 0) / 2;
      s.head = head;
      s.shed = shed;
      if (den && kerb > 0.1) this.doors.push([x, z]);
      if (den && kerb > 0.96) {
        s.hull = null;
        continue;
      }
      if (v.j && !v.run && (!kerb || s.e > v.j.L / 2)) stands.gone(keyOf(v.j.i, v.j.m));
      // Seen from near, the body leans on its springs.
      const felt = close && !slim(v) && seen(x, z);
      s.sway = felt ? sway(s.sway, s.v, head, dt, beat) : undefined;
      const dive = pitch + (s.sway?.pitch ?? 0),
        roll = s.sway?.roll ?? 0;
      if (v.run) {
        // No lamp without the vehicle that carries it.
        const there = this.put(
          v.run.kind,
          n,
          x,
          this.yDeck(x, z) + up,
          z,
          head,
          dive,
          roll,
          CARS * Math.max(1, Math.min(1.45, zoom / 22)),
        );
        if (!there) continue;
        if (zoom < 60 && !v.run.home && seen(x, z)) this.beacon(v, x, z, up, head, sec);
        if (zoom < 24 && seen(x, z)) this.lamps(v, x, z, head, up, sec, kerb, L);
        continue;
      }
      draw(v.k, v.id, x, z, head, dive, slim(v) ? Math.max(-0.5, Math.min(0.5, -da * 0.8)) : roll, up, v.s.v > 0.06);
      this.worn.delete(v.key);
      if (zoom < 24 && v.k !== 3 && seen(x, z)) {
        this.noted = [];
        this.lamps(v, x, z, head, up, sec, kerb, L);
        if (this.noted.length) this.worn.set(v.key, this.noted);
        this.noted = null;
      }
    }
    this.drawn = sec;
    if (this.drives.size > 4000 || Math.random() < 0.01)
      for (const [k, s] of this.drives)
        if (sec - s.seen > 4) {
          this.drives.delete(k);
          this.worn.delete(k);
        }
  }
  /**
   * The streets when time runs fast: everybody where the timetable puts them, in their lane and behind whoever drives in
   * front. No crossroads is played out, since each lasts less than a picture; nobody is ever late.
   */
  private express(
    sec: number,
    dt: number,
    buses: Coach[],
    zoom: number,
    draw: Draw,
    n: Record<string, number>,
    seen: (x: number, z: number) => boolean,
  ) {
    const all: Vehicle[] = [],
      real = new Set(buses.map((b) => b.l.a)),
      add = (
        key: string,
        id: number,
        k: number,
        p: number[],
        d: number,
        back: boolean,
        j: Journey | null,
        run: Run | null,
      ) => {
        let s = this.drives.get(key);
        if (!s || s.start !== j?.p[0]) {
          s = { ...FRESH, by: [], past: null, hull: null, start: j?.p[0], turn: this.turns++ };
          this.drives.set(key, s);
        }
        const was = s.seen ? s.e : d;
        Object.assign(s, {
          e: d,
          want: d,
          v: Math.max(0, d - was) / dt,
          seen: sec,
          wait: 0,
          over: 0,
          aside: 0,
          yaw: 0,
        });
        s.thru = s.ghost = s.hid = undefined;
        s.pull += (0 - s.pull) * Math.min(1, dt * 6);
        const v: Vehicle = {
          ...{ key, id, k, p, d, back, len: LONG[k], s, x: 0, z: 0, dx: 0, dz: 0, high: false },
          ...{ j, run, hot: !!run && rushing(run), dt, off: false },
        };
        this.locate(v);
        all.push(v);
      };
    this.opening.clear();
    this.fresh = [];
    this.doors.length = 0;
    this.busy.clear();
    for (const tr of S.trips.values()) {
      if (tr.rest || inside(tr) || !tr.m || tr.p.length < 2) continue;
      const followed = S.agent?.id === tr.i || S.follow === tr.i;
      if (tr.m === 2 && !followed && (real.size || tr.i % 9)) continue;
      if (zoom > 75 && tr.m === 3) continue;
      if (!followed && !crosses(tr, this.gaze.x, this.gaze.z, this.gaze.r)) continue;
      tr.stuck = false;
      if (this.leave(`t${tr.i}`, tr, tr.m === 5 ? HGV : tr.m)) continue;
      add(`t${tr.i}`, tr.i, tr.m === 5 ? HGV : tr.m, tr.p, tr.e, false, tr, null);
    }
    for (const r of S.runs.values())
      add(`r${r.crew}${r.home ? 'b' : ''}`, r.i, HELP[r.kind] ?? 6, r.p, r.e, false, r, r);
    for (const b of buses)
      if (b.yard)
        add(`${b.l.id}/${b.n}/y${+b.back}`, 0, 2, b.yard.p, b.back ? b.yard.len - b.d : b.d, b.back, null, null);
      else if (!b.gone)
        add(
          `${b.l.id}/${b.n}/${+b.back}`,
          0,
          b.l.k === 'tram' ? TRAM : 2,
          b.l.p,
          b.back ? b.l.len - b.d : b.d,
          b.back,
          null,
          null,
        );
    const lanes = new Map<number, Vehicle[]>();
    for (const v of all) {
      if (v.k === TRAM) {
        this.tram(v, n);
        continue;
      }
      const way = wayOf(v),
        key = (way + (v.high ? 4 : 0)) * MAP + Math.round(way < 2 ? v.z - 0.5 : v.x - 0.5),
        l = lanes.get(key);
      if (l) l.push(v);
      else lanes.set(key, [v]);
    }
    for (const l of lanes.values()) {
      const way = wayOf(l[0]),
        sgn = way % 2 ? -1 : 1,
        along = (v: Vehicle) => (way < 2 ? v.x : v.z) * sgn;
      l.sort((a, b) => along(b) - along(a));
      // Nobody is drawn inside the one in front: whoever is too close stays a little behind.
      let tail = 1e9;
      for (const v of l) {
        const s = v.s,
          want = v.k === 3 ? 0 : Math.max(0, Math.min(1.5, along(v) + v.len / 2 + 0.06 - tail));
        s.lag += (want - s.lag) * Math.min(1, dt * 12);
        if (v.k !== 3) tail = along(v) - Math.max(want, s.lag) - v.len / 2;
        if (!seen(v.x, v.z)) continue;
        const { x, z, a, kerb, up, den } = this.stance(v, Math.max(0, s.e - s.lag));
        s.hull = body(v, x, z, a);
        s.kerb = kerb;
        s.up = up;
        s.a = s.head = a;
        if (den && kerb > 0.1) this.doors.push([x, z]);
        if (v.j && !v.run && (!kerb || s.e > v.j.L / 2)) stands.gone(keyOf(v.j.i, v.j.m));
        if ((den && kerb > 0.96) || (this.shut && !v.high && this.shut(x, z))) continue;
        const sx = Math.sin(a) * 0.15,
          sz = Math.cos(a) * 0.15,
          pitch = -Math.atan2(this.yDeck(x + sx, z + sz) - this.yDeck(x - sx, z - sz), 0.3);
        if (v.run) {
          const big = CARS * Math.max(1, Math.min(1.45, zoom / 22));
          if (this.put(v.run.kind, n, x, this.yDeck(x, z) + up, z, a, pitch, 0, big) && zoom < 60 && !v.run.home)
            this.beacon(v, x, z, up, a, sec);
        } else draw(v.k, v.id, x, z, a, pitch, 0, up, true);
      }
    }
    this.round.clear();
    this.comers.clear();
    this.folk.clear();
    this.worn.clear();
    this.drawn = sec;
    if (this.drives.size > 4000) for (const [k, s] of this.drives) if (sec - s.seen > 4) this.drives.delete(k);
  }
  /** Two lights that answer each other on the roof: blue for those who hurry, amber for a plough. */
  private beacon(v: Vehicle, x: number, z: number, up: number, a: number, sec: number) {
    const [f, w, h] =
        v.k === 6
          ? [0.17, 0.045, 0.165]
          : v.k === 7
            ? [0.035, 0.035, 0.155]
            : v.k === 8
              ? [-0.02, 0.03, 0.115]
              : [0.11, 0.02, 0.19],
      y = this.yDeck(x, z) + up + h,
      on = Math.floor(sec * 5 + v.id) % 2;
    for (const s of [-1, 1])
      this.bulb(
        x + Math.sin(a) * f - Math.cos(a) * w * s,
        y,
        z + Math.cos(a) * f + Math.sin(a) * w * s,
        a,
        v.k === 9 || v.k === 11 ? (on ? '#ffb020' : '#5a3a08') : on === (s > 0 ? 1 : 0) ? '#5ab4ff' : '#12305a',
        on === (s > 0 ? 1 : 0) ? 2.1 : 1.3,
      );
  }
  /** Brakes and indicators, at the four corners. */
  private lamps(v: Vehicle, x: number, z: number, head: number, up: number, sec: number, kerb: number, L: number) {
    const s = v.s,
      way = wayOf(v),
      near = approach(v, way),
      // Signals before the junction, during the turn, and when leaving or reaching the kerb.
      there = (d: number) => {
        const p = pointAt(v.p, Math.max(0, Math.min(L, v.back ? L - d : d))),
          k = v.back ? -1 : 1;
        return Math.atan2(p.dx * k, p.dy * k);
      },
      at = near && near.left < 0.7 ? s.e + 1.3 : s.e + 0.55,
      // Those who drive badly do not bother to signal.
      side = v.j?.b ? 0 : kerb > 0.02 && !v.j?.rest ? (s.e < 1 ? -1 : 1) : signal(there(s.e - 0.1), there(at)),
      ground = this.yDeck(x, z) + up,
      // Where the lamps of the model are: ahead, behind, sideways, and their height in front and behind.
      [fore, aft, wide, y, tail] =
        v.k === 4
          ? [0.038, 0.057, 0.0129, 0.0614, 0.0614]
          : v.k === 2
            ? [0.236, 0.239, 0.058, 0.0455, 0.066]
            : [v.len / 2 - 0.0085, v.len / 2 - 0.0085, 0.046, 0.04, 0.046],
      size = v.k === 4 ? 0.34 : 0.62,
      put = (f: number, r: number, h: number, c: string) =>
        this.bulb(
          x + Math.sin(head) * f - Math.cos(head) * r,
          ground + h,
          z + Math.cos(head) * f + Math.sin(head) * r,
          head,
          c,
          size,
          size * 0.75,
        );
    if (s.brake > 0)
      for (const r of v.k === 4 ? [0] : [-wide, wide]) put(-aft - (v.k === 4 ? 0.007 : 0), r, tail, '#ff2a1c');
    if (side && (sec * 1.5 + h1(v.id + 1)) % 1 < 0.55) {
      put(fore, side * wide, y, '#ffa21a');
      put(-aft, side * wide, tail, '#ffa21a');
    }
  }
  /** Walkers look before they cross: lights on avenues, traffic elsewhere. Once on the crossing, cars wait for them. */
  private walked = 0;
  private rota = 0;
  private pedestrians(dt: number) {
    this.afoot.clear();
    for (const j of S.trips.values()) {
      if (j.m || inside(j)) continue;
      const was = j.held;
      j.held = false;
      if (j.rest || j.p.length < 2) continue;
      const q = planOf(j),
        { d, s } = whereabouts(q, j.e),
        side = s < 0 ? -1 : 1,
        p = pointAt(j.p, d),
        way = wayOf({ dx: p.dx, dz: p.dy }),
        x = p.x + 0.5,
        z = p.y + 0.5,
        c = idx(Math.min(MAP - 1, Math.floor(x)), Math.min(MAP - 1, Math.floor(z))),
        dx = Math.sign(Math.round(p.dx)),
        dz = Math.sign(Math.round(p.dy)),
        i = links(c) > 2 ? c : inMap(cx(c) + dx, cy(c) + dz) ? c + dx + dz * MAP : -1;
      if (i < 0 || links(i) < 3 || S.road[i] === HIGHWAY) continue;
      const u = (x - cx(i) - 0.5) * dx + (z - cy(i) - 0.5) * dz,
        /** Nobody steps in front of a car, nor on a red light; after a while they do, like everyone. */
        waits = (walk: number, from: number) => {
          const go = lights(i)
            ? leftToWalk(i, walk, this.phase) > 1.8
            : !(this.comers.get(i) ?? []).some((o) => o.way === from && o.left < 0.6 && o.v > 0.25);
          // A siren is worth waiting for, however long one has stood there.
          if (this.wail.has(i) ? j.stood < 40 : !go && j.stood < 12) {
            j.held = true;
            j.stood += dt;
            return true;
          }
          if (!was) j.stood = 0;
          return false;
        },
        stop = (from: number) => {
          // Caught in the middle of the street by a siren: one runs.
          if (this.wail.has(i)) j.e = Math.min(j.L, j.e + j.v * dt);
          const l = this.afoot.get(i);
          if (l) l.add(from);
          else this.afoot.set(i, new Set([from]));
        };
      // Across the street they follow, from one pavement to the other.
      if (s !== q.from && s !== q.to) {
        stop(way);
        continue;
      }
      if (u > -0.6 && kerbside(q, j.e) && waits((way >> 1) ^ 1, way)) continue;
      if (u < -0.56 || u > 0.34) continue;
      // The street that opens on the side of their pavement is the one they have to cross.
      const rx = cx(i) - dz * side,
        rz = cy(i) + dx * side;
      if (!inMap(rx, rz) || !S.road[idx(rx, rz)]) continue;
      const out = pointAt(j.p, Math.min(j.L, d - u + 0.6));
      if ((out.dx * -dz + out.dy * dx) * side > 0.5) continue;
      const from = side > 0 ? FROM_RIGHT[way] : FROM_RIGHT[way] ^ 1;
      if (u < -0.4) {
        if (waits(way >> 1, from)) continue;
        if (u < -0.44) continue;
      }
      stop(from);
    }
  }
  /** Three articulated parts, each on its own piece of track. */
  private tram(v: Vehicle, n: Record<string, number>) {
    const L = length(v.p);
    const at = (d: number) => bend(v.p, Math.max(0, Math.min(L, v.back ? L - d : d)));
    for (const c of [-1, 0, 1]) {
      const d = v.s.e + c * PART,
        p = at(d - 0.18),
        q = at(d + 0.18),
        // At the very end of the line both points meet: keep the heading of the street.
        a = Math.hypot(q.x - p.x, q.z - p.z) > 0.05 ? Math.atan2(q.x - p.x, q.z - p.z) : Math.atan2(v.dx, v.dz),
        x = (p.x + q.x) / 2 - Math.cos(a) * TRACK,
        z = (p.z + q.z) / 2 + Math.sin(a) * TRACK,
        rise =
          this.yDeck(x + Math.sin(a) * 0.2, z + Math.cos(a) * 0.2) -
          this.yDeck(x - Math.sin(a) * 0.2, z - Math.cos(a) * 0.2);
      this.put(
        c ? 'tramEnd' : 'tram',
        n,
        x,
        this.yDeck(x, z) + 0.02,
        z,
        a + (c < 0 ? Math.PI : 0),
        (c < 0 ? 1 : -1) * Math.atan2(rise, 0.4),
      );
    }
  }
  private locate(v: Vehicle) {
    const L = v.back ? length(v.p) : 0;
    const p = pointAt(v.p, v.back ? L - v.s.e : v.s.e),
      w = v.back ? -1 : 1;
    v.x = Math.min(MAP - 0.01, p.x + 0.5);
    v.z = Math.min(MAP - 0.01, p.y + 0.5);
    v.dx = p.dx * w;
    v.dz = p.dy * w;
    v.high = p.high;
  }
  private turnsLeft(v: Vehicle) {
    const L = v.j?.L ?? length(v.p),
      at = (d: number) => {
        const p = pointAt(v.p, Math.max(0, Math.min(L, v.back ? L - d : d))),
          k = v.back ? -1 : 1;
        return Math.atan2(p.dx * k, p.dy * k);
      };
    return signal(at(v.s.e), at(v.s.e + 1.3)) < 0;
  }
  /** Is somebody driving out through the gate at this place, that faces `a`? */
  passing(x: number, z: number, a: number): boolean {
    for (const s of this.drives.values()) {
      const q = s.hull;
      if (!q || Math.abs(q.x - x) > 0.7 || Math.abs(q.z - z) > 0.7) continue;
      const on = (q.x - x) * Math.sin(a) + (q.z - z) * Math.cos(a);
      if (Math.cos(q.a - a) > 0.3 && on > -0.6 && on < 0.4) return true;
    }
    return false;
  }
  /** Tells the places closed to wheels: a feast in the street, a square that listens to the mayor. Null: none today. */
  shut: ((x: number, z: number) => boolean) | null = null;
  /** Distance left before the barrier of a closed street, or 9. Not even a siren drives through the stalls. */
  private fence(v: Vehicle): number {
    if (this.shut?.(v.x, v.z)) return 9;
    const L = v.j?.L ?? length(v.p),
      nose = v.len / 2 + BARRIER;
    for (let d = 0.1; d < nose + 0.7 && v.s.e + d <= L; d += 0.1) {
      const p = bend(v.p, v.back ? L - v.s.e - d : v.s.e + d, false, true);
      if (this.shut?.(p.x, p.z)) return Math.max(0, d - nose);
    }
    return 9;
  }
  /** Distance to the line in front of a junction whose far side is taken by a queue, or 9. */
  private boxed(v: Vehicle, way: number, near: Map<number, Vehicle[]>): number {
    const q = approach(v, way);
    if (
      !q ||
      q.left > (this.rush > 1 ? 0.6 : 1) ||
      q.left < -0.05 ||
      v.k === TRAM ||
      v.k === 3 ||
      (links(q.i) < 3 && !this.exits.has(q.i)) ||
      rings[q.i]
    )
      return 9;
    const L = v.j?.L ?? length(v.p),
      // Where it will be once its tail has left the junction.
      e = v.s.e + q.left + v.len + 1.06;
    if (e > L) return 9;
    const at = bend(v.p, v.back ? L - e : e, false, true),
      w = v.back ? -1 : 1,
      a = Math.atan2(at.dx * w, at.dz * w),
      to = this.stance(v, e),
      room = body(v, to.x, to.z, to.a, 0.03);
    for (const [o, it] of this.around(v, room, near))
      if (o.k !== 3 && o.s.v < 0.12 && !settled(o) && Math.cos(it.a - a) > 0.5 && overlap(room, it, 0.004))
        return q.left;
    return 9;
  }
  /** Crossings where an officer has taken over from the lights: the axis let through, and for how long already. */
  private held = new Map<number, { axis: number; for: number; seen: number }>();
  /**
   * An officer stands in the middle of this junction. Lets one street go until it is empty, or until the other one has
   * waited long enough, and tells which way to turn: 0 when those from east and west pass, 1 for the others.
   */
  conduct(i: number): number {
    const q = this.held.get(i) ?? { axis: 0, for: 0, seen: this.phase };
    this.held.set(i, q);
    q.for += Math.min(3, this.phase - q.seen);
    q.seen = this.phase;
    const l = this.comers.get(i) ?? [],
      own = l.filter((o) => o.way >> 1 === q.axis).length,
      others = l.length - own;
    if (others && (q.for > 12 || (q.for > 3 && !own))) {
      q.axis ^= 1;
      q.for = 0;
    }
    return q.axis;
  }
  /** Pace of the town on this picture. */
  private rush = 1;
  /** Is the eye low enough to follow one car among the others? */
  private low = true;
  /** Distance to the line where this vehicle has to wait, or 9 when the way is clear. */
  private halt(v: Vehicle, way: number): number {
    const q = approach(v, way);
    // Seen from the far end of the street before it, so as to brake gently.
    if (!q || q.left > (this.rush > 1 ? 0.6 : 1)) return 9;
    const { i, left } = q;
    // Trains always come first, even for cyclists.
    if (this.closed.has(i)) return left;
    if (links(i) < 3 || S.road[i] === HIGHWAY) return 9;
    // With the siren on, one goes through whatever the lights say. The others hear it and wait; those who are still
    // crossing are driven round, or waited for once they are in front of the bonnet: see `beware`.
    if (v.hot) return 9;
    // Somebody is crossing.
    if (this.afoot.get(i)?.has(way)) return left;
    const loud = this.wail.get(i);
    if (loud && !(loud & (way >> 1 ? 2 : 1)) && !v.s.pressed && v.s.wait < 7) return left;
    if ((this.comers.get(i) ?? []).some((o) => o.hot && o.way !== way)) return left;
    if (rings[i]) return ringBusy(heading(way) + Math.PI, this.round.get(i) ?? []) ? left : 9;
    const axis = way >> 1,
      rule = ruleOf(i, way),
      rash = !!v.j?.b,
      all = this.comers.get(i) ?? [],
      on = this.busy.get(i);
    // First in the queue with a siren behind: one moves on, red light or not, once nobody comes across.
    if (
      v.s.pressed &&
      v.s.wait > 0.5 &&
      (on === undefined || on === axis) &&
      !all.some((o) => o.way >> 1 !== axis && o.left < 0.5 && o.v > 0.2)
    )
      return 9;
    const chief = this.held.get(i);
    if (chief && this.phase - chief.seen < 3) {
      // Everybody stops for the time it takes the officer to turn round.
      if (axis !== chief.axis || chief.for < 1.2) return left;
      return this.turnsLeft(v) && all.some((o) => o.way === (way ^ 1) && o.left < 0.55 && o.v > 0.2) ? left : 9;
    }
    if (rule === 'light') {
      const c = light(i, axis, this.phase);
      // Too close to stop when it turns amber: go on. The reckless ones speed up instead.
      if (c === 'red' ? !(rash && justRed(i, axis, this.phase)) : c === 'amber' && !rash && left >= 0.12) return left;
      // Turning left across those who come the other way: they go first.
      return this.turnsLeft(v) && all.some((o) => o.way === (way ^ 1) && o.left < 0.55 && o.v > 0.2) ? left : 9;
    }
    // Whoever is on the junction already has it.
    if (on !== undefined && on !== axis) return left;
    if (rule === 'free')
      return this.turnsLeft(v) && all.some((o) => o.way === (way ^ 1) && o.left < 0.5 && o.v > 0.2) ? left : 9;
    if (rule === 'right') return yields({ way, left, wait: v.s.wait }, all) ? left : 9;
    // A stop sign means standing still, even when nobody comes. Some only slow down.
    if (rule === 'stop' && !rash && v.s.wait < 0.7 && !v.s.stood) return left;
    return all.some(
      (o) => o.way >> 1 !== axis && (ruleOf(i, o.way) === 'free' || o.wait > v.s.wait + 0.4) && o.left < 0.7,
    )
      ? left
      : 9;
  }
}
/** Height of the eye, in cells, from which cars are only a flow. */
const HIGH = 20,
  /** Seconds of a knot after which it opens when seen from there. */
  TANGLED = 8;
/** Seconds after which a car that waits for nothing one can see is taken for broken down, and passed. */
const STALLED = 5;
/** Length of street, at both ends of a trip, that stands for the way in or out of a parking place. */
const REACH = 0.9;
/**
 * Way in and out of a parking place, see manoeuvre.ts. `kerb`: 1 in the place, 0 in the lane. Without a place outside, the
 * garage is the place. `lane`: the lane at a distance from the start of the trip, or from its end.
 */
export function berth(j: Journey, e: number, lane: (first: boolean, d: number) => Pose) {
  const left = j.L - e,
    first = e < left,
    reach = Math.min(j.L / 2, REACH),
    gone = first ? e : left;
  if (gone >= reach) return null;
  j.moves ??= {};
  const side = first ? 'from' : 'to';
  let m = j.moves[side];
  if (m === undefined) {
    const own = !first && outward(j) ? null : stands.ends(j)[side],
      s = j.afar?.[side] ? null : (own ?? gate(first ? j.f : outward(j) ? 0 : j.t, j.m === 5));
    m = null;
    if (s) {
      const two = j.m === 3 || j.m === 4,
        by = (d: number) => lane(first, d),
        way = first ? out(s, by, reach, two, spare(j, by(0))) : into(s, by, reach, two);
      m = { way, den: !own && !!s.via, shed: own ? undefined : s.shed };
      // It stays the way it came in.
      if (!first) stands.turn(keyOf(j.i, j.m), follow(way, way.long).a);
    }
    j.moves[side] = m;
  }
  if (!m) return null;
  const k = gone / reach;
  return {
    ...follow(m.way, (first ? k : 1 - k) * m.way.long),
    kerb: 1 - k,
    den: m.den,
    shed: m.shed,
    /** Cells really driven for one cell of street. */
    longer: m.way.long / reach,
  };
}
/** How far the middle of a car can back from the start of its trip: up to the last house, when the street ends there. */
function spare(j: Journey, o: Pose): number {
  const [a, b] = j.p;
  if (b === undefined) return 9;
  const [s, c] = [Math.sign(cx(b) - cx(a)), Math.sign(cy(b) - cy(a))],
    [x, z] = [cx(a) - s, cy(a) - c];
  if (inMap(x, z) && S.road[idx(x, z)]) return 9;
  const half = LONG[j.m === 5 ? HGV : j.m] / 2;
  return (o.x - cx(a) - 0.5) * s + (o.z - cy(a) - 0.5) * c + 0.5 - half - 0.01;
}
/** Where a car goes in when there is no room outside. */
const gate = (id: number | undefined, lorry: boolean): Stand | null => {
  const b = id ? S.buildings.get(id) : undefined;
  if (!b) return null;
  return gateOf(b, lorry);
};
/** In its place already: it is out of the way of the others. */
const settled = (v: Vehicle) => !!v.j?.rest;
/** On two wheels: narrow enough to go round a car without waiting for it. */
const slim = (v: Vehicle) => v.k === 3 || v.k === 4;
/** May these two overlap for now? */
const ghosts = (v: Vehicle, o: Vehicle) =>
  (!!v.s.ghost && !!v.s.past?.has(o.key)) || (!!o.s.ghost && !!o.s.past?.has(v.key));
/** The same place, a little to the right, with the nose turned that way. Not in a parking place. */
const beside = <T extends { x: number; z: number; a: number; kerb?: number }>(q: T, right: number, yaw: number): T => {
  const k = 1 - (q.kerb ?? 0);
  return { ...q, x: q.x - Math.cos(q.a) * right * k, z: q.z + Math.sin(q.a) * right * k, a: q.a - yaw * k };
};
const body = (v: Vehicle, x: number, z: number, a: number, room = 0): Hull => ({
  ...{ x, z, a, y: 0, tall: 1 },
  long: v.len / 2 + room,
  wide: (HALF[v.k] ?? 0.08) + room * 0.3,
});
const wayOf = (v: { dx: number; dz: number }) => (v.dx > 0.5 ? 0 : v.dx < -0.5 ? 1 : v.dz > 0.5 ? 2 : 3);
/** The next cell on the way and the distance to its edge, once the edge is near. */
function approach(v: Vehicle, way: number): { i: number; left: number } | null {
  const c = way < 2 ? v.x : v.z,
    f = c - Math.floor(c),
    left = (way % 2 ? f : 1 - f) - v.len / 2 - 0.03,
    X = Math.floor(v.x) + (way === 0 ? 1 : way === 1 ? -1 : 0),
    Z = Math.floor(v.z) + (way === 2 ? 1 : way === 3 ? -1 : 0);
  return left < -0.12 || !inMap(X, Z) ? null : { i: idx(X, Z), left };
}
/** Place of a vehicle on the roundabout it is driving round, or null anywhere else. */
function circle(v: Vehicle): { x: number; z: number; a: number; at: number } | null {
  const i = idx(Math.floor(v.x), Math.floor(v.z));
  if (!rings[i]) return null;
  const X = cx(i) + 0.5,
    Z = cy(i) + 0.5,
    L = length(v.p),
    ox = v.x - X,
    oz = v.z - Z,
    u = Math.hypot(ox, oz) * (ox * v.dx + oz * v.dz < 0 ? -1 : 1),
    mid = v.s.e - u,
    arm = (d: number) => {
      const p = pointAt(v.p, v.back ? L - d : d);
      return Math.atan2(p.x + 0.5 - X, p.y + 0.5 - Z);
    },
    ahead = Math.atan2(v.dx, v.dz),
    from = mid > 0.9 ? arm(mid - 1) : ahead + Math.PI,
    to = mid < L - 0.9 ? arm(mid + 1) : ahead,
    lane = S.road[i] === 2 ? 0.17 : 0.14,
    p = ringAt(from, to, 0.5 + u, lane),
    b = ringAt(from, to, 0.46 + u, lane),
    f = ringAt(from, to, 0.54 + u, lane);
  return { x: X + p.x, z: Z + p.z, a: Math.atan2(f.x - b.x, f.z - b.z), at: p.at };
}
/** Number of roads meeting on a cell. */
export function links(i: number) {
  if (!S.road[i]) return 0;
  let n = 0;
  for (let k = 0; k < 4; k++) if (nextNode(S, i, k) >= 0) n++;
  return n;
}
/** Centre and take-off direction of a runway, chosen towards the destination. */
function field(b: BuildingDTO, x: number, z: number) {
  const n = b.n,
    rot = facing(b, n),
    off = airfieldOf(b.type, n)?.runway ?? 0,
    X = b.x + n / 2 + Math.sin(rot) * off,
    Z = b.y + n / 2 + Math.cos(rot) * off,
    s = Math.cos(rot) * (x - X) - Math.sin(rot) * (z - Z) > 0 ? 1 : -1;
  return { x: X, z: Z, dx: Math.cos(rot) * s, dz: -Math.sin(rot) * s, side: s };
}
/** Height of an airliner of this size above the ground it stands on. */
const WHEELS = (s: number) => 0.026 + 0.045 * s;
/** Tail of the planes of each town. */
const TAILS = ['#d8433b', '#3f7fa8', '#2f7d57', '#e0a93a'];
/** Facades face the street. */
export function facing(b: { x: number; y: number }, n: number) {
  return [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.max(0, frontOf(S.road, b.x, b.y, n))];
}
/** Harbours with a quay, whose platform lies just above the water. */
export const quays = () => new Set([...S.buildings.values()].filter((b) => isHarbour(b.type, b.n)).map((b) => b.id));
/** Quarter turns from the drawing of a harbour, whose sea lies behind, to where its quay really is. See harbours.ts. */
export function berthing(b: { x: number; y: number; n: number; type: BType; look: number }) {
  if (!isHarbour(b.type, b.n) || !b.look) return 0;
  const turn = quayOf(b, ((b.look - 1) & 3) as Side).turn - facing(b, b.n);
  return (((Math.round(turn / (Math.PI / 2)) % 4) + 4) % 4) * QUARTER;
}
/** Is the street in front of this building an avenue, whose pavements are narrower? */
export function onAvenue(b: { x: number; y: number }, n: number) {
  const f = facing(b, n),
    [s, c] = [Math.round(Math.sin(f)), Math.round(Math.cos(f))];
  for (let k = 0; k < n; k++) {
    const x = s ? b.x + (s > 0 ? n : -1) : b.x + k,
      y = c ? b.y + (c > 0 ? n : -1) : b.y + k;
    if (inMap(x, y) && S.road[idx(x, y)] === 2) return true;
  }
  return false;
}
/** Does this heading lead straight out of the map from there? */
function outwards(x: number, z: number, a: number): boolean {
  const [dx, dz] = [Math.sin(a), Math.cos(a)];
  return (x < 1.1 && dx < -0.9) || (z < 1.1 && dz < -0.9) || (x > MAP - 1.1 && dx > 0.9) || (z > MAP - 1.1 && dz > 0.9);
}
/** A point of a railway line, which goes straight on beyond the edge of the map. */
function railAt(l: LineDTO, d: number): { x: number; z: number } {
  if (d <= l.len) return bend(l.p, d, true);
  const p = bend(l.p, l.len, true),
    a = l.p[l.p.length - 1],
    [x, y] = [cx(a), cy(a)],
    dx = x === 0 ? -1 : x === MAP - 1 ? 1 : 0,
    dz = dx ? 0 : y === 0 ? -1 : 1;
  return { x: p.x + dx * (d - l.len), z: p.z + dz * (d - l.len) };
}
/** 1 on a double track, where trains keep to their right, 0 on a single one, and a smooth shift between the two. */
function pairs(p: number[], d: number) {
  const on = (q: number) => {
      const c = pointAt(p, q);
      return S.rail[idx(Math.round(c.x), Math.round(c.y))] > 1 ? 1 : 0;
    },
    f = Math.floor(d),
    t = d - f;
  return on(f) * (1 - t) + on(f + 1) * t;
}
