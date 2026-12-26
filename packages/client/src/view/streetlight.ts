/**
 * Light of the street at night. Every lamp is drawn once, from above, into a map of the town: how much light reaches a place,
 * and from where. Whatever is lit by the sun reads that map as well, so a wall, a car, a passer-by or a tree near a lamp is
 * lit on the side that faces it, and the far side stays dark. The cost does not depend on the number of lamps.
 */
import * as T from 'three';
import { uni } from './look.ts';

/** How far a lamp carries, in cells. */
export const REACH = 1.9;
/** Height of the light above the pavement (see `post` in look.ts). */
export const HEAD = 0.3;

/** Seen by every material: the map, whether it counts (0 by day), and one over the width of the world. */
export const street = {
  map: { value: null as T.Texture | null },
  on: { value: 0 },
  span: { value: 1 / 160 },
};

const READ = `#include <common>
uniform sampler2D uStreet; uniform float uStreetOn, uStreetSpan;
vec3 streetLight(vec3 at, vec3 n) {
  vec4 s = texture2D(uStreet, vec2(at.x, at.z) * uStreetSpan); if (s.r < 0.002) return vec3(0.0);
  // The mean lamp of this place: its height, and the way to it.
  vec3 to = vec3(s.b, s.g - at.y * s.r, s.a) / s.r; float up = max(0.0, -to.y), face = dot(n, to) / (length(to) + 0.02);
  // Pavements and façades send some of it back into the corners that no lamp sees.
  float lit = s.r * (max(face, 0.0) + 0.07 * (1.0 - step(0.3, up))) / (1.0 + up * up * 9.0);
  // The eye gets used to it: a white car right under a lamp is bright, it does not glow.
  return vec3(1.0, 0.77, 0.50) * lit / (1.0 + lit * lit * 1.6);
}`;
const ADD = `#include <lights_fragment_end>
  if (uStreetOn > 0.01) { vec3 from = -vViewPosition - viewMatrix[3].xyz;
    reflectedLight.directDiffuse += material.diffuseColor * streetLight(from * mat3(viewMatrix), inverseTransformDirection(normal, viewMatrix)) * uStreetOn; }`;

/** Teaches a lit material to read the map. Those that ignore light are left as they are. */
function lamplit(s: { uniforms: Record<string, T.IUniform>; fragmentShader: string }) {
  // A material that builds on the changes of another passes here twice.
  if (!s.fragmentShader.includes('#include <lights_fragment_end>') || s.uniforms.uStreet) return;
  s.uniforms.uStreet = street.map;
  s.uniforms.uStreetOn = street.on;
  s.uniforms.uStreetSpan = street.span;
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', () => READ)
    .replace('#include <lights_fragment_end>', () => ADD);
}
type Hook = T.Material['onBeforeCompile'];
const own = new WeakMap<T.Material, Hook>(),
  bare: Hook = (s) => lamplit(s);
/**
 * Every material of the game goes through here, those of three.js included: nothing can be forgotten in the dark. A material
 * keeps its own changes, which run first, and its own text, by which three.js tells programs apart.
 */
Object.defineProperty(T.Material.prototype, 'onBeforeCompile', {
  configurable: true,
  get(this: T.Material) {
    return own.get(this) ?? bare;
  },
  set(this: T.Material, f: Hook) {
    const both: Hook = (s, r) => {
      f.call(this, s, r);
      lamplit(s);
    };
    both.toString = () => f.toString();
    own.set(this, both);
  },
});

/** Draws the lamps into the map. `strength` 1 is a street lamp; shop windows are weaker. */
export class Streetlight {
  private to: T.WebGLRenderTarget;
  private scene = new T.Scene();
  private eye: T.OrthographicCamera;
  private quads: T.InstancedMesh;
  private power: T.InstancedBufferAttribute;
  private lit = -1;
  private fresh = false;
  private m = new T.Matrix4();
  private n = 0;
  constructor(
    wide: number,
    private most: number,
    grain = 8,
  ) {
    this.to = new T.WebGLRenderTarget(wide * grain, wide * grain, {
      type: T.HalfFloatType,
      depthBuffer: false,
      magFilter: T.LinearFilter,
      minFilter: T.LinearFilter,
    });
    this.eye = new T.OrthographicCamera(0, wide, wide, 0, -1, 1);
    const g = new T.PlaneGeometry(2, 2);
    this.power = new T.InstancedBufferAttribute(new Float32Array(most), 1);
    g.setAttribute('power', this.power);
    this.quads = new T.InstancedMesh(
      g,
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: T.CustomBlending,
        blendEquation: T.AddEquation,
        blendSrc: T.OneFactor,
        blendDst: T.OneFactor,
        uniforms: { uNight: uni.night },
        vertexShader: `attribute float power; uniform float uNight; varying vec2 vAway; varying float vTall, vPower;
void main() { vec3 lamp = instanceMatrix[3].xyz; float own = fract(sin(dot(floor(lamp.xz), vec2(12.9898, 78.233))) * 43758.5453), at = 0.12 + own * 0.42;
  // They come on one after the other as the evening falls.
  vPower = power * smoothstep(at, at + 0.10, uNight); vAway = position.xy * ${REACH.toFixed(2)}; vTall = lamp.y;
  gl_Position = projectionMatrix * vec4(lamp.x + vAway.x, lamp.z + vAway.y, 0.0, 1.0); }`,
        fragmentShader: `varying vec2 vAway; varying float vTall, vPower;
void main() { float d = length(vAway), s = vPower / pow(1.0 + d * d * 2.4, 1.15) * (1.0 - smoothstep(${(REACH * 0.55).toFixed(2)}, ${REACH.toFixed(2)}, d));
  gl_FragColor = vec4(s, s * vTall, -vAway * s); }`,
      }),
      most,
    );
    this.quads.frustumCulled = false;
    this.quads.count = 0;
    this.scene.add(this.quads);
    street.span.value = 1 / wide;
  }
  begin() {
    this.n = 0;
  }
  /** A light at (x, y, z). */
  put(x: number, y: number, z: number, power = 1) {
    if (this.n >= this.most) return;
    this.quads.setMatrixAt(this.n, this.m.makeTranslation(x, y, z));
    this.power.array[this.n++] = power;
  }
  end() {
    this.quads.count = this.n;
    this.quads.instanceMatrix.needsUpdate = this.power.needsUpdate = true;
    this.fresh = true;
  }
  /** Redrawn only when a lamp was moved, or while they are coming on. `night` 0 to 1. */
  update(r: T.WebGLRenderer, night: number, bright: number) {
    street.on.value = night > 0.03 ? bright : 0;
    const step = Math.round(Math.min(night, 0.7) * 40);
    if (!street.on.value || (!this.fresh && step === this.lit)) return;
    this.lit = step;
    this.fresh = false;
    const was = r.getRenderTarget(),
      back = r.getClearColor(new T.Color()),
      alpha = r.getClearAlpha(),
      shadows = r.shadowMap.needsUpdate;
    r.shadowMap.needsUpdate = false;
    r.setClearColor(0, 0);
    r.setRenderTarget(this.to);
    r.clear();
    r.render(this.scene, this.eye);
    r.setRenderTarget(was);
    r.setClearColor(back, alpha);
    r.shadowMap.needsUpdate = shadows;
    street.map.value = this.to.texture;
  }
}
