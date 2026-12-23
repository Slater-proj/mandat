/**
 * Hurricanes, tornadoes and lightning. The tornado is a real volume: each pixel walks through a column of turning dust
 * and adds up what it meets. The hurricane is a stack of thin sheets cut by one spiral of cloud, which gives it depth
 * from every angle. The server only says where the centre is and where it goes.
 */
import type { WrathDTO } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import type { Dust } from './dust.ts';
import { uni } from './look.ts';

/** Size of the box the tornado lives in. */
const WIDE = 11,
  TALL = 13,
  SHEETS = 14,
  WRECKAGE = 90,
  CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

const COLUMN_V = `varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  COLUMN = `uniform sampler2D uNoise; uniform float uTime, uNight, uFade; uniform vec3 uEye, uSun; varying vec3 vP;
const float W = ${(WIDE / 2).toFixed(1)}, H = ${TALL.toFixed(1)};
// The trunk leans, sways and coils: never the axis of a cone.
vec2 axis(float y) {
  float k = y / H;
  return vec2(sin(y * 0.42 + uTime * 0.55) * 0.55 + sin(y * 0.9 - uTime * 0.8) * 0.16, cos(y * 0.36 + uTime * 0.43) * 0.5) * k * 1.7
       + vec2(1.1, 0.5) * k * k * 1.4;
}
float girth(float y) {
  float k = y / H;
  // A thin rope near the ground, a throat, then a wide mouth that melts into the clouds.
  return 0.2 + 0.09 * sin(y * 1.7 - uTime * 1.4) * (1.0 - k) + k * 0.75 + pow(k, 3.6) * 3.4;
}
// x: water and dust of the funnel. y: earth torn from the ground.
vec2 matter(vec3 p) {
  vec2 q = p.xz - axis(p.y);
  float r = length(q), turn = atan(q.y, q.x) / 6.2832, R = girth(p.y);
  // Whole turns only, so that the noise closes on itself. The inside spins faster than the rim.
  float n = texture2D(uNoise, vec2(turn + p.y * 0.055 + uTime * 0.36, p.y * 0.05 - uTime * 0.05)).r;
  float m = texture2D(uNoise, vec2(turn * 3.0 + p.y * 0.21 + uTime * 0.9, p.y * 0.17 - uTime * 0.16 + r * 0.05)).r;
  float edge = r - R * (0.62 + (n - 0.45) * 1.5 + (m - 0.5) * 0.7);
  float body = smoothstep(R * 0.42, -R * 0.25, edge) * (0.55 + m * 0.9);
  body *= 1.0 - smoothstep(0.55, 1.0, p.y / H + (n - 0.5) * 0.5);
  // Skirt: a low, boiling ring of soil.
  float s = texture2D(uNoise, vec2(turn * 2.0 + uTime * 0.5, r * 0.09 - p.y * 0.12 - uTime * 0.07)).r;
  float ring = 0.5 + 1.5 * smoothstep(0.0, 1.6, p.y);
  float skirt = smoothstep(1.35, 0.1, abs(r - ring) + (s - 0.42) * 2.4) * smoothstep(2.3 + s, 0.0, p.y);
  return vec2(body, skirt * 0.8);
}
void main() {
  vec3 d = -normalize(uEye), p = vP + vec3(0.0, H * 0.5, 0.0);
  // Way through the box, stopped by the ground.
  vec3 far = (sign(d) * vec3(W, H * 0.5, W) + vec3(0.0, H * 0.5, 0.0) - p) / (d + vec3(1e-5));
  float len = min(far.x, min(far.y, far.z));
  float dt = len / float(STEPS), jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5);
  vec3 light = normalize(uSun + vec3(0.0, 0.25, 0.0)), col = vec3(0.0);
  float a = 0.0;
  p += d * dt * jit;
  for (int i = 0; i < STEPS; i++) {
    vec2 m = matter(p);
    float v = m.x + m.y;
    if (v > 0.01) {
      // One look towards the sun is enough to give the column a bright side and a dark one.
      vec2 s = matter(p + light * 0.55);
      float shade = exp(-(s.x + s.y) * 2.2);
      vec3 c = mix(mix(vec3(0.09, 0.095, 0.105), vec3(0.5, 0.5, 0.49), shade), mix(vec3(0.09, 0.065, 0.045), vec3(0.42, 0.32, 0.22), shade), clamp(m.y / v + (1.0 - p.y / 4.0) * 0.5, 0.0, 1.0));
      float w = (1.0 - exp(-v * dt * 3.6)) * (1.0 - a);
      col += c * w;
      a += w;
      if (a > 0.97) break;
    }
    p += d * dt;
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(col / a * mix(1.0, 0.34, uNight), a * uFade);
  #include <colorspace_fragment>
}`,
  WHEEL_V = `attribute float sheet; varying vec2 vP; varying float vK;
