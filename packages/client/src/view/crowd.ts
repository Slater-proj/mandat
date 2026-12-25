/**
 * The people of the map with real bodies: the scanned figures of `cast.ts`, by the hundred. Their captured movements are
 * laid out once in a texture per body, one line per picture; the graphics card bends everybody from there, so that a full
 * street costs one draw call per body and next to nothing to the processor.
 *
 * There is no other kind of person: across the street, from the roofs or on a modest machine, the same body is drawn with
 * fewer triangles (see tools/pack/lods.mjs), in the same clothes and the same movement.
 */

import * as T from 'three';
import {
  type Bend,
  BONES,
  body,
  type Clip,
  clips,
  freeze,
  HEAD,
  type Kind,
  LODS,
  type Look,
  library,
  ready,
} from './cast.ts';
import { against, CUTS, type Dress, HATS, mix, packRgb } from './dress.ts';
import { DYE } from './dye.ts';
import { BODIES, bodyFor, UNIFORM } from './tint.ts';

/** Cells per centimetre of person: 175 cm next to a car of 4.4 m, see FOLK. */
export const TALL = 0.126 / 175;
/** What people of the map do. Each has a movement for men and one for women; `thin`: one picture kept out of so many. */
const DO = {
  idle: [['idle', 'look'], ['idleF', 'lookF'], 2],
  phone: [['phone'], ['phone'], 3],
  talk: [['talk', 'listen'], ['talkF', 'listen'], 3],
  cheer: [['cheer', 'clap'], ['cheer', 'clap'], 3],
  hear: [['listen', 'idle'], ['listen', 'idleF'], 3],
  speak: [['talk'], ['talkF'], 3],
  boo: [['idle+boo'], ['idleF+boo'], 4],
  play: [['play'], ['play'], 3],
  sit: [['sit'], ['sit2'], 4],
  work: [['work', 'bench'], ['work'], 3],
  note: [['note'], ['note'], 4],
  stroll: [['stroll'], ['stroll'], 1],
  walk: [['walk', 'walk2'], ['walkF'], 1],
  brisk: [['brisk'], ['walkF'], 1],
  run: [['jog'], ['runF'], 1],
  ski: [['idle+ski'], ['idleF+ski'], 4],
  board: [['idle+board'], ['idleF+board'], 4],
  // A throw is two attitudes and the passage from one to the other.
  aim: [['idle+aim'], ['idleF+aim'], 4],
  hurl: [['idle+hurl'], ['idleF+hurl'], 4],
  guard: [['idle+guard'], ['idleF+guard'], 4],
  nurse: [['idle+nurse'], ['idleF+nurse'], 4],
  film: [['idle+film'], ['idleF+film'], 4],
  strum: [['idle+strum'], ['idleF+strum'], 2],
  shoot: [['idle+shoot'], ['idleF+shoot'], 4],
  bowl: [['idle+bowl'], ['idleF+bowl'], 4],
  climb: [['walk+climb'], ['walkF+climb'], 3],
  ride: [['idle+ride'], ['idleF+ride'], 1],
  moto: [['idle+moto'], ['idleF+moto'], 9],
} as const;
/** Those who do not walk, however fast they go. */
const CARRIED = new Set<Deed>(['ski', 'board', 'ride', 'moto']);
// --- On two wheels ----------------------------------------------------------------------------------
/** Thigh, shank, upper arm, forearm down to the grip, back from the hips to the shoulders, in metres, for 1.75 m. */
const [THIGH, SHANK, UPPER, FORE, BACK] = [0.43, 0.43, 0.28, 0.27, 0.48];
/** Angles forward of two bars joined end to end that hang from a joint and reach (`ahead`, `below`). `out`: 1, a knee. */
export function reach(ahead: number, below: number, a: number, b: number, out: 1 | -1): [number, number] {
  const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(ahead, below))),
    at = Math.atan2(ahead, below),
    k = Math.acos((a * a + d * d - b * b) / (2 * a * d)),
    up = at + out * k;
  return [up, Math.atan2(Math.sin(at) * d - Math.sin(up) * a, Math.cos(at) * d - Math.cos(up) * a)];
}
interface Mount {
  /** Metres: hips, middle of the pedals and their reach, hands. Along the machine, then up. */
  hips: [number, number];
  feet: [number, number, number];
  hands: [number, number];
  /** Lean of the back, and how far knees and arms open. */
  lean: number;
  open: [number, number];
}
/** Taken from the models of twowheels.ts, a cell being fourteen metres. The ankle stands above and behind the pedal. */
const MOUNTS = {
  ride: { hips: [-0.23, 0.99], feet: [-0.16, 0.38, 0.09], hands: [0.27, 1.06], lean: 0.44, open: [0.06, 0.1] },
  moto: { hips: [-0.26, 0.98], feet: [-0.13, 0.4, 0], hands: [0.33, 1.12], lean: 0.36, open: [0.3, 0.22] },
} satisfies Record<string, Mount>;
/** Somebody in the saddle; `u`: share of a turn of the pedals. */
export function saddled(q: Mount, u: number): Bend {
  const out: Bend = { Spine: [q.lean], Neck: [-q.lean * 0.7] },
    shoulder = [q.hips[0] + Math.sin(q.lean) * BACK, q.hips[1] + Math.cos(q.lean) * BACK],
    [arm, fore] = reach(q.hands[0] - shoulder[0], shoulder[1] - q.hands[1], UPPER, FORE, -1);
  for (const [s, k] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    // One foot is up when the other is down, and the wheel turns forward.
    const w = u * Math.PI * 2 + (s > 0 ? 0 : Math.PI),
      [thigh, shank] = reach(
        q.feet[0] + Math.sin(w) * q.feet[2] - q.hips[0],
        q.hips[1] - q.feet[1] - Math.cos(w) * q.feet[2],
        THIGH,
        SHANK,
        1,
      );
    out[`${k}_Thigh`] = [-thigh, s * q.open[0]];
    out[`${k}_Calf`] = [thigh - shank];
    out[`${k}_Foot`] = [shank * 0.8];
    // Arms hang from the back, which leans already.
    out[`${k}_UpperArm`] = [-arm - q.lean, s * q.open[1]];
    out[`${k}_Forearm`] = [arm - fore];
  }
  return out;
}
/** Where the ground under the feet of the body goes, seen from the ground under the machine, in cells. */
export const SADDLE = {
  ride: [(MOUNTS.ride.feet[0] + 0.02) / 14, (MOUNTS.ride.feet[1] - 0.09) / 14],
  moto: [(MOUNTS.moto.feet[0] + 0.02) / 14, (MOUNTS.moto.feet[1] - 0.09) / 14],
} as const;
/** One turn of the pedals: pictures, seconds, centimetres per second. */
const TURN = { n: 20, s: 0.9, v: 430 };
/** Attitudes nobody captured: made from a movement by bending joints. Negative swings a limb forward. */
const BENDS: Record<string, Bend | ((u: number) => Bend)> = {
  ride: (u) => saddled(MOUNTS.ride, u),
  moto: () => saddled(MOUNTS.moto, 0),
  ski: {
    Spine: [0.42],
    Neck: [-0.3],
    L_Thigh: [-0.85],
    R_Thigh: [-0.85],
    L_Calf: [1.25],
    R_Calf: [1.25],
    L_Foot: [-0.4],
    R_Foot: [-0.4],
    L_UpperArm: [-0.95, 0.2],
    R_UpperArm: [-0.95, -0.2],
    L_Forearm: [-0.75, -0.25],
    R_Forearm: [-0.75, 0.25],
  },
  // Hands around the mouth, leaning in: whoever wants to be heard from the back row.
  boo: {
    Spine: [0.14],
    Neck: [-0.18],
    L_UpperArm: [-1.15, 0.12],
    R_UpperArm: [-1.15, -0.12],
    L_Forearm: [-1.75, -0.3],
    R_Forearm: [-1.75, 0.3],
  },
  // The arm behind the head, the weight on the back leg.
  aim: {
    Spine: [-0.16, 0.35],
    Neck: [0.05, -0.3],
    R_UpperArm: [-2.7, -0.35],
    R_Forearm: [-1.35, 0],
    L_UpperArm: [-1.2, 0.25],
    L_Forearm: [-0.3, 0],
    L_Thigh: [-0.35],
    R_Thigh: [0.3],
    R_Calf: [0.35],
  },
  hurl: {
    Spine: [0.42, -0.3],
    Neck: [-0.3, 0.2],
    R_UpperArm: [-1.35, 0.1],
    R_Forearm: [-0.15, 0],
    L_UpperArm: [0.5, 0.3],
    L_Forearm: [-0.7, 0],
    L_Thigh: [-0.55],
    L_Calf: [0.5],
    R_Thigh: [0.45],
    R_Calf: [0.3],
  },
  // Knees bent, the shield held in front by the left arm, the right one ready.
  guard: {
    Spine: [0.22],
    Neck: [-0.18],
    L_Thigh: [-0.55, 0.12],
    L_Calf: [0.75],
    R_Thigh: [0.05, -0.12],
    R_Calf: [0.45],
    L_UpperArm: [-0.75, -0.1],
    L_Forearm: [-1.2, -0.35],
    R_UpperArm: [0.15, -0.35],
    R_Forearm: [-1.1, 0],
  },
  // A camera on the right shoulder, the left hand on the lens.
  film: {
    Spine: [0.06],
    Neck: [0.02, 0.1],
    R_UpperArm: [-0.75, -0.25],
    R_Forearm: [-2.05, 0.2],
    L_UpperArm: [-1.15, -0.2],
    L_Forearm: [-1.35, -0.4],
  },
  // A guitar across the body: one hand on the neck, the other on the strings.
  strum: {
    Spine: [0.1],
    Neck: [0.22, 0.15],
    L_UpperArm: [-0.55, 0.35],
    L_Forearm: [-1.25, 0.1],
    R_UpperArm: [0.1, -0.3],
    R_Forearm: [-1.45, 0.45],
    L_Thigh: [-0.12, 0.1],
    R_Thigh: [0.08, -0.1],
  },
  // Both hands on the grip, arms straight, one foot forward.
  shoot: {
    Spine: [0.05],
    Neck: [0.06],
    L_UpperArm: [-1.42, -0.32],
    R_UpperArm: [-1.42, 0.32],
    L_Forearm: [-0.16, 0],
    R_Forearm: [-0.16, 0],
    L_Thigh: [-0.22, 0.08],
    R_Thigh: [0.16, -0.08],
    R_Calf: [0.12],
  },
  // The ball has just gone: low on the front knee, the back leg crossed behind, the arm still pointing down the lane.
  bowl: {
    Spine: [0.62],
    Neck: [-0.5],
    L_Thigh: [-1.05],
    L_Calf: [1.2],
    R_Thigh: [0.55, 0.25],
    R_Calf: [0.4],
    R_UpperArm: [-1.75, 0],
    R_Forearm: [-0.1, 0],
    L_UpperArm: [0.3, 0.8],
    L_Forearm: [-0.2, 0],
  },
  // Both hands above, the feet looking for the next hold.
  climb: {
    Spine: [-0.05],
    Neck: [-0.35],
    L_UpperArm: [-2.6, 0.25],
    R_UpperArm: [-2.3, -0.25],
    L_Forearm: [-0.35, 0],
    R_Forearm: [-0.8, 0],
    L_Thigh: [-0.75, 0.35],
    R_Thigh: [-0.25, -0.3],
    L_Calf: [0.9],
    R_Calf: [0.5],
  },
  // On one knee beside somebody on the ground.
  nurse: {
    Spine: [0.55],
    Neck: [0.15],
    L_Thigh: [-1.45],
    L_Calf: [1.5],
    R_Thigh: [-0.1],
    R_Calf: [1.6],
    L_UpperArm: [-0.9, 0.05],
    R_UpperArm: [-0.9, -0.05],
    L_Forearm: [-0.5],
    R_Forearm: [-0.5],
  },
  board: {
    Spine: [0.3],
    Neck: [-0.2, -0.9],
    L_Thigh: [-0.7, 0.35],
    R_Thigh: [-0.7, -0.35],
    L_Calf: [1.1],
    R_Calf: [1.1],
    L_Foot: [-0.4],
    R_Foot: [-0.4],
    L_UpperArm: [-0.5, 0.9],
    R_UpperArm: [-0.5, -0.9],
    L_Forearm: [-0.5],
    R_Forearm: [-0.5],
  },
};
export type Deed = keyof typeof DO;
/** Pace on the map, in centimetres per second of this body, to the movement that suits it. */
export const going = (v: number): Deed | null =>
  v < 14 ? null : v < 80 ? 'stroll' : v < 190 ? 'walk' : v < 330 ? 'brisk' : 'run';

