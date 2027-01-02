/** Roads, viaducts and railways as real geometry: kerbs, lanes, junctions with rounded corners, switches, platforms. */
import {
  CELLS,
  cx,
  cy,
  idx,
  inHamlet,
  inMap,
  isTrack,
  type LineDTO,
  levelAt,
  MAP,
  outOf,
  toward,
  WATER,
  wayAt,
} from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import {
  bend,
  covered,
  lift,
  motor,
  paved,
  plaza,
  rings,
  type Spot,
  stretches,
  survey,
  tracksFrom,
  ways,
} from './bends.ts';
import type { Job } from './errands.ts';
import { PIT, uni } from './look.ts';
import { RING } from './manners.ts';
import { ruleOf } from './rules.ts';
import { bridge, type Style } from './spans.ts';

const hue = (c: string) => new T.Color(c);
const PAVE = [hue('#cac6ba'), hue('#cac6ba')],
  KERB = hue('#8f8b80'),
  VERGE = hue('#9d9678'),
  /** Inside a tunnel. */
  NIGHT = hue('#07080a'),
  TAR = [hue('#5c5f63'), hue('#5c5f63'), hue('#5c5f63'), hue('#474a4f')],
  WHITE = hue('#e6e6e2'),
  MEDIAN = hue('#c9cdd0'),
  /** No red at all: the sign, for the material, that this is broken stone (see `ballast` in look.ts). Blue is how light. */
  STONE = new T.Color(0, 0.5, 0.5),
  EDGE = new T.Color(0, 0.5, 0.42),
  BOARD = hue('#7d6a52'),
  TIE = hue('#57483b'),
  STEEL = hue('#b9c0c5'),
  RUST = hue('#5b4636'),
  CONCRETE = hue('#bdbab2'),
  SHADE = hue('#96938b'),
  /** A drop held by a wall, not by the kerb: half a metre. */
  STEP = 0.035,
  LAWN = hue('#7f9f4e');
/** Level of the sea, as it is drawn. */
const SEA = (WATER - 0.45) * 0.34;
/** Half-width of a street, an avenue, a motorway. */
const HALF = [0, 0.258, 0.336, 0.436],
  /** From the middle of a street to the garden walls: the edge of the pavement. */
  WALK = 0.4999,
  /** Half-width of a dirt track. */
  DIRT = 0.19,
  /** Radius of the tarmac where a street of homes ends. */
  CIRCLE = 0.36;
/** A track of beaten earth: no kerb, no pavement, no paint. */
const rough = (n: number) => n < CELLS && isTrack(S.surf[n]);
/** Half-width of the way through a cell of the network. */
const wide = (n: number) => (motor(n) ? CARRIAGE : rough(n) ? DIRT : HALF[levelAt(S, n)]);
/** Half-width of one carriageway of a motorway: two lanes and a hard shoulder, all driven the same way. */
const CARRIAGE = 0.335;
/** Its lines, from the middle of the carriageway, right-hand side positive: fast lane edge, between lanes, shoulder. */
const LINES = [-0.285, -0.035, 0.215];
/** Does this stretch run along with the traffic, or against it? */
const sense = (p: number[]) => {
  for (let k = 1; k < p.length; k++)
    if (motor(p[k - 1])) return outOf(wayAt(S, p[k - 1])) === toward(p[k - 1] % CELLS, p[k] % CELLS) ? 1 : -1;
  return motor(p[p.length - 1]) ? 1 : 0;
};
/** Half-gauge, and distance from the middle of a double track to each of its tracks. */
const GAUGE = 0.052,
  /** Height of the stone bed, and of the top of the rails. */
  BED = 0.003,
  RAIL = 0.0155;
export const TRACK = 0.17;

