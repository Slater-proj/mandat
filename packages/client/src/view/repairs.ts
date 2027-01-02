/**
 * Works in the street: a burst main throws its water up until somebody closes the valve, a trench is opened between two
 * barriers, a cabinet hangs open and sparks. Also says which lane is closed, so that nobody drives through all that
 * (see `Traffic.road`).
 */
import { type CallDTO, cx, cy, faultOf, idx, inMap, MAP, pointAt } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { type Deed, TALL } from './crowd.ts';
import { sketch } from './fleet.ts';
import { hash } from './gaits.ts';
import { GESTURES } from './gestures.ts';
import type { Work } from './handtools.ts';
import { Kit } from './models.ts';
import { atWork } from './sirens.ts';

/** Something that closes one lane: its middle, the direction of the street, half its length. */
export interface Block {
  x: number;
  z: number;
  a: number;
  half: number;
  /** The vehicle that stands there, when it is one. */
  by?: string;
}
/** From the middle of the street to the middle of a lane, and to a cabinet at the back of the pavement. */
export const LANE = 0.165;
const PAVEMENT = 0.4;
const cellOf = (m: { x: number; z: number }) => idx(Math.floor(m.x), Math.floor(m.z));
/** Direction of the street in a cell, one way or the other but always the same for the same cell. */
export function axis(i: number): number {
  const x = cx(i),
    y = cy(i),
    ns = (inMap(x, y - 1) && S.road[i - MAP] > 0) || (inMap(x, y + 1) && S.road[i + MAP] > 0);
  return (ns ? 0 : Math.PI / 2) + (hash(i) > 0.5 ? Math.PI : 0);
}
/** A point beside the axis of the street: `f` ahead, `s` to the right. */
export const beside = (i: number, a: number, f: number, s: number): [number, number] => [
  cx(i) + 0.5 + Math.sin(a) * f - Math.cos(a) * s,
  cy(i) + 0.5 + Math.cos(a) * f + Math.sin(a) * s,
];
/** Lanes closed at the moment, by trenches and by crashed cars. */
export function blocks(paving: { x: number; z: number }[]): Block[] {
  const l: Block[] = [];
  for (const m of paving) {
    const i = cellOf(m),
      a = axis(i),
      [x, z] = beside(i, a, 0, LANE);
    l.push({ x, z, a, half: 0.42 });
  }
  for (const q of S.wild.calls) {
    if (q.k !== 'burst' && q.k !== 'gasleak') continue;
    const a = axis(q.at),
      [x, z] = beside(q.at, a, 0, LANE);
    l.push({ x, z, a, half: 0.3 });
  }
  for (const i of S.wild.wrecks) {
    const a = axis(i),
      [x, z] = beside(i, a, 0, LANE);
    l.push({ x, z, a, half: 0.34 });
  }
  return l;
}
/** The same, with the signs further up, and where those who come to help will leave their vehicle: no parking there. */
export function kept(lanes: Block[]): Block[] {
  const l = lanes.map((o) => ({ ...o, half: o.half + 0.2 }));
  for (const h of S.wild.hulks) l.push({ x: h.x, z: h.y, a: h.a, half: 0.2 });
  for (const r of S.runs.values()) {
    if (r.kind === 'plow' || r.L <= 0) continue;
    if (r.home) {
      // The place is free once they are really out of it.
      if (r.spot && (r.swing !== undefined || r.e < (r.off ?? 0) + 0.6)) l.push(r.spot);
      continue;
    }
    const p = pointAt(r.p, r.L);
    r.spot = { x: p.x + 0.5 - p.dy * 0.26, z: p.y + 0.5 + p.dx * 0.26, a: Math.atan2(p.dx, p.dy), half: 0.24 };
    l.push(r.spot);
  }
  return l;
}

const EARTH = '#6f5640',
  TAR = '#46484b';
