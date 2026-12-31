/**
 * Scheduled transport: buses, trains, boats and planes. Lines are deduced from what is built (stations and tracks,
 * ports and water, airports), then suspended by weather or closures. Vehicles follow a timetable that the client reads
 * from the same clock: nothing to send while they move.
 */
import {
  altitude,
  CELLS,
  cx,
  cy,
  idx,
  inMap,
  LEVELS,
  LINE_KINDS,
  type LineDTO,
  type LineKind,
  MAP,
  pointAt,
  roundTrip,
  vehicleAt,
  vehiclesOn,
} from '@mandat/shared';
import { crash } from './hazards.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import { RoadNet } from './roads.ts';
import { capacity, drawnLines, routesDaily, track, yardOf } from './routes.ts';
import { seaway } from './seaways.ts';
import { assign } from './squadron.ts';
import { embargoed, partners } from './treaties.ts';
import { atWar } from './war.ts';
import { efficiency } from './works.ts';
import { type Building, type City, linesDue, type TERMINALS, type World } from './world.ts';

const FOUR: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const onEdge = (i: number) => cx(i) === 0 || cy(i) === 0 || cx(i) === MAP - 1 || cy(i) === MAP - 1;

/** Breadth-first search over any kind of ground. Returns the way back from each reached cell. */
function flood(starts: number[], dirs: [number, number][], ok: (i: number) => boolean) {
  const prev = new Int32Array(CELLS).fill(-2),
    q: number[] = [];
  for (const s of starts)
    if (ok(s) && prev[s] === -2) {
      prev[s] = -1;
      q.push(s);
    }
  let edge = -1;
  for (let a = 0; a < q.length; a++) {
    const i = q[a];
    if (edge < 0 && onEdge(i)) edge = i;
    for (const [dx, dy] of dirs) {
      if (!inMap(cx(i) + dx, cy(i) + dy)) continue;
      const j = idx(cx(i) + dx, cy(i) + dy);
      if (prev[j] === -2 && ok(j)) {
        prev[j] = i;
        q.push(j);
      }
    }
  }
  return { prev, edge };
}
function back(prev: Int32Array, to: number) {
  const p: number[] = [];
  for (let i = to; i >= 0; i = prev[i]) p.push(i);
  return p.reverse();
}
/** Cells around a building that satisfy a condition. */
export function around(b: { x: number; y: number }, size: number, ok: (i: number) => boolean) {
  const l: number[] = [];
  for (let y = -1; y <= size; y++)
    for (let x = -1; x <= size; x++) {
      if (x >= 0 && y >= 0 && x < size && y < size) continue;
      if (inMap(b.x + x, b.y + y) && ok(idx(b.x + x, b.y + y))) l.push(idx(b.x + x, b.y + y));
    }
  return l;
}
/** Ships share quays and channels as trains share stations and tracks. */
const afloat = (l: Pick<LineDTO, 'k'>) => l.k === 'ferry' || l.k === 'cargo';
/** Water a hull keeps clear around it at sea, then in port, and how near a port it moves with care, in cells. */
const CLEAR = 5,
  ALONGSIDE = 3.5,
  ROADS = 9;
