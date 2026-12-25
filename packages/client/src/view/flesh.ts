/**
 * Living bodies made of one closed skin. A creature is described in metres by its joints and by rounded volumes hung on
 * them; the volumes melt into each other like clay, and a mesh is wrapped around the whole. The skin then follows the
 * joints, and the feet are set down where they land: a planted foot does not move until it is lifted again.
 *
 * Forward is +z, left is +x, up is +y.
 */
import * as T from 'three';

export type V3 = readonly [number, number, number];
/** A volume between two points, thicker or thinner at each end. `flat`: width against height, 1 being round. */
export interface Lump {
  bone: string;
  a: V3;
  b: V3;
  ra: number;
  rb: number;
  flat?: number;
}
export interface Joint {
  name: string;
  at: V3;
  up?: string;
}
/** Length of the hair there, 0 to 1. Kept in `glow`, below zero. */
export type Fur = (x: number, y: number, z: number, nx: number, ny: number, nz: number, bone: string) => number;
/** Colour of a point of the skin, from its place, its normal and the joint it follows most. */
export type Hide = (x: number, y: number, z: number, nx: number, ny: number, nz: number, bone: string) => T.Color;

const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b));
/** Distance to a volume, negative inside. */
export function toLump(q: Lump, x: number, y: number, z: number) {
  const ax = q.b[0] - q.a[0],
    ay = q.b[1] - q.a[1],
    az = q.b[2] - q.a[2],
    l = ax * ax + ay * ay + az * az,
    t = l ? clamp(((x - q.a[0]) * ax + (y - q.a[1]) * ay + (z - q.a[2]) * az) / l, 0, 1) : 0,
    f = q.flat ?? 1,
    dx = (x - q.a[0] - ax * t) / f,
    dy = y - q.a[1] - ay * t,
    dz = z - q.a[2] - az * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (q.ra + (q.rb - q.ra) * t);
}
/** Triangles being gathered, with the joints each point follows. */
export class Skin {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  g: number[] = [];
  si: number[] = [];
  sw: number[] = [];
  ix: number[] = [];
  private names: Map<string, number>;
  constructor(readonly joints: Joint[]) {
    this.names = new Map(joints.map((j, i) => [j.name, i]));
  }
  index(name: string) {
    const i = this.names.get(name);
    if (i === undefined) throw new Error(`No joint ${name}`);
    return i;
  }
  private point(p: V3, n: V3, c: T.Color, glow: number, on: [number, number][]) {
    this.p.push(...p);
    this.n.push(...n);
    this.c.push(c.r, c.g, c.b);
    this.g.push(glow);
    for (let k = 0; k < 4; k++) {
      this.si.push(on[k]?.[0] ?? 0);
      this.sw.push(on[k]?.[1] ?? 0);
    }
    return this.p.length / 3 - 1;
  }
  /**
   * Wraps the volumes in one closed mesh (surface nets). `cell`: size of a facet, in metres. `melt`: how far two volumes
   * flow into each other. `grip`: how far around a joint the skin stretches.
   */
  wrap(lumps: Lump[], cell: number, melt: number, hide: Hide, grip = melt, fur?: Fur) {
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const q of lumps)
      for (const [e, r] of [
        [q.a, q.ra],
        [q.b, q.rb],
      ] as const)
        for (let k = 0; k < 3; k++) {
          const w = r * (k === 0 ? Math.max(1, q.flat ?? 1) : 1) + melt + cell * 2;
          lo[k] = Math.min(lo[k], e[k] - w);
          hi[k] = Math.max(hi[k], e[k] + w);
        }
    const [X, Y, Z] = lo.map((v, k) => Math.ceil((hi[k] - v) / cell) + 1),
      f = new Float32Array(X * Y * Z).fill(9),
      at = (x: number, y: number, z: number) => (z * Y + y) * X + x;
    for (const q of lumps) {
      const from = [0, 0, 0],
        to = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const r = Math.max(q.ra, q.rb) * (k === 0 ? Math.max(1, q.flat ?? 1) : 1) + melt * 1.5 + cell;
        from[k] = Math.max(0, Math.floor((Math.min(q.a[k], q.b[k]) - r - lo[k]) / cell));
        to[k] = Math.min([X, Y, Z][k] - 1, Math.ceil((Math.max(q.a[k], q.b[k]) + r - lo[k]) / cell));
      }
      for (let z = from[2]; z <= to[2]; z++)
        for (let y = from[1]; y <= to[1]; y++)
          for (let x = from[0]; x <= to[0]; x++) {
            const i = at(x, y, z),
              d = toLump(q, lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell),
              o = f[i],
              h = Math.max(melt - Math.abs(d - o), 0) / melt;
            f[i] = Math.min(d, o) - h * h * melt * 0.25;
          }
    }
    // One point in each cube the skin goes through, at the middle of the crossings of its edges.
    const ids = new Int32Array(f.length).fill(-1),
      EDGES = [
        [0, 1],
        [0, 2],
        [0, 4],
        [1, 3],
        [1, 5],
        [2, 3],
        [2, 6],
        [3, 7],
        [4, 5],
        [4, 6],
        [5, 7],
        [6, 7],
      ],
      v = new Float32Array(8);
    for (let z = 0; z < Z - 1; z++)
      for (let y = 0; y < Y - 1; y++)
        for (let x = 0; x < X - 1; x++) {
          let inn = 0;
          for (let k = 0; k < 8; k++) {
            v[k] = f[at(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2))];
            if (v[k] < 0) inn++;
          }
          if (!inn || inn === 8) continue;
          let px = 0,
            py = 0,
            pz = 0,
            n = 0;
          for (const [a, b] of EDGES) {
            if (v[a] < 0 === v[b] < 0) continue;
            const t = v[a] / (v[a] - v[b]);
            px += (a & 1) + ((b & 1) - (a & 1)) * t;
            py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            n++;
          }
          px /= n;
          py /= n;
          pz /= n;
          // Slope of the clay: the normal.
          const mix = (a: number, b: number, t: number) => a + (b - a) * t,
            nx = mix(mix(v[1] - v[0], v[3] - v[2], py), mix(v[5] - v[4], v[7] - v[6], py), pz),
            ny = mix(mix(v[2] - v[0], v[3] - v[1], px), mix(v[6] - v[4], v[7] - v[5], px), pz),
            nz = mix(mix(v[4] - v[0], v[5] - v[1], px), mix(v[6] - v[2], v[7] - v[3], px), py),
            l = Math.hypot(nx, ny, nz) || 1,
            w: V3 = [lo[0] + (x + px) * cell, lo[1] + (y + py) * cell, lo[2] + (z + pz) * cell],
            on = this.follow(lumps, w, grip);
          ids[at(x, y, z)] = this.point(
            w,
            [nx / l, ny / l, nz / l],
            hide(w[0], w[1], w[2], nx / l, ny / l, nz / l, this.joints[on[0][0]].name),
            fur ? -fur(w[0], w[1], w[2], nx / l, ny / l, nz / l, this.joints[on[0][0]].name) : 0,
            on,
          );
        }
    const quad = (a: number, b: number, c: number, d: number, turn: boolean) =>
      turn ? this.ix.push(a, b, c, a, c, d) : this.ix.push(a, c, b, a, d, c);
    for (let z = 1; z < Z - 1; z++)
      for (let y = 1; y < Y - 1; y++)
        for (let x = 1; x < X - 1; x++) {
          const s = f[at(x, y, z)] < 0;
          if (s !== f[at(x + 1, y, z)] < 0)
            quad(ids[at(x, y - 1, z - 1)], ids[at(x, y, z - 1)], ids[at(x, y, z)], ids[at(x, y - 1, z)], s);
          if (s !== f[at(x, y + 1, z)] < 0)
            quad(ids[at(x - 1, y, z - 1)], ids[at(x - 1, y, z)], ids[at(x, y, z)], ids[at(x, y, z - 1)], s);
          if (s !== f[at(x, y, z + 1)] < 0)
            quad(ids[at(x - 1, y - 1, z)], ids[at(x, y - 1, z)], ids[at(x, y, z)], ids[at(x - 1, y, z)], s);
        }
    return this;
  }
  /** The joints a point of the skin follows, the nearest first. */
  private follow(lumps: Lump[], w: V3, grip: number): [number, number][] {
    const best = new Map<number, number>();
    for (const q of lumps) {
      const d = toLump(q, ...w),
        i = this.index(q.bone);
      if (d < (best.get(i) ?? 1e9)) best.set(i, d);
    }
    const l = [...best].sort((a, b) => a[1] - b[1]).slice(0, 4),
      near = l[0][1],
      m = l.map(([i, d]) => [i, Math.exp((-(d - near) / grip) * 3)] as [number, number]),
      sum = m.reduce((s, q) => s + q[1], 0);
    return m.map(([i, k]) => [i, k / sum]);
  }
  /** A round horn, claw, antler or rope along points: x, y, z, radius. Closed at both ends. */
  horn(bone: string, l: [number, number, number, number][], c: T.ColorRepresentation, seg = 6, glow = 0) {
    const i = this.index(bone),
      col = new T.Color(c),
      base: number[] = [],
      d = new T.Vector3(),
      u = new T.Vector3(),
      s = new T.Vector3();
    for (let k = 0; k < l.length; k++) {
      const a = l[Math.max(0, k - 1)],
        b = l[Math.min(l.length - 1, k + 1)];
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      // The frame turns with the way, never around it.
      if (!k) u.set(Math.abs(d.x) > 0.8 ? 0 : 1, 0, Math.abs(d.x) > 0.8 ? 1 : 0);
      u.addScaledVector(d, -u.dot(d)).normalize();
      s.crossVectors(d, u);
      base.push(this.p.length / 3);
      for (let j = 0; j < seg; j++) {
        const t = (j / seg) * Math.PI * 2,
          x = u.x * Math.cos(t) + s.x * Math.sin(t),
          y = u.y * Math.cos(t) + s.y * Math.sin(t),
          z = u.z * Math.cos(t) + s.z * Math.sin(t),
          r = Math.max(l[k][3], 1e-4);
        this.point([l[k][0] + x * r, l[k][1] + y * r, l[k][2] + z * r], [x, y, z], col, glow, [[i, 1]]);
      }
      if (k)
        for (let j = 0; j < seg; j++) {
          const p = base[k - 1] + j,
            q = base[k - 1] + ((j + 1) % seg),
            r = base[k] + j,
            t = base[k] + ((j + 1) % seg);
          this.ix.push(p, q, r, q, t, r);
        }
    }
    for (const [k, side] of [
      [0, -1],
      [l.length - 1, 1],
    ]) {
      const a = l[k ? k - 1 : 1];
      d.set(l[k][0] - a[0], l[k][1] - a[1], l[k][2] - a[2]).normalize();
      const m = this.point([l[k][0], l[k][1], l[k][2]], [d.x, d.y, d.z], col, glow, [[i, 1]]);
      for (let j = 0; j < seg; j++) {
        const p = base[k] + j,
          q = base[k] + ((j + 1) % seg);
        if (side > 0) this.ix.push(m, p, q);
        else this.ix.push(m, q, p);
      }
    }
    return this;
  }
  /** An eye, a nose, a lantern. */
  ball(bone: string, at: V3, r: number, c: T.ColorRepresentation, glow = 0, s: V3 = [1, 1, 1]) {
    return this.solid(bone, new T.SphereGeometry(r, 10, 8).scale(...s).translate(...at), c, glow);
  }
  /** Any closed geometry, held by one joint. */
  solid(bone: string, g: T.BufferGeometry, c: T.ColorRepresentation | ((p: V3) => T.Color), glow = 0) {
    const i = this.index(bone),
      col = typeof c === 'function' ? null : new T.Color(c),
      P = g.attributes.position,
      N = g.attributes.normal,
      from = this.p.length / 3;
    for (let k = 0; k < P.count; k++) {
      const p: V3 = [P.getX(k), P.getY(k), P.getZ(k)];
      this.point(p, [N.getX(k), N.getY(k), N.getZ(k)], col ?? (c as (p: V3) => T.Color)(p), glow, [[i, 1]]);
    }
    for (let k = 0; k < (g.index?.count ?? P.count); k++) this.ix.push(from + (g.index ? g.index.getX(k) : k));
    return this;
  }
  /**
   * A sheet of skin or cloth between rows of points, each point held by one or two joints. Two faces, joined at the rim.
   * `rows`: [x, y, z, joint, joint, share of the second][] of equal lengths.
   */
  sheet(
    rows: [number, number, number, string, string?, number?][][],
    c: (u: number, v: number) => T.Color,
    thick = 0.012,
  ) {
    const n = rows.length,
      m = rows[0].length,
      V = (r: number, k: number) => new T.Vector3(rows[r][k][0], rows[r][k][1], rows[r][k][2]),
      base = [0, 0];
    for (const side of [0, 1]) {
      base[side] = this.p.length / 3;
      for (let r = 0; r < n; r++)
        for (let k = 0; k < m; k++) {
          const face = (q: number) =>
              V(Math.min(n - 1, r + 1), q)
                .sub(V(Math.max(0, r - 1), q))
                .cross(V(r, Math.min(m - 1, q + 1)).sub(V(r, Math.max(0, q - 1)))),
            a = face(k),
            // Where the whole sheet gathers in one point, its neighbour says which way it faces.
            w = (a.lengthSq() > 1e-12 ? a : face(k ? k - 1 : 1)).normalize().multiplyScalar(side ? -1 : 1),
            [x, y, z, j, o, t = 0] = rows[r][k],
            on: [number, number][] =
              o && t
                ? [
                    [this.index(j), 1 - t],
                    [this.index(o), t],
                  ]
                : [[this.index(j), 1]];
          this.point(
            [x + (w.x * thick) / 2, y + (w.y * thick) / 2, z + (w.z * thick) / 2],
            [w.x, w.y, w.z],
            c(k / (m - 1), r / (n - 1)),
            0,
            on,
          );
        }
      for (let r = 0; r < n - 1; r++)
        for (let k = 0; k < m - 1; k++) {
          const p = base[side] + r * m + k;
          if (side) this.ix.push(p, p + 1, p + m, p + 1, p + m + 1, p + m);
          else this.ix.push(p, p + m, p + 1, p + 1, p + m, p + m + 1);
        }
    }
    const rim: number[] = [];
    for (let k = 0; k < m; k++) rim.push(k);
    for (let r = 1; r < n; r++) rim.push(r * m + m - 1);
    for (let k = m - 2; k >= 0; k--) rim.push((n - 1) * m + k);
    for (let r = n - 2; r > 0; r--) rim.push(r * m);
    for (let k = 0; k < rim.length; k++) {
      const a = rim[k],
        b = rim[(k + 1) % rim.length];
      this.ix.push(base[0] + a, base[0] + b, base[1] + a, base[0] + b, base[1] + b, base[1] + a);
    }
    return this;
  }
  done() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new T.Float32BufferAttribute(this.g, 1));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.ix);
    return g;
  }
}

