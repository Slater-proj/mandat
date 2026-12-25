/**
 * The simple figures of the map: a few hundred triangles, one draw call for a whole town. They wear what the scanned
 * bodies wear (see tint.ts): nothing changes colour when somebody loses their real body, or never had one.
 */
import * as T from 'three';
import { against, type Dress, mix } from './dress.ts';
import { GAIT } from './gaits.ts';
import { packShape, packTone, type Tint, tintOf } from './tint.ts';

/** Numbers told to the shader for each figure: colours in `aTone` and `aTone2`, the rest in `aSelf`. */
const DATA = ['aTone', 'aTone2', 'aSelf'] as const;
const VERTEX = `
attribute vec4 aTone, aTone2, aSelf; varying vec3 vRest, vSecond; varying float vMotif;
vec3 toned(float n) { vec3 c = vec3(floor(n / 65536.0), mod(floor(n / 256.0), 256.0), mod(n, 256.0)) / 255.0; return c * c * 1.5; }`;
/** Where the body goes. The part played by each vertex is in win.z, see \`walker\` in models.ts. */
const MOVES = `
  vMotif = 0.0; vRest = position; vSecond = vec3(0.0);
  float seed = aSelf.w, act = aSelf.z, k = floor(0.5 - win.z);
  if (k > 29.5) {
    if (k == 33.0 || k == 34.0) { float a = uStride * 0.55 + seed * 60.0, on = step(0.5, act); transformed.y += win.x * mix(0.0, cos(a), on) * 0.0118 * win.y; transformed.z += win.x * mix(1.0, sin(a), on) * 0.0118 * win.y * (win.y < 0.99 ? 0.4 : 1.0); }
  } else if (k > 0.5) {
    float gait = mod(act, 4.0), shape = aSelf.y, motif = mod(shape, 5.0), skirt = mod(floor(shape / 5.0), 3.0), tress = mod(floor(shape / 15.0), 3.0), crown = mod(floor(shape / 45.0), 3.0), brim = mod(floor(shape / 135.0), 2.0), beard = mod(floor(shape / 270.0), 2.0), glasses = mod(floor(shape / 540.0), 2.0), child = floor(shape / 1080.0);
    // What the figure does (see GAIT): it stands, walks, runs or cheers.
    float walk = step(0.5, gait) * (1.0 - step(2.5, gait)), run = step(1.5, gait) * walk, cheer = step(2.5, gait), still = 1.0 - max(walk, cheer);
    // The way of walking says who they are: brisk, dragging, bouncing, erratic, stooped.
    float mn = floor(act / 4.0), brisk = 1.0 - step(0.5, abs(mn - 1.0)), drag = 1.0 - step(0.5, abs(mn - 2.0)), hop = 1.0 - step(0.5, abs(mn - 3.0)), odder = 1.0 - step(0.5, abs(mn - 4.0)), stoop = 1.0 - step(0.5, abs(mn - 5.0));
    float ph = uStride * (1.0 + run * 0.55 + brisk * 0.25 - drag * 0.25 + hop * 0.1) + seed * 60.0, side = sign(win.x), amp = walk * (1.0 + run * 0.5 + brisk * 0.22 - drag * 0.35 + hop * 0.2 - stoop * 0.25);
    // A robe reaches the ankles, a cap or a helmet is a little wider than the hair below it, a child has a larger head.
    if (k == 5.0) transformed.y -= step(1.5, skirt) * (0.0935 - position.y) * 0.62;
    if (k == 2.0 && crown > 0.5) transformed = vec3(0.0, 0.17, 0.0) + (transformed - vec3(0.0, 0.17, 0.0)) * (crown > 1.5 ? 1.3 : 1.14);
    if (k == 7.0 && tress < 1.5) transformed = vec3(transformed.x * 0.42, transformed.y, transformed.z - 0.004);
    if (position.y > 0.148) transformed = vec3(0.0, 0.148, 0.0) + (transformed - vec3(0.0, 0.148, 0.0)) * (1.0 + child * 0.16);
    bool leg = win.x != 0.0 && win.y < 0.1, arm = win.x != 0.0 && win.y > 0.1;
    float down = win.y - position.y;
    transformed.z += sin(ph) * win.x * down * amp * (1.0 - 0.45 * step(1.5, skirt));
    // Knees fold while the leg comes forward, and the foot leaves the ground; elbows stay bent.
    if (leg) { float fold = max(0.0, cos(ph) * side) * amp, shin = max(0.0, 0.045 - position.y); transformed.z -= fold * shin * (0.9 + run * 0.6); transformed.y += fold * (0.35 * shin + 0.005); }
    if (arm) {
      float fore = max(0.0, 0.106 - position.y); transformed.z += fore * (0.25 + run * 0.9) * walk; transformed.y += fore * run * 0.7;
      // Some talk with their hands, others hold them up at a match or a march.
      float talk = still * step(0.55, fract(seed * 11.0)) * smoothstep(0.1, 0.9, sin(uTime * 1.7 + seed * 90.0 + side)) * step(0.0, side); transformed.z += talk * fore * 1.5; transformed.y += talk * fore * 1.1;
      float up = cheer * (0.75 + 0.25 * sin(uTime * 6.0 + seed * 40.0 + side)); transformed.y += down * 1.75 * up; transformed.x += side * down * 0.35 * up; }
    // The body rises on each step, leans into it, and shifts its weight when it stands still.
    transformed.y += abs(cos(ph)) * 0.0035 * amp; transformed.z += position.y * position.y * (0.12 + run * 0.7) * walk;
    transformed.x += (sin(uTime * 0.6 + seed * 44.0) * 0.022 * still + sin(ph) * 0.012 * walk) * smoothstep(0.02, 0.1, position.y) * position.y;
    // Shoulders fall forward, steps bounce, and some walk to a music of their own.
    transformed.z += position.y * position.y * (stoop * 1.1 + drag * 0.5 - hop * 0.25) * max(walk, still);
    transformed.y += abs(cos(ph)) * 0.008 * hop * walk - stoop * smoothstep(0.1, 0.18, position.y) * 0.007;
    transformed.x += sin(uTime * 2.3 + seed * 30.0) * 0.5 * position.y * position.y * odder;
    if (arm) transformed.y += odder * (0.5 + 0.5 * sin(uTime * 3.1 + seed * 50.0 + side * 1.4)) * down * 0.9;
    // Heads turn towards whoever passes by.
    if (position.y > 0.15) { float a = sin(uTime * 0.45 + seed * 70.0) * 0.75 * still, c = cos(a), s = sin(a); transformed.xz = vec2(transformed.x * c + transformed.z * s, transformed.z * c - transformed.x * s); }
    if ((k == 5.0 && skirt < 0.5) || (k == 7.0 && tress < 0.5) || (k == 10.0 && beard < 0.5) || (k == 11.0 && glasses < 0.5) || (k == 12.0 && brim < 0.5) || (k == 15.0 && skirt > 0.5)) transformed = vec3(0.0, 0.1, 0.0);
    if (k == 4.0 || (k == 3.0 && motif == 4.0)) { vMotif = motif; vSecond = toned(aSelf.x); }
  }`;
