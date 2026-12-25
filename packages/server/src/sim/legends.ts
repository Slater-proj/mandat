/**
 * Legends of the region: an apparition once in several years, at a place and an hour that suit it, then what people make
 * of it. A witness talks, others laugh or believe, the curious camp on the spot, a sceptic explains, and something stays.
 *
 * All of it draws from its own dice (`lore.dice`), so that a world without legends lives exactly the same days until the
 * first of them shows itself, and nothing but a little money, a few smiles and stories ever depends on them.
 */
import {
  ADULT,
  type ApparitionDTO,
  CELL_M,
  CELLS,
  cx,
  cy,
  DAYS_PER_YEAR,
  idx,
  inMap,
  LEGEND_IDS,
  LEGENDS,
  type LegendId,
  type LoreDTO,
  MAP,
  type MarkDTO,
  type PaperDTO,
  snowline,
  TICK_S,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  WATER,
  whiteAt,
} from '@mandat/shared';
import { apply } from './commands.ts';
import { openFile } from './files.ts';
import { tale } from './heritage.ts';
import { mark, remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp, Rng } from './rng.ts';
import { neighbors4 } from './terrain.ts';
import type { Lore } from './upgrade21.ts';
import type { Agent, City, Player, World } from './world.ts';

/** Ticks an apparition lasts: the same few minutes whatever the length of a night. */
const LASTS = { free: 2 * TICKS_PER_DAY, tied: 6 * TICKS_PER_HOUR };
/** Years of quiet between two of them, at the usual setting. */
const QUIET = [3, 6] as const;
/** Days from the apparition to the last word about it, and what each of them brings. */
const STEPS = { word: 1, science: 3, file: 4, odd: 6, end: 10 } as const;
/** Days footprints and flattened grass last, and statues kept in a region. */
const FADES = 7,
  GROWS = 36,
  STATUES = 9;
/** What a visitor leaves in the tills of the town in a day. */
const SPENT = 9;
/** Days one of them waits for its hour and its place before another is asked. */
const PATIENCE = 4;
const SCEPTICS = [
  'Solène Kervadec, zoologiste',
  'Agathe Morel, astrophysicienne',
  'Yvonne Astruc, géologue',
  'Hélène Dubost, météorologue',
];

// --- Where and when ---------------------------------------------------------------------------------------------------
const between = (h: number, a: number, b: number) => (a < b ? h >= a && h < b : h >= a || h < b);
/** Is the sky of this hour one of theirs? */
const SKY: Record<LegendId, (w: World, h: number) => boolean> = {
  yeti: (w, h) => between(h, 6, 22) && w.weather.kind !== 'storm',
  bigfoot: (_w, h) => between(h, 5, 21),
  lake: (w, h) => between(h, 5, 22) && w.weather.wind < 0.6 && w.weather.temp > 0,
  saucer: (w, h) => between(h, 21, 5) && ['clear', 'heatwave', 'coldsnap'].includes(w.weather.kind),
  stag: (w, h) => between(h, 4.5, 9) || (w.weather.kind === 'fog' && between(h, 4, 22)),
  ship: (w, h) => between(h, 21, 5.5) && (w.weather.kind === 'fog' || w.weather.wind < 0.45),
  wisps: (w, h) =>
    between(h, 21, 5) && w.weather.temp > 5 && w.weather.wind < 0.5 && !/rain|storm|hail/.test(w.weather.kind),
  beast: (w, h) => between(h, 18.5, 23) && w.weather.kind !== 'storm',
  kraken: (w, h) => between(h, 5, 22) && w.weather.kind !== 'fog',
  rider: (w, h) => between(h, 20.5, 5) && (w.sky.season === 3 || w.weather.kind === 'fog' || w.weather.kind === 'wind'),
  dragon: (w, h) => (between(h, 5, 8.5) || between(h, 17, 21.5)) && /clear|cloudy|wind/.test(w.weather.kind),
};
/** Nobody's cell: no wall, no street, no plot, no rubble, dry and cold underfoot. */
export const wild = (w: World, i: number) =>
  w.height[i] >= WATER &&
  !w.at[i] &&
  !w.road[i] &&
  !w.rail[i] &&
  !w.zone[i] &&
  !w.span[i] &&
  !w.wall[i] &&
  !w.rubble[i] &&
  !w.flooded.has(i) &&
  !w.flames.has(i);
