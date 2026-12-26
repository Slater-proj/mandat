/**
 * What the hands of gestures.ts hold, and what they work on: one drawing for each tool, in centimetres, its near end at
 * the origin and its working end along +z, the sky towards +y. Whatever stands on the ground beside the worker is drawn
 * in the space of the body: origin between the feet, +z ahead.
 */
import * as T from 'three';
import { GESTURES, type Gestured, toolOf } from './gestures.ts';
import { Kit } from './models.ts';

const ASH = '#c79d63',
  STEEL = '#8d999f',
  DARK = '#2a2e33',
  YELLOW = '#efb02e',
  RED = '#c8402f',
  EARTH = '#6d5139',
  MORTAR = '#b3ada1',
  BRICK = '#a9553c',
  PINE = '#d3ab70';
type P3 = [number, number, number];
/** A round bar between two points. */
function bar(k: Kit, a: P3, b: P3, r: number, c: string, seg = 8, r1 = r) {
  const A = new T.Vector3(...a),
    d = new T.Vector3(...b).sub(A),
    g = new T.CylinderGeometry(r1, r, d.length(), seg);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  g.userData.round = true;
  k.add(g, c);
}
function wheel(k: Kit, x: number, y: number, z: number, r: number, w: number, c = DARK) {
  bar(k, [x - w / 2, y, z], [x + w / 2, y, z], r, c, 18);
  bar(k, [x - w / 2 - 0.4, y, z], [x + w / 2 + 0.4, y, z], r * 0.55, STEEL, 12);
}
/** A plate cut to a shape seen from above, `t` thick, bent up at its sides by `dish`. */
function blade(k: Kit, l: [number, number][], y: number, t: number, c: string, dish = 0) {
  const s = new T.Shape(l.map(([x, z]) => new T.Vector2(x, z))),
    g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 4 }),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z, h] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, x, y + h + dish * (x / 12) ** 2, z);
  }
  // The outline was drawn from the other side: its faces are turned over.
  const o = g.toNonIndexed(),
    q = o.attributes.position,
    v = [0, 0, 0];
  for (let i = 0; i < q.count; i += 3) {
    for (let j = 0; j < 3; j++) v[j] = q.getComponent(i + 1, j);
    for (let j = 0; j < 3; j++) q.setComponent(i + 1, j, q.getComponent(i + 2, j));
    for (let j = 0; j < 3; j++) q.setComponent(i + 2, j, v[j]);
  }
  k.add(o, c);
}
/** A heap with an uneven surface, half a metre wide and as high as asked. */
function mound(k: Kit, x: number, z: number, r: number, h: number, c: string, y = 0) {
  const g = new T.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [a, b, d] = [p.getX(i), p.getY(i), p.getZ(i)],
      m = 1 + 0.1 * Math.sin(a * 6 + d * 4) + 0.07 * Math.sin(d * 11 - a * 5);
    p.setXYZ(i, x + a * r * m, y + b ** 1.25 * h * m, z + d * r * m);
  }
  g.computeVertexNormals();
  g.userData.round = true;
  k.add(g, c);
}
const brick = (k: Kit, x: number, y: number, z: number, c = BRICK) => k.box(x, y, z, 21, 6.2, 10, c);

