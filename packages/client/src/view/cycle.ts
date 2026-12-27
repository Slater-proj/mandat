/** Bicycles, motorbikes and buses as they look from the pavement. Drawn in metres, then reduced to the scale of the town. */
import * as T from 'three';
import { METRES } from '../drive/scale.ts';
import { Body } from './shop.ts';

/** One metre, in cells. */
const METRE = 1 / METRES;
const DARK = '#1b1d20',
  IRON = '#9aa1a6';
export interface Motion {
  x: number;
  y: number;
  z: number;
  a: number;
  pitch: number;
  roll: number;
  v: number;
  steer: number;
}
export interface Hold {
  seat: T.Vector3;
  eye: T.Vector3;
  hands: { right: T.Matrix4; left: T.Matrix4 };
  feet?: { right: T.Vector3; left: T.Vector3 };
}
const PAINTS = ['#a8322a', '#23415e', '#2f5d46', '#d8d4c8', '#26282b', '#c98a2b', '#6b7f8c'];

/** Two wheels and whoever rides them. */
export class Cycle {
  readonly group = new T.Group();
  private wheels: T.Object3D[] = [];
  private fork = new T.Group();
  private crank = new T.Group();
  private turned = 0;
  private helmet: T.Object3D | null = null;
  /** Nobody on the saddle: no head in the helmet. */
  worn(on: boolean) {
    if (this.helmet) this.helmet.visible = on;
  }
  constructor(
    id: number,
    private motor: boolean,
    /** A light bike for rough ground: no lamp, no mirrors, knobs on the tyres. */
    rough = false,
  ) {
    const paint = PAINTS[id % PAINTS.length];
    (rough ? this.trail : motor ? this.motorbike : this.bicycle).call(this, paint);
    if (motor || id % 3) {
      // A helmet, where the head of the rider is.
      const h = new Body(),
        shell = new T.SphereGeometry(motor ? 0.155 : 0.135, 20, 14, 0, Math.PI * 2, 0, motor ? 2.2 : 1.5);
      shell.scale(0.92, 1, 1.12);
      h.add('paint', shell, rough ? '#e8e6de' : motor ? DARK : PAINTS[(id * 7) % PAINTS.length]);
      // Chin guard and peak of an off-road helmet.
      if (rough)
        h.box('paint', 0, 0.045, 0.19, 0.2, 0.018, 0.15, '#d2571e', -0.2)
          .box('paint', 0, -0.13, 0.15, 0.17, 0.06, 0.09, '#d2571e')
          .box('paint', 0, 0.12, -0.02, 0.05, 0.03, 0.24, '#d2571e');
      if (motor) h.box('glass', 0, -0.07, 0.13, 0.2, 0.11, 0.05, '#101418');
      const g = h.build();
      g.position.set(0, this.eye[0] + 0.035, this.eye[1] - 0.09);
      this.group.add(g);
      this.helmet = g;
    }
    this.group.add(this.fork);
    this.group.scale.setScalar(METRE);
  }
  /** Height and place of the eyes. */
  private get eye(): [number, number] {
    return this.motor ? [1.53, 0.12] : [1.68, 0.16];
  }
  private wheel(z: number, r: number, wide: number, into: T.Object3D, spokes: number, knobs = false) {
    const w = new Body(),
      tyre = new T.TorusGeometry(r - wide / 2, wide / 2, 10, 40);
    tyre.rotateY(Math.PI / 2);
    w.add('rubber', tyre, '#17181a');
    if (knobs)
      for (let i = 0; i < 26; i++)
        for (const s of i % 2 ? [0] : [-1, 1]) {
          const g = new T.BoxGeometry(wide * 0.3, 0.022, 0.03);
          g.translate(s * wide * 0.3, r - 0.004 - Math.abs(s) * wide * 0.1, 0);
          g.rotateX((i / 26) * Math.PI * 2);
          w.add('rubber', g, '#1b1c1e');
        }
    const rim = new T.TorusGeometry(r - wide * 1.05, wide * 0.22, 6, 40);
    rim.rotateY(Math.PI / 2);
    w.add('steel', rim, IRON).rod('steel', [-wide * 0.7, 0, 0], [wide * 0.7, 0, 0], r * 0.09, IRON);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2,
        s = i % 2 ? 1 : -1,
        l = r - wide;
      w.rod(
        'steel',
        [s * wide * 0.5, 0, 0],
        [0, Math.sin(a) * l, Math.cos(a) * l],
        spokes > 9 ? (knobs ? 0.0035 : 0.0022) : 0.011,
        IRON,
        undefined,
        spokes > 9 ? 3 : 6,
      );
    }
    const g = w.build();
    g.position.set(0, r, z);
    into.add(g);
    this.wheels.push(g);
  }
  private bicycle(c: string) {
    const b = new Body(),
      tube = (p: [number, number, number], q: [number, number, number], r = 0.016) => b.rod('paint', p, q, r, c);
    // Diamond frame: saddle, bottom bracket, head, rear hub.
    tube([0, 0.29, -0.06], [0, 0.88, -0.24]);
    tube([0, 0.29, -0.06], [0, 0.74, 0.35], 0.019);
    tube([0, 0.82, -0.22], [0, 0.86, 0.33]);
    for (const s of [-1, 1]) {
      tube([s * 0.045, 0.34, -0.5], [s * 0.03, 0.29, -0.08], 0.009);
      tube([s * 0.045, 0.34, -0.5], [s * 0.02, 0.8, -0.215], 0.008);
      b.rod('steel', [s * 0.05, 0.34, -0.5], [s * 0.05, 0.72, -0.62], 0.005, IRON);
    }
    b.rod('steel', [0, 0.86, -0.235], [0, 0.95, -0.26], 0.012, IRON)
      .slab(
        'matte',
        [
          [-0.4, 0.95],
          [-0.4, 0.985],
          [-0.13, 0.975],
          [-0.12, 0.96],
        ],
        0.13,
        DARK,
        0,
        0.014,
      )
      .box('steel', 0, 0.71, -0.55, 0.13, 0.014, 0.36, DARK)
      .box('lamp', 0, 0.66, -0.74, 0.05, 0.04, 0.02, '#d02a20');
    this.group.add(b.build());
    this.wheel(-0.5, 0.34, 0.035, this.group, 24);
    // Fork, handlebar, front wheel: they turn together.
    const f = new Body();
    for (const s of [-1, 1])
      f.rod('paint', [s * 0.045, 0.66, 0.02], [s * 0.05, 0.34, 0.17], 0.011, c)
        .rod('steel', [0, 0.98, -0.05], [s * 0.2, 1.0, -0.06], 0.011, IRON)
        .rod('steel', [s * 0.2, 1.0, -0.06], [s * 0.28, 1.0, -0.13], 0.011, IRON)
        .rod('rubber', [s * 0.24, 1.0, -0.095], [s * 0.3, 1.0, -0.148], 0.016, DARK);
    f.rod('steel', [0, 0.66, 0.02], [0, 0.98, -0.05], 0.015, IRON).box(
      'lamp',
      0,
      0.86,
      0.05,
      0.06,
      0.06,
      0.04,
      '#fff4d8',
    );
    this.fork.add(f.build());
    this.fork.position.set(0, 0, 0.36);
    this.wheel(0.17, 0.34, 0.035, this.fork, 24);
    const k = new Body()
      .rod('steel', [0.03, 0, 0], [0.036, 0, 0], 0.09, IRON, undefined, 24)
      .rod('steel', [-0.05, 0, 0], [0.05, 0, 0], 0.014, IRON);
    for (const s of [-1, 1])
      k.rod('steel', [s * 0.055, 0, 0], [s * 0.065, s * 0.17, 0], 0.01, IRON).box(
        'rubber',
        s * 0.11,
        s * 0.17 - 0.01,
        0,
        0.09,
        0.02,
        0.07,
        DARK,
      );
    this.crank.add(k.build());
    this.crank.position.set(0, 0.29, -0.06);
    this.group.add(this.crank);
  }
  private motorbike(c: string) {
    const b = new Body()
      .slab(
        'paint',
        [
          [-0.08, 0.72],
          [-0.04, 0.9],
          [0.12, 0.97],
          [0.34, 0.9],
          [0.36, 0.76],
        ],
        0.27,
        c,
        0,
        0.05,
      )
      .slab(
        'matte',
        [
          [-0.78, 0.8],
          [-0.72, 0.87],
          [-0.3, 0.79],
          [0.02, 0.83],
          [0.02, 0.74],
          [-0.5, 0.71],
        ],
        0.25,
        DARK,
        0,
        0.03,
      )
      .slab(
        'paint',
        [
          [-0.86, 0.79],
          [-0.8, 0.84],
          [-0.42, 0.75],
          [-0.42, 0.62],
        ],
        0.19,
        c,
        0,
        0.03,
      )
      .box('steel', 0, 0.3, 0.06, 0.3, 0.26, 0.34, '#5d6368')
      .box('steel', 0, 0.24, -0.16, 0.26, 0.26, 0.2, '#44494d')
      .box('lamp', 0, 0.74, -0.9, 0.13, 0.05, 0.03, '#d02a20')
      .box('matte', 0, 0.55, -0.93, 0.16, 0.12, 0.01, '#e8e6dc');
    for (let i = 0; i < 5; i++) b.box('steel', 0, 0.44 + i * 0.045, 0.1, 0.33, 0.014, 0.24, IRON);
    for (const s of [-1, 1])
      b.rod('steel', [s * 0.09, 0.31, -0.68], [s * 0.1, 0.42, -0.1], 0.026, '#3a3f44')
        .rod('steel', [s * 0.12, 0.36, -0.6], [s * 0.12, 0.72, -0.48], 0.022, IRON)
        .rod('rubber', [s * 0.13, 0.34, -0.12], [s * 0.27, 0.34, -0.12], 0.014, DARK);
    b.rod('steel', [-0.14, 0.5, 0.2], [-0.16, 0.2, 0.14], 0.026, IRON)
      .rod('steel', [-0.16, 0.2, 0.14], [-0.17, 0.27, -0.4], 0.028, IRON)
      .rod('steel', [-0.17, 0.27, -0.4], [-0.19, 0.42, -0.86], 0.046, IRON, 0.052);
    this.group.add(b.build());
    this.wheel(-0.7, 0.31, 0.14, this.group, 6);
    const f = new Body();
    for (const s of [-1, 1])
      f.rod('steel', [s * 0.1, 0.98, -0.06], [s * 0.1, 0.31, 0.26], 0.024, IRON)
        .rod('steel', [0, 1.03, -0.06], [s * 0.3, 1.05, -0.14], 0.013, DARK)
        .rod('rubber', [s * 0.27, 1.048, -0.13], [s * 0.4, 1.055, -0.175], 0.02, DARK)
        .rod('steel', [s * 0.24, 1.05, -0.12], [s * 0.3, 1.24, -0.1], 0.006, DARK)
        .box('mirror', s * 0.32, 1.22, -0.1, 0.13, 0.08, 0.02, '#8c979e');
    const lamp = new T.SphereGeometry(0.1, 18, 12);
    lamp.scale(1, 1, 0.8);
    lamp.translate(0, 0.86, 0.12);
    f.add('steel', lamp, DARK).rod('lamp', [0, 0.86, 0.15], [0, 0.86, 0.21], 0.078, '#fff4d8');
    f.slab(
      'paint',
      [
        [0.04, 0.63],
        [0.26, 0.66],
        [0.46, 0.58],
        [0.44, 0.55],
        [0.26, 0.625],
        [0.05, 0.6],
      ],
      0.15,
      c,
      0,
      0.008,
    );
    this.fork.add(f.build());
    this.fork.position.set(0, 0, 0.46);
    this.wheel(0.26, 0.31, 0.11, this.fork, 6);
  }
  /** Motocross bike: a slim tank, one long seat, high mudguards, long forks and a number plate. */
  private trail() {
    const c = '#d2571e',
      b = new Body()
        .slab(
          'paint',
          [
            [-0.02, 0.8],
            [0.02, 0.93],
            [0.16, 0.97],
            [0.32, 0.9],
            [0.36, 0.72],
            [0.2, 0.62],
          ],
          0.17,
          c,
          0,
          0.04,
        )
        .slab(
          'matte',
          [
            [-0.66, 0.9],
            [-0.6, 0.94],
            [0.0, 0.92],
            [0.08, 0.95],
            [0.05, 0.86],
            [-0.6, 0.85],
          ],
          0.15,
          DARK,
          0,
          0.025,
        )
        // Tail mudguard, kicked up.
        .slab(
          'paint',
          [
            [-0.42, 0.84],
            [-0.68, 0.87],
            [-0.98, 0.98],
            [-0.98, 0.965],
            [-0.66, 0.83],
            [-0.42, 0.78],
          ],
          0.14,
          '#ece9e1',
          0,
          0.006,
        )
        .box('steel', 0, 0.31, 0.03, 0.2, 0.24, 0.28, '#5d6368')
        .box('steel', 0, 0.33, -0.2, 0.17, 0.2, 0.2, '#44494d')
        .rod('steel', [0, 0.52, 0.06], [0, 0.74, 0.13], 0.075, '#767c80');
    for (let i = 0; i < 5; i++) b.box('steel', 0, 0.55 + i * 0.036, 0.085, 0.2, 0.01, 0.19, IRON);
    for (const s of [-1, 1])
      b.slab(
        'paint',
        [
          [0.02, 0.66],
          [0.06, 0.8],
          [0.42, 0.86],
          [0.44, 0.78],
          [0.24, 0.6],
        ],
        0.03,
        c,
        s * 0.13,
        0.006,
      )
        .slab(
          'paint',
          [
            [-0.55, 0.66],
            [-0.52, 0.82],
            [-0.2, 0.84],
            [-0.24, 0.66],
          ],
          0.02,
          '#ece9e1',
          s * 0.1,
          0.005,
        )
        // Swing arm, spring, frame, wide foot pegs.
        .rod('steel', [s * 0.085, 0.33, -0.69], [s * 0.07, 0.42, -0.14], 0.024, '#9aa0a4')
        .rod('steel', [s * 0.07, 0.28, 0.2], [s * 0.04, 0.88, 0.36], 0.018, '#3a3f44')
        .rod('steel', [s * 0.07, 0.28, 0.2], [s * 0.07, 0.3, -0.2], 0.018, '#3a3f44')
        .box('steel', s * 0.18, 0.4, -0.15, 0.13, 0.018, 0.055, IRON);
    b.rod('steel', [0, 0.46, -0.32], [0, 0.78, -0.16], 0.045, '#d8b32a', 0.045, 12)
      .rod('steel', [0.08, 0.6, 0.16], [0.15, 0.42, 0.27], 0.024, '#8b7f70')
      .rod('steel', [0.15, 0.42, 0.27], [0.14, 0.6, -0.12], 0.026, '#8b7f70')
      .rod('steel', [0.14, 0.6, -0.12], [0.13, 0.76, -0.66], 0.05, '#9aa0a4', 0.042);
    this.group.add(b.build());
    this.wheel(-0.7, 0.33, 0.11, this.group, 16, true);
    const f = new Body();
    for (const s of [-1, 1])
      f.rod('steel', [s * 0.09, 1.0, -0.07], [s * 0.09, 0.62, 0.11], 0.027, '#c9a23a')
        .rod('steel', [s * 0.09, 0.66, 0.09], [s * 0.09, 0.33, 0.25], 0.021, '#9aa0a4')
        .rod('steel', [0, 1.04, -0.07], [s * 0.26, 1.06, -0.13], 0.014, DARK)
        .rod('rubber', [s * 0.25, 1.058, -0.128], [s * 0.4, 1.06, -0.175], 0.019, DARK)
        .box('paint', s * 0.34, 1.02, -0.09, 0.16, 0.1, 0.02, '#ece9e1', 0, s * 0.3);
    f.box('paint', 0, 0.86, 0.06, 0.2, 0.2, 0.015, '#f0eee6', -0.35)
      .box('matte', 0, 0.91, 0.072, 0.025, 0.1, 0.006, '#17191b', -0.35)
      .slab(
        'paint',
        [
          [-0.02, 0.76],
          [0.2, 0.8],
          [0.5, 0.74],
          [0.62, 0.68],
          [0.62, 0.668],
          [0.48, 0.722],
          [0.2, 0.775],
          [-0.02, 0.735],
        ],
        0.12,
        c,
        0,
        0.006,
      );
    this.fork.add(f.build());
    this.fork.position.set(0, 0, 0.46);
    this.wheel(0.26, 0.33, 0.1, this.fork, 16, true);
  }
  update(m: Motion, dt: number) {
    const g = this.group;
    g.position.set(m.x, m.y, m.z);
    g.rotation.set(m.pitch, m.a, m.roll, 'YXZ');
    const step = (m.v * dt) / METRE;
    for (const w of this.wheels) w.rotation.x += step / 0.33;
    this.fork.rotation.y = -m.steer;
    // Two and a half turns of the wheel for one of the pedals.
    this.turned += step / 0.33 / 2.6;
    this.crank.rotation.x = this.turned;
  }
  /** Where the rider sits, and what hands and feet hold, in the world. */
  driver(): Hold {
    this.group.updateMatrixWorld(true);
    const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(this.group.matrixWorld),
      [y, z] = this.eye,
      bar = this.motor ? [0.34, 1.055, -0.155] : [0.27, 1.0, -0.12],
      hand = (s: number) =>
        new T.Matrix4()
          .makeBasis(
            new T.Vector3(-s, 0.1, 0).normalize(),
            new T.Vector3(0, 1, 0.2).normalize(),
            new T.Vector3(0, -0.2, 1).normalize(),
          )
          .setPosition(s * bar[0], bar[1] + 0.03, bar[2] - 0.07)
          .premultiply(this.fork.matrixWorld),
      foot = (s: number) => {
        if (this.motor) return at(s * 0.2, 0.44, -0.16);
        const a = this.turned;
        return at(s * 0.11, 0.29 + s * 0.17 * Math.cos(a) + 0.1, -0.06 + s * 0.17 * Math.sin(a) - 0.09);
      };
    return {
      seat: at(0, 0, -0.2),
      eye: at(0, y, z),
      hands: { right: hand(-1), left: hand(1) },
      feet: { right: foot(-1), left: foot(1) },
    };
  }
  dispose() {
    scrap(this.group);
  }
}
const scrap = (g: T.Group) => {
  g.removeFromParent();
  g.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
};

