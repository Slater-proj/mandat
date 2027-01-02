/**
 * What each social class expects from its town. Needs add up: a well-off household wants everything a modest one does,
 * plus its own. Each need is answered by a service or a good that exists elsewhere in the game; see sim/needs.ts.
 */
import type { BType } from './catalog.ts';

export type NeedId =
  | 'light'
  | 'food'
  | 'care'
  | 'school'
  | 'goods'
  | 'green'
  | 'safe'
  | 'menu'
  | 'fun'
  | 'air'
  | 'move'
  | 'culture'
  | 'univ'
  | 'address'
  | 'luxe';
export interface NeedDef {
  name: string;
  /** First class that asks for it (index in CLASSES). */
  rung: number;
  /** Size of the town from which people think of it. */
  from: number;
  /** What they say the day they start asking. */
  ask: string;
  /** The next useful thing to do. */
  act: string;
  /** Buildings that answer it, the simplest first. */
  build: BType[];
  /** Zone to draw instead, or as well: 2 shops, 3 workshops. */
  zone?: 2 | 3;
  /** View of the map that shows who has it. `needs` when no other does. */
  layer: string;
}
export const NEEDS_OF_LIFE: Record<NeedId, NeedDef> = {
  light: {
    name: 'Eau et courant',
    rung: 0,
    from: 0,
    ask: 'de l’eau et du courant dans chaque logement',
    act: 'Reliez chaque logement à une rue, et gardez de l’avance sur l’eau et le courant.',
    build: ['wind', 'water'],
    layer: 'needs',
  },
  food: {
    name: 'De quoi manger',
    rung: 0,
    from: 0,
    ask: 'de quoi manger tous les jours',
    act: 'Une route vers l’extérieur ou une ferme remplit les assiettes.',
    build: ['farm'],
    layer: 'needs',
  },
  care: {
    name: 'Un médecin',
    rung: 1,
    from: 45,
    ask: 'un médecin à portée',
    act: 'Ouvrez une clinique près des logements : une pour 380 habitants environ.',
    build: ['clinic', 'hospital'],
    layer: 'health',
  },
  school: {
    name: 'Une école',
    rung: 1,
    from: 75,
    ask: 'une école pour leurs enfants',
    act: 'Ouvrez une école près des familles, avec assez de places.',
    build: ['school'],
    layer: 'edu',
  },
  goods: {
    name: 'Des magasins garnis',
    rung: 1,
    from: 110,
    ask: 'des magasins bien garnis',
    act: 'Tracez des commerces, puis des ateliers : ce qui est fabriqué ici remplit mieux les rayons.',
    build: [],
    zone: 2,
    layer: 'needs',
  },
  green: {
    name: 'Un coin de verdure',
    rung: 2,
    from: 90,
    ask: 'un parc près de chez eux',
    act: 'Un parc par quartier suffit.',
    build: ['park', 'garden'],
    layer: 'green',
  },
  safe: {
    name: 'Des rues sûres',
    rung: 2,
    from: 135,
    ask: 'des rues sûres',
    act: 'Un commissariat à portée, et une criminalité qui reste basse.',
    build: ['police'],
    layer: 'police',
  },
  menu: {
    name: 'Des repas variés',
    rung: 2,
    from: 190,
    ask: 'autre chose que des conserves dans l’assiette',
    act: 'Il faut deux sources parmi une ferme, un port de pêche et un marché couvert. La troisième est un plaisir.',
    build: ['farm', 'market', 'port'],
    layer: 'needs',
  },
  fun: {
    name: 'De quoi se distraire',
    rung: 2,
    from: 230,
    ask: 'du sport et des sorties',
    act: 'Un terrain de sport, une piscine, un cinéma ou un bowling à portée. Une grande ville en veut deux différents.',
    build: ['sports', 'pool', 'gym', 'cinema'],
    layer: 'leisure',
  },
  air: {
    name: 'Air pur et calme',
    rung: 3,
    from: 250,
    ask: 'de l’air pur et du silence',
    act: 'Éloignez usines et grands axes des logements, ou plantez entre les deux.',
    build: ['park', 'garden'],
    layer: 'pollution',
  },
  move: {
    name: 'Des transports',
    rung: 3,
    from: 290,
    ask: 'des bus à leur porte',
    act: 'Un dépôt de bus à portée, et des rues qui ne bouchonnent pas.',
    build: ['bus'],
    layer: 'transit',
  },
  culture: {
    name: 'De la culture',
    rung: 3,
    from: 350,
    ask: 'des livres, des concerts et des expositions',
    act: 'Trois lieux différents comblent une ville : centre culturel, bibliothèque, musée, lieu spirituel ou merveille.',
    build: ['culture', 'library', 'temple', 'museum'],
    layer: 'needs',
  },
  univ: {
    name: 'De grandes études',
    rung: 4,
    from: 450,
    ask: 'une université pour leurs enfants',
    act: 'Ouvrez une université.',
    build: ['univ'],
    layer: 'needs',
  },
  address: {
    name: 'Une belle adresse',
    rung: 4,
    from: 520,
    ask: 'de beaux quartiers',
    act: 'Parcs, calme et bâtiments classés font monter l’attractivité d’un quartier.',
    build: ['park', 'garden'],
    layer: 'value',
  },
  luxe: {
    name: 'De belles choses',
    rung: 4,
    from: 620,
    ask: 'de l’électronique et de belles voitures',
    act: 'Produisez de l’électronique ou des véhicules, ou faites-les venir par un aéroport ou un port.',
    build: ['port', 'airport'],
    layer: 'needs',
  },
};
export const NEED_IDS = Object.keys(NEEDS_OF_LIFE) as NeedId[];

