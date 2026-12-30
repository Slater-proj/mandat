/**
 * A space centre at work. What stands on it tells how far the programme is: a test stand, then small rockets in their
 * cradle, then the tower that grows level after level and the giant it stacks, launches and catches again. How things fly
 * is in `flights.ts`, what they look like in `launchers.ts`; here they are put together, with fire, steam and noise.
 */
import { flightOf, MISSIONS, type RocketId } from '@mandat/shared';
import * as T from 'three';
import { fire, S } from '../state.ts';
import type { Dust } from './dust.ts';
import {
  booster,
  CRAFTS,
  type Craft,
  clamp,
  ease,
  gaze,
  HOVER,
  type Layout,
  LEG,
  layoutOf,
  type Pose,
  RETURN,
  SLAB,
  ship,
  TOWER,
  upper,
} from './flights.ts';
import { LEVEL, LEVELS, pieces, REACH } from './launchers.ts';
import { mark, TRENCH } from './pad.ts';
import { plume } from './plume.ts';
import { facing } from './traffic.ts';

type RGB = [number, number, number];
type Flyer = Exclude<RocketId, 'stand'>;
const FLYERS = ['light', 'medium', 'giant'] as const;
const STEAM: RGB = [0.95, 0.95, 0.96],
  DUST: RGB = [0.8, 0.76, 0.7],
  /** Seconds an engine burns on its stand, and the whole of that scene. */
  BURN = 16,
  TEST = 24,
  /** Instant a bad engine breaks. */
  SNAP = 6,
  SCRAPS = 16;

/** Steel under the sun: the colours are in the vertices. */
const metal = new T.MeshPhongMaterial({ vertexColors: true, specular: '#8d979c', shininess: 45 }),
  lamp = new T.MeshBasicMaterial({ color: '#ff3b2e', toneMapped: false });
const glow = (color: string, opacity: number, blending: T.Blending) =>
  new T.MeshBasicMaterial({ color, transparent: true, opacity, blending, depthWrite: false, toneMapped: false });
const halo = (() => {
  const m = glow('#ffffff', 0.5, T.AdditiveBlending);
  m.vertexColors = true;
  m.side = T.DoubleSide;
  return m;
})();
function part(g: T.Object3D, geo: T.BufferGeometry, m: T.Material = metal) {
  const o = new T.Mesh(geo, m);
  o.castShadow = o.receiveShadow = m === metal;
  g.add(o);
  return o;
}
/** Light of the engines on the ground: strong under them, nothing at the edge. */
function pool() {
  const g = new T.RingGeometry(0, 2.1, 40, 8).rotateX(-Math.PI / 2),
    P = g.attributes.position,
    rgba = new Float32Array(P.count * 4),
    c = new T.Color('#ffb066');
  for (let i = 0; i < P.count; i++)
    rgba.set([c.r, c.g, c.b, (1 - Math.hypot(P.getX(i), P.getZ(i)) / 2.1) ** 1.8 || 0], i * 4);
  g.setAttribute('color', new T.BufferAttribute(rgba, 4));
  return g;
}
interface Stage {
  g: T.Group;
  fire: T.Group;
  half: number;
  /** Length of its flame at full power. */
  long: number;
}
/** Folded along the hull, then out, with the weight on their feet. */
const FOLDED = -(Math.PI - 0.06),
  OPEN = -Math.PI / 3;

