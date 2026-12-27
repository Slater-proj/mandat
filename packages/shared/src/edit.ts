/** Everything about shaping the map by hand: utility networks, terrain brushes, selective demolition, prices. */
import { COST } from './catalog.ts';
import { CELLS, MAP } from './constants.ts';

/** `net` layer: one bit per utility. A new road comes with all three; each can then be laid or removed on its own. */
export const NETS = {
  power: { bit: 1, name: 'Ligne électrique', gone: 'Pas d’électricité', cost: 9, upkeep: 0.06 },
  water: { bit: 2, name: 'Canalisation d’eau', gone: 'Pas d’eau', cost: 12, upkeep: 0.08 },
  gas: { bit: 4, name: 'Conduite de gaz', gone: 'Pas de gaz', cost: 14, upkeep: 0.08 },
} as const;
export type Net = keyof typeof NETS;
export const NET_KEYS = Object.keys(NETS) as Net[];
export const ALL_NETS = 7;
/** What the map of a utility says of a cell: a pipe with something in it or an empty one, and how each building fares. */
export const SUPPLY = { none: 0, live: 1, dry: 2, served: 3, short: 4, apart: 5, source: 6 } as const;
/**
 * Free land a town may buy along with the works drawn on it: cells of `l` that belong to nobody and hold on to the town
 * (`me`, as written in `owner`), directly or by a street that leaves it.
 */
export function buyable(owner: ArrayLike<number>, road: ArrayLike<number>, l: readonly number[], me: number): number[] {
  const drawn = new Set(l.filter((i) => !owner[i])),
    seen = new Set<number>(),
    out: number[] = [];
  for (const s of drawn) {
    if (seen.has(s)) continue;
    const heap = [s];
    let holds = false;
    seen.add(s);
    for (let k = 0; k < heap.length; k++) {
      const i = heap[k],
        x = i % MAP;
      for (const j of [x ? i - 1 : -1, x < MAP - 1 ? i + 1 : -1, i - MAP, i + MAP]) {
        if (j < 0 || j >= CELLS) continue;
        if (owner[j] === me) holds = true;
        else if (!owner[j] && !seen.has(j) && (drawn.has(j) || road[j])) {
          seen.add(j);
          heap.push(j);
        }
      }
    }
    if (holds) out.push(...heap.filter((i) => drawn.has(i)));
  }
  return out;
}
/** Crossing a river takes a submarine cable or a pipe laid in the bed. */
export const SUBMARINE = 5;

/** What the bulldozer goes for. */
export const RAZE = {
  all: {
    name: 'Tout',
    desc: 'Rase tout : bâtiments, routes, rails, câbles, arbres et zones. Les expulsés s’en souviendront.',
  },
  road: { name: 'Routes', desc: 'Retire la chaussée, avec les câbles et les tuyaux qui passent dessous.' },
  rail: { name: 'Rails', desc: 'Dépose la voie ferrée, et rien d’autre.' },
  net: { name: 'Réseaux', desc: 'Retire câbles, eau et gaz d’un coup, sans toucher à la chaussée.' },
  tree: { name: 'Arbres', desc: 'Défriche en laissant tout le reste.' },
  building: { name: 'Bâtiments', desc: 'Démolit les bâtiments, garde les rues.' },
} as const;
export type Raze = keyof typeof RAZE;
export const RAZE_KEYS = Object.keys(RAZE) as Raze[];

/** What a terrain tool is called and how it works. */
export interface BrushDef {
  name: string;
  desc: string;
  /** Lands once, instead of working as long as the tool is held down. */
  stamp: boolean;
  /** Drawn from one place to another, and dug when the hand lets go. */
  line?: boolean;
}
const TOOLS = {
  raise: {
    name: 'Élever',
    stamp: false,
    desc: 'Maintenez pour faire monter le sol. Les pentes s’étalent d’elles-mêmes.',
  },
  lower: {
    name: 'Creuser',
    stamp: false,
    desc: 'Maintenez pour creuser. Assez bas, l’eau remplit : canal, étang, port.',
  },
  level: { name: 'Niveler', stamp: false, desc: 'Le bulldozer amène tout à la hauteur de votre point de départ.' },
  smooth: { name: 'Adoucir', stamp: false, desc: 'Gomme les marches et arrondit les reliefs.' },
  ramp: {
    name: 'Rampe',
    stamp: false,
    line: true,
    desc: 'Tirez du bas vers le haut : une pente régulière relie les deux points. Idéal avant une route.',
  },
  pad: {
    name: 'Plate-forme',
    stamp: false,
    line: true,
    desc: 'Encadrez un terrain : il devient parfaitement plat, prêt à bâtir.',
  },
  hill: { name: 'Colline', stamp: true, desc: 'Dépose une colline douce de la taille du pinceau.' },
  mountain: { name: 'Montagne', stamp: true, desc: 'Dresse un massif avec ses crêtes et ses ravins.' },
  lake: { name: 'Lac', stamp: true, desc: 'Creuse un lac aux rives irrégulières.' },
} satisfies Record<string, BrushDef>;
export type Brush = keyof typeof TOOLS;
export const BRUSHES: Record<Brush, BrushDef> = TOOLS;
export const BRUSH_KEYS = Object.keys(BRUSHES) as Brush[];
export const MAX_BRUSH = 12;