/** What a class needs to settle, and what it brings. */
export interface Rung {
  /** Plural, as people say it. */
  name: string;
  /** Inhabitants from which such people look at the town at all. */
  from: number;
  gain: string;
}
export const RUNGS: Rung[] = [
  { name: 'Précaires', from: 0, gain: 'Ils prennent les emplois dont personne ne veut.' },
  { name: 'Populaires', from: 0, gain: 'Ils font tourner ateliers et commerces.' },
  {
    name: 'Moyennes',
    from: 80,
    gain: 'Des immeubles à étages, de belles maisons, et des familles qui arrivent avec des économies.',
  },
  {
    name: 'Aisées',
    from: 240,
    gain: 'Des villas et des tours, des diplômés, des salaires qui rapportent plus d’impôts.',
  },
  { name: 'Fortunées', from: 520, gain: 'De grands domaines, des investisseurs, et une clientèle pour le luxe.' },
];
/** Satisfaction from which the next class comes, and under which it stops coming. */
export const OPENS = 70;
export const SHUTS = 52;
/** Share of people served from which a need is no longer worth a word. */
export const ENOUGH = 75;
/**
 * Inhabitants from which a large place for leisure can fill its seats and pay for itself. Below, nobody asks for one and
 * no mayor of the game builds one: a village wants a pitch, not a stadium. A player remains free to be ambitious.
 */
export const CROWD: Partial<Record<BType, number>> = {
  gym: 350,
  pool: 450,
  cinema: 600,
  arch: 600,
  glasshouse: 600,
  bowling: 800,
  museum: 800,
  range: 800,
  arcade: 900,
  wheel: 900,
  stadium: 1200,
  mall: 1200,
  zoo: 1500,
  fair: 1800,
};
export const filled = (t: BType, pop: number) => pop >= (CROWD[t] ?? 0);
/** Days a new need takes to weigh its full weight: time to answer it. */
export const NOTICE = 12;
/** Goods bought by an adult of each class, per day. */
export const BASKET = [0.1, 0.26, 0.42, 0.7, 1.1];

export interface NeedsDTO {
  /** Day each need was first voiced. The others are still to come. */
  since: Partial<Record<NeedId, number>>;
  /** Share of the people concerned who have it, 0 to 100. */
  met: Partial<Record<NeedId, number>>;
  /** Cell where it is missed most, when it is. */
  at: Partial<Record<NeedId, number>>;
  /** Satisfaction of each class, 0 to 100. */
  ease: number[];
  /** Highest class that settles here today. */
  open: number;
  /** Goods wanted yesterday, sold, what the shops could have sold, and how much of it was made here. */
  shop: { want: number; sold: number; room: number; local: number };
}
type Look = Pick<NeedsDTO, 'since' | 'met' | 'ease' | 'open'>;
/** Needs voiced so far by a class: its own and those of the classes below. */
export const voiced = (n: Look, rung: number) =>
  NEED_IDS.filter((k) => NEEDS_OF_LIFE[k].rung <= rung && n.since[k] !== undefined);
/** The need that holds back most, among those of a class. */
export const worst = (n: Look, rung: number): NeedId | null =>
  voiced(n, rung)
    .filter((k) => (n.met[k] ?? 100) < ENOUGH)
    .sort((a, b) => (n.met[a] ?? 0) - (n.met[b] ?? 0) || NEEDS_OF_LIFE[a].rung - NEEDS_OF_LIFE[b].rung)[0] ?? null;
export interface Step {
  /** Class to win over, or -1 when they are all here. */
  rung: number;
  /** What to answer first. Null: nothing is missing, the town only has to grow. */
  need: NeedId | null;
  /** Inhabitants still missing before that class looks at the town. */
  grow: number;
}
/** The one thing worth doing next. The player reads it, and other mayors follow it too. */
export function nextStep(n: Look, pop: number): Step {
  const rung = n.open < RUNGS.length - 1 ? n.open + 1 : -1,
    // Whoever is already here comes before whoever might come.
    need = worst(n, rung < 0 ? RUNGS.length - 1 : n.open);
  return { rung, need, grow: rung < 0 ? 0 : Math.max(0, RUNGS[rung].from - pop) };
}
/** The next need to be voiced as the town grows, so that nobody is taken by surprise. */
export const upcoming = (n: Look): NeedId | null =>
  NEED_IDS.filter((k) => n.since[k] === undefined).sort((a, b) => NEEDS_OF_LIFE[a].from - NEEDS_OF_LIFE[b].from)[0] ??
  null;
