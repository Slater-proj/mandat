/**
 * Real relief on the walls near the camera: window frames, sills, shutters, balconies, cornices, plinths, gutters. The
 * walls themselves only carry paint (see facade.ts), which is enough from afar; from close by the light needs edges to
 * catch and shadows to cast. One small mesh per building, made when it comes near and kept a while.
 */
import type { BuildingDTO } from '@mandat/shared';
import * as T from 'three';
import { uni } from './look.ts';
import { cluttering, type Face, facesOf, type Shape, spotOf, whole } from './openings.ts';

type Rgb = [number, number, number];
const frac = (x: number) => x - Math.floor(x),
  hash = (x: number) => frac(Math.sin(x * 91.345 + 4.7) * 47453.5453),
  blend = (a: Rgb, b: Rgb, k: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as Rgb,
  STONE: Rgb = [0.76, 0.72, 0.64],
  WHITE: Rgb = [0.84, 0.83, 0.79],
  ZINC: Rgb = [0.3, 0.32, 0.34],
  IRON: Rgb = [0.035, 0.04, 0.045],
  /** Shutters, by the same draw as the painted ones: nothing changes colour when the camera comes near. */
  SHUTTERS: [number, Rgb][] = [
    [0.24, [0.2, 0.42, 0.45]],
    [0.42, [0.13, 0.27, 0.17]],
    [0.58, [0.09, 0.2, 0.38]],
    [0.72, [0.32, 0.08, 0.06]],
    [0.86, [0.3, 0.17, 0.09]],
    [1, [0.62, 0.6, 0.55]],
  ];
/** The draw of `lot` in facade.ts: painted balconies and real ones hang from the same windows. */
export const lot = (a: number, b: number) => ((a * 37 + b * 17 + 11) % 101) / 101;
/** Half width, foot and head of the painted opening, as shares of the bay and of the floor: see WINDOWS in view.ts. */
export const OPENING: Record<number, [number, number, number]> = {
  1: [0.23, 0.24, 0.8],
  4: [0.17, 0.22, 0.8],
  5: [0.44, 0.42, 0.86],
};
/** Boxes laid against a wall. The side that touches it is never seen, and not made. */
export class Joinery {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  /** `s`, `y`: centre along the wall and upwards. `d0`, `d1`: from the wall, and how far out. */
  box(f: Face, s: number, y: number, w: number, h: number, d0: number, d1: number, c: Rgb) {
    const sin = Math.sin(f.a),
      cos = Math.cos(f.a),
      at = (u: number, v: number, d: number) => [
        (s + u) * cos + (f.off + d) * sin,
        y + v,
        -(s + u) * sin + (f.off + d) * cos,
      ],
      [x, z] = [w / 2, h / 2],
      quad = (l: number[][], n: number[]) => {
        for (const k of [0, 1, 2, 0, 2, 3]) {
          this.pos.push(...l[k]);
          this.nor.push(...n);
          this.col.push(...c);
        }
      };
    quad([at(-x, -z, d1), at(x, -z, d1), at(x, z, d1), at(-x, z, d1)], [sin, 0, cos]);
    quad([at(-x, z, d1), at(x, z, d1), at(x, z, d0), at(-x, z, d0)], [0, 1, 0]);
    quad([at(-x, -z, d0), at(x, -z, d0), at(x, -z, d1), at(-x, -z, d1)], [0, -1, 0]);
    quad([at(x, -z, d1), at(x, -z, d0), at(x, z, d0), at(x, z, d1)], [cos, 0, -sin]);
    quad([at(-x, -z, d0), at(-x, -z, d1), at(-x, z, d1), at(-x, z, d0)], [-cos, 0, sin]);
  }
}
/** Everything that stands out from the walls of a building. `id` decides what the shader does not. */
export const carve = (faces: Face[], id: number, taken?: Set<string>) => whole(carving(faces, id, taken));
/** The same, a slice at a time: a large town hall takes longer than a whole picture. */
export function* carving(faces: Face[], id: number, taken: Set<string> = new Set()): Generator<void, Joinery, void> {
  const j = new Joinery(),
    foot = Math.min(...faces.map((f) => f.y0)),
    count = faces.reduce((n, f) => n + ((f.s1 - f.s0) / f.w) * ((f.y1 - f.y0) / f.h), 0),
    // A tower has hundreds of windows: only what is seen from the street up.
    light = count > 260;
  for (const [n, f] of faces.entries()) {
    const L = f.s1 - f.s0,
      mid = (f.s0 + f.s1) / 2,
      // Stone on a dark wall is dark as well: white frames there would jump at the eye.
      lum = f.tint[0] * 0.3 + f.tint[1] * 0.59 + f.tint[2] * 0.11,
      trim = blend(f.tint, hash(id * 1.31) < 0.5 ? STONE : WHITE, 0.26 + 0.44 * Math.min(1, lum * 1.7)),
      above = faces.some(
        (o) => Math.abs(o.a - f.a) < 0.01 && Math.abs(o.off - f.off) < 0.02 && Math.abs(o.y0 - f.y1) < 0.03,
      );
    // A cornice under the roof, thinner where the wall goes on above it.
    if (f.kind === 3) {
      // The sign is there: see the ledge of the shop fronts below.
    } else if (above) j.box(f, mid, f.y1, L + 0.012, 0.012, 0, 0.01, trim);
    else {
      j.box(f, mid, f.y1 - 0.009, L + 0.044, 0.018, 0, 0.024, trim);
      j.box(f, mid, f.y1 - 0.026, L + 0.022, 0.016, 0, 0.012, trim);
    }
    if (f.y0 < foot + 0.05)
      j.box(f, mid, f.y0 + 0.022, L + 0.012, 0.044, 0, 0.007, blend(f.tint, [0.28, 0.27, 0.26], 0.55));
    const bays = Math.floor((f.s1 - f.u0) / f.w + 0.02),
      floors = Math.floor((f.y1 - f.v0) / f.h + 0.02);
    if (f.kind === 2) {
      // Curtain walls: a fin between two panes, a band at each floor.
      if (bays > 40) continue;
      const steel = blend(f.tint, [0.6, 0.62, 0.64], 0.35);
      for (let b = 0; b <= bays; b++) j.box(f, f.u0 + b * f.w, (f.y0 + f.y1) / 2, 0.008, f.y1 - f.y0, 0, 0.012, steel);
      for (let k = 1; k < floors; k++) j.box(f, mid, f.v0 + k * f.h, L, 0.01, 0, 0.007, steel);
      continue;
    }
    if (f.kind === 3) {
      // Shop fronts: a ledge over the sign, pilasters between two shops.
      for (let k = 0; k < floors; k++) j.box(f, mid, f.v0 + (k + 0.985) * f.h, L + 0.01, 0.009, 0, 0.012, trim);
      for (let b = 0; b <= bays; b += 2)
        j.box(f, f.u0 + b * f.w, (f.y0 + f.y1) / 2, 0.022, f.y1 - f.y0, 0, 0.013, trim);
      continue;
    }
    const o = OPENING[f.kind];
    if (!o) continue;
    if (floors > 1) j.box(f, mid, f.v0 + f.h, L + 0.008, 0.011, 0, 0.009, trim);
    // Rain comes down at one end of the wall.
    if (L > 0.45 && !above && hash(id * 0.77 + f.a) < 0.7)
      j.box(f, f.s1 - 0.022, (f.y0 + f.y1) / 2 - 0.01, 0.011, f.y1 - f.y0 - 0.03, 0.002, 0.014, ZINC);
    const pot = frac(f.tint[0] * 91.7 + f.tint[1] * 47.3 + f.tint[2] * 73.1),
      leaf = SHUTTERS.find(([k]) => pot < k)?.[1] ?? STONE,
      hw = o[0] * f.w,
      wh = (o[2] - o[1]) * f.h,
      iron = hash(f.house * 2.3) < 0.6 ? IRON : ([0.55, 0.54, 0.51] as Rgb);
    for (let k = 0; k < floors; k++)
      for (let b = 0; b < bays; b++) {
        if (b % 12 === 0) yield;
        const s = f.u0 + (b + 0.5) * f.w,
          y = f.v0 + (k + o[1]) * f.h,
          c = f.bay + b * f.way,
          e = f.floor + k,
          hung = (lot(c, f.house) >= 0.62 && lot(f.house, 3) >= 0.42) || lot(c + e * 13, f.house) >= 0.94;
        j.box(f, s, y - 0.005, hw * 2 + 0.034, 0.009, 0, 0.014, trim);
        j.box(f, s, y + wh + 0.006, hw * 2 + 0.026, 0.011, 0, 0.007, trim);
        if (!light) {
          for (const e of [-1, 1]) j.box(f, s + e * (hw + 0.005), y + wh / 2, 0.01, wh, 0, 0.005, trim);
          j.box(f, s, y + wh / 2, 0.006, wh, 0, 0.004, WHITE);
          j.box(f, s, y + wh * 0.68, hw * 2, 0.006, 0, 0.004, WHITE);
        }
        if (f.kind === 4 && !light)
          for (const e of [-1, 1]) {
            const wide = Math.max(0.018, (0.34 - o[0] - 0.02) * f.w),
              x = s + e * (hw + 0.016 + wide / 2);
            j.box(f, x, y + wh / 2, wide, wh + 0.008, 0, 0.007, leaf);
            // Slats, told by three grooves of light.
            for (let q = 1; q < 6; q++)
              j.box(f, x, y + (wh * q) / 6, wide * 0.8, 0.006, 0, 0.0095, blend(leaf, [1, 1, 1], 0.12));
          }
        // Whole columns of balconies on some houses, a few alone on others.
        if (f.kind === 1 && e > 0 && f.w > 0.13 && hung && !taken.has(spotOf(n, b, k))) {
          const wide = f.w * 0.76,
            low = f.v0 + (k + 0.1) * f.h,
            tall = 0.072,
            out = 0.062,
            bars = 9;
          j.box(f, s, low, wide + 0.012, 0.012, 0, out + 0.006, STONE);
          if (light) {
            // Towers have plain panels, and so many of them that bars would cost more than the whole street.
            j.box(f, s, low + tall * 0.55, wide, tall * 0.8, out - 0.003, out, blend(iron, f.tint, 0.35));
            for (const e of [-1, 1])
              j.box(f, s + (e * wide) / 2, low + tall * 0.55, 0.004, tall * 0.8, 0, out, blend(iron, f.tint, 0.35));
            continue;
          }
          j.box(f, s, low + tall, wide, 0.006, out - 0.004, out + 0.002, iron);
          for (let q = 0; q <= bars; q++)
            j.box(f, s + (q / bars - 0.5) * wide, low + tall / 2, 0.0036, tall, out - 0.003, out + 0.0006, iron);
          for (const e of [-1, 1]) {
            j.box(f, s + (e * wide) / 2, low + tall, 0.006, 0.006, 0, out, iron);
            for (const q of [0.33, 0.66])
              j.box(f, s + (e * wide) / 2, low + tall / 2, 0.0036, tall, out * q - 0.002, out * q + 0.002, iron);
          }
        }
      }
  }
  return j;
}

interface Kept {
  mesh: T.Mesh | null;
  sign: string;
  /** As the town last sent it. */
  of: BuildingDTO;
  used: number;
}
/** What the rest of the view knows about a building. */
export interface Quarry {
  shape(id: number): Shape | null;
}
/** Beyond this width of view the paint is enough. */
const NEAR = 13,
  KEEP = 160;
export class Relief {
  private kept = new Map<number, Kept>();
  private group = new T.Group();
  private mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private tick = 0;
  /** The building being dressed: a large one takes several pictures. */
  private job: { id: number; sign: string; run: Generator<void, T.Mesh | null, void> } | null = null;
  /** 0: paint only. */
  level = 0;
  constructor(
    scene: T.Scene,
    private q: Quarry,
  ) {
    scene.add(this.group);
  }
  private *make(b: BuildingDTO): Generator<void, T.Mesh | null, void> {
    const shape = this.q.shape(b.id),
      faces = shape ? facesOf(shape) : [];
    if (!faces.length) return null;
    yield;
    const taken = yield* cluttering(shape!, faces),
      j = yield* carving(faces, b.id, taken),
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(j.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(j.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(j.col, 3));
    g.computeBoundingSphere();
    const m = new T.Mesh(g, this.mat);
    m.castShadow = this.level > 1;
    m.receiveShadow = true;
    return m;
  }
  /** What hangs on the walls of this building at this moment. */
  trim(id: number): T.BufferGeometry | null {
    const m = this.group.visible ? this.kept.get(id)?.mesh : null;
    return m?.visible ? m.geometry : null;
  }
  private drop(id: number, k: Kept) {
    if (k.mesh) {
      this.group.remove(k.mesh);
      k.mesh.geometry.dispose();
    }
    this.kept.delete(id);
  }
  /** Once per picture. `l`: buildings of the map; `x`, `z`: what the camera looks at; `wide`: how much of it is seen. */
  frame(l: Iterable<BuildingDTO>, x: number, z: number, wide: number) {
    const on = this.level > 0 && wide < NEAR;
    this.group.visible = on;
    if (!on) {
      uni.relief.value = 0;
      return;
    }
    this.tick++;
    const from = performance.now(),
      reach = Math.max(5, wide * 1.7),
      near: [number, BuildingDTO][] = [];
    for (const b of l) {
      const d = Math.hypot(b.x + b.n / 2 - x, b.y + b.n / 2 - z);
      if (d < reach + b.n) near.push([d, b]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, b] of near) {
      // Hundreds of houses around: each is read again one picture in twelve, or when the
      // town sends it anew.
      const had = this.kept.get(b.id);
      if (had?.of === b && (this.tick + b.id) % 12) {
        had.used = this.tick;
        if (had.mesh) had.mesh.visible = true;
        continue;
      }
      const sign = [
          b.type,
          b.lv,
          b.f,
          b.n,
          b.g,
          b.s,
          b.e,
          b.look,
          b.q,
          b.st,
          b.ext,
          b.gen,
          b.m,
          b.rag,
          b.age,
          b.till ? 1 : 0,
        ].join(),
        k = had;
      if (k?.sign === sign) {
        k.of = b;
        k.used = this.tick;
        if (k.mesh) k.mesh.visible = true;
        continue;
      }
      // Three milliseconds a picture: the street gets its relief in a second or so.
      if (performance.now() - from > 3) break;
      if (k) this.drop(b.id, k);
      let mesh: T.Mesh | null = null;
      if (!b.till && !b.st) {
        if (this.job?.id !== b.id || this.job.sign !== sign) this.job = { id: b.id, sign, run: this.make(b) };
        let r = this.job.run.next();
        while (!r.done && performance.now() - from < 3) r = this.job.run.next();
        // The rest at the next picture.
        if (!r.done) break;
        mesh = r.value;
        this.job = null;
      }
      if (mesh) this.group.add(mesh);
      this.kept.set(b.id, { mesh, sign, of: b, used: this.tick });
    }
    for (const [id, k] of this.kept)
      if (k.used !== this.tick) {
        if (k.mesh) k.mesh.visible = false;
        if (this.kept.size > KEEP || this.tick - k.used > 900) this.drop(id, k);
      }
    // The painted balconies and shutters step back once the real ones are there.
    uni.relief.value += (1 - uni.relief.value) * 0.12;
  }
}
