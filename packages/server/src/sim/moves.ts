/**
 * Why people leave and where they go. Every departure has a cause that can be read on the map or in the statistics,
 * and every arrival a reason to choose this city over another. Waves of newcomers start with events far away.
 */
import { ADULT, type MoveReason, RETIRE, TOXIC } from '@mandat/shared';
import { appeal, budgetOf } from './estate.ts';
import { fedUp } from './needs.ts';
import { household, mark, moveCity, remember, removeAgent, setHome } from './people.ts';
import { atWar } from './war.ts';
import { abandon } from './works.ts';
import type { Agent, Building, City, Flows, World } from './world.ts';

export const blankFlows = (): Flows => ({ in: {}, out: {}, born: 0, died: 0, years: 0 });
export const note = (c: City, way: 'in' | 'out', why: MoveReason, n: number) => {
  c.flows[way][why] = (c.flows[way][why] ?? 0) + n;
};
/** Figures of a year are kept next to those of the current one. */
export function turnYear(c: City) {
  c.lastFlows = c.flows;
  c.flows = blankFlows();
}

// --- Between cities ---------------------------------------------------------------------------
/** What a street can be left for, and from how much on. */
const FOUL = 32,
  UNSAFE = 24,
  LOUD = 27;
type Street = 'air' | 'crime' | 'calm';
const ofStreet = (why: MoveReason): why is Street => why === 'air' || why === 'crime' || why === 'calm';
/** How bad a place is, for one of these reasons. */
const bad = (w: World, i: number, why: Street) =>
  why === 'air' ? w.pollution[i] : why === 'crime' ? w.danger[i] : Math.max(w.noise[i], w.nuisance[i]);
