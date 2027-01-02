/**
 * Photographed materials and skies for the hands-on modes. The map never uses any of this: its materials are swapped for
 * the ones below when the player takes the controls, and put back afterwards (see `swap`). Pictures are CC0, see
 * `public/real/CREDITS.md`; they are only downloaded the first time the mode opens.
 */

import { MAP } from '@mandat/shared';
import * as T from 'three';
import { CLAD, YEAR } from './cladding.ts';
import { FACADE } from './facade.ts';
import { sheet as shopNames } from './lettering.ts';
import { DUG, HAZE, HEIGHTS, HOLE, LAID, LANE, MEADOW, NOISE, OPEN, TORN, uni, WEAR } from './look.ts';
import { THATCH, WRAP } from './wrap.ts';

/** Average linear colour of each picture, in the order of the files: a wall keeps its own tint around it. */
const MEAN = [
  [0.0475, 0.0469, 0.0434],
  [0.1808, 0.182, 0.1827],
  [0.3892, 0.1701, 0.089],
  [0.514, 0.5184, 0.4959],
  [0.2529, 0.0871, 0.0374],
  [0.1028, 0.0997, 0.0914],
  [0.2885, 0.2895, 0.2817],
  [0.2614, 0.2327, 0.1589],
  [0.1325, 0.0175, 0.0079],
  [0.1123, 0.1424, 0.0304],
  [0.0847, 0.0443, 0.0187],
  [0.3439, 0.3268, 0.2826],
  [0.2208, 0.1383, 0.0796],
  [0.1865, 0.1012, 0.0447],
  [0.2191, 0.1678, 0.1059],
  [0.0814, 0.0639, 0.0419],
];
/** Times a picture repeats along one cell of the map. */
const REPEAT = [3.2, 3.6, 4.2, 3.4, 3.2, 3.0, 3.0, 2.6, 3.6, 4.2, 3.4, 4.6, 1.6, 3.4, 4, 3.2];
const N = MEAN.length;

function stack(px: Uint8Array<ArrayBuffer>, s: number, srgb: boolean) {
  const t = new T.DataArrayTexture(px, s, s, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
/** Plain colours until the pictures arrive: the average of each, and a flat relief. */
function plain(srgb: boolean) {
  const d = new Uint8Array(N * 4),
    c = new T.Color();
  MEAN.forEach((m, i) => {
    c.setRGB(m[0], m[1], m[2]).convertLinearToSRGB();
    d.set(srgb ? [c.r * 255, c.g * 255, c.b * 255, 255] : [128, 128, 225, 255], i * 4);
  });
  return stack(d, 1, srgb);
}
const sheet = {
  tone: { value: plain(true) },
  bump: { value: plain(false) },
};

async function pixels(url: string, w: number, h: number) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
    c = new OffscreenCanvas(w, h),
    g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, w, h);
  b.close();
  return g.getImageData(0, 0, w, h).data;
}
let loaded = 0;
/** Downloads the pictures once, at a size this machine can hold. Without them the mode still works, in plain colours. */
export async function open(size: 512 | 1024) {
  if (loaded >= size) return;
  loaded = size;
  try {
    const n = size * size * 4,
      tone = new Uint8Array(n * N),
      bump = new Uint8Array(n * N);
    await Promise.all(
      MEAN.map(async (_, i) => {
        const f = `/real/mat/${String(i).padStart(2, '0')}`;
        tone.set(await pixels(`${f}.webp`, size, size), i * n);
        bump.set(await pixels(`${f}n.webp`, size, size), i * n);
      }),
    );
    const old = [sheet.tone.value, sheet.bump.value];
    sheet.tone.value = stack(tone, size, true);
    sheet.bump.value = stack(bump, size, false);
    for (const t of old) t.dispose();
  } catch {
    loaded = 0;
  }
}

// --- Shader parts ---
const vec = (v: number[]) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;
/** `shot(layer, place)`: colour of the picture around its average, and its relief (x, y slope, z roughness). */
const SHOT = `
precision highp sampler2DArray;
uniform sampler2DArray uTone, uBump;
const vec3 MEAN[${N}] = vec3[${N}](${MEAN.map(vec).join(', ')});
const float REP[${N}] = float[${N}](${REPEAT.map((x) => x.toFixed(2)).join(', ')});
vec2 gUv = vec2(0.0); vec3 gRel = vec3(0.0, 0.0, 0.9);
vec3 shot(int l, vec2 p, out vec3 rel) {
  vec3 q = vec3(p * REP[l], float(l)), b = texture(uBump, q).rgb;
  rel = vec3(b.x * 2.0 - 1.0, 1.0 - b.y * 2.0, b.z);
  return texture(uTone, q).rgb / MEAN[l];
}
/** Natural ground: a second, wider reading hides the repetition. */
vec3 wild(int l, vec2 p, out vec3 rel) {
  vec3 r2, a = shot(l, p, rel), b = shot(l, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.31 + 0.37, r2);
  rel = mix(rel, r2, 0.35); return mix(a, b, 0.42);
}
vec3 tilted(vec3 n, vec2 uv, vec2 slope) {
  vec3 e = -vViewPosition, q0 = dFdx(e), q1 = dFdy(e); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 a = cross(q1, n), b = cross(n, q0), t = a * s0.x + b * s1.x, u = a * s0.y + b * s1.y; float d = max(dot(t, t), dot(u, u)), k = d == 0.0 ? 0.0 : inversesqrt(d);
  return normalize(n + (t * slope.x + u * slope.y) * k);
}`;
/** Grass worn through in places. `paint`: tint of the ground map. Same for the country and for the lawns of the town. */
const SWARD = `
vec3 sward(vec3 paint, vec2 vW, float herb, float mid, out vec3 rel) {
  float bald = herb * smoothstep(0.60, 0.72, fbm(vW * 0.55 + 31.0) + (mid - 0.5) * 0.3) * (1.0 - uVivid * 0.6);
  vec3 rg, re, c = wild(9, vW, rg), e = wild(10, vW, re); vec3 grass = c * mix(mix(paint * 0.55, MEAN[9], 0.55), mix(vec3(dot(paint, vec3(0.2126, 0.7152, 0.0722))), paint, 0.86) * 0.84, uVivid), earth = e * mix(mix(paint * 0.5, MEAN[15] * 1.5, 0.6), paint * 0.8, uVivid * 0.7);
  float blend = clamp(herb * (1.0 - bald * 0.85), 0.0, 1.0); rel = mix(re, rg, blend); return mix(earth, grass, blend);
}`;
const bind = (s: { uniforms: Record<string, T.IUniform> }) => {
  Object.assign(s.uniforms, { uTone: sheet.tone, uBump: sheet.bump, uNoise: uni.noise });
};
/** Roughness and relief found by the colour step reach the light. */
const FEEL = {
  rough: '#include <roughnessmap_fragment>\nroughnessFactor = clamp(gRel.z, 0.03, 1.0);',
  bump: '#include <normal_fragment_maps>\nnormal = tilted(normal, gUv, gRel.xy);',
};

