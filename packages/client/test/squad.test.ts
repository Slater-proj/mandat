import { describe, expect, it } from 'vitest';
import { drill, duck, muster, type Squad, stance, strong, type Unit, volley } from '../src/view/squad.ts';

const seeded =
  (s = 11) =>
  () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
const at = (o: Partial<Unit> = {}): Unit => ({ x: 5, z: 5, a: 0, h: 100, s: 0, ...o });
const up = (q: Squad) => q.men.filter((m) => m.state === 'up').length;
/** `n` seconds of drill. */
const play = (q: Squad, u: Unit | null, n: number, from = 0, rnd = seeded()) => {
  for (let i = 0; i < n * 30; i++) drill(q, u, 5, from + i / 30, 1 / 30, 1, rnd);
};

describe('une escouade, soldat par soldat', () => {
  it('le nombre d’hommes debout suit la force envoyée par le serveur', () => {
    expect([100, 81, 80, 41, 3, 0].map((h) => strong(h, 5))).toEqual([5, 5, 4, 2, 1, 0]);
  });
  it('un blessé tombe, un camarade le tire vers l’arrière, puis il est évacué', () => {
    const q = muster(at(), 5, () => 0.9);
    play(q, at(), 1);
    play(q, at({ h: 80 }), 1, 1);
    expect(up(q)).toBe(4);
    const w = q.men.find((m) => m.state !== 'up')!;
    expect(w.state).toBe('down');
    const z = w.z;
    play(q, at({ h: 80 }), 5, 2);
    expect(w.state).toBe('hauled');
    expect(w.z).toBeLessThan(z);
    play(q, at({ h: 80 }), 6, 7);
    expect(q.men).toHaveLength(4);
  });
  it('sous un feu nourri, personne ne se lève pour secourir', () => {
    const q = muster(at(), 5, () => 0.9);
    play(q, at({ h: 80, s: 2 }), 8);
    expect(q.men.some((m) => m.state === 'down')).toBe(true);
    const m = q.men.find((k) => k.state === 'up')!;
    expect(stance(m, at({ s: 2 }), q, 8, 1, false).lay).toBeGreaterThan(1);
  });
  it('les renforts reprennent la place laissée vide', () => {
    const q = muster(at({ h: 40 }), 5, seeded());
    play(q, at(), 3);
    expect(up(q)).toBe(5);
    expect(new Set(q.men.map((m) => `${m.ox}/${m.oz}`)).size).toBe(5);
  });
  it('marche en formation, se jette à terre près d’un obus, vise ce qu’elle attaque', () => {
    const q = muster(at(), 5, seeded());
    for (let i = 0; i < 90; i++) drill(q, at({ z: 5 + i / 90 }), 5, i / 30, 1 / 30, 1, seeded());
    for (const m of q.men) expect(Math.hypot(m.x - 5, m.z - 6)).toBeLessThan(0.45);
    duck(q, 5, 6.3, 0.9, 3);
    expect(q.men.some((m) => m.dive > 3)).toBe(true);
    expect(stance(q.men.find((m) => m.dive > 3)!, at(), q, 3.1, 1, false).lay).toBeGreaterThan(1);
    volley(q, 9, 6, 6);
    for (let i = 0; i < 45; i++) drill(q, at({ z: 6 }), 5, 6 + i / 30, 1 / 30, 1, seeded());
    for (const m of q.men) expect(Math.sin(m.a)).toBeGreaterThan(0.95);
  });
  it('une unité détruite laisse ses morts, puis plus rien', () => {
    const q = muster(at(), 5, seeded());
    play(q, null, 2);
    expect(up(q)).toBe(0);
    play(q, null, 27, 2);
    expect(q.men).toHaveLength(0);
  });
  it('les hommes contournent un mur sans jamais y entrer et retrouvent leur place', () => {
    const wall = (x: number, z: number) => x > 4.6 && x < 5.4 && z > 5.6 && z < 5.75,
      q = muster(at({ z: 5.2 }), 5, seeded());
    for (let i = 0; i < 30 * 14; i++) {
      const u = at({ z: Math.min(6.4, 5.2 + i / 200) });
      drill(q, u, 5, i / 30, 1 / 30, 1, seeded(), wall);
      for (const m of q.men) expect(wall(m.x, m.z), `pas ${i}`).toBe(false);
    }
    for (const m of q.men) expect(m.z).toBeGreaterThan(5.75);
  });
});
