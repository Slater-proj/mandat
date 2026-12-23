/**
 * Mountain streams: a thread of white water draped over the slopes, from the spring down to the river. Display only.
 * The course comes from the server with the names of the region; roads and roofs built since then hide it.
 */
import { idx, inMap, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { covered } from './bends.ts';
import { uni } from './look.ts';

const STEP = 0.35;
export class Streams {
  private mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  constructor(scene: T.Scene) {
    this.mesh = new T.Mesh(
      new T.BufferGeometry(),
      new T.ShaderMaterial({
        uniforms: { uNoise: uni.noise, uTime: uni.time, uNight: uni.night, uSnow: uni.snow },
        vertexShader: `attribute vec3 run; varying vec3 vR;
void main() { vR = run; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        // x: across, -1 to 1. y: distance run. z: steepness.
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uNight, uSnow; varying vec3 vR;
void main() {
  float n = texture2D(uNoise, vec2(vR.x * 0.03, vR.y * 0.045 - uTime * (0.05 + vR.z * 0.05))).r;
  float m = texture2D(uNoise, vec2(vR.x * 0.07 + 0.4, vR.y * 0.13 - uTime * 0.13)).r;
  float foam = smoothstep(0.62 - vR.z * 0.35, 0.8 - vR.z * 0.3, n * 0.6 + m * 0.4 + 0.12);
  float a = smoothstep(1.0, 0.45, abs(vR.x) + (n - 0.5) * 0.9);
  vec3 c = mix(vec3(0.10, 0.33, 0.38), vec3(0.88, 0.95, 0.96), foam) * mix(1.0, 0.35, uNight);
  // In deep winter, half of it is ice.
  c = mix(c, vec3(0.8, 0.9, 0.96) * mix(1.0, 0.4, uNight), uSnow * 0.55);
  gl_FragColor = vec4(c, a * 0.92);
  #include <colorspace_fragment>
}`,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }
  /** Rebuilt when the ground or the streets change. */
  build(ground: (x: number, z: number) => number) {
    const pos: number[] = [],
      run: number[] = [],
      ix: number[] = [];
    for (const { line } of S.places) {
      if (!line) continue;
      const pts: [number, number][] = [];
      const curve = new T.CatmullRomCurve3(
          Array.from({ length: line.length / 2 }, (_, i) => new T.Vector3(line[i * 2] + 0.5, 0, line[i * 2 + 1] + 0.5)),
        ),
        n = Math.max(2, Math.ceil(curve.getLength() / STEP));
      for (let i = 0; i <= n; i++) {
        const p = curve.getPointAt(i / n);
        pts.push([p.x, p.z]);
      }
      let was = -1;
      pts.forEach(([x, z], i) => {
        const [a, b] = pts[Math.max(0, i - 1)],
          [e, g] = pts[Math.min(n, i + 1)],
          l = Math.hypot(e - a, g - b) || 1,
          c = idx(Math.floor(x), Math.floor(z)),
          open = inMap(Math.floor(x), Math.floor(z)) && !S.road[c] && !S.at[c] && !S.rail[c] && !covered[c],
          // The first steps are a trickle; it swells with every gully it meets.
          w = 0.1 + 0.34 * Math.min(1, i / 60),
          fall = Math.min(1, Math.max(0, ground(a, b) - ground(e, g)) / l / 0.7);
        if (!open || (S.h[c] < WATER && S.h[c] < 2)) {
          was = -1;
          return;
        }
        const k = pos.length / 3;
        for (const side of [-1, 1]) {
          const X = x - ((g - b) / l) * w * side,
            Z = z + ((e - a) / l) * w * side;
          pos.push(X, ground(X, Z) + 0.035, Z);
          run.push(side, i * STEP, fall);
        }
        if (was >= 0) ix.push(was, was + 1, k, k, was + 1, k + 1);
        was = k;
      });
    }
    const q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    q.setAttribute('run', new T.Float32BufferAttribute(run, 3));
    q.setIndex(ix);
    this.mesh.material.side = T.DoubleSide;
    this.mesh.geometry.dispose();
    this.mesh.geometry = q;
  }
}
