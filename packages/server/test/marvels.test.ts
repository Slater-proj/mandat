import {
  type BType,
  BUILDINGS,
  GIFTS,
  idx,
  MAP,
  MARVEL_KEYS,
  MARVELS,
  type MarvelId,
  marvelHours,
  marvelOf,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { workPrice } from '../src/sim/evolve.ts';
import { projectsDaily } from '../src/sim/files.ts';
import { holderOf, legacy, marvelIssue, marvelsDaily, marvelsOf, visits } from '../src/sim/marvels.ts';
import type { Building, City, World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

/** A mayor with money and good masons. */
function rich(seed = 42) {
  const x = withPlayer(seed);
  x.c.money = 900000;
  x.c.crafts.build = 99999;
  return x;
}
/** First place where the town may put it, or its refusal. */
function put(w: World, c: City, p: Parameters<typeof apply>[3], type: BType, later = false) {
  let last = '';
  for (let r = 3; r < 40; r++)
    for (let y = c.y - r; y <= c.y + r; y++)
      for (let x = c.x - r; x <= c.x + r; x++) {
        if (Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) !== r || x < 1 || y < 1 || x > MAP - 8 || y > MAP - 8)
          continue;
        const q = apply(w, c, { k: 'build', type, x, y, ...(later ? { plan: true } : {}) } as never, p);
        if (q.ok) return { ok: true, x, y, msg: q.msg ?? '' };
        last = q.msg ?? '';
        if (/carte|la fois/.test(last)) return { ok: false, x, y, msg: last };
      }
  return { ok: false, x: 0, y: 0, msg: last };
}
/** Stands it anywhere, without asking. */
function stand(w: World, c: City, type: BType, ready = true): Building {
  const n = BUILDINGS[type].size;
  for (let y = 2; y < MAP - n - 2; y++)
    for (let x = 2; x < MAP - n - 2; x++)
      if (w.footprint(x, y, n).every((i) => !w.at[i] && !w.road[i] && !w.rail[i] && !w.isWater(i))) {
        const b = w.addBuilding(c.id, type, x, y, n);
        if (ready) b.ready = 0;
        b.on = true;
        return b;
      }
  throw new Error('Pas de place');
}

describe('merveilles du monde', () => {
  it('il y en a une trentaine, chères, décrites, et à part des monuments offerts', () => {
    expect(MARVEL_KEYS.length).toBeGreaterThanOrEqual(30);
    const dear = Math.max(...Object.keys(GIFTS).map((t) => BUILDINGS[t as BType].cost));
    for (const k of MARVEL_KEYS) {
      const d = BUILDINGS[k];
      expect(d.cat, k).toBe('marvel');
      expect(d.cost, k).toBeGreaterThan(dear * 1.5);
      expect(d.desc.length, k).toBeGreaterThan(40);
      expect(MARVELS[k].craft, k).toBeGreaterThanOrEqual(2);
      expect(MARVELS[k].craft, k).toBeLessThanOrEqual(5);
    }
    expect(new Set(MARVEL_KEYS.map((k) => BUILDINGS[k].name)).size).toBe(MARVEL_KEYS.length);
  });
  it('une seule de chaque sur toute la carte, quelle que soit la ville', () => {
    const { w, c, p } = rich(),
      first = put(w, c, p, 'stonehenge');
    expect(first.ok, first.msg).toBe(true);
    expect(holderOf(w, 'stonehenge')).toBe(c);
    // Again in the same town, then in another one: refused, and the message says who has it.
    expect(marvelIssue(w, c, 'stonehenge')).toMatch(/déjà là/);
    const o = w.cities.find((q) => q.founded && q.id !== c.id)!;
    expect(marvelIssue(w, o, 'stonehenge')).toContain(c.name);
    expect(put(w, c, p, 'stonehenge').msg).toMatch(/carte/);
    // Not even in god mode.
    w.divine = true;
    expect(marvelIssue(w, o, 'stonehenge')).not.toBe('');
    w.divine = false;
    // Pulled down, it may be built again, here or elsewhere.
    const b = marvelsOf(w, c.id)[0];
    w.removeBuilding(b);
    expect(holderOf(w, 'stonehenge')).toBeUndefined();
    expect(marvelIssue(w, o, 'stonehenge')).toBe('');
  });
  it('réservée à crédit de temps, elle est déjà prise, et se paie sans vider les caisses', () => {
    const { w, c, p } = rich();
    c.money = 20000;
    const r = put(w, c, p, 'moai', true);
    expect(r.ok, r.msg).toBe(true);
    expect(c.projects.map((q) => q.type)).toEqual(['moai']);
    const o = w.cities.find((q) => q.founded && q.id !== c.id)!;
    expect(marvelIssue(w, o, 'moai')).toContain(c.name);
    // One at a time in a town.
    expect(marvelIssue(w, c, 'pisa')).toMatch(/la fois/);
    for (let i = 0; i < 30 && c.projects.length; i++) {
      const before = c.money;
      projectsDaily(w, c);
      expect(c.money).toBeGreaterThan(-1);
      expect(before - c.money).toBeLessThanOrEqual(Math.max(1, before * 0.5));
    }
  });
  it('le chantier dure des jours, puis toute la ville fête l’ouverture', () => {
    const { w, c } = rich(),
      b = stand(w, c, 'eiffel', false),
      d = marvelOf('eiffel')!;
    expect(b.ready - w.tick).toBeGreaterThan(marvelHours(d) * TICKS_PER_HOUR * 0.5);
    const boost = c.boost,
      tales = c.tales.length;
    marvelsDaily(w, c);
    expect(c.boost).toBe(boost);
    w.tick = b.ready + 10;
    w.fx = [];
    marvelsDaily(w, c);
    expect(c.boost).toBeGreaterThan(boost);
    expect(c.tales.length).toBe(tales + 1);
    expect(w.fx.filter((f) => f.k === 'firework').length).toBeGreaterThan(5);
    // Once only.
    w.tick += TICKS_PER_DAY;
    marvelsDaily(w, c);
    expect(c.tales.length).toBe(tales + 1);
  });
  it('les visiteurs paient : plus pour une grande, moins pour une cinquième', () => {
    const { w, c } = rich();
    c.pop = 600;
    c.linked = true;
    const one = (t: MarvelId) => {
        const b = stand(w, c, t);
        return visits(w, c, b, marvelOf(t)!, 20, 1).income;
      },
      great = one('eiffel');
    expect(great).toBeGreaterThan(BUILDINGS.eiffel.upkeep * 0.5);
    // It takes years to pay for itself: this is a dream, not an investment.
    expect(BUILDINGS.eiffel.cost / great).toBeGreaterThan(100);
    expect(one('moai')).toBeLessThan(great);
    const fifth = [one('pisa'), one('petra'), one('giza')][2];
    expect(fifth).toBeLessThan(great);
    expect(visits(w, c, marvelsOf(w, c.id)[0], marvelOf('eiffel')!, 0, 1).income).toBe(0);
  });
  it('on ne lui ajoute pas d’aile, mais on l’entretient', () => {
    const { w, c } = rich(),
      b = stand(w, c, 'taj');
    expect(workPrice(c, b, 'extend')).toBe(0);
    c.tech.done.push('fusion');
    expect(workPrice(c, b, 'renew')).toBe(0);
    b.wear = 60;
    expect(workPrice(c, b, 'repair')).toBeGreaterThan(500);
    expect(workPrice(c, b, 'repair')).toBeLessThan(BUILDINGS.taj.cost * 0.1);
  });
  it('un maire de l’ordinateur n’en rêve que riche, sans dettes, et une seule fois', () => {
    const { w } = rich(),
      o = w.cities.find((q) => q.founded && !q.player)!;
    o.crafts.build = 99999;
    const dream = () => {
      for (let i = 0; i < 60; i++) {
        o.cool.marvel = 0;
        const t = legacy(w, o, 9000);
        if (t) return t;
      }
      return null;
    };
    Object.assign(o, { pop: 200, money: 500000, projects: [], loans: [] });
    expect(dream()).toBeNull();
    o.pop = 700;
    const t = dream();
    expect(t).not.toBeNull();
    o.money = 0;
    expect(legacy(w, o, 0)).toBeNull();
    o.money = 500000;
    stand(w, o, t!);
    expect(dream()).toBeNull();
  });
  it('aucune place au sol ne se chevauche', () => {
    const { w, c } = rich(),
      b = stand(w, c, 'giza');
    expect(w.footprint(b.x, b.y, b.n).every((i) => w.at[i] === b.id)).toBe(true);
    expect(w.at[idx(b.x + b.n, b.y)]).not.toBe(b.id);
  });
});
