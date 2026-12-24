/** Weapons and fighting vehicles seen from close: same workshop as the building machines. Everything faces +z. */

import type { UnitKind } from '@mandat/shared';
import * as T from 'three';
import type { Copter, Hull } from '../drive/trooper.ts';
import { alike, repaint } from './camo.ts';
import { Body, type Stuff } from './shop.ts';

const GUN = '#23262a',
  POLY = '#33382f',
  GREEN = '#5d6846',
  DEEP = '#454f36',
  IRON = '#50565b',
  SLEEVE = '#5f6b49';

type P3 = [number, number, number];
/** A round-ended bar: fingers, sleeves. */
function cap(b: Body, k: Stuff, p: P3, q: P3, r: number, c: string) {
  const A = new T.Vector3(...p),
    d = new T.Vector3(...q).sub(A),
    g = new T.CapsuleGeometry(r, d.length(), 5, 12);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
  b.add(k, g, c);
}
/** The short tube of a red dot sight, hollow, around the line of sight. */
function sightRing(z: number) {
  const g = new T.LatheGeometry(
    [
      [0.0335, 0],
      [0.0385, 0],
      [0.0385, 0.055],
      [0.0335, 0.055],
      [0.0335, 0],
    ].map(([r, y]) => new T.Vector2(r, y)),
    28,
  );
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, z);
  return g;
}
/** A gloved hand closed around something: palm, four fingers, a thumb. `s`: 1 when the palm is on the +x side. */
function hand(b: Body, [x, y, z]: P3, s: number, tilt: number, wide: number) {
  const GLOVE = '#2e3029',
    PALM = '#3b3a2e';
  b.box('matte', x + s * wide, y - 0.045, z, 0.034, 0.088, 0.086, PALM, tilt);
  for (let i = 0; i < 4; i++) {
    const h = y + 0.03 - i * 0.021,
      f = z + 0.03 + i * tilt * 0.02;
    cap(b, 'matte', [x + s * wide, h, f + 0.014], [x - s * (wide - 0.006), h - 0.003, f + 0.03], 0.0108, GLOVE);
    cap(
      b,
      'matte',
      [x - s * (wide - 0.002), h - 0.003, f + 0.028],
      [x - s * (wide + 0.002), h - 0.005, f + 0.002],
      0.0102,
      GLOVE,
    );
  }
  cap(b, 'matte', [x + s * wide, y + 0.022, z - 0.016], [x + s * wide * 0.4, y + 0.052, z + 0.02], 0.012, GLOVE);
}
function sleeve(b: Body, p: P3, elbow: P3) {
  const at = (k: number): P3 => [
    p[0] + (elbow[0] - p[0]) * k,
    p[1] + (elbow[1] - p[1]) * k,
    p[2] + (elbow[2] - p[2]) * k,
  ];
  b.rod('matte', at(0.02), at(0.14), 0.036, '#2e3029', 0.031, 18);
  b.rod('matte', at(0.13), at(1), 0.066, SLEEVE, 0.042, 20);
  // Folds of the cloth, and a watch on the cuff.
  for (let i = 0; i < 4; i++)
    b.rod('matte', at(0.2 + i * 0.13), at(0.235 + i * 0.13), 0.049 + i * 0.0035, '#566242', 0.047 + i * 0.0035, 20);
}
/**
 * Rifle or launcher in both hands. The origin is the eye when it aims; `bolt` slides at each round, `mag` drops on
 * reload. Drawn ten times too large, then reduced, so that small parts keep their rounded edges.
 */
