import { AXES, MEDIA, MEDIA_ACTS, MEDIA_CHOICES } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { apply } from '../src/sim/commands.ts';
import { fog, follows, handler, mediaDaily, pressDTO, swayed, titleOf, truth } from '../src/sim/media.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

/** One region grown once, and a fresh copy of it for every test. The town is the player's, big enough for three titles. */
const grown = (() => {
  let json = '';
  return () => {
    if (!json) {
      const { w } = withPlayer(42);
      run(w, 24);
      json = serialize(w);
    }
    const w = deserialize(json),
      c = w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0];
    w.players[0].city = c.id;
    for (const q of w.cities) q.player = q === c ? w.players[0].id : 0;
    for (const m of MEDIA) c.pop = Math.max(c.pop, m.from);
    c.money = 60_000;
    c.dirt = 0;
    c.policies = c.policies.filter((p) => !['press', 'freePress', 'transparency'].includes(p));
    // Nor any article of its charter about the press: the tests add it when they need it.
    c.charter.articles = c.charter.articles.filter((a) => a.id !== 'press');
    c.press = { l: [], dig: null, noise: 0 };
    return { w, c };
  };
})();
/** `n` nights in the newsrooms alone, in a town whose life does not change. */
const nights = (w: World, c: City, n: number) => {
  for (let i = 0; i < n; i++) {
    mediaDaily(w, c);
    w.tick += 144;
  }
};
const adults = (w: World, c: City) => [...w.people(c.id)].filter((a) => w.age(a) >= 18);

describe('médias', () => {
  it('chacun choisit sa une, et la raconte à sa manière', () => {
    const { w, c } = grown();
    nights(w, c, 3);
    w.news = [];
    w.say(c.id, 'city', 'Le chantier commence : Ferme');
    w.say(c.id, 'crime', 'Un cambriolage rue des Lilas');
    w.say(c.id, 'science', 'La ville découvre la fibre');
    c.press.l[0].tone = 0;
    c.press.l[1].tone = 60;
    c.press.l[2].tone = -60;
    const l = pressDTO(w, c, true).l.map((q) => q.title);
    expect(new Set(l.map((t) => t.slice(0, 12))).size).toBe(3);
    for (const t of l) expect(t.split(' : ').length).toBeLessThan(3);
  });
  it('naissent avec la ville : un journal, une radio, puis une télévision', () => {
    const { w, c } = grown();
    c.pop = 100;
    nights(w, c, 3);
    expect(c.press.l).toHaveLength(1);
    c.pop = MEDIA[2].from;
    nights(w, c, 2);
    expect(c.press.l).toHaveLength(3);
    expect(new Set([0, 1, 2].map((m) => titleOf(c, m))).size).toBe(3);
    // Three real people run them.
    const chiefs = c.press.l.map((q) => q.chief);
    expect(new Set(chiefs).size).toBe(3);
    for (const id of chiefs) expect(w.agents.get(id)?.city).toBe(c.id);
  });
  it('ont de vrais lecteurs, comptés chaque nuit', () => {
    const { w, c } = grown();
    nights(w, c, 8);
    const n = [0, 0, 0],
      l = adults(w, c);
    for (const a of l) {
      const m = follows(w, c, a);
      if (m >= 0) n[m]++;
    }
    expect(Math.min(...n)).toBeGreaterThan(0);
    for (let m = 0; m < 3; m++) expect(Math.abs(c.press.l[m].reach - (100 * n[m]) / l.length)).toBeLessThan(6);
  });
  it('un titre indépendant dit la vérité, un titre municipal la maquille et perd son crédit', () => {
    const { w, c } = grown();
    nights(w, c, 3);
    c.mood = 30;
    c.trust = 30;
    c.crime = 50;
    c.press.l[1].own = 'town';
    // Newsrooms alone are compared here, not the opinions of whoever happens to run this one.
    w.agents.get(c.press.l[0].chief)!.trust = 50;
    nights(w, c, 40);
    const [free, town] = c.press.l;
    expect(truth(c)).toBeLessThan(-40);
    expect(free.tone).toBeLessThan(-30);
    expect(town.tone).toBeGreaterThan(50);
    expect(free.cred - town.cred).toBeGreaterThan(40);
  });
  it('ne pèsent que sur ceux qui les suivent et les croient', () => {
    const { w, c } = grown();
    nights(w, c, 3);
    for (const q of c.press.l) Object.assign(q, { tone: 80, cred: 80 });
    const l = adults(w, c),
      up = l.map((a) => swayed(w, c, a));
    expect(Math.max(...up)).toBeGreaterThan(3);
    expect(Math.max(...up)).toBeLessThan(9);
    for (const a of l) if (follows(w, c, a) < 0) expect(swayed(w, c, a)).toBe(0);
    for (const q of c.press.l) q.cred = 5;
    expect(Math.max(...l.map((a) => swayed(w, c, a)))).toBeLessThan(0.5);
  });
  it('là où personne ne croit les nouvelles, les rumeurs durent', () => {
    const { w, c } = grown();
    nights(w, c, 3);
    for (const q of c.press.l) Object.assign(q, { reach: 30, cred: 85 });
    const good = fog(c);
    for (const q of c.press.l) q.cred = 10;
    expect(fog(c)).toBeGreaterThan(good + 0.5);
  });
});

