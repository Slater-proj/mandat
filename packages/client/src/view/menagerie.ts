import { aside } from './squares.ts';
/**
 * Everything alive that is not a person: herds, birds, dogs, cattle, and the tractor among them. Each animal has its own
 * life on the map: it feeds, looks up, walks to another spot, runs away from people, and never slides or spins. All of
 * it belongs to the ground: moving the camera moves nobody.
 */

import { ANIMALS, type Animal, BAND, idx, inMap, isGreen, MAP, WATER, type WildDTO, wariness } from '@mandat/shared';
import { S } from '../state.ts';
import { LENGTHS, lifelike, tint } from './beasts.ts';
import { paddocks } from './estates.ts';
import { FOLK, furrow, GAIT, stroll, turned } from './gaits.ts';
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
  /** 0 on its feet, 1 lying down. */
  low: number;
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
  horse: [0.16, 1.25, 2.2],
  chamois: [0.13, 0.95, 3.4],
  lynx: [0.18, 0.95, 3.6],
  duck: [0.05, 0.28, 0.7],
  squirrel: [0.12, 0.6, 0.9],
};
/** How far the body sinks when the animal lies down: the length of its folded legs. */
const LIE: Partial<Record<Animal, number>> = {
  deer: 0.085,
  boar: 0.036,
  fox: 0.036,
  wolf: 0.052,
  bear: 0.06,
  chamois: 0.062,
  lynx: 0.05,
  goose: 0.026,
  duck: 0.012,
};
/** Those who hunt or feed at night sleep through the day. */
const OWLS = new Set<Animal>(['wolf', 'fox', 'lynx', 'boar']);
/** Males that settle it head against head. */
const FIGHT = new Set<Animal>(['deer', 'chamois', 'horse', 'boar']);
/** Seconds of a duel or of a courtship, then of peace. */
const DUEL = 14,
  PEACE = 26;
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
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
  'horse',
  'chamois',
  'lynx',
  'duck',
  'squirrel',
  'butterfly',
  'firefly',
  'salmon',
  'dog',
  'basset',
  'cat',
  'goat',
  'hen',
  'bird',
  'gull',
  'pigeon',
  'cow',
  'sheep',
  'pig',
  'tractor',
] as const;
/** Coats of dogs, cats and hens, as white takes them. */
const DOGS = [0xc98f5a, 0x3b3430, 0xefe6d8, 0x8a6a4a, 0xb8b2a8, 0x6b4a34, 0xd9b07a],
  CATS = [0x3a3634, 0xd08a45, 0x8f8a84, 0xf0ebe2, 0x6f5a48],
  HENS = [0xb5672f, 0xf3efe6, 0x4a3a34, 0xd9a55a],
  /** Bay, chestnut, dark bay, brown, nearly black. */
  HORSES = [0xffffff, 0xffe2c2, 0xb8a89c, 0x8e8078, 0x57504c, 0xe8dccf],
  GOATS = [0xf0ebe0, 0x8a6a4c, 0x5a4a40, 0xc9b190];
