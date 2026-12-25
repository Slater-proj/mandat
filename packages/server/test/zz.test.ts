import { it } from 'vitest';
import { step } from '../src/sim/engine.ts';
import { igniteTree } from '../src/sim/fire.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const diff = (a: string, b: string) => {
  const x = JSON.parse(a),
    y = JSON.parse(b);
  const out: string[] = [];
  const go = (p: string, u: any, v: any) => {
    if (out.length > 12) return;
    if (u && v && typeof u === 'object' && typeof v === 'object') {
      for (const k of new Set([...Object.keys(u), ...Object.keys(v)])) go(`${p}.${k}`, u[k], v[k]);
    } else if (u !== v) out.push(`${p}: ${String(u).slice(0, 40)} / ${String(v).slice(0, 40)}`);
  };
  go('', x, y);
  return out;
};
it('probe', () => {
  const { w } = withPlayer(42);
  run(w, 20);
  for (const fire of [false, true]) {
    if (fire) {
      w.dry = 90;
      let n = 0;
      for (let i = 3000; i < w.tree.length && n < 40; i += 97) if (igniteTree(w, i)) n++;
      for (let i = 0; i < 12; i++) step(w, { present: () => false });
    }
    const q: World = deserialize(serialize(w));
    console.log('PROBE start', fire, serialize(q) === serialize(w), w.flames.size);
    for (let t = 1; t <= 288; t++) {
      step(w, { present: () => false });
      step(q, { present: () => false });
      if (w.rng.state !== q.rng.state || t === 288) {
        console.log(
          'PROBE',
          fire,
          'tick',
          t,
          w.tick % 144,
          w.rng.state === q.rng.state,
          diff(serialize(w), serialize(q)).join('\n'),
        );
        break;
      }
    }
  }
}, 600000);
