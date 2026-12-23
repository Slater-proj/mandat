import { beforeEach, describe, expect, it } from 'vitest';
import { answer, embargoed, flow, lack, propose, signed, spare, treatiesDaily } from '../src/sim/treaties.ts';
import { canDeclare } from '../src/sim/war.ts';
import type { City, World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

let w: World, a: City, b: City;
beforeEach(() => {
  ({ w, c: a } = withPlayer(42));
  b = w.cities[1];
  a.linked = b.linked = true;
  a.power = [500, 100];
  b.power = [100, 300];
  a.money = b.money = 20000;
  a.relations[1] = b.relations[0] = 60;
});
const sell = { city: 1, kind: 'energy', sell: true, amount: 100, price: 80 } as const;
describe('accords entre villes', () => {
  it('un surplus et un besoin font un accord, payé chaque jour', () => {
    expect(spare(a, 'energy')).toBeGreaterThan(300);
    expect(lack(b, 'energy')).toBeGreaterThan(200);
    expect(propose(w, a, sell).ok).toBe(true);
    expect(flow(w, 0, 'energy')).toBe(-100);
    expect(flow(w, 1, 'energy')).toBe(100);
    const [x, y] = [a.money, b.money];
    treatiesDaily(w);
    expect(a.money).toBe(x + 80);
    expect(b.money).toBe(y - 80);
  });
  it('refuse sans route, sans surplus, ou à un prix absurde', () => {
    expect(propose(w, a, { ...sell, amount: 590 }).msg).toContain('Surplus');
    expect(propose(w, a, { ...sell, price: 5000 }).msg).toContain('cher');
    b.linked = false;
    expect(propose(w, a, sell).msg).toContain('route');
    expect(w.treaties).toHaveLength(0);
  });
  it('un accord de confiance demande de bonnes relations', () => {
    const twin = { city: 1, kind: 'twin', sell: true, amount: 0, price: 0 } as const;
    b.relations[0] = 30;
    expect(propose(w, a, twin).msg).toContain('relation');
    b.relations[0] = 75;
    expect(propose(w, a, twin).ok).toBe(true);
    expect(propose(w, a, twin).ok).toBe(false); // already signed
  });
  it('une ville dirigée par un joueur répond elle-même', () => {
    b.player = 999;
    expect(propose(w, a, sell).ok).toBe(true);
    const t = w.treaties[0];
    expect(t.wait).toBe(1);
    expect(flow(w, 1, 'energy')).toBe(0);
    expect(answer(w, a, t.id, true).ok).toBe(false); // one cannot sign for the other side
    expect(answer(w, b, t.id, true).ok).toBe(true);
    expect(flow(w, 1, 'energy')).toBe(100);
  });
  it('rompre coûte la confiance ; l’embargo balaie les accords', () => {
    propose(w, a, sell);
    const r = a.relations[1];
    expect(answer(w, a, w.treaties[0].id, false).ok).toBe(true);
    expect(a.relations[1]).toBeLessThan(r);
    propose(w, a, sell);
    expect(propose(w, a, { ...sell, kind: 'embargo' }).ok).toBe(true);
    expect(embargoed(w, 0, 1)).toBe(true);
    expect(flow(w, 1, 'energy')).toBe(0);
    expect(propose(w, a, sell).msg).toContain('embargo');
    expect(answer(w, b, w.treaties[0].id, false).ok).toBe(false); // only its author lifts it
    expect(w.treaties).toHaveLength(1);
  });
  it('un pacte de non-agression empêche la guerre', () => {
    expect(propose(w, a, { ...sell, kind: 'truce', amount: 0, price: 0 }).ok).toBe(true);
    expect(signed(w, 1, 0, 'truce')).toBe(true);
    expect(canDeclare(w, b, a)).toContain('pacte');
  });
  it('une livraison manquée se rembourse sans créer d’argent, une offre se retire sans fâcherie', () => {
    w.treaties = [{ id: 1, kind: 'wood', a: a.id, b: b.id, amount: 100, price: 80, until: w.day + 9, wait: -1 }];
    a.stock.wood = 0;
    const sum = a.money + b.money;
    treatiesDaily(w);
    expect(a.money + b.money).toBeCloseTo(sum);
    w.treaties = [{ id: 2, kind: 'twin', a: a.id, b: b.id, amount: 0, price: 0, until: w.day + 6, wait: b.id }];
    const r = a.relations[b.id];
    expect(answer(w, a, 2, false).msg).toContain('retirée');
    expect(a.relations[b.id]).toBe(r);
    expect(w.treaties).toHaveLength(0);
  });
});
