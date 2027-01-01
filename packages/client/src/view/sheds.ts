/**
 * What stands on every industrial, military or farming plot: pitched halls with real roofs, travelling cranes, clad
 * boxes, watchtowers. One drawing each, so that a barn, a barracks and a shipyard are finished with the same care.
 * Sizes in cells, 14 m each.
 */
import * as T from 'three';
import { type P2, type P3, rod } from './forge.ts';
import type { Kit } from './models.ts';

const CONCRETE = '#a9a89e',
  TRIM = '#e7e4da',
  IRON = '#59636a',
  ZINC = '#97a2a8',
  PANE = '#5b7386';
/** Walls of planks get doors of planks. */
const wooden = (c: string) => {
  const { r, g, b } = new T.Color(c);
  return r > g * 1.5 && g > b * 1.35 && r < 0.45;
};

/**
 * A pitched hall: plinth, walls with their gables, two sheets of roof that overhang, gutters and their pipes, windows
 * down the long sides, and a door one can believe in on the +z side. `along`: the ridge runs along x.
 */
export function hall(
  k: Kit,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wall: string,
  roof: string,
  along = false,
  door = '#4d5257',
) {
  const [W, D] = along ? [d, w] : [w, d],
    rise = h * 0.42,
    foot = 0.02,
    top = foot + h,
    over = 0.032,
    // `u` across the ridge, `v` along it.
    at = (u: number, y: number, v: number): P3 => (along ? [x + v, y, z + u] : [x + u, y, z + v]),
    box = (u: number, y: number, v: number, a: number, t: number, b: number, c: string, glow = 0) => {
      const [X, Y, Z] = at(u, y, v);
      return along ? k.box(X, Y, Z, b, t, a, c, glow) : k.box(X, Y, Z, a, t, b, c, glow);
    },
    wood = wooden(wall);
  k.box(x, foot, z, w + 0.016, 0.03, d + 0.016, CONCRETE).box(x, foot, z, w, h, d, wall);
  k.gable(x, top, z, W, rise, D, wall, along);
  // The roof is two sheets on the rafters: the wall shows under them, as it does outside.
  const a = W / 2 + over,
    drop = (over * rise) / (W / 2),
    t = 0.014,
    g = new T.ExtrudeGeometry(
      new T.Shape(
        [
          [-a, -drop],
          [0, rise],
          [a, -drop],
          [a, t - drop],
          [0, rise + t],
          [-a, t - drop],
        ].map(([X, Y]) => new T.Vector2(X, Y)),
      ),
      { depth: D + over * 2, bevelEnabled: false },
    );
  g.translate(0, 0, -D / 2 - over);
  if (along) g.rotateY(Math.PI / 2);
  k.add(g.translate(x, top, z), roof);
  box(0, top + rise + t - 0.006, 0, 0.034, 0.012, D + over * 2 + 0.006, ZINC);
  for (const s of [-1, 1]) {
    // Gutter, and a pipe down each corner.
    const e = s * (a + 0.004);
    rod(k, at(e, top - drop + 0.003, -D / 2 - over), at(e, top - drop + 0.003, D / 2 + over), 0.0075, ZINC, 0.0075, 8);
    for (const v of [-1, 1]) {
      const p = s * (W / 2 + 0.008),
        V = v * (D / 2 - 0.02);
      rod(k, at(e, top - drop, V), at(p, top - 0.05, V), 0.0045, ZINC, 0.0045, 6);
      rod(k, at(p, top - 0.05, V), at(p, foot + 0.02, V), 0.0045, ZINC, 0.0045, 6);
    }
    // Boards that close the edge of the roof on each gable.
    for (const v of [-1, 1]) {
      const V = v * (D / 2 + over + 0.003);
      strip(k, at(s * a, t / 2 - drop + top, V), at(0, top + rise + t / 2, V), along, 0.018, wood ? '#5b3d27' : TRIM);
    }
  }
  // Air for the inside: turning cowls on the ridge of whatever is long enough.
  if (D > 0.7)
    for (const v of D > 1.2 ? [-0.3, 0, 0.3] : [-0.25, 0.25]) {
      const [X, Y, Z] = at(0, top + rise, v * D);
      k.cyl(X, Y, Z, 0.018, 0.018, 0.03, ZINC, 12)
        .cyl(X, Y + 0.028, Z, 0.026, 0.026, 0.022, '#c3cace', 14)
        .cyl(X, Y + 0.05, Z, 0.026, 0.004, 0.012, '#c3cace', 14);
    }
  // Windows, on the walls the door leaves free.
  const dw = Math.min(w * 0.5, 0.42),
    dh = h * 0.72,
    n = Math.max(1, Math.floor((D - 0.08) / 0.2));
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const v = ((i + 0.5) / n - 0.5) * (D - 0.06);
      if (along && s > 0 && door && Math.abs(v) < dw / 2 + 0.1) continue;
      const ww = Math.min(0.11, (D / n) * 0.62),
        wh = h * 0.24,
        y = foot + h * 0.5,
        f = s * (W / 2 + 0.003);
      box(f, y - 0.01, v, 0.008, wh + 0.02, ww + 0.02, wood ? '#efe6d2' : TRIM);
      box(f + s * 0.003, y, v, 0.008, wh, ww, PANE, 0.3);
      box(f + s * 0.005, y, v, 0.008, wh, 0.005, wood ? '#efe6d2' : TRIM);
      box(f + s * 0.008, y - 0.014, v, 0.018, 0.006, ww + 0.03, CONCRETE);
    }
  if (!door) return;
  const f = z + d / 2;
  portal(k, x, f, dw, dh, door, wood || wooden(door));
  // Those who walk have a door of their own when there is room beside the big one.
  if (w / 2 - dw / 2 > 0.15) {
    const X = x + dw / 2 + 0.085;
    k.box(X, foot, f + 0.003, 0.084, 0.158, 0.008, wood ? '#efe6d2' : TRIM)
      .box(X, foot, f + 0.006, 0.066, 0.148, 0.008, door)
      .box(X + 0.024, foot + 0.07, f + 0.011, 0.004, 0.012, 0.006, '#d5d9da')
      .box(X, foot + 0.166, f + 0.02, 0.1, 0.006, 0.05, ZINC);
  }
}
/** A flat board between two points of a gable, standing on its edge. */
function strip(k: Kit, a: P3, b: P3, along: boolean, h: number, c: string) {
  const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    g = new T.BoxGeometry(along ? 0.006 : d.length(), h, along ? d.length() : 0.006),
    to = d.clone().normalize();
  g.applyQuaternion(
    new T.Quaternion().setFromUnitVectors(
      along ? new T.Vector3(0, 0, to.z < 0 ? -1 : 1) : new T.Vector3(to.x < 0 ? -1 : 1, 0, 0),
      to,
    ),
  );
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  k.add(g, c);
}
/** The big door of a hall on a wall that faces +z at `z`: frame, leaves, rail or drum, lamp, ramp. */
export function portal(k: Kit, x: number, z: number, w: number, h: number, c: string, planks = false) {
  const y = 0.02,
    frame = planks ? '#efe6d2' : TRIM;
  k.box(x, y, z + 0.004, w + 0.036, h + 0.018, 0.01, frame).box(x, y, z + 0.007, w, h, 0.01, c);
  if (planks)
    // Two sliding leaves, each with its frame and its brace, hung from a rail.
    for (const s of [-1, 1]) {
      const X = x + (s * w) / 4,
        W = w / 2 - 0.006;
      for (const q of [0, 0.5, 1]) k.box(X, y + 0.004 + q * (h - 0.022), z + 0.014, W, 0.014, 0.007, frame);
      for (const e of [-1, 1]) k.box(X + (e * (W - 0.012)) / 2, y + 0.004, z + 0.0135, 0.012, h - 0.008, 0.006, frame);
      for (const q of [0, 1]) {
        const y0 = y + 0.01 + (q * (h - 0.02)) / 2,
          y1 = y0 + (h - 0.02) / 2;
        strip(
          k,
          [X - (s * W) / 2, q ? y1 : y0, z + 0.015],
          [X + (s * W) / 2, q ? y0 : y1, z + 0.015],
          false,
          0.01,
          frame,
        );
      }
    }
  else {
    // Panels that roll up, a row of small panes, rubber at the foot.
    const n = Math.max(4, Math.round(h / 0.045));
    for (let i = 1; i < n; i++) k.box(x, y + (h * i) / n, z + 0.0105, w, 0.0035, 0.006, '#2b3135');
    const m = Math.max(2, Math.round(w / 0.085));
    for (let i = 0; i < m; i++)
      k.box(
        x + ((i + 0.5) / m - 0.5) * w,
        y + (h / n) * (n - 2) + 0.009,
        z + 0.011,
        (w / m) * 0.66,
        h / n - 0.014,
        0.005,
        PANE,
        0.4,
      );
    k.box(x, y, z + 0.011, w, 0.008, 0.006, '#1f2427');
    for (const s of [-1, 1])
      k.box(x + s * (w / 2 + 0.03), y, z + 0.03, 0.014, 0.05, 0.014, '#e8b93a').box(
        x + s * (w / 2 + 0.03),
        y + 0.02,
        z + 0.03,
        0.015,
        0.014,
        0.015,
        '#2b2f31',
      );
  }
  k.box(x, y + h + 0.022, z + 0.012, w * (planks ? 1.12 : 1) + 0.04, 0.016, 0.022, IRON)
    .box(x, y - 0.002, z + 0.035, w + 0.02, 0.006, 0.07, CONCRETE)
    .box(x, y + h + 0.052, z + 0.024, 0.006, 0.006, 0.046, IRON)
    .cyl(x, y + h + 0.038, z + 0.044, 0.018, 0.007, 0.014, IRON, 12)
    .cyl(x, y + h + 0.036, z + 0.044, 0.012, 0.012, 0.003, '#fff0c0', 12, 1);
}
/** Bars crossed between two posts, floor after floor: `a` and `b` are the feet, `up` the height of one floor. */
function braces(k: Kit, a: P2, b: P2, y0: number, y1: number, floors: number, r: number, c: string) {
  const up = (y1 - y0) / floors;
  for (let i = 0; i < floors; i++) {
    const [p, q] = i % 2 ? [b, a] : [a, b];
    rod(k, [p[0], y0 + i * up, p[1]], [q[0], y0 + (i + 1) * up, q[1]], r, c, r, 6);
    rod(k, [a[0], y0 + (i + 1) * up, a[1]], [b[0], y0 + (i + 1) * up, b[1]], r, c, r, 6);
  }
}
/**
 * A travelling crane astride a dock or a yard. `span`: between its rails, along x; `run`: length of the rails, along z;
 * `off`: where its trolley stands, from -1 to 1. Gives the place of the hook: whoever hangs something draws it there.
 */
