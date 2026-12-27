/**
 * Bridges over water. The length picks what an engineer would build there: a footbridge or a single arch over a brook, a
 * truss or stone arches over a river, stays or a hanging deck over an arm of the sea. Where it stands picks among those
 * that fit, so that two bridges of a town are seldom alike, and so that each stays the same from one visit to the next.
 * Lengths in cells of 14 m. Pure geometry: it writes into a mould and knows nothing of the game.
 */
import * as T from 'three';

/** A point of the deck: middle of the road, the way it goes, distance from the start, half the width, height. */
export interface Deck {
  x: number;
  z: number;
  dx: number;
  dz: number;
  d: number;
  half: number;
  y: number;
}
interface Mould {
  quad(a: number[], b: number[], c: number[], d: number[], k: T.Color, flat?: boolean): void;
}
export type Style = 'timber' | 'arch' | 'slab' | 'stone' | 'truss' | 'girder' | 'bow' | 'stay' | 'hang';
const hue = (c: string) => new T.Color(c),
  CONCRETE = hue('#bdbab2'),
  SHADE = hue('#96938b'),
  STONE = [hue('#a79f90'), hue('#b3ab9b'), hue('#9a9284')],
  COPING = hue('#c9c2b2'),
  WOOD = [hue('#8a6a48'), hue('#7a5c3d'), hue('#96754f')],
  CABLE = hue('#d9dcdd'),
  VAULT = hue('#6d675d'),
  /** Coats that keep steel from rusting, as seen on real ones. */
  PAINT = ['#5f7d6b', '#7a3b2e', '#8b9aa3', '#e2dfd6', '#3f5870', '#a4452f'].map(hue);
