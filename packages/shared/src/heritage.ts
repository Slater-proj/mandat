/**
 * What makes one town unlike the next: where its people come from, what they believe, what they hold sacred, how their
 * mayor thinks, the grudges it carries and who it answers to. Rules live on the server (sim/heritage.ts, sim/bonds.ts).
 */

import type { BType, Vec } from './catalog.ts';
import type { Trait } from './trades.ts';

export interface Culture {
  /** Name of the people, plural. */
  name: string;
  /** One sentence a stranger would remember. */
  desc: string;
  motto: string;
  /** Dominant faith, index in FAITHS. */
  faith: number;
  /** What everybody here finds obvious: shifts the opinions of whoever grows up or settles in the town. */
  lean: Vec;
  /** Buildings they want sooner (above 1) or later (below 1) than others. */
  wants: Partial<Record<BType, number>>;
  /** Appetite for war and for trade, 1 being ordinary. */
  war: number;
  trade: number;
  /** Architecture: index of the façade style (see LOOK in the client). */
  style: number;
  /** How the town began, as its people tell it. `%` is the name of the town. */
  myths: readonly [string, string, string];
  /** What one hears in its streets. */
  sayings: readonly string[];
}
export const CULTURES = {
  mason: {
    name: 'Bâtisseurs',
    desc: 'Ils jugent un maire à ce qui tient encore debout après lui.',
    motto: 'Ce qui est bien posé demeure.',
    faith: 1,
    lean: { tradition: 26, security: 12, eco: -10 },
    wants: { temple: 1.5, school: 1.15, quarry: 1.4, park: 0.9 },
    war: 0.9,
    trade: 1,
    style: 0,
    myths: [
      '% est née autour d’un chantier : une cathédrale jamais finie, dont les pierres ont servi aux premières maisons.',
      'Trois familles de maçons se sont arrêtées ici un hiver, faute de route. Au printemps, % avait des murs.',
      'On raconte que la première pierre de % est tombée d’une charrette, et que personne n’a voulu la relever.',
    ],
    sayings: ['Ici on construit d’abord, on discute ensuite.', 'Une fissure, ça se répare le jour même.'],
  },
  sailor: {
    name: 'Gens des Flots',
    desc: 'Commerçants et bavards, ils connaissent le prix de tout et accueillent tout le monde.',
    motto: 'La marée ramène toujours quelque chose.',
    faith: 4,
    lean: { liberty: 24, tradition: -12, security: -10 },
    wants: { port: 1.7, market: 1.5, airport: 1.2, police: 0.85 },
    war: 0.7,
    trade: 1.6,
    style: 4,
    myths: [
      '% a commencé par un naufrage. Les survivants ont vendu la cargaison, puis ils sont restés.',
      'Un phare de fortune, un quai en planches : % fut d’abord un endroit où l’on attendait le vent.',
      'Les fondateurs de % fuyaient une taxe. Ils ont mis trois jours à en inventer une autre.',
    ],
    sayings: ['Tout se négocie, sauf la parole donnée.', 'On a de la famille dans tous les ports.'],
  },
  warden: {
    name: 'Fils du Rempart',
    desc: 'Assiégés autrefois, ils n’ont jamais complètement baissé la garde.',
    motto: 'Qui veille ne tombe pas.',
    faith: 2,
    lean: { security: 32, liberty: -14, tradition: 12 },
    wants: { police: 1.4, barracks: 1.5, prison: 1.3, culture: 0.8 },
    war: 1.6,
    trade: 0.75,
    style: 2,
    myths: [
      '% a tenu cent jours derrière une palissade. On fête encore le cent unième.',
      'Un fort oublié par son armée : la garnison a posé les fusils, pas les tours de garde. Ce fut %.',
      'Les anciens de % ont tout perdu deux fois. La troisième, ils ont commencé par le mur.',
    ],
    sayings: ['On ne ferme pas la porte par peur, mais par habitude.', 'Un voisin fort est un voisin poli.'],
  },
  grove: {
    name: 'Peuple des Clairières',
    desc: 'Ils demandent la permission à la forêt avant de couper un arbre.',
    motto: 'Prends peu, rends mieux.',
    faith: 3,
    lean: { eco: 36, social: 8, liberty: -4 },
    wants: { park: 1.7, reserve: 1.8, solar: 1.4, wind: 1.3, recycler: 1.4, coal: 0.5, quarry: 0.6, lumber: 0.7 },
    war: 0.55,
    trade: 0.9,
    style: 3,
    myths: [
      '% s’est installée là où une biche s’est laissé approcher. On ne chasse toujours pas dans cette clairière.',
      'Douze familles, douze chênes : à %, chaque quartier se réclame encore de son arbre.',
      'Le premier hiver, la forêt a nourri %. Depuis, on estime avoir une dette.',
    ],
    sayings: ['Un arbre met cent ans, une tronçonneuse dix minutes.', 'Écoutez : le ruisseau est plus haut qu’hier.'],
  },
  guild: {
    name: 'Compagnons',
    desc: 'Entraide, chansons et caisse de grève : personne n’y dort dehors sans que cela se sache.',
    motto: 'Un pour la peine, tous pour le pain.',
    faith: 5,
    lean: { social: 34, liberty: -14, tradition: -8 },
    wants: { clinic: 1.35, hospital: 1.3, bus: 1.35, school: 1.2, stadium: 1.2, police: 0.85 },
    war: 0.8,
    trade: 0.95,
    style: 1,
    myths: [
      '% fut une grève avant d’être une ville : les ouvriers ont occupé le terrain, puis ils y ont bâti.',
      'Le patron est parti avec la caisse. Les machines étaient encore là, les bras aussi : % pouvait commencer.',
      'À %, la première maison fut une cantine. Les murs sont venus après la soupe.',
    ],
    sayings: ['On partage, et après on compte.', 'Le chef, c’est celui qui arrive le premier le matin.'],
  },
  scholar: {
    name: 'Lettrés',
    desc: 'Tout s’y prouve, tout s’y débat, rien ne s’y décide avant la troisième réunion.',
    motto: 'Doute, puis mesure.',
    faith: 5,
    lean: { tradition: -30, liberty: 10, eco: 10 },
    wants: { univ: 1.7, school: 1.35, culture: 1.5, temple: 0.4, stadium: 0.8 },
    war: 0.6,
    trade: 1.1,
    style: 4,
    myths: [
      'Une expédition venait mesurer le ciel. L’erreur de calcul l’a retenue dix ans : ce fut %.',
      '% doit tout à une bibliothèque sauvée d’un incendie, et à ceux qui ont refusé de s’en éloigner.',
      'On a fondé % pour finir une dispute entre deux professeurs. Elle dure encore.',
    ],
    sayings: ['Vous avez une source ?', 'L’hypothèse est jolie. Et la preuve ?'],
  },
  herder: {
    name: 'Gens des Pâtures',
    desc: 'Lents à se fâcher, lents à pardonner. La terre passe avant l’argent.',
    motto: 'Le pas du troupeau est le bon.',
    faith: 2,
    lean: { tradition: 30, eco: 12, liberty: 8 },
    wants: { farm: 1.8, market: 1.2, univ: 0.75, airport: 0.7, temple: 1.2 },
    war: 1,
    trade: 0.9,
    style: 2,
    myths: [
      'Le troupeau s’est couché, on a attendu. À la troisième génération, on a appelé l’endroit %.',
      '% occupe la place d’une foire aux bestiaux. Certains jours de pluie, cela se sent encore.',
      'Deux frères se sont partagé la vallée d’un jet de pierre. % est du côté où elle est tombée.',
    ],
    sayings: ['Ça se fera quand ça se fera.', 'Mon grand-père s’était déjà fâché avec eux.'],
  },
  ember: {
    name: 'Enfants de la Forge',
    desc: 'Fiers, bruyants, ambitieux. Ils veulent voir leur nom sur la carte, en grand.',
    motto: 'Plus haut, plus vite, à nous.',
    faith: 1,
    lean: { eco: -30, liberty: 14, security: 14 },
    wants: { coal: 1.3, mine: 1.4, stadium: 1.5, barracks: 1.3, park: 0.65, reserve: 0.4 },
    war: 1.5,
    trade: 1.15,
    style: 1,
    myths: [
      'Un filon de fer, un incendie, un soufflet : % a été forgée en une nuit, dit-on. En trente ans, disent les registres.',
      '% a gagné sa rivière au bras de fer. La ville d’en face demande toujours la revanche.',
      'Un général sans guerre et cent forgerons sans commande se sont rencontrés : ils ont fait %.',
    ],
    sayings: ['On n’attend pas la permission.', 'Si ça ne fume pas, ça ne produit pas.'],
  },
} as const satisfies Record<string, Culture>;
/** Days after its foundation during which a town may still choose its origins. */
export const ROOTS = 12;
export type CultureId = keyof typeof CULTURES;
export const CULTURE_IDS = Object.keys(CULTURES) as CultureId[];
export const cultureOf = (k: CultureId): Culture => CULTURES[k];

