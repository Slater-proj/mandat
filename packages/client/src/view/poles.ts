/** The poles that carry wires along a street: their shape and where the wires hold. Sizes in metres. */
import type * as T from 'three';
import { BURIED } from '../drive/roadkit.ts';
import { METRES } from '../drive/scale.ts';
import { Body, type Stuff } from './shop.ts';

type P3 = [number, number, number];
/** Standing height of a pole above the ground, its thickness at the foot and at the top, in metres. */
export const POLE = { tall: 8.6, r: 0.13, top: 0.085 };
/** Where the three wires hold on the arm, from its middle, in metres; the middle one sits on the head of the pole. */
export const WIRES = [-0.92, 0, 0.92];
/** Height of a wire on its insulator. */
export const wireAt = (x: number) => (x ? POLE.tall - 0.39 : POLE.tall + 0.27);
const WOOD = '#6e543a',
  IRON = '#5a5f64',
  c = (v: number) => v / METRES;
class Kit extends Body {
  b(k: Stuff, [x, y, z]: P3, [w, h, d]: P3, color: string) {
    return this.box(k, c(x), c(y), c(z), c(w), c(h), c(d), color);
  }
  r(k: Stuff, a: P3, b: P3, r: number, color: string, r2 = r, n = 16) {
    const f = (p: P3): P3 => [c(p[0]), c(p[1]), c(p[2])];
    return this.rod(k, f(a), f(b), c(r), color, c(r2), n);
  }
}
/** A pole lying on its rack, its head at `head` along z. */
export const log = (head: number): T.Group =>
  new Kit().r('matte', [0, 0, head], [0, 0, head - POLE.tall - BURIED * METRES], POLE.top, WOOD, POLE.r, 14).build();
/** A pole of treated pine, its foot at the origin: iron bands, cross arm, three insulators of brown porcelain. */
export function mast(): T.Group {
  const k = new Kit(),
    H = POLE.tall;
  k.r('matte', [0, -BURIED * METRES, 0], [0, H, 0], POLE.r, WOOD, POLE.top, 14)
    .b('matte', [0, H - 0.75, 0.1], [2.1, 0.13, 0.1], '#5d4630')
    .r('steel', [-0.55, H - 0.7, 0.12], [0, H - 1.35, 0.1], 0.018, IRON, 0.018, 6)
    .r('steel', [0.55, H - 0.7, 0.12], [0, H - 1.35, 0.1], 0.018, IRON, 0.018, 6)
    .r('steel', [0, H - 0.02, 0], [0, H + 0.04, 0], 0.1, '#3a3f44', 0.07, 14)
    .b('steel', [0, 2.1, 0.135], [0.2, 0.26, 0.012], '#e8c21c');
  for (const x of WIRES) {
    const y = x ? H - 0.62 : H + 0.04,
      z = x ? 0.1 : 0;
    k.r('steel', [x, y, z], [x, y + 0.1, z], 0.014, IRON, 0.014, 6);
    for (let i = 0; i < 3; i++)
      k.r('paint', [x, y + 0.09 + i * 0.045, z], [x, y + 0.125 + i * 0.045, z], 0.06 - i * 0.008, '#5a2f1c', 0.035, 12);
  }
  return k.build();
}
