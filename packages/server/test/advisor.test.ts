import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Advisor, builtin, digest, parse, safeUrl } from '../src/advisor.ts';
import type { World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A pretend provider: says what the test wants, remembers what it was asked. */
let url = '',
  reply: { status: number; body: string; head?: Record<string, string> },
  seen: { auth: string; body: string }[] = [],
  w: World;
const srv = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => {
    body += d;
  });
  req.on('end', () => {
    seen.push({ auth: req.headers.authorization ?? '', body });
    res.writeHead(reply.status, { 'content-type': 'application/json', ...reply.head }).end(reply.body);
  });
});
const says = (o: unknown) => {
  const content = typeof o === 'string' ? o : JSON.stringify(o);
  reply = { status: 200, body: JSON.stringify({ choices: [{ message: { content } }] }) };
};
beforeAll(async () => {
  await new Promise<void>((ok) => srv.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/v1`;
  w = withPlayer(42).w;
  run(w, 30);
}, 60000);
afterAll(() => srv.close());
beforeEach(() => {
  seen = [];
  for (const c of w.cities) Object.assign(c.vision, { ai: true, since: w.day, k: 'grow', speech: 'Avant' });
  const c = w.cities[1];
  c.vision.ai = false;
  // A green mayor under a grey sky: that direction makes sense, war does not.
  Object.assign(c.persona, { eco: 100, security: -100 });
  c.pollution = 60;
});
const make = (o = {}) => new Advisor({ url, key: 'cle-secrete', model: 'essai', timeout: 5, daily: 50, ...o });
const good = {
  direction: 'green',
  discours: 'Nous planterons <b>mille</b> arbres.',
  loi: { id: 'recycling', on: true },
};

describe('le conseil des maires', () => {
  it('fait choisir une direction au modèle, sans jamais lui confier un nom', async () => {
    const c = w.cities[1];
    c.policies = [];
    says(good);
    const a = make();
    expect(await a.review(w, () => true)).toBe(c);
    expect(c.vision).toMatchObject({ k: 'green', ai: true });
    expect(c.vision.speech).not.toMatch(/[<>]/);
    expect(seen[0].auth).toBe('Bearer cle-secrete');
    for (const o of w.cities) expect(seen[0].body).not.toContain(o.name);
    for (const p of w.players) expect(seen[0].body).not.toContain(p.name);
    expect(seen[0].body).not.toContain(c.mayorName);
    expect(a.status).not.toContain('cle-secrete');
  });
  it('ignore ce qui est hors format, et ne repose pas la question chaque jour', async () => {
    const c = w.cities[1],
      a = make();
    says({ direction: 'raser', discours: 'Tout brûler' });
    expect(await a.review(w, () => true)).toBeNull();
    expect(c.vision).toMatchObject({ k: 'grow', speech: 'Avant' });
    expect(await a.review(w, () => true)).toBeNull();
    expect(seen).toHaveLength(1);
  });
  it('ne laisse le modèle choisir qu’entre des directions sensées pour ce maire', async () => {
    says({ direction: 'arms', discours: 'Aux armes, tout le monde !' });
    expect(await make().review(w, () => true)).toBeNull();
    expect(w.cities[1].vision.k).toBe('grow');
    expect(seen[0].body).toContain('très écologiste');
    expect(seen[0].body).not.toContain('arms = ');
  });
  it('jette la réponse si le monde a changé entre-temps', async () => {
    says(good);
    expect(await make().review(w, () => false)).toBeNull();
    expect(w.cities[1].vision.speech).toBe('Avant');
  });
  it('propose au joueur des mesures à signer, et n’en prend aucune', async () => {
    const c = w.cities[0],
      laws = [...c.policies],
      tax = c.taxes.income;
    says({
      analyse: 'La ville va bien.',
      idees: [
        { titre: 'Trier', pourquoi: 'L’air sera meilleur.', loi: { id: 'recycling', on: !laws.includes('recycling') } },
        { titre: 'Impôts', pourquoi: 'La caisse est vide.', impot: tax + 3 },
        { titre: 'Piège', pourquoi: 'Une loi qui n’existe pas.', loi: { id: 'constructor', on: true } },
      ],
    });
    let first = '';
    const r = await make().counsel(w, c, (q) => {
      first = q.wait ? q.text : '';
    });
    expect(first).not.toBe('');
    expect(r.by).toBe('essai');
    expect(r.ideas[0].title).not.toBe('Trier');
    expect(r.ideas.map((i) => i.cmd?.k)).toEqual(['policy', 'tax', undefined]);
    expect(c.policies).toEqual(laws);
    expect(c.taxes.income).toBe(tax);
  });
  it('se passe du modèle quand il refuse, se tait ou coûte trop', async () => {
    const c = w.cities[0],
      a = make();
    reply = { status: 429, body: '', head: { 'retry-after': '60' } };
    expect((await a.counsel(w, c)).by).toBe('');
    expect((await a.counsel(w, c)).ideas).toHaveLength(3);
    expect(seen).toHaveLength(1);
    expect((await make({ daily: 0 }).counsel(w, c)).by).toBe('');
    expect((await make({ url: 'http://127.0.0.1:1/v1' }).counsel(w, c)).ok).toBe(true);
    says('je ne sais pas');
    expect((await make().counsel(w, c)).by).toBe('');
  });
  it('redemande sans l’option JSON aux serveurs qui ne la connaissent pas', async () => {
    reply = { status: 400, body: '{}' };
    await make().counsel(w, w.cities[0]);
    expect(seen).toHaveLength(2);
    expect(seen[0].body).toContain('response_format');
    expect(seen[1].body).not.toContain('response_format');
  });
  it('n’envoie jamais une clé en clair sur Internet, ni après une redirection', async () => {
    expect(safeUrl('http://api.exemple.fr/v1', 'k')).toBe(false);
    expect(safeUrl('https://api.exemple.fr/v1', 'k')).toBe(true);
    expect(safeUrl('http://ia:11434/v1', '')).toBe(true);
    expect(safeUrl('http://192.168.1.5:1234/v1', 'k')).toBe(true);
    expect(safeUrl('http://10.evil.fr/v1', 'k')).toBe(false);
    expect(safeUrl('file:///etc/passwd', '')).toBe(false);
    reply = { status: 302, body: '', head: { location: `${url}/ailleurs` } };
    expect((await make().counsel(w, w.cities[0])).by).toBe('');
    expect(seen).toHaveLength(1);
  });
  it('sait lire une réponse bavarde, et résumer une ville sans rien de personnel', () => {
    expect(parse('<think>{hmm}</think>Voici : {"a":1} Bonne journée')).toEqual({ a: 1 });
    expect(parse('{cassé')).toBeNull();
    expect(Object.keys(JSON.parse(digest(w, w.cities[0])))).not.toContain('nom');
    expect(builtin(w, w.cities[0]).ideas).toHaveLength(3);
  });
});
