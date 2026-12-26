/** What the drafting table shows on the map before anything is dug: ground as it will be, and points to take hold of. */

import { cx, cy, MAP } from '@mandat/shared';
import * as T from 'three';
import { lift } from './lift.ts';

/** Earth brought, earth taken away. */
const FILL = [0.98, 0.72, 0.24],
  DIG = [0.36, 0.62, 0.95];
export class Plans {
  private readonly earth = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72, side: T.DoubleSide }),
  );
  private readonly rims: T.InstancedMesh;
  private readonly cores: T.InstancedMesh;
  private nodes: readonly number[] = [];
  private readonly m = new T.Matrix4();
  constructor(
    scene: T.Scene,
    max: number,
    private readonly y: (x: number, z: number) => number,
  ) {
    const disc = (r: number, order: number) => {
      const g = new T.CircleGeometry(r, 28);
      g.rotateX(-Math.PI / 2);
      const i = new T.InstancedMesh(
        g,
        new T.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }),
        max,
      );
      i.count = 0;
      i.frustumCulled = false;
      i.renderOrder = order;
      scene.add(i);
      return i;
    };
    this.rims = disc(1, 6);
    this.cores = disc(0.68, 7);
    this.earth.visible = false;
    this.earth.frustumCulled = false;
    this.earth.renderOrder = 4;
    scene.add(this.earth);
  }
  /** The ground once the works are over, over the cells they touch. */
  ground(now: ArrayLike<number>, next: ReadonlyMap<number, number> | null) {
    this.earth.visible = !!next?.size;
    if (!next?.size) return;
    const pos: number[] = [],
      col: number[] = [],
      ix: number[] = [],
      H = (x: number, y: number) => {
        const i = Math.min(MAP - 1, Math.max(0, y)) * MAP + Math.min(MAP - 1, Math.max(0, x));
        return next.get(i) ?? now[i];
      },
      // Each corner lies between four cells, as on the real ground.
      corner = (x: number, y: number) => lift((H(x - 1, y - 1) + H(x, y - 1) + H(x - 1, y) + H(x, y)) / 4);
    for (const [i, h] of next) {
      const [x, z] = [cx(i), cy(i)],
        at = pos.length / 3,
        k = 0.55 + 0.45 * Math.min(1, Math.abs(h - now[i]) / 4),
        hue = h > now[i] ? FILL : DIG;
      for (const [a, b] of [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ]) {
        pos.push(x + a, corner(x + a, z + b) + 0.05, z + b);
        col.push(hue[0] * k, hue[1] * k, hue[2] * k);
      }
      ix.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.earth.geometry.dispose();
    this.earth.geometry = g;
  }
  /** Points of a road on paper. The chosen one is orange. */
  pins(nodes: readonly number[], sel: number) {
    this.nodes = nodes;
    this.rims.count = this.cores.count = nodes.length;
    const c = new T.Color();
    nodes.forEach((_, k) => {
      this.cores.setColorAt(
        k,
        c.set(k === sel ? '#ff7a1a' : k === 0 || k === nodes.length - 1 ? '#1d4fa3' : '#5f8fd6'),
      );
    });
    if (this.cores.instanceColor) this.cores.instanceColor.needsUpdate = true;
  }
  /** Points keep the same size on screen, however far one looks from. */
  update(zoom: number) {
    if (!this.nodes.length) return;
    const s = Math.min(1.5, Math.max(0.12, zoom * 0.0135));
    this.nodes.forEach((i, k) => {
      const [x, z] = [cx(i) + 0.5, cy(i) + 0.5];
      this.m.makeScale(s, 1, s).setPosition(x, this.y(x, z) + 0.06, z);
      this.rims.setMatrixAt(k, this.m);
      this.cores.setMatrixAt(k, this.m);
    });
    this.rims.instanceMatrix.needsUpdate = this.cores.instanceMatrix.needsUpdate = true;
  }
}
