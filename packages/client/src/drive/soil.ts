/**
 * Earth, stones and water of a building site, at the scale of a bucket. Pure calculation: no drawing, no network, so
 * that tests can weigh it. The rule behind everything: earth is moved, never made. What leaves the ground is in the
 * bucket, in the air, or further on.
 */

/** Side of the site in map cells, and samples per cell: one every 25 cm. Water runs on a grid four times as coarse. */
export const SITE = 12;
export const FINE = 48;
export const NODES = SITE * FINE + 1;
export const COARSE = 4;
const PER = FINE / COARSE,
  POOL = SITE * PER + 1,
  D = 1 / FINE,
  /** Surface of one sample. */
  AREA = D * D,
  GRAVITY = 3.4;
/** Height of the middle of a stone at rest, as a share of its radius: it sits in its own dent. */
const REST = 0.55;
/** Depth at which the ground is nothing but gravel, and thickness of the frozen crust. */
const LAYERS = 0.5,
  CRUST = 0.07;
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
/** Slope that still holds, as rise over run: heaped earth, untouched ground, and both once soaked. */
const LOOSE = 0.68,
  FIRM = 4.6,
  MUD = 0.24;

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
  /** Ground that may not be touched: streets, buildings, land of others. By cell. */
  locked: (cx: number, cz: number) => boolean;
  /** Streets and tracks: drawn a little lower, their surface lies on top. By cell. */
  paved?: (cx: number, cz: number) => boolean;
  /** Level of rivers and sea: also that of the water table. */
  sea: number;
  /** 0 dry, 1 soaked. */
  wet: number;
  /** 0 mild, 1 hard winter: the first handful of ground is like stone. */
  frost?: number;
  rnd: () => number;
}

/** Neighbours looked at from each sample, once per pair, and their distance. */
const NEXT = [1, NODES, NODES + 1, NODES - 1],
  RUN = [D, D, D * Math.SQRT2, D * Math.SQRT2];

export class Soil {
  /** Height of the ground, and what it was on arrival. */
  readonly h = new Float32Array(NODES * NODES);
  readonly was = new Float32Array(NODES * NODES);
  /** Depth of loosened earth. */
  readonly loose = new Float32Array(NODES * NODES);
  /**
   * How deep the loose earth here came from: 0 dark topsoil, 0.4 clay, 1 gravel. It travels with every shovelful, so
   * that the heap beside a deep hole shows what was at the bottom.
   */
  readonly tone = new Float32Array(NODES * NODES);
  /** The same, for what the last `cut` took. */
  taken = 0;
  private frost: number;
  /** 0 dry, 1 soaked. */
  readonly wet = new Float32Array(NODES * NODES);
  readonly fixed = new Uint8Array(NODES * NODES);
  readonly paved = new Uint8Array(NODES * NODES);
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
  /** Part of the site still moving: x0, z0, x1, z1. */
  private live = [NODES, NODES, -1, -1];
  private rnd: () => number;
  private dugSince = 0;

