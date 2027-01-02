/**
 * What an explosion does to its surroundings besides the crater: a front runs outwards at the speed of sound, lamp posts
 * and trees go down away from it, and the cars it passes are lifted, then rock on their springs.
 */
import * as T from 'three';

/** Gravity and speed of sound, in cells: a cell is 14 metres. */
const G = 9.81 / 14,
  SOUND = 343 / 14,
  /** Seconds a front is remembered, a post lies down before the town puts it up again, and most posts down at once. */
  LAST = 4,
  DOWN = 60,
  MOST = 160;
/** How far beyond the crater the front still moves something, as a multiple of the radius of the explosion. */
export const REACH = 2.6;

/** How strongly a front hits at `d` from an explosion of radius `r`: 1 at its edge or nearer, 0 out of reach. */
export function force(d: number, r: number): number {
  if (d <= r) return 1;
  const k = 1 - (d - r) / (r * (REACH - 1));
  return k <= 0 ? 0 : k * k;
}
/** A car the front went under `t` seconds ago: height above the street, nose and side, in cells and radians. */
export function hop(t: number, k: number): { up: number; pitch: number; roll: number } {
  if (t <= 0 || k <= 0) return { up: 0, pitch: 0, roll: 0 };
  // Thrown up to a metre high for the nearest ones.
  const v = 0.32 * Math.sqrt(k),
    air = (2 * v) / G;
  if (t < air) {
    const s = Math.sin((Math.PI * t) / air);
    return { up: v * t - (G * t * t) / 2, pitch: -0.1 * k * s, roll: 0.24 * k * s };
  }
  const u = t - air,
    fade = Math.exp(-u * 3.2);
  return { up: 0, pitch: 0.05 * k * Math.sin(u * 9) * fade, roll: -0.07 * k * Math.sin(u * 8) * fade };
}
/** One step of a pole that falls around its foot: angle from upright, and its speed. */
export function topple(f: { a: number; w: number }, tall: number, dt: number) {
  if (f.a >= FLAT && !f.w) return;
  f.w += ((1.5 * G) / Math.max(0.05, tall)) * Math.sin(f.a) * dt;
  f.a += f.w * dt;
  if (f.a >= FLAT) {
    f.a = FLAT;
    f.w = f.w > 1 ? -f.w * 0.18 : 0;
  }
}
const FLAT = 1.52;