export function gantry(
  k: Kit,
  x: number,
  z: number,
  span: number,
  h: number,
  run: number,
  off = 0,
  c = '#e0a93a',
  drop = 0.4,
): P3 {
  const a = span / 2,
    base = Math.min(0.28, run * 0.4),
    deep = Math.max(0.07, span * 0.065),
    beam = 0.02 + h - deep,
    y = 0.02;
  for (const s of [-1, 1]) {
    const X = x + s * a;
    k.box(X, y, z, 0.05, 0.004, run, CONCRETE).box(X, y + 0.004, z, 0.012, 0.01, run, '#5f666a');
    // Two legs that lean on each other, on a sill with its four wheels.
    k.box(X, y + 0.03, z, 0.05, 0.045, base * 2 + 0.09, c);
    for (const e of [-1, 1]) {
      const from: P3 = [X, y + 0.07, z + e * base],
        to: P3 = [X, beam + 0.01, z + e * base * 0.42];
      rod(k, from, to, 0.021, c, 0.017, 4);
      for (const o of [-0.03, 0.03]) {
        const g = new T.CylinderGeometry(0.02, 0.02, 0.022, 14);
        k.add(g.rotateZ(Math.PI / 2).translate(X, y + 0.034, z + e * base + o), '#3a4147');
      }
      k.box(X, y + 0.075, z + e * (base + 0.05), 0.03, 0.02, 0.012, '#d6433a', 0.4);
    }
    for (const q of [0.35, 0.68]) {
      const Y = y + 0.07 + (beam - y - 0.06) * q,
        b = base * (1 - 0.58 * q);
      rod(k, [X, Y, z - b], [X, Y, z + b], 0.009, c, 0.009, 6);
      rod(
        k,
        [X, Y, z - b],
        [X, y + 0.07 + (beam - y - 0.06) * (q - 0.33), z + base * (1 - 0.58 * (q - 0.33))],
        0.006,
        c,
        0.006,
        6,
      );
    }
  }
  // Twin girders in open work, tied at both ends, a walkway with its rail along one of them.
  const L = span + 0.24,
    n = Math.max(5, Math.round(L / (deep * 1.25))),
    gap = Math.max(0.05, base * 0.38);
  for (const e of [-1, 1]) {
    const Z = z + e * gap;
    k.box(x, beam, Z, L, 0.016, 0.022, c).box(x, beam + deep - 0.016, Z, L, 0.016, 0.026, c);
    for (let i = 0; i < n; i++) {
      const p = x - L / 2 + (i * L) / n,
        q = p + L / n;
      rod(k, [p + 0.006, beam + 0.008, Z], [(p + q) / 2, beam + deep - 0.008, Z], 0.006, c, 0.006, 6);
      rod(k, [(p + q) / 2, beam + deep - 0.008, Z], [q - 0.006, beam + 0.008, Z], 0.006, c, 0.006, 6);
    }
    k.box(x, beam + deep, Z, L, 0.006, 0.008, '#5f666a');
  }
  for (const s of [-1, 1]) k.box(x + s * (L / 2 - 0.012), beam, z, 0.024, deep, gap * 2 + 0.026, c);
  const w = z - gap - 0.036;
  k.box(x, beam + deep - 0.012, w, L, 0.005, 0.046, IRON).box(x, beam + deep + 0.066, w - 0.022, L, 0.005, 0.005, c);
  for (let i = 0; i <= n; i++)
    k.box(x + (i / n - 0.5) * (L - 0.01), beam + deep - 0.01, w - 0.022, 0.005, 0.078, 0.005, c);
  // The trolley with its winch, its cab below, and four falls of rope down to the block.
  const X = x + off * (a - 0.12),
    Y = beam + deep;
  k.box(X, Y + 0.012, z, 0.15, 0.022, gap * 2 + 0.05, IRON).box(
    X + 0.03,
    Y + 0.034,
    z + gap * 0.4,
    0.07,
    0.05,
    0.06,
    c,
  );
  const drum = new T.CylinderGeometry(0.024, 0.024, gap * 1.3, 16);
  k.add(drum.rotateX(Math.PI / 2).translate(X - 0.03, Y + 0.056, z), '#3a4147');
  k.box(X + 0.13, beam - 0.105, z + gap, 0.09, 0.1, 0.08, '#eef1f2')
    .box(X + 0.13, beam - 0.075, z + gap, 0.093, 0.045, 0.083, PANE, 0.4)
    .box(X + 0.13, beam - 0.006, z + gap, 0.1, 0.008, 0.09, c);
  const hook = Math.max(y + 0.05, beam - drop);
  for (const [o, e] of [
    [-0.014, -0.012],
    [0.014, -0.012],
    [-0.014, 0.012],
    [0.014, 0.012],
  ])
    rod(k, [X + o, Y + 0.03, z + e], [X + o, hook + 0.05, z + e], 0.0018, '#2b3135', 0.0018, 4);
  k.box(X, hook + 0.022, z, 0.046, 0.034, 0.036, '#e8b93a').box(X, hook + 0.032, z, 0.047, 0.008, 0.037, '#2b2f31');
  const bend = new T.TorusGeometry(0.012, 0.004, 8, 14, 4.4);
  k.add(bend.rotateZ(2.6).translate(X, hook + 0.004, z), '#3a4147');
  return [X, hook - 0.01, z];
}
/** Slings from the hook down to the four corners of a load `w` by `d` whose top is at `y`. */
export function slings(k: Kit, [x, h, z]: P3, w: number, d: number, y: number) {
  for (const s of [-1, 1])
    for (const e of [-1, 1]) rod(k, [x, h, z], [x + (s * w) / 2, y, z + (e * d) / 2], 0.0022, '#3a4147', 0.0022, 4);
}
/** A guard high up on four posts: ladder, floor, half walls, open bays under a roof. */
export function lookout(k: Kit, x: number, z: number, h: number, c: string, roof: string, steel = false) {
  const a = 0.1,
    y = 0.02,
    post = steel ? IRON : c,
    foot = a * 1.35;
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      k.box(x + s * foot, y, z + e * foot, 0.05, 0.02, 0.05, CONCRETE);
      rod(k, [x + s * foot, y, z + e * foot], [x + s * a, y + h, z + e * a], 0.011, post, 0.01, 8);
    }
  const n = Math.max(2, Math.round(h / 0.26)),
    m = foot - (foot - a) * 0.5;
  for (const s of [-1, 1]) {
    braces(k, [x - m, z + s * m], [x + m, z + s * m], y + 0.04, y + h, n, 0.006, post);
    braces(k, [x + s * m, z - m], [x + s * m, z + m], y + 0.04, y + h, n, 0.006, post);
  }
  const Y = y + h,
    W = a * 2 + 0.07;
  k.box(x, Y, z, W + 0.03, 0.014, W + 0.03, steel ? '#6d767b' : c).rim(x, Y + 0.014, z, W, W, c, 0.075, 0.012);
  k.rim(x, Y + 0.089, z, W + 0.012, W + 0.012, TRIM, 0.007, 0.02);
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      k.box(x + s * (W / 2 - 0.007), Y + 0.014, z + e * (W / 2 - 0.007), 0.014, 0.17, 0.014, post);
  k.hip(x, Y + 0.184, z, W + 0.09, 0.075, W + 0.09, roof, 0.05).box(x, Y + 0.176, z, W + 0.08, 0.009, W + 0.08, c);
  // Searchlight, and the ladder up the back.
  k.cyl(x + W / 2 - 0.02, Y + 0.096, z + W / 2 - 0.02, 0.005, 0.005, 0.02, IRON, 8);
  const light = new T.CylinderGeometry(0.02, 0.015, 0.03, 14);
  k.add(light.rotateX(1.25).translate(x + W / 2 - 0.02, Y + 0.128, z + W / 2 - 0.01), '#3a4147');
  const lens = new T.CylinderGeometry(0.017, 0.017, 0.002, 14);
  k.add(lens.rotateX(1.25).translate(x + W / 2 - 0.02, Y + 0.123, z + W / 2 + 0.006), '#fff0c0', 1);
  const lz = z - W / 2 - 0.02;
  for (const s of [-1, 1]) rod(k, [x + s * 0.018, y, lz], [x + s * 0.018, Y + 0.09, lz], 0.0035, IRON, 0.0035, 6);
  for (let i = 1; i < (h + 0.08) / 0.022; i++) k.box(x, y + i * 0.022, lz, 0.036, 0.003, 0.003, IRON);
}
/**
 * A blind hall with a flat roof: sheets of cladding between their joints, a plinth, a coping, pipes for the rain. The
 * band of colour is the sign of the firm. Gives the height of its roof.
 */
