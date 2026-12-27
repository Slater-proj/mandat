/**
 * Work that waits for a machine: what to do in this town, where, and how far it has gone. The ground says it (`drive/
 * soil.ts`), the server checks it (`HANDWORK`, sim/hands.ts). Every machine has something of its own to do.
 */
import {
  BUILDINGS,
  type BuildingDTO,
  CONDEMNED,
  cx,
  cy,
  HAND_SITE,
  HANDWORK,
  HIGHWAY,
  heapOf,
  idx,
  inMap,
  isTrack,
  MAP,
  pitOf,
  type RuinDTO,
  stageOf,
  stretchOf,
  taken,
  UNMOWN,
} from '@mandat/shared';
import * as T from 'three';
import { covered, type Pole, type Progress, streets, under } from '../drive/roadwork.ts';
import { COAT, SITE, type Soil, type Stone } from '../drive/soil.ts';
import type { Machine } from '../drive/specs.ts';
import { isGod, S } from '../state.ts';
import { craned } from './rise.ts';
import type { View } from './view.ts';

export type ChoreKind = 'road' | 'street' | 'track' | 'lawn' | 'rubble' | 'pit' | 'lift' | 'wreck';
/** Name of the job, machine that does it best, what to do with it, and what is said once it is over. */
export const CHORES: Record<ChoreKind, { name: string; machine: Machine; how: string; done: string }> = {
  road: {
    name: 'Construire une rue',
    machine: 'grader',
    how: 'Suivez le cordeau : niveler, poser l’enrobé, rouler, tracer',
    done: 'La rue est prête à ouvrir',
  },
  street: {
    name: 'Refaire une chaussée',
    machine: 'roller',
    how: 'L’enrobé est chaud : passez le rouleau partout, vibration en marche',
    done: 'La chaussée est refaite',
  },
  track: {
    name: 'Goudronner un chemin de terre',
    machine: 'grader',
    how: 'Rabotez le chemin à la niveleuse, puis passez le rouleau',
    done: 'Le chemin est devenu une rue',
  },
  lawn: {
    name: 'Faucher une friche',
    machine: 'tractor',
    how: 'Baissez la faucheuse, lancez la prise de force et avancez au pas',
    done: 'L’herbe est coupée',
  },
  rubble: {
    name: 'Évacuer des gravats',
    machine: 'wheeler',
    how: 'Chargez le camion et sortez-le par le bord du terrain, ou poussez les gravats hors de la parcelle',
    done: 'La parcelle est dégagée',
  },
  pit: {
    name: 'Creuser des fondations',
    machine: 'shovel',
    how: 'Creusez à l’intérieur du tracé blanc et chargez la terre dans le camion',
    done: 'La fouille est prête : les maçons prennent la suite',
  },
  lift: {
    name: 'Lever des matériaux',
    machine: 'crane',
    how: 'Accrochez une palette, levez-la et posez-la sur le bâtiment en chantier',
    done: 'Tout est en haut : l’équipe a de quoi travailler',
  },
  wreck: {
    name: 'Abattre un immeuble délabré',
    machine: 'shovel',
    how: 'Attaquez les murs par le haut : ce qui ne tient plus tombe',
    done: 'Il est condamné : le reste partira avec les camions',
  },
};
export interface Chore {
  k: ChoreKind;
  /** Building or heap it is about, or a cell of street or grass. */
  id: number;
  /** Middle of it, on the map. */
  x: number;
  z: number;
  /** What the list says of it. */
  what: string;
  /** Street to build: its first point is the street it leaves, then where it ends, on the map. */
  line?: [number, number][];
}
/** Largest plot that leaves room to work around it. */
const ROOM = 6;
/** The town looks after its own buildings; a private owner has a builder. */
const ours = (b: BuildingDTO) => BUILDINGS[b.type].cat !== 'zone' || !!b.l;
const mid = (q: { x: number; y: number; n: number }) => ({ x: q.x + q.n / 2, z: q.y + q.n / 2 });
/** What a machine could do on this building now. */
export function choreOf(b: BuildingDTO, city: number): Chore | null {
  if (b.city !== city || b.n > ROOM || b.type === 'hall') return null;
  const name = BUILDINGS[b.type].name.toLowerCase(),
    of = (k: ChoreKind): Chore => ({ k, id: b.id, ...mid(b), what: name });
  if (b.st === 2 && !b.l) return of('wreck');
  if (!b.site || !ours(b)) return null;
  if (b.site.k === 'new' && b.site.phase === 0) return of('pit');
  return (b.site.phase === 2 || b.site.phase === 3) && craned(b) ? of('lift') : null;
}
/** Cells of a new street in one visit. */
const REACH = 5;
/** A street that would lead from cell `i` straight into open ground, in the direction `dx, dy`. */
function lane(i: number, dx: number, dy: number, city: number): Chore | null {
  const [x, y] = [cx(i), cy(i)],
    open = (a: number, b: number) => {
      if (!inMap(a, b)) return false;
      const j = idx(a, b);
      return S.owner[j] === city + 1 && !S.at[j] && !S.road[j] && !S.rail[j] && !S.wall[j] && !S.span[j];
    };
  for (let k = 1; k <= REACH; k++) {
    const [a, b] = [x + dx * k, y + dy * k];
    if (!open(a, b) || S.tree[idx(a, b)]) return null;
    // A street needs ground that rises gently, and no other street right beside it.
    if (Math.abs(S.h[idx(a, b)] - S.h[idx(a - dx, b - dy)]) > 0 || S.h[idx(a, b)] < 3) return null;
    for (const s of [1, -1]) {
      const [p, q] = [a + dy * s, b + dx * s];
      if (!inMap(p, q) || (S.road[idx(p, q)] && k > 1)) return null;
    }
  }
  const mid = (REACH + 1) / 2;
  return {
    ...{ k: 'road', id: i, x: x + 0.5 + dx * mid, z: y + 0.5 + dy * mid, what: '' },
    line: [
      [x + 0.5, y + 0.5],
      [x + 0.5 + dx * REACH, y + 0.5 + dy * REACH],
    ],
  };
}
const crossing = (i: number) =>
  [1, -1, MAP, -MAP].filter((d) => inMap(cx(i) + (d % MAP), cy(i) + Math.trunc(d / MAP)) && S.road[i + d]).length > 2;
