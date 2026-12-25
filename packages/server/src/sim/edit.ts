/** Shaping the map: utilities, selective demolition, earthworks, and the history that lets a player change their mind. */
import {
  type Brush,
  BUILDINGS,
  CELLS,
  COST,
  type Command,
  cx,
  cy,
  EARTH,
  idx,
  inMap,
  legs,
  MAP,
  MAX_H,
  NETS,
  type Net,
  partner,
  type Raze,
  SUBMARINE,
  TICKS_PER_DAY,
  TREELINE,
  taken,
  WATER,
} from '@mandat/shared';
import { buildingPrice, expropriation } from './estate.ts';
import { lever } from './levers.ts';
import { remember } from './people.ts';
import { leaving } from './plunder.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { reached, speciesAt } from './terrain.ts';
import type { Building, City, World } from './world.ts';

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const mine = (w: World, c: City, i: number) => w.owner[i] === c.id + 1;
/** Small spendings are tolerated in the red, so that a broke city can still repair itself. */
export const broke = (c: City, n: number) => c.money < n && !(c.money > -2000 && n <= 60);
const missing = (c: City, n: number) => no(`Il manque ${Math.round(n - c.money).toLocaleString('fr-FR')} €`);

/** Cells of a rectangle, or null when it is too big. */
export function cells(r: Rect, max = 1600): number[] | null {
  const x0 = Math.min(r.x0, r.x1),
    x1 = Math.max(r.x0, r.x1),
    y0 = Math.min(r.y0, r.y1),
    y1 = Math.max(r.y0, r.y1);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > max) return null;
  const l: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) l.push(idx(x, y));
  return l;
}
export const roadLine = (x0: number, y0: number, x1: number, y1: number): number[] =>
  legs(x0, y0, x1, y1).map(([x, y]) => idx(x, y));

// --- Utilities ------------------------------------------------------------------------------
/** Lays a utility along a line, or removes it from a rectangle. Neighbours' land is off limits, free land is not. */
export function layNet(w: World, c: City, k: Net, on: boolean, r: Rect): Result {
  const { bit, cost: price, name } = NETS[k],
    all = on ? roadLine(r.x0, r.y0, r.x1, r.y1) : cells(r);
  if (!all) return no('Zone trop grande');
  const list = all.filter((i) => !!(w.net[i] & bit) !== on && (mine(w, c, i) || !w.owner[i]));
  if (!list.length) return no(on ? `${name} : déjà en place ici` : `${name} : rien à retirer ici`);
  const cost = list.reduce((s, i) => s + (on ? price * (w.isWater(i) ? SUBMARINE : 1) : 2), 0);
  if (broke(c, cost)) return missing(c, cost);
  c.money -= cost;
  for (const i of list) {
    // An overhead line needs a clear strip through the woods.
    if (on && k === 'power' && !w.road[i]) w.tree[i] = 0;
    w.setNet(i, w.net[i] ^ bit);
  }
  return ok('', cost);
}

