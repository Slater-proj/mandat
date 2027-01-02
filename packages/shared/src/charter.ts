/**
 * The charter of a town: the few rules above ordinances, one of which may change per mandate, and the words of an
 * inaugural speech. Contents and network shapes; what they do lives on the server (sim/charter.ts, sim/speech.ts).
 */
import type { Vec } from './catalog.ts';

export type ArticleTheme = 'power' | 'land' | 'people' | 'arms' | 'nature';
export const ARTICLE_THEMES: Record<ArticleTheme, string> = {
  power: 'Le pouvoir',
  land: 'L’argent et la terre',
  people: 'Les personnes',
  arms: 'Les armes',
  nature: 'La nature',
};
/**
 * What an article may change. The number is the neutral value: 1 multiplies, 0 adds up.
 */
export const LEVERS = {
  /** Wear of power, length of the next mandates, chance that an affair comes out. */
  wear: 1,
  term: 1,
  graft: 1,
  /** Points of trust, dissent per day, votes easier to win in the council. */
  trust: 0,
  dissent: 0,
  votes: 0,
  /** Price of the land bought for public works, and of a home taken from its owner. */
  land: 1,
  seize: 1,
  /** Chance of one more (or one less) private site a day, demand of shops and of workshops, base of the property tax. */
  lots: 0,
  shops: 0,
  plants: 0,
  value: 1,
  /** Interest of new loans, and how much can be borrowed. */
  rates: 1,
  debt: 1,
  science: 1,
  trade: 1,
  crime: 1,
  attract: 0,
  /** Smoke of factories and power stations, price of heavy sites. */
  smoke: 1,
  heavy: 1,
  /** Price, training, strength and number of soldiers. */
  units: 1,
  drill: 1,
  force: 1,
  slots: 1,
  militia: 1,
  /** Upkeep of places of worship. */
  altar: 1,
} as const;
export type Lever = keyof typeof LEVERS;

