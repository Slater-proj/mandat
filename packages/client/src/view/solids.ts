/**
 * Everything in the town that stops a body or a bullet, as it is drawn: buildings by their own triangles, trunks,
 * vehicles by their size. Only what is close to the player is ever measured.
 */
import { type BuildingDTO, idx, inMap, MAP } from '@mandat/shared';
import * as T from 'three';
import { M, type V3 } from '../drive/ballistics.ts';
import { Mass } from '../drive/mass.ts';
import { S } from '../state.ts';
import type { View } from './view.ts';

/** A vehicle or somebody: half length ahead, half width, height, in cells. */
export interface Bulk {
  x: number;
  z: number;
  /** Heading. */
  a: number;
  long: number;
  wide: number;
  y: number;
  tall: number;
  /** The unit it is, for one that fights. */
  unit?: number;
  /** Whose vehicle it is: below zero, parked. */
  who?: number;
}
export const MAN = { long: 0.18 * M, wide: 0.24 * M, tall: 1.7 * M },
  TRACKED = { long: 3 * M, wide: 1.5 * M, tall: 2.4 * M };
const sizes = new Map<unknown, { long: number; wide: number; tall: number }>(),
  box = new T.Box3(),
  way = new T.Vector3();
/** The detailed vehicles near the eye: measured once by kind. */
export function bulkOf(s: { group: T.Object3D; kind?: string }, x: number, z: number): Bulk {
  const g = s.group,
    k = 'kind' in s ? s.kind : s.constructor;
  g.getWorldDirection(way);
  const a = Math.atan2(way.x, way.z);
  let q = sizes.get(k);
  if (!q) {
    const p = g.position.clone(),
      r = g.quaternion.clone();
    g.position.set(0, 0, 0);
    g.quaternion.identity();
    g.updateMatrixWorld(true);
    box.setFromObject(g);
    g.position.copy(p);
    g.quaternion.copy(r);
    g.updateMatrixWorld(true);
    // Mirrors fold.
    q = { long: (box.max.z - box.min.z) / 2, wide: ((box.max.x - box.min.x) / 2) * 0.9, tall: box.max.y };
    sizes.set(k, q);
  }
  return { x, z, a, y: g.position.y, ...q };
}
/** Something thin planted in a pavement. `fell` lays it down, away from what hit it. */
export interface Pole {
  x: number;
  z: number;
  fell: (a: number) => void;
}
/** How far below and above a step is only a step, in cells. */
const STEP = 0.34 * M,
  /** Top of the steps in front of a public building. */
  FLIGHT = 1.3 * M;
/** `yRoad` passes this much above the slabs and the pavements: a sole is put down that far under it. */
export const AIR = 0.012;
/** Number of the water in mats.ts, as it is written in a drawing, and how deep a pool is, in metres. */
const POND = -11,
  DEEP = 1.05;
