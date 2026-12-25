/**
 * Soldiers of the map with real bodies, by the hundred: the same scanned people as the residents who walk past them (see
 * crowd.ts), in the uniform of their army and with both hands on their weapon. Their attitudes are struck once by an actor
 * of cast.ts and kept in a texture, weapon included; the graphics card does the rest.
 *
 * From far away and on a modest machine the same body is drawn with fewer triangles, see tools/pack/lods.mjs.
 */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLOTH, FATIGUES, white } from './camo.ts';
import { BONES, body, CM, clips, LODS, type Look, library, model, ready, roster, type Who } from './cast.ts';
import { bending, gradeOf, roomier, SKIN } from './crowd.ts';
import { mix } from './dress.ts';
import { fall, kneel, type Pose, pose, prone } from './poses.ts';
import { TEAMS } from './teams.ts';

type Gun = 'rifle' | 'tube';
/** Movement captured, pictures kept, attitude added to it at a moment from 0 to 1, how far the weapon is raised. */
interface Drill {
  clip: string;
  n: number;
  pose(t: number): Pose;
  aim: number;
  /** Empty hands: the weapon has fallen. */
  bare?: true;
  /** Played by hand, once, instead of going round. */
  once?: true;
}
const up = (lean = 0) => pose({ lean }),
  sill = (lean: number) => pose({ legs: [-1.5, -0.1, -1.5, -0.1], lean });
export const DRILLS = {
  ready: { clip: 'idle', n: 14, pose: () => up(), aim: 0 },
  aim: { clip: 'idle', n: 6, pose: () => up(0.14), aim: 1 },
  walk: { clip: 'walk', n: 24, pose: () => up(), aim: 0 },
  stalk: { clip: 'walk', n: 24, pose: () => up(0.2), aim: 1 },
  run: { clip: 'run', n: 15, pose: () => up(0.18), aim: 0 },
  limp: { clip: 'hurt', n: 26, pose: () => up(0.2), aim: 0 },
  crouch: { clip: 'idle', n: 6, pose: () => kneel(0), aim: 0 },
  kneel: { clip: 'idle', n: 6, pose: () => kneel(1), aim: 1 },
  prone: { clip: 'idle', n: 4, pose: () => prone(0), aim: 1 },
  crawl: { clip: 'idle', n: 16, pose: (t) => prone(t * Math.PI * 2 + 0.001), aim: 1 },
  window: { clip: 'idle', n: 6, pose: () => sill(0.1), aim: 0 },
  loophole: { clip: 'idle', n: 6, pose: () => sill(0.24), aim: 1 },
  forward: { clip: 'idle', n: 12, pose: (t) => fall(t * 0.55, false), aim: 0, bare: true, once: true },
  backward: { clip: 'idle', n: 12, pose: (t) => fall(t * 0.55, true), aim: 0, bare: true, once: true },
} satisfies Record<string, Drill>;
export type Order = keyof typeof DRILLS;
/** What the angles of poses.ts mean, for somebody who moves at `v` centimetres per second. */
export function orderOf(o: Pose, v: number, armed: boolean, hurt = false): Order {
  if (!armed && Math.abs(o.lay) > 0.001) return o.lay > 0 ? 'forward' : 'backward';
  const aims = o.arms[0] > 0.85;
  if (o.lay > 0.7) return v > 10 ? 'crawl' : 'prone';
  if (o.legs[0] < -1.2) return aims ? 'loophole' : 'window';
  if (o.legs[0] > 1.2) return aims ? 'kneel' : 'crouch';
  if (v < 14) return aims ? 'aim' : 'ready';
  if (hurt) return 'limp';
  return v > 200 ? 'run' : aims ? 'stalk' : 'walk';
}

interface Reel {
  at: number;
  n: number;
  s: number;
  v: number;
}
/** One level of detail of a body, and the weapon in its hands. */
interface Part {
  man: T.InstancedMesh;
  gun: T.InstancedMesh;
  frames: T.InstancedBufferAttribute;
  coat: T.InstancedBufferAttribute;
  n: number;
}
interface Rank {
  parts: Part[];
  reels: Record<Order, Reel>;
  size: number;
}
interface Soldier {
  order: Order | '';
  t: number;
  from: number;
  fade: number;
  x: number;
  z: number;
  v: number;
  seen: number;
}
const FIRST = 32,
  FADE = 0.2;
