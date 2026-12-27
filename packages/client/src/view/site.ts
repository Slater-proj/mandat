/** Picture of a building site: fine relief, water, stones, earth in the air and trees that fall. The physics is in drive/. */
import { MAP } from '@mandat/shared';
import * as T from 'three';
import { type Plant, Plants } from '../drive/plants.ts';
import { METRES } from '../drive/scale.ts';
import { COARSE, COAT, FINE, NODES, POOL_NODES, SITE, type Soil } from '../drive/soil.ts';
import { NOISE, uni } from './look.ts';
import { Kit } from './models.ts';
import { boulder, EARTH, land } from './real.ts';

export interface Felled {
  kind: number;
  m: T.Matrix4;
  c: T.Color;
  cell: number;
}
/** A kind of undergrowth standing on the site. */
export interface Bed {
  shape: T.BufferGeometry;
  tall: number;
  crown: number;
  l: { m: T.Matrix4; c: T.Color }[];
}
/** What is drawn of a plant. */
interface Stem {
  p: Plant;
  m: T.Matrix4;
  /** Cell of a tree, -1 for a bush. */
  cell: number;
  hid: boolean;
  shook?: boolean;
  i: number;
  mesh: T.InstancedMesh;
  /** Lean, way and place as last drawn. */
  last: number;
  /** Foot of a trunk that broke: its stump does not follow the log. */
  stump?: [number, number, number];
}
/** Most clods in the air, lumps lying around the machine and crumbs on the move. */
const CLODS = 900,
  LUMPS = 2200,
  ROLLS = 260,
  ROUND = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
/** A lump of earth: never a perfect solid. */
const lump = (seed: number) => {
  const g = new T.IcosahedronGeometry(1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 0.82 + 0.26 * Math.sin(x * 3.1 + seed) * Math.cos(y * 3.7 - seed) + 0.12 * Math.sin(z * 7.3 + seed * 2);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
};
/** A stone of radius one: a few flat faces cut by frost, then rounded and pitted by the rain. */
export const crag = (detail: number, seed = 1) => {
  const g = new T.IcosahedronGeometry(1, detail),
    p = g.attributes.position,
    v = new T.Vector3(),
    faces = Array.from({ length: 11 }, (_, i) => {
      const y = 1 - ((i + 0.5) / 11) * 2,
        a = i * 2.4 + seed;
      return new T.Vector3(Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y));
    });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1.08;
    faces.forEach((f, k) => {
      const d = f.dot(v);
      if (d > 0.3) r = Math.min(r, (0.74 + 0.2 * Math.abs(Math.sin(k * 5.3 + seed))) / d);
    });
    r += 0.025 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 11) + 0.018 * Math.sin(v.z * 19 + v.x * 13);
    p.setXYZ(i, v.x * r * 1.08, v.y * r * 0.82, v.z * r);
  }
  return smooth(g);
};
/** A piece of street of radius one: tarmac on top, grey gravel at the break, no two corners alike. */
const slab = () => {
  const n = 7,
    pos: number[] = [],
    col: number[] = [],
    c = new T.Color(),
    at = (i: number, y: number) => {
      const a = (i / n) * 6.2832 + 0.5 * Math.sin(i * 5.3),
        r = 1.05 + 0.3 * Math.sin(i * 3.7 + 1);
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    },
    tri = (l: number[][], hue: string) => {
      c.set(hue);
      for (const p of l) {
        pos.push(...p);
        col.push(c.r, c.g, c.b);
      }
    };
  for (let i = 0; i < n; i++) {
    const [a, b, d, e] = [
      at(i, 0.22),
      at(i + 1 === n ? 0 : i + 1, 0.22),
      at(i, -0.22),
      at(i + 1 === n ? 0 : i + 1, -0.22),
    ];
    tri([[0, 0.24, 0], a, b], '#4a4c50');
    tri([[0, -0.24, 0], e, d], '#7d776c');
    tri([a, d, e], '#6b675f');
    tri([a, e, b], '#6b675f');
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
};
/** Six rows of concrete blocks strapped on their pallet, of radius one: its middle is where a hook holds it. */
const pallet = () => {
  const k = new Kit(5),
    [wood, block] = ['#b98f5e', ['#a9a59c', '#9d988e', '#b3afa6']];
  for (const z of [-0.8, 0, 0.8]) k.box(0, -0.55, z, 2, 0.16, 0.2, wood);
  for (let i = 0; i < 7; i++) k.box(-0.9 + i * 0.3, -0.39, 0, 0.2, 0.05, 1.9, wood);
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 4; x++)
      for (let z = 0; z < 2; z++)
        k.box(-0.69 + x * 0.46, -0.34 + y * 0.29, (z - 0.5) * 0.92, 0.445, 0.275, 0.89, block[(x + y * 2 + z) % 3]);
  // Two straps, and the sling the hook takes.
  for (const x of [-0.46, 0.46])
    k.box(x, 1.105, 0, 0.05, 0.012, 1.86, '#2c5a8c')
      .box(x, -0.34, 0.932, 0.05, 1.45, 0.012, '#2c5a8c')
      .box(x, -0.34, -0.932, 0.05, 1.45, 0.012, '#2c5a8c');
  return k.build();
};
/** Shared normals: neither facets nor seams. */
const smooth = (g: T.BufferGeometry) => {
  const p = g.attributes.position,
    n = new Map<string, T.Vector3>(),
    key = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const k = key(i),
      v = n.get(k) ?? new T.Vector3();
    v.x += N.getX(i);
    v.y += N.getY(i);
    v.z += N.getZ(i);
    n.set(k, v);
  }
  for (let i = 0; i < p.count; i++) {
    const v = n.get(key(i))!.normalize();
    N.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
};
/** Colour of loose earth by the layer it came from, on the scale of `Soil.tone`: humus, clay, sand, gravel, rock. */
const LAYER = ['#2e2015', '#7a4d25', '#a08055', '#6f665a', '#5d5a56'].map((c) => new T.Color(c)),
  AT = [0, 0.4, 0.65, 0.85, 1],
  shade = new T.Color();
