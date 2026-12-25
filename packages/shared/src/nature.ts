/** People who work with living things: foresters, gardeners, hunters and wardens. Their choices, and every text. */

// --- Forests --------------------------------------------------------------------------------
/**
 * `wood` layer: what the town decided for a cell (two low bits, index in FOREST_PLANS), and how fresh the stump on it is
 * (0 to 63 above them, one less a day).
 */
export const planOf = (v: number) => v & 3;
export const stumpOf = (v: number) => v >> 2;
export const FRESH_STUMP = 63;
export const woodOf = (plan: number, stump: number) => (stump << 2) | plan;
export const AS_USUAL = 0;
export const THIN = 1;
export const CLEAR = 2;
export const KEPT = 3;
export type ForestPlan = 0 | 1 | 2 | 3;
export const FOREST_PLANS: { name: string; desc: string }[] = [
  { name: 'Comme la scierie', desc: 'Les bûcherons suivent le réglage de la scierie la plus proche.' },
  {
    name: 'Futaie jardinée',
    desc: 'On ne prend qu’un arbre çà et là, jamais deux voisins. La forêt reste debout, les bêtes restent, mais chaque arbre demande plus de temps.',
  },
  {
    name: 'Coupe rase',
    desc: 'Tout tombe, vite et pour pas cher. Les animaux s’en vont, et une pente mise à nu peut glisser sous la pluie.',
  },
  {
    name: 'Forêt protégée',
    desc: 'Aucune hache. Abri pour les animaux, racines qui tiennent la pente. Sans gardes, elle attire les voleurs de bois.',
  },
];
export type Replant = 0 | 1 | 2;
/** Price of one young tree, planted and protected from teeth. */
export const REPLANT: { name: string; desc: string; price: number }[] = [
  { name: 'Laisser faire', desc: 'La forêt revient seule depuis ses lisières. Cela prend des années.', price: 0 },
  {
    name: 'Essences du pays',
    desc: 'Après une coupe rase, on replante ce qui pousse ici, hors de l’été.',
    price: 16,
  },
  {
    name: 'Résineux serrés',
    desc: 'Des pins, deux fois moins chers. Mais ils brûlent bien mieux que des hêtres.',
    price: 8,
  },
];

// --- Gardens --------------------------------------------------------------------------------
/** `lawn` layer: 0 where nobody mows, else the height of the grass, from 1 (just mown) to TALL. */
export const TALL = 120;
/** From here on it is a meadow: flowers, insects, and complaints. */
export const UNMOWN = 45;
/** Freshly mown grass keeps its stripes below this. */
export const STRIPES = 8;
export type GreenLevel = 0 | 1 | 2 | 3;
export interface GreenPlan {
  name: string;
  desc: string;
  /** Grass is cut from this height on (0: never), at most this share of the lawns per day. */
  from: number;
  share: number;
  /** Only once the flowers have gone to seed: late summer and autumn. */
  late?: true;
  /** Euros per lawn cell and per day. */
  price: number;
  /** Hedges, street trees and leaves: how fast the gardeners get through them, 0 to 1. */
  care: number;
  /** Flower beds by season. */
  beds: boolean;
}
export const GARDENS: GreenPlan[] = [
  {
    name: 'Abandon',
    desc: 'Plus de jardiniers. Les pelouses deviennent des prés et les arbres de rue perdent leurs branches les jours de tempête.',
    from: 0,
    share: 0,
    price: 0,
    care: 0,
    beds: false,
  },
  {
    name: 'Gestion douce',
    desc: 'On fauche tard et peu, on élague ce qui menace. Papillons et oiseaux reviennent, certains parlent de laisser-aller.',
    from: UNMOWN,
    share: 0.15,
    late: true,
    price: 0.25,
    care: 0.6,
    beds: false,
  },
  {
    name: 'Entretien courant',
    desc: 'Pelouses tondues, haies taillées, feuilles ramassées.',
    from: 26,
    share: 0.35,
    price: 0.6,
    care: 0.85,
    beds: false,
  },
  {
    name: 'Ville fleurie',
    desc: 'Gazon ras, massifs replantés à chaque saison, haies au cordeau. Cher, et les insectes n’y trouvent rien.',
    from: 14,
    share: 0.7,
    price: 1.6,
    care: 1,
    beds: true,
  },
];

