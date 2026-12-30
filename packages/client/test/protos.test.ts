import { FIELD_KEYS, packProto } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { SKINS } from '../src/view/cladding.ts';
import { model } from '../src/view/models.ts';

describe('prototypes', () => {
  it('chacun a sa forme, tient sur sa parcelle et reste léger', () => {
    const seen = new Set<string>();
    for (const f of FIELD_KEYS)
      for (let n = 0; n < 12; n++) {
        const g = model('proto', 1, packProto(f, n)),
          p = g.attributes.position.array;
        let [far, high, sum] = [0, 0, 0];
        for (let i = 0; i < p.length; i += 3) {
          expect(Number.isFinite(p[i]) && Number.isFinite(p[i + 1])).toBe(true);
          if (p[i + 1] > 0.05) far = Math.max(far, Math.abs(p[i]), Math.abs(p[i + 2]));
          high = Math.max(high, p[i + 1]);
          sum += Math.abs(p[i]) * 3 + p[i + 1] * 7 + g.attributes.color.array[i];
        }
        expect(far, `${f} ${n}`).toBeLessThan(0.56);
        expect(high).toBeGreaterThan(0.15);
        expect(high).toBeLessThan(1.3);
        expect(p.length / 9, `${f} ${n}`).toBeLessThan(16000);
        seen.add(`${p.length} ${high.toFixed(4)} ${sum.toFixed(2)}`);
      }
    expect(seen.size).toBe(FIELD_KEYS.length * 12);
  });
  it('un bâtiment rafistolé change de murs, pas de forme', () => {
    const a = model('school', 1, 0).attributes,
      b = model('school', 1, 0, undefined, 0, 0, false, true).attributes;
    expect(b.position.count).toBe(a.position.count);
    expect([...b.glow.array].some((v) => v === -SKINS.patched)).toBe(true);
  });
});
