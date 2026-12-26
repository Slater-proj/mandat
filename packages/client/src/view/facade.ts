/**
 * What makes two facades differ without one more triangle: balconies, flower boxes, shop signs, stains of age, and lamps of
 * several colours behind the windows. Shared by the materials of the map (view.ts) and those of the ultra quality (real.ts).
 */
import * as T from 'three';
import { uni } from './look.ts';

/** Capital letters, five rows of five dots each, as whole numbers a shader can read: first row and first dot lowest. */
const FONT: Record<string, string> = {
  A: '.###.#...#######...##...#',
  B: '####.#...#####.#...#####.',
  C: '.#####....#....#.....####',
  D: '####.#...##...##...#####.',
  E: '######....####.#....#####',
  F: '######....####.#....#....',
  G: '.#####....#..###...#.####',
  H: '#...##...#######...##...#',
  I: '.###...#....#....#...###.',
  J: '..###...#....#.#..#..##..',
  K: '#..#.#.#..##...#.#..#..#.',
  L: '#....#....#....#....#####',
  M: '#...###.###.#.##...##...#',
  N: '#...###..##.#.##..###...#',
  O: '.###.#...##...##...#.###.',
  P: '####.#...#####.#....#....',
  R: '####.#...#####.#..#.#...#',
  S: '.#####.....###.....#####.',
  T: '#####..#....#....#....#..',
  U: '#...##...##...##...#.###.',
  V: '#...##...##...#.#.#...#..',
  X: '#...#.#.#...#...#.#.#...#',
  Y: '#...#.#.#...#....#....#..',
  Z: '#####...#...#...#...#####',
};
const GLYPHS = Array.from({ length: 32 }, (_, i) =>
  [...(FONT[String.fromCharCode(65 + i)] ?? '')].reduce((n, c, j) => n + (c === '#' ? 2 ** j : 0), 0),
);
/** Invented names of at most five letters, five bits each, their length above. */
const NAMES = (
  'LUNA NOVA ORSO MIRA VELA ALMA ZEPHY KOBA TILLY BRIO OLMO SAFRA PIXEL MODE CAFE SPORT PHOTO BIJOU RETRO VINYL ' +
  'ROMY ELIA FJORD TEMPO CORAL NEMO POLKA RUBIS OPTIC DANDY LILY GUSTO'
)
  .split(' ')
  .map((w) => [...w].reduce((n, c, i) => n + (c.charCodeAt(0) - 65) * 32 ** i, 0) + w.length * 2 ** 25);

/** `bulb`: colour of the light behind this window. `sign`: light given by a shop sign. */
export const FACADE = `
uniform float uRelief;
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
const int GLYPHS[32] = int[32](${GLYPHS.join(', ')});
const int NAMES[${NAMES.length}] = int[${NAMES.length}](${NAMES.join(', ')});
// Is this point of the board painted? x: in letters from the start of the name; y: 0 at their foot, 1 at their top.
float inked(int name, float many, float x, float y) {
  if (x <= 0.0 || x >= many || y <= 0.0 || y >= 1.0) return 0.0;
  int glyph = GLYPHS[(name >> (int(x) * 5)) & 31]; vec2 dot5 = vec2(fract(x) * 6.0, (1.0 - y) * 5.0);
  return dot5.x < 5.0 ? float((glyph >> (int(dot5.y) * 5 + int(dot5.x))) & 1) : 0.0;
}
// Name board over a shop: two bays wide, painted letters, lit from inside after dark.
vec3 board(vec3 wall, vec2 c, vec2 f, vec2 fw, float house) {
  // Upstairs, a department store has windows but no second name.
  if (c.y > 0.5) return wall;
  float shop = floor(c.x / 2.0), u = (mod(c.x, 2.0) + f.x) / 2.0, id = house * 3.7 + shop * 11.3;
  float on = step(0.735, f.y) * step(f.y, 0.95) * step(0.04, u) * step(u, 0.96); if (on < 0.5) return wall;
  vec3 back = paintOf(fh(id)), ink = back.r > 0.5 ? vec3(0.05, 0.045, 0.04) : fh(id + 1.0) < 0.6 ? vec3(0.80, 0.75, 0.62) : vec3(0.85, 0.60, 0.14);
  // Names of shops that exist nowhere, in letters five dots wide and five high.
  int name = NAMES[int(fh(id + 2.0) * ${NAMES.length}.0) % ${NAMES.length}]; float many = float(name >> 25);
  float x = (u - 0.5) / 0.036 + many * 0.5, y = (f.y - 0.762) / 0.105; vec2 px = vec2(fw.x / 0.072, fw.y / 0.105) * 0.25;
  // Four looks at each pixel, and a plain stripe once the letters are smaller than that.
  float letter = (inked(name, many, x - px.x, y - px.y) + inked(name, many, x + px.x, y - px.y) + inked(name, many, x - px.x, y + px.y) + inked(name, many, x + px.x, y + px.y)) * 0.25;
  letter = mix(letter, step(0.0, x) * step(x, many) * step(0.0, y) * step(y, 1.0) * 0.5, smoothstep(0.35, 0.8, max(px.x * 24.0, px.y * 20.0) * 0.25)); sign3 = mix(back * 0.35, ink, letter) * (0.5 + 0.7 * step(0.35, fh(id + 5.0)));
  return mix(back, ink, letter);
}
// Who is at home and up at this hour. Each window has its own: one gets up at six, another reads until two, some are away.
uniform float uRest;
float litAt(float rn, float kd, float h) {
  float t = h < 4.5 ? h + 24.0 : h, e = 0.012, a = fh(rn * 13.0), b = fh(rn * 29.0), c = fh(rn * 37.0), on;
  if (kd > 1.5 && kd < 2.5) on = smoothstep(0.0, e, t - 6.8 - 1.9 * a) * (1.0 - smoothstep(0.0, e, t - 17.4 - 4.2 * b * b)) * (1.0 - uRest * step(0.05, c)) + step(0.965, c) * step(22.0, t);
  else if (kd > 2.5 && kd < 3.5) on = smoothstep(0.0, e, t - 7.0 - 2.0 * a) * (1.0 - smoothstep(0.0, e, t - 19.0 - 2.5 * b)) + step(0.55, c) * 0.35;
  else {
    float home = 16.8 + 3.6 * a, bed = 21.3 + 4.2 * b, wake = 5.3 + 2.0 * c;
    on = smoothstep(0.0, e, t - home) * (1.0 - smoothstep(0.0, e, t - bed)) + smoothstep(0.0, e, t - wake) * (1.0 - smoothstep(0.0, e, t - wake - 0.6 - 1.6 * a));
    // Somebody gets up for a glass of water; somebody else cannot sleep.
    on = max(on, max(step(0.986, fh(rn * 71.0 + floor(h * 8.0) * 3.7)), step(0.975, fh(rn * 53.0)))); on *= step(0.10, fh(rn * 61.0));
  }
  return clamp(on, 0.0, 1.0);
}
// Warm lamps mostly, some white ones, a lampshade here and there, and the changing blue of a screen.
vec3 bulbOf(float rn, float time) {
  float q = fh(rn * 41.0);
  return q < 0.52 ? vec3(1.0, 0.68, 0.34) : q < 0.76 ? vec3(0.92, 0.80, 0.60) : q < 0.88 ? vec3(0.95, 0.46, 0.20) : vec3(0.30, 0.48, 0.85) * (0.7 + 0.3 * sin(time * 3.1 + rn * 90.0) * sin(time * 7.3 + rn * 40.0));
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