export interface ArticleDef {
  theme: ArticleTheme;
  name: string;
  /** As written in the charter. */
  text: string;
  good: string[];
  bad: string[];
  vec: Vec;
  fx: Partial<Record<Lever, number>>;
  /** Leans towards authority (positive) or liberties. */
  lean: number;
  /** Ordinance it guarantees: in force without a vote, a third cheaper, and out of reach of the council. */
  holds?: string;
  /** Ordinances it forbids. */
  bars?: string[];
  /** Articles that cannot stand beside it. */
  not: string[];
  /** Inhabitants needed before the question makes sense. */
  from: number;
}
export const ARTICLES = {
  limit: {
    theme: 'power',
    name: 'Deux mandats, et l’on rend l’écharpe',
    text: 'Au-delà de deux mandats de suite, nul ne se représente sans la confiance de la majorité.',
    good: ['Le pouvoir s’use deux fois moins vite', 'Un tiers d’affaires en moins'],
    bad: [
      'Après deux mandats, il faut 55 % de confiance pour se représenter',
      'Dès le deuxième, le conseil vous suit moins',
    ],
    vec: { liberty: 30, social: 12, security: -8 },
    fx: { wear: 0.5, graft: 0.67 },
    lean: -4,
    not: ['long'],
    from: 60,
  },
  long: {
    theme: 'power',
    name: 'Mandats longs',
    text: 'Le maire est élu pour moitié plus longtemps, afin de finir ce qu’il commence.',
    good: ['Les prochains mandats durent moitié plus', 'Le conseil vous suit mieux', 'Emprunts un dixième moins chers'],
    bad: ['Le pouvoir s’use un tiers plus vite', 'La dissidence couve', 'La charte change moins souvent'],
    vec: { security: 18, tradition: 8, liberty: -30 },
    fx: { term: 1.5, wear: 1.33, votes: 4, rates: 0.9, dissent: 0.12 },
    lean: 5,
    not: ['limit'],
    from: 60,
  },
  people: {
    theme: 'power',
    name: 'Initiative citoyenne',
    text: 'Aucune ordonnance n’est prise ni retirée sans que les habitants aient été consultés.',
    good: ['+1,5 point de confiance', 'La dissidence retombe', 'Le conseil est plus facile à convaincre'],
    bad: ['Chaque ordonnance coûte une consultation : 2 € par habitant', 'Plus de passage en force'],
    vec: { liberty: 30, social: 18, security: -10 },
    fx: { trust: 1.5, dissent: -0.25 },
    lean: -3,
    holds: 'referendum',
    bars: ['oneParty', 'martial'],
    not: ['strong'],
    from: 90,
  },
  strong: {
    theme: 'power',
    name: 'Exécutif fort',
    text: 'Le maire décide ; le conseil ne s’oppose qu’aux deux tiers.',
    good: ['Un tiers des voix suffit au conseil', 'Le passage en force revient deux fois plus vite'],
    bad: ['−2 points de confiance', 'La dissidence monte', 'La ville glisse vers l’autorité'],
    vec: { security: 32, tradition: 10, liberty: -40 },
    fx: { trust: -2, dissent: 0.3 },
    lean: 9,
    not: ['people'],
    from: 90,
  },
  property: {
    theme: 'land',
    name: 'Propriété inviolable',
    text: 'Nul ne peut être privé de son bien, sauf nécessité, et contre un prix qui ne se discute pas.',
    good: ['Les promoteurs ouvrent plus de chantiers', 'Commerces et ateliers s’installent plus volontiers'],
    bad: ['Terrains et expropriations moitié plus chers pour la mairie'],
    vec: { liberty: 42, tradition: 10, social: -34 },
    fx: { lots: 0.25, shops: 6, plants: 4, land: 1.5, seize: 1.5 },
    lean: -2,
    not: ['requisition'],
    from: 60,
  },
  requisition: {
    theme: 'land',
    name: 'Droit de réquisition',
    text: 'L’intérêt de tous passe avant le titre de propriété. Un logement vide est un logement disponible.',
    good: ['Terrains à 40 % du prix pour les équipements', 'Les sans-abri sont logés dans les logements vides'],
    bad: ['Les promoteurs ouvrent moins de chantiers', 'Moins d’entreprises, taxe foncière en baisse de 5 %'],
    vec: { social: 42, liberty: -42 },
    fx: { lots: -0.25, shops: -5, plants: -4, land: 0.4, seize: 0.6, value: 0.95 },
    lean: 3,
    not: ['property'],
    from: 60,
  },
  golden: {
    theme: 'land',
    name: 'Règle d’or',
    text: 'La ville garde toujours de quoi vivre deux jours, et n’emprunte qu’à la mesure de ses recettes.',
    good: ['Emprunts un tiers moins chers', 'Une réserve qui dort, prête pour les mauvais jours'],
    bad: [
      'Deux jours de dépenses restent bloqués : pas de chantier avec cette somme, sauf eau, énergie, services et sécurité',
      'On ne peut emprunter que la moitié de l’habituel',
    ],
    vec: { liberty: 26, security: 6, social: -24 },
    fx: { rates: 0.67, debt: 0.5 },
    lean: 0,
    not: [],
    from: 60,
  },
  transit: {
    theme: 'land',
    name: 'Transports gratuits',
    text: 'Aller et venir est un droit. Il ne se paie pas au guichet.',
    good: ['Bus, trams et trains bien plus remplis, moins de voitures', 'La ville attire un peu plus'],
    bad: ['Plus aucune recette de transport', 'La gratuité reste due même quand la caisse est vide'],
    vec: { eco: 22, social: 34, liberty: -12 },
    fx: { attract: 3 },
    lean: 0,
    holds: 'freeBus',
    not: [],
    from: 150,
  },
  press: {
    theme: 'people',
    name: 'Presse inviolable',
    text: 'Aucun maire ne relit un journal avant ses lecteurs.',
    good: ['La confiance grandit, la dissidence s’éteint', 'Les rumeurs meurent plus vite'],
    bad: [
      'Vos affaires sortent bien plus souvent',
      'L’usure du pouvoir va un cinquième plus vite',
      'Une promesse non tenue coûte moitié plus',
    ],
    vec: { liberty: 34, security: -14 },
    fx: { graft: 1.2, wear: 1.2 },
    lean: -3,
    holds: 'freePress',
    bars: ['press', 'cult'],
    not: [],
    from: 90,
  },
  asylum: {
    theme: 'people',
    name: 'Droit d’asile',
    text: 'Qui frappe à la porte entre, et reçoit des papiers.',
    good: ['Un tiers d’arrivées en plus', 'Les villes voisines vous estiment'],
    bad: ['On arrive aussi quand il n’y a plus de logement', 'Une partie de la ville ne le pardonne pas'],
    vec: { social: 26, liberty: 14, tradition: -36 },
    fx: { attract: 2 },
    lean: -2,
    holds: 'asylum',
    bars: ['closed'],
    not: [],
    from: 90,
  },
  secular: {
    theme: 'people',
    name: 'Laïcité',
    text: 'La mairie ne reconnaît et ne paie aucun culte. Chacun croit, ou non, chez soi.',
    good: ['Recherche : +7 %', 'La mairie ne paie plus que 30 % des lieux de culte'],
    bad: ['Les plus croyants se sentent abandonnés : moral en baisse'],
    vec: { tradition: -44, liberty: 18 },
    fx: { science: 1.07, altar: 0.3 },
    lean: -1,
    not: ['creed'],
    from: 90,
  },
  creed: {
    theme: 'people',
    name: 'Une foi pour la ville',
    text: 'La ville a une foi, celle du plus grand nombre. Elle en porte les fêtes et la règle.',
    good: ['Moral en hausse chez les fidèles', 'Délinquance : −6 %'],
    bad: ['Les autres se sentent de trop : moral en baisse', 'Recherche : −7 %', 'On vient moins de loin'],
    vec: { tradition: 48, security: 6, liberty: -34 },
    fx: { science: 0.93, crime: 0.94, attract: -2 },
    lean: 3,
    not: ['secular'],
    from: 90,
  },
  levy: {
    theme: 'arms',
    name: 'Nation en armes',
    text: 'Chacun donne un an à la défense de tous.',
    good: ['Fantassins un tiers moins chers, milices doublées', 'Unités formées un cinquième plus vite'],
    bad: ['Les jeunes manquent aux ateliers : ventes −4 %', 'Les voisins s’inquiètent'],
    vec: { security: 34, tradition: 22, liberty: -30 },
    fx: { drill: 1.2, trade: 0.96 },
    lean: 1,
    holds: 'conscription',
    not: ['pro', 'peace'],
    from: 180,
  },
  pro: {
    theme: 'arms',
    name: 'Armée de métier',
    text: 'La guerre est un métier. On n’y envoie personne de force.',
    good: ['Unités un sixième plus solides', 'Presque plus de risque de putsch'],
    bad: ['Unités un quart plus chères', 'Milices réduites de moitié'],
    vec: { security: 18, liberty: 20, social: -12 },
    fx: { units: 1.25, force: 1.17, militia: 0.5 },
    lean: -1,
    bars: ['conscription'],
    not: ['levy', 'peace'],
    from: 180,
  },
  peace: {
    theme: 'arms',
    name: 'Ville de paix',
    text: 'Cette ville ne portera jamais la guerre chez les autres, et ne fabriquera jamais la bombe.',
    good: ['Les voisins se rapprochent, commerce +6 %', 'La ville attire un peu plus'],
    bad: ['Aucune guerre à déclarer, aucune arme atomique', 'Bases militaires réduites de 40 %'],
    vec: { social: 24, liberty: 10, security: -44 },
    fx: { trade: 1.06, slots: 0.6, attract: 2 },
    lean: -3,
    bars: ['conscription', 'martial'],
    not: ['levy', 'pro'],
    from: 180,
  },
  green: {
    theme: 'nature',
    name: 'Charte de l’environnement',
    text: 'L’air, l’eau et la forêt ont des droits, que la ville défend en leur nom.',
    good: ['Fumées d’usine et de centrale : −20 %'],
    bad: ['Les usines hésitent à venir', 'Centrales, mines et ports un quart plus chers'],
    vec: { eco: 46, liberty: -18 },
    fx: { smoke: 0.8, plants: -8, heavy: 1.25 },
    lean: 0,
    bars: ['hunting'],
    not: ['hunt'],
    from: 60,
  },
  hunt: {
    theme: 'nature',
    name: 'Droit de chasse',
    text: 'Le gibier appartient à qui le lève, dans les règles et en saison.',
    good: ['Du gibier sur les tables, moins de sangliers en ville', 'Des permis de chasse qui rapportent un peu'],
    bad: ['Hardes et biodiversité en recul', 'Les amis des bêtes vous en veulent'],
    vec: { tradition: 26, liberty: 14, eco: -36 },
    fx: {},
    lean: 0,
    holds: 'hunting',
    not: ['green'],
    from: 60,
  },
} as const satisfies Record<string, ArticleDef>;
export type ArticleId = keyof typeof ARTICLES;
export const ARTICLE_IDS = Object.keys(ARTICLES) as ArticleId[];
export const articleOf = (k: ArticleId): ArticleDef => ARTICLES[k];
/** Articles of the charter that have to go when this one comes in. */
export const rivals = (have: readonly ArticleId[], k: ArticleId) => have.filter((q) => articleOf(k).not.includes(q));

