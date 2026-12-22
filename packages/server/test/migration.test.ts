import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { POLICIES, PROMISES, SCHOOLS, STANCES, TECHS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** Real save written by version 0.2, with French identifiers in every place that used them. */
const load = () =>
  deserialize(gunzipSync(fs.readFileSync(new URL('./fixtures/world-v2.json.gz', import.meta.url))).toString());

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
});
