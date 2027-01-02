/** Living nature: tree species, wild animals, and the world settings that tune them. */

/**
 * Tree species, by number stored in the `flora` layer. 0 means "no particular species". `life`: years a grown tree
 * stands, on average. They grow up in half a dozen, five times faster than ours, and so they age.
 */
export const SPECIES = [
  { name: 'Arbre', dry: 1, pioneer: 0, life: 60 },
  { name: 'Chêne', dry: 0.7, pioneer: 0, life: 110 },
  { name: 'Hêtre', dry: 0.8, pioneer: 0, life: 75 },
  { name: 'Bouleau', dry: 1, pioneer: 1, life: 30 },
  { name: 'Pin', dry: 1.7, pioneer: 1, life: 60 },
  { name: 'Sapin', dry: 1.4, pioneer: 0, life: 60 },
  { name: 'Saule', dry: 0.4, pioneer: 1, life: 30 },
  { name: 'Merisier', dry: 0.9, pioneer: 0, life: 40 },
  { name: 'Aubépine', dry: 1.2, pioneer: 1, life: 50 },
  { name: 'Peuplier', dry: 0.7, pioneer: 1, life: 30 },
  { name: 'Érable', dry: 0.8, pioneer: 0, life: 70 },
  { name: 'Mélèze', dry: 1.1, pioneer: 1, life: 70 },
  { name: 'Châtaignier', dry: 0.8, pioneer: 0, life: 90 },
  { name: 'Frêne', dry: 0.8, pioneer: 0, life: 65 },
  { name: 'Aulne', dry: 0.4, pioneer: 1, life: 30 },
  { name: 'Sorbier', dry: 0.9, pioneer: 1, life: 35 },
  { name: 'Tilleul', dry: 0.7, pioneer: 0, life: 90 },
  { name: 'Cyprès', dry: 1.6, pioneer: 0, life: 90 },
  { name: 'Pommier sauvage', dry: 0.9, pioneer: 0, life: 35 },
] as const;
export const OAK = 1;
export const BEECH = 2;
export const BIRCH = 3;
export const PINE = 4;
export const SPRUCE = 5;
export const WILLOW = 6;
export const CHERRY = 7;
export const THORN = 8;
export const POPLAR = 9;
export const MAPLE = 10;
export const LARCH = 11;
export const CHESTNUT = 12;
export const ASHTREE = 13;
export const ALDER = 14;
export const ROWAN = 15;
export const LINDEN = 16;
export const CYPRESS = 17;
export const APPLE = 18;

/** `burn` layer: 1 to BURN_MAX is a fire, by hours; above ASH the ground is scorched and heals day after day. */
export const BURN_MAX = 60;
export const ASH = 100;

/**
 * Wild species. A year lasts 24 days, so `life` and `adult` (in years) are really lived by each animal.
 * `herd`: typical group. `room`: animals fed by a perfect block of 4 by 4 cells. `eats`: fodder per day.
 * `litter`: young per birth. `seasons`: when they are born (1 spring, 2 summer). `speed`: cells per hour.
 * `woo`: season of courtship. `moves`: seasonal journeys. `winter` visitors flee the frozen north, `summer` visitors come back from Africa,
 * `run` fish climb the rivers in autumn to spawn, `slopes` animals go up in summer and down in winter.
 */
