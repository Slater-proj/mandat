/**
 * The battlefield, tick by tick: paths, shots, towers, orders. Units given an order by the mayor carry it out; the
 * others follow the posture their general chose (see tactics.ts). Nothing here knows who is a player.
 */

import {
  type Armour,
  type BType,
  BUILDINGS,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  isGreen,
  LEAD,
  MAP,
  MEN,
  offQuay,
  RADAR_REACH,
  type Side,
  TOWERS,
  UNITS,
  type UnitKind,
  VETERANCY,
  vetOf,
  WATCH,
} from '@mandat/shared';
import { die } from './city.ts';
import { talent } from './crafts.ts';
import { pit } from './crater.ts';
import { batters, garrison, goIn, heldBy, wallsOf, within } from './garrison.ts';
import { loseCars } from './hulks.ts';
import { crouch, follow, leadOf, veiled } from './lead.ts';
import { lever } from './levers.ts';
import { solidity } from './matter.ts';
import { remember } from './people.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { quaySide } from './seaways.ts';
import { command } from './tactics.ts';
import { shift } from './views.ts';
import type { Building, City, Unit, War, World } from './world.ts';

export const LAND: UnitKind[] = ['inf', 'rocket', 'eng', 'tank', 'heavy', 'art', 'aa'];
export const isLand = (u: Unit) => LAND.includes(u.k);
export const isSea = (u: Unit) => u.k === 'ship' || u.k === 'sub';
/** Everything that goes where it likes in a straight line. */
export const flies = (u: Unit) => u.k === 'air' || u.k === 'heli';
export const unitsOf = (w: World, c: number) => {
  const l: Unit[] = [];
  for (const u of w.units.values()) if (u.city === c) l.push(u);
  return l;
};
export const atWar = (w: World, a: number, b = -1) =>
  w.wars.find((k) => (k.a === a && (b < 0 || k.b === b)) || (k.b === a && (b < 0 || k.a === b)));
export const d2 = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const mid = (b: Building) => ({ x: b.x + b.n / 2, y: b.y + b.n / 2 });
export const cell = (u: { x: number; y: number }) =>
  idx(clamp(Math.floor(u.x), 0, MAP - 1), clamp(Math.floor(u.y), 0, MAP - 1));
export const enemyOf = (k: War, c: number) => (k.a === c ? k.b : k.a),
  side = (k: War, c: number) => (k.a === c ? 0 : 1);
export const hall = (w: World, c: number) => w.of(c, 'hall')[0];
export const fullHp = (u: Unit) => UNITS[u.k].hp * VETERANCY[vetOf(u.xp)].hp;

// --- Pathing ---
const fields = new WeakMap<World, Map<string, { t: number; f: Float32Array }>>();
/** Cost field towards a cell, shared by every unit heading there. On land: fast roads, costly water and walls. */
export function field(w: World, dest: number, sea: boolean): Float32Array {
  let m = fields.get(w);
  if (!m) fields.set(w, (m = new Map()));
  const key = `${dest}${sea ? 's' : 'l'}`,
    e = m.get(key),
    now = Math.floor(w.beat / 36);
  if (e && e.t === now) return e.f;
  const f = new Float32Array(CELLS).fill(1e9),
    B: number[][] = [[dest]];
  f[dest] = 0;
  for (let d = 0; d < B.length; d++)
    for (const i of B[d] ?? []) {
      if (f[i] < d) continue;
      const x = i % MAP;
      for (const j of [x > 0 ? i - 1 : -1, x < MAP - 1 ? i + 1 : -1, i - MAP, i + MAP]) {
        if (j < 0 || j >= CELLS) continue;
        const wat = w.isWater(j);
        const k = sea
          ? wat
            ? 2
            : 1e6
          : w.road[j]
            ? 2
            : wat
              ? 18
              : w.at[j]
                ? 14
                : w.wall[j]
                  ? 16
                  : 4 + Math.abs(w.height[j] - w.height[i]) * 2;
        if (k > 1e5) continue;
        if (d + k < f[j]) {
          f[j] = d + k;
          (B[d + k] ??= []).push(j);
        }
      }
    }
  if (m.size > 40) m.clear();
  m.set(key, { t: now, f });
  return f;
}
// --- Under fire ---
/** Losing this share of strength in one go pins a squad to the ground. */
const PINNED = 0.22,
  /** Calm comes back in about an hour without a shot. */
  CALM = 0.09;