/** Every cell around, as far as `r`, passes the test. */
function around(x: number, y: number, r: number, f: (i: number) => boolean) {
  const n = Math.ceil(r);
  for (let b = -n; b <= n; b++)
    for (let a = -n; a <= n; a++) {
      if (a * a + b * b > r * r) continue;
      if (!inMap(x + a, y + b) || !f(idx(x + a, y + b))) return false;
    }
  return true;
}
/** Share of the cells around that pass the test. */
function share(x: number, y: number, r: number, f: (i: number) => boolean) {
  let n = 0,
    m = 0;
  for (let b = -r; b <= r; b++)
    for (let a = -r; a <= r; a++) {
      if (!inMap(x + a, y + b)) continue;
      m++;
      if (f(idx(x + a, y + b))) n++;
    }
  return n / m;
}
/** Distance to the nearest building, up to `r`. */
function lonely(w: World, x: number, y: number, r: number) {
  return around(x, y, r, (i) => !w.at[i]);
}
/** Large sheets of water: the sea on one side, each lake on the other. Only what is wide enough to hide something. */
function waters(w: World) {
  const wide = new Uint8Array(CELLS),
    seen = new Uint8Array(CELLS),
    down = new Uint8Array(MAP),
    sheets: number[][] = [];
  // Water on five rows in a row, then on five columns in a row: a square with nothing but water around its middle.
  for (let y = 0; y < MAP; y++)
    for (let x = 0, run = 0; x < MAP; x++) {
      down[x] = w.height[idx(x, y)] < WATER ? Math.min(5, down[x] + 1) : 0;
      run = down[x] > 4 ? run + 1 : 0;
      if (run > 4) wide[idx(x - 2, y - 2)] = 1;
    }
  // `seen` ends up as the number of the sheet each cell belongs to.
  const sheet = (l: number[], n: number, j: number) => {
    if (!wide[j] || seen[j]) return;
    seen[j] = n;
    l.push(j);
  };
  for (let i = 0; i < CELLS; i++) {
    if (!wide[i] || seen[i] || sheets.length > 250) continue;
    const l: number[] = [],
      n = sheets.length + 1;
    sheet(l, n, i);
    // No cell of a sheet lies on the edge of the map: its four neighbours always exist.
    for (let k = 0; k < l.length; k++) for (const d of [1, -1, MAP, -MAP]) sheet(l, n, l[k] + d);
    sheets.push(l);
  }
  // The sea is the sheet that bears its name, or runs along the edge of the map.
  const named = w.places.find((p) => p.k === 'sea'),
    salt = (l: number[]) => {
      if (l.length < 40) return false;
      let edge = 0,
        near = false;
      for (const i of l) {
        if (Math.min(cx(i), cy(i), MAP - 1 - cx(i), MAP - 1 - cy(i)) <= 3) edge++;
        if (named && Math.abs(cx(i) - named.x) + Math.abs(cy(i) - named.y) < 5) near = true;
      }
      return edge > 12 || (near && l.length > 300);
    },
    sea: number[] = [],
    lakes: number[] = [];
  for (const l of sheets) {
    const to = salt(l) ? sea : l.length >= 40 ? lakes : null;
    for (const i of l) {
      if (to) to.push(i);
      else seen[i] = 0;
    }
  }
  return { sea, lakes, of: seen };
}
/** A way of about `n` cells that bends gently and never leaves the ground `fits` accepts. Null when it soon gets stuck. */
function wander(w: World, r: Rng, i: number, n: number, fits: (i: number) => boolean, climb = 2): number[] | null {
  let best: number[] | null = null;
  for (let k = 0; k < 7; k++) {
    const way = [cx(i) + 0.5, cy(i) + 0.5];
    let a = r.range(0, Math.PI * 2);
    for (let s = 0; s < n; s++) {
      const x = way[way.length - 2],
        y = way[way.length - 1],
        h = w.height[idx(Math.floor(x), Math.floor(y))],
        lean = r.range(-0.28, 0.28),
        turn = [0, 0.4, -0.4, 0.8, -0.8].find((t) => {
          for (const f of [0.5, 1]) {
            const X = Math.floor(x + Math.cos(a + lean + t) * f),
              Y = Math.floor(y + Math.sin(a + lean + t) * f);
            if (!inMap(X, Y) || !fits(idx(X, Y)) || Math.abs(w.height[idx(X, Y)] - h) > climb) return false;
          }
          return true;
        });
      if (turn === undefined) break;
      a += lean + turn;
      way.push(Math.round((x + Math.cos(a)) * 100) / 100, Math.round((y + Math.sin(a)) * 100) / 100);
    }
    if (!best || way.length > best.length) best = way;
    if (best.length >= n * 2) break;
  }
  return best && best.length / 2 >= n * 0.6 ? best : null;
}
/** Where to look: anywhere, or near a cell somebody pointed at. */
type Pick = (r: Rng) => number;
type Water = ReturnType<typeof waters>;
/** Finds a place for each of them, or null. One call tries a single spot. */
const SPOT: Record<LegendId, (w: World, r: Rng, i: number, sea: () => Water) => number[] | null> = {
  yeti: (w, r, i) => {
    const line = snowline(w.sky.turn),
      fits = (j: number) =>
        wild(w, j) && !w.tree[j] && w.height[j] >= 11 && whiteAt(w.height[j], line, w.snowpack) > 0.6;
    return fits(i) && lonely(w, cx(i), cy(i), 5) ? wander(w, r, i, LEGENDS.yeti.way, fits) : null;
  },
  bigfoot: (w, r, i) => {
    const wood = (j: number) => wild(w, j) && w.tree[j] > 0;
    if (!wood(i) || share(cx(i), cy(i), 4, wood) < 0.62 || !lonely(w, cx(i), cy(i), 6)) return null;
    return wander(w, r, i, LEGENDS.bigfoot.way, (j) => wild(w, j));
  },
  lake: (w, r, i, sea) => {
    const { of } = sea();
    return of[i] && lonely(w, cx(i), cy(i), 3) ? wander(w, r, i, LEGENDS.lake.way, (j) => of[j] === of[i], 9) : null;
  },
  saucer: (w, r, i) => {
    const x = cx(i),
      y = cy(i),
      h = w.height[i];
    if (h > 12 || !around(x, y, 2.3, (j) => wild(w, j) && !w.tree[j] && Math.abs(w.height[j] - h) <= 1)) return null;
    // Far enough to be discreet, close enough to be seen.
    if (!lonely(w, x, y, 4) || !w.cities.some((c) => c.pop && Math.hypot(c.x - x, c.y - y) < 40)) return null;
    return [x + 0.5, y + 0.5, Math.round(r.range(0, 628)) / 100, 0];
  },
  stag: (w, r, i) => {
    const wood = share(cx(i), cy(i), 3, (j) => w.tree[j] > 0),
      fits = (j: number) => wild(w, j) && !w.tree[j] && w.height[j] < 18;
    if (!fits(i) || wood < 0.25 || wood > 0.8 || !lonely(w, cx(i), cy(i), 5)) return null;
    return wander(w, r, i, LEGENDS.stag.way, fits, 1);
  },
  ship: (w, r, i, sea) => {
    const { of } = sea();
    return of[i] ? wander(w, r, i, LEGENDS.ship.way, (j) => of[j] === of[i], 9) : null;
  },
  wisps: (w, r, i) => {
    const fits = (j: number) =>
      wild(w, j) && w.height[j] <= 5 && share(cx(j), cy(j), 2, (q) => w.height[q] < WATER) > 0.08;
    return fits(i) && lonely(w, cx(i), cy(i), 3) ? wander(w, r, i, LEGENDS.wisps.way, fits, 1) : null;
  },
  beast: (w, r, i) => {
    const wood = share(cx(i), cy(i), 3, (j) => w.tree[j] > 0),
      fits = (j: number) => wild(w, j) && !w.tree[j] && w.height[j] < 16;
    if (!fits(i) || wood < 0.12 || wood > 0.7 || !lonely(w, cx(i), cy(i), 4)) return null;
    if (!w.cities.some((c) => c.pop && Math.hypot(c.x - cx(i), c.y - cy(i)) < 42)) return null;
    return wander(w, r, i, LEGENDS.beast.way, fits, 1);
  },
  kraken: (w, r, i, sea) => {
    const { of } = sea();
    return of[i] && around(cx(i), cy(i), 4, (j) => w.height[j] < WATER)
      ? wander(w, r, i, LEGENDS.kraken.way, (j) => of[j] === of[i], 9)
      : null;
  },
  rider: (w, r, i) => {
    const fits = (j: number) => wild(w, j) && !w.tree[j] && w.height[j] < 12;
    if (!fits(i) || share(cx(i), cy(i), 3, fits) < 0.6 || !lonely(w, cx(i), cy(i), 4)) return null;
    return wander(w, r, i, LEGENDS.rider.way, fits, 1);
  },
  dragon: (w, _r, i) => {
    const x = cx(i),
      y = cy(i),
      h = w.height[i];
    if (h < 15 || !around(x, y, 3, (j) => w.height[j] <= h) || !lonely(w, x, y, 5)) return null;
    // The circle it flies must stay above the map.
    return Math.min(x, y, MAP - x, MAP - y) > 9 ? [x + 0.5, y + 0.5] : null;
  },
};
/** Looks for a place where `k` may show itself, among `n` spots. */
export function findSpot(w: World, r: Rng, k: LegendId, n: number, pick?: Pick): number[] | null {
  let kept: Water | null = null;
  const sea = () => (kept ??= waters(w));
  const wet = k === 'lake' || k === 'ship' || k === 'kraken' ? (k === 'lake' ? sea().lakes : sea().sea) : null;
  if (wet && !wet.length) return null;
  const fits = wet && new Set(wet);
  for (let t = 0; t < n; t++) {
    const i = pick ? pick(r) : wet ? r.pick(wet) : r.int(0, CELLS - 1);
    // No ship on a lake, no lake monster at sea.
    if (fits && !fits.has(i)) continue;
    const way = SPOT[k](w, r, i, sea);
    if (way) return way;
  }
  return null;
}

