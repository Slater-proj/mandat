/**
 * Furniture of the player's home, drawn in isometric SVG. Each piece is a handful of blocks measured in tiles (one tile is
 * about 80 cm): legs, seats, mattresses and pillows rather than one box per object. The eye looks from the front corner.
 */
import { FURNITURE, type FurnitureKey, type PlacedItem } from '@mandat/shared';
import type { ComponentChildren } from 'preact';

export const TW = 20,
  TH = 10,
  UP = 17;
export const tint = (hex: string, f: number) => {
  const n = Number.parseInt(hex.slice(1), 16),
    q = (s: number) => Math.min(255, Math.round(((n >> s) & 255) * f));
  return `rgb(${q(16)} ${q(8)} ${q(0)})`;
};
/** Isometric projection of a point of the room. */
export const at = (x: number, y: number, z = 0): [number, number] => [(x - y) * TW, (x + y) * TH - z * UP];
export const poly = (...p: [number, number][]) => p.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');

/** A block: where it starts, how big it is, its colour. Back is y = 0, left is x = 0. */
export type Block = [x: number, y: number, z: number, w: number, d: number, h: number, c: string];
/** A round thing seen from above and from the side: centre, foot, radius, height, colour. */
type Drum = { at: [number, number]; z: number; r: number; h: number; c: string; top?: string };
type Part = Block | Drum;

const WOOD = '#a87443',
  DARK = '#7d5530',
  LINEN = '#f6f1e6',
  STEEL = '#aeb7bc';
const legs = (w: number, d: number, h: number, c: string, m = 0.1, t = 0.09): Block[] => [
  [m, m, 0, t, t, h, c],
  [w - m - t, m, 0, t, t, h, c],
  [m, d - m - t, 0, t, t, h, c],
  [w - m - t, d - m - t, 0, t, t, h, c],
];
const bed = (w: number, cover: string): Part[] => [
  [0.05, 0.03, 0, w - 0.1, 0.09, 0.8, WOOD],
  [0.05, 0.12, 0.08, w - 0.1, 1.8, 0.14, DARK],
  [0.09, 0.13, 0.22, w - 0.18, 1.76, 0.2, LINEN],
  ...(w > 1
    ? ([
        [0.2, 0.2, 0.42, 0.7, 0.36, 0.12, '#ffffff'],
        [1.1, 0.2, 0.42, 0.7, 0.36, 0.12, '#ffffff'],
      ] as Block[])
    : ([[0.17, 0.2, 0.42, 0.66, 0.36, 0.12, '#ffffff']] as Block[])),
  [0.07, 0.72, 0.24, w - 0.14, 1.19, 0.24, cover],
  [0.07, 0.72, 0.48, w - 0.14, 0.18, 0.02, tint2(cover)],
];
/** Turned-down edge of a cover, a little lighter. */
function tint2(c: string) {
  const n = Number.parseInt(c.slice(1), 16),
    q = (s: number) => Math.min(255, Math.round(((n >> s) & 255) * 1.22));
  return `#${((q(16) << 16) | (q(8) << 8) | q(0)).toString(16).padStart(6, '0')}`;
}
const books = (x: number, z: number, n: number): Block[] =>
  Array.from({ length: n }, (_, i) => [
    x + i * 0.11,
    0.1,
    z,
    0.09,
    0.26,
    0.24 + ((i * 7) % 4) * 0.025,
    ['#c8543f', '#3f7f86', '#d9a53a', '#5d8a56', '#6a4f86', '#e9dcc0'][(i * 5 + Math.round(z * 10)) % 6],
  ]);

