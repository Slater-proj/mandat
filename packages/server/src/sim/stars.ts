/**
 * Famous people. Nobody is born a star here: an inhabitant with charm, ambition and a stage to climb on gets noticed, puts
 * out a film, an album or a performance, and is recognised in the street, then in the next town. Fame brings money and
 * guards, who are inhabitants too and walk at their side; it brings strangers who stop them at the door of a shop. Very
 * rarely, in a town full of anger, one of these strangers has a weapon.
 */
import {
  ADULT,
  BACK_DAYS,
  type BType,
  CHILD,
  ESCORT_COST,
  GUARD_PAY,
  guardsFor,
  KNOWN,
  MEDAL_COST,
  STAR_ARTS,
  STAR_EACH,
  STAR_MOST,
  type StarAct,
  type StarArtId,
  type StarDTO,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import { call } from './calls.ts';
import { meetStar } from './gatherings.ts';
import { harm } from './hazards.ts';
import { arrest, complete, go } from './mind.ts';
import { mark, remember, setJob } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Act, Agent, Building, City, World } from './world.ts';

export interface Star {
  id: number;
  art: StarArtId;
  /** What people know them for, kept for the day they are gone. */
  name: string;
  city: number;
  fame: number[];
  last: string;
  /** Day the next work comes out. */
  due: number;
  guards: number[];
  escort: boolean;
  medal: boolean;
  asked: number;
  /** Day from which strangers may stop them again, the building in front of which they do, and who they are. */
  rest: number;
  spot: number;
  crowd: number[];
}

/** Places a career needs in town before anybody notices it. */
const STAGE: Record<StarArtId, BType[]> = {
  film: ['cinema'],
  song: ['stadium', 'gym', 'esplanade', 'park'],
  sport: ['stadium', 'gym', 'pitch', 'sports'],
};
/** Where strangers may stop somebody: places with a door on the street, open to everybody. */
const PUBLIC = new Set<Act>(['leisure', 'shop', 'eat', 'social', 'gather']);
const NEAR = 9;
/** Odds of an attempt for an hour in the crowd, at the height of fame and in a town at its worst. */
const DARK = 0.05;

const today = (w: World) => Math.floor(w.tick / TICKS_PER_DAY);
const starOf = (w: World, id: number) => w.stars.find((s) => s.id === id);
export const fameAt = (w: World, id: number, city: number) => starOf(w, id)?.fame[city] ?? 0;
const adults = (w: World, a: Agent) => w.age(a) >= ADULT && !a.jail && !a.way && !a.gang;
const placeOf = (b: Building) => ({ x: b.x, y: b.y });