interface Wave {
  x: number;
  z: number;
  r: number;
  t: number;
  /** Cells whose trees it has blown down. */
  trees: number;
}
interface Post {
  x: number;
  z: number;
  foot: T.Matrix4;
  axis: T.Vector3;
  a: number;
  w: number;
  /** When the front reaches it, and when it is put up again. */
  at: number;
  till: number;
}
export class Shock {
  private waves: Wave[] = [];
  private down: Post[] = [];
  private lying: T.InstancedMesh | null = null;
  private last = 0;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  constructor(
    private scene: T.Scene,
    /** Lamp posts, and the pools of light under them, in the same order. */
    private posts: T.InstancedMesh,
    private pools: T.InstancedMesh,
    /** Cells that lost their trees lately, with the time in seconds. */
    private bare: Map<number, number>,
    private width: number,
    /** A tree goes down, `d`: which way, `late`: in how many seconds. */
    private fell: (x: number, z: number, d: number, late: number) => void,
    /** The town puts its lamp posts up again. */
    private mend: () => void,
  ) {}
  blast(x: number, z: number, r: number, sec: number) {
    this.waves.push({ x, z, r, t: sec, trees: 0 });
    if (this.waves.length > 12) this.waves.shift();
    const e = this.posts.instanceMatrix.array;
    for (let i = 0; i < this.posts.count && this.down.length < MOST; i++) {
      const o = i * 16,
        [u, v] = [e[o + 12] - x, e[o + 14] - z],
        d = Math.hypot(u, v),
        k = force(d, r);
      // The further away, the more of them hold.
      if (k < 0.12 || !e[o + 5] || k < (Math.abs(Math.sin(e[o + 12] * 12.9 + e[o + 14] * 78.2) * 43758.5) % 1) * 0.6)
        continue;
      const foot = new T.Matrix4();
      this.posts.getMatrixAt(i, foot);
      this.down.push({
        ...{ x: e[o + 12], z: e[o + 14], foot, a: 0.03, w: 0.6 + 2.4 * k },
        axis: new T.Vector3(v || 0.01, 0, -u).normalize(),
        at: sec + d / SOUND,
        till: sec + DOWN + (i % 9),
      });
    }
    this.hide();
  }
  /** The streets are drawn again now and then: what lies on the ground must not stand up with them. */
  hide() {
    if (!this.down.length) return;
    const e = this.posts.instanceMatrix.array as Float32Array,
      l = this.pools.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.posts.count; i++) {
      const o = i * 16;
      if (!e[o + 5] || !this.down.some((p) => Math.abs(p.x - e[o + 12]) < 0.004 && Math.abs(p.z - e[o + 14]) < 0.004))
        continue;
      for (let k = 0; k < 11; k++) e[o + k] = l[o + k] = 0;
    }
    this.posts.instanceMatrix.needsUpdate = this.pools.instanceMatrix.needsUpdate = true;
  }
  /** What the fronts do to a vehicle that stands here. Null when nothing does, which is nearly always. */
  lift(x: number, z: number): { up: number; pitch: number; roll: number } | null {
    if (!this.waves.length) return null;
    const out = { up: 0, pitch: 0, roll: 0 };
    for (const w of this.waves) {
      const d = Math.hypot(x - w.x, z - w.z),
        k = force(d, w.r);
      if (!k) continue;
      const h = hop(this.last - w.t - d / SOUND, k);
      out.up = Math.max(out.up, h.up);
      out.pitch += h.pitch;
      out.roll += h.roll;
    }
    return out;
  }
  update(sec: number) {
    const dt = Math.min(0.1, Math.max(0, sec - this.last));
    this.last = sec;
    if (this.waves.length) {
      for (const [i, t] of this.bare) {
        if (sec - t > LAST) {
          this.bare.delete(i);
          continue;
        }
        const [x, z] = [(i % this.width) + 0.5, Math.floor(i / this.width) + 0.5],
          w = this.waves.find((w) => Math.hypot(x - w.x, z - w.z) <= w.r * REACH + 1);
        if (!w) continue;
        this.bare.delete(i);
        // A whole forest blown down at once would hide the rest: the first ones are enough.
        if (w.trees++ > 45) continue;
        this.fell(x, z, Math.atan2(x - w.x, z - w.z), Math.hypot(x - w.x, z - w.z) / SOUND);
      }
      this.waves = this.waves.filter((w) => sec - w.t < LAST);
    } else for (const [i, t] of this.bare) if (sec - t > 1) this.bare.delete(i);
    if (!this.down.length) return;
    const was = this.down.length;
    this.down = this.down.filter((p) => sec < p.till);
    if (!this.lying) {
      this.lying = new T.InstancedMesh(this.posts.geometry, this.posts.material, MOST);
      this.lying.frustumCulled = false;
      this.lying.castShadow = this.lying.receiveShadow = true;
      this.lying.name = 'fallen post';
      this.scene.add(this.lying);
    }
    if (!this.posts.geometry.boundingBox) this.posts.geometry.computeBoundingBox();
    const tall = this.posts.geometry.boundingBox!.max.y;
    this.down.forEach((p, i) => {
      for (let left = sec > p.at ? dt : 0; left > 1e-6; left -= 1 / 60) topple(p, tall, Math.min(1 / 60, left));
      this.q.setFromAxisAngle(p.axis, p.a);
      const [x, y, z] = [p.foot.elements[12], p.foot.elements[13], p.foot.elements[14]];
      this.m4
        .makeRotationFromQuaternion(this.q)
        .multiply(new T.Matrix4().makeTranslation(-x, -y, -z))
        .multiply(p.foot);
      // The arm of the lamp keeps it a little off the ground.
      this.m4.elements[12] += x;
      this.m4.elements[13] += y + 0.014 * Math.sin(p.a);
      this.m4.elements[14] += z;
      this.lying!.setMatrixAt(i, this.m4);
    });
    this.lying.count = this.down.length;
    this.lying.instanceMatrix.needsUpdate = true;
    if (this.down.length < was) this.mend();
  }
}
