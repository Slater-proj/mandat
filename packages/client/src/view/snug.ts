/**
 * Drawings packed tight before they go to the graphics card. A builder writes the three corners of every triangle in full:
 * a town of thirty years filled four gigabytes that way, more than most cards hold, and every picture took seconds. Here a
 * corner shared by several triangles is written once, and what the eye cannot tell apart is written shorter.
 *
 * Each drawing also carries shorter lists of triangles, for when it is seen from afar: corners closer together than a pixel
 * become one, see `coarse`. The corners themselves stay the same, only the list changes: see `spare`.
 */
import * as T from 'three';

/** Corners closer than this, in cells, become one in each of the shorter lists. */
export const GRAINS = [0.012, 0.03, 0.07] as const;
/** Leaves, see mats.ts. */
const LEAF = -10;
/** Corners handled between two pauses. */
const PACE = 24_000;
/** Numbers per corner once written in full again. */
export const SIZES: Record<string, number> = { position: 3, normal: 3, color: 3, glow: 1, win: 3 };
/** Where each list starts, and how many corners it has: the whole one first, then one for each of `GRAINS`. */
type Runs = [number, number][];

const primes = [73856093, 19349663, 83492791, 2654435761, 1597334677, 3812015801, 2798796415];

/** The same drawing, tight. Its first list keeps the order of the triangles: whoever counts them can go on. */
export function* snugly(g: T.BufferGeometry): Generator<void, T.BufferGeometry, void> {
  const names = ['position', 'normal', 'color', 'glow', 'win'] as const,
    from = names.map((n) => g.getAttribute(n) as T.BufferAttribute | undefined);
  if (g.index || from.some((a) => !a || !(a.array instanceof Float32Array))) return g;
  const [P, N, C, G, W] = from.map((a) => a!.array as Float32Array),
    n = G.length,
    bits = [P, C, W].map((a) => new Int32Array(a.buffer, a.byteOffset, a.length)),
    light = new Int32Array(G.buffer, G.byteOffset, n),
    way = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const at = (k: number) => Math.round(N[i * 3 + k] * 127) & 255;
    way[i] = at(0) | (at(1) << 8) | (at(2) << 16);
  }
  yield;
  let room = 1024;
  while (room < n * 2) room *= 2;
  const mask = room - 1,
    table = new Int32Array(room).fill(-1),
    corner = new Int32Array(n),
    first: number[] = [],
    [p, c, w] = bits;
  for (let i = 0; i < n; i++) {
    if (i % PACE === PACE - 1) yield;
    const a = i * 3;
    let h =
      Math.imul(p[a], primes[0]) ^
      Math.imul(p[a + 1], primes[1]) ^
      Math.imul(p[a + 2], primes[2]) ^
      Math.imul(way[i], primes[3]) ^
      Math.imul(c[a], primes[4]) ^
      Math.imul(w[a + 1], primes[5]) ^
      Math.imul(light[i], primes[6]);
    h = (h ^ (h >>> 15)) & mask;
    for (; ; h = (h + 1) & mask) {
      const o = table[h];
      if (o < 0) {
        table[h] = first.length;
        corner[i] = first.length;
        first.push(i);
        break;
      }
      const j = first[o],
        b = j * 3;
      if (
        p[a] === p[b] &&
        p[a + 1] === p[b + 1] &&
        p[a + 2] === p[b + 2] &&
        way[i] === way[j] &&
        light[i] === light[j] &&
        c[a] === c[b] &&
        c[a + 1] === c[b + 1] &&
        c[a + 2] === c[b + 2] &&
        w[a] === w[b] &&
        w[a + 1] === w[b + 1] &&
        w[a + 2] === w[b + 2]
      ) {
        corner[i] = o;
        break;
      }
    }
  }
  yield;
  const m = first.length,
    list = (l: ArrayLike<number>) => new T.BufferAttribute(m > 65535 ? new Uint32Array(l) : new Uint16Array(l), 1),
    out = new T.BufferGeometry(),
    [pos, nor, col, glow, win] = [
      new Float32Array(m * 3),
      new Int8Array(m * 4),
      new Float32Array(m * 3),
      new Float32Array(m),
      new Float32Array(m * 4),
    ];
  yield;
  for (let i = 0; i < m; i++) {
    const a = first[i] * 3;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = P[a + k];
      col[i * 3 + k] = C[a + k];
      nor[i * 4 + k] = Math.round(N[a + k] * 127);
      win[i * 4 + k] = W[a + k];
    }
    glow[i] = G[first[i]];
  }
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 4, true));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.setAttribute('glow', new T.BufferAttribute(glow, 1));
  out.setAttribute('win', new T.Float16BufferAttribute(win, 4));
  yield;
  const thick = yield* thickness(pos, glow, corner),
    lists = [corner as ArrayLike<number>],
    runs: Runs = [[0, n]];
  for (const e of GRAINS) {
    const l = yield* coarse(e, corner, pos, nor, col, glow, win, thick),
      [at, long] = runs.at(-1)!;
    // Hardly shorter: the list before does as well.
    if (l.length > long * 0.85) runs.push([at, long]);
    else {
      runs.push([lists.reduce((q, x) => q + x.length, 0), l.length]);
      lists.push(l);
    }
  }
  const all = new Uint32Array(lists.reduce((q, x) => q + x.length, 0));
  let at = 0;
  for (const l of lists) {
    all.set(l, at);
    at += l.length;
  }
  out.setIndex(list(all));
  out.setDrawRange(0, n);
  out.userData = { ...g.userData, runs };
  out.boundingBox = g.boundingBox;
  out.boundingSphere = g.boundingSphere;
  return out;
}
/** The same at once. */
export function snug(g: T.BufferGeometry): T.BufferGeometry {
  const job = snugly(g);
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}
/**
 * How thick the piece of each corner is: the middle one of its three sides, so that a long bar is as thin as it looks and a
 * pane is not. A piece is made of the triangles that touch: a facet of a dome is small, the dome is not. Leaves never count
 * as thin: they are small, the crown they make is not.
 */
