/**
 * A building under the bucket of a machine. The very model that stood there is cut into blocks (drive/frame.ts says which
 * ones hold and which fall), with floors, partitions and painted rooms behind its walls. Blocks fall on the graphics card,
 * from the second they let go; what lies on the ground is real rubble, poured on the site.
 */
import * as T from 'three';
import { FLOOR, Frame, WALL } from '../drive/frame.ts';
import { GRAVITY } from '../drive/scale.ts';
import { SITE, type Soil } from '../drive/soil.ts';
import { shatter } from './crumble.ts';
import type { Shape } from './openings.ts';
import { SIZES } from './snug.ts';

/** Most triangles in a building being torn down, and the smallest block, in cells. */
const FINEST = 26000,
  LEAST = 0.1;
/** Whatever is lower than this is the yard: paving, kerbs, lawns, the slab the house stands on. */
const KERB = 0.1;
/** Earth a block of wall, floor or partition makes once broken, in cubic cells. */
const HEAP = [0, 0.00034, 0.00026, 0.00014];
/** Paint and paper of the rooms, plaster of the ceilings, bare edge of the floors. */
const ROOMS = ['#e6dcc8', '#c9d6d3', '#d9c1a5', '#b9c7a8', '#d8b8b0', '#cfd3dc', '#e8d9a8', '#bfae9c'],
  SLAB = '#a9a49a',
  BRICK = '#9a6a54';
const MOVE = `
attribute vec3 aC; attribute vec4 aR; attribute vec4 aS; uniform float uT; varying float vPlot;
mat3 mTurn; vec3 mAt; float mBig;
mat3 roll(vec3 a, float t) {
  float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(k*a.x*a.x+c, k*a.x*a.y+s*a.z, k*a.x*a.z-s*a.y, k*a.x*a.y-s*a.z, k*a.y*a.y+c, k*a.y*a.z+s*a.x, k*a.x*a.z+s*a.y, k*a.y*a.z-s*a.x, k*a.z*a.z+c);
}
void wreck() {
  mTurn = mat3(1.0); mAt = aC; mBig = 1.0; vPlot = aS.x < -1.5 ? 1.0 : 0.0;
  if (aS.x < 0.0) return;
  float t = max(0.0, uT - aS.x), drop = max(0.0, aC.y - aS.y), land = sqrt(2.0 * drop / ${GRAVITY.toFixed(3)}), fly = min(t, land), s = max(0.0, t - land);
  // In the air it goes on with the push it was given; on the ground it rolls to a stop.
  mAt.xz += aS.zw * (fly + (1.0 - exp(-s * 6.0)) / 6.0);
  mAt.y = aC.y - 0.5 * ${GRAVITY.toFixed(3)} * fly * fly + exp(-s * 7.0) * abs(sin(s * 10.0)) * 0.05 * aR.z * step(0.001, s) * min(1.0, drop * 3.0);
  mTurn = roll(normalize(vec3(aR.x - 0.5, 0.3 * (aR.y - 0.5), aR.w - 0.5) + 1e-4), (0.6 + aR.z * 3.0) * fly + (1.0 - exp(-s * 6.0)) * (aR.w - 0.5) * 3.0);
  // Half of what comes down is dust and crumbs: pieces lie smaller than they stood.
  mBig = 1.0 - 0.4 * smoothstep(0.0, 0.15, s);
  if (aS.y < -90.0) mBig = 0.0;
}`;

