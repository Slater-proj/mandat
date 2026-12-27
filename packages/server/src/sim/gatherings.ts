/**
 * Good days. A band at the stadium, neighbours who close their street and bring down their tables, two inhabitants who
 * marry: every guest is somebody of the town, invited for a reason, who has to finish their day and walk there. The
 * bigger the town, the bigger the crowd. Nobody dances through a war, a strike day or a storm.
 */
import {
  agenda,
  type BType,
  CELLS,
  CHILD,
  cx,
  cy,
  ENTRY,
  FEAST_STYLES,
  type FeastDTO,
  type FeastKey,
  type FeastStyle,
  feastOf,
  type GatheringKind,
  HOURS,
  MAP,
  MATCH,
  type Sour,
  type StarArtId,
  starCost,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  townDay,
} from '@mandat/shared';
import { call } from './calls.ts';
import { housesOf } from './creeds.ts';
import { harm } from './hazards.ts';
import { arrest } from './mind.ts';
import { mark, remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { feastToday } from './sky.ts';
import type { Agent, Building, City, World } from './world.ts';

export interface Gathering {
  id: number;
  city: number;
  kind: GatheringKind;
  b: number;
  at: number;
  until: number;
  name: string;
  /** Invited, whether they come or not. */
  who: number[];
  pair: number[];
  way: number[];
  /** Which feast, and how it turns: see `Sour`. */
  feast?: FeastKey;
  sour?: Sour;
  /** Most people seen at once. */
  peak: number;
}
/** Below, it is dinner with friends. */
const FEW = 10,
  /** Cells of street a party closes, at most, and how far neighbours come from. */
  LONG = 5,
  NEAR = 5.5;
const BANDS = [
  'Les Volets Clos',
  'Mina Solal',
  'Orage Tranquille',
  'Les Cousins Germains',
  'Nuit Blanche 74',
  'Papier Mâché',
  'Zéphyrine',
  'La Fanfare du Dimanche',
  'Tonton Magnétique',
  'Verre d’Eau',
  'Les Sœurs Lavande',
  'Kilomètre Zéro',
];
const START = (day: number, k: GatheringKind) => day * TICKS_PER_DAY + HOURS[k][0] * TICKS_PER_HOUR;
const today = (w: World) => Math.floor(w.tick / TICKS_PER_DAY);
const grim = (w: World, c: City) =>
  c.policies.includes('martial') || !!c.stoppage || w.wars.some((k) => k.a === c.id || k.b === c.id);
const stormy = (w: World) => w.weather.kind === 'storm' || w.weather.kind === 'hail';

const idleShare = (c: City) => (c.adults ? 100 * (1 - c.employed / Math.max(1, c.adults - c.seniors)) : 0);
// --- Feasts of the calendar ------------------------------------------------------------------------
/** How a feast would go in this town: people without work, without trust, or simply sad have little to celebrate. */
export function sourness(c: City): Sour {
  // Looking for work weighs on those who are unhappy already: settlers who have just arrived still dance.
  const idle = Math.max(0, idleShare(c) - 14) * clamp((70 - c.mood) / 24, 0, 0.9),
    cross = Math.max(0, 46 - c.mood) * 1.2 + Math.max(0, 40 - c.trust) + idle,
    calm = c.feasts.guard ? 12 : 0;
  return cross > 34 + calm ? 2 : cross > 14 ? 1 : 0;
}
/** The street nearest to the town hall that can be closed, as long as the crowd needs. */
function square(w: World, hall: Building, crowd: number): number[] {
  const n = clamp(Math.ceil(crowd / 26), 3, 9),
    [x, y] = [hall.x + (hall.n >> 1), hall.y + (hall.n >> 1)];
  let best: number[] = [],
    top = 0;
  for (let i = y - 8; i <= y + 8; i++)
    for (let j = x - 8; j <= x + 8; j++) {
      const at = i * MAP + j;
      if (j < 0 || i < 0 || j >= MAP || i >= MAP || w.road[at] !== 1 || w.rail[at]) continue;
      const l = stretch(w, at, n),
        m = l[l.length >> 1],
        g = Math.min(l.length, n) - Math.hypot(cx(m) - x, cy(m) - y) * 0.3;
      if (l.length > 1 && (!best.length || g > top)) [best, top] = [l, g];
    }
  return best;
}
/** Tomorrow is a feast: the town hall puts up the garlands, and those who like company clear their evening. */
function prepareFeast(w: World, c: City, day: number) {
  const k = feastToday(w, c, day),
    hall = w.of(c.id, 'hall')[0];
  if (!k || !hall || hall.road < 0 || hall.dead) return;
  const f = feastOf(k),
    style = FEAST_STYLES[c.feasts.style];
  if (c.money < c.pop * style.cost + 1200) {
    w.say(c.id, 'life', `${c.name} n’a plus de quoi organiser : ${f.name}`);
    c.boost -= 0.8;
    return;
  }
  const sour = sourness(c),
    want = clamp(Math.round(c.pop * 0.3 * style.crowd * (sour ? 0.55 : 1)), 14, 700),
    young = k === 'halloween' || k === 'carnival' ? 40 : k === 'noel' ? 18 : 0,
    who = [...w.people(c.id)]
      .filter((a) => free(w, a) && (w.age(a) >= 12 || f.from < 19))
      .map((a) => ({
        a,
        g: a.tr.soc + (100 - a.need.fun) * 0.5 + (w.age(a) < CHILD ? young : 0) + a.trust * 0.3 + w.rng.range(0, 45),
      }))
      .sort((p, q) => q.g - p.g || p.a.id - q.a.id)
      .slice(0, want)
      .map((q) => q.a);
  if (who.length < FEW) return;
  const g = add(w, c, 'feast', hall, day, k === 'town' ? `Fête de ${c.name}` : f.name, who);
  g.at = Math.round((day * 24 + f.from) * TICKS_PER_HOUR);
  g.until = g.at + Math.round(f.hours * TICKS_PER_HOUR);
  g.feast = k;
  g.sour = sour;
  g.way = square(w, hall, want);
  w.say(c.id, 'life', `Demain à ${c.name}, ${Math.floor(f.from)} h, ${g.name} : ${f.plan}`, {
    big: c.player > 0 && k === 'town',
    ...placeOf(w, hall.id),
  });
  if (sour)
    w.say(
      c.id,
      'politics',
      sour > 1
        ? `Des appels à gâcher la fête circulent à ${c.name} : « rien à célébrer »`
        : `Beaucoup boudent la fête à ${c.name} : « ce n’est pas le moment »`,
      placeOf(w, hall.id),
    );
}
/** Half way through, a town that feels badly governed says so where everybody can hear it. */
function spoil(w: World, c: City, g: Gathering, l: Agent[], hall: Building) {
  const cross = [...l].sort((a, b) => a.trust - b.trust || a.id - b.id);
  for (const a of cross.slice(0, Math.ceil(l.length / 3))) a.trust = clamp(a.trust - 1.5);
  if (g.sour !== 2 || cross.length < FEW) {
    w.say(c.id, 'politics', `Sifflets pendant le discours du maire : ${g.name} tourne court`, placeOf(w, hall.id));
    return;
  }
  const guard = (c.cover.police ?? 0) / 100 + (c.feasts.guard ? 0.3 : 0),
    rough = cross.filter((a) => w.age(a) >= 15).slice(0, clamp(Math.round(l.length / 12), 3, 24));
  let hurt = 0,
    held = 0;
  for (const a of rough)
    if (w.rng.chance(guard * 0.35)) {
      arrest(w, a, c, 'dégradations');
      held++;
    } else {
      const v = w.rng.pick(l);
      if (w.rng.chance(0.4 - guard * 0.2) && v.id !== a.id && w.agents.has(v.id)) {
        hurt++;
        harm(w, v, w.rng.range(5, 24), 'Pris·e dans une bagarre à la fête', 'une rixe');
      }
    }
  const bill = Math.round(rough.length * 45 * (1 - Math.min(0.7, guard)));
  c.money -= bill;
  c.boost -= 1.5;
  if (rough.length > 1) call(w, c, 'brawl', { b: hall, who: rough[0], by: rough[1] });
  w.fx.push({ k: 'street', t: 'smash', x: hall.x + hall.n / 2, y: hall.y + hall.n / 2, d: hall.id });
  w.say(
    c.id,
    'crime',
    `${g.name} dégénère à ${c.name} : stands renversés, ${hurt} blessé${hurt > 1 ? 's' : ''}, ${held} interpellé${held > 1 ? 's' : ''}, ${bill} € de dégâts`,
    { big: c.player > 0, ...placeOf(w, hall.id) },
  );
}
export function setFeasts(c: City, style: FeastStyle, guard: boolean): Result {
  c.feasts = { style, guard };
  return ok(`Fêtes : ${FEAST_STYLES[style].name.toLowerCase()}${guard ? ', avec la police' : ''}`);
}
export const feastsDTO = (w: World, c: City): FeastDTO => ({
  ...c.feasts,
  next: w.opts.festivals ? agenda(w.tick, townDay(c.id, w.seed)) : [],
  sour: sourness(c),
});

const placeOf = (w: World, id: number) => {
  const b = w.buildings.get(id)!;
  return { x: b.x, y: b.y };
};
/** Name of the district, when the mayor gave it one. */
const quarterName = (c: City, q: number) => (q && c.quarters[q - 1]?.name) || 'la rue des Voisins';
function add(w: World, c: City, kind: GatheringKind, b: Building, day: number, name: string, who: Agent[]): Gathering {
  const at = START(day, kind),
    g: Gathering = {
      id: w.id(),
      city: c.id,
      kind,
      b: b.id,
      at,
      until: at + HOURS[kind][1] * TICKS_PER_HOUR,
      name,
      who: who.map((a) => a.id),
      pair: [],
      way: [],
      peak: 0,
    };
  w.gatherings.push(g);
  return g;
}
const free = (w: World, a: Agent) => !a.jail && !a.way && w.age(a) >= 5;

// --- Concerts ------------------------------------------------------------------------------------
/** Seats on the grass and in the stands: a village fills the front rows, a city fills the stadium. */
const audience = (c: City) => clamp(Math.round(c.pop * 0.32), 40, 900);
function concert(w: World, c: City, day: number, star: boolean): Gathering | null {
  const b = w.of(c.id, 'stadium').find((q) => q.on && !q.dead);
  if (!b) return null;
  const fans = [...w.people(c.id)]
    .filter((a) => free(w, a) && w.age(a) >= 12)
    .map((a) => ({ a, g: a.tr.soc + (100 - a.need.fun) * 0.6 - Math.max(0, w.age(a) - 30) + w.rng.range(0, 40) }))
    .sort((p, q) => q.g - p.g || p.a.id - q.a.id)
    .slice(0, Math.round(audience(c) * (star ? 1.3 : 1)))
    .map((q) => q.a);
  if (fans.length < FEW) return null;
  c.cool.concert = day + 12 + w.rng.int(0, 10);
  // A voice of the town sings at home rather than a band from far away.
  const own = w.stars.find((s) => s.art === 'song' && s.city === c.id && s.fame[c.id] > 45 && w.agents.has(s.id)),
    g = add(w, c, 'concert', b, day, own?.name ?? w.rng.pick(BANDS), fans);
  if (own) g.pair = [own.id];
  return g;
}
/** The mayor pays a band to come, tomorrow evening whatever the day. */
export function invite(w: World, c: City): Result {
  const cost = starCost(c.pop);
  if (c.money < cost) return no(`Il faut ${cost} €`);
  if (!w.of(c.id, 'stadium').some((q) => q.on && !q.dead)) return no('Il faut un stade en état');
  if (grim(w, c)) return no('Personne n’a le cœur à chanter en ce moment');
  if (w.gatherings.some((g) => g.city === c.id && g.kind === 'concert')) return no('Un concert est déjà prévu');
  const g = concert(w, c, today(w) + 1, true);
  if (!g) return no('La ville est trop petite pour remplir un stade');
  c.money -= cost;
  w.say(c.id, 'life', `${g.name} jouera demain soir au stade de ${c.name}, à l’invitation de la mairie`, {
    big: c.player > 0,
    ...placeOf(w, g.b),
  });
  return ok(`${g.name} arrive demain à ${HOURS.concert[0]} heures`, cost);
}

// --- Stars ---------------------------------------------------------------------------------------
/** A star presents what they have just done, tomorrow evening, at the door of a place that suits it. */
export function meetStar(w: World, c: City, a: Agent, art: StarArtId, title: string, crowd: number) {
  const day = today(w) + 1,
    where = (
      art === 'film' ? ['cinema', 'mall'] : art === 'song' ? ['mall', 'cinema', 'com'] : ['stadium', 'gym', 'mall']
    ) as BType[],
    b = where.flatMap((t) => w.of(c.id, t)).find((q) => q.on && !q.dead && q.road >= 0);
  if (!b || grim(w, c) || !w.opts.festivals || w.gatherings.some((g) => g.b === b.id)) return;
  const who = [...w.people(c.id)]
    .filter((q) => q.id !== a.id && free(w, q) && w.age(q) >= 8)
    .map((q) => ({ q, g: q.tr.soc + (100 - q.need.fun) * 0.4 + w.rng.range(0, 60) }))
    .sort((p, q) => q.g - p.g || p.q.id - q.q.id)
    .slice(0, clamp(Math.round(crowd), 12, 140))
    .map((o) => o.q);
  if (who.length < FEW) return;
  const g = add(w, c, 'meet', b, day, `${w.name(a)} (« ${title} »)`, [a, ...who]);
  g.pair = [a.id];
  w.say(c.id, 'life', `Demain à ${HOURS.meet[0]} h, ${w.name(a)} vient présenter « ${title} » à ${c.name}`, {
    who: a.id,
    ...placeOf(w, b.id),
  });
}

// --- Street parties ------------------------------------------------------------------------------
/** A straight stretch of plain street in front of a house, without a crossing in the middle of the tables. */
function stretch(w: World, from: number, long = LONG): number[] {
  const plain = (i: number) => i >= 0 && i < CELLS && w.road[i] === 1 && !w.rail[i],
    // Neither a crossing nor a bend: tables and stalls need a straight kerb.
    open = (i: number, d: number) =>
      plain(i) && plain(i - d) && plain(i + d) && [1, MAP].every((e) => e === d || !(w.road[i + e] || w.road[i - e]));
  let best: number[] = [];
  for (const d of [1, MAP]) {
    if (!open(from, d)) continue;
    const l = [from];
    for (const s of [1, -1])
      for (let i = from + d * s, n = 0; n < long / 2 && l.length < long && open(i, d); i += d * s, n++)
        s > 0 ? l.push(i) : l.unshift(i);
    if (l.length > best.length) best = l;
  }
  return best;
}
function party(w: World, c: City, day: number): Gathering | null {
  const homes = w.of(c.id, 'res').filter((b) => b.road >= 0 && !b.dead && b.res.length);
  let best: { b: Building; way: number[]; who: Agent[] } | null = null;
  // Out of a few streets, the one with the most neighbours.
  for (let t = 0; t < 10 && homes.length; t++) {
    const b = w.rng.pick(homes);
    if (w.road[b.road] !== 1) continue;
    const way = stretch(w, b.road);
    if (way.length < 3) continue;
    const m = way[way.length >> 1],
      who = homes
        .filter((q) => Math.hypot(q.x + q.n / 2 - cx(m), q.y + q.n / 2 - cy(m)) < NEAR)
        .flatMap((q) => q.res)
        .map((id) => w.agents.get(id))
        .filter((a): a is Agent => !!a && free(w, a) && a.tr.soc > 20)
        .slice(0, way.length * 26);
    if (who.length > (best?.who.length ?? FEW - 1)) best = { b, way, who };
  }
  if (!best) return null;
  c.cool.block = day + 7 + w.rng.int(0, 10);
  const g = add(w, c, 'street', best.b, day, quarterName(c, w.quarter[best.b.road]), best.who);
  g.way = best.way;
  return g;
}

// --- Weddings ------------------------------------------------------------------------------------
/** Two inhabitants set a date: next Saturday, or the first free afternoon after it. */
export function betroth(w: World, a: Agent, o: Agent): boolean {
  const c = w.cities[a.city],
    church = a.faith && a.faith === o.faith ? housesOf(w, c, a.faith).find((b) => b.on) : undefined,
    b = church ?? w.of(c.id, 'hall')[0];
  if (!b || a.city !== o.city) return false;
  let day = today(w) + 1;
  while (day % 7 < 5 || w.gatherings.some((g) => g.b === b.id && Math.floor(g.at / TICKS_PER_DAY) === day)) day++;
  if (day > today(w) + 21) return false;
  const guests = new Set<number>();
  // Family first, then friends, then those they see every day: the stairs, the workshop.
  for (const q of [a, o]) for (const id of [...q.parents, ...q.kids, ...q.friends.map((f) => f[0])]) guests.add(id);
  for (const q of [a, o])
    for (const id of [...(w.buildings.get(q.home)?.res ?? []), ...(w.buildings.get(q.job)?.work ?? [])].slice(0, 26))
      guests.add(id);
  guests.delete(a.id);
  guests.delete(o.id);
  const who = [a, o, ...[...guests].map((id) => w.agents.get(id)!).filter((q) => q?.city === c.id && free(w, q))],
    g = add(w, c, 'wedding', b, day, `${w.name(a)} et ${w.name(o)}`, who.slice(0, 60));
  g.pair = [a.id, o.id];
  w.say(c.id, 'life', `${g.name} se marieront ${day % 7 === 5 ? 'samedi' : 'dimanche'}`, { who: a.id });
  return true;
}

// --- The day itself ------------------------------------------------------------------------------
export function gatheringsDaily(w: World, c: City) {
  if (c.pop < 60 || !w.opts.festivals || grim(w, c)) return;
  const day = today(w) + 1;
  if (feastToday(w, c, day)) return prepareFeast(w, c, day);
  if (day % 7 < 5) return;
  // The day of the match belongs to the players: bands come on another one.
  if (c.pop > 140 && day % 7 !== MATCH.day && (c.cool.concert ?? 0) <= day && w.rng.chance(0.7))
    concert(w, c, day, false);
  if ((c.cool.block ?? 0) <= day && w.weather.temp > 7 && w.rng.chance(0.4)) party(w, c, day);
}
/** What waits for this citizen: the gathering, and the hours it still lasts. */
export function awaited(w: World, a: Agent): { g: Gathering; h: number } | null {
  for (const g of w.gatherings)
    if (
      g.city === a.city &&
      w.tick >= g.at - TICKS_PER_HOUR &&
      w.tick < g.until - TICKS_PER_HOUR / 2 &&
      g.who.includes(a.id)
    )
      return { g, h: (g.until - w.tick) / TICKS_PER_HOUR };
  return null;
}
/** How much they want to be there. Nobody misses their own wedding. */
export const eager = (g: Gathering, a: Agent) =>
  g.pair.includes(a.id)
    ? 220
    : g.kind === 'wedding'
      ? 120
      : (g.kind === 'concert' ? 78 : g.kind === 'feast' ? (g.sour ? 62 : 80) : 82) + a.tr.soc * 0.3;
/** Everybody who chose to be there, those still on their way included. */
const guests = (w: World, g: Gathering): Agent[] =>
  g.who.map((id) => w.agents.get(id)).filter((a): a is Agent => a?.act === 'gather' && a.at === g.b);
/** Those one can see there now. */
export const attending = (w: World, g: Gathering): Agent[] => guests(w, g).filter((a) => !w.onTheWay(a.id));
const IDLE = new Set<Agent['act']>(['home', 'leisure', 'social', 'eat', 'shop', 'wander']);
/** An hour before, the guests look at the clock: nobody is late because of a cup of coffee. */
function ring(w: World, g: Gathering) {
  for (const id of g.who) {
    const a = w.agents.get(id);
    if (!a || a.jail || a.next <= w.tick + 1 || a.act === 'gather') continue;
    // Nobody sleeps through their own wedding.
    if (g.pair.includes(id) && !w.onTheWay(id)) {
      w.wake(a, w.tick + 1);
      continue;
    }
    // Whoever just left for somewhere gets there first.
    if (w.tick - a.since < 8) continue;
    if (IDLE.has(a.act) && a.next > g.at) w.wake(a, w.tick + 1 + (id % 4));
  }
}
export function gatheringsHourly(w: World) {
  if (!w.gatherings.length) return;
  w.gatherings = w.gatherings.filter((g) => {
    const c = w.cities[g.city],
      b = w.buildings.get(g.b);
    if (!c.founded || !b || b.dead || g.pair.some((id) => !w.agents.has(id))) return false;
    if (w.tick === g.at - TICKS_PER_HOUR || (w.tick === g.at && g.pair.length)) ring(w, g);
    if (w.tick < g.at) return true;
    const l = guests(w, g);
    g.peak = Math.max(g.peak, l.length);
    if (w.tick === g.at && (grim(w, c) || (g.kind !== 'wedding' && g.kind !== 'meet' && stormy(w)))) {
      w.say(
        c.id,
        'life',
        `${LOST[g.kind]} à ${c.name} : ${stormy(w) ? 'le ciel s’en est mêlé' : 'l’heure n’y est pas'}`,
      );
      c.boost -= 0.5;
      return false;
    }
    if (g.sour && w.tick === g.at + 2 * TICKS_PER_HOUR) spoil(w, c, g, l, b);
    if (w.tick < g.until) return true;
    over(w, c, g, l, b);
    return false;
  });
}
const LOST: Record<GatheringKind, string> = {
  concert: 'Concert annulé',
  street: 'Fête de quartier annulée',
  wedding: 'Mariage reporté',
  feast: 'Fête annulée',
  meet: 'Rencontre annulée',
};
function over(w: World, c: City, g: Gathering, l: Agent[], b: Building) {
  const at = { x: b.x, y: b.y };
  if (g.kind === 'wedding') {
    const [a, o] = g.pair.map((id) => w.agents.get(id)!);
    if (a.partner !== o.id) return;
    for (const [p, q] of [
      [a, o],
      [o, a],
    ])
      mark(w, p, `Mariage avec ${w.name(q)}`);
    w.say(c.id, 'life', `${g.name} se sont mariés devant ${g.peak} personnes`, { who: a.id });
    return;
  }
  if (g.peak < FEW) return;
  if (g.kind === 'meet') {
    c.boost += clamp((g.peak / Math.max(1, c.pop)) * 5, 0.1, 0.8);
    w.say(c.id, 'life', `${g.peak} personnes pour voir ${g.name} à ${c.name}`, { ...at, who: g.pair[0] });
    return;
  }
  if (g.kind === 'feast') {
    const f = feastOf(g.feast!),
      style = FEAST_STYLES[c.feasts.style];
    if (!g.sour)
      c.boost +=
        f.joy *
        style.joy *
        (c.policies.includes('traditions') ? 1.5 : 1) *
        Math.min(1.5, w.opts.festivals) *
        clamp((g.peak / Math.max(1, c.pop)) * 6, 0.4, 1.2);
    // Stall keepers did well too: the town takes its share.
    c.money += Math.round(g.peak * (g.sour ? 0.4 : 1.6));
    w.say(
      c.id,
      'life',
      `${g.name} : ${g.peak} personnes ${g.sour ? 'seulement ' : ''}devant la mairie de ${c.name}`,
      at,
    );
    return;
  }
  // What stays of it: a lighter town, in proportion to those who came.
  c.boost += clamp((g.peak / Math.max(1, c.pop)) * (g.kind === 'concert' ? 9 : 6), 0.3, 2.4);
  if (g.kind === 'concert') {
    let till = 0;
    for (const a of l) {
      const pay = Math.min(ENTRY, Math.max(0, a.money));
      a.money -= pay;
      till += pay;
    }
    // The band leaves with the other half.
    c.money += Math.round(till / 2);
    w.say(c.id, 'life', `${g.peak} personnes au stade de ${c.name} pour ${g.name}`, at);
  } else w.say(c.id, 'life', `${g.peak} voisins ont partagé leur table dans la rue à ${c.name}`, at);
}
/** The end of an evening for one guest. */
export function enjoyed(w: World, a: Agent) {
  const g = w.gatherings.find((q) => q.city === a.city && q.b === a.at && q.who.includes(a.id)),
    n = a.need;
  n.fun = clamp(n.fun + 45);
  n.social = clamp(n.social + 35);
  if (!g) {
    // Stopped in the street by a familiar face: see stars.ts.
    const s = w.stars.find((q) => q.crowd.includes(a.id));
    if (s) remember(w, a, `A rencontré ${s.name} en vrai`, 10);
    return;
  }
  if (g.kind === 'meet') {
    if (g.pair[0] !== a.id) remember(w, a, `A vu ${g.name} de tout près`, 12);
  } else if (g.kind === 'concert') remember(w, a, `Concert de ${g.name} au stade`, 14);
  else if (g.kind === 'feast')
    remember(w, a, g.sour === 2 ? `${g.name}, gâchée par des bagarres` : g.name, g.sour ? 2 : 13);
  else if (g.kind === 'street') remember(w, a, 'Fête avec les voisins, au milieu de la rue', 12);
  else
    remember(
      w,
      a,
      g.pair.includes(a.id) ? 'Le jour de mon mariage' : `Mariage de ${g.name}`,
      g.pair.includes(a.id) ? 40 : 14,
    );
}
