/**
 * Prototypes of the far discoveries (see proto.ts), each on its small square with its sign. Five families, one for each
 * field of research; within a family, the rank of the discovery decides the parts, their number, their lean and their light.
 */
import { eraHue, protoOf } from '@mandat/shared';
import * as T from 'three';
import { coat } from './cladding.ts';
import { rod } from './forge.ts';
import type { Kit } from './models.ts';
import { bed } from './squares.ts';

type V3 = [number, number, number];
const STEEL = '#dfe6eb',
  DARK = '#3b444b',
  RENDER = '#f0d7a4';
/** Numbers of a prototype, always the same for the same discovery. */
const draw = (seed: number) => {
  let s = (seed * 48271 + 11) % 2147483647;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 5; i++) r();
  return {
    r,
    int: (a: number, b: number) => a + Math.floor(r() * (b - a + 1)),
    of: (a: number, b: number) => a + r() * (b - a),
  };
};
const tint = (h: number, s: number, l: number) => new T.Color().setHSL(((h % 1) + 1) % 1, s, l).getHex();
const ring = (r: number, thick: number, arc = Math.PI * 2) =>
  new T.TorusGeometry(r, thick, 12, Math.max(14, Math.round(arc * 9)), arc);
/** A ball, or an egg, with enough sides to be round. */
const ball = (r: number, y = 1, z = 1) => {
  const n = r < 0.02 ? 10 : r < 0.035 ? 16 : 26,
    g = new T.SphereGeometry(r, n, Math.round(n * 0.62)).scale(1, y, z);
  g.userData.round = y === 1 && z === 1;
  return g;
};
/** Smooth normals of a bent sheet: Kit only keeps those of round things. */
const smooth = (g: T.BufferGeometry) => {
  g.userData.round = true;
  return g;
};

export function prototype(k: Kit, look: number) {
  const { f, n } = protoOf(look),
    q = draw(look + 1),
    hue = eraHue(n + 5),
    light = tint(hue, 0.75, 0.62),
    skin = tint(hue, 0.3, 0.72);
  // The square: paving, a step, a ring of light, a sign, benches and four beds.
  k.box(0, -1.2, 0, 0.98, 1.22, 0.98, '#cfcdc4');
  k.cyl(0, 0.02, 0, 0.36, 0.36, 0.012, '#e6dcc4', 48).cyl(0, 0.032, 0, 0.33, 0.33, 0.012, '#c9c4b6', 48);
  k.add(
    smooth(ring(0.337, 0.0035))
      .rotateX(Math.PI / 2)
      .translate(0, 0.036, 0),
    light,
    1,
  );
  // Low beds in the corners: a tree would hide what people come to see.
  for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) bed(k, x, z, 0.06, '#e8b84b', '#f2ecdc');
  k.bench(-0.44, 0, Math.PI / 2).bench(0.44, 0, -Math.PI / 2);
  k.box(0.2, 0.02, 0.43, 0.012, 0.07, 0.012, DARK).box(0.2, 0.075, 0.436, 0.13, 0.055, 0.008, '#22303a');
  k.box(0.2, 0.082, 0.4405, 0.115, 0.041, 0.002, light, 0.5);
  const top = 0.044;
  if (f === 'energy') energy(k, q, top, light, skin, n);
  else if (f === 'build') build(k, q, top, n);
  else if (f === 'move') move(k, q, top, light, skin, n);
  else if (f === 'life') life(k, q, top, light, hue, n);
  else work(k, q, top, light, skin);
}
type Draw = ReturnType<typeof draw>;