void main() {
  vP = position.xz; vK = sheet;
  float r = length(vP);
  // The wall of the eye stands high, the arms sink towards the edge.
  float y = sheet * (0.5 + 0.9 * exp(-pow((r - 0.12) * 5.0, 2.0)) + 0.6 * (1.0 - r));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, y, position.z, 1.0);
}`,
  WHEEL = `uniform sampler2D uNoise; uniform float uTime, uNight, uFade, uNear; uniform vec3 uSun; varying vec2 vP; varying float vK;
float cloud(vec2 p) {
  float r = length(p), a = atan(p.y, p.x);
  // The eye turns fast, the rim slowly: arms stretch by themselves.
  float wind = a + 2.9 * log(r + 0.05), spin = uTime * (0.10 + 0.05 / (r + 0.25));
  vec2 q = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * p;
  float puff = texture2D(uNoise, q * 0.62).r * 0.55 + texture2D(uNoise, q * 1.7 + 0.3).r * 0.3 + texture2D(uNoise, q * 4.1).g * 0.15;
  float arm = 0.5 + 0.5 * sin(wind * 2.0 + uTime * 0.16 + puff * 2.2), thin = 0.5 + 0.5 * sin(wind * 5.0 + uTime * 0.2 + puff * 3.0);
  float wall = exp(-pow((r - 0.12) * 11.0, 2.0));
  float d = arm * 0.5 + thin * 0.2 + (puff - 0.5) * 1.9 + wall * 0.7 + 0.12 - r * 0.3;
  return d * smoothstep(0.04, 0.085, r + (puff - 0.5) * 0.03) * smoothstep(1.0, 0.62, r + (puff - 0.5) * 0.35);
}
void main() {
  float r = length(vP);
  if (r > 1.0) discard;
  float d = cloud(vP), cut = d - 0.2 - vK * 0.62;
  if (cut < 0.0) discard;
  float lee = cloud(vP + normalize(uSun.xz + 0.001) * 0.035);
  float lit = clamp(0.62 + (d - lee) * 1.6 + vK * 0.38, 0.28, 1.08);
  vec3 c = mix(vec3(0.33, 0.39, 0.47), vec3(0.97, 0.98, 1.0), lit) * mix(1.0, 0.3, uNight);
  gl_FragColor = vec4(c, smoothstep(0.0, 0.16, cut) * uFade * uNear * 0.34);
  #include <colorspace_fragment>
}`;

/** Where the centre is right now: known at `S.wrathAt`, then carried along its heading. */
export function centre(q: WrathDTO, tick: number): [number, number] {
  const k = Math.max(0, Math.min(tick, q.until) - Math.max(S.wrathAt, q.from));
  return [q.x + q.dx * k, q.y + q.dy * k];
}
/** A crooked path from the clouds to the ground, with a few dead ends. */
function fork(): Float32Array {
  const l: number[] = [],
    walk = (x: number, y: number, z: number, down: number, spread: number, deep: number) => {
      while (y > down) {
        const X = x + (Math.random() - 0.5) * spread,
          Z = z + (Math.random() - 0.5) * spread,
          Y = Math.max(down, y - 0.35 - Math.random() * 0.8);
        l.push(x, y, z, X, Y, Z);
        if (deep < 2 && Math.random() < 0.2)
          walk(X, Y, Z, Math.max(0, Y - 2 - Math.random() * 3), spread * 1.3, deep + 1);
        x = X;
        y = Y;
        z = Z;
      }
    };
  walk((Math.random() - 0.5) * 3, 17, (Math.random() - 0.5) * 3, 0, 0.9, 0);
  return new Float32Array(l);
}
export class Gale {
  private time = { value: 0 };
  private fade = { value: 0 };
  private near = { value: 1 };
  /** Public for tests and screenshots: they aim the eye at the storm. */
  readonly wheel: T.Mesh;
  readonly funnel: T.Mesh;
  private shadow: T.Mesh;
  private scraps: T.InstancedMesh;
  private orbit = Array.from({ length: WRECKAGE }, () => ({
    a: Math.random() * 6.28,
    y: Math.random() ** 1.7 * 8.5,
    r: 0.5 + Math.random() * 1.5,
    v: 2.2 + Math.random() * 2.6,
    s: 0.05 + Math.random() * 0.12,
  }));
  private bolt = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: '#eaf2ff', transparent: true, toneMapped: false, depthWrite: false }),
  );
  private glow: T.Mesh;
  private struck = -9;
  private nextBolt = 0;
  private next = 0;
  private last = 0;
  constructor(
    scene: T.Scene,
    private dust: Dust,
    private ground: (x: number, z: number) => number,
  ) {
    const mat = (vertexShader: string, fragmentShader: string, side: T.Side) =>
        new T.ShaderMaterial({
          uniforms: {
            uNoise: uni.noise,
            uNight: uni.night,
            uEye: uni.eye,
            uSun: uni.sun,
            uTime: this.time,
            uFade: this.fade,
            uNear: this.near,
          },
          defines: { STEPS: matchMedia('(pointer: coarse)').matches ? 22 : 40 },
          vertexShader,
          fragmentShader,
          transparent: true,
          depthWrite: false,
          side,
        }),
      sheets = new T.InstancedBufferGeometry(),
      flat = new T.PlaneGeometry(2, 2, 40, 40).rotateX(-Math.PI / 2);
    sheets.index = flat.index;
    sheets.setAttribute('position', flat.attributes.position);
    sheets.setAttribute(
      'sheet',
      new T.InstancedBufferAttribute(
        Float32Array.from({ length: SHEETS }, (_, i) => i / (SHEETS - 1)),
        1,
      ),
    );
    sheets.instanceCount = SHEETS;
    this.wheel = new T.Mesh(sheets, mat(WHEEL_V, WHEEL, T.DoubleSide));
    this.funnel = new T.Mesh(new T.BoxGeometry(WIDE, TALL, WIDE), mat(COLUMN_V, COLUMN, T.FrontSide));
    // The ground darkens under the cloud, and lights up where lightning falls.
    const spot = (color: string, blending: T.Blending) =>
      new T.Mesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new T.ShaderMaterial({
          uniforms: { uFade: { value: 0 }, uColor: { value: new T.Color(color) } },
          vertexShader:
            'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader:
            'uniform float uFade; uniform vec3 uColor; varying vec2 vUv; void main() { float r = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(uColor, pow(max(0.0, 1.0 - r), 1.6) * uFade); }',
          transparent: true,
          depthWrite: false,
          depthTest: false,
          blending,
        }),
      );
    this.shadow = spot('#0b0e14', T.NormalBlending);
    this.glow = spot('#cfe0ff', T.AdditiveBlending);
    this.scraps = new T.InstancedMesh(
      new T.BoxGeometry(1, 0.18, 0.55),
      new T.MeshLambertMaterial({ color: '#ffffff' }),
      WRECKAGE,
    );
    const c = new T.Color();
    for (let i = 0; i < WRECKAGE; i++)
      this.scraps.setColorAt(i, c.set(['#7a5a3a', '#4f3d2a', '#a4552f', '#8d8f90', '#3f5a2c', '#c9b48f'][i % 6]));
    for (const m of [this.wheel, this.funnel, this.shadow, this.glow, this.scraps, this.bolt]) {
      m.visible = false;
      m.renderOrder = m === this.shadow ? 4 : 6;
      m.frustumCulled = false;
      scene.add(m);
    }
  }
  /** `zoom`: cells seen on half the height of the picture. `at`: what the eye looks at. */
  update(sec: number, tick: number, zoom: number, at: T.Vector3) {
    const dt = Math.min(0.1, Math.max(0, sec - this.last));
    this.last = sec;
    const q = S.wrath,
      on = !!q && (q.k === 'hurricane' || q.k === 'tornado') && tick >= q.from && tick < q.until;
    this.fade.value += ((on ? 1 : 0) - this.fade.value) * (1 - Math.exp(-dt * 1.6));
    this.time.value = sec % 3600;
    this.lightning(sec, at, zoom, on);
    if (!q || !on) {
      if (this.fade.value < 0.02)
        this.wheel.visible = this.funnel.visible = this.scraps.visible = this.shadow.visible = false;
      return;
    }
    const [x, z] = centre(q, tick),
      y = this.ground(x, z),
      wind = q.k === 'tornado';
    this.wheel.visible = !wind;
    this.funnel.visible = this.scraps.visible = this.shadow.visible = wind;
    if (!wind) {
      // Close to the streets, the eye is under the clouds: they thin out instead of hiding the town.
      this.near.value = Math.min(1, Math.max(0.12, (zoom - 14) / 34));
      this.wheel.position.set(x, 10, z);
      this.wheel.scale.set(q.r * 2.5, 2.4, q.r * 2.5);
      return;
    }
    // The foot wavers as it walks.
    const X = x + Math.sin(sec * 0.9) * 0.35 + Math.sin(sec * 2.3) * 0.12,
      Z = z + Math.cos(sec * 0.7) * 0.35;
    this.funnel.position.set(X, y + TALL / 2, Z);
    this.shadow.position.set(X + 1, y + 0.3, Z + 0.5);
    this.shadow.scale.set(15, 1, 15);
    (this.shadow.material as T.ShaderMaterial).uniforms.uFade.value = this.fade.value * 0.5;
    this.fling(dt, X, y, Z, sec);
    if (sec < this.next) return;
    this.next = sec + 0.09;
    const a = Math.random() * 6.28,
      R = 1 + Math.random() * 1.3;
    this.dust.puff({
      x: X + Math.cos(a) * R,
      y: y + 0.2,
      z: Z + Math.sin(a) * R,
      vx: -Math.sin(a) * 2.8,
      vy: 0.3 + Math.random() * 0.7,
      vz: Math.cos(a) * 2.8,
      life: 1.9,
      from: 0.5,
      to: 1.9,
      alpha: 0.42,
      c: [0.43, 0.35, 0.26],
    });
  }
  /** Planks, tiles and branches carried around, higher and higher, then dropped. */
  private fling(dt: number, x: number, y: number, z: number, sec: number) {
    const m = new T.Matrix4(),
      e = new T.Euler(),
      r = new T.Quaternion(),
      p = new T.Vector3(),
      s = new T.Vector3();
    this.orbit.forEach((o, i) => {
      o.a += (o.v / Math.sqrt(o.r + 0.3)) * dt * 1.5;
      o.y += dt * (0.5 + o.v * 0.3);
      if (o.y > 8.5) {
        o.y = 0;
        o.r = 0.5 + Math.random() * 1.5;
      }
      const R = o.r * (0.8 + o.y * 0.13),
        k = o.y / TALL;
      p.set(x + Math.cos(o.a) * R + 1.5 * k * k, y + 0.1 + o.y, z + Math.sin(o.a) * R + 0.7 * k * k);
      r.setFromEuler(e.set(sec * o.v * 1.7 + i, sec * o.v + i * 2, i));
      const size = o.s * this.fade.value * Math.min(1, (8.5 - o.y) * 1.5);
      this.scraps.setMatrixAt(i, m.compose(p, r, s.set(size * 1.7, size, size * 1.2)));
    });
    this.scraps.instanceMatrix.needsUpdate = true;
  }
  /** One strike at a time, never closer than five seconds: a storm, not a strobe. */
  private lightning(sec: number, at: T.Vector3, zoom: number, wild: boolean) {
    const storm = !CALM && !S.lapse && S.status === 'live' && zoom < 90 && (wild || S.weather.kind === 'storm');
    if (storm && sec > this.nextBolt) {
      this.nextBolt = sec + 5 + Math.random() * (wild ? 6 : 13);
      const x = at.x + (Math.random() - 0.5) * zoom * 1.5,
        z = at.z + (Math.random() - 0.5) * zoom * 1.5;
      this.bolt.geometry.dispose();
      this.bolt.geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(fork(), 3));
      this.bolt.position.set(x, this.ground(x, z), z);
      this.glow.position.copy(this.bolt.position).setY(this.bolt.position.y + 0.3);
      this.glow.scale.set(26, 1, 26);
      this.struck = sec;
    }
    const age = sec - this.struck,
      v = age < 0.7 ? Math.exp(-age * 6) : 0;
    this.bolt.visible = this.glow.visible = v > 0.02;
    (this.bolt.material as T.LineBasicMaterial).opacity = Math.min(1, v * 1.6);
    (this.glow.material as T.ShaderMaterial).uniforms.uFade.value = v * 0.16;
  }
}
