/**
 * Real people for whoever stands near the player: scanned bodies, captured movements, and hands that truly reach the
 * rifle or the wheel. The files come from tools/pack (Microsoft Rocketbox, MIT) and are only fetched in hands-on mode.
 *
 * The skeleton is solved here, in the space of the body and in centimetres, then written straight into the bone texture.
 */

import * as T from 'three';
import type { Model } from '../drive/arsenal.ts';
import { BENDS, type Bend, GLIDE, MOVING, SNAP } from './attitudes.ts';
import { CLOTH, FATIGUES, white } from './camo.ts';
import { CUTS, type Dress, HATS } from './dress.ts';
import { DYE } from './dye.ts';
import { GESTURES, type Gestured, posture } from './gestures.ts';
import { astride, MOUNTS } from './mount.ts';
import type { Pose } from './poses.ts';
import { TEAMS } from './teams.ts';
import { bodyFor, UNIFORM } from './tint.ts';
import { LAYOUT } from './weapons.ts';

export type Kind =
  'woman' | 'man' | 'girl' | 'boy' | 'soldier' | 'swat' | 'police' | 'fire' | 'medic' | 'builder' | 'suit';
/** Who is drawn: the same key keeps the same body and the same movement from one picture to the next. */
export interface Who {
  key: string;
  kind: Kind;
  woman?: boolean;
  /** Movement asked for; without it, the pace decides between standing, walking and running. */
  act?: string;
  /** Weapon in the hands. */
  gun?: Model;
  /** The player seen from inside: no head, and hands on these two points of the world. */
  self?: { right: T.Matrix4; left: T.Matrix4; seen?: boolean; feet?: { right: T.Vector3; left: T.Vector3 } } | true;
  /** 0 to 1. */
  blood?: number;
  /** Where the camera is, when it looks through their eyes: the body is hung from it. */
  eye?: T.Vector3;
  /** Direction of the barrel above the horizon. */
  pitch?: number;
  /** Colour of the band on the arm of a soldier. */
  team?: string;
  /** What a resident wears, dyed as it is on the map, and against the cold: see dress.ts. */
  dress?: Dress;
  worn?: number;
}
export interface Clip {
  from: number;
  n: number;
  s: number;
  v: number;
  /** Played once: what is covered (centimetres) or turned (degrees) at each picture. */
  way?: number[];
}
interface Moves {
  fps: number;
  bones: string[];
  parents: number[];
  clips: Record<string, Clip>;
  cast: { id: string; kind: Kind; woman: boolean; tall: number }[];
  quats: Int16Array;
  roots: Int16Array;
}
export interface Look {
  /** The same clothes for the map, where a person is a few dozen pixels tall. */
  small: T.Texture;
  near: T.BufferGeometry;
  far: T.BufferGeometry;
  map: T.Texture;
  bump: T.Texture;
  rest: Float32Array;
  inv: Float32Array;
  tall: number;
  woman: boolean;
}
/** Cells per centimetre of person: fourteen metres to a cell, for the map and for whoever walks in it. */
export const CM = 0.126 / 175;
const BASE = `${import.meta.env?.BASE_URL ?? '/'}real/people/`,
  TYPES = { Int16Array, Int8Array, Uint16Array, Uint8Array, Float32Array },
  mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** Reads a file of tools/pack: header, then the arrays it lists. */
async function unpack(name: string): Promise<Record<string, unknown>> {
  const r = await fetch(BASE + name);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const b = await r.arrayBuffer(),
    n = new DataView(b).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Record<string, unknown> & {
      arrays: Record<string, [keyof typeof TYPES, number, number]>;
    };
  for (const [k, [t, at, l]] of Object.entries(head.arrays)) head[k] = new TYPES[t](b, 4 + n + at, l);
  return head;
}
/**
 * Unpacked away from the game, already upside down as the card wants it. An ordinary picture would be unpacked at the
 * moment it is first drawn: thirty people round the corner, and everything stood still for more than a second.
 */
async function picture(name: string, srgb: boolean): Promise<T.Texture> {
  const r = await fetch(BASE + name);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const q = await createImageBitmap(await r.blob(), {
      imageOrientation: 'flipY',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    }),
    t = new T.Texture(q);
  // Ten megabytes each: once the card has it, nobody needs it here.
  t.onUpdate = () => {
    t.onUpdate = null;
    q.close();
  };
  t.needsUpdate = true;
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.flipY = false;
  t.anisotropy = mobile ? 2 : 8;
  return t;
}
/** A quarter of the picture: enough from above, and sixteen times less memory. */
function reduced(t: T.Texture): T.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d')!.drawImage(t.image as CanvasImageSource, 0, 0, 256, 256);
  const s = new T.CanvasTexture(c);
  s.colorSpace = T.SRGBColorSpace;
  s.flipY = false;
  s.anisotropy = 4;
  return s;
}
async function dress(id: string, tall: number, woman: boolean): Promise<Look> {
  const [d, map, bump] = await Promise.all([
      unpack(`${id}.bin`),
      picture(`${id}.webp`, true),
      picture(`${id}n.webp`, false),
    ]),
    shape = (index: Uint16Array) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(d.pos as Int16Array, 4));
      g.setAttribute('normal', new T.BufferAttribute(d.nor as Int8Array, 4, true));
      g.setAttribute('uv', new T.BufferAttribute(d.uv as Uint16Array, 2, true));
      g.setAttribute('skinIndex', new T.BufferAttribute(d.joint as Uint8Array, 4));
      g.setAttribute('skinWeight', new T.BufferAttribute(d.weight as Uint8Array, 4, true));
      g.setIndex(new T.BufferAttribute(index, 1));
      return g;
    };
  return {
    small: reduced(map),
    near: shape(d.near as Uint16Array),
    far: shape(d.far as Uint16Array),
    map,
    bump,
    rest: d.rest as Float32Array,
    inv: d.inv as Float32Array,
    tall,
    woman,
  };
}
/** Newcomers get ready one after the other, a few pictures apart: each sends its two photographs to the card. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<V>(v: V): Promise<V> {
  const mine = queue.then(() => new Promise<V>((ok) => setTimeout(() => ok(v), 60)));
  queue = mine;
  return mine;
}
/** Clothes of one person, for DYE. `uWorn` below zero: as photographed. */
interface Own {
  uTop: { value: T.Color };
  uLow: { value: T.Color };
  uSelf: { value: T.Vector3 };
  uWorn: { value: number };
}
/** Skin shines a little, cloth does not; blood spreads from the belly of the wounded. */
function flesh(
  l: Look,
  blood: { value: number },
  team: { value: T.Color },
  band: { value: number },
  cloth: { value: T.Vector3 },
  own: Own,
) {
  const m = new T.MeshStandardMaterial({
    map: l.map,
    normalMap: l.bump,
    roughness: 0.85,
    metalness: 0,
    alphaTest: 0.4,
    side: T.DoubleSide,
    envMapIntensity: 0.9,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.uBlood = blood;
    s.uniforms.uTeam = team;
    s.uniforms.uBand = band;
    s.uniforms.uCloth = cloth;
    s.uniforms.uWhiteArmy = white;
    Object.assign(s.uniforms, own);
    s.uniforms.uTall = { value: l.tall };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position * 0.01;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vRest; uniform float uBlood, uBand, uWhiteArmy; uniform vec3 uTeam, uCloth, uTop, uLow, uSelf; uniform float uWorn, uTall;' +
          DYE,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float skin = smoothstep(0.02, 0.12, diffuseColor.r - diffuseColor.b) * step(0.4, vMapUv.x) * step(vMapUv.x, 0.8);
        float stain = 0.0;
        if (uWorn >= 0.0) diffuseColor.rgb = dyed(diffuseColor.rgb, vRest * 180.0 / uTall, uTop, uLow, uSelf, uWorn);
        if (uBand > 0.5 || uBlood > 0.0) { ${FATIGUES({ at: 'vRest', cloth: 'uCloth', team: 'uTeam', blood: 'uBlood', on: 'uBand' })} }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.5, skin), 0.25, stain);',
      );
  };
  m.customProgramCacheKey = () => 'flesh';
  return m;
}
/** The matrices are written by the actor: nothing to read from bones. */
class Bare extends T.Skeleton {
  constructor(n: number) {
    super(Array.from({ length: n }, () => new T.Bone()));
  }
  override update() {}
}
const B = {} as Record<string, number>,
  A = new T.Vector3(),
  C = new T.Vector3(),
  D = new T.Vector3(),
  E = new T.Vector3(),
  F = new T.Vector3(),
  Q = new T.Quaternion(),
  R = new T.Quaternion(),
  X = new T.Vector3(1, 0, 0),
  EU = new T.Euler(),
  M = new T.Matrix4(),
  M2 = new T.Matrix4();