export interface Falling {
  t: number;
  x: number;
  z: number;
  vol: number;
  k: number;
}
export class Wreck {
  readonly mesh: T.Mesh;
  readonly frame: Frame;
  private u = { uT: { value: 0 } };
  private clock = 0;
  /** Lowest corner of the blocks, in the frame of the model. */
  private o: [number, number, number];
  private size: number;
  /** Triangles of each block: first corner and how many. */
  private runs = new Map<number, [number, number]>();
  private aS: T.BufferAttribute;
  /** Blocks on their way down, then lying about. */
  private falls: Falling[] = [];
  private lying: { i: number; x: number; z: number; y: number }[] = [];
  private turn = 0;
  private inv = new T.Matrix4();
  private p = new T.Vector3();
  /** The plot was handed back to the ground. */
  cleared = false;
  /** Radius on the ground, in cells. */
  readonly reach: number;
  /** How many blocks stood on the first day. */
  readonly whole: number;
  /** Where dust rises: x, y, z on the map, and how much. */
  readonly dust: [number, number, number, number][] = [];
  constructor(
    q: Shape,
    /** Place of the plot on the map: middle and level. */
    readonly at: { x: number; y: number; z: number; id: number },
    /** Corner of the site on the map. */
    private site: { x: number; z: number },
    shell: T.Material,
    broken: { value: T.Texture },
    strong: number,
  ) {
    const local = !!q.at,
      // The yard and its paving stay on the ground, whatever happens to the house.
      [up, plot] = [false, true].map((low) => piece(q, (local ? 0 : at.y) + KERB, low)),
      cut = shatter(up, at.id % 1000, LEAST, FINEST),
      s = (this.size = cut.userData.cube as number),
      aC = cut.getAttribute('aC'),
      n = aC.count,
      floor = local ? 0 : at.y;
    let [x0, y0, z0, x1, y1, z1] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = 0; i < n; i += 3) {
      x0 = Math.min(x0, aC.getX(i));
      y0 = Math.min(y0, aC.getY(i));
      z0 = Math.min(z0, aC.getZ(i));
      x1 = Math.max(x1, aC.getX(i));
      y1 = Math.max(y1, aC.getY(i));
      z1 = Math.max(z1, aC.getZ(i));
    }
    // One empty row all around: what lies outside is outside.
    this.o = [x0 - s * 1.5, y0 - s * 0.5, z0 - s * 1.5];
    const dims: [number, number, number] = [
        Math.round((x1 - x0) / s) + 3,
        Math.round((y1 - y0) / s) + 1,
        Math.round((z1 - z0) / s) + 3,
      ],
      of = (x: number, y: number, z: number) => {
        const [a, b, c] = [x, y, z].map((v, k) => Math.floor((v - this.o[k]) / s));
        return (b * dims[2] + c) * dims[0] + a;
      },
      own = new Int32Array(n / 3);
    for (let i = 0; i < n; i += 3) own[i / 3] = of(aC.getX(i), aC.getY(i), aC.getZ(i));
    this.frame = new Frame(new Set(own), dims, s, strong);
    this.whole = this.frame.count;
    this.reach = (Math.max(dims[0], dims[2]) * s) / 2 + 0.05;
    const geo = this.furnish(cut, own, floor, plot);
    cut.dispose();
    this.aS = geo.getAttribute('aS') as T.BufferAttribute;
    const u = { ...this.u, uSiteAt: { value: new T.Vector2(site.x, site.z) }, uBroken: broken },
      teach = (m: T.Material, normals: boolean): T.Material => {
        const before = m.onBeforeCompile.bind(m);
        m.onBeforeCompile = (h, r) => {
          before(h, r);
          Object.assign(h.uniforms, u);
          h.vertexShader = h.vertexShader
            .replace('#include <common>', `#include <common>\n${MOVE}`)
            .replace(
              '#include <project_vertex>',
              `wreck(); transformed = mAt + mTurn * ((position - aC) * mBig);\n${normals ? 'vNormal = normalize(normalMatrix * mTurn * objectNormal);' : ''}\n#include <project_vertex>`,
            );
          if (normals)
            h.fragmentShader = h.fragmentShader
              .replace(
                '#include <common>',
                '#include <common>\nvarying float vPlot; uniform sampler2D uBroken; uniform vec2 uSiteAt;',
              )
              .replace(
                '#include <clipping_planes_fragment>',
                `#include <clipping_planes_fragment>\nif (vPlot > 0.5 && texture2D(uBroken, (vG - uSiteAt) / ${SITE}.0).r > 0.5) discard;`,
              );
        };
        m.customProgramCacheKey = () => `wreck/${m.type}`;
        const make = m.userData.make as (() => T.Material) | undefined;
        if (make) m.userData.make = () => teach(make(), normals);
        return m;
      };
    this.mesh = new T.Mesh(geo, teach(shell, true));
    this.mesh.customDepthMaterial = teach(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), false);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    if (q.at) {
      this.mesh.matrixAutoUpdate = false;
      this.mesh.matrix.copy(q.at);
      this.mesh.matrixWorldNeedsUpdate = true;
      this.inv.copy(q.at).invert();
    }
  }
  /**
   * Puts the triangles in the order of the blocks and adds what nobody saw from outside: floors with their bare edges,
   * partitions, and the painted side of the walls.
   */
  private furnish(cut: T.BufferGeometry, own: Int32Array, base: number, plot: T.BufferGeometry) {
    const f = this.frame,
      s = this.size,
      names = ['position', 'normal', 'color', 'glow', 'win', 'aC', 'aR'],
      data: number[][] = names.map(() => []),
      sizes = names.map((n) => cut.getAttribute(n).itemSize),
      by = new Map<number, number[]>();
    own.forEach((b, t) => {
      const l = by.get(b);
      if (l) l.push(t);
      else by.set(b, [t]);
    });
    const c = new T.Color(),
      mid = (i: number) => f.place(i).map((v, k) => this.o[k] + (v + 0.5) * s) as [number, number, number],
      luck = (i: number, k: number) => {
        const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
    let count = 0;
    const quad = (i: number, m: number[], u: number[], v: number[], nor: number[], col: string) => {
      const r = [0, 1, 2, 3].map((k) => luck(i, k)),
        p = (a: number, b: number) => m.map((q, k) => q + u[k] * a + v[k] * b);
      c.set(col);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const l = [p(a, b), nor, [c.r, c.g, c.b], [0.12], [0, 0, 0], mid(i), r];
        for (const [k, q] of l.entries()) data[k].push(...q);
        count++;
      }
    };
    for (let i = 0; i < f.kind.length; i++) {
      const kind = f.kind[i];
      if (!kind) continue;
      const from = count;
      for (const t of by.get(i) ?? [])
        for (let k = t * 3; k < t * 3 + 3; k++) {
          names.forEach((n, q) => {
            const a = cut.getAttribute(n).array;
            for (let j = 0; j < sizes[q]; j++) data[q].push(a[k * sizes[q] + j]);
          });
          count++;
        }
      const m = mid(i),
        [x, y, z] = f.place(i),
        h = s / 2,
        // One colour for a whole flat, another one next door and upstairs.
        room = ROOMS[(((x + 2) >> 2) * 3 + ((z + 2) >> 2) * 5 + Math.floor(((m[1] - base) / 0.3) * 7)) & 7];
      if (kind === FLOOR) {
        const t = 0.014;
        quad(i, [m[0], m[1] + t, m[2]], [h, 0, 0], [0, 0, -h], [0, 1, 0], '#8d6f52');
        quad(i, [m[0], m[1] - t, m[2]], [h, 0, 0], [0, 0, h], [0, -1, 0], '#ddd8cc');
        for (const [a, b] of SIDES)
          if (f.kind[f.index(x + a, y, z + b)] !== WALL)
            quad(i, [m[0] + a * h, m[1], m[2] + b * h], [b * h, 0, -a * h], [0, t, 0], [a, 0, b], SLAB);
      } else if (kind !== WALL) {
        // A partition runs one way, or both where two of them cross.
        for (const [a, b] of [
          [1, 0],
          [0, 1],
        ]) {
          const on = [1, -1].some((d) => f.kind[f.index(x + b * d, y, z + a * d)] > 0);
          if (!on) continue;
          for (const d of [-1, 1])
            quad(
              i,
              [m[0] + a * 0.008 * d, m[1], m[2] + b * 0.008 * d],
              [b * h * d, 0, -a * h * d],
              [0, h, 0],
              [a * d, 0, b * d],
              room,
            );
        }
      } else
        for (const [a, b] of SIDES) {
          const j = f.index(x + a, y, z + b);
          // The room behind this wall, seen once the other side is gone; and the bricks of the wall itself.
          if (j >= 0 && f.kind[j] !== WALL && this.within(x + a, y, z + b)) {
            quad(i, [m[0] + a * h * 0.9, m[1], m[2] + b * h * 0.9], [b * h, 0, -a * h], [0, h, 0], [a, 0, b], room);
            quad(i, [m[0] + a * h * 0.6, m[1], m[2] + b * h * 0.6], [b * h, 0, -a * h], [0, h, 0], [a, 0, b], BRICK);
          }
        }
      this.runs.set(i, [from, count - from]);
    }
    const yard = count;
    for (let k = 0; k < plot.getAttribute('position').count; k++, count++)
      names.forEach((n, q) => {
        // Each corner is a block of its own, that never moves.
        const a = plot.getAttribute(n === 'aC' ? 'position' : n);
        for (let j = 0; j < sizes[q]; j++) data[q].push(a ? a.getComponent(k, j) : 0);
      });
    const g = new T.BufferGeometry();
    for (const [k, n] of names.entries()) g.setAttribute(n, new T.BufferAttribute(new Float32Array(data[k]), sizes[k]));
    const aS = new Float32Array(count * 4).fill(0);
    for (let i = 0; i < count; i++) aS[i * 4] = i < yard ? -1 : -2;
    g.setAttribute('aS', new T.BufferAttribute(aS, 4));
    return g;
  }
  private within(x: number, y: number, z: number) {
    const f = this.frame;
    for (let Y = y + 1; Y < f.ny; Y++) if (f.kind[f.index(x, Y, z)]) return true;
    return false;
  }
  /** Block at a place of the map, or -1 where nothing stands. */
  block(x: number, y: number, z: number): number {
    const p = this.p.set(x, y, z).applyMatrix4(this.inv),
      s = this.size,
      i = this.frame.index(
        Math.floor((p.x - this.o[0]) / s),
        Math.floor((p.y - this.o[1]) / s),
        Math.floor((p.z - this.o[2]) / s),
      );
    return i >= 0 && this.frame.kind[i] ? i : -1;
  }
  /** Anything standing here between two heights? */
  stands(x: number, z: number, low: number, high: number) {
    for (let y = low; y <= high; y += this.size * 0.8) if (this.block(x, y, z) >= 0) return true;
    return false;
  }
  /** `work` kilojoules against the block at this place, pushed along `dx, dz`. True once it gave way. */
  strike(x: number, y: number, z: number, work: number, dx: number, dz: number, soil: Soil): boolean {
    const i = this.block(x, y, z);
    if (i < 0) return false;
    const kind = this.frame.kind[i];
    if (!this.frame.strike(i, work)) return false;
    this.let(i, 0, kind, dx * 0.25, dz * 0.25, soil);
    this.shaky = true;
    return true;
  }
  private shaky = false;
  /** Lets go of a block: it falls to the ground below, pushed sideways a little. */
  private let(i: number, wait: number, kind: number, vx: number, vz: number, soil: Soil) {
    const s = this.size,
      [a, b, c] = this.frame.place(i),
      m = [this.o[0] + (a + 0.5) * s, this.o[1] + (b + 0.5) * s, this.o[2] + (c + 0.5) * s],
      w = this.p.set(m[0], m[1], m[2]).applyMatrix4(this.mesh.matrix).clone(),
      r = () => Math.random() - 0.5,
      [ux, uz] = [vx + r() * 0.09, vz + r() * 0.09],
      high = Math.max(0, w.y - soil.y(w.x - this.site.x, w.z - this.site.z)),
      fly = Math.sqrt((2 * high) / GRAVITY),
      [X, Z] = [w.x + ux * (fly + 1 / 6) - this.site.x, w.z + uz * (fly + 1 / 6) - this.site.z],
      ground = soil.y(X, Z) + 0.012,
      // Back into the frame of the model, where the shader works.
      e = this.inv.elements,
      run = this.runs.get(i);
    if (run) {
      for (let k = run[0]; k < run[0] + run[1]; k++)
        this.aS.setXYZW(k, this.clock + wait, ground - (w.y - m[1]), ux * e[0] + uz * e[8], ux * e[2] + uz * e[10]);
      this.aS.addUpdateRange(run[0] * 4, run[1] * 4);
      this.aS.needsUpdate = true;
      this.lying.push({ i, x: X, z: Z, y: ground });
    }
    this.falls.push({ t: this.clock + wait + fly, x: X, z: Z, vol: HEAP[kind], k: kind });
    if (Math.random() < 0.35) this.dust.push([w.x, w.y, w.z, 0.4]);
  }
  /** Goes on for `dt` seconds. Returns how hard the ground was hit, 0 to 1. */
  update(dt: number, soil: Soil): number {
    this.clock += dt;
    this.u.uT.value = this.clock;
    if (this.shaky) {
      this.shaky = false;
      const before = this.frame.kind.slice();
      for (const b of this.frame.drop()) this.let(b.i, b.wait, before[b.i], 0, 0, soil);
    }
    let hit = 0;
    if (this.falls.length)
      this.falls = this.falls.filter((q) => {
        if (q.t > this.clock) return true;
        // It breaks as it lands: what stays is a heap of bricks and plaster, that a bucket can load.
        soil.pour(q.x, q.z, q.vol, 0.07, 0.86);
        hit += q.vol * 90;
        if (Math.random() < 0.3) this.dust.push([q.x + this.site.x, soil.y(q.x, q.z), q.z + this.site.z, 1]);
        return false;
      });
    // Pieces lie on the heap, go down with it, and leave with the bucket.
    const l = this.lying,
      n = Math.min(l.length, 60);
    for (let k = 0; k < n; k++) {
      this.turn = (this.turn + 1) % l.length;
      const q = l[this.turn],
        run = this.runs.get(q.i)!;
      if (this.aS.getX(run[0]) > this.clock - 2) continue;
      const y = soil.y(q.x, q.z) + 0.008,
        gone = soil.crumbs(q.x, q.z) < 0.004;
      if (!gone && Math.abs(y - q.y) < 0.004) continue;
      const by = y - q.y;
      q.y = y;
      for (let v = run[0]; v < run[0] + run[1]; v++) this.aS.setY(v, gone ? -99 : this.aS.getY(v) + by);
      this.aS.addUpdateRange(run[0] * 4, run[1] * 4);
      this.aS.needsUpdate = true;
      if (gone) {
        l[this.turn] = l[l.length - 1];
        l.pop();
        if (!l.length) break;
      }
    }
    return Math.min(1, hit);
  }
  /** Share of the building already down. */
  get down() {
    return 1 - this.frame.left(this.whole);
  }
  dispose() {
    this.mesh.geometry.dispose();
    for (const m of [this.mesh.material as T.Material, this.mesh.customDepthMaterial]) m?.dispose();
  }
}
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** The triangles of one building, on their own: those that lie below `level`, or all the others. */
function piece(q: Shape, level: number, low: boolean): T.BufferGeometry {
  const g = new T.BufferGeometry(),
    ix = q.geo.index,
    pos = q.geo.getAttribute('position'),
    l: number[] = [];
  for (let i = q.from * 3; i < q.to * 3; i += 3) {
    const v = [i, i + 1, i + 2].map((k) => (ix ? ix.getX(k) : k));
    if (v.every((k) => pos.getY(k) < level) === low) l.push(...v);
  }
  for (const n of ['position', 'normal', 'color', 'glow', 'win']) {
    const a = q.geo.getAttribute(n);
    if (!a) continue;
    const k = SIZES[n],
      out = new Float32Array(l.length * k);
    l.forEach((v, i) => {
      for (let j = 0; j < k; j++) out[i * k + j] = a.getComponent(v, j);
    });
    g.setAttribute(n, new T.BufferAttribute(out, k));
  }
  return g;
}