/** Inhabitants needed to write a charter at all. */
export const CHARTER_FROM = 60;
/** Days during which a new mayor is listened to: inaugural speech, and council in a good mood. */
export const GRACE = 12;
/** Share of an ordinance still paid when the charter guarantees it. */
export const HELD_COST = 2 / 3;
/** A town hall that answers to nobody may write the charter alone, from this much authority. */
export const DECREE_FROM = 42;
/** What a revision beyond the one of the mandate costs, and the trust needed to dare it. */
export const REVISION = { trust: 5, favour: 8, reputation: 4, need: 45, wait: 24 };
/** Trust needed to run again after two mandates under `limit`. */
export const RERUN = 55;
/** Price of asking everybody, per inhabitant, once a town is too big for a show of hands. */
export const POLL_COST = 3;
export const CONSULT_COST = 2;

export type Assent = 'council' | 'people' | 'decree';
export const ASSENTS: Record<Assent, { name: string; desc: string }> = {
  council: { name: 'Vote du conseil', desc: 'Gratuit. Les élus votent selon leurs convictions et votre crédit.' },
  people: { name: 'Vote des habitants', desc: 'Chacun vote selon ses idées. Le résultat s’impose à tous.' },
  decree: { name: 'Par décret', desc: 'Personne ne vote. Ceux qui sont contre ne l’oublieront pas.' },
};

