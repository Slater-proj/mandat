/**
 * The long story: ages of a city, eras of the region, atomic weapons and the race to orbit. Texts and numbers only, the
 * rules live in the server (ages.ts, atom.ts, orbit.ts).
 */
import type { BType } from './catalog.ts';

// --- Ages of a city ---
/** `know`: sum of the levels of its crafts. A city that shrinks loses its rank: a metropolis has to be kept alive. */
export const AGES = [
  { name: 'Hameau', pop: 0, know: 0, desc: 'Quelques toits autour d’une place.' },
  { name: 'Village', pop: 100, know: 0, desc: 'On s’y connaît tous.' },
  { name: 'Bourg', pop: 260, know: 4, desc: 'Un marché, des métiers, des rivalités.' },
  { name: 'Ville', pop: 480, know: 9, desc: 'Des quartiers, une presse, une opposition.' },
  { name: 'Cité', pop: 750, know: 15, desc: 'Son nom compte dans toute la région.' },
  { name: 'Métropole', pop: 1000, know: 20, desc: 'Elle attire, elle dévore, elle rayonne.' },
  { name: 'Mégalopole', pop: 1500, know: 26, desc: 'Une ville si grande qu’elle en a absorbé d’autres.' },
] as const;
/** Below this share of the population of its age, a city falls back. */
export const AGE_KEEP = 0.72;
export const ageOf = (pop: number, know: number, now = 0) => {
  let a = 0;
  while (a + 1 < AGES.length && pop >= AGES[a + 1].pop && know >= AGES[a + 1].know) a++;
  return a < now && pop >= AGES[now].pop * AGE_KEEP ? now : a;
};
/** What the region gives to a city that reaches an age, once. */
export const ageGift = (age: number) => age * 2500;

// --- Eras of the region ---
/** `war`: appetite for war. `come`: newcomers from far away. */
export const ERAS = {
  dawn: { name: 'L’Aube', desc: 'Tout est à bâtir. Personne n’a encore rien à défendre.', war: 0.3, come: 1.15 },
  rise: { name: 'L’Essor', desc: 'Les villes grandissent, se relient et s’observent.', war: 1, come: 1.05 },
  golden: {
    name: 'L’Âge d’or',
    desc: 'La paix dure, on s’y habitue. C’est ainsi que les guerres reviennent.',
    war: 0.6,
    come: 1.2,
  },
  rivalry: { name: 'Les Rivalités', desc: 'Les voisins comptent leurs griefs et leurs canons.', war: 1.7, come: 1 },
  war: { name: 'La Guerre', desc: 'La région se bat.', war: 0.7, come: 0.6 },
  cold: { name: 'La Guerre froide', desc: 'Deux villes peuvent se détruire. Aucune n’ose.', war: 0.5, come: 1 },
  ashes: {
    name: 'Les Cendres',
    desc: 'Le ciel est gris, la terre est malade. On enterre et on recommence.',
    war: 0.1,
    come: 0.5,
  },
  rebirth: {
    name: 'La Renaissance',
    desc: 'On relève les murs. Ceux qui ont vu ne veulent plus revoir.',
    war: 0.2,
    come: 1.35,
  },
  stars: {
    name: 'La Course aux étoiles',
    desc: 'Les villes regardent en l’air, et se disputent le ciel.',
    war: 0.8,
    come: 1.15,
  },
} as const;
export type EraId = keyof typeof ERAS;

// --- Atomic weapons ---
export const ATOM = {
  cost: 34000,
  uranium: 12,
  /** Days to build a warhead, and warheads one silo can hold. */
  days: 18,
  hold: 2,
  /** Flight time in ticks, cells flattened, cells damaged. */
  flight: 20,
  core: 6,
  reach: 12,
  /** Days during which nobody signs anything with a city that fired. */
  shame: 240,
};
/** Radioactive level above which the ground makes people ill, and above which nothing is built. */
export const TOXIC = 24;

