/**
 * The long run: cities climb from hamlet to megalopolis, fall back, disappear under the trees and are founded again on
 * their own ruins. The region goes through eras nobody decided. What drives the wheel is memory: people who have lived
 * through a war hold their mayor back, and when the last of them is gone, war becomes thinkable again.
 */

import {
  AGES,
  ageGift,
  ageOf,
  CELLS,
  CRAFT_IDS,
  craftLevel,
  cx,
  cy,
  ERAS,
  type EraId,
  type FallWhy,
  MAP,
  orbital,
  SALVAGE,
} from '@mandat/shared';
import { unitsOf } from './battle.ts';
import { subdue } from './bonds.ts';
import { attractiveness, GHOST } from './city.ts';
import { fame, mayorOf } from './crafts.ts';
import { rel } from './crises.ts';
import { blankCity, found } from './engine.ts';
import { lose } from './exile.ts';
import { connect, rejoin } from './governor.ts';
import { belligerence, grudge, tale } from './heritage.ts';
import { household, mark, moveCity, remember, removeAgent, setJob, vacate } from './people.ts';
import { lootClosed } from './plunder.ts';
import { install, newDeputy } from './politics.ts';
import { dropQuarter } from './quarters.ts';
import { clamp } from './rng.ts';
import { dropRoute } from './routes.ts';
import { abandon, restore } from './works.ts';
import type { Building, City, World } from './world.ts';

export const lore = (c: City) => CRAFT_IDS.reduce((n, k) => n + craftLevel(c.crafts[k]), 0);
/** Effect of the current era on the appetite for war, and on newcomers. */
export const tide = (w: World) => ERAS[w.era.k];

// --- Ages ------------------------------------------------------------------------------------
function ageing(w: World, c: City) {
  const now = ageOf(c.pop, lore(c), c.age);
  if (now === c.age) return;
  const up = now > c.age;
  c.age = now;
  if (!up) {
    c.boost -= 4;
    w.say(c.id, 'city', `${c.name} n’est plus une ${AGES[now + 1].name.toLowerCase()} : la ville se vide`, {
      big: true,
    });
    return;
  }
  if (now <= c.best) return;
  c.best = now;
  tale(w, c, `${c.name} devient ${AGES[now].name.toLowerCase()}`);
  c.money += ageGift(now);
  c.boost += 5;
  fame(w, mayorOf(w, c), 40 * now);
  for (const a of w.people(c.id))
    if (w.rng.chance(0.15)) remember(w, a, `${c.name} est devenue ${AGES[now].name.toLowerCase()}`, 10);
  w.say(
    c.id,
    'city',
    `${c.name} change d’âge : ${AGES[now].name}. La région verse ${ageGift(now).toLocaleString('fr-FR')} €`,
    {
      big: true,
    },
  );
}
/** Share of adults who have lived through a war, 0 to 1. */
function witnesses(w: World, c: City) {
  if (c.scar < 0) return void (c.witness = 0);
  let n = 0,
    all = 0;
  const since = (w.day - c.scar) / 24;
  for (const a of w.people(c.id)) {
    const age = w.age(a);
    if (age < 18) continue;
    all++;
    if (age - since >= 6) n++;
  }
  c.witness = all ? n / all : 0;
}