/** Triangles with a colour each, on their way to the graphics card. */
class Mould {
  p: number[] = [];
  c: number[] = [];
  n: number[] = [];
  tri(a: number[], b: number[], c: number[], k: T.Color, flat = true) {
    // Whatever lies on the ground faces the sky, in whichever order its corners came.
    if (flat && (b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) [b, c] = [c, b];
    this.p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b);
    if (flat) this.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    else {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = Math.hypot(m[0], m[1], m[2]) || 1;
      for (let i = 0; i < 3; i++) this.n.push(m[0] / l, m[1] / l, m[2] / l);
    }
  }
  /** Corners in turn, seen from above or from outside. */
  quad(a: number[], b: number[], c: number[], d: number[], k: T.Color, flat = true) {
    this.tri(a, b, c, k, flat);
    this.tri(a, c, d, k, flat);
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, a: number, k: T.Color) {
    const s = Math.sin(a),
      c = Math.cos(a),
      at = (u: number, v: number, q: number) => [x + u * c + q * s, y + v, z - u * s + q * c],
      [W, L] = [w / 2, d / 2];
    this.quad(at(-W, h, L), at(W, h, L), at(W, h, -L), at(-W, h, -L), k, false);
    this.quad(at(-W, 0, L), at(W, 0, L), at(W, h, L), at(-W, h, L), k, false);
    this.quad(at(W, 0, -L), at(-W, 0, -L), at(-W, h, -L), at(W, h, -L), k, false);
    this.quad(at(W, 0, L), at(W, 0, -L), at(W, h, -L), at(W, h, L), k, false);
    this.quad(at(-W, 0, -L), at(-W, 0, L), at(-W, h, L), at(-W, h, -L), k, false);
  }
  shape() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
interface Cut extends Spot {
  d: number;
  half: number;
}
/** A point in the middle of a street, the way it goes, and how far its edge is. */
export interface Lane {
  x: number;
  z: number;
  dx: number;
  dz: number;
  half: number;
  rough: boolean;
}
type Height = (x: number, z: number) => number;

export class Ways {
  group = new T.Group();
  private base: T.Mesh;
  private tar: T.Mesh;
  private paint: T.Mesh;
  private stone: T.Mesh;
  private ties: T.Mesh;
  private rails: T.Mesh;
  private solid: T.Mesh;
  private roads: number[] = [];
  private tracks: number[] = [];
  /** Where the ground is open above the slopes of tunnels, as `uni.pit` wants it. */
  private pit = new Uint8Array((MAP * PIT) ** 2);
  /** Streets and tracks on the ground, cell by cell: who crosses them needs to know where they are. */
  private lanes = new Map<number, Lane[]>();
  private open = new T.DataTexture(new Uint8Array((MAP * PIT) ** 2), MAP * PIT, MAP * PIT, T.RedFormat);
  constructor(
    /** Height of roads and tracks. */
    private y: Height,
    /** Height of what lies at the foot of a street, in the cell next to it. */
    private foot: (x: number, z: number, i: number) => number,
    /** Material of whatever lies flat, given how far it stands out of the ground. */
    flat: (order: number) => T.Material,
  ) {
    const mesh = (order: number, m = flat(order)) => {
      const q = new T.Mesh(new T.BufferGeometry(), m);
      q.frustumCulled = false;
      q.receiveShadow = true;
      this.group.add(q);
      return q;
    };
    this.base = mesh(1);
    this.tar = mesh(2);
    this.stone = mesh(3);
    this.paint = mesh(4);
    const bare = (order: number, o: T.MeshStandardMaterialParameters) =>
      mesh(
        order,
        new T.MeshStandardMaterial({
          vertexColors: true,
          polygonOffset: true,
          polygonOffsetFactor: -order,
          polygonOffsetUnits: -order,
          ...o,
        }),
      );
    this.ties = bare(5, { roughness: 0.95 });
    this.rails = bare(6, { roughness: 0.38, metalness: 0.35 });
    this.solid = mesh(0, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    this.solid.castShadow = true;
    this.open.minFilter = this.open.magFilter = T.LinearFilter;
    this.open.needsUpdate = true;
    uni.pit.value = this.open;
  }
  /** Reads the network again. Bends must be known before the ground is levelled for them. */
  survey() {
    const s = survey();
    this.roads = s.roads;
    this.tracks = s.tracks;
    this.lanes.clear();
    const mark = (p: number[], half: number, rail: boolean) => {
      for (let d = 0; d <= p.length - 1; d += 0.34) {
        const q = bend(p, d, rail);
        if (q.up > 0.3 || q.up < -0.6) continue;
        if (Math.abs(q.up) < 0.05 && inMap(Math.floor(q.x), Math.floor(q.z))) {
          const i = idx(Math.floor(q.x), Math.floor(q.z)),
            lv = S.road[i],
            track = !rail && rough(i),
            l = this.lanes.get(i),
            lane: Lane = {
              ...q,
              half: rail ? half : track ? DIRT + 0.03 : paved[i] && lv < 3 ? WALK : HALF[lv || 1] + 0.06,
              rough: track,
            };
          if (l) l.push(lane);
          else this.lanes.set(i, [lane]);
        }
        for (const o of [-half, 0, half]) {
          const x = Math.floor(q.x - q.dz * o),
            z = Math.floor(q.z + q.dx * o);
          if (!inMap(x, z)) continue;
          const i = idx(x, z);
          if (!S.road[i] && !S.rail[i] && !S.at[i]) covered[i] = 1;
        }
      }
    };
    for (const p of stretches(this.roads, ways)) mark(p, 0.3, false);
    for (const p of stretches(this.tracks, tracksFrom)) mark(p, 0.24, true);
  }
  /** The street that covers a point, or the nearest one within a cell: how far its edge is, negative on the street. */
  over(x: number, z: number): { lane: Lane; out: number; side: number } | null {
    let best: { lane: Lane; out: number; side: number } | null = null;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++)
        for (const lane of this.lanes.get(idx(clampCell(x + a), clampCell(z + b))) ?? []) {
          const [u, v] = [x - lane.x, z - lane.z];
          if (Math.abs(u * lane.dx + v * lane.dz) > 0.2) continue;
          const off = v * lane.dx - u * lane.dz,
            out = Math.abs(off) - lane.half;
          if (!best || out < best.out) best = { lane, out, side: Math.sign(off) || 1 };
        }
    return best;
  }
  /** Beds of the streams as they were last dug: new streets must not close the ground over them. */
  private beds: Uint8Array | null = null;
  /** Opens the ground over the slopes of tunnels, and over the beds of the streams. */
  gape(beds = this.beds) {
    this.beds = beds;
    const d = this.open.image.data as Uint8Array;
    for (let i = 0; i < d.length; i++) d[i] = Math.max(this.pit[i], beds?.[i] ?? 0);
    this.open.needsUpdate = true;
  }
  /** What wheels run on: beds, tarmac, ballast. */
  get decks(): T.BufferGeometry[] {
    return [this.base, this.tar, this.stone].map((m) => m.geometry);
  }
  /** Sleepers are too thin to be seen from high up. */
  far(zoom: number) {
    this.ties.visible = zoom < 50;
  }