/** `bare`: the weapon alone, for the hands of a real body. */
export function held(kind: 'rifle' | 'tube', bare = false) {
  const g = new T.Group(),
    all = new T.Group(),
    b = new Body();
  let bolt: T.Object3D | null = null,
    mag: T.Object3D | null = null;
  if (kind === 'rifle') {
    b.slab(
      'steel',
      [
        [0.11, -0.122],
        [0.5, -0.122],
        [0.5, -0.062],
        [0.17, -0.056],
        [0.11, -0.075],
      ],
      0.05,
      GUN,
      0,
      0.007,
    )
      .slab(
        'matte',
        [
          [0.2, -0.15],
          [0.47, -0.15],
          [0.47, -0.118],
          [0.2, -0.118],
        ],
        0.044,
        POLY,
      )
      .box('steel', 0, -0.058, 0.44, 0.024, 0.012, 0.56, GUN)
      .rod('matte', [0, -0.092, 0.5], [0, -0.092, 0.81], 0.035, POLY, 0.032, 8)
      .rod('steel', [0, -0.092, 0.8], [0, -0.092, 0.98], 0.0115, GUN)
      .rod('steel', [0, -0.092, 0.97], [0, -0.092, 1.06], 0.0175, GUN)
      .rod('steel', [0, -0.098, -0.12], [0, -0.098, 0.12], 0.0155, GUN)
      .slab(
        'matte',
        [
          [-0.27, -0.25],
          [-0.25, -0.115],
          [0.02, -0.115],
          [0.02, -0.142],
          [-0.15, -0.172],
          [-0.215, -0.25],
        ],
        0.04,
        POLY,
        0,
        0.007,
      )
      .slab(
        'matte',
        [
          [0.155, -0.14],
          [0.225, -0.14],
          [0.195, -0.25],
          [0.125, -0.24],
        ],
        0.036,
        POLY,
        0,
        0.008,
      )
      .rod('steel', [0, -0.178, 0.225], [0, -0.178, 0.31], 0.004, GUN)
      .rod('steel', [0, -0.178, 0.31], [0, -0.148, 0.325], 0.004, GUN)
      .rod('steel', [0, -0.146, 0.262], [0, -0.17, 0.255], 0.004, '#777d82')
      .box('steel', 0, -0.05, 0.345, 0.036, 0.016, 0.075, GUN)
      .box('steel', 0, -0.048, 0.775, 0.008, 0.034, 0.008, GUN);
    for (let i = 0; i < 13; i++) b.box('matte', 0, -0.048, 0.42 + i * 0.027, 0.025, 0.005, 0.012, '#121416');
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) b.box('matte', s * 0.0315, -0.1, 0.55 + i * 0.065, 0.006, 0.016, 0.042, '#0f1112');
    // Red dot sight: a short tube one looks through.
    b.add('steel', sightRing(0.32), '#191b1e')
      .rod('steel', [-0.038, 0.0, 0.347], [-0.05, 0.0, 0.347], 0.01, GUN)
      .rod('lamp', [0, 0, 0.36], [0, 0, 0.3605], 0.0013, '#ff1408');
    bolt = new Body().box('steel', -0.0245, -0.1, 0.37, 0.007, 0.022, 0.09, '#9aa0a5').build(false);
    mag = new Body()
      .slab(
        'matte',
        [
          [0.335, -0.14],
          [0.42, -0.14],
          [0.436, -0.21],
          [0.47, -0.29],
          [0.39, -0.312],
          [0.354, -0.22],
        ],
        0.032,
        '#202428',
        0,
        0.006,
      )
      .build(false);
    all.add(bolt, mag);
    if (!bare) {
      hand(b, [0, -0.185, 0.165], -1, -0.25, 0.022);
      cap(b, 'matte', [-0.026, -0.14, 0.2], [-0.026, -0.138, 0.265], 0.0105, '#2e3029');
      sleeve(b, [-0.026, -0.2, 0.13], [-0.3, -0.62, -0.42]);
      hand(b, [0, -0.128, 0.63], 1, 0, 0.034);
      sleeve(b, [0.036, -0.155, 0.6], [0.42, -0.82, -0.05]);
    }
  } else {
    // The tube rests on the shoulder, to the right of the eye; the sight hangs on its left.
    const X = -0.1,
      Y = -0.075,
      tube = (k: Stuff, z0: number, z1: number, r: number, c: string, r2 = r) =>
        b.rod(k, [X, Y, z0], [X, Y, z1], r, c, r2, 28);
    tube('paint', 0.02, 0.86, 0.06, GREEN);
    tube('matte', 0.85, 0.91, 0.072, GUN);
    tube('matte', 0.0, 0.06, 0.072, GUN, 0.064);
    tube('steel', 0.9, 1.0, 0.048, '#a03a2c', 0.012);
    tube('paint', 0.42, 0.445, 0.062, '#d9b23c');
    b.add('steel', sightRing(0.3), '#191b1e')
      .box('steel', -0.03, -0.055, 0.327, 0.05, 0.018, 0.05, GUN)
      .rod('lamp', [0, 0, 0.36], [0, 0, 0.3605], 0.0013, '#ff1408')
      .slab(
        'matte',
        [
          [0.19, -0.13],
          [0.26, -0.13],
          [0.23, -0.25],
          [0.165, -0.24],
        ],
        0.036,
        POLY,
        X,
        0.008,
      );
    if (!bare) {
      hand(b, [X, -0.185, 0.2], -1, -0.25, 0.022);
      sleeve(b, [X - 0.026, -0.2, 0.17], [-0.36, -0.64, -0.38]);
      hand(b, [X, -0.13, 0.6], 1, 0, 0.05);
      sleeve(b, [X + 0.05, -0.165, 0.57], [0.4, -0.82, -0.06]);
    }
  }
  all.add(b.build(false));
  all.scale.setScalar(0.1);
  g.add(all);
  return { g, bolt, mag, muzzle: kind === 'rifle' ? 0.107 : 0.105 };
}

