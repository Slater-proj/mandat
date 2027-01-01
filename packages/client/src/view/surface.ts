/** What everything on the map is painted with: light, wind in the leaves, dress of people and beasts, windows at night. */

import { MAP } from '@mandat/shared';
import * as T from 'three';
import { CLAD, YEAR } from './cladding.ts';
import { FACADE } from './facade.ts';
import { LEAVES, leaves } from './foliage.ts';
import { CREST, EVEN } from './gaits.ts';
import { sheet as shopNames } from './lettering.ts';
import { MEADOW as GRASS, NOISE, uni } from './look.ts';
import { twin, walls } from './real.ts';
import { THATCH, WRAP } from './wrap.ts';

/** Seven arcs, seen from the camera. */
/**
 * A bow of light: colours melt into one another, the sky is brighter inside, a fainter second bow turns the other way
 * round, and its feet dissolve in the rain. It stands somewhere in the country, and stays there.
 */
export function rainbow() {
  const m = new T.Mesh(
    new T.PlaneGeometry(2.7, 1.5, 1, 1).translate(0, 0.62, 0),
    new T.ShaderMaterial({
      uniforms: { uGlow: { value: 0 }, uNoise: uni.noise },
      vertexShader:
        'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uGlow; uniform sampler2D uNoise; varying vec2 vP;
vec3 hue(float t) {
  // Red outside, violet inside: three overlapping bells, as the eye mixes them.
  vec3 c = exp(-pow((vec3(t) - vec3(0.80, 0.50, 0.22)) / vec3(0.24, 0.20, 0.19), vec3(2.0)));
  c.r += 0.35 * exp(-pow((t - 0.03) / 0.10, 2.0));
  return c * smoothstep(-0.12, 0.12, t) * smoothstep(1.14, 0.88, t);
}
void main() {
  float r = length(vP), n = texture2D(uNoise, vP * 0.23 + 0.3).r, foot = smoothstep(-0.06, 0.34, vP.y);
  vec3 c = hue((r - 0.92) / 0.09) * 0.4 + hue(1.0 - (r - 1.17) / 0.12) * 0.08;
  c += vec3(0.05, 0.055, 0.06) * smoothstep(0.93, 0.6, r);
  gl_FragColor = vec4(c * uGlow * foot * (0.62 + n * 0.6), 1.0);
}`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  );
  m.renderOrder = 4;
  m.visible = false;
  return m;
}
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Around a power cut, how far the street lamps are out, in cells. */
export const DARK = 7;
/** Shared material: vertex colours, night glow and computed windows. `tint`: only white takes the instance colour. */
export function lit(o: T.MeshLambertMaterialParameters = {}, tint = false, leaf = false, sleek = false) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...o });
  m.customProgramCacheKey = () => (leaf ? 'leaf' : tint ? 'tint' : 'lit'); // Without its own key, three.js would share one program between both materials.
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uNight: uni.night,
      uTurf: uni.turf,
      uTurfK: uni.turfK,
      uSnow: uni.snow,
      uWhite: uni.white,
      uTime: uni.time,
      uStride: uni.stride,
      uNoise: uni.noise,
      uSoil: uni.soil,
      uLeaf: leaves,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float glow, trod; attribute vec3 win; varying float vGlow; varying vec3 vWin; varying vec3 vN0; varying vec3 vL; varying vec2 vG; uniform float uTime, uCold, uStride; uniform vec3 uCrop;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vGlow = glow; vWin = win; vN0 = normal; vL = position;
${YEAR}
#ifdef USE_INSTANCING
vG = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xz;
#else
vG = (modelMatrix * vec4(position, 1.0)).xz;
#endif`,
      );
    if (leaf) {
      s.uniforms.uGust = uni.gust;
      s.uniforms.uGrove = uni.grove;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uGust, uGrove;')
        .replace('vL = position;', `vL = position;\n${BREEZE}`);
    }
    if (tint)
      s.vertexShader = s.vertexShader
        .replace('#include <color_vertex>', `#include <color_vertex>\n${ROLES_C}`)
        .replace('vL = position;', `vL = position;\n${ROLES}`);
    s.uniforms.uAwake = uni.awake;
    s.uniforms.uHour = uni.hour;
    s.uniforms.uRest = uni.rest;
    s.uniforms.uRelief = uni.relief;
    s.uniforms.uNames = { value: shopNames() };
    s.uniforms.uGold = uni.gold;
    s.uniforms.uBare = uni.bare;
    s.uniforms.uCrop = uni.crop;
    s.uniforms.uCold = uni.cold;
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uNight, uAwake, uHour, uGold, uBare, uTime; varying float vGlow; varying vec3 vWin; varying vec3 vN0; varying vec3 vL; varying vec2 vG; uniform sampler2D uSoil; uniform vec3 uTurf, uWhite; uniform float uTurfK, uSnow; float lamp = 0.0, sod = 0.0;${NOISE}${GRASS}${LEAVES}${FACADE}${WRAP}${THATCH}${CLAD}`,
      )
      .replace('#include <color_fragment>', leaf ? LEAF : WINDOWS)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += max(vGlow, 0.0) * uNight * mix(vec3(1.0,0.72,0.36), diffuseColor.rgb, 0.35) * 1.25 + lamp * uNight * bulb + sign3 * uNight * 0.8;',
      );
  };
  return leaf || tint ? m : twin(m, () => walls({ side: o.side }, sleek));
}
/** Wind in the leaves: gusts cross the map; trunks hardly move, grass lies down. `win.y`: how supple, 0 for a tree. */
export const BREEZE = `
#ifdef USE_INSTANCING
{
  vec2 foot = instanceMatrix[3].xz; float along = dot(foot, uGust.xy), supple = win.y > 0.0 ? win.y : 0.16;
  float gust = 0.55 + 0.45 * sin(along * 0.33 - uTime * (0.8 + uGust.z)) * sin(foot.x * 0.21 + foot.y * 0.13 + uTime * 0.31);
  float flutter = sin(uTime * (2.1 + supple * 1.6) + foot.x * 3.7 + foot.y * 5.1 + position.y * 4.0);
  float reach = position.y * position.y / (0.22 + position.y), push = (0.05 + uGust.z * 0.75) * supple * reach * (gust * 1.25 + flutter * 0.32);
  vec3 lean = transpose(mat3(instanceMatrix)) * vec3(uGust.x, 0.0, uGust.y); float size = length(instanceMatrix[1].xyz);
  transformed.xz += lean.xz / (size * size) * push * size; transformed.y -= abs(push) * supple * 0.35;
  vWin = vec3(0.0);
  if (win.y <= 0.0 && distance(foot, uGrove.xy) < uGrove.z) transformed = vec3(0.0, -90.0, 0.0);
}
#endif`;
/** Animals (see beasts.ts): 21 legs, 22 wings, 23 head. Small ones trot faster, birds glide between two beats. */
export const BEAST = `
    // trod: phase of the step, from the distance really covered (see Life.put). Feet stay where they are put.
    float down = max(0.0, win.y - position.y), quick = trod > 0.0 ? trod : ph * (win.y > 0.0 && k == 21.0 ? clamp(0.075 / win.y, 0.75, 2.2) : 1.0), reach = trod > 0.0 ? asin(sin(quick) * ${CREST}) * ${EVEN.toFixed(5)} : sin(quick);
    if (k == 21.0) { float fold = max(0.0, cos(quick) * side) * amp; transformed.z += reach * win.x * down * amp; transformed.z -= fold * max(0.0, win.y * 0.5 - position.y) * 0.9; transformed.y += fold * down * 0.22; }
    else if (k == 22.0) {
      float t = uTime * 9.0 * win.x + hc * 50.0, rest = smoothstep(-0.2, 0.55, sin(uTime * 0.42 * win.x + hc * 31.0)), beat = sin(t) * rest + 0.12, x = abs(position.x), hand = max(0.0, x - win.y);
      transformed.y += x * beat * 0.75 + hand * (sin(t - 1.0) * rest * 0.7 - 0.1); transformed.x *= 1.0 - 0.16 * abs(beat); transformed.z -= hand * 0.25 * max(0.0, sin(t)) * rest;
    } else if (k == 23.0) {
      // Head down to feed, then up again to listen; it nods with the step.
      float feed = still * smoothstep(0.05, 0.45, sin(uTime * 0.33 + hc * 80.0)), a = feed * 1.15 + sin(ph * 2.0) * 0.05 * walk, c = cos(a), s = sin(a); vec2 d = vec2(position.z - win.x, position.y - win.y);
      transformed.z = win.x + d.x * c + d.y * s; transformed.y = win.y + d.y * c - d.x * s; }
    else if (k == 24.0) {
      // A wheel: how far the car has gone, over its radius.
      float t = mod(trod / win.x, 6.28319), c = cos(t), s = sin(t); vec2 d = vec2(position.y - win.x, position.z - win.y);
      transformed.y = win.x + d.x * c - d.y * s; transformed.z = win.y + d.y * c + d.x * s;
    }
    else transformed.y += abs(cos(quick)) * 0.003 * amp;`;
/** The role of each part is in win.z. People have their own material, see crowd.ts. */
export const ROLES = `
#ifdef USE_INSTANCING_COLOR
if (win.z < -0.5) {
  float hc = fract(dot(instanceColor.rgb, vec3(91.7, 47.3, 73.1))), k = floor(0.5 - win.z), gait = length(instanceMatrix[1].xyz) / length(instanceMatrix[0].xyz);
  // The height of the animal says what it does (see GAIT): it stands, walks or runs.
  float walk = smoothstep(1.004, 1.009, gait), run = step(1.015, gait) * walk, still = 1.0 - walk;
  float ph = uStride * (1.0 + run * 0.55) + hc * 60.0, side = sign(win.x), amp = walk * (1.0 + run * 0.5); vWin = vec3(0.0);
  ${BEAST}
}
#endif`;
export const ROLES_C = `
#ifdef USE_INSTANCING_COLOR
if (win.z < -0.5 && win.z > -23.5) vColor.rgb = color.rgb * instanceColor.rgb;
else {
  if (min(color.r, min(color.g, color.b)) < 0.97) vColor.rgb = color.rgb;
  // Burnt armour: see Life.units.
  float soot = clamp((length(instanceMatrix[0].xyz) / length(instanceMatrix[2].xyz) - 1.0005) * 33.0, 0.0, 0.9); vColor.rgb = mix(vColor.rgb, vec3(0.022, 0.02, 0.018), soot * (0.75 + 0.25 * sin(position.x * 60.0) * sin(position.z * 45.0)));
}
#endif`;
/** Facade and roof materials in world coordinates: no extra triangle or texture. They fade with distance. */
export const SURFACE = `
if (vGlow < -0.5) {
  float mt = floor(0.5 - vGlow), loose; vec2 lay = wrapped(vN0, vL, vWin, 6.6667, loose); float tx = lay.x, ty = -lay.y, fw = fwidth(tx) + fwidth(ty), sh = 1.0, flatTop = step(0.97, vN0.y);
  if (mt > 0.5 && mt < 2.5 && abs(vN0.y) < 0.12) mt = 8.0; // No tiles on a wall.
  #define SEEN(p) (1.0 - smoothstep(0.25, 0.7, fw / (p)))
  #define JOINT(x, p, w) (1.0 - smoothstep((w), (w) + fw * 0.7, min(fract((x) / (p)), 1.0 - fract((x) / (p))) * (p)))
  float grain = texture2D(uNoise, vec2(tx + vL.z * 0.31, ty + vL.z * 0.17) * 0.9).r - 0.5, soft = texture2D(uNoise, vec2(tx, ty) * 0.11 + vL.xz * 0.013).r - 0.5; sh += grain * 0.10 + soft * 0.22;
  if (mt > 3.5 && mt < 4.5 && flatTop > 0.5) sh *= 1.0 - 0.45 * JOINT(vL.x, 0.03, 0.0018) * SEEN(0.02) + (fract(sin(floor(vL.x / 0.03) * 45.1) * 9731.3) - 0.5) * 0.2;
  else if (mt < 6.0 && flatTop > 0.5) sh += (texture2D(uNoise, vL.xz * 1.7).g - 0.5) * 0.16;
  else if (mt < 1.5) { float row = fract(ty / 0.026); sh *= 1.0 + SEEN(0.026) * (row * 0.30 - 0.20) + SEEN(0.03) * 0.10 * sin(tx * 209.0) + (fract(sin(floor(ty / 0.026) * 12.9 + floor(tx / 0.03) * 78.2) * 43758.5) - 0.5) * 0.16 * SEEN(0.03); }
  else if (mt < 2.5) sh *= 1.0 - 0.26 * JOINT(tx, 0.055, 0.0022) * SEEN(0.03) + 0.05 * (fract(sin(floor(tx / 0.055) * 91.7) * 4375.5) - 0.5);
  else if (mt < 3.5) { float r = floor(ty / 0.021), bx = tx + mod(r, 2.0) * 0.024; float j = max(JOINT(ty, 0.021, 0.0014), JOINT(bx, 0.048, 0.0014)) * SEEN(0.018); sh *= 1.0 + (fract(sin(r * 12.9 + floor(bx / 0.048) * 78.2) * 43758.5) - 0.5) * 0.34 * SEEN(0.03); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.49, 0.42), j * 0.55); }
  else if (mt < 4.5) sh *= 1.0 - 0.34 * JOINT(tx, 0.034, 0.0016) * SEEN(0.022) + (fract(sin(floor(tx / 0.034) * 45.1) * 9731.3) - 0.5) * 0.22 * SEEN(0.05);
  else if (mt < 5.5) { float r = floor(ty / 0.068), bx = tx + mod(r, 2.0) * 0.075; sh *= (1.0 - 0.17 * max(JOINT(ty, 0.068, 0.002), JOINT(bx, 0.15, 0.002)) * SEEN(0.03)) * (1.0 + (fract(sin(r * 7.1 + floor(bx / 0.15) * 31.2) * 4358.5) - 0.5) * 0.09); }
  else if (mt < 6.5) sh *= (1.0 - 0.16 * max(JOINT(vL.x, 0.1, 0.0022), JOINT(vL.z, 0.1, 0.0022)) * SEEN(0.04)) * (1.0 + (fract(sin(floor(vL.x / 0.1) * 12.9 + floor(vL.z / 0.1) * 78.2) * 43758.5) - 0.5) * 0.12);
  else if (mt < 7.5) sh += (texture2D(uNoise, vL.xz * 1.4).r - 0.5) * 0.5 + (texture2D(uNoise, vL.xz * 5.0).g - 0.5) * 0.35;
  else if (mt > 8.5 && mt < 9.5) {
    // A lawn is the ground of the map itself, only better kept: it has no edge where the plot ends.
    float px = fwidth(vG.x) + fwidth(vG.y); sod = 1.0; sh = 1.0 + (step(0.5, fract((vG.x + vG.y) * 5.0)) - 0.5) * 0.05 * (1.0 - smoothstep(0.03, 0.12, px)) * flatTop;
    diffuseColor.rgb = patches(meadow(texture2D(uSoil, vG / ${MAP}.0).rgb, vG, 1.0 - smoothstep(0.02, 0.16, px), 1.0 - smoothstep(0.006, 0.05, px), uSnow), vG, uSnow); diffuseColor.rgb = mix(diffuseColor.rgb, uWhite * (0.92 + fbm(vG * 0.6) * 0.14), drift(vG, uSnow));
  } else if (mt > 14.5) {
    // Materials of another age, or of the bad years: see cladding.ts.
    diffuseColor.rgb = clad(mt, lay, diffuseColor.rgb); sign3 += cladLight; sh = 1.0 + soft * 0.12;
  } else if (mt > 13.5) {
    sh = thatched(vec2(tx, -ty)) + 0.04;
  } else if (mt > 12.5) {
    // Bare rock: broken in blocks, darker in the cracks.
    float crag = texture2D(uNoise, vL.xz * 0.7 + vL.y * vec2(0.23, 0.61)).r, vein = texture2D(uNoise, vec2(tx * 1.9, ty * 3.1)).g;
    sh = 0.62 + crag * 0.42 + vein * 0.34;
  } else if (mt > 11.5) {
    // Polished marble and steel: hardly a vein.
    sh = 1.0 + soft * 0.10;
  } else if (mt > 10.5) {
    // Water of a pool: a net of light that drifts, brighter where two ripples cross.
    vec2 w1 = vL.xz * 7.0 + uTime * vec2(0.09, 0.05), w2 = vL.zx * 5.6 - uTime * vec2(0.06, 0.08);
    float net = abs(texture2D(uNoise, w1 * 0.12).r - texture2D(uNoise, w2 * 0.12).g), k = 1.0 - smoothstep(0.0, 0.09, net);
    sh = 0.94 + k * 0.5 * (1.0 - smoothstep(0.03, 0.14, fw));
  } else if (mt > 9.5) {
    // Garden trees and shrubs: a third of them are evergreen, the others turn and lose their leaves, each in its time.
    vec2 lf = leafy(vL * 1.5, vN0); sh = 0.15 + lf.r * 1.35; float own = texture2D(uNoise, vG * 0.13).g, falls = smoothstep(0.40, 0.46, own);
    float turned = falls * smoothstep(own * 0.5, own * 0.5 + 0.35, uGold), lost = falls * smoothstep(own * 0.5, own * 0.5 + 0.35, uBare);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.62, 0.30, 0.04), vec3(0.42, 0.09, 0.03), step(0.55, own)), turned * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.14, 0.10), lost * 0.7); if (lf.g < lost * 0.62) discard;
  }
  diffuseColor.rgb *= sh;
}`;
/** Window grid: vWin = (bay, floor, kind + random). Kind above 10: power cut. */
export const WINDOWS = `#include <color_fragment>
${SURFACE}
{ float gr = smoothstep(0.09, 0.18, diffuseColor.g - max(diffuseColor.r, diffuseColor.b * 1.8)), lm = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(diffuseColor.rgb, uTurf * lm / max(0.05, dot(uTurf, vec3(0.2126, 0.7152, 0.0722))) * 0.85, gr * uTurfK * (1.0 - sod)); diffuseColor.rgb = mix(diffuseColor.rgb, uWhite, drift(vG, uSnow * 1.2) * (1.0 - sod) * (1.0 - 0.94 * step(0.0005, vGlow) * step(vGlow, 0.0015)) * smoothstep(0.45, 0.8, vN0.y) * (1.0 - 0.88 * step(0.97, vN0.y) * (1.0 - smoothstep(0.09, 0.14, lm)))); }
if (vWin.z > 0.5) {
  float kd = floor(vWin.z), off = step(9.5, kd); kd -= off * 10.0; float flat6 = step(5.5, kd), who = kd - flat6 * 5.0; kd -= flat6 * 4.0; vec2 c = floor(vWin.xy), f = fract(vWin.xy), fw = fwidth(vWin.xy) + 1e-4;
  float house = floor(fract(vWin.z) * 512.0), rn = fract(sin(dot(c, vec2(12.9898, 78.233)) + house * 1.7) * 43758.5453);
  vec3 r = kd < 1.5 ? vec3(0.23, 0.24, 0.8) : kd < 2.5 ? vec3(0.47, 0.14, 0.9) : kd < 3.5 ? vec3(0.43, 0.08, 0.72) : kd < 4.5 ? vec3(0.17, 0.22, 0.8) : vec3(0.44, 0.42, 0.86);
  float dx = abs(f.x - 0.5), m = (1.0 - smoothstep(r.x - fw.x, r.x + fw.x, dx)) * smoothstep(r.y - fw.y, r.y + fw.y, f.y) * (1.0 - smoothstep(r.z - fw.y, r.z + fw.y, f.y));
  float far = smoothstep(0.45, 1.1, max(fw.x, fw.y)); m = mix(m, 2.0 * r.x * (r.z - r.y), far);
  // Whatever is painted goes with the wall: each building has its own shutters, and smoked, bronze or blue panes.
  vec3 wall = max(vColor.rgb, vec3(0.004)); float wl = dot(wall, vec3(0.3, 0.59, 0.11)), pot = fract(dot(vColor.rgb, vec3(91.7, 47.3, 73.1)));
  vec3 shutter = shutterOf(vColor.rgb);
  if (kd > 3.5 && kd < 4.5) { float s = step(r.x + 0.02, dx) * step(dx, 0.34) * step(r.y, f.y) * step(f.y, r.z) * (1.0 - far); diffuseColor.rgb = mix(diffuseColor.rgb, shutter, s); }
  if (kd > 2.5 && kd < 3.5) diffuseColor.rgb = board(diffuseColor.rgb, c, f, fw, house);
  vec3 glass = kd > 2.5 && kd < 3.5 ? mix(vec3(0.30, 0.34, 0.36), vec3(0.85, 0.74, 0.5), rn * 0.6) : mix(vec3(0.10, 0.17, 0.25), vec3(0.34, 0.50, 0.62), f.y * 0.55 + rn * 0.35);
  if (kd > 1.5 && kd < 2.5) glass = mix(glass, dot(glass, vec3(0.3, 0.59, 0.11)) * mix(vec3(1.0), vec3(wall.r, wall.g, min(wall.b, wall.g)) / wl, 0.4), 0.2 + pot * 0.6) * mix(0.72, 1.06, smoothstep(0.05, 0.5, wl));
  float fr = (1.0 - smoothstep(r.x + 0.055, r.x + 0.055 + fw.x, dx)) * smoothstep(r.y - 0.075 - fw.y, r.y - 0.075, f.y) * (1.0 - smoothstep(r.z + 0.05, r.z + 0.05 + fw.y, f.y)) * (1.0 - far);
  if (kd < 1.5 || (kd > 3.5 && kd < 4.5)) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.78, 0.72), fr * 0.75); diffuseColor.rgb *= 1.0 - 0.35 * fr * step(f.y, r.y - 0.045); }
  glass *= 1.0 - 0.5 * smoothstep(r.z - 0.16, r.z, f.y); if (kd < 1.5 || kd > 3.5) glass = mix(glass, vec3(0.72, 0.68, 0.60), step(0.55, fract(rn * 7.0)) * step(r.x * 0.45, dx) * 0.7);
  float mull = kd < 2.5 && kd > 1.5 ? 0.0 : (1.0 - smoothstep(0.0, 0.025 + fw.x, dx)) * (1.0 - far); diffuseColor.rgb = mix(diffuseColor.rgb, glass, m * (1.0 - mull * 0.5));
  vec3 bare = diffuseColor.rgb; diffuseColor.rgb = dress(bare, kd, c, f, fw, dx, far, house, rn, r); m *= 1.0 - smoothstep(0.02, 0.12, distance(bare, diffuseColor.rgb)) * step(1.0, c.y) * 0.8;
  lamp = m * (1.0 - off) * mix(litAt(rn, who, uHour), litFar(who, uHour, uAwake), far) * (0.45 + rn * 0.6); bulb = mix(bulbOf(rn, uTime), vec3(0.96, 0.68, 0.38), far);
  // Drawn curtains let less light out.
  if (kd < 1.5 || kd > 3.5) lamp *= 1.0 - 0.6 * step(0.55, fract(rn * 7.0)) * step(r.x * 0.45, dx) * (1.0 - far);
  sign3 *= (1.0 - off) * max(0.25, min(1.0, uAwake * 1.9));
}`;
/** Foliage: heaped leaves, snow on top. Trunks are brown, and keep their bark. */
export const LEAF = `#include <color_fragment>
{ float fw = fwidth(vL.x) + fwidth(vL.y) + fwidth(vL.z), near = 1.0 - smoothstep(0.012, 0.09, fw); bool green = vGlow < -9.5 && vGlow > -10.5;
  if (green) {
    vec2 leaf = leafy(vL, vN0); diffuseColor.rgb *= mix(1.02, 0.30 + leaf.r * 1.14, 0.35 + near * 0.65);
    // The outline is torn into leaves: a crown never ends like the edge of a ball.
    if (abs(normalize(vNormal).z) < (0.72 - leaf.g) * 0.75 * near) discard;
    // Foliage is duller than one remembers: what shines is the light on it.
    diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11))), diffuseColor.rgb, 0.78);
    // Leaves on the bright side let some of the light through.
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.08, 0.70), leaf.g * max(vN0.y, 0.0) * 0.6);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, uWhite, drift(vG * 2.0 + vL.y * 3.0, uSnow) * smoothstep(0.1, 0.6, vN0.y) * 0.85); }`;
/** Number of tree geometries: conifer, broadleaf, slim, pine, bush, bare. */
export const SHAPES = 9;
/** How long the scaffolding of a mended facade stays, in seconds. */
export const MEND = 50;
/** How wide a street is seen by somebody standing in it, in cells: see relief.ts. */
export const STREET = 4;
