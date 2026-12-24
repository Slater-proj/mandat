import { BUILDINGS, MARVEL_KEYS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { model } from '../src/view/models.ts';

/**
 * Triangles of a model: normal by the order of its corners, normal given to the light. Leaves and lawns are left out, they
 * are lit like the ground on purpose.
 */
function* facets(t: string) {
  const g = model(t, 1, 0),
    p = g.attributes.position.array,
    n = g.attributes.normal.array,
    q = g.attributes.color.array;
  for (let i = 0; i < p.length; i += 9) {
    const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]],
      v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]],
      c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    yield {
      leaf: q[i + 1] > 1.3 * Math.max(q[i], q[i + 2]),
      c,
      area: Math.hypot(...c) / 2,
      n: [n[i], n[i + 1], n[i + 2]] as const,
    };
  }
}

describe('modèles des merveilles', () => {
  it('chacune est dessinée avec soin, sans peser sur la carte', () => {
    for (const t of MARVEL_KEYS) {
      let n = 0;
      for (const _ of facets(t)) n++;
      expect(n, t).toBeGreaterThan(900);
      // Only one of each can stand on a map.
      expect(n, t).toBeLessThan(50000);
    }
  });
  it('chaque face est éclairée du côté où on la voit', () => {
    for (const t of MARVEL_KEYS) {
      let wrong = 0,
        dark = 0,
        all = 0;
      for (const { c, area, n, leaf } of facets(t)) {
        if (area < 1e-7 || leaf) continue;
        all += area;
        if (Math.hypot(...n) < 0.5) dark += area;
        else if (c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0) wrong += area;
      }
      expect(dark, `${t} : faces sans lumière`).toBeLessThan(all * 1e-4);
      expect(wrong / all, `${t} : faces à l’envers`).toBeLessThan(0.002);
    }
  });
  it('les tours dominent la ville, les ruines restent basses', () => {
    const top = (t: string) => {
      const g = model(t, 1, 0);
      g.computeBoundingBox();
      return g.boundingBox!.max.y;
    };
    expect(top('burj')).toBeGreaterThan(top('shanghai'));
    expect(top('shanghai')).toBeGreaterThan(top('empire') - 0.01);
    expect(top('eiffel')).toBeGreaterThan(BUILDINGS.eiffel.size);
    expect(top('stonehenge')).toBeLessThan(1);
  });
  it('le même modèle à chaque époque : rien n’y est accroché', () => {
    for (const t of ['taj', 'empire', 'pisa'])
      expect(model(t, 1, 0, BUILDINGS[t as 'taj'].size, 0, 9).attributes.position.count).toBe(
        model(t, 1, 0).attributes.position.count,
      );
  });
});
