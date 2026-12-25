/** What foresters, gardeners, anglers and wardens work with. One metre is 0.0714 of a cell. */
import * as T from 'three';
import { Kit } from './models.ts';

const STEEL = '#8d999f',
  DARK = '#23272b',
  BARK = '#6f5740',
  CUT = '#dcb986',
  GREEN = '#3f7a45',
  ORANGE = '#e2702c';
/** A rod between two points. */
function rod(k: Kit, a: [number, number, number], b: [number, number, number], r: number, c: string, seg = 5) {
  const A = new T.Vector3(...a),
    d = new T.Vector3(...b).sub(A),
    g = new T.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  k.add(g, c);
}
/** A wheel standing across x. */
function wheel(k: Kit, x: number, y: number, z: number, r: number, w: number, hub = '#c9a53a') {
  for (const [q, l, c] of [
    [r, w, DARK],
    [r * 0.55, w + 0.004, hub],
    [r * 0.2, w + 0.008, STEEL],
  ] as const) {
    const g = new T.CylinderGeometry(q, q, l, q === r ? 14 : 8);
    g.rotateZ(Math.PI / 2);
    g.translate(x, y, z);
    k.add(g, c);
  }
}
/** Logs lying side by side along z, `n` at the base. */
function logs(k: Kit, y: number, z: number, l: number, n: number, rows: number, r: number) {
  let m = 0;
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < n - (row % 2); i++, m++) {
      const g = new T.CylinderGeometry(r * (0.88 + ((m * 5) % 4) * 0.05), r, l, 7);
      g.rotateX(Math.PI / 2);
      g.translate((i - (n - 1 - (row % 2)) / 2) * r * 2, y + r + row * r * 1.74, z + (((m * 11) % 5) - 2) * 0.006);
      k.add(g, m % 3 ? BARK : '#80664b');
      for (const s of [-1, 1]) {
        const e = new T.CylinderGeometry(r * 0.84, r * 0.84, 0.002, 7);
        e.rotateX(Math.PI / 2);
        e.translate(
          (i - (n - 1 - (row % 2)) / 2) * r * 2,
          y + r + row * r * 1.74,
          z + (((m * 11) % 5) - 2) * 0.006 + (s * l) / 2,
        );
        k.add(e, CUT);
      }
    }
}
const MODELS = {
  /** Chainsaw, held in both hands in front of the body. */
  saw(k: Kit) {
    k.box(0, 0.062, 0.03, 0.017, 0.015, 0.026, ORANGE)
      .box(0, 0.076, 0.026, 0.004, 0.007, 0.022, DARK)
      .box(0, 0.066, 0.066, 0.003, 0.009, 0.05, STEEL)
      .box(0, 0.0645, 0.066, 0.0045, 0.002, 0.052, DARK);
  },
  /** A trunk without its branches, lying along z from its foot at the origin, one long. */
  bole(k: Kit) {
    const g = new T.CylinderGeometry(0.026, 0.04, 1, 8);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0.036, 0.5);
    k.add(g, BARK);
    const e = new T.CylinderGeometry(0.036, 0.036, 0.004, 8);
    e.rotateX(Math.PI / 2);
    e.translate(0, 0.036, -0.001);
    k.add(e, CUT);
    for (let i = 0; i < 5; i++)
      rod(k, [0, 0.05, 0.4 + i * 0.11], [i % 2 ? 0.03 : -0.03, 0.074, 0.42 + i * 0.11], 0.005, BARK, 4);
  },
  /** Forwarder: cab, crane and bunk on eight large wheels. */
  forwarder(k: Kit) {
    for (const s of [-1, 1]) for (const z of [0.24, 0.135, -0.1, -0.21]) wheel(k, s * 0.082, 0.045, z, 0.045, 0.045);
    k.box(0, 0.05, 0.19, 0.105, 0.035, 0.24, GREEN)
      .box(0, 0.085, 0.27, 0.1, 0.045, 0.09, GREEN)
      .box(0, 0.09, 0.262, 0.104, 0.012, 0.06, '#e8c33a')
      .box(0, 0.085, 0.155, 0.098, 0.1, 0.095, '#22313d', 0.12)
      .box(0, 0.184, 0.155, 0.108, 0.012, 0.105, GREEN)
      .box(0, 0.196, 0.2, 0.07, 0.01, 0.012, '#fff3c4', 0.6)
      .box(0, 0.05, -0.14, 0.06, 0.02, 0.38, DARK)
      .box(0, 0.07, -0.33, 0.12, 0.01, 0.012, '#d13b2e', 0.4);
    // Stakes of the bunk and the grille behind the cab.
    for (const z of [-0.02, -0.15, -0.29]) {
      k.box(0, 0.066, z, 0.17, 0.012, 0.016, DARK);
      for (const s of [-1, 1]) k.box(s * 0.082, 0.07, z, 0.01, 0.13, 0.012, '#e8c33a');
    }
    for (let i = 0; i < 6; i++) k.box(-0.07 + i * 0.028, 0.07, 0.06, 0.005, 0.14, 0.006, DARK);
    // Folded crane.
    k.cyl(0, 0.08, 0.075, 0.016, 0.014, 0.12, GREEN, 8);
    rod(k, [0, 0.2, 0.075], [0, 0.3, -0.06], 0.01, GREEN);
    rod(k, [0, 0.3, -0.06], [0, 0.235, -0.2], 0.008, GREEN);
    rod(k, [0, 0.235, -0.2], [0, 0.2, -0.2], 0.004, DARK);
    k.box(0, 0.165, -0.2, 0.034, 0.035, 0.014, ORANGE);
  },
  /** What it carries. */
  cargo(k: Kit) {
    logs(k, 0.08, -0.155, 0.34, 4, 3, 0.018);
  },
  /** Ride-on mower with its deck and its grass box; the driver is drawn on the seat. */
  mower(k: Kit) {
    for (const s of [-1, 1]) {
      wheel(k, s * 0.036, 0.013, 0.046, 0.013, 0.012, '#e8e3d6');
      wheel(k, s * 0.038, 0.02, -0.03, 0.02, 0.018, '#e8e3d6');
    }
    k.box(0, 0.007, 0.008, 0.098, 0.01, 0.052, '#b8501d')
      .box(0, 0.018, 0.048, 0.046, 0.026, 0.05, ORANGE)
      .box(0, 0.044, 0.044, 0.04, 0.004, 0.04, '#f08a46')
      .box(0, 0.022, 0.0735, 0.038, 0.012, 0.003, '#fff3c4', 0.4)
      .box(0, 0.018, -0.014, 0.05, 0.012, 0.075, ORANGE)
      .box(0, 0.03, -0.024, 0.032, 0.007, 0.03, DARK)
      .box(0, 0.036, -0.04, 0.032, 0.028, 0.006, DARK)
      .box(0, 0.012, -0.078, 0.062, 0.042, 0.05, '#39424a');
    rod(k, [0, 0.036, 0.024], [0, 0.056, 0.012], 0.002, DARK);
    const g = new T.TorusGeometry(0.0125, 0.002, 4, 10);
    g.rotateX(-1.1);
    g.translate(0, 0.057, 0.011);
    k.add(g, DARK);
  },
  /** Lorry with a platform raised to the crown of a street tree. */
  nacelle(k: Kit) {
    for (const s of [-1, 1]) for (const z of [0.13, -0.12]) wheel(k, s * 0.066, 0.03, z, 0.03, 0.022, STEEL);
    k.box(0, 0.035, 0, 0.12, 0.022, 0.42, '#59636a')
      .box(0, 0.05, 0.155, 0.135, 0.075, 0.1, '#f4f6f4')
      .box(0, 0.09, 0.16, 0.137, 0.04, 0.075, '#22313d', 0.1)
      .box(0, 0.125, 0.15, 0.137, 0.012, 0.09, '#f4f6f4')
      .box(0, 0.137, 0.15, 0.05, 0.012, 0.016, '#ffa726', 0.8)
      .box(0, 0.057, -0.07, 0.13, 0.03, 0.26, '#f4f6f4')
      .box(0, 0.06, -0.07, 0.1325, 0.012, 0.262, GREEN);
    for (const s of [-1, 1])
      for (const z of [0.07, -0.19])
        k.box(s * 0.095, 0.03, z, 0.06, 0.008, 0.014, '#e8c33a').box(s * 0.12, 0, z, 0.02, 0.034, 0.02, DARK);
    k.cyl(0, 0.087, -0.09, 0.03, 0.026, 0.03, '#e8c33a', 10);
    rod(k, [0, 0.11, -0.09], [0, 0.34, -0.17], 0.013, '#f4f6f4', 6);
    rod(k, [0, 0.34, -0.17], [0.2, 0.43, 0.0], 0.0095, '#f4f6f4', 6);
    for (const [y, h] of [
      [0.42, 0.008],
      [0.47, 0.005],
      [0.5, 0.005],
    ])
      k.box(0.235, y, 0.035, 0.075, h, 0.06, y > 0.45 ? '#e8c33a' : '#59636a');
    for (const a of [-1, 1])
      for (const b of [-1, 1]) k.box(0.235 + a * 0.035, 0.42, 0.035 + b * 0.028, 0.004, 0.085, 0.004, '#e8c33a');
  },
  /** Held in front: hedge trimmer, rake, spade, scythe-like pole. */
  trimmer(k: Kit) {
    k.box(0.01, 0.068, 0.034, 0.016, 0.014, 0.024, ORANGE).box(0.01, 0.073, 0.082, 0.007, 0.003, 0.075, STEEL);
  },
  rake(k: Kit) {
    rod(k, [0.014, 0.1, 0.02], [0.01, 0.006, 0.11], 0.0022, '#b98d55');
    for (let i = 0; i < 7; i++) rod(k, [0.01, 0.012, 0.105], [0.01 + (i - 3) * 0.008, 0.002, 0.132], 0.0009, GREEN, 3);
  },
  spade(k: Kit) {
    rod(k, [0.012, 0.1, 0.03], [0.012, 0.022, 0.05], 0.0024, '#b98d55');
    k.box(0.012, 0, 0.052, 0.016, 0.026, 0.003, STEEL).box(0.012, 0.099, 0.029, 0.014, 0.004, 0.004, '#8a6a40');
  },
  /** A heap of leaves and the barrow that takes them away. */
  leaves(k: Kit) {
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 34) * 0.085,
        g = new T.TetrahedronGeometry(0.013 + (i % 3) * 0.003, 0);
      g.rotateX(i);
      g.scale(1, 0.55, 1);
      g.translate(Math.sin(a) * r, 0.006 + (0.085 - r) * 0.42, Math.cos(a) * r);
      k.add(g, ['#b8672c', '#cf9434', '#9c4f27', '#d8b04a'][i % 4]);
    }
    const X = 0.17;
    k.box(X, 0.026, 0, 0.05, 0.006, 0.075, GREEN);
    for (const [x, z, w, d] of [
      [-0.026, 0, 0.005, 0.08],
      [0.026, 0, 0.005, 0.08],
      [0, 0.04, 0.054, 0.005],
      [0, -0.04, 0.054, 0.005],
    ])
      k.box(X + x, 0.028, z, w, 0.03, d, GREEN);
    k.box(X, 0.045, 0, 0.044, 0.014, 0.068, '#b8672c');
    wheel(k, X, 0.014, 0.05, 0.014, 0.008, STEEL);
    for (const s of [-1, 1]) {
      rod(k, [X + s * 0.018, 0.028, 0.02], [X + s * 0.024, 0.046, -0.1], 0.002, STEEL);
      k.box(X + s * 0.018, 0, -0.03, 0.004, 0.028, 0.004, STEEL);
    }
  },
  /** Trays of flowers and young trees waiting to be planted. */
  tray(k: Kit) {
    for (let t = 0; t < 3; t++) {
      k.box(t * 0.062, 0, 0, 0.055, 0.01, 0.075, DARK);
      for (let i = 0; i < 6; i++) {
        const x = t * 0.062 + ((i % 2) - 0.5) * 0.026,
          z = (((i / 2) | 0) - 1) * 0.024;
        k.box(x, 0.01, z, 0.004, 0.012, 0.004, '#5d8a40');
        const g = new T.IcosahedronGeometry(0.0095, 0);
        g.translate(x, 0.026, z);
        k.add(g, ['#e04a3f', '#f2c230', '#e67fa6'][t]);
      }
    }
  },
  sapling(k: Kit) {
    k.cyl(0, 0, 0, 0.004, 0.0025, 0.12, '#7a6046', 5).cyl(0.016, 0, 0, 0.003, 0.003, 0.1, '#c9a56c', 4);
    // A sleeve against the teeth of the deer.
    k.cyl(0, 0, 0, 0.0095, 0.0095, 0.05, '#cfdccb', 7);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        g = new T.IcosahedronGeometry(0.013, 0);
      g.scale(1, 0.7, 1);
      g.translate(Math.sin(a) * 0.015, 0.082 + (i % 4) * 0.014, Math.cos(a) * 0.015);
      k.add(g, i % 2 ? '#6fa04c' : '#83b45a');
    }
  },
  /** A branch the wind threw on the road. */
  bough(k: Kit) {
    rod(k, [-0.16, 0.022, 0], [0.04, 0.03, 0.02], 0.012, BARK, 6);
    rod(k, [0.04, 0.03, 0.02], [0.2, 0.05, 0.09], 0.007, BARK);
    rod(k, [0.0, 0.03, 0.015], [0.14, 0.05, -0.1], 0.006, BARK);
    k.box(-0.163, 0.012, 0, 0.004, 0.02, 0.018, CUT);
    for (let i = 0; i < 26; i++) {
      const t = i / 26,
        s = i % 2 ? 1 : -1,
        g = new T.IcosahedronGeometry(0.02 + (i % 3) * 0.006, 0);
      g.scale(1.2, 0.6, 1);
      g.rotateY(i);
      g.translate(0.06 + t * 0.15, 0.035 + ((i * 5) % 4) * 0.011, s * (0.02 + t * 0.09) + 0.01);
      k.add(g, ['#5b8a40', '#6b9a46', '#4f7d38'][i % 3]);
    }
  },
  boulder(k: Kit) {
    const g = new T.DodecahedronGeometry(0.04, 0);
    g.scale(1.1, 0.8, 0.9);
    k.add(g, '#7d6a55');
  },
  /** Ring of paint on a tree that is about to go. */
  ring(k: Kit) {
    k.cyl(0, 0.07, 0, 0.0265, 0.0255, 0.012, '#ff6a2b', 8, 0.15);
  },
  /** Hunting hide: a cabin on four legs with its ladder. */
  hide(k: Kit) {
    const W = '#7d6246';
    for (const a of [-1, 1])
      for (const b of [-1, 1]) rod(k, [a * 0.075, -0.05, b * 0.075], [a * 0.05, 0.24, b * 0.05], 0.007, W, 5);
    rod(k, [-0.07, 0.05, 0.072], [0.06, 0.18, 0.058], 0.004, W, 4);
    rod(k, [0.072, 0.05, 0.07], [0.058, 0.18, -0.06], 0.004, W, 4);
    k.box(0, 0.24, 0, 0.13, 0.008, 0.13, W);
    for (const [x, z, w, d] of [
      [0, 0.06, 0.125, 0.006],
      [0, -0.06, 0.125, 0.006],
      [0.06, 0, 0.006, 0.125],
      [-0.06, 0, 0.006, 0.125],
    ])
      k.box(x, 0.248, z, w, 0.05, d, '#8d7050');
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 0.059, 0.29, b * 0.059, 0.007, 0.055, 0.007, W);
    k.gable(0, 0.342, 0, 0.16, 0.035, 0.16, '#59483a');
    for (const s of [-1, 1]) rod(k, [s * 0.017, -0.03, 0.15], [s * 0.017, 0.25, 0.066], 0.0035, W, 4);
    for (let i = 0; i < 7; i++) k.box(0, 0.01 + i * 0.036, 0.141 - i * 0.0112, 0.036, 0.004, 0.005, W);
  },
  /** Rod with its line and float: the hands are at the origin, the water ahead. */
  tackle(k: Kit) {
    rod(k, [0.02, 0.06, 0.03], [0.02, 0.17, 0.23], 0.0016, '#4a3a2c', 4);
    rod(k, [0.02, 0.17, 0.23], [0.02, 0.0, 0.34], 0.0005, '#e8eef0', 3);
    k.cyl(0.02, -0.004, 0.34, 0.004, 0.004, 0.006, '#ffffff', 6).cyl(
      0.02,
      0.002,
      0.34,
      0.004,
      0.002,
      0.007,
      '#e0402e',
      6,
    );
    // Bucket and folding stool.
    k.cyl(-0.05, 0, 0.0, 0.012, 0.015, 0.024, '#4b7fa3', 8).box(0.055, 0.02, -0.02, 0.03, 0.004, 0.028, GREEN);
    for (const s of [-1, 1]) rod(k, [0.055 + s * 0.013, 0, -0.03], [0.055 - s * 0.013, 0.021, -0.01], 0.0015, STEEL, 3);
  },
  /** Camera with a long lens on its tripod, at the height of the eyes. */
  tripod(k: Kit) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      rod(k, [Math.sin(a) * 0.032, 0, Math.cos(a) * 0.032 + 0.06], [0, 0.086, 0.06], 0.0018, DARK, 4);
    }
    k.box(0, 0.086, 0.056, 0.012, 0.01, 0.012, DARK);
    const g = new T.CylinderGeometry(0.0065, 0.005, 0.036, 8);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0.0915, 0.08);
    k.add(g, '#e9e6de');
  },
  /** Green pick-up of the wardens. */
  patrol(k: Kit) {
    for (const s of [-1, 1]) for (const z of [0.1, -0.1]) wheel(k, s * 0.055, 0.026, z, 0.026, 0.018, STEEL);
    k.box(0, 0.026, 0, 0.115, 0.036, 0.34, '#4d6b45')
      .box(0, 0.062, 0.115, 0.108, 0.018, 0.1, '#4d6b45')
      .box(0, 0.062, 0.015, 0.108, 0.045, 0.11, '#22313d', 0.1)
      .box(0, 0.105, 0.012, 0.106, 0.01, 0.1, '#4d6b45')
      .box(0, 0.04, 0.0, 0.117, 0.01, 0.342, '#e9efe2')
      .box(0, 0.115, 0.012, 0.05, 0.01, 0.014, '#ffa726', 0.7);
    for (const s of [-1, 1])
      k.box(s * 0.052, 0.062, -0.105, 0.006, 0.026, 0.125, '#4d6b45').box(
        s * 0.04,
        0.045,
        0.171,
        0.018,
        0.012,
        0.003,
        '#fff3c4',
        0.7,
      );
    k.box(0, 0.062, -0.166, 0.108, 0.026, 0.006, '#4d6b45');
  },
  crook(k: Kit) {
    rod(k, [0.034, 0, 0.02], [0.03, 0.125, 0.016], 0.0022, '#8a6a40');
    const g = new T.TorusGeometry(0.009, 0.002, 4, 8, 4);
    g.translate(0.03, 0.129, 0.016);
    k.add(g, '#8a6a40');
  },
};
export type Tool = keyof typeof MODELS;
export const TOOLS = Object.keys(MODELS) as Tool[];
export function tool(k: Tool) {
  const q = new Kit(7);
  MODELS[k](q);
  return q.build();
}
