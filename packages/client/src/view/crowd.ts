/**
 * The people of the map with real bodies: the scanned figures of `cast.ts`, by the hundred. Their captured movements are
 * laid out once in a texture per body, one line per picture; the graphics card bends everybody from there, so that a full
 * street costs one draw call per body and next to nothing to the processor.
 *
 * Whoever cannot be drawn this way (too far, too many, file not there yet) keeps the simple figure of the map.
 */
import * as T from 'three';
import { BONES, body, type Clip, clips, freeze, type Kind, type Look, library, ready, roster } from './cast.ts';

/** Cells per centimetre of person: 175 cm next to a car of 4.4 m, see FOLK. */
export const TALL = 0.126 / 175;
/** What people of the map do. Each has a movement for men and one for women; `thin`: one picture kept out of so many. */
const DO = {
  idle: [['idle', 'look'], ['idleF', 'lookF'], 2],
  phone: [['phone'], ['phone'], 3],
  talk: [['talk', 'listen'], ['talkF', 'listen'], 3],
  cheer: [['cheer', 'clap'], ['cheer', 'clap'], 3],
  play: [['play'], ['play'], 3],
  sit: [['sit'], ['sit2'], 4],
  work: [['work', 'bench'], ['work'], 3],
  note: [['note'], ['note'], 4],
  stroll: [['stroll'], ['stroll'], 1],
  walk: [['walk', 'walk2'], ['walkF'], 1],
  brisk: [['brisk'], ['walkF'], 1],
  run: [['jog'], ['runF'], 1],
} as const;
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
/** A number that has nothing in common with its neighbours. */
const mix = (n: number) => {
  let h = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
};
/** Whoever wears a uniform wears the same one. */
const UNIFORM = /police|fire|medic|builder|swat|soldier/;
const MOST = 180,
  FADE = 0.22;
