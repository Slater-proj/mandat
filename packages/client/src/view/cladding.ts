/**
 * Walls of the ages to come, and those of the bad years: glued timber, glass that makes current, planted walls, tiles
 * that heal, a skin of light; or boards and sheet metal taken from the ruins. All is drawn by the shader over the walls
 * that are already there: not one more triangle. Read by the two sets of materials, see view.ts and real.ts.
 */
import { type BuildingDTO, CONCRETE, type Coat, coatOf, SALVAGE, STONE } from '@mandat/shared';
import * as T from 'three';

/** Numbers of these walls for the shader, after those of mats.ts. */
export const SKINS: Record<Coat | 'salvage' | 'patched', number> = {
  salvage: 15,
  timber: 16,
  solar: 17,
  living: 18,
  ceramic: 19,
  aura: 20,
  patched: 21,
};
/** Standing crops, seen from above and from the side: ears, leaves, clods. Same shader, whatever way they look. */
export const CROP = 22;
/**
 * The same crops through the year, in the vertex shader, after the place and the colour of a corner: young blades in
 * winter, green in spring, ripe in summer, stubble once it is harvested. `uCrop`: height, green, straw, 0 to 1. Earth
 * that is ploughed, darker than any plant, stays as it is.
 */
export const YEAR = `
if (glow < -21.5 && glow > -22.5) {
  float plant = smoothstep(0.10, 0.15, dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  transformed.y = mix(transformed.y, 0.021 + (transformed.y - 0.021) * uCrop.x, plant);
  vColor.rgb = mix(vColor.rgb, vec3(0.16, 0.30, 0.06), uCrop.y * plant);
  vColor.rgb = mix(vColor.rgb, vec3(0.44, 0.32, 0.15), uCrop.z * plant);
}`;
/** Winter, spring, summer, autumn. */
export const CROPS = { tall: [0.16, 0.62, 1, 0.2], green: [0.75, 0.9, 0, 0], straw: [0.1, 0, 0, 0.9] } as const;
/** `clad(skin, place on the wall, paint)`: colour there. `cladFeel`: slope of the relief, then roughness. */
export const CLAD = `
vec3 cladFeel = vec3(0.0, 0.0, 0.7), cladLight = vec3(0.0);
float ch(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
float seam(float x, float w, float fw) { float d = min(fract(x), 1.0 - fract(x)); return (1.0 - smoothstep(w, w + fw * 0.8, d)) * (1.0 - smoothstep(0.35, 0.9, fw)); }
// What a team finds in the rubble: sheets of ribbed metal, half of them rusty, and boards of every tone.
vec3 scrap(vec2 q, out float edge) {
  float col = floor(q.x / 0.115), row = floor((q.y + ch(vec2(col, 3.0)) * 0.1) / 0.13); vec2 id = vec2(col, row), in1 = vec2(fract(q.x / 0.115), fract((q.y + ch(vec2(col, 3.0)) * 0.1) / 0.13));
  float a = ch(id), fw = fwidth(q.x) + fwidth(q.y); edge = max(seam(q.x / 0.115, 0.02, fw / 0.115), seam((q.y + ch(vec2(col, 3.0)) * 0.1) / 0.13, 0.02, fw / 0.13));
  if (a > 0.45) {
    float rib = q.x / 0.0105 * 6.2832, near = 1.0 - smoothstep(0.002, 0.008, fw), rust = smoothstep(0.42, 0.72, texture2D(uNoise, q * 0.9 + a * 7.0).r + (a - 0.7) * 0.5);
    cladFeel = vec3(cos(rib) * 0.55 * near, 0.0, 0.45 + rust * 0.4);
    vec3 zinc = a > 0.9 ? vec3(0.10, 0.23, 0.30) : a > 0.82 ? vec3(0.32, 0.09, 0.06) : vec3(0.36, 0.38, 0.39);
    return mix(zinc, vec3(0.23, 0.10, 0.045), rust * 0.85) * (1.0 + sin(rib) * 0.22 * near);
  }
  float up = step(0.2, a), s = (up > 0.5 ? q.x : q.y) / 0.0165, k = floor(s), t = ch(vec2(k, a * 91.0));
  cladFeel = vec3(0.0, 0.0, 0.9);
  vec3 wood = mix(vec3(0.17, 0.11, 0.065), vec3(0.42, 0.31, 0.20), t); wood = mix(wood, vec3(0.30, 0.29, 0.27), step(0.6, ch(vec2(t, a))) * 0.6);
  return wood * (0.86 + 0.3 * texture2D(uNoise, up > 0.5 ? q.xy * vec2(9.0, 0.8) : q.yx * vec2(9.0, 0.8)).r) * (1.0 - 0.75 * seam(s, 0.06, fw / 0.0165));
}
vec3 clad(float m, vec2 q, vec3 paint) {
  float fw = fwidth(q.x) + fwidth(q.y), edge;
  if (m < 15.5) { vec3 c = scrap(q, edge); return c * (1.0 - 0.6 * edge); }
  if (m > 21.5) {
    // A standing crop: thousands of heads that hide each other, riper in patches, thinner here and there.
    float ears = texture2D(uNoise, q * 6.3).r, tips = texture2D(uNoise, q * 17.0 + 0.31).g, hair = texture2D(uNoise, q.yx * 41.0 + 0.7).r, ripe = texture2D(uNoise, q * 0.21 + 0.13).r, thin = texture2D(uNoise, q * 1.1 + 0.57).g;
    float near = 1.0 - smoothstep(0.008, 0.05, fw), close = 1.0 - smoothstep(0.002, 0.012, fw);
    float lit = 0.92 + (ears - 0.5) * 0.5 * mix(0.35, 1.0, near) + (tips - 0.5) * 1.1 * near + (hair - 0.5) * 0.9 * close;
    cladFeel = vec3((ears - 0.5) * 1.3 * near, (tips - 0.5) * 1.3 * near, 0.95);
    vec3 c = mix(paint * vec3(0.90, 0.98, 0.92), paint * vec3(1.12, 1.03, 0.86), smoothstep(0.35, 0.65, ripe));
    return c * max(0.22, lit) * (1.0 - 0.12 * smoothstep(0.45, 0.85, thin));
  }
  if (m > 20.5) {
    // Patches: some holes were closed with what there was, the rest is the wall as it was.
    vec2 id = floor(vec2(q.x / 0.23, q.y / 0.26)); if (ch(id + 0.5) < 0.62) { cladFeel = vec3(0.0, 0.0, 0.8); return paint * (0.82 + 0.3 * texture2D(uNoise, q * 0.35).r); }
    vec3 c = scrap(q, edge); return c * (1.0 - 0.6 * edge);
  }
  if (m < 16.5) {
    // Battens of glued timber, set upright with a shadow between two, and a beam at every floor.
    float s = q.x / 0.0145, k = floor(s), tone = ch(vec2(k, floor(q.y / 0.41))), near = 1.0 - smoothstep(0.0035, 0.012, fw), gap = seam(s, 0.13, fw / 0.0145), fl = seam(q.y / 0.205, 0.045, fw / 0.205);
    float grain = texture2D(uNoise, vec2(q.x * 11.0 + tone * 5.0, q.y * 0.7)).r;
    cladFeel = vec3((fract(s) - 0.5) * 0.7 * near, 0.0, 0.62);
    return mix(paint * (0.80 + tone * 0.30 + (grain - 0.5) * 0.34) * (1.0 - gap * 0.72), paint * 0.42, fl * 0.75);
  }
  if (m < 17.5) {
    // Panes of dark glass that drink the sun: thin silver lines of the cells, and a light frame.
    vec2 g = vec2(q.x / 0.062, q.y / 0.1025), id = floor(g); float t = ch(id), frame = max(seam(g.x, 0.018, fw / 0.062), seam(g.y, 0.012, fw / 0.1025)), wire = max(seam(q.x / 0.0124, 0.05, fw / 0.0124), seam(q.y / 0.0128, 0.04, fw / 0.0128) * 0.5);
    cladFeel = vec3((t - 0.5) * 0.035, (ch(id + 7.0) - 0.5) * 0.035, mix(0.07, 0.4, frame));
    vec3 cell = paint * (0.78 + t * 0.5) + vec3(0.012, 0.018, 0.03) * smoothstep(0.0, 1.0, fract(g.y));
    return mix(mix(cell, vec3(0.26, 0.30, 0.36), wire * 0.2), vec3(0.20, 0.23, 0.26), frame);
  }
  if (m < 18.5) {
    // Hanging gardens: ribbons of plants from the ground to the roof, held in steel frames, and the wall in between.
    float bed = q.x / 0.58, sown = step(ch(vec2(floor(bed), 5.0)), 0.6), rail = seam(bed, 0.012, fw / 0.58);
    if (sown < 0.5) { cladFeel = vec3(0.0, 0.0, 0.85); return mix(vec3(0.47, 0.45, 0.40) * (0.86 + 0.28 * texture2D(uNoise, q * 0.42).r), vec3(0.2), rail) * (1.0 - 0.3 * seam(q.y / 0.205, 0.012, fw / 0.205)); }
    // Three plants in drifts that melt into each other, leaf over leaf, and the troughs they grow in.
    float drift3 = texture2D(uNoise, q * vec2(0.85, 0.6) + 0.2).r * 0.75 + texture2D(uNoise, q * 3.1).g * 0.25, clump = texture2D(uNoise, q * 2.6 + 0.7).r, leaf = texture2D(uNoise, q * 7.5).r, fine = texture2D(uNoise, q * 19.0 + 0.4).g, near = 1.0 - smoothstep(0.006, 0.03, fw);
    vec3 a = paint, b = paint * vec3(0.80, 0.98, 0.84), c = paint * vec3(1.22, 1.24, 0.86), plant = 1.35 * mix(mix(a, b, smoothstep(0.34, 0.52, drift3)), c, smoothstep(0.50, 0.70, drift3));
    float bloom = step(0.80, fine) * step(0.60, drift3) * near, pot = seam(q.y / 0.205 + 0.04, 0.03, fw / 0.205);
    cladFeel = vec3((leaf - 0.5) * 1.6 * near, (fine - 0.5) * 1.6 * near, 0.92);
    plant *= smoothstep(0.18, 0.62, clump) * 0.55 + 0.30 + leaf * 0.55 + (fine - 0.5) * 0.75 * near; plant = mix(plant, ch(floor(q * 3.0)) > 0.5 ? vec3(0.55, 0.16, 0.30) : vec3(0.62, 0.52, 0.18), bloom * 0.8);
    return mix(mix(plant, vec3(0.10, 0.085, 0.07), pot * 0.7), vec3(0.2), rail);
  }
  if (m < 19.5) {
    // Scales laid like those of a fish: each leans its own way and catches another part of the sky.
    vec2 g = vec2(q.x / 0.05, q.y / 0.056); float row = floor(g.y); g.x += mod(row, 2.0) * 0.5; vec2 id = vec2(floor(g.x), row), p = vec2(fract(g.x) - 0.5, fract(g.y)); float t = ch(id), rim = 1.0 - smoothstep(0.0, 0.16, abs(length(vec2(p.x, max(0.0, 0.5 - p.y))) - 0.46)), near = 1.0 - smoothstep(0.012, 0.045, fw);
    cladFeel = vec3((t - 0.5) * 0.16, (ch(id + 3.0) - 0.4) * 0.16, 0.18 + t * 0.1);
    vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (t * 0.35 + vec3(0.0, 0.33, 0.67))); return paint * mix(vec3(1.0), 0.86 + sheen * 0.2, near) * (1.0 - rim * 0.34 * near);
  }
  // A smooth shell with veins that keep the light of the day and give it back at night.
  float n1 = texture2D(uNoise, q * vec2(0.42, 0.30)).r, n2 = texture2D(uNoise, q * vec2(0.9, 0.62) + 0.37).g, wavy = abs(n1 - n2), vein = 1.0 - smoothstep(0.008, 0.022 + fw * 1.2, wavy), halo = 1.0 - smoothstep(0.0, 0.14, wavy);
  vec3 deep = paint * paint * 0.9; cladLight = mix(deep, paint, 0.5) * (vein * 1.1 + halo * 0.12); cladFeel = vec3(0.0, 0.0, 0.16);
  return mix(paint * (0.92 + n1 * 0.16), deep, vein * 0.45 + halo * 0.12);
}`;