const lengthOf = (p: number[]) => {
  let d = 0;
  for (let k = 1; k < p.length; k++) d += Math.hypot(cx(p[k]) - cx(p[k - 1]), cy(p[k]) - cy(p[k - 1]));
  return d;
};
/** Buildings at both ends of a line. */
export const stops = (l: LineDTO) => l.id.slice(l.k.length).split('#')[0].split('-').map(Number);
function line(k: LineKind, a: Building, b: Building | null, path: number[], tag = ''): LineDTO {
  return {
    id: `${k}${a.id}-${b?.id ?? tag}`,
    k,
    a: a.city,
    b: b ? b.city : -1,
    p: RoadNet.corners(path),
    len: Math.round(lengthOf(path) * 100) / 100,
    on: true,
    why: '',
    load: 0,
    cash: 0,
  };
}
/** Joins places two by two along a medium, and each of them to the edge of the map when it can be reached. */
function connectAll(list: Building[], dirs: [number, number][], ok: (i: number) => boolean) {
  const pairs: { a: Building; b: Building | null; path: number[] }[] = [];
  list.forEach((a, n) => {
    const f = flood(around(a, a.n, ok), dirs, ok);
    for (const b of list.slice(n + 1)) {
      const end = around(b, b.n, ok)
        .filter((i) => f.prev[i] !== -2)
        .map((i) => back(f.prev, i))
        .sort((p, q) => p.length - q.length)[0];
      if (end?.length > 3) pairs.push({ a, b, path: end });
    }
    if (f.edge >= 0) {
      const path = back(f.prev, f.edge);
      if (path.length > 3) pairs.push({ a, b: null, path });
    }
  });
  return pairs;
}
/** Everything along both sides of a station: the only cells where a train can stand at the platform. */
export const beside = (b: { x: number; y: number }, size: number, i: number) => {
  const x = cx(i) - b.x,
    y = cy(i) - b.y;
  return (x >= 0 && x < size && (y === -1 || y === size)) || (y >= 0 && y < size && (x === -1 || x === size));
};
/** Runs a path that reaches a station on along its platform, so that the train stops beside it and not at its corner. */
function berth(w: World, path: number[], b: Building): number[] {
  const ring = new Set(around(b, 2, (i) => w.rail[i] > 0)),
    more: number[] = [];
  let at = path[0],
    d = 0;
  for (let k = 0; k < 3; k++) {
    // Straight on once the direction is known.
    const next: number | undefined = (d ? [d] : FOUR.map(([x, y]) => x + y * MAP)).find(
      (q) => ring.has(at + q) && at + q !== path[1] && Math.abs(cx(at + q) - cx(at)) < 2,
    );
    if (next === undefined) break;
    d = next;
    at += d;
    more.unshift(at);
  }
  return [...more, ...path];
}
/** The four sides of a station: two cells of platform each, and one more at both ends. */
export function sides(b: { x: number; y: number }): number[][] {
  const out: number[][] = [];
  for (const [x, y, d] of [
    [-1, -1, 1],
    [-1, 2, 1],
    [-1, -1, MAP],
    [2, -1, MAP],
  ])
    if (inMap(b.x + x, b.y + y) && inMap(b.x + x + (d === 1 ? 3 : 0), b.y + y + (d === 1 ? 0 : 3)))
      out.push([0, 1, 2, 3].map((k) => idx(b.x + x, b.y + y) + k * d));
  return out;
}
/** Missing cells of the platform track of a station where a line ends short of it, or null when nothing is to be done. */
export function quay(w: World, b: Building, free: (i: number) => boolean): number[] | null {
  const near = (i: number) =>
    FOUR.filter(([x, y]) => inMap(cx(i) + x, cy(i) + y)).map(([x, y]) => idx(cx(i) + x, cy(i) + y));
  for (const side of sides(b)) {
    const has = side.map((i) => w.rail[i] > 0);
    if (!(has[1] || has[2]) || (has[0] && has[1] && has[2]) || (has[1] && has[2] && has[3])) continue;
    // Which end does the line come from? Rails go on to the other one.
    const out = (k: number) => near(side[k]).some((i) => w.rail[i] && !side.includes(i)),
      left = [0, 1].some((k) => has[k] && out(k)),
      want = left ? side.slice(has[0] ? 0 : 1) : side.slice(0, has[3] ? 4 : 3);
    if (want.every((i) => w.rail[i] || free(i))) return want;
    // No room for the buffers beyond the platform: the platform alone will do.
    const short = side.slice(1, 3);
    if (!(has[1] && has[2]) && short.every((i) => w.rail[i] || free(i))) return short;
  }
  return null;
}
const railed = (w: World) => (i: number) => w.rail[i] > 0;
/** A way back that never uses the same track twice: with it, a line becomes a circuit. */
function circuit(w: World, path: number[]): number[] | null {
  const used = new Set(path.slice(1, -1)),
    ok = (i: number) => w.rail[i] > 0 && !used.has(i),
    from = path[path.length - 1],
    { prev } = flood([from], FOUR, ok);
  return prev[path[0]] === -2 ? null : back(prev, path[0]);
}
/** The shortest loop of track that leaves a station and comes back to it, or null. */
function loop(w: World, a: Building): number[] | null {
  for (const s of around(a, 2, railed(w)))
    for (const [dx, dy] of FOUR) {
      const n = idx(cx(s) + dx, cy(s) + dy);
      if (!inMap(cx(s) + dx, cy(s) + dy) || !w.rail[n]) continue;
      const { prev } = flood([n], FOUR, (i) => w.rail[i] > 0 && i !== s);
      for (const [ex, ey] of FOUR) {
        const m = idx(cx(s) + ex, cy(s) + ey);
        if (!inMap(cx(s) + ex, cy(s) + ey) || m === n || prev[m] === -2) continue;
        const p = [s, ...back(prev, m), s];
        if (p.length > 9) return p;
      }
    }
  return null;
}
/**
 * The lines worth running among all those the tracks allow: from each station to its neighbours, a direct one for every
 * pair of towns, and one way out of the map per town. A line for every pair of stations makes a hundred and twenty of
 * them with seventeen stations: no track has room for that many trains, and no railway was ever run so.
 */
