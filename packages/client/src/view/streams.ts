/**
 * Mountain streams: a thread of white water draped over the slopes, from the spring down to the river. Display only.
 * The course comes from the server with the names of the region; roads and roofs built since then hide it. Brooks run
 * into one another: the bed widens after every confluence. Each bed is cut into the ground, so that the water passes
 * under the streets through a small stone bridge. What blocks a stream makes a lake, see `rills.ts` on the server.
 */
import { idx, inMap, lift, MAP, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { shelf } from './cataract.ts';
import { finish, type Job } from './errands.ts';
import { PIT, uni } from './look.ts';
import type { Lane } from './ways.ts';

const STEP = 0.12,
  /** Points across the water. */
  ACROSS = [-1, -0.6, -0.2, 0.2, 0.6, 1],
  /** Points per cell of the surface that makes the beds and their banks. */
  FINE = 10,
  /** A bank is level with the grass at this part of its width; the ground is open a little less far. */
  RISE = 0.8,
  /** How far the grass hides the edge of the cut. */
  LAP = 0.1,
  SEA = (WATER - 0.45) * 0.34;
/** Deepest open cut, in cells. Below that the builders lay a pipe and put the earth back: no gorge through a town. */
const OPEN = 0.4,
  /** Shortest stretch in the open between two pipes, in cells. */
  GLIMPSE = 2,
  /** Points of a course within which the wall of a street does for the mouth of a pipe. */
  NEXT = 9;
/** Is this ground that somebody has worked on, next to a street or a house? A torrent in the wild keeps its gorge. */
function worked(x: number, z: number) {
  const [X, Z] = [Math.floor(x), Math.floor(z)];
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      if (!inMap(X + a, Z + b)) continue;
      const i = idx(X + a, Z + b);
      // A river plant lives on open water.
      if (S.road[i] || S.rail[i] || (S.at[i] && S.buildings.get(S.at[i])?.type !== 'hydro')) return true;
    }
  return false;
}
/** Which points of a course run in a pipe: `sink` is how far the water lies below the grass. */
export function piped(sink: readonly number[], step: number): boolean[] {
  const on = sink.map((d) => d > OPEN);
  let from = -1;
  for (let i = 0; i < on.length; i++) {
    if (!on[i]) continue;
    // Already a deep ditch since the last pipe: one and the same work.
    if (from >= 0 && i - from > 1 && (i - from) * step < GLIMPSE) on.fill(true, from, i);
    from = i;
  }
  return on;
}
const swing = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
/** A point every cell and a half, on a smooth curve: older regions only gave one every six cells. */
function resample(line: number[]): number[] {
  const p: T.Vector3[] = [];
  for (let i = 0; i < line.length; i += 2) p.push(new T.Vector3(line[i], 0, line[i + 1]));
  if (p.length < 3) return line;
  const c = new T.CatmullRomCurve3(p, false, 'centripetal');
  return c.getSpacedPoints(Math.max(3, Math.round(c.getLength() / 1.5))).flatMap((q) => [q.x, q.z]);
}
/** Where the water of a lake lies, below the step it fills up to. */
const still = (step: number) => lift(step - 0.35);
/** Room a stream wants between its line and a wall, in cells. */
const ROOM = 0.34;
/** How far the nearest building is from a point, up to one cell; 0 inside. */
export function spare(x: number, z: number): number {
  let far = 1;
  const [X, Z] = [Math.floor(x), Math.floor(z)];
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      if (!inMap(X + a, Z + b) || !S.at[idx(X + a, Z + b)]) continue;
      const [u, v] = [Math.max(X + a - x, x - X - a - 1, 0), Math.max(Z + b - z, z - Z - b - 1, 0)];
      far = Math.min(far, Math.hypot(u, v));
    }
  return far;
}
/** Moves a point out of any building, and `room` away from its walls. */
function clear(p: T.Vector3, room: number) {
  const [X, Z] = [Math.floor(p.x), Math.floor(p.z)],
    full = (a: number, b: number) => inMap(X + a, Z + b) && S.at[idx(X + a, Z + b)] > 0;
  if (full(0, 0)) {
    // Inside: out by the nearest side that is free.
    const [u, v] = [p.x - X, p.z - Z],
      [way] = (
        [
          [u, -1, 0],
          [1 - u, 1, 0],
          [v, 0, -1],
          [1 - v, 0, 1],
        ] as const
      )
        .filter(([, a, b]) => !full(a, b))
        .sort((a, b) => a[0] - b[0]);
    if (!way) return;
    p.x += way[1] * (way[0] + 0.01);
    p.z += way[2] * (way[0] + 0.01);
    return clear(p, room);
  }
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    if (!full(a, b)) continue;
    const u = a ? p.x - (X + (a > 0 ? 1 : 0)) : 0,
      v = b ? p.z - (Z + (b > 0 ? 1 : 0)) : 0,
      d = Math.hypot(u, v);
    if (d >= room) continue;
    const k = (room - d) / (d || 1);
    p.x += (d ? u : -a) * k;
    p.z += (d ? v : -b) * k;
  }
}
/** What was worked out for a point of a course, before anything is drawn. */
interface Spot {
  /** How white it runs: its slope, without jumps. */
  foam: number;
  /** Width of its banks. */
  wide: number;
  level: number;
  w: number;
  fall: number;
  left: number;
  /** How far the water lies below the grass. */
  sink: number;
  /** In a pipe, under the ground. */
  pipe?: boolean;
  top(x: number, z: number): number;
}
/** A point of the surface that makes beds and banks: distance to the water over the width of the bank, height, opacity. */
interface Bank {
  /** How far it is from the water's edge, and the step that brings a point close to it right onto it. */
  d: number;
  dx: number;
  dz: number;
  u: number;
  v: number;
  shown: number;
}
/** How far a point is from the water of the other streams around: negative in it. `mine`: the course asking. */
class Shores {
  private cells = new Map<number, [Course, number][]>();
  constructor(private spots: Map<Course, Spot[]>) {
    for (const [c, l] of spots)
      l.forEach((q, i) => {
        if (q.left <= 0.1) return;
        const k = Math.floor(c.pts[i].z) * MAP + Math.floor(c.pts[i].x),
          at = this.cells.get(k);
        if (at) at.push([c, i]);
        else this.cells.set(k, [[c, i]]);
      });
  }
  /** Points of the others around a place: none for most of the way. */
  near(mine: Course, x: number, z: number) {
    const l: [Course, number][] = [];
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++)
        for (const q of this.cells.get((Math.floor(z) + b) * MAP + Math.floor(x) + a) ?? [])
          if (q[0] !== mine) l.push(q);
    return l;
  }
  off(l: readonly [Course, number][], x: number, z: number): number {
    let far = 9;
    for (const [c, i] of l) {
      const a = c.pts[i],
        b = c.pts[Math.min(c.pts.length - 1, i + 1)],
        [ux, uz] = [b.x - a.x, b.z - a.z],
        t = Math.min(1, Math.max(0, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz || 1)));
      far = Math.min(far, Math.hypot(x - a.x - ux * t, z - a.z - uz * t) - this.spots.get(c)![i].w);
    }
    return far;
  }
}
/** One course as drawn, and where its water goes. */
interface Course {
  pts: T.Vector3[];
  seed: number;
  /** Stream it runs into, and the point of it where they meet. None: a river, a lake or the sea. */
  into?: Course;
  meet: number;
  /** Water brought by others, by point. */
  fed: Map<number, number>;
  /** Level of what comes in, by point: it lies at least as low there. */
  caps: Map<number, number>;
}
/** What the slopes give on the way: one measure for the spring, one more every fourteen cells. */
const seep = (points: number) => 1 + (points * STEP) / 14;
/** Water at the end of a course, tributaries included. */
export const total = (c: Pick<Course, 'pts' | 'fed'>) =>
  seep(c.pts.length - 1) + [...c.fed.values()].reduce((s, v) => s + v, 0);