/** What pushes someone out today, or null. Most people stay where they are. */
function push(w: World, c: City, a: Agent): MoveReason | null {
  const h = w.buildings.get(a.home),
    age = w.age(a),
    i = h ? w.cellOf(h) : -1;
  if (w.tick < c.alert || (atWar(w, c.id) && c.shelter < 30 && a.mood < 55)) return 'war';
  if (!h) return 'housing';
  if (w.flooded.has(i) || w.fallout[i] > TOXIC) return 'disaster';
  if (w.pollution[i] > FOUL) return 'air';
  if (w.danger[i] > UNSAFE && a.mood < 65) return 'crime';
  if (age < 25 && a.edu === 2 && !a.job && !w.of(c.id, 'univ').some((b) => b.on)) return 'study';
  if (age >= ADULT && age < RETIRE && !a.job && a.money < 250) return 'work';
  if (bad(w, i, 'calm') > LOUD || (age >= RETIRE && (c.noise > 38 || c.pollution > 26))) return 'calm';
  // Family far away calls in the end.
  if (age >= RETIRE && !a.partner && a.kids.some((k) => (w.agents.get(k)?.city ?? c.id) !== c.id)) return 'family';
  // Those who studied or do not believe a word of it any more leave a hard regime first.
  if (c.rule > 58 && a.trust < 42 && (a.edu >= 2 || a.op[4] > 20)) return 'freedom';
  // Those who earn well have most to gain by paying their taxes elsewhere.
  if (c.taxes.income > 14 && a.wage > 130 && a.trust < 60) return 'taxes';
  if (a.mood < 33) return 'mood';
  return age < RETIRE && fedUp(w, a, h) ? 'needs' : null;
}
/** How often each reason actually makes someone pack, per day. */
const RESOLVE: Record<MoveReason, number> = {
  war: 0.04,
  disaster: 0.05,
  housing: 0.07,
  study: 0.05,
  work: 0.025,
  air: 0.02,
  crime: 0.02,
  calm: 0.014,
  family: 0.006,
  mood: 0.02,
  freedom: 0.03,
  taxes: 0.02,
  needs: 0.014,
  region: 0,
  far: 0,
};
/** What the other city offers to somebody leaving for that reason. Above zero, it is worth the trip. */
function pull(w: World, c: City, o: City, a: Agent, why: MoveReason): number {
  if (!o.founded || o === c || o.cap - o.pop < 6 || !o.linked) return -1;
  const jobs = (q: City) => (q.jobs - q.employed) / Math.max(20, q.jobs),
    kin = [...a.kids, ...a.parents, ...a.friends.filter((f) => f[1] > 40).map((f) => f[0])].filter(
      (id) => w.agents.get(id)?.city === o.id,
    ).length,
    base = (o.mood - c.mood) / 12 + kin * 0.8 - (o.realty.index - c.realty.index) * 2;
  switch (why) {
    case 'war':
      return w.tick < o.alert || atWar(w, o.id) ? -1 : 3 + base;
    case 'study':
      return w.of(o.id, 'univ').some((b) => b.on) ? 4 + base : -1;
    case 'work':
      return jobs(o) > 0.06 && jobs(o) > jobs(c) ? 2 + jobs(o) * 10 + base : -1;
    case 'air':
      return o.pollution < c.pollution - 3 ? 2 + base : -1;
    case 'calm':
      return o.noise + o.pollution < (c.noise + c.pollution) * 0.9 ? 2 + base : -1;
    case 'crime':
      return o.crime < c.crime - 3 ? 2 + base : -1;
    case 'freedom':
      return o.rule < c.rule - 15 ? 3 + base : -1;
    case 'taxes':
      return o.taxes.income < c.taxes.income - 4 ? 3 + base : -1;
    case 'needs':
      return ease(o) > ease(c) + 8 ? 2 + base : -1;
    case 'family':
      return kin ? 3 + kin : -1;
    default:
      return base;
  }
}
/** What people say of life there, all classes together. */
const ease = (c: City) => c.needs.ease.reduce((s, v) => s + v, 0) / c.needs.ease.length;
const FAREWELL: Partial<Record<MoveReason, string>> = {
  war: 'Fuit la guerre',
  study: 'Part étudier',
  work: 'Part chercher du travail',
  air: 'Fuit l’air pollué',
  crime: 'Fuit l’insécurité',
  calm: 'Se retire au calme',
  family: 'Rejoint ses proches',
  disaster: 'Chassé·e par une catastrophe',
  freedom: 'Fuit le régime',
  taxes: 'Fuit les impôts',
  needs: 'Part vivre mieux ailleurs',
};
const ELSEWHERE: Record<Street, string> = {
  air: 'A déménagé là où l’air est respirable',
  crime: 'A déménagé dans une rue plus sûre',
  calm: 'A déménagé loin du bruit',
};
/** A home of the same town where what drives them out is hardly felt. Friends, school and work stay close. */
function refuge(w: World, c: City, a: Agent, why: Street, need: number): Building | null {
  const now = bad(w, w.cellOf(w.buildings.get(a.home)!), why),
    means = budgetOf(w, a) * 1.4;
  let best: Building | null = null,
    top = -1e9;
  for (const b of w.of(c.id, 'res')) {
    if (!b.on || b.ask > means || w.cap(b) - b.res.length < need || bad(w, w.cellOf(b), why) > now * 0.55) continue;
    const s = appeal(w, a, b);
    if (s > top) [top, best] = [s, b];
  }
  return best;
}
/** Nobody wants to live there any more: an empty house in a street people flee is left to the weather. */
function blight(w: World, c: City) {
  for (const b of w.of(c.id, 'res')) {
    if (b.res.length || !b.on || b.listed || b.site || w.day - b.born < 16) continue;
    const i = w.cellOf(b),
      why = (['air', 'crime', 'calm'] as const).find((q) => bad(w, i, q) > { air: FOUL, crime: UNSAFE, calm: LOUD }[q]);
    if (!why || !w.rng.chance(0.05)) continue;
    abandon(w, b);
    if (w.rng.chance(0.3))
      w.say(
        c.id,
        'city',
        `Une maison abandonnée à ${c.name} : ${{ air: 'l’air y est irrespirable', crime: 'la rue fait trop peur', calm: 'personne n’y dort' }[why]}`,
        { x: b.x, y: b.y },
      );
  }
}
export function departures(w: World, c: City) {
  blight(w, c);
  const r = w.rng,
    told: Partial<Record<MoveReason, number>> = {},
    // Without a visa, wanting to leave is not enough.
    gate = c.policies.includes('closed') ? 0.12 : 1;
  for (const a of [...w.people(c.id)]) {
    // Cheap test first: only a few people even think about it today.
    const roll = r.next();
    if (roll > 0.09 || a.jail || a.way || w.age(a) < ADULT || a.id === c.mayorAgent || a.id === c.deputy.agent)
      continue;
    if (!w.agents.has(a.id) || a.city !== c.id) continue;
    const why = push(w, c, a);
    if (!why || roll > RESOLVE[why] * gate) continue;
    // Students go alone, everyone else takes the household along.
    const fam = why === 'study' && !a.partner ? [a] : household(w, a);
    // An office keeps the whole family in town.
    if (fam.some((f) => f.id === c.mayorAgent || f.id === c.deputy.agent)) continue;
    const near = ofStreet(why) && a.home ? refuge(w, c, a, why, fam.length) : null;
    if (near) {
      for (const f of fam) setHome(w, f, near);
      remember(w, a, ELSEWHERE[why as Street], 12);
      continue;
    }
    const to = w.cities
      .map((o) => ({ o, v: pull(w, c, o, a, why) }))
      .filter((q) => q.v > 0)
      .sort((p, q) => q.v - p.v)[0]?.o;
    if (to) {
      moveCity(w, fam, to);
      note(c, 'out', why, fam.length);
      note(to, 'in', why, fam.length);
      for (const f of fam) {
        remember(w, f, `A quitté ${c.name} pour ${to.name}`, 6);
        if (w.age(f) >= ADULT) mark(w, f, `${FAREWELL[why] ?? 'Déménage'} : de ${c.name} à ${to.name}`);
      }
      to.pop += fam.length;
      told[why] = (told[why] ?? 0) + 1;
      if (told[why] === 1 && r.chance(0.25))
        w.say(
          c.id,
          'life',
          `${fam.length > 1 ? `La famille ${a.last}` : w.name(a)} quitte ${c.name} pour ${to.name} : ${(FAREWELL[why] ?? 'déménage').toLowerCase()}`,
          { who: a.id },
        );
    } else if (
      (why === 'mood' || why === 'housing' || why === 'war' || why === 'freedom' || why === 'needs' || ofStreet(why)) &&
      r.chance(0.4)
    ) {
      note(c, 'out', why, fam.length);
      for (const f of fam) removeAgent(w, f);
    }
  }
}

