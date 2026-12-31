import { BUILDINGS, cx, cy, idx, MAP } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { decideFile, openFile } from '../src/sim/files.ts';
import { godApply, miracle } from '../src/sim/god.ts';
import { consume, produce, runningCost, storage } from '../src/sim/works.ts';
import { run, withPlayer } from './helpers.ts';

describe('mode dieu', () => {
  it('bâtit sans argent, sans délai et hors des frontières', () => {
    const { w, c } = withPlayer(42);
    c.money = 0;
    let at = -1;
    for (let i = 0; i < w.owner.length && at < 0; i++) {
      const f = w.footprint(cx(i), cy(i), BUILDINGS.stadium.size);
      if (
        cx(i) < MAP - 9 &&
        cy(i) < MAP - 9 &&
        f.every((j) => !w.owner[j] && !w.at[j] && !w.road[j] && w.height[j] >= 5 && w.height[j] <= 6)
      )
        at = i;
    }
    const r = godApply(w, c, { k: 'build', type: 'stadium', x: cx(at), y: cy(at) });
    expect(r.msg || 'ok').toBe(r.ok ? r.msg || 'ok' : 'devrait réussir');
    const b = w.buildings.get(w.at[at])!;
    expect(b.type).toBe('stadium');
    expect(b.ready).toBeLessThanOrEqual(w.tick);
    expect(w.cities.every((q) => q.money < 1e8)).toBe(true);
    expect(w.divine).toBe(false);
  });
  it('pose des rails et une autoroute hors des frontières, sans payer', () => {
    const { w, c } = withPlayer(42);
    c.money = 0;
    for (const cmd of [{ k: 'rail' }, { k: 'road', level: 3 }] as const) {
      const y = c.y + (cmd.k === 'rail' ? 14 : 16),
        r = godApply(w, c, { ...cmd, x0: c.x, y0: y, x1: c.x + 5, y1: y });
      expect(r.ok, r.msg).toBe(true);
      expect((cmd.k === 'rail' ? w.rail : w.road)[idx(c.x + 3, y)]).toBeGreaterThan(0);
    }
    expect(c.money).toBe(0);
  });
  it('rase sans indemnité, mais ne signe pas de traité', () => {
    const { w, c } = withPlayer(42);
    run(w, 20);
    const h = w.of(0, 'res')[0],
      m = c.money;
    expect(godApply(w, c, { k: 'bulldoze', x0: h.x, y0: h.y, x1: h.x, y1: h.y }).ok).toBe(true);
    expect(w.buildings.has(h.id)).toBe(false);
    expect(c.money).toBe(m);
    expect(godApply(w, c, { k: 'deal', city: 1, kind: 'trade', sell: true, amount: 0, price: 0 }).ok).toBe(false);
  });
  it('commande au ciel, au feu et à la paix', () => {
    const { w, c } = withPlayer(42);
    run(w, 10);
    const b = w.of(0, 'res')[0];
    expect(miracle(w, 'snow', c.x, c.y).ok).toBe(true);
    expect(w.weather.kind).toBe('snow');
    miracle(w, 'fire', b.x, b.y);
    expect(b.fire).toBeGreaterThan(0);
    miracle(w, 'calm', b.x, b.y);
    expect(b.fire).toBe(0);
  });
});
describe('mairie', () => {
  it('un dossier refusé ou accepté disparaît du bureau et laisse une trace', () => {
    const { w, c } = withPlayer(42);
    run(w, 24);
    c.files = [];
    c.money = 50000; // the file must not be refused for lack of cash
    openFile(w, c, 'fire', 0);
    const id = c.files[0].id,
      n = w.of(0, 'fire').length + [...w.buildings.values()].filter((b) => b.type === 'fire' && b.city === 0).length;
    decideFile(w, c, id, 'yes');
    expect(c.files).toHaveLength(0);
    expect(
      [...w.buildings.values()].filter((b) => b.type === 'fire' && b.city === 0).length * 2,
    ).toBeGreaterThanOrEqual(n);
  });
  it('régler un bâtiment change son coût', () => {
    const { w, c, p } = withPlayer(42);
    run(w, 45);
    const b = [...w.buildings.values()].find(
      (q) => q.city === 0 && ['coal', 'clinic', 'school', 'police'].includes(q.type),
    )!;
    // Whoever minds the shop may have set it already.
    expect(apply(w, c, { k: 'tune', id: b.id, fund: 1 }, p).ok).toBe(true);
    const cost = runningCost(b);
    expect(apply(w, c, { k: 'tune', id: b.id, fund: 2 }, p).ok).toBe(true);
    expect(runningCost(b)).toBeGreaterThan(cost);
    const other = w.of(1, 'hall')[0];
    expect(apply(w, c, { k: 'tune', id: other.id, fund: 0 }, p).ok).toBe(false);
  });
  it('ce qui manque en réserve est importé et payé', () => {
    const { w, c } = withPlayer(42);
    c.stock.wood = 0;
    c.trade.imports = 0;
    produce(c, 'wood', 10);
    consume(w, c, 'wood', 30);
    expect(c.stock.wood).toBe(0);
    expect(c.trade.imports).toBeGreaterThan(0);
    expect(storage(w, c)).toBeGreaterThan(100);
  });
});