/** A core of light held by rings, a flower of mirrors around its boiler, or coils that climb. */
function energy(k: Kit, q: Draw, y: number, light: number, skin: number, n: number) {
  const kind = n % 3;
  if (kind === 0) {
    const h = q.of(0.3, 0.42),
      count = q.int(2, 5),
      r = q.of(0.17, 0.23);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      rod(
        k,
        [Math.sin(a) * 0.27, y, Math.cos(a) * 0.27],
        [Math.sin(a) * r * 0.9, h, Math.cos(a) * r * 0.9],
        0.012,
        STEEL,
        0.008,
        12,
      );
    }
    k.add(ball(0.06).translate(0, h, 0), light, 1);
    for (let i = 0; i < count; i++) {
      const g = smooth(ring(r - i * 0.022, 0.0085))
        .rotateX(Math.PI / 2 + (i ? q.of(-0.9, 0.9) : 0))
        .rotateY(q.of(0, 3));
      k.add(g.translate(0, h, 0), i % 2 ? skin : '#b4bfc6');
    }
    // Magnets clamped on the outer ring.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.box(Math.sin(a) * r, h - 0.016, Math.cos(a) * r, 0.03, 0.032, 0.022, i % 2 ? DARK : '#c98a3c', 0, a);
    }
  } else if (kind === 1) {
    const h = q.of(0.36, 0.5),
      petals = q.int(8, 14);
    k.cyl(0, y, 0, 0.035, 0.018, h, STEEL, 20).cyl(0, y + h, 0, 0.032, 0.032, 0.05, DARK, 20);
    k.add(ball(0.03).translate(0, y + h + 0.07, 0), light, 1);
    for (const [rad, up, s, m] of [
      [0.13, 0.55, 0.075, petals],
      [0.24, 0.3, 0.09, petals + 4],
    ])
      for (let i = 0; i < m; i++) {
        const a = (i / m) * Math.PI * 2,
          at: V3 = [Math.sin(a) * rad, y + h * up, Math.cos(a) * rad];
        rod(
          k,
          [at[0] * 0.25, y + h * up * 0.6, at[2] * 0.25],
          [at[0], at[1] - 0.004, at[2]],
          0.0035,
          '#8d979c',
          0.003,
          6,
        );
        k.add(
          new T.BoxGeometry(s * 0.72, 0.004, s)
            .rotateX(-0.75)
            .rotateY(a)
            .translate(...at),
          '#9fc3dc',
        );
        k.add(
          new T.BoxGeometry(s * 0.76, 0.003, s * 1.04)
            .rotateX(-0.75)
            .rotateY(a)
            .translate(at[0], at[1] - 0.004, at[2]),
          '#5d6970',
        );
      }
  } else {
    const h = q.of(0.5, 0.75),
      turns = q.int(3, 6),
      arms = q.int(2, 3);
    k.cyl(0, y, 0, 0.05, 0.03, h, skin, 24).cyl(0, y, 0, 0.09, 0.07, 0.04, DARK, 24);
    for (let a = 0; a < arms; a++) {
      const pts = Array.from({ length: turns * 12 + 1 }, (_, i) => {
        const t = i / (turns * 12),
          w = t * turns * Math.PI * 2 + (a / arms) * Math.PI * 2,
          r = 0.14 - t * 0.085;
        return new T.Vector3(Math.sin(w) * r, y + 0.05 + t * (h - 0.05), Math.cos(w) * r);
      });
      k.add(
        smooth(new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 14, 0.0065, 7)),
        a ? '#c98a3c' : light,
        a ? 0 : 0.8,
      );
    }
    k.add(ball(0.05).translate(0, y + h + 0.045, 0), light, 0.9);
    k.add(
      smooth(ring(0.075, 0.006))
        .rotateX(Math.PI / 2)
        .translate(0, y + h + 0.045, 0),
      STEEL,
    );
  }
}
/** A piece of tower that turns on itself, in the very material that was found: see cladding.ts. */
function build(k: Kit, q: Draw, y: number, n: number) {
  const sides = q.int(3, 7),
    floors = q.int(7, 12),
    twist = q.of(0.05, 0.2) * (q.r() < 0.5 ? -1 : 1),
    slim = q.of(0.025, 0.05),
    r = q.of(0.17, 0.21),
    each = 0.058,
    from = k.p.length;
  for (let i = 0; i < floors; i++) {
    const w = r * (1 - slim * i) * (1 + Math.sin(i * 0.9) * 0.03),
      a = twist * i,
      put = (g: T.BufferGeometry, c: string | number, glow = 0) =>
        k.add(g.rotateY(a).translate(0, y + i * each, 0), c, glow);
    put(new T.CylinderGeometry(w, w, each * 0.62, sides, 1, true).translate(0, each * 0.31, 0), RENDER);
    // Glazed band, lit from inside, then the slab that shades it.
    put(
      new T.CylinderGeometry(w * 0.93, w * 0.93, each * 0.32, sides, 1, true).translate(0, each * 0.78, 0),
      '#7fa6b8',
      0.12,
    );
    put(new T.CylinderGeometry(w * 1.05, w * 1.05, each * 0.07, sides).translate(0, each * 0.97, 0), '#eceeea');
  }
  coat(k, from, 0, 8 + n, false, n);
  k.cyl(0, y + floors * each, 0, r * 0.3, r * 0.3, 0.03, DARK, 20);
  rod(k, [0, y + floors * each, 0], [0, y + floors * each + 0.14, 0], 0.004, STEEL, 0.001, 8);
}
/** A craft that floats over its magnets: fuselage, canopy, fins and pods never twice the same. */
function move(k: Kit, q: Draw, y: number, light: number, skin: number, n: number) {
  const h = y + 0.13,
    long = q.of(0.2, 0.27),
    fat = q.of(0.055, 0.08),
    pods = q.int(1, 3) * 2,
    sweep = q.of(0.1, 0.8);
  for (const s of [-1, 1]) {
    k.box(s * 0.07, y, 0, 0.022, 0.028, 0.6, '#8d979c').box(s * 0.07, y + 0.028, 0, 0.014, 0.003, 0.58, light, 0.9);
  }
  for (const z of [-0.2, 0, 0.2]) k.box(0, y, z, 0.17, 0.014, 0.03, DARK);
  k.add(smooth(ball(fat, 0.72, long / fat)).translate(0, h, 0), skin);
  k.add(
    smooth(ball(fat * 0.7, 0.8, (long * 0.5) / (fat * 0.7))).translate(0, h + fat * 0.36, long * 0.24),
    '#1f3442',
    0.1,
  );
  k.add(new T.BoxGeometry(fat * 1.94, 0.005, long * 1.3).translate(0, h, 0), light, 0.7);
  for (const s of [-1, 1]) {
    const fin = new T.Shape();
    fin.moveTo(0, 0.09);
    fin.lineTo(0.13, 0.09 - sweep * 0.16);
    fin.lineTo(0.13, 0.04 - sweep * 0.16);
    fin.lineTo(0, -0.05);
    k.add(
      new T.ExtrudeGeometry(fin, { depth: 0.006, bevelEnabled: false })
        .rotateX(Math.PI / 2)
        .scale(s, 1, 1)
        .translate(s * fat * 0.8, h + 0.003, -long * 0.25),
      STEEL,
    );
  }
  if (n % 2) k.box(0, h + fat * 0.5, -long * 0.72, 0.006, 0.075, 0.06, STEEL);
  for (let i = 0; i < pods; i++) {
    const s = i % 2 ? 1 : -1,
      z = (Math.floor(i / 2) - (pods / 2 - 1) / 2) * 0.13;
    k.add(
      smooth(new T.CylinderGeometry(0.017, 0.022, 0.09, 16))
        .rotateX(Math.PI / 2)
        .translate(s * (fat + 0.03), h - 0.012, z),
      DARK,
    );
    k.add(
      smooth(new T.CylinderGeometry(0.014, 0.014, 0.006, 16))
        .rotateX(Math.PI / 2)
        .translate(s * (fat + 0.03), h - 0.012, z - 0.047),
      light,
      1,
    );
  }
}
/** A glass dome where something grows: a helix, a tree nobody planted, or the beds of a clinic to come. */
function life(k: Kit, q: Draw, y: number, light: number, hue: number, n: number) {
  const r = 0.25,
    frame = new T.IcosahedronGeometry(r, 1 + (n % 2)),
    P = frame.attributes.position,
    seen = new Set<string>(),
    key = (a: number[]) => a.map((v) => v.toFixed(3)).join();
  // Ribs of the dome, each edge once. The glass itself is not drawn: one sees what it protects.
  for (let i = 0; i < P.count; i += 3)
    for (const [a, b] of [
      [i, i + 1],
      [i + 1, i + 2],
      [i + 2, i],
    ]) {
      const [u, v] = [a, b].map((e) => [P.getX(e), P.getY(e), P.getZ(e)] as V3),
        id = [key(u), key(v)].sort().join('/');
      if (u[1] < -0.02 || v[1] < -0.02 || seen.has(id)) continue;
      seen.add(id);
      rod(k, [u[0], y + u[1], u[2]], [v[0], y + v[1], v[2]], 0.0035, '#f1f3f4', 0.0035, 6);
    }
  k.add(
    smooth(ring(r, 0.008))
      .rotateX(Math.PI / 2)
      .translate(0, y + 0.004, 0),
    STEEL,
  );
  const h = 0.19,
    steps = q.int(9, 13),
    turn = q.of(0.45, 0.75);
  if (n % 3 < 2) {
    const other = tint(hue + 0.4, 0.6, 0.6);
    for (let i = 0; i < steps; i++) {
      const a = i * turn,
        Y = y + 0.02 + (i / (steps - 1)) * h,
        at = (s: number): V3 => [Math.sin(a) * 0.055 * s, Y, Math.cos(a) * 0.055 * s];
      rod(k, at(-1), at(1), 0.003, '#dfe6eb', 0.003, 6);
      for (const s of [-1, 1]) k.add(ball(0.0125).translate(...at(s)), s > 0 ? light : other, 0.35);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.add(
        new T.IcosahedronGeometry(q.of(0.024, 0.04), 1).translate(Math.sin(a) * 0.16, y + 0.02, Math.cos(a) * 0.16),
        '#4c8248',
      );
    }
  } else {
    k.cyl(0, y, 0, 0.018, 0.01, 0.12, '#7a5a40', 12);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        d = 0.03 + (i % 3) * 0.028;
      k.add(
        new T.IcosahedronGeometry(q.of(0.032, 0.05), 1).translate(
          Math.sin(a) * d,
          y + 0.11 + (i % 4) * 0.022,
          Math.cos(a) * d,
        ),
        tint(hue + i * 0.012, 0.45, 0.42),
      );
    }
    for (let i = 0; i < 10; i++) {
      const a = i * 1.9;
      k.add(ball(0.007).translate(Math.sin(a) * 0.09, y + 0.09 + (i % 5) * 0.018, Math.cos(a) * 0.09), light, 1);
    }
  }
}
/** Arms around a table, busy with a piece of another world. */
function work(k: Kit, q: Draw, y: number, light: number, skin: number) {
  const arms = q.int(2, 4),
    piece = q.int(0, 2),
    lift = q.of(0.14, 0.2);
  k.cyl(0, y, 0, 0.1, 0.085, 0.05, DARK, 28).cyl(0, y + 0.05, 0, 0.095, 0.095, 0.008, light, 28, 0.8);
  const c: V3 = [0, y + 0.12, 0];
  k.add(
    (piece === 0
      ? new T.OctahedronGeometry(0.045)
      : piece === 1
        ? smooth(new T.TorusKnotGeometry(0.032, 0.009, 70, 10, 2, q.int(3, 5)))
        : new T.DodecahedronGeometry(0.042)
    ).translate(...c),
    skin,
  );
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + 0.6,
      [s, z] = [Math.sin(a), Math.cos(a)],
      foot: V3 = [s * 0.25, y, z * 0.25],
      hip: V3 = [s * 0.25, y + 0.06, z * 0.25],
      elbow: V3 = [s * 0.21, y + 0.06 + lift, z * 0.21],
      wrist: V3 = [s * 0.085, y + 0.19 + (i % 2) * 0.03, z * 0.085],
      hand: V3 = [s * 0.05, c[1] + 0.015, z * 0.05];
    k.cyl(foot[0], foot[1], foot[2], 0.036, 0.03, 0.05, '#8d979c', 20);
    k.add(ball(0.022).translate(...hip), DARK)
      .add(ball(0.018).translate(...elbow), DARK)
      .add(ball(0.013).translate(...wrist), DARK);
    rod(k, hip, elbow, 0.0165, '#e8a321', 0.013, 14);
    rod(k, elbow, wrist, 0.012, '#e8a321', 0.009, 14);
    rod(k, wrist, hand, 0.006, STEEL, 0.004, 8);
    k.add(ball(0.006).translate(...hand), light, 1);
  }
}