// --- Demolition -----------------------------------------------------------------------------
const isPrivate = (w: World, b: Building) => !w.divine && !b.dead && BUILDINGS[b.type].cat === 'zone';
/** Demolishes a building and deals with the people inside. Returns how many lost their home. */
function wreck(w: World, c: City, b: Building): number {
  const n = b.res.length;
  if (!w.divine)
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (!a) continue;
      a.trust = clamp(a.trust - 25);
      a.money += 60;
      remember(w, a, 'Exproprié·e par la mairie', -30);
    }
  const o = w.agents.get(b.owner);
  if (o) o.money += buildingPrice(w, b);
  if (isPrivate(w, b)) c.boost -= 0.6;
  w.fx.push({ k: 'raze', x: b.x + b.n / 2, y: b.y + b.n / 2, r: b.n + b.lv * 0.4, id: b.id });
  w.removeBuilding(b);
  // What is left goes to the tip lorry by lorry; whoever builds here at once takes it away first.
  if (!w.divine) w.heap(b, true);
  return n;
}
/** Ground works on a cell. `all` leaves bare ground, whatever was there. Returns true if something was removed. */
function clear(w: World, i: number, only: Raze): boolean {
  const any = only === 'all';
  let done = false;
  // Pipes and cables go with the street above them: nobody expects pylons to grow where a road was.
  if (w.road[i] && (any || only === 'road')) {
    // Half a motorway is of no use to anyone.
    const twin = partner(w, i);
    if (twin >= 0 && w.owner[twin] === w.owner[i]) w.setRoad(twin, 0);
    w.setRoad(i, 0);
    done = true;
  }
  if (w.rail[i] && (any || only === 'rail')) {
    w.setRail(i, 0);
    done = true;
  }
  if (w.span[i] && (any || only === 'road')) {
    w.setSpan(i, 0);
    done = true;
  }
  if (w.net[i] && (any || only === 'net')) {
    w.setNet(i, 0);
    done = true;
  }
  if (w.wall[i] && any) {
    w.wall[i] = 0;
    done = true;
  }
  if (w.tree[i] && (any || only === 'tree')) {
    w.tree[i] = 0;
    done = true;
  }
  // Rezoning is paperwork: free.
  if (any) w.zone[i] = 0;
  if (done || any) w.touch(i);
  return done;
}
export function bulldoze(w: World, c: City, r: Rect, only: Raze): Result {
  const l = cells(r, only === 'all' || only === 'building' ? 400 : 1600);
  if (!l) return no('Zone trop grande');
  const homes = only === 'all' || only === 'building';
  let targets = homes
    ? [...new Set(l.map((i) => w.at[i]))]
        .map((id) => w.buildings.get(id))
        .filter((b): b is Building => !!b && b.city === c.id && b.type !== 'hall')
    : [];
  // What is listed stays, whoever holds the lever.
  const saved = w.divine ? [] : targets.filter((b) => b.listed);
  if (saved.length) {
    if (saved.length === targets.length) return no('Bâtiment classé : il faut d’abord le déclasser');
    targets = targets.filter((b) => !b.listed);
  }
  if (targets.some((b) => leaving(w, b)))
    return no('Cette merveille est prise de guerre : les vainqueurs la démontent, et la gardent');
  // Private property is not the mayor's to take: owners must be compensated first.
  const due = targets.reduce(
    (s, b) => s + (isPrivate(w, b) ? Math.round(expropriation(w, b) * lever(c, 'seize')) : 0),
    0,
  );
  if (due > Math.max(0, c.money)) return no(`Expropriation : ${due.toLocaleString('fr-FR')} € d’indemnités à verser`);
  let n = targets.length * 4,
    out = 0;
  const built = new Set(l.filter((i) => w.at[i])),
    heaps = new Set(homes ? l.map((i) => w.rubble[i]).filter(Boolean) : []);
  c.money -= due;
  for (const b of targets) out += wreck(w, c, b);
  if (only !== 'building')
    for (const i of l) if ((mine(w, c, i) || !w.owner[i]) && !(homes && built.has(i)) && clear(w, i, only)) n++;
  if (homes)
    for (const id of heaps)
      if (l.some((i) => w.rubble[i] === id && (mine(w, c, i) || !w.owner[i]))) {
        w.clearRuin(id);
        n += 6;
      }
  const cost = n * COST.bulldoze;
  c.money -= cost;
  if (!n && only !== 'all') return no('Rien de tel à retirer ici');
  return ok(out ? `${out} habitants délogés, ${due.toLocaleString('fr-FR')} € d’indemnités` : '', cost + due);
}

