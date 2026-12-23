/**
 * A launch site at work: a steel rocket in two stages that all come home. The booster climbs, lets the ship go, turns
 * around and falls back into the arms of its tower; the ship comes down flat on its belly, then stands up to land.
 * Every pose is a function of time alone: a slow computer sees fewer images of the same flight, never another flight.
 */
import { MISSIONS } from '@mandat/shared';
import * as T from 'three';
import { fire, S } from '../state.ts';
import type { Dust } from './dust.ts';
import { facing } from './traffic.ts';

type RGB = [number, number, number];
/** Seconds: hold down, separation, catch by the tower, return of the ship, belly flop, touchdown, end of the scene. */
export const FLIGHT = { hold: 1.6, sep: 7.4, home: 20.4, back: 27, flip: 35, land: 38.4, end: 46, fail: 5 };
const R = 0.19,
  TALL = 2.1,
  SHIP = 1.5,
  /** Height of the launch table, of the catch above it, and place of the tower and of the landing pad on the site. */
  TABLE = 0.52,
  CATCH = 0.95,
  TOWER = -0.8,
  PAD: [number, number] = [1.55, -1.5],
  STEAM: RGB = [0.95, 0.95, 0.96],
  DUST: RGB = [0.8, 0.76, 0.7];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  ease = (v: number) => {
    const u = clamp(v);
    return u * u * (3 - 2 * u);
  };
/** Height and drift of the climbing rocket, `u` seconds after the clamps let go. */
const climb = (u: number) => (u <= 0 ? 0 : 0.1 * u * u + 0.045 * u * u * u),
  drift = (u: number) => (u <= 2 ? 0 : 0.055 * (u - 2) ** 2);
interface Pose {
  /** Drift from the pad, height above the table, pitch, thrust from 0 to 1. */
  x: number;
  y: number;
  a: number;
  thrust: number;
}
const SEP = FLIGHT.sep - FLIGHT.hold,
  TOP = climb(SEP) + 5.4;
/** The booster, `t` seconds after ignition. */
export function booster(t: number): Pose {
  if (t < FLIGHT.sep)
    return { x: drift(t - FLIGHT.hold), y: climb(t - FLIGHT.hold), a: lean(t), thrust: clamp(t * 1.6) };
  const s = t - FLIGHT.sep,
    long = FLIGHT.home - FLIGHT.sep;
  if (s >= long) return { x: 0, y: CATCH * (1 - ease((s - long - 1) / 5)), a: 0, thrust: 0 };
  // It coasts up on its speed while it swings around, burns towards home, then falls engines first.
  const p = clamp((s - 2.6) / (long - 2.6)),
    y = s < 2.6 ? climb(SEP) + 5.4 * (1 - (1 - s / 2.6) ** 2) : CATCH + (TOP - CATCH) * (1 - p * p) ** 2,
    turn =
      s < 2
        ? lean(FLIGHT.sep) + 1.9 * ease(s / 2)
        : lean(FLIGHT.sep) + 1.9 - (1.9 + lean(FLIGHT.sep)) * ease((s - 4.2) / 2.6);
  return {
    x: drift(SEP) * (1 - ease((s - 1.6) / 8.4)) + 0.32 * ease((s - 2) / 4) * (1 - ease((s - long + 2.6) / 2.2)),
    y,
    a: turn,
    thrust: s > 1.9 && s < 4.1 ? 0.55 : p > 0.74 ? 0.75 : 0,
  };
}
/** Slight tilt of the climb. */
const lean = (t: number) => -0.16 * ease((t - FLIGHT.hold - 2) / 4);
/** The ship; `null` while it is in orbit. `x` counts from the launch pad, then from its landing pad. */
export function ship(t: number): (Pose & { landing: boolean; flap: number }) | null {
  if (t < FLIGHT.sep + 7) {
    const u = t - FLIGHT.hold,
      gap = t > FLIGHT.sep ? 0.25 * (t - FLIGHT.sep) : 0;
    return {
      x: drift(u),
      y: climb(u) + TALL + gap,
      a: lean(t),
      thrust: t > FLIGHT.sep - 0.35 ? 1 : 0,
      landing: false,
      flap: 0,
    };
  }
  if (t < FLIGHT.back) return null;
  if (t < FLIGHT.flip) {
    // Flat on its belly: the air does the braking, the flaps do the steering.
    const p = (t - FLIGHT.back) / (FLIGHT.flip - FLIGHT.back);
    return {
      x: 4.5 * (1 - p) ** 1.3 + 0.75,
      y: 3 + 15 * (1 - p),
      a: 1.5708 + Math.sin(t * 2.1) * 0.05,
      thrust: 0,
      landing: true,
      flap: 0.5 + 0.35 * Math.sin(t * 3.7),
    };
  }
  const p = clamp((t - FLIGHT.flip) / (FLIGHT.land - FLIGHT.flip)),
    up = clamp(p / 0.45);
  return {
    x: 0.75 * (1 - ease(p / 0.8)),
    y: 3 * (1 - p) ** 1.7,
    // It overshoots the vertical a little, then settles.
    a: 1.5708 * (1 - ease(up)) - 0.16 * Math.sin(clamp((p - 0.3) / 0.5) * Math.PI),
    thrust: p > 0.04 && p < 1 ? 0.8 : 0,
    landing: true,
    flap: 1 - ease(up),
  };
}

