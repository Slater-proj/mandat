import { expect, test, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { footing, gang, turned } = await import('../src/view/rise.ts');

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
  // Each worker goes from spot to spot, by neighbouring ones.
  for (let i = 0; i < 9; i++) {
    const l = gang(f, i, i % 2 > 0, i / 9);
    expect(l.length).toBeGreaterThan(3);
    for (const o of l) expect(l.some((q) => q !== o && Math.hypot(q.x - o.x, q.z - o.z) < f.step * 1.1)).toBe(true);
  }
  // The plot turns with its building.
  for (const o of turned(f, Math.PI / 2).high) expect(o.x < 0 && o.z > 0).toBe(true);
});
test('a finished building leaves no slab to stand on, but its ground', () => {
  const f = footing(slab(-0.3, -0.3, 0.3, 0.3, 2), 0, 1, 0.5);
  expect(f.high).toHaveLength(0);
  expect(gang(f, 0, true, 0.5).every((o) => o.y < 0.1)).toBe(true);
});
