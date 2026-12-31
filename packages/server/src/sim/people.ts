/** Creating citizens, family ties, memory, moving. */

import {
  ADULT,
  AXES,
  BUILDINGS,
  DAYS_PER_YEAR,
  FAITHS,
  HOBBIES,
  ORIGINS,
  type Post,
  RETIRE,
  rosterOf,
  type Vec,
} from '@mandat/shared';
import { BRAIN_ACTS } from './brain.ts';
import { sellFlat } from './estate.ts';
import { raise } from './heritage.ts';
import { clamp } from './rng.ts';
import { CONVICTION } from './views.ts';
import { type Agent, agentV3, agentV5, agentV6, agentV9, type Building, type City, type World } from './world.ts';

const F0 =
  'Lucas,Hugo,Karim,Mehdi,Louis,Gabriel,Adam,Jules,Noé,Raphaël,Antoine,Paul,Yanis,Théo,Samuel,Victor,Marius,Ibrahim,Pierre,Mathis,Simon,Bruno,Marc,Alain,Kenji,Diego,Moussa,Étienne,Olivier,Luca,Pavel,Thierry,Rayan,Félix,Basile,Omar'.split(
    ',',
  );
const F1 =
  'Emma,Jade,Louise,Alice,Inès,Léa,Chloé,Sofia,Fatou,Manon,Camille,Zoé,Sarah,Nadia,Julie,Claire,Aïcha,Rose,Anna,Lina,Margot,Élise,Hélène,Mei,Carmen,Awa,Salomé,Juliette,Nora,Agathe,Irina,Valérie,Yasmine,Ambre,Diane,Lou'.split(
    ',',
  );
const L =
  'Martin,Bernard,Dubois,Moreau,Laurent,Simon,Michel,Lefèvre,Leroy,Roux,Benali,Diallo,Nguyen,Garcia,Rossi,Costa,Fontaine,Chevalier,Robin,Masson,Haddad,Traoré,Kaya,Silva,Perrin,Morel,Girard,André,Mercier,Blanc,Guérin,Boyer,Garnier,Faure,Rousseau,Legrand,Lopez,Sanchez,Colin,Vidal,Renard,Picard,Schmitt,Weber,Meunier,Brun,Caron,Lacroix,Noël,Marchand,Barbier,Cissé,Ferrari,Novak,Petit,Durand,Aubert,Hamidi,Delmas,Vasseur'.split(
    ',',
  );

