import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createWorld } from '../src/sim/engine.ts';

/** Saves on a real folder: what happens after a power cut in the middle of a write. */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mandat-store-'));
let store: typeof import('../src/store.ts');
const main = path.join(dir, 'world.json.gz'),
  logs: string[] = [],
  log = (s: string) => void logs.push(s);
beforeAll(async () => {
  process.env.DATA_DIR = dir;
  store = await import('../src/store.ts');
});
afterAll(() => fs.rmSync(dir, { recursive: true }));
describe('sauvegardes', () => {
  it('sans fichier, un nouveau monde peut commencer', async () => {
    expect(await store.open(log)).toBeNull();
  });
  it('une sauvegarde illisible est mise de côté et la dernière copie reprend', async () => {
    const w = createWorld(5);
    await store.save(w);
    expect((await store.open(log))!.world.seed).toBe(5);
    await store.backup(w);
    fs.writeFileSync(main, fs.readFileSync(main).subarray(0, 900));
    const s = await store.open(log);
    expect(s!.world.seed).toBe(5);
    expect(fs.existsSync(main)).toBe(false);
    expect(fs.readdirSync(dir).some((f) => f.includes('illisible'))).toBe(true);
    expect(logs.join()).toContain('Reprise depuis');
  });
  it('la dernière bonne sauvegarde est gardée avant une panne, cinq au plus', async () => {
    await store.save(createWorld(6));
    const f = await store.keepAside();
    expect(f).toContain('avant-panne-');
    expect(fs.readFileSync(path.join(dir, 'backups', f!))).toEqual(fs.readFileSync(main));
    for (let i = 1; i < 8; i++) fs.copyFileSync(main, path.join(dir, 'backups', `avant-panne-2020-01-0${i}.json.gz`));
    const last = await store.keepAside();
    const l = (await store.listBackups()).filter((q) => q.startsWith('avant-panne-'));
    expect(l).toHaveLength(5);
    expect(l).toContain(last);
  });
  it('sans aucune copie lisible, le serveur s’arrête plutôt que de repartir de zéro', async () => {
    fs.writeFileSync(main, 'rien');
    for (const f of await store.listBackups()) fs.writeFileSync(path.join(dir, 'backups', f), 'rien');
    await expect(store.open(log)).rejects.toThrow('Aucune sauvegarde lisible');
  });
});