/** The best jobs of the town, two of each kind at most, those around `x, z` first. */
export function waiting(city: number, x: number, z: number): Chore[] {
  const out: (Chore & { d: number })[] = [],
    far = (a: number, b: number) => Math.hypot(a - x, b - z),
    add = (c: Chore | null, less = 0) => c && out.push({ ...c, d: far(c.x, c.z) - less });
  for (const b of S.buildings.values()) add(choreOf(b, city));
  for (const q of S.wild.ruins)
    if (q.n <= ROOM && S.owner[idx(q.x, q.y)] === city + 1)
      add({ k: 'rubble', id: q.i, ...mid(q), what: BUILDINGS[q.t].name.toLowerCase() });
  for (let i = 0; i < S.owner.length; i++) {
    if (S.owner[i] !== city + 1) continue;
    const at = (k: ChoreKind, what: string, less: number) =>
      add({ k, id: i, x: cx(i) + 0.5, z: cy(i) + 0.5, what }, less);
    if (S.road[i] && S.road[i] < HIGHWAY && !taken(S.span[i])) {
      // A crossing belongs to no street: the job is the stretch that leads to it.
      if (crossing(i)) continue;
      if (!isTrack(S.surf[i]))
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          add(lane(i, a, b, city));
      if (isTrack(S.surf[i])) at('track', 'terre battue', 0);
      else if (stageOf(S.surf[i]) > 0) at('street', '', S.surf[i] / 4);
    } else if (S.lawn[i] >= UNMOWN && !S.at[i] && !S.road[i] && S.tree[i] < 2) at('lawn', '', S.lawn[i] / 8);
  }
  out.sort((a, b) => a.d - b.d);
  const l: Chore[] = [];
  for (const k of Object.keys(CHORES) as ChoreKind[]) {
    // Two jobs of a kind are two different places.
    const first: Chore[] = [];
    for (const c of out)
      if (c.k === k && first.length < 2 && first.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 8)) first.push(c);
    l.push(...first);
  }
  return l;
}

