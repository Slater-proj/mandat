/** Statistics asked for by the nature and population panels: counted on demand, never broadcast. */
import { ANIMAL_KEYS, DAYS_PER_YEAR, type DemoDTO, type EcoDTO, GENES } from '@mandat/shared';
import { isAdult, mean, wildGenes } from './sim/beasts.ts';
import { capacity } from './sim/habitat.ts';
import { waveText } from './sim/moves.ts';
import type { Flows, World } from './sim/world.ts';

/** The last full year tells more than one that has just begun. */
const settled = (w: World) => w.day >= DAYS_PER_YEAR;

export function ecoDTO(w: World): EcoDTO {
  const e = w.eco,
    full = settled(w);
  return {
    days: e.t,
    full,
    list: ANIMAL_KEYS.map((k) => {
      const herds = w.herds.filter((h) => h.k === k),
        here = herds.flatMap((h) => h.m),
        away = w.away[k] ?? [],
        all = [...here, ...away],
        y = (full ? e.last : e.now)[k];
      return {
        k,
        n: here.length,
        away: away.length,
        young: all.filter((m) => !isAdult(w, k, m)).length,
        room: Math.round(capacity(w, k)),
        curve: e.n[k],
        ...y,
        genes: GENES.map((_, i) => (all.length ? Math.round((mean(all, i) - wildGenes(k)[i]) * 100) / 100 : 0)),
        rare: e.rare.includes(k),
        sick: !!e.plague[k],
        asleep: herds.length > 0 && herds.every((h) => h.s === 1),
      };
    }),
  };
}
const STEPS = 9;
export function demoDTO(w: World, city: number): DemoDTO | null {
  const c = w.cities[city];
  if (!c?.founded) return null;
  const women = Array<number>(STEPS).fill(0),
    men = Array<number>(STEPS).fill(0),
    full = settled(w),
    f: Flows = full ? c.lastFlows : c.flows;
  let expecting = 0;
  for (const a of w.people(city)) {
    (a.sex ? women : men)[Math.min(STEPS - 1, Math.floor(w.age(a) / 10))]++;
    if (a.due) expecting++;
  }
  const died = c.flows.died + c.lastFlows.died;
  return {
    city,
    women,
    men,
    expecting,
    born: f.born,
    died: f.died,
    span: died ? Math.round((c.flows.years + c.lastFlows.years) / died) : 0,
    in: f.in,
    out: f.out,
    full,
    wave: waveText(w),
  };
}
