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
          gini: Math.round(c.gini * 100),
          classes: c.classes.join(' '),
          loyer: Math.round(c.realty.rent),
          vide: Math.round(c.realty.empty * 100),
          index: Math.round(c.realty.index * 100) / 100,
          déchets: Math.round(c.waste),
          stock: Object.values(c.stock).map(Math.round).join('/'),
          vie: Object.values(c.society).join(' '),
          dem: c.demand.map(Math.round).join(' '),
          lien: c.linked,
        })),
    );
}
console.log(
  'nature',
  JSON.stringify({
    arbres: w.tree.reduce((n, t) => n + (t ? 1 : 0), 0),
    hardes: w.herds.reduce<Record<string, number>>((o, h) => ({ ...o, [h.k]: (o[h.k] ?? 0) + h.n }), {}),
    feu: w.flames.size,
    crue: w.flood,
    ruines: [...w.buildings.values()].filter((b) => b.dead).length,
    accords: w.treaties.map((t) => t.kind),
    types: [...w.buildings.values()].reduce<Record<string, number>>(
      (o, b) => ({ ...o, [b.type]: (o[b.type] ?? 0) + 1 }),
      {},
    ),
  }),
);
if (process.argv.includes('--news'))
  for (const n of w.news.filter((n) => n.big).slice(-60)) console.log(Math.floor(n.tick / TICKS_PER_DAY), n.text);
