/** Elections, polls, promises, handover of power. */

import {
  ADULT,
  ANCHOR_RUN,
  AXES,
  CAMPAIGN_DAYS,
  DAYS_PER_YEAR,
  MAX_PROMISES,
  mindOf,
  PROMISES,
  RERUN,
} from '@mandat/shared';
import { mandateBegins } from './charter.ts';
import { elect } from './council.ts';
import { fame } from './crafts.ts';
import { lose } from './exile.ts';
import { mindOfAgent, tale } from './heritage.ts';
import { has, lever } from './levers.ts';
import { align, mark, remember, setJob } from './people.ts';
import { leaning } from './persuade.ts';
import { credible, handover } from './purse.ts';
import { rigged } from './regime.ts';
import { clamp } from './rng.ts';
import { stain } from './rumours.ts';
import type { Agent, Candidate, City, Persona, Player, World } from './world.ts';

export const personaOf = (a: Agent): Persona => ({
  eco: a.op[0],
  security: a.op[1],
  social: a.op[2],
  tradition: a.op[3],
  liberty: a.op[4],
  honest: a.tr.hon,
  skill: clamp(30 + a.edu * 14 + a.tr.con * 0.25),
});
const un = (c: City) => (c.adults ? 100 * (1 - c.employed / Math.max(1, c.adults - c.seniors)) : 0);
/** Has this mayor used up their terms? After two in a row, the charter asks for the trust of most people. */
export const spent = (c: City) => has(c, 'limit') && c.mandate >= 2 && c.trust < RERUN;
/** Every promise is verifiable: it is what voters judge at the end of the term. */
export const KEPT: Record<string, (c: City) => boolean> = {
  lowTaxes: (c) => c.taxes.income <= 8,
  healthcare: (c) => (c.cover.health ?? 0) >= 75,
  schooling: (c) => c.schooled >= 80,
  safety: (c) => c.crime < 20,
  transport: (c) => (c.cover.transit ?? 0) >= 60,
  greenCity: (c) => c.pollution < 15 && (c.cover.green ?? 0) >= 50,
  employment: (c) => un(c) < 7,
  housing: (c) => c.homeless === 0 && c.cap > 0 && (c.cap - c.pop) / c.cap >= 0.06,
  culture: (c) => (c.cover.leisure ?? 0) >= 65,
  cleanHands: (c) => c.mafia.power < 15 && c.scandals === 0,
  roots: (c) => (c.cover.faith ?? 0) >= 60,
  budget: (c) => c.money > 0 && c.bankruptDays === 0,
};
/** What citizens personally live through makes some promises far more appealing. */
export function personal(w: World, c: City, a: Agent, p: string): number {
  const h = w.buildings.get(a.home),
    i = h ? w.cellOf(h) : 0,
    v = w.cover;
  switch (p) {
    case 'lowTaxes':
      return (c.taxes.income - 8) * 3;
    case 'healthcare':
      return (30 - v.health[i]) * 0.3 + (60 - a.need.health) * 0.3;
    case 'schooling':
      return a.kids.length ? 10 + (c.schooled < 80 ? 10 : 0) : 0;
    case 'safety':
      return w.danger[i] * 0.35 + c.crime * 0.2;
    case 'transport':
      return a.car ? c.traffic * 0.12 : 10 - v.transit[i] * 0.1;
    case 'greenCity':
      return w.pollution[i] * 0.4;
    case 'employment':
      return a.job ? un(c) * 0.3 : 20;
    case 'housing':
      return h ? -2 : 30;
    case 'culture':
      return (60 - a.need.fun) * 0.2;
    case 'cleanHands':
      return c.mafia.power * 0.2 + c.scandals * 6;
    case 'roots':
      return a.faith ? a.devotion * 0.14 - v.faith[i] * 0.05 : -4;
    case 'budget':
      return c.money < 0 ? 14 : 2;
  }
  return 0;
}
/** Most that trust alone brings to a mayor who runs again, what kept promises weigh, and what each term costs. */
const CREDIT = 24,
  WORD = 26,
  STALE = 4;
