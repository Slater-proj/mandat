/** From what the server says about somebody to a body, a build and clothes. The same every day, for life. */
import { type Garb, ON_DUTY, type Wear } from '@mandat/shared';
import type { Kind } from './cast.ts';

/** How the top is worn or patterned, understood by the shader of crowd.ts. */
export const CUTS = ['plain', 'stripes', 'checks', 'vest', 'apron', 'overalls', 'hood'] as const;
export type Cut = (typeof CUTS)[number];
export const HATS = ['none', 'cap', 'straw', 'beanie'] as const;
export type Hat = (typeof HATS)[number];
type Hsl = readonly [number, number, number];
export interface Dress {
  kind: Kind;
  woman: boolean;
  top: Hsl;
  low: Hsl;
  cut: Cut;
  hat: Hat;
  /** Grey in the hair, 0 to 1. */
  grey: number;
  /** Factor on the light of the skin. */
  skin: number;
  /** Compared with the ordinary body. */
  tall: number;
  wide: number;
  /** Scan to wear it on, when the occasion asks for one in particular. */
  body?: string;
}
/** A number that has nothing in common with its neighbours. */
export const mix = (n: number) => {
  let h = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
};
/** Everyday trousers and skirts: denim, black, beige, grey, olive, burgundy. */
const LOWS: Hsl[] = [
    [0.61, 0.42, 0.42],
    [0.61, 0.35, 0.56],
    [0.62, 0.1, 0.2],
    [0.1, 0.28, 0.62],
    [0.6, 0.05, 0.45],
    [0.22, 0.2, 0.4],
    [0.98, 0.35, 0.34],
    [0.07, 0.3, 0.36],
  ],
  WORK: Partial<Record<Garb, { top: Hsl; low: Hsl; cut: Cut; hat: Hat }>> = {
    worker: { top: [0.6, 0.45, 0.4], low: [0.6, 0.45, 0.36], cut: 'overalls', hat: 'cap' },
    farmer: { top: [0.02, 0.5, 0.5], low: [0.36, 0.3, 0.34], cut: 'overalls', hat: 'straw' },
    apron: { top: [0.1, 0.05, 0.85], low: [0.6, 0.1, 0.25], cut: 'apron', hat: 'none' },
    cleric: { top: [0.6, 0.05, 0.16], low: [0.6, 0.05, 0.14], cut: 'plain', hat: 'none' },
    gang: { top: [0.6, 0.08, 0.2], low: [0.6, 0.06, 0.16], cut: 'hood', hat: 'none' },
  },
  BODY: Partial<Record<Garb, Kind>> = {
    suit: 'suit',
    police: 'police',
    fire: 'fire',
    medic: 'medic',
    builder: 'builder',
    soldier: 'soldier',
  };
/** `atWork`: on the job, or on the way there or back. */
export function dressOf(id: number, q: Wear | undefined, atWork: boolean): Dress {
  const h = mix(id),
    g = mix(id ^ 0x5bd1e995),
    r = (n: number) => ((h >>> n) & 255) / 255,
    s = (n: number) => ((g >>> n) & 255) / 255,
    // Somebody nobody knows: a passer-by from elsewhere.
    w: Wear = q ?? { woman: (h & 1) === 1, age: 2, garb: 'plain', means: 1 },
    garb = ON_DUTY.has(w.garb) && !atWork ? 'plain' : w.garb,
    child = w.age === 0,
    kind = child ? (w.woman ? 'girl' : 'boy') : (BODY[garb] ?? (w.woman ? 'woman' : 'man')),
    work = child ? undefined : WORK[garb],
    old = w.age === 3;
  return {
    kind,
    woman: w.woman,
    // The poor wear what is left of the colour, the rich what is in fashion.
    top: work?.top ?? [s(0), [0.16, 0.3, 0.46][w.means] * (old ? 0.6 : 1) * (0.5 + s(8)), 0.42 + s(16) * 0.3],
    low: work?.low ?? LOWS[(g >>> 24) % (old ? 5 : LOWS.length)],
    cut: work?.cut ?? (r(4) < 0.16 ? 'stripes' : r(4) < 0.28 ? 'checks' : 'plain'),
    hat: work?.hat ?? (r(12) < (old ? 0.3 : 0.12) ? (old && r(18) < 0.5 ? 'straw' : 'cap') : 'none'),
    grey: old ? 0.6 + r(20) * 0.4 : w.age === 2 && r(20) < 0.25 ? 0.35 : 0,
    skin: 0.86 + s(4) * 0.26,
    tall: (old ? 0.965 : 1) * (0.95 + r(8) * 0.09),
    wide: (child ? 0.97 : w.age === 1 ? 0.96 : 1) + r(16) ** 2 * (child ? 0.08 : 0.17),
  };
}
/** Scans in short sleeves. */
const ATHLETES = { man: ['12', '13', '15'], woman: ['04', '07'] };
/** Shirt and trousers of a team, on player `i`: nobody plays in a jacket. */
export function jersey(i: number, d: Dress, top: Hsl, low: Hsl): Dress {
  const kind = d.woman ? 'woman' : 'man',
    l = ATHLETES[kind];
  return { ...d, kind, top, low, cut: 'plain', hat: 'none', body: l[mix(i) % l.length] };
}
/** Colours in 0 to 1 packed in one number that a 32-bit float holds exactly. */
export const packRgb = (r: number, g: number, b: number) =>
  Math.round(Math.min(1, r) * 255) * 65536 + Math.round(Math.min(1, g) * 255) * 256 + Math.round(Math.min(1, b) * 255);
/** Winter clothes over the summer ones of the scans: 1 long sleeves and trousers, 2 a hat as well, 3 dressed to ski. */
const layers = (deed: string, cold: number, h: number) =>
  deed === 'ski' || deed === 'board' ? 3 : cold > 0.35 + ((h >>> 5) % 10) / 40 ? (cold > 0.7 && h % 3 ? 2 : 1) : 0;
/**
 * What somebody puts on when it is `cold` (0 to 1), as one number: the whole part says how much, the rest its colour.
 * Uniforms are the same all year round.
 */
export function against(key: number, kind: Kind, deed: string, cold: number): number {
  const h = mix(key ^ 0x5bd1e995);
  return layers(deed, /police|fire|medic|builder|swat|soldier/.test(kind) ? 0 : cold, h) + ((h >>> 14) % 97) / 100;
}
