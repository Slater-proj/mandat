import { BASKET, CROWD, filled, NEED_IDS, NEEDS_OF_LIFE, nextStep, OPENS, upcoming, voiced } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { family, step } from '../src/sim/engine.ts';
import { classOf, gradeFor } from '../src/sim/estate.ts';
import { call, crave, fedUp, homeNeeds, market, needsDaily, needsLayer, sale, storeys } from '../src/sim/needs.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, sound, withPlayer } from './helpers.ts';

/** A small town with houses, water, light and families, run by its player. */
function town(homes = 14) {
  const g = withPlayer(),
    { w, c } = g;
  c.linked = true;
  for (let k = 0; k < homes; k++) {
    const b = w.addBuilding(0, 'res', c.x + (k % 7), c.y - 2 - Math.floor(k / 7));
    b.ready = 0;
    b.on = true;
    b.why = '';
    b.road = 1;
  }
  for (let n = 0; n < homes; n++) family(w, c);
  c.pop = [...w.people(0)].length;
  return { ...g, homes: w.of(0, 'res') };
}
const staff = (w: World, n: number) => [...w.people(0)].slice(0, n).map((a) => a.id);
/** Days of needs alone: the rest of the world holds its breath. */
function days(w: World, n: number) {
  for (let k = 0; k < n; k++) {
    w.tick += 144;
    needsDaily(w, w.cities[0]);
  }
}
const all = (w: World, k: 'health' | 'edu' | 'green' | 'police' | 'leisure' | 'transit', v: number) =>
  w.cover[k].fill(v);

