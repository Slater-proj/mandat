/**
 * Empty buildings do not stay empty while people sleep outside. Squatters move in, the neighbours worry, and the mayor
 * chooses: look away, sign an agreement, find them a home, or send the police. Every choice has its price.
 */
import { ADULT, AXES, REHOUSED, SIGNED, SQUAT_CHOICES, type SquatAnswer } from '@mandat/shared';
import { call } from './calls.ts';
import { freeHome } from './city.ts';
import { ignite } from './fire.ts';
import { harm } from './hazards.ts';
import { arrest } from './mind.ts';
import { mark, remember, setHome } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { shift } from './views.ts';
import type { Agent, Building, City, World } from './world.ts';

const SECURITY = AXES.indexOf('security'),
  SOCIAL = AXES.indexOf('social');
/** People living in a building nobody lets them have. */
export interface Squat {
  b: number;
  city: number;
  /** Day they came in. */
  since: number;
  who: number[];
  answer: SquatAnswer;
}
/** People a squat can hold: one good room out of three. */
const rooms = (b: Building) => Math.min(9, 2 + Math.floor((b.n * b.n * b.f) / 2));
const outside = (w: World, a: Agent | undefined, c: City): a is Agent =>
  !!a && a.city === c.id && !a.home && !a.jail && !a.way && w.age(a) >= ADULT;
/** Where somebody without a home sleeps, if it is not the street. */
export const refuge = (w: World, a: Agent): Building | null => {
  if (a.home || !w.squats.length) return null;
  const s = w.squats.find((q) => q.who.includes(a.id));
  return (s && w.buildings.get(s.b)) ?? null;
};
/** A derelict shell with a door on the street, sound enough to sleep in, and not walled up. */
const fit = (w: World, c: City, b: Building) =>
  b.dead > 0 &&
  (b.type === 'res' || b.type === 'com' || b.type === 'off' || b.type === 'ind') &&
  b.hp > 28 &&
  b.wild < 82 &&
  !b.fire &&
  b.road >= 0 &&
  !b.away &&
  (c.cool[`wall:${b.id}`] ?? 0) <= w.day &&
  !w.squats.some((s) => s.b === b.id);