// --- Space ---
/** What flies, from the engine tied to its stand to the giant whose two stages both come home. */
export const ROCKETS = ['stand', 'light', 'medium', 'giant'] as const;
export type RocketId = (typeof ROCKETS)[number];
export const ROCKET_NAMES: Record<RocketId, string> = {
  stand: 'Banc d’essai',
  light: 'Petit lanceur de 30 m',
  medium: 'Lanceur de 70 m, premier étage récupéré',
  giant: 'Lanceur géant de 121 m, entièrement récupéré',
};
/** Days between the take-off of the giant and the return of its ship. */
export const ALOFT = 4;
/**
 * How far each rocket is felt, in cells from the middle of its pad. `roar`: it wakes people up. `glass`: its shock wave
 * cracks windows. `fire`: where the pieces come down, the day it blows up.
 */
export const SHOCK: Record<RocketId, { roar: number; glass: number; fire: number }> = {
  stand: { roar: 11, glass: 0, fire: 6 },
  light: { roar: 17, glass: 7, fire: 9 },
  medium: { roar: 24, glass: 10, fire: 13 },
  giant: { roar: 34, glass: 15, fire: 18 },
};
/** Ways of running a space centre (index in MODES): neighbours sent away before each flight, or a flood of water. */
export const EVACUATED = 1,
  MUFFLED = 2;
/** Rockets leave in the afternoon, when everybody is up. */
export const LIFT_OFF = 15;
/** Homes that would hear a rocket, lose their windows, and stand under its pieces. */
export function exposed(
  pad: { x: number; y: number; n: number },
  l: Iterable<{ type: string; x: number; y: number; n: number }>,
  rocket: RocketId,
) {
  const out = { roar: 0, glass: 0, fire: 0 },
    r = SHOCK[rocket];
  for (const b of l) {
    if (b.type !== 'res') continue;
    const d = Math.hypot(b.x + b.n / 2 - pad.x - pad.n / 2, b.y + b.n / 2 - pad.y - pad.n / 2);
    for (const k of ['roar', 'glass', 'fire'] as const) if (d < r[k]) out[k]++;
  }
  return out;
}
export const MISSIONS = {
  bench: {
    name: 'Essais au sol',
    desc: 'Un moteur hurle, attaché à son banc. Rien ne vole encore, et tout se joue là.',
    cost: 6000,
    days: 6,
    mind: 3,
    rocket: 'stand',
  },
  hop: {
    name: 'Fusée d’essai',
    desc: 'Un petit lanceur monte, s’éteint et retombe au large. Les ingénieurs récoltent des chiffres, la ville des souvenirs.',
    cost: 11000,
    days: 9,
    mind: 3,
    after: 'bench',
    rocket: 'light',
  },
  sputnik: {
    name: 'Premier satellite',
    desc: 'Un bip dans le ciel, et toute une ville le nez en l’air : le moral remonte pour longtemps.',
    cost: 18000,
    days: 14,
    mind: 3,
    after: 'hop',
    rocket: 'light',
  },
  meteo: {
    name: 'Œil du ciel',
    desc: 'Tempêtes, séismes et crues sont vus venir : deux fois moins de blessés, chez vos alliées aussi.',
    cost: 24000,
    days: 18,
    mind: 3,
    after: 'sputnik',
    rocket: 'light',
  },
  relay: {
    name: 'Réseau orbital',
    desc: 'La ville est reliée au monde entier : commerces et bureaux rapportent 12 % de plus.',
    cost: 28000,
    days: 20,
    mind: 4,
    after: 'sputnik',
    rocket: 'medium',
  },
  watch: {
    name: 'Sentinelle',
    desc: 'Un tir de missile est vu dès le départ : l’interception est bien plus sûre.',
    cost: 30000,
    days: 20,
    mind: 4,
    after: 'meteo',
    rocket: 'medium',
  },
  station: {
    name: 'Station habitée',
    desc: 'Un laboratoire en apesanteur : la recherche avance 35 % plus vite.',
    cost: 52000,
    days: 30,
    mind: 4,
    after: 'relay',
    rocket: 'medium',
  },
  giant: {
    name: 'Lanceur géant',
    desc: 'Une tour de cent quarante mètres, une fusée d’acier de cent vingt et un. Le premier étage revient dans les bras de la tour, le vaisseau quelques jours plus tard.',
    cost: 74000,
    days: 34,
    mind: 5,
    after: 'station',
    rocket: 'giant',
  },
  moon: {
    name: 'Base lunaire',
    desc: 'Elle renvoie 45 de fer et 8 de cobalt par jour, et une idée neuve de la place qu’on occupe.',
    cost: 85000,
    days: 40,
    mind: 5,
    after: 'giant',
    rocket: 'giant',
  },
  ark: {
    name: 'L’Arche',
    desc: 'Un vaisseau pour une autre étoile, et une banque du vivant : les espèces disparues de la région reviennent.',
    cost: 160000,
    days: 60,
    mind: 5,
    after: 'moon',
    rocket: 'giant',
  },
} as const satisfies Record<
  string,
  { name: string; desc: string; cost: number; days: number; mind: number; after?: string; rocket: RocketId }
