/**
 * Earth, stones and water of a building site, at the scale of a bucket. Pure calculation: no drawing, no network, so
 * that tests can weigh it. The rule behind everything: earth is moved, never made. What leaves the ground is in the
 * bucket, in the air, or further on.
 */

import { clamp, GRAVITY, METRES } from './scale.ts';

/** Side of the site in map cells, and samples per cell: one every 25 cm. Water runs on a grid four times as coarse. */
export const SITE = 10;
export const FINE = 60;
export const NODES = SITE * FINE + 1;
export const COARSE = 4;
const PER = FINE / COARSE,
  POOL = SITE * PER + 1,
  D = 1 / FINE,
  /** Surface of one sample. */
  AREA = D * D;
/** Height of the middle of a stone at rest, as a share of its radius: it sits in its own dent. */
const REST = 0.55;
/** Thickness of the frozen crust: forty centimetres. */
const CRUST = 0.0286;
/** What earth is made of, from the top to the bottom. */
export interface Matter {
  /** Place on the scale of `Soil.tone`. */
  at: number;
  name: string;
  /** Slope of a heap, as rise over run. */
  repose: number;
  /** Slope at which untouched ground still stands, and cohesion in kPa: how high it stands upright. */
  stand: number;
  glue: number;
  /** More room it takes once dug. */
  swell: number;
  /** Force to cut it (kPa of the section torn off), and weight it bears (kPa). */
  cut: number;
  bear: number;
  /** What water does: strength lost once soaked, and how fast it lets water through (cells per second). */
  melt: number;
  drain: number;
  /** Kilos per cubic metre in place. */
  heavy: number;
}
export const MATTER: Matter[] = [
  {
    at: 0,
    name: 'Terre végétale',
    repose: 0.72,
    stand: 2.6,
    glue: 8,
    swell: 0.2,
    cut: 28,
    bear: 240,
    melt: 0.9,
    drain: 0.0012,
    heavy: 1500,
  },
  {
    at: 0.4,
    name: 'Argile',
    repose: 0.8,
    stand: 6,
    glue: 42,
    swell: 0.3,
    cut: 95,
    bear: 460,
    melt: 0.93,
    drain: 0.0003,
    heavy: 1850,
  },
  {
    at: 0.65,
    name: 'Sable',
    repose: 0.65,
    stand: 0.8,
    glue: 1.6,
    swell: 0.12,
    cut: 38,
    bear: 330,
    melt: 0.45,
    drain: 0.006,
    heavy: 1700,
  },
  {
    at: 0.85,
    name: 'Grave',
    repose: 0.8,
    stand: 1.5,
    glue: 5,
    swell: 0.15,
    cut: 110,
    bear: 700,
    melt: 0.25,
    drain: 0.008,
    heavy: 2000,
  },
  {
    at: 1,
    name: 'Roche',
    repose: 0.95,
    stand: 30,
    glue: 2500,
    swell: 0.5,
    cut: 1600,
    bear: 6000,
    melt: 0,
    drain: 0.0001,
    heavy: 2500,
  },
];
type Trait = Exclude<keyof Matter, 'at' | 'name'>;
/** Earth of any mixture has properties in between: read from a table, 256 steps from topsoil to rock. */
const table = (k: Trait) =>
  Float32Array.from({ length: 257 }, (_, i) => {
    const t = i / 256,
      n = Math.max(
        1,
        MATTER.findIndex((m) => m.at >= t),
      ),
      [a, b] = [MATTER[n - 1], MATTER[n]];
    return a[k] + ((b[k] - a[k]) * (t - a.at)) / (b.at - a.at);
  });
const T = {
  repose: table('repose'),
  stand: table('stand'),
  glue: table('glue'),
  swell: table('swell'),
  cut: table('cut'),
  bear: table('bear'),
  melt: table('melt'),
  drain: table('drain'),
  heavy: table('heavy'),
};
export const trait = (k: Trait, tone: number) => T[k][(clamp(tone, 0, 1) * 256) | 0];
/** Name of what one looks at. */
export const matter = (tone: number) =>
  MATTER.reduce((a, b) => (Math.abs(b.at - tone) < Math.abs(a.at - tone) ? b : a)).name;
/** 0 while the earth is only moist, 1 once it is soaked. */
const soaked = (w: number) => {
  const k = clamp((w - 0.45) / 0.45, 0, 1);
  return k * k * (3 - 2 * k);
};
/** Moist earth sticks together, that is how sand castles stand. */
const sticky = (w: number) => 1 + 0.55 * clamp(w * 3, 0, 1) * (1 - soaked(w));
const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
];
/** Slope of mud, below which nothing slides: most samples need no other look. */
const MUD = 0.2;

export interface Stone {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  /** Which way up it lies (quaternion), and how fast it turns around each axis. */
  q: [number, number, number, number];
  w: [number, number, number];
  /** In a bucket or on a lorry: whoever carries it says where it is. */
  held: boolean;
  /** A piece of tarmac, flat, rather than a rock. */
  slab?: boolean;
  /** A pallet of blocks waiting for the crane: it lies flat, and never rolls. */
  load?: boolean;
}
/** Earth in the air. */
export interface Clod {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  vol: number;
  /** Where it came from, see `tone`. */
  tone: number;
}
/** The bed of a lorry: whatever falls into it stays on board. */
export interface Bin {
  x: number;
  z: number;
  a: number;
  /** Half width, half length, height of the rim. */
  w: number;
  l: number;
  top: number;
  cap: number;
  hold: { load: number; tone: number };
  /** Stones on board, and their place on the bed. `open`: the bed is up, they slide out. */
  rocks: { s: Stone; x: number; z: number }[];
  open: boolean;
}
/** Something the picture and the sound should show: a stone that lands, a splash. */
export interface Knock {
  k: 'stone' | 'splash' | 'wall';
  x: number;
  z: number;
  size: number;
}
export interface SiteInit {
  /** Height of the ground at a point of the site, in the units of the picture. */
  ground: (x: number, z: number) => number;
  /** Ground that may not be dug: under buildings, land of others. By cell. Earth may still fall on it. */
  locked: (cx: number, cz: number) => boolean;
  /** Height of the tarmac, slabs or gravel laid on the ground at a point, or `BARE`. */
  deck?: (x: number, z: number) => number;
  /** Level of rivers and sea: also that of the water table. */
  sea: number;
  /** 0 dry, 1 soaked. */
  wet: number;
  /** 0 mild, 1 hard winter: the first handful of ground is like stone. */
  frost?: number;
  rnd: () => number;
  /** 0 deep earth of the plain, 1 rock just under the grass. */
  rocky?: number;
  /** Sand under the topsoil rather than clay: near the sea and the rivers. */
  sandy?: number;
}
/** Grass a mower went over. */
export const CUT = 64;
/** No surface laid here. */
export const BARE = -99;
/** Thickness of a street, down to its bed of gravel, and force that tears it (kPa): steel teeth do, a tyre does not. */
const SLAB = 0.0143,
  TAR = 420;
/** What lies on a street under repair: hot tarmac just spread, a track to grade, a bed ready for the roller, a new surface. */
export const COAT = { none: 0, hot: 1, rough: 2, graded: 3, done: 4 } as const;
/** Pressure a new surface needs, in kPa: only a drum that vibrates gives it. */
const FIRM = 240;
/** What the ground answers to a wheel. */
export interface Footing {
  /** How far it sank, in cells. */
  sunk: number;
  /** Force lost to the rut, per metre of width, in kN. */
  drag: number;
  /** Friction the ground gives, 0 to 1. */
  grip: number;
}

/** Side of a square of the site that wakes and sleeps as one, in samples. */
const TILE = 16,
  TILES = Math.ceil(NODES / TILE);
/** Neighbours looked at from each sample, once per pair, and their distance. */
const NEXT = [1, NODES, NODES + 1, NODES - 1],
  RUN = [D, D, D * Math.SQRT2, D * Math.SQRT2];