export function makeAgent(
  w: World,
  city: number,
  age: number,
  o: { last?: string; parents?: Agent[]; sex?: 0 | 1 } = {},
): Agent {
  const r = w.rng,
    sex = o.sex ?? (r.int(0, 1) as 0 | 1),
    p = o.parents ?? [];
  // Children partly inherit their parents' character and ideas.
  const inh = (get: (a: Agent) => number, m: number, s: number) =>
    p.length
      ? clamp((p.reduce((t, a) => t + get(a), 0) / p.length) * 0.55 + r.gauss(m, s) * 0.45, m === 0 ? -100 : 0, 100)
      : clamp(r.gauss(m, s), m === 0 ? -100 : 0, 100);
  const faith = p.length
    ? r.chance(0.8)
      ? r.pick(p).faith
      : r.int(0, FAITHS.length - 1)
    : r.chance(0.42)
      ? 0
      : r.int(1, FAITHS.length - 1);
  const a: Agent = {
    id: w.id(),
    first: r.pick(sex ? F1 : F0),
    last: o.last ?? r.pick(L),
    sex,
    born: w.day - age * DAYS_PER_YEAR - r.int(0, DAYS_PER_YEAR - 1),
    city,
    home: 0,
    job: 0,
    title: '',
    wage: 0,
    edu: age < 12 ? 0 : age < ADULT ? 1 : r.chance(0.28) ? 3 : r.chance(0.55) ? 2 : 1,
    money: age < ADULT ? 0 : Math.round(r.range(300, 6000)),
    car: age >= ADULT && r.chance(0.35),
    faith,
    devotion: faith ? Math.round(r.range(25, 95)) : 0,
    hobby: r.int(0, HOBBIES.length - 1),
    tr: {
      amb: inh((a) => a.tr.amb, 48, 20),
      soc: inh((a) => a.tr.soc, 52, 20),
      hon: inh((a) => a.tr.hon, 62, 20),
      agr: inh((a) => a.tr.agr, 34, 18),
      con: inh((a) => a.tr.con, 55, 18),
      cha: inh((a) => a.tr.cha, 50, 20),
    },
    op: AXES.map((_, i) => Math.round(inh((a) => a.core[i], 0, CONVICTION))),
    core: [],
    need: { energy: 80, food: 75, social: 60, fun: 60, faith: 60, health: clamp(r.gauss(age > 60 ? 72 : 90, 8)) },
    mood: 60,
    trust: 50,
    partner: 0,
    parents: p.map((a) => a.id),
    kids: [],
    friends: [],
    mem: [],
    gang: 0,
    jail: 0,
    record: 0,
    act: 'home',
    at: 0,
    next: w.tick,
    since: w.tick,
    why: [],
    workDay: -1,
    vote: '',
    // Children first imitate their parents, then build their own habits.
    hab: p.length
      ? BRAIN_ACTS.map((_, i) => Math.round((p.reduce((t, a) => t + (a.hab[i] ?? 0), 0) / p.length) * 50) / 100)
      : [],
    lf: null,
    lw: 0,
    lr: 0,
    lq: 0,
    ...agentV3(),
    ...agentV5(),
    ...agentV6(),
    ...agentV9(),
  };
  raise(w, a, p.length > 0);
  a.core = [...a.op];
  // Newcomers carry a past, which shaped them a little.
  if (!p.length) {
    a.origin = r.int(0, ORIGINS.length - 1);
    const t = ORIGINS[a.origin].trait;
    if (t) a.tr[t[0]] = clamp(a.tr[t[0]] + t[1]);
  }
  w.agents.set(a.id, a);
  w.wake(a, a.next);
  for (const q of p) q.kids.push(a.id);
  return a;
}
export function remember(w: World, a: Agent, t: string, v: number, i?: number) {
  a.mem.push(i === undefined ? { d: w.day, t, v } : { d: w.day, t, v, i });
  // Memory keeps the most striking recollections, with a bonus for recent ones.
  if (a.mem.length > 10) {
    let k = 0,
      m = 1e9;
    for (let i = 0; i < a.mem.length - 1; i++) {
      const s = Math.abs(a.mem[i].v) - (w.day - a.mem[i].d) * 0.15;
      if (s < m) {
        m = s;
        k = i;
      }
    }
    a.mem.splice(k, 1);
  }
}
/** A milestone: unlike memories, it never fades. The first ones and the latest ones are kept. */
export function mark(w: World, a: Agent, text: string) {
  a.story.push([w.day, text]);
  if (a.story.length > 14) a.story.splice(4, 1);
}
/** Alignment -100..100 between a citizen's opinions and a political direction. */
export function align(a: Agent, v: Vec): number {
  let s = 0;
  for (let i = 0; i < AXES.length; i++) s += (a.op[i] * (v[AXES[i]] ?? 0)) / 100;
  return s;
}
export const isAdult = (w: World, a: Agent) => w.age(a) >= ADULT;
export const isActive = (w: World, a: Agent) => {
  const g = w.age(a);
  return g >= ADULT && g < RETIRE && !a.jail;
};

