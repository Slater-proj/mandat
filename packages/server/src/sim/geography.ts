/**
 * How a region comes to be, in the order nature works: plates and volcanoes raise the ground, the sea takes the low
 * side, rain wears everything down, springs born on the heights find their way to the coast, and only then do people
 * and forests settle where the land suits them. Everything follows from the seed.
 */
import {
  astride,
  type Brink,
  beyond,
  bowl,
  CASCADE,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  LANDSCAPES,
  type Landscape,
  MAP,
  ofRiver,
  type PlaceDTO,
  REACH,
  SUMMIT,
  TREELINE,
  WATER,
} from '@mandat/shared';
import { clamp, lerp, Rng } from './rng.ts';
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
  plateau: [
    'Plateau des Marmottes',
    'Les Grands Alpages',
    'Plateau du Vent',
    'Plateau de Sorne',
    'Les Hautes Prairies',
  ],
  pass: ['Col des Loups', 'Col de la Croix', 'Col du Grand Tour', 'Col des Brumes', 'Col des Marchands'],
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
    crags = noise(rng, 7),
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
      // High grounds near the shore; see `cliffs` for the walls that fall into the sea.
      bluff = smooth(0.58, 0.8, crags(u, v)) * 5 * smooth(0, 2.5, inland) * (1 - smooth(8, 26, inland));
    f[i] = WATER + 0.3 + Math.min(1.5, inland * 0.22) + roll * 5.4 * flat * smooth(2, 30, inland) + bluff;
  }
  for (let i = 0; i < CELLS; i++) {
    const up = lift(i, F.coast - F.s[i]);
    // A ground that collapses ends under water, however high it stood.
    f[i] = up < -2 ? WATER - 0.7 + (up + 2) * 0.35 : Math.max(f[i], 0) + up;
  }
  return f;
}
/** Cells the sea fills: what the edge of the map can reach. A lake is not one. */
function seaOf(f: Float32Array, F: Frame): { sea: Uint8Array; q: number[] } {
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
  return { sea, q };
}
/** How far a cliff reaches inland before the land is what it was, and how high above the sea, in steps. */
const HEADLAND = 26,
  SHEER = [4.5, 9] as const;
/**
 * Where hard rock meets the waves they cut a wall: half of the shore, the rest is beaches and marshes. The land falls at
 * once into deep water, slopes gently on the other side, and leaves a few stacks standing in front.
 */
