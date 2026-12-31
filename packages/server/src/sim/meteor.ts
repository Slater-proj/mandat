/**
 * A rock from space: seen four days ahead, and nothing holds where it lands. It leaves a crater for good, a lake when it
 * reaches the water table, fires all around, dust in the sky for weeks, and iron in the ground for those who come back.
 */
import { ASH, CELLS, cx, cy, idx, inMap, VEINS, type WrathDTO } from '@mandat/shared';
import { lost } from './beasts.ts';
import { die } from './city.ts';
import { abyss } from './crater.ts';
import { cityNear, collapse, ignite, igniteTree } from './hazards.ts';
import { loseCars } from './hulks.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

/** Reach of the blast for one cell of crater, and beyond it, how far a town still has something to fear. */
const REACH = 2.3,
  NEAR = 14;
/** Odds that one attempt pushes it aside, and what each past flight adds. */
const AIM = 0.5,
  SKILL = 0.07;
export const bowl = (q: WrathDTO) => q.r / REACH;
/** Where it comes down: more often than not in the open, sometimes far too close to somebody. */
export function sight(w: World, target?: City): { x: number; y: number; r: number; dx: number; dy: number } {
  const r = w.rng,
    side = w.side,
    keep = (v: number) => clamp(v, 10, side - 10),
    c = target ?? (r.chance(0.4) ? r.pick(w.cities.filter((q) => q.founded)) : undefined),
    a = r.range(0, Math.PI * 2),
    b = r.range(0, Math.PI * 2),
    hole = r.chance(0.12) ? r.range(7, 9) : r.range(4, 7),
    // The town hall outlives everything: the hole opens beside it, never under it.
    far = hole + 2.5 + (target ? r.range(0, 4) : r.range(0, 11));
  return {
    x: keep(c ? c.x + Math.cos(a) * far : r.range(10, side - 10)),
    y: keep(c ? c.y + Math.sin(a) * far : r.range(10, side - 10)),
    r: REACH * hole,
    // It does not drift: this is only the side of the sky it comes from.
    dx: Math.cos(b) * 0.001,
    dy: Math.sin(b) * 0.001,
  };
}
/** Closest the plot of a building comes to a place. */
const gap = (b: { x: number; y: number; n: number }, x: number, y: number) =>
  Math.hypot(x - clamp(x, b.x, b.x + b.n), y - clamp(y, b.y, b.y + b.n));
