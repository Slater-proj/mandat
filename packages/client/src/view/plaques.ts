/**
 * The sign in front of a listed building: a red-brown enamel panel with a small temple on it, as on the road to a castle,
 * between two box trees in stone tubs. One mesh for the whole map: there are never many.
 */
import type { BuildingDTO } from '@mandat/shared';
import * as T from 'three/webgpu';
import { S } from '../state.ts';
import { Raw } from './build.ts';

const ENAMEL = '#7d2f28',
  CREAM = '#f4ead2',
  IRON = '#3a3f44';
/** Draws one sign, standing at (x, z) on a plot already chosen with `k.at`. */
export function sign(k: Raw, x: number, z: number) {
  k.box(x, 0, z, 0.034, 0.012, 0.034, '#c9c2b2');
  for (const s of [-0.027, 0.027]) k.box(x + s, 0.01, z, 0.006, 0.15, 0.006, IRON);
  k.box(x, 0.082, z, 0.078, 0.066, 0.008, ENAMEL);
  k.box(x, 0.148, z, 0.084, 0.005, 0.012, IRON);
  // Both faces speak: people come from both ends of the street.
  for (const f of [1, -1]) {
    const Z = z + f * 0.0048;
    k.box(x, 0.0865, Z, 0.05, 0.0035, 0.0016, CREAM);
    for (const c of [-0.018, -0.006, 0.006, 0.018]) k.box(x + c, 0.09, Z, 0.0045, 0.024, 0.0016, CREAM);
    k.box(x, 0.114, Z, 0.05, 0.0035, 0.0016, CREAM);
    k.gable(x, 0.1175, Z, 0.052, 0.015, 0.0016, CREAM, CREAM, true);
  }
}
/** A clipped box tree in its stone tub. */
function tub(k: Raw, x: number, z: number) {
  k.cyl(x, 0, z, 0.021, 0.027, 0.034, '#cfc7b6', 8);
  k.cyl(x, 0.032, z, 0.012, 0.026, 0.018, '#3f6b38', 8);
  k.cyl(x, 0.05, z, 0.026, 0.014, 0.022, '#477740', 8);
}
export class Plaques {
  private mesh: T.Mesh;
  private sig = '';
  private some = false;
  private under = false;
  constructor(scene: T.Scene, m: T.Material) {
    this.mesh = new T.Mesh(new T.BufferGeometry(), m);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  hide(on: boolean) {
    this.under = on;
    this.mesh.visible = this.some && !on;
  }
  /** Draws them again when one was put up or taken down, or when the ground under them moved. */
  update(base: (b: BuildingDTO) => number, facing: (b: BuildingDTO, n: number) => number) {
    const l: BuildingDTO[] = [];
    for (const b of S.buildings.values()) if (b.l) l.push(b);
    const s = l.map((b) => `${b.id},${base(b).toFixed(2)},${facing(b, b.n).toFixed(1)}`).join();
    if (s === this.sig) return;
    this.sig = s;
    this.mesh.geometry.dispose();
    this.some = l.length > 0;
    this.mesh.visible = this.some && !this.under;
    if (!l.length) return;
    const k = new Raw();
    for (const b of l) {
      const e = b.n / 2;
      k.at(b.x + e, base(b) + 0.02, b.y + e, facing(b, b.n), b.g);
      const x = -e + 0.15,
        z = e - 0.045;
      sign(k, x, z);
      tub(k, x - 0.075, z);
      tub(k, x + 0.075, z);
    }
    this.mesh.geometry = k.build();
  }
}