export function network<P extends { a: Building; b: Building | null; path: number[] }>(pairs: P[]): P[] {
  const group = new Map<number, number>(),
    root = (i: number): number => {
      const up = group.get(i) ?? i;
      return up === i ? i : root(up);
    },
    towns = new Set<string>(),
    kept = new Set<P>();
  for (const p of [...pairs].sort((q, o) => q.path.length - o.path.length || q.a.id - o.a.id)) {
    const { a, b } = p,
      key = b ? `${Math.min(a.city, b.city)}-${Math.max(a.city, b.city)}` : `${a.city}`,
      apart = !!b && root(a.id) !== root(b.id);
    if (!apart && (towns.has(key) || a.city === b?.city)) continue;
    towns.add(key);
    kept.add(p);
    if (b) group.set(root(a.id), root(b.id));
  }
  return pairs.filter((p) => kept.has(p));
}
/** Train lines of the whole region. */
function railways(w: World, stations: Building[]): LineDTO[] {
  const out: LineDTO[] = [],
    met = new Set<number>(),
    single = (p: number[]) => p.some((i) => w.rail[i] === 1);
  for (const { a, b, path } of network(connectAll(stations, FOUR, railed(w)))) {
    const home = b ? circuit(w, path) : null,
      all = home ? [...path, ...home.slice(1)] : path,
      run = home ? all : berth(w, b ? berth(w, [...path].reverse(), b).reverse() : path, a),
      more = { ...(single(all) && { one: true }), ...(home && { ring: path.length - 1 }) };
    if (b) met.add(a.id).add(b.id);
    if (a.mode !== 2 || !b) out.push({ ...line('train', a, b, run), ...more });
    if (a.mode !== 1 && (!b || a.city !== b.city)) out.push({ ...line('freight', a, b, run), ...more });
  }
  // A lone station on a loop of track still runs a train: round and round, with a halt half way.
  for (const a of stations) {
    if (met.has(a.id)) continue;
    const p = loop(w, a);
    if (p) out.push({ ...line('train', a, a, p), ring: p.length >> 1, ...(single(p) && { one: true }) });
  }
  return out;
}
/** What the track under a cell leads to: said to whoever has just laid it. */
export function served(w: World, i: number): string {
  if (i === undefined) return '';
  const { prev, edge } = flood([i], FOUR, railed(w)),
    near = w.cities
      .flatMap((c) => w.of(c.id, 'station'))
      .filter((b) => around(b, 2, (j) => prev[j] !== -2 && beside(b, 2, j)).length);
  if (near.length > 1) return `Voie raccordée : ${near.length} gares reliées`;
  if (near.length && (edge >= 0 || loop(w, near[0])))
    return `Voie raccordée à la gare de ${w.cities[near[0].city].name}`;
  if (near.length) return 'Voie raccordée à une gare : prolongez-la jusqu’à une autre gare, ou bouclez le circuit';
  return 'Cette voie ne touche encore aucune gare';
}
/**
 * Tracks that lead nowhere are taken up: nobody pays for rails without a train. Those of a player are left alone, they
 * may well be under construction.
 */