// --- Eras ------------------------------------------------------------------------------------
function era(w: World): EraId {
  const l = w.cities.filter((c) => c.founded),
    pop = l.reduce((n, c) => n + c.pop, 0),
    peace = w.day - Math.max(0, ...w.cities.map((c) => c.scar)),
    recent = (d: number) => w.lost.some((q) => q.why !== 'absorbed' && w.day - q.to < d),
    pairs = l.flatMap((a, i) => l.slice(i + 1).map((b) => [a, b] as const));
  // With nobody left, only two things can be true: it is over, or it has not begun.
  if (!l.length) return w.lost.length ? 'ashes' : 'dawn';
  if (w.dim > 18) return 'ashes';
  if (w.wars.length) return 'war';
  if (['ashes', 'war'].includes(w.era.k) || (w.era.k === 'rebirth' && w.day - w.era.since < 72)) return 'rebirth';
  if (pairs.some(([a, b]) => a.heads && b.heads && !a.allies.includes(b.id))) return 'cold';
  if (l.some((c) => c.orbit.cur || orbital(c.orbit.done) > (w.era.k === 'stars' ? 0 : 1))) return 'stars';
  if (pop < 700 && w.day < 240) return 'dawn';
  const bond = pairs.length ? pairs.reduce((n, [a, b]) => n + (a.relations[b.id] ?? 50), 0) / pairs.length : 50,
    mood = l.reduce((n, c) => n + c.mood * c.pop, 0) / Math.max(1, pop);
  if (bond < 42 || pairs.some(([a, b]) => Math.max(a.rancor[b.id], b.rancor[a.id]) > 45)) return 'rivalry';
  if (mood > 61 && peace > 72 && !recent(96)) return 'golden';
  return 'rise';
}
function eraDaily(w: World) {
  const k = era(w);
  // An era is not a mood: apart from disasters, it lasts at least half a year.
  if (k === w.era.k || (w.day - w.era.since < 12 && !['war', 'ashes'].includes(k))) return;
  w.era.log.push([w.era.k, w.era.since]);
  if (w.era.log.length > 40) w.era.log.shift();
  w.era.k = k;
  w.era.since = w.day;
  const c = w.cities.find((q) => q.founded);
  if (c) w.say(c.id, 'region', `Une époque commence : ${ERAS[k].name}. ${ERAS[k].desc}`, { big: true });
}

