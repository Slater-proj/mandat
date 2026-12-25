/**
 * People who work with living things, seen at it: lumberjacks who saw, fell, limb and load; gardeners who mow, trim,
 * prune, rake and plant; anglers, watchers, shepherds and wardens. The server says what happens where (`toil`), this
 * file gives it hands and machines.
 */
import { cx, cy, idx, inMap, KEPT, MAP, planOf, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { FOLK, furrow, stroll } from './gaits.ts';
import { SEA } from './life.ts';
import { uni } from './look.ts';
import { TOOLS, type Tool, tool } from './tools.ts';
import type { View } from './view.ts';

/** Ranks of fishing and of watching animals among the activities sent with the crowd (see sendCrowd in game.ts). */
export const FISHING = 17,
  WATCHING = 18;
/** Seconds: one trunk from the first cut to the ground, its branches, then the machine that takes it away. */
const SAW = 5,
  FALL = 1.9,
  LIMB = 5,
  NEXT = SAW + FALL + 1.6,
  LOAD = 24,
  FELLED = 44,
  /** One cell of lawn, and any other job. */
  MOWN = 7,
  JOB = 40;
const CAPS: Partial<Record<Tool, number>> = { ring: 240, boulder: 220, bole: 90, tackle: 60, hide: 60, sapling: 60 };
const h1 = (n: number) => {
  const x = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return x - Math.floor(x);
};
const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export interface Toiling {
  t: string;
  x: number;
  z: number;
  d: number;
  at: number;
}

export class Outdoors {
  private m = {} as Record<Tool, T.InstancedMesh>;
  private n = {} as Record<Tool, number>;
  /** Trees on their way down, by shape of crown. */
  private falling = new Map<number, T.InstancedMesh>();
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private r = new T.Quaternion();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private e = new T.Euler();
  private c = new T.Color();
  private toils: Toiling[] = [];
  /** Clock of the jobs, in seconds: it stops with the game. */
  private t = 0;

  constructor(
    private v: View,
    mat: T.Material,
  ) {
    for (const k of TOOLS) {
      const i = new T.InstancedMesh(tool(k), mat, CAPS[k] ?? 30);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = i.receiveShadow = true;
      this.m[k] = i;
      this.n[k] = 0;
      v.scene.add(i);
    }
  }
  /** Something begins. Mowers finish a lawn before they start the next one. */
  begin(f: { t: string; x: number; y: number; d: number }) {
    let at = this.t + h1(f.x + f.y * 3) * 0.6;
    if (f.t === 'mow')
      for (const o of this.toils)
        if (o.t === 'mow' && Math.hypot(o.x - f.x, o.z - f.y) < 4) at = Math.max(at, o.at + MOWN);
    // Nobody waits half a day for a mower: the rest was done while one looked elsewhere.
    if (at > this.t + 30) return;
    this.toils.push({ t: f.t, x: f.x, z: f.y, d: f.d, at });
    if (this.toils.length > 70) this.toils.shift();
  }
  private put(k: Tool, x: number, y: number, z: number, ry: number, sc = 1, rx = 0, rz = 0, long = sc) {
    const m = this.m[k],
      i = this.n[k];
    if (i >= m.instanceMatrix.count) return;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')), this.s.set(sc, sc, long));
    m.setMatrixAt(i, this.m4);
    this.n[k]++;
  }
  /** Something stands on the ground, tilted with it along its own axis. */
  private stand(k: Tool, x: number, z: number, ry: number, sc = 1, half = 0.2) {
    const v = this.v,
      a = v.yAt(x + Math.sin(ry) * half, z + Math.cos(ry) * half),
      b = v.yAt(x - Math.sin(ry) * half, z - Math.cos(ry) * half);
    this.put(k, x, (a + b) / 2, z, ry, sc, -Math.atan2(a - b, half * 2));
  }
  draw(wide: boolean, dt: number) {
    const v = this.v;
    for (const k of TOOLS) this.n[k] = 0;
    const fell = new Map<number, { m: T.Matrix4; c: T.Color }[]>();
    if (v.beat) this.t += dt * Math.min(2, v.beat);
    this.toils = this.toils.filter((o) => this.t < o.at + (o.t === 'fell' ? FELLED : o.t === 'mow' ? MOWN : JOB));
    if (!wide) {
      const R = v.zoom * 1.6 + 4,
        near = (x: number, z: number) => Math.abs(x - v.target.x) + Math.abs(z - v.target.z) < R;
      this.toils.forEach((o, i) => {
        if (this.t < o.at || !near(o.x, o.z)) return;
        const t = this.t - o.at;
        if (o.t === 'fell' || o.t === 'theft') this.felling(o, t, fell);
        else if (o.t === 'mow') this.mowing(o, t);
        else if (o.t === 'slide') this.sliding(o, t);
        else this.gardening(o, t, i);
      });
      this.marks(near);
      if (v.zoom < 40) this.wilds(near);
    }
    for (const k of TOOLS) {
      const m = this.m[k];
      m.count = this.n[k];
      if (m.count) m.instanceMatrix.needsUpdate = true;
    }
    this.lay(fell);
  }
  /** Trees in the air, one mesh for each shape of crown. */
  private lay(l: Map<number, { m: T.Matrix4; c: T.Color }[]>) {
    for (const [k, m] of this.falling) if (!l.has(k)) m.count = 0;
    for (const [kind, q] of l) {
      const [g, mat] = this.v.timber(kind);
      let m = this.falling.get(kind);
      if (!m) {
        m = new T.InstancedMesh(g, mat, 40);
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        m.setColorAt(0, this.c.set('#ffffff'));
        this.falling.set(kind, m);
        this.v.scene.add(m);
      }
      // The quality of the picture may have changed since.
      m.geometry = g;
      m.count = Math.min(40, q.length);
      for (let i = 0; i < m.count; i++) {
        m.setMatrixAt(i, q[i].m);
        m.setColorAt(i, q[i].c);
      }
      m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
    }
  }

  // --- The forest --------------------------------------------------------------------------------
  private felling(o: Toiling, t: number, out: Map<number, { m: T.Matrix4; c: T.Color }[]>) {
    const v = this.v,
      i = idx(Math.floor(o.x), Math.floor(o.z)),
      thief = o.t === 'theft',
      count = thief ? 1 : 3,
      id = -(7e6 + i * 8),
      big = v.larger;
    for (let k = 0; k < count; k++) {
      const u = t - k * NEXT,
        [x, z] = v.trunk(i, k),
        y = v.yAt(x, z),
        // Each its own way, more or less: three trees never lie on one another.
        dir = o.d + (h1(i + k * 7) - 0.5) * 0.9,
        kind = v.oneTree(i, k, 3);
      this.p.setFromMatrixPosition(v.lastTree);
      this.s.setFromMatrixScale(v.lastTree);
      const [geo] = v.timber(kind);
      if (!geo.boundingBox) geo.computeBoundingBox();
      const tall = geo.boundingBox!.max.y * this.s.y,
        end = [x + Math.sin(dir) * tall, z + Math.cos(dir) * tall],
        slope = Math.atan2(y - v.yAt(end[0], end[1]), tall),
        flat = Math.PI / 2 + slope - 0.06,
        // Slowly at first, then all at once, and one bounce on its branches.
        f = (u - SAW) / FALL,
        lean =
          f <= 0
            ? u > SAW - 1
              ? Math.sin(u * 22) * 0.006
              : 0
            : f < 1
              ? flat * f ** 2.6
              : flat - Math.abs(Math.sin((f - 1) * 5)) * 0.09 * Math.exp(-(f - 1) * 3),
        bare = ease((u - SAW - FALL - 1) / LIMB);
      if (bare < 1) {
        // It turns around its foot, towards `dir`; then its branches go, from the foot to the top.
        this.r.setFromAxisAngle(this.e2.set(Math.cos(dir), 0, -Math.sin(dir)), Math.max(0, lean));
        this.q.setFromRotationMatrix(this.m4.extractRotation(v.lastTree)).premultiply(this.r);
        const thin = 1 - bare * 0.92,
          m = new T.Matrix4().compose(
            this.p,
            this.q,
            new T.Vector3(this.s.x * thin, this.s.y * (1 - bare * 0.12), this.s.z * thin),
          ),
          l = out.get(kind) ?? [];
        l.push({ m, c: v.lastTint.clone() });
        out.set(kind, l);
      }
      // The log that comes out of it stays until the crane takes it.
      const taken = LOAD + 3 + k * 2.6;
      if (bare > 0.15 && t < taken) {
        const lift = ease((t - taken + 1.6) / 1.6),
          L = tall * 0.8;
        this.put('bole', x, y + lift * 0.22, z, dir, Math.min(1.25, this.s.y * 1.25), slope, 0, L);
      }
      if (f > 0.95 && f < 1.5) v.zoo.startle(end[0], end[1]);
    }
    // The lumberjack kneels at the foot of the tree, opposite to its fall; then walks along it to cut the branches.
    const k = Math.min(count - 1, Math.floor(t / NEXT)),
      u = t - k * NEXT,
      [x, z] = v.trunk(i, k),
      dir = o.d + (h1(i + k * 7) - 0.5) * 0.9;
    if (t < count * NEXT + LIMB) {
      const limbing = u > SAW + FALL + 0.6,
        off = limbing ? 0.12 + Math.min(0.4, (u - SAW - FALL) * 0.08) : u > SAW - 0.6 ? -0.2 : 0,
        side = limbing ? 0.1 : 0.085 * big,
        // Out of the way of the trunk when it goes.
        X = x + Math.sin(dir) * off + Math.cos(dir) * side,
        Z = z + Math.cos(dir) * off - Math.sin(dir) * side,
        a = limbing || u > SAW - 0.6 ? dir - 0.7 : dir - Math.PI / 2,
        Y = v.yAt(X, Z);
      v.hand(id, thief ? 'man' : 'builder', thief ? '#3b3f45' : '#e2683c', X, Y + 0.012, Z, a, 'work');
      this.put('saw', X, Y, Z, a + Math.sin(this.t * 31) * 0.02, big * FOLK * 1.6, 0.25);
      if (!thief) {
        // The second one keeps an eye on the crowns.
        const wx = x - Math.sin(dir + 0.5) * 0.55,
          wz = z - Math.cos(dir + 0.5) * 0.55;
        v.hand(id - 1, 'builder', '#e8b021', wx, v.yAt(wx, wz) + 0.012, wz, dir + 0.5, 'note');
      }
    }
    if (!thief && this.leads(o)) this.hauling(o, t - LOAD + 8);
  }
  private e2 = new T.Vector3();
  /** Only one machine for the trees that fall side by side: it follows the last of them. */
  private leads(o: Toiling) {
    for (const q of this.toils)
      if (
        q !== o &&
        q.t === 'fell' &&
        Math.hypot(q.x - o.x, q.z - o.z) < 3.5 &&
        (q.at > o.at || (q.at === o.at && q.x > o.x))
      )
        return false;
    return true;
  }
  /** The side from which a machine can come: the longest free way, the sawmill's if it is as good. */
  private ways = new Map<number, { a: number; l: number }>();
  private wayIn(x: number, z: number) {
    const key = idx(Math.floor(x), Math.floor(z));
    let w = this.ways.get(key);
    if (w) return w;
    let mill: { x: number; y: number; n: number } | undefined,
      far = 30;
    for (const b of S.buildings.values())
      if (b.type === 'lumber' && Math.hypot(b.x - x, b.y - z) < far) {
        far = Math.hypot(b.x - x, b.y - z);
        mill = b;
      }
    const to = mill ? Math.atan2(mill.x + mill.n / 2 - x, mill.y + mill.n / 2 - z) : 0;
    w = { a: to, l: 0.6 };
    let best = -9;
    for (let k = 0; k < 16; k++) {
      const a = to + (k / 16) * 6.283;
      let l = 0.4;
      for (; l < 5; l += 0.4) {
        const X = Math.floor(x + Math.sin(a) * l),
          Z = Math.floor(z + Math.cos(a) * l);
        if (!inMap(X, Z)) break;
        const i = idx(X, Z);
        if (S.at[i] || S.h[i] < WATER || Math.abs(this.v.yAt(X + 0.5, Z + 0.5) - this.v.yAt(x, z)) > 0.3 + l * 0.35)
          break;
      }
      const s = l + Math.cos(a - to) * 1.2;
      if (s > best) {
        best = s;
        w = { a, l: Math.max(0.6, l - 0.4) };
      }
    }
    if (this.ways.size > 300) this.ways.clear();
    this.ways.set(key, w);
    return w;
  }
  /** A forwarder backs in, loads the logs with its crane and leaves with them. */
  private hauling(o: Toiling, t: number) {
    if (t < 0) return;
    const { a, l } = this.wayIn(o.x, o.z),
      come = 6,
      go = FELLED - LOAD + 8 - 7,
      f = t < come ? 1 - ease(t / come) : t > go ? ease((t - go) / 7) ** 1.2 : 0,
      d = 0.42 + f * l,
      x = o.x + Math.sin(a) * d,
      z = o.z + Math.cos(a) * d,
      // Nothing appears or vanishes at once between the trees.
      s = Math.min(1, t * 2, (FELLED - LOAD + 8 - t) * 2) * Math.min(1.25, this.v.larger);
    if (s <= 0) return;
    this.stand('forwarder', x, z, a, s, 0.22);
    if (t > 12) this.stand('cargo', x, z, a, s * Math.min(1, 0.55 + (t - 12) * 0.09), 0.22);
  }
  /** Rings of paint on the trees of tomorrow. */
  private marks(near: (x: number, z: number) => boolean) {
    if (this.v.zoom > 26) return;
    for (const c of S.cities)
      for (const i of c.woods?.marked ?? []) {
        if (S.tree[i] < 3 || !near(cx(i), cy(i))) continue;
        for (let k = 0; k < 3; k++) {
          const [x, z] = this.v.trunk(i, k);
          this.put('ring', x, this.v.yAt(x, z), z, 0, 1);
        }
      }
  }
  /** Mud and stones run down the slope, and stay there. */
  private sliding(o: Toiling, t: number) {
    const far = 6;
    for (let k = 0; k < 46; k++) {
      const late = h1(k * 3.1) * 1.6,
        u = Math.max(0, t - late),
        f = 1 - Math.exp(-u * (0.35 + h1(k) * 0.3)),
        L = far * (0.25 + h1(k * 7.7) * 0.75) * f,
        w = (h1(k * 1.9) - 0.5) * (0.5 + L * 0.28),
        x = o.x + Math.sin(o.d) * L + Math.cos(o.d) * w,
        z = o.z + Math.cos(o.d) * L - Math.sin(o.d) * w,
        run = Math.exp(-u * 0.6),
        size = 0.4 + h1(k * 5.3) * 1.5;
      this.put(
        'boulder',
        x,
        Math.max(SEA - 0.03, this.v.yAt(x, z)) + Math.abs(Math.sin(u * 7 + k)) * 0.12 * run,
        z,
        k,
        size * Math.min(1, t * 2, (JOB - t) * 0.5),
        L * 9 + k,
        k * 2,
      );
    }
  }

  // --- The gardens -------------------------------------------------------------------------------
  private mowing(o: Toiling, t: number) {
    const v = this.v,
      big = Math.min(1.7, v.larger) * 1.1,
      [x, z, a] = furrow(0.86, 0.86, t * 0.62),
      X = o.x + x,
      Z = o.z + z;
    this.stand('mower', X, Z, a, big, 0.05);
    v.hand(
      -(8e6 + Math.floor(o.x) * 7 + Math.floor(o.z)),
      'builder',
      '#3f7a45',
      X,
      v.yAt(X, Z) + 0.032 * big,
      Z,
      a,
      'sit',
    );
  }
  private gardening(o: Toiling, t: number, n: number) {
    const v = this.v,
      id = -(8.5e6 + Math.floor(o.x) * 173 + Math.floor(o.z) * 2),
      i = idx(Math.floor(o.x), Math.floor(o.z)),
      // Across the street from its middle to the pavement.
      along = S.road[i - 1] || S.road[i + 1] ? Math.PI / 2 : 0,
      side = n % 2 ? 1 : -1,
      at = (f: number, s: number): [number, number] => [
        o.x + Math.sin(along) * f + Math.cos(along) * s * side,
        o.z + Math.cos(along) * f - Math.sin(along) * s * side,
      ],
      tools = v.larger * FOLK * 1.6,
      worker = (k: number, x: number, z: number, a: number, act: 'work' | 'note', tool?: Tool, up = 0) => {
        const y = v.yRoad(x, z) + up;
        v.hand(id - k, 'builder', '#3f7a45', x, y, z, a, act);
        if (tool) this.put(tool, x, y - 0.012, z, a + Math.sin(this.t * 2.2 + k) * 0.18, tools);
      };
    if (o.t === 'prune') {
      const [x, z] = at(0, 0.24),
        sway = Math.sin(this.t * 0.5 + n) * 0.03,
        a = along + (side > 0 ? 0 : Math.PI),
        y = v.yRoad(x, z);
      this.put('nacelle', x, y, z, a, 1);
      const bx = x + Math.cos(a) * 0.235 + Math.sin(a) * 0.035,
        bz = z - Math.sin(a) * 0.235 + Math.cos(a) * 0.035;
      v.hand(id, 'builder', '#3f7a45', bx, y + 0.432, bz, a + 1.2 + sway * 8, 'work');
      this.put('trimmer', bx, y + 0.42, bz, a + 1.2 + sway * 8, tools);
      const [gx, gz] = at(-0.32, 0.36);
      worker(1, gx, gz, along + 0.6, 'note');
      return;
    }
    if (o.t === 'snap') {
      const [x, z] = at(0.05, 0.12),
        y = v.yRoad(x, z);
      this.put('bough', x, y, z, along + 0.7, 1.3);
      if (t > 8) {
        const [gx, gz] = at(-0.2, 0.22);
        worker(0, gx, gz, along, 'work', 'saw');
        const [hx, hz] = at(0.34, 0.3);
        worker(1, hx, hz, along + 2.6, 'note');
      }
      return;
    }
    if (o.t === 'plant') {
      // Young trees in a row, one more every few seconds.
      const done = Math.min(6, Math.floor(t / 5) + 1);
      for (let k = 0; k < done; k++) {
        const x = o.x - 0.36 + (k % 3) * 0.32,
          z = o.z - 0.2 + ((k / 3) | 0) * 0.36;
        this.put('sapling', x, v.yAt(x, z), z, k, ease((t - k * 5) / 1.5) * 1.1);
      }
      const k = done - 1,
        x = o.x - 0.36 + (k % 3) * 0.32 + 0.1,
        z = o.z - 0.2 + ((k / 3) | 0) * 0.36;
      worker(0, x, z, -1.6, 'work', 'spade');
      worker(1, o.x + 0.4, o.z + 0.05, 2.2, 'note');
      return;
    }
    const [x, z] = at(0, 0.42),
      out = along + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    if (o.t === 'rake') {
      this.put('leaves', x, v.yRoad(x, z), z, along, 1.15 * Math.min(1, 0.45 + t * 0.03));
      for (let k = 0; k < 2; k++) {
        const [gx, gz] = at(k ? 0.2 : -0.19, 0.36 + k * 0.05);
        worker(k, gx, gz, Math.atan2(x - gx, z - gz), 'work', 'rake');
      }
    } else if (o.t === 'bed') {
      this.put('tray', x + Math.sin(along) * 0.14, v.yRoad(x, z), z + Math.cos(along) * 0.14, along, 1.1);
      worker(0, x, z, out, 'work', 'spade');
      const [gx, gz] = at(-0.17, 0.44);
      worker(1, gx, gz, out + 0.4, 'work');
    } else {
      // Trimming: along the hedge, a step at a time.
      const p = Math.min(1, t / JOB),
        [gx, gz] = at(-0.4 + p * 0.8, 0.4);
      worker(0, gx, gz, out, 'work', 'trimmer');
      const [hx, hz] = at(-0.5 + p * 0.8, 0.42);
      worker(1, hx, hz, out + 0.3, 'work', 'rake');
    }
  }

  // --- Those who go out to the animals -----------------------------------------------------------
  /** Places by the water for each house, kept until the map changes. */
  private banks = new Map<number, [number, number, number][]>();
  private bank(b: { id: number; x: number; y: number }) {
    let l = this.banks.get(b.id);
    if (l) return l;
    l = [];
    for (let r = 2; r < 27 && l.length < 26; r++)
      for (let k = 0; k < r * 8; k += 1) {
        const side = (k / (r * 2)) | 0,
          o = (k % (r * 2)) - r,
          x = b.x + [o, r, -o, -r][side],
          y = b.y + [-r, o, r, -o][side];
        if (!inMap(x, y)) continue;
        const i = idx(x, y);
        if (S.h[i] < WATER || S.h[i] > WATER + 1 || S.at[i] || S.road[i] || S.tree[i] || h1(i) > 0.5) continue;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (inMap(x + dx, y + dy) && S.h[idx(x + dx, y + dy)] < WATER && l.length < 26) {
            // Down to the edge of the water, not into it.
            let q = 0;
            while (q < 1 && this.v.yAt(x + 0.5 + dx * q, y + 0.5 + dy * q) > SEA + 0.035) q += 0.04;
            if (q >= 1) continue;
            l.push([x + 0.5 + dx * Math.max(0, q - 0.05), y + 0.5 + dy * Math.max(0, q - 0.05), Math.atan2(dx, dy)]);
            break;
          }
      }
    if (this.banks.size > 400) this.banks.clear();
    this.banks.set(b.id, l);
    return l;
  }
  forget() {
    this.banks.clear();
    this.ways.clear();
    this.cabins = null;
  }
  /** Those already drawn here: nobody appears twice. */
  readonly out = new Set<number>();
  private wilds(near: (x: number, z: number) => boolean) {
    const v = this.v,
      tools = v.larger * FOLK * 1.6;
    this.out.clear();
    for (let i = 0; i < S.crowd.length; i += 3) {
      const act = S.crowd[i + 2] & 31;
      if (act !== FISHING && act !== WATCHING) continue;
      const id = S.crowd[i],
        b = S.buildings.get(S.crowd[i + 1]);
      if (!b || S.trips.has(id) || id === v.pilot.who) continue;
      if (act === FISHING) {
        const l = this.bank(b);
        if (!l.length) continue;
        const [x, z, a] = l[id % l.length];
        if (!near(x, z)) continue;
        this.out.add(id);
        const y = v.yAt(x, z);
        v.figure(id, x, y + 0.012, z, a);
        this.put('tackle', x, y, z, a, tools);
        continue;
      }
      let herd: (typeof S.wild.herds)[number] | undefined,
        far = 34;
      for (const h of S.wild.herds) {
        const d = Math.hypot(h.x - b.x, h.y - b.y);
        if (h.s === 0 && h.k !== 'salmon' && d < far) {
          far = d;
          herd = h;
        }
      }
      if (!herd || !near(herd.x, herd.y)) continue;
      const a = h1(id) * 6.283,
        // As close as the herd allows: fear of people is learned.
        r = 3 + herd.f * 0.035,
        x = herd.x + Math.sin(a) * r,
        z = herd.y + Math.cos(a) * r;
      if (!inMap(Math.floor(x), Math.floor(z)) || S.h[idx(Math.floor(x), Math.floor(z))] < WATER) continue;
      this.out.add(id);
      const y = v.yAt(x, z);
      v.figure(id, x, y + 0.012, z, a + Math.PI);
      this.put('tripod', x, y, z, a + Math.PI, tools);
    }
    this.hides(near);
    this.wardens(near);
    this.shepherds(near);
  }
  private cabins: { x: number; z: number; a: number }[] | null = null;
  private asked = '';
  /** Hides stand at the edge of the woods of the towns that hunt, facing the open. */
  private hides(near: (x: number, z: number) => boolean) {
    const key = S.cities.map((c) => +c.policies.includes('hunting')).join('');
    if (!this.cabins || key !== this.asked) {
      this.asked = key;
      this.cabins = [];
      for (let i = MAP + 1; i < S.tree.length - MAP - 1; i++) {
        if (S.tree[i] || S.road[i] || S.at[i] || S.zone[i] || S.h[i] <= WATER || h1(i * 1.3) > 0.012) continue;
        const wood = [1, -1, MAP, -MAP].filter((d) => S.tree[i + d] > 1);
        if (wood.length !== 1 || planOf(S.wood[i + wood[0]]) === KEPT) continue;
        const c = S.cities
          .filter((q) => q.founded)
          .sort((a, b) => Math.hypot(a.x - cx(i), a.y - cy(i)) - Math.hypot(b.x - cx(i), b.y - cy(i)))[0];
        if (!c?.policies.includes('hunting') || Math.hypot(c.x - cx(i), c.y - cy(i)) > 45) continue;
        this.cabins.push({
          x: cx(i) + 0.5 + (cx(i + wood[0]) - cx(i)) * 0.3,
          z: cy(i) + 0.5 + (cy(i + wood[0]) - cy(i)) * 0.3,
          a: Math.atan2(cx(i) - cx(i + wood[0]), cy(i) - cy(i + wood[0])),
        });
        if (this.cabins.length >= 60) break;
      }
    }
    for (const q of this.cabins) if (near(q.x, q.z)) this.put('hide', q.x, this.v.yAt(q.x, q.z), q.z, q.a, 1.05);
  }
  private rounds = new Map<number, { day: number; x: number; z: number }>();
  /** Wardens stop their pick-up beside a wood, and go for a look. */
  private wardens(near: (x: number, z: number) => boolean) {
    const v = this.v;
    for (const c of S.cities) {
      const n = [0, 1, 3][c.game?.wardens ?? 0];
      for (let k = 0; k < n; k++) {
        const key = c.id * 4 + k,
          day = Math.floor((this.t + key * 17) / 60);
        let q = this.rounds.get(key);
        if (!q || q.day !== day) {
          q = { day, x: -1, z: -1 };
          for (let t = 0; t < 60 && q.x < 0; t++) {
            const X = Math.floor(c.x + (h1(day * 7 + t + key) - 0.5) * 50),
              Z = Math.floor(c.y + (h1(day * 3 + t * 5 + key) - 0.5) * 50);
            if (!inMap(X - 1, Z - 1) || !inMap(X + 1, Z + 1)) continue;
            const i = idx(X, Z);
            if (S.tree[i] || S.road[i] || S.at[i] || S.h[i] <= WATER) continue;
            const wood = [1, -1, MAP, -MAP].filter((d) => S.tree[i + d] > 1).length;
            if (wood && Math.abs(S.h[i + 1] - S.h[i - 1]) < 3) [q.x, q.z] = [X + 0.5, Z + 0.5];
          }
          this.rounds.set(key, q);
        }
        if (q.x < 0 || !near(q.x, q.z)) continue;
        const a = h1(day + key) * 6.28;
        this.stand('patrol', q.x, q.z, a, Math.min(1.3, v.larger), 0.12);
        const p = stroll(key + day, this.t, 15, 0.8, 0.8, 0.09),
          X = q.x + Math.cos(a) * 0.3 + p.x * 0.6,
          Z = q.z - Math.sin(a) * 0.3 + p.z * 0.6;
        v.hand(-(9.4e6 + key), 'builder', '#4d6b45', X, v.yAt(X, Z) + 0.012, Z, p.a, p.on ? 'walk' : 'note', p.on);
      }
    }
  }
  /** A shepherd with his staff, and two white dogs that never leave the flock. */
  private shepherds(near: (x: number, z: number) => boolean) {
    const v = this.v;
    for (const b of S.buildings.values()) {
      if (b.type !== 'farm' || b.st || !S.cities[b.city]?.game?.herders) continue;
      const X = b.x + b.n / 2,
        Z = b.y + b.n / 2;
      if (!near(X, Z) || uni.night.value > 0.8) continue;
      const p = stroll(b.id, this.t, 17, b.n * 0.3, b.n * 0.3, 0.1),
        x = X + p.x,
        z = Z + b.n / 2 + 0.35 + p.z * 0.2,
        y = v.yAt(x, z);
      v.hand(-(9.6e6 + b.id), 'man', '#8a6a4c', x, y + 0.012, z, p.a, p.on ? 'walk' : 'idle', p.on);
      this.put('crook', x, y, z, p.a, v.larger * FOLK * 1.6);
      for (let k = 0; k < 2; k++) v.zoo.flocks.push(b.id * 2 + k, x, z);
    }
  }
}