const PARTS: Record<FurnitureKey, Part[]> = {
  bed: bed(1, '#6f97c8'),
  bigbed: bed(2, '#a3506a'),
  table: [
    ...legs(2, 1, 0.62, DARK),
    [0.04, 0.04, 0.62, 1.92, 0.92, 0.07, WOOD],
    { at: [1, 0.5], z: 0.69, r: 0.13, h: 0.1, c: '#e9e2d0', top: '#d8843c' },
  ],
  chair: [
    ...legs(1, 1, 0.4, DARK, 0.22, 0.08),
    [0.18, 0.18, 0.4, 0.64, 0.64, 0.07, '#c98f5a'],
    [0.18, 0.18, 0.47, 0.08, 0.07, 0.5, DARK],
    [0.74, 0.18, 0.47, 0.08, 0.07, 0.5, DARK],
    [0.18, 0.18, 0.78, 0.64, 0.06, 0.2, WOOD],
  ],
  sofa: [
    [0.06, 0.08, 0.06, 1.88, 0.24, 0.72, '#3f7f86'],
    [0.06, 0.32, 0.06, 0.2, 0.6, 0.48, '#37737a'],
    [0.26, 0.32, 0.06, 1.48, 0.6, 0.18, '#37737a'],
    [0.28, 0.32, 0.24, 0.72, 0.58, 0.16, '#5a9ca2'],
    [1.01, 0.32, 0.24, 0.72, 0.58, 0.16, '#5a9ca2'],
    [0.34, 0.34, 0.4, 0.34, 0.14, 0.28, '#e0a94a'],
    [1.74, 0.32, 0.06, 0.2, 0.6, 0.48, '#37737a'],
  ],
  kitchen: [
    [0.04, 0.04, 0, 0.86, 0.78, 1.75, '#eef1f2'],
    [0.1, 0.82, 0.62, 0.04, 0.03, 0.3, STEEL],
    [0.92, 0.04, 0, 2.04, 0.74, 0.78, '#e2ddd0'],
    [0.92, 0.04, 0.78, 2.04, 0.8, 0.06, '#5b6067'],
    [1.02, 0.78, 0.08, 0.6, 0.02, 0.62, '#f0ece2'],
    [1.68, 0.78, 0.08, 0.6, 0.02, 0.62, '#2d343b'],
    [2.34, 0.78, 0.08, 0.56, 0.02, 0.62, '#f0ece2'],
    [1.72, 0.2, 0.84, 0.52, 0.46, 0.02, '#22272c'],
    [2.42, 0.2, 0.84, 0.42, 0.42, 0.01, '#c4ccd0'],
    [2.6, 0.12, 0.84, 0.05, 0.05, 0.26, STEEL],
    [0.95, 0.04, 1.35, 2.0, 0.34, 0.5, '#e2ddd0'],
  ],
  stove: [
    [0.12, 0.08, 0, 0.76, 0.7, 0.72, '#4f585f'],
    [0.2, 0.78, 0.12, 0.6, 0.02, 0.4, '#20262b'],
    [0.1, 0.06, 0.72, 0.8, 0.74, 0.04, '#2c3238'],
    { at: [0.36, 0.42], z: 0.76, r: 0.13, h: 0.02, c: '#8b2f22', top: '#e2543a' },
    { at: [0.68, 0.42], z: 0.76, r: 0.13, h: 0.2, c: '#c1c9cd', top: '#dfe5e8' },
  ],
  shelf: [
    [0.05, 0.05, 0, 1.9, 0.05, 1.75, DARK],
    [0.05, 0.1, 0, 0.07, 0.32, 1.75, WOOD],
    ...[0.04, 0.46, 0.9, 1.34].flatMap((z, i): Part[] => [
      [0.12, 0.1, z, 1.76, 0.32, 0.05, WOOD],
      ...books(0.16 + (i % 2) * 0.35, z + 0.05, i % 2 ? 11 : 13),
    ]),
    [1.88, 0.1, 0, 0.07, 0.32, 1.75, WOOD],
    [0.05, 0.05, 1.75, 1.9, 0.38, 0.05, WOOD],
  ],
  desk: [
    ...legs(2, 1, 0.62, DARK),
    [1.3, 0.14, 0.16, 0.56, 0.72, 0.46, WOOD],
    [0.04, 0.06, 0.62, 1.92, 0.88, 0.06, '#9b6b42'],
    [0.62, 0.22, 0.68, 0.62, 0.04, 0.02, '#26323d'],
    [0.62, 0.2, 0.7, 0.62, 0.03, 0.38, '#26323d'],
    [0.66, 0.235, 0.74, 0.54, 0.005, 0.3, '#7cc0e8'],
    [0.66, 0.44, 0.68, 0.54, 0.24, 0.02, '#3a444d'],
    { at: [1.62, 0.36], z: 0.68, r: 0.07, h: 0.14, c: '#c8543f', top: '#5b2a20' },
  ],
  tv: [
    [0.1, 0.1, 0, 1.8, 0.5, 0.3, WOOD],
    [0.18, 0.6, 0.06, 0.78, 0.01, 0.18, '#bd8a58'],
    [1.02, 0.6, 0.06, 0.8, 0.01, 0.18, '#bd8a58'],
    [0.8, 0.26, 0.3, 0.4, 0.16, 0.05, '#1c2126'],
    [0.2, 0.3, 0.36, 1.6, 0.06, 0.8, '#1c2126'],
    [0.24, 0.36, 0.4, 1.52, 0.005, 0.72, '#3f86b8'],
  ],
  plant: [{ at: [0.5, 0.5], z: 0, r: 0.2, h: 0.32, c: '#b5653b', top: '#4a3626' }],
  rug: [
    [0.06, 0.06, 0, 1.88, 1.88, 0.02, '#b8473d'],
    [0.2, 0.2, 0.02, 1.6, 1.6, 0.004, '#e6c581'],
    [0.28, 0.28, 0.024, 1.44, 1.44, 0.004, '#b8473d'],
    [0.6, 0.6, 0.028, 0.8, 0.8, 0.004, '#38506b'],
    [0.74, 0.74, 0.032, 0.52, 0.52, 0.004, '#e6c581'],
  ],
  lamp: [
    { at: [0.5, 0.5], z: 0, r: 0.2, h: 0.04, c: '#4c4238' },
    { at: [0.5, 0.5], z: 0.04, r: 0.025, h: 1.2, c: '#6b5a48' },
    { at: [0.5, 0.5], z: 1.2, r: 0.27, h: 0.36, c: '#f4d98c', top: '#fff6d6' },
  ],
  bath: [
    [0.06, 0.08, 0.05, 1.88, 0.82, 0.5, '#f1f4f5'],
    [0.16, 0.18, 0.55, 1.68, 0.62, 0.004, '#8ccbe2'],
    [0.06, 0.08, 0.55, 1.88, 0.1, 0.05, '#ffffff'],
    [0.06, 0.18, 0.55, 0.1, 0.62, 0.05, '#ffffff'],
    [1.84, 0.18, 0.55, 0.1, 0.62, 0.05, '#ffffff'],
    [0.06, 0.8, 0.55, 1.88, 0.1, 0.05, '#ffffff'],
    [0.26, 0.1, 0.6, 0.05, 0.05, 0.3, STEEL],
    [0.26, 0.15, 0.84, 0.05, 0.16, 0.05, STEEL],
  ],
  fireplace: [
    [0.1, 0.04, 0, 1.8, 0.36, 0.06, '#8f897d'],
    [0.16, 0.04, 0.06, 0.36, 0.32, 0.86, '#cdc6b6'],
    [0.52, 0.04, 0.06, 0.96, 0.06, 0.86, '#2b2623'],
    [0.62, 0.12, 0.06, 0.76, 0.16, 0.12, DARK],
    [0.72, 0.16, 0.18, 0.2, 0.08, 0.3, '#ff8a2a'],
    [0.96, 0.16, 0.18, 0.18, 0.08, 0.42, '#ffb53d'],
    [1.16, 0.16, 0.18, 0.14, 0.08, 0.22, '#ff8a2a'],
    [1.48, 0.04, 0.06, 0.36, 0.32, 0.86, '#cdc6b6'],
    [0.52, 0.04, 0.76, 0.96, 0.32, 0.16, '#cdc6b6'],
    [0.08, 0.02, 0.92, 1.84, 0.42, 0.08, '#e6e0d2'],
    [0.42, 0.04, 1.0, 1.16, 0.2, 0.95, '#d8d1c1'],
  ],
  piano: [
    [0.2, 0.2, 0, 0.1, 0.1, 0.5, '#17191c'],
    [1.7, 0.2, 0, 0.1, 0.1, 0.5, '#17191c'],
    [0.2, 1.2, 0, 0.1, 0.1, 0.5, '#17191c'],
    [1.7, 1.2, 0, 0.1, 0.1, 0.5, '#17191c'],
    [0.1, 0.1, 0.5, 1.8, 1.05, 0.22, '#23262b'],
    [0.1, 1.15, 0.5, 1.8, 0.22, 0.08, '#23262b'],
    [0.16, 1.16, 0.58, 1.68, 0.18, 0.02, '#f7f4ec'],
    ...Array.from({ length: 10 }, (_, i): Block => [0.24 + i * 0.16, 1.16, 0.6, 0.06, 0.1, 0.015, '#17191c']),
    [0.1, 0.1, 0.72, 1.8, 0.06, 0.62, '#2e3238'],
    [0.6, 1.5, 0.3, 0.8, 0.36, 0.08, '#7a2f35'],
    [0.66, 1.56, 0, 0.07, 0.07, 0.3, '#17191c'],
    [1.27, 1.72, 0, 0.07, 0.07, 0.3, '#17191c'],
  ],
  billiard: [
    ...legs(3, 2, 0.45, '#5d3820', 0.2, 0.16),
    [0.1, 0.1, 0.42, 2.8, 1.8, 0.18, '#7a4a2c'],
    [0.22, 0.22, 0.6, 2.56, 1.56, 0.004, '#2f8250'],
    [0.1, 0.1, 0.6, 2.8, 0.12, 0.05, '#8c5835'],
    [0.1, 0.22, 0.6, 0.12, 1.56, 0.05, '#8c5835'],
    { at: [0.8, 1], z: 0.604, r: 0.05, h: 0.05, c: '#f6f3ea', top: '#ffffff' },
    { at: [1.9, 0.88], z: 0.604, r: 0.05, h: 0.05, c: '#c93a32', top: '#e0584f' },
    { at: [2.02, 1.02], z: 0.604, r: 0.05, h: 0.05, c: '#d9a52b', top: '#f0c456' },
    { at: [1.9, 1.16], z: 0.604, r: 0.05, h: 0.05, c: '#2e5ca8', top: '#4a7bc8' },
    [2.78, 0.22, 0.6, 0.12, 1.56, 0.05, '#8c5835'],
    [0.1, 1.78, 0.6, 2.8, 0.12, 0.05, '#8c5835'],
  ],
  statue: [
    [0.2, 0.2, 0, 0.6, 0.6, 0.08, '#b9b3a5'],
    [0.26, 0.26, 0.08, 0.48, 0.48, 0.5, '#d8d2c4'],
    [0.2, 0.2, 0.58, 0.6, 0.6, 0.06, '#e4dfd2'],
  ],
  aquarium: [
    [0.1, 0.1, 0, 1.8, 0.6, 0.48, '#4a5560'],
    [0.14, 0.12, 0.48, 1.72, 0.54, 0.06, '#d8c28e'],
    [0.14, 0.12, 0.54, 1.72, 0.54, 0.5, '#5bb7d8'],
    [0.1, 0.1, 1.04, 1.8, 0.6, 0.06, '#2f3942'],
  ],
  ac: [
    [0.06, 0.02, 1.3, 0.88, 0.26, 0.32, '#f2f5f6'],
    [0.1, 0.28, 1.34, 0.8, 0.01, 0.06, '#9fb0b8'],
  ],
};
/** Things a block cannot say: leaves, a marble bust, fish. Drawn above everything else of the piece. */
const EXTRA: Partial<Record<FurnitureKey, (x: number, y: number, r: 0 | 1) => ComponentChildren>> = {
  plant: (x, y) => {
    const [cx, cy] = at(x + 0.5, y + 0.5, 0.34);
    return Array.from({ length: 13 }, (_, i) => {
      const a = ((i / 12) * 2 - 1) * 1.15,
        l = 21 - Math.abs(a) * 5 + (i % 3) * 2;
      return (
        <path
          key={i}
          d={`M${cx},${cy} q${Math.sin(a) * l * 0.35 - 2.6},${-l * 0.6} ${Math.sin(a) * l},${-Math.cos(a) * l} q${-Math.sin(a) * l * 0.35 + 2.6},${l * 0.3} ${-Math.sin(a) * l},${Math.cos(a) * l}z`}
          fill={['#3f7d3c', '#56974b', '#4a8a43'][i % 3]}
        />
      );
    });
  },
  statue: (x, y) => {
    const [cx, cy] = at(x + 0.5, y + 0.5, 0.64);
    return (
      <>
        <path
          d={`M${cx - 8},${cy + 1} q0,-9 5,-11 q2,-1 2,-4 h3 q0,3 2,4 q5,2 5,11 q-8,4 -17,0z`}
          fill="#ece8dd"
          stroke="#c9c3b4"
          stroke-width="0.6"
        />
        <ellipse cx={cx + 0.5} cy={cy - 17} rx="4.1" ry="5.2" fill="#f1eee5" stroke="#c9c3b4" stroke-width="0.6" />
        <path d={`M${cx - 3.8},${cy - 18} q1,-6 5,-5.4 q4,.6 3.6,4.6 q-3,-3 -8.6,.8z`} fill="#d5cfc0" />
      </>
    );
  },
  aquarium: (x, y, r) =>
    [
      [0.5, 0.72, '#f08a3c'],
      [1.05, 0.88, '#f3d04a'],
      [1.5, 0.68, '#f08a3c'],
    ].map(([u, z, c], i) => {
      const [cx, cy] = r ? at(x + 0.66, y + 2 - +u, +z) : at(x + +u, y + 0.66, +z);
      return (
        <path key={i} d={`M${cx - 3},${cy} q2.4,-2.4 5,0 l2,-1.6 v3.2 l-2,-1.6 q-2.6,2.4 -5,0z`} fill={String(c)} />
      );
    }),
};
/** Quarter turn of a part inside its footprint: what was at the back stands against the left wall. */
const turned = (p: Part, w: number): Part =>
  Array.isArray(p) ? [p[1], w - p[0] - p[3], p[2], p[4], p[3], p[5], p[6]] : { ...p, at: [p.at[1], w - p.at[0]] };