export function clad(
  k: Kit,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  wall: string,
  band = '',
  roof = '#a9aca6',
) {
  const y = 0.02;
  k.box(x, y, z, w + 0.02, 0.045, d + 0.02, CONCRETE).box(x, y, z, w, h, d, wall);
  // Joints every six metres, shadow gaps between the sheets.
  const joint = '#b4bcc0';
  for (const [l, o, turn] of [
    [w, d / 2, 0],
    [d, w / 2, 1],
  ]) {
    const n = Math.max(2, Math.round(l / 0.21));
    for (const s of [-1, 1]) {
      for (let i = 1; i < n; i++) {
        const u = (i / n - 0.5) * l;
        turn
          ? k.box(x + s * o, y + 0.045, z + u, 0.004, h - 0.045, 0.006, joint)
          : k.box(x + u, y + 0.045, z + s * o, 0.006, h - 0.045, 0.004, joint);
      }
      for (const q of [0.36, 0.68])
        turn
          ? k.box(x + s * o, y + h * q, z, 0.004, 0.005, l, joint)
          : k.box(x, y + h * q, z + s * o, l, 0.005, 0.004, joint);
    }
  }
  if (band) k.box(x, y + h * 0.8, z, w + 0.012, h * 0.1, d + 0.012, band);
  k.box(x, y + h, z, w - 0.02, 0.006, d - 0.02, roof).rim(
    x,
    y + h - 0.01,
    z,
    w + 0.02,
    d + 0.02,
    '#d5dadb',
    0.045,
    0.026,
  );
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      rod(
        k,
        [x + s * (w / 2 - 0.05), y + 0.02, z + e * (d / 2 + 0.01)],
        [x + s * (w / 2 - 0.05), y + h - 0.02, z + e * (d / 2 + 0.01)],
        0.006,
        ZINC,
        0.006,
        8,
      );
  return y + h + 0.006;
}
/** Dark panels tilted to the south in rows, on their frames, on a flat roof at `y`. */
export function panels(k: Kit, x: number, y: number, z: number, w: number, d: number) {
  const rows = Math.max(1, Math.floor(d / 0.15)),
    n = Math.max(1, Math.round(w / 0.12)),
    lean = 0.42;
  for (let j = 0; j < rows; j++) {
    const Z = z + ((j + 0.5) / rows - 0.5) * d;
    for (let i = 0; i < n; i++) {
      const X = x + ((i + 0.5) / n - 0.5) * w,
        W = w / n - 0.008;
      for (const [t, c, e] of [
        [0.005, '#c9d0d2', 0],
        [0.003, '#24405e', 0.006],
      ] as const) {
        const g = new T.BoxGeometry(W - e, t, 0.1 - e);
        k.add(g.rotateX(lean).translate(X, y + 0.032 + (e ? 0.0042 : 0), Z + (e ? 0.0016 : 0)), c);
      }
    }
    for (const s of [-1, 1]) k.box(x + s * (w / 2 - 0.02), y, Z - 0.036, 0.006, 0.046, 0.006, ZINC);
  }
}

