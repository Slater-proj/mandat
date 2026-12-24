/** Image: ground and water materials, foliage, then finishing (ambient occlusion, clouds, bloom, grading). */

import { MAP } from '@mandat/shared';
import * as T from 'three';
import { Kit } from './models.ts';
import { DOME, sky, skyUniforms } from './real.ts';

/** Values shared by every material. turf: current grass tint; snow: visible snow depth. */
/** Tileable noise computed once: R = sum of octaves, G = a single one. Far cheaper than per-pixel noise and no distant shimmer. */
function noiseTex() {
  const s = 512,
    d = new Uint8Array(s * s * 4),
    rnd = (x: number, y: number, k: number) => {
      const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
      return v - Math.floor(v);
    };
  const oct = (x: number, y: number, n: number) => {
    const X = (x / s) * n,
      Y = (y / s) * n,
      a = X | 0,
      b = Y | 0,
      q = (t: number) => t * t * (3 - 2 * t),
      u = q(X - a),
      v = q(Y - b),
      A = (a + 1) % n,
      B = (b + 1) % n;
    return (rnd(a, b, n) * (1 - u) + rnd(A, b, n) * u) * (1 - v) + (rnd(a, B, n) * (1 - u) + rnd(A, B, n) * u) * v;
  };
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4,
        g = oct(x, y, 32);
      d[i] = (g * 0.5 + oct(x, y, 64) * 0.27 + oct(x, y, 128) * 0.15 + oct(x, y, 256) * 0.08) * 255;
      d[i + 1] = g * 255;
      d[i + 3] = 255;
    }
  const t = new T.DataTexture(d, s, s);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