export class Soil {
  /** Height of the ground, and what it was on arrival. */
  readonly h = new Float32Array(NODES * NODES);
  readonly was = new Float32Array(NODES * NODES);
  /** Depth of loosened earth. */
  readonly loose = new Float32Array(NODES * NODES);
  /** Air between its clods: 0.25 means that it takes a quarter more room than in the ground. Weight drives it out. */
  readonly air = new Float32Array(NODES * NODES);
  /** Grass: 255 upright, half: laid flat, a quarter: cut short, 0: none left. */
  readonly grass = new Uint8Array(NODES * NODES);
  /** Depth at which clay (or sand), sand, gravel and rock begin. */
  private strata: Float32Array[] = [];
  /**
   * How deep the loose earth here came from: 0 dark topsoil, 0.4 clay, 0.65 sand, 0.85 gravel, 1 rock. It travels with every shovelful, so
   * that the heap beside a deep hole shows what was at the bottom.
   */
  readonly tone = new Float32Array(NODES * NODES);
  /** The same, for what the last `cut` took. */
  taken = 0;
  private frost: number;
  /** 0 dry, 1 soaked. */
  readonly wet = new Float32Array(NODES * NODES);
  /** 1: ground nobody digs, earth may lie on it. 2: the rim of the site, where the map goes on. */
  readonly fixed = new Uint8Array(NODES * NODES);
  /** 1: a street lies here. 2: it did, and was torn open. */
  readonly paved = new Uint8Array(NODES * NODES);
  /** Works on that street, see `COAT`. */
  readonly coat = new Uint8Array(NODES * NODES);
  /** 1 where a paver of this site laid that street. */
  readonly skin = new Uint8Array(NODES * NODES);
  /** Slabs of tarmac torn off since the last step of the picture. */
  torn = 0;
  /** Depth of water on the coarse grid, and its flow towards +x and +z. */
  readonly water = new Float32Array(POOL * POOL);
  private fx = new Float32Array(POOL * POOL);
  private fz = new Float32Array(POOL * POOL);
  /** Rivers and sea: they never run dry. */
  private bed = new Float32Array(POOL * POOL);
  private spring = new Uint8Array(POOL * POOL);
  readonly stones: Stone[] = [];
  readonly clods: Clod[] = [];
  readonly bins: Bin[] = [];
  readonly sea: number;
  /** Marks left by the machines: 0 none, 1 tracks, 2 tyres; and the way they went. */
  readonly print = new Uint8Array(NODES * NODES);
  readonly way = new Uint8Array(NODES * NODES);
  /** Natural unevenness: no two spots hold exactly the same slope, so that heaps crumble instead of melting. */
  private grit = new Float32Array(NODES * NODES);
  /** Spots where earth has just slid, for the picture. */
  readonly falls: [number, number][] = [];
  /** Part changed since the picture last asked: x0, z0, x1, z1. */
  private fresh = [0, 0, NODES - 1, NODES - 1];
  readonly knocks: Knock[] = [];
  /** Raised at every change of the ground: tells the picture to refresh. */
  version = 0;
  /** Squares of the site where earth may still move. The rest costs nothing. */
  private awake = new Uint8Array(TILES * TILES);
  private stir = new Uint8Array(TILES * TILES);
  private rnd: () => number;
  private dugSince = 0;

