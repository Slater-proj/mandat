/**
 * Troops who hold a building: bags on the window sills, soldiers behind them who rise, fire and duck, others on a flat
 * roof, boards across the shop front, and the colours of their town on top. Places are read from the walls as drawn.
 */
import { type BuildingDTO, bastionOf, type FxDTO, idx, inMap, MEN, UNITS } from '@mandat/shared';
import * as T from 'three';
import { S, type UnitView } from '../state.ts';
import type { Dust } from './dust.ts';
import { LINTEL, roofOf, type Shape, SILL, type Slot, windowsOf } from './openings.ts';
import { kneel, type Pose } from './poses.ts';
import { type Puppets, SQUAD } from './puppets.ts';
import { strong } from './squad.ts';

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** At a window: the legs stay inside, folded behind the wall. */
const leanOut = (aim: number, kick: number): Pose => {
  const p = kneel(aim, kick);
  return { ...p, legs: [-1.5, -0.1, -1.5, -0.1], lean: 0.22 - kick * 0.12, up: 0 };
};
interface Post {
  geo: T.BufferGeometry | null;
  hp: number;
  slots: Slot[];
  /** Order in which places are taken: the best ones first, always the same. */
  first: number[];
  /** How far each soldier has risen, 0 to 1. */
  up: number[];
  /** Direction of the last enemy, and time of the last volley. */
  aim: number;
  shot: number;
}
/** What the rest of the view knows about a building. */
export interface Walls {
  shape(id: number): Shape | null;
  base(b: BuildingDTO): number;
  tall(b: BuildingDTO): number;
  /** Way the front door looks. */
  facing(b: BuildingDTO): number;
}
const BAGS = 1800,
  PLANKS = 320,
  HOLES = 420,
  FLAGS = 60;
