/**
 * What the eye expects once it stands on the ground: blades of grass that bend, trees with leaves, a sky mirrored in
 * windows and metal. Everything here lives around the player only, and nothing of it exists on the map seen from above.
 */
import { MAP } from '@mandat/shared';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Level } from '../drive/power.ts';
import { FINE, NODES } from '../drive/soil.ts';
import { S } from '../state.ts';
import { covered } from './bends.ts';
import { BRAMBLE, CATTAIL, CRAG, FERN, GRASS, HAZEL, HEATHER, HERBS, ROCK, RUBBLE, SHRUB } from './flora.ts';
import { flash, headlights } from './glints.ts';
import { type Grove, grove } from './grove.ts';
import { bare, uni } from './look.ts';
import { ambience, boulder, sky, vault } from './real.ts';
import { STEPS } from './round.ts';
import { crag } from './site.ts';

/** Tufts, how far they grow, how far trees have leaves. */
/** `wood`: trees in full around the eye, in cells. `far`: beyond, a grove is a few masses of leaves. */
const RICH: Record<Level, { tufts: number; reach: number; wood: number; far: number }> = {
  0: { tufts: 0, reach: 0, wood: 0, far: 0 },
  1: { tufts: 9000, reach: 3.2, wood: 6, far: 13 },
  2: { tufts: 34000, reach: 5, wood: 11, far: 24 },
  3: { tufts: 80000, reach: 7.5, wood: 18, far: 40 },
};
let seed = 3;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// --- Leaves ---
/** Two sprays on one sheet: leaves on the left, needles on the right. */
function sprays() {
  const n = 256,
    c = document.createElement('canvas');
  c.width = n * 2;
  c.height = n;
  const g = c.getContext('2d')!;
  for (let k = 0; k < 95; k++) {
    const a = rnd() * 6.28,
      r = Math.sqrt(rnd()) * n * 0.4,
      v = 150 + rnd() * 105;
    g.save();
    g.translate(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r);
    g.rotate(a + (rnd() - 0.5) * 1.6);
    g.fillStyle = `rgb(${v},${v},${v * 0.94})`;
    g.beginPath();
    g.moveTo(-15, 0);
    g.quadraticCurveTo(-3, -10, 17, 0);
    g.quadraticCurveTo(-3, 10, -15, 0);
    g.fill();
    g.strokeStyle = `rgba(90,90,80,.5)`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-14, 0);
    g.lineTo(14, 0);
    g.stroke();
    g.restore();
  }
  for (let k = 0; k < 9; k++) {
    // A twig from the middle, with its needles on both sides.
    const a = (k / 9) * 6.28 + rnd() * 0.4,
      l = n * (0.32 + rnd() * 0.14);
    g.save();
    g.translate(n * 1.5, n / 2);
    g.rotate(a);
    g.strokeStyle = '#6d5a48';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(l, 0);
    g.stroke();
    for (let i = 0; i < 34; i++) {
      const x = (i / 34) * l + 6,
        h = 24 * (1 - i / 48),
        v = 140 + rnd() * 115;
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = 3;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 13, s * h);
        g.stroke();
      }
    }
    g.restore();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