// --- From far away ------------------------------------------------------------------------------
/** Things that happen beyond the map and set people on the road. */
const WAVES = [
  { why: 'La sécheresse vide les campagnes du sud', mark: 'A fui la sécheresse du sud', hot: true },
  { why: 'Une grande usine ferme de l’autre côté des collines', mark: 'A perdu son usine, là-bas', hot: false },
  {
    why: 'Des combats loin d’ici jettent des familles sur les routes',
    mark: 'A fui des combats lointains',
    hot: false,
  },
  { why: 'La côte recule : des villages entiers déménagent', mark: 'A vu la mer prendre son village', hot: false },
  { why: 'La capitale est devenue hors de prix', mark: 'A quitté la capitale, trop chère', hot: false },
];
export interface Wave {
  id: number;
  until: number;
}
/** How many more families than usual are looking for a home today. */
export const surge = (w: World) => (w.wave && w.day < w.wave.until ? 2.4 : 1);
/** Line written in the life story of someone who comes with the current wave, or ''. */
export const waveMark = (w: World) => (w.wave && w.day < w.wave.until ? WAVES[w.wave.id].mark : '');
export const waveText = (w: World) => (w.wave ? WAVES[w.wave.id].why : '');
export function wavesDaily(w: World) {
  if (w.wave && w.day >= w.wave.until) w.wave = null;
  if (w.wave || w.day < 24 || !w.opts.immigration || !w.rng.chance(0.016 * w.opts.immigration)) return;
  const hot = w.weather.kind === 'heatwave' || w.dry > 75,
    id = hot && w.rng.chance(0.6) ? 0 : w.rng.int(1, WAVES.length - 1);
  w.wave = { id, until: w.day + w.rng.int(6, 12) };
  const c = w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0];
  if (c) w.say(c.id, 'region', `${WAVES[id].why} : des familles cherchent une ville`, { big: true });
}
