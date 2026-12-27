/**
 * Walking trails on the ground: a path of trodden earth that follows the lie of the land, footbridges of logs where it
 * meets a stream, stakes painted in its colour, a signpost at the start and a bench where one stops to look. Those who
 * walk are the people the server sends there, and those who came from other towns for the day.
 */
import { type BuildingDTO, idx, MAP, snowline, type TrailDTO, whiteAt, YOUNG } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { onTrack, type Track, trackOf } from './alps.ts';
import { Raw } from './build.ts';
import { FOLK, GAIT, GUEST } from './gaits.ts';
import { NOISE, uni } from './look.ts';
import type { Figure } from './seaside.ts';
import type { View } from './view.ts';

const h1 = (n: number) => {
  const x = Math.sin(n * 71.3 + 17.9) * 43758.5453;
  return x - Math.floor(x);
};
/** Pace of a walk, in cells a second, and half the width of the path: two people can pass each other. */
const PACE = 0.1,
  HALF = 0.085,
  STEP = 0.1,
  /** Corners of the path from one side to the other. */
  ROWS = 4,
  /** Points a side of a cell where nothing grows on the path. */
  FINE = 8,
  WOOD = '#8a6a48',
  DARK = '#6d5138',
  PAINT = ['#d8433b', '#e8b32a', '#2f7fc1', '#f2f0ea', '#e2683c'];