const BODY = new Map(BODIES.map((b) => [b.id, b]));
interface Reel {
  /** First line in the texture, number of lines, seconds, centimetres per second. */
  at: number;
  n: number;
  s: number;
  v: number;
}
/** One body at one level of detail. */
interface Part {
  mesh: T.InstancedMesh;
  frames: T.InstancedBufferAttribute;
  dress: T.InstancedBufferAttribute;
  n: number;
}
interface Troupe {
  look: Look;
  /** Whole, across the street, from the roofs. */
  parts: Part[];
  reels: Map<string, Reel>;
  map: T.DataTexture;
  size: number;
}
interface Someone {
  id: number;
  deed: string;
  t: number;
  /** Line of the movement being left, and how much of it is left. */
  from: number;
  fade: number;
  x: number;
  z: number;
  v: number;
  seen: number;
  /** Body, line of the movement and scale of the last picture, to know where the head is. */
  t0: Troupe | null;
  line: number;
  a: number;
  y: number;
  big: [number, number];
}
const FIRST = 24,
  FADE = 0.22,
  /** Height on the screen, in points, from which a body deserves its first and second level of detail. */
  TALLEST = [34, 13],
  /** How many of them at the same time, on a modest, a good and a strong machine. The others are drawn lighter. */
  SHARES = [
    [24, 140],
    [140, 700],
    [500, 1600],
  ];
