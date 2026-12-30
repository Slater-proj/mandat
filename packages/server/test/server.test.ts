import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CELL, MAP, type ServerMsg } from '@mandat/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Game } from '../src/game.ts';
import { step } from '../src/sim/engine.ts';
import { install } from '../src/sim/politics.ts';
import { deserialize, serialize } from '../src/sim/world.ts';

/** Plays through the real message handler, with fake sockets: what a browser would send, what it would receive. */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mandat-'));
process.env.DATA_DIR = dir;
process.env.SEED = '42';
process.env.FIXED_DAY = '3600';
class Fake {
  readyState = 1;
  bufferedAmount = 0;
  got: ServerMsg[] = [];
  closed = '';
  private on_: Record<string, (d: unknown) => void> = {};
  on(k: string, f: (d: unknown) => void) {
    this.on_[k] = f;
  }
  send(s: string) {
    this.got.push(JSON.parse(s));
  }
  close(_code?: number, why = 'fermé') {
    this.readyState = 3;
    this.closed = why;
    this.on_.close?.(null);
  }
  last<T extends ServerMsg['t']>(t: T) {
    return this.got.filter((m) => m.t === t).pop() as Extract<ServerMsg, { t: T }> | undefined;
  }
  push(m: object) {
    this.on_.message(Buffer.from(JSON.stringify(m)));
  }
  async say(m: object, wait: ServerMsg['t']) {
    this.got = [];
    this.on_.message(Buffer.from(JSON.stringify(m)));
    await expect.poll(() => this.last(wait) ?? this.last('error'), { timeout: 8000 }).toBeTruthy();
    return this.got;
  }
}
let game: Game,
  CONFIG: { daySeconds: number },
  store: typeof import('../src/store.ts'),
  admin: (l: string) => Promise<string>;
