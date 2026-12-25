/**
 * Characters. Six traits make a person; a dozen humours say what others make of them. A humour is read from the traits
 * and from birth, never stored: it bends what people do, how they treat others, how they speak and how they walk.
 */
import type { Trait } from './trades.ts';

export interface Humour {
  name: string;
  desc: string;
  /** Traits it takes, in standard deviations from the average. */
  from: Partial<Record<Trait, number>>;
  /** What it adds to the appeal of each activity. */
  acts: Partial<Record<string, number>>;
  /** How well they get on with whoever they meet, and how much money their day of work brings, 1 being ordinary. */
  warmth: number;
  work: number;
  /** Way of walking, see the client: 0 ordinary, 1 brisk, 2 dragging, 3 bouncing, 4 erratic, 5 stooped. */
  gait: number;
  /** Said now and then at the end of a sentence. */
  says: readonly string[];
}
export const HUMOURS = {
  kind: {
    name: 'généreux·se',
    desc: 'Donne avant qu’on demande. On en abuse parfois.',
    from: { agr: -0.8, hon: 0.6, soc: 0.5 },
    acts: { social: 8, worship: 3, crime: -30, protest: -4 },
    warmth: 4,
    work: 1,
    gait: 0,
    says: [' Si je peux aider, dites-le.', ' Et vous, vous mangez bien ?', ' Il faut leur pardonner, vous savez.'],
  },
  wicked: {
    name: 'malveillant·e',
    desc: 'Le malheur des autres lui tient chaud. Sourit trop longtemps.',
    from: { agr: 0.9, hon: -0.9 },
    acts: { crime: 9, social: -3, worship: -8 },
    warmth: -5,
    work: 0.9,
    gait: 0,
    says: [
      ' Ce serait dommage qu’il leur arrive quelque chose.',
      ' Moi, je n’oublie jamais un visage.',
      ' Tant pis pour eux.',
    ],
  },
  mad: {
    name: 'fantasque',
    desc: 'Suit une logique impeccable, que personne d’autre ne connaît.',
    from: {},
    acts: { wander: 20, leisure: 14, work: -14, home: -10 },
    warmth: 0,
    work: 0.8,
    gait: 4,
    says: [
      ' Les pigeons sont au courant.',
      ' Chut. Le lampadaire écoute.',
      ' J’ai compté les pavés : il en manque sept.',
      ' Demain sera un mardi violet.',
    ],
  },
  pro: {
    name: 'professionnel·le',
    desc: 'Arrive en avance, repart après. Les autres se fient à sa montre.',
    from: { con: 1.1, hon: 0.3 },
    acts: { work: 16, study: 14, leisure: -7 },
    warmth: 0.5,
    work: 1.45,
    gait: 1,
    says: [' C’est noté.', ' Je vous fais un point demain à huit heures.', ' On vérifie, puis on avance.'],
  },
  clown: {
    name: 'boute-en-train',
    desc: 'Connaît une blague pour chaque enterrement.',
    from: { cha: 0.8, soc: 0.8 },
    acts: { social: 12, leisure: 8, home: -6 },
    warmth: 3,
    work: 0.95,
    gait: 3,
    says: [
      ' Rassurez-vous, je plaisante. À moitié.',
      ' Celle-là, je la garde pour mon discours.',
      ' Allez, souriez, c’est gratuit !',
    ],
  },
  grump: {
    name: 'râleur·se',
    desc: 'Tout allait mieux avant, y compris quand il ou elle s’en plaignait déjà.',
    from: { agr: 0.7, soc: -0.6, amb: -0.3 },
    acts: { protest: 14, social: -6, home: 6 },
    warmth: -2,
    work: 1,
    gait: 5,
    says: [' De mon temps, ça ne se passait pas comme ça.', ' Et je reste poli.', ' Vous verrez, ça finira mal.'],
  },
  shy: {
    name: 'timide',
    desc: 'A tout vu, tout compris, et espère qu’on ne lui demandera rien.',
    from: { soc: -1, cha: -0.6, agr: -0.3 },
    acts: { social: -8, home: 10, leisure: -3 },
    warmth: 0.5,
    work: 1.05,
    gait: 5,
    says: [' Pardon.', ' Je ne voulais pas déranger.', ' Oubliez ce que j’ai dit.'],
  },
  shark: {
    name: 'requin',
    desc: 'Tout s’achète, et de préférence à crédit chez les autres.',
    from: { amb: 1, hon: -0.7 },
    acts: { work: 9, shop: 5, worship: -6 },
    warmth: -1.5,
    work: 1.2,
    gait: 1,
    says: [
      ' Le temps, c’est de l’argent. Le vôtre surtout.',
      ' On devrait s’associer.',
      ' J’ai un terrain qui pourrait vous intéresser.',
    ],
  },
  idler: {
    name: 'nonchalant·e',
    desc: 'Remet à demain ce qui aurait dû être fait hier, et dort très bien.',
    from: { con: -1.1, amb: -0.4 },
    acts: { work: -16, study: -14, home: 8, leisure: 8, beach: 10 },
    warmth: 1.5,
    work: 0.65,
    gait: 2,
    says: [' On verra.', ' Rien ne presse, non ?', ' Je comptais justement m’y mettre.'],
  },
  brave: {
    name: 'courageux·se',
    desc: 'Court vers l’incendie. Les siens ont cessé de lui demander d’arrêter.',
    from: { agr: 0.3, hon: 0.8, amb: 0.5 },
    acts: { work: 4, crime: -25, shelter: -20 },
    warmth: 1.5,
    work: 1.1,
    gait: 1,
    says: [' Il fallait bien que quelqu’un le fasse.', ' On ne va pas rester plantés là.', ' La peur, ça se range.'],
  },
  dreamer: {
    name: 'rêveur·se',
    desc: 'Écrit un roman depuis onze ans. Le premier chapitre avance bien.',
    from: { con: -0.6, soc: -0.3, hon: 0.5, amb: 0.3 },
    acts: { leisure: 10, work: -6, wander: 10 },
    warmth: 1,
    work: 0.85,
    gait: 2,
    says: [
      ' Vous avez vu la lumière, ce matin ?',
      ' Je devrais écrire ça quelque part.',
      ' Pardon, je pensais à autre chose.',
    ],
  },
  plain: {
    name: 'équilibré·e',
    desc: 'Une personne sans excès. On en manque.',
    from: {},
    acts: {},
    warmth: 0,
    work: 1,
    gait: 0,
    says: [''],
  },
} as const satisfies Record<string, Humour>;
export type HumourId = keyof typeof HUMOURS;
export const HUMOUR_IDS = Object.keys(HUMOURS) as HumourId[];
export const humourDef = (k: HumourId): Humour => HUMOURS[k];

