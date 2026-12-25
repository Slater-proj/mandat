/** Everything about shaping the map by hand: utility networks, terrain brushes, selective demolition, prices. */
import { COST } from './catalog.ts';

/** `net` layer: one bit per utility. A new road comes with all three; each can then be laid or removed on its own. */
export const NETS = {
  power: { bit: 1, name: 'Ligne électrique', gone: 'Pas d’électricité', cost: 9, upkeep: 0.06 },
  water: { bit: 2, name: 'Canalisation d’eau', gone: 'Pas d’eau', cost: 12, upkeep: 0.08 },
  gas: { bit: 4, name: 'Conduite de gaz', gone: 'Pas de gaz', cost: 14, upkeep: 0.08 },
} as const;
export type Net = keyof typeof NETS;
export const NET_KEYS = Object.keys(NETS) as Net[];
export const ALL_NETS = 7;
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
/** Average rise of a cell, in steps of height, from which the map takes one step. */
const TAKES = 0.22;
/**
 * Turns the fine relief of a site into whole steps of the map. A ditch narrower than a cell still counts, but never
 * twice: from one step on, plain rounding.
 */
export const toSteps = (rise: number) => {
  const a = Math.abs(rise),
    n = a < TAKES ? 0 : Math.max(1, Math.round(a));
  return rise < 0 ? 0 - n : n;
};
