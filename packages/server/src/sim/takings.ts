/** What a site brought in yesterday, line by line: stations, ports, airports, and the satellites of a space centre. */
import { LINE_KINDS, MISSIONS, type MissionId, orbitPay, type TakingDTO } from '@mandat/shared';
import { stops } from './transport.ts';
import type { Building, City, World } from './world.ts';

/** Income of a day from what the city has in the sky. Without a centre to speak to them, satellites sell half as much. */
export function skyTrade(w: World, c: City): [MissionId, number][] {
  const k = w.of(c.id, 'spaceport').some((b) => b.on) ? 1 : 0.5;
  return c.orbit.done.flatMap((m) => (orbitPay(m) ? [[m, Math.round(orbitPay(m) * k)] as [MissionId, number]] : []));
}
export const skyIncome = (w: World, c: City) => skyTrade(w, c).reduce((s, [, v]) => s + v, 0);

export function takingsOf(w: World, b: Building): TakingDTO[] {
  if (b.type === 'spaceport') return skyTrade(w, w.cities[b.city]).map(([m, v]) => ({ name: MISSIONS[m].name, v }));
  const out: TakingDTO[] = [];
  for (const l of w.lines) {
    if (l.id.includes('#') || !stops(l).includes(b.id)) continue;
    // Both towns share what a line between them brings in.
    const v = l.b >= 0 && l.b !== l.a ? l.cash / 2 : l.cash,
      other = l.b >= 0 && l.b !== l.a ? w.cities[l.a === b.city ? l.b : l.a]?.name : '';
    if (v > 0)
      out.push({ name: other ? `${LINE_KINDS[l.k].name} vers ${other}` : LINE_KINDS[l.k].name, v: Math.round(v) });
  }
  return out.sort((p, q) => q.v - p.v).slice(0, 8);
}