/** A steel box of twelve metres, lying along x: ribs down its sides, corner castings, doors with their bars at one end. */
export function container(k: Kit, x: number, y: number, z: number, c: string, turned = false) {
  const [L, H, W] = [0.4, 0.14, 0.16],
    box = (u: number, h: number, v: number, a: number, t: number, b: number, q: string) =>
      turned ? k.box(x + v, y + h, z + u, b, t, a, q) : k.box(x + u, y + h, z + v, a, t, b, q),
    dark = `#${new T.Color(c).multiplyScalar(0.72).getHexString()}`;
  const [a, b] = turned ? [W / 2, L / 2] : [L / 2, W / 2];
  k.loose.push(x - a, z - b, x + a, z + b);
  box(0, 0.004, 0, L - 0.012, H - 0.008, W - 0.012, c);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) box((s * (L - 0.012)) / 2, 0, (e * (W - 0.012)) / 2, 0.012, H, 0.012, dark);
    for (const q of [0, H - 0.01]) box(0, q, (s * (W - 0.008)) / 2, L - 0.02, 0.01, 0.008, dark);
    for (let i = 0; i < 13; i++) box((i - 6) * 0.029, 0.012, (s * (W - 0.01)) / 2, 0.011, H - 0.024, 0.005, c);
    for (const q of [0.02, 0.055]) box(L / 2 - 0.004, 0.012, s * q, 0.006, H - 0.024, 0.004, '#c9d0d2');
  }
  for (const q of [0, H - 0.01]) for (const s of [-1, 1]) box((s * (L - 0.008)) / 2, q, 0, 0.008, 0.01, W - 0.02, dark);
}
/**
 * A crane that unloads ships: a portal of four legs on rails between `x0` (land) and `x1` (water), a boom in open work
 * that reaches over the hold, a mast and its stays, a cab under the trolley, a spreader holding a container.
 */