interface Mesh {
  p: number[];
  n: number[];
  c: number[];
  g: number[];
}
const PAINTS: Record<Coat, readonly string[]> = {
  timber: ['#c9a57c', '#b08b67', '#d6bd97', '#9c7e63', '#a8947c'],
  solar: ['#1b3557', '#16284a', '#23405c', '#2a2f52'],
  living: ['#5f7d4a', '#6d8752', '#54734a'],
  ceramic: ['#eef1ee', '#dfe8ea', '#f3ece2', '#cfdcdc'],
  aura: ['#d8e6ea', '#e6dff0', '#dcebdf'],
};
const OLD: readonly (readonly string[])[] = [
  ['#8a7a66'],
  ['#cdbd9d', '#b9aa8c', '#d8cbb0', '#a9a294'],
  ['#b9b7af', '#a9a8a2', '#c6c2b7'],
];
/** Walls as mats.ts knows them: bricks, cladding, ashlar and render. Roofs, joinery and gardens keep what they are. */
const WALL = [-3, -4, -5, -8];
const paint = new T.Color(),
  hsl = { h: 0, s: 0, l: 0 };
/** Dresses the walls drawn since corner `from`. `mat`: rank of the material, `rag`: patched with what was at hand. */
export function coat(m: Mesh, from: number, floor: number, mat: number, rag: boolean, seed: number) {
  const { coat, hue } = coatOf(mat),
    old = mat <= CONCRETE;
  if (!coat && !old && !rag) return;
  const l = coat ? PAINTS[coat] : (OLD[mat] ?? OLD[STONE]);
  paint.set(l[seed % l.length]);
  if (hue) {
    paint.getHSL(hsl);
    // Same pattern, light of another age. Plants only go from olive to a blue green, wood from grey to honey, and nobody
    // paints a whole tower in pink: glazes and shells keep a hint of it.
    if (coat === 'living') paint.setHSL(0.2 + hue * 0.2, hsl.s, hsl.l);
    else if (coat === 'timber') paint.setHSL(0.055 + hue * 0.055, hsl.s * (0.7 + hue * 0.5), hsl.l);
    else paint.setHSL(hue, coat === 'solar' ? Math.max(0.34, hsl.s) : 0.17, Math.min(0.82, hsl.l));
  }
  const skin =
    rag && mat !== SALVAGE
      ? SKINS.patched
      : coat
        ? SKINS[coat]
        : mat === SALVAGE
          ? SKINS.salvage
          : mat === STONE
            ? 5
            : 8;
  for (let i = from; i < m.p.length; i += 9) {
    // Whole facets, corners together: half a wall in another material would show.
    if (Math.abs(m.n[i + 1]) > 0.12 || !WALL.includes(m.g[i / 3])) continue;
    const top = Math.max(m.p[i + 1], m.p[i + 4], m.p[i + 7]) - floor;
    if (top < 0.05) continue;
    // Nothing grows on a chimney or a round tank: only straight walls carry the frames.
    if (coat === 'living' && Math.max(Math.abs(m.n[i]), Math.abs(m.n[i + 2])) < 0.995) continue;
    for (let j = 0; j < 3; j++) {
      m.g[i / 3 + j] = -skin;
      if (!coat && !old) continue;
      const q = i + j * 3,
        // Older walls keep something of their colour: a street of stone is not one block.
        k = coat ? 1 : 0.8;
      m.c[q] += (paint.r - m.c[q]) * k;
      m.c[q + 1] += (paint.g - m.c[q + 1]) * k;
      m.c[q + 2] += (paint.b - m.c[q + 2]) * k;
    }
  }
}
/** Same thing for whoever holds the building as the server tells it. */
export const coatBuilding = (m: Mesh, from: number, floor: number, b: BuildingDTO) =>
  coat(m, from, floor, b.m, !!b.rag, b.g);
