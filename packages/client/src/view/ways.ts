/** Roads, viaducts and railways as real geometry: kerbs, lanes, junctions with rounded corners, switches, platforms. */
import { CELLS, cx, cy, DECK, idx, inMap, type LineDTO, MAP, WATER } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { bend, covered, paved, RISE, rings, type Spot, stretches, survey, tracksFrom, ways } from './bends.ts';
import type { Job } from './errands.ts';
import { RING } from './manners.ts';

const hue = (c: string) => new T.Color(c);
const PAVE = [hue('#c4c1b6'), hue('#cfcabd')],
  KERB = hue('#8f8b80'),
  VERGE = hue('#9d9678'),
  TAR = [hue('#5c5f63'), hue('#5c5f63'), hue('#5c5f63'), hue('#474a4f')],
  WHITE = hue('#e6e6e2'),
  MEDIAN = hue('#c9cdd0'),
  STONE = hue('#a39c8f'),
  EDGE = hue('#8d867a'),
  BOARD = hue('#7d6a52'),
  TIE = hue('#5f4b3a'),
  STEEL = hue('#c3c8cc'),
  RUST = hue('#4a4540'),
  CONCRETE = hue('#bdbab2'),
  SHADE = hue('#96938b'),
  LAWN = hue('#7f9f4e'),
  SHRUB = hue('#4d7038'),
  FLOWERS = ['#d8574a', '#f0c33c', '#e9e4ec', '#a86bb0', '#e58a3a'].map(hue);
