/**
 * What holds a building up, as blocks of about a metre: walls, floors and partitions, each with the strength of what it
 * is made of. A machine breaks one block at a time; whatever has lost its way down to the ground falls. Pure
 * calculation, in the frame of the model: the picture is in view/wreck.ts.
 */
import { clamp } from './scale.ts';

export const WALL = 1,
  FLOOR = 2,
  INNER = 3;
/** Work it takes to break a block, in kilojoules. */
const TOUGH = [0, 24, 15, 7],
  /** Height of a storey, in cells. */
  STOREY = 0.3,
  /** Blocks between two partitions, and how far a floor may reach out beyond what it was built for. */
  ROOM = 4,
  SPARE = 1,
  /** Share of a level that has to stand for the rest to stay on top of it. */
  CARRIES = 0.34;

export interface Block {
  i: number;
  /** Seconds before it lets go. */
  wait: number;
}

export class Frame {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly kind: Uint8Array;
  private hp: Float32Array;
  /** Steps out from a post that each block stands on, as built and today. */
  private built: Uint8Array;
  /** Blocks that carry, level by level, on the first day. */
  private carried: number[];
  private rnd = 1;
  /** `walls`: blocks the model passes through; `size`: side of a block; `strong`: 1 for a house, more for a tower. */
  constructor(
    walls: Iterable<number>,
    dims: [number, number, number],
    readonly size: number,
    strong = 1,
  ) {
    [this.nx, this.ny, this.nz] = dims;
    const n = this.nx * this.ny * this.nz;
    this.kind = new Uint8Array(n);
    this.hp = new Float32Array(n);
    for (const i of walls) this.kind[i] = WALL;
    this.fit();
    for (let i = 0; i < n; i++) this.hp[i] = TOUGH[this.kind[i]] * strong;
    this.built = this.lean();
    this.carried = this.bearing();
  }
  index(x: number, y: number, z: number) {
    return x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz
      ? -1
      : (y * this.nz + z) * this.nx + x;
  }
  place(i: number): [number, number, number] {
    const x = i % this.nx,
      r = (i / this.nx) | 0;
    return [x, (r / this.nz) | 0, r % this.nz];
  }
  /** Is this level the one of a floor? */
  storey(y: number) {
    const s = this.size;
    return y > 0 && Math.floor((y * s) / STOREY) !== Math.floor(((y - 1) * s) / STOREY);
  }
  /** Rooms: what the walls close in, with something overhead. Floors at every storey, partitions between them. */
  private fit() {
    const { nx, ny, nz, kind } = this,
      out = new Uint8Array(nx * nz),
      roof = new Uint8Array(nx * nz);
    for (let y = ny - 1; y >= 0; y--) {
      const at = y * nz * nx;
      out.fill(0);
      const l: number[] = [],
        see = (x: number, z: number) => {
          const c = z * nx + x;
          if (x < 0 || z < 0 || x >= nx || z >= nz || out[c] || kind[at + c] === WALL) return;
          out[c] = 1;
          l.push(c);
        };
      for (let x = 0; x < nx; x++) {
        see(x, 0);
        see(x, nz - 1);
      }
      for (let z = 0; z < nz; z++) {
        see(0, z);
        see(nx - 1, z);
      }
      while (l.length) {
        const c = l.pop()!,
          [x, z] = [c % nx, (c / nx) | 0];
        see(x + 1, z);
        see(x - 1, z);
        see(x, z + 1);
        see(x, z - 1);
      }
      for (let c = 0; c < nx * nz; c++) {
        if (kind[at + c] === WALL) roof[c] = 1;
        else if (!out[c] && roof[c])
          kind[at + c] = this.storey(y) ? FLOOR : (c % nx) % ROOM === 2 || ((c / nx) | 0) % ROOM === 2 ? INNER : 0;
      }
    }
  }
  /** Steps from each block to the nearest post that goes straight down to the ground; 255 when there is no way at all. */
  private lean(): Uint8Array {
    const { nx, ny, nz, kind } = this,
      far = new Uint8Array(kind.length).fill(255),
      by: number[][] = [[]];
    for (let c = 0; c < nx * nz; c++)
      if (kind[c]) {
        far[c] = 0;
        by[0].push(c);
      }
    for (let d = 0; d < by.length; d++)
      for (const i of by[d] ?? []) {
        if (far[i] !== d) continue;
        const [x, y, z] = this.place(i),
          go = (X: number, Y: number, Z: number, cost: number) => {
            const j = this.index(X, Y, Z),
              // Floors and partitions are laid against the walls: they do not hold them up.
              to = d + cost + (cost && kind[i] !== WALL && kind[j] === WALL ? 2 : 0);
            if (j < 0 || !kind[j] || far[j] <= to || to > 254) return;
            far[j] = to;
            if (!by[to]) by[to] = [];
            by[to].push(j);
          };
        if (y + 1 < ny) go(x, y + 1, z, 0);
        go(x + 1, y, z, 1);
        go(x - 1, y, z, 1);
        go(x, y, z + 1, 1);
        go(x, y, z - 1, 1);
        // Hung from above: a balcony, the wall over a breach.
        go(x, y - 1, z, 1);
        // Slanted roofs and stairs only touch by an edge.
        for (const a of [-1, 1]) {
          go(x + a, y + 1, z, 1);
          go(x, y + 1, z + a, 1);
        }
      }
    return far;
  }
  private bearing() {
    const n = this.nx * this.nz,
      l: number[] = [];
    for (let y = 0; y < this.ny; y++) {
      let s = 0;
      for (let c = 0; c < n; c++) if (this.kind[y * n + c] === WALL || this.kind[y * n + c] === INNER) s++;
      l.push(s);
    }
    return l;
  }
  /** Blows `work` kilojoules against a block. True once it gives way. */
  strike(i: number, work: number): boolean {
    if (!this.kind[i]) return false;
    this.hp[i] -= work;
    if (this.hp[i] > 0) return false;
    this.kind[i] = 0;
    // Bricks around a hole hold by nothing on one side.
    const [x, y, z] = this.place(i);
    for (const [a, b, c] of BESIDE) {
      const j = this.index(x + a, y + b, z + c);
      if (j >= 0) this.hp[j] *= 0.6;
    }
    return true;
  }
  private luck() {
    this.rnd = (this.rnd * 16807) % 2147483647;
    return this.rnd / 2147483647;
  }
  /** What falls now that something is missing. Those blocks are gone from the building at once. */
  drop(): Block[] {
    const { kind } = this,
      n = this.nx * this.nz,
      now = this.lean(),
      out: Block[] = [],
      standing = this.bearing();
    // Too little left at one level: everything above comes down with it.
    let weak = this.ny;
    for (let y = 0; y < this.ny; y++)
      if (this.carried[y] > 3 && standing[y] < this.carried[y] * CARRIES) {
        weak = y;
        break;
      }
    for (let i = 0; i < kind.length; i++) {
      if (!kind[i]) continue;
      const y = (i / n) | 0;
      if (y >= weak) out.push({ i, wait: this.luck() * 0.16 + (y - weak) * 0.012 });
      else if (now[i] === 255) out.push({ i, wait: this.luck() * 0.12 });
      else if (now[i] > Math.max(this.built[i], 1) + SPARE)
        out.push({ i, wait: 0.15 + this.luck() * 0.8 + clamp(4 - now[i] + this.built[i], 0, 4) * 0.3 });
    }
    for (const b of out) kind[b.i] = 0;
    return out;
  }
  /** Share of the building still up, 0 to 1. */
  left(from: number) {
    let n = 0;
    for (const k of this.kind) if (k) n++;
    return from ? n / from : 0;
  }
  get count() {
    let n = 0;
    for (const k of this.kind) if (k) n++;
    return n;
  }
}
const BESIDE = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
