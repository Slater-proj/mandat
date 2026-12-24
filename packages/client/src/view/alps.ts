/**
 * What a mountain resort looks like: the cable car on its pylons with cabins going round, the groomed run with its poles,
 * skiers who take the lift up and ski down, the groomer at night, and walkers on the same path in summer. Summit, run and
 * snow come from the server; everything here follows from the clock.
 */
import {
  type BuildingDTO,
  CANNONS,
  cx,
  cy,
  idx,
  SKIABLE,
  type SlopeDTO,
  snowline,
  swath,
  whiteAt,
  YOUNG,
} from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { Raw } from './build.ts';
import { FOLK, GAIT } from './gaits.ts';
import { GUEST } from './hauling.ts';
import type { Life } from './life.ts';
import type { Figure } from './seaside.ts';
import type { View } from './view.ts';

type P3 = [number, number, number];
const h1 = (n: number) => {
  const x = Math.sin(n * 71.3 + 17.9) * 43758.5453;
  return x - Math.floor(x);
};
/** Pace of the cabins, skiers, walkers and groomers, in cells a second (a cell is fourteen metres). */
const CABLE = 0.34,
  SKIING = 0.5,
  WALKING = 0.1,
  GROOMING = 0.16,
  /** Distance between two cabins, and between the rope going up and the one coming down. */
  EVERY = 1.9,
  GAUGE = 0.15,
  /** Half the width of a run. */
  HALF = 0.86,
  STEEL = '#8d999f';

// --- The rope ---------------------------------------------------------------------------------------
export interface Rope {
  /** Top of each support, both stations included, and distance from the start. */
  tops: P3[];
  at: number[];
  /** Direction, seen from above. */
  a: number;
}
/** Hangs a rope from `a` to `b` over the ground: high enough everywhere, on as few pylons as it takes. */
export function hang(a: P3, b: P3, ground: (x: number, z: number) => number): Rope {
  const flat = Math.hypot(b[0] - a[0], b[2] - a[2]),
    n = Math.max(2, Math.round(flat / 3.3)),
    tops: P3[] = [];
  for (let i = 0; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n,
      z = a[2] + ((b[2] - a[2]) * i) / n;
    tops.push(i ? (i < n ? [x, ground(x, z) + 0.72, z] : b) : a);
  }
  // Never closer to the ground than a skier with a raised pole, never held down by a pylon that stands in a hole.
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < n; i++) tops[i][1] = Math.max(tops[i][1], (tops[i - 1][1] + tops[i + 1][1]) / 2 - 0.3);
    for (let i = 0; i < n; i++)
      for (let k = 1; k < 6; k++) {
        const t = k / 6,
          x = tops[i][0] + (tops[i + 1][0] - tops[i][0]) * t,
          z = tops[i][2] + (tops[i + 1][2] - tops[i][2]) * t,
          short = ground(x, z) + 0.5 - (tops[i][1] + (tops[i + 1][1] - tops[i][1]) * t);
        if (short <= 0) continue;
        if (i) tops[i][1] += short;
        if (i + 1 < n) tops[i + 1][1] += short;
      }
  }
  const at = [0];
  for (let i = 0; i < n; i++) at.push(at[i] + Math.hypot(...tops[i].map((v, k) => tops[i + 1][k] - v)));
  return { tops, at, a: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}
/** Point of the rope after a distance `d`: it sags a little between two supports. */
export function onRope(r: Rope, d: number): P3 {
  let i = 0;
  while (i < r.at.length - 2 && r.at[i + 1] < d) i++;
  const far = r.at[i + 1] - r.at[i],
    t = Math.max(0, Math.min(1, (d - r.at[i]) / far)),
    [p, q] = [r.tops[i], r.tops[i + 1]];
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * t * (1 - t) * far * 0.022, p[2] + (q[2] - p[2]) * t];
}