/** Bends a body by its line of the texture of movements. */
export const SKIN = `
attribute vec4 skinIndex, skinWeight, aFrame, aDress; uniform highp sampler2D uReel;
mat4 joint(float b, float f) { ivec2 p = ivec2(int(b + 0.5) * 3, int(f + 0.5)); vec4 x = texelFetch(uReel, p, 0), y = texelFetch(uReel, p + ivec2(1, 0), 0), z = texelFetch(uReel, p + ivec2(2, 0), 0); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
mat4 bent(float b) { mat4 a = joint(b, aFrame.x); return aFrame.z < 0.02 ? a : a * (1.0 - aFrame.z) + joint(b, aFrame.y) * aFrame.z; }
mat4 posed() { mat4 m = bent(skinIndex.x) * skinWeight.x; if (skinWeight.y > 0.0) m += bent(skinIndex.y) * skinWeight.y; if (skinWeight.z > 0.0) m += bent(skinIndex.z) * skinWeight.z; if (skinWeight.w > 0.0) m += bent(skinIndex.w) * skinWeight.w; return m; }`;
export function bending<M extends T.Material>(m: M, reel: T.Texture, lit: boolean, tall = 180): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uReel = { value: reel };
    s.uniforms.uTall = { value: tall };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${SKIN}`)
      .replace(
        '#include <begin_vertex>',
        `${lit ? '' : 'mat4 sk = posed();'} vec3 transformed = (sk * vec4(position * 0.01, 1.0)).xyz;`,
      );
    if (lit) {
      s.vertexShader = s.vertexShader.replace(
        '#include <beginnormal_vertex>',
        'mat4 sk = posed(); vec3 objectNormal = mat3(sk) * normal; vBody = position * 0.01 * 180.0 / uTall; vWear = aFrame.w; vLook = aDress.yzw; vLow = vec3(floor(aDress.x / 65536.0), mod(floor(aDress.x / 256.0), 256.0), mod(aDress.x, 256.0)) / 255.0;',
      );
      s.vertexShader = s.vertexShader.replace(
        '#include <common>',
        '#include <common>\nuniform float uTall; varying vec3 vBody, vLook, vLow; varying float vWear;',
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vBody, vLook, vLow; varying float vWear;
${DYE}`,
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        'diffuseColor.rgb = dyed(diffuseColor.rgb, vBody, vColor.rgb, vLow, vLook, vWear);',
      );
    }
  };
  m.customProgramCacheKey = () => (lit ? 'troupe' : 'troupe-shade');
  return m;
}
/** The movements of one body, bone by bone, one line per picture. */
async function reel(l: Look): Promise<{ map: T.DataTexture; reels: Map<string, Reel> }> {
  const reels = new Map<string, Reel>(),
    todo: [Clip, number, number, (typeof BENDS)[string] | undefined][] = [];
  let lines = 0,
    slice = 7,
    from = performance.now();
  for (const [men, women, thin] of Object.values(DO))
    for (const name of l.woman ? women : men) {
      if (reels.has(name)) continue;
      const [clip, bend] = name.split('+'),
        c = clips()[clip],
        turn = bend === 'ride',
        n = turn ? TURN.n : Math.max(2, Math.round(c.n / thin));
      reels.set(name, { at: lines, n, s: turn ? TURN.s : c.s, v: turn ? TURN.v : c.v });
      todo.push([c, n, lines, BENDS[bend]]);
      lines += n;
    }
  const W = BONES() * 3,
    row = new Float32Array(W * 4),
    d = new Uint16Array(W * 4 * lines);
  for (const [c, n, at, bend] of todo)
    for (let i = 0; i < n; i++) {
      // A few milliseconds at a time: the game goes on meanwhile. Where pictures are slow, the share stays the same:
      // otherwise a modest machine would wait minutes for the first passer-by.
      const t = performance.now();
      if (t - from > slice) {
        await new Promise((r) => setTimeout(r, 0));
        from = performance.now();
        slice = Math.min(400, Math.max(7, (from - t) * 0.2));
      }
      freeze(l, c, (i / n) * c.s, row, typeof bend === 'function' ? bend(i / n) : bend);
      for (let k = 0; k < row.length; k++) d[(at + i) * W * 4 + k] = T.DataUtils.toHalfFloat(row[k]);
    }
  const map = new T.DataTexture(d, W, lines, T.RGBAFormat, T.HalfFloatType);
  map.needsUpdate = true;
  return { map, reels };
}

