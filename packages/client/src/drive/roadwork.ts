/**
 * Building a street with one's own hands: the line of stakes that says where it goes and how high, the tarmac a paver
 * leaves behind its screed, the white lines, the poles and their wires. Pure calculation: the picture is in view/.
 * Everything is in cells of the site, like the ground itself.
 */
import { clamp, METRES } from './scale.ts';
import { COAT, FINE, NODES, SITE, type Soil } from './soil.ts';

/** Half the width of the lanes a hand-made street needs, and the pavement of the paver on each side of its middle. */
export const LANE = 0.25;
/** Half width of the screed: two passes make a street. */
export const SCREED = 0.135;
/** Thickness of the mat before the roller, and what the roller takes off it. */
export const MAT = 0.007,
  ROLLED = 0.0018;
/** What is scraped off before a street is built, in cells. */
const TOPSOIL = 0.011;
/** Steepest slope along a street. */
const GRADE = 0.09;

export interface Stake {
  x: number;
  z: number;
  /** Height of the finished ground there. */
  y: number;
}
/** Where a point is, seen from the line. */
export interface Fix {
  /** Way along the line, distance to its left (negative: right), and height the ground should have. */
  s: number;
  off: number;
  y: number;
  dx: number;
  dz: number;
}
/** Stakes joined by a string: corners are rounded, heights go evenly from one to the next. */
export class Survey {
  /** Points every tenth of a cell. */
  readonly path: Stake[] = [];
  readonly long: number;
  constructor(
    readonly stakes: Stake[],
    readonly round = 0.42,
  ) {
    const l = stakes,
      put = (x: number, z: number, y: number) => {
        const p = this.path[this.path.length - 1];
        if (!p || Math.hypot(p.x - x, p.z - z) > 1e-4) this.path.push({ x, z, y });
      },
      run = (a: Stake, b: Stake) => {
        const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) * 10));
        for (let k = 0; k <= n; k++)
          put(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, a.y + ((b.y - a.y) * k) / n);
      },
      toward = (a: Stake, b: Stake, d: number): Stake => {
        const n = Math.hypot(b.x - a.x, b.z - a.z) || 1,
          k = Math.min(0.5, d / n);
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: a.y + (b.y - a.y) * k };
      };
    let from = l[0];
    for (let i = 1; i < l.length; i++) {
      if (i === l.length - 1) {
        run(from, l[i]);
        break;
      }
      const a = toward(l[i], l[i - 1], round),
        b = toward(l[i], l[i + 1], round);
      run(from, a);
      for (let k = 1; k < 10; k++) {
        const t = k / 10,
          u = 1 - t;
        put(
          u * u * a.x + 2 * u * t * l[i].x + t * t * b.x,
          u * u * a.z + 2 * u * t * l[i].z + t * t * b.z,
          u * u * a.y + 2 * u * t * l[i].y + t * t * b.y,
        );
      }
      from = b;
    }
    let s = 0;
    for (let i = 1; i < this.path.length; i++)
      s += Math.hypot(this.path[i].x - this.path[i - 1].x, this.path[i].z - this.path[i - 1].z);
    this.long = s;
  }
  /** Nearest place on the line, or null when it is further than `reach`. */
  at(x: number, z: number, reach = 1): Fix | null {
    let best: Fix | null = null,
      far = reach,
      s = 0;
    for (let i = 1; i < this.path.length; i++) {
      const [a, b] = [this.path[i - 1], this.path[i]],
        [ux, uz] = [b.x - a.x, b.z - a.z],
        n = Math.hypot(ux, uz) || 1e-6,
        t = clamp(((x - a.x) * ux + (z - a.z) * uz) / (n * n), 0, 1),
        [px, pz] = [a.x + ux * t, a.z + uz * t],
        d = Math.hypot(x - px, z - pz);
      if (d < far) {
        far = d;
        const [dx, dz] = [ux / n, uz / n];
        best = { s: s + n * t, off: (x - px) * dz - (z - pz) * dx, y: a.y + (b.y - a.y) * t, dx, dz };
      }
      s += n;
    }
    return best;
  }
  /** Place at a distance along the line. */
  along(s: number): Stake & { dx: number; dz: number } {
    let left = clamp(s, 0, this.long);
    for (let i = 1; i < this.path.length; i++) {
      const [a, b] = [this.path[i - 1], this.path[i]],
        n = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6;
      if (left <= n || i === this.path.length - 1) {
        const t = Math.min(1, left / n);
        return {
          x: a.x + (b.x - a.x) * t,
          z: a.z + (b.z - a.z) * t,
          y: a.y + (b.y - a.y) * t,
          dx: (b.x - a.x) / n,
          dz: (b.z - a.z) / n,
        };
      }
      left -= n;
    }
    const p = this.path[0] ?? { x: 0, z: 0, y: 0 };
    return { ...p, dx: 0, dz: 1 };
  }
}
/**
 * Heights a surveyor would choose: they follow the ground, never steeper than a lorry likes, and start level with the
 * street the line leaves from. The rest lies a little under the grass: topsoil goes, tarmac comes.
 */
