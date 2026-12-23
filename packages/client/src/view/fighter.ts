/**
 * The player at war: eyes, hands and gun sight. What they do is drawn at once; what it changes is asked to the server,
 * a few times per second, and only its answer lights the hit marker.
 */
import { type Command, idx, inMap, LEAD, MEN, UNITS } from '@mandat/shared';
import * as T from 'three';
import { bang } from '../drive/bang.ts';
import type { Streets } from '../drive/car.ts';
import { Copter, GUNS, Gun, Hull, hits, Trooper } from '../drive/trooper.ts';
import { ask, cmd, S, type UnitView } from '../state.ts';
import { Armour, Chopper, held } from './arms.ts';
import type { Dust } from './dust.ts';
import { burst } from './dust.ts';
import { gait, kneel, march, type Pose, prone } from './poses.ts';
import type { View } from './view.ts';

type V3 = [number, number, number];
interface Shell {
  x: number;
  y: number;
  z: number;
  d: V3;
  v: number;
  /** Fall per second squared: howitzers and grenades. */
  g: number;
  t: number;
  kind: 'shell' | 'nade';
}
/** What the head-up display shows. */
export interface Scope {
  hp: number;
  men: number;
  gun: string;
  left: number;
  clip: number;
  /** 0 to 1 while reloading. */
  loading: number;
  low: number;
  breath: number;
  aim: boolean;
  /** Half-width of the crosshair, in pixels. */
  open: number;
  /** Where the barrel really points, on the screen. */
  mark: [number, number] | null;
  hit: number;
  hurt: number;
  nade: number;
  war: boolean;
  /** Radar: right and front, in cells; `f`: enemy. */
  dots: { x: number; y: number; f: boolean }[];
}
export interface Trigger {
  go: number;
  turn: number;
  up: number;
  run: boolean;
  jump: boolean;
  fire: boolean;
  aim: boolean;
}
const TUBES: Partial<Record<string, keyof typeof GUNS>> = {
  inf: 'rifle',
  eng: 'rifle',
  rocket: 'tube',
  tank: 'cannon',
  heavy: 'cannon',
  art: 'howitzer',
  aa: 'twin',
  heli: 'pods',
};

