/**
 * Hurricanes and tornadoes seen from the sky: a wheel of cloud with a clear eye, or a funnel that walks through town.
 * The graphics card does the turning. The server only says where the centre is and where it goes.
 */
import type { WrathDTO } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import type { Dust } from './dust.ts';
import { uni } from './look.ts';

const VERTEX = `varying vec2 vUv; varying vec3 vP;
void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  /** Two arms wound around the eye. Thin on purpose: the town underneath stays readable. */
  WHEEL = `uniform sampler2D uNoise; uniform float uTime, uNight, uFade; varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float a = atan(p.y, p.x), turn = a + log(r + 0.06) * 2.6 + uTime * 0.35;
  float n = texture2D(uNoise, vec2(turn * 0.32, r * 0.9 - uTime * 0.01)).r * 0.6
          + texture2D(uNoise, p * 0.55 + uTime * 0.012).g * 0.4;
  float arm = 0.5 + 0.5 * sin(turn * 2.0);
  float body = smoothstep(0.07, 0.2, r) * smoothstep(1.0, 0.45, r);
  float d = body * smoothstep(0.32, 0.85, arm * 0.55 + n * 0.75);
  vec3 c = mix(vec3(0.94, 0.96, 0.98), vec3(0.52, 0.58, 0.66), n) * mix(1.0, 0.35, uNight);
  gl_FragColor = vec4(c, d * 0.62 * uFade);
  #include <colorspace_fragment>
}`,
  FUNNEL = `uniform sampler2D uNoise; uniform float uTime, uNight, uFade; varying vec2 vUv;
void main() {
  float n = texture2D(uNoise, vec2(vUv.x * 2.0 + uTime * 1.3, vUv.y * 0.8 - uTime * 0.25 + vUv.x)).r;
  float a = (0.45 + 0.55 * smoothstep(0.2, 0.6, n)) * smoothstep(0.0, 0.03, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
  vec3 c = mix(vec3(0.2, 0.18, 0.17), vec3(0.6, 0.59, 0.6), n) * mix(1.0, 0.4, uNight);
  gl_FragColor = vec4(c, a * 0.85 * uFade);
  #include <colorspace_fragment>
}`;

/** Where the centre is right now: known at `S.wrathAt`, then carried along its heading. */
export function centre(q: WrathDTO, tick: number): [number, number] {
  const k = Math.max(0, Math.min(tick, q.until) - Math.max(S.wrathAt, q.from));
  return [q.x + q.dx * k, q.y + q.dy * k];
}
export class Gale {
  private time = { value: 0 };
  private fade = { value: 0 };
  private wheel: T.Mesh;
  private funnel: T.Mesh;
  private next = 0;
  constructor(
    scene: T.Scene,
    private dust: Dust,
    private ground: (x: number, z: number) => number,
  ) {
    const mat = (fragmentShader: string) =>
      new T.ShaderMaterial({
        uniforms: { uNoise: uni.noise, uNight: uni.night, uTime: this.time, uFade: this.fade },
        vertexShader: VERTEX,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      });
    const flat = new T.PlaneGeometry(2, 2);
    flat.rotateX(-Math.PI / 2);
    this.wheel = new T.Mesh(flat, mat(WHEEL));
    const line = Array.from({ length: 14 }, (_, i) => {
      const t = i / 13;
      return new T.Vector2(0.28 + t * 0.5 + t ** 3 * 2.6, t * 9);
    });
    this.funnel = new T.Mesh(new T.LatheGeometry(line, 28), mat(FUNNEL));
    for (const m of [this.wheel, this.funnel]) {
      m.visible = false;
      m.renderOrder = 6;
      m.frustumCulled = false;
      scene.add(m);
    }
  }
  update(sec: number, tick: number) {
    const q = S.wrath,
      on = !!q && (q.k === 'hurricane' || q.k === 'tornado') && tick >= q.from && tick < q.until;
    this.fade.value += ((on ? 1 : 0) - this.fade.value) * 0.04;
    this.time.value = sec % 4000;
    if (!q || !on) {
      if (this.fade.value < 0.02) this.wheel.visible = this.funnel.visible = false;
      return;
    }
    const [x, z] = centre(q, tick),
      y = this.ground(x, z),
      wind = q.k === 'tornado';
    this.wheel.visible = !wind;
    this.funnel.visible = wind;
    if (!wind) {
      this.wheel.position.set(x, 11, z);
      this.wheel.scale.set(q.r * 1.5, 1, q.r * 1.5);
      return;
    }
    // The foot wavers, the funnel leans into its path.
    this.funnel.position.set(x + Math.sin(sec * 1.7) * 0.25, y, z + Math.cos(sec * 1.3) * 0.25);
    this.funnel.rotation.set(Math.sin(sec * 0.7) * 0.07, 0, Math.cos(sec * 0.9) * 0.07);
    if (sec < this.next) return;
    this.next = sec + 0.06;
    const a = Math.random() * 6.28,
      R = 0.5 + Math.random();
    this.dust.puff({
      x: x + Math.sin(a) * R,
      y: y + 0.15,
      z: z + Math.cos(a) * R,
      vx: Math.cos(a) * 2.2,
      vy: 0.7 + Math.random(),
      vz: -Math.sin(a) * 2.2,
      life: 1.3,
      from: 0.25,
      to: 0.9,
      alpha: 0.55,
      c: [0.52, 0.45, 0.37],
    });
  }
}
