/**
 * Everything that follows a route: cars, motorbikes, cycles and buses on the roads, trains on their tracks, ships
 * between quays, airliners between runways. The server gives where each of them should be; here they obey physics:
 * they accelerate, brake, keep their distance, wait at junctions and at level crossings, lean into slopes and bends.
 */
import {
  altitude,
  type BuildingDTO,
  CELLS,
  cx,
  cy,
  HIGHWAY,
  idx,
  inMap,
  type LineDTO,
  MAP,
  pointAt,
  vehicleAt,
  vehiclesOn,
  WATER,
} from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { bend, length, paved, plaza, rings } from './bends.ts';
import { inside, type Journey, outward } from './journeys.ts';
import { doorOf, keyOf, stands } from './kerb.ts';
import { uni } from './look.ts';
import { type Comer, FROM_RIGHT, heading, leftToWalk, light, ringAt, ringBusy, signal, yields } from './manners.ts';
import { gear } from './models.ts';
import { TRACK } from './ways.ts';

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Actor models on the road: 1 car, 2 bus, 3 cycle, 4 motorbike. Same numbers as the trip modes. */
const LONG = [0, 0.28, 0.5, 0.12, 0.16, 1.3];
/** A tramway is on the road like a bus, but bends in three parts and needs its own drawing. */
const TRAM = 5,
  PART = 0.44;