/** Half the width of a bed that carries so much water. */
export const breadth = (flow: number) => Math.min(0.5, 0.055 + 0.105 * Math.sqrt(Math.max(0, flow - 0.95)));
/** How deep a bed is cut, and how wide its banks are, for half a width of water. */
const depth = (w: number) => 0.075 + w * 0.12,
  bank = (w: number) => 0.075 + w * 0.42;
/** What a stream asks of the streets, see `Ways`. */
export interface Streets {
  over(x: number, z: number): { lane: Lane; out: number; side: number } | null;
  gape(beds: Uint8Array): void;
}
/** Stones of a bridge: a mould of plain triangles. */
class Stones {
  p: number[] = [];
  c: number[] = [];
  constructor(
    private x: number,
    private y: number,
    private z: number,
    /** Along the street, and away from it. */
    private a: [number, number],
    private o: [number, number],
    into?: Stones,
  ) {
    if (into) [this.p, this.c] = [into.p, into.c];
  }
  /** A point: along the wall, up, out of it. */
  private at(u: number, v: number, q: number) {
    return [this.x + this.a[0] * u + this.o[0] * q, this.y + v, this.z + this.a[1] * u + this.o[1] * q];
  }
  face(l: [number, number, number][], k: T.Color) {
    for (let i = 2; i < l.length; i++)
      for (const [u, v, q] of [l[0], l[i - 1], l[i]]) {
        this.p.push(...this.at(u, v, q));
        this.c.push(k.r, k.g, k.b);
      }
  }
  /** A block between two heights: front, top, back and both ends. */
  block(u0: number, u1: number, v0: number, v1: number, q0: number, q1: number, k: T.Color) {
    this.face(
      [
        [u0, v0, q1],
        [u1, v0, q1],
        [u1, v1, q1],
        [u0, v1, q1],
      ],
      k,
    );
    this.face(
      [
        [u0, v1, q1],
        [u1, v1, q1],
        [u1, v1, q0],
        [u0, v1, q0],
      ],
      k,
    );
    this.face(
      [
        [u1, v0, q0],
        [u0, v0, q0],
        [u0, v1, q0],
        [u1, v1, q0],
      ],
      k,
    );
    this.face(
      [
        [u1, v0, q1],
        [u1, v0, q0],
        [u1, v1, q0],
        [u1, v1, q1],
      ],
      k,
    );
    this.face(
      [
        [u0, v0, q0],
        [u0, v0, q1],
        [u0, v1, q1],
        [u0, v1, q0],
      ],
      k,
    );
  }
}
const ROCK = ['#9c9384', '#a89f8f', '#8f8778'].map((c) => new T.Color(c)),
  COPING = new T.Color('#c4bcab'),
  DARK = new T.Color('#0d0f0e');
