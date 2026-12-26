import { expect, test, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { footing, turned } = await import('../src/view/rise.ts'),
  { ganger, walk } = await import('../src/view/gangers.ts');
/** Pace of a person on the map: a centimetre in cells. */
const CM = 0.126 / 175;

/** Two triangles, facing the sky. */
const slab = (x0: number, z0: number, x1: number, z1: number, y: number) => [
  ...[x0, y, z0, x0, y, z1, x1, y, z1],
  ...[x0, y, z0, x1, y, z1, x1, y, z0],
];
test('builders stand on what is built, never in the air nor inside a wall', () => {
  // A plot of four cells: a hall in one corner, whose slab is a metre up, a platform, and open ground.
  const p = [...slab(-1, -1, 0, 0, 1), ...slab(0.2, 0.2, 0.9, 0.9, 0.1)],
    f = footing(p, 0, 2, 1);
  expect(f.high.length).toBeGreaterThan(10);
  for (const o of f.high) expect(o.x < 0 && o.z < 0 && Math.abs(o.y - 1) < 1e-5).toBe(true);
  for (const o of f.low) {
    expect(o.x < 0 && o.z < 0, 'nobody inside the hall').toBe(false);
    expect(o.y).toBeCloseTo(o.x > 0.2 && o.z > 0.2 && o.x < 0.9 && o.z < 0.9 ? 0.1 : 0.02);
  }
  // Whatever the stage and the hour, everybody has their feet on something, and nobody runs or jumps.
  const seen = new Set<string>();
  for (const phase of [0, 1, 2, 3, 4])
    for (let i = 0; i < 9; i++) {
      let was: ReturnType<typeof ganger> = null;
      for (let t = 0; t < 400; t += 0.25) {
        const o = ganger(f, { id: 5, phase, crane: true, open: phase < 4 }, i, t, CM);
        if (!o) break;
        seen.add(o.act);
        const under = [...f.high, ...f.low].filter((q) => Math.hypot(q.x - o.x, q.z - o.z) < f.step);
        expect(
          under.some((q) => Math.abs(q.y - o.y) < 0.09),
          `${o.act} ${phase} ${i} ${t}`,
        ).toBe(true);
        if (was) expect(Math.hypot(o.x - was.x, o.z - was.z), `${was.act} ${o.act} ${t}`).toBeLessThan(0.05);
        was = o;
      }
    }
  for (const act of ['dig', 'cart', 'strike', 'rake', 'nail', 'lay', 'plank', 'sack', 'saw', 'paint', 'guide', 'note'])
    expect(seen.has(act), act).toBe(true);
  // The plot turns with its building.
  for (const o of turned(f, Math.PI / 2).high) expect(o.x < 0 && o.z > 0).toBe(true);
});
test('a finished building leaves no slab to stand on, but its ground', () => {
  const f = footing(slab(-0.3, -0.3, 0.3, 0.3, 2), 0, 1, 0.5);
  expect(f.high).toHaveLength(0);
  const s = { id: 1, phase: 2, crane: false, open: true };
  expect(ganger(f, s, 1, 9, CM), 'it fills its plot: they are inside').toBe(null);
  const g = footing(slab(-0.3, -0.3, 0.3, 0.3, 2), 0, 1.4, 0.5);
  for (let t = 0; t < 200; t += 5) expect(ganger(g, s, 1, t, CM)!.y).toBeLessThan(0.1);
});
test('one walks round what stands there, not through it', () => {
  const f = footing(slab(-0.3, -0.3, 0.3, 0.3, 2), 0, 1.4, 0.5),
    [a, b] = [
      f.low.find((o) => o.x < -0.4 && Math.abs(o.z) < 0.1)!,
      f.low.find((o) => o.x > 0.4 && Math.abs(o.z) < 0.1)!,
    ],
    way = walk(f.low, a, b, f.step);
  expect(way[way.length - 1]).toBe(b);
  for (const o of way) expect(Math.abs(o.x) < 0.3 && Math.abs(o.z) < 0.3).toBe(false);
});
