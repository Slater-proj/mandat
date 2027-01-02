/**
 * The street when it is angry: marches that walk to the town hall behind their banner, the police beside or against them,
 * broken shop windows, bins on fire, and the empty buildings where people have moved in. The server says who walks, how
 * angry they are and what is broken; see marches.ts and squats.ts there.
 */

import { alongWay, GATHER, headOf, type MarchDTO, SLOGANS, TICKS_PER_HOUR, UNIONS, WALK } from '@mandat/shared';
import * as T from 'three';
import { say } from '../lang/index.ts';
import { fire, now, S } from '../state.ts';
import { CREW, crew, van } from './crew.ts';
import type { Deed } from './crowd.ts';
import { type P3, rod, skin } from './forge.ts';
import { fray, gassed, shell, torched } from './fray.ts';
import { hash } from './gaits.ts';
import { FRAY, wreck } from './heap.ts';
import { uni } from './look.ts';
import { Kit } from './models.ts';
import { type Slot, windowsOf } from './openings.ts';
import type { View } from './view.ts';

/** Between two people side by side and two rows, in cells: 1.2 m and 1.6 m. */
const SIDE = 0.086,
  ROW = 0.115;
/** Seconds a charge lasts, a bin burns, and a window stays boarded up. */
const CHARGE = 8,
  BURNS = 45,
  BOARDED = 260;
/** Seconds each thing that happens stays in the street. */
const LASTS: Record<Happening['t'], number> = {
  charge: CHARGE,
  bin: BURNS * 2,
  smash: BOARDED,
  car: BOARDED,
  gas: 16,
  water: 8,
  throw: 0,
  shot: 0,
};
const PROPS = {
  ...FRAY,
  ...CREW,
  /** Clear shield of the police, held in front of the body. */
  shield(k: Kit) {
    // Curved from side to side, with rounded corners, a dark rim and the grip behind.
    const curve = (r: number, grow: number, back: boolean): P3[][] =>
      Array.from({ length: 11 }, (_, i) => {
        const u = ((back ? 10 - i : i) / 10) * 2 - 1,
          h = 0.0375 + grow - 0.007 * Math.max(0, Math.abs(u) - 0.72) ** 2 * 12.7,
          x = u * (0.021 + grow);
        return [-1, -0.33, 0.33, 1].map((v): P3 => [x, 0.0375 + v * h, r - 0.007 * u * u]);
      });
    skin(k, curve(0.0024, 0.0012, false), (i, j) => (i === 0 || i === 9 ? '#2b3a45' : j === 1 ? '#a9c0cb' : '#b5cad4'));
    skin(k, curve(0.0008, 0.0012, true), () => '#7f97a3');
    k.box(0, 0.05, 0.0024, 0.026, 0.009, 0.0012, '#1d2b3a');
    rod(k, [-0.009, 0.03, -0.004], [0.009, 0.03, -0.004], 0.0016, '#23272b', 0.0016, 7);
  },
  /** Wheeled bin, on its side once somebody has pushed it over. */
  bin(k: Kit) {
    k.box(0, 0.006, 0, 0.044, 0.068, 0.05, '#3c5a41')
      .box(0, 0.074, 0.002, 0.048, 0.007, 0.056, '#2f4733')
      .box(0, 0.066, -0.028, 0.04, 0.006, 0.006, '#23272b');
    for (const s of [-1, 1]) k.box(s * 0.021, 0, -0.021, 0.006, 0.014, 0.014, '#23272b');
  },
  /** Chipboard over a broken window, one cell wide and high before scaling. */
  board(k: Kit) {
    for (let i = 0; i < 3; i++) k.box(0, i / 3 + 0.01, 0, 1.04, 0.315, 0.3, ['#c49a63', '#b98f58', '#cba370'][i]);
    for (const s of [-1, 1]) k.box(s * 0.34, 0, 0.2, 0.07, 1, 0.24, '#a57d4a');
  },
  /** Folding stretcher on wheels: rails, mattress, red blanket roll at the feet. */
  stretcher(k: Kit) {
    k.box(0, 0.03, 0, 0.038, 0.004, 0.145, '#b9c2c7').box(0, 0.034, 0, 0.034, 0.006, 0.138, '#f1f3f2');
    k.box(0, 0.04, -0.056, 0.026, 0.006, 0.02, '#ffffff').box(0, 0.04, 0.054, 0.034, 0.005, 0.03, '#c9402f');
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        k.box(x * 0.015, 0.006, z * 0.05, 0.003, 0.026, 0.003, '#8d979d');
        k.box(x * 0.015, 0, z * 0.05, 0.005, 0.009, 0.01, '#23272b');
      }
  },
  /** The window as it is left: the dark of the room, and what still holds in the frame. */
  hole(k: Kit) {
    k.box(0, 0, 0, 1, 1, 0.3, '#12161a');
    for (const [x, y, w, h] of [
      [-0.42, 0, 0.16, 0.34],
      [-0.27, 0, 0.14, 0.16],
      [0.05, 0, 0.18, 0.1],
      [0.4, 0, 0.2, 0.26],
      [0.43, 0.62, 0.14, 0.38],
      [-0.4, 0.8, 0.2, 0.2],
    ])
      k.box(x, y, 0.2, w, h, 0.1, '#a8c4cc');
  },
  shard(k: Kit) {
    k.box(0, 0, 0, 0.011, 0.0015, 0.007, '#dff0f2', 0.15);
  },
  /** A cloth dried at a window. */
  cloth(k: Kit) {
    k.box(0, -0.075, 0, 0.05, 0.075, 0.002, '#ffffff');
  },
  /** Candlelight behind a pane. */
  glow(k: Kit) {
    k.box(0, 0, 0, 1, 1, 0.1, '#ffb45a', 1);
  },
};
export type Prop = keyof typeof PROPS | keyof typeof WHOLE;
/** Taken as they are from the vehicles of the town. */
const WHOLE = { wreck, van };
const NAMES = [...Object.keys(PROPS), ...Object.keys(WHOLE)] as Prop[],
  CAPS: Record<Prop, number> = {
    shield: 60,
    camera: 8,
    mike: 8,
    dish: 4,
    van: 4,
    bin: 30,
    stretcher: 12,
    board: 60,
    hole: 20,
    shard: 400,
    cloth: 40,
    glow: 40,
    pile: 16,
    cannon: 6,
    stone: 90,
    bottle: 30,
    can: 60,
    wreck: 90,
  },
  CLOTHS = ['#c94f3d', '#e6e0d2', '#4d7fa8', '#e2b13c', '#7a9a55', '#efe9df'];
