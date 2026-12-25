/** Life stories: where people come from, what they long for, and how their character reads in plain words. */
import type { BType } from './catalog.ts';
import type { Trait } from './trades.ts';

export interface Origin {
  text: string;
  /** Small nudge given to character at birth into the story. */
  trait?: [Trait, number];
  /** Kind of workplace this past makes attractive. */
  drawn?: BType[];
}
export const ORIGINS: Origin[] = [
  { text: 'A grandi dans une ferme isolée, levé·e avant le soleil.', trait: ['con', 10], drawn: ['farm', 'market'] },
  { text: 'Enfant de marins, a appris à nager avant de marcher.', drawn: ['port', 'navy'] },
  { text: 'Petit-enfant de mineurs, garde un casque de son grand-père.', trait: ['con', 6], drawn: ['mine', 'quarry'] },
  { text: 'A fui un village emporté par une crue.', trait: ['soc', -6], drawn: ['water', 'rescue'] },
  {
    text: 'Élevé·e par sa grand-mère, qui connaissait toutes les plantes.',
    trait: ['hon', 8],
    drawn: ['reserve', 'farm'],
  },
  { text: 'A passé son enfance dans les coulisses d’un théâtre.', trait: ['cha', 12], drawn: ['culture'] },
  { text: 'Placé·e en foyer très jeune, a appris à se débrouiller.', trait: ['agr', 10] },
  { text: 'Fille ou fils de commerçants, sait compter depuis toujours.', trait: ['amb', 8], drawn: ['com', 'market'] },
  { text: 'A quitté un grand bureau vitré pour respirer.', trait: ['amb', -10] },
  {
    text: 'Ancien·ne militaire, dort encore avec une oreille ouverte.',
    trait: ['con', 12],
    drawn: ['barracks', 'police', 'prison'],
  },
  {
    text: 'A sillonné les routes avec un cirque pendant trois ans.',
    trait: ['soc', 12],
    drawn: ['stadium', 'culture'],
  },
  {
    text: 'Premier·ère de sa famille à avoir ouvert un livre par plaisir.',
    trait: ['amb', 6],
    drawn: ['univ', 'school'],
  },
  { text: 'A perdu une fortune au jeu et tout recommencé.', trait: ['hon', -10] },
  { text: 'Espoir sportif brisé par une blessure au genou.', trait: ['amb', 8], drawn: ['stadium'] },
  { text: 'A veillé des malades dans un hospice de montagne.', trait: ['hon', 10], drawn: ['clinic', 'hospital'] },
  { text: 'Arrivé·e avec une seule valise et une adresse griffonnée.', trait: ['con', 6] },
  { text: 'A grandi au-dessus d’un garage, les mains dans le cambouis.', drawn: ['ind', 'bus'] },
  { text: 'Enfant des tours, connaît tout le monde dans la cage d’escalier.', trait: ['soc', 10] },
  { text: 'A longtemps vécu seul·e dans une cabane de bûcheron.', trait: ['soc', -16], drawn: ['lumber', 'reserve'] },
  {
    text: 'A vu sa maison brûler à dix ans, n’a jamais oublié les pompiers.',
    trait: ['con', 6],
    drawn: ['fire', 'rescue'],
  },
  { text: 'Son oncle « rendait des services » à des gens peu recommandables.', trait: ['hon', -14] },
  { text: 'A milité avant même d’avoir le droit de vote.', trait: ['cha', 10], drawn: ['hall'] },
  {
    text: 'Bricoleur·se de génie, démontait les radios de ses voisins.',
    trait: ['con', 6],
    drawn: ['ind', 'univ', 'recycler'],
  },
  { text: 'Élevé·e dans un monastère, parle peu et observe beaucoup.', trait: ['soc', -10], drawn: ['temple'] },
];
/** Those born in town share a simpler past. */
export const NATIVE = 'Né·e ici, connaît chaque rue par cœur.';

