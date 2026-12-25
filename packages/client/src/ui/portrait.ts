/** What the portrait of a resident takes from their figure in the street: skin, hair, clothes. One person, one face. */
import { wearOf } from '@mandat/shared';
import { dressOf } from '../view/dress.ts';
import { bodyFor, PARTS, tintOf } from '../view/tint.ts';

export interface Likeness {
  skin: string;
  hair: string;
  /** Hair already as grey as it is in the street. */
  grey: boolean;
  cloth: string;
  second: string;
  /** Ranks in LONG or SHORT, see face.tsx. */
  cuts: readonly number[];
  beard: boolean;
  veil: boolean;
  hat: 'none' | 'cap' | 'straw' | 'beanie';
  /** What is drawn at the collar: a tie, stripes, or something else. */
  collar: 'tie' | 'stripes' | 'plain';
}
const hex = (l: readonly number[], gain: number) =>
  `#${l
    .map((v) => {
      const c = Math.min(1, Math.max(0, v * gain)),
        s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(s * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
/** `look`: what the server says of them, see shared/wardrobe.ts. Nothing for somebody of the past or of a story. */
export function likeness(id: number, look: number | undefined): Likeness | null {
  if (!look) return null;
  const w = wearOf(look),
    d = dressOf(id, w, false),
    b = bodyFor(id, d.kind, d.woman),
    t = tintOf(id, d, 0),
    bare = tintOf(id, { ...d, hat: 'none' }, 0),
    part = (q: typeof t, p: (typeof PARTS)[number]) => q.parts[PARTS.indexOf(p)],
    has = (s: string) => b.shape.includes(s);
  return {
    // A photographed face has shadows: a drawn one is a little lighter.
    skin: hex(part(t, 'face'), 1.25),
    hair: hex(part(bare, 'hair'), 1.05),
    grey: d.grey > 0,
    cloth: hex(part(t, 'chest'), 1),
    second: hex(d.hat === 'none' ? part(t, 'thigh') : part(t, 'hair'), 1.1),
    cuts: d.woman
      ? has('p')
        ? [2, 4]
        : has('l')
          ? [0, 1, 7]
          : [5]
      : has('a')
        ? [4]
        : has('p')
          ? [7]
          : [0, 1, 2, 3, 5, 6],
    beard: has('b'),
    veil: has('r'),
    hat: d.hat,
    collar: d.kind === 'suit' ? 'tie' : d.cut === 'stripes' ? 'stripes' : 'plain',
  };
}
