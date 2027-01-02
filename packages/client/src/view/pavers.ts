/**
 * Picture of a street being built by hand: the stakes and their string, lime along both edges, white lines on the
 * tarmac, poles and the wires between them. What they mean is in `drive/roadwork.ts`.
 */
import * as T from 'three';
import { LANE, type Marks, type Pole, type Survey, wired } from '../drive/roadwork.ts';
import { METRES } from '../drive/scale.ts';
import { FINE, NODES, SITE, type Soil } from '../drive/soil.ts';
import { mast, WIRES, wireAt } from './poles.ts';
import { Body } from './shop.ts';

/** A stake of pale wood, its head sprayed orange, sixty centimetres out of the ground. */
const stake = () =>
  new Body()
    .box('matte', 0, -0.022, 0, 0.003, 0.059, 0.003, '#c9a56b')
    .box('matte', 0, 0.037, 0, 0.0033, 0.01, 0.0033, '#e8601c')
    .build();
const UP = new T.Vector3(0, 1, 0);
export class Works {
  private group = new T.Group();
  private pegs: T.Group[] = [];
  private string: T.Mesh | null = null;
  private lime: T.Mesh;
  private paint: T.Mesh;
  private poles: T.Group[] = [];
  private wires: T.Mesh | null = null;
  private seen = { survey: null as Survey | null, marks: -1, soil: -1, poles: 0 };
  private wait = 0;
  private cord = new T.MeshLambertMaterial({ color: '#f2e14c' });
  private copper = new T.MeshLambertMaterial({ color: '#23272a' });
  constructor(
    scene: T.Scene,
    private x0: number,
    private z0: number,
  ) {
    const flat = (color: string, opacity: number, at: number) => {
      const m = new T.Mesh(
        new T.BufferGeometry(),
        new T.MeshLambertMaterial({
          color,
          side: T.DoubleSide,
          transparent: true,
          opacity,
          polygonOffset: true,
          polygonOffsetFactor: at,
          polygonOffsetUnits: at * 2,
        }),
      );
      m.material.color.multiplyScalar(2.6);
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.lime = flat('#f1efe8', 0.8, -1);
    this.paint = flat('#eef0ec', 0.94, -2);
    this.group.position.set(x0, 0, z0);
    scene.add(this.group);
  }
  update(dt: number, soil: Soil, v: Survey | null, marks: Marks, poles: readonly Pole[]) {
    const s = this.seen;
    if (v !== s.survey) this.stakes(v, soil);
    if (poles.length !== s.poles) this.line(poles);
    this.wait -= dt;
    // The ground moves all the time under the machines: the lines on it follow a few times a second.
    if (this.wait > 0 || (s.soil === soil.version && s.marks === marks.version && s.survey === v)) return;
    this.wait = 0.25;
    if (s.marks !== marks.version || s.soil !== soil.version) this.strokes(soil, marks);
    if (s.survey !== v || s.soil !== soil.version) this.edges(soil, v);
    Object.assign(s, { survey: v, marks: marks.version, soil: soil.version });
  }
  private stakes(v: Survey | null, soil: Soil) {
    for (const p of this.pegs) {
      p.removeFromParent();
      scrap(p);
    }
    this.pegs = [];
    this.string?.removeFromParent();
    this.string?.geometry.dispose();
    this.string = null;
    if (!v) return;
    for (const p of v.stakes) {
      const g = stake();
      g.position.set(p.x, soil.y(p.x, p.z), p.z);
      g.rotation.set((Math.sin(p.x * 9) * 0.5) / 10, p.x + p.z, Math.cos(p.z * 7) / 20);
      this.group.add(g);
      this.pegs.push(g);
    }
    // The string says how high the finished street will be: a hand above it.
    this.string = new T.Mesh(
      tube(
        v.path.map((p) => [p.x, p.y + 0.032, p.z] as const),
        0.0006,
      ),
      this.cord,
    );
    this.group.add(this.string);
  }
  private edges(soil: Soil, v: Survey | null) {
    const r = new Ribbon(soil);
    if (v)
      for (const o of [-LANE, LANE])
        for (let s = 0; s < v.long; s += 0.05) {
          const [a, b] = [v.along(s), v.along(s + 0.05)];
          if (soil.hard(near(a.x + a.dz * o, a.z - a.dx * o))) continue;
          // Poured by hand: neither quite straight nor quite even.
          r.add(
            a.x + a.dz * o,
            a.z - a.dx * o,
            b.x + b.dz * o,
            b.z - b.dx * o,
            0.0036 * (0.8 + 0.35 * Math.abs(Math.sin(s * 71 + o * 9))),
            0.0015,
          );
        }
    r.into(this.lime);
  }
  private strokes(soil: Soil, marks: Marks) {
    const r = new Ribbon(soil);
    for (const q of marks.strokes) {
      const n = Math.max(1, Math.ceil(Math.hypot(q.x1 - q.x0, q.z1 - q.z0) / 0.06)),
        [dx, dz] = [(q.x1 - q.x0) / n, (q.z1 - q.z0) / n],
        // A wide stroke is made of strips, so that it lies on the camber.
        strips = Math.max(1, Math.round(q.w / 0.06)),
        l = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < n; i++)
        for (let k = 0; k < strips; k++) {
          const o = ((k + 0.5) / strips - 0.5) * q.w,
            [x, z] = [q.x0 + dx * i + (dz / l) * o, q.z0 + dz * i - (dx / l) * o];
          r.add(x, z, x + dx, z + dz, q.w / strips / 2, 0.0012);
        }
    }
    r.into(this.paint);
  }
  private line(l: readonly Pole[]) {
    this.seen.poles = l.length;
    while (this.poles.length > l.length) {
      const p = this.poles.pop()!;
      p.removeFromParent();
      scrap(p);
    }
    for (let i = this.poles.length; i < l.length; i++) {
      const g = mast();
      g.position.set(l[i].x, l[i].y, l[i].z);
      // Nobody ever planted one perfectly upright.
      g.rotation.set(Math.sin(i * 5.1) * 0.012, l[i].a, Math.cos(i * 3.7) * 0.012);
      this.group.add(g);
      this.poles.push(g);
    }
    this.wires?.removeFromParent();
    this.wires?.geometry.dispose();
    this.wires = null;
    const parts: T.BufferGeometry[] = [];
    for (const [a, b] of wired(l)) {
      const [p, q] = [l[a], l[b]],
        far = Math.hypot(q.x - p.x, q.z - p.z),
        side = Math.sign(Math.cos(p.a) * Math.cos(q.a) + Math.sin(p.a) * Math.sin(q.a)) || 1;
      for (const x of WIRES) {
        const end = (o: Pole, k: number) =>
            new T.Vector3((x * k) / METRES, wireAt(x) / METRES, x ? 0.1 / METRES : 0)
              .applyAxisAngle(UP, o.a)
              .add(this.v3.set(o.x, o.y, o.z)),
          [A, B] = [end(p, 1), end(q, side)];
        parts.push(
          tube(
            Array.from({ length: 13 }, (_, i) => {
              const t = i / 12;
              return [
                A.x + (B.x - A.x) * t,
                A.y + (B.y - A.y) * t - 0.012 * far * far * 0.5 * t * (1 - t) * 4 * 0.6,
                A.z + (B.z - A.z) * t,
              ] as const;
            }),
            0.0008,
          ),
        );
      }
    }
    if (!parts.length) return;
    const g = new T.BufferGeometry();
    for (const k of ['position', 'normal'] as const) {
      const all = parts.flatMap((o) => Array.from(o.getAttribute(k).array));
      g.setAttribute(k, new T.Float32BufferAttribute(all, 3));
    }
    for (const o of parts) o.dispose();
    this.wires = new T.Mesh(g, this.copper);
    this.wires.frustumCulled = false;
    this.group.add(this.wires);
  }
  private v3 = new T.Vector3();
  dispose() {
    this.group.removeFromParent();
    scrap(this.group);
    this.cord.dispose();
    this.copper.dispose();
  }
}
const near = (x: number, z: number) =>
  Math.max(0, Math.min(NODES - 1, Math.round(z * FINE))) * NODES +
  Math.max(0, Math.min(NODES - 1, Math.round(x * FINE)));
