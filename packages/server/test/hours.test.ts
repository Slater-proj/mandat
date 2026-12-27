import { hoursOf, isOpen, opensIn, type Place, restOf, SHOPS, tradeOf } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { step } from '../src/sim/engine.ts';
import { run, withPlayer } from './helpers.ts';

/** A shop of this trade. */
const shop = (name: string): Place => {
  for (let lv = 1; lv <= 3; lv++)
    for (let g = 0; g < 4000; g++) if (tradeOf('com', lv, g)?.name === name) return { type: 'com', lv, g };
  throw new Error(name);
};
describe('heures d’ouverture', () => {
  it('chaque commerce a des heures qui se tiennent, un jour de semaine', () => {
    for (const l of SHOPS)
      for (const t of l) {
        const h = hoursOf(shop(t.name), 0);
        if (t.name === 'Hôtel') expect(h).toBeUndefined();
        else {
          expect(h![1] - h![0], t.name).toBeGreaterThanOrEqual(6);
          expect(h![1], t.name).toBeLessThanOrEqual(24);
        }
      }
  });
  it('le pain à l’aube, la banque en semaine seulement, le jazz le soir', () => {
    expect(isOpen(shop('Boulangerie'), 7, 2)).toBe(true);
    expect(isOpen(shop('Banque'), 7, 0)).toBe(false);
    expect(isOpen(shop('Banque'), 11, 0)).toBe(true);
    expect(isOpen(shop('Banque'), 11, 1)).toBe(false);
    expect(isOpen(shop('Club de jazz'), 12, 0)).toBe(false);
    expect(isOpen(shop('Club de jazz'), 21, 2)).toBe(true);
  });
  it('dit quand on rouvre, même après un week-end', () => {
    // Day 4 is the last working day of the week.
    expect(opensIn(shop('Banque'), 19, 4)).toBeCloseTo(24 * 3 + 8.5 - 19);
    expect(opensIn({ type: 'clinic', lv: 1, g: 0 }, 3, 0)).toBe(-1);
  });
  it('personne ne fait ses courses devant un rideau baissé, et les bureaux sont vides le week-end', () => {
    const { w } = withPlayer(42);
    run(w, 26);
    let bought = 0,
      worked = 0;
    const late: string[] = [],
      sunday: string[] = [];
    for (let t = 0; t < 144 * 8; t++) {
      step(w, { present: () => false });
      if (w.tick % 6) continue;
      const rest = restOf(w.day, false);
      if (w.cities.some((c) => c.fete)) continue;
      for (const a of w.agents.values()) {
        const b = w.buildings.get(a.at);
        // Whoever is still on the way has not pushed the door yet.
        if (b?.type !== 'com' || w.onTheWay(a.id)) continue;
        const h = hoursOf(b, rest);
        if (a.act === 'shop') {
          bought++;
          // Half an hour to pay and go home.
          if (h === null || (h && w.cal.hour > 0.6 && (w.cal.hour > h[1] + 0.6 || w.cal.hour < h[0] - 0.6)))
            late.push(`${tradeOf('com', b.lv, b.g)?.name} ${w.cal.hour.toFixed(1)} ${rest}`);
        }
        if (a.act === 'work' && a.job === b.id) {
          worked++;
          // At midnight sharp, those of the evening before are putting their coat on.
          if (h === null && a.shift !== 'night' && w.cal.hour > 0.2)
            sunday.push(`${a.title} ${w.day} ${w.cal.hour.toFixed(1)}`);
        }
      }
    }
    expect(bought).toBeGreaterThan(100);
    expect(worked).toBeGreaterThan(100);
    expect(late).toEqual([]);
    expect(sunday).toEqual([]);
  }, 60000);
});