/** How far the land goes on, outside the map, before melting into the haze. */
export const BEYOND = 56;
export const uni = {
  /** Colour of the distance: the sky, as the horizon sees it. */
  air: { value: new T.Color('#a9cbe0') },
  noise: { value: noiseTex() as T.Texture },
  night: { value: 0 },
  time: { value: 0 },
  /** Phase of a walk at a natural pace: it stops with the game, and runs with it. */
  stride: { value: 0 },
  /** Direction of the wind (x, z) and its strength, 0 to 1. */
  gust: { value: new T.Vector3(1, 0, 0.2) },
  awake: { value: 0.6 },
  turf: { value: new T.Color() },
  turfK: { value: 0.6 },
  snow: { value: 0 },
  /** 1 in cold weather: coats come out. */
  cold: { value: 0 },
  /** Frozen water and soaked ground, 0 to 1. */
  ice: { value: 0 },
  wet: { value: 0 },
  /** Rise of the water during a flood, in height steps. */
  flood: { value: 0 },
  /** Part of the map replaced by a building site: x, z, x, z. */
  hole: { value: new T.Vector4(-9, -9, -9, -9) },
  /** 1 when photographed materials are seen from the map: paint keeps its colour. */
  vivid: { value: 0 },
  /** Around the player, trees are drawn with all their leaves (see scenery.ts): x, z, radius. */
  grove: { value: new T.Vector3() },
  sun: { value: new T.Vector3(0, 1, 0) },
  eye: { value: new T.Vector3(0, 1, 0) },
  sunC: { value: new T.Color() },
};
export const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
uniform sampler2D uNoise;
float vn(vec2 p) { return texture2D(uNoise, p / 32.0).g; }
float fbm(vec2 p) { return texture2D(uNoise, p / 32.0).r; }`;

/** Outside the map, land and water dissolve into the air. */
export const HAZE = `#include <colorspace_fragment>
        { vec2 o = max(abs(vW - ${(MAP / 2).toFixed(1)}) - ${(MAP / 2).toFixed(1)}, 0.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uAir, 1.0)).rgb, smoothstep(3.0, ${(BEYOND - 6).toFixed(1)}, length(o) + (fbm(vW * 0.07) - 0.5) * 14.0 * step(0.01, length(o)))); }`;
/** Neither ground nor water inside a building site: it draws its own. */
export const HOLE = 'if (vW.x > uHole.x && vW.y > uHole.y && vW.x < uHole.z && vW.y < uHole.w) discard;';
/** Grass, soil and sand: the texture gives the tint, the noise gives the substance. */
export function groundMat(map: T.Texture) {
  const m = new T.MeshLambertMaterial({ map });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNoise = uni.noise;
    s.uniforms.uTurfK = uni.turfK;
    s.uniforms.uSnow = uni.snow;
    s.uniforms.uWet = uni.wet;
    s.uniforms.uHole = uni.hole;
    s.uniforms.uAir = uni.air;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz; vUp = normal.y;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vW; varying float vUp; uniform float uTurfK, uSnow, uWet; uniform vec4 uHole; uniform vec3 uAir;${NOISE}`,
      )
      .replace('#include <colorspace_fragment>', HAZE)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${HOLE}
        float px = fwidth(vW.x) + fwidth(vW.y), near1 = 1.0 - smoothstep(0.02, 0.16, px), near2 = 1.0 - smoothstep(0.006, 0.05, px);
        float big = fbm(vW * 0.16), mid = fbm(vW * 1.3 + 11.0), fine = vn(vW * 13.0), blade = vn(vec2(vW.x * 46.0 + vW.y * 9.0, vW.y * 21.0));
        float lum = 0.80 + (big - 0.5) * 0.42 + 0.20 + (mid - 0.5) * 0.34 * near1 + (fine - 0.5) * 0.22 * near1 + (blade - 0.5) * 0.26 * near2;
        lum = mix(lum, 1.0 + (lum - 1.0) * 0.3, uSnow); diffuseColor.rgb *= lum; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.10, 1.02, 0.78), smoothstep(0.5, 0.75, fbm(vW * 0.33 + 40.0)) * 0.45 * (1.0 - uSnow));
        // Bare rock: broken faces and cracks on whatever is both steep and without grass.
        float up = vUp, warm = diffuseColor.g - diffuseColor.b;
        float rock = (1.0 - smoothstep(0.05, 0.13, warm)) * smoothstep(0.995, 0.93, up) * (1.0 - uSnow * 0.7);
        float split = abs(fbm(vW * 0.62 + 3.0) - 0.5) * 2.0, flaw = abs(fbm(vW * vec2(1.7, 1.1) + 17.0) - 0.5) * 2.0;
        diffuseColor.rgb *= mix(1.0, 0.62 + smoothstep(0.0, 0.32, split) * 0.3 + smoothstep(0.0, 0.25, flaw) * 0.22, rock);
        // Meadows, fallows and damp hollows: large patches that keep the land alive from high above.
        float dryland = smoothstep(0.46, 0.66, fbm(vW * 0.075 + 71.0)), damp = smoothstep(0.52, 0.68, fbm(vW * 0.11 + 23.0));
        float green = smoothstep(0.0, 0.08, diffuseColor.g - diffuseColor.b) * (1.0 - uSnow); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.30, 1.10, 0.92), dryland * 0.62 * green); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.88, 0.86), damp * 0.55 * green);
        // Rain darkens the soil, then stands in the hollows and mirrors the sky.
        diffuseColor.rgb *= 1.0 - uWet * 0.2; diffuseColor.rgb = mix(diffuseColor.rgb, uAir * 0.5, uWet * 0.42 * near1 * smoothstep(0.985, 0.997, up) * smoothstep(0.6, 0.68, fbm(vW * 0.9 + 5.0)) * (1.0 - uSnow));
        // Grass tufts and wild flowers, on grass and up close only.
        float herb = smoothstep(0.02, 0.09, diffuseColor.g - diffuseColor.b) * step(diffuseColor.r, diffuseColor.g * 1.05) * near1 * (1.0 - uSnow);
        for (int k = 0; k < 2; k++) { vec2 g0 = vW * (k == 0 ? 2.6 : 6.5) + float(k) * 17.0, c0 = floor(g0), o = vec2(h21(c0), h21(c0 + 31.7)) * 0.7 + 0.15; float rr = h21(c0 + 91.3), d0 = length(fract(g0) - o + (k == 0 ? (vec2(vn(vW * 9.0), vn(vW * 11.0 + 5.0)) - 0.5) * 0.5 : vec2(0.0)));
          if (k == 0) diffuseColor.rgb *= 1.0 - herb * step(0.45, rr) * (1.0 - smoothstep(0.0, 0.1 + rr * 0.22, d0)) * (0.12 + blade * 0.2);
          else diffuseColor.rgb = mix(diffuseColor.rgb, rr > 0.93 ? vec3(0.62, 0.5, 0.75) : rr > 0.86 ? vec3(0.9, 0.7, 0.15) : vec3(0.88), herb * step(0.8, rr) * smoothstep(0.52, 0.66, fbm(vW * 0.4 + 9.0)) * (1.0 - smoothstep(0.08, 0.14, d0)) * step(uTurfK, 0.7)); }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { float e = 0.05, a = fbm(vW * 2.2); vec2 g = vec2(fbm((vW + vec2(e, 0)) * 2.2) - a, fbm((vW + vec2(0, e)) * 2.2) - a) / e; normal = normalize(normal - (viewMatrix * vec4(g.x, 0.0, g.y, 0.0)).xyz * 0.10 * near1);
          float f = 0.12, b0 = fbm(vW * 0.62 + 3.0); vec2 k = vec2(fbm((vW + vec2(f, 0)) * 0.62 + 3.0) - b0, fbm((vW + vec2(0, f)) * 0.62 + 3.0) - b0) / f;
          normal = normalize(normal - (viewMatrix * vec4(k.x, 0.0, k.y, 0.0)).xyz * 1.1 * rock); }`,
      );
  };
  return m;
}

/** Water: depth read from the relief, ripples, sun glints and shore foam. `bed` = bed heights; `level` = water level on the same scale. */
export function waterMat(bed: T.Texture, level: number) {
  const m = new T.MeshLambertMaterial({ transparent: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uNoise: uni.noise,
      uTime: uni.time,
      uBed: { value: bed },
      uSun: uni.sun,
      uEye: uni.eye,
      uSunC: uni.sunC,
      uNight: uni.night,
      uFlood: uni.flood,
      uAir: uni.air,
      uIce: uni.ice,
      uHole: uni.hole,
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vW; uniform float uTime, uNight, uFlood, uIce; uniform vec4 uHole; uniform sampler2D uBed; uniform vec3 uSun, uEye, uSunC, uAir;${NOISE}
      float wave(vec2 p) { return fbm(p * 1.5 + vec2(uTime * 0.10, uTime * 0.06)) + fbm(p * 2.3 - vec2(uTime * 0.07, uTime * 0.11)); }`,
      )
      .replace(
        '#include <color_fragment>',
        `
        ${HOLE}
        float deep = clamp((${level.toFixed(3)} + uFlood - texture2D(uBed, (vW + 0.5) / ${(MAP + 1).toFixed(1)}).r * 12.75) / 2.2, 0.0, 1.0), px = fwidth(vW.x) + fwidth(vW.y), near = 1.0 - smoothstep(0.05, 0.4, px);
        float e = 0.06, a0 = wave(vW); vec2 g = vec2(wave(vW + vec2(e, 0)) - a0, wave(vW + vec2(0, e)) - a0) / e; vec3 wn = normalize(vec3(-g.x * 0.16 * near, 1.0, -g.y * 0.16 * near));
        vec3 tone = mix(vec3(0.16, 0.46, 0.46), vec3(0.018, 0.13, 0.22), smoothstep(0.0, 0.85, deep)); tone = mix(tone, vec3(0.30, 0.24, 0.15), min(0.75, uFlood * 0.7)); tone *= 0.86 + (fbm(vW * 0.22 + uTime * 0.01) - 0.5) * 0.35 + (a0 - 1.0) * 0.35 * near;
        float edge = 1.0 - smoothstep(0.0, 0.16, deep), foam = smoothstep(0.45, 0.8, edge * (0.62 + 0.38 * sin(deep * 70.0 - uTime * 1.3 + vn(vW * 2.0) * 6.0)) * (0.5 + vn(vW * 7.0 + uTime * 0.2)));
        diffuseColor = vec4(mix(tone, vec3(0.86, 0.93, 0.92), foam * 0.7), mix(0.45, 0.95, smoothstep(0.0, 0.35, deep)) + foam * 0.3);
        // Ice grows from the banks: rivers and lakes close first, the open sea hardly ever.
        float floe = fbm(vW * 0.8), ice = smoothstep(0.0, 0.16, uIce * 1.25 - deep * 0.95 + (floe - 0.5) * 0.7 - 0.08);
        float crack = smoothstep(0.035, 0.0, abs(vn(vW * 1.9 + floe * 2.0) - 0.5)) * 0.35;
        diffuseColor = mix(diffuseColor, vec4(mix(vec3(0.62, 0.77, 0.84), vec3(0.93, 0.96, 0.98), smoothstep(0.35, 0.65, floe)) - crack * 0.5, 0.97), ice);`,
      )
      .replace('#include <colorspace_fragment>', HAZE)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 hv = normalize(uSun + uEye); float sp = pow(max(dot(wn, hv), 0.0), 220.0) * 0.9 + pow(max(dot(wn, hv), 0.0), 40.0) * 0.10, fr = pow(1.0 - max(dot(wn, uEye), 0.0), 3.0);
        totalEmissiveRadiance += (uSunC * sp * near + vec3(0.36, 0.52, 0.66) * fr * 0.55) * (1.0 - uNight * 0.75) * (1.0 - ice * 0.8);`,
      );
  };
  return m;
}

/** Lumps of a crown: broad ones, then smaller ones on top of them. */
const lumps = (a: number, b: number, c: number, seed: number) =>
  1 + Math.sin(a * 40 + seed) * Math.cos(c * 37 + b * 29) * 0.09 + Math.sin(b * 71 + a * 53 + seed * 3) * 0.045;
/** Foliage ball: normals radiate from the heart of the tree, darker underneath. White takes the instance colour. */
function blob(k: Kit, x: number, y: number, z: number, r: number, heart: number, seed: number, detail = 0) {
  const g = new T.IcosahedronGeometry(r, detail),
    p = g.attributes.position;
  g.rotateY(seed * 2.1);
  g.rotateX(seed * 1.3);
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i),
      c = p.getZ(i),
      j = lumps(a, b, c, seed),
      X = x + a * j,
      Y = y + b * j * 0.92,
      Z = z + c * j;
    const nx = X * 0.7 + a,
      ny = (Y - heart) * 0.7 + b,
      nz = Z * 0.7 + c,
      L = Math.hypot(nx, ny, nz) || 1,
      s = Math.min(1, 0.5 + Math.max(0, (Y - heart + 0.2) / 0.4) * 0.5);
    k.w.push(0, 0, 0);
    k.p.push(X, Y, Z);
    k.n.push(nx / L, ny / L, nz / L);
    k.c.push(s, s, s * 0.97);
    k.g.push(0);
  }
}
export function leafy(light: boolean) {
  const k = new Kit(3).cyl(0, 0, 0, 0.034, 0.02, 0.26, '#5d4632', 5),
    B = light
      ? [
          [0, 0.38, 0, 0.19],
          [0.11, 0.3, 0.06, 0.13],
        ]
      : [
          [0, 0.41, 0, 0.17],
          [0.12, 0.32, 0.05, 0.125],
          [-0.11, 0.33, 0.07, 0.12],
          [0.01, 0.31, -0.12, 0.125],
          [-0.03, 0.29, 0.13, 0.1],
        ];
  B.forEach(([x, y, z, r], i) => {
    blob(k, x, y, z, r, 0.34, i * 1.7 + 1, light ? 0 : 1);
  });
  return k.build();
}
export function conifer(light: boolean) {
  const k = new Kit().cyl(0, 0, 0, 0.03, 0.024, 0.16, '#57422f', 5),
    n = light ? 6 : 8,
    L = light
      ? [
          [0.1, 0.21, 0.3],
          [0.3, 0.15, 0.34],
        ]
      : [
          [0.08, 0.22, 0.22],
          [0.22, 0.18, 0.22],
          [0.36, 0.135, 0.2],
          [0.49, 0.085, 0.2],
        ];
  L.forEach(([y, r, h], l) => {
    for (let i = 0; i < n; i++) {
      const P = (q: number) => {
          const a = ((q + l * 0.5) / n) * Math.PI * 2,
            R = r * (1 + (q % 2 ? 0.1 : -0.08));
          return [Math.sin(a) * R, y - (q % 2 ? 0.02 : 0), Math.cos(a) * R];
        },
        a = P(i),
        b = P(i + 1),
        t = [0, y + h, 0];
      for (const [v, s] of [
        [a, 0.55],
        [b, 0.55],
        [t, 1.05],
      ] as [number[], number][]) {
        const m = v === t ? [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2] : v,
          d = Math.hypot(m[0], m[2]) || 1;
        k.p.push(...v);
        k.n.push((m[0] / d) * 0.82, 0.57, (m[2] / d) * 0.82);
        k.c.push(s, s, s);
        k.g.push(0);
      }
      for (const v of [b, a, [0, y + 0.03, 0]]) {
        k.p.push(...v);
        k.n.push(0, -1, 0);
        k.c.push(0.35, 0.35, 0.35);
        k.g.push(0);
      }
    }
  });
  return k.build();
}
/** Street lamp: the off-white part glows at night. */
export const post = () =>
  new Kit()
    .box(0, 0, 0, 0.014, 0.3, 0.014, '#4a525a')
    .box(0.035, 0.292, 0, 0.08, 0.01, 0.014, '#4a525a')
    .box(0.066, 0.28, 0, 0.034, 0.012, 0.02, '#fff0cc', 1)
    .build();

/** Distance in front of the eye, for both kinds of camera. `uNear` is 0 for the map. */
const DEPTH =
  ' uniform float uNear; float Z(float d) { return uNear > 0.0 ? uNear * (uNear + uRange) / (uNear + uRange - d * uRange) : d * uRange; }';
const TRI = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Image finishing. Everything is screen-space: the cost does not depend on city size. */
export class Finish {
  /** Seen from the ground on a good graphics card: finer contact shadows. */
  sharp = false;
  private main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  private ao = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  private g1 = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
  private g2 = this.g1.clone();
  private scene = new T.Scene();
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  private size = new T.Vector2();
  private mk(fragmentShader: string, uniforms: Record<string, T.IUniform>) {
    return new T.ShaderMaterial({
      vertexShader: TRI,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: true,
    });
  }
  private aoM = this.mk(
    `varying vec2 vU; uniform sampler2D tDepth; uniform vec2 uRes, uSpan; uniform float uRange;${DEPTH}
    vec3 P(vec2 u) { u = (floor(u * uRes + 0.25) + 0.5) / uRes; float z = Z(texture2D(tDepth, u).r); return vec3((u - 0.5) * uSpan * (uNear > 0.0 ? z : 1.0), -z); }
    void main() {
      vec2 px = 1.0 / uRes; vec3 p = P(vU), l = p - P(vU - vec2(px.x, 0)), r = P(vU + vec2(px.x, 0)) - p, d = p - P(vU - vec2(0, px.y)), u = P(vU + vec2(0, px.y)) - p;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
      float a0 = 6.2832 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))), occ = 0.0;
      if (p.z < -60.0 && uNear > 0.0) { gl_FragColor = vec4(1.0); return; }
      vec2 S = uSpan * (uNear > 0.0 ? -p.z : 1.0); float R = clamp(0.62, S.y * 0.006, S.y * 0.09);
      for (int i = 0; i < 14; i++) { float t = (float(i) + 0.5) / 14.0, a = a0 + float(i) * 2.39996; vec3 v = P(vU + vec2(cos(a), sin(a)) * sqrt(t) * R / S) - p; float q = dot(v, v); occ += max(0.0, dot(v, n) - 0.012 * min(1.0, R * 2.0) - S.y * 0.0004) / (q + 0.02) * smoothstep(R * R * 3.0, 0.0, q) * R; }
      gl_FragColor = vec4(vec3(clamp(1.0 - occ * 0.2, 0.0, 1.0)), 1.0);
    }`,
    {
      tDepth: { value: null },
      uRes: { value: new T.Vector2() },
      uSpan: { value: new T.Vector2() },
      uRange: { value: 600 },
      uNear: { value: 0 },
    },
  );
  private hot = this.mk(
    'varying vec2 vU; uniform sampler2D tMap; uniform vec2 uPx; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) c += min(texture2D(tMap, vU + (vec2(i & 1, i >> 1) - 0.5) * uPx * 2.0).rgb, vec3(4.0)); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.55, 1.3, l), 1.0); }',
    { tMap: { value: null }, uPx: { value: new T.Vector2() } },
  );
  private blur = this.mk(
    'varying vec2 vU; uniform sampler2D tMap; uniform vec2 uDir; void main() { vec3 c = vec3(0.0); float s = 0.0; for (int i = -7; i <= 7; i++) { float w = exp(-float(i * i) / 18.0); c += texture2D(tMap, vU + uDir * float(i)).rgb * w; s += w; } gl_FragColor = vec4(c / s, 1.0); }',
    { tMap: { value: null }, uDir: { value: new T.Vector2() } },
  );
  private out = this.mk(
    `varying vec2 vU; uniform sampler2D tMap, tAO, tGlow, tDepth; uniform vec2 uPx; uniform vec3 uAir; uniform float uRange, uNight, uTime, uCloud, uFar; uniform mat4 uInv; uniform vec3 uFrom, uSun, uSunC; uniform float uSky, uClear, uVivid;${DEPTH}${NOISE}${DOME}
    void main() {
      vec3 c = texture2D(tMap, vU).rgb; float z = texture2D(tDepth, vU).r, a = 0.0, s = 0.0;
      for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec2 u = vU + (vec2(x, y) + 0.5) * uPx; float w = 1.0 / (0.05 + abs(Z(texture2D(tDepth, u).r) - Z(z))); a += texture2D(tAO, u).r * w; s += w; }
      bool sky = z > (uNear > 0.0 ? 0.999999 : 0.9999); a = sky ? 1.0 : a / s; c *= uSky > 0.5 ? mix(vec3(0.16, 0.16, 0.19), vec3(1.0), a) : mix(vec3(0.34, 0.35, 0.42), vec3(1.0), a);
      vec4 w = uInv * vec4(vU * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); w /= w.w; if (!sky && uSky < 0.5) c *= 1.0 - uCloud * smoothstep(0.50, 0.72, fbm(w.xz * 0.045 + vec2(uTime * 0.012, uTime * 0.007)));
      if (sky && uSky < 0.5) c = uAir;
      if (uSky > 0.5) {
        // A photographed sky, the disc of the sun, and the air that thickens with distance: blue away from it, golden towards it.
        vec3 ray = normalize(w.xyz - uFrom); float s0 = max(0.0, dot(ray, uSun)), open = uClear, d = Z(z);
        vec3 far = dome(normalize(vec3(ray.x, 0.05, ray.z)), 5.0);
        if (!sky) c = mix(c, far + uSunC * pow(s0, 8.0) * 0.06 * open * (1.0 - uNight), (1.0 - exp(-max(0.0, d - 2.0) * mix(0.011, 0.03, 1.0 - open))) * 0.94);
      } else if (uNear > 0.0) {
        // Standing on the ground: a real sky, and hills that dissolve into it.
        vec3 ray = normalize(w.xyz - uFrom);
        vec3 zenith = uAir * mix(vec3(0.42, 0.62, 0.92), vec3(0.35, 0.4, 0.6), uNight), dome = mix(uAir * 1.08, zenith, smoothstep(0.0, 0.55, ray.y));
        vec2 cl = ray.xz / max(0.06, ray.y + 0.08) * 2.2 + vec2(uTime * 0.01, uTime * 0.006);
        dome = mix(dome, vec3(1.0) * mix(1.0, 0.12, uNight), smoothstep(0.48, 0.75, fbm(cl)) * smoothstep(0.02, 0.22, ray.y) * (0.35 + uCloud * 2.0));
        // The sun, its glare, and the gold it leaves on the haze.
        float s0 = max(0.0, dot(ray, uSun)), low = 1.0 - smoothstep(0.0, 0.5, ray.y);
        dome += uSunC * (1.0 - uNight) * (smoothstep(0.9992, 0.9997, s0) * 6.0 + pow(s0, 350.0) * 0.5 + pow(s0, 12.0) * 0.045 + pow(s0, 3.0) * low * 0.03) * (1.0 - uCloud * 1.5);
        c = mix(c, dome, sky ? 1.0 : smoothstep(16.0, 95.0, Z(z)) * 0.9);
      }
      // Aerial perspective: from high above, the far side of the land pales.
      c = mix(c, uAir, uFar * smoothstep(0.25, 1.0, vU.y) * 0.42);
      // Moonlight has no colour: only lamps and windows keep theirs.
      float m = dot(c, vec3(0.2126, 0.7152, 0.0722)), warm = smoothstep(0.02, 0.22, c.r - c.b); c = mix(c, m * vec3(0.72, 0.95, 1.55) + vec3(0.002, 0.004, 0.012), uNight * (uSky > 0.5 ? 0.35 : 0.72) * (1.0 - warm) * (1.0 - smoothstep(0.35, 1.1, m)));
      c += texture2D(tGlow, vU).rgb * (0.10 + uNight * 0.75);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uSky > 0.5 ? 0.98 : 1.06 + uVivid * 0.1), 0.0); c *= mix(vec3(0.97, 0.99, 1.04), vec3(1.03, 1.0, 0.95), smoothstep(0.02, 0.5, l));
      vec2 q = vU - 0.5; c *= 1.0 - dot(q, q) * 0.28; gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (h21(gl_FragCoord.xy) - 0.5) / 255.0;
    }`,
    {
      tMap: { value: null },
      tAO: { value: null },
      tGlow: { value: null },
      tDepth: { value: null },
      uPx: { value: new T.Vector2() },
      uRange: { value: 600 },
      uNoise: uni.noise,
      uNight: uni.night,
      uTime: uni.time,
      uCloud: { value: 0.2 },
      uAir: uni.air,
      uSun: uni.sun,
      uSunC: uni.sunC,
      uSky: { value: 0 },
      uVivid: uni.vivid,
      uClear: sky.clear,
      ...skyUniforms,
      uFar: { value: 0 },
      uNear: { value: 0 },
      uFrom: { value: new T.Vector3() },
      uInv: { value: new T.Matrix4() },
    },
  );
  constructor(private r: T.WebGLRenderer) {
    this.main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const d = this.main.depthTexture;
    this.aoM.uniforms.tDepth.value = this.out.uniforms.tDepth.value = d;
    this.hot.uniforms.tMap.value = this.out.uniforms.tMap.value = this.main.texture;
    this.out.uniforms.tAO.value = this.ao.texture;
    this.out.uniforms.tGlow.value = this.g1.texture;
  }
  private pass(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }
  render(scene: T.Scene, cam: T.OrthographicCamera | T.PerspectiveCamera, cloud: number) {
    this.r.getDrawingBufferSize(this.size);
    const w = this.size.x,
      h = this.size.y,
      W = this.sharp ? w : Math.max(1, w >> 1),
      H = this.sharp ? h : Math.max(1, h >> 1),
      q = Math.max(1, w >> 2),
      Q = Math.max(1, h >> 2);
    if (this.main.width !== w || this.main.height !== h || this.ao.width !== W) {
      this.main.setSize(w, h);
      this.ao.setSize(W, H);
      this.g1.setSize(q, Q);
      this.g2.setSize(q, Q);
    }
    this.r.setRenderTarget(this.main);
    this.r.render(scene, cam);
    const A = this.aoM.uniforms,
      O = this.out.uniforms;
    A.uRes.value.set(w, h);
    // Seen from the sky, depth is a ruler; from the ground, it has to be unfolded.
    const flat = cam instanceof T.OrthographicCamera,
      tall = flat ? cam.top - cam.bottom : 2 * Math.tan((cam.fov * Math.PI) / 360);
    A.uSpan.value.set(flat ? cam.right - cam.left : tall * cam.aspect, tall);
    A.uNear.value = O.uNear.value = flat ? 0 : cam.near;
    O.uFrom.value.copy(cam.position);
    // From above there is no sky to see: only the air between the eye and the land.
    O.uSky.value = flat ? 0 : sky.on.value;
    A.uRange.value = O.uRange.value = cam.far - cam.near;
    O.uPx.value.set(1 / W, 1 / H);
    O.uCloud.value = cloud;
    O.uFar.value = Math.min(1, Math.max(0, (tall - 50) / 130));
    O.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    this.pass(this.aoM, this.ao);
    this.hot.uniforms.uPx.value.set(1 / w, 1 / h);
    this.pass(this.hot, this.g1);
    const B = this.blur.uniforms;
    B.tMap.value = this.g1.texture;
    B.uDir.value.set(1 / q, 0);
    this.pass(this.blur, this.g2);
    B.tMap.value = this.g2.texture;
    B.uDir.value.set(0, 1 / Q);
    this.pass(this.blur, this.g1);
    this.pass(this.out, null);
  }
}
/** Slim crown on a pale trunk: birch, and poplar once stretched. */
export function slim(light: boolean) {
  const k = new Kit(5).cyl(0, 0, 0, 0.019, 0.011, 0.34, '#e6e2d8', 5);
  if (!light) for (const y of [0.07, 0.13, 0.2]) k.box(0.006, y, 0.012, 0.018, 0.007, 0.012, '#3b3a38');
  const B = light
    ? [
        [0, 0.42, 0, 0.125],
        [0.02, 0.29, 0.01, 0.1],
      ]
    : [
        [0, 0.52, 0, 0.082],
        [0.03, 0.42, 0.02, 0.105],
        [-0.035, 0.35, -0.02, 0.1],
        [0.02, 0.27, -0.03, 0.085],
      ];
  B.forEach(([x, y, z, r], i) => {
    blob(k, x, y, z, r, 0.36, i * 2.3 + 2, light ? 0 : 1);
  });
  return k.build();
}
/** Scots pine: bare reddish trunk under a flat umbrella. */
export function pine(light: boolean) {
  const k = new Kit(7).cyl(0, 0, 0, 0.028, 0.017, 0.42, '#96603f', light ? 4 : 6);
  if (!light) k.cyl(0.03, 0.3, 0, 0.01, 0.007, 0.14, '#96603f', 4);
  const B = light
    ? [[0, 0.47, 0, 0.16]]
    : [
        [0, 0.52, 0, 0.12],
        [0.11, 0.45, 0.03, 0.095],
        [-0.1, 0.46, 0.05, 0.1],
        [0, 0.44, -0.11, 0.095],
      ];
  B.forEach(([x, y, z, r], i) => {
    blob(k, x, y, z, r, 0.42, i * 1.9 + 3, light ? 0 : 1);
  });
  return k.build();
}
/** Low thorn bush, also used for undergrowth and ruins. */
export function bush(light: boolean) {
  const k = new Kit(11),
    B = light
      ? [[0, 0.08, 0, 0.12]]
      : [
          [0, 0.09, 0, 0.1],
          [0.09, 0.06, 0.03, 0.075],
          [-0.07, 0.06, 0.06, 0.08],
          [0.01, 0.05, -0.09, 0.07],
        ];
  B.forEach(([x, y, z, r], i) => {
    blob(k, x, y, z, r, 0.05, i * 2.7 + 1, light ? 0 : 1);
  });
  return k.build();
}
/** Broadleaf in winter, or a burnt trunk: branches only. White takes the instance colour. */
export function bare(light: boolean) {
  const k = new Kit(13).cyl(0, 0, 0, 0.032, 0.012, 0.36, '#ffffff', 5),
    n = light ? 5 : 11;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      L = 0.13 + ((i * 7) % 5) * 0.018,
      g = new T.CylinderGeometry(0.003, 0.009, L, 3);
    g.translate(0, L / 2, 0);
    g.rotateX(0.75 - (i / n) * 0.35);
    g.rotateY(a);
    g.translate(0, 0.17 + (i / n) * 0.18, 0);
    k.add(g, '#ffffff');
  }
  return k.build();
}
export function rock() {
  const k = new Kit(17);
  for (const [x, z, r, s] of [
    [0, 0, 0.07, 1],
    [0.08, 0.03, 0.04, 2],
    [-0.05, 0.06, 0.03, 3],
  ]) {
    const g = new T.DodecahedronGeometry(r, 0);
    g.scale(1.2, 0.75, 1);
    g.rotateY(s);
    g.translate(x, r * 0.35, z);
    k.add(g, '#ffffff');
  }
  return k.build();
}
/** Trees seen from the sky: one low-poly crown, no trunk. Same order as the detailed shapes. */
export function specks() {
  const fir = conifer(true);
  const crowns = [
    [0.19, 1, 0.33],
    [0.12, 1.7, 0.36],
    [0.17, 0.62, 0.46],
    [0.12, 0.7, 0.08],
    [0.07, 2, 0.2],
  ].map(([r, tall, y], i) => {
    // A ball lit as one round crown: soft shade below, no facet, forty triangles.
    const g = new T.SphereGeometry(r, 6, 4).toNonIndexed(),
      p = g.attributes.position,
      k = new Kit(29);
    for (let v = 0; v < p.count; v++) {
      const [a, b, c] = [p.getX(v) / r, p.getY(v) / r, p.getZ(v) / r],
        lump = 1 + 0.12 * Math.sin(a * 5 + i * 2) * Math.cos(c * 5 + b * 3),
        s = i === 4 ? 1 : 0.62 + 0.38 * (b * 0.5 + 0.5);
      k.p.push(a * r * lump, y + b * r * tall * lump, c * r * lump);
      k.n.push(a * 0.86, b * 0.86 + 0.3, c * 0.86);
      k.c.push(s, s, s * 0.97);
      k.g.push(0);
      k.w.push(0, 0, 0);
    }
    return k.build();
  });
  return [fir, ...crowns];
}