/** three keeps two copies of the mirror colour, for the sky and for the sun: both follow. Nothing here is of bare metal. */
const SUNLIT = 'material.specularColorBlended = mix(material.specularColor, diffuseColor.rgb, metalnessFactor);';

/** Façades, roofs, furniture of the streets: `lit()` of the map, photographed. */
const WALLS = `#include <color_fragment>
bool flatTop = abs(vN0.y) > 0.97, sideX = abs(vN0.x) > abs(vN0.z);
float tx = sideX ? vL.z : vL.x, pane = 0.0; vec3 inside = vec3(0.0);
{
  int mt = int(max(0.0, floor(0.5 - vGlow)));
  #ifdef SLEEK
  mt = 0;
  #endif
  // Tiles and slates keep the rain off a slope: neither a wall nor a flat roof is ever covered with them.
  bool slope = !flatTop && abs(vN0.y) > 0.12;
  if (!slope && (mt == 1 || mt == 2)) mt = 0;
  if (flatTop && mt == 3) mt = 0;
  // Polished marble and steel, then bare rock.
  bool pond = mt == 11 && flatTop, sod = mt == 9, sleek = mt == 12, crag = mt == 13, straw = mt == 14; float skin = mt > 14 && (!flatTop || mt == 22) ? float(mt) : 0.0; if (mt > 14) mt = 0; if (mt == 10 || mt == 11 || sleek || straw) mt = 0;
  vec3 paint = diffuseColor.rgb; float lm = dot(paint, vec3(0.2126, 0.7152, 0.0722));
  bool lawn = mt == 7 || sod || !pond && skin < 0.5 && paint.g - max(paint.r, paint.b * 1.6) > 0.05 && flatTop;
  int l = crag ? 12 : lawn ? 9 : mt == 1 ? 4 : mt == 2 ? 5 : mt == 3 ? 2 : mt == 4 ? 8 : mt == 5 ? 6 : mt == 6 ? 1 : flatTop ? 7 : 3;
  // How much of the photographed colour replaces the paint of the map, and how strong its pattern is.
  float pull = crag ? 0.15 : lawn ? 0.75 : mt == 1 ? 0.55 : mt == 2 ? 0.5 : mt == 3 ? 0.6 : mt == 5 ? 0.45 : mt == 6 ? 0.65 : 0.0, amp = sleek ? 0.0 : mt == 0 && !lawn ? (vGlow > 0.02 ? 0.0 : 0.6) : 1.0;
  #ifdef SLEEK
  lawn = false; amp = 0.0;
  #endif
  float loose = 0.0; gUv = flatTop ? vL.xz : wrapped(vN0, vL, vWin, REP[l], loose);
  vec3 rel, tone = lawn || crag ? wild(l, gUv, rel) : shot(l, gUv, rel);
  if (loose > 0.5 && !lawn && !crag) {
    // Bent around nothing we know: both sides, melted where one turns into the other.
    vec3 r2; float side = smoothstep(0.35, 0.65, abs(vN0.x) / max(0.001, abs(vN0.x) + abs(vN0.z)));
    vec3 other = shot(l, vec2(sideX ? vL.x : vL.z, gUv.y), r2); float mine = sideX ? side : 1.0 - side;
    tone = mix(other, tone, mine); rel = mix(r2, rel, mine);
  }
  // Colours of the map are those of a toy: real paint is duller, and darker.
  // From above, a town is read by its colours: they come back, and the photograph only gives the grain.
  paint = min(mix(vec3(lm), paint, mix(flatTop ? 0.74 : 0.6, 1.0, uVivid)), vec3(0.62 + uVivid * 0.2)) * mix(flatTop ? 0.86 : 0.74, 0.95, uVivid);
  paint = mix(max(paint, 0.0), MEAN[l] * (0.55 + lm * 1.1), pull * (1.0 - uVivid * 0.6));
  diffuseColor.rgb = paint * mix(vec3(1.0), tone, amp); gRel = vec3(rel.xy * amp, mix(0.62, rel.z, amp));
  if (sleek) { diffuseColor.rgb *= 1.12; gRel.z = 0.34; }
  if (straw) { diffuseColor.rgb = paint * thatched(gUv); gRel = vec3(gRel.xy * 0.4, 0.95); }
  if (skin > 0.5) { diffuseColor.rgb = clad(skin, gUv, paint) * 0.92; gRel = cladFeel; sign3 += cladLight; }
  if (pond) {
    // Still water: the bottom seen through it, a net of light that drifts there, ripples that bend the sky.
    vec2 w1 = vL.xz * 0.84 + uTime * vec2(0.011, 0.006), w2 = vL.zx * 0.67 - uTime * vec2(0.007, 0.0096);
    float net = 1.0 - smoothstep(0.0, 0.08, abs(texture2D(uNoise, w1).r - texture2D(uNoise, w2).g)), near = 1.0 - smoothstep(0.02, 0.12, fwidth(vL.x) + fwidth(vL.z));
    vec2 rip = texture2D(uNoise, vL.xz * 1.9 + uTime * vec2(0.021, 0.013)).rg + texture2D(uNoise, vL.zx * 2.7 - uTime * vec2(0.017, 0.024)).gr - 1.0;
    diffuseColor.rgb = vColor.rgb * (0.5 + texture2D(uNoise, vL.xz * 0.21).r * 0.3 + net * 0.34 * near); gRel = vec3(rip * 0.32 * near, 0.05);
  }
  // Years of rain: streaks under the edges, grime in the hollows, moss where it never dries.
  float age = texture2D(uNoise, vL.xz * 0.05 + vL.y * 0.021).r,
    // Trails of rain are thin, short and faint: wide ones look like a picture pulled down the wall.
    fall = texture2D(uNoise, vec2(gUv.x * 1.9, vL.y * 0.42 + 0.3)).r, blot = texture2D(uNoise, vec2(gUv.x, vL.y) * 0.31 + 0.17).r,
    run = mix(blot, fall, 0.35 * (1.0 - smoothstep(0.1, 0.35, vN0.y)));
  #ifdef SLEEK
  gRel.z = 0.3 + age * 0.25; diffuseColor.rgb *= 0.86 + age * 0.25;
  if (false) {
  #else
  if (sleek) diffuseColor.rgb *= 0.9 + age * 0.14;
  else if (skin > 15.5 && skin < 20.5) diffuseColor.rgb *= 0.92 + age * 0.12;
  else if (!lawn && !pond && vGlow <= 0.02) {
  #endif
    diffuseColor.rgb *= flatTop ? 0.72 + age * 0.5 : 0.84 + 0.17 * smoothstep(0.25, 0.65, run) + 0.16 * (age - 0.5);
    // Splashes and damp climb from the pavement: walls are darker and greener at the foot.
    if (!flatTop) { float foot = 1.0 - smoothstep(0.02, 0.075 + 0.05 * run, vL.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.50, 0.50, 0.43), foot * 0.75); } }
  float herbs = lawn ? 1.0 : 0.0; vec3 turf = uTurf * lm / max(0.05, dot(uTurf, vec3(0.2126, 0.7152, 0.0722)));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, turf * tone * 0.6, uTurfK * 0.5) * vec3(0.52, 0.62, 0.36), herbs);
  float white = (pond ? 0.0 : 1.0) * drift(vG, uSnow * 1.2) * smoothstep(0.45, 0.8, vN0.y) * (1.0 - 0.88 * step(0.97, vN0.y) * (1.0 - smoothstep(0.09, 0.14, lm))) * (0.75 + 0.4 * age);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.92), clamp(white, 0.0, 1.0)); gRel = mix(gRel, vec3(gRel.xy * 0.2, 0.7), clamp(white, 0.0, 1.0));
  #ifndef SLEEK
  if (sod) {
    // The lawn is the ground of the map: same grass, same light, no edge.
    vec3 tint = texture2D(uSoil, vG / ${MAP}.0).rgb; float mid = fbm(vG * 1.3 + 11.0), herb = smoothstep(0.03, 0.10, tint.g - tint.b) * smoothstep(1.10, 0.98, tint.r / max(0.01, tint.g));
    gUv = vG; diffuseColor.rgb = sward(tint, vG, herb, mid, gRel) * (0.78 + fbm(vG * 0.16) * 0.42);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.22, 1.02, 0.72), smoothstep(0.5, 0.75, fbm(vG * 0.33 + 40.0)) * 0.5 * herb); gRel.z = max(gRel.z, 0.8);
    float cover = drift(vG, uSnow); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.88, 1.08), cover); gRel = mix(gRel, vec3(gRel.xy * 0.35, 0.65), cover);
  }
  #endif
  // Rain makes everything darker and shiny.
  float soak = uWet * (flatTop ? 1.0 : 0.45); diffuseColor.rgb *= 1.0 - soak * 0.3; gRel.z = mix(gRel.z, 0.12, soak * (flatTop ? 0.85 : 0.4)); if (flatTop) gRel.xy *= 1.0 - soak * 0.7;
}
#define SPAN(v, a, b, w) (smoothstep((a) - (w), (a) + (w), v) * (1.0 - smoothstep((b) - (w), (b) + (w), v)))
vec2 wf = vec2(0.5); vec2 fw = fwidth(vWin.xy) + 1e-4; float rn = 0.0, open1 = 1.0, wide = 1.4; bool shop = false;
if (vWin.z > 0.5) {
  float kd = floor(vWin.z), off = step(9.5, kd); kd -= off * 10.0; float flat6 = step(5.5, kd), who = kd - flat6 * 5.0; kd -= flat6 * 4.0; vec2 c = floor(vWin.xy), f = fract(vWin.xy);
  float house = floor(fract(vWin.z) * 512.0); rn = fract(sin(dot(c, vec2(12.9898, 78.233)) + house * 1.7) * 43758.5453); bulb = bulbOf(rn, uTime);
  vec3 r = kd < 1.5 ? vec3(0.23, 0.24, 0.8) : kd < 2.5 ? vec3(0.47, 0.14, 0.9) : kd < 3.5 ? vec3(0.43, 0.08, 0.72) : kd < 4.5 ? vec3(0.17, 0.22, 0.8) : vec3(0.44, 0.42, 0.86);
  float dx = abs(f.x - 0.5), far = smoothstep(0.45, 1.1, max(fw.x, fw.y)); shop = kd > 2.5 && kd < 3.5;
  bool dwelling = kd < 1.5 || (kd > 3.5 && kd < 4.5);
  float hole = SPAN(dx, -1.0, r.x, fw.x) * SPAN(f.y, r.y, r.z, fw.y);
  // Shutters: slats, one leaf ajar now and then.
  if (kd > 3.5 && kd < 4.5) { float s = step(r.x + 0.02, dx) * step(dx, 0.34) * SPAN(f.y, r.y, r.z, fw.y) * (1.0 - far); vec3 sc = shutterOf(vColor.rgb);
    float slat = 0.72 + 0.4 * smoothstep(0.2, 0.7, fract(f.y * 26.0)) * (1.0 - smoothstep(0.012, 0.05, fw.y)); diffuseColor.rgb = mix(diffuseColor.rgb, sc * slat, s); gRel.z = mix(gRel.z, 0.6, s); }
  // Stone surround, sill, and the dirt that runs from it.
  float ring = SPAN(dx, -1.0, r.x + 0.055, fw.x) * SPAN(f.y, r.y - 0.075, r.z + 0.05, fw.y) * (1.0 - far);
  if (dwelling) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.44, 0.40), ring * 0.8); diffuseColor.rgb *= 1.0 - 0.45 * SPAN(f.y, r.y - 0.105, r.y - 0.075, fw.y) * step(dx, r.x + 0.06) * (1.0 - far); diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(r.y - 0.24, r.y - 0.08, f.y) * step(f.y, r.y - 0.075) * step(dx, r.x) * (1.0 - far); }
  // Frame and glazing bars in front of the glass.
  float bar = kd > 1.5 && kd < 2.5 ? 0.012 : 0.022, frame = max(1.0 - SPAN(dx, -1.0, r.x - bar * 1.4, fw.x), 1.0 - SPAN(f.y, r.y + bar * 1.2, r.z - bar * 1.2, fw.y));
  if (dwelling) frame = max(frame, max(1.0 - smoothstep(bar * 0.55, bar * 0.55 + fw.x, dx), SPAN(f.y, r.y + (r.z - r.y) * 0.66 - bar * 0.4, r.y + (r.z - r.y) * 0.66 + bar * 0.4, fw.y)));
  frame *= 1.0 - far; vec3 fc = dwelling ? vec3(0.62, 0.61, 0.58) : vec3(0.07, 0.075, 0.08); diffuseColor.rgb = mix(diffuseColor.rgb, fc, hole * frame); gRel = mix(gRel, vec3(0.0, 0.0, 0.42), hole * frame);
  if (shop) { diffuseColor.rgb = board(diffuseColor.rgb, c, f, fw, house); sign3 *= (1.0 - off) * max(0.25, min(1.0, uAwake * 1.9)); }
  vec3 bare = diffuseColor.rgb; diffuseColor.rgb = dress(bare, kd, c, f, fw, dx, far, house, rn, r); float veil = smoothstep(0.02, 0.12, distance(bare, diffuseColor.rgb)) * step(1.0, c.y);
  pane = hole * (1.0 - frame) * (1.0 - veil); open1 = (1.0 - off) * mix(litAt(rn, who, uHour), litFar(who, uHour, uAwake), far); wf = vec2((f.x - 0.5 + r.x) / (2.0 * r.x), (f.y - r.y) / (r.z - r.y)); fw /= vec2(2.0 * r.x, r.z - r.y); wide = shop ? 1.6 : 0.75;
} else if (vWin.z < -0.5 && !flatTop) {
  // Panes set one by one: the place inside the pane, and its width for one of height.
  wide = -vWin.z - 1.0; wf = vWin.xy; rn = fract(vGlow * 91.7 + wide * 3.1); open1 = step(0.05, vGlow);
  vec2 e = min(wf, 1.0 - wf) * vec2(wide, 1.0); float w = fw.y, bars = wide > 1.15 ? floor(wide * 0.9 + 0.6) : 1.0;
  float frame = 1.0 - smoothstep(0.045, 0.045 + w, min(e.x, e.y)); if (bars > 1.0) frame = max(frame, 1.0 - smoothstep(0.02, 0.02 + w, abs(fract(wf.x * bars + 0.5) - 0.5) * wide / bars)); else frame = max(frame, (1.0 - smoothstep(0.018, 0.018 + w, abs(wf.x - 0.5) * wide)) * step(0.5, wide));
  frame *= 1.0 - smoothstep(0.25, 0.8, w); diffuseColor.rgb = vec3(0.30, 0.31, 0.32); gRel = vec3(0.0, 0.0, 0.45); pane = 1.0 - frame;
// Bluish and lit from inside: glass. A true blue is the paint of a sign.
} else if (vGlow > 0.02 && vGlow <= 1.0 && diffuseColor.b > diffuseColor.r * 1.35 && diffuseColor.b < diffuseColor.r * 6.5 && !flatTop) pane = 1.0;
if (pane > 0.001) {
  // Behind the glass, a real room: its walls slide as the eye moves, with curtains on some of the windows.
  float turn = vWin.z > 0.5 ? sign(dFdx(vWin.x) * dFdx(tx) + dFdy(vWin.x) * dFdy(tx)) : vWin.z < -0.5 ? sign(dFdx(vWin.x) * dFdx(tx) + dFdy(vWin.x) * dFdy(tx)) : 1.0;
  vec3 ray = normalize(vec3((sideX ? vRay.z : vRay.x) * turn / wide, vRay.y, max(0.02, -dot(vRay, vN0)) / 1.5)), o = vec3(clamp(wf, 0.0, 1.0), 0.0), t3 = vec3((step(0.0, ray.xy) - o.xy) / (abs(ray.xy) + 1e-4) * sign(ray.xy), 1.0 / ray.z);
  t3.xy = abs(t3.xy); float t = min(t3.x, min(t3.y, t3.z)); vec3 h = o + ray * t; vec3 wall = mix(vec3(0.42, 0.39, 0.33), vec3(0.30, 0.35, 0.38), fract(rn * 5.3)) * (0.7 + 0.5 * fract(rn * 9.1));
  if (t == t3.y) wall = ray.y > 0.0 ? vec3(0.55) : vec3(0.16, 0.10, 0.06);
  else if (t == t3.z) { float a = fract(rn * 17.0) * 0.6, b = a + 0.25 + 0.2 * fract(rn * 29.0); if (h.y < 0.34 + 0.2 * fract(rn * 13.0) && h.x > a && h.x < b) wall *= vec3(0.32, 0.25, 0.2); else if (h.y > 0.5 && h.y < 0.78 && h.x > 0.62 && h.x < 0.84) wall *= vec3(0.5, 0.45, 0.6); }
  if (shop && t == t3.z) {
    // Shelves of boxes, bottles and books: each shop has its own trade and its own colours.
    float shelf = floor(h.y * 5.0), wd = 9.0 + floor(fract(rn * 31.0 + shelf * 0.37) * 14.0), cell = floor(h.x * wd * wide), q = fract(sin(cell * 91.7 + shelf * 37.3 + rn * 531.0) * 43758.5), e = fract(h.y * 5.0), tall = 0.45 + 0.42 * fract(q * 7.3);
    vec3 trade = mix(vec3(0.42, 0.30, 0.18), mix(vec3(0.34, 0.12, 0.09), vec3(0.12, 0.20, 0.27), step(0.5, fract(rn * 23.0))), fract(q * 13.0)); trade = mix(trade, vec3(0.62, 0.58, 0.50), step(0.62, fract(q * 29.0))) * (0.55 + 0.7 * fract(q * 3.1));
    wall = mix(vec3(0.075, 0.06, 0.045), trade, step(0.1, e) * step(e, tall) * step(0.07, fract(h.x * wd * wide)) * step(0.1, q)); if (e < 0.1) wall = vec3(0.24, 0.18, 0.12); wall *= 0.6 + 0.6 * smoothstep(0.0, 1.0, h.y);
  }
  inside = wall * exp(-h.z * 0.9);
  // From above every room shows the same corner of floor, cut across the pane: there, glass gives back the sky instead.
  inside = mix(inside, shop ? vec3(0.20, 0.17, 0.13) * (0.7 + 0.6 * wf.y) : mix(vec3(0.20, 0.27, 0.34), vec3(0.50, 0.60, 0.68), wf.y * 0.55 + rn * 0.4), uVivid * (shop ? 0.6 : 0.86));
  float cloth = step(0.5, fract(rn * 7.0)) * step(0.27, abs(wf.x - 0.5)) * (shop ? 0.0 : 1.0); if (fract(rn * 3.7) > 0.86 && !shop) cloth = step(0.45, wf.y);
  inside = mix(inside, vec3(0.58, 0.55, 0.49) * (0.75 + 0.25 * sin(wf.x * 90.0)), cloth);
  // The reveal of the wall throws its shadow on the top of the glass.
  inside *= 1.0 - 0.45 * smoothstep(0.72, 1.0, wf.y); float day = 1.0 - uNight;
  diffuseColor.rgb = mix(diffuseColor.rgb, inside * mix(0.16, 0.34 + 0.2 * uVivid, day) * (shop ? 1.5 : 1.0), pane); vec2 warp = (vec2(rn, fract(rn * 11.0)) - 0.5) * 0.05 + (texture2D(uNoise, gUv * 0.9).rg - 0.5) * 0.02; gRel = mix(gRel, vec3(warp, 0.04), pane);
  lamp = pane * open1 * (0.45 + rn * 0.6);
}`;
/**
 * Boulders and pebbles: photographed rock on every side, moss or snow on top. `o`: another picture (its number, times it
 * repeats), with the colours of the vertices and more or less moss, for walls, sandbags and barriers.
 */
