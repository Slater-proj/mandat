/** A marvel on the move: numbered crates that pile up at the foot of the scaffolding, on lorries, then by the town hall. */
import { cx, cy, type Loot } from '@mandat/shared';
import * as T from 'three';
import { now, S } from '../state.ts';
import { vehicle } from './fleet.ts';

/** Different numbers painted on the crates. */
const LABELS = 8,
  EACH = 24,
  TRUCKS = 5,
  GAP = 0.62,
  LANE = 0.13;
/** Place reached after `d` cells along a road given by its corners. `a`: way it goes. */
export function along(way: number[], d: number): { x: number; z: number; a: number } | null {
  for (let i = 1; i < way.length; i++) {
    const [x0, z0, x1, z1] = [cx(way[i - 1]), cy(way[i - 1]), cx(way[i]), cy(way[i])],
      l = Math.hypot(x1 - x0, z1 - z0);
    if (d <= l || i === way.length - 1) {
      const k = Math.max(0, Math.min(1, d / l)),
        a = Math.atan2(x1 - x0, z1 - z0);
      // On the right-hand side of the road.
      return { x: x0 + (x1 - x0) * k + 0.5 - Math.cos(a) * LANE, z: z0 + (z1 - z0) * k + 0.5 + Math.sin(a) * LANE, a };
    }
    d -= l;
  }
  return null;
}
export const lengthOf = (way: number[]) => {
  let n = 0;
  for (let i = 1; i < way.length; i++) n += Math.hypot(cx(way[i]) - cx(way[i - 1]), cy(way[i]) - cy(way[i - 1]));
  return n;
};
/** A crate of planks with its number stencilled on. */
function label(n: number): T.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b98d56';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? '#ad8049' : '#c2965f';
    g.fillRect(0, i * 26, 128, 24);
  }
  g.fillStyle = '#8a6335';
  for (const [x, y, w, h] of [
    [0, 0, 12, 128],
    [116, 0, 12, 128],
    [0, 0, 128, 10],
    [0, 118, 128, 10],
  ])
    g.fillRect(x, y, w, h);
  g.fillStyle = '#2a1d10';
  g.font = '700 58px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), 64, 68);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export class Convoys {
  private crates: T.InstancedMesh[] = [];
  private trucks: T.InstancedMesh | null = null;
  private n: number[] = [];
  private nt = 0;
  private m = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private p = new T.Vector3();
  private s = new T.Vector3();
  constructor(
    private scene: T.Scene,
    private mat: T.Material,
    private road: (x: number, z: number) => number,
    private ground: (x: number, z: number) => number,
  ) {}
  /** Nothing is made before the first marvel moves. */
  private make() {
    if (this.trucks) return;
    const box = new T.BoxGeometry(1, 1, 1);
    for (let i = 0; i < LABELS; i++) {
      const o = new T.InstancedMesh(box, new T.MeshLambertMaterial({ map: label(i * 17 + 4) }), EACH);
      this.crates.push(o);
    }
    this.trucks = new T.InstancedMesh(vehicle('tipper'), this.mat, 60);
    for (const o of [...this.crates, this.trucks]) {
      o.count = 0;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      this.scene.add(o);
    }
  }
  private set(o: T.InstancedMesh, i: number, x: number, y: number, z: number, a: number, w: number, h = w, d = w) {
    if (i >= o.instanceMatrix.count) return;
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, a, 0)), this.s.set(w, h, d));
    o.setMatrixAt(i, this.m);
  }
  private crate(k: number, x: number, y: number, z: number, a: number, sc = 1) {
    const i = k % LABELS;
    this.set(this.crates[i], this.n[i]++, x, y + 0.05 * sc, z, a, 0.11 * sc, 0.1 * sc, 0.13 * sc);
  }
  update(hidden: boolean) {
    const l = S.plunder.loot;
    if (!l.length && !this.trucks) return;
    this.make();
    this.n = this.crates.map(() => 0);
    this.nt = 0;
    if (!hidden) for (const o of l) this.one(o);
    for (const [i, o] of this.crates.entries()) {
      o.count = Math.min(EACH, this.n[i]);
      o.instanceMatrix.needsUpdate = true;
    }
    this.trucks!.count = Math.min(60, this.nt);
    this.trucks!.instanceMatrix.needsUpdate = true;
  }
  private one(l: Loot) {
    const done = Math.max(0, Math.min(1, (now() - l.since) / Math.max(1, l.until - l.since)));
    if (l.phase === 'taking') {
      const b = S.buildings.get(l.b);
      if (b) this.pile(b.x + 0.2, b.y + b.n - 0.12, Math.ceil(done * 24), l.id);
      return;
    }
    const hall = [...S.buildings.values()].find((b) => b.type === 'hall' && b.city === l.to);
    if (l.phase === 'crates' && hall) return this.pile(hall.x + 0.12, hall.y + hall.n + 0.02, 24, l.id);
    if (l.phase !== 'road' || l.way.length < 2) return;
    const all = lengthOf(l.way) + TRUCKS * GAP;
    for (let i = 0; i < TRUCKS; i++) {
      const d = done * all - i * GAP;
      if (d < 0 || d > all - TRUCKS * GAP) continue;
      const at = along(l.way, d);
      if (!at) continue;
      const y = this.road(at.x, at.z);
      this.set(this.trucks!, this.nt++, at.x, y, at.z, at.a, 1);
      for (const [k, z] of [0.02, -0.14].entries())
        this.crate(i * 2 + k + l.id, at.x + Math.sin(at.a) * z, y + 0.058, at.z + Math.cos(at.a) * z, at.a);
    }
  }
  /** Two rows, two high, along the foot of a wall. */
  private pile(x: number, z: number, n: number, seed: number) {
    for (let i = 0; i < n; i++) {
      const up = i >= n / 2 ? 1 : 0,
        k = up ? i - Math.ceil(n / 2) : i,
        X = x + (k >> 1) * 0.135 + up * 0.03,
        Z = z + (k % 2) * 0.15;
      this.crate(i + seed, X, this.ground(X, Z) + up * 0.1, Z, Math.sin((i + seed) * 7) * 0.12);
    }
  }
}