function* thickness(P: Float32Array, G: Float32Array, corner: ArrayLike<number>) {
  const m = G.length,
    boss = new Int32Array(m),
    find = (i: number) => {
      while (boss[i] !== i) i = boss[i] = boss[boss[i]];
      return i;
    },
    join = (a: number, b: number) => {
      boss[find(a)] = find(b);
    },
    here = new Map<number, number>();
  for (let i = 0; i < m; i++) boss[i] = i;
  // Corners at the same place belong together, whatever way they face.
  for (let i = 0; i < m; i++) {
    if (i % PACE === PACE - 1) yield;
    const key =
        Math.round(P[i * 3] * 5e3) * 4e9 + Math.round(P[i * 3 + 1] * 5e3) * 6e4 + Math.round(P[i * 3 + 2] * 5e3),
      o = here.get(key);
    if (o === undefined) here.set(key, i);
    else join(i, o);
  }
  yield;
  for (let i = 0; i < corner.length; i += 3) {
    join(corner[i], corner[i + 1]);
    join(corner[i], corner[i + 2]);
  }
  yield;
  const low = new Float32Array(m * 3).fill(1e9),
    high = new Float32Array(m * 3).fill(-1e9),
    leaf = new Uint8Array(m),
    out = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const b = find(i);
    if (G[i] === LEAF) leaf[b] = 1;
    for (let k = 0; k < 3; k++) {
      low[b * 3 + k] = Math.min(low[b * 3 + k], P[i * 3 + k]);
      high[b * 3 + k] = Math.max(high[b * 3 + k], P[i * 3 + k]);
    }
  }
  for (let i = 0; i < m; i++) {
    const b = find(i) * 3,
      [x, y, z] = [high[b] - low[b], high[b + 1] - low[b + 1], high[b + 2] - low[b + 2]];
    out[i] = leaf[b / 3] ? 1e9 : x + y + z - Math.max(x, y, z) - Math.min(x, y, z);
  }
  return out;
}
/**
 * A list of triangles for the far view. Pieces thinner than half of `e` are left out. Of what remains, corners in the same
 * cube of side `e` become one, whichever is nearest to its middle; what has no surface left is dropped. Corners that face
 * another way, or are of another colour, stay apart; so do two flat things lying one on the other, a painted line and its
 * tarmac.
 */