const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  D = new T.Vector3(),
  M = new T.Matrix4(),
  Q = new T.Quaternion(),
  R = new T.Quaternion(),
  E = new T.Euler();
/** Turns the axis `dir` with the side `pole` into a rotation. */
function frame(dir: T.Vector3, pole: T.Vector3, out: T.Quaternion) {
  A.copy(dir).normalize();
  B.copy(pole).addScaledVector(A, -pole.dot(A));
  if (B.lengthSq() < 1e-9) B.set(A.y, A.z, A.x).addScaledVector(A, -(A.y * A.x + A.z * A.y + A.x * A.z));
  B.normalize();
  C.crossVectors(A, B);
  return out.setFromRotationMatrix(M.makeBasis(A, B, C));
}
/** Joints that move: turned one by one, aimed at a point, or bent so that a hand or a foot reaches its target. */
export class Puppet {
  readonly bones: T.Bone[];
  readonly skeleton: T.Skeleton;
  readonly root = new T.Group();
  private up: number[];
  private rest: T.Vector3[];
  private ids: Map<string, number>;
  /** Place and rotation of each joint in the space of the body. */
  readonly pos: T.Vector3[];
  readonly rot: T.Quaternion[];
  constructor(joints: Joint[]) {
    this.ids = new Map(joints.map((j, i) => [j.name, i]));
    this.up = joints.map((j) => (j.up ? this.ids.get(j.up)! : -1));
    this.rest = joints.map((j) => new T.Vector3(...j.at));
    this.pos = this.rest.map((v) => v.clone());
    this.rot = joints.map(() => new T.Quaternion());
    this.bones = joints.map((j, i) => {
      const b = new T.Bone(),
        u = this.up[i];
      b.name = j.name;
      b.position.copy(this.rest[i]);
      if (u >= 0) b.position.sub(this.rest[u]);
      return b;
    });
    this.bones.forEach((b, i) => {
      (this.up[i] < 0 ? this.root : this.bones[this.up[i]]).add(b);
    });
    this.root.updateMatrixWorld(true);
    this.skeleton = new T.Skeleton(this.bones);
  }
  id(name: string) {
    const i = this.ids.get(name);
    if (i === undefined) throw new Error(`No joint ${name}`);
    return i;
  }
  at(name: string) {
    return this.pos[this.id(name)];
  }
  /** Back to the pose it was modelled in. */
  reset() {
    for (let i = 0; i < this.bones.length; i++) {
      this.bones[i].quaternion.identity();
      this.bones[i].position.copy(this.rest[i]);
      if (this.up[i] >= 0) this.bones[i].position.sub(this.rest[this.up[i]]);
    }
    return this;
  }
  turn(name: string, x: number, y = 0, z = 0) {
    this.bones[this.id(name)].quaternion.setFromEuler(E.set(x, y, z, 'YXZ'));
    return this;
  }
  shift(name: string, x: number, y: number, z: number) {
    const i = this.id(name);
    this.bones[i].position.copy(this.rest[i]).add(A.set(x, y, z));
    if (this.up[i] >= 0) this.bones[i].position.sub(this.rest[this.up[i]]);
    return this;
  }
  /** Where every joint is now. Parents always come before their children. */
  solve(from = 0) {
    for (let i = from; i < this.bones.length; i++) {
      const u = this.up[i],
        b = this.bones[i];
      if (u < 0) {
        this.pos[i].copy(b.position);
        this.rot[i].copy(b.quaternion);
      } else {
        this.pos[i].copy(b.position).applyQuaternion(this.rot[u]).add(this.pos[u]);
        this.rot[i].copy(this.rot[u]).multiply(b.quaternion);
      }
    }
    return this;
  }
  /** Turns joint `name` so that the way to `next` points along `dir`; `pole` says which side its front faces. */
  aim(name: string, next: string, dir: T.Vector3, pole: T.Vector3, front: V3 = [0, 0, 1]) {
    const i = this.id(name),
      j = this.id(next);
    frame(D.copy(this.rest[j]).sub(this.rest[i]), new T.Vector3(...front), Q);
    frame(D.copy(dir), pole, R);
    this.rot[i].copy(R).multiply(Q.invert());
    const u = this.up[i];
    this.bones[i].quaternion.copy(this.rot[i]);
    if (u >= 0) this.bones[i].quaternion.premultiply(Q.copy(this.rot[u]).invert());
    this.solve(i + 1);
    return this;
  }
  /** Bends the two joints `a` and `b` so that `c` comes to `goal`. The middle one points towards `pole`; `face`: front of both. */
  reach(a: string, b: string, c: string, goal: T.Vector3, pole: T.Vector3, face = pole) {
    const [i, j, k] = [this.id(a), this.id(b), this.id(c)],
      p = this.pos[i],
      l1 = this.rest[i].distanceTo(this.rest[j]),
      l2 = this.rest[j].distanceTo(this.rest[k]),
      way = goal.clone().sub(p),
      d = clamp(way.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9995);
    way.normalize();
    const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(),
      x = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
      h = Math.sqrt(Math.max(0, l1 * l1 - x * x)),
      knee = p.clone().addScaledVector(way, x).addScaledVector(side, h),
      end = p.clone().addScaledVector(way, d);
    this.aim(a, b, knee.clone().sub(p), face);
    this.aim(b, c, end.sub(knee), face);
    return this;
  }
  /** Sets a joint free of its parent, at a place and along a direction of the body space. For snakes and arms of squid. */
  place(name: string, at: T.Vector3, q: T.Quaternion) {
    const i = this.id(name),
      u = this.up[i],
      b = this.bones[i];
    this.pos[i].copy(at);
    this.rot[i].copy(q);
    if (u < 0) {
      b.position.copy(at);
      b.quaternion.copy(q);
    } else {
      Q.copy(this.rot[u]).invert();
      b.position.copy(at).sub(this.pos[u]).applyQuaternion(Q);
      b.quaternion.copy(Q).multiply(q);
    }
    return this;
  }
}

