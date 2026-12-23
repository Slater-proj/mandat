import { idx, LOCAL_KEYS } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { maps } from '../src/sim/city.ts';
import { apply } from '../src/sim/commands.ts';
import { local, localCost, quarterAt, quartersDaily } from '../src/sim/quarters.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 40);
  base = serialize(w);
}, 60000);
/** A town with one district around its hall. */
const town = () => {
  const w = deserialize(base),
    c = w.cities[1];
  for (const q of [...c.quarters]) apply(w, c, { k: 'quarterDrop', id: q.id });
  c.council = [];
  expect(apply(w, c, { k: 'quarter', name: 'Le Port' }).ok).toBe(true);
  const q = c.quarters[0],
    box = { x0: c.x - 8, y0: c.y - 8, x1: c.x + 8, y1: c.y + 8 };
  expect(apply(w, c, { k: 'quarterPaint', id: q.id, ...box }).ok).toBe(true);
  return { w, c, q, box };
};
const law = (id: number, l: (typeof LOCAL_KEYS)[number], on = true) => ({ k: 'quarterLaw', id, law: l, on }) as const;

describe('les quartiers', () => {
  it('se dessinent sur sa propre terre, se mesurent et se dissolvent', () => {
    const { w, c, q, box } = town();
    expect(q.cells).toBeGreaterThan(50);
    expect(q.pop).toBeGreaterThan(0);
    for (const k of LOCAL_KEYS) expect(q.polls[k]).toBeGreaterThanOrEqual(0);
    const o = w.cities[2];
    expect(apply(w, o, { k: 'quarterPaint', id: q.id, ...box }).ok).toBe(false);
    expect(apply(w, c, { k: 'quarter', name: 'le port' }).ok).toBe(false);
    const again = deserialize(serialize(w));
    expect(quarterAt(again, idx(c.x, c.y))?.name).toBe('Le Port');
    expect(apply(w, c, { k: 'quarterDrop', id: q.id }).ok).toBe(true);
    expect(w.quarter.every((v, i) => v !== q.id || w.owner[i] !== c.id + 1)).toBe(true);
  });
  it('une règle ne vaut que dans son quartier, et disparaît avec la terre perdue', () => {
    const { w, c, q } = town(),
      i = idx(c.x, c.y);
    expect(apply(w, c, law(q.id, 'calm')).ok).toBe(true);
    expect(local(w, i, 'calm')).toBe(true);
    expect(local(w, i, 'cameras')).toBe(false);
    expect(local(w, 0, 'calm')).toBe(false);
    w.owner[i] = 3;
    expect(local(w, i, 'calm')).toBe(false);
  });
  it('deux règles contraires ne cohabitent pas, et il y en a quatre au plus', () => {
    const { w, c, q } = town();
    expect(apply(w, c, law(q.id, 'heritage')).ok).toBe(true);
    expect(apply(w, c, law(q.id, 'towers')).ok).toBe(false);
    expect(apply(w, c, law(q.id, 'heritage')).ok).toBe(false);
    for (const l of ['calm', 'cameras', 'noFactory'] as const) expect(apply(w, c, law(q.id, l)).ok).toBe(true);
    expect(apply(w, c, law(q.id, 'rentCap')).ok).toBe(false);
    expect(localCost(c)).toBeGreaterThan(0);
  });
  it('une zone apaisée est moins bruyante, le patrimoine vaut plus cher', () => {
    const plain = town(),
      calm = town();
    calm.q.laws = ['calm', 'heritage'];
    for (const t of [plain, calm]) {
      t.w.traffic.fill(80);
      maps(t.w);
      quartersDaily(t.w, t.c);
    }
    expect(calm.q.noise).toBeLessThan(plain.q.noise * 0.7);
    const i = idx(plain.c.x, plain.c.y);
    expect(calm.w.value[i]).toBeGreaterThan(plain.w.value[i]);
  });
  it('imposer une règle dont personne ne veut coûte de la confiance', () => {
    const { w, c, q } = town(),
      mean = () => [...w.people(c.id)].reduce((s, a) => s + a.trust, 0) / c.pop;
    for (const a of w.people(c.id)) a.op = [-60, -60, -60, -60, 90];
    quartersDaily(w, c);
    expect(q.polls.cameras).toBe(0);
    const was = mean();
    apply(w, c, law(q.id, 'cameras'));
    expect(mean()).toBeLessThan(was);
  });
  it('les joueurs voient les quartiers de tous, et leurs propres comptes seulement', () => {
    const { w, c } = town(),
      d = cityDTO(w, c, null, false);
    expect(d.quarters).toHaveLength(1);
    expect(d.mine).toBeFalsy();
    expect(d.credit.note).toBeTruthy();
  });
});
