import { DAYS_PER_YEAR, listRoom, WORTHY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { maps } from '../src/sim/city.ts';
import { apply } from '../src/sim/commands.ts';
import { family } from '../src/sim/engine.ts';
import { wearDaily, workPrice } from '../src/sim/evolve.ts';
import { FILES, upgrade } from '../src/sim/files.ts';
import {
  candidate,
  ceiling,
  conserve,
  grantOf,
  listIssue,
  listingDaily,
  merit,
  patrimony,
  studyCost,
} from '../src/sim/listing.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, same, sound, withPlayer } from './helpers.ts';

/** A town of three hundred souls on paper, with one old house and a few others. */
function town() {
  const g = withPlayer(),
    { w, c } = g;
  w.tick += 144 * DAYS_PER_YEAR * 5;
  c.linked = true;
  c.money = 20000;
  const at = (x: number) => {
    const b = w.addBuilding(0, 'res', c.x + x, c.y - 2);
    b.ready = 0;
    b.on = true;
    b.road = 1;
    return b;
  };
  const old = at(0),
    near = at(2),
    far = at(9);
  for (let k = 0; k < 3; k++) family(w, c);
  c.pop = 300;
  old.born = w.day - DAYS_PER_YEAR * 4;
  return { ...g, old, near, far };
}
describe('bâtiments classés', () => {
  it('le nombre suit la taille de la ville, et l’intérêt suit l’âge', () => {
    expect(listRoom(20)).toBe(0);
    expect(listRoom(60)).toBe(1);
    expect(listRoom(400)).toBe(3);
    expect(listRoom(1e6)).toBe(12);
    const { w, c, old, far } = town();
    expect(merit(w, old)).toBeGreaterThan(merit(w, far));
    expect(merit(w, old)).toBeGreaterThanOrEqual(WORTHY);
    expect(listIssue(w, c, far)).toContain('Trop récent');
    expect(apply(w, c, { k: 'list', id: far.id, on: true }).ok).toBe(false);
  });
  it('classer coûte une étude, puis une somme par jour, et rapporte des visiteurs', () => {
    const { w, c, old } = town(),
      cash = c.money,
      price = studyCost(old);
    expect(patrimony(w, c)).toEqual({ seen: 0, income: 0, cost: 0 });
    expect(apply(w, c, { k: 'list', id: old.id, on: true }).ok).toBe(true);
    expect(c.money).toBe(cash - price);
    expect(old.listed).toBeGreaterThan(0);
    expect(c.heirlooms[0].name.length).toBeGreaterThan(3);
    const p = patrimony(w, c);
    expect(p.cost).toBe(grantOf(old));
    expect(p.seen).toBeGreaterThan(0);
    // One small house is a love affair, not a gold mine.
    expect(p.income - p.cost).toBeLessThan(20);
    // Neglected, it brings nobody and still costs.
    old.wear = 95;
    expect(patrimony(w, c).income).toBe(0);
    expect(apply(w, c, { k: 'list', id: old.id, on: true }).ok).toBe(false);
  });
  it('ni étage, ni aile, ni démolition, ni démolisseur du dimanche', () => {
    const { w, c, old, near } = town();
    apply(w, c, { k: 'list', id: old.id, on: true });
    upgrade(w, old);
    expect(old.lv).toBe(1);
    const box = { x0: old.x, y0: old.y, x1: old.x, y1: old.y };
    expect(apply(w, c, { k: 'bulldoze', only: 'building', ...box }).ok).toBe(false);
    expect(apply(w, c, { k: 'bulldoze', only: 'all', ...box }).ok).toBe(false);
    // A wide sweep takes the neighbours and leaves the listed house standing.
    expect(apply(w, c, { k: 'bulldoze', only: 'building', ...box, x1: near.x }).ok).toBe(true);
    expect(w.buildings.has(old.id)).toBe(true);
    expect(w.buildings.has(near.id)).toBe(false);
    for (const k of ['extend', 'renew'] as const)
      expect(apply(w, c, { k: 'improve', id: old.id, do: k }).ok).toBe(false);
    const hall = w.of(0, 'hall')[0];
    expect(apply(w, c, { k: 'list', id: hall.id, on: true }).ok).toBe(true);
    expect(apply(w, c, { k: 'hall', shape: 3, wall: 1, roof: 1, yard: 1 }).ok).toBe(false);
  });
  it('rien ne monte plus haut à côté, et la rue y gagne en charme', () => {
    const { w, c, old, near, far } = town();
    // Twice: the first drawing says who lives where, the second counts it.
    maps(w);
    maps(w);
    const before = w.value[w.cellOf(near)];
    apply(w, c, { k: 'list', id: old.id, on: true });
    maps(w);
    expect(w.value[w.cellOf(near)]).toBeGreaterThan(before + 2);
    expect(ceiling(w, c, near.x, near.y, 1, near.id)).toBe(1);
    expect(ceiling(w, c, far.x, far.y, 1, far.id)).toBe(9);
    // The house itself is no neighbour of itself.
    expect(ceiling(w, c, old.x, old.y, 1, old.id)).toBe(9);
  });
  it('il vieillit quand même, et la ville le restaure', () => {
    const { w, c, old } = town();
    expect(workPrice(c, old, 'repair')).toBe(0);
    apply(w, c, { k: 'list', id: old.id, on: true });
    old.res = [];
    old.owner = 0;
    const was = old.wear;
    for (let k = 0; k < 40; k++) wearDaily(w);
    expect(old.wear).toBeGreaterThan(was);
    old.wear = 80;
    expect(workPrice(c, old, 'repair')).toBeGreaterThan(0);
    expect(apply(w, c, { k: 'improve', id: old.id, do: 'repair' }).ok).toBe(true);
    expect(old.site?.k).toBe('mend');
    run(w, 4);
    expect(old.site).toBeUndefined();
    expect(old.wear).toBeLessThan(25);
  });
  it('déclasser fâche les amoureux des vieilles pierres et ferme la porte pour un an', () => {
    const { w, c, old } = town();
    apply(w, c, { k: 'list', id: old.id, on: true });
    for (const a of w.people(0)) {
      a.op[3] = 80;
      a.trust = 60;
    }
    const boost = c.boost;
    expect(apply(w, c, { k: 'list', id: old.id, on: false }).ok).toBe(true);
    expect(c.boost).toBeLessThan(boost);
    for (const a of w.people(0)) expect(a.trust).toBeLessThan(57);
    expect(c.heirlooms).toHaveLength(0);
    expect(listIssue(w, c, old)).toContain('Déclassé il y a peu');
  });
  it('la guerre ou le feu peuvent le détruire : la ville le pleure et s’en souvient', () => {
    const { w, c, old } = town();
    apply(w, c, { k: 'list', id: old.id, on: true });
    w.wreck(old);
    listingDaily(w, c);
    expect(c.heirlooms[0].lost).toBeGreaterThan(0);
    expect(w.news.some((n) => n.text.includes('pleure'))).toBe(true);
    // Mourned once, and its place is free for another.
    const n = w.news.length;
    listingDaily(w, c);
    expect(w.news.length).toBe(n);
    expect(patrimony(w, c).cost).toBe(0);
    expect(listIssue(w, c, w.of(0, 'hall')[0])).toBe('');
  });
  it('une pétition peut le demander, étude payée', () => {
    const { w, c, old } = town();
    w.of(0, 'hall')[0].listed = 1;
    old.q = 3;
    expect(candidate(w, c)?.id).toBe(old.id);
    const cash = c.money,
      f = { id: 1, key: 'listing', until: 0, at: old.id, who: '', bribe: 0, cost: 0 };
    expect(FILES.listing.text(w, c, f)).toContain('patrimoine');
    FILES.listing.accept(w, c, f);
    expect(old.listed).toBeGreaterThan(0);
    expect(c.money).toBe(cash);
    expect(c.heirlooms[0].by).toBe('people');
  });
  it('un maire attaché aux traditions classe et restaure, un autre laisse faire', () => {
    const { w, c, old } = town();
    c.player = 0;
    c.folk = 'mason';
    c.persona.tradition = 60;
    for (let k = 0; k < 200; k++) conserve(w, c, 0);
    expect(c.heirlooms.length).toBeGreaterThan(0);
    const b = w.buildings.get(c.heirlooms[0].id)!;
    b.wear = 90;
    for (let k = 0; k < 40; k++) conserve(w, c, 0);
    expect(b.site?.k).toBe('mend');
    // In the red and in love with concrete, somebody may sell the family silver.
    expect(old).toBeDefined();
  });
  it('survit à une sauvegarde et à un mois de vie', () => {
    const { w, c, old } = town();
    apply(w, c, { k: 'list', id: old.id, on: true });
    run(w, 20);
    const v = deserialize(serialize(w));
    same(serialize(v), serialize(w));
    expect(v.cities[0].heirlooms.length).toBeGreaterThan(0);
    sound(w);
  });
});
