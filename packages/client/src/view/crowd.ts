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
  type Kind,
  type Look,
  library,
  ready,
  roster,
} from './cast.ts';
import { CUTS, type Dress, HATS, mix, packRgb } from './dress.ts';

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
/** Winter clothes over the summer ones of the scans: 1 long sleeves and trousers, 2 a hat as well, 3 dressed to ski. */
const wear = (deed: string, cold: number, h: number) =>
  deed === 'ski' || deed === 'board' ? 3 : cold > 0.35 + ((h >>> 5) % 10) / 40 ? (cold > 0.7 && h % 3 ? 2 : 1) : 0;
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
}
/** Whoever wears a uniform wears the same one. */
const UNIFORM = /police|fire|medic|builder|swat|soldier/,
  YOUNG = /girl|boy/;
const MOST = 180,
  FADE = 0.22;
const SKIN = `
attribute vec4 skinIndex, skinWeight, aFrame, aDress; uniform highp sampler2D uReel;
mat4 joint(float b, float f) { ivec2 p = ivec2(int(b + 0.5) * 3, int(f + 0.5)); vec4 x = texelFetch(uReel, p, 0), y = texelFetch(uReel, p + ivec2(1, 0), 0), z = texelFetch(uReel, p + ivec2(2, 0), 0); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
mat4 bent(float b) { mat4 a = joint(b, aFrame.x); return aFrame.z < 0.02 ? a : a * (1.0 - aFrame.z) + joint(b, aFrame.y) * aFrame.z; }
mat4 posed() { mat4 m = bent(skinIndex.x) * skinWeight.x; if (skinWeight.y > 0.0) m += bent(skinIndex.y) * skinWeight.y; if (skinWeight.z > 0.0) m += bent(skinIndex.z) * skinWeight.z; if (skinWeight.w > 0.0) m += bent(skinIndex.w) * skinWeight.w; return m; }`;
function bending<M extends T.Material>(m: M, reel: T.Texture, lit: boolean, tall = 180): M {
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
vec3 dye(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }`,
      );
      // Skin is orange and rather light: whatever is not wears the colour of its owner.
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `{ vec3 k = diffuseColor.rgb; float top = max(k.r, max(k.g, k.b)), warm = (k.r - k.b) / max(top, 0.02), skin = smoothstep(0.32, 0.5, warm) * step(k.b, k.g + 0.01) * smoothstep(0.05, 0.14, top);
        // The body at rest holds its arms at 45 degrees: distance along them, down to the wrists.
        float side = abs(vBody.x), along = side * 0.72 + (150.0 - vBody.y) * 0.69, fold = 0.75 + 0.5 * top, cut = mod(floor(vLook.y + 0.5), 8.0), hat = floor((vLook.y + 0.5) / 8.0);
        bool arm = side > 17.0 && vBody.y > 90.0, hand = arm && along > 63.0, low = vBody.y < 92.0 && !arm, neck = vBody.y > 150.0, front = vBody.z > 1.0;
        vec3 cloth = (low ? vLow : vColor.rgb) * 3.1;
        // Woven in the cloth, faded away where a pixel holds several stripes.
        float fine = fwidth(vBody.y) + fwidth(vBody.x) + fwidth(vBody.z), weave = smoothstep(5.0, 1.5, fine);
        if (!low && !neck && cut == 1.0) cloth *= mix(1.0, 0.42, step(0.5, fract((arm ? along : vBody.y) / 6.5)) * weave);
        if (!low && !neck && cut == 2.0) cloth *= mix(1.0, 0.6, (step(0.6, fract(vBody.y / 7.0)) + step(0.6, fract((vBody.x + vBody.z) / 7.0))) * 0.5 * weave);
        // Hair: turns grey, then white.
        if (vBody.y > 156.0) cloth = mix(vec3(1.35), vec3(0.62) * (0.5 + top) / max(k, vec3(0.03)), vLook.x);
        // Everyday clothes are bleached before they are dyed: a blue coat dyed red would stay blue. Uniforms are not.
        vec3 raw = cut > 6.5 || vBody.y > 156.0 ? k : mix(k, vec3(max(top, 0.1) * 0.86), 0.86);
        diffuseColor.rgb = mix(raw * cloth, k * 1.35 * vLook.z, skin);
        float gear = floor(vWear + 0.001), hue = fract(vWear + 0.001);
        // Work clothes cover what is below them.
        if (cut == 5.0 && (low || (!arm && !neck && vBody.y < 138.0 && side < 13.0))) diffuseColor.rgb = vLow * 1.5 * fold;
        if (cut == 4.0 && front && !arm && side < 14.0 && vBody.y > 56.0 && vBody.y < 132.0) diffuseColor.rgb = mix(vec3(0.75), dye(vLook.z * 37.0) * 0.35, step(0.5, fract(vLook.z * 91.0))) * fold;
        if (cut == 6.0 && !front && vBody.y > 148.0) diffuseColor.rgb = vColor.rgb * fold;
        if (hat > 0.5 && gear < 1.5 && vBody.y > (hat > 1.5 ? 171.0 : 172.5) - smoothstep(2.0, -6.0, vBody.z) * 5.0) diffuseColor.rgb = (hat > 1.5 ? vec3(0.68, 0.52, 0.27) : cut == 5.0 ? vLow * 1.2 : dye(vLook.z * 53.0) * 0.5) * fold;
        if (gear > 0.5) {
          vec3 coat = mix(vec3(0.16), dye(hue) * 0.75, gear > 2.5 ? 0.85 : 0.3) * fold;
          if (gear > 2.5) { if (!neck) diffuseColor.rgb = low ? mix(vec3(0.05, 0.06, 0.08), dye(hue + 0.45) * 0.3, step(0.5, fract(hue * 7.0))) * fold : hand ? vec3(0.03) : coat; }
          else if (!neck && !hand) diffuseColor.rgb = mix(diffuseColor.rgb, low ? vec3(0.07, 0.08, 0.1) : coat, skin);
          // A hat pulled down to the eyebrows, lower at the back.
          if (gear > 1.5 && vBody.y > 172.0 - smoothstep(2.0, -6.0, vBody.z) * 9.0) diffuseColor.rgb = mix(vec3(0.8), dye(fract(hue * 3.7)), 0.8) * 0.7;
        } }`,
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
      // A few milliseconds at a time: the game goes on meanwhile.
      if (performance.now() - from > 7) {
        await new Promise((r) => setTimeout(r, 0));
        from = performance.now();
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
  private known = new Map<number, { body: string; kind: Kind; s: Someone }>();
  /** People drawn on this picture and where, for whoever clicks on them: id, x, y, z. */
  private spots: number[] = [];
  private most = 0;
  private count = 0;
  private tick = 0;
  private dt = 0;
  private last = 0;
  private busy = false;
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
  /** Fetches a body, one at a time: nobody waits for it. */
  private hire(own: string) {
    if (this.busy) return;
    // One body of each sort first: they stand in for all the others until these arrive.
    this.first ??= (['woman', 'man', 'girl', 'boy'] as const).flatMap((k) => roster(k).slice(0, 1));
    const id = this.first.find((f) => !this.troupes.has(f)) ?? own;
    if (this.troupes.has(id)) return;
    this.busy = true;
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
        this.troupes.set(id, { look: l, mesh, frames, dress, reels, n: 0, size: l.rest[1] / 89.5 });
      })
      .catch(() => this.troupes.set(id, 'none'))
      .finally(() => {
        this.busy = false;
      });
  }
  /** The body of somebody: the same one for life. Another of the same trade while the file is on its way. */
  private cast(key: number, { kind, woman }: Dress): { t: Troupe; s: Someone } | null {
    const k = this.known.get(key),
      had = k && this.troupes.get(k.body);
    if (k?.kind === kind && had && typeof had !== 'string') return { t: had, s: k.s };
    const l = roster(kind, woman);
    if (!l.length) return null;
    const h = mix(key),
      own = l[(h >>> 3) % l.length];
    this.hire(own);
    const at = this.troupes.get(own),
      here = at && typeof at !== 'string',
      stand = here ? at : this.standIn(kind, woman, h);
    if (!stand) return null;
    // The movement goes on when the right body takes over.
    const s: Someone = k?.s ?? {
      id: key,
      deed: '',
      t: (h % 1000) / 90,
      from: 0,
      fade: 0,
      x: Number.NaN,
      z: 0,
      v: 0,
      seen: 0,
    };
    this.known.set(key, { body: here ? own : '', kind, s });
    return { t: stand, s };
  }
  /**
   * Somebody in the same clothes, or in clothes that can be dyed the same, while a file is on its way: a body of another
   * making among the others would be noticed far more than a face.
   */
  private standIn(kind: Kind, woman: boolean, h: number): Troupe | null {
    const free: Troupe[] = [],
      best: Troupe[] = [],
      same = new Set(YOUNG.test(kind) ? [...roster('girl'), ...roster('boy')] : roster(kind)),
      dyed = !YOUNG.test(kind);
    for (const [id, t] of this.troupes)
      if (typeof t === 'string') continue;
      else if (same.has(id)) best.push(t);
      else if (dyed && t.look.woman === woman && this.civil(id)) free.push(t);
    // The right uniform on another face, if there is one; else plain clothes for a few seconds.
    return best.length ? best[h % best.length] : free.length ? free[h % free.length] : null;
  }
  private first: string[] | null = null;
  private plain: Set<string> | null = null;
  private civil(id: string) {
    this.plain ??= new Set((['woman', 'man', 'suit'] as const).flatMap((k) => roster(k)));
    return this.plain.has(id);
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
    // Two people with the same coat never have quite the same one: the shader keeps skin and hair out of it.
    const h = mix(key ^ 0x5bd1e995);
    // Whole part: what is worn against the cold. The rest: its colour.
    const warm =
      lying && act === 'idle' ? 0 : wear(want, UNIFORM.test(kind) ? 0 : this.cold, h) + ((h >>> 14) % 97) / 100;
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
