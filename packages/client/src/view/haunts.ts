/**
 * How each legend moves: the skins of bogeys.ts on their joints, feet that stay where they land (flesh.ts), water that
 * opens around what swims, light on the grass under what shines. Each of them only knows the seconds it has been there.
 */
import { CELL_M, LEGENDS, type LegendId } from '@mandat/shared';
import * as T from 'three';
import {
  ARM,
  BIGFOOT,
  type Biped,
  type Body,
  biped,
  brute,
  DRAGON,
  dragon,
  EEL,
  rider,
  serpent,
  stag,
  tentacle,
  visitor,
  YETI,
} from './bogeys.ts';
import { disc, fireball, soft } from './dust.ts';
import { Gait, Pace, Puppet, Way } from './flesh.ts';
import { uni } from './look.ts';

/** What a legend knows of the world at this moment. */
export interface Air {
  ground: (x: number, z: number) => number;
  /** Height of the water. */
  sea: number;
  night: number;
  /** Seconds since it came, and seconds of the last picture. */
  t: number;
  dt: number;
  /** Seconds it stays. */
  stay: number;
  /** How much larger than life, so that it can be seen from afar. */
  big: number;
}
/** Size of a metre on the map. */
const M = 1 / CELL_M;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  UP = V(0, 1, 0),
  Z = V(0, 0, 1),
  h1 = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  ramp = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  /** Up, held, then down again between two moments. */
  hold = (t: number, a: number, b: number, edge: number) => ramp(a, a + edge, t) * (1 - ramp(b - edge, b, t));

// --- Matter -----------------------------------------------------------------------------------------------------------
/** Hide and hair. `uFade`: 1 there, 0 gone, dissolved grain by grain. `shell`: height of this layer of the coat, 0 to 1. */
function pelt(fade: { value: number }, shell = -1, long = 0) {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => (shell < 0 ? 'pelt' : 'hair');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFade: fade, uShell: { value: shell }, uLong: { value: long } });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float glow; varying vec3 vO; varying float vGlow; uniform float uShell, uLong;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvO = position; vGlow = glow;\n${shell < 0 ? '' : 'float hair = max(-glow, 0.0) * uLong * uShell; transformed += normal * hair; transformed.y -= hair * uShell * 0.75;'}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vO; varying float vGlow; uniform float uFade, uShell;
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uFade < 0.999 && h31(floor(vO * 46.0) + 3.0) > uFade) discard;
        ${
          shell < 0
            ? 'if (vGlow < -0.05) diffuseColor.rgb *= 0.78 + 0.3 * h31(floor(vO * vec3(60.0, 14.0, 60.0)));'
            : `vec3 q = vO * 58.0, c = floor(q); float r = h31(c), w = length(fract(q) - 0.5 - (vec3(h31(c + 7.0), 0.0, h31(c + 13.0)) - 0.5) * 0.3);
        if (vGlow > -0.04 || r < uShell * 0.72 || w > 0.8 * (1.05 - uShell)) discard;
        diffuseColor.rgb *= (0.62 + 0.5 * uShell) * (0.86 + 0.3 * r);`
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * max(vGlow, 0.0);',
      );
  };
  return m;
}
/** A flat picture lying on the ground or on the water, drawn by a few lines of shader: `p` runs from -1 to 1. */
export function decal(body: string, uniforms: Record<string, { value: unknown }>, add = false, parts = 20) {
  const g = new T.PlaneGeometry(2, 2, parts, parts).rotateX(-Math.PI / 2),
    m = new T.ShaderMaterial({
      uniforms: { uNoise: uni.noise, uNight: uni.night, uTime: uni.time, uK: { value: 1 }, ...uniforms },
      vertexShader:
        'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uNoise; uniform float uNight, uTime, uK; varying vec2 vP;
float nz(vec2 q) { return texture2D(uNoise, q).r; }
${body}
#include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      ...(add && { blending: T.AdditiveBlending }),
    }),
    q = new T.Mesh(g, m);
  q.renderOrder = 2;
  q.frustumCulled = false;
  return q;
}
type Decal = ReturnType<typeof decal>;
/** Lays a picture of radius `r` on the relief around a point. */
export function drape(
  q: Decal,
  x: number,
  z: number,
  r: number,
  ground: (x: number, z: number) => number,
  lift = 0.02,
) {
  const P = q.geometry.attributes.position,
    U = q.geometry.attributes.uv,
    y = ground(x, z);
  q.position.set(x, y, z);
  q.scale.set(1, 1, 1);
  for (let i = 0; i < P.count; i++) {
    const a = (U.getX(i) * 2 - 1) * r,
      b = -(U.getY(i) * 2 - 1) * r;
    P.setXYZ(i, a, ground(x + a, z + b) - y + lift, b);
  }
  P.needsUpdate = true;
}
/** Light lying on the grass. */
const pool = (c: string, parts = 20) => {
  const q = decal(
    `uniform vec3 uC; void main() { float r = length(vP), a = pow(max(0.0, 1.0 - r), 2.0); a *= 0.8 + 0.4 * nz(vP * 0.9); gl_FragColor = vec4(uC * a * uK * (0.25 + 0.75 * uNight), 1.0);`,
    { uC: { value: new T.Color(c) } },
    true,
    parts,
  );
  q.userData.pool = true;
  return q;
};
/** Rings and foam around up to eight round things standing in the water: x, z, radius, strength. */
const wash = () =>
  decal(
    `uniform vec4 uAt[8]; uniform float uR; void main() {
  vec2 p = vec2(vP.x, -vP.y) * uR; float h = 0.0, foam = 0.0, n = nz(p * 0.55 + uTime * 0.012), m = nz(p * 1.7 - uTime * 0.02);
  for (int i = 0; i < 8; i++) { vec4 q = uAt[i]; if (q.w <= 0.0) continue;
    float d = length(p - q.xy) - q.z, far = exp(-max(d, 0.0) * 2.2);
    h += sin(d * 30.0 - uTime * 3.4 + n * 5.0) * far * q.w * step(0.0, d);
    foam = max(foam, smoothstep(0.17, 0.0, abs(d - 0.015) + (m - 0.45) * 0.16) * q.w); }
  float edge = smoothstep(1.0, 0.7, length(vP)), a = clamp(abs(h) * 0.42, 0.0, 0.5) + foam * 0.62;
  vec3 c = mix(h > 0.0 ? vec3(0.62, 0.78, 0.82) : vec3(0.01, 0.06, 0.09), vec3(0.86, 0.93, 0.93), clamp(foam * 1.3, 0.0, 1.0));
  gl_FragColor = vec4(c * mix(1.0, 0.34, uNight), a * edge * uK);`,
    { uAt: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, uR: { value: 1 } },
    false,
    1,
  );
