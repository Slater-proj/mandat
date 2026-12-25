/** Upkeep of the networks as a town keeps it. Apart from faults.ts: the world itself is built from it. */
import { CELLS, type MainsCare } from '@mandat/shared';

export interface Mains {
  care: MainsCare;
  /** 100 when everything is new. */
  state: number;
  /** Spent yesterday, and repairs not paid yet. */
  cost: number;
  due: number;
}
export const newMains = (): Mains => ({ care: 1, state: 100, cost: 0, due: 0 });
/** Worlds saved before pipes had an age: they are taken to be a little older than the street above. */
export function oldPipes(surf: string): string {
  const s = new Uint8Array(Buffer.from(surf, 'base64')),
    p = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) p[i] = s[i] <= 100 ? Math.min(60, s[i] + ((i * 37) % 20)) : 0;
  return Buffer.from(p).toString('base64');
}
