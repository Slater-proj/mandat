import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const at = fileURLToPath(new URL('../public/real/', import.meta.url)),
  source = (f: string) => readFileSync(new URL(`../src/view/${f}`, import.meta.url), 'utf8'),
  header = (f: string) => {
    const b = readFileSync(at + f);
    return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString());
  },
  two = (i: number) => String(i).padStart(2, '0');

// The mode falls back on simple drawings when a file is missing: nobody would notice without these checks.
describe('photographies et personnages', () => {
  it('chaque personne a son corps, sa peau et son relief', () => {
    const n = readdirSync(`${at}people`).filter((f) => /^\d+\.bin$/.test(f)).length;
    expect(n).toBe(36);
    for (let i = 0; i < n; i++)
      for (const f of ['.webp', 'n.webp']) expect(existsSync(`${at}people/${two(i)}${f}`), `${i}${f}`).toBe(true);
  });
  it('tous les mouvements demandés existent', () => {
    const clips = Object.keys(header('people/moves.bin').clips),
      code = source('cast.ts'),
      acts = code.slice(code.indexOf('const ACTS'), code.indexOf('class Actor')),
      asked = [...acts.matchAll(/'(\w+)'/g)].map((m) => m[1]);
    expect(asked.length).toBeGreaterThan(15);
    for (const a of [...asked, 'walk', 'walkF', 'run', 'runF', 'sprint', 'jog', 'stroll', 'limp', 'hurt', 'talkF'])
      expect(clips, a).toContain(a);
  });
  it('chaque surface a sa couleur et son relief, dans l’ordre des moyennes', () => {
    const code = source('real.ts'),
      means = code.slice(code.indexOf('const MEAN'), code.indexOf('];', code.indexOf('const MEAN'))).match(/\[0\.\d+/g);
    expect(means).toHaveLength(16);
    for (let i = 0; i < 16; i++)
      for (const f of ['.webp', 'n.webp']) expect(existsSync(`${at}mat/${two(i)}${f}`), `${i}${f}`).toBe(true);
    for (const s of ['fair', 'grey', 'dusk', 'night']) expect(existsSync(`${at}sky/${s}.webp`), s).toBe(true);
  });
  it('le tout reste raisonnable, avec ses licences', () => {
    const weigh = (d: string): number =>
      readdirSync(d).reduce((s, f) => {
        const q = statSync(`${d}/${f}`);
        return s + (q.isDirectory() ? weigh(`${d}/${f}`) : q.size);
      }, 0);
    // Each machine is only fetched by whoever climbs into it.
    const rigs = weigh(`${at}machines`);
    expect(rigs / 1e6).toBeLessThan(12);
    expect((weigh(at) - rigs) / 1e6).toBeLessThan(30);
    expect(readFileSync(`${at}CREDITS.md`, 'utf8')).toMatch(/MIT License[\s\S]*Microsoft/);
  });
});
