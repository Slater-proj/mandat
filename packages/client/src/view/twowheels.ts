/** Bicycles and motorbikes, with or without somebody on them, at their true size: a cell is fourteen metres. */
import * as T from 'three';
import { Kit } from './models.ts';

type P = readonly [number, number, number];
/** Roles of a rider's parts, read by RIDER in view.ts. 33 and 34 follow the pedals: `win` holds the side and how much. */
const [JERSEY, SKIN, TROUSERS, LEG, PEDAL, HELMET] = [30, 31, 32, 33, 34, 35];
const PAINTED = '#ffffff',
  BLACK = '#1b1e22',
  STEEL = '#a9afb5';

/** A round bar from `a` to `b`. */
function bar(k: Kit, a: P, b: P, r0: number, r1: number, c: string, seg = 5) {
  const [from, to] = [new T.Vector3(...a), new T.Vector3(...b)],
    way = to.clone().sub(from),
    g = new T.CylinderGeometry(r1, r0, way.length(), seg);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize()));
  g.translate(...from.add(to).multiplyScalar(0.5).toArray());
  k.add(g, c);
}
function ball(k: Kit, at: P, r: number, c: string, sy = 1, sz = 1, half = Math.PI) {
  const g = new T.SphereGeometry(r, 9, 6, 0, Math.PI * 2, 0, half);
  g.scale(1, sy, sz);
  g.translate(...at);
  k.add(g, c);
}
/** A tyre one can see through, its rim and its spokes. */
function wheel(k: Kit, z: number, r: number, thick: number, spokes: number) {
  const g = new T.TorusGeometry(r - thick, thick, 5, 18);
  g.rotateY(Math.PI / 2);
  g.translate(0, r, z);
  k.add(g, BLACK);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI,
      [y, d] = [Math.cos(a) * (r - thick), Math.sin(a) * (r - thick)];
    bar(k, [0, r - y, z - d], [0, r + y, z + d], thick * 0.28, thick * 0.28, STEEL, 3);
  }
}
/** Half of a leg that pedals: each end follows the foot more or less. */
function pedalling(
  k: Kit,
  side: number,
  a: P,
  b: P,
  r0: number,
  r1: number,
  u: number,
  v: number,
  role: number,
  c: string,
) {
  k.tag(role, side, 0);
  const from = k.p.length / 3;
  bar(k, a, b, r0, r1, c, 6);
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = dx * dx + dy * dy + dz * dz;
  for (let i = from; i < k.p.length / 3; i++) {
    const [x, y, z] = [k.p[i * 3] - a[0], k.p[i * 3 + 1] - a[1], k.p[i * 3 + 2] - a[2]];
    k.w[i * 3 + 1] = u + (v - u) * Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / l));
  }
}
/** From the hips up. `hands`: where one of them holds the bar. */
function trunk(k: Kit, hips: P, neck: P, hands: P, full: boolean) {
  k.tag(JERSEY);
  bar(k, hips, neck, 0.0095, 0.0125, PAINTED, 9);
  ball(k, [0, neck[1] - 0.001, neck[2]], 0.0125, PAINTED, 0.45);
  for (const s of [-1, 1]) {
    const shoulder: P = [s * 0.0125, neck[1] - 0.003, neck[2]],
      hand: P = [s * hands[0], hands[1], hands[2]],
      elbow: P = [s * 0.0195, (shoulder[1] + hand[1]) / 2 - 0.004, (shoulder[2] + hand[2]) / 2 - 0.003];
    k.tag(JERSEY);
    ball(k, shoulder, 0.0045, PAINTED);
    bar(k, shoulder, elbow, 0.0043, 0.0034, PAINTED);
    k.tag(full ? JERSEY : SKIN);
    bar(k, elbow, hand, 0.0033, 0.0026, PAINTED);
    k.tag(full ? TROUSERS : SKIN);
    ball(k, hand, 0.0036, PAINTED);
  }
  const head: P = [0, neck[1] + 0.0145, neck[2] + 0.004];
  k.tag(SKIN);
  bar(k, neck, head, 0.0042, 0.0042, PAINTED);
  if (!full) ball(k, head, 0.0082, PAINTED, 1.15, 1.08);
  k.tag(HELMET);
  if (full) ball(k, head, 0.0112, PAINTED, 1.08, 1.1);
  else ball(k, [0, head[1] + 0.002, head[2] - 0.001], 0.0097, PAINTED, 1, 1.25, Math.PI / 2);
  k.tag(0);
  if (full) k.box(0, head[1] - 0.003, head[2] + 0.0105, 0.015, 0.006, 0.003, '#20262d');
}

