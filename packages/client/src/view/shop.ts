/**
 * The workshop: detailed models for whatever the player drives or holds. Real materials (varnished paint, steel, rubber,
 * glass) that mirror the sky, and rounded edges that catch the light. The map keeps its light models: only a handful
 * of objects are ever this close to the eye.
 */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { NOISE, uni } from './look.ts';

export type Stuff = 'paint' | 'steel' | 'matte' | 'rubber' | 'glass' | 'lamp' | 'earth' | 'mirror';
const std = (o: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
let kept: Record<Stuff, T.Material> | null = null;
/** Shared for the life of the page: they weigh nothing until something uses them. */
export function stuff(): Record<Stuff, T.Material> {
  if (kept) return kept;
  const grime = grain();
  kept = {
    paint: new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.05,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      roughnessMap: grime,
    }),
    steel: std({ roughness: 0.36, metalness: 0.85, roughnessMap: grime }),
    matte: std({ roughness: 0.85 }),
    rubber: std({ roughness: 0.94 }),
    glass: new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.32,
      envMapIntensity: 1.6,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    lamp: std({ roughness: 0.2, emissive: '#fff1cf', emissiveIntensity: 0.55 }),
    earth: std({ roughness: 1 }),
    mirror: std({ roughness: 0.04, metalness: 1, envMapIntensity: 1.3 }),
  };
  return kept;
}
let used: Record<Stuff, T.Material> | null = null;
/**
 * The same materials after ten thousand hours of work: dried mud near the ground, dust in the hollows, chips down to
 * the metal. Read in the space of each part, so that dirt turns with a wheel and rises with an arm.
 */