// --- An apparition ----------------------------------------------------------------------------------------------------
/** The town that will hear of it. */
function hears(w: World, x: number, y: number): City | null {
  let best: City | null = null,
    d = 1e9;
  for (const c of w.cities) {
    const e = Math.hypot(c.x - x, c.y - y);
    if (c.founded && c.pop >= 15 && e < d) {
      d = e;
      best = c;
    }
  }
  return best;
}
const middle = (way: number[]): [number, number] => {
  const m = Math.floor(way.length / 4) * 2;
  return way.length < 6 ? [way[0], way[1]] : [way[m], way[m + 1]];
};
export function begin(w: World, k: LegendId, way: number[]): boolean {
  const L = w.lore,
    c = hears(w, way[0], way[1]);
  if (!c) return false;
  L.count[k] = (L.count[k] ?? 0) + 1;
  L.n++;
  L.last = k;
  L.want = '';
  L.tried = 0;
  L.now = {
    i: L.n,
    k,
    from: w.tick,
    until: w.tick + (w.free ? LASTS.free : LASTS.tied),
    way,
    seed: Math.floor(L.dice * 1e6) % 1e6,
    city: c.id,
    told: false,
  };
  // One story at a time: whatever is left of the previous one closes.
  if (L.affair) close(w);
  return true;
}
const rngOf = (L: Lore) => new Rng(L.dice);
/** Days before the next one may come. */
const wait = (w: World, r: Rng) =>
  Math.round((r.range(QUIET[0], QUIET[1]) * DAYS_PER_YEAR) / Math.max(0.25, w.opts.legends));
