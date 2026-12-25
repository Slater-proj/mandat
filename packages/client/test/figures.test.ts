import { readFileSync } from 'node:fs';
import type { Wear } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { against, dressOf, mix } from '../src/view/dress.ts';
import { Closet } from '../src/view/figures.ts';
import { walker } from '../src/view/models.ts';
import { BODIES, bodyFor, PARTS, packShape, packTone, type Tint, tintOf } from '../src/view/tint.ts';

const q = (o: Partial<Wear> = {}): Wear => ({ woman: false, age: 2, garb: 'plain', means: 1, ...o });
const part = (t: Tint, p: (typeof PARTS)[number]) => t.parts[PARTS.indexOf(p)];
const light = (c: number[]) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
/** Somebody whose scanned body has bare arms, or any other trait. */
const find = (woman: boolean, test: (id: number) => boolean) => {
  for (let i = 1; i < 4000; i++) if (test(i)) return i;
  throw new Error(`personne ${woman}`);
};
describe('silhouettes simples', () => {
  it('le tableau des couleurs suit la liste des corps scannés', () => {
    const b = readFileSync(new URL('../public/real/people/moves.bin', import.meta.url)),
      n = b.readUInt32LE(0),
      { cast } = JSON.parse(b.subarray(4, 4 + n).toString()) as {
        cast: { id: string; kind: string; woman: boolean; tall: number }[];
      };
    expect(BODIES.map((c) => [c.id, c.kind, c.woman, c.tall])).toEqual(
      cast.map((c) => [c.id, c.kind, c.woman, Math.round(c.tall)]),
    );
  });
  it('le même habitant a le même corps partout, et un métier vu d’un seul côté garde son uniforme', () => {
    expect(bodyFor(77, 'man', false)).toBe(bodyFor(77, 'man', false));
    const l = BODIES.filter((b) => b.kind === 'woman');
    for (let i = 0; i < 50; i++) expect(bodyFor(i, 'woman', true)).toBe(l[(mix(i) >>> 3) % l.length]);
    expect(bodyFor(4, 'fire', true).kind).toBe('fire');
  });
  it('deux habitants se distinguent, un même habitant ne change pas', () => {
    const all = Array.from({ length: 400 }, (_, i) =>
      tintOf(i + 1, dressOf(i + 1, q({ woman: i % 2 > 0, means: 2 }), false), 0),
    );
    expect(new Set(all.map((t) => packTone(part(t, 'chest')))).size).toBeGreaterThan(330);
    expect(new Set(all.map((t) => packTone(part(t, 'hair')))).size).toBeGreaterThan(16);
    expect(new Set(all.map((t) => packTone(part(t, 'face')))).size).toBeGreaterThan(100);
    expect(tintOf(9, dressOf(9, q(), false), 0)).toEqual(tintOf(9, dressOf(9, q(), false), 0));
  });
  it('la jupe laisse voir les jambes, le pantalon non', () => {
    const at = (skirt: number, want = '') =>
        find(true, (i) => {
          const b = bodyFor(i, 'woman', true);
          return want ? b.id === want : b.shape.includes('s') === !!skirt;
        }),
      one = (id: number) => tintOf(id, dressOf(id, q({ woman: true }), false), 0),
      s = one(at(1)),
      t = one(at(0, '03'));
    expect([s.skirt, t.skirt]).toEqual([1, 0]);
    const far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    // Bare shins look like the face, trousers like the thighs.
    expect(far(part(s, 'shin'), part(s, 'face'))).toBeLessThan(far(part(s, 'shin'), part(s, 'thigh')));
    expect(far(part(t, 'shin'), part(t, 'thigh'))).toBeLessThan(0.12);
  });
  it('le métier se voit de loin', () => {
    const at = (garb: Wear['garb'], work = true) => tintOf(5, dressOf(5, q({ garb }), work), 0),
      police = part(at('police'), 'thigh'),
      worker = at('worker'),
      farmer = at('farmer');
    expect(light(police)).toBeLessThan(0.08);
    expect(at('police').parts).not.toEqual(at('police', false).parts);
    // Blue overalls, green ones under a straw hat, a white apron.
    expect(part(worker, 'thigh')[2]).toBeGreaterThan(part(worker, 'thigh')[0] * 1.5);
    expect(part(farmer, 'thigh')[1]).toBeGreaterThan(part(farmer, 'thigh')[2]);
    expect([worker.motif, farmer.motif, at('apron').motif]).toEqual([3, 3, 4]);
    expect(farmer.brim).toBe(true);
    // A helmet on a building site, whoever is under it.
    expect(tintOf(-40, { ...dressOf(-40, undefined, false), kind: 'builder' }, 0).crown).toBe(1);
  });
  it('l’âge blanchit les cheveux et l’hiver couvre les bras nus', () => {
    const id = find(false, (i) => bodyFor(i, 'man', false).id === '15'),
      d = dressOf(id, q(), false),
      dark = find(false, (i) => bodyFor(i, 'man', false).id === '08'),
      base = { ...dressOf(dark, q(), false), hat: 'none' as const, grey: 0 };
    expect(light(part(tintOf(dark, { ...base, grey: 1 }, 0), 'hair'))).toBeGreaterThan(
      light(part(tintOf(dark, base, 0), 'hair')) * 3,
    );
    const cold = against(id, 'man', '', 1),
      warm = against(id, 'man', '', 0);
    expect(Math.floor(warm)).toBe(0);
    expect(Math.floor(cold)).toBeGreaterThan(0);
    const [w, c] = [tintOf(id, d, warm), tintOf(id, d, cold)].map((t) => part(t, 'fore'));
    // Skin is orange: less so under a sleeve.
    expect(w[0] / w[2]).toBeGreaterThan((c[0] / c[2]) * 1.3);
    expect(Math.floor(against(id, 'police', '', 1))).toBe(0);
  });
  it('un enfant est plus petit qu’un adulte, de la taille de son corps scanné', () => {
    const child = tintOf(6, dressOf(6, q({ age: 0 }), false), 0),
      adult = tintOf(6, dressOf(6, q(), false), 0);
    expect(child.child).toBe(true);
    expect(child.tall / adult.tall).toBeGreaterThan(0.7);
    expect(child.tall / adult.tall).toBeLessThan(0.88);
  });
  it('ce qui part vers la carte graphique tient dans un nombre à virgule, et ne se recalcule pas à chaque image', () => {
    for (const c of [
      [0, 0, 0],
      [1.5, 1.5, 1.5],
      [0.02, 0.31, 0.9],
    ] as [number, number, number][]) {
      const n = packTone(c);
      expect(Math.fround(n)).toBe(n);
      [n >> 16, (n >> 8) & 255, n & 255].forEach((v, i) => {
        expect(Math.abs((v / 255) ** 2 * 1.5 - c[i])).toBeLessThan(0.012);
      });
    }
    const t = tintOf(3, dressOf(3, q(), false), 0);
    expect(
      packShape({ ...t, motif: 4, skirt: 2, hair: 2, crown: 2, brim: true, beard: true, glasses: true, child: true }),
    ).toBe(2159);
    const l = new Closet(),
      d = dressOf(3, q(), false);
    expect(l.get(3, d)).toBe(l.get(3, d));
    l.cold = 1;
    expect(l.get(3, d).worn).toBeGreaterThan(1);
  });
  it('reste légère : quelques centaines de triangles, moitié moins loin que près', () => {
    const [far, near] = [walker(), walker(true)].map((g) => g.attributes.position.count / 3);
    expect(far).toBeLessThan(760);
    expect(near).toBeLessThan(1700);
  });
});
