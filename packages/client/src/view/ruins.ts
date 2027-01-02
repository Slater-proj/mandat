/** Buildings that fall, and the rubble they leave until somebody clears it. */

import type { BType, BuildingDTO, RuinDTO } from '@mandat/shared';
import * as T from 'three';
import { S, sky } from '../state.ts';
import { construct, Raw } from './build.ts';
import { breaking, type Crumbling, settled, shatter, type Way } from './crumble.ts';
import type { Dust } from './dust.ts';
import { BRAMBLE, FERN, GRASS, HAZEL, HERBS, herbTint } from './flora.ts';
import { Kit, model } from './models.ts';
import type { Shape } from './openings.ts';
import { swap } from './real.ts';

interface Fall {
  mesh: T.Mesh;
  u: Crumbling;
  way: Way;
  t: number;
  /** When everything is on the ground, and when nothing is left. */
  rest: number;
  end: number;
  h: number;
  n: number;
  x: number;
  y: number;
  z: number;
  /** Side that goes first, on the map. */
  dir: [number, number];
  tint: [number, number, number];
  /** Last moment dust was thrown. */
  dusted: number;
  shook: boolean;
}
interface Place {
  yBase(x: number, y: number, n: number): number;
  yAt(x: number, z: number): number;
  facing(b: BuildingDTO): number;
  /** A building as it is drawn at this moment, and how to take it out of the picture. */
  carved(id: number): Shape | null;
  hide(id: number): void;
  /** Set while the photographed materials are in use. */
  scenery: unknown;
}
const WALLS = ['#b9a892', '#a8664a', '#c9c4b6', '#8f8a80', '#d8c7a4', '#9aa1a3'],
  hash = (n: number) => {
    const x = Math.sin(n * 91.7) * 43758.5453;
    return x - Math.floor(x);
  },
  zoned = (b: { type: string; n: number }) =>
    b.n < 2 && (b.type === 'res' || b.type === 'com' || b.type === 'off' || b.type === 'ind');
/** What is left: a scorched slab, stumps of walls, tilted beams, broken stones. */
function rubble(k: Kit, q: RuinDTO, y: number) {
  const L = q.n / 2,
    X = q.x + L,
    Z = q.y + L,
    c = WALLS[q.g % WALLS.length],
    r = (a: number, b: number) => a + k.rnd() * (b - a),
    chunk = (x: number, h: number, z: number, w: number, d: number, l: number, col: string) => {
      const g = new T.BoxGeometry(w, d, l);
      g.rotateX(r(-0.7, 0.7));
      g.rotateY(r(0, 3.1));
      g.rotateZ(r(-0.6, 0.6));
      g.translate(X + x, y + h, Z + z);
      k.add(g, col);
    };
  k.box(X, y - 0.6, Z, q.n - 0.1, 0.62, q.n - 0.1, '#7d7468').box(
    X,
    y + 0.016,
    Z,
    q.n * 0.72,
    0.012,
    q.n * 0.7,
    '#57504a',
  );
  // Stumps along the old facade, higher in the corners.
  const e = L * 0.72,
    m = Math.ceil(q.n * 2.4),
    // Carried away lorry by lorry: the walls go first, then the heap shrinks.
    left = q.cart ? q.cart / (q.loads ?? q.cart) : 1;
  for (let s = 0; s < 4; s++)
    for (let i = 0; i < m; i++) {
      if (k.rnd() < 0.42 || left < 0.75) continue;
      const u = ((i + 0.5) / m - 0.5) * 2 * e,
        h = r(0.05, 0.16) + (Math.abs(u) > e * 0.7 ? r(0.05, 0.12) * (1 + q.lv) : 0);
      s < 2
        ? k.box(X + u, y + 0.02, Z + (s ? e : -e), (2 * e) / m, h, 0.05, c)
        : k.box(X + (s === 2 ? e : -e), y + 0.02, Z + u, 0.05, h, (2 * e) / m, c);
    }
  const count = Math.min(70, Math.round(12 + q.n * q.n * 4 + q.lv * 5));
  for (let i = 0; i < count; i++) {
    if (i > count * left) break;
    const a = r(0, 6.28),
      d = Math.sqrt(k.rnd()) * L * 0.86,
      up = Math.max(0, 1 - d / L) * (0.05 + q.lv * 0.05);
    chunk(
      Math.sin(a) * d,
      0.03 + up * k.rnd(),
      Math.cos(a) * d,
      r(0.04, 0.17),
      r(0.03, 0.09),
      r(0.05, 0.2),
      i % 4 ? c : '#6a635a',
    );
  }
  for (let i = 0; i < (3 + q.n * 2) * left; i++)
    chunk(
      r(-0.6, 0.6) * L,
      r(0.05, 0.12) + q.lv * 0.03,
      r(-0.6, 0.6) * L,
      0.028,
      0.028,
      r(0.25, 0.55),
      i % 2 ? '#3f3a35' : '#6d4c3a',
    );
  weeds(k, q, y);
}
/**
 * What grows on the rubble, in the order it happens: moss and grass in the cracks, brambles and ferns, then hazels.
 * Every plant has its place from the start and simply comes up in turn, so that nothing jumps from day to day.
 */
