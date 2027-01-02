/**
 * What a flood carries: trunks with their roots, planks, barrels, a door, a garden table. It comes down the river, spreads
 * over the streets with the water, runs aground where the water is too shallow, and stays there when it has gone.
 */
import { CELLS, HS, idx, inMap, MAP, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { hash } from './gaits.ts';
import { uni } from './look.ts';
import { Kit } from './models.ts';

/** Still water, and the least depth in which something floats. */
const SEA = (WATER - 0.45) * HS,
  DRAFT = 0.02;

/**
 * Which way the water goes in every cell of a river, as a unit vector: towards the place where it leaves the map by its
 * widest mouth. Lakes with no way out have none.
 */
export function currents(height: ArrayLike<number>): { u: Float32Array; w: Float32Array } {
  const u = new Float32Array(CELLS),
    w = new Float32Array(CELLS),
    far = new Int32Array(CELLS).fill(-1),
    wet = (i: number) => height[i] < WATER,
    seen = new Uint8Array(CELLS);
  for (let s = 0; s < CELLS; s++) {
    if (seen[s] || !wet(s)) continue;
    // One sheet of water, and the stretches of the edge of the map that it touches.
    const sheet = [s],
      rim: number[] = [];
    seen[s] = 1;
    for (let k = 0; k < sheet.length; k++) {
      const i = sheet[k],
        [x, y] = [i % MAP, (i / MAP) | 0];
      if (!x || !y || x === MAP - 1 || y === MAP - 1) rim.push(i);
      for (const [a, b] of AROUND) {
        if (!inMap(x + a, y + b)) continue;
        const j = idx(x + a, y + b);
        if (!seen[j] && wet(j)) {
          seen[j] = 1;
          sheet.push(j);
        }
      }
    }
    if (!rim.length || sheet.length < 6) continue;
    const mouths: number[][] = [],
      left = new Set(rim);
    for (const i of rim) {
      if (!left.delete(i)) continue;
      const m = [i];
      for (let k = 0; k < m.length; k++)
        for (const j of left)
          if (Math.abs((j % MAP) - (m[k] % MAP)) + Math.abs(((j / MAP) | 0) - ((m[k] / MAP) | 0)) <= 1) {
            left.delete(j);
            m.push(j);
          }
      mouths.push(m);
    }
    let front = mouths.sort((a, b) => b.length - a.length)[0];
    for (const i of front) far[i] = 0;
    for (let d = 1; front.length; d++) {
      const next: number[] = [];
      for (const i of front)
        for (const [a, b] of AROUND) {
          const [x, y] = [(i % MAP) + a, ((i / MAP) | 0) + b];
          if (!inMap(x, y)) continue;
          const j = idx(x, y);
          if (far[j] >= 0 || !wet(j)) continue;
          far[j] = d;
          next.push(j);
        }
      front = next;
    }
  }
  for (let i = 0; i < CELLS; i++) {
    if (far[i] < 0) continue;
    const [x, y] = [i % MAP, (i / MAP) | 0];
    let a = 0,
      b = 0;
    for (const [p, q] of AROUND) {
      if (!inMap(x + p, y + q)) {
        // The mouth itself: out of the map.
        if (!far[i]) [a, b] = [a + p, b + q];
        continue;
      }
      const d = far[idx(x + p, y + q)];
      if (d >= 0) [a, b] = [a + p * (far[i] - d), b + q * (far[i] - d)];
    }
    const l = Math.hypot(a, b);
    if (l) [u[i], w[i]] = [a / l, b / l];
  }
  return { u, w };
}
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const SHAPES = {
  /** Torn off a bank, roots and all. */
  trunk(k: Kit) {
    const g = new T.CylinderGeometry(0.014, 0.021, 0.42, 9, 5);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getY(i) * 9) * 0.008);
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    k.add(g, '#5b4634');
    for (let i = 0; i < 11; i++) {
      const root = i < 6,
        r = new T.CylinderGeometry(0.002, root ? 0.006 : 0.005, root ? 0.055 : 0.09, 5),
        a = i * 2.4;
      r.translate(0, root ? 0.027 : 0.045, 0);
      r.rotateX(root ? -1.1 : 0.9);
      r.rotateZ(a);
      r.translate(Math.sin(a) * 0.01, Math.cos(a) * 0.01, root ? -0.2 : 0.02 + i * 0.015);
      k.add(r, root ? '#4a382a' : '#66503b');
    }
  },
  planks(k: Kit) {
    for (let i = 0; i < 4; i++) {
      const g = new T.BoxGeometry(0.024, 0.004, 0.17 + hash(i) * 0.06);
      g.rotateY((hash(i * 3) - 0.5) * 0.35);
      g.translate((i - 1.5) * 0.025, i % 2 ? 0.003 : 0, (hash(i * 5) - 0.5) * 0.05);
      k.add(g, ['#a58659', '#8d7350', '#b1946a', '#7d6648'][i]);
    }
  },
  barrel(k: Kit) {
    const g = new T.CylinderGeometry(0.02, 0.02, 0.062, 20, 1);
    g.rotateX(Math.PI / 2);
    k.add(g, '#3f7fa8');
    for (const z of [-0.029, -0.01, 0.01, 0.029]) {
      const r = new T.TorusGeometry(0.0205, 0.0014, 6, 20);
      r.translate(0, 0, z);
      k.add(r, '#2f6486');
    }
  },
  door(k: Kit) {
    k.box(0, -0.0025, 0, 0.062, 0.005, 0.145, '#8a3f34');
    for (const z of [-0.036, 0.036]) k.box(0, 0.0022, z, 0.044, 0.0012, 0.054, '#7a352c');
    k.box(0.024, 0.0024, 0.006, 0.006, 0.004, 0.003, '#c9b25a');
  },
  crate(k: Kit) {
    k.box(0, -0.018, 0, 0.05, 0.036, 0.04, '#a98c5d');
    for (const s of [-1, 1]) {
      k.box(0, -0.019, s * 0.0205, 0.053, 0.007, 0.002, '#8b7149').box(
        0,
        0.011,
        s * 0.0205,
        0.053,
        0.007,
        0.002,
        '#8b7149',
      );
      k.box(s * 0.0255, -0.019, 0, 0.002, 0.037, 0.043, '#8b7149');
    }
  },
} satisfies Record<string, (k: Kit) => void>;
type Kind = keyof typeof SHAPES;
const KINDS = Object.keys(SHAPES) as Kind[],
  /** How far each sinks, and how many of ten are of that kind. */
  SUNK: Record<Kind, number> = { trunk: 0.008, planks: 0.001, barrel: 0.007, door: 0.001, crate: 0.004 },
  PICK: Kind[] = ['trunk', 'trunk', 'trunk', 'planks', 'planks', 'planks', 'crate', 'barrel', 'door', 'barrel'],
  MOST = 260,
  /** Seconds during which what ran aground stays once the water has gone. */
  STAYS = 300;
