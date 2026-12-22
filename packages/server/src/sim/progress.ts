/** The long run: research, city memory, and what mayors learn from their own projects. */
import { type BType, BUILDINGS, DAYS_PER_YEAR, FUNDS, TECHS, TICKS_PER_DAY } from '@mandat/shared';
import { clamp } from './rng.ts';
import { partners } from './treaties.ts';
import { modeOf } from './works.ts';
import type { City, World } from './world.ts';

export const knows = (c: City, t: string) => c.tech.done.includes(t);
export const techCost = (w: World, id: string) => Math.round(TECHS[id].cost * (w.cal.year >= TECHS[id].year ? 0.5 : 1));

export function progressDaily(w: World, c: City) {
  const t = c.tech;
  t.rate = 0;
  for (const b of w.of(c.id, 'univ'))
    if (b.on)
      for (const id of b.work)
        t.rate += (0.8 + (w.agents.get(id)?.edu ?? 0) * 0.3) * (modeOf(b).effect ?? 1) * FUNDS[b.fund].effect;
  t.rate =
    Math.round(t.rate * (c.school === 'science' ? 1.25 : 1) * (1 + partners(w, c.id, 'science') * 0.15) * 10) / 10;
  t.pts += t.rate;
  if (!TECHS[t.cur] || knows(c, t.cur))
    t.cur =
      Object.keys(TECHS)
        .filter((k) => !knows(c, k))
        .sort((a, b) => techCost(w, a) - techCost(w, b))[0] ?? '';
  if (t.cur && t.pts >= techCost(w, t.cur)) {
    t.pts -= techCost(w, t.cur);
    t.done.push(t.cur);
    c.boost += 4;
    w.say(c.id, 'science', `${c.name} maîtrise une nouvelle technologie : ${TECHS[t.cur].name}`, { big: true });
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
  // The general regional trend is removed, to judge the project alone.
  const effect = clamp((happy(c) - t.v - drift) / 5, -1, 1);
  c.lessons[t.t] = Math.round(clamp((c.lessons[t.t] ?? 1) + effect * 0.12, 0.6, 1.6) * 100) / 100;
  c.trial = null;
}
export function watch(w: World, c: City, t: BType) {
  if (c.trial || c.pop < 60 || !['services', 'leisure', 'order'].includes(BUILDINGS[t].cat)) return;
  const others = w.cities.filter((o) => o.founded && o.id !== c.id && o.pop > 20);
  c.trial = {
    t,
    day: w.day,
    v: happy(c),
    ref: others.length ? others.reduce((s, o) => s + happy(o), 0) / others.length : happy(c),
  };
}
