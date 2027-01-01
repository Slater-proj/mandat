/**
 * The map table of a general. Before choosing a posture, the staff plays it out in its head: a simplified copy of the
 * two armies (positions, strength, guns in range, ground that slows down, siege of the town hall) runs forward for
 * several days, once per plan. No luck, no paths, no civilians: a few milliseconds for eleven days of war, whatever the
 * size of the armies, and nothing here ever touches the real world.
 */
import {
  type Armour,
  type BType,
  bastionOf,
  idx,
  MAP,
  type Posture,
  RADAR_REACH,
  TOWERS,
  UNITS,
  type UnitKind,
  WATCH,
} from '@mandat/shared';
import { bulk, campaign, enemyOf, fullHp, hall, holds, isLand, isSea, mid, side } from './battle.ts';
import { wallsOf } from './garrison.ts';
import { clamp } from './rng.ts';
import type { War, World } from './world.ts';

/** Weight of the most likely enemy plan; the rest goes to its opposite. */
const LIKELY = 0.7;
/** Rounds per move on the map table, and how far ahead the staff looks. */
const STEP = 12,
  AHEAD = 11 * WATCH;
/** A plan: the posture taken now, and the one that follows once the army is gathered (days, posture). */
export interface Plan {
  now: Posture;
  later?: [days: number, next: Posture];
}
export const PLANS: Plan[] = [
  { now: 'rush' },
  { now: 'siege' },
  { now: 'hunt' },
  { now: 'starve' },
  { now: 'home' },
  { now: 'mass', later: [1, 'rush'] },
  { now: 'mass', later: [3, 'rush'] },
  { now: 'hunt', later: [3, 'rush'] },
  { now: 'home', later: [4, 'rush'] },
];
/** Half of the squads that defend their town hall do it from a window: what still reaches them, on average. */
const NOOK = 0.7;
interface Pawn {
  s: 0 | 1;
  x: number;
  y: number;
  hp: number;
  full: number;
  dmg: number;
  range: number;
  speed: number;
  skin: Armour;
  vs: Partial<Record<Armour, number>>;
  land: boolean;
  /** Fires at a zone, stays behind. */
  gun: boolean;
  worth: number;
  foe: Pawn | null;
  /** On foot: a house around its own town hall can take it in. Then the house it holds (-1: none) and what walls let through. */
  foot: boolean;
  roof: number;
  cover: number;
  kind: UnitKind;
  /** Squads under this piece, and how many of them one shell reaches on average. */
  n: number;
  tight: number;
}
interface Fort {
  s: 0 | 1;
  x: number;
  y: number;
  hp: number;
  bulk: number;
  dmg: number;
  range: number;
  vs: Partial<Record<Armour, number>>;
}
export interface Table {
  pawns: Pawn[];
  /** Strength of the houses held at the start. */
  roofs: { hp: number; bulk: number }[];
  forts: Fort[];
  works: [{ x: number; y: number }[], { x: number; y: number }[]];
  halls: [{ x: number; y: number }, { x: number; y: number }];
  meet: [{ x: number; y: number }, { x: number; y: number }];
  /** Whose land each cell is: 1 for the first side, 2 for the second, 0 otherwise. */
  land: Uint8Array;
  siege: [number, number];
  beat: number;
  young: number;
}
const WORKS: BType[] = ['coal', 'gasplant', 'fusion', 'hydro', 'solar', 'arms', 'airbase', 'barracks'];

