/**
 * Regimes: from liberal democracy to armed dictatorship. Nobody picks one from a menu: it is where ordinances, the
 * police and the weight of the army slowly take a city, one decision at a time.
 */
export interface RegimeDef {
  id: 'liberal' | 'democracy' | 'firm' | 'strict' | 'dictature';
  name: string;
  /** From this much authority, 0 to 100. */
  from: number;
  desc: string;
  /** What makes it attractive, and its price. */
  good: string[];
  bad: string[];
  /** Newcomers, research, trade, crime. */
  pull: number;
  science: number;
  trade: number;
  crime: number;
  /** Price and pace of the army, share of the slots. */
  army: number;
  drill: number;
  slots: number;
  /** Mood of citizens, points. */
  mood: number;
}
export const REGIMES: RegimeDef[] = [
  {
    id: 'liberal',
    name: 'Démocratie libérale',
    from: 0,
    desc: 'La presse enquête, la rue s’exprime, on vient de loin pour s’installer.',
    good: ['Habitants et visiteurs affluent', 'La recherche avance plus vite', 'Le commerce prospère'],
    bad: ['L’armée coûte cher et se forme lentement', 'Un peu plus de délinquance', 'Le conseil vote tout'],
    pull: 1.2,
    science: 1.15,
    trade: 1.1,
    crime: 1.08,
    army: 1.15,
    drill: 0.85,
    slots: 0.8,
    mood: 2.5,
  },
  {
    id: 'democracy',
    name: 'Démocratie',
    from: 18,
    desc: 'Des élections, un conseil, une police qui rend des comptes.',
    good: ['Un équilibre sans mauvaise surprise'],
    bad: ['Aucun avantage particulier'],
    pull: 1,
    science: 1,
    trade: 1,
    crime: 1,
    army: 1,
    drill: 1,
    slots: 1,
    mood: 0,
  },
  {
    id: 'firm',
    name: 'Pouvoir fort',
    from: 42,
    desc: 'L’ordre d’abord. Les libertés reculent, la délinquance aussi.',
    good: ['Moins de délinquance', 'Une armée moins chère et plus vite formée'],
    bad: ['La jeunesse et les chercheurs s’en vont', 'Les voisins se méfient'],
    pull: 0.88,
    science: 0.95,
    trade: 0.94,
    crime: 0.84,
    army: 0.9,
    drill: 1.2,
    slots: 1.15,
    mood: -1.5,
  },
  {
    id: 'strict',
    name: 'Régime autoritaire',
    from: 60,
    desc: 'On baisse la voix dans les cafés. L’opposition se réunit la nuit.',
    good: ['Délinquance étouffée', 'Une grande armée, vite levée'],
    bad: ['La dissidence grandit en silence', 'On part dès qu’on peut', 'Le commerce souffre'],
    pull: 0.68,
    science: 0.86,
    trade: 0.85,
    crime: 0.68,
    army: 0.8,
    drill: 1.45,
    slots: 1.3,
    mood: -4,
  },
  {
    id: 'dictature',
    name: 'Dictature militaire',
    from: 80,
    desc: 'Drapeaux, haut-parleurs et patrouilles. Tout obéit, jusqu’au jour où plus rien n’obéit.',
    good: ['L’armée la plus nombreuse et la moins chère', 'Presque aucune délinquance', 'Aucun vote à gagner'],
    bad: ['Soulèvements et putschs', 'Exode des talents', 'Isolement diplomatique'],
    pull: 0.45,
    science: 0.76,
    trade: 0.72,
    crime: 0.55,
    army: 0.7,
    drill: 1.7,
    slots: 1.5,
    mood: -7,
  },
];
export const regimeAt = (rule: number): RegimeDef => {
  let r = REGIMES[0];
  for (const x of REGIMES) if (rule >= x.from) r = x;
  return r;
};
/** Authority of a city where nothing pushes either way. */
export const RULE_REST = 28;
/** How much each ordinance leans towards authority (positive) or liberties (negative). */
export const LEAN: Record<string, number> = {
  cctv: 6,
  curfew: 10,
  press: 13,
  martial: 18,
  oneParty: 20,
  closed: 9,
  conscription: 8,
  cult: 9,
  freePress: -12,
  referendum: -10,
  asylum: -6,
  transparency: -8,
  equality: -4,
  mediators: -3,
};
/** Ordinances that cannot stand together. */
export const CLASH: [string, string][] = [
  ['press', 'freePress'],
  ['oneParty', 'referendum'],
  ['closed', 'asylum'],
  ['oneParty', 'freePress'],
  ['martial', 'referendum'],
  ['cult', 'transparency'],
];
/** Dissent, 0 to 100: from here people gather, and from there they rise. */
export const UNREST = 55,
  UPRISING = 82;
