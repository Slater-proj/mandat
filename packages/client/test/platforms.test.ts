import { idx, type LineDTO } from '@mandat/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { S } from '../src/state.ts';
import { halts, platforms } from '../src/view/platforms.ts';
import { CAR, TRAIN } from '../src/view/traffic.ts';

const line = (y = 20, from = 10, to = 40): LineDTO => ({
  id: 't',
  k: 'train',
  a: 0,
  b: 1,
  p: [idx(from, y), idx(to, y)],
  len: to - from,
  on: true,
  why: '',
  load: 0,
  cash: 0,
});
const long = (l: ReturnType<typeof halts>) =>
  l.map((h) => Math.hypot(h.l[0].x - h.l.at(-1)!.x, h.l[0].z - h.l.at(-1)!.z));
beforeEach(() => {
  for (const k of ['road', 'at', 'rail', 'span'] as const) (S[k] as { fill(v: number): void }).fill(0);
  for (let x = 10; x <= 40; x++) S.rail[idx(x, 20)] = 1;
});
describe('platforms', () => {
  it('are as long as the train, on both sides and at both ends', () => {
    const l = halts([line()]);
    expect(l).toHaveLength(4);
    for (const d of long(l)) expect(d).toBeGreaterThan(TRAIN * CAR - 0.3);
  });
  it('stop at a level crossing and keep off what is built', () => {
    S.road[idx(13, 20)] = 1;
    const l = halts([line()]);
    for (const h of l) for (const q of h.l) expect(Math.floor(q.x)).not.toBe(13);
    expect(Math.min(...long(l))).toBeLessThan(3);
  });
  it('are laid once where two lines share the track', () => {
    expect(halts([line(), { ...line(), id: 'u' }])).toHaveLength(4);
  });
  it('look up at the sky and never touch the coaches', () => {
    const l = halts([line()]),
      g = platforms(l, () => 0),
      [p, n] = [g.attributes.position, g.attributes.normal];
    let up = 0;
    for (let i = 0; i < p.count; i++) {
      expect(Math.abs(p.getZ(i) - 20.5)).toBeGreaterThan(0.07);
      expect(Math.abs(p.getZ(i) - 20.5)).toBeLessThan(0.5);
      if (n.getY(i) > 0.9) up++;
      // The slopes at both ends are floor too: turned the wrong way, they would be invisible from above.
      if (n.getY(i) < -0.5) expect(n.getY(i)).toBeCloseTo(-1, 5);
    }
    expect(up).toBeGreaterThan(200);
  });
});
