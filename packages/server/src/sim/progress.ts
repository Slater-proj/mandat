/** The long run: research, city memory, and what mayors learn from their own projects. */

import {
  type BType,
  BUILDINGS,
  DAYS_PER_YEAR,
  eraName,
  FUNDS,
  genOf,
  horizon,
  regimeAt,
  TECHS,
  TICKS_PER_DAY,
  techOf,
} from '@mandat/shared';
import { lever } from './levers.ts';
import { flown } from './orbit.ts';
import { clamp } from './rng.ts';
import { partners } from './treaties.ts';
import { modeOf } from './works.ts';
import type { City, World } from './world.ts';

export const knows = (c: City, t: string) => c.tech.done.includes(t);
export const techCost = (w: World, id: string) => {
  const t = techOf(id);
  return t ? Math.round(t.cost * (w.cal.year >= t.year ? 0.5 : 1)) : 1e9;
};

/** Speed of research: a first discovery within the first evening of play. */
const PACE = 1.7;
export function progressDaily(w: World, c: City) {
  const t = c.tech;
  // Schools, workshops and curious minds find a little by themselves; a university finds ten times more.
  t.rate = c.founded ? 1.2 + c.pop / 90 + w.of(c.id, 'school').filter((b) => b.on).length : 0;
  for (const b of w.of(c.id, 'univ'))
    if (b.on)
      for (const id of b.work)
        t.rate += (0.8 + (w.agents.get(id)?.edu ?? 0) * 0.3) * (modeOf(b).effect ?? 1) * FUNDS[b.fund].effect;
  t.rate =
    Math.round(
      t.rate *
        regimeAt(c.rule).science *
        lever(c, 'science') *
        (c.school === 'science' ? 1.25 : 1) *
        (1 + partners(w, c.id, 'science') * 0.15) *
        (flown(c, 'station') ? 1.35 : 1) *
        PACE *
        10,
    ) / 10;
  t.pts += t.rate;
  const doors = horizon(t.done);
  if (!techOf(t.cur) || knows(c, t.cur) || (t.cur.startsWith('x:') && !doors.includes(t.cur)))
    t.cur =
      Object.keys(TECHS)
        .filter((k) => !knows(c, k))
        .sort((a, b) => techCost(w, a) - techCost(w, b))[0] ??
      // Past the great discoveries: a mayor's taste chooses among the three doors.
      doors[(c.id + w.day) % doors.length] ??
      '';
  if (t.cur && t.pts >= techCost(w, t.cur)) {
    const before = genOf(t.done);
    t.pts -= techCost(w, t.cur);
    t.done.push(t.cur);
    c.boost += 4;
    w.say(c.id, 'science', `${c.name} maîtrise une nouvelle technologie : ${techOf(t.cur)!.name}`, { big: true });
    if (genOf(t.done) > before)
      w.say(c.id, 'science', `${c.name} entre dans une nouvelle époque : ${eraName(genOf(t.done))}`, { big: true });
    t.cur = '';
  }
  // Chronicles: one line a year, kept (almost) forever.
  if (w.day % DAYS_PER_YEAR === 0) {
    const from = w.tick - DAYS_PER_YEAR * TICKS_PER_DAY,
      l = w.news.filter((n) => n.city === c.id && n.big && n.tick > from),
      rank = ['war', 'science', 'politics', 'crime', 'weather', 'city', 'economy', 'region'];
    l.sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind) || b.tick - a.tick);
    c.annals.push({
      y: w.cal.year - 1,
      pop: c.pop,
      mood: Math.round(c.mood),
      trust: Math.round(c.trust),
      mayor: c.mayorName,
      note: l[0]?.text ?? '',
    });
    if (c.annals.length > 300) c.annals.shift();
  }
  learnFromWorks(w, c);
}
const happy = (c: City) => c.mood * 0.5 + c.trust * 0.5;
/** After each facility, the town hall watches its effect on citizens for eight days and adjusts future priorities. */
function learnFromWorks(w: World, c: City) {
  const t = c.trial;
  if (!t || w.day - t.day < 8) return;
  const others = w.cities.filter((o) => o.founded && o.id !== c.id && o.pop > 20),
    drift = others.length ? others.reduce((s, o) => s + happy(o), 0) / others.length - t.ref : 0;
  // The general regional trend is removed, to judge the project alone. Repealing a law teaches the opposite lesson.
  const gone = t.t.startsWith('-'),
    key = gone ? t.t.slice(1) : t.t,
    effect = clamp((happy(c) - t.v - drift) / 5, -1, 1) * (gone ? -1 : 1),
    learn = (o: City, rate: number) => {
      o.lessons[key] = Math.round(clamp((o.lessons[key] ?? 1) + effect * rate, 0.6, 1.6) * 100) / 100;
    };
  learn(c, 0.12);
  c.trial = null;
  // News travels: friendly town halls learn a little from an experiment they did not have to pay for.
  if (Math.abs(effect) > 0.3)
    for (const o of others) if (o.relations[c.id] > 50) learn(o, (0.05 * (o.relations[c.id] - 50)) / 50);
}
const start = (w: World, c: City, t: string) => {
  const others = w.cities.filter((o) => o.founded && o.id !== c.id && o.pop > 20);
  c.trial = {
    t,
    day: w.day,
    v: happy(c),
    ref: others.length ? others.reduce((s, o) => s + happy(o), 0) / others.length : happy(c),
  };
};
/** Same method for ordinances: adopted or repealed, their effect on daily life is measured. */
export function watchLaw(w: World, c: City, id: string, on: boolean) {
  if (!c.trial && c.pop >= 60) start(w, c, `${on ? '' : '-'}p:${id}`);
}
export function watch(w: World, c: City, t: BType) {
  if (c.trial || c.pop < 60 || !['services', 'leisure', 'order'].includes(BUILDINGS[t].cat)) return;
  start(w, c, t);
}
