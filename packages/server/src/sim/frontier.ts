/**
 * Borders that live. A town that grows spreads over the free land around it, as in any game of cities and empires:
 * towards what it lacks, along its roads, more slowly uphill. Where two towns meet, the empty fields between them go
 * to whoever weighs more, and the loser does not forget it.
 */

import { CELLS, cx, cy, idx, inMap, MAP, taken, WATER } from '@mandat/shared';
import { unitsOf } from './battle.ts';
import { grudge } from './heritage.ts';
import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

/** Days between two moves of the borders. */
const EVERY = 3;
/** Pull of a town on the land around it: people, culture, soldiers, and the good life it is known for. */
export function influence(w: World, c: City): number {
  const shows = w.of(c.id, 'culture').length + w.of(c.id, 'univ').length + w.of(c.id, 'stadium').length;
  return (
    60 +
    c.pop * (0.7 + c.mood / 200) +
    shows * 25 +
    unitsOf(w, c.id).length * 6 +
    Math.max(0, c.persona.security) * 0.4 -
    c.crime * 0.4
  );
}
/** Cells a town of this weight can hold together. */
export const span = (w: World, c: City) => Math.round(430 + influence(w, c) * 4.2);

/** What makes a cell worth having. */
function appeal(w: World, c: City, i: number): number {
  let v = -Math.hypot(cx(i) - c.x, cy(i) - c.y) + w.rng.range(0, 3);
  if (w.road[i]) v += 6;
  if (w.height[i] < WATER) v += 1;
  else v -= Math.abs(w.height[i] - w.height[idx(c.x, c.y)]) * 0.3;
  for (const q of w.veins) if (Math.hypot(q.x - cx(i), q.y - cy(i)) < q.r + 6) v += 9;
  return v;
}
export function frontierDaily(w: World) {
  if (!w.opts.borders || w.day % EVERY) return;
  const own = w.cities.map(() => 0),
    edge = w.cities.map((): number[] => []),
    met = w.cities.map(() => new Map<number, number[]>());
  for (let i = 0; i < CELLS; i++) {
    const o = w.owner[i];
    if (o) own[o - 1]++;
    for (const j of [i + 1, i - 1, i + MAP, i - MAP]) {
      if (j < 0 || j >= CELLS || Math.abs(cx(j) - cx(i)) > 1) continue;
      const n = w.owner[j];
      if (!n || n === o) continue;
      if (!o) edge[n - 1].push(i);
      else {
        const l = met[n - 1].get(o - 1) ?? [];
        l.push(i);
        met[n - 1].set(o - 1, l);
      }
    }
  }
  const pull = w.cities.map((c) => (c.founded ? influence(w, c) : 0));
  for (const c of w.cities) {
    if (!c.founded || c.pop < 20) continue;
    const spare = span(w, c) - own[c.id],
      n = Math.round(clamp(spare / 12, 0, 26) * w.opts.borders);
    if (n > 0) {
      const l = [...new Set(edge[c.id])]
        .filter((i) => !w.owner[i])
        .map((i) => [i, appeal(w, c, i)])
        .sort((a, b) => b[1] - a[1])
        .slice(0, n);
      for (const [i] of l) take(w, c, i);
      const before = Math.floor(own[c.id] / 250),
        now = Math.floor((own[c.id] + l.length) / 250);
      if (l.length && now > before)
        w.say(c.id, 'region', `${c.name} étend son territoire : ${(now * 250).toLocaleString('fr-FR')} cases`, {
          x: cx(l[0][0]),
          y: cy(l[0][0]),
        });
    }
    // Fields that nobody built on change hands without a shot. Allies respect each other's borders.
    for (const [id, l] of met[c.id]) {
      const o = w.cities[id];
      if (c.allies.includes(id) || pull[c.id] < pull[id] * 1.45 || own[id] < 260) continue;
      const free = l.filter(
        (i) => !w.at[i] && !w.road[i] && !w.zone[i] && !w.rail[i] && !taken(w.span[i]) && !w.wall[i],
      );
      if (free.length < 3) continue;
      const got = free.slice(0, Math.round(6 * w.opts.borders));
      for (const i of got) take(w, c, i);
      own[id] -= got.length;
      o.relations[c.id] = clamp((o.relations[c.id] ?? 50) - 1.2);
      grudge(w, o, c.id, 1.5, 'border');
      if ((c.cool[`march-${id}`] ?? 0) <= w.day) {
        c.cool[`march-${id}`] = w.day + 24;
        const at = { x: cx(got[0]), y: cy(got[0]) };
        w.say(id, 'region', `${c.name} grignote nos terres : sa population pèse plus lourd que la nôtre`, at);
        w.say(c.id, 'region', `Les champs de ${o.name} passent sous l’influence de ${c.name}`, at);
      }
    }
  }
}
function take(w: World, c: City, i: number) {
  if (!inMap(cx(i), cy(i))) return;
  w.owner[i] = c.id + 1;
  w.quarter[i] = 0;
  w.touch(i);
}
