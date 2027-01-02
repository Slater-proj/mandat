/**
 * Prototypes: past the great discoveries, each new one can be shown in the street, once. Its shape comes from its rank
 * alone, so there is always something in a town that nobody has seen before.
 */
import { FIELD_KEYS, type Field, farId, techOf } from './evolve.ts';

/** What a prototype shows, folded into the `look` of its building. 0: nothing yet. */
export const packProto = (f: Field, n: number) => 1 + n * FIELD_KEYS.length + FIELD_KEYS.indexOf(f);
export function protoOf(look: number): { f: Field; n: number } {
  const v = Math.max(0, look - 1);
  return { f: FIELD_KEYS[v % FIELD_KEYS.length], n: Math.floor(v / FIELD_KEYS.length) };
}
export function protoName(look: number): string {
  const { f, n } = protoOf(look);
  return techOf(farId(f, n))!.name;
}
/** Newest discovery that no prototype of the town shows yet, 0 when all of them are out. */
export function nextProto(done: readonly string[], shown: readonly number[]): number {
  for (let i = done.length - 1; i >= 0; i--) {
    const m = /^x:(\w+):(\d+)$/.exec(done[i]);
    if (!m) continue;
    const look = packProto(m[1] as Field, +m[2]);
    if (!shown.includes(look)) return look;
  }
  return 0;
}
