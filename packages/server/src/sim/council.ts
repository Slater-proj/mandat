/**
 * The municipal council: real inhabitants, elected by proportional vote, who have the last word on ordinances and on
 * heavy taxes. Each seat votes with its own convictions, its opinion of the mayor and the favours it received.
 */

import { ADULT, AXES, CLASH, GROUPS, type Lobby, POLICIES, TAX_FREE, type Vec } from '@mandat/shared';
import { talent } from './crafts.ts';
import { has, lever, sealed } from './levers.ts';
import { align, remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, City, Player, Seat, World } from './world.ts';

/** Below this, everyone knows everyone: the mayor simply asks around. */
export const VILLAGE = 90;
const size = (pop: number) => (pop < 250 ? 7 : pop < 700 ? 11 : 15);
const TALKS = 3;
/** Strand of opinion a citizen feels closest to. */
const strand = (a: Agent) => a.op.indexOf(Math.max(...a.op));
const eligible = (w: World, c: City, a: Agent) =>
  w.age(a) >= ADULT + 4 && !a.jail && !a.way && a.id !== c.mayorAgent && a.id !== c.deputy.agent;
const rate = (a: Agent) => a.tr.cha + a.tr.amb * 0.8 + a.edu * 8;

/** Elects a council: highest averages, so that small groups still get a voice. */
export function elect(w: World, c: City) {
  c.council = [];
  if (c.pop < VILLAGE || w.opts.council <= 0) return;
  const votes = [0, 0, 0, 0, 0],
    pool: Agent[][] = [[], [], [], [], []];
  for (const a of w.people(c.id)) {
    if (w.age(a) < ADULT) continue;
    votes[strand(a)]++;
    if (eligible(w, c, a)) pool[strand(a)].push(a);
  }
  for (const l of pool) l.sort((x, y) => rate(y) - rate(x) || x.id - y.id);
  const got = [0, 0, 0, 0, 0];
  for (let n = size(c.pop); n > 0; n--) {
    let k = -1,
      m = 0;
    for (let g = 0; g < 5; g++) {
      const v = votes[g] / (got[g] + 1);
      if (v > m && pool[g][got[g]]) {
        m = v;
        k = g;
      }
    }
    if (k < 0) break;
    const a = pool[k][got[k]++];
    c.council.push({ id: a.id, g: k, fav: 0 });
    remember(w, a, `Élu·e au conseil municipal (${GROUPS[k]})`, 16);
  }
}
export function councilDaily(w: World, c: City) {
  if (w.opts.council <= 0) {
    c.council = [];
    return;
  }
  if (!c.council.length) {
    if (c.pop >= VILLAGE * 1.1) {
      elect(w, c);
      if (c.council.length)
        w.say(c.id, 'politics', `${c.name} élit son premier conseil municipal : ${c.council.length} sièges`, {
          big: true,
        });
    }
    return;
  }
  for (const s of c.council) {
    s.fav = Math.round(s.fav * 96) / 100;
    const a = w.agents.get(s.id);
    if (a && a.city === c.id && !a.jail && a.id !== c.mayorAgent) continue;
    // The next on the same list takes the seat.
    let best: Agent | null = null;
    for (const q of w.people(c.id))
      if (strand(q) === s.g && eligible(w, c, q) && !c.council.some((k) => k.id === q.id))
        if (!best || rate(q) > rate(best)) best = q;
    if (best) {
      s.id = best.id;
      s.fav = 0;
    } else s.id = 0;
  }
  c.council = c.council.filter((s) => s.id);
}
/** Inclination of a seat towards a project: positive votes for. */
function lean(w: World, s: Seat, vec: Vec, sign: number, extra: number): number {
  const a = w.agents.get(s.id);
  if (!a) return -1;
  // Convictions first, then the line of the group, then how much one likes the mayor, compared with the street.
  return (
    align(a, vec) * sign * 0.8 +
    (vec[AXES[s.g]] ?? 0) * sign * 0.22 +
    (a.trust - Math.max(55, w.cities[a.city].trust)) * 0.45 +
    (w.cities[a.city].trust - 58) * 0.25 +
    s.fav +
    extra -
    2
  );
}
function count(w: World, c: City, vec: Vec, sign: number, extra = 0) {
  let n = 0;
  extra += mandate(c);
  for (const s of c.council) if (lean(w, s, vec, sign, extra) > 0) n++;
  return n;
}
/** Votes needed: more than half of them, or a third when the charter gives the mayor a free hand. */
export const quorum = (c: City) =>
  has(c, 'strong') ? Math.ceil(c.council.length / 3) : Math.floor(c.council.length / 2) + 1;
const passes = (c: City, n: number) => n >= quorum(c);
/** What the charter adds to the mood of the council: a lame duck convinces less. */
const mandate = (c: City) => lever(c, 'votes') - (has(c, 'limit') && c.mandate > 1 ? 4 : 0);
/** Votes in favour of a text that is no ordinance. */
export const seatsFor = (w: World, c: City, vec: Vec, sign: number, extra = 0) =>
  Math.min(c.council.length, count(w, c, vec, sign, extra + consulted(c)) + (talent(w, c, 'whip') ? 1 : 0));
/** Expected votes in favour of changing each ordinance. The council does not bluff. */
export const forecast = (w: World, c: City): Record<string, number> =>
  Object.fromEntries(
    Object.entries(POLICIES).map(([id, d]) => [
      id,
      c.policies.includes('oneParty')
        ? c.council.length
        : count(w, c, d.vec, c.policies.includes(id) ? -1 : 1, consulted(c) + broke(c, id, !c.policies.includes(id))),
    ]),
  );
