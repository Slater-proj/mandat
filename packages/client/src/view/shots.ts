/** What weapons leave in the air and on things: flashes, tracers, holes, dust, sparks, shells in flight, smoke. */
import * as T from 'three';
import type { Matter, V3 } from '../drive/ballistics.ts';
import { M, MATTER } from '../drive/ballistics.ts';
import type { Dust } from './dust.ts';
import { burst } from './dust.ts';

interface Streak {
  a: V3;
  b: V3;
  t: number;
  long: number;
}
const HOLES = 90,
  SPARKS = 80;
const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;
export class Shots {
  private flash: T.Mesh;
  private bright = new T.PointLight('#ffc873', 0, 2.6, 1.6);
  private lit = 0;
  private trails: T.InstancedMesh;
  private streaks: Streak[] = [];
  private holes: T.InstancedMesh;
  private hole = 0;
  private sparks: T.InstancedMesh;
  private hot: { p: V3; v: V3; t: number }[] = [];
  private shell: T.InstancedMesh;
  private fogs: { x: number; y: number; z: number; t: number }[] = [];
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private s = new T.Vector3();
  private p = new T.Vector3();
  private d = new T.Vector3();
  private z = new T.Vector3(0, 0, 1);
  constructor(
    private scene: T.Scene,
    private dust: Dust,
  ) {
    const glow = (c: string) => new T.MeshBasicMaterial({ color: c, toneMapped: false }),
      many = (g: T.BufferGeometry, m: T.Material, n: number) => {
        const o = new T.InstancedMesh(g, m, n);
        o.count = 0;
        o.frustumCulled = false;
        scene.add(o);
        return o;
      };
    this.flash = new T.Mesh(new T.PlaneGeometry(6, 6), burst());
    this.flash.visible = false;
    scene.add(this.flash, this.bright);
    this.trails = many(new T.CylinderGeometry(1, 0.35, 1, 6).rotateX(Math.PI / 2), glow('#ffd58a'), 48);
    this.sparks = many(new T.BoxGeometry(1, 1, 1), glow('#ffb45a'), SPARKS);
    this.holes = many(
      new T.CircleGeometry(1, 10),
      new T.MeshStandardMaterial({
        color: '#1a1714',
        roughness: 1,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
      HOLES,
    );
    this.shell = many(
      new T.CapsuleGeometry(0.0055, 0.045, 4, 10).rotateX(Math.PI / 2),
      new T.MeshStandardMaterial({ color: '#4a4d45', metalness: 0.5, roughness: 0.5 }),
      8,
    );
  }
  /** Fire at the mouth of a barrel. `size`: 1 for a rifle, 8 for a cannon. */
  muzzle(p: V3, d: V3, size: number) {
    this.lit = 0.045;
    this.flash.position.set(...p);
    this.flash.scale.setScalar(0.0055 * size * (0.8 + Math.random() * 0.5));
    this.flash.rotation.set(rnd(3), rnd(3), rnd(3));
    this.bright.position.set(...p);
    this.bright.intensity = Math.min(6, 1.1 * size);
    // Thin smoke that lingers in front of a hot barrel; a wall of dust for a cannon.
    for (let i = 0; i < (size > 3 ? 16 : 1); i++) {
      const f = size > 3 ? 0.08 * i : 0.35;
      this.dust.puff({
        x: p[0],
        y: p[1],
        z: p[2],
        vx: d[0] * f + rnd(0.03 * size),
        vy: d[1] * f + Math.random() * 0.02 * size,
        vz: d[2] * f + rnd(0.03 * size),
        life: size > 3 ? 1.5 : 0.35,
        from: 0.006 * size,
        to: 0.045 * size,
        alpha: size > 3 ? 0.42 : 0.1,
        c: [0.75, 0.73, 0.7],
      });
    }
  }
  streak(a: V3, b: V3, long = 0.6) {
    if (this.streaks.length < 48) this.streaks.push({ a: [...a], b: [...b], t: 0, long });
  }
  /** What flies off a surface, and the mark that stays. */
  impact(p: V3, n: V3, m: Matter, power = 1) {
    const k = MATTER[m],
      c = k.dust;
    for (let i = 0; i < Math.ceil(3 * power); i++) {
      const f = (0.12 + Math.random() * 0.4) * Math.sqrt(power);
      this.dust.puff({
        x: p[0],
        y: p[1],
        z: p[2],
        vx: n[0] * f + rnd(0.1),
        vy: n[1] * f + 0.08 + rnd(0.1),
        vz: n[2] * f + rnd(0.1),
        life: 0.35 + Math.random() * 0.45,
        from: 0.006 * power,
        to: 0.055 * k.puff * power,
        alpha: 0.5,
        c: [c[0], c[1], c[2]],
      });
    }
    if (k.spark)
      for (let i = 0; i < 5 && this.hot.length < SPARKS; i++)
        this.hot.push({
          p: [...p],
          v: [n[0] * 0.6 + rnd(0.7), n[1] * 0.6 + rnd(0.6) + 0.3, n[2] * 0.6 + rnd(0.7)],
          t: 0,
        });
    if (m === 'flesh' || m === 'water') return;
    this.q.setFromUnitVectors(this.z, this.d.set(...n));
    this.m4.compose(
      this.p.set(...p).addScaledVector(this.d, 0.0006),
      this.q,
      this.s.setScalar(0.0028 * Math.sqrt(power)),
    );
    this.holes.setMatrixAt(this.hole++ % HOLES, this.m4);
    this.holes.count = Math.min(HOLES, this.hole);
    this.holes.instanceMatrix.needsUpdate = true;
  }
  /** Fire, earth thrown up and a column that climbs. */
  boom(p: V3, size: number) {
    this.lit = 0.12;
    this.flash.position.set(p[0], p[1] + 0.03, p[2]);
    this.flash.scale.setScalar(0.05 * size);
    this.bright.position.set(p[0], p[1] + 0.08, p[2]);
    this.bright.intensity = 7 * size;
    for (let i = 0; i < 46 * Math.sqrt(size); i++) {
      const a = Math.random() * 6.28,
        fire = i % 5 === 0,
        up = Math.random(),
        v = (fire ? 0.9 : 1.5) * (0.35 + Math.random()) * Math.sqrt(size);
      this.dust.puff({
        x: p[0],
        y: p[1] + 0.012,
        z: p[2],
        vx: Math.sin(a) * v * (1 - up * 0.8),
        vy: up * v * 1.6,
        vz: Math.cos(a) * v * (1 - up * 0.8),
        life: fire ? 0.35 : 0.9 + Math.random() * 2.4,
        from: 0.035 * size,
        to: (fire ? 0.2 : 0.5) * size,
        alpha: fire ? 0.9 : 0.5,
        c: fire ? [2.2, 1.05, 0.3] : i % 2 ? [0.3, 0.27, 0.23] : [0.42, 0.34, 0.25],
      });
    }
    for (let i = 0; i < 16 && this.hot.length < SPARKS; i++)
      this.hot.push({ p: [...p], v: [rnd(2.2), Math.random() * 2.4, rnd(2.2)], t: 0 });
  }
  smoke(x: number, y: number, z: number) {
    this.fogs.push({ x, y, z, t: 0 });
  }
  /** True where smoke hides somebody. */
  foggy(x: number, z: number) {
    return this.fogs.some((f) => f.t > 1.5 && Math.hypot(f.x - x, f.z - z) < 0.6);
  }
  draw(dt: number, eye: T.Vector3, shells: { p: V3; d: V3; light: boolean }[]) {
    this.lit -= dt;
    this.flash.visible = this.lit > 0;
    this.bright.intensity *= Math.exp(-dt * 24);
    let n = 0;
    this.streaks = this.streaks.filter((s) => {
      const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]),
        // As it flies: eight hundred metres a second.
        at = s.t * 80;
      s.t += dt;
      if (at > l + s.long || l < 1e-4) return false;
      const f = Math.max(0, at - s.long * 0.5),
        e = Math.min(l, Math.max(at + s.long * 0.5, 0.05)),
        m = Math.min(l, (f + e) / 2);
      this.d.set((s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l, (s.b[2] - s.a[2]) / l);
      this.p.set(...s.a).addScaledVector(this.d, m);
      const far = this.p.distanceTo(eye);
      if (far < 0.06) return true;
      const r = Math.max(0.0005, far * 0.0007);
      this.q.setFromUnitVectors(this.z, this.d);
      this.trails.setMatrixAt(n++, this.m4.compose(this.p, this.q, this.s.set(r, r, Math.max(0.01, e - f))));
      return true;
    });
    this.trails.count = n;
    this.trails.instanceMatrix.needsUpdate = true;
    n = 0;
    this.hot = this.hot.filter((h) => {
      h.t += dt;
      h.v[1] -= 9.81 * M * dt;
      for (let k = 0; k < 3; k++) h.p[k] += h.v[k] * dt;
      if (h.t > 0.55) return false;
      this.q.setFromUnitVectors(this.z, this.d.set(...h.v).normalize());
      const r = 0.0009 * (1 - h.t / 0.55);
      this.sparks.setMatrixAt(n++, this.m4.compose(this.p.set(...h.p), this.q, this.s.set(r, r, r * 9)));
      return true;
    });
    this.sparks.count = n;
    this.sparks.instanceMatrix.needsUpdate = true;
    this.shell.count = Math.min(8, shells.length);
    shells.slice(0, 8).forEach((s, i) => {
      this.q.setFromUnitVectors(this.z, this.d.set(...s.d));
      this.shell.setMatrixAt(i, this.m4.compose(this.p.set(...s.p), this.q, this.s.setScalar(1)));
      if (!s.light) return;
      for (const [c, to, life] of [
        [[2, 1.3, 0.5], 0.03, 0.09],
        [[0.8, 0.8, 0.8], 0.13, 1.5],
      ] as const)
        this.dust.puff({
          x: s.p[0] - s.d[0] * 0.03,
          y: s.p[1] - s.d[1] * 0.03,
          z: s.p[2] - s.d[2] * 0.03,
          vx: -s.d[0] * 0.2,
          vy: 0,
          vz: -s.d[2] * 0.2,
          life,
          from: 0.012,
          to,
          alpha: 0.5,
          c: [c[0], c[1], c[2]],
        });
    });
    this.shell.instanceMatrix.needsUpdate = true;
    this.fogs = this.fogs.filter((f) => {
      f.t += dt;
      const go = f.t < 18;
      // It pours for a while, then thins out.
      if (go && Math.random() < dt * (f.t < 3 ? 34 : 13)) {
        const a = Math.random() * 6.28,
          v = 0.12 + Math.random() * 0.25;
        this.dust.puff({
          x: f.x,
          y: f.y + 0.01,
          z: f.z,
          vx: Math.sin(a) * v,
          vy: 0.06 + Math.random() * 0.08,
          vz: Math.cos(a) * v,
          life: 6 + Math.random() * 4,
          from: 0.05,
          to: 0.85,
          alpha: 0.62,
          c: [0.86, 0.87, 0.88],
        });
      }
      return f.t < 25;
    });
  }
  dispose() {
    for (const o of [this.flash, this.bright, this.trails, this.sparks, this.holes, this.shell]) {
      this.scene.remove(o);
      if (o instanceof T.Mesh) o.geometry.dispose();
    }
  }
}
