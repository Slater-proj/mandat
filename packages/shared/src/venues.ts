/**
 * Places where one goes out: what is open, when, for how much, and who likes it. People go there with those they know, in
 * the evening after work and above all on days off; see outings.ts in the simulation.
 */
import type { BType } from './catalog.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from './constants.ts';

/** The match of the week at the stadium: every Saturday, from kick-off to the last whistle. */
export const MATCH = { day: 5, from: 17, to: 19 } as const;
export interface Venue {
  /** « au cinéma », after a verb. */
  to: string;
  /** Opening hours on a working day, then on a day off. */
  open: readonly [number, number];
  off: readonly [number, number];
  /** What one adult leaves at the till, and a child half of it. */
  price: number;
  /** Time spent there, in hours. */
  stay: readonly [number, number];
  /** How much each age likes it: children, up to 25, up to 45, up to 65, older. */
  ages: readonly [number, number, number, number, number];
  /** Hobbies that bring people there more often than others (index in HOBBIES). */
  hobbies: readonly number[];
  /** How many go together at most. */
  party: number;
  /** Rain, frost and heat keep people away. */
  outdoor?: true;
  /** Youngest visitor who may come. */
  from?: number;
  /** One sweats there: good for the body. */
  sport?: true;
}
export const VENUES = {
  cinema: {
    to: 'au cinéma',
    open: [13.5, 24],
    off: [13.5, 24],
    price: 8,
    stay: [2, 2.4],
    ages: [6, 9, 8, 7, 6],
    hobbies: [3, 7],
    party: 4,
  },
  bowling: {
    to: 'au bowling',
    open: [15, 24],
    off: [11, 24],
    price: 9,
    stay: [1.4, 2.2],
    ages: [3, 5, 4, 2, 1],
    hobbies: [],
    party: 5,
  },
  arcade: {
    to: 'au laser game',
    open: [14, 23],
    off: [11, 24],
    price: 7,
    stay: [1, 2],
    ages: [6, 7, 2, 0.4, 0],
    hobbies: [6],
    party: 5,
  },
  gym: {
    to: 'au gymnase',
    open: [7, 22],
    off: [8, 20],
    price: 4,
    stay: [1, 1.8],
    ages: [3, 5, 4, 2, 1],
    hobbies: [10, 15],
    party: 2,
    sport: true,
  },
  range: {
    to: 'au stand de tir',
    open: [10, 20],
    off: [9, 19],
    price: 10,
    stay: [1, 1.6],
    ages: [0, 2, 2.4, 2.4, 1],
    hobbies: [12],
    party: 2,
    outdoor: true,
    from: 16,
  },
  pitch: {
    to: 'au terrain de foot',
    open: [9, 22],
    off: [9, 21],
    price: 1,
    stay: [1.4, 2],
    ages: [5, 5, 3, 1, 0.6],
    hobbies: [0],
    party: 6,
    outdoor: true,
    sport: true,
  },
  mall: {
    to: 'au centre commercial',
    open: [9, 20.5],
    off: [9.5, 20.5],
    price: 18,
    stay: [1.2, 2.6],
    ages: [3, 5, 4, 4, 3],
    hobbies: [4],
    party: 4,
  },
  pool: {
    to: 'à la piscine',
    open: [9, 20.5],
    off: [9.5, 19],
    price: 4,
    stay: [1.3, 2.4],
    ages: [6, 4, 3, 3, 3],
    hobbies: [10],
    party: 4,
    sport: true,
  },
  lookout: {
    to: 'au belvédère des chutes',
    open: [9, 20],
    off: [9, 20],
    price: 3,
    stay: [0.8, 1.6],
    ages: [4, 3, 4, 5, 5],
    hobbies: [5, 9, 13],
    party: 5,
    outdoor: true,
  },
} as const satisfies Partial<Record<BType, Venue>>;
export type VenueType = keyof typeof VENUES;
export const VENUE_TYPES = Object.keys(VENUES) as VenueType[];
export const venueOf = (t: BType): Venue | undefined => (VENUES as Partial<Record<BType, Venue>>)[t];
/** Whether the doors are open at this hour. Places without hours of their own are always open. */
export function opened(t: BType, hour: number, off: boolean): boolean {
  const v = venueOf(t);
  if (!v) return true;
  const [a, b] = off ? v.off : v.open;
  return hour >= a && hour < b;
}
/** Hour at which the last ones are shown out. */
export const closing = (t: BType, off: boolean) => venueOf(t)?.[off ? 'off' : 'open'][1] ?? 24;

// --- Cinema -------------------------------------------------------------------------------------
/** Hours at which the lights go down. */
export const SHOWS = [14, 16.5, 19, 21.5] as const;
/** People queue this long before a film, in hours. */
export const DOORS_OPEN = 1.4;
/** The next film to start, in hours from now, or -1 when it is too late or too early to stand in line. */
export function nextShow(hour: number): number {
  for (const s of SHOWS) if (hour >= s - DOORS_OPEN && hour < s) return s - hour;
  return -1;
}
/** Whether the film has begun for somebody who came at `since`: until then they stand in line outside. */
export function seated(since: number, tick: number): boolean {
  const h = (since % TICKS_PER_DAY) / TICKS_PER_HOUR,
    wait = nextShow(h);
  return wait < 0 || tick - since >= wait * TICKS_PER_HOUR;
}
/** Everything shown in the region: invented, one title and one genre each. */
export const FILMS = [
  ['Le Dernier Maire', 'drame'],
  ['Nuit blanche à Clairac', 'policier'],
  ['Les Marées contraires', 'romance'],
  ['Kilomètre zéro', 'action'],
  ['Une chaise pour deux', 'comédie'],
  ['Le Chant des grues', 'documentaire'],
  ['Orbite basse', 'science-fiction'],
  ['La Maison du phare', 'épouvante'],
  ['Trois boulangers', 'comédie'],
  ['Le Convoi de minuit', 'aventure'],
  ['Pluie sur le quai 9', 'policier'],
  ['Mon frère le yéti', 'famille'],
  ['Sous les gravats', 'guerre'],
  ['L’Été des grenouilles', 'famille'],
  ['Contre-plongée', 'action'],
  ['Elle danse encore', 'musical'],
] as const;
/** The film on the big sign: a new one every six days, not the same in every cinema. */
export const filmOf = (id: number, day: number) => FILMS[(Math.floor(day / 6) * 5 + id * 3) % FILMS.length];