const onFoot = (u: Unit) => UNITS[u.k].skin === 'foot';
/** How well a unit hides where it stands: 1 in the open, less behind something. Vehicles only trust walls. */
export function shelter(w: World, t: Unit): number {
  if (t.fort) return wallsOf(w, t);
  if (flies(t) || isSea(t)) return 1;
  const i = cell(t),
    X = cx(i),
    Y = cy(i);
  if (w.wall[i] || nearWall(w, t)) return 0.5;
  const fog = veiled(w, t) ? 0.5 : 1;
  if (!onFoot(t)) return fog;
  let k = w.tree[i] || w.rubble[i] ? 0.7 : 1,
    rim = 0;
  for (const [a, b] of SIDES) {
    if (!inMap(X + a, Y + b)) continue;
    const j = idx(X + a, Y + b);
    if (w.at[j]) k = Math.min(k, 0.7); // the corner of a house
    if (w.height[j] > w.height[i]) rim++;
  }
  // A shell hole, or a trench dug by the engineers.
  if (rim >= 3) k = Math.min(k, 0.55);
  return k * fog;
}
/** What damage and fear leave of a unit: speed, then firepower. Squads crawl under fire, vehicles lose a track. */
export function shape(u: Unit): { go: number; fire: number } {
  const h = u.hp / fullHp(u);
  if (onFoot(u)) return { go: u.sup > 0.6 ? 0.3 : u.sup > 0.25 ? 0.65 : 1, fire: u.sup > 0.6 ? 0.65 : 1 };
  return flies(u) || isSea(u)
    ? { go: 1, fire: h < 0.3 ? 0.8 : 1 }
    : { go: h < 0.3 ? 0.45 : h < 0.6 ? 0.8 : 1, fire: h < 0.3 ? 0.7 : 1 };
}
/** One step towards a cell, on foot, on tracks, on water or in the air. False when there, or when nothing leads there. */
export function march(w: World, u: Unit, dest: number, speed: number) {
  speed *= shape(u).go;
  if (flies(u)) return cell(u) !== dest && !fly(u, cx(dest) + 0.5, cy(dest) + 0.5, speed);
  const sea = isSea(u),
    f = field(w, dest, sea),
    i = cell(u),
    x = i % MAP;
  if (f[i] > 1e8 || i === dest) return false;
  let b = i,
    bv = f[i];
  for (const j of [x > 0 ? i - 1 : -1, x < MAP - 1 ? i + 1 : -1, i - MAP, i + MAP])
    if (j >= 0 && j < CELLS && f[j] < bv) {
      bv = f[j];
      b = j;
    }
  if (b === i) return false;
  if (!sea && w.wall[b] && w.owner[b] !== u.city + 1) {
    if (w.beat % 6 === u.id % 6) {
      hitWall(w, b, UNITS[u.k].dmg * (UNITS[u.k].vs.wall ?? 1));
      shot(w, u, cx(b) + 0.5, cy(b) + 0.5);
    }
    return true;
  }
  const s =
      speed *
      (w.road[i] ? 1.3 : w.isWater(i) && !sea ? 0.35 : w.height[i] > 8 ? 0.7 : 1) *
      (w.weather.kind === 'snow' ? 0.7 : 1),
    tx = cx(b) + 0.25 + ((u.id * 37) % 50) / 100,
    ty = cy(b) + 0.25 + ((u.id * 53) % 50) / 100,
    dx = tx - u.x,
    dy = ty - u.y,
    L = Math.hypot(dx, dy) || 1;
  u.x += (dx / L) * Math.min(s, L + 0.05);
  u.y += (dy / L) * Math.min(s, L + 0.05);
  return true;
}
export function fly(u: Unit, x: number, y: number, s: number) {
  const dx = x - u.x,
    dy = y - u.y,
    L = Math.hypot(dx, dy);
  if (L <= s) {
    u.x = x;
    u.y = y;
    return true;
  }
  u.x += (dx / L) * s;
  u.y += (dy / L) * s;
  return false;
}

