import { MAP } from '@mandat/shared';
import { expect, test } from 'vitest';
import { image, source } from '../src/view/outland.ts';

test('le pays continue sans couture au bord de la carte, et sans se voir dans un miroir', () => {
  let same = 0,
    all = 0;
  for (let z = 4; z < MAP - 4; z += 3) {
    // Right at the edge, the very ground of the map.
    expect(source(0, z)).toEqual([0, z]);
    expect(source(MAP, z)).toEqual([MAP, z]);
    let [a, b] = source(0, z);
    for (let far = 0.25; far < 40; far += 0.25) {
      const [x, y] = source(-far, z);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(MAP);
      // No cliff that the region does not have: a step outside is never a leap inside.
      expect(Math.hypot(x - a, y - b), `${z} ${far}`).toBeLessThan(0.7);
      [a, b] = [x, y];
      if (far < 8) continue;
      all++;
      if (Math.hypot(x - far, y - z) < 1.5) same++;
    }
  }
  expect(same / all).toBeLessThan(0.15);
});
test('un arbre planté dehors se tient sur le sol de son modèle', () => {
  for (let z = 20; z < MAP - 20; z += 7)
    for (const far of [1, 4, 9, 18]) {
      const [x, y] = source(...image(-far, z));
      expect(Math.hypot(x - far, y - z), `${far} ${z}`).toBeLessThan(1);
    }
});
