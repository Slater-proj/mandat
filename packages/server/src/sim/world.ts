import type { AnnalDTO, FxDTO, Goal, Plu, Stance, UnitDTO, UnitKind } from '@mandat/shared';
import {
  type BType,
  BUILDINGS,
  CELLS,
  calendar,
  cx,
  cy,
  type HistoryDTO,
  idx,
  inMap,
  MAP,
  type NewsDTO,
  type NewsKind,
  type ServiceKey,
  TICKS_PER_DAY,
  type TripDTO,
  WATER,
  type Weather,
} from '@mandat/shared';
import { type Brain, newBrain } from './brain.ts';
import { migrate2, type Save } from './migrate.ts';
import { Rng } from './rng.ts';
import { RoadNet } from './roads.ts';
import { generateTerrain } from './terrain.ts';

export type Act =
  | 'sleep'
  | 'work'
  | 'study'
  | 'eat'
  | 'shop'
  | 'leisure'
  | 'worship'
  | 'social'
  | 'clinic'
  | 'crime'
  | 'protest'
  | 'campaign'
  | 'home'
  | 'jail'
  | 'arrive'
  | 'brawl'
  | 'shelter';
export interface Memory {
  d: number;
  t: string;
  v: number;
}
export interface Agent {
  id: number;
  first: string;
  last: string;
  sex: 0 | 1;
  born: number;
  city: number;
  home: number;
  job: number;
  title: string;
  wage: number;
  edu: number;
  money: number;
  car: boolean;
  faith: number;
  devotion: number;
  hobby: number;
  tr: { amb: number; soc: number; hon: number; agr: number; con: number; cha: number };
  op: number[];
  need: { energy: number; food: number; social: number; fun: number; faith: number; health: number };
  mood: number;
  trust: number;
  partner: number;
  parents: number[];
  kids: number[];
  friends: [number, number][];
  mem: Memory[];
  gang: number;
  jail: number;
  record: number;
  act: Act;
  at: number;
  next: number;
  since: number;
  why: [string, number][];
  workDay: number;
  vote: string;
  /** Learning: habits, last perceived situation, well-being and gain at the time of the last choice. */
  hab: number[];
  lf: number[] | null;
  lw: number;
  lr: number;
  lq: number;
}
export interface Building {
  id: number;
  type: BType;
  x: number;
  y: number;
  lv: number;
  v: number;
  city: number;
  on: boolean;
  why: string;
  fire: number;
  born: number;
  road: number;
  cash: number;
  owner: number;
  res: number[];
  work: number[];
  /** seed, style, decade, floors, strength */ g: number;
  s: number;
  e: number;
  f: number;
  hp: number;
}
export interface Unit {
  id: number;
  k: UnitKind;
  city: number;
  x: number;
  y: number;
  h: number;
  hp: number;
  base: number;
  cd: number;
  tx: number;
  ty: number;
  mode: 'base' | 'route' | 'combat' | 'raid' | 'back';
}
export interface War {
  id: number;
  a: number;
  b: number;
  goal: Goal;
  start: number;
  fatigue: [number, number];
  land: [number, number];
  dead: [number, number];
  losses: [number, number];
  siege: [number, number];
  took: number[];
  asked: number;
}
export interface Persona {
  eco: number;
  security: number;
  social: number;
  tradition: number;
  liberty: number;
  honest: number;
  skill: number;
}
export interface Deputy {
  agent: number;
  name: string;
  competence: number;
  honesty: number;
  loyalty: number;
  ambition: number;
  active: boolean;
  taxes: boolean;
  policies: boolean;
}
export interface Crisis {
  id: number;
  key: string;
  until: number;
  data: Record<string, number | string>;
}
export interface Candidate {
  id: number;
  player: number;
  name: string;
  promises: string[];
  push: number;
  poll: number;
}
export interface Gang {
  id: number;
  name: string;
  x: number;
  y: number;
  power: number;
  members: number[];
}
export interface City {
  id: number;
  name: string;
  x: number;
  y: number;
  founded: boolean;
  linked: boolean;
  player: number;
  mayorAgent: number;
  mayorName: string;
  persona: Persona;
  money: number;
  income: Record<string, number>;
  expense: Record<string, number>;
  taxes: { income: number; property: number; business: number };
  policies: string[];
  school: string;
  schooled: number;
  cover: Partial<Record<ServiceKey, number>>;
  pop: number;
  homeless: number;
  adults: number;
  employed: number;
  kids: number;
  seniors: number;
  jobs: number;
  cap: number;
  cars: number;
  mood: number;
  trust: number;
  crime: number;
  crimes: number;
  pollution: number;
  edu: number;
  health: number;
  traffic: number;
  power: [number, number];
  water: [number, number];
  demand: [number, number, number];
  prisonCap: number;
  prisoners: number;
  mafia: { name: string; power: number; pact: boolean };
  gangs: Gang[];
  secret: number;
  dirt: number;
  scandals: number;
  deputy: Deputy;
  crises: Crisis[];
  cool: Record<string, number>;
  electionDay: number;
  candidates: Candidate[];
  promises: string[];
  mandate: number;
  mandateStart: number;
  bankruptDays: number;
  relations: number[];
  history: HistoryDTO;
  boost: number;
  land: number;
  buzz: number;
  axis: { bx: number; by: number };
  brain: Brain;
  plu: Plu;
  tech: { done: string[]; cur: string; pts: number; rate: number };
  stance: Stance;
  rally: [number, number] | null;
  strikes: number[];
  mines: number[];
  allies: number[];
  rancor: number[];
  truce: number;
  alert: number;
  shelter: number;
  annals: AnnalDTO[];
  lessons: Record<string, number>;
  trial: { t: string; day: number; v: number; ref: number } | null;
}
export interface Player {
  id: number;
  name: string;
  salt: string;
  hash: string;
  city: number;
  reputation: number;
  terms: number;
  lastSeen: number;
  lastReal: number;
  snap: Record<string, number> | null;
  anchor: number[];
  home: number;
  job: string;
  fund: number;
  ban: number;
  cool: Record<string, number>;
}
export interface Contract {
  id: number;
  key: string;
  title: string;
  desc: string;
  need: string;
  stat: string;
  reward: number;
  days: number;
  until: number;
  winner: number;
  bids: Record<number, number>;
  scores: Record<number, number>;
}

