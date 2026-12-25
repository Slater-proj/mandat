/**
 * What NPC mayors do with the first days of a mandate: the speech their character would give, then the one rule they
 * want to leave behind. They go through apply() like anybody else: a shepherd asks, a conqueror signs, and a mayor whom
 * nobody would follow leaves the charter alone.
 */
import {
  ARTICLE_IDS,
  type ArticleId,
  type Assent,
  articleOf,
  cultureOf,
  GRACE,
  type MindId,
  mindOf,
  rivals,
  type Theme,
  type Tone,
  type Vec,
} from '@mandat/shared';
import { mayDecree, outcome, pollCost } from './charter.ts';
import { apply } from './commands.ts';
import { quorum } from './council.ts';
import { owed, revenue } from './finance.ts';
import { mainFaith } from './heritage.ts';
import { has } from './levers.ts';
import { ear } from './speech.ts';
import { steered } from './vision.ts';
import { atWar, unitsOf } from './war.ts';
import type { City, World } from './world.ts';

/** The tone that comes naturally, by way of thinking. */
const NATURAL: Record<MindId, Tone> = {
  builder: 'unite',
  merchant: 'unite',
  conqueror: 'firm',
  schemer: 'humble',
  shepherd: 'humble',
  miser: 'firm',
  hothead: 'dream',
  dreamer: 'dream',
};
const like = (p: object, v: Vec) => {
  let s = 0;
  for (const k in v) s += ((v as Record<string, number>)[k] * ((p as Record<string, number>)[k] ?? 0)) / 100;
  return s;
};
const best = <K extends string>(l: Record<K, number>): K =>
  (Object.keys(l) as K[]).reduce((a, b) => (l[b] > l[a] ? b : a));

