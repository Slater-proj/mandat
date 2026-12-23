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
import { uni } from './look.ts';
import { gear } from './models.ts';
import { cellsOf } from './routing.ts';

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
}
export type Draw = (k: number, id: number, x: number, z: number, a: number, pitch: number, lean: number) => void;

export class Traffic {
  private drives = new Map<string, Drive>();
  private m: Record<string, T.InstancedMesh> = {};
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private p = new T.Vector3();
  private s = new T.Vector3(1, 1, 1);
  private e = new T.Euler();
  private tracks: T.Mesh;
  private gates: { x: number; z: number; ns: boolean; i: number; shut: number }[] = [];
  /** Cells of level crossings where a train passes or is about to. */
  private closed = new Set<number>();
  /** Junction cells and the axis of whoever is on them. */
  private busy = new Map<number, number>();
  private last = 0;
  constructor(
    scene: T.Scene,
    mat: T.Material,
    /** Height of the surface of roads and tracks. */
    private yDeck: (x: number, z: number) => number,
    /** Corner heights of roads and tracks. */
    private deck: Float32Array,
    r: T.WebGLRenderer,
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
    ] as const) {
      const i = new T.InstancedMesh(gear(k), mat, n);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = i.receiveShadow = true;
      this.m[k] = i;
      scene.add(i);
    }
    this.tracks = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshLambertMaterial({
        map: trackAtlas(r),
        alphaTest: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.tracks.receiveShadow = true;
    this.tracks.frustumCulled = false;
    scene.add(this.tracks);
  }

  // --- Tracks ---------------------------------------------------------------------------------
  /** Lays the double track over the smoothed relief, with boards and barriers where a road crosses. */
  buildTracks() {
    this.laid = S.lines;
    /** Ways out of each cell for tramways, which follow their own line and not every street they meet. */
    const trams = new Map<number, number>();
    for (const l of S.lines) {
      if (l.k !== 'tram') continue;
      const c = cellsOf(l.p);
      for (let k = 1; k < c.length; k++) {
        const d = c[k] - c[k - 1],
          out = d === 1 ? 2 : d === -1 ? 8 : d === MAP ? 4 : d === -MAP ? 1 : 0;
        trams.set(c[k - 1], (trams.get(c[k - 1]) ?? 0) | out);
        trams.set(c[k], (trams.get(c[k]) ?? 0) | (out === 2 ? 8 : out === 8 ? 2 : out === 4 ? 1 : out ? 4 : 0));
      }
    }
    const P: number[] = [],
      U: number[] = [],
      NN: number[] = [],
      R = S.rail,
      M1 = MAP + 1,
      e = 0.03;
    this.gates = [];
    for (let i = 0; i < CELLS; i++) {
      const tram = trams.get(i);
      if (!R[i] && !tram) continue;
      const x = cx(i),
        y = cy(i),
        a = y * M1 + x,
        con = (X: number, Y: number) => !inMap(X, Y) || R[idx(X, Y)] > 0,
        m =
          tram && !R[i]
            ? tram
            : (con(x, y - 1) ? 1 : 0) | (con(x + 1, y) ? 2 : 0) | (con(x, y + 1) ? 4 : 0) | (con(x - 1, y) ? 8 : 0),
        h = [a, a + 1, a + M1, a + M1 + 1].map((v) => this.deck[v] + e),
        row = (m >> 3) + (tram && !R[i] ? 4 : S.road[i] ? 2 : 0),
        u0 = ((m % 8) + 0.01) / 8,
        u1 = ((m % 8) + 0.99) / 8,
        v0 = 1 - (row + 0.01) / 6,
        v1 = 1 - (row + 0.99) / 6;
      P.push(x, h[0], y, x, h[2], y + 1, x + 1, h[1], y, x + 1, h[1], y, x, h[2], y + 1, x + 1, h[3], y + 1);
      U.push(u0, v0, u0, v1, u1, v0, u1, v0, u0, v1, u1, v1);
      for (let k = 0; k < 6; k++) NN.push(0, 1, 0);
      if (R[i] && S.road[i] && this.gates.length < 120) {
        const ns = (m & 5) > 0 && !(m & 10);
        // One barrier on each side, on the right of incoming traffic.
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
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setAttribute('normal', new T.Float32BufferAttribute(NN, 3));
    this.tracks.geometry.dispose();
    this.tracks.geometry = g;
  }
  private laid: LineDTO[] = [];
  hide(on: boolean) {
    this.tracks.visible = !on;
    for (const k in this.m) this.m[k].visible = !on;
  }

  // --- Every frame --------------------------------------------------------------------------------
  update(t: number, sec: number, zoom: number, draw: Draw) {
    const dt = Math.min(0.1, Math.max(0.001, sec - this.last)),
      n: Record<string, number> = {};
    for (const k in this.m) n[k] = 0;
    this.last = sec;
    this.closed.clear();
    if (this.laid !== S.lines) this.buildTracks();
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
    this.road(t, sec, dt, buses, zoom, draw, n);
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
      const p = pointAt(l.p, d - 0.35),
        q = pointAt(l.p, d + 0.35),
        a = Math.atan2((q.x - p.x) * way, (q.y - p.y) * way),
        x = (p.x + q.x) / 2 + 0.5 - Math.cos(a) * 0.17,
        z = (p.y + q.y) / 2 + 0.5 + Math.sin(a) * 0.17,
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

  /** Car of the player, if any. */
  hurdle: { x: number; z: number } | null = null;
  // --- Roads ----------------------------------------------------------------------------------------
  private road(
    t: number,
    sec: number,
    dt: number,
    buses: { l: LineDTO; n: number; d: number; back: boolean; gone: boolean }[],
    zoom: number,
    draw: Draw,
    n: Record<string, number>,
  ) {
    const all: Vehicle[] = [],
      real = new Set(buses.map((b) => b.l.a)),
      add = (key: string, id: number, k: number, p: number[], d: number, back: boolean) => {
        let s = this.drives.get(key);
        // New here, or too far from the timetable (pause, fast forward): straight to the right place.
        if (!s || Math.abs(d - s.e) > 3.5) {
          s = { e: d, want: d, v: 0, a: Number.NaN, seen: sec };
          this.drives.set(key, s);
        }
        all.push({ key, id, k, p, d, back, len: LONG[k], s, x: 0, z: 0, dx: 0, dz: 0 });
      };
    for (const tr of S.trips.values()) {
      const f = (t - tr.s) / tr.d;
      if (f < 0 || f >= 1) {
        if (f >= 1.5) S.trips.delete(tr.i);
        continue;
      }
      if (!tr.m || tr.p.length < 2) continue;
      const followed = S.agent?.id === tr.i || S.follow === tr.i;
      // Passengers are inside a scheduled bus. Without any line, one bus is drawn for nine of them.
      if (tr.m === 2 && !followed && (real.size || tr.i % 9)) continue;
      if (zoom > 75 && tr.m === 3) continue;
      let L = 0;
      for (let i = 1; i < tr.p.length; i++)
        L += Math.abs(cx(tr.p[i]) - cx(tr.p[i - 1])) + Math.abs(cy(tr.p[i]) - cy(tr.p[i - 1]));
      add(`t${tr.i}`, tr.i, tr.m, tr.p, f * L, false);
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
      const way = v.dx > 0.5 ? 0 : v.dx < -0.5 ? 1 : v.dz > 0.5 ? 2 : 3,
        key = way * MAP + Math.round(way < 2 ? v.z - 0.5 : v.x - 0.5),
        l = lanes.get(key);
      if (l) l.push(v);
      else lanes.set(key, [v]);
    }
    const next = new Map<number, number>();
    for (const [key, l] of lanes) {
      const way = Math.floor(key / MAP),
        sgn = way % 2 ? -1 : 1,
        along = (v: Vehicle) => (way < 2 ? v.x : v.z) * sgn;
      l.sort((a, b) => along(b) - along(a));
      for (let i = 0; i < l.length; i++) {
        const v = l[i],
          s = v.s,
          pace = Math.max(0, (v.d - s.want) / dt),
          top = Math.max(0.5, pace * 1.6);
        let go = Math.min(top, Math.max(0, pace + (v.d - s.e) * 1.4));
        // Keep a distance that grows with speed. Two wheels slip along the queue.
        if (i && (v.k < 3 || v.k === TRAM)) {
          const slim = l[i - 1].k === 3 || l[i - 1].k === 4,
            lead = slim ? l[i - 2] : l[i - 1];
          if (lead) {
            const gap = along(lead) - along(v) - (lead.len + v.len) / 2 - 0.05;
            if (gap < 2 && gap > -0.6) go = Math.min(go, Math.max(0, gap * 3 + lead.s.v * 0.6));
          }
        }
        // Somebody drives by hand: no timetable is worth a crash.
        const o = this.hurdle;
        if (o) {
          const f = (o.x - v.x) * v.dx + (o.z - v.z) * v.dz,
            side = Math.abs((o.x - v.x) * v.dz - (o.z - v.z) * v.dx + 0.14);
          if (f > -0.05 && f < 1.1 && side < 0.13) go = Math.min(go, Math.max(0, f - v.len / 2 - 0.22) * 3);
        }
        const stop = this.halt(v, way, sec);
        if (stop < 9) go = Math.min(go, Math.max(0, stop * 4));
        const push = Math.max(pace, 0.8);
        s.v += Math.max(-push * 7 * dt, Math.min(push * 2.6 * dt, go - s.v));
        s.e += Math.max(0, s.v) * dt;
        s.want = v.d;
        s.seen = sec;
        const cell = idx(Math.floor(v.x), Math.floor(v.z));
        if (links(cell) > 2) next.set(cell, way >> 1);
      }
    }
    this.busy = next;
    for (const v of all) {
      this.locate(v);
      const s = v.s,
        a = Math.atan2(v.dx, v.dz);
      if (Number.isNaN(s.a)) s.a = a;
      const da = turn(a - s.a);
      s.a += da * Math.min(1, dt * (3 + s.v * 5));
      if (v.k === TRAM) {
        this.tram(v, n);
        continue;
      }
      const cell = idx(Math.floor(v.x), Math.floor(v.z)),
        wide = S.road[cell],
        // Lanes: cycles hug the kerb, a motorway has two lanes each way.
        side = v.k === 3 ? 0.225 : wide === HIGHWAY ? (h1(v.id) > 0.45 ? 0.27 : 0.12) : wide === 2 ? 0.17 : 0.14,
        x = v.x - Math.cos(s.a) * side,
        z = v.z + Math.sin(s.a) * side,
        sx = Math.sin(s.a) * 0.15,
        sz = Math.cos(s.a) * 0.15,
        pitch = -Math.atan2(this.yDeck(x + sx, z + sz) - this.yDeck(x - sx, z - sz), 0.3);
      draw(v.k, v.id, x, z, s.a, pitch, v.k > 2 ? Math.max(-0.5, Math.min(0.5, -da * 0.8)) : 0);
    }
    if (this.drives.size > 4000 || Math.random() < 0.01)
      for (const [k, s] of this.drives) if (sec - s.seen > 4) this.drives.delete(k);
  }
  /** Three articulated parts, each on its own piece of track. */
  private tram(v: Vehicle, n: Record<string, number>) {
    let L = 0;
    for (let k = 1; k < v.p.length; k++)
      L += Math.abs(cx(v.p[k]) - cx(v.p[k - 1])) + Math.abs(cy(v.p[k]) - cy(v.p[k - 1]));
    const at = (d: number) => pointAt(v.p, Math.max(0, Math.min(L, v.back ? L - d : d)));
    for (const c of [-1, 0, 1]) {
      const d = v.s.e + c * PART,
        p = at(d - 0.18),
        q = at(d + 0.18),
        // At the very end of the line both points meet: keep the heading of the street.
        a = Math.hypot(q.x - p.x, q.y - p.y) > 0.05 ? Math.atan2(q.x - p.x, q.y - p.y) : Math.atan2(v.dx, v.dz),
        x = (p.x + q.x) / 2 + 0.5 - Math.cos(a) * 0.17,
        z = (p.y + q.y) / 2 + 0.5 + Math.sin(a) * 0.17,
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
    let L = 0;
    if (v.back)
      for (let k = 1; k < v.p.length; k++)
        L += Math.abs(cx(v.p[k]) - cx(v.p[k - 1])) + Math.abs(cy(v.p[k]) - cy(v.p[k - 1]));
    const p = pointAt(v.p, v.back ? L - v.s.e : v.s.e),
      w = v.back ? -1 : 1;
    v.x = Math.min(MAP - 0.01, p.x + 0.5);
    v.z = Math.min(MAP - 0.01, p.y + 0.5);
    v.dx = p.dx * w;
    v.dz = p.dy * w;
  }
  /** Distance to the line where this vehicle has to wait, or 9 when the way is clear. */
  private halt(v: Vehicle, way: number, sec: number): number {
    const c = way < 2 ? v.x : v.z,
      f = c - Math.floor(c),
      left = (way % 2 ? f : 1 - f) - v.len / 2 - 0.03;
    if (left < -0.12 || left > 0.6) return 9;
    const X = Math.floor(v.x) + (way === 0 ? 1 : way === 1 ? -1 : 0),
      Z = Math.floor(v.z) + (way === 2 ? 1 : way === 3 ? -1 : 0);
    if (!inMap(X, Z)) return 9;
    const i = idx(X, Z);
    // Trains always come first, even for cyclists.
    if (this.closed.has(i)) return left;
    if (links(i) < 3 || S.road[i] === HIGHWAY) return 9;
    const axis = way >> 1;
    // Traffic lights on avenues; elsewhere, whoever is on the junction goes first.
    if (S.road[i] === 2) return Math.floor(sec / 4.5 + (i % 7) * 0.4) % 2 === axis ? 9 : left;
    const on = this.busy.get(i);
    return on !== undefined && on !== axis ? left : 9;
  }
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
/** Double track for the sixteen ways of connecting, the same with crossing boards, then bare rails for tramways. */
function trackAtlas(r: T.WebGLRenderer) {
  const s = 128,
    c = document.createElement('canvas');
  c.width = s * 16;
  c.height = s * 12;
  const g = c.getContext('2d')!,
    O = 0.17 * s,
    G = 0.055 * s;
  g.scale(2, 2);
  for (let lv = 0; lv < 3; lv++)
    for (let m = 0; m < 16; m++) {
      g.save();
      g.translate((m % 8) * s, ((m >> 3) + lv * 2) * s);
      g.beginPath();
      g.rect(0, 0, s, s);
      g.clip();
      const ways: ((w: number, off: number, col: string, dash?: number[]) => void)[] = [],
        straight =
          (ns: boolean) =>
          (w: number, off: number, col: string, dash: number[] = []) => {
            g.strokeStyle = col;
            g.lineWidth = w;
            g.setLineDash(dash);
            g.beginPath();
            if (ns) {
              g.moveTo(s / 2 + off, 0);
              g.lineTo(s / 2 + off, s);
            } else {
              g.moveTo(0, s / 2 + off);
              g.lineTo(s, s / 2 + off);
            }
            g.stroke();
          },
        bend =
          (x: number, y: number) =>
          (w: number, off: number, col: string, dash: number[] = []) => {
            g.strokeStyle = col;
            g.lineWidth = w;
            g.setLineDash(dash);
            g.beginPath();
            g.arc(x, y, s / 2 + off, 0, 7);
            g.stroke();
          };
      const n = [1, 2, 4, 8].filter((b) => m & b).length;
      if (n < 2) ways.push(straight(!(m & 10)));
      else {
        if ((m & 5) === 5) ways.push(straight(true));
        if ((m & 10) === 10) ways.push(straight(false));
        for (const [b, x, y] of [
          [3, s, 0],
          [6, s, s],
          [12, 0, s],
          [9, 0, 0],
        ])
          if ((m & b) === b) ways.push(bend(x, y));
      }
      if (lv === 1) for (const w of ways) w(s * 0.62, 0, '#7d6a52');
      else if (!lv) {
        for (const w of ways) w(s * 0.7, 0, '#8d867a');
        for (const w of ways) w(s * 0.62, 0, '#a39c8f');
        for (const w of ways) for (const o of [-O, O]) w(s * 0.2, o, '#6a5340', [6, 7]);
      }
      for (const w of ways)
        for (const o of [-O, O])
          for (const e of [-G, G]) {
            // Tram rails lie flush with the road: only a thin groove shows.
            w(lv === 2 ? 3.4 : 4.4, o + e, '#4a4540');
            w(lv === 2 ? 1.8 : 2.4, o + e, '#d3d7da');
          }
      g.restore();
    }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
  return t;
}
