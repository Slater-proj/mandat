/**
 * A unit led in person. The player walks, drives or flies on their own screen; the world hears where they are and what
 * they hit, a few times per second, and believes none of it blindly: pace, reach, line of fire and rate of fire are
 * checked here, and only the simulation takes strength away from anybody.
 */
import {
  type BType,
  type Command,
  cx,
  cy,
  type Ground,
  gapTo,
  HUG,
  hidden,
  idx,
  inMap,
  isGreen,
  LEAD,
  type LeadRule,
  MEN,
  OPEN_AIR,
  PARAPETS,
  type Parapet,
  TICKS_PER_DAY,
  UNITS,
  VETERANCY,
  vetOf,
} from '@mandat/shared';
import {
  atWar,
  blast,
  cell,
  d2,
  enemyOf,
  engage,
  flies,
  fullHp,
  hurt,
  inflict,
  isLand,
  mines,
  occupy,
  prey as pick,
  shelter,
} from './battle.ts';
import { no, ok, type Result } from './commands.ts';
import { stepOut } from './garrison.ts';
import type { City, Unit, World } from './world.ts';

interface Lead {
  x: number;
  y: number;
  /** 0 standing, 1 crouching, 2 flat. */
  s: number;
  /** Tick of the last news from the player. */
  at: number;
  /** End of the current burst, and what is left to fire in it. */
  until: number;
  left: number;
  /** Tick from which the next grenade can fly. */
  nade: number;
  /** Behind a wall that is really there. */
  hid: boolean;
  /** Orders to the rest of the squad: 0 hold fire, 1 fire at will, 2 keep their heads down. */
  squad: number;
  /** Ticks from which wounds can be dressed again, and smoke thrown. */
  aid: number;
  fog: number;
  build: number;
  /** The second weapon has its own rate of fire. */
  small: { until: number; left: number };
}
/** Not saved: after a restart, units go back to their orders. */
const leads = new WeakMap<World, Map<number, Lead>>();
const all = (w: World) => {
  let m = leads.get(w);
  if (!m) leads.set(w, (m = new Map()));
  return m;
};
/** Without news for this long, the unit holds its ground and fights on its own. */
const SILENT = 4,
  /** A grenade every so many ticks, and how far an arm throws it. */
  NADE = 7,
  THROW = 2.6,
  /** Bandages and smoke: ticks between two uses, how long the smoke stays and how wide it spreads. */
  AID = 20,
  FOG = 60,
  THICK = 44,
  WIDE = 0.9;
/** Machine gun beside the cannon, carbine of whoever carries a launcher: rifle bullets, whatever the main weapon. */
const SMALL: LeadRule = { go: 0, gap: 1, hits: 6, dmg: 1, range: 6 },
  SECOND = new Set<Unit['k']>(['tank', 'heavy', 'rocket']);
/** Smoke thrown by led squads. Not saved either: it is gone in half a minute. */
const veils = new WeakMap<World, { x: number; y: number; until: number }[]>();
/** Is this unit in the smoke? Whoever aims at it aims badly. */
export function veiled(w: World, u: { x: number; y: number }): boolean {
  const l = veils.get(w);
  if (!l?.length) return false;
  if (l[0].until <= w.beat) l.shift();
  return l.some((q) => q.until > w.beat && Math.hypot(q.x - u.x, q.y - u.y) < WIDE);
}
/** Sandbags piled up by led engineers, one heap in a cell. They outlive the fight, and the town clears them afterwards. */
export interface Heap extends Pick<Parapet, 'x' | 'y' | 'a'> {
  i: number;
  until: number;
}
const BUILD = 40,
  HEAPS = 24,
  /** Days a heap stays once nobody fights any more. */
  STAY = 20;
const bare = (w: World, i: number) => !(w.at[i] || w.road[i] || w.rail[i] || w.wall[i] || w.isWater(i));
/** Every so often: sandbags go when something is built there, or long after the war. */
export function heapsTick(w: World) {
  if (!w.heaps.length) return;
  if (w.wars.length) for (const h of w.heaps) h.until = w.tick + STAY * TICKS_PER_DAY;
  w.heaps = w.heaps.filter((h) => h.until > w.tick && bare(w, h.i));
}
const heaped = (w: World, x: number, y: number) => {
  const { long, wide } = PARAPETS.bags;
  return w.heaps.some((h) => gapTo({ ...h, long, wide }, x, y) < HUG);
};
const ground = (w: World): Ground => ({
  at: w.at,
  road: w.road,
  rail: w.rail,
  wall: w.wall,
  tree: w.tree,
  owner: w.owner,
  wet: (i) => w.isWater(i),
});
export const leadOf = (w: World, u: Unit): Lead | undefined => {
  const l = all(w).get(u.id);
  if (l && w.beat - l.at <= SILENT) return l;
  // Kept until the barrel has cooled down: letting go and taking over again does not reload anything.
  if (l && w.beat >= Math.max(l.until, l.nade)) all(w).delete(u.id);
  return undefined;
};
/** Plots that are mostly fields, courts, tarmac or lawn: one sees across them. */
const OPEN = new Set<BType>([
  ...OPEN_AIR,
  'farm',
  'sports',
  'pitch',
  'range',
  'cemetery',
  'solar',
  'carpark',
  'airport',
  'intl',
  'quarry',
  'dump',
  'lumber',
  'reserve',
  'mine',
  'spaceport',
  'fountain',
  'statue',
  'stonehenge',
  'moai',
  'wind',
  'well',
]);
/**
 * Nothing solid between two points, except where the shot comes from and what it aims at. A building does not fill its
 * plot: the player, who sees the real walls, may shoot past a corner but not through a house.
 */
