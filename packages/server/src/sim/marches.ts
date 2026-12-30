/**
 * Marches. When enough people suffer from the same thing and no longer trust the mayor, or when a union calls for a strike
 * (see unions.ts), they give notice, gather on a working morning instead of going to work, and walk to the town hall.
 * Most marches are calm. What turns one into a riot is who comes, how long they have been ignored, and what the mayor
 * answers: nobody, a delegation, a police escort, or a charge. A riot is a fight for the street: see riot.ts.
 */
import {
  AXES,
  alongWay,
  CELLS,
  cx,
  cy,
  demandOf,
  GATHER,
  headOf,
  idx,
  inMap,
  MARCH_AT,
  MARCH_CHOICES,
  type MarchAnswer,
  type NeedId,
  NOTICE,
  PROMISES,
  SLOGANS,
  STAND,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  WALK,
} from '@mandat/shared';
import { call } from './calls.ts';
import { ignite } from './fire.ts';
import { harm } from './hazards.ts';
import { arrest } from './mind.ts';
import { align, remember } from './people.ts';
import { KEPT, personal } from './politics.ts';
import { no, ok, type Result } from './result.ts';
import { fight, rise } from './riot.ts';
import { clamp } from './rng.ts';
import { shift } from './views.ts';
import type { Agent, City, World } from './world.ts';

const SECURITY = AXES.indexOf('security'),
  SOCIAL = AXES.indexOf('social');
/** A crowd in the street. */
export interface March {
  id: number;
  city: number;
  cause: string;
  at: number;
  until: number;
  way: number[];
  who: number[];
  /** Anger of the crowd, 0 to 100. From `RIOT` on, things get broken. */
  heat: number;
  answer: MarchAnswer;
  /** Most people seen at once, shops broken, arrests, wounded. */
  peak: number;
  broken: number;
  jailed: number;
  hurt: number;
  /** Union that called for it (index in UNIONS), -1: the inhabitants alone. */
  union: number;
  /** Officers sent, all of them people of the town with a name, and how many more the State has lent. */
  squad: number[];
  lent: number;
  /** Once it is a riot: tick it began, where along the way both sides face each other, and the barricades. */
  war: number;
  front: number;
  bars: { s: number; hp: number; fire: boolean }[];
  /** Officers wounded, cars burnt. */
  fallen: number;
  cars: number;
}
const TENSE = 48,
  RIOT = 66;
/** How far the crowd has come along its way. */
export const headAt = (w: World, m: March) => (m.war ? m.front : headOf(m, w.tick));
export const levelOf = (m: March): 0 | 1 | 2 => (m.heat >= RIOT ? 2 : m.heat >= TENSE ? 1 : 0);
/** Fewest people of a march: below, it is a picnic with friends. */
const FEW = 12;
/** Most of them: a village fills a street, a city of thousands fills an avenue from end to end. */
export const most = (c: City) => clamp(Math.round(c.pop * 0.3), 60, 900);
/** Days a town remembers that its delegation was received. */
const WORD = 30;
/** How much one citizen would walk for a cause. */
const grief = (w: World, c: City, a: Agent, k: string) =>
  // Whoever answers the call of a union has already made up their mind.
  demandOf(k) || k === 'rockets'
    ? 1 + (100 - a.trust) * 0.2
    : personal(w, c, a, k) * (1.2 - a.trust / 70) + align(a, PROMISES[k].vec) * 0.05 - 5;

