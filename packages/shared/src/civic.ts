/** Public life: rumours, municipal council, debates and local press. Contents and network shapes. */
import type { Vec } from './catalog.ts';
import type { LegendId } from './legends.ts';

export type RumourKind =
  'till' | 'pact' | 'taxes' | 'water' | 'beast' | 'war' | 'school' | 'affair' | 'treasure' | 'rival';
export interface RumourDef {
  name: string;
  /** The same story, from a doubt to a legend. `$` stands for the person it is about. */
  say: [string, string, string, string];
  /** What believing it costs in trust, at full strength, and what it does to the mood. */
  trust: number;
  mood: number;
  /** Who likes to believe it. */
  vec: Vec;
}
export const RUMOURS: Record<RumourKind, RumourDef> = {
  till: {
    name: 'La caisse de la mairie',
    say: [
      'il manquerait des factures à la mairie',
      '$ se servirait dans la caisse',
      '$ aurait une valise de billets sous son lit',
      '$ préparerait sa fuite avec tout l’argent de la ville',
    ],
    trust: 16,
    mood: 0,
    vec: { security: 20, liberty: 25 },
  },
  pact: {
    name: 'Des amitiés douteuses',
    say: [
      'on aurait vu $ dîner avec de drôles de gens',
      '$ devrait un service à la mafia',
      'la mafia écrirait les discours de $',
      '$ serait le vrai parrain de la ville',
    ],
    trust: 14,
    mood: -2,
    vec: { security: 45 },
  },
  taxes: {
    name: 'Une hausse d’impôts',
    say: [
      'les impôts pourraient encore augmenter',
      'les impôts vont doubler, c’est un ami de la mairie qui le dit',
      'on va taxer les fenêtres et les chiens',
      'chaque pas sur le trottoir sera bientôt facturé',
    ],
    trust: 9,
    mood: -2,
    vec: { liberty: 60 },
  },
  water: {
    name: 'L’eau du robinet',
    say: [
      'l’eau du robinet a un drôle de goût',
      'l’eau rend malade, un voisin est resté couché trois jours',
      'on cache des analyses affreuses sur l’eau',
      'l’eau du robinet fait briller les poissons dans le noir',
    ],
    trust: 9,
    mood: -4,
    vec: { eco: 55 },
  },
  beast: {
    name: 'La bête des bois',
    say: [
      'quelqu’un a entendu hurler près des maisons',
      'un loup énorme rôde la nuit derrière l’école',
      'la bête a déjà mangé trois chiens et un vélo',
      'la bête marche debout et connaît nos prénoms',
    ],
    trust: 3,
    mood: -5,
    vec: { tradition: 30, eco: -20 },
  },
  war: {
    name: 'Une attaque prochaine',
    say: [
      'les voisins compteraient leurs soldats',
      'la ville d’à côté va nous attaquer au printemps',
      'des espions vivent déjà parmi nous',
      'l’ennemi creuse un tunnel sous la mairie',
    ],
    trust: 6,
    mood: -5,
    vec: { security: 55 },
  },
  school: {
    name: 'La fermeture de l’école',
    say: [
      'une classe pourrait fermer',
      'l’école va fermer, les cartons sont prêts',
      'les enfants iront à l’école dans un hangar',
      'on vend l’école à un casino',
    ],
    trust: 9,
    mood: -2,
    vec: { social: 50 },
  },
  affair: {
    name: 'Un cœur à prendre',
    say: [
      '$ sourit beaucoup, ces temps-ci',
      '$ aurait quelqu’un dans sa vie, et ce n’est pas la bonne personne',
      '$ vivrait une double vie dans la ville voisine',
      '$ aurait trois familles et autant de moustaches postiches',
    ],
    trust: 5,
    mood: 2,
    vec: { tradition: 40 },
  },
  treasure: {
    name: 'Un trésor caché',
    say: [
      'on aurait trouvé une vieille pièce sous la place',
      'un trésor dort sous la mairie',
      'le trésor suffirait à supprimer les impôts pour toujours',
      'le trésor est gardé par un fantôme très poli',
    ],
    trust: -2,
    mood: 5,
    vec: { tradition: 25 },
  },
  rival: {
    name: 'Une ardoise de campagne',
    say: [
      '$ n’aurait pas tout dit sur son passé',
      '$ aurait des dettes de jeu',
      '$ aurait promis la ville à ses créanciers',
      '$ ne saurait même pas où se trouve la ville',
    ],
    trust: 0,
    mood: 0,
    vec: { liberty: 10 },
  },
};
export type RumourReply = 'deny' | 'proof' | 'trace' | 'joke' | 'admit';
export const REPLIES: Record<RumourReply, { name: string; desc: string; cost: number }> = {
  deny: { name: 'Démentir', desc: 'Convainc ceux qui vous font confiance, agace les autres.', cost: 0 },
  proof: { name: 'Publier des preuves', desc: 'Très efficace, si la rumeur est fausse.', cost: 900 },
  trace: { name: 'Remonter à la source', desc: 'De bouche en bouche, jusqu’à la première personne.', cost: 400 },
  joke: { name: 'En rire', desc: 'Désamorce une histoire devenue absurde, mais pas une accusation sérieuse.', cost: 0 },
  admit: { name: 'Reconnaître', desc: 'Une mauvaise semaine, puis plus rien à cacher.', cost: 0 },
};
export interface RumourDTO {
  id: number;
  kind: RumourKind;
  /** The version most people know. */
  text: string;
  /** Share of inhabitants who heard it, and who believe it, in percent. */
  heard: number;
  believe: number;
  days: number;
  curve: number[];
  /** Reserved for the mayor: replies already given, true or not, first person who told it. */
  used?: RumourReply[];
  real?: boolean;
  source?: [number, string];
}