export function quay(k: Kit, x0: number, x1: number, z: number, h: number, reach: number, c: string) {
  const y = 0.02,
    b = 0.22,
    top = y + h,
    back = x0 - 0.32,
    mast = top + 0.46,
    X = (x0 + x1) / 2;
  for (const x of [x0, x1]) {
    k.box(x, y + 0.05, z, 0.05, 0.05, b * 2 + 0.12, c);
    for (const s of [-1, 1]) {
      for (const e of [-0.045, 0, 0.045]) {
        const g = new T.CylinderGeometry(0.018, 0.018, 0.024, 14);
        k.add(g.rotateZ(Math.PI / 2).translate(x, y + 0.028, z + s * b + e), '#3a4147');
      }
      k.box(x, y + 0.036, z + s * b, 0.034, 0.02, 0.13, '#59636a');
      k.box(x, y + 0.1, z + s * b * 0.94, 0.046, h - 0.1, 0.046, c);
    }
    for (const q of [0.42, 1]) k.box(x, y + h * q - 0.05, z, 0.04, 0.05, b * 1.9, c);
  }
  for (const s of [-1, 1]) {
    const Z = z + s * b * 0.94;
    k.box(X, y + h * 0.42 - 0.05, Z, x1 - x0, 0.05, 0.04, c).box(X, top - 0.05, Z, x1 - x0, 0.05, 0.04, c);
    rod(k, [x0, y + h * 0.42, Z], [x1, top - 0.05, Z], 0.013, c, 0.013, 8);
    rod(k, [x0, y + h * 0.42 - 0.05, Z], [x0 + 0.24, y + 0.12, Z], 0.009, c, 0.009, 8);
  }
  // Boom: two girders side by side in open work, with a walkway outside.
  const n = Math.round((reach - back) / 0.11),
    step = (reach - back) / n;
  for (const s of [-1, 1]) {
    const Z = z + s * 0.055;
    k.box((back + reach) / 2, top, Z, reach - back, 0.016, 0.018, c).box(
      (back + reach) / 2,
      top + 0.075,
      Z,
      reach - back,
      0.014,
      0.016,
      c,
    );
    for (let i = 0; i < n; i++) {
      const p = back + i * step;
      rod(k, [p, top + 0.01, Z], [p + step / 2, top + 0.08, Z], 0.005, c, 0.005, 6);
      rod(k, [p + step / 2, top + 0.08, Z], [p + step, top + 0.01, Z], 0.005, c, 0.005, 6);
    }
    // Mast over the legs on the water side, stays ahead and behind.
    rod(k, [x1, top, z + s * b * 0.94], [x1 - 0.06, mast, z + s * 0.03], 0.018, c, 0.012, 8);
    rod(k, [x0, top, z + s * b * 0.94], [x1 - 0.06, mast, z + s * 0.03], 0.01, c, 0.008, 8);
    for (const to of [x1 + (reach - x1) * 0.5, reach - 0.04])
      rod(k, [x1 - 0.06, mast, z + s * 0.03], [to, top + 0.085, Z], 0.0045, '#4b5358', 0.0045, 6);
    rod(k, [x1 - 0.06, mast, z + s * 0.03], [back + 0.05, top + 0.085, Z], 0.0045, '#4b5358', 0.0045, 6);
  }
  for (let i = 0; i <= n; i += 2) k.box(back + i * step, top + 0.075, z, 0.012, 0.012, 0.11, c);
  const w = z - 0.088;
  k.box((back + reach) / 2, top + 0.004, w, reach - back, 0.004, 0.042, IRON).box(
    (back + reach) / 2,
    top + 0.076,
    w - 0.02,
    reach - back,
    0.004,
    0.004,
    c,
  );
  for (let i = 0; i <= n; i++) k.box(back + i * step, top + 0.004, w - 0.02, 0.004, 0.074, 0.004, c);
  k.box(x1 - 0.06, mast, z, 0.03, 0.02, 0.09, c).box(x1 - 0.06, mast + 0.02, z, 0.012, 0.014, 0.012, '#d6433a', 1);
  // House of the winches, on the land side.
  k.box(x0 - 0.12, top + 0.09, z, 0.24, 0.11, 0.17, '#e4e8e8')
    .box(x0 - 0.12, top + 0.2, z, 0.255, 0.01, 0.185, c)
    .box(x0 - 0.12, top + 0.135, z + 0.087, 0.16, 0.035, 0.003, PANE, 0.3);
  // Stairs up one leg, flight after flight.
  const f = Math.max(3, Math.round(h / 0.22));
  for (let i = 0; i < f; i++) {
    const [p, q] = i % 2 ? [0.12, 0.02] : [0.02, 0.12],
      Y = y + 0.1 + (i * (h - 0.1)) / f,
      Y1 = y + 0.1 + ((i + 1) * (h - 0.1)) / f,
      Z = z - b * 0.94 - 0.042;
    rod(k, [x0 - p, Y, Z], [x0 - q, Y1, Z], 0.006, IRON, 0.006, 4);
    rod(k, [x0 - p, Y + 0.05, Z - 0.012], [x0 - q, Y1 + 0.05, Z - 0.012], 0.0025, c, 0.0025, 4);
    k.box(x0 - 0.07, Y1, Z, 0.14, 0.004, 0.034, IRON);
  }
  // The trolley out over the water, the driver's cab under it, the spreader and what it holds.
  const t = x1 + (reach - x1) * 0.55,
    low = top - h * 0.5;
  k.box(t, top - 0.022, z, 0.13, 0.022, 0.13, IRON)
    .box(t - 0.13, top - 0.1, z, 0.08, 0.08, 0.08, '#eef1f2')
    .box(t - 0.13, top - 0.085, z, 0.083, 0.045, 0.083, PANE, 0.4);
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      rod(
        k,
        [t + s * 0.05, top - 0.02, z + e * 0.05],
        [t + s * 0.05, low + 0.02, z + e * 0.05],
        0.002,
        '#2b3135',
        0.002,
        4,
      );
  k.box(t, low, z, 0.09, 0.02, 0.36, '#e8b93a');
  container(k, t, low - 0.145, z, '#3b7a9e', true);
}

