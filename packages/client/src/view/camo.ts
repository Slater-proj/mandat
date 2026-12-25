/**
 * Colours of the four armies: forest, desert, slate and steppe. One rule for the soldiers, the vehicles of the map and
 * those seen from close. In winter everybody goes white, as real armies do.
 */
import * as T from 'three';
import { TEAMS } from './teams.ts';

/** Factor on the olive green the models are painted with, then the colours of the dark and light patches. */
const COATS: [number, number, number][][] = [
  [
    [1, 1, 1],
    [0.52, 0.55, 0.45],
    [1.42, 1.3, 1.05],
  ],
  [
    [2.35, 1.65, 1.5],
    [1.5, 0.95, 0.75],
    [3, 2.25, 2.2],
  ],
  [
    [0.95, 1.05, 1.9],
    [0.45, 0.5, 0.85],
    [1.7, 1.75, 3],
  ],
  [
    [1.45, 0.95, 0.75],
    [0.62, 0.45, 0.35],
    [1.9, 1.5, 1.05],
  ],
];
/** Is this the green of the army? Everything else keeps its colour: tracks, glass, the band of the city. */
const olive = (c: { r: number; g: number; b: number }) => c.g > c.r * 1.04 && c.g > c.b * 1.15;
const row = (l: number[]) => `vec3(${l.map((v) => v.toFixed(3)).join(', ')})`;
/** GLSL: `drab(colour, army, point of the model at rest, snow)`. The size of the patches is that of the point. */
export const CAMO = `
vec3 drab(vec3 c, float army, vec3 q, float white) {
  float n = sin(q.x + sin(q.y * 1.3) * 1.7) + sin(q.y * 1.1 + sin(q.z * 1.2 + q.x * 0.6) * 1.9) + sin(q.z * 1.4 + 2.0);
  vec3 a, b, d;
  ${COATS.map((l, k) => `if (army > ${k - 0.5}) { a = ${row(l[0])}; b = ${row(l[1])}; d = ${row(l[2])}; }`).join('\n  ')}
  float dark = smoothstep(0.75, 0.95, n), light = smoothstep(-0.85, -1.05, n);
  vec3 own = c * mix(mix(a, b, dark), d, light), snow = mix(vec3(0.62, 0.66, 0.7), vec3(0.2, 0.22, 0.24), dark) * (0.55 + 2.6 * c.g);
  return mix(own, snow, white);
}`;
/** Vertex shader: which army an instance belongs to, from the colour of its city; -1 where the paint is not green. */
export const ARMY = `float armyOf(vec3 c, vec3 team) { if (!(c.g > c.r * 1.04 && c.g > c.b * 1.15)) return -1.0;
  float best = 9.0, k = 0.0; ${TEAMS.map((t, i) => {
    const c = new T.Color(t);
    return `{ float d = distance(team, ${row([c.r, c.g, c.b])}); if (d < best) { best = d; k = ${i}.0; } }`;
  }).join(' ')} return k; }`;
/** How white the armies are painted: the same for all, it follows the snow on the ground. */
export const white = { value: 0 };

