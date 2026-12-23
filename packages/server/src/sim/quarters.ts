/** Districts: cells painted by a mayor, their local laws, what residents think of them, and their figures. */
import {
  CELLS,
  LOCAL_CLASH,
  LOCAL_KEYS,
  LOCAL_LAWS,
  type LocalLaw,
  MAX_LOCAL,
  MAX_QUARTERS,
  type QuarterDTO,
} from '@mandat/shared';
import { cells, mine, type Rect } from './edit.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

export const AXES = ['eco', 'security', 'social', 'tradition', 'liberty'] as const;
/** District of a cell, if it still belongs to the city that drew it. */
export function quarterAt(w: World, i: number): QuarterDTO | undefined {
  const q = w.quarter[i];
  return q && w.owner[i] ? w.cities[w.owner[i] - 1].quarters.find((k) => k.id === q) : undefined;
}
/** Does this local law apply here? Called for each cell and each trip: the common answer, no district, comes first. */
export const local = (w: World, i: number, law: LocalLaw) => w.quarter[i] > 0 && !!quarterAt(w, i)?.laws.includes(law);
/** How much a citizen likes a local law, roughly -100 to 100. */
const taste = (a: Agent, law: LocalLaw) => {
  const v = LOCAL_LAWS[law].vec;
  let s = 0;
  AXES.forEach((k, i) => {
    s += (a.op[i] * (v[k] ?? 0)) / 28;
  });
  return s;
};
/** Laws at one's own door weigh on trust more than those of the whole city. */
export function localFeel(w: World, a: Agent, i: number): number {
  const q = w.quarter[i] ? quarterAt(w, i) : undefined;
  return q ? q.laws.reduce((s, l) => s + taste(a, l) * 0.6, 0) : 0;
}
const blank = (id: number, name: string): QuarterDTO => ({
  id,
  name,
  laws: [],
  cells: 0,
  pop: 0,
  mood: 0,
  trust: 0,
  rent: 0,
  noise: 0,
  danger: 0,
  pollution: 0,
  polls: Object.fromEntries(LOCAL_KEYS.map((k) => [k, 50])) as QuarterDTO['polls'],
});
/** Figures of every district of a city, and what its residents would vote. */
export function quartersDaily(w: World, c: City) {
  if (!c.quarters.length) return;
  const sum = new Map(
    c.quarters.map((q) => [
      q.id,
      {
        cells: 0,
        noise: 0,
        danger: 0,
        pollution: 0,
        pop: 0,
        mood: 0,
        trust: 0,
        votes: 0,
        rent: 0,
        homes: 0,
        yes: {} as Record<string, number>,
      },
    ]),
  );
  for (let i = 0; i < CELLS; i++) {
    const s = w.quarter[i] && w.owner[i] === c.id + 1 ? sum.get(w.quarter[i]) : undefined;
    if (!s) continue;
    s.cells++;
    s.noise += w.noise[i];
    s.danger += w.danger[i];
    s.pollution += w.pollution[i];
  }
  for (const b of w.of(c.id, 'res')) {
    const s = sum.get(w.quarter[w.cellOf(b)]);
    if (!s) continue;
    s.homes++;
    s.rent += b.ask;
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (!a) continue;
      s.pop++;
      s.mood += a.mood;
      if (w.age(a) < 16) continue;
      s.trust += a.trust;
      s.votes++;
      for (const k of LOCAL_KEYS) if (taste(a, k) > 0) s.yes[k] = (s.yes[k] ?? 0) + 1;
    }
  }
  const mean = (v: number, n: number) => (n ? Math.round(v / n) : 0);
  for (const q of c.quarters) {
    const s = sum.get(q.id)!;
    Object.assign(q, {
      cells: s.cells,
      pop: s.pop,
      mood: mean(s.mood, s.pop),
      trust: mean(s.trust, s.votes),
      rent: mean(s.rent, s.homes),
      noise: mean(s.noise, s.cells),
      danger: mean(s.danger, s.cells),
      pollution: mean(s.pollution, s.cells),
    });
    for (const k of LOCAL_KEYS) q.polls[k] = s.votes ? Math.round((100 * (s.yes[k] ?? 0)) / s.votes) : 50;
  }
}
/** Daily cost of all local laws. */
export const localCost = (c: City) =>
  c.quarters.reduce((s, q) => s + q.laws.reduce((t, l) => t + LOCAL_LAWS[l].perCap * q.pop, 0), 0);

