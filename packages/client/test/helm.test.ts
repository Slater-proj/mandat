import { berth, cx, cy, idx, type LineDTO, offQuay, quayOf, type Side } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { helm } from '../src/view/helm.ts';
import { HULLS } from '../src/view/ships.ts';

const plot = { x: 60, y: 60, n: 8 };
/** A line that leaves a quay straight out, then runs along the shore one way or the other. */
function course(side: Side, ferry: boolean, turn: 1 | -1) {
  const q = quayOf(plot, side),
    from = offQuay(plot, side, berth(8, ferry)),
    a = idx(cx(from) + 5 * (q.u + turn * q.a), cy(from) + 5 * (q.v + turn * q.c)),
    b = idx(cx(a) + 20 * turn * q.a, cy(a) + 20 * turn * q.c);
  return { q, l: { p: [from, a, b], len: 5 * Math.SQRT2 + 20 } as unknown as LineDTO };
}
const corners = (h: { x: number; z: number; a: number }, long: number, wide: number) =>
  [-1, 1].flatMap((s) =>
    [-1, 1].map((e) => [
      h.x + Math.sin(h.a) * (s * long) * 0.5 + Math.cos(h.a) * e * wide * 0.5,
      h.z + Math.cos(h.a) * (s * long) * 0.5 - Math.sin(h.a) * e * wide * 0.5,
    ]),
  );

describe('manœuvres des navires', () => {
  for (const side of [0, 1, 2, 3] as const)
    for (const turn of [1, -1] as const)
      for (const k of ['cargo', 'ferry'] as const)
        it(`${k}, quai ${side}, cap ${turn} : le long du quai, sans jamais le toucher`, () => {
          const { q, l } = course(side, k === 'ferry', turn),
            { long, wide } = HULLS[k],
            // How far off the quay the closest corner of the hull is.
            off = (h: ReturnType<typeof helm>) =>
              Math.min(...corners(h, long, wide).map(([x, z]) => (x - q.x) * q.u + (z - q.z) * q.v));
          for (const back of [false, true]) {
            const home = helm(l, { d: 0, back }, [q, null], wide * 0.7);
            // Parallel to the quay, a fender away from it.
            expect(Math.abs(Math.sin(home.a - q.head))).toBeLessThan(1e-6);
            expect(off(home)).toBeGreaterThan(0.05);
            expect(off(home)).toBeLessThan(0.2);
            let last = home;
            for (let d = 0.05; d < l.len - 2; d += 0.05) {
              const h = helm(l, { d, back }, [q, null], wide * 0.7),
                swing = Math.atan2(Math.sin(h.a - last.a), Math.cos(h.a - last.a));
              expect(off(h), `à ${d.toFixed(2)}`).toBeGreaterThan(0.05);
              // Nothing of that mass jumps or spins.
              expect(Math.abs(swing), `à ${d.toFixed(2)}`).toBeLessThan(0.12);
              expect(Math.hypot(h.x - last.x, h.z - last.z)).toBeLessThan(0.16);
              last = h;
            }
          }
        });
  it('deux navires à quai ne se touchent pas', () => {
    const [a, b] = [berth(8, false), berth(8, true)];
    expect(b - a).toBeGreaterThan((HULLS.cargo.long + HULLS.ferry.long) / 2);
    expect(a + 0.5).toBeGreaterThan(HULLS.cargo.long / 2);
    expect(8 - b - 0.5).toBeGreaterThan(HULLS.ferry.long / 2 - 0.2);
  });
});