// --- The run ----------------------------------------------------------------------------------------
export interface Track {
  /** x, z of points close to each other, and distance from the summit. */
  pts: [number, number][];
  at: number[];
  long: number;
}
/** A run given cell by cell, drawn as a skier would trace it. */
export function trackOf(run: readonly number[]): Track {
  let l = run.map((i) => [cx(i) + 0.5, cy(i) + 0.5] as [number, number]);
  // Corners cut twice: no angle is left.
  for (let k = 0; k < 3 && l.length > 2; k++) {
    const m: [number, number][] = [l[0]];
    for (let i = 0; i + 1 < l.length; i++)
      for (const t of [0.25, 0.75])
        m.push([l[i][0] + (l[i + 1][0] - l[i][0]) * t, l[i][1] + (l[i + 1][1] - l[i][1]) * t]);
    m.push(l[l.length - 1]);
    l = m;
  }
  const at = [0];
  for (let i = 1; i < l.length; i++) at.push(at[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
  return { pts: l, at, long: at[at.length - 1] };
}
/** Place and heading after a distance `d`, `side` cells to the left of the middle. */
export function onTrack(k: Track, d: number, side = 0): { x: number; z: number; a: number } {
  let lo = 0,
    hi = k.at.length - 2;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (k.at[m] <= d) lo = m;
    else hi = m - 1;
  }
  const [p, q] = [k.pts[lo], k.pts[lo + 1]],
    far = k.at[lo + 1] - k.at[lo] || 1,
    t = Math.max(0, Math.min(1, (d - k.at[lo]) / far)),
    [u, v] = [(q[0] - p[0]) / far, (q[1] - p[1]) / far];
  return { x: p[0] + (q[0] - p[0]) * t + v * side, z: p[1] + (q[1] - p[1]) * t - u * side, a: Math.atan2(u, v) };
}
/** Turns of a skier: how far to the side after a distance `d`, and how much they lean into it. */
export function carve(id: number, d: number): { side: number; turn: number } {
  const wide = 0.26 + h1(id) * 0.38,
    beat = 1.5 + h1(id + 1) * 1.1,
    s = d * beat + h1(id + 2) * 6;
  return { side: Math.sin(s) * wide, turn: Math.atan(Math.cos(s) * wide * beat) };
}

interface Resort {
  d: SlopeDTO;
  b: BuildingDTO;
  rope: Rope;
  track: Track;
  /** Distance covered by the rope since it was drawn: it stops with the cable car. */
  gone: number;
}
/** Everything drawn of every resort of the map. */
export class Alps {
  private list: Resort[] = [];
  private key = '';
  /** Snow the ribbons were drawn for. */
  private lies = '';
  /** The ground or the buildings moved: supports have to be planted again. */
  dirty = true;
  private still: T.Mesh;
  private rope: T.Mesh;
  /** Groomed snow, combed lengthways by the tiller. */
  private groomed: T.Mesh;
  /** Cells of the runs: 1 groomed, 2 under cannons. */
  readonly piste = new Map<number, number>();
  constructor(
    private v: View,
    private o: Life,
    mat: T.Material,
  ) {
    this.still = new T.Mesh(new T.BufferGeometry(), mat);
    this.still.castShadow = this.still.receiveShadow = true;
    this.still.frustumCulled = false;
    this.rope = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial({ color: '#3b4348' }));
    this.rope.frustumCulled = false;
    this.groomed = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshStandardMaterial({
        roughness: 0.8,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    // Over the streams: skiers cross them on a bridge of snow.
    this.groomed.renderOrder = 2;
    this.groomed.receiveShadow = true;
    this.groomed.frustumCulled = false;
    this.still.visible = this.rope.visible = this.groomed.visible = false;
    v.scene.add(this.still, this.rope, this.groomed);
  }
  /** Reads what the server says. True when the runs changed: the ground has to be painted again. */
  read(): boolean {
    const all = S.cities.flatMap((c) => c.slopes ?? []),
      key = all.map((d) => `${d.b}:${d.x},${d.y},${d.m},${d.run.length},${d.run[d.run.length >> 1]}`).join(';');
    const lies = `${Math.round(snowline(S.sky[1]) * 2)},${Math.round(S.wild.snow / 3)}`;
    if (key === this.key && !this.dirty) {
      if (lies !== this.lies && this.list.length) this.groom();
      this.lies = lies;
      return false;
    }
    this.lies = lies;
    const moved = key !== this.key;
    this.key = key;
    this.dirty = false;
    this.piste.clear();
    const was = new Map(this.list.map((r) => [r.d.b, r.gone]));
    this.list = all.flatMap((d) => {
      const b = S.buildings.get(d.b);
      if (!b || !d.run.length) return [];
      for (const i of swath(d.run, (j) => S.road[j] > 0 || S.at[j] > 0)) this.piste.set(i, d.m === 1 ? 2 : 1);
      const v = this.v,
        x = b.x + b.n / 2,
        z = b.y + b.n / 2;
      return [
        {
          d,
          b,
          rope: hang(
            [x, v.yBase(b.x, b.y, b.n) + 0.78, z],
            [d.x + 0.5, v.yAt(d.x + 0.5, d.y + 0.5) + 0.62, d.y + 0.5],
            (p, q) => v.yAt(p, q),
          ),
          track: trackOf(d.run),
          gone: was.get(d.b) ?? 0,
        },
      ];
    });
    this.build();
    return moved;
  }
  private build() {
    const k = new Raw(),
      line: T.BufferGeometry[] = [];
    for (const { d, rope, track } of this.list) {
      const c = Math.cos(rope.a),
        s = Math.sin(rope.a);
      for (let i = 1; i < rope.tops.length - 1; i++) {
        const [x, y, z] = rope.tops[i],
          g = this.v.yAt(x, z);
        k.at(x, g, z, rope.a, i)
          .box(0, -0.4, 0, 0.13, 0.44, 0.13, '#a9a79f')
          .cyl(0, 0.03, 0, 0.042, 0.03, y - g + 0.02, STEEL, 8)
          .box(0, y - g + 0.03, 0, GAUGE * 2 + 0.1, 0.035, 0.045, STEEL);
        // Sheaves that carry the ropes, a ladder and a footbridge for those who look after them.
        for (const q of [-1, 1])
          k.box(q * GAUGE, y - g + 0.004, 0, 0.018, 0.022, 0.2, '#3f474c').box(
            q * (GAUGE + 0.045),
            y - g + 0.03,
            0,
            0.03,
            0.006,
            0.22,
            '#c9b03a',
          );
        k.box(0, 0.05, -0.048, 0.022, y - g - 0.05, 0.004, '#6d787e');
      }
      this.summit(k, d, rope);
      // Poles along the run, red on one side and green on the other; lamps when it is skied after dark.
      for (let e = 0.8, i = 0; e < track.long - 0.4; e += 0.75, i++) {
        const q = i % 2 ? 1 : -1,
          p = onTrack(track, e, q * HALF),
          y = this.v.yAt(p.x, p.z);
        k.at(p.x, y, p.z, p.a, i);
        if (i % 4 < 2 && d.m === 2)
          k.box(q * 0.05, -0.1, 0, 0.018, 0.62, 0.018, '#59636a')
            .box(q * 0.02, 0.5, 0, 0.09, 0.022, 0.05, '#39424a')
            .box(q * 0.0, 0.492, 0, 0.06, 0.008, 0.042, '#fff4d2', { glow: 1 });
        else if (i % 4 < 2 && d.m === 1)
          // Snow gun: a drum on a short mast, aimed at the run.
          k.box(q * 0.05, -0.1, 0, 0.02, 0.22, 0.02, '#59636a')
            .box(q * 0.03, 0.1, 0, 0.1, 0.055, 0.055, '#e2b52c')
            .box(q * -0.022, 0.105, 0, 0.008, 0.046, 0.046, '#26323d');
        else
          k.box(0, -0.05, 0, 0.007, 0.17, 0.007, q > 0 ? '#d8392f' : '#2f8f57').box(
            0,
            0.12,
            0,
            0.012,
            0.03,
            0.012,
            '#f4d23c',
          );
      }
      // The two ropes, a few straight pieces between two supports.
      const n = Math.ceil(rope.at[rope.at.length - 1] / 0.55),
        far = rope.at[rope.at.length - 1];
      for (const q of [-1, 1])
        for (let i = 0; i < n; i++) {
          const a = new T.Vector3(...onRope(rope, (far * i) / n)),
            b = new T.Vector3(...onRope(rope, (far * (i + 1)) / n)),
            w = b.clone().sub(a),
            g = new T.BoxGeometry(0.011, 0.011, w.length() + 0.004);
          g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), w.clone().normalize()));
          g.translate((a.x + b.x) / 2 + c * GAUGE * q, (a.y + b.y) / 2, (a.z + b.z) / 2 - s * GAUGE * q);
          line.push(g.toNonIndexed());
        }
    }
    const any = this.list.length > 0,
      join = (name: string) => line.flatMap((g) => [...(g.attributes[name].array as Float32Array)]);
    this.still.geometry.dispose();
    this.still.geometry = any ? k.build() : new T.BufferGeometry();
    this.rope.geometry.dispose();
    this.rope.geometry = new T.BufferGeometry();
    if (any)
      for (const name of ['position', 'normal'])
        this.rope.geometry.setAttribute(name, new T.Float32BufferAttribute(join(name), 3));
    this.still.visible = this.rope.visible = any;
    this.groom();
  }
  /** The combed ribbon of every run, laid over the snow where there is some. */
  private groom() {
    const at: number[] = [],
      tint: number[] = [],
      up: number[] = [],
      side: number[] = [],
      line = snowline(S.sky[1]),
      ROWS = 26;
    for (const { d, track } of this.list) {
      const n = Math.ceil(track.long / 0.16),
        from = at.length / 3;
      for (let i = 0; i <= n; i++) {
        const e = (track.long * i) / n;
        for (let j = 0; j <= ROWS; j++) {
          const u = (j / ROWS) * 2 - 1,
            p = onTrack(track, e, u * (HALF + 0.06 * Math.sin(e * 1.7 + j)) * 0.97),
            snow = whiteAt(S.h[idx(Math.floor(p.x), Math.floor(p.z))], line - (d.m === 1 ? CANNONS : 0), S.wild.snow),
            // Two passes of the machine side by side, and the ridge between them.
            comb = j % 2 ? 0.82 : 1,
            ridge = Math.abs(u) < 0.04 ? 0.86 : 1,
            edge = Math.min(1, (1 - Math.abs(u)) * 7) * Math.min(1, i / 4, (n - i) / 4);
          at.push(p.x, this.v.yAt(p.x, p.z) + 0.012, p.z);
          up.push(0, 1, 0);
          tint.push(0.62 * comb * ridge, 0.74 * comb * ridge, 0.95 * comb * ridge, edge * snow * 0.75);
          if (i < n && j < ROWS) {
            const q = from + i * (ROWS + 1) + j,
              r = q + ROWS + 1;
            side.push(q, r, q + 1, q + 1, r, r + 1);
          }
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(at, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 4));
    g.setIndex(side);
    g.setAttribute('normal', new T.Float32BufferAttribute(up, 3));
    this.groomed.geometry.dispose();
    this.groomed.geometry = g;
    this.groomed.visible = at.length > 0;
  }
  /** Upper station: the hall where cabins turn round, and the restaurant with the best terrace of the region. */
  private summit(k: Raw, d: SlopeDTO, rope: Rope) {
    const [x, , z] = rope.tops[rope.tops.length - 1],
      g = this.v.yAt(x, z);
    // Its back to the valley: +z looks at the lift coming up.
    k.at(x, g, z, rope.a + Math.PI, d.b);
    k.box(0, -0.9, -0.04, 0.98, 0.94, 0.92, '#8f8b82')
      .box(0, 0.04, -0.04, 1.02, 0.03, 0.96, '#a27a52')
      .box(-0.2, 0.07, -0.02, 0.5, 0.36, 0.5, '#b98d5e')
      .box(-0.2, 0.09, 0.232, 0.34, 0.3, 0.01, '#20282e')
      .gable(-0.2, 0.7, -0.04, 0.58, 0.16, 0.66, '#5d6670', '#b98d5e', true)
      .box(-0.2, 0.43, -0.02, 0.5, 0.28, 0.42, '#c89b68');
    // The restaurant, half timber and half glass.
    k.box(0.28, 0.07, -0.18, 0.4, 0.17, 0.44, '#c89b68')
      .box(0.28, 0.1, 0.044, 0.34, 0.11, 0.01, '#bfe0ea', { glow: 0.15 })
      .box(0.484, 0.1, -0.18, 0.01, 0.11, 0.34, '#bfe0ea', { glow: 0.15 })
      .gable(0.28, 0.24, -0.18, 0.48, 0.17, 0.54, '#5d6670', '#c89b68', true)
      .box(0.38, 0.3, -0.26, 0.05, 0.16, 0.05, '#8f8b82');
    for (let i = 0; i < 3; i++)
      k.box(0.16 + i * 0.13, 0.07, 0.2, 0.07, 0.035, 0.07, '#8a6a48')
        .cyl(0.16 + i * 0.13, 0.07, 0.2, 0.004, 0.004, 0.14, '#e9e4d8', 5)
        .cyl(0.16 + i * 0.13, 0.19, 0.2, 0.075, 0.004, 0.03, ['#d8433b', '#f2f0ea', '#2f7d57'][i], 8);
    for (const q of [-1, 1]) k.box(q * 0.5, 0.07, 0.02, 0.008, 0.055, 0.82, '#8a6a48');
    k.box(0.28, 0.07, 0.42, 0.44, 0.055, 0.008, '#8a6a48');
    // A flag, and the cross every summit has.
    k.box(-0.44, 0.07, -0.42, 0.012, 0.62, 0.012, '#e9e4d8').box(-0.37, 0.58, -0.42, 0.13, 0.08, 0.004, '#d8433b');
  }
  /** Height added to the ground for the colour of the snow: cannons whiten a run before the rest. */
  boost(i: number) {
    return this.piste.get(i) === 2 ? CANNONS : 0;
  }
  /**
   * Someone the server sends to the resort: riding up, on the run, or back on the terrace. Everybody goes round, each at
   * their own time; what they did before does not matter.
   */
  where(id: number, r: Resort): { on: 'up' | 'run' | 'rest'; d: number } {
    const skiing = r.d.snow >= SKIABLE * 100,
      v = skiing ? SKIING * (0.75 + h1(id + 4) * 0.5) : WALKING * (0.85 + h1(id + 4) * 0.3),
      up = r.rope.at[r.rope.at.length - 1] / CABLE,
      down = r.track.long / v,
      rest = 8 + h1(id + 6) * 16,
      t = (this.v.lived + h1(id) * 977) % (up + down + rest);
    if (t < up) return { on: 'up', d: 0 };
    return t < up + down ? { on: 'run', d: (t - up) * v } : { on: 'rest', d: 0 };
  }
  private of = (id: number) => this.list.find((r) => r.b.id === id);
  /** Is this visitor of the building up on the mountain? The terrace is drawn with the rest of the town. */
  away(id: number, b: BuildingDTO): boolean {
    const r = this.of(b.id);
    return !!r && b.on > 0 && this.where(id, r).on !== 'rest';
  }
  update(dt: number, figure: Figure) {
    const v = this.v,
      o = this.o,
      n = { telecab: 0, skis: 0, board: 0, groomer: 0 },
      wild = /storm|hail/.test(S.weather.kind),
      hour = S.sky[0];
    for (const r of this.list) {
      const { d, b, rope, track } = r,
        far = rope.at[rope.at.length - 1],
        open = b.on > 0 && !b.st && !wild && hour > 8 && hour < (d.m === 2 ? 22 : 18.5),
        c = Math.cos(rope.a),
        s = Math.sin(rope.a);
      if (open) r.gone += dt * CABLE;
      const near = Math.abs(b.x - v.target.x) + Math.abs(b.y - v.target.z) < v.zoom * 2 + far,
        hue = ['#d8392f', '#2f7fc1', '#e8a321', '#2f8f57', '#ffffff'][b.id % 5];
      if (!near) continue;
      const m = Math.max(2, Math.round((far * 2) / EVERY));
      for (let i = 0; i < m; i++) {
        const u = (r.gone + (i * far * 2) / m) % (far * 2),
          up = u < far,
          e = up ? u : far * 2 - u,
          p = onRope(rope, e),
          // In the halls the two ropes meet around the wheel.
          side = GAUGE * Math.min(1, Math.min(e, far - e) / 0.35 + 0.15) * (up ? 1 : -1);
        o.put(
          'telecab',
          n.telecab++,
          p[0] + c * side,
          p[1],
          p[2] - s * side,
          rope.a + (up ? 0 : Math.PI),
          1,
          hue,
          0,
          Math.sin(v.lived * 1.1 + i * 2) * 0.035 * (0.4 + S.weather.wind),
        );
      }
      const snowy = d.snow >= SKIABLE * 100;
      if (v.zoom < 40 && !v.pilot.on && open) {
        const big = v.larger * FOLK,
          one = (id: number, young: boolean) => {
            const w = this.where(id, r);
            if (w.on !== 'run') return;
            const size = big * (young ? 0.72 : 1);
            if (!snowy) {
              const p = onTrack(track, w.d, (h1(id + 9) - 0.5) * 0.5);
              figure(id, p.x, v.yAt(p.x, p.z) + 0.01, p.z, p.a, v.beat ? GAIT.walk : GAIT.stand, size, 0);
              return;
            }
            const q = carve(id, w.d),
              p = onTrack(track, w.d, q.side),
              a = p.a + q.turn,
              y = v.yAt(p.x, p.z) + 0.022,
              ahead = v.yAt(p.x + Math.sin(a) * 0.06, p.z + Math.cos(a) * 0.06),
              behind = v.yAt(p.x - Math.sin(a) * 0.06, p.z - Math.cos(a) * 0.06),
              pitch = Math.atan2(behind - ahead, 0.12),
              plank = id % 4 === 0 ? 'board' : 'skis',
              tone = [0xd8392f, 0x2f7fc1, 0xf2c230, 0x33383d, 0x46b07a, 0xf08a3c][id % 6];
            o.put(plank, n[plank]++, p.x, y, p.z, a, size, tone, pitch);
            // Leaning forward over the skis; sideways on a board.
            figure(
              id,
              p.x,
              y + 0.004,
              p.z,
              plank === 'board' ? a + 1.35 : a,
              GAIT.stand,
              size,
              plank === 'board' ? -0.05 : -0.12,
              plank === 'board' ? 'board' : 'ski',
            );
          };
        for (let i = 0; i < S.crowd.length; i += 3)
          if (S.crowd[i + 1] === b.id) one(S.crowd[i], S.crowd[i + 2] >= YOUNG);
        // Those who came from other towns for the day.
        for (let i = 0; i < Math.min(40, d.seen * 0.8); i++) one(GUEST + b.id * 64 + i, i % 5 === 0);
      }
      // Once the last skier is down, the groomer smooths the run, up one side and down the other.
      if (snowy && b.on && !open && n.groomer < 8) {
        const e = (v.lived * GROOMING + b.id * 3) % (track.long * 2),
          up = e > track.long,
          p = onTrack(track, Math.min(track.long - 0.4, Math.max(0.8, up ? track.long * 2 - e : e)), up ? 0.5 : -0.5),
          a = up ? p.a + Math.PI : p.a,
          y = (t: number) => v.yAt(p.x + Math.sin(a) * t, p.z + Math.cos(a) * t);
        o.put(
          'groomer',
          n.groomer++,
          p.x,
          v.yAt(p.x, p.z) + 0.01,
          p.z,
          a,
          1,
          undefined,
          Math.atan2(y(-0.2) - y(0.2), 0.4),
        );
        v.beam(p.x, v.yAt(p.x, p.z), p.z, a, 2.2);
      }
    }
    for (const k of ['telecab', 'skis', 'board', 'groomer'] as const) o.done(k, n[k]);
  }
}
