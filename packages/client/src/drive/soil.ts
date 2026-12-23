/**
 * Earth, stones and water of a building site, at the scale of a bucket. Pure calculation: no drawing, no network, so
 * that tests can weigh it. The rule behind everything: earth is moved, never made. What leaves the ground is in the
 * bucket, in the air, or further on.
 */

/** Side of the site in map cells, and samples per cell. Water runs on a grid twice as coarse. */
export const SITE = 12;
export const FINE = 24;
export const NODES = SITE * FINE + 1;
const POOL = SITE * (FINE / 2) + 1,
  D = 1 / FINE,
  /** Surface of one sample. */
  AREA = D * D,
  GRAVITY = 3.4;
/** Slope that still holds, as rise over run: heaped earth, untouched ground, and both once soaked. */
const LOOSE = 0.68,
  FIRM = 1.9,
  MUD = 0.24;

export interface Stone {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  /** Rolled angle, for drawing. */
  a: number;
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
  hold: { load: number };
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
  /** Raised at every change of the ground: tells the picture to refresh. */
  version = 0;
  /** Part of the site still moving: x0, z0, x1, z1. */
  private live = [NODES, NODES, -1, -1];
  private rnd: () => number;
  private dugSince = 0;

  constructor(q: SiteInit) {
    this.sea = q.sea;
    this.rnd = q.rnd;
    for (let z = 0; z < NODES; z++)
      for (let x = 0; x < NODES; x++) {
        const i = z * NODES + x;
        this.h[i] = this.was[i] = q.ground(x * D, z * D);
        this.wet[i] = q.wet;
        this.paved[i] = q.paved?.(Math.floor(x * D), Math.floor(z * D)) ? 1 : 0;
        // The rim is held in place: beyond it, the map goes on.
        this.fixed[i] =
          x < 2 || z < 2 || x > NODES - 3 || z > NODES - 3 || this.guarded(q.locked, x * D, z * D) ? 1 : 0;
      }
    for (let z = 0; z < POOL; z++)
      for (let x = 0; x < POOL; x++) {
        const depth = q.sea - this.h[z * 2 * NODES + x * 2];
        if (depth > 0.02) {
          this.water[z * POOL + x] = depth;
          this.spring[z * POOL + x] = 1;
        }
      }
    for (let n = 0; n < 26; n++) this.stone(q.rnd() * SITE, q.rnd() * SITE, 0.02 + q.rnd() ** 3 * 0.05);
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
    this.stones.push({ x, y: this.y(x, z) + r * 0.6, z, vx: 0, vy: 0, vz: 0, r, a: this.rnd() * 6, held: false });
  }
  /** Height of the ground between samples. */
  y(x: number, z: number) {
    return bilinear(this.h, NODES, x * FINE, z * FINE);
  }
  /** Depth of water above the ground. */
  depth(x: number, z: number) {
    return bilinear(this.water, POOL, (x * FINE) / 2, (z * FINE) / 2);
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
  private wake(x: number, z: number, r: number) {
    const l = this.live;
    l[0] = Math.max(1, Math.min(l[0], x - r));
    l[1] = Math.max(1, Math.min(l[1], z - r));
    l[2] = Math.min(NODES - 2, Math.max(l[2], x + r));
    l[3] = Math.min(NODES - 2, Math.max(l[3], z + r));
    this.version++;
  }
  /**
   * An edge passes under the ground: takes what stands above it, over `wide` on each side of the direction `dx, dz` and
   * `long` behind the lip. Returns the volume taken, at most `room`.
   */
  cut(x: number, z: number, dx: number, dz: number, wide: number, long: number, lip: number, room: number): number {
    if (room <= 0) return 0;
    const R = Math.ceil(Math.hypot(wide, long) * FINE) + 1,
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE),
      hit: number[] = [];
    let want = 0;
    for (let b = Math.max(0, Z - R); b <= Math.min(NODES - 1, Z + R); b++)
      for (let a = Math.max(0, X - R); a <= Math.min(NODES - 1, X + R); a++) {
        const i = b * NODES + a,
          ex = a * D - x,
          ez = b * D - z,
          along = ex * dx + ez * dz,
          side = Math.abs(ex * dz - ez * dx);
        if (this.fixed[i] || along > D || along < -long || side > wide || this.h[i] <= lip) continue;
        hit.push(i);
        want += this.h[i] - lip;
      }
    if (!hit.length) return 0;
    const k = Math.min(1, room / (want * AREA));
    for (const i of hit) {
      const take = (this.h[i] - lip) * k;
      this.h[i] -= take;
      this.loose[i] = Math.max(0, this.loose[i] - take) + 0.012;
    }
    this.wake(X, Z, R + 3);
    const vol = want * AREA * k;
    // Digging brings stones up, now and then.
    this.dugSince += vol;
    if (this.dugSince > 0.012 && this.rnd() < 0.25) {
      this.dugSince = 0;
      this.stone(x + dx * 0.05, z + dz * 0.05, 0.016 + this.rnd() ** 2 * 0.045);
    }
    return vol;
  }
  /** Puts loose earth down in a small mound. Refused by locked ground: it then slides to the nearest free sample. */
  pour(x: number, z: number, vol: number, r = 0.1) {
    const R = Math.ceil(r * FINE),
      X = Math.round(x * FINE),
      Z = Math.round(z * FINE),
      l: [number, number][] = [];
    let sum = 0;
    for (let q = R; !l.length && q < NODES; q *= 2)
      for (let b = Math.max(2, Z - q); b <= Math.min(NODES - 3, Z + q); b++)
        for (let a = Math.max(2, X - q); a <= Math.min(NODES - 3, X + q); a++) {
          const d = Math.hypot(a - X, b - Z) / (q + 0.5);
          if (d >= 1 || this.fixed[b * NODES + a]) continue;
          const w = (1 - d * d) ** 2;
          l.push([b * NODES + a, w]);
          sum += w;
        }
    if (!sum) return;
    for (const [i, w] of l) {
      const up = (vol * w) / sum / AREA;
      this.h[i] += up;
      this.loose[i] += up;
    }
    this.wake(X, Z, R + 3);
  }
  /** A wheel or a track passes: the ground gives way under it and rises on both sides. */
  press(x: number, z: number, dx: number, dz: number, amount: number) {
    const i = Math.round(z * FINE) * NODES + Math.round(x * FINE);
    if (!this.h[i] || this.fixed[i]) return;
    const soft = Math.min(1, this.loose[i] * 14 + this.wet[i] * 0.5),
      give = Math.min(amount * soft, Math.max(0, this.h[i] - this.was[i] + 0.05 + this.loose[i]));
    if (give < 1e-5) return;
    const u = i + Math.round(dz * 2.2) - Math.round(dx * 2.2) * NODES,
      v = i - Math.round(dz * 2.2) + Math.round(dx * 2.2) * NODES;
    if (u < 0 || v < 0 || u >= this.h.length || v >= this.h.length || this.fixed[u] || this.fixed[v]) return;
    this.h[i] -= give;
    this.h[u] += give / 2;
    this.h[v] += give / 2;
    this.loose[i] = Math.max(0.004, this.loose[i] - give);
    this.wake(Math.round(x * FINE), Math.round(z * FINE), 3);
  }
  /** Throws earth in the air: it will land by itself. */
  spill(x: number, y: number, z: number, vx: number, vz: number, vol: number) {
    if (this.clods.length > 500) return this.pour(x, z, vol);
    this.clods.push({ x, y, z, vx, vy: -0.1, vz, vol });
  }