/** The map model of a vehicle: repainted for its army. The body never turns inside out, so its own axes will do. */
export function livery(m: T.Material): T.Material {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.uniforms.uWhiteArmy = white;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vCoat; ${ARMY}`)
      .replace(
        '#include <begin_vertex>',
        // Before the first unit takes the field, the models have no colour of their own.
        `#include <begin_vertex>
        #ifdef USE_INSTANCING_COLOR
          vCoat = vec4(position * 46.0, armyOf(color.rgb, instanceColor.rgb));
        #else
          vCoat = vec4(0.0, 0.0, 0.0, -1.0);
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vCoat; uniform float uWhiteArmy; ${CAMO}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vCoat.w > -0.5) diffuseColor.rgb = drab(diffuseColor.rgb, floor(vCoat.w + 0.5), vCoat.xyz, uWhiteArmy * 0.92);`,
      );
  };
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key}|army`;
  return m;
}
/** One repainted twin per material of the workshop, whatever the number of vehicles. */
const twins = new WeakMap<T.Material, T.Material>();
/** The same material, painted patch by patch where the vertices say so (`coat`: army + 1, 0 where it keeps its colour). */
function coated(m: T.Material): T.Material {
  let twin = twins.get(m);
  if (twin) return twin;
  twin = alike(m);
  const before = m.onBeforeCompile;
  twin.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.uniforms.uWhiteArmy = white;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float coat; varying vec4 vCoat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = vec4(position * 46.0, coat);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vCoat; uniform float uWhiteArmy; ${CAMO}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vCoat.w > 0.5) diffuseColor.rgb = drab(diffuseColor.rgb, floor(vCoat.w - 0.5), vCoat.xyz, uWhiteArmy * 0.92);`,
      );
  };
  const key = m.customProgramCacheKey();
  twin.customProgramCacheKey = () => `${key}|coat`;
  twins.set(m, twin);
  return twin;
}
/** A copy that keeps its shader: `clone` alone forgets it. */
export function alike<M extends T.Material>(m: M): M {
  const c = m.clone() as M;
  c.onBeforeCompile = m.onBeforeCompile;
  c.customProgramCacheKey = m.customProgramCacheKey;
  return c;
}
/** Gives a detailed vehicle the colours of its army, winter coat included. Its city badge stays as it is. */
export function repaint(o: T.Object3D, team: string) {
  const army = Math.max(0, TEAMS.indexOf(team)) + 1,
    badge = new T.Color(team);
  o.traverse((x) => {
    const mesh = x as T.Mesh,
      g = mesh.geometry as T.BufferGeometry | undefined,
      c = g?.attributes.color;
    if (!g || !c || g.attributes.coat) return;
    const coat = new Float32Array(c.count);
    let any = false;
    for (let i = 0; i < c.count; i++) {
      const v = { r: c.getX(i), g: c.getY(i), b: c.getZ(i) },
        own = Math.abs(v.r - badge.r) + Math.abs(v.g - badge.g) + Math.abs(v.b - badge.b) < 0.02;
      if (own || !olive(v)) continue;
      coat[i] = army;
      any = true;
    }
    if (!any) return;
    g.setAttribute('coat', new T.BufferAttribute(coat, 1));
    mesh.material = coated(mesh.material as T.Material);
  });
}
/** Tint of the uniforms of each army, on cloth photographed in grey and sand. */
export const CLOTH: [number, number, number][] = [
  [0.66, 0.82, 0.5],
  [1.35, 1.08, 0.78],
  [0.7, 0.84, 1.12],
  [1.12, 0.86, 0.62],
];

/**
 * GLSL: what a soldier wears over the photographs of a body. The tint of their army, white in winter; faces, hands and
 * boots stay as they are. A band of the colour of the town around both arms, and blood on the wounded. `at`: point of the
 * body at rest, in centimetres. Writes `diffuseColor` and `stain`.
 */
export const FATIGUES = (v: { at: string; cloth: string; team: string; blood: string; on?: string }) => `
{
  float side = abs(${v.at}.x), high = ${v.at}.y, along = side * 0.72 + (150.0 - high) * 0.69;
  if (${v.on ?? '1.0'} > 0.5) {
    float bare = smoothstep(0.05, 0.13, diffuseColor.r - diffuseColor.b) * max(step(147.0, high), step(60.0, along) * step(21.0, side));
    float cloth = (1.0 - bare) * smoothstep(10.0, 13.0, high), grey = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * ${v.cloth}, vec3(0.62, 0.66, 0.7) * (0.45 + 2.4 * grey), uWhiteArmy * 0.92), cloth);
    if (side > 21.0 && high > 112.0) diffuseColor.rgb = mix(diffuseColor.rgb, ${v.team} * (0.55 + 0.9 * diffuseColor.g), smoothstep(26.0, 26.6, along) * (1.0 - smoothstep(35.0, 35.6, along)));
  }
  if (${v.blood} > 0.0) {
    vec3 q = ${v.at} - vec3(9.0, 108.0, 8.0);
    float w = sin(${v.at}.x * 0.9 + sin(${v.at}.y * 0.7) * 2.0) + sin(${v.at}.y * 0.5 + ${v.at}.z);
    stain = 1.0 - smoothstep(0.0, 1.0, (length(q * vec3(1.0, 0.6, 0.8)) + w * 2.4) / (4.0 + ${v.blood} * 20.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.006, 0.004), min(1.0, stain * 2.2) * 0.92);
  }
}`;