/** The dog of somebody: its model, its size and its coat, for life. */
const breed = (id: number): ['dog' | 'basset', number, number] => [
  id % 3 === 1 ? 'basset' : 'dog',
  // From the terrier to the great dane.
  id % 3 === 1 ? 0.8 + h1(id * 3.3) * 0.35 : 0.72 + h1(id * 3.3) * 0.55,
  DOGS[Math.floor(h1(id * 7.1) * DOGS.length)] + (id % 7),
];
export class Menagerie {
  private pack = new Map<number, Beast>();
  /** People and vehicles animals keep away from: x, z, x, z... */
  private fears: number[] = [];
  /** Hunters abroad: x, z, x, z... Their prey runs from them as it does from people. */
  private fangs: number[] = [];
  private night = 0;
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
    who = -1,
  ) {
    // On the ground among the houses, animals go around what is built, or stay out of the picture.
    if (this.v.zoom < 40 && y - this.v.yAt(x, z) < 0.12) {
      const p = this.v.walls.aside(x, z, 0.03, 0.3);
      if (!p) return;
      [x, z] = p;
    }
    this.o.put(k, this.n[k]++, x, y, z, a, s, c, 0, rz, gait, who);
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
    this.night = night;
    this.fangs.length = 0;
    if (near)
      for (const h of S.wild.herds) {
        if (!ANIMALS[h.k].prey.length || h.s) continue;
        const b = this.pack.get(h.i * 64);
        if (b) this.fangs.push(b.x, b.z);
      }
    if (near) for (const h of S.wild.herds) if (h.s === 0 && h.k !== 'salmon') this.herd(h, t, dt);
    if (this.pack.size > 60) for (const [k, b] of this.pack) if (t - b.seen > 4) this.pack.delete(k);
    this.sky(t, night);
    if (Z < 40) this.town(t, night);
    if (Z < 26) this.meadow(t, night);
    this.leads.length = 0;
    for (const k of KEYS) if (!/Up$|salmon/.test(k)) this.o.done(k, this.n[k]);
  }
  /** Nearest person within `r`, if any. */
  private fear(x: number, z: number, r: number, l = this.fears): [number, number] | null {
    let best = r * r,
      at: [number, number] | null = null;
    for (let i = 0; i < l.length; i += 2) {
      const d = (l[i] - x) ** 2 + (l[i + 1] - z) ** 2;
      if (d < best) {
        best = d;
        at = [l[i], l[i + 1]];
      }
    }
    return at;
  }
  /** Where an animal can stand: no water, no roof; roads are only crossed in a hurry. */
  private free(x: number, z: number, hurry: boolean, swims = false) {
    const X = Math.floor(x),
      Y = Math.floor(z);
    if (!inMap(X, Y)) return false;
    const i = idx(X, Y);
    if (S.h[i] < WATER) return swims;
    return !S.at[i] && (hurry || !S.road[i]);
  }
  private herd(h: Herd, t: number, dt: number) {
    const Z = this.v.zoom,
      T = this.v.target;
    if (Math.abs(h.x - T.x) + Math.abs(h.y - T.z) > Z * 1.9 + 8) return;
    const [walk, run, calm] = PACES[h.k],
      // Learned from guns, forgotten with quiet years.
      shy = calm * wariness(h.f),
      room = 0.7 + Math.sqrt(h.n) * 0.42,
      // Their real size up close; from afar they grow, or nobody would ever see a deer.
      big = lifelike(h.k) * Math.max(1, Math.min(2.4, Z / 9)),
      swims = h.k === 'duck',
      hunted = !ANIMALS[h.k].prey.length,
      old = Math.max(1, h.n - h.c),
      // The season of courtship: every so often two of them step aside, to fight or to dance.
      u = (t + h1(h.i) * 40) % (DUEL + PEACE),
      woo = ANIMALS[h.k].woo === this.season() && h.n - h.c > 1 && u < DUEL,
      sleeps = OWLS.has(h.k) ? this.night < 0.25 : this.night > 0.6;
    // The young come last in the loop, so that their mother has already moved.
    for (let q = 0; q < h.n; q++) {
      const i = (q + h.c) % h.n;
      const id = h.i * 64 + i;
      let b = this.pack.get(id);
      if (!b || Math.hypot(b.x - h.x, b.z - h.y) > 16) {
        const a = i * 2.4 + h.i,
          r = 0.2 + Math.sqrt(i) * 0.36,
          x = h.x + Math.sin(a) * r,
          z = h.y + Math.cos(a) * r;
        if (!this.free(x, z, false, swims)) continue;
        b = { x, z, a: h1(id) * 6.28, tx: x, tz: z, mode: 0, until: t + h1(id + 5) * 9, born: t, seen: t, low: 0 };
        this.pack.set(id, b);
      }
      b.seen = t;
      const away = Math.hypot(h.x - b.x, h.y - b.z),
        man = shy ? (this.fear(b.x, b.z, shy) ?? (hunted ? this.fear(b.x, b.z, 2.6, this.fangs) : null)) : null,
        mum = i < h.c ? this.pack.get(h.i * 64 + h.c + (i % old)) : undefined,
        mate =
          woo && !man && (i === h.c || i === h.c + 1)
            ? this.pack.get(h.i * 64 + (i === h.c ? h.c + 1 : h.c))
            : undefined;
      if (man && (b.mode !== 2 || t > b.until)) {
        // Straight away from people, each at a slightly different angle.
        for (const swing of [0, 0.7, -0.7, 1.5, -1.5]) {
          const a = Math.atan2(b.x - man[0], b.z - man[1]) + (h1(id + t) - 0.5) * 0.7 + swing,
            far = shy + 1 + h1(id + 2) * 2;
          b.tx = b.x + Math.sin(a) * far;
          b.tz = b.z + Math.cos(a) * far;
          if (this.free(b.tx, b.tz, true, swims)) break;
        }
        b.mode = 2;
        b.until = t + 3;
      } else if (mate) {
        this.pair(h, b, mate, i === h.c, u, t);
      } else if (mum) {
        // The young trot behind their mother, one after the other.
        const file = 0.13 + Math.floor(i / old) * (swims ? 0.07 : 0.11),
          side = swims ? 0 : ((i % 2) - 0.5) * 0.1;
        b.tx = mum.x - Math.sin(mum.a) * file + Math.cos(mum.a) * side;
        b.tz = mum.z - Math.cos(mum.a) * file - Math.sin(mum.a) * side;
        const late = Math.hypot(b.tx - b.x, b.tz - b.z);
        b.mode = late > 0.45 ? 2 : late > 0.06 ? 1 : 0;
        b.until = t + 1;
      } else if (b.mode === 0 ? t > b.until : Math.hypot(b.tx - b.x, b.tz - b.z) < 0.08 || t > b.until + 14) {
        // Arrived: feeds for a while. Rested: another spot near the herd, or a trot to catch up with it.
        if (b.mode && away < room * 1.8) {
          b.mode = 0;
          b.until = t + (sleeps ? 20 : 4) + h1(id + Math.floor(t)) * 12;
        } else {
          for (let k = 0; k < 4; k++) {
            const a = h1(id + t * 3 + k) * 6.28,
              r = Math.sqrt(h1(id + t + k * 7)) * room;
            b.tx = h.x + Math.sin(a) * r;
            b.tz = h.y + Math.cos(a) * r;
            if (this.free(b.tx, b.tz, false, swims)) break;
          }
          b.mode = away > room * 2.5 ? 2 : 1;
          b.until = t;
        }
      }
      if (b.mode && dt) {
        const want = turned(Math.atan2(b.tx - b.x, b.tz - b.z) - b.a);
        b.a += Math.max(-1, Math.min(1, want * 2)) * Math.min(1, dt * (b.mode === 2 ? 6 : 3));
        // It goes where it looks: no crab walk. Left behind by its herd, it makes up the distance on the clock of the town.
        const late = b.mode === 2 && !man && away > room * 1.8 ? this.v.roam / Math.max(1, this.v.beat) : 1,
          // Never past the spot it is going to, or it would circle around it.
          v = Math.min(
            (b.mode === 2 ? run : walk) * late * Math.max(0.15, Math.cos(want)) * dt,
            Math.max(0.02, Math.hypot(b.tx - b.x, b.tz - b.z)),
          ),
          x = b.x + Math.sin(b.a) * v,
          z = b.z + Math.cos(b.a) * v;
        if (this.free(x, z, b.mode === 2, swims) || !this.free(b.x, b.z, true, swims)) [b.x, b.z] = [x, z];
        else {
          b.mode = 0;
          b.until = t + 0.6;
        }
      }
      const moving = b.mode && this.v.beat,
        hops = h.k === 'rabbit' || h.k === 'squirrel',
        hop = hops && moving ? Math.abs(Math.sin(t * 6 + i)) * (h.k === 'rabbit' ? 0.045 : 0.03) : 0,
        size = (0.85 + h1(id + 3) * 0.35) * (i < h.c ? 0.6 : 1) * big * Math.min(1, (t - b.born) * 1.5 + 0.05),
        ground = this.v.yAt(b.x, b.z),
        afloat = swims && ground < SEA;
      // Asleep, they lie in the grass; some keep watch.
      const down = sleeps && !b.mode && h1(id + 9) < 0.8 ? 1 : 0;
      b.low += (down - b.low) * Math.min(1, dt * 1.6);
      this.draw(
        h.k as 'deer',
        b.x,
        (afloat ? SEA - 0.012 * size + Math.sin(t * 1.4 + id) * 0.003 : ground) + hop - b.low * (LIE[h.k] ?? 0) * size,
        b.z,
        b.a,
        size,
        !moving || afloat ? GAIT.stand : b.mode === 2 ? GAIT.run : GAIT.walk,
        // Horses come in every coat, each its own for life.
        tint(id, 0.16, h.k === 'horse' ? HORSES[Math.floor(h1(id * 5.7) * HORSES.length)] : 0xffffff),
        0,
        id,
      );
    }
  }
  private season = () => Math.floor(S.sky[1]) % 4;
  /** Two of them face to face: rivals step back and charge, lovers turn around each other. */
  private pair(h: Herd, b: Beast, o: Beast, first: boolean, u: number, t: number) {
    const mx = (b.x + o.x) / 2,
      mz = (b.z + o.z) / 2;
    if (Math.hypot(o.x - b.x, o.z - b.z) > 1.4) {
      // Too far apart: they come together first.
      [b.tx, b.tz, b.mode, b.until] = [mx, mz, 1, t + 2];
      return;
    }
    // Half a body each, and the width of a hand.
    const reach = LENGTHS[h.k][1] * 0.045 * Math.max(1, Math.min(2.4, this.v.zoom / 9)),
      axis = h1(h.i + 7) * 6.28 + (FIGHT.has(h.k) ? 0 : u * 0.9) + (first ? 0 : Math.PI),
      charge = FIGHT.has(h.k) ? Math.max(0, Math.sin(u * 1.7)) * 0.34 : 0,
      x = mx + Math.sin(axis) * (reach + charge),
      z = mz + Math.cos(axis) * (reach + charge);
    if (!this.free(x, z, true, h.k === 'duck')) return;
    // Heads towards each other, whatever way the feet go: that is why this one moves by itself.
    b.x += (x - b.x) * 0.12;
    b.z += (z - b.z) * 0.12;
    b.a += turned(axis + Math.PI - b.a) * 0.12;
    [b.tx, b.tz, b.mode, b.until] = [b.x, b.z, 0, t + 0.4];
  }
  /** Small lives of the meadows: butterflies by day, fireflies on summer nights. */
  private meadow(t: number, night: number) {
    const s = this.season();
    if ((s !== 1 && s !== 2) || /rain|storm|hail|snow/.test(S.weather.kind)) return;
    const T = this.v.target,
      day = night < 0.3,
      R = Math.min(9, Math.ceil(this.v.zoom * 0.7)),
      big = Math.max(1, Math.min(2, this.v.zoom / 9));
    if (!day && (night < 0.55 || s !== 2)) return;
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const X = Math.floor(T.x) + dx,
          Z = Math.floor(T.z) + dz;
        if (!this.free(X, Z, false) || !inMap(X, Z)) continue;
        const i = idx(X, Z),
          here = h1(i * 1.7);
        if (day ? here > 0.16 : here > (S.tree[i] ? 0.5 : 0.14)) continue;
        for (let k = 0; k < (day ? 1 : 2); k++) {
          const q = i + k * 0.37,
            p = t * (day ? 0.5 : 0.16) + h1(q) * 50,
            x = X + 0.5 + Math.sin(p) * 0.45 + Math.sin(p * 2.7) * 0.14,
            z = Z + 0.5 + Math.cos(p * 0.83) * 0.45,
            y = this.v.yAt(x, z);
          if (day)
            this.draw(
              'butterfly',
              x,
              y + 0.09 + Math.sin(p * 5.1) * 0.03 + Math.sin(p * 1.3) * 0.05,
              z,
              Math.atan2(Math.cos(p) * 0.45, -Math.sin(p * 0.83) * 0.37),
              big * 1.2,
              1,
              [0xfff3d8, 0xf0b23a, 0xd9622b, 0x7aa5dd, 0xf7f7f2, 0xe9d44a][(h1(q + 4) * 6) | 0],
            );
          else {
            const glow = Math.max(0, Math.sin(t * 1.3 + h1(q + 2) * 40)) ** 3;
            if (glow > 0.03)
              this.draw('firefly', x, y + 0.1 + Math.sin(p * 2.3) * 0.06, z, 0, big * (0.35 + glow * 0.6), 1, 0xd8ff6a);
          }
        }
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
  /** Flocks watched over this picture: number of the dog, x, z. Filled by outdoors.ts. */
  readonly flocks: number[] = [];
  /** A large white dog that never goes far from its sheep. */
  private guard(id: number, x: number, z: number, t: number) {
    const p = stroll(id * 3 + 1, t, 9, 0.9, 0.6, 0.16),
      X = x + p.x,
      Z = z + p.z;
    if (!this.free(X, Z, true)) return;
    this.draw(
      'dog',
      X,
      this.v.yAt(X, Z),
      Z,
      p.a,
      lifelike('dog') * 1.35 * this.v.larger,
      p.on && this.v.beat ? GAIT.walk : GAIT.stand,
      0xf4efe4 - (id % 3),
      0,
      id * 4 + 1,
    );
  }
  /** Dogs, pigeons of the squares, cattle in their paddock, and the farmer at work. */
  private town(t: number, night: number) {
    const Z = this.v.zoom,
      T = this.v.target,
      big = this.v.larger * FOLK * 1.15,
      live = this.v.beat > 0,
      L = this.leads;
    for (let i = 0; i < L.length; i += 5) {
      const id = L[i + 3];
      const [k, size, coat] = breed(id);
      this.draw(
        k,
        L[i],
        this.ground(L[i], L[i + 1]) + 0.02,
        L[i + 1],
        L[i + 2],
        L[i + 4] * lifelike(k) * size * this.v.larger,
        live ? GAIT.walk : GAIT.stand,
        coat,
        0,
        id * 4 + 2,
      );
    }
    for (let i = 0; i < this.flocks.length; i += 3)
      this.guard(this.flocks[i], this.flocks[i + 1], this.flocks[i + 2], t);
    this.flocks.length = 0;
    for (const b of S.buildings.values()) {
      if (b.st || Math.abs(b.x - T.x) + Math.abs(b.y - T.z) > Z * 1.7 + 5) continue;
      if (isGreen(b.type) || b.type === 'hall' || b.type === 'market') this.square(b, t, big, night, live);
      if (b.type === 'farm' && b.n > 3) this.farm(b, t, night, live);
      // One house in five has a cat, out at dawn and at dusk rather than at noon.
      if (b.type === 'res' && b.lv === 1 && Z < 18 && h1(b.id * 5.3) < 0.2 && night > 0.02 + h1(b.id) * 0.1) {
        const p = stroll(b.id * 17 + 3, t, 16 + h1(b.id) * 20, b.n * 0.42, 0.05, 0.05);
        this.draw(
          'cat',
          ...this.front(b, p.x, p.z),
          p.a,
          lifelike('cat') * this.v.larger,
          p.on && live ? GAIT.walk : GAIT.stand,
          CATS[Math.floor(h1(b.id * 9.7) * CATS.length)] + (b.id % 5),
          0,
          b.id,
        );
      }
    }
  }
  /** A place just inside the fence of a plot, on the side of the street. */
  private front(b: { x: number; y: number; n: number }, x: number, z: number): [number, number, number] {
    const rot = this.v.facing(b as never),
      [c, s] = [Math.cos(rot), Math.sin(rot)],
      w = b.n / 2 - 0.07 + z;
    return [b.x + b.n / 2 + x * c + w * s, this.v.yBase(b.x, b.y, b.n) + 0.024, b.y + b.n / 2 - x * s + w * c];
  }
  private square(
    b: { id: number; x: number; y: number; n: number; type: string; look: number; v: number },
    t: number,
    big: number,
    night: number,
    live: boolean,
  ) {
    const k = b.n,
      X = b.x + k / 2,
      Z = b.y + k / 2,
      y = this.v.yBase(b.x, b.y, k) + 0.025;
    if (isGreen(b.type) && night < 0.7) {
      const w = k / 2 - BAND,
        p = stroll(b.id * 11 + 5, t, 3.4 + h1(b.id) * 2, w, w, 0.4);
      [p.x, p.z] = aside(b, p.x, p.z);
      const [kind, size, coat] = breed(b.id);
      this.draw(
        kind,
        X + p.x,
        y,
        Z + p.z,
        p.a,
        lifelike(kind) * size * this.v.larger,
        p.on && live ? GAIT.run : GAIT.stand,
        coat,
        0,
        b.id * 4 + 3,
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
          0,
          id,
        );
    }
  }
  private farm(
    b: { id: number; x: number; y: number; n: number; v: number; on: boolean | 0 | 1; type: string },
    t: number,
    night: number,
    live: boolean,
  ) {
    const rot = this.v.facing(b as never),
      c = Math.cos(rot),
      s = Math.sin(rot),
      X = b.x + b.n / 2,
      Z = b.y + b.n / 2,
      y = this.v.yBase(b.x, b.y, b.n) + 0.024,
      plots = paddocks(b.v, b.n),
      size = Math.min(1.6, Math.max(1, this.v.zoom / 14));
    let ploughed = false;
    plots.forEach(([u, w, W, D, kind], q) => {
      if (kind === 5 && night < 0.85) {
        const k = (['cow', 'sheep', 'pig', 'goat'] as const)[(b.id + q) % 4],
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
            (0.9 + h1(id + 1) * 0.2) * size * lifelike(k),
            p.on && live ? GAIT.walk : GAIT.stand,
            k === 'goat' ? GOATS[id % 4] : k === 'cow' && b.id % 2 ? 0xc98f62 + i * 257 : tint(id, 0.08),
            0,
            id,
          );
        }
        // Hens scratch about in a corner of the meadow, close to one another.
        if (night < 0.4 && this.v.zoom < 26)
          for (let i = 0; i < 7; i++) {
            const id = b.id * 60 + q * 17 + i,
              p = stroll(id, t, 4 + h1(id) * 6, 0.3, 0.22, 0.06),
              [hx, hz] = [u + W / 2 - 0.55 + p.x, w + D / 2 - 0.45 + p.z];
            this.draw(
              'hen',
              X + hx * c + hz * s,
              y,
              Z - hx * s + hz * c,
              p.a + rot,
              size * lifelike('hen'),
              p.on && live ? GAIT.walk : GAIT.stand,
              HENS[id % HENS.length],
              0,
              id,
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
