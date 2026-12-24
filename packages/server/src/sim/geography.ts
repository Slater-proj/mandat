/**
 * How a region comes to be, in the order nature works: plates and volcanoes raise the ground, the sea takes the low
 * side, rain wears everything down, springs born on the heights find their way to the coast, and only then do people
 * and forests settle where the land suits them. Everything follows from the seed.
 */
import {
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  LANDSCAPES,
  type Landscape,
  MAP,
  type PlaceDTO,
  SUMMIT,
  TREELINE,
  WATER,
} from '@mandat/shared';
import { clamp, lerp, type Rng } from './rng.ts';
import { erode, neighbors4, noise, seedFlora } from './terrain.ts';

type Noise = ReturnType<typeof noise>;

/** Share of the map under the sea. Most of the land has to stay fit for towns. */
const SEA: Record<Landscape, number> = {
  alps: 0.17,
  volcano: 0.19,
  massif: 0.15,
  rift: 0.13,
  isles: 0.27,
  delta: 0.19,
};
/** Altitude towns like. */
const PLAIN = 5.2;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** 1 on the crests of a noise, 0 in its valleys. */
const ridged = (n: number) => 1 - Math.abs(n * 2 - 1);

const NAMES = {
  range: ['Les Aiguilles', 'La Chaîne des Loups', 'Les Dents-Blanches', 'Les Hauts de Sorne', 'La Barre d’Orval'],
  volcano: ['Le Vieux Brasier', 'Le Mont Cendre', 'Le Puy Noir', 'Le Chaudron', 'Le Mont Sourd'],
  massif: ['Les Monts Bossus', 'Le Haut-Plateau', 'Les Ballons de Vaire', 'Les Vieux Monts'],
  lake: ['Lac de Brune', 'Lac des Brumes', 'Lac de Sainte-Orle', 'Le Grand Lac', 'Lac d’Argent', 'Lac de Varse'],
  sea: ['Mer d’Opale', 'Golfe des Vents', 'Mer de Sarn', 'Baie des Naufragés', 'Mer Claire'],
  river: ['La Vive', 'L’Orne', 'La Sarde', 'Le Tarnel', 'La Belle-Eau', 'L’Aubette', 'Le Gour', 'La Dormante'],
  isle: ['Île aux Oiseaux', 'Île du Phare', 'Île Rousse', 'Les Sœurs', 'Île Perdue', 'Île au Sel'],
};

/** Coordinates of the region: `s` runs from the mountains to the sea, `l` along the coast, both bent by noise. */
interface Frame {
  s: Float32Array;
  l: Float32Array;
  /** The shore, along `s`. */
  coast: number;
  /** Unit vector towards the sea. */
  dx: number;
  dy: number;
}
function frame(rng: Rng, kind: Landscape): Frame {
  // The sea lies along one side of the map, never exactly parallel to it.
  const way = (rng.int(0, 3) * Math.PI) / 2 + rng.range(-0.42, 0.42),
    dx = Math.cos(way),
    dy = Math.sin(way),
    big = [noise(rng, 4), noise(rng, 4)],
    small = [noise(rng, 11), noise(rng, 11)],
    // Bays and headlands: a coast of islands is far more ragged.
    bend = kind === 'isles' ? 46 : 26,
    s = new Float32Array(CELLS),
    l = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const u = cx(i) / MAP,
      v = cy(i) / MAP,
      X = cx(i) - MAP / 2 + (big[0](u, v) - 0.5) * bend + (small[0](u, v) - 0.5) * 14,
      Y = cy(i) - MAP / 2 + (big[1](u, v) - 0.5) * bend + (small[1](u, v) - 0.5) * 14;
    s[i] = X * dx + Y * dy;
    l[i] = -X * dy + Y * dx;
  }
  // The shore is placed where it leaves the wanted share of water: no map is drowned, none is dry.
  const coast = Float32Array.from(s).sort()[Math.floor(CELLS * (1 - SEA[kind]))];
  return { s, l, coast, dx, dy };
}

