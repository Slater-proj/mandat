/**
 * Retaining walls: where a plot stands higher than the land beside it, courses of stone hold its earth, as in any town
 * built on a slope. Without them a garden would end like a tray laid on the grass.
 */
import { type BuildingDTO, idx, inMap, MAP, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import type { Job } from './errands.ts';
import { Kit } from './models.ts';

/** Drop from which earth needs a wall, and above which it is a platform on its own legs, in cells. */
const LEAST = 0.028,
  MOST = 1.1;
/** Height of a course, thickness of the wall, slab on top. */
const COURSE = 0.036,
  THICK = 0.03,
  COPING = 0.014;
const STONES = ['#9a9a90', '#a8a79b', '#8d8e86', '#9b978b', '#a5a092'] as const;
/** Outwards from a cell, north, south, west, east. */
const SIDES = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
] as const;
export interface Levels {
  yBase(x: number, y: number, n: number): number;
  yAt(x: number, z: number): number;
  yRoad(x: number, z: number): number;
}
/** One wall to raise: middle of the side of a cell, direction outwards, level of its top, ground at both ends. */
export interface Bank {
  x: number;
  z: number;
  dx: number;
  dz: number;
  top: number;
  low: [number, number];
}
/** Every side of a plot that needs a wall. */
export function banks(l: Iterable<BuildingDTO>, g: Levels): Bank[] {
  const out: Bank[] = [];
  for (const b of l) {
    const top = g.yBase(b.x, b.y, b.n);
    for (let y = b.y; y < b.y + b.n; y++)
      for (let x = b.x; x < b.x + b.n; x++)
        for (const [dx, dz] of SIDES) {
          const [X, Z] = [x + dx, y + dz];
          if (!inMap(X, Z)) continue;
          const i = idx(X, Z),
            near = S.at[i];
          // A platform at sea and a quay have their own way of standing.
          if (near === b.id || S.h[i] < WATER || S.h[idx(x, y)] < WATER) continue;
          const o = near ? S.buildings.get(near) : undefined,
            at = (u: number) => {
              const [px, pz] = [
                Math.min(MAP - 0.01, x + 0.5 + dx * 0.56 + dz * u),
                Math.min(MAP - 0.01, y + 0.5 + dz * 0.56 + dx * u),
              ];
              return o ? g.yBase(o.x, o.y, o.n) : S.road[i] || S.rail[i] ? g.yRoad(px, pz) : g.yAt(px, pz);
            },
            low: [number, number] = [at(-0.49), at(0.49)],
            drop = top - Math.min(...low);
          if (drop > LEAST && drop < MOST) out.push({ x: x + 0.5 + dx * 0.5, z: y + 0.5 + dz * 0.5, dx, dz, top, low });
        }
  }
  return out;
}
/** Lays the stones of one wall, course by course from the top, down to a little under the grass. */
function raise(k: Kit, q: Bank) {
  const { x, z, dx, dz, top, low } = q,
    wide = 1,
    // Inside its own plot: the neighbour gives nothing away.
    [cx, cz] = [x - dx * THICK * 0.5, z - dz * THICK * 0.5],
    stone = (u: number, w: number, y: number, h: number, t: number, c: string) =>
      k.box(cx + dz * u, y, cz + dx * u, dz ? w : t, h, dz ? t : w, c as (typeof STONES)[number]);
  // Joints would be thinner than a pixel: a dark core shows between the stones.
  const foot = Math.min(...low) - 0.03;
  stone(0, wide, foot, top - foot, THICK * 0.72, '#5f594e');
  for (let y = top - COURSE; y > foot - COURSE; y -= COURSE)
    for (let u = -0.5 - k.rnd() * 0.05; u < 0.5; ) {
      const w = 0.055 + k.rnd() * 0.065,
        [a, b] = [Math.max(-0.5, u), Math.min(0.5, u + w)],
        m = (a + b) / 2;
      if (b - a > 0.012 && y + COURSE > low[0] + (low[1] - low[0]) * (m + 0.5) - 0.015)
        stone(m, b - a - 0.0035, y + 0.0015, COURSE - 0.003, THICK * (0.9 + k.rnd() * 0.22), STONES[(k.rnd() * 5) | 0]);
      u += w;
    }
  for (let i = 0; i < 5; i++) stone(-0.4 + i * 0.2, 0.197, top - 0.002, COPING, THICK * 1.35, '#b5ae9e');
}
/** Side of a block of walls, in cells: only the blocks where something changed are laid again. */
const BLOCK = 16;
export class Terraces {
  private blocks = new Map<number, { key: string; mesh: T.Mesh }>();
  constructor(
    private scene: T.Scene,
    private mat: T.Material,
  ) {}
  /** Raises the walls again wherever plots or land have moved, a few milliseconds at a time. */
  *build(l: Iterable<BuildingDTO>, g: Levels): Job {
    const all = new Map<number, Bank[]>(),
      plots = [...l];
    for (let n = 0; n < plots.length; n += 60) {
      for (const q of banks(plots.slice(n, n + 60), g)) {
        const at = Math.floor(q.z / BLOCK) * 64 + Math.floor(q.x / BLOCK),
          o = all.get(at);
        if (o) o.push(q);
        else all.set(at, [q]);
      }
      yield;
    }
    for (const [at, b] of this.blocks)
      if (!all.has(at)) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        this.blocks.delete(at);
      }
    for (const [at, list] of all) {
      const key = list.map((q) => [q.x, q.z, q.top, ...q.low].map((v) => v.toFixed(2)).join()).join('/');
      let b = this.blocks.get(at);
      if (b?.key === key) continue;
      yield;
      b = this.blocks.get(at);
      const k = new Kit(7 + at);
      for (const q of list) raise(k, q);
      if (b) b.mesh.geometry.dispose();
      else {
        b = { key, mesh: new T.Mesh(undefined, this.mat) };
        b.mesh.castShadow = b.mesh.receiveShadow = true;
        this.scene.add(b.mesh);
        this.blocks.set(at, b);
      }
      b.key = key;
      b.mesh.geometry = k.build();
    }
  }
}