interface AnimalDef {
  name: string;
  one: string;
  herd: number;
  room: number;
  speed: number;
  eats: number;
  life: number;
  adult: number;
  litter: [number, number];
  seasons: number[];
  /** Season of courtship: 0 winter, 1 spring, 2 summer, 3 autumn. Males fight, pairs form. */
  woo: number;
  prey: readonly string[];
  home: 'wood' | 'open' | 'shore' | 'river' | 'peak';
  moves: '' | 'winter' | 'summer' | 'run' | 'slopes';
}
const animal = (
  name: string,
  one: string,
  o: Omit<AnimalDef, 'name' | 'one' | 'moves' | 'eats'> & Partial<AnimalDef>,
) => ({ name, one, moves: '', eats: 0, ...o }) as AnimalDef;
const SPECIES_LIST = {
  rabbit: animal('Lapins', 'Lapin', {
    herd: 8,
    room: 0.42,
    speed: 1.2,
    eats: 2.4,
    life: 4,
    adult: 0.4,
    litter: [2, 5],
    seasons: [1, 2],
    woo: 1,
    prey: [],
    home: 'open',
  }),
  deer: animal('Chevreuils', 'Chevreuil', {
    herd: 6,
    room: 0.13,
    speed: 2.4,
    eats: 10,
    life: 11,
    adult: 1.5,
    litter: [1, 2],
    seasons: [1],
    woo: 3,
    prey: [],
    home: 'wood',
    moves: 'slopes',
  }),
  boar: animal('Sangliers', 'Sanglier', {
    herd: 5,
    room: 0.09,
    speed: 1.8,
    eats: 11,
    life: 9,
    adult: 1,
    litter: [2, 5],
    seasons: [1],
    woo: 0,
    prey: [],
    home: 'wood',
  }),
  fox: animal('Renards', 'Renard', {
    herd: 2,
    room: 0.032,
    speed: 2,
    life: 7,
    adult: 0.9,
    litter: [2, 4],
    seasons: [1],
    woo: 0,
    prey: ['rabbit', 'squirrel', 'duck'],
    home: 'open',
  }),
  wolf: animal('Loups', 'Loup', {
    herd: 4,
    room: 0.02,
    speed: 3,
    life: 9,
    adult: 2,
    litter: [2, 5],
    seasons: [1],
    woo: 0,
    prey: ['deer', 'boar', 'rabbit'],
    home: 'wood',
  }),
  bear: animal('Ours', 'Ours', {
    herd: 1,
    room: 0.007,
    speed: 1.5,
    life: 20,
    adult: 4,
    litter: [1, 2],
    seasons: [1],
    woo: 2,
    prey: ['salmon', 'deer'],
    home: 'wood',
  }),
  goose: animal('Oies sauvages', 'Oie sauvage', {
    herd: 9,
    room: 0.22,
    speed: 5,
    eats: 1.5,
    life: 14,
    adult: 2,
    litter: [2, 5],
    seasons: [1],
    woo: 1,
    prey: [],
    home: 'shore',
    moves: 'winter',
  }),
  stork: animal('Cigognes', 'Cigogne', {
    herd: 2,
    room: 0.02,
    speed: 5,
    eats: 2,
    life: 18,
    adult: 3,
    litter: [2, 4],
    seasons: [2],
    woo: 1,
    prey: [],
    home: 'open',
    moves: 'summer',
  }),
  salmon: animal('Saumons', 'Saumon', {
    herd: 12,
    room: 0.5,
    speed: 2,
    life: 5,
    adult: 1.7,
    litter: [6, 10],
    seasons: [1],
    woo: 3,
    prey: [],
    home: 'river',
    moves: 'run',
  }),
  horse: animal('Chevaux sauvages', 'Cheval sauvage', {
    herd: 6,
    room: 0.05,
    speed: 3,
    eats: 13,
    life: 18,
    adult: 2.5,
    litter: [1, 1],
    seasons: [1],
    woo: 2,
    prey: [],
    home: 'open',
  }),
  chamois: animal('Chamois', 'Chamois', {
    herd: 7,
    room: 0.12,
    speed: 2.6,
    eats: 7,
    life: 13,
    adult: 1.8,
    litter: [1, 2],
    seasons: [1],
    woo: 3,
    prey: [],
    home: 'peak',
    moves: 'slopes',
  }),
  lynx: animal('Lynx', 'Lynx', {
    herd: 1,
    room: 0.012,
    speed: 2.4,
    life: 13,
    adult: 1.8,
    litter: [1, 4],
    seasons: [1],
    woo: 0,
    prey: ['rabbit', 'chamois', 'deer', 'squirrel'],
    home: 'wood',
  }),
  duck: animal('Colverts', 'Colvert', {
    herd: 6,
    room: 0.5,
    speed: 2,
    eats: 1.2,
    life: 7,
    adult: 0.8,
    litter: [3, 7],
    seasons: [1],
    woo: 0,
    prey: [],
    home: 'shore',
  }),
  squirrel: animal('Écureuils', 'Écureuil', {
    herd: 4,
    room: 0.22,
    speed: 1,
    eats: 1,
    life: 5,
    adult: 0.8,
    litter: [2, 4],
    seasons: [1, 2],
    woo: 0,
    prey: [],
    home: 'wood',
  }),
};
export const ANIMALS: Record<keyof typeof SPECIES_LIST, AnimalDef> = SPECIES_LIST;
export type Animal = keyof typeof ANIMALS;
export const ANIMAL_KEYS = Object.keys(ANIMALS) as Animal[];

/**
 * Inherited traits, 0 to 1. The first ones are the weights of the decision that sends a herd here rather than there;
 * the last ones shape the body. Children mix both parents with small mutations: what survives spreads.
 */