export function hue(tone: number): T.Color {
  let k = 0;
  while (k < 3 && tone > AT[k + 1]) k++;
  return shade.copy(LAYER[k]).lerp(LAYER[k + 1], Math.max(0, Math.min(1, (tone - AT[k]) / (AT[k + 1] - AT[k]))));
}
/** Disc of roots and earth, of radius one, flat side towards the trunk. */
const roots = () => {
  const g = new T.CylinderGeometry(0.86, 0.6, 0.34, 18, 2).translate(0, -0.14, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      a = Math.atan2(z, x),
      k = 1 + 0.2 * Math.sin(a * 5) + 0.14 * Math.sin(a * 11 + 1);
    p.setXYZ(i, x * k, y * (1 + 0.35 * Math.sin(a * 7)), z * k);
  }
  g.computeVertexNormals();
  return g;
};
const mobile = matchMedia('(pointer: coarse)').matches;
const field = (n: number) => {
  const t = new T.DataTexture(new Float32Array(n * n * 4), n, n, T.RGBAFormat, T.FloatType);
  t.minFilter = t.magFilter = T.NearestFilter;
  return t;
};
/** Flat grid over the site. The height comes from a texture, so that digging costs one upload and nothing else. */
const grid = (step: number, x0: number, z0: number) => {
  const n = (NODES - 1) / step,
    g = new T.PlaneGeometry(SITE, SITE, n, n);
  g.rotateX(-Math.PI / 2);
  g.translate(x0 + SITE / 2, 0, z0 + SITE / 2);
  const p = g.attributes.position,
    uv = g.attributes.uv;
  // Same coordinates as the ground of the map: the grass goes on without a seam.
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / MAP, p.getZ(i) / MAP);
  return g;
};
/** Shoe of a track and lug of a tyre, in cells. */
const SHOE = 0.0187;
/**
 * The ground of the map, plus bare earth where the machines worked. The light is computed on the relief itself, pixel by
 * pixel, so that a clod or a rut shows even where the mesh is coarser than the physics.
 */