/** Causes that only grow out of a need of daily life. */
const ASKED: Record<string, NeedId> = { culture: 'fun', transport: 'move' };
/** Once a day, late at night: is there something worth a march tomorrow? */
export function marchesDaily(w: World, c: City) {
  if (c.pop < 110 || (c.cool.march ?? 0) > w.day || c.policies.includes('martial') || of(w, c) || c.stoppage) return;
  // Nobody loses a day's pay on a Sunday, when the town hall is empty anyway.
  if ((w.day + 1) % 7 >= 5) return;
  if (!w.of(c.id, 'hall').length) return;
  const all = [...w.people(c.id)].filter((a) => w.age(a) >= 16 && !a.jail && !a.way && a.trust < 52),
    step = Math.max(1, Math.floor(all.length / 90)),
    some = all.filter((_, i) => i % step === 0);
  if (all.length < FEW) return;
  let best = '',
    most = 0;
  for (const k of Object.keys(PROMISES)) {
    if (KEPT[k](c)) continue;
    // Nobody marches for what the town has not begun to ask for: a village does not take to the streets for a bowling alley.
    const need = ASKED[k],
      since = need && c.needs.since[need];
    if (need && (since === undefined || w.day - since < NOTICE)) continue;
    const n = some.filter((a) => grief(w, c, a, k) > 0).length;
    if (n > most) [best, most] = [k, n];
  }
  const share = (most * step) / Math.max(1, c.pop);
  if (!best || !w.rng.chance(clamp((share - 0.05) * 1.1, 0, 0.2))) return;
  notice(w, c, best, all);
}
/** Gives notice of a march, for tomorrow unless told otherwise. */
export function notice(
  w: World,
  c: City,
  cause: string,
  from?: Agent[],
  union = -1,
  day = Math.floor(w.tick / TICKS_PER_DAY) + 1,
): March | null {
  const hall = w.of(c.id, 'hall')[0],
    l = from ?? [...w.people(c.id)].filter((a) => w.age(a) >= 16 && !a.jail && !a.way),
    way = hall ? wayTo(w, c, hall.road) : null;
  if (!way) return null;
  const who = l
    .map((a) => ({ a, g: grief(w, c, a, cause) }))
    .filter((q) => q.g > 0)
    .sort((p, q) => q.g - p.g || p.a.id - q.a.id)
    .slice(0, most(c))
    .map((q) => q.a);
  if (who.length < FEW) return null;
  const mean = (f: (a: Agent) => number) => who.reduce((s, a) => s + f(a), 0) / who.length,
    snubbed = (c.cool[`heard:${cause}`] ?? 0) > w.day,
    at = day * TICKS_PER_DAY + MARCH_AT * TICKS_PER_HOUR,
    m: March = {
      id: w.id(),
      city: c.id,
      cause,
      at,
      until: at + (GATHER + WALK + STAND) * TICKS_PER_HOUR,
      way,
      who: who.map((a) => a.id),
      heat: clamp(
        mean((a) => a.tr.agr) * 0.55 +
          (48 - mean((a) => a.trust)) * 0.8 +
          (snubbed ? 16 : 0) +
          (union < 0 ? 0 : (c.unions[union].anger - 45) * 0.35) +
          w.rng.range(-12, 14) -
          6,
        5,
        80,
      ),
      answer: 'none',
      peak: 0,
      broken: 0,
      jailed: 0,
      hurt: 0,
      union,
      squad: [],
      lent: 0,
      war: 0,
      front: 0,
      bars: [],
      fallen: 0,
      cars: 0,
    };
  w.marches.push(m);
  // A union announces its strike in its own words.
  if (union >= 0) return m;
  c.stoppage = { u: -1, day, who: m.who.filter((id) => w.agents.get(id)?.job) };
  c.cool.march = w.day + 16 + w.rng.int(0, 14);
  w.say(
    c.id,
    'politics',
    `Un cortège défilera demain à ${c.name}, à ${MARCH_AT} heures. Sur les pancartes : « ${cause === 'rockets' ? SLOGANS.rockets : PROMISES[cause].name.toLowerCase()} »`,
    { x: cx(way[0]), y: cy(way[0]), big: c.player > 0 },
  );
  return m;
}
export const of = (w: World, c: City) => w.marches.find((m) => m.city === c.id);
/** From an ordinary street of the town to the door of the town hall. The longest of a few walks, within reason. */
function wayTo(w: World, c: City, hall: number): number[] | null {
  if (hall < 0) return null;
  let best: number[] | null = null;
  const doors = [...w.of(c.id, 'com'), ...w.of(c.id, 'res')].filter((b) => b.road >= 0 && !b.dead);
  for (let t = 0; t < 10 && doors.length; t++) {
    const p = w.roads.path(w.rng.pick(doors).road, hall);
    // On foot, in the street: no bridge ramp, no motorway, and nobody walks to the next town.
    if (!p || p.length < 6 || p.length > 27 || p.some((i) => i >= CELLS || w.road[i] > 2)) continue;
    if (!best || p.length > best.length) best = [...p];
  }
  return best;
}
/** Hours a citizen still has to walk, 0 when there is no march for them. */
export function marching(w: World, c: City, a: Agent): number {
  const m = w.marches.length ? of(w, c) : undefined;
  if (!m || w.tick < m.at - TICKS_PER_HOUR || w.tick >= m.until - TICKS_PER_HOUR || !m.who.includes(a.id)) return 0;
  return (m.until - w.tick) / TICKS_PER_HOUR;
}
/** Those of the march who are really there. */
export const present = (w: World, m: March) =>
  m.who.map((id) => w.agents.get(id)).filter((a): a is Agent => a?.act === 'protest' && !a.jail);
