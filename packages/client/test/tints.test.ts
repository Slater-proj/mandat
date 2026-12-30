import { VEIN_KEYS } from '@mandat/shared';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost', search: '' });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
const { REACH, isFlow } = await import('../src/view/beacons.ts'),
  { shade, TINTS } = await import('../src/view/tints.ts'),
  { LAYERS } = await import('../src/ui/layers.tsx');

describe('calques', () => {
  it('chaque calque a son nom, sa couleur et son icône', () => {
    expect(VEIN_KEYS.length).toBeGreaterThan(0);
    for (const id of Object.keys(REACH)) expect(TINTS[id], id).toBeDefined();
    for (const [id, name, icon] of LAYERS) {
      expect(icon, id).toBeDefined();
      expect(name.length).toBeGreaterThan(2);
    }
  });
  it('deux services ne se confondent jamais, et le rouge reste réservé aux logements oubliés', () => {
    const far = (a: number[], b: number[]) => Math.hypot(...a.map((v, k) => v - b[k])),
      ids = [...Object.keys(REACH), 'power', 'water', 'gas'];
    for (const a of ids) {
      if (!isFlow(a)) expect(far(TINTS[a].to, [216, 52, 43]), a).toBeGreaterThan(45);
      for (const b of ids) if (a < b) expect(far(TINTS[a].to, TINTS[b].to), `${a} et ${b}`).toBeGreaterThan(38);
    }
  });
  it('plus il y en a, plus la couleur est franche', () => {
    const [little, lot] = [shade('police', 0.1), shade('police', 1)];
    expect(lot.slice(0, 3)).toEqual(TINTS.police.to);
    expect(lot[3]).toBeGreaterThan(little[3]);
  });
});