/** Sets the pieces down. `meet`: where each army gathers. */
export function layOut(w: World, k: War, meet: Table['meet'], most = MOST): Table | null {
  const ids = [k.a, k.b],
    H = ids.map((id) => hall(w, id));
  if (!H[0] || !H[1]) return null;
  const roofs: Table['roofs'] = [],
    held = new Map<number, number>(),
    pawns: Pawn[] = [],
    forts: Fort[] = [];
  for (const u of w.units.values()) {
    if (!ids.includes(u.city) || isSea(u) || u.k === 'eng') continue;
    const d = UNITS[u.k],
      b = u.fort ? w.buildings.get(u.fort) : undefined;
    if (b && !held.has(b.id)) held.set(b.id, roofs.push({ hp: b.hp, bulk: bulk(b) }) - 1);
    pawns.push({
      s: side(k, u.city) as 0 | 1,
      x: u.x,
      y: u.y,
      hp: u.hp,
      full: fullHp(u),
      // A squadron strikes about once a day: its bombs are spread over the hours.
      dmg: u.k === 'air' ? 0.6 : d.dmg,
      range: d.range + (b ? bastionOf(b).reach : 0),
      speed: d.speed,
      skin: d.skin,
      vs: d.vs,
      land: isLand(u),
      gun: u.k === 'art',
      worth: d.cost / 1000,
      foe: null,
      foot: d.skin === 'foot',
      roof: b ? held.get(b.id)! : -1,
      cover: b ? wallsOf(w, u) : 1,
      kind: u.k,
      n: 1,
      tight: 1,
    });
  }
  for (const s of [0, 1] as const) {
    const far = w.of(ids[s], 'radar').some((b) => b.on) ? RADAR_REACH : 1;
    for (const t of Object.keys(TOWERS) as BType[])
      for (const b of w.of(ids[s], t)) {
        const d = TOWERS[t]!;
        if (b.on)
          forts.push({
            s,
            ...mid(b),
            hp: b.hp,
            bulk: bulk(b),
            dmg: (d.dmg * STEP) / d.pace,
            range: d.range * far,
            vs: d.vs,
          });
      }
  }
  const land = new Uint8Array(w.owner.length);
  for (let i = 0; i < land.length; i++) land[i] = w.owner[i] === k.a + 1 ? 1 : w.owner[i] === k.b + 1 ? 2 : 0;
  return {
    pawns: gather(pawns, most),
    roofs,
    forts,
    works: ids.map((id) => WORKS.flatMap((t) => w.of(id, t).map(mid))) as Table['works'],
    halls: [mid(H[0]), mid(H[1])],
    meet,
    land,
    siege: [k.siege[0], k.siege[1]],
    beat: w.beat,
    young: Math.floor(campaign(w, k)),
  };
}
/** Pieces a staff can move about without losing the thread. */
const MOST = 80;
/**
 * Large armies are moved by companies: squads of a kind that stand close together become one piece, as strong as all of
 * them and weaker with each one it loses. The work grows with the square of the pieces: with every squad on the table, a
 * war between two big towns stopped the server for seconds.
 */
export function gather(l: Pawn[], most = MOST): Pawn[] {
  let out = l;
  for (let reach = 2; out.length > most && reach <= 32; reach *= 2) {
    const groups: Pawn[][] = [];
    for (const p of l) {
      const g = groups.find(
        ([q]) =>
          q.s === p.s && q.kind === p.kind && q.roof === p.roof && q.range === p.range && gap2(q, p) <= reach * reach,
      );
      if (g) g.push(p);
      else groups.push([p]);
    }
    out = groups.map((g) => {
      if (g.length === 1) return g[0];
      const sum = (f: (p: Pawn) => number) => g.reduce((n, p) => n + f(p), 0),
        full = sum((p) => p.full);
      return {
        ...g[0],
        x: sum((p) => p.x) / g.length,
        y: sum((p) => p.y) / g.length,
        hp: sum((p) => p.hp),
        full,
        dmg: sum((p) => p.dmg),
        worth: sum((p) => p.worth),
        cover: sum((p) => p.cover) / g.length,
        n: g.length,
        tight: sum((p) => g.filter((q) => gap2(p, q) < 1).length) / g.length,
      };
    });
  }
  return out;
}
type Spot = { x: number; y: number };
const gap2 = (a: Spot, b: Spot) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y),
  gapTo = (a: Spot, b: Spot) => Math.sqrt(gap2(a, b)),
  /** Share of the squads of a piece that still stand. */
  up = (p: Pawn) => (p.n === 1 ? 1 : Math.ceil((p.hp * p.n) / p.full) / p.n);
