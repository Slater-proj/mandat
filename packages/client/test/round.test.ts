import { describe, expect, it } from 'vitest';
import { between, block, carve, rounded, STEPS } from '../src/view/round.ts';

const n = 12,
  M = n + 1,
  bump = () => {
    const c = new Float32Array(M * M);
    c[6 * M + 6] = 1;
    return c;
  },
  grid = () => new Float32Array((n * STEPS + 1) ** 2);

describe('ground seen from the ground', () => {
  it('goes through every height of the map', () => {
    const c = new Float32Array(M * M).map((_, i) => Math.sin(i * 1.7) * 0.4),
      h = grid();
    rounded(c, new Uint8Array(M * M), n, h);
    for (let z = 0; z <= n; z++)
      for (let x = 0; x <= n; x++) expect(h[z * STEPS * (n * STEPS + 1) + x * STEPS]).toBeCloseTo(c[z * M + x], 5);
  });
  it('turns a pyramid into a hill', () => {
    const h = grid();
    rounded(bump(), new Uint8Array(M * M), n, h);
    // A quarter of a cell from the top, a pyramid has already lost a quarter of its height.
    expect(between(h, n, 6.25, 6)).toBeGreaterThan(0.85);
  });
  it('leaves the edges of streets and buildings straight', () => {
    const c = bump(),
      h = grid();
    rounded(c, new Uint8Array(M * M).fill(1), n, h);
    expect(between(h, n, 6.25, 6)).toBeCloseTo(0.75, 5);
  });
  it('draws a plain with two triangles a cell, and no crack between blocks', () => {
    const h = grid(),
      flat = rounded(new Float32Array(M * M), new Uint8Array(M * M), n, h);
    expect(block(h, flat, n, 0, 0, 6).index!.count).toBe(6 * 6 * 6);
    const k = rounded(bump(), new Uint8Array(M * M), n, h),
      edge = (g: ReturnType<typeof block>) => {
        const p = g.attributes.position,
          l = new Set<string>();
        for (let i = 0; i < p.count; i++) if (p.getX(i) === 6) l.add(`${p.getZ(i)} ${p.getY(i).toFixed(5)}`);
        return [...l].sort();
      };
    expect(edge(block(h, k, n, 0, 0, 6))).toEqual(edge(block(h, k, n, 6, 0, 6)).filter((s) => +s.split(' ')[0] <= 6));
  });
  it('shows the holes left by the machines, and spares the shoulder of the street', () => {
    const h = grid(),
      curved = rounded(new Float32Array(M * M), new Uint8Array(M * M), n, h),
      hole = new Array<number>(STEPS * STEPS).fill(-10),
      road = 5 * n + 4;
    carve(h, curved, n, new Map([[5 * n + 5, hole]]), 0.01, (i) => i === road);
    expect(between(h, n, 5.5, 5.5)).toBeCloseTo(-0.1, 5);
    // The edge shared with the street stays level, the one shared with the meadow does not.
    expect(between(h, n, 5, 5.5)).toBe(0);
    expect(between(h, n, 5.5, 5)).toBeCloseTo(-0.1, 5);
    expect(between(h, n, 4.5, 5.5)).toBe(0);
    // Drawn finely wherever it moved.
    expect(block(h, curved, n, 5, 5, 1).index!.count).toBe(STEPS * STEPS * 6);
  });
  it('never comes up through a street that twists as it climbs', () => {
    const n = 1,
      F = n * STEPS + 1,
      h = new Float32Array(F * F),
      c = new Float32Array([0, 1, 1, 0]),
      k = rounded(c, new Uint8Array(4).fill(1), n, h, () => true);
    expect(k[0]).toBe(1);
    // The tarmac follows the four corners evenly.
    for (let q = 0; q < F; q++)
      for (let p = 0; p < F; p++) {
        const [u, v] = [p / STEPS, q / STEPS];
        expect(h[q * F + p]).toBeCloseTo(u * (1 - v) + (1 - u) * v, 5);
      }
  });
});