/** Share of the promises of the term that are kept today. Nothing promised, nothing to say. */
export const record = (c: City) =>
  c.promises.length ? c.promises.filter((p) => KEPT[p](c)).length / c.promises.length : 0.4;
export function appeal(w: World, c: City, a: Agent, k: Candidate): number {
  let u = 0;
  for (const p of k.promises) u += align(a, PROMISES[p].vec) * 0.28 + personal(w, c, a, p);
  u = k.promises.length ? u / Math.sqrt(k.promises.length) : -8;
  const inc = isIncumbent(c, k);
  u += align(a, k.stand) * 0.28;
  if (a.rum.length) u -= stain(w, a, k.id);
  if (k.player) u += leaning(a, k.name);
  // Trust carries a mayor, up to a point: past it, people look at what was promised, and at how long it has lasted.
  if (inc)
    u +=
      (a.trust > 46 ? CREDIT * (1 - Math.exp((46 - a.trust) / CREDIT)) : (a.trust - 46) * 0.95) +
      (record(c) - 0.5) * WORD -
      Math.min(4, c.mandate - 1) * STALE;
  else u += (46 - a.trust) * 0.25;
  if (k.player) {
    const p = w.players.find((q) => q.id === k.player);
    if (p)
      u +=
        (p.talents.includes('stump') ? 5 : 0) +
        (p.reputation - 50) * 0.35 +
        (inc ? 0 : ((p.anchor[c.id] ?? 0) - 55) * 0.25);
  } else {
    const q = w.agents.get(k.id);
    if (q) {
      u += (q.tr.cha - 50) * 0.2 + credible(c, q, a);
      const f = a.friends.find((z) => z[0] === k.id);
      if (f) u += f[1] * 0.3;
      if (a.faith && a.faith === q.faith) u += 4;
    }
  }
  // Personal liking, stable for the whole campaign.
  const g = Math.imul(a.id * 31 + Math.abs(k.id) * 17, 2654435761) >>> 0;
  return u + Math.min(26, k.push) + ((g % 1000) / 1000 - 0.5) * 62;
}
export const isIncumbent = (c: City, k: Candidate) =>
  k.player ? c.player === k.player : !c.player && k.id === c.mayorAgent;