const join = async (name: string, mode?: string) => {
  const f = new Fake();
  game.connect(f as never, '127.0.0.1');
  await f.say({ t: 'hello', name, pass: 'motdepasse', cityName: 'Portneuf', mode }, 'welcome');
  return f;
};
beforeAll(async () => {
  const { Game } = await import('../src/game.ts');
  const { run } = await import('../src/admin.ts');
  ({ CONFIG } = await import('../src/config.ts'));
  store = await import('../src/store.ts');
  game = new Game();
  await game.init();
  admin = (l) => run(game, l, () => {});
  game.console = admin;
}, 60000);
afterAll(async () => {
  await game.stop();
  fs.rmSync(dir, { recursive: true });
});
describe('partie à plusieurs', () => {
  it('le premier arrivé fonde une ville et administre ; les suivants sont simples habitants', async () => {
    const a = await join('Alix', 'mayor'),
      me = a.last('welcome')!.me;
    expect(me.mode).toBe('mayor');
    expect(me.host).toBe(true);
    expect(a.last('welcome')!.cities[me.city].name).toBe('Portneuf');
    const b = await join('Billie', 'mayor'),
      you = b.last('welcome')!.me;
    expect(you.mode).toBe('citizen'); // no free site left: one has to be elected
    expect(you.host).toBe(false);
    expect(a.last('online')!.players.map((p) => p.name)).toEqual(['Alix', 'Billie']);
    a.close();
    b.close();
  });
  it('un observateur n’a ni mandat ni objectif, et sa ville continue sans lui', async () => {
    const a = await join('Alix');
    await a.say({ t: 'mode', v: 'mayor' }, 'welcome');
    const city = a.last('welcome')!.me.city;
    expect(city).toBeGreaterThanOrEqual(0);
    await a.say({ t: 'mode', v: 'watch' }, 'welcome');
    const me = a.last('welcome')!.me;
    expect(me).toMatchObject({ mode: 'watch', city: -1, seat: city, quest: null });
    // The office is kept warm by the deputy: it can be taken back.
    expect(game.world.cities[city].player).toBeTruthy();
    await a.say({ t: 'mode', v: 'mayor' }, 'welcome');
    expect(a.last('welcome')!.me.city).toBe(city);
    a.close();
  });
  it('chacun lit la gazette, et le serveur dit ce qu’il comprend d’une phrase', async () => {
    const f = await join('Dominique', 'watch');
    await f.say({ t: 'paper', city: 0 }, 'paper');
    expect(f.last('paper')).toMatchObject({ city: 0, l: game.world.cities[0].papers });
    const text = 'Je construirai un hôpital et je recruterai des médecins';
    await f.say({ t: 'grasp', text }, 'grasp');
    expect(f.last('grasp')).toMatchObject({ text, theme: 'healthcare' });
    expect(f.last('grasp')!.p).toBeGreaterThan(0.5);
    // Too long to be a speech: refused before it reaches the model.
    await f.say({ t: 'grasp', text: 'a'.repeat(5000) }, 'error');
    expect(f.last('grasp')).toBeUndefined();
    f.close();
  });
  it('un observateur ne peut rien changer, un habitant non plus', async () => {
    const f = await join('Charlie', 'watch');
    await f.say({ t: 'cmd', n: 1, cmd: { k: 'tax', income: 1, property: 1, business: 1 } }, 'ack');
    expect(f.last('ack')!.ok).toBe(false);
    await f.say({ t: 'power', n: 2, k: 'quake', x: 80, y: 80 }, 'ack');
    expect(f.last('ack')!.ok).toBe(false);
    await f.say({ t: 'mode', v: 'god' }, 'welcome');
    expect(f.last('error')!.msg).toContain('dieu');
    await f.say({ t: 'admin', line: 'save' }, 'admin');
    expect(f.last('admin')!.ok).toBe(false);
    await f.say({ t: 'option', key: 'fires', v: 0 }, 'error');
    expect(f.last('error')).toBeTruthy();
    f.close();
  });
  it('aucun secret d’une autre ville ne part chez un joueur', async () => {
    const f = await join('Billie');
    for (const c of f.last('welcome')!.cities) expect(c.mine).toBeFalsy();
    expect(JSON.stringify(f.last('welcome'))).not.toMatch(/"hash"|"salt"/);
    f.close();
  });
  it('l’administrateur devient dieu, règle le monde et modère', async () => {
    const a = await join('Alix');
    await a.say({ t: 'mode', v: 'god' }, 'welcome');
    expect(a.last('welcome')!.me.mode).toBe('god');
    await a.say({ t: 'power', n: 1, k: 'snow', x: 80, y: 80 }, 'ack');
    expect(a.last('ack')!.ok).toBe(true);
    await a.say({ t: 'option', key: 'wars', v: 99 }, 'options');
    expect(game.world.opts.wars).toBe(3); // clamped
    await a.say({ t: 'admin', line: 'mute Billie' }, 'admin');
    const b = await join('Billie');
    await b.say({ t: 'shout', text: 'bonjour' }, 'shout');
    expect(b.last('error')!.msg).toContain('muet');
    await a.say({ t: 'admin', line: 'ban Billie 2 langage' }, 'admin');
    expect(b.readyState).toBe(3);
    const again = await join('Billie');
    expect(again.last('error')!.msg).toContain('langage');
    expect(await admin('unban Billie')).toContain('levée');
    expect(await admin('log')).toContain('ban Billie');
    a.close();
  });
  it('chaque case modifiée tient dans le nombre de valeurs annoncé au client', async () => {
    const f = await join('Alix');
    game.world.dirtyCells.add(5).add(777);
    // Any command, even a refused one, sends what changed.
    await f.say({ t: 'cmd', n: 9, cmd: { k: 'quest', id: '' } }, 'map');
    const { cells } = f.last('map')!;
    expect(cells.length % CELL).toBe(0);
    const at = cells.filter((_, i) => i % CELL === 0);
    expect(at).toContain(5);
    expect(at).toContain(777);
    for (const i of at) expect(i).toBeLessThan(160 * 160);
    f.close();
  });
  it('la campagne se joue par le réseau, et seul son joueur la voit', async () => {
    const f = await join('Alix');
    await f.say({ t: 'mode', v: 'mayor' }, 'welcome');
    const p = game.world.players.find((q) => q.name === 'Alix')!,
      c = game.world.cities[0];
    // Back in office, whoever ran the city meanwhile.
    Object.assign(p, { city: 0, mode: 'mayor', home: 0, quest: null });
    c.player = p.id;
    await f.say({ t: 'cmd', n: 1, cmd: { k: 'quest', id: 'story' } }, 'cities');
    expect(f.last('ack')!.ok).toBe(true);
    expect(f.last('cities')!.me.quest).toMatchObject({ id: 'story', scene: true });
    expect(f.last('cities')!.me.quest).not.toHaveProperty('proof');
    await f.say({ t: 'cmd', n: 2, cmd: { k: 'scene', choice: 0 } }, 'cities');
    expect(f.last('cities')!.me.quest).toMatchObject({ scene: false, marks: ['kept'] });
    await f.say({ t: 'cmd', n: 3, cmd: { k: 'quest', id: 'inconnu' } }, 'error');
    expect(f.last('error')).toBeTruthy();
    await f.say({ t: 'cmd', n: 4, cmd: { k: 'quest', id: '' } }, 'cities');
    expect(f.last('cities')!.me.quest).toBeNull();
    c.player = 0;
    p.city = -1;
    p.mode = 'citizen';
    f.close();
  });
  it('l’accéléré s’arrête quand son joueur s’en va', async () => {
    const f = await join('Alix'),
      other = await join('Eden', 'watch'),
      c = game.world.cities[1];
    c.candidates = [];
    c.electionDay = game.world.day + 90;
    await f.say({ t: 'lapse', city: 1, on: true }, 'lapse');
    expect(game.lapse).toBeTruthy();
    f.close();
    await expect.poll(() => game.lapse, { timeout: 4000 }).toBeNull();
    expect(game.world.day).toBeLessThan(c.electionDay - 40);
    other.close();
  });
  it('changer l’écoulement du temps se voit tout de suite, sans attendre la fin d’un tick lent', async () => {
    const f = await join('Horloge', 'watch'),
      p = game.world.players.find((q) => q.name === 'Horloge')!,
      admin = p.admin,
      pace = game.world.opts.pace;
    p.admin = true;
    try {
      // Real time: the next tick is ten minutes away.
      await f.say({ t: 'option', key: 'pace', v: 1 }, 'tick');
      expect(f.last('tick')!.ms).toBeGreaterThan(1);
      const was = game.world.tick;
      await f.say({ t: 'option', key: 'pace', v: 960 }, 'tick');
      expect(f.last('options')!.options.pace).toBe(960);
      await expect.poll(() => game.world.tick, { timeout: 4000 }).toBeGreaterThan(was + 1);
    } finally {
      p.admin = admin;
      game.world.opts.pace = pace;
      CONFIG.daySeconds = 3600;
      f.close();
    }
  });
  it('une campagne qui ouvre le jour même est annoncée quand même', async () => {
    const f = await join('Alix'),
      c = game.world.cities[1];
    c.candidates = [];
    // A hamlet holds no election.
    for (let i = 0; i < 6000 && c.pop < 14; i++) step(game.world, { present: () => false });
    while (game.world.tick % 144 !== 72) step(game.world, { present: () => false });
    // Noon. It opens at midnight: less than a day away.
    c.electionDay = game.world.day + 5;
    const from = game.world.tick;
    await f.say({ t: 'lapse', city: 1, on: true }, 'lapse');
    await expect
      .poll(() => f.last('welcome')?.report?.lapse?.campaign.length ?? 0, { timeout: 8000 })
      .toBeGreaterThan(0);
    expect(game.world.tick - from).toBeLessThanOrEqual(144);
    expect(game.lapse).toBeNull();
    f.close();
  });
  it('un administrateur confie une mairie, sans voler celle d’un autre joueur', async () => {
    const w = game.world,
      p = w.players.find((q) => q.city < 0)!,
      town = w.cities.find((c) => c.founded && !c.player)!;
    expect(await admin(`nommer ${town.id} ${p.name}`)).toContain(town.name);
    expect(town.player).toBe(p.id);
    expect(p.city).toBe(town.id);
    const o = w.players.find((q) => q.city < 0);
    if (o) await expect(admin(`nommer ${town.id} ${o.name}`)).rejects.toThrow('déjà');
    await expect(admin(`nommer ${town.id} Personne`)).rejects.toThrow('inconnu');
    await admin(`destituer ${town.id}`);
    expect(p.city).toBe(-1);
  });
  it('la liste d’invités ferme la porte aux autres', async () => {
    await admin('whitelist add Alix');
    await admin('whitelist on');
    const f = await join('Dany', 'watch');
    expect(f.last('error')!.msg).toContain('invités');
    await admin('whitelist off');
    const g = await join('Dany', 'watch');
    expect(g.last('welcome')).toBeTruthy();
    g.close();
  });
  it('les actions sensibles demandent confirmation et les mots de passe ne sont jamais journalisés', async () => {
    await expect(admin('delete Dany')).rejects.toThrow('--oui');
    expect(await admin('delete Dany --oui')).toContain('supprimé');
    const { redact } = await import('../src/registry.ts');
    expect(redact('passwd Alix secret123')).not.toContain('secret123');
    expect(redact('passwd Jean Paul secret123')).not.toContain('secret123');
  });
  it('un fichier de registre abîmé est mis de côté, pas écrasé', async () => {
    const { Registry } = await import('../src/registry.ts');
    const f = path.join(dir, 'casse.json');
    fs.writeFileSync(f, '{oups');
    const r = new Registry(f);
    expect(r.data.bans).toEqual([]);
    expect(fs.readFileSync(`${f}.illisible`, 'utf8')).toBe('{oups');
    r.set({ motd: 'Bienvenue' });
    expect(new Registry(f).data.motd).toBe('Bienvenue');
  });
  it('plusieurs parties dorment sur le disque, une seule tourne, chacun revient avec son laissez-passer', async () => {
    const a = await join('Alix'),
      first = game.world;
    await a.say({ t: 'games', act: 'list' }, 'games');
    expect(a.last('games')!.l).toHaveLength(1);
    await a.say({ t: 'games', act: 'new', name: 'Petite île', side: 120, seed: 5 }, 'move');
    expect(game.world).not.toBe(first);
    expect(game.world.side).toBe(120);
    const b = new Fake();
    game.connect(b as never, '127.0.0.1');
    await b.say({ t: 'resume', pass: a.last('move')!.pass }, 'welcome');
    await b.say({ t: 'games', act: 'list' }, 'games');
    const l = b.last('games')!.l;
    expect(l).toHaveLength(2);
    const old = l.find((g) => g.name !== 'Petite île')!;
    // A pass works once.
    const thief = new Fake();
    game.connect(thief as never, '127.0.0.1');
    await expect(thief.say({ t: 'resume', pass: a.last('move')!.pass }, 'error')).rejects.toThrow();
    expect(thief.closed).toContain('Reconnectez');
    expect(thief.last('welcome')).toBeUndefined();
    await b.say({ t: 'games', act: 'load', id: old.id }, 'move');
    expect(game.world.side).toBe(first.side);
    expect(game.world.day).toBe(first.day);
    expect(game.world.players.map((p) => p.name)).toContain('Alix');
  }, 60000);
  it('un monde importé n’hérite pas des connectés de l’ancien', async () => {
    const a = await join('Alix'),
      old = game.world.players.find((p) => p.name === 'Alix')!;
    old.lastReal = 0;
    await game.replace(await store.pack(game.world));
    expect(a.closed).toBe('Nouveau monde');
    // Leaving would have read the old office in the new world.
    expect(old.lastReal).toBe(0);
    expect(game.world.players).not.toContain(old);
    const before = game.world;
    await expect(game.replace(Buffer.from('non'))).rejects.toThrow('sauvegarde');
    expect(game.world).toBe(before);
    expect(game.busy).toBe(false);
  }, 60000);
  it('une partie ouverte pendant qu’on vérifie un mot de passe ne donne pas la place d’un autre', async () => {
    const f = new Fake(),
      old = game.world;
    game.connect(f as never, '127.0.0.1');
    const wait = f.say({ t: 'hello', name: 'Alix', pass: 'motdepasse' }, 'welcome').catch(() => 0);
    game.world = deserialize(serialize(old));
    await expect.poll(() => f.closed, { timeout: 8000 }).toContain('autre partie');
    expect(f.last('welcome')).toBeUndefined();
    game.world = old;
    await wait;
  }, 60000);
  it('essayer dix mots de passe à la fois ne contourne pas la limite', async () => {
    const guess = async () => {
      const f = new Fake();
      game.connect(f as never, '10.0.0.9');
      await f.say({ t: 'hello', name: 'Alix', pass: 'mauvais mot' }, 'error');
      const { msg } = f.last('error')!;
      f.close();
      return msg;
    };
    await Promise.all(Array.from({ length: 9 }, guess));
    expect(await guess()).toContain('Trop d’essais');
  }, 60000);
  it('une erreur dans la simulation ne coupe pas le jeu ; trop d’erreurs de suite l’arrêtent', async () => {
    const g = game as unknown as { advance(): void; fatal: (e: unknown) => void },
      w = game.world,
      due = w.due,
      ended: unknown[] = [];
    let bad = 1;
    g.fatal = (e) => ended.push(e);
    w.due = function (this: typeof w) {
      if (bad-- > 0) throw new Error('panne d’essai');
      return due.call(this);
    };
    const t = w.tick;
    g.advance();
    g.advance();
    expect(w.tick).toBe(t + 2);
    expect(ended).toHaveLength(0);
    bad = 1000;
    for (let i = 0; i < 20; i++) g.advance();
    expect(ended).toHaveLength(0);
    g.advance();
    expect(ended).toHaveLength(1);
    w.due = due;
    g.advance();
    expect(ended).toHaveLength(1);
  });
  it('à ×16, une catastrophe chez soi ou la veille d’un vote ramène le temps à ×1, une seule fois', async () => {
    const g = game as unknown as { braked: number; broadcastTick(): void; grave(): string | null },
      a = await join('Alix'),
      p = game.world.players.find((q) => q.name === 'Alix')!,
      home = Math.max(p.city, p.home),
      far = game.world.cities.find((q) => q.id !== home)!.id,
      shake = (city: number) => {
        game.world.say(city, 'weather', `Séisme d’essai ${city}`, { big: true });
        g.broadcastTick();
      };
    game.world.cities[home].candidates = [];
    g.braked = -1e9;
    game.speed = 16;
    shake(far);
    expect(game.speed).toBe(16);
    shake(home);
    expect(game.speed).toBe(1);
    expect(a.last('slow')).toMatchObject({ was: 16, why: 'alert' });
    // Whoever speeds up again knows what they are doing.
    game.speed = 16;
    shake(home);
    expect(game.speed).toBe(16);
    const c = game.world.cities[home];
    c.candidates = [{} as never];
    c.electionDay = game.world.day + 1;
    expect(g.grave()).toBe('vote');
    expect(g.grave()).toBeNull();
    c.candidates = [];
    game.speed = 1;
    a.close();
  });
  it('une simulation en cours n’abîme pas la carte de la partie suivante', async () => {
    const a = await join('Alix'),
      busy = () => (game as unknown as { twinOf: unknown }).twinOf,
      p = game.world.players.find((q) => q.name === 'Alix')!,
      c = game.world.cities.find((q) => q.founded && (!q.player || q.player === p.id))!;
    if (p.city < 0) install(game.world, c, p.id, 0, []);
    p.mode = 'mayor';
    a.push({ t: 'twin', cmd: { k: 'tax', income: 5, property: 5, business: 5 } });
    expect(busy()).toBeTruthy();
    await admin('new 7 --taille 120 --oui');
    expect(game.world.side).toBe(120);
    // The twin copies the old world again for its second future, which used to bring back the size of the old map.
    await expect.poll(() => busy() || a.last('twin'), { timeout: 30000 }).toBeTruthy();
    for (let i = 0; i < 300 && busy(); i++) await new Promise((r) => setTimeout(r, 100));
    expect(busy()).toBeNull();
    expect(MAP).toBe(120);
  }, 60000);
});
