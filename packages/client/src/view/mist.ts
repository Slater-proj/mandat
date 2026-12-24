/** Fog that lies in the valleys: a few sheets of drifting noise, dense over low ground and water, torn on the hills. */
import { MAP } from '@mandat/shared';
import * as T from 'three';
import { BEYOND, uni } from './look.ts';

const SHEETS = 5;
export class Mist {
  private group = new T.Group();
  private thick = { value: 0 };
  constructor(scene: T.Scene, bed: T.Texture, unit: number) {
    const g = new T.PlaneGeometry(MAP + BEYOND * 2, MAP + BEYOND * 2).rotateX(-Math.PI / 2);
    for (let i = 0; i < SHEETS; i++) {
      const y = (4.2 + i * 1.5) * unit,
        m = new T.Mesh(
          g,
          new T.ShaderMaterial({
            uniforms: {
              uNoise: uni.noise,
              uTime: uni.time,
              uGust: uni.gust,
              uNight: uni.night,
              uBed: { value: bed },
              uThick: this.thick,
              uAt: { value: new T.Vector2(y / unit, i / SHEETS) },
            },
            vertexShader:
              'varying vec2 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: `uniform sampler2D uNoise, uBed; uniform float uTime, uNight, uThick; uniform vec3 uGust; uniform vec2 uAt; varying vec2 vW;
void main() {
  vec2 p = vW - uGust.xy * uTime * (0.25 + uAt.y * 0.3);
  float n = texture2D(uNoise, p * 0.0045 + uAt.y * 0.37).r * 0.6 + texture2D(uNoise, p * 0.016 - uTime * 0.0012 + uAt.y).r * 0.4;
  float land = texture2D(uBed, (vW + 0.5) / ${(MAP + 1).toFixed(1)}).r * 12.75;
  float depth = smoothstep(0.0, 4.5, uAt.x - land);
  float a = smoothstep(0.36, 0.66, n + depth * 0.16 - uAt.y * 0.12) * depth * uThick;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.86, 0.9, 0.92), vec3(0.2, 0.24, 0.32), uNight), a * 0.27);
  #include <colorspace_fragment>
}`,
            transparent: true,
            depthWrite: false,
          }),
        );
      m.position.set(MAP / 2, y, MAP / 2);
      m.renderOrder = 5;
      this.group.add(m);
    }
    this.group.visible = false;
    scene.add(this.group);
  }
  /** `aim`: 0 clear, 1 thick fog. */
  update(aim: number, dt: number) {
    this.thick.value += (aim - this.thick.value) * (1 - Math.exp(-dt * 0.5));
    this.group.visible = this.thick.value > 0.02;
  }
}
