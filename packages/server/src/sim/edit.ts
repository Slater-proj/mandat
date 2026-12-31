/** Shaping the map: utilities, selective demolition, earthworks, and the history that lets a player change their mind. */
import {
  BUILDINGS,
  balance,
  CELLS,
  COST,
  type Command,
  cx,
  cy,
  earthBill,
  idx,
  legs,
  NETS,
  type Net,
  oversize,
  partner,
  type Raze,
  type Stroke,
  SUBMARINE,
  sculpt,
  TICKS_PER_DAY,
  TREELINE,
  taken,
  WATER,
} from '@mandat/shared';
import { buildingPrice, expropriation, repayFlats } from './estate.ts';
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
export function wreck(w: World, c: City, b: Building): number {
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
  // Whoever has bought a flat there is paid for it, the owner of the walls for the rest.
  const flats = repayFlats(w, b);
  if (o) o.money += Math.max(0, buildingPrice(w, b) - flats);
  if (isPrivate(w, b)) c.boost -= 0.6;
  w.fx.push({ k: 'raze', x: b.x + b.n / 2, y: b.y + b.n / 2, r: b.n + b.lv * 0.4, id: b.id });
  w.removeBuilding(b);
  // What is left goes to the tip lorry by lorry; whoever builds here at once takes it away first.
  if (!w.divine) w.heap(b, true);
  return n;
}
/** Ground works on a cell. `all` leaves bare ground, whatever was there. Returns true if something was removed. */
export function clear(w: World, i: number, only: Raze): boolean {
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
/** Applies new heights, pays for them, and drowns what ends up under water. */
export function reshape(w: World, c: City, next: Map<number, number>, share = 1): Result {
  const { up, down } = balance(w.height, next);
  if (!up && !down) return no('Rien à changer ici');
  const bill = earthBill(c.soil, up, down),
    cost = Math.round(bill.cost * share),
    { soil } = bill;
  if (broke(c, cost)) return missing(c, cost);
  c.money -= cost;
  c.soil = Math.min(4000, soil);
  for (const [i, h] of next) {
    if (h === w.height[i]) continue;
    w.height[i] = h;
    // A spirit level over the holes and heaps of the machines.
    w.dig(i, null);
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
/** One touch of a terrain tool. The heights come from shared/ground.ts, where the browser reads them beforehand. */
export function brush(w: World, c: City, s: Stroke): Result {
  if (!w.divine && !mine(w, c, idx(s.x, s.y))) return no('Hors de votre territoire');
  const big = oversize(s);
  if (big) return no(big);
  const next = sculpt(w.height, (i) => workable(w, c, i), s);
  if (!next.size)
    return no(workable(w, c, idx(s.x, s.y)) ? 'Le terrain est déjà ainsi' : 'Aucun terrain libre à vous ici');
  const res = reshape(w, c, next);
  if (res.ok && s.mode === 'mountain') dress(w, [...next.keys()]);
  return res;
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
  'tall',
  'wall',
  'surf',
  'owner',
] as const;
interface Edit {
  city: number;
  /** Flat list: cell, layer number, value before, value after. */
  diff: number[];
  cost: number;
  soil: number;
  tick: number;
  stroke: number;
  /** Ground shaped by the machines: cell, before, after. */
  digs: [number, Dig, Dig][];
}
type Dig = [number[], number] | undefined;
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
    dug = new Map(w.digs),
    built = w.buildings.size,
    res = run();
  if (!res.ok) return res;
  const diff: number[] = [];
  UNDOABLE.forEach((k, n) => {
    const now = w[k],
      old = before[n];
    for (let i = 0; i < CELLS; i++) if (now[i] !== old[i]) diff.push(i, n, old[i], now[i]);
  });
  const digs = [...new Set([...dug.keys(), ...w.digs.keys()])]
    .filter((i) => dug.get(i) !== w.digs.get(i))
    .map((i) => [i, dug.get(i), w.digs.get(i)] as [number, Dig, Dig]);
  if (!diff.length && !digs.length) return res;
  const j = w.journal.get(who) ?? { done: [], undone: [] },
    stroke = cmd.k === 'brush' ? (cmd.stroke ?? 0) : 0,
    last = j.done.at(-1),
    // A demolished building does not come back, and neither does what was paid for it.
    // Nor do miracles: a god pays nothing, and must not leave a refund behind for the mayor.
    cost = w.divine || w.buildings.size < built ? 0 : money - c.money,
    earth = w.divine ? 0 : c.soil - soil;
  if (last && stroke && last.stroke === stroke && last.city === c.id) {
    last.diff.push(...diff);
    last.digs.push(...digs);
    last.cost += cost;
    last.soil += earth;
    last.tick = w.tick;
  } else j.done.push({ city: c.id, diff, cost, soil: earth, tick: w.tick, stroke, digs });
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
  for (const [i, was, is] of back ? [...e.digs].reverse() : e.digs) {
    const [from, to] = back ? [is, was] : [was, is];
    all.add(i);
    if (w.digs.get(i) !== from || w.at[i]) {
      lost.add(i);
      continue;
    }
    w.redig(i, to);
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
