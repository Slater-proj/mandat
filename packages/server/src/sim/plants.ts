/**
 * What each plant gives right now: electricity, water, gas. The network adds these up (see `utilities` in city.ts) and the
 * sheet of a building shows the very same figures.
 */
import {
  BANKED,
  BUILDINGS,
  depth,
  FUNDS,
  type Headrace,
  headrace,
  type PlantDTO,
  riverRun,
  spate,
  sunshine,
} from '@mandat/shared';
import { light } from './atom.ts';
import { flockBy } from './blades.ts';
import { cold } from './bunkers.ts';
import { vigour } from './evolve.ts';
import { knows } from './progress.ts';
import { modeOf } from './works.ts';
import type { Building, City, World } from './world.ts';

/** What a windmill yields right now, as a share of its rated power. */
export const gust = (w: World) => 0.55 + w.weather.wind * 0.8;
/** The same on an average day. */
export const CALM = 0.85;

/** Falls already worked out, for as long as neither the ground nor the streams change. */
const falls = new WeakMap<World, { key: string; by: Map<number, Headrace | null> }>();
/** The fall a small plant works with, or null when the stream has gone. */
export function raceOf(w: World, b: Building): Headrace | null {
  const key = `${w.landVersion}/${w.placesVersion}`;
  let o = falls.get(w);
  if (o?.key !== key) falls.set(w, (o = { key, by: new Map() }));
  let r = o.by.get(b.id);
  if (r === undefined) o.by.set(b.id, (r = headrace(w.places, w.height, b.x, b.y, b.n)));
  return r;
}
/** Rivers already measured, in the same way. */
const rivers = new WeakMap<World, { key: string; by: Map<number, number> }>();
/** Share of its rated power a plant still gives where no river runs: older regions have some beside the sea. */
const STILL = 0.35;
/** A river plant with no river: it can only be one that was built before the rule (see siting.ts). */
export const becalmed = (w: World, b: Building) =>
  b.type === 'hydro' && streamOf(w, b) === Math.round(BUILDINGS.hydro.power * STILL);
/** Kilowatts the river beside a run-of-river plant is worth, in an ordinary season. */
export function streamOf(w: World, b: Building): number {
  const key = `${w.landVersion}/${w.placesVersion}`;
  let o = rivers.get(w);
  if (o?.key !== key) rivers.set(w, (o = { key, by: new Map() }));
  let kw = o.by.get(b.id);
  if (kw === undefined)
    o.by.set(b.id, (kw = riverRun(w.places, w.height, b.x, b.y, b.n)?.kw ?? Math.round(BUILDINGS.hydro.power * STILL)));
  return kw;
}
/** Strength of the noon sun, season by season. */
const NOON = [0.6, 0.95, 1.15, 0.85];
/** The sun on the panels of a town: what they give now, or during an evening of winter once batteries have done their best. */
const panels = (w: World, b: Building, evening: boolean) =>
  knows(w.cities[b.city], 'storage') ? BANKED : evening ? 0 : sunshine(w.cal.hour, w.sky.season + 0.5);
/**
 * Kilowatts, before anybody uses them. A town of a thousand people draws about a thousand, shops and workshops included.
 * `evening`: what can be counted on once the sun is down, for whoever plans ahead.
 */
export function powerOf(w: World, b: Building, evening = false): number {
  const d = BUILDINGS[b.type],
    done = w.cities[b.city];
  if (d.power <= 0 || cold(b)) return 0;
  // Gas turbines run at the pace of their gas, whatever the way the plant is run.
  if (d.gas < 0) return d.power * FUNDS[b.fund].effect * vigour(b) * (knows(done, 'grid') ? 1.25 : 1);
  const race = b.type === 'mill' ? raceOf(w, b) : null,
    rated = b.type === 'mill' ? (race?.mw ?? 0) : b.type === 'hydro' ? streamOf(w, b) : d.power,
    season =
      b.type === 'wind'
        ? gust(w)
        : b.type === 'solar'
          ? NOON[w.sky.season] * light(w) * panels(w, b, evening)
          : b.type === 'hydro'
            ? 0.7 + w.wet / 125
            : race
              ? spate(w.sky.season, w.wet, race.lake)
              : 1;
  return (
    rated *
    (modeOf(b).effect ?? 1) *
    (d.jobs[0] ? FUNDS[b.fund].effect : 1) *
    vigour(b) *
    season *
    (b.type === 'wind' && knows(done, 'storage') ? 1.3 : 1) *
    (knows(done, 'grid') ? 1.25 : 1) *
    (1 + 0.06 * depth(done.tech.done, 'energy'))
  );
}
/** What the panels of a town add in broad daylight, when it has nothing to keep it in. */
export function sunOf(w: World, c: City): number {
  if (knows(c, 'storage')) return 0;
  return Math.round(
    w.of(c.id, 'solar').reduce((s, b) => s + (b.on ? BUILDINGS.solar.power * NOON[w.sky.season] : 0), 0),
  );
}
/** What its sheet says: what it gives, out of what, and how the network it feeds is doing. */
export function plantOf(w: World, b: Building): PlantDTO | null {
  const d = BUILDINGS[b.type],
    net = d.power > 0 ? 'power' : d.water > 0 ? 'water' : d.gas > 0 ? 'gas' : null;
  if (!net) return null;
  const race = b.type === 'mill' ? raceOf(w, b) : null,
    flow = w.flows[net].get(w.grid.tap(b, net)),
    now = b.on ? Math.round(net === 'power' ? powerOf(w, b) : net === 'water' ? waterOf(w, b) : gasOf(b)) : 0;
  return {
    net,
    now,
    rated: race
      ? race.mw
      : b.type === 'mill'
        ? 0
        : b.type === 'hydro'
          ? streamOf(w, b)
          : net === 'power'
            ? d.power
            : net === 'water'
              ? d.water
              : d.gas,
    has: Math.round(flow?.has ?? 0),
    used: Math.round(flow?.used ?? 0),
    linked: !!w.grid.tap(b, net),
    ...(race && { drop: race.drop, lake: race.lake }),
    ...(becalmed(w, b) && { still: true }),
    ...(b.type === 'solar' && { night: knows(w.cities[b.city], 'storage') ? 2 : now > 0 ? 0 : 1 }),
    ...(b.type === 'wind' && { birds: flockBy(w, b) }),
  };
}
export const gasOf = (b: Building): number => {
  const d = BUILDINGS[b.type];
  return d.gas > 0 ? d.gas * (modeOf(b).effect ?? 1) * (d.jobs[0] ? FUNDS[b.fund].effect : 1) * vigour(b) : 0;
};
export const waterOf = (w: World, b: Building): number => {
  const d = BUILDINGS[b.type];
  return d.water > 0
    ? d.water *
        (modeOf(b).effect ?? 1) *
        FUNDS[b.fund].effect *
        vigour(b) *
        (knows(w.cities[b.city], 'pipes') ? 1.2 : 1)
    : 0;
};
