/** One wild animal at a time: genes, birth, growth, hunger and death. Natural selection does the rest. */
import { ANIMAL_KEYS, ANIMALS, type Animal, DAYS_PER_YEAR, DEATH_KEYS, type Death, GENES } from '@mandat/shared';
import type { Rng } from './rng.ts';
import { clamp } from './rng.ts';
import type { World } from './world.ts';

export interface Beast {
  /** Day of birth. */
  b: number;
  s: 0 | 1;
  /** Reserves, 0 to 100: an empty animal dies. */
  e: number;
  /** One value from 0 to 1 per entry of GENES. */
  g: number[];
}
export const G = Object.fromEntries(GENES.map((g, i) => [g.key, i])) as Record<(typeof GENES)[number]['key'], number>;

/** Temperament of each species when the world begins. */
const WILD: Record<Animal, number[]> = {
  //        shy  wary greed cover fur  size brood
  rabbit: [0.35, 0.5, 0.5, 0.3, 0.45, 0.4, 0.6],
  deer: [0.65, 0.6, 0.5, 0.65, 0.55, 0.5, 0.45],
  boar: [0.5, 0.35, 0.65, 0.6, 0.6, 0.6, 0.55],
  fox: [0.45, 0.5, 0.6, 0.45, 0.55, 0.4, 0.5],
  wolf: [0.75, 0.55, 0.6, 0.6, 0.65, 0.6, 0.45],
  bear: [0.7, 0.3, 0.6, 0.65, 0.75, 0.8, 0.3],
  goose: [0.4, 0.5, 0.5, 0.1, 0.5, 0.45, 0.5],
  stork: [0.25, 0.4, 0.5, 0.15, 0.3, 0.5, 0.45],
  horse: [0.5, 0.55, 0.55, 0.2, 0.6, 0.7, 0.4],
  chamois: [0.7, 0.65, 0.5, 0.3, 0.75, 0.45, 0.45],
  lynx: [0.8, 0.6, 0.6, 0.75, 0.65, 0.5, 0.45],
  duck: [0.2, 0.5, 0.5, 0.2, 0.5, 0.35, 0.55],
  squirrel: [0.15, 0.6, 0.45, 0.8, 0.5, 0.3, 0.55],
  salmon: [0.3, 0.4, 0.4, 0.2, 0.6, 0.5, 0.6],
};
export const wildGenes = (k: Animal) => WILD[k];
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Bell-shaped nudge around zero. */
const nudge = (r: Rng, k: number) => (r.next() + r.next() + r.next() - 1.5) * k;

export const ageOf = (w: World, m: Beast) => (w.day - m.b) / DAYS_PER_YEAR;
export const isAdult = (w: World, k: Animal, m: Beast) => ageOf(w, m) >= ANIMALS[k].adult;

/** An animal from the wild world outside, at any point of its life. */
export function stranger(w: World, k: Animal): Beast {
  const r = w.rng,
    life = ANIMALS[k].life;
  return {
    b: w.day - Math.floor(r.range(0, life * 0.7) * DAYS_PER_YEAR),
    s: r.chance(0.5) ? 1 : 0,
    e: r.int(50, 90),
    g: WILD[k].map((v) => r2(clamp(v + nudge(r, 0.22), 0, 1))),
  };
}
/** Each trait comes from one parent or the other, now and then slightly changed. */
export function child(w: World, a: Beast, b: Beast): Beast {
  const r = w.rng;
  return {
    b: w.day,
    s: r.chance(0.5) ? 1 : 0,
    e: 62,
    g: a.g.map((v, i) => r2(clamp((r.chance(0.5) ? v : b.g[i]) + (r.chance(0.35) ? nudge(r, 0.2) : 0), 0, 1))),
  };
}
/** Genes that a body pays for: large litters shorten a life, a big body eats more. */
export const span = (k: Animal, m: Beast) => ANIMALS[k].life * (1.18 - m.g[G.brood] * 0.36);
export const appetite = (k: Animal, m: Beast) => ANIMALS[k].eats * (0.75 + m.g[G.size] * 0.5);

