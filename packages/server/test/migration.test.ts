import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { BUILDINGS, LOTS, POLICIES, PROMISES, SCHOOLS, STANCES, TECHS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { questAct } from '../src/sim/quest.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** Real save written by version 0.2, with French identifiers in every place that used them. */
const load = (v = 2) =>
  deserialize(gunzipSync(fs.readFileSync(new URL(`./fixtures/world-v${v}.json.gz`, import.meta.url))).toString());

describe('migration des sauvegardes', () => {
  it('une partie 0.2 se charge avec tous ses identifiants traduits', () => {
    const w = load();
    expect(w.cities[0].policies).toEqual(['lowEmission', 'curfew']);
    expect(w.cities[1].stance).toBe('attack');
    expect(w.players[0]).toMatchObject({ job: 'journalist', cool: { oped: 9 } });
    for (const c of w.cities) {
      for (const p of c.policies) expect(POLICIES).toHaveProperty(p);
      for (const p of [...c.promises, ...c.candidates.flatMap((k) => k.promises)]) expect(PROMISES).toHaveProperty(p);
      for (const t of [...c.tech.done, ...(c.tech.cur ? [c.tech.cur] : [])]) expect(TECHS).toHaveProperty(t);
      expect(SCHOOLS).toHaveProperty(c.school);
      expect(STANCES).toHaveProperty(c.stance);
      expect(Number.isFinite(c.persona.security + c.persona.liberty)).toBe(true);
    }
  });
  it('elle continue de vivre, puis se sauvegarde au nouveau format', () => {
    const w = load();
    run(w, 5);
    expect(w.agents.size).toBeGreaterThan(200);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 0.3 gagne le gaz, les rails et la météo à prévisions', () => {
    const w = load(3);
    expect(w.rail).toHaveLength(w.road.length);
    for (const c of w.cities) {
      expect(c.gas).toEqual([0, 0]);
      expect(c.river).toBeGreaterThan(0);
    }
    run(w, 3);
    expect(w.weather.next.length).toBeGreaterThan(1);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 0.4 garde ses animaux, un par un, et retrouve ses réseaux sous les routes', () => {
    const raw = JSON.parse(
        gunzipSync(fs.readFileSync(new URL('./fixtures/world-v4.json.gz', import.meta.url))).toString(),
      ),
      w = load(4),
      old = raw.herds.reduce((n: number, h: { n: number }) => n + h.n, 0);
    expect(w.herds.reduce((n, h) => n + h.m.length, 0)).toBe(old);
    expect(w.away.salmon!.length).toBeGreaterThan(0);
    expect(w.road.every((r, i) => !r || w.net[i] === 7)).toBe(true);
    const lit = w.cities.map((c) => w.of(c.id, 'res').filter((b) => b.on).length);
    run(w, 3);
    // Nobody loses power or water because of the new networks.
    w.cities.forEach((c, i) => {
      expect(w.of(c.id, 'res').filter((b) => b.on).length).toBeGreaterThanOrEqual(lit[i] * 0.9);
    });
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 0.5 se dote d’un conseil, d’une gazette et de rumeurs', () => {
    const w = load(5),
      n = w.agents.size;
    expect(w.rumours).toEqual([]);
    for (const a of w.agents.values()) expect(a.rum).toEqual([]);
    run(w, 7);
    expect(w.agents.size).toBeGreaterThan(n * 0.9);
    const big = w.cities.filter((c) => c.pop > 100);
    expect(big.length).toBeGreaterThan(0);
    for (const c of big) {
      expect(c.council.length).toBeGreaterThanOrEqual(7);
      expect(c.papers.length).toBeGreaterThan(0);
    }
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 0.6 ouvre la campagne, les défis et les ambitions à ses joueurs', () => {
    const w = load(6),
      p = w.players[0];
    expect(p).toMatchObject({ quest: null, medals: {}, feats: [] });
    expect(questAct(w, p, { k: 'quest', id: 'story' }).ok).toBe(true);
    run(w, 3);
    expect(p.feats).toContain('village');
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 0.7 garde ses parcelles d’origine et reçoit un régime et un état-major', () => {
    const w = load(7);
    // What stands keeps its plot: a hospital of 0.7 does not push its neighbours away.
    for (const b of w.buildings.values())
      for (const i of w.footprint(b.x, b.y, b.n)) expect(w.at[i], b.type).toBe(b.id);
    expect([...w.buildings.values()].some((b) => b.n < BUILDINGS[b.type].size)).toBe(true);
    for (const c of w.cities) {
      expect(c.queue).toEqual([]);
      expect(c.rule).toBeGreaterThanOrEqual(0);
      for (const q of c.projects) expect(q.n).toBeGreaterThan(0);
    }
    const n = w.agents.size;
    run(w, 4);
    expect(w.agents.size).toBeGreaterThan(n * 0.9);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 0.8 commence sans dette, sans quartier et sans ligne tracée', () => {
    const w = load(8);
    expect(w.routes).toEqual([]);
    expect(w.quarter.every((v) => !v)).toBe(true);
    for (const c of w.cities) {
      expect(c).toMatchObject({ loans: [], credit: 0, quarters: [] });
      expect(c.general.plan.odds).toEqual([]);
    }
    const n = w.agents.size;
    run(w, 4);
    expect(w.agents.size).toBeGreaterThan(n * 0.9);
    for (const c of w.cities) if (c.pop > 60 && !c.player) expect(c.vision.speech).not.toBe('');
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 0.9 découvre son sous-sol, le marché mondial et ses nouveaux entrepôts', () => {
    const w = load(9),
      old = JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/world-v9.json.gz', import.meta.url))).toString());
    expect(w.veins.length).toBeGreaterThan(20);
    expect(w).toMatchObject({ wrath: null, threat: null });
    expect(w.market.orders).toEqual([]);
    w.cities.forEach((c, i) => {
      // What was in the warehouses stays there, the new shelves are empty.
      for (const [k, v] of Object.entries(old.cities[i].stock)) expect(c.stock[k as 'food']).toBe(v);
      expect(c.stock.gold).toBe(0);
      expect(c).toMatchObject({ rules: {}, tariff: 0, measures: [], kept: 0, stood: 0, endured: 0 });
      expect(c.far).toHaveLength(4);
    });
    for (const b of w.buildings.values()) expect(b.firm).toBeNull();
    const n = w.agents.size;
    run(w, 4);
    expect(w.agents.size).toBeGreaterThan(n * 0.9);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie des débuts de la 1.0 garde son relief et n’a pas de lieux nommés', () => {
    const w = load(10);
    expect(w.places).toEqual([]);
    const raw = gunzipSync(fs.readFileSync(new URL('./fixtures/world-v10.json.gz', import.meta.url))).toString();
    expect(Buffer.from(w.height).toString('base64')).toBe(JSON.parse(raw).layers.height);
    run(w, 2);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 1.1 reçoit son ciel à part, sans changer d’heure ni de saison', () => {
    const w = load(12);
    expect(w).toMatchObject({ side: 160, sun: w.tick, free: false });
    expect(w.sky.hour).toBe(w.cal.hour);
    // Whoever ran a town still does.
    expect([...w.players.values()].some((p) => w.cities[p.city]?.player === p.id)).toBe(true);
    run(w, 2);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 1.0 retrouve ses soldats, calmes', () => {
    const w = load(11);
    expect(w.units.size).toBeGreaterThan(4);
    for (const u of w.units.values()) expect(u.sup).toBe(0);
    run(w, 2);
    const again = deserialize(serialize(w));
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 1.3 découvre le stationnement, rues vides au premier matin', () => {
    const w = load(16);
    expect(w.parked.size + w.lots.size + w.seek.size).toBe(0);
    run(w, 2.5);
    expect(w.parked.size).toBeGreaterThan(0);
    const again = deserialize(serialize(w));
    expect([...again.lots].sort()).toEqual([...w.lots].sort());
    // Same traffic jams, same drivers going round in circles: the same future.
    run(w, 1);
    run(again, 1);
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 1.4 garde ses voitures garées, et chacun rentre avec la sienne', () => {
    const w = load(17);
    expect(w.parked.size).toBeGreaterThan(0);
    expect([...w.rides.keys()].sort()).toEqual([...w.parked.keys()].sort());
    run(w, 1);
    const again = deserialize(serialize(w));
    run(w, 1);
    run(again, 1);
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 1.5 reçoit des vélos en libre-service si la ville les vote', () => {
    const w = load(18),
      c = w.cities.find((q) => q.founded)!;
    expect(w.docks.size).toBe(0);
    c.policies.push('bikeShare');
    run(w, 1);
    expect(w.docks.size).toBeGreaterThan(0);
    const again = deserialize(serialize(w));
    run(w, 1);
    run(again, 1);
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie d’avant la 1.6 a des rues déjà vécues, et garde ses petites parcelles', () => {
    const w = load(19);
    for (let i = 0; i < w.road.length; i++) expect(w.surf[i] > 0).toBe(w.road[i] > 0);
    expect(Math.max(...w.surf)).toBeLessThan(30);
    for (const c of w.cities) {
      expect(LOTS).toContain(c.plu.lots);
      expect(c).toMatchObject({ roadworks: 1, mended: 0 });
    }
    run(w, 2);
    const again = deserialize(serialize(w));
    run(w, 1);
    run(again, 1);
    expect(serialize(again)).toBe(serialize(w));
  });
  it('une partie 1.7 continue sans rien perdre', () => {
    const w = load(20);
    const [people, homes] = [w.agents.size, w.buildings.size];
    expect(people).toBeGreaterThan(400);
    run(w, 2);
    expect(w.agents.size).toBeGreaterThan(people * 0.9);
    expect(w.buildings.size).toBeGreaterThan(homes * 0.9);
    const again = deserialize(serialize(w));
    run(w, 1);
    run(again, 1);
    expect(serialize(again)).toBe(serialize(w));
  });
});