/** Geometry only: the materials of the workshop are shared. */
const scrap = (g: T.Object3D) =>
  g.traverse((o) => {
    (o as T.Mesh).geometry?.dispose();
  });
/** A thin cord through these points, triangles apart. */
function tube(l: readonly (readonly [number, number, number])[], r: number): T.BufferGeometry {
  const p: number[] = [],
    n: number[] = [],
    ring = (i: number) => {
      const [a, b] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]],
        h = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
        [sx, sz] = [(b[2] - a[2]) / h, -(b[0] - a[0]) / h];
      return [0, 1, 2, 3, 4].map((k) => {
        const q = (k / 5) * Math.PI * 2,
          [c, s] = [Math.cos(q), Math.sin(q)];
        return [sx * c, s, sz * c, l[i][0] + sx * c * r, l[i][1] + s * r, l[i][2] + sz * c * r];
      });
    };
  let was = ring(0);
  for (let i = 1; i < l.length; i++) {
    const now = ring(i);
    for (let k = 0; k < 5; k++) {
      const j = (k + 1) % 5;
      for (const v of [was[k], now[k], was[j], was[j], now[k], now[j]]) {
        n.push(v[0], v[1], v[2]);
        p.push(v[3], v[4], v[5]);
      }
    }
    was = now;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  return g;
}
/** Paint or powder on the ground, piece by piece. */
class Ribbon {
  private p: number[] = [];
  constructor(private soil: Soil) {}
  add(x0: number, z0: number, x1: number, z1: number, half: number, up: number) {
    const l = Math.hypot(x1 - x0, z1 - z0) || 1,
      [a, b] = [((z1 - z0) / l) * half, (-(x1 - x0) / l) * half],
      at = (x: number, z: number) => {
        const [X, Z] = [Math.max(0, Math.min(SITE, x)), Math.max(0, Math.min(SITE, z))];
        return [X, this.soil.y(X, Z) + up, Z];
      },
      [p, q, r, s] = [at(x0 - a, z0 - b), at(x0 + a, z0 + b), at(x1 - a, z1 - b), at(x1 + a, z1 + b)];
    this.p.push(...p, ...q, ...r, ...r, ...q, ...s);
  }
  into(m: T.Mesh) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute(
      'normal',
      new T.Float32BufferAttribute(
        this.p.map((_, i) => +(i % 3 === 1)),
        3,
      ),
    );
    m.geometry.dispose();
    m.geometry = g;
    m.visible = this.p.length > 0;
  }
}