const LAYERS = ['height', 'tree', 'road', 'zone', 'owner', 'wall'] as const;

export class World {
  tick = 0;
  seed: number;
  rng: Rng;
  nextId = 1;
  height!: Uint8Array;
  tree!: Uint8Array;
  road = new Uint8Array(CELLS);
  zone = new Uint8Array(CELLS);
  owner = new Uint8Array(CELLS); /** 0 nothing, otherwise rampart strength (1 to 100) */
  wall = new Uint8Array(CELLS);
  at = new Int32Array(CELLS); // id of the building standing on the cell
  pollution = new Float32Array(CELLS);
  value = new Float32Array(CELLS);
  traffic = new Float32Array(CELLS);
  danger = new Float32Array(CELLS);
  cover: Record<ServiceKey, Uint8Array>;
  agents = new Map<number, Agent>();
  buildings = new Map<number, Building>();
  cities: City[] = [];
  players: Player[] = [];
  contracts: Contract[] = [];
  units = new Map<number, Unit>();
  wars: War[] = [];
  news: NewsDTO[] = [];
  weather: { kind: Weather; temp: number; wind: number; until: number } = {
    kind: 'clear',
    temp: 14,
    wind: 0.4,
    until: 0,
  };
  roads: RoadNet;
  // --- transient data, broadcast then emptied by the network layer ---
  trips = new Map<number, TripDTO>();
  newTrips: TripDTO[] = [];
  dirtyCells = new Set<number>();
  dirtyBuildings = new Set<number>();
  removed: number[] = [];
  freshNews: NewsDTO[] = [];
  fx: FxDTO[] = [];
  bVersion = 1;
  private typeCache = new Map<string, Building[]>();
  private typeVersion = 0;

  constructor(seed: number, blank = false) {
    this.seed = seed;
    this.rng = new Rng(seed);
    const mk = () => new Uint8Array(CELLS);
    this.cover = {
      police: mk(),
      fire: mk(),
      health: mk(),
      edu: mk(),
      leisure: mk(),
      green: mk(),
      faith: mk(),
      transit: mk(),
    };
    this.roads = new RoadNet(this);
    if (!blank) {
      const t = generateTerrain(this.rng);
      this.height = t.height;
      this.tree = t.tree;
      this.sites = t.sites;
    }
  }
  sites: { x: number; y: number }[] = [];

  get day() {
    return Math.floor(this.tick / TICKS_PER_DAY);
  }
  get cal() {
    return calendar(this.tick);
  }
  id() {
    return this.nextId++;
  }
  age(a: Agent) {
    return Math.floor((this.day - a.born) / 24);
  }
  name(a: Agent) {
    return `${a.first} ${a.last}`;
  }
  isWater(i: number) {
    return this.height[i] < WATER;
  }

