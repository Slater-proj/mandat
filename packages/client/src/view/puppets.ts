/** Jointed people: every knee and elbow bends in the shader, from the angles of `poses.ts`. Thousands cost one draw call. */

import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ARMY, CAMO, white } from './camo.ts';
import { Cast, type Who } from './cast.ts';
import { BODY, type Pose } from './poses.ts';
import { Ranks } from './ranks.ts';
import { carried } from './weapons.ts';

/** Parts of the body, as the shader knows them. */
const PART = { torso: 0, thighL: 1, shinL: 2, thighR: 3, shinR: 4, upL: 5, foreL: 6, upR: 7, foreR: 8 } as const;
type Part = keyof typeof PART;
/** Where the colour comes from: the model, the clothes of the person, their skin, hair or trousers. */
const PAINT = { fixed: 0, cloth: 1, skin: 2, hair: 3, legs: 4 } as const;
export type Role = 'soldier' | 'gunner' | 'leader' | 'medic' | 'support' | 'adult' | 'child';
/** Trades of a squad, in the order its members line up. */
export const SQUAD: Role[] = ['leader', 'soldier', 'support', 'soldier', 'medic'];

class Body {
  /** `fine`: seen from two steps away, with round limbs and soft edges. */
  constructor(private fine = false) {}
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  t: number[] = [];
  private col = new T.Color();
  add(g: T.BufferGeometry, part: Part, paint: keyof typeof PAINT, c = '#ffffff') {
    const q = g.index ? g.toNonIndexed() : g,
      P = q.attributes.position;
    if (!this.fine) q.computeVertexNormals();
    this.col.set(c);
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i));
      this.n.push(q.attributes.normal.getX(i), q.attributes.normal.getY(i), q.attributes.normal.getZ(i));
      this.c.push(this.col.r, this.col.g, this.col.b);
      this.t.push(PART[part], PAINT[paint]);
    }
    return this;
  }
  box(
    part: Part,
    paint: keyof typeof PAINT,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c?: string,
  ) {
    const g = this.fine ? new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.36) : new T.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    return this.add(g, part, paint, c);
  }
  limb(part: Part, paint: keyof typeof PAINT, x: number, y0: number, y1: number, r0: number, r1: number, c?: string) {
    const g = new T.CylinderGeometry(r1, r0, y1 - y0, this.fine ? 16 : 6);
    g.translate(x, (y0 + y1) / 2, 0);
    if (this.fine)
      // Round knees, elbows and shoulders: the joint never shows a gap.
      for (const [y, r] of [
        [y0, r0],
        [y1, r1],
      ]) {
        const o = new T.SphereGeometry(r, 14, 10);
        o.translate(x, y, 0);
        this.add(o, part, paint, c);
      }
    return this.add(g, part, paint, c);
  }
  ball(part: Part, paint: keyof typeof PAINT, y: number, z: number, r: number, sy = 1, half = Math.PI, c?: string) {
    const g = new T.SphereGeometry(r, this.fine ? 24 : 8, this.fine ? 18 : 6, 0, Math.PI * 2, 0, half);
    g.scale(1, sy, 1);
    g.translate(0, y, z);
    return this.add(g, part, paint, c);
  }
  build() {
    const g = new T.BufferGeometry();
    for (const [k, l, n] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['color', this.c, 3],
      ['part', this.t, 2],
    ] as [string, number[], number][])
      g.setAttribute(k, new T.Float32BufferAttribute(l, n));
    return g;
  }
}
const GREEN = '#66704e',
  DARK = '#474f3a',
  GUN = '#262926';
