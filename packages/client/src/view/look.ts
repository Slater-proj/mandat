/** Image: ground and water materials, foliage, then finishing (ambient occlusion, clouds, bloom, grading). */

import { DIG, isTrack, MAP, STRIPES, stumpOf, WATER } from '@mandat/shared';
import * as T from 'three';
import { clump, crown, fringe } from './foliage.ts';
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
function blankTex() {
  const t = new T.DataTexture(new Uint8Array(1), 1, 1, T.RedFormat);
  t.needsUpdate = true;
  return t;
}
function wearTex() {
  const t = new T.DataTexture(new Uint8Array(MAP * MAP * 2), MAP, MAP, T.RGFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
/**
 * Tells the materials how worn each street is, and where no plough ever goes: snow stays on those. Tracks have no tarmac
 * to wear.
 */
export function setWear(surf: Uint8Array, white: (i: number) => boolean) {
  const d = uni.wear.value.image.data as Uint8Array;
  let same = true;
  for (let i = 0; i < d.length / 2; i++) {
    const v = isTrack(surf[i]) ? 0 : Math.floor(Math.min(255, surf[i] * 2.55)),
      s = white(i) ? 255 : 0;
    if (d[i * 2] === v && d[i * 2 + 1] === s) continue;
    d[i * 2] = v;
    d[i * 2 + 1] = s;
    same = false;
  }
  if (!same) uni.wear.value.needsUpdate = true;
}
/** Red: grass mown today, green: grass left to grow, blue: earth laid bare by the axe. One point a cell. */
function groomTex() {
  const t = new T.DataTexture(new Uint8Array(MAP * MAP * 4), MAP, MAP, T.RGBAFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Tells the ground how each lawn is kept, and where trees were felled. */
export function setGroom(lawn: Uint8Array, wood: Uint8Array, tree: Uint8Array) {
  const d = uni.groom.value.image.data as Uint8Array;
  let same = true;
  for (let i = 0; i < lawn.length; i++) {
    const v = lawn[i],
      r = v && v < STRIPES ? 255 : v && v < 20 ? 90 : 0,
      g = v ? Math.min(255, Math.max(0, v - 14) * 4) : 0,
      b = tree[i] > 1 ? 0 : Math.min(255, stumpOf(wood[i]) * 5);
    if (d[i * 4] === r && d[i * 4 + 1] === g && d[i * 4 + 2] === b) continue;
    d[i * 4] = r;
    d[i * 4 + 1] = g;
    d[i * 4 + 2] = b;
    same = false;
  }
  if (!same) uni.groom.value.needsUpdate = true;
}
/** Bare earth left by the machines: one byte for each measure they took, see `DIG`. */
function dugTex() {
  const n = MAP * DIG,
    t = new T.DataTexture(new Uint8Array(n * n), n, n, T.RedFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Days before grass covers the earth again. */
const REGROWTH = 8;
/** Shows where the ground was dug or filled, and how much of it is green again on this day. */
export function setDug(digs: Map<number, number[]>, since: Map<number, number>, today: number) {
  const d = uni.dug.value.image.data as Uint8Array,
    n = MAP * DIG;
  d.fill(0);
  for (const [i, l] of digs) {
    const fresh = 1 - (today - (since.get(i) ?? today)) / REGROWTH;
    if (fresh > 0)
      l.forEach((v, k) => {
        // Ten centimetres are enough to bury the grass.
        d[(Math.floor(i / MAP) * DIG + Math.floor(k / DIG)) * n + (i % MAP) * DIG + (k % DIG)] =
          255 * fresh ** 0.5 * Math.min(1, Math.abs(v) / 1.5);
      });
  }
  uni.dug.value.needsUpdate = true;
}
/** `float dug`: how bare the earth is here, 0 to 1, with a ragged edge. Needs `vW` and `NOISE`. */
export const DUG = `float dug = texture2D(uDug, (vW * ${DIG}.0 + 0.5) / ${MAP * DIG}.0).r; if (dug > 0.02) dug = smoothstep(0.28, 0.62, dug + (fbm(vW * 5.0) - 0.5) * 0.55);`;
/** One byte a point, nothing broken. */
function floesTex() {
  const n = MAP * 6,
    t = new T.DataTexture(new Uint8Array(n * n), n, n, T.RedFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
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
  /** Share of the windows lit on average, and the hour, from which each window draws its own habits. */
  awake: { value: 0.6 },
  hour: { value: 20 },
  /** 1 at the weekend: nobody at the office, or nearly. */
  rest: { value: 0 },
  /** Leaves of the gardens: how golden, and how bare, 0 to 1. */
  gold: { value: 0 },
  /** Real balconies and frames stand on the walls in view (see relief.ts): the painted ones step back. */
  relief: { value: 0 },
  bare: { value: 0 },
  /** Crops of the farms: height, green, straw (see cladding.ts). */
  crop: { value: new T.Vector3(1, 0, 0) },
  turf: { value: new T.Color() },
  turfK: { value: 0.6 },
  snow: { value: 0 },
  /** Height the snow holds from today, and height where the last grass gives up, in cells. */
  line: { value: new T.Vector2(6, 6.6) },
  /** Colour of lying snow: bluer under the golden sun of the high settings, so that it looks white in the end. */
  white: { value: new T.Vector3(0.88, 0.92, 0.97) },
  /** 1 in cold weather: coats come out. */
  cold: { value: 0 },
  /** Frozen water and soaked ground, 0 to 1. */
  ice: { value: 0 },
  /** Channels cut in the ice by the boats, six points a cell (see ice.ts). */
  floes: { value: floesTex() },
  wet: { value: 0 },
  /** Wear of the streets, one point a cell: 0 new, 1 ruined. */
  wear: { value: wearTex() },
  /** Earth moved by the machines, see setDug. */
  dug: { value: dugTex() },
  /** Lawns and clearings, see setGroom. */
  groom: { value: groomTex() },
  /** Rise of the water during a flood, in height steps. */
  flood: { value: 0 },
  /** Part of the map replaced by a building site: x, z, x, z. */
  hole: { value: new T.Vector4(-9, -9, -9, -9) },
  /** On that site, where the streets are torn open. */
  torn: { value: blankTex() as T.Texture },
  /** Ground dug out for the slopes of tunnels, `PIT` points to a cell, above one half where nothing is drawn. */
  pit: { value: null as T.Texture | null },
  /** 1 when photographed materials are seen from the map: paint keeps its colour. */
  vivid: { value: 0 },
  /** How much of the film of the map is laid over the picture, see `out`. */
  film: { value: 0 },
  /** Around the player, trees are drawn with all their leaves (see scenery.ts): x, z, radius. */
  grove: { value: new T.Vector3() },
  sun: { value: new T.Vector3(0, 1, 0) },
  eye: { value: new T.Vector3(0, 1, 0) },
  sunC: { value: new T.Color() },
  /** The ground map, so that a lawn takes the tint of the land around it. */
  soil: { value: null as T.Texture | null },
};
export const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
uniform sampler2D uNoise;
float vn(vec2 p) { return texture2D(uNoise, p / 32.0).g; }
float fbm(vec2 p) { return texture2D(uNoise, p / 32.0).r; }`;

/**
 * Streets as they age, on the simple material: tarmac laid at different times, greyed where wheels pass, slabs with their
 * joints, paint that wears off; dark and mottled in the rain, white on the pavements in the snow.
 */
export function worn(m: T.Material) {
  m.customProgramCacheKey = () => 'worn';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      ...{ uNoise: uni.noise, uSnow: uni.snow, uWet: uni.wet, uWear: uni.wear, uHole: uni.hole, uTorn: uni.torn },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vW; uniform float uSnow, uWet; uniform vec4 uHole; uniform sampler2D uTorn;${NOISE}${WEAR}`,
      )
      .replace(
        '#include <color_fragment>',
        `${TORN}
        #include <color_fragment>
        ${LANE}
        if (diffuseColor.r < 0.0005 && diffuseColor.g > 0.3) diffuseColor.rgb = ballast(vW, diffuseColor.b, uSnow, uWet);
        else if (diffuseColor.b < 0.0005 && diffuseColor.g > 0.3) {
        vec3 q = trail(vW, diffuseColor.r, uSnow); diffuseColor.rgb = q * (1.0 - uWet * 0.4);
        } else { float lm = diffuseColor.g, tar = 1.0 - smoothstep(0.14, 0.2, lm), walk = smoothstep(0.42, 0.5, lm) * (1.0 - smoothstep(0.62, 0.7, lm)), line = smoothstep(0.68, 0.76, lm);
        float blot = fbm(vW * 0.6), fine = vn(vW * 6.0), wear = fbm(vW * 2.4 + 9.0), px = max(fwidth(vW.x), fwidth(vW.y));
        // Resurfaced stretches have a clean edge; the rest is only a shade.
        diffuseColor.rgb *= mix(1.0, (0.8 + blot * 0.38) * (0.93 + fine * 0.14) * (1.0 - 0.13 * smoothstep(0.6, 0.615, fbm(vW * 0.33 + 21.0))), tar);
        vec2 q = abs(fract(vW * 8.0) - 0.5) / 8.0; float joint = smoothstep(0.0625 - max(0.003, px), 0.0625, max(q.x, q.y)) * (1.0 - smoothstep(0.008, 0.03, px));
        diffuseColor.rgb *= mix(1.0, (0.86 + blot * 0.26) * (0.95 + 0.1 * h21(floor(vW * 8.0 + 0.5))) * (1.0 - joint * 0.2), walk);
        vec3 old = spent(vW, px); diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0 + old.x * 0.55 - old.y * 0.6), tar);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.105, 0.08) * (0.6 + fine * 0.6), tar * old.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16), line * max(smoothstep(0.62, 0.86, wear) * 0.45, smoothstep(0.25, 0.8, old.x + wear * 0.35 - 0.2)));
        float white = clamp(uSnow * (walk * 0.95 + (1.0 - walk) * (smoothstep(0.45, 0.75, vn(vW * 3.0) * 0.6 + wear * 0.4) * 0.22 + packed(vW) * (0.6 + wear * 0.3))), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.92), white);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62 + vec3(0.012, 0.018, 0.024) * smoothstep(0.5, 0.64, fbm(vW * 1.3 + 5.0)) * 3.0, uWet * (1.0 - white)); }
        ${LAID}`,
      );
  };
  return m;
}
/**
 * Age of the streets. `spent`: how grey the tarmac has turned, cracks, potholes. `trail`: a track of beaten earth, from
 * its grassy middle (0) to its ragged edges (1), with a rut on each side.
 */
export const WEAR = `
uniform sampler2D uWear;
// Broken stone under the rails: every stone has its own grey, and a dark gap around it.
float pip(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
vec3 ballast(vec2 p, float light, float snow, float wet) {
  float px = max(fwidth(p.x), fwidth(p.y)); vec2 g = p * 118.0, c = floor(g), f = fract(g); float a = 9.0, b = 9.0; vec2 own = c;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)), h = vec2(pip(c + o), pip(c + o + 17.0)); float d = length(o + 0.15 + h * 0.7 - f); if (d < a) { b = a; a = d; own = c + o; } else b = min(b, d); }
  float near = 1.0 - smoothstep(0.0025, 0.008, px), h = pip(own + 5.0), gap = smoothstep(0.02, 0.22, b - a);
  vec3 k = mix(vec3(0.20, 0.195, 0.185), vec3(0.37, 0.36, 0.345), h); k = mix(k, vec3(0.30, 0.235, 0.18), step(0.88, pip(own + 9.0)) * 0.5);
  k = mix(vec3(0.27, 0.262, 0.247), k * (0.6 + 0.46 * gap), near) * (light * 1.9) * (0.82 + 0.3 * fbm(p * 1.7));
  return mix(k * (1.0 - wet * 0.35), vec3(0.80, 0.85, 0.92), clamp(snow * (0.55 + 0.6 * vn(p * 9.0)), 0.0, 0.92));
}
// Snow packed by the wheels where nobody clears it, thinner in the ruts.
float packed(vec2 p) { return texture2D(uWear, p / ${MAP.toFixed(1)}).g * (0.45 + 0.4 * fbm(p * 1.9 + 31.0)); }
vec3 spent(vec2 p, float px) {
  float w = texture2D(uWear, p / ${MAP.toFixed(1)}).r, near = 1.0 - smoothstep(0.012, 0.05, px);
  float net = min(abs(fbm(p * 2.6 + 3.0) - 0.5), abs(vn(p * 3.7 + 11.0) - 0.5) * 0.45);
  float crack = (1.0 - smoothstep(0.002, 0.009, net)) * smoothstep(0.38, 0.75, w) * smoothstep(0.62 - w * 0.4, 0.75 - w * 0.3, fbm(p * 0.9 + 19.0) + 0.12);
  float hole = smoothstep(0.73, 0.77, vn(p * 4.4 + 5.0)) * smoothstep(0.74, 0.86, w);
  return vec3(smoothstep(0.05, 0.75, w), crack * near, hole);
}
vec3 trail(vec2 p, float e, float snow) {
  float n = fbm(p * 1.7), f = vn(p * 7.0);
  if (e + (n - 0.5) * 0.9 + (f - 0.5) * 0.3 > 0.86) discard;
  float rut = smoothstep(0.24, 0.0, abs(e - 0.5)), mid = smoothstep(0.3, 0.05, e + (f - 0.5) * 0.3) * smoothstep(0.38, 0.56, n);
  vec3 c = mix(vec3(0.255, 0.175, 0.098), vec3(0.18, 0.118, 0.065), rut * 0.75) * (0.72 + n * 0.4 + f * 0.18);
  c = mix(c, vec3(0.105, 0.15, 0.035) * (0.7 + f * 0.6), max(mid, smoothstep(0.66, 0.95, e) * 0.6) * 0.85);
  return mix(c, vec3(0.80, 0.85, 0.92), clamp(snow * (1.1 - rut * 0.7) * (0.5 + n), 0.0, 1.0));
}`;
/** Outside the map, land and water dissolve into the air. */
export const HAZE = `#include <colorspace_fragment>
        { vec2 o = max(abs(vW - ${(MAP / 2).toFixed(1)}) - ${(MAP / 2).toFixed(1)}, 0.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uAir, 1.0)).rgb, smoothstep(3.0, ${(BEYOND - 6).toFixed(1)}, length(o) + (fbm(vW * 0.07) - 0.5) * 14.0 * step(0.01, length(o)))); }`;
/** A street torn open by a machine lets the earth below show. */
export const TORN =
  'if (vW.x > uHole.x && vW.y > uHole.y && vW.x < uHole.z && vW.y < uHole.w && texture2D(uTorn, (vW - uHole.xy) / (uHole.zw - uHole.xy)).r > 0.5) discard;';
/** `road`: 1 on what wheels run on, 0 on the pavement and its kerb. Read before anything is painted over the drawing. */
export const LANE =
  'float road = diffuseColor.b < 0.0005 && diffuseColor.g > 0.3 ? 1.0 : 1.0 - smoothstep(0.17, 0.22, diffuseColor.g) * (1.0 - smoothstep(0.62, 0.74, diffuseColor.g)) * (1.0 - smoothstep(0.12, 0.35, diffuseColor.r - diffuseColor.b));';
/**
 * Tarmac being laid, on the site of a machine: black and grainy while it is hot, smooth and dark once rolled; a track
 * turned into a bed of gravel. See `LANE`.
 */
export const LAID = `if (vW.x > uHole.x && vW.y > uHole.y && vW.x < uHole.z && vW.y < uHole.w) {
  float coat = floor(texture2D(uTorn, (vW - uHole.xy) / (uHole.zw - uHole.xy)).g * 255.0 / 16.0 + 0.5), grain = vn(vW * 95.0) * 0.6 + vn(vW * 41.0) * 0.4;
  if (coat > 0.5 && coat < 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.017, 0.0155, 0.014) * (0.35 + 1.5 * grain * grain), road);
  else if (coat > 2.5 && coat < 3.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.225, 0.205, 0.17) * (0.62 + 0.6 * grain), road);
  else if (coat > 3.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.030, 0.0305, 0.032) * (0.86 + 0.24 * grain), road);
}`;
/** Neither ground nor water inside a building site: it draws its own. */
export const HOLE = 'if (vW.x > uHole.x && vW.y > uHole.y && vW.x < uHole.z && vW.y < uHole.w) discard;';
/**
 * Grass as it grows, for the open country and for the lawns of the town alike: a garden goes on into the meadow next to
 * it. `c`: tint of the ground map; `near1`, `near2`: how close the eye is.
 */
export const MEADOW = `
// Snow lies in patches: the hollows whiten first and stay white last. 1 where the ground is covered.
float drift(vec2 w, float snow) { float t = mix(0.80, 0.16, clamp(snow * 1.15, 0.0, 1.0)), n = fbm(w * 1.1 + 3.0) * 0.55 + fbm(w * 0.21 + 9.0) * 0.45; return smoothstep(t, t + 0.10, n); }
vec3 meadow(vec3 c, vec2 vW, float near1, float near2, float snow) {
  float big = fbm(vW * 0.16), mid = fbm(vW * 1.3 + 11.0), fine = vn(vW * 13.0), blade = vn(vec2(vW.x * 46.0 + vW.y * 9.0, vW.y * 21.0));
  float lum = 0.80 + (big - 0.5) * 0.42 + 0.20 + (mid - 0.5) * 0.34 * near1 + (fine - 0.5) * 0.22 * near1 + (blade - 0.5) * 0.26 * near2;
  lum = mix(lum, 1.0 + (lum - 1.0) * 0.3, snow); c *= lum;
  // Real grass is a mix of green blades, straw and earth: never one pure green, and never the same from one step to the next.
  float sod = smoothstep(0.0, 0.06, c.g - c.b) * (1.0 - snow), grey = dot(c, vec3(0.30, 0.59, 0.11));
  c = mix(c, mix(vec3(grey), c, 0.72) * vec3(1.05, 0.97, 1.0), sod);
  c = mix(c, vec3(1.22, 1.0, 0.70) * grey, sod * smoothstep(0.54, 0.74, mid) * 0.34);
  c = mix(c, c * vec3(0.80, 0.95, 0.80), sod * smoothstep(0.54, 0.70, fbm(vW * 0.52 + 87.0)) * 0.6);
  return mix(c, c * vec3(1.10, 1.02, 0.78), smoothstep(0.5, 0.75, fbm(vW * 0.33 + 40.0)) * 0.45 * (1.0 - snow));
}
// Meadows, fallows and damp hollows: large patches that keep the land alive from high above.
vec3 patches(vec3 c, vec2 vW, float snow) {
  float dryland = smoothstep(0.46, 0.66, fbm(vW * 0.075 + 71.0)), damp = smoothstep(0.52, 0.68, fbm(vW * 0.11 + 23.0)), green = smoothstep(0.0, 0.08, c.g - c.b) * (1.0 - snow);
  c = mix(c, c * vec3(1.30, 1.10, 0.92), dryland * 0.62 * green);
  return mix(c, c * vec3(0.72, 0.88, 0.86), damp * 0.55 * green);
}`;
/**
 * High mountains, decided point by point: `x` bare rock, `y` lasting snow, `z` shade of the cracks. Snow lies by
 * altitude, lower on the shaded side and down the gullies, and never holds on a wall. `n`: normal of the ground.
 */
export const HEIGHTS = `
uniform vec2 uLine;
float ribs(vec2 p) { return 1.0 - abs(fbm(p) - 0.5) * 2.6; }
float cliffs(vec2 w, float h) { return ribs(w * 0.42 + h * 0.10) * 0.6 + ribs(w * 1.15 - h * 0.22 + 7.0) * 0.4; }
vec3 heights(vec2 w, float h, vec3 n) {
  float wide = fbm(w * 0.24 + 5.0) - 0.5, mid = fbm(w * 0.9 + 21.0) - 0.5, fine = fbm(w * 3.1 + 3.0) - 0.5, crack = cliffs(w, h);
  float alt = h + wide * 2.4 + mid * 1.5 + fine * 0.7, wall = smoothstep(0.92, 0.77, n.y + mid * 0.24 + fine * 0.14 + (crack - 0.6) * 0.14);
  // Low down, only a sheer face is bare: a cliff over the sea, a cutting. Grass holds on any other slope.
  float sheer = smoothstep(0.76, 0.64, n.y + mid * 0.10 + fine * 0.10 + (crack - 0.6) * 0.10);
  float rock = max(max(wall * smoothstep(3.0, 4.6, alt), sheer), smoothstep(uLine.y - 0.5, uLine.y + 1.3, alt + (crack - 0.6) * 1.4));
  float lie = smoothstep(uLine.x, uLine.x + 1.25, alt - n.z * 0.9 - (crack - 0.6) * 1.1), high = clamp((h - uLine.x - 2.0) * 0.06, 0.0, 0.34), hold = smoothstep(0.70 - high, 0.86 - high, n.y + wide * 0.12 + mid * 0.16 + fine * 0.10 - (crack - 0.6) * 0.26);
  return vec3(rock, lie * hold, smoothstep(0.15, 0.75, crack));
}
// Beds of stone, tilted by the folding: pale and dark in turn.
vec3 strata(vec2 w, float h, float shade) {
  float bed = fbm(vec2(h * 0.8 + w.x * 0.16 + w.y * 0.09 + fbm(w * 0.21 + 13.0) * 2.2, fbm(w * 0.3) * 1.6)); vec3 c = mix(vec3(0.160, 0.158, 0.160), vec3(0.290, 0.282, 0.272), smoothstep(0.32, 0.68, bed));
  return mix(c, vec3(0.255, 0.225, 0.190), smoothstep(0.55, 0.72, fbm(w * 0.35 + 60.0)) * 0.4) * (0.52 + shade * 0.62);
}`;
/** Points of `uni.pit` along the side of a cell. */
export const PIT = 8;
/** No ground above the slopes of tunnels and the beds of streams. Both grounds, plain and photographed, need it. */
export const OPEN = `{ vec2 q = vW * ${PIT}.0 / vec2(textureSize(uPit, 0)); if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0 && texture2D(uPit, q).r > 0.5) discard; }`;
/** Height of still water, see SEA in life.ts. */
const SHORE = (WATER - 0.45) * 0.34;
/** Grass, soil and sand: the texture gives the tint, the noise gives the substance. */
export function groundMat(map: T.Texture) {
  const m = new T.MeshLambertMaterial({ map });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNoise = uni.noise;
    s.uniforms.uTurfK = uni.turfK;
    s.uniforms.uSnow = uni.snow;
    s.uniforms.uWet = uni.wet;
    s.uniforms.uHole = uni.hole;
    s.uniforms.uPit = uni.pit;
    s.uniforms.uGroom = uni.groom;
    s.uniforms.uDug = uni.dug;
    s.uniforms.uAir = uni.air;
    s.uniforms.uLine = uni.line;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW; varying float vUp, vH; varying vec3 vN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvW = position.xz; vUp = normal.y; vH = position.y; vN = normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vW; varying float vUp, vH; varying vec3 vN; uniform float uTurfK, uSnow, uWet; uniform vec4 uHole; uniform vec3 uAir; uniform sampler2D uPit, uGroom, uDug;${NOISE}${MEADOW}${HEIGHTS}`,
      )
      .replace('#include <colorspace_fragment>', HAZE)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${HOLE}
        ${OPEN}
        float px = fwidth(vW.x) + fwidth(vW.y), near1 = 1.0 - smoothstep(0.02, 0.16, px), near2 = 1.0 - smoothstep(0.006, 0.05, px);
        float blade = vn(vec2(vW.x * 46.0 + vW.y * 9.0, vW.y * 21.0)); vec4 groom = texture2D(uGroom, (vW + (vec2(fbm(vW * 1.1), fbm(vW * 1.1 + 13.0)) - 0.5) * 0.9) / ${MAP.toFixed(1)});
        diffuseColor.rgb = meadow(diffuseColor.rgb, vW, near1, near2, uSnow);
        // Lawns: bands where the mower went up and down, straw and flowers where it never goes. Clearings: litter and torn earth.
        { float turf = smoothstep(0.0, 0.05, diffuseColor.g - diffuseColor.b), up = smoothstep(0.012, 0.045, abs(fract(vW.x * 2.5 + (fbm(vW * 0.5) - 0.5) * 0.05) - 0.5)) * sign(fract(vW.x * 2.5) - 0.5);
        diffuseColor.rgb *= 1.0 + groom.r * turf * (0.04 + up * 0.13 * (1.0 - smoothstep(0.08, 0.3, px)));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.06, 0.80) * (0.82 + 0.4 * vn(vW * 5.0)), groom.g * turf * 0.8);
        float torn = clamp(groom.b * 1.25 - 0.25 + (fbm(vW * 1.6 + 7.0) - 0.5) * 0.9, 0.0, 1.0) * step(0.02, groom.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.155, 0.095, 0.05), vec3(0.30, 0.21, 0.115), vn(vW * 9.0)) * (0.7 + 0.6 * fbm(vW * 3.1)), torn * 0.82);
        ${DUG}
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.13, 0.078, 0.04), vec3(0.25, 0.165, 0.088), vn(vW * 13.0)) * (0.75 + 0.5 * fbm(vW * 4.0)), dug * 0.95); }
        // Bare rock: broken faces and cracks on whatever is both steep and without grass.
        float up = vUp, warm = diffuseColor.g - diffuseColor.b;
        float rock = (1.0 - smoothstep(0.05, 0.13, warm)) * smoothstep(0.995, 0.93, up) * (1.0 - uSnow * 0.7);
        float split = abs(fbm(vW * 0.62 + 3.0) - 0.5) * 2.0, flaw = abs(fbm(vW * vec2(1.7, 1.1) + 17.0) - 0.5) * 2.0;
        diffuseColor.rgb *= mix(1.0, 0.62 + smoothstep(0.0, 0.32, split) * 0.3 + smoothstep(0.0, 0.25, flaw) * 0.22, rock);
        diffuseColor.rgb = patches(diffuseColor.rgb, vW, uSnow); float white = drift(vW, uSnow) * smoothstep(0.55, 0.85, up); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.96) * (0.92 + fbm(vW * 0.6) * 0.14), white);
        vec3 high = vH > 2.2 || (vH > 0.6 && vN.y < 0.86) ? heights(vW, vH, normalize(vN)) : vec3(0.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, strata(vW, vH, high.z) * 1.25, high.x * (1.0 - white)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.95), high.y); white = max(white, high.y); rock = max(rock, high.x) * (1.0 - high.y * 0.75);
        // The edge of the water: sand darkened by the last wave.
        diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.13, 0.02, vH - ${SHORE.toFixed(3)} + (fbm(vW * 1.4) - 0.5) * 0.10) * (1.0 - uSnow);
        // Rain darkens the soil, then stands in the hollows and mirrors the sky.
        diffuseColor.rgb *= 1.0 - uWet * 0.2; diffuseColor.rgb = mix(diffuseColor.rgb, uAir * 0.5, uWet * 0.42 * near1 * smoothstep(0.985, 0.997, up) * smoothstep(0.6, 0.68, fbm(vW * 0.9 + 5.0)) * (1.0 - uSnow));
        // Grass tufts and wild flowers, on grass and up close only.
        float herb = smoothstep(0.02, 0.09, diffuseColor.g - diffuseColor.b) * step(diffuseColor.r, diffuseColor.g * 1.05) * near1 * (1.0 - white);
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

/**
 * The banks of a stream are the ground itself, cut: same grass, same rock, same snow, no edge where they begin. Only the
 * foot is bare and wet. `bank`: 0 at the water, 1 where the grass starts, 2 where the plain ground takes over; opacity.
 */
export function banked<M extends T.Material>(m: M): M {
  const draw = m.onBeforeCompile,
    key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `banked-${key}`;
  m.transparent = m.polygonOffset = true;
  m.polygonOffsetFactor = m.polygonOffsetUnits = -2;
  m.side = T.DoubleSide;
  // Earth has nothing to show through itself: one pass is enough.
  m.forceSinglePass = true;
  m.onBeforeCompile = (s, r) => {
    draw.call(m, s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 bank; varying vec2 vBank;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBank = bank;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vBank;')
      .replace(OPEN, '')
      .replace(
        '#include <alphamap_fragment>',
        `{ float g = fbm(vW * 5.3 + vH * 3.1), h = fbm(vW * 1.9 + 31.0), t = vBank.x + (g - 0.5) * 0.45 + (h - 0.5) * 0.7;
        vec3 soil = mix(mix(vec3(0.115, 0.088, 0.058), vec3(0.215, 0.172, 0.118), g), vec3(0.125, 0.122, 0.118) * (0.6 + 0.9 * g), clamp(high.x + smoothstep(5.0, 7.0, vH), 0.0, 1.0));
        diffuseColor.rgb = mix(soil, diffuseColor.rgb, smoothstep(0.22, 0.72, t)) * mix(0.55, 1.0, smoothstep(0.0, 0.32, t));
        diffuseColor.a = vBank.y * (1.0 - smoothstep(1.0, 1.9, vBank.x + (g - 0.5) * 0.4 * step(1.0, vBank.x))); }`,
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
      uFloes: uni.floes,
      uHole: uni.hole,
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vW; uniform float uTime, uNight, uFlood, uIce; uniform vec4 uHole; uniform sampler2D uBed, uFloes; uniform vec3 uSun, uEye, uSunC, uAir;${NOISE}
      float wave(vec2 p) { return fbm(p * 1.5 + vec2(uTime * 0.10, uTime * 0.06)) + fbm(p * 2.3 - vec2(uTime * 0.07, uTime * 0.11)); }`,
      )
      .replace(
        '#include <color_fragment>',
        `
        ${HOLE}
        float deep = clamp((${level.toFixed(3)} + uFlood - texture2D(uBed, (vW + 0.5) / ${(MAP + 1).toFixed(1)}).r * 12.75) / 2.2, 0.0, 1.0), px = fwidth(vW.x) + fwidth(vW.y), near = 1.0 - smoothstep(0.05, 0.4, px);
        float e = 0.06, a0 = wave(vW); vec2 g = vec2(wave(vW + vec2(e, 0)) - a0, wave(vW + vec2(0, e)) - a0) / e; vec3 wn = normalize(vec3(-g.x * 0.16 * near, 1.0, -g.y * 0.16 * near));
        vec3 tone = mix(vec3(0.16, 0.46, 0.46), vec3(0.018, 0.13, 0.22), smoothstep(0.0, 0.85, deep)); tone = mix(tone, vec3(0.30, 0.24, 0.15), min(0.75, uFlood * 0.7)); tone *= 0.86 + (fbm(vW * 0.22 + uTime * 0.01) - 0.5) * 0.35 + (a0 - 1.0) * 0.35 * near;
        // The sheet of water thins out to nothing: its outline is the one of the relief, not of the grid.
        float veil = smoothstep(0.004, 0.07, deep), edge = smoothstep(0.0, 0.035, deep) * (1.0 - smoothstep(0.05, 0.17, deep)), foam = smoothstep(0.45, 0.8, edge * (0.62 + 0.38 * sin(deep * 70.0 - uTime * 1.3 + vn(vW * 2.0) * 6.0)) * (0.5 + vn(vW * 7.0 + uTime * 0.2)));
        diffuseColor = vec4(mix(tone, vec3(0.86, 0.93, 0.92), foam * 0.6), (mix(0.34, 0.95, smoothstep(0.0, 0.35, deep)) + foam * 0.3) * veil);
        // Ice grows from the banks: rivers and lakes close first, the open sea hardly ever.
        float floe = fbm(vW * 0.8), ice = smoothstep(0.0, 0.16, uIce * 1.25 - deep * 0.95 + (floe - 0.5) * 0.7 - 0.08) * smoothstep(0.0, 0.08, uIce);
        float crack = smoothstep(0.035, 0.0, abs(vn(vW * 1.9 + floe * 2.0) - 0.5)) * 0.35;
        // A channel: black water in the middle, brash on both sides, long cracks beyond.
        float cut = texture2D(uFloes, vW / ${MAP.toFixed(1)}).r * ice, brash = smoothstep(0.42, 0.50, vn(vW * 15.0 + vec2(vn(vW * 6.0) * 3.0)) + (0.75 - cut) * 0.5);
        ice *= 1.0 - smoothstep(0.12, 0.30, cut + (vn(vW * 5.0) - 0.5) * 0.12) * (1.0 - brash * 0.92); crack += smoothstep(0.02, 0.12, cut) * smoothstep(0.05, 0.0, abs(vn(vW * 6.5 + 3.0) - 0.5)) * 0.5;
        diffuseColor = mix(diffuseColor, vec4(mix(vec3(0.50, 0.70, 0.82), vec3(0.76, 0.86, 0.97), smoothstep(0.35, 0.65, floe)) - crack * 0.5, 0.97), ice);`,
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

/** Trunk of a tree: roots that spread at its foot, a slight sway on the way up, no edges. */
function bole(k: Kit, foot: number, top: number, h: number, c: string, light: boolean) {
  if (light) return k.cyl(0, 0, 0, foot, top, h, c, 4);
  const M = 9,
    N = 4,
    p: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      flare = Math.max(0, 1 - t * 4.5),
      sway = Math.sin(t * Math.PI * 1.3) * foot * 0.22;
    for (let j = 0; j <= M; j++) {
      const a = ((j % M) / M) * Math.PI * 2,
        r =
          (foot * 0.82 + (top - foot * 0.82) * t) * (1 + Math.sin(a * 3 + t) * 0.06) +
          flare * flare * foot * (0.45 + 0.3 * Math.sin(a * 4 + foot * 90));
      p.push(Math.sin(a) * r + sway, t * h, Math.cos(a) * r + sway * 0.5);
      if (i && j) {
        const o = i * (M + 1) + j;
        ix.push(o - M - 2, o - M - 1, o - 1, o - 1, o - M - 1, o);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  g.userData.round = true;
  return k.add(g, c);
}
export function leafy(light: boolean) {
  const k = bole(new Kit(3), 0.034, 0.02, 0.26, '#5d4632', light);
  if (light) return crown(k, 0.02, 0.36, 0, 0.19, 0.18, 3, 1).build();
  // Two boughs show under the crown.
  for (const [a, l] of [
    [0.6, 0.13],
    [3.4, 0.11],
  ]) {
    const g = new T.CylinderGeometry(0.007, 0.013, l, 4);
    g.translate(0, l / 2, 0);
    g.rotateX(0.8);
    g.rotateY(a);
    g.translate(0, 0.16, 0);
    k.add(g, '#5d4632');
  }
  crown(k, 0.01, 0.37, 0.01, 0.185, 0.175, 15, 1.7);
  return fringe(k, 0.01, 0.37, 0.01, 0.19, 0.18, 44, 0.05).build();
}
/** A leaning bough from the trunk, `at` high, to a place of the crown. */
function bough(k: Kit, at: number, x: number, y: number, z: number, r: number, c: string) {
  const d = new T.Vector3(x, y - at, z),
    g = new T.CylinderGeometry(r * 0.5, r, d.length(), 6);
  g.userData.round = true;
  g.translate(0, d.length() / 2, 0);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
  g.translate(0, at, 0);
  k.add(g, c);
}
/** Masses of an oak: several crowns on spread boughs, with daylight between them. x, y, z, half width, half height. */
const BOUGHS = [
  [0.02, 0.43, 0, 0.13, 0.105],
  [0.17, 0.33, 0.05, 0.105, 0.075],
  [-0.15, 0.35, 0.08, 0.11, 0.08],
  [0.04, 0.32, -0.17, 0.105, 0.075],
  [-0.05, 0.29, 0.18, 0.09, 0.062],
];
/** Oak, chestnut: a short thick trunk and a crown wider than it is tall. */
export function oak(light: boolean) {
  const k = bole(new Kit(19), 0.05, 0.03, 0.2, '#5a4430', light);
  if (light) {
    for (const [x, y, z, w, h] of BOUGHS.slice(0, 4)) crown(k, x, y, z, w * 1.15, h * 1.15, 0, x * 9);
    return k.build();
  }
  for (const [i, [x, y, z, w, h]] of BOUGHS.entries()) {
    bough(k, 0.15, x * 0.9, y - h * 0.5, z * 0.9, 0.015, '#5a4430');
    crown(k, x, y, z, w, h, 5, i * 1.9 + 1);
    fringe(k, x, y, z, w, h, 16, 0.045, 0.2, i + 1);
  }
  return k.build();
}
/** Weeping willow: a low dome from which curtains of thin branches hang nearly to the ground. */
export function willow(light: boolean) {
  const k = bole(new Kit(23), 0.04, 0.024, 0.28, '#6b5a44', light);
  crown(k, 0, 0.4, 0, 0.15, 0.1, light ? 0 : 9, 2.7);
  const n = light ? 14 : 38;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996,
      r = light ? 0.13 + 0.04 * ((i * 0.618) % 1) : 0.1 + 0.09 * ((i * 0.618) % 1),
      [s, c] = [Math.sin(a), Math.cos(a)],
      w = light ? 0.05 : 0.026 + 0.014 * ((i * 0.37) % 1),
      // Each curtain springs from the heart of the crown: started at its rim, together they would make a bowl.
      top = 0.485 - r * 0.25,
      low = 0.07 + 0.13 * ((i * 0.713) % 1);
    // Three widths down each curtain: it bulges out, then falls straight.
    const at = (y: number, o: number, side: number) => [s * o + c * w * side, y, c * o - s * w * side],
      mid = low + (top - low) * 0.62,
      strip = [
        [at(top, r * 0.42, -0.5), at(top, r * 0.42, 0.5), at(mid, r * 1.18, 1), at(mid, r * 1.18, -1)],
        [at(mid, r * 1.18, -1), at(mid, r * 1.18, 1), at(low, r * 1.2, 0.15), at(low, r * 1.2, -0.15)],
      ];
    for (const [A, B, C, D] of strip)
      for (const v of [A, B, C, A, C, D, B, A, C, C, A, D]) {
        const f = 0.58 + 0.42 * Math.max(0, (v[1] - 0.05) / 0.4);
        k.p.push(...v);
        k.n.push(s * 0.8, 0.6, c * 0.8);
        k.c.push(f, f, f * 0.94);
        k.g.push(-10);
        k.w.push(0, 0, 0);
      }
  }
  return k.build();
}
/** Lombardy poplar: a flame of upright branches from the ground up. */
export function column(light: boolean) {
  const k = bole(new Kit(31), 0.026, 0.012, 0.3, '#77695a', light);
  if (light) return crown(k, 0, 0.36, 0, 0.09, 0.28, 0, 1.3).build();
  for (const [y, w, h] of [
    [0.2, 0.08, 0.12],
    [0.33, 0.088, 0.14],
    [0.46, 0.07, 0.13],
    [0.57, 0.042, 0.11],
  ]) {
    crown(k, Math.sin(y * 31) * 0.012, y, Math.cos(y * 23) * 0.012, w, h, 4, y * 9);
    fringe(k, 0, y, 0, w, h, 12, 0.05, -0.75, y * 7);
  }
  return k.build();
}
/** Spruce: whorls of drooping branches, shorter and shorter up to the leader, around a dark heart. */
export function conifer(light: boolean) {
  const k = bole(new Kit(), 0.03, 0.02, 0.16, '#57422f', light),
    tri = (l: number[][], n: number[], f: number[]) => {
      l.forEach((v, i) => {
        k.p.push(...v);
        k.n.push(...n);
        k.c.push(f[i], f[i], f[i] * 0.97);
        k.g.push(-10);
        k.w.push(0, 0, 0);
      });
    },
    whorls = light ? 5 : 9,
    each = light ? 7 : 9;
  // Between the branches the eye meets shade, never the other side of the wood.
  for (let i = 0; i < 6; i++) {
    const [a, b] = [i, i + 1].map((q) => (q / 6) * Math.PI * 2),
      foot = (r: number) => [Math.sin(r) * 0.125, 0.1, Math.cos(r) * 0.125];
    tri(
      [foot(a), foot(b), [0, 0.6, 0]],
      [Math.sin((a + b) / 2) * 0.9, 0.4, Math.cos((a + b) / 2) * 0.9],
      [0.34, 0.34, 0.42],
    );
  }
  for (let l = 0; l < whorls; l++) {
    const f = l / (whorls - 1),
      y = 0.13 + f * 0.47,
      n = Math.max(4, Math.round(each * (1 - f * 0.5)));
    for (let i = 0; i < n; i++) {
      const a = ((i + (l % 2) * 0.5) / n) * Math.PI * 2 + Math.sin(l * 5 + i * 3) * 0.12,
        r = (0.205 * (1 - f) ** 0.85 + 0.026) * (0.86 + 0.26 * Math.abs(Math.sin(i * 2.7 + l * 1.9))),
        w = r * (light ? 0.62 : 0.48) + 0.008,
        [s, c] = [Math.sin(a), Math.cos(a)],
        up = 0.035 + r * 0.34,
        root = [s * r * 0.08, y + up, c * r * 0.08],
        tip = [s * r, y - r * 0.16, c * r],
        L = [s * r * 0.62 + c * w * 0.5, y + up * 0.12, c * r * 0.62 - s * w * 0.5],
        R = [s * r * 0.62 - c * w * 0.5, y + up * 0.12, c * r * 0.62 + s * w * 0.5],
        g = 0.72 + f * 0.24 + Math.sin(i * 7.3 + l) * 0.07;
      tri([root, tip, L], [s * 0.6 + c * 0.35, 0.7, c * 0.6 - s * 0.35], [g * 0.62, g * 1.12, g]);
      tri([root, R, tip], [s * 0.6 - c * 0.35, 0.7, c * 0.6 + s * 0.35], [g * 0.62, g * 0.94, g * 1.12]);
    }
  }
  // The leader.
  for (let i = 0; i < 3; i++) {
    const [a, b] = [i, i + 1].map((q) => (q / 3) * Math.PI * 2),
      foot = (r: number) => [Math.sin(r) * 0.02, 0.6, Math.cos(r) * 0.02];
    tri([foot(a), foot(b), [0, 0.71, 0]], [Math.sin((a + b) / 2), 0.4, Math.cos((a + b) / 2)], [0.8, 0.8, 1]);
  }
  return k.build();
}
/** Street lamp: the off-white part glows at night. */
export const post = () => {
  const k = new Kit()
    .cyl(0, 0, 0, 0.0095, 0.0085, 0.032, '#3f474e', 10)
    .cyl(0, 0.032, 0, 0.0062, 0.0042, 0.236, '#4a525a', 8);
  // The arm rises in a curve, then carries a flat head with rounded ends.
  let [x, y] = [0, 0.266];
  for (let i = 1; i < 7; i++) {
    const a = (i / 6) * 1.45,
      X = 0.052 * (1 - Math.cos(a)),
      Y = 0.266 + 0.034 * Math.sin(a),
      long = Math.hypot(X - x, Y - y) + 0.002,
      g = new T.CylinderGeometry(0.0034, 0.0038, long, 7);
    g.rotateZ(-Math.atan2(X - x, Y - y));
    k.add(g.translate((X + x) / 2, (Y + y) / 2, 0), '#4a525a');
    [x, y] = [X, Y];
  }
  const shell = new T.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  return k
    .add(shell.scale(0.026, 0.0075, 0.0105).translate(x + 0.018, y - 0.004, 0), '#59626a')
    .add(
      new T.CylinderGeometry(1, 0.86, 1, 14).scale(0.0215, 0.003, 0.0082).translate(x + 0.019, y - 0.0055, 0),
      '#fff0cc',
      1,
    )
    .build();
};

/** Distance in front of the eye, for both kinds of camera. `uNear` is 0 for the map. */
const DEPTH =
  ' uniform float uNear; float Z(float d) { return uNear > 0.0 ? uNear * (uNear + uRange) / (uNear + uRange - d * uRange) : d * uRange; }';
const TRI = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Image finishing. Everything is screen-space: the cost does not depend on city size. */
export class Finish {
  /** Seen from the ground on a good graphics card: finer contact shadows. */
  sharp = false;
  readonly main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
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
    'varying vec2 vU; uniform sampler2D tMap; uniform vec2 uPx; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 q = texture2D(tMap, vU + (vec2(i & 1, i >> 1) - 0.5) * uPx * 2.0).rgb; if (!any(isnan(q))) c += clamp(q, 0.0, 4.0); } c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.55, 1.3, l), 1.0); }',
    { tMap: { value: null }, uPx: { value: new T.Vector2() } },
  );
  private blur = this.mk(
    'varying vec2 vU; uniform sampler2D tMap; uniform vec2 uDir; void main() { vec3 c = vec3(0.0); float s = 0.0; for (int i = -7; i <= 7; i++) { float w = exp(-float(i * i) / 18.0); c += texture2D(tMap, vU + uDir * float(i)).rgb * w; s += w; } gl_FragColor = vec4(c / s, 1.0); }',
    { tMap: { value: null }, uDir: { value: new T.Vector2() } },
  );
  private out = this.mk(
    `varying vec2 vU; uniform sampler2D tMap, tAO, tGlow, tDepth; uniform vec2 uPx; uniform vec3 uAir; uniform float uRange, uNight, uTime, uCloud, uFar; uniform mat4 uInv; uniform vec3 uFrom, uSun, uSunC; uniform float uSky, uClear, uVivid, uFilm;${DEPTH}${NOISE}${DOME}
    void main() {
      vec3 c = texture2D(tMap, vU).rgb; if (any(isnan(c))) c = vec3(0.02); float z = texture2D(tDepth, vU).r, a = 0.0, s = 0.0;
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
      float m = dot(c, vec3(0.2126, 0.7152, 0.0722)), warm = smoothstep(0.02, 0.22, c.r - c.b) * smoothstep(0.10, 0.34, m); c = mix(c, m * vec3(0.78, 0.95, 1.36) + vec3(0.002, 0.004, 0.010), uNight * (uSky > 0.5 ? 0.35 : 0.5) * (1.0 - warm) * (1.0 - smoothstep(0.35, 1.1, m)));
      c += texture2D(tGlow, vU).rgb * (0.10 + uNight * 0.75);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, uSky > 0.5 ? 0.98 : 1.06 - uVivid * 0.04), 0.0); c *= mix(vec3(0.97, 0.99, 1.04), vec3(1.03, 1.0, 0.95), smoothstep(0.02, 0.5, l));
      // The film of the map, in daylight: grass and leaves of a real country (olive, never lime), shadows that go deep and
      // blue, lights that go gold.
      float film = uFilm * (1.0 - uNight); l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float leafy = smoothstep(0.0, 0.35, (c.g - max(c.r, c.b)) / max(0.02, c.g)) + smoothstep(0.25, 0.7, (c.g - c.b) / max(0.02, c.g)) * smoothstep(-0.2, 0.05, (c.g - c.r) / max(0.02, c.g)); leafy = min(1.0, leafy);
      vec3 olive = mix(vec3(l), c, 0.92) * vec3(0.93, 0.92, 0.86); c = mix(c, olive, leafy * film); 
      // Tiles and paint left in the open are duller than on their pot: the brighter the colour, the more it gives up.
      float peak = max(c.r, max(c.g, c.b)), pure = (peak - min(c.r, min(c.g, c.b))) / max(0.02, peak);
      c = mix(c, mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.96 - 0.22 * smoothstep(0.55, 0.95, pure) * (1.0 - leafy)) * mix(1.22, 1.0, uClear), film);
      c *= mix(vec3(1.0), mix(vec3(0.78, 0.85, 0.98), vec3(1.07, 1.02, 0.94), smoothstep(0.015, 0.34, l)), film);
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
      uFilm: uni.film,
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
  /** Asks the card for its programs ahead of time: waiting for them in the middle of a picture held it up for seconds. */
  prepare() {
    const was = this.r.getRenderTarget();
    for (const [m, to] of [
      [this.aoM, this.ao],
      [this.hot, this.g1],
      [this.blur, this.g2],
      [this.out, null],
    ] as const) {
      this.quad.material = m;
      this.r.setRenderTarget(to);
      this.r.compile(this.scene, this.cam);
    }
    this.r.setRenderTarget(was);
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
  const k = bole(new Kit(5), 0.019, 0.011, 0.34, '#e6e2d8', light);
  if (!light) for (const y of [0.07, 0.13, 0.2]) k.box(0.006, y, 0.012, 0.018, 0.007, 0.012, '#3b3a38');
  crown(k, 0, 0.4, 0, 0.105, 0.19, light ? 2 : 13, 2.3);
  // Birch twigs hang.
  return (light ? k : fringe(k, 0, 0.38, 0, 0.11, 0.19, 34, 0.05, 0.8, 2)).build();
}
/** Scots pine: bare reddish trunk under a flat umbrella. */
export function pine(light: boolean) {
  const k = bole(new Kit(7), 0.028, 0.017, 0.42, '#96603f', light);
  if (light) return crown(k, 0, 0.47, 0, 0.17, 0.08, 2, 3).build();
  k.cyl(0.03, 0.3, 0, 0.01, 0.007, 0.14, '#96603f', 4);
  crown(k, 0.02, 0.5, 0, 0.16, 0.07, 9, 3.1);
  crown(k, -0.08, 0.42, 0.05, 0.08, 0.04, 4, 5.2);
  return fringe(k, 0.02, 0.5, 0, 0.16, 0.07, 26, 0.04, -0.2, 3).build();
}
/** Low thorn bush, also used for undergrowth and ruins. */
export function bush(light: boolean) {
  return crown(new Kit(11), 0, 0.06, 0, 0.14, 0.085, light ? 2 : 11, 4.1).build();
}
/**
 * Broadleaf in winter, or a burnt trunk: boughs that fork twice into fine twigs. White takes the instance colour.
 * `far`: seen from high up, a few strokes that still read as branches.
 */
export function bare(light: boolean, far = false) {
  const k = new Kit(13).cyl(0, 0, 0, far ? 0.03 : 0.032, 0.012, 0.3, '#ffffff', far ? 3 : 5),
    up = new T.Vector3(0, 1, 0),
    // One limb from `at`, towards `to`; its own limbs spring from its second half.
    limb = (at: T.Vector3, to: T.Vector3, long: number, r: number, depth: number, seed: number) => {
      const g = new T.CylinderGeometry(r * 0.45, r, long, 3, 1, true);
      g.translate(0, long / 2, 0);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, to));
      g.translate(at.x, at.y, at.z);
      k.add(g, '#ffffff');
      if (!depth) return;
      for (let i = 0; i < 3; i++) {
        const h = Math.sin(seed * 9.7 + i * 4.1),
          side = new T.Vector3(Math.sin(i * 2.1 + seed), 0.25, Math.cos(i * 2.1 + seed));
        limb(
          at.clone().addScaledVector(to, long * (0.52 + i * 0.22)),
          to.clone().addScaledVector(side, 0.75).normalize(),
          long * (0.58 + h * 0.12),
          r * 0.5,
          depth - 1,
          seed + i * 1.7 + 1,
        );
      }
    },
    n = far ? 5 : light ? 6 : 8;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.4,
      f = i / (n - 1),
      out = 0.95 - f * 0.75;
    limb(
      new T.Vector3(0, 0.15 + f * 0.13, 0),
      new T.Vector3(Math.sin(a) * out, 0.7, Math.cos(a) * out).normalize(),
      far ? 0.25 : 0.17 - f * 0.02,
      far ? 0.014 : 0.0105,
      far ? 0 : light ? 1 : 2,
      i * 2.3,
    );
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
/** `far`: from so high that a tree is two pixels wide, and one in two stands for both. */
export function specks(far = false) {
  const fir = far ? spire() : conifer(true),
    // Leaves that stick out: without them a wood seen from the sky is a heap of balls.
    tufts = clump(0, 9, 3, 0.55);
  const crowns = [
    [0.19, 1, 0.33],
    [0.12, 1.7, 0.36],
    [0.17, 0.62, 0.46],
    [0.12, 0.7, 0.08],
    [0.07, 2, 0.2],
    [0.23, 0.66, 0.35],
    [0.18, 0.95, 0.27],
    [0.085, 3.2, 0.36],
  ].map(([r, tall, y], i) => {
    if (i === 4) return bare(true, true);
    // A ball lit as one round crown: soft shade below, no facet, forty triangles.
    const g = new T.SphereGeometry(far ? r * PAIR : r, far ? 5 : 6, far ? 3 : 4).toNonIndexed(),
      p = g.attributes.position,
      k = new Kit(29);
    for (let v = 0; v < p.count; v++) {
      const [a, b, c] = [p.getX(v) / r, p.getY(v) / r, p.getZ(v) / r],
        lump = 1 + 0.17 * Math.sin(a * 5 + i * 2) * Math.cos(c * 5 + b * 3),
        s = 0.62 + 0.38 * (b * 0.5 + 0.5);
      k.p.push(a * r * lump, y + b * r * tall * lump, c * r * lump);
      k.n.push(a * 0.86, b * 0.86 + 0.3, c * 0.86);
      k.c.push(s, s, s * 0.97);
      k.g.push(0);
      k.w.push(0, 0, 0);
    }
    for (let v = far ? tufts.light.length : 60; v < tufts.light.length; v++) {
      const [a, b, c] = [tufts.p[v * 3], tufts.p[v * 3 + 1], tufts.p[v * 3 + 2]],
        s = (0.62 + 0.38 * (b * 0.5 + 0.5)) * tufts.light[v];
      k.p.push(a * r * 1.08, y + b * r * tall * 1.06, c * r * 1.08);
      k.n.push(a * 0.86, b * 0.86 + 0.3, c * 0.86);
      k.c.push(s, s, s * 0.97);
      k.g.push(0);
      k.w.push(0, 0, 0);
    }
    return k.build();
  });
  return [fir, ...crowns];
}
/** How much wider a tree is when it stands for two. */
const PAIR = 1.35;
/** A conifer seen from very far: a cone of five sides. */
function spire() {
  const k = new Kit(29),
    r = 0.15 * PAIR;
  for (let i = 0; i < 5; i++) {
    const [a, b] = [i, i + 1].map((q) => (q / 5) * Math.PI * 2),
      m = (a + b) / 2;
    for (const [x, y, z, l] of [
      [Math.sin(a) * r, 0.1, Math.cos(a) * r, 0.6],
      [Math.sin(b) * r, 0.1, Math.cos(b) * r, 0.6],
      [0, 0.72, 0, 1],
    ]) {
      k.p.push(x, y, z);
      k.n.push(Math.sin(m) * 0.85, 0.5, Math.cos(m) * 0.85);
      k.c.push(l * 0.9, l * 0.9, l * 0.87);
      k.g.push(0);
      k.w.push(0, 0, 0);
    }
  }
  return k.build();
}