// --- Hunting and animals ----------------------------------------------------------------------
export type Three = 0 | 1 | 2;
export const QUOTAS: { name: string; desc: string; share: number }[] = [
  { name: 'Prudent', desc: 'Quelques bêtes par saison, là où elles sont trop nombreuses.', share: 0.07 },
  { name: 'Équilibré', desc: 'À peu près ce que les naissances remplacent.', share: 0.15 },
  {
    name: 'Large',
    desc: 'Des battues même au printemps quand les sangliers ravagent les champs. Les hardes fondent et se méfient de tout.',
    share: 0.32,
  },
];
export const WARDENS: { name: string; desc: string; price: number; catch: number }[] = [
  { name: 'Aucun garde', desc: 'Braconniers et voleurs de bois sont chez eux.', price: 0, catch: 0.02 },
  { name: 'Un garde', desc: 'Il fait ses rondes et connaît les habitués.', price: 45, catch: 0.14 },
  { name: 'Une brigade', desc: 'Trois gardes, de nuit aussi. Peu de monde leur échappe.', price: 130, catch: 0.34 },
];
export const PERMIT = 8;
/** Price of one lost sheep, of a patrol of sheepdogs per farm and day, and of nursing one wild animal. */
export const SHEEP = 90;
export const HERDERS = 12;
export const NURSING = 60;
export const GAME_SWITCHES = {
  comp: {
    name: 'Indemniser les troupeaux attaqués',
    desc: `${SHEEP} € par brebis tuée. Les éleveurs supportent mieux les loups.`,
  },
  herders: {
    name: 'Bergers et chiens de protection',
    desc: `${HERDERS} € par ferme et par jour. Trois attaques sur quatre échouent.`,
  },
  cull: {
    name: 'Autoriser les tirs de défense',
    desc: 'Un éleveur attaqué peut abattre le loup, le lynx ou l’ours. Les écologistes ne le pardonnent pas.',
  },
  care: {
    name: 'Soigner les animaux blessés',
    desc: `${NURSING} € par bête, soignée à la maison de la nature ou au parc animalier, puis relâchée.`,
  },
} as const;
export type GameSwitch = keyof typeof GAME_SWITCHES;
export const GAME_SWITCH_KEYS = Object.keys(GAME_SWITCHES) as GameSwitch[];

/** What happened since the year began. */
export interface NatureYear {
  cut: number;
  planted: number;
  stolen: number;
  slides: number;
  taken: number;
  poached: number;
  caught: number;
  hurt: number;
  sheep: number;
  cared: number;
  crops: number;
}
export const natureYear = (): NatureYear => ({
  cut: 0,
  planted: 0,
  stolen: 0,
  slides: 0,
  taken: 0,
  poached: 0,
  caught: 0,
  hurt: 0,
  sheep: 0,
  cared: 0,
  crops: 0,
});
export const NATURE_YEAR: Record<keyof NatureYear, string> = {
  cut: 'arbres abattus',
  planted: 'arbres replantés',
  stolen: 'arbres volés',
  slides: 'glissements de terrain',
  taken: 'animaux chassés',
  poached: 'animaux braconnés',
  caught: 'braconniers et voleurs pris',
  hurt: 'accidents de chasse',
  sheep: 'bêtes d’élevage tuées',
  cared: 'animaux soignés',
  crops: 'de récolte mangée',
};
/** Tonnes of carbon a grown tree cell keeps out of the air: two and a half football goals of ground, some 200 m². */
export const CARBON = 2;

/** Hands at work outdoors, shown for a while where they are. */
export const TOILS = ['mow', 'trim', 'prune', 'rake', 'bed', 'fell', 'plant', 'slide', 'theft', 'snap'] as const;
export type Toil = (typeof TOILS)[number];
/** Fear of people a herd has learned, 0 to 100: what it adds to, or takes from, the distance it keeps. */
export const CALM = 30;
export const wariness = (f: number) => 0.45 + (f / 100) * 1.85;
