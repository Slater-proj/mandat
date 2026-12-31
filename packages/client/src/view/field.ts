/** The battlefield seen up close: squads man by man, turrets that turn, vehicles that wear out, burn and stay as wrecks. */
import { type FxDTO, MEN, UNITS, type UnitKind } from '@mandat/shared';
import * as T from 'three';
import { S, type UnitView } from '../state.ts';
import { Armour } from './arms.ts';
import type { Dust } from './dust.ts';
import { burst } from './dust.ts';
import { Puppets, SQUAD } from './puppets.ts';
import { drill, duck, muster, type Squad, stance, volley } from './squad.ts';

/** What this client remembers of a unit between two messages. */
interface Memory {
  k: UnitKind;
  c: number;
  x: number;
  y: number;
  z: number;
  a: number;
  squad: Squad | null;
  /** Turret: heading, target, time of the last shot. */
  top: number;
  aim: number;
  hot: number;
  h: number;
}
interface Wreck extends Memory {
  t: number;
  /** Where the turret lands, once blown off. */
  side: number;
}
/** Kinds with a detailed model. */
const DRIVEN = new Set<UnitKind>(['tank', 'heavy', 'aa', 'art']);
const TOPS = new Set<UnitKind>(['tank', 'heavy']),
  /** Seconds a wreck burns, then stays. */
  BURN = 22,
  STAY = 70;
/** Beyond this zoom a whole squad is smaller than a letter: a sign stands for it. */
export const CLOSE_UP = 75;
export type PutVehicle = (
  k: string,
  x: number,
  y: number,
  z: number,
  a: number,
  sc: number,
  c: number,
  soot: number,
  pitch?: number,
  roll?: number,
) => void;