/** How far apart two cultures are, 0 (the same) to 1: opinions first, then faith. */
export function gulf(a: CultureId, b: CultureId): number {
  if (a === b) return 0;
  const A = cultureOf(a),
    B = cultureOf(b);
  let d = 0;
  for (const k of new Set([...Object.keys(A.lean), ...Object.keys(B.lean)] as (keyof Vec)[]))
    d += Math.abs((A.lean[k] ?? 0) - (B.lean[k] ?? 0));
  return Math.min(1, d / 150 + (A.faith === B.faith ? 0 : 0.2));
}

/** How a mayor thinks. Two towns with the same figures in front of them do not take the same decision. */
export interface Mind {
  name: string;
  desc: string;
  wants: Partial<Record<BType, number>>;
  /** Share of the usual savings kept aside, appetite for war and for trade. */
  save: number;
  war: number;
  trade: number;
  /** Decisions taken on a whim rather than by looking at the figures, 0 to 1. */
  whim: number;
  /** What this mayor does with a beaten enemy, by preference. */
  spoils: 'none' | 'tribute' | 'land' | 'vassal' | 'colony';
  /** Traits it takes: how much each one counts. */
  from: Partial<Record<Trait, number>>;
}
export const MINDS = {
  builder: {
    name: 'Bâtisseur·se',
    desc: 'Pense en décennies, inaugure beaucoup, dort mal quand une grue s’arrête.',
    wants: { school: 1.2, univ: 1.2, bus: 1.2, station: 1.3 },
    save: 0.8,
    war: 0.8,
    trade: 1,
    whim: 0.08,
    spoils: 'land',
    from: { con: 1, amb: 0.4 },
  },
  merchant: {
    name: 'Négociant·e',
    desc: 'Voit un marché dans chaque voisin, et un client dans chaque ennemi.',
    wants: { market: 1.5, port: 1.4, depot: 1.4, airport: 1.3 },
    save: 1.1,
    war: 0.5,
    trade: 1.9,
    whim: 0.05,
    spoils: 'tribute',
    from: { soc: 0.7, amb: 0.7, hon: -0.2 },
  },
  conqueror: {
    name: 'Conquérant·e',
    desc: 'Une carte au mur, des épingles rouges. La paix est le temps qu’il faut pour recharger.',
    wants: { barracks: 1.6, bunker: 1.3, stadium: 1.2, park: 0.8 },
    save: 0.9,
    war: 2,
    trade: 0.7,
    whim: 0.1,
    spoils: 'colony',
    from: { amb: 1, agr: 0.9 },
  },
  schemer: {
    name: 'Calculateur·rice',
    desc: 'Ne se fâche jamais, n’oublie rien, attend que vous soyez faible.',
    wants: { courthouse: 1.3, police: 1.2 },
    save: 1.4,
    war: 1.1,
    trade: 1.2,
    whim: 0,
    spoils: 'vassal',
    from: { con: 0.7, hon: -1, amb: 0.5 },
  },
  shepherd: {
    name: 'Bienveillant·e',
    desc: 'Connaît le prénom des gardiens d’école. Cède trop vite, regrette rarement.',
    wants: { clinic: 1.4, park: 1.3, culture: 1.2, barracks: 0.6 },
    save: 0.7,
    war: 0.35,
    trade: 1.1,
    whim: 0.06,
    spoils: 'none',
    from: { hon: 0.8, soc: 0.6, agr: -0.8 },
  },
  miser: {
    name: 'Économe',
    desc: 'Éteint la lumière en sortant du conseil. Les caisses sont pleines, les trottoirs moins.',
    wants: { stadium: 0.5, culture: 0.7, univ: 0.85, dump: 1.1 },
    save: 2.4,
    war: 0.6,
    trade: 1.2,
    whim: 0,
    spoils: 'tribute',
    from: { con: 0.8, soc: -0.8, amb: -0.3 },
  },
  hothead: {
    name: 'Impulsif·ve',
    desc: 'Décide au petit-déjeuner, change d’avis au dessert. Une offense suffit.',
    wants: { stadium: 1.4, fire: 1.2 },
    save: 0.4,
    war: 1.6,
    trade: 0.9,
    whim: 0.35,
    spoils: 'land',
    from: { agr: 1, con: -0.9 },
  },
  dreamer: {
    name: 'Extravagant·e',
    desc: 'A proposé un métro pour les canards. Il a été voté.',
    wants: { culture: 1.6, park: 1.4, glasshouse: 1.6, wheel: 1.8, univ: 1.1 },
    save: 0.6,
    war: 0.7,
    trade: 1,
    whim: 0.5,
    spoils: 'none',
    from: { cha: 0.7, con: -0.7, soc: 0.3 },
  },
} as const satisfies Record<string, Mind>;
export type MindId = keyof typeof MINDS;
export const MIND_IDS = Object.keys(MINDS) as MindId[];
export const mindOf = (k: MindId): Mind => MINDS[k];
/** The way of thinking that suits a character best. Ties never happen in practice; the first one wins. */
export function mindFrom(tr: Record<Trait, number>): MindId {
  let best: MindId = 'builder',
    top = -1e9;
  for (const k of MIND_IDS) {
    let s = 0,
      n = 0;
    for (const [t, v] of Object.entries(mindOf(k).from) as [Trait, number][]) {
      s += (tr[t] - 50) * v;
      n += v * v;
    }
    s /= Math.sqrt(n);
    if (s > top) {
      top = s;
      best = k;
    }
  }
  return best;
}