  say(city: number, kind: NewsKind, text: string, o: { x?: number; y?: number; big?: boolean; who?: number } = {}) {
    const n: NewsDTO = { id: this.id(), tick: this.tick, city, kind, text, ...o };
    this.news.push(n);
    this.freshNews.push(n);
    // Major events are kept for long, daily life less so.
    if (this.news.length > 900) {
      let cut = 250;
      this.news = this.news.filter((x) => x.big || cut-- <= 0);
      if (this.news.length > 800) this.news.splice(0, 200);
    }
  }
  touch(i: number) {
    this.dirtyCells.add(i);
  }
  setRoad(i: number, lv: number) {
    this.road[i] = lv;
    this.tree[i] = 0;
    this.zone[i] = 0;
    this.wall[i] = 0;
    this.touch(i);
    this.roads.bump();
  }

  /** Buildings of a city by type (index cached as long as nothing changes). */
  of(city: number, type: BType): Building[] {
    if (this.typeVersion !== this.bVersion) {
      this.typeCache.clear();
      this.typeVersion = this.bVersion;
      for (const b of this.buildings.values()) {
        const k = b.city + b.type;
        let l = this.typeCache.get(k);
        if (!l) this.typeCache.set(k, (l = []));
        l.push(b);
      }
    }
    return this.typeCache.get(city + type) ?? [];
  }
  footprint(x: number, y: number, size: number) {
    const r: number[] = [];
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) r.push(idx(x + dx, y + dy));
    return r;
  }
  /** Road cell serving a footprint, or -1. */
  roadBeside(x: number, y: number, size: number): number {
    for (let k = 0; k < size; k++)
      for (const [a, b] of [
        [x + k, y + size],
        [x + size, y + k],
        [x + k, y - 1],
        [x - 1, y + k],
      ])
        if (inMap(a, b) && this.road[idx(a, b)]) return idx(a, b);
    return -1;
  }
  addBuilding(city: number, type: BType, x: number, y: number): Building {
    const def = BUILDINGS[type],
      cells = this.footprint(x, y, def.size);
    const b: Building = {
      id: this.id(),
      type,
      x,
      y,
      lv: 1,
      v: this.rng.int(0, 5),
      city,
      on: type === 'hall',
      why: '',
      fire: 0,
      born: this.day,
      road: this.roadBeside(x, y, def.size),
      cash: 0,
      owner: 0,
      res: [],
      work: [],
      hp: 100,
      ...this.design(city, type, 1),
    };
    if (def.size > 1) {
      const m = Math.round(cells.reduce((s, i) => s + this.height[i], 0) / cells.length);
      for (const i of cells) this.height[i] = m;
    }
    for (const i of cells) {
      this.at[i] = b.id;
      this.tree[i] = 0;
      this.wall[i] = 0;
      if (def.cat !== 'zone') this.zone[i] = 0;
      this.touch(i);
    }
    this.buildings.set(b.id, b);
    this.bVersion++;
    this.dirtyBuildings.add(b.id);
    return b;
  }
  /** Design of a new or renovated building: unique seed, planning style, period, number of floors. */
  design(city: number, type: BType, lv: number) {
    const r = this.rng,
      p = this.cities[city]?.plu ?? { style: 0, height: 3, green: 1 };
    // Some owners do as they please: the city keeps its surprises.
    const s = r.chance(0.88) ? p.style : r.int(0, 4),
      e = Math.floor(this.cal.year / 10) * 10,
      c = this.cities[city],
      grand = c ? Math.min(1, c.pop / 900) : 0;
    const f =
      type === 'res'
        ? lv === 1
          ? r.int(1, 2)
          : lv === 2
            ? r.int(3, 5) + (p.green === 0 ? 1 : 0)
            : r.int(8, 11) + Math.round(grand * 5)
        : type === 'com'
          ? lv === 1
            ? r.int(1, 2)
            : lv === 2
              ? r.int(3, 4)
              : r.int(10, 14) + Math.round(grand * 8)
          : lv;
    return { g: r.int(1, 1e6), s, e, f };
  }
  removeBuilding(b: Building) {
    for (const i of this.footprint(b.x, b.y, BUILDINGS[b.type].size)) {
      this.at[i] = 0;
      this.touch(i);
    }
    for (const id of b.res) {
      const a = this.agents.get(id);
      if (a) a.home = 0;
    }
    for (const id of b.work) {
      const a = this.agents.get(id);
      if (a) {
        a.job = 0;
        a.title = '';
        a.wage = 0;
      }
    }
    this.buildings.delete(b.id);
    this.bVersion++;
    this.dirtyBuildings.delete(b.id);
    this.removed.push(b.id);
  }
  cap(b: Building) {
    return b.type === 'res' ? BUILDINGS.res.cap[b.lv - 1] : 0;
  }
  jobsOf(b: Building) {
    const j = BUILDINGS[b.type].jobs;
    return j[Math.min(b.lv, j.length) - 1];
  }
  cellOf(b: Building) {
    return idx(b.x, b.y);
  }
  /** Citizens of a city. */
  *people(city: number) {
    for (const a of this.agents.values()) if (a.city === city) yield a;
  }
}

