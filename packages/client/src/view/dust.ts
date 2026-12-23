/**
 * Smoke and dust. Every puff is a flat disc that always faces the eye, with ragged, soft edges and more light on top
 * than below: hundreds of them blend into one cloud, where solid balls would show.
 */
import * as T from 'three';
import { S } from '../state.ts';
import { uni } from './look.ts';

const VERTEX = `
#ifdef LOOK
attribute vec4 look;
#endif
varying vec2 vP; varying vec4 vLook; varying float vSeed;
void main() {
  vec4 o = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float size = length(instanceMatrix[1].xyz);
  vSeed = fract(dot(instanceMatrix[3].xz, vec2(0.37, 0.61)));
  o.xy += position.xy * size;
  vP = position.xy * 2.0;
  #ifdef LOOK
  vLook = look;
  #else
  vLook = vec4(1.0);
  #endif
  gl_Position = projectionMatrix * o;
}`,
  FRAGMENT = `
uniform sampler2D uNoise; uniform vec3 uColor; uniform float uAlpha, uNight; uniform vec3 uSunC;
varying vec2 vP; varying vec4 vLook; varying float vSeed;
void main() {
  float r = length(vP);
  if (r > 1.0) discard;
  vec2 q = vP * 0.16 + vSeed * vec2(7.3, 3.1);
  float n = texture2D(uNoise, q).r * 0.65 + texture2D(uNoise, q * 2.7).g * 0.35;
  // The edge is eaten away by the noise: no two puffs have the same outline.
  float a = smoothstep(1.0, 0.15, r + (n - 0.5) * 1.1);
  float lit = 0.62 + 0.38 * clamp(vP.y * 0.7 + 0.45 + (n - 0.5) * 1.2, 0.0, 1.0);
  vec3 c = uColor * vLook.rgb * lit * mix(vec3(1.0), vec3(0.16, 0.19, 0.28), uNight);
  gl_FragColor = vec4(c, a * uAlpha * vLook.a);
  #include <colorspace_fragment>
}`;
/** Material for an instanced mesh of `disc()`. `look`: colour and opacity of each puff come from an attribute. */
export function soft(color: string, alpha: number, look = false) {
  return new T.ShaderMaterial({
    uniforms: {
      uNoise: uni.noise,
      uNight: uni.night,
      uSunC: uni.sunC,
      uColor: { value: new T.Color(color) },
      uAlpha: { value: alpha },
    },
    defines: look ? { LOOK: '' } : {},
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
}
/** `r`: radius of the ball it replaces. */
export const disc = (r: number) => new T.PlaneGeometry(r * 3, r * 3);

interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  from: number;
  to: number;
  alpha: number;
  c: [number, number, number];
}
const MOST = matchMedia('(pointer: coarse)').matches ? 420 : 1100;
/** Clouds thrown by collapses and works: pushed out, slowed by the air, then carried by the wind. */
export class Dust {
  private l: Mote[] = [];
  private mesh: T.InstancedMesh;
  private look = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private m4 = new T.Matrix4();
  private last = 0;
  constructor(scene: T.Scene) {
    const g = new T.PlaneGeometry(1, 1);
    g.setAttribute('look', this.look);
    this.mesh = new T.InstancedMesh(g, soft('#ffffff', 1, true), MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }
  puff(m: Omit<Mote, 't'>) {
    if (this.l.length >= MOST) this.l.shift();
    this.l.push({ ...m, t: 0 });
  }
  update(sec: number) {
    const dt = Math.min(0.1, Math.max(0, sec - this.last));
    this.last = sec;
    if (!this.l.length && !this.mesh.count) return;
    const wx = Math.cos(S.weather.dir) * (0.05 + S.weather.wind * 0.5),
      wz = Math.sin(S.weather.dir) * (0.05 + S.weather.wind * 0.5),
      drag = Math.exp(-2.1 * dt);
    let n = 0;
    for (const m of this.l) {
      m.t += dt;
      const u = m.t / m.life;
      if (u >= 1) continue;
      m.vx = wx * u + (m.vx - wx * u) * drag;
      m.vz = wz * u + (m.vz - wz * u) * drag;
      m.vy *= drag;
      m.x += m.vx * dt;
      m.y += (m.vy + 0.05) * dt;
      m.z += m.vz * dt;
      const size = m.from + (m.to - m.from) * (1 - (1 - u) ** 2.6);
      this.m4.makeScale(size, size, size).setPosition(m.x, m.y, m.z);
      this.mesh.setMatrixAt(n, this.m4);
      this.look.setXYZW(n, m.c[0], m.c[1], m.c[2], m.alpha * Math.min(1, m.t * 9) * (1 - u) ** 1.4);
      n++;
    }
    this.l = this.l.filter((m) => m.t < m.life);
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
