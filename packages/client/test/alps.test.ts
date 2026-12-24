import { idx } from '@mandat/shared';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { carve, hang, onRope, onTrack, trackOf } = await import('../src/view/alps.ts');

describe('téléphérique et pistes', () => {
  /** A hill with a hollow and a bump on the way up. */
  const ground = (x: number) => x * 0.2 + Math.sin(x * 0.9) * 0.6;
  const rope = hang([0, ground(0) + 0.8, 0], [17, ground(17) + 0.6, 0], ground);
  it('le câble passe toujours au-dessus du sol', () => {
    const far = rope.at[rope.at.length - 1];
    for (let d = 0.8; d < far - 0.8; d += 0.1) {
      const [x, y] = onRope(rope, d);
      expect(y - ground(x), `à ${d.toFixed(1)}`).toBeGreaterThan(0.36);
    }
  });
  it('les cabines avancent sans saut d’un pylône à l’autre', () => {
    const far = rope.at[rope.at.length - 1];
    let [x, y] = onRope(rope, 0);
    for (let d = 0.05; d < far; d += 0.05) {
      const [a, b] = onRope(rope, d);
      expect(Math.hypot(a - x, b - y)).toBeLessThan(0.08);
      [x, y] = [a, b];
    }
    expect(x).toBeCloseTo(17, 0);
  });
  it('un skieur descend la piste d’un trait, sans virage impossible', () => {
    const t = trackOf([idx(10, 10), idx(11, 10), idx(12, 11), idx(12, 12), idx(11, 13), idx(11, 14)]);
    const top = onTrack(t, 0);
    expect([top.x, top.z]).toEqual([10.5, 10.5]);
    const first = carve(12, 0);
    let p = onTrack(t, 0, first.side),
      turn = p.a + first.turn;
    for (let d = 0.05; d < t.long; d += 0.05) {
      const s = carve(12, d),
        q = onTrack(t, d, s.side),
        a = q.a + s.turn;
      expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(0.14);
      expect(Math.abs(Math.atan2(Math.sin(a - turn), Math.cos(a - turn)))).toBeLessThan(0.75);
      p = q;
      turn = a;
    }
  });
});