/** Weapons lie on the bone that follows the last one, already at their size. */
const WEAPON = SKIN.replace(
  /mat4 posed\(\)[\s\S]*$/,
  'uniform float uBone; mat4 posed() { return bent(uBone); }',
).replace('attribute vec4 skinIndex, skinWeight, aFrame, aDress;', 'attribute vec4 aFrame, aDress;');

/** The weapon of cast.ts as one mesh. */
function weapon(o: T.Object3D): T.BufferGeometry {
  o.updateMatrixWorld(true);
  const parts: T.BufferGeometry[] = [];
  o.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()) as T.BufferGeometry,
      n = g.attributes.position.count,
      tint = (m.material as T.MeshStandardMaterial).color ?? new T.Color(1, 1, 1),
      was = g.attributes.color,
      col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++)
      col.set(
        was ? [was.getX(i) * tint.r, was.getY(i) * tint.g, was.getZ(i) * tint.b] : [tint.r, tint.g, tint.b],
        i * 3,
      );
    const p = new T.BufferGeometry();
    p.setAttribute('position', g.attributes.position);
    p.setAttribute('normal', g.attributes.normal);
    p.setAttribute('color', new T.BufferAttribute(col, 3));
    parts.push(p.applyMatrix4(m.matrixWorld));
  });
  return mergeGeometries(parts)!;
}
/** Cloth, band and blood on the photographs of a body. */
function uniformed(l: Look, reel: T.Texture) {
  const m = new T.MeshStandardMaterial({ map: l.small, roughness: 0.9, side: T.DoubleSide, alphaTest: 0.4 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uReel = { value: reel };
    s.uniforms.uWhiteArmy = white;
    s.uniforms.uTeams = { value: TEAMS.map((c) => new T.Color(c)) };
    s.uniforms.uCloths = { value: CLOTH.map((c) => new T.Vector3(...c)) };
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${SKIN}\nuniform vec3 uTeams[4], uCloths[4]; varying vec3 vBody, vTeam, vCloth; varying float vBlood;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `mat4 sk = posed(); vec3 objectNormal = mat3(sk) * normal; vBody = position * 0.01;
        int army = int(aDress.x + 0.5); vTeam = uTeams[army]; vCloth = uCloths[army]; vBlood = aDress.y;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = (sk * vec4(position * 0.01, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uWhiteArmy; varying vec3 vBody, vTeam, vCloth; varying float vBlood;',
      )
      .replace(
        '#include <color_fragment>',
        `{ float stain = 0.0; ${FATIGUES({ at: 'vBody', cloth: 'vCloth', team: 'vTeam', blood: 'vBlood' })} }`,
      );
  };
  m.customProgramCacheKey = () => 'ranks';
  return m;
}
function weaponry(reel: T.Texture, lit: boolean): T.Material {
  const m = lit
    ? new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 })
    : new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.uniforms.uReel = { value: reel };
    s.uniforms.uBone = { value: BONES() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WEAPON}`)
      .replace(
        '#include <begin_vertex>',
        `${lit ? '' : 'mat4 sk = posed();'} vec3 transformed = (sk * vec4(position, 1.0)).xyz;`,
      );
    if (lit)
      s.vertexShader = s.vertexShader.replace(
        '#include <beginnormal_vertex>',
        'mat4 sk = posed(); vec3 objectNormal = normalize(mat3(sk) * normal);',
      );
  };
  m.customProgramCacheKey = () => (lit ? 'weapon' : 'weapon-shade');
  return m;
}

/** The weapon stands wherever its owner does: both meshes read the same tables. */
function link(p: Part) {
  p.gun.instanceMatrix = p.man.instanceMatrix;
  for (const k of ['aFrame', 'aDress']) p.gun.geometry.setAttribute(k, p.man.geometry.attributes[k]);
  p.frames = p.man.geometry.attributes.aFrame as T.InstancedBufferAttribute;
  p.coat = p.man.geometry.attributes.aDress as T.InstancedBufferAttribute;
}

