/**
 * Seasonal journeys beyond the map. Geese come down from the north for the winter, storks up from the south for the
 * summer, salmon climb the rivers where they were born. The same animals leave and return, a little older.
 */
import { ANIMALS, type Animal, CELLS, cx, cy, DAYS_PER_YEAR, idx, inMap, MAP } from '@mandat/shared';
import { type Beast, births, child, fading, isAdult, lost, stranger } from './beasts.ts';
import { addHerd, count, goodSpot, tell } from './fauna.ts';
import { capacity } from './habitat.ts';
import { clamp } from './rng.ts';
import type { Building, Herd, World } from './world.ts';

const FLYERS = ['goose', 'stork'] as const;
/** Seasons spent here: geese in autumn and winter, storks in spring and summer. */
const HERE: Record<(typeof FLYERS)[number], number[]> = { goose: [3, 0], stork: [1, 2] };
/** Row of the map they come from and go back to. */
const gate = (k: 'goose' | 'stork') => (k === 'goose' ? 0 : MAP - 1);
const POOL = { goose: 70, stork: 14, salmon: 90 } as const;
/** Day of the current season, from 0 to 5. */
const dayOfSeason = (w: World) => (w.day + DAYS_PER_YEAR / 12) % (DAYS_PER_YEAR / 4);

/** Flocks and shoals that live beyond the map when a world begins. */
export function seedAway(w: World) {
  for (const k of Object.keys(POOL) as (keyof typeof POOL)[])
    w.away[k] = Array.from({ length: POOL[k] }, () => stranger(w, k));
}
export function seedJourneys(w: World) {
  seedAway(w);
  // The world begins in winter: geese are already here.
  for (let n = 0; n < 5; n++) land(w, 'goose', true);
}
const pool = (w: World, k: Animal): Beast[] => (w.away[k] ??= []);

// --- Birds ------------------------------------------------------------------------------------
/** A flock crosses the edge of the map and heads for a place it likes. */
function land(w: World, k: (typeof FLYERS)[number], now = false): boolean {
  const l = pool(w, k),
    n = Math.min(l.length, Math.round(ANIMALS[k].herd * w.rng.range(0.8, 1.5)));
  if (!n) return false;
  const to = goodSpot(w, k, w.rng.int(10, MAP - 11), w.rng.int(10, MAP - 11), 40, 14);
  if (!to) return false;
  const h = addHerd(w, k, clamp(to[0] + w.rng.int(-20, 20), 2, MAP - 3), gate(k), l.splice(0, n));
  [h.tx, h.ty] = to;
  if (now) [h.x, h.y] = to;
  else h.s = 2;
  w.eco.now[k].came += n;
  return true;
}
const HELLO = {
  goose: 'Les premières oies sauvages arrivent du nord : l’hiver approche',
  stork: 'Les cigognes sont de retour du sud',
};
function birds(w: World, k: (typeof FLYERS)[number]) {
  const here = HERE[k].includes(w.cal.season),
    d = dayOfSeason(w),
    l = pool(w, k);
  if (here && HERE[k][0] === w.cal.season) {
    const room = capacity(w, k),
      // A mild autumn holds the geese back in the north, a cold spring the storks in the south.
      ready = d >= 3 || (k === 'goose' ? w.weather.temp < 13 : w.weather.temp > 9);
    if (ready && count(w, k) < room && l.length) {
      let any = false;
      for (let n = 0; n < 2; n++) any = land(w, k) || any;
      const h = w.herds.at(-1);
      if (any && h) tell(w, `hello-${k}`, 20, HELLO[k], h.tx, h.ty);
    } else if (d === 5 && !count(w, k) && w.opts.wildlife && k === 'stork')
      tell(w, 'missing-stork', 20, 'Aucune cigogne cette année : elles n’ont trouvé ni prairie ni calme', 80, 80, true);
  }
  if (!here)
    for (const h of w.herds) {
      if (h.k !== k) continue;
      if (Math.abs(h.y - gate(k)) < 3) {
        l.push(...h.m);
        w.eco.now[k].left += h.m.length;
        h.m = [];
      } else if (h.s !== 2 || h.ty !== gate(k)) {
        h.s = 2;
        h.tx = clamp(h.x + w.rng.int(-15, 15), 2, MAP - 3);
        h.ty = gate(k);
      }
    }
  abroad(w, k, l);
}
/** Life out of sight: the same ageing and, for geese, the arctic summer in which they breed. */
function abroad(w: World, k: Animal, l: Beast[]) {
  for (const m of l) m.e = Math.min(85, m.e + 4);
  if (k === 'goose') l.push(...births(w, k, l, l.length / 90, l));
  w.away[k] = l.filter((m) => !w.rng.chance(fading(w, k, m) + 0.0008));
  // Birds of other regions fill the gaps: a flyway never empties completely.
  if (w.away[k]!.length < 6 && !w.herds.some((h) => h.k === k) && w.opts.wildlife && w.rng.chance(0.1))
    w.away[k]!.push(stranger(w, k), stranger(w, k));
}

