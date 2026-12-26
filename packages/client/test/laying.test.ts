import { idx, trace } from '@mandat/shared';
import * as T from 'three';
import { beforeEach, expect, it, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { S } = await import('../src/state.ts');
const { Ways } = await import('../src/view/ways.ts');

const flat = () => 0,
  fresh = () => new Ways(flat, flat, () => new T.MeshBasicMaterial()),
  lay = (l: number[], level: number) => {
    for (const i of l) S.road[i] = level;
  };
beforeEach(() => {
  S.road.fill(0);
  S.span.fill(0);
  S.at.fill(0);
  S.h.fill(9);
});

it('une rue retirée pendant que le réseau se dessine ne fait rien tomber', () => {
  // A town large enough for its drawing to last several pictures.
  for (let k = 20; k <= 100; k += 5) {
    lay(trace('line', 20, k, 100, k), 1);
    lay(trace('line', k, 20, k, 100), 1);
  }
  // Dead ends between houses: those have a pavement of their own.
  for (let x = 22; x <= 98; x += 5) {
    lay([idx(x, 100), idx(x, 101), idx(x, 102)], 1);
    for (const d of [-1, 1]) for (const y of [101, 102]) S.at[idx(x + d, y)] = 7;
  }
  const w = fresh();
  w.survey();
  const job = w.build([]);
  let slices = 1;
  expect(job.next().done).toBe(false);
  // Crossroads whose four arms are still there, and a stretch of plain street: gone before their turn comes.
  for (let y = 25; y <= 95; y += 5) for (let x = 25; x <= 95; x += 10) S.road[idx(x, y)] = 0;
  for (let x = 62; x <= 78; x++) S.road[idx(x, 100)] = 0;
  for (let x = 22; x <= 98; x += 5) S.road[idx(x, 102)] = 0;
  while (!job.next().done) slices++;
  expect(slices).toBeGreaterThan(1);
  for (const g of w.decks) {
    const p = g.attributes.position?.array ?? [];
    for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) throw new Error('a hole in the drawing');
  }
});
