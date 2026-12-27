/**
 * The pad of the giant, of the newest kind. A trench runs under it from side to side; in its middle a ridge of steel
 * pierced with water jets splits the fire in two, and each half roars out of its own end. On the walls of the trench
 * lies a square block with a round mouth: the rocket stands on the claws around it. Everything that feeds the booster is
 * on the side away from the tower. The programme and its mark, a wing over an orbit, are invented.
 */
import * as T from 'three';
import { CRAFTS, TOWER } from './flights.ts';
import { type P3, rod } from './forge.ts';
import { Kit } from './models.ts';
import { flap } from './sculpt.ts';

const CONCRETE = '#a9a89e',
  DARK = '#2c3236',
  STEEL = '#8d979c',
  IRON = '#4c565c',
  PLATE = '#737d82',
  PIPE = '#d6dadb',
  RAIL = '#d9b04a';
const TAU = Math.PI * 2;
/** Half length and half width of the trench, height of its walls and of the ridge, where the fire is split. */
export const TRENCH = { long: 1.05, half: 0.48, wall: 0.9, ridge: 0.78 } as const;

/** A square plate with a round hole, lying flat, its top at `y`. */
function mouth(k: Kit, w: number, r: number, y: number, h: number, c: string) {
  const s = new T.Shape([new T.Vector2(-w, -w), new T.Vector2(w, -w), new T.Vector2(w, w), new T.Vector2(-w, w)]);
  s.holes.push(new T.Path().absarc(0, 0, r, 0, TAU, true));
  k.add(
    new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 })
      .rotateX(-Math.PI / 2)
      .translate(0, y - h, 0),
    c,
  );
}
/** Posts and rails along a line, for the people who work up there. */
function railing(k: Kit, a: P3, b: P3, n: number) {
  for (let i = 0; i <= n; i++) {
    const at = (j: 0 | 1 | 2) => a[j] + ((b[j] - a[j]) * i) / n;
    k.box(at(0), at(1), at(2), 0.008, 0.08, 0.008, RAIL);
  }
  for (const y of [0.04, 0.078]) rod(k, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0.005, RAIL, 0.005, 5);
}
/** Trench, ridge and block, around the axis of the rocket. */
export function mount() {
  const k = new Kit(11),
    { table: h, r } = CRAFTS.giant,
    { long: L, half: w, wall, ridge } = TRENCH;
  // Floor: scorched all the way, and an apron of fire bricks in front of each end.
  k.box(0, 0, 0, w * 2, 0.014, L * 2, '#5b5954');
  for (const s of [-1, 1]) k.box(0, 0, s * (L + 0.3), w * 2 + 0.3, 0.01, 0.6, '#77736b');
  // Walls thick enough to hold rooms: pumps, valves, the people of the night before.
  for (const s of [-1, 1]) {
    const x = s * (w + 0.17);
    k.box(x, 0, 0, 0.34, wall, L * 2, CONCRETE).box(x, wall, 0, 0.38, 0.03, L * 2 + 0.04, '#8f8d86');
    for (const e of [-1, 1]) {
      k.box(x, 0, e * (L + 0.02), 0.38, wall * 0.96, 0.05, '#96948b');
      k.box(s * (w + 0.342), 0.02, e * 0.62, 0.012, 0.2, 0.13, '#51606b').box(
        s * (w + 0.36),
        0.24,
        e * 0.62,
        0.05,
        0.014,
        0.2,
        IRON,
      );
    }
    for (let i = -2; i <= 2; i++) k.box(s * (w + 0.35), 0.02, i * 0.42 + 0.21, 0.03, wall - 0.04, 0.035, '#96948b');
    // The face the fire licks wears steel, bolted sheet by sheet.
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 3; j++)
        k.box(s * (w - 0.006), 0.02 + j * 0.29, (i - 3) * 0.29, 0.012, 0.28, 0.28, (i + j) % 2 ? '#5d666b' : '#646e73');
  }
  // The ridge: two hollow slopes back to back, with rows of holes that spit water.
  const N = 10,
    at = (i: number): [number, number] => {
      const u = i / N;
      return [u * 0.86, 0.015 + (ridge - 0.015) * (1 - u) ** 2.1];
    };
  for (const s of [-1, 1])
    for (let i = 0; i < N; i++) {
      const [z, y] = at(i),
        [Z, Y] = at(i + 1);
      flap(
        k,
        [
          [-w, y, s * z],
          [w, y, s * z],
          [w, Y, s * Z],
          [-w, Y, s * Z],
        ],
        i % 2 ? '#6f797e' : '#7b858a',
      );
      for (let j = -5; j <= 5; j++)
        k.cyl(j * 0.085 + (i % 2) * 0.03, (y + Y) / 2 + 0.002, (s * (z + Z)) / 2, 0.007, 0.007, 0.006, DARK, 6);
    }
  // The block: four feet on the walls, ribs all around, a steel top full of holes, a round mouth.
  const W = 0.74,
    top = h - 0.05;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x * 0.62, wall + 0.03, z * 0.56, 0.2, 0.09, 0.22, IRON);
  mouth(k, W, r + 0.075, top - 0.03, top - 0.03 - wall - 0.11, IRON);
  mouth(k, W + 0.03, r + 0.06, top, 0.03, PLATE);
  for (let i = 0; i < 9; i++) {
    const q = (i / 8 - 0.5) * W * 1.9;
    for (const s of [-1, 1]) {
      k.box(q, wall + 0.12, s * (W + 0.012), 0.022, top - wall - 0.15, 0.026, '#3b444a');
      k.box(s * (W + 0.012), wall + 0.12, q, 0.026, top - wall - 0.15, 0.022, '#3b444a');
    }
  }
  for (let i = 0; i < 15; i++)
    for (let j = 0; j < 15; j++) {
      const [x, z] = [(i / 14 - 0.5) * 1.36, (j / 14 - 0.5) * 1.36];
      if (Math.hypot(x, z) > r + 0.17) k.cyl(x, top, z, 0.009, 0.009, 0.002, DARK, 6);
    }
  // Twenty claws hold the rocket back until every engine has answered.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU,
      [s, c] = [Math.sin(a), Math.cos(a)];
    k.box(s * (r + 0.1), top, c * (r + 0.1), 0.05, 0.035, 0.09, '#59646a', 0, a);
    k.box(s * (r + 0.045), top + 0.012, c * (r + 0.045), 0.036, 0.04, 0.07, '#7f8a90', 0, a);
  }
  // Two hoods far from the tower close over the hoses before the fire comes.
  for (const s of [-1, 1]) {
    k.box(0.6, top, s * 0.17, 0.2, 0.26, 0.18, '#cdd3d5').box(0.49, top + 0.03, s * 0.17, 0.03, 0.18, 0.13, DARK);
    k.box(0.57, top + 0.26, s * 0.17, 0.26, 0.03, 0.21, '#39434a');
    rod(k, [0.7, top + 0.1, s * 0.17], [0.8, top + 0.02, s * 0.17], 0.035, PIPE, 0.035, 10);
    rod(k, [0.8, top + 0.02, s * 0.17], [0.88, 0.17, s * 0.17], 0.035, PIPE, 0.035, 10);
    rod(k, [0.88, 0.17, s * 0.17], [1.42, 0.17, s * 0.17], 0.035, PIPE, 0.035, 10);
    k.box(1.2, 0, s * 0.17, 0.03, 0.14, 0.06, IRON);
  }
  // Water: thick pipes along the far wall, that come up to the block and to the ridge.
  for (const [q, y] of [
    [-0.7, 0.5],
    [-0.45, 0.62],
    [0.5, 0.5],
  ]) {
    rod(k, [0.98, 0.07, -1.35], [0.98, 0.07, q], 0.045, '#5f8fb0', 0.045, 12);
    rod(k, [0.98, 0.07, q], [0.98, y, q], 0.045, '#5f8fb0', 0.045, 12);
    rod(k, [0.98, y, q], [0.8, y, q], 0.045, '#5f8fb0', 0.045, 12);
  }
  for (const s of [-1, 1]) railing(k, [-W, top, s * W], [W, top, s * W], 9);
  railing(k, [W, top, -W], [W, top, W], 9);
  // Stairs from the ground to the walls, on the side of the tower.
  for (let i = 0; i < 16; i++) k.box(-w - 0.4, (i / 16) * wall, -L + 0.25 + i * 0.045, 0.12, 0.012, 0.05, STEEL);
  for (const s of [-0.06, 0.06])
    rod(k, [-w - 0.4 + s, 0.09, -L + 0.22], [-w - 0.4 + s, wall + 0.09, -L + 0.97], 0.007, RAIL, 0.007, 5);
  k.box(-w - 0.38, wall, -L + 1.02, 0.18, 0.014, 0.14, STEEL);
  return k.build();
}
/** Rows of tall bottles: nitrogen that pushes a lake of water through the ridge in ten seconds. */
export function deluge(k: Kit, x: number, z: number) {
  k.box(x, 0.02, z, 1.95, 0.03, 0.78, CONCRETE);
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1]) {
      const [X, Z] = [x - 0.84 + i * 0.2, z + s * 0.15],
        c = s > 0 ? '#eef0ee' : '#dfe3e2';
      k.cyl(X, 0.12, Z, 0.08, 0.08, 0.95, c, 20)
        .cyl(X, 1.07, Z, 0.08, 0.028, 0.06, c, 20)
        .cyl(X, 1.13, Z, 0.014, 0.014, 0.05, IRON, 8);
      for (let j = 0; j < 3; j++)
        k.box(X + Math.sin(j * 2.1) * 0.06, 0.04, Z + Math.cos(j * 2.1) * 0.06, 0.018, 0.1, 0.018, IRON);
      k.cyl(X, 0.6, Z, 0.0815, 0.0815, 0.05, s > 0 ? '#2f5d8f' : '#9aa4a9', 20);
    }
  for (const s of [-1, 1])
    rod(k, [x - 0.86, 0.08, z + s * 0.28], [x + 0.95, 0.08, z + s * 0.28], 0.03, '#5f8fb0', 0.03, 10);
  // The generators that fill them, in their cabin, and its chimney.
  k.box(x + 0.82, 0.05, z, 0.24, 0.22, 0.44, '#cdd3d5').box(x + 0.82, 0.27, z, 0.27, 0.015, 0.47, IRON);
  k.box(x + 0.82, 0.08, z + 0.224, 0.12, 0.13, 0.008, '#51606b');
  k.cyl(x + 0.87, 0.28, z - 0.1, 0.022, 0.022, 0.16, STEEL, 10);
}