/** Weapon carried by somebody else, in its own units: it is laid in their hands by cast.ts. */
export function carried(kind: 'rifle' | 'tube') {
  const h = held(kind, true),
    all = h.g.children[0];
  all.scale.setScalar(1);
  if (kind === 'tube') all.position.set(0.1, 0.075, 0);
  return h.g;
}
/** How a vehicle stands: driven by the player, or by the server. */
export type Stand = Pick<Hull, 'x' | 'y' | 'z' | 'a' | 'pitch' | 'roll' | 'top' | 'lift' | 'roller' | 'rock'>;
/** A caterpillar track: flat under the road wheels, up to the two end wheels, and back above. All in the side plane. */
const FLAT = 0.2,
  END: [number, number] = [0.07, 0.2475],
  ROLL = 0.036,
  SOLE = 0.004,
  /** From the last road wheel to the end wheel: slope of the tangent, and its length. */
  FAR = Math.hypot(END[0] - SOLE, END[1] - FLAT),
  RISE = Math.atan2(END[0] - SOLE, END[1] - FLAT) - Math.asin(ROLL / FAR),
  SLOPE = Math.sqrt(FAR * FAR - ROLL * ROLL),
  TURN = (Math.PI - RISE) * ROLL;
/** Its length. */
export const TRACK = 2 * (FLAT + SLOPE + TURN + END[1]);
/** Height, place along the hull and tilt of the shoe at distance `u` along the track. It closes on itself. */
export function shoeAt(u: number): [number, number, number] {
  let v = ((u % TRACK) + TRACK) % TRACK;
  // Both halves are mirrored: from the middle of the ground run to the middle of the upper one.
  const s = v < TRACK / 2 ? -1 : 1;
  if (s > 0) v = TRACK - v;
  let y: number, z: number, a: number;
  if (v < FLAT) [y, z, a] = [SOLE, v, 0];
  else if ((v -= FLAT) < SLOPE) [y, z, a] = [SOLE + Math.sin(RISE) * v, FLAT + Math.cos(RISE) * v, RISE];
  else if ((v -= SLOPE) < TURN) {
    a = RISE + v / ROLL;
    [y, z] = [END[0] - Math.cos(a) * ROLL, END[1] + Math.sin(a) * ROLL];
  } else [y, z, a] = [END[0] + ROLL, END[1] - (v - TURN), Math.PI];
  return [y, s * z, -s * a];
}
/** Tank, gun carrier or anti-aircraft vehicle, with a hull, a turret and a barrel that move apart. */
export class Armour {
  readonly group = new T.Group();
  private turret = new T.Group();
  private gun = new T.Group();
  private wheels: T.Object3D[] = [];
  private pads: T.InstancedMesh;
  private soot = 0;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private ex = new T.Vector3(1, 0, 0);
  /** Length of the barrel from the axis of the turret, height of the axis, and size of the vehicle. */
  readonly reach: number;
  readonly axis = 0.158;
  readonly size: number;
  constructor(
    readonly kind: UnitKind,
    team: string,
  ) {
    const heavy = kind === 'heavy';
    this.size = heavy ? 1.22 : 1;
    this.reach = kind === 'art' ? 0.56 : kind === 'aa' ? 0.3 : 0.45;
    const h = new Body()
      .slab(
        'paint',
        [
          [-0.25, 0.075],
          [0.21, 0.075],
          [0.275, 0.108],
          [0.13, 0.143],
          [-0.255, 0.143],
          [-0.27, 0.11],
        ],
        0.17,
        GREEN,
      )
      .slab(
        'paint',
        [
          [-0.26, 0.108],
          [0.245, 0.108],
          [0.235, 0.12],
          [-0.27, 0.124],
        ],
        0.3,
        DEEP,
      )
      .box('steel', 0, 0.12, -0.24, 0.12, 0.012, 0.05, IRON)
      .box('matte', 0, 0.143, -0.17, 0.13, 0.004, 0.1, '#2c3026');
    for (let i = 0; i < 7; i++) h.box('steel', 0, 0.146, -0.21 + i * 0.013, 0.12, 0.003, 0.004, IRON);
    for (const s of [-1, 1]) {
      h.box('paint', s * 0.147, 0.066, -0.01, 0.006, 0.05, 0.46, DEEP)
        .box('lamp', s * 0.1, 0.122, 0.222, 0.02, 0.014, 0.01, '#fff4d8')
        .box('paint', s * 0.12, 0.124, -0.12, 0.04, 0.026, 0.12, DEEP)
        .rod('steel', [s * 0.11, 0.128, 0.02], [s * 0.11, 0.128, 0.14], 0.0035, IRON);
      for (let i = 0; i < 6; i++) {
        const w = new T.Group();
        w.add(
          new Body()
            .rod('rubber', [-0.022, 0, 0], [0.022, 0, 0], 0.036, '#1a1b1d', undefined, 22)
            .rod('paint', [-0.024, 0, 0], [0.024, 0, 0], 0.026, DEEP, undefined, 18)
            .rod('steel', [-0.027, 0, 0], [0.027, 0, 0], 0.008, IRON)
            .build(),
        );
        w.position.set(s * 0.12, 0.044, 0.19 - i * 0.078);
        this.group.add(w);
        this.wheels.push(w);
      }
      h.rod('steel', [s * 0.1, 0.07, 0.245], [s * 0.142, 0.07, 0.245], 0.03, IRON, undefined, 14).rod(
        'steel',
        [s * 0.1, 0.07, -0.25],
        [s * 0.142, 0.07, -0.25],
        0.03,
        IRON,
        undefined,
        14,
      );
    }
    const t = new Body(),
      b = new Body();
    if (kind === 'aa') {
      t.slab(
        'paint',
        [
          [-0.1, 0],
          [0.09, 0],
          [0.08, 0.075],
          [-0.08, 0.085],
        ],
        0.15,
        GREEN,
      )
        .rod('steel', [0, 0.085, -0.06], [0, 0.12, -0.06], 0.006, IRON)
        .box('paint', 0, 0.115, -0.06, 0.1, 0.03, 0.012, DEEP);
      for (const s of [-1, 1])
        b.rod('steel', [s * 0.09, 0, -0.02], [s * 0.09, 0, 0.3], 0.007, GUN)
          .box('steel', s * 0.09, -0.02, -0.04, 0.03, 0.04, 0.12, IRON)
          .rod('steel', [s * 0.09, 0, 0.27], [s * 0.09, 0, 0.3], 0.011, GUN);
    } else if (kind === 'art') {
      t.box('paint', 0, 0, -0.1, 0.23, 0.105, 0.22, GREEN).box('paint', 0, 0.01, 0.015, 0.2, 0.085, 0.03, DEEP);
      b.rod('steel', [0, 0, 0], [0, 0, 0.5], 0.016, GREEN, 0.0125, 20).rod(
        'steel',
        [0, 0, 0.49],
        [0, 0, 0.56],
        0.021,
        GUN,
        undefined,
        16,
      );
    } else {
      t.slab(
        'paint',
        [
          [-0.15, 0.008],
          [0.09, 0.0],
          [0.125, 0.03],
          [0.07, 0.068],
          [-0.1, 0.074],
          [-0.16, 0.05],
        ],
        0.19,
        GREEN,
        0,
        0.014,
      )
        .box('paint', 0, 0.012, 0.09, 0.07, 0.045, 0.06, DEEP)
        .rod('paint', [0.045, 0.07, -0.03], [0.045, 0.088, -0.03], 0.03, DEEP, undefined, 20)
        .rod('paint', [-0.045, 0.07, -0.04], [-0.045, 0.078, -0.04], 0.026, DEEP, undefined, 20)
        .box('steel', 0.045, 0.086, 0.004, 0.02, 0.011, 0.009, IRON)
        .rod('steel', [0.045, 0.1, 0.0], [0.045, 0.1, 0.085], 0.0035, GUN)
        .rod('steel', [-0.075, 0.07, -0.12], [-0.078, 0.25, -0.13], 0.0012, GUN)
        .box('paint', 0, 0.02, -0.175, 0.15, 0.035, 0.03, DEEP);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          t.rod('steel', [s * 0.09, 0.035, 0.05 - i * 0.017], [s * 0.112, 0.046, 0.058 - i * 0.017], 0.006, GUN);
      for (const s of heavy ? [-0.026, 0.026] : [0])
        b.rod('steel', [s, 0, 0.06], [s, 0, 0.42], 0.0125, GREEN, 0.0105, 20)
          .rod('steel', [s, 0, 0.23], [s, 0, 0.28], 0.0165, DEEP, undefined, 18)
          .rod('steel', [s, 0, 0.41], [s, 0, 0.45], 0.0155, GUN, undefined, 16);
    }
    // The colour of the city, on the back of the turret.
    t.box('paint', 0, 0.074, -0.1, 0.07, 0.002, 0.05, team);
    this.gun.position.set(0, 0.032, 0);
    this.gun.add(b.build());
    this.turret.add(t.build(), this.gun);
    this.turret.position.set(0, 0.14, 0);
    const shoe = new Body().box('steel', 0, -0.006, 0, 0.056, 0.008, 0.019, '#3c4043').build().children[0] as T.Mesh;
    this.pads = new T.InstancedMesh(shoe.geometry, shoe.material, 128);
    this.pads.castShadow = true;
    this.pads.frustumCulled = false;
    this.group.add(h.build(), this.turret, this.pads);
    repaint(this.group, team);
    this.group.scale.setScalar(this.size);
  }
  /** Smoke and fire blacken the paint: 0 as new, 1 burnt out. */
  soil(k: number) {
    if (Math.abs(k - this.soot) < 0.03) return;
    this.soot = k;
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const m = o.material as T.MeshStandardMaterial;
      if (!o.userData.own) {
        o.material = alike(m);
        o.userData.own = true;
      }
      (o.material as T.MeshStandardMaterial).color.setScalar(1 - k * 0.88);
    });
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      if (o.userData.own) (o.material as T.Material).dispose();
    });
  }
  update(d: Stand, recoil: number) {
    const g = this.group;
    g.position.set(d.x, d.y, d.z);
    g.rotation.set(d.pitch - d.rock * 0.05 * Math.cos(d.top - d.a), d.a, d.roll, 'YXZ');
    this.turret.rotation.y = d.top - d.a;
    this.gun.rotation.x = -d.lift;
    this.gun.position.z = -recoil * 0.035;
    for (const w of this.wheels) w.rotation.x = d.roller / 0.036;
    const n = 64;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < n; i++) {
        const [y, z, a] = shoeAt((i / n) * TRACK - d.roller / this.size);
        this.q.setFromAxisAngle(this.ex, a);
        this.pads.setMatrixAt(
          k * n + i,
          this.m4.makeRotationFromQuaternion(this.q).setPosition((k ? 1 : -1) * 0.12, y, z),
        );
      }
    this.pads.instanceMatrix.needsUpdate = true;
  }
  /** Mouth of the barrel, and the direction it points in. */
  muzzle(d: Hull): { o: [number, number, number]; d: [number, number, number] } {
    const c = Math.cos(d.lift),
      v: [number, number, number] = [Math.sin(d.top) * c, Math.sin(d.lift), Math.cos(d.top) * c],
      r = this.reach * this.size;
    return { o: [d.x + v[0] * r, d.y + 0.172 * this.size + v[1] * r, d.z + v[2] * r], d: v };
  }
}
export class Chopper {
  readonly group = new T.Group();
  private main: T.Object3D;
  private tail: T.Object3D;
  constructor(team: string) {
    const b = new Body()
      .slab(
        'paint',
        [
          [-0.16, 0.06],
          [0.1, 0.035],
          [0.2, 0.045],
          [0.245, 0.075],
          [0.2, 0.1],
          [0.1, 0.12],
          [0.02, 0.165],
          [-0.12, 0.165],
          [-0.18, 0.13],
        ],
        0.105,
        GREEN,
        0,
        0.02,
      )
      .slab(
        'glass',
        [
          [0.205, 0.098],
          [0.1, 0.12],
          [0.03, 0.168],
          [0.06, 0.172],
          [0.13, 0.142],
          [0.21, 0.112],
        ],
        0.08,
        '#26363d',
        0,
        0.004,
      )
      .rod('paint', [0, 0.125, -0.15], [0, 0.14, -0.5], 0.03, GREEN, 0.012, 16)
      .slab(
        'paint',
        [
          [-0.46, 0.13],
          [-0.52, 0.13],
          [-0.57, 0.24],
          [-0.53, 0.24],
        ],
        0.012,
        GREEN,
      )
      .box('paint', 0, 0.135, -0.46, 0.16, 0.006, 0.045, DEEP)
      .box('paint', 0, 0.09, 0.02, 0.36, 0.01, 0.07, DEEP)
      .rod('steel', [0, 0.16, -0.03], [0, 0.2, -0.03], 0.011, IRON)
      .box('paint', 0, 0.1655, -0.09, 0.05, 0.002, 0.06, team)
      .rod('steel', [0, 0.04, 0.17], [0, 0.035, 0.25], 0.006, GUN);
    for (const s of [-1, 1]) {
      b.rod('paint', [s * 0.15, 0.075, -0.03], [s * 0.15, 0.075, 0.08], 0.018, DEEP).rod(
        'matte',
        [s * 0.15, 0.075, 0.078],
        [s * 0.15, 0.075, 0.083],
        0.015,
        '#111',
      );
      b.rod('paint', [s * 0.05, 0.135, -0.13], [s * 0.05, 0.135, 0.0], 0.024, DEEP)
        .rod('steel', [s * 0.07, 0.0, -0.13], [s * 0.07, 0.0, 0.14], 0.005, GUN)
        .rod('steel', [s * 0.07, 0.002, -0.08], [s * 0.035, 0.05, -0.07], 0.004, GUN)
        .rod('steel', [s * 0.07, 0.002, 0.08], [s * 0.035, 0.045, 0.07], 0.004, GUN);
    }
    this.main = this.rotor(4, 0.42, 0.024);
    this.main.position.set(0, 0.202, -0.03);
    this.tail = this.rotor(4, 0.07, 0.009);
    this.tail.position.set(0.016, 0.21, -0.54);
    this.tail.rotation.z = Math.PI / 2;
    this.group.add(b.build(), this.main, this.tail);
  }
  private rotor(n: number, r: number, w: number) {
    const b = new Body();
    for (let i = 0; i < n; i++) {
      const g = new T.BoxGeometry(w, 0.003, r);
      g.translate(0, 0, r / 2);
      g.rotateY((i / n) * Math.PI * 2);
      b.add('matte', g, '#1c1f1d');
    }
    const g = new T.Group();
    g.add(b.build());
    return g;
  }
  update(d: Copter, sec: number, low: boolean) {
    this.group.position.set(d.x, d.y, d.z);
    this.group.rotation.set(d.pitch, d.a, d.roll, 'YXZ');
    (this.main.children[0] as T.Group).rotation.y = sec * (low ? 14 : 31);
    (this.tail.children[0] as T.Group).rotation.y = sec * 44;
  }
}
