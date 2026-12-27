import { type Command, POLICIES } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { cityDTO } from '../src/dto.ts';
import { apply } from '../src/sim/commands.ts';
import { elect, forecast } from '../src/sim/council.ts';
import { ISSUE } from '../src/sim/gazette.ts';
import { doubt, gossip, rumoursDaily, whisper } from '../src/sim/rumours.ts';
import type { City, Player, World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A neighbour with real inhabitants, handed over to the player. */
function town(days = 40) {
  const { w, p } = withPlayer(7);
  run(w, days);
  const c = [...w.cities].filter((q) => !q.player).sort((a, b) => b.pop - a.pop)[0];
  w.cities[0].player = 0;
  c.player = p.id;
  c.mayorAgent = 0;
  c.mayorName = p.name;
  p.city = c.id;
  c.money = 50000;
  if (!c.council.length) elect(w, c);
  return { w, c, p };
}
const T = town();
const fresh = () => structuredCloneTown(T);
/** Same town for every test: only what the test changes is reset. */
function structuredCloneTown({ w, c, p }: { w: World; c: City; p: Player }) {
  w.rumours = [];
  for (const a of w.agents.values()) a.rum = [];
  c.candidates = [];
  c.debate = null;
  c.cool = {};
  c.policies = [];
  // What this town once wrote in its charter would refuse some of the texts put to the vote.
  c.charter.articles = [];
  c.money = 50000;
  c.taxes = { income: 9, property: 9, business: 9 };
  for (const s of c.council) s.fav = 0;
  return { w, c, p };
}
const people = (w: World, c: City) => [...w.people(c.id)].filter((a) => w.age(a) > 18);

describe('rumeurs', () => {
  it('passe de bouche en bouche, se déforme, et reste traçable jusqu’à sa source', () => {
    const { w, c } = fresh(),
      l = people(w, c),
      src = l[0];
    c.dirt = 0;
    c.secret = 0;
    const r = whisper(w, c, 'till', src)!;
    expect(r.real).toBe(false);
    for (let k = 0; k < 40; k++) for (const a of l) gossip(w, a, w.rng.pick(l));
    const know = l.filter((a) => a.rum.some((q) => q[0] === r.id));
    expect(know.length).toBeGreaterThan(l.length * 0.6);
    expect(new Set(know.map((a) => a.rum[0][2])).size).toBeGreaterThan(1);
    // Everybody but the source heard it from someone who knew it.
    for (const a of know) if (a !== src) expect(w.agents.get(a.rum[0][3])!.rum.some((q) => q[0] === r.id)).toBe(true);
    const res = apply(w, c, { k: 'rumour', id: r.id, v: 'trace' });
    expect(res.msg).toContain(w.name(src));
  });
  it('coûte de la confiance à ceux qui y croient, et une preuve la fait taire', () => {
    const { w, c } = fresh(),
      l = people(w, c),
      r = whisper(w, c, 'water', l[0])!;
    r.real = false;
    for (const a of l) a.rum = [[r.id, 80, 1, l[0].id]];
    expect(doubt(w, l[1])).toBeGreaterThan(3);
    expect(apply(w, c, { k: 'rumour', id: r.id, v: 'proof' }).ok).toBe(true);
    const left = l.filter((a) => a.rum[0][1] > 35).length;
    expect(left).toBeLessThan(l.length * 0.4);
    expect(apply(w, c, { k: 'rumour', id: r.id, v: 'proof' }).ok).toBe(false);
  });
  it('ne se laisse pas démentir par des preuves quand elle est vraie', () => {
    const { w, c } = fresh();
    c.secret = 5000;
    const r = whisper(w, c, 'till', people(w, c)[0])!;
    expect(r.real).toBe(true);
    expect(apply(w, c, { k: 'rumour', id: r.id, v: 'proof' }).ok).toBe(false);
    c.dirt = 40;
    expect(apply(w, c, { k: 'rumour', id: r.id, v: 'admit' }).ok).toBe(true);
    expect(c.dirt).toBeLessThan(40);
    expect(w.rumours).toHaveLength(0);
    c.secret = c.dirt = 0;
  });
  it('s’éteint d’elle-même, et ne dit sa vérité qu’au maire', () => {
    const { w, c, p } = fresh(),
      r = whisper(w, c, 'treasure', people(w, c)[0])!;
    rumoursDaily(w, c);
    expect(cityDTO(w, c, p, false).rumours[0].real).toBe(false);
    expect(cityDTO(w, c, null, false).rumours[0]).not.toHaveProperty('real');
    for (let i = 0; i < 30; i++) {
      w.tick += 144;
      rumoursDaily(w, c);
    }
    w.tick -= 30 * 144;
    expect(w.rumours).not.toContain(r);
  });
});

describe('conseil municipal', () => {
  it('représente les courants de la ville', () => {
    const { w, c } = fresh();
    expect(c.council.length).toBeGreaterThanOrEqual(7);
    expect(new Set(c.council.map((s) => s.id)).size).toBe(c.council.length);
    expect(new Set(c.council.map((s) => s.g)).size).toBeGreaterThan(1);
    for (const s of c.council) expect(w.agents.get(s.id)!.city).toBe(c.id);
  });
  it('vote comme annoncé, pour le joueur comme pour les autres', () => {
    const { w, c } = fresh(),
      v = forecast(w, c);
    let yes = 0,
      nope = 0;
    for (const id of Object.keys(POLICIES)) {
      const r = apply(w, c, { k: 'policy', id, on: true });
      expect(r.ok, id).toBe(v[id] * 2 > c.council.length);
      if (r.ok) yes++;
      else nope++;
      c.policies = [];
    }
    // Neither a rubber stamp nor a wall. How many they turn down depends on who sits there.
    expect(yes).toBeGreaterThan(2);
    expect(nope).toBeGreaterThan(0);
  });
  it('se laisse convaincre, ou se fait passer dessus à grand bruit', () => {
    const { w, c, p } = fresh(),
      v = forecast(w, c),
      id = Object.keys(v).sort((a, b) => v[a] - v[b])[0];
    expect(apply(w, c, { k: 'policy', id, on: true }).ok).toBe(false);
    const before = c.council.reduce((s, q) => s + q.fav, 0);
    for (const s of c.council.slice(0, 3)) apply(w, c, { k: 'lobby', seat: s.id, how: 'talk' }, p);
    expect(c.council.reduce((s, q) => s + q.fav, 0)).toBeGreaterThan(before);
    expect(apply(w, c, { k: 'lobby', seat: c.council[4].id, how: 'talk' }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'force', id }).ok).toBe(true);
    expect(c.policies).toContain(id);
    expect(apply(w, c, { k: 'force', id }).ok).toBe(false);
  });
  it('laisse passer les impôts raisonnables, pas les autres', () => {
    const { w, c } = fresh();
    expect(apply(w, c, { k: 'tax', income: 10, property: 9, business: 9 }).ok).toBe(true);
    expect(apply(w, c, { k: 'tax', income: 25, property: 9, business: 9 }).ok).toBe(false);
    expect(apply(w, c, { k: 'tax', income: 5, property: 9, business: 9 }).ok).toBe(true);
  });
});