/** Whether a way still passes within `r` cells of a place. A way is made of straight lines between its corners. */
function through(p: number[], x: number, y: number, r: number) {
  return p.some((q, k) => {
    const [a, b] = [q % CELLS, p[Math.max(0, k - 1)] % CELLS],
      [u, v] = [Math.min(cx(a), cx(b)), Math.max(cx(a), cx(b)) + 1],
      [s, t] = [Math.min(cy(a), cy(b)), Math.max(cy(a), cy(b)) + 1];
    return Math.hypot(x - clamp(x, u, v), y - clamp(y, s, t)) < r;
  });
}
export const threatened = (c: City, q: WrathDTO) => Math.hypot(c.x - q.x, c.y - q.y) < q.r + NEAR;
/** Rockets sent to meet it. True when one of them has pushed it aside. */
function deflected(w: World): City | undefined {
  return w.cities.find(
    (c) => c.measures.includes('deflect') && w.rng.chance(Math.min(0.92, AIM + SKILL * c.orbit.done.length)),
  );
}
export function impact(w: World, q: WrathDTO) {
  const saviour = deflected(w);
  if (saviour) {
    for (const c of w.cities) if (c.founded) c.boost += c === saviour ? 10 : 5;
    w.say(
      saviour.id,
      'region',
      `La fusée de ${saviour.name} a dévié la météorite. Une traînée de feu passe au-dessus de la région, et rien ne tombe.`,
      { big: true, x: Math.round(q.x), y: Math.round(q.y) },
    );
    return;
  }
  const { x, y } = q,
    r = bowl(q),
    core = r + 1.5,
    X = Math.floor(x),
    Y = Math.floor(y),
    wet = w.isWater(idx(X, Y)),
    before = w.agents.size,
    warned = (c: City, m: 'evacuate' | 'shelter') => c.measures.includes(m);
  w.fx.push({ k: 'meteor', x, y, r });
  for (const a of [...w.agents.values()]) {
    const b = w.buildings.get(a.at) ?? w.buildings.get(a.home);
    if (!b) continue;
    const d = Math.hypot(b.x + b.n / 2 - x, b.y + b.n / 2 - y);
    if (d > q.r * 3) continue;
    const c = w.cities[a.city];
    if (d < q.r && !(warned(c, 'evacuate') && w.rng.chance(0.93))) {
      const p = d < core ? 0.85 : 0.28 * (1 - (d - core) / (q.r - core)) * (warned(c, 'shelter') ? 0.3 : 1);
      if (w.rng.chance(p)) {
        die(w, c, a, 'météorite');
        continue;
      }
      a.need.health = clamp(a.need.health - w.rng.range(5, 45), 5);
    }
    // Those who left, and those who are only thrown to the ground, are not under the roof when it falls.
    if (d < q.r) a.at = 0;
    if (w.rng.chance(0.6)) remember(w, a, 'A vu tomber la météorite', d < q.r ? -45 : -12);
  }
  for (const b of [...w.buildings.values()]) {
    const d = Math.hypot(b.x + b.n / 2 - x, b.y + b.n / 2 - y);
    // Half a building does not stand over a hole.
    const sunk = gap(b, x, y) < r + 0.5;
    if ((d > q.r && !sunk) || !w.buildings.has(b.id)) continue;
    q.hurt++;
    if (!sunk) loseCars(w, b, d < core ? 0.9 : 0.5 * (1 - (d - core) / (q.r - core)), 'burnt');
    w.dirtyBuildings.add(b.id);
    b.hp -= sunk || d < core ? 999 : (150 * (1 - (d - core) / (q.r - core))) / (0.75 + b.n * 0.25);
    if (b.type === 'hall') b.hp = Math.max(8, b.hp);
    else if (b.hp <= 0) {
      q.lost++;
      // Nothing is left to clear where the ground itself has gone.
      if (sunk) w.removeBuilding(b);
      else if (d < core) w.wreck(b, 'soufflé par la météorite');
      else collapse(w, b, 'soufflé par la météorite', false);
    } else if (w.rng.chance(0.3)) ignite(w, b);
  }
  for (const h of [...w.ruins]) if (gap(h, x, y) < r + 0.5) w.clearRuin(h.i);
  for (const u of [...w.units.values()]) if (Math.hypot(u.x - x, u.y - y) < core) w.units.delete(u.id);
  for (const h of [...w.herds])
    if (Math.hypot(h.x - x, h.y - y) < core + 2 && h.m.length) {
      lost(w, h.k, 'fire', h.m.length);
      w.herds = w.herds.filter((o) => o !== h);
    }
  const R = Math.ceil(q.r);
  for (let b = -R; b <= R; b++)
    for (let a = -R; a <= R; a++) {
      const d = Math.hypot(a, b);
      if (d > q.r || !inMap(X + a, Y + b)) continue;
      const i = idx(X + a, Y + b);
      if (d < core + 1 && w.road[i]) w.setRoad(i, 0);
      if (w.isWater(i)) continue;
      if (w.tree[i] && w.rng.chance(1.35 - d / q.r)) w.tree[i] = 0;
      if (!w.at[i] && !w.road[i]) {
        w.burn[i] = Math.min(200, ASH + Math.round(80 * (1 - d / (q.r + 1))));
        w.flames.delete(i);
        w.heat.delete(i);
      }
      w.touch(i);
    }
  // Streets that are gone lead nowhere: those on their way think again.
  for (const [id, t] of [...w.trips].sort((p, q) => p[0] - q[0])) {
    // Whoever has arrived is indoors: their last trip is only a memory, which a save does not keep.
    if (!w.onTheWay(id) || !through(t.p, x, y, core + 1)) continue;
    const a = w.agents.get(id);
    if (a) w.wake(a, w.tick + 1);
    else w.trips.delete(id);
  }
  abyss(w, x, y, r, 3 + r * 0.9);
  // Glowing stones fall far beyond the hole.
  for (let k = 0; k < 14; k++) {
    const a = w.rng.range(0, Math.PI * 2),
      d = q.r * w.rng.range(1, 1.9),
      [u, v] = [Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d)];
    if (inMap(u, v)) igniteTree(w, idx(u, v));
  }
  w.dim = clamp(w.dim + r * 1.3);
  const c = cityNear(w, X, Y);
  if (wet) {
    // The sea rises on every shore.
    w.wet = 100;
    w.flood = Math.min(2, w.flood + 0.9);
  } else {
    // What is left of it: iron that needs no mountain. The whole region has seen where it fell.
    const size = Math.round(VEINS.ore.size[1] * (r / 6));
    w.veins.push({
      ...{ id: Math.max(0, ...w.veins.map((v) => v.id)) + 1, k: 'ore', x: X, y: Y, r: Math.ceil(r), size, left: size },
      ...{ sea: false, known: w.cities.reduce((s, o) => s | (1 << o.id), 0) },
    });
  }
  const dead = before - w.agents.size;
  if (q.hurt) c.boost -= 9;
  w.say(
    c.id,
    'weather',
    `La météorite est tombée ${wet ? 'dans l’eau, ' : ''}près de ${c.name} : ${dead ? `${dead.toLocaleString('fr-FR')} mort${dead > 1 ? 's' : ''}` : 'aucun mort'}, ${q.lost ? `${q.lost} bâtiment${q.lost > 1 ? 's' : ''} détruit${q.lost > 1 ? 's' : ''}` : 'aucun bâtiment détruit'}. Le relief a changé pour toujours.`,
    { big: true, x: X, y: Y },
  );
}