// --- A career --------------------------------------------------------------------------------------
/** Somebody gets noticed: charm first, then the will to be seen. Those who already run something have no time for it. */
function discover(w: World) {
  const people = w.agents.size;
  if (w.stars.length >= Math.min(STAR_MOST, Math.floor(people / STAR_EACH) + (people > 240 ? 1 : 0))) return;
  if (!w.rng.chance(0.12)) return;
  const c = w.rng.pick(w.cities.filter((q) => q.founded && q.pop > 120));
  if (!c) return;
  const arts = (Object.keys(STAGE) as StarArtId[]).filter(
    (k) =>
      STAGE[k].some((t) => w.of(c.id, t).some((b) => b.on)) && !w.stars.some((s) => s.art === k && s.city === c.id),
  );
  if (!arts.length) return;
  const art = w.rng.pick(arts),
    busy = new Set([
      c.boss,
      c.mayorAgent,
      c.deputy.agent,
      ...c.press.l.map((q) => q.chief),
      ...w.stars.map((s) => s.id),
    ]);
  let best: Agent | undefined,
    top = 118;
  for (const a of w.people(c.id)) {
    const age = w.age(a);
    if (!adults(w, a) || busy.has(a.id) || age > (art === 'sport' ? 32 : 58) || a.need.health < 60) continue;
    const v =
      a.tr.cha +
      a.tr.amb * 0.5 +
      (a.goal === 'star' ? 26 : 0) +
      (art === 'sport' ? a.tr.con : a.tr.soc) * 0.4 +
      ((a.id * 7919) % 17);
    if (v > top) [best, top] = [a, v];
  }
  if (!best) return;
  const s: Star = {
    id: best.id,
    art,
    name: w.name(best),
    city: c.id,
    fame: w.cities.map((q) => (q.id === c.id ? 24 : 4)),
    last: '',
    due: today(w) + 2 + w.rng.int(0, 4),
    guards: [],
    escort: false,
    medal: false,
    asked: 0,
    rest: 0,
    spot: 0,
    crowd: [],
  };
  w.stars.push(s);
  best.goal = 'star';
  mark(w, best, `Se fait remarquer : ${STAR_ARTS[art].name.toLowerCase()}`);
  w.say(c.id, 'life', `${s.name}, de ${c.name}, se fait remarquer : une future ${STAR_ARTS[art].who} ?`, {
    who: best.id,
  });
}
/** A new film, album or performance. It may be a triumph, and it may be a flop. */
function release(w: World, s: Star, a: Agent) {
  const art = STAR_ARTS[s.art],
    luck = w.rng.range(-1, 1) + (a.tr.cha - 50) / 90 + (a.tr.con - 50) / 160,
    gain = luck > 0.35 ? 21 : luck > -0.35 ? 10 : -6;
  s.last = w.rng.pick(art.titles.filter((t) => t !== s.last));
  s.due = today(w) + 9 + w.rng.int(0, 7);
  s.fame = s.fame.map((f, i) => {
    // The neighbours hear of it through trade, roads and friends in common.
    const near = i === s.city ? 1 : 0.35 + (w.cities[s.city].relations[i] ?? 50) / 160;
    return w.cities[i]?.founded ? clamp(f + gain * near * (1 - f / 130)) : 0;
  });
  a.money += Math.max(0, gain) * 60 + s.fame[s.city] * 9;
  const c = w.cities[s.city],
    said = gain > 10 ? 'triomphe avec' : gain > 0 ? 'présente' : 'déçoit avec';
  remember(w, a, `${s.last} : ${gain > 10 ? 'un triomphe' : gain > 0 ? 'un bel accueil' : 'un échec'}`, gain * 1.5);
  w.say(c.id, 'life', `${s.name} ${said} ${art.work} « ${s.last} »`, {
    who: a.id,
    big: gain > 10 && c.player > 0,
  });
  if (gain > 0) meetStar(w, c, a, s.art, s.last, 14 + s.fame[s.city] * 0.9 + c.pop * 0.05);
}
/** Guards are inhabitants with steady nerves, hired and dismissed as fame comes and goes. */
function hire(w: World, s: Star, a: Agent) {
  s.guards = s.guards.filter((id) => {
    const g = w.agents.get(id);
    return g && g.city === s.city && !g.jail && g.need.health > 25;
  });
  const want = a.money > 400 ? guardsFor(s.fame[s.city]) : 0;
  while (s.guards.length > want) s.guards.pop();
  if (s.guards.length >= want) return;
  const taken = new Set(w.stars.flatMap((q) => [q.id, ...q.guards]));
  let best: Agent | undefined,
    top = 0;
  for (const g of w.people(s.city)) {
    const age = w.age(g);
    if (!adults(w, g) || taken.has(g.id) || g.job || age < 20 || age > 52 || g.need.health < 60) continue;
    const v = g.tr.con + g.tr.hon * 0.6 + g.need.health * 0.2;
    if (v > top) [best, top] = [g, v];
  }
  if (!best) return;
  s.guards.push(best.id);
  best.title = 'Garde du corps';
  mark(w, best, `Garde du corps de ${s.name}`);
}
export function starsDaily(w: World) {
  for (const s of [...w.stars]) {
    const a = w.agents.get(s.id);
    if (!a) {
      farewell(w, s);
      continue;
    }
    // They move like everybody else, and take their name along.
    if (a.city !== s.city)
      Object.assign(s, { city: a.city, guards: [], escort: false, medal: false, spot: 0, crowd: [] });
    if (a.jail) s.fame = s.fame.map((f) => f * 0.97);
    else if (today(w) >= s.due) release(w, s, a);
    s.fame = s.fame.map((f) => f * 0.994);
    if (Math.max(...s.fame) < 12) {
      w.stars = w.stars.filter((q) => q !== s);
      mark(w, a, 'Retour à l’anonymat');
      continue;
    }
    // Past a point, nobody can sell shoes and be asked for a signature at the same till.
    if (a.job && s.fame[s.city] > 50) {
      setJob(w, a, null);
      a.title = 'Vedette';
    }
    hire(w, s, a);
    for (const id of s.guards) {
      a.money -= GUARD_PAY;
      w.agents.get(id)!.money += GUARD_PAY;
    }
    const c = w.cities[s.city];
    if (s.escort) {
      c.money -= ESCORT_COST;
      if (c.money < 0) s.escort = false;
    }
    if (!c.player) patron(w, c, s);
  }
  discover(w);
}
/** An NPC mayor who can afford it looks after the pride of the town: same orders, same prices. */
function patron(w: World, c: City, s: Star) {
  const f = s.fame[c.id];
  if (!s.escort && f > 70 && c.money > 6000 && c.mood < 55) starAct(w, c, s.id, 'escort');
  else if (!s.medal && f > 75 && c.money > 9000) starAct(w, c, s.id, 'medal');
  else if (c.candidates.length && today(w) >= s.asked) starAct(w, c, s.id, 'back');
}
/** Every town that loved them stops for a moment. */
function farewell(w: World, s: Star) {
  w.stars = w.stars.filter((q) => q !== s);
  for (const c of w.cities) {
    const f = s.fame[c.id] ?? 0;
    if (!c.founded || f < KNOWN) continue;
    c.boost -= f / 40;
    w.say(c.id, 'life', `${c.name} pleure ${s.name}, ${STAR_ARTS[s.art].who}`, { big: f > 55 });
  }
}