/** Order in which the traits are laid out below. */
const TRAITS: Trait[] = ['amb', 'soc', 'hon', 'agr', 'con', 'cha'];
/** Averages and spreads of the traits in a town. */
const NORM: Record<Trait, [number, number]> = {
  amb: [48, 20],
  soc: [52, 20],
  hon: [62, 20],
  agr: [34, 18],
  con: [55, 18],
  cha: [50, 20],
};
/** The traits each character is recognised by, laid out once and flat: this is asked thousands of times a day. */
const SIGNS = HUMOUR_IDS.map((k) => {
  const by = (Object.entries(humourDef(k).from) as [Trait, number][]).map(([t, v]) => ({
    t: TRAITS.indexOf(t),
    v,
  }));
  return { k, by, norm: Math.sqrt(by.reduce((n, q) => n + q.v * q.v, 0)) };
}).filter((q) => q.norm);
/** How far each trait of the person being looked at stands from the average. */
const far = new Float64Array(TRAITS.length);
/** What others make of somebody. `id` settles what traits do not: one person in thirty sees the world their own way. */
export function humourOf(id: number, tr: Record<Trait, number>): HumourId {
  if ((id * 2654435761) % 4294967296 < 4294967296 / 30) return 'mad';
  let best: HumourId = 'plain',
    top = 0.95;
  far[0] = (tr.amb - NORM.amb[0]) / NORM.amb[1];
  far[1] = (tr.soc - NORM.soc[0]) / NORM.soc[1];
  far[2] = (tr.hon - NORM.hon[0]) / NORM.hon[1];
  far[3] = (tr.agr - NORM.agr[0]) / NORM.agr[1];
  far[4] = (tr.con - NORM.con[0]) / NORM.con[1];
  far[5] = (tr.cha - NORM.cha[0]) / NORM.cha[1];
  for (let i = 0; i < SIGNS.length; i++) {
    const { k, by, norm } = SIGNS[i];
    let s = 0;
    for (let j = 0; j < by.length; j++) s += far[by[j].t] * by[j].v;
    s /= norm;
    if (s > top) {
      top = s;
      best = k;
    }
  }
  return best;
}