// --- Inaugural speech ----------------------------------------------------------------------------------------------
export type Tone = 'unite' | 'firm' | 'humble' | 'dream';
export type Theme = 'nature' | 'order' | 'care' | 'roots' | 'free' | 'work';
export const TONES: Record<Tone, { name: string; desc: string; open: string[]; close: string[] }> = {
  unite: {
    name: 'Rassembler',
    desc: 'Plaît aux plus sociables. Sonne creux dans une ville en colère.',
    open: [
      'Ce soir, il n’y a ni camp ni quartier. Il y a une ville, et elle est à vous tous.',
      'Je vois ici des gens qui n’ont pas voté pour moi. Merci d’être venus. Je travaille aussi pour vous.',
    ],
    close: ['Rentrez ensemble, ce soir. C’est déjà un début.', 'On ne se ressemble pas. On se tient, et cela suffit.'],
  },
  firm: {
    name: 'Fermeté',
    desc: 'Plaît quand on a peur. Inquiète ceux qui tiennent à leurs libertés.',
    open: [
      'Je ne suis pas là pour vous plaire. Je suis là pour vous dire comment cela va se passer.',
      'Le temps des excuses est terminé. Les règles seront les mêmes pour tous, dès demain matin.',
    ],
    close: ['Vous savez où je suis. Je ne bougerai pas.', 'Au travail. Tous.'],
  },
  humble: {
    name: 'Parler vrai',
    desc: 'Désarme après une affaire ou un mandat difficile. Peu d’élan quand tout va bien.',
    open: [
      'Je vais me tromper. Je vous demande de me le dire tôt, et en face.',
      'Je ne vais pas vous raconter que tout va bien. Vous habitez ici, vous le savez mieux que moi.',
    ],
    close: ['Voilà. C’est peu de mots, mais je les pense.', 'Ma porte est ouverte. Vraiment : la serrure est cassée.'],
  },
  dream: {
    name: 'Enflammer',
    desc: 'Soulève une ville qui va bien. Irrite celle qui n’arrive pas à finir le mois.',
    open: [
      'Fermez les yeux. Regardez cette ville dans vingt ans. Maintenant, ouvrez-les : on commence ce soir !',
      'On nous a dit petits, on nous a dit loin de tout. Qu’ils viennent voir !',
    ],
    close: ['Et quand on nous demandera qui a fait tout cela, vous répondrez : nous !', 'Vive la ville. Vive vous !'],
  },
};
export const SPEECH_THEMES: Record<
  Theme,
  { name: string; vec: Vec /** Subject of PROMISES it speaks about. */; about: string; lines: string[] }
