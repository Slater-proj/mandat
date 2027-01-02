/** What happens in the streets of any town, and who has to come: the same list for the simulation and for the map. */
import type { BType } from './catalog.ts';

export const SERVICES = ['fire', 'police', 'health', 'works'] as const;
export type Service = (typeof SERVICES)[number];
/** Houses that send each service out, the best equipped first. */
export const HOUSES: Record<Service, BType[]> = {
  fire: ['fire'],
  police: ['police'],
  health: ['hospital', 'clinic'],
  // Whoever feeds a network repairs it (see mains.ts); the town hall lends two hands to those who have no plant.
  works: ['water', 'gasworks', 'biogas', 'gasplant', 'coal', 'hydro', 'mill', 'solar', 'wind', 'fusion', 'hall'],
};
/** Vehicles a house owns, as many as its garage holds. */
const UNITS_OF: Partial<Record<BType, number>> = {
  fire: 2,
  police: 2,
  clinic: 1,
  hospital: 3,
  water: 1,
  gasworks: 2,
  biogas: 1,
  gasplant: 2,
  coal: 2,
  hydro: 1,
  mill: 1,
  solar: 1,
  wind: 1,
  fusion: 2,
  hall: 1,
};
/** Those whose garage grows with each wing. */
const GARAGES = new Set<BType>(['fire', 'police', 'clinic', 'hospital']);
/** Its fleet: these very vehicles, at home or out. One that is out is not in the yard, and no other leaves in its place. */
export const fleetOf = (b: { type: BType; ext?: number }) =>
  (UNITS_OF[b.type] ?? 0) + (GARAGES.has(b.type) ? (b.ext ?? 0) : 0);
export const SERVICE_NAMES: Record<Service, { name: string; unit: string }> = {
  fire: { name: 'Pompiers', unit: 'Fourgon' },
  police: { name: 'Police', unit: 'Patrouille' },
  health: { name: 'Secours médicaux', unit: 'Ambulance' },
  works: { name: 'Réseaux', unit: 'Équipe technique' },
};
export interface CallDef {
  name: string;
  need: Service[];
  /** Those who come as well when the town has them: nobody is blamed when it has none. */
  aid?: Service[];
  /** Hours before it is too late, and hours of work once there. */
  hours: number;
  work: number;
  /** What people say when nobody came. */
  late: string;
}
export const CALLS = {
  fire: { name: 'Incendie', need: ['fire'], hours: 999, work: 0, late: '' },
  crash: {
    name: 'Accident de la route',
    need: ['health', 'police'],
    // They free whoever is stuck in the metal, then sweep the lane.
    aid: ['fire'],
    hours: 9,
    work: 1,
    late: 'Les blessés ont attendu des secours qui ne sont pas venus',
  },
  assault: {
    name: 'Agression',
    need: ['police', 'health'],
    hours: 7,
    work: 0.7,
    late: 'Agression en pleine rue : personne n’est intervenu',
  },
  burglary: {
    name: 'Cambriolage',
    need: ['police'],
    hours: 8,
    work: 1,
    late: 'Cambriolage : la police n’est jamais passée',
  },
  heist: {
    name: 'Braquage',
    need: ['police'],
    hours: 5,
    work: 1.5,
    late: 'Les braqueurs ont filé sans voir un uniforme',
  },
  brawl: {
    name: 'Rixe',
    need: ['police', 'health'],
    hours: 5,
    work: 1,
    late: 'La rixe a duré des heures sans qu’une patrouille se montre',
  },
  shooting: {
    name: 'Coups de feu',
    need: ['police', 'health'],
    hours: 5,
    work: 2,
    late: 'Des coups de feu dans la foule, et personne n’est venu',
  },
  malaise: { name: 'Malaise', need: ['health'], hours: 6, work: 0.7, late: 'Un malade a attendu l’ambulance en vain' },
  work: {
    name: 'Accident du travail',
    need: ['health', 'fire'],
    hours: 8,
    work: 1,
    late: 'Accident du travail : les secours ne sont pas venus',
  },
  trapped: {
    name: 'Personne coincée',
    need: ['fire'],
    hours: 12,
    work: 1,
    late: 'Une personne est restée coincée toute la journée',
  },
  noise: {
    name: 'Tapage',
    need: ['police'],
    hours: 10,
    work: 0.5,
    late: 'Encore une nuit blanche : personne n’a fait cesser le tapage',
  },
  jam: {
    name: 'Carrefour bloqué',
    need: ['police'],
    hours: 6,
    work: 1,
    late: 'Le carrefour est resté bloqué pendant des heures, sans un agent pour faire la circulation',
  },
  cellar: {
    name: 'Cave inondée',
    need: ['fire'],
    hours: 14,
    work: 1.5,
    late: 'Les caves inondées n’ont pas été pompées',
  },
  slope: {
    name: 'Accident de ski',
    need: ['health'],
    hours: 8,
    work: 0.8,
    late: 'Un skieur blessé a attendu des heures dans le froid',
  },
  drown: {
    name: 'Baigneur en difficulté',
    need: ['health', 'fire'],
    hours: 5,
    work: 0.7,
    late: 'Un baigneur a failli se noyer, faute de secours',
  },
  march: {
    name: 'Manifestation',
    need: ['police'],
    hours: 7,
    work: 3,
    late: 'Le cortège a défilé sans voir un seul uniforme',
  },
  squat: {
    name: 'Évacuation d’un squat',
    need: ['police'],
    hours: 20,
    work: 2,
    late: 'L’évacuation du squat n’a pas eu lieu, faute de patrouille',
  },
  burst: {
    name: 'Fuite d’eau',
    need: ['works'],
    hours: 48,
    work: 5,
    late: 'La conduite a fui deux jours durant : la chaussée s’est effondrée',
  },
  gasleak: {
    name: 'Fuite de gaz',
    need: ['works', 'fire'],
    hours: 30,
    work: 4,
    late: 'La fuite de gaz n’a jamais été réparée',
  },
  outage: {
    name: 'Panne électrique',
    need: ['works'],
    hours: 48,
    work: 3,
    late: 'Le quartier est resté deux jours sans courant',
  },
} satisfies Record<string, CallDef>;
export type CallKind = keyof typeof CALLS;
export const callDef = (k: CallKind): CallDef => CALLS[k];
/** Everybody a call may bring out. */
export const comers = (k: CallKind): Service[] => [...callDef(k).need, ...(callDef(k).aid ?? [])];
/** Who decides to send help: the houses themselves, the houses after a while, or the mayor alone. */
export const DUTIES = [
  { name: 'Automatique', desc: 'Les équipes partent seules dès l’appel.' },
  { name: 'Vous d’abord', desc: 'Vous avez deux heures pour envoyer qui vous voulez ; ensuite, elles partent seules.' },
  { name: 'Sur votre ordre', desc: 'Personne ne sort sans votre décision.' },
] as const;
export type Duty = 0 | 1 | 2;