describe('enquêtes', () => {
  /** Somebody already asks questions about a town hall that has something to hide. */
  const watched = () => {
    const { w, c } = grown();
    nights(w, c, 3);
    c.dirt = 45;
    c.press.dig = { m: 0, who: c.press.l[0].chief, p: 0, dirt: 45 };
    return { w, c };
  };
  it('n’accusent jamais une mairie propre', () => {
    const { w, c } = grown();
    nights(w, c, 120);
    expect(c.press.dig).toBeNull();
    expect(c.scandals).toBe(0);
  });
  it('naissent quand il y a quelque chose à trouver, et finissent en scandale', () => {
    const { w, c } = grown();
    nights(w, c, 3);
    let n = 0;
    while (!c.press.dig && n++ < 900) {
      c.dirt = 60;
      nights(w, c, 1);
    }
    expect(c.press.dig).not.toBeNull();
    const was = c.scandals;
    for (let i = 0; i < 12 && c.press.dig; i++) nights(w, c, 1);
    expect(c.press.dig).toBeNull();
    expect(c.scandals).toBe(was + 1);
    expect(w.news.some((q) => q.city === c.id && /publie l’enquête/.test(q.text))).toBe(true);
  });
  it('s’éteignent si la mairie se met en règle', () => {
    const { w, c } = watched();
    c.dirt = 0;
    nights(w, c, 1);
    expect(c.press.dig).toBeNull();
    expect(c.scandals).toBe(0);
  });
  it('tout dire avant la parution coûte moins qu’un scandale', () => {
    const { w, c } = watched(),
      boost = c.boost;
    c.secret = 3000;
    expect(apply(w, c, { k: 'media', m: 0, v: 'talk' }).ok).toBe(true);
    expect(c.press.dig).toBeNull();
    expect(c.scandals).toBe(0);
    expect(c.dirt).toBeLessThan(20);
    expect(boost - c.boost).toBeLessThan(9);
  });
  it('faire pression enterre l’article, mais quelqu’un s’en souvient et cela finit souvent par se savoir', () => {
    let known = 0;
    for (let i = 0; i < 24; i++) {
      const { w, c } = watched(),
        who = w.agents.get(c.press.dig!.who)!;
      w.rng.state = Math.imul(i + 1, 0x9e3779b1) >>> 0;
      expect(apply(w, c, { k: 'media', m: 0, v: 'gag' }).ok).toBe(true);
      expect(c.press.dig).toBeNull();
      expect(who.mem.some((e) => /enterrée/.test(e.t))).toBe(true);
      if (c.dirt > 50) known++;
    }
    expect(known).toBeGreaterThan(5);
    expect(known).toBeLessThan(20);
  });
  it('la charte protège les rédactions, et sans enquête il n’y a rien à enterrer', () => {
    const { w, c } = watched();
    expect(apply(w, c, { k: 'media', m: 1, v: 'gag' }).ok).toBe(false);
    c.charter.articles.push({ ...c.charter.articles[0], id: 'press' });
    expect(apply(w, c, { k: 'media', m: 0, v: 'gag' }).ok).toBe(false);
    expect(apply(w, c, { k: 'media', m: 0, v: 'buy' }).ok).toBe(false);
  });
  it('seule la mairie visée sait qu’on enquête sur elle', () => {
    const { w, c } = watched();
    expect(pressDTO(w, c, true).dig?.about).toBeTruthy();
    expect(pressDTO(w, c, false).dig).toBeNull();
    expect(cityDTO(w, c, null, false).press.dig).toBeNull();
    expect(cityDTO(w, c, w.players[0], false).press.dig).not.toBeNull();
  });
});