/**
 * Larger tables for one mesh and its attributes of four numbers per copy, with what they hold already. The vertices are
 * shared with the other levels of detail and stay where they are.
 */
export function roomier(m: T.InstancedMesh, names: readonly string[], n: number): T.InstancedBufferAttribute[] {
  const old = m.geometry,
    g = new T.BufferGeometry(),
    more = (a: T.BufferAttribute | T.InterleavedBufferAttribute, k: number) => {
      const b = new T.InstancedBufferAttribute(new Float32Array(n * k), k);
      b.array.set(a.array);
      b.setUsage(T.DynamicDrawUsage);
      return b;
    },
    out: T.InstancedBufferAttribute[] = [];
  for (const [k, a] of Object.entries(old.attributes)) if (!names.includes(k)) g.setAttribute(k, a);
  g.setIndex(old.index);
  for (const k of names) {
    const a = more(old.attributes[k], 4);
    g.setAttribute(k, a);
    out.push(a);
  }
  // Tells the renderer to forget the tables of the mesh, not the vertices.
  m.dispose();
  m.geometry = g;
  m.instanceMatrix = more(m.instanceMatrix, 16);
  if (m.instanceColor) m.instanceColor = more(m.instanceColor, 3);
  return out;
}
/** Level of detail for a body this many points high on the screen. */
export const gradeOf = (cell: number) => {
  const h = cell * TALL * 175;
  return h > TALLEST[0] ? 0 : h > TALLEST[1] ? 1 : 2;
};