/** Half width of the lanes of a street and of an avenue, and of a track: what the roller has to cover. */
const LANES = [0, 0.25, 0.33];
const TRACKS = 0.17;
/** Is this point on the lanes of its cell? `X, Z`: on the map. */
export function onLanes(X: number, Z: number): boolean {
  const [a, b] = [Math.floor(X), Math.floor(Z)];
  if (!inMap(a, b)) return false;
  const i = idx(a, b),
    [u, v] = [X - a - 0.5, Z - b - 0.5],
    h = isTrack(S.surf[i]) ? TRACKS : (LANES[S.road[i]] ?? 0);
  if (!h) return false;
  if (Math.abs(u) <= h && Math.abs(v) <= h) return true;
  return (
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const
  ).some(
    ([p, q]) => inMap(a + p, b + q) && S.road[idx(a + p, b + q)] && u * p + v * q > 0 && Math.abs(u * q + v * p) <= h,
  );
}

/** A square of lime powder `n` cells wide, cut in short lengths that follow the ground. */
function chalk(n: number): T.Mesh {
  const p: number[] = [],
    ix: number[] = [],
    [near, far, w] = [0.06, n - 0.06, 0.011],
    parts = Math.ceil(n * 40);
  for (const [a, b, c, d] of [
    [near, near, 1, 0],
    [near, far, 1, 0],
    [near, near, 0, 1],
    [far, near, 0, 1],
  ])
    for (let k = 0; k <= parts; k++) {
      const t = (k / parts) * (far - near),
        // Poured by hand: neither quite straight nor quite even.
        wide = w * (0.8 + 0.35 * Math.abs(Math.sin(k * 1.7 + a * 9)));
      p.push(a + c * t - d * wide, 0, b + d * t - c * wide, a + c * t + d * wide, 0, b + d * t + c * wide);
      const o = p.length / 3 - 2;
      if (k) ix.push(o - 2, o - 1, o, o, o - 1, o + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      p.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(ix);
  const m = new T.Mesh(
    g,
    new T.MeshLambertMaterial({ color: '#f1efe8', side: T.DoubleSide, transparent: true, opacity: 0.85 }),
  );
  m.receiveShadow = true;
  return m;
}
/** What the server is told of the work done by hand, see `earth` in protocol.ts. */
interface Report {
  m?: number[];
  l?: number[];
  c?: number[];
  s?: [number, number][];
  w?: number[];
  u?: [number, number, number][];
}
/** How far a street has come, all steps together, and what to do now. */
export function roadStep(p: Progress): { done: number; tip: string } {
  const [g, a, r, l] = [p.graded / 0.85, p.paved / 0.72, p.rolled / 0.6, p.lined / 0.5].map((v) => Math.min(1, v));
  return {
    done: g * 0.25 + a * 0.35 + r * 0.3 + l * 0.1,
    tip:
      a < 1 && g < 1
        ? `1. Nivelez entre les deux traits de chaux : la lame suit le cordeau (${Math.round(g * 100)} %)`
        : a < 1
          ? `2. Finisseur : posez l’enrobé en deux passages (${Math.round(a * 100)} %)`
          : r < 1
            ? `3. Compacteur : roulez partout, vibration en marche (${Math.round(r * 100)} %)`
            : l < 1
              ? `4. Traceuse : l’axe au milieu (${Math.round(l * 100)} %)`
              : '5. Si vous voulez, plantez des poteaux le long. Puis terminez le chantier',
  };
}
/** The job the player came for, on their site: it sets the scene, then measures what was done. */
export class Duty {
  /** Heaps of rubble of the site, turned into earth and stones one can push, with the volume they had. */
  private heaps: { q: RuinDTO; vol: number }[] = [];
  /** Cells the job is about, counted row by row from the corner of the site. */
  private cells: number[] = [];
  private pallets: Stone[] = [];
  /** Pallets set down on the building, and since when. */
  private up = new Map<Stone, number>();
  loads = 0;
  /** Building whose plot is open to the machines. */
  readonly pit: number = 0;
  constructor(
    private v: View,
    private soil: Soil,
    readonly x0: number,
    readonly z0: number,
    readonly chore: Chore | null,
  ) {
    const mine = (i: number) => isGod() || S.owner[i] === (S.me?.city ?? -1) + 1,
      inside = (i: number) => cx(i) >= x0 && cy(i) >= z0 && cx(i) < x0 + SITE && cy(i) < z0 + SITE,
      own = (i: number) => (cy(i) - z0) * HAND_SITE + cx(i) - x0,
      k = chore?.k;
    // Wherever one digs, the rubble that lies there is rubble.
    for (const q of S.wild.ruins) {
      if (!Duty.whole(q, x0, z0) || !mine(idx(q.x, q.y))) continue;
      const vol = heapOf(q.n, q.lv) / 1000;
      soil.heap(q.x - x0, q.y - z0, q.n, vol);
      this.heaps.push({ q, vol });
      v.life.ruins.gone.add(q.i);
    }
    if (!chore) return;
    if (k === 'street' || k === 'track') {
      const l = new Set(stretchOf(chore.id, S.road, S.surf).filter((i) => inside(i) && mine(i) && !taken(S.span[i])));
      // Only what is worn is done again: nobody lays tarmac on a new street.
      for (const i of l) if (i !== chore.id && !isTrack(S.surf[i]) && !stageOf(S.surf[i])) l.delete(i);
      this.cells = [...l].map(own);
      soil.spread(k === 'street' ? COAT.hot : COAT.rough, (x, z) => {
        const [X, Z] = [x0 + x, z0 + z];
        return inMap(Math.floor(X), Math.floor(Z)) && l.has(idx(Math.floor(X), Math.floor(Z))) && onLanes(X, Z);
      });
    } else if (k === 'lawn') {
      for (let n = 0; n < HAND_SITE ** 2; n++) {
        const i = idx(x0 + (n % HAND_SITE), z0 + Math.floor(n / HAND_SITE));
        if (mine(i) && S.lawn[i] >= UNMOWN / 2 && !S.at[i] && !S.road[i] && S.tree[i] < 2) this.cells.push(n);
      }
    } else if (k === 'pit') {
      this.pit = chore.id;
      v.raze(chore.id);
      const b = this.b!;
      this.lime = chalk(b.n);
      this.lime.position.set(b.x, 0, b.y);
      v.scene.add(this.lime);
    }
  }
  /** Line of lime around the pit to dig: it lies on the ground, wherever the ground goes. */
  private lime: T.Mesh | null = null;
  private limed = -1;
  private trace() {
    const m = this.lime,
      s = this.soil;
    if (!m || this.limed === s.version) return;
    this.limed = s.version;
    const p = m.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++)
      p.setY(i, s.y(m.position.x - this.x0 + p.getX(i), m.position.z - this.z0 + p.getZ(i)) + 0.004);
    p.needsUpdate = true;
    m.geometry.computeBoundingSphere();
  }
  /** Is this plot entirely on the site, with room around it? */
  static whole = (q: { x: number; y: number; n: number }, x0: number, z0: number) =>
    q.x > x0 && q.y > z0 && q.x + q.n < x0 + SITE && q.y + q.n < z0 + SITE;
  private get b() {
    return this.chore ? S.buildings.get(this.chore.id) : undefined;
  }
  /** Materials wait beside the building, on the first free places given. */
  stock(free: [number, number][]) {
    if (this.chore?.k !== 'lift') return;
    for (const [x, z] of free) {
      for (const [a, b] of [
        [-0.17, -0.17],
        [0.17, -0.17],
        [-0.17, 0.17],
        [0.17, 0.17],
      ]) {
        if (this.pallets.length >= HANDWORK.loads) return;
        const s = this.soil.pallet(x + a, z + b);
        if (s) this.pallets.push(s);
      }
    }
  }
  /** Called at each step of the site: a pallet let go above the building stays on its last floor. */
  step(dt: number): boolean {
    this.trace();
    const b = this.chore?.k === 'lift' ? this.b : undefined;
    if (!b) return false;
    let fresh = false;
    for (const s of this.pallets) {
      const since = this.up.get(s);
      if (since !== undefined) {
        // The crew takes it from there.
        if (since + dt > 4) this.soil.stones.splice(this.soil.stones.indexOf(s) >>> 0, 1);
        this.up.set(s, since + dt);
        continue;
      }
      const [X, Z] = [this.x0 + s.x, this.z0 + s.z];
      if (s.held || X < b.x || Z < b.y || X > b.x + b.n || Z > b.y + b.n) continue;
      const floor = this.v.yBase(b.x, b.y, b.n) + (this.v.decks.get(b.id)?.h ?? this.v.tall(b));
      if (s.y > floor + s.r * 0.6) continue;
      Object.assign(s, { held: true, vx: 0, vy: 0, vz: 0, y: floor + s.r * 0.55, q: [0, 0, 0, 1] });
      this.up.set(s, 0);
      this.loads++;
      fresh = true;
    }
    return fresh;
  }
  /** How far the job has gone, from 0 to 1: at one, the town takes it as done. `down`: share of the building brought down. */
  progress(down = 0): number {
    const c = this.chore,
      l = this.cells;
    if (!c) return 0;
    const mean = (f: (n: number) => number) => (l.length ? l.reduce((s, n) => s + Math.min(1, f(n)), 0) / l.length : 0);
    if (c.k === 'street' || c.k === 'track') {
      const { done } = this.soil.coated();
      return mean((n) => done[n] / HANDWORK.rolled);
    }
    if (c.k === 'lawn') {
      const cut = this.soil.shorn();
      return mean((n) => cut[n] / HANDWORK.mown);
    }
    if (c.k === 'rubble') {
      const h = this.heaps.find((o) => o.q.i === c.id);
      return h ? Math.min(1, this.taken(h) / HANDWORK.cleared) : 0;
    }
    const b = this.b;
    if (!b) return 0;
    if (c.k === 'pit') return Math.min(1, this.dug(b) / pitOf(b.n));
    return c.k === 'lift' ? this.loads / Math.max(1, this.pallets.length) : Math.min(1, down / CONDEMNED);
  }
  private taken({ q, vol }: { q: RuinDTO; vol: number }) {
    return Math.max(0, 1 - this.soil.lying(q.x - this.x0, q.y - this.z0, q.n) / vol);
  }
  private dug(b: BuildingDTO) {
    return this.soil.dugOut(b.x - this.x0, b.y - this.z0, b.n) * 1000;
  }
  /** Cells whose earth belongs to a heap that is still there: the map keeps drawing the heap, not what was pushed. */
  *kept(): Generator<number> {
    for (const h of this.heaps) {
      if (this.taken(h) >= HANDWORK.cleared) continue;
      for (let y = 0; y < h.q.n; y++)
        for (let x = 0; x < h.q.n; x++) yield (h.q.y + y - this.z0) * HAND_SITE + h.q.x + x - this.x0;
    }
  }
  /** What the server is told. */
  report(poles: readonly Pole[] = []): Report {
    const { done } = this.soil.coated(),
      cut = this.soil.shorn(),
      all = [...Array(HAND_SITE ** 2).keys()],
      m = all.filter((n) => done[n] >= HANDWORK.rolled),
      l = all.filter((n) => cut[n] >= HANDWORK.mown),
      c = this.heaps.filter((h) => this.taken(h) >= HANDWORK.cleared).map((h) => h.q.i),
      b = this.b,
      dug = b && this.pit ? Math.min(5000, Math.round(this.dug(b))) : 0,
      wide = covered(this.soil),
      s = streets(this.soil).filter(([n]) => wide[n] >= HANDWORK.paved),
      w = poles.length > 1 ? under(poles) : [];
    return {
      ...(s.length && { s }),
      ...(w.length && { w }),
      ...(m.length && { m }),
      ...(l.length && { l }),
      ...(c.length && { c }),
      ...(b && (dug || this.loads) ? { u: [[b.id, dug, this.loads]] as [number, number, number][] } : {}),
    };
  }
  dispose() {
    for (const h of this.heaps) this.v.life.ruins.gone.delete(h.q.i);
    if (this.pit) this.v.raze(this.pit, false);
    this.lime?.removeFromParent();
    this.lime?.geometry.dispose();
  }
}
/** Corner of the site that shows a job best, on a map `MAP` cells wide. */
export const cornerOf = (x: number, z: number): [number, number] => [
  Math.max(0, Math.min(MAP - SITE, Math.round(x) - SITE / 2)),
  Math.max(0, Math.min(MAP - SITE, Math.round(z) - SITE / 2)),
];
