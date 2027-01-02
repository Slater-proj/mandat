import { type Airfield, airfieldOf, homeStands, onGround, rolling, standsOf, TAXI, vehicleAt } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { hangar, squadronDaily } from '../src/sim/squadron.ts';
import { refreshLines } from '../src/sim/transport.ts';
import type { World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

const ALL: [string, number][] = [
    ['airport', 12],
    ['airport', 8],
    ['airport', 5],
    ['intl', 18],
    ['intl', 12],
    ['intl', 7],
  ],
  /** Fuselage and wings as a cross of points, in the frame of the field. */
  hull = (f: Airfield, p: { x: number; z: number; a: number }) =>
    [
      [0, 0.5],
      [0, 0.25],
      [0, 0],
      [0, -0.25],
      [0, -0.5],
      [0.5, -0.15],
      [-0.5, -0.15],
      [0.25, 0],
      [-0.25, 0],
    ].map(([x, z]) => {
      const [s, c] = [Math.sin(p.a), Math.cos(p.a)];
      return [p.x + (x * c + z * s) * f.scale, p.z + (z * c - x * s) * f.scale];
    });
describe('aéroports', () => {
  it('un avion roule sans quitter le terrain, sans saut, sans toucher ceux qui sont garés', () => {
    for (const [type, n] of ALL) {
      const f = airfieldOf(type, n)!,
        stands = standsOf(f);
      for (const [i] of stands.entries())
        for (const side of [-1, 1]) {
          const parked = stands.flatMap((s, k) => (k === i ? [] : hull(f, { x: s.x, z: s.z, a: 0 })));
          let was = rolling(f, i, side, 0, 99);
          expect([was.x, was.z]).toEqual([0, f.runway]);
          for (let t = 0; t <= 2 * TAXI; t += 0.05) {
            const q = rolling(f, i, side, t, 2 * TAXI - t);
            expect(Math.hypot(q.x - was.x, q.z - was.z), `${type} ${n} saut à ${t}`).toBeLessThan(
              Math.max(0.6, f.scale * 0.32),
            );
            was = q;
            let near = 9,
              far = 0;
            for (const [x, z] of hull(f, q)) {
              far = Math.max(far, Math.abs(x), Math.abs(z));
              for (const [X, Z] of parked) near = Math.min(near, Math.hypot(x - X, z - Z));
            }
            expect(far, `${type} ${n}, place ${i}`).toBeLessThan(n / 2 + 0.4);
            expect(near, `${type} ${n} : ${i} à ${t.toFixed(2)}`).toBeGreaterThan(0.05);
          }
          // Lined up to leave the way it came down.
          expect(was.x).toBeCloseTo(0, 5);
          expect(Math.sin(was.a) * side).toBeCloseTo(1, 3);
        }
      expect(homeStands(f)).toBeLessThan(stands.length);
      expect(rolling(f, 0, 1, TAXI + 1, 50).parked).toBe(true);
    }
  });
  const place = (w: World, city: number, type: 'airport' | 'intl', x: number, y: number) => {
    w.divine = true;
    const b = w.addBuilding(city, type, x, y);
    w.divine = false;
    b.on = true;
    return b;
  };
  it('chaque ligne a son avion et ses places ; sans avion, elle s’arrête', () => {
    const { w, c } = withPlayer(42),
      b = place(w, c.id, 'airport', 10, 10);
    c.money = 1e6;
    refreshLines(w);
    const mine = w.lines.filter((l) => l.k === 'flight' && l.a === c.id && !l.firm);
    expect(mine.length).toBeGreaterThan(0);
    for (const l of mine) {
      expect(hangar(w, b).some((t) => t.id === l.plane)).toBe(true);
      const t = Array.from({ length: 2000 }, (_, k) => k / 4).find((k) => onGround(l, k))!;
      expect(vehicleAt(l, 0, t).moving).toBe(false);
    }
    // The same plane keeps the same line from one day to the next, and grows older.
    const was = mine[0].plane;
    w.tick += 144;
    refreshLines(w);
    expect(w.lines.find((l) => l.id === mine[0].id)!.plane).toBe(was);
    squadronDaily(w, c);
    expect(b.planes!.find((t) => t.id === was)!.hours).toBeGreaterThan(0);
    for (const t of b.planes!) t.ready = w.day + 3;
    w.tick += 144;
    refreshLines(w);
    const l = w.lines.find((q) => q.id === mine[0].id)!;
    expect(l.on).toBe(false);
    expect(l.why).toMatch(/avion/);
  });
  it('un aéroport encore en travaux a ses lignes dès son ouverture, sans attendre un autre chantier', () => {
    const { w, c } = withPlayer(42),
      b = place(w, c.id, 'airport', 10, 10),
      mine = () => w.lines.filter((l) => l.k === 'flight' && l.a === c.id).length;
    b.ready = w.tick + 20;
    w.bVersion++;
    refreshLines(w);
    expect(mine()).toBe(0);
    w.tick += 21;
    refreshLines(w);
    expect(mine()).toBeGreaterThan(0);
  });
});
