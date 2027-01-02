/**
 * Breaking a building into pieces. Its own walls and roofs are cut into fragments small enough to tumble one by one; the
 * graphics card then moves each of them from its place to the heap, from a single clock. Nothing is computed per frame.
 */
import * as T from 'three';
import { GRAVITY } from '../drive/scale.ts';
import { loose } from './snug.ts';

/** How it comes down, with the same pull as everywhere else (a house in a second, a tower in four or five): charges at the foot, a digger eating it from one side, or a shell that takes out one corner. */
export type Way = 'blast' | 'digger' | 'struck';
const WAY = { blast: 0, digger: 1, struck: 2 };
/** Cuts made in the walls of a building, at most: a detailed model comes with many small pieces of its own. */
const COARSE = 7000;

const MOVE = `
attribute vec3 aC; attribute vec4 aR;
uniform float uT, uWay, uH, uL, uGone; uniform vec2 uDir;
mat3 spin(vec3 a, float t) {
  float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(k*a.x*a.x+c, k*a.x*a.y+s*a.z, k*a.x*a.z-s*a.y, k*a.x*a.y-s*a.z, k*a.y*a.y+c, k*a.y*a.z+s*a.x, k*a.x*a.z+s*a.y, k*a.y*a.z-s*a.x, k*a.z*a.z+c);
}
mat3 mTurn; vec3 mShift; vec3 mLean;
void crumble() {
  float along = clamp(dot(aC.xz, uDir) / uL * 0.5 + 0.5, 0.0, 1.0), high = clamp(aC.y / uH, 0.0, 1.0), wait, lean = 0.0;
  // Charges: the whole weight comes down at once. Digger: slice after slice. Shell: the hit side first, the rest follows.
  if (uWay < 0.5) wait = 0.75 + aR.x * 0.1 + along * 0.12;
  else if (uWay < 1.5) wait = 0.5 + (1.0 - along) * 3.1 + (1.0 - high) * 0.35 + aR.x * 0.22;
  else { wait = 0.12 + (1.0 - along) * 0.62 + aR.x * aR.x * 0.5; lean = 0.34; }
  float t = max(0.0, uT - wait);
  vec3 c = aC;
  // The part still standing leans towards the breach before it gives way.
  float a = lean * smoothstep(0.0, 1.5, uT) * (0.3 + high) + (uWay < 0.5 ? 0.05 * smoothstep(0.7, 1.8, uT) : 0.0);
  mLean = vec3(uDir.x, 0.0, uDir.y) * sin(a) * c.y - vec3(0.0, (1.0 - cos(a)) * c.y, 0.0);
  c += mLean;
  float edge = length(c.xz) / (uL * 1.2), heap = max(0.0, 1.0 - edge) * (0.1 + uH * 0.13) * aR.y, drop = max(0.0, c.y - heap),
    land = sqrt(2.0 * drop / ${GRAVITY.toFixed(2)}), s = max(0.0, t - land), fly = min(t, land);
  vec2 out2 = normalize(c.xz + (aR.zw - 0.5) * 0.6 + 1e-4);
  // Loose pieces drift a little on the way down, then the shock throws them outwards, where they roll to a stop.
  vec2 side = out2 * (fly * (uWay > 1.5 ? 0.17 : 0.05) * aR.z + (1.0 - exp(-s * 4.2)) * (0.06 + aR.w * 0.3) * uL * (0.4 + high)) + (uWay > 1.5 ? uDir * fly * 0.18 * high : vec2(0.0));
  float bounce = exp(-s * 5.0) * abs(sin(s * 8.5)) * 0.13 * aR.z * step(0.001, s) * min(1.0, drop * 2.0);
  mShift = vec3(side.x, -0.5 * ${GRAVITY.toFixed(2)} * fly * fly + bounce, side.y);
  vec3 axis = normalize(vec3(aR.x - 0.5, 0.35 * (aR.y - 0.5), aR.w - 0.5) + 1e-4);
  mTurn = spin(axis, (uWay < 0.5 ? 0.25 : 1.5) * fly * (aR.z - 0.3) + (1.0 - exp(-s * 5.0)) * (aR.w - 0.5) * 4.4);
  // Once it is over, the heap is loaded onto lorries, or gives way to the lasting rubble.
  mShift.y -= uGone * (0.12 + uH * 0.16) * (0.6 + aR.x);
}`;
const PLACE = `
crumble();
transformed = aC + mLean + mShift + mTurn * (position - aC);
transformed.y = max(transformed.y, 0.012 - uGone * 0.6);`;