let moves: Moves | null = null,
  under: number[][] = [];
// --- What the crowd of the map shares with the people near the player ---
let asked: Promise<void> | null = null;
/** Fetches the movements, once for everybody. */
export function library(): Promise<void> {
  asked ??= Promise.all([unpack('moves.bin'), unpack('lods.bin')])
    .then(([m, l]) => {
      lighter = l as unknown as typeof lighter;
      moves = m as unknown as Moves;
      moves.bones.forEach((b, i) => {
        B[b.replace('Bip01_', '')] = i;
      });
      under = moves.bones.map((_, b) => {
        const l = [b];
        for (let k = b + 1; k < moves!.bones.length; k++) if (l.includes(moves!.parents[k])) l.push(k);
        return l;
      });
    })
    .catch(() => {
      asked = null;
    });
  return asked;
}
let lighter: { lods: Record<string, [number, number][]>; all: Uint16Array } | null = null;
/** Lists of triangles of a body seen from further and further away: see tools/pack/lods.mjs. */
export const LODS = (id: string): T.BufferAttribute[] =>
  lighter!.lods[id].map(([at, n]) => new T.BufferAttribute(lighter!.all.subarray(at / 2, at / 2 + n), 1));
export const ready = () => !!moves;
export const clips = () => moves!.clips;
export const BONES = () => moves!.bones.length;
export const HEAD = () => B.Head;
const wardrobe = new Map<string, Promise<Look>>();
/** The files of one body, fetched once. */
export function body(id: string): Promise<Look> {
  let l = wardrobe.get(id);
  if (!l) {
    const c = moves!.cast.find((k) => k.id === id)!;
    wardrobe.set(id, (l = dress(c.id, c.tall, c.woman)));
    l.catch(() => wardrobe.delete(id));
  }
  return l;
}
/** Bodies of a trade. */
export function roster(kind: Kind, woman?: boolean): string[] {
  const l = moves!.cast.filter((c) => c.kind === kind),
    // Some trades were only scanned on one side: rather the right clothes than nobody.
    own = woman === undefined ? l : l.filter((c) => c.woman === woman);
  return (own.length ? own : l).map((c) => c.id);
}
/**
 * Matrices of every bone at a moment of a movement, three lines of four numbers each, in centimetres. A `bend` makes
 * another attitude of it; the feet stay where they were, so that whoever bends their knees goes down.
 */
export function freeze(look: Look, c: Clip, t: number, out: Float32Array, bend?: Bend) {
  const m = moves!,
    N = m.bones.length,
    f = Math.min(c.n - 1, Math.floor((t / c.s) * c.n)),
    p = Array.from({ length: N }, () => new T.Vector3()),
    q = Array.from({ length: N }, () => new T.Quaternion()),
    r = look.rest,
    s = m.quats;
  for (let b = 0; b < N; b++) {
    const a = ((c.from + f) * N + b) * 4;
    q[b].set(s[a], s[a + 1], s[a + 2], s[a + 3]).normalize();
  }
  p[0].fromArray(m.roots, (c.from + f) * 3).multiplyScalar(0.01 * (r[1] / 89.5));
  const own = bend && q.map((v) => v.clone()),
    // Where the feet are, on average.
    feet = () => C.addVectors(p[B.L_Foot], p[B.R_Foot]).multiplyScalar(0.5),
    solve = (more?: Bend) => {
      for (let b = 0; b < N; b++) {
        const u = m.parents[b];
        if (b) {
          p[b]
            .set(r[b * 7], r[b * 7 + 1], r[b * 7 + 2])
            .applyQuaternion(q[u])
            .add(p[u]);
          q[b].premultiply(q[u]);
        }
        const [x, y = 0, z = 0] = more?.[m.bones[b].replace('Bip01_', '')] ?? [0];
        if (x || y || z) q[b].premultiply(Q.setFromEuler(EU.set(x, y, z)));
      }
    };
  solve();
  if (own) {
    const at = feet().clone();
    for (let b = 0; b < N; b++) q[b].copy(own[b]);
    solve(bend);
    at.sub(feet());
    for (const v of p) v.add(at);
  }
  for (let b = 0; b < N; b++) {
    M.compose(p[b], q[b], C.set(1, 1, 1)).multiply(M2.fromArray(look.inv, b * 16));
    const e = M.elements;
    for (let k = 0; k < 3; k++) out.set([e[k], e[k + 4], e[k + 8], e[k + 12]], (b * 3 + k) * 4);
  }
}
/** The same table for somebody in the saddle, `u` being the share of a turn of the pedals. */
export function saddle(look: Look, on: keyof typeof MOUNTS, u: number, out: Float32Array) {
  const { p, r } = astride({ parents: moves!.parents, B, rest: look.rest, inv: look.inv }, MOUNTS[on], u);
  write(look, p, r, out);
}
/** Three lines of four numbers for each bone, from their places and headings. */
function write(look: Look, p: T.Vector3[], r: T.Quaternion[], out: Float32Array) {
  for (let b = 0; b < p.length; b++) {
    M.compose(p[b], r[b], C.set(1, 1, 1)).multiply(M2.fromArray(look.inv, b * 16));
    const e = M.elements;
    for (let k = 0; k < 3; k++) out.set([e[k], e[k + 4], e[k + 8], e[k + 12]], (b * 3 + k) * 4);
  }
}
/** The same table for somebody at work with their hands, `u` being the share of the gesture done. */
export function labour(look: Look, act: Gestured, u: number, out: Float32Array) {
  const { p, r } = posture({ parents: moves!.parents, B, rest: look.rest, inv: look.inv }, GESTURES[act].at(u));
  write(look, p, r, out);
}
/** Movements that take the place of the walk: name in the game, clips to draw from. */
export const ACTS: Record<string, string[]> = {
  idle: ['idle', 'idle2', 'look', 'wait'],
  phone: ['phone', 'text'],
  talk: ['talk', 'talk2', 'listen', 'laugh'],
  dance: ['dance'],
  play: ['play', 'dance', 'cheer', 'wave'],
  cheer: ['cheer', 'clap'],
  shout: ['cheer', 'clap', 'wave'],
  hear: ['listen', 'idle', 'wait'],
  speak: ['talk', 'talk2'],
  boo: ['wave', 'talk2'],
  sit: ['sit', 'sit2'],
  work: ['work', 'bench'],
  note: ['note'],
  drink: ['drink'],
};