export function liftTracks(w: World) {
  const seen = new Uint8Array(CELLS),
    stations = w.cities.flatMap((c) => w.of(c.id, 'station')),
    played = (i: number) => w.owner[i] > 0 && w.cities[w.owner[i] - 1].player > 0;
  for (let s = 0; s < CELLS; s++) {
    if (!w.rail[s] || seen[s]) continue;
    const { prev } = flood([s], FOUR, railed(w)),
      net: number[] = [];
    for (let i = 0; i < CELLS; i++)
      if (prev[i] !== -2) {
        seen[i] = 1;
        net.push(i);
      }
    if (net.some(played)) continue;
    const left = new Set(net),
      kept = (i: number) => onEdge(i) || stations.some((b) => beside(b, 2, i)),
      ways = (i: number) => FOUR.filter(([x, y]) => inMap(cx(i) + x, cy(i) + y) && left.has(idx(cx(i) + x, cy(i) + y)));
    const queue = net.some((i) => stations.some((b) => beside(b, 2, i))) ? net.filter((i) => ways(i).length < 2) : net;
    for (const i of queue) {
      if (!left.has(i) || (queue !== net && (kept(i) || ways(i).length > 1))) continue;
      const next = queue === net ? [] : ways(i);
      left.delete(i);
      w.setRail(i, 0);
      for (const [x, y] of next) queue.push(idx(cx(i) + x, cy(i) + y));
    }
  }
}
/** Goods trains, ships and planes of the transport companies: they run where a line already goes. */
function fleets(w: World, all: LineDTO[]): LineDTO[] {
  const out: LineDTO[] = [];
  for (const h of w.haulers) {
    const near = all.filter((l) => !l.firm && stops(l).includes(h.base));
    if (h.k === 'rail') for (const l of near.filter((q) => q.k === 'freight').slice(0, h.n)) l.firm = h.id;
    else if (h.k !== 'road') {
      const kinds: LineKind[] = h.k === 'sea' ? ['ferry', 'cargo'] : ['flight'],
        l =
          near.filter((q) => kinds.includes(q.k))[h.id % Math.max(1, near.length)] ??
          near.find((q) => kinds.includes(q.k));
      if (!l) continue;
      const k: LineKind = h.k === 'sea' ? 'cargo' : 'flight',
        // Its freighters lie under the cranes, wherever the ferry of that line does.
        [from, to] = stops(l).map((id) => w.buildings.get(id)),
        way = h.k === 'sea' && l.k === 'ferry' && from ? seaway(w, from, to ?? null, false) : [];
      // One ship after the other, each with its own departure.
      for (let q = 0; q < (h.k === 'sea' ? Math.min(3, h.n) : 1); q++)
        out.push({
          ...l,
          k,
          ...(way.length > 3 && { p: RoadNet.corners(way), len: Math.round(lengthOf(way) * 100) / 100 }),
          id: `${k}${l.id.slice(l.k.length)}#${h.id}${q ? `.${q}` : ''}`,
          firm: h.id,
        });
    }
  }
  return out;
}
/** Rebuilds every line when something was built, closed or demolished. */
export function refreshLines(w: World) {
  const key = linesDue(w);
  const fresh = key !== w.linesKey;
  if (fresh) {
    w.linesKey = key;
    const old = new Map(w.lines.map((l) => [l.id, l])),
      all = (t: (typeof TERMINALS)[number]) => w.cities.flatMap((c) => w.of(c.id, t)).filter((b) => b.ready <= w.tick);
    const next: LineDTO[] = [];
    next.push(...railways(w, all('station')));
    const ports = all('port');
    ports.forEach((a, n) => {
      for (const b of [...ports.slice(n + 1), null]) {
        const path = seaway(w, a, b, !!b);
        if (path.length > 3) next.push(line(b ? 'ferry' : 'cargo', a, b, path));
      }
    });
    // The big airport takes over from the small airfield of the same city for regular flights.
    const fields = [
      ...all('airport').filter((b) => !w.of(b.city, 'intl').some((q) => q.ready <= w.tick)),
      ...all('intl'),
    ];
    fields.forEach((a, n) => {
      const from = idx(a.x, a.y);
      for (const b of fields.slice(n + 1))
        if (b.city !== a.city) next.push(line('flight', a, b, [from, idx(b.x, b.y)]));
      // Planes leave over the closest edge, big airports in two directions.
      const x = a.x < MAP / 2 ? 0 : MAP - 1,
        y = a.y < MAP / 2 ? 0 : MAP - 1;
      next.push(line('flight', a, null, [from, idx(x, clamp(a.y + ((a.id * 7) % 31) - 15, 0, MAP - 1))], 'x'));
      if (a.type === 'intl')
        next.push(line('flight', a, null, [from, idx(clamp(a.x + ((a.id * 5) % 41) - 20, 0, MAP - 1), y)], 'y'));
    });
    next.push(...fleets(w, next));
    // Drawn lines replace the loops that depots run by themselves.
    next.push(...drawnLines(w));
    for (const c of w.cities)
      if (!w.routes.some((r) => r.city === c.id)) for (const d of w.of(c.id, 'bus').slice(0, 5)) busLoop(w, c, d, next);
    timetable(
      w,
      next.filter((l) => l.k === 'train' || l.k === 'freight'),
    );
    timetable(
      w,
      next.filter((l) => l.k === 'flight'),
    );
    timetable(w, next.filter(afloat));
    w.lines = next.map((l) => ({ ...l, load: old.get(l.id)?.load ?? 0, cash: old.get(l.id)?.cash ?? 0 }));
  }
  if (fresh || w.pilots.day !== w.day) {
    assign(w, w.lines);
    w.pilots.day = w.day;
  }
  for (const l of w.lines) {
    l.why = halted(w, l);
    l.on = !l.why;
    const r = l.route ? w.routes.find((q) => q.id === l.route) : undefined;
    if (r) r.live = l.on ? capacity(r, l.len) : 0;
  }
}
/** Clear distance between two trains running the same way, in cells. */
export const HEADWAY = 7;
/** Planes this far apart in height have nothing to do with each other. */
export const SEPARATION = 1.2;
/**
 * How often two lines of a common timetable get too close. Trains only meet trains on the same track, opposite ways
 * having one each; planes only meet planes at the same height. A plane above a train is just a nice view.
 */
