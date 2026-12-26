/**
 * Villages: a street, a lane that climbs to a chapel, a fountain, a shop and a dozen homes, founded by a town on land
 * nobody uses, in the mountains above all. Where one fits and what it looks like on the ground; the rest is up to the
 * server (sim/hamlets.ts). The client reads the same rules to draw the site before it is paid for.
 */
import { cx, cy, idx, inMap, WATER } from './constants.ts';

export const HAMLET = {
  /** Chapel, fountain and help to the first families. Land and road come on top. */
  cost: 9000,
  /** Inhabitants a town needs before some of them want to live elsewhere, and what each further village takes. */
  pop: 150,
  each: 220,
  /** Cells between a village and any town hall, and between two villages. */
  far: 17,
  apart: 13,
  /** Length of the road that the town accepts to lay, and steps of height it climbs from one cell to the next. */
  road: 90,
  climb: 3,
  /** Homes that go up at once. The others follow when these are lived in. */
  first: 5,
} as const;
/** Where it stands: `turn` runs its street north to south, `up` says on which side the lane goes. */
export interface HamletSite {
  street: number[];
  /** Ends of the street: the road from the town arrives at one of them. */
  gates: [number, number];
  chapel: number;
  fountain: number;
  shop: number;
  homes: number[];
  why: string;
}
/** Read by the map and by whoever draws it. */
export interface HamletDTO {
  id: number;
  name: string;
  x: number;
  y: number;
  city: number;
  pop: number;
}
interface Ground {
  h: ArrayLike<number>;
  /** A building, a rail, a wall, a zone, somebody else's land. */
  taken: (i: number) => boolean;
  road: ArrayLike<number>;
  /** Town halls and other villages. */
  halls: { x: number; y: number }[];
  hamlets: { x: number; y: number }[];
}
const LONG = 8;
/** `u` along the street, `v` across it. */
const PLOTS: [number, number, 'home' | 'chapel' | 'fountain' | 'shop'][] = [
  [2, 1, 'home'],
  [5, 1, 'chapel'],
  [3, 1, 'fountain'],
  [3, -1, 'shop'],
  [4, -1, 'home'],
  [5, -1, 'home'],
  [2, -1, 'home'],
  [5, 2, 'home'],
  [6, 1, 'home'],
  [3, 2, 'home'],
  [1, 1, 'home'],
  [6, -1, 'home'],
  [1, -1, 'home'],
  [7, 1, 'home'],
  [0, 1, 'home'],
  [7, -1, 'home'],
];
const NOWHERE: HamletSite = { street: [], gates: [-1, -1], chapel: -1, fountain: -1, shop: -1, homes: [], why: '' };
function lay(g: Ground, x: number, y: number, turn: boolean, up: 1 | -1): { site: HamletSite; steep: number } | null {
  const at = (u: number, v: number) => {
      const a = turn ? v * up : u - (LONG >> 1),
        b = turn ? u - (LONG >> 1) : v * up;
      return inMap(x + a, y + b) ? idx(x + a, y + b) : -1;
    },
    main = Array.from({ length: LONG }, (_, u) => at(u, 0)),
    lane = [at(4, 1), at(4, 2)],
    street = [...main, ...lane],
    plots = PLOTS.map(([u, v]) => at(u, v)),
    all = [...street, ...plots];
  if (all.includes(-1)) return null;
  const site: HamletSite = {
      street,
      gates: [main[0], main[LONG - 1]],
      chapel: plots[PLOTS.findIndex((p) => p[2] === 'chapel')],
      fountain: plots[PLOTS.findIndex((p) => p[2] === 'fountain')],
      shop: plots[PLOTS.findIndex((p) => p[2] === 'shop')],
      homes: plots.filter((_, k) => PLOTS[k][2] === 'home'),
      why: '',
    },
    hs = all.map((i) => g.h[i]),
    rise = (a: number, b: number) => Math.abs(g.h[a] - g.h[b]);
  let steep = Math.max(...hs) - Math.min(...hs);
  if (all.some((i) => g.h[i] < WATER)) site.why = 'Impossible sur l’eau';
  else if (all.some((i) => g.taken(i)) || plots.some((i) => g.road[i] > 0)) site.why = 'Ce terrain est déjà occupé';
  for (let k = 1; k < LONG; k++) steep += rise(main[k - 1], main[k]);
  if (
    !site.why &&
    (main.some((i, k) => k > 0 && rise(i, main[k - 1]) > 2) ||
      rise(main[4], lane[0]) > 2 ||
      rise(lane[0], lane[1]) > 2 ||
      Math.max(...hs) - Math.min(...hs) > 7)
  )
    site.why = 'Trop pentu : cherchez un replat';
  return { site, steep: steep + (site.why ? 1000 : 0) };
}
/** The village as it would stand around a cell: along the slope rather than across it. `why` says what is in the way. */
export function hamletAt(g: Ground, x: number, y: number): HamletSite {
  let best: { site: HamletSite; steep: number } | null = null;
  for (const turn of [false, true])
    for (const up of [1, -1] as const) {
      const q = lay(g, x, y, turn, up);
      if (q && (!best || q.steep < best.steep)) best = q;
    }
  if (!best) return { ...NOWHERE, why: 'Hors de la carte' };
  const near = (l: { x: number; y: number }[], d: number) => l.some((q) => Math.hypot(q.x - x, q.y - y) < d);
  if (!best.site.why)
    if (near(g.halls, HAMLET.far)) best.site.why = 'Trop près d’une ville : ce serait un quartier, pas un village';
    else if (near(g.hamlets, HAMLET.apart)) best.site.why = 'Un autre village est tout près';
  return best.site;
}
/** Every cell a village stands on. */
export const hamletCells = (s: HamletSite) => [...s.street, ...s.homes, s.chapel, s.fountain, s.shop];
/** Is this cell part of a village? The middle of its street is its address. */
export const inHamlet = <T extends { x: number; y: number }>(l: T[], i: number): T | undefined =>
  l.find((h) => Math.max(Math.abs(cx(i) - h.x), Math.abs(cy(i) - h.y)) <= 4);