// --- Models ---------------------------------------------------------------------------------------
const paint = {
  steel: new T.MeshPhongMaterial({ color: '#c3cace', specular: '#ffffff', shininess: 70 }),
  dark: new T.MeshPhongMaterial({ color: '#23282c', specular: '#5d666c', shininess: 25 }),
  trim: new T.MeshPhongMaterial({ color: '#8b959a', specular: '#dfe6ea', shininess: 45 }),
};
const glow = (color: string, opacity: number, blending: T.Blending) =>
  new T.MeshBasicMaterial({ color, transparent: true, opacity, blending, depthWrite: false, toneMapped: false });
/** The heart and the body of a flame hide what is behind them: on a sunny meadow, added light alone would not show. */
const fires = {
  core: glow('#fff6e2', 0.95, T.NormalBlending),
  mid: glow('#ff9a3d', 0.7, T.NormalBlending),
  rim: glow('#8a74ff', 0.45, T.AdditiveBlending),
  halo: glow('#ffb066', 0.5, T.AdditiveBlending),
};
function part(g: T.Group, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = !(m instanceof T.MeshBasicMaterial);
  g.add(o);
  return o;
}
/** Burning methane: a white heart, an orange body, a violet edge. */
function plume(g: T.Group, wide: number, long: number) {
  const f = new T.Group();
  for (const [m, w, l] of [
    [fires.rim, 1.35, 1],
    [fires.mid, 1, 0.82],
    [fires.core, 0.62, 0.5],
  ] as const) {
    const c = new T.CylinderGeometry(wide * w * 0.8, wide * w * 0.25, long * l, 14, 1, true);
    c.translate(0, (-long * l) / 2, 0);
    part(f, c, m, 0, 0, 0);
  }
  f.visible = false;
  g.add(f);
  return f;
}
/** Both are drawn around their middle, so that they turn as real things do. */
function makeBooster() {
  const g = new T.Group(),
    h = TALL / 2;
  part(g, new T.CylinderGeometry(R, R, TALL - 0.06, 24), paint.steel, 0, 0.03, 0);
  part(g, new T.CylinderGeometry(R * 1.03, R * 1.03, 0.09, 24), paint.dark, 0, h - 0.05, 0);
  part(g, new T.CylinderGeometry(R * 1.05, R * 1.08, 0.2, 24), paint.trim, 0, -h + 0.14, 0);
  part(g, new T.CylinderGeometry(R * 0.85, R * 0.95, 0.06, 20), paint.dark, 0, -h + 0.03, 0);
  for (let i = 0; i < 5; i++)
    part(g, new T.CylinderGeometry(R * 1.008, R * 1.008, 0.012, 24), paint.trim, 0, -0.65 + i * 0.32, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5708 + 0.785,
      c = part(g, new T.BoxGeometry(0.05, 0.75, 0.06), paint.trim, Math.cos(a) * R, -h + 0.55, Math.sin(a) * R),
      f = part(
        g,
        new T.BoxGeometry(0.2, 0.05, 0.17),
        paint.dark,
        Math.cos(a) * (R + 0.11),
        h - 0.22,
        Math.sin(a) * (R + 0.11),
      );
    c.rotation.y = f.rotation.y = -a;
  }
  return { g, fire: plume(g, R * 0.95, 1.5) };
}
function makeShip() {
  const g = new T.Group(),
    h = SHIP / 2,
    body = SHIP * 0.66,
    nose: T.Vector2[] = [];
  for (let i = 0; i <= 10; i++)
    nose.push(new T.Vector2(R * Math.max(0, Math.cos((i / 10) * 1.5708)) ** 0.72, (i / 10) * (SHIP - body)));
  // One side is bare steel, the other wears the black tiles that face the fire.
  for (const [m, a] of [
    [paint.steel, -1.5708],
    [paint.dark, 1.5708],
  ] as const) {
    part(g, new T.CylinderGeometry(R, R, body, 16, 1, false, a + 1.5708, Math.PI), m, 0, -h + body / 2, 0);
    part(g, new T.LatheGeometry(nose, 16, a + 1.5708, Math.PI), m, 0, -h + body, 0);
  }
  const flaps: T.Group[] = [];
  for (const s of [-1, 1])
    for (const [y, w, l] of [
      [-h + 0.2, 0.2, 0.36],
      [h - 0.42, 0.13, 0.22],
    ]) {
      const q = new T.Group();
      q.position.set(s * R * 0.92, y, 0);
      part(q, new T.BoxGeometry(w, l, 0.035), paint.dark, (s * w) / 2, 0, 0);
      q.userData.side = s;
      g.add(q);
      flaps.push(q);
    }
  part(g, new T.CylinderGeometry(R * 0.8, R * 0.9, 0.05, 20), paint.dark, 0, -h + 0.01, 0);
  return { g, flaps, fire: plume(g, R * 0.85, 1.3) };
}
/** Arms of the tower: they open, then close on the falling booster. Drawn from the tower towards the pad. */
function makeArms() {
  const g = new T.Group();
  part(g, new T.BoxGeometry(0.46, 0.2, 0.46), paint.trim, 0, 0, 0);
  const l = [-1, 1].map((s) => {
    const q = new T.Group();
    q.position.set(0.2, 0, s * (R + 0.06));
    part(q, new T.BoxGeometry(1.05, 0.09, 0.05), paint.dark, 0.5, 0, 0);
    part(q, new T.BoxGeometry(0.95, 0.03, 0.03), paint.trim, 0.5, 0.11, 0);
    for (let i = 0; i < 5; i++) part(q, new T.BoxGeometry(0.02, 0.1, 0.02), paint.trim, 0.1 + i * 0.2, 0.06, 0);
    q.userData.side = s;
    g.add(q);
    return q;
  });
  return { g, l };
}