const span = (p: Part) =>
  Array.isArray(p)
    ? [p[0], p[0] + p[3], p[1], p[1] + p[4], p[2], p[2] + p[5]]
    : [p.at[0] - p.r, p.at[0] + p.r, p.at[1] - p.r, p.at[1] + p.r, p.z, p.z + p.h];
const E = 1e-6;
/** Is `a` behind `b` for an eye at the front corner? Blocks never overlap, so one axis always tells. */
const behind = (a: number[], b: number[]) => a[1] <= b[0] + E || a[3] <= b[2] + E || a[5] <= b[4] + E;
/** Painter's order: each block after all those it may hide. */
export function painted<P>(parts: P[], box: (p: P) => number[]): P[] {
  const left = parts.map((p) => ({ p, s: box(p) })),
    out: P[] = [];
  while (left.length) {
    // The next one hides nobody still waiting.
    let i = left.findIndex((a) => left.every((b) => a === b || behind(a.s, b.s) || !behind(b.s, a.s)));
    if (i < 0) i = 0;
    out.push(left.splice(i, 1)[0].p);
  }
  return out;
}
const DRAWN = new Map<string, Part[]>();
/** Blocks of a piece as it stands, back to front. */
export function partsOf(k: FurnitureKey, r: 0 | 1): Part[] {
  const key = `${k}${r}`;
  let l = DRAWN.get(key);
  if (!l) {
    l = painted(r ? PARTS[k].map((p) => turned(p, FURNITURE[k].w)) : PARTS[k], span);
    DRAWN.set(key, l);
  }
  return l;
}
/** The drawing of a piece, without any behaviour. `red`: it does not fit there. */
export function Drawing({ i, red }: { i: PlacedItem; red?: boolean }) {
  const paint = (c: string, f: number) => tint(red ? '#d8433b' : c, f);
  return (
    <>
      {partsOf(i.k, i.r).map((p, n) => {
        if (Array.isArray(p)) {
          const [px, py, z, w, d, h, c] = p,
            [x0, y0, x1, y1] = [i.x + px, i.y + py, i.x + px + w, i.y + py + d];
          return (
            <g key={n}>
              {h > 0.01 && (
                <>
                  <polygon
                    points={poly(at(x0, y1, z), at(x1, y1, z), at(x1, y1, z + h), at(x0, y1, z + h))}
                    fill={paint(c, 0.84)}
                  />
                  <polygon
                    points={poly(at(x1, y0, z), at(x1, y1, z), at(x1, y1, z + h), at(x1, y0, z + h))}
                    fill={paint(c, 0.68)}
                  />
                </>
              )}
              <polygon
                points={poly(at(x0, y0, z + h), at(x1, y0, z + h), at(x1, y1, z + h), at(x0, y1, z + h))}
                fill={paint(c, 1)}
              />
            </g>
          );
        }
        const [cx, foot] = at(i.x + p.at[0], i.y + p.at[1], p.z),
          head = foot - p.h * UP,
          [rx, ry] = [p.r * TW * 1.41, p.r * TH * 1.41];
        return (
          <g key={n}>
            <path
              d={`M${cx - rx},${head} V${foot} A${rx},${ry} 0 0 0 ${cx + rx},${foot} V${head}z`}
              fill={paint(p.c, 0.84)}
            />
            <ellipse cx={cx} cy={head} rx={rx} ry={ry} fill={paint(p.top ?? p.c, 1)} />
          </g>
        );
      })}
      {EXTRA[i.k]?.(i.x, i.y, i.r)}
    </>
  );
}
/** How high a piece rises, for the frame of its picture. */
export const heightOf = (k: FurnitureKey) =>
  Math.max(...PARTS[k].map((p) => span(p)[5]), k === 'plant' ? 1.75 : k === 'statue' ? 2 : 0);