// --- In the street ---------------------------------------------------------------------------------
/** Guards who leave with their star, one step behind; from the same place only. See `go`. */
export function escort(w: World, a: Agent): Agent[] {
  const s = w.stars.length ? starOf(w, a.id) : undefined;
  return s
    ? s.guards
        .map((id) => w.agents.get(id))
        .filter((g): g is Agent => !!g && g.at === a.at && !g.jail && g.act !== 'sleep')
    : [];
}
/** Those who stand around the star right now. */
const present = (w: World, l: number[], b: number) =>
  l.map((id) => w.agents.get(id)).filter((a): a is Agent => a?.at === b && !a.jail && !w.onTheWay(a.id));
/** The star goes out: guards join, and the news runs from table to table. */
function stopped(w: World, s: Star, a: Agent, b: Building) {
  const c = w.cities[s.city],
    f = s.fame[s.city],
    left = Math.max(1, (a.next - w.tick) / TICKS_PER_HOUR);
  for (const id of s.guards) {
    const g = w.agents.get(id);
    if (!g || g.at === b.id || g.act === 'sleep' || g.act === 'work') continue;
    complete(w, g);
    if (w.agents.has(id) && !g.jail) go(w, g, 'guard', b, left);
  }
  if (f < KNOWN || today(w) < s.rest || left < 1) return;
  const most = Math.round(clamp((f - 20) * 0.5 * Math.min(1.6, 0.5 + c.pop / 900), 4, 60)),
    l: Agent[] = [];
  for (const q of w.people(c.id)) {
    if (l.length >= most) break;
    if (q.id === a.id || s.guards.includes(q.id) || q.jail || q.way || w.age(q) < 8) continue;
    const from = w.buildings.get(q.at);
    if (!from || Math.hypot(from.x - b.x, from.y - b.y) > NEAR) continue;
    const idle = q.act === 'home' || q.act === 'wander' || (q.at === b.id && PUBLIC.has(q.act));
    if (idle && w.tick - q.since >= 3 && q.tr.soc + f * 0.5 > 45) l.push(q);
  }
  if (l.length < 4) return;
  for (const q of l) {
    complete(w, q);
    if (w.agents.has(q.id) && !q.jail) go(w, q, 'gather', b, Math.min(left, 1.5));
  }
  Object.assign(s, { spot: b.id, crowd: l.map((q) => q.id), rest: today(w) + 2 + w.rng.int(0, 3) });
}
export function starsHourly(w: World) {
  for (const s of [...w.stars]) {
    const a = w.agents.get(s.id);
    if (!a) {
      farewell(w, s);
      continue;
    }
    const b = w.buildings.get(a.at),
      out = !!b && !a.jail && b.type !== 'res' && PUBLIC.has(a.act);
    // A meeting announced the day before has its own guests: see gatherings.ts.
    const g = out
      ? w.gatherings.find((q) => q.kind === 'meet' && q.b === b.id && q.pair[0] === a.id && w.tick >= q.at)
      : undefined;
    if (s.spot && (!out || b.id !== s.spot)) {
      for (const q of present(w, s.crowd, s.spot)) if (q.act === 'gather') w.wake(q, w.tick + 1 + (q.id % 5));
      Object.assign(s, { spot: 0, crowd: [] });
    }
    if (!out) continue;
    const fresh = !s.spot && !g && w.tick - a.since < TICKS_PER_HOUR * 2 && a.act !== 'gather';
    if (fresh) stopped(w, s, a, b);
    // Whoever is on the way meets nobody yet.
    if (w.onTheWay(a.id)) continue;
    const l = present(w, g ? g.who : s.crowd, b.id).filter((q) => q.id !== a.id && !s.guards.includes(q.id));
    if (l.length >= 4) danger(w, s, a, b, l);
  }
}
/** Fewer and fewer reasons to fear a crowd where people are well: anger, poverty and weapons make an assassin. */
const rage = (a: Agent) => 100 - a.tr.hon + a.tr.agr + (100 - a.mood) + a.crook * 12;
function danger(w: World, s: Star, a: Agent, b: Building, l: Agent[]) {
  const c = w.cities[s.city],
    f = s.fame[s.city];
  if (
    f < 45 ||
    !w.opts.crime ||
    !w.rng.chance(DARK * w.opts.crime * (f / 100) ** 2 * clamp((110 - c.mood) / 60, 0.3, 1.5))
  )
    return;
  const by = l.filter((q) => w.age(q) >= ADULT).sort((p, q) => rage(q) - rage(p) || p.id - q.id)[0];
  // Nobody here hates enough: the hour goes by, as it nearly always does.
  if (by && rage(by) > 175) attempt(w, s, a, b, l, by);
}
/** Shots in the crowd. Guards and police are what stands between the star and the weapon. */
export function attempt(w: World, s: Star, a: Agent, b: Building, l: Agent[], by: Agent) {
  const c = w.cities[s.city],
    who = w.name(by),
    guards = present(w, s.guards, b.id),
    shield = Math.min(0.85, guards.length * 0.15 + (s.escort ? 0.25 : 0) + (c.cover.police ?? 0) * 0.002),
    at = { ...placeOf(b), big: true, who: a.id };
  by.deeds++;
  by.crook = Math.max(by.crook, 1);
  if (w.rng.chance(shield)) {
    // Seen in time: a hand on the wrist, and it is over.
    const g = guards[0];
    if (g) remember(w, g, `A désarmé un agresseur devant ${s.name}`, 20);
    arrest(w, by, c, 'tentative d’assassinat');
    remember(w, a, 'Quelqu’un a voulu me tuer', -18);
    w.say(c.id, 'crime', `Attentat déjoué contre ${s.name} à ${c.name} : ${who} maîtrisé·e avant d’avoir tiré`, at);
    s.fame = s.fame.map((f) => clamp(f + 3));
    return;
  }
  w.fx.push({ k: 'street', t: 'shot', x: b.x + b.n / 2, y: b.y + b.n / 2, d: b.id });
  call(w, c, 'shooting', { b, who: a, by });
  const shot = w.rng.next(),
    hero = guards.length && w.rng.chance(0.35) ? w.rng.pick(guards) : undefined;
  let end: string;
  if (hero) {
    const dead = harm(
      w,
      hero,
      w.rng.range(25, 80),
      `S’est jeté·e devant ${s.name}`,
      'une balle destinée à une autre personne',
    );
    end = dead ? `${w.name(hero)}, garde du corps, y laisse la vie` : `${w.name(hero)}, garde du corps, prend la balle`;
  } else if (shot < 0.45) end = 'personne n’est touché';
  else
    end = harm(w, a, shot < 0.85 ? w.rng.range(30, 60) : 130, 'Touché·e par une balle dans la foule', 'un attentat')
      ? 'la vedette n’a pas survécu'
      : 'la vedette est blessée';
  const caught = w.agents.has(by.id) && w.rng.chance(0.4 + shield);
  if (caught) arrest(w, by, c, 'attentat');
  else if (w.agents.has(by.id)) go(w, by, 'wander', null, 6);
  for (const q of l) {
    if (!w.agents.has(q.id) || q.id === by.id) continue;
    remember(w, q, `Des coups de feu à deux pas de ${s.name}`, -24);
    if (q.act === 'gather') w.wake(q, w.tick + 1 + (q.id % 2));
  }
  c.boost -= 1.5;
  w.say(
    c.id,
    'crime',
    `Coups de feu contre ${s.name} à ${c.name} : ${end}, ${caught ? `${who} arrêté·e` : 'tireur en fuite'}`,
    at,
  );
  // Front page wherever the name is known.
  for (const o of w.cities)
    if (o !== c && o.founded && s.fame[o.id] > KNOWN)
      w.say(o.id, 'region', `${c.name} : des coups de feu contre ${s.name}, ${end}`, { big: s.fame[o.id] > 60 });
  Object.assign(s, { spot: 0, crowd: [], rest: today(w) + 8 });
  s.fame = s.fame.map((f) => clamp(f + 6));
}