class Crown {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  card: number[] = [];
  /** A sheet of leaves: centre, size, orientation, shade, and where the light comes out of the tree. */
  sheet(x: number, y: number, z: number, s: number, q: T.Quaternion, out: T.Vector3, v: number, needle: boolean) {
    const at = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ];
    const w = new T.Vector3();
    for (const [a, b] of at) {
      w.set(a * s, b * s, 0).applyQuaternion(q);
      this.p.push(x + w.x, y + w.y, z + w.z);
      this.n.push(out.x, out.y, out.z);
      this.c.push(v, v, v);
      this.card.push(((a + 1) / 2) * 0.5 + (needle ? 0.5 : 0), (b + 1) / 2, 1);
    }
  }
  solid(g: T.BufferGeometry, r: number, gr: number, b: number, tint = 0) {
    // Rounded, not cut in facets: neighbours share their normals before each triangle gets its own corners.
    g.computeVertexNormals();
    const q = g.index ? g.toNonIndexed() : g;
    const P = q.attributes.position,
      N = q.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i));
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.c.push(r, gr, b);
      this.card.push(0, 0, tint);
    }
  }
  trunk(h: number, r: number, c: [number, number, number], limbs: [number, number, number, number][] = []) {
    const g = new T.CylinderGeometry(r * 0.45, r, h, 9, 5);
    g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    // Roots spread, and no trunk is a pipe.
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        k = 1 + Math.max(0, 1 - y / 0.05) * 0.5 + Math.sin(y * 60 + p.getX(i) * 90) * 0.06;
      p.setXYZ(i, p.getX(i) * k + Math.sin(y * 9) * r * 0.25, y, p.getZ(i) * k);
    }
    this.solid(g, ...c);
    for (const [x, y, z, t] of limbs) {
      const d = new T.Vector3(x, y - h * t, z),
        b = new T.CylinderGeometry(r * 0.14, r * 0.36, d.length(), 5);
      b.translate(0, d.length() / 2, 0);
      b.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
      b.translate(0, h * t, 0);
      this.solid(b, ...c);
    }
  }
  /** `size`: of each spray; far away, a few large ones do the work of many. */
  cloud(x: number, y: number, z: number, r: number, heart: number, count: number, needle = false, size = 1) {
    const o = new T.Vector3(),
      q = new T.Quaternion(),
      e = new T.Euler();
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996,
        h = 1 - ((i + 0.5) / count) * 2,
        k = Math.sqrt(1 - h * h),
        d = r * (0.62 + rnd() * 0.42);
      o.set(Math.cos(a) * k, h, Math.sin(a) * k);
      const X = x + o.x * d,
        Y = y + o.y * d * 0.9,
        Z = z + o.z * d;
      e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
      q.setFromEuler(e);
      const n = new T.Vector3(X, (Y - heart) * 1.1 + 0.05, Z).normalize().lerp(o, 0.4).normalize();
      this.sheet(
        X,
        Y,
        Z,
        r * (0.42 + rnd() * 0.18) * size,
        q,
        n,
        0.5 + 0.5 * Math.min(1, Math.max(0, (Y - heart + r) / (r * 2.2))) * (0.75 + rnd() * 0.35),
        needle,
      );
    }
    // The dark heart of the crown: no daylight goes straight through.
    // A bush is thin: its heart is mostly twigs.
    // Leaves in its shade, all around it.
    const inner = size === 1 ? Math.round(count * (heart < 0.1 ? 0.55 : 0.7)) : 0;
    for (let i = 0; i < inner; i++) {
      const a = i * 2.39996 + 1,
        h = 1 - ((i + 0.5) / inner) * 2,
        k = Math.sqrt(1 - h * h);
      o.set(Math.cos(a) * k, h, Math.sin(a) * k);
      q.setFromEuler(e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
      this.sheet(
        x + o.x * r * 0.5,
        y + o.y * r * 0.46,
        z + o.z * r * 0.5,
        r * 0.46,
        q,
        o.clone(),
        0.2 + rnd() * 0.2,
        needle,
      );
    }
    const g = new T.IcosahedronGeometry(r * (heart < 0.1 ? (size > 1 ? 0.34 : 0.2) : 0.46), size > 1 ? 0 : 1),
      p = g.attributes.position;
    // Hollows and lumps, and no two facets of the same shade: between the leaves one sees more leaves, never a ball.
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.2 * Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + x * 40) * Math.cos(p.getZ(i) * 83 + y * 30);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.9, p.getZ(i) * k);
    }
    g.translate(x, y, z);
    const from = this.c.length;
    this.solid(g, 0.06, 0.06, 0.06, 2);
    for (let i = from; i < this.c.length; i++) {
      const v = Math.floor((i - from) / 3);
      this.c[i] *= 0.55 + (Math.sin(Math.floor(v / 3) * 12.9 + x * 70) * 0.5 + 0.5) * 0.5 + (v % 3) * 0.16;
    }
  }
  build() {
    const g = new T.BufferGeometry();
    for (const [k, l] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
      ['card', this.card],
    ] as const)
      g.setAttribute(k, new T.Float32BufferAttribute(l, 3));
    return g;
  }
}
const BARK: [number, number, number] = [0.12, 0.075, 0.045];
/** Marks a simple shape as wood and masses, without a single leaf cut out of the sheet. */
function solid(g: T.BufferGeometry) {
  const n = g.attributes.position.count;
  g.setAttribute(
    'card',
    new T.BufferAttribute(
      new Float32Array(n * 3).map((_, i) => (i % 3 === 2 ? 2 : 0)),
      3,
    ),
  );
  return g;
}
/** Same order and size as the simple shapes of the map. `far`: a third of the leaves, three times as large. */
export function woods(far = false) {
  const spruce = new Crown();
  // The leader of the tree is green: the trunk stops under it.
  spruce.trunk(0.52, 0.028, BARK);
  const q = new T.Quaternion(),
    e = new T.Euler();
  for (let l = 0; l < 9; l += far ? 2 : 1) {
    const y = 0.1 + l * 0.063,
      r = 0.215 * (1 - l / 9.8),
      n = (far ? 6 : 9) - (l >> 1) * (far ? 0.6 : 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + l * 0.7;
      e.set(-1.25 + rnd() * 0.25, a, rnd() * 0.5, 'YXZ');
      q.setFromEuler(e);
      const o = new T.Vector3(Math.sin(a) * 0.8, 0.55, Math.cos(a) * 0.8);
      spruce.sheet(
        Math.sin(a) * r * 0.58,
        y - r * 0.12,
        Math.cos(a) * r * 0.58,
        (r * 0.6 + 0.02) * (far ? 1.35 : 1),
        q,
        o,
        0.5 + rnd() * 0.3 + l * 0.03,
        true,
      );
    }
  }
  const core = new T.ConeGeometry(0.11, 0.55, 8);
  core.translate(0, 0.36, 0);
  spruce.solid(core, 0.16, 0.16, 0.16, 2);
  const make = (
    B: number[][],
    heart: number,
    h: number,
    r: number,
    bark: [number, number, number],
    each: number,
    needle = false,
  ) => {
    const k = new Crown();
    k.trunk(
      h,
      r,
      bark,
      B.slice(1).map(([x, y, z]) => [x, y, z, 0.55] as [number, number, number, number]),
    );
    for (const [x, y, z, R] of B)
      k.cloud(x, y, z, R, heart, Math.round(each * (0.6 + R * 4) * (far ? 0.3 : 1)), needle, far ? 1.65 : 1);
    return k.build();
  };
  return [
    spruce.build(),
    make(
      [
        [0, 0.41, 0, 0.16],
        [0.12, 0.32, 0.05, 0.12],
        [-0.11, 0.33, 0.07, 0.12],
        [0.01, 0.31, -0.12, 0.12],
        [-0.03, 0.29, 0.13, 0.1],
        [0.07, 0.42, -0.08, 0.1],
      ],
      0.34,
      0.34,
      0.034,
      BARK,
      24,
    ),
    make(
      [
        [0, 0.52, 0, 0.085],
        [0.03, 0.42, 0.02, 0.105],
        [-0.035, 0.35, -0.02, 0.1],
        [0.02, 0.27, -0.03, 0.085],
      ],
      0.38,
      0.46,
      0.019,
      [0.72, 0.7, 0.64],
      24,
    ),
    make(
      [
        [0, 0.52, 0, 0.12],
        [0.11, 0.45, 0.03, 0.095],
        [-0.1, 0.46, 0.05, 0.1],
        [0, 0.44, -0.11, 0.095],
      ],
      0.42,
      0.44,
      0.028,
      [0.3, 0.13, 0.06],
      24,
      true,
    ),
    make(
      [
        [0, 0.09, 0, 0.1],
        [0.09, 0.06, 0.03, 0.075],
        [-0.07, 0.06, 0.06, 0.08],
        [0.01, 0.05, -0.09, 0.07],
      ],
      0.04,
      0.05,
      0.012,
      BARK,
      20,
    ),
    solid(bare(far)),
    // Oak: masses of leaves apart from each other, on spread boughs.
    make(
      [
        [0.02, 0.43, 0, 0.13],
        [0.18, 0.33, 0.05, 0.105],
        [-0.16, 0.35, 0.08, 0.11],
        [0.04, 0.32, -0.18, 0.105],
        [-0.05, 0.29, 0.19, 0.095],
      ],
      0.33,
      0.3,
      0.05,
      BARK,
      24,
    ),
    // Willow: long sheets hanging all around a low dome.
    (() => {
      const k = new Crown();
      k.trunk(0.34, 0.04, BARK, [
        [0.1, 0.38, 0.03, 0.5],
        [-0.09, 0.38, 0.05, 0.55],
        [0, 0.38, -0.1, 0.5],
      ]);
      k.cloud(0, 0.4, 0, 0.14, 0.3, far ? 9 : 26, false, far ? 1.65 : 1);
      const n = far ? 26 : 84;
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996,
          r = 0.13 + 0.08 * rnd(),
          y = 0.4 - 0.28 * ((i * 0.618) % 1);
        e.set(rnd() * 0.3 - 0.15, a + rnd() * 0.6 - 0.3, rnd() * 0.4, 'YXZ');
        k.sheet(
          Math.sin(a) * r,
          y,
          Math.cos(a) * r,
          far ? 0.075 : 0.042,
          q.setFromEuler(e),
          new T.Vector3(Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8),
          0.5 + y * 0.9,
          false,
        );
      }
      return k.build();
    })(),
    // Poplar: a flame.
    make(
      [
        [0, 0.17, 0, 0.075],
        [0.008, 0.27, 0.005, 0.085],
        [-0.006, 0.37, 0.006, 0.083],
        [0.005, 0.47, -0.006, 0.07],
        [0, 0.56, 0, 0.052],
        [0, 0.63, 0, 0.034],
      ],
      0.36,
      0.6,
      0.024,
      [0.3, 0.26, 0.2],
      20,
    ),
  ];
}
/** Garden trees: mostly round ones, a birch, a spreading one, a poplar. */
const GARDEN = [1, 1, 1, 2, 6, 8];
/** Bushes, brambles and heather with real leaves, in place of the simple ones of the map. */
export function thickets() {
  const grow = (B: number[][], each: number, stems: [number, number, number][] = []) => {
    const k = new Crown();
    for (const [x, y, z] of stems) k.trunk(0.03, 0.006, BARK, [[x, y, z, 0.2]]);
    for (const [x, y, z, R] of B) k.cloud(x, y, z, R, 0.02, Math.round(each * 1.7 * (0.6 + R * 4)));
    return k.build();
  };
  return new Map<number, T.BufferGeometry>([
    [GRASS, wisps(70, 0.11, 0.05, 0.12, 0.035, 0.0016)],
    [FERN, wisps(34, 0.03, 0.05, 0.09, 0.07, 0.005)],
    [CATTAIL, wisps(46, 0.07, 0.13, 0.24, 0.03, 0.0022)],
    [
      SHRUB,
      grow(
        [
          [0, 0.1, 0, 0.1],
          [0.09, 0.07, 0.04, 0.075],
          [-0.075, 0.065, 0.065, 0.07],
          [0.02, 0.06, -0.095, 0.07],
        ],
        20,
      ),
    ],
    [
      HAZEL,
      grow(
        [0, 1, 2, 3, 4, 5].map((i) => [
          Math.sin(i * 1.05) * 0.1,
          0.2 + (i % 2) * 0.07,
          Math.cos(i * 1.05) * 0.1,
          0.075,
        ]),
        18,
        [0, 1, 2, 3, 4, 5].map((i) => [Math.sin(i * 1.05) * 0.1, 0.2 + (i % 2) * 0.06, Math.cos(i * 1.05) * 0.1]),
      ),
    ],
    [
      BRAMBLE,
      grow(
        [0, 1, 2, 3, 4].map((i) => [Math.sin(i * 1.3) * 0.12, 0.045, Math.cos(i * 1.3) * 0.12, 0.066]),
        16,
      ),
    ],
    [
      HEATHER,
      grow(
        [
          [0, 0.04, 0, 0.055],
          ...[0, 1, 2, 3, 4].map((i) => [Math.sin(i * 1.26) * 0.09, 0.028, Math.cos(i * 1.26) * 0.09, 0.045]),
        ],
        15,
      ),
    ],
  ]);
}
/** Wild grass, ferns and reeds at the height of a man: many thin blades instead of a few wide ones. */
function wisps(n: number, wide: number, low: number, high: number, bend: number, w: number) {
  const p: number[] = [],
    N: number[] = [],
    c: number[] = [],
    card: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283,
      r = Math.sqrt(rnd()) * wide,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      t = a + (rnd() - 0.5) * 1.8,
      s = Math.sin(t),
      o = Math.cos(t),
      h = low + rnd() * (high - low),
      b = bend * (0.4 + rnd()),
      dry = 0.75 + rnd() * 0.45,
      at = (u: number, k: number) => [
        x + s * b * u * u + o * w * k * (1 - u),
        h * u * (1 - b * u * 0.8),
        z + o * b * u * u - s * w * k * (1 - u),
      ],
      q = [at(0, -1), at(0, 1), at(0.4, -1), at(0.4, 1), at(0.75, -1), at(0.75, 1), at(1, 0)];
    for (const k of [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]) {
      p.push(...q[k]);
      N.push(s * 0.3, 0.9, o * 0.3);
      const v = dry * (0.55 + 0.5 * (q[k][1] / high));
      c.push(v, v, v * 0.9);
      card.push(0, 0, 2);
    }
  }
  const g = new T.BufferGeometry();
  for (const [k, l] of [
    ['position', p],
    ['normal', N],
    ['color', c],
    ['card', card],
  ] as const)
    g.setAttribute(k, new T.Float32BufferAttribute(l, 3));
  return g;
}
/** Three weathered stones, in place of the solids of the map. */
function cairn() {
  const l = (
    [
      [0, 0, 0.085, 1],
      [0.1, 0.03, 0.045, 2],
      [-0.06, 0.09, 0.03, 3],
    ] as const
  ).map(([x, z, r, s]) => {
    const g = crag(2, s * 2.3);
    g.scale(r, r, r);
    g.rotateY(s * 2);
    return g.translate(x, r * 0.35, z);
  });
  return mergeGeometries(l);
}
/** `far`: for the woods beyond `uni.grove`, which steps aside for the trees around the eye. */
function leafMat(sheet: T.Texture, far = false) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.customProgramCacheKey = () => `leaves${far}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSheet: { value: sheet },
      uNoise: uni.noise,
      uNight: uni.night,
      uTime: uni.time,
      uGust: uni.gust,
      uSnow: uni.snow,
      uWhite: uni.white,
      uSunC: uni.sunC,
      uSun: uni.sun,
      uGrove: uni.grove,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uGrove; attribute vec3 card; varying vec3 vCard; varying vec3 vN; varying vec3 vP; uniform float uTime; uniform vec3 uGust;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCard = card; if (card.z < 0.5) vCard.y = position.y; vN = normal; vP = (instanceMatrix * vec4(position, 1.0)).xyz;
        { vec2 foot = instanceMatrix[3].xz; float w = 0.55 + 0.45 * sin(dot(foot, uGust.xy) * 0.33 - uTime * (0.8 + uGust.z)), f = sin(uTime * 3.1 + position.x * 31.0 + position.z * 27.0 + foot.x * 3.0);
          float k = position.y * position.y / (0.22 + position.y) * (0.05 + uGust.z * 0.7) * 0.16 * (w * 1.25 + f * 0.25 * step(0.5, card.z));
          vec3 lean = transpose(mat3(instanceMatrix)) * vec3(uGust.x, 0.0, uGust.y); float q = length(instanceMatrix[1].xyz); transformed.xz += lean.xz / q * k; ${far ? 'if (distance(foot, uGrove.xy) < uGrove.z) transformed = vec3(0.0, -90.0, 0.0);' : ''} }`,
      )
      .replace(
        '#include <color_vertex>',
        'vColor = vec4(color.rgb * (card.z > 0.5 ? instanceColor.rgb : vec3(1.0)), 1.0);',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vCard; varying vec3 vN; varying vec3 vP; uniform sampler2D uSheet, uNoise; uniform float uSnow, uNight; uniform vec3 uSunC, uSun, uWhite;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Branches part in front of the eye instead of blinding it.
        if (vCard.z > 0.5 && distance(vP, cameraPosition) < 0.22 + 0.3 * fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5)) discard;
        bool sheet = vCard.z > 0.5 && vCard.z < 1.5;
        if (sheet) { vec4 l = texture2D(uSheet, vCard.xy); if (l.a < 0.42) discard; diffuseColor.rgb *= mix(l.rgb, vec3(l.g), 0.6) * 1.32; float lm = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); if (diffuseColor.g > diffuseColor.r) diffuseColor.rgb = mix(diffuseColor.rgb, lm * vec3(0.95, 1.12, 0.6), 0.25); }
        else if (vCard.z < 0.5 && diffuseColor.r > 0.5) {
          // Birch: a thin pale skin with short dark dashes around it, black and cracked at the foot.
          float turn = atan(vN.x, vN.z), dash = texture2D(uNoise, vec2(turn * 0.21, vP.y * 7.0)).r * 0.65 + texture2D(uNoise, vec2(turn * 0.5, vP.y * 19.0)).g * 0.35, scar = texture2D(uNoise, vec2(turn * 0.3 + 0.37, vP.y * 1.9)).b, foot = texture2D(uNoise, vec2(turn * 1.1, vP.y * 1.6)).r;
          diffuseColor.rgb = mix(vec3(0.47, 0.45, 0.41), vec3(0.36, 0.32, 0.27), smoothstep(0.35, 0.65, scar) * 0.5);
          diffuseColor.rgb *= 1.0 - 0.72 * smoothstep(0.56, 0.66, dash) - 0.5 * smoothstep(0.68, 0.76, scar);
          diffuseColor.rgb = mix(vec3(0.055, 0.047, 0.04), diffuseColor.rgb, smoothstep(0.0, 0.11, vCard.y + (foot - 0.5) * 0.12)); }
        else if (vCard.z < 0.5) { float turn = atan(vN.x, vN.z), rib = texture2D(uNoise, vec2(turn * 0.55, vP.y * 0.35)).r * 0.6 + texture2D(uNoise, vec2(turn * 1.3, vP.y * 1.1)).g * 0.4; diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.6) * (0.25 + 1.25 * smoothstep(0.25, 0.75, rib)); }
        diffuseColor.rgb = mix(diffuseColor.rgb, uWhite, smoothstep(0.15, 0.7, uSnow) * smoothstep(0.2, 0.8, vN.y) * 0.8);`,
      )
      // Both faces of a leaf are lit alike, and the sun shines through.
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nif (!gl_FrontFacing) normal = -normal;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (sheet) totalEmissiveRadiance += diffuseColor.rgb * (0.16 * (1.0 - uNight)) + diffuseColor.rgb * uSunC * pow(max(0.0, dot(normalize(vP - cameraPosition), uSun)), 3.0) * 0.55;`,
      );
  };
  return m;
}

