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
  l.forEach((o, n) => {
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
  has(x: number, y: number, z: number, slack = 0) {
    if (!this.on) return true;
    const e = this.e,
      u = e[0] * x + e[4] * y + e[8] * z + e[12],
      v = e[1] * x + e[5] * y + e[9] * z + e[13];
    return Math.abs(u) <= this.mx * (1 + slack) && Math.abs(v) <= this.my * (1 + slack);
  }
}
/** Packs the plants in sight. Returns how many are drawn. */
export function cull(m: T.InstancedMesh, sight: Sight): number {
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
    m.count = all;
    return all;
  }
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
