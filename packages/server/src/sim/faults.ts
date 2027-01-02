/**
 * Cables and pipes grow old and give way: a main bursts under the street, a transformer dies, gas creeps along a trench.
 * The firm that feeds the network sends its own people (see calls.ts), the neighbours do without until they are done, and
 * what nobody repairs ends badly: a street that caves in, a house that blows up.
 */
import {
  BUILDINGS,
  CELLS,
  cx,
  cy,
  FAULT_KINDS,
  type FaultKind,
  faultOf,
  firmFor,
  HIGHWAY,
  idx,
  isTrack,
  MAINS_CARE,
  MAP,
  mainsPrice,
  NETS,
  STREET_BROKEN,
  stretchOf,
} from '@mandat/shared';
import { call } from './calls.ts';
import { utilities } from './city.ts';
import { cells, mine, type Rect } from './edit.ts';
import { evacuate, ignite } from './fire.ts';
import { harm, trouble } from './hazards.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { startle } from './witness.ts';
import type { Building, Call, City, World } from './world.ts';

/** Chance in 256 for the pipes of a cell to age by a point today: frost and lorries shorten their life. */
const fade = (w: World, i: number) => 18 + (w.cal.season === 0 ? 8 : 0) + Math.min(10, w.traffic[i] / 12);