> = {
  nature: {
    name: 'L’air et la terre',
    vec: { eco: 60 },
    about: 'greenCity',
    lines: [
      'Nous n’avons pas hérité de cette rivière, nous l’empruntons. Il est temps de la rendre propre.',
      'Un arbre planté cette semaine donnera de l’ombre à quelqu’un qui n’est pas né. C’est cela, gouverner.',
    ],
  },
  order: {
    name: 'La sécurité',
    vec: { security: 60 },
    about: 'safety',
    lines: [
      'On doit pouvoir rentrer à pied, le soir, sans tenir ses clés dans la main.',
      'La rue appartient à ceux qui y vivent, pas à ceux qui y font peur.',
    ],
  },
  care: {
    name: 'La solidarité',
    vec: { social: 60 },
    about: 'healthcare',
    lines: [
      'Une ville se juge à la façon dont elle traite celui qui n’a rien à lui offrir.',
      'Personne ne tombera seul, ici. Personne.',
    ],
  },
  roots: {
    name: 'Les racines',
    vec: { tradition: 60 },
    about: 'roots',
    lines: [
      'Avant nous, il y a eu des mains. Elles ont posé ces pierres, elles nous regardent faire.',
      'On n’avance pas en oubliant d’où l’on vient. On avance avec.',
    ],
  },
  free: {
    name: 'Les libertés',
    vec: { liberty: 60 },
    about: 'lowTaxes',
    lines: [
      'La mairie n’a pas à vous dire comment vivre. Elle a à vous laisser la place de le faire.',
      'Moins de formulaires, moins de permissions : je vous fais confiance, c’est dit.',
    ],
  },
  work: {
    name: 'Le travail',
    vec: { liberty: 20, social: 14, eco: -22 },
    about: 'employment',
    lines: [
      'Je veux des ateliers qui embauchent et des rideaux de fer qui se lèvent.',
      'Un métier, une paie, la tête haute : voilà le programme, il tient sur une main.',
    ],
  },
};
/** What a mayor says when making a promise in public. `$`: number of days left to keep it. */
export const VOWS: Record<string, string> = {
  lowTaxes: 'Dans $ jours, l’impôt sur le revenu sera à 8 %, pas un de plus.',
  healthcare: 'Dans $ jours, trois habitants sur quatre auront un médecin près de chez eux.',
  schooling: 'Dans $ jours, huit enfants sur dix, au moins, auront leur place en classe.',
  safety: 'Dans $ jours, la délinquance sera revenue sous 20. Vous compterez avec moi.',
  transport: 'Dans $ jours, un bus passera près de chez six habitants sur dix.',
  greenCity: 'Dans $ jours, vous respirerez mieux, et vous aurez un parc à portée de marche.',
  employment: 'Dans $ jours, le chômage sera passé sous les 7 %.',
  housing: 'Dans $ jours, plus personne ne dormira dehors dans cette ville.',
  culture: 'Dans $ jours, vous aurez de quoi sortir le soir, près de chez vous.',
  cleanHands: 'Dans $ jours, la mafia aura reculé, et aucun scandale ne portera mon nom.',
  roots: 'Dans $ jours, chacun aura un lieu où se recueillir près de chez lui.',
  budget: 'Dans $ jours, les comptes seront dans le vert. Je les afficherai à la porte.',
};
/** Ticks each part of the speech lasts, and hours: people gather, then the mayor speaks. */
export const PART = 6;
export const GATHER_AT = 16;
export const SPEAK_AT = 18;
/** Parts of a speech, in order. */
export const PARTS = ['open', 'theme', 'vow', 'close'] as const;