const SKIN = `
attribute vec4 skinIndex, skinWeight, aFrame; uniform highp sampler2D uReel;
mat4 joint(float b, float f) { ivec2 p = ivec2(int(b + 0.5) * 3, int(f + 0.5)); vec4 x = texelFetch(uReel, p, 0), y = texelFetch(uReel, p + ivec2(1, 0), 0), z = texelFetch(uReel, p + ivec2(2, 0), 0); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
mat4 bent(float b) { mat4 a = joint(b, aFrame.x); return aFrame.z < 0.02 ? a : a * (1.0 - aFrame.z) + joint(b, aFrame.y) * aFrame.z; }
mat4 posed() { mat4 m = bent(skinIndex.x) * skinWeight.x; if (skinWeight.y > 0.0) m += bent(skinIndex.y) * skinWeight.y; if (skinWeight.z > 0.0) m += bent(skinIndex.z) * skinWeight.z; if (skinWeight.w > 0.0) m += bent(skinIndex.w) * skinWeight.w; return m; }`;
function bending<M extends T.Material>(m: M, reel: T.Texture, lit: boolean): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uReel = { value: reel };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${SKIN}`)
      .replace(
        '#include <begin_vertex>',
        `${lit ? '' : 'mat4 sk = posed();'} vec3 transformed = (sk * vec4(position * 0.01, 1.0)).xyz;`,
      );
    if (lit) {
      s.vertexShader = s.vertexShader.replace(
        '#include <beginnormal_vertex>',
        'mat4 sk = posed(); vec3 objectNormal = mat3(sk) * normal;',
      );
      // Skin is orange and rather light: whatever is not wears the colour of its owner.
      s.fragmentShader = s.fragmentShader.replace(
        '#include <color_fragment>',
        `{ vec3 k = diffuseColor.rgb; float top = max(k.r, max(k.g, k.b)), warm = (k.r - k.b) / max(top, 0.02), skin = smoothstep(0.32, 0.5, warm) * step(k.b, k.g + 0.01) * smoothstep(0.05, 0.14, top);
        diffuseColor.rgb = k * mix(vColor.rgb * 3.1, vec3(1.35), skin); }`,
      );
    }
  };
  m.customProgramCacheKey = () => (lit ? 'troupe' : 'troupe-shade');
  return m;
}
/** The movements of one body, bone by bone, one line per picture. */
async function reel(l: Look): Promise<{ map: T.DataTexture; reels: Map<string, Reel> }> {
  const reels = new Map<string, Reel>(),
    todo: [Clip, number, number][] = [];
  let lines = 0,
    from = performance.now();
  for (const [men, women, thin] of Object.values(DO))
    for (const name of l.woman ? women : men) {
      if (reels.has(name)) continue;
      const c = clips()[name],
        n = Math.max(2, Math.round(c.n / thin));
      reels.set(name, { at: lines, n, s: c.s, v: c.v });
      todo.push([c, n, lines]);
      lines += n;
    }
  const W = BONES() * 3,
    row = new Float32Array(W * 4),
    d = new Uint16Array(W * 4 * lines);
  for (const [c, n, at] of todo)
    for (let i = 0; i < n; i++) {
      // A few milliseconds at a time: the game goes on meanwhile.
      if (performance.now() - from > 7) {
        await new Promise((r) => setTimeout(r, 0));
        from = performance.now();
      }
      freeze(l, c, (i / n) * c.s, row);
      for (let k = 0; k < row.length; k++) d[(at + i) * W * 4 + k] = T.DataUtils.toHalfFloat(row[k]);
    }
  const map = new T.DataTexture(d, W, lines, T.RGBAFormat, T.HalfFloatType);
  map.needsUpdate = true;
  return { map, reels };
}

export class Crowd {
  private troupes = new Map<string, Troupe | 'wait' | 'none'>();
  private known = new Map<number, { body: string; s: Someone }>();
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
  private hire(id: string) {
    if (this.busy || this.troupes.has(id)) return;
    this.busy = true;
    this.troupes.set(id, 'wait');
    body(id)
      .then(async (l) => {
        const { map, reels } = await reel(l),
          g = l.far.clone(),
          frames = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
        frames.setUsage(T.DynamicDrawUsage);
        g.setAttribute('aFrame', frames);
        const mesh = new T.InstancedMesh(
          g,
          bending(
            new T.MeshStandardMaterial({ map: l.small, roughness: 0.9, side: T.DoubleSide, alphaTest: 0.4 }),
            map,
            true,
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
        this.troupes.set(id, { look: l, mesh, frames, reels, n: 0, size: l.rest[1] / 89.5 });
      })
      .catch(() => this.troupes.set(id, 'none'))
      .finally(() => {
        this.busy = false;
      });
  }
  /** The body of somebody: the same one for life. Another of the same trade while the file is on its way. */
  private cast(key: number, kind: Kind): { t: Troupe; s: Someone } | null {
    const k = this.known.get(key),
      had = k && this.troupes.get(k.body);
    if (k && had && typeof had !== 'string') return { t: had, s: k.s };
    const l = roster(kind);
    if (!l.length) return null;
    const h = mix(key),
      own = l[(h >>> 3) % l.length];
    this.hire(own);
    const at = this.troupes.get(own),
      id = at && typeof at !== 'string' ? own : undefined;
    if (!id) return null;
    const s: Someone = {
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
    this.known.set(key, { body: id, s });
    return { t: at as Troupe, s };
  }
  /**
   * One person. `act`: what they do when they stand still. `size`: 1 for a grown-up at the scale of the map. `lying`:
   * angle of the body, on a towel. `beat`: speed of the lives on show, 0 on pause. False: use the simple figure.
   */
  put(
    key: number,
    kind: Kind,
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
    const c = this.cast(key, kind);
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
      want = (lying ? null : going(v)) ?? act,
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
      this.s.setScalar(TALL * size),
    );
    t.mesh.setMatrixAt(i, this.m4);
    if (s.fade > 0) t.frames.setXYZW(i, r.at + (k % r.n), s.from, s.fade, 0);
    else t.frames.setXYZW(i, r.at + (k % r.n), r.at + ((k + 1) % r.n), f - k, 0);
    // Two people with the same coat never have quite the same one: the shader keeps skin and hair out of it.
    const h = mix(key ^ 0x5bd1e995);
    if (UNIFORM.test(kind)) this.c.setScalar(0.34);
    else this.c.setHSL((h % 360) / 360, h & 512 ? 0.28 : 0.1, 0.5 + ((h >> 10) % 40) / 200);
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
      t.mesh.instanceMatrix.needsUpdate = t.frames.needsUpdate = t.mesh.instanceColor!.needsUpdate = true;
    }
    if (this.tick % 600 === 0) for (const [k, { s }] of this.known) if (s.seen < this.tick - 900) this.known.delete(k);
  }
  hide(on: boolean) {
    for (const t of this.troupes.values()) if (typeof t !== 'string') t.mesh.visible = !on;
  }
}
