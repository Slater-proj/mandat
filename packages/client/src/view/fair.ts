/**
 * The good days of a town: a band and its crowd on the grass of the stadium, a street closed by its neighbours with tables
 * from end to end, a couple who comes out under the petals. The server says who is really there; see gatherings.ts there.
 */
import {
  alongWay,
  type BuildingDTO,
  cx,
  cy,
  DOORS,
  FEASTS,
  type GatheringDTO,
  type StarDTO,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import * as T from 'three';
import { fire, now, S } from '../state.ts';
import type { Deed } from './crowd.ts';
import type { Dress } from './dress.ts';
import { hash } from './gaits.ts';
import { doorOf } from './kerb.ts';
import { uni } from './look.ts';
import { Kit } from './models.ts';
import { gape } from './onlookers.ts';
import { FORECOURT, idol, kerbside, STAR_PROPS } from './premiere.ts';
import { berth, groundOf } from './stadium.ts';
import { FEAST_PROPS, rose, tuft } from './stalls.ts';
import { Seats } from './tribune.ts';
import type { View } from './view.ts';

const FLAGS = ['#d8433b', '#f0c33c', '#3b7a9e', '#f4f1e8', '#4d9a62', '#e08a3a'],
  LAMPS = ['#ff5a4a', '#5ab0ff', '#ffd45a', '#b06aff', '#5affa0'];
/** The stage, in cells, and where it stands on the pitch: at one end, seen from the middle of the stadium. */
const STAGE = { wide: 0.86, deep: 0.3, high: 0.055 },
  stageOf = (n: number) => {
    const F = groundOf(n).size.field;
    return { x: 0.14 - F.w, z: F.z };
  };
const round = (r: number, h: number, d = 14) => new T.CylinderGeometry(r, r, h, d);
/** A drum on its side or standing, with its two skins and its rims. */
function drum(k: Kit, x: number, y: number, z: number, r: number, h: number, lean: number, c: string) {
  for (const [g, col] of [
    [round(r, h), c],
    [round(r * 0.96, h * 1.03), '#f3f1ea'],
    [round(r * 1.03, h * 0.08).translate(0, h * 0.46, 0), '#c5ccd0'],
    [round(r * 1.03, h * 0.08).translate(0, -h * 0.46, 0), '#c5ccd0'],
  ] as const) {
    g.rotateX(lean);
    g.translate(x, y, z);
    k.add(g, col);
  }
}
const PROPS = {
  ...FEAST_PROPS,
  ...STAR_PROPS,
  /** Deck, skirt, steps, four towers of truss, a rig of lamps, two walls of loudspeakers. The front looks along +z. */
  stage(k: Kit) {
    const { wide: W, deep: D, high: H } = STAGE,
      steel = '#aab4b9',
      black = '#1d2125';
    k.box(0, 0, 0, W, H - 0.006, D, black).box(0, H - 0.006, 0, W + 0.02, 0.006, D + 0.02, '#4a4038');
    for (let i = 0; i < 9; i++)
      k.box((i / 8 - 0.5) * W * 0.96, 0.004, D / 2 + 0.001, 0.004, H - 0.012, 0.003, '#3a4147');
    for (let i = 0; i < 3; i++)
      k.box(W / 2 + 0.03 + i * 0.018, 0, -D * 0.3, 0.02, H * (1 - (i + 1) / 4), 0.07, '#59636a');
    // Towers and beams: two rails and what ties them, not a plain post.
    const truss = (x: number, z: number, h: number) => {
      for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(x + s * 0.009, 0, z + q * 0.009, 0.003, h, 0.003, steel);
      for (let y = 0.02; y < h; y += 0.03)
        k.box(x, y, z + 0.009, 0.018, 0.002, 0.002, steel).box(x + 0.009, y + 0.015, z, 0.002, 0.002, 0.018, steel);
    };
    const top = 0.4;
    for (const s of [-1, 1]) {
      truss((s * W) / 2, D / 2 - 0.02, top + 0.02);
      truss((s * W) / 2, -D / 2 + 0.02, top + 0.02);
    }
    for (const z of [D / 2 - 0.02, -D / 2 + 0.02]) {
      for (const y of [0, 0.018]) for (const q of [-1, 1]) k.box(0, top + y, z + q * 0.009, W, 0.003, 0.003, steel);
      for (let x = -W / 2; x < W / 2; x += 0.032) k.box(x, top, z + 0.009, 0.002, 0.02, 0.002, steel);
    }
    k.box(0, top + 0.022, -0.005, W + 0.05, 0.006, D + 0.03, '#2b3036').box(
      0,
      H,
      -D / 2 + 0.006,
      W - 0.04,
      top - H,
      0.006,
      black,
    );
    // Lamps under the front beam, each in its yoke.
    for (let i = 0; i < 8; i++) {
      const x = (i / 7 - 0.5) * W * 0.86;
      k.box(x, top - 0.016, D / 2 - 0.02, 0.018, 0.014, 0.003, black);
      const can = new T.CylinderGeometry(0.007, 0.01, 0.022, 10);
      can.rotateX(-0.7);
      can.translate(x, top - 0.018, D / 2 - 0.014);
      k.add(can, black);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++)
        k.box(
          s * (W / 2 + 0.05),
          0.02 + i * 0.044,
          D / 2 - 0.03 + (i > 3 ? (i - 3) * -0.004 : 0),
          0.062,
          0.041,
          0.05,
          black,
        ).box(s * (W / 2 + 0.05), 0.024 + i * 0.044, D / 2 - 0.0045, 0.054, 0.033, 0.002, '#343b41');
      // Monitors at the feet of the band.
      k.box(s * 0.16, H, D / 2 - 0.02, 0.04, 0.018, 0.022, black);
    }
  },
  /** Screen at the back of the stage: its colour changes with the song. */
  screen(k: Kit) {
    k.box(0, 0, 0, 0.62, 0.26, 0.004, '#ffffff', 1);
  },
  /** One bar of the picture on the screen: they dance with the band. Its foot is at the origin. */
  bar(k: Kit) {
    k.box(0, 0, 0, 0.03, 1, 0.002, '#ffffff', 1);
  },
  /** Light the lamps leave on the deck. */
  glow(k: Kit) {
    k.box(0, 0, 0, STAGE.wide * 0.97, 0.0012, STAGE.deep * 0.95, '#ffffff', 0.09);
  },
  lamp(k: Kit) {
    const g = new T.SphereGeometry(0.0085, 10, 6);
    k.add(g, '#ffffff', 1);
  },
  drums(k: Kit) {
    drum(k, 0, 0.018, 0.012, 0.018, 0.022, Math.PI / 2, '#a8322b');
    drum(k, -0.014, 0.044, 0.01, 0.0085, 0.011, 0.35, '#a8322b');
    drum(k, 0.012, 0.044, 0.01, 0.0095, 0.012, 0.35, '#a8322b');
    drum(k, 0.032, 0.02, -0.012, 0.013, 0.022, 0, '#a8322b');
    drum(k, -0.03, 0.03, -0.012, 0.0115, 0.008, 0.12, '#c5ccd0');
    for (const [x, y, z, r] of [
      [-0.04, 0.052, 0.006, 0.013],
      [0.038, 0.064, 0.006, 0.016],
      [-0.024, 0.07, 0.016, 0.014],
    ]) {
      k.box(x, 0, z, 0.0018, y, 0.0018, '#c5ccd0');
      const c = new T.CylinderGeometry(r * 0.3, r, 0.0024, 16);
      c.rotateX(0.18);
      c.translate(x, y, z);
      k.add(c, '#d9b04a');
    }
    k.cyl(0, 0, -0.036, 0.01, 0.012, 0.028, '#23272b', 12);
  },
  /** Held across the body, neck to the left hand. */
  guitar(k: Kit) {
    for (const [x, r] of [
      [0.009, 0.0105],
      [-0.004, 0.0085],
    ]) {
      const g = round(r, 0.0045, 18);
      g.rotateX(Math.PI / 2);
      g.translate(x, 0, 0);
      k.add(g, '#ffffff');
    }
    k.box(-0.03, -0.0015, 0.001, 0.046, 0.0032, 0.003, '#5b3f2a').box(
      -0.055,
      -0.0025,
      0.001,
      0.009,
      0.0055,
      0.003,
      '#2b2320',
    );
    k.box(0.003, -0.0035, 0.0028, 0.004, 0.007, 0.001, '#23272b').box(
      0.012,
      -0.0035,
      0.0028,
      0.0025,
      0.007,
      0.001,
      '#c5ccd0',
    );
  },
  mast(k: Kit) {
    k.cyl(0, 0, 0, 0.011, 0.011, 0.003, '#23272b', 12).box(0, 0, 0, 0.0018, 0.086, 0.0018, '#8d979d');
    const g = new T.SphereGeometry(0.0034, 8, 6);
    g.translate(0, 0.089, 0.003);
    k.add(g, '#23272b');
  },
  /** Folding table with its cloth and what everybody brought, and a bench on each side. */
  table(k: Kit) {
    k.box(0, 0.05, 0, 0.062, 0.003, 0.17, '#ffffff');
    for (const s of [-1, 1]) {
      // The cloth hangs, and its hem is not quite straight.
      for (let i = 0; i < 5; i++)
        k.box(s * 0.031, 0.035 + (i % 2) * 0.002, (i - 2) * 0.034, 0.0012, 0.016, 0.034, '#f3efe6');
      for (const z of [-0.06, 0.06]) k.box(s * 0.022, 0, z, 0.003, 0.05, 0.003, '#8d979d');
      k.box(s * 0.062, 0.03, 0, 0.022, 0.003, 0.165, '#b98a5a');
      for (const z of [-0.06, 0.06]) k.box(s * 0.062, 0, z, 0.018, 0.03, 0.003, '#8f6a43');
    }
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1,
        z = -0.064 + Math.floor(i / 2) * 0.056;
      k.cyl(s * 0.02, 0.053, z, 0.0085, 0.006, 0.0014, '#fbfaf6', 14).cyl(
        s * 0.02,
        0.054,
        z,
        0.005,
        0.004,
        0.002,
        FLAGS[(i * 2) % 6],
        10,
      );
      k.cyl(s * 0.011, 0.053, z + 0.013, 0.0024, 0.002, 0.006, '#cfe3ea', 8);
    }
    for (const [x, z, c] of [
      [0, -0.044, '#2f6b45'],
      [0.003, 0.02, '#7a2a35'],
      [-0.004, 0.058, '#cfe3ea'],
    ] as const)
      k.cyl(x, 0.053, z, 0.0034, 0.0034, 0.013, c, 10)
        .cyl(x, 0.066, z, 0.0032, 0.0012, 0.005, c, 10)
        .cyl(x, 0.071, z, 0.0012, 0.0012, 0.005, c, 8);
    // A salad, a loaf, a tart.
    k.cyl(0, 0.053, -0.014, 0.008, 0.013, 0.007, '#d9c7a4', 16).cyl(
      0,
      0.0585,
      -0.014,
      0.0115,
      0.009,
      0.004,
      '#6f9f4a',
      12,
    );
    k.cyl(0.002, 0.053, 0.04, 0.012, 0.0125, 0.003, '#c78a4a', 18).cyl(
      0.002,
      0.0555,
      0.04,
      0.0105,
      0.0105,
      0.0012,
      '#c4413a',
      18,
    );
    k.box(-0.004, 0.053, -0.07, 0.007, 0.006, 0.026, '#c99a5c');
  },
  /** One cell of bunting: the string hangs, the flags follow it. */
  bunting(k: Kit) {
    const y = (x: number) => (x * x * 4 - 1) * 0.07;
    for (let i = 0; i < 12; i++) {
      const x = i / 12 - 0.46,
        a = Math.atan2(y(x + 0.04) - y(x - 0.04), 0.08),
        g = new T.BufferGeometry(),
        s = 0.024;
      g.setAttribute(
        'position',
        new T.Float32BufferAttribute([-s, 0, 0, 0, -0.05, 0.004, s, 0, 0, s, 0, 0, 0, -0.05, 0.004, -s, 0, 0], 3),
      );
      g.computeVertexNormals();
      g.rotateZ(a);
      g.translate(x, y(x), 0);
      k.add(g, FLAGS[i % FLAGS.length]);
    }
    for (let i = 0; i < 16; i++) {
      const x = (i + 0.5) / 16 - 0.5,
        g = new T.BoxGeometry(0.066, 0.0018, 0.0018);
      g.rotateZ(Math.atan2(y(x + 0.03) - y(x - 0.03), 0.06));
      g.translate(x, y(x), 0);
      k.add(g, '#e8e4da');
    }
  },
  pole(k: Kit) {
    k.cyl(0, 0, 0, 0.012, 0.009, 0.012, '#59636a', 12).cyl(0, 0.01, 0, 0.0042, 0.0034, 0.3, '#e8e4da', 10);
  },
  /** Barrier lent by the town, at both ends of the street. */
  fence(k: Kit) {
    const c = '#b4bdc1';
    k.box(0, 0.066, 0, 0.17, 0.003, 0.003, c).box(0, 0.018, 0, 0.17, 0.003, 0.003, c);
    for (let i = 0; i <= 12; i++)
      k.box((i / 12 - 0.5) * 0.167, 0.018, 0, i % 12 ? 0.0014 : 0.003, 0.05, i % 12 ? 0.0014 : 0.003, c);
    for (const s of [-1, 1])
      k.box(s * 0.062, 0, 0, 0.003, 0.018, 0.003, c).box(s * 0.062, 0, 0, 0.004, 0.0025, 0.05, c);
    k.box(0, 0.036, 0.0025, 0.07, 0.02, 0.001, '#f4f1e8').box(0, 0.044, 0.0032, 0.056, 0.004, 0.001, '#c4302b');
  },
  grill(k: Kit) {
    k.box(0, 0.042, 0, 0.066, 0.012, 0.034, '#2b3036').box(0, 0.053, 0, 0.06, 0.0015, 0.029, '#ff7a3a', 0.7);
    for (let i = 0; i < 9; i++) k.box((i / 8 - 0.5) * 0.058, 0.056, 0, 0.0012, 0.0012, 0.032, '#8d979d');
    for (let i = 0; i < 6; i++)
      k.box(
        (i / 5 - 0.5) * 0.046,
        0.0572,
        i % 2 ? 0.006 : -0.006,
        0.0042,
        0.0038,
        0.013,
        i % 3 ? '#8a4a2c' : '#6b3420',
      );
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x * 0.028, 0, z * 0.013, 0.003, 0.042, 0.003, '#59636a');
  },
  ball(k: Kit) {
    k.add(new T.SphereGeometry(0.0085, 14, 10), '#f4f1e8').add(new T.IcosahedronGeometry(0.0087, 0), '#d8433b');
  },
  /** Arch of leaves and flowers in front of the door. */
  arch(k: Kit) {
    const r = 0.075,
      up = 0.1;
    for (let i = 0; i <= 26; i++) {
      const t = i / 26,
        side = t < 0.3 ? -1 : t > 0.7 ? 1 : 0,
        a = Math.PI * (1 - (t - 0.3) / 0.4),
        x = side ? side * r : Math.cos(a) * r,
        y = side ? (side < 0 ? t / 0.3 : (1 - t) / 0.3) * up : up + Math.sin(a) * r * 0.75;
      for (let j = 0; j < 3; j++) {
        // Leaves in tufts, roses with their petals folded in.
        const r = 0.0085 + hash(i * 3 + j) * 0.005,
          g = j ? tuft(r, i * 3 + j) : rose(r * 0.8);
        g.translate(
          x + (hash(i + j * 7) - 0.5) * 0.016,
          y + 0.006 + (hash(i * 5 + j) - 0.5) * 0.012,
          (hash(i * 2 + j * 3) - 0.5) * 0.018,
        );
        k.add(g, j ? ['#5f8f4d', '#74a35c'][j - 1] : ['#fdf6f0', '#f2c4cc', '#e98fa3'][i % 3]);
      }
    }
  },
  /** Wedding dress around the bride: bodice, skirt in folds with a short train, and the veil. */
  gown(k: Kit) {
    // Height, half width, how deep the folds are, and how far the back trails: all in centimetres of somebody of 175.
    const CM = 0.126 / 175,
      rings = [
        [0.4, 40, 3.2, 26],
        [14, 36, 3, 14],
        [40, 30, 2.4, 5],
        [68, 24.5, 1.4, 1],
        [90, 21, 0.5, 0],
        [104, 16, 0, 0],
        [116, 16.5, 0, 0],
        [128, 18, 0, 0],
      ],
      M = 56,
      sheet = (l: number[], ix: number[], c: string) => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(l, 3));
        g.setIndex(ix);
        g.computeVertexNormals();
        g.userData.round = true;
        k.add(g, c);
      };
    const l: number[] = [],
      ix: number[] = [];
    rings.forEach(([y, r, fold, train], i) => {
      for (let j = 0; j <= M; j++) {
        const a = (j / M) * Math.PI * 2,
          q = r + Math.cos(a * 14) * fold,
          back = Math.max(0, -Math.cos(a)) ** 2 * train;
        l.push(Math.sin(a) * q * CM, y * CM, (Math.cos(a) * q * (y > 80 ? 0.76 : 0.92) - back) * CM);
        if (i && j) {
          const o = i * (M + 1) + j;
          ix.push(o - M - 2, o - M - 1, o - 1, o - 1, o - M - 1, o);
        }
      }
    });
    sheet(l, ix, '#fbf8f2');
    k.add(
      new T.TorusGeometry(16.2 * CM, 1.2 * CM, 8, 32)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.78)
        .translate(0, 104 * CM, 0),
      '#ead9c8',
    );
    // The veil hangs from the crown of the head, seen from both sides.
    for (const turn of [0, 1]) {
      const v: number[] = [],
        t: number[] = [],
        H = 9,
        W = 16;
      for (let i = 0; i <= H; i++)
        for (let j = 0; j <= W; j++) {
          const h = i / H,
            a = Math.PI + (j / W - 0.5) * (1.9 + h * 0.5),
            r = 10.5 + h * 13 + Math.cos(j * 1.57) * h * 1.4 - turn * 0.3;
          v.push(Math.sin(a) * r * CM, (173 - h * 88) * CM, (Math.cos(a) * r + 1.5) * CM);
          if (i && j) {
            const o = i * (W + 1) + j,
              f = [o - W - 2, o - 1, o - W - 1, o - 1, o, o - W - 1];
            t.push(...(turn ? f.reverse() : f));
          }
        }
      sheet(v, t, '#ffffff');
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 2.4,
        g = rose(1.7 * CM);
      k.add(g.translate(Math.sin(a) * 9 * CM, 172.5 * CM, (Math.cos(a) * 8 + 1) * CM), i % 2 ? '#f2c4cc' : '#fdf6f0');
    }
  },
  carpet(k: Kit) {
    k.box(0, 0, 0, 0.09, 0.0025, 1, '#b3262f');
  },
  petal(k: Kit) {
    k.box(0, 0, 0, 0.0052, 0.0008, 0.0038, '#ffffff', 0.1);
  },
  bouquet(k: Kit) {
    for (let i = 0; i < 9; i++) {
      const g = rose(0.0036),
        a = i * 2.4,
        r = Math.sqrt(i / 9) * 0.0075;
      g.translate(Math.cos(a) * r, 0.004 - r * 0.25, Math.sin(a) * r);
      k.add(g, ['#fdf6f0', '#f2c4cc', '#d9536f'][i % 3]);
    }
    k.cyl(0, -0.008, 0, 0.0016, 0.003, 0.01, '#5f8f4d', 8);
  },
};
type Prop = keyof typeof PROPS;
const NAMES = Object.keys(PROPS) as Prop[],
  CAPS: Record<Prop, number> = {
    stage: 2,
    screen: 2,
    bar: 32,
    glow: 2,
    lamp: 16,
    drums: 2,
    guitar: 4,
    mast: 8,
    table: 60,
    bunting: 40,
    pole: 80,
    fence: 40,
    grill: 10,
    ball: 10,
    arch: 4,
    gown: 4,
    carpet: 4,
    petal: 500,
    bouquet: 8,
    stall: 24,
    awning: 24,
    goods: 24,
    pennantA: 20,
    pennantB: 20,
    pennantC: 20,
    string: 20,
    bulbs: 20,
    fir: 2,
    sparks: 2,
    gift: 40,
    pumpkin: 60,
    face: 60,
    witch: 60,
    santa: 60,
    cone: 60,
    bucket: 60,
    bale: 30,
    cord: 24,
    blink: 40,
  };