function closest<T extends Spot>(l: T[], at: Pawn): T | null {
  let best: T | null = null,
    d = 1e9;
  for (const q of l) {
    const v = gap2(q, at);
    if (v < d) {
      d = v;
      best = q;
    }
  }
  return best;
}
function go(p: Pawn, to: Spot, stop: number, pace: number) {
  const d = gapTo(p, to);
  if (d <= stop) return;
  // Streets bend and slopes slow down: a straight line is flattered by about a fifth.
  const m = Math.min(d - stop, pace * STEP * 0.8);
  p.x = clamp(p.x + ((to.x - p.x) / d) * m, 0, MAP - 1);
  p.y = clamp(p.y + ((to.y - p.y) / d) * m, 0, MAP - 1);
}
/** A squad heals while it rests; those that are gone stay gone. */
const rest = (p: Pawn, rate: number) => {
  const k = up(p);
  p.hp = Math.min(p.full * k, p.hp + rate * STEP * p.n * k);
};
/** Plays both plans out. Result for the first side: 1 when the enemy town hall falls, -1 when ours does. */
export function playOut(T: Table, plans: [Plan, Plan]): number {
  const all = T.pawns.map((p) => ({ ...p })),
    forts = T.forts.map((f) => ({ ...f })),
    roofs = T.roofs.map((f) => ({ ...f })),
    siege = [...T.siege],
    pace = [1, 1],
    start = [0, 0];
  let live = all;
  for (const p of all) {
    if (p.land) pace[p.s] = Math.min(pace[p.s], p.speed);
    start[p.s] += (p.worth * p.hp) / p.full;
  }
  /** What walls let through: the house a squad holds, or one of those around its town hall when it defends it. */
  const hidden = (e: Pawn, plan: Posture) =>
    e.roof >= 0
      ? roofs[e.roof].hp > 0
        ? e.cover
        : 1
      : e.foot && plan === 'home' && gap2(e, T.halls[e.s]) < 81
        ? NOOK
        : 1;
  for (let t = 0; t < AHEAD; t += STEP) {
    const day = t / WATCH,
      post = plans.map((q) => (q.later && day >= q.later[0] ? q.later[1] : q.now));
    const camp = [live.filter((p) => !p.s), live.filter((p) => p.s)];
    // Who can fire at whom, best target first.
    for (const p of live) {
      p.foe = null;
      let bs = 0;
      const { x, y, range, vs } = p,
        reach = range * range;
      for (const e of camp[1 - p.s]) {
        const dx = e.x - x,
          dy = e.y - y,
          d2 = dx * dx + dy * dy;
        if (d2 > reach) continue;
        const m = vs[e.skin] ?? 1;
        if (!m) continue;
        const s = m * (1.4 - (0.6 * e.hp) / e.full) * (1.3 - (0.5 * Math.sqrt(d2)) / range);
        if (s > bs) {
          bs = s;
          p.foe = e;
        }
      }
    }
    // Losses of this round are counted at its end.
    const might = live.map((p) => p.dmg * up(p));
    // Everybody fires at the same time.
    for (const [i, p] of live.entries()) {
      const dmg = might[i],
        own = T.land[idx(Math.floor(p.x), Math.floor(p.y))] === p.s + 1;
      if (p.foe) {
        const e = p.foe;
        if (p.gun) {
          for (const o of camp[1 - p.s])
            if (o.land && gap2(o, e) < 1)
              o.hp -= dmg * 0.24 * (STEP / 6) * hidden(o, post[o.s]) * (1 + (o.tight - 1) * Math.max(0, o.hp / o.full));
        } else e.hp -= dmg * 0.43 * (STEP / 6) * (own ? 1.3 : 1) * (p.vs[e.skin] ?? 1) * hidden(e, post[e.s]);
        // The house takes the rest, and falls on them in the end.
        const q = e.roof >= 0 ? roofs[e.roof] : null;
        if (q && q.hp > 0) {
          q.hp -= (dmg * (p.gun ? 1 : 0.42 * (p.vs.wall ?? 1)) * (STEP / 6)) / q.bulk;
          if (q.hp <= 0) for (const o of live) if (o.roof === e.roof) o.hp -= o.full * 0.85;
        }
      } else if (post[p.s] !== 'home') {
        const f = forts.find((q) => q.s !== p.s && q.hp > 0 && gap2(q, p) <= (p.range + 0.6) ** 2);
        if (f) f.hp -= (dmg * 0.8 * (p.vs.wall ?? 1) * (STEP / 9)) / f.bulk;
      }
    }
    for (const f of forts) {
      if (f.hp <= 0) continue;
      let best: Pawn | null = null,
        bs = 0;
      for (const e of camp[1 - f.s]) {
        const d2 = gap2(e, f);
        if (d2 > f.range * f.range) continue;
        const s = (f.vs[e.skin] ?? 1) * (1.3 - (0.5 * Math.sqrt(d2)) / f.range);
        if (s > bs) {
          bs = s;
          best = e;
        }
      }
      if (best) best.hp -= f.dmg * 0.95 * (f.vs[best.skin] ?? 1);
    }
    live = live.filter((p) => p.hp > 0);
    for (const s of [0, 1]) camp[s] = camp[s].filter((p) => p.hp > 0);
    for (const p of live) {
      // Whoever holds a house stays in it as long as it stands.
      if (p.roof >= 0 && roofs[p.roof].hp > 0 && (post[p.s] === 'home' || p.foe)) continue;
      const o = (1 - p.s) as 0 | 1,
        plan = post[p.s];
      if (p.foe && p.foe.hp > 0) {
        if (!p.gun && gap2(p, p.foe) > 1.44) go(p, p.foe, 1.2, p.speed * 0.5);
        continue;
      }
      if (plan === 'home') {
        let near: Pawn | null = null,
          nd = 3600;
        for (const e of camp[o])
          if (e.land && T.land[idx(Math.floor(e.x), Math.floor(e.y))] === p.s + 1) {
            const d = gap2(e, p);
            if (d < nd) {
              nd = d;
              near = e;
            }
          }
        if (near) go(p, near, p.range * 0.8, p.speed);
        else {
          go(p, T.halls[p.s], 5, p.speed);
          rest(p, 0.1);
        }
        continue;
      }
      if (plan === 'mass') {
        go(p, T.meet[p.s], 2, p.speed * 0.95);
        if (gap2(p, T.meet[p.s]) < 9) rest(p, 0.25);
        continue;
      }
      if (T.young + day < 1) continue;
      const slow =
        (p.land ? pace[p.s] : p.speed) *
        (p.land && T.land[idx(Math.floor(p.x), Math.floor(p.y))] === o + 1 ? 0.35 : 0.95);
      if (!p.gun) {
        let e: Pawn | null = null,
          ed = plan === 'hunt' ? 1600 : 100;
        for (const x of camp[o])
          if (x.land && (plan === 'hunt' || x.range > 3 || x.roof >= 0)) {
            const d = gap2(x, p);
            // Windows fire further than the street: nobody stands under them without firing back.
            if (d < (plan === 'hunt' || x.range > 3 ? ed : Math.min(ed, 16))) {
              ed = d;
              e = x;
            }
          }
        if (e) {
          go(p, e, p.range * 0.8, p.speed * 0.8);
          continue;
        }
      }
      const goal =
        (plan === 'siege'
          ? closest(
              forts.filter((f) => f.s === o && f.hp > 0),
              p,
            )
          : plan === 'starve'
            ? closest(T.works[o], p)
            : null) ?? T.halls[o];
      go(p, goal, p.gun ? 8 : p.land ? 2 : 2.6, slow);
    }
    // Midnight: who holds the town halls?
    if ((T.beat + t) % WATCH < STEP)
      for (const s of [0, 1] as const) {
        const H = T.halls[1 - s];
        let us = 0,
          them = 0,
          whole = 0;
        for (const p of live) {
          if (!p.land) continue;
          const d = gap2(p, H);
          if (p.s !== s) whole += p.n * up(p);
          if (p.s === s && d < 25) us += p.n * up(p);
          else if (p.s !== s && d < 81) them += p.n * up(p);
        }
        siege[s] = holds(us, them, whole) ? siege[s] + 1 : 0;
        // Sooner is better: less time for the other side to find an answer.
        if (siege[s] >= 4) return (s ? -1 : 1) * (1 - (t / AHEAD) * 0.15);
      }
    // The attacker loses the war with its last soldier.
    if (T.young + day > 2 && !live.some((p) => !p.s)) return -1 + (t / AHEAD) * 0.15;
  }
  const left = [0, 0];
  for (const p of live) left[p.s] += (p.worth * p.hp) / p.full;
  const lost = [start[0] - left[0], start[1] - left[1]],
    scale = start[0] + start[1] + 1;
  return clamp(
    ((lost[1] - lost[0]) * 1.2 + (left[0] - left[1]) * 0.5) / scale + (siege[0] - siege[1]) * 0.12,
    -0.8,
    0.8,
  );
}
/**
 * The enemy as anybody can see it on the map, never its real plan: columns out of their land are coming for the town
 * hall, a crowd far from its barracks is gathering, anything else waits at home.
 */
