import { describe, expect, it } from 'vitest';
import { FLOOR, Frame, INNER, WALL } from '../src/drive/frame.ts';

/** A house of `w` by `d` blocks, `h` high, hollow, with a flat roof. */
const house = (w = 10, d = 10, h = 9) => {
  const l: number[] = [];
  for (let y = 0; y < h; y++)
    for (let z = 0; z < d; z++)
      for (let x = 0; x < w; x++)
        if (!x || !z || x === w - 1 || z === d - 1 || y === h - 1) l.push((y * d + z) * w + x);
  return new Frame(l, [w, h, d], 0.1);
};
/** Breaks a block whatever it takes, then lets fall what must. */
const smash = (f: Frame, x: number, y: number, z: number) => {
  const i = f.index(x, y, z);
  if (!f.kind[i]) return 0;
  while (!f.strike(i, 5)) {}
  return f.drop().length;
};

describe('charpente d’un bâtiment', () => {
  it('a des planchers et des cloisons là où les murs ferment une pièce, et tient debout toute seule', () => {
    const f = house();
    expect(f.kind[f.index(5, 3, 5)]).toBe(FLOOR);
    expect(f.kind[f.index(2, 1, 5)]).toBe(INNER);
    expect(f.kind[f.index(0, 4, 4)]).toBe(WALL);
    expect(f.kind[f.index(4, 1, 4)]).toBe(0);
    expect(f.drop()).toEqual([]);
  });
  it('un mur sans toit ne fait pas une pièce : la cour reste vide', () => {
    const l: number[] = [];
    for (let k = 0; k < 8; k++)
      for (const [x, z] of [
        [k, 0],
        [k, 7],
        [0, k],
        [7, k],
      ])
        l.push(z * 8 + x);
    const f = new Frame(l, [8, 1, 8], 0.1);
    expect(f.kind[f.index(4, 0, 4)]).toBe(0);
  });
  it('un trou dans un mur ne fait pas tomber la maison', () => {
    const f = house();
    const before = f.count;
    expect(smash(f, 4, 1, 0)).toBeLessThan(3);
    expect(f.left(before)).toBeGreaterThan(0.98);
  });
  it('une façade coupée au pied s’effondre, l’autre reste', () => {
    const f = house(14, 14, 9);
    let fell = 0;
    for (let x = 0; x < 14; x++) for (let y = 0; y < 2; y++) fell += smash(f, x, y, 0);
    expect(fell).toBeGreaterThan(20);
    expect(f.kind[f.index(6, 4, 0)]).toBe(0);
    expect(f.kind[f.index(6, 4, 13)]).toBe(WALL);
  });
  it('sans rien pour la porter, toute la maison descend', () => {
    const f = house();
    for (let z = 0; z < 10; z++) for (let x = 0; x < 10; x++) if (x < 9 || z < 5) smash(f, x, 0, z);
    expect(f.count).toBeLessThan(12);
  });
  it('il faut plus de travail pour un mur que pour une cloison', () => {
    const f = house();
    const blows = (i: number) => {
      let n = 1;
      while (!f.strike(i, 1)) n++;
      return n;
    };
    expect(blows(f.index(0, 4, 4))).toBeGreaterThan(blows(f.index(2, 1, 5)) * 2);
  });
});