// --- Steps ------------------------------------------------------------------------------------------------------------
/** One foot: share of the cycle it is behind the first one, and where it stands along the way. */
interface Foot {
  off: number;
  /** Distance along the way where it stands, and where it will land. */
  from: number;
  to: number;
  /** 0 on the ground, up to 1 at the top of its swing. */
  lift: number;
  /** Through its swing, 0 to 1; 0 while it stands. */
  swing: number;
  down: boolean;
  /** Set down before its time, because the body stopped: the rest of its swing is skipped. */
  early: boolean;
}
/** Sets feet down along a way, whatever the pace, the size or the stops. */
export class Gait {
  phase = 0;
  s = 0;
  readonly feet: Foot[];
  /** `duty`: share of the cycle each foot spends on the ground. */
  constructor(
    offs: number[],
    readonly duty: number,
  ) {
    this.feet = offs.map((off) => ({ off, from: 0, to: 0, lift: 0, swing: 0, down: true, early: false }));
  }
  private cycle = (off: number) => (((this.phase - off) % 1) + 1) % 1;
  /** Everybody's feet under the body, ready to go. */
  start(s: number, stride: number) {
    this.s = s;
    for (const f of this.feet) {
      const u = this.cycle(f.off);
      // A foot in the air counts as landed: the first step takes it from there.
      f.from = f.to = s + (u < this.duty ? this.duty / 2 - u : 0) * stride;
      f.lift = f.swing = 0;
      f.down = true;
      f.early = false;
    }
  }
  /** The body is now at distance `s`. `stride`: distance covered in a whole cycle. */
  go(s: number, stride: number) {
    const d = s - this.s;
    if (Math.abs(d) > stride * 1.5 || d < 0) return this.start(s, stride);
    this.s = s;
    this.phase += d / stride;
    for (const f of this.feet) {
      const u = this.cycle(f.off);
      if (u < this.duty) f.early = false;
      else if (f.early) continue;
      if (u < this.duty) {
        if (!f.down) {
          f.from = f.to;
          f.down = true;
        }
        f.lift = f.swing = 0;
        continue;
      }
      f.down = false;
      const g = (u - this.duty) / (1 - this.duty);
      f.to = s + (1 - u + this.duty / 2) * stride;
      f.swing = g;
      f.lift = Math.sin(Math.PI * g);
    }
  }
  /** The body stands still: whatever is in the air comes down. */
  settle(dt: number) {
    for (const f of this.feet) {
      if (f.down) continue;
      f.swing = Math.min(1, f.swing + dt * 1.8);
      f.lift = Math.sin(Math.PI * f.swing);
      if (f.swing < 1) continue;
      f.from = f.to;
      f.swing = f.lift = 0;
      f.down = f.early = true;
    }
  }
  /** Where foot `k` is along the way. */
  where(k: number) {
    const f = this.feet[k],
      g = f.swing;
    return f.from + (f.to - f.from) * g * g * (3 - 2 * g);
  }
}
/** A way through the map, smooth from one point to the next. */
export class Way {
  readonly length: number;
  private curve: T.CatmullRomCurve3;
  constructor(l: number[]) {
    const p: T.Vector3[] = [];
    for (let i = 0; i < l.length; i += 2) p.push(new T.Vector3(l[i], 0, l[i + 1]));
    if (p.length < 2) p.push(p[0].clone().add(new T.Vector3(0, 0, 0.01)));
    this.curve = new T.CatmullRomCurve3(p, false, 'centripetal');
    this.curve.arcLengthDivisions = p.length * 12;
    this.length = this.curve.getLength();
  }
  /** Point at a distance from the start, carried on straight beyond both ends. */
  at(s: number, out: T.Vector3) {
    const u = clamp(s / this.length, 0, 1);
    this.curve.getPointAt(u, out);
    if (s < 0 || s > this.length) {
      const t = this.curve.getTangentAt(u);
      out.addScaledVector(t, s < 0 ? s : s - this.length);
    }
    return out;
  }
  /** Heading there, looking a little ahead and behind so that bodies turn gently. */
  heading(s: number, over = 0.12) {
    const a = this.at(s - over, new T.Vector3()),
      b = this.at(s + over, new T.Vector3());
    return Math.atan2(b.x - a.x, b.z - a.z);
  }
}
/**
 * Distance covered at each moment, with stops: `stops` are [distance, seconds] in order. It slows down before a stop
 * and starts again gently. Read with `at(seconds)`.
 */