/** `rest`: leaning against a wall, nobody on it. The frame takes the colour of its owner. */
export function bike(rest = false) {
  const k = new Kit(),
    R = 0.0243,
    hub = 0.0375,
    crank: P = [0, 0.021, -0.005],
    seat: P = [0, 0.064, -0.017],
    top: P = [0, 0.06, 0.025];
  for (const z of [-hub, hub]) wheel(k, z, R, 0.0022, 4);
  const tube = 0.0021;
  bar(k, crank, [0, 0.057, -0.0155], tube, tube, PAINTED);
  bar(k, [0, 0.055, -0.015], [0, 0.057, 0.0255], tube, tube, PAINTED);
  bar(k, crank, [0, 0.05, 0.027], tube, tube, PAINTED);
  bar(k, crank, [0, R, -hub], tube * 0.7, tube * 0.7, PAINTED);
  bar(k, [0, 0.055, -0.015], [0, R, -hub], tube * 0.7, tube * 0.7, PAINTED);
  bar(k, top, [0, R, hub], tube, tube * 0.8, PAINTED);
  bar(k, [0, 0.056, -0.0155], seat, 0.0013, 0.0013, STEEL);
  bar(k, top, [0, 0.072, 0.0225], 0.0014, 0.0014, STEEL);
  bar(k, [-0.0205, 0.0735, 0.02], [0.0205, 0.0735, 0.02], 0.0014, 0.0014, BLACK);
  k.box(0, 0.065, -0.018, 0.009, 0.0035, 0.018, BLACK).box(0, 0.052, -0.0185, 0.004, 0.004, 0.002, '#e0352b', 0.8);
  const chain = new T.CylinderGeometry(0.0065, 0.0065, 0.001, 12);
  chain.rotateZ(Math.PI / 2);
  chain.translate(0.0025, crank[1], crank[2]);
  k.add(chain, STEEL);
  for (const s of [-1, 1]) {
    const foot: P = [s * 0.0085, crank[1] + 0.001, crank[2] + 0.002];
    pedalling(
      k,
      s,
      [s * 0.003, crank[1], crank[2]],
      [s * 0.012, crank[1], crank[2]],
      0.0016,
      0.0024,
      1,
      1,
      PEDAL,
      BLACK,
    );
    if (rest) continue;
    const knee: P = [s * 0.0095, 0.058, 0.0125];
    pedalling(k, s, [s * 0.0065, 0.0725, -0.0165], knee, 0.0066, 0.0048, 0, 0.6, LEG, PAINTED);
    pedalling(k, s, knee, [foot[0], foot[1] + 0.004, foot[2] - 0.003], 0.0046, 0.003, 0.6, 1, LEG, PAINTED);
    pedalling(
      k,
      s,
      [foot[0], foot[1] + 0.002, foot[2] - 0.005],
      [foot[0], foot[1] + 0.001, foot[2] + 0.009],
      0.0032,
      0.0026,
      1,
      1,
      PEDAL,
      BLACK,
    );
  }
  k.tag(0);
  if (!rest) trunk(k, [0, 0.0715, -0.0175], [0, 0.109, 0.0005], [0.0185, 0.076, 0.0195], false);
  return k.build();
}
export function moto(rest = false) {
  const k = new Kit(),
    R = 0.0225,
    hub = 0.05;
  for (const z of [-hub, hub]) wheel(k, z, R, 0.0048, 3);
  // Engine, exhaust, frame.
  k.box(0, 0.017, 0.004, 0.017, 0.022, 0.03, '#4a4f55').box(0, 0.024, 0.004, 0.02, 0.003, 0.024, STEEL);
  bar(k, [0.01, 0.018, 0.01], [0.012, 0.024, -0.058], 0.0022, 0.0042, STEEL, 7);
  bar(k, [0, 0.024, -0.008], [0, R, -hub], 0.003, 0.0026, BLACK);
  for (const s of [-1, 1]) {
    bar(k, [s * 0.0065, R, hub], [s * 0.0055, 0.074, 0.03], 0.0019, 0.0022, STEEL);
    bar(k, [s * 0.006, R, -hub], [s * 0.006, 0.05, -0.036], 0.0018, 0.0018, STEEL);
  }
  // Tank, tail and mudguard wear the paint; the saddle goes from one to the other.
  ball(k, [0, 0.056, 0.011], 0.0125, PAINTED, 0.85, 1.6);
  ball(k, [0, 0.058, -0.041], 0.0095, PAINTED, 0.6, 1.9);
  k.box(0, 0.045, hub, 0.009, 0.002, 0.026, PAINTED).box(0, 0.055, -0.02, 0.018, 0.008, 0.036, BLACK);
  bar(k, [-0.026, 0.078, 0.024], [0.026, 0.078, 0.024], 0.0018, 0.0018, BLACK);
  ball(k, [0, 0.068, 0.036], 0.0085, PAINTED);
  k.box(0, 0.063, 0.0425, 0.011, 0.01, 0.003, '#fff3c4', 1).box(0, 0.058, -0.0595, 0.011, 0.005, 0.003, '#e0352b', 0.8);
  for (const s of [-1, 1]) {
    bar(k, [s * 0.02, 0.078, 0.025], [s * 0.023, 0.088, 0.027], 0.0008, 0.0008, BLACK, 3);
    k.box(s * 0.024, 0.087, 0.027, 0.008, 0.005, 0.0015, STEEL);
    if (rest) continue;
    const knee: P = [s * 0.0155, 0.056, 0.013],
      foot: P = [s * 0.0145, 0.022, -0.004];
    k.tag(TROUSERS);
    bar(k, [s * 0.0075, 0.066, -0.0175], knee, 0.0072, 0.0052, PAINTED, 6);
    bar(k, knee, foot, 0.005, 0.0034, PAINTED, 6);
    k.tag(0);
    bar(k, [foot[0], foot[1], foot[2] - 0.004], [foot[0], foot[1], foot[2] + 0.012], 0.0038, 0.003, BLACK);
  }
  if (rest) bar(k, [-0.006, 0.02, -0.004], [-0.017, 0, -0.008], 0.0012, 0.0012, STEEL, 3);
  else trunk(k, [0, 0.066, -0.0185], [0, 0.106, -0.0065], [0.0225, 0.08, 0.0235], true);
  return k.build();
}
