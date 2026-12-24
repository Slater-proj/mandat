import { MEASURES, TICKS_PER_DAY, type WrathId } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { answerThreat, powersDaily, powersTick, talkOdds, threaten } from '../src/sim/powers.ts';
import { questAct } from '../src/sim/quest.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { brew, raging, strain } from '../src/sim/wrath.ts';
import { run, withPlayer } from './helpers.ts';

/** The same grown town for every disaster, so that only the sky differs. */
const town = (() => {
  const w = createWorld(11);
  w.opts.wrath = 0;
  w.opts.powers = 0;
  run(w, 40);
  return serialize(w);
})();
const strike = (k: WrathId, days: number, ready = false) => {
  const w = deserialize(town),
    c = [...w.cities].sort((a, b) => b.pop - a.pop)[0],
    pop = c.pop;
  c.money = 90000;
  const q = brew(w, k, c, 1);
  // Right over the town, and staying there: luck has no say in the comparison.
  if (k === 'hurricane') Object.assign(q, { x: c.x, y: c.y, dx: 0, dy: 0 });
  // Nobody else decides here.
  for (const o of w.cities) o.player = 999;
  if (ready)
    for (const [m, d] of Object.entries(MEASURES))
      if ((d.on as readonly string[]).includes(k))
        // The count of damage covers the whole region, so every town gets ready.
        for (const o of w.cities) {
          o.money = 90000;
          apply(w, o, { k: 'measure', id: m as never });
        }
  run(w, days, true);
  return { w, c, q, pop };
};

describe('grandes catastrophes', () => {
  it('un ouragan abîme, et une ville préparée s’en sort mieux', () => {
    const bad = strike('hurricane', 7),
      good = strike('hurricane', 7, true);
    expect(bad.q.hurt).toBeGreaterThan(5);
    expect(bad.w.wrath).toBeNull();
    expect(bad.c.endured).toBe(1);
    // What is left of the walls that stood before: how much was built meanwhile says nothing about the storm.
    const old = [...deserialize(town).buildings.values()].filter((b) => !b.dead).map((b) => b.id),
      left = (s: typeof bad) => old.reduce((n, id) => n + (s.w.buildings.get(id)?.hp ?? 0), 0);
    expect(left(good)).toBeGreaterThan(left(bad));
  });
  it('une tornade ne détruit qu’un couloir', () => {
    const { w, q } = strike('tornado', 1);
    expect(w.wrath).toBeNull();
    expect(q.hurt).toBeLessThan(w.buildings.size * 0.35);
  });
  it('le grand froid glace le thermomètre et charge le réseau', () => {
    const w = deserialize(town),
      c = w.cities.find((o) => o.founded)!;
    brew(w, 'freeze', c, 1);
    run(w, 1);
    expect(raging(w, 'freeze')).toBe(true);
    expect(w.weather.temp).toBeLessThan(-3);
    c.measures = [];
    c.money = 50000;
    const wild = strain(w, c).power;
    apply(w, c, { k: 'measure', id: 'ration' });
    expect(strain(w, c).power).toBeLessThan(wild);
  });
  it('le déluge gorge le sol, la canicule le dessèche', () => {
    const d = deserialize(town);
    d.wet = 30;
    brew(d, 'deluge', undefined, 1);
    run(d, 1);
    expect(d.wet).toBeGreaterThan(75);
    const s = deserialize(town);
    brew(s, 'scorch', undefined, 1);
    run(s, 1);
    expect(s.weather.temp).toBeGreaterThan(29);
  });
  it('le déluge abîme les maisons, moins derrière des sacs de sable', () => {
    const bad = strike('deluge', 4),
      good = strike('deluge', 4, true);
    expect(bad.q.hurt).toBeGreaterThan(3);
    expect(good.q.hurt).toBeLessThan(bad.q.hurt);
  });
  it('un ordre inutile ou donné deux fois est refusé', () => {
    const w = deserialize(town),
      c = w.cities.find((o) => o.founded)!;
    c.money = 90000;
    expect(apply(w, c, { k: 'measure', id: 'warm' }).ok).toBe(false);
    brew(w, 'freeze', c);
    expect(apply(w, c, { k: 'measure', id: 'cool' }).ok).toBe(false);
    expect(apply(w, c, { k: 'measure', id: 'warm' }).ok).toBe(true);
    expect(apply(w, c, { k: 'measure', id: 'warm' }).ok).toBe(false);
  });
  it('une catastrophe en cours survit à une sauvegarde', () => {
    const w = deserialize(town);
    brew(w, 'hurricane', undefined, 6);
    run(w, 1);
    const again = deserialize(serialize(w));
    run(w, 1);
    run(again, 1);
    expect(serialize(again)).toBe(serialize(w));
  });
});