export function clash(a: LineDTO, b: LineDTO): number {
  if ((a.k === 'flight') !== (b.k === 'flight')) return 0;
  let n = 0;
  for (let t = 0; t < a.per!; t++) {
    const u = vehicleAt(a, 0, t),
      v = vehicleAt(b, 0, t);
    if (u.gone || v.gone) continue;
    const p = pointAt(a.p, u.d),
      q = pointAt(b.p, v.d);
    if (Math.hypot(p.x - q.x, p.y - q.y) > HEADWAY) continue;
    if (a.k === 'flight') {
      if (Math.abs(altitude(a, u.d, u.back) - altitude(b, v.d, v.back)) < SEPARATION) n++;
      continue;
    }
    const way = (u.back ? -1 : 1) * (v.back ? -1 : 1) * (p.dx * q.dx + p.dy * q.dy);
    if (way > -0.5 || a.one || b.one) n++;
  }
  return n;
}
/** Where the vehicle of a line is at each tick of two periods, worked out once: every departure reads from there. */
interface Run {
  x: Float64Array;
  y: Float64Array;
  dx: Float64Array;
  dy: Float64Array;
  alt: Float64Array;
  /** 0: out of sight, 1 on the way out, -1 on the way back. */
  way: Int8Array;
  /** 1 in port, where nobody passes anybody. */
  slow: Uint8Array;
  /** Cells its vehicle comes near, marked once its departure is chosen. */
  near?: Uint8Array;
}
/** Everything within reach of a vehicle over its whole round. Elsewhere, nothing needs comparing. */
function reachOf(l: LineDTO, r: Run): Uint8Array {
  const out = new Uint8Array(CELLS),
    far = Math.ceil(afloat(l) ? CLEAR : HEADWAY) + 1;
  let last = -1;
  for (let t = 0; t < r.way.length; t++) {
    if (!r.way[t]) continue;
    const [x, y] = [Math.floor(r.x[t]), Math.floor(r.y[t])],
      i = y * MAP + x;
    if (i === last) continue;
    last = i;
    for (let b = Math.max(0, y - far); b <= Math.min(MAP - 1, y + far); b++)
      out.fill(1, b * MAP + Math.max(0, x - far), b * MAP + Math.min(MAP - 1, x + far) + 1);
  }
  return out;
}
/** Ticks of a round during which a vehicle is within reach of another line. */
function closeTo(a: Run, b: Run): number[] {
  const l: number[] = [];
  for (let t = 0; t < a.way.length; t++)
    if (a.way[t] && b.near![Math.floor(a.y[t]) * MAP + Math.floor(a.x[t])]) l.push(t);
  return l;
}
/** Same answer as `pointAt`, for whoever asks hundreds of times along the same path: lengths are added up once. */
function ruler(p: number[]): (d: number) => ReturnType<typeof pointAt> {
  const at = new Float64Array(p.length);
  for (let k = 1; k < p.length; k++)
    at[k] =
      at[k - 1] + (Math.hypot(cx(p[k] % CELLS) - cx(p[k - 1] % CELLS), cy(p[k] % CELLS) - cy(p[k - 1] % CELLS)) || 1);
  return (d) => {
    let a = 1,
      b = p.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (at[m] < d) a = m + 1;
      else b = m;
    }
    return p.length < 2 ? pointAt(p, d) : pointAt([p[a - 1], p[a]], d - at[a - 1]);
  };
}
/** What a search for departures has already worked out: rounds by line and way of waiting, points along each path. */
interface Notes {
  runs: Map<LineDTO, Map<string, Run>>;
  dots: Map<LineDTO, { x: number; y: number }[]>;
}
function runOf(l: LineDTO, notes: Notes): Run {
  const mine = notes.runs.get(l) ?? new Map<string, Run>(),
    key = `${l.per} ${l.rest} ${l.hide} ${l.fl}`,
    known = mine.get(key);
  if (known) return known;
  const r = roundOf(l);
  notes.runs.set(l, mine.set(key, r));
  return r;
}
function roundOf(l: LineDTO): Run {
  const n = l.per! * 2,
    out: Run = {
      x: new Float64Array(n),
      y: new Float64Array(n),
      dx: new Float64Array(n),
      dy: new Float64Array(n),
      alt: new Float64Array(n),
      way: new Int8Array(n),
      slow: new Uint8Array(n),
    },
    q = { ...l, ph: 0 },
    along = ruler(l.p);
  for (let t = 0; t < n; t++) {
    const u = vehicleAt(q, 0, t);
    if (u.gone) continue;
    const p = along(u.d);
    out.way[t] = u.back ? -1 : 1;
    out.x[t] = p.x;
    out.y[t] = p.y;
    out.dx[t] = p.dx;
    out.dy[t] = p.dy;
    if (afloat(l) && (u.d < ROADS || (l.b >= 0 && l.len - u.d < ROADS))) out.slow[t] = 1;
    if (l.k === 'flight') out.alt[t] = altitude(l, u.d, u.back);
  }
  return out;
}
/** The same count as `clash`, read from the tables. Stops at `most`: a departure as bad as that is of no use. */
function meet(a: LineDTO, ra: Run, b: LineDTO, rb: Run, most: number, close: number[]): number {
  const flies = a.k === 'flight',
    gap = afloat(a) ? CLEAR : HEADWAY,
    i0 = a.ph ?? 0,
    j0 = b.ph ?? 0;
  let n = 0;
  for (let k = 0; k < close.length && n < most; k++) {
    const i = close[k],
      j = i - i0 + j0;
    if (i < i0) continue;
    if (i >= i0 + a.per!) break;
    if (!rb.way[j]) continue;
    const x = ra.x[i] - rb.x[j],
      y = ra.y[i] - rb.y[j];
    if (x * x + y * y > gap * gap) continue;
    if (ra.slow[i] || rb.slow[j]) n += x * x + y * y < ALONGSIDE * ALONGSIDE ? 1 : 0;
    else if (flies) {
      if (Math.abs(ra.alt[i] - rb.alt[j]) < SEPARATION) n++;
    } else if (a.one || b.one || ra.way[i] * rb.way[j] * (ra.dx[i] * rb.dx[j] + ra.dy[i] * rb.dy[j]) > -0.5) n++;
  }
  return n;
}
/** Timetables already worked out in this world. They only depend on the lines: a new house changes nothing to them. */
const drawnUp = new WeakMap<World, Map<string, Pick<LineDTO, 'per' | 'ph' | 'fl' | 'rest' | 'hide' | 'full'>[]>>();
/** One period for a whole network, and for each line the departure that keeps it clear of the others. */
function timetable(w: World, l: LineDTO[]) {
  if (!l.length) return;
  const notes: Notes = { runs: new Map(), dots: new Map() };
  const kept = drawnUp.get(w) ?? new Map(),
    key = JSON.stringify(l.map((q) => [q.k, q.a, q.b, q.p, q.len, q.one, q.ring, q.veh, q.firm]));
  drawnUp.set(w, kept);
  const ready = kept.get(key);
  if (ready) {
    for (const [i, q] of l.entries()) Object.assign(q, ready[i]);
    return;
  }
  // Trains waiting in the stations take room: where that leaves a line without a slot, they all wait out of sight.
  if (afloat(l[0])) {
    // Neighbours first, then whoever found no berth chooses first. A quay has one ramp: it cannot be the home of every
    // ferry of the region.
    const order = [...l].sort((a, b) => a.len - b.len);
    for (let k = 0; k < Math.min(l.length, 6) && depart(order, false, notes); k++)
      order.sort((a, b) => Number(!!b.full) - Number(!!a.full));
  } else if (depart(l, false, notes) && l[0].k !== 'flight') depart(l, true, notes);
  if (kept.size > 5) kept.clear();
  kept.set(
    key,
    l.map(({ per, ph, fl, rest, hide, full }) => ({ per, ph, fl, rest, hide, full })),
  );
}
/** How many of these lines run past one end of a line: the busier it is, the worse a place to wait. */
function crowd(l: LineDTO[], a: LineDTO, end: 0 | 1, notes: Notes): number {
  const q = pointAt(a.p, end ? a.len : 0);
  let n = 0;
  for (const b of l) {
    if (b !== a && b.rest !== undefined && !b.hide) {
      const p = pointAt(b.p, b.rest ? b.len : 0);
      if (Math.hypot(p.x - q.x, p.y - q.y) < HEADWAY) n += 3;
    }
    let dots = notes.dots.get(b);
    if (!dots) {
      const along = ruler(b.p);
      notes.dots.set(b, (dots = Array.from({ length: Math.floor(b.len / 2) + 1 }, (_, k) => along(k * 2))));
    }
    for (const p of dots) {
      if (Math.hypot(p.x - q.x, p.y - q.y) > 2) continue;
      n++;
      break;
    }
  }
  return n;
}
/** `hide`: idle trains leave the platforms. Returns how many lines found no departure. */
function depart(l: LineDTO[], hide: boolean, notes: Notes): number {
  const per = Math.ceil(Math.max(...l.map((q) => roundTrip({ ...q, per: undefined })), 72) + l.length * 24),
    done: [LineDTO, Run][] = [],
    quiet = (a: LineDTO): (0 | 1)[] => (crowd(l, a, 0, notes) < crowd(l, a, 1, notes) ? [0, 1] : [1, 0]);
  for (const a of l) {
    a.per = per;
    // When every departure is taken, a plane may still fly above the others. A train waits at one of its two stations,
    // beyond the edge of the map when it goes there, and out of sight only if every platform is needed.
    const ways: Partial<LineDTO>[] =
      a.k === 'flight'
        ? Array.from({ length: LEVELS }, (_, fl) => ({ fl }))
        : (a.b < 0 ? [1 as const] : a.ring ? [0 as const] : quiet(a)).map((rest) => ({ rest }));
    // A ship never vanishes from its moorings.
    if (a.k !== 'flight' && !afloat(a)) {
      ways.push({ ...ways[0], hide: true });
      if (hide) ways.splice(0, ways.length - 1);
    }
    let best = 1e9,
      pick: Partial<LineDTO> = {},
      kept: Run | null = null;
    for (const way of ways) {
      if (!best) break;
      delete a.hide;
      Object.assign(a, way);
      const run = runOf(a, notes),
        close = done.map(([, r]) => closeTo(run, r));
      for (let ph = 0; ph < per && best; ph += 6) {
        a.ph = ph;
        let n = 0;
        for (let q = 0; q < done.length; q++)
          if ((n += meet(a, run, done[q][0], done[q][1], best - n, close[q])) >= best) break;
        if (n < best) {
          best = n;
          pick = { ...way, ph };
          kept = run;
        }
      }
    }
    delete a.hide;
    Object.assign(a, pick);
    // No room left at all: this line waits for a better network rather than causing a collision.
    a.full = best ? true : undefined;
    if (!best && kept) {
      kept.near ??= reachOf(a, kept);
      done.push([a, kept]);
    }
  }
  return l.length - done.length;
}
/** A bus route joins the depot, a place people need, the town hall and homes far away. */
function busLoop(w: World, c: City, d: Building, out: LineDTO[]) {
  if (d.road < 0) return;
  const hall = w.of(c.id, 'hall')[0],
    homes = w.of(c.id, 'res').filter((b) => b.road >= 0),
    useful = (['station', 'hospital', 'school', 'stadium', 'univ', 'clinic', 'market'] as const)
      .flatMap((t) => w.of(c.id, t))
      .filter((b) => b.road >= 0);
  if (!hall || hall.road < 0 || !homes.length) return;
  const far = homes.reduce((a, b) =>
      Math.hypot(b.x - d.x, b.y - d.y) + ((b.id * 13 + d.id) % 9) >
      Math.hypot(a.x - d.x, a.y - d.y) + ((a.id * 13 + d.id) % 9)
        ? b
        : a,
    ),
    stops = [d.road, useful.length ? useful[d.id % useful.length].road : hall.road, hall.road, far.road],
    path: number[] = [];
  for (let k = 1; k < stops.length; k++) {
    const p = w.roads.path(stops[k - 1], stops[k]);
    if (!p) return;
    path.push(...(path.length ? p.slice(1) : p));
  }
  if (path.length > 6) out.push({ ...line('bus', d, null, path, 'loop'), yard: yardOf(w, d, d.road) });
}
/** Why a line is not running right now, or ''. */
function halted(w: World, l: LineDTO): string {
  if (l.full)
    return l.k === 'flight'
      ? 'Aucun créneau de décollage'
      : afloat(l)
        ? 'Port saturé : aucun créneau à quai'
        : 'Voie saturée : posez une autre voie';
  const sky = w.weather.kind,
    a = stops(l)[0],
    dep = w.buildings.get(a);
  if (!w.opts.transport) return 'Lignes suspendues par l’administration';
  if (l.k === 'metro') {
    if (!track(w, l.stops!, 'metro')) return 'Une station n’a plus de rue';
    if (w.flood > 1.5) return 'Tunnels inondés';
    return w.cities[l.a].power[0] < w.cities[l.a].power[1] * 0.5 ? 'Plus de courant' : '';
  }
  if (l.route) {
    if (!dep) return 'Aucun dépôt de bus';
    if (!track(w, l.stops!)) return 'Rue coupée entre deux arrêts';
  }
  if (!dep?.on) return dep?.why || 'Fermé';
  if (l.k === 'flight' && (sky === 'storm' || sky === 'hail' || sky === 'fog')) return 'Vols annulés : météo';
  if (l.k === 'flight' && !l.plane && !l.firm) return 'Aucun avion disponible : commandez-en un à l’aéroport';
  if (afloat(l) && (sky === 'storm' || w.flood > 1)) return 'À quai : météo';
  if (l.b >= 0 && l.b !== l.a) {
    if (atWar(w, l.a, l.b)) return 'Interrompue par la guerre';
    if (embargoed(w, l.a, l.b)) return 'Interrompue par un embargo';
    const other = w.buildings.get(stops(l)[1]);
    if (!other?.on) return other?.why || 'Fermé à l’arrivée';
  }
  return '';
}
/** Trips a line offers in a day, both ways. */
const departures = (l: LineDTO) => (vehiclesOn(l) * 2 * 144) / roundTrip(l);