const say = (text: string, c: City, a?: Agent, w?: World) =>
  text.replaceAll('$', c.name).replaceAll('@', a && w ? w.name(a) : 'quelqu’un');

/** Every tick: ends what must end, and once an hour, when its time has come, looks for the next one. */
export function legendsTick(w: World, seen: () => boolean) {
  const L = w.lore,
    a = L.now;
  if (a) {
    if (!w.opts.legends) {
      L.now = null;
      return;
    }
    const c = w.cities[a.city];
    if (!a.told && w.tick >= a.from + (a.until - a.from) * 0.2) {
      a.told = true;
      const [x, y] = middle(a.way);
      if (c?.founded) w.say(c.id, 'life', say(LEGENDS[a.k].glimpse, c), { x: Math.floor(x), y: Math.floor(y) });
    }
    if (w.tick >= a.until) leave(w);
    return;
  }
  if (w.tick % TICKS_PER_HOUR || w.day < L.due || !w.opts.legends || L.affair || w.wrath) return;
  // It would be a pity to come for nobody: they wait for a player, but not for ever.
  if (w.day < L.due + DAYS_PER_YEAR && !seen()) return;
  const r = rngOf(L),
    h = w.sky.hour,
    // One of them is on its way, whatever the hour: it has a few days to find its moment, then whoever can takes its place.
    late = w.day - L.due > PATIENCE * (1 + L.tried),
    pool = LEGEND_IDS.filter((k) => k !== L.last && (!late || SKY[k](w, h)));
  if (!L.want || (late && pool.length)) {
    if (L.want) L.tried++;
    L.want = weigh(pool, L, r);
  }
  if (SKY[L.want](w, h)) {
    const way = findSpot(w, r, L.want, 60);
    if (way) begin(w, L.want, way);
  }
  L.dice = r.state;
}
function weigh(l: readonly LegendId[], L: Lore, r: Rng): LegendId {
  const v = l.map((k) => 1 / (1 + 3 * (L.count[k] ?? 0)));
  let t = r.next() * v.reduce((a, b) => a + b, 0);
  for (let i = 0; i < l.length; i++) if ((t -= v[i]) <= 0) return l[i];
  return l[l.length - 1];
}
/** Somebody who may have been out there: an adult, free, and rather the kind who walks far. */
function witness(w: World, r: Rng, c: City): Agent | undefined {
  const l = w.agents.of(c.id).filter((a) => w.age(a) >= ADULT && !a.jail);
  let best: Agent | undefined,
    s = -1;
  for (let k = 0; k < 6 && l.length; k++) {
    const a = r.pick(l),
      v = r.next() + (a.way ? 0.6 : 0) + (100 - a.tr.soc) / 250;
    if (v > s) {
      s = v;
      best = a;
    }
  }
  return best;
}
/** Would you believe this person? Honest, steady and pleasant people are; the others are laughed at. */
export const credit = (a: Agent) =>
  a.tr.hon * 0.4 + a.tr.con * 0.28 + a.tr.cha * 0.2 + a.edu * 4 - a.record * 6 - a.addict * 0.2;
