import { CELLS, estate, idx, MAP, peril, rulesAt, type Streets, TRACK } from '@mandat/shared';
import { describe, expect, it } from 'vitest';

/** A crossing at (10, 10): `h` along x, `v` along z, level by level; `cut` leaves out the arm on that side. */
function crossing(
  h: number,
  v: number,
  pop: number,
  o: { cut?: 'west' | 'south'; dirt?: boolean; ring?: boolean } = {},
) {
  const road = new Uint8Array(CELLS),
    surf = new Uint8Array(CELLS),
    ring = new Set<number>();
  for (let k = -4; k <= 4; k++) {
    if (!(o.cut === 'west' && k < 0)) road[idx(10 + k, 10)] = h;
    if (k && !(o.cut === 'south' && k > 0)) {
      road[idx(10, 10 + k)] = v;
      if (o.dirt) surf[idx(10, 10 + k)] = TRACK;
    }
  }
  road[idx(10, 10)] = Math.max(h, v);
  if (o.ring) ring.add(idx(10, 10));
  return { road, surf, ring: (i) => ring.has(i), pop: () => pop } satisfies Streets;
}
const at = idx(10, 10);

describe('code de la route', () => {
  it('une avenue a ses feux, sauf au village', () => {
    expect(rulesAt(crossing(2, 1, 300), at)).toEqual(['light', 'light', 'light', 'light']);
    const r = rulesAt(crossing(2, 1, 80), at);
    expect(r.slice(0, 2)).toEqual(['free', 'free']);
    expect(r[2]).not.toBe('free');
  });
  it('au hameau, on laisse passer à droite', () => {
    expect(rulesAt(crossing(1, 1, 20), at)).toEqual(['right', 'right', 'right', 'right']);
  });
  it('à chaque carrefour signalé, un seul axe a la priorité', () => {
    for (const pop of [70, 200, 400])
      for (let y = 5; y < 60; y += 5)
        for (let x = 5; x < 60; x += 5) {
          const n = crossing(1, 1, pop),
            moved: Streets = { ...n, road: new Uint8Array(CELLS), surf: new Uint8Array(CELLS) };
          const road = moved.road as Uint8Array;
          for (let k = -2; k <= 2; k++) road[idx(x + k, y)] = road[idx(x, y + k)] = 1;
          const r = rulesAt(moved, idx(x, y));
          if (r[0] === 'light') continue;
          expect(r[0]).toBe(r[1]);
          expect(r[2]).toBe(r[3]);
          expect([r[0], r[2]].filter((q) => q === 'free')).toHaveLength(1);
        }
  });
  it('une rue qui finit sur une autre cède le passage, un chemin de terre aussi', () => {
    // Coming from the only arm of the south-north street.
    const t = rulesAt(crossing(1, 1, 100, { cut: 'south' }), at);
    expect(t.slice(0, 2)).toEqual(['free', 'free']);
    expect(['yield', 'stop']).toContain(t[2]);
    const d = rulesAt(crossing(1, 1, 900, { dirt: true }), at);
    expect(d.slice(0, 2)).toEqual(['free', 'free']);
    expect(d[2]).not.toBe('light');
  });
  it('sur un rond-point tout le monde cède, sur une autoroute personne ne s’arrête', () => {
    expect(rulesAt(crossing(1, 1, 500, { ring: true }), at)).toEqual(['yield', 'yield', 'yield', 'yield']);
    const h = rulesAt(crossing(3, 2, 500), at);
    expect(h.slice(0, 2)).toEqual(['free', 'free']);
    expect(h.slice(2)).toEqual(['yield', 'yield']);
  });
  it('un carrefour sans panneau est plus dangereux qu’un feu, et un nid-de-poule n’aide pas', () => {
    const bare = peril(crossing(1, 1, 20), at),
      lit = peril(crossing(2, 1, 400), at),
      ring = peril(crossing(1, 1, 400, { ring: true }), at),
      plain = crossing(1, 1, 400);
    expect(bare).toBeGreaterThan(lit);
    expect(lit).toBeGreaterThan(ring);
    expect(peril(plain, at + 2)).toBe(1);
    (plain.surf as Uint8Array)[at + 2] = 90;
    expect(peril(plain, at + 2)).toBeGreaterThan(1);
    expect(MAP).toBeGreaterThan(20);
  });
  it('au cœur d’un lotissement, un petit rond-point ; pas en rase campagne, ni sur un chemin de terre', () => {
    // One crossing in two or so is laid out that way.
    const on = Array.from({ length: 90 }, (_, k) => {
      const road = new Uint8Array(CELLS),
        [x, y] = [8 + (k % 10) * 7, 8 + Math.floor(k / 10) * 6];
      for (let q = -3; q <= 3; q++) road[idx(x + q, y)] = road[idx(x, y + q)] = 1;
      return { ...crossing(1, 1, 200), road, i: idx(x, y) };
    });
    const homes = () => true;
    const laid = on.filter((n) => estate(n, n.i, homes)).length;
    expect(laid).toBeGreaterThan(30);
    expect(laid).toBeLessThan(60);
    const n = on.find((q) => estate(q, q.i, homes))!;
    expect(estate(n, n.i, () => false)).toBe(false);
    expect(estate({ ...n, surf: new Uint8Array(CELLS).fill(TRACK) }, n.i, homes)).toBe(false);
    n.road[n.i + 1] = 2;
    expect(estate(n, n.i, homes)).toBe(false);
  });
});
