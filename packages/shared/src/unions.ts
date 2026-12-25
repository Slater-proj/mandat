/**
 * Three invented unions, one per camp: those who own the shops, those who work in them, and those who work for the town.
 * They want different things, and what pleases one may cost another. Same words for the server and the screen.
 */
export const UNIONS = [
  {
    id: 'boss',
    name: 'Cercle du Comptoir',
    short: 'Comptoir',
    who: 'patrons et commerçants',
    color: '#27406e',
    ink: '#f3e3b0',
    act: 'Un jour de grève, ils baissent le rideau : leurs employés restent dehors.',
  },
  {
    id: 'hands',
    name: 'Les Bras Croisés',
    short: 'Bras Croisés',
    who: 'ouvriers et employés',
    color: '#b3261e',
    ink: '#fff4e2',
    act: 'Un jour de grève, usines et magasins tournent au ralenti.',
  },
  {
    id: 'public',
    name: 'Service d’Abord',
    short: 'Service d’Abord',
    who: 'agents de la ville',
    color: '#3f7a5c',
    ink: '#f4f7ee',
    act: 'Un jour de grève, écoles, bus et guichets ferment à moitié. Police et secours restent.',
  },
] as const;

interface Demand {
  /** Index in UNIONS. */
  u: number;
  name: string;
  /** What the banner says. */
  slogan: string;
  /** What saying yes really does. */
  deal: string;
}
export const DEMANDS = {
  charges: {
    u: 0,
    name: 'Baisser la taxe sur les entreprises',
    slogan: 'On nous étrangle',
    deal: 'La taxe sur les entreprises baisse de 3 points.',
  },
  wageBill: {
    u: 0,
    name: 'Supprimer le salaire minimum',
    slogan: 'Laissez-nous embaucher',
    deal: 'Le salaire minimum municipal est abrogé. Les Bras Croisés ne l’oublieront pas.',
  },
  thieves: {
    u: 0,
    name: 'Protéger les vitrines',
    slogan: 'Nos rideaux ne suffisent plus',
    deal: 'La ville indemnise les commerces volés, et chaque commissariat passe en grands moyens.',
  },
  wages: {
    u: 1,
    name: 'Un salaire minimum',
    slogan: 'Nos bras ont un prix',
    deal: 'Le salaire minimum municipal est adopté. Le Cercle du Comptoir grince des dents.',
  },
  rents: {
    u: 1,
    name: 'Des loyers qu’on peut payer',
    slogan: 'Travailler et dormir dehors ?',
    deal: 'L’aide au logement est adoptée, à la charge de la ville.',
  },
  share: {
    u: 1,
    name: 'Une part des bénéfices',
    slogan: 'À qui profite l’usine ?',
    deal: 'Usines et commerces versent une prime à chaque employé, prise dans leur caisse.',
  },
  funds: {
    u: 2,
    name: 'Des moyens pour nos services',
    slogan: 'On ne soigne pas avec des promesses',
    deal: 'Les services à l’économie retrouvent un budget normal.',
  },
  pay: {
    u: 2,
    name: 'Rattraper les salaires publics',
    slogan: 'Nos paies ont dix ans de retard',
    deal: 'Chaque agent de la ville est augmenté de 6 %, et la ville verse le rattrapage.',
  },
  sold: {
    u: 2,
    name: 'Reprendre les services vendus',
    slogan: 'La ville n’est pas à vendre',
    deal: 'La ville rachète le dernier service cédé à une société.',
  },
} satisfies Record<string, Demand>;
export type DemandId = keyof typeof DEMANDS;
export const DEMAND_KEYS = Object.keys(DEMANDS) as DemandId[];
export const demandOf = (k: string): Demand | undefined => (DEMANDS as Record<string, Demand>)[k];

/** Hours at which a strike day begins and ends: shifts start early, and the accounts of the day are done after midnight. */
export const STRIKE_FROM = 7;
export interface UnionDTO {
  /** Members, and how angry they are, 0 to 100. */
  n: number;
  a: number;
  /** What they want most now, empty when nothing is worth a leaflet. */
  k: DemandId | '';
  /** Price of a yes for the town, at once. */
  cost: number;
  /** Until this day, they take the mayor's word. */
  word: number;
}
export interface StrikeDTO {
  u: number;
  /** Day of the strike, people staying away from work, and share of all posts that is, in percent. */
  day: number;
  n: number;
  p: number;
}