// --- Destruction ---
type Gun = UnitKind | 'sam' | 'nest' | 'turret' | 'pulse';
const shot = (w: World, u: { x: number; y: number; k?: Gun }, X: number, Y: number) => {
  if (w.fx.length < 80) w.fx.push({ k: 'shot', x: u.x, y: u.y, X, Y, u: u.k ?? 'sam' });
};
function hitWall(w: World, i: number, v: number) {
  w.wall[i] = Math.max(0, w.wall[i] - v);
  w.touch(i);
  if (!w.wall[i]) w.fx.push({ k: 'hit', x: cx(i) + 0.5, y: cy(i) + 0.5, r: 0.8 });
}
/** Large works take more shells than a cottage. */
export const bulk = (b: Building) => (0.7 + b.n * 0.3) * solidity(b);
/** A building that is hit loses strength; at zero it collapses. People inside are in real danger. */
export function hurt(w: World, b: Building, v: number, by = -1) {
  if (!w.buildings.has(b.id)) return;
  const c = w.cities[b.city],
    inside: number[] = [...b.res, ...b.work],
    safe = c.shelter / 100;
  b.hp -= v / bulk(b);
  w.dirtyBuildings.add(b.id);
  for (const id of inside) {
    const a = w.agents.get(id);
    if (!a || a.at !== b.id || !w.rng.chance((v / 100) * 0.22 * (1 - safe * 0.85))) continue;
    a.need.health = clamp(a.need.health - w.rng.range(10, 80));
    remember(w, a, 'Blessé·e dans un bombardement', -30);
    if (a.need.health < 6) {
      const k = atWar(w, b.city);
      if (k) k.dead[side(k, b.city)]++;
      die(w, c, a, 'bombardement');
    }
  }
  if (b.type === 'hall') {
    b.hp = Math.max(8, b.hp);
    return;
  }
  if (b.hp <= 0) {
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (a) {
        remember(w, a, `Maison détruite par la guerre`, -40);
        if (by >= 0) shift(a, 1, 8);
      }
    }
    w.fx.push({ k: 'boom', ...mid(b), r: 1.2 });
    w.wreck(b, 'détruit par les combats');
  } else if (w.rng.chance(v / 260)) {
    b.fire = Math.max(1, b.fire);
  }
}
/** Explosion: craters the ground, razes trees and roads, hits walls and buildings. */
export function boom(w: World, x: number, y: number, r: number, v: number, by = -1, from?: Unit) {
  w.fx.push({ k: 'boom', x, y, r });
  const X = Math.floor(x),
    Y = Math.floor(y),
    R = Math.ceil(r),
    seen = new Set<number>();
  for (let b = -R; b <= R; b++)
    for (let a = -R; a <= R; a++) {
      if (!inMap(X + a, Y + b)) continue;
      const i = idx(X + a, Y + b),
        d = Math.hypot(a, b);
      if (d > r) continue;
      const k = 1 - d / (r + 0.5);
      if (w.tree[i]) {
        w.tree[i] = 0;
        w.touch(i);
      }
      if (w.wall[i]) hitWall(w, i, v * k);
      if (w.at[i]) {
        if (!seen.has(w.at[i])) {
          seen.add(w.at[i]);
          const b = w.buildings.get(w.at[i])!;
          // Those parked in front of it have no walls around them.
          if (v > 14) loseCars(w, b, (v * k) / 130, 'burnt');
          hurt(w, b, v * k, by);
        }
        continue;
      }
      if (w.road[i] && !w.isWater(i)) {
        if (d < 0.6 && v > 35 && w.rng.chance(0.4)) {
          w.setRoad(i, 0);
        }
      }
    }
  if (v > 14) pit(w, x, y, Math.min(r * 0.8, 1 + v / 45), v);
  for (const u of w.units.values())
    if (u.k !== 'sub' && !flies(u) && u.city !== by && Math.hypot(u.x - x, u.y - y) < r) {
      const hit = v * 0.24 * (u.fort ? wallsOf(w, u) : 1),
        kill = wound(w, u, hit);
      if (from) learn(from, hit, kill);
    }
}
/** Experience of a unit that fires and survives. */
function learn(u: Unit, dealt: number, kill: boolean) {
  const was = vetOf(u.xp);
  u.xp += dealt * 0.12 + (kill ? 14 : 0);
  if (vetOf(u.xp) > was) u.hp = fullHp(u);
}
/** Returns true when the unit is lost. */
export function wound(w: World, u: Unit, v: number): boolean {
  // Flat on the ground, a squad offers less to bullets.
  if (onFoot(u)) {
    v *= u.sup > 0.6 ? 0.7 : crouch(w, u);
    u.sup = Math.min(1, u.sup + (v / fullHp(u) / PINNED) * (vetOf(u.xp) ? 0.6 : 1) * (u.fort ? 0.5 : 1));
  } else if (knows(w.cities[u.city], 'armour')) v *= 0.8;
  u.hp -= v;
  if (u.hp > 0 || !w.units.has(u.id)) return false;
  w.units.delete(u.id);
  w.fx.push({ k: 'down', x: u.x, y: u.y, r: 0.7 });
  const k = atWar(w, u.city);
  if (k) k.losses[side(k, u.city)]++;
  // Behind every unit, real citizens: a loss bereaves a family.
  const c = w.cities[u.city],
    b = w.buildings.get(u.base),
    pool =
      b?.type === 'hall'
        ? [...w.people(c.id)]
            .filter((a) => {
              const g = w.age(a);
              return g >= 18 && g < 50 && !a.jail;
            })
            .map((a) => a.id)
        : (b?.work ?? []),
    id = pool.length ? w.rng.pick(pool) : 0,
    a = w.agents.get(id);
  if (a && w.rng.chance(0.6)) {
    if (k) k.dead[side(k, u.city)]++;
    w.say(c.id, 'war', `${w.name(a)} tombe au combat`, { x: Math.round(u.x), y: Math.round(u.y) });
    die(w, c, a, 'au combat');
  }
  return true;
}

