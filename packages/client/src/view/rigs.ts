/** The machines one can drive, in separate parts so that every joint moves. All face +z, wheels on the ground at y = 0. */

import * as T from 'three';
import { type Digger, SPECS } from '../drive/digger.ts';
import { Body, Ram, tyre } from './shop.ts';
import { hue } from './site.ts';

const YELLOW = '#f0a512',
  SHADE = '#c27f0c',
  DARK = '#24272b',
  STEEL = '#8d9398',
  IRON = '#5a5f64',
  WHITE = '#d8dde0',
  EARTH = '#5d3f27';
/** Bucket seen from the side. Its lip is the origin, the opening looks towards +z. */
const bucket = (w: number, h: number, d: number, teeth: number) => {
  const b = new Body(true),
    curve: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 0.62;
    curve.push([-d * 0.45 - Math.sin(a) * d * 0.55, h * 0.5 - Math.cos(a) * h * 0.5]);
  }
  const back: [number, number][] = [
    [0, 0],
    ...curve,
    [-d * 0.72, h],
    ...curve.map(([z, y]) => [z * 0.93, y * 0.93 + h * 0.035] as [number, number]).reverse(),
    [0, 0.007],
  ];
  b.slab('steel', back, w, IRON, 0, 0);
  const side: [number, number][] = [[0, 0], ...curve, [-d * 0.72, h], [-d * 0.2, h * 0.62]];
  for (const s of [-1, 1]) b.slab('paint', side, 0.012, SHADE, (s * w) / 2, 0.002);
  b.box('steel', 0, -0.003, -0.006, w + 0.008, 0.009, 0.026, STEEL);
  for (let i = 0; i < teeth; i++) {
    const x = ((i + 0.5) / teeth - 0.5) * w * 0.95;
    b.box('steel', x, -0.004, 0.014, 0.014, 0.011, 0.03, '#b3b7ba').box(
      'steel',
      x,
      -0.002,
      0.034,
      0.008,
      0.006,
      0.02,
      '#d5d8da',
    );
  }
  return b.build();
};
/** Heap on board: a rough dome that grows with the load. */
const heap = (w: number, d: number) => {
  const g = new T.IcosahedronGeometry(0.5, 4),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      n = 1 + 0.12 * Math.sin(x * 13 + z * 9) * Math.cos(y * 11) + 0.06 * Math.sin(x * 41) * Math.sin(z * 37 + y * 20);
    p.setXYZ(i, x * w * n, Math.max(0, y) * n, z * d * n);
  }
  g.computeVertexNormals();
  return new Body(true).add('earth', g, EARTH).build();
};
/** Earth on board has the colour of the layer it was dug from. */
const stain = (heap: T.Object3D, tone: number) =>
  heap.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    // Its own material, made the first time: the others keep the colour of topsoil.
    if (m.userData.of !== m.material) m.userData.of = m.material = (m.material as T.MeshLambertMaterial).clone();
    const c = hue(tone);
    (m.material as T.MeshLambertMaterial).color.setRGB(c.r / BROWN.r, c.g / BROWN.g, c.b / BROWN.b);
  });
const BROWN = new T.Color(EARTH);
/** Steel arm along +z, of length 1, deeper in the middle. */
const beam = (w: number, h0: number, h1: number, c = YELLOW) =>
  new Body(true)
    .slab(
      'paint',
      [
        [0, -h0 / 2],
        [0.35, -h1 / 2 - 0.004],
        [1, -h0 * 0.38],
        [1, h0 * 0.38],
        [0.4, h1 / 2 + 0.01],
        [0, h0 / 2],
      ],
      w,
      c,
    )
    .rod('steel', [-w * 0.7, 0, 0], [w * 0.7, 0, 0], h0 * 0.3, STEEL)
    .rod('steel', [-w * 0.7, 0, 1], [w * 0.7, 0, 1], h0 * 0.28, STEEL)
    .build();
