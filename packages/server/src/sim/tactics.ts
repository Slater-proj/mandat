/**
 * Generals. Each city owns a tiny neural network (14 inputs, 10 neurons, 6 outputs, 216 weights) that looks at the war
 * every three hours and picks a posture: rush the town hall, silence the defences first, hunt the enemy army, starve its
 * industry, regroup, or go home. One decision costs about two hundred multiplications: nothing next to a single citizen.
 *
 * Trained by thousands of manoeuvres inside the game's own battlefield (`npm run manoeuvres`), it keeps learning in
 * play. A war is fought with weights moved slightly in a random direction: if it goes better than this city is used to,
 * its general moves that way for good; if it goes worse, the other way (evolution strategy, one sample at a time).
 * Losers also study those who beat them. No player needs to be there.
 */
import { type BType, BUILDINGS, cx, cy, idx, MAP, POSTURE_KEYS, type Posture, TOWERS, UNITS } from '@mandat/shared';
import { campaign, cell, d2, enemyOf, fullHp, hall, isLand, side, unitsOf } from './battle.ts';
import { quarters } from './garrison.ts';
import { clamp, Rng } from './rng.ts';
import { DRILLED } from './tactics-weights.ts';
import { imagine, PLANS, type Table } from './wargame.ts';
import type { Building, City, Unit, War, World } from './world.ts';

export const T_IN = 14,
  T_HID = 10,
  T_OUT = POSTURE_KEYS.length,
  T_SIZE = T_IN * T_HID + T_HID + T_HID * T_OUT + T_OUT;
/** Size of the random step tried in each war, and how fast a general believes its result. */
export const TACTICS = { step: 0.12, rate: 0.35, study: 0.12 };
/** Ticks between two looks at the map. */
const LOOK = 18;

export interface General {
  w: number[];
  /** Direction tried in the war under way, 0 in peace. */
  seed: number;
  wars: number;
  /** Average outcome so far, -1 (crushed) to 1 (triumph). */
  score: number;
  /** `odds`: what the staff expects of each posture, 0 to 100. Empty before the first look. */
  plan: { k: Posture; target: number; at: number; odds: number[] };
  /** Only for exercises: this general follows its network and nothing else. */
  blind?: boolean;
}
export const newGeneral = (): General => ({
  w: [...DRILLED],
  seed: 0,
  wars: 0,
  score: 0,
  plan: { k: 'home', target: 0, at: 0, odds: [] },
});
const act = (x: number) => x / (1 + (x < 0 ? -x : x));

/** Scores of the six postures. */
export function judge(w: ArrayLike<number>, f: ArrayLike<number>): number[] {
  const h: number[] = [];
  let k = 0;
  for (let j = 0; j < T_HID; j++) {
    let s = w[T_IN * T_HID + j];
    for (let i = 0; i < T_IN; i++) s += w[k++] * f[i];
    h.push(act(s));
  }
  k = T_IN * T_HID + T_HID;
  const out: number[] = [];
  for (let o = 0; o < T_OUT; o++) {
    let s = w[T_IN * T_HID + T_HID + T_HID * T_OUT + o];
    for (let j = 0; j < T_HID; j++) s += w[k++] * h[j];
    out.push(s);
  }
  return out;
}
/** The direction a war explores: the same seed always gives the same one. */
export function drift(seed: number): number[] {
  const r = new Rng(seed);
  // Sum of three draws: close enough to a bell curve, without logarithms.
  return Array.from({ length: T_SIZE }, () => r.range(-1, 1) + r.range(-1, 1) + r.range(-1, 1));
}
const tried = new WeakMap<General, { seed: number; w: number[] }>();
/** Weights in use: what the general knows, plus what this war is trying. */
function mindset(g: General): number[] {
  if (!g.seed) return g.w;
  let t = tried.get(g);
  if (t?.seed !== g.seed) {
    const d = drift(g.seed);
    t = { seed: g.seed, w: g.w.map((x, i) => x + d[i] * TACTICS.step) };
    tried.set(g, t);
  }
  return t.w;
}