describe('gestes du maire', () => {
  it('chacun a un nom et une explication', () => {
    for (const v of MEDIA_ACTS) expect(MEDIA_CHOICES[v].desc.length).toBeGreaterThan(40);
  });
  it('la publicité adoucit la ligne, coûte, et ne se répète pas chaque jour', () => {
    const { w, c } = grown();
    nights(w, c, 6);
    const q = c.press.l[0],
      { tone, cred } = q,
      cash = c.money,
      r = apply(w, c, { k: 'media', m: 0, v: 'ads' });
    expect(r.ok).toBe(true);
    expect(c.money).toBe(cash - r.cost);
    expect(q.cred).toBeLessThan(cred);
    nights(w, c, 4);
    expect(q.tone).toBeGreaterThan(tone + 2);
    expect(apply(w, c, { k: 'media', m: 0, v: 'ads' }).ok).toBe(false);
  });
  it('racheter puis libérer un titre : l’argent sort, les épris de liberté jugent', () => {
    const { w, c } = grown();
    nights(w, c, 3);
    const fan = adults(w, c).find((a) => a.op[AXES.indexOf('liberty')] > 25)!,
      trust = fan.trust;
    expect(apply(w, c, { k: 'media', m: 2, v: 'free' }).ok).toBe(false);
    expect(apply(w, c, { k: 'media', m: 2, v: 'buy' }).ok).toBe(true);
    expect(c.press.l[2].own).toBe('town');
    expect(fan.trust).toBeLessThan(trust);
    expect(apply(w, c, { k: 'media', m: 2, v: 'free' }).ok).toBe(true);
    expect(c.press.l[2].own).toBe('free');
  });
  it('une diversion couvre les critiques quelques jours, et le titre y perd', () => {
    const { w, c } = grown();
    nights(w, c, 3);
    for (const q of c.press.l) Object.assign(q, { tone: -80, cred: 80 });
    const l = adults(w, c),
      sum = () => l.reduce((s, a) => s + swayed(w, c, a), 0),
      was = sum();
    apply(w, c, { k: 'media', m: 1, v: 'divert' });
    expect(c.press.l[1].cred).toBeLessThan(70);
    expect(sum()).toBeGreaterThan(was * 0.5);
    expect(apply(w, c, { k: 'media', m: 0, v: 'divert' }).ok).toBe(false);
  });
  it('un maire honnête parle, un autre fait pression', () => {
    const { w, c } = grown();
    nights(w, c, 9);
    c.press.dig = { m: 0, who: c.press.l[0].chief, p: 60, dirt: 40 };
    expect(handler(w, c, 80)).toEqual({ m: 0, v: 'talk' });
    expect(handler(w, c, 20)).toEqual({ m: 0, v: 'gag' });
  });
});

describe('sauvegarde', () => {
  it('garde les rédactions, et en donne à un monde qui n’en avait pas', () => {
    const { w, c } = grown();
    nights(w, c, 5);
    const back = deserialize(serialize(w));
    expect(back.cities[c.id].press).toEqual(c.press);
    const old = JSON.parse(serialize(w));
    for (const q of old.cities) delete q.press;
    const young = deserialize(JSON.stringify(old));
    expect(young.cities[c.id].press.l).toEqual([]);
    run(young, 3);
    expect(young.cities[c.id].press.l.length).toBeGreaterThan(0);
    sound(young);
  });
});