// --- Commands ---------------------------------------------------------------------------------------
const find = (c: City, id: number) => c.quarters.find((q) => q.id === id);
export function newQuarter(c: City, name: string): Result {
  if (c.quarters.length >= MAX_QUARTERS) return no(`${MAX_QUARTERS} quartiers au maximum`);
  if (c.quarters.some((q) => q.name.toLowerCase() === name.toLowerCase())) return no('Ce nom est déjà pris');
  // Numbers never overlap between cities: conquered land does not fall into somebody else's district.
  let id = c.id * MAX_QUARTERS + 1;
  while (find(c, id)) id++;
  c.quarters.push(blank(id, name));
  return ok(`${name} : dessinez maintenant ses limites`);
}
/** Paints a district, or erases every district with number 0. */
export function paintQuarter(w: World, c: City, id: number, r: Rect): Result {
  if (id && !find(c, id)) return no('Quartier inconnu');
  const l = cells(r)?.filter((i) => mine(w, c, i) && !w.isWater(i) && w.quarter[i] !== id);
  if (!l) return no('Zone trop grande');
  if (!l.length) return no('Rien à changer ici');
  for (const i of l) {
    w.quarter[i] = id;
    w.touch(i);
  }
  quartersDaily(w, c);
  return ok('');
}
export function nameQuarter(c: City, id: number, name: string): Result {
  const q = find(c, id);
  if (!q) return no('Quartier inconnu');
  if (c.quarters.some((o) => o !== q && o.name.toLowerCase() === name.toLowerCase())) return no('Ce nom est déjà pris');
  q.name = name;
  return ok('');
}
export function dropQuarter(w: World, c: City, id: number): Result {
  if (!find(c, id)) return no('Quartier inconnu');
  c.quarters = c.quarters.filter((q) => q.id !== id);
  for (let i = 0; i < CELLS; i++)
    if (w.quarter[i] === id) {
      w.quarter[i] = 0;
      w.touch(i);
    }
  return ok('Quartier dissous : la loi de la ville s’y applique seule');
}
export function localLaw(w: World, c: City, id: number, law: LocalLaw, on: boolean): Result {
  const q = find(c, id),
    d = LOCAL_LAWS[law];
  if (!q) return no('Quartier inconnu');
  if (q.laws.includes(law) === on) return no(on ? 'Déjà en vigueur ici' : 'Pas en vigueur ici');
  if (on) {
    if (!q.cells) return no('Dessinez d’abord le quartier sur la carte');
    if (q.laws.length >= MAX_LOCAL) return no(`${MAX_LOCAL} règles au maximum par quartier`);
    const clash = LOCAL_CLASH.map(([a, b]) => (a === law ? b : b === law ? a : null)).find(
      (k) => k && q.laws.includes(k),
    );
    if (clash) return no(`Incompatible avec : ${LOCAL_LAWS[clash].name}`);
  }
  q.laws = on ? [...q.laws, law] : q.laws.filter((l) => l !== law);
  // Imposing something on people who do not want it is remembered on the spot.
  const against = on ? 100 - q.polls[law] : q.polls[law];
  if (!w.divine && against > 50)
    for (const b of w.of(c.id, 'res'))
      if (w.quarter[w.cellOf(b)] === id)
        for (const aid of b.res) {
          const a = w.agents.get(aid);
          if (!a || w.age(a) < 16 || taste(a, law) > 0 !== !on) continue;
          a.trust = clamp(a.trust - 5);
          if (w.rng.chance(0.3)) remember(w, a, `${d.name} ${on ? 'imposée' : 'supprimée'} dans son quartier`, -8);
        }
  return ok(`${d.name} : ${on ? 'en vigueur' : 'levée'} dans ${q.name}`);
}