// --- What a town hall can do ------------------------------------------------------------------------
export function starAct(w: World, c: City, id: number, v: StarAct): Result {
  const s = starOf(w, id),
    a = w.agents.get(id);
  if (!s || !a || s.city !== c.id) return no('Cette personne ne vit pas ici');
  if (v === 'escort') {
    if (!s.escort && !w.of(c.id, 'police').some((b) => b.on)) return no('Il faut un commissariat ouvert');
    s.escort = !s.escort;
    return ok(s.escort ? `La police veille sur ${s.name}` : `${s.name} sort sans policiers`);
  }
  if (v === 'medal') {
    if (s.medal) return no('La médaille est déjà remise');
    if (s.fame[c.id] < 45) return no('Pas encore assez célèbre pour une médaille');
    if (c.money < MEDAL_COST) return no(`Il faut ${MEDAL_COST} €`);
    c.money -= MEDAL_COST;
    s.medal = true;
    a.trust = clamp(a.trust + 15);
    c.boost += s.fame[c.id] / 60;
    mark(w, a, `Médaille de la ville de ${c.name}`);
    w.say(c.id, 'politics', `${c.name} remet sa médaille à ${s.name}`, { who: a.id, big: c.player > 0 });
    return ok(`${s.name} porte la médaille de la ville`, MEDAL_COST);
  }
  if (today(w) < s.asked) return no(`Laissez passer ${s.asked - today(w)} jours avant de redemander`);
  s.asked = today(w) + BACK_DAYS;
  // Stars have opinions: nobody lends their name to a town hall they despise.
  if (a.trust + w.rng.range(-15, 15) < 50) {
    s.fame[c.id] = clamp(s.fame[c.id] + 2);
    c.boost -= 0.4;
    w.say(c.id, 'politics', `${s.name} refuse de soutenir la mairie de ${c.name} : « je ne prête pas mon nom »`, {
      who: a.id,
    });
    return no(`${s.name} refuse, et le dit`);
  }
  let n = 0;
  for (const q of w.people(c.id)) {
    if (w.age(q) < 14 || (q.id * 31 + s.id) % 100 >= s.fame[c.id]) continue;
    // Fans follow, those who already loathe the mayor turn away from the star.
    q.trust = clamp(q.trust + (q.trust > 25 ? 4 : -1));
    n++;
  }
  s.fame[c.id] = clamp(s.fame[c.id] - 5);
  w.say(c.id, 'politics', `${s.name} soutient la mairie de ${c.name}`, { who: a.id, big: c.player > 0 });
  return ok(`${s.name} vous soutient devant ${n} admirateurs`);
}
export const starsDTO = (w: World): StarDTO[] =>
  w.stars.map((s) => ({
    i: s.id,
    n: s.name,
    c: s.city,
    a: s.art,
    f: s.fame.map(Math.round),
    w: s.last,
    g: s.guards,
    e: s.escort,
    m: s.medal,
    b: s.spot,
    l: s.spot ? present(w, s.crowd, s.spot).map((q) => (w.age(q) < CHILD ? -q.id : q.id)) : [],
    k: s.asked,
  }));