/** Roles of the vertices: 1 hand, 2 crown, 3 thigh, 4 chest, 5 skirt, 7 long hair, 8 as painted, 16 shin, 17 shoe, 18 sleeve, 19 forearm. */
const COLOURS = `
#ifdef USE_INSTANCING_COLOR
#define HELMET instanceColor.gbr
#else
#define HELMET vec3(0.03)
#endif
{
  float k = floor(0.5 - win.z), seed = aSelf.w, a = fract(seed * 13.0), b = fract(seed * 29.0);
  vec3 skin = toned(aTone2.z);
  if (k == 0.0) { if (min(color.r, min(color.g, color.b)) < 0.97) vColor.rgb = color.rgb; }
  else if (k == 1.0 || k == 31.0) vColor.rgb = skin;
  else if (k == 2.0 || k == 7.0 || k == 10.0 || k == 12.0) vColor.rgb = toned(aTone2.w);
  else if (k == 3.0 || k == 5.0 || k == 32.0 || k == 33.0) vColor.rgb = toned(aTone.w);
  else if (k == 4.0 || k == 30.0) vColor.rgb = toned(aTone.x);
  else if (k == 16.0) vColor.rgb = toned(aTone2.x);
  else if (k == 17.0) vColor.rgb = toned(aTone2.y);
  else if (k == 18.0) vColor.rgb = toned(aTone.y);
  else if (k == 19.0) vColor.rgb = toned(aTone.z);
  else if (k == 9.0) vColor.rgb = skin * 0.74;
  else if (k == 13.0) vColor.rgb = mix(skin, vec3(0.42, 0.07, 0.06), 0.5);
  else if (k == 14.0) vColor.rgb = skin.r < 0.3 || b < 0.45 ? vec3(0.055, 0.025, 0.014) : b < 0.7 ? vec3(0.07, 0.17, 0.30) : vec3(0.10, 0.19, 0.07);
  else if (k == 35.0) vColor.rgb = b < 0.4 ? vec3(0.75) : b < 0.6 ? vec3(0.03) : HELMET;
  else vColor.rgb = color.rgb;
}`;
/** Stripes, checks, the bib of the overalls and the apron, as on the scans. */
const FRAGMENT = `#include <color_fragment>
if (vMotif > 0.5) {
  float px = fwidth(vRest.y) + fwidth(vRest.x) + fwidth(vRest.z), near = smoothstep(0.0054, 0.0016, px);
  if (vMotif < 1.5) diffuseColor.rgb *= mix(0.71, mix(1.0, 0.42, step(0.5, fract(vRest.y / 0.00704))), near);
  else if (vMotif < 2.5) diffuseColor.rgb *= mix(0.84, mix(1.0, 0.6, (step(0.6, fract(vRest.y / 0.00758)) + step(0.6, fract((vRest.x + vRest.z) / 0.00758))) * 0.5), near);
  else if (vMotif < 3.5) { if (abs(vRest.x) < 0.0195 && vRest.y < 0.1355) diffuseColor.rgb = vSecond; }
  else if (vRest.z > 0.001 && vRest.y > 0.052 && abs(vRest.x) < 0.0205 && vRest.y < 0.1295) diffuseColor.rgb = vSecond;
}`;
interface Clock {
  time: { value: number };
  stride: { value: number };
  night: { value: number };
}
/** Material of the figures and of whoever rides a bicycle or a motorbike. */
export function folkMaterial(uni: Clock): T.MeshLambertMaterial {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => 'folk';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: uni.time, uStride: uni.stride, uNight: uni.night });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute float glow; attribute vec3 win; varying float vGlow; uniform float uTime, uStride;${VERTEX}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = glow;\n{${MOVES}\n}`)
      .replace('#include <color_vertex>', `#include <color_vertex>\n${COLOURS}`);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vGlow, vMotif; varying vec3 vRest, vSecond; uniform float uNight;',
      )
      .replace('#include <color_fragment>', FRAGMENT)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += max(vGlow, 0.0) * uNight * mix(vec3(1.0, 0.72, 0.36), diffuseColor.rgb, 0.35) * 1.25;',
      );
  };
  return m;
}