  constructor(q: SiteInit) {
    this.sea = q.sea;
    this.rnd = q.rnd;
    this.frost = q.frost ?? 0;
    for (let z = 0; z < NODES; z++)
      for (let x = 0; x < NODES; x++) {
        const i = z * NODES + x;
        const deck = q.deck?.(x * D, z * D) ?? BARE;
        this.h[i] = this.was[i] = deck > BARE ? deck : q.ground(x * D, z * D);
        this.wet[i] = q.wet;
        this.grit[i] =
          0.84 + 0.18 * (0.5 + 0.5 * Math.sin(x * 0.9 + Math.sin(z * 0.37) * 3) * Math.cos(z * 0.8)) + q.rnd() * 0.14;
        this.paved[i] = deck > BARE ? 1 : 0;
        // The rim is held in place: beyond it, the map goes on.
        this.fixed[i] =
          x < 4 || z < 4 || x > NODES - 5 || z > NODES - 5 ? 2 : this.guarded(q.locked, x * D, z * D) ? 1 : 0;
        this.grass[i] = this.paved[i] ? 0 : 255;
      }
    this.lay(q.rocky ?? 0.25, q.sandy ?? 0.3);
    for (let z = 0; z < POOL; z++)
      for (let x = 0; x < POOL; x++) {
        const depth = q.sea - this.h[(z * NODES + x) * COARSE];
        if (depth > 0.02) {
          this.water[z * POOL + x] = depth;
          this.spring[z * POOL + x] = 1;
        }
      }
    // From a head to a wheelbarrow, then a few real boulders of one to five tons.
    const field = (r: number) => {
      const [x, z] = [q.rnd() * SITE, q.rnd() * SITE];
      if (!this.hard(this.near(x, z))) this.stone(x, z, r);
    };
    for (let n = 0; n < 40; n++) field(0.0064 + q.rnd() ** 3 * 0.0157);
    for (let n = 0; n < 7; n++) field(0.0321 + q.rnd() * 0.025);
  }
  /** Layers are neither level nor even: each one swells and thins out across the site. */
  private lay(rocky: number, sandy: number) {
    const [a, b, c, d] = (this.strata = [0, 1, 2, 3].map(() => new Float32Array(NODES * NODES))),
      s = Array.from({ length: 6 }, () => this.rnd() * 6.28),
      wave = (x: number, z: number, k: number) =>
        0.5 +
        0.25 * Math.sin(x * 0.55 + s[k] + Math.sin(z * 0.31 + s[k + 1])) +
        0.25 * Math.sin(z * 0.7 + s[k + 2] + x * 0.23);
    for (let z = 0; z < NODES; z++)
      for (let x = 0; x < NODES; x++) {
        const i = z * NODES + x,
          X = x * D,
          Z = z * D,
          deep = 1 - rocky * 0.85;
        a[i] = (0.0129 + 0.0157 * wave(X, Z, 0)) * (1 - rocky * 0.5);
        b[i] = a[i] + 0.34 * wave(Z, X, 1) * deep * (1 - sandy);
        c[i] = b[i] + (0.0214 + 0.1714 * wave(X * 1.3, Z, 2)) * deep * (0.25 + sandy);
        d[i] = c[i] + (0.0286 + 0.2857 * wave(Z * 0.8, X, 3)) * deep;
      }
  }
  /** What lies in place at this depth below the grass, on the scale of `tone`. */
  stratum(i: number, depth: number) {
    const s = this.strata;
    if (depth <= s[0][i]) return 0;
    for (let k = 3; k >= 0; k--) {
      const by = depth - s[k][i];
      if (by <= 0) continue;
      const from = k ? MATTER[k].at : 0;
      // From one layer to the next in a hand's breadth.
      return from + (MATTER[k + 1].at - from) * Math.min(1, by * 60);
    }
    return 0;
  }
  private guarded(locked: SiteInit['locked'], x: number, z: number) {
    const m = 0.06;
    return (
      locked(Math.floor(x - m), Math.floor(z - m)) ||
      locked(Math.floor(x + m), Math.floor(z - m)) ||
      locked(Math.floor(x - m), Math.floor(z + m)) ||
      locked(Math.floor(x + m), Math.floor(z + m))
    );
  }
  /** Is this ground kept whole by what stands on it: a street, a house? */
  hard(i: number) {
    return this.fixed[i] > 0 || this.paved[i] === 1;
  }
  /**
   * Tears a street open around a sample: it breaks in slabs, along no straight line. Nothing is dug yet: what lay under
   * it can be from now on.
   */
  tear(i: number, r = 5) {
    const [X, Z] = [i % NODES, (i / NODES) | 0];
    let n = 0;
    for (let b = -r; b <= r; b++)
      for (let a = -r; a <= r; a++) {
        const j = i + b * NODES + a;
        if (X + a < 4 || Z + b < 4 || X + a > NODES - 5 || Z + b > NODES - 5) continue;
        if (this.paved[j] !== 1 || this.fixed[j]) continue;
        // Cracks run straight between two bends.
        if (
          Math.abs(a) + Math.abs(b) * 0.6 >
          r * (0.6 + 0.5 * this.grit[(((Z + b) >> 2) * NODES + ((X + a) >> 2)) | 0])
        )
          continue;
        this.paved[j] = 2;
        this.grass[j] = 0;
        n++;
      }
    if (!n) return;
    this.torn += n;
    this.knocks.push({ k: 'stone', x: X * D, z: Z * D, size: 0.5 });
    // A slab for every half square metre.
    this.chips += n * AREA;
    while (this.chips > 0.006) {
      this.chips -= 0.006;
      const s = this.stone(
        (X + (this.rnd() - 0.5) * r) * D,
        (Z + (this.rnd() - 0.5) * r) * D,
        0.0157 + this.rnd() * 0.0143,
      );
      if (s) s.slab = true;
    }
    this.wake(X, Z, r + 3);
  }
  private chips = 0;
  private stone(x: number, z: number, r: number) {
    if (this.stones.length >= 140) return null;
    const a = this.rnd() * 6.28,
      b = this.rnd() * 6.28,
      k = Math.sqrt(this.rnd());
    this.stones.push({
      x,
      y: this.y(x, z) + r * REST,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      r,
      q: [k * Math.sin(a), k * Math.cos(a), Math.sqrt(1 - k * k) * Math.sin(b), Math.sqrt(1 - k * k) * Math.cos(b)],
      w: [0, 0, 0],
      held: false,
    });
    return this.stones[this.stones.length - 1];
  }
  /** Loose earth or rubble lying here. */
  crumbs(x: number, z: number) {
    return this.loose[this.near(clamp(x, 0, SITE), clamp(z, 0, SITE))];
  }
  /** Nothing stands on these cells any more: their ground can be dug, once its slab is broken. */
  free(cell: (x: number, z: number) => boolean) {
    for (let z = 4; z < NODES - 4; z++)
      for (let x = 4; x < NODES - 4; x++)
        if (this.fixed[z * NODES + x] === 1 && cell(Math.floor(x * D), Math.floor(z * D)))
          this.fixed[z * NODES + x] = 0;
  }
  /** Share of each cell of the site where the street was torn open, row by row. */
  broken(): Float32Array {
    const out = new Float32Array(SITE * SITE);
    for (let i = 0; i < this.paved.length; i++) {
      const [x, z] = [Math.floor((i % NODES) * D), Math.floor(((i / NODES) | 0) * D)];
      if (this.paved[i] === 2 && x < SITE && z < SITE) out[z * SITE + x] += 1 / FINE ** 2;
    }
    return out;
  }
  /** Spreads hot tarmac, or opens a track to the grader, wherever `on` says so. Only what is paved can be resurfaced. */
  spread(kind: number, on: (x: number, z: number) => boolean) {
    for (let i = 0; i < this.coat.length; i++)
      if (this.paved[i] === 1 && !this.fixed[i] && on((i % NODES) * D, ((i / NODES) | 0) * D)) this.coat[i] = kind;
  }
  /**
   * The screed of a paver goes by: a mat of hot tarmac, `thick` cells high, over `wide` on each side of its middle. Its
   * top is flat at `top` (and leans by `cant` towards the left): hollows are filled, within reason, and a bump gets a
   * thinner mat. Returns the volume it took, at most `room`.
   */
  asphalt(
    x: number,
    z: number,
    dx: number,
    dz: number,
    wide: number,
    top: number,
    thick: number,
    room: number,
    cant = 0,
  ): number {
    const R = Math.ceil(wide * FINE) + 1,
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE);
    let vol = 0;
    for (let b = Math.max(1, Z - R); b <= Math.min(NODES - 2, Z + R); b++)
      for (let a = Math.max(1, X - R); a <= Math.min(NODES - 2, X + R); a++) {
        const i = b * NODES + a,
          ex = a * D - x,
          ez = b * D - z,
          left = ex * dz - ez * dx;
        if (this.fixed[i] || this.paved[i] === 1 || Math.abs(ex * dx + ez * dz) > D * 1.1 || Math.abs(left) > wide)
          continue;
        const to = clamp(top + left * cant, this.h[i] + thick * 0.35, this.h[i] + thick * 2.5),
          need = (to - this.h[i]) * AREA;
        if (vol + need > room) continue;
        vol += need;
        this.h[i] = to;
        this.loose[i] = this.air[i] = 0;
        this.paved[i] = this.skin[i] = 1;
        this.coat[i] = COAT.hot;
        this.grass[i] = this.print[i] = 0;
      }
    if (vol) this.wake(X, Z, R + 2);
    return vol;
  }
  /** Is there tarmac laid by hand here? */
  tarred(x: number, z: number): boolean {
    return (
      this.skin[clamp(Math.round(z * FINE), 0, NODES - 1) * NODES + clamp(Math.round(x * FINE), 0, NODES - 1)] === 1
    );
  }
  /** For each cell of the site: samples under repair, and share of them that is as good as new. */
  coated(): { all: Float32Array; done: Float32Array } {
    const all = new Float32Array(SITE * SITE),
      done = new Float32Array(SITE * SITE);
    for (let i = 0; i < this.coat.length; i++) {
      if (!this.coat[i] || this.skin[i]) continue;
      const [x, z] = [Math.floor((i % NODES) * D), Math.floor(((i / NODES) | 0) * D)];
      if (x >= SITE || z >= SITE) continue;
      all[z * SITE + x]++;
      if (this.coat[i] === COAT.done && this.paved[i] === 1) done[z * SITE + x]++;
    }
    for (let k = 0; k < all.length; k++) if (all[k]) done[k] /= all[k];
    return { all, done };
  }
  /** Share of each cell of the site where the grass was cut. */
  shorn(): Float32Array {
    const out = new Float32Array(SITE * SITE);
    for (let i = 0; i < this.grass.length; i++) {
      if (this.grass[i] !== CUT) continue;
      const [x, z] = [Math.floor((i % NODES) * D), Math.floor(((i / NODES) | 0) * D)];
      if (x < SITE && z < SITE) out[z * SITE + x] += 1 / FINE ** 2;
    }
    return out;
  }
  /** Tips `vol` of broken masonry on a square of side `n`, with the blocks that go with it, and lets it settle. */
  heap(x: number, z: number, n: number, vol: number) {
    const parts = Math.ceil(16 * n * n),
      at = (v: number) => v + 0.34 + this.rnd() * (n - 0.68);
    for (let k = 0; k < parts; k++) this.pour(at(x), at(z), vol / parts, 0.24, 0.84 + this.rnd() * 0.1);
    for (let k = 0; k < Math.min(34, 9 * n); k++) {
      const s = this.stone(at(x), at(z), 0.01 + this.rnd() ** 2 * 0.0214);
      if (s) s.slab = this.rnd() < 0.35;
    }
  }
  /** Loose matter lying on a square, in cubed cells, blocks included. */
  lying(x: number, z: number, n: number) {
    let v = 0;
    for (let b = Math.round(z * FINE); b < (z + n) * FINE; b++)
      for (let a = Math.round(x * FINE); a < (x + n) * FINE; a++) v += this.loose[b * NODES + a] * AREA;
    return v;
  }
  /** Earth taken out of a square since the site was opened, in cubed cells. */
  dugOut(x: number, z: number, n: number) {
    let v = 0;
    for (let b = Math.round(z * FINE); b < (z + n) * FINE; b++)
      for (let a = Math.round(x * FINE); a < (x + n) * FINE; a++)
        v += Math.max(0, this.was[b * NODES + a] - this.h[b * NODES + a]) * AREA;
    return v;
  }
  /** A pallet of blocks, a metre and twenty wide. */
  pallet(x: number, z: number) {
    const s = this.stone(x, z, 0.0429);
    if (s) Object.assign(s, { load: true, q: [0, 0, 0, 1] });
    return s;
  }
  /** Height of the ground between samples. */
  y(x: number, z: number) {
    return bilinear(this.h, NODES, x * FINE, z * FINE);
  }
  /** Depth of water above the ground. */
  depth(x: number, z: number) {
    return bilinear(this.water, POOL, x * PER, z * PER);
  }
  /** Height of the undisturbed ground below whatever was heaped there. */
  firm(x: number, z: number) {
    return this.y(x, z) - bilinear(this.loose, NODES, x * FINE, z * FINE);
  }
  /** Force needed to tear this ground, in kPa of the section cut `under` cells below its surface. */
  tough(x: number, z: number, under = 0.02) {
    const i = this.near(clamp(x, 0, SITE), clamp(z, 0, SITE)),
      low = Math.max(0, this.was[i] - this.h[i] + this.loose[i]),
      w = this.wet[i];
    if (this.paved[i] === 1 && under > this.loose[i]) return TAR;
    const // Crumbled earth offers a tenth of its strength; packed down, it gets it back.
      free = clamp(this.air[i] * 6, 0, 1) * clamp(this.loose[i] / Math.max(0.004, under), 0, 1),
      tone = free > 0.5 ? this.tone[i] : this.stratum(i, low + under * 0.5),
      ice = this.frost * Math.max(0, 1 - low / CRUST) * (1 - free);
    return T.cut[(tone * 256) | 0] * (1 - free * 0.88) * (1 - soaked(w) * T.melt[(tone * 256) | 0] * 0.7) + ice * 420;
  }
  private layer(i: number) {
    return this.stratum(i, Math.max(0, this.was[i] - this.h[i] + this.loose[i]));
  }
  private blend(i: number, vol: number, tone: number) {
    this.tone[i] += (tone - this.tone[i]) * Math.min(1, vol / (this.loose[i] + vol + 1e-6));
  }
  /** Puts down `bank` (thickness it had in the ground) of earth with `air` in it. Everything heaped goes through here. */
  private add(i: number, bank: number, tone: number, air: number) {
    const up = bank * (1 + air),
      solid = this.loose[i] / (1 + this.air[i]) + bank;
    this.blend(i, up, tone);
    this.loose[i] += up;
    this.h[i] += up;
    this.air[i] = solid > 1e-7 ? Math.max(0, this.loose[i] / solid - 1) : 0;
    if (up > 0.002) this.grass[i] = 0;
  }
  /** Kind of what `take` has just lifted. */
  private kind = 0;
  /** Lifts `deep` off a sample, crumbs first. Returns what that earth measured in the ground, its kind in `kind`. */
  private take(i: number, deep: number) {
    // What is held by a street or a house gives only the earth that lies on it.
    if (this.hard(i)) deep = Math.min(deep, this.loose[i]);
    const crumbs = Math.min(deep, this.loose[i]),
      rest = deep - crumbs,
      bank = crumbs / (1 + this.air[i]) + rest,
      below = rest > 0 ? this.stratum(i, Math.max(0, this.was[i] - this.h[i] + this.loose[i]) + rest * 0.5) : 0;
    this.kind = bank > 0 ? ((crumbs / (1 + this.air[i])) * this.tone[i] + rest * below) / bank : 0;
    this.h[i] -= deep;
    if (this.h[i] < this.sea) this.dry = false;
    this.loose[i] -= crumbs;
    if (rest > 0) this.tone[i] = below;
    if (this.loose[i] < 1e-6) this.loose[i] = this.air[i] = 0;
    this.print[i] = 0;
    if (deep > 0.002) this.grass[i] = 0;
    return bank;
  }
  /** Breaks ground in place to a depth of `deep`: a plough, a ripper, a breaker. It swells where it lies. */
  loosen(x: number, z: number, r: number, deep: number) {
    const R = Math.ceil(r * FINE),
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE);
    for (let b = Math.max(4, Z - R); b <= Math.min(NODES - 5, Z + R); b++)
      for (let a = Math.max(4, X - R); a <= Math.min(NODES - 5, X + R); a++) {
        const i = b * NODES + a,
          d = Math.hypot(a - X, b - Z) / (R + 0.5);
        if (d >= 1 || this.fixed[i]) continue;
        if (this.paved[i] === 1) {
          if (deep > 0.006 && d < 0.4) this.tear(i, 6);
          continue;
        }
        const want = deep * (1 - d * d);
        if (this.loose[i] >= want && this.air[i] > 0.1) continue;
        const bank = this.take(i, want),
          t = this.kind;
        this.add(i, bank, t, T.swell[(t * 256) | 0]);
      }
    this.wake(X, Z, R + 3);
  }
  /** Room a volume takes once dug, for one in the ground. */
  static bulk = (tone: number) => 1 + trait('swell', tone);
  /** Upward slope towards +x and +z, over about the width of a wheel. */
  slope(x: number, z: number, e = 0.06): [number, number] {
    return [(this.y(x + e, z) - this.y(x - e, z)) / (2 * e), (this.y(x, z + e) - this.y(x, z - e)) / (2 * e)];
  }
  /** Speed of the water at a node of the coarse grid. */
  stream(i: number): [number, number] {
    const d = Math.max(0.02, this.water[i]);
    return [this.fx[i] / d, this.fz[i] / d];
  }
  damp(x: number, z: number) {
    return bilinear(this.wet, NODES, x * FINE, z * FINE);
  }
  /** All the earth of the site, as it measured in the ground: digging swells it, rolling packs it, nothing makes it. */
  mass() {
    let s = 0;
    for (let i = 0; i < this.h.length; i++) s += this.solid(i);
    return s * AREA + this.clods.reduce((n, c) => n + c.vol, 0);
  }
  /** Height of the ground here once the air has gone out of it. */
  solid(i: number) {
    return this.h[i] - this.loose[i] + this.loose[i] / (1 + this.air[i]);
  }
  private wake(x: number, z: number, r: number, q = r) {
    const l = this.fresh,
      x0 = Math.max(1, x - r),
      z0 = Math.max(1, z - q),
      x1 = Math.min(NODES - 2, x + r),
      z1 = Math.min(NODES - 2, z + q);
    l[0] = Math.min(l[0], x0);
    l[1] = Math.min(l[1], z0);
    l[2] = Math.max(l[2], x1);
    l[3] = Math.max(l[3], z1);
    for (let b = (z0 / TILE) | 0; b <= ((z1 / TILE) | 0); b++)
      for (let a = (x0 / TILE) | 0; a <= ((x1 / TILE) | 0); a++) this.awake[b * TILES + a] = 1;
    this.version++;
  }
  /** Part of the site that changed since the last call, for the picture: x0, z0, x1, z1. */
  changed(): number[] | null {
    const f = this.fresh;
    this.fresh = [NODES, NODES, -1, -1];
    return f[2] < f[0] ? null : f;
  }
  /**
   * An edge passes under the ground: takes what stands above it, over `wide` on each side of the direction `dx, dz` and
   * `long` behind the lip. Returns the volume taken, as it measured in the ground, at most `room`. `teeth`: how deep they
   * score the bottom. `rise`: slope of the floor of the bucket behind the lip.
   * `cant`: slope of the lip itself towards the left.
   */
  cut(
    x: number,
    z: number,
    dx: number,
    dz: number,
    wide: number,
    long: number,
    lip: number,
    room: number,
    teeth = 0,
    rise = 0,
    cant = 0,
  ): number {
    if (room <= 0) return 0;
    const R = Math.ceil(Math.hypot(wide, long) * FINE) + 1,
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE),
      hit: number[] = [],
      deep: number[] = [];
    let want = 0,
      kind = 0;
    for (let b = Math.max(0, Z - R); b <= Math.min(NODES - 1, Z + R); b++)
      for (let a = Math.max(0, X - R); a <= Math.min(NODES - 1, X + R); a++) {
        const i = b * NODES + a,
          ex = a * D - x,
          ez = b * D - z,
          along = ex * dx + ez * dz,
          left = ex * dz - ez * dx,
          side = Math.abs(left),
          edge =
            lip +
            left * cant -
            Math.min(0, along) * rise +
            (teeth ? teeth * Math.abs(((side / 0.05 + 0.5) % 1) - 0.5) * 2 : 0);
        if (this.fixed[i] > 1 || along > D || along < -long || side > wide || this.h[i] <= edge) continue;
        if (this.paved[i] === 1 && this.h[i] - this.loose[i] - edge > SLAB * 0.2 && along > -0.03) this.tear(i);
        if (this.hard(i) && !this.loose[i]) continue;
        hit.push(i);
        deep.push(this.h[i] - edge);
        want += this.h[i] - edge;
      }
    if (!hit.length) return 0;
    const k = Math.min(1, room / (want * AREA));
    this.dug = [
      Math.min(this.dug[0], Math.max(0, X - R)),
      Math.min(this.dug[1], Math.max(0, Z - R)),
      Math.max(this.dug[2], Math.min(NODES - 1, X + R)),
      Math.max(this.dug[3], Math.min(NODES - 1, Z + R)),
    ];
    let got = 0;
    for (const [n, i] of hit.entries()) {
      const bank = this.take(i, deep[n] * k);
      got += bank;
      kind += bank * this.kind;
      // The edge leaves crumbs behind it.
      this.scuff(i, 0.0025);
    }
    this.wake(X, Z, R + 3);
    const vol = got * AREA;
    if (!vol) return 0;
    this.taken = kind / got;
    // Digging brings stones up, more of them in gravel.
    this.dugSince += vol * (0.3 + this.taken);
    if (this.dugSince > 0.002 && this.rnd() < 0.25) {
      this.dugSince = 0;
      this.stone(x + dx * 0.05, z + dz * 0.05, 0.0057 + this.rnd() ** 2 * 0.0143);
    }
    return vol;
  }
  /** Crumbles the skin of the ground, without moving it. */
  private scuff(i: number, deep: number) {
    if (this.hard(i)) return;
    const solid = this.loose[i] / (1 + this.air[i]) + deep;
    if (!this.loose[i]) this.tone[i] = this.layer(i);
    this.loose[i] += deep;
    this.air[i] = Math.max(0, this.loose[i] / solid - 1);
  }
  /**
   * A blade, or a full bucket, moves along `dx, dz`: what stands above its lip is not carried, it rolls ahead. The heap
   * that builds up is real earth: it slides aside, fills hollows and weighs on the machine. `tall`: height of the blade,
   * what stands higher passes over it.
   */
  shove(
    x: number,
    z: number,
    dx: number,
    dz: number,
    wide: number,
    long: number,
    lip: number,
    cant = 0,
    tall = 1,
  ): number {
    const R = Math.ceil(Math.hypot(wide, long + 0.12) * FINE) + 1,
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE),
      to: [number, number][] = [];
    let vol = 0,
      kind = 0,
      sum = 0;
    for (let b = Math.max(0, Z - R); b <= Math.min(NODES - 1, Z + R); b++)
      for (let a = Math.max(0, X - R); a <= Math.min(NODES - 1, X + R); a++) {
        const i = b * NODES + a,
          ex = a * D - x,
          ez = b * D - z,
          along = ex * dx + ez * dz,
          left = ex * dz - ez * dx,
          side = Math.abs(left);
        if (this.fixed[i] > 1 || side > wide || along < -long || along > 0.11) continue;
        if (along <= D * 0.75) {
          const take = Math.min(tall, this.h[i] - lip - left * cant);
          if (take <= 0) continue;
          // Dropped well below the tarmac, the edge peels it off.
          if (this.paved[i] === 1 && take - this.loose[i] > SLAB) this.tear(i, 7);
          const bank = this.take(i, take);
          vol += bank;
          kind += bank * this.kind;
          this.scuff(i, 0.002);
        } else {
          // The blade is hollow: earth rolls up in the middle and falls forward.
          const w = (0.13 - along) * (1.25 - (side / wide) ** 2) * this.grit[i];
          to.push([i, w]);
          sum += w;
        }
      }
    if (vol <= 0) return 0;
    if (!sum) {
      // A wall ahead: nowhere to go but around.
      this.pour(x + dx * 0.05, z + dz * 0.05, vol * AREA, 0.1, kind / vol);
      return vol * AREA;
    }
    const t = kind / vol,
      air = T.swell[(t * 256) | 0];
    for (const [i, w] of to) {
      this.add(i, (vol * w) / sum, t, air);
      this.print[i] = 0;
    }
    this.wake(X, Z, R + 3);
    return vol * AREA;
  }
  /** Earth standing in front of a blade, above its lip. */
  ahead(x: number, z: number, dx: number, dz: number, wide: number, lip: number, cant = 0) {
    let s = 0;
    const n = 9,
      far = 0.32;
    for (let k = 0; k < n; k++)
      for (let r = -n; r <= n; r++) {
        const f = ((k + 0.5) / n) * far,
          q = (r / n) * wide;
        s += Math.max(0, this.y(x + dx * f + dz * q, z + dz * f - dx * q) - lip - q * cant);
      }
    return (s / (n * (2 * n + 1))) * far * wide * 2;
  }
  /** Free stone whose surface is within `r` of a point. */
  near3(x: number, y: number, z: number, r: number): Stone | null {
    let best: Stone | null = null,
      d = r;
    for (const s of this.stones) {
      if (s.held) continue;
      const q = Math.hypot(s.x - x, s.y - y, s.z - z) - s.r;
      if (q < d) [best, d] = [s, q];
    }
    return best;
  }
  /** A block breaks in three: as much stone as before, in smaller pieces. */
  split(s: Stone) {
    if (s.r < 0.012) return;
    const r = s.r * Math.cbrt(1 / 3),
      from = this.stones.length;
    s.r = r;
    for (const k of [1, 2]) this.stone(s.x + Math.sin(k * 2.1 + s.x * 9) * r, s.z + Math.cos(k * 2.1 + s.x * 9) * r, r);
    for (const o of [s, ...this.stones.slice(from)]) o.y = Math.max(o.y, s.y);
    this.knocks.push({ k: 'stone', x: s.x, z: s.z, size: s.r * 16 });
  }
  /** Cuts the grass, `wide` on each side: a quarter of its height is left. */
  mow(x: number, z: number, dx: number, dz: number, wide: number) {
    const n = Math.round(wide * FINE);
    let some = 0;
    for (let q = -n; q <= n; q++)
      for (const b of [0, 0.5]) {
        const i = this.near(clamp(x + (dz * q + dx * b) * D, 0, SITE), clamp(z + (dz * b - dx * q) * D, 0, SITE));
        if (this.grass[i] <= CUT) continue;
        this.grass[i] = CUT;
        some++;
      }
    if (some) this.wake(Math.round(x * FINE), Math.round(z * FINE), n + 2);
    return some;
  }
  /** A blade runs level with a dirt track: ruts and bumps are gone, the bed is ready. True when it changed something. */
  grade(x: number, z: number, dx: number, dz: number, wide: number) {
    const n = Math.round(wide * FINE);
    let some = false;
    for (let q = -n; q <= n; q++)
      for (const b of [0, 0.5, 1]) {
        const i = this.near(clamp(x + (dz * q + dx * b) * D, 0, SITE), clamp(z + (dz * b - dx * q) * D, 0, SITE));
        if (this.coat[i] !== COAT.rough) continue;
        this.coat[i] = COAT.graded;
        some = true;
      }
    if (some) this.wake(Math.round(x * FINE), Math.round(z * FINE), n + 2);
    return some;
  }
  /** Puts loose earth down in a small mound, on whatever is there: a field, a street, a doorstep. */
  pour(x: number, z: number, vol: number, r = 0.1, tone = 0.15, air = trait('swell', tone)) {
    const R = Math.ceil(r * FINE),
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE),
      l: [number, number][] = [];
    let sum = 0;
    for (let q = R; !l.length && q < NODES; q *= 2)
      for (let b = Math.max(4, Z - q); b <= Math.min(NODES - 5, Z + q); b++)
        for (let a = Math.max(4, X - q); a <= Math.min(NODES - 5, X + q); a++) {
          const d = Math.hypot(a - X, b - Z) / (q + 0.5);
          if (d >= 1 || this.fixed[b * NODES + a] > 1) continue;
          const w = (1 - d * d) ** 2 * this.grit[b * NODES + a];
          l.push([b * NODES + a, w]);
          sum += w;
        }
    if (!sum) return;
    for (const [i, w] of l) {
      this.add(i, (vol * w) / sum / AREA, tone, air);
      this.print[i] = 0;
    }
    this.wake(X, Z, R + 3);
  }
  /**
   * A wheel or a track passes, `wide` on each side, with a weight of `kPa`: loose earth is packed, soft earth gives way
   * and rises along both edges, and the ground keeps the mark. `kind`: 1 track, 2 tyre. `spin`: how far the surface of
   * the wheel slipped, in cells: it digs itself in and throws earth behind.
   */
  press(x: number, z: number, dx: number, dz: number, kPa: number, wide = 0.035, kind = 2, spin = 0): Footing {
    this.weight = [x, z];
    const n = Math.max(1, Math.round(wide * FINE)),
      at = (q: number) => Math.round((z - dx * q * D) * FINE) * NODES + Math.round((x + dz * q * D) * FINE),
      u = at(-n - 1.6),
      v = at(n + 1.6),
      out: Footing = { sunk: 0, drag: 0, grip: 1 };
    if (!this.h[u] || !this.h[v]) return out;
    const way = Math.round((Math.atan2(dx, dz) / (Math.PI * 2) + 1) * 255) & 255,
      brim = Math.min(this.h[u], this.h[v]),
      a = !this.hard(u),
      b = !this.hard(v);
    let moved = false,
      grip = 0;
    for (let q = -n; q <= n; q++) {
      const i = at(q);
      if (this.fixed[i] > 1 || (this.hard(i) && this.loose[i] < 0.004)) {
        // Dirt from the site makes a street slippery.
        grip += (this.paved[i] === 1 ? 0.9 - this.wet[i] * 0.25 : 0.75) - Math.min(0.3, this.loose[i] * 60);
        continue;
      }
      const w = this.wet[i],
        s = soaked(w),
        crumbs = this.loose[i] > 0.004,
        t = ((crumbs ? this.tone[i] : this.layer(i)) * 256) | 0,
        soft = crumbs ? 1 / (1 + (this.air[i] / 0.09) ** 2) : 1,
        // The deeper the rut, the more earth holds the wheel.
        bear = T.bear[t] * soft * (1 - s * T.melt[t]) + Math.max(0, brim - this.h[i]) * METRES * 520 + this.frost * 900;
      grip +=
        (0.62 - s * 0.42 * T.melt[t] - (crumbs ? this.air[i] * 0.5 : 0)) * (this.frost > 0.5 && w > 0.4 ? 0.6 : 1);
      if (this.print[i] !== kind || this.way[i] !== way) moved = true;
      this.print[i] = kind;
      this.way[i] = way;
      this.grass[i] = Math.min(this.grass[i], kPa > 90 ? 110 : 128, spin > 0.004 ? 0 : 255);
      let give = this.squeeze(i, kPa);
      if (kPa > bear) {
        const by = Math.min(0.003, (kPa / bear - 1) * 0.0022);
        give += by;
        if (a || b) {
          const bank = this.take(i, by),
            k = this.kind;
          this.scuff(i, 0.001);
          if (a) this.add(u, b ? bank / 2 : bank, k, 0.08);
          if (b) this.add(v, a ? bank / 2 : bank, k, 0.08);
          this.print[i] = kind;
        }
      }
      if (spin > 0.004 && this.rnd() < 0.5) {
        // Cleats tear the ground and throw it behind.
        const deep = Math.min(0.004, spin * 0.12 * (0.3 + s + (crumbs ? 0.5 : 0))),
          bank = this.take(i, deep);
        this.spill(
          (i % NODES) * D - dx * 0.03,
          this.h[i] + 0.012,
          ((i / NODES) | 0) * D - dz * 0.03,
          -dx * (0.1 + this.rnd() * 0.25),
          -dz * (0.1 + this.rnd() * 0.25),
          bank * AREA,
          0.1 + this.rnd() * 0.18,
          this.kind,
        );
        this.scuff(i, 0.002);
        give += deep;
      }
      out.sunk += give;
      // Work done on the earth, given back as a force against the wheel.
      out.drag += kPa * give * METRES;
    }
    const m = 2 * n + 1;
    out.sunk /= m;
    out.drag /= m;
    out.grip = clamp(grip / m, 0.08, 1);
    if (out.sunk > 1e-5 || moved) this.wake(Math.round(x * FINE), Math.round(z * FINE), n + 4);
    return out;
  }
  /** Throws earth in the air: it will land by itself. */
  spill(x: number, y: number, z: number, vx: number, vz: number, vol: number, vy = -0.1, tone = 0.15) {
    if (this.clods.length > 1100) return this.pour(x, z, vol, 0.1, tone);
    this.clods.push({ x, y, z, vx, vy, vz, vol, tone });
  }

  step(dt: number, rain: number) {
    this.slump();
    if (this.knocks.length > 60) this.knocks.length = 0;
    this.fly(dt);
    // Many short slides where little moves, fewer when half the site does: the cost stays the same.
    let n = 0;
    for (const a of this.awake) n += a;
    const times = Math.max(2, Math.min(9, Math.round(260 / Math.max(1, n))));
    for (let k = 0; k < times && this.settle(); k++);
    this.roll(dt);
    // Water needs short steps to stay calm.
    const k = Math.max(1, Math.ceil(dt / 0.012));
    for (let n = 0; n < k; n++) this.flow(dt / k, rain);
    this.wash(dt);
    this.soak(dt, rain);
  }
  private fly(dt: number) {
    for (let i = this.clods.length - 1; i >= 0; i--) {
      const c = this.clods[i];
      c.vy -= GRAVITY * dt;
      c.x = clamp(c.x + c.vx * dt, 0.1, SITE - 0.1);
      c.y += c.vy * dt;
      c.z = clamp(c.z + c.vz * dt, 0.1, SITE - 0.1);
      const b = this.bins.length ? this.under(c) : undefined;
      if (b) {
        b.hold.load += c.vol;
        b.hold.tone += ((c.tone - b.hold.tone) * c.vol) / b.hold.load;
      } else if (c.y > this.y(c.x, c.z)) continue;
      else {
        if (this.depth(c.x, c.z) > 0.02) {
          this.ripple(c.x, c.z, 0.02);
          if (this.rnd() < 0.3) this.knocks.push({ k: 'splash', x: c.x, z: c.z, size: 0.2 });
        }
        this.pour(c.x, c.z, c.vol, 0.05, c.tone);
      }
      this.clods[i] = this.clods[this.clods.length - 1];
      this.clods.pop();
    }
  }
  /** The bed a clod has just fallen into, while there is room. */
  private under(c: Clod) {
    return this.bins.find((b) => {
      if (c.vy >= 0 || c.y > b.top || c.y < b.top - 0.16 || (b.hold.load + c.vol) * Soil.bulk(b.hold.tone) > b.cap)
        return false;
      const x = c.x - b.x,
        z = c.z - b.z,
        s = Math.sin(b.a),
        k = Math.cos(b.a);
      return Math.abs(x * k - z * s) < b.w && Math.abs(x * s + z * k) < b.l;
    });
  }
  /**
   * A drum passes: it planes what is loose and drives the air out. `mark`: 3 for a drum, 0 for the teeth of a harrow.
   * Returns how far the ground settled, summed over the samples.
   */
  pack(x: number, z: number, dx: number, dz: number, wide: number, kPa = 200, mark = 3) {
    const R = Math.ceil(wide * FINE) + 1,
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE),
      l: number[] = [];
    let sum = 0,
      rough = 0;
    for (let b = Math.max(0, Z - R); b <= Math.min(NODES - 1, Z + R); b++)
      for (let a = Math.max(0, X - R); a <= Math.min(NODES - 1, X + R); a++) {
        const i = b * NODES + a,
          ex = a * D - x,
          ez = b * D - z;
        if (this.fixed[i] > 1 || Math.abs(ex * dx + ez * dz) > D || Math.abs(ex * dz - ez * dx) > wide) continue;
        l.push(i);
        sum += this.h[i];
      }
    if (l.length < 2) return 0;
    const mean = sum / l.length;
    let down = 0,
      smooth = false;
    for (const i of l) {
      const d = mean - this.h[i];
      // Bumps go down into hollows: a drum never digs, it only planes what is loose.
      if (d < 0 && this.loose[i] > 0) {
        const bank = this.take(i, Math.min(-d * 0.3, this.loose[i])),
          t = this.kind,
          j = l[(this.rnd() * l.length) | 0];
        this.add(this.h[j] < mean ? j : i, bank, t, 0.04);
        rough += bank;
      }
      down += this.squeeze(i, kPa);
      this.print[i] = mark;
      const c = this.coat[i];
      if (mark === 3 && kPa > FIRM && (c === COAT.hot || c === COAT.graded)) {
        this.coat[i] = COAT.done;
        // The mat loses its last air under the drum.
        if (this.skin[i]) this.h[i] -= 0.0018;
        smooth = true;
      }
      this.grass[i] = Math.min(this.grass[i], 60);
    }
    if (rough + down > 1e-4 || smooth) this.wake(X, Z, R + 2);
    return down;
  }
  /** Weight drives the air out of loose earth. Returns how far the surface went down. */
  private squeeze(i: number, kPa: number) {
    const L = this.loose[i],
      a = this.air[i];
    if (a < 0.004 || L <= 0) return 0;
    // Nothing packs down mud, and a weight is only felt so far below itself.
    const k = (1 - soaked(this.wet[i]) * 0.8) * Math.min(1, 0.05 / L),
      to = a * Math.max(0.4, 1 - (kPa / 900) * k),
      solid = L / (1 + a),
      down = L - solid * (1 + to);
    this.air[i] = to;
    this.loose[i] = solid * (1 + to);
    this.h[i] -= down;
    return down;
  }
  private hold(i: number, firm: boolean, drop = 0) {
    const w = this.wet[i],
      t = ((firm ? this.stratum(i, Math.max(0, this.was[i] - this.h[i]) + drop * 0.5) : this.tone[i]) * 256) | 0,
      dry = firm ? T.stand[t] : T.repose[t],
      s = soaked(w) * T.melt[t];
    return s ? dry * sticky(w) * (1 - s) + MUD * 1.4 * s : dry * sticky(w);
  }
  /** Slides whatever is too steep, on the part of the site that moved. */
  private settle() {
    const { h, loose, fixed, paved, print, falls, grit, awake, stir, wet } = this;
    let any = false,
      X0 = NODES,
      Z0 = NODES,
      X1 = -1,
      Z1 = -1;
    stir.fill(0);
    for (let tile = 0; tile < awake.length; tile++) {
      if (!awake[tile]) continue;
      const u = (tile % TILES) * TILE,
        w = ((tile / TILES) | 0) * TILE,
        zz = Math.min(NODES - 2, w + TILE - 1),
        xx = Math.min(NODES - 2, u + TILE - 1);
      let moved = false;
      for (let z = Math.max(1, w); z <= zz; z++)
        for (let x = Math.max(1, u); x <= xx; x++) {
          const i = z * NODES + x;
          if (fixed[i] > 1) continue;
          for (let n = 0; n < 4; n++) {
            const j = i + NEXT[n],
              d = h[i] - h[j],
              run = RUN[n];
            // Nothing slides on gentle ground: most samples stop here.
            if ((d < 0 ? -d : d) < MUD * run * 0.8 || fixed[j] > 1) continue;
            // Nor does ground in place, unless it is steep or soaked.
            if (loose[d > 0 ? i : j] < 1e-6 && (d < 0 ? -d : d) < run * 0.6 && wet[i] < 0.5) continue;
            const top = d > 0 ? i : j,
              low = d > 0 ? j : i,
              up = d > 0 ? d : -d,
              // Crumbs run down at their own slope; the earth in place underneath stands much steeper.
              over = loose[top] > 1e-6 ? up - this.hold(top, false) * grit[top] * run : 0,
              steep = up > run * 0.45 && !fixed[top] ? up - this.hold(top, true, up) * grit[top] * run : 0,
              // Undermined, the edge of a street hangs for a while, then breaks off.
              hung = steep > 0.02 && paved[top] === 1,
              hard = paved[top] === 1 ? 0 : steep;
            if (hung && this.rnd() < 0.02) this.tear(top, 4);
            if (over < 3e-4 && hard < 3e-4) continue;
            // What stands too steep does not melt: lumps of it come away and fall.
            if (hard > 0.0086 && loose[top] < 0.0143 && this.rnd() < 0.05 && this.clods.length < 700) {
              const take = Math.min(hard * 0.6, 0.0214),
                s = top === i ? 1 : -1,
                ux = (n === 0 || n === 2 ? 1 : n === 3 ? -1 : 0) * s,
                uz = (n > 0 ? 1 : 0) * s,
                v = 0.1 + this.rnd() * 0.15;
              const bank = this.take(top, take),
                from = this.kind;
              this.spill(
                ((top % NODES) + ux) * D,
                h[top] + 0.01,
                (((top / NODES) | 0) + uz) * D,
                ux * v,
                uz * v,
                bank * AREA,
                -0.1,
                from,
              );
              moved = true;
              continue;
            }
            const move = Math.max(Math.min(over * 0.22, loose[top]), hard * 0.22);
            if (move < 2e-5) continue;
            const was = this.air[top],
              mark = print[top],
              whole = loose[top] < move * 0.5,
              bank = this.take(top, move);
            print[top] = mark;
            this.add(low, bank, this.kind, whole ? T.swell[(this.kind * 256) | 0] : was);
            if (move > 0.0012) {
              print[top] = print[low] = 0;
              if (falls.length < 40 && this.rnd() < 0.03) falls.push([x * D, z * D]);
            }
            moved = true;
          }
        }
      if (!moved) continue;
      any = true;
      X0 = Math.min(X0, u);
      Z0 = Math.min(Z0, w);
      X1 = Math.max(X1, xx);
      Z1 = Math.max(Z1, zz);
      // What slides may carry its neighbours along.
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const X = (tile % TILES) + a,
            Z = ((tile / TILES) | 0) + b;
          if (X >= 0 && Z >= 0 && X < TILES && Z < TILES) stir[Z * TILES + X] = 1;
        }
    }
    awake.set(stir);
    if (!any) return false;
    const l = this.fresh;
    l[0] = Math.max(1, Math.min(l[0], X0 - 2));
    l[1] = Math.max(1, Math.min(l[1], Z0 - 2));
    l[2] = Math.min(NODES - 2, Math.max(l[2], X1 + 2));
    l[3] = Math.min(NODES - 2, Math.max(l[3], Z1 + 2));
    this.version++;
    return true;
  }
  /** Part of the site somebody dug in: only there can a wall give way. */
  private dug = [NODES, NODES, -1, -1];
  /** Where a machine weighs on the ground. */
  private weight: [number, number] | null = null;
  /**
   * Cohesion holds a low wall upright, never a high one: a crack opens behind the edge and a whole slab slides down.
   * Rain and the weight of a machine bring that moment closer. A few spots are tried at each step, so that a trench
   * gives way here, then there, some time after it was dug.
   */
  private slump() {
    const [x0, z0, x1, z1] = this.dug;
    if (x1 < x0) return;
    for (let k = 0; k < 60; k++)
      if (this.crack(x0 + ((this.rnd() * (x1 - x0 + 1)) | 0), z0 + ((this.rnd() * (z1 - z0 + 1)) | 0), 1)) break;
    const w = this.weight;
    this.weight = null;
    if (!w) return;
    for (let k = 0; k < 8; k++)
      if (
        this.crack(
          Math.round(w[0] * FINE + (this.rnd() - 0.5) * 16),
          Math.round(w[1] * FINE + (this.rnd() - 0.5) * 16),
          0.62,
        )
      )
        break;
  }
  private crack(x: number, z: number, strong: number): boolean {
    if (x < 14 || z < 14 || x > NODES - 15 || z > NODES - 15) return false;
    const { h, loose, fixed } = this,
      i = z * NODES + x;
    if (fixed[i] || loose[i] > 0.0357) return false;
    let low = i,
      ux = 0,
      uz = 0;
    for (const [a, b] of AROUND)
      if (h[i + b * 6 * NODES + a * 6] < h[low]) {
        low = i + b * 6 * NODES + a * 6;
        ux = a;
        uz = b;
      }
    const drop = h[i] - h[low];
    if (drop < 0.0214) return false;
    // Height at which a wall of this earth fails under its own weight: four times its cohesion over its weight. The
    // slab tears through every layer it crosses: what counts is their mean.
    let high = 0;
    for (const part of [0.2, 0.5, 0.85]) {
      const t = (this.stratum(i, Math.max(0, this.was[i] - h[i]) + drop * part) * 256) | 0;
      high += (4 * T.glue[t] * (1 - soaked(this.wet[i]) * T.melt[t])) / ((T.heavy[t] * 9.81) / 1000) / 3;
    }
    high *= sticky(this.wet[i]) / METRES;
    // An open slope does not fall: only what stands steeper than a heap does.
    if (drop < Math.max(0.0214, high) * strong * this.grit[i] || drop < 0.0893 * 0.9) return false;
    // The slab: along the wall, a few samples thick, thinner at both ends.
    const n = Math.hypot(ux, uz),
      dx = ux / n,
      dz = uz / n,
      long = 4 + this.rnd() * 6,
      thick = 2 + this.rnd() * 3,
      floor = h[low] + drop * 0.4;
    let vol = 0,
      kind = 0;
    for (let b = -11; b <= 11; b++)
      for (let a = -11; a <= 11; a++) {
        const out = a * dx + b * dz,
          side = (a * dz - b * dx) / long,
          j = i + b * NODES + a;
        if (side * side >= 1 || out > 6 || out < -thick * Math.sqrt(1 - side * side) || fixed[j]) continue;
        if (this.paved[j] === 1) this.tear(j, 4);
        const take = Math.min((h[j] - floor) * (0.7 + 0.3 * this.grit[j]), drop * 0.55) * Math.sqrt(1 - side * side);
        if (take <= 0) continue;
        const bank = this.take(j, take) * AREA;
        vol += bank;
        kind += bank * this.kind;
      }
    if (!vol) return false;
    const from = kind / vol;
    // A third of it breaks up in the air, the rest lands in one go at the foot.
    const X = x * D,
      Z = z * D;
    for (let k = 0; k < 22; k++) {
      const s = (this.rnd() * 2 - 1) * long * D * 0.8,
        v = 0.1 + this.rnd() * 0.25;
      this.spill(
        X + dx * 0.04 + dz * s,
        h[low] + drop * (0.3 + this.rnd() * 0.5),
        Z + dz * 0.04 - dx * s,
        dx * v,
        dz * v,
        (vol * 0.35) / 22,
        -0.1,
        from,
      );
    }
    for (const s of [-0.5, 0, 0.5])
      this.pour(X + dx * 7 * D + dz * s * long * D, Z + dz * 7 * D - dx * s * long * D, (vol * 0.65) / 3, 0.09, from);
    this.knocks.push({ k: 'wall', x: X, z: Z, size: Math.min(1, 0.2 + vol * 90) });
    this.wake(x, z, 16);
    return true;
  }
  /** Stones are solid: they fall, bounce, roll down, knock into each other, and get buried under what is poured on them. */
  private roll(dt: number) {
    this.carry(dt);
    const l = this.stones;
    for (const s of l) {
      if (s.held) continue;
      const g = this.y(s.x, s.z),
        floor = g + s.r * REST,
        moving = Math.abs(s.vx) + Math.abs(s.vz) > 0.03;
      // Covered with earth while it lay there: it stays inside the heap until somebody digs it out.
      if (!moving && s.vy === 0 && s.y < floor + 0.004) {
        const [a, b] = this.slope(s.x, s.z);
        if (s.y < floor - s.r * 0.5 || Math.hypot(a, b) < 0.36) continue;
      }
      const depth = this.depth(s.x, s.z),
        wet = depth > s.r * 0.8;
      // It follows the slope it rolls on, and only flies off a real edge.
      if (s.y > floor && s.y < floor + 0.008 && s.vy <= 0 && s.vy > -0.1) s.y = floor;
      if (s.y > floor + 0.003) {
        s.vy -= GRAVITY * dt * (wet ? 0.6 : 1);
        s.y += s.vy * dt;
      }
      if (s.y <= floor + 0.003) {
        if (s.vy < -0.16) this.land(s, g, depth);
        else s.vy = 0;
        s.y = Math.max(floor, s.y);
        const i = this.near(s.x, s.z),
          [a, b] = this.slope(s.x, s.z, Math.max(0.04, s.r)),
          n = 1 + a * a + b * b,
          // Soft earth swallows the energy of a rolling stone, hard ground hardly does.
          soft = Math.min(1, this.loose[i] * 16) * 0.3 + this.wet[i] * 0.22 + (wet ? 0.3 : 0);
        // A pallet stays where it was set down.
        if (s.load) s.vx = s.vz = 0;
        s.vx -= s.load ? 0 : (a / n) * GRAVITY * dt;
        s.vz -= s.load ? 0 : (b / n) * GRAVITY * dt;
        const v = Math.hypot(s.vx, s.vz),
          slow = Math.max(0, v - (0.24 + soft) * GRAVITY * dt * Math.min(1.25, 0.01 / s.r + 0.75));
        s.vx = v ? (s.vx / v) * slow : 0;
        s.vz = v ? (s.vz / v) * slow : 0;
        // Rolling without sliding.
        s.w = [s.vz / s.r, 0, -s.vx / s.r];
      }
      s.x = clamp(s.x + s.vx * dt, 0.15, SITE - 0.15);
      s.z = clamp(s.z + s.vz * dt, 0.15, SITE - 0.15);
      spin(s, dt);
    }
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) if (!l[i].held && !l[j].held) clash(l[i], l[j]);
  }
  private near(x: number, z: number) {
    return Math.round(z * FINE) * NODES + Math.round(x * FINE);
  }
  /** A stone hits the ground: it bounces on what is hard, and throws up what is soft. */
  private land(s: Stone, g: number, depth: number) {
    const hit = -s.vy,
      soft = Math.min(1, this.loose[this.near(s.x, s.z)] * 16 + this.damp(s.x, s.z) * 0.5);
    s.vy = hit * 0.26 * (1 - soft * 0.85);
    if (s.vy < 0.06) s.vy = 0;
    else s.y += 0.004;
    this.knocks.push({ k: depth > 0.02 ? 'splash' : 'stone', x: s.x, z: s.z, size: s.r * hit * 12 });
    if (depth > 0.02) this.ripple(s.x, s.z, s.r);
    if (hit < 0.3 || s.r < 0.03) return;
    const vol = this.cut(s.x, s.z, 0, 1, s.r, s.r, g - s.r * 0.22 * hit * (0.4 + soft), 0.004);
    for (let k = 0; k < 9 && vol; k++) {
      const a = (k / 9) * 6.28 + this.rnd(),
        v = hit * (0.2 + this.rnd() * 0.35);
      this.spill(
        s.x + Math.sin(a) * s.r,
        g + 0.02,
        s.z + Math.cos(a) * s.r,
        Math.sin(a) * v,
        Math.cos(a) * v,
        vol / 9,
        v * 1.3,
      );
    }
  }
  /** Rings on the water. */
  private ripple(x: number, z: number, r: number) {
    const X = Math.round(x * PER),
      Z = Math.round(z * PER);
    if (X < 2 || Z < 2 || X > POOL - 3 || Z > POOL - 3) return;
    const i = Z * POOL + X,
      take = Math.min(this.water[i] * 0.5, r * 0.6);
    this.water[i] -= take;
    for (const j of [i - 1, i + 1, i - POOL, i + POOL]) this.water[j] += take / 4;
  }
  /** Stones in a lorry go where it goes, and slide out when the bed is up. */
  private carry(dt: number) {
    for (const b of this.bins) {
      const s = Math.sin(b.a),
        c = Math.cos(b.a);
      for (const o of b.rocks) {
        if (b.open) o.z -= dt * 0.8;
        o.s.x = b.x + o.x * c + o.z * s;
        o.s.z = b.z - o.x * s + o.z * c;
        o.s.y = b.top - 0.15 + Math.min(0.13, b.hold.load * 0.4) + o.s.r * 0.7;
      }
      b.rocks = b.rocks.filter((o) => {
        if (o.z > -b.l - 0.06) return true;
        Object.assign(o.s, { held: false, vx: -s * 0.5, vz: -c * 0.5, vy: -0.2 });
        return false;
      });
      for (const o of this.stones) {
        if (o.held || o.vy >= 0 || o.y > b.top + o.r || o.y < b.top - 0.18 || b.rocks.length > 7) continue;
        const X = o.x - b.x,
          Z = o.z - b.z,
          x = X * c - Z * s,
          z = X * s + Z * c;
        if (Math.abs(x) > b.w || Math.abs(z) > b.l) continue;
        o.held = true;
        b.rocks.push({ s: o, x: clamp(x, -b.w + o.r, b.w - o.r), z: clamp(z, -b.l + o.r, b.l - o.r) });
        this.knocks.push({ k: 'stone', x: o.x, z: o.z, size: o.r * 14 });
      }
    }
  }
  /** Nothing is wet and nothing was dug below the rivers: there is no water to reckon. */
  private dry = false;
  /** Water finds its level: flow between neighbours, driven by the difference of surface. */
  private flow(dt: number, rain: number) {
    if (this.dry && rain <= 0) return;
    const { water: w, fx, fz, h } = this,
      cell = D * COARSE,
      pull = (GRAVITY * dt) / cell,
      g = this.bed;
    for (let z = 0; z < POOL; z++) for (let x = 0; x < POOL; x++) g[z * POOL + x] = h[(z * NODES + x) * COARSE];
    for (let z = 0; z < POOL; z++)
      for (let x = 0; x < POOL; x++) {
        const i = z * POOL + x;
        this.pipe(fx, i, x < POOL - 1 ? i + 1 : -1, g[i], x < POOL - 1 ? g[i + 1] : 0, pull, cell / (4 * dt));
        this.pipe(fz, i, z < POOL - 1 ? i + POOL : -1, g[i], z < POOL - 1 ? g[i + POOL] : 0, pull, cell / (4 * dt));
      }
    const k = dt / cell;
    let some = rain > 0;
    for (let z = 0; z < POOL; z++)
      for (let x = 0; x < POOL; x++) {
        const i = z * POOL + x,
          low = g[i];
        let d = w[i] - (fx[i] + fz[i] - (x ? fx[i - 1] : 0) - (z ? fz[i - POOL] : 0)) * k + rain * dt;
        if (this.spring[i]) d = Math.max(0, this.sea - low);
        // Below the level of the rivers, water seeps in through the walls of the hole. Above, it slowly drains away.
        else if (low < this.sea && low + d < this.sea)
          d += Math.min((0.004 + this.sink[i] * 2) * dt, this.sea - low - d);
        else if (d) d -= Math.min(d, this.sink[i] * dt);
        w[i] = Math.max(0, d);
        if (w[i] > 0 || low < this.sea) some = true;
      }
    this.dry = !some;
  }
  /** Flow through one face, driven by the difference of surface and limited to what the giving side holds. */
  private pipe(f: Float32Array, i: number, j: number, gi: number, gj: number, pull: number, share: number) {
    const w = this.water;
    if (j < 0 || (w[i] < 1e-5 && w[j] < 1e-5)) {
      f[i] = 0;
      return;
    }
    const v = (f[i] + (gi + w[i] - gj - w[j]) * pull) * 0.992 * Math.min(1, Math.max(w[i], w[j]) * 30),
      cap = (v > 0 ? w[i] : w[j]) * share;
    f[i] = v > cap ? cap : Math.max(v, -cap);
  }
  /** How fast each node of the coarse grid drinks, looked at in turn since it follows the layer laid bare. */
  private sink = new Float32Array(POOL * POOL).fill(0.0012);
  private tide = 0;
  /** Running water carries loose earth away and drops it further down: rain cuts gullies in a heap. */
  private wash(dt: number) {
    this.tide = (this.tide + 1) % 4;
    for (let z = 2; z < POOL - 2; z++)
      for (let x = 2 + ((z + this.tide) % 4); x < POOL - 2; x += 4) {
        const i = z * POOL + x;
        if (this.water[i] < 0.003 || this.spring[i]) continue;
        const [u, v] = this.stream(i),
          fast = Math.hypot(u, v) - 0.12;
        if (fast <= 0) continue;
        const from = i % POOL,
          to = Math.abs(u) > Math.abs(v) ? [from + Math.sign(u), z] : [from, z + Math.sign(v)],
          a = z * COARSE * NODES + from * COARSE,
          b = to[1] * COARSE * NODES + to[0] * COARSE;
        // Water never lifts what it would have to push uphill.
        if (this.h[b] > this.h[a] || this.hard(a) || this.hard(b)) continue;
        const take = Math.min(0.0015, fast * 0.02 * dt * 4) * (this.loose[a] > 0.012 ? 1 : 0.12);
        this.tent(a, -take);
        this.tent(b, take);
      }
  }
  /** Raises or lowers a small patch, always by the same volume for the same `by`. */
  private tent(i: number, by: number) {
    const R = COARSE - 1;
    let lost = 0;
    for (let q = -R; q <= R; q++)
      for (let p = -R; p <= R; p++) {
        const j = i + q * NODES + p,
          v = by * (1 - Math.abs(p) / COARSE) * (1 - Math.abs(q) / COARSE);
        if (this.hard(j)) lost += v;
        else this.shift(j, v);
      }
    this.shift(i, lost);
    this.wake(i % NODES, (i / NODES) | 0, R + 1);
  }
  /** Adds or takes earth as it measured in the ground. */
  private shift(i: number, bank: number) {
    if (bank > 0) return this.add(i, bank, this.tone[i], 0.05);
    let left = -bank;
    const crumbs = Math.min(this.loose[i], left * (1 + this.air[i]));
    if (crumbs > 0) left -= this.take(i, crumbs);
    if (left > 0) this.take(i, left);
  }
  private turn = 0;
  /** Earth drinks and dries. One row in eight per step is plenty. */
  private soak(dt: number, rain: number) {
    this.turn = (this.turn + 1) % 8;
    for (let z = this.turn; z < NODES; z += 8)
      for (let x = 0; x < NODES; x++) {
        const i = z * NODES + x,
          under = this.water[((z / COARSE) | 0) * POOL + ((x / COARSE) | 0)] > 0.006;
        // Water rises a little in the earth above the table; the rest dries, faster on top of a heap.
        const near = this.h[i] < this.sea + 0.03;
        this.wet[i] = clamp(
          this.wet[i] +
            (under ? 1.6 : near && this.wet[i] < 0.75 ? 0.05 : rain > 0 ? rain * 14 : near ? 0 : -0.004) * dt * 8,
          0,
          1,
        );
        // Grass that was only bent straightens up; what a track crushed stays down.
        const g = this.grass[i];
        if (g > 140 && g < 255) this.grass[i] = g + 1;
        if (!(x % COARSE) && !(z % COARSE))
          this.sink[(z / COARSE) * POOL + x / COARSE] =
            T.drain[((this.loose[i] > 0.02 ? this.tone[i] : this.layer(i)) * 256) | 0];
        if (under && this.loose[i] > 0.02 && !(x % 4) && this.wet[i] < 0.99) this.wake(x, z, 2);
      }
  }
  /**
   * What the map keeps of the works: how much the ground rose at `n` measures along each side of a cell, cell after cell.
   * Each one is the mean of the ground around it, so that no earth is lost on the way. Whatever lies on a street or
   * against a house will be swept.
   */
  rise(n: number): Float32Array {
    const out = new Float32Array(SITE * SITE * n * n),
      step = FINE / n,
      half = Math.floor(step / 2);
    for (let z = 0; z < SITE * n; z++)
      for (let x = 0; x < SITE * n; x++) {
        let [s, m] = [0, 0];
        for (let b = -half; b < step - half; b++)
          for (let a = -half; a < step - half; a++) {
            const [X, Z] = [x * step + a, z * step + b];
            if (X < 0 || Z < 0) continue;
            const i = Z * NODES + X;
            s += this.solid(i) - this.was[i];
            m++;
          }
        const cell = Math.floor(z / n) * SITE + Math.floor(x / n);
        out[cell * n * n + (z % n) * n + (x % n)] = s / m;
      }
    return out;
  }
}
/** Turns a stone by its angular speed. */
function spin(s: Stone, dt: number) {
  const [x, y, z, w] = s.q,
    [a, b, c] = s.w,
    h = dt / 2,
    q = [
      x + h * (a * w + b * z - c * y),
      y + h * (b * w + c * x - a * z),
      z + h * (c * w + a * y - b * x),
      w - h * (a * x + b * y + c * z),
    ],
    n = Math.hypot(...q);
  s.q = [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
/** Two stones touch: they part, and share their speed by weight. */
function clash(a: Stone, b: Stone) {
  const x = b.x - a.x,
    z = b.z - a.z,
    R = (a.r + b.r) * 0.92;
  if (x > R || x < -R || z > R || z < -R) return;
  const y = b.y - a.y,
    d = Math.hypot(x, y, z);
  if (d >= R || d < 1e-6) return;
  const A = a.r ** 3,
    B = b.r ** 3,
    k = A / (A + B),
    n = [x / d, y / d, z / d],
    v = (b.vx - a.vx) * n[0] + (b.vy - a.vy) * n[1] + (b.vz - a.vz) * n[2],
    out = (R - d) * 0.5;
  a.x -= n[0] * out * (1 - k);
  a.z -= n[2] * out * (1 - k);
  b.x += n[0] * out * k;
  b.z += n[2] * out * k;
  if (v >= 0) return;
  const p = -v * 1.25;
  a.vx -= n[0] * p * (1 - k);
  a.vz -= n[2] * p * (1 - k);
  b.vx += n[0] * p * k;
  b.vz += n[2] * p * k;
}
function bilinear(f: Float32Array, n: number, x: number, z: number) {
  const X = clamp(x, 0, n - 1.001),
    Z = clamp(z, 0, n - 1.001),
    a = Math.floor(X),
    b = Math.floor(Z),
    u = X - a,
    v = Z - b,
    i = b * n + a;
  return (f[i] * (1 - u) + f[i + 1] * u) * (1 - v) + (f[i + n] * (1 - u) + f[i + n + 1] * u) * v;
}
export const POOL_NODES = POOL;