/** Chance of dying of old age today: nothing for most of a life, then certain within a few seasons. */
export function fading(w: World, k: Animal, m: Beast): number {
  const t = ageOf(w, m) / span(k, m);
  return t < 0.7 ? 0.0006 : Math.min(1, 0.0006 + ((t - 0.7) / 0.3) ** 3 * 0.09);
}
/** Day of its season on which a female gives birth: hers every year, so that births spread over the season. */
const due = (m: Beast) => (m.b * 7 + Math.round(m.g[0] * 100)) % (DAYS_PER_YEAR / 4);
/**
 * Young born today to the females of a group, given how crowded the region is (1: full) and the animals around that
 * may be the fathers: solitary species travel far to meet.
 */
export function births(w: World, k: Animal, l: Beast[], full: number, around: Beast[]): Beast[] {
  const d = ANIMALS[k],
    r = w.rng,
    { season } = w.cal,
    out: Beast[] = [];
  // Seasons last six days; winter starts in the last month of the year.
  if (!d.seasons.includes(season)) return out;
  const day = (w.day + DAYS_PER_YEAR / 12) % (DAYS_PER_YEAR / 4);
  if (!l.some((m) => m.s && due(m) === day)) return out;
  const fathers = around.filter((m) => !m.s && isAdult(w, k, m));
  if (!fathers.length) return out;
  for (const m of l) {
    if (!m.s || due(m) !== day || !isAdult(w, k, m) || m.e < 38) continue;
    const n = Math.round(
      r.range(d.litter[0], d.litter[1]) *
        (0.65 + m.g[G.brood] * 0.7) *
        clamp(1.6 - full * 1.15, 0, 1.15) *
        clamp((m.e - 15) / 50, 0.3, 1) +
        r.range(-0.4, 0.4),
    );
    for (let q = 0; q < n; q++) out.push(child(w, m, r.pick(fathers)));
    if (n > 0) m.e -= 12;
  }
  return out;
}

// --- Census ---------------------------------------------------------------------------------
/** What happened to a species since the year began, and the year before. */
export interface Tally {
  born: number;
  came: number;
  left: number;
  dead: Partial<Record<Death, number>>;
}
export interface Eco {
  now: Record<Animal, Tally>;
  last: Record<Animal, Tally>;
  /** Population curves, one point every other day. */
  t: number[];
  n: Record<Animal, number[]>;
  /** Species too few to be hunted: hunters leave them alone until they recover. */
  rare: Animal[];
  /** Days left of an epidemic. */
  plague: Partial<Record<Animal, number>>;
  /** News already told, by key: day before which it stays quiet. */
  told: Record<string, number>;
}
const per = <T>(f: (k: Animal) => T) => Object.fromEntries(ANIMAL_KEYS.map((k) => [k, f(k)])) as Record<Animal, T>;
export const blankTally = (): Tally => ({ born: 0, came: 0, left: 0, dead: {} });
export const blankEco = (): Eco => ({
  now: per(blankTally),
  last: per(blankTally),
  t: [],
  n: per(() => []),
  rare: [],
  plague: {},
  told: {},
});
export const newYear = (e: Eco) => {
  e.last = e.now;
  e.now = per(blankTally);
};
export function lost(w: World, k: Animal, why: Death, n = 1) {
  const d = w.eco.now[k].dead;
  d[why] = (d[why] ?? 0) + n;
}
export const deathsOf = (t: Tally) => DEATH_KEYS.reduce((s, k) => s + (t.dead[k] ?? 0), 0);
/** Average of a gene over a population. */
export const mean = (l: Beast[], g: number) => (l.length ? l.reduce((s, m) => s + m.g[g], 0) / l.length : 0);