function* coarse(
  e: number,
  from: ArrayLike<number>,
  P: Float32Array,
  N: Int8Array,
  C: Float32Array,
  G: Float32Array,
  W: Float32Array,
  thick: Float32Array,
) {
  const m = G.length,
    boss = new Int32Array(m).fill(-1),
    here = new Map<number, number>(),
    middle = new Int32Array(m).fill(-1),
    layer = Math.max(1e-3, e / 8),
    shades = e > 0.02 ? 6 : 12;
  for (let i = 0; i < m; i++) {
    if (i % PACE === PACE - 1) yield;
    if (thick[i] < e / 2) continue;
    const [a, b, w] = [i * 3, i * 4, i * 4];
    // Two numbers that mix everything told apart: together they never meet by chance.
    let [h, g] = [Math.round(G[i] * 64) | 0, 0];
    const mix = (v: number) => {
      h = Math.imul(h ^ v, 0x5bd1e995);
      h ^= h >>> 15;
      g = Math.imul(g ^ (v + 0x9e37), 0x1b873593);
      g ^= g >>> 13;
    };
    if (W[w + 2] > 0) for (let k = 0; k < 3; k++) mix(Math.round(W[w + k] * 256));
    else mix(Math.round(W[w + 2] * 20));
    for (let k = 0; k < 3; k++) {
      mix(Math.abs(N[b + k]) === 127 ? Math.round(P[a + k] / layer) : Math.floor(P[a + k] / e));
      mix(Math.round(N[b + k] / 85) + 8 * Math.round(C[a + k] * shades));
    }
    const key = (h >>> 0) * 0x200000 + (g & 0x1fffff),
      o = here.get(key) ?? i;
    if (o === i) here.set(key, i);
    boss[i] = o;
    // Whoever is nearest to the middle speaks for all of them.
    if (middle[o] < 0 || distance(P, i, e) < distance(P, middle[o], e)) middle[o] = i;
  }
  yield;
  const out: number[] = [];
  for (let i = 0; i < from.length; i += 3) {
    const [a, b, c] = [boss[from[i]], boss[from[i + 1]], boss[from[i + 2]]];
    if (a >= 0 && a !== b && b !== c && a !== c) out.push(middle[a], middle[b], middle[c]);
  }
  return out;
}
/** From the middle of its cube. */
const distance = (P: Float32Array, i: number, e: number) => {
  let d = 0;
  for (let k = 0; k < 3; k++) {
    const q = P[i * 3 + k] / e;
    d += (q - Math.floor(q) - 0.5) ** 2;
  }
  return d;
};

/** Which list will do when a pixel covers this much, in cells: 0 for the whole one. */
export function lost(pixel: number) {
  let q = 0;
  while (q < GRAINS.length && GRAINS[q] < pixel) q++;
  return q;
}
/** The list drawn in every picture, and in every shadow. `lost` is null on the ground: each batch then has its own. */
export const seen: { lost: number | null; shadow: number } = { lost: 0, shadow: 0 };
/** Draws a batch with the list that will do. On the ground `mesh.userData.lost` says which. */
export function spare<M extends T.Mesh>(mesh: M): M {
  const show = (q: number) => {
      const r = (mesh.geometry.userData.runs as Runs | undefined)?.[q];
      if (r) mesh.geometry.setDrawRange(...r);
    },
    back = () => show(0);
  mesh.onBeforeRender = () => show(seen.lost ?? mesh.userData.lost ?? 0);
  mesh.onAfterRender = back;
  mesh.onBeforeShadow = () => show(seen.shadow);
  mesh.onAfterShadow = back;
  return mesh;
}
/** Triangles of a drawing, without the lists for the far view. */
export const size = (g: T.BufferGeometry) =>
  Math.min(g.drawRange.count, (g.index ?? g.getAttribute('position')).count) / 3;
/** Written in full again, three corners for each triangle, for whoever takes it to pieces. */
export function loose(g: T.BufferGeometry): T.BufferGeometry {
  const out = new T.BufferGeometry(),
    n = size(g) * 3;
  for (const [name, k] of Object.entries(SIZES)) {
    const a = g.getAttribute(name);
    if (!a) continue;
    const l = new Float32Array(n * k);
    for (let i = 0; i < n; i++) {
      const v = g.index ? g.index.getX(i) : i;
      for (let j = 0; j < k; j++) l[i * k + j] = a.getComponent(v, j);
    }
    out.setAttribute(name, new T.BufferAttribute(l, k));
  }
  return out;
}
