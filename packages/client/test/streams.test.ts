import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { breadth, total } = await import('../src/view/streams.ts');

const run = (n: number) => Array.from({ length: n }, (_, i) => new T.Vector3(i * 0.12, 0, 0));
describe('ruisseaux', () => {
  it('un filet d’eau à la source, un lit plus large après chaque affluent', () => {
    const alone = total({ pts: run(100), fed: new Map() }),
      joined = total({ pts: run(100), fed: new Map([[40, 3]]) });
    expect(joined).toBeCloseTo(alone + 3);
    expect(breadth(1)).toBeLessThan(0.09);
    expect(breadth(joined)).toBeGreaterThan(breadth(alone) * 1.3);
    // Never wider than the cell its bed was dug in.
    expect(breadth(99)).toBeLessThanOrEqual(0.5);
  });
});
