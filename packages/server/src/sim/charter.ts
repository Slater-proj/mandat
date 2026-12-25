/**
 * The charter of a town: a handful of rules above ordinances. Each mandate may change one of them, and every one takes
 * with one hand what it gives with the other. A democracy has to convince its council or its people, a hard regime
 * signs alone and lives with the anger. What articles do is read everywhere through levers.ts.
 */
import {
  ADULT,
  type ArticleId,
  type Assent,
  articleOf,
  CHARTER_FROM,
  type CharterDTO,
  DAYS_PER_YEAR,
  DECREE_FROM,
  FAITHS,
  GRACE,
  HELD_COST,
  LEAN,
  POLICIES,
  POLL_COST,
  REVISION,
  rivals,
  type Theme,
  type Tone,
  type Vec,
} from '@mandat/shared';
import { quorum, seatsFor, VILLAGE } from './council.ts';
import { openCrisis, rel } from './crises.ts';
import { mainFaith, tale } from './heritage.ts';
import { has } from './levers.ts';
import { align, remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { shift } from './views.ts';
import type { Agent, City, Player, World } from './world.ts';

/** Days the losing side leaves before going to court. */
const SUIT = 4;
/** The first days of a mandate: people are still willing to listen. */
const fresh = (w: World, c: City) => c.charter.since >= 0 && w.day - c.charter.since < GRACE;
/** What changing this article asks people to accept: the new text, minus whatever it replaces. */
function stake(c: City, id: ArticleId, on: boolean): Vec {
  const v: Record<string, number> = { ...articleOf(id).vec };
  if (!on) for (const k in v) v[k] = -v[k];
  else
    for (const r of rivals(
      c.charter.articles.map((q) => q.id),
      id,
    )) {
      const old = articleOf(r).vec as Record<string, number>;
      for (const k in old) v[k] = (v[k] ?? 0) - old[k];
    }
  return v as Vec;
}
/** A rule one grew up with is harder to give up, year after year. */
function habit(w: World, c: City, id: ArticleId, on: boolean): number {
  const have = c.charter.articles,
    out = on
      ? rivals(
          have.map((q) => q.id),
          id,
        )
      : [id];
  let v = 0;
  for (const q of have) if (out.includes(q.id)) v += Math.min(10, ((w.day - q.day) / DAYS_PER_YEAR) * 1.5);
  return v;
}
/** Credit of the mayor in this vote: what the speech left, the first days of a mandate, and the weight of habit. */
const credit = (w: World, c: City, id: ArticleId, on: boolean) =>
  c.charter.glow + (fresh(w, c) ? 6 : 0) - habit(w, c, id, on);
/** Would this person sign? The mayor counts for less than in the council: one votes on a rule, not on a face. */
const signs = (a: Agent, v: Vec, extra: number) => align(a, v) * 0.8 + (a.trust - 50) * 0.22 + extra * 0.7 - 2 > 0;

/** Expected result of a change: votes of the council, and share of adults in favour, in percent. */
export function outcome(w: World, c: City, id: ArticleId, on: boolean): [council: number, people: number] {
  const v = stake(c, id, on),
    extra = credit(w, c, id, on);
  let yes = 0,
    all = 0;
  for (const a of w.people(c.id)) {
    if (w.age(a) < ADULT) continue;
    all++;
    if (signs(a, v, extra)) yes++;
  }
  return [c.council.length ? seatsFor(w, c, v, 1, extra) : 0, all ? Math.round((100 * yes) / all) : 0];
}
/** Asking everybody is free while a show of hands will do. */
export const pollCost = (c: City) => (c.pop < VILLAGE ? 0 : Math.round(c.pop * POLL_COST));
export const mayDecree = (w: World, c: City) =>
  w.divine || ((c.rule >= DECREE_FROM || c.policies.includes('oneParty')) && !has(c, 'people'));

/** Adopts or repeals one article. The first of the mandate is a right; the next ones cost political capital. */
export function amend(w: World, c: City, id: ArticleId, on: boolean, way: Assent, p?: Player): Result {
  const h = c.charter,
    d = articleOf(id),
    god = w.divine;
  if (c.pop < d.from && on && !god) return no(`La question se posera à partir de ${d.from} habitants`);
  if (h.since < 0 && !god) return no(`Une charte s’écrit à partir de ${CHARTER_FROM} habitants`);
  if (on === has(c, id)) return no(on ? 'Déjà dans la charte' : 'Cet article n’est pas dans la charte');
  if (h.wait > w.day && !god) return no(`Le sujet est clos pour ${h.wait - w.day} jours`);
  const more = !h.right && !god;
  if (more) {
    if (h.next > w.day) return no(`Une révision de plus sera possible dans ${h.next - w.day} jours`);
    if (c.trust < REVISION.need)
      return no(`Il faut ${REVISION.need} % de confiance pour toucher à la charte une fois de plus`);
  }
  if (way === 'decree' && !mayDecree(w, c)) return no('Seul un pouvoir fort signe sans vote');
  if (way === 'council' && !c.council.length && !god) return no('Pas encore de conseil : demandez aux habitants');
  const price = way === 'people' && !god ? pollCost(c) : 0;
  if (price && c.money < price) return no(`Consulter tout le monde coûte ${price.toLocaleString('fr-FR')} €`);
  c.money -= price;
  const v = stake(c, id, on),
    extra = credit(w, c, id, on);
  let text = '',
    pass = true;
  if (way === 'council' && !god) {
    const n = seatsFor(w, c, v, 1, extra);
    text = `${n} voix pour, ${c.council.length - n} contre`;
    pass = n >= quorum(c);
  } else if (way === 'people' && !god) {
    let yes = 0,
      all = 0;
    for (const a of w.people(c.id))
      if (w.age(a) >= ADULT && !a.jail && w.rng.chance(0.62)) {
        all++;
        if (signs(a, v, extra)) yes++;
      }
    text = `${all ? Math.round((100 * yes) / all) : 0} % de oui`;
    pass = yes * 2 > all;
  }
  if (more) spend(w, c, p);
  if (!pass) {
    h.wait = w.day + 6;
    c.boost -= 1.5;
    for (const a of w.people(c.id)) a.trust = clamp(a.trust - 1);
    w.say(c.id, 'politics', `${c.name} dit non : « ${d.name} » ${on ? 'n’entre pas dans' : 'reste dans'} la charte`, {
      big: true,
    });
    return no(`Refusé : ${text}. On en reparlera dans six jours.`);
  }
  if (!more) h.right = false;
  enact(w, c, id, on, way);
  return ok(`« ${d.name} » ${on ? 'entre dans' : 'quitte'} la charte${text ? ` : ${text}` : ''}`, price);
}
/** Touching the rules twice in the same mandate looks like playing with them. */
function spend(w: World, c: City, p?: Player) {
  c.charter.next = w.day + REVISION.wait;
  for (const a of w.people(c.id)) a.trust = clamp(a.trust - REVISION.trust);
  for (const s of c.council) s.fav = Math.max(-20, s.fav - REVISION.favour);
  if (p) p.reputation = clamp(p.reputation - REVISION.reputation);
}
/** Writes the change down, and lets everybody feel it. */
function enact(w: World, c: City, id: ArticleId, on: boolean, way: Assent) {
  const h = c.charter,
    d = articleOf(id),
    v = stake(c, id, on);
  if (on) {
    const gone = rivals(
      h.articles.map((q) => q.id),
      id,
    );
    h.articles = h.articles.filter((q) => !gone.includes(q.id));
    h.articles.push({ id, day: w.day, by: c.mayorName, way });
    if (id === 'creed') h.creed = mainFaith(w, c);
    c.policies = c.policies.filter((q) => !d.bars?.includes(q));
    if (d.holds && !c.policies.includes(d.holds)) c.policies.push(d.holds);
    h.suit = { id, day: w.day + SUIT };
  } else {
    h.articles = h.articles.filter((q) => q.id !== id);
    if (h.suit?.id === id) h.suit = null;
  }
  if (!has(c, 'creed')) h.creed = 0;
  // Imposed, the same text hurts twice as much, and is remembered.
  const forced = way === 'decree' && !w.divine;
  let against = 0,
    all = 0;
  for (const a of w.people(c.id)) {
    if (w.age(a) < ADULT) continue;
    const u = align(a, v);
    all++;
    if (u < -4) against++;
    a.trust = clamp(a.trust + clamp(u * 0.09, -5, 3.5) * (forced && u < 0 ? 2 : 1) - (forced ? 1 : 0));
    if (Math.abs(u) < 24) continue;
    remember(w, a, `${on ? 'Charte' : 'Retiré de la charte'} : « ${d.name} »`, clamp(u * 0.3, -14, 12));
    // Who is hurt holds on to what they believe.
    if (u < 0) shift(a, strongest(v), -Math.sign(v[AXIS[strongest(v)]] ?? 0) * 1.5);
  }
  const share = against / Math.max(1, all);
  if (forced) {
    c.dissent = clamp(c.dissent + 4 + 14 * share);
    for (const s of c.council) {
      const a = w.agents.get(s.id);
      if (a) a.trust = clamp(a.trust - 8);
    }
    for (const o of w.cities) if (o !== c && o.founded && o.rule < DECREE_FROM) rel(w, c, o.id, -2);
  }
  const what = id === 'creed' && on && h.creed ? `« ${d.name} » (${FAITHS[h.creed].toLowerCase()})` : `« ${d.name} »`;
  w.say(
    c.id,
    'politics',
    on
      ? `${c.name} change sa charte${forced ? ' par décret' : way === 'people' ? ', par le vote des habitants' : ''} : ${what}`
      : `${c.name} retire de sa charte : ${what}`,
    { big: true, x: c.x, y: c.y },
  );
  tale(
    w,
    c,
    on ? `Sous ${c.mayorName}, la charte s’enrichit : ${what}` : `Sous ${c.mayorName}, la charte perd ${what}`,
  );
}
const AXIS = ['eco', 'security', 'social', 'tradition', 'liberty'] as const;
const strongest = (v: Vec) => AXIS.reduce((b, k, i) => (Math.abs(v[k] ?? 0) > Math.abs(v[AXIS[b]] ?? 0) ? i : b), 0);

// --- Every day -----------------------------------------------------------------------------------------------------
/** A mandate opens: a right to amend, and a square that waits for a speech. */
export function mandateBegins(w: World, c: City, same: boolean) {
  const h = c.charter;
  h.right = true;
  h.spoke = false;
  h.out = false;
  h.wait = h.next = 0;
  h.glow = 0;
  if (h.since >= 0) h.since = w.day;
  // Nobody keeps the word of somebody else.
  if (!same) h.vow = null;
  if (h.speech && h.speech.heard < 4) h.speech = null;
}
export function charterDaily(w: World, c: City) {
  const h = c.charter;
  if (h.since < 0) {
    if (c.pop < CHARTER_FROM) return;
    h.since = w.day;
    w.say(c.id, 'politics', `${c.name} compte ${c.pop} habitants : le temps est venu d’écrire une charte`, {
      big: c.player > 0,
    });
  }
  h.glow = Math.abs(h.glow) < 0.3 ? 0 : Math.round(h.glow * 92) / 100;
  if (!h.articles.length) return;
  if (h.suit && h.suit.day <= w.day) contest(w, c, h.suit.id);
  // What the law says ends up seeming obvious, a little every year.
  const v: Record<string, number> = {};
  for (const q of h.articles) {
    const d = articleOf(q.id).vec as Record<string, number>;
    for (const k in d) v[k] = (v[k] ?? 0) + d[k];
  }
  for (const a of w.people(c.id))
    if ((a.id + w.day) % DAYS_PER_YEAR === 0)
      for (let i = 0; i < AXIS.length; i++) {
        const x = v[AXIS[i]] ?? 0;
        if (x) shift(a, i, clamp(x / 60, -1.5, 1.5));
      }
}
/** Those who lost may take the matter to court, when they are many enough. */
function contest(w: World, c: City, id: ArticleId) {
  c.charter.suit = null;
  if (!has(c, id) || c.rule >= 80 || c.policies.includes('oneParty')) return;
  const v = articleOf(id).vec;
  let against = 0,
    all = 0;
  for (const a of w.people(c.id))
    if (w.age(a) >= ADULT) {
      all++;
      if (align(a, v) < -4) against++;
    }
  if (against > all * 0.52) openCrisis(w, c, 'charter', { id, name: articleOf(id).name });
}
/** Takes an article out without a vote: a court, a revolution or a putsch decided. */
export function strike(w: World, c: City, id: ArticleId) {
  const h = c.charter;
  if (!has(c, id)) return;
  h.articles = h.articles.filter((q) => q.id !== id);
  if (id === 'creed') h.creed = 0;
  if (h.suit?.id === id) h.suit = null;
  tale(w, c, `« ${articleOf(id).name} » disparaît de la charte`);
}
/** The street threw the regime out: whatever leaned on authority goes with it. */
export function liberate(w: World, c: City) {
  for (const q of [...c.charter.articles]) {
    const d = articleOf(q.id);
    if (d.lean > 4 || (d.holds && (LEAN[d.holds] ?? 0) > 4)) strike(w, c, q.id);
  }
}
/** Generals suspend whatever forbids them to rule. */
export function suspend(w: World, c: City, law: string) {
  for (const q of [...c.charter.articles]) if (articleOf(q.id).bars?.includes(law)) strike(w, c, q.id);
}
/** Opinion of one citizen on the whole charter, in the same unit as ordinances. */
export function affinity(c: City, a: Agent): number {
  let s = 0;
  for (const q of c.charter.articles) s += align(a, articleOf(q.id).vec);
  return s;
}
/** What the religious articles do to the mood of somebody. */
export function solace(c: City, a: Agent): number {
  if (has(c, 'secular')) return a.faith && a.devotion > 45 ? -Math.min(3, (a.devotion - 45) * 0.07) : 0;
  if (!c.charter.creed) return 0;
  return a.faith === c.charter.creed ? Math.min(2.2, a.devotion * 0.026) : -2;
}

// --- What the town hall shows --------------------------------------------------------------------------------------
type Desk = NonNullable<CharterDTO['desk']>;
interface Sight {
  key: string;
  liked: CharterDTO['liked'];
  votes?: Desk['votes'];
  ear?: Pick<Desk, 'vows' | 'likes' | 'tones'>;
}
/** Figures of the day: display only, recomputed after a reload, never read by the simulation. */
const seen = new WeakMap<City, Sight>();
export function charterDTO(
  w: World,
  c: City,
  own: boolean,
  all: readonly ArticleId[],
  ear: () => { vows: [string, boolean][]; likes: Partial<Record<Theme, number>>; tones: Partial<Record<Tone, number>> },
): CharterDTO {
  const h = c.charter,
    key = `${w.day}|${h.articles.map((q) => q.id).join()}|${h.glow}|${h.since}|${c.mandate}|${c.council.reduce((n, q) => n * 31 + q.id + q.fav, 0)}`;
  let s = seen.get(c);
  if (!s || s.key !== key) {
    s = { key, liked: {} };
    for (const q of h.articles) {
      let yes = 0,
        n = 0;
      for (const a of w.people(c.id))
        if (w.age(a) >= ADULT) {
          n++;
          if (align(a, articleOf(q.id).vec) > 0) yes++;
        }
      s.liked[q.id] = n ? Math.round((100 * yes) / n) : 0;
    }
    seen.set(c, s);
  }
  const speak = h.since >= 0 && !h.spoke ? Math.max(0, h.since + GRACE - w.day) : 0;
  if (own && c.pop) {
    s.votes ??= Object.fromEntries(all.map((k) => [k, outcome(w, c, k, !has(c, k))])) as Desk['votes'];
    if (speak) s.ear ??= ear();
  }
  return {
    articles: h.articles,
    liked: s.liked,
    creed: h.creed,
    speech: h.speech,
    vow: h.vow && { p: h.vow.p, due: h.vow.due },
    ...(own
      ? {
          desk: {
            open: h.since >= 0,
            right: h.right,
            wait: Math.max(0, h.wait - w.day, h.right ? 0 : h.next - w.day),
            speak,
            glow: Math.round(h.glow),
            votes: s.votes ?? {},
            seats: c.council.length,
            need: quorum(c),
            poll: pollCost(c),
            decree: mayDecree(w, c),
            vows: s.ear?.vows ?? [],
            likes: s.ear?.likes ?? {},
            tones: s.ear?.tones ?? {},
          },
        }
      : {}),
  };
}
/** Daily cost of an ordinance, once the charter has made it routine. */
export const lawCost = (id: string, held: boolean) => POLICIES[id].perCap * (held ? HELD_COST : 1);