/** Cuts triangles until no side is longer than the given length, keeping colours and windows in place. */
export function shatter(g: T.BufferGeometry, seed: number, least = 0.16, MOST = COARSE): T.BufferGeometry {
  const src = g.index ? loose(g) : g,
    names = ['position', 'normal', 'color', 'glow', 'win'].filter((n) => src.attributes[n]),
    sizes = names.map((n) => src.attributes[n].itemSize),
    wide = sizes.reduce((a, b) => a + b, 0),
    count = src.attributes.position.count,
    read = (i: number) => {
      const v: number[] = [];
      names.forEach((n, k) => {
        const a = src.attributes[n].array;
        for (let c = 0; c < sizes[k]; c++) v.push(a[i * sizes[k] + c]);
      });
      return v;
    };
  let area = 0;
  const tri: number[][][] = [];
  for (let i = 0; i < count; i += 3) {
    const v = [read(i), read(i + 1), read(i + 2)];
    // Foundations stay in the ground.
    if (v.every((q) => q[1] < 0.03)) continue;
    const [a, b, c] = v,
      e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    area += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2;
    tri.push(v);
  }
  const most = Math.max(least, Math.sqrt((area / (MOST * 0.45)) * 2.4)),
    enough = tri.length + MOST,
    span = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    longest = (v: number[][]) => Math.max(span(v[0], v[1]), span(v[1], v[2]), span(v[2], v[0]));
  // The largest pieces are cut first, pass after pass: whatever the budget, no wall is left whole among crumbs.
  let whole = tri,
    limit = whole.reduce((m, v) => Math.max(m, longest(v)), most);
  while (limit > most && whole.length < enough) {
    limit = Math.max(most, limit / 1.5);
    const todo = whole,
      kept: number[][][] = [];
    while (todo.length) {
      const v = todo.pop()!,
        d = [span(v[0], v[1]), span(v[1], v[2]), span(v[2], v[0])],
        at = d.indexOf(Math.max(...d));
      if (d[at] <= limit || kept.length + todo.length >= enough) {
        kept.push(v);
        continue;
      }
      const a = v[at],
        b = v[(at + 1) % 3],
        c = v[(at + 2) % 3],
        m = a.map((x, k) => (x + b[k]) / 2);
      todo.push([a, m, c], [m, b, c]);
    }
    whole = kept;
  }
  const out = whole.flat();
  const n = out.length,
    aC = new Float32Array(n * 3),
    aR = new Float32Array(n * 4),
    cube = limit * 1.15,
    h = (x: number, y: number, z: number, k: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 57.3 + seed) * 43758.5453;
      return s - Math.floor(s);
    };
  for (let i = 0; i < n; i += 3) {
    // Neighbouring triangles share a fragment, so that chunks of wall hold together.
    const q = [0, 1, 2].map((c) => Math.floor((out[i][c] + out[i + 1][c] + out[i + 2][c]) / 3 / cube)),
      r = [0, 1, 2, 3].map((k) => h(q[0], q[1], q[2], k));
    for (let k = i; k < i + 3; k++) {
      for (let c = 0; c < 3; c++) aC[k * 3 + c] = (q[c] + 0.5) * cube;
      for (let c = 0; c < 4; c++) aR[k * 4 + c] = r[c];
    }
  }
  const o = new T.BufferGeometry();
  o.userData.cube = cube;
  let off = 0;
  names.forEach((name, k) => {
    const a = new Float32Array(n * sizes[k]);
    for (let i = 0; i < n; i++) for (let c = 0; c < sizes[k]; c++) a[i * sizes[k] + c] = out[i][off + c];
    o.setAttribute(name, new T.BufferAttribute(a, sizes[k]));
    off += sizes[k];
  });
  if (off !== wide) throw new Error('attributes');
  o.setAttribute('aC', new T.BufferAttribute(aC, 3));
  o.setAttribute('aR', new T.BufferAttribute(aR, 4));
  return o;
}
export interface Crumbling {
  uT: { value: number };
  uGone: { value: number };
  [k: string]: { value: unknown };
}
/** Teaches a material to break: `dir` points to the side that goes first. */
export function breaking(base: T.Material, way: Way, h: number, half: number, dir: [number, number]) {
  const u: Crumbling = {
      uT: { value: 0 },
      uGone: { value: 0 },
      uWay: { value: WAY[way] },
      uH: { value: Math.max(0.1, h) },
      uL: { value: half },
      uDir: { value: new T.Vector2(...dir) },
    },
    teach = (m: T.Material, key: string, normals: boolean) => {
      const before = m.onBeforeCompile.bind(m);
      m.onBeforeCompile = (s, r) => {
        before(s, r);
        Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader
          .replace('#include <common>', `#include <common>\n${MOVE}`)
          .replace(
            '#include <project_vertex>',
            `${PLACE}\n${normals ? 'vNormal = normalize(normalMatrix * mTurn * objectNormal);' : ''}\n#include <project_vertex>`,
          );
      };
      m.customProgramCacheKey = () => `${key}/${m.type}`;
      // On the high settings the photographed twin takes over: it has to break the same way.
      const make = m.userData.make as (() => T.Material) | undefined;
      if (make) m.userData.make = () => teach(make(), key, normals);
      return m;
    };
  return {
    u,
    mat: teach(base, 'crumble', true),
    // Shadows follow the pieces.
    shadow: teach(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), 'crumble-shadow', false),
  };
}
/** Seconds until the last piece has come to rest. */
export const settled = (way: Way, h: number) =>
  Math.sqrt((2 * h) / GRAVITY) + (way === 'blast' ? 1.6 : way === 'digger' ? 4.4 : 1.9);
