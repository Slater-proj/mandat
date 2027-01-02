/**
 * Winning somebody over, one conversation at a time. What counts is what is said, to whom, and whether it is true: a need
 * answered moves people, a fact they can check moves them more, a lie or an insult is remembered, and a promise already
 * heard has to be kept. No dice: the same words to the same person on the same day do the same thing.
 */
import { PROMISES } from '@mandat/shared';
import { understand } from './corpus.ts';
import { align, household, remember } from './people.ts';
import { KEPT, personal } from './politics.ts';
import { clamp } from './rng.ts';
import type { Agent, City, Player, World } from './world.ts';

export interface Sway {
  /** Change of trust. */
  v: number;
  /** What they answer to it, or '' for an ordinary conversation. */
  text: string;
}
/** Talks that can change a mind in one day: many more while voters are being courted. */
const DAILY = 6,
  CAMPAIGN = 14;
/** How the memory of a promise, of a good and of a bad moment starts. Read again by `leaning` and by the next talk. */
const vowed = (what: string) => `On m’a promis : ${what}`,
  won = (who: string) => `S’est laissé convaincre par ${who}`,
  hurt = (who: string) => `S’est fait insulter par ${who}`,
  VOW = vowed(''),
  WON = won('');
/** Days after which a promise should show. */
const PATIENCE = 14;
/** The same subjects in English, by their plainest words. */
const ENGLISH: [string, RegExp][] = [
  ['lowTaxes', /\btax/],
  ['healthcare', /\b(doctor|hospital|clinic|health)/],
  ['schooling', /\b(school|teacher|nurser)/],
  ['safety', /\b(police|safe|crime|gang|thie)/],
  ['transport', /\b(bus|buses|tram|metro|traffic|bike)/],
  ['greenCity', /\b(park|tree|pollution|green|clean air)/],
  ['employment', /\b(job|work|factor|unemploy)/],
  ['housing', /\b(hous|home|flat|rent|homeless)/],
  ['culture', /\b(culture|sport|stadium|librar|theatre|cinema)/],
  ['cleanHands', /\b(corrupt|honest|mafia|transparen)/],
  ['budget', /\b(budget|debt|savings)/],
];
/** Sentences offered to whoever does not know what to say. The reader of `corpus.ts` understands each of them. */
export const PITCHES: Record<string, string> = {
  lowTaxes: 'Je vais baisser les impôts',
  healthcare: 'Je vais ouvrir un centre de soins près de chez vous',
  schooling: 'Je vais construire une école',
  safety: 'Je vais mettre plus de policiers dans les rues',
  transport: 'Je vais ajouter des bus',
  greenCity: 'Je vais planter des arbres et ouvrir un parc',
  employment: 'Je vais créer des emplois',
  housing: 'Je vais construire des logements',
  culture: 'Je vais ouvrir un cinéma et un stade',
  cleanHands: 'Je vais lutter contre la corruption',
  roots: 'Je vais protéger nos traditions',
  budget: 'Je vais rembourser la dette de la ville',
};
/** What this very person would most like to hear. */
export const pitches = (w: World, a: Agent): string[] =>
  Object.entries(PITCHES)
    .map(([k, t]) => [personal(w, w.cities[a.city], a, k) + align(a, PROMISES[k].vec) * 0.3, t] as const)
    .sort((x, y) => y[0] - x[0])
    .slice(0, 2)
    .filter(([v]) => v > 3)
    .map(([, t]) => t);
const pick = (a: Agent, day: number, l: string[]) => l[(a.id * 31 + day) % l.length];
/** Already done, says the sentence, rather than some day. */
const PAST =
  /\b(j ai|j avais|nous avons|on a|a deja|ai deja|deja|grace a (moi|nous)|i have|i ve|we have|we ve|already)\b/;
