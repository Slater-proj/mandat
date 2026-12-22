/**
 * The director paces the drama. It never decides what happens, only how likely trouble is: after a disaster the region
 * gets time to breathe, after a long calm the odds slowly rise. Small towns are spared, large ones can take more.
 */
import { clamp } from './rng.ts';
import type { World } from './world.ts';

export function directorDaily(w: World) {
  const from = w.tick - 144;
  let shock = 0;
  for (let i = w.news.length - 1; i >= 0 && w.news[i].tick > from; i--) {
    const n = w.news[i];
    if (n.big && ['weather', 'crime', 'war', 'city'].includes(n.kind)) shock += n.kind === 'war' ? 22 : 9;
  }
  w.tension = clamp(w.tension * 0.93 + shock);
}
/** Multiplier applied to random trouble: 0.3 in the aftermath of a crisis, up to 1.7 after a long quiet spell. */
export const pace = (w: World) => clamp(1.7 - w.tension / 30, 0.3, 1.7) * clamp(w.agents.size / 900, 0.4, 1);