// --- Falling, absorbing, breaking away, starting again -----------------------------------------
const site = (w: World, i: number) => w.sites[i];
/** The city leaves the map: contracts, soldiers and offices are gone. Land and walls are dealt with by the caller. */
function close(w: World, c: City, why: FallWhy, by?: City) {
  w.lost.push({
    city: c.id,
    name: c.name,
    from: c.since,
    to: w.day,
    peak: c.peak,
    why,
    ...(by ? { by: by.name } : {}),
  });
  if (w.lost.length > 30) w.lost.shift();
  w.wars = w.wars.filter((k) => k.a !== c.id && k.b !== c.id);
  w.treaties = w.treaties.filter((t) => t.a !== c.id && t.b !== c.id);
  lootClosed(w, c, by && why !== 'razed' ? by : undefined);
  w.contracts = w.contracts.filter((k) => k.winner !== c.id);
  for (const u of unitsOf(w, c.id)) w.units.delete(u.id);
  for (const p of w.players) {
    if (p.city === c.id) {
      lose(w, p, c);
      if (p.quest?.city === c.id) p.quest = null;
    }
    if (p.home === c.id) p.home = by?.id ?? w.cities.find((q) => q.founded && q !== c)?.id ?? c.id;
    p.shops = p.shops.filter((id) => w.buildings.get(id)?.city !== c.id || by);
  }
  for (const o of w.cities) {
    o.allies = o.allies.filter((q) => q !== c.id);
    if (o !== c) {
      o.relations[c.id] = 50;
      o.rancor[c.id] = 0;
    }
  }
  // Debts, districts and lines die with the town hall.
  c.loans = [];
  // What others owed goes to the conqueror, who forgives its own debt. With nobody left to collect, the debt is gone.
  for (const o of w.cities)
    o.loans = o.loans.filter((l) => {
      if (l.k !== 'city' || l.from !== c.id) return true;
      if (!by || by === o) return false;
      l.from = by.id;
      return true;
    });
  for (const q of [...c.quarters]) dropQuarter(w, c, q.id);
  for (const r of w.routes.filter((q) => q.city === c.id)) dropRoute(w, c, r.id);
  c.founded = false;
  c.player = 0;
  c.pop = 0;
  w.bVersion++;
}
/** Everybody leaves, the walls stay, and the forest gets to work. */
export function fall(w: World, c: City, why: FallWhy, by?: City) {
  const homes = w.cities.filter((o) => o.founded && o !== c && o !== by);
  for (const a of [...w.people(c.id)]) {
    if (!w.agents.has(a.id) || a.city !== c.id) continue;
    const fam = household(w, a),
      to = homes.filter((o) => o.linked && o.cap - o.pop > fam.length)[0];
    if (!to) {
      for (const f of fam) removeAgent(w, f);
      continue;
    }
    moveCity(w, fam, to);
    to.pop += fam.length;
    for (const f of fam)
      mark(w, f, `A quitté ${c.name}, ${why === 'emptied' ? 'la dernière lumière éteinte' : 'chassé·e par la guerre'}`);
  }
  for (const b of [...w.buildings.values()]) {
    if (b.city !== c.id) continue;
    if (b.type === 'hall') w.wreck(b);
    else {
      abandon(w, b);
      if (why === 'razed') b.hp = Math.min(b.hp, w.rng.range(5, 70));
    }
  }
  close(w, c, why, by);
  for (let i = 0; i < CELLS; i++)
    if (w.owner[i] === c.id + 1) {
      w.owner[i] = 0;
      w.touch(i);
    }
  const near = homes[0] ?? by;
  if (near) w.say(near.id, 'region', `${c.name} n’existe plus. La forêt fera le reste.`, { big: true, x: c.x, y: c.y });
}
/** Moves land, walls and people from one city to another wherever `pick` says so. */
function hand(w: World, from: City, to: City, pick: (x: number, y: number) => boolean) {
  for (let i = 0; i < CELLS; i++)
    if (w.owner[i] === from.id + 1 && pick(cx(i), cy(i))) {
      w.owner[i] = to.id + 1;
      // Districts belong to the town hall that drew them.
      w.quarter[i] = 0;
      w.touch(i);
    }
  const moved = new Set<number>();
  for (const b of w.buildings.values())
    if (b.city === from.id && pick(b.x, b.y)) {
      b.city = to.id;
      moved.add(b.id);
      w.dirtyBuildings.add(b.id);
    }
  w.bVersion++;
  for (const a of [...w.people(from.id)]) {
    const b = w.buildings.get(a.home);
    if (b ? !moved.has(b.id) : !pick(from.x, from.y)) continue;
    if (a.gang) {
      a.gang = 0;
      for (const g of from.gangs) g.members = g.members.filter((q) => q !== a.id);
    }
    vacate(w, a);
    a.city = to.id;
    w.agents.moves++;
    a.bond = 0;
    a.vote = '';
    // Work on the other side of a border is lost.
    if (a.job && w.buildings.get(a.job)?.city !== to.id) setJob(w, a, null);
  }
  for (const a of w.agents.values()) {
    const b = a.job ? w.buildings.get(a.job) : undefined;
    if (b && b.city !== a.city) setJob(w, a, null);
  }
  // A line that lost a stop to the other side is closed: its own mayor can draw it again.
  for (const r of w.routes.filter((q) => q.city === from.id && q.stops.some((i) => w.owner[i] === to.id + 1)))
    dropRoute(w, from, r.id);
}
/** The winner keeps everything: walls, land and people, who do not forget. This is how a megalopolis is born. */
export function absorb(w: World, by: City, c: City) {
  const name = c.name,
    H = w.of(c.id, 'hall')[0],
    all = c.pop;
  c.mayorAgent = c.deputy.agent = 0;
  for (const u of [...unitsOf(w, c.id)]) w.units.delete(u.id);
  hand(w, c, by, () => true);
  if (H) {
    // One town hall is enough: the other becomes a house for the arts.
    for (const id of [...H.work]) {
      const a = w.agents.get(id);
      if (a) setJob(w, a, null);
    }
    H.type = 'culture';
    H.owner = 0;
    w.dirtyBuildings.add(H.id);
  }
  for (const a of w.people(by.id)) {
    const b = w.buildings.get(a.home);
    if (b && Math.hypot(b.x - c.x, b.y - c.y) < Math.hypot(b.x - by.x, b.y - by.y)) {
      a.trust = clamp(a.trust - 30);
      remember(w, a, `${name} a été absorbée par ${by.name}`, -26);
    }
  }
  by.money += Math.max(0, c.money * 0.6);
  by.pop += all;
  for (const k of CRAFT_IDS) by.crafts[k] = Math.max(by.crafts[k], c.crafts[k]);
  close(w, c, 'absorbed', by);
  w.say(by.id, 'region', `${by.name} absorbe ${name} : ${all} habitants changent de maire`, { big: true });
}
/** A conquered city that hates its masters takes its independence back. */
export function secede(w: World, from: City, id: number, name: string) {
  const { folk, tales } = w.cities[id],
    c = reset(w, id, name),
    near = (x: number, y: number) => Math.hypot(x - c.x, y - c.y) < Math.hypot(x - from.x, y - from.y);
  hand(w, from, c, near);
  const old = w.of(c.id, 'culture').find((b) => b.x === c.x + 1 && b.y === c.y + 1);
  c.founded = true;
  c.name = name;
  c.linked = from.linked;
  if (old) {
    for (const k of [...old.work]) {
      const a = w.agents.get(k);
      if (a) setJob(w, a, null);
    }
    old.type = 'hall';
    old.dead = 0;
    w.dirtyBuildings.add(old.id);
    w.bVersion++;
  } else {
    clear(w, c);
    w.addBuilding(c.id, 'hall', c.x + 1, c.y + 1).ready = 0;
  }
  c.pop = [...w.people(c.id)].length;
  for (const k of CRAFT_IDS) c.crafts[k] = from.crafts[k] * 0.8;
  const m = [...w.people(c.id)]
    .filter((a) => w.age(a) > 28 && !a.jail)
    .sort((a, b) => a.trust - b.trust || a.id - b.id)[0];
  install(w, c, 0, m?.id ?? 0, []);
  newDeputy(w, c);
  // Conquered, not converted: they come back with their own past.
  Object.assign(c, { folk, tales });
  c.rancor[from.id] = 0;
  grudge(w, c, from.id, 55, 'yoke');
  tale(w, c, `${name} reprend son indépendance à ${from.name}`);
  rel(w, c, from.id, -30);
  from.pop -= c.pop;
  from.boost -= 6;
  w.say(c.id, 'region', `${name} proclame son indépendance de ${from.name}`, { big: true, x: c.x, y: c.y });
}
/** A blank page for a site, keeping what does not belong to the people who lived there. */
export function reset(w: World, id: number, name: string): City {
  const c = w.cities[id];
  Object.assign(c, blankCity(w, id, name), { since: w.day });
  return c;
}
/** Room for a square and a town hall in the middle of the ruins. */
export function clear(w: World, c: City) {
  for (let y = c.y - 1; y < c.y + 5; y++)
    for (let x = c.x - 1; x < c.x + 5; x++) {
      const i = y * MAP + x,
        b = w.buildings.get(w.at[i]);
      if (b) w.removeBuilding(b);
      if (w.rubble[i]) w.clearRuin(w.rubble[i]);
      w.wall[i] = 0;
      w.tree[i] = 0;
      // Neighbours may have run a street across the ruins.
      if (w.road[i]) w.setRoad(i, 0);
      if (w.rail[i]) w.rail[i] = 0;
      if (w.span[i]) w.span[i] = w.over[i] = 0;
      w.touch(i);
    }
  w.railVersion++;
}
/** Site where a city can start: empty, and nobody else's land. */
export const vacant = (w: World) =>
  w.cities.find((c) => !c.founded && !(w.owner[c.y * MAP + c.x] && w.owner[c.y * MAP + c.x] !== c.id + 1));