function model(role: Role, fine = false) {
  const b = new Body(fine),
    war = role !== 'adult' && role !== 'child',
    { hip, knee, shoulder, elbow } = BODY,
    W = war ? 0.036 : 0.033;
  for (const [s, th, sh, up, fo] of [
    [-1, 'thighL', 'shinL', 'upL', 'foreL'],
    [1, 'thighR', 'shinR', 'upR', 'foreR'],
  ] as [number, Part, Part, Part, Part][]) {
    b.limb(th, war ? 'fixed' : 'legs', s * 0.0135, knee - 0.004, hip + 0.004, 0.0105, 0.0135, DARK)
      .limb(sh, war ? 'fixed' : 'legs', s * 0.0135, 0.008, knee + 0.004, 0.0085, 0.0105, DARK)
      .box(sh, 'fixed', s * 0.0135, 0, 0.005, 0.016, 0.012, 0.031, war ? '#23201c' : '#2f2a27')
      .limb(up, war ? 'fixed' : 'cloth', s * W, elbow - 0.003, shoulder + 0.006, 0.008, 0.0098, GREEN)
      .limb(fo, war ? 'fixed' : 'skin', s * W, elbow - 0.03, elbow + 0.003, 0.0064, 0.0078, GREEN)
      .box(fo, 'skin', s * W, elbow - 0.041, 0, 0.01, 0.012, 0.011);
    if (war) b.box(th, 'fixed', s * 0.0135, knee - 0.004, 0.009, 0.015, 0.012, 0.006, '#2d3128');
  }
  const t = new T.CylinderGeometry(war ? 0.031 : 0.0285, 0.0225, 0.066, fine ? 22 : 8);
  t.scale(1, 1, 0.64);
  t.translate(0, 0.114, 0);
  b.add(t, 'torso', war ? 'fixed' : 'cloth', GREEN)
    .limb('torso', 'skin', 0, 0.143, 0.156, 0.008, 0.0075)
    .ball('torso', 'skin', 0.17, 0.001, 0.0185, 1.1)
    .box('torso', 'skin', 0, 0.163, 0.018, 0.004, 0.007, 0.004);
  for (const s of [-1, 1]) b.box('torso', 'fixed', s * 0.0068, 0.1695, 0.0172, 0.0034, 0.0038, 0.002, '#1a1512');
  if (war) {
    // Vest, pouches, pack, helmet with the band of the city.
    b.box('torso', 'fixed', 0, 0.092, 0.002, 0.052, 0.044, 0.044, DARK)
      .box('torso', 'fixed', -0.013, 0.09, 0.026, 0.016, 0.016, 0.008, '#3a4130')
      .box('torso', 'fixed', 0.013, 0.09, 0.026, 0.016, 0.016, 0.008, '#3a4130')
      .box('torso', 'fixed', 0, 0.092, -0.031, 0.042, 0.046, 0.022, '#3f4634')
      .ball('torso', 'fixed', 0.173, -0.001, 0.0245, role === 'leader' ? 0.72 : 1, Math.PI * 0.55, GREEN);
    // The colour of the city: a band around the helmet, or a whole beret for the one who gives the orders.
    const beret = role === 'leader',
      band = new T.CylinderGeometry(
        beret ? 0.0262 : 0.0252,
        beret ? 0.0235 : 0.0256,
        beret ? 0.013 : 0.007,
        fine ? 26 : 10,
      );
    if (beret) band.rotateZ(-0.16);
    band.translate(beret ? 0.003 : 0, beret ? 0.186 : 0.176, -0.001);
    b.add(band, 'torso', 'cloth');
    if (beret)
      // Field glasses on the chest, and the radio with its aerial.
      b.box('torso', 'fixed', 0, 0.118, 0.028, 0.022, 0.012, 0.012, '#1b1d1a')
        .box('torso', 'fixed', 0.014, 0.12, -0.04, 0.014, 0.024, 0.01, '#1f221d')
        .box('torso', 'fixed', 0.018, 0.14, -0.04, 0.0016, 0.085, 0.0016, '#15160f');
    if (role === 'medic') {
      // White pack and armbands, red cross on both.
      b.box('torso', 'fixed', 0, 0.088, -0.034, 0.046, 0.052, 0.026, '#e9ebe6')
        .box('torso', 'fixed', 0, 0.108, -0.0478, 0.022, 0.007, 0.001, '#c8262c')
        .box('torso', 'fixed', 0, 0.1005, -0.0478, 0.007, 0.022, 0.001, '#c8262c');
      for (const s of [-1, 1])
        b.box(s < 0 ? 'upL' : 'upR', 'fixed', s * W, elbow + 0.012, 0, 0.0215, 0.013, 0.0215, '#e9ebe6').box(
          s < 0 ? 'upL' : 'upR',
          'fixed',
          s * (W + 0.0108),
          elbow + 0.0155,
          0,
          0.0008,
          0.006,
          0.006,
          '#c8262c',
        );
    }
    if (role === 'support')
      // Belts of ammunition across the chest.
      for (const s of [-1, 1]) b.box('torso', 'fixed', s * 0.004, 0.104, 0.0235, 0.007, 0.05, 0.004, '#a8843c');
    // The weapon follows the right forearm: along it, hence down when the arm hangs.
    if (role === 'support')
      b.box('foreR', 'fixed', W - 0.006, elbow - 0.135, 0.006, 0.0075, 0.1, 0.0085, GUN)
        .box('foreR', 'fixed', W - 0.006, elbow - 0.05, 0.007, 0.012, 0.07, 0.018, '#2c2f29')
        .box('foreR', 'fixed', W + 0.008, elbow - 0.056, 0.004, 0.018, 0.022, 0.02, '#4d5438');
    else if (role !== 'gunner')
      b.box('foreR', 'fixed', W - 0.006, elbow - 0.105, 0.006, 0.007, 0.07, 0.009, GUN)
        .box('foreR', 'fixed', W - 0.006, elbow - 0.04, 0.007, 0.009, 0.05, 0.014, '#3b372f')
        .box('foreR', 'fixed', W - 0.006, elbow - 0.056, -0.006, 0.006, 0.014, 0.02, GUN);
    else {
      const g = new T.CylinderGeometry(0.0105, 0.0105, 0.17, fine ? 18 : 8);
      g.translate(W - 0.002, elbow - 0.03, 0.012);
      b.add(g, 'foreR', 'fixed', '#3f4538').box(
        'foreR',
        'fixed',
        W - 0.002,
        elbow - 0.128,
        0.012,
        0.015,
        0.03,
        0.015,
        '#b8503c',
      );
    }
  } else {
    b.ball('torso', 'hair', 0.1735, -0.0025, 0.0206, 1.04, Math.PI * 0.52).box(
      'torso',
      'legs',
      0,
      0.076,
      0,
      0.042,
      0.014,
      0.028,
    );
    if (role === 'child') b.box('torso', 'cloth', 0, 0.186, 0.012, 0.03, 0.004, 0.03);
  }
  if (fine) {
    // What makes a face, and what a soldier wears.
    for (const s of [-1, 1]) {
      b.box('torso', 'skin', s * 0.0183, 0.1655, 0.0, 0.0035, 0.0085, 0.006)
        .box('torso', 'hair', s * 0.0068, 0.1745, 0.0172, 0.0062, 0.0013, 0.0022)
        .box('torso', 'fixed', s * 0.0068, 0.1692, 0.0168, 0.0056, 0.0042, 0.002, '#f1ece4');
      const q = new T.SphereGeometry(0.0095, 14, 10);
      q.translate(s * (war ? 0.03 : 0.027), 0.141, 0);
      b.add(q, 'torso', war ? 'fixed' : 'cloth', GREEN);
    }
    b.box('torso', 'fixed', 0, 0.1588, 0.0168, 0.0085, 0.0014, 0.0022, '#8a4a3e');
    if (war)
      b.box('torso', 'fixed', 0, 0.083, 0, 0.049, 0.007, 0.034, '#2b2f26')
        .box('torso', 'fixed', -0.021, 0.128, 0.018, 0.009, 0.022, 0.012, '#23261f')
        .box('torso', 'fixed', 0, 0.1135, 0.0255, 0.03, 0.013, 0.005, '#343a2b')
        .box('torso', 'fixed', 0, 0.129, -0.032, 0.046, 0.013, 0.015, '#5b6047')
        .box('torso', 'fixed', 0.0, 0.1555, 0.0125, 0.024, 0.002, 0.006, '#2b2f26');
    else b.box('torso', 'fixed', 0, 0.0855, 0, 0.0455, 0.005, 0.03, '#2a211b');
  }
  return b.build();
}
const HEAD = `
attribute vec2 part; attribute vec4 pLegs, pArms, pBody; varying vec4 vRest;
void bend(inout vec3 p, inout vec3 n, float y0, float a) { float c = cos(a), s = sin(a); p.y -= y0; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c); p.y += y0; n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
void joint(inout vec3 p, inout vec3 n) {
  const float H = ${BODY.hip}, K = ${BODY.knee}, S = ${BODY.shoulder}, E = ${BODY.elbow};
  float k = part.x;
  if (k > 0.5 && k < 4.5) {
    vec2 a = k < 2.5 ? pLegs.xy : pLegs.zw;
    if (k == 2.0 || k == 4.0) bend(p, n, K, -a.y);
    bend(p, n, H, -a.x);
  } else {
    if (k > 4.5) { vec2 a = k < 6.5 ? pArms.xy : pArms.zw; if (k == 6.0 || k == 8.0) bend(p, n, E, -a.y); bend(p, n, S, -a.x); }
    bend(p, n, H, pBody.x);
  }
  p.y += pBody.w;
  float c = cos(pBody.z), s = sin(pBody.z); p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
  // Lying down: around the middle of the body, so that nobody jumps forward when they fall.
  if (abs(pBody.y) > 0.001) { float d = clamp(abs(pBody.y) / 1.5, 0.0, 1.0); bend(p, n, 0.0, pBody.y); p.z -= sign(pBody.y) * 0.07 * d; p.y += 0.012 * d; }
}`;
function skinned(m: T.Material, normals: boolean) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uWhiteArmy = white;
    s.vertexShader = s.vertexShader.replace(
      '#include <common>',
      `#include <common>\n${HEAD}${normals ? `\nvarying float vArmy; ${ARMY}` : ''}`,
    );
    if (normals)
      // Camouflage and the weave of the cloth, painted on the body at rest: they follow every movement.
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec4 vRest; varying float vArmy; uniform float uWhiteArmy; ${CAMO}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        if (vRest.w > 0.5) diffuseColor.rgb = drab(diffuseColor.rgb, floor(vArmy + 0.5), vRest.xyz * 130.0, uWhiteArmy * 0.92);`,
        );
    if (normals)
      s.vertexShader = s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal = normal, body = position; joint(body, objectNormal);',
        )
        .replace('#include <begin_vertex>', 'vec3 transformed = body;')
        .replace(
          '#include <color_vertex>',
          `vColor = vec4(color, 1.0); vArmy = armyOf(vec3(0.1, 0.2, 0.1), instanceColor.rgb); vRest = vec4(position, part.y < 0.5 && color.g > color.r * 1.04 && color.g > color.b * 1.15 ? 1.0 : 0.0);
          { float hc = fract(dot(instanceColor.rgb, vec3(91.7, 47.3, 73.1))), a = fract(hc * 13.0), b = fract(hc * 29.0), k = part.y;
            if (k == 1.0) vColor.rgb = instanceColor.rgb;
            if (k == 2.0) vColor.rgb = a < 0.42 ? vec3(0.80, 0.56, 0.42) : a < 0.72 ? vec3(0.52, 0.30, 0.18) : vec3(0.2, 0.095, 0.055);
            if (k == 3.0) vColor.rgb = a > 0.72 ? vec3(0.02, 0.014, 0.012) : b < 0.5 ? vec3(0.09, 0.05, 0.03) : b < 0.75 ? vec3(0.42, 0.27, 0.10) : vec3(0.4, 0.4, 0.39);
            if (k == 4.0) vColor.rgb = a < 0.4 ? vec3(0.045, 0.075, 0.15) : a < 0.7 ? vec3(0.05, 0.05, 0.06) : vec3(0.34, 0.27, 0.18); }`,
        );
    else
      s.vertexShader = s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 n0 = vec3(0.0, 1.0, 0.0), transformed = position; joint(transformed, n0);',
      );
  };
  return m;
}
export class Puppets {
  private m = {} as Record<Role | `${Role}+`, { mesh: T.InstancedMesh; a: T.InstancedBufferAttribute[]; n: number }>;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private up = new T.Vector3(0, 1, 0);
  private c = new T.Color();
  /** The eye of a player on the ground: whoever is close gets the detailed body. */
  eye: { x: number; z: number } | null = null;
  /** Scanned bodies for the nearest ones, once their files are there. */
  readonly cast: Cast;
  /** The same bodies for all the others. */
  readonly ranks: Ranks;
  constructor(scene: T.Scene) {
    this.cast = new Cast(scene, carried);
    this.ranks = new Ranks(scene, carried);
    const mat = skinned(new T.MeshLambertMaterial({ vertexColors: true }), true),
      deep = skinned(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), false);
    for (const [k, n] of [
      ['soldier', 1400],
      ['gunner', 520],
      ['leader', 420],
      ['medic', 420],
      ['support', 420],
      ['adult', 500],
      ['child', 500],
      ['soldier+', 90],
      ['gunner+', 40],
      ['leader+', 24],
      ['medic+', 24],
      ['support+', 24],
      ['adult+', 90],
      ['child+', 60],
    ] as [Role | `${Role}+`, number][]) {
      const g = model(k.replace('+', '') as Role, k.endsWith('+')),
        a = ['pLegs', 'pArms', 'pBody'].map((name) => {
          const t = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
          t.setUsage(T.DynamicDrawUsage);
          g.setAttribute(name, t);
          return t;
        }),
        mesh = new T.InstancedMesh(g, mat, n);
      mesh.customDepthMaterial = deep;
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      this.m[k] = { mesh, a, n: 0 };
    }
  }
  begin(sec: number) {
    this.ranks.begin(sec);
    for (const e of Object.values(this.m)) e.n = 0;
  }
  put(role: Role, x: number, y: number, z: number, a: number, sc: number, p: Pose, col: T.Color | string, who?: Who) {
    const o = this.eye,
      d = o ? (x - o.x) ** 2 + (z - o.z) ** 2 : 99;
    if (who && o && this.cast.put(who, x, y, z, a, sc, p, Math.sqrt(d))) return;
    if (who && this.ranks.put(who, x, y, z, a, sc, p, role === 'gunner')) return;
    const best = this.m[`${role}+`],
      e = d < 12 && best.n < best.mesh.instanceMatrix.count ? best : this.m[role],
      i = e.n;
    if (i >= e.mesh.instanceMatrix.count) return;
    e.n++;
    this.m4.compose(
      this.p.set(x, y, z),
      this.q.setFromAxisAngle(this.up, a),
      this.s.setScalar(role === 'child' ? sc * 0.68 : sc),
    );
    e.mesh.setMatrixAt(i, this.m4);
    e.mesh.setColorAt(i, this.c.set(col));
    e.a[0].setXYZW(i, ...p.legs);
    e.a[1].setXYZW(i, ...p.arms);
    e.a[2].setXYZW(i, p.lean, p.lay, p.roll, p.up);
  }
  end(hidden: boolean) {
    this.ranks.end(hidden);
    for (const e of Object.values(this.m)) {
      e.mesh.count = hidden ? 0 : e.n;
      if (!e.n) continue;
      e.mesh.instanceMatrix.needsUpdate = true;
      if (e.mesh.instanceColor) e.mesh.instanceColor.needsUpdate = true;
      for (const t of e.a) t.needsUpdate = true;
    }
  }
}