export function worn(): Record<Stuff, T.Material> {
  if (used) return used;
  const fresh = stuff();
  used = { ...fresh };
  for (const k of ['paint', 'steel', 'matte', 'rubber'] as const) {
    const m = fresh[k].clone();
    m.onBeforeCompile = (s) => {
      s.uniforms.uNoise = uni.noise;
      s.uniforms.uWet = uni.wet;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPart, vFace;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = position; vFace = normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vPart, vFace; uniform float uWet; float gMud = 0.0, gChip = 0.0;${NOISE}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          { vec3 n = abs(normalize(vFace)); vec2 p = n.y > 0.6 ? vPart.xz : n.x > 0.6 ? vPart.zy : vPart.xy;
            float big = fbm(p * 11.0 + 3.0), fine = fbm(p * 70.0), low = smoothstep(0.17, 0.015, vPart.y + (big - 0.5) * 0.16), flat_ = smoothstep(0.5, 0.95, normalize(vFace).y);
            gMud = clamp(smoothstep(0.42, 0.72, big * 0.55 + fine * 0.35 + low * 0.42 + flat_ * 0.10) * (0.24 + low * 0.68), 0.0, 0.92);
            // Rain washes the top and streaks the sides.
            float streak = fbm(vec2(p.x * 95.0, p.y * 7.0)); gMud = max(gMud, smoothstep(0.56, 0.74, streak) * 0.20 * (1.0 - n.y)) * (1.0 - uWet * 0.35 * (1.0 - low));
            ${k === 'paint' ? 'gChip = 0.8 * smoothstep(0.745, 0.78, fbm(p * vec2(330.0, 270.0) + 9.0) + low * 0.05 + big * 0.03) * (1.0 - gMud * 0.8);' : ''}
            ${k === 'paint' ? 'diffuseColor.rgb *= 0.86 + big * 0.2; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), 0.12);' : ''}
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.10, 0.075, 0.06), vec3(0.17, 0.10, 0.065), fine), gChip);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.155, 0.095) * (0.55 + fine * 0.9) * (1.0 - uWet * 0.4), gMud); }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.6, gChip), 0.96, gMud);',
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - gMud;',
        );
      if (k === 'paint')
        s.fragmentShader = s.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\nmaterial.clearcoat *= (1.0 - gMud) * (1.0 - gChip) * 0.6;',
        );
    };
    m.customProgramCacheKey = () => `worn-${k}`;
    used[k] = m;
  }
  return used;
}
/** Stains and scratches: nothing on a building site shines evenly. */
function grain() {
  const n = 128,
    d = new Uint8Array(n * n * 4);
  let s = 5;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < n * n; i++) d.set([255, 150 + rnd() * 70, 255, 255], i * 4);
  for (let k = 0; k < 90; k++) {
    const x = rnd() * n,
      y = rnd() * n,
      r = 2 + rnd() * 12,
      v = rnd() * 70 - 20;
    for (let b = -r; b <= r; b++)
      for (let a = -r; a <= r; a++) {
        if (a * a + b * b > r * r) continue;
        const i = ((((y + b) | 0) + n) % n) * n + ((((x + a) | 0) + n) % n);
        d[i * 4 + 1] = Math.max(60, Math.min(255, d[i * 4 + 1] + v));
      }
  }
  const t = new T.DataTexture(d, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
/** Collects parts, then hands them over as one mesh per material. Lengths in cells; `y` is the bottom of a part. */
export class Body {
  private l = new Map<Stuff, T.BufferGeometry[]>();
  private col = new T.Color();
  /** `dirty`: it works for a living. */
  constructor(private dirty = false) {}
  add(k: Stuff, g: T.BufferGeometry, c: string) {
    const q = g.index ? g.toNonIndexed() : g,
      n = q.attributes.position.count,
      a = new Float32Array(n * 3);
    this.col.set(c);
    for (let i = 0; i < n; i++) a.set([this.col.r, this.col.g, this.col.b], i * 3);
    q.setAttribute('color', new T.BufferAttribute(a, 3));
    for (const name of Object.keys(q.attributes))
      if (!['position', 'normal', 'uv', 'color'].includes(name)) q.deleteAttribute(name);
    q.morphAttributes = {};
    this.l.set(k, [...(this.l.get(k) ?? []), q]);
    return this;
  }
  /** A box with soft edges. `rx`, `rz`: tilt around its centre. */
  box(k: Stuff, x: number, y: number, z: number, w: number, h: number, d: number, c: string, rx = 0, ry = 0, rz = 0) {
    const m = Math.min(w, h, d),
      g = m > 0.012 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.012, m * 0.26)) : new T.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y + h / 2, z);
    return this.add(k, g, c);
  }
  /** A round bar between two points. */
  rod(k: Stuff, a: [number, number, number], b: [number, number, number], r: number, c: string, r2 = r, n = 14) {
    const A = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(A),
      g = new T.CylinderGeometry(r2, r, d.length(), n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
    g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
    return this.add(k, g, c);
  }
  /** A side view (z, y) pulled out over the width `w`, centred on x. `reach`: half width it may have at a point. */
  slab(
    k: Stuff,
    pts: [number, number][],
    w: number,
    c: string,
    x = 0,
    soft = 0.006,
    reach?: (z: number, y: number) => number,
  ) {
    const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(-z, y))),
      g = new T.ExtrudeGeometry(s, {
        depth: Math.max(1e-4, w - soft * 2),
        bevelEnabled: soft > 0,
        bevelSize: soft,
        bevelThickness: soft,
        bevelOffset: -soft,
        bevelSegments: 2,
        curveSegments: 10,
      });
    g.translate(0, 0, -(w - soft * 2) / 2);
    g.rotateY(Math.PI / 2);
    if (reach) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const n = Math.max(0, reach(p.getZ(i), p.getY(i)));
        p.setX(i, Math.min(n, Math.max(-n, p.getX(i))));
      }
    }
    g.translate(x, 0, 0);
    return this.add(k, g, c);
  }
  build(shadow = true): T.Group {
    const o = new T.Group(),
      m = this.dirty ? worn() : stuff();
    for (const [k, l] of this.l) {
      const e = new T.Mesh(mergeGeometries(l), m[k]);
      e.castShadow = shadow && k !== 'glass';
      e.receiveShadow = true;
      e.frustumCulled = false;
      if (k === 'glass') e.renderOrder = 2;
      o.add(e);
    }
    return o;
  }
}
/** Off-road or road tyre with its rim, axle along x. */
export function tyre(r: number, w: number, rim: string, lugs = 18) {
  const b = new Body(),
    turn = (g: T.BufferGeometry) => g.rotateZ(Math.PI / 2),
    sec: T.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12 - 0.5) * Math.PI;
    sec.push(new T.Vector2(r * (0.62 + 0.38 * Math.abs(Math.cos(a)) ** 0.42), Math.sin(a) * w * 0.5));
  }
  b.add('rubber', turn(new T.LatheGeometry(sec, 30)), '#17181a');
  for (const s of [-1, 1]) {
    const dish = [
      new T.Vector2(0.001, s * w * 0.3),
      new T.Vector2(r * 0.24, s * w * 0.3),
      new T.Vector2(r * 0.34, s * w * 0.16),
      new T.Vector2(r * 0.54, s * w * 0.2),
      new T.Vector2(r * 0.64, s * w * 0.44),
    ];
    const g = new T.LatheGeometry(s > 0 ? dish.reverse() : dish, 24);
    g.computeVertexNormals();
    b.add('paint', turn(g), rim);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.rod(
        'steel',
        [-s * w * 0.3, Math.cos(a) * r * 0.17, Math.sin(a) * r * 0.17],
        [-s * w * 0.35, Math.cos(a) * r * 0.17, Math.sin(a) * r * 0.17],
        r * 0.035,
        '#a9adb0',
        undefined,
        6,
      );
    }
  }
  // Lugs in a herringbone.
  for (let i = 0; i < lugs * 2; i++) {
    const s = i % 2 ? 1 : -1,
      g = new T.BoxGeometry(w * 0.52, r * 0.075, r * 0.1);
    g.rotateY(s * 0.55);
    g.translate(s * w * 0.23, r * 0.985, 0);
    g.rotateX((i / (lugs * 2)) * Math.PI * 2);
    b.add('rubber', g, '#1c1d20');
  }
  return b.build();
}
/** A hydraulic ram that follows two moving points. */
export class Ram {
  readonly group = new T.Group();
  private tube: T.Object3D;
  private stem: T.Object3D;
  private up = new T.Vector3(0, 0, 1);
  private d = new T.Vector3();
  constructor(r: number) {
    this.tube = new Body().rod('matte', [0, 0, 0], [0, 0, 1], r, '#25282c').build();
    this.stem = new Body().rod('steel', [0, 0, 0], [0, 0, 1], r * 0.55, '#e4e7ea').build();
    this.group.add(this.tube, this.stem);
  }
  set(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    this.group.position.set(ax, ay, az);
    this.d.set(bx - ax, by - ay, bz - az);
    const l = this.d.length() || 1;
    this.group.quaternion.setFromUnitVectors(this.up, this.d.divideScalar(l));
    this.tube.scale.set(1, 1, l * 0.58);
    this.stem.scale.set(1, 1, l);
  }
}