describe('puissances étrangères', () => {
  const menace = () => {
    const w = deserialize(town),
      c = [...w.cities].sort((a, b) => b.pop - a.pop)[0];
    c.money = 200000;
    c.player = 999;
    return { w, c, t: threaten(w, c, 3) };
  };
  it('payer éloigne la menace, et coûte', () => {
    const { w, c, t } = menace(),
      m = c.money;
    expect(answerThreat(w, c, 'pay').ok).toBe(true);
    expect(c.money).toBe(m - t.tribute);
    expect(w.threat).toBeNull();
    expect(c.stood).toBe(1);
  });
  it('une ogive et des alliés rendent la négociation plus sûre', () => {
    const { w, c, t } = menace(),
      p = talkOdds(w, c, t);
    c.heads = 1;
    c.allies = [1];
    expect(talkOdds(w, c, t)).toBeGreaterThan(p + 0.3);
  });
  it('refuser, c’est tenir cinq jours sous les missiles, sans commerce', () => {
    const { w, c } = menace();
    expect(answerThreat(w, c, 'refuse').ok).toBe(true);
    expect(apply(w, c, { k: 'spot', r: 'steel', n: 5, buy: true }).msg).toContain('Blocus');
    w.threat!.force = 200;
    const t = w.threat!;
    for (let i = 0; i < 5 * TICKS_PER_DAY; i++) {
      w.tick++;
      powersTick(w);
    }
    powersDaily(w, () => true);
    expect(t.hit + t.shot).toBeGreaterThan(5);
    expect(w.threat).toBeNull();
    expect(c.founded).toBe(true);
  });
  it('sans réponse, le délai passe et les frappes commencent', () => {
    const { w } = menace();
    w.tick += 6 * TICKS_PER_DAY;
    powersDaily(w, () => true);
    expect(w.threat!.stage).toBe('strikes');
  });
});

describe('campagnes en actes et horizon sans fin', () => {
  const start = (id: 'blackgold' | 'wildsky' | 'horizon' | 'empire') => {
    const s = withPlayer(8);
    expect(questAct(s.w, s.p, { k: 'quest', id }).ok).toBe(true);
    questAct(s.w, s.p, { k: 'scene', choice: 0 });
    return s;
  };
  it('un acte se termine quand la ville a vraiment ce qu’il demande', () => {
    const { w, c, p } = start('blackgold');
    run(w, 3, true);
    expect(p.quest).toMatchObject({ step: 0, scene: false });
    for (const v of w.veins.slice(0, 3)) v.known |= 1;
    const q = p.quest!;
    q.list = q.list.filter((a) => a.m === 'veins');
    const m = c.money;
    run(w, 1, true);
    expect(q).toMatchObject({ step: 1, scene: true });
    expect(c.money).toBeGreaterThan(m + 3000);
  });
  it('le ciel frappe quand la campagne l’exige', () => {
    const { w, p } = start('wildsky');
    w.opts.wrath = 0;
    p.quest!.step = 1;
    run(w, 6, true);
    expect(w.wrath?.k ?? 'hurricane').toBe('hurricane');
    expect(w.wrath || w.cities[0].endured).toBeTruthy();
  });
  it('l’horizon s’éloigne toujours, sans jamais finir', () => {
    const { w, c, p } = start('horizon'),
      q = p.quest!;
    expect(q.list).toHaveLength(3);
    for (let i = 0; i < 6; i++) {
      q.list = [{ m: 'pop', v: 0, text: 'déjà fait' }];
      q.scene = false;
      q.since = -9;
      c.pop = Math.max(c.pop, 80);
      run(w, 1, true);
      expect(q.step).toBe(i + 1);
      expect(q.list.length).toBeGreaterThan(0);
    }
    expect(p.quest).toBe(q);
    expect(q.ending).toBe('');
  });
});
