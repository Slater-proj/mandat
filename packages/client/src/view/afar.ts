/**
 * Vehicles seen by somebody on the ground. A street full of parked cars and bicycles stretches for half a kilometre: only
 * the nearest ones deserve their door handles and their spokes, the next ones a plain body, the last ones a few boxes.
 */
import * as T from 'three';

/** Up to where each drawing is used, in cells, for the view of a bare eye. */
const REACH = { four: [7, 26], two: [4, 13] } as const;
export class Afar {
  /** For each kind of vehicle, the plain ones and then the boxes. Made when somebody first needs them. */
  private far = new Map<number, T.InstancedMesh>();
  private n = new Map<number, number>();
  private eye = { x: 0, z: 0, zoom: 1 };
  private on = false;
  constructor(
    private scene: T.Scene,
    private near: () => readonly T.InstancedMesh[],
    private shape: (kind: number, tier: 1 | 2) => T.BufferGeometry,
  ) {}
  /** Before each picture. `cam`: the eye on the ground, null on the map. */
  begin(cam: T.PerspectiveCamera | null) {
    this.n.clear();
    this.on = !!cam;
    if (!cam) return;
    // Through a scope, what is far is near.
    const zoom = Math.tan((cam.fov * Math.PI) / 360) / Math.tan((58 * Math.PI) / 360);
    this.eye = { x: cam.position.x, z: cam.position.z, zoom };
  }
  /** 0: the detailed drawing, 1: the plain one, 2: the boxes. */
  tier(x: number, z: number, two: boolean): 0 | 1 | 2 {
    if (!this.on) return 0;
    const d = Math.hypot(x - this.eye.x, z - this.eye.z) * this.eye.zoom,
      [a, b] = two ? REACH.two : REACH.four;
    return d < a ? 0 : d < b ? 1 : 2;
  }
  put(kind: number, tier: 1 | 2, m: T.Matrix4, c: T.Color) {
    const key = kind * 2 + tier - 1,
      like = this.near()[kind];
    let o = this.far.get(key);
    if (!o) {
      o = new T.InstancedMesh(this.shape(kind, tier), like.material, like.instanceMatrix.count);
      o.frustumCulled = false;
      o.name = `far:${kind}`;
      o.setColorAt(0, c);
      this.scene.add(o);
      this.far.set(key, o);
    }
    const i = this.n.get(key) ?? 0;
    if (i >= o.instanceMatrix.count) return;
    o.setMatrixAt(i, m);
    o.setColorAt(i, c);
    this.n.set(key, i + 1);
  }
  end() {
    for (const [key, o] of this.far) {
      const like = this.near()[key >> 1],
        n = this.n.get(key) ?? 0;
      o.count = n;
      o.visible = n > 0;
      if (!n) continue;
      // Boxes throw no shadow worth drawing.
      Object.assign(o, { material: like.material, castShadow: like.castShadow && !(key & 1), receiveShadow: true });
      for (const [a, size] of [
        [o.instanceMatrix, 16],
        [o.instanceColor!, 3],
      ] as const) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * size);
        a.needsUpdate = true;
      }
    }
  }
}
