import { BUILDINGS, cx, cy, NUISANCE } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { layer } from '../src/dto.ts';
import { badNeighbour, displease, nuisanceDaily } from '../src/sim/nuisance.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

describe('nuisances', () => {
  it('une déchèterie au milieu des maisons coûte la confiance des riverains, pas celle des autres', () => {
    const { w, c } = withPlayer(4);
    run(w, 12);
    const home = w.of(0, 'res').find((b) => b.res.length > 2)!,
      a = w.agents.get(home.res.find((q) => w.age(w.agents.get(q)!) > 20)!)!,
      before = a.trust;
    expect(displease(w, c, 'dump', home.x + 1, home.y + 1)).toBeGreaterThan(2);
    expect(a.trust).toBeLessThan(before - 8);
    expect(a.mem.at(-1)!.t).toContain('déchèterie');
    expect(displease(w, c, 'park', home.x + 1, home.y + 1)).toBe(0);
  });
  it('se sent près du site, s’efface avec la distance et derrière les arbres', () => {
    const { w } = withPlayer(4),
      b = w.addBuilding(0, 'prison', w.cities[0].x + 8, w.cities[0].y + 8);
    b.ready = 0;
    b.on = true;
    nuisanceDaily(w);
    const i = w.cellOf(b) + 4,
      near = w.nuisance[i];
    expect(near).toBeGreaterThan(25);
    expect(badNeighbour(w, i)?.type).toBe('prison');
    expect(w.nuisance[w.cellOf(b) + 16]).toBe(0);
    w.cover.green.fill(100);
    nuisanceDaily(w);
    expect(w.nuisance[i]).toBeLessThan(near * 0.6);
    expect(cx(i) + cy(i)).toBeGreaterThan(0);
  });
  it('les cartes de bruit, de nuisances et de niveau de vie survivent à un redémarrage', () => {
    const { w, c } = withPlayer(4);
    w.addBuilding(0, 'dump', c.x + 8, c.y + 8);
    run(w, 12);
    const again = deserialize(serialize(w));
    for (const id of ['noise', 'nuisance', 'standing', 'pollution', 'price']) {
      expect(
        layer(w, id)!.some((v) => v > 0),
        id,
      ).toBe(true);
      expect(layer(again, id), id).toEqual(layer(w, id));
    }
  });
  it('chaque nuisance vise un bâtiment qui existe', () => {
    for (const k of Object.keys(NUISANCE)) expect(BUILDINGS[k as keyof typeof BUILDINGS]).toBeTruthy();
  });
});