interface Worn {
  d: Dress;
  worn: number;
  t: Tint;
  /** What goes to the graphics card, but for the movement. */
  l: Float32Array;
}
/** Remembers what everybody wears, and writes it next to their place. */
export class Closet {
  private known = new Map<number, Worn>();
  /** How cold it is, from 0 to 1. */
  cold = 0;
  get(key: number, d: Dress, deed = ''): Worn {
    const worn = against(key, d.kind, deed, this.cold);
    let q = this.known.get(key);
    if (q && q.d === d && q.worn === worn) return q;
    const t = tintOf(key, d, worn),
      l = new Float32Array(12);
    l.set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => packTone(t.parts[i])));
    l[8] = packTone(t.second);
    l[9] = packShape(t);
    l[11] = (mix(key ^ 0x2f0b) % 4096) / 4096;
    if (this.known.size > 7000) this.known.clear();
    q = { d, worn, t, l };
    this.known.set(key, q);
    return q;
  }
}
type Clad = T.InstancedMesh & { userData: { clad?: T.InstancedBufferAttribute[] } };
/** Room for the clothes of everybody drawn by this mesh; another shape may take the place of the first. */
export function clad(mesh: T.InstancedMesh, ...others: T.BufferGeometry[]) {
  const n = mesh.instanceMatrix.count,
    l = DATA.map(() => new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage));
  for (const g of [mesh.geometry, ...others]) for (const [i, name] of DATA.entries()) g.setAttribute(name, l[i]);
  mesh.userData.clad = l as T.InstancedBufferAttribute[];
}
const GAITS = [GAIT.stand, GAIT.walk, GAIT.run, GAIT.cheer];
/** Dresses number `i` of this mesh. `gait`: see GAIT, `manner`: rank of the way of walking. */
export function wear(mesh: Clad, i: number, w: Worn, gait: number, manner = 0) {
  const a = mesh.userData.clad!,
    l = w.l;
  l[10] = Math.max(0, GAITS.indexOf(gait)) + 4 * manner;
  for (let k = 0; k < 3; k++) {
    const to = a[k].array,
      at = i * 4,
      from = k * 4;
    to[at] = l[from];
    to[at + 1] = l[from + 1];
    to[at + 2] = l[from + 2];
    to[at + 3] = l[from + 3];
  }
}
/** Sends the clothes of the first `n` to the graphics card, and nothing else. */
export function hand(mesh: Clad, n: number) {
  for (const a of mesh.userData.clad ?? []) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * 4);
    a.needsUpdate = n > 0;
  }
}