// --- Every tick ---
/** The day of a war is over: see `review` in war.ts. */
export const dusk = (w: World) => w.beat % WATCH === 0;
/** Days of campaign behind a war. */
export const campaign = (w: World, k: War) => (w.beat - k.since) / WATCH;
/** Anybody out there? */
export const stirring = (w: World) => {
  if (w.wars.length) return true;
  for (const u of w.units.values()) if (u.mode !== 'base' || u.fort) return true;
  return false;
};
/** Units a besieger needs: one for so many of the whole enemy army. */
const HOLD = 4;
/** Is a town hall held by those around it? More of them than of defenders close by, and no handful against a whole army. */
export const holds = (us: number, close: number, all: number) => us > close && us * HOLD >= all;
/** Column speed per city: the army moves at the pace of its slowest unit, to strike together. */
const pace = [1, 1, 1, 1];
export function warTick(w: World) {
  w.beat++;
  if (!w.units.size) return;
  pace.fill(1);
  for (const u of w.units.values())
    if (isLand(u) && !u.ord && !u.fort) pace[u.city] = Math.min(pace[u.city], UNITS[u.k].speed);
  for (const k of w.wars) command(w, k);
  for (const u of [...w.units.values()]) {
    if (!w.units.has(u.id)) continue;
    if (u.cd > 0) u.cd--;
    if (u.sup) recover(u);
    if (follow(w, u)) continue;
    const k = atWar(w, u.city);
    if (u.fort) garrison(w, u, k);
    else if (k) fight(w, u, k);
    else if (u.ord) stroll(w, u);
    else if (u.mode !== 'base') goHome(w, u);
  }
  for (const k of w.wars)
    for (const [c, foe] of [
      [k.a, k.b],
      [k.b, k.a],
    ])
      towers(w, w.cities[c], foe);
}
/** Nerves settle; comrades then dress the wounds of those still standing, more slowly in a cellar. The dead are only replaced at the base. */
function recover(u: Unit) {
  u.sup = Math.max(0, u.sup - CALM);
  // Nothing left to dress wounds with after a day without supplies.
  if (u.sup || !onFoot(u) || u.cut > 24) return;
  const man = fullHp(u) / MEN[u.k as 'inf'];
  u.hp = Math.min(Math.ceil(u.hp / man) * man, u.hp + man * (u.fort ? 0.06 : 0.5));
}
const reach = (w: World, c: City) => (w.of(c.id, 'radar').some((b) => b.on) ? RADAR_REACH : 1);
/** Fixed defences fire at whatever they are good at. No current, no shot. */
function towers(w: World, c: City, foe: number) {
  const far = reach(w, c);
  for (const t of ['nest', 'turret', 'pulse'] as const) {
    const d = TOWERS[t]!;
    for (const b of w.of(c.id, t)) {
      if (!b.on || (w.beat + b.id) % d.pace) continue;
      const at = mid(b),
        e = prey(w, at, foe, d.range * far, d.vs, true);
      if (!e) continue;
      shot(w, { ...at, k: t }, e.x, e.y);
      wound(w, e, d.dmg * (d.vs[UNITS[e.k].skin] ?? 1) * w.rng.range(0.7, 1.2) * (e.fort ? wallsOf(w, e) : 1));
      if (e.fort) breach(w, e, d.dmg * (d.vs.foot ?? 1) * 0.3, c.id);
    }
  }
  if (w.beat % 3) return;
  // Air defence fires at everything flying within its radius.
  for (const s of w.of(c.id, 'sam')) {
    if (!s.on) continue;
    const at = mid(s);
    for (const u of w.units.values())
      if (u.city === foe && flies(u) && u.mode !== 'base' && d2(at, u) < BUILDINGS.sam.radius! * far) {
        if (!w.rng.chance(0.3)) continue;
        shot(w, at, u.x, u.y);
        if (w.rng.chance((knows(c, 'shield') ? 0.6 : 0.3) * (knows(w.cities[u.city], 'drones') ? 0.75 : 1)))
          wound(w, u, w.rng.range(35, 80));
        break;
      }
  }
}
/** What a shot meant for a garrison does to its building. */
function breach(w: World, t: Unit, v: number, by: number) {
  const b = w.buildings.get(t.fort);
  if (b) hurt(w, b, v, by);
}
/** Best enemy in range: the one this weapon hurts most, weakened ones first. */
export function prey(
  w: World,
  at: { x: number; y: number },
  foe: number,
  range: number,
  vs: Partial<Record<Armour, number>>,
  dry: boolean,
  /** Reach against somebody led in person: whoever can hit from far away can be hit from as far. */
  duel = 0,
): Unit | null {
  let best: Unit | null = null,
    bs = 0;
  for (const e of w.units.values()) {
    if (e.city !== foe) continue;
    const q = Math.abs(e.x - at.x) + Math.abs(e.y - at.y);
    const reach = duel > range && q <= duel * 1.5 && leadOf(w, e) ? duel : range;
    if (q > reach * 1.5) continue;
    if ((e.k === 'sub' && dry) || (flies(e) && e.mode === 'base')) continue;
    const m = vs[UNITS[e.k].skin] ?? 1;
    if (!m) continue;
    const d = d2(at, e);
    if (d > reach) continue;
    let s = m * (1.4 - (0.6 * e.hp) / UNITS[e.k].hp) * (1.3 - (0.5 * d) / reach);
    // Bullets on a wall are wasted; whoever can break the wall has a reason to fire.
    if (e.fort) s *= (vs.wall ?? 1) >= 1.1 ? 0.85 : 0.5;
    if (s > bs) {
      bs = s;
      best = e;
    }
  }
  return best;
}
/** Side of a plot along a street, looked for in the order the client uses to turn buildings: south, east, north, west. */
function front(w: World, b: Building): 'S' | 'E' | 'N' | 'W' {
  const road = (x: number, y: number) => inMap(x, y) && w.road[idx(x, y)] > 0;
  let e = false,
    n = false,
    o = false;
  for (let i = 0; i < b.n; i++) {
    if (road(b.x + i, b.y + b.n)) return 'S';
    e ||= road(b.x + b.n, b.y + i);
    n ||= road(b.x + i, b.y - 1);
    o ||= road(b.x - 1, b.y + i);
  }
  return e ? 'E' : n ? 'N' : o ? 'W' : 'S';
}
/** Parking spot near the base; on water for the navy. */
export function post(w: World, b: Building, n: number, k: UnitKind): { x: number; y: number } | null {
  if (k === 'ship' || k === 'sub') {
    const l: number[] = [],
      side = quaySide(b);
    // Two by two along the quay, then one row further out.
    if (side >= 0)
      for (const far of [0, 1, 2])
        for (const q of [1, b.n - 2]) {
          const i = offQuay(b, side as Side, q, far);
          if (i >= 0 && w.isWater(i)) l.push(i);
        }
    for (let r = 1; r < 6 && l.length < 6; r++)
      for (let y = -r; y < b.n + r; y++)
        for (let x = -r; x < b.n + r; x++) {
          if (!inMap(b.x + x, b.y + y)) continue;
          const i = idx(b.x + x, b.y + y);
          if (w.isWater(i) && !w.road[i] && !l.includes(i)) l.push(i);
        }
    if (!l.length) return null;
    const i = l[n % l.length];
    return { x: cx(i) + 0.5, y: cy(i) + 0.5 };
  }
  // In rows on the parade ground, on the side of the plot that opens on the street.
  const row = Math.max(4, Math.floor((b.n - 0.4) / 0.44)),
    along = 0.35 + (n % row) * 0.44,
    // Three rows, then they squeeze in between: a base takes in the orphans of those that were lost.
    deep =
      0.3 + ((Math.floor(n / row) % 3) + (Math.floor(n / row / 3) % 2) * 0.5) * (flies({ k } as Unit) ? 0.62 : 0.4),
    L = b.n;
  switch (front(w, b)) {
    case 'E':
      return { x: b.x + L - deep, y: b.y + L - along };
    case 'N':
      return { x: b.x + L - along, y: b.y + deep };
    case 'W':
      return { x: b.x + deep, y: b.y + along };
    default:
      return { x: b.x + along, y: b.y + L - deep };
  }
}
/** Place of each unit in its base, from the oldest to the newest: counted once per beat for everybody. */
const berths = new WeakMap<World, { at: number; many: number; of: Map<number, number> }>();
function berth(w: World, u: Unit): number {
  let q = berths.get(w);
  if (q?.at !== w.tick || q.many !== w.units.size || !q.of.has(u.id)) {
    const count = new Map<number, number>();
    q = { at: w.tick, many: w.units.size, of: new Map() };
    for (const o of [...w.units.values()].sort((a, b) => a.id - b.id)) {
      const n = count.get(o.base) ?? 0;
      q.of.set(o.id, n);
      count.set(o.base, n + 1);
    }
    berths.set(w, q);
  }
  return q.of.get(u.id) ?? 0;
}
export function goHome(w: World, u: Unit) {
  const b = w.buildings.get(u.base) ?? w.of(u.city, UNITS[u.k].base)[0] ?? hall(w, u.city);
  if (!b) {
    w.units.delete(u.id);
    return;
  }
  u.base = b.id;
  const p = post(w, b, berth(w, u), u.k);
  if (!p) {
    u.mode = 'base';
    return;
  }
  const d = UNITS[u.k];
  if (flies(u) ? fly(u, p.x, p.y, d.speed) : d2(u, p) < 1.6 || !march(w, u, cell(p), d.speed)) {
    if (flies(u) || d2(u, p) < 2.5) {
      u.x = p.x;
      u.y = p.y;
    }
    u.mode = 'base';
    u.hp = Math.min(fullHp(u), u.hp + 0.1);
  }
}
/** Peacetime manoeuvres: goes where it was sent, on its own land, that of friends, or nobody's. */
function stroll(w: World, u: Unit) {
  const o = u.ord!;
  u.mode = 'route';
  if (o.k === 'enter') {
    if (!goIn(w, u, (b) => march(w, u, b.road >= 0 ? b.road : cell(mid(b)), UNITS[u.k].speed))) dig(u);
    return;
  }
  if (o.k !== 'hold' && arrive(w, u, UNITS[u.k].speed)) turn(u);
}
/** The order cannot be carried out any more: headquarters takes its squads back, the others hold the spot. */
function dig(u: Unit) {
  if (u.ord!.hq) u.ord = null;
  else u.ord = { ...u.ord!, k: 'hold', x: Math.floor(u.x), y: Math.floor(u.y), dx: 0, dy: 0, foe: 0, target: 0 };
}
/** End of a leg: patrols go back where they came from, the others stay. */
function turn(u: Unit) {
  const o = u.ord!;
  if (o.k === 'patrol') [o.x, o.y, o.fx, o.fy] = [o.fx, o.fy, o.x, o.y];
  else o.k = 'hold';
}
/** Moves towards the place of the order, then to this unit's own spot in the formation. True once there. */
function arrive(w: World, u: Unit, speed: number): boolean {
  const o = u.ord!,
    X = o.x + 0.5 + o.dx,
    Y = o.y + 0.5 + o.dy,
    d = Math.hypot(X - u.x, Y - u.y);
  if (d < 0.35) return true;
  if (flies(u)) return fly(u, X, Y, speed);
  const there = idx(clamp(Math.floor(X), 0, MAP - 1), clamp(Math.floor(Y), 0, MAP - 1)),
    open = isSea(u) ? w.isWater(there) : !w.isWater(there) && !w.wall[there] && !w.at[there];
  if (d < 3.2 && open) return fly(u, X, Y, speed);
  return !march(w, u, idx(o.x, o.y), speed) || (d < 1.2 && !open);
}

