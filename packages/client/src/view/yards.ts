/**
 * What tells a building site from a heap of bricks: the materials that have come and wait for their turn, the board of
 * the firm, the excavator of the first days, floodlights when a night team works, and the warning sign when it stands
 * still. Also the yard the builders leave from in the morning.
 */
import { type BuildingDTO, HAUL_HUES, MATERIALS, type Material } from '@mandat/shared';
import * as T from 'three';
import { now, S } from '../state.ts';
import type { Raw } from './build.ts';
import { Kit } from './models.ts';
import { busy, inWorks } from './rise.ts';
import { facing } from './traffic.ts';

const WOOD = '#c99f5f',
  RUST = '#a4532f';
/** One full pile of each material, standing on the ground, about a fifth of a plot wide. */
const PILES: Record<Material, (k: Kit) => void> = {
  // Blocks on pallets, and a heap of sand behind.
  stone: (k) => {
    for (const [x, h] of [
      [-0.045, 0.075],
      [0.045, 0.05],
    ]) {
      k.box(x, 0, 0.02, 0.08, 0.01, 0.08, WOOD);
      for (let y = 0; y < h; y += 0.025)
        for (const [a, b] of [
          [-0.02, -0.02],
          [0.02, -0.02],
          [-0.02, 0.02],
          [0.02, 0.02],
        ])
          k.box(x + a, 0.01 + y, 0.02 + b, 0.037, 0.023, 0.037, (y * 40 + a * 50) % 2 > 1 ? '#b9b4a8' : '#aaa498');
    }
    const g = new T.ConeGeometry(0.075, 0.06, 9);
    g.translate(0, 0.03, -0.07);
    k.add(g, '#d3bd8a');
  },
  wood: (k) => {
    for (const z of [-0.07, 0.07]) k.box(0, 0, z, 0.11, 0.012, 0.012, '#7a5a3c');
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 4 - (y > 3 ? 1 : 0); x++)
        k.box(
          -0.039 + x * 0.026,
          0.012 + y * 0.013,
          (y % 2) * 0.006,
          0.023,
          0.011,
          0.22,
          (x + y) % 3 ? WOOD : '#d8b27a',
        );
  },
  steel: (k) => {
    for (const z of [-0.08, 0.08]) k.box(0, 0, z, 0.13, 0.012, 0.014, WOOD);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 4 - y; x++) {
        const X = -0.048 + x * 0.032 + y * 0.016,
          Y = 0.012 + y * 0.026;
        k.box(X, Y, 0, 0.024, 0.004, 0.28, RUST)
          .box(X, Y + 0.004, 0, 0.005, 0.017, 0.28, RUST)
          .box(X, Y + 0.021, 0, 0.024, 0.004, 0.28, '#b9623a');
      }
  },
  // Two drums of cable.
  copper: (k) => {
    for (const z of [-0.045, 0.045]) {
      for (const [x, r, w, c] of [
        [-0.022, 0.05, 0.007, WOOD],
        [0.022, 0.05, 0.007, WOOD],
        [0, 0.034, 0.04, z > 0 ? '#2b2f34' : '#c0703a'],
      ] as const) {
        const g = new T.CylinderGeometry(r, r, w, 12);
        g.rotateZ(Math.PI / 2);
        g.translate(x, 0.05, z);
        k.add(g, c);
      }
    }
  },
  // Windows upright on their rack, and crates.
  goods: (k) => {
    k.box(0, 0, 0.03, 0.17, 0.012, 0.09, WOOD);
    for (let i = 0; i < 4; i++)
      k.box(0, 0.012, 0.005 + i * 0.017, 0.15, 0.1, 0.007, '#f4f6f6')
        .box(-0.036, 0.022, 0.005 + i * 0.017, 0.062, 0.08, 0.009, '#7fb3cc')
        .box(0.036, 0.022, 0.005 + i * 0.017, 0.062, 0.08, 0.009, '#7fb3cc');
    k.box(-0.04, 0, -0.06, 0.07, 0.06, 0.06, '#b98d57').box(0.045, 0, -0.06, 0.06, 0.045, 0.06, '#c79b62');
  },
};
/** Board of the firm: two posts, a panel, a band in its colour. White takes the colour. */
function board(k: Kit) {
  for (const x of [-0.075, 0.075]) k.box(x, 0, 0, 0.011, 0.2, 0.011, '#8a7a66');
  k.box(0, 0.09, 0.008, 0.19, 0.115, 0.007, '#f6f3ea');
  k.box(0, 0.168, 0.0125, 0.182, 0.03, 0.003, '#ffffff');
  for (const [y, w] of [
    [0.148, 0.13],
    [0.133, 0.15],
    [0.118, 0.1],
  ])
    k.box(-0.085 + w / 2, y, 0.0122, w, 0.006, 0.003, '#59636a');
  k.box(0.07, 0.1, 0.0122, 0.03, 0.03, 0.003, '#ffffff');
}
/** A roadworks sign: white border, colour of the instance inside, and an exclamation mark on both faces. */
function warning(k: Kit) {
  const tri = (r: number, z: number, d: number) => {
    const g = new T.CylinderGeometry(r, r, d, 3);
    g.rotateX(Math.PI / 2);
    g.rotateZ(Math.PI);
    g.translate(0, 0, z);
    return g;
  };
  k.add(tri(0.2, 0, 0.03), '#2b2f34').add(tri(0.176, 0, 0.036), '#ffffff', 0.35);
  for (const s of [-1, 1])
    k.box(0, -0.012, s * 0.02, 0.03, 0.085, 0.006, '#2b2f34').box(0, -0.052, s * 0.02, 0.03, 0.026, 0.006, '#2b2f34');
}
/** A lamp on its tripod, turned towards the works. */
function lamp(k: Kit) {
  k.box(0, 0, 0, 0.012, 0.42, 0.012, '#f0a92e').box(0, 0, 0, 0.1, 0.014, 0.05, '#59636a');
  k.box(0, 0.42, 0, 0.12, 0.06, 0.02, '#3a3f45').box(0, 0.427, 0.012, 0.104, 0.046, 0.006, '#fff3c4', 1.6);
}
const WAITS = { mat: '#f5b52e', crew: '#6fa8dc', hurt: '#e2523c' } as const;
/** Corners of a plot where things can be left, from its middle, in the axes of its street. */
const SPOTS = [
  [-0.37, 0.33],
  [0.37, -0.3],
  [-0.37, -0.36],
  [0.36, 0.05],
  [-0.38, 0],
];
export class Yards {
  private m: Record<string, T.InstancedMesh> = {};
  private n: Record<string, number> = {};
  private readonly at = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly e = new T.Euler();
  private readonly p = new T.Vector3();
  private readonly s = new T.Vector3();
  private readonly c = new T.Color();
  /** What each pile has grown to: a lorry tips its load, it does not appear. */
  private seen = new Map<number, number>();
  /** Excavators at work this frame: x, y, z, direction, reach of the arm. */
  digging: [number, number, number, number, number][] = [];
  constructor(
    scene: T.Scene,
    mat: T.Material,
    private ground: { yBase(x: number, y: number, n: number): number; yAt(x: number, z: number): number },
  ) {
    const add = (key: string, draw: (k: Kit) => void, n: number) => {
      const k = new Kit(3);
      draw(k);
      const i = new T.InstancedMesh(k.build(), mat, n);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = i.receiveShadow = true;
      this.m[key] = i;
      scene.add(i);
    };
    for (const k of MATERIALS) add(k, PILES[k], 90);
    add('board', board, 160);
    add('warning', warning, 60);
    add('lamp', lamp, 60);
  }
  private put(k: string, x: number, y: number, z: number, a: number, size: number, tall = 1, col?: string) {
    const m = this.m[k],
      i = this.n[k] ?? 0;
    if (i >= m.instanceMatrix.count) return;
    this.at.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, a, 0)), this.s.set(size, size * tall, size));
    m.setMatrixAt(i, this.at);
    m.setColorAt(i, this.c.set(col ?? '#ffffff'));
    this.n[k] = i + 1;
  }
  /** `zoom`: distance of the camera; `yaw`: where it looks from; `night`: 0 to 1. */
  update(sec: number, dt: number, x: number, z: number, zoom: number, yaw: number, night: number, under: boolean) {
    this.n = {};
    this.digging = [];
    if (!under) {
      const far = zoom * 1.6 + 8;
      for (const b of S.buildings.values())
        if (inWorks(b) && Math.abs(b.x - x) + Math.abs(b.y - z) < far) this.site(b, sec, dt, zoom, yaw, night);
      this.heaps(sec, x, z, far);
    }
    for (const k in this.m) {
      const m = this.m[k];
      m.count = Math.min(this.n[k] ?? 0, m.instanceMatrix.count);
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  private site(b: BuildingDTO, sec: number, dt: number, zoom: number, yaw: number, night: number) {
    const s = b.site,
      L = b.n / 2,
      [X, Z] = [b.x + L, b.y + L],
      y = this.ground.yBase(b.x, b.y, b.n) + 0.015,
      a = facing(b, b.n),
      [sin, cos] = [Math.sin(a), Math.cos(a)],
      place = (u: number, v: number): [number, number] => [X + u * cos + v * sin, Z - u * sin + v * cos];
    if (!s) return;
    if (zoom < 60) {
      // Piles go down as the walls go up: what is left of each delivery.
      let i = 0;
      for (const k of MATERIALS) {
        if (s.pile[k] === undefined) continue;
        const key = b.id * 8 + MATERIALS.indexOf(k),
          was = this.seen.get(key) ?? s.pile[k]!,
          now = was + (s.pile[k]! - was) * Math.min(1, dt * 1.5),
          [u, v] = SPOTS[i++ % SPOTS.length];
        this.seen.set(key, now);
        if (now < 0.04) continue;
        const [px, pz] = place(u * b.n + (b.n > 1 ? Math.sign(u) * 0.06 : 0), v * b.n);
        this.put(k, px, y, pz, a + i * 0.4, b.n > 1 ? 1.25 : 0.85, 0.25 + now * 0.75);
      }
      const firm = s.firm ? S.builders.find((f) => f.id === s.firm) : undefined,
        [px, pz] = place(0.3 * b.n, b.n / 2 - 0.045);
      this.put('board', px, y, pz, a, b.n > 1 ? 1.35 : 1, 1, firm ? HAUL_HUES[firm.hue] : '#e8b23a');
      if (night > 0.3 && busy(b))
        for (const e of [-1, 1]) {
          const [lx, lz] = place(e * (L - 0.06), L - 0.08);
          this.put('lamp', lx, y, lz, a + Math.PI + e * 0.6, 1);
        }
      if (s.phase === 0 && s.k === 'new' && b.type !== 'park') {
        // It turns on itself while it digs, and rests with its bucket on the ground.
        const t = busy(b) ? sec * 0.35 + b.id : b.id,
          [dx, dz] = place(Math.sin(t * 0.31) * 0.22 * b.n, Math.cos(t * 0.23) * 0.2 * b.n);
        this.digging.push([dx, y, dz, a + t * 0.8, busy(b) ? 0.5 + 0.5 * Math.sin(sec * 2.1 + b.id) : 0.9]);
      }
    }
    if (s.wait !== 'mat' && s.wait !== 'crew' && s.wait !== 'hurt') return;
    const size = Math.max(0.85, Math.min(3.4, zoom / 17)),
      top = (b.site?.k === 'new' ? 0.55 : 0.5) + b.f * 0.2 * Math.max(0.3, s.p) + b.n * 0.12;
    this.put('warning', X, y + top + size * 0.24 + Math.sin(sec * 2 + b.id) * 0.03, Z, yaw, size, 1, WAITS[s.wait]);
  }
  /** Heaps that somebody clears: an excavator at the edge of the street, until the last lorry has gone. */
  private heaps(sec: number, x: number, z: number, far: number) {
    const h = (now() / 6) % 24;
    for (const q of S.wild.ruins) {
      if (!q.cart || Math.abs(q.x - x) + Math.abs(q.y - z) > far) continue;
      const L = q.n / 2,
        a = facing(q, q.n),
        on = h > 7 && h < 18.5,
        X = q.x + L + Math.sin(a) * (L - 0.2),
        Z = q.y + L + Math.cos(a) * (L - 0.2);
      this.digging.push([
        X,
        this.ground.yBase(q.x, q.y, q.n) + 0.02,
        Z,
        a + Math.PI + (on ? Math.sin(sec * 0.45 + q.i) * 1.9 : 0.3),
        on ? 0.5 + 0.5 * Math.sin(sec * 1.7 + q.i) : 0.9,
      ]);
    }
  }
}

// --- The yard of a firm -----------------------------------------------------------------------------------
/** Shed in the colours of the firm, gantry, containers, steel, sand and bricks: everything a morning needs. */
export function depot(k: Raw, paint: string): number[][] {
  k.box(-0.2, 0.02, -0.24, 0.5, 0.26, 0.4, '#dfe3e1', { top: '#9aa6a8' });
  k.box(-0.2, 0.24, -0.24, 0.515, 0.05, 0.415, paint);
  for (const x of [-0.33, -0.09]) k.box(x, 0.02, -0.036, 0.17, 0.17, 0.012, '#4a545b', { top: '#4a545b' });
  k.box(-0.2, 0.29, -0.24, 0.52, 0.012, 0.42, '#7e8b8f');
  // The office, in a cabin on top of another one.
  k.box(0.24, 0.02, -0.33, 0.26, 0.12, 0.14, '#f1f3f1', { win: { k: 1, u: 2, v: 1 } });
  k.box(0.24, 0.145, -0.33, 0.26, 0.12, 0.14, paint, { win: { k: 1, u: 2, v: 1 }, top: '#e4e8e6' });
  // Gantry over the steel.
  for (const x of [-0.42, 0.02]) for (const z of [0.14, 0.42]) k.box(x, 0.02, z, 0.016, 0.3, 0.016, '#e8b23a');
  for (const z of [0.14, 0.42]) k.box(-0.2, 0.31, z, 0.46, 0.018, 0.018, '#e8b23a');
  k.box(-0.12, 0.325, 0.28, 0.022, 0.022, 0.3, '#e8b23a').box(-0.12, 0.2, 0.28, 0.006, 0.13, 0.006, '#33373b');
  for (let i = 0; i < 5; i++) k.box(-0.3 + i * 0.05, 0.02, 0.28, 0.026, 0.022, 0.24, i % 2 ? RUST : '#b9623a');
  for (let i = 0; i < 4; i++) k.box(-0.27 + i * 0.05, 0.043, 0.28, 0.026, 0.02, 0.22, i % 2 ? '#b9623a' : RUST);
  // Sand and gravel between their walls, bricks and planks beside.
  for (const [z, c] of [
    [-0.1, '#d3bd8a'],
    [0.06, '#8f8b84'],
  ] as const) {
    k.box(0.42, 0.02, z - 0.08, 0.13, 0.09, 0.014, '#a9a59b');
    k.cyl(0.41, 0.02, z, 0.062, 0.008, 0.075, c, 9);
  }
  k.box(0.42, 0.02, 0.14, 0.13, 0.09, 0.014, '#a9a59b');
  for (let i = 0; i < 3; i++) k.box(0.43, 0.02 + i * 0.03, 0.3 + (i % 2) * 0.006, 0.09, 0.027, 0.1, '#b5563f');
  for (let i = 0; i < 4; i++) k.box(0.43, 0.02 + i * 0.014, 0.42, 0.1, 0.012, 0.09, i % 2 ? WOOD : '#d8b27a');
  // The excavator, washed, waits near the gate.
  k.box(0.2, 0.02, 0.28, 0.05, 0.03, 0.17, '#2b2f34').box(0.28, 0.02, 0.28, 0.05, 0.03, 0.17, '#2b2f34');
  k.box(0.24, 0.05, 0.27, 0.12, 0.05, 0.14, '#e8a321').box(0.215, 0.1, 0.3, 0.055, 0.055, 0.06, '#26323d');
  k.box(0.27, 0.09, 0.37, 0.018, 0.022, 0.1, '#e8a321').box(0.27, 0.03, 0.42, 0.018, 0.075, 0.018, '#e8a321');
  k.box(0.27, 0.02, 0.41, 0.045, 0.03, 0.035, '#3a3f45');
  return [];
}
