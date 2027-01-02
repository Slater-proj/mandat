/** The machines one can drive, in separate parts so that every joint moves. All face +z, wheels on the ground at y = 0. */

import * as T from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CABS, ends, FEET, frames, type P2, RAMS, type RamSpec, TILT } from '../drive/links.ts';
import { AUGER_AT, BURIED, DRILL, HOPPER, RACK, RAISE, type RoadKit, SCREED_AT } from '../drive/roadkit.ts';
import { clamp, METRES } from '../drive/scale.ts';
import type { Hitch } from '../drive/specs.ts';
import type { Vehicle } from '../drive/vehicle.ts';
import { say } from '../lang/index.ts';
import { build, garage, type Parts } from './garage.ts';
import { log, mast } from './poles.ts';
import { Body } from './shop.ts';
import { hue } from './site.ts';

const EARTH = '#5d3f27',
  c10 = (v: number) => v / METRES;
/** Heap on board: a rough dome that grows with the load. */
const heap = (w: number, d: number) => {
  // Welded, so that a heap is round and not cut like a gem.
  const raw = new T.IcosahedronGeometry(0.5, 14);
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const g = mergeVertices(raw, 1e-4),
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
/** A track as it is drawn: half gauge, distance between its two wheels, their radius, width and pitch of its shoes. */
interface Belted {
  x: number;
  l: number;
  r: number;
  pitch: number;
}
const TRACKS: Partial<Record<Vehicle['kind'], Belted>> = {
  shovel: { x: 1.2, l: 3.7, r: 0.45, pitch: 0.19 },
  dozer: { x: 1.0, l: 2.95, r: 0.46, pitch: 0.2 },
  paver: { x: 0.98, l: 2.7, r: 0.36, pitch: 0.16 },
};
/** A ram: barrel and rods, each turned towards the other end. */
interface Jack {
  s: RamSpec;
  i: number;
  tube: T.Object3D;
  rods: T.Object3D[];
}
/** Slow at both ends. */
const ease = (v: number) => v * v * (3 - 2 * v);

export class Rig {
  readonly group = new T.Group();
  /** The model has arrived: until then there is nothing to move. */
  ready = false;
  private gone = false;
  private parts: Parts | null = null;
  /** The front half of a machine that bends in the middle. */
  private nose = new T.Group();
  /** Everything that turns with the arm. */
  private post = new T.Group();
  private claw = new T.Group();
  private scoop = new T.Group();
  /** Floor of the cab, and what the driver holds. */
  private booth = new T.Group();
  /** Every part that moves, by its name. */
  private n: Record<string, T.Object3D> = {};
  private jacks: Jack[] = [];
  private wheels: { m: T.Object3D; n: number }[] = [];
  private feet: { leg: T.Object3D; pad: T.Object3D; x: number; z: number }[] = [];
  private jaws: { o: T.Object3D; s: number }[] = [];
  private pile: T.Object3D | null = null;
  private armPile: T.Object3D | null = null;
  private bedPile: T.Object3D | null = null;
  private mixPile: T.Object3D | null = null;
  private hung = '';
  private pads: T.InstancedMesh[] = [];
  private cable: T.Mesh | null = null;
  private hook: T.Object3D | null = null;
  private wagon: { g: T.Group; bed: T.Object3D; pile: T.Object3D; wheels: T.Object3D[] } | null = null;
  private flash: T.Mesh | null = null;
  private wiper: T.Object3D | null = null;
  private sticks: T.Object3D[] = [];
  private dial: { g: CanvasRenderingContext2D; t: T.CanvasTexture } | null = null;
  private told = 0;
  /** Hopper, gun or auger of the road builders, set by the site. */
  kit: RoadKit | null = null;
  private rack: T.Object3D[] = [];
  private pole: T.Object3D | null = null;

  constructor(private d: Vehicle) {
    const c = CABS[d.kind];
    this.booth.position.set(c10(c.at[0]), c10(c.at[1]), c10(c.at[2]));
    // Inside a cab one counts in metres.
    this.booth.scale.setScalar(1 / METRES);
    this.group.add(this.nose, this.post);
    (c.on === 'post' ? this.post : this.group).add(this.booth);
    this.nose.add(this.scoop);
    this.post.add(this.claw);
    garage(d.kind).then(
      (p) => this.gone || this.assemble(p),
      (e) => console.error('machine', e),
    );
  }
  private part(name: string, to: T.Object3D = this.group) {
    const o = build(this.parts!.get(name));
    // The cab counts in metres, the models in cells.
    if (to === this.booth) o.scale.setScalar(METRES);
    to.add(o);
    this.n[name] = o;
    return o;
  }
  private has = (name: string) => this.parts!.has(name);
  private assemble(p: Parts) {
    this.parts = p;
    const d = this.d,
      s = d.spec,
      c = CABS[d.kind];
    this.part('hull');
    if (this.has('nose')) this.part('nose', this.nose);
    if (this.has('post')) this.part('post', this.post);
    this.post.position.z = c10(s.arm?.ring ?? 0);
    for (const k of ['boom', 'stick', 'lever', 'link']) if (this.has(k)) this.part(k, this.post);
    if (this.has('arms')) this.part('arms', this.nose);
    if (this.has('scoop')) this.part('scoop', this.scoop);
    for (const k of ['ripper', 'circle', 'bed', 'screed', 'gun', 'derrick', 'auger', 'kelly'])
      if (this.has(k)) this.part(k);
    for (const r of RAMS[d.kind] ?? []) {
      const to =
        r.a[0] === 'post' || r.b[0] === 'boom' || r.b[0] === 'stick' || r.b[0] === 'lever' ? this.post : this.nose;
      for (const i of r.x.keys()) this.jacks.push(this.jack(r, i, to));
    }
    const mounds = s.front?.kind === 'bucket';
    if (mounds) {
      this.pile = heap(c10(s.front!.wide * 0.94), c10(s.front!.C));
      this.scoop.add(this.pile);
    }
    if (s.bed) {
      this.bedPile = heap(c10(s.bed.w * 1.86), c10(s.bed.l * 1.86));
      this.n.bed.add(this.bedPile);
    }
    if (d.kind === 'loader')
      for (const x of [1, -1]) {
        const leg = new T.Group(),
          pad = build(p.get('pad'));
        // Drawn along z: turned to reach out sideways.
        const g = build(p.get('foot'));
        g.rotation.y = Math.PI / 2;
        leg.add(g);
        leg.position.set(c10(x * FEET.x), c10(FEET.y), c10(FEET.z));
        this.group.add(leg, pad);
        this.feet.push({ leg, pad, x, z: 0 });
        const r: RamSpec = { id: 'foot', a: ['frame', 0, 0], b: ['frame', 0, 0], x: [0], r: 0.042, tube: FEET.tube };
        this.jacks.push(this.jack(r, 0, this.group));
      }
    if (s.crane) {
      for (const x of [1, -1])
        for (const z of [1, -1]) {
          const leg = build(p.get('foot')),
            pad = build(p.get('pad'));
          leg.rotation.y = x > 0 ? 0 : Math.PI;
          this.group.add(leg, pad);
          this.feet.push({ leg, pad, x, z });
        }
      for (let i = 0; i < 4; i++) this.part(`boom${i}`, this.post);
      this.hook = build(p.get('hook'));
      this.cable = new T.Mesh(
        new T.CylinderGeometry(c10(0.014), c10(0.014), 1, 8),
        new T.MeshStandardMaterial({ color: '#2b2d2f', roughness: 0.6, metalness: 0.6 }),
      );
      this.cable.castShadow = true;
    }
    if (d.kind === 'paver') this.mixPile = this.tar();
    if (d.kind === 'poler') {
      this.n.derrick.position.set(0, c10(2.15), c10(-2.35));
      this.pole = mast();
      this.pole.visible = false;
      this.group.add(this.pole);
      for (let i = 0; i < RACK; i++) {
        const q = log(4.1),
          n = i % 4,
          side = i < 4 ? 1 : -1;
        q.position.set(c10(side * (0.62 + (n % 3) * 0.27 + (n === 3 ? 0.13 : 0))), c10(3.52 + (n === 3 ? 0.23 : 0)), 0);
        this.group.add(q);
        this.rack.push(q);
      }
    }
    this.roll();
    const t = TRACKS[d.kind];
    if (t) this.shoes(t);
    // --- The cab ---
    for (const k of ['cab', 'panes']) if (this.has(k)) this.part(k, this.booth);
    const chair = this.part('chair', this.booth);
    chair.position.z = c.seat;
    if (c.helm) {
      const h = this.part('helm', this.booth);
      h.rotation.order = 'YXZ';
      h.position.set(0, c.helm.y, c.helm.z);
      // Its face looks at the driver.
      h.rotation.set(-c.helm.tilt, Math.PI, 0);
    }
    if (c.sticks)
      for (const a of [-1, 1]) {
        const o = build(p.get('joy'));
        o.scale.setScalar(METRES);
        o.position.set(a * c.sticks.x, c.sticks.y, c.sticks.z);
        this.booth.add(o);
        this.sticks.push(o);
      }
    this.screen(c.dial);
    const amber = new T.Mesh(
      new T.CylinderGeometry(0.055, 0.065, 0.12, 18),
      new T.MeshStandardMaterial({ color: '#ff8a1c', emissive: '#ff7a10', emissiveIntensity: 0, roughness: 0.25 }),
    );
    amber.position.set(...c.light);
    this.flash = amber;
    this.booth.add(amber);
    if (!c.open) {
      const [w, h, l] = c.size,
        m = new T.Mesh(
          new T.BoxGeometry(0.014, h * 0.5, 0.012).translate(0, h * 0.25, 0),
          new T.MeshStandardMaterial({ color: '#101113', roughness: 0.8 }),
        );
      m.position.set(-w * 0.1, h * 0.2, l / 2 + 0.012);
      this.wiper = m;
      this.booth.add(m);
    }
    this.ready = true;
  }
  /** Wheels and drums, where the physics has them. */
  private roll() {
    const d = this.d,
      sizes: string[] = [];
    d.soles.forEach((o, n) => {
      if (o.kind === 1) return;
      const key = `${o.r} ${o.w}`;
      if (!sizes.includes(key)) sizes.push(key);
      const m = new T.Group(),
        drum = o.kind === 3;
      if (drum && o.x < 0) return;
      const g = build(this.parts!.get(drum ? 'drum' : `wheel${d.kind === 'roller' ? 0 : sizes.indexOf(key)}`));
      // The outer side of a wheel looks outward.
      if (!drum && o.x < 0) g.rotation.y = Math.PI;
      m.add(g);
      m.position.set(drum ? 0 : c10(o.x), c10(o.r), c10(o.z));
      m.rotation.order = 'YXZ';
      (d.spec.bend !== undefined && o.z > 0 ? this.nose : this.group).add(m);
      this.wheels.push({ m, n });
    });
  }
  private jack(s: RamSpec, i: number, to: T.Object3D): Jack {
    const one = (name: string) => {
        const o = build(this.parts!.get(name));
        to.add(o);
        return o;
      },
      n = s.stages ?? 1;
    return {
      s,
      i,
      tube: one(`ram-${s.id}`),
      rods: n === 1 ? [one(`rod-${s.id}`)] : Array.from({ length: n }, (_, k) => one(['rod', s.id, k + 1].join('-'))),
    };
  }
  /** Lays a ram between two points of the plane it works in. `flat`: it works across the machine, not along it. */
  private stretch(j: Jack, a: P2, b: P2, x: number, flat = 0) {
    const [dz, dy] = [b[0] - a[0], b[1] - a[1]],
      l = Math.hypot(dz, dy) || 1,
      out = (l - j.s.tube) / j.rods.length,
      at = (o: T.Object3D, k: number) => {
        const [u, v] = [a[0] + (dz * k) / l, a[1] + (dy * k) / l];
        if (flat) o.position.set(c10(flat * u), c10(v), c10(x));
        else o.position.set(c10(x), c10(v), c10(u));
        o.rotation.set(-Math.atan2(dy, dz), flat ? (flat * Math.PI) / 2 : 0, 0, 'YXZ');
      };
    at(j.tube, 0);
    for (const [k, o] of j.rods.entries()) at(o, j.s.tube + out * (k + 1));
  }
  /** The screen every driver looks at: engine speed, water, fuel. */
  private screen(s: (typeof CABS)['shovel']['dial']) {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 112;
    const g = c.getContext('2d');
    if (!g) return;
    const t = new T.CanvasTexture(c),
      m = new T.Mesh(
        new T.PlaneGeometry(s.w, s.w * 0.7),
        new T.MeshBasicMaterial({ map: t, toneMapped: false, side: T.DoubleSide }),
      ),
      box = new T.Mesh(
        new T.BoxGeometry(s.w + 0.03, s.w * 0.7 + 0.03, 0.035).translate(0, 0, -0.019),
        new T.MeshStandardMaterial({ color: '#17191c', roughness: 0.7 }),
      );
    t.colorSpace = T.SRGBColorSpace;
    m.position.set(...s.at);
    m.rotation.set(...s.turn, 0, 'YXZ');
    m.add(box);
    this.booth.add(m);
    this.dial = { g, t };
  }
  /** Where the driver sits, looks from, and what their hands hold, in the world. `eye`: where the head really is. */
  driver() {
    this.group.updateMatrixWorld(true);
    const c = CABS[this.d.kind],
      back = this.d.arming && this.d.kind === 'loader',
      base = new T.Matrix4()
        .makeRotationY(back ? Math.PI : 0)
        .setPosition(0, 0, c.seat)
        .premultiply(this.booth.matrixWorld),
      at = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(base),
      turn = new T.Matrix4().extractRotation(base),
      helm = this.n.helm,
      // A hand at a quarter to three.
      round = (a: number) =>
        new T.Matrix4()
          .makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(-a, 0, 0), new T.Vector3(-a * 0.35, 0.1, 0.93).normalize())
          .setPosition(c10(a * 0.19), c10(0.03), c10(-0.035))
          .premultiply(helm.matrixWorld),
      over = (k: number, a: number) => {
        const s = this.sticks[k];
        return new T.Matrix4()
          .makeBasis(
            new T.Vector3(-a, 0.25, 0).normalize(),
            new T.Vector3(a * 0.55, 0.8, -0.2).normalize(),
            new T.Vector3(-a * 0.2, -0.3, 0.93).normalize(),
          )
          .setPosition(c10(a * 0.05), c10(0.2), c10(-0.08))
          .premultiply(new T.Matrix4().copy(turn).setPosition(new T.Vector3().setFromMatrixPosition(s.matrixWorld)));
      },
      hold = this.sticks.length > 0 && (!helm || back),
      m = base.elements,
      rest = (a: number) => new T.Matrix4().makeTranslation(at(a * 0.2, 0.62, 0.3));
    // Right hand on the side of -x. Turned round on a backhoe, it takes the other stick.
    return {
      seat: at(0, 0.45, 0),
      eye: at(0, 1.27, 0.1),
      a: Math.atan2(m[8], m[10]),
      hands: hold
        ? { right: over(back ? 1 : 0, -1), left: over(back ? 0 : 1, 1) }
        : helm
          ? { right: round(1), left: round(-1) }
          : { right: rest(-1), left: rest(1) },
    };
  }
  /** Changes the tool at the end of the arm. */
  private hang() {
    const a = this.d.arm!;
    if (this.hung === a.gear) return;
    this.hung = a.gear;
    this.claw.clear();
    this.jaws = [];
    this.armPile = null;
    this.claw.add(build(this.parts!.get(a.gear)));
    const C = a.g.C * a.k;
    if (a.g.cap) {
      this.armPile = heap(c10(a.wide * 0.94), c10(C * 0.86));
      this.claw.add(this.armPile);
    } else if (a.gear !== 'hammer')
      for (const s of [-1, 1]) {
        const o = new T.Group(),
          j = build(this.parts!.get(`${a.gear}-jaw`));
        // The same claw, turned over for the other side.
        j.rotation.z = s > 0 ? 0 : Math.PI;
        o.add(j);
        o.position.set(0, c10(s * 0.2), c10(0.5));
        this.claw.add(o);
        this.jaws.push({ o, s });
      }
  }
  private shoes(t: Belted) {
    const n = Math.round((2 * t.l + 2 * Math.PI * t.r) / t.pitch);
    for (const m of build(this.parts!.get('shoe')).children as T.Mesh[]) {
      const p = new T.InstancedMesh(m.geometry, m.material, n * 2);
      p.castShadow = p.receiveShadow = true;
      p.frustumCulled = false;
      this.group.add(p);
      this.pads.push(p);
    }
  }
  /** Warm tarmac in a hopper. */
  private tar() {
    const o = heap(c10(2.3), c10(2.1));
    o.traverse((q) => {
      const m = q as T.Mesh;
      if (!m.isMesh) return;
      const k = (m.material = (m.material as T.MeshStandardMaterial).clone());
      k.color.setRGB(0.22, 0.24, 0.3);
      k.roughness = 0.55;
    });
    this.group.add(o);
    return o;
  }
  /** What hangs behind the tractor. */
  private towed() {
    const h: Hitch = this.d.hitch;
    if (this.hung !== h) {
      this.hung = h;
      this.n.tail?.removeFromParent();
      delete this.n.tail;
      this.wagon?.g.removeFromParent();
      this.wagon = null;
      if (h === 'trailer') {
        const g = build(this.parts!.get('trailer')),
          bed = build(this.parts!.get('trailerbed')),
          t = this.d.trailer!,
          q = t.bed.s,
          pile = heap(c10(q.w * 1.86), c10(q.l * 1.86)),
          wheels = t.soles.map((o) => {
            const m = new T.Group(),
              w = build(this.parts!.get('wheelT'));
            if (o.x < 0) w.rotation.y = Math.PI;
            m.add(w);
            m.position.set(c10(o.x), c10(o.r), c10(o.z));
            g.add(m);
            return m;
          });
        bed.add(pile);
        bed.position.set(0, c10(q.y - 0.1), c10(q.z - q.l));
        g.add(bed);
        this.group.parent?.add(g);
        this.wagon = { g, bed, pile, wheels };
      } else if (h !== 'none') this.n.tail = this.part(h);
    }
    if (this.n.tail) this.n.tail.position.y = c10(this.d.raised * 0.6 - 0.12);
  }
  private swung = 0;
  /** What the road builders do, from the state of their tools. */
  private roadwork(k: RoadKit) {
    const t = performance.now() / 1000;
    if (this.mixPile) {
      const f = k.mix / HOPPER;
      this.mixPile.visible = f > 0.01;
      this.mixPile.position.set(0, c10(0.68), c10(1.98));
      this.mixPile.scale.set(0.85 + 0.15 * f, c10(0.15 + 1.5 * f), 0.7 + 0.3 * f);
    }
    const { gun, screed, derrick: arm, auger, kelly } = this.n,
      pole = this.pole;
    if (gun) gun.position.y += ((this.d.spin ? 0 : c10(0.16)) - gun.position.y) * 0.2;
    if (screed) {
      // Up while travelling, on the mat while laying; the tamper shakes it.
      const to = this.d.spin ? 0.1 + (k.laying ? Math.sin(t * 90) * 0.006 : 0) : 0.42;
      screed.position.set(0, screed.position.y + (c10(to) - screed.position.y) * 0.12, c10(SCREED_AT));
    }
    if (!arm || !pole) return;
    this.rack.forEach((p, i) => {
      p.visible = i < k.rack - (k.stage === 'raise' || k.stage === 'pack' ? 1 : 0);
    });
    // Folded forward over the deck at rest, over the hole at work.
    const work = k.stage ? 1 : 0;
    this.swung += (work - this.swung) * 0.06;
    const lift = -0.06 - this.swung * (Math.PI - 0.62);
    arm.rotation.x = lift;
    const L = 3.1,
      tip = [2.15 - Math.sin(lift) * L, -2.35 + Math.cos(lift) * L],
      down = k.stage === 'drill' ? Math.min(1, k.t / DRILL) * BURIED * METRES : 0,
      over = this.swung > 0.93 && k.stage === 'drill';
    // Out of work, the screw lies along the boom.
    if (over) {
      auger.position.set(0, c10(-down), c10(AUGER_AT));
      auger.rotation.set(0, t * 9, 0);
      kelly.visible = true;
      const from = 1.9 - down;
      kelly.position.set(0, c10(from), c10(AUGER_AT));
      kelly.scale.y = Math.max(0.05, tip[0] - from);
    } else {
      kelly.visible = false;
      auger.rotation.set(lift + Math.PI / 2, 0, 0);
      auger.position.set(
        0,
        c10(2.15 - Math.sin(lift) * 0.9 - Math.cos(lift) * 0.42),
        c10(-2.35 + Math.cos(lift) * 0.9 - Math.sin(lift) * 0.42),
      );
    }
    pole.visible = k.stage === 'raise' || k.stage === 'pack';
    if (!pole.visible) return;
    // From the rack to upright over the hole, then down into it.
    const u = k.stage === 'raise' ? k.t / RAISE : 1,
      up = ease(Math.min(1, u / 0.7)),
      sink = ease(clamp((u - 0.7) / 0.3, 0, 1)),
      foot = BURIED * METRES;
    pole.rotation.set((1 - up) * (Math.PI / 2), 0, 0);
    // It turns up beside the boom, then comes into its claw.
    const beside = 0.46 * (1 - ease(clamp((u - 0.55) / 0.2, 0, 1)));
    pole.position.set(
      c10(beside),
      c10((1 - up) * 3.6 + up * (foot + 0.2) * (1 - sink)),
      c10(AUGER_AT + (1 - up) * 0.6),
    );
  }

  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private ex = new T.Vector3(1, 0, 0);
  private feel: Record<string, number> = {};
  /** `x0, z0`: corner of the site on the map. `seat`: seen from the driver's seat. `alone`: nobody on board. */
  update(x0: number, z0: number, seat: boolean, alone = false) {
    const d = this.d,
      g = this.group,
      b = d.body,
      o = b.origin,
      t = performance.now() / 1000;
    g.position.set(x0 + c10(o[0]), c10(o[1]), z0 + c10(o[2]));
    this.m4.makeBasis(new T.Vector3(...b.x), new T.Vector3(...b.y), new T.Vector3(...b.z));
    g.quaternion.setFromRotationMatrix(this.m4);
    const c = CABS[d.kind];
    if (c.on === 'post') this.post.rotation.y = d.arm ? d.arm.yaw : (d.boom?.swing ?? 0);
    if (!this.ready) return;
    const n = this.n;
    if (n.panes) n.panes.visible = !seat;
    // The driver's own head is inside the headrest.
    const turned = d.kind === 'loader' && d.arming;
    n.chair.rotation.y = turned ? Math.PI : 0;
    // A running engine shakes the whole machine, a little more when it strains and near idle.
    if (d.engine.on) {
      g.position.y += Math.sin(t * d.engine.rpm * 0.052) * 0.00016 * (1 + d.effort * 1.4);
      g.position.x += Math.sin(t * 71) * 0.00009 * (1 + d.effort);
    }
    // Levers follow the hand, not the order.
    const f = this.feel,
      ask = d.orders;
    for (const k of 'swing stick boom bucket lift curl tilt go turn luff hoist'.split(' '))
      f[k] = (f[k] ?? 0) + ((alone ? 0 : (ask[k] ?? 0)) - (f[k] ?? 0)) * 0.2;
    // sticks[0] stands under the right hand.
    const back = turned ? -1 : 1;
    this.sticks[turned ? 1 : 0]?.rotation.set(
      -(f.boom + f.lift + f.hoist) * 0.3 * back,
      0,
      -(f.bucket + f.curl + f.tilt) * 0.3 * back,
    );
    this.sticks[turned ? 0 : 1]?.rotation.set(
      (f.stick + f.luff + (d.kind === 'dozer' ? f.go : 0)) * 0.3 * back,
      0,
      -(f.swing + (d.kind === 'dozer' ? f.turn : 0)) * 0.3 * back,
    );
    if (n.helm) n.helm.rotation.z = -d.steer * 4.2;
    if (this.flash)
      (this.flash.material as T.MeshStandardMaterial).emissiveIntensity =
        d.beacon && d.lights ? Math.max(0, Math.sin(t * 9)) ** 6 * 7 : 0;
    if (this.wiper) this.wiper.rotation.z = this.rain ? Math.sin(t * 2.6) * 0.75 + 0.2 : 1.3;
    if (seat && t - this.told > 0.2) this.gauges(t);
    this.nose.rotation.y = d.bow;
    for (const w of this.wheels) {
      const s = d.soles[w.n];
      w.m.rotation.set((s.o.belt?.run ?? 0) / s.r, d.spec.bend !== undefined ? 0 : s.o.a, 0);
    }
    if (this.pads.length) this.tracks(TRACKS[d.kind]!);
    const q = frames(d);
    if (d.front) this.lifter();
    if (d.arm) this.reach(q);
    if (d.kind === 'tractor') this.towed();
    if (n.ripper) {
      n.ripper.position.set(0, c10(0.55 + d.ripper * 0.62), c10(-2.55));
      n.ripper.rotation.x = d.ripper * -0.3;
    }
    if (d.bed) this.tipping(n.bed, this.bedPile!, d.bed);
    if (n.bed) n.bed.position.set(0, c10(d.spec.bed!.y - 0.1), c10(d.spec.bed!.z - d.spec.bed!.l));
    if (d.trailer && this.wagon) {
      const w = this.wagon,
        u = d.trailer.body,
        p = u.origin;
      if (!w.g.parent) g.parent?.add(w.g);
      w.g.position.set(x0 + c10(p[0]), c10(p[1]), z0 + c10(p[2]));
      this.m4.makeBasis(new T.Vector3(...u.x), new T.Vector3(...u.y), new T.Vector3(...u.z));
      w.g.quaternion.setFromRotationMatrix(this.m4);
      this.tipping(w.bed, w.pile, d.trailer.bed);
      w.wheels.forEach((m, i) => {
        m.rotation.x = (d.trailer!.soles[i].o.belt?.run ?? 0) / d.trailer!.soles[i].r;
      });
    }
    for (const j of this.jacks) if (j.s.id !== 'foot') this.stretch(j, ...ends(j.s, q), j.s.x[j.i]);
    this.stand();
    if (d.boom) this.lifting(x0, z0, q);
    if (this.kit) this.roadwork(this.kit);
  }
  /** Set by the weather: the wiper runs. */
  rain = false;
  private v3 = new T.Vector3();
  /** Feet of a backhoe, outriggers of a crane. */
  private stand() {
    const d = this.d,
      u = d.legs;
    if (d.kind === 'loader') {
      const a = FEET.up + (FEET.down - FEET.up) * u,
        at = (l: number): P2 => [FEET.x + Math.cos(a) * l, FEET.y + Math.sin(a) * l];
      this.feet.forEach((f, i) => {
        f.leg.rotation.set(0, f.x > 0 ? 0 : Math.PI, a, 'YXZ');
        const [x, y] = at(FEET.long);
        f.pad.position.set(c10(f.x * x), c10(y), c10(FEET.z));
        // The pad hangs along the folded leg, and lies flat once down.
        f.pad.rotation.z = f.x * (1 - u) * 1.1;
        this.stretch(this.jacks[this.jacks.length - 2 + i], FEET.ram, at(FEET.at), FEET.z, f.x);
      });
    } else if (d.spec.crane) {
      const s = d.spec.crane,
        out = clamp(u * 1.6, 0, 1),
        down = clamp(u * 2.4 - 1.4, 0, 1);
      for (const f of this.feet) {
        // First the beams slide out, then the jacks come down.
        const x = f.x * (1.28 + (s.legs[0] - 1.28) * out);
        f.leg.position.set(c10(x), c10(0.87), c10(f.z * s.legs[1]));
        f.pad.position.set(c10(x), c10(0.34 - 0.5 * down), c10(f.z * s.legs[1]));
      }
    }
  }
  private tipping(
    bed: T.Object3D,
    pile: T.Object3D,
    b: { tip: number; load: number; tone: number; s: { cap: number; l: number } },
  ) {
    const f = (b.load * 1.2) / b.s.cap;
    bed.rotation.x = -b.tip;
    pile.visible = f > 0.02;
    stain(pile, b.tone);
    // It slides towards the tailgate as the bed rises.
    pile.position.set(0, c10(0.12), c10(b.s.l) - b.tip * 0.06);
    pile.scale.set(0.85 + 0.15 * f, c10(0.2 + 2.6 * f), 0.66 + 0.34 * f);
  }
  /** Front bucket on its arms, or blade. */
  private lifter() {
    const f = this.d.front!,
      s = f.s,
      n = this.n;
    if (s.kind === 'bucket') {
      const [z, y] = f.pin(),
        fill = (f.load * 1.2) / s.cap;
      n.arms.position.set(0, c10(s.py), c10(s.pz));
      n.arms.rotation.x = -f.lift;
      this.scoop.position.set(0, c10(y), c10(z));
      this.scoop.rotation.x = -f.curl;
      this.pile!.visible = fill > 0.02;
      stain(this.pile!, f.tone);
      this.pile!.position.set(0, c10(-s.up + 0.03), c10(s.C * 0.42));
      this.pile!.scale.set(0.75 + 0.25 * fill, c10(0.1 + s.tall * 1.9 * fill), 0.62 + 0.34 * fill);
      return;
    }
    const z = s.pz + s.A + s.C;
    this.scoop.position.set(c10(f.shift), c10(f.lift), c10(z));
    this.scoop.rotation.set(0, f.yaw, f.cant, 'YXZ');
    if (n.arms && n.circle) {
      n.arms.position.set(0, c10(1.2), c10(3.3));
      n.arms.rotation.x = Math.atan2(f.lift + s.tall + 0.12 - 1.2, 3.3 - (z - 0.15));
    } else if (n.arms) {
      // Push arms, from the frames of the tracks to the bottom of the blade.
      n.arms.position.set(0, c10(s.py - 0.1), c10(0.1));
      n.arms.rotation.x = -Math.atan2(f.lift + 0.48 - (s.py - 0.1), z - 0.36 - 0.1);
    }
    if (n.circle) {
      // The blade slides under the circle; a drawbar holds the circle from the front axle.
      n.circle.position.set(0, c10(f.lift + s.tall + 0.12), c10(z - 0.15));
      n.circle.rotation.y = f.yaw;
    }
  }
  /** Boom, stick, tool: angles straight from the physics. */
  private reach(q: ReturnType<typeof frames>) {
    this.hang();
    const a = this.d.arm!,
      n = this.n,
      put = (o: T.Object3D, [z, y, w]: [number, number, number]) => {
        o.position.set(0, c10(y), c10(z));
        o.rotation.x = -w;
      };
    this.post.rotation.y = a.yaw;
    put(n.boom, q.boom!);
    put(n.stick, q.stick!);
    put(this.claw, q.tool!);
    this.claw.rotation.z = 0;
    if (a.lean) this.claw.rotateZ(a.lean);
    const t = TILT[this.d.kind],
      [lz, ly] = q.lever!;
    if (t) {
      // Both bars meet at the end of the bucket ram.
      const from = (o: T.Object3D, z: number, y: number) => put(o, [z, y, Math.atan2(ly - y, lz - z)]),
        [sz, sy, sa] = q.stick!,
        [tz, ty, ta] = q.tool!,
        u = a.s.B - t.back;
      from(n.lever, sz + Math.cos(sa) * u, sy + Math.sin(sa) * u);
      from(
        n.link,
        tz + Math.cos(ta) * t.ear[0] - Math.sin(ta) * t.ear[1],
        ty + Math.sin(ta) * t.ear[0] + Math.cos(ta) * t.ear[1],
      );
    }
    if (this.armPile) {
      const f = (a.load * 1.2) / a.cap,
        C = a.g.C * a.k;
      this.armPile.visible = f > 0.03;
      stain(this.armPile, a.tone);
      // Its mouth looks down the arm: the heap stands the other way up.
      this.armPile.rotation.x = Math.PI;
      this.armPile.position.set(0, c10(C * 0.34 * (1 - f * 0.6)), c10(C * 0.4));
      this.armPile.scale.set(0.8 + 0.2 * f, c10(C * (0.1 + 0.72 * f)), 0.6 + 0.36 * f);
    }
    for (const w of this.jaws) w.o.rotation.x = -w.s * (a.claw * 0.95 - 0.12);
    if (a.gear === 'hammer' && a.beat) this.claw.position.y += Math.sin(a.beat * 6.283) * 0.0016;
  }
  /** Boom of a crane, its cable and its hook, which hang in the world and not on the machine. */
  private lifting(x0: number, z0: number, q: ReturnType<typeof frames>) {
    const d = this.d,
      b = d.boom!,
      [bz, by, a] = q.boom!,
      out = b.long - b.s.long[0];
    for (let i = 0; i < 4; i++) {
      const u = (out * i) / 3,
        o = this.n[`boom${i}`];
      o.position.set(0, c10(by + Math.sin(a) * u), c10(bz + Math.cos(a) * u));
      o.rotation.x = -a;
    }
    const to = this.group.parent;
    if (!to || !this.hook || !this.cable) return;
    if (this.hook.parent !== to) to.add(this.hook, this.cable);
    const p = d.hook.p,
      h = d.body.at(b.head());
    this.hook.position.set(x0 + c10(p[0]), c10(p[1]), z0 + c10(p[2]));
    this.hook.rotation.y = b.swing + d.a;
    const e = this.v3.set(x0 + c10(h[0]), c10(h[1] - 0.35), z0 + c10(h[2])),
      w = this.w3.copy(this.hook.position);
    w.y += c10(0.45);
    this.cable.position.copy(e).add(w).multiplyScalar(0.5);
    this.cable.scale.y = e.distanceTo(w);
    this.cable.quaternion.setFromUnitVectors(this.ey, e.sub(w).normalize());
  }
  private w3 = new T.Vector3();
  private ey = new T.Vector3(0, 1, 0);
  /** Redraws the screen of the cab. */
  private gauges(t: number) {
    this.told = t;
    const q = this.dial;
    if (!q) return;
    const { g } = q,
      e = this.d.engine,
      bar = (y: number, k: number, name: string, c: string) => {
        g.fillStyle = '#9fb4bd';
        g.fillText(say(name), 10, y);
        g.fillStyle = '#26343b';
        g.fillRect(62, y - 9, 88, 9);
        g.fillStyle = c;
        g.fillRect(62, y - 9, 88 * clamp(k, 0, 1), 9);
      };
    g.fillStyle = '#0d1519';
    g.fillRect(0, 0, 160, 112);
    g.font = '700 26px system-ui';
    g.fillStyle = '#e9f4f7';
    g.fillText(`${Math.round(e.rpm / 10) * 10}`, 10, 32);
    g.font = '11px system-ui';
    g.fillStyle = '#9fb4bd';
    g.fillText(say('tr/min'), 78, 32);
    const x = this.d.box;
    g.fillStyle = '#ffd45c';
    g.fillText(
      x
        ? x.way
          ? `${x.way > 0 ? say('AV') : say('AR')} ${x.gear + 1}`
          : 'N'
        : `${(Math.abs(this.d.v) * 36).toFixed(0)} km/h`,
      122,
      32,
    );
    bar(54, (e.heat - 40) / 80, 'EAU', e.heat > 103 ? '#ff5a3c' : '#58c48a');
    bar(72, e.fuel / e.spec.tank, 'GAZOLE', '#58c48a');
    bar(90, this.d.pump.bar / this.d.pump.relief, 'HUILE', this.d.pump.squeal ? '#ff5a3c' : '#5aa9e0');
    g.fillStyle = this.d.park ? '#ff5a3c' : '#2f4149';
    g.fillText(say('FREIN'), 10, 106);
    q.t.needsUpdate = true;
  }
  /** Shoes of the tracks run around their two wheels. */
  private tracks(t: Belted) {
    const n = this.pads[0].count / 2,
      // The joint between two shoes runs on the wheels: the plates are bolted outside it.
      R = t.r - 0.045,
      P = 2 * t.l + 2 * Math.PI * R;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < n; i++) {
        let u = ((i / n) * P - this.d.belts[k].run) % P;
        if (u < 0) u += P;
        let y: number, z: number, a: number;
        if (u < t.l) [y, z, a] = [0, t.l / 2 - u, 0];
        else if (u < t.l + Math.PI * R) {
          a = (u - t.l) / R;
          [y, z] = [R - Math.cos(a) * R, -t.l / 2 - Math.sin(a) * R];
        } else if (u < 2 * t.l + Math.PI * R) {
          // The upper run sags a little between its rollers.
          const w = (u - t.l - Math.PI * R) / t.l;
          [y, z, a] = [2 * R - Math.abs(Math.sin(w * Math.PI * 3)) * 0.03, -t.l / 2 + w * t.l, Math.PI];
        } else {
          a = Math.PI + (u - 2 * t.l - Math.PI * R) / R;
          [y, z] = [R - Math.cos(a) * R, t.l / 2 - Math.sin(a) * R];
        }
        this.q.setFromAxisAngle(this.ex, a);
        this.m4.makeRotationFromQuaternion(this.q).setPosition((k ? -1 : 1) * c10(t.x), c10(y + 0.045), c10(z));
        for (const p of this.pads) p.setMatrixAt(k * n + i, this.m4);
      }
    for (const p of this.pads) p.instanceMatrix.needsUpdate = true;
  }
  /** The models stay in the garage, for the next time: only what was made here goes. */
  dispose() {
    this.gone = true;
    for (const g of [this.group, this.hook, this.cable, this.wagon?.g]) g?.removeFromParent();
    for (const p of this.pads) p.dispose();
    this.cable?.geometry.dispose();
    this.dial?.t.dispose();
  }
}
