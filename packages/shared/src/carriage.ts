/**
 * Motorways, bridges and tunnels. A motorway is two carriageways side by side, one cell wide each, driven one way: it is
 * two cells wide, never crosses anything on the level, and is only joined at its ends or by slip roads on the right.
 * Whatever has to cross climbs over or dives under, on slopes of three cells.
 *
 * Shared by the simulation, which drives on it, and the client, which draws it and shows the works before they start.
 */
import { COST, HIGHWAY } from './catalog.ts';
import { CELLS, cx, cy, idx, inMap, MAP } from './constants.ts';
import { DECK, extend } from './course.ts';

type Layer = ArrayLike<number>;
/** The four ways out of a cell: +x, -x, +y, -y. */
export const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
export const back = (k: number) => k ^ 1;
/** Hand of whoever faces `k`, y going down. */
export const right = (k: number) => [2, 3, 1, 0][k];
export const left = (k: number) => back(right(k));
/** The cell next to `i`, or -1 at the edge of the map. */
export function beside(i: number, k: number): number {
  const x = cx(i) + DIRS[k][0],
    y = cy(i) + DIRS[k][1];
  return inMap(x, y) ? idx(x, y) : -1;
}
/** Direction from a cell to its neighbour. */
export const toward = (a: number, b: number) => (b === a + 1 ? 0 : b === a - 1 ? 1 : b === a + MAP ? 2 : 3);

// --- What the layers say ------------------------------------------------------------------------
/** How one goes through a cell: arriving in direction `into`, leaving in direction `out`. 0 stands for any way. */
export const wayOf = (into: number, out: number) => 1 + out + 4 * into;
export const outOf = (w: number) => (w - 1) & 3;
export const intoOf = (w: number) => (w - 1) >> 2;
/** On a street: a slip road that joins the motorway in direction `k`. */
const GATE = 32;
export const gateOf = (flow: number) => (flow >= GATE ? flow - GATE : -1);
/** Height of the second level: 1 to 4 for a bridge, -1 to -4 for a tunnel, 0 for none. */
export const heightOf = (span: number) => (span > DECK ? DECK - span : span);
/** Is the ground taken by a bridge, a slope or a trench? A tunnel deep enough leaves it free. */
export const taken = (span: number) => span > 0 && span < DECK * 2;
const spanAt = (h: number) => (h < 0 ? DECK - h : h);
/** What the second level carries: its kind of road, and the way through it. */
export const overOf = (level: number, way: number) => level + 4 * way;
export const levelOver = (over: number) => over & 3 || HIGHWAY;
export const wayOver = (over: number) => over >> 2;

export interface Lanes {
  road: Layer;
  /** Way through a cell of motorway, or gate of a slip road. */
  flow: Layer;
  span: Layer;
  over: Layer;
}
/** Way through a node, `CELLS + i` being the second level of cell `i`. 0 for a plain street. */
export const wayAt = (q: Lanes, n: number) =>
  n >= CELLS ? wayOver(q.over[n - CELLS]) : q.road[n] === HIGHWAY && q.flow[n] < GATE ? q.flow[n] : 0;
export const levelAt = (q: Lanes, n: number) => (n >= CELLS ? levelOver(q.over[n - CELLS]) : q.road[n]);
/** Is this a carriageway of a motorway, driven one way? */
export const oneWay = (q: Lanes, n: number) => wayAt(q, n) > 0 && levelAt(q, n) === HIGHWAY;
const points = (w: number, k: number) => outOf(w) === k || back(intoOf(w)) === k;
const rim = (i: number, k: number) => beside(i, k) < 0;
/** Do two neighbouring nodes belong to the same way, `b` being beside `a` in direction `k`? */
function meet(q: Lanes, a: number, b: number, k: number): boolean {
  const u = wayAt(q, a),
    v = wayAt(q, b);
  if (!u && !v) return true;
  if ((u && points(u, k)) || (v && points(v, back(k)))) return true;
  if (!u && a < CELLS && gateOf(q.flow[a]) === k) return true;
  if (!v && b < CELLS && gateOf(q.flow[b]) === back(k)) return true;
  // Beyond the edge of the region, both carriageways come from the same place.
  return u > 0 && v > 0 && a < CELLS && b < CELLS && [0, 1, 2, 3].some((e) => e >> 1 !== k >> 1 && rim(a, e));
}
/** The node one reaches from `n` in direction `k`, or -1. */
export function nextNode(q: Lanes, n: number, k: number): number {
  const up = n >= CELLS,
    i = up ? n - CELLS : n,
    j = beside(i, k);
  if (j < 0) return -1;
  const g = up ? heightOf(q.span[i]) : 0,
    h = q.span[j] ? heightOf(q.span[j]) : 0;
  if ((!up || Math.abs(g) === 1) && q.road[j] && meet(q, n, j, k)) return j;
  if (!h) return -1;
  if (up ? g > 0 === h > 0 && Math.abs(g - h) <= 1 : Math.abs(h) === 1)
    return meet(q, n, CELLS + j, k) ? CELLS + j : -1;
  return -1;
}
/** Is it allowed to drive from `a` to `b`, beside it in direction `k`? */
export function fair(q: Lanes, a: number, b: number, k: number): boolean {
  if (oneWay(q, a) && back(intoOf(wayAt(q, a))) === k && outOf(wayAt(q, a)) !== k) return false;
  return !(oneWay(q, b) && outOf(wayAt(q, b)) === back(k));
}

