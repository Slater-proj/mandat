/** Small things: what people carry, what stands by the road, what flies on a string. White takes the colour of each one. */
import * as T from 'three';
import { type P2, type P3, rod, shell, skin, slab, soft, turned } from './forge.ts';
import type { Kit } from './models.ts';

const STEEL = '#8b979d',
  DARK = '#2b2f35';
const ball = (k: Kit, x: number, y: number, z: number, r: number, c: string, sx = 1, sy = 1, sz = 1, seg = 14) => {
  const g = new T.SphereGeometry(r, seg, Math.ceil(seg * 0.65));
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  k.add(g, c);
};
/** Cloth stretched on ribs: a dome in panels, seen from above and from below. */
function canopy(k: Kit, y: number, r: number, rise: number, n: number, c: string, odd = c) {
  const rows: P3[][] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2,
      // Between two ribs the edge hangs back a little.
      s = i % 2 ? 0.955 : 1;
    rows.push(
      [0, 0.3, 0.6, 0.85, 1].map((t) => [
        Math.sin(a) * r * t * (1 - (1 - s) * t),
        y + rise * (1 - t ** 2.1) - (i % 2 ? 0 : 0.012 * rise * 8 * t ** 4),
        Math.cos(a) * r * t * (1 - (1 - s) * t),
      ]),
    );
  }
  const paint = (i: number) => (Math.floor(i / 2) % 2 ? odd : c);
  skin(
    k,
    rows.map((q) => [...q].reverse()),
    paint,
  );
  skin(
    k,
    rows.map((q) => q.map(([x, h, z]) => [x, h - 0.0012, z] as P3)),
    paint,
  );
}
/** Returns false for a kind drawn elsewhere. */
export function trinket(k: Kit, kind: string): boolean {
  switch (kind) {
    // Shopping bag held by its two cords, wider at the top.
    case 'bag': {
      const y = 0.026,
        h = 0.036;
      shell(
        k,
        [-0.01, -0.0095, 0.0095, 0.01].map((z, i) => ({
          ...{ z: z + 0.008, y0: y, y1: y + h, e: 9 },
          w: i % 3 ? 0.0155 : 0.012,
        })),
        () => '#ffffff',
        20,
      );
      const from = 0;
      // Built facing the side of the leg.
      for (const z of [0.001, 0.015]) {
        rod(k, [-0.007, y + h - 0.002, z], [-0.004, y + h + 0.013, 0.008], 0.0008, DARK, 0.0008, 6);
        rod(k, [0.007, y + h - 0.002, z], [0.004, y + h + 0.013, 0.008], 0.0008, DARK, 0.0008, 6);
      }
      rod(k, [-0.004, y + h + 0.013, 0.008], [0.004, y + h + 0.013, 0.008], 0.001, DARK, 0.001, 6);
      for (let i = from; i < k.p.length; i += 3) {
        const [x, z] = [k.p[i], k.p[i + 2] - 0.008];
        k.p[i] = 0.043 + z;
        k.p[i + 2] = 0.008 - x;
        const [a, b] = [k.n[i], k.n[i + 2]];
        k.n[i] = b;
        k.n[i + 2] = -a;
      }
      return true;
    }
    // On the shoulders: rounded, a pocket, two straps.
    case 'satchel':
      shell(
        k,
        [
          { z: -0.046, w: 0.012, y0: 0.096, y1: 0.124, e: 3 },
          { z: -0.043, w: 0.018, y0: 0.09, y1: 0.131, e: 3.4 },
          { z: -0.034, w: 0.0205, y0: 0.087, y1: 0.135, e: 3.6 },
          { z: -0.022, w: 0.019, y0: 0.088, y1: 0.134, e: 3.6 },
        ],
        () => '#ffffff',
        20,
      );
      soft(k, 0, 0.09, -0.047, 0.026, 0.017, 0.008, '#e8e2d2', 0.003);
      for (const s of [-1, 1]) {
        rod(k, [s * 0.012, 0.131, -0.024], [s * 0.014, 0.128, 0.0], 0.0022, DARK, 0.0022, 8);
        rod(k, [s * 0.012, 0.092, -0.024], [s * 0.017, 0.106, -0.006], 0.0018, DARK, 0.0018, 8);
      }
      return true;
    case 'bouquet': {
      turned(
        k,
        0.03,
        0.042,
        [
          [0.003, 0.098],
          [0.005, 0.11],
          [0.0165, 0.131],
        ],
        '#efe3cf',
        14,
      );
      ball(k, 0.03, 0.13, 0.042, 0.0145, '#5f8a4c', 1, 0.6, 1, 10);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          r = i ? 0.0095 : 0;
        ball(
          k,
          0.03 + Math.sin(a) * r,
          0.138 - r * 0.25,
          0.042 + Math.cos(a) * r,
          0.0052,
          i % 3 === 2 ? '#f3e3a4' : '#ffffff',
          ...([1, 0.85, 1, 8] as const),
        );
      }
      return true;
    }
    case 'umbrella':
      canopy(k, 0.216, 0.074, 0.03, 8, '#ffffff');
      rod(k, [0.012, 0.115, 0], [0, 0.25, 0], 0.0013, DARK, 0.0011, 8);
      ball(k, 0.012, 0.114, 0.001, 0.003, '#6b4526', 1, 1.6, 1, 8);
      return true;
    case 'parasol':
      canopy(k, 0.232, 0.15, 0.052, 8, '#ffffff', '#f4efe6');
      k.cyl(0, 0, 0, 0.0045, 0.004, 0.287, '#e9e4da', 12).cyl(0, 0, 0, 0.026, 0.022, 0.012, '#b9b4aa', 20);
      ball(k, 0, 0.289, 0, 0.006, '#e9e4da', 1, 1, 1, 10);
      return true;
    // Laid on uneven sand: soft folds, two stripes, a fringe at each end.
    case 'towel': {
      const rows: P3[][] = [],
        n = 14;
      for (let i = 0; i <= n; i++) {
        const z = -0.12 + (i / n) * 0.24;
        rows.push(
          [-1, -0.98, -0.4, 0.3, 0.98, 1].map((u, j) => [
            u * 0.05,
            j === 0 || j === 5 ? 0 : 0.0045 + Math.sin(z * 60 + u * 2) * 0.0011,
            z,
          ]),
        );
      }
      skin(k, rows, (i) => (i === 0 || i === n - 1 ? '#f4efe6' : i === 2 || i === n - 3 ? '#e2d9c8' : '#ffffff'));
      return true;
    }
    case 'kite': {
      // A lozenge bent on its spar, seen from both sides, and a tail of bows.
      const at = (x: number, y: number): P3 => {
          const z = -Math.abs(x) * 0.25;
          return [x, y * Math.cos(0.5) - z * Math.sin(0.5), -y * Math.sin(0.5) + z * Math.cos(0.5)];
        },
        [top, left, right, foot, mid] = [at(0, 0.075), at(-0.072, 0.02), at(0.072, 0.02), at(0, -0.11), at(0, 0.02)];
      for (const [a, b, c, q] of [
        [top, mid, left, '#ffffff'],
        [top, right, mid, '#f2efe8'],
        [mid, foot, left, '#f2efe8'],
        [mid, right, foot, '#ffffff'],
      ] as [P3, P3, P3, string][])
        for (const l of [
          [a, b, c],
          [a, c, b],
        ]) {
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(l.flat(), 3));
          k.add(g, q);
        }
      rod(k, top, foot, 0.0015, '#8a6a48', 0.0015, 6);
      rod(k, left, mid, 0.0012, '#8a6a48', 0.0012, 6);
      rod(k, mid, right, 0.0012, '#8a6a48', 0.0012, 6);
      let last = foot;
      for (let i = 1; i < 7; i++) {
        const p: P3 = [Math.sin(i * 1.4) * 0.014, foot[1] - i * 0.036, foot[2] + i * 0.018],
          c = i % 2 ? '#d8433b' : '#f2c84b';
        rod(k, last, p, 0.0008, '#f4efe6', 0.0008, 6);
        for (const s of [-1, 1]) rod(k, p, [p[0] + s * 0.012, p[1] + 0.002, p[2]], 0.0008, c, 0.005, 8);
        last = p;
      }
      return true;
    }
    // A placard: a board on a lath, with a rim one sees from the side.
    case 'sign':
      rod(k, [0, 0.09, 0], [0, 0.29, 0], 0.0032, '#a87f52', 0.0032, 8);
      k.box(0, 0.22, 0.0045, 0.12, 0.07, 0.003, '#ffffff').box(0, 0.219, 0.0025, 0.122, 0.072, 0.002, '#c9a878');
      return true;
    case 'pole':
      k.cyl(0, 0, 0, 0.018, 0.014, 0.018, '#b9b4aa', 18).cyl(0, 0.018, 0, 0.008, 0.0055, 0.6, '#dfe4e7', 14);
      ball(k, 0, 0.626, 0, 0.0095, '#e9c65a');
      return true;
    case 'gate':
      // Level crossing: cabinet, post, crossed boards, two red lamps under their visors.
      soft(k, 0, 0, 0, 0.044, 0.125, 0.04, '#dcd9cf', 0.004);
      k.box(0, 0.018, 0.0205, 0.032, 0.085, 0.001, '#c6c2b6').cyl(0, 0.12, 0, 0.0065, 0.006, 0.225, STEEL, 14);
      for (const s of [-1, 1]) {
        const g = new T.BoxGeometry(0.1, 0.013, 0.003);
        g.rotateZ(s * 0.62);
        g.translate(0, 0.315, 0.0085 + s * 0.0016);
        k.add(g, '#f6f6f2');
        for (const e of [-1, 1]) {
          const r = new T.BoxGeometry(0.022, 0.0132, 0.0034);
          r.translate(e * 0.039, 0, 0);
          r.rotateZ(s * 0.62);
          r.translate(0, 0.315, 0.0085 + s * 0.0016);
          k.add(r, '#d6433a');
        }
        const lamp = (r: number, l: number, z: number, c: string, glow = 0) => {
          const q = new T.CylinderGeometry(r, r, l, 18);
          q.rotateX(Math.PI / 2);
          q.translate(s * 0.021, 0.255, z);
          k.add(q, c, glow);
        };
        lamp(0.0165, 0.003, 0.002, '#1d2024');
        lamp(0.0115, 0.014, 0.008, '#23252b');
        lamp(0.0092, 0.002, 0.0155, '#ff3b30', 1);
      }
      k.box(0, 0.25, 0, 0.03, 0.01, 0.006, '#23252b');
      return true;
    case 'arm':
      // Round boom, striped, with its counterweight behind the hinge.
      for (let i = 0; i < 6; i++) {
        const [a, b] = [0.02 + i * 0.075, 0.095 + i * 0.075];
        rod(k, [0, 0, a], [0, 0, b], 0.0085 - i * 0.0007, i % 2 ? '#d6433a' : '#ffffff', 0.0085 - (i + 1) * 0.0007, 14);
      }
      rod(k, [0, 0, 0.02], [0, 0, -0.06], 0.007, STEEL, 0.007, 12);
      soft(k, 0, -0.018, -0.07, 0.03, 0.036, 0.034, '#39424a', 0.004);
      ball(k, 0, 0, 0.472, 0.006, '#ff3b30', 1, 1, 1, 10);
      return true;
    // Bus shelter: glass in thin frames, a roof that slopes back, bench, timetable, and the pole of the stop.
    case 'stop': {
      const frame = '#4b555d';
      k.box(0, 0, 0, 0.36, 0.012, 0.12, '#cfd4d8').box(0, 0.012, 0.0585, 0.36, 0.0015, 0.003, '#ffc933');
      for (const x of [-0.148, -0.05, 0.05, 0.148]) k.cyl(x, 0.012, -0.045, 0.0036, 0.0036, 0.158, frame, 12);
      for (const x of [-0.099, 0, 0.099]) k.box(x, 0.028, -0.045, 0.09, 0.126, 0.002, '#a9cad4', 0.05);
      for (const y of [0.024, 0.154]) k.box(0, y, -0.045, 0.296, 0.004, 0.004, frame);
      for (const s of [-1, 1]) {
        k.box(s * 0.148, 0.028, -0.024, 0.002, 0.126, 0.038, '#a9cad4', 0.05);
        k.cyl(s * 0.148, 0.012, -0.003, 0.003, 0.003, 0.156, frame, 12);
      }
      slab(
        k,
        [
          [-0.062, 0.167],
          [0.05, 0.179],
          [0.052, 0.186],
          [-0.02, 0.185],
          [-0.064, 0.176],
        ],
        0.34,
        '#3a464f',
      );
      k.box(0, 0.1685, 0.0, 0.26, 0.002, 0.012, '#fff3cf', 0.7);
      for (let i = 0; i < 3; i++) k.box(0, 0.05, -0.035 + i * 0.0105, 0.19, 0.0035, 0.008, '#9a7650');
      for (const x of [-0.075, 0.075]) k.box(x, 0.012, -0.026, 0.004, 0.038, 0.024, frame);
      k.box(-0.099, 0.06, -0.0425, 0.05, 0.07, 0.002, '#f4f2ea', 0.25).box(
        -0.099,
        0.115,
        -0.041,
        0.04,
        0.008,
        0.001,
        '#2f5f9e',
      );
      for (let i = 0; i < 5; i++) k.box(-0.099, 0.068 + i * 0.008, -0.041, 0.038, 0.002, 0.001, '#8b9298');
      // Pole: a disc, a name plate, a timetable.
      k.cyl(0.2, 0, 0.03, 0.0045, 0.0045, 0.25, frame, 12);
      const disc = new T.CylinderGeometry(0.03, 0.03, 0.004, 24);
      disc.rotateZ(Math.PI / 2);
      disc.translate(0.2, 0.262, 0.03);
      k.add(disc, '#ffc933', 0.3);
      for (const s of [-1, 1])
        k.box(0.2 + s * 0.0026, 0.25, 0.03, 0.001, 0.024, 0.03, '#26323d')
          .box(0.2 + s * 0.0032, 0.262, 0.03, 0.001, 0.008, 0.024, '#ffc933')
          .box(0.2 + s * 0.0032, 0.247, 0.022, 0.001, 0.006, 0.006, '#26323d')
          .box(0.2 + s * 0.0032, 0.247, 0.038, 0.001, 0.006, 0.006, '#26323d');
      soft(k, 0.2, 0.1, 0.03, 0.008, 0.05, 0.034, '#e9edf0', 0.002);
      return true;
    }
    case 'balloon': {
      // Twenty-four gores, wide at the shoulders, drawn in at the mouth.
      const col = ['#d6433a', '#f2b43c', '#f6f1e2', '#3b7a9e'],
        side: P2[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18,
          a = t * Math.PI;
        side.push([
          Math.max(0.0001, Math.sin(a) ** (t < 0.5 ? 1.25 : 0.86) * 0.64 + (1 - t) ** 6 * 0.13),
          0.5 + (1 - Math.cos(a)) * 0.72,
        ]);
      }
      turned(
        k,
        0,
        0,
        side,
        (y, a) => (y > 1.0 && y < 1.1 ? '#f6f1e2' : col[Math.floor((a / (Math.PI * 2)) * 24) % 4]),
        24,
      );
      turned(
        k,
        0,
        0,
        [
          [0.1, 0.4],
          [0.135, 0.5],
        ],
        '#c8543f',
        24,
      );
      // Basket of wicker: bands, a leather rim, burner on its frame, ropes.
      soft(k, 0, 0, 0, 0.19, 0.145, 0.19, '#a87f52', 0.02);
      for (let i = 0; i < 6; i++)
        soft(k, 0, 0.012 + i * 0.022, 0, 0.194, 0.009, 0.194, i % 2 ? '#8f6a42' : '#b98f60', 0.004);
      soft(k, 0, 0.14, 0, 0.204, 0.016, 0.204, '#5d4028', 0.007);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          rod(k, [x * 0.088, 0.15, z * 0.088], [x * 0.05, 0.29, z * 0.05], 0.004, '#5a5550', 0.004, 10);
          rod(k, [x * 0.05, 0.29, z * 0.05], [x * 0.085, 0.47, z * 0.085], 0.0022, '#4a4540', 0.0022, 8);
        }
      k.box(0, 0.286, 0, 0.11, 0.006, 0.11, '#5a5f64').cyl(0, 0.292, 0, 0.016, 0.022, 0.03, '#c9ced1', 16);
      return true;
    }
    case 'snowman': {
      ball(k, 0, 0.045, 0, 0.05, '#ffffff', 1, 0.94, 1, 20);
      ball(k, 0, 0.114, 0, 0.036, '#ffffff', 1, 0.95, 1, 18);
      ball(k, 0, 0.165, 0, 0.025, '#ffffff', 1, 1, 1, 16);
      // Hat, scarf with its loose end, carrot, coals and arms of dead wood.
      k.cyl(0, 0.183, 0, 0.0285, 0.0285, 0.003, '#23252b', 24).cyl(0, 0.186, 0, 0.0175, 0.019, 0.028, '#23252b', 24);
      k.cyl(0, 0.187, 0, 0.0185, 0.0185, 0.006, '#c8372f', 24);
      const scarf = new T.TorusGeometry(0.0235, 0.0055, 10, 24);
      scarf.rotateX(Math.PI / 2);
      scarf.translate(0, 0.146, 0);
      k.add(scarf, '#c8372f');
      soft(k, 0.013, 0.11, 0.0325, 0.011, 0.036, 0.005, '#c8372f', 0.002);
      rod(k, [0, 0.166, 0.022], [0, 0.163, 0.05], 0.0042, '#f2843c', 0.0004, 12);
      for (const s of [-1, 1]) {
        ball(k, s * 0.0085, 0.173, 0.0225, 0.0028, '#1d2024', 1, 1, 1, 8);
        rod(k, [s * 0.032, 0.12, 0], [s * 0.07, 0.146, 0.006], 0.0022, '#5d4028', 0.0015, 8);
        rod(k, [s * 0.058, 0.138, 0.004], [s * 0.066, 0.155, 0.003], 0.0013, '#5d4028', 0.0009, 6);
      }
      for (let i = 0; i < 3; i++)
        ball(k, 0, 0.102 + i * 0.013, 0.0345 - Math.abs(i - 1) * 0.0008, 0.0026, '#1d2024', 1, 1, 1, 8);
      return true;
    }
    // Hangs from its cable, the origin is the hook: a pallet of bricks in its slings.
    case 'load': {
      const y = -0.078;
      for (const z of [-0.018, 0, 0.018]) k.box(0, y, z, 0.12, 0.004, 0.01, '#b08a5a');
      for (const x of [-0.05, 0, 0.05]) k.box(x, y + 0.004, 0, 0.012, 0.006, 0.046, '#8f6d43');
      for (const z of [-0.018, -0.006, 0.006, 0.018]) k.box(0, y + 0.01, z, 0.12, 0.003, 0.009, '#b08a5a');
      for (let r = 0; r < 4; r++)
        for (let i = 0; i < 6; i++)
          for (const s of [-1, 1])
            k.box(
              -0.0475 + i * 0.019,
              y + 0.013 + r * 0.0105,
              s * 0.0112,
              ...([0.0184, 0.01, 0.0215] as const),
              (r + i) % 3 ? '#b5623f' : '#c47a55',
            );
      for (const x of [-0.034, 0.034]) {
        k.box(x, y + 0.055, 0, 0.005, 0.001, 0.047, '#e8a321');
        for (const s of [-1, 1]) {
          k.box(x, y + 0.008, s * 0.0235, 0.005, 0.047, 0.001, '#e8a321');
          rod(k, [x, y + 0.055, s * 0.0235], [0, -0.002, 0], 0.0011, '#e8a321', 0.0011, 6);
        }
      }
      ball(k, 0, 0, 0, 0.005, '#39424a', 1, 1.4, 1, 10);
      return true;
    }
    case 'cable':
      k.cyl(0, 0, 0, 0.0028, 0.0028, 1, '#33373b', 8);
      return true;
    // Cabin of the big wheel: a tub, a ring of glass, a hat.
    case 'gondola':
      turned(
        k,
        0,
        0,
        [
          [0.001, -0.152],
          [0.04, -0.151],
          [0.058, -0.142],
          [0.066, -0.125],
          [0.067, -0.098],
          [0.066, -0.095],
          [0.063, -0.052],
          [0.072, -0.049],
          [0.066, -0.038],
          [0.04, -0.024],
          [0.001, -0.019],
        ],
        (y) => (y < -0.052 && y > -0.094 ? ['#2f4654', 0.25] : '#ffffff'),
        24,
      );
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        rod(
          k,
          [Math.sin(a) * 0.067, -0.097, Math.cos(a) * 0.067],
          [Math.sin(a) * 0.064, -0.05, Math.cos(a) * 0.064],
          ...([0.0025, '#ffffff', 0.0025, 8] as const),
        );
      }
      k.cyl(0, -0.022, 0, 0.007, 0.005, 0.026, STEEL, 14);
      return true;
    // Cabin of the ropeway, hung below the rope which is the origin.
    case 'telecab': {
      const rib = (z: number, w: number, y0: number, y1: number) => ({ z, w, y0, y1, e: 4.5 });
      shell(
        k,
        [
          rib(-0.09, 0.02, -0.25, -0.21),
          rib(-0.087, 0.05, -0.285, -0.17),
          rib(-0.075, 0.063, -0.298, -0.155),
          rib(-0.03, 0.067, -0.302, -0.15),
          rib(-0.026, 0.067, -0.302, -0.15),
          rib(0.026, 0.067, -0.302, -0.15),
          rib(0.03, 0.067, -0.302, -0.15),
          rib(0.075, 0.063, -0.298, -0.155),
          rib(0.087, 0.05, -0.285, -0.17),
          rib(0.09, 0.02, -0.25, -0.21),
        ],
        (z, up) =>
          up > 0.36 && up < 0.87 && !(Math.abs(z) > 0.026 && Math.abs(z) < 0.03) ? ['#2b3b48', 0.12] : '#ffffff',
        32,
      );
      rod(k, [0, -0.152, 0], [0, -0.05, 0.02], 0.006, STEEL, 0.005);
      rod(k, [0, -0.05, 0.02], [0, -0.004, 0], 0.005, STEEL, 0.005);
      soft(k, 0, -0.012, 0, 0.018, 0.02, 0.06, '#59636a', 0.004);
      for (const z of [-0.018, 0.018]) k.box(0, 0.006, z, 0.012, 0.006, 0.014, '#33383d');
      // Skis in their rack, outside the door.
      k.box(0.07, -0.268, 0, 0.012, 0.01, 0.07, STEEL);
      for (let i = 0; i < 3; i++)
        soft(k, 0.0725, -0.285, -0.024 + i * 0.024, 0.0035, 0.11, 0.008, ['#e2683c', '#3b7a9e', '#f2c84b'][i], 0.001);
      return true;
    }
    case 'skis':
      for (const s of [-1, 1]) {
        slab(k, ski(0.058, 0.0025), 0.0085, '#ffffff', s * 0.013, 0.0006);
        soft(k, s * 0.013, 0.0025, -0.003, 0.0075, 0.004, 0.026, '#39424a', 0.001);
        // Poles, planted outwards and trailing, with their baskets.
        const [a, b]: P3[] = [
          [s * 0.036, 0.068, 0.012],
          [s * 0.048, 0.006, -0.038],
        ];
        rod(k, a, b, 0.0012, '#39424a', 0.0009, 8);
        rod(k, [a[0], a[1], a[2]], [a[0] - s * 0.002, a[1] + 0.009, a[2] + 0.007], 0.002, DARK, 0.002, 8);
        k.cyl(b[0], b[1] + 0.003, b[2] + 0.003, 0.0045, 0.0045, 0.0012, DARK, 12);
      }
      return true;
    case 'board':
      slab(k, ski(0.055, 0.003, true), 0.021, '#ffffff', 0, 0.0007);
      for (const z of [-0.022, 0.022]) soft(k, 0, 0.003, z, 0.017, 0.005, 0.011, '#33383d', 0.0015);
      return true;
    case 'groomer':
      groomer(k);
      return true;
  }
  return false;
}
/** Side view of a ski: flat under the boot, turned up at the tip (and at the tail of a board). */
function ski(half: number, thick: number, both = false): P2[] {
  const lo: P2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = -1 + i / 10,
      up = t > 0.72 ? ((t - 0.72) / 0.28) ** 2 * 0.01 : both && t < -0.78 ? ((-t - 0.78) / 0.22) ** 2 * 0.007 : 0;
    lo.push([t * half + 0.004, up]);
  }
  return [...lo, ...lo.map(([z, y]) => [z, y + thick] as P2).reverse()];
}
/** Snow groomer: wide tracks, glazed cab, blade in front, tiller and comb behind. */
function groomer(k: Kit) {
  const red = '#d8392f',
    [L, R] = [0.165, 0.03];
  for (const s of [-1, 1]) {
    const loop: P2[] = [];
    for (let i = 0; i <= 8; i++) loop.push([L + Math.sin((i / 8) * Math.PI) * R, R - Math.cos((i / 8) * Math.PI) * R]);
    for (let i = 0; i <= 8; i++) loop.push([-L - Math.sin((i / 8) * Math.PI) * R, R + Math.cos((i / 8) * Math.PI) * R]);
    slab(k, loop, 0.084, '#23272b', s * 0.105, 0.002);
    for (let i = 0; i < 17; i++) {
      const z = -L + (i / 16) * L * 2;
      for (const y of [0.0002, R * 2 - 0.003]) k.box(s * 0.105, y, z, 0.09, 0.0045, 0.007, '#b9bfc3');
    }
    for (let i = 0; i < 5; i++) {
      const g = new T.CylinderGeometry(0.02, 0.02, 0.087, 16);
      g.rotateZ(Math.PI / 2);
      g.translate(s * 0.105, 0.028, -0.14 + i * 0.07);
      k.add(g, '#59636a');
    }
  }
  shell(
    k,
    [
      { z: -0.19, w: 0.05, y0: 0.05, y1: 0.12, e: 5 },
      { z: -0.18, w: 0.066, y0: 0.045, y1: 0.14, e: 6 },
      { z: -0.02, w: 0.068, y0: 0.042, y1: 0.146, e: 6 },
      { z: 0.1, w: 0.066, y0: 0.042, y1: 0.116, e: 6 },
      { z: 0.17, w: 0.06, y0: 0.045, y1: 0.1, e: 5 },
      { z: 0.18, w: 0.045, y0: 0.052, y1: 0.09, e: 4 },
    ],
    () => red,
  );
  shell(
    k,
    [
      { z: -0.022, w: 0.06, y0: 0.1, y1: 0.2, e: 6 },
      { z: -0.015, w: 0.076, y0: 0.1, y1: 0.212, e: 6 },
      { z: 0.005, w: 0.078, y0: 0.1, y1: 0.216, e: 6 },
      { z: 0.07, w: 0.078, y0: 0.1, y1: 0.214, e: 6 },
      { z: 0.092, w: 0.076, y0: 0.1, y1: 0.206, e: 6 },
      { z: 0.128, w: 0.072, y0: 0.098, y1: 0.15, e: 6 },
      { z: 0.14, w: 0.05, y0: 0.098, y1: 0.12, e: 4 },
    ],
    (z, up) => (up > 0.9 ? red : up < 0.2 || z < 0.005 ? red : ['#22313d', 0.25]),
    32,
  );
  for (const s of [-1, 1]) {
    soft(k, s * 0.045, 0.214, 0.06, 0.024, 0.012, 0.012, '#fff3c4', 0.003, 1);
    rod(k, [s * 0.05, 0.04, 0.16], [s * 0.06, 0.034, 0.235], 0.007, '#59636a');
    rod(k, [s * 0.05, 0.045, -0.17], [s * 0.06, 0.03, -0.25], 0.007, '#59636a');
  }
  k.cyl(0, 0.214, 0.03, 0.008, 0.007, 0.012, '#ff9d2e', 14, 0.6);
  for (let i = 0; i < 5; i++) k.box(0, 0.143, -0.16 + i * 0.022, 0.08, 0.004, 0.01, '#8f241d');
  slab(
    k,
    [
      [0.255, 0.004],
      [0.268, 0.001],
      [0.254, 0.03],
      [0.258, 0.06],
      [0.272, 0.082],
      [0.264, 0.084],
      [0.248, 0.062],
      [0.245, 0.03],
    ],
    0.37,
    '#c9ced1',
    0,
    0.001,
  );
  const drum = new T.CylinderGeometry(0.016, 0.016, 0.36, 16);
  drum.rotateZ(Math.PI / 2);
  drum.translate(0, 0.018, -0.265);
  k.add(drum, '#39424a');
  k.box(0, 0.03, -0.265, 0.37, 0.006, 0.05, red).box(0, 0.001, -0.31, 0.36, 0.006, 0.045, '#f0a02c');
}
