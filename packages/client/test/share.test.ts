import { describe, expect, it } from 'vitest';
import { Share } from '../src/view/share.ts';

describe('part des passants dessinés', () => {
  const run = (s: Share, all: number, most: number, n = 200) => {
    for (let i = 0; i < n; i++) s.count(Math.round(all * s.now), most);
    return s.now * all;
  };
  it('dessine tout le monde dans une petite ville', () => {
    expect(run(new Share(), 300, 800)).toBe(300);
  });
  it('s’arrête près du nombre voulu dans une grande ville, sans à-coup', () => {
    const s = new Share();
    let last = 1;
    for (let i = 0; i < 200; i++) {
      s.count(Math.round(2400 * s.now), 800);
      expect(Math.abs(s.now - last)).toBeLessThan(0.05);
      last = s.now;
    }
    expect(2400 * s.now).toBeGreaterThan(700);
    expect(2400 * s.now).toBeLessThan(920);
    // Then nothing moves any more: the same people stay.
    s.count(Math.round(2400 * s.now), 800);
    expect(s.now).toBe(last);
  });
  it('rend tout le monde dès qu’on descend dans la rue, ou quand la foule se vide', () => {
    const s = new Share();
    run(s, 2400, 800);
    s.count(100, Number.POSITIVE_INFINITY);
    expect(s.now).toBe(1);
    run(s, 2400, 800);
    expect(run(s, 500, 800, 400)).toBe(500);
  });
});
