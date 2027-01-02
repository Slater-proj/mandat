/** State received from the server plus UI state. The client never invents a game rule: it displays and asks. */

import type { CounselDTO, GameDTO, RouteDTO, RouteKind, SagaDTO, ShapedDTO, SkyDTO, TwinDTO } from '@mandat/shared';
import {
  type AgentDTO,
  type Brush,
  BUILDINGS,
  type BuilderDTO,
  type BuildingDTO,
  type BuildingInfoDTO,
  CELL,
  CELLS,
  type CityDTO,
  type ClientMsg,
  type Command,
  type ContractDTO,
  CRAFT_IDS,
  type CraftId,
  climbs,
  craftLevel,
  type DemoDTO,
  type EcoDTO,
  type FeatId,
  type ForestPlan,
  type FurnitureKey,
  type FxDTO,
  featOf,
  firmOfTruck,
  GUEST,
  HAUL_HUES,
  type HaulerDTO,
  type HouseCmd,
  isLorry,
  isTruck,
  type LineDTO,
  lorryOf,
  MAP,
  type MarketDTO,
  type MeDTO,
  type Net,
  type NewsDTO,
  type Options,
  type PaperDTO,
  type Pass,
  type PersonLine,
  type PlaceDTO,
  type PlayMode,
  type PlunderDTO,
  type Raze,
  type ReportDTO,
  type ScenarioId,
  type ServerMsg,
  type Shape,
  type TagDTO,
  TICKS_PER_DAY,
  type TreatyDTO,
  type TripDTO,
  truckOf,
  UNMOWN,
  type UnitDTO,
  type WarDTO,
  type WeatherDTO,
  type Weave,
  type WildDTO,
  type WrathDTO,
  ZONES,
} from '@mandat/shared';
import { useEffect, useState } from 'preact/hooks';
import { guess, type Lang } from './lang/index.ts';
import type { Verdict } from './view/bench.ts';
import { PAINTS } from './view/depot.ts';
import { depart, type Journey, journey, keyOf, ownerOf } from './view/journeys.ts';
import { heed, type Run } from './view/sirens.ts';

export type PanelId =
  | 'city'
  | 'budget'
  | 'politics'
  | 'laws'
  | 'charter'
  | 'region'
  | 'citizens'
  | 'shadow'
  | 'news'
  | 'settings'
  | 'urbanisme'
  | 'lab'
  | 'defense'
  | 'histoire'
  | 'exil'
  | 'desk'
  | 'me'
  | 'economy'
  | 'nature'
  | 'transport'
  | 'wheel'
  | 'rescue'
  | 'quests'
  | 'crafts'
  | 'needs'
  | 'world';
export type Tool =
  | { k: 'road'; level: 1 | 2 | 3 }
  | { k: 'zone'; zone: number }
  | { k: 'build'; type: string }
  | { k: 'bulldoze'; only: Raze }
  | { k: 'brush'; mode: Brush }
  | { k: 'net'; net: Net }
  | { k: 'tree' }
  | { k: 'annex' }
  | { k: 'mend' }
  /** Rectangle: small houses to replace by blocks of flats. */
  | { k: 'densify' }
  /** Rectangle: what may be felled there. */
  | { k: 'forest'; v: ForestPlan }
  | { k: 'wall' }
  | { k: 'rail'; two: boolean }
  | { k: 'exit' }
  /** A village of its own, away from the town. */
  | { k: 'hamlet' }
  | { k: 'minefield' }
  | { k: 'route' }
  | { k: 'quarterPaint'; id: number }
  | { k: 'rally' }
  | { k: 'survey' }
  | { k: 'strike' }
  | { k: 'nuke' }
  | { k: 'power'; type: string };