export function boulder(color?: string, o?: { layer: number; scale: number; moss: number }) {
  const m = new T.MeshStandardMaterial({ roughness: 0.95, color: color ?? '#ffffff', vertexColors: !!o }),
    { layer, scale, moss } = o ?? { layer: 12, scale: 3, moss: 1 };
  m.customProgramCacheKey = () => `boulder${o ? `${layer}-${scale}-${moss}` : ''}`;
  m.onBeforeCompile = (s) => {
    bind(s);
    Object.assign(s.uniforms, { uSnow: uni.snow, uWet: uni.wet, uLine: uni.line });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vRock, vTurn, vWay; varying float vHigh; uniform vec2 uLine;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRock = position; vTurn = normal; vWay = normal; vHigh = 0.0;
        #ifdef USE_INSTANCING
        vRock *= length(instanceMatrix[1].xyz); vRock += fract(instanceMatrix[3].xyz * 0.37) * 3.0; vWay = mat3(instanceMatrix) * normal; vHigh = smoothstep(uLine.x, uLine.x + 1.0, instanceMatrix[3].y);
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vRock, vTurn, vWay; varying float vHigh; uniform float uSnow, uWet; uniform sampler2D uNoise;',
      )
      .replace('#include <normalmap_pars_fragment>', `#include <normalmap_pars_fragment>\n${SHOT}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec3 n = abs(normalize(vTurn)), r1; gUv = (n.y > 0.6 ? vRock.xz : n.x > n.z ? vRock.zy : vRock.xy) * ${scale.toFixed(2)}; vec3 c = shot(${layer}, gUv, r1); float up = normalize(vWay).y, k = texture2D(uNoise, gUv * 0.4).r;
          diffuseColor.rgb = c * ${o ? 'diffuseColor.rgb' : 'mix(vec3(dot(MEAN[12], vec3(0.2126, 0.7152, 0.0722))), MEAN[12], 0.3)'} * (0.75 + 0.5 * k) * (0.72 + 0.4 * smoothstep(-0.2, 0.8, up)); gRel = r1 * vec3(1.8, 1.8, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.095, 0.115, 0.035), smoothstep(0.55, 0.9, up) * smoothstep(0.5, 0.62, k) * ${(0.7 * moss).toFixed(2)});
          diffuseColor.rgb *= 1.0 - uWet * 0.35; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.92), max(uSnow, vHigh) * smoothstep(0.35, 0.75, up)); }`,
      )
      .replace('#include <roughnessmap_fragment>', FEEL.rough)
      .replace('#include <normal_fragment_maps>', FEEL.bump);
  };
  return m;
}
/** Photographed twin of `lit()`. `side`: both faces are seen. `sleek`: varnished steel, for vehicles. */
export function walls(o: T.MeshStandardMaterialParameters = {}, sleek = false) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, ...o });
  m.customProgramCacheKey = () => (sleek ? 'steel' : 'walls');
  if (sleek) m.defines = { ...m.defines, SLEEK: '' };
  m.onBeforeCompile = (s) => {
    bind(s);
    Object.assign(s.uniforms, {
      uNight: uni.night,
      uTurf: uni.turf,
      uTurfK: uni.turfK,
      uSnow: uni.snow,
      uWet: uni.wet,
      uTime: uni.time,
      uAwake: uni.awake,
      uHour: uni.hour,
      uRest: uni.rest,
      uRelief: uni.relief,
      uNames: { value: shopNames() },
      uVivid: uni.vivid,
      uGrove: uni.grove,
      uCrop: uni.crop,
      uSoil: uni.soil,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float glow; attribute vec3 win; varying float vGlow; varying vec3 vWin, vN0, vL, vRay; varying vec2 vG; uniform vec3 uGrove, uCrop;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGlow = glow; vWin = win; vN0 = normal; vL = position;
        ${YEAR}
        { mat4 q = modelMatrix;
          #ifdef USE_INSTANCING
          q = q * instanceMatrix;
          #endif
          vG = (q * vec4(position, 1.0)).xz;
          vRay = transpose(mat3(q)) * ((q * vec4(position, 1.0)).xyz - cameraPosition);
          if (win.z < -0.2 && win.z > -0.4) { vWin.z = 0.0; if (distance((q * vec4(position, 1.0)).xz, uGrove.xy) < uGrove.z - 0.2) transformed = vec3(0.0, -90.0, 0.0); } }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uNight, uAwake, uHour, uTurfK, uSnow, uWet, uVivid, uTime; uniform vec3 uTurf; uniform sampler2D uSoil; varying float vGlow; varying vec3 vWin, vN0, vL, vRay; varying vec2 vG; float lamp = 0.0;${NOISE}${MEADOW}${FACADE}${WRAP}${THATCH}${CLAD}`,
      )
      .replace('#include <normalmap_pars_fragment>', `#include <normalmap_pars_fragment>\n${SHOT}${SWARD}`)
      .replace('#include <color_fragment>', WALLS)
      .replace('#include <roughnessmap_fragment>', FEEL.rough)
      .replace('#include <normal_fragment_maps>', FEEL.bump)
      .replace(
        '#include <lights_physical_fragment>',
        // Two sheets of glass mirror twice as much as a polished stone.
        `#include <lights_physical_fragment>
        material.specularColor = mix(material.specularColor, vec3(0.13), pane);
        // Through a hole one sees no reflection, only the dark.
        if (vGlow > 0.119 && vGlow < 0.121 && max(vColor.r, vColor.g) < 0.02) { material.specularColor = vec3(0.0); material.specularF90 = 0.0; }
        ${SUNLIT}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += max(vGlow, 0.0) * (1.0 - pane) * uNight * mix(vec3(1.0, 0.72, 0.36), diffuseColor.rgb, 0.35) * 1.25 + lamp * uNight * bulb * (inside * 2.2 + 0.12) + sign3 * uNight * 0.8;`,
      );
  };
  return m;
}

/** Meadow, bare earth, sand and rock, chosen from the colour the map gives to the land. */
export function land(map: T.Texture) {
  const m = new T.MeshStandardMaterial({ map });
  m.customProgramCacheKey = () => 'land';
  m.onBeforeCompile = (s) => {
    bind(s);
    Object.assign(s.uniforms, {
      uSnow: uni.snow,
      uWet: uni.wet,
      uHole: uni.hole,
      uAir: uni.air,
      uVivid: uni.vivid,
      uLine: uni.line,
      uDug: uni.dug,
      uPit: uni.pit,
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW; varying float vUp, vH; varying vec3 vN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvW = position.xz; vUp = normal.y; vH = position.y; vN = normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vW; varying float vUp, vH; varying vec3 vN; uniform float uSnow, uWet, uVivid; uniform vec4 uHole; uniform vec3 uAir; uniform sampler2D uDug, uPit;${NOISE}${MEADOW}${HEIGHTS}`,
      )
      .replace('#include <normalmap_pars_fragment>', `#include <normalmap_pars_fragment>\n${SHOT}${SWARD}`)
      .replace('#include <colorspace_fragment>', HAZE)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${HOLE}
        ${OPEN}
        ${DUG}
        gUv = vW; vec3 paint = mix(diffuseColor.rgb, vec3(0.20, 0.125, 0.065), dug); float lm = dot(paint, vec3(0.2126, 0.7152, 0.0722)), big = fbm(vW * 0.16), mid = fbm(vW * 1.3 + 11.0);
        float herb = smoothstep(0.03, 0.10, paint.g - paint.b) * smoothstep(1.10, 0.98, paint.r / max(0.01, paint.g)), warm = paint.r - paint.b;
        float stone = (1.0 - smoothstep(0.05, 0.13, paint.g - paint.b)) * smoothstep(0.995, 0.93, vUp) * (1.0 - herb), beach = (1.0 - herb) * smoothstep(0.30, 0.42, lm) * smoothstep(0.05, 0.12, warm) * (1.0 - stone);
        diffuseColor.rgb = sward(paint, vW, herb, mid, gRel);
        if (stone > 0.01) { vec3 rr, q = wild(12, vW, rr); diffuseColor.rgb = mix(diffuseColor.rgb, q * mix(vec3(lm) * 0.7, MEAN[12], 0.3), stone); gRel = mix(gRel, rr * vec3(1.6, 1.6, 1.0), stone); }
        if (beach > 0.01) { vec3 rr, q = wild(14, vW, rr); diffuseColor.rgb = mix(diffuseColor.rgb, q * mix(paint * 0.75, MEAN[14] * 1.5, 0.5), beach); gRel = mix(gRel, rr, beach); }
        diffuseColor.rgb *= 0.78 + big * 0.42; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.22, 1.02, 0.72), smoothstep(0.5, 0.75, fbm(vW * 0.33 + 40.0)) * (0.5 - uVivid * 0.2) * herb);
        // From above: damp hollows of dark tall grass, dry rises gone to straw, tufts the herds leave. One field is never one green.
        if (uVivid * herb > 0.01) { float wetland = fbm(vW * 0.21 + 71.0), tuft = fbm(vW * 2.7 + 5.0), k = uVivid * herb;
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.76, 0.62), smoothstep(0.47, 0.66, wetland + (tuft - 0.5) * 0.16) * 0.75 * k);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(1.26, 1.06, 0.80), smoothstep(0.50, 0.30, wetland + (tuft - 0.5) * 0.2) * 0.6 * k);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.84, 0.72), smoothstep(0.54, 0.68, tuft) * 0.55 * k); }
        vec3 high = vH > 2.2 || (vH > 0.6 && vN.y < 0.86) ? heights(vW, vH, normalize(vN)) : vec3(0.0);
        if (high.x > 0.01) { vec3 rr, q = wild(12, vW * 0.7, rr); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.0), q, 0.8) * strata(vW, vH, high.z), high.x); gRel = mix(gRel, rr * vec3(1.8, 1.8, 1.0), high.x); }
        gRel.z = max(gRel.z, 0.8); // Snow of the summits is painted on the map; it thins out into patches, and never holds on a cliff.
        float ice = smoothstep(0.30, 0.56, paint.b + (mid - 0.5) * 0.3) * smoothstep(0.86, 0.96, paint.b / max(0.01, paint.r));
        float white = max(max(drift(vW, uSnow) * smoothstep(0.55, 0.85, vUp), high.y), ice * smoothstep(0.42, 0.68, vUp + (big - 0.5) * 0.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.88, 1.08) * (0.93 + mid * 0.1), white); gRel = mix(gRel, vec3(gRel.xy * 0.35, 0.65), white);
        float pool = uWet * smoothstep(0.985, 0.997, vUp) * smoothstep(0.58, 0.68, fbm(vW * 0.9 + 5.0)) * (1.0 - white); diffuseColor.rgb *= 1.0 - uWet * 0.25 - pool * 0.4; gRel = mix(vec3(gRel.xy, gRel.z * (1.0 - uWet * 0.25)), vec3(0.0, 0.0, 0.05), pool);`,
      )
      .replace('#include <roughnessmap_fragment>', FEEL.rough)
      .replace(
        '#include <normal_fragment_maps>',
        `${FEEL.bump}
        if (high.x + high.y > 0.02) { float e = 0.10, a = cliffs(vW, vH); vec2 g = vec2(cliffs(vW + vec2(e, 0.0), vH) - a, cliffs(vW + vec2(0.0, e), vH) - a) / e;
          normal = normalize(normal - (viewMatrix * vec4(g.x, 0.0, g.y, 0.0)).xyz * mix(0.55 * high.x, 0.13, high.y)); }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        // Grass and earth drink the light; only standing water mirrors it.
        '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(0.12, 1.0, smoothstep(0.5, 0.1, gRel.z));\n' +
          SUNLIT,
      );
  };
  return m;
}