/** Something still to come. */
const FUTURE = /\b(je vais|j irai|nous allons|on va|je promets|promis|promesse|i will|i ll|we will|we ll|promise)\b/;
/** A question asks, it does not argue. */
const ASKS =
  /\?|^(que|qui|quoi|comment|pourquoi|quand|ou|quel|quelle|quels|quelles|est ce|what|who|why|how|when|where|do|does|is|are)\b/;

/** What these words do to this person, without touching anything. */
export function weigh(
  w: World,
  c: City,
  a: Agent,
  plain: string,
  raw: string,
  english: boolean,
): Sway & { theme: string; vow: boolean } {
  const none = { v: 1, text: '', theme: '', vow: false };
  if (ASKS.test(plain) || raw.includes('?')) return none;
  const m = english
      ? {
          theme: ENGLISH.find(([, r]) => r.test(plain))?.[0] ?? '',
          side: /\b(no|less|stop|close|never)\b/.test(plain) ? -1 : 1,
          p: 1,
        }
      : understand(raw),
    day = w.day;
  if (m.theme === 'empathy' && m.p > 0.5)
    return {
      ...none,
      v: a.mood < 45 ? 5 : 2,
      text: pick(a, day, [
        'Merci de m’écouter. Ça change.',
        'C’est rare, quelqu’un qui prend le temps.',
        'Ça fait du bien de le dire à quelqu’un.',
      ]),
    };
  const d = PROMISES[m.theme];
  if (!d || m.p < 0.45) return none;
  const theme = m.theme,
    name = d.name.toLowerCase(),
    need = clamp(personal(w, c, a, theme), -14, 26),
    taste = align(a, d.vec),
    done = KEPT[theme](c);
  if (m.side < 0)
    return {
      v: clamp(-need * 0.3 - taste * 0.14, -9, 7),
      text:
        need + taste * 0.4 > 4
          ? pick(a, day, [
              'Alors on n’a plus rien à se dire.',
              'C’est justement ce qui me manque. Et vous le retirez ?',
              'Vous venez de perdre une voix.',
            ])
          : pick(a, day, ['Enfin quelqu’un qui le dit.', 'Je ne vous contredirai pas.', 'Au moins, c’est franc.']),
      theme: '',
      vow: false,
    };
  const heard = a.mem.find((q) => q.t === vowed(name));
  // Nobody is won over by the promise of what they already have.
  if (done && !heard && FUTURE.test(plain))
    return {
      ...none,
      v: clamp(1 + taste * 0.03, 0, 2),
      text: pick(a, day, ['C’est déjà le cas. Ne changez rien.', 'Vous le faites déjà. Et le reste ?']),
    };
  if (done)
    return {
      v: clamp((heard ? 7 : 4) + need * 0.1 + taste * 0.06, 1, 12),
      text: heard
        ? 'Vous me l’aviez promis, et c’est fait. Je le dirai autour de moi.'
        : pick(a, day, [
            'C’est vrai, ça se voit. Il faut le reconnaître.',
            'Oui, là-dessus, rien à dire.',
            'Je l’ai remarqué. Continuez.',
          ]),
      theme,
      vow: false,
    };
  // Whoever looks out of the window knows.
  if (PAST.test(plain))
    return {
      v: -7 - Math.max(0, need) * 0.15,
      text: pick(a, day, [
        'Vous plaisantez ? Regardez autour de vous.',
        'Pas dans ma rue, en tout cas.',
        'Ne me prenez pas pour un idiot. Ce n’est pas vrai.',
      ]),
      theme: '',
      vow: false,
    };
  if (heard)
    return day - heard.d < PATIENCE
      ? { ...none, v: 0, text: 'Vous me l’avez déjà dit. Maintenant, faites-le.' }
      : { ...none, v: -6, text: `Vous m’aviez promis « ${name} ». J’attends toujours.` };
  // Too many scandals, and words are only words.
  const faith = clamp(0.35 + a.trust / 90 - c.scandals * 0.15, 0.2, 1.2),
    v = clamp((1.5 + Math.max(0, need) * 0.38 + taste * 0.13) * faith, -5, 10);
  return {
    v,
    text:
      v > 5
        ? pick(a, day, [
            'Voilà ce que je voulais entendre. Je vous prends au mot.',
            'Si vous faites ça, vous avez ma voix.',
            'C’est exactement ce qu’il nous faut.',
          ])
        : v > 1.5
          ? pick(a, day, [
              'Ça me parle. J’attends de voir.',
              'Pourquoi pas. Montrez-moi.',
              'D’accord. Mais je m’en souviendrai.',
            ])
          : faith < 0.6
            ? 'Des promesses, j’en ai plein mes tiroirs.'
            : pick(a, day, [
                'Ce n’est pas mon souci.',
                'Tant mieux pour ceux que ça concerne.',
                'Franchement ? Ça m’est égal.',
              ]),
    theme,
    vow: v > 1.5,
  };
}
const plainOf = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9%?]+/g, ' ')
    .trim();