const strength = (u: Unit) => (UNITS[u.k].cost / 1000) * (u.hp / fullHp(u));
const guns = (w: World, c: number) => {
  const l: Building[] = [];
  for (const t of Object.keys(TOWERS) as BType[]) for (const b of w.of(c, t)) if (b.on) l.push(b);
  return l;
};
/** Where the army stands, on average. */
function centre(w: World, l: Unit[], c: City): { x: number; y: number } {
  const g = l.filter(isLand);
  if (!g.length) {
    const h = hall(w, c.id);
    return { x: h?.x ?? c.x, y: h?.y ?? c.y };
  }
  return { x: g.reduce((s, u) => s + u.x, 0) / g.length, y: g.reduce((s, u) => s + u.y, 0) / g.length };
}
/** The war as a general sees it, every number between -1 and 1. */
export function survey(w: World, k: War, c: City): number[] {
  const s = side(k, c.id),
    F = w.cities[enemyOf(k, c.id)],
    us = unitsOf(w, c.id),
    them = unitsOf(w, F.id),
    at = centre(w, us, c),
    H = hall(w, F.id) ?? F,
    sum = (l: Unit[]) => l.reduce((a, u) => a + strength(u), 0),
    ratio = (a: number, b: number) => (a - b) / (a + b + 0.1),
    mine = sum(us),
    towers = guns(w, F.id),
    near = towers.filter((b) => d2(b, at) < 12).length * 3,
    far = us.filter((u) => u.k === 'art' || u.k === 'heli' || u.k === 'air');
  return [
    ratio(mine, sum(them)),
    us.length ? (us.reduce((a, u) => a + u.hp / fullHp(u), 0) / us.length) * 2 - 1 : -1,
    ratio(sum(us.filter((u) => d2(u, at) < 12)), sum(them.filter((u) => d2(u, at) < 12)) + near),
    Math.min(1, d2(at, H) / 60) * 2 - 1,
    Math.min(1, towers.length / 6),
    Math.min(1, them.filter((u) => isLand(u) && w.owner[cell(u)] === c.id + 1).length / 6),
    k.fatigue[s] / 60 - 0.5,
    k.fatigue[1 - s] / 60 - 0.5,
    mine ? sum(far) / mine : 0,
    them.length ? them.filter((u) => u.k === 'rocket' || u.k === 'aa').length / them.length : 0,
    Math.min(1, Math.floor(campaign(w, k)) / 25),
    s ? -1 : 1,
    k.siege[s] / 4,
    k.siege[1 - s] / 4,
  ];
}
const closest = (l: Building[], at: { x: number; y: number }) => {
  let best = 0,
    d = 1e9;
  for (const b of l) {
    const q = d2(b, at);
    if (q < d) {
      d = q;
      best = b.id;
    }
  }
  return best;
};
/** Assembly point: on our side, towards the enemy, on a street if there is one. */
function assembly(w: World, c: City, F: City): number {
  const L = Math.hypot(F.x - c.x, F.y - c.y) || 1,
    x = Math.round(clamp(c.x + ((F.x - c.x) / L) * 13, 2, MAP - 3)),
    y = Math.round(clamp(c.y + ((F.y - c.y) / L) * 13, 2, MAP - 3));
  let best = idx(c.x, c.y),
    bs = 1e9;
  for (let b = -6; b <= 6; b++)
    for (let a = -6; a <= 6; a++) {
      if (x + a < 0 || y + b < 0 || x + a >= MAP || y + b >= MAP) continue;
      const i = idx(x + a, y + b);
      if (w.isWater(i) || w.at[i] || w.owner[i] !== c.id + 1) continue;
      const s = Math.hypot(a, b) + (w.road[i] ? 0 : 4);
      if (s < bs) {
        bs = s;
        best = i;
      }
    }
  return best;
}
/** Share of the trained intuition in the final choice; the rest comes from the battles imagined on the map table. */
const GUT = 0.25;
/** Headquarters at work: a new posture for each side when it is time. */
export function command(w: World, k: War) {
  // One staff now, the other half a watch later: the town never waits for both.
  const due = [k.a, k.b].filter((_, s) => (w.beat + k.id + s * (LOOK / 2)) % LOOK === 0);
  if (!due.length) return;
  const meet = [k.a, k.b].map((id) => assembly(w, w.cities[id], w.cities[enemyOf(k, id)])) as [number, number],
    spots = meet.map((i) => ({ x: cx(i), y: cy(i) })) as Table['meet'];
  for (const id of due) {
    const c = w.cities[id],
      g = c.general,
      F = w.cities[enemyOf(k, id)];
    let v = judge(mindset(g), survey(w, k, c));
    const seen = g.blind ? null : imagine(w, k, id, spots);
    if (seen) {
      const best = POSTURE_KEYS.map(() => -1);
      PLANS.forEach((p, i) => {
        const o = POSTURE_KEYS.indexOf(p.now);
        best[o] = Math.max(best[o], seen[i]);
      });
      v = v.map((x, i) => best[i] * (1 - GUT) + clamp(x, -1, 1) * GUT);
    }
    const odds = seen ? v.map((x) => Math.round(clamp(x * 50 + 50))) : [];
    let best = 0;
    // Changing one's mind has a price: columns that turn round at every hour never arrive.
    if (g.plan.at) v[POSTURE_KEYS.indexOf(g.plan.k)] += seen ? 0.08 : 0.03;
    for (let i = 1; i < v.length; i++) if (v[i] > v[best]) best = i;
    const p = POSTURE_KEYS[best],
      at = centre(w, unitsOf(w, id), c),
      works = (['coal', 'gasplant', 'fusion', 'hydro', 'solar', 'arms', 'airbase', 'barracks'] as BType[]).flatMap(
        (t) => w.of(F.id, t),
      );
    g.plan = {
      k: p,
      target: p === 'siege' ? closest(guns(w, F.id), at) : p === 'starve' ? closest(works, at) : 0,
      at: meet[side(k, id)],
      odds,
    };
    // A mayor who plays keeps the last word on whether to attack at all.
    if (!c.player) c.stance = p === 'home' ? 'guard' : 'attack';
    quarters(w, k, c);
  }
}
/** Both generals set off with an idea of their own. */
export function muster(w: World, k: War) {
  for (const id of [k.a, k.b]) {
    const g = w.cities[id].general;
    g.seed = w.rng.int(1, 2e9);
    g.plan = { k: 'home', target: 0, at: 0, odds: [] };
  }
}
/** What each side makes of the war once it is over. `edge`: balance of power as it stood. */
export function debrief(w: World, k: War, winner: number, edge: number) {
  const gs = [k.a, k.b].map((id) => w.cities[id].general),
    // Never a negative zero: it would not survive a save.
    round = (x: number) => Math.round(clamp(x, -6, 6) * 1e4) / 1e4 + 0;
  [k.a, k.b].forEach((id, s) => {
    const g = gs[s],
      v = winner === id ? 1 : winner >= 0 ? -1 : clamp((s ? -edge : edge) / 40, -0.6, 0.6);
    if (g.seed) {
      const d = drift(g.seed),
        gain = (v - g.score) * TACTICS.rate * TACTICS.step;
      for (let i = 0; i < T_SIZE; i++) g.w[i] = round(g.w[i] + d[i] * gain);
    }
    g.seed = 0;
    g.wars++;
    g.score = Math.round((g.score + (v - g.score) * 0.3) * 100) / 100;
  });
  // The beaten side reads the winner's reports.
  if (winner >= 0) {
    const s = winner === k.a ? 0 : 1,
      W = gs[s].w,
      L = gs[1 - s].w;
    for (let i = 0; i < T_SIZE; i++) L[i] = round(L[i] + (W[i] - L[i]) * TACTICS.study);
  }
}
/** Shortest way to say how strong a position is: used by mayors before they pick a fight. */
export const fortified = (w: World, c: number) =>
  guns(w, c).reduce((s, b) => s + BUILDINGS[b.type].cost / 1000, 0) + w.of(c, 'sam').length * 3;
