/** Shapes a box cannot give: bent skins, pulled-out profiles, bars, turned parts. Shared by whatever is drawn on wheels. */
import * as T from 'three';
import type { Kit } from './models.ts';

export type P2 = [number, number];
export type P3 = [number, number, number];
/** What covers a patch: a colour, a colour that shines, or nothing. */
export type Cover = string | [colour: string, glow: number] | null;

/** A skin from rows of points, smooth across every seam but the outer edges. `keep` colours each patch, or leaves it out. */
export function skin(k: Kit, rows: P3[][], keep: (row: number, col: number) => Cover) {
  const cols = rows[0].length,
    n = rows.map((r) => r.map(() => new T.Vector3())),
    [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const face = (p: [number, number][]) => {
    const [A, B, C] = p.map(([i, j]) => rows[i][j]);
    a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    b.set(C[0] - A[0], C[1] - A[1], C[2] - A[2]);
    c.crossVectors(a, b);
    for (const [i, j] of p) n[i][j].add(c);
  };
  const two = (i: number, j: number): [number, number][][] => [
    [
      [i, j],
      [i + 1, j],
      [i + 1, j + 1],
    ],
    [
      [i, j],
      [i + 1, j + 1],
      [i, j + 1],
    ],
  ];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < cols - 1; j++) for (const t of two(i, j)) face(t);
  const by = new Map<string, { c: string; glow: number; p: number[]; n: number[] }>();
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < cols - 1; j++) {
      const got = keep(i, j);
      if (!got) continue;
      const [colour, glow] = typeof got === 'string' ? [got, 0] : got,
        key = `${colour} ${glow}`;
      let q = by.get(key);
      if (!q) by.set(key, (q = { c: colour, glow, p: [], n: [] }));
      for (const t of two(i, j))
        for (const [x, y] of t) {
          const v = n[x][y];
          q.p.push(...rows[x][y]);
          const l = v.length() || 1;
          q.n.push(v.x / l, v.y / l, v.z / l);
        }
    }
  for (const q of by.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3));
    g.userData.round = true;
    k.add(g, q.c, q.glow);
  }
}
/** One cross-section of a body that lies along z. `e`: 2 an ellipse, 6 nearly a box. */
export interface Rib {
  z: number;
  /** Half width, and height from bottom to top. */
  w: number;
  y0: number;
  y1: number;
  e?: number;
}
/** A closed body through its ribs, whichever end they start from. `cover` knows where the patch is: z, height from 0 to 1 in its rib, and x. */
export function shell(k: Kit, l: Rib[], cover: (z: number, up: number, x: number) => Cover, seg = 24) {
  const ribs = l[0].z < l[l.length - 1].z ? l : [...l].reverse(),
    rows = ribs.map(({ z, w, y0, y1, e = 2 }) => {
      const row: P3[] = [];
      for (let j = 0; j <= seg; j++) {
        // Clockwise from below, seen from the front: the skin then faces outwards, and its seam is underneath.
        const a = -Math.PI / 2 - (j / seg) * Math.PI * 2,
          [c, s] = [Math.cos(a), Math.sin(a)],
          p = 2 / e;
        row.push([
          Math.sign(c) * Math.abs(c) ** p * w,
          (y0 + y1) / 2 + (Math.sign(s) * Math.abs(s) ** p * (y1 - y0)) / 2,
          z,
        ]);
      }
      return row;
    }),
    mid = (i: number, j: number, d: 0 | 1 | 2) =>
      (rows[i][j][d] + rows[i + 1][j][d] + rows[i][j + 1][d] + rows[i + 1][j + 1][d]) / 4;
  skin(k, rows, (i, j) => {
    const r = ribs[i],
      q = ribs[i + 1],
      [y0, y1] = [(r.y0 + q.y0) / 2, (r.y1 + q.y1) / 2];
    return cover(mid(i, j, 2), (mid(i, j, 1) - y0) / (y1 - y0 || 1), mid(i, j, 0));
  });
  // An end that is still wide is closed with a flat face.
  for (const front of [false, true]) {
    const r = ribs[front ? ribs.length - 1 : 0],
      row = rows[front ? rows.length - 1 : 0];
    if (r.w < 0.004) continue;
    const y = (r.y0 + r.y1) / 2,
      hub = row.map(() => [0, y, r.z] as P3);
    skin(k, front ? [row, hub] : [hub, row], () => cover(r.z, 0.5, 0));
  }
}
/** A side view (z, y) as wide as `w`, with softened edges. */
export function slab(k: Kit, side: P2[], w: number, c: string, x = 0, soft = 0.003, glow = 0) {
  const g = new T.ExtrudeGeometry(new T.Shape(side.map(([z, y]) => new T.Vector2(-z, y))), {
    depth: w - soft * 2,
    bevelEnabled: soft > 0,
    bevelSize: soft,
    bevelThickness: soft,
    bevelOffset: -soft,
    bevelSegments: 1,
    curveSegments: 8,
  });
  g.translate(0, 0, -(w - soft * 2) / 2);
  g.rotateY(Math.PI / 2);
  g.translate(x, 0, 0);
  k.add(g, c, glow);
}
/** A plan (x, z) as thick as `h`, its foot at `y`: wings, decks, fins lying flat. */
export function sheet(k: Kit, plan: P2[], y: number, h: number, c: string, soft = 0) {
  const g = new T.ExtrudeGeometry(new T.Shape(plan.map(([x, z]) => new T.Vector2(x, -z))), {
    depth: h - soft * 2,
    bevelEnabled: soft > 0,
    bevelSize: soft,
    bevelThickness: soft,
    bevelOffset: -soft,
    bevelSegments: 1,
    curveSegments: 8,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y + soft, 0);
  k.add(g, c);
}
/** Round bar between two points of a side view. */
export function bar(k: Kit, x: number, a: P2, b: P2, r: number, c: string) {
  const [dz, dy] = [b[0] - a[0], b[1] - a[1]],
    g = new T.CylinderGeometry(r, r, Math.hypot(dz, dy), sides(r, 12), 1, thrifty && r < 0.004);
  g.rotateX(Math.atan2(dz, dy));
  g.translate(x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2);
  k.add(g, c);
}
/**
 * Small things found by the hundred in gardens and shop windows: a chair leg two millimetres wide on the screen has no
 * use for twelve sides, nor for ends that nobody sees. Machines one sits in keep them all.
 */
let thrifty = false;
export function thrift(draw: () => void) {
  thrifty = true;
  try {
    draw();
  } finally {
    thrifty = false;
  }
}
const sides = (r: number, seg: number) =>
  thrifty ? Math.min(seg, r < 0.0022 ? 4 : r < 0.005 ? 6 : r < 0.012 ? 8 : r < 0.018 ? 12 : 16) : seg;
/** Round rod between any two points. */
export function rod(k: Kit, a: Readonly<P3>, b: Readonly<P3>, r: number, c: string, r2 = r, seg = 12, glow = 0) {
  const A = new T.Vector3(...a),
    d = new T.Vector3(...b).sub(A),
    g = new T.CylinderGeometry(r2, r, d.length(), sides(Math.max(r, r2), seg), 1, thrifty && r < 0.004);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  g.userData.round = true;
  k.add(g, c, glow);
}
/** Axle across the machine. */
export function pin(k: Kit, x: number, z: number, y: number, r: number, w: number, c: string, seg = 14) {
  const g = new T.CylinderGeometry(r, r, w, sides(r, seg));
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  k.add(g, c);
}
/** Turned on a lathe: `side` goes up as radius and height. `cover` paints each patch from its height and its angle. */
export function turned(
  k: Kit,
  x: number,
  z: number,
  side: P2[],
  cover: string | ((y: number, a: number) => Cover),
  most = 24,
  start = 0,
) {
  const seg = sides(Math.max(...side.map(([r]) => r)), most);
  const rows: P3[][] = [];
  for (let i = 0; i <= seg; i++) {
    const a = start + (i / seg) * Math.PI * 2;
    rows.push(side.map(([r, y]) => [x + Math.sin(a) * r, y, z + Math.cos(a) * r]));
  }
  skin(k, rows, (i, j) =>
    typeof cover === 'string'
      ? cover
      : cover((side[j][1] + side[j + 1][1]) / 2, start + ((i + 0.5) / seg) * Math.PI * 2),
  );
}
/** Rounded block standing on `y`. */
export function soft(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  r = Math.min(w, h, d) * 0.2,
  glow = 0,
) {
  const o: P2[] = [];
  for (const [sx, sy, from] of [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ])
    for (let i = 0, n = thrifty ? 1 : 3; i <= n; i++) {
      const a = ((from + i / n) * Math.PI) / 2;
      o.push([sx * (d / 2 - r) + Math.cos(a) * r + z, sy * (h / 2 - r) + Math.sin(a) * r + y + h / 2]);
    }
  slab(k, o, w, c, x, r * 0.6, glow);
}
