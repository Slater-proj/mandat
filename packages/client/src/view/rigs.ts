/** The machines one can drive, in separate parts so that every joint moves. All face +z, wheels on the ground at y = 0. */
import * as T from 'three';
import { ARM, type Digger, SPECS } from '../drive/digger.ts';
import { Kit } from './models.ts';

const YELLOW = '#e8a91c',
  SHADE = '#b97f12',
  BLACK = '#1d2024',
  STEEL = '#5b6066',
  GLASS = '#2a3b48',
  EARTH = '#6b4a2f';
const wheel = (r: number, w: number) => {
  const k = new Kit(),
    lay = (g: T.BufferGeometry, c: string) => {
      g.rotateZ(Math.PI / 2);
      return k.add(g, c);
    };
  lay(new T.CylinderGeometry(r, r, w, 18), BLACK);
  lay(new T.CylinderGeometry(r * 0.55, r * 0.55, w * 1.06, 12), YELLOW);
  lay(new T.CylinderGeometry(r * 0.16, r * 0.16, w * 1.16, 6), STEEL);
  // Lugs of the tyre: without them, nobody sees it turn.
  for (let i = 0; i < 14; i++) {
    const g = new T.BoxGeometry(w * 1.02, r * 0.1, r * 0.13);
    g.translate(0, r * 1.01, 0);
    g.rotateX((i / 14) * Math.PI * 2);
    k.add(g, '#2b2f34');
  }
  return k.build();
};
/** Bucket seen from the side: back, floor, two cheeks and teeth. Its lip is the origin, the opening looks towards +z. */
const bucket = (w: number, h: number, d: number, teeth: number) => {
  const k = new Kit()
    .box(0, 0, -d / 2, w, 0.012, d, STEEL)
    .box(0, 0, -d, w, h, 0.014, SHADE)
    .box(0, h - 0.012, -d * 0.86, w, 0.012, d * 0.3, SHADE);
  for (const s of [-1, 1])
    k.box((s * w) / 2, 0, -d * 0.62, 0.012, h * 0.92, d * 0.74, SHADE).box(
      (s * w) / 2,
      0,
      -d * 0.25,
      0.012,
      h * 0.5,
      d * 0.5,
      SHADE,
    );
  for (let i = 0; i < teeth; i++) k.box(((i + 0.5) / teeth - 0.5) * w * 0.94, 0, 0.012, 0.014, 0.01, 0.034, '#8b9196');
  return k.build();
};
/** Heap on board: a rough dome that grows with the load. */
const heap = (w: number, d: number) => {
  const g = new T.IcosahedronGeometry(0.5, 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const n = 1 + 0.16 * Math.sin(p.getX(i) * 13 + p.getZ(i) * 9) * Math.cos(p.getY(i) * 11);
    p.setXYZ(i, p.getX(i) * w * n, Math.max(0, p.getY(i)) * n, p.getZ(i) * d * n);
  }
  return new Kit().add(g, EARTH).build();
};
/** A straight steel arm along +z, from the origin. */
const beam = (l: number, w: number, h: number, c: string) => new Kit().box(0, -h / 2, l / 2, w, h, l, c).build();

