/**
 * Progression. A city does not click on a research tree: its inhabitants learn their trade by doing it, and what they
 * know opens new works, machines and weapons. Each craft is carried by its best worker, the master, a real person who
 * can grow old, train a successor, or be lured away by a neighbour. The mayor grows too, through talents.
 */
import type { UnitKind } from './army.ts';
import type { BType } from './catalog.ts';
import { marvelNeeds } from './marvels.ts';

export const CRAFTS = {
  build: { name: 'Chantier', desc: 'Chaque chantier terminé et chaque atelier au travail forment des bâtisseurs.' },
  energy: { name: 'Énergie', desc: 'Centrales, éoliennes et pompes apprennent leur métier à ceux qui les tiennent.' },
  care: { name: 'Soin', desc: 'Cliniques, hôpitaux, pompiers et secours sauvent mieux avec l’expérience.' },
  mind: { name: 'Savoir', desc: 'Écoles, universités, théâtres et lieux de culte transmettent.' },
  trade: { name: 'Négoce', desc: 'Commerces, marchés, gares et ports apprennent à vendre loin.' },
  order: { name: 'Justice', desc: 'Commissariats, tribunaux et prisons apprennent le droit.' },
  earth: { name: 'Terre', desc: 'Fermes, bois, carrières et parcs connaissent leur sol.' },
  arms: { name: 'Armes', desc: 'Casernes, unités et batailles font les officiers.' },
} as const;
export type CraftId = keyof typeof CRAFTS;
export const CRAFT_IDS = Object.keys(CRAFTS) as CraftId[];
/** Experience needed for each level, from 1. */
export const CRAFT_XP = [30, 120, 360, 900, 2200];
export const CRAFT_RANKS = ['Débutants', 'Apprentis', 'Compagnons', 'Maîtres', 'Grands maîtres', 'Légendes'];
export const craftLevel = (xp: number) => CRAFT_XP.filter((v) => xp >= v).length;
/** Level from which a craft has a master with a name. */
export const MASTERY = 2;

