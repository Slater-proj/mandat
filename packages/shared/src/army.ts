/** The army: units, defences, orders. Numbers shared by the battlefield (server) and the command bar (client). */
import type { BType } from './catalog.ts';

export type UnitKind = 'inf' | 'rocket' | 'eng' | 'tank' | 'heavy' | 'art' | 'aa' | 'heli' | 'air' | 'ship' | 'sub';
/** What a shell meets when it lands. Every weapon is good against some of these and poor against others. */
export type Armour = 'foot' | 'light' | 'armor' | 'air' | 'sea' | 'wall';
export type Base = 'barracks' | 'arms' | 'airbase' | 'navy';
/** Soldiers in a squad: each one is drawn, falls and is picked up on their own. */
export const MEN = { inf: 5, rocket: 3, eng: 2 } as const;
export interface UnitDef {
  name: string;
  cost: number;
  upkeep: number;
  hp: number;
  dmg: number;
  range: number;
  /** Cells per 10-minute tick. */
  speed: number;
  base: Base;
  /** Hours on the production line. */
  hours: number;
  skin: Armour;
  /** Damage multiplier against each kind of target. Missing: 1. Zero: cannot aim at it. */
  vs: Partial<Record<Armour, number>>;
  /** What it was made for, in three words. */
  role: string;
  desc: string;
  tech?: string;
}
export const UNITS: Record<UnitKind, UnitDef> = {
  inf: {
    name: 'Fantassins',
    cost: 900,
    upkeep: 16,
    hp: 45,
    dmg: 6,
    range: 1.8,
    speed: 0.24,
    base: 'barracks',
    hours: 5,
    skin: 'foot',
    vs: { foot: 1.4, armor: 0.45, light: 0.8, air: 0.5, wall: 0.5, sea: 0 },
    role: 'Tient le terrain',
    desc: 'Peu chers et nombreux. Forts contre l’infanterie, faibles contre les blindés.',
  },
  rocket: {
    name: 'Lance-missiles',
    cost: 1500,
    upkeep: 22,
    hp: 38,
    dmg: 13,
    range: 3.4,
    speed: 0.22,
    base: 'barracks',
    hours: 8,
    skin: 'foot',
    vs: { foot: 0.4, armor: 1.6, light: 1.4, air: 1.5, wall: 1.1, sea: 0.8 },
    role: 'Perce les blindés',
    desc: 'Une équipe à pied qui arrête les chars et abat les hélicoptères.',
  },
  eng: {
    name: 'Génie',
    cost: 1300,
    upkeep: 20,
    hp: 35,
    dmg: 3,
    range: 1.5,
    speed: 0.26,
    base: 'barracks',
    hours: 7,
    skin: 'foot',
    vs: { armor: 0.3, light: 0.4, air: 0, wall: 5, sea: 0 },
    role: 'Répare et déblaie',
    desc: 'Répare véhicules et bâtiments autour de lui, déterre les mines, ouvre les murs.',
  },
  tank: {
    name: 'Blindés',
    cost: 3200,
    upkeep: 48,
    hp: 120,
    dmg: 15,
    range: 2.8,
    speed: 0.34,
    base: 'arms',
    hours: 16,
    skin: 'armor',
    vs: { foot: 0.75, light: 1.3, air: 0, wall: 1.2 },
    role: 'Mène l’assaut',
    desc: 'Rapides et solides. À protéger des lance-missiles.',
  },
  heavy: {
    name: 'Chars lourds',
    cost: 5600,
    upkeep: 78,
    hp: 240,
    dmg: 26,
    range: 3.2,
    speed: 0.2,
    base: 'arms',
    hours: 28,
    skin: 'armor',
    vs: { foot: 0.6, air: 0, wall: 1.6 },
    role: 'Enfonce les lignes',
    desc: 'Lents, chers, presque impossibles à arrêter de face.',
    tech: 'materials',
  },
  art: {
    name: 'Artillerie',
    cost: 2800,
    upkeep: 40,
    hp: 45,
    dmg: 20,
    range: 9,
    speed: 0.18,
    base: 'arms',
    hours: 14,
    skin: 'light',
    vs: { air: 0, wall: 1.5 },
    role: 'Frappe de loin',
    desc: 'Réduit les défenses avant l’assaut. Sans défense de près.',
  },
  aa: {
    name: 'Blindé antiaérien',
    cost: 2600,
    upkeep: 36,
    hp: 80,
    dmg: 11,
    range: 5.5,
    speed: 0.32,
    base: 'arms',
    hours: 12,
    skin: 'light',
    vs: { foot: 1.2, armor: 0.3, air: 2.4, wall: 0.3, sea: 0.3 },
    role: 'Nettoie le ciel',
    desc: 'Accompagne la colonne et la protège des hélicoptères et des avions.',
  },
  heli: {
    name: 'Hélicoptères',
    cost: 4000,
    upkeep: 64,
    hp: 85,
    dmg: 14,
    range: 3.2,
    speed: 0.75,
    base: 'airbase',
    hours: 18,
    skin: 'air',
    vs: { foot: 1.1, armor: 1.4, light: 1.4, air: 0.6, wall: 0.8, sea: 0.8 },
    role: 'Passe partout',
    desc: 'Survolent murs et rivières. Craignent missiles et antiaériens.',
  },
  air: {
    name: 'Escadrille',
    cost: 4200,
    upkeep: 62,
    hp: 70,
    dmg: 46,
    range: 1.5,
    speed: 1.7,
    base: 'airbase',
    hours: 18,
    skin: 'air',
    vs: { air: 0 },
    role: 'Bombarde au loin',
    desc: 'Bombarde n’importe où, puis rentre se réarmer. Craint la défense aérienne.',
  },
  ship: {
    name: 'Frégate',
    cost: 5200,
    upkeep: 70,
    hp: 170,
    dmg: 18,
    range: 8,
    speed: 0.36,
    base: 'navy',
    hours: 24,
    skin: 'sea',
    vs: { air: 0.7, wall: 1.2 },
    role: 'Tient les rives',
    desc: 'Bombarde les rives et couvre la flotte.',
  },
  sub: {
    name: 'Sous-marin',
    cost: 6000,
    upkeep: 74,
    hp: 90,
    dmg: 42,
    range: 5,
    speed: 0.3,
    base: 'navy',
    hours: 26,
    skin: 'sea',
    vs: { foot: 0, armor: 0, light: 0, air: 0, wall: 0.4, sea: 2 },
    role: 'Coule les navires',
    desc: 'Invisible, redoutable contre les navires.',
  },
};
export const UNIT_KINDS = Object.keys(UNITS) as UnitKind[];
/** Units one base can house, and units waiting on one production line. */
export const BASE_CAP: Record<Base, number> = { barracks: 10, arms: 8, airbase: 5, navy: 5 };
export const BASES = Object.keys(BASE_CAP) as Base[];
export const QUEUE = 8;