const WHITE = [0.1, 0.25, 0.95] as const,
  DARK = [0.61, 0.12, 0.17] as const;

/** Places on the grass then in the stands, from the first row to the last: x, height, z and the way they look. */
export function seat(n: number, side: number): { x: number; y: number; z: number; a: number } | null {
  const at = stageOf(side),
    cols = 15,
    rows = 19;
  if (n < cols * rows) {
    const row = Math.floor(n / cols),
      c = n % cols,
      off = (c % 2 ? -1 : 1) * Math.ceil(c / 2),
      x = at.x + STAGE.deep / 2 + 0.1 + row * 0.064,
      z = at.z + (off + (row % 2) * 0.5) * 0.063;
    return { x, y: 0.03, z, a: Math.atan2(at.x - x, at.z - z) };
  }
  // Then the stands, away from the back of the stage.
  const m = n - cols * rows,
    s = m < 700 ? berth(side, m, at.x + 0.5) : null;
  return s && { x: s.x, y: s.y, z: s.z, a: Math.atan2(at.x - s.x, at.z - s.z) };
}
/** Guests on both sides of the way out, in rows that look at the door. */
export function guest(n: number): { x: number; z: number } {
  const side = n % 2 ? -1 : 1,
    m = n >> 1,
    row = m % 3,
    col = Math.floor(m / 3);
  return { x: side * (0.075 + col * 0.066 + row * 0.02), z: 0.1 + row * 0.07 + col * 0.012 };
}