/** Shadow of the leaves, not of the sheets they are drawn on. `far`: see `leafMat`. */
function shade(sheet: T.Texture, far: boolean) {
  const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  m.customProgramCacheKey = () => `shade${far}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uSheet = { value: sheet };
    s.uniforms.uGrove = uni.grove;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 card; varying vec3 vCard; uniform vec3 uGrove;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvCard = card;${far ? ' if (distance(instanceMatrix[3].xz, uGrove.xy) < uGrove.z) transformed = vec3(0.0, -90.0, 0.0);' : ''}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCard; uniform sampler2D uSheet;')
      .replace(
        '#include <map_fragment>',
        'if (vCard.z > 0.5 && vCard.z < 1.5 && texture2D(uSheet, vCard.xy).a < 0.42) discard;',
      );
  };
  return m;
}

// --- Grass ---
function tuft() {
  const p: number[] = [],
    tip: number[] = [],
    blade = (x: number, z: number, a: number, h: number, w: number, bend: number) => {
      const c = Math.cos(a),
        s = Math.sin(a),
        at = (k: number, side: number): [number, number, number] => {
          const f = bend * k * k,
            r = side * w * (1 - k * 0.92);
          return [x + s * f + c * r, h * k * (1 - bend * k * 0.6), z + c * f - s * r];
        },
        q = [at(0, -1), at(0, 1), at(0.5, -1), at(0.5, 1), at(1, 0)];
      for (const i of [0, 1, 2, 1, 3, 2, 2, 3, 4]) {
        p.push(...q[i]);
        tip.push(i > 3 ? 1 : i > 1 ? 0.5 : 0);
      }
    };
  for (let i = 0; i < 6; i++)
    blade(
      (rnd() - 0.5) * 0.055,
      (rnd() - 0.5) * 0.055,
      rnd() * 6.28,
      0.022 + rnd() * 0.026,
      0.0013 + rnd() * 0.0009,
      0.008 + rnd() * 0.022,
    );
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      p.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('tip', new T.Float32BufferAttribute(tip, 1));
  return g;
}

export class Scenery {
  /** How far ahead of the eye the meadow is centred. */
  readonly ahead: number;
  private grass: T.Mesh;
  private vault = vault();
  private high: T.DataTexture;
  private where: T.DataTexture;
  private env: T.WebGLRenderTarget | null = null;
  private lit = [-1, 0, 0, 0];
  /** Leafy trees around the eye. The map only draws those in sight. */
  near: T.InstancedMesh[] = [];
  private at = [-99, -99];
  private u: Record<string, T.IUniform>;
  readonly shapes = woods();
  private sheet = sprays();
  readonly leaf = leafMat(this.sheet);
  readonly shade = shade(this.sheet, false);
  /** Everything that grows beyond the trees around the eye, and the undergrowth, see `clothe`. */
  private distant = woods(true);
  private haze = leafMat(this.sheet, true);
  private gloom = shade(this.sheet, true);
  private bushes = thickets();
  private stone = boulder();
  /** Pale banks of building stone, the colour of the quarries cut in them. */
  private slab = boulder('#ffffff', { layer: 12, scale: 3, moss: 0.25 });
  private cairn = cairn();
  /** Tree of the middle distance. */
  crown(kind: number) {
    return this.distant[kind];
  }
  bush(kind: number) {
    if (kind === GRASS) return undefined;
    return this.bushes.get(kind);
  }
  private masses = new Map<number, T.BufferGeometry>();
  /** From where the groves are only masses of leaves, in cells. */
  get horizon() {
    return RICH[this.level].far;
  }
  /** Shape of a tree beyond the horizon, made from the one of the wide map. */
  mass(kind: number, from: T.BufferGeometry) {
    let g = this.masses.get(kind);
    if (!g) {
      g = solid(from.clone());
      this.masses.set(kind, g);
    }
    return g;
  }
  /** Gives leaves to a forest of the map, or to its undergrowth. False: this plant stays as it is. */
  clothe(m: T.InstancedMesh, tree: boolean): boolean {
    // Without its leaves a plant is the same everywhere.
    if (!tree && HERBS[m.userData.herb].naked && this.season() === 0) return false;
    const g = tree ? this.crown(m.userData.kind) : this.bushes.get(m.userData.herb);
    if (g) {
      m.geometry = g;
      m.material = tree ? this.haze : this.leaf;
      m.customDepthMaterial = tree ? this.gloom : this.shade;
    } else if (m.userData.herb === CRAG || m.userData.herb === RUBBLE) {
      m.material = this.slab;
    } else if (m.userData.herb === ROCK) {
      m.geometry = this.cairn;
      m.material = this.stone;
    } else return false;
    return true;
  }
  constructor(
    private scene: T.Scene,
    private r: T.WebGLRenderer,
    private trees: () => T.InstancedMesh[],
    /** 0 winter to 3 autumn. */
    private season: () => number,
    /** Heights of the rounded ground. */
    heights: Float32Array,
    paint: T.Texture,
    readonly level: Level,
  ) {
    const L = RICH[level];
    this.ahead = L.reach * 0.6;
    this.high = new T.DataTexture(heights, MAP * STEPS + 1, MAP * STEPS + 1, T.RedFormat, T.FloatType);
    this.high.needsUpdate = true;
    this.where = new T.DataTexture(new Uint8Array(MAP * MAP), MAP, MAP, T.RedFormat);
    this.where.unpackAlignment = 1;
    this.fields();
    this.u = {
      uHigh: { value: this.high },
      uWhere: { value: this.where },
      uPaint: { value: paint },
      uMe: { value: new T.Vector3(0, 0, L.reach) },
      uFoot: { value: new T.Vector4(0, 0, 0, 0) },
      uField: { value: null },
      uMarks: { value: null },
      uTall: { value: 1 },
      uSite: uni.hole,
      uTime: uni.time,
      uGust: uni.gust,
      uSnow: uni.snow,
      uSunC: uni.sunC,
      uSun: uni.sun,
    };
    const g = tuft(),
      seat = new Float32Array(L.tufts * 4);
    for (let i = 0; i < L.tufts; i++) seat.set([rnd() * L.reach * 2, rnd() * L.reach * 2, rnd(), rnd()], i * 4);
    g.setAttribute('seat', new T.InstancedBufferAttribute(seat, 4));
    g.instanceCount = L.tufts;
    this.grass = new T.Mesh(g, this.blades());
    this.grass.frustumCulled = false;
    this.grass.receiveShadow = true;
    this.grass.visible = L.tufts > 0;
    scene.add(this.grass, this.vault);
  }
  /** The ground moved. */
  relief() {
    this.high.needsUpdate = true;
  }
  /** Where grass may grow: neither streets, nor buildings, nor bare rock. */
  private fields() {
    const d = this.where.image.data as Uint8Array;
    for (let i = 0; i < d.length; i++) {
      const b = S.at[i] ? S.buildings.get(S.at[i]) : undefined;
      d[i] =
        S.road[i] || S.rail[i] || covered[i] || S.wall[i] || b || S.burn[i] || S.scar[i] > 60 || S.digs.has(i)
          ? 0
          : 255;
    }
    this.where.needsUpdate = true;
    this.high.needsUpdate = true;
  }
  /** The digger's ground: its relief, and bare earth where no blade is left. */
  site(field: T.Texture | null, marks: T.Texture | null = null) {
    this.u.uField.value = field;
    this.u.uMarks.value = marks;
  }
  private blades() {
    const m = new T.MeshLambertMaterial({ side: T.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, { uPit: uni.pit });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 seat; attribute float tip; varying float vTip; varying vec3 vTint; varying vec3 vAt;
          uniform sampler2D uHigh, uWhere, uPaint, uField, uMarks, uPit; uniform vec3 uMe, uGust; uniform float uTall; uniform vec4 uSite, uFoot; uniform float uTime, uSnow;
          float high(vec2 q) { vec2 p = q * ${STEPS}.0; ivec2 c = ivec2(floor(p)); vec2 f = fract(p);
            float a = texelFetch(uHigh, c, 0).r, b = texelFetch(uHigh, c + ivec2(1, 0), 0).r, d = texelFetch(uHigh, c + ivec2(0, 1), 0).r, e = texelFetch(uHigh, c + ivec2(1, 1), 0).r;
            return mix(mix(a, b, f.x), mix(d, e, f.x), f.y); }`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = vec3(0.0); vTip = tip;
          { vec2 laid = vec2(0.0), w = uMe.xy + mod(seat.xy - uMe.xy, uMe.z * 2.0) - uMe.z; float d = length(w - uMe.xy) / uMe.z, y, tuft = 1.0, k = uTall * smoothstep(1.0, 0.72, d) * (0.65 + seat.z * 0.7);
            vec4 paint = texture2D(uPaint, w / ${MAP}.0);
            if (w.x > uSite.x && w.y > uSite.y && w.x < uSite.z && w.y < uSite.w) { vec4 q = texture2D(uField, ((w - uSite.xy) * ${FINE}.0 + 0.5) / ${NODES}.0); y = q.r; k *= smoothstep(0.22, 0.08, q.g);
              // Mown, or laid down under a track along the way it went.
              vec4 g = texture2D(uMarks, ((w - uSite.xy) * ${FINE}.0 + 0.5) / ${NODES}.0); float n = floor(g.r * 255.0 + 0.5); tuft = floor(n / 8.0) / 31.0; k *= step(0.05, tuft); laid = mod(n, 8.0) > 0.5 ? vec2(sin(g.g * 6.2831853), cos(g.g * 6.2831853)) * (1.0 - tuft) : vec2(0.0); }
            else y = high(clamp(w, vec2(0.0), vec2(${MAP}.0 - 0.01)));
            k *= step(texture2D(uPit, w / ${MAP}.0).r, 0.2) * step(0.5, texelFetch(uWhere, ivec2(clamp(w, vec2(0.0), vec2(${MAP - 1}.0))), 0).r) * smoothstep(0.02, 0.07, paint.g - paint.b) * step(paint.r, paint.g * 1.12) * (1.0 - uSnow * 0.95);
            float a = seat.w * 6.2832, c = cos(a), s = sin(a); vec3 p = position * k; p.y *= (0.7 + seat.z * 0.8) * tuft; p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c) + laid * tip * k * 0.04;
            // Wind runs over the meadow in waves, and feet or wheels lay it down.
            float wave = 0.5 + 0.5 * sin(dot(w, uGust.xy) * 1.4 - uTime * (1.4 + uGust.z * 2.0) + sin(w.x * 0.7) * 2.0), b = tip * tip * (0.006 + uGust.z * 0.03) * (wave + 0.35 * sin(uTime * 5.0 + seat.w * 40.0));
            p.xz += uGust.xy * b * k;
            vec2 off = w - uFoot.xy; float tread = smoothstep(uFoot.z, uFoot.z * 0.4, length(off)); p.y *= 1.0 - tread * 0.8; p.xz += off / max(0.01, length(off)) * tread * tip * 0.03;
            transformed = vec3(w.x, y, w.y) + p; if (k < 0.05) transformed = vec3(w.x, -9.0, w.y);
            vTint = mix(paint.rgb * 0.6, vec3(0.112, 0.142, 0.030) * 1.15, 0.55) * (0.86 + seat.w * 0.34) * mix(vec3(1.0), vec3(1.16, 1.06, 0.7), step(0.82, seat.z)); vAt = transformed; }`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vTip; varying vec3 vTint; varying vec3 vAt; uniform vec3 uSunC, uSun;',
        )
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint * mix(0.45, 1.35, vTip);')
        .replace(
          '#include <normal_fragment_begin>',
          'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uSunC * pow(max(0.0, dot(normalize(vAt - cameraPosition), uSun)), 4.0) * vTip * 0.6;',
        );
    };
    return m;
  }
  private working = false;
  /** The headlights of whatever the player drives. Street lamps have a map of their own, see streetlight.ts. */
  shine(car: { x: number; y: number; z: number; a: number; works?: boolean } | null, night: number) {
    // A machine at work carries its lamps on the roof of its cab: wide, white, and one that lights the ground all around.
    const works = !!car?.works;
    headlights.intensity = car && this.level > 1 ? night * (works ? 2.6 : 0.9) : 0;
    headlights.angle = works ? 0.85 : 0.55;
    // From up there, the bonnet under the lamps must not burn white while the ground stays dark.
    headlights.decay = works ? 0.5 : 1.4;
    if (works || this.working) {
      flash.intensity = works && this.level > 1 ? night * 0.95 : 0;
      this.working = works;
    }
    if (!car) return;
    const s = Math.sin(car.a),
      c = Math.cos(car.a);
    if (works) {
      headlights.position.set(car.x + s * 0.1, car.y + 0.26, car.z + c * 0.1);
      headlights.target.position.set(car.x + s * 0.95, car.y - 0.05, car.z + c * 0.95);
      flash.position.set(car.x - s * 0.1, car.y + 0.5, car.z - c * 0.1);
      return;
    }
    headlights.position.set(car.x + s * 0.14, car.y + 0.065, car.z + c * 0.14);
    headlights.target.position.set(car.x + s * 1.6, car.y - 0.03, car.z + c * 1.6);
  }
  /** `x, z`: the eye. `foot`: what presses the grass down, and how wide.
   * `zoom`: height of the image in cells when the eye is above the map. */
  update(x: number, z: number, foot: { x: number; z: number }, wide: number, zoom = 0) {
    // From high up, blades are thinner than a pixel, and distant crowns are enough.
    // Blades only grow so far around the eye. They sink into the lawn before the edge of their patch comes into view.
    const { tufts, reach } = RICH[this.level],
      tall = 1 - T.MathUtils.smoothstep(zoom, reach * 0.42, reach * 0.72);
    this.u.uTall.value = tall;
    this.grass.visible = tufts > 0 && tall > 0.01;
    this.vault.visible = !zoom;
    if (zoom > 16) {
      if (uni.grove.value.z) {
        this.fell();
        uni.grove.value.set(0, 0, 0);
        this.at = [-99, -99];
      }
      z = x = -999;
    }
    this.u.uMe.value.x = x;
    this.u.uMe.value.y = z;
    this.u.uFoot.value.set(foot.x, foot.z, wide, 0);
    // The sky is only blurred again when it has clearly changed.
    const n = [sky.a.value.id + sky.b.value.id * 1000, sky.mix.value * 4, sky.turn.value * 3, sky.dim.value * 5];
    if (n.some((v, i) => Math.abs(v - this.lit[i]) >= 1)) {
      this.lit = n;
      const old = this.env;
      this.env = ambience(this.r);
      this.scene.environment = this.env.texture;
      this.scene.environmentIntensity = 1;
      old?.dispose();
    }
    if (x > -99 && Math.hypot(x - this.at[0], z - this.at[1]) > 2) this.plant(x, z);
  }
  /** Trees planted with the buildings: gardens, avenues, parks. */
  private town(x: number, z: number, R: number, add: (m: T.Matrix4, c: T.Color, low: boolean) => unknown) {
    const w = new T.Matrix4(),
      m = new T.Matrix4(),
      p = new T.Vector3(),
      q = new T.Quaternion(),
      s = new T.Vector3();
    this.scene.traverse((o) => {
      const l = (o as T.Mesh).geometry?.userData.trees as number[] | undefined;
      if (!l || !o.visible) return;
      const many = o instanceof T.InstancedMesh ? o : null;
      for (let i = 0; i < (many?.count ?? 1); i++) {
        w.copy(o.matrixWorld);
        if (many) {
          many.getMatrixAt(i, m);
          w.multiply(m);
        }
        for (let k = 0; k < l.length; k += 7) {
          p.set(l[k], l[k + 1], l[k + 2]).applyMatrix4(w);
          // The same limit as in the shader that hides the simple tree.
          if (Math.hypot(p.x - x, p.z - z) > R - 0.2) continue;
          // A negative size: a bush, or a piece of a hedge.
          const low = l[k + 3] < 0,
            v = (low ? -l[k + 3] : l[k + 3] * 0.66) * s.setFromMatrixColumn(w, 1).length(),
            turn = (p.x * 37 + p.z * 91) % 6.28;
          q.setFromAxisAngle(s.set(0, 1, 0), turn);
          add(
            new T.Matrix4().compose(p, q, s.set(v, v * (0.95 + 0.2 * Math.sin(turn * 5)), v)),
            new T.Color(l[k + 4], l[k + 5], l[k + 6]).multiplyScalar(0.8),
            low,
          );
        }
      }
    });
  }
  /** Trees around the player get their leaves; the map hides its own there. */
  /** How many times the leafy trees were planted. */
  sown = 0;
  private plant(x: number, z: number) {
    this.sown++;
    this.at = [x, z];
    this.fields();
    const R = RICH[this.level].wood;
    if (!R) return;
    const l: { m: T.Matrix4; c: T.Color }[][] = this.shapes.map(() => []);
    for (const t of this.trees()) {
      // The whole sector, not only what the map was showing of it.
      const g = t.userData.grove as Grove,
        e = g.matrices;
      for (let i = 0; i < e.length / 16; i++) {
        if (Math.hypot(e[i * 16 + 12] - x, e[i * 16 + 14] - z) > R) continue;
        const m = new T.Matrix4(),
          c = new T.Color();
        m.fromArray(e, i * 16);
        c.fromArray(g.colors, i * 3);
        l[t.userData.kind].push({ m, c });
      }
    }
    // Garden trees follow the seasons too: bare in winter, golden in autumn, but for a few evergreens.
    const season = this.season(),
      gold = ['#b8762f', '#c79a3a', '#a4482a', '#8c7a34'];
    this.town(x, z, R, (m, c, low) => {
      const e = m.elements,
        h = Math.abs(Math.sin(e[12] * 91.7 + e[14] * 47.3));
      if (!low && h > 0.3) {
        if (season === 0) return l[5].push({ m, c: c.set('#8a7a68') });
        if (season === 3) c.lerp(new T.Color(gold[Math.floor(h * 97) % 4]), 0.75);
      }
      return l[low ? 4 : GARDEN[Math.floor(h * 131) % GARDEN.length]].push({ m, c });
    });
    this.fell();
    l.forEach((q, k) => {
      if (!q.length) return;
      const m = grove(this.shapes[k], this.leaf, q);
      m.receiveShadow = true;
      m.castShadow = true;
      m.customDepthMaterial = this.shade;
      this.scene.add(m);
      this.near.push(m);
    });
    uni.grove.value.set(x, z, R);
  }
  /** The forest changed: look again on the next frame. */
  stale() {
    this.at = [-99, -99];
  }
  private fell() {
    for (const m of this.near) {
      this.scene.remove(m);
      m.dispose();
    }
    this.near = [];
  }
  dispose() {
    this.fell();
    uni.grove.value.set(0, 0, 0);
    this.scene.remove(this.grass, this.vault);
    headlights.intensity = 0;
    this.vault.geometry.dispose();
    (this.vault.material as T.Material).dispose();
    this.scene.environment = null;
    this.grass.geometry.dispose();
    (this.grass.material as T.Material).dispose();
    this.high.dispose();
    this.where.dispose();
    this.env?.dispose();
    for (const g of [...this.shapes, ...this.distant, ...this.masses.values(), ...this.bushes.values(), this.cairn])
      g.dispose();
    for (const m of [this.leaf, this.haze, this.shade, this.gloom, this.stone]) m.dispose();
    this.sheet.dispose();
  }
}
