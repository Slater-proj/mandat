import { FURNITURE, fits, HOMES, roomSize } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { homePrice, houseCmd, houseDaily, mayorPay, newHouse } from '../src/sim/house.ts';
import { run, withPlayer } from './helpers.ts';

const setup = () => {
  const s = withPlayer(42);
  s.p.house = newHouse(0);
  s.p.fund = 0;
  return s;
};
describe('maison du joueur', () => {
  it('un maire de métropole gagne plus qu’un maire de village', () => {
    const { c } = setup();
    c.pop = 80;
    const small = mayorPay(c);
    c.pop = 1500;
    expect(mayorPay(c)).toBeGreaterThan(small * 4);
  });
  it('acheter demande l’argent, puis le bien s’installe sur la carte', () => {
    const { w, c, p } = setup();
    run(w, 6);
    expect(houseCmd(w, p, { do: 'buy', tier: 3 }).ok).toBe(false);
    p.fund = homePrice(c, 3) + 500;
    expect(houseCmd(w, p, { do: 'buy', tier: 3 }).ok).toBe(true);
    expect(p.fund).toBeLessThan(900);
    const b = w.buildings.get(p.house.b)!;
    expect(b.keep).toBe(p.id);
    expect(w.cap(b)).toBe(0); // nobody else moves in
    run(w, 40);
    expect(b.res).toHaveLength(0);
    expect(b.dead).toBe(0);
  });
  it('agrandir donne de la place, jusqu’à la limite du bien', () => {
    const { w, p } = setup();
    p.house.tier = 2;
    p.fund = 1e6;
    const before = roomSize(p.house).w;
    for (let i = 0; i < HOMES[2].grow; i++) expect(houseCmd(w, p, { do: 'extend' }).ok).toBe(true);
    expect(houseCmd(w, p, { do: 'extend' }).ok).toBe(false);
    expect(roomSize(p.house).w).toBe(before + HOMES[2].grow * 2);
  });
  it('les meubles ne se chevauchent pas, et se revendent à moitié prix', () => {
    const { w, p } = setup();
    p.house = { ...newHouse(0), tier: 3, items: [] };
    p.fund = 1000;
    const sofa = { k: 'sofa', x: 2, y: 3, r: 0 } as const;
    expect(houseCmd(w, p, { do: 'item', item: sofa }).ok).toBe(true);
    expect(houseCmd(w, p, { do: 'item', item: { ...sofa, x: 3 } }).ok).toBe(false);
    expect(fits(p.house, { k: 'rug', x: 2, y: 3, r: 0 })).toBe(true); // rugs go under furniture
    expect(fits(p.house, { k: 'tv', x: 3, y: 5, r: 0 })).toBe(false); // needs a wall
    expect(houseCmd(w, p, { do: 'move', n: 0, item: { ...sofa, x: 4 } }).ok).toBe(true);
    expect(houseCmd(w, p, { do: 'sell', n: 0 }).ok).toBe(true);
    expect(p.fund).toBe(1000 - FURNITURE.sofa.price / 2);
  });
  it('un dîner réussi fait parler de vous, avec un délai', () => {
    const { w, p } = setup();
    Object.assign(p.house, { tier: 3, items: [{ k: 'piano', x: 2, y: 2, r: 0 }] });
    p.fund = 5000;
    const r = p.reputation;
    expect(houseCmd(w, p, { do: 'dinner' }).ok).toBe(true);
    expect(p.reputation).toBeGreaterThan(r);
    expect(houseCmd(w, p, { do: 'dinner' }).ok).toBe(false);
  });
  it('le salaire tombe chaque jour, les charges aussi', () => {
    const { w, c, p } = setup();
    c.pop = 500;
    houseDaily(w, p);
    expect(p.fund).toBe(mayorPay(c) - HOMES[0].rent);
  });
  it('la toute première maison s’achète sans avoir jamais habité nulle part', () => {
    const { w, p } = withPlayer();
    p.house.city = -1;
    p.fund = 1e6;
    expect(houseCmd(w, p, { do: 'buy', tier: 2 }).ok).toBe(true);
    expect(p.house).toMatchObject({ city: 0, tier: 2 });
  });
});