/** Streets: the drawing of the lanes comes from the map, the asphalt and the slabs from photographs. */
export function street(o: T.MeshStandardMaterialParameters) {
  const m = new T.MeshStandardMaterial(o);
  m.customProgramCacheKey = () => 'street';
  m.onBeforeCompile = (s) => {
    bind(s);
    Object.assign(s.uniforms, { uSnow: uni.snow, uWet: uni.wet, uWear: uni.wear, uHole: uni.hole, uTorn: uni.torn });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vW; uniform float uSnow, uWet; uniform vec4 uHole; uniform sampler2D uTorn;${NOISE}${WEAR}`,
      )
      .replace('#include <normalmap_pars_fragment>', `#include <normalmap_pars_fragment>\n${SHOT}`)
      .replace(
        '#include <color_fragment>',
        `${TORN}
        #include <color_fragment>
        ${LANE}
        gUv = vW; if (diffuseColor.r < 0.0005 && diffuseColor.g > 0.3) { diffuseColor.rgb = ballast(vW, diffuseColor.b, uSnow, uWet); gRel = vec3(0.0, 0.0, 0.95); }
        else if (diffuseColor.b < 0.0005 && diffuseColor.g > 0.3) {
        vec3 rt, d = wild(10, vW * 1.6, rt); float e = diffuseColor.r; diffuseColor.rgb = trail(vW, e, uSnow) * mix(vec3(1.0), d, 0.75) * (1.0 - uWet * 0.42); gRel = vec3(rt.xy * 1.3, mix(0.95, 0.5, uWet * smoothstep(0.2, 0.0, abs(e - 0.5))));
        } else { vec3 k = diffuseColor.rgb; float gold = smoothstep(0.12, 0.35, k.r - k.b), lm = k.g;
        float line = max(gold, smoothstep(0.62, 0.74, lm)), walk = smoothstep(0.38, 0.46, lm) * (1.0 - line), kerb = smoothstep(0.17, 0.22, lm) * (1.0 - walk) * (1.0 - line);
        vec3 ra, rw, a = shot(0, vW, ra), a2 = shot(0, vW.yx * 0.27 + 0.4, rw); a = mix(a, a2, 0.35); vec3 w = shot(1, vW, rw);
        float wear = fbm(vW * 1.1), blot = fbm(vW * 0.35 + 7.0);
        // Patches of newer asphalt, oil in the middle of the lanes. Cracks come with age only.
        vec3 tar = a * MEAN[0] * (0.85 + lm * 3.0) * (0.75 + blot * 0.5);
        vec3 old = spent(vW, max(fwidth(vW.x), fwidth(vW.y))); tar *= 1.0 + old.x * 0.5 - old.y * 0.62; tar = mix(tar, vec3(0.12, 0.095, 0.07) * (0.5 + a.g * 0.5), old.z);
        vec3 slab = w * MEAN[1] * 1.25 * (0.72 + blot * 0.45); diffuseColor.rgb = mix(tar, slab, walk); gRel = mix(ra, rw, walk);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.265, 0.25) * (0.7 + wear * 0.5), kerb); gRel.xy *= 1.0 - kerb * 0.6;
        float paint = line * smoothstep(0.26, 0.42, wear + (a.g - 1.0) * 0.12 + 0.1 - old.x * 0.34 - old.z); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.60, 0.59, 0.56), vec3(0.56, 0.36, 0.05), gold) * (0.75 + 0.25 * a.g), paint * 0.92);
        float white = clamp(uSnow * (walk * 1.1 + 0.25 + kerb + packed(vW)) * (0.5 + wear), 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.88, 1.08), white); gRel.z = mix(gRel.z, 0.65, white);
        // Rain: dark, shiny, with puddles that mirror the façades of the sky.
        float pool = uWet * smoothstep(0.52, 0.62, fbm(vW * 0.75 + 5.0)) * (1.0 - white); diffuseColor.rgb *= 1.0 - uWet * 0.38; gRel = mix(vec3(gRel.xy * (1.0 - uWet * 0.4), mix(gRel.z, 0.28, uWet)), vec3(0.0, 0.0, 0.05), max(pool, uWet * old.z * (1.0 - white))); }
        ${LAID}`,
      )
      .replace('#include <roughnessmap_fragment>', FEEL.rough)
      .replace('#include <normal_fragment_maps>', FEEL.bump);
  };
  return m;
}
/** Earth turned over by the machines, on top of `land`: see `soilMat`. */
export const EARTH = `{ float lump = fbm(vW * 9.0), vein = fbm(vW * 2.1 + 5.0), bare = smoothstep(0.15, 0.7, vSoil.g + (lump - 0.5) * 0.5);
  vec3 r1, r2, a = wild(10, vW * 1.7, r1), b = wild(11, vW * 1.4, r2); float grit = smoothstep(0.55, 0.72, vein) * 0.75;
  vec3 earth = mix(a * MEAN[10] * 1.7, b * MEAN[11] * 0.32, grit) * (0.75 + lump * 0.5);
  // Layers of the ground, in the walls of a dig: humus full of roots, ochre clay, sand, gravel, rock.
  { float low = max(0.0, -vSoil.a), heap = smoothstep(0.25, 0.8, kind.y), wall = max(smoothstep(0.004, 0.02, low), heap), thin = fbm(vec2(vW.x + vW.y, low * 30.0) * vec2(2.0, 1.0)), d = kind.x + (thin - 0.5) * 0.1;
    vec3 clay = a * vec3(0.30, 0.165, 0.062) * (0.8 + thin * 0.5), sand = a * vec3(0.44, 0.31, 0.17) * (0.85 + thin * 0.3), rock = b * MEAN[11] * (0.24 + thin * 0.2);
    vec3 bed = mix(a * vec3(0.048, 0.032, 0.02) * (0.7 + lump * 0.7), clay, smoothstep(0.06, 0.34, d)); bed = mix(bed, sand, smoothstep(0.46, 0.6, d)); bed = mix(bed, b * MEAN[11] * 0.42, smoothstep(0.7, 0.82, d + (lump - 0.5) * 0.06)); bed = mix(bed, rock, smoothstep(0.9, 0.98, d));
    earth = mix(earth, bed, wall); }
  earth *= 1.0 - vSoil.b * 0.55;
  diffuseColor.rgb = mix(diffuseColor.rgb, earth, bare); gRel = mix(gRel, mix(r1, r2, grit) * vec3(1.5, 1.5, 1.0), bare); gRel.z = mix(gRel.z, 0.35, vSoil.b * bare * 0.8); roughnessFactor = clamp(gRel.z, 0.03, 1.0); }`;

