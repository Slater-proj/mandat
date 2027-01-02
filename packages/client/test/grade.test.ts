import { describe, expect, it } from 'vitest';
import { grade } from '../src/view/grade.ts';

const S = 24,
  W = 3,
  at = (x: number, y: number) => y * S + x,
  co = (x: number, y: number) => y * (S + 1) + x,
  zero = () => new Uint16Array(S * S);
/** Bumpy hill, deliberately irregular. */
const hill = () => {
  const h = new Uint8Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) h[at(x, y)] = Math.round(5 + 2 * Math.sin(x * 0.9) + 1.5 * Math.cos(y * 1.3));
  return h;
};

describe('terrassement', () => {
  it('une route droite est plate en travers et régulière en long', () => {
    const h = hill(),
      road = zero();
    for (let x = 0; x < S; x++) road[at(x, 10)] = 1;
    const g = grade(h, road, zero(), S, W).ground;
    for (let x = 0; x <= S; x++) expect(Math.abs(g[co(x, 10)] - g[co(x, 11)])).toBeLessThan(1e-4);
    let worst = 0,
      rough = 0;
    for (let x = 1; x < S; x++) {
      worst = Math.max(worst, Math.abs(g[co(x + 1, 10)] - g[co(x, 10)]));
      rough = Math.max(rough, Math.abs(g[co(x + 1, 10)] - 2 * g[co(x, 10)] + g[co(x - 1, 10)]));
    }
    expect(worst).toBeLessThan(0.4);
    expect(rough).toBeLessThan(0.15);
  });
  it('un bâtiment repose sur une plateforme au niveau de sa rue', () => {
    const h = hill(),
      road = zero(),
      b = zero();
    for (let x = 0; x < S; x++) road[at(x, 10)] = 1;
    for (const [x, y] of [
      [8, 11],
      [9, 11],
      [8, 12],
      [9, 12],
    ])
      b[at(x, y)] = 7;
    const g = grade(h, road, b, S, W).ground,
      l = [8, 9, 10].flatMap((x) => [12, 13].map((y) => g[co(x, y)]));
    expect(Math.max(...l) - Math.min(...l)).toBeLessThan(1e-4);
    expect(Math.abs(l[0] - g[co(9, 11)])).toBeLessThan(0.3);
  });
  it('entre deux rues, la parcelle suit celle de son portail et la terre ne perce jamais son sol', () => {
    // A slope with a street above and a street below: the front is the lower one, which runs further.
    const h = new Uint8Array(S * S),
      road = zero(),
      b = zero();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[at(x, y)] = 20 - y;
    for (let x = 0; x < S; x++) {
      road[at(x, 13)] = 1;
      if (x < 9) road[at(x, 10)] = 1;
    }
    for (const [x, y] of [
      [8, 11],
      [9, 11],
      [8, 12],
      [9, 12],
    ])
      b[at(x, y)] = 7;
    const { ground, deck, pads } = grade(h, road, b, S, W),
      floor = pads[at(8, 12)];
    for (const x of [8, 9, 10]) expect(Math.abs(floor - deck[co(x, 13)])).toBeLessThan(0.12);
    for (const x of [8, 9, 10]) for (const y of [11, 12, 13]) expect(ground[co(x, y)]).toBeLessThanOrEqual(floor);
    // The street above keeps its level, and a wall holds it.
    expect(deck[co(8, 11)]).toBeGreaterThan(floor + 0.5);
    expect(pads[at(8, 13)]).toBeNaN();
  });
  it('un pont franchit l’eau sans soulever le fond, et la nature lointaine ne bouge pas', () => {
    const h = new Uint8Array(S * S).fill(5),
      road = zero();
    for (let y = 0; y < S; y++) for (let x = 10; x < 14; x++) h[at(x, y)] = 1;
    for (let x = 0; x < S; x++) road[at(x, 10)] = 1;
    const { ground, deck } = grade(h, road, zero(), S, W),
      bare = grade(h, zero(), zero(), S, W).ground;
    expect(deck[co(12, 10)]).toBeGreaterThan(W);
    expect(ground[co(12, 10)]).toBeLessThan(W);
    for (let x = 0; x <= S; x++) expect(ground[co(x, 22)]).toBeCloseTo(bare[co(x, 22)], 5);
  });
  it('un port est au ras de l’eau : sa rue descend jusqu’à lui et son quai tombe à pic', () => {
    const h = new Uint8Array(S * S).fill(W + 3),
      road = zero(),
      b = zero();
    for (let y = 0; y < S; y++) for (let x = 14; x < S; x++) h[at(x, y)] = W - 2;
    for (let y = 0; y < S; y++) road[at(7, y)] = 1;
    for (let y = 8; y < 14; y++)
      for (let x = 8; x < 14; x++) {
        b[at(x, y)] = 5;
        h[at(x, y)] = W;
      }
    const { ground, pads } = grade(h, road, b, S, W, [], new Set([5]));
    expect(pads[at(10, 10)]).toBe(W);
    // Its gate opens on the street, at the same level.
    for (let y = 9; y < 14; y++) expect(ground[co(8, y)]).toBeCloseTo(W, 1);
    // Further along, the street climbs back without a step.
    for (let y = 1; y < S; y++) expect(Math.abs(ground[co(7, y)] - ground[co(7, y - 1)])).toBeLessThan(0.8);
    expect(ground[co(7, 1)]).toBeGreaterThan(W + 0.8);
    // The bottom starts at the foot of the wall: no beach under the ships.
    for (let y = 9; y < 14; y++) expect(ground[co(14, y)]).toBe(W - 2);
  });
});