/** Displayed unit: previous and next position, heading, smoothed altitude. */
export interface UnitView extends UnitDTO {
  px: number;
  py: number;
  at: number;
  a: number;
  up: number;
  /** Where it was last drawn, and the second it last moved. */
  X: number;
  Y: number;
  Z: number;
  go: number;
}
const u8 = () => new Uint8Array(CELLS);
export const S = {
  status: 'offline' as 'offline' | 'login' | 'live',
  error: '',
  me: null as MeDTO | null,
  /** How much of the town is built on arrival, 0 to 1. Nothing is worth looking at before 1. */
  waking: 1,
  /** Cell of the street whose sheet is open, -1 when there is none. */
  street: -1,
  tick: 0,
  ms: 0,
  /** Name of the game that runs, and list of all of them once asked for. */
  game: '',
  games: null as GameDTO[] | null,
  /** Main menu open. */
  menu: false,
  /** Hour of the sun, season, and hours per real second, as of `skyAt`. */
  sky: [12, 1, 0] as SkyDTO,
  skyAt: 0,
  speed: 1,
  h: u8(),
  tree: u8(),
  /** Cells that have just lost their trees, and when, in seconds: read by shock.ts. */
  bare: new Map<number, number>(),
  road: u8(),
  zone: u8(),
  /** Most floors allowed on each plot, 0 for the rules of the town; and what the land is worth, once asked for. */
  tall: u8(),
  worth: null as Uint8Array | null,
  owner: u8(),
  wall: u8(),
  flora: u8(),
  burn: u8(),
  /** Radioactive dust on the ground, 0 to 250. */
  fallout: u8(),
  /** District of each cell, 0 for none. */
  quarter: u8(),
  /** Ground shaped by the machines, cell by cell (see `DIG`), and how many times it changed. */
  digs: new Map<number, number[]>(),
  /** Day of these works: the grass comes back. */
  dugOn: new Map<number, number>(),
  shapes: 0,
  /** State of the streets: see `TRACK`. */ surf: u8(),
  /** Choices for the forests and stumps, height of the lawns: see nature.ts. */ wood: u8(),
  lawn: u8(),
  market: null as MarketDTO | null,
  /** Disaster under way or on its way, and the tick its position was given for. */
  wrath: null as WrathDTO | null,
  /** Named places of the region: ranges, lakes, rivers. */
  places: [] as PlaceDTO[],
  /** Goes up when a stream has moved. */
  courses: 0,
  wrathAt: 0,
  /** Tab of the economy panel. */
  ecoTab: 'life' as 'life' | 'market' | 'ground' | 'deals',
  saga: { era: 'dawn', since: 0, log: [], dim: 0, lost: [], firsts: {}, salvos: [] } as SagaDTO,
  rail: u8(),
  span: u8(),
  over: u8(),
  flow: u8(),
  net: u8(),
  /** Bus or tram line being drawn, stop after stop. `id`: existing line being changed. */
  /** `held`: position of the stop taken in hand, waiting for its new place, or -1. */
  route: { k: 'bus' as RouteKind, id: 0, stops: [] as number[], held: -1 },
  /** Last district painted, and what colours the map on behalf of an open panel. */
  painted: 0,
  tint: '' as '' | 'routes' | 'quarters',
  /** Answer of the adviser. */
  counsel: null as CounselDTO | 'wait' | null,
  lines: [] as LineDTO[],
  haulers: [] as HaulerDTO[],
  builders: [] as BuilderDTO[],
  /** Lorry whose sheet is open, or 0. */
  lorry: 0,
  wild: {
    heat: [],
    herds: [],
    crews: [],
    planes: [],
    calls: [],
    marches: [],
    squats: [],
    gatherings: [],
    sights: [],
    stars: [],
    wrecks: [],
    hulks: [],
    heaps: [],
    ruins: [],
    hamlets: [],
    flood: 0,
    dry: 0,
    snow: 0,
    ice: 0,
    lore: { now: null, marks: [] },
  } as WildDTO,
  options: {} as Options,
  treaties: [] as TreatyDTO[],
  plunder: { loot: [], spoils: [] } as PlunderDTO,
  online: [] as { name: string; mode: PlayMode; city: number; admin: boolean }[],
  motd: '',
  /** Messages between players, and answers of the administration console. */
  shouts: [] as { who: string; text: string }[],
  console: [] as { text: string; ok: boolean }[],
  /** Settings of the editing tools: brush, laying or removing, converting existing roads. `quote`: estimated price. */
  edit: {
    size: 4,
    /** Floors allowed on the ground being zoned, 0 to follow the rules of the town. */
    floors: 0,
    force: 2,
    remove: false,
    swap: false,
    quote: 0,
    shape: 'corner' as Shape,
    bend: 3,
    turn: false,
    pass: 'auto' as Pass,
    /** Road laid out point by point: on or off, points, the chosen one, and how the line runs through them. */
    draft: { on: false, nodes: [] as number[], sel: -1, weave: 'smooth' as Weave },
    /** Height wanted by the tools that flatten; -1: that of the ground where the hand comes down. */
    to: -1,
    /** The next touch reads a height instead of digging. */
    probe: false,
  },
  /** How the next public building is paid: at once, by instalments, or overbilled. */
  deal: '' as '' | 'plan' | 'rig',
  /** Furniture being placed at home, with its rotation. `n`: index of an item being moved. */
  placing: null as { k: FurnitureKey; r: 0 | 1; n: number } | null,
  /** Combat scars, display only. */ scar: u8(),
  units: new Map<number, UnitView>(),
  /** Commanding the army on the map: chosen units, order waiting for a place, box drawn with a finger. */
  command: false,
  sel: new Set<number>(),
  verb: '' as '' | 'move' | 'attack' | 'patrol' | 'enter',
  lasso: false,
  /** Buildings removed lately, so that their fall can be drawn. */
  fallen: new Map<number, BuildingDTO>(),
  crowd: [] as number[],
  /** Building where each vehicle stands, by owner and kind: see view/kerb.ts. */
  rest: new Map<number, number>(),
  /** What everybody looks like, see shared/wardrobe.ts. */
  looks: new Map<number, number>(),
  wars: [] as WarDTO[],
  lapse: false,
  fresh: new Map<number, number>(),
  chat: { id: 0, wait: false, l: [] as { me: boolean; text: string; v?: number }[] },
  at: new Int32Array(CELLS),
  buildings: new Map<number, BuildingDTO>(),
  /** Trips as they are shown, see view/journeys.ts. */
  trips: new Map<number, Journey>(),
  /** Emergency vehicles on show, see view/sirens.ts. */
  runs: new Map<number, Run>(),
  cities: [] as CityDTO[],
  contracts: [] as ContractDTO[],
  news: [] as NewsDTO[],
  weather: { kind: 'clear', temp: 15, wind: 0.4, dir: 0.6, next: [] } as WeatherDTO,
  report: null as ReportDTO | null,
  /** Scene of the story put aside for later. */
  later: '',
  /** Craft shown in the tree, and the new level being celebrated. */
  craft: 'build' as CraftId,
  /** Which tab the panel of crafts opens on, once. */
  shelf: 0,
  /** Question asked to the digital twin of the city, and its answer. */
  twin: null as { of: string; r: TwinDTO | null } | null,
  glory: null as { k?: CraftId; level: number } | null,
  agent: null as AgentDTO | null,
  building: null as BuildingInfoDTO | null,
  people: { list: [] as PersonLine[], total: 0 },
  eco: null as EcoDTO | null,
  demo: null as DemoDTO | null,
  /** Building, day it was born, and so on: the town whose film is on. */
  growth: null as { city: number; lots: number[] } | null,
  film: -1,
  /** Local newspaper of the last city asked for, and what the server understood of a speech being typed. */
  papers: { city: -1, l: [] as PaperDTO[] },
  grasp: { text: '', theme: '', side: 0, p: 0 },
  layerId: '',
  layer: null as Uint8Array | null,
  panel: '' as PanelId | '',
  tool: null as Tool | null,
  toasts: [] as { id: number; text: string; bad: boolean }[],
  follow: 0,
  /** Whom the mouse rests on, and where on the screen. */
  tag: null as { id: number; x: number; y: number } | null,
  viewCity: 0,
  /** Test of the machine: under way, then its answer. */
  /** Square being composed: shown on the map before anybody pays for it. */
  draft: null as { id: number; look: number } | null,
  bench: null as { done: number; text: string; verdict: Verdict | null } | null,
  opts: {
    shadows: true,
    dayNight: true,
    sound: true,
    volume: 0.6,
    look: -1,
    lang: guess(),
    ...JSON.parse(localStorage.getItem('mandat.opts') ?? '{}'),
  } as {
    shadows: boolean;
    dayNight: boolean;
    lang: Lang;
    /** The edges of the screen push the map. */
    edge?: boolean;
    /** Seen from the ground: speed of the look, look up by pulling, wider or narrower eye, head that bobs. */
    sense?: number;
    invert?: boolean;
    fov?: number;
    bob?: boolean;
    /** On machines: SAE levers, helps for beginners, lesson on the screen. */
    sae?: boolean;
    assist?: boolean;
    lesson?: boolean;
    /** Picture of the map: -1 as the graphics card allows, 0 low, 1 medium, 2 ultra. */
    look: number;
    sound: boolean;
    volume: number;
    deep?: number;
  },
};
let alarmed = '';
const urgent = (w: WildDTO) =>
  `${w.calls.map((q) => `${q.i}${q.d.length}`)}/${w.crews.map((k) => `${k.i}${k.b}${k.r ?? 0}`)}/${w.marches.map((m) => `${m.i}${m.v}${m.l}${m.b}${m.w.length > 0}`)}/${w.squats.map((s) => `${s.b}${s.n}${s.v}`)}/${w.gatherings.map((g) => `${g.i}${g.w.length > 0}`)}/${w.sights.map((s) => `${s.i}${s.at}${s.w.length > 0}`)}/${w.stars.map((s) => `${s.i}${Math.round(s.f[0] / 4)}${s.g.length}${s.e}${s.m}${s.b}`)}`;