// --- Changing the materials of the scene ---
/** `make`: the photographed twin of a material of the map, built the first time it is needed. */
export function twin(m: T.Material, make: () => T.Material) {
  m.userData.make = make;
  return m;
}
export function swap(root: T.Object3D, on: boolean) {
  root.traverse((o) => {
    const h = o as T.Mesh,
      m = h.material as T.Material | undefined;
    if (!m?.userData) return;
    if (on && m.userData.make) {
      if (!m.userData.twin) {
        const t: T.Material = m.userData.make();
        t.userData.flat = m;
        // Kept outside `userData.make`: a material copied by three.js would otherwise copy its twin.
        m.userData.twin = t;
      }
      h.material = m.userData.twin;
    } else if (!on && m.userData.flat) h.material = m.userData.flat;
  });
}

// --- Sky ---
export const SKIES = ['fair', 'grey', 'dusk', 'night'] as const;
const blank = new T.DataTexture(new Uint8Array([110, 125, 140, 255]), 1, 1);
blank.needsUpdate = true;
/** Two skies and how far the second one has come; `turn`: where the sun stands. */
export const sky = {
  a: { value: blank as T.Texture },
  b: { value: blank as T.Texture },
  mix: { value: 0 },
  turn: { value: 0 },
  /** 0 on the map: the painted sky of `look.ts` stays. */
  on: { value: 0 },
  dim: { value: 1 },
  /** 1 when the disc of the sun shows. */
  clear: { value: 1 },
};
/** `dome(ray, blur)`: light of the sky in this direction. */
export const DOME = `
uniform sampler2D uSkyA, uSkyB; uniform float uSkyMix, uSkyTurn, uSkyDim;
vec3 dome(vec3 d, float blur) {
  vec2 u = vec2(0.5 + (atan(d.x, d.z) - uSkyTurn) / 6.283185, 1.0 - (1.570796 - asin(clamp(d.y, -0.17, 1.0))) / 3.141593 * ${(1024 / 544).toFixed(6)});
  vec3 a = textureLod(uSkyA, u, blur).rgb, b = textureLod(uSkyB, u, blur).rgb; a = min(a * a, vec3(0.985)); b = min(b * b, vec3(0.985));
  return mix(a / (1.0 - a), b / (1.0 - b), uSkyMix) * uSkyDim;
}`;
export const skyUniforms = {
  uSkyA: sky.a,
  uSkyB: sky.b,
  uSkyMix: sky.mix,
  uSkyTurn: sky.turn,
  uSkyDim: sky.dim,
};
const skies = new Map<string, T.Texture>();
/** Asks for a sky; the change is gradual, and nothing moves until the picture is there. Returns true while it changes. */
export function weather(name: (typeof SKIES)[number], dt: number): boolean {
  let t = skies.get(name);
  if (!t) {
    t = blank;
    skies.set(name, t);
    new T.TextureLoader().load(`/real/sky/${name}.webp`, (q) => {
      q.wrapS = T.RepeatWrapping;
      q.colorSpace = T.NoColorSpace;
      q.anisotropy = 4;
      skies.set(name, q);
    });
  }
  if (t === blank) return false;
  sky.on.value = 1;
  if (sky.a.value === blank) sky.a.value = sky.b.value = t;
  if (sky.mix.value >= 1) {
    sky.a.value = sky.b.value;
    sky.mix.value = 0;
  }
  if (sky.a.value === t && sky.mix.value === 0) {
    sky.b.value = t;
    return false;
  }
  if (sky.mix.value === 0) sky.b.value = t;
  sky.mix.value = Math.min(1, sky.mix.value + dt * 0.4);
  return true;
}
/** The sky itself: always around the eye, behind everything, with the disc of the sun. */
export function vault() {
  const m = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms: { ...skyUniforms, uSun: uni.sun, uSunC: uni.sunC, uNight: uni.night, uOn: sky.on, uClear: sky.clear },
      vertexShader:
        'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uSun, uSunC; uniform float uNight, uOn, uClear; ${DOME}
      void main() { if (uOn < 0.5) discard; vec3 d = normalize(vD); float s = max(0.0, dot(d, uSun));
        gl_FragColor = vec4(dome(d, 0.0) + uSunC * (1.0 - uNight) * uClear * (smoothstep(0.99955, 0.9998, s) * 9.0 + pow(s, 900.0) * 0.8 + pow(s, 60.0) * 0.12), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
let air: { r: T.WebGLRenderer; make: () => T.WebGLRenderTarget } | null = null;
/**
 * What the sky pours on everything, and what glass and paint mirror of it. Its programs are made while the game loads, and
 * kept: asked for later, they had to wait for everything else the card was preparing, and the picture stopped for seconds.
 */
export function ambience(r: T.WebGLRenderer) {
  if (air?.r === r) return air.make();
  const s = new T.Scene(),
    ball = new T.Mesh(
      new T.SphereGeometry(10, 48, 32),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { ...skyUniforms, uSun: uni.sun, uNight: uni.night },
        vertexShader:
          'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uNight; ${DOME}
        void main() { vec3 d = normalize(vD), c = min(dome(d, 2.0), vec3(6.0)), low = dome(vec3(d.x, 0.3, d.z), 6.0) * vec3(0.30, 0.28, 0.22) + vec3(0.10, 0.085, 0.06) * (1.0 - uNight);
          c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.62) * vec3(1.03, 1.0, 0.96);
          gl_FragColor = vec4(mix(low, c, smoothstep(-0.04, 0.02, d.y)), 1.0); }`,
      }),
    );
  s.add(ball);
  const p = new T.PMREMGenerator(r);
  air = { r, make: () => p.fromScene(s, 0) };
  return air.make();
}