/** What one walks around: see hulls.ts. */
const SOLID = new Set<Prop>([
  ...(['stage', 'bar', 'drums', 'mast', 'table', 'pole', 'fence', 'grill', 'stall', 'fir', 'pumpkin', 'bale'] as const),
  ...(['bucket', 'cord'] as const),
]);
export class Fair {
  private m = {} as Record<Prop, T.InstancedMesh>;
  private n = {} as Record<Prop, number>;
  private rays: T.InstancedMesh;
  private lit = 0;
  /** Light of the stalls: brightens whatever is under it, people included, instead of laying a haze over them. */
  private warmth: T.InstancedMesh;
  private warm = 0;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private c = new T.Color();
  private seats = new Map<number, Seats>();
  t = 0;
  private sung = 0;
  /** Everybody drawn here: nobody else draws them. */
  readonly out = new Set<number>();
  /** Smoke of the grills, for the view: x, y, z, size, age. */
  puffs: [number, number, number, number, number][] = [];

  constructor(
    readonly v: View,
    mat: T.Material,
  ) {
    for (const k of NAMES) {
      const kit = new Kit();
      PROPS[k](kit);
      const i = new T.InstancedMesh(kit.build(), mat, CAPS[k]);
      i.count = 0;
      i.frustumCulled = false;
      i.castShadow = i.receiveShadow = ![
        'screen',
        'bar',
        'glow',
        'lamp',
        'petal',
        'carpet',
        'string',
        'bulbs',
        'sparks',
        'face',
        'blink',
      ].includes(k);
      i.userData.hard = SOLID.has(k);
      i.name = k;
      this.m[k] = i;
      this.n[k] = 0;
      v.scene.add(i);
    }
    // Beams of the stage: open cones that only add light.
    const cone = new T.CylinderGeometry(0.008, 0.13, 1, 28, 8, true);
    cone.translate(0, -0.5, 0);
    // They fade on their way: light has no edge.
    const P = cone.attributes.position,
      fade = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) fade.fill((1 + P.getY(i)) ** 1.4, i * 3, i * 3 + 3);
    cone.setAttribute('color', new T.BufferAttribute(fade, 3));
    this.rays = new T.InstancedMesh(
      cone,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.17,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        fog: false,
      }),
      24,
    );
    this.rays.count = 0;
    this.rays.frustumCulled = false;
    v.scene.add(this.rays);
    const disc = new T.RingGeometry(0, 0.52, 36, 8);
    disc.rotateX(-Math.PI / 2);
    const D = disc.attributes.position,
      soft = new Float32Array(D.count * 3);
    for (let i = 0; i < D.count; i++) {
      const r = Math.hypot(D.getX(i), D.getZ(i)) / 0.52;
      soft.fill((1 - r * r) ** 2, i * 3, i * 3 + 3);
    }
    disc.setAttribute('color', new T.BufferAttribute(soft, 3));
    this.warmth = new T.InstancedMesh(
      disc,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: T.CustomBlending,
        blendSrc: T.DstColorFactor,
        blendDst: T.OneFactor,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      }),
      60,
    );
    this.warmth.count = 0;
    this.warmth.frustumCulled = false;
    this.warmth.renderOrder = 3;
    v.scene.add(this.warmth);
  }
  put(k: Prop, x: number, y: number, z: number, a: number, size = 1, col?: string, tilt = 0, long = size, tall = size) {
    const m = this.m[k],
      i = this.n[k];
    if (i >= CAPS[k]) return;
    this.m4.compose(
      this.p.set(x, y, z),
      this.q.setFromEuler(this.e.set(tilt, a, 0, 'YXZ')),
      this.s.set(size, tall, long),
    );
    m.setMatrixAt(i, this.m4);
    if (col) m.setColorAt(i, this.c.set(col));
    this.n[k]++;
  }
  /**
   * Barriers across a closed street, facing `a`. Whoever was parked inside when it closed may still drive out: the stewards
   * push them against the kerbs for as long as it takes, and close behind.
   */
  gate(x: number, z: number, a: number) {
    const open = this.v.traffic.passing(x, z, a);
    for (const side of open ? [-0.4, 0.4] : [-0.19, 0, 0.19]) {
      const [X, Z] = [x + Math.cos(a) * side, z - Math.sin(a) * side];
      this.put('fence', X, this.v.yRoad(X, Z), Z, open ? a + Math.PI / 2 : a);
    }
  }
  /** A lamp above `x`, `z`, that people read a price by. */
  private lamp(x: number, y: number, z: number, big: number, force = 1) {
    const f = Math.max(0, uni.night.value - 0.1) * force;
    if (f < 0.02 || this.warm >= 60) return;
    this.m4.compose(this.p.set(x, y, z), this.q.identity(), this.s.setScalar(big));
    this.warmth.setMatrixAt(this.warm, this.m4);
    this.warmth.setColorAt(this.warm++, this.c.setRGB(1.35 * f, 0.98 * f, 0.55 * f));
  }
  /** Before the crowds are drawn: who is here, and not anywhere else. */
  gather() {
    this.out.clear();
    for (const g of S.wild.gatherings) for (const id of g.w) this.out.add(Math.abs(id));
    for (const s of S.wild.sights) for (const id of s.w) this.out.add(id);
    for (const s of S.wild.stars)
      if (s.b || S.wild.gatherings.some((g) => g.o === s.i && g.w.includes(s.i))) {
        for (const id of [s.i, ...s.g, ...s.l]) this.out.add(Math.abs(id));
      }
  }
  draw(wide: boolean, dt: number) {
    const v = this.v;
    for (const k of NAMES) this.n[k] = 0;
    this.lit = this.warm = 0;
    this.puffs = [];
    if (v.beat) this.t += dt * Math.min(2, v.beat);
    if (!wide)
      for (const s of S.wild.sights)
        if (Math.abs(s.x - v.target.x) + Math.abs(s.y - v.target.z) < v.zoom * 1.6 + 6) gape(this, s, this.t);
    const live = new Set<number>();
    for (const g of S.wild.gatherings) {
      const b = S.buildings.get(g.b),
        hours = (now() - g.at) / TICKS_PER_HOUR;
      // The stage is up in the afternoon; tables and flowers come out an hour before.
      if (!b || wide || hours < (g.k === 'concert' ? -6 : -1) || now() >= g.u) continue;
      live.add(g.i);
      // A closed street may be a few corners away from the building it belongs to.
      const m = g.way?.length ? g.way[g.way.length >> 1] : -1,
        [px, pz] = m < 0 ? [b.x + b.n / 2, b.y + b.n / 2] : [cx(m), cy(m)];
      if (Math.abs(px - v.target.x) + Math.abs(pz - v.target.z) > v.zoom * 1.6 + 6) continue;
      const s = this.seats.get(g.i) ?? new Seats();
      this.seats.set(g.i, s);
      const l = g.w.filter((id) => !S.trips.has(Math.abs(id)));
      s.fill(g.pair ? l.filter((id) => !g.pair!.includes(id)) : l);
      if (g.k === 'concert') this.concert(g, s, l, hours);
      else if (g.k === 'feast' && (g.way?.length ?? 0) > 1) this.feast(g, s, l);
      else if (g.k === 'street') this.street(g, s, l);
      else if (g.k === 'meet') this.meet(g, s, l, hours);
      else this.wedding(g, s, l, hours);
    }
    // Nothing planned: somebody recognised them at the door of a shop.
    for (const q of S.wild.stars) {
      const b = S.buildings.get(q.b);
      if (!b || wide || S.trips.has(q.i)) continue;
      const d = doorOf(b);
      if (Math.abs(d.x - v.target.x) + Math.abs(d.z - v.target.z) > v.zoom * 1.6 + 6) continue;
      const s = this.seats.get(-q.i) ?? new Seats(),
        l = q.l.filter((id) => !S.trips.has(Math.abs(id)));
      live.add(-q.i);
      this.seats.set(-q.i, s);
      s.fill(l);
      this.crowd(q, s, l, -1, false, b);
    }
    for (const id of [...this.seats.keys()]) if (!live.has(id)) this.seats.delete(id);
    for (const k of NAMES) {
      const m = this.m[k];
      m.count = this.n[k];
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.warmth.count = this.warm;
    if (this.warm) {
      this.warmth.instanceMatrix.needsUpdate = true;
      if (this.warmth.instanceColor) this.warmth.instanceColor.needsUpdate = true;
    }
    this.rays.count = this.lit;
    if (this.lit) {
      this.rays.instanceMatrix.needsUpdate = true;
      if (this.rays.instanceColor) this.rays.instanceColor.needsUpdate = true;
    }
  }
  /** From the axes of a building to the map. */
  private frame(b: { x: number; y: number; n: number }, a: number) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return (x: number, z: number) => ({ x: b.x + b.n / 2 + x * c + z * s, z: b.y + b.n / 2 - x * s + z * c });
  }
  private concert(g: GatheringDTO, seats: Seats, l: number[], hours: number) {
    const v = this.v,
      b = S.buildings.get(g.b)!,
      a = v.facing(b),
      at = this.frame(b, a),
      y = v.yBase(b.x, b.y, b.n) + 0.03,
      stage = stageOf(b.n),
      o = at(stage.x, stage.z),
      face = a + Math.PI / 2,
      // Along the stage, and towards the audience.
      on = (side: number, front: number) => at(stage.x + front, stage.z - side),
      plays = hours >= 0,
      beat = Math.floor(this.t * 2),
      song = Math.floor(this.t / 9);
    this.put('stage', o.x, y, o.z, face);
    const back = on(0, -STAGE.deep / 2 + 0.014);
    this.put('screen', back.x, y + 0.09, back.z, face, 1, plays ? '#1a1030' : '#2a3440');
    const kit = on(0.02, -0.06);
    this.put('drums', kit.x, y + STAGE.high, kit.z, face);
    for (const [i, side] of [0, -0.2, 0.2].entries()) {
      const p = on(side, 0.075 - (i ? 0.03 : 0));
      this.put('mast', p.x, y + STAGE.high, p.z, face);
    }
    if (plays) {
      const tint = LAMPS[song % LAMPS.length],
        next = LAMPS[(song + 2) % LAMPS.length];
      this.put('glow', o.x, y + STAGE.high, o.z, face, 1, tint);
      for (let i = 0; i < 16; i++) {
        const p = on((i / 15 - 0.5) * 0.57, -STAGE.deep / 2 + 0.018),
          // A wave under a pulse: loud in the middle, quiet at both ends.
          h = 0.03 + 0.2 * Math.abs(Math.sin(this.t * 5 + i * 1.7) * Math.sin(this.t * 1.3 + i * 0.4));
        this.put('bar', p.x, y + 0.1, p.z, face, 1, i % 3 ? tint : next, 0, 1, h);
      }
      for (let i = 0; i < 8; i++) {
        const side = (i / 7 - 0.5) * STAGE.wide * 0.86,
          p = on(side, STAGE.deep / 2 - 0.006),
          col = LAMPS[(i + song + (beat >> 2)) % LAMPS.length];
        this.put('lamp', p.x, y + 0.377, p.z, face, 1, col);
        if (uni.night.value > 0.25 && this.lit < 24) {
          this.q.setFromEuler(
            this.e.set(-0.9 + Math.sin(this.t * 0.9 + i) * 0.22, face, Math.sin(this.t * 0.7 + i * 1.3) * 0.35, 'YXZ'),
          );
          this.m4.compose(this.p.set(p.x, y + 0.377, p.z), this.q, this.s.set(1, 0.95, 1));
          this.rays.setMatrixAt(this.lit, this.m4);
          this.rays.setColorAt(this.lit++, this.c.set(col));
        }
      }
      // Singer, guitar, bass, drums. They come from out of town, and dress for it.
      const band: [number, number, Deed, string | null][] = [
        [0, 0.055, 'speak', null],
        [-0.2, 0.03, 'strum', '#c8452f'],
        [0.2, 0.03, 'strum', '#e2b13c'],
        [0.02, -0.098, 'sit', null],
      ];
      band.forEach(([side, front, act, col], i) => {
        const p = on(side + (i === 0 ? Math.sin(this.t * 0.5) * 0.04 : 0), front),
          turn = face + (i && i < 3 ? side * -0.8 : 0),
          h = y + STAGE.high;
        v.guest(9.2e6 + g.i * 8 + i, ROCK[i], p.x, h, p.z, turn, act);
        if (col)
          this.put('guitar', p.x + Math.sin(turn) * 0.0165, h + 0.071, p.z + Math.cos(turn) * 0.0165, turn, 1, col);
      });
      if (this.t > this.sung) {
        this.sung = this.t + 4;
        fire('noise', [
          { k: 'band', x: o.x, y: o.z, r: song },
          { k: 'answer', x: o.x, y: o.z, r: 0.75 },
        ]);
      }
    }
    for (const id of l) {
      const q = seat(seats.at(id), b.n);
      if (!q) continue;
      const p = at(q.x + (hash(id) - 0.5) * 0.02, q.z + (hash(id * 3.1) - 0.5) * 0.02),
        r = hash(id * 5.3 + song);
      v.walker(
        Math.abs(id),
        p.x,
        y - 0.03 + q.y,
        p.z,
        a + q.a + (plays ? 0 : (r - 0.5) * 1.6),
        plays ? (r < 0.68 ? 'cheer' : r < 0.84 ? 'hear' : 'phone') : r < 0.6 ? 'talk' : 'idle',
      );
    }
  }
  private street(g: GatheringDTO, seats: Seats, l: number[]) {
    const v = this.v,
      way = g.way ?? [],
      N = way.length - 1;
    if (N < 1) return;
    const at = (s: number, side: number) => {
        const p = alongWay(way, s);
        return { x: p.x + Math.cos(p.a) * side, z: p.y - Math.sin(p.a) * side, a: p.a };
      },
      tables = Math.floor((N - 0.1) / 0.24);
    for (let i = 0; i <= tables; i++) {
      const p = at(0.05 + (i * (N - 0.1)) / Math.max(1, tables), 0);
      this.put(
        'table',
        p.x,
        v.yRoad(p.x, p.z),
        p.z,
        p.a,
        1,
        ['#ffffff', '#f6e3dd', '#e3edf4', '#f4eed6'][(i + g.i) % 4],
      );
    }
    for (let i = 0; i <= N; i++) {
      const p = at(i, 0),
        y = v.yRoad(p.x, p.z);
      this.put('bunting', p.x, y + 0.3, p.z, p.a, 0.94);
      for (const s of [-1, 1]) {
        const q = at(i, s * 0.468);
        this.put('pole', q.x, y, q.z, p.a);
      }
    }
    for (const [s, turn] of [
      [-0.42, Math.PI],
      [N + 0.42, 0],
    ]) {
      const p = alongWay(way, s < 0 ? 0 : N),
        d = s < 0 ? s : s - N;
      this.gate(p.x + Math.sin(p.a) * d, p.y + Math.cos(p.a) * d, p.a + turn);
    }
    const cook = at(N * 0.5 + 0.16, 0.27),
      cy = v.yRoad(cook.x, cook.z);
    this.put('grill', cook.x, cy, cook.z, cook.a + Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const f = (this.t * 0.2 + i * 0.2) % 1;
      this.puffs.push([cook.x + f * 0.05, cy + 0.07 + f * 0.24, cook.z + f * 0.03, 0.03 + f * 0.09, f]);
    }
    const kids = l.filter((id) => id < 0);
    let n = 0;
    for (const id of l) {
      if (id < 0) continue;
      const k = n++,
        r = hash(id * 4.1 + Math.floor(this.t / 8));
      if (k === 0) {
        const p = at(N * 0.5 + 0.16, 0.33);
        v.walker(id, p.x, v.yRoad(p.x, p.z) - 0.012, p.z, cook.a - Math.PI / 2, 'work');
        continue;
      }
      const m = seats.at(id),
        // Four at each table first, the others stand and talk behind.
        sits = m < (tables + 1) * 4,
        i = sits ? m >> 2 : Math.floor(hash(id * 1.9) * (tables + 1)),
        side = m % 2 ? 1 : -1,
        s = 0.05 + (i * (N - 0.1)) / Math.max(1, tables),
        p = sits
          ? at(s + ((m >> 1) % 2 ? 0.04 : -0.04), side * 0.062)
          : at(s + (hash(id * 7.7) - 0.5) * 0.2, side * (0.17 + hash(id * 2.3) * 0.11));
      v.walker(
        id,
        p.x,
        v.yRoad(p.x, p.z) - 0.012,
        p.z,
        p.a - side * (Math.PI / 2) + (sits ? 0 : (hash(id) - 0.5) * 2),
        sits ? 'sit' : r < 0.55 ? 'talk' : r < 0.8 ? 'idle' : 'cheer',
      );
    }
    // The children have no time to sit: they run after a ball, all around the tables.
    kids.forEach((id, i) => {
      const lap = 2 * N + 1.0,
        f = (this.t * 0.16 + i * 0.11 + hash(id) * 0.06) % lap,
        out = f < N,
        turn = f >= N && f < N + 0.5,
        s = out ? f : turn ? N : f < 2 * N + 0.5 ? 2 * N + 0.5 - f : 0,
        side = out ? 0.3 : turn ? 0.3 - (f - N) * 1.2 : f < 2 * N + 0.5 ? -0.3 : -0.3 + (f - 2 * N - 0.5) * 1.2,
        p = at(s, side),
        a = p.a + (out ? 0 : turn ? -Math.PI / 2 : f < 2 * N + 0.5 ? Math.PI : Math.PI / 2),
        y = v.yRoad(p.x, p.z);
      v.kid(-id, p.x, y - 0.012, p.z, a, 'run');
      if (i % 4 === 0) {
        const up = Math.abs(Math.sin(this.t * 4 + i));
        this.put('ball', p.x + Math.sin(a) * 0.06, y + 0.009 + up * 0.012, p.z + Math.cos(a) * 0.06, this.t * 5);
      }
    });
    if (this.t > this.sung) {
      this.sung = this.t + 6;
      const p = at(N / 2, 0);
      if (l.length > 6) fire('noise', [{ k: 'answer', x: p.x, y: p.z, r: 0.6 }]);
    }
  }
  /**
   * A feast of the calendar in front of the town hall: stalls along both kerbs, the fir or the band in the middle, people
   * who queue, talk and dance where there is room for them. Everybody has a place of their own, clear of the furniture.
   */
  private feast(g: GatheringDTO, seats: Seats, l: number[]) {
    const v = this.v,
      way = g.way!,
      N = way.length - 1,
      key = g.f ?? 'town',
      f = FEASTS[key],
      hot = now() >= g.at,
      late = (now() - g.at) / TICKS_PER_HOUR,
      // After two hours a town that feels betrayed stops singing.
      upset = g.z === 2 && late >= 2,
      flat = !!g.z,
      at = (s: number, side: number) => {
        const p = alongWay(way, s),
          d = s < 0 ? s : s > N ? s - N : 0;
        return {
          x: p.x + Math.cos(p.a) * side + Math.sin(p.a) * d,
          z: p.y - Math.sin(p.a) * side + Math.cos(p.a) * d,
          a: p.a,
        };
      },
      put = (k: Prop, s: number, side: number, turn = 0, up = 0, size = 1, col?: string, tilt = 0) => {
        const p = at(s, side);
        this.put(k, p.x, v.yRoad(p.x, p.z) + up, p.z, p.a + turn, size, col, tilt);
        return p;
      },
      mid = N / 2,
      band = key === 'music' || key === 'summer' || key === 'town' || key === 'carnival' || key === 'year',
      // Room kept free around what stands in the middle.
      wide = key === 'noel' ? 0.3 : band ? 0.24 : 0;
    for (let i = 0; i <= N; i++) {
      const y = 0.3;
      put('string', i, 0, 0, y, 0.94);
      (['pennantA', 'pennantB', 'pennantC'] as const).forEach((k, j) => {
        put(k, i, 0, 0, y, 0.94, f.hues[j]);
      });
      if (uni.night.value > 0.12) put('bulbs', i, 0, 0, y, 0.94);
      for (const s of [-1, 1]) put('pole', i, s * 0.468);
    }
    for (const [s, turn] of [
      [-0.42, Math.PI],
      [N + 0.42, 0],
    ]) {
      const p = at(s, 0);
      this.gate(p.x, p.z, p.a + turn);
    }
    // Stalls back to the kerb, their counters towards the middle of the street.
    const n = Math.max(1, Math.floor((N + 0.55) / 0.3)),
      stalls: [number, number][] = [];
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) stalls.push([-0.27 + ((i + 0.5) * (N + 0.54)) / n, side]);
    stalls.forEach(([s, side], i) => {
      const turn = side < 0 ? Math.PI / 2 : -Math.PI / 2,
        over = upset && hash(g.i + i * 3.3) < 0.4;
      // Pushed over, it lies on its counter.
      const p = put('stall', s, side * 0.32, turn, over ? 0.045 : 0, 1, undefined, over ? 1.45 : 0);
      put(
        'awning',
        s,
        side * 0.32,
        turn,
        over ? 0.045 : 0,
        1,
        f.hues[(i + (i >> 1)) % 2 && key !== 'year' ? 1 : 0],
        over ? 1.45 : 0,
      );
      if (over) return;
      put('goods', s, side * 0.32, turn);
      const under = at(s, side * 0.23);
      this.lamp(under.x, v.yRoad(p.x, p.z) + 0.2, under.z, 1);
      if (i % 3 === 0 && hot)
        for (let j = 0; j < 3; j++) {
          const q = (this.t * 0.22 + j / 3 + i * 0.13) % 1;
          this.puffs.push([
            p.x + q * 0.03,
            v.yRoad(p.x, p.z) + 0.09 + q * 0.15,
            p.z,
            0.015 + q * 0.045,
            0.45 + q * 0.55,
          ]);
        }
      // What belongs to this feast and to no other.
      const beside = s + 0.125;
      if (i < stalls.length - 2 || n * 0.3 < N)
        if (key === 'halloween') {
          put('pumpkin', beside, side * 0.27, turn + (hash(i) - 0.5));
          put('face', beside, side * 0.27, turn + (hash(i) - 0.5));
        } else if (key === 'harvest') {
          put(i % 2 ? 'bale' : 'pumpkin', beside, side * 0.3, turn + 0.2, 0, i % 2 ? 0.8 : 1.3);
        } else if (key === 'flowers' || key === 'summer')
          put('bucket', beside, side * 0.275, 0, 0, 1, ['#ef9db0', '#f7e08a', '#fdf6f0', '#d9536f', '#b08ad0'][i % 5]);
    });
    if (key === 'noel') {
      put('fir', mid, 0);
      const tree = put('sparks', mid, 0);
      this.lamp(tree.x, v.yRoad(tree.x, tree.z) + 0.9, tree.z, 1.5, 0.8);
      for (let i = 0; i < 9; i++)
        put(
          'gift',
          mid + Math.cos(i * 0.7) * 0.15,
          Math.sin(i * 0.7) * 0.15,
          i * 1.3,
          0,
          0.8 + hash(i) * 0.6,
          f.hues[i % 2],
        );
    } else if (key === 'halloween')
      for (let i = 0; i < 7; i++) {
        put('pumpkin', mid + (i - 3) * 0.042, 0, Math.PI / 2, 0, 0.9 + (i % 3) * 0.25);
        put('face', mid + (i - 3) * 0.042, 0, Math.PI / 2, 0, 0.9 + (i % 3) * 0.25);
      }
    if (band && hot && !upset) {
      // The players stand in a ring that opens on both ends of the street.
      const deeds: [number, number, Deed, string | null][] = [
        [0.1, 0, 'speak', null],
        [0, -0.09, 'strum', '#c8452f'],
        [0, 0.09, 'strum', '#e2b13c'],
        [-0.13, 0, 'sit', null],
      ];
      put('drums', mid - 0.09, 0);
      put('mast', mid + 0.125, 0);
      deeds.forEach(([s, side, act, col], i) => {
        const p = at(mid + s, side),
          y = v.yRoad(p.x, p.z) - 0.004;
        v.guest(9.4e6 + g.i * 8 + i, ROCK[i], p.x, y, p.z, p.a, act);
        if (col) this.put('guitar', p.x + Math.sin(p.a) * 0.0165, y + 0.071, p.z + Math.cos(p.a) * 0.0165, p.a, 1, col);
      });
      if (this.t > this.sung) {
        this.sung = this.t + 4;
        const p = at(mid, 0);
        fire('noise', [
          { k: 'band', x: p.x, y: p.z, r: Math.floor(this.t / 9) },
          { k: 'answer', x: p.x, y: p.z, r: 0.5 },
        ]);
      }
    }
    // Places: two in front of each counter first, then rows in the middle, never on top of the fir or the band.
    const spots: [number, number, number][] = [];
    stalls.forEach(([s, side], i) => {
      if (upset && hash(g.i + i * 3.3) < 0.4) return;
      spots.push([s, side * 0.327, side < 0 ? Math.PI / 2 : -Math.PI / 2]);
      for (const d of [-0.035, 0.035]) spots.push([s + d, side * 0.205, side < 0 ? -Math.PI / 2 : Math.PI / 2]);
    });
    const counter = spots.length;
    for (let s = -0.3; s <= N + 0.3; s += 0.06)
      for (const c of [0, -1, 1, -2, 2, -3, 3]) {
        const side = c * 0.05 + (Math.round(s / 0.06) % 2) * 0.012;
        if (wide && Math.hypot(s - mid, side * 1.3) < wide) continue;
        if (key === 'halloween' && Math.abs(s - mid) < 0.2 && Math.abs(side) < 0.05) continue;
        spots.push([s, side, wide ? Math.atan2(-side, mid - s) : NaN]);
      }
    // Nearest to the middle first: a small crowd stays together.
    const open = spots.splice(counter).sort((a, b) => Math.abs(a[0] - mid) - Math.abs(b[0] - mid));
    for (const id of l) {
      const m = seats.at(id),
        q = m < counter ? spots[m] : open[m - counter];
      if (!q) continue;
      const real = Math.abs(id),
        r = hash(id * 4.1 + Math.floor(this.t / 9 + hash(id))),
        keeper = m < counter && m % 3 === 0,
        p = at(
          q[0] + (m < counter ? 0 : (hash(real) - 0.5) * 0.022),
          q[1] + (m < counter ? 0 : (hash(real * 1.7) - 0.5) * 0.018),
        ),
        y = v.yRoad(p.x, p.z) - 0.012,
        a = p.a + (Number.isNaN(q[2]) ? hash(real * 3.1) * 6.28 : q[2] + (hash(real * 3.1) - 0.5) * 0.7),
        act: Deed = keeper
          ? 'work'
          : m < counter
            ? r < 0.6
              ? 'talk'
              : 'idle'
            : upset
              ? r < 0.35
                ? 'boo'
                : r < 0.6
                  ? 'hurl'
                  : 'phone'
              : flat
                ? r < 0.5
                  ? 'talk'
                  : 'idle'
                : band && hot
                  ? r < 0.5
                    ? 'cheer'
                    : r < 0.7
                      ? 'hear'
                      : 'talk'
                  : r < 0.6
                    ? 'talk'
                    : r < 0.75
                      ? 'phone'
                      : 'idle';
      if (id < 0) v.kid(real, p.x, y, p.z, a, act === 'hurl' || act === 'boo' ? 'idle' : act);
      else v.walker(real, p.x, y, p.z, a, act);
      const hat: Prop | null =
          key === 'halloween' && (id < 0 || hash(real * 5) < 0.2)
            ? 'witch'
            : key === 'noel' && (keeper || hash(real * 5) < 0.22)
              ? 'santa'
              : (key === 'carnival' || key === 'year') && hash(real * 5) < 0.4
                ? 'cone'
                : null,
        head = hat && v.crown(real);
      if (hat && head)
        this.put(hat, head.x, head.y, head.z, a, head.size, hat === 'cone' ? f.hues[real % 3] : undefined);
    }
    if ((key === 'carnival' || key === 'year' || key === 'town') && hot && !flat)
      for (let i = 0; i < 260; i++) {
        const q = (this.t * 0.13 + hash(i * 1.3)) % 1,
          p = at(hash(i * 7.1) * N, (hash(i * 3.3) - 0.5) * 0.6 + Math.sin(this.t * 1.5 + i) * 0.015);
        this.put(
          'petal',
          p.x,
          v.yRoad(p.x, p.z) + 0.002 + Math.max(0, 1 - q * 1.2) * 0.34,
          p.z,
          i + this.t * 2,
          0.8,
          f.hues[i % 3],
          q < 0.83 ? this.t * 3 + i : 0,
        );
      }
  }
  private crowd(q: StarDTO, s: Seats, l: number[], hours: number, gala: boolean, b: BuildingDTO) {
    const v = this.v,
      base = v.yBase(b.x, b.y, b.n) + 0.01,
      d = doorOf(b),
      [sin, cos] = [Math.sin(d.a), Math.cos(d.a)],
      inside = b.type === 'cinema',
      // Steps between the plot and the street: people stand below them.
      drop = base - 0.01 - v.yRoad(d.x + sin * 0.13, d.z + cos * 0.13),
      steps = drop > 0.02 ? Math.min(0.1, Math.ceil(drop / 0.0125) * 0.02) : 0;
    idol(
      this,
      {
        id: q.i,
        guards: q.g.filter((id) => !S.trips.has(id)),
        l,
        seat: (id) => s.at(id),
        hours,
        gala,
        where: inside ? FORECOURT : kerbside(hours >= 0, steps),
      },
      inside ? { x: b.x + b.n / 2, z: b.y + b.n / 2, a: d.a } : d,
      (p) =>
        (p.x - d.x) * sin + (p.z - d.z) * cos > 0.045
          ? v.yRoad(p.x, p.z) - 0.012
          : Math.max(v.yRoad(p.x, p.z), base) - 0.01,
    );
  }
  private meet(g: GatheringDTO, s: Seats, l: number[], hours: number) {
    const b = S.buildings.get(g.b),
      q = S.wild.stars.find((o) => o.i === g.o);
    if (!b || !q) return;
    s.fill(l.filter((id) => id !== q.i && !q.g.includes(id)));
    // Until the star is there, people look at the door.
    if (l.includes(q.i)) this.crowd(q, s, l, Math.max(0, hours), q.a === 'film', b);
    else this.wedding(g, s, l, -1);
  }
  private wedding(g: GatheringDTO, seats: Seats, l: number[], hours: number) {
    const v = this.v,
      b = S.buildings.get(g.b)!,
      d = doorOf(b),
      [sin, cos] = [Math.sin(d.a), Math.cos(d.a)],
      at = (x: number, z: number) => ({ x: d.x + sin * z + cos * x, z: d.z + cos * z - sin * x }),
      ground = (p: { x: number; z: number }) => Math.max(v.yRoad(p.x, p.z), v.yBase(b.x, b.y, b.n) + 0.01) - 0.01,
      open = hours > DOORS,
      // Out of the door, down the carpet, a kiss at the end.
      walk = Math.max(0, Math.min(1, (hours - DOORS) / 0.35));
    const a = at(0, 0.055),
      c = at(0, 0.17);
    if (g.k === 'wedding') this.put('arch', a.x, ground(a), a.z, d.a);
    this.put('carpet', c.x, ground(c) + 0.008, c.z, d.a, 1, undefined, 0, 0.26);
    for (const id of l) {
      if (g.pair?.includes(id)) continue;
      const q = guest(seats.at(id)),
        p = at(q.x, q.z),
        r = hash(id * 3.7 + Math.floor(this.t / 6)),
        // They look at the door, then at whoever comes out of it.
        look = Math.atan2(-q.x, (open ? 0.06 + walk * 0.2 : 0) - q.z),
        young = id < 0,
        act: Deed = open ? (r < 0.8 ? 'cheer' : 'hear') : r < 0.55 ? 'talk' : 'idle';
      if (young) v.kid(-id, p.x, ground(p), p.z, d.a + look, act);
      else v.walker(id, p.x, ground(p), p.z, d.a + look, act);
    }
    if (!open || !g.pair) return;
    g.pair.forEach((id, i) => {
      const side = i ? 0.027 : -0.027,
        p = at(side, 0.02 + walk * 0.23),
        moves = walk < 1 && v.beat > 0,
        y = ground(p) + 0.003,
        own = v.clothes(id),
        look: Dress = own.woman
          ? { ...own, kind: 'woman', top: WHITE, low: WHITE, cut: 'plain', hat: 'none', body: '01' }
          : { ...own, kind: 'suit', top: DARK, low: DARK, cut: 'plain', hat: 'none' };
      v.guest(id, look, p.x, y, p.z, d.a + (moves ? 0 : i ? -0.7 : 0.7), moves ? 'stroll' : 'talk');
      if (own.woman) this.put('gown', p.x, y, p.z, d.a + (moves ? 0 : i ? -0.7 : 0.7));
      if (own.woman || (i === 1 && !v.clothes(g.pair![0]).woman))
        this.put('bouquet', p.x + sin * 0.02, y + 0.072, p.z + cos * 0.02, d.a);
    });
    for (let i = 0; i < 150; i++) {
      const f = (this.t * 0.24 + hash(i * 1.3)) % 1,
        q = at((hash(i * 7.1) - 0.5) * 0.3 + Math.sin(this.t * 2 + i) * 0.012, 0.03 + hash(i * 3.3) * 0.32),
        y = ground(q);
      this.put(
        'petal',
        q.x,
        y + 0.01 + Math.max(0, Math.sin(Math.PI * Math.min(1, f * 1.15))) * (0.1 + hash(i) * 0.1),
        q.z,
        i + this.t * (1 + hash(i * 9)),
        1,
        ['#ffffff', '#f7c6cf', '#ef9db0'][i % 3],
        f < 0.87 ? this.t * 3 + i : 0,
      );
    }
    if (this.t > this.sung) {
      this.sung = this.t + 5;
      fire('noise', [{ k: 'answer', x: d.x, y: d.z, r: 0.85 }]);
    }
  }
}
const musician = (woman: boolean, top: Dress['top'], low: Dress['low'], hat: Dress['hat']): Dress => ({
  kind: woman ? 'woman' : 'man',
  woman,
  top,
  low,
  cut: 'plain',
  hat,
  grey: 0,
  skin: 1,
  tall: 1,
  wide: 1,
});
const ROCK: Dress[] = [
  musician(true, [0.96, 0.6, 0.42], [0.6, 0.06, 0.14], 'none'),
  musician(false, [0.6, 0.05, 0.14], [0.6, 0.35, 0.3], 'none'),
  musician(false, [0.1, 0.1, 0.8], [0.6, 0.06, 0.16], 'beanie'),
  musician(false, [0.55, 0.4, 0.3], [0.6, 0.06, 0.2], 'cap'),
];
