/**
 * The people of the map with real bodies: the scanned figures of `cast.ts`, by the hundred. Their captured movements are
 * laid out once in a texture per body, one line per picture; the graphics card bends everybody from there, so that a full
 * street costs one draw call per body and next to nothing to the processor.
 *
 * Whoever cannot be drawn this way (too far, too many, file not there yet) keeps the simple figure of the map.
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
  type Look,
  library,
  ready,
} from './cast.ts';
import { against, CUTS, type Dress, HATS, mix, packRgb } from './dress.ts';
import { DYE } from './dye.ts';
import { bodyFor, UNIFORM } from './tint.ts';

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
} as const;
/** Attitudes nobody captured: made from a movement by bending joints. Negative swings a limb forward. */
const BENDS: Record<string, Bend> = {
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

interface Reel {
  /** First line in the texture, number of lines, seconds, centimetres per second. */
  at: number;
  n: number;
  s: number;
  v: number;
}
interface Troupe {
  look: Look;
  mesh: T.InstancedMesh;
  frames: T.InstancedBufferAttribute;
  dress: T.InstancedBufferAttribute;
  reels: Map<string, Reel>;
  map: T.DataTexture;
  n: number;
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
const MOST = 180,
  FADE = 0.22;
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
    todo: [Clip, number, number, Bend | undefined][] = [];
  let lines = 0,
    slice = 7,
    from = performance.now();
  for (const [men, women, thin] of Object.values(DO))
    for (const name of l.woman ? women : men) {
      if (reels.has(name)) continue;
      const [clip, bend] = name.split('+'),
        c = clips()[clip],
        n = Math.max(2, Math.round(c.n / thin));
      reels.set(name, { at: lines, n, s: c.s, v: c.v });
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
      freeze(l, c, (i / n) * c.s, row, bend);
      for (let k = 0; k < row.length; k++) d[(at + i) * W * 4 + k] = T.DataUtils.toHalfFloat(row[k]);
    }
  const map = new T.DataTexture(d, W, lines, T.RGBAFormat, T.HalfFloatType);
  map.needsUpdate = true;
  return { map, reels };
}

export class Crowd {
  private troupes = new Map<string, Troupe | 'wait' | 'none'>();
  private known = new Map<number, { body: string; kind: Kind; woman: boolean; s: Someone }>();
  /** People drawn on this picture and where, for whoever clicks on them: id, x, y, z. */
  private spots: number[] = [];
  private most = 0;
  private count = 0;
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
  /** `most`: people drawn this way at the same time. */
  open(most: number, shadows: boolean) {
    this.most = most;
    if (most) void library();
    for (const t of this.troupes.values()) if (typeof t !== 'string') t.mesh.castShadow = shadows;
    this.shadows = shadows;
  }
  private shadows = true;
  /** How cold it is, from 0 to 1: people dress for it. */
  cold = 0;
  each(f: (id: number, x: number, y: number, z: number) => void) {
    for (let i = 0; i < this.spots.length; i += 4)
      f(this.spots[i], this.spots[i + 1], this.spots[i + 2], this.spots[i + 3]);
  }
  begin(sec: number) {
    this.spots.length = this.count = 0;
    this.dt = Math.min(0.1, Math.max(0.001, sec - this.last));
    this.last = sec;
    this.tick++;
    for (const t of this.troupes.values()) if (typeof t !== 'string') t.n = 0;
  }
  /** Fetches a body, three at a time: nobody waits for it. */
  private hire(id: string) {
    if (this.busy > 2) return;
    this.busy++;
    this.troupes.set(id, 'wait');
    body(id)
      .then(async (l) => {
        const { map, reels } = await reel(l),
          g = l.far.clone(),
          frames = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4),
          dress = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
        frames.setUsage(T.DynamicDrawUsage);
        dress.setUsage(T.DynamicDrawUsage);
        g.setAttribute('aFrame', frames);
        g.setAttribute('aDress', dress);
        const mesh = new T.InstancedMesh(
          g,
          bending(
            new T.MeshStandardMaterial({ map: l.small, roughness: 0.9, side: T.DoubleSide, alphaTest: 0.4 }),
            map,
            true,
            l.tall,
          ),
          MOST,
        );
        mesh.customDepthMaterial = bending(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), map, false);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.castShadow = this.shadows;
        mesh.receiveShadow = true;
        mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
        this.scene.add(mesh);
        this.troupes.set(id, { look: l, mesh, frames, dress, reels, map, n: 0, size: l.rest[1] / 89.5 });
      })
      .catch(() => this.troupes.set(id, 'none'))
      .finally(() => {
        this.busy--;
      });
  }
  /**
   * The body of somebody: the same one for life. Until its file is there they keep the simple figure, which wears the same
   * clothes: a body lent by somebody else would change them twice.
   */
  private cast(key: number, { kind, woman, body }: Dress): { t: Troupe; s: Someone } | null {
    const k = this.known.get(key),
      had = body ?? (k?.kind === kind && k.woman === woman ? k.body : bodyFor(key, kind, woman).id),
      t = this.troupes.get(had);
    if (!t) this.hire(had);
    if (!t || typeof t === 'string') return null;
    if (k?.body === had) return { t, s: k.s };
    // The movement goes on when they change clothes.
    const s: Someone = k?.s ?? {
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
    };
    // Lent for the day: tomorrow they are themselves again.
    if (!body || !k) this.known.set(key, { body: had, kind, woman, s });
    return { t, s };
  }
  /**
   * One person. `act`: what they do when they stand still. `size`: 1 for a grown-up at the scale of the map. `lying`:
   * angle of the body, on a towel. `beat`: speed of the lives on show, 0 on pause. False: use the simple figure.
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
  ): boolean {
    if (!this.ready || this.count >= this.most) return false;
    const c = this.cast(key, dress),
      kind = dress.kind;
    if (!c || c.t.n >= MOST) return false;
    const { t, s } = c,
      jump = Number.isNaN(s.x) || Math.hypot(x - s.x, z - s.z) > 0.5,
      d = jump ? 0 : Math.hypot(x - s.x, z - s.z);
    s.v += (d / this.dt - s.v) * Math.min(1, this.dt * 8);
    if (jump) s.v = 0;
    s.x = x;
    s.z = z;
    s.seen = this.tick;
    // People of the map may be drawn larger than life: their legs are longer too.
    const v = s.v / (TALL * size * t.size),
      want = (lying || act === 'ski' || act === 'board' ? null : going(v)) ?? act,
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
    s.t += this.dt * (r.v ? Math.min(2.2, Math.max(0.5, v / r.v)) : Math.min(1.4, beat));
    s.fade = Math.max(0, s.fade - this.dt / FADE);
    const i = t.n++,
      f = (s.t / r.s) * r.n,
      k = Math.floor(f);
    this.m4.compose(
      this.p.set(x, y, z),
      this.q.setFromEuler(this.e.set(lying, a, 0, 'YXZ')),
      this.s.set(TALL * size * dress.wide, TALL * size * dress.tall, TALL * size * dress.wide),
    );
    t.mesh.setMatrixAt(i, this.m4);
    s.t0 = t;
    s.line = r.at + (k % r.n);
    s.a = a;
    s.y = y;
    s.big = [TALL * size * dress.wide, TALL * size * dress.tall];
    // Two people with the same coat never have quite the same one: the shader keeps skin and hair out of it.
    const warm = against(key, kind, act, this.cold);
    if (s.fade > 0) t.frames.setXYZW(i, r.at + (k % r.n), s.from, s.fade, warm);
    else t.frames.setXYZW(i, r.at + (k % r.n), r.at + ((k + 1) % r.n), f - k, warm);
    // A uniform keeps the colours it was photographed in; everything else is dyed.
    if (UNIFORM.test(kind)) t.dress.setXYZW(i, 0x575757, dress.grey, 7, dress.skin);
    else {
      this.c.setHSL(...dress.low);
      const low = packRgb(this.c.r, this.c.g, this.c.b);
      t.dress.setXYZW(i, low, dress.grey, CUTS.indexOf(dress.cut) + 8 * HATS.indexOf(dress.hat), dress.skin);
    }
    if (UNIFORM.test(kind)) this.c.setScalar(0.34);
    else this.c.setHSL(...dress.top);
    t.mesh.setColorAt(i, this.c);
    this.count++;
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
    for (const t of this.troupes.values()) {
      if (typeof t === 'string') continue;
      t.mesh.count = t.n;
      if (!t.n) continue;
      t.mesh.instanceMatrix.needsUpdate =
        t.frames.needsUpdate =
        t.dress.needsUpdate =
        t.mesh.instanceColor!.needsUpdate =
          true;
    }
    if (this.tick % 600 === 0) for (const [k, { s }] of this.known) if (s.seen < this.tick - 900) this.known.delete(k);
  }
  hide(on: boolean) {
    for (const t of this.troupes.values()) if (typeof t !== 'string') t.mesh.visible = !on;
  }
}
