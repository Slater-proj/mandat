/** Where a mayor wants to take the city for the coming seasons, and what an adviser may propose. */
import type { Command } from './protocol.ts';

export const VISIONS = {
  grow: ['Bâtir', 'Loger tout le monde et grandir.'],
  green: ['Respirer', 'Moins de fumée, plus d’arbres.'],
  care: ['Prendre soin', 'Écoles, soins et loisirs d’abord.'],
  order: ['Tenir la rue', 'Police, tribunaux, et fin des gangs.'],
  trade: ['Commercer', 'Entreprises, marchés et routes ouvertes.'],
  arms: ['S’armer', 'Personne ne doit plus nous menacer.'],
  save: ['Redresser les comptes', 'Dépenser moins, rembourser, attendre.'],
} as const;
export type VisionId = keyof typeof VISIONS;
export const VISION_KEYS = Object.keys(VISIONS) as [VisionId, ...VisionId[]];
export interface VisionDTO {
  k: VisionId;
  /** What the mayor said that day. */
  speech: string;
  since: number;
  /** True when a language model chose, false for the built-in reasoning. */
  ai: boolean;
}
/** One proposal: a command the player may sign as it is, or only an idea. */
export interface IdeaDTO {
  title: string;
  why: string;
  cmd?: Extract<Command, { k: 'policy' | 'tax' }>;
}
export interface CounselDTO {
  ok: boolean;
  text: string;
  ideas: IdeaDTO[];
  /** A better answer is on its way. */
  wait?: boolean;
  /** Name of the model that answered, '' for the built-in adviser. */
  by: string;
}
