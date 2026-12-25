/**
 * The colours of somebody part by part, for the simple figures of the map: exactly what the scanned body in the same
 * clothes looks like from afar. Whoever loses or gains their real body, because the camera moves away or because the
 * machine cannot do more, keeps their coat, their skin, their hair and their size.
 */
import * as T from 'three';
import type { Kind } from './cast.ts';
import { type Dress, mix } from './dress.ts';
import { TONES } from './tones.ts';

/** Parts of the body, in the order of tools/pack/tones.py. */
export const PARTS = ['chest', 'sleeve', 'fore', 'thigh', 'shin', 'shoe', 'face', 'hair'] as const;
type Rgb = [number, number, number];
interface Part {
  /** What takes the dye, on average, and what does not: the skin. */
  cloth: Rgb;
  bare: Rgb;
  /** Light of the folds, over the skin alone and over everything. */
  open: number;
  fold: number;
}
export interface Body {
  id: string;
  kind: Kind;
  woman: boolean;
  /** Centimetres. */
  tall: number;
  /** See SHAPE in tools/pack/tones.py. */
  shape: string;
  parts: Part[];
}
export const BODIES: readonly Body[] = TONES.map(([id, kind, woman, tall, shape, l]) => {
  const v = (i: number) => (Number.parseInt(l.slice(i * 2, i * 2 + 2), 16) / 255) ** 2 * 1.5;
  return {
    id,
    kind: kind as Kind,
    woman: !!woman,
    tall,
    shape,
    parts: PARTS.map((_, p) => {
      const at = (k: number) => v(p * 8 + k);
      return { cloth: [at(0), at(1), at(2)], bare: [at(3), at(4), at(5)], open: at(6), fold: at(7) };
    }),
  };
});
const casts = new Map<string, Body[]>();
/** The body of somebody, the same one for life: `Crowd` and `Cast` choose the same file. */
export function bodyFor(key: number, kind: Kind, woman: boolean): Body {
  const name = `${kind}${+woman}`;
  let l = casts.get(name);
  if (!l) {
    const all = BODIES.filter((b) => b.kind === kind),
      own = all.filter((b) => b.woman === woman);
    l = own.length ? own : all;
    casts.set(name, l);
  }
  return l[(mix(key) >>> 3) % l.length];
}

/** Whoever wears a uniform wears the same one. */
export const UNIFORM = /police|fire|medic|builder|swat|soldier/;
const dyeing = (h: number): Rgb =>
  [0, 4, 2].map((o) => Math.min(1, Math.max(0, Math.abs(((((h * 6 + o) % 6) + 6) % 6) - 3) - 1))) as Rgb;
const fract = (n: number) => n - Math.floor(n);
/** Same as `wool` in dye.ts: colours caps are sold in. */
const wool = (h: number): Rgb => {
  const c = dyeing(h),
    g = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15,
    k = 0.16 + 0.44 * fract(h * 7.3) ** 2;
  return c.map((v) => (g + (v - g) * 0.42) * k) as Rgb;
};
const blend = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i] - v) * t) as Rgb;
const tone = (a: Rgb, k: number) => a.map((v) => v * k) as Rgb;

