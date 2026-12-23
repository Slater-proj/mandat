/**
 * Everything alive that is not a person: herds, birds, dogs, cattle, and the tractor among them. Each animal has its own
 * life on the map: it feeds, looks up, walks to another spot, runs away from people, and never slides or spins. All of
 * it belongs to the ground: moving the camera moves nobody.
 */
import { type Animal, idx, inMap, MAP, WATER, type WildDTO } from '@mandat/shared';
import { S } from '../state.ts';
import { paddocks } from './estates.ts';
import { furrow, GAIT, stroll, turned } from './gaits.ts';
import { type Life, SEA } from './life.ts';
import type { View } from './view.ts';

type Herd = WildDTO['herds'][number];
interface Beast {
  x: number;
  z: number;
  a: number;
  tx: number;
  tz: number;
  /** 0: feeds or rests, 1: walks, 2: runs. */
  mode: 0 | 1 | 2;
  until: number;
  born: number;
  seen: number;
}
/** Cells per second: at a walk, at full speed; and how close it lets people come. */
const PACES: Record<Animal, [number, number, number]> = {
  rabbit: [0.1, 0.75, 1.6],
  deer: [0.13, 0.95, 3.2],
  boar: [0.12, 0.7, 2],
  fox: [0.17, 0.75, 2.4],
  wolf: [0.2, 0.9, 2.8],
  bear: [0.15, 0.7, 1.6],
  goose: [0.06, 0.3, 1.2],
  stork: [0.07, 0.3, 1.6],
  salmon: [0.1, 0.1, 0],
};
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** A tint of its own for each animal: the shader also reads it as its number, so that no two move in step. */
const tint = (n: number, k = 0.16) =>
  (Math.round(255 * (1 - k * h1(n))) << 16) |
  (Math.round(255 * (1 - k * h1(n + 1))) << 8) |
  Math.round(255 * (1 - k * h1(n + 2)));
