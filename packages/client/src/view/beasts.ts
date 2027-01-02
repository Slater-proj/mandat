/**
 * Animals of the map. Their bodies are lofted (see sculpt.ts) and tagged part by part, so that the shader of the
 * passers-by (view.ts, PEOPLE) can move legs, wings and heads: 20 skin, 21 leg, 22 wing, 23 head that grazes.
 */
import type * as T from 'three';
import type { Kit } from './models.ts';
import { ball, type Coat, flap, loft, type Ring } from './sculpt.ts';

const SKIN = 20,
  LEG = 21,
  WING = 22,
  HEAD = 23;
interface Quad {
  /** Length and half-sizes of the body, length of the legs. */
  long: number;
  wide: number;
  deep: number;
  leg: number;
  /** Shape of the back, from rump to chest: share of the size, and rise. */
  back: [number, number][];
  /** Reach of the neck forward and up, and its thickness. */
  neck: [number, number, number];
  /** Length and thickness of the head. */
  head: [number, number];
  ear: [number, number];
  tail: [number, number, number];
  shin: number;
  coat: string;
  belly: string;
  sock: string;
  nose: string;
}
const DEER: [number, number][] = [
    [0.35, 0],
    [0.86, 0.03],
    [0.96, 0.02],
    [0.88, -0.02],
    [1, 0],
    [0.92, 0.05],
    [0.4, 0.1],
  ],
  HEAVY: [number, number][] = [
    [0.4, -0.1],
    [0.84, -0.02],
    [0.95, 0],
    [1, 0.05],
    [1.08, 0.1],
    [0.95, 0.06],
    [0.5, 0],
  ],
  FLAT: [number, number][] = [
    [0.4, 0],
    [0.95, 0],
    [1, 0],
    [1, 0],
    [1, 0],
    [0.95, 0],
    [0.5, 0],
  ];