/** Bedrock before any rain, in steps of height. */
function bedrock(rng: Rng, kind: Landscape, F: Frame, places: PlaceDTO[]): Float32Array {
  const f = new Float32Array(CELLS),
    o = [4, 9, 20].map((k) => noise(rng, k)),
    crest = [noise(rng, 5), noise(rng, 11), noise(rng, 24)],
    cliff = noise(rng, 7),
    lift = uplift(rng, kind, F, crest, places),
    flat = kind === 'delta' ? 0.45 : 1;
  for (let i = 0; i < CELLS; i++) {
    const u = cx(i) / MAP,
      v = cy(i) / MAP,
      inland = F.coast - F.s[i];
    if (inland < 0) {
      f[i] = Math.max(0, WATER - 0.7 + inland * 0.16);
      continue;
    }
    const roll = o[0](u, v) * 0.55 + o[1](u, v) * 0.3 + o[2](u, v) * 0.15,
      // Beaches here, cliffs there.
      bluff = smooth(0.58, 0.8, cliff(u, v)) * 5 * smooth(0, 2.5, inland) * (1 - smooth(8, 26, inland));
    f[i] = WATER + 0.3 + Math.min(1.5, inland * 0.22) + roll * 5.4 * flat * smooth(2, 30, inland) + bluff;
  }
  for (let i = 0; i < CELLS; i++) {
    const up = lift(i, F.coast - F.s[i]);
    // A ground that collapses ends under water, however high it stood.
    f[i] = up < -2 ? WATER - 0.7 + (up + 2) * 0.35 : Math.max(f[i], 0) + up;
  }
  return f;
}
/** What the depths of the earth add to the ground, by kind of region. Negative where it sinks. */
function uplift(
  rng: Rng,
  kind: Landscape,
  F: Frame,
  crest: Noise[],
  places: PlaceDTO[],
): (i: number, inland: number) => number {
  const sorted = Float32Array.from(F.s).sort(),
    // Rough rock: big crests carry smaller ones.
    rock = (i: number) => {
      const u = cx(i) / MAP,
        v = cy(i) / MAP;
      return ridged(crest[0](u, v)) * 0.5 + ridged(crest[1](u, v)) * 0.32 + ridged(crest[2](u, v)) * 0.18;
    },
    spot = (s: number, l: number) => ({
      x: Math.round(clamp(MAP / 2 + s * F.dx - l * F.dy, 6, MAP - 7)),
      y: Math.round(clamp(MAP / 2 + s * F.dy + l * F.dx, 6, MAP - 7)),
    }),
    /** A folded chain, steep towards the hinterland, with long foothills on the side of the sea. */
    chain = (top: number, back: number, front: number) => {
      const axis = sorted[Math.floor(CELLS * 0.09)],
        pass = noise(rng, 6);
      places.push({ k: 'range', name: rng.pick(NAMES.range), ...spot(axis + 4, rng.range(-25, 25)) });
      return (i: number) => {
        const e = F.s[i] - axis,
          across = 1 / (1 + (e / (e < 0 ? back : front)) ** 2) ** 1.6,
          // Low passes cut the chain: there is always a way through.
          along = 0.5 + 0.6 * pass(clamp((F.l[i] + 110) / 220, 0, 1), 0.5);
        return top * across * along * (0.42 + 0.75 * rock(i)) - 0.7;
      };
    },
    /** A cone with hollow sides, gullies and a crater open on one side. */
    cone = (X: number, Y: number, R: number, top: number, name?: string) => {
      const gully = rng.int(7, 11),
        turn = rng.range(0, 6.28),
        rough = noise(rng, 8),
        rim = R * 0.15;
      if (name) places.push({ k: 'volcano', name, x: Math.round(X), y: Math.round(Y), r: Math.round(R) });
      return (i: number) => {
        const x = cx(i) - X,
          y = cy(i) - Y,
          a = Math.atan2(y, x),
          bent = rough(cx(i) / MAP, cy(i) / MAP),
          d = Math.hypot(x, y) * (0.88 + bent * 0.24);
        if (d > R) return 0;
        const t = 1 - d / R,
          cut = Math.abs(Math.sin((a * gully) / 2 + turn + bent * 4)) * 0.16 * Math.sin(Math.PI * t);
        let h = top * (t ** 1.75 - cut * t);
        if (d < rim) {
          const wall = top * (1 - rim / R) ** 1.75,
            breach = Math.cos(a - turn) > 0.75 ? 0.5 : 1;
          h = wall * (d > rim * 0.5 ? breach : 1) - (1 - (d / rim) ** 2) * 4.5;
        }
        return Math.max(0, h);
      };
    };
  if (kind === 'alps') return chain(rng.range(29, 33), 13, 21);
  if (kind === 'delta') return chain(rng.range(23, 27), 11, 13);
  if (kind === 'massif') {
    const wide = noise(rng, 3),
      mid = sorted[Math.floor(CELLS * 0.36)];
    const lobe = noise(rng, 6),
      at = rng.range(-22, 22);
    places.push({ k: 'massif', name: rng.pick(NAMES.massif), ...spot(mid - 24, at) });
    return (i) => {
      const e = Math.hypot((F.s[i] - mid + 24) / 38, (F.l[i] - at) / 50),
        body = smooth(
          1.2,
          0.15,
          e + (wide(cx(i) / MAP, cy(i) / MAP) - 0.5) * 1.1 + (lobe(cx(i) / MAP, cy(i) / MAP) - 0.5) * 0.7,
        );
      // Time has removed the peaks: domes, with soft valleys between them.
      return body * (4 + 9 * lobe(cx(i) / MAP, cy(i) / MAP) + 11 * rock(i));
    };
  }
  if (kind === 'volcano') {
    const c = spot(F.coast - rng.range(52, 74), rng.range(-26, 26)),
      R = rng.range(27, 32),
      a = rng.range(0, 6.28),
      main = cone(c.x, c.y, R, rng.range(28, 32), rng.pick(NAMES.volcano)),
      // A younger, smaller vent on its flank, and old foothills behind.
      side = cone(c.x + Math.cos(a) * R * 0.85, c.y + Math.sin(a) * R * 0.85, R * 0.42, 9),
      hills = chain(rng.range(12, 15), 14, 14);
    return (i) => Math.max(main(i), side(i), hills(i));
  }
  if (kind === 'rift') {
    const axis = rng.range(-16, 16),
      half = rng.range(7, 9.5),
      from = F.coast - rng.range(104, 118),
      to = F.coast - rng.range(30, 38),
      high = rng.chance(0.5) ? 1 : -1;
    places.push({ k: 'lake', name: rng.pick(NAMES.lake), ...spot((from + to) / 2, axis), r: Math.round(half) });
    places.push({ k: 'range', name: rng.pick(NAMES.range), ...spot((from + to) / 2, axis + high * (half + 9)) });
    return (i, inland) => {
      const e = F.l[i] - axis,
        // The lake narrows at both ends.
        ends = smooth(from - 8, from + 14, F.s[i]) * smooth(to + 6, to - 14, F.s[i]),
        w = half * ends,
        d = Math.abs(e) - w;
      if (d < 0) return -Math.min(8, 2.1 - d * 0.7);
      const top = Math.sign(e) === high ? 19 : 10,
        wall = smooth(2, 9, d) * Math.exp(-Math.max(0, d - 9) / 15);
      return (
        top *
        wall *
        (0.5 + 0.7 * rock(i)) *
        smooth(6, 40, inland) *
        (0.35 + 0.65 * smooth(from - 20, from + 10, F.s[i]))
      );
    };
  }
  // Islands: summits of a drowned chain, scattered off a coast that has one of its own.
  const l = Array.from({ length: rng.int(5, 7) }, (_, n) => {
      const p = spot(F.coast + rng.range(9, 30), -62 + n * 21 + rng.range(-8, 8));
      return { ...p, R: rng.range(7, 13), top: rng.range(5, 14), a: rng.range(0, 3.14), thin: rng.range(1, 2.1) };
    }),
    rough = noise(rng, 16),
    range = chain(rng.range(20, 24), 12, 15);
  for (const q of l.slice(0, 2))
    places.push({ k: 'isle', name: rng.pick(NAMES.isle), x: q.x, y: q.y, r: Math.round(q.R) });
  return (i, inland) => {
    let h = range(i);
    if (inland < 4)
      for (const q of l) {
        // Stretched one way, then gnawed by the waves.
        const x = cx(i) - q.x,
          y = cy(i) - q.y,
          X = x * Math.cos(q.a) + y * Math.sin(q.a),
          Y = (y * Math.cos(q.a) - x * Math.sin(q.a)) * q.thin,
          t = 1 - (Math.hypot(X, Y) + (rough(cx(i) / MAP, cy(i) / MAP) - 0.5) * 11) / q.R;
        if (t > 0) h = Math.max(h, 1.5 + smooth(0, 0.3, t) * 2.6 + t ** 1.4 * q.top);
      }
    return h;
  };
}