export function squatsDaily(w: World, c: City) {
  w.squats = w.squats.filter((s) => s.city !== c.id || stay(w, c, s));
  if (c.homeless < 1) return;
  const r = w.rng,
    housed = new Set(w.squats.flatMap((s) => s.who)),
    lost = [...w.people(c.id)].filter((a) => outside(w, a, c) && !housed.has(a.id));
  if (!lost.length) return;
  // First those who already know a place, then a new door.
  for (const s of w.squats) {
    const b = w.buildings.get(s.b);
    if (s.city !== c.id || !b) continue;
    while (lost.length && s.who.length < rooms(b) && r.chance(0.35)) s.who.push(lost.shift()!.id);
  }
  if (!lost.length || !r.chance(Math.min(0.5, 0.1 + lost.length * 0.05))) return;
  const l = [...w.buildings.values()].filter((b) => b.city === c.id && fit(w, c, b));
  if (!l.length) return;
  const b = r.pick(l),
    who = lost.slice(0, rooms(b));
  w.squats.push({ b: b.id, city: c.id, since: w.day, who: who.map((a) => a.id), answer: 'leave' });
  w.dirtyBuildings.add(b.id);
  for (const a of who) remember(w, a, 'Une porte forcée, un matelas, un toit', 6);
  if ((c.cool.squat ?? 0) > w.day) return;
  c.cool.squat = w.day + 10;
  w.say(
    c.id,
    'city',
    `Un immeuble abandonné de ${c.name} est occupé : ${who.length} personne${who.length > 1 ? 's y dorment' : ' y dort'}`,
    {
      x: b.x,
      y: b.y,
      big: c.player > 0,
    },
  );
}
/** One more day in the squat. False when it is over. */
function stay(w: World, c: City, s: Squat): boolean {
  const r = w.rng,
    b = w.buildings.get(s.b);
  s.who = s.who.filter((id) => outside(w, w.agents.get(id), c));
  if (!b) {
    // The walls everybody had given up on gave up on them.
    for (const id of s.who)
      if (r.chance(0.4))
        harm(w, w.agents.get(id)!, r.range(15, 80), 'L’immeuble où je dormais s’est écroulé', 'effondrement');
    if (s.who.length)
      w.say(c.id, 'city', `Un squat s’effondre à ${c.name} : ${s.who.length} personnes y dormaient`, { big: true });
    return false;
  }
  if (!b.dead || !s.who.length) {
    w.dirtyBuildings.add(b.id);
    return false;
  }
  const signed = s.answer === 'sign' && c.money > 0,
    i = w.cellOf(b);
  if (signed) {
    c.money -= SIGNED * s.who.length;
    // Somebody sweeps, mends a tile, waters the pots.
    b.wild = Math.max(0, b.wild - 1.2);
    b.hp = Math.min(100, b.hp + 0.3);
    for (const id of s.who) {
      const a = w.agents.get(id)!;
      a.trust = clamp(a.trust + 0.5);
    }
  } else {
    w.danger[i] = Math.min(100, w.danger[i] + 2.5);
    neighbours(w, c, b);
  }
  if (r.chance((signed ? 0.0006 : 0.005) * w.opts.accidents)) {
    ignite(w, b);
    w.say(c.id, 'city', `Le feu prend dans un squat de ${c.name} : un réchaud, dit-on`, { x: b.x, y: b.y, big: true });
  }
  return true;
}
function neighbours(w: World, c: City, b: Building) {
  const r = w.rng;
  for (const h of w.of(c.id, 'res')) {
    if (h.dead || Math.abs(h.x - b.x) > 4 || Math.abs(h.y - b.y) > 4) continue;
    for (const id of h.res) {
      if (!r.chance(0.04)) continue;
      const a = w.agents.get(id)!;
      a.trust = clamp(a.trust - 0.6 + a.op[SOCIAL] * 0.008 - Math.max(0, a.op[SECURITY]) * 0.01);
      if (r.chance(0.2)) remember(w, a, 'Des gens vivent dans l’immeuble mort d’en face', a.op[SOCIAL] > 25 ? -1 : -6);
    }
  }
}
/** The mayor decides. An eviction needs a crew: it happens when the police get there. */
export function settle(w: World, c: City, id: number, v: SquatAnswer): Result {
  const s = w.squats.find((q) => q.b === id && q.city === c.id),
    b = w.buildings.get(id);
  if (!s || !b) return no('Il n’y a plus personne dans cet immeuble');
  if (v === 'leave' || v === 'sign') {
    if (s.answer !== v && v === 'sign') opinion(w, c, SOCIAL, 1.6, 0.4);
    s.answer = v;
    w.dirtyBuildings.add(b.id);
    return ok(v === 'sign' ? `Convention signée : ${SIGNED * s.who.length} € par jour` : SQUAT_CHOICES.leave.name);
  }
  if (v === 'house') {
    const price = REHOUSED * s.who.length;
    if (c.money < price) return no('Trésorerie insuffisante');
    let n = 0;
    for (const q of [...s.who]) {
      const a = w.agents.get(q)!,
        h = freeHome(w, c, 1);
      if (!h) break;
      setHome(w, a, h);
      mark(w, a, `Relogé·e par la ville de ${c.name}`);
      remember(w, a, 'Une clé, à mon nom', 30);
      a.trust = clamp(a.trust + 20);
      a.money += 120;
      n++;
    }
    if (!n) return no('Aucun logement libre en ville : il faut d’abord bâtir');
    c.money -= REHOUSED * n;
    opinion(w, c, SOCIAL, 2.5, 0.8);
    s.who = s.who.filter((q) => !w.agents.get(q)?.home);
    if (!s.who.length) leave(w, s);
    return ok(
      `${n} personne${n > 1 ? 's' : ''} relogée${n > 1 ? 's' : ''}${s.who.length ? `, ${s.who.length} attendent encore` : ''}`,
      REHOUSED * n,
    );
  }
  if (!w.of(c.id, 'police').some((q) => q.on && q.work.length))
    return no('Aucun policier à envoyer : il faut un commissariat qui tourne');
  if (s.answer === 'evict') return no('La police est déjà prévenue');
  if (!call(w, c, 'squat', { b })) return no('Aucune rue ne mène à cet immeuble');
  s.answer = 'evict';
  return ok('La police est en route');
}
function leave(w: World, s: Squat) {
  w.squats = w.squats.filter((q) => q !== s);
  w.dirtyBuildings.add(s.b);
}
/** Those on one side of an axis are pleased, the others are not, and everybody moves a little. */
function opinion(w: World, c: City, axis: number, v: number, base: number) {
  for (const a of w.people(c.id)) a.trust = clamp(a.trust + (a.op[axis] / 100) * v + base * 0.3);
}
/** The police have emptied the place. */
export function emptied(w: World, id: number) {
  const s = w.squats.find((q) => q.b === id),
    b = w.buildings.get(id);
  if (!s || !b) return;
  const c = w.cities[s.city],
    r = w.rng;
  let held = 0;
  for (const q of s.who) {
    const a = w.agents.get(q);
    if (!a) continue;
    a.trust = clamp(a.trust - 14);
    shift(a, SECURITY, -2);
    remember(w, a, 'Réveillé·e à coups de bélier, mes affaires sur le trottoir', -22);
    if (a.tr.agr > 66 && r.chance(0.5)) {
      held++;
      arrest(w, a, c, 'rébellion');
    }
  }
  opinion(w, c, SECURITY, 3, 0);
  opinion(w, c, SOCIAL, -3, 0);
  c.cool[`wall:${b.id}`] = w.day + 60;
  leave(w, s);
  w.say(
    c.id,
    'city',
    `La police évacue un squat à ${c.name}${held ? `, ${held} arrestation${held > 1 ? 's' : ''}` : ''}. La porte est murée.`,
    {
      x: b.x,
      y: b.y,
    },
  );
}
/** What a computer mayor does, once the news has reached the town hall. */
export function deal(w: World, c: City) {
  const p = c.persona;
  for (const s of w.squats) {
    if (s.city !== c.id || s.answer !== 'leave' || w.day - s.since < 3 || !w.rng.chance(0.3)) continue;
    const kind = p.social - p.security * 0.6;
    if (kind > 15 && settle(w, c, s.b, 'house').ok) continue;
    if (kind > 0 && c.money > 1500) settle(w, c, s.b, 'sign');
    else if (kind < -10) settle(w, c, s.b, 'evict');
  }
}
