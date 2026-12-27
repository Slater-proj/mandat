/** Fighting vehicles seen from close: same workshop as the building machines. Everything faces +z. */

import type { UnitKind } from '@mandat/shared';
import * as T from 'three';
import { M } from '../drive/ballistics.ts';
import type { Copter, Hull } from '../drive/trooper.ts';
import { alike, repaint } from './camo.ts';
import { Body } from './shop.ts';

const GUN = '#23262a',
  GREEN = '#5d6846',
  DEEP = '#454f36',
  IRON = '#50565b';

/** How a vehicle stands: driven by the player, or by the server. */
export type Stand = Pick<Hull, 'x' | 'y' | 'z' | 'a' | 'pitch' | 'roll' | 'top' | 'lift' | 'roller' | 'rock'> & {
  twist?: number;
};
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
    // Drawn at ten metres a cell, like its bolts; the town is at fourteen.
    this.size = (heavy ? 1.22 : 1) * 10 * M;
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
    // One track runs further than the other in a bend.
    for (const w of this.wheels)
      w.rotation.x = (d.roller - Math.sign(w.position.x) * (d.twist ?? 0)) / 0.036 / this.size;
    const n = 64;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < n; i++) {
        const [y, z, a] = shoeAt((i / n) * TRACK - (d.roller + (k ? -1 : 1) * (d.twist ?? 0)) / this.size);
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
