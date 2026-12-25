/**
 * The excavator of building sites, quarries and breakers' yards, in four parts: tracks, house, boom, stick with its
 * bucket. A small fourteen-tonner: 3.7 m long on its tracks, 2.8 m tall, 6.7 m of reach. Faces +z, on the ground.
 */
import * as T from 'three';
import { bar, type P2, pin, slab } from './forge.ts';
import type { Kit } from './models.ts';

const DARK = '#2b2f33',
  STEEL = '#8d9398',
  RAM = '#cfd5d8',
  GLASS = '#26323d',
  IRON = '#4d5358';
/** Foot of the boom on the house, then the two bones. */
export const FOOT = { x: 0.028, y: 0.118, z: 0.052 },
  BOOM = 0.3,
  STICK = 0.165;
/** Tracks: rounded at both ends, with their pads, sprockets and rollers, and the blade in front. */
export function tracks(k: Kit, c = '#e8a321') {
  const [L, R] = [0.1, 0.03];
  for (const s of [-1, 1]) {
    const loop: P2[] = [];
    for (let i = 0; i <= 8; i++) loop.push([L + Math.sin((i / 8) * Math.PI) * R, R - Math.cos((i / 8) * Math.PI) * R]);
    for (let i = 0; i <= 8; i++) loop.push([-L - Math.sin((i / 8) * Math.PI) * R, R + Math.cos((i / 8) * Math.PI) * R]);
    slab(k, loop, 0.036, DARK, s * 0.07, 0.002);
    for (let i = 0; i < 13; i++) {
      const z = -L + (i / 12) * L * 2;
      for (const y of [0.0005, R * 2 - 0.0015]) k.box(s * 0.07, y, z, 0.039, 0.003, 0.008, IRON);
    }
    for (const z of [-L, L]) pin(k, s * 0.07, z, R, 0.019, 0.04, STEEL);
    for (let i = 0; i < 4; i++) pin(k, s * 0.07, -0.06 + i * 0.04, 0.016, 0.01, 0.04, IRON);
    k.box(s * 0.045, 0.024, 0, 0.02, 0.02, 0.17, c);
  }
  k.box(0, 0.026, 0, 0.09, 0.022, 0.09, IRON).cyl(0, 0.046, 0, 0.044, 0.044, 0.014, DARK, 24);
  for (const s of [-1, 1]) k.box(s * 0.035, 0.026, 0.12, 0.01, 0.01, 0.06, c);
  slab(
    k,
    [
      [0.146, 0.004],
      [0.158, 0.002],
      [0.152, 0.022],
      [0.158, 0.044],
      [0.149, 0.044],
      [0.143, 0.022],
    ],
    0.17,
    c,
    0,
    0.001,
  );
}
/** House: engine under its bonnet, round counterweight, cab with panes on every side. */
export function house(k: Kit, c = '#e8a321') {
  k.box(0, 0.058, -0.01, 0.15, 0.016, 0.19, DARK);
  // Counterweight, rounded at the back so that it swings within the tracks.
  const w: T.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    w.push(new T.Vector2(Math.cos(a) * 0.078, Math.sin(a) * 0.05));
  }
  const g = new T.ExtrudeGeometry(new T.Shape(w), {
    depth: 0.05,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 1,
  });
  g.rotateX(-Math.PI / 2);
  g.rotateY(Math.PI);
  g.translate(0, 0.074, -0.08);
  k.add(g, IRON);
  slab(
    k,
    [
      [-0.085, 0.073],
      [0.03, 0.073],
      [0.03, 0.118],
      [0.02, 0.126],
      [-0.075, 0.13],
      [-0.085, 0.124],
    ],
    0.15,
    c,
  );
  for (let i = 0; i < 4; i++) k.box(0.0755, 0.084 + i * 0.009, -0.05, 0.002, 0.004, 0.05, DARK);
  k.box(0.045, 0.073, 0.06, 0.05, 0.03, 0.06, c).cyl(0.045, 0.128, -0.05, 0.005, 0.005, 0.026, DARK, 12);
  // Cab, on the left; the boom moves on its right.
  const side: P2[] = [
      [-0.012, 0.073],
      [0.082, 0.073],
      [0.086, 0.112],
      [0.066, 0.188],
      [-0.006, 0.188],
      [-0.012, 0.18],
    ],
    pane: P2[] = [
      [0.03, 0.088],
      [0.077, 0.088],
      [0.079, 0.112],
      [0.061, 0.18],
      [0.03, 0.18],
    ];
  slab(k, side, 0.064, c, -0.043);
  for (const s of [-1, 1]) {
    slab(k, pane, 0.002, GLASS, -0.043 + s * 0.032, 0);
    k.box(-0.043 + s * 0.032, 0.122, 0.008, 0.002, 0.058, 0.028, GLASS);
  }
  const front = new T.PlaneGeometry(0.052, 0.078);
  front.rotateX(-0.257);
  front.translate(-0.043, 0.147, 0.0785);
  k.add(front, GLASS);
  k.box(-0.043, 0.082, 0.0835, 0.05, 0.022, 0.003, GLASS).box(-0.043, 0.122, -0.0125, 0.048, 0.05, 0.002, GLASS);
  k.box(-0.043, 0.187, 0.03, 0.068, 0.005, 0.082, DARK).cyl(-0.055, 0.192, 0.0, 0.006, 0.005, 0.01, '#ff9d2e', 14, 0.6);
  for (const s of [-1, 1]) k.box(-0.043 + s * 0.022, 0.18, 0.073, 0.012, 0.008, 0.005, '#fff3cf', 0.5);
  k.box(-0.08, 0.13, 0.084, 0.012, 0.022, 0.003, DARK).box(0.074, 0.13, 0.06, 0.012, 0.022, 0.003, DARK);
  for (const s of [-1, 1]) k.box(FOOT.x + s * 0.017, 0.098, FOOT.z, 0.006, 0.03, 0.034, c);
}
/** Boom lying along +z from its foot, humped as they all are, with its rams. */
export function boom(k: Kit, c = '#e8a321') {
  slab(
    k,
    [
      [-0.01, -0.01],
      [0.012, -0.014],
      [0.14, 0.03],
      [BOOM - 0.01, -0.012],
      [BOOM + 0.008, -0.004],
      [BOOM + 0.004, 0.012],
      [0.16, 0.068],
      [0.12, 0.066],
      [-0.008, 0.012],
    ],
    0.026,
    c,
  );
  for (const s of [-1, 1]) {
    bar(k, s * 0.018, [0.035, -0.022], [0.09, 0.012], 0.007, c);
    bar(k, s * 0.018, [0.09, 0.012], [0.135, 0.04], 0.004, RAM);
  }
  bar(k, 0, [0.15, 0.074], [0.235, 0.05], 0.007, c);
  bar(k, 0, [0.235, 0.05], [BOOM - 0.005, 0.03], 0.004, RAM);
  pin(k, 0, 0.138, 0.046, 0.006, 0.046, DARK);
  pin(k, 0, BOOM, 0, 0.007, 0.034, DARK);
}
/** Stick hanging down from its pin, and the bucket closed towards the cab. */
export function stick(k: Kit, c = '#e8a321') {
  slab(
    k,
    [
      [-0.006, 0.036],
      [0.012, 0.03],
      [0.016, 0],
      [0.008, -STICK],
      [-0.008, -STICK],
      [-0.012, -0.02],
    ],
    0.022,
    c,
  );
  bar(k, 0, [0.022, 0.0], [0.024, -0.085], 0.006, c);
  bar(k, 0, [0.024, -0.085], [0.022, -0.13], 0.0035, RAM);
  k.box(0, -0.15, 0.016, 0.018, 0.024, 0.006, STEEL);
  pin(k, 0, 0, -STICK, 0.006, 0.05, DARK);
  // Shell of the bucket: a curved back, two cheeks and five teeth.
  const back: P2[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = -0.35 + (i / 8) * 2.5;
    back.push([0.008 + Math.cos(a) * 0.034 - 0.012, -STICK - 0.028 - Math.sin(a) * 0.034]);
  }
  const inner = back.map(([z, y]) => [z * 0.86 - 0.002, y + 0.004] as P2).reverse();
  slab(k, [...back, ...inner], 0.068, IRON, 0, 0);
  for (const s of [-1, 1]) slab(k, [[0.006, -STICK + 0.004], ...back], 0.003, IRON, s * 0.034, 0);
  const [z, y] = back[8];
  for (let i = 0; i < 5; i++) k.box(-0.028 + i * 0.014, y - 0.002, z - 0.006, 0.006, 0.004, 0.016, STEEL);
}
/**
 * Angles of boom and stick for a stroke. `reach`: 0 drawn in and lifted, 1 stretched out with the bucket on the ground.
 * Two bones and the law of cosines: the bucket goes where it is told, never into the ground.
 */
export function stroke(reach: number): { boom: number; stick: number; pin: [number, number] } {
  const r = Math.max(0, Math.min(1, reach)),
    z = 0.2 + 0.14 * r,
    y = 0.19 - 0.12 * r * r - FOOT.y,
    d = Math.hypot(z, y),
    lift = Math.atan2(y, z) + Math.acos((BOOM * BOOM + d * d - STICK * STICK) / (2 * BOOM * d)),
    pin: [number, number] = [FOOT.z + Math.cos(lift) * BOOM, FOOT.y + Math.sin(lift) * BOOM];
  // Turned about x, a positive angle lowers what points to +z, and brings what hangs down towards the cab.
  return { boom: -lift, stick: Math.atan2(pin[0] - FOOT.z - z, pin[1] - FOOT.y - y), pin };
}
