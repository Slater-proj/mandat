/**
 * What makes two facades differ without one more triangle: balconies, flower boxes, shop signs, stains of age, and lamps of
 * several colours behind the windows. Shared by the materials of the map (view.ts) and those of the ultra quality (real.ts).
 */
import * as T from 'three';
import { SHEET } from './lettering.ts';
import { uni } from './look.ts';

/** `bulb`: colour of the light behind this window. `sign`: light given by a shop sign. */
export const FACADE = `
uniform float uRelief; uniform sampler2D uNames;
vec3 bulb = vec3(1.0, 0.70, 0.36), sign3 = vec3(0.0);
// Shutters of a house: one colour for the whole of it, drawn from that of its walls.
vec3 shutterOf(vec3 wall) { float pot = fract(dot(wall, vec3(91.7, 47.3, 73.1))); return pot < 0.24 ? vec3(0.2, 0.42, 0.45) : pot < 0.42 ? vec3(0.13, 0.27, 0.17) : pot < 0.58 ? vec3(0.09, 0.2, 0.38) : pot < 0.72 ? vec3(0.32, 0.08, 0.06) : pot < 0.86 ? vec3(0.3, 0.17, 0.09) : vec3(0.62, 0.6, 0.55); }
// The same draw on the processor and on the card: whole numbers only, see lot() in relief.ts.
float lot(float a, float b) { return mod(a * 37.0 + b * 17.0 + 11.0, 101.0) / 101.0; }
float fh(float x) { return fract(sin(x * 91.345 + 4.7) * 47453.5453); }
vec3 paintOf(float q) { return q < 0.17 ? vec3(0.42, 0.05, 0.04) : q < 0.34 ? vec3(0.03, 0.17, 0.12) : q < 0.5 ? vec3(0.03, 0.09, 0.26) : q < 0.66 ? vec3(0.05, 0.05, 0.055) : q < 0.82 ? vec3(0.62, 0.36, 0.05) : vec3(0.33, 0.06, 0.20); }
// c, f: bay and floor, and the place in it. house: number of the building. dx: distance to the middle of the bay. far: 1 when too small to see.
vec3 dress(vec3 wall, float kd, vec2 c, vec2 f, vec2 fw, float dx, float far, float house, float rn, vec3 r) {
  float near = 1.0 - far, age = fh(house * 0.71), live = kd < 1.5 || (kd > 3.5 && kd < 4.5) ? 1.0 : 0.0;
  // Rain streaks below the sills, and damp rising from the pavement, on the walls nobody repaints.
  float streak = fh(floor((c.x + f.x) * 9.0) + house) * smoothstep(r.y, r.y - 0.3, f.y) * step(f.y, r.y) * step(dx, r.x + 0.06);
  wall *= 1.0 - near * smoothstep(0.45, 1.0, age) * (streak * 0.34 + (c.y < 0.5 ? smoothstep(0.35, 0.0, f.y) * 0.25 : 0.0));
  if (live > 0.5 && c.y > 0.5) {
    // Whole columns of balconies on some houses, a few alone on others.
    float col = step(0.62, lot(c.x, house)) * step(0.42, lot(house, 3.0)), has = max(col, step(0.94, lot(c.x + c.y * 13.0, house))) * (kd < 1.5 ? 1.0 : 0.0) * near * step(uRelief, 0.5);
    float on = has * (1.0 - smoothstep(0.37, 0.37 + fw.x, dx));
    if (on > 0.0) {
      float fine = 1.0 - smoothstep(0.02, 0.075, fw.x), bar = mix(0.45, step(0.5, fract(f.x * 17.0)), fine), top = step(0.40, f.y) * step(f.y, 0.45), rail = step(0.12, f.y) * step(f.y, 0.45), slab = step(0.05, f.y) * step(f.y, 0.12), under = smoothstep(-0.02, 0.05, f.y) * step(f.y, 0.05);
      vec3 iron = fh(house * 2.3) < 0.6 ? vec3(0.035, 0.04, 0.045) : vec3(0.55, 0.54, 0.51);
      wall = mix(wall, iron, on * max(top, rail * bar * 0.85)); wall = mix(wall, vec3(0.50, 0.48, 0.44), on * slab); wall *= 1.0 - on * under * 0.5;
      // Washing, a plant or a cloth hangs there.
      float q = fh(rn * 131.0); if (q > 0.72) { float w = step(abs(f.x - 0.36 - 0.28 * fh(rn * 17.0)), 0.09) * step(0.17, f.y) * step(f.y, 0.42); wall = mix(wall, q > 0.86 ? paintOf(fh(rn * 23.0)) * 1.8 : vec3(0.10, 0.24, 0.06), on * w); }
    } else if (fh(rn * 77.0) > 0.80) {
      // Flower box.
      float box = near * step(dx, r.x + 0.03), leaf = fh(floor(f.x * 34.0) + floor(f.y * 34.0) * 7.0 + rn * 99.0);
      wall = mix(wall, vec3(0.24, 0.10, 0.05), box * step(r.y - 0.10, f.y) * step(f.y, r.y - 0.035)); vec3 bloom = leaf > 0.66 ? (rn > 0.5 ? vec3(0.72, 0.05, 0.08) : vec3(0.75, 0.35, 0.55)) : vec3(0.08, 0.24, 0.05);
      wall = mix(wall, bloom, box * step(r.y - 0.035, f.y) * step(f.y, r.y + 0.045 + leaf * 0.03));
    }
  }
  return wall;
}
// Name board over a shop: two bays wide, painted letters, lit from inside after dark.
vec3 board(vec3 wall, vec2 c, vec2 f, vec2 fw, float house) {
  // Upstairs, a department store has windows but no second name.
  if (c.y > 0.5) return wall;
  float shop = floor(c.x / 2.0), u = (mod(c.x, 2.0) + f.x) / 2.0, id = house * 3.7 + shop * 11.3;
  float on = step(0.735, f.y) * step(f.y, 0.95) * step(0.04, u) * step(u, 0.96); if (on < 0.5) return wall;
  vec3 back = paintOf(fh(id)), ink = back.r > 0.5 ? vec3(0.05, 0.045, 0.04) : fh(id + 1.0) < 0.6 ? vec3(0.80, 0.75, 0.62) : vec3(0.85, 0.60, 0.14);
  // One of the names of lettering.ts. A board is about ten times as long as it is high.
  float pick = floor(fh(id + 2.0) * ${SHEET.across * SHEET.down}.0); vec2 at = vec2((u - 0.5) * 1.25 + 0.5, (f.y - 0.735) / 0.215);
  float letter = textureGrad(uNames, (vec2(mod(pick, ${SHEET.across}.0), ${SHEET.down - 1}.0 - floor(pick / ${SHEET.across}.0)) + at) / vec2(${SHEET.across}.0, ${SHEET.down}.0), vec2(fw.x * 0.625 / ${SHEET.across}.0, 0.0), vec2(0.0, fw.y / 0.215 / ${SHEET.down}.0)).r * step(0.0, at.x) * step(at.x, 1.0);
  sign3 = mix(back * 0.35, ink, letter) * (0.5 + 0.7 * step(0.35, fh(id + 5.0)));
  return mix(back, ink, letter);
}
// Who is at home and up at this hour. Each window has its own: one gets up at six, another reads until two, some are away.
// Lamps come on and go off over a few minutes of the town, never all at once: 1 homes, 2 offices, 3 shops.
uniform float uRest;
float litAt(float rn, float kd, float h) {
  float t = h < 4.5 ? h + 24.0 : h, e = 0.07, a = fh(rn * 13.0), b = fh(rn * 29.0), c = fh(rn * 37.0), on;
  // The last one leaves before nine; after that, a lamp forgotten here and there.
  if (kd > 1.5 && kd < 2.5) on = smoothstep(0.0, e, t - 6.8 - 1.9 * a) * (1.0 - smoothstep(0.0, e, t - 17.2 - 3.4 * b * b * b)) * (1.0 - uRest * step(0.04, c)) + step(0.988, c) * step(17.0, t);
  else if (kd > 2.5 && kd < 3.5) on = smoothstep(0.0, e, t - 7.0 - 2.0 * a) * (1.0 - smoothstep(0.0, e, t - 19.0 - 2.5 * b)) + step(0.7, c) * 0.3;
  else {
    float home = 16.8 + 3.2 * a, bed = 21.2 + 2.1 * b + 2.4 * b * b * b, wake = 5.4 + 2.0 * c;
    // One room in two is empty even while they are up. A few lie awake, and it is always the same ones that night.
    on = (smoothstep(0.0, e, t - home) * (1.0 - smoothstep(0.0, e, t - bed)) + smoothstep(0.0, e, t - wake) * (1.0 - smoothstep(0.0, e, t - wake - 0.6 - 1.2 * a)) * 0.9) * step(0.42, fh(rn * 61.0));
    on = max(on, step(0.988, fh(rn * 53.0)) * step(17.0, t));
  }
  return clamp(on, 0.0, 1.0);
}
// The same from afar, when a whole floor is thinner than a pixel. home: share of the homes with a lamp on.
float litFar(float kd, float h, float home) {
  float t = h < 4.5 ? h + 24.0 : h;
  if (kd > 1.5 && kd < 2.5) return 0.012 + 0.9 * smoothstep(6.8, 8.7, t) * (1.0 - smoothstep(17.2, 19.6, t)) * (1.0 - 0.95 * uRest);
  if (kd > 2.5 && kd < 3.5) return 0.09 + 0.85 * smoothstep(7.0, 9.0, t) * (1.0 - smoothstep(19.0, 21.5, t));
  return home;
}
// Warm lamps mostly, some white ones, a lampshade here and there, and the changing blue of a screen.
vec3 bulbOf(float rn, float time) {
  float q = fh(rn * 41.0);
  return q < 0.52 ? vec3(1.0, 0.68, 0.34) : q < 0.76 ? vec3(0.92, 0.80, 0.60) : q < 0.88 ? vec3(0.95, 0.46, 0.20) : vec3(0.30, 0.48, 0.85) * (0.85 + 0.12 * sin(time * 0.9 + rn * 90.0) * sin(time * 1.7 + rn * 40.0));
}
`;
/**
 * Reflection of a street lamp in a wet road: long, trembling, pointing at whoever is looking. The light itself: streetlight.ts.
 */