export const GENES = [
  {
    key: 'shy',
    name: 'Méfiance envers l’homme',
    less: 'vivent plus près des villes',
    more: 'fuient davantage les villes',
  },
  {
    key: 'wary',
    name: 'Vigilance',
    less: 'se laissent plus souvent surprendre',
    more: 'sentent mieux venir le danger',
  },
  {
    key: 'greed',
    name: 'Quête de nourriture',
    less: 'cherchent leur nourriture moins loin',
    more: 'vont plus loin pour manger',
  },
  {
    key: 'cover',
    name: 'Goût du couvert',
    less: 'restent plus à découvert',
    more: 'restent plus souvent sous les arbres',
  },
  { key: 'fur', name: 'Résistance au froid', less: 'craignent plus l’hiver', more: 'supportent mieux l’hiver' },
  { key: 'size', name: 'Corpulence', less: 'sont plus petits', more: 'sont plus forts et plus gourmands' },
  {
    key: 'brood',
    name: 'Fécondité',
    less: 'ont moins de petits et vivent plus vieux',
    more: 'ont plus de petits et vivent moins longtemps',
  },
] as const;
export const DEATHS = {
  old: 'vieillesse',
  hunger: 'faim',
  prey: 'prédateurs',
  cold: 'froid',
  hunt: 'chasse',
  road: 'routes',
  fire: 'incendies',
  plague: 'maladie',
  water: 'rivière polluée',
  blade: 'éoliennes',
} as const;
export type Death = keyof typeof DEATHS;
export const DEATH_KEYS = Object.keys(DEATHS) as Death[];