export class Fighter {
  readonly foot: Trooper | null = null;
  readonly hull: Hull | null = null;
  readonly copter: Copter | null = null;
  readonly gun: Gun;
  /** Where the player looks. */
  a: number;
  p = 0;
  aiming = 0;
  scope: Scope;
  private arms: ReturnType<typeof held> | null = null;
  private armour: Armour | null = null;
  private chopper: Chopper | null = null;
  private flash: T.Mesh;
  private bright: T.PointLight;
  private trail: T.LineSegments;
  private streaks: { a: V3; b: V3; t: number }[] = [];
  private shells: Shell[] = [];
  private ball: T.InstancedMesh;
  private pending = new Map<string, { foe?: number; at?: number; n: number }>();
  private said = 0;
  private hp = 100;
  private nadeAt = -99;
  private pace = 0;
  private sway = { x: 0, y: 0 };
  private m4 = new T.Matrix4();
  private v3 = new T.Vector3();
  constructor(
    private v: View,
    private dust: Dust,
    readonly id: number,
    readonly k: UnitView['k'],
    u: UnitView,
    team: string,
  ) {
    this.a = u.a;
    this.hp = u.h;
    this.gun = new Gun(GUNS[TUBES[k] ?? 'rifle']);
    const skin = UNITS[k].skin;
    if (skin === 'foot') {
      this.foot = new Trooper(u.X, u.Z, u.a);
      this.arm(v.pilot.bodies);
    } else if (k === 'heli') {
      this.copter = new Copter(u.X, u.Y, u.Z, u.a);
      this.chopper = new Chopper(team);
      v.scene.add(this.chopper.group);
    } else {
      this.armour = new Armour(k, team);
      const s = this.armour.size;
      this.hull = new Hull(u.X, u.Z, u.a, {
        top: k === 'heavy' || k === 'art' ? 0.55 : 0.85,
        long: 0.26 * s,
        wide: 0.14 * s,
        turn: k === 'heavy' ? 0.6 : 0.9,
      });
      v.scene.add(this.armour.group);
    }
    this.flash = new T.Mesh(new T.PlaneGeometry(6, 6), burst());
    this.bright = new T.PointLight('#ffc873', 0, 2.4, 1.6);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(240), 3));
    this.trail = new T.LineSegments(
      g,
      new T.LineBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.85, toneMapped: false }),
    );
    this.ball = new T.InstancedMesh(
      new T.SphereGeometry(0.012, 8, 6),
      new T.MeshBasicMaterial({ color: '#ffb347', toneMapped: false }),
      12,
    );
    for (const m of [this.flash, this.trail, this.ball]) {
      m.frustumCulled = false;
      m.visible = false;
      v.scene.add(m);
    }
    v.scene.add(this.bright);
    this.scope = {
      hp: u.h,
      men: 0,
      gun: this.gun.spec.name,
      left: 0,
      clip: 0,
      loading: 0,
      low: 0,
      breath: 1,
      aim: false,
      open: 8,
      mark: null,
      hit: 0,
      hurt: 0,
      nade: 1,
      war: false,
      dots: [],
    };
  }
  private bare = false;
  /** Takes the weapon; `bare`: the hands are those of a real body. */
  private arm(bare: boolean) {
    if (this.arms) this.v.scene.remove(this.arms.g);
    this.bare = bare;
    this.arms = held(this.k === 'rocket' ? 'tube' : 'rifle', bare);
    if (bare) this.arms.g.scale.setScalar(0.8);
    this.v.scene.add(this.arms.g);
  }
  get body() {
    const b = this.foot ?? this.hull ?? this.copter!;
    return { x: b.x, y: b.y, z: b.z, a: this.foot ? this.a : b.a };
  }
  private vol(k = 1) {
    return S.opts.sound ? S.opts.volume * k : 0;
  }
  turn(dx: number, dy: number) {
    const k = 0.0032 * (1 - this.aiming * 0.6);
    this.a -= dx * k;
    this.p = Math.max(-1.2, Math.min(1.2, this.p - dy * k));
    this.sway.x = Math.max(-1, Math.min(1, this.sway.x + dx * 0.02));
    this.sway.y = Math.max(-1, Math.min(1, this.sway.y + dy * 0.02));
  }
  /** Line of sight. */
  ray(): V3 {
    const c = Math.cos(this.p);
    return [Math.sin(this.a) * c, Math.sin(this.p), Math.cos(this.a) * c];
  }
  /** Returns false once the unit is lost. */
  step(q: Trigger, t: Streets, dt: number, sec: number): boolean {
    const u = S.units.get(this.id);
    if (!u) return false;
    this.aiming += ((q.aim ? 1 : 0) - this.aiming) * (1 - Math.exp(-dt * 11));
    if (this.foot) {
      this.foot.a = this.a;
      this.foot.pitch = this.p;
      const was = Math.floor(this.foot.p / Math.PI);
      this.foot.step(
        {
          go: q.go * (q.aim ? 0.55 : 1),
          side: q.turn * (q.aim ? 0.55 : 1),
          run: q.run && !q.aim && !q.fire,
          jump: q.jump,
        },
        t,
        dt,
      );
      if (Math.floor(this.foot.p / Math.PI) !== was && !this.foot.low) bang('step', this.vol(0.8));
      this.pace = this.foot.v;
    } else if (this.hull) {
      const h = this.hull,
        near = this.v.near(h, -1).filter((o) => Math.hypot(o.x - h.x, o.z - h.z) > 0.12);
      h.step({ go: q.go, turn: q.turn }, this.a, this.p + 0.03, 1 - u.h / 100, t, dt, near);
      if (h.bump > 0.3) this.v.jolt(0.04);
      h.bump = 0;
      this.pace = Math.abs(h.v);
    } else if (this.copter)
      this.copter.step(
        { go: q.go, side: q.turn, lift: q.up || (q.jump ? 1 : 0) },
        this.a,
        (x, z) => this.floor(x, z),
        dt,
      );
    if (this.gun.step(q.fire, dt)) this.shoot(sec);
    this.fly(dt, sec);
    return true;
  }
  /** Highest thing under a point: ground or roof. */
  private floor(x: number, z: number) {
    const X = Math.floor(x),
      Z = Math.floor(z),
      g = this.v.yRoad(x, z) - 0.02,
      b = inMap(X, Z) && S.at[idx(X, Z)] ? S.buildings.get(S.at[idx(X, Z)]) : undefined;
    return b && b.type !== 'park' ? Math.max(g, this.v.yBase(b.x, b.y, b.n) + this.v.tall(b)) : g;
  }
  private reach() {
    return LEAD[this.k]?.range ?? 6;
  }
  /** First thing met along a ray: an enemy, a wall, the ground. */
  private meet(o: V3, d: V3, far: number): { t: number; foe?: number; at?: number } {
    let best: { t: number; foe?: number; at?: number } = { t: far };
    for (const m of this.v.targets(S.me?.city ?? -1)) {
      const t = hits(o, d, m.x, m.y, m.z, m.h, m.r);
      if (t < best.t) best = { t, foe: m.id };
    }
    for (let t = 0.05; t < best.t; t += 0.05) {
      const x = o[0] + d[0] * t,
        z = o[2] + d[2] * t,
        y = o[1] + d[1] * t;
      if (y > this.floor(x, z)) continue;
      const X = Math.floor(x),
        Z = Math.floor(z);
      return { t, at: inMap(X, Z) ? S.at[idx(X, Z)] || undefined : undefined };
    }
    return best;
  }
  /** Where the round starts, and where it goes. */
  private barrel(): { o: V3; d: V3 } {
    if (this.hull && this.armour) return this.armour.muzzle(this.hull);
    const d = this.ray(),
      c = this.v.pilot.cam.position;
    if (this.copter) {
      // The nose gun aims at what the eye sees.
      const far = this.meet([c.x, c.y, c.z], d, this.reach() + 2).t,
        o: V3 = [
          this.copter.x + Math.sin(this.copter.a) * 0.24,
          this.copter.y + 0.03,
          this.copter.z + Math.cos(this.copter.a) * 0.24,
        ],
        e = new T.Vector3(c.x + d[0] * far - o[0], c.y + d[1] * far - o[1], c.z + d[2] * far - o[2]).normalize();
      return { o, d: [e.x, e.y, e.z] };
    }
    const f = this.foot!;
    return { o: [f.x, f.y + f.eye, f.z], d };
  }
  private shoot(sec: number) {
    const s = this.gun.spec,
      { o, d } = this.barrel(),
      wide = this.gun.spread(this.aiming, Math.min(1, this.pace * 1.6)) * (this.foot?.low ? 0.6 : 1),
      a = Math.random() * 6.28,
      r = Math.sqrt(Math.random()) * wide,
      e = new T.Vector3(...d),
      side = new T.Vector3(e.z, 0, -e.x).normalize(),
      up = new T.Vector3().crossVectors(e, side).multiplyScalar(-1);
    e.addScaledVector(side, Math.cos(a) * r)
      .addScaledVector(up, Math.sin(a) * r)
      .normalize();
    const q: V3 = [e.x, e.y, e.z];
    bang(s.shell ? 'cannon' : 'rifle', this.vol());
    this.v.jolt(s.shell ? 0.05 : 0.004);
    this.p = Math.min(1.2, this.p + s.kick * (this.foot ? 0.55 : 0.1));
    if (this.hull) this.hull.rock = s.shell ? 1 : 0.1;
    const m = this.mouth();
    this.flash.position.set(...m);
    this.flash.scale.setScalar(s.shell ? 0.05 : 0.006 + Math.random() * 0.005);
    this.flash.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    this.bright.position.set(...m);
    this.bright.intensity = s.shell ? 5 : 1.4;
    if (s.shell) {
      for (let i = 0; i < 12; i++)
        this.dust.puff({
          x: m[0],
          y: m[1],
          z: m[2],
          vx: q[0] * i * 0.09 + (Math.random() - 0.5) * 0.3,
          vy: q[1] * i * 0.09 + Math.random() * 0.1,
          vz: q[2] * i * 0.09 + (Math.random() - 0.5) * 0.3,
          life: 1.1,
          from: 0.03,
          to: 0.28,
          alpha: 0.4,
          c: [0.75, 0.72, 0.68],
        });
      this.shells.push({
        x: o[0],
        y: o[1],
        z: o[2],
        d: q,
        v: s.shell,
        g: s === GUNS.howitzer ? 3.2 : 0.12,
        t: sec,
        kind: 'shell',
      });
      return;
    }
    const h = this.meet(o, q, s.reach + 3),
      to: V3 = [o[0] + q[0] * h.t, o[1] + q[1] * h.t, o[2] + q[2] * h.t];
    this.streaks.push({ a: m, b: to, t: sec });
    this.impact(to, h.foe ? 'flesh' : 'dirt');
    this.score(h.foe, h.at, 1);
  }
  /** Tip of the weapon as the eye sees it. */
  private mouth(): V3 {
    if (this.arms && this.v.pilot.eye === 'seat') {
      this.v3.set(this.k === 'rocket' ? -0.01 : 0, this.k === 'rocket' ? -0.0075 : -0.0092, this.arms.muzzle);
      this.arms.g.updateMatrixWorld();
      this.arms.g.localToWorld(this.v3);
      return [this.v3.x, this.v3.y, this.v3.z];
    }
    const { o, d } = this.barrel(),
      k = this.foot ? 0.13 : 0.01;
    return [o[0] + d[0] * k, o[1] + d[1] * k - (this.foot ? 0.03 : 0), o[2] + d[2] * k];
  }
  private impact(p: V3, k: 'dirt' | 'flesh' | 'big') {
    const n = k === 'big' ? 26 : 4,
      c: V3 = k === 'flesh' ? [0.35, 0.07, 0.05] : [0.5, 0.42, 0.32],
      f = k === 'big' ? 1 : 0.16;
    for (let i = 0; i < n; i++)
      this.dust.puff({
        x: p[0],
        y: p[1] + 0.01,
        z: p[2],
        vx: (Math.random() - 0.5) * 1.5 * f,
        vy: Math.random() * 1.6 * f,
        vz: (Math.random() - 0.5) * 1.5 * f,
        life: 0.35 + Math.random() * (k === 'big' ? 1.6 : 0.4),
        from: 0.05 * f,
        to: 0.6 * f,
        alpha: 0.6,
        c: k === 'big' && i % 3 === 0 ? [1.6, 0.8, 0.25] : c,
      });
  }
  private score(foe: number | undefined, at: number | undefined, n: number) {
    if (!foe && !at) return;
    const k = `${foe ?? 0}:${at ?? 0}`,
      e = this.pending.get(k) ?? { foe, at, n: 0 };
    e.n = Math.min(12, e.n + n);
    this.pending.set(k, e);
  }
  private fly(dt: number, sec: number) {
    for (const s of this.shells) {
      const l = s.v * dt,
        h = this.meet([s.x, s.y, s.z], s.d, l + 0.02),
        over = h.t < l || sec - s.t > (s.kind === 'nade' ? 1.6 : 6);
      s.x += s.d[0] * Math.min(l, h.t);
      s.y += s.d[1] * Math.min(l, h.t);
      s.z += s.d[2] * Math.min(l, h.t);
      if (s.kind === 'nade' && h.t < l && sec - s.t < 1.6) {
        // It bounces, rolls, and waits for its fuse.
        s.v *= 0.35;
        s.d = [s.d[0], Math.abs(s.d[1]) * 0.5, s.d[2]];
        s.y += 0.01;
        continue;
      }
      if (over) {
        s.v = 0;
        const p: V3 = [s.x, s.y, s.z],
          far = Math.hypot(s.x - this.body.x, s.z - this.body.z);
        this.impact(p, 'big');
        bang('boom', this.vol(), far);
        this.v.jolt(0.12 / (1 + far));
        if (s.kind === 'nade') this.tell({ n: 1, nade: true, X: s.x, Y: s.z });
        else {
          let foe = h.foe,
            bd = 0.55;
          if (!foe)
            for (const m of this.v.targets(S.me?.city ?? -1)) {
              const d = Math.hypot(m.x - s.x, m.z - s.z);
              if (d < bd) [foe, bd] = [m.id, d];
            }
          this.score(foe, foe ? undefined : h.at, 1);
        }
        continue;
      }
      const w = new T.Vector3(s.d[0] * s.v, s.d[1] * s.v - s.g * dt, s.d[2] * s.v);
      s.v = w.length();
      w.normalize();
      s.d = [w.x, w.y, w.z];
      if (this.k === 'rocket')
        this.dust.puff({
          x: s.x,
          y: s.y,
          z: s.z,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 0.9,
          from: 0.02,
          to: 0.12,
          alpha: 0.5,
          c: [0.8, 0.8, 0.8],
        });
    }
    this.shells = this.shells.filter((s) => s.v > 0);
  }
  grenade(sec: number) {
    if (this.k !== 'inf' || sec - this.nadeAt < 14 || !this.scope.war) return;
    this.nadeAt = sec;
    const f = this.foot!,
      p = Math.min(1, this.p + 0.35),
      c = Math.cos(p);
    bang('click', this.vol());
    this.shells.push({
      x: f.x,
      y: f.y + f.eye,
      z: f.z,
      d: [Math.sin(this.a) * c, Math.sin(p), Math.cos(this.a) * c],
      v: 1.75,
      g: 1.7,
      t: sec,
      kind: 'nade',
    });
  }
  reload() {
    this.gun.reload();
    bang('click', this.vol());
  }
  private tell(o: Partial<Extract<Command, { k: 'lead' }>>) {
    const b = this.body,
      c = {
        k: 'lead' as const,
        u: this.id,
        x: Math.round(b.x * 100) / 100,
        y: Math.round(b.z * 100) / 100,
        s: this.foot?.low ?? 0,
        ...o,
      };
    if (!o.n) return cmd(c);
    ask(c, (ok) => {
      if (!ok) return;
      this.scope.hit = performance.now();
      bang('hit', this.vol());
    });
  }
  /** Once per picture: network, gauges, models. */
  draw(sec: number, dt: number, cam: T.PerspectiveCamera, seat: boolean) {
    const u = S.units.get(this.id),
      s = this.scope,
      b = this.body;
    if (sec - this.said > 0.28) {
      this.said = sec;
      const [k, e] = [...this.pending.entries()].sort((x, y) => y[1].n - x[1].n)[0] ?? ['', null];
      this.pending.delete(k);
      this.tell(e ?? {});
    }
    if (u) {
      if (u.h < this.hp - 0.5) {
        s.hurt = performance.now();
        this.v.jolt(0.06);
        bang('hurt', this.vol());
      }
      this.hp = u.h;
      s.hp = u.h;
      s.men = this.foot ? Math.max(1, Math.ceil((u.h / 100) * MEN[this.k as 'inf'] - 0.05)) : 0;
    }
    const c = S.cities[S.me?.city ?? -1];
    s.war = !!c && S.wars.some((w) => w.a === c.id || w.b === c.id);
    s.left = this.gun.left;
    s.clip = this.gun.spec.clip;
    s.loading = this.gun.loading ? 1 - this.gun.loading / this.gun.spec.reload : 0;
    s.low = this.foot?.low ?? 0;
    s.breath = this.foot?.breath ?? 1;
    s.aim = this.aiming > 0.6;
    s.nade = this.k === 'inf' ? Math.min(1, (sec - this.nadeAt) / 14) : 0;
    s.open =
      (this.gun.spread(this.aiming, Math.min(1, this.pace * 1.6)) / ((cam.fov * Math.PI) / 360)) * innerHeight * 0.5 +
      3;
    s.mark = null;
    if (this.hull && this.armour) {
      const m = this.armour.muzzle(this.hull),
        t = this.meet(m.o, m.d, this.reach()).t;
      this.v3.set(m.o[0] + m.d[0] * t, m.o[1] + m.d[1] * t, m.o[2] + m.d[2] * t).project(cam);
      if (this.v3.z < 1) s.mark = [((this.v3.x + 1) / 2) * innerWidth, ((1 - this.v3.y) / 2) * innerHeight];
    }
    const sin = Math.sin(this.a),
      cos = Math.cos(this.a);
    s.dots = [...S.units.values()]
      .filter((q) => q.i !== this.id && Math.hypot(q.X - b.x, q.Z - b.z) < 14)
      .slice(0, 40)
      .map((q) => ({
        x: -(q.X - b.x) * cos + (q.Z - b.z) * sin,
        y: (q.X - b.x) * sin + (q.Z - b.z) * cos,
        f: q.c !== c?.id,
      }));
    this.bright.intensity *= Math.exp(-dt * 26);
    this.flash.visible = this.gun.jolt > 0.55;
    if (this.arms) this.hold(sec, dt, cam, seat);
    if (this.hull) this.armour!.update(this.hull, this.gun.spec.shell ? this.gun.jolt : this.gun.jolt * 0.3);
    if (this.armour) this.armour.group.visible = !seat;
    if (this.copter) {
      this.chopper!.update(this.copter, sec, false);
      this.chopper!.group.visible = !seat;
    }
    this.streaks = this.streaks.filter((q) => sec - q.t < 0.09);
    const P = this.trail.geometry.attributes.position as T.BufferAttribute,
      n = Math.min(40, this.streaks.length);
    for (let i = 0; i < n; i++) {
      // A tracer is a short bright dash that runs, not a laser.
      const q = this.streaks[i],
        f = (sec - q.t) / 0.09;
      for (const [j, w] of [
        [0, Math.max(0, f - 0.25)],
        [1, f],
      ])
        P.setXYZ(
          i * 2 + j,
          q.a[0] + (q.b[0] - q.a[0]) * w,
          q.a[1] + (q.b[1] - q.a[1]) * w,
          q.a[2] + (q.b[2] - q.a[2]) * w,
        );
    }
    P.needsUpdate = true;
    this.trail.geometry.setDrawRange(0, n * 2);
    this.trail.visible = n > 0;
    this.shells.slice(0, 12).forEach((q, i) => {
      this.ball.setMatrixAt(i, this.m4.makeTranslation(q.x, q.y, q.z));
    });
    this.ball.count = Math.min(12, this.shells.length);
    this.ball.visible = this.ball.count > 0;
    this.ball.instanceMatrix.needsUpdate = true;
  }
  /** The weapon follows the eye with a little delay; it comes up to aim, drops to reload, and kicks. */
  private hold(sec: number, dt: number, cam: T.PerspectiveCamera, seat: boolean) {
    if (this.v.pilot.bodies && !this.bare) this.arm(true);
    const a = this.arms!,
      f = this.foot!,
      k = this.aiming,
      load = this.gun.loading ? Math.sin(Math.min(1, 1 - this.gun.loading / this.gun.spec.reload) * Math.PI) : 0,
      run = f.v > 0.42 && !k ? 1 : 0,
      bob = Math.min(1, f.v * 3) * (1 - k * 0.8);
    a.g.visible = seat;
    this.sway.x *= Math.exp(-dt * 8);
    this.sway.y *= Math.exp(-dt * 8);
    a.g.quaternion.copy(cam.quaternion);
    a.g.rotateY(Math.PI);
    this.v3.set(
      -(0.0115 * (1 - k)) + Math.sin(f.p) * 0.0011 * bob + this.sway.x * 0.0025,
      -0.0082 * (1 - k) +
        Math.abs(Math.cos(f.p)) * 0.0011 * bob -
        load * 0.012 +
        Math.sin(sec * 1.7) * 0.00022 +
        this.sway.y * 0.002,
      0.018 - 0.006 * (1 - k) - this.gun.jolt * (this.k === 'rocket' ? 0.012 : 0.0035) * (1 - k * 0.5),
    );
    this.v3.applyQuaternion(a.g.quaternion);
    a.g.position.copy(cam.position).add(this.v3);
    a.g.rotateX(load * 0.5 - this.gun.jolt * 0.035 * (1 - k * 0.6) + run * 0.35 + this.sway.y * 0.03);
    a.g.rotateY(run * 0.6 - this.sway.x * 0.04);
    a.g.rotateZ(load * -0.35);
    if (a.bolt) a.bolt.position.z = -this.gun.jolt * 0.07;
    if (a.mag) {
      const q = this.gun.loading ? 1 - this.gun.loading / this.gun.spec.reload : 1;
      a.mag.position.y = q < 0.3 ? -q * 1.2 : q < 0.65 ? -0.36 + ((q - 0.3) / 0.35) * 0.36 : 0;
    }
  }
  /** Where the hands hold the weapon in front of the eye, for the body of the player. */
  grip(): { right: T.Matrix4; left: T.Matrix4 } | true {
    const g = this.arms?.g;
    if (!g) return true;
    g.updateMatrixWorld(true);
    const at = (p: V3, thumb: V3, fingers: V3) => {
        const z = new T.Vector3(...fingers).normalize(),
          x = new T.Vector3(...thumb).addScaledVector(z, -new T.Vector3(...thumb).dot(z)).normalize();
        return new T.Matrix4()
          .makeBasis(x, new T.Vector3().crossVectors(z, x), z)
          .setPosition(p[0] * 0.1, p[1] * 0.1, p[2] * 0.1)
          .premultiply(g.matrixWorld);
      },
      tube = this.k === 'rocket',
      load = this.gun.loading ? Math.sin(Math.min(1, 1 - this.gun.loading / this.gun.spec.reload) * Math.PI) : 0;
    return {
      right: at(tube ? [-0.13, -0.24, 0.1] : [-0.03, -0.235, 0.06], [0, 1, 0], [0.25, -0.25, 0.92]),
      // The left hand leaves the barrel to change the magazine.
      left: at(
        tube ? [-0.06, -0.2, 0.42] : [0.035, -0.17 - load * 0.12, 0.45 - load * 0.12],
        [0.85, 0.5, 0],
        [-0.35, 0.2, 0.9],
      ),
    };
  }
  /** The soldier as others would see them, for the view from behind. */
  pose(): Pose | null {
    const f = this.foot;
    if (!f) return null;
    if (f.low === 2) return prone(f.v > 0.02 ? f.p * 0.8 : 0);
    if (f.low === 1 && f.v < 0.03) return kneel(1, this.gun.jolt);
    if (f.v > 0.4) return gait(f.p, 1.8);
    return march(f.p, Math.min(1, f.v / 0.25), this.aiming > 0.4 || this.gun.jolt > 0 ? 1 : 0.4);
  }
  dispose() {
    this.tell({ off: true });
    for (const o of [
      this.arms?.g,
      this.armour?.group,
      this.chopper?.group,
      this.flash,
      this.bright,
      this.trail,
      this.ball,
    ]) {
      if (!o) continue;
      this.v.scene.remove(o);
      o.traverse((m) => {
        if (m instanceof T.Mesh || m instanceof T.LineSegments) m.geometry.dispose();
      });
    }
  }
}
