/** Hunters at work: they walk up to a real herd against its flight, wait, aim, fire once in a while, their dog beside them. */
import { type Animal, idx, inMap, WATER } from '@mandat/shared';
import { S } from '../state.ts';
import { GAIT, stroll } from './gaits.ts';
import type { Life } from './life.ts';
import type { Figure } from './seaside.ts';
import type { View } from './view.ts';

/** Rank of hunting among the activities sent with the crowd (see sendCrowd in game.ts). */
export const HUNTING = 12;
const GAME: Animal[] = ['deer', 'boar', 'rabbit', 'goose'],
  /** How far from home a hunter walks. */
  RANGE = 40;
const h1 = (n: number) => {
  const x = Math.sin(n * 53.3 + 19.1) * 43758.5453;
  return x - Math.floor(x);
};
/** Draws the hunters who found game; returns who they are, so that nobody appears twice. */
export function chase(v: View, o: Life, figure: Figure, startle: (x: number, z: number) => void): Set<number> {
  const out = new Set<number>(),
    big = Math.max(1, Math.min(1.7, v.zoom / 13));
  let flash = 0,
    guns = 0;
  for (let i = 0; i < S.crowd.length; i += 3) {
    if (S.crowd[i + 2] !== HUNTING) continue;
    const id = S.crowd[i],
      b = S.buildings.get(S.crowd[i + 1]);
    if (!b || S.trips.has(id) || id === v.pilot.who) continue;
    let herd: (typeof S.wild.herds)[number] | undefined,
      far = RANGE;
    for (const h of S.wild.herds) {
      const d = Math.hypot(h.x - b.x, h.y - b.y);
      if (GAME.includes(h.k) && h.s === 0 && d < far) {
        far = d;
        herd = h;
      }
    }
    if (!herd) continue;
    out.add(id);
    if (Math.abs(herd.x - v.target.x) + Math.abs(herd.y - v.target.z) > v.zoom * 1.7 + 6) continue;
    // Downwind of the herd, a little closer each time, never in the middle of it.
    const side = h1(id) * 6.283,
      p = stroll(id, v.lived, 19 + h1(id + 2) * 8, 0.9, 0.7, 0.1),
      x = herd.x + Math.sin(side) * 4.1 + p.x,
      z = herd.y + Math.cos(side) * 4.1 + p.z;
    if (!inMap(Math.floor(x), Math.floor(z)) || S.h[idx(Math.floor(x), Math.floor(z))] < WATER) continue;
    const aim = Math.atan2(herd.x - x, herd.y - z),
      y = v.yAt(x, z) + 0.01,
      turn = v.lived / 37 + h1(id + 7),
      shot = !p.on && turn % 1 < 0.006;
    figure(id, x, y, z, p.on ? p.a : aim, p.on && v.beat ? GAIT.walk : GAIT.stand, big, 0);
    o.put('rifle', guns++, x, y, z, p.on ? p.a : aim, big);
    o.zoo.leads.push(x + 0.13 * big, z + 0.1 * big, p.on ? p.a : aim, id, big);
    if (shot && v.beat) {
      o.put('muzzle', flash++, x + Math.sin(aim) * 0.16 * big, y + 0.15 * big, z + Math.cos(aim) * 0.16 * big, 0, 1);
      startle(x, z);
      startle(herd.x, herd.y);
    }
  }
  o.done('rifle', guns);
  o.done('muzzle', flash);
  return out;
}