function soilMat(map: T.Texture, f: T.Texture, marks: T.Texture, tar: T.Texture, x0: number, z0: number) {
  const m = land(map),
    base = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'soil';
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    Object.assign(s.uniforms, {
      uField: { value: f },
      uMarks: { value: marks },
      uTar: { value: tar },
      uOrg: { value: new T.Vector2(x0, z0) },
      uHole: { value: new T.Vector4(-9, -9, -9, -9) },
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D uField; uniform vec2 uOrg;
        vec4 at(vec2 p) { return texture2D(uField, ((p - uOrg) * ${FINE}.0 + 0.5) / ${NODES}.0); }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `const float E = ${(1 / FINE).toFixed(6)};
        vec4 here = at(position.xz);
        vec3 objectNormal = normalize(vec3(at(position.xz - vec2(E, 0)).r - at(position.xz + vec2(E, 0)).r, 2.0 * E, at(position.xz - vec2(0, E)).r - at(position.xz + vec2(0, E)).r));`,
      )
      .replace('vUp = normal.y;', 'vUp = objectNormal.y; transformed.y = here.r - max(0.0, here.a) * 0.006;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform highp sampler2D uField; uniform sampler2D uMarks, uTar; uniform vec2 uOrg; vec4 vSoil; vec2 gTilt;
        // Smooth surface through sixteen samples (cubic B-spline), and its slope.
        vec4 spline(vec2 p, out vec2 g) {
          ivec2 c = ivec2(floor(p)); vec2 t = p - vec2(c), u = 1.0 - t;
          vec4 a = vec4(u.x * u.x * u.x, 4.0 - 6.0 * t.x * t.x + 3.0 * t.x * t.x * t.x, 4.0 - 6.0 * u.x * u.x + 3.0 * u.x * u.x * u.x, t.x * t.x * t.x) / 6.0,
            b = vec4(u.y * u.y * u.y, 4.0 - 6.0 * t.y * t.y + 3.0 * t.y * t.y * t.y, 4.0 - 6.0 * u.y * u.y + 3.0 * u.y * u.y * u.y, t.y * t.y * t.y) / 6.0,
            da = vec4(-u.x * u.x, 3.0 * t.x * t.x - 4.0 * t.x, 4.0 * u.x - 3.0 * u.x * u.x, t.x * t.x) * 0.5,
            db = vec4(-u.y * u.y, 3.0 * t.y * t.y - 4.0 * t.y, 4.0 * u.y - 3.0 * u.y * u.y, t.y * t.y) * 0.5, s = vec4(0.0);
          g = vec2(0.0);
          for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
            vec4 q = texelFetch(uField, clamp(c + ivec2(i - 1, j - 1), ivec2(0), ivec2(${NODES - 1})), 0);
            s += q * a[i] * b[j]; g += q.r * vec2(da[i] * b[j], a[i] * db[j]);
          }
          g *= ${FINE}.0; return s;
        }`,
      )
      // First thing in the pixel: everything after it reads the real slope.
      .replace(
        '#include <color_fragment>',
        `{ vec2 q = (vW - uOrg) * ${FINE}.0; vSoil = spline(q, gTilt); }\n#include <color_fragment>`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(-gTilt.x, 1.0, -gTilt.y, 0.0)).xyz);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `// Kind of earth lying loose here, and how much of it, smoothed between samples.
        vec2 kind; { vec2 q = (vW - uOrg) * ${FINE}.0, t = fract(q); ivec2 o = ivec2(q);
          kind = mix(mix(texelFetch(uMarks, o, 0).ba, texelFetch(uMarks, o + ivec2(1, 0), 0).ba, t.x), mix(texelFetch(uMarks, o + ivec2(0, 1), 0).ba, texelFetch(uMarks, o + ivec2(1, 1), 0).ba, t.x), t.y); }
        ${EARTH}
        { // Tarmac laid by hand: black and greasy while it is hot, grey and closed once the drum went over it.
          vec2 tar = texture2D(uTar, ((vW - uOrg) * ${FINE}.0 + 0.5) / ${NODES}.0).rg; float grain = vn(vW * 95.0) * 0.6 + vn(vW * 41.0) * 0.4, on = smoothstep(0.40, 0.60, tar.r + (vn(vW * 55.0) - 0.5) * 0.16);
          if (on > 0.0) { float hot = clamp(tar.g / max(tar.r, 0.02), 0.0, 1.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.030, 0.0305, 0.032) * (0.86 + 0.24 * grain), vec3(0.017, 0.0155, 0.014) * (0.35 + 1.5 * grain * grain), hot), on);
            roughnessFactor = mix(roughnessFactor, mix(0.86, 0.5, hot), on); } }
        #include <normal_fragment_maps>
        { // Marks of tracks and tyres: bars pressed in the earth, across the way the machine went.
          vec4 k = texture2D(uMarks, ((vW - uOrg) * ${FINE}.0 + 0.5) / ${NODES}.0);
          // Grass and mark share a number; the drum of a roller leaves the ground smooth.
          float mark = mod(k.r * 255.0 + 0.5, 8.0);
          if (mark > 1.0 && mark < 3.0) {
            float a = k.g * 6.2831853, kind = floor(mark), soft = smoothstep(0.12, 0.5, vSoil.g + vSoil.b * 0.3); vec2 d = vec2(sin(a), cos(a)), o = vec2(d.y, -d.x);
            float along = dot(vW, d) / ${SHOE.toFixed(4)}, side = dot(vW, o) / 0.0215, skew = kind > 1.5 ? abs(fract(side) - 0.5) * 1.6 : 0.0, u = fract(along + skew);
            float px = fwidth(along), sharp = smoothstep(0.9, 0.25, px), groove = smoothstep(0.0, 0.16, u) * smoothstep(0.52, 0.36, u), slope = (smoothstep(0.0, 0.08, u) * smoothstep(0.16, 0.08, u) - smoothstep(0.36, 0.44, u) * smoothstep(0.52, 0.44, u));
            normal = normalize(normal + (viewMatrix * vec4(d.x, 0.0, d.y, 0.0)).xyz * slope * 0.75 * soft * sharp);
            diffuseColor.rgb *= 1.0 - (groove * 0.34 * sharp + 0.10) * soft;
          } }`,
      );
  };
  return m;
}
function poolMat(f: T.Texture, relief: T.Texture, x0: number, z0: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uField: { value: f },
      uRelief: { value: relief },
      uOrg: { value: new T.Vector2(x0, z0) },
      uNoise: uni.noise,
      uTime: uni.time,
      uSun: uni.sun,
      uSunC: uni.sunC,
      uAir: uni.air,
      uNight: uni.night,
    },
    vertexShader: `uniform sampler2D uField; uniform vec2 uOrg; varying vec3 vP; varying vec4 vF;
      void main() { vF = texture2D(uField, ((position.xz - uOrg) * ${(FINE / COARSE).toFixed(1)} + 0.5) / ${POOL_NODES}.0); vP = vec3(position.x, vF.r, position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragmentShader: `varying vec3 vP; varying vec4 vF; uniform highp sampler2D uRelief; uniform vec2 uOrg; uniform float uTime, uNight; uniform vec3 uSun, uSunC, uAir;${NOISE}
      void main() {
        // The shore follows the fine relief of the ground, not the coarse grid the water runs on.
        vec2 q = (vP.xz - uOrg) * ${FINE}.0, t = fract(q); ivec2 o = ivec2(q);
        float low = mix(mix(texelFetch(uRelief, o, 0).r, texelFetch(uRelief, o + ivec2(1, 0), 0).r, t.x), mix(texelFetch(uRelief, o + ivec2(0, 1), 0).r, texelFetch(uRelief, o + ivec2(1, 1), 0).r, t.x), t.y), deep = vP.y - low;
        if (deep < 0.0015) discard;
        vec2 drift = vF.ba * uTime * 0.0;
        float e = 0.02, a = fbm(vP.xz * 5.0 + uTime * 0.12 + drift) + fbm(vP.xz * 8.0 - uTime * 0.1);
        vec2 g = vec2(fbm((vP.xz + vec2(e, 0)) * 5.0 + uTime * 0.12) + fbm((vP.xz + vec2(e, 0)) * 8.0 - uTime * 0.1) - a, fbm((vP.xz + vec2(0, e)) * 5.0 + uTime * 0.12) + fbm((vP.xz + vec2(0, e)) * 8.0 - uTime * 0.1) - a) / e;
        vec3 n = normalize(vec3(-g.x * 0.05, 1.0, -g.y * 0.05)), v = normalize(cameraPosition - vP);
        // Stirred earth makes shallow water brown; it clears with depth.
        vec3 c = mix(vec3(0.24, 0.17, 0.10), vec3(0.05, 0.20, 0.24), smoothstep(0.04, 0.45, deep));
        float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0);
        c = mix(c * (1.0 - uNight * 0.8), uAir, 0.12 + fr * 0.75) + uSunC * pow(max(dot(n, normalize(uSun + v)), 0.0), 260.0) * 0.8;
        // Foam where it runs fast.
        c = mix(c, vec3(0.85), smoothstep(0.25, 0.9, length(vF.ba)) * smoothstep(0.45, 0.7, vn(vP.xz * 30.0 + uTime)) * 0.6);
        gl_FragColor = vec4(c, smoothstep(0.0, 0.045, deep) * 0.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export class Site {
  private f = field(NODES);
  /** Relief, bare earth, damp: also tells the grass where to grow. */
  get field(): T.Texture {
    return this.f;
  }
  /** Where whatever was laid on the ground is gone (tarmac, paving of a yard), then where new tarmac lies: see `COAT`. */
  readonly torn = new T.DataTexture(new Uint8Array(NODES * NODES * 2), NODES, NODES, T.RGFormat);
  private slabs: T.InstancedMesh;
  private pallets: T.InstancedMesh;
  /** Tarmac of this site: where it lies, and where it is still hot. Smooth between samples, for a clean edge. */
  private tar = new T.DataTexture(new Uint8Array(NODES * NODES * 2), NODES, NODES, T.RGFormat);
  private w = field(POOL_NODES);
  /** Marks on the ground, two small numbers per sample. */
  readonly marks: T.DataTexture;
  /** Lumps lying on freshly moved earth around the machine, and those rolling down a slope. */
  private lumps: T.InstancedMesh;
  private rolls: { x: number; y: number; z: number; vx: number; vz: number; t: number; r: number }[] = [];
  private spot = [-9, -9];
  private beat = 0;
  private ground: T.Mesh;
  private pool: T.Mesh;
  private stones: T.InstancedMesh;
  private bits: T.InstancedMesh;
  private woods: T.InstancedMesh[] = [];
  /** What stays of a broken tree, and the disc of earth between the roots of a torn one. */
  private stumps: T.InstancedMesh;
  private plates: T.InstancedMesh;
  private stems: Stem[] = [];
  readonly plants: Plants;
  private m4 = new T.Matrix4();
  private n4 = new T.Matrix4();
  private p = new T.Vector3();
  private q = new T.Quaternion();
  private s = new T.Vector3();
  private ax = new T.Vector3();
  /** Cells whose trees were knocked down. */
  readonly felled = new Set<number>();
  constructor(
    private scene: T.Scene,
    private soil: Soil,
    readonly x0: number,
    readonly z0: number,
    map: T.Texture,
    leaf: T.Material,
    shapes: T.BufferGeometry[],
    trees: Felled[],
    beds: Bed[],
    level: number,
    shade?: T.Material,
  ) {
    this.plants = new Plants(soil);
    this.marks = new T.DataTexture(new Uint8Array(NODES * NODES * 4), NODES, NODES);
    this.marks.minFilter = this.marks.magFilter = T.NearestFilter;
    this.marks.needsUpdate = true;
    // The light works on every pixel: the mesh itself may be coarser on a modest machine.
    this.ground = new T.Mesh(
      grid(mobile || level < 2 ? 4 : level < 3 ? 2 : 1, x0, z0),
      soilMat(map, this.f, this.marks, this.tar, x0, z0),
    );
    this.pool = new T.Mesh(grid(COARSE, x0, z0), poolMat(this.w, this.f, x0, z0));
    this.pool.renderOrder = 1;
    const mat = boulder();
    this.stones = new T.InstancedMesh(crag(level > 1 ? 4 : 2), mat, 220);
    this.slabs = new T.InstancedMesh(slab(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 220);
    this.pallets = new T.InstancedMesh(
      pallet(),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      12,
    );
    const dirt = new T.MeshLambertMaterial({ flatShading: true });
    this.bits = new T.InstancedMesh(lump(3), dirt, CLODS);
    this.lumps = new T.InstancedMesh(lump(8), dirt, LUMPS + ROLLS);
    this.lumps.count = 0;
    for (const m of [this.ground, this.stones, this.slabs, this.bits, this.lumps]) m.receiveShadow = true;
    this.stones.castShadow = this.slabs.castShadow = this.pallets.castShadow = this.bits.castShadow = true;
    const by = new Map<number, Felled[]>();
    for (const t of trees) by.set(t.kind, [...(by.get(t.kind) ?? []), t]);
    for (const [k, l] of by) {
      const mesh = new T.InstancedMesh(shapes[k], leaf, l.length);
      l.forEach((t, i) => {
        mesh.setMatrixAt(i, t.m);
        mesh.setColorAt(i, t.c);
        this.p.setFromMatrixPosition(t.m);
        const w = this.s.setFromMatrixScale(t.m),
          low = k === 4;
        this.stems.push({
          p: this.plants.add(
            this.p.x - x0,
            this.p.y,
            this.p.z - z0,
            w.y * (low ? 0.16 : 0.58),
            w.x * (low ? 0.1 : k ? 0.14 : 0.1),
            !low,
          ),
          m: t.m,
          cell: t.cell,
          hid: false,
          i,
          mesh,
          last: 0,
        });
      });
      this.woods.push(mesh);
    }
    for (const b of beds) {
      const mesh = new T.InstancedMesh(b.shape, leaf, b.l.length);
      b.l.forEach((t, i) => {
        mesh.setMatrixAt(i, t.m);
        mesh.setColorAt(i, t.c);
        this.p.setFromMatrixPosition(t.m);
        const w = this.s.setFromMatrixScale(t.m);
        this.stems.push({
          p: this.plants.add(this.p.x - x0, this.p.y, this.p.z - z0, w.y * b.tall, w.x * b.crown, false),
          m: t.m,
          cell: -1,
          hid: false,
          i,
          mesh,
          last: 0,
        });
      });
      this.woods.push(mesh);
    }
    for (const m of this.woods) {
      m.castShadow = m.receiveShadow = true;
      if (shade) m.customDepthMaterial = shade;
    }
    const cut = new T.CylinderGeometry(0.92, 1.18, 1, 14, 3).translate(0, 0.5, 0),
      up = cut.attributes.position;
    // Splinters: wood never breaks clean.
    for (let i = 0; i < up.count; i++)
      if (up.getY(i) > 0.99)
        up.setY(i, 1 + 0.14 * Math.sin(up.getX(i) * 9 + up.getZ(i) * 13) + 0.1 * Math.sin(i * 7.7));
    cut.computeVertexNormals();
    this.stumps = new T.InstancedMesh(
      cut,
      [
        new T.MeshStandardMaterial({ color: '#4a3b2c', roughness: 1 }),
        new T.MeshStandardMaterial({ color: '#c9a677', roughness: 0.9 }),
        new T.MeshStandardMaterial({ color: '#4a3b2c' }),
      ],
      Math.max(1, trees.length),
    );
    this.plates = new T.InstancedMesh(roots(), dirt, Math.max(1, trees.length));
    for (const m of [this.stumps, this.plates]) {
      m.count = 0;
      m.castShadow = m.receiveShadow = true;
    }
    for (const m of [
      this.ground,
      this.pool,
      this.stones,
      this.slabs,
      this.pallets,
      this.bits,
      this.lumps,
      this.stumps,
      this.plates,
      ...this.woods,
    ]) {
      m.frustumCulled = false;
      scene.add(m);
    }
    this.torn.unpackAlignment = 1;
    this.tar.unpackAlignment = 1;
    this.tar.minFilter = this.tar.magFilter = T.LinearFilter;
    this.tar.needsUpdate = true;
    this.torn.needsUpdate = true;
    this.blank = uni.torn.value;
    uni.torn.value = this.torn;
    uni.hole.value.set(x0, z0, x0 + SITE, z0 + SITE);
  }
  /** Sends to the graphics card the part of the ground that changed, and nothing else. */
  private upload() {
    const o = this.soil,
      c = o.changed(),
      d = this.f.image.data as Float32Array,
      k4 = this.marks.image.data as Uint8Array,
      hole = this.torn.image.data as Uint8Array,
      tar = this.tar.image.data as Uint8Array;
    let rip = false,
      laid = false;
    // Earth dries everywhere, slowly: a few rows at each picture keep up with it.
    this.beat = (this.beat + 1) % 48;
    const row = Math.floor((this.beat / 48) * NODES),
      last = Math.floor(((this.beat + 1) / 48) * NODES) - 1,
      put = (x0: number, z0: number, x1: number, z1: number, all: boolean) => {
        for (let z = z0; z <= z1; z++) {
          for (let x = x0; x <= x1; x++) {
            const i = z * NODES + x,
              k = i * 4;
            d[k + 2] = o.wet[i];
            if (!all) continue;
            d[k] = o.h[i];
            d[k + 1] = Math.max(d[k + 1], Math.min(1, Math.max(o.loose[i] * 45, Math.abs(o.h[i] - o.was[i]) * 30)));
            // Depth of the dig, below zero: which layer of the ground shows.
            const skin = o.skin[i] > 0 && o.paved[i] === 1,
              whole = (o.paved[i] === 1 && !skin) || o.fixed[i] > 0,
              // Earth spilled on it hides it.
              cover = skin ? Math.round(255 * Math.max(0, 1 - o.loose[i] * 120)) : 0,
              hot = o.coat[i] === COAT.hot ? cover : 0;
            if (tar[i * 2] !== cover || tar[i * 2 + 1] !== hot) {
              tar[i * 2] = cover;
              tar[i * 2 + 1] = hot;
              laid = true;
            }
            d[k + 3] = whole ? Math.max(0, 1 - o.loose[i] * 400) : Math.min(0, o.h[i] - o.was[i]);
            const gone = o.paved[i] === 2 || (!whole && o.was[i] - o.h[i] > 0.008) ? 255 : 0;
            if (gone !== hole[i * 2] || o.coat[i] * 16 !== hole[i * 2 + 1]) {
              hole[i * 2] = gone;
              hole[i * 2 + 1] = o.coat[i] * 16;
              rip = true;
            }
            k4[k] = o.print[i] | ((o.grass[i] >> 3) << 3);
            k4[k + 1] = o.way[i];
            // Loose earth keeps the colour of where it came from; under it shows the layer the dig has reached.
            k4[k + 2] = (o.loose[i] > 0.012 ? o.tone[i] : o.stratum(i, Math.max(0, o.was[i] - o.h[i]))) * 255;
            k4[k + 3] = Math.min(1, o.loose[i] / 0.05) * 255;
          }
          const s = (z * NODES + x0) * 4,
            n = (x1 - x0 + 1) * 4;
          this.f.addUpdateRange(s, n);
          if (all) this.marks.addUpdateRange(s, n);
        }
      };
    put(0, row, NODES - 1, last, false);
    if (c) {
      put(c[0], c[1], c[2], c[3], true);
      this.marks.needsUpdate = true;
    }
    if (rip) this.torn.needsUpdate = true;
    if (laid) this.tar.needsUpdate = true;
    this.f.needsUpdate = true;
    return !!c;
  }
  /** Lumps on loose earth: always the same ones at the same spots, so that nothing pops when the machine moves. */
  private scatter(X: number, Z: number) {
    const o = this.soil,
      G = 0.034,
      n = 34,
      cx = Math.round(X / G),
      cz = Math.round(Z / G);
    let k = 0;
    for (let b = -n; b <= n && k < LUMPS; b++)
      for (let a = -n; a <= n && k < LUMPS; a++) {
        if (a * a + b * b > n * n) continue;
        const s = Math.sin((cx + a) * 127.1 + (cz + b) * 311.7) * 43758.5453,
          h = s - Math.floor(s),
          x = (cx + a + ((h * 7.3) % 1)) * G,
          z = (cz + b + ((h * 13.7) % 1)) * G;
        if (x < 0.1 || z < 0.1 || x > SITE - 0.1 || z > SITE - 0.1) continue;
        const i = Math.round(z * FINE) * NODES + Math.round(x * FINE),
          l = o.loose[i];
        if (l < 0.014 || o.print[i] || h > Math.min(0.75, 0.2 + l * 9)) continue;
        // Many crumbs, few big lumps; the edge of the circle fades in.
        const edge = 1 - Math.hypot(a, b) / n,
          r = (0.0028 + ((h * 31.7) % 1) ** 5 * 0.013) * Math.min(1, edge * 5) * (1 - o.wet[i] * 0.35);
        this.q.setFromAxisAngle(this.ax.set((h * 3) % 1, (h * 5) % 1, 0.4).normalize(), h * 40);
        this.m4.compose(this.p.set(this.x0 + x, o.y(x, z) + r * 0.25, this.z0 + z), this.q, this.s.set(r, r * 0.75, r));
        this.lumps.setColorAt(k, hue(o.tone[i]));
        this.lumps.setMatrixAt(k++, this.m4);
      }
    this.still = k;
  }
  private still = 0;
  /** Crumbs that run down a slope as it gives way. */
  private tumble(dt: number) {
    const o = this.soil;
    for (const [x, z] of o.falls) {
      if (this.rolls.length >= ROLLS) break;
      this.rolls.push({ x, y: o.y(x, z), z, vx: 0, vz: 0, t: 0, r: 0.003 + Math.random() ** 3 * 0.011 });
    }
    o.falls.length = 0;
    this.rolls = this.rolls.filter((q) => q.t < 1.6);
    this.rolls.forEach((q, i) => {
      const [a, b] = o.slope(q.x, q.z, 0.03),
        drag = Math.exp(-dt * 2.6);
      q.t += dt;
      q.vx = (q.vx - a * 2.6 * dt) * drag;
      q.vz = (q.vz - b * 2.6 * dt) * drag;
      q.x = Math.max(0.1, Math.min(SITE - 0.1, q.x + q.vx * dt));
      q.z = Math.max(0.1, Math.min(SITE - 0.1, q.z + q.vz * dt));
      const hop = Math.abs(Math.sin(q.t * 17)) * Math.hypot(q.vx, q.vz) * 0.03,
        r = q.r * Math.min(1, (1.6 - q.t) * 4);
      this.q.setFromAxisAngle(this.ax.set(q.vz + 0.01, 0, -q.vx).normalize(), q.t * 14);
      this.m4.compose(
        this.p.set(this.x0 + q.x, o.y(q.x, q.z) + r * 0.6 + hop, this.z0 + q.z),
        this.q,
        this.s.setScalar(r),
      );
      this.lumps.setMatrixAt(this.still + i, this.m4);
      this.lumps.setColorAt(this.still + i, hue(o.tone[Math.round(q.z * FINE) * NODES + Math.round(q.x * FINE)]));
    });
    this.lumps.count = this.still + this.rolls.length;
    this.lumps.instanceMatrix.needsUpdate = true;
    if (this.lumps.instanceColor) this.lumps.instanceColor.needsUpdate = true;
  }
  /**
   * `eye`: the camera; `at`: where the work goes on. Seen from outside, a tree that would hide the machine steps out of
   * the picture; `inside` the cab, everything stays: this is where one watches it bend.
   */
  update(dt: number, eye: T.Vector3, at: { x: number; z: number }, inside = false) {
    const o = this.soil;
    if (this.upload() || Math.hypot(at.x - this.spot[0], at.z - this.spot[1]) > 0.06) {
      this.spot = [at.x, at.z];
      this.scatter(at.x, at.z);
    }
    this.tumble(dt);
    const w = this.w.image.data as Float32Array;
    for (let z = 0; z < POOL_NODES; z++)
      for (let x = 0; x < POOL_NODES; x++) {
        const i = z * POOL_NODES + x,
          v = o.water[i],
          [a, b] = o.stream(i);
        let top = o.h[(z * NODES + x) * COARSE] + v;
        // Dry, next to water: the surface goes on level until it meets the ground.
        if (v <= 0.002) {
          let n = 0,
            sum = 0;
          for (const [a, b] of ROUND) {
            const X = x + a,
              Z = z + b;
            if (X < 0 || Z < 0 || X >= POOL_NODES || Z >= POOL_NODES) continue;
            const d = o.water[Z * POOL_NODES + X];
            if (d <= 0.002) continue;
            sum += d + o.h[(Z * NODES + X) * COARSE];
            n++;
          }
          top = n ? Math.min(sum / n, top + 0.02) : top - 0.05;
        }
        w[i * 4] = top;
        w[i * 4 + 1] = v;
        w[i * 4 + 2] = a;
        w[i * 4 + 3] = b;
      }
    this.w.needsUpdate = true;
    const rows = [0, 0, 0];
    o.stones.forEach((s) => {
      const k = s.load ? 2 : s.slab ? 1 : 0;
      if (rows[k] >= [220, 220, 12][k]) return;
      this.q.set(...s.q);
      this.m4.compose(this.p.set(this.x0 + s.x, s.y, this.z0 + s.z), this.q, this.s.setScalar(s.r));
      [this.stones, this.slabs, this.pallets][k].setMatrixAt(rows[k]++, this.m4);
    });
    [this.stones, this.slabs, this.pallets].forEach((m, k) => {
      m.count = rows[k];
      m.instanceMatrix.needsUpdate = true;
    });
    const n = Math.min(CLODS, o.clods.length);
    for (let i = 0; i < n; i++) {
      const c = o.clods[i];
      // They turn as they fall, each its own way.
      const r = Math.cbrt(c.vol) * 0.5 * (0.6 + ((c.vx * 97 + 50) % 1) * 0.7);
      this.q.setFromAxisAngle(this.ax.set(c.vx * 9 + 0.1, 0.3, c.vz * 9).normalize(), c.y * 26 + c.vx * 60);
      this.m4.compose(
        this.p.set(this.x0 + c.x, c.y, this.z0 + c.z),
        this.q,
        this.s.set(r, r * (0.7 + (i % 5) * 0.1), r),
      );
      this.bits.setMatrixAt(i, this.m4);
      this.bits.setColorAt(i, hue(c.tone));
    }
    this.bits.count = n;
    this.bits.instanceMatrix.needsUpdate = true;
    if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
    this.clock += dt;
    let broken = 0,
      torn = 0;
    for (const t of this.stems) {
      const p = t.p,
        near = !inside && t.cell >= 0 && p.rooted && (this.x0 + p.x - eye.x) ** 2 + (this.z0 + p.z - eye.z) ** 2 < 0.4,
        now = +p.gone + p.lean * 3 + p.a + p.x * 7 + p.y * 11 + p.z * 13;
      if (!p.rooted && t.cell >= 0) this.felled.add(t.cell);
      if (p.stump) {
        t.stump ??= [p.x, p.y - p.stump, p.z];
        const r = p.thick / 2 / METRES;
        this.m4.compose(
          this.p.set(this.x0 + t.stump[0], t.stump[1] - 0.01, this.z0 + t.stump[2]),
          this.q.setFromAxisAngle(this.ax.set(0, 1, 0), p.thick * 50),
          this.s.set(r, p.stump + 0.01, r),
        );
        this.stumps.setMatrixAt(broken++, this.m4);
      }
      if (p.plate) {
        this.q.setFromAxisAngle(this.ax.set(Math.cos(p.a), 0, -Math.sin(p.a)), p.lean);
        this.m4.compose(this.p.set(this.x0 + p.x, p.y, this.z0 + p.z), this.q, this.s.setScalar(p.plate));
        this.plates.setColorAt(torn, hue(0.12));
        this.plates.setMatrixAt(torn++, this.m4);
      }
      if (near === t.hid && !p.shake && !t.shook && Math.abs(now - t.last) < 1e-5) continue;
      t.shook = p.shake > 0;
      t.hid = near;
      t.last = now;
      if (near || p.gone) this.m4.makeScale(0, 0, 0);
      else {
        this.q.setFromAxisAngle(this.ax.set(Math.cos(p.a), 0, -Math.sin(p.a)), p.lean + this.shiver(p, 0));
        if (p.shake) this.q.multiply(this.q2.setFromAxisAngle(this.ax.set(0.6, 0, 0.8), this.shiver(p, 1)));
        this.m4.compose(this.p.set(this.x0 + p.x, p.y, this.z0 + p.z), this.q, this.s.setScalar(1));
        this.m4.multiply(this.n4.copy(t.m).setPosition(0, 0, 0));
      }
      t.mesh.setMatrixAt(t.i, this.m4);
      t.mesh.instanceMatrix.needsUpdate = true;
    }
    this.stumps.count = broken;
    this.plates.count = torn;
    this.stumps.instanceMatrix.needsUpdate = this.plates.instanceMatrix.needsUpdate = true;
    if (this.plates.instanceColor) this.plates.instanceColor.needsUpdate = true;
  }
  private clock = 0;
  private q2 = new T.Quaternion();
  /** Quick shiver of a crown that was hit, smaller on a tall tree. */
  private shiver(p: Plant, k: number) {
    return p.shake ? (Math.sin(this.clock * (13 + k * 4) + p.x * 31 + k * 2) * p.shake * 0.028) / (0.5 + p.tall) : 0;
  }
  private blank: T.Texture;
  dispose() {
    uni.torn.value = this.blank;
    this.torn.dispose();
    this.tar.dispose();
    uni.hole.value.set(-9, -9, -9, -9);
    for (const m of [
      this.ground,
      this.pool,
      this.stones,
      this.slabs,
      this.pallets,
      this.bits,
      this.lumps,
      this.stumps,
      this.plates,
    ]) {
      this.scene.remove(m);
      m.geometry.dispose();
      for (const q of [m.material].flat()) q.dispose();
    }
    // Shapes and leaves belong to the forest of the map.
    for (const m of this.woods) {
      this.scene.remove(m);
      m.dispose();
    }
    this.marks.dispose();
    this.f.dispose();
    this.w.dispose();
  }
}