/**
 * Movements played once, that lead from one state to another. They follow what the body does in the world, a distance or
 * an angle, not the clock. See tools/pack/steps.mjs.
 */
type Once = 'start' | 'stop' | 'left' | 'right';
/** Centimetres left to cover when one comes to a halt, and how fast that is played. */
const SETTLE = 12,
  HALT = 1.35,
  /** Radians turned on the spot before the feet follow, and seconds without turning that end it. */
  PIVOT = 0.35,
  POISED = 0.2;
/** Second of a clip at which this much of its way is done. */
export function reached(c: Clip, done: number): number {
  const w = c.way!;
  let i = 1;
  while (i < c.n - 1 && w[i] < done) i++;
  const k = w[i] > w[i - 1] ? Math.min(1, Math.max(0, (done - w[i - 1]) / (w[i] - w[i - 1]))) : 1;
  return ((i - 1 + k) / (c.n - 1)) * c.s;
}
/** Hips folded further back than this: somebody who leans out of a window. */
const SILLED = -1.2;
export class Actor {
  readonly mesh: T.SkinnedMesh;
  readonly blood = { value: 0 };
  private team = { value: new T.Color() };
  private band = { value: 0 };
  private cloth = { value: new T.Vector3(1, 1, 1) };
  private own: Own = {
    uTop: { value: new T.Color() },
    uLow: { value: new T.Color() },
    uSelf: { value: new T.Vector3() },
    uWorn: { value: -1 },
  };
  private worn?: Dress;
  used = true;
  private skeleton: Bare;
  /** Places and headings of the bones, in the space of the body. */
  private p: T.Vector3[];
  private q: T.Quaternion[];
  private l: T.Quaternion[];
  private clip = '';
  private last = '';
  private t: number;
  private lastT = 0;
  private fade = 1;
  private x = Number.NaN;
  private z = 0;
  private v = 0;
  private gun: T.Object3D | null = null;
  private model: Model | null = null;
  private seed: number;
  constructor(
    readonly look: Look,
    key: string,
    private scene: T.Scene,
  ) {
    const n = moves!.bones.length;
    let h = 7;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    this.seed = h;
    this.t = (h % 1000) / 100;
    this.p = Array.from({ length: n }, () => new T.Vector3());
    this.q = Array.from({ length: n }, () => new T.Quaternion());
    this.l = Array.from({ length: n }, () => new T.Quaternion());
    this.skeleton = new Bare(n);
    this.held = new Float32Array(n * 3);
    this.mesh = new T.SkinnedMesh(look.near, flesh(look, this.blood, this.team, this.band, this.cloth, this.own));
    this.mesh.bindMode = T.DetachedBindMode;
    this.mesh.bind(this.skeleton, new T.Matrix4());
    this.mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 9000, 0), 15000);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
  }
  /** Reads two pictures of a clip and leaves the turn of each bone in `l`, mixed by `w` with what is there. */
  private sample(name: string, t: number, w: number) {
    const m = moves!,
      c = m.clips[name],
      // Played once: it stops on its last picture instead of going back to the first.
      f = c.way ? Math.min(1, Math.max(0, t / c.s)) * (c.n - 1) : ((((t / c.s) % 1) + 1) % 1) * c.n,
      i = Math.floor(f) % c.n,
      j = c.way ? Math.min(c.n - 1, i + 1) : (i + 1) % c.n,
      k = f - Math.floor(f),
      N = m.bones.length,
      s = m.quats,
      r = m.roots;
    for (let b = 0; b < N; b++) {
      const a = ((c.from + i) * N + b) * 4,
        d = ((c.from + j) * N + b) * 4,
        o = s[a] * s[d] + s[a + 1] * s[d + 1] + s[a + 2] * s[d + 2] + s[a + 3] * s[d + 3] < 0 ? -k : k;
      Q.set(
        s[a] * (1 - k) + s[d] * o,
        s[a + 1] * (1 - k) + s[d + 1] * o,
        s[a + 2] * (1 - k) + s[d + 2] * o,
        s[a + 3] * (1 - k) + s[d + 3] * o,
      ).normalize();
      if (w >= 1) this.l[b].copy(Q);
      else this.l[b].slerp(Q, w);
    }
    const a = (c.from + i) * 3,
      d = (c.from + j) * 3;
    A.set(
      r[a] * (1 - k) + r[d] * k,
      r[a + 1] * (1 - k) + r[d + 1] * k,
      r[a + 2] * (1 - k) + r[d + 2] * k,
    ).multiplyScalar(0.01);
    if (w >= 1) this.p[0].copy(A);
    else this.p[0].lerp(A, w);
  }
  /** From the turn of each bone to its place. `held`: with the attitude on top of the movement. */
  private solve(held = false) {
    const m = moves!,
      r = this.look.rest,
      size = r[1] / 89.5,
      own = this.held;
    if (!held) this.p[0].multiplyScalar(size);
    this.q[0].copy(this.l[0]);
    for (let b = 1; b < m.bones.length; b++) {
      const u = m.parents[b];
      this.q[b].multiplyQuaternions(this.q[u], this.l[b]);
      if (held && (own[b * 3] || own[b * 3 + 1] || own[b * 3 + 2]))
        this.q[b].premultiply(Q.setFromEuler(EU.set(own[b * 3], own[b * 3 + 1], own[b * 3 + 2])));
      this.p[b]
        .set(r[b * 7], r[b * 7 + 1], r[b * 7 + 2])
        .applyQuaternion(this.q[u])
        .add(this.p[u]);
    }
  }
  /** How far each joint is into an attitude nobody captured: three turns a bone. */
  private held: Float32Array;
  /**
   * Goes towards an attitude, or back to the plain movement, joint after joint: a throw is one gesture, not two pictures.
   * The feet stay where they were, so that whoever bends their knees goes down. False: nothing is bent.
   */
  private assume(act: string | undefined, dt: number): boolean {
    const m = moves!,
      to = act ? BENDS[act] : undefined,
      k = 1 - Math.exp(-dt * (act && SNAP.has(act) ? 16 : 8)),
      l = this.held;
    let any = false;
    for (let b = 0; b < m.bones.length; b++) {
      const q = to?.[m.bones[b].replace('Bip01_', '')];
      for (let i = 0; i < 3; i++) {
        const j = b * 3 + i,
          v = l[j] + ((q?.[i] ?? 0) - l[j]) * k;
        l[j] = Math.abs(v) < 1e-3 ? 0 : v;
        if (l[j]) any = true;
      }
    }
    if (!any) return false;
    const [L, R] = [this.p[B.L_Foot], this.p[B.R_Foot]],
      at = new T.Vector3().addVectors(L, R).multiplyScalar(0.5);
    this.solve(true);
    at.sub(C.addVectors(L, R).multiplyScalar(0.5));
    for (const p of this.p) p.add(at);
    return true;
  }
  /** Turns a bone and all that hangs from it. */
  private swing(b: number, d: T.Quaternion) {
    for (const k of under[b]) {
      this.q[k].premultiply(d);
      if (k !== b) this.p[k].sub(this.p[b]).applyQuaternion(d).add(this.p[b]);
    }
  }
  /** Points a bone towards `to`, a direction. */
  private point(b: number, child: number, to: T.Vector3) {
    this.swing(b, R.setFromUnitVectors(E.subVectors(this.p[child], this.p[b]).normalize(), F.copy(to).normalize()));
  }
  /** Brings a wrist to a point, the elbow bending towards `pole`. */
  /** `lend`: the shoulder, out of sight, follows a hand that would fall short. */
  private reach(side: 'L' | 'R', to: T.Vector3, pole: T.Vector3, lend = false) {
    const up = B[`${side}_UpperArm`],
      fore = B[`${side}_Forearm`],
      hand = B[`${side}_Hand`],
      a = this.p[up].distanceTo(this.p[fore]),
      b = this.p[fore].distanceTo(this.p[hand]),
      s = this.p[up];
    if (lend) {
      const miss = s.distanceTo(to) - (a + b) * 0.93;
      if (miss > 0) {
        const by = new T.Vector3().subVectors(to, s).setLength(miss);
        for (const n of under[up]) this.p[n].add(by);
      }
    }
    const d = Math.min(a + b - 0.3, Math.max(8, s.distanceTo(to))),
      axis = new T.Vector3().subVectors(to, s).normalize(),
      along = (a * a - b * b + d * d) / (2 * d),
      off = Math.sqrt(Math.max(0, a * a - along * along)),
      side3 = new T.Vector3().copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize(),
      elbow = new T.Vector3().copy(s).addScaledVector(axis, along).addScaledVector(side3, off),
      wrist = new T.Vector3().copy(s).addScaledVector(axis, d);
    this.point(up, fore, elbow.sub(s));
    this.point(fore, hand, wrist.sub(this.p[fore]));
  }
  /** The movement played once at the moment, what is done of it, and seconds since the body last turned. */
  private once: Once | null = null;
  private done = 0;
  private calm = 0;
  /** Heading a moment ago, what was turned on the spot since the feet last moved, height, and slope under the feet. */
  private a = Number.NaN;
  private spun = 0;
  private y = 0;
  private slope = 0;
  /** Which movement leads to the next one, if any. `da`: turned since the last picture, `far`: centimetres covered. */
  private passage(still: boolean, free: boolean, da: number, far: number, dt: number): Once | null {
    const m = moves!,
      name = (k: Once) => (this.look.woman ? `${k}F` : k),
      begin = (k: Once, done = 0): Once | null => {
        this.done = done;
        this.calm = 0;
        return (this.once = m.clips[name(k)]?.way ? k : null);
      };
    if (!free) return (this.once = null);
    const now = this.once;
    if (still) {
      this.spun = Math.abs(da) > 1e-4 ? this.spun + da : this.spun * Math.exp(-dt * 3);
      this.calm = Math.abs(da) > 1e-4 ? 0 : this.calm + dt;
      if (now === 'stop') {
        this.done += dt * HALT;
        if (this.done >= m.clips[name('stop')].s) this.once = null;
      } else if (now === 'left' || now === 'right') {
        this.done += Math.max(0, now === 'left' ? da : -da) * (180 / Math.PI);
        // More than a quarter of a turn: again, from the other foot.
        if (this.done > 88) this.done -= 88;
        if (this.calm > POISED) {
          this.once = null;
          this.spun = 0;
        }
      } else if (now === 'start') this.once = null;
      else if (this.gone > 0.3) {
        // Was on the move a moment ago.
        const c = m.clips[name('stop')];
        begin('stop', c?.way ? reached(c, c.way.at(-1)! - SETTLE) : 0);
      } else if (Math.abs(this.spun) > PIVOT) begin(this.spun > 0 ? 'left' : 'right');
      this.gone = 0;
    } else {
      if (now === 'start') {
        this.done += far;
        if (this.done >= m.clips[name('start')].way!.at(-1)!) this.once = null;
      } else if (now) this.once = null;
      else if (!this.gone) begin('start');
      this.gone += dt;
      this.spun = 0;
    }
    return this.once;
  }
  /** Seconds on the move. */
  private gone = 0;
  /** Where each foot is held on the ground of the world, and how far it is from where the movement puts it. */
  private soles = { L: { on: false, x: 0, z: 0, dx: 0, dz: 0 }, R: { on: false, x: 0, z: 0, dx: 0, dz: 0 } };
  /**
   * A foot that carries the body does not slide: it stays where it landed until it leaves the ground, then catches up
   * with the movement. `x, z, a, sc`: place, heading and size of the body.
   */
  private plant(dt: number, x: number, z: number, a: number, sc: number) {
    const k = CM * sc,
      s = Math.sin(a),
      c = Math.cos(a),
      size = this.look.rest[1] / 89.5,
      // Uphill the foot in front is higher than the one behind, and the hips go down a little to reach both.
      g = this.slope,
      sink = Math.abs(g) * 9 * size;
    if (sink > 0.2) for (const p of this.p) p.y -= sink;
    let low = 1e9;
    for (const side of ['L', 'R'] as const) low = Math.min(low, this.p[B[`${side}_Toe0`]].y);
    for (const side of ['L', 'R'] as const) {
      const f = this.soles[side],
        toe = this.p[B[`${side}_Toe0`]],
        // Where the movement alone would put it.
        X = x + (toe.x * c + toe.z * s) * k,
        Z = z + (toe.z * c - toe.x * s) * k,
        down = toe.y < low + 2.2 * size && toe.y + sink < 6.5 * size;
      if (f.on) {
        f.dx = f.x - X;
        f.dz = f.z - Z;
        if (!down || Math.hypot(f.dx, f.dz) > 15 * size * k) f.on = false;
      } else {
        const rest = Math.exp(-dt * 11);
        f.dx *= rest;
        f.dz *= rest;
        if (down && Math.hypot(f.dx, f.dz) < 4 * size * k) Object.assign(f, { on: true, x: X + f.dx, z: Z + f.dz });
      }
      if (Math.hypot(f.dx, f.dz) < 0.05 * k && sink < 0.2) continue;
      const foot = B[`${side}_Foot`],
        turn = this.q[foot].clone(),
        to = this.p[foot].clone();
      to.x += (f.dx * c - f.dz * s) / k;
      to.z += (f.dx * s + f.dz * c) / k;
      to.y += sink + g * toe.z;
      this.leg(side, to);
      this.swing(foot, turn.multiply(Q.copy(this.q[foot]).invert()));
    }
  }
  /** Brings an ankle to a point; the knee goes forward. */
  private leg(side: 'L' | 'R', to: T.Vector3) {
    const [hip, knee, foot] = ['Thigh', 'Calf', 'Foot'].map((n) => B[`${side}_${n}`]),
      a = this.p[hip].distanceTo(this.p[knee]),
      b = this.p[knee].distanceTo(this.p[foot]),
      s = this.p[hip].clone(),
      axis = new T.Vector3().subVectors(to, s),
      d = Math.min(a + b - 0.5, Math.max(12, axis.length()));
    axis.normalize();
    const along = (a * a - b * b + d * d) / (2 * d),
      off = Math.sqrt(Math.max(0, a * a - along * along)),
      pole = new T.Vector3(side === 'L' ? 0.12 : -0.12, 0.25, 1);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    this.point(hip, knee, pole.multiplyScalar(off).addScaledVector(axis, along));
    this.point(knee, foot, s.addScaledVector(axis, d).sub(this.p[knee]));
  }
  /** On a pedal or a footrest. */
  private tread(side: 'L' | 'R', to: T.Vector3) {
    this.leg(side, to);
    this.point(B[`${side}_Foot`], B[`${side}_Toe0`], C.set(0, -0.35, 0.95));
  }
  /** Turns a hand: where the fingers point, where the thumb is. `curl`: 0 open, 1 closed. */
  private grip(side: 'L' | 'R', fingers: T.Vector3, thumb: T.Vector3, curl: number) {
    const b = B[`${side}_Hand`],
      z = new T.Vector3().copy(thumb).addScaledVector(fingers, -thumb.dot(fingers)).normalize();
    if (side === 'L') z.negate();
    M.makeBasis(fingers, new T.Vector3().crossVectors(z, fingers), z);
    this.swing(b, R.setFromRotationMatrix(M).multiply(Q.copy(this.q[b]).invert()));
    // The fingers close towards the palm.
    const s = side === 'L' ? -1 : -1;
    for (let f = 1; f < 5; f++)
      for (const [j, k] of [
        ['', 0.95],
        ['1', 1.35],
      ] as [string, number][]) {
        const q = B[`${side}_Finger${f}${j}`];
        this.straight(q, b);
        this.swing(q, R.setFromAxisAngle(z.clone(), s * curl * k * (j ? 1.6 : 1)));
      }
  }
  /** Lines a finger up with the hand before it is bent. */
  private straight(q: number, hand: number) {
    this.swing(q, R.copy(this.q[hand]).multiply(Q.copy(this.q[q]).invert()));
  }
  /** Angles of poses.ts on this body: kneeling, lying, falling, being dragged. */
  private bend(o: Pose, armed: boolean) {
    const dir = (a: number, s: number) => C.set(s * 0.06, -Math.cos(a), Math.sin(a));
    for (const [s, i] of [
      ['L', 0],
      ['R', 2],
    ] as ['L' | 'R', number][]) {
      const k = s === 'L' ? 1 : -1;
      this.point(B[`${s}_Thigh`], B[`${s}_Calf`], dir(o.legs[i], k));
      this.point(B[`${s}_Calf`], B[`${s}_Foot`], dir(o.legs[i] + o.legs[i + 1], 0));
      if (o.lay) this.point(B[`${s}_Foot`], B[`${s}_Toe0`], C.set(k * 0.3, -0.8, 0.5));
      if (o.lay < -0.6 && o.arms[i] > 0.8) {
        // Thrown on the back: the arms fall where they may.
        this.point(B[`${s}_UpperArm`], B[`${s}_Forearm`], C.set(k * 0.9, -0.35 + i * 0.3, 0.05));
        this.point(B[`${s}_Forearm`], B[`${s}_Hand`], C.set(k * 0.7, 0.3 - i * 0.4, 0.2));
      } else if (!armed || o.lay < 0) {
        this.point(B[`${s}_UpperArm`], B[`${s}_Forearm`], dir(o.arms[i], k * 4));
        this.point(B[`${s}_Forearm`], B[`${s}_Hand`], dir(o.arms[i] + o.arms[i + 1], k * 2));
      }
    }
    this.lean(o.lean);
    if (o.roll) this.swing(0, Q.setFromAxisAngle(D.set(0, 0, 1), o.roll));
    if (o.lay) {
      this.swing(0, Q.setFromAxisAngle(X, o.lay));
      // Around the middle of the body: nobody jumps forward when they fall.
      const back = 78 * Math.sin(o.lay);
      for (const p of this.p) p.z -= back;
    }
    // Lying on the belly, the head looks ahead.
    if (o.lay > 0.7) this.swing(B.Neck, Q.setFromAxisAngle(X, -0.75));
    // Behind a window sill the legs are folded back and touch nothing: the hips stay where they are.
    if (o.legs[0] < SILLED) {
      const up = this.look.rest[1] - this.p[B.Pelvis].y;
      for (const p of this.p) p.y += up;
    } else this.ground(o.lay ? 9 : 0);
  }
  private lean(a: number) {
    if (Math.abs(a) < 0.02) return;
    for (const b of ['Spine', 'Spine1', 'Spine2']) this.swing(B[b], Q.setFromAxisAngle(X, a / 3));
  }
  /** Puts the lowest joint on the ground, whatever the pose. */
  private ground(thick: number) {
    let low = 1e9;
    for (const [n, r] of [
      ['L_Foot', 8],
      ['R_Foot', 8],
      ['L_Toe0', 2.5],
      ['R_Toe0', 2.5],
      ['L_Calf', 6],
      ['R_Calf', 6],
      ['Pelvis', 11],
      ['Spine2', 11],
      ['Head', 6],
    ] as [string, number][])
      low = Math.min(low, this.p[B[n]].y - Math.max(r, thick * 0.5));
    for (const p of this.p) p.y -= low;
  }
  /** Rifle: at the shoulder when `aim` is 1, across the chest when 0. */
  private carry(kind: Model, aim: number, pitch: number, lay: number, arms: (k: Model) => T.Object3D) {
    if (!this.gun || this.model !== kind) {
      if (this.gun) this.scene.remove(this.gun);
      this.model = kind;
      this.gun = arms(kind);
      this.scene.add(this.gun);
    }
    const s = this.p[B.R_UpperArm],
      head = this.p[B.Head],
      f = new T.Vector3(0.75 * (1 - aim), -0.62 * (1 - aim) + Math.sin(pitch) * aim, 0.45 + 0.55 * aim).normalize(),
      at =
        kind === 'tube'
          ? new T.Vector3(s.x + 3, s.y + 11, s.z + 10)
          : new T.Vector3(
              T.MathUtils.lerp(s.x + 4, head.x - 5, aim),
              T.MathUtils.lerp(s.y - 8, head.y + 8, aim),
              T.MathUtils.lerp(s.z + 20, head.z + (lay ? 14 : 17), aim),
            );
    // Axes of the weapon: z along the barrel, y up.
    const x = new T.Vector3(0, 1, 0).cross(f).normalize(),
      y = new T.Vector3().crossVectors(f, x);
    M.makeBasis(x, y, f).setPosition(at);
    this.hold(M.clone(), kind);
  }
  /** Both hands on a weapon placed in the space of the body. */
  private hold(m: T.Matrix4, kind: Model) {
    const k = 72,
      pt = (x: number, y: number, z: number) => new T.Vector3(x * k, y * k, z * k).applyMatrix4(m),
      f = new T.Vector3().setFromMatrixColumn(m, 2),
      y = new T.Vector3().setFromMatrixColumn(m, 1),
      x = new T.Vector3().setFromMatrixColumn(m, 0);
    if (this.gun) {
      this.gun.visible = true;
      this.gun.userData.m = m.clone().scale(D.setScalar(k));
    }
    const { right, left } = LAYOUT[kind],
      gr = pt(...right.p),
      gl = pt(...left.p);
    this.reach('R', gr, C.copy(y).multiplyScalar(-1).addScaledVector(x, -0.7));
    this.grip(
      'R',
      new T.Vector3().copy(f).multiplyScalar(0.92).addScaledVector(y, -0.25).addScaledVector(x, 0.25).normalize(),
      y,
      0.95,
    );
    this.reach('L', gl, C.copy(y).multiplyScalar(-1).addScaledVector(x, 0.45));
    this.grip(
      'L',
      new T.Vector3().copy(f).multiplyScalar(0.75).addScaledVector(x, -0.55).addScaledVector(y, 0.25).normalize(),
      new T.Vector3().copy(y).multiplyScalar(0.7).addScaledVector(x, 0.7),
      0.8,
    );
  }
  /** One picture. Everything is given in the world of the game. */
  update(
    dt: number,
    w: Who,
    x: number,
    y: number,
    z: number,
    a: number,
    sc: number,
    o: Pose,
    far: boolean,
    arms: (k: Model) => T.Object3D,
  ) {
    const m = moves!,
      jump = Number.isNaN(this.x) || Math.hypot(x - this.x, z - this.z) > 0.4,
      d = jump ? 0 : Math.hypot(x - this.x, z - this.z);
    this.v += (d / Math.max(0.001, dt) - this.v) * Math.min(1, dt * 9);
    // Steps are taken one by one by the feet; the body goes up at an even pace.
    const rise = jump ? 0 : y - this.y,
      even = jump || Math.abs(rise) > 0.05 ? y : this.y + rise * Math.min(1, dt * 12),
      da = jump || Number.isNaN(this.a) ? 0 : Math.atan2(Math.sin(a - this.a), Math.cos(a - this.a));
    if (jump) this.slope = 0;
    else if (d > 1e-5)
      this.slope += (Math.min(0.8, Math.max(-0.8, (even - this.y) / d)) - this.slope) * Math.min(1, dt * 7);
    this.y = y = even;
    this.a = a;
    this.x = x;
    this.z = z;
    // Centimetres per second of this body.
    const v = this.v / CM / sc,
      size = this.look.rest[1] / 89.5,
      woman = this.look.woman,
      glides = !!w.act && GLIDE.has(w.act),
      still = v < 14 * size || glides;
    let want: string;
    if (w.act === 'climb' && still)
      // Hands and feet look for the next hold.
      want = woman ? 'walkF' : 'walk';
    else if (w.act && ACTS[w.act] && still) {
      const l = ACTS[w.act];
      want = l[this.seed % l.length];
      if (woman && want === 'talk') want = 'talkF';
    } else if (still) want = woman ? (this.seed % 3 ? 'idleF' : 'lookF') : ACTS.idle[this.seed % 4];
    else if ((w.blood ?? 0) > 0.3) want = v > 150 * size ? 'limp' : 'hurt';
    else if (v < 88 * size) want = 'stroll';
    else if (v < 185 * size) want = woman ? 'walkF' : v > 135 * size ? 'brisk' : this.seed % 3 ? 'walk' : 'walk2';
    else if (v < 270 * size) want = 'jog';
    else want = v < 430 * size ? (woman ? 'runF' : 'run') : 'sprint';
    const free =
        !jump &&
        !w.self &&
        !w.eye &&
        !w.gun &&
        !(w.act && ACTS[w.act]) &&
        !(w.act && BENDS[w.act] && !MOVING.has(w.act)) &&
        !o.lay,
      once = this.passage(still, free && !((w.blood ?? 0) > 0.3), da, d / CM / sc / size, dt),
      led = this.clip.replace('F', '') === 'start';
    if (once && !(once === 'start' && v > 230 * size)) want = woman ? `${once}F` : once;
    if (want !== this.clip && (this.fade >= 1 || !this.clip || once)) {
      const c = m.clips[this.clip],
        n = m.clips[want];
      this.last = this.clip;
      this.lastT = this.t;
      // One gait follows another on the same foot.
      if (c?.v && n.v) this.t = (this.t / c.s) * n.s;
      // The first step was captured to end where the walk begins.
      else if (led && n.v) this.t = 0;
      this.clip = want;
      this.fade = this.last ? 0 : 1;
    }
    const c = m.clips[this.clip],
      rate = c.v ? Math.min(1.7, Math.max(0.55, v / (c.v * size))) : 0.9 + (this.seed % 20) / 100;
    if (c.way) this.t = once === 'stop' ? this.done : reached(c, once ? this.done : c.way.at(-1)!);
    else this.t += dt * rate;
    if (!m.clips[this.last]?.way) this.lastT += dt * rate;
    this.fade = Math.min(1, this.fade + dt * 4.5);
    if (this.fade < 1) {
      this.sample(this.last, this.lastT, 1);
      this.sample(this.clip, this.t, this.fade * this.fade * (3 - 2 * this.fade));
    } else this.sample(this.clip, this.t, 1);
    this.solve();
    const held = this.assume(still || MOVING.has(w.act ?? '') ? w.act : undefined, jump ? 9 : dt),
      armed = !!w.gun && o.lay >= 0,
      posed = Math.abs(o.lay) > 0.02 || o.legs[0] > 1.2 || o.legs[0] < SILLED;
    if (this.gun) this.gun.visible = false;
    if (jump || posed || (held && still) || w.eye) this.soles.L.on = this.soles.R.on = false;
    else this.plant(dt, x, z, a, sc);
    if (posed) this.bend(o, armed);
    else if (o.lean > 0.3 || armed) this.lean(o.lean > 0.3 ? o.lean : 0.1);
    this.mesh.matrix.compose(A.set(x, y, z), Q.setFromAxisAngle(D.set(0, 1, 0), a), this.build(w, CM * sc * 0.01));
    if (w.eye && !o.lay) {
      const n = A.copy(this.p[B.Neck]).multiplyScalar(100).applyMatrix4(this.mesh.matrix),
        e = this.mesh.matrix.elements;
      e[12] += w.eye.x - Math.sin(a) * 16 * CM - n.x;
      e[13] += w.eye.y - 15 * CM - n.y;
      e[14] += w.eye.z - Math.cos(a) * 16 * CM - n.z;
    }
    if (w.self && w.self !== true) {
      // Hands of the player: the points come from the world, where the weapon or the wheel is drawn.
      M2.copy(this.mesh.matrix)
        .multiply(M.makeScale(100, 100, 100))
        .invert();
      const at = (k: T.Matrix4) => new T.Matrix4().multiplyMatrices(M2, k);
      this.mine(at(w.self.right), at(w.self.left));
      if (w.self.feet) {
        this.tread('R', w.self.feet.right.clone().applyMatrix4(M2));
        this.tread('L', w.self.feet.left.clone().applyMatrix4(M2));
      }
    } else if (armed) this.carry(w.gun!, Math.min(1, Math.max(0, o.arms[0] - 0.35)), w.pitch ?? 0, o.lay, arms);
    this.blood.value = w.blood ?? 0;
    this.band.value = w.team ? 1 : 0;
    if (w.team) {
      this.team.value.set(w.team);
      this.cloth.value.set(...CLOTH[Math.max(0, TEAMS.indexOf(w.team))]);
    }
    this.wear(w);
    this.write(!!w.self && !(w.self !== true && w.self.seen));
    this.mesh.geometry = far ? this.look.far : this.look.near;
    if (this.gun?.visible) {
      const g = this.gun;
      g.matrixAutoUpdate = false;
      g.matrix
        .copy(this.mesh.matrix)
        .multiply(M.makeScale(100, 100, 100))
        .multiply(g.userData.m as T.Matrix4);
      g.matrixWorldNeedsUpdate = true;
    }
    this.mesh.matrixWorldNeedsUpdate = true;
    this.mesh.visible = true;
  }
  /**
   * One attitude for the soldiers of the map (see ranks.ts), written as three lines per bone, then three for the weapon.
   * `aim`: 0 across the chest, 1 at the shoulder; the weapon is not drawn when `gun` is null.
   */
  strike(name: string, t: number, o: Pose, gun: Model | null, aim: number, out: Float32Array) {
    this.sample(name, t, 1);
    this.solve();
    if (Math.abs(o.lay) > 0.02 || o.legs[0] > 1.2 || o.legs[0] < SILLED) this.bend(o, !!gun && o.lay >= 0);
    else this.lean(Math.max(0.1, o.lean));
    if (gun) this.carry(gun, aim, 0, o.lay, () => new T.Object3D());
    const N = this.p.length,
      line = (b: number, m: T.Matrix4) => {
        const e = m.elements;
        for (let k = 0; k < 3; k++) out.set([e[k], e[k + 4], e[k + 8], e[k + 12]], (b * 3 + k) * 4);
      };
    for (let b = 0; b < N; b++)
      line(b, M.compose(this.p[b], this.q[b], C.set(1, 1, 1)).multiply(M2.fromArray(this.look.inv, b * 16)));
    line(N, gun ? (this.gun!.userData.m as T.Matrix4) : M.makeScale(0, 0, 0));
  }
  /** Height and build of a resident; hands on a wheel or a weapon belong to an ordinary body. */
  private build({ dress: d, self }: Who, k: number) {
    return d && !self ? C.set(k * d.wide, k * d.tall, k * d.wide) : C.setScalar(k);
  }
  /** The same clothes as on the map. */
  private wear({ dress: d, worn = 0 }: Who) {
    const { uTop, uLow, uSelf, uWorn } = this.own;
    uWorn.value = d ? worn : -1;
    if (!d || d === this.worn) return;
    this.worn = d;
    if (UNIFORM.test(d.kind)) {
      uTop.value.setScalar(0.34);
      uLow.value.setScalar(0.34);
      uSelf.value.set(d.grey, 7, d.skin);
    } else {
      uTop.value.setHSL(...d.top);
      uLow.value.setHSL(...d.low);
      uSelf.value.set(d.grey, CUTS.indexOf(d.cut) + 8 * HATS.indexOf(d.hat), d.skin);
    }
  }
  /** Column 0: thumb side, column 1: away from the palm, column 2: fingers. */
  private mine(r: T.Matrix4, l: T.Matrix4) {
    for (const [s, m] of [
      ['R', r],
      ['L', l],
    ] as ['L' | 'R', T.Matrix4][]) {
      const to = new T.Vector3().setFromMatrixPosition(m),
        thumb = new T.Vector3().setFromMatrixColumn(m, 0).normalize(),
        f = new T.Vector3().setFromMatrixColumn(m, 2).normalize();
      this.reach(s, to, C.set(s === 'R' ? -0.6 : 0.6, -1, -0.1), true);
      this.grip(s, f, thumb, 0.9);
    }
  }
  private write(headless: boolean) {
    const out = this.skeleton.boneMatrices!,
      I = this.look.inv;
    for (let b = 0; b < this.p.length; b++) {
      M.compose(this.p[b], this.q[b], C.set(1, 1, 1)).multiply(M2.fromArray(I, b * 16));
      // The eye is where the head was.
      if (headless && (b === B.Head || b === B.Neck))
        M.makeScale(0, 0, 0).setPosition(this.p[B.Neck].x, this.p[B.Neck].y - 6, this.p[B.Neck].z - 4);
      const e = M.elements;
      // Vertices are in hundredths of a centimetre.
      e[12] *= 100;
      e[13] *= 100;
      e[14] *= 100;
      M.toArray(out, b * 16);
    }
    if (!this.skeleton.boneTexture) this.skeleton.computeBoneTexture();
    this.skeleton.boneTexture!.needsUpdate = true;
  }
  dispose() {
    this.scene.remove(this.mesh);
    if (this.gun) this.scene.remove(this.gun);
    (this.mesh.material as T.Material).dispose();
    this.skeleton.dispose();
  }
}