export class Solids {
  private kept = new Map<number, { geo: unknown; from: number; hp: number; m: Mass | null }>();
  /** Time spent measuring during this picture, in ms, and whether whoever asks can wait. */
  private at = -1;
  private spent = 0;
  private patient = false;
  constructor(private v: View) {}
  /** The cubes of a building, measured again once it is drawn differently. */
  mass(id: number): Mass | null {
    const b = S.buildings.get(id);
    if (!b) return null;
    const s = this.v.shape(id),
      k = this.kept.get(id);
    if (k && s && k.geo === s.geo && k.from === s.from) return k.m;
    if (!s) return k?.m ?? null;
    // Somebody else's shoes can wait for the next picture, when many buildings come up at once.
    const from = performance.now();
    if (this.v.frames !== this.at) [this.at, this.spent] = [this.v.frames, 0];
    if (this.patient && this.spent > 3) return k?.m ?? null;
    if (this.kept.size > 800) this.kept.clear();
    const m = this.measure(b, s);
    this.kept.set(id, { geo: s.geo, from: s.from, hp: b.hp, m });
    this.spent += performance.now() - from;
    return m;
  }
  private measure(b: BuildingDTO, s: NonNullable<ReturnType<View['shape']>>) {
    const m = new Mass(b.x, b.y, b.n, this.v.yBase(b.x, b.y, b.n)),
      p = s.geo.getAttribute('position'),
      glow = s.geo.getAttribute('glow'),
      n = s.geo.index,
      v = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
      t = v.map(() => [0, 0, 0] as V3);
    for (let i = s.from; i < s.to; i++) {
      for (let k = 0; k < 3; k++) {
        v[k].fromBufferAttribute(p, n ? n.getX(i * 3 + k) : i * 3 + k);
        if (s.at) v[k].applyMatrix4(s.at);
        t[k][0] = v[k].x;
        t[k][1] = v[k].y;
        t[k][2] = v[k].z;
      }
      m.add(t[0], t[1], t[2], !!glow && Math.round(glow.getX(n ? n.getX(i * 3) : i * 3)) === POND);
    }
    return m;
  }
  /** Buildings whose plot, or whose eaves, reach this point. */
  private *over(x: number, z: number) {
    let a = 0,
      b = 0,
      c = 0;
    for (const [dx, dz] of AROUND) {
      const X = Math.floor(x + dx),
        Z = Math.floor(z + dz),
        id = inMap(X, Z) ? S.at[idx(X, Z)] : 0;
      if (!id || id === a || id === b || id === c) continue;
      [a, b, c] = [id, a, b];
      const m = this.mass(id);
      if (m) yield m;
    }
  }
  /** Lawn or slab of a plot under the feet, or -Infinity. */
  floor(x: number, z: number) {
    let y = -Infinity;
    for (const m of this.over(x, z)) y = Math.max(y, m.floor(x, z));
    return y;
  }
  /** Metres of water where somebody stands in a pool. */
  deep(x: number, z: number) {
    return this.wet(x, z) ? DEEP : 0;
  }
  wet(x: number, z: number) {
    for (const m of this.over(x, z)) if (m.wet(x, z)) return true;
    return false;
  }
  /** The same place, or the nearest one with dry feet: nobody chats in the middle of the pool. */
  dry(x: number, z: number): [number, number] {
    if (!this.wet(x, z)) return [x, z];
    for (let r = 0.08; r < 1.2; r += 0.08)
      for (let k = 0; k < 12; k++) {
        const [X, Z] = [x + Math.sin(k * 0.5236) * r, z + Math.cos(k * 0.5236) * r];
        if (!this.wet(X, Z) && !this.solid(X, Z)) return [X, Z];
      }
    return [x, z];
  }
  /** Ground a body stands on: the land, or the slab of a plot. */
  ground(x: number, z: number) {
    return this.tread(x, z, STEP);
  }
  /** Height of `yRoad` over what is drawn there: a slab is felt where it is, and told the same way. */
  private tread(x: number, z: number, most: number) {
    const y = this.v.yRoad(x, z) - AIR,
      f = this.floor(x, z);
    return (f > y && f < y + most ? f : y) + AIR - this.deep(x, z) * M;
  }
  /** The same for anybody near the player, who may have gone up the steps of a town hall. */
  stairs(x: number, z: number) {
    const eye = this.v.pilot.cam.position;
    if (Math.hypot(x - eye.x, z - eye.z) > 9) return this.v.yRoad(x, z);
    this.patient = true;
    const y = this.tread(x, z, FLIGHT);
    this.patient = false;
    return y;
  }
  /** Roof or ground: what a helicopter lands on. */
  top(x: number, z: number) {
    let y = this.v.yRoad(x, z);
    for (const m of this.over(x, z)) y = Math.max(y, m.top(x, z));
    return y;
  }
  /** Lamp posts, traffic lights and signs within reach, looked for again now and then. */
  private poles: Pole[] = [];
  private round = [-99, -99, 0];
  private near(x: number, z: number) {
    const r = this.round,
      t = performance.now();
    if (Math.abs(x - r[0]) + Math.abs(z - r[1]) > 0.7 || t - r[2] > 1500) {
      this.poles = this.v.poles(x, z, 1.6);
      this.round = [x, z, t];
    }
    return this.poles;
  }
  /** The post standing within `r` of a point. */
  pole(x: number, z: number, r = 0.13 * M): Pole | null {
    for (const p of this.near(x, z)) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) return p;
    return null;
  }
  /** Fifty tons go over everything that stands on a pavement: the posts under this rectangle are thrown down. */
  mow(x: number, z: number, a: number, long: number, wide: number): Pole[] {
    const s = Math.sin(a),
      c = Math.cos(a),
      l = this.near(x, z).filter((p) => {
        const dx = p.x - x,
          dz = p.z - z;
        return Math.abs(dx * c - dz * s) < wide && Math.abs(dx * s + dz * c) < long;
      });
    for (const p of l) p.fell(Math.atan2(p.x - x, p.z - z));
    if (l.length) this.round[2] = 0;
    return l;
  }
  /** A wall, a trunk, a post or the edge of the map between the knees and `high` above the ground. */
  solid(x: number, z: number, high = 1.5 * M, posts = true): boolean {
    const X = Math.floor(x),
      Z = Math.floor(z);
    if (!inMap(X, Z) || x < 0.4 || z < 0.4 || x > MAP - 0.4 || z > MAP - 0.4) return true;
    const i = idx(X, Z),
      y = this.v.yRoad(x, z);
    for (const m of this.over(x, z)) if (m.floor(x, z) > y + STEP || m.hit(x, z, y + STEP, y + high)) return true;
    if (S.wall[i] && !S.road[i]) return true;
    return this.trunk(x, z, i) !== null || (posts && this.pole(x, z) !== null);
  }
  private trunk(x: number, z: number, i: number): [number, number] | null {
    if (S.road[i] || S.at[i]) return null;
    for (let k = 0, n = this.v.stems(i); k < n; k++) {
      const p = this.v.trunk(i, k);
      if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < (0.4 * M) ** 2) return p;
    }
    return null;
  }
  /** First wall on a ray of length 1. `thin`: a fence or a pane rather than a wall. */
  ray(o: V3, d: V3, far: number): { t: number; n: V3; id: number; thin: boolean } | null {
    let best: ReturnType<Solids['ray']> = null;
    const seen = new Set<number>(),
      flat = Math.hypot(d[0], d[2]),
      n = Math.max(1, Math.ceil((far * flat) / 0.4));
    for (let k = 0; k <= n; k++) {
      const t = (far * k) / n;
      if (best && t > best.t + 1) break;
      for (const [dx, dz] of AROUND) {
        const X = Math.floor(o[0] + d[0] * t + dx),
          Z = Math.floor(o[2] + d[2] * t + dz),
          id = inMap(X, Z) ? S.at[idx(X, Z)] : 0;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const m = this.mass(id),
          h: ReturnType<Mass['ray']> = m?.ray(o, d, best ? best.t : far) ?? null;
        if (!m || !h || (best && h.t >= best.t)) continue;
        const e = h.t + 0.85 * M,
          p = (q: number) => [o[0] + d[0] * q, o[1] + d[1] * q, o[2] + d[2] * q] as const,
          [ax, ay, az] = p(e);
        best = { ...h, id, thin: !m.hit(ax, az, ay, ay + 1e-4) && m.top(ax, az) < ay };
      }
    }
    return best;
  }
  /** First trunk on a ray. */
  stem(o: V3, d: V3, far: number): { t: number; n: V3 } | null {
    const flat = Math.hypot(d[0], d[2]);
    if (flat < 1e-6) return null;
    let best: { t: number; n: V3 } | null = null,
      last = -1;
    for (let t = 0; t <= far; t += 0.3 / flat) {
      const X = Math.floor(o[0] + d[0] * t),
        Z = Math.floor(o[2] + d[2] * t);
      if (!inMap(X, Z)) break;
      const i = idx(X, Z);
      if (i === last || !S.tree[i] || S.at[i] || S.road[i]) continue;
      last = i;
      for (let k = 0, n = this.v.stems(i); k < n; k++) {
        const [x, z] = this.v.trunk(i, k),
          u = ((x - o[0]) * d[0] + (z - o[2]) * d[2]) / flat ** 2,
          ex = o[0] + d[0] * u - x,
          ez = o[2] + d[2] * u - z,
          off = ex * ex + ez * ez,
          y = o[1] + d[1] * u;
        if (u < 0 || u > far || off > BARK * BARK || (best && u > best.t)) continue;
        if (y > this.v.yAt(x, z) + 0.34) continue;
        const e = Math.sqrt(BARK * BARK - off) / flat,
          at = Math.max(0, u - e);
        best = { t: at, n: [(o[0] + d[0] * at - x) / BARK, 0, (o[2] + d[2] * at - z) / BARK] };
      }
      if (best) break;
    }
    return best;
  }
}
/** Radius of an ordinary trunk. */
const BARK = 0.2 * M,
  AROUND = [
    [0, 0],
    [0.12, 0],
    [-0.12, 0],
    [0, 0.12],
    [0, -0.12],
  ] as const;
/** First face of a vehicle on a ray. */
export function bulkRay(b: Bulk, o: V3, d: V3, far: number): { t: number; n: V3; deep: number } | null {
  const s = Math.sin(b.a),
    c = Math.cos(b.a),
    x = o[0] - b.x,
    z = o[2] - b.z,
    h = b.tall / 2,
    p = [x * c - z * s, o[1] - b.y - h, x * s + z * c],
    v = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c],
    e = [b.wide, h, b.long];
  let t0 = -Infinity,
    t1 = Infinity,
    f = 0;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(v[a]) < 1e-9) {
      if (Math.abs(p[a]) > e[a]) return null;
      continue;
    }
    const u = (-Math.sign(v[a]) * e[a] - p[a]) / v[a];
    if (u > t0) [t0, f] = [u, a];
    t1 = Math.min(t1, (Math.sign(v[a]) * e[a] - p[a]) / v[a]);
  }
  if (t0 > t1 || t0 < 0 || t0 > far) return null;
  const g = -Math.sign(v[f]);
  return { t: t0, n: f === 1 ? [0, g, 0] : f === 0 ? [g * c, 0, -g * s] : [g * s, 0, g * c], deep: t1 - t0 };
}