// --- A site ----------------------------------------------------------------------------------------
class Site {
  t0 = -1;
  bad = false;
  private root = new T.Group();
  private first = makeBooster();
  private second = makeShip();
  private arms = makeArms();
  private halo: T.Mesh;
  private puffs = 0;
  private said = 0;
  constructor(
    private scene: T.Scene,
    private dust: Dust,
    readonly city: number,
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly turn: number,
  ) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = turn;
    const g = new T.CircleGeometry(1.5, 32);
    g.rotateX(-Math.PI / 2);
    this.halo = new T.Mesh(g, fires.halo.clone());
    this.halo.visible = false;
    this.root.add(this.first.g, this.second.g, this.arms.g, this.halo);
    this.arms.g.position.set(TOWER, TABLE + TALL - 0.3, 0);
    scene.add(this.root);
  }
  drop() {
    this.scene.remove(this.root);
    this.root.traverse((o) => o instanceof T.Mesh && o.geometry.dispose());
    (this.halo.material as T.Material).dispose();
  }
  /** From the plan of the site to the map. */
  private at(x: number, y: number, z: number): [number, number, number] {
    const c = Math.cos(this.turn),
      s = Math.sin(this.turn);
    return [this.x + x * c + z * s, this.y + y, this.z - x * s + z * c];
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
      k = v * (0.6 + Math.random() * 0.8);
    this.dust.puff({
      x: X,
      y: Y,
      z: Z,
      vx: Math.cos(a) * k,
      vy: up,
      vz: Math.sin(a) * k,
      life: life * (0.7 + Math.random() * 0.6),
      from: size * 0.4,
      to: size * (1.2 + Math.random() * 0.8),
      alpha,
      c,
    });
  }
  private say(step: number, k: 'hit' | 'launch' | 'boom') {
    if (this.said >= step) return;
    this.said = step;
    fire('noise', [{ k, x: this.x, y: this.z, r: 1 }]);
  }
  private flame(f: T.Group, half: number, thrust: number, sec: number) {
    f.visible = thrust > 0.02;
    f.position.y = -half;
    const k = 0.9 + 0.1 * Math.sin(sec * 61) + 0.07 * Math.sin(sec * 97);
    f.scale.set(0.8 + thrust * 0.3, Math.max(0.01, thrust * k), 0.8 + thrust * 0.3);
  }
  private grip(open: number, high: number) {
    this.arms.g.position.y = TABLE + TALL - 0.3 + high;
    for (const q of this.arms.l) q.rotation.y = -q.userData.side * open * 0.85;
  }
  private setShip(x: number, y: number, z: number, a: number, flap: number) {
    const g = this.second.g;
    g.visible = true;
    g.position.set(x, y + SHIP / 2, z);
    // On its belly, the black side looks down.
    g.rotation.set(0, 0, -a);
    for (const q of this.second.flaps) q.rotation.y = q.userData.side * flap * 0.9;
  }
  /** Launches, or launches again for the pleasure of the eye. */
  go(sec: number, bad: boolean) {
    this.t0 = sec;
    this.bad = bad;
    this.puffs = 0;
    this.said = 0;
  }
  /** Between two flights: what stands on the site tells how far the next mission is. */
  private rest() {
    const o = S.cities[this.city]?.orbit,
      ready = o?.cur ? 1 - o.left / MISSIONS[o.cur].days : 0,
      flew = !!o?.flights,
      stacked = !!o?.cur && ready > 0.4;
    this.first.g.visible = flew || (!!o?.cur && ready > 0.1);
    this.first.g.position.set(0, TABLE + TALL / 2, 0);
    this.first.g.rotation.set(0, 0, 0);
    this.first.fire.visible = this.second.fire.visible = this.halo.visible = false;
    if (stacked) this.setShip(0, TABLE + TALL, 0, 0, 0);
    else if (flew) this.setShip(PAD[0], 0.16, PAD[1], 0, 0);
    else this.second.g.visible = false;
    this.grip(stacked ? 0.35 : 0, stacked ? 0.5 : 0);
    // A full rocket breathes: the cold tanks vent.
    if (stacked && ready > 0.75 && Math.random() < 0.05)
      this.puff(R, TABLE + 1.2 + Math.random(), 0, 0.25, 0, 0.5, 2.5, STEAM, 0.5);
  }
  /** Returns the strength of the tremor. */
  update(sec: number): number {
    const t = sec - this.t0;
    if (this.t0 < 0 || t > FLIGHT.end) {
      this.t0 = -1;
      this.rest();
      return 0;
    }
    if (this.bad && t > FLIGHT.fail) return this.burst(t);
    const b = booster(t),
      s = ship(t),
      from = this.puffs / 30;
    this.first.g.visible = true;
    this.first.g.position.set(b.x, TABLE + TALL / 2 + b.y, 0);
    this.first.g.rotation.set(0, 0, b.a);
    this.flame(this.first.fire, TALL / 2, b.thrust, sec);
    if (s) {
      if (s.landing) this.setShip(PAD[0] + s.x, 0.16 + s.y, PAD[1], s.a, s.flap);
      else {
        // Both turn around their own middle: the ship has to stay on the axis of the booster below it.
        const arm = (TALL + SHIP) / 2;
        this.setShip(s.x - Math.sin(s.a) * arm, TABLE + s.y - arm * (1 - Math.cos(s.a)), 0, 0, 0);
        this.second.g.rotation.z = s.a;
      }
      this.flame(this.second.fire, SHIP / 2, s.thrust, sec);
    } else this.second.g.visible = false;
    const home = t - FLIGHT.home;
    this.grip(
      t < FLIGHT.hold ? 0.35 * (1 - t / FLIGHT.hold) + t * 0.6 : 1 - ease((home + 0.9) / 0.9),
      t < FLIGHT.home - 6 ? 0.5 : Math.min(b.y, CATCH),
    );
    // Light on the ground when an engine burns close to it.
    const near = Math.max(b.thrust * clamp(1 - b.y / 3), s?.landing ? s.thrust * clamp(1 - s.y / 3) : 0);
    this.halo.visible = near > 0.02;
    this.halo.position.set(s?.landing ? PAD[0] : 0, 0.2, s?.landing ? PAD[1] : 0);
    (this.halo.material as T.MeshBasicMaterial).opacity = near * (0.4 + 0.06 * Math.sin(sec * 47));
    // Smoke is thrown at fixed instants of the flight, caught up after a slow image, a bounded number at a time.
    if (t - from > 0.5) this.puffs = Math.floor((t - 0.5) * 30);
    for (; this.puffs < t * 30; this.puffs++) this.smoke(this.puffs / 30);
    if (t > FLIGHT.sep) this.say(1, 'hit');
    // Faster than sound on the way down: the bang arrives just before the engines.
    if (t > FLIGHT.home - 4) this.say(2, 'boom');
    if (t > FLIGHT.flip) this.say(3, 'launch');
    return t < FLIGHT.sep ? 0.5 * clamp(1 - b.y / 9) * b.thrust : near * 0.25;
  }
  private smoke(t: number) {
    const b = booster(t),
      s = ship(t);
    if (t < FLIGHT.hold + 2.2) {
      // The deluge: water turned to steam rolls away from the table.
      for (let i = 0; i < 2; i++) this.puff(0, 0.25, 0, 2.6, 0.15 + Math.random() * 0.4, 1.5, 5.5, STEAM);
    }
    if (t < FLIGHT.sep) {
      if (t > FLIGHT.hold + 0.8) this.puff(b.x, TABLE + b.y - 0.9, 0, 0.14, -0.4, 0.75, 6, STEAM, 0.6);
      return;
    }
    if (t < FLIGHT.sep + 0.35) this.puff(b.x, TABLE + b.y + TALL, 0, 1.6, 0, 0.9, 1.8, [1.1, 0.95, 0.85], 0.7);
    // Cold gas turns the booster around, its engines bring it home.
    else if (t < FLIGHT.sep + 2 && Math.round(t * 30) % 4 === 0)
      this.puff(b.x, TABLE + b.y + TALL * 0.9, 0, 1.4, 0.2, 0.4, 0.9, STEAM, 0.6);
    if (t > FLIGHT.home - 2.4 && t < FLIGHT.home) this.puff(0, 0.3, 0, 2, 0.1, 1.1, 3, STEAM, 0.55);
    if (t > FLIGHT.home && t < FLIGHT.home + 3 && Math.round(t * 30) % 5 === 0)
      this.puff(0, TABLE + b.y, 0, 0.3, 0.1, 0.6, 2.5, STEAM, 0.45);
    if (!s?.landing) return;
    if (s.a > 1.2 && s.y > 9 && Math.round(t * 30) % 2 === 0)
      this.puff(PAD[0] + s.x, s.y, PAD[1], 0.2, 0.9, 0.5, 1.2, [1.35, 0.72, 0.42], 0.5);
    if (s.thrust && s.y < 1.8) this.puff(PAD[0], 0.25, PAD[1], 2.4, 0.08, 1, 3.2, DUST, 0.6);
  }
  /** Things go wrong: a ball of fire in the sky, and pieces of steel that rain on the pad. */
  private burst(t: number): number {
    const p = booster(FLIGHT.fail),
      u = t - FLIGHT.fail,
      y = TABLE + p.y + TALL;
    this.first.g.visible = this.second.g.visible = this.halo.visible = false;
    this.grip(1, 0.5);
    this.say(1, 'boom');
    if (this.puffs < 1000) {
      this.puffs = 1000;
      for (let i = 0; i < 70; i++) {
        const hot = 0.6 + Math.random() * 0.9;
        this.puff(
          p.x,
          y + (Math.random() - 0.5) * 2,
          0,
          2.4,
          (Math.random() - 0.4) * 3,
          1.7,
          4,
          i % 3 ? [hot, hot * 0.52, hot * 0.2] : [0.36, 0.33, 0.32],
          0.85,
        );
      }
    }
    if (u < 3.2 && Math.random() < 0.7) {
      const a = Math.random() * 6.28,
        r = u * 0.9 * Math.random();
      this.puff(
        p.x + Math.cos(a) * r,
        Math.max(0.3, y - 1.2 * u * u),
        Math.sin(a) * r,
        0.3,
        -0.8,
        0.5,
        2,
        [0.5, 0.42, 0.38],
        0.7,
      );
    }
    return Math.max(0, 0.9 - u);
  }
}
/** Every launch site of the region. */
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
      if (b.type !== 'spaceport') continue;
      const x = b.x + b.n / 2,
        z = b.y + b.n / 2,
        turn = facing(b, b.n),
        k = `${b.city},${x},${z},${turn}`;
      seen.add(k);
      if (!this.l.has(k)) this.l.set(k, new Site(this.scene, this.dust, b.city, x, this.ground(x, z), z, turn));
    }
    for (const [k, s] of this.l)
      if (!seen.has(k) && s.t0 < 0) {
        s.drop();
        this.l.delete(k);
      }
  }
  launch(x: number, z: number, sec: number, bad: boolean) {
    this.refresh();
    for (const s of this.l.values()) if (Math.hypot(s.x - x, s.z - z) < 2) return s.go(sec, bad);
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
