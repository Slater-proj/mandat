import { LEAN, POLICIES, REGIMES, RULE_REST, regimeAt } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { heading, regimeDaily } from '../src/sim/regime.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 60);
  base = serialize(w);
}, 60000);
const start = () => {
  const w = deserialize(base),
    c = w.cities[1];
  c.player = 0;
  c.policies = [];
  c.crises = [];
  return { w, c };
};
describe('régimes', () => {
  it('chaque régime a sa place sur l’échelle et chaque loi citée existe', () => {
    for (let i = 1; i < REGIMES.length; i++) expect(REGIMES[i].from).toBeGreaterThan(REGIMES[i - 1].from);
    expect(REGIMES[0].from).toBe(0);
    for (const k of Object.keys(LEAN)) expect(POLICIES[k]).toBeTruthy();
    expect(regimeAt(RULE_REST).id).toBe('democracy');
  });
  it('les lois mènent à une démocratie libérale ou à une dictature', () => {
    const { w, c } = start(),
      go = (l: string[]) => {
        c.policies = l;
        c.dissent = 0;
        for (let i = 0; i < 90; i++) {
          c.dissent = 0;
          regimeDaily(w, c);
        }
        return regimeAt(c.rule).id;
      };
    expect(go(['freePress', 'referendum', 'asylum', 'transparency'])).toBe('liberal');
    expect(go(['press', 'closed', 'cult', 'oneParty', 'martial', 'curfew'])).toBe('dictature');
    expect(heading(w, c)).toBeGreaterThan(80);
  });
  it('la contestation renverse un régime dur que personne ne défend', () => {
    const { w, c } = start();
    for (const u of [...w.units.values()]) if (u.city === c.id) w.units.delete(u.id);
    for (const b of [...w.of(c.id, 'police')]) w.removeBuilding(b);
    c.policies = ['press', 'cult', 'oneParty'];
    c.rule = 75;
    c.dissent = 95;
    regimeDaily(w, c);
    expect(c.policies).not.toContain('oneParty');
    expect(c.rule).toBeLessThan(42);
    expect(w.news.some((n) => n.text.includes('Révolution'))).toBe(true);
  });
  it('sous la loi martiale, pas d’élection', () => {
    const { w, c } = start();
    c.policies = ['martial'];
    c.electionDay = w.day + 1;
    c.dissent = 0;
    run(w, 3);
    if (c.policies.includes('martial')) expect(c.electionDay).toBeGreaterThan(w.day);
    expect(c.candidates).toHaveLength(0);
  });
  it('deux lois contraires ne cohabitent pas', () => {
    const w = deserialize(base),
      c = w.cities[0],
      p = w.players[0];
    c.player = p.id;
    c.council = [];
    c.money = 1e6;
    c.policies = ['freePress'];
    expect(apply(w, c, { k: 'policy', id: 'press', on: true }, p).ok).toBe(false);
  });
});
