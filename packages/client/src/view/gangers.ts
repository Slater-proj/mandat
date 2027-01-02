/**
 * The crew of a building site, one by one: what each of them does at this stage of the works, where they stand for it,
 * what they look at, and the way they walk with a load. Nothing but the clock decides: the same instant always gives the
 * same scene.
 */
import type { Deed } from './crowd.ts';
import { GESTURES, type Gestured } from './gestures.ts';
import type { Work } from './handtools.ts';
import type { Floor, Spot } from './rise.ts';

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
/** By stage: earthwork, foundations, walls, roof, finishing. The first of each list is the foreman. */
const TRADES: readonly (readonly Deed[])[] = [
  ['note', 'dig', 'cart', 'strike', 'dig', 'tamp', 'cart', 'drill', 'dig'],
  ['note', 'rake', 'cart', 'nail', 'saw', 'plank', 'rake', 'sack', 'nail'],
  ['guide', 'lay', 'plank', 'saw', 'lay', 'sack', 'nail', 'cart', 'lay', 'note'],
  ['guide', 'nail', 'plank', 'saw', 'nail', 'sack', 'nail', 'note'],
  ['note', 'paint', 'saw', 'sack', 'paint', 'sweep', 'plank', 'paint'],
];
/** Done on the last floor built when there is one, facing the void or not. */
const ALOFT = new Set<Deed>(['lay', 'nail']);
const LOADS = new Set<Deed>(['cart', 'sack', 'plank']);
/** Seconds spent at one spot, walk included, and to pick up or put down a load. */
const STAY = 46,
  STOOP = 3.4,
  /** A carrier serves the same place that long. */
  ERRAND = 160;
