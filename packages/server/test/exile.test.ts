import { ANCHOR_RUN } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply, runCandidate } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { exile } from '../src/sim/exile.ts';
import { impeach } from '../src/sim/politics.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

describe('traversée du désert', () => {
  it('un maire destitué est inéligible, puis doit se faire connaître', () => {
    const { w, c, p } = withPlayer(42);
    run(w, 12);
    impeach(w, c, 'test');
    run(w, 1);
    expect(p.home).toBe(0);
    expect(c.candidates.length).toBeGreaterThan(0);
    expect(runCandidate(w, p, 0, ['healthcare']).msg).toContain('Inéligible');
    p.ban = 0;
    expect(runCandidate(w, p, 0, ['healthcare']).msg).toContain('Implantation');
    p.anchor[0] = ANCHOR_RUN;
    expect(runCandidate(w, p, 0, ['healthcare']).ok).toBe(true);
  });
  it('vivre dans une ville y implante, déménager repart de zéro', () => {
    const { w, c, p } = withPlayer(42);
    run(w, 12);
    impeach(w, c, 'test');
    p.anchor = [0, 0, 0, 0];
    expect(exile(w, p, { k: 'exile', id: 'settle', city: 1 }).ok).toBe(true);
    expect(exile(w, p, { k: 'exile', id: 'job', city: 1, job: 'association' }).ok).toBe(true);
    run(w, 24);
    const a = p.anchor[1];
    expect(a).toBeGreaterThan(6);
    expect(a).toBeLessThan(ANCHOR_RUN); /* impossible in a year without doing anything */
    expect(p.anchor[0]).toBe(0);
    expect(exile(w, p, { k: 'exile', id: 'oped', city: 0 }).ok).toBe(false);
    expect(exile(w, p, { k: 'exile', id: 'oped', city: 1 }).ok).toBe(true);
    expect(exile(w, p, { k: 'exile', id: 'oped', city: 1 }).msg).toContain('attente');
  });
  it('le règlement d’urbanisme limite vraiment la hauteur et change les façades', () => {
    const { w, c, p } = withPlayer(42);
    expect(apply(w, c, { k: 'plu', style: 3, height: 1, green: 2, lots: 2 }, p).ok).toBe(true);
    expect(apply(w, c, { k: 'plu', style: 5, height: 1, green: 2, lots: 2 }, p).msg).toContain('Recherche');
    const old = new Set(w.buildings.keys());
    run(w, 60);
    const l = [...w.buildings.values()].filter(
      (b) => b.city === 0 && !old.has(b.id) && ['res', 'com', 'ind'].includes(b.type),
    );
    expect(l.length).toBeGreaterThan(5);
    expect(Math.max(...l.map((b) => b.lv))).toBe(1);
    expect(l.filter((b) => b.s === 3).length / l.length).toBeGreaterThan(0.6);
    // Estates repeat a model; nothing else does.
    const models = (q: typeof l) => new Set(q.map((b) => b.g)).size,
      homes = l.filter((b) => b.type === 'res'),
      rest = l.filter((b) => b.type !== 'res');
    expect(models(rest)).toBeGreaterThan(rest.length * 0.9);
    expect(models(homes)).toBeGreaterThan(homes.length * 0.4);
  });
  it('relit une sauvegarde de la version 1', () => {
    const { w } = withPlayer(8);
    run(w, 5);
    const d = JSON.parse(serialize(w));
    d.v = 1;
    delete d.units;
    delete d.wars;
    delete (d.layers ?? d).wall;
    for (const a of d.agents) for (const k of ['hab', 'lf', 'lw', 'lr', 'lq']) delete a[k];
    for (const b of d.buildings) for (const k of ['g', 's', 'e', 'f', 'hp']) delete b[k];
    for (const c of d.cities)
      for (const k of [
        'brain',
        'plu',
        'tech',
        'stance',
        'rally',
        'strikes',
        'mines',
        'allies',
        'rancor',
        'truce',
        'alert',
        'shelter',
        'annals',
        'lessons',
        'trial',
      ])
        delete c[k];
    for (const p of d.players) for (const k of ['anchor', 'home', 'job', 'fund', 'ban', 'cool']) delete p[k];
    const x = deserialize(JSON.stringify(d));
    run(x, 6);
    expect(x.cities[0].brain.steps).toBeGreaterThan(0);
    expect(JSON.parse(serialize(x)).v).toBe(JSON.parse(serialize(createWorld(3))).v);
    expect([...x.buildings.values()].every((b) => b.hp > 0 && b.g > 0)).toBe(true);
    expect(x.players[0].anchor).toHaveLength(4);
  });
});
