import {
  type BuildingDTO,
  bodyOfTruck,
  GUEST,
  haulerOf,
  isLorry,
  isTruck,
  lorryOf,
  PHASES,
  truckOf,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { hidden } from '../src/view/grown.ts';
import { bare, busy, inWorks, progress, step, steps } from '../src/view/rise.ts';

const house = (site: Partial<NonNullable<BuildingDTO['site']>> | undefined, more: Partial<BuildingDTO> = {}) =>
  ({
    id: 1,
    type: 'res',
    lv: 2,
    f: 4,
    st: 1,
    till: 500,
    long: 100,
    ...more,
    ...(site && {
      site: { k: 'new', p: 0, at: 100, rate: 0.01, phase: 0, wait: '', miss: '', firm: 0, crew: 3, pile: {}, ...site },
    }),
  }) as BuildingDTO;
describe('un chantier vu du client', () => {
  it('ne porte ni pelouse, ni arbre, ni lignes de terrain avant la fin', () => {
    /** One flat triangle at height `y`. */
    const mesh = { p: [] as number[], n: [] as number[], c: [] as number[], g: [] as number[], w: [] as number[] },
      flat = (y: number, c: number[], glow = 0, kind = 0) => {
        mesh.p.push(0, y, 0, 0, y, 1, 1, y, 0);
        for (let i = 0; i < 3; i++) {
          mesh.n.push(0, 1, 0);
          mesh.c.push(...c);
          mesh.g.push(glow);
          mesh.w.push(0, 0, kind);
        }
      };
    flat(0.02, [0.5, 0.5, 0.5]);
    flat(0.05, [0.2, 0.5, 0.1], -9);
    flat(0.3, [0.2, 0.5, 0.1], -10, -0.3);
    flat(0.05, [0.1, 0.4, 0.08]);
    flat(0.06, [1, 1, 1]);
    flat(0.9, [1, 1, 1]);
    bare(mesh, 0);
    expect(mesh.g).toHaveLength(15);
    for (const l of [mesh.p, mesh.n, mesh.c, mesh.w]) expect(l).toHaveLength(45);
    const tone = [0, 1, 2, 3, 4].map((i) => mesh.c[i * 9]);
    expect(tone[0]).toBe(0.5);
    // Lawn, pitch and lines are earth; the white roof stays white.
    expect(new Set(tone.slice(1, 4)).size).toBe(1);
    expect(tone[1]).toBeLessThan(0.3);
    expect(tone[4]).toBe(1);
    expect(mesh.g.every((g) => g === 0)).toBe(true);
  });
  it('un trou dans un toit évite les lucarnes et les cheminées', () => {
    const chimney = [0.5, 0.1, 0.5];
    expect(hidden(chimney, 0, 3, [0.5, 0, 0.45], [0, 1, 0], 0.1)).toBe(true);
    expect(hidden(chimney, 0, 3, [0.5, 0, 0.2], [0, 1, 0], 0.1)).toBe(false);
    // What is flush with the roof hides nothing.
    expect(hidden([0.5, 0.004, 0.5], 0, 3, [0.5, 0, 0.45], [0, 1, 0], 0.1)).toBe(false);
  });
  it('avance au rythme du serveur et s’arrête quand il s’arrête', () => {
    expect(progress(house({}), 110)).toBeCloseTo(0.1);
    expect(progress(house({ p: 0.4, rate: 0, wait: 'mat' }), 9000)).toBe(0.4);
    // Without news, nobody guesses beyond a few hours.
    expect(progress(house({ p: 0.4 }), 9000)).toBeLessThan(0.75);
    expect(busy(house({}))).toBe(true);
    expect(busy(house({ rate: 0, wait: 'night' }))).toBe(false);
  });
  it('monte étage par étage, sans jamais redescendre, et finit sous l’échafaudage', () => {
    let last = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      const s = step(house({ p, rate: 0, phase: Math.min(4, Math.floor(p * PHASES.length)) as 0 }), 100);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
    expect(last).toBe(steps(house({})) - 1);
    expect(step(house({ p: 0.1, phase: 0 }), 100)).toBe(0);
  });
  it('une surélévation part des étages qui sont déjà là, une rénovation du bâtiment entier', () => {
    expect(step(house({ k: 'raise', phase: 1 }, { st: 0 }), 100)).toBeGreaterThan(0);
    const b = house({ k: 'mend', phase: 4 }, { st: 0, till: 0 });
    expect(inWorks(b)).toBe(true);
    expect(step(b, 100)).toBe(steps(b) - 1);
  });
  it('les camions des chantiers ne se confondent pas avec ceux des transporteurs', () => {
    for (const i of [truckOf(1, 0), truckOf(40, 19), truckOf(GUEST + 3, 59)]) {
      expect(isLorry(i) && isTruck(i)).toBe(true);
      expect(haulerOf(i)).toBeGreaterThan(1e5);
    }
    expect(isTruck(lorryOf(900, 7))).toBe(false);
    expect(bodyOfTruck(truckOf(1, 1))).toBe('mixer');
  });
});