// --- Fish -------------------------------------------------------------------------------------
/**
 * Where each river meets the sea: its widest way out of the map. The other ends are springs, so that the current runs
 * one way.
 */
function mouths(w: World): number[] {
  const seen = new Uint8Array(CELLS),
    edge = (i: number) => !cx(i) || !cy(i) || cx(i) === MAP - 1 || cy(i) === MAP - 1,
    out: number[] = [];
  // All the water, or only its ends, reachable from a cell.
  const flood = (from: number, ok: (i: number) => boolean, bit: number) => {
    const l = [from];
    seen[from] |= bit;
    for (let a = 0; a < l.length; a++)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const x = cx(l[a]) + dx,
          y = cy(l[a]) + dy,
          j = idx(x, y);
        if (!inMap(x, y) || seen[j] & bit || !w.isWater(j) || !ok(j)) continue;
        seen[j] |= bit;
        l.push(j);
      }
    return l;
  };
  for (let i = 0; i < CELLS; i++) {
    if (!w.isWater(i) || !edge(i) || seen[i] & 1) continue;
    let widest: number[] = [];
    for (const j of flood(i, () => true, 1).sort((a, b) => a - b)) {
      if (!edge(j) || seen[j] & 2) continue;
      const end = flood(j, edge, 2);
      if (end.length > widest.length) widest = end;
    }
    out.push(...widest);
  }
  return out;
}
/** Distance to the sea along the water, -1 on land and above a closed dam. Rebuilt when the shores or dams change. */
let river = { key: '', up: new Int16Array(0), world: null as World | null };
export function upstream(w: World): Int16Array {
  const dams = w.cities.flatMap((c) => w.of(c.id, 'hydro')),
    key = `${w.landVersion}/${dams.map((d) => `${d.id}:${d.mode}`).join()}`;
  if (river.key === key && river.world === w) return river.up;
  const up = new Int16Array(CELLS).fill(-1),
    q: number[] = [],
    shut = new Set<number>();
  for (const d of dams) if (d.mode === 1) for (const i of around(d)) shut.add(i);
  for (const i of mouths(w)) {
    up[i] = 0;
    q.push(i);
  }
  for (let a = 0; a < q.length; a++) {
    const i = q[a];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const j = idx(cx(i) + dx, cy(i) + dy);
      if (!inMap(cx(i) + dx, cy(i) + dy) || up[j] >= 0 || !w.isWater(j) || shut.has(j)) continue;
      up[j] = up[i] + 1;
      q.push(j);
    }
  }
  river = { key, up, world: w };
  return up;
}
/** Water held back by a dam. */
function around(b: Building): number[] {
  const l: number[] = [],
    n = b.n;
  for (let y = -4; y < n + 4; y++)
    for (let x = -4; x < n + 4; x++) if (inMap(b.x + x, b.y + y)) l.push(idx(b.x + x, b.y + y));
  return l;
}
/** Spawning grounds start this far from the sea. */
const GRAVEL = 14;
/** One step of a shoal: always towards the source. */
export function swim(w: World, h: Herd) {
  const up = upstream(w),
    x = Math.round(h.x),
    y = Math.round(h.y),
    here = up[idx(x, y)];
  let best = here,
    to: [number, number] | null = null;
  for (let t = 0; t < 6; t++) {
    const a = x + w.rng.int(-2, 2),
      b = y + w.rng.int(-2, 2);
    if (!inMap(a, b)) continue;
    const v = up[idx(a, b)];
    // Around the gravel beds, the shoal turns in circles.
    if (v > best || (here >= GRAVEL && v >= here - 2 && v >= GRAVEL)) {
      best = Math.max(best, v);
      to = [a, b];
    }
  }
  if (to) [h.x, h.y] = to;
  h.tx = h.x;
  h.ty = h.y;
}
/** Follows the current down to the edge of the map. */
function mouthOf(up: Int16Array, i: number) {
  while (up[i] > 1) i = [i + 1, i - 1, i + MAP, i - MAP].find((j) => up[j] === up[i] - 1)!;
  return i;
}
function fish(w: World) {
  const l = pool(w, 'salmon'),
    r = w.rng,
    s = w.cal.season,
    d = dayOfSeason(w),
    room = capacity(w, 'salmon'),
    up = upstream(w);
  if (s === 3 && d < 4 && w.opts.wildlife) {
    // Not all of them come home the same year, which keeps several generations at sea.
    const back = l.filter((m) => isAdult(w, 'salmon', m) && r.chance(0.4)),
      beds: number[] = [];
    for (let i = 0; i < CELLS; i++) if (up[i] >= GRAVEL + 4) beds.push(i);
    if (beds.length)
      for (let n = 0; n < 2 && back.length > 3; n++) {
        const run = back.splice(0, ANIMALS.salmon.herd),
          // Each shoal enters by the river that leads to its own spawning ground.
          at = mouthOf(up, r.pick(beds)),
          gone = new Set(run);
        w.away.salmon = pool(w, 'salmon').filter((m) => !gone.has(m));
        addHerd(w, 'salmon', cx(at), cy(at), run);
        w.eco.now.salmon.came += run.length;
        tell(w, 'run', 20, 'Les saumons remontent la rivière pour frayer', cx(at), cy(at));
      }
  }
  for (const h of w.herds) {
    if (h.k !== 'salmon') continue;
    const near = w.cities
      .filter((c) => c.founded)
      .reduce((a, b) => (Math.hypot(a.x - h.x, a.y - h.y) < Math.hypot(b.x - h.x, b.y - h.y) ? a : b));
    // Waste water smothers fish long before it bothers anyone else.
    const bad = clamp((52 - near.river) / 130, 0, 0.35);
    h.m = h.m.filter((m) => {
      if (!bad || !r.chance(bad)) return !!m;
      lost(w, 'salmon', 'water');
      return false;
    });
    if (bad > 0.1)
      tell(
        w,
        `fish-${near.id}`,
        60,
        `Poissons morts dans la rivière à ${near.name} : les eaux usées en cause`,
        h.x,
        h.y,
        true,
      );
    if (s !== 0 || d < 1) continue;
    if (up[idx(Math.round(h.x), Math.round(h.y))] >= GRAVEL) spawn(w, h, l.length / Math.max(1, room));
    else
      tell(
        w,
        'blocked',
        40,
        'Des saumons n’ont pas atteint leurs frayères : barrage fermé ou rivière coupée',
        h.x,
        h.y,
      );
    // Salmon give everything to the river that saw them born, and die there.
    lost(w, 'salmon', 'old', h.m.length);
    h.m = [];
  }
  w.away.salmon = pool(w, 'salmon').filter((m) => !r.chance(fading(w, 'salmon', m) + 0.003 + ports(w) * 0.0015));
  // Strays from other rivers find this one again once it is clean.
  if (w.away.salmon.length < 8 && room > 10 && r.chance(0.06))
    for (let n = 0; n < 6; n++) w.away.salmon.push(stranger(w, 'salmon'));
}
const ports = (w: World) =>
  w.cities.reduce(
    (n, c) =>
      n +
      w
        .of(c.id, 'port')
        .filter((b) => b.on)
        .reduce((s, b) => s + (b.mode === 2 ? 2 : 1), 0),
    0,
  );
function spawn(w: World, h: Herd, full: number) {
  const dads = h.m.filter((m) => !m.s);
  if (!dads.length) return;
  for (const m of h.m) {
    if (!m.s) continue;
    const [a, b] = ANIMALS.salmon.litter,
      n = Math.round(w.rng.range(a, b) * clamp(1.5 - full, 0, 1));
    for (let q = 0; q < n; q++) pool(w, 'salmon').push(child(w, m, w.rng.pick(dads)));
    w.eco.now.salmon.born += n;
  }
}
export function journeysDaily(w: World) {
  for (const k of FLYERS) birds(w, k);
  fish(w);
  w.herds = w.herds.filter((h) => h.m.length);
}
