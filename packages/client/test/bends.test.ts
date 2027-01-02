import { CELLS, idx, trace } from '@mandat/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { S } = await import('../src/state.ts');
const { bend, covered, length, paved, stretches, survey, ways } = await import('../src/view/bends.ts');

const lay = (l: number[], level = 1) => {
  for (const i of l) S.road[i] = level;
  survey();
};
beforeEach(() => {
  S.road.fill(0);
  S.span.fill(0);
  S.at.fill(0);
  S.h.fill(9);
});

describe('le dessin des routes', () => {
  it('une diagonale en escalier devient une ligne droite', () => {
    const l = trace('line', 40, 40, 60, 60);
    lay(l);
    const side: number[] = [];
    for (let d = 6; d < l.length - 7; d += 0.1) {
      const q = bend(l, d);
      side.push(q.x - q.z);
      expect(Math.abs(q.x - q.z)).toBeLessThan(0.6);
    }
    // Half a metre of play over a hundred: nobody sees it.
    expect(Math.max(...side) - Math.min(...side)).toBeLessThan(0.09);
  });
  it('passe droit au milieu des cases et tourne sans jamais quitter la sienne en ville', () => {
    const l = trace('corner', 40, 40, 50, 48);
    lay(l);
    S.at[idx(49, 41)] = 7;
    survey();
    expect(bend(l, 3)).toMatchObject({ x: 43.5, z: 40.5, dx: 1, dz: 0 });
    const q = bend(l, 10);
    expect(Math.hypot(q.x - 50.5, q.z - 40.5)).toBeLessThan(0.45);
    // The road is continuous: no jump, no sudden turn.
    let was = bend(l, 0);
    for (let d = 0.1; d < length(l); d += 0.1) {
      const now = bend(l, d);
      expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(0.2);
      expect(now.dx * was.dx + now.dz * was.dz).toBeGreaterThan(0.9);
      was = now;
    }
  });
  it('qui tourne à un carrefour ne mord pas sur le trottoir, même quand la rue fait un escalier plus loin', () => {
    // The arm to the east goes on in steps: the wide bend of the steps must not reach the crossroads.
    lay([...trace('line', 30, 40, 40, 40), ...trace('line', 40, 30, 40, 50)]);
    for (let k = 0; k < 6; k++) lay([idx(41 + k, 40 + k), idx(42 + k, 40 + k)]);
    let least = 9;
    for (const p of [
      [idx(40, 32), idx(40, 40), idx(30, 40)],
      [idx(30, 40), idx(40, 40), idx(40, 48)],
      [idx(40, 48), idx(40, 40), idx(41, 40), idx(41, 41), idx(42, 41)],
      [idx(42, 41), idx(41, 41), idx(41, 40), idx(40, 40), idx(40, 32)],
    ])
      for (let d = 0; d < length(p); d += 0.02) {
        // The outside of a bicycle in its lane, on the right.
        const q = bend(p, d, false, true),
          [x, z] = [Math.abs(q.x - q.dz * 0.2 - 40.5), Math.abs(q.z + q.dx * 0.2 - 40.5)];
        if (x < 0.5 && z < 0.5) least = Math.min(least, 0.336 - Math.min(x, z));
      }
    // Its wheels stay on the tarmac: the corner of the pavement stands at 0.336 on both sides.
    expect(least).toBeGreaterThan(0.02);
  });
  it('découpe le réseau entre ses carrefours, une seule fois, boucles comprises', () => {
    lay([...trace('line', 30, 30, 40, 30), ...trace('line', 35, 25, 35, 35)]);
    const all: number[] = [];
    for (let i = 0; i < CELLS; i++) if (S.road[i]) all.push(i);
    expect(stretches(all, ways)).toHaveLength(4);
    S.road.fill(0);
    lay([...trace('corner', 30, 30, 36, 36), ...trace('corner', 36, 36, 30, 30)]);
    const ring = all.filter((i) => S.road[i]);
    for (let i = 0; i < CELLS; i++) if (S.road[i] && !ring.includes(i)) ring.push(i);
    const l = stretches(ring, ways);
    expect(l).toHaveLength(1);
    expect(l[0][0]).toBe(l[0].at(-1));
  });
  it('monte sur un viaduc et en redescend sans marche', () => {
    lay([idx(30, 30), idx(42, 30)]);
    [1, 2, 3, 4, 4, 4, 4, 4, 3, 2, 1].forEach((v, k) => {
      S.span[idx(31 + k, 30)] = v;
    });
    survey();
    const p = [idx(30, 30), CELLS + idx(31, 30), CELLS + idx(41, 30), idx(42, 30)];
    expect(length(p)).toBe(12);
    expect(bend(p, 0).up).toBeLessThan(0.05);
    expect(bend(p, 6).up).toBeGreaterThan(0.6);
    for (let d = 0.1; d < 12; d += 0.1) expect(Math.abs(bend(p, d).up - bend(p, d - 0.1).up)).toBeLessThan(0.03);
    expect(covered.some((v) => v > 0)).toBe(false);
  });
  it('un virage garde sa largeur : ni cassure, ni ondulation, en ville comme en rase campagne', () => {
    for (const town of [true, false]) {
      S.road.fill(0);
      S.at.fill(0);
      const l = [...trace('corner', 40, 40, 60, 52), ...trace('corner', 60, 52, 80, 70).slice(1)];
      if (town) for (const i of l) S.at[i + 1] = 7;
      lay(l);
      const at = (d: number) => {
        const [a, b] = [bend(l, d - 0.04), bend(l, d + 0.04)];
        return Math.atan2(b.z - a.z, b.x - a.x);
      };
      let was = at(2);
      for (let d = 2.05; d < l.length - 3; d += 0.05) {
        const now = at(d),
          a = bend(l, d - 0.05),
          b = bend(l, d),
          run = Math.hypot(b.x - a.x, b.z - a.z),
          turn = Math.abs(Math.atan2(Math.sin(now - was), Math.cos(now - was)));
        // Radius of the turn: always wider than half of the street, or its inner kerb would fold.
        if (turn > 0.01) expect(run / turn).toBeGreaterThan(0.3);
        was = now;
      }
    }
  });
  it('un trottoir ne s’interrompt pas pour quelques terrains vides', () => {
    const l = trace('line', 40, 40, 60, 40);
    S.at[idx(44, 41)] = S.at[idx(50, 41)] = 7;
    lay(l);
    for (let x = 43; x <= 51; x++) expect(paved[idx(x, 40)]).toBe(1);
    expect(paved[idx(58, 40)]).toBe(0);
  });
});
it('un point redemandé est le même tant que les rues ne changent pas, et suit quand elles changent', () => {
  const l = trace('line', 40, 40, 52, 40),
    a = bend(l, 5.3, false, true);
  lay(l);
  const b = bend(l, 5.3, false, true);
  expect(bend(l, 5.3, false, true)).toBe(b);
  for (let k = 0; k < 40; k++) bend(l, k / 7, false, true);
  expect(bend(l, 5.3, false, true)).toEqual(b);
  expect(bend(l, 5.3, true)).not.toBe(b);
  survey();
  expect(bend(l, 5.3, false, true)).not.toBe(b);
  expect(a).toBeDefined();
});
