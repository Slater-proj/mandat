import { bastionOf, coverIn, idx } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { heldBy, nooks, roomLeft, wallsOf, within } from '../src/sim/garrison.ts';
import { command } from '../src/sim/tactics.ts';
import { atWar, boom, declareWar, endWar, enlist, hurt, warTick } from '../src/sim/war.ts';
import { layOut, playOut } from '../src/sim/wargame.ts';
import { type Building, deserialize, serialize, type Unit, unitDTO, type War, type World } from '../src/sim/world.ts';
import { run, same, sound, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 45);
  w.wars = [];
  w.units.clear();
  for (const c of w.cities) Object.assign(c, { crises: [], truce: 0, allies: [], money: 300000 });
  base = serialize(w);
}, 180000);
/** The player's town and a neighbour at war, without an army. */
function scene(war = true) {
  const w = deserialize(base),
    a = w.cities[0],
    b = w.cities[1];
  if (war) {
    declareWar(w, a, b, 'tribute');
    w.units.clear();
    w.wars[0].start = w.day - 2;
  }
  return { w, a, b, k: atWar(w, a.id)! };
}
const post = (w: World, c: number, k: Unit['k'], x: number, y: number) => {
  const u = enlist(w, w.cities[c], k, w.of(c, 'hall')[0])!;
  u.x = x;
  u.y = y;
  return u;
};
const door = (b: Building) => [(b.road % 160) + 0.5, Math.floor(b.road / 160) + 0.5] as const;
/** An occupied home on a street, far from the hall if asked. */
const home = (w: World, c: number) =>
  w.of(c, 'res').find((b) => b.res.length > 1 && b.road >= 0 && b.ready <= w.tick && !b.fire && !b.dead)!;
const turn = (w: World, n: number, still = true) => {
  for (let i = 0; i < n; i++) {
    w.tick++;
    w.fx = [];
    // Headquarters stay out of the tests that are not about them.
    if (still) for (const k of w.wars) while ((w.beat + k.id) % 18 === 0) w.beat++;
    warTick(w);
  }
};
function dug(w: World, c: number, b: Building, k: Unit['k'] = 'inf') {
  const u = post(w, c, k, ...door(b));
  expect(apply(w, w.cities[c], { k: 'order', ids: [u.id], v: 'enter', target: b.id }).ok).toBe(true);
  turn(w, 16);
  expect(u.fort).toBe(b.id);
  expect(u.dug).toBe(1);
  return u;
}