/** One day more for everything that is buried, and what the town replaces before it breaks. */
export function mainsDaily(w: World) {
  const l: { n: number; sum: number; old: number[] }[] = w.cities.map(() => ({ n: 0, sum: 0, old: [] }));
  for (let i = 0; i < CELLS; i++) {
    if (!w.net[i] || !w.owner[i]) continue;
    // The dice of the world are kept for what matters.
    const h = (Math.imul(i ^ (w.day * 6151), 2654435761) >>> 16) & 255;
    if (h < fade(w, i) && w.pipes[i] < 100) w.pipes[i]++;
    const t = l[w.owner[i] - 1],
      from = MAINS_CARE[w.cities[w.owner[i] - 1].mains.care].from;
    t.n++;
    t.sum += w.pipes[i];
    if (from && w.pipes[i] >= from) t.old.push(i);
  }
  for (const c of w.cities) {
    if (!c.founded) continue;
    const { n, sum, old } = l[c.id],
      m = c.mains;
    m.cost = m.due;
    m.due = 0;
    if (old.length && c.money > 400) {
      old.sort((a, b) => w.pipes[b] - w.pipes[a] || a - b);
      for (const i of old.slice(0, 1 + Math.floor(n / 120))) {
        m.cost += mainsPrice(w.net[i]);
        w.pipes[i] = 0;
      }
    }
    m.state = n ? Math.round(100 - sum / n) : 100;
    const k = c.pop >= 30 ? strikes(w, c, n, sum / Math.max(1, n)) : null;
    if (k) snap(w, c, k);
  }
}
/** Does something give way today, and what? */
function strikes(w: World, c: City, n: number, age: number): FaultKind | null {
  const sky = w.weather.kind,
    frost = w.weather.temp < -2 ? 2.4 : 1,
    // Cables suffer from storms, and from towns that ask for all they can carry.
    load = c.power[0] ? c.power[1] / c.power[0] : 0,
    wild = (sky === 'storm' || sky === 'heatwave' ? 2.2 : 1) * (load > 0.9 ? 1.8 : 1),
    base = n * (0.00005 + 0.0006 * (age / 100) ** 2) * w.opts.accidents * trouble(w),
    odds = { outage: base * 0.45 * wild, burst: base * 0.4 * frost, gasleak: c.gas[0] ? base * 0.15 * frost : 0 };
  if (!w.rng.chance(Math.min(0.5, odds.outage + odds.burst + odds.gasleak))) return null;
  return w.rng.pick(FAULT_KINDS.flatMap((k) => Array<FaultKind>(Math.round((odds[k] / base) * 20)).fill(k)));
}
/** A plain stretch of street, away from junctions, motorways and level crossings: that is where people work in it. */
export const straight = (w: World, i: number) => {
  if (!w.road[i] || w.road[i] >= HIGHWAY || w.span[i] || w.rail[i]) return false;
  const x = cx(i),
    y = cy(i),
    at = (a: number, b: number) => a >= 0 && b >= 0 && a < MAP && b < MAP && w.road[idx(a, b)] > 0,
    ew = [at(x - 1, y), at(x + 1, y)],
    ns = [at(x, y - 1), at(x, y + 1)];
  return (ew[0] && ew[1] && !ns[0] && !ns[1]) || (ns[0] && ns[1] && !ew[0] && !ew[1]);
};
/** The weakest of a few places: an old pipe breaks before a new one. */
export function snap(w: World, c: City, k: FaultKind, at = -1): Call | null {
  const f = faultOf(k)!,
    bit = NETS[f.net].bit;
  if (at < 0) {
    const l: number[] = [];
    for (let i = 0; i < CELLS; i++)
      if (w.owner[i] === c.id + 1 && straight(w, i) && w.net[i] & bit && !isTrack(w.surf[i])) l.push(i);
    if (!l.length) return null;
    for (let n = 0; n < 6; n++) {
      const i = w.rng.pick(l);
      if (near(w, i).length && (at < 0 || w.pipes[i] > w.pipes[at])) at = i;
    }
  }
  const q = at >= 0 ? call(w, c, k, { i: at }) : null;
  if (!q) return null;
  utilities(w);
  const b = near(w, at)[0],
    where = b ? ` devant ${BUILDINGS[b.type].name.toLowerCase()}` : '';
  w.say(
    c.id,
    'city',
    {
      burst: `Une conduite d’eau a cédé${where}`,
      gasleak: `Odeur de gaz${where} : le secteur est évacué`,
      outage: `Tout un pâté de maisons${where} est dans le noir`,
    }[k],
    { x: cx(at), y: cy(at) },
  );
  if (k === 'gasleak') for (const h of near(w, at, 1)) evacuate(w, h, 'Évacué·e pour une fuite de gaz', -6);
  return q;
}
/** Buildings along the street where it happened, the closest first. */
const near = (w: World, i: number, r = 2): Building[] => {
  const s = new Set<Building>();
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const X = cx(i) + x,
        Y = cy(i) + y,
        b = X >= 0 && Y >= 0 && X < MAP && Y < MAP ? w.buildings.get(w.at[idx(X, Y)]) : undefined;
      if (b && !b.dead) s.add(b);
    }
  const far = (b: Building) => Math.hypot(b.x - cx(i), b.y - cy(i));
  return [...s].sort((a, b) => far(a) - far(b) || a.id - b.id);
};
/** The hourly risk that a spark finds the gas before the plumbers do. */
export function faultsHourly(w: World) {
  for (const q of w.calls) {
    if (q.k === 'burst') {
      // Water digs under the tarmac as long as it runs.
      w.surf[q.i] = Math.min(100, w.surf[q.i] + 1);
      w.touch(q.i);
    }
    // Firefighters close the valve of the street: after that, nothing can blow up.
    if (q.k === 'gasleak' && !q.done.includes('fire') && w.rng.chance(0.006 * w.opts.fires)) {
      blast(w, q);
      return;
    }
  }
}
function blast(w: World, q: Call) {
  const c = w.cities[q.city],
    b = near(w, q.i).find((h) => h.type !== 'hall');
  w.calls = w.calls.filter((o) => o !== q);
  w.pipes[q.i] = 0;
  if (!b) return;
  w.fx.push({ k: 'boom', x: b.x + b.n / 2, y: b.y + b.n / 2, r: 1.6 });
  w.say(c.id, 'city', `Explosion de gaz à ${c.name} : les pompiers sont en route`, { x: b.x, y: b.y, big: true });
  b.hp = Math.max(8, b.hp - 45);
  ignite(w, b);
  startle(w, c, 'blast', q.i);
  for (const id of b.res) {
    const a = w.agents.get(id);
    if (a && a.at === b.id) harm(w, a, w.rng.range(10, 45), 'Une explosion de gaz a soufflé l’immeuble', 'explosion');
  }
}
/** The trench is closed again, or nobody ever came. */
export function repaired(w: World, c: City, q: Call, well: boolean) {
  const f = faultOf(q.k);
  if (!f) return;
  const k = q.k as FaultKind;
  if (well) {
    c.mains.due += f.price;
    // The whole length between two valves is changed, not only the broken pipe.
    for (const i of around(q.i)) if (w.net[i]) w.pipes[i] = 0;
    if (w.rng.chance(0.3))
      w.say(c.id, 'city', `${firmFor(k, c.name)} : réparation terminée`, { x: cx(q.i), y: cy(q.i) });
  } else {
    // An emergency firm from out of town ends up doing it, and charges for it.
    c.mains.due += f.price * 4;
    w.pipes[q.i] = 0;
    if (k === 'burst') for (const i of around(q.i)) if (w.road[i] && !isTrack(w.surf[i])) sink(w, i);
    if (k === 'gasleak') blast(w, q);
  }
  for (const h of near(w, q.i))
    for (const id of h.res.slice(0, 6)) {
      const a = w.agents.get(id);
      if (a && !well) remember(w, a, k === 'outage' ? 'Deux jours sans courant' : 'Deux jours sans eau ni gaz', -12);
    }
  utilities(w);
}
const around = (i: number) => [i, i + 1, i - 1, i + MAP, i - MAP].filter((j) => j >= 0 && j < CELLS);
function sink(w: World, i: number) {
  w.surf[i] = clamp(w.surf[i], STREET_BROKEN, 100);
  w.touch(i);
  w.roads.bump();
}
/** Works ordered by the mayor: the trench is opened along a whole street, before anything breaks. */
export function renewArea(w: World, c: City, r: Rect & { all?: boolean }): Result {
  const l = r.all ? stretchOf(idx(r.x0, r.y0), w.road, w.surf) : cells(r);
  if (!l) return no('Zone trop grande');
  const all = l.filter((i) => mine(w, c, i) && w.net[i] && w.pipes[i] > 3),
    cost = w.divine ? 0 : all.reduce((n, i) => n + mainsPrice(w.net[i]), 0);
  if (!all.length) return no(l.some((i) => w.net[i]) ? 'Ces conduites sont presque neuves' : 'Aucun réseau ici');
  if (c.money < cost) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost;
  for (const i of all) w.pipes[i] = 0;
  for (let k = 0; k < all.length; k += 6) w.fx.push({ k: 'mend', x: cx(all[k]) + 0.5, y: cy(all[k]) + 0.5, r: 1 });
  return ok(`Conduites et câbles neufs sur ${all.length} case${all.length > 1 ? 's' : ''}`, cost);
}