// --- Earthworks -----------------------------------------------------------------------------
/** Digging pays for the machines and fills the city's spoil heap; filling draws on it before buying earth. */
function earthwork(c: City, up: number, down: number) {
  const reuse = Math.min(up, c.soil + down);
  return { cost: down * EARTH.dig + reuse * EARTH.reuse + (up - reuse) * EARTH.fill, soil: c.soil + down - reuse };
}
/** Applies new heights, pays for them, and drowns what ends up under water. */
export function reshape(w: World, c: City, next: Map<number, number>, share = 1): Result {
  let up = 0,
    down = 0;
  for (const [i, h] of next) {
    if (h > w.height[i]) up += h - w.height[i];
    else down += w.height[i] - h;
  }
  if (!up && !down) return no('Rien à changer ici');
  const bill = earthwork(c, up, down),
    cost = Math.round(bill.cost * share),
    { soil } = bill;
  if (broke(c, cost)) return missing(c, cost);
  c.money -= cost;
  c.soil = Math.min(4000, soil);
  for (const [i, h] of next) {
    if (h === w.height[i]) continue;
    w.height[i] = h;
    if (h < WATER) w.tree[i] = w.zone[i] = w.wall[i] = 0;
    w.touch(i);
  }
  settle(w);
  return ok('', cost);
}
/** Shores have moved: floods and shipping lines must follow. */
function settle(w: World) {
  w.landVersion++;
  w.flooded = reached(w.height, w.wall, Math.floor(w.flood + 0.25));
}
/** A god shapes the whole world, a mayor their own land. Nobody digs under a building. */
const workable = (w: World, c: City, i: number) => !w.at[i] && (w.divine || mine(w, c, i));
export interface Stroke {
  mode: Brush;
  x: number;
  y: number;
  size: number;
  force: number;
  to?: number;
}
/** Steepest slope left by each strength, in steps of height per cell: gentle, natural, cliff. */
const TALUS = [0, 1, 2, 4];
/** How far earth may slide beyond the brush. */
const SLIDE = 14;
/** One touch of a terrain brush. Loose earth never stands steeper than its angle of repose: hills spread by themselves. */
export function brush(w: World, c: City, s: Stroke): Result {
  const at = idx(s.x, s.y),
    r = s.size,
    next = new Map<number, number>(),
    H = (i: number) => next.get(i) ?? w.height[i],
    set = (i: number, h: number) => {
      const v = clamp(Math.round(h), 0, MAX_H);
      if (workable(w, c, i) && v !== H(i)) next.set(i, v);
    };
  if (!w.divine && !mine(w, c, at)) return no('Hors de votre territoire');
  const disc: [number, number][] = [];
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (inMap(s.x + x, s.y + y) && Math.hypot(x, y) <= r - 0.4)
        disc.push([idx(s.x + x, s.y + y), Math.hypot(x, y) / r]);
  // Two waves around the centre are enough for a natural outline: nothing dug by hand is a perfect circle.
  const [p1, p2] = [(s.x * 7 + s.y * 13) % 6.28, (s.x * 3 + s.y * 5) % 6.28],
    wavy = (i: number, d: number) => {
      const a = Math.atan2(cy(i) - s.y, cx(i) - s.x);
      return d * (1 + 0.16 * Math.sin(a * 3 + p1) + 0.1 * Math.sin(a * 5 + p2));
    },
    dome = (d: number) => (d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d));
  const mid = w.height[at];
  switch (s.mode) {
    case 'raise':
    case 'lower': {
      // The centre leads by one step per touch, the rest of the brush follows in a dome.
      const way = s.mode === 'raise' ? 1 : -1,
        lead = mid + way * s.force;
      for (const [i, d] of disc) {
        const h = lead - way * Math.min(TALUS[s.force], 2) * r * 0.45 * d * d;
        if ((h - w.height[i]) * way > 0) set(i, h);
      }
      break;
    }
    case 'level': {
      const to = s.to ?? mid;
      for (const [i] of disc) set(i, w.height[i] + clamp(to - w.height[i], -s.force, s.force));
      break;
    }
    case 'smooth':
      for (const [i] of disc) {
        let t = 0,
          n = 0;
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++)
            if (inMap(cx(i) + x, cy(i) + y)) {
              t += w.height[idx(cx(i) + x, cy(i) + y)];
              n++;
            }
        set(i, t / n);
      }
      break;
    case 'hill':
      for (const [i, d] of disc) set(i, w.height[i] + dome(wavy(i, d)) * (1 + r * 0.32 * s.force));
      break;
    case 'mountain': {
      const top = 3 + r * 0.75 * s.force;
      for (const [i, d] of disc) {
        // Ridges run down from the summit, ravines between them.
        const a = Math.atan2(cy(i) - s.y, cx(i) - s.x),
          ridge = 0.78 + 0.22 * Math.cos(a * 4 + p1 + d * 2.5) + 0.09 * Math.cos(a * 9 + p2);
        set(i, w.height[i] + (1 - Math.min(1, wavy(i, d))) ** 1.15 * top * (d < 0.12 ? 1 : ridge));
      }
      break;
    }
    case 'lake':
      for (const [i, d] of disc) {
        const e = wavy(i, d);
        if (e < 0.98) set(i, Math.min(w.height[i], WATER - 1 - Math.floor((1 - e) * s.force)));
      }
      break;
  }
  if (s.mode !== 'level' && s.mode !== 'smooth') slide(w, next, H, set, s.mode === 'mountain' ? 5 : TALUS[s.force], s);
  if (!next.size)
    return no(disc.every(([i]) => !workable(w, c, i)) ? 'Aucun terrain libre à vous ici' : 'Le terrain est déjà ainsi');
  const res = reshape(w, c, next);
  if (res.ok && s.mode === 'mountain') dress(w, [...next.keys()]);
  return res;
}
/** Earth slides until no neighbour differs by more than the slope allowed: up or down, whichever moved. */
function slide(
  w: World,
  next: Map<number, number>,
  H: (i: number) => number,
  set: (i: number, h: number) => void,
  talus: number,
  s: Stroke,
) {
  let edge = [...next.keys()];
  for (let round = 0; round < SLIDE && edge.length; round++) {
    const moved = new Set<number>();
    for (const i of edge)
      for (const d of [1, -1, MAP, -MAP]) {
        const j = i + d;
        if (j < 0 || j >= CELLS || Math.abs(cx(j) - cx(i)) > 1) continue;
        if (Math.hypot(cx(j) - s.x, cy(j) - s.y) > s.size + SLIDE) continue;
        const gap = H(i) - H(j),
          rose = H(i) > w.height[i];
        // Only the side that was worked on moves its neighbours: a hand-made hill must not drag down natural cliffs.
        if (rose && gap > talus) set(j, H(i) - talus);
        else if (!rose && -gap > talus) set(j, H(i) + talus);
        else continue;
        if (next.has(j)) moved.add(j);
      }
    edge = [...moved];
  }
}
/** A new mountain is no billiard table: scattered trees low down, bare rock above. */
function dress(w: World, l: number[]) {
  for (const i of l)
    if (!w.road[i] && !w.rail[i] && !taken(w.span[i]) && !w.zone[i] && !w.wall[i] && !w.at[i]) {
      if (w.height[i] > TREELINE) w.tree[i] = 0;
      else if (!w.isWater(i) && !w.tree[i] && w.rng.chance(0.3)) {
        w.tree[i] = 1;
        w.flora[i] = speciesAt(w.height, cx(i), cy(i));
      }
      w.touch(i);
    }
}