export interface Hand extends Spot {
  a: number;
  act: Deed;
  work?: Work;
}
interface Plan {
  /** Spots far from each other, one for each worker, on the ground and on the slab. */
  low: Spot[];
  high: Spot[];
  ways: Map<string, Spot[]>;
  /** What each worker is about: worked out when they change place, not at every picture. */
  turns: Map<string, Turn>;
  errands: Map<number, { lots: number; to: Spot }>;
}
interface Turn {
  turn: number;
  cm: number;
  now: Spot & { a: number };
  way: Spot[];
  L: number;
}
const plans = new WeakMap<Floor, Plan>();
/** `n` spots as far as possible from each other. */
function apart(all: Spot[], n: number): Spot[] {
  if (!all.length) return [];
  const l = [all.reduce((a, b) => (Math.hypot(b.x, b.z) > Math.hypot(a.x, a.z) ? b : a))],
    near = all.map(() => 9);
  while (l.length < Math.min(n, all.length)) {
    const last = l[l.length - 1];
    let best = 0;
    all.forEach((o, i) => {
      near[i] = Math.min(near[i], Math.hypot(o.x - last.x, o.z - last.z));
      if (near[i] > near[best]) best = i;
    });
    if (near[best] < 1e-6) break;
    l.push(all[best]);
  }
  return l;
}
function planOf(f: Floor): Plan {
  let p = plans.get(f);
  if (!p) {
    p = { low: apart(f.low, 14), high: apart(f.high, 10), ways: new Map(), turns: new Map(), errands: new Map() };
    plans.set(f, p);
  }
  return p;
}
/** From spot to neighbouring spot, never across what stands there. */
export function walk(all: Spot[], from: Spot, to: Spot, step: number): Spot[] {
  const came = new Map<Spot, Spot | null>([[from, null]]),
    l = [from];
  for (const o of l) {
    if (o === to) break;
    for (const q of all)
      if (
        !came.has(q) &&
        Math.abs(q.x - o.x) + Math.abs(q.z - o.z) < step * 2.05 &&
        Math.hypot(q.x - o.x, q.z - o.z) < step * 1.5
      ) {
        came.set(q, o);
        l.push(q);
      }
  }
  if (!came.has(to)) return [from];
  const way: Spot[] = [];
  for (let o: Spot | null = to; o; o = came.get(o) ?? null) way.unshift(o);
  return way;
}
const long = (l: Spot[]) => l.reduce((s, o, i) => (i ? s + Math.hypot(o.x - l[i - 1].x, o.z - l[i - 1].z) : 0), 0);
/** The point of a way after `d`, and where one looks there: ahead by a stride, which rounds the corners. */
function along(l: Spot[], d: number): Spot & { a: number } {
  const at = (e: number): Spot => {
    let r = Math.max(0, e);
    for (let i = 1; i < l.length; i++) {
      const [p, q] = [l[i - 1], l[i]],
        n = Math.hypot(q.x - p.x, q.z - p.z);
      if (r <= n) {
        const k = n ? r / n : 0;
        return { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, y: p.y + (q.y - p.y) * k };
      }
      r -= n;
    }
    return l[l.length - 1];
  };
  // Less far at both ends: one starts from the very spot and stops on it.
  const L = long(l),
    e = Math.max(0.002, Math.min(0.05, d, L - d)),
    [p, q] = [at(Math.min(d, L - 0.002) - e), at(Math.max(0, d) + e)];
  return { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: at(d).y, a: Math.atan2(q.x - p.x, q.z - p.z) };
}
const ROUND = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4);
/** Which way to turn at a spot: towards free ground for what lies in front, or towards the edge, or a wall. */
function facing(all: Spot[], o: Spot, step: number, seed: number, out: boolean): number {
  const free = (a: number, d: number) =>
      all.some((q) => Math.hypot(q.x - o.x - Math.sin(a) * d, q.z - o.z - Math.cos(a) * d) < step * 0.72),
    turn = Math.floor(hash(seed) * 8);
  let best = turn,
    most = -9;
  for (let k = 0; k < 8; k++) {
    const at = (k + turn) % 8,
      a = ROUND[at],
      // Straight ahead first, then on both sides: the bricks, the heap.
      n = (free(a, step) ? 2 : 0) + (free(a + 1.3, step) ? 1 : 0) + (free(a - 1.3, step) ? 0.5 : 0),
      // Along an edge: square to it, the void ahead and room on both sides.
      worth = out ? n * 0.4 - (free(a, step) ? 4 : 0) - (at % 2) * 0.5 : n;
    if (worth > most) [best, most] = [at, worth];
  }
  return ROUND[best];
}
/** In front of a wall, close enough to paint it. */
function atWall(f: Floor, seed: number, near: number): (Spot & { a: number }) | null {
  const l: (Spot & { a: number })[] = [];
  for (const w of f.walls)
    for (const o of f.low) {
      const dx = o.x < w.x0 ? w.x0 - o.x : o.x > w.x1 ? w.x1 - o.x : 0,
        dz = o.z < w.z0 ? w.z0 - o.z : o.z > w.z1 ? w.z1 - o.z : 0;
      // Straight in front of a face, within a step.
      if (!!dx === !!dz || Math.abs(dx + dz) > f.step * 1.2) continue;
      const d = Math.abs(dx + dz) - near;
      l.push({ x: o.x + Math.sign(dx) * d, z: o.z + Math.sign(dz) * d, y: o.y, a: Math.atan2(dx, dz) });
    }
  return l.length ? l[Math.floor(hash(seed) * l.length)] : null;
}
export interface Site {
  id: number;
  /** Stage of the works, 0 to 4, and whether a crane turns above them. */
  phase: number;
  crane: boolean;
  /** Can one still walk on the last floor? */
  open: boolean;
}
/**
 * Worker `i` of a site at `t` seconds. `cm`: how much of a cell a centimetre of these people takes, which sets their
 * pace. Null: there is no room for one more.
 */
