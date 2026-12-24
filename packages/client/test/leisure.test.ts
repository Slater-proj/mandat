import { describe, expect, it } from 'vitest';
import { along, DROP, drop, LEISURE, PENS, rides, STROLL, track } from '../src/view/leisure.ts';
import { model } from '../src/view/models.ts';

describe('loisirs', () => {
  it('le circuit des montagnes russes se referme, sans quitter son terrain ni toucher le sol', () => {
    const a = track(0),
      b = track(1);
    for (let i = 0; i < 3; i++) expect(a[i]).toBeCloseTo(b[i], 2);
    for (let i = 0; i < 400; i++) {
      const [x, y, z] = track(i / 400),
        q = track((i + 1) / 400);
      expect(Math.abs(x)).toBeLessThan(1.9);
      expect(Math.abs(z)).toBeLessThan(1.95);
      expect(y).toBeGreaterThan(0.1);
      // No step nor kink the train could not follow.
      expect(Math.hypot(q[0] - x, q[1] - y, q[2] - z)).toBeLessThan(0.09);
    }
  });
  it('le train avance toujours et la tour de chute ne traverse rien', () => {
    let turns = 0,
      was = along(0);
    for (let t = 0; t < 120; t += 0.05) {
      const u = along(t),
        d = (u - was + 1) % 1;
      expect(d).toBeLessThan(0.05);
      turns += d;
      was = u;
      expect(drop(t)).toBeGreaterThan(0.1);
      expect(drop(t)).toBeLessThan(DROP[2]);
      expect(Math.abs(drop(t + 0.05) - drop(t))).toBeLessThan(0.2);
    }
    expect(turns).toBeGreaterThan(3);
    let n = 0;
    rides(12.3, (_k, ...v) => {
      n++;
      for (const q of v) if (typeof q === 'number') expect(Number.isFinite(q)).toBe(true);
    });
    expect(n).toBe(5 + 14 + 1);
  });
  it('chaque lieu se dessine, et les visiteurs restent hors des enclos', () => {
    for (const t in LEISURE)
      for (let v = 0; v < 3; v++) {
        const g = model(t, 1, v);
        for (const q of g.attributes.position.array) expect(Number.isFinite(q), t).toBe(true);
      }
    const [mx, mz, wx, wz] = STROLL.zoo;
    for (const p of PENS) {
      const apart = Math.abs(p.z - mz) >= p.d + wz || Math.abs(p.x - mx) >= p.w + wx;
      expect(apart, p.k).toBe(true);
    }
  });
});