export class Pace {
  private l: number[] = [0];
  private static readonly DT = 0.1;
  /** Moments of the stops: from, to. */
  readonly halts: [number, number][] = [];
  constructor(speed: number, seconds: number, stops: [number, number][], soft: number) {
    let s = 0,
      v = speed,
      k = 0,
      rest = 0;
    for (let t = 0; t < seconds; t += Pace.DT) {
      const left = k < stops.length ? stops[k][0] - s : 1e9;
      if (rest > 0) {
        rest -= Pace.DT;
        v = 0;
        if (rest <= 0) k++;
      } else if (left <= speed * 0.02) {
        rest = stops[k][1];
        this.halts.push([t, t + rest]);
      } else {
        const want = speed * clamp(left / soft, 0.12, 1);
        v += clamp(want - v, -speed * Pace.DT * 1.5, speed * Pace.DT * 0.9);
        s += Math.min(left, v * Pace.DT);
      }
      this.l.push(s);
    }
  }
  at(t: number) {
    const u = clamp(t / Pace.DT, 0, this.l.length - 1),
      i = Math.floor(u);
    return this.l[i] + ((this.l[i + 1] ?? this.l[i]) - this.l[i]) * (u - i);
  }
  /** How far into a stop, 0 to 1 and back: heads turn meanwhile. -1 on the move. */
  halt(t: number): [number, number] {
    for (const [i, [a, b]] of this.halts.entries()) if (t >= a && t < b) return [i, (t - a) / (b - a)];
    return [-1, 0];
  }
}