type Hook =
  'draft' | 'wild' | 'green' | 'rest' | 'fx' | 'noise' | 'map' | 'reset' | 'layer' | 'tool' | 'news' | 'slow' | 'tag';
const hooks = new Map<Hook, ((x?: unknown) => void)[]>(),
  subs = new Set<() => void>();
export const on = (h: Hook, f: (x?: never) => void) => {
  const g = f as (x?: unknown) => void;
  hooks.set(h, [...(hooks.get(h) ?? []), g]);
  return () => void hooks.set(h, hooks.get(h)?.filter((q) => q !== g) ?? []);
};
export const fire = (h: Hook, x?: unknown) =>
  hooks.get(h)?.forEach((f) => {
    f(x);
  });
let queued = false;
export function notify() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      for (const f of subs) f();
    });
  }
}
export function useS() {
  const [, f] = useState(0);
  useEffect(() => {
    const g = () => f((n) => n + 1);
    subs.add(g);
    return () => {
      subs.delete(g);
    };
  }, []);
  return S;
}
export const myCity = (): CityDTO | undefined => (S.me && S.me.city >= 0 ? S.cities[S.me.city] : undefined);
export const seenCity = (): CityDTO | undefined => S.cities[S.viewCity] ?? S.cities[0];

let ws: WebSocket | null = null,
  seq = 1,
  cred: { name: string; pass: string; cityName?: string; mode?: PlayMode; quest?: ScenarioId } | null = null,
  retry = 0;