export class Garrisons {
  private posts = new Map<number, Post>();
  private held = new Map<number, UnitView[]>();
  private bag: T.InstancedMesh;
  private plank: T.InstancedMesh;
  private hole: T.InstancedMesh;
  private pole: T.InstancedMesh;
  private cloth: T.InstancedMesh;
  private wind = { value: 0 };
  private n = { bag: 0, plank: 0, hole: 0, flag: 0 };
  private m = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private c = new T.Color();
  /** Where each visible soldier stands: whoever fires on foot may aim at them. */
  private marksNow: { id: number; c: number; x: number; y: number; z: number; h: number; r: number }[] = [];
  constructor(
    scene: T.Scene,
    private dust: Dust,
    private walls: Walls,
    private muzzle: (x: number, y: number, z: number, r: number, sec: number) => void,
  ) {
    const add = (g: T.BufferGeometry, m: T.Material, n: number) => {
      const o = new T.InstancedMesh(g, m, n);
      o.count = 0;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      return o;
    };
    // A bag sags: round, wider at the bottom.
    const sack = new T.SphereGeometry(0.5, 9, 6);
    {
      const v = sack.getAttribute('position');
      for (let i = 0; i < v.count; i++) {
        const y = v.getY(i),
          k = (1 - Math.abs(y) * 0.35) * (y < 0 ? 1.08 : 1),
          round = (t: number) => Math.sign(t) * Math.min(0.5, Math.abs(t) * 1.25);
        v.setXYZ(i, round(v.getX(i)) * k, Math.max(-0.42, Math.min(0.42, y * 1.15)), round(v.getZ(i)) * k);
      }
      sack.computeVertexNormals();
    }
    const cotton = new T.MeshLambertMaterial({ color: '#ffffff' });
    this.bag = add(sack, cotton, BAGS);
    this.plank = add(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: '#8a6a45' }), PLANKS);
    this.hole = add(
      new T.PlaneGeometry(1, 1),
      new T.MeshLambertMaterial({
        color: '#14171b',
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      HOLES,
    );
    this.hole.castShadow = false;
    const mast = new T.CylinderGeometry(0.006, 0.008, 1, 6);
    mast.translate(0, 0.5, 0);
    this.pole = add(mast, new T.MeshLambertMaterial({ color: '#c9cdd0' }), FLAGS);
    const sheet = new T.PlaneGeometry(1, 1, 10, 3);
    sheet.translate(0.5, 0, 0);
    const silk = new T.MeshLambertMaterial({ side: T.DoubleSide });
    silk.onBeforeCompile = (o) => {
      o.uniforms.uWind = this.wind;
      o.vertexShader = o.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = position; { float t = uWind * 5.0 + instanceMatrix[3].x * 3.0; transformed.z += sin(position.x * 7.0 - t) * 0.16 * position.x; transformed.y += sin(position.x * 4.0 - t * 0.7) * 0.05 * position.x - position.x * 0.12; }`,
        );
    };
    this.cloth = add(sheet, silk, FLAGS);
  }
  /** New picture: who holds what. */
  begin() {
    this.held.clear();
    this.marksNow.length = 0;
    this.n.bag = this.n.plank = this.n.hole = this.n.flag = 0;
    for (const u of S.units.values()) {
      if (!u.b) continue;
      const l = this.held.get(u.b);
      if (l) l.push(u);
      else this.held.set(u.b, [u]);
    }
    for (const id of this.posts.keys()) if (!this.held.has(id)) this.posts.delete(id);
  }
  /** Shots from a building leave by its windows. Returns where from, or null when nobody inside fired. */
  hear(f: FxDTO, sec: number): Slot | null {
    if (f.k !== 'shot') return null;
    for (const u of S.units.values()) {
      if (!u.b || u.k !== f.u || Math.hypot(u.x - f.x, u.y - f.y) > 0.03) continue;
      const o = this.posts.get(u.b);
      if (!o) return null;
      o.aim = Math.atan2(f.X - f.x, f.Y - f.y);
      o.shot = sec;
      const l = o.slots.filter((s) => Math.abs(turn(s.a - o.aim)) < 1.2);
      return l.length ? l[Math.floor(Math.random() * l.length)] : null;
    }
    return null;
  }
  /** Above the roof, side by side with the others. */
  badge(u: UnitView, sc: number): [number, number, number] {
    const b = S.buildings.get(u.b!);
    if (!b) return [u.x, 0, u.y];
    const l = this.held.get(b.id) ?? [u],
      i = l.indexOf(u) - (l.length - 1) / 2;
    return [b.x + b.n / 2 + i * 0.5 * sc, this.walls.base(b) + this.walls.tall(b) + 0.05, b.y + b.n / 2];
  }
  /** Smoke grenades: it pours out of every window. */
  fumes(id: number, sec: number) {
    const o = this.posts.get(id);
    if (!o) return;
    o.shot = Math.min(o.shot, sec - 4);
    for (const s of o.slots) {
      if (s.floor === 99 || Math.random() < 0.4) continue;
      for (let i = 0; i < 3; i++)
        this.dust.puff({
          x: s.x + Math.sin(s.a) * 0.03,
          y: s.y + 0.06,
          z: s.z + Math.cos(s.a) * 0.03,
          vx: Math.sin(s.a) * (0.12 + Math.random() * 0.16),
          vy: 0.1 + Math.random() * 0.12,
          vz: Math.cos(s.a) * (0.12 + Math.random() * 0.16),
          life: 2.4 + Math.random() * 1.6,
          from: 0.05,
          to: 0.42,
          alpha: 0.6,
          c: [0.82, 0.82, 0.8],
        });
    }
  }
  /** Height where an impact on a garrison is seen, instead of the ground. */
  height(x: number, y: number): number | null {
    const id = inMap(Math.floor(x), Math.floor(y)) ? S.at[idx(Math.floor(x), Math.floor(y))] : 0,
      b = id && this.posts.has(id) ? S.buildings.get(id) : undefined;
    return b ? this.walls.base(b) + Math.min(0.9, this.walls.tall(b) * (0.35 + Math.random() * 0.4)) : null;
  }
  private post(b: BuildingDTO, sec: number): Post {
    const was = this.posts.get(b.id),
      shape = this.walls.shape(b.id),
      geo = shape?.geo ?? null;
    if (was && was.geo === geo && geo) return was;
    const open = (s: Slot) => {
        // A window onto the neighbour's wall is no window.
        const x = Math.floor(s.x + Math.sin(s.a) * 0.2),
          z = Math.floor(s.z + Math.cos(s.a) * 0.2);
        if (!inMap(x, z)) return true;
        const id = S.at[idx(x, z)];
        return !id || id === b.id;
      },
      slots = shape ? [...windowsOf(shape).filter(open), ...roofOf(shape)] : [],
      front = this.walls.facing(b),
      // Low floors on the street first: they see well, and are seen.
      worth = (s: Slot, i: number) =>
        (s.floor === 99 ? 1.5 : s.floor ? 2.1 - s.floor * 0.12 : 0.2) +
        Math.cos(s.a - front) * 0.8 +
        h1(i * 7.3 + b.id) * 0.9,
      o: Post = {
        geo,
        hp: b.hp,
        slots,
        first: slots.map((_, i) => i).sort((p, q) => worth(slots[q], q) - worth(slots[p], p)),
        up: [],
        aim: was?.aim ?? 0,
        shot: was?.shot ?? sec - 99,
      };
    this.posts.set(b.id, o);
    return o;
  }
  private set(
    k: T.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    a: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, a, tilt, 'YXZ')), this.s.set(w, h, d));
    k.setMatrixAt(i, this.m);
  }
  private sack(x: number, y: number, z: number, a: number, seed: number, sc = 1) {
    if (this.n.bag >= BAGS) return;
    const v = h1(seed);
    this.set(
      this.bag,
      this.n.bag,
      x,
      y + 0.011 * sc,
      z,
      a + (v - 0.5) * 0.3,
      0.052 * sc,
      0.024 * sc,
      0.03 * sc,
      (v - 0.5) * 0.12,
    );
    this.bag.setColorAt(this.n.bag++, this.c.setRGB(0.5 + v * 0.09, 0.43 + v * 0.08, 0.29 + v * 0.06));
  }
  /** Draws everybody. `near`: close enough to see soldiers. `sc`: their size. */
  draw(people: Puppets, sec: number, dt: number, near: boolean, sc: number, zoom: number, team: (c: number) => string) {
    this.wind.value = sec;
    for (const [id, l] of this.held) {
      const b = S.buildings.get(id);
      if (!b) continue;
      const colour = team(l[0].c),
        o = this.post(b, sec),
        base = this.walls.base(b),
        top = base + this.walls.tall(b),
        big = Math.max(1, Math.min(2.6, zoom / 24));
      if (this.n.flag < FLAGS) {
        // On the highest corner, large enough to be read from afar.
        const r = o.slots.find((s) => s.floor === 99),
          x = r?.x ?? b.x + b.n / 2,
          z = r?.z ?? b.y + b.n / 2,
          y = (r?.y ?? top) - 0.04,
          h = 0.42 * big;
        this.set(this.pole, this.n.flag, x, y, z, 0, big, h, big);
        this.set(
          this.cloth,
          this.n.flag,
          x,
          y + h - 0.075 * big,
          z,
          S.weather.dir ? -S.weather.dir : 0.6,
          0.24 * big,
          0.14 * big,
          0.24 * big,
        );
        this.cloth.setColorAt(this.n.flag++, this.c.set(colour));
      }
      if (near) this.inside(people, b, o, l, sec, dt, sc, colour);
    }
    for (const [k, n] of [
      [this.bag, this.n.bag],
      [this.plank, this.n.plank],
      [this.hole, this.n.hole],
      [this.pole, this.n.flag],
      [this.cloth, this.n.flag],
    ] as const) {
      k.count = n;
      if (!n) continue;
      k.instanceMatrix.needsUpdate = true;
      if (k.instanceColor) k.instanceColor.needsUpdate = true;
    }
  }
  private inside(
    people: Puppets,
    b: BuildingDTO,
    o: Post,
    l: UnitView[],
    sec: number,
    dt: number,
    sc: number,
    colour: string,
  ) {
    const dug = Math.max(...l.map((u) => (u.w ?? 0) / 9)),
      firing = sec - o.shot < 3.5,
      men: { u: UnitView; i: number }[] = [];
    for (const u of l) for (let i = strong(u.h, MEN[u.k as 'inf']); i > 0; i--) men.push({ u, i });
    // Those who face the enemy are served first, once it has shown itself.
    const line =
      firing || sec - o.shot < 30 ? [...o.first].sort((p, q) => +this.away(o, p) - +this.away(o, q)) : o.first;
    const used = new Set<number>();
    for (const [n, { u, i }] of men.entries()) {
      if (n >= line.length) break;
      const k = line[n],
        s = o.slots[k],
        roof = s.floor === 99,
        seed = h1(k * 3.7 + b.id),
        // Each one rises to fire, then goes back behind the wall.
        beat = (sec * (firing ? 0.55 : 0.13) + seed * 7) % 1,
        calm = u.s > 1 ? 0.3 : firing ? 0.72 : 0.8,
        want = beat < calm ? 1 : 0,
        e = (o.up[k] = Math.max(0, Math.min(1, (o.up[k] ?? 0) + Math.sign(want - (o.up[k] ?? 0)) * dt * 3.2))),
        rise = e * e * (3 - 2 * e),
        off = turn(o.aim - s.a),
        a =
          s.a +
          (firing && Math.abs(off) < 1.3
            ? Math.max(-0.95, Math.min(0.95, off))
            : Math.sin(sec * 0.35 + seed * 9) * 0.45),
        t = sec - o.shot - ((i * 0.11 + seed * 0.35) % 0.7),
        shoots = firing && e > 0.8 && Math.abs(off) < 1.3 && t >= 0,
        kick = shoots ? Math.max(0, 1 - (t % 0.9) * 8) : 0,
        nx = Math.sin(s.a),
        nz = Math.cos(s.a),
        size = roof ? sc : Math.min(sc, (s.h * (LINTEL - SILL)) / 0.115),
        out = roof ? 0 : -0.05 + rise * 0.058,
        x = s.x + nx * out,
        z = s.z + nz * out,
        y = roof ? s.y - (1 - rise) * 0.03 : s.y - 0.082 * size - (1 - rise) * 0.07;
      used.add(k);
      const p = roof ? kneel(firing ? 1 : 0.35, kick) : leanOut(firing ? 1 : 0.4, kick);
      // Below the sill the wall hides him: a rifle must not come out before its owner.
      if (roof || rise > 0.35)
        people.put(
          u.k === 'rocket' ? 'gunner' : u.k === 'eng' ? 'soldier' : SQUAD[i % SQUAD.length],
          x,
          y,
          z,
          a,
          size,
          p,
          colour,
          {
            key: `g${u.i}:${i}`,
            kind: 'soldier',
            gun: u.k === 'rocket' ? 'tube' : 'rifle',
            blood: 0,
            team: colour,
          },
        );
      if (rise > 0.5)
        this.marksNow.push({ id: u.i, c: u.c, x, y: y + (roof ? 0 : 0.08 * size), z, h: 0.11 * size, r: 0.04 });
      if (kick > 0.55)
        this.muzzle(
          x + Math.sin(a) * 0.14 * size,
          y + (roof ? 0.095 : 0.135) * size,
          z + Math.cos(a) * 0.14 * size,
          u.k === 'rocket' ? 0.05 : 0.022,
          sec,
        );
      this.sill(s, k, dug);
    }
    // They open more windows than they are, and go from one to the other.
    for (let n = men.length; n < Math.min(line.length, men.length * 3); n++) {
      const k = line[n];
      if (o.slots[k].floor === 99) continue;
      used.add(k);
      this.sill(o.slots[k], k, dug);
    }
    // The other windows of the street level are boarded up, and the door is behind a wall of bags.
    for (const [k, s] of o.slots.entries()) {
      if (s.floor || used.has(k) || h1(k + b.id * 0.37) > dug || this.n.plank > PLANKS - 3) continue;
      for (const [d, y] of [
        [0.18, 0.12],
        [-0.12, 0.34],
      ])
        this.set(
          this.plank,
          this.n.plank++,
          s.x + Math.sin(s.a) * 0.008,
          s.y + s.h * y,
          s.z + Math.cos(s.a) * 0.008,
          s.a,
          s.w * 0.82,
          0.02,
          0.008,
          d + (h1(k * 5) - 0.5) * 0.2,
        );
    }
    this.porch(b, dug);
  }
  private away(o: Post, k: number) {
    return Math.abs(turn(o.slots[k].a - o.aim)) > 1.2;
  }
  /** An open window and its bags. */
  private sill(s: Slot, k: number, dug: number) {
    const nx = Math.sin(s.a),
      nz = Math.cos(s.a),
      roof = s.floor === 99;
    if (!roof && this.n.hole < HOLES) {
      const h = s.h * (LINTEL - SILL);
      this.set(
        this.hole,
        this.n.hole++,
        s.x + nx * 0.004,
        s.y + h / 2,
        s.z + nz * 0.004,
        s.a,
        Math.min(s.w * 0.62, 0.15),
        h,
        1,
      );
    }
    const n = Math.round(dug * (roof ? 5 : 3)),
      gap = 0.044;
    for (let i = 0; i < n; i++) {
      const low = i < 3,
        q = low ? (i - 1) * gap : (i - 3.5) * gap,
        f = roof ? 0.06 : 0.014;
      this.sack(
        s.x + nx * f + nz * q,
        s.y - (roof ? 0 : 0.012) + (low ? 0 : 0.02),
        s.z + nz * f - nx * q,
        s.a,
        k * 9 + i,
      );
    }
  }
  /** Two low walls of bags on either side of the door. */
  private porch(b: BuildingDTO, dug: number) {
    const a = this.walls.facing(b),
      s = Math.sin(a),
      c = Math.cos(a),
      y = this.walls.base(b) + 0.02,
      d = b.n / 2 - 0.03,
      tall = Math.round(dug * 4);
    for (const side of [-1, 1])
      for (let r = 0; r < tall; r++)
        for (let i = 0; i < 5; i++) {
          const q = side * (0.12 + (i + (r % 2) * 0.5) * 0.048),
            // The outer ends turn back towards the wall.
            back = i === 4 ? 0.03 : 0;
          this.sack(
            b.x + b.n / 2 + s * (d - back) + c * q,
            y + r * 0.0205,
            b.y + b.n / 2 + c * (d - back) - s * q,
            a,
            b.id + side * 50 + r * 11 + i,
          );
        }
  }
  /** Soldiers of a town that show themselves right now. */
  *marks(foe: number) {
    for (const m of this.marksNow) if (m.c === foe) yield m;
  }
}
/** Who holds a building, for its sheet and for the command bar. */
export function garrisonOf(b: BuildingDTO) {
  const l = [...S.units.values()].filter((u) => u.b === b.id);
  return {
    units: l,
    city: l[0]?.c ?? -1,
    men: l.reduce((n, u) => n + strong(u.h, MEN[u.k as 'inf']), 0),
    dug: l.length ? Math.max(...l.map((u) => u.w ?? 0)) / 9 : 0,
    cut: l.some((u) => u.d),
    ...bastionOf(b),
  };
}
export const onFoot = (u: UnitView) => UNITS[u.k].skin === 'foot';
