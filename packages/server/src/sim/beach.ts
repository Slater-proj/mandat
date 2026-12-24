/**
 * Going to the beach. A town has one when a street comes close to free sand along open water; people only stay when it
 * is clean, quiet and warm. Nothing is saved: it is read from the map every morning.
 */
import { CELLS, cx, cy, idx, inMap, MAP, taken, WATER } from '@mandat/shared';
import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

export interface Beach {
  /** Street cell where people leave the road, and the sand they spread over. */
  road: number;
  cells: number[];
  /** 0 to 100, and what spoils it most. */
  q: number;
  why: string;
}
/** Below this, nobody puts a towel down. */
export const BATHING = 40;
const REACH = 5,
  // The sea, or a lake worth the trip.
  SEA = 45;
const kept = new WeakMap<World, { day: number; list: (Beach | null)[] }>();

/** Cells of water that belong to a large body: ponds and streams have no beach. */
function open(w: World): Uint8Array {
  const out = new Uint8Array(CELLS),
    seen = new Uint8Array(CELLS),
    stack: number[] = [];
  for (let s = 0; s < CELLS; s++) {
    if (seen[s] || !w.isWater(s)) continue;
    const l: number[] = [];
    stack.push(s);
    seen[s] = 1;
    while (stack.length) {
      const i = stack.pop()!,
        x = cx(i),
        y = cy(i);
      l.push(i);
      for (const [a, b] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        if (!inMap(a, b)) continue;
        const j = idx(a, b);
        if (!seen[j] && w.isWater(j)) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    if (l.length >= SEA) for (const i of l) out[i] = 1;
  }
  return out;
}
function find(w: World, c: City, sea: Uint8Array): Beach | null {
  const sand = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (w.owner[i] !== c.id + 1 || w.height[i] < WATER || w.height[i] > WATER + 1.2) continue;
    if (w.at[i] || w.road[i] || w.rail[i] || w.wall[i] || taken(w.span[i])) continue;
    const x = cx(i),
      y = cy(i);
    if (
      (x + 1 < MAP && sea[i + 1]) ||
      (x > 0 && sea[i - 1]) ||
      (y + 1 < MAP && sea[i + MAP]) ||
      (y > 0 && sea[i - MAP])
    )
      sand[i] = 1;
  }
  let best: Beach | null = null,
    top = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!w.road[i] || w.road[i] === 3 || w.owner[i] !== c.id + 1) continue;
    const x = cx(i),
      y = cy(i),
      l: number[] = [];
    let foul = 0,
      bad = 0,
      din = 0;
    for (let b = -REACH; b <= REACH; b++)
      for (let a = -REACH; a <= REACH; a++) {
        if (!inMap(x + a, y + b)) continue;
        const j = idx(x + a, y + b);
        if (!sand[j]) continue;
        l.push(j);
        foul += w.pollution[j];
        bad += w.nuisance[j];
        din += w.noise[j];
      }
    if (l.length < 4) continue;
    const n = l.length,
      harm: [number, string][] = [
        [(foul / n) * 1.5, 'air pollué'],
        [(bad / n) * 1.3, 'voisinage gênant'],
        [(100 - c.river) * 0.6, 'eaux usées'],
        [(din / n) * 0.4, 'bruit'],
      ],
      q = clamp(100 - harm.reduce((s, h) => s + h[0], 0)),
      score = q + n * 2 - Math.hypot(x - c.x, y - c.y) * 0.4;
    if (score > top) {
      top = score;
      harm.sort((u, v) => v[0] - u[0]);
      best = { road: i, cells: l, q: Math.round(q), why: harm[0][0] > 8 ? harm[0][1] : '' };
    }
  }
  return best;
}
export function beachOf(w: World, c: City): Beach | null {
  let k = kept.get(w);
  if (!k || k.day !== w.day) {
    const sea = open(w);
    k = { day: w.day, list: w.cities.map((o) => (o.founded ? find(w, o, sea) : null)) };
    kept.set(w, k);
  }
  return k.list[c.id] ?? null;
}
/** How tempting a swim is right now, 0 when nobody would go. */
export function swimWeather(w: World, c: City): number {
  const b = beachOf(w, c),
    k = w.weather.kind;
  if (!b || b.q < BATHING || w.weather.temp < 19 || c.alert > w.tick) return 0;
  if (k !== 'clear' && k !== 'cloudy' && k !== 'heatwave') return 0;
  return (w.weather.temp - 14) * 1.5 + (b.q - 60) * 0.25;
}
/** People from the other towns on this beach right now: a few by car, many more where there is a hotel to sleep in. */
export function bathers(w: World, c: City): number {
  const pull = c.linked ? swimWeather(w, c) : 0;
  if (!pull) return 0;
  const far = w.cities.reduce((s, o) => s + (o.id === c.id || !o.founded ? 0 : o.pop), 0),
    hotel = w.of(c.id, 'riviera').filter((b) => b.on).length;
  return Math.round(Math.min(90, far * (0.012 + 0.03 * Math.min(2, hotel)) * (pull / 20)));
}
/** What a seaside resort earns in a day: nothing without a beach, little out of season, a fortune when it is hot. */
export function shoreDay(w: World, c: City, staff: number, k: number): { income: number; out: string } {
  const b = beachOf(w, c);
  if (!b) return { income: 0, out: 'Pas de plage accessible : il faut du sable libre près d’une rue' };
  if (b.q < BATHING) return { income: 0, out: `Baignade interdite : ${b.why || 'trop de nuisances'}` };
  const T = w.weather.temp,
    season = clamp((T - 8) / 18, 0.12, 1.4),
    sky = { clear: 1, cloudy: 0.8, heatwave: 1.25 }[w.weather.kind as string] ?? 0.4,
    far = c.linked ? w.cities.reduce((s, o) => s + (o.id === c.id ? 0 : o.pop), 0) * 0.3 : 0,
    seen = Math.round((c.pop * 0.35 + far) * 0.16 * season * sky * (b.q / 85) * k * Math.min(1, staff / 7));
  return { income: seen * 4.4, out: `${seen} estivants, plage notée ${b.q} sur 100` };
}