/** Colours of the mark: a wing of three feathers that climbs over an orbit. `up`: the name runs down the hull. */
function paint(up: boolean) {
  const [W, H] = up ? [256, 1024] : [512, 512],
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!,
    m = up ? 118 : 200,
    ink = up ? '#15191c' : '#f4f6f5';
  g.translate(W / 2, up ? 150 : H / 2);
  if (!up) {
    g.fillStyle = '#23436b';
    g.beginPath();
    g.arc(0, 0, 250, 0, TAU);
    g.fill();
    g.strokeStyle = '#e07a2f';
    g.lineWidth = 12;
    g.beginPath();
    g.arc(0, 0, 232, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    // Feathers share a root and open like a hand, each shorter than the one above.
    const l = 1 - i * 0.2,
      a = -0.62 + i * 0.36;
    g.save();
    g.translate(-m * 0.62, m * 0.42);
    g.rotate(a);
    g.fillStyle = i === 2 ? '#e07a2f' : ink;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(m * 0.35 * l, -m * 0.3, m * 1.1 * l, -m * 0.26, m * 1.55 * l, -m * 0.06);
    g.bezierCurveTo(m * 1.05 * l, -m * 0.06, m * 0.5 * l, 0, 0, 0);
    g.fill();
    g.restore();
  }
  g.strokeStyle = '#e07a2f';
  g.lineWidth = m * 0.055;
  g.beginPath();
  g.ellipse(0, m * 0.34, m * 0.94, m * 0.3, -0.14, 0.15, Math.PI * 0.98);
  g.stroke();
  if (up) {
    g.rotate(Math.PI / 2);
    g.fillStyle = ink;
    g.font = '700 150px "Arial Narrow", Arial, sans-serif';
    g.textBaseline = 'middle';
    // Letters set apart by hand: canvas spacing is not known everywhere.
    for (let i = 0; i < 5; i++) g.fillText('KORVA'[i], 175 + i * 126, 6);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return new T.MeshPhongMaterial({
    map: t,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    specular: '#555555',
    shininess: 30,
  });
}
let marks: { hull: T.Material; round: T.Material } | null = null;
/** The mark of the programme, down a hull (bent around it) or in a roundel. */
export function mark(kind: 'hull' | 'round', size: number, r = 1) {
  marks ??= { hull: paint(true), round: paint(false) };
  if (kind === 'round') return new T.Mesh(new T.PlaneGeometry(size, size), marks.round);
  const wide = size / 4 / r;
  return new T.Mesh(new T.CylinderGeometry(r, r, size, 14, 1, true, -wide / 2, wide), marks.hull);
}
/** How far the arm that feeds the ship reaches. */
export const REACHES = -TOWER - CRAFTS.giant.r - 0.42;
