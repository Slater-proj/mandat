/**
 * Great falls. The river spreads over its shelf, speeds up, leaves the rock all along a curved edge and comes down as a
 * free sheet: every thread of water follows its own throw, and slides over the rock wherever the rock is in the way.
 * Below, the bowl boils, foam drifts away with the river, and the spray climbs with the wind.
 */
import { astride, type Brink, beyond, bowl, brinks, idx, inMap, lift, REACH, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { soft } from './dust.ts';
import { uni } from './look.ts';

type Ground = (x: number, z: number) => number;
const SEA = (WATER - 0.45) * 0.34,
  /** Weight of things, in cells a second, twice: a cell is fourteen metres. */
  G = 9.81 / 14,
  /** Speed of the river at the edge: four metres a second. */
  LEAP = 4 / 14,
  /** Threads of water across the fall, points on the shelf, points in the air. */
  WIDE = 44,
  CALM = 22,
  AIR = 30,
  /** How much the surface sinks as the river speeds up towards the edge. */
  DIP = 0.045,
  PUFFS = 46;
const swing = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The wall of a great fall. Seen cell by cell its edge is a staircase; the rock follows the curve the water has cut.
 * `c`: steps of height at the corners of the map, `M` of them a side.
 */
export function chisel(c: Float32Array, M: number, h: ArrayLike<number>, built: (i: number) => boolean) {
  for (const q of brinks(S.places)) {
    const R = bowl(q.r),
      far = Math.ceil(R * 2 + 3),
      edge = [Math.round(q.x - Math.cos(q.way) * 1.6), Math.round(q.y - Math.sin(q.way) * 1.6)],
      level = inMap(edge[0], edge[1]) ? h[idx(edge[0], edge[1])] : 0;
    for (let y = Math.max(2, Math.floor(q.y) - far); y <= Math.min(M - 3, q.y + far); y++)
      for (let x = Math.max(2, Math.floor(q.x) - far); x <= Math.min(M - 3, q.x + far); x++) {
        // A corner stands half a cell before the middle of its own cell.
        const off = beyond(q, x - 0.5, y - 0.5);
        if (Math.abs(off) > 1.6 || astride(q, x - 0.5, y - 0.5).out > R + 0.4) continue;
        const sum = [0, 0],
          all = [0, 0];
        let taken = false;
        for (let b = -2; b <= 1; b++)
          for (let a = -2; a <= 1; a++) {
            const i = idx(x + a, y + b);
            if (a >= -1 && a <= 0 && b >= -1 && b <= 0 && built(i)) taken = true;
            const side = beyond(q, x + a, y + b) > 0 ? 1 : 0,
              w = 1 / (0.2 + (a + 0.5) ** 2 + (b + 0.5) ** 2) ** 2;
            sum[side] += h[i] * w;
            all[side] += w;
          }
        if (taken || !all[0] || !all[1]) continue;
        const low = sum[0] / all[0],
          far = Math.abs(astride(q, x - 0.5, y - 0.5).side) - q.r,
          rock = sum[1] / all[1],
          // The river runs to the very edge between two shoulders of rock.
          top =
            far < 0.05
              ? Math.min(rock, level - 0.5 * clamp01((0.3 - far) / 0.5))
              : far < 1.6
                ? Math.max(rock, level + 0.9)
                : rock;
        // Flattened since by a mayor: nothing to carve.
        if (top - low < 1.5) continue;
        c[y * M + x] = low + (top - low) * clamp01(off / 0.95 + 0.5);
      }
  }
}
/** Level of the calm water above a fall, for whoever stands or flows there. Undefined on dry land and anywhere else. */
export function shelf(x: number, z: number, ground: Ground): number | undefined {
  for (const q of brinks(S.places)) {
    if (Math.abs(q.x - x) + Math.abs(q.y - z) > 14) continue;
    const off = beyond(q, x - 0.5, z - 0.5);
    if (off > REACH + 0.4 || astride(q, x - 0.5, z - 0.5).out > 1) continue;
    if (off <= 0) return SEA;
    const y = brim(q);
    if (ground(x, z) < y) return y;
  }
}
/** Banks people have built on push the river back: 0 on their ground, 1 a quarter of a cell away. */
function dry(x: number, z: number, built: (i: number) => boolean) {
  let near = 1;
  for (let b = Math.floor(z - 0.25); b <= Math.floor(z + 0.25); b++)
    for (let a = Math.floor(x - 0.25); a <= Math.floor(x + 0.25); a++)
      if (inMap(a, b) && built(idx(a, b)))
        near = Math.min(
          near,
          Math.hypot(x - Math.min(a + 1, Math.max(a, x)), z - Math.min(b + 1, Math.max(b, z))) / 0.25,
        );
  return near;
}
/** Level of the river just before it leaps. */
function brim(q: Brink) {
  const x = Math.round(q.x - Math.cos(q.way) * 1.6),
    y = Math.round(q.y - Math.sin(q.way) * 1.6);
  return lift(inMap(x, y) ? S.h[idx(x, y)] : WATER) + 0.07;
}

const WATERFALL = new T.ShaderMaterial({
    uniforms: { uNoise: uni.noise, uTime: uni.time, uNight: uni.night, uSnow: uni.snow },
    vertexShader: `attribute vec4 run; varying vec4 vR; varying vec2 vW;
void main() { vR = run; vW = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // x: across, in cells. y: on the shelf, how far from the edge, below zero; in the air, seconds since the edge.
    // z: depth of the water on the shelf; in the air, how much of the fall is behind, 0 to 1. w: opacity, plus 2 in the air.
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uNight, uSnow; varying vec4 vR; varying vec2 vW;
void main() {
  float dim = mix(1.0, 0.34, uNight), a;
  bool shelf = vR.w < 1.5;
  a = shelf ? min(1.0, vR.w) : min(1.0, vR.w - 2.0);
  if (a < 0.01) discard;
  vec3 deep = vec3(0.030, 0.150, 0.150), glass = vec3(0.075, 0.27, 0.25), white = vec3(0.80, 0.88, 0.90), c;
  if (shelf) {
    // The river feels the edge coming: it stretches into long bright lines.
    float near = smoothstep(-2.6, 0.0, vR.y), flow = vR.y - uTime * 0.16;
    float n = texture2D(uNoise, vec2(vR.x * 0.21, flow * 0.075)).r * 0.6 + texture2D(uNoise, vec2(vR.x * 0.55 + 0.3, flow * 0.11)).r * 0.4;
    float line = texture2D(uNoise, vec2(vR.x * 0.85 + 0.6, flow * 0.05)).g;
    float brink = smoothstep(-0.35, 0.0, vR.y);
    c = mix(deep, glass, mix(near * 0.75 + (n - 0.5) * 0.5, 0.75, brink));
    c = mix(c, white, smoothstep(0.60 - near * 0.12, 0.80, n * 0.6 + line * 0.4) * (0.25 + near * 0.55) * (1.0 - brink));
    // Shallows: the bed shows through, and a thin line of foam follows the shore.
    float shoal = vR.z + (texture2D(uNoise, vW * 0.37).r - 0.5) * 0.07;
    c = mix(vec3(0.13, 0.17, 0.12), c, smoothstep(0.01, 0.12, shoal));
    c = mix(c, white, (1.0 - smoothstep(0.02, 0.06, shoal)) * smoothstep(0.35, 0.75, n + 0.1) * 0.6);
    a *= smoothstep(-0.005, 0.045, shoal) * 0.96;
    c = mix(c, vec3(0.8, 0.9, 0.96), uSnow * 0.55);
  } else {
    // In the air, a pattern falls with the water that carries it: slow at first, then faster and faster.
    // Over the edge it is still the very water of the river.
    float t = vR.y - uTime, gone = smoothstep(0.0, 0.45, vR.y);
    float thread = texture2D(uNoise, vec2(vR.x * 0.42, t * 0.055)).r * 0.5 + texture2D(uNoise, vec2(vR.x * 1.15 + 0.4, t * 0.045)).g * 0.32 + texture2D(uNoise, vec2(vR.x * 2.9 + 0.1, t * 0.08)).r * 0.18;
    float body = smoothstep(0.30, 0.62, thread + 0.10), torn = smoothstep(0.25, 1.0, vR.z);
    c = mix(mix(deep, glass, 0.75), white, smoothstep(0.0, 0.22, vR.z) * (0.35 + body * 0.65) + body * 0.18 * gone);
    c *= mix(1.0, 0.80 + 0.28 * smoothstep(0.32, 0.72, thread), gone);
    a *= mix(0.96, 0.62 + 0.38 * body, torn);
    c = mix(c, vec3(0.74, 0.87, 0.97) * (0.75 + 0.4 * thread), uSnow * 0.6);
  }
  gl_FragColor = vec4(c * dim, a);
  #include <colorspace_fragment>
}`,
    transparent: true,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }),
  BOIL = new T.ShaderMaterial({
    uniforms: { uNoise: uni.noise, uTime: uni.time, uNight: uni.night, uSnow: uni.snow },
    vertexShader: `attribute vec4 run; varying vec4 vR;
void main() { vR = run; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // x, y: side and distance down the river. z: how far the closest thread of water strikes. w: opacity.
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uNight, uSnow; varying vec4 vR;
void main() {
  vec2 p = vec2(vR.x, vR.y - uTime * 0.09);
  float n = texture2D(uNoise, p * 0.31).r * 0.55 + texture2D(uNoise, vec2(vR.x, vR.y - uTime * 0.16) * 0.83 + 0.3).g * 0.45;
  float cell = 1.0 - abs(texture2D(uNoise, p * 0.46 + 0.17).r - 0.5) * 7.0;
  float near = exp(-vR.z * 1.15), a = smoothstep(0.62 - near * 0.62, 0.86 - near * 0.42, n) * smoothstep(0.03, 0.4, near + 0.06);
  a = max(a, clamp(cell, 0.0, 1.0) * smoothstep(0.05, 0.4, near) * 0.55) * vR.w;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.80, 0.88, 0.90) * mix(1.0, 0.34, uNight), a * 0.92);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

/** Where the spray of one fall comes from. */
interface Spray {
  q: Brink;
  /** Points where the threads of water strike: x, z. */
  hits: [number, number][];
  /** Height of the fall, in cells. */
  tall: number;
}
export class Cataracts {
  private sheet = new T.Mesh(new T.BufferGeometry(), WATERFALL);
  private boil = new T.Mesh(new T.BufferGeometry(), BOIL);
  private mist: T.InstancedMesh;
  private look: T.InstancedBufferAttribute;
  /** For the ears, the tests and the curious. */
  readonly falls: Spray[] = [];
  private m = new T.Matrix4();
  constructor(scene: T.Scene) {
    this.mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), soft('#f2f7f8', 0.34, true), PUFFS * 2);
    this.look = new T.InstancedBufferAttribute(new Float32Array(PUFFS * 8), 4);
    this.mist.geometry.setAttribute('look', this.look);
    for (const m of [this.sheet, this.boil, this.mist]) {
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }
    this.sheet.renderOrder = 3;
    this.boil.renderOrder = 2;
    this.mist.renderOrder = 6;
  }
  /** Rebuilt with the ground. `soak`: told every place where nothing takes root. `built`: a street or a plot, kept dry. */
  build(ground: Ground, soak: (x: number, z: number) => void, built: (i: number) => boolean) {
    const pos: number[] = [],
      run: number[] = [],
      ix: number[] = [],
      bp: number[] = [],
      br: number[] = [],
      bx: number[] = [];
    this.falls.length = 0;
    for (const q of brinks(S.places)) {
      const top = brim(q),
        [c, s] = [Math.cos(q.way), Math.sin(q.way)],
        R = bowl(q.r),
        X = q.x + 0.5,
        Z = q.y + 0.5;
      if (top < SEA + 1) continue;
      const hits: [number, number][] = [],
        from = pos.length / 3,
        rows = CALM + AIR + 2;
      for (let j = 0; j <= WIDE; j++) {
        const side = ((j / WIDE) * 2 - 1) * (q.r + 1.15),
          at = (out: number): [number, number] => [X + c * out - s * side, Z + s * out + c * side],
          edge = R - Math.sqrt(Math.max(0, R * R - side * side));
        // The very edge: where the rock drops away under this thread.
        let lip = edge - 0.75;
        while (lip < edge + 0.8 && Math.abs(side) < q.r + 0.4 && ground(...at(lip)) > top - 0.16) lip += 0.03;
        const [lx, lz] = at(lip),
          // It leaves square to the edge, or nearly.
          [ix0, iz0] = [X + c * R - lx, Z + s * R - lz],
          l = Math.hypot(ix0, iz0) || 1,
          [dx, dz] = [c * 0.45 + (ix0 / l) * 0.55, s * 0.45 + (iz0 / l) * 0.55],
          deep = clamp01((top - Math.min(ground(...at(edge - 1.1)), ground(...at(edge - 0.8)))) / 0.05),
          leap = LEAP * (0.86 + swing(j * 3.7 + q.x) * 0.24) * (0.75 + deep * 0.25),
          rim = clamp01((q.r + 0.1 - Math.abs(side)) / 0.28),
          drops = this.throwOf(ground, lx, top - DIP, lz, dx, dz, leap);
        for (let i = 0; i <= CALM; i++) {
          // Points closer to each other towards the edge, where the surface bends.
          const t = 1 - (1 - i / CALM) ** 1.6,
            out = -REACH - 1.2 + (lip + REACH + 1.2) * t,
            [x, z] = at(out),
            dip = Math.exp((out - lip) * 2.2) * DIP,
            // Thinner and thinner towards its banks; nothing past the two shoulders of rock.
            off = Math.abs(side) - q.r + 0.03 - clamp01((-out - 0.8) / 2) * 1.2;
          pos.push(x, top - dip, z);
          run.push(
            side,
            Math.min(-0.0001, out - lip),
            // Close to the edge it is quick and glassy, never a shore.
            top - dip - ground(x, z) + clamp01(1.2 - (lip - out)) * clamp01((q.r + 0.1 - Math.abs(side)) / 0.2) * 0.2,
            (i < 3 ? i / 3 : 1) * clamp01(-off / 0.25) * dry(x, z, built),
          );
        }
        // From the edge on it is another water: the first point is there twice.
        for (const [i, [x, y, z, t]] of drops.entries()) {
          pos.push(x, y, z);
          run.push(side, t + 0.0001, clamp01((top - y) / (top - SEA)), 2 + deep * rim);
          if (i === AIR && deep * rim > 0.4) hits.push([x, z]);
        }
        if (j)
          for (let i = 0; i + 1 < rows; i++) {
            if (i === CALM) continue;
            const a = from + (j - 1) * rows + i,
              b = a + rows;
            ix.push(a, a + 1, b, b, a + 1, b + 1);
          }
      }
      if (!hits.length) continue;
      for (let k = from * 3; k < pos.length; k += 3) if (run[(k / 3) * 4 + 3] % 2 > 0.05) soak(pos[k], pos[k + 2]);
      this.falls.push({ q, hits, tall: top - SEA });
      // Foam on the bowl, and what the river carries away.
      const N = 26,
        L = 40,
        first = bp.length / 3;
      for (let i = 0; i <= L; i++)
        for (let j = 0; j <= N; j++) {
          const out = (i / L) * (R * 2.9),
            side = ((j / N) * 2 - 1) * (R + 0.5),
            [x, z] = [X + c * out - s * side, Z + s * out + c * side],
            d = hits.reduce((v, h) => Math.min(v, Math.hypot(h[0] - x, h[1] - z)), 9);
          bp.push(x, SEA + 0.012, z);
          br.push(side, out, d, clamp01((L - i) / 9));
          if (i < L && j < N) {
            const a = first + i * (N + 1) + j,
              b = a + N + 1;
            bx.push(a, a + 1, b, b, a + 1, b + 1);
          }
        }
    }
    for (const [m, p, r, k] of [
      [this.sheet, pos, run, ix],
      [this.boil, bp, br, bx],
    ] as const) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('run', new T.Float32BufferAttribute(r, 4));
      g.setIndex(k);
      m.geometry.dispose();
      m.geometry = g;
      m.visible = k.length > 0;
    }
    this.mist.visible = this.falls.length > 0;
  }
  /**
   * The way of one thread of water from the edge to the pool: a free fall, and a slide down the rock wherever the rock
   * stands further out than the throw. `AIR + 1` points: x, y, z, and seconds since the edge.
   */
  private throwOf(ground: Ground, x: number, y: number, z: number, dx: number, dz: number, leap: number) {
    const way: [number, number, number, number][] = [[x, y, z, 0]],
      dt = 0.05;
    let [vx, vy, h] = [leap, 0, y];
    for (let t = dt; h > SEA && t < 30; t += dt) {
      vy += G * dt;
      x += dx * vx * dt;
      z += dz * vx * dt;
      h -= vy * dt;
      const rock = ground(x, z) + 0.05;
      if (h < rock) {
        // It strikes the stone: most of its weight is spent in foam, the rest runs down the slope.
        const was = way[way.length - 1][1];
        h = Math.min(was - 0.002, rock);
        vy = Math.min(vy, (was - h) / dt) * 0.98;
        vx = Math.min(0.9, vx + 0.02);
      }
      way.push([x, h, z, t]);
    }
    way[way.length - 1][1] = SEA - 0.02;
    return Array.from({ length: AIR + 1 }, (_, i) => way[Math.round((i / AIR) * (way.length - 1))]);
  }
  /** The spray: it is thrown up where the water strikes, then belongs to the wind. */
  update(x: number, z: number, zoom: number) {
    const near = this.falls.filter(({ q }) => Math.abs(q.x - x) + Math.abs(q.y - z) < zoom * 2.4 + 20).slice(0, 2);
    this.mist.visible = near.length > 0 && zoom < 90;
    if (!this.mist.visible) return;
    const t = uni.time.value,
      [wx, wz, wind] = uni.gust.value.toArray();
    let n = 0;
    for (const { q, hits, tall } of near)
      for (let i = 0; i < PUFFS; i++) {
        const life = 7 + swing(i * 3.1) * 7,
          turn = t / life + swing(i * 7.7),
          e = turn - Math.floor(turn),
          h = hits[Math.floor(swing(i * 1.9 + Math.floor(turn) * 5.3) * hits.length)],
          up = tall * (0.1 + 0.62 * swing(i * 5.9)) * (1 - (1 - e) ** 2.2),
          size = (0.5 + tall * 0.24) * (0.45 + e * 1.25),
          away = e * (0.5 + swing(i * 2.3) * 1.1);
        this.m.makeScale(size, size, size);
        this.m.setPosition(
          h[0] + Math.cos(q.way) * away + wx * wind * e * 1.6,
          SEA + 0.12 + up,
          h[1] + Math.sin(q.way) * away + wz * wind * e * 1.6,
        );
        this.mist.setMatrixAt(n, this.m);
        this.look.setXYZW(n, 1, 1, 1, Math.min(1, e * 7) * (1 - e) ** 1.4);
        n++;
      }
    this.mist.count = n;
    this.mist.instanceMatrix.needsUpdate = this.look.needsUpdate = true;
  }
  /** How loud the falls are from here, 0 to 1. `wide`: how far the ear is. */
  roar(x: number, z: number, wide: number): number {
    return this.falls.reduce(
      (v, { q, tall }) =>
        Math.max(v, Math.min(1, tall / 3) / (1 + (Math.hypot(q.x - x, q.y - z) + wide * 0.4) / 9) ** 2),
      0,
    );
  }
}