/** Settlers arrive where a city used to be. They find walls, and a few books. */
export function resettle(w: World, c: City, name: string, player = 0) {
  const old = [...w.lost].reverse().find((q) => q.city === c.id),
    know = c.crafts;
  if (old) {
    reset(w, c.id, name);
    clear(w, c);
    for (let i = 0; i < CELLS; i++)
      if (!w.owner[i] && Math.hypot(cx(i) - c.x, cy(i) - c.y) < 15) {
        w.owner[i] = c.id + 1;
        w.touch(i);
      }
    for (const k of CRAFT_IDS) c.crafts[k] = Math.round(know[k] * 0.25);
  }
  c.since = w.day;
  // The first roofs are made of what the ruins still give.
  if (old) c.matter = SALVAGE;
  found(w, c, name, player);
  if (!old) return;
  // The best preserved houses are opened up first.
  const l: Building[] = [...w.buildings.values()].filter(
    (b) => b.city === c.id && b.dead && b.type === 'res' && b.hp > 45,
  );
  for (const b of l.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).slice(0, 8))
    restore(w, b);
  rejoin(w, c);
  connect(w, c);
  w.say(c.id, 'region', `Des familles s’installent dans les ruines de ${old.name} et fondent ${name}`, {
    big: true,
    x: c.x,
    y: c.y,
  });
}
/** A handful of people in the ruins of a real town, who would rather be anywhere else. */
const dying = (c: City) => c.peak >= GHOST * 2 && c.pop < Math.min(90, c.peak * 0.15) && attractiveness(c) < 42;
const settles = (o: City) => o.pop > 300 && o.money > 8000 && belligerence(o) > 1.2;
const RENEW = ['Nouvelle-', 'Haute-', 'Belle-', 'Sainte-'];
export function agesDaily(w: World) {
  for (const c of w.cities) {
    if (!c.founded) {
      const old = [...w.lost].reverse().find((q) => q.city === c.id),
        s = site(w, c.id);
      if (
        !old ||
        old.why === 'absorbed' ||
        w.day - old.to < 60 ||
        !w.rng.chance(0.012 * tide(w).come * w.opts.immigration)
      )
        continue;
      if (vacant(w) !== c || w.fallout[s.y * MAP + s.x] > 20 || w.agents.size > w.opts.people - 60) continue;
      const root = old.name.replace(/^(Nouvelle|Haute|Belle|Sainte)-/, '');
      resettle(w, c, `${w.rng.pick(RENEW)}${root}`.slice(0, 24));
      // Rich and hungry neighbours send ships and a governor rather than condolences.
      const lord = w.cities.find((o) => o.founded && o !== c && !o.player && !o.bond && settles(o));
      if (lord && w.rng.chance(0.6)) {
        c.folk = lord.folk;
        subdue(w, lord, c, 'colony');
      }
      continue;
    }
    c.peak = Math.max(c.peak, c.pop);
    if (w.day % 4 === 0) {
      ageing(w, c);
      witnesses(w, c);
    }
    // A hamlet that never grew ends when its last inhabitant does. A player's empty site is only waiting for its first.
    c.lean = (c.peak >= 60 ? c.pop < 9 || dying(c) : !c.pop && !c.player) ? c.lean + 1 : 0;
    // A mayor of flesh and blood hears about it in time to do something.
    const last = c.player && c.pop >= 9 ? 24 : 12;
    if (c.pop && c.lean === last / 2)
      w.say(
        c.id,
        'city',
        `${c.name} se vide. Si la vie n’y redevient pas supportable, les dernières familles partiront`,
        {
          big: true,
        },
      );
    if (c.lean >= last) fall(w, c, w.fallout[c.y * MAP + c.x] > 40 ? 'burnt' : 'emptied');
  }
  // Conquered cities remember their name.
  for (const q of w.lost) {
    if (q.why !== 'absorbed' || w.cities[q.city].founded) continue;
    const s = site(w, q.city),
      m = w.cities[w.owner[s.y * MAP + s.x] - 1];
    if (!m?.founded || w.day - q.to < 48 || w.wars.length) continue;
    const anger = (48 - m.mood) / 100 + (m.rule - 55) / 260 + m.dissent / 400 - w.units.size / 1500;
    if (anger > 0 && w.rng.chance(anger * 0.05)) {
      secede(w, m, q.city, q.name);
      break;
    }
  }
  eraDaily(w);
}
/** A war just ended: from now on, those who were there will remember. */
export const scarred = (w: World, ...l: City[]) => {
  for (const c of l) c.scar = w.day;
};