/** Distance between carriages, and number of them. */
const CAR = 0.9,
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
  /** Seconds spent stuck at a junction. */
  wait: number;
  /** Brake lights stay on for this long, in seconds. */
  brake: number;
}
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
  /** On a viaduct: whatever happens below is none of its business. */
  high: boolean;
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
  /** 1, or less while it appears and goes away. */
) => void;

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
  private comers = new Map<number, (Comer & { v: number })[]>();
  /** Ways into a junction that somebody is crossing on foot. */
  private afoot = new Map<number, Set<number>>();
  private signals: { i: number; axis: number; x: number; z: number; a: number }[] = [];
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
      ['liner', 24],
      ['gate', 240],
      ['arm', 240],
      ['tram', 60],
      ['tramEnd', 120],
      ['stop', 160],
      ['light', 400],
    ] as const) {
      const i = new T.InstancedMesh(gear(k), mat, n);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = i.receiveShadow = true;
      this.m[k] = i;
      scene.add(i);
    }
    this.glow = new T.InstancedMesh(
      new T.BoxGeometry(0.02, 0.013, 0.01),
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
    for (const k in this.m) this.m[k].visible = !on;
    this.glow.visible = !on;
  }
  /** Lights on avenues, on the right of whoever arrives. */
  private posts() {
    this.signals = [];
    for (let i = 0; i < CELLS && this.signals.length < 400; i++) {
      if (!fit(i) || !paved[i]) continue;
      for (let way = 0; way < 4; way++) {
        const a = heading(way),
          dx = Math.round(Math.sin(a)),
          dz = Math.round(Math.cos(a)),
          x = cx(i) - dx,
          y = cy(i) - dz;
        if (!inMap(x, y) || !S.road[idx(x, y)]) continue;
        this.signals.push({
          i,
          axis: way >> 1,
          a: a + Math.PI,
          x: cx(i) + 0.5 - dx * 0.4 - dz * 0.4,
          z: cy(i) + 0.5 - dz * 0.4 + dx * 0.4,
        });
      }
    }
  }
  private bulb(x: number, y: number, z: number, a: number, color: string, k = 1) {
    if (this.lit >= this.glow.instanceMatrix.count) return;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, a, 0, 'YXZ')), this.s.setScalar(k));
    this.glow.setMatrixAt(this.lit, this.m4);
    this.glow.setColorAt(this.lit++, this.c.set(color));
  }
  private semaphores(sec: number, n: Record<string, number>, seen: (x: number, z: number) => boolean) {
    for (const s of this.signals) {
      if (!seen(s.x, s.z) || !lights(s.i)) continue;
      const y = this.yDeck(s.x, s.z),
        on = light(s.i, s.axis, sec),
        fx = Math.sin(s.a) * 0.016,
        fz = Math.cos(s.a) * 0.016;
      this.put('light', n, s.x, y, s.z, s.a);
      for (const [k, h, c, off] of [
        ['red', 0.33, '#ff3b2e', '#451512'],
        ['amber', 0.3, '#ffb020', '#43300c'],
        ['green', 0.27, '#35e07a', '#0e3a20'],
      ] as const)
        this.bulb(s.x + fx, y + h, s.z + fz, s.a, on === k ? c : off, 1.15);
    }
  }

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
    this.closed.clear();
    const buses: { l: LineDTO; n: number; d: number; back: boolean; gone: boolean }[] = [];
    for (const l of S.lines) {
      if (!l.on) continue;
      for (let i = 0; i < vehiclesOn(l); i++) {
        const v = vehicleAt(l, i, t);
        if (l.k === 'bus' || l.k === 'tram') buses.push({ l, n: i, ...v });
        else if (l.k === 'train' || l.k === 'freight') this.train(l, v, n);
        else if (l.k === 'flight') this.plane(l, v, n);
        else this.ship(l, i, v, n, sec, zoom);
      }
    }
    this.barriers(dt, n);
    if (zoom < 80) this.shelters(n);
    this.lit = 0;
    this.pedestrians(sec, dt);
    this.road(sec, dt, buses, zoom, draw, n, beat, seen);
    if (zoom < 30) this.semaphores(sec, n, seen);
    this.glow.count = this.lit;
    if (this.lit) {
      this.glow.instanceMatrix.needsUpdate = true;
      this.glow.instanceColor!.needsUpdate = true;
    }
    for (const k in this.m) {
      this.m[k].count = Math.min(n[k], this.m[k].instanceMatrix.count);
      if (n[k]) this.m[k].instanceMatrix.needsUpdate = true;
    }
  }
  /** A shelter at each stop, on the pavement, open towards the street. */
  private shelters(n: Record<string, number>) {
    const seen = new Set<number>();
    for (const c of S.cities)
      for (const r of c.routes)
        for (const i of r.stops) {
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
  ) {
    const m = this.m[k];
    if (n[k] >= m.instanceMatrix.count) return;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, a, rz, 'YXZ')), this.s.setScalar(sc));
    m.setMatrixAt(n[k]++, this.m4);
  }

  /** A train is a chain: each carriage finds its own place on the track, so the whole bends in curves. */
  private train(l: LineDTO, v: { d: number; back: boolean; gone: boolean }, n: Record<string, number>) {
    if (v.gone) return;
    const freight = l.k === 'freight',
      cars = freight ? FREIGHT : TRAIN,
      L = cars * CAR,
      s = v.d / l.len,
      // Towards the edge of the map the train drives all the way out; between two stations it stays on the line.
      tail = s * (l.b < 0 ? l.len : Math.max(0, l.len - L)),
      way = v.back ? -1 : 1;
    for (let c = 0; c < cars; c++) {
      const d = tail + (c + 0.5) * CAR;
      if (d > l.len) continue;
      const p = bend(l.p, d - 0.35, true),
        q = bend(l.p, d + 0.35, true),
        a = Math.atan2((q.x - p.x) * way, (q.z - p.z) * way),
        off = pairs(l.p, d) * TRACK,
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
        this.yDeck(x, z) + 0.02,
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
  /** Ships keep to their right, swing slowly, and roll with the swell. */
  private ship(
    l: LineDTO,
    i: number,
    v: { d: number; back: boolean; gone: boolean },
    n: Record<string, number>,
    sec: number,
    zoom: number,
  ) {
    if (v.gone) return;
    const at = (d: number) => pointAt(l.p, Math.min(l.len, Math.max(0, d))),
      way = v.back ? -1 : 1,
      p = at(v.d - 1.3),
      q = at(v.d + 1.3),
      m = at(v.d),
      a = Math.atan2((q.x - p.x) * way, (q.y - p.y) * way),
      x = (p.x + q.x + m.x) / 3 + 0.5 - Math.cos(a) * 0.3,
      z = (p.y + q.y + m.y) / 3 + 0.5 + Math.sin(a) * 0.3,
      swell = 0.01 + S.weather.wind * 0.035;
    this.put(
      l.k === 'ferry' ? 'ferry' : 'cargo',
      n,
      x,
      (WATER - 0.45) * 0.34 + uni.flood.value * 0.34 - 0.02 + Math.sin(sec * 1.4 + i * 3) * swell * 0.4,
      z,
      a,
      Math.sin(sec * 1.1 + i) * swell * 0.6,
      Math.sin(sec * 0.9 + i * 2) * swell,
      Math.max(1, Math.min(1.4, zoom / 40)),
    );
  }
  /** Airliners take off along their runway, climb, turn, and line up again before landing. */
  private plane(l: LineDTO, v: { d: number; back: boolean; gone: boolean }, n: Record<string, number>) {
    if (v.gone) return;
    const A = S.buildings.get(S.at[l.p[0]]),
      B = l.b >= 0 ? S.buildings.get(S.at[l.p[1]]) : undefined;
    if (!A) return;
    const from = field(A, cx(l.p[1]), cy(l.p[1])),
      to = B ? field(B, cx(l.p[0]), cy(l.p[0])) : { x: cx(l.p[1]) + 0.5, z: cy(l.p[1]) + 0.5, dx: 0, dz: 0 },
      reach = Math.min(20, l.len * 0.35),
      f = v.d / l.len,
      at = (u: number) => {
        const w = Math.min(1, Math.max(0, u)),
          b = [(1 - w) ** 3, 3 * w * (1 - w) ** 2, 3 * w * w * (1 - w), w ** 3];
        return {
          x: from.x * b[0] + (from.x + from.dx * reach) * b[1] + (to.x + to.dx * reach) * b[2] + to.x * b[3],
          z: from.z * b[0] + (from.z + from.dz * reach) * b[1] + (to.z + to.dz * reach) * b[2] + to.z * b[3],
          y: altitude(l, w * l.len, v.back),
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
    this.put(
      'liner',
      n,
      m.x,
      // Never lower than the hills below.
      Math.max(y0 + 0.12 + m.y, m.y > 1 ? this.yDeck(m.x, m.z) + 1.2 : 0),
      m.z,
      a,
      -Math.atan2(q.y - p.y, far) * 0.7,
      Math.max(-0.5, Math.min(0.5, turn(b1 - b0) * -7)),
      A.type === 'intl' || B?.type === 'intl' ? 1.35 : 1,
    );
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
  /** Speed that leaves time to stop before whoever is in front of the bonnet. */
  private beware(v: Vehicle): number {
    if (!this.folk.size) return 9;
    let go = 9;
    const lane = v.k === 3 ? 0.225 : 0.14,
      [x, z] = [v.x - v.dz * lane, v.z + v.dx * lane],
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
  /** Car of the player, if any. */
  hurdle: { x: number; z: number } | null = null;
  // --- Roads ----------------------------------------------------------------------------------------
  private road(
    sec: number,
    dt: number,
    buses: { l: LineDTO; n: number; d: number; back: boolean; gone: boolean }[],
    zoom: number,
    draw: Draw,
    n: Record<string, number>,
    /** Speed of the game: 0 on pause. */
    beat: number,
    seen: (x: number, z: number) => boolean,
  ) {
    const all: Vehicle[] = [],
      real = new Set(buses.map((b) => b.l.a)),
      add = (key: string, id: number, k: number, p: number[], d: number, back: boolean, j: Journey | null = null) => {
        let s = this.drives.get(key);
        // New here, or too far from the timetable (pause, fast forward): straight to the right place.
        if (!s || Math.abs(d - s.e) > 3.5) {
          s = { e: d, want: d, v: 0, a: Number.NaN, seen: sec, wait: 0, brake: 0 };
          this.drives.set(key, s);
        }
        all.push({ key, id, k, p, d, back, len: LONG[k], s, x: 0, z: 0, dx: 0, dz: 0, high: false, j });
      };
    for (const tr of S.trips.values()) {
      // At both ends it stands at the kerb, see `Kerb.where`.
      if (tr.rest || inside(tr)) continue;
      if (!tr.m || tr.p.length < 2) continue;
      const followed = S.agent?.id === tr.i || S.follow === tr.i;
      // Passengers are inside a scheduled bus. Without any line, one bus is drawn for nine of them.
      if (tr.m === 2 && !followed && (real.size || tr.i % 9)) continue;
      if (zoom > 75 && tr.m === 3) continue;
      add(`t${tr.i}`, tr.i, tr.m, tr.p, tr.e, false, tr);
      tr.driven = true;
    }
    for (const b of buses)
      if (!b.gone)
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
        o = { way, left: q.left, wait: v.s.wait, v: v.s.v };
      if (l) l.push(o);
      else this.comers.set(q.i, [o]);
    }
    for (const [key, l] of lanes) {
      const way = Math.floor(key / MAP) % 4,
        sgn = way % 2 ? -1 : 1,
        along = (v: Vehicle) => (way < 2 ? v.x : v.z) * sgn;
      l.sort((a, b) => along(b) - along(a));
      for (let i = 0; i < l.length; i++) {
        const v = l[i],
          s = v.s,
          cruise = v.j ? (v.j.rest ? 0 : v.j.v * beat * (v.j.next ? 1.35 : 1)) : 0,
          pace = v.j ? cruise : Math.max(0, (v.d - s.want) / dt),
          top = Math.max(0.5, pace * 1.6);
        // On a motorway one drives faster; at the end of a trip, one looks for a place along the kerb.
        let go = v.j
          ? Math.min(
              cruise * (v.high || S.road[idx(Math.floor(v.x), Math.floor(v.z))] === HIGHWAY ? 1.8 : 1),
              outward(v.j) ? 9 : (v.j.L - s.e) * 2.2 + 0.05,
            )
          : Math.min(top, Math.max(0, pace + (v.d - s.e) * 1.4));
        // Keep a distance that grows with speed. Two wheels slip along the queue.
        if (i && (v.k < 3 || v.k === TRAM)) {
          const slim = l[i - 1].k === 3 || l[i - 1].k === 4,
            lead = slim ? l[i - 2] : l[i - 1];
          if (lead) {
            const gap = along(lead) - along(v) - (lead.len + v.len) / 2 - 0.05;
            if (!lead.j?.rest && s.wait < 9 && gap < 2 && gap > -0.6)
              go = Math.min(go, Math.max(0, gap * 3 + lead.s.v * 0.6));
          }
        }
        // Somebody drives by hand: no timetable is worth a crash.
        const o = this.hurdle;
        if (o) {
          const f = (o.x - v.x) * v.dx + (o.z - v.z) * v.dz,
            side = Math.abs((o.x - v.x) * v.dz - (o.z - v.z) * v.dx + 0.14);
          if (f > -0.05 && f < 1.1 && side < 0.13) go = Math.min(go, Math.max(0, f - v.len / 2 - 0.22) * 3);
        }
        // Somebody walks in the street, on a crossing or not: nobody drives through them.
        if (s.wait < 9 && !v.high) go = Math.min(go, this.beware(v));
        // Whoever has waited long enough goes: no junction stays locked for good.
        const stop = v.high || s.wait > 7 ? 9 : this.halt(v, way, sec);
        if (stop < 9) go = Math.min(go, Math.max(0, stop * 4));
        s.wait = s.v < 0.05 && !v.j?.rest ? s.wait + dt : s.wait > 7 && s.v < 0.8 ? s.wait : 0;
        const here = idx(Math.floor(v.x), Math.floor(v.z)),
          ring = !v.high && rings[here] > 0;
        if (ring) go = Math.min(go, 0.85 * Math.max(1, beat));
        const push = Math.max(pace, 0.8);
        // Foot on the brake: the lights stay on for a moment, and as long as one is stopped.
        s.brake = go < s.v - 0.12 || (s.v < 0.05 && !v.j?.rest) ? 0.3 : s.brake - dt;
        s.v += Math.max(-push * 7 * dt, Math.min(push * 2.6 * dt, go - s.v));
        s.e += Math.max(0, s.v) * dt;
        s.want = v.d;
        if (v.j) v.j.e = s.e = Math.min(v.j.L, s.e);
        s.seen = sec;
        if (ring) {
          const q = circle(v);
          if (q) {
            const l = round.get(here);
            if (l) l.push(q.at);
            else round.set(here, [q.at]);
          }
        } else if (!v.high && links(here) > 2) next.set(here, way >> 1);
      }
    }
    this.busy = next;
    this.folk.clear();
    this.round = round;
    for (const v of all) {
      this.locate(v);
      const s = v.s,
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
      const cell = idx(Math.floor(v.x), Math.floor(v.z)),
        wide = v.high ? HIGHWAY : S.road[cell],
        // Lanes: cycles hug the kerb, a motorway has two lanes each way.
        lane = v.k === 3 ? 0.225 : wide === HIGHWAY ? (h1(v.id) > 0.45 ? 0.27 : 0.12) : wide === 2 ? 0.17 : 0.14,
        // Cars leave the very place where they stood, and drive to the one that waits for them.
        lx = turning ? turning.x : at.x - Math.cos(s.a) * lane,
        lz = turning ? turning.z : at.z + Math.sin(s.a) * lane,
        side = v.j && !v.high ? berth(v.j, s.e, lx, lz, s.a) : null,
        kerb = side ? side.w : 0,
        x = side ? side.x : lx,
        z = side ? side.z : lz,
        head = side ? side.a : s.a,
        sx = Math.sin(head) * 0.15,
        sz = Math.cos(head) * 0.15,
        pitch = -Math.atan2(this.yDeck(x + sx, z + sz) - this.yDeck(x - sx, z - sz), 0.3);
      draw(v.k, v.id, x, z, head, pitch, v.k > 2 ? Math.max(-0.5, Math.min(0.5, -da * 0.8)) : 0, at.up);
      if (zoom < 24 && v.k !== 3 && seen(x, z)) this.lamps(v, x, z, at.up, sec, kerb, L);
    }
    if (this.drives.size > 4000 || Math.random() < 0.01)
      for (const [k, s] of this.drives) if (sec - s.seen > 4) this.drives.delete(k);
  }
  /** Brakes and indicators, at the four corners. */
  private lamps(v: Vehicle, x: number, z: number, up: number, sec: number, kerb: number, L: number) {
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
      side = kerb > 0.02 && !v.j?.rest ? (s.e < 1 ? -1 : 1) : signal(there(s.e - 0.1), there(at)),
      half = v.len / 2 - 0.004,
      wide = v.k === 4 ? 0.012 : v.k === 2 ? 0.066 : 0.05,
      y = this.yDeck(x, z) + up + (v.k === 2 ? 0.055 : 0.052),
      put = (f: number, r: number, c: string) =>
        this.bulb(x + Math.sin(s.a) * f - Math.cos(s.a) * r, y, z + Math.cos(s.a) * f + Math.sin(s.a) * r, s.a, c);
    if (s.brake > 0) for (const r of [-wide, wide]) put(-half, r, '#ff2a1c');
    if (side && (sec * 1.5 + h1(v.id + 1)) % 1 < 0.55) {
      put(half, side * wide, '#ffa21a');
      put(-half, side * wide * 1.12, '#ffa21a');
    }
  }
  /** Walkers look before they cross: lights on avenues, traffic elsewhere. Once on the crossing, cars wait for them. */
  private pedestrians(sec: number, dt: number) {
    this.afoot.clear();
    for (const j of S.trips.values()) {
      if (j.m || inside(j)) continue;
      const was = j.held;
      j.held = false;
      if (j.rest || j.p.length < 2) continue;
      const p = pointAt(j.p, j.e),
        way = wayOf({ dx: p.dx, dz: p.dy }),
        x = p.x + 0.5,
        z = p.y + 0.5,
        c = idx(Math.min(MAP - 1, Math.floor(x)), Math.min(MAP - 1, Math.floor(z))),
        dx = Math.sign(Math.round(p.dx)),
        dz = Math.sign(Math.round(p.dy)),
        i = links(c) > 2 ? c : inMap(cx(c) + dx, cy(c) + dz) ? c + dx + dz * MAP : -1;
      if (i < 0 || links(i) < 3 || S.road[i] === HIGHWAY) continue;
      const u = (x - cx(i) - 0.5) * dx + (z - cy(i) - 0.5) * dz;
      if (u < -0.56 || u > 0.34) continue;
      // The street that opens on their right is the one they have to cross.
      const rx = cx(i) - dz,
        rz = cy(i) + dx;
      if (!inMap(rx, rz) || !S.road[idx(rx, rz)]) continue;
      const out = pointAt(j.p, Math.min(j.L, j.e - u + 0.6));
      if (out.dx * -dz + out.dy * dx > 0.5) continue;
      const from = FROM_RIGHT[way];
      if (u < -0.4) {
        const go = lights(i)
          ? leftToWalk(i, way >> 1, sec) > 1.8
          : !(this.comers.get(i) ?? []).some((o) => o.way === from && o.left < 0.6 && o.v > 0.25);
        if (!go && j.stood < 12) {
          j.held = true;
          j.stood += dt;
          continue;
        }
        if (!was) j.stood = 0;
        if (u < -0.44) continue;
      }
      const l = this.afoot.get(i);
      if (l) l.add(from);
      else this.afoot.set(i, new Set([from]));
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
  /** Distance to the line where this vehicle has to wait, or 9 when the way is clear. */
  private halt(v: Vehicle, way: number, sec: number): number {
    const q = approach(v, way);
    if (!q || q.left > 0.6) return 9;
    const { i, left } = q;
    // Trains always come first, even for cyclists.
    if (this.closed.has(i)) return left;
    if (links(i) < 3 || S.road[i] === HIGHWAY) return 9;
    // Somebody is crossing.
    if (this.afoot.get(i)?.has(way)) return left;
    if (rings[i]) return ringBusy(heading(way) + Math.PI, this.round.get(i) ?? []) ? left : 9;
    const axis = way >> 1;
    if (lights(i)) {
      const c = light(i, axis, sec);
      // Too close to stop when it turns amber: go on.
      return c === 'green' || (c === 'amber' && left < 0.12) ? 9 : left;
    }
    // Elsewhere, whoever is on the junction goes first, then whoever comes from the right.
    const on = this.busy.get(i);
    if (on !== undefined && on !== axis) return left;
    return yields({ way, left, wait: v.s.wait }, this.comers.get(i) ?? []) ? left : 9;
  }
}
/**
 * Way in and out of a parking place. Close to either end of a trip the vehicle is somewhere between its lane and the
 * place itself; `w`: 1 in the place, 0 in the lane. Without a place outside, the garage door is the place.
 */
export function berth(j: Journey, e: number, x: number, z: number, a: number) {
  const { from, to } = stands.ends(j),
    left = j.L - e,
    first = e < left,
    b = first ? j.f : outward(j) ? 0 : j.t,
    s = (first ? from : outward(j) ? null : to) ?? gate(b);
  if (!s) return null;
  // The further the place is from the lane, the earlier one turns.
  const reach = Math.min(j.L / 2, Math.max(0.7, Math.hypot(s.x - x, s.z - z) * 1.25)),
    gone = first ? e : left;
  if (gone >= reach) return null;
  const u = 1 - gone / reach,
    w = u * u * (3 - 2 * u);
  // Parked the way one comes, not the way the house would like it.
  const other = Math.cos(s.a - a) < 0 && !first,
    face = other ? s.a + Math.PI : s.a;
  if (!first) stands.turn(keyOf(j.i, j.m), a);
  return { x: x + (s.x - x) * w, z: z + (s.z - z) * w, a: a + turn(face - a) * w * w, w };
}
/** Where a car goes in when there is no room outside. */
const gate = (id?: number) => {
  const b = id ? S.buildings.get(id) : undefined;
  if (!b) return null;
  const d = doorOf(b);
  return { x: d.x - Math.sin(d.a) * 0.2, z: d.z - Math.cos(d.a) * 0.2, a: d.a + Math.PI };
};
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
/** Avenues have lights where they meet another street, unless that makes a plaza: the post would stand in its middle. */
const fit = (i: number) => S.road[i] === 2 && !rings[i] && links(i) > 2 && !plaza(i);
/** Traffic lights are for traffic: in a hamlet people look right and wave. */
const BUSY = 150;
const lights = (i: number) => fit(i) && (S.cities[S.owner[i] - 1]?.pop ?? BUSY) >= BUSY;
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
function links(i: number) {
  if (!S.road[i]) return 0;
  const x = cx(i),
    y = cy(i);
  let n = 0;
  if (x && S.road[i - 1]) n++;
  if (x < MAP - 1 && S.road[i + 1]) n++;
  if (y && S.road[i - MAP]) n++;
  if (y < MAP - 1 && S.road[i + MAP]) n++;
  return n;
}
/** Centre and take-off direction of a runway, chosen towards the destination. */
function field(b: BuildingDTO, x: number, z: number) {
  const big = b.type === 'intl',
    n = b.n,
    rot = facing(b, n),
    // The runway lies at the back of the plot; airports built before 0.8 have a shorter one.
    off = big ? (n > 4 ? -2.85 : -1.4) : n > 2 ? -1.9 : -0.55,
    X = b.x + n / 2 + Math.sin(rot) * off,
    Z = b.y + n / 2 + Math.cos(rot) * off,
    s = Math.cos(rot) * (x - X) - Math.sin(rot) * (z - Z) > 0 ? 1 : -1;
  return { x: X, z: Z, dx: Math.cos(rot) * s, dz: -Math.sin(rot) * s };
}
/** Facades face the street. */
export function facing(b: { x: number; y: number }, n: number) {
  const rd = (X: number, Y: number) => inMap(X, Y) && S.road[idx(X, Y)] > 0,
    side = (f: (k: number) => boolean) => {
      for (let k = 0; k < n; k++) if (f(k)) return true;
      return false;
    };
  return side((k) => rd(b.x + k, b.y + n))
    ? 0
    : side((k) => rd(b.x + n, b.y + k))
      ? Math.PI / 2
      : side((k) => rd(b.x + k, b.y - 1))
        ? Math.PI
        : side((k) => rd(b.x - 1, b.y + k))
          ? -Math.PI / 2
          : 0;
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