/** Where a craft is practised. A building may teach nothing: the list is what counts. */
export const PRACTICE: Partial<Record<BType, CraftId>> = {
  ind: 'build',
  wind: 'energy',
  solar: 'energy',
  coal: 'energy',
  gasworks: 'energy',
  biogas: 'energy',
  gasplant: 'energy',
  hydro: 'energy',
  fusion: 'energy',
  water: 'energy',
  clinic: 'care',
  hospital: 'care',
  rescue: 'care',
  fire: 'care',
  sewer: 'care',
  school: 'mind',
  univ: 'mind',
  culture: 'mind',
  temple: 'mind',
  com: 'trade',
  market: 'trade',
  depot: 'trade',
  port: 'trade',
  airport: 'trade',
  intl: 'trade',
  station: 'trade',
  bus: 'trade',
  carpark: 'trade',
  garage: 'trade',
  stadium: 'trade',
  library: 'mind',
  museum: 'mind',
  nursery: 'care',
  pool: 'care',
  cinema: 'trade',
  bowling: 'trade',
  arcade: 'trade',
  gym: 'care',
  range: 'trade',
  pitch: 'care',
  mall: 'trade',
  zoo: 'earth',
  fair: 'trade',
  ski: 'trade',
  lookout: 'trade',
  trail: 'earth',
  riviera: 'trade',
  police: 'order',
  prison: 'order',
  courthouse: 'order',
  hall: 'order',
  farm: 'earth',
  vfarm: 'earth',
  lumber: 'earth',
  quarry: 'earth',
  mine: 'earth',
  well: 'earth',
  rig: 'earth',
  steelworks: 'build',
  refinery: 'energy',
  chipworks: 'mind',
  carworks: 'build',
  exchange: 'trade',
  park: 'earth',
  reserve: 'earth',
  recycler: 'earth',
  dump: 'earth',
  barracks: 'arms',
  arms: 'arms',
  airbase: 'arms',
  navy: 'arms',
  nest: 'arms',
  turret: 'arms',
  sam: 'arms',
  radar: 'arms',
  silo: 'arms',
  spaceport: 'mind',
  pulse: 'arms',
  bunker: 'arms',
};
type Need = readonly [CraftId, number];
/** Level of a craft each building calls for. Not listed: open to the smallest village. */
export const NEEDS: Partial<Record<BType, Need>> = {
  ...marvelNeeds(),
  coal: ['energy', 1],
  solar: ['energy', 1],
  gasworks: ['energy', 1],
  hydro: ['energy', 2],
  biogas: ['energy', 2],
  gasplant: ['energy', 3],
  sewer: ['care', 1],
  hospital: ['care', 2],
  rescue: ['care', 3],
  univ: ['mind', 1],
  market: ['trade', 1],
  bus: ['trade', 1],
  depot: ['trade', 2],
  station: ['trade', 2],
  port: ['trade', 2],
  airport: ['trade', 3],
  intl: ['trade', 4],
  stadium: ['build', 2],
  museum: ['mind', 2],
  zoo: ['earth', 2],
  fair: ['build', 3],
  ski: ['build', 2],
  lookout: ['build', 1],
  riviera: ['trade', 2],
  prison: ['order', 1],
  courthouse: ['order', 2],
  quarry: ['earth', 1],
  mine: ['earth', 1],
  well: ['earth', 1],
  rig: ['earth', 3],
  steelworks: ['build', 2],
  refinery: ['energy', 2],
  chipworks: ['mind', 2],
  carworks: ['build', 3],
  exchange: ['trade', 2],
  reserve: ['earth', 2],
  arms: ['arms', 1],
  turret: ['arms', 1],
  radar: ['arms', 1],
  silo: ['arms', 4],
  spaceport: ['mind', 3],
  sam: ['arms', 2],
  airbase: ['arms', 2],
  navy: ['arms', 2],
  pulse: ['arms', 3],
};
export const UNIT_NEEDS: Partial<Record<UnitKind, number>> = {
  rocket: 1,
  eng: 1,
  tank: 1,
  aa: 2,
  art: 2,
  heli: 2,
  ship: 2,
  heavy: 3,
  air: 3,
  sub: 3,
};
/** What a level opens besides buildings and units. Towers are the third floor of a zoned plot. */
export const HIGH = 2,
  FAST = 1;
const EXTRAS: Partial<Record<CraftId, Record<number, string>>> = {
  build: { [FAST]: 'Autoroutes', [HIGH]: 'Tours d’habitation et de bureaux' },
};
/** From this level on, the buildings of a craft also cost less to run, a little more at each level. */
export const THRIFT = { from: 3, cut: 0.06 };
export const thrift = (level: number) => 1 - Math.max(0, level - THRIFT.from + 1) * THRIFT.cut;
export const perksAt = (k: CraftId, level: number) => [
  ...(EXTRAS[k]?.[level] ? [EXTRAS[k][level]] : []),
  level < THRIFT.from
    ? 'Travaux 4 % moins chers'
    : `Travaux 4 % et entretien ${Math.round(100 * (1 - thrift(level)))} % moins chers`,
];
/** Everything one level of one craft opens. */
export const opensAt = (k: CraftId, level: number) => ({
  buildings: (Object.keys(NEEDS) as BType[]).filter((t) => NEEDS[t]![0] === k && NEEDS[t]![1] === level),
  units: k === 'arms' ? (Object.keys(UNIT_NEEDS) as UnitKind[]).filter((u) => UNIT_NEEDS[u] === level) : [],
});
/** Each level makes the works of a craft cheaper. */
export const CRAFT_CUT = 0.04;

/** One craft of a city, as everybody sees it. */
export interface CraftDTO {
  xp: number;
  /** Earned per day. */
  gain: number;
  master?: { id: number; name: string; sex: number; age: number };
}
/** Price of the plans that lead to the next level: money buys time. `rate`: talents, and a friend who already knows. */
export const planPrice = (xp: number, rate = 1) => {
  const l = craftLevel(xp);
  return l >= CRAFT_XP.length ? 0 : Math.round(((CRAFT_XP[l] - xp) * 45 * (l + 1) * rate) / 50) * 50;
};
/** A friendly city that knows more sells its plans cheaper, and pockets half the price. */
export const FRIEND = { relation: 55, rate: 0.7 };
export const poachPrice = (level: number) => 3000 + level * 2500;

