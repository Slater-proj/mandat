/**
 * The low walls, sandbags, logs and barriers of `shared/works.ts`, drawn around whoever fights on foot, climbed by them,
 * chipped by bullets and thrown down by shells. Stones and bags are laid one by one, then drawn by instances.
 */
import { type Ground, gapTo, idx, inMap, MAP, PARAPETS, type Parapet, type ParapetKind, workAt } from '@mandat/shared';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, type Matter, type Meet, type V3 } from '../drive/ballistics.ts';
import type { Block } from '../drive/trooper.ts';
import { boulder } from './real.ts';

type Paint = (x: number, y: number, z: number, n: T.Vector3) => [number, number, number];
/** What each is made of, share of its thickness that is really solid, and joules it takes before it falls. */
const STUFF: Record<ParapetKind, { matter: Matter; full: number; hold: number }> = {
  bags: { matter: 'sand', full: 1, hold: 9e5 },
  stone: { matter: 'stone', full: 0.9, hold: 5e5 },
  jersey: { matter: 'concrete', full: 0.75, hold: 1.8e6 },
  logs: { matter: 'wood', full: 0.85, hold: 9e5 },
  rock: { matter: 'stone', full: 1, hold: 4e6 },
  crates: { matter: 'wood', full: 0.12, hold: 1.6e5 },
  bales: { matter: 'straw', full: 1, hold: 3e5 },
};
const rng = (s: number) => () => {
  s = (s * 16807) % 2147483647;
  return s / 2147483647;
};
/** A block with rounded faces: `e` 2 is an egg, 6 nearly a brick. `rough`: how far its skin wanders. */
function lump(w: number, h: number, d: number, e: number, rough: number, rnd: () => number, n = 1): T.BufferGeometry {
  const g = new T.IcosahedronGeometry(1, n).toNonIndexed(),
    p = g.attributes.position,
    k = [rnd() * 9, rnd() * 9, rnd() * 9],
    pow = (v: number) => Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      s =
        (pow(x) + pow(y) + pow(z)) ** (-1 / e) *
        (1 + rough * (Math.sin(x * 3.1 + k[0]) + Math.sin(y * 4.3 + k[1]) + Math.sin(z * 3.7 + k[2])) * 0.33);
    p.setXYZ(i, (x * s * w) / 2, (y * s * h) / 2, (z * s * d) / 2);
  }
  g.computeVertexNormals();
  return smooth(g);
}
/** Normals shared by the corners that touch: no facets on a pebble. */
function smooth(g: T.BufferGeometry) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    m = new Map<string, T.Vector3>(),
    key = (i: number) => `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i),
      v = m.get(k) ?? new T.Vector3();
    m.set(k, v.add(new T.Vector3(n.getX(i), n.getY(i), n.getZ(i))));
  }
  for (let i = 0; i < p.count; i++) {
    const v = m.get(key(i))!.clone().normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const put = (g: T.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => {
  g.rotateX(rx).rotateY(ry).rotateZ(rz);
  return g.translate(x, y, z);
};
function paint(g: T.BufferGeometry, f: Paint): T.BufferGeometry {
  const p = g.attributes.position,
    n = g.attributes.normal,
    c = new Float32Array(p.count * 3),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++)
    c.set(f(p.getX(i), p.getY(i), p.getZ(i), v.set(n.getX(i), n.getY(i), n.getZ(i))), i * 3);
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
}
/** The shapes are cut a little larger than life, where their stones and seams were set, then reduced. */
const LARGE = 1.4,
  drawn = (k: ParapetKind) => {
    const { long, wide, tall } = PARAPETS[k];
    return { long: long * LARGE, wide: wide * LARGE, tall: tall * LARGE };
  };
/** Lengths of the shapes below are those of `PARAPETS`: x along, y up, z across. `n`: detail, 0 from afar. */
const SHAPES: Record<ParapetKind, (n: number) => T.BufferGeometry> = {
  stone(n) {
    const { long, wide, tall } = drawn('stone'),
      l: T.BufferGeometry[] = [],
      rnd = rng(77),
      rows = n ? 5 : 3,
      h = tall / rows;
    for (let r = 0; r < rows; r++) {
      const thin = wide * (1.12 - r * 0.05),
        last = r === rows - 1;
      for (const side of last ? [0] : [-1, 1]) {
        let x = -long - (r % 2) * 0.008;
        while (x < long - 0.004) {
          const w = (0.018 + rnd() * 0.022) * (last ? 1.15 : 1) * (n ? 1 : 2.2),
            t = 0.85 + rnd() * 0.3;
          l.push(
            paint(
              put(
                lump(w * 1.04, h * 1.16, thin * (last ? 2.1 : 1.12), 4.5, 0.16, rnd, n),
                Math.min(long - w * 0.3, x + w / 2),
                h * (r + 0.5) + (rnd() - 0.5) * 0.0016,
                side * thin * 0.5 + (rnd() - 0.5) * 0.003,
                (rnd() - 0.5) * 0.12,
                (rnd() - 0.5) * 0.14,
                (rnd() - 0.5) * 0.1,
              ),
              () => [0.3 * t, 0.285 * t, 0.25 * t],
            ),
          );
          x += w;
        }
      }
    }
    return mergeGeometries(l);
  },
  bags(n) {
    const { long, wide, tall } = drawn('bags'),
      l: T.BufferGeometry[] = [],
      rnd = rng(31),
      rows = 7,
      h = tall / rows,
      w = (long * 2) / 6;
    for (let r = 0; r < rows; r++) {
      const odd = r % 2,
        cut = r > 4 ? (r - 4) * 0.35 : 0;
      for (const side of [-1, 1])
        for (let i = 0; i < 6 - odd; i++) {
          const x = -long + w * (i + 0.5 + odd * 0.5);
          if (Math.abs(x) > long - cut * w) continue;
          const t = 0.86 + rnd() * 0.26,
            g = lump(w * 1.02, h * 1.42, wide * 1.08, 3, 0.05, rnd, n);
          l.push(
            paint(
              put(
                g,
                x + (rnd() - 0.5) * 0.004,
                h * (r + 0.52),
                side * wide * 0.52 * (1.06 - r * 0.028) + (rnd() - 0.5) * 0.003,
                (rnd() - 0.5) * 0.14,
                0,
                (rnd() - 0.5) * 0.09,
              ),
              // Seam and shade at the ends of each bag.
              (px) => {
                const e = 0.72 + 0.28 * Math.min(1, (w / 2 - Math.abs(px - x)) / (w * 0.16) + 0.2);
                return [0.36 * t * e, 0.3 * t * e, 0.2 * t * e];
              },
            ),
          );
        }
    }
    return mergeGeometries(l);
  },
  jersey(n) {
    const { long, wide, tall } = drawn('jersey'),
      l: T.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const k = new T.Shape(
          (
            [
              [-1, 0],
              [-1, 0.09],
              [-0.52, 0.34],
              [-0.3, 0.97],
              [-0.24, 1],
              [0.24, 1],
              [0.3, 0.97],
              [0.52, 0.34],
              [1, 0.09],
              [1, 0],
            ] as const
          ).map(([z, y]) => new T.Vector2(z * wide, y * tall)),
        ),
        g = new T.ExtrudeGeometry(k, {
          depth: long - 0.006,
          bevelEnabled: n > 0,
          bevelSize: 0.0014,
          bevelThickness: 0.0014,
          bevelOffset: -0.0014,
          bevelSegments: 1,
          steps: n ? 6 : 1,
        });
      g.translate(0, 0, -(long - 0.006) / 2).rotateY(Math.PI / 2);
      l.push(
        paint(put(g, s * (long / 2), 0, s * 0.0014, s * 0.012), (x, y, z) => {
          // Rain has run down it for years; tyres have rubbed its foot.
          const run = Math.sin(x * 310) * Math.sin(x * 127 + 2) * 0.5 + 0.5,
            t = 0.42 - run * 0.09 * (y / tall) - (y < tall * 0.2 ? 0.12 : 0) + Math.sin(z * 90) * 0.01;
          return [t, t * 0.985, t * 0.94];
        }),
      );
    }
    return mergeGeometries(l);
  },
  logs(n) {
    const { long, wide, tall } = drawn('logs'),
      l: T.BufferGeometry[] = [],
      rnd = rng(9),
      r = tall / (2 + Math.sqrt(3) * 1.75),
      row = (y: number, count: number) => {
        for (let i = 0; i < count; i++) {
          const z = (i - (count - 1) / 2) * r * 2.02,
            half = long * (0.94 + rnd() * 0.1),
            q = r * (0.9 + rnd() * 0.14),
            g = new T.CylinderGeometry(q * 0.96, q * 1.04, half * 2, n ? 16 : 7, n ? 10 : 1).toNonIndexed(),
            p = g.attributes.position,
            a = rnd() * 6;
          for (let v = 0; v < p.count; v++) {
            const t = Math.atan2(p.getZ(v), p.getX(v)),
              d = Math.hypot(p.getX(v), p.getZ(v)),
              bark =
                d > q * 0.8 ? 1 + 0.05 * Math.sin(t * 7 + a + p.getY(v) * 30) + 0.03 * Math.sin(p.getY(v) * 55 + a) : 1;
            p.setX(v, p.getX(v) * bark);
            p.setZ(v, p.getZ(v) * bark);
          }
          g.computeVertexNormals();
          smooth(g);
          g.rotateZ(Math.PI / 2);
          const at = put(g, (rnd() - 0.5) * 0.012, y, z, (rnd() - 0.5) * 0.012);
          l.push(
            paint(at, (_x, py, pz, nn) => {
              if (Math.abs(nn.x) < 0.7) return [0.15, 0.112, 0.078];
              // Rings of the fresh cut.
              const ring = 0.86 + 0.14 * Math.sin(Math.hypot(py - y, pz - z) * 2600);
              return Math.hypot(py - y, pz - z) > q * 0.86
                ? [0.16, 0.12, 0.08]
                : [0.52 * ring, 0.36 * ring, 0.2 * ring];
            }),
          );
        }
      };
    const step = Math.min(r * 1.75, (tall - 2 * r) / 2);
    row(r, Math.max(3, Math.round(wide / r)));
    row(r + step, Math.max(2, Math.round(wide / r) - 1));
    row(r + step * 2, Math.max(1, Math.round(wide / r) - 2));
    for (const s of [-1, 1])
      for (const e of [-0.7, 0.7]) {
        const g = new T.CylinderGeometry(0.0035, 0.0042, tall * 0.95, 6).toNonIndexed();
        l.push(paint(put(g, e * long, tall * 0.42, s * (wide + 0.006), 0, s * -0.09), () => [0.24, 0.17, 0.1]));
      }
    return mergeGeometries(l);
  },
  rock(n) {
    const { long, wide, tall } = drawn('rock'),
      rnd = rng(5);
    return mergeGeometries([
      paint(put(lump(long * 2.05, tall * 1.5, wide * 2.05, 2.7, 0.28, rnd, n ? 4 : 2), 0, tall * 0.28, 0), () => [
        0.25, 0.235, 0.205,
      ]),
      paint(put(lump(0.05, 0.035, 0.045, 2.6, 0.3, rnd, n ? 2 : 1), long * 0.9, 0.006, wide * 0.8), () => [
        0.22, 0.205, 0.18,
      ]),
      paint(put(lump(0.036, 0.028, 0.03, 2.4, 0.3, rnd, n ? 2 : 1), -long * 0.8, 0.004, -wide), () => [
        0.24, 0.22, 0.19,
      ]),
    ]);
  },
  crates(n) {
    const { long, wide, tall } = drawn('crates'),
      l: T.BufferGeometry[] = [],
      rnd = rng(3),
      box = (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        a: number,
        c: [number, number, number],
      ) => l.push(paint(put(new T.BoxGeometry(w, h, d).toNonIndexed(), x, y, z, a), () => c)),
      crate = (x: number, y: number, w: number, h: number, d: number, a: number) => {
        const s = Math.sin(a),
          c = Math.cos(a),
          at = (u: number, v: number, q: number, W: number, H: number, D: number, t: number) =>
            box(x + u * c + q * s, y + v, -u * s + q * c, W, H, D, a, [0.155 * t, 0.17 * t, 0.095 * t]);
        if (!n) return at(0, h / 2, 0, w, h, d, 1);
        // Four boards on each side, a lid that overlaps, battens and rope handles.
        for (let i = 0; i < 4; i++) {
          const v = (h * 0.9 * (i + 0.5)) / 4;
          at(0, v, 0, w, (h * 0.9) / 4 - 0.0009, d, 0.85 + rnd() * 0.3);
        }
        at(0, h * 0.95, 0, w * 1.02, h * 0.1, d * 1.03, 1.12);
        for (const e of [-0.36, 0.36]) {
          for (const q of [-1, 1]) at(e * w, h * 0.45, (q * d) / 2 + q * 0.0008, 0.008, h * 0.9, 0.0022, 0.72);
          at(e * w, h + 0.001, 0, 0.008, 0.0026, d * 1.03, 0.72);
        }
      };
    crate(-long * 0.48, 0, long * 0.98, tall * 0.52, wide * 1.7, 0.03);
    crate(long * 0.5, 0, long * 0.94, tall * 0.5, wide * 1.8, -0.05);
    crate(-long * 0.05, tall * 0.52, long * 1.05, tall * 0.48, wide * 1.6, 0.1);
    return mergeGeometries(l);
  },
  bales(n) {
    const { long, wide, tall } = drawn('bales'),
      l: T.BufferGeometry[] = [],
      rnd = rng(13);
    for (const [x, y, k] of [
      [-0.5, 0, 0.98],
      [0.5, 0, 0.98],
      [0.04, 0.5, 1.02],
    ]) {
      const g = lump(long * k, tall * 0.51, wide * 1.98, 9, 0.02, rnd, n ? 4 : 2);
      l.push(
        paint(put(g, x * long, tall * (y + 0.25), 0, (rnd() - 0.5) * 0.05), (px, py) => {
          // Two strings pinch each bale.
          const u = Math.abs(px - x * long),
            tie = Math.abs(u - long * 0.24) < 0.0022 ? 0.45 : 1,
            t = (0.85 + 0.15 * Math.sin(py * 900 + px * 60)) * tie;
          return [0.6 * t, 0.46 * t, 0.2 * t];
        }),
      );
    }
    return mergeGeometries(l);
  },
};
/** Pictures of real.ts: rock, bare earth, plaster, straw. */
const LOOKS: Record<ParapetKind, { layer: number; scale: number; moss: number }> = {
  stone: { layer: 12, scale: 5, moss: 0.8 },
  bags: { layer: 11, scale: 8, moss: 0 },
  jersey: { layer: 14, scale: 1.4, moss: 0.25 },
  logs: { layer: 15, scale: 3.4, moss: 0.4 },
  rock: { layer: 12, scale: 2.2, moss: 1 },
  crates: { layer: 14, scale: 2, moss: 0 },
  bales: { layer: 13, scale: 3.4, moss: 0 },
};
interface Standing extends Parapet {
  foot: number;
  /** 1 as built, down to a heap of rubble. */
  left: number;
  /** Joules it still takes. */
  hold: number;
  tilt: number;
  own?: boolean;
}
export interface Struck extends Meet {
  work: Standing;
}
const FAR = 9,
  NEAR = 3;
export class Works {
  private group = new T.Group();
  private near = new Map<ParapetKind, T.InstancedMesh>();
  private far = new Map<ParapetKind, T.InstancedMesh>();
  private all = new Map<number, Standing | null>();
  private cell = -1;
  private stale = true;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private around: { i: number; l: Standing[] } = { i: -1, l: [] };
  private mats: T.Material[] = [];
  constructor(
    private scene: T.Scene,
    private land: Ground,
    private y: (x: number, z: number) => number,
  ) {
    for (const k of Object.keys(PARAPETS) as ParapetKind[]) {
      const m = boulder(undefined, LOOKS[k]);
      this.mats.push(m);
      for (const [n, into, most] of [
        [1, this.near, 24],
        [0, this.far, 90],
      ] as const) {
        const i = new T.InstancedMesh(SHAPES[k](n).scale(1 / LARGE, 1 / LARGE, 1 / LARGE), m, most);
        i.count = 0;
        i.castShadow = i.receiveShadow = true;
        i.frustumCulled = false;
        into.set(k, i);
        this.group.add(i);
      }
    }
    scene.add(this.group);
  }
  /** What stands on a cell, as it is now. */
  private at(i: number): Standing | null {
    let s = this.all.get(i);
    if (s === undefined) {
      const w = workAt(this.land, i);
      s = w ? this.stand(w) : null;
      this.all.set(i, s);
    }
    return s;
  }
  private stand(w: Parapet): Standing {
    const c = Math.cos(w.a) * w.long * 0.8,
      s = -Math.sin(w.a) * w.long * 0.8,
      l = this.y(w.x - c, w.y - s),
      r = this.y(w.x + c, w.y + s),
      m = this.y(w.x, w.y);
    return {
      ...w,
      foot: Math.min(m, (l + r) / 2 + 0.006),
      tilt: Math.atan2(r - l, w.long * 1.6),
      left: 1,
      hold: STUFF[w.kind].hold,
    };
  }
  /** Everything within reach of a point: the nine cells around it. */
  list(x: number, z: number): Standing[] {
    const X = Math.floor(x),
      Z = Math.floor(z),
      i = Z * MAP + X;
    if (this.around.i === i) return this.around.l;
    const l: Standing[] = [];
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const s = inMap(X + a, Z + b) ? this.at(idx(X + a, Z + b)) : null;
        if (s) l.push(s);
      }
    this.around = { i, l };
    return l;
  }
  private topOf(s: Standing) {
    return s.foot + s.tall * Math.max(0.16, s.left);
  }
  /** For the legs of a soldier. */
  blocks(x: number, z: number): Block[] {
    return this.list(x, z).map((s) => ({
      x: s.x,
      y: s.y,
      a: s.a,
      long: s.long,
      wide: s.wide * 0.9,
      foot: s.foot,
      top: this.topOf(s),
    }));
  }
  /** The one a soldier can hide behind here, and lay a weapon on. */
  cover(x: number, z: number, reach = 0.11): Standing | null {
    let best: Standing | null = null,
      bd = reach;
    for (const s of this.list(x, z)) {
      if (s.left < 0.6) continue;
      const d = gapTo(s, x, z);
      if (d < bd) [best, bd] = [s, d];
    }
    return best;
  }
  /** All of them around a place, for the soldiers of the computer. */
  shelters(x: number, z: number, r: number): Standing[] {
    const l: Standing[] = [],
      n = Math.ceil(r);
    for (let b = -n; b <= n; b++)
      for (let a = -n; a <= n; a++) {
        const X = Math.floor(x) + a,
          Z = Math.floor(z) + b,
          s = inMap(X, Z) ? this.at(idx(X, Z)) : null;
        if (s && s.left > 0.6 && Math.hypot(s.x - x, s.y - z) < r) l.push(s);
      }
    return l;
  }
  /** First wall on a ray. `d` is of length 1, lengths in cells. */
  trace(o: V3, d: V3, far: number): Struck | null {
    let best: Struck | null = null;
    const n = Math.max(1, Math.ceil(far / 0.9)),
      seen = new Set<Standing>();
    for (let k = 0; k <= n; k++)
      for (const s of this.list(o[0] + (d[0] * far * k) / n, o[2] + (d[2] * far * k) / n)) {
        if (seen.has(s)) continue;
        seen.add(s);
        const sin = Math.sin(s.a),
          cos = Math.cos(s.a),
          x = o[0] - s.x,
          z = o[2] - s.y,
          h = this.topOf(s) - s.foot,
          // In the axes of the wall.
          p = [x * cos - z * sin, o[1] - s.foot - h / 2, x * sin + z * cos],
          v = [d[0] * cos - d[2] * sin, d[1], d[0] * sin + d[2] * cos],
          e = [s.long, h / 2, s.wide * (s.kind === 'jersey' ? 0.6 : 0.95)];
        let t0 = -Infinity,
          t1 = Infinity,
          face = 0;
        for (let a = 0; a < 3; a++) {
          if (Math.abs(v[a]) < 1e-9) {
            if (Math.abs(p[a]) > e[a]) t0 = Infinity;
            continue;
          }
          const u = (-Math.sign(v[a]) * e[a] - p[a]) / v[a],
            w = (Math.sign(v[a]) * e[a] - p[a]) / v[a];
          if (u > t0) [t0, face] = [u, a];
          t1 = Math.min(t1, w);
        }
        if (t0 > t1 || t0 < 0 || t0 > far || (best && best.t < t0)) continue;
        const g = -Math.sign(v[face]),
          m: V3 = face === 1 ? [0, g, 0] : face === 0 ? [g * cos, 0, -g * sin] : [g * sin, 0, g * cos];
        best = { t: t0, matter: STUFF[s.kind].matter, n: m, deep: ((t1 - t0) / M) * STUFF[s.kind].full, work: s };
      }
    return best;
  }
  /** Chipped by a bullet, or hit by a shell. True when it has just come down. */
  wear(s: Standing, joules: number): boolean {
    if (s.left < 0.3) return false;
    s.hold -= joules;
    const was = s.left,
      full = STUFF[s.kind].hold;
    s.left = s.hold <= 0 ? 0.2 : Math.max(0.62, 1 - (1 - s.hold / full) * 0.3);
    if (Math.abs(was - s.left) > 0.02) this.stale = true;
    return s.left < 0.3;
  }
  /** Tracks or an explosion flatten what is within `r` cells. */
  crush(x: number, z: number, r: number, joules: number): Standing[] {
    return this.list(x, z).filter((s) => {
      const d = gapTo(s, x, z);
      return d < r && this.wear(s, joules * (1 - (d / r) * 0.7));
    });
  }
  /** Sandbags of our own. */
  build(x: number, z: number, a: number) {
    const i = idx(Math.floor(x), Math.floor(z)),
      s = this.stand({ kind: 'bags', i, x, y: z, a, ...PARAPETS.bags });
    this.all.set(i, { ...s, own: true });
    this.around.i = -1;
    this.stale = true;
  }
  /** Those the world knows of, piled up by anybody: they come, and they go when the town clears them. */
  private known: readonly (readonly [number, number, number])[] = [];
  sync(l: readonly (readonly [number, number, number])[]) {
    if (l === this.known) return;
    const here = new Set<number>();
    for (const [x, z, a] of l) {
      const i = idx(Math.floor(x), Math.floor(z));
      here.add(i);
      if (!this.all.get(i)?.own) this.build(x, z, a);
    }
    for (const [x, z] of this.known) {
      const i = idx(Math.floor(x), Math.floor(z));
      if (here.has(i)) continue;
      this.all.delete(i);
      this.around.i = -1;
      this.stale = true;
    }
    this.known = l;
  }
  /** Once per picture. */
  draw(x: number, z: number) {
    const i = Math.floor(z) * MAP + Math.floor(x);
    if (i === this.cell && !this.stale) return;
    // The map may have changed since: a road, a house.
    if (i !== this.cell && this.all.size > 4000) for (const [k, s] of this.all) if (!s?.own) this.all.delete(k);
    this.cell = i;
    this.stale = false;
    const n = new Map<T.InstancedMesh, number>(),
      X = Math.floor(x),
      Z = Math.floor(z);
    for (let b = -FAR; b <= FAR; b++)
      for (let a = -FAR; a <= FAR; a++) {
        const s = inMap(X + a, Z + b) ? this.at(idx(X + a, Z + b)) : null;
        if (!s) continue;
        const m = (Math.max(Math.abs(a), Math.abs(b)) <= NEAR ? this.near : this.far).get(s.kind)!,
          k = n.get(m) ?? 0;
        if (k >= m.instanceMatrix.count) continue;
        const flat = Math.max(0.16, s.left),
          p = PARAPETS[s.kind];
        this.q.setFromEuler(this.e.set(0, s.a, s.tilt, 'YXZ'));
        this.m4.compose(
          new T.Vector3(s.x, s.foot - 0.004, s.y),
          this.q,
          // A wall that falls spreads.
          new T.Vector3((s.long / p.long) * (flat < 0.3 ? 1.1 : 1), (s.tall / p.tall) * flat, flat < 0.3 ? 1.9 : 1),
        );
        m.setMatrixAt(k, this.m4);
        n.set(m, k + 1);
      }
    for (const m of [...this.near.values(), ...this.far.values()]) {
      m.count = n.get(m) ?? 0;
      m.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    this.scene.remove(this.group);
    for (const m of [...this.near.values(), ...this.far.values()]) {
      m.geometry.dispose();
      m.dispose();
    }
    for (const m of this.mats) m.dispose();
  }
}