/** What a person wants from life. Reached or abandoned, it leaves a mark in their story. */
export const GOALS_OF_LIFE = {
  roof: 'Retrouver un toit',
  job: 'Décrocher un vrai travail',
  love: 'Rencontrer la bonne personne',
  family: 'Fonder une famille',
  friends: 'Se faire de vrais amis',
  study: 'Obtenir un diplôme universitaire',
  shop: 'Ouvrir son propre commerce',
  rich: 'Mettre 15 000 € de côté',
  star: 'Vivre de sa passion, sur scène ou au stade',
  career: 'Exercer un métier qualifié',
  politics: 'Entrer en politique',
  wild: 'Tout quitter pour vivre dans la nature',
  clean: 'Décrocher de la drogue',
  straight: 'Se ranger pour de bon',
  crime: 'Devenir quelqu’un dans le milieu',
  health: 'Retrouver la santé',
  peace: 'Vieillir en paix près des siens',
} as const;
export type LifeGoal = keyof typeof GOALS_OF_LIFE;

/** Ladder of crime. 0 is an ordinary citizen. */
export const CROOKS = ['', 'délinquant·e', 'dealer', 'braqueur·se', 'trafiquant·e', 'parrain·marraine'];
/** Ways of living outside society. */
export const WAYS = { hermit: 'ermite', hunter: 'chasseur·se des bois', forager: 'cueilleur·se nomade' } as const;
export type Way = keyof typeof WAYS;

const WORDS: Record<Trait, [string, string]> = {
  amb: ['sans prétention', 'ambitieux·se'],
  soc: ['solitaire', 'sociable'],
  hon: ['roublard·e', 'droit·e'],
  agr: ['doux·ce', 'sanguin·e'],
  con: ['désordonné·e', 'rigoureux·se'],
  cha: ['effacé·e', 'charismatique'],
};
/** The three most striking traits, in words. */
export function temper(traits: Record<Trait, number>): string[] {
  return (Object.keys(WORDS) as Trait[])
    .map((k) => [k, traits[k] - 50] as const)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, 3)
    .map(([k, v]) => WORDS[k][v > 0 ? 1 : 0]);
}

/** Why people move, as counted in the statistics of each city. */
export const MOVES = {
  region: 'venus de la région',
  far: 'chassés par un événement lointain',
  work: 'travail',
  study: 'études',
  housing: 'logement',
  family: 'famille',
  calm: 'calme et air pur',
  air: 'pollution',
  crime: 'insécurité',
  war: 'guerre',
  disaster: 'inondation',
  mood: 'mal-être',
  freedom: 'manque de libertés',
  taxes: 'impôts trop lourds',
  needs: 'besoins non satisfaits',
} as const;
export type MoveReason = keyof typeof MOVES;
export const MOVE_KEYS = Object.keys(MOVES) as MoveReason[];

/** Emotions a face can show. */
export const FEELINGS = {
  calm: 'Serein·e',
  joy: 'Heureux·se',
  proud: 'Fier·ère',
  love: 'Amoureux·se',
  sad: 'Triste',
  rage: 'En colère',
  fear: 'A peur',
  worry: 'Inquiet·ète',
  tired: 'Épuisé·e',
  sick: 'Malade',
  bored: 'S’ennuie',
} as const;
export type Feeling = keyof typeof FEELINGS;
/** What a mayor can do for one person met in the street. */
export const GESTURES = {
  praise: { name: 'Féliciter', cost: 0, note: 'Les gens honnêtes ou déçus se méfient des compliments.' },
  gift: { name: 'Offrir 100 €', cost: 100, note: 'Sauve un pauvre, vexe un honnête ou un riche.' },
  help: { name: 'Trouver un toit ou un emploi', cost: 0, note: 'Reconnaissance durable. Un peu de favoritisme.' },
  scold: { name: 'Réprimander', cost: 0, note: 'Fait rentrer les timides dans le rang, enrage les autres.' },
  rally: { name: 'Demander son soutien', cost: 0, note: 'S’il accepte, ses amis suivent un peu.' },
} as const;
export type Gesture = keyof typeof GESTURES;
