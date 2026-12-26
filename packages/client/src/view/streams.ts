/**
 * Mountain streams: a thread of white water draped over the slopes, from the spring down to the river. Display only.
 * The course comes from the server with the names of the region; roads and roofs built since then hide it. Brooks run
 * into one another: the bed widens after every confluence.
 */
import { idx, inMap, MAP, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { covered } from './bends.ts';
import { uni } from './look.ts';

const STEP = 0.12,
  /** Points across the bed, from one bank to the other. */
  ACROSS = [-1, -0.6, -0.2, 0.2, 0.6, 1],
  SEA = (WATER - 0.45) * 0.34;
const swing = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
/** A point every cell and a half, on a smooth curve: older regions only gave one every six cells. */
function resample(line: number[]): number[] {
  const p: T.Vector3[] = [];
  for (let i = 0; i < line.length; i += 2) p.push(new T.Vector3(line[i], 0, line[i + 1]));
  if (p.length < 3) return line;
  const c = new T.CatmullRomCurve3(p, false, 'centripetal');
  return c.getSpacedPoints(Math.max(3, Math.round(c.getLength() / 1.5))).flatMap((q) => [q.x, q.z]);
}
/** One course as drawn, and where its water goes. */
interface Course {
  pts: T.Vector3[];
  seed: number;
  /** Stream it runs into, and the point of it where they meet. None: a river, a lake or the sea. */
  into?: Course;
  meet: number;
  /** Water brought by others, by point. */
  fed: Map<number, number>;
}
/** What the slopes give on the way: one measure for the spring, one more every fourteen cells. */
const seep = (points: number) => 1 + (points * STEP) / 14;
/** Water at the end of a course, tributaries included. */
export const total = (c: Pick<Course, 'pts' | 'fed'>) =>
  seep(c.pts.length - 1) + [...c.fed.values()].reduce((s, v) => s + v, 0);
/** Half the width of a bed that carries so much water. */
export const breadth = (flow: number) => Math.min(0.5, 0.055 + 0.105 * Math.sqrt(Math.max(0, flow - 0.95)));
export class Streams {
  private mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  /** Quarters of a cell with water in them. */
  private water = new Set<number>();
  /** Does water run here? Nothing takes root in it. */
  wet(x: number, z: number) {
    return this.water.has(Math.floor(z * 4) * MAP * 4 + Math.floor(x * 4));
  }
  constructor(scene: T.Scene) {
    this.mesh = new T.Mesh(
      new T.BufferGeometry(),
      new T.ShaderMaterial({
        uniforms: { uNoise: uni.noise, uTime: uni.time, uNight: uni.night, uSnow: uni.snow },
        vertexShader: `attribute vec4 run; varying vec4 vR;
void main() { vR = run; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        // x: across, -1 to 1. y: distance run. z: steepness. w: what is left of it, once in the sea.
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uNight, uSnow; varying vec4 vR;
void main() {
  float n = texture2D(uNoise, vec2(vR.x * 0.03, vR.y * 0.045 - uTime * (0.05 + vR.z * 0.05))).r;
  float m = texture2D(uNoise, vec2(vR.x * 0.07 + 0.4, vR.y * 0.13 - uTime * 0.13)).r;
  // Falling water comes apart in threads, some of them faster than others.
  float threads = smoothstep(0.3, 0.7, texture2D(uNoise, vec2(vR.x * 0.34, vR.y * 0.02 - uTime * 0.11)).g * 0.6 + texture2D(uNoise, vec2(vR.x * 0.15 + 0.3, vR.y * 0.035 - uTime * 0.07)).r * 0.4);
  float foam = smoothstep(0.62 - vR.z * 0.35, 0.8 - vR.z * 0.3, n * 0.6 + m * 0.4 + 0.12) * smoothstep(0.35, 1.0, vR.w) * (0.14 + 0.86 * smoothstep(0.05, 0.6, vR.z));
  // Water in the middle, then wet pebbles, then nothing: the bank is never a straight line.
  float e = abs(vR.x) + (texture2D(uNoise, vec2(vR.x * 0.05 + 0.7, vR.y * 0.09)).r - 0.5) * 0.7, wet = smoothstep(0.72, 0.6, e), a = smoothstep(1.02, 0.78, e) * vR.w * vR.w;
  vec3 c = mix(mix(vec3(0.028, 0.12, 0.115), vec3(0.075, 0.17, 0.13), smoothstep(0.1, 0.75, e)) * (0.8 + n * 0.5), vec3(0.72, 0.82, 0.83), foam * mix(1.0, 0.42 + threads * 0.75, vR.z)) * mix(1.0, 0.35, uNight);
  c = mix(mix(vec3(0.36, 0.32, 0.25), vec3(0.62, 0.58, 0.49), m) * mix(1.0, 0.35, uNight), c, max(wet, 1.0 - vR.w));
  // In deep winter, half of it is ice.
  c = mix(c, vec3(0.8, 0.9, 0.96) * mix(1.0, 0.4, uNight), uSnow * 0.55);
  gl_FragColor = vec4(c, a * mix(0.75, 0.94, wet));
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
    this.water.clear();
    const all: Course[] = [],
      raw: number[][] = [];
    for (const place of S.places) {
      if (!place.line) continue;
      // The server draws the oldest first: a tributary always finds the bed it ends in already there.
      const [ex, ez] = place.line.slice(-2),
        host = raw.findIndex((l) => l.some((v, k) => !(k & 1) && Math.hypot(v - ex, l[k + 1] - ez) < 0.05)),
        into = host < 0 ? undefined : all[host];
      const line = resample(place.line),
        m = line.length / 2,
        seed = line[0] * 7 + line[1] * 13,
        knots: T.Vector3[] = [];
      let turn = seed;
      // The course of the server goes from cell to cell. Water does not: it dodges every boulder, less so where it falls.
      for (let i = 0; i < m; i++) {
        const x = line[i * 2] + 0.5,
          z = line[i * 2 + 1] + 0.5,
          e = Math.min(m - 1, i + 1),
          o = Math.max(0, i - 1),
          dx = line[e * 2] - line[o * 2],
          dz = line[e * 2 + 1] - line[o * 2 + 1],
          l = Math.hypot(dx, dz) || 1,
          fall =
            Math.abs(
              ground(line[o * 2] + 0.5, line[o * 2 + 1] + 0.5) - ground(line[e * 2] + 0.5, line[e * 2 + 1] + 0.5),
            ) / l,
          flat = 1 - Math.min(1, fall / 0.45),
          ends = Math.min(1, i / 2, (m - 1 - i) / 2);
        turn += 1.1 + swing(seed + i * 3.7) * 1.2;
        const want = Math.sin(turn) * (0.22 + flat * 0.26) * ends;
        // Between here and there, water takes the lowest way.
        let s = want,
          low = 1e9;
        for (const q of [0.25, 0.6, 1, 1.35]) {
          const h = ground(x - (dz / l) * want * q, z + (dx / l) * want * q) - q * 0.02;
          if (h < low) {
            low = h;
            s = want * q;
          }
        }
        knots.push(new T.Vector3(x - (dz / l) * s, 0, z + (dx / l) * s));
      }
      let meet = 0;
      if (into) {
        // The last step goes to the water as it is drawn, not as it was planned.
        const end = knots[m - 1];
        into.pts.forEach((p, i) => {
          if (p.distanceToSquared(end) < into.pts[meet].distanceToSquared(end)) meet = i;
        });
        knots[m - 1] = into.pts[meet].clone();
      }
      // It runs on under the sea for a while, fanning out.
      const [k0, k1] = [knots[m - 2], knots[m - 1]];
      if (!into && k0 && k1) knots.push(k1.clone().addScaledVector(k1.clone().sub(k0).normalize(), 1.6));
      const curve = new T.CatmullRomCurve3(knots, false, 'centripetal'),
        n = Math.max(2, Math.ceil(curve.getLength() / STEP)),
        pts = curve.getSpacedPoints(n);
      raw.push(place.line);
      all.push({ pts, seed, into, meet, fed: new Map() });
    }
    // Downstream, every bed knows what it carries.
    for (let i = all.length - 1; i >= 0; i--) {
      const c = all[i];
      c.into?.fed.set(c.meet, (c.into.fed.get(c.meet) ?? 0) + total(c));
    }
    for (const { pts, seed, into, meet, fed } of all) {
      const n = pts.length - 1;
      let was = -1,
        out = 0,
        flow = 0,
        got = 0;
      // Where it ends in another stream, it dies away over half the width of that one.
      const lap = into ? breadth(seep(meet)) : 0;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(n, i + 1)],
          l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
          X = Math.floor(p.x),
          Y = Math.floor(p.z),
          c = idx(X, Y),
          y = ground(p.x, p.z);
        // Distance run since it met the sea or the river. Out of a pond, it is a stream again.
        if (y < SEA + 0.03) out += STEP;
        else out = Math.max(0, out - STEP * 3);
        const left = Math.min(1 - out / 1.9, into ? ((n - i) * STEP) / lap + 0.02 : 1);
        got += fed.get(i) ?? 0;
        // The bed opens little by little after a confluence.
        flow += (got - flow) * 0.06;
        if (!inMap(X, Y) || S.road[c] || S.at[c] || S.rail[c] || covered[c] || left <= 0) {
          was = -1;
          return;
        }
        const fall = Math.min(1, Math.max(0, ground(a.x, a.z) - ground(b.x, b.z)) / l / 0.7),
          // The first steps are a trickle; it swells with every brook it meets, and opens at its mouth.
          mouth = into ? 0 : Math.max(0, 1 - (Math.max(0, n - i - 1.6 / STEP) * STEP) / 2.5),
          w =
            breadth(seep(i) + flow) * (0.85 + Math.sin(i * STEP * 1.72 + seed) * 0.16) * (1 + mouth * 0.75 + out * 0.5),
          k = pos.length / 3;
        // Over a steep bank the ground bulges between two samples: the water rides on the highest one around.
        const e = 0.09 * fall,
          top = (x: number, z: number) =>
            fall < 0.15
              ? ground(x, z)
              : Math.max(ground(x, z), ground(x - e, z), ground(x + e, z), ground(x, z - e), ground(x, z + e));
        for (const side of ACROSS) {
          const x = p.x - ((b.z - a.z) / l) * w * side,
            z = p.z + ((b.x - a.x) / l) * w * side;
          for (const q of [0.5, 1]) {
            const [a, b] = [p.x + (x - p.x) * q, p.z + (z - p.z) * q];
            this.water.add(Math.floor(b * 4) * MAP * 4 + Math.floor(a * 4));
          }
          pos.push(x, Math.max(SEA + 0.008, top(x, z) + 0.03 + fall * 0.05), z);
          // It dies away before a plot or a street next to its bed.
          const o = inMap(Math.floor(x), Math.floor(z)) ? idx(Math.floor(x), Math.floor(z)) : c;
          run.push(side, i * STEP, fall, S.at[o] || S.road[o] || S.rail[o] ? 0 : Math.min(1, left * 1.3));
        }
        if (was >= 0)
          for (let o = 0; o < ACROSS.length - 1; o++)
            ix.push(was + o, was + o + 1, k + o, k + o, was + o + 1, k + o + 1);
        was = k;
      });
    }
    const q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    q.setAttribute('run', new T.Float32BufferAttribute(run, 4));
    q.setIndex(ix);
    this.mesh.material.side = T.DoubleSide;
    this.mesh.geometry.dispose();
    this.mesh.geometry = q;
  }
}