/** A round light that faces the eye, bright in its middle. */
const shine = (c: string) =>
  new T.ShaderMaterial({
    uniforms: { uC: { value: new T.Color(c) } },
    vertexShader:
      'attribute vec4 look; varying vec2 vP; varying vec4 vL; void main() { vP = position.xy * 2.0; vL = look; vec4 o = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); o.xy += position.xy * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * o; }',
    fragmentShader: `uniform vec3 uC; varying vec2 vP; varying vec4 vL; void main() { float r = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(uC * vL.rgb * (r * r * r + smoothstep(0.8, 1.0, r)) * vL.a, 1.0);
#include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
/** Soft puffs that face the eye: breath, mist, snow, sparks. */
class Puffs {
  readonly mesh: T.InstancedMesh;
  private look: T.InstancedBufferAttribute;
  private n = 0;
  private m = new T.Matrix4();
  constructor(
    private most: number,
    color: string,
    glow = false,
  ) {
    const g = new T.PlaneGeometry(1, 1);
    this.look = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    g.setAttribute('look', this.look);
    const m = glow ? shine(color) : soft(color, 1, true);
    this.mesh = new T.InstancedMesh(g, m, most);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  put(x: number, y: number, z: number, size: number, a: number, r = 1, g = 1, b = 1) {
    if (this.n >= this.most || a <= 0.003) return;
    this.look.setXYZW(this.n, r, g, b, a);
    this.mesh.setMatrixAt(this.n++, this.m.makeScale(size, size, size).setPosition(x, y, z));
  }
  done() {
    this.mesh.count = this.n;
    this.n = 0;
    this.look.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// --- Bodies -----------------------------------------------------------------------------------------------------------
/** A living skin and its joints, with as many layers of hair as the picture can afford. */
class Being {
  readonly puppet: Puppet;
  readonly fade = { value: 1 };
  readonly skins: T.SkinnedMesh[] = [];
  constructor(body: Body, hair = 0, layers = 0) {
    this.puppet = new Puppet(body.joints);
    const add = (m: T.Material) => {
      const s = new T.SkinnedMesh(body.geometry, m);
      s.frustumCulled = false;
      this.puppet.root.add(s);
      s.bind(this.puppet.skeleton, new T.Matrix4());
      this.skins.push(s);
      return s;
    };
    const s = add(pelt(this.fade));
    s.castShadow = s.receiveShadow = true;
    for (let i = 1; i <= layers; i++) add(pelt(this.fade, i / layers, hair)).receiveShadow = true;
  }
  get root() {
    return this.puppet.root;
  }
  /** From afar one layer of hair in three is plenty. */
  comb(big: number) {
    for (let i = 1; i < this.skins.length; i++) this.skins[i].visible = big < 1.1 || i % 3 === 1;
  }
  /** Fades in and out, and casts no shadow while it is hardly there. */
  veil(v: number) {
    this.fade.value = v;
    this.skins[0].castShadow = v > 0.6;
    this.root.visible = v > 0.01;
  }
}
/** Whatever haunts the map: a group to draw, moved by `move`. */
export interface Haunt {
  readonly group: T.Group;
  /** Where it is now: the sentence "seen with one's own eyes" depends on it. */
  readonly at: T.Vector3;
  move(a: Air): void;
}
/** Somebody who walks a way, stops, looks around and goes on. */
abstract class Walker implements Haunt {
  readonly group = new T.Group();
  readonly at = V();
  protected way: Way;
  protected pace: Pace;
  protected a = 0;
  protected s = 0;
  private y = Number.NaN;
  private begun = false;
  private goal = V();
  protected constructor(
    readonly being: Being,
    way: number[],
    speed: number,
    stops: [number, number][],
    protected gait: Gait,
    /** Metres covered in a whole cycle of steps. */
    protected stride: number,
  ) {
    this.way = new Way(way);
    this.pace = new Pace(
      speed * M,
      400,
      stops.map(([u, t]) => [u * this.way.length, t]),
      0.12,
    );
    this.group.add(being.root);
  }
  protected abstract pose(a: Air, halt: number, u: number): void;
  move(a: Air) {
    const [halt, u] = this.pace.halt(a.t);
    this.s = this.pace.at(a.t);
    if (!this.begun) this.gait.start(this.s, this.stride * M * a.big);
    this.begun = true;
    this.gait.go(this.s, this.stride * M * a.big);
    if (halt >= 0) this.gait.settle(a.dt);
    this.way.at(this.s, this.at);
    this.a = this.way.heading(this.s);
    // The body rides over the bumps that its legs absorb.
    const c = Math.sin(this.a) * 0.05 * a.big,
      d = Math.cos(this.a) * 0.05 * a.big,
      y = (a.ground(this.at.x + c, this.at.z + d) + a.ground(this.at.x - c, this.at.z - d)) / 2;
    this.y = Number.isNaN(this.y) ? y : this.y + (y - this.y) * Math.min(1, a.dt * 8);
    this.at.y = this.y;
    const r = this.being.root;
    r.position.copy(this.at);
    r.rotation.y = this.a;
    r.scale.setScalar(M * a.big);
    this.being.comb(a.big);
    this.pose(a, halt, u);
  }
  /** Where foot `k` stands, `side` metres off the way and `ahead` in front, in the space of the body. */
  protected foot(k: number, side: number, ahead: number, high: number, a: Air) {
    const f = this.gait.feet[k],
      at = this.gait.where(k) + ahead * M * a.big,
      g = this.goal;
    this.way.at(at, g);
    const h = this.way.heading(at),
      w = side * M * a.big;
    g.x += Math.cos(h) * w;
    g.z -= Math.sin(h) * w;
    g.y = a.ground(g.x, g.z) + f.lift * high * M * a.big;
    g.sub(this.at)
      .applyAxisAngle(UP, -this.a)
      .divideScalar(M * a.big);
    return g.clone();
  }
}
/** Two legs, long arms: the snow man and the man of the woods. */
class Ape extends Walker {
  constructor(
    private o: Biped,
    k: 'yeti' | 'bigfoot',
    way: number[],
    q: number,
    seed: number,
  ) {
    super(
      new Being(biped(o, [0.075, 0.05, 0.036][q], q > 0), k === 'yeti' ? 0.1 : 0.075, [0, 7, 14][q]),
      way,
      LEGENDS[k].pace,
      k === 'yeti' ? [[0.45 + h1(seed) * 0.12, 9]] : [[0.5 + h1(seed) * 0.1, 4.5]],
      new Gait([0, 0.5], 0.62),
      k === 'yeti' ? 1.5 : 1.45,
    );
    if (k === 'yeti') this.group.add(this.snow.mesh);
  }
  private snow = new Puffs(90, '#f4f8fc');
  protected pose(a: Air, halt: number, u: number) {
    const p = this.being.puppet.reset(),
      o = this.o,
      ph = this.gait.phase * Math.PI * 2,
      go = halt < 0 ? 1 : Math.max(0, 1 - Math.min(u, 1 - u) * 9),
      look = halt < 0 ? 0 : hold(u, 0.1, 0.92, 0.14),
      breath = Math.sin(a.t * 1.5) * 0.015;
    // Knees always bent: the head hardly rises, the way great apes would walk.
    p.shift('hip', Math.sin(ph - 0.95) * 0.045 * go, -0.135 - Math.cos(ph * 2) * 0.012 * go, 0);
    p.turn('hip', 0.06, Math.sin(ph - 0.6) * 0.1 * go, Math.sin(ph - 0.95) * -0.035 * go);
    p.turn('waist', 0.1 + breath, Math.sin(ph - 0.6) * -0.1 * go + look * 0.25);
    p.turn('chest', 0.1 - look * 0.12 + breath, Math.sin(ph - 0.6) * -0.13 * go + look * 0.35);
    p.turn('neck', -0.1, look * 0.35 + Math.sin(ph - 0.6) * 0.06 * go);
    p.turn('head', -0.12 - look * 0.06 + Math.sin(ph * 2) * 0.02 * go, look * 0.45 + Math.sin(ph - 0.6) * 0.06 * go);
    p.solve();
    for (const [i, n] of ['L', 'R'].entries()) {
      const k = i ? -1 : 1,
        f = this.gait.feet[i],
        c = (((this.gait.phase - f.off) % 1) + 1) % 1,
        // The heel comes up before the foot leaves, and lands first.
        heel = f.down
          ? ramp(0.42, 0.62, c) * 0.55 * go
          : 0.55 * (1 - f.swing * 1.6) * (f.swing < 0.62 ? 1 : 0) -
            0.25 * ramp(0.6, 0.9, f.swing) * (1 - ramp(0.93, 1, f.swing)),
        ankle = o.hip - 0.02 - o.limbs[0] - o.limbs[1],
        g = this.foot(i, k * o.hips * 0.8, 0, 0.13, a);
      const roll = Math.max(0, heel);
      g.y += ankle + Math.sin(roll) * 0.2;
      g.z += (1 - Math.cos(roll)) * 0.2 + roll * 0.05;
      p.reach(`leg${n}`, `shin${n}`, `foot${n}`, g, V(k * 0.12, 0, 1));
      const j = p.id(`foot${n}`);
      p.bones[j].quaternion
        .copy(p.rot[p.id(`shin${n}`)])
        .invert()
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(heel, 0, 0)));
      p.solve(j);
      // Arms hang and swing against the legs, elbows a little open.
      const w = Math.sin(ph + (i ? Math.PI : 0) + Math.PI - 0.5) * 0.42 * go;
      p.aim(`arm${n}`, `fore${n}`, V(k * 0.2, -1, w * 0.9 - 0.02).applyQuaternion(p.rot[p.id('chest')]), V(0, 0, 1));
      p.aim(`fore${n}`, `hand${n}`, V(k * 0.02, -1, w * 1.15 + 0.3).applyQuaternion(p.rot[p.id('chest')]), V(0, 0, 1));
      p.turn(`hand${n}`, -0.15, 0, k * 0.5).solve(p.id(`hand${n}`));
    }
    const v = hold(a.t, 0, a.stay, 5);
    this.being.veil(v);
    if (this.o !== YETI) return;
    // The storm that brings it and takes it back, then a little snow lifted by each step.
    const s = M * a.big;
    for (let i = 0; i < 70; i++) {
      const c = (a.t * (0.16 + h1(i) * 0.1) + h1(i + 40)) % 1,
        x = (h1(i + 7) - 0.5) * 7 + (c - 0.5) * 5,
        k = 1 - v + 0.05;
      this.snow.put(
        this.at.x + x * s,
        this.at.y + (0.2 + h1(i + 3) * 2.8 + Math.sin(c * 9 + i) * 0.2) * s,
        this.at.z + (h1(i + 19) - 0.5) * 6 * s,
        (0.5 + h1(i) * 0.9) * s,
        Math.sin(Math.PI * c) * k * 0.6,
      );
    }
    this.snow.done();
  }
}
/** Lengths and habits of whoever walks on four legs. */
interface Step {
  body: Body;
  hair: number;
  speed: number;
  stops: [number, number][];
  offs: number[];
  duty: number;
  stride: number;
  /** Half-width between the feet, before and behind; where they stand from the middle; drop of the body. */
  side: [number, number];
  z: [number, number];
  drop: number;
  ankle: number;
  high: number;
}
/** Joints of the legs, in the order of the gait: hind left, fore left, hind right, fore right. */
const LIMBS = ['hL', 'fL', 'hR', 'fR'];
class Beast extends Walker {
  constructor(
    protected o: Step,
    way: number[],
    q: number,
  ) {
    super(new Being(o.body, o.hair, [0, 6, 12][q]), way, o.speed, o.stops, new Gait(o.offs, o.duty), o.stride);
  }
  protected legs(a: Air) {
    const p = this.being.puppet,
      o = this.o;
    for (const [i, n] of LIMBS.entries()) {
      const front = i % 2,
        k = i > 1 ? -1 : 1,
        f = this.gait.feet[i],
        g = this.foot(i, k * o.side[front ? 0 : 1], 0, o.high, a),
        z0 = o.z[front ? 0 : 1],
        off = g.z;
      // `where` is counted from the middle of the body: each pair stands under its own end.
      g.z += z0;
      g.y += o.ankle;
      // The shoulder blade slides with the step: half of the reach of a deer comes from there.
      const top = p.id(`${n}0`);
      p.bones[top].position.z += off * (front ? 0.32 : 0.1);
      p.solve(top);
      const fold = f.lift * (front ? 1.05 : 0.7),
        up = p.pos[top].clone().sub(g).normalize(),
        lean = (front ? 0 : -0.16) + fold,
        rest = new T.Vector3(...o.body.joints[p.id(`${n}2`)].at).distanceTo(
          new T.Vector3(...o.body.joints[p.id(`${n}3`)].at),
        ),
        c = Math.cos(lean),
        s = Math.sin(lean),
        wrist = g.clone().add(V(up.x, up.y * c - up.z * s, up.z * c + up.y * s).multiplyScalar(rest));
      p.reach(`${n}0`, `${n}1`, `${n}2`, wrist, V(0, 0, front ? -1 : 1), Z);
      p.aim(`${n}2`, `${n}3`, g.clone().sub(p.pos[p.id(`${n}2`)]), Z);
      const j = p.id(`${n}3`);
      p.bones[j].quaternion
        .copy(p.rot[p.id(`${n}2`)])
        .invert()
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(f.lift * 0.85, 0, 0)));
      p.solve(j);
    }
  }
  /** Trunk, neck and tail. `halt` and `u`: which stop, and how far into it. */
  protected trunk(a: Air, halt: number, u: number) {
    const p = this.being.puppet,
      ph = this.gait.phase * Math.PI * 2,
      go = halt < 0 ? 1 : Math.max(0, 1 - Math.min(u, 1 - u) * 9),
      look = halt < 0 ? 0 : hold(u, 0.12, 0.9, 0.15) * (halt % 2 ? -1 : 1);
    p.shift('body', Math.sin(ph) * 0.012 * go, -this.o.drop + Math.cos(ph * 2) * 0.014 * go, 0);
    p.turn('body', Math.sin(ph * 2) * 0.012 * go, Math.sin(ph) * 0.02 * go, Math.sin(ph) * 0.02 * go);
    p.turn('chest', Math.sin(ph * 2 + 1) * -0.015 * go, look * 0.1);
    const nod = Math.sin(ph * 2 + 0.6) * 0.045 * go,
      high = -Math.abs(look) * 0.12;
    p.turn('neck0', nod + high + 0.08 * go, look * 0.35);
    p.turn('neck1', nod * 0.6 + high, look * 0.4);
    p.turn('head', -nod * 1.4 - high * 1.6 - 0.05 * go, look * 0.35);
    for (let i = 0; i < 4 && p.skeleton.bones.some((b) => b.name === `tail${i}`); i++)
      p.turn(`tail${i}`, 0.06, Math.sin(a.t * 1.3 - i * 0.7) * 0.16 * (i ? 1 : 0.5));
  }
  protected pose(a: Air, halt: number, u: number) {
    this.being.puppet.reset();
    this.trunk(a, halt, u);
    this.being.puppet.solve();
    this.legs(a);
    this.being.veil(hold(a.t, 0, a.stay, 5));
  }
}
class Stag extends Beast {
  private motes = new Puffs(40, '#fff3cf', true);
  private light = pool('#e9e2c0');
  constructor(way: number[], q: number) {
    super(
      {
        body: stag([0.07, 0.042, 0.03][q], q > 0),
        hair: 0.07,
        speed: LEGENDS.stag.pace,
        stops: [
          [0.22, 14],
          [0.6, 18],
        ],
        offs: [0, 0.25, 0.5, 0.75],
        duty: 0.66,
        stride: 1.35,
        side: [0.1, 0.1],
        z: [0.4, -0.7],
        drop: 0.045,
        ankle: 0.1,
        high: 0.14,
      },
      way,
      q,
    );
    this.group.add(this.motes.mesh, this.light);
  }
  protected override pose(a: Air, halt: number, u: number) {
    super.pose(a, halt, u);
    const v = this.being.fade.value,
      s = M * a.big;
    (this.light.material as T.ShaderMaterial).uniforms.uK.value = v * 0.3;
    drape(this.light, this.at.x, this.at.z, 3.4 * s, a.ground);
    // Seeds of light that rise where it stood.
    for (let i = 0; i < 34; i++) {
      const c = (a.t * (0.07 + h1(i) * 0.05) + h1(i + 9)) % 1,
        r = 0.6 + h1(i + 4) * 1.6,
        g = i * 2.4 + a.t * 0.1;
      this.motes.put(
        this.at.x + Math.cos(g) * r * s,
        this.at.y + (0.2 + c * 2.6) * s,
        this.at.z + Math.sin(g) * r * s,
        0.09 * s,
        Math.sin(Math.PI * c) * 0.8 * v,
      );
    }
    this.motes.done();
  }
}
class Rider extends Beast {
  private light = pool('#ffb054');
  private mist = new Puffs(60, '#9fb0c6');
  private halo = new Puffs(2, '#ffb35c', true);
  constructor(way: number[], q: number) {
    super(
      {
        body: rider([0.085, 0.052, 0.038][q], q > 0),
        hair: 0,
        speed: LEGENDS.rider.pace,
        stops: [[0.5, 9]],
        offs: [0, 0.25, 0.5, 0.75],
        duty: 0.66,
        stride: 1.75,
        side: [0.13, 0.13],
        z: [0.47, -0.82],
        drop: 0.06,
        ankle: 0.13,
        high: 0.2,
      },
      way,
      0,
    );
    this.group.add(this.light, this.mist.mesh, this.halo.mesh);
  }
  protected override pose(a: Air, halt: number, u: number) {
    const p = this.being.puppet.reset();
    this.trunk(a, halt, u);
    const ph = this.gait.phase * Math.PI * 2,
      salute = halt < 0 ? 0 : hold(u, 0.25, 0.8, 0.14);
    p.turn('seat', Math.sin(ph * 2) * 0.03, 0, Math.sin(ph) * -0.02);
    p.turn('trunk', Math.sin(ph * 2 + 0.8) * -0.035 + salute * 0.1, salute * 0.35);
    // Good evening: the hat goes up, over nothing.
    p.turn('rarmL', -salute * 1.5, 0, salute * 0.5);
    p.turn('rforeL', -salute * 1.35, salute * 0.3);
    p.turn('rarmR', -0.45 + Math.sin(ph * 2) * 0.03, 0, -0.12);
    p.turn('rforeR', -0.55, 0, 0);
    for (let i = 0; i < 5; i++)
      p.turn(
        `cape${i}`,
        (i ? 0.05 : 0.12) + Math.sin(a.t * 2.3 - i * 0.9) * (0.05 + i * 0.025),
        Math.sin(a.t * 1.1 - i * 0.6) * 0.05,
      );
    p.solve();
    // The lantern hangs straight whatever the arm does.
    const h = p.id('rhandR');
    p.bones[h].quaternion
      .copy(p.rot[p.id('rforeR')])
      .invert()
      .multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.sin(a.t * 2.1) * 0.12, 0, Math.sin(a.t * 1.7) * 0.1)));
    p.solve(h);
    this.legs(a);
    const v = hold(a.t, 0, a.stay, 6),
      s = M * a.big;
    this.being.veil(v);
    const l = V(0, -0.26, 0.02)
        .applyQuaternion(p.rot[h])
        .add(p.pos[h])
        .multiplyScalar(s)
        .applyAxisAngle(UP, this.a)
        .add(this.at),
      flick = 0.88 + Math.sin(a.t * 9) * 0.05 + Math.sin(a.t * 23) * 0.04;
    (this.light.material as T.ShaderMaterial).uniforms.uK.value = v * flick * 0.85;
    drape(this.light, l.x, l.z, 4.6 * s, a.ground);
    this.halo.put(l.x, l.y, l.z, 1.5 * s * flick, 0.5 * v);
    this.halo.done();
    for (let i = 0; i < 54; i++) {
      const c = (a.t * (0.05 + h1(i) * 0.04) + h1(i + 5)) % 1,
        r = 0.5 + h1(i + 8) * 2.4,
        g = i * 2.4 + c * 0.7,
        x = this.at.x + Math.cos(g) * r * s,
        z = this.at.z + Math.sin(g) * r * s;
      this.mist.put(
        x,
        a.ground(x, z) + (0.12 + c * 0.35) * s,
        z,
        (0.8 + h1(i) * 0.9) * s,
        Math.sin(Math.PI * c) * (0.13 + (1 - v) * 0.3),
      );
    }
    this.mist.done();
  }
}
const gevaudan = (way: number[], q: number) =>
  new Beast(
    {
      body: brute([0.065, 0.04, 0.029][q], q > 0),
      hair: 0.085,
      speed: LEGENDS.beast.pace,
      stops: [
        [0.4, 9],
        [0.72, 6],
      ],
      offs: [0, 0.5, 0.5, 0],
      duty: 0.54,
      stride: 1.5,
      side: [0.13, 0.12],
      z: [0.32, -0.62],
      drop: 0.045,
      ankle: 0.09,
      high: 0.13,
    },
    way,
    q,
  );

// --- In the water -----------------------------------------------------------------------------------------------------
/** The beast of the lake: a back that rolls along its way, then a neck that rises, looks, and slips under. */
class Lake implements Haunt {
  readonly group = new T.Group();
  readonly at = V();
  private being: Being;
  private way: Way;
  private pace: Pace;
  private wash = wash();
  constructor(way: number[], q: number) {
    this.being = new Being(serpent([0.2, 0.12, 0.085][q], q > 0));
    this.way = new Way(way);
    this.pace = new Pace(LEGENDS.lake.pace * M, 400, [[this.way.length * 0.42, 16]], 0.5);
    this.group.add(this.being.root, this.wash);
  }
  move(a: Air) {
    const s = M * a.big * 1.45,
      d = this.pace.at(a.t) + 0.9,
      p = this.being.puppet,
      [halt, u] = this.pace.halt(a.t),
      out = hold(a.t, 3, a.stay - 4, 7),
      // It sinks upright, like a periscope.
      up = 0.86 + 0.09 * Math.sin(a.t * 0.23 + 1) + (halt >= 0 ? hold(u, 0, 1, 0.2) * 0.12 : 0),
      from = EEL.back - 1,
      pts: T.Vector3[] = [];
    this.way.at(d, this.at);
    this.at.y = a.sea;
    p.root.position.set(0, 0, 0);
    p.root.scale.setScalar(s);
    // Back joints follow the way of the head, one behind the other, each with its own share of the wave.
    for (let i = 0; i < EEL.back; i++) {
      const v = this.way.at(d - (from - i) * EEL.step * s, V()),
        w = Math.sin(a.t * 1.05 + i * 1.02),
        rise = -0.42 + w * 0.42 * Math.sin((Math.PI * (i + 1)) / (EEL.back + 1)) - (1 - out) * 4.8 - (i < 2 ? 0.25 : 0);
      pts.push(v.divideScalar(s).setY(a.sea / s + rise));
    }
    const h = this.way.heading(d),
      side = V(Math.cos(h), 0, -Math.sin(h)),
      ahead = V(Math.sin(h), 0, Math.cos(h)),
      look = Math.sin(a.t * 0.4) * 0.35 + (halt >= 0 ? hold(u, 0.1, 0.9, 0.2) * 0.9 : 0);
    const v = pts[from].clone();
    v.addScaledVector(ahead, EEL.rise * 0.7).y += EEL.rise * 0.35 * up;
    const dirs: T.Vector3[] = [];
    for (let i = 0; i < EEL.neck; i++) {
      pts.push(v.clone());
      // An S: forward out of the water, straight up, then forward again to carry the head.
      const t = i / (EEL.neck - 1),
        tilt = (0.75 + Math.sin(Math.PI * Math.min(1, t * 1.25)) * 0.72 - t * 0.2) * up + (up - 1) * 0.25,
        yaw = look * t * 0.5 + Math.sin(a.t * 0.7 - t * 2) * 0.06,
        q = ahead
          .clone()
          .multiplyScalar(Math.cos(tilt) * Math.cos(yaw))
          .addScaledVector(side, Math.cos(tilt) * Math.sin(yaw))
          .addScaledVector(UP, Math.sin(tilt));
      dirs.push(q);
      v.addScaledVector(q, EEL.rise);
    }
    pts.push(v.clone().addScaledVector(dirs[dirs.length - 1], -0.3));
    const m = new T.Matrix4(),
      turn = new T.Quaternion();
    for (let i = 0; i < pts.length; i++) {
      const head = i === pts.length - 1,
        z = head
          ? ahead
              .clone()
              .applyAxisAngle(UP, look * 0.8)
              .addScaledVector(UP, -0.12 + Math.sin(a.t * 0.8) * 0.06)
          : pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - (i > from ? 0 : 1))]);
      z.normalize();
      const x = V().crossVectors(UP, z);
      // Straight up there is no side any more: the way itself says where it is.
      if (x.lengthSq() < 0.05) x.copy(side);
      x.normalize();
      const w = i > from ? side.clone().lerp(x, 0.35).normalize() : x,
        y = V().crossVectors(z, w).normalize();
      turn.setFromRotationMatrix(m.makeBasis(V().crossVectors(y, z), y, z));
      p.place(i < EEL.back ? `b${i}` : head ? 'head' : `n${i - EEL.back}`, pts[i], turn);
    }
    const R = 9 * s,
      U = (this.wash.material as T.ShaderMaterial).uniforms;
    this.wash.position.set(this.at.x - ahead.x * 4 * s, a.sea + 0.004, this.at.z - ahead.z * 4 * s);
    this.wash.scale.set(R, 1, R);
    U.uR.value = R;
    U.uK.value = Math.max(out, hold(a.t, 0.5, a.stay, 4) * 0.8);
    [1, 2, 4, 5, 7, 8, 9, 10].forEach((i, k) => {
      const q = pts[i],
        over = ramp(-0.75, 0.25, q.y - a.sea / s);
      (U.uAt.value as T.Vector4[])[k].set(
        q.x * s - this.wash.position.x,
        q.z * s - this.wash.position.z,
        (0.12 + 0.3 * over) * s,
        i === from ? Math.max(0.3, out) : over * 0.85,
      );
    });
    this.being.root.visible = a.t > 0.2;
  }
}
/** The kraken: a shadow that breathes, and now and then three arms that taste the air. */
class Kraken implements Haunt {
  readonly group = new T.Group();
  readonly at = V();
  private arms: Being[];
  private way: Way;
  private wash = wash();
  private shade = decal(
    `uniform float uA; void main() { vec2 p = vec2(vP.x, -vP.y); float c = cos(uA), s = sin(uA); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  p += (vec2(nz(p * 0.25 + uTime * 0.01), nz(p * 0.25 + 0.4 - uTime * 0.011)) - 0.5) * 0.09;
  float breath = 1.0 + 0.05 * sin(uTime * 0.8), v = smoothstep(0.1, -0.05, length((p - vec2(0.0, 0.42)) * vec2(1.35, 0.85)) - 0.3 * breath);
  vec2 q = p - vec2(0.0, 0.14); float r = length(q), a = atan(q.x, -q.y);
  for (int i = 0; i < 8; i++) { float k = (float(i) - 3.5) * 0.52, w = k + 0.42 * r * sin(r * 5.0 - uTime * 0.7 + float(i) * 1.7), far = 0.66 + 0.16 * sin(float(i) * 2.3);
    float d = abs(a - w) * r - 0.075 * pow(max(0.0, 1.0 - r / far), 0.8) - 0.004; v = max(v, smoothstep(0.045, -0.02, d) * smoothstep(far, far - 0.2, r)); }
  float eye = smoothstep(0.045, 0.0, length(vec2(abs(p.x) - 0.115, p.y - 0.2))) * (0.55 + 0.45 * sin(uTime * 0.5));
  gl_FragColor = vec4(mix(vec3(0.004, 0.018, 0.035), vec3(0.75, 0.68, 0.22), eye * 0.8), v * 0.74 * uK);`,
    { uA: { value: 0 } },
    false,
    1,
  );
  constructor(way: number[], q: number) {
    const body = tentacle([0.16, 0.1, 0.072][q], q > 0);
    this.arms = [0, 1, 2, 3].map(() => new Being(body));
    this.way = new Way(way);
    this.group.add(this.shade, this.wash, ...this.arms.map((b) => b.root));
  }
  move(a: Air) {
    const s = M * a.big,
      d = Math.min(this.way.length, LEGENDS.kraken.pace * M * a.t),
      h = this.way.heading(d, 0.6),
      R = 19 * s;
    this.way.at(d, this.at);
    this.at.y = a.sea;
    this.shade.position.set(this.at.x, a.sea + 0.004, this.at.z);
    this.shade.scale.set(R, 1, R);
    const U = (this.shade.material as T.ShaderMaterial).uniforms,
      W = (this.wash.material as T.ShaderMaterial).uniforms;
    U.uK.value = hold(a.t, 0, a.stay, 9);
    U.uA.value = -h;
    this.wash.position.set(this.at.x, a.sea + 0.006, this.at.z);
    this.wash.scale.set(R, 1, R);
    W.uR.value = R;
    for (const [i, b] of this.arms.entries()) {
      // They rise one after the other, twice in the visit, and lie down again.
      const c = (a.t - 12 - i * 2.6) % 62,
        up = a.t < 12 + i * 2.6 || a.t > a.stay - 12 ? 0 : hold(c, 0, 34 - i * 1.5, 6),
        g = h + Math.PI + (i - 1.5) * 0.72,
        r = (6.4 + (i % 2) * 1.6) * s,
        x = this.at.x + Math.sin(g) * r,
        z = this.at.z + Math.cos(g) * r,
        p = b.puppet.reset();
      b.root.visible = up > 0.01;
      b.root.position.set(x, a.sea - (1 - up) * 9.6 * s - 0.6 * s, z);
      b.root.rotation.y = g + Math.sin(a.t * 0.31 + i * 2) * 0.5;
      b.root.scale.setScalar(s * (0.85 + (i % 3) * 0.12));
      const curl = 0.5 + 0.5 * Math.sin(a.t * 0.42 + i * 1.9);
      for (let k = 0; k < ARM.n; k++) {
        const t = k / (ARM.n - 1);
        p.turn(
          `a${k}`,
          (k ? 0 : -0.12) + t * t * (0.18 + curl * 0.42) + Math.sin(a.t * 0.9 - k * 0.55 + i) * 0.075,
          0,
          Math.sin(a.t * 0.63 - k * 0.42 + i * 2) * 0.085,
        );
      }
      (W.uAt.value as T.Vector4[])[i].set(x - this.at.x, z - this.at.z, 0.42 * s, up);
    }
  }
}

// --- In the air -------------------------------------------------------------------------------------------------------
class Dragon implements Haunt {
  readonly group = new T.Group();
  readonly at = V();
  private being: Being;
  private fire: T.InstancedMesh;
  private light = pool('#ff8a3a');
  private flames: { p: T.Vector3; v: T.Vector3; t: number; k: number }[] = [];
  private spit = 0;
  constructor(
    private x: number,
    private z: number,
    q: number,
    private seed: number,
  ) {
    this.being = new Being(dragon([0.17, 0.11, 0.08][q], q > 0));
    this.fire = new T.InstancedMesh(disc(1 / 1.5), fireball(), 90);
    this.fire.frustumCulled = false;
    this.fire.count = 0;
    this.fire.renderOrder = 4;
    this.fire.setColorAt(0, new T.Color());
    this.group.add(this.being.root, this.fire, this.light);
  }
  /** Place at a moment: from far away, down around the summit, and away again. */
  private spot(t: number, a: Air, out: T.Vector3) {
    const come = 1 - ramp(0, 16, t),
      leave = ramp(a.stay - 16, a.stay, t),
      R = 4.4 + Math.sin(t * 0.21) * 0.7 + (come + leave) * 34,
      g = this.seed + (t * LEGENDS.dragon.pace * M) / 4.6;
    return out.set(
      this.x + Math.sin(g) * R,
      a.ground(this.x, this.z) + 1.35 + Math.sin(t * 0.17) * 0.45 + come * 5 + leave * 9,
      this.z + Math.cos(g) * R,
    );
  }
  move(a: Air) {
    const s = M * a.big * 1.5,
      p = this.being.puppet.reset(),
      q = this.spot(a.t + 0.15, a, V()).sub(this.spot(a.t - 0.15, a, this.at));
    this.spot(a.t, a, this.at);
    const c = (a.t * 0.115) % 1,
      // A few beats to climb, then a long glide.
      beat = hold(c, 0, 0.5, 0.12),
      w = a.t * 3.9,
      breath = hold(a.t % 27, 19, 22.6, 0.5) * (a.t < a.stay - 14 && a.t > 14 ? 1 : 0),
      flap = Math.sin(w) * beat;
    const r = this.being.root;
    r.position.copy(this.at).y += -Math.sin(w - 0.4) * beat * 0.35 * s;
    r.scale.setScalar(s);
    r.rotation.order = 'YXZ';
    r.rotation.set(-Math.atan2(q.y, Math.hypot(q.x, q.z)) * 0.8, Math.atan2(q.x, q.z), -0.3);
    p.turn('chest', -0.03 + flap * 0.03);
    for (let i = 0; i < DRAGON.neck; i++)
      p.turn(
        `neck${i}`,
        (i < 2 ? -0.14 : 0.1) - breath * 0.13 + Math.sin(a.t * 0.7 - i * 0.5) * 0.025,
        0.05 + Math.sin(a.t * 0.5 - i * 0.4) * 0.03,
      );
    p.turn('head', 0.05 - breath * 0.1, Math.sin(a.t * 0.37) * 0.12);
    p.turn('jaw', breath * 0.5);
    for (let i = 0; i < DRAGON.tail; i++)
      p.turn(
        `tail${i}`,
        0.02 + Math.sin(w - 1 - i * 0.55) * 0.03 * beat,
        0.055 + Math.sin(a.t * 1.1 - i * 0.6) * 0.055,
      );
    for (const n of ['L', 'R']) {
      const k = n === 'L' ? 1 : -1,
        lag = Math.sin(w - 0.75) * beat;
      p.turn(`w0${n}`, 0, k * flap * -0.08, k * (0.13 + flap * 0.52));
      p.turn(`w1${n}`, 0, k * (0.04 - lag * 0.12), k * (-0.06 + lag * 0.34));
      p.turn(`w2${n}`, 0, k * (0.05 - lag * 0.18), k * (-0.1 + Math.sin(w - 1.25) * beat * 0.4));
    }
    p.solve();
    this.being.veil(hold(a.t, 0, a.stay, 3));
    // Its breath: balls of fire that leave the mouth, slow down, swell and go out.
    r.updateMatrixWorld(true);
    const mouth = V(0, -0.08, 0.95).applyQuaternion(p.rot[p.id('head')]).add(p.at('head')).applyMatrix4(r.matrixWorld),
      dir = V(0, -0.05, 1).applyQuaternion(p.rot[p.id('head')]).transformDirection(r.matrixWorld);
    this.spit += a.dt * 26 * breath;
    while (this.spit > 1) {
      this.spit--;
      const k = Math.random();
      if (this.flames.length < 88)
        this.flames.push({
          p: mouth.clone(),
          v: dir
            .clone()
            .multiplyScalar(1.5 + k * 0.5)
            .addScaledVector(q, 3.33)
            .add(V(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.28)),
          t: 0,
          k,
        });
    }
    const m = new T.Matrix4(),
      col = new T.Color();
    this.flames = this.flames.filter((f) => f.t < 1);
    this.flames.forEach((f, i) => {
      f.t += a.dt * (0.8 + f.k * 0.3);
      f.v.multiplyScalar(1 - Math.min(0.9, a.dt * 0.8));
      f.p.addScaledVector(f.v, a.dt);
      const z = (0.35 + f.t * 2.6) * s;
      this.fire.setMatrixAt(i, m.makeScale(z, z, z).setPosition(f.p));
      this.fire.setColorAt(i, col.setRGB(f.t, f.k, 0));
    });
    this.fire.count = this.flames.length;
    this.fire.instanceMatrix.needsUpdate = true;
    if (this.fire.instanceColor) this.fire.instanceColor.needsUpdate = true;
    (this.light.material as T.ShaderMaterial).uniforms.uK.value = breath * 0.9;
    this.light.visible = breath > 0.01;
    if (this.light.visible) drape(this.light, mouth.x + dir.x * 1.2, mouth.z + dir.z * 1.2, 3.6, a.ground);
  }
}
/** Visitors: a hull that hums, a beam on the grass, three small walkers and a pebble. */
class Saucer implements Haunt {
  readonly group = new T.Group();
  readonly at = V();
  private ship = new T.Group();
  private lamps: T.InstancedMesh;
  private beam: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private light = pool('#9fe8ff');
  private folk: Scout[];
  constructor(
    private x: number,
    private z: number,
    private from: number,
    q: number,
  ) {
    const seg = [24, 40, 64][q],
      lathe = (l: number[][]) =>
        new T.LatheGeometry(
          l.map(([r, y]) => new T.Vector2(r, y)),
          seg,
        ),
      metal = new T.MeshPhongMaterial({ color: '#9aa6ae', specular: '#dff4ff', shininess: 70, emissive: '#10222b' }),
      dark = new T.MeshPhongMaterial({ color: '#3d474e', specular: '#9fd8ff', shininess: 40 }),
      glass = new T.MeshPhongMaterial({ color: '#7fd3d8', emissive: '#2f8f98', specular: '#ffffff', shininess: 120 }),
      part = (g: T.BufferGeometry, m: T.Material) => {
        const o = new T.Mesh(g, m);
        o.castShadow = true;
        this.ship.add(o);
      };
    part(
      lathe([
        [0, -0.95],
        [2.1, -0.95],
        [2.35, -0.8],
        [5.2, -0.42],
        [7.1, -0.1],
        [7.5, 0.05],
        [7.5, 0.18],
        [7.05, 0.34],
        [4.6, 0.86],
        [3.1, 1.22],
        [2.75, 1.34],
        [2.75, 1.42],
        [0, 1.42],
      ]),
      metal,
    );
    part(
      lathe([
        [2.62, 1.35],
        [2.5, 1.95],
        [2.05, 2.5],
        [1.3, 2.88],
        [0.5, 3.02],
        [0, 3.04],
      ]),
      glass,
    );
    part(
      lathe([
        [0, -1.22],
        [1.5, -1.22],
        [1.95, -1.08],
        [2.12, -0.9],
        [0, -0.9],
      ]),
      dark,
    );
    part(new T.TorusGeometry(4.9, 0.09, 6, seg).rotateX(Math.PI / 2).translate(0, 0.79, 0), dark);
    part(new T.TorusGeometry(3.7, 0.1, 6, seg).rotateX(Math.PI / 2).translate(0, -0.64, 0), dark);
    this.lamps = new T.InstancedMesh(
      new T.SphereGeometry(0.27, 10, 8),
      new T.MeshBasicMaterial({ toneMapped: false }),
      16,
    );
    const m = new T.Matrix4();
    for (let i = 0; i < 16; i++) {
      const g = (i / 16) * Math.PI * 2;
      this.lamps.setMatrixAt(i, m.makeTranslation(Math.cos(g) * 7.35, 0.14, Math.sin(g) * 7.35));
      this.lamps.setColorAt(i, new T.Color('#ffffff'));
    }
    this.ship.add(this.lamps);
    this.beam = new T.Mesh(
      new T.CylinderGeometry(1.7, 4.2, 1, 28, 1, true).translate(0, -0.5, 0),
      new T.ShaderMaterial({
        uniforms: { uNoise: uni.noise, uTime: uni.time, uK: { value: 0 } },
        vertexShader:
          'varying float vY; varying vec3 vN; varying vec3 vP; void main() { vY = -position.y; vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uK; varying float vY; varying vec3 vN; varying vec3 vP;
        void main() { float rim = pow(abs(vN.z), 1.6), n = texture2D(uNoise, vec2(atan(vP.x, vP.z) * 0.35, vY * 0.3 - uTime * 0.05)).r; gl_FragColor = vec4(vec3(0.45, 0.86, 1.0) * rim * (0.75 - vY * 0.5) * (0.55 + n * 0.8) * uK, 1.0);
        #include <colorspace_fragment>
        }`,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    );
    this.beam.renderOrder = 4;
    const body = visitor([0.034, 0.024, 0.018][q]);
    this.folk = [0, 1, 2].map((i) => new Scout(body, i, x, z, from));
    this.group.add(this.ship, this.beam, this.light, ...this.folk.map((f) => f.group));
  }
  move(a: Air) {
    const g = a.ground(this.x, this.z),
      s = M * Math.min(1.6, a.big),
      come = 1 - ramp(0, 11, a.t),
      down = ramp(9, 17, a.t),
      go = Math.max(0, (a.t - (a.stay - 9)) / 9),
      on = hold(a.t, 16, a.stay - 9, 1.4),
      // It comes in long slides from side to side, hesitates, then settles; it leaves in a blink.
      far = come * 26 + go ** 4 * 60,
      swing = Math.sin(a.t * 1.15) * come * 4;
    this.at.set(
      this.x + Math.sin(this.from) * far + Math.cos(this.from) * swing,
      g + (13 - down * 6.2) * s + come * 3 + go ** 3 * 22 + Math.sin(a.t * 1.3) * 0.012,
      this.z + Math.cos(this.from) * far - Math.sin(this.from) * swing,
    );
    this.ship.position.copy(this.at);
    this.ship.scale.setScalar(s);
    this.ship.rotation.set(
      Math.sin(a.t * 0.9) * 0.03 + Math.cos(a.t * 1.15) * come * 0.25,
      a.t * 0.35,
      Math.cos(a.t * 0.7) * 0.03,
    );
    this.ship.visible = go < 1;
    const c = new T.Color();
    for (let i = 0; i < 16; i++) {
      const v = 0.35 + 1.5 * Math.max(0, Math.cos((i / 16) * Math.PI * 4 - a.t * 3.2)) ** 4;
      this.lamps.setColorAt(i, c.set(['#ffb14a', '#7fe6ff', '#ff6b6b', '#a6ff9e'][i % 4]).multiplyScalar(v));
    }
    this.lamps.instanceColor!.needsUpdate = true;
    this.beam.position.set(this.at.x, this.at.y - 1.2 * s, this.at.z);
    this.beam.scale.set(s, Math.max(0.01, this.at.y - 1.2 * s - g), s);
    this.beam.material.uniforms.uK.value = on * (0.35 + 0.25 * a.night) * (0.92 + Math.sin(a.t * 11) * 0.04);
    this.beam.visible = on > 0.01;
    (this.light.material as T.ShaderMaterial).uniforms.uK.value = 0.12 * down * (1 - go) + on * 1.1;
    drape(this.light, this.x, this.z, 9.5 * s, a.ground);
    for (const f of this.folk) f.step(a, s / a.big / M, this.at.y - 1.3 * s);
  }
}
/** One visitor: down the beam, a short walk, a pebble, a salute, and back. */
class Scout extends Walker {
  private lag: number;
  constructor(
    body: Body,
    private i: number,
    x: number,
    z: number,
    a: number,
  ) {
    const g = a + 0.7 + i * 2.1,
      far = 6.5 * M;
    super(
      new Being(body),
      [x + Math.sin(g) * 0.04, z + Math.cos(g) * 0.04, x + Math.sin(g) * far, z + Math.cos(g) * far],
      0.55,
      [[0.999, 400]],
      new Gait([0, 0.5], 0.6),
      0.52,
    );
    this.lag = 19 + i * 2.4;
  }
  private home = 0;
  private roof = 0;
  step(a: Air, k: number, roof: number) {
    const t = a.t - this.lag,
      end = a.stay - 16 - this.i * 1.5;
    this.roof = roof;
    this.home = ramp(end, end + 3, a.t);
    this.group.visible = t > 0 && this.home < 1;
    if (this.group.visible) this.move({ ...a, t: Math.max(0, t - 3), big: Math.min(a.big, 1.6) * Math.min(1, k + 1) });
  }
  protected pose(a: Air, halt: number, _u: number) {
    const p = this.being.puppet.reset(),
      t = a.t,
      ph = this.gait.phase * Math.PI * 2,
      still = halt < 0 ? 0 : 1,
      c = (t * 0.055 + this.i * 0.3) % 1,
      bow = still * hold(c, 0.15, 0.42, 0.08),
      wave = still * hold(c, 0.6, 0.86, 0.05),
      // Down the beam at first, and up again at the end.
      air = Math.max(1 - ramp(0, 3, t + (t <= 0 ? 0 : 3)), this.home);
    p.shift('hip', 0, -0.035 - bow * 0.16, -bow * 0.1);
    p.turn('hip', bow * 0.45)
      .turn('waist', bow * 0.4)
      .turn('chest', bow * 0.3);
    p.turn(
      'head',
      -bow * 0.5 + Math.sin(t * 1.3 + this.i) * 0.08 * still,
      Math.sin(t * 0.7 + this.i * 2) * 0.4 * still * (1 - bow),
    );
    p.solve();
    for (const [i, n] of ['L', 'R'].entries()) {
      const k = i ? -1 : 1,
        g = this.foot(i, k * 0.06, 0, 0.06, a);
      g.y += 0.05;
      p.reach(`leg${n}`, `shin${n}`, `foot${n}`, g, V(k * 0.15, 0, 1));
      const j = p.id(`foot${n}`);
      p.bones[j].quaternion.copy(p.rot[p.id(`shin${n}`)]).invert();
      p.solve(j);
      const w = Math.sin(ph + (i ? Math.PI : 0) + Math.PI) * 0.35 * (1 - still),
        up = i ? wave : 0,
        r = p.rot[p.id('chest')];
      p.aim(`arm${n}`, `fore${n}`, V(k * (0.25 + up * 0.7), -1 + up * 1.1, w + bow * 0.5).applyQuaternion(r), Z);
      p.aim(
        `fore${n}`,
        `hand${n}`,
        V(k * (0.05 + up * Math.sin(t * 7) * 0.45), -1 + up * 2, w + 0.2 + bow * 0.4).applyQuaternion(r),
        Z,
      );
    }
    this.being.veil(1);
    this.being.root.position.y += air * Math.max(0, this.roof - this.at.y);
  }
}
/** Seven blue flames that play at the edge of the water. */
class Wisps implements Haunt {
  readonly group = new T.Group();
  readonly at = V();
  private way: Way;
  private fire: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  private pools = [0, 1, 2, 3, 4, 5, 6].map(() => pool('#4f9dff', 8));
  constructor(
    way: number[],
    private seed: number,
  ) {
    this.way = new Way(way);
    this.fire = new T.InstancedMesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: { uNoise: uni.noise, uTime: uni.time },
        vertexShader: `varying vec2 vP; varying float vS; void main() { vec4 o = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); o.xy += (position.xy + vec2(0.0, 0.35)) * length(instanceMatrix[1].xyz); vP = position.xy; vS = fract(float(gl_InstanceID) * 0.37); gl_Position = projectionMatrix * o; }`,
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vP; varying float vS;
        void main() { vec2 p = vP; float y = p.y * 0.5 + 0.5, n = texture2D(uNoise, vec2(p.x * 0.12 + vS, p.y * 0.12 - uTime * 0.13)).r - 0.5; p.x += n * y * 1.1;
          float w = 0.34 * sqrt(max(0.0, y)) * (1.0 - y) * 1.9, body = smoothstep(w, w * 0.25, abs(p.x)) * smoothstep(0.02, 0.16, y), halo = exp(-dot(vP - vec2(0.0, -0.35), vP - vec2(0.0, -0.35)) * 3.2) * smoothstep(1.0, 0.7, length(vP));
          vec3 c = mix(vec3(0.05, 0.22, 1.0), vec3(0.55, 0.95, 1.0), smoothstep(0.75, 0.2, y)) * body * 1.5 + vec3(1.0) * smoothstep(w * 0.45, 0.0, abs(p.x)) * body * smoothstep(0.6, 0.15, y) + vec3(0.05, 0.2, 0.7) * halo * 0.5;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      7,
    );
    this.fire.frustumCulled = false;
    this.fire.renderOrder = 5;
    this.group.add(this.fire, ...this.pools);
  }
  move(a: Air) {
    const s = M * a.big,
      d = Math.min(this.way.length, LEGENDS.wisps.pace * M * a.t * 3),
      m = new T.Matrix4();
    this.way.at(d, this.at);
    // They gather into a ring, scatter, and gather again.
    const ring = 0.5 + 0.5 * Math.sin(a.t * 0.16 + this.seed);
    for (let i = 0; i < 7; i++) {
      const g = (i / 7) * Math.PI * 2 + a.t * 0.55,
        r = (1.7 + (1 - ring) * (1.5 + h1(i) * 3.5)) * s,
        x = this.at.x + Math.cos(g) * r + Math.sin(a.t * 0.9 + i * 2.1) * 0.45 * s,
        z = this.at.z + Math.sin(g) * r + Math.cos(a.t * 0.77 + i * 1.7) * 0.45 * s,
        y = Math.max(a.sea, a.ground(x, z)),
        v = hold(a.t, i * 0.7, a.stay - i * 0.6, 3) * (0.85 + 0.15 * Math.sin(a.t * 6 + i * 3)),
        k = Math.max(0.001, 0.62 * s * v);
      this.fire.setMatrixAt(
        i,
        m.makeScale(k, k, k).setPosition(x, y + (0.35 + 0.25 * Math.sin(a.t * 1.6 + i * 1.3)) * s, z),
      );
      (this.pools[i].material as T.ShaderMaterial).uniforms.uK.value = v * 0.6;
      drape(this.pools[i], x, z, 1.9 * s, (p, q) => Math.max(a.sea, a.ground(p, q)), 0.015);
    }
    this.at.y = Math.max(a.sea, a.ground(this.at.x, this.at.z));
    this.fire.instanceMatrix.needsUpdate = true;
  }
}

