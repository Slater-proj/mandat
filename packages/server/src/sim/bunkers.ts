/**
 * The coal yard of a power plant: it burns what lorries have brought, not what a register says. A road cut or a town
 * besieged leaves it a few days, then its chimneys go cold.
 */
import { FUNDS } from '@mandat/shared';
import { modeOf } from './works.ts';
import type { Building, World } from './world.ts';

/** Coal one yard holds, what a lorry tips, and what a plant at its usual pace burns in a day. */
export const BUNKER = 64,
  TIP = 8,
  BURN = 20;
/** Coal in the yard. A plant that has just opened, or comes from an older game, has a full one. */
export const coalOf = (b: Building) => b.fuel ?? BUNKER;
export const burns = (b: Building) => b.type === 'coal' && !b.dead && b.road >= 0;
/** Nothing left to burn. */
export const cold = (b: Building) => b.type === 'coal' && coalOf(b) <= 0;
export function stoke(b: Building, n: number) {
  b.fuel = Math.min(BUNKER, coalOf(b) + n);
}
/** What it burns in a day, at the pace it is run. */
export const appetite = (b: Building) => BURN * FUNDS[b.fund].effect * Math.max(1, modeOf(b).effect ?? 1);
/** One hour of fire. Says so when the yard has just run empty. */
export function burnHourly(w: World) {
  for (const b of w.buildings.values()) {
    if (b.type !== 'coal' || !b.on || b.dead) continue;
    const had = coalOf(b);
    if (had <= 0) continue;
    b.fuel = Math.max(0, had - appetite(b) / 24);
    if (b.fuel <= 0)
      w.say(b.city, 'city', `Plus de charbon à la centrale de ${w.cities[b.city].name} : ses fourneaux s’éteignent`, {
        x: b.x,
        y: b.y,
      });
  }
}