export interface Tint {
  /** One colour for each part, linear, above 1 for the lightest. */
  parts: Rgb[];
  /** Bib of the overalls, or the apron. */
  second: Rgb;
  /** Drawn on the chest: nothing, stripes, checks, a bib, an apron. */
  motif: 0 | 1 | 2 | 3 | 4;
  /** Shapes to show. `skirt`: 1 to the knee, 2 to the ankle. `hair`: 1 pony tail, 2 long. `crown`: 1 helmet, 2 afro. */
  skirt: number;
  hair: number;
  crown: number;
  brim: boolean;
  beard: boolean;
  glasses: boolean;
  child: boolean;
  /** Size compared with somebody of 175 cm: across and upwards. */
  wide: number;
  tall: number;
}
const col = new T.Color();
/** `worn`: what is worn against the cold, see `against` in dress.ts. The same steps as DYE in dye.ts, on averages. */
export function tintOf(key: number, d: Dress, worn: number): Tint {
  const body = bodyFor(key, d.kind, d.woman),
    uniform = UNIFORM.test(d.kind),
    hsl = (c: Dress['top']) => col.setHSL(...c).toArray() as Rgb,
    top: Rgb = uniform ? [0.34, 0.34, 0.34] : hsl(d.top),
    low: Rgb = uniform ? top : hsl(d.low),
    cut = uniform ? 'uniform' : d.cut,
    hat = uniform ? 'none' : d.hat,
    gear = Math.floor(worn + 0.001),
    hue = fract(worn + 0.001),
    coat = blend([0.16, 0.16, 0.16], tone(dyeing(hue), 0.75), gear > 2 ? 0.85 : 0.3),
    parts = body.parts.map((p, i) => {
      const below = i > 2 && i < 6,
        name = PARTS[i];
      // Beards, eyes and scarves are left to the shapes: a face is skin.
      if (name === 'face') return tone(p.bare, d.skin);
      if (name === 'hair') {
        if (gear > 1) return tone(wool(fract(hue * 3.7)), 1.2);
        if (hat !== 'none')
          return tone(
            hat === 'straw' ? [0.68, 0.52, 0.27] : cut === 'overalls' ? tone(low, 1.2) : wool(fract(d.skin * 53)),
            p.fold,
          );
        if (cut === 'hood') return tone(top, p.fold);
        const worked = 1 - p.open / Math.max(0.01, p.fold),
          grey = Math.max(0, 1.24 * (p.fold - p.open) - 0.62 * worked);
        return p.cloth.map((v, k) => v * 1.35 * (1 - d.grey) + grey * d.grey + p.bare[k] * d.skin) as Rgb;
      }
      if (gear > 2)
        return below
          ? tone(fract(hue * 7) >= 0.5 ? tone(dyeing(hue + 0.45), 0.3) : [0.05, 0.06, 0.08], p.fold)
          : tone(coat, p.fold);
      if (below && cut === 'overalls') return tone(low, 1.5 * p.fold);
      const own = below ? low : top,
        bare = p.open / Math.max(0.01, p.fold);
      return p.cloth.map((v, k) => {
        const c = v * own[k] * 3.1;
        return gear > 0 ? c + (below ? [0.07, 0.08, 0.1][k] * bare : coat[k] * p.open) : c + p.bare[k] * d.skin;
      }) as Rgb;
    }),
    chest = body.parts[0].fold,
    motif =
      uniform || gear > 2
        ? 0
        : cut === 'stripes'
          ? 1
          : cut === 'checks'
            ? 2
            : cut === 'overalls'
              ? 3
              : cut === 'apron'
                ? 4
                : 0,
    has = (s: string) => body.shape.includes(s),
    size = body.tall / 175;
  return {
    parts,
    second:
      motif === 3
        ? tone(low, 1.5 * chest)
        : tone(fract(d.skin * 91) >= 0.5 ? tone(dyeing(d.skin * 37), 0.35) : [0.75, 0.75, 0.75], chest),
    motif,
    skirt: has('r') ? 2 : has('s') ? 1 : 0,
    hair: has('p') ? 1 : has('l') ? 2 : 0,
    crown: has('h') ? 1 : has('a') ? 2 : 0,
    brim: hat !== 'none' && gear < 2,
    beard: has('b'),
    glasses: has('g'),
    child: d.kind === 'girl' || d.kind === 'boy',
    wide: size * d.wide,
    tall: size * d.tall,
  };
}
/** Colours go to the graphics card by three in one number: the square root keeps the dark ones apart. */
export const packTone = (c: Rgb) => {
  const [r, g, b] = c.map((v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v) / 1.5)) * 255));
  return r * 65536 + g * 256 + b;
};
/** Everything that is not a colour, in one number read by figures.ts. */
export const packShape = (t: Tint) =>
  t.motif +
  5 * (t.skirt + 3 * (t.hair + 3 * (t.crown + 3 * (+t.brim + 2 * (+t.beard + 2 * (+t.glasses + 2 * +t.child))))));
