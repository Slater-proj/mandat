/**
 * Headless simulation: npm run sim -- --years 10 --seed 42. Used to balance the game.
 * With --check, the process fails when a region leaves healthy bounds: this is what the CI runs on several seeds.
 */
import { DAYS_PER_YEAR, TICKS_PER_DAY } from '@mandat/shared';
import { createWorld, step } from '../sim/engine.ts';
import { runSky } from '../sim/nature.ts';

const arg = (n: string, d: number) => {
  const i = process.argv.indexOf(`--${n}`);
  return i < 0 ? d : Number(process.argv[i + 1]);
};
const w = createWorld(arg('seed', 42), arg('side', 160)),
  years = arg('years', 10),
  sky = arg('sky', 0),
  t0 = performance.now();
for (let y = 1; y <= years; y++) {
  for (let t = 0; t < DAYS_PER_YEAR * TICKS_PER_DAY; t++) {
    // --sky 1440: minutes between two sunrises, as on a server where a day of the town takes a minute and a half.
    if (sky) runSky(w, 1.5 / sky);
    step(w, { present: () => false });
  }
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
          gaz: c.gas.join('/'),
          air: Math.round(c.pollution),
          rivière: Math.round(c.river),
          bruit: Math.round(c.noise),
          trafic: Math.round(c.traffic),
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
/** Number of items of each kind. */
const tally = (l: Iterable<[string, number]>) => {
  const o: Record<string, number> = {};
  for (const [k, n] of l) o[k] = (o[k] ?? 0) + n;
  return o;
};
console.log(
  'nature',
  JSON.stringify({
    arbres: w.tree.reduce((n, t) => n + (t ? 1 : 0), 0),
    hardes: tally(w.herds.map((h) => [h.k, h.m.length])),
    feu: w.flames.size,
    crue: w.flood,
    ruines: [...w.buildings.values()].filter((b) => b.dead).length,
    lignes: tally(w.lines.map((l) => [l.k + (l.on ? '' : ' (arrêt)'), 1])),
    rails: w.rail.reduce((n, v) => n + v, 0),
    autoroute: w.road.reduce((n, v) => n + (v === 3 ? 1 : 0), 0),
    accords: w.treaties.map((t) => t.kind),
    types: tally([...w.buildings.values()].map((b) => [b.type, 1])),
  }),
);
if (process.argv.includes('--news'))
  for (const n of w.news.filter((n) => n.big).slice(-60)) console.log(Math.floor(n.tick / TICKS_PER_DAY), n.text);
if (process.argv.includes('--check')) {
  const live = w.cities.filter((c) => c.founded),
    ms = (performance.now() - t0) / (years * DAYS_PER_YEAR * TICKS_PER_DAY),
    /** Wide bounds: they catch a collapse or a runaway, not a change of balance. */
    rules: [string, boolean][] = [
      ['la région se peuple', w.agents.size > 250 * years && w.agents.size <= w.opts.people],
      ['chaque ville a des habitants', live.every((c) => c.pop > 60)],
      ['la criminalité reste contenue', live.every((c) => c.crime < 60)],
      ['l’humeur tient', live.every((c) => c.mood > 35)],
      ['personne ne vit à la rue en masse', live.every((c) => c.homeless < c.pop * 0.1)],
      ['les loyers restent finis', live.every((c) => c.realty.index >= 0.5 && c.realty.index <= 3.2)],
      ['la forêt et les bêtes survivent', w.tree.some((t) => t) && w.herds.length > 0],
      ['l’air reste respirable', live.every((c) => c.pollution < 55)],
      ['des lignes de transport fonctionnent', years < 5 || w.lines.some((l) => l.k !== 'bus')],
      ['un tick reste rapide', ms < 6],
    ];
  for (const [name, good] of rules) console.log(good ? '  ok' : '  ÉCHEC', name);
  console.log(`Tick moyen : ${ms.toFixed(2)} ms`);
  if (rules.some((r) => !r[1])) process.exitCode = 1;
}