describe('besoins par classe', () => {
  it('chaque besoin a un palier, un seuil, une action et une réponse dans le jeu', () => {
    for (const k of NEED_IDS) {
      const d = NEEDS_OF_LIFE[k];
      expect(d.rung).toBeGreaterThanOrEqual(0);
      expect(d.build.length + (d.zone ?? 0), k).toBeGreaterThan(0);
      expect(d.ask.length + d.act.length).toBeGreaterThan(20);
    }
    // The more people have, the more they buy.
    for (let k = 1; k < BASKET.length; k++) expect(BASKET[k]).toBeGreaterThan(BASKET[k - 1]);
  });
  it('un village ne réclame ni stade ni bowling', () => {
    const { w, c } = town();
    all(w, 'leisure', 0);
    c.pop = 340;
    days(w, 40);
    // Sports grounds answer the same need, at the size of the place.
    expect(crave(w, c, 'sports')).toBeGreaterThan(0.3);
    for (const t of ['cinema', 'stadium', 'bowling'] as const) {
      expect(filled(t, 340), t).toBe(false);
      expect(crave(w, c, t), t).toBe(0);
    }
    c.pop = CROWD.cinema!;
    days(w, 1);
    expect(crave(w, c, 'cinema')).toBeGreaterThan(0.3);
  });
  it('un nouveau maire découvre les besoins un par un', () => {
    const { w, c } = town();
    c.pop = 30;
    days(w, 1);
    expect(voiced(c.needs, 4).sort()).toEqual(['food', 'light']);
    expect(upcoming(c.needs)).toBe('care');
    c.pop = 400;
    let seen = 2;
    for (let d = 0; d < 60; d++) {
      days(w, 1);
      const n = voiced(c.needs, 4).length;
      expect(n - seen).toBeLessThanOrEqual(1);
      seen = n;
    }
    expect(seen).toBeGreaterThan(8);
    // Each of them was announced.
    expect(w.news.some((n) => n.text.includes('demandent maintenant un médecin'))).toBe(true);
  });
  it('un besoin comblé attire la classe suivante, un besoin oublié la retient', () => {
    const { w, c } = town();
    c.pop = 200;
    c.schooled = 100;
    days(w, 60);
    expect(c.needs.met.care).toBeLessThan(5);
    expect(c.needs.ease[1]).toBeLessThan(OPENS);
    expect(c.needs.open).toBe(1);
    expect(['care', 'school']).toContain(nextStep(c.needs, 200).need);
    all(w, 'health', 100);
    all(w, 'edu', 100);
    const b = w.addBuilding(0, 'clinic', c.x + 8, c.y - 3);
    b.ready = 0;
    b.on = true;
    b.work = staff(w, 6);
    days(w, 40);
    expect(c.needs.met.care).toBeGreaterThan(75);
    expect(c.needs.open).toBeGreaterThanOrEqual(2);
    expect(w.news.some((n) => n.text.includes('attire les classes moyennes'))).toBe(true);
  });
  it('sans eau ni courant, plus rien ne compte', () => {
    const { w, c, homes } = town();
    c.pop = 40;
    days(w, 3);
    expect(c.needs.ease[1]).toBeGreaterThan(70);
    for (const b of homes) b.on = false;
    days(w, 40);
    expect(c.needs.ease[1]).toBeLessThan(40);
    expect(c.needs.at.light).toBeGreaterThan(0);
    expect(homes.every((b) => !b.res.length || b.ease < 60)).toBe(true);
  });
  it('les immeubles attendent la classe moyenne, les tours et les villas les gens aisés', () => {
    const { w, c } = town();
    const i = w.cellOf(w.of(0, 'res')[0]);
    w.value[i] = 95;
    w.standing[i] = 3;
    c.needs.open = 1;
    expect(storeys(c)).toBe(1);
    expect(gradeFor(w, c, i)).toBeLessThanOrEqual(1);
    c.needs.open = 2;
    expect(storeys(c)).toBe(2);
    c.needs.open = 3;
    expect(storeys(c)).toBe(3);
    expect(gradeFor(w, c, i)).toBe(3);
  });
  it('les magasins vendent ce que les habitants demandent, et l’atelier du coin y gagne un client', () => {
    const { w, c } = town();
    const s = w.addBuilding(0, 'com', c.x + 9, c.y - 2);
    s.ready = 0;
    s.on = true;
    s.work = staff(w, 5);
    c.classes = [0, 12, 0, 0, 0];
    c.stock.goods = 100;
    const few = sale(w, c, s, market(w, c));
    c.classes = [0, 12, 12, 6, 2];
    const many = sale(w, c, s, market(w, c));
    expect(many).toBeGreaterThan(few);
    expect(c.trade.local).toBeGreaterThan(0);
    // Crowds do not make a shop endless, and an empty yard sells nothing.
    c.classes = [0, 900, 0, 0, 0];
    expect(sale(w, c, s, market(w, c))).toBeCloseTo(5 * 1.4 * 1.5, 5);
    c.stock.goods = 0;
    expect(sale(w, c, s, market(w, c))).toBe(0);
  });
  it('un foyer comblé progresse, un foyer oublié s’appauvrit puis pense à partir', () => {
    const { w, c, homes } = town();
    const l = [...w.people(0)].filter(
        (q) => w.age(q) >= 20 && w.age(q) < 40 && w.buildings.get(q.home)?.type === 'res',
      ),
      a = l[0];
    expect(l.length).toBeGreaterThan(5);
    for (const q of l) Object.assign(q, { job: homes[0].id, wage: 80, edu: 1, money: 1000 });
    all(w, 'edu', 100);
    const met = structuredClone(c.needs);
    // Three years of a life where nothing is missing. Pay moves, sometimes diplomas too.
    for (let d = 0; d < 500; d++) {
      c.needs.since = { light: 0 };
      c.pop = 10;
      days(w, 1);
      w.tick -= 144;
    }
    expect(l.filter((q) => q.wage > 80).length).toBeGreaterThan(l.length / 2);
    expect(l.some((q) => q.edu > 1)).toBe(true);
    c.needs = met;
    c.pop = 400;
    all(w, 'edu', 0);
    c.schooled = 0;
    const b = w.buildings.get(a.home)!;
    b.on = false;
    const purse = a.money;
    days(w, 90);
    expect(a.money).toBeLessThan(purse);
    expect(b.ease).toBeLessThan(30);
    expect(fedUp(w, a, b)).toBe(true);
    c.classes = [2, 14, 3, 0, 0];
    expect(call(c)).toBeLessThan(0);
  });
  it('les maires voisins répondent à ce qui manque, sans le bâtir deux fois', () => {
    const { w, c } = town();
    c.needs.since = { care: -50 };
    c.needs.met = { care: 10 };
    expect(crave(w, c, 'clinic')).toBeGreaterThan(0.5);
    expect(crave(w, c, 'school')).toBe(0);
    w.addBuilding(0, 'clinic', c.x + 8, c.y - 3);
    expect(crave(w, c, 'clinic')).toBe(0);
    c.needs.met = { care: 90 };
    expect(crave(w, c, 'clinic')).toBe(0);
  });
  it('la fiche d’un logement et la carte disent ce qui manque', () => {
    const { w, c, homes } = town();
    c.pop = 200;
    days(w, 20);
    // Only homes above the poorest ask for a doctor: chance decides which ones those are.
    const h = homes.map((b) => homeNeeds(w, b)).find((q) => q.list.some(([k]) => k === 'care'))!;
    expect(h.list.find((q) => q[0] === 'light')![1]).toBe(100);
    expect(h.list.find((q) => q[0] === 'care')![1]).toBe(0);
    const l = needsLayer(w);
    expect(l[w.cellOf(homes[0])]).toBeGreaterThan(0);
    expect(l.filter(Boolean).length).toBe(homes.filter((b) => b.res.length).length);
  });
  it('se sauvegarde, se migre et reste cohérent', () => {
    const { w, c } = town();
    run(w, 3);
    const s = serialize(w),
      v = deserialize(s);
    same(serialize(v), s);
    for (let k = 0; k < 300; k++) {
      step(w, { present: () => false });
      step(v, { present: () => false });
    }
    same(serialize(v), serialize(w));
    sound(w);
    // A save of version 20 knows nothing of needs.
    const old = JSON.parse(s);
    old.v = 20;
    old.cities[0].pop = 300;
    for (const q of old.cities) delete q.needs;
    for (const b of old.buildings) {
      delete b.ease;
      delete b.listed;
    }
    const n = deserialize(JSON.stringify(old));
    expect(n.cities[0].needs.open).toBe(3);
    expect([...n.buildings.values()].every((b) => b.ease > 0 && b.listed === 0)).toBe(true);
    expect(classOf(n, [...n.people(0)][0])).toBeGreaterThanOrEqual(0);
    expect(c.needs.shop.want).toBeGreaterThanOrEqual(0);
  });
});
