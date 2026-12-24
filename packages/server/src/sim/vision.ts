/**
 * The direction a mayor gives to a city, reviewed every two years. The built-in reasoning below always works. When a
 * language model is plugged in (see advisor.ts), it may choose in its place, from outside, like a player would: the
 * simulation only ever sees one of seven words, and a sentence to display.
 */
import { DAYS_PER_YEAR, mindOf, VISION_KEYS, type VisionId } from '@mandat/shared';
import { scoreOf } from './finance.ts';
import { clamp } from './rng.ts';
import { might } from './war.ts';
import type { City, Persona, World } from './world.ts';

/** How long a direction holds before it is reviewed. */
export const REVIEW = DAYS_PER_YEAR * 2;
const SPEECH: Record<VisionId, string[]> = {
  grow: [
    'On ne refuse personne ici : on construit.',
    'Une ville qui n’ouvre plus de chantier est une ville qui ferme.',
  ],
  green: ['Je veux que nos enfants sachent quel goût a l’air.', 'Moins de cheminées, plus de racines.'],
  care: ['Une ville se juge à la façon dont elle soigne.', 'D’abord les écoles et les médecins. Le reste suivra.'],
  order: ['On doit pouvoir rentrer à pied le soir.', 'La rue appartient à ceux qui y vivent.'],
  trade: ['Ouvrez les routes, le reste viendra tout seul.', 'Chaque boutique qui ouvre est une victoire.'],
  arms: ['La paix se garde avec des sentinelles.', 'Plus personne ne nous parlera sur ce ton.'],
  save: ['On ne dépense plus l’argent qu’on n’a pas.', 'Deux années de sagesse, puis on reparlera de rêves.'],
};
/** What this mayor would answer to this situation: the worst problem, seen through convictions. */
export function weigh(w: World, c: City, p: Persona = c.persona): Record<VisionId, number> {
  const foes = w.cities.filter((o) => o.founded && o !== c && !c.allies.includes(o.id)),
    fear = Math.max(0, ...foes.map((o) => (might(w, o.id) - might(w, c.id)) * 0.8 + c.rancor[o.id] * 0.3));
  return {
    grow: 26 + Math.max(0, c.demand[0]) * 0.35 + c.homeless * 1.5 - p.eco * 0.1,
    green: c.pollution * 1.1 + (60 - c.river) * 0.25 + p.eco * 0.4,
    care: (100 - (c.cover.health ?? 0)) * 0.25 + (60 - c.mood) * 0.9 + p.social * 0.35,
    order: c.crime * 1.1 + c.gangs.length * 6 + p.security * 0.3,
    trade: (c.adults ? 100 * (1 - c.employed / Math.max(1, c.adults - c.seniors)) : 0) * 1.2 + p.liberty * 0.3 + 8,
    arms: fear + p.security * 0.25 - p.social * 0.1,
    save: (50 - scoreOf(w, c)) * 1.4,
  };
}
export function declare(w: World, c: City, k: VisionId, speech: string, ai: boolean) {
  const same = c.vision.k === k && c.vision.speech;
  c.vision = { k, speech, since: w.day, ai };
  if (!same)
    w.say(c.id, 'politics', `${c.mayorName}, maire de ${c.name} : « ${speech} »`, { who: c.mayorAgent || undefined });
}
export function visionDaily(w: World, c: City) {
  if (c.player || c.pop < 60 || (c.vision.speech && w.day - c.vision.since < REVIEW)) return;
  const l = weigh(w, c),
    k = VISION_KEYS.reduce((a, b) => (l[b] > l[a] ? b : a));
  declare(w, c, k, w.rng.pick(SPEECH[k]), false);
}
/** Convictions of a mayor, leaning towards the direction chosen: this is all the governor sees of it. */
export function steered(c: City): Persona {
  const p = c.persona,
    k = c.vision.speech ? c.vision.k : '',
    lean = (v: number, d: number) => clamp(v + d, -100, 100);
  switch (k) {
    case 'green':
      return { ...p, eco: lean(p.eco, 30) };
    case 'care':
      return { ...p, social: lean(p.social, 28), security: lean(p.security, -8) };
    case 'order':
      return { ...p, security: lean(p.security, 26) };
    case 'trade':
      return { ...p, liberty: lean(p.liberty, 22), eco: lean(p.eco, -10) };
    case 'arms':
      return { ...p, security: lean(p.security, 34), social: lean(p.social, -12) };
    default:
      return p;
  }
}
/** Money kept aside by a mayor following that direction. */
export const caution = (c: City) =>
  (c.vision.k === 'save' ? 5000 : c.vision.k === 'grow' ? 900 : 1500) * mindOf(c.mind).save;
