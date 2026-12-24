import { describe, expect, it } from 'vitest';
import { Bench, type Look, next, pace, type Run, type Stage, verdict } from '../src/view/bench.ts';

const run = (look: Look, ms: number, o: Partial<Run> = {}): Run => ({
  look,
  shadows: true,
  shots: [Array(40).fill(ms), Array(40).fill(ms), Array(40).fill(ms)],
  cpu: 0.2,
  ...o,
});

describe('tester ma machine', () => {
  it('compte aussi les images lentes, pas seulement la moyenne', () => {
    const p = pace([...Array(90).fill(16), ...Array(10).fill(100)]);
    expect(Math.round(p.fps)).toBe(63);
    expect(p.low).toBe(10);
  });
  it('monte d’un cran quand c’est fluide, descend sinon, et sait s’arrêter', () => {
    expect(next([])).toEqual({ look: 1, shadows: true });
    expect(next([run(1, 16)])).toEqual({ look: 2, shadows: true });
    expect(next([run(1, 16), run(2, 60)])).toBeNull();
    expect(next([run(1, 60)])).toEqual({ look: 0, shadows: true });
    // The medium quality has already failed: no going back to it.
    expect(next([run(1, 60), run(0, 16)])).toBeNull();
    expect(next([run(1, 60), run(0, 50)])).toEqual({ look: 0, shadows: false });
    expect(next([run(1, 60), run(0, 50), run(0, 50, { shadows: false })])).toBeNull();
  });
  it('retient la plus belle image qui reste fluide, et dit ce qui manque pour mieux', () => {
    const v = verdict([run(1, 16), run(2, 50)]);
    expect(v.look).toBe(1);
    expect(v.why).toContain('carte graphique');
    expect(verdict([run(1, 50, { cpu: 0.9 }), run(0, 16)]).why).toContain('processeur');
    expect(verdict([run(1, 16), run(2, 16)]).look).toBe(2);
  });
  it('une seule hauteur trop lente suffit à écarter une qualité', () => {
    const v = verdict([
      run(1, 16),
      run(2, 16, { shots: [Array(40).fill(70), Array(40).fill(16), Array(40).fill(16)] }),
    ]);
    expect(v.look).toBe(1);
    expect(v.why).toContain('de près');
  });
  it('sur une machine trop faible, choisit le moins lent', () => {
    const v = verdict([run(1, 200), run(0, 120), run(0, 80, { shadows: false })]);
    expect([v.look, v.shadows]).toEqual([0, false]);
    expect(v.advice).toContain('accélération matérielle');
    expect(verdict([run(1, 200), run(0, 120)], false).why).toContain('aucune carte graphique');
  });
  it('le survol dure moins de trente secondes, puis rend la vue où elle était', () => {
    const s: Stage = { zoom: 17, yaw: 1, yawTo: 1, target: { x: 5, z: 6 }, hold: false, cost: { cpu: 5 } };
    let got: unknown,
      t = 1000;
    const worn: number[] = [],
      b = new Bench(
        s,
        { x: 50, z: 50 },
        (l) => worn.push(l),
        () => {},
        (v) => (got = v),
      );
    while (!got && t < 90000) b.tick((t += 16));
    expect(t).toBeLessThan(31000);
    expect(worn).toEqual([1, 2]);
    expect(got).toMatchObject({ look: 2, shadows: true });
    expect([s.zoom, s.target.x, s.target.z, s.hold]).toEqual([17, 5, 6, false]);
  });
});