const SHAPES = {
  /** The hole: broken edges of tarmac, dark at the bottom. */
  trench(k: Kit) {
    k.box(0, 0, 0, 0.13, 0.0035, 0.3, '#2a2019');
    for (let i = 0; i < 26; i++) {
      const u = i / 26,
        side = i % 2 ? 1 : -1,
        end = i > 21,
        x = end ? (hash(i) - 0.5) * 0.13 : side * (0.066 + hash(i * 3) * 0.006),
        z = end ? side * 0.152 : (u / 0.84 - 0.5) * 0.29,
        g = new T.DodecahedronGeometry(0.0085 + hash(i * 7) * 0.006, 0);
      g.scale(1.2, 0.5, 1);
      g.rotateY(i * 2.1);
      g.translate(x, 0.004, z);
      k.add(g, i % 3 ? TAR : '#5d5f61');
    }
  },
  /** What it was dug for: white, and tinted blue for water or yellow for gas, as every digger knows. */
  pipe(k: Kit) {
    const p = new T.CylinderGeometry(0.014, 0.014, 0.29, 18);
    p.rotateX(Math.PI / 2);
    p.translate(0.012, 0.004, 0);
    k.add(p, '#ffffff');
    for (const z of [-0.04, 0.05]) {
      const c = new T.CylinderGeometry(0.0175, 0.0175, 0.014, 18);
      c.rotateX(Math.PI / 2);
      c.translate(0.012, 0.004, z);
      k.add(c, '#a9b2b8');
    }
  },
  /** Fresh tarmac, blacker than the rest and still smoking a little. */
  tar(k: Kit) {
    k.box(0, 0, 0, 0.21, 0.0032, 0.74, '#26282a').box(0, 0.0032, 0.05, 0.2, 0.0004, 0.5, '#1d1f21');
  },
  /** What came out of it, thrown on one side. */
  spoil(k: Kit) {
    const g = new T.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const [x, y, z] = [p.getX(j), p.getY(j), p.getZ(j)],
        m = 1 + 0.12 * Math.sin(x * 7 + z * 5) + 0.08 * Math.sin(z * 13 - x * 4);
      p.setXYZ(j, x * 0.052 * m, y ** 1.3 * 0.05 * m, z * 0.13 * m);
    }
    g.computeVertexNormals();
    g.userData.round = true;
    k.add(g, EARTH);
    for (let i = 0; i < 14; i++) {
      const s = new T.DodecahedronGeometry(0.005 + hash(i * 5) * 0.006, 0),
        a = i * 2.4;
      s.translate(Math.cos(a) * 0.05, 0.004 + hash(i) * 0.01, Math.sin(a) * 0.125);
      k.add(s, i % 3 ? '#7f6549' : TAR);
    }
  },
  /** Red and white, on two rubber feet, with its lamp. */
  barrier(k: Kit) {
    for (const s of [-1, 1])
      k.box(s * 0.062, 0, 0, 0.018, 0.009, 0.05, '#23262a').box(s * 0.062, 0.009, 0, 0.006, 0.075, 0.006, '#c9cfd3');
    for (let i = 0; i < 8; i++)
      k.box(-0.0655 + i * 0.01871, 0.052, 0, 0.01872, 0.026, 0.0045, i % 2 ? '#f4f4f1' : '#d5342a');
    k.box(0, 0.026, 0, 0.13, 0.006, 0.004, '#f4f4f1');
    k.cyl(0.062, 0.084, 0, 0.004, 0.004, 0.004, '#23262a', 16);
  },
  /** Lamp of a barrier: only drawn while it is lit. */
  blink(k: Kit) {
    const g = new T.SphereGeometry(0.0085, 14, 10);
    g.translate(0.062, 0.095, 0);
    k.add(g, '#ffb02e', 1.4);
  },
  cone(k: Kit) {
    k.box(0, 0, 0, 0.034, 0.003, 0.034, '#e8622a');
    k.cyl(0, 0.003, 0, 0.0125, 0.003, 0.05, '#ff6a2a', 20).cyl(0, 0.021, 0, 0.0092, 0.0066, 0.012, '#f7f7f4', 20);
  },
  /** Triangle on a short tripod: what is going on, for those who arrive. */
  sign(k: Kit) {
    for (const s of [-1, 1]) k.box(s * 0.016, 0, 0.01, 0.004, 0.05, 0.004, '#8d979d', 0, 0);
    k.box(0, 0, -0.016, 0.004, 0.05, 0.004, '#8d979d').box(0, 0.0, 0, 0.05, 0.004, 0.012, '#23262a');
    for (const [r, z, c] of [
      [0.045, 0, '#d5342a'],
      [0.034, 0.0016, '#ffd84a'],
    ] as const) {
      const g = new T.CylinderGeometry(r, r, 0.003, 3);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0.07, z);
      k.add(g, c);
    }
    k.box(0, 0.066, 0.0036, 0.005, 0.02, 0.001, '#17191c').box(0, 0.057, 0.0036, 0.005, 0.005, 0.001, '#17191c');
  },
  /** Cabinet of the electricity firm, both doors open on its fuses. */
  cabinet(k: Kit) {
    k.box(0, 0, 0, 0.088, 0.008, 0.044, '#8f9499').box(0, 0.008, -0.004, 0.08, 0.088, 0.034, '#c3c9c4');
    k.box(0, 0.096, -0.004, 0.086, 0.005, 0.042, '#aeb5b1').box(0, 0.014, 0.0136, 0.07, 0.076, 0.002, '#24282c');
    for (let y = 0; y < 3; y++)
      for (let i = 0; i < 6; i++)
        k.box(
          -0.026 + i * 0.0104,
          0.022 + y * 0.024,
          0.0152,
          0.0072,
          0.015,
          0.003,
          (i + y) % 4 ? '#e9e7dd' : '#c4302b',
        );
    for (const s of [-1, 1]) {
      const g = new T.BoxGeometry(0.038, 0.08, 0.002);
      g.translate(s * 0.019, 0, 0);
      g.rotateY(s * 1.9);
      g.translate(s * 0.04, 0.052, 0.014);
      k.add(g, '#d3d8d4');
    }
    // Lightning on a yellow triangle, on the side that faces the street.
    const t = new T.CylinderGeometry(0.009, 0.009, 0.001, 3);
    t.rotateX(Math.PI / 2);
    t.translate(0.03, 0.104, 0.0);
    k.add(t, '#ffd84a');
  },
  /** Two cars after the shock: one shoved askew against the kerb, the other with its bonnet folded. */
  wreck(k: Kit) {
    for (const [x, z, turn, bang] of [
      [0.012, -0.17, 0.12, 1],
      [0.05, 0.135, 0.62, -1],
    ] as const) {
      crumpled(k, x, z, turn, bang);
    }
    for (let i = 0; i < 22; i++) {
      const s = new T.TetrahedronGeometry(0.003 + hash(i * 3) * 0.004, 0);
      s.scale(1, 0.3, 1);
      s.rotateY(i);
      s.translate((hash(i) - 0.5) * 0.16, 0.0015, (hash(i * 9) - 0.5) * 0.16);
      k.add(s, i % 3 ? '#cfe0e6' : '#c9402f');
    }
  },
} satisfies Record<string, (k: Kit) => void>;
/** A car of the town whose front (1) or back (-1) has met something harder than itself. */
function crumpled(k: Kit, x: number, z: number, turn: number, end: 1 | -1) {
  const { p, n } = k,
    from = p.length,
    [c, s] = [Math.cos(turn), Math.sin(turn)];
  sketch(k, end > 0 ? 'hatch' : 'sedan');
  for (let i = from; i < p.length; i += 3) {
    let [a, b, d] = [p[i], p[i + 1], p[i + 2] * end];
    const in_ = Math.max(0, d - 0.055),
      crease = Math.sin(a * 130) * Math.cos(b * 170 + d * 60) * 0.003;
    if (in_) {
      // The metal folds: shorter, wider, and up in the middle.
      a = a * (1 + in_ * 1.1) + crease;
      if (b > 0.03) b += in_ * 0.24 + crease;
      d -= in_ * 0.52;
    }
    d *= end;
    p[i] = x + a * c + d * s;
    p[i + 1] = b;
    p[i + 2] = z - a * s + d * c;
    const [u, w] = [n[i], n[i + 2]];
    n[i] = u * c + w * s;
    n[i + 2] = -u * s + w * c;
  }
}
const MAX = {
  trench: 24,
  pipe: 24,
  tar: 40,
  spoil: 24,
  barrier: 90,
  blink: 90,
  cone: 160,
  sign: 60,
  cabinet: 24,
  wreck: 40,
} as const;
const DROPS = 170;
export class Repairs {
  private m = {} as Record<keyof typeof SHAPES, T.InstancedMesh>;
  private n = {} as Record<keyof typeof SHAPES, number>;
  private water: T.InstancedMesh;
  private pool: T.InstancedMesh;
  private spark: T.InstancedMesh;
  private readonly at = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly e = new T.Euler();
  private readonly p = new T.Vector3();
  private readonly s = new T.Vector3();
  private readonly c = new T.Color();
  /** Pressure left in each broken main, from 1 to 0 once the valve is closed. */
  private push = new Map<number, number>();
  /** Workers to draw: identity, place, direction, what they do. */
  readonly hands: { id: number; x: number; z: number; a: number; act: Deed; work?: Work }[] = [];
  constructor(
    scene: T.Scene,
    mat: T.Material,
    private y: (x: number, z: number) => number,
    /** Tarmac laid at the moment: where, and until when in seconds. */
    private paving: { x: number; z: number; till: number }[],
  ) {
    for (const k of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) {
      const kit = new Kit(3);
      SHAPES[k](kit);
      const i = new T.InstancedMesh(kit.build(), mat, MAX[k]);
      i.castShadow = k !== 'blink' && k !== 'trench' && k !== 'tar';
      i.receiveShadow = true;
      i.userData.hard = /spoil|barrier|sign|cabinet|wreck|cone/.test(k);
      i.name = k;
      this.m[k] = i;
    }
    this.water = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshStandardMaterial({ color: '#dcebf2', roughness: 0.15, transparent: true, opacity: 0.62 }),
      DROPS * 6,
    );
    this.pool = new T.InstancedMesh(
      puddle(),
      new T.MeshStandardMaterial({
        color: '#46565f',
        roughness: 0.06,
        metalness: 0.25,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
      24,
    );
    this.spark = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ toneMapped: false, color: '#fff2b0' }),
      200,
    );
    for (const i of [...Object.values(this.m), this.water, this.pool, this.spark]) {
      i.count = 0;
      i.frustumCulled = false;
      scene.add(i);
    }
  }
  private put(k: keyof typeof SHAPES, x: number, z: number, a: number, col = '#ffffff', up = 0) {
    const m = this.m[k],
      i = this.n[k] ?? 0;
    if (i >= MAX[k]) return;
    m.setMatrixAt(i, this.at.compose(this.p.set(x, this.y(x, z) + up, z), this.turn(a), this.s.set(1, 1, 1)));
    m.setColorAt(i, this.c.set(col));
    this.n[k] = i + 1;
  }
  private turn = (a: number) => this.q.setFromEuler(this.e.set(0, a, 0));
  /** Barriers at both ends of the closed lane, cones along the other one, a sign further up. */
  private fence(i: number, a: number, half: number, sec: number) {
    const lit = (sec * 1.3 + hash(i)) % 1 < 0.45;
    for (const e of [-1, 1]) {
      const [x, z] = beside(i, a, e * half, LANE);
      this.put('barrier', x, z, a);
      if (lit) this.put('blink', x, z, a);
      const [X, Z] = beside(i, a, e * (half + 0.17), LANE + 0.075);
      this.put('sign', X, Z, a + (e > 0 ? 0 : Math.PI));
    }
    for (const f of [-0.66, 0, 0.66]) this.put('cone', ...beside(i, a, f * half, LANE - 0.095), a);
  }
  update(sec: number, dt: number, x: number, z: number, far: number, under: boolean) {
    for (const k in this.m) this.n[k as keyof typeof SHAPES] = 0;
    this.hands.length = 0;
    let w = 0,
      pools = 0,
      sparks = 0;
    const calls = under ? [] : S.wild.calls,
      close = (i: number) => Math.abs(cx(i) - x) + Math.abs(cy(i) - z) < far;
    for (const q of calls) {
      if (!faultOf(q.k) || !close(q.at)) continue;
      const a = axis(q.at),
        team = [...S.runs.values()].find((r) => r.call === q.i && r.kind === 'van' && atWork(r)),
        busy = !!team && team.rest > 2.5;
      if (q.k === 'outage') {
        const [X, Z] = beside(q.at, a, 0.1, PAVEMENT),
          face = Math.atan2(Math.cos(a), -Math.sin(a));
        this.put('cabinet', X, Z, face);
        sparks = this.flash(sparks, X, Z, face, sec, q.at);
        if (busy)
          this.team(q, team.staff, [beside(q.at, a, 0.1, 0.32), beside(q.at, a, 0.24, 0.35)], [X, Z], ['tend', 'note']);
        continue;
      }
      this.fence(q.at, a, 0.3, sec);
      const [X, Z] = beside(q.at, a, 0, LANE);
      const was = this.push.get(q.i) ?? 1,
        now = q.k === 'burst' ? Math.max(0, was - (busy ? dt / 4 : 0)) : 0;
      this.push.set(q.i, now);
      if (busy || (q.k === 'burst' && now < 1)) {
        this.put('trench', X, Z, a);
        this.put('pipe', X, Z, a, q.k === 'burst' ? '#4d86a8' : '#e3b52c');
        this.put('spoil', ...beside(q.at, a, 0.02, LANE + 0.13), a);
      }
      if (q.k === 'burst' && pools < 24) {
        // It spreads as long as it runs, along the gutter.
        const wide = Math.min(1, 0.35 + (S.tick - q.s) / 60);
        this.at.compose(
          this.p.set(X, this.y(X, Z) + 0.004, Z),
          this.turn(a),
          this.s.set(0.2 * wide + 0.05, 1, 0.52 * wide),
        );
        this.pool.setMatrixAt(pools++, this.at);
        if (now > 0.02 && w < DROPS * 6 - DROPS) w = this.jet(w, X, Z, now, sec);
      }
      if (busy)
        // First the valve; then by turns the shovel around the pipe, and hands in the trench.
        this.team(
          q,
          team.staff,
          [beside(q.at, a, 0.07, LANE - 0.05), beside(q.at, a, -0.14, LANE + 0.13)],
          [X, Z],
          now > 0 ? ['turn', 'guide'] : (sec / 18 + q.i) % 2 < 1 ? ['dig', 'note'] : ['tend', 'dig'],
        );
    }
    for (const id of this.push.keys()) if (!calls.some((q) => q.i === id)) this.push.delete(id);
    for (let j = this.paving.length - 1; j >= 0; j--) if (this.paving[j].till < sec) this.paving.splice(j, 1);
    if (!under)
      for (const m of this.paving) {
        const i = cellOf(m),
          a = axis(i);
        if (!close(i)) continue;
        this.fence(i, a, 0.42, sec);
        this.put('tar', ...beside(i, a, 0, LANE), a);
        // One rakes the hot tarmac, one follows with the compactor, up and down; the third looks at the watch.
        const [u, w] = beside(i, a, 0, LANE),
          strip = 0.3,
          p = (sec * GESTURES.tamp.v * TALL) / strip + hash(i),
          up = p % 2 < 1,
          f = up ? p % 1 : 1 - (p % 1);
        for (const [k, act, [x, z]] of [
          [0, 'rake', beside(i, a, -0.24, LANE + 0.02)],
          [1, 'tamp', beside(i, a, -0.02 + f * strip, LANE - 0.03)],
          [2, 'note', beside(i, a, 0.3, LANE + 0.17)],
        ] as const)
          this.hands.push({
            id: -(9e6 + i * 4 + k),
            x,
            z,
            a: act === 'tamp' ? a + (up ? 0 : Math.PI) : Math.atan2(u - x, w - z),
            act,
            work: { on: 'hot' },
          });
      }
    if (!under)
      for (const i of S.wild.wrecks) {
        if (!close(i)) continue;
        const a = axis(i),
          [X, Z] = beside(i, a, 0, LANE - 0.02);
        this.put('wreck', X, Z, a, ['#b9c2c8', '#7d93a6', '#a8584d', '#d8d3c6', '#5f7466'][i % 5]);
        for (const f of [-0.36, -0.12, 0.12, 0.36]) this.put('cone', ...beside(i, a, f, LANE - 0.11), a);
        for (const e of [-1, 1]) this.put('sign', ...beside(i, a, e * 0.55, LANE + 0.09), a + (e > 0 ? 0 : Math.PI));
      }
    for (const [m, n] of [
      ...(Object.keys(this.m) as (keyof typeof SHAPES)[]).map((k) => [this.m[k], this.n[k]] as const),
      [this.water, w] as const,
      [this.pool, pools] as const,
      [this.spark, sparks] as const,
    ]) {
      m.count = n;
      if (!n) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  /** Two people of the firm around their trench, or in front of their cabinet: what is dug is already drawn. */
  private team(q: CallDTO, staff: number[], at: [number, number][], look: [number, number], acts: Deed[]) {
    at.forEach(([x, z], i) => {
      this.hands.push({
        id: staff[i] ?? 9.4e6 + q.i * 2 + i,
        x,
        z,
        a: Math.atan2(look[0] - x, look[1] - z),
        act: acts[i],
        work: { on: null },
      });
    });
  }
  /** Water thrown up by its own pressure and brought down by its weight: every drop follows its own arc. */
  private jet(w: number, x: number, z: number, push: number, sec: number) {
    const up = 1.62 * Math.sqrt(push),
      g = 2.2,
      y = this.y(x, z);
    for (let i = 0; i < DROPS; i++) {
      const life = 1.55,
        t = ((sec + hash(i) * life) % life) * (0.96 + hash(i * 3) * 0.08),
        gust = 0.86 + 0.14 * Math.sin(sec * 9 + i * 0.7),
        v = up * (0.72 + hash(i * 5) * 0.28) * gust,
        h = v * t - (g * t * t) / 2;
      if (h < 0) continue;
      const a = hash(i * 11) * 6.283,
        out = (0.03 + hash(i * 13) ** 2 * 0.17) * t,
        d = 0.0045 + hash(i * 17) * 0.006 + t * 0.005,
        fast = Math.abs(v - g * t);
      this.at.compose(
        this.p.set(
          x + Math.cos(a) * out + Math.cos(S.weather.dir) * S.weather.wind * t * t * 0.1,
          y + 0.01 + h,
          z + Math.sin(a) * out + Math.sin(S.weather.dir) * S.weather.wind * t * t * 0.1,
        ),
        this.q.identity(),
        this.s.set(d, d * (1 + fast * 1.9), d),
      );
      this.water.setMatrixAt(w++, this.at);
    }
    return w;
  }
  /** A short circuit: a burst of sparks now and then, that fall and die on the pavement. */
  private flash(n: number, x: number, z: number, a: number, sec: number, seed: number) {
    const beat = sec * 0.55 + hash(seed) * 5,
      t = (beat % 1) / 0.55,
      wave = Math.floor(beat);
    if (t > 0.75) return n;
    const y = this.y(x, z);
    for (let i = 0; i < 26 && n < 200; i++) {
      const r = hash(wave * 31 + i),
        dir = a + (hash(wave * 7 + i * 3) - 0.5) * 2.2,
        out = (0.05 + r * 0.2) * t,
        h = 0.055 + (0.25 + hash(i * 5 + wave) * 0.35) * t - 1.7 * t * t;
      if (h < 0) continue;
      const d = 0.0032 * (1 - t);
      this.at.compose(
        this.p.set(x + Math.sin(dir) * (0.02 + out), y + h, z + Math.cos(dir) * (0.02 + out)),
        this.q.identity(),
        this.s.set(d, d * 2, d),
      );
      this.spark.setMatrixAt(n++, this.at);
    }
    return n;
  }
}
/** A pool with an uneven edge, one unit wide. */
function puddle() {
  const s = new T.Shape();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2,
      r = 1 + 0.11 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7);
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new T.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}
