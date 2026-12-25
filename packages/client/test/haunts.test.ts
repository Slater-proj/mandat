import { CELL_M, LEGEND_IDS } from '@mandat/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Air } from '../src/view/haunts.ts';
import { closed } from './flesh.test.ts';

vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { haunt } = await import('../src/view/haunts.ts');
const way = [10, 10, 10.6, 11, 11, 12, 10.8, 13, 11.4, 14, 12, 15, 12, 16, 12.5, 17, 13, 18, 13, 20, 13, 24, 13, 30],
  air = (t: number, dt = 1 / 30): Air => ({
    ground: (x, z) => 1 + Math.sin(x * 0.9) * 0.12 + z * 0.02,
    sea: 0.8,
    night: 1,
    t,
    dt,
    stay: 180,
    big: 1,
  });
const skins = (g: T.Object3D) => {
  const l: T.SkinnedMesh[] = [];
  g.traverse((o) => (o as T.SkinnedMesh).isSkinnedMesh && l.push(o as T.SkinnedMesh));
  return l;
};

describe('les légendes en volume', () => {
  it('chacune est fermée, légère en qualité basse, et reste un nombre fini du début à la fin', () => {
    const tris: Record<string, number[]> = {};
    for (const k of LEGEND_IDS)
      for (const q of [0, 2]) {
        const h = haunt(k, k === 'saucer' ? [10, 10, 1, 0] : way, 5, q);
        for (const t of [0, 1, 20, 40, 75, 100, 168, 179.9]) {
          h.move({ ...air(t), big: 2 });
          h.group.updateMatrixWorld(true);
          expect(Number.isFinite(h.at.x + h.at.y + h.at.z), `${k} ${t}`).toBe(true);
          for (const s of skins(h.group).slice(0, 1))
            for (const b of s.skeleton.bones)
              expect(
                Number.isFinite(b.matrixWorld.elements[12] + b.matrixWorld.elements[0]),
                `${k} ${b.name} ${t}`,
              ).toBe(true);
        }
        const l = new Set(skins(h.group).map((s) => s.geometry));
        for (const g of l) expect(closed(g), `${k} qualité ${q}`).toBe(0);
        let n = 0;
        for (const s of skins(h.group)) if (s.visible) n += s.geometry.index!.count / 3;
        tris[k] ??= [];
        tris[k].push(Math.round(n));
      }
    for (const k of LEGEND_IDS) {
      expect(tris[k][0], k).toBeLessThan(12000);
      expect(tris[k][1], k).toBeLessThan(170000);
    }
  }, 120000);
  it('aucun pied ne glisse tant qu’il est posé', () => {
    for (const [k, l] of [
      ['yeti', ['footL', 'footR']],
      ['bigfoot', ['footL', 'footR']],
      ['stag', ['hL3', 'fL3', 'hR3', 'fR3']],
      ['beast', ['hL3', 'fL3', 'hR3', 'fR3']],
      ['rider', ['hL3', 'fL3', 'hR3', 'fR3']],
    ] as const) {
      // biome-ignore lint/suspicious/noExplicitAny: the feet are nobody else's business
      const h = haunt(k, way, 5, 0) as any,
        was = l.map(() => new T.Vector3()),
        at = new T.Vector3();
      let worst = 0,
        total = 0;
      for (let i = 0; i < 1200; i++) {
        const down = h.gait.feet.map((f: { down: boolean; swing: number }) => f.down);
        h.move(air(i / 30));
        h.group.updateMatrixWorld(true);
        for (const [j, n] of l.entries()) {
          h.being.puppet.bones[h.being.puppet.id(n)].getWorldPosition(at);
          const slid = Math.hypot(at.x - was[j].x, at.z - was[j].z) * CELL_M;
          if (i > 60 && down[j] && h.gait.feet[j].down) {
            worst = Math.max(worst, slid);
            total++;
          }
          was[j].copy(at);
        }
      }
      expect(total, k).toBeGreaterThan(500);
      // Centimetres in a thirtieth of a second: an ankle that rolls over its toes, nothing more.
      expect(worst * 100, k).toBeLessThan(2.5);
    }
  }, 60000);
});
