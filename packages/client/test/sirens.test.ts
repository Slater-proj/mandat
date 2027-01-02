import { type CrewDTO, idx } from '@mandat/shared';
import { describe, expect, it, vi } from 'vitest';
import type { Run } from '../src/view/sirens.ts';

vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { S } = await import('../src/state.ts');
const { abroad, atWork, heed, LIFT, roll, rushing, STAY, SWING, urgent } = await import('../src/view/sirens.ts');

const crew = (o: Partial<CrewDTO> = {}): CrewDTO => ({
  i: 7,
  k: 'truck',
  x: 10,
  y: 10,
  b: 0,
  p: [idx(10, 10), idx(20, 10)],
  h: 3,
  o: 1,
  w: [1, 2],
  ...o,
});
/** Two streets side by side, joined at both ends when `loop`. */
function town(loop: boolean) {
  S.road.fill(0);
  for (let x = 10; x <= 24; x++) S.road[idx(x, 10)] = 1;
  if (!loop) return;
  for (let x = 16; x <= 22; x++) S.road[idx(x, 14)] = 1;
  for (let y = 10; y <= 14; y++) S.road[idx(16, y)] = S.road[idx(22, y)] = 1;
}
/** Ten cells of street take a truck this long with the siren on, and this long on the way home. */
const OUT = 13,
  BACK = 19;
const go = (all: Map<number, Run>, s: number) => {
  for (let t = 0; t < s; t += 0.1) roll(all, 0.1);
};
describe('véhicules de secours', () => {
  it('font tout le trajet, restent sur place et rentrent, même si la simulation a déjà fini', () => {
    const all = new Map<number, Run>();
    heed(all, [crew()]);
    go(all, 4);
    heed(all, []);
    const r = all.get(7)!;
    expect(rushing(r)).toBe(true);
    expect(r.e).toBeGreaterThan(2);
    go(all, OUT - 4);
    expect(atWork(all.get(7)!)).toBe(true);
    // Siren off, but still at the very place where it stopped: see `stance` in traffic.ts.
    expect(rushing(all.get(7)!)).toBe(false);
    expect(urgent(all.get(7)!)).toBe(true);
    go(all, STAY + 1);
    const back = all.get(7)!;
    expect(back.home).toBe(true);
    expect(back.p).toEqual([idx(20, 10), idx(10, 10)]);
    expect(back.t).toBe(3);
    go(all, BACK + SWING);
    expect(all.size).toBe(0);
  });
  it('le retour ne garde rien de l’aller : il part de là où il est, pas du garage', () => {
    const all = new Map<number, Run>();
    heed(all, [crew()]);
    // What the traffic writes down about the way out.
    Object.assign(all.get(7)!, {
      ends: { from: null, to: null },
      moves: { from: null },
      afar: { from: true, to: true },
    });
    go(all, OUT);
    heed(all, []);
    go(all, STAY + 1);
    const back = all.get(7)!;
    expect(back.home).toBe(true);
    expect([back.ends, back.moves, back.afar]).toEqual([undefined, undefined, undefined]);
  });
  it('repartent droit devant et font le tour du pâté de maisons', () => {
    town(true);
    const all = new Map<number, Run>();
    heed(all, [crew()]);
    go(all, OUT);
    const stood = all.get(7)!.L;
    heed(all, []);
    go(all, STAY - 0.5);
    for (let t = 0; t < 40 && !all.get(7)!.home; t++) roll(all, 0.1);
    const back = all.get(7)!;
    expect(stood).toBe(10);
    expect(back.swing).toBeUndefined();
    expect(back.p.slice(0, 2)).toEqual([idx(20, 10), idx(21, 10)]);
    expect(back.p[back.p.length - 1]).toBe(idx(10, 10));
    expect(new Set(back.p).size).toBe(back.p.length);
  });
  it('dans une impasse, tournent sur place en trois temps avant de rentrer', () => {
    town(false);
    const all = new Map<number, Run>();
    heed(all, [crew()]);
    go(all, OUT);
    heed(all, []);
    for (let t = 0; t < 200 && !all.get(7)!.home; t++) roll(all, 0.1);
    expect(all.get(7)!.swing).toBe(0);
    const { e } = all.get(7)!;
    go(all, SWING - 1);
    expect(all.get(7)!.e).toBe(e);
    go(all, 3);
    expect(all.get(7)!.swing).toBeUndefined();
    expect(all.get(7)!.e).toBeGreaterThan(e + 1);
    S.road.fill(0);
  });
  it('se rangent l’un derrière l’autre, à la première place libre', () => {
    const all = new Map<number, Run>();
    for (const i of [1, 2, 3])
      heed(
        all,
        [1, 2, 3].slice(0, i).map((i) => crew({ i })),
      );
    expect([1, 2, 3].map((i) => all.get(i)!.row)).toEqual([0, 1, 2]);
    all.delete(1);
    heed(
      all,
      [2, 3, 4].map((i) => crew({ i })),
    );
    expect(all.get(4)!.row).toBe(0);
  });
  it('l’ambulance ne repart qu’une fois le malade à bord', () => {
    const all = new Map<number, Run>();
    heed(all, [crew({ k: 'ambulance' })]);
    go(all, OUT);
    heed(all, [crew({ k: 'ambulance', r: 1, a: 42, p: [idx(20, 10), idx(10, 10)] })]);
    go(all, STAY - 1);
    expect(all.get(7)!.rider).toBe(42);
    expect(all.get(7)!.home).toBe(false);
    expect(all.get(7)!.lift).toBeGreaterThan(0);
    go(all, LIFT + 0.5);
    expect(all.get(7)!.home).toBe(true);
  });
  it('ne sortent pas plus nombreux que les v�hicules de la caserne : le suivant attend un retour', () => {
    S.buildings.set(3, { id: 3, type: 'fire', ext: 0 } as never);
    const all = new Map<number, Run>(),
      three = [1, 2, 3].map((i) => crew({ i }));
    heed(all, three);
    expect([...all.keys()]).toEqual([1, 2]);
    expect(abroad(all, 3)).toBe(2);
    all.delete(1);
    heed(all, three.slice(1));
    expect([...all.keys()]).toEqual([2, 3]);
    S.buildings.delete(3);
  });
  it('attendent sur place tant que le travail n’est pas fini', () => {
    const all = new Map<number, Run>();
    heed(all, [crew({ b: 1 })], true);
    go(all, 60);
    expect(atWork(all.get(7)!)).toBe(true);
    const p = [idx(20, 10), idx(20, 14), idx(10, 14)];
    heed(all, [crew({ r: 1, p })]);
    go(all, 0.3);
    expect(all.get(7)!.p).toEqual(p);
  });
});