export class Rig {
  readonly group = new T.Group();
  /** Hidden in the driver's seat view. */
  private cab: T.Mesh[] = [];
  private wheels: { m: T.Mesh; r: number }[] = [];
  private lifts = new T.Group();
  private scoop = new T.Group();
  private pile: T.Mesh;
  private post = new T.Group();
  private boom!: T.Mesh;
  private stick!: T.Mesh;
  private claw = new T.Group();
  private armPile!: T.Mesh;
  private pads: T.InstancedMesh | null = null;
  constructor(
    private d: Digger,
    private mat: T.Material,
  ) {
    const s = SPECS[d.kind],
      dozer = d.kind === 'dozer';
    this.pile = this.mesh(heap(s.wide * 1.7, dozer ? 0.2 : 0.15), this.scoop);
    this.group.add(this.lifts, this.scoop);
    if (dozer) this.dozer();
    else this.loader();
    this.group.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
  }
  private mesh(g: T.BufferGeometry, to: T.Object3D = this.group) {
    const m = new T.Mesh(g, this.mat);
    to.add(m);
    return m;
  }
  private glasshouse(y: number, z: number, w: number, h: number, l: number) {
    const k = new Kit().box(0, y + h, z, w + 0.03, 0.02, l + 0.04, YELLOW);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box((a * w) / 2, y, z + (b * l) / 2, 0.014, h, 0.014, BLACK);
    k.box(0, y, z - 0.03, 0.09, 0.05, 0.07, '#33373c').box(0, y + 0.05, z - 0.06, 0.08, 0.08, 0.015, '#33373c');
    // The driver, with a hard hat.
    k.box(0, y + 0.05, z - 0.025, 0.055, 0.075, 0.036, '#e2683c')
      .cyl(0, y + 0.125, z - 0.02, 0.017, 0.017, 0.028, '#d9a077', 8)
      .cyl(0, y + 0.147, z - 0.02, 0.026, 0.016, 0.018, '#f4f4f0', 9)
      .cyl(0.06, y + h + 0.02, z, 0.012, 0.012, 0.018, '#ff9a2a', 8, 0.9);
    this.cab.push(
      this.mesh(k.build()),
      this.mesh(new Kit().box(0, y + 0.02, z - l / 2, w * 0.92, h * 0.5, 0.004, GLASS).build()),
    );
  }
  private loader() {
    this.mesh(
      new Kit()
        .box(0, 0.09, 0, 0.2, 0.07, 0.62, SHADE)
        .box(0, 0.16, 0.18, 0.17, 0.1, 0.26, YELLOW)
        .box(0, 0.18, 0.313, 0.13, 0.06, 0.006, BLACK)
        .cyl(0.055, 0.26, 0.24, 0.009, 0.009, 0.08, STEEL, 8)
        .box(0, 0.15, -0.1, 0.24, 0.03, 0.26, SHADE)
        .box(0, 0.07, -0.33, 0.26, 0.14, 0.05, YELLOW)
        .box(-0.05, 0.215, 0.314, 0.03, 0.02, 0.005, '#fff3c4', 1)
        .box(0.05, 0.215, 0.314, 0.03, 0.02, 0.005, '#fff3c4', 1)
        .build(),
    );
    this.glasshouse(0.18, -0.09, 0.2, 0.2, 0.2);
    for (const s of [-1, 1]) {
      for (const [z, r] of [
        [0.21, 0.075],
        [-0.17, 0.125],
      ]) {
        const m = this.mesh(wheel(r, r * 0.75));
        m.position.set(s * 0.175, r, z);
        this.wheels.push({ m, r });
      }
      const a = this.mesh(beam(0.4, 0.022, 0.04, YELLOW), this.lifts);
      a.position.x = s * 0.13;
      // Stabilisers folded on both sides of the arm.
      this.mesh(
        new Kit()
          .box(s * 0.16, 0.06, -0.34, 0.03, 0.17, 0.03, SHADE)
          .box(s * 0.16, 0.05, -0.34, 0.07, 0.012, 0.07, STEEL)
          .build(),
      );
    }
    this.mesh(bucket(SPECS.loader.wide * 2, 0.13, 0.14, 7), this.scoop);
    this.post.position.set(0, 0.16, -ARM.pivot);
    this.mesh(new Kit().box(0, -0.07, 0, 0.07, 0.16, 0.06, SHADE).build(), this.post);
    this.boom = this.mesh(beam(1, 0.034, 0.05, YELLOW), this.post);
    this.stick = this.mesh(beam(1, 0.026, 0.036, YELLOW), this.post);
    this.mesh(bucket(ARM.wide * 2, 0.12, 0.11, 4), this.claw);
    this.armPile = this.mesh(heap(ARM.wide * 1.6, 0.11), this.claw);
    this.post.add(this.claw);
    this.group.add(this.post);
  }
  private dozer() {
    const k = new Kit()
      .box(0, 0.08, 0, 0.24, 0.09, 0.52, SHADE)
      .box(0, 0.17, 0.13, 0.19, 0.12, 0.28, YELLOW)
      .box(0, 0.185, 0.273, 0.14, 0.09, 0.006, BLACK)
      .cyl(0.06, 0.29, 0.15, 0.011, 0.011, 0.1, STEEL, 8)
      .box(-0.06, 0.275, 0.26, 0.03, 0.022, 0.012, '#fff3c4', 1)
      .box(0.06, 0.275, 0.26, 0.03, 0.022, 0.012, '#fff3c4', 1);
    for (const s of [-1, 1]) {
      k.box(s * 0.185, 0.035, 0, 0.07, 0.09, 0.44, BLACK).box(s * 0.185, 0.12, 0, 0.1, 0.012, 0.4, SHADE);
      for (let i = 0; i < 5; i++) {
        const g = new T.CylinderGeometry(0.036, 0.036, 0.094, 10);
        g.rotateZ(Math.PI / 2);
        g.translate(s * 0.185, 0.045, (i / 4 - 0.5) * 0.4);
        k.add(g, STEEL);
      }
      const a = this.mesh(beam(0.42, 0.026, 0.036, SHADE), this.lifts);
      a.position.x = s * 0.25;
    }
    this.mesh(k.build());
    this.glasshouse(0.18, -0.13, 0.19, 0.19, 0.19);
    this.pads = new T.InstancedMesh(new Kit().box(0, 0, 0, 0.1, 0.012, 0.03, '#3a3f45').build(), this.mat, 64);
    this.group.add(this.pads);
    const w = SPECS.dozer.wide * 2,
      b = new Kit();
    // Curved blade, in five slats.
    for (let i = 0; i < 5; i++) {
      const g = new T.BoxGeometry(w, 0.045, 0.016);
      g.rotateX(0.5 - i * 0.25);
      g.translate(0, 0.02 + i * 0.041, -0.02 - Math.sin((i / 4) * Math.PI) * 0.022);
      b.add(g, i ? YELLOW : '#8b9196');
    }
    for (const s of [-1, 1]) b.box((s * w) / 2, 0, -0.01, 0.012, 0.2, 0.06, SHADE);
    this.mesh(b.build(), this.scoop);
  }
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private ex = new T.Vector3(1, 0, 0);
  /** `x0, z0`: corner of the site on the map. */
  update(x0: number, z0: number, seat: boolean) {
    const d = this.d,
      g = this.group,
      s = d.spec;
    g.position.set(x0 + d.x, d.y, z0 + d.z);
    g.rotation.set(d.pitch, d.a, d.roll, 'YXZ');
    for (const m of this.cab) m.visible = !seat;
    for (const w of this.wheels) w.m.rotation.x = d.roller / w.r;
    // Lift arms run from the chassis to the back of the bucket.
    const back = d.kind === 'dozer' ? 0.03 : 0.13,
      hy = d.kind === 'dozer' ? 0.09 : 0.23,
      hz = d.kind === 'dozer' ? 0 : -0.02,
      ty = d.lift + 0.06,
      tz = s.nose - back;
    this.lifts.position.set(0, hy, hz);
    this.lifts.rotation.x = -Math.atan2(ty - hy, tz - hz);
    this.lifts.scale.z = Math.hypot(ty - hy, tz - hz) / (d.kind === 'dozer' ? 0.42 : 0.4);
    this.scoop.position.set(0, d.lift, s.nose);
    this.scoop.rotation.x =
      d.kind === 'dozer' ? d.tilt * 0.35 : -0.12 - Math.min(1, d.load / s.cap) * 0.22 + d.tilt * 1.35;
    const f = d.load / s.cap;
    this.pile.visible = f > 0.03;
    this.pile.position.set(0, 0.012, d.kind === 'dozer' ? 0.06 : -0.075);
    this.pile.scale.set(0.5 + 0.5 * f, 0.03 + 0.24 * f, 0.55 + 0.45 * f);
    if (this.pads) this.tracks(d);
    if (!this.boom) return;
    // Two-bone arm: shoulder at the pivot, elbow found by the law of cosines.
    this.post.rotation.y = Math.PI + d.swing;
    // The stick is telescopic, as on real ones: folded, the arm stays below the roof light.
    const A = 0.5,
      B = Math.min(0.75, Math.max(0.42, d.reach * 0.72)),
      wx = d.reach - 0.02,
      wy = d.drop - 0.16 + 0.12,
      L = Math.min(A + B - 0.01, Math.max(0.12, Math.hypot(wx, wy))),
      up = Math.atan2(wy, wx) + Math.acos(Math.min(1, Math.max(-1, (A * A + L * L - B * B) / (2 * A * L)))),
      ex = Math.cos(up) * A,
      ey = Math.sin(up) * A;
    this.boom.scale.z = A;
    this.boom.rotation.x = -up;
    this.stick.position.set(0, ey, ex);
    this.stick.scale.z = Math.hypot(wx - ex, wy - ey);
    this.stick.rotation.x = -Math.atan2(wy - ey, wx - ex);
    this.claw.position.set(0, d.drop - 0.16, d.reach);
    // The bucket looks back towards the machine: it digs by pulling.
    this.claw.rotation.set(-0.25 - (d.armLoad / ARM.cap) * 0.5 + d.armTilt * 1.7, Math.PI, 0, 'YXZ');
    const h = d.armLoad / ARM.cap;
    this.armPile.visible = h > 0.03;
    this.armPile.position.set(0, 0.012, -0.06);
    this.armPile.scale.set(0.5 + 0.5 * h, 0.02 + 0.19 * h, 0.5 + 0.5 * h);
  }
  /** Shoes of the tracks run around their two wheels. */
  private tracks(d: Digger) {
    const n = 32,
      L = 0.4,
      R = 0.048,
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
        } else if (u < 2 * L + Math.PI * R) [y, z, a] = [2 * R, -L / 2 + u - L - Math.PI * R, 0];
        else {
          a = (u - 2 * L - Math.PI * R) / R;
          [y, z] = [R + Math.cos(a) * R, L / 2 + Math.sin(a) * R];
        }
        this.q.setFromAxisAngle(this.ex, a);
        this.m4.makeRotationFromQuaternion(this.q).setPosition((k ? 1 : -1) * 0.185, y, z);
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
