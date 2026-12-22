/**
 * Brain training: npm run entrainer [-- --years 5 --seeds 4]
 * Evaluation only, on an unknown seed: npm run entrainer -- --eval 101 --mode sans|fige|vivant
 * Everything happens inside the simulation itself, on this machine, in a few minutes.
 */
import fs from 'node:fs';
import { DAYS_PER_YEAR, TICKS_PER_DAY } from '@mandat/shared';
import { BRAIN, type Brain, HID, IN, SIZE, wellbeing } from '../sim/brain.ts';
import { createWorld, step } from '../sim/engine.ts';
import { Rng } from '../sim/rng.ts';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i < 0 ? d : process.argv[i + 1];
};
const FULL = BRAIN.gain,
  T = DAYS_PER_YEAR * TICKS_PER_DAY,
  years = Number(arg('years', '5'));
if (process.argv.includes('--eval')) {
  const w = createWorld(Number(arg('eval', '101'))),
    mode = arg('mode', 'fige');
  if (mode === 'sans') BRAIN.gain = BRAIN.habit = 0;
  if (mode !== 'vivant') BRAIN.share = 0;
  if (mode !== 'sans') {
    BRAIN.gain = Number(arg('gain', String(BRAIN.gain)));
    BRAIN.cap = Number(arg('cap', String(BRAIN.cap)));
  }
  const acts: Record<string, number> = {};
  let wb = 0,
    mood = 0,
    n = 0;
  for (let t = 0; t < years * T; t++) {
    step(w, { present: () => false });
    if (t > T && t % 97 === 0)
      for (const a of w.agents.values()) {
        wb += wellbeing(a);
        mood += a.mood;
        n++;
        acts[a.act] = (acts[a.act] ?? 0) + 1;
      }
  }
  console.log(
    JSON.stringify({
      graine: w.seed,
      mode,
      gain: BRAIN.gain,
      bienetre: +(100 + (100 * wb) / n).toFixed(2),
      humeur: +(mood / n).toFixed(2),
      citizens: w.agents.size,
      temps: Object.fromEntries(
        Object.entries(acts)
          .sort((x, y) => y[1] - x[1])
          .map(([k, v]) => [k, +((100 * v) / n).toFixed(1)]),
      ),
      caisse: Math.round(w.cities.reduce((q, c) => q + c.money, 0)),
      crime: +(w.cities.reduce((q, c) => q + c.crime, 0) / 3).toFixed(1),
      erreur: +w.cities[1].brain.err.toFixed(4),
    }),
  );
} else {
  const r = new Rng(7),
    brain: Brain = {
      w: Array.from({ length: SIZE }, (_, i) => (i < IN * HID ? r.range(-0.6, 0.6) : r.range(-0.12, 0.12))),
      steps: 0,
      err: 0.2,
    },
    seeds = Number(arg('seeds', '4'));
  BRAIN.share = 1;
  for (let s = 0; s < seeds; s++) {
    const w = createWorld(1000 + s);
    for (const c of w.cities) c.brain = brain; // the four cities share the same school
    for (let y = 0; y < years; y++) {
      const k = (s * years + y) / (seeds * years);
      BRAIN.rate = 0.02 * (1 - k) + 0.002;
      BRAIN.gain = Number(arg('gain', String(FULL))) * Math.min(1, k * 4);
      for (let t = 0; t < T; t++) step(w, { present: () => false });
      console.log(
        `graine ${1000 + s}, an ${y + 1} : ${brain.steps.toLocaleString('fr-FR')} leçons, erreur ${brain.err.toFixed(4)}`,
      );
    }
  }
  if (brain.w.some((v) => !Number.isFinite(v))) throw new Error('Entraînement divergent');
  const file = new URL('../sim/brain-weights.ts', import.meta.url),
    l = brain.w.map((v) => Math.round(v * 1e4) / 1e4);
  fs.writeFileSync(
    file,
    `/** Pre-trained weights, written by \`npm run entrainer\` (${brain.steps} lessons). Do not edit by hand. */\nexport const PRETRAINED: number[] = [\n${Array.from({ length: Math.ceil(l.length / 20) }, (_, i) => `  ${l.slice(i * 20, i * 20 + 20).join(', ')},`).join('\n')}\n];\n`,
  );
  console.log(`${l.length} poids enregistrés`);
}