/** Price of one step of height on one cell. Earth dug elsewhere by the city makes a fill cheaper. */
export const EARTH = { dig: COST.terra, fill: COST.terra, reuse: Math.round(COST.terra * 0.45) };

/** L-shaped line: longest leg first. Shared by the server and the preview so that both show the same route. */
export function legs(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const l: [number, number][] = [],
    h = Math.abs(x1 - x0) >= Math.abs(y1 - y0),
    sx = Math.sign(x1 - x0) || 1,
    sy = Math.sign(y1 - y0) || 1;
  if (h) {
    for (let x = x0; x !== x1 + sx; x += sx) l.push([x, y0]);
    for (let y = y0 + (y1 === y0 ? 0 : sy); y !== y1 + sy && y1 !== y0; y += sy) l.push([x1, y]);
  } else {
    for (let y = y0; y !== y1 + sy; y += sy) l.push([x0, y]);
    for (let x = x0 + (x1 === x0 ? 0 : sx); x !== x1 + sx && x1 !== x0; x += sx) l.push([x, y1]);
  }
  return l;
}

// --- Hands on the machines ---
/** Side, in cells, of the site shaped at the wheel of a digger. */
export const HAND_SITE = 12;
/** Measures of the ground along one side of a cell, as fine as the ground drawn on the map (view/round.ts). */
export const DIG = 4;
/** One unit of these measures, in cells: ten centimetres. And the deepest pit, or the highest heap. */
export const DIG_UNIT = 0.01,
  DIG_MAX = 300;
/** Cubic metres behind one unit of one measure: a cell is ten metres wide for whoever stands on it. */
export const DIG_M3 = 0.1 * (10 / DIG) ** 2;
/** Fuel and lorries for a cubic metre moved by hand. */
export const DIG_FUEL = 1.5;
/** Share of the street of a cell torn away from which nothing is left of it, and of a building from which it is condemned. */
export const RIPPED = 0.5,
  CONDEMNED = 0.35;
/**
 * Work that waits in a town and that a machine can really do. The driver measures it on their screen, the server checks
 * it: a street is made good where the roller passed, a lawn is cut where the mower did, rubble is gone once it was taken
 * away, and a building site moves on by the earth dug out of its pit or by the loads the crane set down on it.
 */
export const HANDWORK = {
  /** Share of a cell from which its street, or its lawn, counts as done. */
  rolled: 0.6,
  mown: 0.5,
  /** Share of a heap of rubble that has to leave its plot. */
  cleared: 0.6,
  /** What the town still pays for the tarmac: the driver costs nothing. */
  tar: 0.6,
  /** Share of a cell to cover with tarmac for a street to be there, and what the town pays of its price: tarmac, no crew. */
  paved: 0.32,
  lay: 0.5,
  /** The same for a power line whose poles were planted by hand. */
  wire: 0.5,
  /** Wear a new street starts with when no roller went over it. */
  loose: 35,
  /** Hours of work a load on its floor saves the crew, and loads a crane sets down in one visit at most. */
  load: 1.5,
  loads: 6,
  /** Hours between two visits to the same building site. */
  rest: 6,
} as const;
/** Cubic metres to dig for the foundations of a plot `n` cells wide: the easy half, the crew does the corners. */
export const pitOf = (n: number) => Math.round(24 * n ** 1.3);
/** Cubic metres of rubble lying on a plot. */
export const heapOf = (n: number, lv: number) => Math.round(26 * n ** 1.5 * (0.8 + Math.min(4, lv) * 0.25));
