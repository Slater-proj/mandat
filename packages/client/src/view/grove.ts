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
  private eye = { x: 0, z: 0, a: 0, b: 0, reach: 0, side: 0.25 };
  /** Same question on foot. `reach`: beyond, in cells, somebody is smaller than a pixel or two. 0: seen from above. */
  walk(cam: T.PerspectiveCamera | null, reach = 0) {
    this.eye.reach = reach;
    if (!cam) return;
    const e = cam.matrixWorld.elements,
      l = Math.hypot(e[8], e[10]) || 1;
    // Looking up or down, the picture opens on both sides: nearly all around for a pilot who looks at the ground.
    const half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.2 + (Math.abs(e[9]) > 0.35 ? 0.6 : 0);
    Object.assign(this.eye, { x: e[12], z: e[14], a: -e[8] / l, b: -e[10] / l, side: Math.cos(Math.min(3, half)) });
  }
  /** Whatever stands close counts even behind: it can be run into, and its shadow shows. */
  ahead(x: number, z: number) {
    const { eye } = this;
    if (!eye.reach) return true;
    const [dx, dz] = [x - eye.x, z - eye.z],
      d = Math.hypot(dx, dz);
    return d < 8 || (d < eye.reach && dx * eye.a + dz * eye.b > d * eye.side);
  }
  /** Distance to the walker. */
  far(x: number, z: number) {
    return Math.hypot(x - this.eye.x, z - this.eye.z);
  }
  /** Far from the walker and out of his picture: not even worth knowing exactly where. In cells, 0 for whoever counts. */
  beyond(x: number, z: number) {
    const { eye } = this;
    if (!eye.reach || this.ahead(x, z)) return 0;
    return Math.max(0, Math.hypot(x - eye.x, z - eye.z) - 18);
  }
  private field: T.Frustum | null = null;
  /** Something may be left out. */
  get sorts() {
    return this.on || !!this.field;
  }
  /**
   * The eye on the ground, for what does not move: buildings and plants. Whatever is near stays, even behind: its shadow
   * falls into the picture. `slack`: how far the head may turn, in radians, before the question is asked again.
   */
  face(cam: T.PerspectiveCamera | null, slack = 0.12) {
    this.field = null;
    if (!cam) return;
    const wide = cam.projectionMatrix.clone(),
      half = Math.atan(1 / wide.elements[5]) + slack,
      side = Math.atan(1 / wide.elements[0]) + slack;
    wide.elements[5] = 1 / Math.tan(Math.min(1.5, half));
    wide.elements[0] = 1 / Math.tan(Math.min(1.5, side));
    this.field = new T.Frustum().setFromProjectionMatrix(wide.multiply(new T.Matrix4().copy(cam.matrixWorld).invert()));
    this.ball.center.setFromMatrixPosition(cam.matrixWorld);
    Object.assign(this.eye, { x: this.ball.center.x, z: this.ball.center.z });
  }
  private ball = new T.Sphere();
  /** Out of the eye's field, and too far for its shadow to show. `high`: a tower throws its shadow further. */
  behind(x: number, y: number, z: number, r: number, high = r) {
    if (!this.field) return false;
    if (Math.hypot(x - this.eye.x, z - this.eye.z) < 7 + r + high * 2) return false;
    this.ball.center.set(x, y, z);
    // A cell more: the player walks that far before the question is asked again.
    this.ball.radius = r + 1.5;
    return !this.field.intersectsSphere(this.ball);
  }
  has(x: number, y: number, z: number, slack = 0) {
    if (!this.on) return !this.behind(x, y, z, 1);
    const e = this.e,
      u = e[0] * x + e[4] * y + e[8] * z + e[12],
      v = e[1] * x + e[5] * y + e[9] * z + e[13];
    return Math.abs(u) <= this.mx * (1 + slack) && Math.abs(v) <= this.my * (1 + slack);
  }
  /** Is a ball of this size wholly out of the picture? */
  misses(x: number, y: number, z: number, r: number) {
    if (!this.on) return this.behind(x, y, z, r);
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
/** Only the head of the buffers goes to the graphics card: the rest is not drawn. */
function send(m: T.InstancedMesh, n: number) {
  for (const [a, size] of [
    [m.instanceMatrix, 16],
    [m.instanceColor!, 3],
  ] as const) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * size);
    a.needsUpdate = true;
  }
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
  send(m, m.count);
  m.boundingSphere = null;
  return shown;
}
/** Packs the plants in sight. `half`: one in two stands for both. Returns how many are drawn. */
export function cull(m: T.InstancedMesh, sight: Sight, half = false): number {
  const g = m.userData.grove as Grove,
    all = g.matrices.length / 16,
    M = m.instanceMatrix.array as Float32Array,
    C = m.instanceColor!.array as Float32Array;
  if (!sight.sorts) {
    if (!g.whole) {
      M.set(g.matrices);
      C.set(g.colors);
      send(m, all);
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
    send(m, n);
    g.whole = n === all;
  }
  m.count = n;
  return n;
}