/** One geometry per plant: ruins would otherwise build hundreds of identical ones. */
const SPRIGS = new Map<number, T.BufferGeometry>();
function weeds(k: Kit, q: RuinDTO, y: number) {
  const season = sky().season,
    many = Math.min(60, 9 + q.n * q.n * 6),
    L = q.n / 2;
  for (let i = 0; i < many; i++) {
    const [a, b, turn, big, c] = [k.rnd(), k.rnd(), k.rnd(), k.rnd(), k.rnd()],
      at = 8 + (i / many) * 80,
      grown = Math.min(1, (q.w - at) / 22);
    if (grown <= 0) continue;
    const kind = i < many * 0.45 ? GRASS : i % 5 === 0 ? HAZEL : i % 3 ? BRAMBLE : FERN,
      tints = herbTint(kind, season);
    if (!tints) continue;
    let g = SPRIGS.get(kind);
    if (!g) SPRIGS.set(kind, (g = HERBS[kind].make()));
    g = g.clone();
    const s = HERBS[kind].size * (0.45 + 0.65 * big) * (0.3 + 0.7 * grown);
    g.scale(s, s, s);
    g.rotateY(turn * 6.28);
    g.translate(q.x + L + (a - 0.5) * q.n * 0.94, y + 0.01, q.y + L + (b - 0.5) * q.n * 0.94);
    k.add(g, tints[Math.floor(c * tints.length)]);
  }
}