/** It goes away: its traces appear, and the story begins. */
function leave(w: World) {
  const L = w.lore,
    a = L.now!,
    r = rngOf(L),
    c = w.cities[a.city],
    [x, y] = middle(a.way),
    d = LEGENDS[a.k];
  L.now = null;
  L.due = w.day + wait(w, r);
  if (d.prints) L.marks.push({ t: 'prints', k: a.k, x, y, day: w.day, until: w.day + FADES, n: a.i, way: a.way });
  if (a.k === 'saucer') L.marks.push({ t: 'circle', k: a.k, x, y, day: w.day, until: w.day + GROWS, n: a.i });
  if (a.k === 'dragon') L.marks.push({ t: 'scorch', k: a.k, x, y, day: w.day, until: w.day + GROWS, n: a.i });
  const who = c?.founded ? witness(w, r, c) : undefined;
  if (c && who) {
    const trusted = credit(who) + r.range(-14, 14) > 52;
    L.affair = { k: a.k, city: c.id, who: who.id, trusted, day: w.day, x, y, statue: false, n: a.i };
    remember(
      w,
      who,
      trusted ? `A vu ${low(d.name)}` : `A vu ${low(d.name)}, et personne ne le croit`,
      trusted ? 18 : -10,
    );
    mark(w, who, `A vu ${low(d.name)}, un soir où personne d’autre ne regardait`);
  }
  L.dice = r.state;
}
/** "Le yéti" inside a sentence. */
const low = (s: string) => s.replace(/^(Le|La|Les) /, (m) => m.toLowerCase());

