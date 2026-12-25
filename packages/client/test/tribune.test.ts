import { PART, PARTS, type SpeechDTO } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { moment, place, platform, reply, Seats, shut } from '../src/view/tribune.ts';

const speech = (heard: number, shares: number[]): SpeechDTO => ({
  tone: 'unite',
  theme: 'care',
  vow: '',
  days: 0,
  by: 'Camille',
  who: 0,
  mandate: 1,
  at: 1000,
  heard,
  shares,
  crowd: 90,
  won: 0,
});
describe('la place, un soir de discours', () => {
  it('l’estrade se monte avant, le maire arrive, parle, attend la réponse, et tout se range', () => {
    expect(moment(speech(0, []), 900).up).toBe(false);
    expect(moment(speech(0, []), 990)).toMatchObject({ up: true, on: false });
    expect(moment(speech(0, []), 1001)).toMatchObject({ on: true, talks: true, part: -1 });
    expect(moment(speech(1, [80]), 1000 + PART)).toMatchObject({ talks: false, part: 0, share: 80 });
    expect(moment(speech(1, [80]), 1000 + PART + 4)).toMatchObject({ talks: true, part: -1 });
    expect(moment(speech(PARTS.length, [80, 50, 50, 60]), 1000 + PART * PARTS.length + 20).up).toBe(false);
  });
  it('la place répond selon la part conquise', () => {
    const count = (share: number, k: string) =>
      Array.from({ length: 400 }, (_, i) => reply(i + 1, { up: true, on: true, talks: false, part: 1, share })).filter(
        (q) => q === k,
      ).length;
    expect(count(90, 'cheer')).toBeGreaterThan(280);
    expect(count(90, 'boo')).toBe(0);
    expect(count(15, 'boo')).toBeGreaterThan(count(15, 'cheer'));
  });
  it('chacun garde sa place quand d’autres arrivent ou partent, et personne n’est sur l’estrade', () => {
    const s = new Seats(),
      ids = Array.from({ length: 60 }, (_, i) => i * 7);
    s.fill(ids);
    const was = ids.map((id) => s.at(id));
    expect(new Set(was).size).toBe(60);
    s.fill([999, ...ids.slice(1), 1000]);
    expect(ids.slice(1).map((id) => s.at(id))).toEqual(was.slice(1));
    expect(s.at(999)).toBe(was[0]);
    // Half of them go home: the others close the ranks, one after the other.
    for (let i = 0; i < 60; i++) s.fill(ids.slice(30));
    expect(Math.max(...ids.slice(30).map((id) => s.at(id)))).toBeLessThan(33);
    expect(new Set(ids.slice(30).map((id) => s.at(id))).size).toBe(30);
    expect(s.at(ids[0])).toBe(-1);
    const l = Array.from({ length: 240 }, (_, i) => place(i, 240, 2));
    for (const [i, p] of l.entries()) {
      expect(p.z).toBeGreaterThan(platform(2) + 0.1 + 0.08);
      // The far lane stays open, and nothing drives where somebody stands.
      expect(p.z).toBeLessThan(2 / 2 + 0.52);
      expect(shut(p.x, p.z, 240, 2)).toBe(true);
      for (const q of l.slice(0, i)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.07);
    }
    expect(shut(0, 1.75, 240, 2)).toBe(false);
  });
});
