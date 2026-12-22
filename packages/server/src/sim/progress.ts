/** Le temps long : recherche, mémoire des villes, et ce que les maires apprennent de leurs propres chantiers. */
import { BUILDINGS, DAYS_PER_YEAR, TECHS, TICKS_PER_DAY, type BType } from '@mandat/shared';
import type { City, World } from './world.ts';
import { clamp } from './rng.ts';

export const knows = (c: City, t: string) => c.tech.done.includes(t);
export const techCost = (w: World, id: string) => Math.round(TECHS[id].cost * (w.cal.year >= TECHS[id].year ? 0.5 : 1));

export function progressDaily(w: World, c: City) {
  const t = c.tech; t.rate = 0;
  for (const b of w.of(c.id, 'univ')) if (b.on) for (const id of b.work) t.rate += 0.8 + (w.agents.get(id)?.edu ?? 0) * 0.3;
  t.rate = Math.round(t.rate * (c.school === 'sciences' ? 1.25 : 1) * 10) / 10; t.pts += t.rate;
  if (!TECHS[t.cur] || knows(c, t.cur)) t.cur = Object.keys(TECHS).filter((k) => !knows(c, k)).sort((a, b) => techCost(w, a) - techCost(w, b))[0] ?? '';
  if (t.cur && t.pts >= techCost(w, t.cur)) {
    t.pts -= techCost(w, t.cur); t.done.push(t.cur); c.boost += 4;
    w.say(c.id, 'savoir', `${c.name} maîtrise une nouvelle technologie : ${TECHS[t.cur].name}`, { big: true }); t.cur = '';
  }
  // Chroniques : une ligne par an, gardée pour toujours ou presque.
  if (w.day % DAYS_PER_YEAR === 0) {
    const from = w.tick - DAYS_PER_YEAR * TICKS_PER_DAY, l = w.news.filter((n) => n.city === c.id && n.big && n.tick > from), rank = ['guerre', 'savoir', 'politique', 'crime', 'meteo', 'ville', 'economie', 'region'];
    l.sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind) || b.tick - a.tick);
    c.annals.push({ y: w.cal.year - 1, pop: c.pop, mood: Math.round(c.mood), trust: Math.round(c.trust), mayor: c.mayorName, note: l[0]?.text ?? '' }); if (c.annals.length > 300) c.annals.shift();
  }
  learnFromWorks(w, c);
}
const happy = (c: City) => c.mood * 0.5 + c.trust * 0.5;
/** Après chaque équipement, la mairie observe huit jours l'effet sur les habitants et ajuste ses priorités futures. */
function learnFromWorks(w: World, c: City) {
  const t = c.trial; if (!t || w.day - t.day < 8) return;
  const others = w.cities.filter((o) => o.founded && o.id !== c.id && o.pop > 20), drift = others.length ? others.reduce((s, o) => s + happy(o), 0) / others.length - t.ref : 0;
  // On retire l'évolution générale de la région pour ne juger que le chantier.
  const effect = clamp((happy(c) - t.v - drift) / 5, -1, 1); c.lessons[t.t] = Math.round(clamp((c.lessons[t.t] ?? 1) + effect * 0.12, 0.6, 1.6) * 100) / 100; c.trial = null;
}
export function watch(w: World, c: City, t: BType) {
  if (c.trial || c.pop < 60 || !['services', 'loisirs', 'ordre'].includes(BUILDINGS[t].cat)) return;
  const others = w.cities.filter((o) => o.founded && o.id !== c.id && o.pop > 20);
  c.trial = { t, day: w.day, v: happy(c), ref: others.length ? others.reduce((s, o) => s + happy(o), 0) / others.length : happy(c) };
}