const b64 = (a: Uint8Array | Float32Array | Int32Array) =>
  Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
export const encodeLayer = b64;

export function serialize(w: World): string {
  return JSON.stringify({
    v: 3,
    tick: w.tick,
    seed: w.seed,
    rng: w.rng.state,
    nextId: w.nextId,
    sites: w.sites,
    layers: Object.fromEntries(LAYERS.map((l) => [l, b64(w[l])])),
    traffic: b64(w.traffic),
    pollution: b64(w.pollution),
    value: b64(w.value),
    danger: b64(w.danger),
    cover: Object.fromEntries(Object.entries(w.cover).map(([k, v]) => [k, b64(v)])),
    agents: [...w.agents.values()],
    buildings: [...w.buildings.values()],
    cities: w.cities,
    players: w.players,
    contracts: w.contracts,
    units: [...w.units.values()],
    wars: w.wars,
    news: w.news,
    weather: w.weather,
  });
}
export function deserialize(json: string): World {
  const d = JSON.parse(json);
  if (d.v === 1) migrate1(d);
  if (d.v === 2) migrate2(d);
  if (d.v !== 3) throw new Error(`Version de sauvegarde inconnue : ${d.v}`);
  const w = new World(d.seed, true);
  const u8 = (s: string) => new Uint8Array(Buffer.from(s, 'base64')),
    f32 = (s: string) => new Float32Array(u8(s).buffer);
  Object.assign(w, {
    tick: d.tick,
    nextId: d.nextId,
    sites: d.sites,
    cities: d.cities,
    players: d.players,
    contracts: d.contracts,
    news: d.news,
    weather: d.weather,
  });
  w.rng.state = d.rng;
  for (const l of LAYERS) w[l] = u8(d.layers[l]);
  w.traffic = f32(d.traffic);
  w.pollution = f32(d.pollution);
  w.value = f32(d.value);
  w.danger = f32(d.danger);
  for (const k of Object.keys(d.cover)) w.cover[k as ServiceKey] = u8(d.cover[k]);
  for (const a of d.agents) w.agents.set(a.id, a);
  for (const b of d.buildings as Building[]) {
    w.buildings.set(b.id, b);
    for (const i of w.footprint(b.x, b.y, BUILDINGS[b.type].size)) w.at[i] = b.id;
  }
  for (const u of d.units) w.units.set(u.id, u);
  w.wars = d.wars;
  w.roads.bump();
  return w;
}
/** v1 (0.1) to v2 (0.2): brains, planning, research, army, player roots. */
function migrate1(d: Save) {
  d.v = 2;
  d.units = [];
  d.wars = [];
  d.layers.wall = b64(new Uint8Array(CELLS));
  const n = d.cities.length;
  for (const a of d.agents) Object.assign(a, { hab: [], lf: null, lw: 0, lr: 0, lq: 0 });
  for (const b of d.buildings)
    Object.assign(b, {
      g: ((b.id * 7919) % 999983) + 1,
      s: b.id % 5,
      e: 2020,
      f: b.type === 'res' ? [1, 4, 10][b.lv - 1] : b.type === 'com' ? [1, 3, 12][b.lv - 1] : b.lv,
      hp: 100,
    });
  for (const c of d.cities) Object.assign(c, cityV2(n, c.id));
  for (const p of d.players) Object.assign(p, playerV2(n));
}
export const cityV2 = (n: number, id: number) => ({
  brain: newBrain(),
  plu: { style: id % 5, height: 3, green: 1 } as Plu,
  tech: { done: [], cur: 'grid', pts: 0, rate: 0 },
  stance: 'guard' as Stance,
  rally: null,
  strikes: [],
  mines: [],
  allies: [],
  rancor: Array(n).fill(0),
  truce: 0,
  alert: 0,
  shelter: 0,
  annals: [],
  lessons: {},
  trial: null,
});
export const playerV2 = (n: number) => ({
  anchor: Array(n).fill(0) as number[],
  home: -1,
  job: 'association',
  fund: 0,
  ban: 0,
  cool: {} as Record<string, number>,
});
export const unitDTO = (u: Unit): UnitDTO => ({
  i: u.id,
  k: u.k,
  c: u.city,
  x: Math.round(u.x * 100) / 100,
  y: Math.round(u.y * 100) / 100,
  h: Math.round(u.hp),
});
export { cx, cy, idx, inMap, MAP };