interface Walkway {
  d: TrailDTO;
  b: BuildingDTO;
  track: Track;
  /** Distance from the door to where one stops to look. */
  half: number;
  /** Footbridges: from, to, height of both ends. */
  spans: [number, number, number, number][];
  /** Where the path leaves the plot and comes back to it. */
  from: number;
  to: number;
}
function material() {
  const m = new T.MeshStandardMaterial({
    roughness: 1,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNoise: uni.noise, uSnow: uni.snow, uWet: uni.wet });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 walk; varying vec4 vWalk; varying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWalk = walk; vP = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec4 vWalk; varying vec3 vP; uniform float uSnow, uWet;${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        // walk: across (-1 to 1), rock, snow lying there, opacity.
        `#include <color_fragment>
        { float g = fbm(vP.xz * 9.0), h = fbm(vP.xz * 2.3 + 17.0), e = abs(vWalk.x) + (g - 0.5) * 0.75 + (h - 0.5) * 0.5;
        vec3 soil = mix(vec3(0.200, 0.142, 0.085), vec3(0.330, 0.255, 0.165), g), rock = mix(vec3(0.205, 0.190, 0.168), vec3(0.360, 0.340, 0.305), g);
        vec3 c = mix(soil, rock, vWalk.y) * mix(1.0, 0.86, smoothstep(0.35, 0.0, abs(vWalk.x)));
        c *= 1.0 - uWet * 0.3;
        c = mix(c, vec3(0.62, 0.70, 0.80) * (0.85 + g * 0.25), clamp(max(vWalk.z, uSnow * 0.9), 0.0, 1.0) * 0.85);
        diffuseColor.rgb = c; diffuseColor.a = vWalk.w * (1.0 - smoothstep(0.45, 0.95, e)) * 0.94; }`,
      );
  };
  return m;
}
export class Rambles {
  private list: Walkway[] = [];
  private key = '';
  private lies = '';
  dirty = true;
  private path: T.Mesh;
  private still: T.Mesh;
  private trodden = new Set<number>();
  constructor(
    private v: View,
    mat: T.Material,
  ) {
    this.path = new T.Mesh(new T.BufferGeometry(), material());
    this.path.receiveShadow = true;
    this.path.renderOrder = 1;
    this.still = new T.Mesh(new T.BufferGeometry(), mat);
    this.still.castShadow = this.still.receiveShadow = true;
    for (const m of [this.path, this.still]) {
      m.frustumCulled = false;
      m.visible = false;
      v.scene.add(m);
    }
  }
  /** Is this point on a path? Nothing grows there. */
  on(x: number, z: number): boolean {
    return this.trodden.has(Math.floor(z * FINE) * MAP * FINE + Math.floor(x * FINE));
  }
  /** Reads what the server says. True when a path moved: woods and meadows have to make room for it. */
  read(): boolean {
    const all = S.cities.flatMap((c) => c.trails ?? []),
      key = all
        .map((d) => `${d.b}:${d.path.length},${d.half},${d.path[d.half]},${d.path[d.path.length >> 2]}`)
        .join(';'),
      lies = `${Math.round(snowline(S.sky[1]) * 2)}`;
    if (key === this.key && !this.dirty) {
      if (lies !== this.lies && this.list.length) this.lay();
      this.lies = lies;
      return false;
    }
    const moved = key !== this.key;
    this.key = key;
    this.lies = lies;
    this.dirty = false;
    this.list = all.flatMap((d) => {
      const b = S.buildings.get(d.b);
      if (!b || d.path.length < 3) return [];
      const door = idx(b.x + ((b.n - 1) >> 1), b.y + ((b.n - 1) >> 1)),
        out = trackOf([door, ...d.path.slice(0, d.half + 1)]),
        // The two halves are smoothed apart, so that the bench stands on the path and not near it.
        home = trackOf([...d.path.slice(d.half), door]),
        track: Track = {
          pts: [...out.pts, ...home.pts.slice(1)],
          at: [...out.at, ...home.at.slice(1).map((v) => v + out.long)],
          long: out.long + home.long,
        },
        half = b.n / 2 + 0.02,
        inside = (e: number) => {
          const p = onTrack(track, e);
          return Math.abs(p.x - b.x - b.n / 2) < half && Math.abs(p.z - b.y - b.n / 2) < half;
        };
      let from = 0,
        to = track.long;
      while (from < track.long / 3 && inside(from)) from += 0.04;
      while (to > (track.long * 2) / 3 && inside(to)) to -= 0.04;
      return [{ d, b, track, half: out.long, from, to, spans: this.cross(track, from, to) }];
    });
    this.trodden.clear();
    for (const { track, from, to } of this.list)
      for (let e = from; e < to; e += 0.06)
        for (const q of [-0.13, -0.05, 0.05, 0.13]) {
          const p = onTrack(track, e, q);
          this.trodden.add(Math.floor(p.z * FINE) * MAP * FINE + Math.floor(p.x * FINE));
        }
    this.build();
    this.lay();
    return moved;
  }
  /** Where the path meets running water, it goes over it: a little longer than the bed, from bank to bank. */
  private cross(track: Track, from: number, to: number) {
    const out: Walkway['spans'] = [],
      wet = (e: number) => {
        const p = onTrack(track, e);
        return this.v.brook(p.x, p.z);
      },
      y = (e: number) => {
        const p = onTrack(track, e);
        return this.v.yAt(p.x, p.z);
      };
    for (let e = from; e < to; e += 0.05) {
      if (!wet(e)) continue;
      const a = Math.max(from, e - 0.1);
      while (e < to && (wet(e) || wet(e + 0.12))) e += 0.05;
      const b = Math.min(to, e + 0.1);
      out.push([a, b, y(a), y(b)]);
    }
    return out;
  }
  /** Height under the feet after a distance `e`: the ground, or the planks. */
  private floor(w: Walkway, e: number, x: number, z: number) {
    const s = w.spans.find(([a, b]) => e >= a && e <= b);
    return s ? s[2] + ((s[3] - s[2]) * (e - s[0])) / (s[1] - s[0]) + 0.022 : this.v.yAt(x, z) + 0.008;
  }
  /** The trodden ground. */
  private lay() {
    const at: number[] = [],
      up: number[] = [],
      walk: number[] = [],
      ix: number[] = [],
      line = snowline(S.sky[1]),
      y = (x: number, z: number) => this.v.yAt(x, z);
    for (const { track, from, to, spans } of this.list) {
      const n = Math.max(2, Math.ceil((to - from) / STEP)),
        first = at.length / 3;
      for (let i = 0; i <= n; i++) {
        const e = from + ((to - from) * i) / n,
          over = spans.some(([a, b]) => e > a + 0.06 && e < b - 0.06),
          ends = Math.min(1, i / 2 + 0.3, (n - i) / 2 + 0.3),
          // Wider here, narrower there, as feet have made it.
          half = HALF * (1.15 + Math.sin(e * 1.9) * 0.14 + Math.sin(e * 4.7 + 2) * 0.1) * 1.35;
        for (let j = 0; j <= ROWS; j++) {
          const u = (j / ROWS) * 2 - 1,
            p = onTrack(track, e, u * half),
            i0 = idx(Math.min(MAP - 1, Math.max(0, Math.floor(p.x))), Math.min(MAP - 1, Math.max(0, Math.floor(p.z)))),
            dx = y(p.x - 0.2, p.z) - y(p.x + 0.2, p.z),
            dz = y(p.x, p.z - 0.2) - y(p.x, p.z + 0.2),
            l = Math.hypot(dx, 0.4, dz);
          at.push(p.x, y(p.x, p.z) + 0.007, p.z);
          up.push(dx / l, 0.4 / l, dz / l);
          walk.push(
            u,
            Math.min(1, Math.max(0, (S.h[i0] - 13) / 8, (0.9 - 0.4 / l) * 6)),
            whiteAt(S.h[i0], line),
            over ? 0 : ends,
          );
          if (i < n && j < ROWS) {
            const q = first + i * (ROWS + 1) + j,
              r = q + ROWS + 1;
            ix.push(q, r, q + 1, q + 1, r, r + 1);
          }
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(up, 3));
    g.setAttribute('walk', new T.Float32BufferAttribute(walk, 4));
    g.setIndex(ix);
    this.path.geometry.dispose();
    this.path.geometry = g;
    this.path.visible = at.length > 0;
  }
  /** Footbridges, stakes, signposts and benches. */
  private build() {
    const k = new Raw(),
      y = (x: number, z: number) => this.v.yAt(x, z);
    for (const w of this.list) {
      const { d, track, from, to, spans, half } = w,
        paint = PAINT[d.b % PAINT.length];
      for (const [a, b, ya, yb] of spans) {
        // Two trunks from bank to bank, planks across them, a rail on each side.
        const n = Math.max(3, Math.round((b - a) / 0.028)),
          posts = Math.max(1, Math.round((b - a) / 0.22));
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n,
            p = onTrack(track, a + (b - a) * t),
            Y = ya + (yb - ya) * t;
          k.at(p.x, Y, p.z, p.a, i + d.b)
            .box(0, 0.012, 0, 0.17 + k.r() * 0.012, 0.009, 0.0245, k.has(0.5) ? WOOD : '#94734f')
            .box(-0.055, -0.016, 0, 0.026, 0.028, (b - a) / n + 0.004, DARK)
            .box(0.055, -0.016, 0, 0.026, 0.028, (b - a) / n + 0.004, DARK);
          for (const s of [-1, 1]) k.box(s * 0.078, 0.085, 0, 0.007, 0.007, (b - a) / n + 0.003, WOOD);
        }
        for (let i = 0; i <= posts; i++) {
          const t = i / posts,
            p = onTrack(track, a + 0.012 + (b - a - 0.024) * t);
          k.at(p.x, ya + (yb - ya) * t, p.z, p.a, i);
          for (const s of [-1, 1]) k.box(s * 0.078, -0.05, 0, 0.01, 0.145, 0.01, DARK);
        }
      }
      // Painted stakes: never lost, never two in a row on the same side.
      for (let e = from + 1.6, i = 0; e < to - 1; e += 3.1 + h1(d.b + i) * 1.4, i++) {
        if (Math.abs(e - half) < 0.8 || spans.some(([a, b]) => e > a - 0.1 && e < b + 0.1)) continue;
        const p = onTrack(track, e, i % 2 ? 0.15 : -0.15);
        if (this.v.brook(p.x, p.z) || S.road[idx(Math.floor(p.x), Math.floor(p.z))]) continue;
        k.at(p.x, y(p.x, p.z), p.z, p.a + (h1(i + d.b) - 0.5) * 0.3, i)
          .box(0, -0.05, 0, 0.012, 0.125, 0.012, WOOD)
          .box(0, 0.05, 0, 0.0128, 0.014, 0.0128, paint)
          .box(0, 0.074, 0, 0.0136, 0.003, 0.0136, DARK);
      }
      this.post(k, w, from + 0.22, 0.17, paint);
      this.halt(k, w, paint);
    }
    this.still.geometry.dispose();
    this.still.geometry = this.list.length ? k.build() : new T.BufferGeometry();
    this.still.visible = this.list.length > 0;
  }
  /** A signpost: a squared trunk with two arrows, one for each way round. */
  private post(k: Raw, w: Walkway, e: number, side: number, paint: string) {
    const p = onTrack(w.track, e, side);
    k.at(p.x, this.v.yAt(p.x, p.z), p.z, p.a + Math.PI / 2, w.d.b)
      .box(0, -0.05, 0, 0.014, 0.225, 0.014, WOOD)
      .box(0, 0.175, 0, 0.018, 0.004, 0.018, DARK);
    for (const [q, h] of [
      [1, 0.142],
      [-1, 0.112],
    ]) {
      k.box(q * 0.034, h, 0.009, 0.075, 0.02, 0.005, '#c9a477').box(
        q * 0.066,
        h + 0.003,
        0.0118,
        0.008,
        0.014,
        0.001,
        paint,
      );
      k.box(q * 0.03, h + 0.008, 0.0118, 0.044, 0.004, 0.001, '#4a3524').box(
        q * 0.075,
        h + 0.005,
        0.009,
        0.008,
        0.01,
        0.005,
        '#c9a477',
      );
    }
  }
  /** Where one stops to look: a bench, a board that tells what one sees, and a rail where it falls away. */
  private halt(k: Raw, w: Walkway, paint: string) {
    const p = onTrack(w.track, w.half),
      { d } = w,
      y = (x: number, z: number) => this.v.yAt(x, z);
    let [dx, dz] = [d.x + 0.5 - p.x, d.y + 0.5 - p.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.4) [dx, dz] = [Math.sin(p.a + Math.PI / 2), Math.cos(p.a + Math.PI / 2)];
    else [dx, dz] = [dx / far, dz / far];
    const a = Math.atan2(dx, dz),
      put = (out: number, side: number): [number, number] => [p.x + dx * out - dz * side, p.z + dz * out + dx * side],
      dry = (x: number, z: number) => !this.v.brook(x, z);
    const [bx, bz] = put(-0.2, 0.08);
    if (dry(bx, bz)) {
      k.at(bx, y(bx, bz), bz, a, d.b);
      for (let i = 0; i < 3; i++) k.box(0, 0.03, (i - 1) * 0.0125, 0.13, 0.004, 0.0105, WOOD);
      for (let i = 0; i < 2; i++) k.box(0, 0.043 + i * 0.0135, -0.021 - i * 0.002, 0.13, 0.0105, 0.004, '#94734f');
      for (const s of [-0.048, 0.048])
        k.box(s, -0.04, 0.008, 0.008, 0.07, 0.008, DARK).box(s, -0.04, -0.019, 0.008, 0.105, 0.006, DARK);
    }
    const [tx, tz] = put(0.17, -0.2);
    if (dry(tx, tz)) {
      k.at(tx, y(tx, tz), tz, a + Math.PI, d.b);
      for (const s of [-0.03, 0.03]) k.box(s, -0.05, 0, 0.008, 0.115, 0.008, WOOD);
      k.box(0, 0.062, 0, 0.085, 0.045, 0.006, WOOD)
        .box(0, 0.066, 0.0035, 0.076, 0.037, 0.001, '#e9e4d3')
        .box(-0.016, 0.076, 0.0043, 0.034, 0.022, 0.001, d.goal === 'wood' ? '#6f9a57' : '#6fa7bd')
        .box(0.02, 0.09, 0.0043, 0.026, 0.004, 0.001, paint)
        .box(0, 0.108, 0, 0.098, 0.005, 0.022, DARK);
      for (let i = 0; i < 3; i++) k.box(0.02, 0.083 - i * 0.006, 0.0043, 0.026, 0.002, 0.001, '#5a5348');
    }
    if (d.goal === 'wood') return;
    // Posts stand on the ground each at its own height, and the rails run from one to the next.
    const at = [-2, -1, 0, 1, 2].map((q) => {
      const [x, z] = put(0.3 - Math.abs(q) * 0.03, q * 0.13);
      return { x, z, y: y(x, z), ok: dry(x, z) };
    });
    at.forEach((o, i) => {
      if (!o.ok) return;
      k.at(o.x, o.y, o.z, a, i).box(0, -0.08, 0, 0.011, 0.165, 0.011, DARK);
      const n = at[i + 1];
      if (!n?.ok || Math.abs(n.y - o.y) > 0.12) return;
      const long = Math.hypot(n.x - o.x, n.z - o.z),
        turn = Math.atan2(n.x - o.x, n.z - o.z);
      // A sloping rail is a few short level pieces: too small to be told apart.
      for (let j = 0; j < 5; j++) {
        const t = (j + 0.5) / 5;
        k.at(o.x + (n.x - o.x) * t, o.y + (n.y - o.y) * t, o.z + (n.z - o.z) * t, turn, j);
        for (const h of [0.04, 0.074]) k.box(0, h, 0, 0.007, 0.008 + Math.abs(n.y - o.y) / 5, long / 5 + 0.002, WOOD);
      }
    });
  }
  /** Where somebody is on the loop, everybody at their own time. Those who are done rest at the trailhead. */
  private where(id: number, w: Walkway): { d: number; still: boolean } | null {
    const v = PACE * (0.85 + h1(id + 4) * 0.35),
      look = 9 + h1(id + 5) * 16,
      out = (w.half - w.from) / v,
      home = (w.to - w.half) / v,
      rest = 5 + h1(id + 6) * 12,
      t = (this.v.lived + h1(id) * 1777) % (out + look + home + rest);
    if (t < out) return { d: w.from + t * v, still: false };
    if (t < out + look) return { d: w.half, still: true };
    return t < out + look + home ? { d: w.half + (t - out - look) * v, still: false } : null;
  }
  /** Is this visitor of the trailhead out on the path? */
  away(id: number, b: BuildingDTO): boolean {
    const w = this.list.find((r) => r.b.id === b.id);
    return !!w && !!this.where(id, w);
  }
  update(figure: Figure) {
    const v = this.v,
      hour = S.sky[0];
    if (v.zoom > 40 || v.pilot.on) return;
    for (const w of this.list) {
      if (Math.abs(w.b.x - v.target.x) + Math.abs(w.b.y - v.target.z) > v.zoom * 2 + w.track.long * 0.6) continue;
      const one = (id: number, young: boolean) => {
        const q = this.where(id, w);
        if (!q) return;
        // One keeps to the right; two who meet do not walk through each other.
        const side = q.still ? (h1(id + 9) - 0.5) * 0.36 : -0.022 - h1(id + 9) * 0.035,
          p = onTrack(w.track, q.d, side),
          a = q.still ? Math.atan2(w.d.x + 0.5 - p.x, w.d.y + 0.5 - p.z) : p.a;
        figure(
          id,
          p.x,
          this.floor(w, q.d, p.x, p.z),
          p.z,
          a,
          q.still || !v.beat ? GAIT.stand : GAIT.walk,
          v.larger * FOLK * (young ? 0.72 : 1),
          0,
        );
      };
      for (let i = 0; i < S.crowd.length; i += 3)
        if (S.crowd[i + 1] === w.b.id) one(S.crowd[i], S.crowd[i + 2] >= YOUNG);
      if (hour > 8.5 && hour < 18.5 && !/storm|hail|fog/.test(S.weather.kind))
        for (let i = 0; i < Math.min(26, w.d.seen * 0.7); i++) one(GUEST + w.b.id * 64 + i, i % 6 === 0);
    }
  }
}