/** Raid target: mayor's order, otherwise air defence, bases, energy, factories. */
function raidTarget(w: World, me: City, foe: number): { x: number; y: number } | null {
  if (me.strikes.length) {
    const i = me.strikes.shift()!;
    return { x: cx(i) + 0.5, y: cy(i) + 0.5 };
  }
  for (const t of [
    'sam',
    'pulse',
    'turret',
    'airbase',
    'arms',
    'barracks',
    'navy',
    'coal',
    'fusion',
    'ind',
  ] as BType[]) {
    const l = w.of(foe, t);
    if (l.length && w.rng.chance(0.5)) return mid(w.rng.pick(l));
  }
  return null;
}
/** A squadron: takes off, drops its bombs, comes back to rearm. */
function sortie(w: World, u: Unit, foe: number) {
  const c = w.cities[u.city],
    F = w.cities[foe],
    d = UNITS.air,
    o = u.ord;
  if (u.mode === 'back' || (u.mode !== 'raid' && u.mode !== 'base')) {
    goHome(w, u);
    if ((u.mode as string) === 'base') u.cd = 110;
    return;
  }
  if (u.mode === 'base') {
    u.hp = Math.min(fullHp(u), u.hp + 0.25);
    if (u.cd || u.hp < d.hp * 0.5 || w.weather.kind === 'storm') return;
    let t: { x: number; y: number } | null = null;
    if (o?.k === 'attack') {
      const b = w.buildings.get(o.target);
      t = b && b.city === foe ? mid(b) : o.target ? null : { x: o.x + 0.5, y: o.y + 0.5 };
      // The target is gone: the squadron goes back under headquarters.
      if (!t) u.ord = null;
    } else if (o || (c.stance === 'guard' && !c.strikes.length && w.rng.chance(0.97))) return;
    else t = raidTarget(w, c, foe);
    if (!t) return;
    u.tx = t.x;
    u.ty = t.y;
    u.mode = 'raid';
    F.alert = Math.max(F.alert, w.tick + 60);
    return;
  }
  if (fly(u, u.tx, u.ty, d.speed)) {
    boom(w, u.tx, u.ty, 1.6, d.dmg * (knows(c, 'drones') ? 1.25 : 1) * VETERANCY[vetOf(u.xp)].dmg, u.city, u);
    learn(u, d.dmg, false);
    u.mode = 'back';
  }
}
/** Shots of a unit led in person: same consequences as any other. */
export function inflict(w: World, u: Unit, t: Unit, v: number) {
  shot(w, u, t.x, t.y);
  learn(u, v, wound(w, t, v));
  if (t.fort) breach(w, t, v * 0.5 * (UNITS[u.k].vs.wall ?? 1), u.city);
}
export function blast(w: World, x: number, y: number, r: number, v: number, u: Unit) {
  shot(w, u, x, y);
  boom(w, x, y, r, v, u.city, u);
}
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** What fighting on one's own land is worth. */
const HOME = 1.3;
/** Fires at a unit. */
export function engage(w: World, u: Unit, t: Unit) {
  const d = UNITS[u.k];
  u.cd = 6;
  shot(w, u, t.x, t.y);
  if (u.k === 'art') {
    boom(w, t.x, t.y, 1, d.dmg * VETERANCY[vetOf(u.xp)].dmg, u.city, u);
    return;
  }
  // Defenders know the ground, the cellars and the way round.
  const far = Math.min(1, d.range / Math.max(0.1, d2(u, t))),
    home = w.owner[cell(u)] === u.city + 1 ? HOME * (talent(w, w.cities[u.city], 'bastion') ? 1.15 : 1) : 1,
    cover = shelter(w, t),
    v =
      d.dmg *
      0.45 *
      w.rng.range(0.6, 1.3) *
      cover *
      // Beyond the distance they usually open fire at, fewer bullets find their mark.
      far *
      home *
      lever(w.cities[u.city], 'force') *
      shape(u).fire *
      (d.vs[UNITS[t.k].skin] ?? 1) *
      VETERANCY[vetOf(u.xp)].dmg;
  learn(u, v, wound(w, t, v));
  if (!t.fort) return;
  // Smoke through the windows: those inside see nothing and cough.
  if (u.k === 'eng') {
    for (const o of within(w, t.fort)) o.sup = Math.max(o.sup, 0.85);
    if (w.fx.length < 80) w.fx.push({ k: 'smoke', x: t.x, y: t.y, r: 1, id: t.fort });
  }
  breach(w, t, batters(u) * w.rng.range(0.7, 1.3), u.city);
}
/** Fires at a building. */
function batter(w: World, u: Unit, b: Building) {
  const d = UNITS[u.k],
    m = mid(b),
    v = d.dmg * 0.8 * (d.vs.wall ?? 1) * VETERANCY[vetOf(u.xp)].dmg;
  u.cd = u.k === 'inf' ? 12 : 9;
  shot(w, u, m.x, m.y);
  if (u.k === 'art' || u.k === 'ship') {
    const s = Math.min(0.9, b.n * 0.3);
    boom(w, m.x + w.rng.range(-s, s), m.y + w.rng.range(-s, s), 1.1, v, u.city, u);
  } else hurt(w, b, v, u.city);
  learn(u, v * 0.3, !w.buildings.has(b.id));
}
/** Sappers: they patch up what is close, dig mines out, and do not look for a fight. */
function mend(w: World, u: Unit, F: City) {
  if (w.beat % 6 !== u.id % 6) return;
  let worst: Unit | null = null,
    need = 0.98;
  for (const o of w.units.values())
    if (o.city === u.city && o !== u && !isSea(o) && d2(o, u) < 3) {
      const q = o.hp / fullHp(o);
      if (q < need) {
        need = q;
        worst = o;
      }
    }
  if (worst) worst.hp = Math.min(fullHp(worst), worst.hp + 5);
  const X = Math.floor(u.x),
    Y = Math.floor(u.y);
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++) {
      if (!inMap(X + x, Y + y)) continue;
      const i = idx(X + x, Y + y),
        n = F.mines.indexOf(i);
      if (n >= 0) F.mines.splice(n, 1);
      const b = w.at[i] ? w.buildings.get(w.at[i]) : undefined;
      if (b && b.city === u.city && b.hp < 100 && !b.fire) {
        b.hp = Math.min(100, b.hp + 1.5);
        w.dirtyBuildings.add(b.id);
        return;
      }
    }
}
function fight(w: World, u: Unit, k: War) {
  const c = w.cities[u.city],
    foe = enemyOf(k, u.city),
    d = UNITS[u.k],
    F = w.cities[foe],
    o = u.ord;
  if (u.k === 'air') return sortie(w, u, foe);
  if (u.k === 'eng') mend(w, u, F);
  if (isLand(u) && w.owner[cell(u)] === foe + 1) F.alert = Math.max(F.alert, w.tick + 18); // sirens as long as the enemy is within the walls
  const named = o?.foe ? w.units.get(o.foe) : undefined,
    t =
      named && d2(named, u) < d.range && (d.vs[UNITS[named.k].skin] ?? 1)
        ? named
        : prey(w, u, foe, d.range, d.vs, !isSea(u), LEAD[u.k]?.range);
  if (t && !u.cd) engage(w, u, t);
  if (o) return obey(w, u, k, t, named);
  if (t) {
    if (u.k !== 'art' && u.k !== 'sub' && u.k !== 'heli' && u.k !== 'aa' && d2(u, t) > Math.min(1.2, d.range * 0.5))
      march(w, u, cell(t), d.speed * 0.5);
    u.mode = 'combat';
    return;
  }
  if (c.stance === 'attack') assault(w, u, k);
  else guard(w, u, foe, c.stance === 'rally' ? c.rally : null);
}
/** Carries out the mayor's order. */
function obey(w: World, u: Unit, k: War, t: Unit | null, named?: Unit) {
  const o = u.ord!,
    d = UNITS[u.k],
    foe = enemyOf(k, u.city),
    F = w.cities[foe];
  u.mode = t ? 'combat' : 'route';
  if (isLand(u)) {
    mines(w, u, F);
    occupy(w, u, k);
  }
  if (!w.units.has(u.id)) return;
  if (o.k === 'enter') {
    if (!goIn(w, u, (b) => march(w, u, b.road >= 0 ? b.road : cell(mid(b)), d.speed))) dig(u);
    return;
  }
  if (o.foe) {
    // The prey is dead or gone: hold the ground it stood on.
    if (!named || named.city !== foe) {
      o.foe = 0;
      o.k = 'hold';
    } else if (d2(named, u) > d.range * 0.85) march(w, u, cell(named), d.speed);
    return;
  }
  if (o.target) {
    const b = w.buildings.get(o.target);
    if (!b || !hostile(w, b, u.city, foe)) {
      o.target = 0;
      o.k = 'hold';
    } else if (gap(u, b) <= d.range) {
      if (!u.cd) batter(w, u, b);
    } else march(w, u, b.road >= 0 ? b.road : cell(mid(b)), d.speed);
    return;
  }
  if (o.k === 'hold') {
    if (t || u.cd) return;
    const b = target(w, u, foe, d.range, true);
    if (b) batter(w, u, b);
    return;
  }
  // Attacking means stopping for every enemy; moving does not.
  if (o.k !== 'move') {
    if (t) return;
    const b = u.cd ? null : target(w, u, foe, d.range, o.k === 'patrol');
    if (b) return batter(w, u, b);
    if (u.cd && target(w, u, foe, d.range, o.k === 'patrol')) return;
  }
  if (arrive(w, u, d.speed)) turn(u);
}
/** Theirs, or ours with their soldiers in it. */
export const hostile = (w: World, b: Building, me: number, foe: number) =>
  b.city === foe ? heldBy(w, b.id) !== me : foe >= 0 && heldBy(w, b.id) === foe;