/** Where a grudge started. `@` is the other town. */
export const CAUSES = {
  war: 'La guerre déclarée par @',
  defeat: 'La défaite contre @',
  border: 'Les terres prises par @',
  yoke: 'Les années passées sous @',
  revolt: 'La révolte de @',
  insult: 'L’affront de @',
  loot: 'La merveille emportée par @',
} as const;
export type CauseId = keyof typeof CAUSES;
/** A grudge with a name and a date. How strong it is lives in `rancor`, 0 to 100. */
export interface Feud {
  city: number;
  cause: CauseId;
  since: number;
  /** Wars fought and incidents since. */
  wars: number;
  acts: number;
}

/** A town that answers to another. */
export const BONDS = {
  vassal: {
    name: 'Vassale',
    lord: 'Suzeraine',
    desc: 'Garde son maire et ses lois, verse un tribut, n’a plus de politique étrangère.',
    share: 0.1,
    max: 0.25,
    anger: 0.55,
  },
  colony: {
    name: 'Colonie',
    lord: 'Métropole',
    desc: 'Le tribut est lourd, les matières premières partent, la culture du vainqueur s’impose. La colère aussi.',
    share: 0.2,
    max: 0.4,
    anger: 1.05,
  },
} as const;
export type BondKind = keyof typeof BONDS;
export interface Bond {
  lord: number;
  kind: BondKind;
  since: number;
  /** Share of the daily revenue sent to the lord. */
  share: number;
  /** 0 (resigned, or content) to 100 (barricades). */
  unrest: number;
  /** Everything paid so far. */
  paid: number;
}