/** Somebody who only poses: the attitudes of the soldiers of the map are taken from them, off stage. */
export const model = (l: Look): Pick<Actor, 'strike' | 'dispose'> => new Actor(l, 'model', new T.Scene());

interface Call {
  w: Who;
  x: number;
  y: number;
  z: number;
  a: number;
  sc: number;
  o: Pose;
  d: number;
  l: Look;
}
/**
 * How far the detailed bodies go next. `far`: distance of everyone who has one now. Too many: as far as the last one
 * there is room for. It only grows again once several places are free: growing as soon as it fits, the one at the edge
 * changed bodies in every picture.
 */
export function span(radius: number, far: readonly number[], limit: number, reach: number, dt: number): number {
  if (far.length > limit) return Math.min(reach, Math.max(0.6, [...far].sort((p, q) => p - q)[limit - 1]));
  if (far.length > limit - Math.max(1, Math.ceil(limit * 0.15))) return Math.min(reach, radius);
  return Math.min(reach, radius * (1 + dt * 0.4));
}
/** Whoever has a detailed body keeps it a little further: no change of mind on the line. */
export const KEEP = 1.06;
export class Cast {
  private looks = new Map<string, Look | 'wait' | 'none'>();
  private actors = new Map<string, Actor>();
  private calls = new Map<string, Call>();
  private last = 0;
  /** How far there is a body for everyone: shrinks when the street is crowded. */
  private radius = 5;
  /** Its largest value. */
  reach = 5;
  /** People drawn this way at the same time. */
  limit = 0;
  constructor(
    private scene: T.Scene,
    private arms: (k: Model) => T.Object3D,
  ) {}
  /** Fetches the movements, once. Without them everything stays drawn the simple way. */
  open(limit: number) {
    this.limit = limit;
    if (limit) void library();
  }
  get ready() {
    return this.limit > 0 && !!moves;
  }
  /** False when there is no body for this one: the caller draws them the simple way. */
  put(w: Who, x: number, y: number, z: number, a: number, sc: number, o: Pose, d: number): boolean {
    if (
      !this.ready ||
      (!w.self && (d > this.radius * (this.actors.has(w.key) ? KEEP : 1) || this.calls.size > this.limit * 1.5))
    )
      return false;
    const l = this.actors.get(w.key)?.look ?? this.wear(w);
    if (l) this.calls.set(w.key, { w, x, y, z, a, sc, o, d: w.self ? -1 : d, l });
    return !!l;
  }
  private wear(w: Who): Look | null {
    const l = roster(w.kind, w.woman);
    let h = 5;
    for (let i = 0; i < w.key.length; i++) h = (h * 33 + w.key.charCodeAt(i)) >>> 0;
    // A resident has the same body here and on the map.
    const id = /^[pd]-?\d+$/.test(w.key) ? bodyFor(+w.key.slice(1), w.kind, !!w.woman).id : l[(h >>> 3) % l.length],
      k = this.looks.get(id);
    if (k && typeof k !== 'string') return k;
    if (!k) {
      this.looks.set(id, 'wait');
      body(id)
        .then(inTurn)
        .then((v) => this.looks.set(id, v))
        .catch(() => this.looks.set(id, 'none'));
    }
    // Residents are drawn with the crowd in their own clothes meanwhile; the others borrow a body of the same trade.
    if (w.dress) return null;
    for (const o of l) {
      const q = this.looks.get(o);
      if (q && typeof q !== 'string') return q;
    }
    return null;
  }
  /** Moves everybody, once per picture. */
  flush(sec: number) {
    const dt = Math.min(0.1, Math.max(0.001, sec - this.last));
    this.last = sec;
    for (const a of this.actors.values()) a.used = false;
    const far = [...this.calls.values()].map((c) => c.d);
    this.radius = span(this.radius, far, this.limit, this.reach, dt);
    for (const c of this.calls.values()) {
      let a = this.actors.get(c.w.key);
      if (!a) this.actors.set(c.w.key, (a = new Actor(c.l, c.w.key, this.scene)));
      a.used = true;
      a.update(dt, c.w, c.x, c.y, c.z, c.a, c.sc, c.o, c.d > 2.6, this.arms);
    }
    this.calls.clear();
    for (const [k, a] of this.actors)
      if (!a.used) {
        a.dispose();
        this.actors.delete(k);
      }
  }
}
