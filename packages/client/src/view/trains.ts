/** Trains, tramways and metro cars, facing +z, wheels on the rail at y = 0. One bent skin each: panes sit flush in it. */
import { bar, type P2, type P3, pin, skin, slab, soft } from './forge.ts';
import type { Kit } from './models.ts';

const DARK = '#2b2f35',
  STEEL = '#8d979d',
  PANE = '#22303b',
  WHITE = '#f1f3f2';
interface Bogie {
  z: number;
  /** Half gauge, wheel radius, half wheelbase. */
  w: number;
  r: number;
  l: number;
}
/** A bogie: frame, axles, springs. */
function bogie(k: Kit, { z, w, r, l }: Bogie) {
  for (const s of [-1, 1]) {
    for (const e of [-l, l]) {
      pin(k, s * w, z + e, r, r, 0.012, '#4a5056', 18);
      pin(k, s * (w + 0.007), z + e, r, r * 0.35, 0.006, STEEL, 12);
    }
    slab(
      k,
      [
        [z - l - 0.02, r - 0.004],
        [z + l + 0.02, r - 0.004],
        [z + l + 0.02, r + 0.006],
        [z + 0.025, r - 0.001 + 0.012],
        [z - 0.025, r - 0.001 + 0.012],
        [z - l - 0.02, r + 0.006],
      ],
      0.006,
      DARK,
      s * (w + 0.009),
      0.001,
    );
    for (const e of [-0.012, 0.012]) k.cyl(s * (w + 0.008), r, z + e, 0.005, 0.005, 0.018, STEEL, 12);
  }
}
/** Half profile of a carriage, from under the floor to the ridge. */
const section = (w: number, foot: number, top: number, belt: P2, panes: P2): P2[] => {
  const h = top - panes[1];
  return [
    [0, foot],
    [w * 0.86, foot],
    [w * 0.98, foot + 0.008],
    [w, belt[0]],
    [w, belt[1]],
    [w, panes[0]],
    [w * 0.985, panes[1]],
    [w * 0.94, panes[1] + h * 0.35],
    [w * 0.78, panes[1] + h * 0.68],
    [w * 0.45, panes[1] + h * 0.93],
    [0, top],
  ];
};
const BELT = 3,
  GLASS = 5;
interface Body {
  half: P2[];
  /** Ends of the straight part. */
  from: number;
  to: number;
  /** Panes on the flanks: from, to. */
  panes: P2[];
  doors?: P2[];
  paint: string;
  band: string;
  /** The front as it closes in: z, share of the width, share of the height. */
  nose?: P3[];
  /** Where the windscreen begins and ends along the nose. */
  screen?: P2;
  /** Only the band, a hair outside: what a company paints in its own colour. */
  mark?: boolean;
}
/** A carriage: straight flanks with panes, a roof, and a nose if it leads. */
function carriage(k: Kit, b: Body) {
  const cuts = new Set([b.from, b.to]);
  for (const [a, c] of [...b.panes, ...(b.doors ?? [])]) cuts.add(a).add(c);
  const zs: P3[] = [...cuts].sort((p, q) => p - q).map((z) => [z, 1, 1]);
  if (b.nose) zs.push(...b.nose);
  const foot = b.half[0][1],
    ring = [...b.half.map(([x, y]) => [-x, y] as P2), ...b.half.slice(0, -1).reverse()],
    n = b.half.length - 1,
    out = b.mark ? 1.008 : 1,
    rows = zs.map(([z, w, h]) => ring.map(([x, y]) => [x * w * out, foot + (y - foot) * h, z] as P3)),
    within = (l: P2[] | undefined, z: number) => l?.some(([a, c]) => z > a && z < c);
  skin(k, rows, (i, j) => {
    const z = (zs[i][0] + zs[i + 1][0]) / 2,
      // Same patch on both flanks, counted from below.
      at = j < n ? j : 2 * n - 1 - j;
    if (b.mark) return at === BELT ? '#ffffff' : null;
    if (z > b.to) {
      // The windscreen lies where the front leans, below a brow in the colour of the roof.
      if (b.screen && z > b.screen[0] && z < b.screen[1] && at >= GLASS) return PANE;
      return at === BELT || at === BELT - 1 ? b.band : b.paint;
    }
    if (at === GLASS && within(b.panes, z)) return [PANE, 0.55];
    if (at === BELT) return b.band;
    if (within(b.doors, z) && at > BELT && at < GLASS) return '#cfd5d8';
    return at < 2 ? DARK : b.paint;
  });
  // Ends.
  for (const [z, s] of [[b.from, -1], ...(b.nose ? [] : [[b.to, 1]])] as const) {
    const o = ring.map(([x, y]) => [x, y, z] as P3),
      c = ring.map(() => [0, (foot + b.half[n][1]) / 2, z] as P3);
    if (!b.mark) skin(k, s > 0 ? [o, c] : [c, o], () => '#c9ced0');
  }
}
const evenly = (from: number, to: number, n: number, w: number): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const c = from + ((i + 0.5) * (to - from)) / n;
    return [c - w / 2, c + w / 2];
  });