export class Streams {
  private mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  /** Small bridges, one face on each side of a street. */
  private stone = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  private beds = new Uint8Array((MAP * PIT) ** 2);
  /** Bridges drawn, for the tests and the curious. */
  bridges = 0;
  /** Every stream as it is drawn: its line, its level, half its width. */
  private runs: { pts: T.Vector3[]; y: number[]; w: number[] }[] = [];
  private ponds = new Map<number, number>();
  /** What water must never do: cross a building, or run uphill. Lengths in cells, and the places where it happens. */
  audit() {
    const walls: string[] = [],
      climbs: string[] = [];
    let far = 0;
    for (const { pts, y, w } of this.runs) {
      let low = 99;
      pts.forEach((p, i) => {
        const c = idx(Math.floor(p.x), Math.floor(p.z));
        // Under a lake or the sea there is nothing to see.
        if (!inMap(Math.floor(p.x), Math.floor(p.z)) || this.ponds.has(c) || y[i] < SEA + 0.05) {
          low = 99;
          return;
        }
        far += STEP;
        const b = pts[Math.min(pts.length - 1, i + 1)],
          a = pts[Math.max(0, i - 1)],
          l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        if (
          [-1, 0, 1].some((s) => {
            const [X, Z] = [p.x - ((b.z - a.z) / l) * s * w[i], p.z + ((b.x - a.x) / l) * s * w[i]].map(Math.floor);
            return inMap(X, Z) && S.at[idx(X, Z)];
          })
        )
          walls.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}`);
        if (y[i] > low + 0.02) climbs.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}:${(y[i] - low).toFixed(2)}`);
        low = Math.min(low, y[i]);
      });
    }
    return { far: Math.round(far), walls, climbs };
  }
  /** Quarters of a cell with water in them. */
  private water = new Set<number>();
  /** Water that somebody else draws. */
  soak = (x: number, z: number) => {
    this.water.add(Math.floor(z * 4) * MAP * 4 + Math.floor(x * 4));
  };
  /** Does water run here? Nothing takes root in it. */
  wet(x: number, z: number) {
    return this.water.has(Math.floor(z * 4) * MAP * 4 + Math.floor(x * 4));
  }
  /** Beds and banks. */
  private earth: T.Mesh<T.BufferGeometry, T.Material>;
  /** `soil`: what the ground is made of, see `banked`. */
  constructor(scene: T.Scene, soil: T.Material) {
    this.earth = new T.Mesh(new T.BufferGeometry(), soil);
    this.earth.frustumCulled = false;
    this.earth.receiveShadow = true;
    this.earth.renderOrder = 0.5;
    this.mesh = new T.Mesh(
      new T.BufferGeometry(),
      new T.ShaderMaterial({
        uniforms: { uNoise: uni.noise, uTime: uni.time, uNight: uni.night, uSnow: uni.snow },
        vertexShader: `attribute vec4 run; varying vec4 vR; varying vec2 vW;
void main() { vR = run; vW = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        // x: across, -1 to 1. y: distance run. z: steepness. w: what is left of it, once in the sea.
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uNight, uSnow; varying vec4 vR; varying vec2 vW;
void main() {
  float dim = mix(1.0, 0.35, uNight);
  // Still water of a lake.
  if (vR.w > 1.5) {
    float s = texture2D(uNoise, vW * 0.09 + uTime * 0.006).r * 0.6 + texture2D(uNoise, vW * 0.27 - uTime * 0.011).r * 0.4;
    vec3 k = mix(vec3(0.028, 0.125, 0.125), vec3(0.07, 0.19, 0.165), smoothstep(0.35, 0.7, s)) * dim;
    k = mix(k, vec3(0.8, 0.9, 0.96) * dim, uSnow * 0.7);
    gl_FragColor = vec4(k, 0.95);
    #include <colorspace_fragment>
    return;
  }
  float n = texture2D(uNoise, vec2(vR.x * 0.03, vR.y * 0.045 - uTime * (0.05 + vR.z * 0.05))).r;
  float m = texture2D(uNoise, vec2(vR.x * 0.07 + 0.4, vR.y * 0.13 - uTime * 0.13)).r;
  // Falling water comes apart in threads, some of them faster than others.
  float threads = smoothstep(0.3, 0.7, texture2D(uNoise, vec2(vR.x * 0.34, vR.y * 0.02 - uTime * 0.11)).g * 0.6 + texture2D(uNoise, vec2(vR.x * 0.15 + 0.3, vR.y * 0.035 - uTime * 0.07)).r * 0.4);
  float foam = smoothstep(0.62 - vR.z * 0.35, 0.8 - vR.z * 0.3, n * 0.6 + m * 0.4 + 0.12) * smoothstep(0.35, 1.0, vR.w) * (0.14 + 0.86 * smoothstep(0.05, 0.6, vR.z));
  // Stones of a stream are dark while they are wet.
  // Water in the middle, then wet pebbles, then nothing: the bank is never a straight line.
  float e = abs(vR.x) + (texture2D(uNoise, vec2(vR.x * 0.05 + 0.7, vR.y * 0.09)).r - 0.5) * 0.7, wet = smoothstep(0.96, 0.8, e), a = vR.w * vR.w;
  vec3 c = mix(mix(vec3(0.028, 0.12, 0.115), vec3(0.075, 0.17, 0.13), smoothstep(0.1, 0.75, e)) * (0.8 + n * 0.5), vec3(0.72, 0.82, 0.83), foam * mix(1.0, 0.42 + threads * 0.75, vR.z)) * mix(1.0, 0.35, uNight);
  float peb = texture2D(uNoise, vW * 2.3).r; c = mix(mix(vec3(0.10, 0.088, 0.066), vec3(0.27, 0.245, 0.20), smoothstep(0.35, 0.72, peb)) * mix(1.0, 0.35, uNight), c, max(wet, 1.0 - vR.w));
  // In deep winter, half of it is ice.
  c = mix(c, vec3(0.8, 0.9, 0.96) * mix(1.0, 0.4, uNight), uSnow * 0.55);
  gl_FragColor = vec4(c, a * mix(0.75, 0.94, wet));
  #include <colorspace_fragment>
}`,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.stone.castShadow = this.stone.receiveShadow = true;
    this.stone.frustumCulled = false;
    scene.add(this.earth, this.mesh, this.stone);
  }
  /** Rebuilt at once, for whoever needs the result right now. */
  build(ground: (x: number, z: number) => number, ways?: Streets) {
    finish(this.dig(ground, ways));
  }
  /** What is being dug. The old streams stay until the new ones are all there. */
  private work = this.site();
  private site() {
    return { water: new Set<number>(), beds: new Uint8Array(this.beds.length), bridges: 0 };
  }
  /** Rebuilt when the ground or the streets change, a few milliseconds at a time. */
  *dig(ground: (x: number, z: number) => number, ways?: Streets): Job {
    const mine = this.site(),
      runs: typeof this.runs = [];
    // Two of these jobs may take turns: each goes on with its own digging.
    this.work = mine;
    const pos: number[] = [],
      run: number[] = [],
      ix: number[] = [],
      land = new Map<number, Bank>();
    const stones = new Stones(0, 0, 0, [1, 0], [0, 1]);
    const ponds = new Map(S.places.flatMap((p) => (p.pools ?? []).flatMap(([l, ...i]) => i.map((q) => [q, still(l)]))));
    const all: Course[] = [],
      raw: number[][] = [];
    for (const place of S.places) {
      if (!place.line || place.line.length < 4) continue;
      // The server draws the oldest first: a tributary always finds the bed it ends in already there.
      const [ex, ez] = place.line.slice(-2),
        host = raw.findIndex((l) => l.some((v, k) => !(k & 1) && Math.hypot(v - ex, l[k + 1] - ez) < 0.05)),
        into = host < 0 ? undefined : all[host];
      const line = resample(place.line),
        m = line.length / 2,
        seed = line[0] * 7 + line[1] * 13,
        knots: T.Vector3[] = [];
      let turn = seed;
      // The course of the server goes from cell to cell. Water does not: it dodges every boulder, less so where it falls.
      for (let i = 0; i < m; i++) {
        const x = line[i * 2] + 0.5,
          z = line[i * 2 + 1] + 0.5,
          e = Math.min(m - 1, i + 1),
          o = Math.max(0, i - 1),
          dx = line[e * 2] - line[o * 2],
          dz = line[e * 2 + 1] - line[o * 2 + 1],
          l = Math.hypot(dx, dz) || 1,
          fall =
            Math.abs(
              ground(line[o * 2] + 0.5, line[o * 2 + 1] + 0.5) - ground(line[e * 2] + 0.5, line[e * 2 + 1] + 0.5),
            ) / l,
          flat = 1 - Math.min(1, fall / 0.45),
          ends = Math.min(1, i / 2, (m - 1 - i) / 2);
        turn += 1.1 + swing(seed + i * 3.7) * 1.2;
        const want = Math.sin(turn) * (0.22 + flat * 0.26) * ends;
        // Between here and there, water takes the lowest way.
        let s = 0,
          low = 1e9;
        for (const q of [0, 0.25, 0.6, 1, 1.35]) {
          const [u, v] = [x - (dz / l) * want * q, z + (dx / l) * want * q],
            h = ground(u, v) - q * 0.02;
          // Never up the side of its valley, nor into somebody's garden.
          if (h < low && (!q || spare(u, v) > ROOM)) {
            low = h;
            s = want * q;
          }
        }
        knots.push(new T.Vector3(x - (dz / l) * s, 0, z + (dx / l) * s));
      }
      let meet = 0;
      if (into) {
        // The last step goes to the water as it is drawn, not as it was planned.
        const end = knots[m - 1];
        into.pts.forEach((p, i) => {
          if (p.distanceToSquared(end) < into.pts[meet].distanceToSquared(end)) meet = i;
        });
        knots[m - 1] = into.pts[meet].clone();
      }
      // It runs on under the sea for a while, fanning out.
      const [k0, k1] = [knots[m - 2], knots[m - 1]];
      if (!into && k0 && k1) knots.push(k1.clone().addScaledVector(k1.clone().sub(k0).normalize(), 1.6));
      const curve = new T.CatmullRomCurve3(knots, false, 'centripetal'),
        n = Math.max(2, Math.ceil(curve.getLength() / STEP)),
        pts = curve.getSpacedPoints(n);
      // A curve cuts the corners its cells go around.
      for (let t = 0; t < 3 && pts.some((p) => spare(p.x, p.z) < 0.24); t++) {
        for (const p of pts) clear(p, 0.26);
        const was = pts.map((p) => p.clone());
        if (t < 2)
          for (let i = 1; i < n; i++)
            pts[i].lerpVectors(was[i - 1], was[i + 1], 0.5).lerp(was[i], spare(was[i].x, was[i].z) < 0.5 ? 0.4 : 1);
      }
      raw.push(place.line);
      all.push({ pts, seed, into, meet, fed: new Map(), caps: new Map() });
      yield;
    }
    // Downstream, every bed knows what it carries.
    for (let i = all.length - 1; i >= 0; i--) {
      const c = all[i];
      if (!c.into) continue;
      c.into.fed.set(c.meet, (c.into.fed.get(c.meet) ?? 0) + total(c));
      let low = 99;
      c.pts.forEach((p, k) => {
        const y = ground(p.x, p.z);
        low = y < SEA + 0.03 ? 99 : Math.min(low, y - 0.09, c.caps.get(k) ?? 99);
      });
      c.into.caps.set(c.meet, Math.min(c.into.caps.get(c.meet) ?? 99, low));
    }
    // Water as it is drawn, for those that end in it.
    const drawn = new Map<Course, { y: number[]; w: number[] }>(),
      spots = new Map<Course, Spot[]>();
    for (const course of all) {
      const { pts, seed, into, meet, fed } = course,
        n = pts.length - 1,
        ys: number[] = [],
        ws: number[] = [];
      const l0: Spot[] = [];
      drawn.set(course, { y: ys, w: ws });
      spots.set(course, l0);
      runs.push({ pts, y: ys, w: ws });
      // Between two walls the bed gets narrower, little by little.
      const tight = pts.map((p) => Math.max(0.04, spare(p.x, p.z) * 0.66 - 0.05));
      for (let i = 1; i <= n; i++) tight[i] = Math.min(tight[i], tight[i - 1] + STEP * 0.3);
      for (let i = n; i > 0; i--) tight[i - 1] = Math.min(tight[i - 1], tight[i] + STEP * 0.3);
      // A bed that goes down to meet a lower water does so on a slope, never by a step.
      const lids = pts.map((_, i) => course.caps.get(i) ?? 99);
      for (let i = n; i > 0; i--) lids[i - 1] = Math.min(lids[i - 1], lids[i] + STEP * 0.6);
      let /** Lowest the water has been: it never climbs back. */
        low = 99,
        out = 0,
        flow = 0,
        got = 0,
        /** Distance run on the shelf of a great fall: from there on, see `cataract.ts`. */
        calm = 0;
      // Where it ends in another stream, it dies away over half the width of that one.
      const host = into && drawn.get(into),
        lap = host ? (host.w[meet] ?? 0.06) : 0;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(n, i + 1)],
          l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
          X = Math.floor(p.x),
          Y = Math.floor(p.z),
          c = idx(X, Y),
          y = ground(p.x, p.z);
        // Distance run since it met the sea or the river. Out of a pond, it is a stream again.
        if (y < SEA + 0.03) out += STEP;
        else out = Math.max(0, out - STEP * 3);
        const broad = calm > 0.9 ? undefined : shelf(p.x, p.z, ground);
        if (broad !== undefined || calm) calm += STEP;
        const toEnd = (n - i) * STEP,
          left = Math.min(1 - out / 1.9, into ? toEnd / lap + 0.02 : 1, 1 - calm / 0.9);
        got += fed.get(i) ?? 0;
        // The bed opens little by little after a confluence.
        flow += (got - flow) * 0.06;
        const fall = Math.min(1, Math.max(0, ground(a.x, a.z) - ground(b.x, b.z)) / l / 0.7),
          // The first steps are a trickle; it swells with every brook it meets, and opens at its mouth.
          mouth = into ? 0 : Math.max(0, 1 - (Math.max(0, n - i - 1.6 / STEP) * STEP) / 2.5),
          w = Math.min(
            tight[i],
            breadth(seep(i) + flow) * (0.85 + Math.sin(i * STEP * 1.72 + seed) * 0.16) * (1 + mouth * 0.75 + out * 0.5),
          ),
          // A spring starts level with the grass, and so does a mouth with the sea.
          deep = depth(w) * Math.min(1, (i * STEP) / 0.7) * Math.min(1, Math.max(0, (y - SEA - 0.05) / 0.22)),
          e = 0.09 * fall,
          // Over a steep bank the ground bulges between two samples: whatever lies on it rides on the highest one around.
          top = (x: number, z: number) =>
            fall < 0.15
              ? ground(x, z)
              : Math.max(ground(x, z), ground(x - e, z), ground(x + e, z), ground(x, z - e), ground(x, z + e)),
          pond = ponds.get(c);
        let level = deep > 0.045 ? y - deep : Math.max(SEA + 0.008, top(p.x, p.z) + 0.03 + fall * 0.05);
        // Water never climbs: through a bump, or a bank thrown up for a street, it cuts a deeper bed.
        if (y < SEA + 0.03) low = 99;
        else if (pond !== undefined) low = Math.max(level, pond);
        else low = level = Math.max(SEA + 0.008, Math.min(level, low, lids[i]));
        if (host && toEnd < lap + 0.9) {
          const t = Math.min(1, (lap + 0.9 - toEnd) / 0.9),
            to = host.y[meet] ?? level;
          level = level * (1 - t) + (to + 0.004) * t;
        }
        // Just under the broad water it runs into.
        if (broad !== undefined && broad > SEA) low = level = Math.min(level, broad - 0.006);
        ys.push(level);
        ws.push(w);
        // A deep cut has longer sides: earth does not stand upright.
        const side = bank(w),
          room = Math.max(0, spare(p.x, p.z) - w - side),
          wide = side + Math.min(0.28, room, Math.max(0, y - level - depth(w)) * 0.9);
        l0.push({
          // White where it falls, darker in the pools between.
          foam: fall * (into ? Math.min(1, toEnd / 0.9) : 1),
          level,
          w,
          wide,
          fall,
          left,
          sink: y - level,
          top,
        });
      });
      this.leap(l0, ys, seed);
      const pipes = piped(
        l0.map((q, i) => (worked(pts[i].x, pts[i].z) ? q.sink : 0)),
        STEP,
      );
      // A pipe that would end a few steps from a street ends at the wall of that street: one bridge, not two walls.
      for (let i = 1; i <= n; i++) {
        if (pipes[i] === pipes[i - 1]) continue;
        const way = pipes[i] ? 1 : -1,
          from = pipes[i] ? i : i - 1;
        for (let k = 0; k < NEXT; k++) {
          const p = pts[from + k * way],
            on = p && pipes[from + k * way] && ways?.over(p.x, p.z);
          if (!p || !pipes[from + k * way]) break;
          if (!on || on.out >= 0) continue;
          for (let q = 0; q < k; q++) pipes[from + q * way] = false;
          break;
        }
        if (way > 0) while (i < n && pipes[i + 1]) i++;
      }
      pipes.forEach((on, i) => {
        if (on) Object.assign(l0[i], { left: 0, pipe: true });
      });
      yield;
    }
    for (const line of spots.values()) {
      for (let i = 1; i < line.length; i++) line[i].foam = line[i - 1].foam * 0.85 + line[i].foam * 0.15;
      for (let i = line.length - 1; i > 0; i--) line[i - 1].foam = line[i].foam * 0.85 + line[i - 1].foam * 0.15;
    }
    // Every bed is known: banks are drawn by how far the closest water is, whoever it belongs to. Two streams that meet
    // share one shore, and the tongue of land between them tapers off.
    const shores = new Shores(spots);
    for (const course of all) {
      this.work = mine;
      const { pts } = course,
        here = spots.get(course)!,
        n = pts.length - 1;
      let was = -1,
        before: { out: number; lane: Lane; side: number } | null = null;
      for (const [i, p] of pts.entries()) {
        if (i % 40 === 39) {
          yield;
          this.work = mine;
        }
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(n, i + 1)],
          l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
          X = Math.floor(p.x),
          Y = Math.floor(p.z),
          c = idx(X, Y),
          { level, w, wide, fall, foam, left, sink, top } = here[i],
          sunk = sink > 0.045;
        const on = inMap(X, Y) && !S.at[c] ? (ways?.over(p.x, p.z) ?? null) : null;
        const last = here[i - 1];
        if (i > 1 && inMap(X, Y) && !!last.pipe !== !!here[i].pipe) {
          // The mouth of the pipe, in a wall of stone across the ditch.
          const open = last.pipe ? here[i] : last,
            [dx, dz] = [(b.x - a.x) / l, (b.z - a.z) / l];
          // Against a street there is no room for it: the wall of that street is enough.
          if (open.left > 0.3 && !(on && on.out < 0.5))
            this.arch(stones, p, { dx: -dz, dz: dx, rough: true }, last.pipe ? -1 : 1, [dx, dz], open, ground);
        } else if (on && before && i > 1 && on.out < 0 !== before.out < 0 && sunk && !here[i].pipe) {
          const lies = on.out < 0 ? before : on,
            t = before.out / (before.out - on.out || 1),
            at = new T.Vector3().lerpVectors(pts[i - 1], p, t);
          if (Math.abs(before.out - on.out) < 0.3)
            this.arch(stones, at, lies.lane, lies.side, [(b.x - a.x) / l, (b.z - a.z) / l], here[i], ground);
        }
        before = on;
        if (!inMap(X, Y) || S.at[c] || left <= 0) {
          was = -1;
          continue;
        }
        const others = shores.near(course, p.x, p.z);
        if (sunk && left > 0.5 && i) {
          const o = here[i - 1];
          // A little past the top of the bank, or the ground would show through between two points of a steep one.
          const half = (w: number, wide: number) => w + Math.min(wide * 0.96, wide * RISE + 0.055);
          this.open(pts[i - 1], p, Math.min(half(w, wide), half(o.w, o.wide)));
        }
        if (i) {
          const fell = i > 1 && here[i - 2].level - here[i - 1].level > 0.03;
          this.shore(land, pts[i - 1], p, here[i - 1], here[i], ways, fell);
        }
        const k = pos.length / 3;
        for (const side of ACROSS) {
          // The water runs a little way under its banks.
          const far = w * side * (sunk ? 1.05 : 1),
            x = p.x - ((b.z - a.z) / l) * far,
            z = p.z + ((b.x - a.x) / l) * far,
            off = others.length ? shores.off(others, x, z) : 9;
          pos.push(x, sunk ? level : Math.max(SEA + 0.008, top(x, z) + 0.03 + fall * 0.05), z);
          const o = inMap(Math.floor(x), Math.floor(z)) ? idx(Math.floor(x), Math.floor(z)) : c;
          // No pebbles across a confluence: the edge of one is the middle of the other.
          run.push(
            side * (off < 0 ? 1 - 0.6 * Math.min(1, -off / 0.05) : 1),
            i * STEP,
            foam,
            S.at[o] ? 0 : Math.min(1, left * 1.3),
          );
          mine.water.add(Math.floor(z * 4) * MAP * 4 + Math.floor(x * 4));
        }
        if (was >= 0)
          for (let o = 0; o < ACROSS.length - 1; o++)
            ix.push(was + o, was + o + 1, k + o, k + o, was + o + 1, k + o + 1);
        was = k;
      }
    }
    const earth = yield* this.banks(land, ground);
    this.work = mine;
    this.lakes(pos, run, ix);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(stones.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(stones.c, 3));
    g.computeVertexNormals();
    yield;
    const q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    q.setAttribute('run', new T.Float32BufferAttribute(run, 4));
    q.setIndex(ix);
    this.mesh.material.side = T.DoubleSide;
    // Everything at once from here on: nobody sees a bed without its water.
    for (const [m, n] of [
      [this.earth, earth],
      [this.stone, g],
      [this.mesh, q],
    ] as [T.Mesh, T.BufferGeometry][]) {
      m.geometry.dispose();
      m.geometry = n;
    }
    this.water = mine.water;
    this.beds = mine.beds;
    this.bridges = mine.bridges;
    this.runs = runs;
    this.ponds = ponds;
    ways?.gape(this.beds);
  }
  /**
   * A torrent does not slide down its slope: it falls from pool to pool. Wherever it is steep, the water stays level for
   * a few steps, held by the stones at the end of its pool, then drops all at once.
   */
  private leap(line: Spot[], ys: number[], seed: number) {
    for (let i = 3; i < line.length - 3; ) {
      const slope = (line[i - 1].level - line[Math.min(line.length - 1, i + 3)].level) / (4 * STEP);
      if (slope < 0.22 || line[i].sink < 0.045 || line[i].left < 1) {
        i++;
        continue;
      }
      // The steeper, the shorter the pools: none is dug deeper than the banks can hold.
      const n = Math.max(3, Math.min(9, Math.round((0.11 + swing(seed + i * 1.7) * 0.13) / slope / STEP))),
        end = Math.min(line.length - 3, i + n);
      if (line.slice(i, end + 1).some((q) => q.left < 1 || q.sink < 0.045)) {
        i++;
        continue;
      }
      const low = line[end].level;
      for (let k = i; k < end; k++) {
        const q = line[k],
          level = Math.min(q.level, low + (end - k) * 0.004),
          cut = q.level - level;
        q.level = ys[k] = level;
        q.sink += cut;
        q.wide = Math.min(q.wide + cut * 0.45, 0.62);
        q.foam *= k === i ? 1.5 : k === i + 1 ? 1 : 0.45;
      }
      i = end;
    }
  }
  /**
   * The bed and the banks between two points of a stream, on a fine grid that every stream shares: where two of them meet
   * the lowest wins, and there is no seam, no hole and no bank across the water.
   */
  private shore(land: Map<number, Bank>, a: T.Vector3, b: T.Vector3, p: Spot, q: Spot, ways?: Streets, fell = false) {
    if (Math.max(p.sink, q.sink) < 0.03 || Math.max(p.left, q.left) <= 0.1) return;
    const reach = Math.max(p.w + p.wide, q.w + q.wide) + LAP + 1 / FINE,
      [ux, uz] = [b.x - a.x, b.z - a.z],
      l = ux * ux + uz * uz || 1,
      lo = (v: number) => Math.max(0, Math.floor((v - reach) * FINE)),
      hi = (v: number) => Math.min(MAP * FINE, Math.ceil((v + reach) * FINE)),
      row = MAP * FINE + 1;
    for (let j = lo(Math.min(a.z, b.z)); j <= hi(Math.max(a.z, b.z)); j++)
      for (let i = lo(Math.min(a.x, b.x)); i <= hi(Math.max(a.x, b.x)); i++) {
        const [x, z] = [i / FINE, j / FINE],
          along = ((x - a.x) * ux + (z - a.z) * uz) / l,
          t = Math.min(1, Math.max(0, along)),
          mix = (u: number, v: number) => u + (v - u) * t,
          wide = mix(p.wide, q.wide),
          [ox, oz] = [x - a.x - ux * t, z - a.z - uz * t],
          off = Math.hypot(ox, oz) || 1,
          real = off - mix(p.w, q.w),
          // The grid follows the water's edge: cut square by square, it would be a saw.
          near = Math.abs(real) < 0.52 / FINE,
          // The bank rises from there on: no step between a point that has moved and the next one.
          d = near
            ? 0
            : real < 0 || real > wide
              ? real
              : ((real - 0.52 / FINE) * wide) / Math.max(0.01, wide - 0.52 / FINE);
        // Below a step, nothing is dug under the pool that ends there.
        if (d > wide + LAP || (fell && along < 0)) continue;
        const X = Math.min(MAP - 1, Math.floor(x)),
          Z = Math.min(MAP - 1, Math.floor(z)),
          level = mix(p.level, q.level),
          on = ways?.over(x, z),
          // Not over the sea, nor over the street above.
          grass = Math.max(SEA + 0.006, p.top(x, z) + 0.02 + p.fall * 0.03) - (on && on.out < 0.06 ? 0.04 : 0),
          v =
            d < 0
              ? level - Math.min(0.03, -d * 0.5) - p.fall * 0.02
              : // Steep at the foot, rounded at the top, as rain leaves it.
                level + (grass - level) * (1 - (1 - Math.min(1, d / wide / RISE)) ** 1.8),
          // A bed that comes up to the grass loses its banks little by little.
          cut = Math.min(1, Math.max(0, (mix(p.sink, q.sink) - 0.03) / 0.03)),
          shown = S.at[idx(X, Z)] ? 0 : cut * Math.min(1, mix(p.left, q.left) * 1.3),
          u = d < wide ? Math.max(0, d / wide) : 1 + (d - wide) / LAP,
          k = j * row + i,
          was = land.get(k);
        if (d < wide) this.work.water.add(Math.floor(z * 4) * MAP * 4 + Math.floor(x * 4));
        const snap = near ? { d: real, dx: (-ox / off) * real, dz: (-oz / off) * real } : { d: real, dx: 0, dz: 0 };
        if (!was) land.set(k, { u, v, shown, ...snap });
        else {
          if (real < was.d) Object.assign(was, snap);
          was.u = Math.min(was.u, u);
          was.v = Math.min(was.v, v);
          was.shown = Math.max(was.shown, shown);
        }
      }
  }
  /** Rain has worn the banks: where the water drops from one pool to the next, the earth beside it keeps no step. */
  private erode(land: Map<number, Bank>) {
    const row = MAP * FINE + 1;
    for (let pass = 0; pass < 3; pass++) {
      const next: [Bank, number][] = [];
      for (const [k, q] of land) {
        // Its top stays level with the grass, or the ground would show from below.
        const soft = 0.55 * Math.min(1, (0.78 - q.u) / 0.25);
        if (q.d < 0.52 / FINE || soft <= 0) continue;
        let [sum, n] = [0, 0];
        for (const o of [k - 1, k + 1, k - row, k + row]) {
          const v = land.get(o)?.v;
          if (v === undefined) continue;
          sum += v;
          n++;
        }
        if (n > 2) next.push([q, q.v * (1 - soft) + (sum / n) * soft]);
      }
      for (const [q, v] of next) q.v = v;
    }
  }
  /** Draws that surface. */
  private *banks(
    land: Map<number, Bank>,
    ground: (x: number, z: number) => number,
  ): Generator<void, T.BufferGeometry, void> {
    this.erode(land);
    const row = MAP * FINE + 1,
      pos: number[] = [],
      uv: number[] = [],
      bank: number[] = [],
      ix: number[] = [],
      made = new Map<number, number>(),
      point = (k: number) => {
        const old = made.get(k);
        if (old !== undefined) return old;
        const q = land.get(k),
          [x, z] = [(k % row) / FINE + (q?.dx ?? 0), Math.floor(k / row) / FINE + (q?.dz ?? 0)],
          n = pos.length / 3;
        pos.push(x, q ? q.v : Math.max(SEA + 0.006, ground(x, z) + 0.012), z);
        uv.push(x / MAP, z / MAP);
        bank.push(q ? q.u : 2, q?.shown ?? 0);
        made.set(k, n);
        return n;
      };
    let done = 0;
    for (const k of land.keys()) {
      if (++done % 1500 === 0) yield;
      for (const o of [k, k - 1, k - row, k - row - 1]) {
        // Each square once: by the first of its corners that is known.
        const four = [o, o + 1, o + row, o + row + 1];
        if (o < 0 || o % row === row - 1 || four.find((c) => land.has(c)) !== k) continue;
        const [a, b, c, d] = four.map(point);
        ix.push(a, c, b, b, c, d);
      }
    }
    yield;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('bank', new T.Float32BufferAttribute(bank, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    // Its edge takes the light as the ground around does, or a line would show.
    const nn = g.attributes.normal as T.BufferAttribute;
    for (let i = 0; i < nn.count; i++) {
      const t = Math.min(1, Math.max(0, (bank[i * 2] - 0.55) / 0.4));
      if (i % 2000 === 1999) yield;
      if (!t) continue;
      const [x, z] = [pos[i * 3], pos[i * 3 + 2]],
        [dx, dz] = [ground(x - 0.6, z) - ground(x + 0.6, z), ground(x, z - 0.6) - ground(x, z + 0.6)],
        l = Math.hypot(dx, 1.2, dz),
        v = [
          nn.getX(i) * (1 - t) + (dx / l) * t,
          nn.getY(i) * (1 - t) + (1.2 / l) * t,
          nn.getZ(i) * (1 - t) + (dz / l) * t,
        ],
        m = Math.hypot(v[0], v[1], v[2]) || 1;
      nn.setXYZ(i, v[0] / m, v[1] / m, v[2] / m);
    }
    return g;
  }
  /** Cuts the ground between two points of a bed, as `uni.pit` wants it. Never under a building. */
  private open(a: T.Vector3, b: T.Vector3, half: number) {
    const n = MAP * PIT,
      cell = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v * PIT))),
      [ux, uz] = [b.x - a.x, b.z - a.z],
      l = ux * ux + uz * uz || 1,
      far = half + 0.2;
    for (let j = cell(Math.min(a.z, b.z) - far); j <= cell(Math.max(a.z, b.z) + far); j++)
      for (let i = cell(Math.min(a.x, b.x) - far); i <= cell(Math.max(a.x, b.x) + far); i++) {
        const [x, z] = [(i + 0.5) / PIT - a.x, (j + 0.5) / PIT - a.z],
          t = Math.min(1, Math.max(0, (x * ux + z * uz) / l)),
          v = 128 + (half - Math.hypot(x - ux * t, z - uz * t)) * PIT * 64;
        if (v > this.work.beds[j * n + i] && !S.at[idx(Math.floor(i / PIT), Math.floor(j / PIT))])
          this.work.beds[j * n + i] = Math.min(255, v);
      }
  }
  /** One face of a bridge: a wall of stone along the edge of the street, its arches over the water, and a parapet. */
  private arch(
    into: Stones,
    at: T.Vector3,
    lane: Pick<Lane, 'dx' | 'dz' | 'rough'>,
    side: number,
    way: [number, number],
    { w, wide, level }: Spot,
    ground: (x: number, z: number) => number,
  ) {
    const along: [number, number] = [lane.dx, lane.dz],
      out: [number, number] = [-lane.dz * side, lane.dx * side],
      [bx, bz] = [Math.floor(at.x + out[0] * 0.2), Math.floor(at.z + out[1] * 0.2)];
    // No bridge in the wall of a house, nor in the middle of a crossroads.
    if (!inMap(bx, bz) || S.at[idx(bx, bz)]) return;
    // The more it crosses askew, the longer it is.
    const half = Math.min(w * 2.2, w / Math.max(0.3, Math.abs(way[0] * out[0] + way[1] * out[1]))) + 0.012,
      road = ground(at.x, at.z),
      k = new Stones(at.x, road, at.z, along, out, into),
      foot = level - road - 0.05,
      roof = -0.012,
      water = level - road,
      // Under a high street the ditch is wide at the top: the wall closes all of it, and holds the earth on both sides.
      end = half + Math.max(0.1, -water > 0.16 ? wide : 0),
      deep = 0.045,
      // An arch keeps its proportions: the higher it is, the wider. What is above it is plain wall.
      many = Math.max(1, Math.round((half * 2) / Math.min(0.5, Math.max(0.24, -water * 0.8)))),
      each = (half * 2) / many,
      high = lane.rough ? 0.02 : 0.05;
    this.work.bridges++;
    for (const [u0, u1] of [
      [-end, -half],
      [half, end],
    ])
      k.block(u0, u1, foot, roof, 0, deep, ROCK[0]);
    for (let q = 0; q < many; q++) {
      const mid = -half + each * (q + 0.5),
        r = each / 2,
        rise = Math.max(0.02, Math.min(roof - 0.014 - water, each * (many > 1 ? 1.5 : 0.95))),
        N = 8,
        curve = (t: number): [number, number] => [
          mid - Math.cos(t * Math.PI) * r,
          water + Math.sin(t * Math.PI) ** 0.7 * rise,
        ];
      k.face(
        [
          [mid - each / 2, foot, 0.006],
          [mid + each / 2, foot, 0.006],
          [mid + each / 2, roof, 0.006],
          [mid - each / 2, roof, 0.006],
        ],
        DARK,
      );
      for (let s = 0; s < N; s++) {
        const [a, b] = [curve(s / N), curve((s + 1) / N)];
        // Stones above the arch, then the underside of the vault.
        k.face(
          [
            [a[0], a[1], deep],
            [b[0], b[1], deep],
            [b[0], roof, deep],
            [a[0], roof, deep],
          ],
          ROCK[s % 3],
        );
        k.face(
          [
            [a[0], a[1], 0],
            [b[0], b[1], 0],
            [b[0], b[1], deep],
            [a[0], a[1], deep],
          ],
          ROCK[2],
        );
      }
      if (q) k.block(mid - each / 2 - 0.016, mid - each / 2 + 0.016, foot, roof, 0, deep + 0.012, ROCK[1]);
    }
    k.block(-end, end, roof, high, 0, deep, ROCK[1]);
    k.block(-end - 0.01, end + 0.01, high, high + 0.014, -0.008, deep + 0.008, COPING);
    if (!lane.rough)
      for (const u of [-end, end]) k.block(u - 0.022, u + 0.022, foot, high + 0.03, -0.01, deep + 0.01, COPING);
  }
  /** Still water behind what blocks a stream. The ground itself cuts its shore. */
  private lakes(pos: number[], run: number[], ix: number[]) {
    for (const place of S.places)
      for (const [step, ...cells] of place.pools ?? []) {
        const y = still(step),
          low = new Set(cells),
          all = new Set(cells);
        // One more cell all around, where the ground rises above it.
        for (const i of cells)
          for (const d of [1, -1, MAP, -MAP, MAP + 1, MAP - 1, 1 - MAP, -1 - MAP])
            if (S.h[i + d] >= step) all.add(i + d);
        for (const i of all) {
          const [X, Z] = [i % MAP, Math.floor(i / MAP)];
          if (S.at[i]) continue;
          const k = pos.length / 3;
          for (const [a, b] of [
            [0, 0],
            [0, 1],
            [1, 0],
            [1, 1],
          ]) {
            pos.push(X + a, y, Z + b);
            run.push(0, 0, 0, 2);
          }
          ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
          if (low.has(i))
            for (let b = 0; b < 4; b++)
              for (let a = 0; a < 4; a++) this.work.water.add((Z * 4 + b) * MAP * 4 + X * 4 + a);
        }
      }
  }
}
