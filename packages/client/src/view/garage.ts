/**
 * The machines modelled in Blender (tools/rigs): one file each, read once. A machine is a bag of named parts, each drawn
 * around the joint it turns on, one geometry per matter. Every point knows how much light reaches it, whether it sticks
 * out, and how high it stands: mud, dust and chipped paint follow from that.
 */
import * as T from 'three';
import { METRES } from '../drive/scale.ts';
import type { Machine } from '../drive/specs.ts';
import { NOISE, uni } from './look.ts';
import { stuff } from './shop.ts';

type Matter = 'paint' | 'steel' | 'matte' | 'rubber' | 'glass' | 'lamp' | 'chrome' | 'cloth' | 'mirror';
/** Geometries of a part, by matter. */
export type Piece = [Matter, T.BufferGeometry][];
export type Parts = Map<string, Piece>;
const TYPES = { Int16Array, Uint16Array, Uint32Array, Uint8Array };
interface Head {
  parts: Record<string, { half: number; of: Partial<Record<Matter, [number, number, number, number]>> }>;
  palette: string[];
  arrays: Record<'pos' | 'idx' | 'nor' | 'wear' | 'hue', [keyof typeof TYPES, number, number]>;
}
/** Goes up when a model changes: browsers keep these files for a month. */
const EDITION = 4,
  BASE = `${import.meta.env?.BASE_URL ?? '/'}real/machines/`;

/** Undoes `squeeze` (tools/rigs): gzip, then steps and planes of bytes back into numbers. */
export async function loose(r: Response): Promise<ArrayBuffer> {
  const b = await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    n = new DataView(b).getUint32(0, true),
    { arrays } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Head;
  for (const [k, [type, at, long]] of Object.entries(arrays)) {
    const step = k === 'idx' || k === 'hue' ? 1 : 3;
    if (type === 'Uint8Array') {
      const l = new Uint8Array(b, 4 + n + at, long);
      for (let i = step; i < long; i++) l[i] += l[i - step];
    } else {
      const l = new Uint16Array(b, 4 + n + at, long),
        s = new Uint8Array(b, 4 + n + at, long * 2).slice();
      for (let i = 0; i < long; i++) l[i] = s[i] + (s[long + i] << 8) + (i < step ? 0 : l[i - step]);
    }
  }
  return b;
}
/** Turns a file into geometries, in cells. */
export function parts(b: ArrayBuffer): Parts {
  const n = new DataView(b).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Head,
    read = (k: keyof Head['arrays']) => {
      const [t, at, l] = head.arrays[k];
      return new TYPES[t](b, 4 + n + at, l);
    },
    [pos, idx, nor, wear, hue] = [read('pos'), read('idx'), read('nor'), read('wear'), read('hue')],
    pal = head.palette.map((c) => new T.Color(c)),
    out: Parts = new Map();
  for (const [name, { half, of }] of Object.entries(head.parts)) {
    const k = half / 32767 / METRES,
      piece: Piece = [];
    for (const [m, [v0, vn, i0, n]] of Object.entries(of) as [Matter, [number, number, number, number]][]) {
      const p = new Float32Array(vn * 3),
        q = new Float32Array(vn * 3),
        c = new Uint8Array(vn * 4),
        w = new Uint8Array(vn * 4);
      for (let i = 0; i < vn; i++) {
        const s = (v0 + i) * 3,
          col = pal[hue[v0 + i]];
        for (let j = 0; j < 3; j++) {
          p[i * 3 + j] = pos[s + j] * k;
          q[i * 3 + j] = nor[s + j] / 32767;
          w[i * 4 + j] = wear[s + j];
        }
        // Kept as light, not as sRGB: what the shader expects. Four bytes hold dark colours well enough squared.
        c.set([col.r ** 0.5 * 255, col.g ** 0.5 * 255, col.b ** 0.5 * 255, 255], i * 4);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(p, 3));
      g.setAttribute('normal', new T.BufferAttribute(q, 3));
      g.setAttribute('tint', new T.BufferAttribute(c, 4, true));
      g.setAttribute('wear', new T.BufferAttribute(w, 4, true));
      g.setIndex(new T.BufferAttribute(idx.slice(i0, i0 + n), 1));
      g.computeBoundingSphere();
      piece.push([m, g]);
    }
    out.set(name, piece);
  }
  return out;
}
const kept = new Map<Machine, Promise<Parts>>();
/** Parts of a machine. Asked for again after a failure: a broken connection is not for ever. */
export function garage(kind: Machine): Promise<Parts> {
  let q = kept.get(kind);
  if (!q) {
    q = fetch(`${BASE}${kind}.bin?v=${EDITION}`).then(async (r) => {
      if (!r.ok) throw new Error(`${kind}: ${r.status}`);
      return parts(await loose(r));
    });
    kept.set(kind, q);
    q.catch(() => kept.delete(kind));
  }
  return q;
}