// --- History --------------------------------------------------------------------------------
/** Commands a player can take back. */
export const EDITS = new Set<Command['k']>([
  'road',
  'rail',
  'exit',
  'net',
  'zone',
  'bulldoze',
  'brush',
  'earth',
  'tree',
  'wall',
]);
const UNDOABLE = [
  'height',
  'tree',
  'flora',
  'road',
  'rail',
  'span',
  'over',
  'flow',
  'net',
  'zone',
  'wall',
  'surf',
] as const;
interface Edit {
  city: number;
  /** Flat list: cell, layer number, value before, value after. */
  diff: number[];
  cost: number;
  soil: number;
  tick: number;
  stroke: number;
}
export interface Journal {
  done: Edit[];
  undone: Edit[];
}
const DEPTH = 40;
/** Past this delay the works are finished and paid for. */
const REGRET = 2 * TICKS_PER_DAY;

/** Runs a command and remembers what it changed. Copying the layers takes microseconds: simpler than tracking writes. */
export function recorded(w: World, c: City, cmd: Command, who: number, run: () => Result): Result {
  const before = UNDOABLE.map((k) => w[k].slice()),
    { money, soil } = c,
    built = w.buildings.size,
    res = run();
  if (!res.ok) return res;
  const diff: number[] = [];
  UNDOABLE.forEach((k, n) => {
    const now = w[k],
      old = before[n];
    for (let i = 0; i < CELLS; i++) if (now[i] !== old[i]) diff.push(i, n, old[i], now[i]);
  });
  if (!diff.length) return res;
  const j = w.journal.get(who) ?? { done: [], undone: [] },
    stroke = cmd.k === 'brush' ? (cmd.stroke ?? 0) : 0,
    last = j.done.at(-1),
    // A demolished building does not come back, and neither does what was paid for it.
    // Nor do miracles: a god pays nothing, and must not leave a refund behind for the mayor.
    cost = w.divine || w.buildings.size < built ? 0 : money - c.money,
    earth = w.divine ? 0 : c.soil - soil;
  if (last && stroke && last.stroke === stroke && last.city === c.id) {
    last.diff.push(...diff);
    last.cost += cost;
    last.soil += earth;
    last.tick = w.tick;
  } else j.done.push({ city: c.id, diff, cost, soil: earth, tick: w.tick, stroke });
  j.done = j.done.slice(-DEPTH);
  j.undone = [];
  w.journal.set(who, j);
  return res;
}
/** Layers that live on by themselves: a street a little more worn is still the street that was laid. */
const LOOSE = new Set<(typeof UNDOABLE)[number]>(['surf', 'flora']);
/**
 * Writes one side of an edit back, and returns the share of its cells that are as they were, or -1 when nothing could be
 * done. Cells that changed since, or that carry a building now, are left alone: their money is spent for good.
 */
