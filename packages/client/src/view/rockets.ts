/** Missiles, and what a missile does when it lands. Space rockets live in starship.ts. */
import { ATOM } from '@mandat/shared';
import * as T from 'three';
import { now, S } from '../state.ts';
import type { Dust } from './dust.ts';
import { Sites } from './starship.ts';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Share of the smoke that a small device draws. */
export const LIGHT = matchMedia('(pointer: coarse)').matches ? 0.45 : 1;
type RGB = [number, number, number];
const FIRE: RGB[] = [
    [1.5, 1.1, 0.6],
    [1.35, 0.68, 0.26],
    [0.75, 0.36, 0.2],
    [0.4, 0.33, 0.3],
  ],
  SMOKE: RGB = [0.86, 0.85, 0.83];
/** Colour of a cloud that cools down, 0 white hot to 1 ash. */
export const heat = (u: number): RGB => {
  const k = Math.max(0, Math.min(FIRE.length - 1.001, u * (FIRE.length - 1))),
    a = FIRE[Math.floor(k)],
    b = FIRE[Math.floor(k) + 1],
    f = k % 1;
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * f) as RGB;
};
function body(tall: number, wide: number, nose: string): T.Group {
  const g = new T.Group(),
    add = (geo: T.BufferGeometry, y: number, c: string, glow = false) => {
      const m = new T.Mesh(
        geo,
        glow ? new T.MeshBasicMaterial({ color: c, toneMapped: false }) : new T.MeshLambertMaterial({ color: c }),
      );
      m.position.y = y;
      m.castShadow = !glow;
      g.add(m);
      return m;
    };
  add(new T.CylinderGeometry(wide, wide, tall * 0.55, 14), tall * 0.32, '#f4f6f5');
  add(new T.CylinderGeometry(wide * 1.01, wide * 1.01, tall * 0.05, 14), tall * 0.5, nose);
  add(new T.CylinderGeometry(wide * 0.72, wide, tall * 0.1, 14), tall * 0.645, '#dfe4e4');
  add(new T.CylinderGeometry(wide * 0.72, wide * 0.72, tall * 0.13, 14), tall * 0.76, '#f4f6f5');
  add(new T.ConeGeometry(wide * 0.72, tall * 0.2, 14), tall * 0.925, nose);
  for (let i = 0; i < 4; i++) {
    const f = add(new T.BoxGeometry(wide * 0.9, tall * 0.13, wide * 0.14), tall * 0.1, nose);
    f.position.x = Math.cos(i * 1.5708) * wide * 1.25;
    f.position.z = Math.sin(i * 1.5708) * wide * 1.25;
    f.rotation.y = -i * 1.5708;
  }
  const flame = add(new T.ConeGeometry(wide * 0.8, tall * 0.6, 12), -tall * 0.25, '#ffd070', true);
  flame.rotation.x = Math.PI;
  flame.name = 'flame';
  return g;
}
interface Blast {
  x: number;
  y: number;
  z: number;
  t: number;
  puffs: number;
}
export class Rockets {
  private sites: Sites;
  private smoke: { x: number; y: number; z: number; t: number }[] = [];
  private missiles = new Map<number, { g: T.Group; n: number }>();
  private blasts: Blast[] = [];
  private ball = new T.Mesh(
    new T.IcosahedronGeometry(1, 3),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
  );
  private ring: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
  private flash = document.createElement('div');
  /** Strength of the tremor, read by the camera. */
  shake = 0;
  constructor(
    private scene: T.Scene,
    private dust: Dust,
    private ground: (x: number, z: number) => number,
  ) {
    this.sites = new Sites(scene, dust, ground);
    const g = new T.RingGeometry(0.93, 1, 72);
    g.rotateX(-Math.PI / 2);
    this.ring = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#fff1d0', transparent: true, depthWrite: false }));
    this.ball.visible = this.ring.visible = false;
    this.ball.frustumCulled = this.ring.frustumCulled = false;
    this.ball.renderOrder = 6;
    scene.add(this.ball, this.ring);
    this.flash.className = 'flash';
    this.flash.setAttribute('aria-hidden', 'true');
    document.body.append(this.flash);
  }
  /** `r`: 0 for a missile, otherwise which rocket flies and how it ends, see `flightCode`. */
  launch(x: number, z: number, sec: number, r: number) {
    if (r > 0) this.sites.launch(x, z, sec, r);
    // A missile is drawn from the list of salvos: here, only its smoke.
    else this.smoke.push({ x, y: this.ground(x, z), z, t: sec });
  }
  /** The rocket that flies from a site near this point, if any. */
  gaze(x: number, z: number, sec: number) {
    return this.sites.gaze(x, z, sec);
  }
  nuke(x: number, z: number, sec: number) {
    this.blasts.push({ x, y: this.ground(x, z), z, t: sec, puffs: 0 });
    if (!CALM) this.blind();
  }
  /** White, for the blink of an eye. */
  blind() {
    this.flash.classList.remove('on');
    void this.flash.offsetWidth;
    this.flash.classList.add('on');
  }
  private drop(g: T.Group) {
    this.scene.remove(g);
    g.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    });
  }
  private rolling(sec: number) {
    // The cloud that rolls away from the pad.
    for (const s of this.smoke)
      if (sec - s.t < 2.4 && Math.random() < 0.8)
        for (let i = 0; i < 4 * LIGHT; i++) {
          const a = Math.random() * 6.28,
            v = 1.4 + Math.random() * 2;
          this.dust.puff({
            x: s.x,
            y: s.y + 0.15,
            z: s.z,
            vx: Math.cos(a) * v,
            vy: 0.1 + Math.random() * 0.35,
            vz: Math.sin(a) * v,
            life: 4 + Math.random() * 3,
            from: 0.4,
            to: 1.8,
            alpha: 0.75,
            c: SMOKE,
          });
        }
    this.smoke = this.smoke.filter((q) => sec - q.t < 2.4);
  }
  private arcs() {
    const t = now(),
      seen = new Set<number>();
    for (const s of S.saga.salvos) {
      const u = (t - s.t) / ATOM.flight;
      if (u < 0 || u > 1.02) continue;
      seen.add(s.id);
      let m = this.missiles.get(s.id);
      if (!m) {
        m = { g: body(1.5, 0.09, '#3c4448'), n: 0 };
        this.missiles.set(s.id, m);
        this.scene.add(m.g);
      }
      const top = 9 + Math.hypot(s.X - s.x, s.Y - s.y) * 0.16,
        at = (k: number) =>
          new T.Vector3(
            s.x + (s.X - s.x) * k,
            this.ground(s.x, s.y) * (1 - k) + this.ground(s.X, s.Y) * k + 4 * top * k * (1 - k),
            s.y + (s.Y - s.y) * k,
          ),
        p = at(u);
      m.g.position.copy(p);
      m.g.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        at(u + 0.02)
          .sub(p)
          .normalize(),
      );
      const far = u * (30 + top * 3) * LIGHT;
      for (; m.n < far; m.n++) {
        const q = at(m.n / ((30 + top * 3) * LIGHT));
        this.dust.puff({
          x: q.x,
          y: q.y,
          z: q.z,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 7,
          from: 0.22,
          to: 0.95,
          alpha: 0.7,
          c: SMOKE,
        });
      }
    }
    for (const [id, m] of this.missiles)
      if (!seen.has(id)) {
        this.drop(m.g);
        this.missiles.delete(id);
      }
  }
  /** Fireball, shock wave, column, cap. The cloud climbs for ten seconds and drifts for twenty. */
  private mushrooms(sec: number) {
    this.ball.visible = this.ring.visible = false;
    this.shake = 0;
    for (const b of this.blasts) {
      const t = sec - b.t,
        rise = 7.5 * (1 - Math.exp(-t * 0.42)),
        cool = Math.min(1, t / 6.5);
      this.shake = Math.max(this.shake, CALM ? 0 : Math.max(0, 1 - t / 3.5));
      if (t < 3.2) {
        const k = 1 - Math.exp(-t * 2.4),
          c = heat(t / 4.5);
        this.ball.visible = true;
        this.ball.position.set(b.x, b.y + 0.6 + rise * 0.8, b.z);
        this.ball.scale.setScalar(0.5 + k * 2.5);
        const m = this.ball.material as T.MeshBasicMaterial;
        m.color.setRGB(c[0], c[1], c[2]);
        m.opacity = Math.min(1, (3.2 - t) / 1.6);
      }
      if (t < 2.6) {
        this.ring.visible = true;
        this.ring.position.set(b.x, b.y + 0.35, b.z);
        this.ring.scale.setScalar(1 + t * 8.5);
        this.ring.material.opacity = 0.75 * (1 - t / 2.6);
      }
      const due = Math.min(11, t) * 42 * LIGHT;
      for (; b.puffs < due; b.puffs++) {
        const a = Math.random() * 6.28,
          part = b.puffs % 7;
        if (part < 4) {
          // Cap: a ring that rolls outwards while it climbs.
          const r = (1.4 + rise * 0.36) * Math.sqrt(Math.random() + 0.05);
          this.dust.puff({
            x: b.x + Math.cos(a) * r,
            y: b.y + 1 + rise + Math.random() * 0.9,
            z: b.z + Math.sin(a) * r,
            vx: Math.cos(a) * 1.1,
            vy: 0.5 - Math.random() * 0.8,
            vz: Math.sin(a) * 1.1,
            life: 7 + Math.random() * 6,
            from: 1.3,
            to: 3.4,
            alpha: 0.85,
            c: heat(Math.min(1, cool + Math.random() * 0.25)),
          });
        } else if (part < 6)
          this.dust.puff({
            x: b.x + Math.cos(a) * 0.5,
            y: b.y + Math.random() * rise,
            z: b.z + Math.sin(a) * 0.5,
            vx: Math.cos(a) * 0.15,
            vy: 1.5,
            vz: Math.sin(a) * 0.15,
            life: 5 + Math.random() * 4,
            from: 0.9,
            to: 1.7,
            alpha: 0.85,
            c: heat(Math.min(1, cool * 1.2 + Math.random() * 0.2)),
          });
        else
          this.dust.puff({
            x: b.x,
            y: b.y + 0.25,
            z: b.z,
            vx: Math.cos(a) * (4 + Math.random() * 6),
            vy: 0.15,
            vz: Math.sin(a) * (4 + Math.random() * 6),
            life: 5 + Math.random() * 4,
            from: 0.8,
            to: 2.8,
            alpha: 0.6,
            c: [0.6, 0.54, 0.47],
          });
      }
    }
    this.blasts = this.blasts.filter((b) => sec - b.t < 12);
  }
  update(sec: number) {
    if (this.smoke.length) this.rolling(sec);
    if (S.saga.salvos.length || this.missiles.size) this.arcs();
    if (this.blasts.length || this.ball.visible || this.ring.visible) this.mushrooms(sec);
    else this.shake = 0;
    const tremor = this.sites.update(sec);
    if (!CALM) this.shake = Math.max(this.shake, tremor);
  }
}