/** Thickness of a deck. */
const THICK = 0.075;
/** What fits a length, straight or not, for a street or a railway. */
export function fits(long: number, straight: boolean, rail: boolean, wide: boolean): Style[] {
  if (long < 1.7) return rail ? ['arch', 'slab'] : ['timber', 'arch', 'slab'];
  if (!straight) return long < 7 ? ['stone', 'girder'] : ['girder'];
  if (wide) return ['girder'];
  if (long < 5) return ['stone', 'truss', 'bow', 'girder'];
  if (rail) return ['stone', 'truss', 'bow'];
  if (long < 9) return ['stone', 'truss', 'bow', 'stay'];
  return ['stay', 'hang', 'bow', 'truss'];
}
export const chance = (x: number, z: number) => {
  const v = Math.sin(Math.floor(x) * 12.9898 + Math.floor(z) * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
type V = [number, number, number];
/** Builds one bridge, from bank to bank. Returns what was chosen. */
export function bridge(m: Mould, l: Deck[], o: { rail: boolean; wide: boolean; sea: number }): Style {
  const [first, last] = [l[0], l[l.length - 1]],
    long = last.d - first.d,
    straight = l.every((c) => Math.abs(c.dx * first.dz - c.dz * first.dx) < 0.04),
    // The same from both ends: a street may be read either way.
    seed = chance(Math.min(first.x, last.x), Math.min(first.z, last.z)),
    all = fits(long, straight, o.rail, o.wide),
    style = all[Math.floor(seed * all.length)],
    paint = PAINT[Math.floor(seed * 97) % PAINT.length];
  /** Point of the deck at a distance from the start, away from the middle, above the road. */
  const at = (d: number, side: number, h: number): V => {
      let k = 1;
      while (k < l.length - 1 && l[k].d - first.d < d) k++;
      const [a, b] = [l[k - 1], l[k]],
        t = Math.max(0, Math.min(1, (d - a.d + first.d) / (b.d - a.d || 1))),
        q = (u: number, v: number) => u + (v - u) * t;
      return [q(a.x, b.x) - q(a.dz, b.dz) * side, q(a.y, b.y) + h, q(a.z, b.z) + q(a.dx, b.dx) * side];
    },
    /** Half the width there: it narrows down little by little, and what stands along the edge follows. */
    half = (d: number) => {
      let k = 1;
      while (k < l.length - 1 && l[k].d - first.d < d) k++;
      const [a, b] = [l[k - 1], l[k]];
      return a.half + (b.half - a.half) * Math.max(0, Math.min(1, (d - a.d + first.d) / (b.d - a.d || 1)));
    };
  /** A bar between two points, `w` across and `h` high. */
  const bar = (a: V, b: V, w: number, h: number, k: T.Color) => {
    const f = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      n = Math.hypot(...f) || 1,
      flat = Math.hypot(f[0], f[2]),
      // Across: level, at right angles to the bar. Upright bars take the direction of the deck.
      s = flat > n * 0.02 ? [-f[2] / flat, 0, f[0] / flat] : [-first.dz, 0, first.dx],
      u = [(f[1] * s[2]) / -n, (f[2] * s[0] - f[0] * s[2]) / -n, (f[1] * s[0]) / n],
      p = (q: V, i: number, j: number) => [0, 1, 2].map((e) => q[e] + (s[e] * i * w) / 2 + (u[e] * j * h) / 2);
    for (const [i0, j0, i1, j1] of [
      [-1, 1, 1, 1],
      [1, 1, 1, -1],
      [1, -1, -1, -1],
      [-1, -1, -1, 1],
    ])
      m.quad(p(a, i0, j0), p(b, i0, j0), p(b, i1, j1), p(a, i1, j1), k, false);
    m.quad(p(a, -1, -1), p(a, 1, -1), p(a, 1, 1), p(a, -1, 1), k, false);
    m.quad(p(b, -1, -1), p(b, 1, -1), p(b, 1, 1), p(b, -1, 1), k, false);
  };
  /** Something regular along the deck: `step` apart at most, both ends included. */
  const each = (step: number, f: (d: number, i: number, n: number, gap: number) => void, a = 0, b = long) => {
    const n = Math.max(1, Math.ceil((b - a) / step));
    for (let i = 0; i <= n; i++) f(a + ((b - a) * i) / n, i, n, (b - a) / n);
  };
  const deep = (d: number) => at(d, 0, 0)[1] - o.sea;
  /** Edge beams, and the underside. */
  const deck = (k: T.Color, thick = THICK, out = 0.02) => {
    each(0.5, (d, i, _n, gap) => {
      if (!i) return;
      const a = d - gap;
      for (const s of [-1, 1]) {
        const e = (q: number, h: number, w = out) => at(q, s * (half(q) + w), h);
        m.quad(e(a, -thick), e(d, -thick), e(d, -0.002), e(a, -0.002), k, false);
        m.quad(e(a, -0.002), e(d, -0.002), e(d, -0.002, -0.02), e(a, -0.002, -0.02), k, false);
        m.quad(at(a, 0, -thick), at(d, 0, -thick), e(d, -thick), e(a, -thick), SHADE, false);
      }
    });
  };
  /** A railing: posts and rails, 1.1 m high. */
  const railing = (k: T.Color, thin: number, rows: number[], step: number, off = 0.004) => {
    for (const s of [-1, 1]) {
      each(step, (d) => bar(at(d, s * (half(d) + off), -0.004), at(d, s * (half(d) + off), 0.08), thin, thin, k));
      for (const h of rows)
        each(0.5, (d, i, _n, gap) => {
          if (i) bar(at(d - gap, s * (half(d) + off), h), at(d, s * (half(d) + off), h), thin * 0.8, thin * 0.8, k);
        });
    }
  };
  /** Low walls on each side. */
  const walls = (k: T.Color, top: T.Color, high = 0.072) => {
    each(0.5, (d, i, _n, gap) => {
      if (!i) return;
      for (const s of [-1, 1]) {
        const e = (q: number, w: number, h: number) => at(q, s * (half(q) + w), h),
          a = d - gap;
        m.quad(e(a, 0.024, -0.03), e(d, 0.024, -0.03), e(d, 0.024, high), e(a, 0.024, high), k, false);
        m.quad(e(a, -0.004, high), e(d, -0.004, high), e(d, -0.004, -0.02), e(a, -0.004, -0.02), k, false);
        m.quad(e(a, 0.03, high), e(d, 0.03, high), e(d, -0.01, high), e(a, -0.01, high), top, false);
        m.quad(e(a, 0.03, high), e(d, 0.03, high), e(d, 0.03, high - 0.014), e(a, 0.03, high - 0.014), top, false);
      }
    });
  };
  /** A pier: a wall across the water with a sharp nose upstream, and a cap under the deck. */
  const pier = (d: number, k: T.Color, w = 0.11, wide = 0.82) => {
    const h = half(d) * wide,
      p = (u: number, v: number, y: number): number[] => {
        const c = at(d + u, v, 0);
        return [c[0], y, c[2]];
      },
      [top, low] = [at(d, 0, 0)[1] - THICK, o.sea - 1.2],
      ring: [number, number][] = [
        [-w / 2, -h],
        [0, -h - w * 0.8],
        [w / 2, -h],
        [w / 2, h],
        [0, h + w * 0.8],
        [-w / 2, h],
      ];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      m.quad(p(a[0], a[1], low), p(b[0], b[1], low), p(b[0], b[1], top), p(a[0], a[1], top), k, false);
      // A footing at the level of the water.
      const f = (q: [number, number], y: number) => p(q[0] * 1.7, q[1] * 1.07, y);
      m.quad(f(a, low), f(b, low), f(b, o.sea + 0.03), f(a, o.sea + 0.03), SHADE, false);
      m.quad(
        f(a, o.sea + 0.03),
        f(b, o.sea + 0.03),
        p(b[0], b[1], o.sea + 0.03),
        p(a[0], a[1], o.sea + 0.03),
        k,
        false,
      );
    });
  };
  /** Arches of masonry, from the water to just under the road. */
  const vaults = (many: number) => {
    const gap = long / many,
      foot = 0.05;
    for (let q = 0; q < many; q++) {
      const [a, b] = [q * gap + foot, (q + 1) * gap - foot],
        mid = (a + b) / 2,
        N = 12,
        roof = Math.max(0.03, deep(mid) - 0.055),
        curve = (t: number): [number, number] => [
          mid - Math.cos(t * Math.PI) * ((b - a) / 2),
          Math.sin(t * Math.PI) ** 0.75 * roof,
        ];
      for (const s of [-1, 1]) {
        const e = (d: number, y: number, w = 0.02): number[] => {
          const c = at(d, s * (half(d) + w), 0);
          return [c[0], y, c[2]];
        };
        for (let i = 0; i < N; i++) {
          const [u, v] = [curve(i / N), curve((i + 1) / N)],
            up = (d: number) => at(d, 0, -0.02)[1];
          m.quad(
            e(u[0], o.sea + u[1]),
            e(v[0], o.sea + v[1]),
            e(v[0], up(v[0])),
            e(u[0], up(u[0])),
            STONE[(i + q) % 3],
            false,
          );
          // Ring of cut stones, standing a little proud.
          const lip = (c: [number, number]) => Math.min(up(c[0]), o.sea + c[1] + 0.028);
          m.quad(
            e(u[0], o.sea + u[1], 0.028),
            e(v[0], o.sea + v[1], 0.028),
            e(v[0], lip(v), 0.028),
            e(u[0], lip(u), 0.028),
            COPING,
            false,
          );
          const inner = (c: [number, number]) => {
            const g = at(c[0], 0, 0);
            return [g[0], o.sea + c[1], g[2]];
          };
          m.quad(e(u[0], o.sea + u[1]), e(v[0], o.sea + v[1]), inner(v), inner(u), VAULT, false);
        }
        // The pier between two of them.
        for (const [c, d] of [
          [q * gap, a],
          [b, (q + 1) * gap],
        ])
          m.quad(
            e(c, o.sea - 1.2),
            e(d, o.sea - 1.2),
            e(d, at(d, 0, -0.02)[1]),
            e(c, at(c, 0, -0.02)[1]),
            STONE[0],
            false,
          );
      }
      if (q) pier(q * gap, STONE[2], 0.1, 0.98);
    }
  };
  /** Piers a deck of beams needs, `far` apart at most. */
  const legs = (far: number, k: T.Color) => each(far, (d, i, n) => i > 0 && i < n && pier(d, k));
  /** Lanterns along a long one. */
  const lift = 0.44;
  if (style === 'timber') {
    deck(WOOD[1], 0.045);
    for (const s of [-0.5, 0.5]) bar(at(0, s * half(0), -0.06), at(long, s * half(long), -0.06), 0.035, 0.05, WOOD[1]);
    railing(WOOD[0], 0.013, [0.042, 0.082], 0.2);
    each(0.7, (d, i, n) => {
      if (!i || i === n) return;
      for (const s of [-0.75, 0.75]) {
        const p = at(d, s * half(d), -0.05);
        bar(p, [p[0], o.sea - 0.8, p[2]], 0.03, 0.03, WOOD[2]);
      }
      bar(at(d, -0.8 * half(d), -0.075), at(d, 0.8 * half(d), -0.075), 0.03, 0.03, WOOD[2]);
    });
  } else if (style === 'arch' || style === 'stone') {
    vaults(style === 'arch' ? 1 : Math.max(2, Math.round(long / 1.15)));
    walls(STONE[1], COPING);
  } else if (style === 'slab') {
    deck(CONCRETE);
    railing(paint, 0.009, [0.03, 0.055, 0.08], 0.22);
  } else if (style === 'girder') {
    deck(CONCRETE, 0.1, 0.03);
    walls(CONCRETE, COPING, 0.055);
    legs(2.4, CONCRETE);
  } else if (style === 'truss') {
    deck(paint, 0.09, 0.045);
    legs(3.2, STONE[0]);
    const high = long < 3 ? 0.17 : lift;
    for (const s of [-1, 1]) {
      const p = (d: number, h: number) => at(d, s * (half(d) + 0.034), h);
      each(0.42, (d, i, n, gap) => {
        if (!i) return;
        const a = d - gap;
        if (i === 1) bar(p(a, 0), p(d, high), 0.03, 0.03, paint);
        else if (i === n) bar(p(a, high), p(d, 0), 0.03, 0.03, paint);
        else {
          bar(p(a, high), p(d, high), 0.03, 0.034, paint);
          // Diagonals lean towards the middle, as the load asks.
          bar(p(a, i <= n / 2 ? high : 0), p(d, i <= n / 2 ? 0 : high), 0.014, 0.018, paint);
        }
        if (i < n) bar(p(d, 0), p(d, high), 0.018, 0.018, paint);
        bar(p(a, 0.01), p(d, 0.01), 0.028, 0.04, paint);
      });
    }
    if (high === lift)
      each(0.42, (d, i, n, gap) => {
        if (!i || i >= n) return;
        const w = half(d) + 0.034;
        bar(at(d, -w, high), at(d, w, high), 0.022, 0.03, paint);
        if (i + 1 < n) bar(at(d, i % 2 ? -w : w, high), at(d + gap, i % 2 ? w : -w, high), 0.012, 0.014, paint);
      });
    railing(paint, 0.007, [0.04, 0.078], 0.42, -0.004);
  } else if (style === 'bow') {
    deck(CONCRETE, 0.08, 0.045);
    railing(CABLE, 0.007, [0.04, 0.078], 0.25, -0.004);
    const many = Math.max(1, Math.round(long / 4)),
      gap = long / many,
      rise = Math.max(0.3, gap * 0.21);
    for (let q = 0; q < many; q++) {
      const curve = (t: number) => 4 * t * (1 - t) * rise;
      for (const s of [-1, 1]) {
        const p = (t: number, h: number) => at((q + t) * gap, s * (half((q + t) * gap) + 0.034), h);
        for (let i = 0; i < 18; i++)
          bar(p(i / 18, curve(i / 18)), p((i + 1) / 18, curve((i + 1) / 18)), 0.036, 0.046, paint);
        const n = Math.max(4, Math.round(gap / 0.26));
        for (let i = 1; i < n; i++)
          if (curve(i / n) > 0.09) bar(p(i / n, 0), p(i / n, curve(i / n)), 0.006, 0.006, CABLE);
      }
      // Both arches lean on each other where a lorry passes under.
      for (const t of [0.3, 0.4, 0.5, 0.6, 0.7]) {
        const d = (q + t) * gap,
          w = half(d) + 0.034;
        if (curve(t) > 0.4) bar(at(d, -w, curve(t)), at(d, w, curve(t)), 0.02, 0.03, paint);
      }
      if (q) pier(q * gap, CONCRETE);
    }
  } else {
    const high = Math.min(3, Math.max(0.9, long * (style === 'hang' ? 0.13 : 0.2))),
      one = style === 'stay' && long < 8,
      feet = one ? [long / 2] : style === 'hang' ? [long * 0.2, long * 0.8] : [long * 0.25, long * 0.75],
      tint = style === 'hang' ? paint : CONCRETE,
      side = (d: number) => half(d) + 0.045;
    deck(style === 'hang' ? paint : CONCRETE, 0.07, 0.06);
    railing(CABLE, 0.007, [0.04, 0.078], 0.25, -0.004);
    for (const d of feet) {
      pier(d, CONCRETE, 0.2, 1.12);
      for (const s of [-1, 1]) {
        const lean = style === 'stay' ? 0.45 : 0.92;
        bar(at(d, s * side(d), -THICK), at(d, s * side(d), high * 0.45), 0.055, 0.085, tint);
        bar(at(d, s * side(d), high * 0.45), at(d, s * side(d) * lean, high), 0.045, 0.075, tint);
      }
      // Braces, the lowest well above the lorries.
      for (const h of style === 'hang' ? [0.45, 0.72, 0.97] : [0.45, 0.95]) {
        const w = side(d) * (h > 0.45 ? 1 - ((style === 'stay' ? 0.55 : 0.08) * (h - 0.45)) / 0.55 : 1);
        if (high * h > lift) bar(at(d, -w, high * h), at(d, w, high * h), 0.05, 0.055, tint);
      }
    }
    if (style === 'stay') {
      const reach = one ? long / 2 : long / 4;
      for (const d of feet)
        for (const s of [-1, 1])
          for (const way of [-1, 1]) {
            const n = Math.max(4, Math.round(reach / 0.36));
            for (let i = 1; i <= n; i++) {
              const t = i / n;
              bar(
                at(d + way * reach * t * 0.97, s * (half(d) + 0.04), 0),
                at(d, s * side(d) * (1 - 0.5 * (0.35 + t * 0.6)), high * (0.62 + t * 0.35)),
                0.006,
                0.006,
                CABLE,
              );
            }
          }
    } else {
      const [a, b] = feet,
        sag = (d: number) =>
          d < a
            ? (high * d) / a
            : d > b
              ? (high * (long - d)) / (long - b)
              : 0.1 + (high - 0.1) * ((d - (a + b) / 2) / ((b - a) / 2)) ** 2;
      for (const s of [-1, 1]) {
        const p = (d: number, h: number) => at(d, s * (half(d) + 0.042), h);
        each(0.22, (d, i, n, gap) => {
          if (!i) return;
          bar(p(d - gap, sag(d - gap)), p(d, sag(d)), 0.014, 0.014, tint);
          if (i < n && sag(d) > 0.12) bar(p(d, 0), p(d, sag(d)), 0.004, 0.004, CABLE);
        });
      }
    }
  }
  return style;
}