export class Ranks {
  private ranks = new Map<string, Rank | 'wait' | 'none'>();
  private known = new Map<string, Soldier>();
  private shadows = true;
  private busy = false;
  private tick = 0;
  private dt = 0;
  private last = 0;
  private m4 = new T.Matrix4();
  private p = new T.Vector3();
  private q = new T.Quaternion();
  private s = new T.Vector3();
  private e = new T.Euler();
  constructor(
    private scene: T.Scene,
    private arms: (k: Gun) => T.Object3D,
  ) {}
  /** `least`: lightest level of detail this machine draws from close by. */
  private least = 0;
  open(rank: number, shadows: boolean) {
    this.least = rank > 1 ? 0 : 1;
    this.shadows = shadows;
    void library();
    for (const r of this.ranks.values())
      if (typeof r !== 'string') for (const p of r.parts) p.man.castShadow = p.gun.castShadow = shadows;
  }
  private grade = 2;
  /** `cell`: points of the screen one cell takes. */
  begin(sec: number, cell: number) {
    this.grade = Math.max(this.least, gradeOf(cell));
    this.dt = Math.min(0.1, Math.max(0.001, sec - this.last));
    this.last = sec;
    this.tick++;
    for (const r of this.ranks.values()) if (typeof r !== 'string') for (const p of r.parts) p.n = 0;
  }
  /** Strikes every attitude of a body, a few milliseconds at a time: the game goes on meanwhile. */
  private async drill(l: Look, gun: Gun) {
    const W = (BONES() + 1) * 3,
      all = Object.entries(DRILLS) as [Order, Drill][],
      row = new Float32Array(W * 4),
      d = new Uint16Array(W * 4 * all.reduce((s, [, q]) => s + q.n, 0)),
      reels = {} as Record<Order, Reel>,
      who = model(l);
    let at = 0,
      from = performance.now();
    for (const [name, q] of all) {
      const c = clips()[q.clip];
      reels[name] = { at, n: q.n, s: name === 'crawl' ? 1.6 : c.s, v: name === 'crawl' ? 55 : c.v };
      for (let i = 0; i < q.n; i++, at++) {
        if (performance.now() - from > 7) {
          await new Promise((r) => setTimeout(r, 0));
          from = performance.now();
        }
        const t = q.once ? i / (q.n - 1) : i / q.n;
        who.strike(q.clip, q.once ? 0 : t * c.s, q.pose(t), q.bare ? null : gun, q.aim, row);
        for (let k = 0; k < row.length; k++) d[at * W * 4 + k] = T.DataUtils.toHalfFloat(row[k]);
      }
    }
    who.dispose();
    const map = new T.DataTexture(d, W, at, T.RGBAFormat, T.HalfFloatType);
    map.needsUpdate = true;
    return { map, reels };
  }
  private hire(id: string, gun: Gun) {
    const key = id + gun;
    if (this.busy || this.ranks.has(key)) return;
    this.busy = true;
    this.ranks.set(key, 'wait');
    body(id)
      .then(async (l) => {
        const { map, reels } = await this.drill(l, gun),
          arm = weapon(this.arms(gun)),
          deep = bending(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), map, false),
          [cloth, steel, dark] = [uniformed(l, map), weaponry(map, true), weaponry(map, false)],
          copies = (g: T.BufferGeometry, m: T.Material, shade: T.Material) => {
            for (const k of ['aFrame', 'aDress'])
              g.setAttribute(
                k,
                new T.InstancedBufferAttribute(new Float32Array(FIRST * 4), 4).setUsage(T.DynamicDrawUsage),
              );
            const q = new T.InstancedMesh(g, m, FIRST);
            q.customDepthMaterial = shade;
            q.count = 0;
            q.frustumCulled = false;
            q.castShadow = this.shadows;
            q.receiveShadow = true;
            this.scene.add(q);
            return q;
          },
          same = (g: T.BufferGeometry, index: T.BufferAttribute | null) => {
            const q = new T.BufferGeometry();
            for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a);
            return q.setIndex(index);
          };
        this.ranks.set(key, {
          parts: [l.far.index!, ...LODS(id)].map((index) => {
            const man = copies(same(l.far, index), cloth, deep),
              held = copies(same(arm, arm.index), steel, dark),
              part = { man, gun: held, n: 0 } as Part;
            link(part);
            return part;
          }),
          ...{ reels, size: l.rest[1] / 89.5 },
        });
      })
      .catch(() => this.ranks.set(key, 'none'))
      .finally(() => {
        this.busy = false;
      });
  }
  /** One soldier. False: the first files are still on their way. */
  put(w: Who, x: number, y: number, z: number, a: number, sc: number, o: Pose, tube: boolean): boolean {
    if (!ready() || !w.team) return false;
    let h = 5;
    for (let i = 0; i < w.key.length; i++) h = (h * 33 + w.key.charCodeAt(i)) >>> 0;
    const l = roster(w.kind),
      gun: Gun = tube ? 'tube' : 'rifle',
      own = l[(mix(h) >>> 3) % l.length];
    this.hire(own, gun);
    let r = this.ranks.get(own + gun);
    // Same uniform on another face, until theirs is there.
    if (!r || typeof r === 'string') r = [...this.ranks.values()].find((k) => typeof k !== 'string');
    if (!r || typeof r === 'string') return false;
    const p = r.parts[this.grade];
    if (p.n >= p.frames.count) {
      for (const m of [p.man, p.gun]) roomier(m, ['aFrame', 'aDress'], p.n * 2);
      link(p);
    }
    let s = this.known.get(w.key);
    if (!s) {
      s = { order: '', t: (h % 1000) / 90, from: 0, fade: 0, x: Number.NaN, z: 0, v: 0, seen: 0 };
      this.known.set(w.key, s);
    }
    const jump = Number.isNaN(s.x) || Math.hypot(x - s.x, z - s.z) > 0.5,
      d = jump ? 0 : Math.hypot(x - s.x, z - s.z);
    s.v = jump ? 0 : s.v + (d / this.dt - s.v) * Math.min(1, this.dt * 8);
    s.x = x;
    s.z = z;
    s.seen = this.tick;
    const v = s.v / (CM * sc * r.size),
      order = orderOf(o, v, !!w.gun, (w.blood ?? 0) > 0.3),
      q = r.reels[order],
      once = 'once' in DRILLS[order],
      line = (k: Reel, t: number) => k.at + (Math.floor((t / k.s) * k.n) % k.n);
    if (s.order !== order) {
      if (s.order && !once) {
        const was = r.reels[s.order];
        s.from = 'once' in DRILLS[s.order] ? was.at + was.n - 1 : line(was, s.t);
        s.fade = 1;
        if (was.v && q.v) s.t = ((s.t / was.s) % 1) * q.s;
      }
      s.order = order;
    }
    s.t += this.dt * (q.v ? Math.min(2.2, Math.max(0.4, v / q.v)) : 1);
    s.fade = Math.max(0, s.fade - this.dt / FADE);
    // A fall is told by the angle of the body; everything else goes round.
    const f = once ? Math.min(1, Math.abs(o.lay) / 1.5) * (q.n - 1) : ((s.t / q.s) * q.n) % q.n,
      k = Math.floor(f),
      next = once ? Math.min(q.n - 1, k + 1) : (k + 1) % q.n,
      i = p.n++;
    if (s.fade > 0 && !once) p.frames.setXYZW(i, q.at + k, s.from, s.fade, 0);
    else p.frames.setXYZW(i, q.at + k, q.at + next, f - k, 0);
    p.coat.setXYZW(i, Math.max(0, TEAMS.indexOf(w.team)), w.blood ?? 0, 0, 0);
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, a, 0)), this.s.setScalar(CM * sc));
    p.man.setMatrixAt(i, this.m4);
    return true;
  }
  end(hidden: boolean) {
    for (const r of this.ranks.values())
      if (typeof r !== 'string')
        for (const p of r.parts) {
          p.man.count = p.gun.count = hidden ? 0 : p.n;
          if (p.n) p.man.instanceMatrix.needsUpdate = p.frames.needsUpdate = p.coat.needsUpdate = true;
        }
    if (this.tick % 600 === 0) for (const [k, s] of this.known) if (s.seen < this.tick - 900) this.known.delete(k);
  }
}