const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
/** Way of the water from a spring to the first cell that is already `wet`, down the easiest slopes. */
function course(
  bumps: Float32Array,
  f: Float32Array,
  from: number,
  wet: (i: number) => boolean,
  keep: (i: number) => number,
) {
  const cost = new Float32Array(CELLS).fill(1e9),
    back = new Int32Array(CELLS).fill(-1),
    // Buckets of nearly equal cost: enough order for water, and much faster than a sorted queue.
    buckets: number[][] = [[from]];
  let to = -1;
  cost[from] = 0;
  for (let b = 0; b < buckets.length && to < 0; b++)
    for (const i of buckets[b] ?? []) {
      if (cost[i] < b) continue; // a better way was found since
      if (wet(i)) {
        to = i;
        break;
      }
      for (const [a, b] of AROUND) {
        const x = cx(i) + a,
          y = cy(i) + b;
        if (!inMap(x, y)) continue;
        const j = idx(x, y),
          edge = Math.min(x, y, MAP - 1 - x, MAP - 1 - y) < 5 ? 12 : 0,
          c =
            cost[i] +
            // Water does not climb. Where it must, it has dug a gorge, and that took ages.
            Math.max(0, f[j] - f[i]) * 14 +
            (a && b ? 1.42 : 1) * (1 + Math.max(0, f[j] - WATER) * 0.35 + bumps[j] + edge + keep(j));
        if (c >= cost[j]) continue;
        cost[j] = c;
        back[j] = i;
        (buckets[Math.floor(c)] ??= []).push(j);
      }
    }
  const path: number[] = [];
  for (let i = to; i >= 0 && path.length < CELLS; i = back[i]) path.push(i);
  return path.reverse();
}
/**
 * Meanders. A torrent swings from one side of its gully to the other, a river takes wide loops on the plain; both hurry
 * straight down where it is steep. No loop is as long or as wide as the one before.
 */