describe('débat', () => {
  const debate = (say: string[] | ((theme: string) => string)) => {
    const { w, c, p } = fresh(),
      rival = people(w, c)[3];
    p.reputation = 50;
    c.candidates = [
      { id: -p.id, player: p.id, name: p.name, promises: ['healthcare'], push: 0, poll: 50, stand: {} },
      { id: rival.id, player: 0, name: w.name(rival), promises: ['budget'], push: 0, poll: 40, stand: {} },
    ];
    const go = (cmd: Command) => apply(w, c, cmd, p);
    expect(go({ k: 'action', id: 'debate' }).ok).toBe(true);
    const d = c.debate!;
    for (let i = 0; i < 3; i++)
      expect(go({ k: 'speech', text: typeof say === 'function' ? say(d.rounds[i].theme) : say[i] }).ok).toBe(true);
    expect(go({ k: 'speech', text: 'encore' }).ok).toBe(false);
    return { d, k: c.candidates[0] };
  };
  const GOOD: Record<string, string> = {
    lowTaxes: 'Je baisserai les impôts',
    healthcare: 'J’ouvrirai un hôpital',
    schooling: 'Je construirai des écoles',
    safety: 'Plus de police contre les gangs',
    transport: 'Je développerai les bus',
    greenCity: 'Je lutterai contre la pollution',
    employment: 'Je créerai des emplois',
    housing: 'Je construirai des logements',
    culture: 'J’ouvrirai un stade',
    cleanHands: 'Je combattrai la corruption',
    roots: 'Je défendrai nos traditions',
    budget: 'Je rembourserai la dette',
  };
  it('récompense une réponse à la question, pas la langue de bois', () => {
    const good = debate((t) => GOOD[t]),
      empty = debate(['ensemble', 'on verra bien', 'faites moi confiance']);
    expect(good.d.gain).toBeGreaterThan(empty.d.gain + 4);
    expect(good.d.rounds[0].voices!.length).toBeGreaterThan(0);
    expect(good.d.rounds.every((r) => r.got!.theme === r.theme)).toBe(true);
  });
  it('laisse une image au candidat, différente selon ce qu’il a dit', () => {
    const a = debate(['plus de police', 'des caméras partout', 'les voyous en prison']),
      b = debate(['supprimer la police', 'retirer les caméras', 'libérer les prisonniers']);
    expect(a.k.stand.security).toBeGreaterThan(0);
    expect(b.k.stand.security).toBeLessThan(0);
  });
});

describe('gazette', () => {
  it('paraît à chaque saison et ne cite que des gens et des faits réels', () => {
    const { w, c } = fresh();
    run(w, ISSUE + 1, true);
    expect(c.papers.length).toBeGreaterThan(2);
    expect(c.papers.length).toBeLessThanOrEqual(8);
    const q = c.papers[0];
    expect(q.n).toBe(c.papers[1].n + 1);
    expect(q.title.length).toBeGreaterThan(8);
    expect(JSON.stringify(q)).not.toMatch(/undefined|NaN|\$/);
    expect(w.agents.has(q.letter!.id) || w.day > q.day).toBe(true);
    expect(q.figures[0].v).toBeGreaterThan(0);
  });
});
