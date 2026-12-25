/** Beliefs in the town: invented currents, how tense they are, and what a mayor does about it. */

/** What the town does about the tension between beliefs. */
export const CREED_LINES = ['leave', 'talk', 'watch'] as const;
export type CreedLine = (typeof CREED_LINES)[number];
export const CREED_CHOICES: Record<CreedLine, { name: string; desc: string }> = {
  leave: {
    name: 'Ne pas s’en mêler',
    desc: 'Gratuit. Chacun prie, ou non, comme il l’entend. La colère aussi suit son cours.',
  },
  talk: {
    name: 'Faire dialoguer',
    desc: 'Repas communs, écoles ouvertes, médiateurs : la tension retombe lentement, chez tous.',
  },
  watch: {
    name: 'Surveiller les plus durs',
    desc: 'La police écoute et déjoue la plupart des projets. Les fidèles se sentent visés.',
  },
};
/** Daily cost of the dialogue, for each hundred inhabitants. */
export const TALKS = 26;
/** Tension from 0 to 100: from HOT on, quarrels at the door of a temple; from BLIND on, a few want blood. */
export const HOT = 52,
  BLIND = 80;
export const tensionName = (h: number) =>
  h < 20 ? 'Paisible' : h < 38 ? 'Vigilant' : h < HOT ? 'Crispé' : h < BLIND ? 'Radicalisé' : 'Prêt au pire';
/** Look of the place of worship of each current: spire, stacked roofs, round temple, domes, white sails. */
export const HOUSE_OF = [0, 1, 2, 0, 3, 4] as const;

export interface CreedDTO {
  line: CreedLine;
  /** How much belief weighs in the life of the town, 0 to 100. */
  spirit: number;
  /** For each current, in the order of FAITHS: tension, and whether it has a place of its own. */
  l: { h: number; t: boolean }[];
}