/** One group per strand of opinion, in the order of the opinion axes. */
export const GROUPS = ['Ville vivante', 'Ordre et sûreté', 'Les Solidaires', 'Racines', 'Libertés'];
/** Checked for colour-blind readers in the order the groups sit around the room. */
export const GROUP_COLORS = ['#00b894', '#257de0', '#ee7fac', '#f2a600', '#f47230'];
/** Above these rates, any rise goes through the council. */
/**
 * Share of a tax that never reaches the town hall at this rate, 0 to 1: undeclared work, accounts elsewhere. Beyond some
 * twenty percent, a higher rate brings in less money, not more.
 */
export const evaded = (rate: number) => Math.min(0.65, Math.max(0, rate - 12) * 0.032);
export const TAX_FREE = { income: 10, property: 11, business: 11 };
export interface SeatDTO {
  id: number;
  name: string;
  group: number;
  /** Goodwill towards the mayor, 0 to 100. */
  trust: number;
}
export type Lobby = 'talk' | 'gift';
export interface CouncilDTO {
  seats: SeatDTO[];
  /** Reserved for the mayor: expected votes in favour for each ordinance (adopting or repealing it), and days before being able to override. */
  votes?: Record<string, number>;
  force?: number;
  talks?: number;
}

export interface VoiceDTO {
  id: number;
  name: string;
  text: string;
  good: boolean;
}
export interface RoundDTO {
  theme: string;
  /** The citizen who asks. */
  id: number;
  who: string;
  q: string;
  rival: string;
  said?: string;
  /** What voters understood: subject, side, clarity. */
  got?: { theme: string; side: number; p: number };
  /** Share of voters who preferred this answer to the opponent's. */
  score?: number;
  groups?: [string, number][];
  voices?: VoiceDTO[];
}
export interface DebateDTO {
  rival: string;
  rounds: RoundDTO[];
  /** Round being played; equal to the number of rounds once it is over. */
  i: number;
  /** Change of the candidate's momentum. */
  gain: number;
}

export interface PaperDTO {
  n: number;
  day: number;
  name: string;
  title: string;
  lead: string;
  x?: number;
  y?: number;
  who?: number;
  briefs: { title: string; text: string; x?: number; y?: number; who?: number }[];
  /** Label, value, change since the previous issue, and whether a rise is good news. */
  figures: { label: string; v: number; d: number; up: boolean; unit: string }[];
  portrait: { id: number; name: string; text: string } | null;
  letter: { id: number; name: string; text: string } | null;
  corner: string;
  /** A blurred picture nobody can quite explain: which legend, its number, what the paper prints under it. */
  photo?: { k: LegendId; n: number; text: string; note: string };
  whisper: string;
}
