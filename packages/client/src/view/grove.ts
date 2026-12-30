import * as T from 'three';

/**
 * A batch of plants that only draws those in sight.
 * One batch covers a whole sector; close to the ground, most of a sector lies outside the picture and would still go
 * through the graphics card. The full list stays here, those in sight are packed at the head of the buffers.
 */
export interface Grove {
  matrices: Float32Array;
  colors: Float32Array;
  /** Every plant is in the buffers, in their first order. */
  whole: boolean;
}
export interface Planted {
  m: T.Matrix4;
  c: T.Color;
}
export function grove(g: T.BufferGeometry, m: T.Material, l: Planted[]): T.InstancedMesh {
  const i = new T.InstancedMesh(g, m, l.length);
  // One in two first, then the others: seen from very high, the first half is enough. See `cull`.
  [...l.filter((_, n) => !(n % 2)), ...l.filter((_, n) => n % 2)].forEach((o, n) => {
    i.setMatrixAt(n, o.m);
    i.setColorAt(n, o.c);
  });
  i.computeBoundingSphere();
  i.userData.grove = {
    matrices: (i.instanceMatrix.array as Float32Array).slice(),
    colors: (i.instanceColor!.array as Float32Array).slice(),
    whole: true,
  } satisfies Grove;
  return i;
}
/** What the camera shows, a little widened: two directions of the ground and how far the picture reaches along them. */
export class Sight {
  /** Off while the player walks: the eye then looks along the ground. */
  on = false;
  private e = new T.Matrix4().elements;
  private mx = 1;
  private my = 1;
  /** Recomputed for an orthographic camera; `margin` in cells keeps shadows and tall trees from popping. */
  aim(cam: T.OrthographicCamera, margin: number) {
    this.e = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    this.mx = 1 + (margin * 2) / (cam.right - cam.left);
    this.my = 1 + (margin * 2) / (cam.top - cam.bottom);
    this.on = true;
  }
  private eye = { x: 0, z: 0, a: 0, b: 0, reach: 0 };
  /** Same question on foot. `reach`: beyond, in cells, somebody is smaller than a pixel or two. 0: seen from above. */
  walk(cam: T.Camera | null, reach = 0) {
    this.eye.reach = reach;
    if (!cam) return;
    const e = cam.matrixWorld.elements,
      l = Math.hypot(e[8], e[10]) || 1;
    Object.assign(this.eye, { x: e[12], z: e[14], a: -e[8] / l, b: -e[10] / l });
  }
  /** Whatever stands close counts even behind: it can be run into, and its shadow shows. */
  ahead(x: number, z: number) {
    const { eye } = this;
    if (!eye.reach) return true;
    const [dx, dz] = [x - eye.x, z - eye.z],
      d = Math.hypot(dx, dz);
    return d < 8 || (d < eye.reach && dx * eye.a + dz * eye.b > d * 0.25);
  }
  has(x: number, y: number, z: number, slack = 0) {
    if (!this.on) return true;
    const e = this.e,
      u = e[0] * x + e[4] * y + e[8] * z + e[12],
      v = e[1] * x + e[5] * y + e[9] * z + e[13];
    return Math.abs(u) <= this.mx * (1 + slack) && Math.abs(v) <= this.my * (1 + slack);
  }
  /** Is a ball of this size wholly out of the picture? */
  misses(x: number, y: number, z: number, r: number) {
    if (!this.on) return false;
    const e = this.e,
      u = Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) - r * Math.hypot(e[0], e[4], e[8]),
      v = Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) - r * Math.hypot(e[1], e[5], e[9]);
    return u > this.mx || v > this.my;
  }
}
/** Remembers every copy of a batch as it stands, before some of them are left out: see `sift`. */
export function hold(m: T.InstancedMesh) {
  m.userData.grove = {
    matrices: (m.instanceMatrix.array as Float32Array).slice(0, m.count * 16),
    colors: (m.instanceColor!.array as Float32Array).slice(0, m.count * 3),
    whole: true,
  } satisfies Grove;
}
/** Packs the buildings of a batch that may show, whole. Returns the rank each of them had. */
export function sift(m: T.InstancedMesh, sight: Sight): number[] {
  if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  const g = m.userData.grove as Grove,
    M = m.instanceMatrix.array as Float32Array,
    C = m.instanceColor!.array as Float32Array,
    b = m.geometry.boundingBox!,
    [w, h] = [Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), b.max.y],
    // From the middle of its walls to a corner of its roof.
    r = Math.hypot(w * Math.SQRT2, h / 2),
    shown: number[] = [];
  for (let i = 0; i * 16 < g.matrices.length; i++) {
    const o = i * 16;
    if (sight.misses(g.matrices[o + 12], g.matrices[o + 13] + h / 2, g.matrices[o + 14], r)) continue;
    M.set(g.matrices.subarray(o, o + 16), shown.length * 16);
    C.set(g.colors.subarray(i * 3, i * 3 + 3), shown.length * 3);
    shown.push(i);
  }
  m.count = shown.length;
  m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
  m.boundingSphere = null;
  return shown;
}
/** Packs the plants in sight. `half`: one in two stands for both. Returns how many are drawn. */
export function cull(m: T.InstancedMesh, sight: Sight, half = false): number {
  const g = m.userData.grove as Grove,
    all = g.matrices.length / 16,
    M = m.instanceMatrix.array as Float32Array,
    C = m.instanceColor!.array as Float32Array;
  if (!sight.on) {
    if (!g.whole) {
      M.set(g.matrices);
      C.set(g.colors);
      m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
      g.whole = true;
    }
    m.count = half ? Math.ceil(all / 2) : all;
    return m.count;
  }
  // The graphics card does not even hear about it.
  const ball = m.boundingSphere;
  if (ball && sight.misses(ball.center.x, ball.center.y, ball.center.z, ball.radius)) return m.count;
  let n = 0;
  for (let i = 0; i < all; i++) {
    const o = i * 16;
    if (!sight.has(g.matrices[o + 12], g.matrices[o + 13], g.matrices[o + 14])) continue;
    // Nothing moved so far: the head of the buffer is already right.
    if (n !== i || !g.whole) {
      M.set(g.matrices.subarray(o, o + 16), n * 16);
      C.set(g.colors.subarray(i * 3, i * 3 + 3), n * 3);
    }
    n++;
  }
  if (n !== all || !g.whole) {
    m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
    g.whole = n === all;
  }
  m.count = n;
  return n;
}