  constructor(q: SiteInit) {
    this.sea = q.sea;
    this.rnd = q.rnd;
    this.frost = q.frost ?? 0;
    for (let z = 0; z < NODES; z++)
      for (let x = 0; x < NODES; x++) {
        const i = z * NODES + x;
        this.h[i] = this.was[i] = q.ground(x * D, z * D);
        this.wet[i] = q.wet;
        this.grit[i] =
          0.84 + 0.18 * (0.5 + 0.5 * Math.sin(x * 0.9 + Math.sin(z * 0.37) * 3) * Math.cos(z * 0.8)) + q.rnd() * 0.14;
        this.paved[i] = q.paved?.(Math.floor(x * D), Math.floor(z * D)) ? 1 : 0;
        // The rim is held in place: beyond it, the map goes on.
        this.fixed[i] =
          x < 4 || z < 4 || x > NODES - 5 || z > NODES - 5 || this.guarded(q.locked, x * D, z * D) ? 1 : 0;
      }
    for (let z = 0; z < POOL; z++)
      for (let x = 0; x < POOL; x++) {
        const depth = q.sea - this.h[(z * NODES + x) * COARSE];
        if (depth > 0.02) {
          this.water[z * POOL + x] = depth;
          this.spring[z * POOL + x] = 1;
        }
      }
    for (let n = 0; n < 34; n++) this.stone(q.rnd() * SITE, q.rnd() * SITE, 0.018 + q.rnd() ** 3 * 0.05);
    // A few real boulders: a bulldozer moves them, a bucket does not lift them.
    for (let n = 0; n < 5; n++) this.stone(q.rnd() * SITE, q.rnd() * SITE, 0.085 + q.rnd() * 0.06);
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
  private stone(x: number, z: number, r: number) {
    if (this.stones.length >= 140) return;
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
  /** How hard it is to dig here: 0.3 in loose earth, 1 in untouched ground, more in the stiff clay below, less in mud. */
  tough(x: number, z: number) {
    const i = this.near(clamp(x, 0, SITE), clamp(z, 0, SITE)),
      low = Math.max(0, this.was[i] - this.h[i]);
    if (this.loose[i] > 0.03) return 0.3 * (1 - this.wet[i] * 0.55);
    // Frozen ground does not care how wet it is; below the frost, it does.
    const ice = this.frost * Math.max(0, 1 - low / CRUST);
    return (1 + Math.min(1, low * 1.6)) * (1 - this.wet[i] * 0.55 * (1 - ice)) + ice * 1.6;
  }
  /** Layer that lies bare at a sample once whatever is loose has gone. */
  private layer(i: number) {
    return clamp((this.was[i] - this.h[i] + this.loose[i]) / LAYERS, 0, 1);
  }
  /** Mixes earth of another kind into what lies loose at a sample. */
  private blend(i: number, vol: number, tone: number) {
    this.tone[i] += (tone - this.tone[i]) * Math.min(1, vol / (this.loose[i] + vol + 1e-6));
  }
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
  /** All the earth of the site, in the ground and in the air. */
  mass() {
    let s = 0;
    for (const v of this.h) s += v;
    return s * AREA + this.clods.reduce((n, c) => n + c.vol, 0);
  }
  private wake(x: number, z: number, r: number, q = r) {
    for (const l of [this.live, this.fresh]) {
      l[0] = Math.max(1, Math.min(l[0], x - r));
      l[1] = Math.max(1, Math.min(l[1], z - q));
      l[2] = Math.min(NODES - 2, Math.max(l[2], x + r));
      l[3] = Math.min(NODES - 2, Math.max(l[3], z + q));
    }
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
   * `long` behind the lip. Returns the volume taken, at most `room`. `teeth`: how deep they score the bottom.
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
          side = Math.abs(ex * dz - ez * dx),
          edge = teeth ? lip + teeth * Math.abs(((side / 0.0625 + 0.5) % 1) - 0.5) * 2 : lip;
        if (this.fixed[i] || along > D || along < -long || side > wide || this.h[i] <= edge) continue;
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
    for (const [n, i] of hit.entries()) {
      const take = deep[n] * k,
        crumbs = Math.min(take, this.loose[i]);
      this.h[i] -= take;
      // Loose earth comes first, then the layer in place below it.
      const below = clamp((this.was[i] - this.h[i] - take * 0.5) / LAYERS, 0, 1);
      kind += crumbs * this.tone[i] + (take - crumbs) * below;
      this.loose[i] = Math.max(0, this.loose[i] - take) + 0.012;
      if (crumbs < take) this.tone[i] = below;
      this.print[i] = 0;
    }
    this.wake(X, Z, R + 3);
    const vol = want * AREA * k;
    this.taken = kind / (want * k);
    // Digging brings stones up, now and then.
    this.dugSince += vol;
    if (this.dugSince > 0.012 && this.rnd() < 0.25) {
      this.dugSince = 0;
      this.stone(x + dx * 0.05, z + dz * 0.05, 0.016 + this.rnd() ** 2 * 0.045);
    }
    return vol;
  }
  /**
   * A blade, or a full bucket, moves along `dx, dz`: what stands above its lip is not carried, it rolls ahead. The heap
   * that builds up is real earth: it slides aside, fills hollows and weighs on the machine.
   */
  shove(x: number, z: number, dx: number, dz: number, wide: number, long: number, lip: number): number {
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
          side = Math.abs(ex * dz - ez * dx);
        if (this.fixed[i] || side > wide || along < -long || along > 0.11) continue;
        if (along <= D * 0.75) {
          const take = this.h[i] - lip;
          if (take <= 0) continue;
          const from = this.loose[i] > take * 0.5 ? this.tone[i] : this.layer(i);
          vol += take;
          kind += take * from;
          this.h[i] = lip;
          this.tone[i] = from;
          this.loose[i] = Math.max(0, this.loose[i] - take) + 0.01;
          this.print[i] = 0;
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
    for (const [i, w] of to) {
      const up = (vol * w) / sum;
      this.blend(i, up, kind / vol);
      this.h[i] += up;
      this.loose[i] += up;
      this.print[i] = 0;
    }
    this.wake(X, Z, R + 3);
    return vol * AREA;
  }
  /** Earth standing in front of a blade, above its lip. */
  ahead(x: number, z: number, dx: number, dz: number, wide: number, lip: number) {
    let s = 0;
    const n = 9,
      far = 0.32;
    for (let k = 0; k < n; k++)
      for (let r = -n; r <= n; r++) {
        const f = ((k + 0.5) / n) * far,
          q = (r / n) * wide;
        s += Math.max(0, this.y(x + dx * f + dz * q, z + dz * f - dx * q) - lip);
      }
    return (s / (n * (2 * n + 1))) * far * wide * 2;
  }
  /** Puts loose earth down in a small mound. Refused by locked ground: it then slides to the nearest free sample. */
  pour(x: number, z: number, vol: number, r = 0.1, tone = 0.15) {
    const R = Math.ceil(r * FINE),
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE),
      l: [number, number][] = [];
    let sum = 0;
    for (let q = R; !l.length && q < NODES; q *= 2)
      for (let b = Math.max(4, Z - q); b <= Math.min(NODES - 5, Z + q); b++)
        for (let a = Math.max(4, X - q); a <= Math.min(NODES - 5, X + q); a++) {
          const d = Math.hypot(a - X, b - Z) / (q + 0.5);
          if (d >= 1 || this.fixed[b * NODES + a]) continue;
          const w = (1 - d * d) ** 2 * this.grit[b * NODES + a];
          l.push([b * NODES + a, w]);
          sum += w;
        }
    if (!sum) return;
    for (const [i, w] of l) {
      const up = (vol * w) / sum / AREA;
      this.blend(i, up, tone);
      this.h[i] += up;
      this.loose[i] += up;
      this.print[i] = 0;
    }
    this.wake(X, Z, R + 3);
  }
  /**
   * A wheel or a track passes, `wide` on each side: the ground gives way under it, rises along both edges and keeps the
   * mark. `kind`: 1 track, 2 tyre.
   */
  press(x: number, z: number, dx: number, dz: number, amount: number, wide = 0.035, kind = 2) {
    this.weight = [x, z];
    const n = Math.max(1, Math.round(wide * FINE)),
      at = (q: number) => Math.round((z - dx * q * D) * FINE) * NODES + Math.round((x + dz * q * D) * FINE),
      u = at(-n - 1.6),
      v = at(n + 1.6);
    if (!this.h[u] || !this.h[v]) return;
    const way = Math.round((Math.atan2(dx, dz) / (Math.PI * 2) + 1) * 255) & 255;
    let sum = 0,
      moved = false;
    for (let q = -n; q <= n; q++) {
      const i = at(q);
      if (this.fixed[i]) continue;
      const soft = Math.min(1, this.loose[i] * 14 + this.wet[i] * 0.5),
        give = Math.min(amount * soft, Math.max(0, this.h[i] - this.was[i] + 0.05 + this.loose[i]));
      if (this.print[i] !== kind || this.way[i] !== way) moved = true;
      this.print[i] = kind;
      this.way[i] = way;
      if (give < 1e-5) continue;
      this.h[i] -= give;
      this.loose[i] = Math.max(0.004, this.loose[i] - give);
      sum += give;
    }
    if (sum) {
      const a = !this.fixed[u],
        b = !this.fixed[v],
        k = a && b ? sum / 2 : sum;
      if (a) this.h[u] += k;
      if (b) this.h[v] += k;
      // Between two walls, the earth stays where it was.
      if (!a && !b) this.h[at(0)] += sum;
    }
    if (sum || moved) this.wake(Math.round(x * FINE), Math.round(z * FINE), n + 4);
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
    const l = this.live,
      size = Math.max(1, (l[2] - l[0] + 1) * (l[3] - l[1] + 1)),
      times = Math.max(2, Math.min(9, Math.round(60000 / size)));
    for (let n = 0; n < times && this.settle(); n++);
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
      if (c.vy >= 0 || c.y > b.top || c.y < b.top - 0.16 || b.hold.load + c.vol > b.cap) return false;
      const x = c.x - b.x,
        z = c.z - b.z,
        s = Math.sin(b.a),
        k = Math.cos(b.a);
      return Math.abs(x * k - z * s) < b.w && Math.abs(x * s + z * k) < b.l;
    });
  }
  /** A heavy drum passes: bumps go down into hollows, and loose earth becomes firm ground. */
  pack(x: number, z: number, dx: number, dz: number, wide: number) {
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
        if (this.fixed[i] || Math.abs(ex * dx + ez * dz) > 0.07 || Math.abs(ex * dz - ez * dx) > wide) continue;
        l.push(i);
        sum += this.h[i];
      }
    if (l.length < 2) return;
    const mean = sum / l.length;
    for (const i of l) {
      const d = (mean - this.h[i]) * 0.14;
      rough += Math.abs(d);
      this.h[i] += d;
      this.loose[i] *= 0.82;
    }
    if (rough > 1e-4) this.wake(X, Z, R + 2);
  }
  /** Slope that earth of this kind holds here. A little water glues it together, a lot turns it into mud. */
  private hold(i: number, base: number) {
    const w = this.wet[i];
    return w < 0.45 ? base * (1 + w * 0.9) : base * 1.4 + (MUD - base * 1.4) * Math.min(1, (w - 0.45) / 0.5);
  }
  /** Slides whatever is too steep, on the part of the site that moved. */
  private settle() {
    const [x0, z0, x1, z1] = this.live;
    if (x1 < x0) return false;
    const { h, loose, fixed, print, falls, grit } = this;
    let X0 = NODES,
      Z0 = NODES,
      X1 = -1,
      Z1 = -1;
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const i = z * NODES + x;
        if (fixed[i]) continue;
        for (let n = 0; n < 4; n++) {
          const j = i + NEXT[n],
            d = h[i] - h[j],
            run = RUN[n];
          // Nothing slides on gentle ground: most samples stop here.
          if ((d < 0 ? -d : d) < MUD * run * 0.8 || fixed[j]) continue;
          const top = d > 0 ? i : j,
            low = d > 0 ? j : i,
            // Crumbs run down at their own slope; the earth in place underneath stands much steeper.
            over = Math.abs(d) - this.hold(top, LOOSE) * grit[top] * run;
          if (over < 3e-4) continue;
          const hard = Math.abs(d) - this.hold(top, FIRM) * grit[top] * run;
          // What stands too steep does not melt: lumps of it come away and fall.
          if (hard > 0.012 && loose[top] < 0.02 && this.rnd() < 0.05 && this.clods.length < 700) {
            const take = Math.min(hard * 0.6, 0.03),
              s = top === i ? 1 : -1,
              ux = (n === 0 || n === 2 ? 1 : n === 3 ? -1 : 0) * s,
              uz = (n > 0 ? 1 : 0) * s,
              v = 0.1 + this.rnd() * 0.15;
            const from = this.layer(top);
            h[top] -= take;
            print[top] = 0;
            this.spill(
              ((top % NODES) + ux) * D,
              h[top] + 0.01,
              (((top / NODES) | 0) + uz) * D,
              ux * v,
              uz * v,
              take * AREA,
              -0.1,
              from,
            );
            if (x < X0) X0 = x;
            if (x > X1) X1 = x;
            if (z < Z0) Z0 = z;
            if (z > Z1) Z1 = z;
            continue;
          }
          const move = Math.max(Math.min(over * 0.22, loose[top]), hard * 0.22);
          if (move < 2e-5) continue;
          this.blend(low, move, loose[top] > move * 0.5 ? this.tone[top] : this.layer(top));
          h[top] -= move;
          h[low] += move;
          loose[low] += move;
          loose[top] = Math.max(0, loose[top] - move);
          if (move > 0.0012) {
            print[top] = print[low] = 0;
            if (falls.length < 40 && this.rnd() < 0.03) falls.push([x * D, z * D]);
          }
          if (x < X0) X0 = x;
          if (x > X1) X1 = x;
          if (z < Z0) Z0 = z;
          if (z > Z1) Z1 = z;
        }
      }
    this.live = [NODES, NODES, -1, -1];
    if (X1 < 0) return false;
    this.wake((X0 + X1) >> 1, (Z0 + Z1) >> 1, ((X1 - X0) >> 1) + 3, ((Z1 - Z0) >> 1) + 3);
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
    if (fixed[i] || loose[i] > 0.05) return false;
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
    if (drop < Math.max(0.08, 0.3 - this.wet[i] * 0.22) * strong * this.grit[i]) return false;
    // The slab: along the wall, a few samples thick, thinner at both ends.
    const n = Math.hypot(ux, uz),
      dx = ux / n,
      dz = uz / n,
      long = 4 + this.rnd() * 6,
      thick = 2 + this.rnd() * 3,
      floor = h[low] + drop * 0.4;
    let vol = 0;
    for (let b = -11; b <= 11; b++)
      for (let a = -11; a <= 11; a++) {
        const out = a * dx + b * dz,
          side = (a * dz - b * dx) / long,
          j = i + b * NODES + a;
        if (side * side >= 1 || out > 6 || out < -thick * Math.sqrt(1 - side * side) || fixed[j]) continue;
        const take = Math.min((h[j] - floor) * (0.7 + 0.3 * this.grit[j]), drop * 0.55) * Math.sqrt(1 - side * side);
        if (take <= 0) continue;
        h[j] -= take;
        this.print[j] = 0;
        vol += take * AREA;
      }
    if (!vol) return false;
    const from = clamp((this.was[i] - h[i] + drop * 0.35) / LAYERS, 0, 1);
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
    this.knocks.push({ k: 'wall', x: X, z: Z, size: Math.min(1, 0.3 + vol * 60) });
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
      if (s.y > floor + 0.003) {
        s.vy -= GRAVITY * dt * (wet ? 0.6 : 1);
        s.y += s.vy * dt;
      }
      if (s.y <= floor + 0.003) {
        if (s.vy < -0.3) this.land(s, g, depth);
        else s.vy = 0;
        s.y = Math.max(floor, s.y);
        const i = this.near(s.x, s.z),
          [a, b] = this.slope(s.x, s.z, Math.max(0.04, s.r)),
          n = 1 + a * a + b * b,
          // Soft earth swallows the energy of a rolling stone, hard ground hardly does.
          soft = Math.min(1, this.loose[i] * 16) * 0.3 + this.wet[i] * 0.22 + (wet ? 0.3 : 0);
        s.vx -= (a / n) * GRAVITY * dt;
        s.vz -= (b / n) * GRAVITY * dt;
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
    if (s.vy < 0.12) s.vy = 0;
    else s.y += 0.004;
    this.knocks.push({ k: depth > 0.02 ? 'splash' : 'stone', x: s.x, z: s.z, size: s.r * hit * 12 });
    if (depth > 0.02) this.ripple(s.x, s.z, s.r);
    if (hit < 0.55 || s.r < 0.03) return;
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
  /** Water finds its level: flow between neighbours, driven by the difference of surface. */
  private flow(dt: number, rain: number) {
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
    for (let z = 0; z < POOL; z++)
      for (let x = 0; x < POOL; x++) {
        const i = z * POOL + x,
          low = g[i];
        let d = w[i] - (fx[i] + fz[i] - (x ? fx[i - 1] : 0) - (z ? fz[i - POOL] : 0)) * k + rain * dt;
        if (this.spring[i]) d = Math.max(0, this.sea - low);
        // Below the level of the rivers, water seeps in through the walls of the hole. Above, it slowly drains away.
        else if (low < this.sea && low + d < this.sea) d += Math.min(0.03 * dt, this.sea - low - d);
        else d -= Math.min(d, 0.0016 * dt);
        w[i] = Math.max(0, d);
      }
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
        if (this.h[b] > this.h[a] || this.fixed[a] || this.fixed[b]) continue;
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
        if (this.fixed[j]) lost += v;
        else {
          this.h[j] += v;
          this.loose[j] = Math.max(0.004, this.loose[j] + v);
        }
      }
    this.h[i] += lost;
    this.wake(i % NODES, (i / NODES) | 0, R + 1);
  }
  private turn = 0;
  /** Earth drinks and dries. One row in eight per step is plenty. */
  private soak(dt: number, rain: number) {
    this.turn = (this.turn + 1) % 8;
    for (let z = this.turn; z < NODES; z += 8)
      for (let x = 0; x < NODES; x++) {
        const i = z * NODES + x,
          under = this.water[((z / COARSE) | 0) * POOL + ((x / COARSE) | 0)] > 0.006;
        this.wet[i] = clamp(this.wet[i] + (under ? 1.6 : rain > 0 ? rain * 14 : -0.008) * dt * 8, 0, 1);
        if (under && this.loose[i] > 0.02 && this.live[2] < 0) this.wake(x, z, 2);
      }
  }
  /** Average rise of each cell of the site since arrival, row by row. This is all that goes back to the map. */
  rise(): Float32Array {
    const out = new Float32Array(SITE * SITE);
    for (let z = 0; z < SITE; z++)
      for (let x = 0; x < SITE; x++) {
        let s = 0;
        for (let b = 0; b < FINE; b++)
          for (let a = 0; a < FINE; a++) {
            const i = (z * FINE + b) * NODES + x * FINE + a;
            s += this.h[i] - this.was[i];
          }
        out[z * SITE + x] = s / (FINE * FINE);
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
const clamp = (v: number, a: number, b: number) => (v < a ? a : Math.min(v, b));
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