let used: Record<Matter, T.Material> | null = null;
/** Paint, steel and rubber after a few thousand hours of work. */
export function weathered(): Record<Matter, T.Material> {
  if (used) return used;
  const s = stuff(),
    std = (o: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial(o),
    from: Record<Matter, T.Material> = {
      paint: s.paint.clone(),
      steel: s.steel.clone(),
      matte: std({ roughness: 0.72 }),
      rubber: std({ roughness: 0.9 }),
      glass: s.glass.clone(),
      lamp: s.lamp.clone(),
      chrome: std({ roughness: 0.14, metalness: 1, envMapIntensity: 1.25 }),
      cloth: std({ roughness: 0.96 }),
      mirror: s.mirror.clone(),
    };
  for (const [k, m] of Object.entries(from) as [Matter, T.MeshStandardMaterial][]) {
    m.vertexColors = false;
    // These carry no texture coordinates: stains come from the noise below.
    m.roughnessMap = null;
    const dirt = k !== 'glass' && k !== 'lamp' && k !== 'mirror';
    m.onBeforeCompile = (q) => {
      q.uniforms.uNoise = uni.noise;
      q.uniforms.uWet = uni.wet;
      q.vertexShader = q.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 tint, wear; varying vec3 vPart, vFace, vTint; varying vec4 vWear;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvPart = position * ${METRES.toFixed(1)}; vFace = normal; vTint = tint.rgb * tint.rgb; vWear = wear;`,
        );
      q.fragmentShader = q.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vPart, vFace, vTint; varying vec4 vWear; uniform float uWet; float gMud = 0.0, gChip = 0.0, gGrain = 0.5;${NOISE}`,
        )
        .replace(
          '#include <color_fragment>',
          `diffuseColor.rgb *= vTint;${
            dirt
              ? `
          { vec3 n = abs(normalize(vFace)); vec2 p = n.y > 0.6 ? vPart.xz : n.x > 0.6 ? vPart.zy : vPart.xy;
            float high = vWear.b * 3.0, hollow = 1.0 - vWear.r, big = fbm(p * 0.9 + 3.0), fine = fbm(p * 7.0), tiny = fbm(p * 31.0);
            gGrain = fine;
            // Mud splashed from below, dust that settles on what is flat and in corners, rain that runs down the sides.
            float low = smoothstep(1.25, 0.1, high + (big - 0.5) * 1.1), up = smoothstep(0.55, 0.95, normalize(vFace).y);
            gMud = smoothstep(0.5, 0.74, big * 0.34 + fine * 0.4 + low * 0.34) * (0.06 + low * 0.7);
            gMud = max(gMud, smoothstep(0.34, 0.75, hollow + (fine - 0.5) * 0.5) * (0.14 + 0.42 * low));
            gMud = max(gMud, up * (0.05 + 0.16 * smoothstep(0.4, 0.65, fine)));
            gMud = max(gMud, smoothstep(0.56, 0.76, fbm(vec2(p.x * 9.0, p.y * 0.8))) * 0.11 * (1.0 - n.y));
            gMud = clamp(gMud, 0.0, 0.88);
            float edge = vWear.g;
            ${k === 'paint' ? 'float flake = fbm(p * 68.0 + 9.0); gChip = smoothstep(0.66, 0.71, edge * 0.4 + flake * 0.66 + low * 0.05) * step(0.05, edge); gChip = max(gChip, smoothstep(0.765, 0.785, flake + low * 0.05)) * (1.0 - gMud * 0.6);' : ''}
            ${k === 'paint' ? 'diffuseColor.rgb *= 0.93 + big * 0.12;' : ''}
            ${k === 'steel' ? 'diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + fine * 0.5), vec3(0.62, 0.63, 0.64), smoothstep(0.1, 0.5, edge + (fine - 0.5) * 0.4) * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.10, 0.055), smoothstep(0.55, 0.75, fine * 0.6 + big * 0.4 + hollow * 0.12) * 0.45);' : ''}
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.17, 0.165, 0.16), vec3(0.15, 0.075, 0.045), smoothstep(0.4, 0.6, fine)), gChip);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.29, 0.205, 0.13) * (0.6 + tiny * 0.8) * (1.0 - uWet * 0.4), gMud); }`
              : ''
          }
          diffuseColor.rgb *= 0.62 + 0.38 * vWear.r;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor + (gGrain - 0.5) * ${k === 'chrome' ? '0.05' : '0.28'}, 0.55, gChip), 0.97, gMud);`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.5, gChip) * (1.0 - gMud);`,
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vWear.r; reflectedLight.indirectSpecular *= mix(vWear.r * vWear.r, 1.0, 0.12);`,
        );
      // A red lamp shines red.
      if (k === 'lamp')
        q.fragmentShader = q.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vTint;',
        );
      if (k === 'paint')
        q.fragmentShader = q.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\nmaterial.clearcoat *= (1.0 - gMud) * (1.0 - gChip) * vWear.r;',
        );
    };
    m.customProgramCacheKey = () => `weathered-${k}`;
  }
  used = from;
  return used;
}
/** A part, ready to be hung on its joint. */
export function build(p: Piece | undefined): T.Group {
  const o = new T.Group(),
    m = weathered();
  for (const [k, g] of p ?? []) {
    const e = new T.Mesh(g, m[k]);
    e.castShadow = k !== 'glass';
    e.receiveShadow = true;
    if (k === 'glass') e.renderOrder = 2;
    o.add(e);
  }
  return o;
}