describe('tenir un bâtiment', () => {
  it('un parc ne se tient pas, une tour abrite plus de monde et voit plus loin qu’une maison', () => {
    const of = (type: Building['type'], lv: number, f: number, n = 1) => bastionOf({ type, lv, f, n });
    expect(of('park', 1, 1).rooms).toBe(0);
    expect(of('res', 3, 10).rooms).toBeGreaterThan(of('res', 1, 1).rooms);
    expect(of('res', 3, 10).reach).toBeGreaterThan(of('res', 1, 2).reach);
    expect(coverIn(2, 0)).toBeLessThan(coverIn(0, 0));
    expect(coverIn(1, 1)).toBeLessThan(coverIn(1, 0));
  });
  it('une escouade entre, fait sortir les habitants, et ressort sur ordre', () => {
    const { w, a } = scene(),
      b = home(w, 0),
      // Whoever is in prison is not at home.
      who = b.res.map((i) => w.agents.get(i)!).filter((p) => !p.jail);
    for (const p of who) {
      w.trips.delete(p.id);
      p.at = b.id;
    }
    const cash = who.reduce((s, p) => s + p.money, 0),
      u = dug(w, 0, b);
    expect(heldBy(w, b.id)).toBe(0);
    for (const p of who) expect(p.at === b.id && !w.trips.has(p.id)).toBe(false);
    // The town pays for the trouble.
    expect(who.reduce((s, p) => s + p.money, 0)).toBeGreaterThan(cash);
    expect(unitDTO(u)).toMatchObject({ b: b.id, w: 9 });
    expect(apply(w, a, { k: 'order', ids: [u.id], v: 'leave' }).ok).toBe(true);
    expect(u.fort).toBe(0);
    expect(w.at[idx(Math.floor(u.x), Math.floor(u.y))]).not.toBe(b.id);
    sound(w);
  });
  it('personne ne rentre dormir chez soi tant que des soldats y sont', () => {
    const { w } = scene(),
      b = home(w, 0);
    dug(w, 0, b);
    w.cities[0].general.blind = true;
    run(w, 1);
    if ([...within(w, b.id)].length)
      for (const id of b.res) {
        const p = w.agents.get(id)!;
        if (p.since > w.tick - 100) expect(p.at === b.id && p.act !== 'shelter').toBe(false);
      }
  });
  it('en paix, les maisons des gens restent fermées aux soldats, pas les bâtiments publics', () => {
    const { w, a } = scene(false),
      u = post(w, 0, 'inf', a.x + 1.5, a.y + 0.5),
      tank = post(w, 0, 'tank', a.x + 1.5, a.y + 0.5),
      say = (id: number, ids = [u.id]) => apply(w, a, { k: 'order', ids, v: 'enter', target: id });
    expect(JSON.stringify(say(home(w, 0).id))).toContain('temps de paix');
    expect(say(home(w, 1).id).ok).toBe(false);
    expect(JSON.stringify(say(w.of(0, 'hall')[0].id, [tank.id]))).toContain('à pied');
    expect(say(w.of(0, 'hall')[0].id).ok).toBe(true);
    turn(w, 10);
    expect(u.fort).toBe(w.of(0, 'hall')[0].id);
  });
  it('les escouades de trop prennent les maisons voisines, jamais plus que la place', () => {
    const { w, a } = scene(),
      b = home(w, 0),
      l = Array.from({ length: 5 }, () => post(w, 0, 'inf', ...door(b)));
    apply(w, a, { k: 'order', ids: l.map((u) => u.id), v: 'enter', target: b.id });
    turn(w, 60);
    for (const q of w.buildings.values()) expect(roomLeft(w, q) >= 0 || !heldBy(w, q.id)).toBe(true);
    expect([...within(w, b.id)]).toHaveLength(bastionOf(b).rooms);
    if (nooks(w, b.x, b.y, 5, (q) => q.city === 0).length > 3)
      expect(l.filter((u) => u.fort).length).toBeGreaterThan(1);
  });
  it('les murs protègent, et prennent les coups à la place', () => {
    const loss = (inside: boolean, luck: number) => {
      const { w } = scene();
      w.rng.state = Math.imul(luck + 1, 0x9e3779b1) >>> 0;
      const b = home(w, 0),
        u = inside ? dug(w, 0, b) : post(w, 0, 'inf', ...door(b)),
        hp = b.hp,
        was = u.hp,
        l = [0, 1, 2].map(() => post(w, 1, 'tank', u.x + 2, u.y)),
        stay = { k: 'hold', x: 0, y: 0, fx: 0, fy: 0, dx: 0, dy: 0, foe: 0, target: 0 } as const;
      for (const t of l) t.ord = { ...stay };
      if (!inside) u.ord = { ...stay };
      for (let i = 0; i < 9; i++) {
        for (const t of l) t.hp = 120;
        turn(w, 1);
      }
      return { u: was - Math.max(0, u.hp), b: hp - b.hp };
    };
    // Shots hit or miss: one duel proves nothing, twelve do.
    const sum = (inside: boolean) => {
        const l = Array.from({ length: 12 }, (_, k) => loss(inside, k * 7));
        return { u: l.reduce((s, q) => s + q.u, 0) / 12, b: l.reduce((s, q) => s + q.b, 0) / 12 };
      },
      [out, into] = [sum(false), sum(true)];
    expect(into.u).toBeLessThan(out.u * 0.75);
    expect(into.b).toBeGreaterThan(15);
  });
  it('l’artillerie fait tomber la maison, et la garnison avec', () => {
    const { w } = scene(),
      b = home(w, 0),
      u = dug(w, 0, b);
    for (let i = 0; i < 20 && w.buildings.has(b.id); i++) boom(w, b.x + 0.5, b.y + 0.5, 1, 30, 1);
    expect(w.buildings.has(b.id)).toBe(false);
    // Lost, or out in the street and badly hurt.
    if (w.units.has(u.id)) {
      expect(u.fort).toBe(0);
      expect(u.hp).toBeLessThan(30);
    }
  });
  it('un bâtiment rasé par la mairie laisse sortir tout le monde', () => {
    const { w } = scene(),
      b = home(w, 0),
      u = dug(w, 0, b);
    w.removeBuilding(b);
    turn(w, 1);
    expect(u.fort).toBe(0);
    expect(u.hp).toBeGreaterThan(30);
  });
  it('le feu chasse la garnison', () => {
    const { w } = scene(),
      b = home(w, 0),
      u = dug(w, 0, b);
    b.fire = 2;
    turn(w, 2);
    expect(u.fort).toBe(0);
  });
  it('un assaut assez nombreux reprend la maison ; à un contre un, il échoue le plus souvent', () => {
    const win = (n: number) => {
      let won = 0;
      for (let s = 0; s < 8; s++) {
        const { w, b: them } = scene();
        w.rng.range(0, s + 1);
        w.rng.state = Math.imul(s + 1, 0x9e3779b1) >>> 0;
        const b = home(w, 0);
        dug(w, 0, b);
        const l = Array.from({ length: n }, () => post(w, 1, 'inf', ...door(b)));
        // They come straight from cover: only the fight at the door is measured.
        apply(w, them, { k: 'order', ids: l.map((u) => u.id), v: 'enter', target: b.id });
        turn(w, 70);
        if (heldBy(w, b.id) === 1) won++;
      }
      return won;
    };
    expect(win(4)).toBeGreaterThan(5);
    expect(win(1)).toBeLessThan(4);
  });
  it('une garnison encerclée trop longtemps finit par se rendre', () => {
    const { w } = scene(),
      b = home(w, 0),
      u = dug(w, 0, b);
    for (let i = 0; i < 5; i++) {
      const e = post(w, 1, 'eng', u.x + 3, u.y + (i - 2) * 0.4);
      e.ord = { k: 'hold', x: 0, y: 0, fx: 0, fy: 0, dx: 0, dy: 0, foe: 0, target: 0 };
    }
    turn(w, 6 * 90);
    expect(w.units.has(u.id)).toBe(false);
  });
  it('la paix rend les maisons', () => {
    const { w, k } = scene(),
      b = home(w, 0);
    dug(w, 0, b);
    endWar(w, k, -1, 'test');
    expect(heldBy(w, b.id)).toBe(-1);
  });
  it('une sauvegarde au milieu d’un siège reprend exactement', () => {
    const { w } = scene(),
      b = home(w, 0);
    dug(w, 0, b);
    post(w, 1, 'tank', b.x + 3, b.y + 0.5);
    for (let i = 0; i < 5; i++) post(w, 1, 'inf', b.x + 4, b.y + 0.5);
    const v = deserialize(serialize(w));
    run(w, 1);
    run(v, 1);
    same(serialize(v), serialize(w));
  });
});

