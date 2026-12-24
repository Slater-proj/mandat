import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serialize } from '../src/sim/world.ts';
import { twin } from '../src/twin.ts';
import { Tickets, visitor, webServer } from '../src/web.ts';
import { run, withPlayer } from './helpers.ts';

const web = fs.mkdtempSync(path.join(os.tmpdir(), 'mandat-web-')),
  tickets = new Tickets(),
  got: Buffer[] = [];
let server: http.Server, url: string;
beforeAll(async () => {
  fs.writeFileSync(path.join(web, 'index.html'), `<!doctype html>${'x'.repeat(3000)}`);
  fs.writeFileSync(path.join(web, '..', 'secret-mandat.txt'), 'secret');
  server = webServer({
    web,
    tickets,
    health: () => ({ ok: true }),
    card: () => ({ side: 160 }),
    world: async () => gzipSync('monde'),
    replace: async (b) => {
      got.push(b);
      if (b.toString() === 'faux') throw new Error('ce fichier n’est pas une sauvegarde');
      return 'en place';
    },
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
  fs.rmSync(web, { recursive: true, force: true });
  fs.rmSync(path.join(web, '..', 'secret-mandat.txt'), { force: true });
});
/** `fetch` tidies addresses up: an attacker would not. */
const raw = (p: string) =>
  new Promise<number>((ok) => {
    http.get(`${url}${p}`, { path: p }, (r) => {
      r.resume();
      ok(r.statusCode ?? 0);
    });
  });

describe('serveur web', () => {
  it('envoie le jeu compressé, avec des en-têtes qui le protègent', async () => {
    const r = await fetch(url);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-encoding')).toBe('gzip');
    expect(r.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(await r.text()).toContain('<!doctype html>');
    expect((await fetch(`${url}/healthz`)).status).toBe(200);
  });
  it('ne sert rien en dehors de son dossier', async () => {
    for (const p of ['/../secret-mandat.txt', '/%2e%2e/secret-mandat.txt', '/..%2fsecret-mandat.txt'])
      expect([403, 404], p).toContain(await raw(p));
    expect((await fetch(url, { method: 'DELETE' })).status).toBe(405);
  });
  it('le monde ne se télécharge qu’avec un billet, une seule fois', async () => {
    expect((await fetch(`${url}/monde`)).status).toBe(403);
    expect((await fetch(`${url}/monde?ticket=devine`)).status).toBe(403);
    const t = tickets.give();
    expect((await fetch(`${url}/monde?ticket=${t}`)).status).toBe(200);
    expect((await fetch(`${url}/monde?ticket=${t}`)).status).toBe(403);
    const old = tickets.give(Date.now() - 61000);
    expect(tickets.take(old)).toBe(false);
  });
  it('un monde s’importe avec un billet, et un fichier quelconque est refusé', async () => {
    const send = (body: string, t = tickets.give()) => fetch(`${url}/monde?ticket=${t}`, { method: 'POST', body });
    expect((await send('x', 'faux billet')).status).toBe(403);
    expect(got).toHaveLength(0);
    expect((await send('bon')).status).toBe(200);
    const r = await send('faux');
    expect(r.status).toBe(400);
    expect(await r.text()).toContain('Monde refusé');
  });
  it('l’adresse du visiteur ne se falsifie pas derrière un proxy', () => {
    const q = { headers: { 'x-forwarded-for': '6.6.6.6, 1.2.3.4' }, socket: { remoteAddress: '10.0.0.1' } } as never;
    expect(visitor(q, 0)).toBe('10.0.0.1');
    expect(visitor(q, 1)).toBe('1.2.3.4');
  });
});
describe('jumeau numérique', () => {
  it('compare deux futurs sans toucher au vrai monde', async () => {
    const { w, c } = withPlayer(42);
    run(w, 30);
    const before = serialize(w);
    const r = await twin(w, c.id, { k: 'tax', income: 25, property: 25, business: 25 });
    expect(r.ok).toBe(true);
    expect(serialize(w)).toBe(before);
    const people = r.gaps.find((g) => g.k === 'pop')!,
      trust = r.gaps.find((g) => g.k === 'trust')!;
    // Crushing taxes: everybody can guess, the twin must know. Whether they pay depends on how many people stay.
    expect(people.v).toBeLessThan(0);
    expect(trust.v).toBeLessThan(0);
    expect(trust.sure).toBe(true);
    expect((await twin(w, c.id, { k: 'policy', id: 'inconnue', on: true })).ok).toBe(false);
  });
  it('s’arrête quand plus personne n’attend', async () => {
    const { w, c } = withPlayer(42),
      r = await twin(w, c.id, { k: 'policy', id: 'recycling', on: true }, () => false);
    expect(r.ok).toBe(false);
  });
});
