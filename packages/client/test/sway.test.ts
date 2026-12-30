import { describe, expect, it } from 'vitest';
import { type Sway, slowing, sway, verve } from '../src/view/sway.js';

/** Drives a car up to a line `d` cells away, and tells how hard it braked and where it stopped. */
function brake(d: number, pace: number) {
  const dt = 1 / 60;
  let [v, left, hardest] = [pace, d, 0];
  for (let t = 0; t < 12; t += dt) {
    const to = Math.min(pace, slowing(left, pace)),
      was = v;
    v += Math.max(-pace * 4.5 * dt, Math.min(pace * 0.7 * dt, to - v));
    hardest = Math.max(hardest, (was - v) / dt);
    left -= v * dt;
  }
  return { left, v, hardest };
}

describe('braking', () => {
  it('stops at the line, never past it', () => {
    for (const pace of [0.6, 0.9, 1.3, 1.8]) {
      const { left, v } = brake(0.87, pace);
      expect(left).toBeGreaterThan(-0.01);
      expect(left).toBeLessThan(0.03);
      expect(v).toBeLessThan(0.05);
    }
  });
  it('is spread over the whole distance instead of being left to the last moment', () => {
    // Rule of before: four times the distance left, whatever the speed.
    const late = 4 * 1.3;
    expect(brake(0.87, 1.3).hardest).toBeLessThan(late / 2);
  });
});
describe('picking up speed', () => {
  it('pulls hardest from a standstill', () => {
    expect(verve(0, 1)).toBeGreaterThan(verve(0.5, 1));
    expect(verve(0.5, 1)).toBeGreaterThan(verve(1, 1));
    expect(verve(3, 1)).toBeGreaterThan(0);
  });
});
describe('springs', () => {
  const run = (f: (t: number) => [v: number, a: number], end: number, beat = 1) => {
    let s: Sway | undefined;
    const seen: Sway[] = [];
    for (let t = 0; t < end; t += 1 / 60) {
      s = sway(s, ...f(t), 1 / 60, beat);
      seen.push({ ...s });
    }
    return seen;
  };
  it('dips the nose under braking, lifts it when pulling away, and settles', () => {
    const down = run((t) => [Math.max(0, 1.2 - t), 0], 4);
    expect(Math.max(...down.map((s) => s.pitch))).toBeGreaterThan(0.01);
    expect(Math.abs(down[down.length - 1].pitch)).toBeLessThan(0.001);
    const up = run((t) => [Math.min(1.2, t), 0], 4);
    expect(Math.min(...up.map((s) => s.pitch))).toBeLessThan(-0.01);
  });
  it('rolls outwards in a bend: to one side on the left, to the other on the right', () => {
    const roll = (way: number) => run((t) => [1, way * t], 1)[55].roll;
    expect(roll(1)).toBeGreaterThan(0.01);
    expect(roll(-1)).toBeCloseTo(-roll(1), 6);
  });
  it('stays within bounds after a jolt, a long absence or a fast forward', () => {
    let s = sway(undefined, 2, 0, 0.016);
    s = sway(s, 0, 3, 0.016);
    for (let i = 0; i < 200; i++) {
      s = sway(s, i % 2 ? 5 : 0, i, i % 7 ? 0.1 : 3);
      expect(Math.abs(s.pitch)).toBeLessThan(0.09);
      expect(Math.abs(s.roll)).toBeLessThan(0.11);
    }
    const fast = run((t) => [t * 16, 0], 1, 16);
    expect(Math.abs(fast[fast.length - 1].pitch)).toBeLessThan(0.002);
  });
});