const KEYS = [
  'rabbit',
  'deer',
  'boar',
  'fox',
  'wolf',
  'bear',
  'goose',
  'stork',
  'gooseUp',
  'storkUp',
  'salmon',
  'dog',
  'bird',
  'gull',
  'pigeon',
  'cow',
  'sheep',
  'pig',
  'tractor',
] as const;
export class Menagerie {
  private pack = new Map<number, Beast>();
  /** People and vehicles animals keep away from: x, z, x, z... */
  private fears: number[] = [];
  private looked = -1;
  /** When the pigeons of a square were last startled. */
  private scare = new Map<number, number>();
  private n = {} as Record<(typeof KEYS)[number], number>;
  /** Dogs out with their owner: x, z, heading, number, size. Filled by the walkers of the view. */
  leads: number[] = [];
  /** A shot: every animal around runs. */
  startle = (x: number, z: number) => {
    this.fears.push(x, z);
  };
  constructor(
    private v: View,
    private o: Life,
  ) {}
  private draw(
    k: (typeof KEYS)[number],
    x: number,
    y: number,
    z: number,
    a: number,
    s: number,
    gait: number,
    c: number,
    rz = 0,
  ) {
    this.o.put(k, this.n[k]++, x, y, z, a, s, c, 0, rz, gait);
  }
  private ground = (x: number, z: number) => Math.max(SEA, this.v.yAt(x, z));
  clear() {
    for (const k of KEYS) this.o.done(k, 0);
  }
  /** `t`: seconds lived by the game, which stop on pause. */
  update(t: number, dt: number, sec: number, night: number) {
    for (const k of KEYS) this.n[k] = 0;
    const Z = this.v.zoom,
      T = this.v.target,
      near = Z < 60;
    if (near && Math.abs(sec - this.looked) > 0.35) {
      this.looked = sec;
      this.fears.length = 0;
      if (this.v.pilot.on) this.fears.push(T.x, T.z);
      for (const j of S.trips.values()) {
        const p = this.v.whereIs(j);
        if (Math.abs(p.x - T.x) + Math.abs(p.z - T.z) < Z * 2) this.fears.push(p.x, p.z);
      }
    }
    if (near) for (const h of S.wild.herds) if (h.s === 0 && h.k !== 'salmon') this.herd(h, t, dt);
    if (this.pack.size > 60) for (const [k, b] of this.pack) if (t - b.seen > 4) this.pack.delete(k);
    this.sky(t, night);
    if (Z < 40) this.town(t, night);
    this.leads.length = 0;
    for (const k of KEYS) if (!/Up$|salmon/.test(k)) this.o.done(k, this.n[k]);
  }
  /** Nearest person within `r`, if any. */
  private fear(x: number, z: number, r: number): [number, number] | null {
    let best = r * r,
      at: [number, number] | null = null;
    for (let i = 0; i < this.fears.length; i += 2) {
      const d = (this.fears[i] - x) ** 2 + (this.fears[i + 1] - z) ** 2;
      if (d < best) {
        best = d;
        at = [this.fears[i], this.fears[i + 1]];
      }
    }
    return at;
  }
  /** Where an animal can stand: no water, no roof; roads are only crossed in a hurry. */
  private free(x: number, z: number, hurry: boolean) {
    const X = Math.floor(x),
      Y = Math.floor(z);
    if (!inMap(X, Y)) return false;
    const i = idx(X, Y);
    return S.h[i] >= WATER && !S.at[i] && (hurry || !S.road[i]);
  }
  private herd(h: Herd, t: number, dt: number) {
    const Z = this.v.zoom,
      T = this.v.target;
    if (Math.abs(h.x - T.x) + Math.abs(h.y - T.z) > Z * 1.9 + 8) return;
    const [walk, run, shy] = PACES[h.k],
      room = 0.7 + Math.sqrt(h.n) * 0.42,
      big = Math.max(1, Math.min(1.8, Z / 16));
    for (let i = 0; i < h.n; i++) {
      const id = h.i * 64 + i;
      let b = this.pack.get(id);
      if (!b || Math.hypot(b.x - h.x, b.z - h.y) > 16) {
        const a = i * 2.4 + h.i,
          r = 0.2 + Math.sqrt(i) * 0.36,
          x = h.x + Math.sin(a) * r,
          z = h.y + Math.cos(a) * r;
        if (!this.free(x, z, false)) continue;
        b = { x, z, a: h1(id) * 6.28, tx: x, tz: z, mode: 0, until: t + h1(id + 5) * 9, born: t, seen: t };
        this.pack.set(id, b);
      }
      b.seen = t;
      const away = Math.hypot(h.x - b.x, h.y - b.z),
        man = shy ? this.fear(b.x, b.z, shy) : null;
      if (man && (b.mode !== 2 || t > b.until)) {
        // Straight away from people, each at a slightly different angle.
        for (const swing of [0, 0.7, -0.7, 1.5, -1.5]) {
          const a = Math.atan2(b.x - man[0], b.z - man[1]) + (h1(id + t) - 0.5) * 0.7 + swing,
            far = shy + 1 + h1(id + 2) * 2;
          b.tx = b.x + Math.sin(a) * far;
          b.tz = b.z + Math.cos(a) * far;
          if (this.free(b.tx, b.tz, true)) break;
        }
        b.mode = 2;
        b.until = t + 3;
      } else if (b.mode === 0 ? t > b.until : Math.hypot(b.tx - b.x, b.tz - b.z) < 0.08 || t > b.until + 14) {
        // Arrived: feeds for a while. Rested: another spot near the herd, or a trot to catch up with it.
        if (b.mode && away < room * 1.8) {
          b.mode = 0;
          b.until = t + 4 + h1(id + Math.floor(t)) * 12;
        } else {
          for (let k = 0; k < 4; k++) {
            const a = h1(id + t * 3 + k) * 6.28,
              r = Math.sqrt(h1(id + t + k * 7)) * room;
            b.tx = h.x + Math.sin(a) * r;
            b.tz = h.y + Math.cos(a) * r;
            if (this.free(b.tx, b.tz, false)) break;
          }
          b.mode = away > room * 2.5 ? 2 : 1;
          b.until = t;
        }
      }
      if (b.mode && dt) {
        const want = turned(Math.atan2(b.tx - b.x, b.tz - b.z) - b.a);
        b.a += Math.max(-1, Math.min(1, want * 2)) * Math.min(1, dt * (b.mode === 2 ? 6 : 3));
        // It goes where it looks: no crab walk.
        const v = (b.mode === 2 ? run : walk) * Math.max(0.15, Math.cos(want)) * dt,
          x = b.x + Math.sin(b.a) * v,
          z = b.z + Math.cos(b.a) * v;
        if (this.free(x, z, b.mode === 2) || !this.free(b.x, b.z, true)) [b.x, b.z] = [x, z];
        else {
          b.mode = 0;
          b.until = t + 0.6;
        }
      }
      const moving = b.mode && this.v.beat,
        hop = h.k === 'rabbit' && moving ? Math.abs(Math.sin(t * 6 + i)) * 0.045 : 0;
      this.draw(
        h.k as 'deer',
        b.x,
        this.v.yAt(b.x, b.z) + hop,
        b.z,
        b.a,
        // The young of the year trot along, smaller than the others.
        (0.85 + h1(id + 3) * 0.35) * (i < h.c ? 0.6 : 1) * big * Math.min(1, (t - b.born) * 1.5 + 0.05),
        !moving ? GAIT.stand : b.mode === 2 ? GAIT.run : GAIT.walk,
        tint(id),
      );
    }
  }
  /** Flocks have their own corner of the region, and turn above it; gulls keep to the harbours and the landfills. */
  private sky(t: number, night: number) {
    if (S.weather.kind === 'storm' || night > 0.75 || this.v.zoom > 110) return;
    const many = Math.min(12, Math.round((MAP * MAP) / 2400)),
      T = this.v.target,
      R = this.v.zoom * 2.2 + 18,
      small = Math.min(1, (0.75 - night) * 6) * Math.max(1.15, Math.min(2.2, this.v.zoom / 17));
    const way = (f: number, u: number): [number, number] => {
      const rx = 8 + h1(f + 3) * 8,
        rz = 7 + h1(f + 5) * 7,
        w = (0.75 / (rx + rz)) * 2 * (h1(f + 9) < 0.5 ? 1 : -1),
        p = u * w + f * 1.7;
      return [
        (0.1 + 0.8 * h1(f * 7.7)) * MAP + Math.sin(p) * rx + Math.sin(p * 0.37 + f) * 5,
        (0.1 + 0.8 * h1(f * 3.1 + 20)) * MAP + Math.cos(p) * rz + Math.sin(p * 1.9) * 2.2,
      ];
    };
    for (let f = 0; f < many; f++) {
      const [cx, cz] = way(f, t);
      if (Math.abs(cx - T.x) + Math.abs(cz - T.z) > R) continue;
      const m = 6 + ((f * 5) % 8),
        dark = f % 3 === 0,
        base = Math.max(this.ground(cx, cz), SEA) + 4.6 + h1(f) * 2;
      for (let i = 0; i < m; i++) {
        // Each follows the path of the first with its own delay and its own distance: the line bends in the turns.
        const row = Math.ceil(i / 2) * 0.5,
          [x, z] = way(f, t - row),
          [X, Z] = way(f, t - row + 0.25),
          [E, G] = way(f, t - row + 0.9),
          a = Math.atan2(X - x, Z - z),
          bank = turned(Math.atan2(E - X, G - Z) - a),
          side = (i % 2 ? 1 : -1) * row * 0.62 + Math.sin(t * 0.5 + i * 2.1 + f) * 0.12;
        this.draw(
          'bird',
          x + Math.cos(a) * side,
          base + Math.sin(t * 0.7 + i * 1.3) * 0.12 + row * 0.08,
          z - Math.sin(a) * side,
          a,
          small,
          1,
          dark ? 0x39424a + i * 257 : tint(f * 40 + i, 0.1),
          -bank * 0.7,
        );
      }
    }
    for (const b of S.buildings.values()) {
      if ((b.type !== 'port' && b.type !== 'dump') || b.st) continue;
      const X = b.x + b.n / 2,
        Z = b.y + b.n / 2;
      if (Math.abs(X - T.x) + Math.abs(Z - T.z) > R) continue;
      for (let i = 0; i < 6; i++) {
        const r = 0.7 + h1(b.id + i) * 1.8,
          w = (0.42 / r) * (i % 2 ? 1 : -1),
          p = t * w + i * 1.9;
        this.draw(
          'gull',
          X + Math.sin(p) * r + Math.sin(t * 0.11 + i) * 0.6,
          this.ground(X, Z) + 1.1 + h1(i + b.id * 3) * 1.1 + Math.sin(t * 0.4 + i * 2) * 0.2,
          Z + Math.cos(p) * r * 0.8,
          Math.atan2(Math.cos(p) * w, -Math.sin(p) * w * 0.8),
          small,
          1,
          tint(b.id + i, 0.05),
          w > 0 ? -0.35 : 0.35,
        );
      }
    }
  }
  /** Dogs, pigeons of the squares, cattle in their paddock, and the farmer at work. */
  private town(t: number, night: number) {
    const Z = this.v.zoom,
      T = this.v.target,
      big = Math.max(1, Math.min(1.7, Z / 13)),
      live = this.v.beat > 0,
      L = this.leads;
    for (let i = 0; i < L.length; i += 5) {
      const id = L[i + 3];
      this.draw(
        'dog',
        L[i],
        this.ground(L[i], L[i + 1]) + 0.02,
        L[i + 1],
        L[i + 2],
        L[i + 4] * 1.25,
        live ? GAIT.walk : GAIT.stand,
        [0xc98f5a, 0x3b3430, 0xefe6d8, 0x8a6a4a, 0xb8b2a8][id % 5] + (id % 7),
      );
    }
    for (const b of S.buildings.values()) {
      if (b.st || Math.abs(b.x - T.x) + Math.abs(b.y - T.z) > Z * 1.7 + 5) continue;
      if (b.type === 'park' || b.type === 'hall' || b.type === 'market') this.square(b, t, big, night, live);
      if (b.type === 'farm' && b.n > 3) this.farm(b, t, night, big, live);
    }
  }
  private square(
    b: { id: number; x: number; y: number; n: number; type: string },
    t: number,
    big: number,
    night: number,
    live: boolean,
  ) {
    const k = b.n,
      X = b.x + k / 2,
      Z = b.y + k / 2,
      y = this.v.yBase(b.x, b.y, k) + 0.025;
    if (b.type === 'park' && night < 0.7) {
      const p = stroll(b.id * 11 + 5, t, 3.4 + h1(b.id) * 2, 0.33, 0.33, 0.4);
      this.draw(
        'dog',
        X + p.x,
        y,
        Z + p.z,
        p.a,
        1.25 * big,
        p.on && live ? GAIT.run : GAIT.stand,
        [0xc98f5a, 0x3b3430, 0xefe6d8, 0x8a6a4a][b.id % 4] + (b.id % 9),
      );
    }
    if (night > 0.6) return;
    // They peck about, and all leave together when somebody comes too close.
    const gone = t - (this.scare.get(b.id) ?? -99),
      fly = gone < 9;
    if (!fly && this.fear(X, Z, k / 2 + 0.05)) this.scare.set(b.id, t);
    for (let i = 0; i < 5; i++) {
      const id = b.id * 9 + i,
        p = stroll(id, t, 5 + h1(id) * 5, 0.16, 0.16, 0.07),
        ox = (h1(b.id + 2) - 0.5) * k * 0.5,
        oz = k / 2 - 0.2;
      if (fly) {
        const u = gone / 9,
          r = Math.sin(u * Math.PI) * (0.9 + h1(id) * 0.6),
          q = u * 9 + i * 0.35;
        this.draw(
          'bird',
          X + ox + p.x + Math.sin(q) * r,
          y + Math.sin(u * Math.PI) ** 0.7 * (1.1 + h1(id + 1) * 0.5) + 0.01,
          Z + oz + p.z + (Math.cos(q) - 1) * r,
          q + Math.PI / 2,
          0.62 * big,
          1,
          0x8d95a3 + i * 259,
          -0.3,
        );
      } else
        this.draw(
          'pigeon',
          X + ox + p.x,
          y,
          Z + oz + p.z,
          p.a,
          0.62 * big,
          p.on && live ? GAIT.walk : GAIT.stand,
          0x8d95a3 + i * 259,
        );
    }
  }
  private farm(
    b: { id: number; x: number; y: number; n: number; v: number; on: boolean | 0 | 1; type: string },
    t: number,
    night: number,
    big: number,
    live: boolean,
  ) {
    const rot = this.v.facing(b as never),
      c = Math.cos(rot),
      s = Math.sin(rot),
      X = b.x + b.n / 2,
      Z = b.y + b.n / 2,
      y = this.v.yBase(b.x, b.y, b.n) + 0.024,
      plots = paddocks(b.v, b.n),
      size = Math.min(1.3, big);
    let ploughed = false;
    plots.forEach(([u, w, W, D, kind], q) => {
      if (kind === 5 && night < 0.85) {
        const k = (['cow', 'sheep', 'pig'] as const)[(b.id + q) % 3],
          m = Math.min(k === 'cow' ? 7 : 11, Math.round(W * D * (k === 'cow' ? 1.5 : 2.4)));
        for (let i = 0; i < m; i++) {
          const id = b.id * 40 + q * 13 + i,
            p = stroll(id, t, 22 + h1(id) * 26, W / 2 - 0.24, D / 2 - 0.24, 0.055);
          this.draw(
            k,
            X + (u + p.x) * c + (w + p.z) * s,
            y,
            Z - (u + p.x) * s + (w + p.z) * c,
            p.a + rot,
            (0.9 + h1(id + 1) * 0.2) * size,
            p.on && live ? GAIT.walk : GAIT.stand,
            k === 'cow' && b.id % 2 ? 0xc98f62 + i * 257 : tint(id, 0.08),
          );
        }
      }
      // One field at a time, in working hours: up a furrow, a half-turn on the headland, down another.
      if (kind < 4 && !ploughed && b.on && night < 0.55 && !/storm|snow|hail/.test(S.weather.kind)) {
        ploughed = true;
        const at = furrow(W - 0.5, D - 0.5, t * 0.17 + h1(b.id) * 40),
          x = u + at[0],
          z = w + at[1];
        this.draw('tractor', X + x * c + z * s, y, Z - x * s + z * c, at[2] + rot, 1.05, 1, 0xffffff);
      }
    });
  }
}