function wind(trace: number[][], part: number[], foot: number, high: number[]) {
  const from = trace.map(([x, y]) => [x, y]),
    seed = from[0][0] * 12.9 + from[0][1] * 78.2;
  let turn = seed;
  for (let k = 1; k < trace.length - 1; k++) {
    const p = part[k],
      n = Math.min(high.length - 2, Math.floor(p)),
      torrent = p < foot,
      steep = Math.min(1, Math.max(0, high[n] - high[n + 1]) / 9),
      [ax, ay] = from[k - 1],
      [bx, by] = from[k + 1],
      l = Math.hypot(bx - ax, by - ay) || 1,
      uneven = Math.sin(k * 0.31 + seed) * 0.5 + Math.sin(k * 0.117 + seed * 1.7) * 0.5;
    // Radians per point: a loop of seven to eleven cells up there, of eleven to nineteen below.
    turn += (torrent ? 0.72 : 0.42) * (1 + uneven * 0.55);
    const room = Math.min(1, k / 5, (trace.length - 1 - k) / 5),
      swing = Math.sin(turn) * (torrent ? 1.5 * (1 - steep * 0.55) : 1.9) * (0.7 - uneven * 0.75) * room;
    trace[k] = [from[k][0] - ((by - ay) / l) * swing, from[k][1] + ((bx - ax) / l) * swing];
  }
}
/** Digs a bed along a path: a torrent on the slopes, a river from the foot of the hills, widest at its mouth. */
function carve(rng: Rng, f: Float32Array, path: number[], source: number, mouth: number, wide = false): number[] {
  if (path.length < 4) return [];
  // One point in six, moved aside a little, joined by smooth curves: the river meanders instead of climbing stairs.
  const knots = path.filter((_, n) => n % 6 === 0 || n === path.length - 1).map((i) => [cx(i), cy(i)]);
  for (let pass = 0; pass < 2; pass++)
    for (let n = 1; n < knots.length - 1; n++)
      for (const c of [0, 1]) knots[n][c] = (knots[n - 1][c] + knots[n][c] * 2 + knots[n + 1][c]) / 4;
  const alt = (p: number[]) => f[idx(clamp(Math.round(p[0]), 0, MAP - 1), clamp(Math.round(p[1]), 0, MAP - 1))],
    high = knots.map(alt),
    // The river proper starts where the slope ends for good.
    foot = wide
      ? 0
      : Math.min(
          knots.length - 2,
          Math.max(
            0,
            high.findIndex((h, n) => h <= 8.5 && (high[n + 1] ?? 0) <= 9),
          ),
        ),
    swing = knots.map((_, n) => (n && n < knots.length - 1 ? rng.range(-1, 1) * (n > foot ? 2.3 : 1.1) : 0)),
    line = knots.map(([x, y], n) => {
      const [a, b] = knots[Math.max(0, n - 1)],
        [e, g] = knots[Math.min(knots.length - 1, n + 1)],
        l = Math.hypot(e - a, g - b) || 1;
      return [x - ((g - b) / l) * swing[n], y + ((e - a) / l) * swing[n]];
    }),
    at = (n: number) => line[clamp(n, 0, line.length - 1)],
    // Catmull-Rom: passes through every knot without a corner. One point per cell or so.
    trace: number[][] = [],
    part: number[] = [];
  for (let n = 0; n < line.length - 1; n++)
    for (let q = 0; q < 6; q++) {
      const t = q / 6;
      trace.push(
        [0, 1].map((c) => {
          const [a, b, d, e] = [at(n - 1)[c], at(n)[c], at(n + 1)[c], at(n + 2)[c]];
          return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
        }),
      );
      part.push(n + t);
    }
  trace.push(line[line.length - 1]);
  part.push(line.length - 1);
  wind(trace, part, foot, high);
  const last = line.length - 1,
    level = (p: number) => {
      const n = Math.min(last - 1, Math.floor(p));
      return lerp(bed[n], bed[n + 1], p - n);
    },
    bed: number[] = [];
  for (let n = 0; n < line.length; n++)
    bed.push(n >= foot ? WATER - 1.7 : Math.max(WATER - 1.7, Math.min(high[n] - 0.9, bed[n - 1] ?? 99)));
  for (let k = 0; k < trace.length - 1; k++)
    for (let q = 0; q < 2; q++) {
      const p = lerp(part[k], part[k + 1], q / 2),
        [px, py] = [0, 1].map((c) => lerp(trace[k][c], trace[k + 1][c], q / 2)),
        deep = level(p),
        run = clamp((p - foot) / Math.max(1, last - foot), 0, 1),
        w = p < foot ? 0.5 : lerp(source, mouth, run) * (1 + smooth(0.86, 1, run) * (mouth > 1.5 ? 0.7 : 0)),
        side = p < foot ? 1.25 : 0.95,
        // As far as the slope still cuts something: a valley has no vertical edge.
        R = Math.ceil(w + (SUMMIT - deep) / side);
      for (let y = Math.floor(py) - R; y <= py + R; y++)
        for (let x = Math.floor(px) - R; x <= px + R; x++) {
          if (!inMap(x, y)) continue;
          const d = Math.hypot(x - px, y - py),
            top = d <= w ? deep : deep + 1.1 + (d - w) * side;
          if (f[idx(x, y)] > top) f[idx(x, y)] = top;
        }
    }
  return trace
    .filter((_, k) => part[k] <= foot)
    .flatMap(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
}
/** Where towns may start: columns and rows, by side of the map. A small map only uses two opposite corners. */
const PLAN: Record<number, [number, number]> = { 120: [2, 2], 160: [2, 2], 208: [3, 2], 256: [3, 3] };
/** One town per district of the map: on level ground, neither in the waves nor on a slope. */
function settle(rng: Rng, f: Float32Array) {
  const [cols, rows] = PLAN[MAP],
    // Room left between two districts, and how far a town may stand from the first corner of its own.
    room = (n: number) => {
      const jitter = MAP >= 160 && n === 2 ? 34 : Math.max(12, Math.round((MAP - 50) / n) - 40);
      return { jitter, step: (MAP - 51 - jitter) / (n - 1) };
    },
    X = room(cols),
    Y = room(rows),
    spots = Array.from({ length: cols * rows }, (_, n) => [n % cols, Math.floor(n / cols)]).filter(
      ([a, b]) => MAP >= 160 || a === b,
    );
  return spots.map(([qx, qy]) => {
    let best = -1e9,
      at = { x: 0, y: 0 };
    for (let k = 0; k < 220; k++) {
      const x = rng.int(25, 25 + X.jitter) + Math.round(qx * X.step),
        y = rng.int(25, 25 + Y.jitter) + Math.round(qy * Y.step);
      let s = -Math.hypot(x - 25 - X.jitter / 2 - qx * X.step, y - 25 - Y.jitter / 2 - qy * Y.step) * 0.35;
      for (let b = -15; b <= 15; b += 3)
        for (let a = -15; a <= 15; a += 3) {
          const h = f[idx(x + a, y + b)];
          s -= h < WATER ? 9 : Math.max(0, Math.abs(h - PLAIN) - 0.8);
        }
      if (s > best) {
        best = s;
        at = { x, y };
      }
    }
    return at;
  });
}
/** Distance to the nearest cell chosen by `ok`, in steps, up to 60. */
function steps(ok: (i: number) => boolean): Uint8Array {
  const d = new Uint8Array(CELLS).fill(60),
    q: number[] = [];
  for (let i = 0; i < CELLS; i++)
    if (ok(i)) {
      d[i] = 0;
      q.push(i);
    }
  for (let a = 0; a < q.length; a++)
    for (const j of neighbors4(cx(q[a]), cy(q[a])))
      if (d[j] > d[q[a]] + 1) {
        d[j] = d[q[a]] + 1;
        q.push(j);
      }
  return d;
}
/** A hollow full of water, with an uneven shore. */
function pond(f: Float32Array, wavy: Noise, X: number, Y: number, R: number) {
  for (let y = Math.floor(Y - R - 7); y <= Y + R + 7; y++)
    for (let x = Math.floor(X - R - 7); x <= X + R + 7; x++) {
      if (!inMap(x, y)) continue;
      const e = Math.hypot(x - X, (y - Y) * 1.2) + (wavy(x / MAP, y / MAP) - 0.5) * R * 0.8 - R,
        bed = e < 0 ? Math.max(0.4, WATER - 1.2 + e * 0.3) : WATER - 0.4 + e * 0.95;
      if (f[idx(x, y)] > bed) f[idx(x, y)] = bed;
    }
}

/** A whole region: relief, water, woods, names, and the sites where towns can start. */
export function generateTerrain(rng: Rng, kind: Landscape = rng.pick([...LANDSCAPES])) {
  const places: PlaceDTO[] = [],
    F = frame(rng, kind),
    f = bedrock(rng, kind, F, places),
    wavy = noise(rng, 26);
  erode(rng, f, Math.round((12000 * CELLS) / 25600));
  const sites = settle(rng, f),
    town = (i: number) => {
      let d = 99;
      for (const s of sites) d = Math.min(d, Math.hypot(cx(i) - s.x, cy(i) - s.y));
      return d;
    };
  for (let i = 0; i < CELLS; i++) {
    const d = town(i);
    if (d < 24) f[i] = lerp(clamp(f[i], 4.4, 6.4), f[i], smooth(12, 24, d));
  }
  // The sea is what the edge of the map can reach: a lake is not one.
  const sea = new Uint8Array(CELLS),
    q: number[] = [];
  for (let i = 0; i < CELLS; i++)
    if (F.s[i] > F.coast && f[i] < WATER - 0.5 && !(cx(i) % (MAP - 1) && cy(i) % (MAP - 1))) {
      sea[i] = 1;
      q.push(i);
    }
  for (let a = 0; a < q.length; a++)
    for (const j of neighbors4(cx(q[a]), cy(q[a])))
      if (!sea[j] && f[j] < WATER - 0.5) {
        sea[j] = 1;
        q.push(j);
      }
  const deep = q.filter((i) => F.s[i] - F.coast > 8),
    mid = deep.length ? deep : q;
  if (mid.length)
    places.push({
      k: 'sea',
      name: rng.pick(NAMES.sea),
      x: Math.round(mid.reduce((n, i) => n + cx(i), 0) / mid.length),
      y: Math.round(mid.reduce((n, i) => n + cy(i), 0) / mid.length),
    });
  // Hard rock and soft clay: what makes a river turn.
  const grain = [noise(rng, 14), noise(rng, 34)],
    bumps = Float32Array.from(
      { length: CELLS },
      (_, i) => 9 * (grain[0](cx(i) / MAP, cy(i) / MAP) + grain[1](cx(i) / MAP, cy(i) / MAP)),
    );
  // Rivers keep out of the first streets but pass near towns: every city needs water within reach.
  const keep = (i: number) => {
      const d = town(i);
      return d < 15 ? 250 : d < 18 ? 40 : d < 27 ? 0 : 3;
    },
    names = rng.shuffle([...NAMES.river]),
    flow = (from: number, wet: (i: number) => boolean, a: number, b: number, wide = false) => {
      const path = course(bumps, f, from, wet, keep);
      if (path.length < 4) return;
      const line = carve(rng, f, path, a, b, wide),
        m = path[Math.floor(path.length * 0.6)];
      places.push({ k: 'river', name: names.pop() ?? 'Le Ru', x: cx(m), y: cy(m), line });
    };
  if (kind === 'rift') {
    // The lake overflows on the side of the sea.
    let out = -1;
    for (let i = 0; i < CELLS; i++)
      if (f[i] < WATER - 0.5 && !sea[i] && F.s[i] < F.coast - 12 && (out < 0 || F.s[i] > F.s[out])) out = i;
    if (out >= 0) flow(out, (i) => !!sea[i], 1.3, 2.4, true);
  }
  const springs: number[] = [],
    tops = Array.from({ length: 1400 }, () => idx(rng.int(8, MAP - 9), rng.int(8, MAP - 9))).sort(
      (a, b) => f[b] - f[a],
    ),
    many = Math.round(((kind === 'delta' || kind === 'rift' ? 4 : 5) * MAP) / 160);
  for (const i of tops)
    if (
      springs.length < many &&
      f[i] > (springs.length < 2 ? 6 : 10) &&
      F.s[i] < F.coast - 14 &&
      town(i) > 20 &&
      springs.every((j) => Math.hypot(cx(i) - cx(j), cy(i) - cy(j)) > 27)
    )
      springs.push(i);
  // The longest one first: the others join it on their way.
  springs.sort((a, b) => F.s[a] - F.s[b]);
  for (const [n, i] of springs.entries()) {
    const wet = (j: number) => f[j] < WATER - 0.9 && (n > 0 || kind === 'rift' || !!sea[j]);
    if (!n && kind !== 'rift') flow(i, wet, 1.1, 2.5);
    else flow(i, wet, 0.8, 1.2);
  }
  if (kind === 'delta') {
    // Slow and loaded with silt, the river splits before the sea.
    const main = places.find((p) => p.k === 'river');
    let fork = -1;
    for (let i = 0; i < CELLS; i++)
      if (f[i] < WATER - 1 && !sea[i] && town(i) > 16 && Math.abs(F.coast - F.s[i] - 24) < 2) fork = i;
    if (main && fork >= 0)
      for (const way of [-1, 1]) {
        const from = idx(
          clamp(Math.round(cx(fork) - F.dy * way * 5 + F.dx * 3), 1, MAP - 2),
          clamp(Math.round(cy(fork) + F.dx * way * 5 + F.dy * 3), 1, MAP - 2),
        );
        const bias = (i: number) => keep(i) + Math.max(0, 11 - Math.abs(F.l[i] - F.l[fork])) * 1.5;
        for (const path of [
          course(bumps, f, from, (i) => !!sea[i], bias),
          course(bumps, f, from, (i) => i === fork, keep),
        ])
          carve(rng, f, path, 0.9, 1.3);
      }
  }
  // Mountains often feed a lake at their feet.
  const lakes = kind === 'rift' ? 0 : kind === 'isles' ? 1 : rng.int(1, 2);
  for (let n = 0; n < lakes; n++) {
    const l = [];
    for (let i = 0; i < CELLS; i++)
      if (
        f[i] < WATER - 1 &&
        !sea[i] &&
        town(i) > 25 &&
        F.coast - F.s[i] > 26 &&
        Math.min(cx(i), cy(i), MAP - cx(i), MAP - cy(i)) > 14
      )
        l.push(i);
    if (!l.length) break;
    const i = rng.pick(l),
      R = rng.range(5, n ? 7 : 10.5);
    if (places.some((p) => p.k === 'lake' && Math.hypot(p.x - cx(i), p.y - cy(i)) < 32)) continue;
    pond(f, wavy, cx(i), cy(i), Math.min(R, town(i) - 17));
    places.push({
      k: 'lake',
      name: rng.pick(NAMES.lake.filter((s) => !places.some((p) => p.name === s))),
      x: cx(i),
      y: cy(i),
      r: Math.round(R),
    });
  }
  // A town still far from any water gets a pond of its own.
  for (const s of sites) {
    let d = 99;
    for (let i = 0; i < CELLS; i++) if (f[i] < WATER - 0.6) d = Math.min(d, Math.hypot(cx(i) - s.x, cy(i) - s.y));
    if (d < 32) continue;
    let best = 1e9,
      at = [s.x, s.y];
    for (let a = 0; a < 6.28; a += 0.4) {
      const x = s.x + Math.cos(a) * 25,
        y = s.y + Math.sin(a) * 25;
      // Water gathers in the lowest hollow around.
      if (x > 9 && y > 9 && x < MAP - 10 && y < MAP - 10 && f[idx(x | 0, y | 0)] < best) {
        best = f[idx(x | 0, y | 0)];
        at = [x, y];
      }
    }
    pond(f, wavy, at[0], at[1], rng.range(4, 6));
  }
  const height = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) height[i] = clamp(Math.round(f[i]), 0, SUMMIT);
  // A stream ends where it meets the river, the lake or the sea, or another stream that was there first.
  const beds: number[][] = [];
  for (const p of places) {
    if (!p.line) continue;
    // Its last step on dry land: a pond on the way is crossed, the stream leaves it on the other side.
    let n = p.line.length;
    while (n > 0 && height[idx(Math.round(p.line[n - 2]), Math.round(p.line[n - 1]))] < WATER) n -= 2;
    if (n <= 2) {
      delete p.line;
      continue;
    }
    p.line = p.line.slice(0, n + 2);
    for (let k = 8; k < p.line.length; k += 2) {
      const [x, y] = [p.line[k], p.line[k + 1]],
        met = beds.find(([a, b]) => Math.hypot(a - x, b - y) < 1);
      if (!met) continue;
      p.line = [...p.line.slice(0, k), ...met];
      break;
    }
    for (let k = 0; k < p.line.length; k += 2) beds.push([p.line[k], p.line[k + 1]]);
  }
  const tree = woods(rng, f, height, F, town);
  rng.shuffle(sites);
  return { height, tree, sites, flora: seedFlora(height), kind, places };
}
/** Rain comes from the sea and falls on the first slopes: forests grow there, dry grassland behind the crests. */
function woods(rng: Rng, f: Float32Array, height: Uint8Array, F: Frame, town: (i: number) => number): Uint8Array {
  const tree = new Uint8Array(CELLS),
    patch = [noise(rng, 9), noise(rng, 30)],
    // Some worlds are wooded, others are open country.
    mood = rng.range(-0.05, 0.05),
    water = steps((i) => height[i] < WATER);
  for (let i = 0; i < CELLS; i++) {
    const h = height[i];
    if (h < WATER || h > TREELINE) continue;
    const x = cx(i),
      y = cy(i),
      seaward = (n: number) =>
        f[idx(clamp(Math.round(x + F.dx * n), 0, MAP - 1), clamp(Math.round(y + F.dy * n), 0, MAP - 1))];
    let shade = 0;
    for (let n = 4; n <= 24; n += 4) shade = Math.max(shade, seaward(n) - f[i] - n * 0.12);
    const slope =
        Math.abs(f[idx(Math.min(MAP - 1, x + 1), y)] - f[i]) + Math.abs(f[idx(x, Math.min(MAP - 1, y + 1))] - f[i]),
      wet =
        0.12 * smooth(0, 4, f[i] - seaward(6)) -
        0.13 * smooth(2, 8, shade) +
        0.05 * (1 - water[i] / 60) +
        // Slopes nobody ploughs stay wooded, up to where the cold wins.
        0.13 * smooth(6.5, 9.5, h) * (1 - smooth(TREELINE - 4, TREELINE + 1, h)) -
        0.1 * smooth(3, 5, slope),
      t = patch[0](x / MAP, y / MAP) * 0.7 + patch[1](x / MAP, y / MAP) * 0.3 + mood + wet,
      // Trees line the rivers, but leave the sand alone.
      bank = water[i] <= 2 ? (F.coast - F.s[i] < 5 ? 0.12 : 1.5) : 1,
      // Three ages of woodland: closed forest, its thinning edge, and lone trees in the fields.
      deep = t > 0.575,
      p = town(i) < 9 ? 0.02 : (deep ? 0.97 : t > 0.54 ? 0.6 : t > 0.5 ? 0.22 : 0.03) * bank;
    if (rng.chance(Math.min(deep ? 0.97 : 0.85, p))) tree[i] = deep ? rng.int(2, 3) : rng.int(1, 3);
  }
  return tree;
}