// --- What people make of it -------------------------------------------------------------------------------------------
/** The curious around the camp today. */
export function curious(w: World, c: City): number {
  const q = w.lore.affair;
  if (!q || q.city !== c.id || w.day <= q.day) return 0;
  const t = (w.day - q.day - 1) / (STEPS.end - 1),
    most = (q.trusted ? 34 : 13) + (q.statue ? 10 : 0);
  return Math.round(Math.min(most, 6 + c.pop / 8) * clamp(1.15 - t, 0, 1));
}
/** What they spend in the town, for its accounts. */
export const alms = (w: World, c: City) => curious(w, c) * SPENT;
/** Nearest ground where a few tents can stand, around the scene but not on it. */
function campsite(w: World, x: number, y: number, way: number[]): [number, number] | null {
  let best: [number, number] | null = null,
    s = 1e9;
  const X = Math.floor(x),
    Y = Math.floor(y);
  for (let b = -16; b <= 16; b++)
    for (let a = -16; a <= 16; a++) {
      if (!inMap(X + a, Y + b)) continue;
      const i = idx(X + a, Y + b),
        d = Math.hypot(a, b);
      if (d < 2 || d >= s || !wild(w, i) || w.tree[i]) continue;
      if (!neighbors4(X + a, Y + b).every((j) => Math.abs(w.height[j] - w.height[i]) <= 1)) continue;
      let near = false;
      for (let k = 0; k < way.length; k += 2)
        if (Math.hypot(way[k] - X - a - 0.5, way[k + 1] - Y - b - 0.5) < 1.2) near = true;
      if (near) continue;
      s = d;
      best = [X + a + 0.5, Y + b + 0.5];
    }
  return best;
}
/** A free corner of the town for a statue: close to the hall, on nobody's plot. */
function pedestal(w: World, c: City): [number, number] | null {
  const taken = new Set(w.lore.marks.filter((m) => m.t === 'statue').map((m) => idx(Math.floor(m.x), Math.floor(m.y))));
  let best: [number, number] | null = null,
    s = 1e9;
  for (let b = -14; b <= 14; b++)
    for (let a = -14; a <= 14; a++) {
      const x = c.x + a,
        y = c.y + b;
      if (!inMap(x, y)) continue;
      const i = idx(x, y),
        d = Math.hypot(a - 1.5, b - 1.5) + (neighbors4(x, y).some((j) => w.road[j]) ? 0 : 5);
      if (d < s && wild(w, i) && !w.tree[i] && !w.net[i] && !taken.has(i)) {
        s = d;
        best = [x + 0.5, y + 0.5];
      }
    }
  return best;
}
/** The town pays for a statue. */
export function honour(w: World, c: City) {
  const q = w.lore.affair,
    at = pedestal(w, c);
  if (!q || q.city !== c.id || !at) return;
  q.statue = true;
  const L = w.lore,
    old = L.marks.filter((m) => m.t === 'statue');
  if (old.length >= STATUES) L.marks = L.marks.filter((m) => m !== old[0]);
  L.marks.push({ t: 'statue', k: q.k, x: at[0], y: at[1], day: w.day, until: -1, n: q.n });
  c.boost += 1.5;
  const who = w.agents.get(q.who);
  if (who) remember(w, who, 'La ville a élevé une statue à ce que j’ai vu', 22);
  w.say(c.id, 'city', `${c.name} inaugure une petite statue : « ${LEGENDS[q.k].statue} »`, {
    x: Math.floor(at[0]),
    y: Math.floor(at[1]),
  });
}
/** Or it sides with the sceptic: serious people nod, the witness does not. */
export function debunk(w: World, c: City) {
  const q = w.lore.affair;
  if (!q || q.city !== c.id) return;
  q.trusted = false;
  const who = w.agents.get(q.who);
  if (who) remember(w, who, 'La mairie m’a fait passer pour quelqu’un qui invente', -9);
  w.say(c.id, 'city', `La mairie de ${c.name} publie l’avis de la scientifique. L’affaire est close, dit-elle`);
}
/** The file on the desk of the mayor, see files.ts. */
export const fileText = (w: World, c: City) => {
  const q = w.lore.affair,
    who = q && w.agents.get(q.who);
  if (!q || q.city !== c.id) return 'Plus personne ne se souvient de cette histoire.';
  const n = curious(w, c);
  return `${who ? w.name(who) : 'Un habitant'} dit avoir vu ${low(LEGENDS[q.k].name)}. ${
    q.trusted ? 'Beaucoup y croient' : 'Beaucoup en rient'
  }, et ${n} curieux campent déjà près de la ville. Une petite statue coûterait 900 € et les ferait rester un peu ; vous pouvez aussi publier l’avis de la scientifique.`;
};
/** Mayors of the computer answer in character: the traditional and the social like a story, the severe do not. */
function verdict(w: World, c: City): 'yes' | 'no' {
  const p = c.persona;
  return p.tradition + p.social + p.liberty * 0.5 + (w.lore.affair?.trusted ? 45 : -25) > 0 && c.money > 6000
    ? 'yes'
    : 'no';
}
function close(w: World) {
  const L = w.lore,
    q = L.affair,
    c = q && w.cities[q.city];
  if (q && c?.founded) tale(w, c, say(LEGENDS[q.k].history, c));
  L.affair = null;
  L.marks = L.marks.filter((m) => m.t !== 'camp');
}
export function legendsDaily(w: World) {
  const L = w.lore,
    q = L.affair;
  // Traces fade, and whoever builds there wipes them out.
  if (L.marks.length)
    L.marks = L.marks.filter(
      (m) => (m.until < 0 || w.day < m.until) && (m.t === 'prints' || wild(w, idx(Math.floor(m.x), Math.floor(m.y)))),
    );
  if (!q) return;
  const c = w.cities[q.city],
    age = w.day - q.day,
    d = LEGENDS[q.k];
  if (!w.opts.legends || !c?.founded || age >= STEPS.end) return close(w);
  const r = rngOf(L),
    who = w.agents.get(q.who);
  // Good company, a few badges sold: the town smiles.
  if (curious(w, c)) c.buzz = Math.min(30, c.buzz + (q.trusted ? 3 : 1.5));
  if (age === STEPS.word) {
    w.say(c.id, 'life', `${say(d.said, c, who, w)}. ${q.trusted ? r.pick(BELIEVED) : r.pick(MOCKED)}`, {
      x: Math.floor(q.x),
      y: Math.floor(q.y),
      ...(who && { who: who.id }),
    });
    const at = campsite(w, q.x, q.y, L.marks.find((m) => m.n === q.n && m.way)?.way ?? []);
    if (at) L.marks.push({ t: 'camp', k: q.k, x: at[0], y: at[1], day: w.day, until: q.day + STEPS.end, n: q.n });
    if (who)
      for (const [id] of who.friends) {
        const f = w.agents.get(id);
        if (f)
          remember(
            w,
            f,
            q.trusted
              ? `${who.first} a vu ${low(d.name)}, et je le crois`
              : `${who.first} raconte avoir vu ${low(d.name)}…`,
            5,
          );
      }
    for (const p of w.players) if (p.city === c.id) learn(w, p, q.k, 1);
  } else if (age === STEPS.science) {
    w.say(c.id, 'science', `${SCEPTICS[(q.n + c.id) % SCEPTICS.length]}, se rend sur place : ${d.science}`, {
      x: Math.floor(q.x),
      y: Math.floor(q.y),
    });
  } else if (age === STEPS.file) {
    openFile(w, c, 'legend', 0);
    const f = c.files.find((g) => g.key === 'legend');
    if (f && !c.player) apply(w, c, { k: 'file', id: f.id, v: verdict(w, c) });
  } else if (age === STEPS.odd && (q.trusted || r.chance(0.5))) {
    q.trusted = true;
    w.say(c.id, 'life', d.odd);
  }
  L.dice = r.state;
}
const BELIEVED = [
  'On connaît son sérieux, et la salle s’est tue',
  'Personne n’a ri : ce n’est pas le genre de la maison',
  'Trois voisins ont hoché la tête. Eux aussi, dans le temps…',
];
const MOCKED = [
  'Le café a ri jusqu’à la fermeture',
  'On lui a demandé ce qu’il y avait dans son verre',
  'Les plaisanteries vont bon train, un peu moins à la nuit tombée',
];
/** A page of the album: told by others, then seen for good. */
export function learn(w: World, p: Player, k: LegendId, how: 1 | 2) {
  const was = p.album[k];
  if (was && was[0] >= how) return false;
  p.album[k] = [how, w.day];
  return true;
}
/** The player had it before their eyes: only true while it is there. */
export function sighted(w: World, p: Player, i: number): string {
  const a = w.lore.now;
  if (!a || a.i !== i || w.tick < a.from || w.tick >= a.until) return '';
  return learn(w, p, a.k, 2) ? `Album des légendes : ${low(LEGENDS[a.k].name)}` : '';
}
/** The picture in the newspaper: always a little blurred. */
export function photo(w: World, c: City, days: number): PaperDTO['photo'] {
  const q = w.lore.affair;
  if (!q || q.city !== c.id || w.day - q.day > days) return undefined;
  const who = w.agents.get(q.who);
  return {
    k: q.k,
    n: q.n,
    text: `${who ? `Photo : ${w.name(who)}` : 'Photo d’un lecteur'}. « Elle est un peu floue, je tremblais. »`,
    note: q.trusted
      ? 'La rédaction publie ce document sans commentaire.'
      : 'La rédaction décline toute responsabilité, mais l’a affichée au-dessus de la machine à café.',
  };
}
/** God mode and administration: brings one here, or the one that suits the place best when none is named. */
export function conjure(w: World, k: LegendId | '', x: number, y: number, far = 9): Result {
  if (!w.opts.legends) return no('Les légendes sont coupées dans les réglages de la partie');
  const L = w.lore,
    r = rngOf(L),
    h = w.sky.hour,
    near: Pick = (q) => {
      const a = q.range(0, Math.PI * 2),
        d = Math.sqrt(q.next()) * far,
        X = clamp(Math.floor(x + Math.cos(a) * d), 0, MAP - 1),
        Y = clamp(Math.floor(y + Math.sin(a) * d), 0, MAP - 1);
      return idx(X, Y);
    },
    // Those whose hour it is come first, then the others in a drawn order.
    l = k
      ? [k]
      : r
          .shuffle(LEGEND_IDS.filter((q) => q !== L.last))
          .sort((a, b) => +SKY[b](w, h) - +SKY[a](w, h) || (L.count[a] ?? 0) - (L.count[b] ?? 0));
  let res = no(k ? 'Rien ne s’y prête ici : essayez un autre lieu' : 'Aucune légende ne se plaît ici');
  for (const q of l) {
    const way = findSpot(w, r, q, k ? 400 : 120, near);
    if (!way) continue;
    L.now = null;
    if (!begin(w, q, way)) continue;
    const [X, Y] = middle(way);
    res = ok(`${LEGENDS[q].name}, ici, pour quelques minutes (${Math.floor(X)}, ${Math.floor(Y)})`);
    break;
  }
  L.dice = r.state;
  return res;
}
export const loreDTO = (w: World): LoreDTO => {
  const a = w.lore.now;
  let now: ApparitionDTO | null = null;
  if (a) {
    const { city: _, told: __, ...q } = a;
    now = q;
  }
  return { now, marks: w.lore.marks as MarkDTO[] };
};
/** Cells an apparition covers while it stays: its way is always long enough. */
export const reach = (k: LegendId) => (LEGENDS[k].pace * LASTS.free * TICK_S) / CELL_M;