/** Gangway between two cars: black folds. */
function bellows(k: Kit, z0: number, z1: number, w: number, y: number, h: number) {
  const n = 5;
  for (let i = 0; i < n; i++)
    soft(
      k,
      0,
      y,
      z0 + ((i + 0.5) * (z1 - z0)) / n,
      w - (i % 2) * 0.01,
      h - (i % 2) * 0.008,
      Math.abs(z1 - z0) / n,
      '#33383d',
      0.002,
    );
}
/** Current collector, folded as a Z above the roof. */
function collector(k: Kit, y: number, z: number, up: number) {
  for (const s of [-1, 1]) {
    bar(k, s * 0.02, [z - 0.03, y], [z + 0.045, y + up * 0.55], 0.0022, DARK);
    bar(k, s * 0.012, [z + 0.045, y + up * 0.55], [z - 0.01, y + up], 0.0018, DARK);
    k.cyl(s * 0.02, y - 0.004, z - 0.03, 0.005, 0.004, 0.01, '#a85a3c', 12);
  }
  pin(k, 0, z + 0.045, y + up * 0.55, 0.002, 0.044, DARK, 12);
  k.box(0, y + up, z - 0.01, 0.1, 0.004, 0.012, DARK);
}
const TRAIN = section(0.066, 0.034, 0.168, [0.05, 0.072], [0.1, 0.136]),
  RAIL = { w: 0.044, r: 0.019, l: 0.045 },
  ENGINE: Omit<Body, 'panes'> = {
    ...{ half: TRAIN, from: -0.41, to: 0.2, paint: WHITE, band: '#c8372f' },
    screen: [0.27, 0.345],
    nose: [
      [0.24, 1, 0.985],
      [0.27, 0.99, 0.93],
      [0.315, 0.965, 0.72],
      [0.345, 0.93, 0.58],
      [0.375, 0.86, 0.5],
      [0.398, 0.72, 0.41],
      [0.41, 0.5, 0.3],
      [0.414, 0.05, 0.16],
    ],
  },
  METRO = section(0.085, 0.018, 0.162, [0.045, 0.062], [0.078, 0.132]),
  TRAM_AT = section(0.084, 0.016, 0.172, [0.034, 0.05], [0.066, 0.138]);