function clear(w: World, a: { x: number; y: number }, b: { x: number; y: number }, but: number) {
  const far = d2(a, b),
    n = Math.ceil(far * 6);
  let shut = 0;
  for (let k = 1; k < n; k++) {
    const i = idx(Math.floor(a.x + ((b.x - a.x) * k) / n), Math.floor(a.y + ((b.y - a.y) * k) / n)),
      id = w.at[i];
    if (w.wall[i]) return false;
    if (!id || id === but || id === w.at[cell(a)] || OPEN.has(w.buildings.get(id)?.type ?? 'park')) continue;
    shut += far / n;
    if (shut > 0.55) return false;
  }
  return true;
}
/** Answers `ok` when something was really hit: this is what the player sees as a hit marker. */
export function lead(w: World, c: City, q: Extract<Command, { k: 'lead' }>): Result {
  const u = w.units.get(q.u),
    r = u && LEAD[u.k];
  if (!u || u.city !== c.id) return no('Cette unité n’est plus sous vos ordres');
  if (!r) return no('Cette unité ne se dirige pas à la main');
  if (q.off) {
    const l = all(w).get(u.id);
    if (l) l.at = w.beat - SILENT - 1;
    return ok('');
  }
  if (!inMap(Math.floor(q.x), Math.floor(q.y))) return no('');
  const i = idx(Math.floor(q.x), Math.floor(q.y)),
    war = atWar(w, c.id),
    foe = war ? enemyOf(war, c.id) : -1,
    land = w.owner[i] - 1;
  if (land >= 0 && land !== c.id && land !== foe && !c.allies.includes(land))
    return no(`Demi-tour : ce territoire appartient à ${w.cities[land].name}`);
  let l = all(w).get(u.id);
  // Led in person, a squad comes out first.
  if (u.fort) stepOut(w, u);
  if (!l)
    all(w).set(
      u.id,
      (l = {
        x: u.x,
        y: u.y,
        s: 0,
        at: w.beat,
        until: 0,
        left: 0,
        nade: 0,
        hid: false,
        squad: 0,
        aid: 0,
        fog: 0,
        build: 0,
        small: { until: 0, left: 0 },
      }),
    );
  else if (w.beat - l.at > SILENT) [l.x, l.y] = [u.x, u.y];
  l.at = w.beat;
  l.s = q.s;
  l.squad = q.squad ?? l.squad;
  // Neither through walls nor on water: the unit then waits at the last honest place.
  if (flies(u) || (!w.wall[i] && !w.isWater(i) && (!w.at[i] || isGreen(w.buildings.get(w.at[i])?.type ?? ''))))
    [l.x, l.y] = [q.x, q.y];
  // Taken at their word about nothing: the wall is on the map, or it is not.
  l.hid = !!q.cover && (hidden(ground(w), l.x, l.y) || heaped(w, l.x, l.y));
  if (q.build !== undefined) return pile(w, u, l, q.build);
  if (q.aid) return bandage(w, u, l);
  if (q.smoke) return smoke(w, u, l, q);
  return q.n ? fire(w, u, l, r, foe, q) : ok('');
}
/** A dressing closes the wounds of whoever still stands, even under fire; nobody comes back from the dead. */
function bandage(w: World, u: Unit, l: Lead): Result {
  if (!(u.k in MEN) || w.beat < l.aid || u.sup > 0.6) return no('');
  const man = fullHp(u) / MEN[u.k as 'inf'],
    top = Math.ceil(u.hp / man - 1e-6) * man;
  if (top - u.hp < 0.05) return no('');
  l.aid = w.beat + AID;
  u.hp = Math.min(top, u.hp + man * 0.7);
  return ok('');
}
function smoke(w: World, u: Unit, l: Lead, q: Extract<Command, { k: 'lead' }>): Result {
  if (w.beat < l.fog || q.X === undefined || q.Y === undefined) return no('');
  if (UNITS[u.k].skin === 'air' || Math.hypot(q.X - l.x, q.Y - l.y) > THROW) return no('');
  l.fog = w.beat + FOG;
  const v = veils.get(w) ?? [];
  v.push({ x: q.X, y: q.Y, until: w.beat + THICK });
  veils.set(w, v);
  return ok('');
}
/** Engineers fill sandbags in front of them: a wall of their own, on open ground. */
function pile(w: World, u: Unit, l: Lead, a: number): Result {
  const x = l.x + Math.sin(a) * 0.065,
    y = l.y + Math.cos(a) * 0.065,
    X = Math.floor(x),
    Y = Math.floor(y),
    i = inMap(X, Y) ? idx(X, Y) : -1;
  if (u.k !== 'eng' || w.beat < l.build || u.sup > 0.6) return no('');
  if (i < 0 || !bare(w, i)) return no('Pas de place pour un muret ici');
  w.heaps = w.heaps.filter((h) => h.i !== i).slice(1 - HEAPS);
  w.heaps.push({ i, x, y, a, until: w.tick + STAY * TICKS_PER_DAY });
  l.build = w.beat + BUILD;
  return ok('');
}
/** The other soldiers of the squad fire on their own, or pour bullets on the enemy to keep them down. */
function comrades(w: World, u: Unit, l: Lead, foe: number) {
  if (!l.squad || u.cd || !(u.k in MEN) || u.hp <= fullHp(u) / MEN[u.k as 'inf']) return;
  const d = UNITS[u.k],
    t = pick(w, u, foe, d.range, d.vs, true);
  if (!t || !clear(w, u, t, 0)) return;
  if (l.squad === 2 && UNITS[t.k].skin === 'foot') {
    inflict(w, u, t, 0.4);
    t.sup = Math.min(1, t.sup + 0.34);
    u.cd = 3;
    return;
  }
  engage(w, u, t);
  // One rifle fewer: that of the player.
  u.cd += 2;
}
function fire(w: World, u: Unit, l: Lead, r: LeadRule, foe: number, q: Extract<Command, { k: 'lead' }>): Result {
  if (foe < 0) return no('');
  const from = { x: l.x, y: l.y };
  // The player cannot be far ahead of the unit the others see.
  if (d2(from, u) > r.go * 3 + 1) return no('');
  if (q.nade) {
    if (!(u.k in MEN) || w.beat < l.nade || q.X === undefined || q.Y === undefined) return no('');
    if (Math.hypot(q.X - from.x, q.Y - from.y) > THROW) return no('');
    l.nade = w.beat + NADE;
    blast(w, q.X, q.Y, 0.8, 34, u);
    return ok('');
  }
  const side = !!q.small && SECOND.has(u.k),
    c = side ? l.small : l;
  if (side) r = SMALL;
  if (w.beat >= c.until) {
    c.until = w.beat + r.gap;
    c.left = r.hits;
  }
  const n = Math.min(c.left, q.n ?? 0);
  if (n <= 0) return no('');
  const prey = q.foe ? w.units.get(q.foe) : undefined,
    b = q.at ? w.buildings.get(q.at) : undefined,
    skill = VETERANCY[vetOf(u.xp)].dmg;
  if (prey && prey.city === foe) {
    const k = UNITS[side ? 'inf' : u.k].vs[UNITS[prey.k].skin] ?? 1;
    if (!k || d2(from, prey) > r.range + 1 || (!r.arc && !clear(w, from, prey, prey.fort))) return no('');
    c.left -= n;
    if (r.blast) blast(w, prey.x, prey.y, r.blast, r.dmg * skill, u);
    else inflict(w, u, prey, n * r.dmg * k * skill * shelter(w, prey));
    return ok('');
  }
  if (b && b.city === foe) {
    const m = { x: b.x + b.n / 2, y: b.y + b.n / 2 };
    if (d2(from, m) > r.range + b.n || (!r.arc && !clear(w, from, m, b.id))) return no('');
    c.left -= n;
    if (r.blast) blast(w, m.x, m.y, r.blast, r.dmg * skill, u);
    else hurt(w, b, n * r.dmg * (UNITS[u.k].vs.wall ?? 1) * 0.5, u.city);
    return ok('');
  }
  return no('');
}
/** One tick of a led unit: it catches up with the player, no faster than its legs or its engine. False without a leader. */
export function follow(w: World, u: Unit): boolean {
  const l = leadOf(w, u),
    r = LEAD[u.k];
  if (!l || !r) return false;
  const dx = l.x - u.x,
    dy = l.y - u.y,
    d = Math.hypot(dx, dy),
    go = Math.min(d, r.go * (l.s === 2 ? 0.35 : l.s ? 0.6 : 1));
  if (d > 1e-3) {
    u.x += (dx / d) * go;
    u.y += (dy / d) * go;
  }
  u.mode = atWar(w, u.city) ? 'combat' : 'route';
  const i = cell(u);
  // Where the player leaves it, the unit digs in.
  u.ord = { k: 'hold', x: cx(i), y: cy(i), fx: cx(i), fy: cy(i), dx: 0, dy: 0, foe: 0, target: 0 };
  const k = atWar(w, u.city);
  if (k && isLand(u)) {
    mines(w, u, w.cities[enemyOf(k, u.city)]);
    if (w.units.has(u.id)) {
      occupy(w, u, k);
      comrades(w, u, l, enemyOf(k, u.city));
    }
  }
  return true;
}
/** Low on the ground, a led unit is harder to hit; behind a wall, harder still. */
export function crouch(w: World, u: Unit) {
  const l = leadOf(w, u),
    s = l?.s ?? 0;
  return [1, 0.85, 0.65][s] * (l?.hid ? [0.85, 0.6, 0.65][s] : 1);
}