/** Fixed defences. They need current: cutting the power of a city disarms it. */
export interface TowerDef {
  dmg: number;
  range: number;
  /** Ticks between two shots. */
  pace: number;
  vs: Partial<Record<Armour, number>>;
}
export const TOWERS: Partial<Record<BType, TowerDef>> = {
  nest: { dmg: 7, range: 4, pace: 3, vs: { foot: 1.6, armor: 0.25, light: 0.8, air: 0.5, sea: 0.2 } },
  turret: { dmg: 24, range: 5.5, pace: 6, vs: { foot: 0.5, light: 1.3, air: 0, sea: 1.2 } },
  pulse: { dmg: 58, range: 6.5, pace: 10, vs: { foot: 1.2, air: 0.4 } },
};
/** A command post sees further: its defences reach this much more. */
export const RADAR_REACH = 1.25;

/** Orders given to chosen units. Without one, they follow the stance of the whole army. */
export const ORDERS = {
  move: ['Aller', 'Se rend au point désigné sans poursuivre personne.'],
  attack: ['Attaquer', 'Avance en engageant tout ce qui résiste, ou détruit la cible désignée.'],
  enter: ['Occuper', 'Entre dans le bâtiment désigné et le tient : sacs de sable, tirs depuis les fenêtres.'],
  leave: ['Sortir', 'Évacue le bâtiment et tient la rue devant sa porte.'],
  hold: ['Tenir', 'Reste sur place et tire sur ce qui approche.'],
  patrol: ['Patrouiller', 'Va et vient entre ici et le point désigné.'],
  free: ['État-major', 'Rend ces unités au plan général.'],
} as const;
export type Order = keyof typeof ORDERS;
export const ORDER_KEYS = Object.keys(ORDERS) as [Order, ...Order[]];
/** Most units one order can name. */
export const MAX_GROUP = 120;