interface Happening {
  t: 'charge' | 'smash' | 'bin' | 'throw' | 'gas' | 'water' | 'car' | 'shot';
  x: number;
  z: number;
  d: number;
  at: number;
}

/** A sign held up in a crowd: where, which way, and the union it belongs to if any. */
export type Sign = [x: number, y: number, z: number, a: number, union?: number];
export class Streets {
  private m = {} as Record<Prop, T.InstancedMesh>;
  private n = {} as Record<Prop, number>;
  private l: Happening[] = [];
  t = 0;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private c = new T.Color();
  /** Banners and sheets, one mesh each: they carry words. */
  private cloths = new Map<string, T.Mesh>();
  private slots = new Map<number, { geo: unknown; l: Slot[] }>();
  private shouted = 0;
  /** Everybody who walks in a march now: nobody else draws them. */
  readonly out = new Set<number>();
  /** Where the banner of each march is, as drawn. */
  readonly heads = new Map<number, { x: number; z: number; a: number }>();
  /** Fires and smoke of this moment, drawn by the view with its own: x, y, z, size, and how old the puff is. */
  fires: [number, number, number, number][] = [];
  puffs: [number, number, number, number, number][] = [];

  constructor(
    readonly v: View,
    mat: T.Material,
  ) {
    for (const k of NAMES) {
      const kit = new Kit();
      if (!(k in WHOLE)) PROPS[k as keyof typeof PROPS](kit);
      const i = new T.InstancedMesh(k in WHOLE ? WHOLE[k as keyof typeof WHOLE]() : kit.build(), mat, CAPS[k]);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = i.receiveShadow = k !== 'glow';
      i.userData.hard = /^(van|wreck|bin|pile|cannon)$/.test(k);
      i.name = k;
      this.m[k] = i;
      this.n[k] = 0;
      v.scene.add(i);
    }
  }
  begin(f: { t: Happening['t']; x: number; y: number; d: number }) {
    // Those who throw are seen throwing: see fray.ts.
    if (f.t === 'throw') return;
    // Heard long before anybody understands where it comes from.
    if (f.t === 'shot') {
      for (let i = 0; i < 3; i++) setTimeout(() => fire('noise', [{ k: 'shot', x: f.x, y: f.y, r: 1 }]), i * 340);
      return;
    }
    this.l.push({ t: f.t, x: f.x, z: f.y, d: f.d, at: this.t });
    if (this.l.length > 90) this.l.shift();
    if (f.t !== 'bin' && f.t !== 'water')
      fire('noise', [{ k: f.t === 'smash' || f.t === 'car' ? 'glass' : 'crash', x: f.x, y: f.y, r: 1 }]);
  }
  put(k: Prop, x: number, y: number, z: number, a: number, w = 1, h = w, d = w, tilt = 0, col?: string) {
    const m = this.m[k],
      i = this.n[k];
    if (i >= CAPS[k]) return;
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(tilt, a, 0, 'YXZ')), this.s.set(w, h, d));
    m.setMatrixAt(i, this.m4);
    if (col) m.setColorAt(i, this.c.set(col));
    this.n[k]++;
  }
  /** Before the crowds are drawn: who is in a march, and not in front of the town hall. */
  gather() {
    this.out.clear();
    if (!S.wild.marches.length) this.heads.clear();
    for (const m of S.wild.marches) if (now() >= m.at) for (const id of m.w) this.out.add(id);
  }
  /** Stretchers of this image, set down by those who look after the rescue teams. */
  readonly beds: { x: number; y: number; z: number; a: number }[] = [];
  draw(wide: boolean, dt: number, signs: Sign[]) {
    const v = this.v,
      used = new Set<string>();
    for (const k of NAMES) this.n[k] = 0;
    this.fires = [];
    this.puffs = [];
    if (v.beat) this.t += dt * Math.min(2, v.beat);
    this.l = this.l.filter((o) => this.t < o.at + LASTS[o.t]);
    for (const b of this.beds.splice(0)) this.put('stretcher', b.x, b.y, b.z, b.a);
    if (!wide) {
      const R = v.zoom * 1.6 + 4,
        near = (x: number, z: number) => Math.abs(x - v.target.x) + Math.abs(z - v.target.z) < R;
      for (const m of S.wild.marches) if (m.w.length && m.way.length > 1) this.march(m, near, signs, used);
      for (const o of this.l) if (near(o.x, o.z)) this.mark(o);
      for (const h of S.wild.hulks) if (near(h.x, h.y)) shell(this, h, now());
      if (v.zoom < 40) this.squats(near, used);
    }
    for (const k of NAMES) {
      const m = this.m[k];
      m.count = this.n[k];
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const [k, m] of this.cloths) m.visible = used.has(k);
  }
  /** A point of the street and its direction, with corners rounded the way people take them. */
  on(way: number[], s: number, side: number) {
    const p = alongWay(way, s - 0.22),
      q = alongWay(way, s + 0.22),
      a = Math.hypot(q.x - p.x, q.y - p.y) > 0.01 ? Math.atan2(q.x - p.x, q.y - p.y) : p.a;
    return { x: (p.x + q.x) / 2 + Math.cos(a) * side, z: (p.y + q.y) / 2 - Math.sin(a) * side, a };
  }
  private march(m: MarchDTO, near: (x: number, z: number) => boolean, signs: Sign[], used: Set<string>) {
    const v = this.v,
      t = now(),
      l = m.w.filter((id) => !S.trips.has(id)),
      N = m.way.length - 1,
      wide = l.length > 60 ? 6 : l.length > 24 ? 5 : 4,
      long = Math.ceil(l.length / wide) * ROW,
      // They gather on the first streets, all of them, and end with the banner at the door of the town hall.
      first = Math.min(long + 0.3, N * 0.7),
      head = first + (headOf(m, t) / N) * (N - first),
      hours = (t - m.at) / TICKS_PER_HOUR - GATHER,
      moves = v.beat > 0 && hours > 0 && hours < WALK,
      run = this.l.find(
        (o) => o.t === 'charge' && Math.hypot(o.x - this.on(m.way, head, 0).x, o.z - this.on(m.way, head, 0).z) < 6,
      ),
      rush = run ? Math.sin(Math.PI * Math.min(1, (this.t - run.at) / CHARGE)) : 0,
      tip = this.on(m.way, head, 0);
    if (m.f !== undefined) return fray(this, m, near, rush);
    this.heads.set(m.i, tip);
    if (!near(tip.x, tip.z) && !near(this.on(m.way, head - long, 0).x, this.on(m.way, head - long, 0).z)) return;
    l.forEach((id, i) => {
      const row = Math.floor(i / wide),
        mates = Math.min(wide, l.length - row * wide),
        s = head - 0.06 - row * ROW - rush * (0.9 + hash(id) * 0.5) * Math.max(0, 1 - row / 12),
        p = this.on(
          m.way,
          s + (row ? (hash(id * 1.7) - 0.5) * 0.05 : 0),
          ((i % wide) - (mates - 1) / 2) * SIDE + (row ? (hash(id * 2.9) - 0.5) * 0.03 : 0),
        ),
        y = v.yRoad(p.x, p.z) - 0.012,
        flees = rush > 0.05 && row < 12,
        r = hash(id * 5.3 + Math.floor(this.t / 7)),
        act: Deed | undefined = flees
          ? 'run'
          : moves
            ? undefined
            : m.l === 2
              ? 'boo'
              : hours > 0
                ? r < 0.45
                  ? 'cheer'
                  : r < 0.6
                    ? 'boo'
                    : 'hear'
                : r < 0.6
                  ? 'talk'
                  : 'idle';
      v.walker(id, p.x, y, p.z, p.a + (flees ? Math.PI : moves ? 0 : (r - 0.5) * 0.7), act);
      if (row && id % 4 === 0 && signs.length < 300) signs.push([p.x, y, p.z, p.a, m.s]);
    });
    this.banner(`m${m.i}`, SLOGANS[m.k] ?? '', m.s >= 0 ? -1 - m.s : m.i, 0.44, 0.066, used, (o) => {
      const p = this.on(m.way, head - 0.02 - rush * 0.8, 0);
      o.position.set(p.x, v.yRoad(p.x, p.z) + 0.068 + (moves ? Math.sin(this.t * 7) * 0.002 : 0), p.z);
      o.rotation.set(0, p.a, 0);
    });
    this.police(m, head, long, rush, moves);
    crew(this, m, head, m.v === 'disperse' || m.l === 2);
    // They are heard before they are seen.
    if (this.t > this.shouted) {
      this.shouted = this.t + 5 + hash(Math.floor(this.t)) * 3;
      fire('noise', [{ k: 'answer', x: tip.x, y: tip.z, r: m.l === 2 ? 0.05 : m.l ? 0.3 : 0.62 }]);
    }
    if (rush > 0)
      for (let i = 0; i < 10; i++) {
        const g = (this.t * 0.22 + i * 0.1) % 1,
          p = this.on(m.way, head - 0.3 - (i % 5) * 0.22, (hash(i * 3.1) - 0.5) * 0.4);
        this.puffs.push([p.x, v.yRoad(p.x, p.z) + 0.05 + g * 0.16, p.z, 0.1 + g * 0.34, g]);
      }
  }
  /** Beside a calm march, or in a line across the street. */
  private police(m: MarchDTO, head: number, long: number, rush: number, moves: boolean) {
    const v = this.v,
      wall = m.v === 'disperse' || m.l === 2;
    for (let i = 0; i < m.p; i++) {
      const id = 8e6 + m.i * 40 + i,
        across = 7,
        [s, side, turn] = wall
          ? [
              head + 0.34 + Math.floor(i / across) * 0.12 - rush * 0.95,
              ((i % across) - (Math.min(across, m.p) - 1) / 2) * 0.075,
              Math.PI,
            ]
          : i < 2
            ? [head + 0.3, (i - 0.5) * 0.2, 0]
            : [
                head - 0.15 - ((i - 2) >> 1) * Math.max(0.35, long / Math.max(1, (m.p - 2) / 2)),
                i % 2 ? 0.33 : -0.33,
                0,
              ],
        p = this.on(m.way, s, side),
        y = v.yRoad(p.x, p.z),
        a = p.a + turn;
      v.hand(
        id,
        // Escorting is done in uniform; clearing a street is done behind a helmet.
        m.v === 'disperse' ? 'swat' : 'police',
        p.x,
        y,
        p.z,
        a,
        rush > 0.05 ? 'run' : wall && !moves ? 'idle' : undefined,
      );
      if (wall) this.put('shield', p.x + Math.sin(a) * 0.026, y + 0.028, p.z + Math.cos(a) * 0.026, a);
    }
  }
  /** Seconds since something last happened, if it still shows. */
  last(t: Happening['t']): number | undefined {
    for (let i = this.l.length - 1; i >= 0; i--) if (this.l[i].t === t) return this.t - this.l[i].at;
    return undefined;
  }
  /** What a riot leaves behind it. */
  private mark(o: Happening) {
    const v = this.v,
      age = this.t - o.at;
    if (o.t === 'gas') return gassed(this, o, age);
    if (o.t === 'car') return torched(this, o, age, BOARDED);
    if (o.t === 'bin') {
      const y = v.yRoad(o.x, o.z),
        side = hash(o.at + o.x) < 0.5 ? 1 : -1,
        x = o.x + Math.cos(o.d) * 0.22 * side,
        z = o.z - Math.sin(o.d) * 0.22 * side;
      this.put(
        'bin',
        x,
        y + 0.026,
        z,
        o.d + 0.6,
        1,
        1,
        1,
        Math.min(1, age * 1.6) * 1.52,
        age > 14 ? '#4a4a48' : '#ffffff',
      );
      const heat = Math.min(1, age / 3) * Math.min(1, Math.max(0, (BURNS - age) / 8));
      if (heat > 0.05)
        for (let i = 0; i < 3; i++)
          this.fires.push([x + (i - 1) * 0.024, y + 0.03, z + 0.03, heat * (0.32 + hash(i + o.x) * 0.2)]);
      return;
    }
    if (o.t !== 'smash') return;
    const b = S.buildings.get(o.d),
      w = b && this.windows(b.id).filter((q) => q.floor === 0 && Math.cos(q.a - v.facing(b)) > 0.7);
    if (!b || !w?.length) return;
    const k = Math.floor(hash(o.at * 3.3) * w.length),
      q = w[k],
      [sin, cos] = [Math.sin(q.a), Math.cos(q.a)];
    // First the glass on the pavement, then somebody comes with boards.
    if (age > 26)
      this.put('board', q.x + sin * 0.008, q.y - 0.01, q.z + cos * 0.008, q.a, q.w * 0.82, q.h * 0.62, 0.02);
    else this.put('hole', q.x + sin * 0.004, q.y, q.z + cos * 0.004, q.a, q.w * 0.66, q.h * 0.56, 0.02);
    for (let i = 0; i < 22 && age < 60; i++) {
      const f = Math.min(1, age * (1.4 + hash(i) * 0.8)),
        far = 0.03 + hash(i * 3.7) * 0.14,
        off = (hash(i * 9.1) - 0.5) * q.w * (0.8 + f * 0.6),
        ground = v.yRoad(q.x + sin * far, q.z + cos * far) + 0.004;
      this.put(
        'shard',
        q.x + sin * far * f + cos * off,
        Math.max(ground, q.y + q.h * hash(i * 5.9) * 0.5 - f * f * 0.3),
        q.z + cos * far * f - sin * off,
        i * 2.4,
        0.6 + hash(i * 2.2),
        1,
        1,
        f < 1 ? age * 9 + i : 0,
      );
    }
  }
  private windows(id: number): Slot[] {
    const shape = this.v.shape(id);
    if (!shape) return [];
    const had = this.slots.get(id);
    if (had?.geo === shape.geo) return had.l;
    const l = windowsOf(shape);
    if (this.slots.size > 60) this.slots.clear();
    this.slots.set(id, { geo: shape.geo, l });
    return l;
  }
  /** A sheet with a few words, clothes at the windows, a light at night, somebody on the doorstep. */
  private squats(near: (x: number, z: number) => boolean, used: Set<string>) {
    const v = this.v,
      night = uni.night.value;
    for (const s of S.wild.squats) {
      const b = S.buildings.get(s.b);
      if (!b || !near(b.x, b.y)) continue;
      const front = v.facing(b),
        l = this.windows(b.id).filter((q) => Math.cos(q.a - front) > 0.7),
        up = l.filter((q) => q.floor > 0),
        by = (up.length ? up : l)
          .slice()
          .sort((p, q) => hash(p.x * 31 + p.y * 17 + b.id) - hash(q.x * 31 + q.y * 17 + b.id)),
        words = by[0];
      if (words)
        this.banner(
          `s${b.id}`,
          s.v === 'sign' ? 'Atelier ouvert' : ['Un toit, c’est un droit', 'On reste', 'Ici, on vit'][b.id % 3],
          b.id,
          0.27,
          0.075,
          used,
          (o) => {
            o.position.set(words.x + Math.sin(words.a) * 0.016, words.y - 0.05, words.z + Math.cos(words.a) * 0.016);
            o.rotation.set(0, words.a, (hash(b.id) - 0.5) * 0.06);
          },
        );
      by.slice(1, 5).forEach((q, i) => {
        this.put(
          'cloth',
          q.x + Math.sin(q.a) * 0.014 + Math.cos(q.a) * 0.02,
          q.y + 0.004,
          q.z + Math.cos(q.a) * 0.014 - Math.sin(q.a) * 0.02,
          q.a,
          0.8 + hash(i + b.id) * 0.4,
          0.7 + hash(i * 3 + b.id) * 0.5,
          1,
          Math.sin(this.t * 1.7 + i) * 0.05,
          CLOTHS[(i * 5 + b.id) % CLOTHS.length],
        );
      });
      if (night > 0.3)
        for (const q of by.slice(1, 2 + Math.min(5, s.n)))
          this.put(
            'glow',
            q.x + Math.sin(q.a) * 0.004,
            q.y + q.h * 0.02,
            q.z + Math.cos(q.a) * 0.004,
            q.a,
            q.w * 0.5,
            q.h * 0.42,
            0.02,
          );
      const d = b.n / 2 + 0.05;
      s.w.slice(0, night > 0.6 ? 0 : 2).forEach((id, i) => {
        const side = (i - 0.5) * 0.11 + 0.12,
          x = b.x + b.n / 2 + Math.sin(front) * d + Math.cos(front) * side,
          z = b.y + b.n / 2 + Math.cos(front) * d - Math.sin(front) * side;
        v.walker(id, x, v.yRoad(x, z) - 0.012, z, front + (i ? -0.9 : 0.9), i ? 'talk' : 'idle');
      });
    }
  }
  /** Painted cloth, sewn once for each march or squat. */
  private banner(
    key: string,
    text: string,
    seed: number,
    w: number,
    h: number,
    used: Set<string>,
    place: (o: T.Mesh) => void,
  ) {
    let o = this.cloths.get(key + text);
    if (!o) {
      if (this.cloths.size > 24)
        for (const [k, q] of this.cloths) {
          if (used.has(k)) continue;
          this.v.scene.remove(q);
          q.geometry.dispose();
          (q.material as T.MeshLambertMaterial).map?.dispose();
          (q.material as T.Material).dispose();
          this.cloths.delete(k);
        }
      o = new T.Mesh(
        new T.PlaneGeometry(w, h, 14, 2),
        new T.MeshLambertMaterial({ map: painted(text, seed, w / h), side: T.DoubleSide }),
      );
      // It hangs between hands: never quite flat.
      const p = o.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 34 + seed) * 0.005 * (1.2 - p.getY(i) / h));
      o.geometry.computeVertexNormals();
      o.castShadow = true;
      this.cloths.set(key + text, o);
      this.v.scene.add(o);
    }
    used.add(key + text);
    place(o);
  }
}
/** Letters painted by hand on a bed sheet. */
function painted(text: string, seed: number, ratio: number): T.Texture {
  const c = document.createElement('canvas');
  c.height = 128;
  c.width = Math.round(128 * ratio);
  const g = c.getContext('2d')!,
    // A union has its colours and its printer; the others paint on a bed sheet.
    union = seed < 0 ? UNIONS[-1 - seed] : undefined,
    ink = union?.ink ?? ['#b3261e', '#1f2937', '#1d4ed8', '#166534'][seed % 4];
  g.fillStyle = union?.color ?? ['#f4efe4', '#efe6d0', '#f7f5ef'][seed % 3];
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 86;
  const said = say(text).toUpperCase(),
    y0 = union ? 50 : c.height / 2,
    wild = union ? 0 : 1;
  if (union) size = 62;
  do g.font = `900 ${size}px "Arial Narrow", Impact, sans-serif`;
  while (g.measureText(said).width > c.width * 0.92 && --size > 20);
  // Letter by letter, each with its own mind.
  let x = c.width / 2 - g.measureText(said).width / 2;
  g.textAlign = 'left';
  for (const [i, l] of [...said].entries()) {
    g.save();
    g.translate(x, y0 + (hash(i * 3 + seed) - 0.5) * 7 * wild);
    g.rotate((hash(i * 7 + seed) - 0.5) * 0.06 * wild);
    g.fillText(l, 0, 0);
    g.restore();
    x += g.measureText(l).width;
  }
  if (union) {
    g.font = '700 27px "Arial Narrow", Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(say(union.name).toUpperCase(), c.width / 2, 105);
    g.fillRect(c.width * 0.04, 84, c.width * 0.92, 3);
  } else g.fillRect(c.width * 0.05, c.height * 0.93, c.width * 0.9 * (0.6 + hash(seed) * 0.4), 4);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