export function autoProgram(w: World, c: City, a: Agent | null): string[] {
  // A candidate promises what their ideas and the state of the city suggest: to mend what is broken, or to keep what works.
  const s = Object.keys(PROMISES).map(
    (p) =>
      [p, (a ? align(a, PROMISES[p].vec) * 0.5 : 0) + (KEPT[p](c) ? 0 : 7) + w.rng.range(0, 22)] as [string, number],
  );
  return s
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .map((x) => x[0]);
}
export function politicsDaily(w: World, c: City) {
  // Under martial law the ballot boxes stay in the cellar.
  if (c.policies.includes('martial') && c.pop >= 12) {
    c.candidates = [];
    c.electionDay = Math.max(c.electionDay, w.day + CAMPAIGN_DAYS + 3);
    return;
  }
  const left = c.electionDay - w.day;
  if (left <= CAMPAIGN_DAYS && !c.candidates.length && c.pop >= 12) openCampaign(w, c);
  if (c.candidates.length) poll(w, c);
  if (left <= 0) {
    if (c.pop >= 12 && c.candidates.length) vote(w, c);
    else c.electionDay = w.day + CAMPAIGN_DAYS + 2;
  }
}
function openCampaign(w: World, c: City) {
  // The books are opened before the ballot, not after: people vote knowing them.
  judge(w, c);
  const add = (id: number, player: number, name: string, promises: string[]) =>
    c.candidates.push({ id, player, name, promises, push: 0, poll: 0, stand: {} });
  // Two terms, unless the town insists.
  c.charter.out = spent(c);
  if (c.charter.out)
    w.say(c.id, 'politics', `${c.mayorName} ne peut pas se représenter à ${c.name} : la charte limite les mandats`, {
      big: true,
    });
  else if (c.player) {
    const p = w.players.find((q) => q.id === c.player)!;
    add(-p.id, p.id, p.name, c.promises.length ? [...c.promises] : autoProgram(w, c, null));
  } else if (c.mayorAgent) {
    const m = w.agents.get(c.mayorAgent);
    if (m) add(m.id, 0, w.name(m), autoProgram(w, c, m));
  }
  // One party: one name on the ballot. Everyone understands, nobody forgets.
  if (rigged(c) && c.candidates.length) {
    poll(w, c);
    c.dissent = clamp(c.dissent + 9);
    w.say(c.id, 'politics', `Élection à ${c.name} : ${c.candidates[0].name} est seul·e en lice`, { big: true });
    return;
  }
  // An ambitious, disloyal deputy takes advantage of the mayor's absence.
  const d = w.agents.get(c.deputy.agent);
  if (c.player && d && c.deputy.loyalty < 42 && c.deputy.ambition > 55) {
    add(d.id, 0, w.name(d), autoProgram(w, c, d));
    w.say(c.id, 'politics', `Trahison : ${w.name(d)}, bras droit du maire, se présente contre lui`, {
      big: true,
      who: d.id,
    });
  }
  const pool = [...w.people(c.id)]
    .filter(
      (a) =>
        w.age(a) >= 26 &&
        !a.jail &&
        !c.candidates.some((k) => k.id === a.id) &&
        !(c.charter.out && a.id === c.mayorAgent),
    )
    .map((a) => [a, a.tr.amb + a.tr.cha * 0.8 + (50 - a.trust) * 0.5 + w.rng.range(0, 40)] as [Agent, number])
    .sort((x, y) => y[1] - x[1]);
  for (const [a] of pool.slice(0, c.pop > 150 ? 3 : 2)) {
    add(a.id, 0, w.name(a), autoProgram(w, c, a));
    remember(w, a, 'S’est lancé·e en politique', 14);
  }
  poll(w, c);
  w.say(
    c.id,
    'politics',
    `La campagne municipale de ${c.name} est ouverte : ${c.candidates.map((k) => k.name).join(', ')}`,
    { big: true },
  );
}
function choice(w: World, c: City, a: Agent, noise: number): Candidate {
  let b = c.candidates[0],
    s = -1e9;
  for (const k of c.candidates) {
    const u = appeal(w, c, a, k) + w.rng.range(-noise, noise);
    if (u > s) {
      s = u;
      b = k;
    }
  }
  return b;
}
export function poll(w: World, c: City) {
  const n = new Map<Candidate, number>();
  let t = 0;
  for (const a of w.people(c.id))
    if (w.age(a) >= ADULT) {
      const k = choice(w, c, a, 5);
      a.vote = k.name;
      n.set(k, (n.get(k) ?? 0) + 1);
      t++;
    }
  for (const k of c.candidates) {
    k.poll = t ? Math.round((1000 * (n.get(k) ?? 0)) / t) / 10 : 0;
    k.push *= 0.97;
  }
}
function vote(w: World, c: City) {
  const n = new Map<Candidate, number>();
  let t = 0;
  for (const a of w.people(c.id))
    if (w.age(a) >= ADULT && !a.jail && w.rng.chance(0.55 + Math.abs(a.trust - 50) * 0.008)) {
      const k = choice(w, c, a, 7);
      a.ballot = `${k.name} (${w.cal.year})`;
      n.set(k, (n.get(k) ?? 0) + 1);
      t++;
    }
  const r = [...c.candidates].sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0)),
    win = r[0],
    pc = t ? Math.round((100 * (n.get(win) ?? 0)) / t) : 0;
  const same = isIncumbent(c, win);
  w.say(
    c.id,
    'politics',
    `${win.name} ${same ? 'est réélu·e à' : 'remporte la mairie de'} ${c.name} avec ${pc} % des voix`,
    { big: true, who: win.id > 0 ? win.id : undefined },
  );
  install(w, c, win.player, win.player ? 0 : win.id, win.promises, same);
}
/** Reviews the promises of the past term. */
function judge(w: World, c: City) {
  if (!c.promises.length) return;
  const ok = c.promises.filter((p) => KEPT[p](c)),
    share = record(c);
  w.say(
    c.id,
    'politics',
    `Bilan du mandat à ${c.name} : ${ok.length} promesse${ok.length > 1 ? 's tenues' : ' tenue'} sur ${c.promises.length}`,
    { big: true },
  );
  const p = w.players.find((q) => q.id === c.player);
  if (p) p.reputation = clamp(p.reputation + (share - 0.45) * 26);
  for (const a of w.people(c.id)) {
    a.trust = clamp(a.trust + (share - 0.5) * 14);
  }
}
/** `voted`: a seat taken without a ballot is neither a term won nor a deed to be proud of. */
export function install(
  w: World,
  c: City,
  player: number,
  agent: number,
  promises: string[],
  same = false,
  voted = true,
) {
  const old = w.players.find((q) => q.id === c.player),
    before = c.mayorName;
  if (old && old.id !== player) {
    lose(w, old, c);
    // Leaving because the rule says so is no defeat: the town remembers them, and they may run next time.
    if (c.charter.out) old.anchor[c.id] = Math.max(old.anchor[c.id], ANCHOR_RUN + 20);
  }
  if (player) {
    const p = w.players.find((q) => q.id === player)!;
    if (p.city >= 0 && p.city !== c.id) {
      const o = w.cities[p.city];
      o.player = 0;
      const d = w.agents.get(o.deputy.agent);
      o.mayorAgent = d?.id ?? 0;
      o.mayorName = d ? w.name(d) : 'Intérim';
      if (d) {
        o.persona = personaOf(d);
        o.mind = mindOfAgent(d);
        newDeputy(w, o);
      }
      // What the player promised there, and their name on the ballot, leave with them.
      o.promises = [];
      o.candidates = o.candidates.filter((k) => k.player !== player);
      w.say(o.id, 'politics', `${p.name} quitte ${o.name} : ${o.mayorName} assure la suite`, { big: true });
    }
    p.city = c.id;
    p.mode = 'mayor';
    p.home = c.id;
    p.anchor[c.id] = 100;
    if (voted) {
      p.terms++;
      fame(w, p, 120);
    } else p.terms = Math.max(1, p.terms);
    c.player = player;
    c.mayorAgent = 0;
    c.mayorName = p.name;
    if (!same) newDeputy(w, c);
  } else {
    const m = w.agents.get(agent);
    c.player = 0;
    c.mayorAgent = agent;
    c.mayorName = m ? w.name(m) : 'Intérim';
    if (m) {
      c.persona = personaOf(m);
      // Whoever steps up from second to first needs a second of their own.
      if (c.deputy?.agent === m.id) newDeputy(w, c);
      const mind = mindOfAgent(m);
      // A new head, a new way of thinking: neighbours learn to live with it.
      if (!same && c.pop > 60) tale(w, c, `${c.mayorName} prend la mairie. ${mindOf(mind).desc}`);
      c.mind = mind;
    }
  }
  atDesk(w, c);
  if (!same) {
    handover(w, c, before);
    for (const a of w.people(c.id)) a.trust = clamp(50 + (a.vote === c.mayorName ? 14 : -6));
    c.dirt = 0;
    c.secret = 0;
    c.scandals = 0;
    c.boost = 6;
    if (c.mafia.pact) c.mafia.pact = false;
  } else {
    c.scandals = 0;
    c.boost += 4;
    c.dirt *= 0.6;
  }
  c.promises = promises.slice(0, MAX_PROMISES);
  c.candidates = [];
  c.debate = null;
  elect(w, c);
  c.mandate = same ? c.mandate + 1 : 1;
  c.mandateStart = w.day;
  mandateBegins(w, c, same);
  c.electionDay = w.day + Math.round(w.opts.term * DAYS_PER_YEAR * lever(c, 'term'));
  c.bankruptDays = 0;
  c.crises = [];
}
export function newDeputy(w: World, c: City, id = 0) {
  const pool = [...w.people(c.id)]
    .filter((a) => w.age(a) >= 28 && !a.jail && a.id !== c.deputy?.agent && (c.player > 0 || a.id !== c.mayorAgent))
    .sort((x, y) => y.edu * 20 + y.tr.con - x.edu * 20 - x.tr.con)
    .slice(0, 8);
  const a = id ? w.agents.get(id) : pool.length ? w.rng.pick(pool) : undefined,
    r = w.rng;
  c.deputy = {
    agent: a?.id ?? 0,
    name: a ? w.name(a) : 'Dominique Vasseur',
    competence: Math.round(a ? clamp(30 + a.edu * 14 + a.tr.con * 0.3) : 62),
    honesty: Math.round(a?.tr.hon ?? 64),
    ambition: Math.round(a?.tr.amb ?? 45),
    loyalty: r.int(48, 88),
    active: c.deputy?.active ?? true,
    taxes: c.deputy?.taxes ?? true,
    policies: c.deputy?.policies ?? false,
  };
}
/** Being mayor is a job, with a desk at the town hall. Whoever leaves office looks for work again. */
const MAYOR = 'Maire',
  ELECTED = `Devient ${MAYOR}`;