/** A transformer on its slab: ribbed tank, oil drum on top, three porcelain bushings, inside a kerb that holds the oil. */
export function transformer(k: Kit, x: number, z: number) {
  const c = '#8a969b';
  k.box(x, 0.02, z, 0.27, 0.01, 0.23, CONCRETE).rim(x, 0.03, z, 0.27, 0.23, '#b7b5aa', 0.012, 0.012);
  k.box(x, 0.045, z, 0.15, 0.115, 0.085, c).box(x, 0.16, z, 0.162, 0.008, 0.097, '#737f85');
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) k.box(x + (i - 4) * 0.0155, 0.052, z + s * 0.055, 0.004, 0.09, 0.026, '#98a4a9');
  const drum = new T.CylinderGeometry(0.018, 0.018, 0.1, 16);
  k.add(drum.rotateZ(Math.PI / 2).translate(x - 0.02, 0.212, z - 0.034), c).box(
    x - 0.02,
    0.166,
    z - 0.034,
    0.06,
    0.03,
    0.008,
    '#59636a',
  );
  for (const e of [-0.05, 0, 0.05]) {
    k.cyl(x + e, 0.168, z + 0.018, 0.005, 0.004, 0.062, '#7a4a34', 10);
    for (let i = 0; i < 4; i++) k.cyl(x + e, 0.176 + i * 0.012, z + 0.018, 0.011, 0.009, 0.003, '#8a5640', 12);
    k.cyl(x + e, 0.23, z + 0.018, 0.0025, 0.0025, 0.018, '#c9d0d2', 8);
  }
  k.box(x + 0.092, 0.05, z, 0.022, 0.06, 0.04, '#c3cace').box(x + 0.105, 0.075, z, 0.002, 0.016, 0.016, '#e8b93a');
}
