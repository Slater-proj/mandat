import { describe, expect, it } from 'vitest';
import { grade, learn, recall } from '../src/drive/power.ts';
import { Ease, giveUp } from '../src/view/ease.ts';

/** Plays `s` seconds at `fps` and adds up the changes asked for. */
const play = (e: Ease, t: number, s: number, fps: number, busy = false) => {
  for (const end = t + s * 1000; t < end; t += 1000 / fps) e.frame(t + 1, busy, 6);
  return t;
};
describe('keeping the picture smooth', () => {
  it('forgives a slow opening and a tab left in the background', () => {
    const e = new Ease();
    let t = play(e, 0, 10, 4);
    t = play(e, t, 20, 60);
    for (let i = 0; i < 8; i++) t = play(e, t + 90e3, 6, 60);
    expect(e.depth).toBe(0);
  });
  it('does not blame the card for work under way', () => {
    const e = new Ease();
    const t = play(e, 0, 20, 60);
    play(e, t, 8, 9, true);
    expect(e.depth).toBe(0);
    play(e, t + 8e3, 30, 9, true);
    expect(e.depth).toBeGreaterThan(0);
  });
  it('gives up one thing after the other on a slow computer, even at one picture a second', () => {
    for (const fps of [15, 1]) {
      const e = new Ease();
      let t = play(e, 0, 13, fps);
      t = play(e, t, 20, fps);
      expect(e.depth).toBeGreaterThan(0);
      play(e, t, 200, fps);
      expect(e.depth).toBe(6);
    }
  });
  it('takes it back once all is well, but does not swing to and fro', () => {
    const e = new Ease();
    let t = play(e, 0, 13, 60);
    t = play(e, t, 7, 12);
    expect(e.depth).toBe(1);
    t = play(e, t, 30, 60);
    expect(e.depth).toBe(1);
    t = play(e, t, 40, 60);
    expect(e.depth).toBe(0);
    // Too slow again without it: the next attempt is twice as far away.
    t = play(e, t, 12, 12);
    const now = e.depth;
    expect(now).toBeGreaterThan(0);
    play(e, t, 70, 60);
    expect(e.depth).toBe(now);
  });
  it('touches the look of the game after its sharpness, and never against the player', () => {
    expect(giveUp(2, 2, true)).toEqual(['sharp', 'sharp', 'look', 'look', 'flat', 'lean']);
    expect(giveUp(1, 0, false)).toEqual(['lean']);
  });
});
describe('graphics cards', () => {
  it('gives the finest picture to a strong card, even caught asleep', () => {
    for (const n of [
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'NVIDIA GeForce GTX 1660 Ti',
      'ANGLE (AMD, AMD Radeon RX 6800 XT Direct3D11 vs_5_0 ps_5_0)',
      'AMD Radeon RX 7900 XTX',
      'Apple M3 Pro',
      'Intel(R) Arc(TM) A770 Graphics',
    ])
      expect(grade(n, 60, false), n).toBe(3);
    expect(grade('Intel(R) UHD Graphics 620', 12, false)).toBe(1);
    expect(grade('AMD Radeon(TM) Graphics', 40, false)).toBe(2);
  });
});
describe('the street remembers the computer', () => {
  it('starts again from what the card could hold, and forgets it with another card', () => {
    const kept = new Map<string, string>(),
      was = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
    });
    try {
      expect(recall('Quadro P1000')).toBe(3);
      learn('Quadro P1000', 2);
      expect(recall('Quadro P1000')).toBe(2);
      expect(recall('RTX 4070')).toBe(3);
      kept.set('mandat.street', 'not a note');
      expect(recall('Quadro P1000')).toBe(3);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: was });
    }
  });
});