/** Citizens were asked first: a councillor thinks twice before voting against them. */
const consulted = (c: City) => (c.policies.includes('referendum') ? 9 : 0);
/** Empty coffers are an argument against whatever costs a lot, and for repealing it. */
const broke = (c: City, id: string, on: boolean) =>
  c.money < 0 && POLICIES[id].perCap > 0.15 ? Math.min(34, 14 - c.money / 400) * (on ? -1 : 1) : 0;
/** Puts an ordinance to the vote. '' when the council does not have to be asked. */
export function ballot(w: World, c: City, id: string, on: boolean): { ok: boolean; text: string } {
  if (w.divine || !c.council.length) return { ok: true, text: '' };
  // One party, one opinion.
  if (c.policies.includes('oneParty')) return { ok: true, text: 'à l’unanimité' };
  const t = c.council.length,
    n = Math.min(
      t,
      count(w, c, POLICIES[id].vec, on ? 1 : -1, consulted(c) + broke(c, id, on)) + (talent(w, c, 'whip') ? 1 : 0),
    );
  return { ok: passes(c, n), text: `${n} voix pour, ${t - n} contre` };
}
/** Heavy taxes need a majority; empty coffers are an argument. */
export function levy(w: World, c: City, t: City['taxes']): { ok: boolean; text: string } {
  const over = (Object.keys(TAX_FREE) as (keyof typeof TAX_FREE)[]).some(
    (k) => t[k] > TAX_FREE[k] && t[k] > c.taxes[k],
  );
  if (w.divine || !c.council.length || !over || c.policies.includes('oneParty')) return { ok: true, text: '' };
  const n = count(
    w,
    c,
    { liberty: -60, social: 35 },
    1,
    (c.money < 0 ? 26 : c.money < 6000 ? 12 : -6) - Math.max(0, t.income - TAX_FREE.income) * 1.6,
  );
  return { ok: passes(c, n), text: `${n} voix pour, ${c.council.length - n} contre` };
}
export function lobby(w: World, c: City, seat: number, how: Lobby, p?: Player): Result {
  const s = c.council.find((q) => q.id === seat),
    a = w.agents.get(seat);
  if (!s || !a) return no('Cette personne ne siège pas au conseil');
  if (how === 'talk') {
    if (c.cool.talkDay !== w.day) {
      c.cool.talkDay = w.day;
      c.cool.talkN = 0;
    }
    if (c.cool.talkN >= TALKS) return no('Trois entretiens par jour : revenez demain');
    c.cool.talkN++;
    const v = Math.round(3 + (p ? p.reputation / 12 : 4) + w.rng.range(0, 5) - Math.max(0, 40 - a.trust) * 0.1);
    s.fav = Math.min(30, s.fav + v);
    return ok(`${w.name(a)} vous écoute : +${v}`);
  }
  if (c.money < 700) return no('Il faut 700 €');
  // Money for a councillor's own street: not everybody calls that a gift.
  if (a.tr.hon > 68) {
    a.trust = clamp(a.trust - 12);
    c.dirt = clamp(c.dirt + 2);
    return ok(`${w.name(a)} refuse et ne l’oubliera pas`);
  }
  c.money -= 700;
  s.fav = Math.min(40, s.fav + 18);
  c.dirt = clamp(c.dirt + 1.5);
  return ok(`Le quartier de ${w.name(a)} aura ses travaux : +18`, 700);
}
/** Ordinance in force that this one contradicts. */
export const clashOf = (c: City, id: string) =>
  CLASH.map(([a, b]) => (a === id ? b : b === id ? a : '')).find((q) => c.policies.includes(q));
/** Adopts without a vote. Legal, brutal, remembered. */
export function force(w: World, c: City, id: string): Result {
  if (!POLICIES[id]) return no('Ordonnance inconnue');
  if (!c.council.length) return no('Pas de conseil : décidez seul·e');
  if (has(c, 'people')) return no('La charte l’interdit : « Initiative citoyenne »');
  const seal = sealed(c, id, !c.policies.includes(id));
  if (seal) return no(seal);
  const wait = (c.cool.force ?? 0) - w.day;
  if (wait > 0) return no(`Encore ${wait} jours avant de pouvoir recommencer`);
  const on = !c.policies.includes(id),
    clash = on && clashOf(c, id);
  if (clash) return no(`Incompatible avec : ${POLICIES[clash].name}`);
  c.cool.force = w.day + (has(c, 'strong') ? 9 : 18);
  c.policies = on ? [...c.policies, id] : c.policies.filter((q) => q !== id);
  for (const s of c.council) {
    const a = w.agents.get(s.id);
    if (a) a.trust = clamp(a.trust - 12);
  }
  for (const a of w.people(c.id)) a.trust = clamp(a.trust - 1.5 - Math.max(0, a.op[4]) * 0.03);
  w.say(
    c.id,
    'politics',
    `${c.mayorName} passe en force : ${POLICIES[id].name} ${on ? 'adoptée' : 'abrogée'} sans vote`,
    {
      big: true,
    },
  );
  return ok('Décision imposée. Le conseil claque la porte.');
}
export const councilState = (w: World, c: City) => ({
  force: Math.max(0, (c.cool.force ?? 0) - w.day),
  talks: c.cool.talkDay === w.day ? Math.max(0, TALKS - c.cool.talkN) : TALKS,
});