// --- Plans ---------------------------------------------------------------------------------------
export interface Network extends Lanes {
  rail: Layer;
  at: Layer;
  wet: (i: number) => boolean;
}
export type Pass = 'auto' | 'over' | 'under';
export const PASSES: Record<Pass, { name: string; desc: string }> = {
  auto: { name: 'Auto', desc: 'Passe au sol, et enjambe toute seule les autoroutes qu’elle croise.' },
  over: { name: 'Pont', desc: 'Monte sur trois cases, reste en l’air, puis redescend : passe au-dessus de tout.' },
  under: { name: 'Tunnel', desc: 'Descend sur trois cases, puis passe sous les rues, les rails et les immeubles.' },
};
export interface Plan {
  /** Cells of road on the ground: cell, level, flow. */
  ground: [number, number, number][];
  /** Cells of bridge or tunnel: cell, span, over. */
  up: [number, number, number][];
  /** Streets that give up their place to a slope. */
  gone: number[];
  why: string;
}
const refuse = (why: string): Plan => ({ ground: [], up: [], gone: [], why });
/** Slopes along a line, given the cells that must be crossed at full height. Null when there is no room for them. */
function profile(n: number, must: (k: number) => boolean): number[] | null {
  const h = new Array<number>(n).fill(0);
  let any = false;
  for (let k = 0; k < n; k++)
    if (must(k)) {
      any = true;
      for (let d = 0; d < DECK; d++)
        for (const q of [k - d, k + d]) if (q >= 0 && q < n) h[q] = Math.max(h[q], DECK - d);
    }
  if (!any) return h;
  // Coming down for a cell or two only to climb again makes a roller coaster.
  for (let k = 1; k < n - 1; k++)
    if (h[k] < DECK) {
      let a = k,
        b = k;
      while (a > 0 && h[a] < DECK) a--;
      while (b < n - 1 && h[b] < DECK) b++;
      if (h[a] === DECK && h[b] === DECK && b - a < 9) h.fill(DECK, a, b);
    }
  return h[0] || h[n - 1] ? null : h;
}
const LOW = 'Pas assez de place pour la pente : il faut quatre cases libres de chaque côté';
/** Way through the cell `k` of a line. */
const along = (l: number[], k: number, first = -1, last = -1) => {
  const into = k ? toward(l[k - 1], l[k]) : first,
    out = k < l.length - 1 ? toward(l[k], l[k + 1]) : last;
  return wayOf(into < 0 ? out : into, out < 0 ? into : out);
};
/** Puts a line at the heights of its profile, on the ground or on the second level. */
function lay(
  q: Network,
  p: Plan,
  l: number[],
  h: number[],
  level: number,
  sign: number,
  w: (k: number) => number,
  /** Ends that rest on a deck already there. */
  skip: number[] = [],
): string {
  const line = new Set(l);
  for (let k = 0; k < l.length; k++) {
    const i = l[k];
    if (!h[k]) {
      // A street stops at a wall and goes on behind it. A motorway cannot.
      if (q.at[i] && level < HIGHWAY) continue;
      if (q.at[i]) return 'Un bâtiment est sur le tracé';
      if (q.span[i] && Math.abs(heightOf(q.span[i])) < DECK) return 'Une pente est déjà sur le tracé';
      p.ground.push([i, level, level === HIGHWAY ? w(k) : 0]);
      continue;
    }
    if (skip.includes(k)) continue;
    if (q.span[i]) return 'Un autre pont ou tunnel passe déjà ici';
    if (h[k] < DECK) {
      if (q.at[i]) return 'Un bâtiment est sur la pente';
      if (q.rail[i]) return 'La pente croise une voie ferrée : commencez plus tôt';
      if (q.wet(i)) return 'Une pente doit reposer sur la terre ferme';
      if (q.road[i]) {
        const cross = [0, 1, 2, 3].some((e) => {
          const j = beside(i, e);
          return j >= 0 && q.road[j] && !line.has(j) && nextNode(q, i, e) === j;
        });
        if (cross || q.road[i] === HIGHWAY) return 'La pente croise une rue : commencez plus tôt';
        p.gone.push(i);
      }
    } else if (sign > 0 && q.at[i]) return 'Un bâtiment est sous le pont : contournez-le ou passez en tunnel';
    p.up.push([i, spanAt(h[k] * sign), overOf(level, w(k))]);
  }
  return '';
}
const coded = (q: Lanes, i: number) => i >= 0 && q.road[i] === HIGHWAY && q.flow[i] > 0 && q.flow[i] < GATE;
/** Works of a street or an avenue. `level` 1 or 2. */
export function planStreet(l0: number[], level: number, pass: Pass, q: Network): Plan {
  let l = l0;
  const p: Plan = { ground: [], up: [], gone: [], why: '' },
    gates: [number, number][] = [];
  // Ends on a motorway: a slip road that joins its right-hand side, or the street that takes over where it stops.
  for (const end of [0, 1]) {
    if (end) l = [...l].reverse();
    const m = l[l.length - 1];
    if (l.length > 1 && coded(q, m)) {
      const s = l[l.length - 2],
        k = toward(s, m),
        w = q.flow[m],
        open = nextNode(q, m, back(k)) < 0;
      if (coded(q, s)) return refuse('Suivez une autoroute avec l’outil Autoroute');
      if ((outOf(w) === back(k) || intoOf(w) === k) && open) {
        const side = [left(k), right(k)].find((e) => coded(q, beside(m, e)));
        if (side !== undefined && beside(s, side) >= 0) p.ground.push([beside(s, side), Math.max(2, level), 0]);
      } else if (k === left(outOf(w)) && outOf(w) === intoOf(w)) gates.push([s, GATE + k]);
      else return refuse('Une bretelle rejoint l’autoroute par la droite, à angle droit, sur une ligne droite');
      l = l.slice(0, -1);
    }
    if (end) l = [...l].reverse();
  }
  // From a deck down to a street, or back: a slip road in the air, or an underground junction.
  const Z = l.length - 1,
    sign = pass === 'under' ? -1 : 1,
    skip = pass === 'auto' || !Z ? [] : [0, Z].filter((k) => heightOf(q.span[l[k]]) === DECK * sign);
  for (const k of skip) {
    const w = wayAt(q, CELLS + l[k]),
      d = k ? toward(l[k], l[k - 1]) : toward(l[0], l[1]);
    if (w && levelAt(q, CELLS + l[k]) === HIGHWAY && d !== right(outOf(w)))
      return refuse('Une bretelle quitte l’autoroute par la droite');
  }
  const h =
    pass === 'auto'
      ? profile(l.length, (k) => coded(q, l[k]))
      : forced(l.length, skip.includes(0), Z > 0 && skip.includes(Z));
  if (!h) return refuse(LOW);
  const why = lay(q, p, l, h, level, sign, (k) => along(l, k), skip);
  if (why) return refuse(why);
  for (const [s, g] of gates) {
    const c = p.ground.find((e) => e[0] === s);
    if (!c) return refuse(LOW);
    c[2] = g;
  }
  return p;
}
/** Slopes of a line that leaves the ground for good between its ends. An end on a deck stays up there. */
function forced(n: number, a: boolean, b: boolean): number[] | null {
  if (n < (a ? 1 : 4) + (b ? 1 : 4) + (a || b ? 0 : 1)) return null;
  return Array.from({ length: n }, (_, k) => Math.min(DECK, a ? DECK : k, b ? DECK : n - 1 - k));
}

