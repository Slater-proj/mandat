/**
 * Lamp posts, signs and railings in the way of a machine: they bend over and lie where they fell. The model that stood
 * in the street is taken out of its mesh, and a copy of it goes down on its own.
 */
import * as T from 'three';
import type { Hull } from './contact.ts';
import { placed } from './hulls.ts';

/** Whoever moves by itself is not street furniture: it is drawn again at every picture. */
const ALIVE = /^(car|two|town):|^(patrol|van|cannon|forwarder|cargo)$/;
interface Fallen {
  /** What it was drawn with, and where, to take it out again each time the street is redrawn. */
  mesh: T.InstancedMesh;
  x: number;
  z: number;
  copy: T.Mesh;
  foot: T.Matrix4;
  axis: T.Vector3;
  /** Angle from upright, its speed, and height of the thing. */
  a: number;
  w: number;
  tall: number;
}
export class Topple {
  private l: Fallen[] = [];
  private near: (Hull & { n: number; m: T.InstancedMesh })[] = [];
  private turn = new T.Quaternion();
  private m4 = new T.Matrix4();
  constructor(
    private scene: T.Scene,
    /** Everything solid that stands in the street. */
    private hard: () => T.InstancedMesh[],
  ) {}
  /** What stands within `R` of a place, looked at a few times a second. */
  look(x: number, z: number, R: number) {
    this.near = [];
    for (const m of this.hard()) {
      if (ALIVE.test(m.name)) continue;
      for (const h of placed(m, x, z, R)) this.near.push(Object.assign(h, { m }));
    }
    this.hide();
  }
  /** Whatever answers to this, among what stands around. */
  find(met: (h: Hull) => boolean): (Hull & { n: number; m: T.InstancedMesh }) | null {
    return this.near.find(met) ?? null;
  }
  /** Down it goes, along `dx, dz`. Returns how tall it was. */
  push(h: Hull & { n: number; m: T.InstancedMesh }, dx: number, dz: number, speed: number): number {
    const m4 = new T.Matrix4();
    h.m.getMatrixAt(h.n, m4);
    const e = m4.elements,
      copy = new T.Mesh(h.m.geometry, h.m.material);
    copy.matrixAutoUpdate = false;
    copy.castShadow = copy.receiveShadow = true;
    copy.frustumCulled = false;
    this.scene.add(copy);
    this.l.push({
      ...{ mesh: h.m, x: e[12], z: e[14], copy, foot: m4, a: 0.05, w: Math.min(3, speed / Math.max(0.05, h.tall)) },
      axis: new T.Vector3(dz, 0, -dx).normalize(),
      tall: h.tall,
    });
    this.near = this.near.filter((o) => o.m !== h.m || o.n !== h.n);
    this.hide();
    return h.tall;
  }
  /** The street is drawn again now and then: what lies on the ground must not stand up with it. */
  hide() {
    for (const f of this.l) {
      const a = f.mesh.instanceMatrix.array as Float32Array;
      for (let i = 0; i < f.mesh.count; i++) {
        const o = i * 16;
        if (Math.abs(a[o + 12] - f.x) > 0.004 || Math.abs(a[o + 14] - f.z) > 0.004 || !a[o + 15] || !a[o + 5]) continue;
        for (let k = 0; k < 11; k++) a[o + k] = 0;
        f.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
  update(dt: number, floor: (x: number, z: number) => number): number {
    let hit = 0;
    for (const f of this.l) {
      if (f.w || f.a < 1.4) {
        // A pole falls faster and faster: nothing holds it but its foot.
        f.w += ((1.5 * 0.981) / Math.max(0.05, f.tall)) * Math.sin(f.a) * dt;
        f.a += f.w * dt;
        if (f.a >= 1.52) {
          f.a = 1.52;
          if (f.w > 1.2) hit += f.tall;
          f.w = f.w > 1.2 ? -f.w * 0.16 : 0;
        }
      }
      const e = f.foot.elements,
        y = floor(e[12], e[14]);
      this.turn.setFromAxisAngle(f.axis, f.a);
      this.m4.makeTranslation(e[12], Math.max(y, e[13] - 0.02) + 0.008 * Math.sin(f.a), e[14]);
      f.copy.matrix
        .copy(this.m4)
        .multiply(new T.Matrix4().makeRotationFromQuaternion(this.turn))
        .multiply(new T.Matrix4().makeTranslation(-e[12], -e[13], -e[14]))
        .multiply(f.foot);
      f.copy.matrixWorldNeedsUpdate = true;
    }
    return hit;
  }
  dispose() {
    // The models belong to the street; the town puts its lamp posts up again.
    for (const f of this.l) this.scene.remove(f.copy);
    this.l = [];
  }
}