/** A speech that is announced, under way, or remembered. */
export interface SpeechDTO {
  tone: Tone;
  theme: Theme;
  /** Promise made, '' for none, and days given to keep it. */
  vow: string;
  days: number;
  by: string;
  /** Who that is among the inhabitants, 0 for a player. */
  who: number;
  mandate: number;
  /** Tick at which the mayor starts talking. */
  at: number;
  /** Parts already heard, and share of the square won over by each, in percent. */
  heard: number;
  shares: number[];
  /** People on the square, and share of them who left convinced. */
  crowd: number;
  won: number;
}
export function speechLines(s: Pick<SpeechDTO, 'tone' | 'theme' | 'vow' | 'days' | 'mandate'>, city: number): string[] {
  const pick = (l: readonly string[], k: number) => l[(city + s.mandate + k) % l.length];
  return [
    pick(TONES[s.tone].open, 0),
    pick(SPEECH_THEMES[s.theme].lines, 1),
    s.vow
      ? VOWS[s.vow].replace('$', String(s.days))
      : 'Je ne vous promets rien ce soir. Vous jugerez sur ce que vous verrez.',
    pick(TONES[s.tone].close, 0),
  ];
}
export interface ArticleDTO {
  id: ArticleId;
  /** Day it was adopted, by whom, and how. */
  day: number;
  by: string;
  way: Assent;
}
export interface CharterDTO {
  articles: ArticleDTO[];
  /** Share of adults who agree with each article in force, in percent. */
  liked: Partial<Record<ArticleId, number>>;
  /** Faith written in the charter, index in FAITHS, 0 for none. */
  creed: number;
  speech: SpeechDTO | null;
  /** Promise of the last speech, waiting to be judged. */
  vow: { p: string; due: number } | null;
  /** Reserved for the mayor. */
  desk?: {
    /** Is the town large enough for a charter? */
    open: boolean;
    /** Does this mandate still have its amendment? Days to wait after a refusal. */
    right: boolean;
    wait: number;
    /** Days left to give the inaugural speech, 0 when the moment has passed or it was given. */
    speak: number;
    /** Goodwill left by the speech, in votes made easier. */
    glow: number;
    /** Expected result of changing each article: votes of the council, share of the inhabitants in favour. */
    votes: Partial<Record<ArticleId, [council: number, people: number]>>;
    seats: number;
    /** Price of asking everybody. */
    poll: number;
    /** Seats needed. */
    need: number;
    decree: boolean;
    /** Promises that would be heard, most awaited first, whether each already holds, and how each subject is received. */
    vows: [id: string, done: boolean][];
    likes: Partial<Record<Theme, number>>;
    tones: Partial<Record<Tone, number>>;
  };
}