const KINDS: Record<string, Quad> = {
  // Deep chest, long neck and head, and a mane (see `quad`).
  horse: {
    long: 0.21,
    wide: 0.036,
    deep: 0.043,
    leg: 0.122,
    back: DEER,
    neck: [0.054, 0.085, 0.023],
    head: [0.078, 0.02],
    ear: [0.019, 0.0072],
    tail: [0.082, 0.011, -1.15],
    shin: 0.0086,
    coat: '#8a5a38',
    belly: '#7d5233',
    sock: '#33261f',
    nose: '#2b211c',
  },
  // Residents of the animal park. Trunk, tusks and stripes are added in `quad`.
  elephant: {
    long: 0.27,
    wide: 0.075,
    deep: 0.082,
    leg: 0.125,
    back: HEAVY,
    neck: [0.03, 0.02, 0.055],
    head: [0.07, 0.05],
    ear: [0.02, 0.01],
    tail: [0.08, 0.006, -1.35],
    shin: 0.028,
    coat: '#8f8b88',
    belly: '#85817e',
    sock: '#7a7673',
    nose: '#7d7976',
  },
  giraffe: {
    long: 0.17,
    wide: 0.034,
    deep: 0.042,
    leg: 0.2,
    back: DEER,
    neck: [0.08, 0.215, 0.019],
    head: [0.06, 0.016],
    ear: [0.02, 0.006],
    tail: [0.09, 0.005, -1.4],
    shin: 0.0095,
    coat: '#d9a860',
    belly: '#efdcb4',
    sock: '#efdcb4',
    nose: '#6b4a33',
  },
  zebra: {
    long: 0.18,
    wide: 0.034,
    deep: 0.041,
    leg: 0.1,
    back: DEER,
    neck: [0.046, 0.07, 0.022],
    head: [0.066, 0.018],
    ear: [0.02, 0.007],
    tail: [0.07, 0.007, -1.25],
    shin: 0.0085,
    coat: '#f1eee6',
    belly: '#f6f4ee',
    sock: '#2b2725',
    nose: '#2b2725',
  },
  chamois: {
    long: 0.13,
    wide: 0.025,
    deep: 0.031,
    leg: 0.074,
    back: DEER,
    neck: [0.028, 0.05, 0.0145],
    head: [0.046, 0.014],
    ear: [0.021, 0.0072],
    tail: [0.014, 0.006, -0.4],
    shin: 0.0055,
    coat: '#7d5c3e',
    belly: '#cdb692',
    sock: '#3a2a1f',
    nose: '#1f1814',
  },
  // A big cat: strong haunches, stub of a tail, tufted ears.
  lynx: {
    long: 0.125,
    wide: 0.0205,
    deep: 0.0255,
    leg: 0.06,
    back: DEER,
    neck: [0.02, 0.026, 0.0165],
    head: [0.034, 0.0165],
    ear: [0.022, 0.0068],
    tail: [0.026, 0.0075, 0.4],
    shin: 0.0068,
    coat: '#b98d5c',
    belly: '#efe3cd',
    sock: '#c9a474',
    nose: '#5b3a33',
  },
  squirrel: {
    long: 0.042,
    wide: 0.0095,
    deep: 0.0115,
    leg: 0.011,
    back: HEAVY,
    neck: [0.007, 0.008, 0.0065],
    head: [0.0165, 0.0075],
    ear: [0.0085, 0.0028],
    tail: [0.05, 0.0105, 1.15],
    shin: 0.0024,
    coat: '#a8502a',
    belly: '#f0e4d2',
    sock: '#8a4022',
    nose: '#1f1712',
  },
  // Long legs, thin neck held high.
  deer: {
    long: 0.15,
    wide: 0.024,
    deep: 0.031,
    leg: 0.098,
    back: DEER,
    neck: [0.034, 0.068, 0.013],
    head: [0.05, 0.0135],
    ear: [0.026, 0.009],
    tail: [0.018, 0.007, -0.5],
    shin: 0.0052,
    coat: '#9a6f47',
    belly: '#d9c3a2',
    sock: '#6f4c30',
    nose: '#2b211b',
  },
  boar: {
    long: 0.14,
    wide: 0.034,
    deep: 0.04,
    leg: 0.045,
    back: HEAVY,
    neck: [0.02, -0.004, 0.028],
    head: [0.07, 0.025],
    ear: [0.02, 0.009],
    tail: [0.026, 0.003, -0.9],
    shin: 0.0068,
    coat: '#54443a',
    belly: '#6f5b4b',
    sock: '#2f261f',
    nose: '#8b6d5c',
  },
  wolf: {
    long: 0.135,
    wide: 0.019,
    deep: 0.025,
    leg: 0.062,
    back: DEER,
    neck: [0.024, 0.026, 0.017],
    head: [0.05, 0.0155],
    ear: [0.016, 0.0065],
    tail: [0.068, 0.0095, -0.75],
    shin: 0.0055,
    coat: '#7c7d7e',
    belly: '#bcbab4',
    sock: '#9a9995',
    nose: '#1f1f20',
  },
  fox: {
    long: 0.105,
    wide: 0.0145,
    deep: 0.0185,
    leg: 0.043,
    back: DEER,
    neck: [0.019, 0.02, 0.0125],
    head: [0.043, 0.0125],
    ear: [0.017, 0.0068],
    tail: [0.082, 0.013, -0.3],
    shin: 0.0042,
    coat: '#b5622f',
    belly: '#f4ece0',
    sock: '#33261e',
    nose: '#1f1a18',
  },
  bear: {
    long: 0.2,
    wide: 0.053,
    deep: 0.06,
    leg: 0.076,
    back: HEAVY,
    neck: [0.034, 0.018, 0.043],
    head: [0.078, 0.033],
    ear: [0.017, 0.012],
    tail: [0.014, 0.011, -0.5],
    shin: 0.0165,
    coat: '#5a3f2c',
    belly: '#6b4d38',
    sock: '#412c1f',
    nose: '#231a15',
  },
  dog: {
    long: 0.074,
    wide: 0.0125,
    deep: 0.0155,
    leg: 0.034,
    back: DEER,
    neck: [0.015, 0.018, 0.0098],
    head: [0.031, 0.0108],
    ear: [0.013, 0.0058],
    tail: [0.036, 0.0036, 0.8],
    shin: 0.0038,
    coat: '#ffffff',
    belly: '#f6f2ea',
    sock: '#f2efe8',
    nose: '#26211f',
  },
  // Basset, terrier, dachshund: a long body close to the ground.
  basset: {
    long: 0.07,
    wide: 0.0135,
    deep: 0.0145,
    leg: 0.017,
    back: FLAT,
    neck: [0.012, 0.016, 0.0098],
    head: [0.029, 0.0112],
    ear: [0.017, 0.0068],
    tail: [0.028, 0.0036, 0.9],
    shin: 0.0042,
    coat: '#ffffff',
    belly: '#f6f2ea',
    sock: '#f2efe8',
    nose: '#26211f',
  },
  // Supple back, small round head, a long tail held up.
  cat: {
    long: 0.052,
    wide: 0.0088,
    deep: 0.0098,
    leg: 0.02,
    back: HEAVY,
    neck: [0.008, 0.009, 0.0068],
    head: [0.0135, 0.0086],
    ear: [0.0082, 0.0042],
    tail: [0.044, 0.0032, 1.1],
    shin: 0.0026,
    coat: '#ffffff',
    belly: '#f7f3ec',
    sock: '#f4f0e8',
    nose: '#c98b84',
  },
  goat: {
    long: 0.098,
    wide: 0.02,
    deep: 0.026,
    leg: 0.05,
    back: DEER,
    neck: [0.02, 0.036, 0.0115],
    head: [0.036, 0.0108],
    ear: [0.017, 0.005],
    tail: [0.014, 0.0045, 0.7],
    shin: 0.0042,
    coat: '#ffffff',
    belly: '#efe9dd',
    sock: '#4a4038',
    nose: '#3b342f',
  },
  cow: {
    long: 0.2,
    wide: 0.041,
    deep: 0.049,
    leg: 0.07,
    back: FLAT,
    neck: [0.036, 0.022, 0.026],
    head: [0.066, 0.021],
    ear: [0.02, 0.009],
    tail: [0.07, 0.0036, -1.45],
    shin: 0.0095,
    coat: '#ffffff',
    belly: '#efe4d8',
    sock: '#e8dccc',
    nose: '#d9a393',
  },
  sheep: {
    long: 0.1,
    wide: 0.032,
    deep: 0.034,
    leg: 0.038,
    back: FLAT,
    neck: [0.02, 0.018, 0.014],
    head: [0.036, 0.0125],
    ear: [0.014, 0.0055],
    tail: [0.016, 0.008, -1.1],
    shin: 0.0052,
    coat: '#ece5d6',
    belly: '#ded5c4',
    sock: '#3b342f',
    nose: '#3b342f',
  },
  pig: {
    long: 0.115,
    wide: 0.03,
    deep: 0.032,
    leg: 0.032,
    back: FLAT,
    neck: [0.014, 0, 0.024],
    head: [0.044, 0.02],
    ear: [0.016, 0.008],
    tail: [0.014, 0.0022, 0.5],
    shin: 0.007,
    coat: '#e3a897',
    belly: '#ecc0b2',
    sock: '#d49784',
    nose: '#c9806f',
  },
};
function quad(k: Kit, kind: string) {
  const a = KINDS[kind],
    { long: L, wide: W, deep: D, leg: H } = a,
    y = H + D * 0.72,
    coat: Coat = (_, high) => (high < -0.6 ? a.belly : a.coat),
    // Friesians have patches, and no two of them alike.
    hide: Coat =
      kind === 'cow'
        ? (t, high) => (Math.sin(t * 9 + high * 2.4) + Math.sin(t * 5 - high * 4) > 0.5 ? '#2c2623' : coat(t, high))
        : kind === 'giraffe'
          ? (t, high) =>
              Math.sin(t * 17 + high * 2) * Math.sin(high * 6 + t * 5) > -0.12 && high > -0.6
                ? '#a8672f'
                : coat(t, high)
          : coat;
  k.tag(SKIN);
  loft(
    k,
    a.back.map(([r, up], i): Ring => [0, y + up * D, (i / (a.back.length - 1) - 0.5) * L, W * r, D * r]),
    hide,
    10,
  );
  if (kind === 'zebra')
    // Stripes: thin dark hoops just over the skin, wider towards the haunches.
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9,
        j = Math.min(5, Math.floor(t * 6)),
        f = t * 6 - j,
        r = a.back[j][0] + (a.back[j + 1][0] - a.back[j][0]) * f,
        up = a.back[j][1] + (a.back[j + 1][1] - a.back[j][1]) * f,
        z = (t - 0.5) * L,
        e = 0.0042 - i * 0.0002;
      loft(
        k,
        [
          [0, y + up * D, z - e, W * r * 0.9, D * r * 0.9],
          [0, y + up * D, z, W * r * 1.05, D * r * 1.05],
          [0, y + up * D, z + e, W * r * 0.9, D * r * 0.9],
        ],
        (_, high) => (high < -0.75 ? a.belly : '#2b2725'),
        10,
      );
    }
  if (kind === 'sheep')
    for (let i = 0; i < 16; i++) {
      const t = i * 2.4,
        z = ((i + 0.5) / 16 - 0.5) * L * 0.95;
      ball(k, Math.sin(t) * W * 0.62, y + Math.cos(t) * D * 0.55 + 0.004, z, 0.0165, i % 3 ? '#efe8da' : '#e4dccb');
    }
  // Neck and head move as one when the animal feeds: the hinge is where the neck leaves the chest.
  const cz = L * 0.4,
    cy = y + D * 0.3,
    [nf, nu, nr] = a.neck,
    hz = cz + nf,
    hy = cy + nu,
    [hl, hr] = a.head;
  // A giraffe eats from the trees: its neck stays up.
  if (kind !== 'giraffe') k.tag(HEAD, cz, cy);
  loft(
    k,
    [
      [0, cy - D * 0.12, cz - 0.012, nr * 1.45, nr * 1.7],
      [0, (cy + hy) / 2, (cz + hz) / 2, nr * 1.05, nr * 1.2],
      [0, hy, hz, nr, nr],
    ],
    kind === 'sheep' ? a.coat : coat,
  );
  const face = kind === 'sheep' ? a.sock : a.coat,
    muzzle = kind === 'wolf' || kind === 'fox' || kind === 'deer' ? a.belly : face;
  loft(
    k,
    [
      [0, hy + hr * 0.1, hz - hr * 0.9, hr * 0.3, hr * 0.3],
      [0, hy + hr * 0.3, hz - hr * 0.2, hr, hr],
      [0, hy + hr * 0.2, hz + hl * 0.3, hr * 0.86, hr * 0.88],
      [0, hy - hr * 0.1, hz + hl * 0.62, hr * 0.5, hr * 0.52],
      [0, hy - hr * 0.2, hz + hl * 0.86, hr * 0.42, hr * 0.4],
      [0, hy - hr * 0.2, hz + hl * 0.92, hr * 0.12, hr * 0.12],
    ],
    (t, high) => (t > 0.5 && high < 0.3 ? muzzle : face),
  );
  ball(k, 0, hy - hr * 0.08, hz + hl * 0.9, hr * 0.24, a.nose);
  for (const s of [-1, 1]) {
    ball(k, s * hr * 0.72, hy + hr * 0.5, hz + hl * 0.24, hr * 0.17, '#17120f');
    const [eh, ew] = a.ear,
      drop = kind === 'cow' || kind === 'sheep' || kind === 'pig',
      ex = s * hr * 0.6,
      ey = hy + hr * 0.95;
    flap(
      k,
      drop
        ? [
            [ex, ey - hr * 0.2, hz + ew * 0.4],
            [ex + s * eh * 0.6, ey + ew * 0.3, hz + ew],
            [ex + s * eh, ey - eh * 0.35, hz],
            [ex + s * eh * 0.5, ey - ew, hz - ew * 0.4],
          ]
        : [
            [ex - s * ew * 0.5, ey - hr * 0.1, hz],
            [ex + s * ew * 0.9, ey - hr * 0.2, hz - ew * 0.3],
            [ex + s * ew * 1.1, ey + eh * 0.6, hz - ew * 0.5],
            [ex + s * ew * 0.7, ey + eh, hz - ew * 0.4],
          ],
      face,
    );
    if (kind === 'deer') {
      // Antlers: a beam that sweeps back, and its tines.
      const beam: Ring[] = [
        [s * 0.007, ey, hz, 0.0026, 0.0026],
        [s * 0.021, ey + 0.028, hz - 0.012, 0.0021, 0.0021],
        [s * 0.03, ey + 0.058, hz - 0.002, 0.0015, 0.0015],
        [s * 0.024, ey + 0.08, hz + 0.012, 0.0006, 0.0006],
      ];
      loft(k, beam, '#b9a07c', 5);
      for (const [u, v] of [
        [0.02, 0.026],
        [0.046, 0.02],
      ])
        loft(
          k,
          [
            [s * (0.012 + u * 0.4), ey + u, hz - 0.006, 0.0017, 0.0017],
            [s * (0.014 + u * 0.4), ey + u + v * 0.7, hz + v * 0.75, 0.0005, 0.0005],
          ],
          '#c7b08e',
          4,
        );
    }
    if (kind === 'cow')
      loft(
        k,
        [
          [s * hr * 0.6, ey, hz, 0.0034, 0.0034],
          [s * hr * 1.3, ey + 0.009, hz, 0.0024, 0.0024],
          [s * hr * 1.5, ey + 0.021, hz + 0.004, 0.0007, 0.0007],
        ],
        '#d8cbb0',
        5,
      );
    if (kind === 'chamois')
      // Upright horns, hooked back at the very top.
      loft(
        k,
        [
          [s * 0.005, ey, hz + 0.004, 0.0022, 0.0022],
          [s * 0.008, ey + 0.026, hz + 0.006, 0.0016, 0.0016],
          [s * 0.009, ey + 0.033, hz - 0.001, 0.0011, 0.0011],
          [s * 0.009, ey + 0.028, hz - 0.007, 0.0004, 0.0004],
        ],
        '#241d19',
        5,
      );
    if (kind === 'lynx')
      loft(
        k,
        [
          [ex + s * ew * 0.7, ey + eh, hz - ew * 0.4, 0.0011, 0.0011],
          [ex + s * ew * 0.8, ey + eh + 0.012, hz - ew * 0.5, 0.0003, 0.0003],
        ],
        '#1c1613',
        4,
      );
    if (kind === 'boar')
      loft(
        k,
        [
          [s * hr * 0.42, hy - hr * 0.35, hz + hl * 0.62, 0.0021, 0.0021],
          [s * hr * 0.62, hy + hr * 0.15, hz + hl * 0.7, 0.0005, 0.0005],
        ],
        '#efe6d2',
        4,
      );
  }
  if (kind === 'elephant') {
    // Trunk hanging in a curve, ears like sails, tusks.
    loft(
      k,
      [
        [0, hy - hr * 0.1, hz + hl * 0.55, hr * 0.42, hr * 0.42],
        [0, hy - hr * 0.8, hz + hl * 1.0, hr * 0.32, hr * 0.32],
        [0, hy - hr * 2.0, hz + hl * 1.12, hr * 0.24, hr * 0.24],
        [0, hy - hr * 3.0, hz + hl * 1.05, hr * 0.17, hr * 0.17],
        [0, hy - hr * 3.4, hz + hl * 1.25, hr * 0.12, hr * 0.12],
      ],
      a.coat,
      7,
    );
    for (const s of [-1, 1]) {
      ball(k, s * hr * 1.35, hy - hr * 0.05, hz - hr * 0.25, hr, '#837f7b', 0.75, 1.15, 0.16);
      loft(
        k,
        [
          [s * hr * 0.45, hy - hr * 0.6, hz + hl * 0.7, 0.006, 0.006],
          [s * hr * 0.6, hy - hr * 1.1, hz + hl * 1.15, 0.0045, 0.0045],
          [s * hr * 0.55, hy - hr * 1.0, hz + hl * 1.55, 0.001, 0.001],
        ],
        '#f3ead2',
        5,
      );
    }
  }
  if (kind === 'giraffe') {
    for (const s of [-1, 1])
      loft(
        k,
        [
          [s * hr * 0.4, hy + hr * 0.8, hz, 0.0028, 0.0028],
          [s * hr * 0.45, hy + hr * 1.9, hz - 0.004, 0.0034, 0.0034],
        ],
        '#5a4030',
        5,
      );
    // The same patches climb along the neck.
    for (let i = 0; i < 12; i++) {
      const t = 0.1 + (i / 12) * 0.85,
        s = i % 2 ? 1 : -1;
      ball(k, s * nr * (1.05 - t * 0.35), cy + (hy - cy) * t, cz + (hz - cz) * t, 0.0125, '#a8672f', 0.45, 1, 0.9);
    }
  }
  if (kind === 'zebra')
    for (let i = 0; i < 5; i++) {
      const t = 0.18 + i * 0.17;
      loft(
        k,
        [-1, 0, 1].map((e): Ring => {
          const u = t + e * 0.035,
            q = (e ? 0.9 : 1.1) * nr * (1.35 - t * 0.35);
          return [0, cy + (hy - cy) * u, cz + (hz - cz) * u, q, q * 1.15];
        }),
        '#2b2725',
        8,
      );
    }
  if (kind === 'horse' || kind === 'zebra')
    // The mane falls on both sides of the crest.
    loft(
      k,
      [
        [0, hy + hr * 1.1, hz + hl * 0.16, 0.004, 0.004],
        [0, hy + hr * 0.9, hz - hr * 0.8, 0.0085, 0.012],
        [0, (cy + hy) / 2 + nr * 0.9, (cz + hz) / 2 - nr * 0.7, 0.0095, 0.015],
        [0, cy + D * 0.35, cz - 0.026, 0.005, 0.007],
      ],
      '#2b2019',
      6,
    );
  k.tag(SKIN);
  const [tl, tr, tilt] = a.tail,
    end = kind === 'fox' ? '#f4ece0' : kind === 'cow' ? '#3a302a' : kind === 'lynx' ? '#1c1613' : a.coat,
    hair = kind === 'horse' ? '#2b2019' : a.coat;
  loft(
    k,
    [0, 0.3, 0.65, 0.9, 1].map((t, i): Ring => {
      const r = tr * [0.6, 0.9, 1, kind === 'cow' ? 2.2 : 0.8, 0.15][i];
      return [0, y + D * 0.35 + Math.sin(tilt) * tl * t, -L * 0.47 - Math.cos(tilt) * tl * t, r, r];
    }),
    (t) => (t > 0.8 && kind !== 'horse' ? end : hair),
    6,
  );
  // Legs in two parts. Diagonal pairs move together: the sign of the swing says which.
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      const x = s * W * 0.62,
        z = e * L * 0.35,
        hind = e < 0;
      k.tag(LEG, s * e * 0.62, H);
      loft(
        k,
        [
          [x, H + D * 0.55, z, a.shin * (hind ? 2.1 : 1.8), a.shin * (hind ? 2.9 : 2.2)],
          [x, H * 0.82, z + (hind ? 0.12 : 0) * H, a.shin * 1.6, a.shin * (hind ? 2.1 : 1.7)],
          [x, H * 0.48, z - (hind ? 0.1 : 0) * H, a.shin * 0.95, a.shin * 1.05],
          [x, H * 0.1, z, a.shin * 0.8, a.shin * 0.85],
          [x, 0, z + a.shin * 0.5, a.shin * 1.15, a.shin * 1.4],
        ],
        (t) => (t > 0.55 ? a.sock : a.coat),
        6,
      );
    }
}
function rabbit(k: Kit) {
  const c = '#a38a6e',
    b = '#e9e0d2';
  k.tag(SKIN);
  loft(
    k,
    [
      [0, 0.02, -0.034, 0.006, 0.006],
      [0, 0.024, -0.024, 0.017, 0.019],
      [0, 0.026, -0.006, 0.018, 0.021],
      [0, 0.025, 0.012, 0.014, 0.016],
      [0, 0.03, 0.022, 0.009, 0.01],
    ],
    (_, h) => (h < -0.6 ? b : c),
  );
  ball(k, 0, 0.026, -0.036, 0.007, '#fbf8f2');
  k.tag(HEAD, 0.018, 0.03);
  ball(k, 0, 0.041, 0.028, 0.0125, c, 0.9, 0.92, 1.25);
  ball(k, 0, 0.038, 0.0425, 0.0028, '#7a4a42');
  for (const s of [-1, 1]) {
    ball(k, s * 0.0098, 0.0445, 0.033, 0.0023, '#17120f');
    loft(
      k,
      [
        [s * 0.0045, 0.048, 0.022, 0.0025, 0.0018],
        [s * 0.007, 0.064, 0.016, 0.0044, 0.0018],
        [s * 0.0085, 0.08, 0.011, 0.0008, 0.0008],
      ],
      '#b09a80',
      6,
    );
    k.tag(LEG, 0.5, 0.018);
    ball(k, s * 0.0135, 0.0075, -0.012, 0.0085, c, 0.75, 0.9, 1.7);
    ball(k, s * 0.008, 0.007, 0.018, 0.0052, c, 0.8, 1.3, 1.1);
    k.tag(HEAD, 0.018, 0.03);
  }
}
/** Birds. In flight the wings are wide open, and beat; on the ground they are folded along the back. */
function fowl(k: Kit, kind: string) {
  const up = kind.endsWith('Up') || kind === 'bird' || kind === 'gull',
    tall = kind.startsWith('stork'),
    duck = kind === 'duck',
    hen = kind === 'hen',
    small = kind === 'bird' || kind === 'gull' || kind === 'pigeon',
    body = tall ? '#f7f5ef' : small || hen ? '#ffffff' : duck ? '#a89c8b' : '#8d8376',
    neck = tall ? '#f7f5ef' : small || hen ? '#ffffff' : duck ? '#1f5d46' : '#5a5047',
    tip = tall ? '#22252a' : small ? '#c9ccd0' : hen ? '#6d5a4c' : duck ? '#3b3a45' : '#4b443c',
    bill = tall ? '#d5462f' : duck ? '#d9b13c' : '#e0953a',
    S = small || duck || hen ? 0.72 : tall ? 1.25 : 1,
    H = up ? 0 : tall ? 0.092 : small || duck ? 0.014 : 0.03,
    y = H + 0.02 * S;
  k.tag(SKIN);
  loft(
    k,
    [
      [0, y, -0.062 * S, 0.004 * S, 0.003 * S],
      [0, y, -0.044 * S, 0.012 * S, 0.01 * S],
      [0, y - 0.002, -0.012 * S, 0.02 * S, 0.019 * S],
      [0, y, 0.02 * S, 0.018 * S, 0.018 * S],
      [0, y + 0.004, 0.044 * S, 0.008 * S, 0.009 * S],
    ],
    (_, h) => (h < -0.7 ? '#e6e0d4' : body),
  );
  // Tail feathers spread like a fan.
  flap(
    k,
    [
      [0, y, -0.05 * S],
      [-0.017 * S, y + 0.002, -0.088 * S],
      [0.017 * S, y + 0.002, -0.088 * S],
    ],
    tip,
  );
  const long = small ? 0.012 : duck || hen ? 0.024 : tall ? 0.075 : 0.062,
    fz = up ? 1 : 0.2,
    fy = up ? 0.12 : 1,
    hz = 0.044 * S + long * fz,
    hy = y + 0.006 + long * fy,
    r = small ? 0.0085 : 0.0098;
  if (!up) k.tag(HEAD, 0.04 * S, y);
  loft(
    k,
    [
      [0, y + 0.003, 0.034 * S, 0.0085 * S, 0.0085 * S],
      [0, y + 0.004 + long * fy * 0.5, 0.044 * S + long * fz * 0.5, small ? 0.007 : 0.0062, small ? 0.007 : 0.0062],
      [0, hy, hz, 0.0066, 0.0066],
    ],
    neck,
    6,
  );
  ball(k, 0, hy + 0.002, hz + 0.004, r, neck, 0.9, 0.92, 1.15);
  loft(
    k,
    [
      [0, hy + 0.001, hz + r, 0.0036, 0.003],
      [0, hy - 0.001, hz + r + (tall ? 0.046 : 0.017), 0.0007, 0.0006],
    ],
    bill,
    5,
  );
  // Comb and wattle.
  if (hen) {
    ball(k, 0, hy + 0.011, hz + 0.003, 0.0052, '#c8372f', 0.4, 0.9, 1.3);
    ball(k, 0, hy - 0.008, hz + r, 0.0032, '#c8372f', 0.6, 1.3, 0.8);
  }
  for (const s of [-1, 1]) {
    ball(k, s * r * 0.78, hy + 0.0045, hz + 0.008, 0.0016, '#14110f');
    if (up) {
      // Arm, then hand with the long feathers: the shader bends the wing at the wrist.
      k.tag(WING, tall ? 0.55 : small ? 1.25 : 1, 0.055 * S);
      const row = (x: number, z0: number, z1: number, h: number) => [
          [s * x * S, y + h, z0 * S],
          [s * x * S, y + h * 0.8, z1 * S],
        ],
        [a, b, c, d] = [
          row(0.012, 0.026, -0.03, 0.008),
          row(0.06, 0.033, -0.034, 0.013),
          row(0.115, 0.018, -0.032, 0.012),
          row(0.162, -0.012, -0.036, 0.008),
        ];
      flap(k, [a[0], b[0], b[1], a[1]], body);
      flap(k, [b[0], c[0], c[1], b[1]], body);
      flap(k, [c[0], d[0], d[1], c[1]], tip);
      k.tag(SKIN);
      if (tall)
        loft(
          k,
          [
            [s * 0.005, y - 0.004, -0.04, 0.0024, 0.0024],
            [s * 0.004, y - 0.006, -0.14, 0.0015, 0.0015],
          ],
          bill,
          4,
        );
    } else {
      k.tag(SKIN);
      loft(
        k,
        [
          [s * 0.015 * S, y + 0.006, 0.026 * S, 0.004, 0.008],
          [s * 0.019 * S, y + 0.005, -0.012 * S, 0.005, 0.014],
          [s * 0.009 * S, y + 0.004, -0.066 * S, 0.0015, 0.003],
        ],
        (t) => (t > 0.7 ? tip : body),
        6,
      );
      k.tag(LEG, s * 0.5, H);
      loft(
        k,
        [
          [s * 0.008, y - 0.01, 0, 0.0028, 0.0028],
          [s * 0.008, 0.003, 0, 0.0016, 0.0016],
          [s * 0.008, 0, 0.012, 0.0042, 0.0012],
        ],
        bill,
        4,
      );
      k.tag(HEAD, 0.04 * S, y);
    }
  }
}
function salmon(k: Kit) {
  k.tag(SKIN);
  loft(
    k,
    [
      [0, 0.022, 0.078, 0.003, 0.003],
      [0, 0.022, 0.06, 0.011, 0.014],
      [0, 0.022, 0.02, 0.0155, 0.023],
      [0, 0.022, -0.03, 0.011, 0.016],
      [0, 0.022, -0.066, 0.004, 0.007],
    ],
    (t, h) => (t < 0.3 ? '#87928a' : h > 0.45 ? '#66756f' : h < -0.6 ? '#e2cfc4' : '#c5705f'),
  );
  flap(
    k,
    [
      [0, 0.022, -0.06],
      [0, 0.05, -0.1],
      [0, 0.022, -0.086],
      [0, -0.006, -0.1],
    ],
    '#6d7a78',
  );
  flap(
    k,
    [
      [0, 0.042, 0.018],
      [0, 0.06, -0.006],
      [0, 0.038, -0.018],
    ],
    '#6d7a78',
  );
}
/** Four wings the shader beats together. */
function butterfly(k: Kit) {
  k.tag(SKIN);
  ball(k, 0, 0, 0, 0.0018, '#2a231d', 1, 1, 5);
  for (const s of [-1, 1]) {
    k.tag(WING, 1.5, 0);
    flap(
      k,
      [
        [s * 0.001, 0, 0.005],
        [s * 0.017, 0, 0.014],
        [s * 0.019, 0, 0.003],
        [s * 0.001, 0, -0.001],
      ],
      '#ffffff',
    );
    flap(
      k,
      [
        [s * 0.001, 0, 0],
        [s * 0.014, 0, 0],
        [s * 0.011, 0, -0.012],
        [s * 0.001, 0, -0.005],
      ],
      '#f2e9da',
    );
  }
}
const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** A tint of its own for each animal: the shader also reads it as its number, so that no two move in step. */
export const tint = (n: number, k = 0.16, coat = 0xffffff) => {
  // Lighter or darker, and hardly redder or bluer: no fur is green or purple.
  const light = 1 - k * dice(n),
    part = (shift: number, i: number) =>
      Math.round(((coat >> shift) & 255) * light * (1 - 0.05 * dice(n + i))) << shift;
  return part(16, 1) | part(8, 2) | part(0, 3);
};
/** Length of each model from nose to tail, in cells, and of the animal itself, in metres. */
export const LENGTHS: Record<string, [number, number]> = {
  deer: [0.229, 1.35],
  boar: [0.227, 1.5],
  fox: [0.231, 1.1],
  wolf: [0.241, 1.65],
  bear: [0.303, 2.1],
  rabbit: [0.088, 0.55],
  horse: [0.349, 2.5],
  chamois: [0.199, 1.35],
  lynx: [0.188, 1.15],
  dog: [0.135, 1],
  basset: [0.12, 0.75],
  cat: [0.095, 0.62],
  goat: [0.14, 1.2],
  hen: [0.105, 0.48],
  cow: [0.289, 2.5],
  sheep: [0.156, 1.35],
  pig: [0.171, 1.4],
  duck: [0.127, 0.6],
  goose: [0.171, 0.9],
  stork: [0.236, 1.15],
  squirrel: [0.085, 0.45],
};
/** Fourteen metres to a cell, as for people and cars: next to its walker, a dog reaches the knee. */
export const lifelike = (kind: string) => {
  const l = LENGTHS[kind];
  return l ? l[1] / 14 / l[0] : 1;
};
/** Draws an animal facing +z. False for anything that is not one. */
export function beast(k: Kit, kind: string): boolean {
  if (KINDS[kind]) quad(k, kind);
  else if (kind === 'rabbit') rabbit(k);
  else if (kind === 'salmon') salmon(k);
  else if (kind === 'butterfly') butterfly(k);
  else if (/^(goose|stork)(Up)?$|^bird$|^gull$|^pigeon$|^duck$|^hen$/.test(kind)) fowl(k, kind);
  else return false;
  return true;
}
/** How far the feet of a model go either side of the hip at a walk, as its shader moves them. */
export function reachOf(g: T.BufferGeometry): number {
  const w = g.getAttribute('win');
  let s = 0,
    n = 0;
  for (let i = 0; i < w.count; i++)
    if (Math.round(w.getZ(i)) === -LEG) {
      s += Math.abs(w.getX(i)) * w.getY(i);
      n++;
    }
  return n ? s / n : 0.03;
}