/** Returns false for a kind drawn elsewhere. */
export function train(k: Kit, kind: string): boolean {
  switch (kind) {
    case 'loco':
      carriage(k, { ...ENGINE, panes: evenly(-0.33, 0.12, 6, 0.056), doors: [[-0.395, -0.35]] });
      for (const z of [-0.27, 0.22]) bogie(k, { ...RAIL, z });
      soft(k, 0, 0.163, -0.13, 0.078, 0.016, 0.2, '#aeb6ba', 0.005);
      for (let i = 0; i < 4; i++) k.box(0, 0.179, -0.2 + i * 0.045, 0.056, 0.0015, 0.028, '#7d868b');
      collector(k, 0.168, 0.06, 0.055);
      for (const s of [-1, 1]) {
        soft(k, s * 0.036, 0.066, 0.386, 0.02, 0.009, 0.014, '#fff3c4', 0.003, 1);
        k.box(s * 0.05, 0.128, -0.4115, 0.012, 0.008, 0.003, '#e0352b', 0.8);
      }
      slab(
        k,
        [
          [0.36, 0.012],
          [0.408, 0.012],
          [0.414, 0.032],
          [0.36, 0.036],
        ],
        0.09,
        DARK,
      );
      return true;
    case 'coach':
      carriage(k, {
        ...{ half: TRAIN, from: -0.41, to: 0.41, paint: WHITE, band: '#c8372f' },
        panes: evenly(-0.33, 0.33, 9, 0.054),
        doors: [
          [-0.395, -0.345],
          [0.345, 0.395],
        ],
      });
      for (const z of [-0.27, 0.27]) {
        bogie(k, { ...RAIL, z });
        soft(k, 0, 0.163, z * 0.7, 0.08, 0.014, 0.16, '#aeb6ba', 0.005);
      }
      soft(k, 0, 0.018, 0, 0.1, 0.018, 0.24, DARK, 0.004);
      bellows(k, 0.41, 0.455, 0.08, 0.045, 0.1);
      return true;
    case 'wagon':
      for (const z of [-0.29, 0.29]) bogie(k, { ...RAIL, z });
      k.box(0, 0.042, 0, 0.026, 0.018, 0.82, DARK);
      for (const s of [-1, 1]) {
        k.box(s * 0.055, 0.044, 0, 0.012, 0.016, 0.82, '#5c6268');
        for (const e of [-1, 1]) pin(k, s * 0.04, e * 0.418, 0.05, 0.01, 0.004, STEEL, 14);
      }
      for (let i = -4; i <= 4; i++) k.box(0, 0.048, i * 0.098, 0.12, 0.01, 0.014, '#5c6268');
      container(k, 0.205, '#3b7a9e');
      container(k, -0.205, '#c98a3a');
      return true;
    case 'locoMark':
      carriage(k, { ...ENGINE, panes: [], mark: true });
      return true;
    case 'wagonMark':
      for (const z of [-0.205, 0.205]) container(k, z, '#ffffff', 0.0008);
      return true;
    case 'tram':
    case 'tramEnd': {
      const end = kind === 'tramEnd';
      carriage(k, {
        ...{ half: TRAM_AT, from: -0.17, paint: '#f4f6f6', band: '#ffc933' },
        to: end ? 0.13 : 0.17,
        panes: end
          ? [
              [-0.16, -0.075],
              [-0.065, 0.02],
              [0.03, 0.12],
            ]
          : evenly(-0.17, 0.17, 3, 0.1),
        doors: [[-0.065, 0.02]],
        screen: [0.15, 0.21],
        nose: end
          ? [
              [0.15, 0.995, 0.99],
              [0.172, 0.97, 0.93],
              [0.19, 0.93, 0.8],
              [0.206, 0.87, 0.62],
              [0.217, 0.79, 0.46],
              [0.224, 0.66, 0.3],
              [0.227, 0.1, 0.16],
            ]
          : undefined,
      });
      for (const s of [-1, 1]) {
        // Leaves of the doors, and the skirts over the wheels.
        k.box(s * 0.0845, 0.03, -0.0225, 0.0012, 0.108, 0.0025, '#59636a');
        for (const e of [-0.11, 0.09]) pin(k, s * 0.058, e, 0.018, 0.018, 0.014, '#4a5056', 18);
      }
      soft(k, 0, 0.168, end ? -0.04 : -0.09, 0.09, 0.018, 0.13, '#aeb6ba', 0.005);
      if (!end) {
        collector(k, 0.174, 0.06, 0.058);
        bellows(k, 0.17, 0.225, 0.14, 0.03, 0.125);
        bellows(k, -0.225, -0.17, 0.14, 0.03, 0.125);
      } else for (const s of [-1, 1]) soft(k, s * 0.05, 0.052, 0.207, 0.026, 0.009, 0.014, '#fff3c4', 0.003, 1);
      return true;
    }
    case 'metro':
      // The same front at both ends: half a car, then its image.
      for (const way of [1, -1]) {
        const from = k.p.length;
        carriage(k, {
          ...{ half: METRO, from: 0, to: 0.2, paint: '#eef1f2', band: '#2f9a75' },
          panes: [
            [0.002, 0.034],
            [0.05, 0.12],
            [0.137, 0.198],
          ],
          doors: [
            [0, 0.036],
            [0.135, 0.2],
          ],
          screen: [0.232, 0.252],
          nose: [
            [0.218, 1, 1],
            [0.232, 0.99, 0.985],
            [0.242, 0.965, 0.93],
            [0.249, 0.93, 0.7],
            [0.252, 0.9, 0.5],
            [0.255, 0.8, 0.3],
            [0.256, 0.1, 0.16],
          ],
        });
        if (way < 0)
          for (const l of [k.p, k.n]) for (let i = from; i < l.length; i += 3) [l[i], l[i + 2]] = [-l[i], -l[i + 2]];
      }
      for (const s of [-1, 1]) {
        bogie(k, { w: 0.052, r: 0.018, l: 0.035, z: s * 0.15 });
        for (const e of [-1, 1]) {
          soft(k, e * 0.05, 0.045, s * 0.252, 0.024, 0.011, 0.007, s > 0 ? '#fff3c4' : '#e0352b', 0.002, 1);
          for (const z of [-0.17, 0, 0.17]) k.box(e * 0.0855, 0.03, z, 0.001, 0.105, 0.002, '#59636a');
        }
      }
      return true;
  }
  return false;
}
/** A twenty-foot box: ribbed steel, corner posts, doors with their locking bars. `out`: only its paint, a hair outside. */
function container(k: Kit, z: number, c: string, out = 0) {
  const [w, h, d] = [0.12 + out * 2, 0.114 + out, 0.38 + out * 2],
    y = 0.06,
    fold: P2[] = [];
  // Ribs of the flanks, as one folded outline seen from above, pulled up.
  const n = 19;
  for (let i = 0; i <= n; i++) {
    const at = -d / 2 + 0.012 + (i / n) * (d - 0.024);
    fold.push([w / 2 - (i % 2 ? 0.003 : 0), at]);
  }
  for (const s of [-1, 1]) {
    const lo = fold.map(([x, q]) => [s * x, y + 0.006, z + q] as P3),
      hi = fold.map(([x, q]) => [s * x, y + h - 0.006, z + q] as P3);
    // Each fold keeps its edge: one patch at a time.
    for (let i = 0; i < n; i++)
      skin(k, s > 0 ? [hi.slice(i, i + 2), lo.slice(i, i + 2)] : [lo.slice(i, i + 2), hi.slice(i, i + 2)], () => c);
    for (const e of [-1, 1]) k.box(s * (w / 2 - 0.004), y, z + e * (d / 2 - 0.006), 0.008, h, 0.012, c);
    for (const v of [y, y + h - 0.007]) k.box(s * (w / 2 - 0.003), v, z, 0.006, 0.007, d, c);
  }
  k.box(0, y + 0.002, z, w - 0.008, h - 0.006, d - 0.008, c);
  if (out) return;
  for (const x of [-0.036, -0.014, 0.014, 0.036])
    k.cyl(x, y + 0.006, z + d / 2 - 0.002, 0.0014, 0.0014, h - 0.012, STEEL, 12);
}