export function levels(points: [number, number][], y: (x: number, z: number) => number, fixed = false): Stake[] {
  const l = points.map(([x, z]) => ({ x, z, y: y(x, z) - TOPSOIL }));
  if (fixed && l.length) l[0].y += TOPSOIL;
  for (let pass = 0; pass < 40; pass++)
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]],
        most = Math.hypot(b.x - a.x, b.z - a.z) * GRADE,
        over = Math.abs(b.y - a.y) - most;
      if (over <= 1e-5) continue;
      const by = Math.sign(b.y - a.y) * over;
      // A street that is already there does not move.
      if (i === 1 && fixed) b.y -= by;
      else {
        a.y += by / 2;
        b.y -= by / 2;
      }
    }
  return l;
}

/** How far a street has come, from 0 to 1 at each step. */
export interface Progress {
  graded: number;
  paved: number;
  rolled: number;
  lined: number;
}
const near = (x: number, z: number) =>
  clamp(Math.round(z * FINE), 0, NODES - 1) * NODES + clamp(Math.round(x * FINE), 0, NODES - 1);
/** Measures the works against their line. */
export function inspect(soil: Soil, v: Survey, marks: Marks): Progress {
  let all = 0,
    flat = 0,
    tar = 0,
    hard = 0;
  for (let s = 0.05; s < v.long; s += 0.1) {
    const p = v.along(s);
    for (let o = -LANE + 0.05; o < LANE; o += 0.1) {
      const [x, z] = [p.x + p.dz * o, p.z - p.dx * o];
      if (x < 0.1 || z < 0.1 || x > SITE - 0.1 || z > SITE - 0.1) continue;
      const i = near(x, z);
      // A street that was there already asks for nothing.
      if (soil.paved[i] === 1 && !soil.skin[i]) continue;
      all++;
      if (soil.skin[i]) {
        tar++;
        flat++;
        if (soil.coat[i] === COAT.done) hard++;
      } else if (!soil.grass[i] && Math.abs(soil.h[i] - p.y) < 0.022) flat++;
    }
  }
  const n = Math.max(1, all);
  return {
    graded: flat / n,
    paved: tar / n,
    rolled: hard / n,
    lined: clamp(marks.along(v) / Math.max(0.1, v.long * 0.8), 0, 1),
  };
}

/** What a marking machine can paint. `on`, `off`: length of a stroke and of the gap after it, in cells. */
export const PATTERNS = {
  axis: { name: 'Axe discontinu', wide: 0.012, on: 0.3, off: 0.33, use: 'le milieu d’une rue' },
  line: { name: 'Ligne continue', wide: 0.012, on: 1, off: 0, use: 'interdire de doubler, ou border la chaussée' },
  zebra: { name: 'Passage piéton', wide: 0.26, on: 0.05, off: 0.05, use: 'traverser : roulez en travers de la rue' },
} as const;
export type Pattern = keyof typeof PATTERNS;
export const PATTERN_LIST = Object.keys(PATTERNS) as Pattern[];
/** A stroke of white paint, straight, from one point to another. */
export interface Stroke {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  w: number;
  k: Pattern;
}
/** White paint on the ground, stroke after stroke. */
export class Marks {
  readonly strokes: Stroke[] = [];
  /** Raised at each change, for the picture. */
  version = 0;
  private run = 0;
  private open: Stroke | null = null;
  private last: [number, number] | null = null;
  /** The gun leaves the line it was on: the next stroke starts elsewhere. */
  lift() {
    this.open = this.last = null;
    this.run = 0;
  }
  /** The gun is over `x, z`: paints while `on`, on what is hard. */
  spray(soil: Soil, x: number, z: number, k: Pattern, on: boolean) {
    const p = PATTERNS[k],
      was = this.last;
    this.last = [x, z];
    if (!on || !was) {
      this.open = null;
      this.run = 0;
      return;
    }
    const d = Math.hypot(x - was[0], z - was[1]);
    if (d < 1e-6) return;
    // Lifted and put down somewhere else: no line in between.
    if (d > 0.2) {
      this.open = null;
      this.run = 0;
      return;
    }
    this.run += d;
    const wet = this.run % (p.on + p.off) < p.on || !p.off;
    if (!wet || soil.paved[near(x, z)] !== 1) {
      this.open = null;
      return;
    }
    const o = this.open;
    if (o && o.k === k) {
      const [ax, az] = [o.x1 - o.x0, o.z1 - o.z0],
        [bx, bz] = [x - o.x0, z - o.z0],
        n = Math.hypot(ax, az),
        bend = n > 0.02 ? Math.abs(ax * bz - az * bx) / n : 0;
      // The stroke grows while the machine goes straight on; a bend starts the next one where it ends.
      if (bend < 0.0015) {
        o.x1 = x;
        o.z1 = z;
        this.version++;
        return;
      }
      this.open = { x0: o.x1, z0: o.z1, x1: x, z1: z, w: p.wide, k };
    } else this.open = { x0: was[0], z0: was[1], x1: x, z1: z, w: p.wide, k };
    this.strokes.push(this.open);
    this.version++;
  }
  /** Length of the line covered by a marking near its middle, gaps included. */
  along(v: Survey): number {
    const seen = new Set<number>();
    for (const o of this.strokes) {
      if (o.k === 'zebra') continue;
      const n = Math.max(1, Math.ceil(Math.hypot(o.x1 - o.x0, o.z1 - o.z0) / 0.05));
      for (let i = 0; i <= n; i++) {
        const f = v.at(o.x0 + ((o.x1 - o.x0) * i) / n, o.z0 + ((o.z1 - o.z0) * i) / n, 0.09);
        if (!f) continue;
        const [a, b] = [f.s, f.s + (o.k === 'axis' ? PATTERNS.axis.off : 0)];
        for (let s = Math.floor(a * 20); s <= Math.floor(b * 20); s++) if (s / 20 <= v.long) seen.add(s);
      }
    }
    return seen.size / 20;
  }
}