export function ganger(f: Floor, s: Site, i: number, t: number, cm: number): Hand | null {
  const plan = planOf(f),
    list = TRADES[s.phase] ?? TRADES[4];
  let act = list[i % list.length];
  if (act === 'guide' && !s.crane) act = 'note';
  const seed = s.id * 31 + i * 7,
    up = s.open && ALOFT.has(act) && plan.high.length > 2 && i % 4 !== 3,
    all = up ? f.high : f.low,
    posts = up ? plan.high : plan.low;
  // Nowhere to stand around a building that fills its plot: its people are inside.
  if (i >= Math.max(2, plan.low.length * 0.8) || !posts.length) return null;
  const home = posts[i % posts.length],
    clock = t + hash(seed) * 200;
  if (LOADS.has(act)) {
    // From the stack at the edge of the site to where the others need it, loaded one way only.
    const lots = Math.floor(clock / ERRAND);
    let job = plan.errands.get(seed);
    if (job?.lots !== lots) {
      const far = [...plan.low].sort(
        (a, b) => hash(seed + lots + a.x * 9 + a.z * 5) - hash(seed + lots + b.x * 9 + b.z * 5),
      );
      job = { lots, to: far.find((o) => Math.hypot(o.x - home.x, o.z - home.z) > f.step * 1.9) ?? far[0] };
      plan.errands.set(seed, job);
    }
    const { to } = job,
      key = `${plan.low.indexOf(home)} ${plan.low.indexOf(to)}`;
    let way = plan.ways.get(key);
    if (!way) {
      way = walk(f.low, home, to, f.step);
      plan.ways.set(key, way);
    }
    const L = long(way);
    if (L < f.step) act = 'sweep';
    else {
      const v = GESTURES[act as Gestured].v * cm,
        w = (act === 'cart' ? v : GESTURES.back.v * cm) || 1,
        round = L / v + L / w + STOOP * 2,
        // Whole rounds only: the next destination is chosen back at the stack, where the spare time is spent.
        all = ERRAND / Math.max(1, Math.floor(ERRAND / round));
      let u = (clock % ERRAND) % all;
      if (u < L / v) return { ...along(way, u * v), act };
      u -= L / v;
      if (u < STOOP) return { ...along(way, L), act: act === 'cart' ? 'rake' : 'tend', work: { on: null } };
      u -= STOOP;
      const back = [...way].reverse();
      if (u < L / w) return { ...along(back, u * w), act: act === 'cart' ? 'cart' : 'back', work: { bare: true } };
      return { ...along(back, L), act: act === 'cart' ? 'dig' : 'tend', work: { on: null } };
    }
  }
  if (act === 'tamp') {
    // Up and down the same strip, slowly.
    const q = all.filter((o) => Math.abs(o.z - home.z) < 1e-6 && Math.abs(o.x - home.x) < f.step * 3.1),
      ends = [q[0], q[q.length - 1]],
      L = long(ends);
    if (L < f.step) act = 'sweep';
    else {
      const v = GESTURES.tamp.v * cm,
        u = clock % ((L / v) * 2),
        there = u < L / v;
      return { ...along(there ? ends : ends.reverse(), (there ? u : u - L / v) * v), act };
    }
  }
  // At a post for a while, then at the next one, a few steps away.
  const turn = Math.floor(clock / STAY),
    mine = `${seed} ${act} ${up}`;
  let q = plan.turns.get(mine);
  if (q?.turn !== turn || q.cm !== cm) {
    q = { turn, cm, ...stint(f, all, home, act, seed, turn, cm) };
    plan.turns.set(mine, q);
  }
  const { now, way, L } = q,
    u = clock % STAY,
    v = GESTURES.back.v * cm,
    T = Math.min(STAY * 0.4, L / v);
  if (act === 'paint' && !f.walls.length) act = 'saw';
  if (u < T && L > 0.01) return { ...along(way, (u / T) * L), act: 'back' };
  return { ...now, act, work: { done: (u - T) / (STAY - T) } };
}
/** Where a worker stands during this turn, and the way there from the place before. */
function stint(f: Floor, all: Spot[], home: Spot, act: Deed, seed: number, turn: number, cm: number) {
  const around = all.filter((o) => Math.hypot(o.x - home.x, o.z - home.z) < f.step * 2.2),
    post = (k: number): Spot & { a: number } => {
      const w = act === 'paint' ? atWall(f, seed + k, 58 * cm) : null;
      if (w) return w;
      const o = around[Math.floor(hash(seed + k * 3) * around.length)] ?? home;
      return { ...o, a: facing(all, o, f.step, seed + k, act === 'lay') };
    },
    [was, now] = [post(turn - 1), post(turn)],
    walkable = all.reduce((a, b) =>
      Math.hypot(b.x - was.x, b.z - was.z) < Math.hypot(a.x - was.x, a.z - was.z) ? b : a,
    ),
    goal = all.reduce((a, b) => (Math.hypot(b.x - now.x, b.z - now.z) < Math.hypot(a.x - now.x, a.z - now.z) ? b : a)),
    way = [was, ...walk(all, walkable, goal, f.step).slice(1, -1), now];
  return { now, way, L: long(way) };
}
