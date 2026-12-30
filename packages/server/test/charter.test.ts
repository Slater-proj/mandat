import {
  ADULT,
  ARTICLE_IDS,
  ARTICLES,
  type ArticleId,
  articleOf,
  CHARTER_FROM,
  LEVERS,
  PART,
  PARTS,
  POLICIES,
  PROMISES,
  REVISION,
  SPEECH_THEMES,
  speechLines,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  TONES,
  VOWS,
} from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { charterDaily, liberate, mandateBegins, outcome, pollCost } from '../src/sim/charter.ts';
import { apply } from '../src/sim/commands.ts';
import { elect, forecast } from '../src/sim/council.ts';
import { CRISES } from '../src/sim/crises.ts';
import { step } from '../src/sim/engine.ts';
import { foundersDaily, wish } from '../src/sim/founders.ts';
import { lever } from '../src/sim/levers.ts';
import { install, politicsDaily, spent } from '../src/sim/politics.ts';
import { heading } from '../src/sim/regime.ts';
import { vowDaily } from '../src/sim/speech.ts';
import { canDeclare, militia, slots, unitCost } from '../src/sim/war.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 55);
  base = serialize(w);
}, 300000);
/** A town of some size, governed by the test, with a blank charter and a mandate that has just begun. */
const start = () => {
  const w = deserialize(base),
    c = [...w.cities].sort((a, b) => b.pop - a.pop)[0];
  c.policies = [];
  c.crises = [];
  c.candidates = [];
  c.money = 60000;
  c.rule = 28;
  c.charter.articles = [];
  c.charter.vow = null;
  c.charter.speech = null;
  c.charter.since = w.day;
  c.electionDay = w.day + 48;
  mandateBegins(w, c, false);
  if (!c.council.length) elect(w, c);
  return { w, c };
};
/** Writes an article in, without asking anybody. */
const write = (w: World, c: City, id: ArticleId) => {
  const was = w.divine;
  w.divine = true;
  const r = apply(w, c, { k: 'charter', id, on: true, how: 'council' });
  w.divine = was;
  expect(r.ok, r.msg).toBe(true);
};
const adults = (w: World, c: City) => [...w.people(c.id)].filter((a) => w.age(a) >= ADULT);
/** Everybody holds the same convictions. */
const minds = (w: World, c: City, op: number[]) => {
  for (const a of w.people(c.id)) {
    a.op = [...op];
    a.core = [...op];
  }
};