// --- Talents of the mayor ---
export const PATHS = {
  builder: 'Bâtisseur',
  tribune: 'Tribun',
  strategist: 'Stratège',
  steward: 'Intendant',
} as const;
export type PathId = keyof typeof PATHS;
interface TalentDef {
  path: PathId;
  name: string;
  desc: string;
}
/** In each path, a talent needs the one before it. */
export const TALENTS = {
  frugal: { path: 'builder', name: 'Carnet d’adresses', desc: 'Les équipements publics coûtent 8 % de moins.' },
  swift: { path: 'builder', name: 'Trois équipes', desc: 'Les chantiers publics durent un tiers de moins.' },
  works: { path: 'builder', name: 'Grands travaux', desc: 'Six projets financés en même temps au lieu de quatre.' },
  guild: { path: 'builder', name: 'Compagnonnage', desc: 'La ville apprend tous ses savoir-faire 25 % plus vite.' },
  voice: { path: 'tribune', name: 'La voix qui porte', desc: 'Le moral de la ville remonte un peu chaque jour.' },
  whip: { path: 'tribune', name: 'Couloirs du conseil', desc: 'Une voix acquise de plus à chaque vote.' },
  stump: { path: 'tribune', name: 'Bête de campagne', desc: 'Vous partez avec une longueur d’avance aux élections.' },
  envoy: { path: 'tribune', name: 'Table ouverte', desc: 'Les villes voisines vous apprécient de plus en plus.' },
  drill: { path: 'strategist', name: 'Cadence', desc: 'Les unités sortent de leurs bases 25 % plus vite.' },
  quarter: { path: 'strategist', name: 'Intendance militaire', desc: 'Les unités coûtent 12 % de moins.' },
  bastion: {
    path: 'strategist',
    name: 'Pas un pas en arrière',
    desc: 'Vos troupes frappent 15 % plus fort chez vous.',
  },
  elite: { path: 'strategist', name: 'École de guerre', desc: 'Les nouvelles unités arrivent déjà aguerries.' },
  haggle: { path: 'steward', name: 'Marchandage', desc: 'Les plans et les maîtres coûtent un quart de moins.' },
  ledger: { path: 'steward', name: 'Comptes d’apothicaire', desc: 'L’administration coûte 10 % de moins.' },
  heirs: {
    path: 'steward',
    name: 'Passage de relais',
    desc: 'Un maître qui part laisse toujours un successeur formé.',
  },
  yield: { path: 'steward', name: 'Argent qui dort', desc: 'La caisse rapporte 0,4 % par jour, 600 € au plus.' },
} as const satisfies Record<string, TalentDef>;
export type TalentId = keyof typeof TALENTS;
export const TALENT_IDS = Object.keys(TALENTS) as TalentId[];
export const pathOf = (p: PathId) => TALENT_IDS.filter((t) => TALENTS[t].path === p);
/** Fame needed to reach a level of the mayor: 60, 180, 360, 600… */
export const fameFor = (level: number) => 30 * level * (level + 1);
export const mayorLevel = (fame: number) => {
  let l = 0;
  while (l < TALENT_IDS.length && fame >= fameFor(l + 1)) l++;
  return l;
};
/** What stands between the mayor and a talent, or ''. */
export function talentIssue(t: TalentId, fame: number, have: readonly TalentId[]): string {
  if (have.includes(t)) return 'Déjà acquis';
  const l = pathOf(TALENTS[t].path),
    before = l[l.indexOf(t) - 1];
  if (before && !have.includes(before)) return `Il faut d’abord : ${TALENTS[before].name}`;
  return mayorLevel(fame) > have.length ? '' : 'Aucun point disponible';
}
export const TITLES = [
  'Élu·e de village',
  'Notable',
  'Figure locale',
  'Bâtisseur·se',
  'Poids lourd',
  'Homme ou femme d’État',
  'Légende vivante',
];
export const titleOf = (fame: number) => TITLES[Math.min(TITLES.length - 1, Math.ceil(mayorLevel(fame) / 2.7))];