/** The other carriageway: the cells on the left of a line, driven the other way. */
export function opposite(l: number[]): number[] {
  const own = new Set(l),
    t: number[] = [],
    add = (x: number, y: number) => {
      if (inMap(x, y) && !own.has(idx(x, y)) && t[t.length - 1] !== idx(x, y)) extend(t, x, y);
    };
  for (let k = 0; k < l.length - 1; k++) {
    const d = toward(l[k], l[k + 1]),
      [u, v] = DIRS[left(d)];
    if (k) {
      const e = toward(l[k - 1], l[k]);
      // Outside of a bend: the corner itself.
      if (d === right(e)) {
        const [a, b] = DIRS[left(e)];
        add(cx(l[k]) + u + a, cy(l[k]) + v + b);
      }
    }
    for (const i of [l[k], l[k + 1]]) add(cx(i) + u, cy(i) + v);
  }
  return t.reverse();
}
/** Works of a motorway: two carriageways, over or under whatever they meet, tied to the street at both ends. */
export function planMotorway(l0: number[], pass: Pass, q: Network): Plan {
  let l = l0;
  const p: Plan = { ground: [], up: [], gone: [], why: '' };
  if (l.length < 4) return refuse('Une autoroute mesure au moins quatre cases');
  const plain = (i: number) => q.road[i] > 0 && !coded(q, i),
    // Where one goes on from an existing motorway: the partner of its last cell, if need be.
    stub = (i: number, k: number) => {
      if (!coded(q, i)) return 0;
      const w = q.flow[i];
      return outOf(w) === k && nextNode(q, i, k) < 0 ? 1 : back(intoOf(w)) === k && nextNode(q, i, k) < 0 ? -1 : 9;
    };
  let first = -1,
    last = -1;
  const a = stub(l[0], toward(l[0], l[1])),
    d0 = toward(l[0], l[1]);
  if (a === 9) return refuse('Repartez du bout d’une autoroute, ou par une bretelle');
  if (a < 0) {
    // Started on the carriageway that comes back: the line moves over to the other one.
    const [x, y] = DIRS[right(d0)];
    if (l.some((i) => !inMap(cx(i) + x, cy(i) + y))) return refuse('Hors de la carte');
    l = l.map((i) => i + x + y * MAP);
  }
  if (a) {
    first = d0;
    l = l.slice(1);
  }
  const n = l.length,
    d1 = toward(l[n - 2], l[n - 1]),
    z = stub(l[n - 1], back(d1));
  if (z === 9 || z > 0) return refuse('Rejoignez une autoroute par son bout, dans le bon sens');
  if (z) {
    last = d1;
    l = l.slice(0, -1);
  }
  // Tied to a street: it stays as it is, and one more cell of avenue closes the loop between both carriageways.
  const ties: number[] = [],
    tie = (end: 0 | 1) => {
      const s = end ? l[l.length - 1] : l[0],
        k = end ? toward(l[l.length - 2], s) : toward(l[0], l[1]),
        o = beside(s, left(k));
      // At the edge of the region the motorway simply goes on.
      if (!plain(s) || o < 0 || rim(s, end ? k : back(k))) return '';
      if (q.at[o] || q.rail[o] || q.span[o] || q.wet(o)) return 'Pas de place pour raccorder l’autoroute à la rue';
      if (!q.road[o]) ties.push(o);
      if (end) {
        last = k;
        l = l.slice(0, -1);
      } else {
        first = k;
        l = l.slice(1);
      }
      return '';
    };
  if (first < 0) {
    const why = tie(0);
    if (why) return refuse(why);
  }
  if (last < 0) {
    const why = tie(1);
    if (why) return refuse(why);
  }
  if (l.length < 3) return refuse('Une autoroute mesure au moins quatre cases');
  const t = opposite(l);
  if (new Set([...l, ...t]).size !== l.length + t.length) return refuse('Virage trop serré pour deux chaussées');
  const f = first < 0 ? toward(l[0], l[1]) : first,
    e = last < 0 ? toward(l[l.length - 2], l[l.length - 1]) : last;
  for (const [line, from, to, tied] of [
    [l, f, e, [first < 0 ? 0 : 1, last < 0 ? 0 : 1]],
    [t, back(e), back(f), [last < 0 ? 0 : 1, first < 0 ? 0 : 1]],
  ] as const) {
    const own = new Set(line),
      crosses = (k: number) => {
        const i = line[k];
        if (q.rail[i] || coded(q, i)) return true;
        // A street that only runs along the line is replaced; one that crosses it stays, below.
        return (
          q.road[i] > 0 &&
          [0, 1, 2, 3].some((d) => {
            const j = beside(i, d);
            return j >= 0 && q.road[j] > 0 && !own.has(j) && !ties.includes(j) && !(k === 0 || k === line.length - 1);
          })
        );
      },
      h =
        pass === 'auto'
          ? profile(line.length, crosses)
          : forced(line.length + tied[0] + tied[1], false, false)?.slice(tied[0], tied[0] + line.length);
    if (!h) return refuse(LOW);
    const why = lay(q, p, line, h, HIGHWAY, pass === 'under' ? -1 : 1, (k) => along(line, k, from, to));
    if (why) return refuse(why);
  }
  for (const i of ties) p.ground.push([i, 2, 0]);
  return p;
}
/** Is this cell already what the plan wants? */
export const settled = (q: Network, i: number, level: number, flow: number) =>
  level < HIGHWAY ? q.road[i] >= level && !coded(q, i) : q.road[i] === level && q.flow[i] === flow;
