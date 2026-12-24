/**
 * Leaves. One small picture of heaped leaves, painted here at start-up, dresses every crown, bush and hedge: seen from
 * the map a tree is a mass of leaves, not a green ball. Crowns are tufts arranged around a heart.
 */
import * as T from 'three';
import type { Kit } from './models.ts';

const SIDE = 256;
/** Tileable. Red: light on the leaf. Green: how high it lies in the heap, 0 at the bottom. */
function heap() {
  const d = new Uint8Array(SIDE * SIDE * 4),
    many = 1500;
  let seed = 7;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < SIDE * SIDE; i++) d.set([60, 0, 0, 255], i * 4);
  for (let k = 0; k < many; k++) {
    const X = r() * SIDE,
      Y = r() * SIDE,
      turn = r() * Math.PI * 2,
      long = 9 + r() * 6,
      wide = long * (0.36 + r() * 0.14),
      high = k / many,
      light = 0.5 + high * 0.34 + r() * 0.24,
      [c, s] = [Math.cos(turn), Math.sin(turn)],
      R = Math.ceil(long);
    for (let b = -R; b <= R; b++)
      for (let a = -R; a <= R; a++) {
        const u = (a * c + b * s) / long,
          v = (b * c - a * s) / wide;
        // Pointed at both ends, like a leaf.
        const edge = Math.abs(v) - (1 - u * u);
        if (Math.abs(u) > 1 || edge > 0) continue;
        const i = ((((Y + b) | 0) + SIDE) % SIDE) * SIDE + ((((X + a) | 0) + SIDE) % SIDE),
          // One half catches the light, the other bends away; the vein and the rim are darker.
          q = light * (v > 0 ? 1.06 : 0.9) * (Math.abs(v) < 0.1 ? 0.88 : 1) * (edge > -0.16 ? 0.8 : 1);
        d[i * 4] = Math.min(255, q * 235);
        d[i * 4 + 1] = high * 255;
      }
  }
  const t = new T.DataTexture(d, SIDE, SIDE);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
export const leaves = { value: heap() as T.Texture };
/** `leafy(p, n)`: light and height of the leaf at a place of a crown, read from the three sides at once. */
export const LEAVES = `
uniform sampler2D uLeaf;
vec2 leafy(vec3 p, vec3 n) {
  vec3 w = pow(abs(n) + 0.001, vec3(4.0)); w /= w.x + w.y + w.z;
  return texture2D(uLeaf, p.zy * 2.6).rg * w.x + texture2D(uLeaf, p.xz * 2.6).rg * w.y + texture2D(uLeaf, p.xy * 2.6).rg * w.z;
}`;

const tuft = (detail: number) => new T.IcosahedronGeometry(1, detail).attributes.position.array;
const TUFT = [tuft(0), tuft(1)];
/** Tufts around a heart. `wide`, `tall`: half sizes of the crown. White takes the instance colour. */
export function crown(k: Kit, x: number, y: number, z: number, wide: number, tall: number, tufts: number, seed = 1) {
  const put = (X: number, Y: number, Z: number, R: number, flat: number, round: ArrayLike<number>, turn: number) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i < round.length; i += 3) {
      const a = round[i] * c + round[i + 2] * s,
        b = round[i + 1],
        e = round[i + 2] * c - round[i] * s,
        j = 1 + Math.sin(a * 5 + turn * 3) * Math.cos(e * 4 + b * 3 + seed) * 0.14,
        P = [X + a * R * j, Y + b * R * flat * j, Z + e * R * j],
        // The light turns around the whole tree first, then around each tuft.
        N = [(P[0] - x) / wide + a * 0.55, (P[1] - y) / tall + b * 0.55 + 0.12, (P[2] - z) / wide + e * 0.55],
        l = Math.hypot(N[0], N[1], N[2]) || 1,
        // Deep between the tufts and underneath, little light comes in.
        out = Math.min(1, Math.hypot((P[0] - x) / wide, (P[1] - y) / tall, (P[2] - z) / wide)),
        q = Math.min(1, 0.36 + out * out * 0.42 + Math.max(0, 0.5 + ((P[1] - y) / tall) * 0.5) * 0.3);
      k.p.push(...P);
      k.n.push(N[0] / l, N[1] / l, N[2] / l);
      k.c.push(q, q, q * 0.96);
      // Told apart from the bark by the shader.
      k.g.push(-10);
      k.w.push(0, 0, 0);
    }
  };
  put(x, y, z, wide * 0.8, (tall / wide) * 0.95, TUFT[1], seed);
  for (let i = 0; i < tufts; i++) {
    // Evenly spread, fewer below where nobody looks.
    const h = 1 - ((i + 0.5) / tufts) * 1.55,
      a = i * 2.39996 + seed,
      q = Math.sqrt(Math.max(0, 1 - h * h)),
      R = wide * (0.42 + 0.14 * Math.sin(i * 5.3 + seed * 2));
    put(x + Math.sin(a) * q * wide * 0.68, y + h * tall * 0.68, z + Math.cos(a) * q * wide * 0.68, R, 0.86, TUFT[0], a);
  }
  return k;
}