/** Half-width of a street, an avenue, a motorway. */
const HALF = [0, 0.258, 0.336, 0.436];
/** Half-gauge, and distance from the middle of a double track to each of its tracks. */
const GAUGE = 0.052;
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
  constructor(
    /** Height of roads and tracks. */
    private y: Height,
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
    this.ties = mesh(5);
    this.rails = mesh(6);
    this.solid = mesh(0, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    this.solid.castShadow = true;
  }
  /** Reads the network again. Bends must be known before the ground is levelled for them. */
  survey() {
    const s = survey();
    this.roads = s.roads;
    this.tracks = s.tracks;
    const mark = (p: number[], half: number, rail: boolean) => {
      for (let d = 0; d <= p.length - 1; d += 0.34) {
        const q = bend(p, d, rail);
        if (q.up > 0.3) continue;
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
  /** Rails and roads vanish together when one looks underground. */
  far(zoom: number) {
    this.ties.visible = zoom < 50;
  }

  /** Lays everything again, stretch by stretch; the old streets stay until the new ones are all there. */
  *build(lines: LineDTO[]): Job {
    const base = new Mould(),
      tar = new Mould(),
      paint = new Mould(),
      solid = new Mould();
    // A long street weighs more than a dead end: slices are counted in triangles.
    let done = 0;
    const heavy = () => {
      const n = base.p.length + tar.p.length + paint.p.length;
      if (n - done < 30000) return false;
      done = n;
      return true;
    };
    this.pavement(base);
    yield;
    for (const p of stretches(this.roads, ways)) {
      this.stretch(p, base, tar, paint, solid);
      if (heavy()) yield;
    }
    for (const n of this.roads) {
      this.junction(n, base, tar, paint, solid);
      if (heavy()) yield;
    }
    // No scrap of grass is left between four cells of street, even where a bend passes through them.
    for (const n of this.roads) {
      if (n >= CELLS || cx(n) === MAP - 1 || cy(n) === MAP - 1) continue;
      if ([1, MAP, MAP + 1].some((d) => !S.road[n + d])) continue;
      const q = [
        [0.7, 0.7],
        [1.3, 0.7],
        [1.3, 1.3],
        [0.7, 1.3],
      ].map(([a, b]) => this.at(cx(n) + a, cy(n) + b, -0.005));
      tar.quad(q[0], q[1], q[2], q[3], TAR[S.road[n]]);
    }
    yield;
    const stone = new Mould(),
      ties = new Mould(),
      rails = new Mould();
    yield* this.railway(stone, ties, rails, solid);
    // Trams run in the street: a groove in the tarmac and nothing else.
    const laid = new Set<string>();
    for (const l of lines) if (l.k === 'tram') this.steel(l.p, 0, cellsLong(l.p), rails, [-TRACK, TRACK], 0.03, laid);
    const ready: [T.Mesh, T.BufferGeometry][] = [];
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
  /** Paving stones between the street and the plots, all over the cell. */
  private pavement(m: Mould) {
    for (const i of this.roads) {
      if (i >= CELLS || !paved[i] || S.h[i] < WATER || S.road[i] === 3) continue;
      const x = cx(i),
        z = cy(i),
        c = PAVE[S.road[i] > 1 ? 1 : 0],
        out = this.elbow(i);
      for (let a = 0; a < 2; a++)
        for (let b = 0; b < 2; b++) {
          if (out && a === (out[0] + 1) / 2 && b === (out[1] + 1) / 2) {
            // Outside of a bend: the kerb turns with the street, grass takes the corner.
            const e = (k: number, r: number) =>
              this.at(
                x + 0.5 + out[0] * r * Math.cos((k * Math.PI) / 12),
                z + 0.5 + out[1] * r * Math.sin((k * Math.PI) / 12),
                -0.012,
              );
            for (let k = 0; k < 6; k++) {
              const l = [e(k, 0), e(k, 0.4999), e(k + 1, 0.4999), e(k + 1, 0)];
              if (out[0] * out[1] > 0) l.reverse();
              m.quad(l[0], l[1], l[2], l[3], c);
            }
            continue;
          }
          const [u, v] = [x + a / 2, z + b / 2],
            q = (s: number, t: number) =>
              this.at(u + s * 0.5 * (s ? 0.9998 : 0), v + t * 0.5 * (t ? 0.9998 : 0), -0.012);
          m.quad(q(0, 0), q(0, 1), q(1, 1), q(1, 0), c);
        }
    }
  }
  /** Outer side of a street that turns here with nothing built around the corner. */
  private elbow(i: number): [number, number] | null {
    const x = cx(i),
      z = cy(i),
      road = (a: number, b: number) => inMap(x + a, z + b) && S.road[idx(x + a, z + b)] > 0,
      h = [road(-1, 0), road(1, 0)],
      v = [road(0, -1), road(0, 1)];
    if (h[0] === h[1] || v[0] === v[1]) return null;
    const a = h[0] ? 1 : -1,
      b = v[0] ? 1 : -1;
    for (const [p, q] of [
      [a, 0],
      [0, b],
      [a, b],
    ])
      if (inMap(x + p, z + q) && S.at[idx(x + p, z + q)]) return null;
    return [a, b];
  }
  /** Cross-sections of a stretch, closer together where it bends. */
  private cuts(p: number[], from: number, to: number, half: (n: number) => number, rail = false): Cut[] {
    const l: Cut[] = [];
    for (let d = from; ; ) {
      const q = bend(p, d, rail),
        k = Math.max(0, Math.min(p.length - 2, Math.floor(d))),
        t = Math.max(0, Math.min(1, d - k)),
        s = t * t * (3 - 2 * t);
      l.push({ ...q, d, half: half(p[k]) * (1 - s) + half(p[k + 1]) * s });
      if (d >= to - 1e-6) return l;
      const e = bend(p, Math.min(to, d + 0.5), rail);
      d = Math.min(to, d + (Math.abs(e.dx * q.dz - e.dz * q.dx) > 0.01 ? 0.167 : 0.5));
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
      if (c.up > 0.05) row[0][1] = row[2][1] = row[1][1] = this.y(c.x, c.z) + e + c.up;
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
        if (c.up > 0.05) r[1] = this.y(c.x, c.z) + e + c.up;
        return r;
      };
      m.quad(q(a, off - half), q(b, off - half), q(b, off + half), q(a, off + half), k);
    }
  }
  private stretch(p: number[], base: Mould, tar: Mould, paint: Mould, solid: Mould) {
    const L = p.length - 1,
      lv = (n: number) => (n >= CELLS ? 3 : S.road[n]),
      half = (n: number) => (n >= CELLS ? HALF[3] - 0.03 : HALF[lv(n)]),
      ring = p[0] === p[L],
      // A ring reads past its own start, so that the seam bends like the rest.
      way = ring ? [p[L - 2], p[L - 1], ...p, p[1], p[2]] : p,
      o = ring ? 2 : 0,
      out = (n: number) => ways(n).length < 2 && n < CELLS && rim(n),
      from = o - (!ring && out(p[0]) ? AFAR : 0),
      to = o + L + (!ring && out(p[L]) ? AFAR : 0),
      l = this.cuts(way, from, to, half),
      open = (c: Cut) => !paved[idx(clampCell(c.x), clampCell(c.z))];
    // Verge in the open, kerb everywhere, tarmac on top.
    let run: Cut[] = [];
    for (const c of [...l, null]) {
      if (c && open(c) && c.up < 0.05) {
        run.push(c);
        continue;
      }
      if (c && run.length) run.push(c);
      if (run.length > 1)
        this.band(
          base,
          run,
          (q) => -q.half - 0.06,
          (q) => q.half + 0.06,
          -0.013,
          VERGE,
        );
      run = [];
    }
    this.band(
      base,
      l,
      (c) => -c.half - 0.016,
      (c) => c.half + 0.016,
      -0.009,
      KERB,
    );
    for (let k = 1; k < l.length; k++) {
      const n = way[Math.max(0, Math.min(way.length - 1, Math.round((l[k - 1].d + l[k].d) / 2)))];
      this.band(
        tar,
        [l[k - 1], l[k]],
        (c) => -c.half,
        (c) => c.half,
        -0.005,
        TAR[lv(n)],
      );
    }
    this.marks(way, o, L, paint, lv, ring);
    this.raise(l, solid);
  }
  /** Lines on the tarmac, stopped short of the junctions. */
  private marks(p: number[], o: number, L: number, m: Mould, lv: (n: number) => number, ring: boolean) {
    const clear = (n: number) => (ring || ways(n).length < 3 ? 0 : reach(n) + 0.17),
      a = o + clear(p[o]),
      b = o + L - clear(p[o + L]);
    if (b - a < 0.2) return;
    // One run per kind of road.
    for (let k = o; k < o + L; ) {
      const kind = Math.min(lv(p[k]), lv(p[k + 1])) || 1;
      let e = k + 1;
      while (e < o + L && (Math.min(lv(p[e]), lv(p[e + 1])) || 1) === kind) e++;
      const s = Math.max(a, k),
        t = Math.min(b, e);
      k = e;
      if (t - s < 0.2) continue;
      const line = (off: number, w: number, c: T.Color) =>
        this.band(
          m,
          this.cuts(p, s, t, () => 0),
          () => off - w,
          () => off + w,
          0.001,
          c,
        );
      if (kind === 1) this.dashes(m, p, s, t, 0, 0.009, 0.14, 0.26, 0.001, WHITE);
      else if (kind === 2) {
        line(-0.018, 0.007, WHITE);
        line(0.018, 0.007, WHITE);
      } else {
        line(0, 0.022, MEDIAN);
        for (const q of [-1, 1]) {
          line(q * 0.385, 0.007, WHITE);
          this.dashes(m, p, s, t, q * 0.2, 0.007, 0.16, 0.36, 0.001, WHITE);
        }
      }
    }
  }
  /** What holds a bridge or a viaduct: deck, parapets, embankments and piers. */
  private raise(l: Cut[], m: Mould) {
    const T0 = 0.075,
      wet = (c: Cut) => S.h[idx(clampCell(c.x), clampCell(c.z))] < WATER;
    let pier = -9;
    for (let k = 1; k < l.length; k++) {
      const a = l[k - 1],
        b = l[k];
      if (a.up < 0.02 && b.up < 0.02 && !(wet(a) || wet(b))) continue;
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
  /** Rounded corners where streets meet, crossings for walkers, and the end of a cul-de-sac. */
  private junction(n: number, base: Mould, tar: Mould, paint: Mould, solid: Mould) {
    const l = ways(n),
      i = n % CELLS,
      up = n >= CELLS,
      x = cx(i) + 0.5,
      z = cy(i) + 0.5,
      own = up ? 3 : S.road[i],
      e = up ? (S.span[i] / DECK) * RISE : 0,
      put = (u: number, v: number, h: number) => this.at(x + u, z + v, h, e);
    if (l.length === 2) return;
    if (l.length < 2) {
      if (rim(i)) return;
      // Turning circle.
      for (const [m, h, r, c] of [
        [base, -0.009, HALF[own] + 0.016, KERB],
        [tar, -0.005, HALF[own], TAR[own]],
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
        return m === undefined ? 0 : Math.min(HALF[m >= CELLS ? 3 : S.road[m]], HALF[own]);
      },
      wide = (dx: number, dz: number) => !up && inMap(cx(i) + dx, cy(i) + dz) && S.road[i + dz * MAP + dx] > 0;
    let square = false;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const h = arm(sx, 0),
          v = arm(0, sz);
        if (!h || !v) continue;
        if (wide(sx, sz)) {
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
    const ring = !up && !square && rings[i] > 0;
    if (ring) this.island(put, i, base, tar, paint, solid);
    if (up || square || !paved[i] || own === 3) return;
    const from = ring ? RING.out + 0.012 : reach(n) + 0.035;
    for (const q of l) {
      if (q >= CELLS || S.road[q] === 3) continue;
      const dx = cx(q) - cx(i),
        dz = cy(q) - cy(i),
        w = Math.min(HALF[S.road[q]], HALF[own]);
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
      solid.quad(on(k, R, 0.02), on(k + 1, R, 0.02), on(k + 1, R * 0.45, 0.042), on(k, R * 0.45, 0.042), LAWN, false);
      solid.tri(put(0, 0, 0.048), on(k, R * 0.45, 0.042), on(k + 1, R * 0.45, 0.042), LAWN, false);
      // A ring of flowers, of the colour this gardener likes.
      if (k % 2 === 0) {
        const c = on(k + 0.5, R * 0.68, 0.03);
        solid.box(c[0], c[1], c[2], 0.022, 0.018, 0.022, k, FLOWERS[(i * 7 + (k >> 1) * (i % 3)) % FLOWERS.length]);
      }
    }
    const [x, y, z] = put(0, 0, 0.045);
    if (i % 3 === 0) {
      // Stone needle.
      solid.box(x, y, z, 0.06, 0.02, 0.06, 0.4, CONCRETE);
      solid.box(x, y + 0.02, z, 0.026, 0.2, 0.026, 0.4, CONCRETE);
    } else if (i % 3 === 1) {
      // Clipped shrubs.
      for (let k = 0; k < 3; k++)
        solid.box(
          x + Math.sin(k * 2.1) * 0.035,
          y,
          z + Math.cos(k * 2.1) * 0.035,
          0.04,
          0.05 + k * 0.015,
          0.04,
          k,
          SHRUB,
        );
    } else {
      // Basin.
      solid.box(x, y, z, 0.1, 0.022, 0.1, 0.8, CONCRETE);
      solid.box(x, y + 0.0225, z, 0.082, 0.001, 0.082, 0.8, hue('#5aa3bf'));
      solid.box(x, y, z, 0.02, 0.07, 0.02, 0, CONCRETE);
    }
  }

  // --- Railways ----------------------------------------------------------------------------------
  private *railway(stone: Mould, ties: Mould, rails: Mould, solid: Mould): Job {
    const two = (n: number) => (S.rail[n] > 1 ? 1 : 0),
      knot = (n: number) => tracksFrom(n).length > 2,
      piece = (p: number[], from: number, to: number) => {
        if (to - from < 0.05) return;
        const l = this.cuts(p, from, to, (n) => (two(n) ? 0.35 : 0.18), true),
          road = (c: Spot) => S.road[idx(clampCell(c.x), clampCell(c.z))] > 0;
        for (let k = 1; k < l.length; k++) {
          const q = [l[k - 1], l[k]],
            on = road(l[k - 1]) && road(l[k]);
          if (!on)
            this.band(
              stone,
              q,
              (c) => -c.half,
              (c) => c.half,
              -0.006,
              EDGE,
            );
          this.band(
            stone,
            q,
            (c) => -c.half * 0.88,
            (c) => c.half * 0.88,
            -0.001,
            on ? BOARD : STONE,
          );
        }
        // Each kind of track on its own, so that one never slides into the other half way.
        for (let k = Math.max(0, Math.floor(from + 1e-6)); k < to - 1e-6; k++) {
          const pair = two(p[k]) && two(p[Math.min(p.length - 1, k + 1)]),
            a = Math.max(from, k),
            b = Math.min(to, k + 1);
          for (const o of pair ? [-TRACK, TRACK] : [0])
            this.dashes(
              ties,
              p,
              a,
              b,
              o,
              0.1,
              0.045,
              (b - a) / Math.max(1, Math.round((b - a) / 0.1)),
              0.001,
              TIE,
              true,
              (c) => !road(c),
            );
          this.steel(p, a, b, rails, pair ? [-TRACK, TRACK] : [0], 0.012);
        }
        this.raise(l, solid);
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
      else piece(p, knot(p[0]) ? 1 : rim(p[0]) ? -AFAR : 0, L - (knot(p[L]) ? 1 : rim(p[L]) ? -AFAR : 0));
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
      } else if (l.length === 1 && !rim(n)) {
        // The end of the line: a buffer stop.
        const a = Math.atan2(cx(n) - cx(l[0]), cy(n) - cy(l[0])),
          c = [cx(n) + 0.5, cy(n) + 0.5];
        for (const o of S.rail[n] > 1 ? [-TRACK, TRACK] : [0]) {
          const x = c[0] + Math.cos(a) * o + Math.sin(a) * 0.12,
            z = c[1] - Math.sin(a) * o + Math.cos(a) * 0.12;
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
  /** Two rails for each track, bright on a dark foot. */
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
      for (const o of tracks)
        for (const g of [-GAUGE, GAUGE]) {
          this.band(
            m,
            [l[k - 1], l[k]],
            () => o + g - 0.013,
            () => o + g + 0.013,
            tram ? 0.002 : e - 0.006,
            RUST,
          );
          this.band(
            m,
            [l[k - 1], l[k]],
            () => o + g - 0.007,
            () => o + g + 0.007,
            tram ? 0.004 : e,
            STEEL,
          );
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
/** A way that leaves the region runs on until the haze swallows it. */
const AFAR = 46.5;
/** Half-width of the box of a junction. */
const reach = (n: number) =>
  Math.max(...ways(n).map((q) => Math.min(HALF[q >= CELLS ? 3 : S.road[q]], HALF[n >= CELLS ? 3 : S.road[n]])));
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
