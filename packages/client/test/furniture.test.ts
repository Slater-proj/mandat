import { FURNITURE, type FurnitureKey } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { type Block, partsOf } from '../src/ui/furniture.tsx';

describe('meubles dessinés', () => {
  const keys = Object.keys(FURNITURE) as FurnitureKey[];
  it('tiennent dans leurs cases, dans les deux sens', () => {
    for (const k of keys)
      for (const r of [0, 1] as const) {
        const [w, d] = r ? [FURNITURE[k].h, FURNITURE[k].w] : [FURNITURE[k].w, FURNITURE[k].h];
        for (const p of partsOf(k, r)) {
          const [x0, x1, y0, y1] = Array.isArray(p)
            ? [p[0], p[0] + p[3], p[1], p[1] + p[4]]
            : [p.at[0] - p.r, p.at[0] + p.r, p.at[1] - p.r, p.at[1] + p.r];
          expect(Math.min(x0, y0), `${k} ${r}`).toBeGreaterThanOrEqual(0);
          expect(x1, `${k} ${r}`).toBeLessThanOrEqual(w + 1e-9);
          expect(y1, `${k} ${r}`).toBeLessThanOrEqual(d + 1e-9);
        }
      }
  });
  it('sont peints de l’arrière vers l’avant', () => {
    for (const k of keys)
      for (const r of [0, 1] as const) {
        const l = partsOf(k, r).filter((p): p is Block => Array.isArray(p));
        l.forEach((a, i) => {
          for (const b of l.slice(i + 1)) {
            // Nothing painted later stands wholly behind on every axis.
            const hidden = b[0] + b[3] <= a[0] && b[1] + b[4] <= a[1] && b[2] + b[5] <= a[2];
            expect(hidden, k).toBe(false);
          }
        });
      }
  });
});