export function household(w: World, a: Agent): Agent[] {
  const r = [a],
    p = a.partner ? w.agents.get(a.partner) : undefined;
  if (p && p.city === a.city) r.push(p);
  const ks = new Set([...a.kids, ...(p?.kids ?? [])]);
  for (const id of ks) {
    const k = w.agents.get(id);
    if (k && w.age(k) < ADULT && !r.includes(k)) r.push(k);
  }
  return r;
}
export function setHome(w: World, a: Agent, b: Building | null) {
  if (a.home) {
    const o = w.buildings.get(a.home);
    if (o) o.res = o.res.filter((x) => x !== a.id);
  }
  a.home = b?.id ?? 0;
  if (b) b.res.push(a.id);
}
export function setJob(w: World, a: Agent, b: Building | null) {
  if (a.job) {
    const o = w.buildings.get(a.job);
    if (o) {
      o.work = o.work.filter((x) => x !== a.id);
      if (o.owner === a.id) o.owner = 0;
    }
  }
  a.job = b?.id ?? 0;
  const before = a.title;
  a.title = '';
  a.wage = 0;
  if (!b) return;
  a.title = before; // experience: the same trade is easier to find again
  b.work.push(a.id);
  const def = BUILDINGS[b.type];
  const post = pickPost(w, a, b);
  a.title = post.name;
  a.shift = post.shift;
  a.wage = Math.round((48 + def.edu * 12 + a.edu * 14 + b.lv * 5 + post.pay * 0.6) * (0.85 + a.tr.amb / 330));
}
/** The post that suits both the building and the person: missing posts first, then affinity of character. */
function pickPost(w: World, a: Agent, b: Building): Post {
  const roster = rosterOf(b.type, b.lv, b.g, b.look),
    total = roster.reduce((s, p) => s + p.weight, 0),
    seats = w.jobsOf(b),
    taken = new Map<string, number>();
  for (const id of b.work) {
    const t = id === a.id ? '' : (w.agents.get(id)?.title ?? '');
    taken.set(t, (taken.get(t) ?? 0) + 1);
  }
  let best = roster[0],
    top = -1e9;
  for (const p of roster) {
    const missing = Math.max(p.weight / total, 1 / seats) * seats - (taken.get(p.name) ?? 0),
      gap = p.edu - a.edu,
      score =
        Math.min(missing, 2) * 6 -
        // Too many diplomas for a post weigh as much as too few: engineers do not milk cows.
        (gap > 0 ? gap * 9 : -gap * 4.5) +
        (p.trait ? (a.tr[p.trait] - 50) * 0.08 : 0) +
        (a.title === p.name ? 5 : 0) +
        w.rng.range(0, 2);
    if (score > top) {
      top = score;
      best = p;
    }
  }
  return best;
}

/**
 * Whoever leaves town, for good or for the next one, leaves their office behind. Without a mayor, people vote early.
 */
export function vacate(w: World, a: Agent) {
  const c = w.cities[a.city];
  if (!c) return;
  if (a.id === c.boss) c.boss = 0;
  if (a.id === c.mayorAgent) {
    c.mayorAgent = 0;
    c.electionDay = Math.min(c.electionDay, w.day + 11);
  }
  if (c.deputy && a.id === c.deputy.agent) c.deputy.agent = 0;
  if (c.candidates.some((k) => k.id === a.id)) c.candidates = c.candidates.filter((k) => k.id !== a.id);
}
export function removeAgent(w: World, a: Agent) {
  vacate(w, a);
  setHome(w, a, null);
  setJob(w, a, null);
  // Property goes to the partner, or to the first child.
  const p = w.agents.get(a.partner),
    heir = p ?? a.kids.map((k) => w.agents.get(k)).find(Boolean);
  // The flat stays with the one who lives there; the others sell it and share.
  if (a.flat && p && !p.flat && p.home === a.flat) [p.flat, p.loan] = [a.flat, a.loan];
  else if (a.flat && w.buildings.has(a.flat)) sellFlat(w, a);
  for (const id of a.owns) {
    const b = w.buildings.get(id);
    if (!b) continue;
    b.owner = heir?.id ?? 0;
    heir?.owns.push(id);
  }
  // The rest, or everything when nobody is left, goes to the common fund.
  if (a.money > 0) {
    const kept = heir ? a.money * 0.6 : 0;
    if (heir) heir.money += kept;
    const t = w.cities[a.city]?.till;
    if (t) t.social += a.money - kept;
  }
  if (p) p.partner = 0;
  for (const g of w.cities[a.city]?.gangs ?? []) g.members = g.members.filter((x) => x !== a.id);
  w.agents.delete(a.id);
  w.trips.delete(a.id);
}
/** Leaves their city for another one. */
export function moveCity(w: World, fam: Agent[], to: City) {
  for (const a of fam) {
    vacate(w, a);
    setHome(w, a, null);
    setJob(w, a, null);
    if (a.gang) {
      a.gang = 0;
      for (const c of w.cities) for (const g of c.gangs) g.members = g.members.filter((x) => x !== a.id);
    }
    a.city = to.id;
    w.agents.moves++;
    a.trust = 50;
    a.at = 0;
    // Whoever leaves gives up what the town still owed them.
    a.bond = 0;
  }
}
export function befriend(_w: World, a: Agent, b: Agent, v: number) {
  const up = (x: Agent, y: Agent) => {
    const f = x.friends.find((q) => q[0] === y.id);
    if (f) f[1] = clamp(f[1] + v, -100, 100);
    else x.friends.push([y.id, v]);
    if (x.friends.length > 8) {
      x.friends.sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]));
      x.friends.length = 8;
    }
  };
  up(a, b);
  up(b, a);
}