class Site {
  t0 = -1;
  /** What is going on: a flight, a return, or a fire on the stand. */
  private act: { rocket: RocketId; end: 1 | 2 | 3 } = { rocket: 'giant', end: 1 };
  private root = new T.Group();
  private stages = {} as Record<Flyer, [Stage, Stage]>;
  private legs: T.Object3D[] = [];
  private flaps: { o: T.Object3D; side: number }[] = [];
  private tower: T.InstancedMesh;
  private top = new T.Group();
  private arms = new T.Group();
  private jaws: { o: T.Object3D; side: number }[] = [];
  private link: T.Mesh;
  private mount: T.Mesh;
  private cradles = {} as Record<'light' | 'medium', T.Mesh>;
  private jet: T.Group;
  /** Both halves of the fire, once the ridge of the trench has split it. */
  private washes: T.Group[];
  private halo: T.Mesh;
  private scraps: T.InstancedMesh;
  private puffs = 0;
  private said = 0;
  /** Scale of the whole plan: sites founded before the giant are smaller. */
  private k: number;
  private lay: Layout;
  constructor(
    private scene: T.Scene,
    private dust: Dust,
    readonly city: number,
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly turn: number,
    n: number,
  ) {
    this.lay = layoutOf(n);
    this.k = n / this.lay.span;
    const { root } = this,
      P = pieces();
    root.position.set(x, y, z);
    root.rotation.y = turn;
    root.scale.setScalar(this.k);
    for (const f of FLYERS) {
      const c = CRAFTS[f],
        make = (i: 0 | 1): Stage => {
          const g = new T.Group();
          part(g, P.stages[f][i]);
          const half = (i ? c.second : c.first) / 2,
            // As long as the whole rocket is tall, at full power, for the giant as for the others.
            long = (i ? 0.45 : 0.92) * (c.first + c.second),
            fire = plume(c.r * (i ? 0.8 : 0.95), long);
          g.add(fire);
          g.visible = false;
          root.add(g);
          return { g, fire, half, long };
        };
      this.stages[f] = [make(0), make(1)];
    }
    for (let i = 0; i < 4; i++) {
      const q = new T.Group();
      q.rotation.y = (i * Math.PI) / 2;
      const l = part(q, P.leg);
      l.position.set(0, -CRAFTS.medium.first / 2 + 0.2, CRAFTS.medium.r + 0.012);
      l.rotation.x = FOLDED;
      this.stages.medium[0].g.add(q);
      this.legs.push(l);
    }
    const { r, second } = CRAFTS.giant;
    for (const side of [-1, 1])
      for (const [geo, y, far] of [
        [P.aft, -second / 2 + 0.5, 0.95],
        [P.fore, second / 2 - 0.82, 0.74],
      ] as const) {
        const q = part(this.stages.giant[1].g, geo);
        q.position.set(0, y, side * r * far);
        if (side < 0) q.scale.z = -1;
        this.flaps.push({ o: q, side });
      }
    this.tower = new T.InstancedMesh(P.level, metal, LEVELS);
    for (let i = 0; i < LEVELS; i++) this.tower.setMatrixAt(i, new T.Matrix4().makeTranslation(0, i * LEVEL, 0));
    this.tower.castShadow = this.tower.receiveShadow = true;
    this.tower.frustumCulled = false;
    this.tower.position.set(this.lay.giant[0] + TOWER, 0.03, this.lay.giant[1]);
    part(this.top, P.head);
    for (const s of [-1, 1]) {
      const l = part(this.top, new T.SphereGeometry(0.03, 10, 8), lamp);
      l.position.set(s * 0.42, 0.12, 0.42);
    }
    this.top.position.set(this.lay.giant[0] + TOWER, 0, this.lay.giant[1]);
    part(this.arms, P.carriage);
    for (const side of [-1, 1]) {
      const q = part(this.arms, P.arm);
      q.position.set(0.52, 0, side * (r + 0.075));
      this.jaws.push({ o: q, side });
    }
    this.arms.position.set(this.lay.giant[0] + TOWER, 0, this.lay.giant[1]);
    this.link = part(root, P.link);
    this.link.position.set(
      this.lay.giant[0] + TOWER + 0.42,
      CRAFTS.giant.table + CRAFTS.giant.first + 0.55,
      this.lay.giant[1],
    );
    this.mount = part(root, P.mount);
    this.mount.position.set(this.lay.giant[0], 0.02, this.lay.giant[1]);
    for (const f of ['light', 'medium'] as const) {
      const q = (this.cradles[f] = part(root, P.cradles[f]));
      q.position.set(this.lay.light[0], 0.06, this.lay.light[1]);
    }
    // Its name down the bare steel of the ship, and its mark on the hall where rockets are stacked.
    const name = mark('hull', 1.5, r * 1.006);
    name.rotation.y = Math.PI / 2 - 0.5;
    name.position.y = -0.35;
    this.stages.giant[1].g.add(name);
    const sign = mark('round', 1.25);
    sign.position.set(this.lay.hall[0], 3.05, this.lay.hall[1] + 0.878);
    root.add(sign);
    this.washes = [-1, 1].map((s) => {
      const w = plume(0.3, 2.4);
      w.position.set(this.lay.giant[0], 0.34, this.lay.giant[1] + s * 0.3);
      w.rotation.x = -s * (Math.PI / 2 + 0.1);
      root.add(w);
      return w;
    });
    this.jet = plume(0.075, 1);
    root.add(this.jet);
    this.jet.position.set(this.lay.bench[0], 0.22, this.lay.bench[1] - 0.2);
    this.jet.rotation.x = Math.PI / 2;
    this.halo = new T.Mesh(pool(), halo.clone());
    this.halo.visible = false;
    this.scraps = new T.InstancedMesh(new T.BoxGeometry(1, 0.06, 0.7), metal.clone(), SCRAPS);
    (this.scraps.material as T.MeshPhongMaterial).vertexColors = false;
    (this.scraps.material as T.MeshPhongMaterial).color.set('#6d7579');
    this.scraps.visible = false;
    this.scraps.frustumCulled = false;
    root.add(this.tower, this.top, this.arms, this.halo, this.scraps);
    scene.add(root);
  }
  drop() {
    this.scene.remove(this.root);
    // The big pieces are shared by all the sites: only what belongs to this one goes.
    this.tower.dispose();
    this.scraps.geometry.dispose();
    this.scraps.dispose();
    this.halo.geometry.dispose();
    (this.halo.material as T.Material).dispose();
  }
  /** From the plan of the site to the map. */
  private at(x: number, y: number, z: number): [number, number, number] {
    const c = Math.cos(this.turn),
      s = Math.sin(this.turn),
      k = this.k;
    return [this.x + (x * c + z * s) * k, this.y + y * k, this.z + (z * c - x * s) * k];
  }
  private puff(
    x: number,
    y: number,
    z: number,
    v: number,
    up: number,
    size: number,
    life: number,
    c: RGB,
    alpha = 0.75,
  ) {
    const a = Math.random() * 6.2832,
      [X, Y, Z] = this.at(x, y, z),
      q = v * (0.6 + Math.random() * 0.8) * this.k,
      w = size * this.k;
    this.dust.puff({
      x: X,
      y: Y,
      z: Z,
      vx: Math.cos(a) * q,
      vy: up * this.k,
      vz: Math.sin(a) * q,
      life: life * (0.7 + Math.random() * 0.6),
      from: w * 0.4,
      to: w * (1.2 + Math.random() * 0.8),
      alpha,
      c,
    });
  }
  private say(step: number, k: 'hit' | 'launch' | 'boom') {
    if (this.said >= step) return;
    this.said = step;
    fire('noise', [{ k, x: this.x, y: this.z, r: 1 }]);
  }
  private home(f: Flyer) {
    return f === 'giant' ? this.lay.giant : this.lay.light;
  }
  /** Puts a stage where its flight says, with its flame. `o`: foot of its pad. */
  private pose(s: Stage, p: Pose, o: readonly [number, number], sec: number, base = 0) {
    s.g.visible = p.near > 0.02;
    s.g.position.set(o[0] + p.x, base + p.y, o[1] + p.z);
    s.g.rotation.z = p.a;
    s.g.scale.setScalar(Math.max(0.02, p.near));
    s.fire.visible = p.thrust > 0.02;
    if (!s.fire.visible) return;
    s.fire.position.y = -s.half;
    const low = base + p.y - s.half * Math.cos(p.a),
      // Over the big pad, the ridge stops the fire before the ground does.
      stop = o === this.lay.giant && Math.abs(p.x) < 0.4 ? TRENCH.ridge : 0,
      flick = 0.93 + 0.07 * Math.sin(sec * 61) + 0.05 * Math.sin(sec * 97),
      // The thinner the air, the wider the flame; close to the ground it is stopped by what is below.
      wide = (0.85 + p.thrust * 0.25) * (1 + clamp(low / 50, 0, 1.8)),
      long = Math.min(s.long * p.thrust * flick * (1 + clamp(low / 90)), Math.max(0.12, low - stop + 0.02));
    s.fire.scale.set(wide, long, wide);
  }
  private stow(...l: Flyer[]) {
    for (const f of l)
      for (const s of this.stages[f]) {
        s.g.visible = false;
        s.fire.visible = false;
      }
  }
  private setLegs(out: number) {
    for (const l of this.legs) l.rotation.x = FOLDED + (OPEN - FOLDED) * ease(out);
  }
  /** `flat`: folded back against the wind, 0 when they stick out. */
  private setFlaps(flat: number) {
    for (const q of this.flaps) q.o.rotation.y = -q.side * flat * 0.9;
  }
  /** How far the jaws stand apart, and how high above their catching place the arms are. */
  private grip(open: number, high: number) {
    this.arms.position.y = REACH + high;
    for (const q of this.jaws) q.o.rotation.y = -q.side * open * 0.75;
  }
  /** The tower, from nothing at 0 to its crane at 1. */
  private raise(grown: number) {
    const n = Math.round(LEVELS * clamp(grown * 1.05));
    this.tower.count = n;
    this.tower.visible = n > 0;
    this.top.visible = n > 0;
    this.top.position.y = 0.03 + n * LEVEL;
    this.mount.visible = grown > 0.2;
    this.arms.visible = this.link.visible = grown >= 0.95;
  }
  /** Starts a scene, or starts it again for the pleasure of the eye. */
  go(sec: number, code: number) {
    this.act = flightOf(code);
    this.t0 = sec;
    this.puffs = 0;
    this.said = 0;
    this.scraps.visible = false;
  }
  private get long() {
    const { rocket, end } = this.act;
    if (rocket === 'stand') return TEST;
    if (end === 3) return RETURN.end;
    return end === 2 ? CRAFTS[rocket].fail + 14 : CRAFTS[rocket].end;
  }
  /** What deserves to be followed, on the map, and how much the eye should hold to it. Null when nothing flies. */
  gaze(sec: number): { at: [number, number, number]; hold: number } | null {
    const t = sec - this.t0,
      { rocket, end } = this.act;
    if (this.t0 < 0 || t > this.long || rocket === 'stand') return null;
    // Comes to the eye slowly, and gives it back slowly.
    const hold = (from: number, to: number) => ease((t - from) / 4) * (1 - ease((t - to) / 4));
    if (end === 3) {
      const p = ship(t);
      return {
        at: this.at(this.lay.landing[0] + p.x, SLAB + p.y, this.lay.landing[1]),
        hold: ease(t / 2.5) * hold(-9, RETURN.end - 4),
      };
    }
    const c = CRAFTS[rocket],
      o = this.home(rocket),
      p = gaze(c, end === 2 ? Math.min(t, c.fail) : t),
      last = end === 2 ? c.fail + 1 : c.way === 'lost' ? c.end : c.end - 4;
    return { at: this.at(o[0] + p.x, p.y, o[1] + p.z), hold: hold(c.hold, last) };
  }
  /** Between two scenes: what stands on the site tells how far the programme is. */
  private rest() {
    const o = S.cities[this.city]?.orbit,
      cur = o?.cur ? MISSIONS[o.cur] : null,
      ready = o && cur ? 1 - o.left / cur.days : 0,
      flown = (f: RocketId) => !!o?.done.some((m) => MISSIONS[m].rocket === f),
      { light, medium, giant } = CRAFTS,
      big = flown('giant'),
      still = { a: 0, thrust: 0, near: 1, z: 0 };
    this.stow('light', 'medium', 'giant');
    this.jet.visible = this.halo.visible = this.scraps.visible = false;
    this.wash(0, 0);
    this.raise(
      big ? 1 : cur?.rocket === 'giant' ? 0.3 + ready * 1.3 : flown('medium') && o?.done.includes('station') ? 0.3 : 0,
    );
    // Rockets come out of the hall when most of the work is done.
    const up = cur && cur.rocket !== 'stand' && ready > 0.45 ? (cur.rocket as Flyer) : null;
    for (const f of ['light', 'medium'] as const) {
      const c = CRAFTS[f];
      this.cradles[f].visible =
        up === f || (!up && (f === 'medium' ? flown('medium') : flown('light') && !flown('medium')));
      this.cradles[f].rotation.z = 0;
      if (up !== f) continue;
      this.pose(this.stages[f][0], { ...still, x: 0, y: c.table + c.first / 2 }, this.lay.light, 0);
      this.pose(this.stages[f][1], { ...still, x: 0, y: c.table + c.first + c.second / 2 }, this.lay.light, 0);
    }
    // The first stage that came down on its legs waits there for the next flight of its kind.
    this.setLegs(up === 'medium' ? 0 : 1);
    if (up !== 'medium' && flown('medium') && !big)
      this.pose(this.stages.medium[0], { ...still, x: 0, y: SLAB + LEG + medium.first / 2 }, this.lay.landing, 0);
    const [first, second] = this.stages.giant;
    if (big || up === 'giant')
      this.pose(first, { ...still, x: 0, y: giant.table + giant.first / 2 }, this.lay.giant, 0);
    this.setFlaps(0);
    const whole = up === 'giant' && ready > 0.7;
    if (whole)
      this.pose(second, { ...still, x: 0, y: giant.table + giant.first + giant.second / 2 }, this.lay.giant, 0);
    else if (big && !o?.aloft)
      this.pose(second, { ...still, x: 0, y: SLAB + 0.1 + giant.second / 2 }, this.lay.landing, 0);
    this.grip(whole ? 0.5 : 0.04, whole ? 0.75 : -0.02);
    this.link.rotation.y = whole ? 0 : 1.2;
    // A full rocket breathes: the cold tanks vent.
    if (up && ready > 0.8 && Math.random() < 0.06) {
      const c = up === 'giant' ? giant : up === 'medium' ? medium : light,
        [x, z] = this.home(up);
      this.puff(x + c.r, c.table + c.first * (0.3 + Math.random() * 0.6), z, 0.25, 0, c.r * 2.6, 2.5, STEAM, 0.5);
    }
  }
  /** Returns the strength of the tremor. */
  update(sec: number): number {
    const t = sec - this.t0;
    if (this.t0 < 0 || t > this.long) {
      this.t0 = -1;
      this.rest();
      return 0;
    }
    // Smoke is thrown at fixed instants of the scene, caught up after a slow image, a bounded number at a time.
    if (t - this.puffs / 30 > 1.2) this.puffs = Math.floor((t - 1.2) * 30);
    const from = this.puffs;
    this.puffs = Math.max(from, Math.floor(t * 30));
    const steps = Array.from({ length: this.puffs - from }, (_, i) => (from + i) / 30),
      { rocket, end } = this.act;
    if (rocket === 'stand') return this.trial(t, sec, steps, end === 2);
    if (end === 3) return this.comeback(t, sec, steps);
    const c = CRAFTS[rocket];
    if (end === 2 && t > c.fail) {
      const p = booster(c, c.fail),
        [x, z] = this.home(rocket);
      this.stow(rocket);
      return this.burst(
        t - c.fail,
        steps.map((q) => q - c.fail),
        [x + p.x, p.y + c.first / 2, z],
        c.r * 3.1,
      );
    }
    return this.fly(rocket, c, t, sec, steps);
  }
  private fly(f: Flyer, c: Craft, t: number, sec: number, steps: number[]) {
    const [first, second] = this.stages[f],
      o = this.home(f),
      b = booster(c, t),
      s = upper(c, t);
    this.stow(...FLYERS.filter((q) => q !== f));
    this.pose(first, b, o, sec);
    if (s) this.pose(second, s, o, sec);
    else second.g.visible = false;
    if (f !== 'giant') {
      // The cradle leans back just before the clamps let go.
      this.cradles[f].visible = true;
      this.cradles[f === 'light' ? 'medium' : 'light'].visible = false;
      this.cradles[f].rotation.z = 0.24 * ease((t - c.hold + 1) / 1.6);
      this.setLegs((t - c.home + 3.2) / 2.2);
    } else {
      this.raise(1);
      this.setFlaps(0);
      this.link.rotation.y = 1.2 * ease(t / 2.2);
      const near = t - c.home;
      this.grip(
        near < -8 ? 0.5 + 0.3 * ease(t / c.hold) : 0.8 * (1 - ease((near + 0.7) / 0.9)) + 0.04,
        near < -10 ? 0.75 : near < 0 ? HOVER : b.y - c.table - c.first / 2 - 0.02,
      );
    }
    // Light on the ground when an engine burns close to it.
    const low = b.y - c.first / 2,
      near = b.thrust * clamp(1 - low / (c.first * 1.6)),
      big = c.r / 0.321;
    this.blaze(near, o[0] + b.x, o[1] + b.z, 0.4 + big * 0.9, sec);
    this.wash(f === 'giant' && Math.abs(b.x) < 0.4 ? b.thrust * clamp(1.15 - (low - c.table) / 4) : 0, sec);
    for (const q of steps) this.smoke(f, c, q, big);
    if (t > c.sep) this.say(1, 'hit');
    // Faster than sound on the way down: the bang arrives just before the engines.
    if (c.way !== 'lost' && t > c.home - 6) this.say(2, 'boom');
    if (c.way !== 'lost' && t > c.home - 4.6) this.say(3, 'launch');
    return (t < c.sep ? 0.5 * clamp(1 - low / 22) * b.thrust : near * 0.3) * (0.35 + big * 0.65);
  }
  private blaze(k: number, x: number, z: number, wide: number, sec: number) {
    this.halo.visible = k > 0.02;
    this.halo.position.set(x, 0.13, z);
    this.halo.scale.setScalar(wide);
    (this.halo.material as T.MeshBasicMaterial).opacity = k * (0.42 + 0.06 * Math.sin(sec * 47));
  }
  /** Fire leaves the trench by both ends, as long as the engines are close enough to feed it. */
  private wash(k: number, sec: number) {
    this.washes.forEach((w, i) => {
      w.visible = k > 0.03;
      const flick = 0.92 + 0.08 * Math.sin(sec * 53 + i * 2);
      w.scale.set(1.3, 2.4 * k * flick, 0.75);
    });
  }
  /** A puff that goes where it is thrown: speeds in cells per second, on the plan of the site. */
  private gust(
    at: [number, number, number],
    v: [number, number, number],
    size: number,
    life: number,
    c: RGB,
    alpha = 0.8,
  ) {
    const [x, y, z] = this.at(...at),
      [C, s, k] = [Math.cos(this.turn), Math.sin(this.turn), this.k];
    this.dust.puff({
      x,
      y,
      z,
      vx: (v[0] * C + v[2] * s) * k,
      vy: v[1] * k,
      vz: (v[2] * C - v[0] * s) * k,
      life: life * (0.75 + Math.random() * 0.5),
      from: size * 0.22 * k,
      to: size * (0.8 + Math.random() * 0.5) * k,
      alpha,
      c,
    });
  }
  /**
   * What comes out of the trench of the big pad: first the water alone, a white breath; then steam hurled a hundred and
   * fifty metres away by both ends, that rolls, rises, and glows where the fire still touches it.
   */
  private roll(t: number, low: number) {
    const c = CRAFTS.giant,
      any = Math.random,
      push = t < c.water ? 0.3 : clamp(1.2 - (low - c.table) / 7);
    if (push <= 0) return;
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++) {
        const far = (4 + any() * 9) * push,
          hot = t > c.water + 0.2 && any() < 0.35,
          up = any() * any(),
          // The belly of the cloud is in its own shade.
          lit = 0.7 + 0.3 * Math.min(1, up * 2.2);
        this.gust(
          [
            this.lay.giant[0] + (any() - 0.5) * 0.8,
            0.25 + any() * 0.35,
            this.lay.giant[1] + s * (TRENCH.long + any() * 0.5),
          ],
          [(any() - 0.5) * far * 0.75, 0.3 + up * 6 * push, s * (hot ? far * 0.6 : far)],
          hot ? 1.5 : 1.7 + push * 1.8,
          hot ? 0.9 : 5.5 + any() * 2.5,
          hot ? [1.7, 0.92, 0.36] : [STEAM[0] * lit, STEAM[1] * lit, STEAM[2] * (lit * 0.9 + 0.1)],
          hot ? 0.55 : 0.85,
        );
      }
    // A little comes up through the mouth, and off the deck.
    if (any() < 0.5) {
      const a = any() * 6.2832,
        q = 1.5 + any() * 3 * push;
      this.gust(
        [this.lay.giant[0] + Math.sin(a) * 0.6, c.table - 0.1, this.lay.giant[1] + Math.cos(a) * 0.6],
        [Math.sin(a) * q, 0.3 + any(), Math.cos(a) * q],
        1.3,
        3,
        STEAM,
        0.5,
      );
    }
  }
  private smoke(f: Flyer, c: Craft, t: number, big: number) {
    const b = booster(c, t),
      o = this.home(f),
      size = 0.55 + big * 1.6,
      foot = b.y - (c.first / 2) * Math.cos(b.a),
      X = o[0] + b.x,
      Z = o[1] + b.z;
    if (t < c.sep) {
      // The deluge: water turned to steam rolls away from the table for as long as the flame licks it.
      if (f === 'giant') this.roll(t, foot);
      else if (t < c.hold + 4.5)
        this.puff(o[0], 0.3, o[1], 1.2 + size * 1.5, 0.15 + Math.random() * 0.4, size * 1.15, 6.5, STEAM);
      if (t > c.hold + 0.6) {
        const y = foot - Math.min(foot * 0.7, (c.first + c.second) * 0.8);
        this.puff(X - (b.x > 1 ? 0.2 : 0), y, Z, 0.12, -0.3, size * 0.62, 7, STEAM, 0.62);
      }
      return;
    }
    if (t < c.sep + 0.35) this.puff(X, b.y + c.first / 2, Z, 1.8, 0, size * 0.7, 1.8, [1.1, 0.95, 0.85], 0.7);
    if (c.way === 'lost') return;
    // Cold gas turns the first stage around, its engines bring it home.
    if (t < c.sep + 3 && Math.round(t * 30) % 5 === 0) {
      const up = (c.first / 2) * 0.9;
      this.puff(X - Math.sin(b.a) * up, b.y + Math.cos(b.a) * up, Z, 1.2, 0.2, size * 0.3, 0.9, STEAM, 0.6);
    }
    if (b.thrust && foot < c.table + 4)
      this.puff(
        X,
        Math.max(0.2, foot - 2.4 * big),
        Z,
        1 + size,
        0.1,
        size * 0.8,
        3.4,
        f === 'giant' ? STEAM : DUST,
        0.55,
      );
    if (f === 'giant' && t > c.home && t < c.home + 6 && Math.round(t * 30) % 6 === 0)
      this.puff(X, foot, Z, 0.3, 0.1, 0.8, 2.8, STEAM, 0.45);
  }
  /** Days after its departure, the ship falls flat through the sky, stands up at the last moment and lands. */
  private comeback(t: number, sec: number, steps: number[]) {
    const p = ship(t),
      second = this.stages.giant[1],
      half = CRAFTS.giant.second / 2,
      foot = (y: number) => SLAB + y - half;
    this.rest();
    this.stages.medium[0].g.visible = false;
    this.pose(second, { ...p, y: p.y + 0.1 * ease((t - RETURN.flip) / 4) }, this.lay.landing, sec, SLAB);
    this.setFlaps(p.flap);
    const near = p.thrust * clamp(1 - foot(p.y) / 6);
    this.blaze(near, this.lay.landing[0] + p.x, this.lay.landing[1], 1.1, sec);
    for (const q of steps) {
      const g = ship(q);
      if (q > 2 && q < 9 && Math.round(q * 30) % 2 === 0)
        this.puff(
          this.lay.landing[0] + g.x,
          SLAB + g.y,
          this.lay.landing[1],
          0.3,
          1.2,
          1,
          1.3,
          [1.35, 0.72, 0.42],
          0.4,
        );
      if (g.thrust && foot(g.y) < 3.4)
        this.puff(this.lay.landing[0] + g.x, 0.25, this.lay.landing[1], 2.6, 0.08, 1.4, 3.4, DUST, 0.6);
    }
    if (t > RETURN.flip - 5) this.say(1, 'boom');
    if (t > RETURN.flip) this.say(2, 'launch');
    return near * 0.3;
  }
  /** Seconds of fire that go nowhere: the engine is tied down. */
  private trial(t: number, sec: number, steps: number[], bad: boolean) {
    this.rest();
    const [x, z] = this.lay.bench;
    if (bad && t > SNAP)
      return this.burst(
        t - SNAP,
        steps.map((q) => q - SNAP),
        [x, 0.3, z],
        0.16,
      );
    const on = clamp(t * 1.5) * (1 - ease((t - BURN) / 0.8));
    this.jet.visible = on > 0.02;
    this.jet.scale.set(1, (0.78 + 0.05 * Math.sin(sec * 67)) * on, 1);
    this.blaze(on * 0.7, x, z - 0.8, 0.5, sec);
    if (on > 0.1)
      for (const q of steps)
        if (Math.round(q * 30) % 2 === 0)
          this.puff(x, 0.32, z - 1.2, 0.35, 1.4 + Math.random() * 0.8, 1, 5, STEAM, 0.6);
    return on * 0.06;
  }
  private m4 = new T.Matrix4();
  private turnOf = new T.Quaternion();
  /** Things go wrong, `u` seconds ago: a ball of fire, and pieces of steel that fall as steel falls. `big`: its size. */
  private burst(u: number, steps: number[], [x, y, z]: [number, number, number], big: number): number {
    this.jet.visible = this.halo.visible = false;
    this.say(1, 'boom');
    const fly = (i: number, q: number): [number, number, number] => {
      const a = i * 2.399,
        v = (0.7 + ((i * 37) % 10) * 0.16) * (0.8 + big * 1.6),
        up = (((i * 53) % 10) * 0.35 + 0.4) * (0.6 + big),
        // Once on the ground, they stay there.
        fall = (up + Math.sqrt(up * up + 2 * G * Math.max(0, y - 0.05))) / G,
        s = Math.min(q, fall);
      return [x + Math.cos(a) * v * s, Math.max(0.05, y + up * s - (G * s * s) / 2), z + Math.sin(a) * v * s];
    };
    this.scraps.visible = true;
    for (let i = 0; i < SCRAPS; i++) {
      const p = fly(i, u),
        down = p[1] <= 0.051,
        spin = down ? i : u * (3 + (i % 4)) + i,
        w = (0.1 + (i % 5) * 0.045) * (0.5 + big);
      this.turnOf.setFromEuler(new T.Euler(down ? 0 : spin, spin * 0.7, down ? 0 : spin * 1.3));
      this.scraps.setMatrixAt(i, this.m4.compose(new T.Vector3(...p), this.turnOf, new T.Vector3(w, w, w)));
    }
    this.scraps.instanceMatrix.needsUpdate = true;
    for (const q of steps) {
      if (q < 0.5)
        for (let i = 0; i < 6; i++) {
          const hot = 0.6 + Math.random() * 0.9,
            wide = big * 2.6;
          this.puff(
            x,
            y + (Math.random() - 0.5) * wide,
            z,
            1 + wide * 1.3,
            (Math.random() - 0.4) * (1 + wide * 1.4),
            0.5 + wide * 0.9,
            4,
            i % 3 ? [hot, hot * 0.52, hot * 0.2] : [0.36, 0.33, 0.32],
            0.85,
          );
        }
      // Each piece trails its own smoke, then burns where it fell.
      if (q > 0.1 && q < 8) {
        const i = Math.floor(Math.random() * SCRAPS),
          p = fly(i, q);
        this.puff(p[0], p[1], p[2], 0.15, 0.25, 0.25 + big * 0.4, 2.2, [0.42, 0.37, 0.35], 0.65);
      }
    }
    return Math.max(0, 0.9 - u) * (0.4 + big * 0.6);
  }
}
/** Pull on what falls, in cells per second squared. Softer than life: at the scale of a town, a fall takes its time. */
const G = 1.6;
/** Every space centre of the region. */
export class Sites {
  private l = new Map<string, Site>();
  private last = -9;
  constructor(
    private scene: T.Scene,
    private dust: Dust,
    private ground: (x: number, z: number) => number,
  ) {}
  private refresh() {
    const seen = new Set<string>();
    for (const b of S.buildings.values()) {
      // Nothing stands on a site before its last step.
      if (b.type !== 'spaceport' || (b.st === 1 && (!b.site || b.site.k === 'new'))) continue;
      const x = b.x + b.n / 2,
        z = b.y + b.n / 2,
        turn = facing(b, b.n),
        y = this.ground(x, z),
        k = `${b.city},${x},${z},${turn.toFixed(3)},${y.toFixed(2)}`;
      seen.add(k);
      if (!this.l.has(k)) this.l.set(k, new Site(this.scene, this.dust, b.city, x, y, z, turn, b.n));
    }
    for (const [k, s] of this.l)
      if (!seen.has(k) && s.t0 < 0) {
        s.drop();
        this.l.delete(k);
      }
  }
  launch(x: number, z: number, sec: number, code: number) {
    this.refresh();
    for (const s of this.l.values()) if (Math.hypot(s.x - x, s.z - z) < 2) return s.go(sec, code);
  }
  /** What flies from a site around this point. */
  gaze(x: number, z: number, sec: number) {
    for (const s of this.l.values()) if (Math.hypot(s.x - x, s.z - z) < 14) return s.gaze(sec);
    return null;
  }
  update(sec: number): number {
    if (sec - this.last > 1.5) {
      this.last = sec;
      this.refresh();
    }
    let shake = 0;
    for (const s of this.l.values()) shake = Math.max(shake, s.update(sec));
    return shake;
  }
}