/**
 * Sprigs that stick out of a crown: without them its outline is that of a ball. `droop`: how much they hang, from -1 (up)
 * to 1 (down).
 */
export function fringe(
  k: Kit,
  x: number,
  y: number,
  z: number,
  wide: number,
  tall: number,
  many: number,
  long: number,
  droop = 0.25,
  seed = 1,
) {
  for (let i = 0; i < many; i++) {
    const h = 1 - ((i + 0.5) / many) * 1.7,
      a = i * 2.39996 + seed * 1.7,
      q = Math.sqrt(Math.max(0, 1 - h * h)),
      [s, c] = [Math.sin(a), Math.cos(a)],
      r = 0.9 + 0.12 * Math.sin(i * 7.1 + seed),
      base = [x + s * q * wide * r, y + h * tall * r, z + c * q * wide * r],
      l = long * (0.75 + 0.5 * Math.abs(Math.sin(i * 3.7))),
      tip = [
        base[0] + s * l * (1 - Math.abs(droop) * 0.7),
        base[1] + (h * 0.5 - droop) * l,
        base[2] + c * l * (1 - Math.abs(droop) * 0.7),
      ],
      w = l * 0.42,
      A = [base[0] + c * w, base[1] + w * 0.3, base[2] - s * w],
      B = [base[0] - c * w, base[1] - w * 0.3, base[2] + s * w],
      n = Math.hypot(s * q, h + 0.35, c * q) || 1,
      light = 0.62 + Math.max(0, 0.5 + h * 0.5) * 0.36;
    for (const v of [A, B, tip, B, A, tip]) {
      const f = v === tip ? light * 1.08 : light * 0.86;
      k.p.push(...v);
      k.n.push((s * q) / n, (h + 0.35) / n, (c * q) / n);
      k.c.push(f, f, f * 0.95);
      k.g.push(-10);
      k.w.push(0, 0, 0);
    }
  }
  return k;
}
/** Garden trees, as masses of leaves: x, y, z, radius, how tall for its width, and whether it is finely round. */
const GARDEN: number[][][] = [
  // Round, as an apple tree.
  [
    [0, 0.2, 0, 0.076, 0.92, 1],
    [0.052, 0.155, 0.03, 0.05, 0.9],
    [-0.046, 0.16, 0.028, 0.048, 0.9],
    [0.004, 0.165, -0.056, 0.048, 0.9],
  ],
  // Spreading, in storeys.
  [
    [0.02, 0.225, 0, 0.066, 0.62],
    [0.08, 0.175, 0.03, 0.056, 0.6],
    [-0.074, 0.185, 0.035, 0.058, 0.6],
    [0, 0.17, -0.082, 0.056, 0.6],
    [-0.012, 0.155, 0.088, 0.048, 0.6],
  ],
  // Upright, as a cypress or a clipped hornbeam.
  [
    [0, 0.12, 0, 0.044, 1.5],
    [0.003, 0.2, 0.002, 0.046, 1.6],
    [-0.002, 0.29, 0, 0.034, 1.7],
  ],
  // Oval and light, as a birch.
  [
    [0, 0.24, 0, 0.05, 1.35],
    [0.032, 0.18, 0.012, 0.038, 1.2],
    [-0.028, 0.19, 0.022, 0.037, 1.2],
    [0.002, 0.175, -0.035, 0.036, 1.2],
  ],
];
/** The form of the tree at a place: always the same one there. */
export const garden = (x: number, z: number, s: number) =>
  GARDEN[Math.floor(Math.abs(Math.sin(x * 57.3 + z * 91.7 + s * 13)) * 997) % GARDEN.length];