/** Price of the works, before any discount. */
export function planCost(p: Plan, q: Network): number {
  let n = 0;
  for (const [i, level, flow] of p.ground)
    if (!settled(q, i, level, flow))
      n += (q.wet(i) ? COST.bridge : 0) + [0, COST.street, COST.avenue, COST.highway][level] * (q.wet(i) ? 0 : 1);
  for (const [, span, over] of p.up)
    n += Math.round((heightOf(span) < 0 ? COST.tunnel : COST.viaduct) * (levelOver(over) === 1 ? 0.75 : 1));
  return n;
}
/** The other carriageway beside a cell of motorway, or -1. */
export const partner = (q: Lanes, i: number) => {
  const j = coded(q, i) ? beside(i, left(outOf(q.flow[i]))) : -1;
  return coded(q, j) ? j : -1;
};
/**
 * Interchange around a cell of motorway: a street that goes over it, and on both sides a slip road that leaves and joins
 * the carriageway a little further on. Needs a straight stretch and four free cells on both sides.
 */
export function planExit(i: number, q: Network): Plan {
  const j = partner(q, i);
  if (j < 0) return refuse('Cliquez sur une autoroute');
  const k = outOf(q.flow[i]),
    step = (c: number, d: number, n: number) => {
      for (let e = 0; e < n && c >= 0; e++) c = beside(c, d);
      return c;
    },
    p: Plan = { ground: [], up: [], gone: [], why: '' };
  for (const [c, f] of [
    [i, k],
    [j, back(k)],
  ] as const)
    for (let n = -3; n <= 3; n++) {
      const m = step(c, n < 0 ? back(f) : f, Math.abs(n));
      if (m < 0 || !coded(q, m) || q.flow[m] !== wayOf(f, f)) return refuse('Il faut une ligne droite de sept cases');
      if (gateOf(q.flow[beside(m, right(f))] ?? 0) >= 0) return refuse('Un échangeur est déjà tout près');
    }
  // The street, from one side to the other.
  const street = [step(i, right(k), 4)];
  if (street[0] < 0 || step(j, left(k), 4) < 0) return refuse('Hors de la carte');
  for (let n = 0; n < 9; n++) street.push(beside(street[n], left(k)));
  const s = planStreet(street, 2, 'auto', q);
  if (s.why) return s;
  p.ground.push(...s.ground);
  p.up.push(...s.up);
  p.gone.push(...s.gone);
  for (const [c, f] of [
    [i, k],
    [j, back(k)],
  ] as const) {
    const out = right(f),
      from = step(c, out, 4),
      l = [1, 2, 3].map((n) => step(from, f, n));
    for (const n of [3, 2, 1]) l.push(step(step(c, f, 3), out, n));
    if (l.some((m) => m < 0)) return refuse('Hors de la carte');
    if (l.some((m) => q.at[m] || q.rail[m] || q.span[m] || q.road[m] || q.wet(m)))
      return refuse('Il faut quatre cases libres de chaque côté de l’autoroute');
    p.ground.push(...l.map((m, n): Plan['ground'][0] => [m, 1, n === l.length - 1 ? GATE + back(out) : 0]));
  }
  return p;
}