/** Both staffs think once: one now, the other half a watch later. */
const both = (w: World, k: War) => {
  for (let i = 0; i < 18; i++, w.beat++) command(w, k);
};
describe('le général et les maisons', () => {
  it('garnit les maisons autour de sa mairie quand l’ennemi approche, et les rend ensuite', () => {
    const { w, b, k } = scene();
    for (let i = 0; i < 10; i++) post(w, 1, 'inf', b.x + 1.5, b.y + 0.5);
    for (let i = 0; i < 6; i++) post(w, 0, 'tank', b.x + 10, b.y + 0.5);
    const look = () => both(w, k);
    look();
    const sent = [...w.units.values()].filter((u) => u.city === 1 && u.ord?.k === 'enter');
    expect(sent.length).toBeGreaterThan(2);
    // Some stay outside, to counter-attack.
    expect(sent.length).toBeLessThan(9);
    for (const u of sent) expect(u.ord!.hq).toBe(true);
    for (const u of [...w.units.values()]) if (u.city === 0) w.units.delete(u.id);
    w.beat++;
    look();
    expect([...w.units.values()].filter((u) => u.city === 1 && u.ord?.k === 'enter')).toHaveLength(0);
  });
  it('se méfie des maisons quand l’ennemi a beaucoup de canons', () => {
    const sent = (kind: Unit['k']) => {
      const { w, b, k } = scene();
      for (let i = 0; i < 12; i++) post(w, 1, 'inf', b.x + 1.5, b.y + 0.5);
      for (let i = 0; i < 6; i++) post(w, 0, kind, b.x + 10, b.y + 0.5);
      both(w, k);
      return [...w.units.values()].filter((u) => u.city === 1 && u.ord?.k === 'enter').length;
    };
    expect(sent('art')).toBeLessThan(sent('inf'));
  });
  it('n’envoie personne chez les habitants d’un joueur sans qu’il le demande', () => {
    const { w, a, k } = scene();
    a.player = w.players[0].id;
    for (let i = 0; i < 10; i++) post(w, 0, 'inf', a.x + 1.5, a.y + 0.5);
    for (let i = 0; i < 6; i++) post(w, 1, 'tank', a.x + 9, a.y + 0.5);
    both(w, k);
    for (const u of w.units.values())
      if (u.city === 0 && u.ord?.k === 'enter')
        expect(['res', 'com', 'ind']).not.toContain(w.buildings.get(u.ord.target)!.type);
  });
  it('sa table de bataille sait qu’une maison tenue résiste mieux, tant qu’elle est debout', () => {
    const { w, k, b } = scene(),
      spots = nooks(w, b.x + 1, b.y + 1, 5, (q) => q.city === 1);
    for (let i = 0; i < 6; i++) {
      const q = spots[i % spots.length];
      Object.assign(post(w, 1, 'inf', q.x + q.n / 2, q.y + q.n / 2), { fort: q.id, dug: 1 });
    }
    let safe = 0,
      bare = 0;
    // From too few attackers to more than enough.
    for (let n = 0; n < 9; n++) {
      post(w, 0, 'inf', b.x + 5, b.y + 0.5);
      const T = layOut(w, k, [w.cities[0], b].map((c) => ({ x: c.x, y: c.y })) as Parameters<typeof layOut>[2])!,
        play = (t: typeof T) => playOut(t, [{ now: 'rush' }, { now: 'home' }]);
      expect(T.roofs.length).toBeGreaterThan(0);
      const r = play(T);
      safe += r;
      bare += play({ ...T, pawns: T.pawns.map((p) => ({ ...p, cover: 1 })) });
      // The table is set once and played many times.
      expect(play(T)).toBe(r);
    }
    expect(bare).toBeGreaterThan(safe + 0.2);
  });
  it('un mur percé protège moins', () => {
    const { w } = scene(),
      b = home(w, 0),
      u = dug(w, 0, b),
      whole = wallsOf(w, u);
    hurt(w, b, 40);
    if (w.buildings.has(b.id)) expect(wallsOf(w, u)).toBeGreaterThan(whole);
  });
});