function replay(w: World, e: Edit, back: boolean): number {
  const l = e.diff,
    all = new Set<number>(),
    lost = new Set<number>();
  let n = 0;
  for (let q = 0; q < l.length; q += 4) {
    const k = back ? l.length - 4 - q : q,
      i = l[k],
      id = UNDOABLE[l[k + 1]],
      layer = w[id];
    all.add(i);
    if (layer[i] !== l[k + (back ? 3 : 2)] || w.at[i]) {
      if (w.at[i] || !LOOSE.has(id)) lost.add(i);
      continue;
    }
    layer[i] = l[k + (back ? 2 : 3)];
    w.touch(i);
    n++;
  }
  w.roads.bump();
  w.grid.bump();
  w.railVersion++;
  settle(w);
  return n ? 1 - lost.size / all.size : -1;
}
/** `now`: the town run today. Works done for another one belong to its next mayor. */
export function undo(w: World, who: number, now?: City): Result {
  const j = w.journal.get(who),
    e = j?.done.pop();
  if (!j || !e) return no('Rien à annuler');
  if (now && !w.divine && e.city !== now.id) {
    j.done = [];
    return no('Rien à annuler');
  }
  if (w.tick - e.tick > REGRET) {
    j.done = [];
    return no('Trop tard : les travaux sont terminés');
  }
  const part = replay(w, e, true);
  if (part < 0) return no('Le terrain a changé depuis : rien à annuler');
  const c = w.cities[e.city],
    cost = Math.round(e.cost * part);
  c.money += cost;
  c.soil = Math.max(0, c.soil - e.soil * part);
  j.undone.push(e);
  return ok('Annulé', -cost);
}
export function redo(w: World, who: number, now?: City): Result {
  const j = w.journal.get(who),
    e = j?.undone.at(-1);
  if (!j || !e || (now && !w.divine && e.city !== now.id)) return no('Rien à rétablir');
  const c = w.cities[e.city];
  if (broke(c, e.cost)) return missing(c, e.cost);
  j.undone.pop();
  const part = replay(w, e, false),
    cost = Math.round(e.cost * part);
  if (part < 0) return no('Le terrain a changé depuis : rien à rétablir');
  c.money -= cost;
  c.soil = Math.max(0, c.soil + e.soil * part);
  e.tick = w.tick;
  j.done.push(e);
  return ok('Rétabli', cost);
}