describe('articles de la charte', () => {
  it('chacun donne et prend, et ne cite que des règles qui existent', () => {
    for (const id of ARTICLE_IDS) {
      const d = articleOf(id);
      expect(d.good.length, id).toBeGreaterThan(0);
      expect(d.bad.length, id).toBeGreaterThan(0);
      for (const k in d.fx) expect(k in LEVERS, `${id} ${k}`).toBe(true);
      for (const l of [d.holds, ...(d.bars ?? [])]) if (l) expect(POLICIES[l], `${id} ${l}`).toBeTruthy();
      if (d.holds) expect(d.bars ?? [], id).not.toContain(d.holds);
      expect(Object.values(d.vec).some((v) => v > 0) && Object.values(d.vec).some((v) => v < 0), id).toBe(true);
      // Exclusions work both ways.
      for (const o of d.not) expect(articleOf(o as ArticleId).not, `${id} ${o}`).toContain(id);
    }
    // No line of thought gets every rule it likes: each axis is served by articles that contradict something else.
    expect(new Set(ARTICLE_IDS.map((k) => ARTICLES[k].theme)).size).toBe(5);
  });
  it('une seule modification par mandat, et la suivante coûte du crédit', () => {
    const { w, c } = start();
    minds(w, c, [60, 0, 0, 0, 0]);
    for (const a of w.people(c.id)) a.trust = 70;
    c.trust = 70;
    expect(apply(w, c, { k: 'charter', id: 'green', on: true, how: 'council' }).ok).toBe(true);
    expect(c.charter.articles.map((q) => q.id)).toEqual(['green']);
    expect(c.charter.right).toBe(false);
    minds(w, c, [0, 0, 0, 0, 60]);
    for (const a of w.people(c.id)) a.trust = 70;
    const before = adults(w, c).reduce((s, a) => s + a.trust, 0);
    expect(apply(w, c, { k: 'charter', id: 'press', on: true, how: 'council' }).ok).toBe(true);
    expect(adults(w, c).reduce((s, a) => s + a.trust, 0)).toBeLessThan(before);
    expect(apply(w, c, { k: 'charter', id: 'property', on: true, how: 'council' }).msg).toContain('jours');
    // A new mandate gives a new right.
    mandateBegins(w, c, true);
    expect(c.charter.right).toBe(true);
  });
  it('sans confiance, pas de seconde révision', () => {
    const { w, c } = start();
    c.charter.right = false;
    c.trust = REVISION.need - 5;
    const r = apply(w, c, { k: 'charter', id: 'green', on: true, how: 'council' });
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('confiance');
  });
  it('deux articles contradictoires ne cohabitent pas : le nouveau chasse l’ancien', () => {
    const { w, c } = start();
    write(w, c, 'property');
    write(w, c, 'requisition');
    expect(c.charter.articles.map((q) => q.id)).toEqual(['requisition']);
    write(w, c, 'levy');
    write(w, c, 'peace');
    expect(c.charter.articles.map((q) => q.id)).toEqual(['requisition', 'peace']);
    // The ordinance the old article guaranteed cannot survive the new one.
    expect(c.policies).not.toContain('conscription');
  });
  it('un article garantit ou interdit des ordonnances', () => {
    const { w, c } = start();
    c.policies = ['press', 'cult'];
    write(w, c, 'press');
    expect(c.policies).toEqual(['freePress']);
    expect(apply(w, c, { k: 'policy', id: 'freePress', on: false }).msg).toContain('charte');
    expect(apply(w, c, { k: 'policy', id: 'press', on: true }).ok).toBe(false);
    expect(apply(w, c, { k: 'force', id: 'press' }).msg).toContain('charte');
  });
  it('le conseil et les habitants votent selon leurs convictions, comme annoncé', () => {
    const { w, c } = start();
    for (const a of w.people(c.id)) a.trust = 50;
    c.trust = 50;
    minds(w, c, [0, 0, 0, 70, 0]);
    expect(outcome(w, c, 'secular', true)[1]).toBeLessThan(20);
    expect(outcome(w, c, 'creed', true)[1]).toBeGreaterThan(80);
    const r = apply(w, c, { k: 'charter', id: 'secular', on: true, how: 'people' });
    expect(r.ok).toBe(false);
    expect(c.charter.right).toBe(true);
    expect(apply(w, c, { k: 'charter', id: 'creed', on: true, how: 'people' }).msg).toContain('jours');
    c.charter.wait = 0;
    const money = c.money;
    expect(apply(w, c, { k: 'charter', id: 'creed', on: true, how: 'people' }).ok).toBe(true);
    expect(money - c.money).toBe(pollCost(c));
    expect(c.charter.creed).toBeGreaterThan(0);
  });
  it('une démocratie demande, un pouvoir fort signe et le paie en colère', () => {
    const { w, c } = start();
    minds(w, c, [0, -60, 0, 0, 60]);
    expect(apply(w, c, { k: 'charter', id: 'strong', on: true, how: 'decree' }).ok).toBe(false);
    c.rule = 70;
    c.dissent = 20;
    const trust = adults(w, c).reduce((s, a) => s + a.trust, 0);
    expect(apply(w, c, { k: 'charter', id: 'strong', on: true, how: 'decree' }).ok).toBe(true);
    expect(c.dissent).toBeGreaterThan(30);
    expect(adults(w, c).reduce((s, a) => s + a.trust, 0)).toBeLessThan(trust);
    // Those who lost go to court, and the mayor has to answer.
    c.player = 1;
    c.charter.suit!.day = w.day;
    charterDaily(w, c);
    const k = c.crises.find((q) => q.key === 'charter')!;
    expect(k).toBeTruthy();
    CRISES.charter.choices[1].fx(w, c, k);
    expect(c.charter.articles).toHaveLength(0);
  });
  it('la charte pèse sur le régime, et une révolution emporte ce qui était autoritaire', () => {
    const { w, c } = start(),
      rest = heading(w, c);
    write(w, c, 'strong');
    expect(heading(w, c)).toBeGreaterThan(rest + 6);
    write(w, c, 'levy');
    write(w, c, 'green');
    liberate(w, c);
    expect(c.charter.articles.map((q) => q.id)).toEqual(['green']);
    c.policies = [];
    write(w, c, 'people');
    expect(heading(w, c)).toBeLessThan(rest - 6);
  });
  it('un exécutif fort passe avec un tiers des voix, l’initiative citoyenne fait payer chaque ordonnance', () => {
    const { w, c } = start(),
      count = () =>
        Object.values(forecast(w, c)).filter((n) => n >= (c.council.length ? Math.ceil(c.council.length / 3) : 0))
          .length;
    expect(c.council.length).toBeGreaterThan(0);
    minds(w, c, [70, 0, 0, 0, 0]);
    for (const a of w.people(c.id)) a.trust = 60;
    write(w, c, 'people');
    const money = c.money;
    expect(apply(w, c, { k: 'policy', id: 'recycling', on: true }).ok).toBe(true);
    expect(money - c.money).toBeGreaterThan(c.pop);
    expect(apply(w, c, { k: 'force', id: 'cctv' }).ok).toBe(false);
    write(w, c, 'strong');
    expect(count()).toBeGreaterThan(0);
  });
});
describe('effets des articles sur la ville', () => {
  it('la règle d’or garde deux jours de dépenses, sauf pour l’eau, l’énergie, les services et la sécurité', () => {
    const { w, c } = start();
    write(w, c, 'golden');
    c.expense = { Services: 5000 };
    c.money = 10400;
    const free = [...w.owner.keys()].filter((i) => w.owner[i] === c.id + 1 && !w.at[i] && !w.road[i] && !w.zone[i]),
      tries = (type: string) => {
        const seen = new Set<string>();
        for (const i of free) {
          const m = c.money,
            r = apply(w, c, { k: 'build', type, x: i % 160, y: Math.floor(i / 160) });
          if (r.ok) {
            c.money = m;
            return 'ok';
          }
          seen.add(r.msg);
        }
        return [...seen].join(' | ');
      };
    expect(tries('culture')).toContain('Règle d’or');
    expect(tries('clinic')).toBe('ok');
    expect(tries('police')).toBe('ok');
    expect(tries('wind')).toBe('ok');
  });
  it('les armes : milices, casernes, prix et guerre suivent la charte', () => {
    const { w, c } = start(),
      price = unitCost(w, c, 'inf'),
      raised = militia(c, true);
    write(w, c, 'pro');
    expect(unitCost(w, c, 'inf')).toBeGreaterThan(price * 1.2);
    expect(militia(c, true)).toBeLessThanOrEqual(Math.ceil(raised / 2));
    write(w, c, 'levy');
    expect(unitCost(w, c, 'inf')).toBeLessThan(price);
    expect(militia(c, true)).toBeGreaterThan(raised);
    write(w, c, 'peace');
    const o = w.cities.find((q) => q.founded && q !== c)!;
    w.units.set(999999, { ...([...w.units.values()][0] ?? {}), id: 999999, city: c.id, k: 'inf' } as never);
    o.pop = 200;
    expect(canDeclare(w, c, o)).toContain('Ville de paix');
    w.units.delete(999999);
    expect(slots(w, c)).toBeTruthy();
    expect(lever(c, 'slots')).toBeCloseTo(0.6);
  });
  it('deux mandats : il faut la confiance de la ville pour un troisième, et partir ainsi n’est pas une défaite', () => {
    const { w, c } = start(),
      p = w.players[0];
    p.city = c.id;
    c.player = p.id;
    write(w, c, 'limit');
    c.mandate = 1;
    c.trust = 30;
    expect(spent(c)).toBe(false);
    c.mandate = 2;
    expect(spent(c)).toBe(true);
    c.trust = 60;
    expect(spent(c)).toBe(false);
    c.trust = 30;
    c.candidates = [];
    c.electionDay = w.day + 8;
    politicsDaily(w, c);
    expect(c.charter.out).toBe(true);
    expect(c.candidates.some((k) => k.player === p.id)).toBe(false);
    install(w, c, 0, c.candidates[0].id, []);
    expect(p.city).toBe(-1);
    expect(p.ban).toBeLessThanOrEqual(w.day);
    expect(p.anchor[c.id]).toBeGreaterThan(25);
    expect(c.charter.out).toBe(false);
  });
  it('des mandats longs durent moitié plus, à partir du suivant', () => {
    const { w, c } = start(),
      day = c.electionDay;
    write(w, c, 'long');
    expect(c.electionDay).toBe(day);
    install(w, c, c.player, c.mayorAgent, [], true);
    expect(c.electionDay - w.day).toBe(Math.round(w.opts.term * 24 * 1.5));
  });
});
describe('discours d’investiture', () => {
  const speak = (w: World, c: City, tone: keyof typeof TONES, theme: keyof typeof SPEECH_THEMES, vow = '') => {
    w.tick = Math.floor(w.tick / TICKS_PER_DAY) * TICKS_PER_DAY + 12 * TICKS_PER_HOUR;
    return apply(w, c, { k: 'address', tone, theme, vow });
  };
  /** Until the last word, and a little more. */
  const listen = (w: World, c: City) => {
    let most = 0;
    while (c.charter.speech && c.charter.speech.heard < PARTS.length) {
      step(w, { present: () => true });
      most = Math.max(most, [...w.people(c.id)].filter((a) => a.act === 'listen').length);
    }
    return most;
  };
  it('tous les textes existent, sans dépendre du genre du maire', () => {
    for (const p in PROMISES) expect(VOWS[p], p).toContain('$');
    for (const tone of Object.keys(TONES) as (keyof typeof TONES)[])
      for (const theme of Object.keys(SPEECH_THEMES) as (keyof typeof SPEECH_THEMES)[]) {
        expect(PROMISES[SPEECH_THEMES[theme].about]).toBeTruthy();
        for (let m = 0; m < 3; m++) {
          const l = speechLines({ tone, theme, vow: 'housing', days: 30, mandate: m }, 1);
          expect(l).toHaveLength(PARTS.length);
          for (const t of l) expect(t.length).toBeGreaterThan(8);
          expect(l[2]).toContain('30');
        }
      }
  });
  it('la place se remplit, écoute, et la ville garde quelque chose de la soirée', () => {
    const { w, c } = start();
    expect(speak(w, c, 'unite', 'care').ok).toBe(true);
    expect(speak(w, c, 'firm', 'order').ok).toBe(false);
    const most = listen(w, c),
      s = c.charter.speech!;
    expect(most).toBeGreaterThan(Math.min(20, c.pop * 0.06));
    expect(s.crowd).toBeGreaterThan(5);
    expect(s.shares).toHaveLength(PARTS.length);
    expect(Math.sign(c.charter.glow)).toBe(Math.sign(s.won - 50) + 0);
    expect(w.news.some((n) => n.big && n.text.includes(speechLines(s, c.id)[1]))).toBe(true);
    // The square empties afterwards.
    for (let i = 0; i < PART * 8; i++) step(w, { present: () => true });
    expect([...w.people(c.id)].filter((a) => a.act === 'listen').length).toBeLessThan(most / 2);
  });
  it('les mêmes mots sont applaudis ici et sifflés là', () => {
    const heard = [80, -80].map((v) => {
      const { w, c } = start();
      minds(w, c, [0, v, 0, 0, -v]);
      speak(w, c, 'firm', 'order');
      listen(w, c);
      return c.charter.speech!.won;
    });
    expect(heard[0]).toBeGreaterThan(65);
    expect(heard[1]).toBeLessThan(35);
  });
  it('un bon discours aide le vote qui suit', () => {
    const { w, c } = start();
    const a = outcome(w, c, 'limit', true)[1];
    c.charter.glow = 8;
    expect(outcome(w, c, 'limit', true)[1]).toBeGreaterThan(a);
  });
  it('une promesse faite sur la place est jugée, et la facile rapporte peu', () => {
    const tell = (kept: boolean, easy: boolean) => {
      const { w, c } = start();
      for (const a of w.people(c.id)) a.trust = 50;
      c.charter.vow = { p: 'lowTaxes', due: w.day, easy };
      c.taxes.income = kept ? 6 : 12;
      vowDaily(w, c);
      expect(c.charter.vow).toBeNull();
      return adults(w, c)[0].trust - 50;
    };
    expect(tell(true, false)).toBeGreaterThan(tell(true, true));
    expect(tell(true, true)).toBeGreaterThan(0);
    expect(tell(false, false)).toBeLessThan(0);
  });
  it('passé les premiers jours du mandat, on ne fait plus de discours d’investiture', () => {
    const { w, c } = start();
    c.charter.since = w.day - 20;
    expect(speak(w, c, 'dream', 'work').ok).toBe(false);
  });
});
describe('la charte dans la vie de la région', () => {
  it('un village n’a pas de charte, et rien ne presse le nouveau maire', () => {
    const { w, c } = withPlayer(3);
    charterDaily(w, c);
    expect(c.charter.since).toBe(-1);
    expect(apply(w, c, { k: 'charter', id: 'green', on: true, how: 'people' }).msg).toContain(`${CHARTER_FROM}`);
    expect(cityDTO(w, c, w.players[0], false).charter.desk?.open).toBe(false);
  });
  it('les maires autonomes parlent, puis écrivent selon leurs convictions', () => {
    const { w, c } = start();
    c.player = 0;
    c.mind = 'shepherd';
    c.persona = { eco: 70, security: -30, social: 40, tradition: -20, liberty: 10, honest: 80, skill: 80 };
    const green = wish(w, c, 'green');
    expect(green).toBeGreaterThan(wish(w, c, 'hunt') + 20);
    expect(green).toBeGreaterThan(wish(w, c, 'strong'));
    minds(w, c, [50, 0, 20, 0, 20]);
    for (let d = 0; d < 40 && (c.charter.right || !c.charter.spoke); d++) {
      foundersDaily(w, c);
      w.tick += TICKS_PER_DAY;
    }
    expect(c.charter.spoke).toBe(true);
    expect(c.charter.right).toBe(false);
    expect(c.charter.articles[0].by).toBe(c.mayorName);
  });
  it('en quelques mois, les villes n’écrivent pas toutes la même charte, et le monde rechargé continue à l’identique', () => {
    const w = deserialize(base);
    run(w, 5);
    const big = w.cities.filter((c) => c.founded && c.pop > 80),
      all = big.map((c) => c.charter.articles.map((q) => q.id).join());
    expect(big.every((c) => c.charter.since >= 0)).toBe(true);
    // A mayor who has just taken office has not spoken yet.
    expect(big.filter((c) => c.charter.speech).length).toBeGreaterThan(big.length / 2);
    expect(new Set(all).size).toBeGreaterThan(1);
    // Reloaded in the middle of a speech.
    const c = big[0];
    c.charter.since = w.day;
    c.charter.spoke = false;
    expect(apply(w, c, { k: 'address', tone: 'humble', theme: 'care', vow: 'schooling' }).ok).toBe(true);
    for (let i = 0; i < 2 * TICKS_PER_DAY && c.charter.speech!.heard !== 1; i++) step(w, { present: () => false });
    expect(c.charter.speech!.heard).toBe(1);
    const k = deserialize(serialize(w));
    run(w, 1);
    run(k, 1);
    // Not `toBe`: a failure would print two whole worlds.
    same(serialize(k), serialize(w));
    expect(c.charter.speech!.heard).toBe(PARTS.length);
  }, 120000);
  it('un étranger voit la charte, pas les coulisses du vote', () => {
    const { w, c } = start(),
      o = cityDTO(w, c, null, false);
    expect(o.charter.articles).toEqual([]);
    expect(o.charter.desk).toBeUndefined();
  });
});