export function atDesk(w: World, c: City) {
  const hall = w.of(c.id, 'hall')[0],
    m = c.player ? undefined : w.agents.get(c.mayorAgent);
  for (const a of w.people(c.id)) if (a.title === MAYOR && a.id !== m?.id) setJob(w, a, null);
  if (!m || !hall || m.city !== c.id || (m.job === hall.id && m.title === MAYOR)) return;
  // No desk left: the last clerk hired makes room, and looks for work like anybody else.
  const last = w.agents.get(hall.work[hall.work.length - 1]);
  if (last && m.job !== hall.id && hall.work.length >= w.jobsOf(hall)) setJob(w, last, null);
  setJob(w, m, hall);
  m.title = MAYOR;
  if (!m.story.some(([, t]) => t === ELECTED)) mark(w, m, ELECTED);
  m.shift = 'day';
  // The first desk of the house: when the budget is cut, others go.
  hall.work = [m.id, ...hall.work.filter((id) => id !== m.id)];
}
/** Impeachment: scandal or massive rejection, early election, outgoing mayor barred. */
export function impeach(w: World, c: City, why: string) {
  const p = w.players.find((q) => q.id === c.player),
    name = c.mayorName;
  w.say(c.id, 'politics', `${name} est destitué·e : ${why}`, { big: true });
  if (p) {
    p.reputation = clamp(p.reputation - 28);
    lose(w, p, c, true);
  }
  // Nobody succeeds themselves.
  if (!c.player && c.deputy.agent === c.mayorAgent) newDeputy(w, c);
  const d = w.agents.get(c.deputy.agent);
  c.player = 0;
  c.mayorAgent = d?.id ?? 0;
  c.mayorName = d ? w.name(d) : 'Intérim';
  if (d) {
    c.persona = personaOf(d);
    c.mind = mindOfAgent(d);
    newDeputy(w, c);
    handover(w, c, name);
  }
  atDesk(w, c);
  c.dirt = 0;
  c.secret = 0;
  c.scandals = 0;
  c.boost = 0;
  c.crises = [];
  c.candidates = [];
  c.promises = [];
  c.mandate = 1;
  c.mandateStart = w.day;
  mandateBegins(w, c, false);
  c.electionDay = w.day + CAMPAIGN_DAYS + 1;
}
export function pushOf(p: Player, base: number) {
  return base * (0.6 + p.reputation / 125);
}
export { AXES };