function cliffs(rng: Rng, f: Float32Array, F: Frame) {
  const { sea } = seaOf(f, F),
    away = steps((i) => !!sea[i]),
    shore = steps((i) => !sea[i] && f[i] >= WATER - 0.5),
    hard = noise(rng, 6),
    crown = noise(rng, 15),
    ledge = noise(rng, 46),
    // 0 on a beach, 1 where the rock is bare: a clear limit, as between two layers.
    rock = (i: number) => {
      const u = cx(i) / MAP,
        v = cy(i) / MAP;
      return smooth(0.5, 0.57, hard(u, v) + (ledge(u, v) - 0.5) * 0.06);
    };
  for (let i = 0; i < CELLS; i++) {
    const u = cx(i) / MAP,
      v = cy(i) / MAP,
      k = rock(i);
    if (!k) continue;
    if (sea[i]) {
      if (shore[i] > 5) continue;
      // No sand at the foot of a wall. Now and then a stack the sea has cut off from it.
      if (k > 0.9 && shore[i] >= 2 && shore[i] <= 3 && rng.chance(0.05)) f[i] = WATER + rng.range(1, 3.6);
      else f[i] = Math.min(f[i], lerp(f[i], WATER - 1.8, k * (1 - shore[i] / 6)));
      continue;
    }
    if (away[i] > HEADLAND) continue;
    const top = lerp(SHEER[0], SHEER[1], crown(u, v)) * k,
      // The brow is broken: a ledge here, a sheer drop there.
      brow = away[i] < 2 ? 0.55 + 0.45 * smooth(0.3, 0.6, ledge(u, v)) : 1;
    f[i] = Math.max(f[i], WATER + top * brow * (1 - smooth(5, HEADLAND, away[i])));
  }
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
    /** Peaks standing on their ridges, the highest one wherever two of them meet. */
    summits = (list: Horn[]) => {
      const bent = [noise(rng, 13), noise(rng, 31)];
      return (i: number) => {
        const u = cx(i) / MAP,
          v = cy(i) / MAP,
          // Nature draws no straight line: ridges wander, faces are gnawed.
          x = cx(i) + (bent[0](u, v) - 0.5) * 7,
          y = cy(i) + (bent[1](v, u) - 0.5) * 5;
        let h = 0;
        for (const q of list) {
          const d = Math.hypot(x - q.x, y - q.y);
          if (d < q.R * 1.45) h = Math.max(h, horn(q, x, y, d));
        }
        return h;
      };
    },
    /**
     * What makes mountains a place to live in: high pastures, flat enough for a village, on shelves cut by old glaciers;
     * and passes, valleys that go through the chain from one side to the other, low enough for a road.
     */
    gentle = (axis: number, top: number, back: number, front: number, raw: (i: number) => number) => {
      // Drawn from the lie of the land, so that nothing else of the region depends on it.
      const dice = (n: number) => {
          const v = Math.sin(axis * 12.9898 + F.coast * 4.1414 + top * 7.77 + n * 78.233) * 43758.5453;
          return v - Math.floor(v);
        },
        passes = [-1, 1].map((side, n) => ({
          l: side * (18 + dice(n) * 34),
          top: top * (0.24 + dice(n + 2) * 0.09),
          bend: dice(n + 4) * 6.28,
          wide: 2.4 + dice(n + 6) * 1.2,
        })),
        shelves = [-2, -1, 0, 1, 2].flatMap((side) => {
          const l = side * 27 + (dice(side + 20) - 0.5) * 14,
            e = front * (0.38 + dice(side + 30) * 0.42);
          if (passes.some((q) => Math.abs(q.l - l) < 11)) return [];
          const at = spot(axis + e, l),
            R = 6.5 + dice(side + 40) * 3,
            // At the height the slope has there: half cut out of it, half filled.
            own = [0, 1, 2, 3, 4].map((q) =>
              raw(
                idx(
                  clamp(Math.round(at.x + Math.cos(q * 1.257) * R * 0.5), 0, MAP - 1),
                  clamp(Math.round(at.y + Math.sin(q * 1.257) * R * 0.5), 0, MAP - 1),
                ),
              ),
            ),
            level = clamp(own.reduce((a, v) => a + v, 0) / 5, top * 0.18, top * 0.46);
          return [{ ...at, R, level, lean: dice(side + 50) * 6.28 }];
        });
      shelves
        .filter((q) => q.level > 9)
        .slice(0, 3)
        .forEach((q, n) => {
          places.push({
            k: 'plateau',
            name: NAMES.plateau[(n * 2 + Math.floor(dice(60) * 5)) % NAMES.plateau.length],
            x: q.x,
            y: q.y,
          });
        });
      passes.forEach((q, n) => {
        places.push({
          k: 'pass',
          name: NAMES.pass[(n * 2 + Math.floor(dice(61) * 5)) % NAMES.pass.length],
          ...spot(axis, q.l + Math.sin(q.bend) * 2.6),
        });
      });
      return (i: number) => {
        let h = raw(i);
        const e = F.s[i] - axis;
        for (const q of shelves) {
          const [x, y] = [cx(i) - q.x, cy(i) - q.y],
            a = Math.atan2(y, x),
            // Never a disc: lobes, and a gentle fall towards one side for the water.
            d = Math.hypot(x, y) / (q.R * (1 + 0.2 * Math.sin(a * 2 + q.lean) + 0.13 * Math.sin(a * 3 - q.lean * 2)));
          if (d > 1.5) continue;
          const flat = q.level + ((x * Math.cos(q.lean) + y * Math.sin(q.lean)) / q.R) * 0.7;
          h = lerp(h, flat, 1 - smooth(0.78, 1.5, d));
        }
        for (const q of passes) {
          const off = Math.abs(F.l[i] - q.l - Math.sin(e / 6.5 + q.bend) * 2.6);
          if (off > q.wide + 9) continue;
          const road = q.top * Math.exp(-((e / (e < 0 ? back * 1.15 : front * 0.95)) ** 2));
          if (h > road) h = lerp(road, h, smooth(q.wide, q.wide + 9, off));
        }
        return h;
      };
    },
    /** A folded chain, steep towards the hinterland, with long foothills on the side of the sea. */
    chain = (top: number, back: number, front: number) => {
      const axis = sorted[Math.floor(CELLS * 0.09)],
        pass = noise(rng, 6),
        // Low passes cut the chain: there is always a way through.
        along = (l: number) => 0.5 + 0.6 * pass(clamp((l + 110) / 220, 0, 1), 0.5),
        // The crest runs along the coast, spurs come down on both sides of it.
        crestline = Math.atan2(F.dx, -F.dy),
        horns: Horn[] = [];
      places.push({ k: 'range', name: rng.pick(NAMES.range), ...spot(axis + 4, rng.range(-25, 25)) });
      for (let l = -104 - rng.range(0, 8); l < 108; l += rng.range(11, 18)) {
        const high = top * along(l) * rng.range(0.86, 1.12),
          at = { x: MAP / 2 + axis * F.dx - l * F.dy, y: MAP / 2 + axis * F.dy + l * F.dx },
          off = rng.range(-6, 5);
        const peak = (away: number, size: number, turn: number) =>
          horns.push({
            x: at.x + F.dx * away,
            y: at.y + F.dy * away,
            top: high * size,
            R: (back + front) * 0.44 * (0.62 + size * 0.38) * rng.range(0.9, 1.1),
            arms: [
              0,
              Math.PI,
              ...(rng.chance(0.5) ? [1.57] : [1.1, 2.2]),
              ...(rng.chance(0.5) ? [-1.57] : [-1.1, -2.1]),
            ].map((a) => crestline + turn + a + rng.range(-0.28, 0.28)),
          });
        peak(off, 1, 0);
        // Lower summits stand in front, on the spurs.
        if (rng.chance(0.75)) peak(off + rng.range(10, 17), rng.range(0.42, 0.66), 1.57);
      }
      const peaks = summits(horns);
      return gentle(axis, top, back, front, (i: number) => {
        const e = F.s[i] - axis,
          across = 1 / (1 + (e / (e < 0 ? back : front)) ** 2) ** 1.6,
          hills = top * across * along(F.l[i]) * (0.16 + 0.5 * rock(i)) - 0.7,
          stone = peaks(i) * (0.9 + 0.2 * rock(i));
        // Screes and foothills soften the foot of the walls.
        return Math.max(hills, stone, (hills + stone) * 0.62);
      });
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
  if (kind === 'alps') return chain(rng.range(40, 45), 13, 21);
  if (kind === 'delta') return chain(rng.range(28, 34), 11, 14);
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
      main = cone(c.x, c.y, R, rng.range(33, 38), rng.pick(NAMES.volcano)),
      // A younger, smaller vent on its flank, and old foothills behind.
      side = cone(c.x + Math.cos(a) * R * 0.85, c.y + Math.sin(a) * R * 0.85, R * 0.42, 9),
      hills = chain(rng.range(16, 20), 14, 14);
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
      const top = Math.sign(e) === high ? 26 : 13,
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
    range = chain(rng.range(27, 32), 12, 15);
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

/** A summit cut by glaciers: `arms` are the ways its ridges run down, with hollow faces between them. */
interface Horn {
  x: number;
  y: number;
  top: number;
  R: number;
  arms: number[];
}
function horn(q: Horn, x: number, y: number, d: number): number {
  const a = Math.atan2(y - q.y, x - q.x);
  let off = 9;
  for (const b of q.arms) {
    const t = Math.abs(((a - b + 9.4248) % 6.2832) - Math.PI);
    if (t < off) off = t;
  }
  // Along a ridge the way down is long; straight down a face, it is short.
  const face = 1 - Math.exp(-off * 2.4),
    t = 1 - (d * (0.72 + 0.52 * face)) / q.R;
  return t > 0 ? q.top * t ** (1.15 + face * 0.5) : 0;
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
export function course(
  bumps: Float32Array,
  f: Float32Array,
  from: number,
  wet: (i: number) => boolean,
  keep: (i: number) => number,
  /** A brook hugs the slope: its way is worth a detour only for a hollow. */
  far = 1e9,
  /** What it costs to slip across a corner, from one cell to another. */
  slip: (i: number, j: number) => number = () => 0,
) {
  const cost = new Float32Array(CELLS).fill(1e9),
    back = new Int32Array(CELLS).fill(-1),
    // Buckets of nearly equal cost: enough order for water, and much faster than a sorted queue.
    buckets: number[][] = [[from]];
  let to = -1;
  cost[from] = 0;
  for (let b = 0; b < buckets.length && to < 0 && b < far; b++)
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
            (a && b ? 1.42 : 1) * (1 + Math.max(0, f[j] - WATER) * 0.35 + bumps[j] + edge + keep(j)) +
            (a && b ? slip(i, j) : 0);
        // Rounded like what is stored. Otherwise the same way looks better than itself half of the time, is taken again,
        // and the work doubles at every step: thirty seconds for one blocked stream.
        if (Math.fround(c) >= cost[j]) continue;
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
/** Heights from which a river may leap, the best first: any lower, it is a rapid. */
const BRINK = [16, 13, 10.5] as const;
interface Lip extends Brink {
  /** Level of the river before it falls. */
  top: number;
}
/** Where the river leaves its shelf: the middle of the edge, the way the water goes, and how wide it is. */
function cataract(trace: number[][], k: number, bed: number): Lip {
  const [x, y] = trace[k],
    [a, b] = trace[Math.max(0, k - 4)],
    [c, d] = trace[Math.min(trace.length - 1, k + 4)],
    round = (v: number, n: number) => Math.round(v * n) / n;
  return {
    x: round(x, 100),
    y: round(y, 100),
    way: round(Math.atan2(d - b, c - a), 100),
    r: 1.9,
    top: Math.floor(bed) - 1,
  };
}
/** Shapes the shelf the river falls from, the bowl under it, and the rock that stands on both sides. */
function plunge(f: Float32Array, trace: number[][], k: number, q: Lip) {
  const R = 11;
  for (let y = Math.floor(q.y) - R; y <= q.y + R; y++)
    for (let x = Math.floor(q.x) - R; x <= q.x + R; x++) {
      if (!inMap(x, y)) continue;
      const i = idx(x, y),
        off = beyond(q, x, y),
        { out, side } = astride(q, x, y);
      if (off <= 0) {
        // The bowl: deepest where the water strikes.
        if (off > -bowl(q.r) && out < bowl(q.r) * 1.9) f[i] = Math.min(f[i], off > -2.6 ? 0.6 : WATER - 1.7);
        continue;
      }
      if (off > REACH + 2.4) continue;
      // The river spreads out little by little, along its own bends.
      let d = 99;
      for (let n = Math.max(0, k - 9); n <= k; n++) d = Math.min(d, Math.hypot(trace[n][0] - x, trace[n][1] - y));
      const wide = q.r * smooth(REACH + 1.4, REACH - 2.2, off) + 0.15;
      if (off < REACH && (off < 1.6 ? Math.abs(side) : d) <= wide) f[i] = q.top;
      else {
        // Rock on both sides, a little above the water, down to the country around it further out.
        const away = Math.max(0, Math.abs(side) - q.r - 2.6);
        f[i] = Math.max(f[i], q.top + 1.2 - away * 1.3 - Math.max(0, out - bowl(q.r) * 0.5) * 1.8);
      }
    }
  // Where the river turns at once, the wall would shut it in: it cuts its way out, whatever the bend.
  let last = k;
  for (let n = k; n < Math.min(trace.length, k + 14); n++) {
    const [x, y] = trace[n];
    if (beyond(q, x, y) <= 0 && astride(q, x, y).out < bowl(q.r) * 1.6) last = n;
  }
  for (let n = last; n < Math.min(trace.length - 1, last + 22); n++)
    for (const t of [0, 0.5]) {
      const [px, py] = [0, 1].map((c) => lerp(trace[n][c], trace[n + 1][c], t));
      for (let y = Math.floor(py) - 5; y <= py + 6; y++)
        for (let x = Math.floor(px) - 5; x <= px + 6; x++) {
          if (!inMap(x, y)) continue;
          const { out, side } = astride(q, x, y);
          if (out < 1 && Math.abs(side) < q.r + 1.5) continue;
          const d = Math.max(0, Math.hypot(x - px, y - py) - 0.8);
          if (d < 4.5) f[idx(x, y)] = Math.min(f[idx(x, y)], WATER - 1.7 + (d && 0.8) + d * 3.2);
        }
    }
}
/**
 * Digs a bed along a path: a torrent on the slopes, a river from the foot of the hills, widest at its mouth. `as` tells
 * the outlet of a lake, a river from its first cell, from a brook, which stays one to the end.
 */
function carve(
  rng: Rng,
  f: Float32Array,
  path: number[],
  source: number,
  mouth: number,
  as?: 'outlet' | 'brook',
  /** Asks for a great fall on the way, wherever this allows it. */
  drop?: (at: number[]) => boolean,
  /** Told where it is. */
  found?: (q: PlaceDTO) => void,
): number[] {
  if (path.length < 4) return [];
  // One point in six, moved aside a little, joined by smooth curves: the river meanders instead of climbing stairs.
  const knots = path.filter((_, n) => n % 6 === 0 || n === path.length - 1).map((i) => [cx(i), cy(i)]);
  for (let pass = 0; pass < 2; pass++)
    for (let n = 1; n < knots.length - 1; n++)
      for (const c of [0, 1]) knots[n][c] = (knots[n - 1][c] + knots[n][c] * 2 + knots[n + 1][c]) / 4;
  const alt = (p: number[]) => f[idx(clamp(Math.round(p[0]), 0, MAP - 1), clamp(Math.round(p[1]), 0, MAP - 1))],
    high = knots.map(alt),
    // Water wears the rock it falls from: over the ages the falls walked upstream, and left a gorge behind them.
    low = high.map((_, n) => Math.min(...high.slice(0, n + 1)) - 0.9),
    // The highest edge that the last spurs of the mountain offer, or whatever the hills have.
    brink = !drop
      ? -1
      : BRINK.reduce(
          (at, least) =>
            at > 0
              ? at
              : low.findLastIndex((h, n) => n > 1 && n < knots.length - 1 && h >= least && h <= 24 && drop(knots[n])),
          -1,
        ),
    // The river proper starts where the slope ends for good.
    foot =
      brink > 0
        ? brink
        : as === 'outlet'
          ? 0
          : as === 'brook'
            ? knots.length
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
      // Over the brink there is no slope: the river is down there at once.
      return n + 1 === brink ? bed[n] : lerp(bed[n], bed[n + 1], p - n);
    },
    bed: number[] = [];
  for (let n = 0; n < line.length; n++)
    bed.push(
      n >= foot
        ? WATER - 1.7
        : Math.max(WATER - 1.7, Math.min(high[n] - (as === 'brook' ? 0.5 : 0.9), bed[n - 1] ?? 99)),
    );
  const lip = brink > 0 ? cataract(trace, part.indexOf(brink), bed[brink - 1]) : null;
  for (let k = 0; k < trace.length - 1; k++)
    for (let q = 0; q < 2; q++) {
      const p = lerp(part[k], part[k + 1], q / 2),
        [px, py] = [0, 1].map((c) => lerp(trace[k][c], trace[k + 1][c], q / 2)),
        deep = level(p),
        run = clamp((p - foot) / Math.max(1, last - foot), 0, 1),
        // Under a fall it is never narrower than a cell, or the bowl would be cut off from the river.
        w =
          p < foot
            ? 0.5
            : Math.max(lip ? 0.8 : 0, lerp(source, mouth, run) * (1 + smooth(0.86, 1, run) * (mouth > 1.5 ? 0.7 : 0))),
        // A young stream has only cut a notch: the summit it comes from keeps its shape.
        // A gorge keeps its walls below the falls, and opens little by little.
        side =
          p < foot
            ? (as === 'brook' ? 1.9 : 1.55) + 2.6 * Math.max(0, 1 - p / 2.5)
            : 0.95 + (lip ? 3.2 * Math.max(0, 1 - (p - foot) / 2.6) : 0),
        // Valley sides steepen away from the water: a stream shapes its valley, not the mountain behind.
        bend = p < foot ? 0.13 : 0.05,
        // As far as the slope still cuts something: a valley has no vertical edge.
        R = Math.ceil(w + (Math.sqrt(side * side + 4 * bend * (SUMMIT - deep)) - side) / (2 * bend));
      for (let y = Math.floor(py) - R; y <= py + R; y++)
        for (let x = Math.floor(px) - R; x <= px + R; x++) {
          if (!inMap(x, y)) continue;
          // What the river digs below the falls stops at their wall.
          if (
            lip &&
            p >= foot &&
            Math.hypot(x - lip.x, y - lip.y) < 11 &&
            beyond(lip, x, y) > 0 &&
            astride(lip, x, y).out < bowl(lip.r) + 1.5
          )
            continue;
          const d = Math.hypot(x - px, y - py),
            top = d <= w ? deep : deep + (as === 'brook' ? 0.6 : 1.1) + (d - w) * (side + (d - w) * bend);
          if (f[idx(x, y)] > top) f[idx(x, y)] = top;
        }
    }
  if (lip) {
    plunge(f, trace, part.indexOf(brink), lip);
    found?.({ k: 'falls', name: '', x: lip.x, y: lip.y, r: lip.r, way: lip.way });
  }
  return (
    trace
      // Two points more at a fall: they are in the water below.
      .filter((_, k) => part[k] <= foot + (lip ? 0.4 : 0))
      .flatMap(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])
  );
}
/**
 * Brooks: water seeps out of every hollow of the slopes, and each thread runs to the nearest one that was there first.
 * That is how a stream becomes a river, one tributary after another.
 */
function brooks(
  rng: Rng,
  f: Float32Array,
  bumps: Float32Array,
  keep: (i: number) => number,
  town: (i: number) => number,
  places: PlaceDTO[],
) {
  const bed = new Uint8Array(CELLS),
    run: number[] = [],
    threads: number[][] = [],
    wet = (i: number) => Math.round(f[i]) < WATER,
    mark = (line: number[]) => {
      for (let k = 0; k < line.length; k += 2) {
        const i = idx(clamp(Math.round(line[k]), 0, MAP - 1), clamp(Math.round(line[k + 1]), 0, MAP - 1));
        if (!bed[i]) run.push(i);
        bed[i] = 1;
      }
    },
    heads: number[] = [],
    want = Math.round((26 * MAP * MAP) / 25600);
  for (const p of places) if (p.line) mark(outfall(p.line, threads, wet) ?? []);
  for (let n = 0, made = 0; n < 900 && made < want; n++) {
    const i = idx(rng.int(5, MAP - 6), rng.int(5, MAP - 6)),
      x = cx(i),
      y = cy(i);
    if (f[i] < 8 || f[i] > 25 || town(i) < 18) continue;
    // A hollow: the ground around it stands higher.
    let around = 0;
    for (const [a, b] of AROUND) around += f[idx(clamp(x + a * 3, 0, MAP - 1), clamp(y + b * 3, 0, MAP - 1))] / 8;
    if (around < f[i] + 0.35 || heads.some((j) => Math.hypot(cx(j) - x, cy(j) - y) < 7)) continue;
    const near = run.reduce((d, j) => Math.min(d, Math.hypot(cx(j) - x, cy(j) - y)), 99);
    if (near < 5 || near > 30) continue;
    const path = course(bumps, f, i, (j) => bed[j] > 0 || f[j] < WATER - 0.9, keep, 420);
    if (path.length < 6 || path.length > 60) continue;
    const line = carve(rng, f, path, 0.4, 0.4, 'brook');
    // It ends where the other one flows.
    const e = path[path.length - 1];
    line.push(cx(e), cy(e));
    heads.push(i);
    places.push({ k: 'brook', name: '', x, y, line });
    mark(outfall(line, threads, wet) ?? []);
    made++;
  }
}
/** A lake or the gorge of a fall may have taken the first reach of a stream: what is left springs from its highest ground. */
function spring(line: number[], height: ArrayLike<number>): number[] {
  const at = (k: number) => height[idx(Math.round(line[k]), Math.round(line[k + 1]))];
  if (at(0) >= WATER) return line;
  let top = 0,
    from = 0;
  for (let k = 2; k < line.length; k += 2) top = Math.max(top, at(k));
  while (at(from) < top - 1) from += 2;
  return line.slice(from);
}
/**
 * A stream ends where it meets the river, the lake or the sea, or another stream that was there first. Its own points
 * then join the `beds`. Undefined when nothing is left of it.
 */
function outfall(line: number[], beds: number[][], wet: (i: number) => boolean): number[] | undefined {
  // Its last step on dry land: a pond on the way is crossed, the stream leaves it on the other side.
  let n = line.length;
  while (n > 0 && wet(idx(Math.round(line[n - 2]), Math.round(line[n - 1])))) n -= 2;
  if (n <= 2) return undefined;
  let out = line.slice(0, n + 2);
  for (let k = 8; k < out.length; k += 2) {
    let met: number[] | undefined,
      best = 1.2;
    for (const b of beds) {
      const d = Math.hypot(b[0] - out[k], b[1] - out[k + 1]);
      if (d < best) [best, met] = [d, b];
    }
    if (!met) continue;
    out = [...out.slice(0, k), ...met];
    break;
  }
  for (let k = 0; k < out.length; k += 2) beds.push([out[k], out[k + 1]]);
  return out;
}
/** Where towns may start: columns and rows, by side of the map. A small map only uses two opposite corners. */
const PLAN: Record<number, [number, number]> = { 120: [2, 2], 160: [2, 2], 208: [3, 2], 256: [3, 3], 384: [4, 3] };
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
  // Drawn with dice of their own: the rest of the region does not depend on them.
  cliffs(new Rng(rng.state ^ 0x5ea51de), f, F);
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
  const { sea, q } = seaOf(f, F),
    deep = q.filter((i) => F.s[i] - F.coast > 8),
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
    // No other stream cuts through the wall of a fall.
    wild = (i: number) => (leaps.some((q) => Math.hypot(q.x - cx(i), q.y - cy(i)) < 10) ? 60 : 0),
    // Great falls: one or two in a region, never within earshot of each other.
    leaps: PlaceDTO[] = [],
    flow = (from: number, wet: (i: number) => boolean, a: number, b: number, as?: 'outlet') => {
      const path = course(bumps, f, from, wet, (i) => keep(i) + wild(i));
      if (path.length < 4) return;
      const name = names.pop() ?? 'Le Ru',
        // Out of the way of the towns, and where a gorge has room on the map.
        room = ([x, y]: number[]) =>
          Math.min(x, y, MAP - 1 - x, MAP - 1 - y) > 9 &&
          town(idx(clamp(Math.round(x), 0, MAP - 1), clamp(Math.round(y), 0, MAP - 1))) > 21 &&
          leaps.every((q) => Math.hypot(q.x - x, q.y - y) > 40),
        line = carve(rng, f, path, a, b, as, as || leaps.length > 1 ? undefined : room, (q) =>
          leaps.push({ ...q, name: `Chutes ${ofRiver(name)}` }),
        ),
        m = path[Math.floor(path.length * 0.6)];
      places.push({ k: 'river', name, x: cx(m), y: cy(m), line });
    };
  if (kind === 'rift') {
    // The lake overflows on the side of the sea.
    let out = -1;
    for (let i = 0; i < CELLS; i++)
      if (f[i] < WATER - 0.5 && !sea[i] && F.s[i] < F.coast - 12 && (out < 0 || F.s[i] > F.s[out])) out = i;
    if (out >= 0) flow(out, (i) => !!sea[i], 1.3, 2.4, 'outlet');
  }
  const springs: number[] = [],
    // A crater keeps its rain.
    cones = places.filter((p) => p.k === 'volcano'),
    tops = Array.from({ length: 1400 }, () => idx(rng.int(8, MAP - 9), rng.int(8, MAP - 9))).sort(
      (a, b) => f[b] - f[a],
    ),
    many = Math.round(((kind === 'delta' || kind === 'rift' ? 4 : 5) * MAP) / 160);
  for (const i of tops)
    if (
      springs.length < many &&
      f[i] > (springs.length < 2 ? 6 : 10) &&
      // Above, water is still snow.
      f[i] < 25 &&
      !cones.some((p) => Math.hypot(cx(i) - p.x, cy(i) - p.y) < (p.r ?? 20) * 0.4) &&
      F.s[i] < F.coast - 14 &&
      town(i) > 20 &&
      springs.every((j) => Math.hypot(cx(i) - cx(j), cy(i) - cy(j)) > 27)
    )
      springs.push(i);
  // The longest one first: the others join it on their way.
  springs.sort((a, b) => F.s[a] - F.s[b]);
  for (const [n, i] of springs.entries()) {
    const wet = (j: number) => f[j] < WATER - 0.9 && (n > 0 || kind === 'rift' || !!sea[j]);
    if (!n && kind !== 'rift') flow(i, wet, 0.6, 2.6);
    else flow(i, wet, 0.5, 1.3);
  }
  brooks(rng, f, bumps, (i) => keep(i) + wild(i), town, places);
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
        // Nor over a fall: its shelf and its bowl stay as the water has cut them.
        leaps.every((q) => Math.hypot(q.x - cx(i), q.y - cy(i)) > 24) &&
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
  // A lake or another river may have drowned one since: what is left of it is no great fall.
  for (const q of leaps.splice(0)) {
    const at = (d: number) => {
      const [x, y] = [Math.round(q.x + Math.cos(q.way!) * d), Math.round(q.y + Math.sin(q.way!) * d)];
      return inMap(x, y) ? f[idx(x, y)] : 0;
    };
    if (at(-1.6) - WATER >= CASCADE && Math.abs(at(-3) - at(-1.6)) < 1.5) leaps.push(q);
  }
  places.push(...leaps);
  const height = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) height[i] = clamp(Math.round(f[i]), 0, SUMMIT);
  // The land has settled: every course is cut to what still runs.
  const beds: number[][] = [];
  for (const p of places) {
    if (!p.line) continue;
    p.line = outfall(spring(p.line, height), beds, (i) => height[i] < WATER);
    if (!p.line) delete p.line;
  }
  const tree = woods(rng, f, height, F, town);
  // Spray and bare rock: no tree stands in a great fall, nor on its wall.
  for (const q of leaps)
    for (let b = -12; b <= 12; b++)
      for (let a = -12; a <= 12; a++) {
        const [x, y] = [Math.round(q.x) + a, Math.round(q.y) + b];
        if (!inMap(x, y)) continue;
        const { out, side } = astride(q as Brink, x, y),
          off = beyond(q as Brink, x, y);
        if (
          out < bowl(q.r!) + 1 &&
          (Math.abs(off) < 1.7 || (off > 0 && off < REACH + 1 && Math.abs(side) < q.r! + 1.2))
        )
          tree[idx(x, y)] = 0;
      }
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
