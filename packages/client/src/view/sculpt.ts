/** Rounded shapes for whatever is alive: a skin stretched over rings, lit smoothly, without a single box. */
import * as T from 'three';
import type { Kit } from './models.ts';

const col = new T.Color();
/** Centre of a ring (x, y, z), then its half-width and half-height. */
export type Ring = [number, number, number, number, number];
/** Paint of a point: how far along the shape, and how high on its side, from -1 (belly) to 1 (back). */
export type Coat = string | ((along: number, high: number) => string);

/** Adds a geometry as it is lit, instead of one flat face at a time. */
export function smooth(k: Kit, geo: T.BufferGeometry, c: string | ((i: number) => string), glow = 0) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const ix = geo.index?.array,
    P = geo.attributes.position,
    N = geo.attributes.normal,
    count = ix ? ix.length : P.count,
    [a, b, d] = k.held;
  for (let j = 0; j < count; j++) {
    const i = ix ? ix[j] : j;
    k.p.push(P.getX(i), P.getY(i), P.getZ(i));
    k.n.push(N.getX(i), N.getY(i), N.getZ(i));
    col.set(typeof c === 'string' ? c : c(i));
    k.c.push(col.r, col.g, col.b);
    k.g.push(glow);
    k.w.push(a, b, d);
  }
  return k;
}
/** A skin over rings, closed at both ends. The path lives in the plane of the animal: it bends up and down. */
export function loft(k: Kit, rings: Ring[], coat: Coat, seg = 8) {
  const p: number[] = [],
    ix: number[] = [],
    tint: string[] = [],
    n = rings.length;
  rings.forEach(([x, y, z, rx, ry], i) => {
    const a = rings[Math.max(0, i - 1)],
      b = rings[Math.min(n - 1, i + 1)],
      l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1,
      // Up, seen from the path.
      uy = (b[2] - a[2]) / l,
      uz = -(b[1] - a[1]) / l;
    for (let s = 0; s < seg; s++) {
      const t = (s / seg) * Math.PI * 2,
        o = Math.sin(t);
      p.push(x + Math.cos(t) * rx, y + o * ry * uy, z + o * ry * uz);
      tint.push(typeof coat === 'string' ? coat : coat(i / (n - 1), o));
      if (i < n - 1) {
        const q = i * seg + s,
          r = i * seg + ((s + 1) % seg);
        ix.push(q, r, q + seg, r, r + seg, q + seg);
      }
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return smooth(k, g, (i) => tint[i]);
}
export function ball(k: Kit, x: number, y: number, z: number, r: number, c: string, sx = 1, sy = 1, sz = 1) {
  const g = new T.SphereGeometry(r, 8, 6);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return smooth(k, g, c);
}
/** A flat leaf of skin seen from both sides: ears, fins, feathers. */
export function flap(k: Kit, pts: number[][], c: string, glow = 0) {
  for (const turn of [false, true])
    for (let i = 1; i < pts.length - 1; i++) {
      const g = new T.BufferGeometry(),
        t = turn ? [pts[0], pts[i + 1], pts[i]] : [pts[0], pts[i], pts[i + 1]];
      g.setAttribute('position', new T.Float32BufferAttribute(t.flat(), 3));
      smooth(k, g, c, glow);
    }
  return k;
}