/** Speaks as they are, corrected by what the town wants to hear: the abler the mayor, the better they listen. */
function speak(w: World, c: City) {
  const p = steered(c),
    e = ear(w, c),
    wit = p.skill / 100,
    tones = { ...e.tones },
    themes = { ...e.likes };
  for (const t in tones) tones[t as Tone] = tones[t as Tone] * wit + (NATURAL[c.mind] === t ? 26 : 0);
  const own: Record<Theme, number> = {
    nature: p.eco,
    order: p.security,
    care: p.social,
    roots: p.tradition,
    free: p.liberty,
    work: 14,
  };
  for (const t in themes) themes[t as Theme] = themes[t as Theme] * wit + own[t as Theme] * 0.8;
  // The scrupulous promise little, the ambitious what burns, the cunning what is already done.
  const burning = e.vows.slice(0, 4),
    vow =
      p.honest < 38
        ? (burning.find(([, done]) => done) ?? burning[0])
        : p.honest > 72 && c.money < 2000
          ? null
          : (burning.find(([, done]) => !done) ?? burning[0]);
  apply(w, c, { k: 'address', tone: best(tones), theme: best(themes), vow: vow?.[0] ?? '' });
}
/** What the moment says for or against each article, beyond convictions. */
function moment(w: World, c: City, id: ArticleId): number {
  const p = c.persona,
    day = revenue(c),
    rich = c.money > day * 4,
    empty = c.cap ? 1 - c.pop / c.cap : 0,
    war = !!atWar(w, c.id) || Math.max(0, ...c.rancor) > 45;
  switch (id) {
    case 'limit':
      return (p.honest - 55) * 0.3 - (c.trust < 55 && c.mandate > 1 ? 12 : 0);
    case 'long':
      return (c.mind === 'schemer' || c.mind === 'conqueror' ? 9 : 0) + (c.mind === 'builder' ? 6 : 0) - 4;
    case 'people':
      return Math.max(0, c.dissent - 25) * 0.4 + (c.mind === 'shepherd' ? 8 : 0) - (rich ? 0 : 5);
    case 'strong':
      return (c.mind === 'conqueror' || c.mind === 'hothead' ? 8 : 0) - Math.max(0, 34 - c.rule) * 0.8;
    case 'property':
      return (c.demand[0] > 25 ? 3 : 0) + (rich ? 2 : -6) + (c.mind === 'merchant' ? 6 : 0);
    case 'requisition':
      return Math.min(16, c.homeless * 1.2) + (rich ? -4 : 4);
    case 'golden':
      return (c.vision.k === 'save' ? 10 : 0) + (c.mind === 'miser' ? 14 : 0) - (c.money < day * 2 ? 20 : 0);
    case 'transit':
      return (c.traffic - 30) * 0.3 + (rich ? 6 : -30);
    case 'press':
      return (p.honest - 55) * 0.4 - c.dirt * 0.3;
    case 'asylum':
      return (empty - 0.08) * 70 - Math.min(14, c.homeless);
    case 'secular':
      return w.of(c.id, 'univ').length ? 5 : 0;
    case 'creed':
      return mainFaith(w, c) ? (c.cover.faith ?? 0) * 0.06 : -60;
    case 'levy':
      return (war ? 14 : -6) + (c.mind === 'conqueror' ? 6 : 0);
    case 'pro':
      return (rich ? 6 : -8) + (unitsOf(w, c.id).length > 5 ? 6 : -4);
    case 'peace':
      return (war ? -40 : 0) + (c.mind === 'shepherd' ? 12 : c.mind === 'conqueror' ? -40 : 0) - (c.heads ? 30 : 0);
    case 'green':
      return (c.pollution - 12) * 0.8;
    case 'hunt':
      return c.folk === 'herder' ? 8 : 0;
  }
}
/** How much a mayor wants to change this article: above zero, enough to put it to the vote. */
export function wish(w: World, c: City, id: ArticleId): number {
  const d = articleOf(id),
    p = steered(c),
    on = !has(c, id),
    own = (k: ArticleId) =>
      like(p, articleOf(k).vec) + like(cultureOf(c.folk).lean, articleOf(k).vec) * 0.7 + moment(w, c, k) * 0.8;
  if (!on) return -own(id) - 26;
  if (c.pop < d.from) return -99;
  // Giving up a rule of the same family has to be worth the trouble.
  const gone = rivals(
    c.charter.articles.map((q) => q.id),
    id,
  );
  // Nobody goes down in history by copying the town next door.
  const copies = w.cities.filter((q) => q.founded && q.id !== c.id && has(q, id)).length;
  return own(id) - (gone.length ? 12 + Math.max(0, ...gone.map(own)) : 0) - 12 - Math.min(16, copies * 8);
}
/** The way a mayor gets a rule through, or '' when nobody would follow. */
function way(w: World, c: City, id: ArticleId): Assent | '' {
  const [seats, people] = outcome(w, c, id, !has(c, id)),
    price = pollCost(c);
  if (c.council.length && seats >= quorum(c)) return 'council';
  if (people > 54 && c.money > price + 1500) return 'people';
  // Signing alone takes a hard regime, and somebody hard at its head.
  return mayDecree(w, c) && (c.rule > 58 || c.persona.security - c.persona.liberty > 30) ? 'decree' : '';
}
function legislate(w: World, c: City) {
  const l = ARTICLE_IDS.map((id): [ArticleId, number] => [
    id,
    wish(w, c, id) + w.rng.range(-1, 1) * (4 + mindOf(c.mind).whim * 30),
  ]).sort((a, b) => b[1] - a[1]);
  for (const [id, v] of l.slice(0, 3)) {
    if (v <= 0) return;
    const how = way(w, c, id);
    if (how) {
      apply(w, c, { k: 'charter', id, on: !has(c, id), how });
      return;
    }
  }
}
export function foundersDaily(w: World, c: City) {
  const h = c.charter,
    day = w.day - h.since;
  if (h.since < 0) return;
  if (!h.spoke && day > c.id % 3 && day < GRACE) return speak(w, c);
  // The free ride ends with the money.
  if (has(c, 'transit') && c.money < -3000 && owed(c) > 0 && h.wait <= w.day && (h.right || h.next <= w.day)) {
    const how = way(w, c, 'transit');
    if (how) apply(w, c, { k: 'charter', id: 'transit', on: false, how });
    return;
  }
  if (h.right && h.wait <= w.day && day > 4 && (day - 5) % 6 === c.id % 6) legislate(w, c);
}