const DRAWN = {
  shovel(k: Kit) {
    bar(k, [0, 0, 2], [0, 0, 98], 1.7, ASH);
    bar(k, [-5.5, 0, 0], [5.5, 0, 0], 1.6, DARK);
    for (const s of [-1, 1]) bar(k, [s * 5.2, 0, 0], [0, 0, 9], 1.1, DARK);
    bar(k, [0, 0, 92], [0, -0.6, 106], 2.1, STEEL, 8, 1.4);
    const l: [number, number][] = [
      [-11.5, 102],
      [11.5, 102],
      [11.5, 122],
      [7, 130],
      [0, 134],
      [-7, 130],
      [-11.5, 122],
    ];
    blade(k, l, -1.6, 0.7, STEEL, 2.6);
  },
  /** What a full shovel carries. */
  clod(k: Kit) {
    mound(k, 0, 117, 10.5, 8, EARTH, -0.8);
  },
  sledge(k: Kit) {
    bar(k, [0, 0, -2], [0, 0, 84], 1.7, ASH);
    k.box(0, -3.4, 82, 6.8, 6.8, 6.8, DARK);
    for (const s of [-1, 1]) bar(k, [0, 0, 82], [0, s * 9.5, 82], 3.6, STEEL, 10);
  },
  hammer(k: Kit) {
    bar(k, [0, 0, -3], [0, 0, 26], 1.3, ASH);
    k.box(0, -5.2, 26, 2.6, 10, 2.6, STEEL);
    bar(k, [0, -7, 26], [0, -4.6, 26], 1.8, STEEL, 10);
  },
  trowel(k: Kit) {
    bar(k, [0, 0, -4], [0, 0, 8], 1.5, ASH);
    bar(k, [0, 0, 8], [0, -3, 13], 0.7, STEEL);
    const l: [number, number][] = [
      [-5.5, 12],
      [5.5, 12],
      [0, 29],
    ];
    blade(k, l, -3.4, 0.5, STEEL);
  },
  brick(k: Kit) {
    brick(k, 0, -4, 0);
  },
  handsaw(k: Kit) {
    k.box(0, -4, 3, 2.2, 10, 11, ASH);
    const l: [number, number][] = [
      [-5, 8],
      [5, 8],
      [2.4, 62],
      [-3.4, 62],
    ];
    const n = k.p.length;
    blade(k, l, 0, 0.35, STEEL);
    // On its edge: across becomes up.
    for (let i = n; i < k.p.length; i += 3) {
      [k.p[i], k.p[i + 1]] = [-k.p[i + 1], k.p[i]];
      [k.n[i], k.n[i + 1]] = [-k.n[i + 1], k.n[i]];
    }
  },
  rake(k: Kit) {
    bar(k, [0, 0, 0], [0, 0, 162], 1.5, ASH);
    k.box(0, -1.2, 162, 44, 2.6, 2.4, STEEL);
    for (let i = 0; i < 12; i++) bar(k, [-20.6 + i * 3.75, -1, 162], [-20.6 + i * 3.75, -7.5, 163], 0.5, STEEL, 4);
  },
  broom(k: Kit) {
    bar(k, [0, 0, 0], [0, 0, 138], 1.5, ASH);
    k.box(0, -2.4, 139, 42, 4.4, 7, '#8a4b32');
    k.box(0, -11.5, 141, 41, 9.4, 6, '#d9a24a');
  },
  /** Compressed air: a grey body between two sleeves, a bar across, a chisel. */
  breaker(k: Kit) {
    bar(k, [-24, 0, 0], [24, 0, 0], 2, DARK);
    for (const s of [-1, 1]) bar(k, [s * 15, 0, 0], [s * 24, 0, 0], 2.7, '#1d2023', 10);
    bar(k, [0, 0, 0], [0, 0, 16], 5, YELLOW, 14);
    bar(k, [0, 0, 16], [0, 0, 60], 7.2, YELLOW, 16);
    bar(k, [0, 0, 60], [0, 0, 74], 5, DARK, 14);
    bar(k, [0, 0, 74], [0, 0, 101], 2.2, STEEL, 8);
    bar(k, [0, 0, 101], [0, 0, 108], 2.2, STEEL, 8, 0.6);
    bar(k, [6, 0, 6], [22, 4, 40], 1.5, RED);
  },
  beam(k: Kit) {
    k.box(0, -4, 118, 15, 4, 236, PINE);
    k.box(0, 0, 118, 15, 4, 236, '#c89d60');
  },
  bag(k: Kit) {
    const g = new T.CapsuleGeometry(11, 34, 5, 14);
    g.rotateZ(Math.PI / 2).scale(1, 0.72, 1.25);
    g.translate(0, 0, 14);
    g.userData.round = true;
    k.add(g, '#cfc4ac');
    k.box(0, 7.2, 14, 22, 0.8, 15, '#4f7f9e');
  },
  barrow(k: Kit) {
    // Handles from the grips down to the axle, tray, legs.
    for (const s of [-1, 1]) {
      bar(k, [s * 27, 0, -8], [s * 24, -8, 52], 1.7, DARK);
      bar(k, [s * 24, -8, 52], [s * 6, -43, 118], 1.7, DARK);
      bar(k, [s * 24, -9, 46], [s * 22, -60, 50], 1.6, DARK);
      bar(k, [s * 22, -60, 50], [s * 23, -13, 74], 1.4, DARK);
    }
    wheel(k, 0, -44, 118, 18, 7);
    const tray = new T.CylinderGeometry(46, 26, 24, 4, 1, true);
    tray.rotateY(Math.PI / 4);
    tray.scale(0.86, 1, 1.12);
    tray.translate(0, 5, 76);
    for (const g of [tray, tray.clone().scale(1, 1, 1)]) {
      if (g !== tray) {
        const l = g.index!;
        for (let i = 0; i < l.count; i += 3) l.setXYZ(i, l.getX(i), l.getX(i + 2), l.getX(i + 1));
      }
      k.add(g, g === tray ? '#3f7a4a' : '#356840');
    }
    k.box(0, -7.6, 76, 31, 1.2, 41, '#356840');
  },
  heaped(k: Kit) {
    mound(k, 0, 76, 21, 20, '#8c7a63', 6);
  },
  /** Plate compactor: engine on its springs, a curved plate, a handle bar. */
  rammer(k: Kit) {
    const y = -94;
    bar(k, [-20, 0, 0], [20, 0, 0], 1.7, DARK);
    for (const s of [-1, 1]) bar(k, [s * 18, 0, 0], [s * 15, y + 14, 46], 1.6, DARK);
    k.box(0, y - 3, 66, 42, 3, 52, '#6b7278');
    k.box(0, y, 66, 38, 8, 34, DARK);
    k.box(0, y + 8, 68, 30, 21, 30, YELLOW);
    k.box(0, y + 29, 66, 20, 7, 20, DARK);
    bar(k, [-15, y + 24, 78], [15, y + 24, 78], 6, DARK, 14);
  },
  roller(k: Kit) {
    bar(k, [0, 0, 0], [0, 0, 98], 1.5, ASH);
    bar(k, [0, 0, 98], [12, 0, 101], 0.6, STEEL);
    bar(k, [12, 0, 101], [12, 0, 108], 0.6, STEEL);
    bar(k, [-12, 0, 108], [12, 0, 108], 3.6, '#f1ede2', 14);
  },
  trimmer(k: Kit) {
    k.box(0, -5, 12, 9, 11, 24, '#e2702c');
    bar(k, [-6, 8, 26], [6, 8, 26], 1.3, DARK);
    for (const s of [-1, 1]) bar(k, [s * 6, 8, 26], [s * 4.4, -1, 26], 1.2, DARK);
    k.box(0, -0.8, 62, 6.5, 1.4, 76, STEEL);
    for (let i = 0; i < 14; i++) k.box(0, -0.6, 28 + i * 5.3, 12, 1, 2, '#6d777d');
  },
  polesaw(k: Kit) {
    bar(k, [0, 0, 0], [0, 0, 128], 1.6, '#e2702c');
    bar(k, [0, 0, 126], [0, -5, 154], 0.9, STEEL);
    k.box(0, -5.4, 142, 0.9, 5, 30, STEEL);
  },
  /** T-shaped key of a valve. */
  key(k: Kit) {
    bar(k, [-30, 0, 0], [30, 0, 0], 1.7, DARK);
    bar(k, [0, 0, 0], [0, 0, 84], 1.6, STEEL);
    k.box(0, -3, 86, 6, 6, 7, STEEL);
  },
  // --- On the ground, in front of the worker -----------------------------------------------------
  /** A stake half driven in. */
  stake(k: Kit) {
    k.box(0, 0, 110, 7, 52, 7, PINE).box(0, 52, 110, 8, 3, 8, ASH);
  },
  /** The dug hole and what came out of it, on the left. */
  pit(k: Kit) {
    const g = new T.CircleGeometry(30, 20);
    g.rotateX(-Math.PI / 2);
    g.translate(4, 0.9, 104);
    k.add(g, '#3d2c1e');
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283,
        s = new T.DodecahedronGeometry(4 + ((i * 7) % 5), 0);
      s.scale(1.3, 0.6, 1);
      s.translate(4 + Math.cos(a) * 31, 0.6, 104 + Math.sin(a) * 31);
      k.add(s, i % 3 ? EARTH : '#7d6047');
    }
  },
  spoil(k: Kit) {
    mound(k, 112, 62, 44, 34, EARTH);
  },
  /** Panel of a formwork lying on its battens. */
  form(k: Kit) {
    for (const z of [50, 92]) k.box(6, 0, z, 118, 6, 8, ASH);
    for (let i = 0; i < 6; i++) k.box(-44 + i * 20, 6, 71, 19.2, 3, 62, i % 2 ? PINE : '#cba066');
  },
  /** One course of the wall being laid. */
  course(k: Kit) {
    for (let i = 0; i < 6; i++) brick(k, -55 + i * 22, 0.9, 62, ['#a9553c', '#b35f43', '#9d4c36'][i % 3]);
    k.box(0, 0, 62, 131, 1, 9, MORTAR);
  },
  /** Bricks within reach on their pallet, and the tub of mortar. */
  stock(k: Kit) {
    for (const z of [-8, 12, 32]) k.box(74, 0, z, 52, 3.4, 9, PINE);
    for (let y = 0; y < 3; y++)
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 4; j++)
          brick(k, 62 + i * 22, 3.6 + y * 6.6, -4 + j * 11, (i + j + y) % 3 ? BRICK : '#b35f43');
    bar(k, [-62, 0, 34], [-62, 15, 34], 17, DARK, 16, 21);
    bar(k, [-62, 14, 34], [-62, 15.4, 34], 19.4, MORTAR, 16);
  },
  /** Trestles, and the plank being sawn. */
  bench(k: Kit) {
    for (const x of [-52, 58])
      for (const s of [-1, 1]) {
        bar(k, [x - 7, 0, 58 + s * 24], [x, 66, 58 + s * 3], 2.2, ASH, 5);
        bar(k, [x + 7, 0, 58 + s * 24], [x, 66, 58 + s * 3], 2.2, ASH, 5);
      }
    for (const x of [-52, 58]) k.box(x, 64, 58, 7, 6, 62, ASH);
    k.box(14, 70, 56, 190, 4, 22, PINE);
    mound(k, -14, 62, 13, 5, '#e3c58c');
  },
  /** Wet concrete between two boards. */
  slab(k: Kit) {
    k.box(0, 0, 118, 128, 3.4, 92, '#9b9a94');
    for (const s of [-1, 1]) k.box(s * 66, 0, 118, 4, 9, 98, PINE);
    mound(k, 4, 146, 30, 13, '#a5a49d', 2);
  },
  /** Tarmac still to spread. */
  hot(k: Kit) {
    mound(k, 2, 132, 34, 9, '#26282b');
  },
  leaves(k: Kit) {
    mound(k, 2, 138, 34, 17, '#b5702c');
    for (let i = 0; i < 26; i++)
      k.box(
        2 + Math.sin(i * 2.4) * (12 + i * 1.7),
        0.4,
        136 + Math.cos(i * 2.4) * (12 + i * 1.6),
        5,
        0.7,
        4,
        ['#c98a2e', '#9a4f24', '#d9a83a'][i % 3],
        0,
        i,
      );
  },
  /** Broken tarmac around the chisel. */
  chips(k: Kit) {
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        r = 6 + i * 1.9,
        g = new T.DodecahedronGeometry(2.4 + ((i * 5) % 4), 0);
      g.scale(1.3, 0.55, 1);
      g.rotateY(i);
      g.translate(Math.sin(a) * r, 0.8, 42 + Math.cos(a) * r);
      k.add(g, i % 3 ? '#4a4c4f' : '#6a5a48');
    }
  },
  /** Tray of paint and its ladle. */
  pot(k: Kit) {
    bar(k, [44, 0, 6], [44, 26, 6], 13, '#e9e6dc', 14, 14.5);
    bar(k, [44, 24.6, 6], [44, 25.4, 6], 13.4, '#d9c9a6', 14);
  },
  /** Signalling bat of whoever guides the crane: nothing in the hands, a cone to stand by. */
  cone(k: Kit) {
    k.box(-46, 0, 26, 27, 2.6, 27, DARK);
    bar(k, [-46, 2.6, 26], [-46, 46, 26], 10, '#f0641e', 14, 2);
    bar(k, [-46, 17, 26], [-46, 27, 26], 7.6, '#f4f4ee', 14, 5.6);
  },
} as const;
export type HandTool = keyof typeof DRAWN;
type When = (u: number) => boolean;
/** What goes with each gesture: in the hands, and on the ground. `grow`: a pile that gets higher as the job goes on. */
const WITH: Record<Gestured, { held?: [HandTool, When?][]; left?: HandTool; ground?: [HandTool, 'grow'?][] }> = {
  dig: { held: [['shovel'], ['clod', (u) => u > 0.3 && u < 0.64]], ground: [['pit'], ['spoil', 'grow']] },
  strike: { held: [['sledge']], ground: [['stake']] },
  nail: { held: [['hammer']], ground: [['form']] },
  lay: { held: [['trowel']], left: 'brick', ground: [['stock'], ['course', 'grow']] },
  saw: { held: [['handsaw']], ground: [['bench']] },
  rake: { held: [['rake']], ground: [['slab']] },
  sweep: { held: [['broom']] },
  drill: { held: [['breaker']], ground: [['chips']] },
  guide: { ground: [['cone']] },
  plank: { held: [['beam']] },
  sack: { held: [['bag']] },
  cart: { held: [['barrow'], ['heaped']] },
  back: {},
  tamp: { held: [['rammer']] },
  paint: { held: [['roller']], ground: [['pot']] },
  trim: { held: [['trimmer']] },
  lop: { held: [['polesaw']] },
  reach: {},
  turn: { held: [['key']] },
  tend: {},
};
export interface Work {
  /** What lies in front of the worker takes the place of the usual: hot tarmac under the rake, leaves. */
  on?: HandTool | null;
  /** An empty barrow on its way back. */
  bare?: boolean;
  /** Share of the job done at this spot, 0 to 1. */
  done?: number;
}
/** Courses of bricks a mason lays before moving on. */
const ROWS = 5;
/** From this far, a tool is less than a point on the screen. */
export const TOOLS_SEEN = 42;
export class HandTools {
  private m = {} as Record<HandTool, T.InstancedMesh>;
  private n = {} as Record<HandTool, number>;
  private readonly tool = new T.Matrix4();
  private readonly at = new T.Matrix4();
  private readonly one = new T.Matrix4();
  constructor(scene: T.Object3D, mat: T.Material) {
    for (const k of Object.keys(DRAWN) as HandTool[]) {
      const kit = new Kit(5);
      DRAWN[k](kit);
      const i = new T.InstancedMesh(kit.build(), mat, k === 'course' ? 300 : 90);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = k !== 'pit' && k !== 'chips';
      i.receiveShadow = true;
      i.name = k;
      this.m[k] = i;
      this.n[k] = 0;
      scene.add(i);
    }
  }
  begin() {
    for (const k in this.n) this.n[k as HandTool] = 0;
  }
  private put(k: HandTool, m: T.Matrix4) {
    const i = this.n[k];
    if (i >= this.m[k].instanceMatrix.count) return;
    this.m[k].setMatrixAt(i, m);
    this.n[k]++;
  }
  /** `body`: from the space of the body, in centimetres, to the map; `u`: share of the gesture done. */
  hold(act: Gestured, u: number, body: T.Matrix4, w: Work = {}) {
    const q = GESTURES[act].at(u),
      { held, left, ground } = WITH[act];
    if (held) {
      this.at.multiplyMatrices(body, toolOf(q, this.tool));
      for (const [k, when] of held) if ((!when || when(u)) && !(w.bare && k === 'heaped')) this.put(k, this.at);
    }
    // The brick leaves the hand once it lies on the wall.
    if (left && u > 0.26 && u < 0.6 && typeof q.left !== 'number')
      this.put(left, this.at.copy(body).multiply(this.one.makeTranslation(...q.left)));
    if (w.on) this.put(w.on, body);
    for (const [k, how] of w.on === undefined ? (ground ?? []) : []) {
      if (!how) this.put(k, body);
      else if (k === 'course')
        for (let r = 0; r <= Math.floor((w.done ?? 0.6) * ROWS); r++)
          this.put(k, this.at.copy(body).multiply(this.one.makeTranslation(r % 2 ? 11 : 0, r * 7.2, 0)));
      else this.put(k, this.at.copy(body).multiply(this.one.makeScale(1, 0.25 + 0.75 * (w.done ?? 0.6), 1)));
    }
  }
  end() {
    for (const k in this.m) {
      const m = this.m[k as HandTool];
      m.count = this.n[k as HandTool];
      if (m.count) m.instanceMatrix.needsUpdate = true;
    }
  }
  hide(on: boolean) {
    for (const m of Object.values(this.m)) m.visible = !on;
  }
}