/** Says it, and lives with it. `insult`: the words were meant to hurt. */
export function speak(w: World, p: Player, id: number, raw = '', insult = false, english = false): Sway {
  const a = w.agents.get(id),
    none: Sway = { v: 0, text: '' };
  if (!a) return none;
  const c = w.cities[a.city],
    boss = c.player === p.id,
    runs = c.candidates.some((k) => k.player === p.id),
    move = (v: number) => {
      if (boss) a.trust = clamp(a.trust + v);
      else if (p.city < 0 && p.home === a.city) p.anchor[a.city] = clamp(p.anchor[a.city] + clamp(v * 0.07, -1.5, 0.6));
      // A family talks it over at supper, friends hear about it later.
      for (const f of household(w, a)) if (f !== a && boss) f.trust = clamp(f.trust + v * 0.4);
      if (boss)
        for (const [f, k] of a.friends) {
          const o = w.agents.get(f);
          if (o && o.city === c.id && k > 25) o.trust = clamp(o.trust + v * 0.12);
        }
    };
  if (insult) {
    // No daily limit on what one regrets.
    const v = -(9 + a.tr.agr * 0.08);
    move(v);
    a.mood = clamp(a.mood - 6);
    remember(w, a, hurt(p.name), -18);
    p.reputation = clamp(p.reputation - 0.4);
    return { v, text: '' };
  }
  if (p.cool.parler !== w.day) {
    p.cool.parler = w.day;
    p.cool.parlerN = 0;
  }
  if (p.cool.parlerN >= (runs ? CAMPAIGN : DAILY)) return none;
  // Mayors and candidates are listened to; a passer-by only has a chat.
  const { v, text, theme, vow } = weigh(w, c, a, plainOf(raw), raw, english);
  if (!boss && !runs && p.city >= 0) return none;
  const met = a.mem.some((m) => m.d === w.day && m.t.includes('en personne'));
  if (!text && met) return none;
  // One subject a day is enough to think about.
  // Said once: the clock of patience starts again.
  const old = v < 0 && a.mem.find((q) => q.t.startsWith(VOW) && text.startsWith('Vous m’aviez promis'));
  if (old) old.d = w.day;
  if (text && v > 0 && a.mem.some((m) => m.d === w.day && (m.t.startsWith(VOW) || m.t.startsWith(WON))))
    return { v: 0, text };
  p.cool.parlerN++;
  move(v);
  if (!met) remember(w, a, `A parlé à ${p.name} en personne`, text ? Math.round(v) : 4);
  if (vow) remember(w, a, vowed(PROMISES[theme].name.toLowerCase()), 3);
  if (v > 4) remember(w, a, won(p.name), Math.round(v));
  return { v, text };
}
/** How these talks weigh on the ballot, for the one who held them. */
export function leaning(a: Agent, name: string): number {
  let u = 0;
  for (const m of a.mem) {
    if (m.t === won(name)) u += 9;
    else if (m.t === hurt(name)) u -= 16;
  }
  return u;
}