export class Field {
  readonly people: Puppets;
  private seen = new Map<number, Memory>();
  private wrecks: Wreck[] = [];
  private flashes: { x: number; y: number; z: number; r: number; t: number }[] = [];
  private stains: { x: number; y: number; z: number; t: number; r: number }[] = [];
  private flash: T.InstancedMesh;
  private stain: T.InstancedMesh;
  private m4 = new T.Matrix4();
  private last = 0;
  constructor(
    private scene: T.Scene,
    private dust: Dust,
    /** Where the tracks of a vehicle lie, sunk a little. */
    private ground: (x: number, z: number) => number,
    /** Where a sole is put down. */
    private sole: (x: number, z: number) => number,
    /** Walls, trunks and vehicles around a squad, when somebody looks closely enough to see them. */
    private around: (x: number, z: number, id: number) => ((x: number, z: number) => boolean) | undefined = () =>
      undefined,
  ) {
    this.people = new Puppets(scene);
    this.flash = new T.InstancedMesh(new T.PlaneGeometry(6, 6), burst(), 160);
    const g = new T.CircleGeometry(1, 12);
    g.rotateX(-Math.PI / 2);
    this.stain = new T.InstancedMesh(
      g,
      new T.MeshLambertMaterial({
        color: '#4a1512',
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
      120,
    );
    for (const m of [this.flash, this.stain]) {
      m.count = 0;
      m.frustumCulled = false;
      scene.add(m);
    }
  }
  /** Hears about a shot, an explosion or the loss of a unit, before the general effects are drawn. */
  hear(f: FxDTO, sec: number) {
    if (f.k === 'shot') {
      let best: Memory | null = null,
        bd = 0.12;
      for (const m of this.seen.values()) {
        const d = Math.hypot(m.x - f.x, m.z - f.y);
        if (m.k === f.u && d < bd) [best, bd] = [m, d];
      }
      // Units move while the message travels: failing an exact match, the nearest one of its kind.
      if (!best)
        for (const m of this.seen.values()) {
          const d = Math.hypot(m.x - f.x, m.z - f.y);
          if (m.k === f.u && d < 0.6 && d < (best ? bd : 9)) [best, bd] = [m, d];
        }
      if (!best) return;
      best.aim = Math.atan2(f.X - best.x, f.Y - best.z);
      best.hot = sec;
      if (best.squad) volley(best.squad, f.X, f.Y, sec);
      return;
    }
    if (f.k === 'boom' || f.k === 'hit' || f.k === 'nuke')
      for (const m of this.seen.values()) if (m.squad) duck(m.squad, f.x, f.y, f.r + 0.7, sec);
    if (f.k !== 'down') return;
    for (const [id, m] of this.seen) {
      if (S.units.has(id) || Math.hypot(m.x - f.x, m.z - f.y) > 1.2) continue;
      if (m.squad) m.h = 0;
      else {
        this.seen.delete(id);
        if (UNITS[m.k].skin !== 'sea') this.wrecks.push({ ...m, t: 0, side: Math.random() * 6.28 });
      }
      return;
    }
  }
  /** On the ground, the nearest vehicles show every bolt. */
  private fine = new Map<number, { m: Armour; x: number; z: number; run: number; used: boolean }>();
  private close(
    id: number,
    u: UnitView,
    x: number,
    z: number,
    top: number,
    kick: number,
    soot: number,
    lame: number,
    team: string,
  ): boolean {
    const eye = this.people.eye;
    if (!eye || !DRIVEN.has(u.k) || (x - eye.x) ** 2 + (z - eye.z) ** 2 > 49) return false;
    let f = this.fine.get(id);
    if (!f) {
      if (this.fine.size >= 7) return false;
      this.fine.set(id, (f = { m: new Armour(u.k, team), x, z, run: 0, used: true }));
      this.scene.add(f.m.group);
    }
    const s = Math.sin(u.a),
      c = Math.cos(u.a),
      at = (a: number, b: number) => this.ground(x + s * a + c * b, z + c * a - s * b);
    f.run += (x - f.x) * s + (z - f.z) * c;
    f.x = x;
    f.z = z;
    f.used = true;
    f.m.soil(soot);
    f.m.update(
      {
        x,
        y: (at(0.25, 0) + at(-0.25, 0)) / 2,
        z,
        a: u.a,
        pitch: Math.atan2(at(-0.25, 0) - at(0.25, 0), 0.5),
        roll: Math.atan2(at(0, 0.14) - at(0, -0.14), 0.28) + lame * 0.08,
        top,
        lift: 0.02,
        roller: f.run,
        rock: kick,
      },
      kick,
    );
    return true;
  }
  /** Soldiers on their feet within arm's reach of a point; the first of a led squad is the player. */
  standing(x: number, z: number) {
    const l: { x: number; z: number; a: number }[] = [];
    for (const [id, m] of this.seen) {
      let first = this.led === id;
      for (const k of m.squad?.men ?? []) {
        if (k.state !== 'up') continue;
        if (first) {
          first = false;
          continue;
        }
        if (Math.abs(k.x - x) + Math.abs(k.z - z) < 0.5) l.push(k);
      }
    }
    return l;
  }
  private led = 0;
  /** Whoever can be shot at, one volume per soldier or per vehicle. */
  *marks(me: number): Generator<{ id: number; x: number; y: number; z: number; h: number; r: number }> {
    const war = S.wars.find((w) => w.a === me || w.b === me),
      foe = war ? (war.a === me ? war.b : war.a) : -1;
    for (const [id, m] of this.seen) {
      if (m.c !== foe || !S.units.has(id)) continue;
      if (!m.squad) yield { id, x: m.x, y: m.y, z: m.z, h: 0.18, r: UNITS[m.k].skin === 'air' ? 0.24 : 0.14 };
      else
        for (const k of m.squad.men)
          if (k.state === 'up')
            yield { id, x: k.x, y: this.sole(k.x, k.z), z: k.z, h: S.units.get(id)!.s > 1 ? 0.05 : 0.13, r: 0.028 };
    }
  }
  /** True when the squad is drawn here, man by man. */
  unit(
    id: number,
    u: UnitView,
    x: number,
    y: number,
    z: number,
    sc: number,
    sec: number,
    dt: number,
    put: PutVehicle,
    team: string,
    near: boolean,
    led = false,
  ): boolean {
    let m = this.seen.get(id);
    if (!m) {
      m = { k: u.k, c: u.c, x, y, z, a: u.a, squad: null, top: u.a, aim: u.a, hot: -99, h: u.h };
      this.seen.set(id, m);
    }
    Object.assign(m, { x, y, z, a: u.a, h: u.h });
    if (led) this.led = id;
    else if (this.led === id) this.led = 0;
    if (UNITS[u.k].skin === 'foot') {
      if (!near) {
        m.squad = null;
        return false;
      }
      const n = MEN[u.k as 'inf'],
        q = { x, z, a: u.a, h: u.h, s: u.s };
      m.squad ??= muster(q, n);
      const before = m.squad.men.filter((k) => k.state === 'up').length;
      drill(m.squad, q, n, sec, dt, led ? 1.7 : sc * this.foot, Math.random, this.around(x, z, id));
      if (m.squad.men.filter((k) => k.state === 'up').length < before) this.bleed(m.squad);
      this.squad(m, m.squad, q, n, sec, sc * this.foot, team, led);
      // Sappers keep their lorry; whoever leads them has left it behind.
      return u.k !== 'eng' || led;
    }
    if (UNITS[u.k].skin === 'air' || UNITS[u.k].skin === 'sea') return false;
    // Turrets follow their target, and come back to the front once all is quiet.
    const want = sec - m.hot < 5 ? m.aim : u.a,
      d = Math.atan2(Math.sin(want - m.top), Math.cos(want - m.top));
    m.top += Math.sign(d) * Math.min(Math.abs(d), dt * 2.6);
    const worn = 1 - u.h / 100,
      soot = Math.max(0, worn - 0.25) * 0.9,
      // A broken track: the hull leans, and shakes when it drags itself along.
      lame = u.h < 30 ? 1 : 0,
      moving = performance.now() - u.go < 700,
      kick = Math.max(0, 1 - (sec - m.hot) * 5),
      bump = moving ? Math.sin(sec * 23 + id) * (0.012 + lame * 0.03) : 0;
    const fine = this.close(id, u, x, z, m.top, kick, soot, lame, team);
    if (!fine)
      put(u.k, x, y, z, u.a, sc, u.c, soot, bump * 0.6 - kick * 0.05 * Math.cos(m.top - u.a), lame * 0.09 + bump);
    if (TOPS.has(u.k) && !fine) {
      const back = kick * 0.03 * sc;
      put(
        `${u.k}Top`,
        x - Math.sin(m.top) * back,
        y,
        z - Math.cos(m.top) * back,
        lame && id % 2 ? m.top + 0.25 : m.top,
        sc,
        u.c,
        soot,
        0,
        lame * 0.05,
      );
    }
    if (kick > 0.8 && near)
      this.muzzle(x + Math.sin(m.top) * 0.42 * sc, y + 0.13 * sc, z + Math.cos(m.top) * 0.42 * sc, 0.055 * sc, sec);
    if (moving && near && Math.random() < 0.12)
      this.dust.puff({
        x: x - Math.sin(u.a) * 0.2 * sc,
        y: y + 0.03,
        z: z - Math.cos(u.a) * 0.2 * sc,
        vx: 0,
        vy: 0.05,
        vz: 0,
        life: 1.1,
        from: 0.06 * sc,
        to: 0.32 * sc,
        alpha: 0.26,
        c: [0.62, 0.54, 0.42],
      });
    this.smoke(x, y + 0.12 * sc, z, u.h < 30 ? 0.3 : u.h < 60 ? 0.07 : 0, sc);
    return true;
  }
  private smoke(x: number, y: number, z: number, p: number, sc: number) {
    if (Math.random() > p) return;
    const k = 0.1 + Math.random() * 0.1;
    this.dust.puff({
      x: x + (Math.random() - 0.5) * 0.1 * sc,
      y,
      z: z + (Math.random() - 0.5) * 0.1 * sc,
      vx: 0,
      vy: 0.35,
      vz: 0,
      life: 2,
      from: 0.06 * sc,
      to: 0.4 * sc,
      alpha: 0.5,
      c: [k, k, k],
    });
  }
  muzzle(x: number, y: number, z: number, r: number, sec: number) {
    if (this.flashes.length < 150) this.flashes.push({ x, y, z, r, t: sec });
  }
  private bleed(q: Squad) {
    for (const m of q.men)
      if (m.state !== 'up' && m.t < 0.05 && this.stains.length < 118)
        this.stains.push({ x: m.x, y: this.sole(m.x, m.z) + 0.003, z: m.z, t: 0, r: 0.018 + m.luck * 0.014 });
  }
  /** Size of soldiers beside vehicles: true to life from close by, larger from afar so that a squad can be read. */
  foot = 1;
  /** The same soldier keeps the same face. */
  private names = new WeakMap<object, string>();
  private count = 0;
  private named(k: object) {
    let n = this.names.get(k);
    if (!n) this.names.set(k, (n = `s${this.count++}`));
    return n;
  }
  private squad(
    m: Memory,
    q: Squad,
    u: Parameters<typeof stance>[1],
    n: number,
    sec: number,
    sc: number,
    team: string,
    led = false,
  ) {
    const part = u ? ((u.h / 100) * n) % 1 : 0,
      up = q.men.filter((k) => k.state === 'up');
    for (const [i, k] of q.men.entries()) {
      const role = m.k === 'rocket' ? 'gunner' : m.k === 'eng' ? 'soldier' : SQUAD[i % SQUAD.length];
      // The first of the squad is the player: drawn elsewhere, or not at all.
      if (led && k === up[0]) continue;
      // Nor does a comrade stand between the player and the camera.
      const eye = this.people.eye;
      if (led && eye && (k.x - eye.x) ** 2 + (k.z - eye.z) ** 2 < 0.02) continue;
      const weak = !!u && part > 0.02 && part < 0.6 && k === up[up.length - 1],
        gone = k.state === 'up' ? 0 : Math.max(0, k.t - 22) * 0.02;
      this.people.put(role, k.x, this.sole(k.x, k.z) - gone, k.z, k.a, sc, stance(k, u, q, sec, sc, weak), {
        key: this.named(k),
        kind: 'soldier',
        gun: k.state === 'up' ? (role === 'gunner' ? 'tube' : 'rifle') : undefined,
        blood: k.state === 'up' ? (weak ? 0.35 : 0) : Math.min(1, 0.3 + k.t * 0.12),
        team,
      });
      const s = sec - k.shot;
      if (k.state === 'up' && s >= 0 && s < 0.05)
        this.muzzle(
          k.x + Math.sin(k.a) * 0.093 * sc,
          this.sole(k.x, k.z) + 0.1 * sc * 0.72,
          k.z + Math.cos(k.a) * 0.093 * sc,
          (m.k === 'rocket' ? 0.024 : 0.01) * sc,
          sec,
        );
    }
  }
  /** Those the server no longer mentions, wrecks, flashes and stains. */
  finish(sec: number, sc: number, near: boolean, put: PutVehicle, team: (c: number) => string) {
    const dt = Math.min(0.1, Math.max(0, sec - this.last));
    this.last = sec;
    for (const [id, f] of this.fine) {
      if (!f.used) {
        f.m.dispose();
        this.fine.delete(id);
      }
      f.used = false;
    }
    for (const [id, m] of this.seen) {
      if (S.units.has(id)) continue;
      // Disbanded or gone home: only those who were shot leave somebody on the ground.
      if (!m.squad || m.h > 0 || !near) {
        this.seen.delete(id);
        continue;
      }
      drill(m.squad, null, MEN[m.k as 'inf'], sec, dt, sc * this.foot);
      if (!m.squad.men.length) this.seen.delete(id);
      else this.squad(m, m.squad, null, 5, sec, sc * this.foot, team(m.c));
    }
    for (const w of this.wrecks) {
      w.t += dt;
      const sink = Math.max(0, w.t - STAY + 6) * 0.03,
        y = this.ground(w.x, w.z) - sink;
      put(w.k, w.x, y, w.z, w.a, sc, w.c, 0.85, 0.05, 0.13);
      if (TOPS.has(w.k)) {
        // The ammunition goes off: the turret flies and lands upside down beside the hull.
        const f = Math.min(1, w.t / 0.9),
          d = 0.36 * sc * f;
        put(
          `${w.k}Top`,
          w.x + Math.sin(w.side) * d,
          y + Math.sin(f * Math.PI) * 0.7 * sc + f * 0.2 * sc,
          w.z + Math.cos(w.side) * d,
          w.top + f * 2,
          sc,
          w.c,
          0.85,
          0,
          f * 3.0,
        );
      }
      if (w.t < BURN) {
        this.smoke(w.x, y + 0.12 * sc, w.z, 0.55 * (1 - w.t / BURN) + 0.05, sc * 1.4);
        if (Math.random() < 0.6)
          this.muzzle(
            w.x + (Math.random() - 0.5) * 0.14 * sc,
            y + (0.12 + Math.random() * 0.07) * sc,
            w.z + (Math.random() - 0.5) * 0.14 * sc,
            0.035 * sc * (1 - w.t / BURN),
            sec,
          );
      }
    }
    this.wrecks = this.wrecks.filter((w) => w.t < STAY).slice(-40);
    this.flashes = this.flashes.filter((f) => sec - f.t < 0.07);
    this.flashes.forEach((f, i) => {
      this.flash.setMatrixAt(i, this.m4.makeScale(f.r, f.r, f.r).setPosition(f.x, f.y, f.z));
    });
    this.flash.count = this.flashes.length;
    this.flash.instanceMatrix.needsUpdate = true;
    for (const s of this.stains) s.t += dt;
    this.stains = this.stains.filter((s) => s.t < 45);
    this.stains.forEach((s, i) => {
      const r = s.r * sc * Math.min(1, s.t / 3) * Math.min(1, (45 - s.t) / 8);
      this.stain.setMatrixAt(i, this.m4.makeScale(r, 1, r * 0.8).setPosition(s.x, s.y, s.z));
    });
    this.stain.count = near ? this.stains.length : 0;
    this.stain.instanceMatrix.needsUpdate = true;
  }
}