/** Arms work in the air: less mud than on the chassis. */
const boom = (w: number, h0: number, h1: number, c = YELLOW) => high(beam(w, h0, h1, c), 0.13);
/** What the driver holds: two joysticks, a steering wheel, or a wheel in front and sticks behind. */
type Gear = 'sticks' | 'wheel' | 'both';
/** Dirt gathers near the ground: tells a part drawn around its own origin how high it really stands. */
const high = <O extends T.Object3D>(o: O, y: number) => {
  for (const m of o.children as T.Mesh[]) {
    m.geometry.translate(0, y, 0);
    m.position.y -= y;
  }
  return o;
};
/** Seat, wheel and simple driver, the floor of the cab being at y = 0 and its middle at z = 0. */
const fittings = (l: number, gear: Gear) => {
  const b = new Body(true),
    chair = new Body(),
    people = new Body(),
    s = -l * 0.14;
  // Drawn around its own axis: on a backhoe, it turns to face the arm.
  chair
    .box('matte', 0, 0.012, -0.004, 0.075, 0.034, 0.07, '#2a2d31')
    .box('matte', 0, 0.044, -0.004, 0.082, 0.012, 0.08, '#3a3f45')
    .box('matte', 0, 0.05, -0.044, 0.078, 0.092, 0.014, '#3a3f45', -0.1);
  if (gear !== 'wheel')
    for (const a of [-1, 1])
      b.box('matte', a * 0.062, 0.0, s + 0.02, 0.024, 0.058, 0.075, '#23262a').box(
        'matte',
        a * 0.062,
        0.056,
        s + 0.012,
        0.026,
        0.007,
        0.06,
        '#3a3f45',
      );
  if (gear !== 'sticks') {
    // Dashboard and its dials, low enough to see the bucket.
    b.box('matte', 0, 0.0, l * 0.42, 0.1, 0.075, 0.026, '#1d2024')
      .box('matte', 0, 0.07, l * 0.415, 0.112, 0.014, 0.036, '#2a2d31')
      .rod('steel', [0, 0.05, l * 0.38], [0, 0.082, l * 0.3], 0.005, IRON);
    for (const a of [-1, 0, 1])
      b.rod('lamp', [a * 0.028, 0.0755, l * 0.404], [a * 0.028, 0.086, l * 0.4], 0.008, '#dfe8d8');
  }
  // Pedals.
  for (const a of [-1, 1]) b.box('steel', a * 0.022, 0.006, l * 0.33, 0.016, 0.004, 0.026, IRON, -0.5);
  people
    .box('matte', 0, 0.05, s, 0.056, 0.074, 0.034, '#e35b26', 0.06)
    .rod('matte', [0, 0.12, s], [0, 0.133, s + 0.002], 0.009, '#c98f68');
  for (const a of [-1, 1])
    people
      .rod('matte', [a * 0.033, 0.115, s], [a * 0.046, 0.078, s + 0.025], 0.0095, '#e35b26', 0.008)
      .rod('matte', [a * 0.046, 0.078, s + 0.025], [a * 0.05, 0.09, s + 0.055], 0.008, '#e35b26', 0.007)
      .rod('matte', [a * 0.016, 0.055, s], [a * 0.02, 0.052, s + 0.055], 0.013, '#2d3b55', 0.011)
      .rod('matte', [a * 0.02, 0.052, s + 0.055], [a * 0.02, 0.008, s + 0.066], 0.011, '#2d3b55', 0.009);
  const head = new T.SphereGeometry(0.019, 16, 12);
  head.scale(0.94, 1.12, 1);
  head.translate(0, 0.15, s + 0.003);
  const hat = new T.SphereGeometry(0.0235, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  hat.translate(0, 0.155, s + 0.001);
  people.add('matte', head, '#c98f68').add('paint', hat, '#f4f4f0');
  return [high(b.build(), 0.24), people.build(), chair.build()] as const;
};
/** Cab with real windows. `tight`: a boom moves along its right side, nothing may stick out there. The panes are apart: from the seat, a clean windscreen is one nobody sees. */
const cab = (w: number, h: number, l: number, frame = YELLOW, tight = false) => {
  const b = new Body(true),
    glass = new Body(),
    W = w / 2,
    L = l / 2;
  b.box('paint', 0, h - 0.004, 0, w + 0.026, 0.02, l + 0.04, frame)
    .box('matte', 0, h - 0.009, 0, w - 0.01, 0.006, l - 0.01, '#4a4d50')
    .box('matte', 0, -0.004, 0, w, 0.01, l, DARK);
  for (const a of [-1, 1]) {
    b.rod('paint', [a * W, 0, L], [a * W * 0.95, h, L * 0.86], 0.0065, DARK)
      .rod('paint', [a * W, 0, -L], [a * W, h, -L], 0.0065, DARK)
      .rod('paint', [a * W, h * 0.24, L * 0.98], [a * W, h * 0.24, -L], 0.004, DARK)
      .box('paint', a * W, 0, 0, 0.008, h * 0.24, l, frame)
      .box('lamp', a * W * 0.72, h + 0.014, L * 0.95, 0.024, 0.015, 0.014, '#fff4d8');
    glass.box('glass', a * W, h * 0.25, 0, 0.002, h * 0.74, l * 0.93, '#b8d3dc');
    if (tight && a < 0) continue;
    b.rod('steel', [a * (W + 0.02), 0.05, L * 0.6], [a * (W + 0.02), 0.14, L * 0.6], 0.003, STEEL)
      .rod('steel', [a * W, h * 0.72, L], [a * (W + 0.03), h * 0.72, L * 1.05], 0.0025, IRON)
      .box('matte', a * (W + 0.03), h * 0.58, L * 1.05, 0.026, 0.046, 0.006, DARK)
      .box('mirror', a * (W + 0.03), h * 0.58 + 0.002, L * 1.05 - 0.0035, 0.023, 0.042, 0.001, '#ffffff', 0, a * 0.25);
  }
  glass
    .box('glass', 0, h * 0.1, L * 0.95, w * 0.94, h * 0.88, 0.002, '#b8d3dc', -0.05)
    .box('glass', 0, h * 0.3, -L, w * 0.94, h * 0.66, 0.002, '#b8d3dc');
  b.rod('lamp', [W * 0.6, h + 0.014, -L * 0.5], [W * 0.6, h + 0.034, -L * 0.5], 0.01, '#ff8a1c')
    // Wiper, parked at the bottom of the windscreen.
    .rod('matte', [-W * 0.5, h * 0.13, L * 1.0], [W * 0.45, h * 0.17, L * 1.0], 0.0022, '#111');
  return [high(b.build(), 0.2), glass.build()] as const;
};
/** Frame of a track: sprocket, idler, rollers. The shoes are drawn apart since they run. */
const TRACK = { x: 0.185, l: 0.4, r: 0.05, w: 0.092 };
const crawler = (k: Body, x = TRACK.x) => {
  for (const s of [-1, 1]) {
    k.box('paint', s * x, 0.032, 0, 0.05, 0.034, TRACK.l * 0.92, SHADE).box(
      'paint',
      s * x,
      0.103,
      0,
      TRACK.w * 0.9,
      0.006,
      TRACK.l * 0.7,
      DARK,
    );
    for (const [z, r] of [
      [-0.2, 0.042],
      [0.2, 0.042],
      [-0.12, 0.018],
      [-0.06, 0.018],
      [0, 0.018],
      [0.06, 0.018],
      [0.12, 0.018],
    ])
      k.rod(
        'steel',
        [s * (x - 0.034), r > 0.03 ? TRACK.r : 0.026, z],
        [s * (x + 0.034), r > 0.03 ? TRACK.r : 0.026, z],
        r,
        IRON,
        r,
        16,
      );
    for (const z of [-0.2, 0.2])
      k.rod('paint', [s * (x + 0.034), TRACK.r, z], [s * (x + 0.041), TRACK.r, z], 0.022, SHADE);
  }
};

export class Rig {
  readonly group = new T.Group();
  /** What would stand in the way of the driver's eyes. */
  private seat: T.Object3D[] = [];
  private wheels: { m: T.Object3D; r: number; front: boolean }[] = [];
  private lifts = new T.Group();
  private scoop = new T.Group();
  private pile: T.Object3D | null = null;
  /** Everything that turns with the arm. */
  private post = new T.Group();
  private boom: T.Object3D | null = null;
  private stick!: T.Object3D;
  private claw = new T.Group();
  private armPile!: T.Object3D;
  private bed: T.Group | null = null;
  private pads: T.InstancedMesh | null = null;
  private rams: Ram[] = [];
  constructor(private d: Digger) {
    this.group.add(this.lifts, this.scoop, this.post);
    this[d.kind]();
  }
  private put(o: T.Object3D | Body, to: T.Object3D = this.group) {
    const m = o instanceof Body ? o.build() : o;
    to.add(m);
    return m;
  }
  /** Floor of the cab, and what the driver holds. */
  private booth = new T.Group();
  private panes: T.Object3D | null = null;
  private sticks: T.Object3D[] = [];
  private helm: T.Object3D | null = null;
  private chair: T.Object3D | null = null;
  private room = 0.2;
  private cabin(
    [x, y, z]: [number, number, number],
    [w, h, l]: [number, number, number],
    gear: Gear,
    to: T.Object3D = this.group,
    shell = true,
  ) {
    const [inside, man, chair] = fittings(l, gear);
    chair.position.z = -l * 0.14;
    this.chair = chair;
    this.room = l;
    this.booth.position.set(x, y, z);
    this.booth.add(inside, man, chair);
    this.seat.push(man);
    if (shell) {
      const [box, panes] = cab(w, h, l, YELLOW, this.d.kind === 'shovel');
      this.booth.add(box, panes);
      this.panes = panes;
    }
    const s = -l * 0.14,
      // The sticks of a backhoe stand behind the seat, which turns round.
      turned = gear === 'both' ? -1 : 1;
    if (gear !== 'wheel')
      for (const a of [-1, 1]) {
        const g = new T.Group();
        g.add(
          new Body()
            .rod('steel', [0, 0, 0], [0, 0.026, 0], 0.0026, STEEL)
            .rod('matte', [0, 0.022, 0], [0, 0.046, 0.002], 0.0056, '#121315', 0.0046)
            .box('lamp', 0, 0.045, 0.002, 0.003, 0.002, 0.003, '#d33')
            .build(),
        );
        g.position.set(a * 0.062 * turned, 0.06, s + 0.036 * turned);
        this.sticks.push(g);
        this.booth.add(g);
      }
    if (gear !== 'sticks') {
      const rim = new T.TorusGeometry(0.032, 0.0036, 10, 36),
        g = new T.Group();
      g.add(
        new Body()
          .add('matte', rim, '#17191b')
          .box('matte', 0, -0.004, 0, 0.06, 0.007, 0.004, '#22262a')
          .rod('matte', [0, 0, -0.004], [0, 0, 0.006], 0.009, '#22262a')
          .build(),
      );
      g.position.set(0, 0.086, l * 0.29);
      g.rotation.order = 'YXZ';
      g.rotation.x = 1.05;
      this.helm = g;
      this.booth.add(g);
    }
    to.add(this.booth);
  }
  /** Where the driver sits, looks from, and what their hands hold, in the world. `eye`: where the head really is. */
  driver() {
    this.group.updateMatrixWorld(true);
    const back = this.d.tool === 'arm' && this.d.kind === 'loader',
      s = -this.room * 0.14,
      base = new T.Matrix4()
        .makeRotationY(back ? Math.PI : 0)
        .setPosition(0, 0, s)
        .premultiply(this.booth.matrixWorld),
      at = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(base),
      round = (a: number) =>
        // A hand at a quarter to three.
        new T.Matrix4()
          .makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-a, 0, 0), new T.Vector3(-a * 0.35, 0.1, 0.93).normalize())
          .setPosition(a * 0.032, 0.008, -0.007)
          .premultiply(this.helm!.matrixWorld),
      over = (k: number, a: number) =>
        new T.Matrix4()
          .makeBasis(
            new T.Vector3(-a, 0.25, 0).normalize(),
            new T.Vector3(a * 0.55, 0.8, -0.2).normalize(),
            new T.Vector3(-a * 0.2, -0.3, 0.93).normalize(),
          )
          .setPosition(a * 0.006, 0.05, -0.009)
          .premultiply(
            new T.Matrix4()
              .extractRotation(base)
              .setPosition(new T.Vector3().setFromMatrixPosition(this.sticks[k].matrixWorld)),
          ),
      hold = this.sticks.length && (!this.helm || back),
      m = base.elements;
    // Right hand on the side of -x.
    return {
      seat: at(0, 0.048, 0),
      eye: at(0, 0.158, 0.014),
      a: Math.atan2(m[8], m[10]),
      hands: hold ? { right: over(0, -1), left: over(1, 1) } : { right: round(-1), left: round(1) },
    };
  }
  private wheel(x: number, z: number, r: number, w: number, rim = '#e9e4d8', lugs = 14, front = z > 0) {
    const m = new T.Group();
    m.add(tyre(r, w, rim, lugs));
    m.position.set(x, r, z);
    m.rotation.order = 'YXZ';
    this.group.add(m);
    this.wheels.push({ m, r, front });
  }
  private ram(r: number, to: T.Object3D = this.group) {
    const q = new Ram(r);
    to.add(q.group);
    this.rams.push(q);
  }
  private loader() {
    const k = new Body(true)
      .box('matte', 0, 0.09, 0, 0.17, 0.07, 0.62, DARK)
      .slab(
        'paint',
        [
          [0.06, 0.15],
          [0.33, 0.15],
          [0.335, 0.23],
          [0.3, 0.262],
          [0.06, 0.285],
        ],
        0.165,
        YELLOW,
      )
      .box('matte', 0, 0.165, 0.333, 0.12, 0.062, 0.006, '#15171a')
      .rod('steel', [0.052, 0.26, 0.24], [0.052, 0.36, 0.235], 0.0075, IRON)
      .rod('matte', [0, 0.28, 0.16], [0, 0.31, 0.16], 0.016, DARK)
      .box('paint', 0, 0.15, -0.1, 0.23, 0.032, 0.27, SHADE)
      .box('paint', 0, 0.07, -0.33, 0.27, 0.14, 0.045, YELLOW)
      .box('steel', 0, 0.12, -0.36, 0.25, 0.018, 0.02, STEEL);
    for (let i = 0; i < 5; i++) k.box('steel', 0, 0.172 + i * 0.011, 0.337, 0.11, 0.003, 0.003, IRON);
    for (const s of [-1, 1]) {
      k.box('lamp', s * 0.06, 0.228, 0.325, 0.026, 0.018, 0.01, '#fff4d8').box(
        'paint',
        s * 0.17,
        0.262,
        -0.17,
        0.1,
        0.014,
        0.2,
        YELLOW,
      );
      // Stabilisers folded on both sides of the arm.
      k.rod('paint', [s * 0.15, 0.24, -0.35], [s * 0.17, 0.07, -0.35], 0.013, YELLOW).box(
        'steel',
        s * 0.17,
        0.052,
        -0.35,
        0.075,
        0.012,
        0.075,
        IRON,
      );
      this.wheel(s * 0.165, 0.21, 0.078, 0.062);
      this.wheel(s * 0.178, -0.17, 0.128, 0.092);
      const a = this.put(boom(0.02, 0.034, 0.05), this.lifts);
      a.position.x = s * 0.118;
      this.ram(0.011);
    }
    this.put(k);
    this.cabin([0, 0.182, -0.09], [0.205, 0.2, 0.22], 'both');
    this.put(bucket(SPECS.loader.wide * 2, 0.13, 0.14, 8), this.scoop);
    this.pile = this.put(heap(SPECS.loader.wide * 1.8, 0.16), this.scoop);
    this.limb(0.034, 0.24, 4);
  }
  /** The digging arm: boom, stick, bucket and their rams. */
  private limb(w: number, wide: number, teeth: number) {
    const A = this.d.arm!;
    this.post.position.set(0, 0.16, -A.pivot);
    if (A.back) this.put(new Body(true).rod('paint', [0, -0.08, 0], [0, 0.09, 0], 0.03, SHADE), this.post);
    this.boom = this.put(boom(w, 0.045, 0.062), this.post);
    this.stick = this.put(boom(w * 0.8, 0.036, 0.044), this.post);
    this.put(bucket(wide, A.back ? 0.12 : 0.15, A.back ? 0.11 : 0.14, teeth), this.claw);
    this.armPile = this.put(heap(wide * 0.95, A.back ? 0.12 : 0.15), this.claw);
    this.post.add(this.claw);
    this.ram(w * 0.4, this.post);
    this.ram(w * 0.36, this.post);
  }
  private shoes(x: number = TRACK.x) {
    const g = new Body(true)
      .box('steel', 0, 0, 0, TRACK.w, 0.01, 0.026, '#43484d')
      .box('steel', 0, -0.007, 0, TRACK.w, 0.009, 0.006, '#565b60')
      .build();
    const m = g.children[0] as T.Mesh;
    this.pads = new T.InstancedMesh(m.geometry, m.material, 72);
    this.pads.castShadow = this.pads.receiveShadow = true;
    this.pads.frustumCulled = false;
    this.pads.userData.x = x;
    this.group.add(this.pads);
  }
  private dozer() {
    const k = new Body(true)
      .box('matte', 0, 0.075, 0, 0.26, 0.08, 0.46, DARK)
      .slab(
        'paint',
        [
          [-0.03, 0.14],
          [0.27, 0.14],
          [0.275, 0.215],
          [0.25, 0.23],
          [-0.03, 0.262],
        ],
        0.17,
        YELLOW,
      )
      .box('matte', 0, 0.148, 0.274, 0.14, 0.062, 0.006, '#15171a')
      .box('paint', 0, 0.15, -0.2, 0.25, 0.05, 0.12, YELLOW)
      .rod('steel', [0.062, 0.24, 0.15], [0.062, 0.36, 0.147], 0.008, IRON)
      .rod('matte', [-0.055, 0.235, 0.16], [-0.055, 0.268, 0.16], 0.014, DARK);
    for (let i = 0; i < 5; i++) k.box('steel', 0, 0.154 + i * 0.011, 0.279, 0.13, 0.003, 0.003, IRON);
    crawler(k);
    // Ripper at the back.
    for (const s of [-1, 0, 1]) k.box('steel', s * 0.08, 0.05, -0.31, 0.014, 0.12, 0.022, IRON, 0.2);
    k.box('paint', 0, 0.13, -0.29, 0.22, 0.03, 0.03, SHADE);
    for (const s of [-1, 1]) {
      k.box('lamp', s * 0.055, 0.226, 0.258, 0.026, 0.018, 0.012, '#fff4d8').box(
        'paint',
        s * TRACK.x,
        0.115,
        -0.06,
        0.1,
        0.012,
        0.3,
        YELLOW,
      );
      const a = this.put(boom(0.024, 0.036, 0.04, SHADE), this.lifts);
      a.position.x = s * 0.25;
      this.ram(0.01);
    }
    this.put(k);
    this.cabin([0, 0.205, -0.13], [0.2, 0.2, 0.2], 'sticks');
    this.shoes();
    const w = SPECS.dozer.wide * 2,
      b = new Body(true),
      face: [number, number][] = [];
    for (let i = 0; i <= 8; i++)
      face.push([-Math.sin((i / 8) * Math.PI) * 0.032 + (i / 8) * 0.012, 0.012 + (i / 8) * 0.2]);
    b.slab(
      'paint',
      [...face, ...face.map(([z, y]) => [z - 0.014, y] as [number, number]).reverse()],
      w,
      YELLOW,
      0,
      0.002,
    ).box('steel', 0, -0.004, 0.002, w + 0.004, 0.026, 0.01, STEEL, -0.15);
    for (const s of [-1, 1])
      b.slab(
        'paint',
        [
          [0.012, 0],
          [0.03, 0.09],
          [0.012, 0.215],
          [-0.05, 0.19],
          [-0.05, 0.02],
        ],
        0.012,
        SHADE,
        (s * w) / 2,
      );
    for (const s of [-0.6, -0.2, 0.2, 0.6]) b.box('paint', (s * w) / 2, 0.03, -0.05, 0.014, 0.15, 0.03, SHADE);
    this.put(b, this.scoop);
    this.pile = this.put(heap(w * 0.92, 0.22), this.scoop);
  }
  private shovel() {
    const k = new Body(true)
      .box('matte', 0, 0.06, 0, 0.27, 0.05, 0.2, DARK)
      .rod('steel', [0, 0.1, 0], [0, 0.135, 0], 0.1, IRON, 0.1, 24);
    crawler(k);
    this.put(k);
    this.shoes();
    this.limb(0.044, 0.3, 5);
    const h = new Body(true)
      .box('paint', 0, -0.025, -0.07, 0.3, 0.03, 0.42, SHADE)
      .slab(
        'paint',
        [
          [-0.29, 0.0],
          [-0.02, 0.0],
          [-0.02, 0.105],
          [-0.24, 0.12],
          [-0.29, 0.09],
        ],
        0.3,
        YELLOW,
      )
      .box('matte', 0, 0.02, -0.293, 0.2, 0.06, 0.006, '#15171a')
      .rod('steel', [-0.1, 0.11, -0.18], [-0.1, 0.18, -0.183], 0.009, IRON)
      .box('paint', -0.11, 0.0, 0.08, 0.075, 0.075, 0.13, YELLOW)
      .box('steel', 0, 0.0, 0.1, 0.066, 0.05, 0.05, IRON);
    for (let i = 0; i < 6; i++) h.box('steel', 0.151, 0.03 + i * 0.011, -0.16, 0.003, 0.003, 0.14, IRON);
    const house = this.put(h, this.post);
    house.userData.house = true;
    // The cab sits on the left of the boom, as on real ones.
    this.cabin([0.1, 0.0, 0.055], [0.13, 0.2, 0.19], 'sticks', this.post);
  }
  private truck() {
    const k = new Body(true)
      .box('matte', 0, 0.105, -0.04, 0.12, 0.04, 0.78, DARK)
      // A hollow cab: lower half, pillars, roof.
      .slab(
        'paint',
        [
          [0.385, 0.12],
          [0.402, 0.12],
          [0.409, 0.236],
          [0.396, 0.24],
        ],
        0.28,
        WHITE,
        0,
        0.003,
      )
      .box('paint', 0, 0.12, 0.177, 0.28, 0.13, 0.012, WHITE)
      .box('paint', 0, 0.368, 0.272, 0.284, 0.018, 0.2, WHITE)
      .box('matte', 0, 0.12, 0.29, 0.27, 0.008, 0.21, DARK)
      .rod('paint', [0.132, 0.25, 0.18], [0.132, 0.37, 0.18], 0.007, WHITE)
      .rod('paint', [-0.132, 0.25, 0.18], [-0.132, 0.37, 0.18], 0.007, WHITE)
      .rod('paint', [0.134, 0.236, 0.4], [0.13, 0.372, 0.365], 0.0055, WHITE)
      .rod('paint', [-0.134, 0.236, 0.4], [-0.13, 0.372, 0.365], 0.0055, WHITE)
      .box('matte', 0, 0.19, 0.372, 0.266, 0.045, 0.045, '#1d2024')
      .rod('matte', [-0.1, 0.245, 0.408], [-0.01, 0.25, 0.408], 0.0022, '#111')
      .rod('matte', [0.02, 0.245, 0.408], [0.11, 0.25, 0.408], 0.0022, '#111')
      .box('matte', 0, 0.13, 0.405, 0.2, 0.065, 0.008, '#15171a')
      .box('paint', 0, 0.075, 0.395, 0.29, 0.05, 0.04, DARK)
      .rod('steel', [0.12, 0.12, 0.145], [0.12, 0.42, 0.145], 0.009, STEEL)
      .rod('lamp', [0, 0.388, 0.27], [0, 0.405, 0.27], 0.011, '#ff8a1c')
      .box('matte', 0.11, 0.075, 0.03, 0.06, 0.06, 0.12, '#3c4248');
    for (const s of [-1, 1]) {
      k.box('lamp', s * 0.11, 0.14, 0.407, 0.036, 0.024, 0.008, '#fff4d8')
        .box('paint', s * 0.137, 0.12, 0.29, 0.007, 0.115, 0.21, WHITE)
        .box('matte', s * 0.165, 0.25, 0.365, 0.014, 0.06, 0.024, DARK)
        .box('paint', s * 0.142, 0.21, 0.23, 0.004, 0.006, 0.026, DARK);
      this.wheel(s * 0.145, 0.27, 0.078, 0.052, '#c9ced1', 12, true);
      for (const z of [-0.17, -0.34]) this.wheel(s * 0.135, z, 0.078, 0.086, '#c9ced1', 12, false);
    }
    this.put(k);
    this.cabin([0.062, 0.13, 0.272], [0.28, 0.24, 0.2], 'wheel', this.group, false);
    const g = new Body()
      .box('glass', 0, 0.236, 0.384, 0.258, 0.138, 0.002, '#9fb9c4', -0.25)
      .box('glass', 0.138, 0.24, 0.275, 0.002, 0.126, 0.18, '#9fb9c4')
      .box('glass', -0.138, 0.24, 0.275, 0.002, 0.126, 0.18, '#9fb9c4');
    this.panes = this.put(g);
    // Tipping bed, hinged at the back.
    this.bed = new T.Group();
    this.bed.position.set(0, 0.155, -0.41);
    const b = new Body(true)
      .box('steel', 0, 0, 0.28, 0.32, 0.014, 0.56, IRON)
      .box('paint', 0, 0, 0.555, 0.32, 0.22, 0.014, YELLOW)
      .box('paint', 0, 0.215, 0.6, 0.3, 0.012, 0.1, YELLOW)
      .box('paint', 0, 0.01, 0.0, 0.31, 0.15, 0.012, SHADE);
    for (const s of [-1, 1]) {
      b.box('paint', s * 0.16, 0, 0.28, 0.012, 0.19, 0.56, YELLOW).box(
        'paint',
        s * 0.163,
        0.18,
        0.28,
        0.024,
        0.018,
        0.56,
        SHADE,
      );
      for (let i = 0; i < 6; i++) b.box('paint', s * 0.168, 0.01, 0.04 + i * 0.095, 0.012, 0.17, 0.014, SHADE);
    }
    this.put(b, this.bed);
    this.pile = this.put(heap(0.3, 0.52), this.bed);
    this.group.add(this.bed);
    this.ram(0.016);
  }
  private roller() {
    const k = new Body(true)
      .box('matte', 0, 0.12, -0.02, 0.15, 0.05, 0.3, DARK)
      .slab(
        'paint',
        [
          [-0.33, 0.13],
          [-0.1, 0.13],
          [-0.1, 0.27],
          [-0.28, 0.25],
          [-0.33, 0.21],
        ],
        0.24,
        YELLOW,
      )
      .box('matte', 0, 0.15, -0.332, 0.15, 0.06, 0.005, '#15171a')
      .rod('steel', [0.07, 0.25, -0.24], [0.07, 0.33, -0.243], 0.008, IRON)
      .box('paint', 0, 0.105, 0.05, 0.38, 0.04, 0.03, YELLOW)
      .box('paint', 0, 0.105, 0.36, 0.38, 0.04, 0.03, YELLOW)
      .box('steel', 0, 0.165, 0.345, 0.32, 0.008, 0.02, IRON);
    for (const s of [-1, 1]) {
      k.box('paint', s * 0.185, 0.085, 0.205, 0.016, 0.055, 0.34, YELLOW).box(
        'lamp',
        s * 0.13,
        0.15,
        0.37,
        0.028,
        0.02,
        0.01,
        '#fff4d8',
      );
      this.wheel(s * 0.145, -0.2, 0.115, 0.085, '#e9e4d8', 14, false);
    }
    this.put(k);
    const m = new T.Group(),
      drum = new Body(true).rod('steel', [-0.17, 0, 0], [0.17, 0, 0], 0.115, STEEL, 0.115, 36);
    for (const s of [-1, 1])
      drum
        .rod('paint', [s * 0.171, 0, 0], [s * 0.175, 0, 0], 0.05, SHADE)
        .box('steel', s * 0.172, 0.05, 0.05, 0.006, 0.02, 0.02, IRON);
    m.add(drum.build());
    m.position.set(0, 0.115, 0.205);
    this.group.add(m);
    this.wheels.push({ m, r: 0.115, front: false });
    this.cabin([0, 0.17, -0.02], [0.2, 0.21, 0.19], 'wheel');
  }
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private ex = new T.Vector3(1, 0, 0);
  private feel = { go: 0, turn: 0, lift: 0 };
  /** `x0, z0`: corner of the site on the map. `alone`: nobody on board. `real`: a scanned driver sits there already. */
  update(x0: number, z0: number, seat: boolean, alone = false, real = false) {
    const d = this.d,
      g = this.group,
      s = d.spec,
      f = s.cap ? d.load / s.cap : 0;
    g.position.set(x0 + d.x, d.y, z0 + d.z);
    g.rotation.set(d.pitch, d.a, d.roll, 'YXZ');
    for (const m of this.seat) m.visible = !seat && !alone && !real;
    if (this.panes) this.panes.visible = !seat;
    if (this.chair) this.chair.rotation.y = d.kind === 'loader' && d.tool === 'arm' ? Math.PI : 0;
    // Levers follow the hand, not the order.
    const f1 = this.feel,
      q = d.ask;
    for (const k of ['go', 'turn', 'lift'] as const) f1[k] += ((alone ? 0 : q[k]) - f1[k]) * 0.18;
    this.sticks[0]?.rotation.set(-f1.lift * 0.32, 0, 0);
    this.sticks[1]?.rotation.set(f1.go * 0.32, 0, -f1.turn * 0.32);
    if (this.helm) this.helm.rotation.z = d.steer * 3.4;
    // A running engine shakes the whole machine, a little more when it strains.
    if (!alone) {
      const t = performance.now() / 1000;
      g.position.y += Math.sin(t * 83) * 0.0003 * (1 + d.effort * 1.6);
      g.rotation.z += Math.sin(t * 71) * 0.0006 * (1 + d.effort * 1.4);
    }
    for (const w of this.wheels)
      w.m.rotation.set(d.roller / w.r, w.front && d.kind !== 'loader' ? -d.steer : w.front ? -d.steer * 0.7 : 0, 0);
    if (this.pads) this.tracks(d);
    if (this.pile) {
      this.pile.visible = f > 0.03;
      stain(this.pile, d.tone);
    }
    if (d.kind === 'loader' || d.kind === 'dozer') this.front(d, f);
    if (this.bed) {
      this.bed.rotation.x = -d.tilt * 0.95;
      this.pile!.position.set(0, 0.012, 0.28 - d.tilt * 0.1);
      this.pile!.scale.set(0.8 + 0.2 * f, 0.02 + 0.42 * f, 0.6 + 0.4 * f);
      const c = Math.cos(d.tilt * 0.95),
        n = Math.sin(d.tilt * 0.95);
      this.rams[0].set(0, 0.12, -0.02, 0, 0.155 + 0.36 * n, -0.41 + 0.36 * c);
    }
    if (this.boom) this.reach(d, d.kind === 'loader' ? 2 : 0);
  }
  /** Lift arms run from the chassis to the back of the bucket. */
  private front(d: Digger, f: number) {
    const dozer = d.kind === 'dozer',
      hy = dozer ? 0.09 : 0.24,
      hz = dozer ? 0 : 0.0,
      ty = d.lift + 0.06,
      tz = d.spec.nose - (dozer ? 0.05 : 0.14);
    this.lifts.position.set(0, hy, hz);
    this.lifts.rotation.x = -Math.atan2(ty - hy, tz - hz);
    this.lifts.scale.z = Math.hypot(ty - hy, tz - hz);
    this.scoop.position.set(0, d.lift, d.spec.nose);
    this.scoop.rotation.x = dozer ? d.tilt * 0.35 : -0.12 - Math.min(1, f) * 0.22 + d.tilt * 1.35;
    this.pile!.position.set(0, 0.012, dozer ? 0.07 : -0.075);
    this.pile!.scale.set(0.5 + 0.5 * f, 0.03 + 0.24 * f, 0.55 + 0.45 * f);
    for (const k of [0, 1]) {
      const x = (k ? 1 : -1) * (dozer ? 0.1 : 0.118);
      if (dozer) this.rams[k].set(x, 0.24, 0.2, x, d.lift + 0.15, d.spec.nose - 0.05);
      else this.rams[k].set(x, 0.13, 0.03, x, hy + (ty - hy) * 0.55 - 0.015, hz + (tz - hz) * 0.55);
    }
  }
  /** Two-bone arm: shoulder at the pivot, elbow found by the law of cosines. */
  private reach(d: Digger, r: number) {
    const big = d.kind === 'shovel',
      H = this.d.arm!;
    this.post.rotation.y = H.back + d.swing;
    const A = big ? 0.82 : 0.5,
      // The stick is telescopic: folded, the arm stays below the roof light.
      B = big ? 0.72 : Math.min(0.75, Math.max(0.42, d.reach * 0.72)),
      x0 = big ? 0.1 : 0,
      wx = d.reach - 0.02 - x0,
      wy = d.drop - 0.16 + 0.12,
      L = Math.min(A + B - 0.01, Math.max(0.12, Math.hypot(wx, wy))),
      up = Math.atan2(wy, wx) + Math.acos(Math.min(1, Math.max(-1, (A * A + L * L - B * B) / (2 * A * L)))),
      ez = x0 + Math.cos(up) * A,
      ey = Math.sin(up) * A,
      dx = 0;
    this.boom!.position.set(dx, 0, x0);
    this.boom!.scale.z = A;
    this.boom!.rotation.x = -up;
    this.stick.position.set(dx, ey, ez);
    this.stick.scale.z = Math.hypot(wx + x0 - ez, wy - ey);
    this.stick.rotation.x = -Math.atan2(wy - ey, wx + x0 - ez);
    this.claw.position.set(dx, d.drop - 0.16, d.reach);
    const h = d.armLoad / H.cap;
    // The bucket looks back towards the machine: it digs by pulling.
    // Open far out, curled in as it comes back full.
    const near = 1 - (d.reach - H.min) / (H.max - H.min);
    this.claw.rotation.set(0.12 - near * 0.55 - h * 0.45 + d.armTilt * 1.7, Math.PI, 0, 'YXZ');
    this.armPile.visible = h > 0.03;
    stain(this.armPile, d.armTone);
    this.armPile.position.set(0, 0.012, -0.06);
    this.armPile.scale.set(0.5 + 0.5 * h, 0.02 + 0.19 * h, 0.5 + 0.5 * h);
    const nx = -Math.sin(up),
      ny = Math.cos(up);
    this.rams[r].set(
      dx,
      big ? -0.02 : -0.05,
      x0 + 0.05,
      dx,
      Math.sin(up) * A * 0.5 - ny * 0.03,
      x0 + Math.cos(up) * A * 0.5 - nx * 0.03,
    );
    this.rams[r + 1].set(
      dx,
      Math.sin(up) * A * 0.5 + ny * 0.05,
      x0 + Math.cos(up) * A * 0.5 + nx * 0.05,
      dx,
      ey + ny * 0.055,
      ez + nx * 0.055,
    );
  }
  /** Shoes of the tracks run around their two wheels. */
  private tracks(d: Digger) {
    const n = 36,
      { l: L, r: R } = TRACK,
      P = 2 * L + 2 * Math.PI * R;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < n; i++) {
        let u = ((i / n) * P - d.roller) % P;
        if (u < 0) u += P;
        let y: number, z: number, a: number;
        if (u < L) [y, z, a] = [0, L / 2 - u, 0];
        else if (u < L + Math.PI * R) {
          a = (u - L) / R;
          [y, z] = [R - Math.cos(a) * R, -L / 2 - Math.sin(a) * R];
        } else if (u < 2 * L + Math.PI * R) [y, z, a] = [2 * R, -L / 2 + u - L - Math.PI * R, Math.PI];
        else {
          a = Math.PI + (u - 2 * L - Math.PI * R) / R;
          [y, z] = [R - Math.cos(a) * R, L / 2 - Math.sin(a) * R];
        }
        this.q.setFromAxisAngle(this.ex, a);
        this.m4.makeRotationFromQuaternion(this.q).setPosition((k ? 1 : -1) * TRACK.x, y, z);
        this.pads!.setMatrixAt(k * n + i, this.m4);
      }
    this.pads!.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
  }
}