  step(dt: number, rain: number) {
    this.fly(dt);
    for (let n = 0; n < 3; n++) this.settle();
    this.roll(dt);
    // Water needs short steps to stay calm.
    const k = Math.max(1, Math.ceil(dt / 0.012));
    for (let n = 0; n < k; n++) this.flow(dt / k, rain);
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
      if (b) b.hold.load += c.vol;
      else if (c.y > this.y(c.x, c.z)) continue;
      else this.pour(c.x, c.z, c.vol, 0.075);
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
  private hold(i: number) {
    const w = this.wet[i],
      base = this.loose[i] > 0.006 ? LOOSE : FIRM;
    // A little water glues earth together, a lot turns it into mud.
    return w < 0.45 ? base * (1 + w * 0.9) : base * 1.4 + (MUD - base * 1.4) * Math.min(1, (w - 0.45) / 0.5);
  }
  /** Slides whatever is too steep, on the part of the site that moved. */
  private settle() {
    const [x0, z0, x1, z1] = this.live;
    if (x1 < x0) return;
    const { h, loose, fixed } = this;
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
            run = RUN[n];
          if (fixed[j]) continue;
          const d = h[i] - h[j],
            top = d > 0 ? i : j,
            low = d > 0 ? j : i,
            over = Math.abs(d) - this.hold(top) * run;
          if (over < 4e-4) continue;
          const move = over * 0.22;
          h[top] -= move;
          h[low] += move;
          loose[low] += move;
          loose[top] = Math.max(0.008, loose[top] - move);
          X0 = Math.min(X0, x);
          X1 = Math.max(X1, x);
          Z0 = Math.min(Z0, z);
          Z1 = Math.max(Z1, z);
        }
      }
    this.live = [NODES, NODES, -1, -1];
    if (X1 >= 0) this.wake((X0 + X1) >> 1, (Z0 + Z1) >> 1, (Math.max(X1 - X0, Z1 - Z0) >> 1) + 3);
  }
  private roll(dt: number) {
    for (const s of this.stones) {
      if (s.held) continue;
      const g = this.y(s.x, s.z) + s.r * 0.6;
      if (s.y > g + 0.004) {
        s.vy -= GRAVITY * dt;
        s.y += s.vy * dt;
      }
      if (s.y <= g + 0.004) {
        const [a, b] = this.slope(s.x, s.z),
          steep = Math.hypot(a, b),
          drag = this.depth(s.x, s.z) > s.r ? 5 : 2.2;
        if (s.vy < -0.3) s.vy *= -0.25;
        else s.vy = 0;
        s.y = Math.max(g, s.y);
        // Small slopes do not move a stone: it sits in its own dent.
        if (steep > 0.32) {
          s.vx -= (a / (1 + steep)) * GRAVITY * dt;
          s.vz -= (b / (1 + steep)) * GRAVITY * dt;
        }
        const k = Math.exp(-dt * (steep > 0.32 ? drag * 0.5 : drag * 2.4));
        s.vx *= k;
        s.vz *= k;
      }
      s.x = clamp(s.x + s.vx * dt, 0.1, SITE - 0.1);
      s.z = clamp(s.z + s.vz * dt, 0.1, SITE - 0.1);
      s.a += (Math.hypot(s.vx, s.vz) / s.r) * dt;
    }
  }
  /** Water finds its level: flow between neighbours, driven by the difference of surface. */
  private flow(dt: number, rain: number) {
    const { water: w, fx, fz, h } = this,
      cell = D * 2,
      pull = (GRAVITY * dt) / cell,
      g = this.bed;
    for (let z = 0; z < POOL; z++) for (let x = 0; x < POOL; x++) g[z * POOL + x] = h[z * 2 * NODES + x * 2];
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
  private turn = 0;
  /** Earth drinks and dries. One row in eight per step is plenty. */
  private soak(dt: number, rain: number) {
    this.turn = (this.turn + 1) % 8;
    for (let z = this.turn; z < NODES; z += 8)
      for (let x = 0; x < NODES; x++) {
        const i = z * NODES + x,
          under = this.water[(z >> 1) * POOL + (x >> 1)] > 0.006;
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
