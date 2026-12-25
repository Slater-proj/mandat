import { cx, cy, hallLook, MAP, TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { fall } from '../src/sim/ages.ts';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { isCabin, OUTGROWN, pioneer } from '../src/sim/pioneers.ts';
import { begin } from '../src/sim/quest.ts';
import { staked } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

describe('partir de rien', () => {
  it('quand toutes les villes sont tombées, un colon vient bâtir une cabane et devient maire', () => {
    const w = createWorld(42);
    for (const c of w.cities.filter((q) => q.founded)) fall(w, c, 'burnt');
    expect(w.agents.size).toBe(0);
    // Nobody is left to hear the sky, the sea or the animals: the world must go on all the same.
    run(w, 3);
    expect(w.cities.some((c) => c.founded)).toBe(false);
    for (let i = 0; i < 40 && !w.cities.some((c) => c.founded); i++) run(w, 1);
    const c = w.cities.find((q) => q.founded)!;
    expect(c).toBeDefined();
    const m = w.agents.get(c.mayorAgent)!;
    expect(c.mayorName).toBe(w.name(m));
    expect(isCabin(w.of(c.id, 'hall')[0].look)).toBe(true);
    expect(w.buildings.get(m.home)?.type).toBe('res');
    sound(w);
    // One family at a time, and one day a real town hall.
    run(w, 4);
    expect(c.pop).toBeLessThan(25);
    for (let i = 0; i < 160 && c.pop < OUTGROWN; i++) run(w, 1);
    expect(c.pop).toBeGreaterThanOrEqual(OUTGROWN);
    run(w, 1);
    expect(isCabin(w.of(c.id, 'hall')[0].look)).toBe(false);
    sound(w);
  });
  it('une région sans personne vit quand même, tempêtes comprises', () => {
    const w = createWorld(7, 160, undefined, true);
    w.opts.immigration = 0;
    w.opts.wrath = 40;
    w.opts.drama = 3;
    expect(w.cities.some((c) => c.founded)).toBe(false);
    w.tick += 40 * TICKS_PER_DAY;
    for (let i = 0; i < 25; i++) {
      run(w, 1);
      for (const c of w.cities) if (c.founded) fall(w, c, 'emptied');
    }
    expect(w.herds.length).toBeGreaterThan(0);
    sound(w);
  });
  it('sur une terre vierge, les hameaux naissent l’un après l’autre et une place reste libre', () => {
    const w = createWorld(3, 160, undefined, true);
    let first = 0;
    for (let i = 0; i < 60 && !first; i++) {
      run(w, 1);
      first = w.cities.filter((c) => c.founded).length;
    }
    expect(first).toBe(1);
    // A settler comes one day in thirty or so: some regions wait longer than others.
    for (let i = 0; i < 260 && w.cities.filter((c) => c.founded).length < 2; i++) run(w, 1);
    expect(w.cities.filter((c) => c.founded).length).toBeGreaterThan(1);
    expect(w.cities.some((c) => !c.founded)).toBe(true);
    sound(w);
  });
  it('les ruines gardent leur nom dans celui de la nouvelle ville ou de son fondateur', () => {
    const w = createWorld(42),
      c = w.cities[1];
    fall(w, c, 'razed');
    const a = pioneer(w, c);
    expect(c.name).toContain(c.name.includes(a.last) ? a.last : '-');
    expect(c.tales.some((t) => t[1].includes('cabane'))).toBe(true);
    sound(w);
  });
  it('le défi commence avec une cabane et refuse une ville qui vit déjà', () => {
    const { w, c, p } = withPlayer(42);
    expect(begin(w, p, 'pioneer').ok).toBe(true);
    expect(hallLook(w.of(0, 'hall')[0].look).shape).toBe(6);
    expect(c.pop).toBeGreaterThan(0);
    expect(c.money).toBeLessThan(16000);
    p.quest = null;
    const o = withPlayer(7);
    o.c.pop = 80;
    expect(begin(o.w, o.p, 'pioneer').ok).toBe(false);
  });
});
describe('projets payés peu à peu', () => {
  it('gardent leur terrain : ni maison, ni rue, ni autre chantier par-dessus', () => {
    const { w, c, p } = withPlayer(42);
    run(w, 1);
    const spot = [...Array(MAP * MAP).keys()].find(
      (i) => apply(w, c, { k: 'build', type: 'park', x: cx(i), y: cy(i), plan: true }, p).ok,
    )!;
    expect(staked(w, c).has(spot)).toBe(true);
    const at = { x: cx(spot), y: cy(spot) };
    expect(apply(w, c, { k: 'build', type: 'park', ...at }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'road', level: 1, x0: at.x, y0: at.y, x1: at.x, y1: at.y }, p).ok).toBe(false);
    run(w, 12);
    expect(c.projects).toHaveLength(0);
    expect(w.buildings.get(w.at[spot])?.type).toBe('park');
  });
  it('aboutissent aussi chez les maires autonomes', () => {
    const w = createWorld(3);
    let lost = 0,
      done = 0;
    const say = w.say.bind(w);
    w.say = (...a: Parameters<typeof say>) => {
      if (a[2].startsWith('Projet annulé')) lost++;
      if (a[2].startsWith('Le chantier commence')) done++;
      return say(...a);
    };
    run(w, 60);
    expect(done).toBeGreaterThan(4);
    expect(lost).toBeLessThanOrEqual(1);
  });
});