interface Float {
  k: Kind;
  x: number;
  z: number;
  a: number;
  vx: number;
  vz: number;
  spin: number;
  seed: number;
  /** Seconds spent on the ground, dry. */
  dry: number;
}
export class Drift {
  private m = {} as Record<Kind, T.InstancedMesh>;
  private l: Float[] = [];
  private way: { u: Float32Array; w: Float32Array } | null = null;
  private of: unknown = null;
  private born = 0;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private p = new T.Vector3();
  private s = new T.Vector3(1, 1, 1);
  constructor(
    scene: T.Scene,
    mat: T.Material,
    /** Height of the ground. */
    private y: (x: number, z: number) => number,
  ) {
    for (const k of KINDS) {
      const kit = new Kit(5);
      SHAPES[k](kit);
      const m = new T.InstancedMesh(kit.build(), mat, MOST);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.name = `drift:${k}`;
      this.m[k] = m;
      scene.add(m);
    }
  }
  /** Depth of the water there, below zero on dry ground. */
  private deep = (x: number, z: number) => SEA + uni.flood.value * HS - this.y(x, z);
  update(dt: number, sec: number, x: number, z: number, far: number, under: boolean) {
    const high = uni.flood.value;
    if (!this.l.length && high < 0.3) return;
    if (this.of !== S.h) {
      this.of = S.h;
      this.way = null;
    }
    const way = (this.way ??= currents(S.h)),
      R = Math.min(32, far);
    // More of it as the river rises. It enters from out of sight whenever it can.
    const want = high < 0.3 ? 0 : Math.round(MOST * Math.min(1, high / 1.4));
    this.born += dt * 40;
    for (; this.born >= 1; this.born--) {
      if (this.l.length >= want) continue;
      const first = this.l.length < want * 0.6,
        [r, a] = [first ? Math.sqrt(Math.random()) * R : R * (0.85 + Math.random() * 0.15), Math.random() * 6.283],
        [X, Z] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      if (!inMap(Math.floor(X), Math.floor(Z)) || this.deep(X, Z) < 0.06) continue;
      const seed = Math.random() * 1000;
      this.l.push({
        ...{ k: PICK[Math.floor(Math.random() * PICK.length)], x: X, z: Z, a: Math.random() * 6.283 },
        ...{ vx: 0, vz: 0, spin: 0, seed, dry: 0 },
      });
    }
    const n = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>;
    this.l = this.l.filter((o) => {
      if (Math.hypot(o.x - x, o.z - z) > R + 5 || o.dry > STAYS) return false;
      if (!inMap(Math.floor(o.x), Math.floor(o.z))) return false;
      const deep = this.deep(o.x, o.z),
        afloat = deep > DRAFT;
      if (afloat) {
        o.dry = 0;
        const i = idx(Math.floor(o.x), Math.floor(o.z)),
          // Over the banks the water is slower, and follows the river beside it.
          go = (0.1 + 0.22 * high) * Math.min(1, deep / 0.5),
          near = this.pull(way, i),
          eddy = sec * 0.4 + o.seed;
        o.vx += ((near[0] + Math.sin(eddy) * 0.3) * go - o.vx) * Math.min(1, dt * 1.2);
        o.vz += ((near[1] + Math.cos(eddy * 0.8) * 0.3) * go - o.vz) * Math.min(1, dt * 1.2);
        o.spin += (Math.sin(eddy * 0.6) * 0.25 - o.spin) * Math.min(1, dt);
      } else {
        o.vx = o.vz = o.spin = 0;
        if (high < 0.25) o.dry += dt;
      }
      const [X, Z] = [o.x + o.vx * dt, o.z + o.vz * dt];
      // A wall, or a bank: it bumps into it and turns.
      if (afloat && inMap(Math.floor(X), Math.floor(Z)) && this.stops(o, X, Z)) {
        o.vx *= -0.3;
        o.vz *= -0.3;
        o.spin += 0.4;
      } else [o.x, o.z] = [X, Z];
      o.a += o.spin * dt;
      if (under || n[o.k] >= MOST) return true;
      const swell = afloat ? Math.sin(sec * 1.7 + o.seed) * 0.0035 : 0,
        level = afloat ? SEA + high * HS - SUNK[o.k] + swell : this.y(o.x, o.z) + LIE[o.k];
      this.m4.compose(
        this.p.set(o.x, level, o.z),
        this.q.setFromEuler(
          this.e.set(afloat ? swell * 9 : 0, o.a, afloat ? Math.cos(sec * 1.3 + o.seed) * 0.05 : 0.03, 'YXZ'),
        ),
        this.s,
      );
      this.m[o.k].setMatrixAt(n[o.k]++, this.m4);
      return true;
    });
    for (const k of KINDS) {
      this.m[k].count = n[k];
      if (n[k]) this.m[k].instanceMatrix.needsUpdate = true;
    }
  }
  /** Buildings stop it, unless it is already against one. */
  private stops(o: Float, X: number, Z: number): boolean {
    const [i, j] = [idx(Math.floor(o.x), Math.floor(o.z)), idx(Math.floor(X), Math.floor(Z))];
    return i !== j && S.at[j] > 0 && S.at[j] !== S.at[i];
  }
  /** The current in a cell, or that of the nearest river for a flooded one. */
  private pull(way: { u: Float32Array; w: Float32Array }, i: number): [number, number] {
    if (way.u[i] || way.w[i]) return [way.u[i], way.w[i]];
    let a = 0,
      b = 0;
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const [X, Y] = [(i % MAP) + x, ((i / MAP) | 0) + y];
        if (!inMap(X, Y)) continue;
        const j = idx(X, Y),
          k = 1 / (1 + x * x + y * y);
        a += way.u[j] * k;
        b += way.w[j] * k;
      }
    const l = Math.hypot(a, b);
    return l ? [a / l, b / l] : [Math.cos(S.weather.dir) * 0.4, Math.sin(S.weather.dir) * 0.4];
  }
}
/** Height of its middle once it lies on the ground. */
const LIE: Record<Kind, number> = { trunk: 0.018, planks: 0.003, barrel: 0.02, door: 0.004, crate: 0.019 };