  /** Lays everything again, stretch by stretch; the old streets stay until the new ones are all there. */
  *build(lines: LineDTO[]): Job {
    this.spans.length = 0;
    const base = new Mould(),
      tar = new Mould(),
      paint = new Mould(),
      solid = new Mould();
    // A long street weighs more than a dead end: slices are counted in triangles.
    let done = 0;
    this.pit.fill(0);
    const heavy = () => {
      const n = base.p.length + tar.p.length + paint.p.length;
      if (n - done < 30000) return false;
      done = n;
      return true;
    };
    for (const p of stretches(this.roads, ways)) {
      // The work lasts several frames: a street taken away in the meantime is not drawn, and another drawing follows.
      if (p.some((n) => !levelAt(S, n))) continue;
      this.stretch(p, base, tar, paint, solid);
      if (heavy()) yield;
    }
    for (const n of this.roads) {
      if (!levelAt(S, n)) continue;
      this.junction(n, base, tar, paint, solid);
      if (heavy()) yield;
    }
    // No scrap of grass is left between four cells of street, even where a bend passes through them.
    for (const n of this.roads) {
      if (n >= CELLS || !S.road[n] || cx(n) === MAP - 1 || cy(n) === MAP - 1) continue;
      if ([0, 1, MAP, MAP + 1].some((d) => !S.road[n + d] || rough(n + d) || motor(n + d))) continue;
      const q = [
        [0.7, 0.7],
        [1.3, 0.7],
        [1.3, 1.3],
        [0.7, 1.3],
      ].map(([a, b]) => this.at(cx(n) + a, cy(n) + b, -0.005));
      tar.quad(q[0], q[1], q[2], q[3], TAR[S.road[n]]);
    }
    this.hold(solid);
    yield;
    const stone = new Mould(),
      ties = new Mould(),
      rails = new Mould();
    yield* this.railway(stone, ties, rails, solid);
    // Trams run in the street: a groove in the tarmac and nothing else.
    const laid = new Set<string>();
    for (const l of lines) if (l.k === 'tram') this.steel(l.p, 0, cellsLong(l.p), rails, [-TRACK, TRACK], 0.03, laid);
    const ready: [T.Mesh, T.BufferGeometry][] = [];
    this.gape();
    this.open.needsUpdate = true;
    for (const [m, q] of [
      [this.base, base],
      [this.tar, tar],
      [this.paint, paint],
      [this.stone, stone],
      [this.ties, ties],
      [this.rails, rails],
      [this.solid, solid],
    ] as const) {
      yield;
      ready.push([m, q.shape()]);
    }
    for (const [m, g] of ready) {
      m.geometry.dispose();
      m.geometry = g;
    }
  }
  private at(x: number, z: number, e: number, up = 0) {
    return [x, this.y(x, z) + e + up, z];
  }
  /** Cross-sections of a stretch, closer together where it bends. */
  private cuts(p: number[], from: number, to: number, half: (n: number) => number, rail = false): Cut[] {
    const l: Cut[] = [];
    for (let d = from; ; ) {
      const q = { ...bend(p, d, rail) },
        // Direction of the line as it is really drawn: a width measured across anything else would swell and shrink.
        u = bend(p, d - 0.04, rail),
        v = bend(p, d + 0.04, rail),
        L = Math.hypot(v.x - u.x, v.z - u.z),
        k = Math.max(0, Math.min(p.length - 2, Math.floor(d))),
        t = Math.max(0, Math.min(1, d - k)),
        s = t * t * (3 - 2 * t);
      if (L > 1e-4) {
        q.dx = (v.x - u.x) / L;
        q.dz = (v.z - u.z) / L;
      }
      l.push({ ...q, d, half: half(p[k]) * (1 - s) + half(p[k + 1]) * s });
      if (d >= to - 1e-6) return l;
      const e = [0.25, 0.5].map((h) => bend(p, Math.min(to, d + h), rail)),
        turn = Math.max(...e.map((c) => Math.abs(c.dx * q.dz - c.dz * q.dx)));
      d = Math.min(to, d + (turn > 0.01 ? (rail ? 0.167 : 0.1) : 0.5));
    }
  }
  /** A band that follows the road, between two offsets from its middle. */
  private band(m: Mould, l: Cut[], a: (c: Cut) => number, b: (c: Cut) => number, e: number, k: T.Color) {
    let was: number[][] | null = null;
    for (const c of l) {
      const u = a(c),
        v = b(c),
        row = [u, (u + v) / 2, v].map((o) => this.at(c.x - c.dz * o, c.z + c.dx * o, e, c.up));
      // On a deck the road stays flat from side to side.
      if (Math.abs(c.up) > 0.05) row[0][1] = row[2][1] = row[1][1] = this.y(c.x, c.z) + e + c.up;
      if (was) for (const s of [0, 1]) m.quad(was[s], row[s], row[s + 1], was[s + 1], k);
      was = row;
    }
  }
  /** Bits of band at regular intervals: lane marks, sleepers. */
  private dashes(
    m: Mould,
    p: number[],
    from: number,
    to: number,
    off: number,
    half: number,
    on: number,
    step: number,
    e: number,
    k: T.Color,
    rail = false,
    ok: (c: Spot) => boolean = () => true,
  ) {
    const n = Math.floor((to - from) / step + 1e-6),
      lead = (to - from - n * step + (step - on)) / 2;
    for (let i = 0; i < n; i++) {
      const a = bend(p, from + lead + i * step, rail),
        b = bend(p, from + lead + i * step + on, rail);
      if (!ok(a)) continue;
      const q = (c: Spot, o: number) => {
        const r = this.at(c.x - c.dz * o, c.z + c.dx * o, e, c.up);
        if (Math.abs(c.up) > 0.05) r[1] = this.y(c.x, c.z) + e + c.up;
        return r;
      };
      m.quad(q(a, off - half), q(b, off - half), q(b, off + half), q(a, off + half), k);
    }
  }
  private stretch(p: number[], base: Mould, tar: Mould, paint: Mould, solid: Mould) {
    const L = p.length - 1,
      lv = (n: number) => levelAt(S, n),
      half = (n: number) => wide(n) - (n >= CELLS && !motor(n) ? 0.03 : 0),
      ring = p[0] === p[L],
      // A ring reads past its own start, so that the seam bends like the rest.
      way = ring ? [p[L - 2], p[L - 1], ...p, p[1], p[2]] : p,
      o = ring ? 2 : 0,
      out = (n: number, next: number) => !ring && ways(n).length < 2 && n < CELLS && leaves(n, next),
      from = o - (out(p[0], p[1]) ? AFAR : 0),
      to = o + L + (out(p[L], p[L - 1]) ? AFAR : 0),
      l = this.cuts(way, from, to, half);
    // Verge in the open, pavement in town, kerb everywhere, tarmac on top.
    this.walks(l, way, lv, base);
    for (let k = 1; k < l.length; k++) {
      const n = way[Math.max(0, Math.min(way.length - 1, Math.round((l[k - 1].d + l[k].d) / 2)))];
      if (rough(n)) {
        this.trail(tar, l[k - 1], l[k]);
        continue;
      }
      this.band(
        base,
        [l[k - 1], l[k]],
        (c) => -c.half - 0.016,
        (c) => c.half + 0.016,
        -0.009,
        KERB,
      );
      this.band(
        tar,
        [l[k - 1], l[k]],
        (c) => -c.half,
        (c) => c.half,
        -0.005,
        TAR[lv(n)],
      );
    }
    this.marks(way, [from, to], o, L, paint, lv, ring);
    this.middle(l, way, solid);
    this.raise(l, solid);
    this.cross(l, solid, (c) => this.edge(c, way, lv), way);
  }
  /** How much of a pavement a street has at a point: all of it in town and on every bridge, where people walk too. */
  private share(c: Cut, way: number[], lv: (n: number) => number) {
    const wet = (q: number) => q >= 0 && q < way.length && way[q] < CELLS && S.h[way[q]] < WATER,
      has = (q: number) => {
        const n = way[q];
        // It narrows down on the bank, never on the bridge.
        return n < CELLS && (paved[n] || wet(q - 1) || wet(q) || wet(q + 1)) && !rough(n) && lv(n) < 3 ? 1 : 0;
      },
      k = Math.max(0, Math.min(way.length - 2, Math.floor(c.d))),
      t = Math.max(0, Math.min(1, c.d - k)),
      s = t * t * (3 - 2 * t);
    return has(k) * (1 - s) + has(k + 1) * s;
  }
  /** From the middle of a street to the end of its pavement, or of its kerb. */
  private edge(c: Cut, way: number[], lv: (n: number) => number) {
    return c.half + 0.016 + (Math.max(WALK, c.half + 0.1) - c.half - 0.016) * this.share(c, way, lv);
  }
  /**
   * Both sides of a street. The pavement follows the tarmac and always ends as far from the middle, in bends as elsewhere;
   * where the last house is behind, it narrows down to the verge instead of stopping dead.
   */
  private walks(l: Cut[], way: number[], lv: (n: number) => number, m: Mould) {
    for (let k = 1; k < l.length; k++) {
      if (rough(way[Math.max(0, Math.min(way.length - 1, Math.round((l[k - 1].d + l[k].d) / 2)))])) continue;
      const two = [l[k - 1], l[k]],
        [a, b] = two.map((c) => this.share(c, way, lv)),
        edge = (c: Cut) => this.edge(c, way, lv);
      if (Math.min(a, b) < 1 && Math.max(two[0].up, two[1].up) < 0.05)
        this.band(
          m,
          two,
          (c) => -c.half - 0.06,
          (c) => c.half + 0.06,
          -0.0135,
          VERGE,
        );
      if (Math.max(a, b) > 0)
        this.band(
          m,
          two,
          (c) => -edge(c),
          edge,
          -0.012,
          PAVE[lv(way[Math.max(0, Math.min(way.length - 1, Math.round((two[0].d + two[1].d) / 2)))]) > 1 ? 1 : 0],
        );
    }
  }
  /**
   * A length of track. Its colour is not a colour: red says how far from the middle, green and blue that this is earth.
   * The materials draw the ruts, the grass between them and the ragged edges (see `trail` in look.ts).
   */
  private trail(m: Mould, a: Cut, b: Cut) {
    const at = (c: Cut, o: number) => this.at(c.x - c.dz * o * c.half, c.z + c.dx * o * c.half, -0.0052, c.up);
    for (const o of [-1, 0]) {
      m.quad(at(a, o), at(b, o), at(b, o + 1), at(a, o + 1), WHITE);
      this.earth(m, 6, (x, z) => {
        const u = [x - a.x, z - a.z];
        return Math.min(1, Math.abs(u[1] * a.dx - u[0] * a.dz) / a.half);
      });
    }
  }
  /** Marks the last `n` corners as earth. */
  private earth(m: Mould, n: number, far: (x: number, z: number) => number) {
    for (let k = m.p.length - n * 3; k < m.p.length; k += 3) {
      m.c[k] = far(m.p[k], m.p[k + 2]);
      m.c[k + 1] = 0.6;
      m.c[k + 2] = 0;
    }
  }
  /**
   * Two streets side by side make one wide avenue: a full line down the middle, a broken one between the lanes of each
   * half, from this cell to the next. Nothing where another street comes in.
   */
  private avenue(put: (x: number, z: number, h: number) => number[], i: number, paint: Mould) {
    const road = (x: number, z: number) => {
      const j = i + x + z * MAP;
      return inMap(cx(i) + x, cy(i) + z) && S.road[j] > 0 && S.road[j] < 3 && !motor(j) && !rough(j);
    };
    for (const turned of [false, true]) {
      // `a` runs along the avenue, `b` across it.
      const at = (a: number, b: number) => (turned ? road(b, a) : road(a, b)),
        spot = (a: number, b: number) => (turned ? put(b, a, 0.001) : put(a, b, 0.001)),
        pair = (a: number, side: number) => at(a, 0) && at(a, side) && !at(a, -side) && !at(a, side * 2);
      for (const side of [-1, 1]) {
        if (!pair(0, side)) continue;
        for (const way of [-1, 1]) {
          if (!pair(way, side)) continue;
          const stroke = (a0: number, a1: number, b: number, w: number) =>
            paint.quad(
              spot(a0 * way, b - w),
              spot(a1 * way, b - w),
              spot(a1 * way, b + w),
              spot(a0 * way, b + w),
              WHITE,
            );
          // Drawn by the row on one side only.
          if (side > 0) for (const q of [-0.016, 0.016]) stroke(0, 0.5, 0.5 + q, 0.006);
          stroke(0.13, 0.27, 0, 0.007);
        }
      }
    }
  }
  /** Lines on the tarmac, stopped short of the junctions. */
  private marks(
    p: number[],
    [from, to]: number[],
    o: number,
    L: number,
    m: Mould,
    lv: (n: number) => number,
    ring: boolean,
  ) {
    const run = sense(p),
      clear = (n: number) => (ring || motor(n) || ways(n).length < 3 ? 0 : reach(n) + 0.17),
      // The edge of the shoulder opens where a slip road joins.
      gap = (n: number) => (motor(n) && ways(n).length > 2 ? 0.5 : 0),
      // Beyond the edge of the map the paint goes on as far as the tarmac.
      a = from < o ? from : o + clear(p[o]),
      b = to > o + L ? to : o + L - clear(p[o + L]);
    if (b - a < 0.2 || p.every((n) => n < CELLS && plaza(n))) return;
    // One run per kind of road.
    for (let k = o; k < o + L; ) {
      const of = (q: number) => (rough(p[q]) || rough(p[q + 1]) ? 0 : Math.min(lv(p[q]), lv(p[q + 1])) || 1),
        kind = of(k);
      let e = k + 1;
      while (e < o + L && of(e) === kind) e++;
      const s = k === o ? a : Math.max(a, k),
        t = e === o + L ? b : Math.min(b, e);
      k = e;
      if (t - s < 0.2 || !kind) continue;
      const line = (off: number, w: number, c: T.Color, S0 = s, T0 = t) =>
        this.band(
          m,
          this.cuts(p, S0, T0, () => 0),
          () => off - w,
          () => off + w,
          0.001,
          c,
        );
      if (kind === 1 && inHamlet(S.wild.hamlets, p[k])) {
        // Nobody paints a line down the street of a village.
      } else if (kind === 1) this.dashes(m, p, s, t, 0, 0.009, 0.14, 0.26, 0.001, WHITE);
      else if (kind === 2) {
        line(-0.018, 0.007, WHITE);
        line(0.018, 0.007, WHITE);
      } else if (run) {
        line(run * LINES[0], 0.008, WHITE);
        this.dashes(m, p, s, t, run * LINES[1], 0.007, 0.16, 0.5, 0.001, WHITE);
        const [u, v] = [s + (s <= a + 1e-6 ? gap(p[o]) : 0), t - (t >= b - 1e-6 ? gap(p[o + L]) : 0)];
        if (v - u > 0.2) line(run * LINES[2], 0.009, WHITE, u, v);
      } else {
        line(0, 0.022, MEDIAN);
        for (const q of [-1, 1]) {
          line(q * 0.385, 0.007, WHITE);
          this.dashes(m, p, s, t, q * 0.2, 0.007, 0.16, 0.36, 0.001, WHITE);
        }
      }
    }
  }
  /** Between both carriageways: a barrier nobody drives through, halfway to the other one. */
  private middle(l: Cut[], way: number[], m: Mould) {
    const s = sense(way);
    if (!s) return;
    const on = (c: Cut) => motor(way[Math.max(0, Math.min(way.length - 1, Math.round(c.d)))]) && Math.abs(c.up) < 0.02,
      // Two staircases side by side come closer together in a diagonal.
      off = (c: Cut) => (-s * Math.max(Math.abs(c.dx), Math.abs(c.dz))) / 2,
      e = (c: Cut, o: number, h: number) => this.at(c.x - c.dz * (off(c) + o), c.z + c.dx * (off(c) + o), h);
    for (let k = 1; k < l.length; k++) {
      const [a, b] = [l[k - 1], l[k]];
      if (!on(a) || !on(b)) continue;
      for (const o of [-0.012, 0.012])
        m.quad(e(a, o, -0.02), e(b, o, -0.02), e(b, o, 0.052), e(a, o, 0.052), MEDIAN, false);
      m.quad(e(a, -0.012, 0.052), e(b, -0.012, 0.052), e(b, 0.012, 0.052), e(a, 0.012, 0.052), MEDIAN, false);
    }
  }
  /** A stone wall with its coping wherever the land beside a street lies lower than the pavement. */
  private hold(m: Mould) {
    for (const n of this.roads) {
      if (n >= CELLS || S.h[n] < WATER || motor(n) || rough(n)) continue;
      const [x, z] = [cx(n), cy(n)];
      for (const [a, b] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ]) {
        if (!inMap(x + a, z + b)) continue;
        const o = idx(x + a, z + b);
        if (S.road[o] || S.rail[o] || covered[o] || S.h[o] < WATER) continue;
        // Both ends of the side, read just inside the street.
        const ends = [-1, 1].map((s) => {
            const [X, Z] = [x + 0.5 + a * 0.499 + b * s * 0.499, z + 0.5 + b * 0.499 + a * s * 0.499];
            return [X, Z, this.y(X, Z) - 0.012, Math.min(this.foot(X, Z, o), this.y(X, Z))];
          }),
          at = ([X, Z]: number[], y: number, out: number) => [X + a * out, y, Z + b * out],
          [p, q] = ends;
        if (Math.max(p[2] - p[3], q[2] - q[3]) < STEP) continue;
        const [P, Q] = [p[2] + 0.012, q[2] + 0.012];
        m.quad(at(p, p[3] - 0.03, 0.002), at(q, q[3] - 0.03, 0.002), at(q, Q, 0.002), at(p, P, 0.002), CONCRETE, false);
        m.quad(at(p, P, 0.002), at(q, Q, 0.002), at(q, Q, -0.028), at(p, P, -0.028), CONCRETE, false);
        m.quad(at(p, P, -0.028), at(q, Q, -0.028), at(q, Q - 0.03, -0.028), at(p, P - 0.03, -0.028), SHADE, false);
      }
    }
  }
  /** Bridges of this map by kind, for the tests and the curious. */
  spans: { kind: Style; x: number; z: number; long: number }[] = [];
  /** Every arm of water a street or a track goes over gets its bridge, see `spans.ts`. */
  private cross(l: Cut[], m: Mould, edge: (c: Cut) => number, way?: number[]) {
    const wet = (c: Cut) => S.h[idx(clampCell(c.x), clampCell(c.z))] < WATER && Math.abs(c.up) < 0.02;
    for (let k = 0; k < l.length; k++) {
      if (!wet(l[k])) continue;
      const a = Math.max(0, k - 1);
      while (k < l.length - 1 && wet(l[k])) k++;
      const run = l.slice(a, k + 1);
      if (run.length < 2) continue;
      const n = way?.[Math.max(0, Math.min(way.length - 1, Math.round(run[run.length >> 1].d)))],
        kind = bridge(
          m,
          run.map((c) => ({ ...c, half: edge(c), y: this.y(c.x, c.z) })),
          { rail: !way, wide: n !== undefined && motor(n), sea: SEA },
        ),
        c = run[run.length >> 1];
      this.spans.push({ kind, x: c.x, z: c.z, long: run[run.length - 1].d - run[0].d });
    }
  }
  /** What holds a viaduct: deck, parapets, embankments and piers. */
  private raise(l: Cut[], m: Mould) {
    const T0 = 0.075,
      wet = (c: Cut) => S.h[idx(clampCell(c.x), clampCell(c.z))] < WATER;
    let pier = -9;
    for (let k = 1; k < l.length; k++) {
      const a = l[k - 1],
        b = l[k];
      if (a.up < -0.02 || b.up < -0.02) {
        this.dig(a, b, m);
        continue;
      }
      if (a.up < 0.02 && b.up < 0.02) continue;
      for (const s of [-1, 1]) {
        const e = (c: Cut, o: number, h: number) => [c.x - c.dz * o, this.y(c.x, c.z) + c.up + h, c.z + c.dx * o],
          low = (c: Cut) => (c.up > 0.34 || wet(c) ? -T0 : -c.up - 0.03),
          w = (c: Cut) => s * (c.half + 0.03),
          i = (c: Cut) => s * (c.half + 0.008);
        // Outer face, coping and inner face of the parapet.
        m.quad(e(a, w(a), low(a)), e(b, w(b), low(b)), e(b, w(b), 0.055), e(a, w(a), 0.055), CONCRETE, false);
        m.quad(e(a, w(a), 0.055), e(b, w(b), 0.055), e(b, i(b), 0.055), e(a, i(a), 0.055), CONCRETE, false);
        m.quad(e(a, i(a), 0.055), e(b, i(b), 0.055), e(b, i(b), -0.01), e(a, i(a), -0.01), SHADE, false);
        // Underside.
        if (b.up > 0.34 || wet(b)) m.quad(e(a, 0, -T0), e(b, 0, -T0), e(b, w(b), -T0), e(a, w(a), -T0), SHADE, false);
      }
      const c = idx(clampCell(b.x), clampCell(b.z));
      if (b.d - pier > 1.9 && (b.up > 0.45 ? !S.road[c] && !S.rail[c] : wet(b))) {
        pier = b.d;
        const y = this.y(b.x, b.z) - (wet(b) ? 1.4 : 0.3),
          a0 = Math.atan2(b.dx, b.dz);
        m.box(b.x, y, b.z, 0.16, b.up - T0 + (wet(b) ? 1.4 : 0.3), 0.12, a0, CONCRETE);
        if (b.up > 0.4) m.box(b.x, this.y(b.x, b.z) + b.up - T0 - 0.06, b.z, b.half * 1.5, 0.06, 0.15, a0, CONCRETE);
      }
    }
  }
  /** The trench that leads down to a tunnel: walls, the strip of ground they hold, and the portal. */
  private dig(a: Cut, b: Cut, m: Mould) {
    const top = (c: Cut, o: number, h = 0.012) => this.at(c.x - c.dz * o, c.z + c.dx * o, h),
      low = (c: Cut, o: number) => [c.x - c.dz * o, this.y(c.x, c.z) + c.up - 0.012, c.z + c.dx * o];
    if (Math.min(a.up, b.up) < PORTAL && Math.max(a.up, b.up) < PORTAL) return;
    for (const s of [-1, 1]) {
      const w = (c: Cut) => s * (c.half + 0.02),
        // The coping hides the edge of the grass.
        v = (c: Cut) => w(c) + s * COPING;
      m.quad(low(a, w(a)), low(b, w(b)), top(b, w(b), 0.05), top(a, w(a), 0.05), SHADE, false);
      m.quad(top(a, w(a), 0.05), top(b, w(b), 0.05), top(b, v(b), 0.05), top(a, v(a), 0.05), CONCRETE, false);
      m.quad(top(a, v(a), 0.05), top(b, v(b), 0.05), top(b, v(b), -0.05), top(a, v(a), -0.05), CONCRETE, false);
    }
    this.clear(a, b);
    // The mouth of the tunnel, where the slope has gone deep enough.
    const [near, far] = a.up > b.up ? [a, b] : [b, a];
    if (far.up >= PORTAL || near.up < PORTAL) return;
    const h = this.y(far.x, far.z),
      at = (o: number, y: number) => [far.x - far.dz * o, h + y, far.z + far.dx * o],
      W = far.half + 0.02 + COPING,
      roof = far.up + 0.4;
    m.quad(at(-W, roof), at(W, roof), at(W, 0.06), at(-W, 0.06), CONCRETE, false);
    m.quad(at(-W, 0.06), at(W, 0.06), at(W, 0.05), at(-W, 0.05), STONE, false);
    m.quad(at(-W, far.up - 0.3), at(W, far.up - 0.3), at(W, roof), at(-W, roof), NIGHT, false);
    // Seen from behind, the parapet is a wall like another.
    m.box(far.x, h - 0.04, far.z, W * 2, 0.1, 0.05, Math.atan2(far.dx, far.dz), CONCRETE);
  }
  /** Opens the ground between two cuts, up to the middle of the coping. */
  private clear(a: Cut, b: Cut) {
    const n = MAP * PIT,
      far = Math.max(a.half, b.half) + 0.3,
      long = Math.hypot(b.x - a.x, b.z - a.z) || 1,
      [ux, uz] = [(b.x - a.x) / long, (b.z - a.z) / long],
      cell = (v: number) => Math.max(0, Math.min(n - 1, Math.round(v * PIT)));
    for (let j = cell(Math.min(a.z, b.z) - far); j <= cell(Math.max(a.z, b.z) + far); j++)
      for (let i = cell(Math.min(a.x, b.x) - far); i <= cell(Math.max(a.x, b.x) + far); i++) {
        const [x, z] = [(i + 0.5) / PIT - a.x, (j + 0.5) / PIT - a.z],
          t = x * ux + z * uz;
        if (t < -0.02 || t > long + 0.02) continue;
        // Grows evenly towards the middle, so that the edge falls exactly on the wall once smoothed.
        const half = a.half + ((b.half - a.half) * t) / long + 0.02 + COPING / 2,
          v = 128 + (half - Math.abs(x * uz - z * ux)) * PIT * 64;
        this.pit[j * n + i] = Math.max(this.pit[j * n + i], Math.min(255, Math.max(0, v)));
      }
  }
  /** Rounded corners where streets meet, crossings for walkers, and the end of a cul-de-sac. */
  private junction(n: number, base: Mould, tar: Mould, paint: Mould, solid: Mould) {
    const l = ways(n),
      i = n % CELLS,
      up = n >= CELLS,
      x = cx(i) + 0.5,
      z = cy(i) + 0.5,
      own = levelAt(S, n),
      mid = wide(n),
      e = lift(n),
      put = (u: number, v: number, h: number) => this.at(x + u, z + v, h, e);
    if (l.length === 2) return;
    if (l.length < 2) {
      // A motorway that is not finished stops as it is.
      if ((l.length && leaves(i, l[0])) || motor(n)) return;
      if (rough(n)) {
        // Where the track stops, grass takes over.
        for (let k = 0; k < 12; k++) {
          const at = (q: number, r: number) =>
            put(Math.sin((q / 12) * 6.2832) * r, Math.cos((q / 12) * 6.2832) * r, -0.0053);
          tar.tri(at(0, 0), at(k, DIRT), at(k + 1, DIRT), WHITE);
          this.earth(tar, 3, (a, b) => 0.55 + (Math.hypot(a - x, b - z) / DIRT) * 0.45);
        }
        return;
      }
      // Turning circle.
      // In a housing estate the street ends in a circle wide enough to turn round.
      const turn = paved[i] && own === 1 ? CIRCLE : HALF[own];
      for (const [m, h, r, c] of [
        [base, -0.012, paved[i] && own < 3 ? WALK : HALF[own] + 0.06, paved[i] && own < 3 ? PAVE[own - 1] : VERGE],
        [base, -0.009, turn + 0.016, KERB],
        [tar, -0.005, turn, TAR[own]],
      ] as const)
        for (let k = 0; k < 20; k++) {
          const a = (k / 20) * 6.2832,
            b = ((k + 1) / 20) * 6.2832;
          m.tri(put(0, 0, h), put(Math.sin(a) * r, Math.cos(a) * r, h), put(Math.sin(b) * r, Math.cos(b) * r, h), c);
        }
      return;
    }
    const arm = (dx: number, dz: number) => {
        const m = l.find((q) => cx(q % CELLS) === cx(i) + dx && cy(q % CELLS) === cy(i) + dz);
        return m === undefined ? 0 : Math.min(wide(m), mid);
      },
      street = (dx: number, dz: number) => S.road[i + dz * MAP + dx] > 0 && !motor(i + dz * MAP + dx),
      open = (dx: number, dz: number) =>
        !up && inMap(cx(i) + dx, cy(i) + dz) && street(dx, dz) && street(dx, 0) && street(0, dz) && !motor(n);
    if (rough(n)) return;
    let square = false;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const h = arm(sx, 0),
          v = arm(0, sz);
        if (!h || !v) continue;
        if (open(sx, sz)) {
          // Four cells of street in a square make a plaza of tarmac, not four crossroads.
          square = true;
          const q = [
            put(0, 0, -0.005),
            put(sx * 0.5, 0, -0.005),
            put(sx * 0.5, sz * 0.5, -0.005),
            put(0, sz * 0.5, -0.005),
          ];
          tar.quad(q[0], q[1], q[2], q[3], TAR[own]);
          continue;
        }
        const r = Math.min(0.17, 0.495 - Math.max(h, v));
        if (r < 0.01) continue;
        for (const [m, y, o, c] of [
          [base, -0.009, 0.016, KERB],
          [tar, -0.005, 0, TAR[own]],
        ] as const)
          for (let k = 0; k < 6; k++) {
            const pt = (t: number) => {
                const a = (t / 6) * (Math.PI / 2);
                return put(sx * (v + r - Math.cos(a) * (r - o)), sz * (h + r - Math.sin(a) * (r - o)), y);
              },
              t = [put(sx * (v - 0.01), sz * (h - 0.01), y), pt(k), pt(k + 1)];
            m.tri(t[0], t[1], t[2], c);
          }
      }
    if (square && own < 3) this.avenue(put, i, paint);
    const ring = !up && !square && rings[i] > 0;
    if (ring) this.island(put, i, base, tar, paint, solid);
    if (up || square || !paved[i] || own === 3) return;
    const from = ring ? RING.out + 0.012 : reach(n) + 0.035;
    for (let way = 0; way < 4; way++) {
      // On the right half of the street, seen by whoever arrives: a full line for a stop, a broken one to give way.
      const rule = ruleOf(i, way),
        [dx, dz] = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ][way],
        q = l.find((k) => k < CELLS && cx(k) === cx(i) + dx && cy(k) === cy(i) + dz);
      if (q === undefined || rough(q) || ring || rule === 'free' || rule === 'right') continue;
      const w = Math.min(wide(q), mid),
        c = (d: number, s: number) => put(dx * d + dz * s, dz * d - dx * s, 0.0012),
        far = from + 0.108,
        thick = rule === 'yield' ? 0.016 : 0.024,
        step = rule === 'yield' ? 0.045 : w - 0.03;
      for (let s = 0.015; s < w - 0.02; s += step)
        paint.quad(
          c(far, s),
          c(far + thick, s),
          c(far + thick, Math.min(w - 0.015, s + (rule === 'yield' ? 0.028 : step))),
          c(far, Math.min(w - 0.015, s + (rule === 'yield' ? 0.028 : step))),
          WHITE,
        );
    }
    for (const q of l) {
      if (q >= CELLS || S.road[q] === 3 || rough(q)) continue;
      const dx = cx(q) - cx(i),
        dz = cy(q) - cy(i),
        w = Math.min(wide(q), mid);
      for (let o = -w + 0.05; o < w - 0.02; o += 0.09) {
        const c = (d: number, s: number) => put(dx * d - dz * s, dz * d + dx * s, 0.001);
        paint.quad(
          c(from, o - 0.022),
          c(from + 0.085, o - 0.022),
          c(from + 0.085, o + 0.022),
          c(from, o + 0.022),
          WHITE,
        );
      }
    }
  }

  /** Roundabout: a ring of tarmac and, in the middle, what the gardeners made of it. */
  private island(
    put: (u: number, v: number, h: number) => number[],
    i: number,
    base: Mould,
    tar: Mould,
    paint: Mould,
    solid: Mould,
  ) {
    const N = 24,
      on = (k: number, r: number, h: number) => put(Math.sin((k / N) * 6.2832) * r, Math.cos((k / N) * 6.2832) * r, h),
      R = RING.island;
    for (let k = 0; k < N; k++) {
      base.tri(put(0, 0, -0.009), on(k, RING.out + 0.016, -0.009), on(k + 1, RING.out + 0.016, -0.009), KERB);
      tar.tri(put(0, 0, -0.0045), on(k, RING.out, -0.0045), on(k + 1, RING.out, -0.0045), TAR[S.road[i]]);
      // Broken line around the island.
      if (k % 2)
        paint.quad(
          on(k, R + 0.03, 0.001),
          on(k + 1, R + 0.03, 0.001),
          on(k + 1, R + 0.04, 0.001),
          on(k, R + 0.04, 0.001),
          WHITE,
        );
      solid.quad(
        on(k, R + 0.012, -0.01),
        on(k + 1, R + 0.012, -0.01),
        on(k + 1, R, 0.02),
        on(k, R, 0.02),
        MEDIAN,
        false,
      );
      // Lawn up to the kerb. What stands on it: see `Islands` in squares.ts.
      solid.tri(put(0, 0, 0.024), on(k, R, 0.02), on(k + 1, R, 0.02), LAWN, false);
    }
  }

  // --- Railways ----------------------------------------------------------------------------------
  private *railway(stone: Mould, ties: Mould, rails: Mould, solid: Mould): Job {
    const two = (n: number) => (S.rail[n] > 1 ? 1 : 0),
      knot = (n: number) => tracksFrom(n).length > 2,
      road = (c: Spot) => S.road[idx(clampCell(c.x), clampCell(c.z))] > 0,
      piece = (p: number[], from: number, to: number) => {
        if (to - from < 0.05) return;
        const l = this.cuts(p, from, to, (n) => (two(n) ? 0.35 : 0.18), true);
        for (let k = 1; k < l.length; k++) {
          const q = [l[k - 1], l[k]],
            on = road(l[k - 1]) && road(l[k]);
          if (on) {
            this.band(
              stone,
              q,
              (c) => -c.half * 0.88,
              (c) => c.half * 0.88,
              -0.001,
              BOARD,
            );
            continue;
          }
          // The bed: a flat crown of broken stone, a slope on each side, and stones that rolled into the grass.
          this.band(
            stone,
            q,
            (c) => -c.half * 0.8,
            (c) => c.half * 0.8,
            BED,
            STONE,
          );
          for (const s of [-1, 1]) {
            const [a, b] = q.map((c) => [
                this.at(c.x - c.dz * c.half * 0.8 * s, c.z + c.dx * c.half * 0.8 * s, BED, c.up),
                this.at(c.x - c.dz * c.half * 1.04 * s, c.z + c.dx * c.half * 1.04 * s, -0.012, c.up),
              ]),
              n = [-(q[0].dz + q[1].dz) * 0.35 * s, 0.75, (q[0].dx + q[1].dx) * 0.35 * s];
            stone.quad(a[0], b[0], b[1], a[1], EDGE);
            for (let i = stone.n.length - 18; i < stone.n.length; i++) stone.n[i] = n[i % 3];
          }
        }
        // Each kind of track on its own, so that one never slides into the other half way.
        const at = (k: number) => p[Math.max(0, Math.min(p.length - 1, k))];
        for (let k = Math.floor(from + 1e-6); k < to - 1e-6; k++) {
          const pair = two(at(k)) && two(at(k + 1)),
            a = Math.max(from, k),
            b = Math.min(to, k + 1);
          for (const o of pair ? [-TRACK, TRACK] : [0]) this.sleepers(ties, p, a, b, o, road);
          this.steel(p, a, b, rails, pair ? [-TRACK, TRACK] : [0], RAIL);
        }
        this.raise(l, solid);
        this.cross(l, solid, (c) => c.half);
      };
    let done = 0;
    for (const p of stretches(this.tracks, tracksFrom)) {
      if (ties.p.length + rails.p.length - done > 30000) {
        done = ties.p.length + rails.p.length;
        yield;
      }
      const L = p.length - 1,
        ring = p[0] === p[L] && !knot(p[0]),
        way = ring ? [p[L - 2], p[L - 1], ...p, p[1], p[2]] : p;
      if (ring) piece(way, 2, L + 2);
      else
        piece(
          p,
          knot(p[0]) ? 1 : leaves(p[0], p[1]) ? -AFAR : 0,
          L - (knot(p[L]) ? 1 : leaves(p[L], p[L - 1]) ? -AFAR : 0),
        );
    }
    for (const n of this.tracks) {
      const l = tracksFrom(n);
      if (l.length > 2) {
        // Switches: every way through the junction is a curve of its own. A plain crossing only goes straight.
        for (let a = 0; a < l.length; a++)
          for (let b = a + 1; b < l.length; b++) {
            const straight = l[a] + l[b] === 2 * n;
            if (l.length > 3 && !straight) continue;
            const p = [...on(l[a], n).reverse(), n, ...on(l[b], n)],
              k = p.indexOf(n);
            piece(p, k - 1, k + 1);
          }
      } else if (l.length === 1 && !leaves(n, l[0])) {
        // The end of the line: a buffer stop, bolted on the last sleepers.
        const a = Math.atan2(cx(n) - cx(l[0]), cy(n) - cy(l[0])),
          c = [cx(n) + 0.5, cy(n) + 0.5];
        for (const o of S.rail[n] > 1 ? [-TRACK, TRACK] : [0]) {
          const x = c[0] + Math.cos(a) * o - Math.sin(a) * 0.05,
            z = c[1] - Math.sin(a) * o - Math.cos(a) * 0.05;
          for (const s of [-1, 1])
            solid.box(x + Math.cos(a) * s * 0.05, this.y(x, z), z - Math.sin(a) * s * 0.05, 0.016, 0.075, 0.1, a, RUST);
          solid.box(
            x - Math.sin(a) * 0.05,
            this.y(x, z) + 0.05,
            z - Math.cos(a) * 0.05,
            0.17,
            0.035,
            0.02,
            a,
            hue('#c8402f'),
          );
        }
      }
    }
    this.platforms(solid);
  }
  /** Beams of concrete under the rails, square to the track and at the same distance from one another, bend or no bend. */
  private sleepers(m: Mould, p: number[], from: number, to: number, off: number, skip: (c: Spot) => boolean) {
    // Length of the way as it is laid, on this side of the bed.
    const N = 12,
      at = (d: number) => {
        const c = bend(p, d, true);
        return { ...c, x: c.x - c.dz * off, z: c.z + c.dx * off };
      },
      l = Array.from({ length: N + 1 }, (_, i) => at(from + ((to - from) * i) / N)),
      run = [0];
    for (let i = 1; i <= N; i++) run.push(run[i - 1] + Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z));
    const n = Math.max(1, Math.round(run[N] / 0.062));
    for (let i = 0, k = 1; i < n; i++) {
      const s = ((i + 0.5) / n) * run[N];
      while (k < N && run[k] < s) k++;
      const f = (s - run[k - 1]) / (run[k] - run[k - 1] || 1),
        [a, b] = [l[k - 1], l[k]],
        [x, z] = [a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f];
      if (skip({ ...a, x, z })) continue;
      m.box(
        x,
        this.y(x, z) + a.up + (b.up - a.up) * f + BED - 0.006,
        z,
        0.176,
        0.011,
        0.021,
        Math.atan2(a.dx + (b.dx - a.dx) * f, a.dz + (b.dz - a.dz) * f),
        TIE,
      );
    }
  }
  /** Two rails for each track: a foot, a web and a head that trains keep bright. In a street, a groove and nothing else. */
  private steel(p: number[], from: number, to: number, m: Mould, tracks: number[], e: number, laid?: Set<string>) {
    const tram = !!laid,
      l = this.cuts(p, from, to, () => 0, !tram);
    for (let k = 1; k < l.length; k++) {
      if (laid) {
        // Several lines share the same street.
        const key = `${l[k].x.toFixed(2)},${l[k].z.toFixed(2)}`;
        if (laid.has(key)) continue;
        laid.add(key);
      }
      const q = [l[k - 1], l[k]];
      for (const o of tracks)
        for (const g of [-GAUGE, GAUGE]) {
          const flat = (half: number, up: number, c: T.Color) =>
            this.band(
              m,
              q,
              () => o + g - half,
              () => o + g + half,
              up,
              c,
            );
          // Flush with the tarmac: trams all along, trains where a road goes over.
          if (tram || (S.road[idx(clampCell(l[k].x), clampCell(l[k].z))] && Math.abs(l[k].up) < 0.05)) {
            flat(0.013, 0.002, RUST);
            flat(0.007, 0.004, STEEL);
            continue;
          }
          flat(0.0085, e - 0.009, RUST);
          flat(0.0038, e, STEEL);
          for (const s of [-1, 1]) {
            const [a, b] = q.map((c) => {
                const u = o + g + s * 0.0038;
                return [
                  this.at(c.x - c.dz * u, c.z + c.dx * u, e, c.up),
                  this.at(c.x - c.dz * u, c.z + c.dx * u, e - 0.0095, c.up),
                ];
              }),
              n = [-q[1].dz * s, 0.3, q[1].dx * s];
            m.quad(a[0], a[1], b[1], b[0], RUST);
            for (let i = m.n.length - 18; i < m.n.length; i++) m.n[i] = n[i % 3];
          }
        }
    }
  }
  /** Platforms wherever a track runs along a station. */
  private platforms(m: Mould) {
    for (const b of S.buildings.values()) {
      if (b.type !== 'station' || b.st === 1) continue;
      for (let k = 0; k < b.n; k++)
        for (const [x, z, dx, dz] of [
          [b.x + k, b.y - 1, 0, 1],
          [b.x + k, b.y + b.n, 0, -1],
          [b.x - 1, b.y + k, 1, 0],
          [b.x + b.n, b.y + k, -1, 0],
        ]) {
          if (!inMap(x, z) || !S.rail[idx(x, z)] || S.road[idx(x, z)]) continue;
          const half = S.rail[idx(x, z)] > 1 ? 0.33 : 0.16,
            w = 0.5 - half,
            X = x + 0.5 + dx * (0.5 - w / 2),
            Z = z + 0.5 + dz * (0.5 - w / 2),
            a = dx ? Math.PI / 2 : 0,
            y = this.y(X, Z) - 0.05;
          m.box(X, y, Z, 1, 0.1, w, a, hue('#c9c3b4'));
          m.box(X - dx * (w / 2 - 0.03), y + 0.1, Z - dz * (w / 2 - 0.03), 1, 0.003, 0.02, a, hue('#f0c33c'));
        }
    }
  }
}
const clampCell = (v: number) => Math.max(0, Math.min(MAP - 1, Math.floor(v)));
const rim = (i: number) => cx(i) === 0 || cy(i) === 0 || cx(i) === MAP - 1 || cy(i) === MAP - 1;
/** Does the way that comes from `next` go over the edge here? One that runs along the edge stays on the map. */
const leaves = (i: number, next: number) =>
  rim(i) && !inMap(2 * cx(i) - cx(next % CELLS), 2 * cy(i) - cy(next % CELLS));
/** A way that leaves the region runs on until the haze swallows it. */
const AFAR = 46.5;
/** Depth from which a tunnel is roofed over. */
const PORTAL = -0.55;
/** Width of the concrete that runs along the top of a trench. */
const COPING = 0.05;
/** Half-width of the box of a junction. */
const reach = (n: number) => Math.max(...ways(n).map((q) => Math.min(wide(q), wide(n))));
/** The next cells of a track away from a junction, as far as there is no doubt. */
function on(a: number, from: number): number[] {
  const l = [a];
  for (let was = from, k = 0; k < 2; k++) {
    const at = l[l.length - 1],
      next = tracksFrom(at);
    if (next.length !== 2) break;
    const to = next.find((n) => n !== was)!;
    was = at;
    l.push(to);
  }
  return l;
}
const cellsLong = (p: number[]) => {
  let L = 0;
  for (let k = 1; k < p.length; k++) L += Math.abs(cx(p[k]) - cx(p[k - 1])) + Math.abs(cy(p[k]) - cy(p[k - 1]));
  return L;
};