/** Officers of the town fit to stand in the street: they work at its stations, and have a family waiting like anyone. */
export const recruits = (w: World, c: City): number[] =>
  w
    .of(c.id, 'police')
    .filter((b) => b.on)
    .flatMap((b) => b.work)
    .filter((id) => {
      const a = w.agents.get(id);
      return !!a && !a.jail && a.need.health > 30;
    });
/** Officers one can count beside the march. */
export const officers = (w: World, m: March): number =>
  (m.answer !== 'escort' && m.answer !== 'disperse') || w.tick < m.at ? 0 : m.squad.length + m.lent;
/** How much of the crowd they can hold, 0 to 1: one trained officer behind a shield for seven people. */
export const force = (w: World, m: March, n: number) => clamp((officers(w, m) * 7) / Math.max(20, n), 0, 1);

export function marchesHourly(w: World) {
  if (!w.marches.length) return;
  w.marches = w.marches.filter((m) => {
    const c = w.cities[m.city];
    if (!c.founded || c.policies.includes('martial') || !w.road[m.way[m.way.length - 1]]) return false;
    if (w.tick < m.at) return true;
    const l = present(w, m);
    m.peak = Math.max(m.peak, l.length);
    if (m.answer === 'escort' || m.answer === 'disperse') m.squad = recruits(w, c);
    if (m.war) {
      if (fight(w, c, m, l)) return true;
      over(w, c, m, l);
      return false;
    }
    if (w.tick >= m.until || (w.tick > m.at + TICKS_PER_HOUR && l.length < 4)) {
      over(w, c, m, l);
      return false;
    }
    if (w.tick >= m.at + GATHER * TICKS_PER_HOUR) hour(w, c, m, l);
    return true;
  });
}
/** One hour in the street. */
function hour(w: World, c: City, m: March, l: Agent[]) {
  const r = w.rng,
    was = levelOf(m),
    police = force(w, m, l.length);
  // A calm crowd keeps itself calm, an angry one feeds itself.
  m.heat += (m.heat - 46) * 0.12 + r.range(-5, 6);
  // A delegation is received once the banner has reached the door, not before.
  if (m.answer === 'hear' && w.tick >= m.at + (GATHER + WALK) * TICKS_PER_HOUR)
    m.heat -= (c.cool[`heard:${m.cause}`] ?? 0) > w.day ? -4 : 15;
  if (m.answer === 'escort') m.heat += m.heat < TENSE ? -2 : 2;
  if (m.answer === 'disperse') charge(w, c, m, l, police);
  if (w.weather.kind === 'rain' || w.weather.kind === 'storm') m.heat -= 6;
  m.heat = clamp(m.heat);
  if (levelOf(m) === 2) smash(w, c, m, l, police);
  if (levelOf(m) === 2) rise(w, c, m, l);
  if (levelOf(m) === 2 && was < 2) {
    const p = alongWay(m.way, headAt(w, m));
    w.say(c.id, 'crime', `La manifestation tourne à l’émeute à ${c.name}`, { x: p.x | 0, y: p.y | 0, big: true });
  }
}
/** Uniforms run at the crowd. */
export function charge(w: World, c: City, m: March, l: Agent[], police: number) {
  const r = w.rng,
    p = alongWay(m.way, headAt(w, m));
  if (police <= 0) {
    // Nobody to send: the order is known all the same.
    m.heat += 7;
    return;
  }
  m.heat += m.heat < TENSE ? 16 : m.heat < RIOT ? 6 : -26 * police;
  w.fx.push({ k: 'street', t: 'charge', x: p.x, y: p.y, d: Math.round(p.a * 100) / 100 });
  for (const a of l) {
    if (r.chance(0.05 * police)) {
      m.hurt++;
      harm(w, a, r.range(6, 24), 'Une charge de police, et le pavé', 'charge de police');
    }
    if (a.tr.agr > 55 && r.chance((m.heat > TENSE ? 0.14 : 0.06) * police)) {
      m.jailed++;
      arrest(w, a, c, 'violences en manifestation');
    }
  }
  m.until = Math.min(m.until, w.tick + 2 * TICKS_PER_HOUR);
}
/** Shop windows, bus shelters and bins on the way of an angry crowd. */
export function smash(w: World, c: City, m: March, l: Agent[], police: number) {
  const r = w.rng,
    s = headAt(w, m),
    seen = new Set<number>();
  for (let k = Math.max(0, Math.floor(s) - 5); k <= Math.ceil(s); k++) {
    const i = m.way[Math.min(k, m.way.length - 1)];
    for (let y = cy(i) - 1; y <= cy(i) + 1; y++)
      for (let x = cx(i) - 1; x <= cx(i) + 1; x++) if (inMap(x, y) && w.at[idx(x, y)]) seen.add(w.at[idx(x, y)]);
  }
  const hits = Math.max(1, Math.round((l.length / 34) * (m.heat / 80))),
    shops = [...seen].map((id) => w.buildings.get(id)!).filter((b) => b.type === 'com' && !b.dead);
  for (const b of r.shuffle(shops).slice(0, hits)) {
    if (r.chance(police * 0.65)) continue;
    m.broken++;
    b.cash -= r.int(120, 420);
    b.wear = clamp(b.wear + r.range(5, 13));
    w.dirtyBuildings.add(b.id);
    w.fx.push({ k: 'street', t: 'smash', x: b.x + b.n / 2, y: b.y + b.n / 2, d: b.id });
    if (r.chance(0.05 * w.opts.accidents)) ignite(w, b);
  }
  // Bins and shelters belong to everybody: the town pays.
  if (!r.chance(police * 0.65)) {
    const p = alongWay(m.way, s - r.range(0, 3));
    c.money -= 90 + l.length;
    c.waste += l.length * 0.2;
    w.fx.push({ k: 'street', t: 'bin', x: p.x, y: p.y, d: Math.round(p.a * 100) / 100 });
    const i = idx(p.x | 0, p.y | 0);
    w.danger[i] = Math.min(100, w.danger[i] + 14);
  }
}
/** The street empties, and everybody draws their own conclusions. */
function over(w: World, c: City, m: March, l: Agent[]) {
  const calm = !m.broken,
    all = [...w.people(c.id)],
    heard = `heard:${m.cause}`,
    fooled = (c.cool[heard] ?? 0) > w.day,
    spot = { x: cx(m.way[m.way.length - 1]), y: cy(m.way[m.way.length - 1]) },
    folk = m.peak < FEW ? 'Une poignée de personnes' : `${m.peak} personnes`,
    q = m.union >= 0 ? c.unions[m.union] : null;
  if (q) q.anger = clamp(q.anger + (m.answer === 'hear' && !fooled ? -26 : m.answer === 'disperse' ? 8 : -9));
  let end = calm ? 'et sont rentrées chez elles' : `${m.broken} vitrine${m.broken > 1 ? 's' : ''} en miettes`;
  if (m.answer === 'hear') {
    for (const a of l) a.trust = clamp(a.trust + (fooled ? -7 : 6));
    c.boost += fooled ? -1 : 1;
    if (calm) end = fooled ? 'et n’ont pas cru un mot du maire' : 'et une délégation a été reçue';
    c.cool[heard] = w.day + WORD;
  }
  if (m.answer === 'disperse') {
    // Charging a calm crowd is remembered by many more than those who were there.
    const wrong = calm && m.hurt + m.jailed > 0;
    for (const a of l) {
      a.trust = clamp(a.trust - (wrong ? 14 : 7));
      if (wrong) shift(a, SECURITY, -3);
      if (w.rng.chance(0.5)) remember(w, a, 'La police a chargé, nous chantions', -18);
    }
    for (const a of all) a.trust = clamp(a.trust + (a.op[SECURITY] / 100) * (wrong ? 1.5 : 5) - (wrong ? 2.5 : 0));
    end = `${m.hurt} blessé${m.hurt > 1 ? 's' : ''}, ${m.jailed} arrestation${m.jailed > 1 ? 's' : ''}`;
  } else {
    if (!calm)
      for (const a of all)
        a.trust = clamp(a.trust - Math.max(0, a.op[SECURITY]) * 0.05 - (m.answer === 'none' ? 0.6 : 0.2));
    for (const a of l) {
      if (m.answer !== 'hear') a.trust = clamp(a.trust - 1);
      if (w.rng.chance(0.25))
        remember(w, a, calm ? `Nous étions ${m.peak} dans la rue` : 'La rue sentait le brûlé', calm ? 8 : -6);
    }
    if (calm && m.answer === 'escort') for (const a of l) a.trust = clamp(a.trust + a.op[SOCIAL] * 0.01);
  }
  if (m.war)
    end = `nuit de guérilla, ${m.hurt} blessé${m.hurt > 1 ? 's' : ''} dans la foule, ${m.fallen} dans la police, ${m.cars} voiture${m.cars > 1 ? 's' : ''} brûlée${m.cars > 1 ? 's' : ''}, ${m.jailed} arrestation${m.jailed > 1 ? 's' : ''}`;
  w.say(c.id, calm ? 'politics' : 'crime', `${folk} ont défilé à ${c.name} : ${end}`, {
    ...spot,
    big: !calm && c.player > 0,
  });
}
/** The mayor answers. The police come out of their stations with the others: see calls.ts. */
export function respond(w: World, c: City, id: number, v: MarchAnswer): Result {
  const m = w.marches.find((q) => q.id === id && q.city === c.id);
  if (!m) return no('Ce cortège s’est déjà dispersé');
  if (m.answer === v) return ok(MARCH_CHOICES[v].name);
  if (m.answer === 'disperse' && m.hurt + m.jailed)
    return no('La police a déjà chargé : on ne reprend pas un ordre pareil');
  if ((v === 'escort' || v === 'disperse') && !w.of(c.id, 'police').some((b) => b.on && b.work.length))
    return no('Aucun policier à envoyer : il faut un commissariat qui tourne');
  m.answer = v;
  m.squad = v === 'escort' || v === 'disperse' ? recruits(w, c) : [];
  if (v === 'escort' || v === 'disperse') call(w, c, 'march', { i: m.way[Math.floor(m.way.length / 2)] });
  return ok(`${MARCH_CHOICES[v].name} : la rue saura`);
}
/** What a computer mayor answers, by temper. */
export function temper(w: World, c: City, m: March): MarchAnswer {
  const p = c.persona,
    cops = w.of(c.id, 'police').some((b) => b.on && b.work.length);
  if (cops && levelOf(m) === 2) return p.security > -25 ? 'disperse' : 'escort';
  if (cops && p.security > 55 && p.social < 0) return 'disperse';
  if (p.skill > 45 && p.security < 40) return 'hear';
  return cops ? 'escort' : 'none';
}