export class Crowd {
  private troupes = new Map<string, Troupe | 'wait' | 'none'>();
  private known = new Map<number, { body: string; kind: Kind; woman: boolean; s: Someone }>();
  /** People drawn on this picture and where, for whoever clicks on them: id, x, y, z. */
  private spots: number[] = [];
  /** Rank of the machine, and how many whole and half bodies were drawn on this picture. */
  private rank = 0;
  private count = [0, 0];
  /** Level of detail this height on the screen asks for. */
  private grade = 2;
  private lit = false;
  private tick = 0;
  private dt = 0;
  private last = 0;
  private busy = 0;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private p = new T.Vector3();
  private s = new T.Vector3();
  private e = new T.Euler();
  private c = new T.Color();
  constructor(private scene: T.Scene) {}
  /** Bodies are there: people can be drawn. */
  get ready() {
    return ready();
  }
  /** `rank`: 0 for a modest machine, 1 for a good one, 2 for a strong one. */
  open(rank: number, shadows: boolean) {
    this.rank = rank;
    this.shadows = shadows;
    void library();
    const lit = rank > 0;
    for (const t of this.troupes.values())
      if (typeof t !== 'string')
        for (const p of t.parts) {
          p.mesh.castShadow = shadows;
          if (lit !== this.lit) {
            (p.mesh.material as T.Material).dispose();
            p.mesh.material = this.cloth(t.look, t.map, lit);
          }
        }
    this.lit = lit;
  }
  /** Modest machines are spared the reflections, not the clothes. */
  private cloth(l: Look, map: T.DataTexture, lit: boolean): T.Material {
    const o = { map: l.small, side: T.DoubleSide, alphaTest: 0.4 };
    return bending(
      lit ? new T.MeshStandardMaterial({ ...o, roughness: 0.9 }) : new T.MeshLambertMaterial(o),
      map,
      true,
      l.tall,
    );
  }
  private shadows = true;
  /** How cold it is, from 0 to 1: people dress for it. */
  cold = 0;
  each(f: (id: number, x: number, y: number, z: number) => void) {
    for (let i = 0; i < this.spots.length; i += 4)
      f(this.spots[i], this.spots[i + 1], this.spots[i + 2], this.spots[i + 3]);
  }
  /** `cell`: points of the screen one cell takes. `eye`: a player on the ground, who sees each one at their distance. */
  begin(sec: number, cell: number, eye: { x: number; z: number } | null = null) {
    this.grade = gradeOf(cell);
    this.eye = eye;
    this.spots.length = this.count[0] = this.count[1] = 0;
    this.dt = Math.min(0.1, Math.max(0.001, sec - this.last));
    this.last = sec;
    this.tick++;
    for (const t of this.troupes.values()) if (typeof t !== 'string') for (const p of t.parts) p.n = 0;
  }
  private eye: { x: number; z: number } | null = null;
  /** Level of detail of somebody standing there, within what the machine can do. */
  private level(x: number, z: number): number {
    let g = this.grade;
    if (this.eye) {
      const d = Math.hypot(x - this.eye.x, z - this.eye.z);
      g = d < 3 ? 0 : d < 9 ? 1 : 2;
    }
    while (g < 2 && this.count[g] >= SHARES[this.rank][g]) g++;
    if (g < 2) this.count[g]++;
    return g;
  }
  /** Room for `n` people of this body: streets fill up, and nobody is left out. */
  private room(p: Part, n: number) {
    [p.frames, p.dress] = roomier(p.mesh, ['aFrame', 'aDress'], n);
  }
  /** Fetches a body, three at a time: nobody waits for it. */
  private hire(id: string) {
    if (this.busy > 2) return;
    this.busy++;
    this.troupes.set(id, 'wait');
    body(id)
      .then(async (l) => {
        const { map, reels } = await reel(l),
          shade = bending(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), map, false),
          parts = [l.far.index!, ...LODS(id)].map((index): Part => {
            const g = new T.BufferGeometry(),
              four = () => new T.InstancedBufferAttribute(new Float32Array(FIRST * 4), 4).setUsage(T.DynamicDrawUsage),
              [frames, dress] = [four(), four()] as T.InstancedBufferAttribute[];
            // The vertices are shared by the three: only the list of triangles differs.
            for (const [k, a] of Object.entries(l.far.attributes)) g.setAttribute(k, a);
            g.setIndex(index);
            g.setAttribute('aFrame', frames);
            g.setAttribute('aDress', dress);
            const mesh = new T.InstancedMesh(g, this.cloth(l, map, this.lit), FIRST);
            mesh.customDepthMaterial = shade;
            mesh.count = 0;
            mesh.visible = !this.hidden;
            mesh.frustumCulled = false;
            mesh.castShadow = this.shadows;
            mesh.receiveShadow = true;
            mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(FIRST * 3), 3);
            this.scene.add(mesh);
            return { mesh, frames, dress, n: 0 };
          });
        this.troupes.set(id, { look: l, parts, reels, map, size: l.rest[1] / 89.5 });
      })
      .catch(() => this.troupes.set(id, 'none'))
      .finally(() => {
        this.busy--;
      });
  }
  /**
   * The body of somebody: the same one for life. During the first seconds, while files arrive, they borrow one of the same
   * trade and wear their own clothes over it.
   */
  private cast(key: number, { kind, woman, body }: Dress): { t: Troupe; s: Someone } | null {
    const k = this.known.get(key),
      had = body ?? (k?.body && k.kind === kind && k.woman === woman ? k.body : bodyFor(key, kind, woman).id),
      t = this.troupes.get(had);
    if (!t) this.hire(had);
    if (!t || typeof t === 'string') {
      const lent = this.stand(kind, woman);
      return lent && { t: lent, s: (k ?? this.know(key, '', kind, woman)).s };
    }
    if (k?.body === had) return { t, s: k.s };
    // Lent for the day: tomorrow they are themselves again.
    return { t, s: body && k ? k.s : this.know(key, had, kind, woman).s };
  }
  /** Notes who wears which body. The movement goes on when they change clothes. */
  private know(key: number, body: string, kind: Kind, woman: boolean) {
    const s: Someone = this.known.get(key)?.s ?? {
        id: key,
        deed: '',
        t: (mix(key) % 1000) / 90,
        from: 0,
        fade: 0,
        x: Number.NaN,
        z: 0,
        v: 0,
        seen: 0,
        t0: null,
        line: 0,
        a: 0,
        y: 0,
        big: [1, 1],
      },
      q = { body, kind, woman, s };
    this.known.set(key, q);
    return q;
  }
  /** A body of the same trade that is already there, or failing that of the same sex. */
  private stand(kind: Kind, woman: boolean): Troupe | null {
    let near: Troupe | null = null;
    for (const [id, t] of this.troupes) {
      if (typeof t === 'string') continue;
      const b = BODY.get(id)!;
      if (b.kind === kind) return t;
      if (b.woman === woman && /man/.test(b.kind)) near = t;
    }
    return near;
  }
  /**
   * One person. `act`: what they do when they stand still. `size`: 1 for a grown-up at the scale of the map. `lying`:
   * angle of the body, on a towel. `beat`: speed of the lives on show, 0 on pause. `roll`: leaning into a bend. False:
   * the first files are still on their way, nobody can be drawn.
   */
  put(
    key: number,
    dress: Dress,
    x: number,
    y: number,
    z: number,
    a: number,
    size: number,
    act: Deed = 'idle',
    lying = 0,
    beat = 1,
    roll = 0,
  ): boolean {
    if (!this.ready) return false;
    const c = this.cast(key, dress),
      kind = dress.kind;
    if (!c) return false;
    const { t, s } = c,
      part = t.parts[this.level(x, z)],
      jump = Number.isNaN(s.x) || Math.hypot(x - s.x, z - s.z) > 0.5,
      d = jump ? 0 : Math.hypot(x - s.x, z - s.z);
    s.v += (d / this.dt - s.v) * Math.min(1, this.dt * 8);
    if (jump) s.v = 0;
    s.x = x;
    s.z = z;
    s.seen = this.tick;
    // People of the map may be drawn larger than life: their legs are longer too.
    const v = s.v / (TALL * size * t.size),
      want = (lying || CARRIED.has(act) ? null : going(v)) ?? act,
      list = DO[want][t.look.woman ? 1 : 0],
      name = list[Math.abs(key) % list.length];
    let r = t.reels.get(name)!;
    const line = (q: Reel) => q.at + (Math.floor((s.t / q.s) * q.n) % q.n);
    if (s.deed !== name) {
      const was = t.reels.get(s.deed);
      if (was) {
        s.from = line(was);
        s.fade = 1;
        // One gait follows another on the same foot.
        if (was.v && r.v) s.t = (((s.t / was.s) % 1) + 1) * r.s;
      }
      s.deed = name;
      r = t.reels.get(name)!;
    }
    // Pedals stop with the wheels.
    const least = act === 'ride' ? 0 : 0.5;
    s.t += this.dt * (r.v ? Math.min(2.2, Math.max(least, v / r.v)) : Math.min(1.4, beat));
    s.fade = Math.max(0, s.fade - this.dt / FADE);
    if (part.n >= part.frames.count) this.room(part, part.n * 2);
    const i = part.n++,
      f = (s.t / r.s) * r.n,
      k = Math.floor(f);
    this.m4.compose(
      this.p.set(x, y, z),
      this.q.setFromEuler(this.e.set(lying, a, roll, 'YXZ')),
      this.s.set(TALL * size * dress.wide, TALL * size * dress.tall, TALL * size * dress.wide),
    );
    part.mesh.setMatrixAt(i, this.m4);
    s.t0 = t;
    s.line = r.at + (k % r.n);
    s.a = a;
    s.y = y;
    s.big = [TALL * size * dress.wide, TALL * size * dress.tall];
    // Two people with the same coat never have quite the same one: the shader keeps skin and hair out of it.
    const warm = against(key, kind, act, this.cold);
    if (s.fade > 0) part.frames.setXYZW(i, r.at + (k % r.n), s.from, s.fade, warm);
    else part.frames.setXYZW(i, r.at + (k % r.n), r.at + ((k + 1) % r.n), f - k, warm);
    // A uniform keeps the colours it was photographed in; everything else is dyed.
    if (UNIFORM.test(kind)) part.dress.setXYZW(i, 0x575757, dress.grey, 7, dress.skin);
    else {
      this.c.setHSL(...dress.low);
      const low = packRgb(this.c.r, this.c.g, this.c.b);
      part.dress.setXYZW(i, low, dress.grey, CUTS.indexOf(dress.cut) + 8 * HATS.indexOf(dress.hat), dress.skin);
    }
    if (UNIFORM.test(kind)) this.c.setScalar(0.34);
    else this.c.setHSL(...dress.top);
    part.mesh.setColorAt(i, this.c);
    if (key > 0) this.spots.push(key, x, y, z);
    return true;
  }
  /** Where the hair of somebody drawn on this picture ends, for a hat: place, and size of the body. */
  crown(key: number): { x: number; y: number; z: number; size: number } | null {
    const s = this.known.get(key)?.s;
    if (!s?.t0 || s.seen !== this.tick) return null;
    const { look, map } = s.t0,
      d = map.image.data as Uint16Array,
      at = (s.line * map.image.width + HEAD() * 3) * 4,
      n = (i: number) => T.DataUtils.fromHalfFloat(d[at + i]),
      // The top of the skull at rest, moved by the bone of the head.
      [, h] = [0, look.tall - 5],
      p = [n(1) * h + n(3), n(5) * h + n(7), n(9) * h + n(11)],
      [w, tall] = s.big,
      [sin, cos] = [Math.sin(s.a), Math.cos(s.a)];
    return {
      x: s.x + (p[0] * cos + p[2] * sin) * w,
      y: s.y + p[1] * tall,
      z: s.z + (p[2] * cos - p[0] * sin) * w,
      size: tall / TALL,
    };
  }
  end() {
    for (const t of this.troupes.values())
      if (typeof t !== 'string')
        for (const p of t.parts) {
          p.mesh.count = p.n;
          if (!p.n) continue;
          for (const a of [p.mesh.instanceMatrix, p.frames, p.dress, p.mesh.instanceColor!]) {
            a.clearUpdateRanges();
            a.addUpdateRange(0, p.n * a.itemSize);
            a.needsUpdate = true;
          }
        }
    if (this.tick % 600 === 0) for (const [k, { s }] of this.known) if (s.seen < this.tick - 900) this.known.delete(k);
  }
  private hidden = false;
  hide(on: boolean) {
    this.hidden = on;
    for (const t of this.troupes.values()) if (typeof t !== 'string') for (const p of t.parts) p.mesh.visible = !on;
  }
}