/** Yesterday's passengers, freight and income of each city. Also gives citizens their weekends away. */
export function transportDaily(w: World) {
  if (w.day % 6 === 0) liftTracks(w);
  refreshLines(w);
  const r = w.rng;
  routesDaily(w);
  for (const l of w.lines) {
    // Passengers of drawn lines were counted one by one (see routes.ts).
    if (l.route) continue;
    l.load = l.cash = 0;
    // The till of a company is its own (see haulers.ts).
    if (l.id.includes('#')) {
      // Counted once, on the first of its ships.
      l.load = l.id.includes('.') ? 0 : (w.haulers.find((h) => h.id === l.firm)?.moved ?? 0);
      continue;
    }
    if (!l.on) continue;
    const A = w.cities[l.a],
      B = l.b >= 0 ? w.cities[l.b] : null,
      dep = w.buildings.get(stops(l)[0])!,
      // Behind an ice-breaker, half the crossings are made.
      ice = l.k === 'ferry' || l.k === 'cargo' ? 1 - w.ice * 0.4 : 1,
      eff = efficiency(w, dep) * w.opts.transport * ice,
      room = departures(l) * LINE_KINDS[l.k].seats,
      night = A.policies.includes('quietNights') ? 0.8 : 1;
    switch (l.k) {
      case 'bus':
        l.load = Math.min(room, A.pop * 0.35 * eff * (A.policies.includes('freeBus') ? 1.5 : 1));
        l.cash = A.policies.includes('freeBus') ? 0 : l.load * 0.25;
        break;
      case 'train':
      case 'ferry': {
        const want = B
          ? (A.pop + B.pop) * 0.1 * clamp((A.relations[B.id] ?? 50) / 50, 0.4, 1.6)
          : A.pop * 0.16 * clamp(A.mood / 60, 0.5, 1.4);
        l.load = Math.min(room, want * eff * (l.k === 'ferry' ? 0.5 : 1));
        l.cash = l.load * 3;
        break;
      }
      case 'freight':
      case 'cargo':
        l.load =
          (24 + A.pop * 0.1 + (A.made.goods + A.made.ore) * 0.25) *
          eff *
          night *
          (1 + partners(w, A.id, 'trade') * 0.1);
        l.cash = l.load * 1.3;
        break;
      case 'flight':
        l.load = Math.min(room, A.pop * (dep.type === 'intl' ? 0.3 : 0.12) * (A.mood / 60) * eff);
        // A small airfield lives from business trips, a large airport from crowds.
        l.cash =
          (dep.type === 'intl' ? 260 + l.load * 2.6 : (120 + A.pop * 0.55) * (A.mood / 60) * eff) *
          night *
          (l.id.endsWith('-x') || l.id.endsWith('-y') ? 1 : 0.4);
        break;
    }
    l.load = Math.round(l.load);
    l.cash = Math.round(l.cash);
    // Cities that visit each other end up liking each other.
    if (B && B !== A && w.day % 12 === 0) {
      A.relations[B.id] = clamp((A.relations[B.id] ?? 50) + 0.5);
      B.relations[A.id] = clamp((B.relations[A.id] ?? 50) + 0.5);
    }
    const at = l.k === 'train' && r.chance(0.0006 * w.opts.accidents) ? crossing(w, l) : -1;
    if (at >= 0) {
      const driver = [...w.people(A.id)].find((a) => a.car && !a.jail);
      if (driver) crash(w, driver, A, at);
    }
    if (!w.opened.includes(l.id) && l.k !== 'bus') {
      w.opened.push(l.id);
      const what = {
        train: 'Première liaison ferroviaire',
        freight: '',
        ferry: 'Nouvelle ligne de ferry',
        cargo: 'Les cargos font escale',
        flight: 'Premier vol',
        bus: '',
        tram: '',
        metro: '',
      }[l.k];
      if (what)
        w.say(A.id, 'region', `${what} : ${A.name}${B ? ` et ${B.name} sont reliées` : ' s’ouvre au monde'}`, {
          x: dep.x,
          y: dep.y,
          big: true,
        });
    }
  }
  if (w.opened.length > 200) w.opened.splice(0, w.opened.length - 200);
  weekends(w);
}
function crossing(w: World, l: LineDTO): number {
  for (let k = 1; k < l.p.length; k++) {
    const dx = Math.sign(cx(l.p[k]) - cx(l.p[k - 1])),
      dy = Math.sign(cy(l.p[k]) - cy(l.p[k - 1]));
    for (let i = l.p[k - 1]; i !== l.p[k]; i = idx(cx(i) + dx, cy(i) + dy)) if (w.road[i]) return i;
  }
  return -1;
}
const BY = { train: 'en train', ferry: 'en ferry', flight: 'en avion' } as const;
/** Some citizens use the lines for real: a weekend away leaves a memory and rests the mind. */
function weekends(w: World) {
  for (const c of w.cities) {
    const l = w.lines.filter((q) => q.on && (q.a === c.id || q.b === c.id) && q.a !== q.b && q.k in BY);
    if (!l.length) continue;
    for (const a of w.people(c.id)) {
      if (a.need.fun > 70 || a.jail || a.way || a.money < 150 || !w.rng.chance(0.006)) continue;
      const q = w.rng.pick(l),
        to = q.a === c.id ? q.b : q.a;
      a.money -= 60;
      a.need.fun = 100;
      remember(w, a, `Week-end ${to >= 0 ? `à ${w.cities[to].name}` : 'loin d’ici'} ${BY[q.k as keyof typeof BY]}`, 12);
    }
  }
}
/** Income of a city from its lines. Both ends share a line between two cities. */
export function fares(w: World, c: City): number {
  let v = 0;
  for (const l of w.lines)
    v += l.a === c.id ? l.cash * (l.b >= 0 && l.b !== l.a ? 0.5 : 1) : l.b === c.id ? l.cash * 0.5 : 0;
  return v;
}
/** Share of heavy goods vehicles taken off the roads by rail and water. */
export const relief = (w: World, c: City) =>
  w.lines.some((l) => l.on && (l.k === 'freight' || l.k === 'cargo') && l.a === c.id) ? 0.85 : 1;
