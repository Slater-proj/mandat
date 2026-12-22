import { describe, expect, it } from 'vitest';
import { run, withPlayer, YEAR } from './helpers.ts';

describe('criminalité', () => {
  it('fait naître des bandes, des rixes et une mafia, sans noyer la ville', () => {
    const { w } = withPlayer(7);
    run(w, YEAR * 6);
    expect(w.cities.some((c) => c.gangs.length > 0)).toBe(true);
    expect(w.freshNews.some((n) => n.text.startsWith('Rixe'))).toBe(true);
    expect(Math.max(...w.cities.map((c) => c.mafia.power))).toBeGreaterThan(10);
    for (const c of w.cities) expect(c.crime, c.name).toBeLessThan(60);
    for (const c of w.cities)
      for (const g of c.gangs) for (const id of g.members) expect(w.agents.get(id)?.gang).toBe(g.id);
  });
});
