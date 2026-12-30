/**
 * The meteorite: a red circle on the ground for days, then a falling star that grows, a flash, and stones thrown as far
 * as real ones would go. A cell is fourteen metres, so gravity is 0.7 cell a second squared: what looks slow is only big.
 */
import { cx, cy } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import type { Dust } from './dust.ts';
import { crosses } from './journeys.ts';
import { heat, LIGHT } from './rockets.ts';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches,
  G = 9.81 / 14,
  /** Ticks during which it can be seen coming, how high it starts and how far aside, in cells. */
  FALL = 9,
  HIGH = 62,
  ASIDE = 74,
  STONES = Math.round(110 * LIGHT),
  RIM = 96,
  /** Stones stay where they fell for a while, then the grass has them. */
  REST = 60;
interface Stone {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  spin: number;
  down: boolean;
  /** Fell in the water: nothing more to see. */
  sunk?: true;
}
interface Hit {
  x: number;
  y: number;
  z: number;
  r: number;
  t: number;
  puffs: number;
  stones: Stone[];
}
/** How close one straight line of a way comes to a place. */
function near(p: number[], k: number, x: number, z: number) {
  const [a, b] = [p[k], p[Math.max(0, k - 1)]],
    held = (v: number, m: number, n: number) => v - Math.min(Math.max(v, Math.min(m, n)), Math.max(m, n) + 1);
  return Math.hypot(held(x, cx(a), cx(b)), held(z, cy(a), cy(b)));
}
/** A lump of rock, never a ball. */
function lump(seed: number, detail = 2) {
  const g = new T.IcosahedronGeometry(1, detail),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 0.86 + 0.16 * Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed) + 0.1 * Math.sin(z * 5.3 + x * 4.1 + seed);
    p.setXYZ(i, x * k, y * k * 0.86, z * k);
  }
  g.computeVertexNormals();
  return g;
}
const glowing = () =>
  new T.ShaderMaterial({
    uniforms: { uHot: { value: 1 } },
    vertexShader: `varying vec2 vP;
    void main() { vec4 o = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); o.xy += position.xy * length(modelMatrix[1].xyz); vP = position.xy * 2.0; gl_Position = projectionMatrix * o; }`,
    fragmentShader: `uniform float uHot; varying vec2 vP;
    void main() { float r = length(vP); if (r > 1.0) discard; float f = exp(-r * r * 9.0) * 1.6 + pow(1.0 - r, 3.0) * 0.55;
      gl_FragColor = vec4(mix(vec3(1.9, 0.62, 0.14), vec3(6.0, 4.6, 2.7), smoothstep(0.4, 1.4, f)) * uHot, min(1.0, f * uHot));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });

export class Meteor {
  /** Strength of the tremor, read by the camera. */
  shake = 0;
  private hits: Hit[] = [];
  private rim: T.LineLoop<T.BufferGeometry, T.LineBasicMaterial>;
  private zone: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private drawn = '';
  private rock: T.Mesh;
  private halo: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private ball: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private wave: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
  private stones: T.InstancedMesh;
  private trail = 0;
  private last = 0;
  private m = new T.Matrix4();
  private q = new T.Quaternion();
  private e = new T.Euler();
  private p = new T.Vector3();
  private s = new T.Vector3();
  constructor(
    scene: T.Scene,
    private dust: Dust,
    private ground: (x: number, z: number) => number,
    private blind: () => void,
    /** Level of the sea. */
    private sea: number,
  ) {
    this.rim = new T.LineLoop(
      new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(RIM * 3), 3)),
      new T.LineBasicMaterial({ color: '#ff4a2a', transparent: true, depthTest: false, toneMapped: false }),
    );
    // A disc that lies on the hills: a fan of rings, so that it follows the ground.
    const disc = new T.RingGeometry(0.001, 1, RIM / 2, 10);
    this.zone = new T.Mesh(
      disc,
      new T.MeshBasicMaterial({
        color: '#ff3b1c',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        depthTest: false,
      }),
    );
    this.rock = new T.Mesh(lump(1.7, 3), new T.MeshLambertMaterial({ color: '#2a211d', emissive: '#ff6a1f' }));
    this.halo = new T.Mesh(new T.PlaneGeometry(1, 1), glowing());
    this.ball = new T.Mesh(new T.PlaneGeometry(1, 1), glowing());
    this.wave = new T.Mesh(
      new T.RingGeometry(0.9, 1, 96).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#ffe9c8', transparent: true, depthWrite: false }),
    );
    this.stones = new T.InstancedMesh(lump(4.2, 1), new T.MeshLambertMaterial({ color: '#4a3f37' }), STONES * 2);
    this.stones.castShadow = true;
    this.stones.count = 0;
    for (const o of [this.rim, this.zone, this.rock, this.halo, this.ball, this.wave, this.stones]) {
      o.frustumCulled = false;
      o.renderOrder = 6;
      if (o !== this.stones) o.visible = false;
      scene.add(o);
    }
  }
  land(x: number, z: number, r: number, sec: number) {
    const y = this.ground(x, z),
      stones: Stone[] = [];
    for (let i = 0; i < STONES; i++) {
      // Thrown out in a cone: the finest go furthest, the big blocks fall back on the lip.
      const a = Math.random() * 6.283,
        size = 0.04 + Math.random() ** 3 * 0.42,
        reach = r * (1.1 + Math.random() * 2.4 * (1 - size)),
        up = 0.75 + Math.random() * 0.35,
        v = Math.sqrt((reach * G) / Math.sin(2 * up));
      stones.push({
        ...{ x: x + Math.cos(a) * r * 0.4, y: y + 0.3, z: z + Math.sin(a) * r * 0.4, size, down: false },
        ...{ vx: Math.cos(a) * Math.cos(up) * v, vy: Math.sin(up) * v, vz: Math.sin(a) * Math.cos(up) * v },
        spin: (Math.random() - 0.5) * 9,
      });
    }
    // Whoever was on these streets is not there any more: the town has already sent the others another way.
    for (const [id, j] of S.trips)
      if (crosses(j, x, z, r + 2) && j.p.some((_, k) => near(j.p, k, x, z) < r + 2)) S.trips.delete(id);
    this.hits.push({ x, y, z, r, t: sec, puffs: 0, stones });
    if (this.hits.length > 2) this.hits.shift();
    if (!CALM) this.blind();
  }
  /** The circle of those who should not be there. */
  private warn(sec: number, tick: number) {
    const q = S.wrath,
      on = q?.k === 'meteor' && tick < q.from;
    this.rim.visible = this.zone.visible = !!on;
    if (!q || !on) return;
    const key = `${q.x} ${q.y} ${q.r}`;
    if (key !== this.drawn) {
      this.drawn = key;
      const l = this.rim.geometry.attributes.position as T.BufferAttribute;
      for (let i = 0; i < RIM; i++) {
        const a = (i / RIM) * 6.2832,
          [X, Z] = [q.x + Math.cos(a) * q.r, q.y + Math.sin(a) * q.r];
        l.setXYZ(i, X, this.ground(X, Z) + 0.12, Z);
      }
      l.needsUpdate = true;
      const from = new T.RingGeometry(0.001, 1, RIM / 2, 10),
        p = from.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [X, Z] = [q.x + p.getX(i) * q.r, q.y - p.getY(i) * q.r];
        p.setXYZ(i, X, this.ground(X, Z) + 0.1, Z);
      }
      this.zone.geometry.dispose();
      this.zone.geometry = from;
    }
    const beat = CALM ? 0.8 : 0.65 + 0.35 * Math.sin(sec * 3);
    this.rim.material.opacity = beat;
    this.zone.material.opacity = 0.12 + beat * 0.07;
  }
  private coming(tick: number, dt: number) {
    const q = S.wrath,
      left = q?.k === 'meteor' ? q.from - tick : -1,
      on = !!q && left > 0 && left < FALL;
    this.rock.visible = this.halo.visible = on;
    if (!q || !on) {
      this.trail = 0;
      return;
    }
    const k = left / FALL,
      a = Math.atan2(q.dy, q.dx),
      size = (q.r / 2.3) * 0.16,
      at = (u: number) =>
        this.p.set(q.x + Math.cos(a) * ASIDE * u, this.ground(q.x, q.y) + HIGH * u, q.y + Math.sin(a) * ASIDE * u),
      p = at(k).clone();
    this.rock.position.copy(p);
    this.rock.scale.setScalar(size);
    this.rock.rotation.set(k * 14, k * 9, 0);
    this.halo.position.copy(p);
    this.halo.scale.setScalar(size * (9 + (1 - k) * 5) * (0.94 + Math.random() * 0.12));
    // Burnt rock and vapour, left hanging along the way.
    this.trail += dt * 95 * LIGHT;
    for (; this.trail > 1; this.trail--) {
      const u = k + Math.random() * 0.035,
        o = at(u),
        hot = Math.random() < 0.45;
      this.dust.puff({
        ...{ x: o.x + (Math.random() - 0.5) * size, y: o.y + (Math.random() - 0.5) * size },
        ...{ z: o.z + (Math.random() - 0.5) * size, vx: 0, vy: 0.12, vz: 0 },
        ...{ life: hot ? 0.9 : 6 + Math.random() * 5, from: size * (hot ? 2 : 1.4), to: size * (hot ? 3 : 7) },
        ...{ alpha: hot ? 0.95 : 0.6, c: hot ? heat(Math.random() * 0.35) : [0.44, 0.41, 0.39] },
      });
    }
  }
  private strike(sec: number, dt: number) {
    this.ball.visible = this.wave.visible = false;
    this.shake = 0;
    let n = 0;
    for (const b of this.hits) {
      const t = sec - b.t;
      this.shake = Math.max(this.shake, CALM ? 0 : Math.max(0, 1.25 - t / 4.5));
      if (t < 2.6) {
        this.ball.visible = true;
        this.ball.position.set(b.x, b.y + b.r * 0.3 * (1 - Math.exp(-t * 2)), b.z);
        this.ball.scale.setScalar(b.r * (1.6 + 5.4 * (1 - Math.exp(-t * 5))));
        this.ball.material.uniforms.uHot.value = Math.exp(-t * 1.5);
      }
      if (t < 3) {
        // Sound crosses twenty-four cells in a second; the blast opens the way just ahead of it.
        this.wave.visible = true;
        this.wave.position.set(b.x, b.y + 0.4, b.z);
        this.wave.scale.setScalar(b.r * 0.6 + t * 24);
        this.wave.material.opacity = 0.6 * (1 - t / 3) ** 2;
      }
      // A curtain of earth that opens like a flower, then a brown cloud that takes a minute to settle.
      const due = Math.min(6, t) * 95 * LIGHT;
      for (; b.puffs < due; b.puffs++) {
        const a = Math.random() * 6.283,
          part = b.puffs % 5,
          young = t < 1.4;
        if (part < 3) {
          const v = b.r * (0.35 + Math.random() * 0.4) * (young ? 1.5 : 0.6);
          this.dust.puff({
            ...{ x: b.x + Math.cos(a) * b.r * 0.7, y: b.y + 0.3, z: b.z + Math.sin(a) * b.r * 0.7 },
            ...{ vx: Math.cos(a) * v * 0.6, vy: v * (young ? 1.5 : 0.8), vz: Math.sin(a) * v * 0.6 },
            ...{ life: 6 + Math.random() * 6, from: b.r * 0.2, to: b.r * 0.75, alpha: 0.85 },
            c: young && Math.random() < 0.4 ? heat(0.3 + Math.random() * 0.4) : [0.36, 0.3, 0.24],
          });
        } else if (part === 3)
          this.dust.puff({
            ...{ x: b.x, y: b.y + 0.3, z: b.z, vx: Math.cos(a) * b.r * 1.6, vy: 0.2, vz: Math.sin(a) * b.r * 1.6 },
            ...{ life: 7 + Math.random() * 5, from: b.r * 0.18, to: b.r * 0.7, alpha: 0.6, c: [0.55, 0.48, 0.4] },
          });
        else
          this.dust.puff({
            ...{ x: b.x + Math.cos(a) * b.r * 0.3, y: b.y + 0.4, z: b.z + Math.sin(a) * b.r * 0.3 },
            ...{ vx: 0, vy: 1.7 + Math.random(), vz: 0, life: 10 + Math.random() * 6 },
            ...{ from: b.r * 0.25, to: b.r * 1.1, alpha: 0.8, c: heat(Math.min(1, 0.45 + t * 0.2)) },
          });
      }
      const gone = Math.max(0, (t - REST + 6) / 6);
      for (const s of b.stones) {
        if (!s.down) {
          s.vy -= G * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
          const y = this.ground(s.x, s.z) + s.size * 0.3;
          if (s.y < y && s.vy < 0) {
            s.y = y;
            // A plume where it goes under.
            if (y - s.size * 0.3 <= this.sea + 0.01) {
              s.down = s.sunk = true;
              for (let k = 0; k < 4; k++)
                this.dust.puff({
                  ...{
                    x: s.x,
                    y: this.sea + 0.05,
                    z: s.z,
                    vx: (Math.random() - 0.5) * 0.4,
                    vz: (Math.random() - 0.5) * 0.4,
                  },
                  ...{ vy: 0.5 + s.size * 2 * Math.random(), life: 1.6, from: s.size * 0.5, to: s.size * 2.2 },
                  ...{ alpha: 0.7, c: [0.86, 0.91, 0.94] },
                });
              continue;
            }
            // Loose earth swallows most of the blow: one low bounce, then a short roll.
            if (s.vy > -0.45) s.down = true;
            s.vy *= -0.22;
            s.vx *= 0.45;
            s.vz *= 0.45;
            s.spin *= 0.5;
          } else if (s.size > 0.16 && Math.random() < 0.3 * LIGHT)
            this.dust.puff({
              ...{ x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, life: 2.4 },
              ...{ from: s.size, to: s.size * 2.6, alpha: 0.5, c: [0.4, 0.35, 0.3] },
            });
        }
        if (s.down) {
          // The ground may still be sinking under it: the picture of the new relief comes a moment later.
          const y = this.ground(s.x, s.z);
          if (y <= this.sea + 0.01) s.sunk = true;
          else s.y = y + s.size * 0.3;
        }
        if (s.sunk || gone >= 1 || s.size * (1 - gone) < 0.01) continue;
        const w = s.down ? s.spin : s.spin * t;
        this.stones.setMatrixAt(
          n++,
          this.m.compose(
            this.p.set(s.x, s.y - gone * s.size, s.z),
            this.q.setFromEuler(this.e.set(w, w * 0.7, s.size * 40)),
            this.s.setScalar(s.size * 0.5),
          ),
        );
      }
    }
    this.stones.count = n;
    if (n) this.stones.instanceMatrix.needsUpdate = true;
    this.hits = this.hits.filter((b) => sec - b.t < REST);
  }
  update(sec: number, tick: number) {
    const dt = Math.min(0.1, Math.max(0, sec - this.last));
    this.last = sec;
    this.warn(sec, tick);
    this.coming(tick, dt);
    if (this.hits.length || this.stones.count) this.strike(sec, dt);
    else this.shake = 0;
  }
}
