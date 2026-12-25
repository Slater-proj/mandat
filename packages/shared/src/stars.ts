/** Famous people: inhabitants like the others, whom strangers recognise in the street. Same words on both sides. */
import { FILMS } from './venues.ts';

export interface StarArt {
  name: string;
  /** What people say they are. */
  who: string;
  /** What a new work is, before its title. */
  work: string;
  /** Titles, all invented. */
  titles: readonly string[];
}
export const STAR_ARTS = {
  film: {
    name: 'Cinéma',
    who: 'vedette de cinéma',
    work: 'le film',
    titles: FILMS.map((f) => f[0]),
  },
  song: {
    name: 'Chanson',
    who: 'vedette de la chanson',
    work: 'l’album',
    titles: [
      'Rue des Volets verts',
      'Trois Heures du matin',
      'Le Bruit des grues',
      'Petite Monnaie',
      'Après l’averse',
      'Danse sur le parking',
      'Lettre au voisin',
      'Septembre encore',
      'La Dernière Rame',
      'Un feu sur deux',
      'Mon quartier penche',
      'Boulevard sans fin',
    ],
  },
  sport: {
    name: 'Sport',
    who: 'vedette du stade',
    work: 'la performance',
    titles: [
      'Trois buts en finale',
      'Le Record du tour',
      'Un arrêt à la dernière seconde',
      'La Remontée impossible',
      'Dix matchs sans défaite',
      'Le Marathon sous l’orage',
      'Médaille d’or régionale',
      'Le Sprint du siècle',
    ],
  },
} as const satisfies Record<string, StarArt>;
export type StarArtId = keyof typeof STAR_ARTS;

/** One star for so many inhabitants of the region, and never more than this at once. */
export const STAR_EACH = 420,
  STAR_MOST = 6;
/** Below, nobody turns round in the street; from there on, a guard at their side, then two, then four. */
export const KNOWN = 30,
  GUARD_FROM = [38, 58, 78, 90] as const;
/** What a guard earns in a day, paid by the star, and what a police escort costs the town. */
export const GUARD_PAY = 26,
  ESCORT_COST = 45;
export const MEDAL_COST = 600;
/** Days before the same person may be asked for their support again. */
export const BACK_DAYS = 12;
export const STAR_ACTS = ['escort', 'medal', 'back'] as const;
export type StarAct = (typeof STAR_ACTS)[number];

export const guardsFor = (fame: number) => GUARD_FROM.filter((v) => fame >= v).length;
export const renown = (fame: number) =>
  fame >= 85 ? 'légende vivante' : fame >= 65 ? 'célébrité' : fame >= 45 ? 'vedette' : 'visage connu';

export interface StarDTO {
  /** The inhabitant. */
  i: number;
  n: string;
  c: number;
  a: StarArtId;
  /** Fame in each town, 0 to 100. */
  f: number[];
  /** Latest work, empty before the first. */
  w: string;
  g: number[];
  /** Police escort, and medal of the town. */
  e: boolean;
  m: boolean;
  /** Building in front of which strangers stop them, 0 when they are left alone; and the strangers, children below zero. */
  b: number;
  l: number[];
  /** Day from which they may be asked for their support again. */
  k: number;
}