/**
 * Units a player can lead in person. `go`: cells per tick at most; `hits` of `dmg` every `gap` ticks, within `range`;
 * `blast`: radius of the explosion; `arc`: fires over houses.
 */
export interface LeadRule {
  go: number;
  gap: number;
  hits: number;
  dmg: number;
  range: number;
  blast?: number;
  arc?: boolean;
}
export const LEAD: Partial<Record<UnitKind, LeadRule>> = {
  inf: { go: 1.5, gap: 1, hits: 8, dmg: 1.5, range: 6 },
  eng: { go: 1.5, gap: 1, hits: 8, dmg: 1, range: 5 },
  // One round at a time: what a round is worth follows the time it takes to load the next one.
  rocket: { go: 1.3, gap: 6, hits: 1, dmg: 44, range: 9 },
  tank: { go: 2.6, gap: 6, hits: 1, dmg: 40, range: 12 },
  heavy: { go: 1.7, gap: 7, hits: 1, dmg: 80, range: 12 },
  aa: { go: 2.6, gap: 1, hits: 8, dmg: 1.8, range: 7 },
  art: { go: 1.7, gap: 10, hits: 1, dmg: 40, range: 16, blast: 1, arc: true },
  heli: { go: 6, gap: 1, hits: 4, dmg: 3, range: 6 },
};
/** Units that survive learn their trade: experience needed for each rank, and what it brings. */
export const VETERANCY = [
  { name: 'Recrues', xp: 0, dmg: 1, hp: 1 },
  { name: 'Aguerris', xp: 40, dmg: 1.15, hp: 1.1 },
  { name: 'Vétérans', xp: 120, dmg: 1.35, hp: 1.25 },
  { name: 'Élite', xp: 280, dmg: 1.6, hp: 1.4 },
];
export const vetOf = (xp: number) =>
  xp >= VETERANCY[3].xp ? 3 : xp >= VETERANCY[2].xp ? 2 : xp >= VETERANCY[1].xp ? 1 : 0;

/** Rounds of battle in a tick of the town, whatever its speed, and in a day of campaign. A round is a second at the usual pace. */
export const ROUNDS = 10,
  WATCH = 144;
export const GOALS = {
  land: ['Conquérir des terres', 'Le terrain occupé vous reste après la victoire.'],
  tribute: ['Exiger un tribut', 'Le vaincu verse un tiers de sa caisse.'],
  absorb: [
    'Absorber la ville',
    'Le vaincu disparaît : murs, terres et habitants deviennent les vôtres. Ils n’oublieront pas.',
  ],
  raze: [
    'Raser la ville',
    'Il ne reste rien, tout le monde est chassé. La région entière vous le fera payer pendant des années.',
  ],
  vassal: [
    'En faire une vassale',
    'Le vaincu garde son maire, mais verse un tribut chaque jour et ne décide plus de ses alliances.',
  ],
  colony: [
    'En faire une colonie',
    'Tribut lourd, matières premières emportées, culture imposée. La résistance durera autant que vous.',
  ],
  free: ['Gagner son indépendance', 'Réservé à une ville soumise : la victoire brise le lien avec sa suzeraine.'],
  regime: ['Renverser le maire', 'Le maire vaincu est destitué.'],
} as const;
export type Goal = keyof typeof GOALS;
export const STANCES = {
  guard: 'Défendre la ville',
  attack: 'Marcher sur l’ennemi',
  rally: 'Tenir le point de ralliement',
} as const;
export type Stance = keyof typeof STANCES;

/** What a general can decide for a whole army. The network of `tactics.ts` picks one every few hours. */
export const POSTURES = {
  rush: 'Assaut direct sur la mairie',
  siege: 'Détruit les défenses avant d’avancer',
  hunt: 'Cherche et détruit l’armée ennemie',
  starve: 'Coupe l’énergie et les usines',
  mass: 'Se regroupe et se répare',
  home: 'Rentre défendre la ville',
} as const;
export type Posture = keyof typeof POSTURES;
export const POSTURE_KEYS = Object.keys(POSTURES) as Posture[];
