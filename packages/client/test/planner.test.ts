/** Roads laid out point by point: the line, what it costs in climbs and trees, and the hand that moves the points. */
import { cx, cy, idx, MAP, type Network, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { between, study, WEAVE_KEYS, weave } from '../../shared/src/draft.ts';
import { Planner } from '../src/view/planner.ts';

const joined = (l: number[]) =>
  l.every((i, k) => !k || Math.abs(cx(i) - cx(l[k - 1])) + Math.abs(cy(i) - cy(l[k - 1])) === 1);
const N = [idx(20, 20), idx(40, 28), idx(44, 60), idx(80, 62)];
const flat = () => new Uint8Array(MAP * MAP).fill(WATER + 2);
const land = (over: Partial<Network> = {}): Network =>
  ({
    road: new Uint8Array(MAP * MAP),
    span: new Uint8Array(MAP * MAP),
    over: new Uint8Array(MAP * MAP),
    flow: new Uint8Array(MAP * MAP),
    rail: new Uint8Array(MAP * MAP),
    surf: new Uint8Array(MAP * MAP),
    at: new Uint8Array(MAP * MAP),
    wet: () => false,
    ...over,
  }) as unknown as Network;

describe('tracé par points', () => {
  it.each(WEAVE_KEYS)('%s : une ligne sans trou ni retour, qui passe par chaque point', (how) => {
    for (const bend of [0, 4, 12]) {
      const l = weave(N, how, bend);
      expect(joined(l), `${how} ${bend}`).toBe(true);
      expect(new Set(l).size).toBe(l.length);
      expect(l[0]).toBe(N[0]);
      expect(l.at(-1)).toBe(N[3]);
      if (how !== 'square') for (const n of N) expect(l).toContain(n);
    }
  });
  it('la courbe ne s’éloigne pas follement de ses points', () => {
    for (const i of weave(N, 'smooth')) {
      expect(cx(i)).toBeGreaterThanOrEqual(12);
      expect(cx(i)).toBeLessThanOrEqual(88);
    }
  });
  it('un point ajouté sur la ligne se glisse entre ses deux voisins', () => {
    const l = weave(N, 'line');
    expect(between(N, l, l[3])).toBe(1);
    expect(between(N, l, l[l.length - 3])).toBe(3);
  });
  it('mesure la pente, les arbres, et ne compte rien pour un point seul', () => {
    const h = flat(),
      tree = new Uint8Array(MAP * MAP),
      l = weave([idx(20, 20), idx(40, 20)], 'line');
    for (let x = 30; x < 60; x++) h[idx(x, 20)] = WATER + 6;
    tree[idx(25, 20)] = tree[idx(26, 20)] = 1;
    const s = study(l, 1, 'auto', land(), h, tree);
    expect(s.why).toBe('');
    expect(s.length).toBe(20 * 14);
    expect(s.slope).toBeGreaterThan(20);
    expect(s.trees).toBe(2);
    expect(s.cost).toBeGreaterThan(0);
    expect(study([idx(20, 20)], 1, 'auto', land(), h, tree).cost).toBe(0);
  });
  it('la main pose, prend, glisse et retire les points', () => {
    const d = { on: true, nodes: [] as number[], sel: -1, weave: 'line' as const },
      p = new Planner(d, () => 0);
    for (const n of [idx(20, 20), idx(40, 20)]) {
      p.press(n);
      p.release();
    }
    expect(d.nodes).toEqual([idx(20, 20), idx(40, 20)]);
    p.press(idx(30, 20));
    expect(d.nodes[1]).toBe(idx(30, 20));
    p.move(idx(30, 28));
    p.release();
    expect(d.nodes).toEqual([idx(20, 20), idx(30, 28), idx(40, 20)]);
    expect(p.path).toContain(idx(30, 28));
    p.press(idx(41, 20));
    expect(p.held).toBe(2);
    expect(p.move(idx(30, 28))).toBe(false);
    p.drop();
    expect(d.nodes).toEqual([idx(20, 20), idx(30, 28)]);
    expect(p.ahead(idx(50, 28)).at(-1)).toBe(idx(50, 28));
    p.clear();
    expect(p.ready).toBe(false);
  });
});