export const send = (m: ClientMsg) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
};
export const cmd = (c: Command) => send({ t: 'cmd', n: seq++, cmd: c });
const asked = new Map<number, (ok: boolean, taken?: boolean) => void>();
/** A command whose answer matters to the caller. The message itself is shown as for any other. */
export const ask = (c: Command, then: (ok: boolean, taken?: boolean) => void) => {
  asked.set(seq, then);
  cmd(c);
};
export const house = (c: HouseCmd) => send({ t: 'house', n: seq++, cmd: c });
export const power = (k: string, x: number, y: number) => send({ t: 'power', n: seq++, k, x, y });
export const isGod = () => S.me?.mode === 'god';
let tid = 1;
export function toast(text: string, bad = false) {
  if (!text) return;
  const id = tid++;
  S.toasts = [...S.toasts.slice(-3), { id, text, bad }];
  notify();
  setTimeout(() => {
    S.toasts = S.toasts.filter((t) => t.id !== id);
    notify();
  }, 4200);
}
/** Asks the twin what a decision would change. `of`: name of the decision, to put the answer next to it. */
export function foresee(of: string, c: Extract<ClientMsg, { t: 'twin' }>['cmd']) {
  S.twin = { of, r: null };
  send({ t: 'twin', cmd: c });
  notify();
}
let ticket: ((k: string) => void) | null = null;
/** Address of the world file, valid once and for one minute. */
export const worldFile = () =>
  new Promise<string>((ok) => {
    ticket = (k) => ok(`/monde?ticket=${k}`);
    send({ t: 'ticket' });
  });
/** Did our people reach a new level since the last message? */
function celebrate(l: CityDTO[]) {
  const c = myCity(),
    n = l.find((o) => o.id === c?.id);
  if (!c || !n || c.mayor !== n.mayor) return;
  if (n.best > c.best) {
    S.glory = { level: n.best };
    fire(
      'fx',
      [0, 1, 2, 3].map((i): FxDTO => ({ k: 'firework', x: c.x + i * 1.6, y: c.y + (i % 2) * 3, r: 1 })),
    );
  }
  if (!S.options.progress) return;
  for (const k of CRAFT_IDS) {
    const level = craftLevel(n.crafts[k].xp);
    if (level <= craftLevel(c.crafts[k].xp)) continue;
    S.glory = { k, level };
    fire('fx', [{ k: 'firework', x: c.x + 1.5, y: c.y + 1.5, r: 1 } satisfies FxDTO]);
  }
}
/** An ambition came true: say it, and light a few fireworks over the town hall. */
function cheer(k: FeatId) {
  const f = featOf(k),
    c = myCity();
  toast(`Ambition réalisée : ${f.name}.${f.gift ? ` Monument débloqué : ${BUILDINGS[f.gift].name}.` : ''}`);
  if (c)
    fire(
      'fx',
      [0, 1, 2].map((i): FxDTO => ({ k: 'firework', x: c.x + 1 + i * 2, y: c.y + (i % 2) * 3, r: 1 })),
    );
}
export function login(name: string, pass: string, cityName?: string, mode?: PlayMode, quest?: ScenarioId) {
  cred = { name, pass, cityName, mode, quest };
  S.error = '';
  S.status = 'login';
  notify();
  open();
}
export function logout() {
  cred = null;
  ws?.close();
  location.reload();
}
/** Pass left by the server when it changed the game: signs in again without asking anything. */
let pass = '';
export function comeBack() {
  pass = sessionStorage.getItem('mandat.pass') ?? '';
  sessionStorage.removeItem('mandat.pass');
  if (!pass) return;
  S.status = 'login';
  open();
}
/** Back to the front door, with the reason. Nothing will try again by itself. */
function leave(why: string) {
  cred = null;
  S.me = null;
  S.error = why;
}
function open() {
  if (ws && ws.readyState <= 1) {
    if (ws.readyState === 1 && cred) send({ t: 'hello', ...cred });
    return;
  }
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => {
    retry = 0;
    if (cred) send({ t: 'hello', ...cred });
    else if (pass) {
      send({ t: 'resume', pass });
      pass = '';
    }
  };
  ws.onmessage = (e) => receive(JSON.parse(e.data));
  ws.onclose = (e) => {
    const was = S.status;
    if (e.code >= 4000) {
      // The next world may not have the size this page was built for.
      if (e.code === 4001 && was === 'live') return location.reload();
      leave(e.reason);
    }
    S.status = 'offline';
    // The answers will never come through a new connection.
    if (S.counsel === 'wait' || S.counsel?.wait) S.counsel = null;
    if (S.twin && !S.twin.r) S.twin = null;
    S.chat.wait = false;
    for (const f of [...asked.values()]) f(false);
    asked.clear();
    // Signed in with a pass: only the player knows the password.
    if (S.me && !cred) leave('Connexion perdue : entrez votre mot de passe pour revenir');
    if (cred && was !== 'offline') {
      // Someone in the middle of a game waits for the server for as long as it takes to start again.
      if (was === 'login' && retry > 2 && !S.me) leave('Serveur injoignable');
      else
        setTimeout(
          () => {
            S.status = 'login';
            open();
          },
          Math.min(8000, 500 * 2 ** retry++),
        );
    }
    notify();
  };
}
/** Smoothed clock: the server sends ticks, the client interpolates between two of them. */
let clock = 0,
  clockAt = 0;