/** Calls one of them. `q`: quality of the picture, 0 to 2. */
export function haunt(k: LegendId, way: number[], seed: number, q: number): Haunt {
  switch (k) {
    case 'yeti':
      return new Ape(YETI, k, way, q, seed);
    case 'bigfoot':
      return new Ape(BIGFOOT, k, way, q, seed);
    case 'stag':
      return new Stag(way, q);
    case 'beast':
      return gevaudan(way, q);
    case 'rider':
      return new Rider(way, q);
    case 'lake':
      return new Lake(way, q);
    case 'kraken':
      return new Kraken(way, q);
    case 'dragon':
      return new Dragon(way[0], way[1], q, seed % 6);
    case 'saucer':
      return new Saucer(way[0], way[1], way[2] ?? 1, q);
    case 'wisps':
      return new Wisps(way, seed % 6);
  }
}
/** Lets go of everything the graphics card holds for it. */
export function dismiss(h: Haunt) {
  h.group.traverse((o) => {
    const m = o as T.Mesh;
    m.geometry?.dispose();
    for (const q of [m.material].flat()) q?.dispose();
  });
  h.group.removeFromParent();
}

// --- Portraits --------------------------------------------------------------------------------------------------------
/** Moment that suits each of them, width of the picture in metres, height of its middle, side it is seen from. */
const POSES: Record<LegendId, [number, number, number, number]> = {
  yeti: [30, 3.6, 1.25, 0.7],
  bigfoot: [21, 3.2, 1.1, 0.9],
  stag: [22, 4, 1.5, 0.95],
  beast: [20, 3.3, 0.8, 0.9],
  rider: [30, 4.4, 1.35, 0.9],
  lake: [40, 13, 1.1, 1.2],
  kraken: [31, 26, 3.2, 0.8],
  dragon: [30, 19, 0, 0.8],
  saucer: [40, 20, 4.8, 0.8],
  wisps: [30, 8, 0.7, 0.8],
};
/** Draws one alone, on nothing: for the album. Returns a picture as an address, or '' if the device refuses. */
export function portrait(k: LegendId, r: T.WebGLRenderer, size = 256, turn = 0, q = 1): string {
  const [t, wide, mid, side] = POSES[k],
    way = k === 'saucer' ? [0, 0, 1, 0] : k === 'dragon' ? [0, 0] : [0, 0, 0, 3, 0, 6, 0, 9, 0, 12, 0, 16],
    h = haunt(k, way, 7, q),
    scene = new T.Scene(),
    sun = new T.DirectionalLight('#fff1dc', 3),
    air: Air = {
      ground: () => 0,
      sea: k === 'lake' || k === 'kraken' ? 0.001 : -1,
      night: 0.6,
      t: 0,
      dt: 0.05,
      stay: 180,
      big: 1,
    };
  for (let u = Math.max(0, t - 4); u < t; u += 0.05) h.move({ ...air, t: u });
  // Light on the grass needs grass: there is none here.
  h.group.traverse((o) => {
    if (o.userData.pool) o.visible = false;
  });
  h.group.updateMatrixWorld(true);
  scene.add(h.group, sun, new T.HemisphereLight('#cfe0ff', '#6d6a5c', 1.6));
  const w = (wide * M) / 2,
    cam = new T.OrthographicCamera(-w, w, w, -w, 0.01, 40),
    c = h.at.clone().setY(h.at.y + mid * M),
    a = side + turn + (k === 'dragon' ? 1 : 0);
  cam.position.set(c.x + Math.sin(a) * 12, c.y + (k === 'dragon' ? 7 : 3.4), c.z + Math.cos(a) * 12);
  cam.lookAt(c);
  sun.position.set(c.x + Math.sin(a - 0.9) * 5, c.y + 6, c.z + Math.cos(a - 0.9) * 5);
  sun.target.position.copy(c);
  scene.add(sun.target);
  const to = new T.WebGLRenderTarget(size, size, { samples: 4, colorSpace: T.SRGBColorSpace }),
    was = r.getRenderTarget(),
    clear = r.getClearColor(new T.Color()),
    alpha = r.getClearAlpha(),
    shadows = r.shadowMap.enabled;
  try {
    r.shadowMap.enabled = false;
    r.setRenderTarget(to);
    r.setClearColor('#000', 0);
    r.clear();
    r.render(scene, cam);
    const px = new Uint8Array(size * size * 4);
    r.readRenderTargetPixels(to, 0, 0, size, size, px);
    const el = document.createElement('canvas');
    el.width = el.height = size;
    const x = el.getContext('2d')!,
      d = x.createImageData(size, size);
    for (let y = 0; y < size; y++)
      for (let i = 0; i < size; i++) {
        const f = ((size - 1 - y) * size + i) * 4,
          o = (y * size + i) * 4;
        // What only shines has no opacity of its own.
        const light = Math.max(px[f], px[f + 1], px[f + 2]);
        for (let c2 = 0; c2 < 3; c2++) d.data[o + c2] = px[f + c2];
        d.data[o + 3] = Math.max(px[f + 3], light);
      }
    x.putImageData(d, 0, 0);
    return el.toDataURL('image/png');
  } catch {
    return '';
  } finally {
    r.setRenderTarget(was);
    r.setClearColor(clear, alpha);
    r.shadowMap.enabled = shadows;
    to.dispose();
    dismiss(h);
  }
}
/** The same, turned to stone or bronze at the size of a statue, feet on the ground. */
export function effigy(k: LegendId): T.Group {
  const [t] = POSES[k],
    way = k === 'saucer' ? [0, 0, 1, 0] : k === 'dragon' ? [0, 0] : [0, 0, 0, 4, 0, 8, 0, 12, 0, 16],
    h = haunt(k, way, 7, 0),
    out = new T.Group(),
    stone = new T.MeshLambertMaterial({ color: '#7d8a7f' });
  for (let u = t - 1; u < t; u += 0.05)
    h.move({ ground: () => 0, sea: -1, night: 0, t: u, dt: 0.05, stay: 180, big: 1 });
  h.group.updateMatrixWorld(true);
  const box = new T.Box3(),
    v = V();
  h.group.traverse((o) => {
    const m = o as T.SkinnedMesh;
    if (!m.isMesh || (m as unknown as T.InstancedMesh).isInstancedMesh || (m.material as T.Material).transparent)
      return;
    for (let p = o as T.Object3D | null; p; p = p.parent) if (!p.visible) return;
    const g = m.geometry.clone(),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      if (m.isSkinnedMesh) m.applyBoneTransform(i, v);
      v.applyMatrix4(m.matrixWorld);
      P.setXYZ(i, v.x, v.y, v.z);
      box.expandByPoint(v);
    }
    for (const n of ['skinIndex', 'skinWeight', 'color', 'glow']) g.deleteAttribute(n);
    g.computeVertexNormals();
    const s = new T.Mesh(g, stone);
    s.castShadow = s.receiveShadow = true;
    out.add(s);
  });
  dismiss(h);
  const c = box.getCenter(V());
  for (const m of out.children) (m as T.Mesh).geometry.translate(-c.x, -box.min.y, -c.z);
  const size = Math.max(box.max.y - box.min.y, (box.max.x - box.min.x) * 0.6, (box.max.z - box.min.z) * 0.6, 0.01);
  out.scale.setScalar(0.25 / size);
  return out;
}
