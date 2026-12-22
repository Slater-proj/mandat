/** Headless simulation: npm run sim -- --years 10 --seed 42. Used to balance the game. */
import { DAYS_PER_YEAR, TICKS_PER_DAY } from '@mandat/shared';
import { createWorld, step } from '../sim/engine.ts';

const arg = (n: string, d: number) => {
  const i = process.argv.indexOf(`--${n}`);
  return i < 0 ? d : Number(process.argv[i + 1]);
};
const w = createWorld(arg('seed', 42)),
  years = arg('years', 10),
  t0 = performance.now();
for (let y = 1; y <= years; y++) {
  for (let t = 0; t < DAYS_PER_YEAR * TICKS_PER_DAY; t++) step(w, { present: () => false });
  if (y % arg('every', 1) === 0)
    console.log(
      `An ${y} — ${w.agents.size} habitants, ${w.buildings.size} bâtiments, ${((performance.now() - t0) / 1000).toFixed(1)} s`,
    );
  if (y % arg('every', 1) === 0)
    console.table(
      (y % arg('every', 1) ? [] : w.cities)
        .filter((c) => c.founded)
        .map((c) => ({
          city: c.name,
          maire: c.mayorName,
          pop: c.pop,
          'sans-abri': c.homeless,
          caisse: Math.round(c.money),
          net: Object.values(c.income).reduce((a, b) => a + b, 0) - Object.values(c.expense).reduce((a, b) => a + b, 0),
          humeur: Math.round(c.mood),
          confiance: Math.round(c.trust),
          crime: Math.round(c.crime),
          chom: Math.round(100 * (1 - c.employed / Math.max(1, c.adults - c.seniors))),
          healthcare: Math.round(c.health),
          gangs: c.gangs.length,
          mafia: Math.round(c.mafia.power),
          prison: `${c.prisoners}/${c.prisonCap}`,
          elec: c.power.join('/'),
          eau: c.water.join('/'),
          dem: c.demand.map(Math.round).join(' '),
          lien: c.linked,
        })),
    );
}
if (process.argv.includes('--news'))
  for (const n of w.news.filter((n) => n.big).slice(-60)) console.log(Math.floor(n.tick / TICKS_PER_DAY), n.text);