export const guess = (w: World, k: War, me: number): Plan => {
  const foe = enemyOf(k, me),
    H = hall(w, foe);
  let all = 0,
    out = 0,
    far = 0;
  for (const u of w.units.values()) {
    if (u.city !== foe || !isLand(u)) continue;
    all++;
    if (w.owner[idx(Math.floor(u.x), Math.floor(u.y))] !== foe + 1) out++;
    else if (H && gapTo(u, mid(H)) > 13) far++;
  }
  if (out > all * 0.25) return { now: 'rush' };
  return far > all * 0.5 ? { now: 'mass', later: [1, 'rush'] } : { now: 'home' };
};
/** What each plan is worth for a city, from -1 to 1, in the order of PLANS. */
export function imagine(w: World, k: War, me: number, meet: Table['meet']): number[] | null {
  const T = layOut(w, k, meet);
  if (!T) return null;
  const s = side(k, me),
    foe = guess(w, k, me),
    // Never bet everything on one reading of the enemy: it may also stay home and wait.
    other: Plan = foe.now === 'home' ? { now: 'rush' } : { now: 'home' };
  return PLANS.map((p) => {
    const v = (f: Plan) => (s ? -playOut(T, [f, p]) : playOut(T, [p, f]));
    return v(foe) * LIKELY + v(other) * (1 - LIKELY);
  });
}