export const now = () => {
  const t = clock + (S.ms ? Math.min(1.6, (performance.now() - clockAt) / S.ms) : 0);
  return t;
};
/** What the sky shows: hour of the sun, and season. */
export const sky = () => ({
  hour: (S.sky[0] + (S.sky[2] * Math.min(700_000, performance.now() - S.skyAt)) / 1000) % 24,
  season: Math.floor(S.sky[1]) % 4,
  /** The same, with how much of it has gone. */
  turn: S.sky[1],
});
const bin = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function setUnits(l: UnitDTO[]) {
  const t = performance.now(),
    m = new Map<number, UnitView>();
  for (const u of l) {
    const o = S.units.get(u.i);
    m.set(u.i, {
      ...u,
      px: o ? o.x : u.x,
      py: o ? o.y : u.y,
      at: t,
      a: o?.a ?? 0,
      up: o?.up ?? 0,
      X: o?.X ?? u.x,
      Y: o?.Y ?? 0,
      Z: o?.Z ?? u.y,
      go: o && (o.x !== u.x || o.y !== u.y) ? t : (o?.go ?? 0),
    });
  }
  S.units = m;
  let lost = false;
  for (const i of S.sel) if (!m.has(i)) lost = S.sel.delete(i) || lost;
  if (lost) notify();
}
/** Vehicles that moved, were bought, or are gone (building 0). */
function stand(l: number[]) {
  for (let i = 0; i < l.length; i += 2) l[i + 1] ? S.rest.set(l[i], l[i + 1]) : S.rest.delete(l[i]);
}
function dressed(l: number[]) {
  for (let i = 0; i < l.length; i += 2) l[i + 1] ? S.looks.set(l[i], l[i + 1]) : S.looks.delete(l[i]);
}
/** Lorries of the companies: at home until they are seen elsewhere, gone when they are sold. */
function garage() {
  const all = new Set<number>();
  for (const h of S.haulers)
    if (h.k === 'road')
      for (let n = 0; n < h.n; n++) {
        const i = lorryOf(h.id, n),
          key = keyOf(i, 5);
        all.add(key);
        if (!S.rest.has(key) && !S.trips.has(i) && h.at[n]) S.rest.set(key, h.at[n]);
      }
  PAINTS.clear();
  for (const f of S.builders) PAINTS.set(f.base, HAUL_HUES[f.hue]);
  for (const f of S.builders)
    f.at.forEach((b, n) => {
      const i = truckOf(f.id, n),
        key = keyOf(i, 5);
      all.add(key);
      if (!S.rest.has(key) && !S.trips.has(i) && b) S.rest.set(key, b);
    });
  for (const key of S.rest.keys()) {
    const i = ownerOf(key);
    // Lorries of the region come and go: only those of a company have a garage to be missing from.
    if (isLorry(i) && !all.has(key) && !(isTruck(i) && firmOfTruck(i) >= GUEST)) S.rest.delete(key);
  }
}
/** Where no line runs yet, whoever would take the bus walks. */
const ridden = (t: TripDTO): TripDTO => (t.m === 2 && !S.cities[t.c]?.routes.length ? { ...t, m: 0 } : t);
/** Ground shaped by the machines: new measures, or none any more. */
function shaped(l: ShapedDTO[]) {
  for (const [i, d, day] of l) {
    if (d.length) {
      S.digs.set(i, d);
      S.dugOn.set(i, day);
    } else {
      S.digs.delete(i);
      S.dugOn.delete(i);
    }
  }
  if (l.length) S.shapes++;
}
function mark(b: BuildingDTO, v: number) {
  const n = b.n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) S.at[(b.y + y) * MAP + b.x + x] = v;
}
/** World market and disasters come with every message about cities. */
function setSky(m: { market: MarketDTO; wrath: WrathDTO | null }) {
  S.market = m.market;
  S.wrath = m.wrath;
  S.wrathAt = S.tick;
}
function receive(m: ServerMsg) {
  switch (m.t) {
    case 'move':
      // Another game, perhaps on a map of another size: everything starts again from an empty page.
      sessionStorage.setItem('mandat.pass', m.pass);
      cred = null;
      location.reload();
      return;
    case 'games':
      S.games = m.l;
      break;
    case 'welcome':
      if (m.side !== MAP) {
        S.error = 'La carte a changé, reconnectez-vous';
        location.reload();
        return;
      }
      S.game = m.game;
      S.status = 'live';
      S.error = '';
      S.me = m.me;
      S.tick = clock = m.tick;
      clockAt = performance.now();
      S.ms = m.msPerTick;
      S.sky = m.sky;
      S.skyAt = performance.now();
      S.speed = m.speed;
      S.h = bin(m.map.h);
      S.tree = bin(m.map.tree);
      S.road = bin(m.map.road);
      S.zone = bin(m.map.zone);
      S.tall = bin(m.map.tall);
      S.owner = bin(m.map.owner);
      S.wall = bin(m.map.wall);
      S.flora = bin(m.map.flora);
      S.burn = bin(m.map.burn);
      S.fallout = bin(m.map.fallout);
      S.quarter = bin(m.map.quarter);
      S.surf = bin(m.map.surf);
      S.wood = bin(m.map.wood);
      S.lawn = bin(m.map.lawn);
      S.digs.clear();
      shaped(m.map.digs);
      S.saga = m.saga;
      S.rail = bin(m.map.rail);
      S.span = bin(m.map.span);
      S.over = bin(m.map.over);
      S.flow = bin(m.map.flow);
      S.net = bin(m.map.net);
      S.lines = m.lines;
      S.haulers = m.haulers;
      S.builders = m.builders;
      S.places = m.places;
      S.wild = m.wild;
      S.runs.clear();
      heed(S.runs, m.wild.crews, true, m.wild.calls);
      S.options = m.options;
      S.treaties = m.treaties;
      S.plunder = m.plunder;
      S.wars = m.wars;
      setUnits(m.units);
      S.lapse = false;
      S.fresh.clear();
      S.buildings = new Map(m.buildings.map((b) => [b.id, b]));
      S.at.fill(0);
      for (const b of m.buildings) mark(b, b.id);
      S.cities = m.cities;
      S.rest.clear();
      S.looks.clear();
      dressed(m.looks);
      stand(m.rest);
      S.trips = new Map(m.trips.map((t) => [t.i, journey(ridden(t), (m.tick - t.s) / t.d)]));
      garage();
      S.news = m.news;
      S.contracts = m.contracts;
      S.weather = m.weather;
      setSky(m);
      if (m.report) S.report = m.report;
      S.viewCity =
        m.me.city >= 0
          ? m.me.city
          : m.cities[m.me.home]?.founded
            ? m.me.home
            : (m.cities.find((c) => c.founded)?.id ?? 0);
      if (cred) sessionStorage.setItem('mandat.name', cred.name);
      fire('reset');
      break;
    case 'tick':
      S.tick = clock = m.tick;
      clockAt = performance.now();
      S.ms = m.ms;
      S.sky = m.sky;
      S.skyAt = performance.now();
      S.speed = m.speed;
      for (const t of m.trips) {
        depart(S.trips, ridden(t), S.ms / 1000);
        // A lorry waits where its trip ends, or out of the map.
        if (t.m === 5) stand([keyOf(t.i, 5), t.t ?? 0]);
      }
      if (m.tick % 6) return;
      break;
    case 'lines':
      S.lines = m.lines;
      S.haulers = m.haulers;
      S.builders = m.builders;
      garage();
      break;
    case 'green': {
      // Most of the time only the length of the grass: nothing to plant again.
      let grown = false;
      for (let i = 0; i < m.l.length; i += 3) {
        const [k, wood, lawn] = [m.l[i], m.l[i + 1], m.l[i + 2]];
        if (S.wood[k] >> 6 !== wood >> 6 || S.lawn[k] >= UNMOWN !== lawn >= UNMOWN) grown = true;
        S.wood[k] = wood;
        S.lawn[k] = lawn;
      }
      fire('green', grown);
      return;
    }
    case 'map': {
      for (let i = 0; i < m.cells.length; i += CELL) {
        const c = m.cells[i];
        S.h[c] = m.cells[i + 1];
        if (S.tree[c] && !m.cells[i + 2] && S.bare.size < 400) S.bare.set(c, performance.now() / 1000);
        S.tree[c] = m.cells[i + 2];
        S.road[c] = m.cells[i + 3];
        S.zone[c] = m.cells[i + 4];
        S.owner[c] = m.cells[i + 5];
        S.wall[c] = m.cells[i + 6];
        S.flora[c] = m.cells[i + 7];
        S.burn[c] = m.cells[i + 8];
        S.rail[c] = m.cells[i + 9];
        S.span[c] = m.cells[i + 10];
        S.net[c] = m.cells[i + 11];
        S.fallout[c] = m.cells[i + 12];
        S.quarter[c] = m.cells[i + 13];
        S.surf[c] = m.cells[i + 14];
        S.over[c] = m.cells[i + 15];
        S.flow[c] = m.cells[i + 16];
        S.tall[c] = m.cells[i + 17];
      }
      if (m.digs) shaped(m.digs);
      for (const id of m.rm) {
        const b = S.buildings.get(id);
        if (b) {
          mark(b, 0);
          S.fallen.set(id, b);
          if (S.fallen.size > 60) S.fallen.delete(S.fallen.keys().next().value!);
          S.buildings.delete(id);
        }
      }
      for (const b of m.up) {
        const o = S.buildings.get(b.id);
        if ((!o || o.lv < b.lv) && S.fresh.size < 60) S.fresh.set(b.id, performance.now() / 1000);
        S.buildings.set(b.id, b);
        mark(b, b.id);
      }
      fire('map', m);
      return;
    }
    case 'cities':
      celebrate(m.cities);
      S.cities = m.cities.map((c, i) => ({
        ...c,
        history: c.history ?? S.cities[i]?.history,
        annals: c.annals ?? S.cities[i]?.annals,
      }));
      S.wars = m.wars;
      S.contracts = m.contracts;
      S.treaties = m.treaties;
      S.plunder = m.plunder;
      if (S.me) for (const k of m.me.feats) if (!S.me.feats.includes(k)) cheer(k);
      S.me = m.me;
      S.weather = m.weather;
      S.saga = m.saga;
      setSky(m);
      break;
    case 'news':
      {
        const seen = new Set(S.news.slice(-80).map((n) => n.id));
        S.news = [...S.news, ...m.items.filter((n) => !seen.has(n.id))].slice(-300);
      }
      fire('news', m.items);
      break;
    case 'slow':
      fire('slow', m);
      break;
    case 'ack':
      asked.get(m.n)?.(m.ok, m.taken);
      asked.delete(m.n);
      // A brush held down repeats itself: its complaints do not.
      if ((!m.ok || m.msg) && !S.toasts.some((q) => q.text === m.msg)) toast(m.msg, !m.ok);
      return;
    case 'tag':
      if (m.a) tags.set(m.a.id, { a: m.a, at: performance.now() });
      if (S.tag && m.a?.id === S.tag.id) fire('tag');
      break;
    case 'agent':
      if (wanted !== 'agent') break;
      S.agent = m.a;
      if (!m.a) {
        S.follow = 0;
        toast('Cette personne n’est plus en ville', true);
      }
      break;
    case 'building':
      if (wanted !== 'building') break;
      S.building = m.b;
      break;
    case 'people':
      S.people = m;
      break;
    case 'eco':
      S.eco = m.e;
      break;
    case 'paper':
      S.papers = m;
      break;
    case 'grasp':
      S.grasp = m;
      break;
    case 'demo':
      S.demo = m.d;
      break;
    case 'growth':
      S.growth = { city: m.city, lots: m.lots };
      break;
    case 'layer':
      // Sent on the same scale as the overlay, which goes up to 160 (see layer() in dto.ts).
      if (m.id === 'value') {
        S.worth = bin(m.data).map((v) => v / 1.6);
        fire('tool');
      }
      if (m.id === S.layerId) {
        S.layer = bin(m.data);
        fire('layer');
      }
      return;
    case 'twin':
      if (S.twin) S.twin = { ...S.twin, r: m.r };
      break;
    case 'counsel':
      S.counsel = m.r;
      break;
    case 'ticket':
      ticket?.(m.key);
      ticket = null;
      return;
    case 'units':
      setUnits(m.u);
      if (m.fx.length) fire('fx', m.fx);
      return;
    case 'crowd':
      S.crowd = m.l;
      return;
    case 'rest':
      stand(m.l);
      fire('rest');
      return;
    case 'looks':
      dressed(m.l);
      return;
    case 'lapse':
      S.lapse = m.on;
      break;
    case 'chat':
      S.chat = { id: m.id, wait: false, l: [...S.chat.l, { me: false, text: m.text, v: m.v }].slice(-12) };
      break;
    case 'places':
      S.places = m.places;
      S.courses++;
      // No cell has changed: only names, and the way the water goes.
      fire('map', { cells: [], rm: [], up: [] });
      break;
    case 'wild':
      S.wild = m.wild;
      heed(S.runs, m.wild.crews, false, m.wild.calls);
      fire('wild');
      // Herds move all the time and no panel cares; a call for help changes what is on the screen.
      if (urgent(m.wild) !== alarmed) {
        alarmed = urgent(m.wild);
        notify();
      }
      return;
    case 'options':
      S.options = m.options;
      break;
    case 'online':
      S.online = m.players;
      S.motd = m.motd;
      break;
    case 'shout':
      S.shouts = [...S.shouts, m].slice(-60);
      if (S.panel !== 'world') toast(`${m.who} : ${m.text}`);
      break;
    case 'admin':
      S.console = [...S.console, { text: m.text, ok: m.ok }].slice(-30);
      break;
    case 'say':
      toast(`Annonce : ${m.text}`);
      return;
    case 'error':
      if (S.status === 'login') {
        leave(m.msg);
        S.status = 'offline';
        ws?.close();
      } else toast(m.msg, true);
      break;
  }
  notify();
}
/** The sheet the player is waiting for: a late answer must not reopen one that was just closed. */
let wanted: '' | 'agent' | 'building' = '';
export function setPanel(p: PanelId | '') {
  S.panel = S.panel === p ? '' : p;
  if (S.panel) {
    wanted = '';
    S.agent = null;
    S.building = null;
    S.street = -1;
  }
  notify();
}
/** Working on pipes and cables takes X-ray eyes: the ground turns transparent for as long as needed. */
let lent = false;
/** Enters or leaves the command of the army. */
export function setCommand(on: boolean) {
  S.command = on;
  S.verb = '';
  S.lasso = false;
  if (on) {
    if (S.tool) setTool(null);
    S.panel = '';
    closeInfo();
  } else S.sel.clear();
  notify();
}
/** Chooses units on the map. */
export function select(ids: Iterable<number>, add = false) {
  if (!add) S.sel.clear();
  for (const i of ids) S.sel.add(i);
  S.verb = '';
  notify();
}
/** Colours the map for a panel: lines or districts. */
export function tint(k: typeof S.tint) {
  S.tint = k;
  fire('tool');
}
/** Takes the pencil to draw a line, new or existing. */
export function startRoute(k: RouteKind, r?: RouteDTO) {
  S.route = { k, id: r?.id ?? 0, stops: r ? [...r.stops] : [], held: -1 };
  setTool({ k: 'route' });
}
export function setTool(t: Tool | null) {
  S.tool = t;
  const dig = t?.k === 'net' || (t?.k === 'bulldoze' && t.only === 'net');
  if (dig && S.layerId !== 'underground') {
    lent = true;
    setLayer('underground');
  } else if (!dig && lent) {
    lent = false;
    if (S.layerId === 'underground') setLayer('underground');
  }
  S.edit.quote = 0;
  if (t) {
    wanted = '';
    S.agent = null;
    S.building = null;
    S.street = -1;
    S.panel = '';
  }
  // How high one can go depends on what the ground is worth: read again each time the tool is taken.
  if (t?.k === 'zone' && climbs(ZONES[t.zone])) send({ t: 'layer', id: 'value' });
  fire('tool');
  notify();
}
export function setLayer(id: string) {
  S.layerId = id === S.layerId ? '' : id;
  S.layer = null;
  if (S.layerId) send({ t: 'layer', id: S.layerId });
  fire('layer');
  notify();
}
/** What is known of those the mouse has rested on, for a few seconds. */
export const tags = new Map<number, { a: TagDTO; at: number }>();
/** The mouse rests on somebody, or on nobody any more. */
export function hoverOn(id: number, x: number, y: number) {
  const was = S.tag;
  if (!id && !was) return;
  S.tag = id ? { id, x, y } : null;
  if (id && (was?.id !== id || !tags.has(id)) && performance.now() - (tags.get(id)?.at ?? -1e9) > 4000) {
    if (tags.size > 200) tags.clear();
    send({ t: 'tag', id });
  }
  fire('tag');
}
export function openAgent(id: number) {
  wanted = 'agent';
  S.street = -1;
  S.lorry = 0;
  S.building = null;
  S.panel = '';
  send({ t: 'agent', id });
}
export function openBuilding(id: number) {
  wanted = 'building';
  S.street = -1;
  S.agent = null;
  S.panel = '';
  S.follow = 0;
  send({ t: 'building', id });
}
/** Sheet of a street. All it shows is already here. */
export function openStreet(i: number) {
  closeInfo();
  S.panel = '';
  S.street = i;
  notify();
}
/** One lorry of a company: what it carries, for whom, and the company behind it. */
export function openLorry(i: number) {
  closeInfo();
  S.panel = '';
  S.lorry = i;
  notify();
}
export function closeInfo() {
  S.street = -1;
  S.lorry = 0;
  wanted = '';
  S.agent = null;
  S.building = null;
  S.follow = 0;
  notify();
}
export function talk(id: number, text: string) {
  S.chat = { id, wait: true, l: [...(S.chat.id === id ? S.chat.l : []), { me: true, text }].slice(-12) };
  send({ t: 'chat', id, text });
  notify();
}
export function saveOpts() {
  localStorage.setItem('mandat.opts', JSON.stringify(S.opts));
  fire('tool');
  notify();
}
setInterval(() => {
  if (S.status !== 'live') return;
  if (S.agent) send({ t: 'agent', id: S.agent.id });
  if (S.building) send({ t: 'building', id: S.building.id });
  if (S.layerId) send({ t: 'layer', id: S.layerId });
  if (S.panel === 'nature') send({ t: 'eco' });
}, 2500);

export { TICKS_PER_DAY };

/** The view tells how far it is with the building of the town. */
export function waking(v: number) {
  const to = v >= 1 ? 1 : Math.max(0, Math.floor(v * 25) / 25);
  if (to === S.waking) return;
  S.waking = to;
  notify();
}