/** World settings, chosen by the host. Each one is a multiplier unless stated otherwise. */
export const OPTIONS = {
  pace: {
    group: 'Temps',
    name: 'Écoulement du temps',
    min: 1,
    max: 960,
    base: 60,
    step: 1,
    choices: [
      [1, 'temps réel : 1 s = 1 s, à l’heure du serveur'],
      [60, '1 s = 1 min (un jour en 24 min)'],
      [300, '1 s = 5 min (un jour en 5 min)'],
      [960, '1 s = 16 min (un jour en 90 s)'],
    ],
    desc: 'À la vitesse ×1. Le soleil, les saisons, les habitants et la mairie suivent la même horloge ; ×2 à ×16 l’accélèrent.',
  },
  alone: {
    group: 'Temps',
    name: 'Quand personne ne joue',
    max: 960,
    base: 12,
    step: 1,
    choices: [
      [0, 'comme en jeu'],
      [1, 'temps réel'],
      [12, 'un jour en 2 h'],
      [60, '1 s = 1 min (un jour en 24 min)'],
      [300, '1 s = 5 min (un jour en 5 min)'],
    ],
    desc: 'La région vit sans vous, à ce rythme. L’adjoint gouverne en votre absence.',
  },
  term: {
    group: 'Temps',
    name: 'Durée d’un mandat',
    min: 1,
    max: 6,
    base: 2,
    step: 1,
    choices: [
      [1, '1 an (24 jours)'],
      [2, '2 ans (48 jours)'],
      [4, '4 ans (96 jours)'],
      [6, '6 ans (144 jours)'],
    ],
    desc: 'Compte à partir de la prochaine élection.',
  },
  progress: {
    group: 'Jeu',
    name: 'Savoir-faire à acquérir',
    max: 1,
    base: 1,
    step: 1,
    desc: 'Les villes apprennent avant de bâtir hôpitaux, gares ou chars. À zéro, tout est ouvert dès le début.',
  },
  council: {
    group: 'Jeu',
    name: 'Conseil municipal',
    max: 1,
    base: 1,
    step: 1,
    desc: 'À zéro, le maire décide seul des ordonnances et des impôts.',
  },
  rumours: {
    group: 'Habitants',
    name: 'Rumeurs',
    max: 3,
    base: 1,
    desc: 'Fréquence des rumeurs, et vitesse à laquelle elles se propagent.',
  },
  vegetation: {
    group: 'Nature',
    name: 'Pousse de la végétation',
    max: 3,
    base: 1,
    desc: 'Repousse des forêts et friches reprises par la nature.',
  },
  wildlife: {
    group: 'Nature',
    name: 'Animaux sauvages',
    max: 3,
    base: 1,
    desc: 'Naissances et taille des hardes. À zéro, plus aucun animal.',
  },
  legends: {
    group: 'Nature',
    name: 'Légendes',
    max: 3,
    base: 1,
    desc: 'Tous les quatre ou cinq ans, quelqu’un voit ce que personne ne croit. Sans danger. À zéro, elles ne se montrent plus.',
  },
  fires: { group: 'Événements', name: 'Incendies', max: 3, base: 1, desc: 'Départs de feu en ville et en forêt.' },
  transport: {
    group: 'Villes',
    name: 'Trains, bateaux et avions',
    max: 2,
    base: 1,
    desc: 'Fréquence des lignes. À zéro, tout reste à quai.',
  },
  festivals: {
    group: 'Jeu',
    name: 'Fêtes et curiosités',
    max: 2,
    base: 1,
    desc: 'Marchés de Noël, carnavals, feux d’artifice et petits mystères.',
  },
  floods: {
    group: 'Événements',
    name: 'Inondations',
    max: 3,
    base: 1,
    desc: 'Crues après de longues pluies ou à la fonte des neiges.',
  },
  quakes: {
    group: 'Événements',
    name: 'Séismes et tempêtes',
    max: 3,
    base: 1,
    desc: 'Rares, mais des bâtiments s’écroulent.',
  },
  wrath: {
    group: 'Événements',
    name: 'Grandes catastrophes',
    max: 3,
    base: 1,
    desc: 'Ouragans, tornades, grands froids, canicules et déluges : une tous les deux ans environ, annoncée à l’avance. Une fois par génération, une météorite.',
  },
  powers: {
    group: 'Villes',
    name: 'Menaces de l’extérieur',
    max: 3,
    base: 1,
    desc: 'Ultimatums et raids des puissances étrangères contre les très grandes villes. À zéro, elles ne font que commercer.',
  },
  accidents: {
    group: 'Événements',
    name: 'Accidents de la route',
    max: 3,
    base: 1,
    desc: 'Surtout sous la neige et le brouillard.',
  },
  illness: { group: 'Habitants', name: 'Maladies', max: 3, base: 1, desc: 'Fréquence des maladies ordinaires.' },
  crime: { group: 'Habitants', name: 'Délinquance', max: 3, base: 1, desc: 'Gangs, drogue et braquages.' },
  immigration: {
    group: 'Habitants',
    name: 'Arrivées de familles',
    max: 3,
    base: 1,
    desc: 'Vitesse à laquelle les villes se remplissent.',
  },
  people: {
    group: 'Habitants',
    name: 'Population maximale',
    max: 60000,
    base: 20000,
    min: 300,
    step: 100,
    desc: 'Pour toute la région. Une région neuve la règle selon la taille de sa carte, assez haut pour ne jamais s’arrêter de grandir. Au-delà de 20 000, le ×16 demande un bon ordinateur.',
  },
  rivals: {
    group: 'Villes',
    name: 'Énergie des maires voisins',
    max: 2,
    base: 1,
    desc: 'À zéro, les autres villes cessent de bâtir.',
  },
  borders: {
    group: 'Villes',
    name: 'Appétit de territoire',
    max: 3,
    base: 1,
    desc: 'Vitesse à laquelle les villes étendent leurs frontières et grignotent leurs voisines. À zéro, seuls les achats et les guerres les déplacent.',
  },
  wars: {
    group: 'Villes',
    name: 'Guerres',
    max: 3,
    base: 0.5,
    desc: 'Envie d’en découdre des maires voisins. À zéro, paix éternelle.',
  },
  atom: {
    group: 'Villes',
    name: 'Arme atomique',
    max: 3,
    base: 1,
    desc: 'Tentation des maires acculés d’en venir au pire. À zéro, l’arme atomique n’existe pour personne.',
  },
  drama: {
    group: 'Jeu',
    name: 'Rythme des péripéties',
    max: 2,
    base: 1,
    desc: 'Le metteur en scène espace les crises après un drame et les rapproche après un long calme. À zéro, hasard pur.',
  },
  god: {
    group: 'Jeu',
    name: 'Mode dieu',
    max: 2,
    base: 1,
    step: 1,
    desc: '0 : interdit. 1 : réservé aux administrateurs. 2 : ouvert à tous.',
  },
  takeover: {
    group: 'Jeu',
    name: 'Reprise de mairie',
    max: 1,
    base: 1,
    step: 1,
    desc: 'Autorise un ancien maire à reprendre une mairie sans attendre l’élection.',
  },
} as const satisfies Record<
  string,
  {
    group: string;
    name: string;
    min?: number;
    max: number;
    base: number;
    step?: number;
    desc: string;
    /** Offered as a list instead of a slider. */
    choices?: readonly (readonly [number, string])[];
  }
>;
export type OptionKey = keyof typeof OPTIONS;
export type Options = Record<OptionKey, number>;
export const OPTION_KEYS = Object.keys(OPTIONS) as OptionKey[];
/** How many people a region of this size is made for: a larger map is not an emptier one. */
export const crowdFor = (side: number) =>
  Math.min(OPTIONS.people.max, Math.round((OPTIONS.people.base * side * side) / 160 ** 2 / 100) * 100);
export const defaultOptions = () => Object.fromEntries(OPTION_KEYS.map((k) => [k, OPTIONS[k].base])) as Options;