/** A town bus with its doors, seats, poles and tinted glass. In tenths of a cell. */
export class Coach {
  readonly group = new T.Group();
  private wheels: T.Object3D[] = [];
  private front: T.Object3D[] = [];
  constructor(id: number) {
    const c = ['#1f7f74', '#b8402f', '#2b4f86', '#d9a02c'][id % 4],
      b = new Body(),
      W = 1.46,
      L = 4.7;
    b.box('matte', 0, 0.2, 0, W - 0.1, 0.16, L - 0.2, DARK)
      .box('paint', 0, 0.3, 0, W, 0.54, L, c)
      .box('paint', 0, 1.42, 0, W, 0.2, L, '#e6e7e3')
      .box('matte', 0, 0.8, 0, W - 0.12, 0.03, L - 0.12, '#3b3f44')
      .box('paint', 0, 1.6, -0.7, 0.9, 0.12, 1.5, '#d4d7d6')
      .box('paint', 0, 1.6, 1.0, 0.8, 0.08, 0.7, '#d4d7d6');
    // Pillars, then glass between them.
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 7; i++)
        b.box(
          'matte',
          s * (W / 2 - 0.03),
          0.82,
          -L / 2 + 0.06 + (i / 7) * (L - 0.12),
          0.05,
          0.62,
          i % 7 ? 0.05 : 0.1,
          DARK,
        );
      b.box('glass', s * (W / 2 - 0.012), 0.83, 0, 0.012, 0.6, L - 0.2, '#26323a')
        .box('paint', s * (W / 2 + 0.002), 0.42, 0, 0.012, 0.05, L - 0.1, '#e6e7e3')
        .box('matte', s * 0.52, 0.42, L / 2 + 0.004, 0.26, 0.15, 0.02, DARK)
        .box('lamp', s * 0.52, 0.45, L / 2 + 0.014, 0.2, 0.09, 0.02, '#fff4d8')
        .box('lamp', s * 0.6, 0.5, -L / 2 - 0.008, 0.12, 0.26, 0.02, '#c8281e')
        .rod('matte', [s * 0.7, 1.4, L / 2 - 0.02], [s * 0.86, 1.3, L / 2 + 0.16], 0.018, DARK)
        .box('mirror', s * 0.88, 1.02, L / 2 + 0.16, 0.13, 0.27, 0.04, '#8c979e');
      for (let i = 0; i < 6; i++)
        b.box('matte', s * 0.42, 0.83, -1.9 + i * 0.6, 0.42, 0.06, 0.3, '#2f5b80').box(
          'matte',
          s * 0.42,
          0.88,
          -2.04 + i * 0.6,
          0.42,
          0.32,
          0.05,
          '#2f5b80',
          -0.1,
        );
      b.rod('steel', [s * 0.18, 0.83, -0.4], [s * 0.18, 1.42, -0.4], 0.014, '#d9b32b').rod(
        'steel',
        [s * 0.18, 1.36, -1.9],
        [s * 0.18, 1.36, 1.6],
        0.012,
        '#d9b32b',
      );
    }
    // Doors on the side of the pavement, to the right of a machine that looks towards +z.
    for (const z of [1.72, -0.35]) {
      b.box('matte', -(W / 2 + 0.004), 0.28, z, 0.02, 1.14, 0.72, DARK);
      for (const s of [-1, 1]) b.box('glass', -(W / 2 + 0.016), 0.36, z + s * 0.175, 0.01, 1.0, 0.3, '#2d3a42');
    }
    b.box('glass', 0, 0.76, L / 2 + 0.002, W - 0.14, 0.66, 0.014, '#26323a')
      .box('glass', 0, 0.86, -L / 2 - 0.002, W - 0.2, 0.5, 0.014, '#26323a')
      .box('matte', 0, 1.43, L / 2 + 0.006, 1.0, 0.15, 0.014, '#0d0e10')
      .box('lamp', 0, 1.46, L / 2 + 0.014, 0.8, 0.085, 0.01, '#ff9d2e')
      .box('matte', 0, 0.22, L / 2, W - 0.04, 0.13, 0.08, DARK)
      .box('matte', 0, 0.22, -L / 2, W - 0.04, 0.13, 0.08, DARK)
      .box('matte', 0, 0.38, L / 2 + 0.01, 0.4, 0.09, 0.01, '#e8e6dc')
      .rod('matte', [-0.3, 0.75, L / 2 + 0.03], [0.05, 1.2, L / 2 + 0.03], 0.012, DARK)
      .rod('matte', [0.3, 0.75, L / 2 + 0.03], [0.62, 1.2, L / 2 + 0.03], 0.012, DARK);
    this.group.add(b.build());
    for (const [s, z] of [
      [-1, 1.5],
      [1, 1.5],
      [-1, -1.5],
      [1, -1.5],
    ]) {
      const w = new Body()
          .rod('rubber', [-0.11, 0, 0], [0.11, 0, 0], 0.28, '#17181a', undefined, 32)
          .rod('steel', [-0.115, 0, 0], [0.115, 0, 0], 0.17, '#a7adb2', undefined, 24),
        g = new T.Group();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283;
        w.rod(
          'matte',
          [s * 0.11, Math.sin(a) * 0.11, Math.cos(a) * 0.11],
          [s * 0.125, Math.sin(a) * 0.11, Math.cos(a) * 0.11],
          0.018,
          DARK,
        );
      }
      const r = w.build();
      g.add(r);
      g.position.set(s * 0.64, 0.28, z);
      this.group.add(g);
      this.wheels.push(r);
      if (z > 0) this.front.push(g);
      // The arch above the wheel.
      const arch = new T.TorusGeometry(0.31, 0.035, 8, 20, Math.PI);
      arch.rotateY(Math.PI / 2);
      arch.translate(s * (W / 2), 0.28, z);
      this.group.add(new Body().add('matte', arch, DARK).build(false));
    }
    this.group.scale.setScalar(0.1);
  }
  update(m: Motion, dt: number) {
    this.group.position.set(m.x, m.y, m.z);
    this.group.rotation.set(m.pitch, m.a, m.roll, 'YXZ');
    for (const w of this.wheels) w.rotation.x += (m.v * dt) / 0.028;
    for (const f of this.front) f.rotation.y = -m.steer;
  }
  driver(): Hold {
    this.group.updateMatrixWorld(true);
    const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(this.group.matrixWorld),
      hand = (s: number) =>
        new T.Matrix4()
          .makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-s, 0, 0), new T.Vector3(0, 0, 1))
          .setPosition(0.4 + s * 0.17, 1.0, 1.98)
          .premultiply(this.group.matrixWorld);
    return { seat: at(0.4, 0.4, 1.6), eye: at(0.4, 1.36, 1.68), hands: { right: hand(-1), left: hand(1) } };
  }
  dispose() {
    scrap(this.group);
  }
}