/** A pole in its hole. `a`: way its arm points. */
export interface Pole {
  x: number;
  z: number;
  y: number;
  a: number;
}
/** Longest span between two poles, in cells, and depth of their hole. */
export const SPAN = 4.2,
  HOLE = 0.16;
/** Poles in the order they were planted: wires join each one to the nearest of those before it, when it is close enough. */
export function wired(l: readonly Pole[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 1; i < l.length; i++) {
    let best = -1,
      far = SPAN;
    for (let j = 0; j < i; j++) {
      const d = Math.hypot(l[i].x - l[j].x, l[i].z - l[j].z);
      if (d < far) {
        far = d;
        best = j;
      }
    }
    if (best >= 0) out.push([best, i]);
  }
  return out;
}
/** Cells of the site under the wires, each one touching the next by a side: the current follows them. */
export function under(l: readonly Pole[]): number[] {
  const out = new Set<number>(),
    cell = (p: Pole) => [clamp(Math.floor(p.x), 0, SITE - 1), clamp(Math.floor(p.z), 0, SITE - 1)] as const;
  for (const p of l) {
    const [x, z] = cell(p);
    out.add(z * SITE + x);
  }
  for (const [a, b] of wired(l)) {
    let [x, z] = cell(l[a]);
    const [X, Z] = cell(l[b]),
      [dx, dz] = [Math.abs(X - x), Math.abs(Z - z)],
      [sx, sz] = [Math.sign(X - x), Math.sign(Z - z)];
    let [i, j] = [0, 0];
    while (i < dx || j < dz) {
      if (j >= dz || (i < dx && (i + 0.5) * dz <= (j + 0.5) * dx)) {
        x += sx;
        i++;
      } else {
        z += sz;
        j++;
      }
      out.add(z * SITE + x);
    }
  }
  return [...out];
}
/** Share of each cell of the site covered with new tarmac, and share of it that was rolled. */
export function streets(soil: Soil): [number, number][] {
  const all = new Float32Array(SITE * SITE),
    done = new Float32Array(SITE * SITE),
    out: [number, number][] = [];
  for (let i = 0; i < soil.skin.length; i++) {
    if (!soil.skin[i] || soil.paved[i] !== 1) continue;
    const [x, z] = [Math.floor((i % NODES) / FINE), Math.floor(((i / NODES) | 0) / FINE)];
    if (x >= SITE || z >= SITE) continue;
    all[z * SITE + x] += 1 / FINE ** 2;
    if (soil.coat[i] === COAT.done) done[z * SITE + x] += 1 / FINE ** 2;
  }
  all.forEach((v, n) => {
    if (v > 0) out.push([n, Math.round((done[n] / v) * 100)]);
  });
  return out.filter(([n]) => all[n] >= 0.05).map(([n, k]) => [n, k]);
}
/** How much of each cell the new tarmac covers. */
export function covered(soil: Soil): Float32Array {
  const all = new Float32Array(SITE * SITE);
  for (let i = 0; i < soil.skin.length; i++) {
    if (!soil.skin[i] || soil.paved[i] !== 1) continue;
    const [x, z] = [Math.floor((i % NODES) / FINE), Math.floor(((i / NODES) | 0) / FINE)];
    if (x < SITE && z < SITE) all[z * SITE + x] += 1 / FINE ** 2;
  }
  return all;
}
/** Tonnes of tarmac for a volume in cubed cells. */
export const tonnes = (vol: number) => vol * METRES ** 3 * 2.35;