>;
export type MissionId = keyof typeof MISSIONS;
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];
/**
 * What each thing in orbit earns in a day, in euros: rights of broadcast, forecasts, pictures of fields and forests, other
 * people's satellites carried up, metals sold. A programme pays itself back in about five years.
 */
const PAY: Partial<Record<MissionId, number>> = {
  sputnik: 130,
  meteo: 260,
  relay: 340,
  watch: 210,
  station: 520,
  giant: 900,
  moon: 380,
};
export const orbitPay = (m: MissionId) => PAY[m] ?? 0;
/** Odds that a launch goes well: practice counts, and every failure teaches something. */
export const launchOdds = (mind: number, flights: number, fails: number) =>
  Math.min(0.98, 0.79 + mind * 0.02 + flights * 0.02 + fails * 0.05);
/** Share of the bill a partner city pays. */
export const SHARE_SPACE = 0.35;

// --- Fallen cities ---
export const FALLS = {
  emptied: 'vidée de ses habitants',
  razed: 'rasée par la guerre',
  absorbed: 'absorbée par sa voisine',
  burnt: 'détruite par le feu nucléaire',
} as const;
export type FallWhy = keyof typeof FALLS;
export interface FallenDTO {
  city: number;
  name: string;
  /** Days of its founding and of its end, and its largest population. */
  from: number;
  to: number;
  peak: number;
  why: FallWhy;
  by?: string;
}
/** A missile in flight. */
export interface SalvoDTO {
  id: number;
  from: number;
  x: number;
  y: number;
  X: number;
  Y: number;
  /** Launch and impact, in ticks. */
  t: number;
  at: number;
}
/** What everybody knows of the long story. */
export interface SagaDTO {
  era: EraId;
  since: number;
  /** Past eras: [era, first day]. */
  log: [EraId, number][];
  /** Dust in the high atmosphere, 0 to 100: the nuclear winter. */
  dim: number;
  lost: FallenDTO[];
  /** City that flew each mission first. */
  firsts: Partial<Record<MissionId, string>>;
  salvos: SalvoDTO[];
}
export interface OrbitDTO {
  done: MissionId[];
  cur: MissionId | '';
  left: number;
  /** City sharing the bill, -1 when alone. */
  pal: number;
  flights: number;
  fails: number;
  /** Days before the ship of the giant comes home, 0 when it is on the ground. */
  aloft: number;
  /** Grievances of the neighbours, homes given double glazing (0 or 1), and days of inquiry left after an accident. */
  anger: number;
  soft: number;
  probe: number;
  /** Tick at which the pieces of a rocket that blew up reach the ground, 0 when the sky is empty, and which rocket. */
  fall: number;
  wreck: RocketId;
}
/** How many missions really left the ground for good: tests do not make a space age. */
export const orbital = (done: readonly MissionId[]) => done.filter((k) => k !== 'bench' && k !== 'hop').length;
/**
 * What the sky shows of a mission, in one number for the network: the rocket, and how it ends. 1 all is well, 2 it blows
 * up, 3 the ship comes home.
 */
export const flightCode = (r: RocketId, end: 1 | 2 | 3) => ROCKETS.indexOf(r) * 10 + end;
export const flightOf = (code: number) => ({
  rocket: ROCKETS[Math.floor(code / 10)] ?? 'giant',
  end: (code % 10) as 1 | 2 | 3,
});
export const SPACE_SITES: BType[] = ['spaceport'];
