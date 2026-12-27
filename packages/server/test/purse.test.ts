import { PURSES, type PurseId, purseFrom } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { offer } from '../src/sim/finance.ts';
import { collapse } from '../src/sim/hazards.ts';
import {
  abyss,
  credible,
  guarded,
  handover,
  purseDaily,
  purseOf,
  purseOfAgent,
  reliefDaily,
  rescue,
} from '../src/sim/purse.ts';
import { austerity } from '../src/sim/steward.ts';
import type { Agent, City, World } from '../src/sim/world.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const plain = { amb: 58, soc: 52, hon: 60, agr: 36, con: 54, cha: 56 };
/** Characters written out in full: the way of handling money must follow from them. */
const PEOPLE: Record<PurseId, [Partial<typeof plain>, number]> = {
  steady: [{}, 1.5],
  steward: [{ con: 88, hon: 80 }, 3],
  miser: [{ con: 78, soc: 15, cha: 30 }, 1],
  gambler: [{ amb: 98, con: 66, cha: 66 }, 1.5],
  lavish: [{ soc: 88, cha: 92, con: 25 }, 1.5],
  lost: [{ con: 18 }, 0],
  crooked: [{ hon: 6, amb: 80 }, 1.5],
};
let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 40);
  base = serialize(w);
}, 60000);
/** A town run by somebody of that kind, and in the red by `days` of revenue. */
function town(k: PurseId, days = 0): { w: World; c: City; m: Agent } {
  const w = deserialize(base),
    c = w.cities[1],
    m = w.agents.get(c.mayorAgent)!;
  Object.assign(m.tr, plain, PEOPLE[k][0]);
  m.edu = PEOPLE[k][1];
  c.income = { a: 2000 };
  c.expense = { a: 2400 };
  c.money = -2000 * days;
  c.projects = [];
  c.policies = [];
  c.council = [];
  // What the mayor of this town may already have given away is another story.
  delete c.cool.gifts;
  return { w, c, m };
}
const taxes = (c: City) => c.taxes.income;

describe('gestion des maires', () => {
  it('la manière de gérer découle du caractère', () => {
    for (const k of Object.keys(PURSES) as PurseId[])
      expect(purseFrom({ ...plain, ...PEOPLE[k][0] }, PEOPLE[k][1])).toBe(k);
  });
  it('on trouve de tout parmi les habitants d’une région, sans qu’un travers l’emporte', () => {
    const { w } = town('steady'),
      n = new Map<PurseId, number>();
    for (const a of w.agents.values()) n.set(purseOfAgent(a), (n.get(purseOfAgent(a)) ?? 0) + 1);
    expect(n.size).toBe(Object.keys(PURSES).length);
    expect(Math.max(...n.values()) / w.agents.size).toBeLessThan(0.45);
  });
  it('qui prévoit agit avant le trou, qui nie attend qu’il soit profond', () => {
    const acts = (k: PurseId, money: number) => {
      const { w, c } = town(k);
      c.persona.social = 60;
      c.money = money;
      const t = taxes(c);
      austerity(w, c);
      return taxes(c) !== t;
    };
    expect(acts('steward', 3000)).toBe(true);
    expect(acts('steady', 3000)).toBe(false);
    expect(acts('steady', -1200)).toBe(true);
    expect(acts('lavish', -1200)).toBe(false);
    expect(acts('lavish', -5000)).toBe(true);
  });
  it('les convictions décident de ce qu’on sacrifie en premier', () => {
    const left = town('steady', 1),
      right = town('steady', 1);
    left.c.persona.social = 60;
    right.c.persona.social = -50;
    const funded = (w: World, c: City) => [...w.buildings.values()].filter((b) => b.city === c.id && b.fund > 0).length,
      [t0, f0] = [taxes(left.c), funded(right.w, right.c)];
    austerity(left.w, left.c);
    austerity(right.w, right.c);
    expect(taxes(left.c)).toBeGreaterThan(t0);
    expect(funded(left.w, left.c)).toBe(f0);
    expect(taxes(right.c)).toBe(t0);
    expect(funded(right.w, right.c)).toBeLessThan(f0);
  });
  it('l’argent détourné quitte vraiment la caisse, et laisse des traces', () => {
    const { w, c } = town('crooked');
    c.money = 9000;
    const [secret, dirt] = [c.secret, c.dirt];
    purseDaily(w, c);
    expect(c.money).toBeLessThan(9000);
    expect(c.secret - secret).toBe(9000 - c.money);
    expect(c.dirt).toBeGreaterThan(dirt);
    // Neighbours are not told before a scandal.
    expect(cityDTO(w, c, null, false).purse).toBe('');
    c.scandals = 1;
    expect(cityDTO(w, c, null, false).purse).toBe('crooked');
  });
  it('les primes d’avant vote passent de la caisse aux poches', () => {
    const { w, c } = town('lavish');
    c.money = 20000;
    c.trust = 40;
    c.electionDay = w.day + 8;
    const pockets = () => [...w.people(c.id)].reduce((s, a) => s + a.money, 0),
      p = pockets();
    purseDaily(w, c);
    expect(c.money).toBeLessThan(20000);
    expect(pockets() - p).toBeCloseTo(20000 - c.money, 3);
  });
  it('la solidarité nationale aide à rebâtir après un séisme, pas après un incendie', () => {
    const { w, c } = town('steady'),
      // Whatever the landscape gave this town, two parks of its own.
      [a, b] = [-9, 9].map((d) => w.addBuilding(c.id, 'park', c.x + d, c.y + 9));
    // Help for whatever this town went through before is paid first.
    reliefDaily(w, c);
    c.money = 0;
    collapse(w, a, 'détruit par le feu', false);
    reliefDaily(w, c);
    expect(c.money).toBeCloseTo(0);
    collapse(w, b, 'écroulé dans la secousse', false);
    reliefDaily(w, c);
    const v = c.money;
    expect(v).toBeGreaterThan(0);
    reliefDaily(w, c);
    expect(c.money).toBe(v);
  });
  it('un maire apprend de ses déficits', () => {
    const { w, c, m } = town('lost', 1);
    for (let i = 0; i < 480; i++) {
      w.tick += 144;
      c.money = -2000;
      c.trust = 80;
      purseDaily(w, c);
    }
    expect(purseOfAgent(m)).not.toBe('lost');
  });
  it('une ville ruinée cherche quelqu’un qui sache compter', () => {
    const { w, c, m } = town('steward', 2),
      voter = [...w.people(c.id)].find((a) => a !== m)!;
    const good = credible(c, m, voter);
    Object.assign(m.tr, plain, PEOPLE.lavish[0]);
    expect(good).toBeGreaterThan(0);
    expect(credible(c, m, voter)).toBeLessThan(0);
    c.money = 5000;
    expect(credible(c, m, voter)).toBe(0);
  });
  it('le successeur hérite de la dette, et la ville s’en souvient', () => {
    const { w, c } = town('steady', 2);
    c.pop = 100;
    handover(w, c, 'Une Autre');
    expect(c.tales.at(-1)![1]).toContain('Une Autre laisse une dette');
  });
  it('la tutelle efface la dette, ferme les banques et tient la caisse', () => {
    const { w, c } = town('lavish', 3);
    c.pop = 100;
    rescue(w, c);
    expect(c.money).toBeGreaterThan(abyss(c));
    expect(guarded(w, c)).toBe(true);
    expect(purseOf(w, c)).toBe('steward');
    expect(offer(w, c, 'bank').why).toContain('tutelle');
    w.tick += 144 * 49;
    expect(purseOf(w, c)).toBe('lavish');
  });
});