export class Ruins {
  private field: T.Mesh;
  private key = '';
  private falls: Fall[] = [];
  /** Heaps a machine is working on, by number: their rubble is on the site, piece by piece. */
  readonly gone = new Set<number>();
  /** Ruins born under our eyes, with the second they appear once the dust has settled: they smoke for a while. */
  private young = new Map<number, number>();
  /** Shocks felt by the camera this frame: x, z, strength. */
  shocks: [number, number, number][] = [];
  constructor(
    private scene: T.Scene,
    mat: T.Material,
    private shell: () => T.Material,
    private ground: Place,
    private dust: Dust,
  ) {
    this.field = new T.Mesh(new T.BufferGeometry(), mat);
    this.field.castShadow = this.field.receiveShadow = true;
    this.field.frustumCulled = false;
    this.field.visible = false;
    scene.add(this.field);
  }
  /** Draws the rubble again when the list changes, or when the ground does. */
  sync(sec: number, force = false) {
    const l = S.wild.ruins.filter((q) => {
        const t = this.young.get(q.i);
        if (this.gone.has(q.i)) return false;
        // While the walls are still coming down, nothing lies on the ground.
        return t === undefined || sec > t;
      }),
      key = `${sky().season}/${l.map((q) => `${q.i}:${Math.floor(q.w / 8)}:${q.cart ?? ''}`).join()}`;
    if (key === this.key && !force) return;
    this.key = key;
    this.field.geometry.dispose();
    this.field.visible = l.length > 0;
    if (!l.length) {
      this.field.geometry = new T.BufferGeometry();
      return;
    }
    const parts = new Kit(1);
    for (const q of l) {
      const one = new Kit(q.i);
      rubble(one, q, this.ground.yBase(q.x, q.y, q.n));
      for (const f of ['p', 'n', 'c', 'g', 'w'] as const) for (const v of one[f]) parts[f].push(v);
    }
    this.field.geometry = parts.build();
  }
  /** The building everyone was looking at a moment ago starts to fall. */
  fall(id: number, sec: number, razed: boolean) {
    const b = S.fallen.get(id);
    if (!b) return;
    S.fallen.delete(id);
    const tall = b.lv === 3 || b.n > 2,
      way: Way = razed ? (tall ? 'blast' : 'digger') : 'struck';
    if (this.falls.length > 9) return;
    // The very walls that stood there come down; a model of its kind stands in where the block was drawn again already.
    const seen = this.ground.carved(id),
      y = this.ground.yBase(b.x, b.y, b.n);
    let g: T.BufferGeometry;
    if (seen) {
      g = seen.geo;
      if (seen.at) g.applyMatrix4(seen.at);
      g.translate(-b.x - b.n / 2, -y, -b.y - b.n / 2);
      this.ground.hide(id);
    } else if (zoned(b)) {
      const k = new Raw().at(0, 0, 0, 0, b.g, 0.95, true);
      construct(k, b, { left: false, right: false, corner: 0, green: 1 });
      g = k.build();
    } else g = model(b.type as BType, b.lv, 0, b.n);
    const cut = shatter(g, id % 1000);
    if (seen || zoned(b)) g.dispose();
    cut.computeBoundingBox();
    const h = cut.boundingBox!.max.y,
      a = hash(id) * Math.PI * 2,
      dir: [number, number] = [Math.sin(a), Math.cos(a)],
      // The model is turned to face its street: the breach is given in its own frame.
      rot = seen ? 0 : this.ground.facing(b),
      own: [number, number] = [
        dir[0] * Math.cos(rot) - dir[1] * Math.sin(rot),
        dir[0] * Math.sin(rot) + dir[1] * Math.cos(rot),
      ],
      { u, mat, shadow } = breaking(this.shell(), way, h, b.n / 2, own),
      mesh = new T.Mesh(cut, mat),
      rest = settled(way, h);
    mesh.position.set(b.x + b.n / 2, y, b.y + b.n / 2);
    mesh.rotation.y = rot;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = shadow;
    mesh.frustumCulled = false;
    swap(mesh, !!this.ground.scenery);
    this.scene.add(mesh);
    const c = new T.Color(WALLS[b.g % WALLS.length]).lerp(new T.Color('#b5aa9a'), 0.7);
    this.falls.push({
      mesh,
      u,
      way,
      t: sec,
      rest,
      end: rest + (razed ? 3.2 : 1.6),
      h,
      n: b.n,
      x: b.x + b.n / 2,
      y,
      z: b.y + b.n / 2,
      dir,
      tint: [c.r, c.g, c.b],
      dusted: 0,
      shook: false,
    });
    this.young.set(id, sec + rest * 0.92);
  }
  /** Machines at work: position, angle, and how far the arm reaches (0 to 1). */
  *diggers(sec: number): Generator<[number, number, number, number, number]> {
    for (const f of this.falls) {
      if (f.way !== 'digger') continue;
      const t = sec - f.t,
        // It follows the breach across the plot, then clears the heap.
        go = Math.min(1, t / 3.6),
        L = f.n / 2,
        d = L + 0.34 - go * L * 1.1,
        x = f.x + f.dir[0] * d,
        z = f.z + f.dir[1] * d;
      yield [
        x,
        Math.max(f.y - 0.05, this.ground.yAt(x, z)),
        z,
        Math.atan2(-f.dir[0], -f.dir[1]),
        0.5 + 0.5 * Math.sin(t * 3.4),
      ];
    }
  }
  /** Charges going off at the foot of a tower: x, y, z, brightness. */
  *charges(sec: number): Generator<[number, number, number, number]> {
    for (const f of this.falls) {
      const t = sec - f.t;
      if (f.way !== 'blast' || t > 0.95) continue;
      for (let i = 0; i < 12; i++) {
        const at = 0.12 + i * 0.05,
          k = 1 - (t - at) / 0.14;
        if (t < at || k <= 0) continue;
        const a = i * 1.571 + (i >> 2) * 0.4;
        yield [f.x + Math.sin(a) * f.n * 0.36, f.y + 0.1 + (i >> 2) * 0.24, f.z + Math.cos(a) * f.n * 0.36, k];
      }
    }
  }
  update(sec: number) {
    this.shocks.length = 0;
    for (const f of this.falls) {
      const t = sec - f.t;
      f.u.uT.value = t;
      f.u.uGone.value = Math.max(0, Math.min(1, (t - f.rest) / (f.end - f.rest))) ** 1.5;
      this.cloud(f, t);
      if (!f.shook && t > f.rest * 0.55) {
        f.shook = true;
        this.shocks.push([f.x, f.z, Math.min(1, f.h * 0.3 + f.n * 0.06) * (f.way === 'digger' ? 0.25 : 1)]);
      }
      if (t >= f.end) {
        this.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        (f.mesh.material as T.Material).dispose();
        f.mesh.customDepthMaterial?.dispose();
      }
    }
    this.falls = this.falls.filter((f) => sec - f.t < f.end);
    this.dust.update(sec);
    this.sync(sec);
  }
  /** Dust thrown by one collapse: a skirt that rushes along the ground, then a slow cloud that the wind takes away. */
  private cloud(f: Fall, t: number) {
    const start = f.way === 'blast' ? 0.8 : f.way === 'digger' ? 0.5 : 0.2;
    if (t < start || t > f.rest + 0.5 || t - f.dusted < 0.05) return;
    f.dusted = t;
    const u = (t - start) / (f.rest - start),
      // Strongest when the weight reaches the ground.
      force = f.way === 'digger' ? 0.4 : Math.max(0.15, 1 - Math.abs(u - 0.55) * 1.7),
      L = f.n / 2,
      big = Math.min(1.8, 0.5 + f.h * 0.35 + f.n * 0.14),
      count = Math.ceil(force * (f.way === 'digger' ? 2 : 3 + f.n * 1.4 + f.h * 1.6)),
      r = Math.random;
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2,
        low = r() < 0.68,
        // Behind the digger's shovel, the dust comes from the breach only.
        cut = f.way === 'digger' ? L * (1 - Math.min(1, t / 3.6) * 2) : 0,
        x = f.x + Math.sin(a) * L * (0.35 + r() * 0.7) * (f.way === 'digger' ? 0.5 : 1) + f.dir[0] * cut,
        z = f.z + Math.cos(a) * L * (0.35 + r() * 0.7) * (f.way === 'digger' ? 0.5 : 1) + f.dir[1] * cut,
        push = (low ? 1.5 : 0.3) * big * force * (0.5 + r()),
        g = 0.86 + r() * 0.24;
      this.dust.puff({
        x,
        y: f.y + (low ? 0.08 : 0.1 + r() * f.h * (1 - Math.min(1, u))),
        z,
        vx: Math.sin(a) * push,
        vy: low ? 0.12 : 0.55 * big * r(),
        vz: Math.cos(a) * push,
        life: 1.8 + r() * 2.6 * big,
        from: 0.22 + r() * 0.2,
        to: (0.9 + r() * 1.1) * big,
        alpha: 0.42 + r() * 0.3,
        c: [f.tint[0] * g, f.tint[1] * g, f.tint[2] * g],
      });
    }
  }
  /** Points that still smoke, with a strength from 0 to 1. */
  *smoulder(sec: number): Generator<[number, number, number, number]> {
    for (const [id, t] of this.young) {
      const age = sec - t,
        q = age < 120 ? S.wild.ruins.find((r) => r.i === id) : undefined;
      if (age >= 120) this.young.delete(id);
      if (!q || age < 1) continue;
      yield [q.x + q.n / 2, this.ground.yBase(q.x, q.y, q.n) + 0.1, q.y + q.n / 2, 1 - age / 120];
    }
  }
}