/** From the unit to the closest wall of the building. */
export const gap = (u: { x: number; y: number }, b: Building) =>
  Math.hypot(Math.max(b.x - u.x, 0, u.x - b.x - b.n), Math.max(b.y - u.y, 0, u.y - b.y - b.n));
/** March on the enemy, following the posture chosen by the general. */
function assault(w: World, u: Unit, k: War) {
  const foe = enemyOf(k, u.city),
    H = hall(w, foe),
    c = w.cities[u.city],
    F = w.cities[foe],
    d = UNITS[u.k],
    g = c.general.plan;
  if (!H) return;
  const goal = g.k === 'rush' || !w.buildings.has(g.target) ? H : w.buildings.get(g.target)!;
  const b = u.cd ? null : target(w, u, foe, d.range, false, g.k === 'rush' ? 0 : g.target);
  if (b) batter(w, u, b);
  u.mode = 'route';
  if (isSea(u)) {
    const q = shore(w, u, H);
    if (q >= 0 && cell(u) !== q) march(w, u, q, d.speed);
    return;
  }
  if (g.k === 'mass' || g.k === 'home') {
    // Back to the assembly point, just inside our own border: repairs and reinforcements wait there.
    if (cell(u) !== g.at && Math.hypot(cx(g.at) - u.x, cy(g.at) - u.y) > 2.5) march(w, u, g.at, d.speed);
    else u.hp = Math.min(fullHp(u), u.hp + 0.25);
    return;
  }
  if (campaign(w, k) < 1) return;
  // A gun shelling us, or their army when that is the plan, comes before stones.
  if (u.k !== 'art' && u.k !== 'eng') {
    let e: Unit | null = null,
      ed = g.k === 'hunt' ? 40 : 10;
    for (const x of w.units.values())
      if (x.city === foe && isLand(x) && (g.k === 'hunt' || UNITS[x.k].range > 3)) {
        const q = d2(u, x);
        if (q < ed) {
          ed = q;
          e = x;
        }
      }
    if (e) {
      march(w, u, cell(e), d.speed * 0.8);
      if (isLand(u)) mines(w, u, F);
      return;
    }
  }
  // Artillery stops at a good distance, helicopters circle, the others go to the wall.
  const stop = u.k === 'art' ? 8 : u.k === 'heli' || u.k === 'rocket' || u.k === 'aa' ? 2.6 : 1.8,
    slow = isLand(u) ? pace[u.city] : d.speed;
  if (gap(u, goal) > stop)
    march(
      w,
      u,
      goal.road >= 0 ? goal.road : cell(mid(goal)),
      slow * (isLand(u) && w.owner[cell(u)] === foe + 1 ? 0.35 : 0.95),
    );
  if (!isLand(u)) return;
  mines(w, u, F);
  occupy(w, u, k);
}
/** Defence: towards the invader if it is on our land, otherwise the rally point or the base. */
function guard(w: World, u: Unit, foe: number, rally: [number, number] | null) {
  const c = w.cities[u.city],
    d = UNITS[u.k];
  if (isSea(u)) {
    if (u.mode !== 'base') goHome(w, u);
    return;
  }
  let near: Unit | null = null,
    nd = rally ? 12 : 60;
  for (const e of w.units.values())
    if (e.city === foe && (isLand(e) || (e.k === 'heli' && (d.vs.air ?? 1))) && w.owner[cell(e)] === c.id + 1) {
      const q = d2(u, e);
      if (q < nd) {
        nd = q;
        near = e;
      }
    }
  if (near && u.k !== 'eng') {
    if (nd > d.range * 0.8) march(w, u, cell(near), d.speed);
    u.mode = 'route';
    if (isLand(u)) mines(w, u, w.cities[foe]);
    return;
  }
  if (rally) {
    if (Math.hypot(u.x - rally[0], u.y - rally[1]) > 1.6) march(w, u, idx(rally[0], rally[1]), d.speed);
    u.mode = 'route';
    return;
  }
  if (u.mode !== 'base') goHome(w, u);
  else u.hp = Math.min(fullHp(u), u.hp + 0.12);
}
const nearWall = (w: World, u: Unit) => {
  const X = Math.floor(u.x),
    Y = Math.floor(u.y);
  for (const [a, b] of SIDES) if (inMap(X + a, Y + b) && w.wall[idx(X + a, Y + b)]) return true;
  return false;
};
/** Enemy building worth a shell within range. `armed`: only those that shoot back. */
function target(w: World, u: Unit, foe: number, r: number, armed: boolean, want = 0): Building | null {
  let best: Building | null = null,
    bs = -1e9;
  const X = Math.floor(u.x),
    Y = Math.floor(u.y),
    R = Math.ceil(r);
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      if (!inMap(X + x, Y + y)) continue;
      const id = w.at[idx(X + x, Y + y)];
      if (!id) continue;
      const b = w.buildings.get(id);
      if (!b || b.city !== foe || isGreen(b.type) || (armed && !TOWERS[b.type]) || heldBy(w, id) === u.city) continue;
      const q = Math.hypot(x, y);
      if (q > r) continue;
      const cat = BUILDINGS[b.type].cat,
        s =
          (b.id === want
            ? 60
            : TOWERS[b.type]
              ? 40
              : cat === 'defense'
                ? 26
                : b.type === 'hall'
                  ? 18
                  : cat === 'energy'
                    ? 12
                    : 2) - q;
      if (s > bs) {
        bs = s;
        best = b;
      }
    }
  return best;
}
const shores = new WeakMap<World, Map<string, number>>();
/** Closest reachable water cell to the enemy town hall. */
function shore(w: World, u: Unit, H: Building) {
  let m = shores.get(w);
  if (!m) shores.set(w, (m = new Map()));
  const k = `${u.base}:${H.id}:${w.day}`,
    e = m.get(k);
  if (e !== undefined) return e;
  if (m.size > 60) m.clear();
  const f = field(w, cell(u), true);
  let b = -1,
    bd = 1e9;
  for (let i = 0; i < CELLS; i++)
    if (f[i] < 1e8) {
      const d = Math.hypot(cx(i) - H.x, cy(i) - H.y);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
  m.set(k, b);
  return b;
}
export function mines(w: World, u: Unit, foe: City) {
  if (!foe.mines.length || u.k === 'eng') return;
  const i = cell(u),
    n = foe.mines.indexOf(i);
  if (n < 0) return;
  foe.mines.splice(n, 1);
  boom(w, u.x, u.y, 0.9, 50, foe.id);
}
/** Ground troops take the empty land around them. */
export function occupy(w: World, u: Unit, k: War) {
  if (w.beat % 12 !== u.id % 12 || k.took.length > 1500) return;
  const foe = enemyOf(k, u.city) + 1,
    me = u.city + 1,
    X = Math.floor(u.x),
    Y = Math.floor(u.y),
    H = w.cities[foe - 1];
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++) {
      if (!inMap(X + x, Y + y)) continue;
      const i = idx(X + x, Y + y);
      if (w.owner[i] !== foe || w.at[i] || Math.hypot(X + x - H.x, Y + y - H.y) < 14) continue;
      w.owner[i] = me;
      w.touch(i);
      k.took.push(i, foe, me);
      k.land[side(k, u.city)]++;
    }
}
