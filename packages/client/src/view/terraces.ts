/**
 * Retaining walls: where a plot stands higher than the land beside it, courses of stone hold its earth, as in any town
 * built on a slope. Without them a garden would end like a tray laid on the grass.
 */
import { type BuildingDTO, idx, inMap, MAP, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import type { Job } from './errands.ts';
import { Kit } from './models.ts';
import { snug, snugly } from './snug.ts';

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
/**
 * Lays the stones of one wall, course by course from the top, down to a little under the grass. Only the face and the top
 * of a stone are ever seen: its back is in the wall. `plain`: from afar, one face stands for all of them.
 */
export function raise(k: Kit, q: Bank, plain = false) {
  const { x, z, dx, dz, top, low } = q,
    // Inside its own plot: the neighbour gives nothing away.
    [cx, cz] = [x - dx * THICK * 0.5, z - dz * THICK * 0.5],
    stone = (u: number, w: number, y: number, h: number, t: number, c: string) =>
      k.box(cx + dz * u, y, cz + dx * u, dz ? w : t, h, dz ? t : w, c as (typeof STONES)[number]),
    // Along the wall to the right, seen from outside; `o`: how far out of its middle.
    s = dz || -dx,
    at = (u: number, y: number, o: number) => [
      cx + Math.abs(dz) * u * s + dx * o,
      y,
      cz + Math.abs(dx) * u * s + dz * o,
    ],
    foot = Math.min(...low) - 0.03,
    face = (m: number, w: number, y: number, h: number, o: number, c: string) => {
      const [l, r] = [m * s - w / 2, m * s + w / 2];
      k.quad([at(l, y, o), at(r, y, o), at(r, y + h, o), at(l, y + h, o)], c);
    };
  if (plain) face(0, 1, foot, top - foot, THICK * 0.5, STONES[0]);
  else {
    // Joints would be thinner than a pixel: a dark core shows between the stones.
    face(0, 1, foot, top - foot, THICK * 0.36, '#5f594e');
    for (let y = top - COURSE; y > foot - COURSE; y -= COURSE)
      for (let u = -0.5 - k.rnd() * 0.05; u < 0.5; ) {
        const w = 0.055 + k.rnd() * 0.065,
          [a, b] = [Math.max(-0.5, u), Math.min(0.5, u + w)],
          m = (a + b) / 2;
        if (b - a > 0.012 && y + COURSE > low[0] + (low[1] - low[0]) * (m + 0.5) - 0.015) {
          const [o, c, W] = [THICK * (0.45 + k.rnd() * 0.11), STONES[(k.rnd() * 5) | 0], b - a - 0.0035],
            [h, l, r] = [y + COURSE - 0.0015, m * s - W / 2, m * s + W / 2];
          face(m, W, y + 0.0015, COURSE - 0.003, o, c);
          k.quad([at(l, h, o), at(r, h, o), at(r, h, THICK * 0.36), at(l, h, THICK * 0.36)], c);
        }
        u += w;
      }
  }
  // The slabs on top, cut to length.
  for (let i = 0; i < (plain ? 1 : 5); i++)
    stone(plain ? 0 : -0.4 + i * 0.2, plain ? 1 : 0.197, top - 0.002, COPING, THICK * 1.35, '#b5ae9e');
}
/** Side of a block of walls, in cells: only the blocks where something changed are laid again. */
const BLOCK = 16,
  /** Width of view, or distance to a walker, from which the joints are thinner than a pixel. */
  FAR = 19;
interface Block {
  key: string;
  list: Bank[];
  /** Stone by stone: only laid once somebody comes close, and taken away again. All of a region would fill a card. */
  mesh: T.Mesh;
  far: T.Mesh;
  laid: boolean;
  /** Its stones show the walls as they were: they stay until the new ones are ready. */
  due: boolean;
}
export class Terraces {
  private blocks = new Map<number, Block>();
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
        for (const m of [b.mesh, b.far]) {
          this.scene.remove(m);
          m.geometry.dispose();
        }
        this.blocks.delete(at);
      }
    for (const [at, list] of all) {
      const key = list.map((q) => [q.x, q.z, q.top, ...q.low].map((v) => v.toFixed(2)).join()).join('/');
      let b = this.blocks.get(at);
      if (b?.key === key) continue;
      yield;
      b = this.blocks.get(at);
      const plain = new Kit(7 + at);
      for (const q of list) raise(plain, q, true);
      if (b) b.far.geometry.dispose();
      else {
        const [mesh, far] = [new T.Mesh(undefined, this.mat), new T.Mesh(undefined, this.mat)];
        // The plot they hold already casts the shadow of all of it.
        b = { key, list, mesh, far, laid: false, due: true };
        mesh.receiveShadow = far.receiveShadow = true;
        mesh.visible = false;
        this.scene.add(b.mesh, b.far);
        this.blocks.set(at, b);
      }
      Object.assign(b, { key, list, due: true });
      b.far.geometry = snug(plain.build());
      if (this.job?.at === at) this.job = null;
    }
  }
  private job: { at: number; run: Generator<void, T.BufferGeometry, void> } | null = null;
  private *lay(at: number, { list }: Block) {
    const k = new Kit(7 + at);
    for (const [n, q] of list.entries()) {
      raise(k, q);
      if (n % 4 === 3) yield;
    }
    return yield* snugly(k.build());
  }
  /** Seen from under the ground, nothing stands. */
  hide(on: boolean) {
    this.off = on;
  }
  private off = false;
  /** Once per picture. `walk`: somebody is on the ground, at x, z; otherwise `wide` is how much the picture shows. */
  frame(x: number, z: number, wide: number, walk: boolean) {
    let [best, want] = [1e9, -1];
    for (const [at, b] of this.blocks) {
      const [X, Z] = [(at % 64) * BLOCK, Math.floor(at / 64) * BLOCK],
        d = Math.hypot(Math.max(X - x, 0, x - X - BLOCK), Math.max(Z - z, 0, z - Z - BLOCK)),
        near = walk ? d < FAR : wide < FAR && d < wide * 1.6 + 2;
      b.mesh.visible = near && b.laid && !this.off;
      b.far.visible = !(near && b.laid) && !this.off;
      if (near && (b.due || !b.laid) && d < best) {
        best = d;
        want = at;
      } else if (b.laid && d > FAR * 2.5) {
        b.laid = false;
        b.mesh.geometry.dispose();
        b.mesh.geometry = new T.BufferGeometry();
      }
    }
    // One block at a time, a few milliseconds per picture: until then the plain wall stands there.
    this.job ??= want < 0 ? null : { at: want, run: this.lay(want, this.blocks.get(want)!) };
    const { job } = this,
      from = performance.now();
    while (job && this.job && performance.now() - from < (walk ? 1.5 : 3)) {
      const r = job.run.next();
      if (!r.done) continue;
      const b = this.blocks.get(job.at);
      this.job = null;
      if (!b) r.value.dispose();
      else {
        b.mesh.geometry.dispose();
        b.mesh.geometry = r.value;
        Object.assign(b, { laid: true, due: false });
      }
    }
  }
}