export const POOL = 3;
export function pools() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uOn: { value: 0 },
      uNight: uni.night,
      uWet: uni.wet,
      uEye: uni.eye,
      uTime: uni.time,
      uNoise: uni.noise,
    },
    vertexShader: `varying vec2 vP, vW; varying float vLit; uniform float uNight, uTime;
void main() { vP = position.xz; vec2 foot = floor(instanceMatrix[3].xz); float own = fract(sin(dot(foot, vec2(12.9898, 78.233))) * 43758.5453), at = 0.12 + own * 0.42;
  // Lamps come on one after the other, and stammer as they do.
  vLit = smoothstep(at, at + 0.10, uNight); if (vLit > 0.02 && vLit < 0.6) vLit *= step(0.4, fract(sin(floor(uTime * 9.0) * 7.1 + own * 50.0) * 4375.5)); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uOn, uWet, uTime; uniform vec3 uEye; uniform sampler2D uNoise; varying vec2 vP, vW; varying float vLit;
void main() {
  float d2 = dot(vP, vP), edge = 1.0 - smoothstep(0.7, ${(POOL / 2).toFixed(1)}, sqrt(d2));
  vec2 way = normalize(uEye.xz + 1e-4); float along = dot(vP, way), across = vP.x * way.y - vP.y * way.x, n = texture2D(uNoise, vW * 0.9 + vec2(0.0, uTime * 0.03)).r;
  float beam = exp(-across * across * mix(420.0, 130.0, smoothstep(0.0, 1.0, along))) * smoothstep(-0.12, 0.06, along) * exp(-max(along, 0.0) * 1.7) * (0.45 + n * 1.1);
  gl_FragColor = vec4((vec3(1.0, 0.78, 0.5) * beam * uWet * 0.85) * edge * uOn * vLit, 1.0);
}`,
  });
}
