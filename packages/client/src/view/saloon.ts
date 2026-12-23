/** The resident's own car, from outside and from the driver's seat. */
import * as T from 'three';
import type { Car } from '../drive/car.ts';
import { Body } from './shop.ts';

const COLOURS = ['#9c2a25', '#27517f', '#e6e7e4', '#30343a', '#5b7a5c', '#c9a23b', '#7d858c'],
  DARK = '#17191c',
  TRIM = '#26292d',
  CREAM = '#8d8272';
export class Saloon {
  readonly group = new T.Group();
  private front: T.Group[] = [];
  private wheels: T.Object3D[] = [];
  private helm: T.Object3D;
  private needle: T.Object3D;
  private big = new T.Group();
  /** Simple hands on the wheel, until the driver has a real body. */
  private fists: T.Object3D;
  private stop: T.MeshStandardMaterial;
  private roll = 0;
  constructor(id: number) {
    const c = COLOURS[id % COLOURS.length],
      // Drawn ten times too large, then reduced, so that the edges stay round.
      big = this.big,
      b = new Body();
    // Lower body, with its waistline, then the pillars and the roof: the cabin is really hollow.
    b.slab(
      'paint',
      [
        [0.52, 0.24],
        [0.52, 0.77],
        [1.2, 0.66],
        [1.4, 0.5],
        [1.41, 0.24],
      ],
      1.3,
      c,
      0,
      0.045,
    )
      .slab(
        'paint',
        [
          [-1.38, 0.24],
          [-1.42, 0.5],
          [-1.36, 0.74],
          [-1.12, 0.785],
          [-1.12, 0.24],
        ],
        1.3,
        c,
        0,
        0.045,
      )
      .box('matte', 0, 0.14, 0, 1.18, 0.14, 2.56, DARK)
      .slab(
        'paint',
        [
          [-0.86, 1.2],
          [-0.72, 1.25],
          [0.02, 1.25],
          [0.14, 1.2],
        ],
        1.06,
        c,
        0,
        0.02,
      );
    for (const s of [-1, 1]) {
      b.slab(
        'paint',
        [
          [-1.2, 0.24],
          [-1.2, 0.785],
          [-0.7, 0.79],
          [0.6, 0.77],
          [0.6, 0.24],
        ],
        0.07,
        c,
        s * 0.614,
        0.02,
      );
      b.rod('paint', [s * 0.6, 0.77, 0.66], [s * 0.5, 1.215, 0.12], 0.032, c)
        .rod('paint', [s * 0.6, 0.78, -1.14], [s * 0.5, 1.215, -0.83], 0.05, c)
        .rod('matte', [s * 0.615, 0.78, -0.3], [s * 0.52, 1.215, -0.34], 0.032, DARK)
        .rod('steel', [s * 0.625, 0.79, 0.62], [s * 0.625, 0.79, -1.1], 0.012, '#c3c8cc')
        .box('matte', s * 0.655, 0.27, 0, 0.02, 0.07, 1.6, DARK)
        .box('steel', s * 0.664, 0.66, 0.02, 0.018, 0.025, 0.15, '#c3c8cc')
        .box('steel', s * 0.664, 0.66, -0.72, 0.018, 0.025, 0.15, '#c3c8cc')
        .box('matte', s * 0.654, 0.32, 0.4, 0.004, 0.44, 0.012, DARK)
        .box('matte', s * 0.654, 0.32, -0.33, 0.004, 0.44, 0.012, DARK)
        .box('paint', s * 0.7, 0.8, 0.5, 0.13, 0.09, 0.07, c)
        .box('glass', s * 0.7, 0.81, 0.463, 0.11, 0.07, 0.006, '#dfe8ec')
        .box('lamp', s * 0.48, 0.5, 1.37, 0.27, 0.1, 0.05, '#fdf6e4', -0.25)
        .box('lamp', s * 0.52, 0.5, 1.405, 0.1, 0.03, 0.03, '#ffb85c')
        // Side windows.
        .add(
          'glass',
          pane([s * 0.605, 0.79, 0.58], [s * 0.605, 0.79, -0.28], [s * 0.515, 1.2, -0.32], [s * 0.515, 1.2, 0.12]),
          '#30444c',
        )
        .add(
          'glass',
          pane([s * 0.605, 0.79, -0.32], [s * 0.6, 0.79, -1.06], [s * 0.515, 1.2, -0.82], [s * 0.515, 1.2, -0.36]),
          '#30444c',
        );
      // Wheel arches.
      for (const z of [0.86, -0.86]) {
        const g = new T.CylinderGeometry(0.3, 0.3, 0.05, 26);
        g.rotateZ(Math.PI / 2);
        g.translate(s * 0.635, 0.27, z);
        b.add('matte', g, '#0c0d0e');
      }
    }
    b.add('glass', pane([-0.57, 0.775, 0.7], [0.57, 0.775, 0.7], [0.49, 1.215, 0.13], [-0.49, 1.215, 0.13]), '#30444c')
      .add(
        'glass',
        pane([-0.55, 0.785, -1.18], [0.55, 0.785, -1.18], [0.48, 1.215, -0.86], [-0.48, 1.215, -0.86]),
        '#30444c',
      )
      .box('matte', 0, 0.42, 1.4, 0.62, 0.11, 0.05, DARK)
      .box('steel', 0, 0.55, 1.4, 0.13, 0.05, 0.04, '#d0d4d8')
      .box('matte', 0, 0.22, 1.39, 1.2, 0.11, 0.08, TRIM)
      .box('matte', 0, 0.22, -1.39, 1.2, 0.13, 0.08, TRIM)
      .box('matte', 0, 0.28, 1.435, 0.36, 0.075, 0.01, '#f2f3ee')
      .box('matte', 0, 0.46, -1.425, 0.36, 0.075, 0.01, '#f2f3ee')
      .rod('steel', [0.4, 0.18, -1.38], [0.4, 0.18, -1.46], 0.034, '#8a8f94');
    // Inside: floor, dashboard, dials, seats, mirror.
    b.box('matte', 0, 0.8, 0.52, 1.1, 0.07, 0.36, TRIM, 0.05)
      .box('matte', 0, 0.68, 0.42, 1.1, 0.15, 0.2, '#33363b')
      .box('matte', 0, 0.63, 0.2, 0.15, 0.13, 0.5, TRIM)
      .box('matte', 0.28, 0.855, 0.37, 0.3, 0.06, 0.12, DARK)
      .box('lamp', 0, 0.735, 0.314, 0.17, 0.1, 0.006, '#2d5a78')
      .rod('steel', [0, 0.75, 0.1], [0, 0.86, 0.06], 0.012, '#9aa0a5')
      .rod('matte', [0, 0.85, 0.065], [0, 0.89, 0.05], 0.027, DARK)
      .box('matte', 0, 1.13, 0.17, 0.22, 0.06, 0.02, DARK)
      .box('steel', 0, 1.137, 0.158, 0.2, 0.046, 0.006, '#cfd8de');
    for (const x of [0.28, 0.21, 0.35])
      if (x !== 0.28) b.rod('lamp', [x, 0.888, 0.309], [x, 0.888, 0.306], 0.026, '#dfe6ea');
    for (const [x, z] of [
      [-0.28, -0.32],
      [0.28, -0.32],
      [0, -0.95],
    ])
      b.box('matte', x, 0.4, z + 0.02, x ? 0.4 : 1.0, 0.16, 0.42, CREAM).box(
        'matte',
        x,
        0.52,
        z - 0.2,
        x ? 0.4 : 1.0,
        0.6,
        0.13,
        CREAM,
        -0.14,
      );
    for (const x of [-0.28, 0.28]) b.box('matte', x, 1.1, -0.57, 0.2, 0.11, 0.07, CREAM);
    big.add(b.build());
    // Steering wheel, on the left: +x faces the driver's left hand, because the car looks towards +z.
    const h = new Body(),
      rim = new T.TorusGeometry(0.145, 0.0145, 10, 34);
    h.add('matte', rim, DARK)
      .box('matte', 0, -0.035, 0, 0.085, 0.07, 0.03, TRIM)
      .box('matte', 0, -0.012, 0, 0.27, 0.024, 0.014, TRIM)
      .box('matte', 0, -0.135, 0, 0.024, 0.12, 0.014, TRIM);
    const own = new Body();
    for (const s of [-1, 1])
      own
        .rod('matte', [s * 0.143, 0.0, -0.01], [s * 0.136, 0.06, -0.012], 0.028, '#c08a66')
        .rod('matte', [s * 0.143, 0.01, -0.02], [s * 0.19, -0.16, -0.32], 0.032, '#3f5f86', 0.046);
    this.helm = h.build(false);
    this.fists = own.build(false);
    this.helm.add(this.fists);
    const tilt = new T.Group();
    tilt.add(this.helm);
    tilt.position.set(0.28, 0.79, 0.23);
    tilt.rotation.x = 0.42;
    this.needle = new Body().box('lamp', 0, 0, 0, 0.004, 0.021, 0.002, '#ff3b1f').build(false);
    this.needle.position.set(0.35, 0.888, 0.304);
    // Rear lights brighten under braking.
    this.stop = new T.MeshStandardMaterial({
      color: '#7a1512',
      emissive: '#ff2a18',
      emissiveIntensity: 0.3,
      roughness: 0.3,
    });
    for (const s of [-1, 1]) {
      const m = new T.Mesh(new T.BoxGeometry(0.24, 0.1, 0.04), this.stop);
      m.position.set(s * 0.49, 0.62, -1.4);
      big.add(m);
    }
    big.add(tilt, this.needle);
    for (const [s, z] of [
      [-1, 0.86],
      [1, 0.86],
      [-1, -0.86],
      [1, -0.86],
    ]) {
      const w = new Body()
        .rod('rubber', [-0.09, 0, 0], [0.09, 0, 0], 0.25, '#17181a', undefined, 30)
        .rod('steel', [-0.094, 0, 0], [0.094, 0, 0], 0.165, '#a7adb2', undefined, 24);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.283;
        w.box('matte', s * 0.095, Math.sin(a) * 0.1 - 0.025, Math.cos(a) * 0.1, 0.008, 0.05, 0.05, DARK);
      }
      const r = w.build(),
        k = new T.Group();
      k.add(r);
      k.position.set(s * 0.59, 0.25, z);
      big.add(k);
      this.wheels.push(r);
      if (z > 0) this.front.push(k);
    }
    big.scale.setScalar(0.095);
    this.group.add(big);
  }
  update(c: Pick<Car, 'x' | 'y' | 'z' | 'a' | 'v' | 'pitch' | 'roll' | 'steer'>, dt: number, braking: boolean) {
    const g = this.group;
    g.position.set(c.x, c.y, c.z);
    g.rotation.set(c.pitch, c.a, c.roll, 'YXZ');
    this.roll += (c.v * dt) / 0.0238;
    for (const w of this.wheels) w.rotation.x = this.roll;
    for (const f of this.front) f.rotation.y = -c.steer;
    this.helm.rotation.z = c.steer * 4.5;
    this.needle.rotation.z = 2.2 - Math.min(1, Math.abs(c.v) / 3.3) * 4.4;
    this.stop.emissiveIntensity = braking ? 2.4 : 0.3;
  }
  /** Where the driver sits and what their hands hold, in the world. */
  driver() {
    this.fists.visible = false;
    this.group.updateMatrixWorld(true);
    const hand = (s: number) =>
      new T.Matrix4()
        .makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-s, 0, 0), new T.Vector3(-s * 0.35, 0.1, 0.93).normalize())
        .setPosition(s * 0.158, 0.05, -0.062)
        .premultiply(this.helm.matrixWorld);
    return {
      seat: new T.Vector3(0.28, 0.2, -0.3).applyMatrix4(this.big.matrixWorld),
      hands: { right: hand(-1), left: hand(1) },
      eye: new T.Vector3(0.28, 1.08, -0.3).applyMatrix4(this.big.matrixWorld),
    };
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    this.stop.dispose();
  }
}
/** A flat pane between four corners. */
function pane(...p: [number, number, number][]) {
  const g = new T.BufferGeometry();
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 1, 2, 0, 2, 3].flatMap((i) => p[i]),
      3,
    ),
  );
  g.setAttribute('uv', new T.Float32BufferAttribute(new Array(12).fill(0), 2));
  g.computeVertexNormals();
  return g;
}
