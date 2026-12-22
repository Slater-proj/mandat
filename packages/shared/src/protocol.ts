/** Client/server network contract. Every incoming command is validated by these schemas. */
import { z } from 'zod';
import type { BType, Goal, Plu, ServiceKey, Stance, UnitKind, Weather } from './catalog.ts';
import { MAP } from './constants.ts';

const c = z
  .number()
  .int()
  .min(0)
  .max(MAP - 1);
const rect = { x0: c, y0: c, x1: c, y1: c };
const pct = z.number().min(0).max(30);
export const Command = z.discriminatedUnion('k', [
  z.object({ k: z.literal('road'), level: z.union([z.literal(1), z.literal(2)]), ...rect }),
  z.object({ k: z.literal('zone'), zone: z.number().int().min(0).max(3), ...rect }),
  z.object({ k: z.literal('build'), type: z.string().max(12), x: c, y: c }),
  z.object({ k: z.literal('bulldoze'), ...rect }),
  z.object({ k: z.literal('terraform'), mode: z.enum(['up', 'down', 'flat']), ...rect }),
  z.object({ k: z.literal('tree'), ...rect }),
  z.object({ k: z.literal('annex'), ...rect }),
  z.object({ k: z.literal('wall'), ...rect }),
  z.object({ k: z.literal('minefield'), ...rect }),
  z.object({
    k: z.literal('plu'),
    style: z.number().int().min(0).max(5),
    height: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    green: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  }),
  z.object({ k: z.literal('tech'), id: z.string().max(12) }),
  z.object({ k: z.literal('recruit'), unit: z.enum(['inf', 'tank', 'art', 'air', 'ship', 'sub']) }),
  z.object({ k: z.literal('disband'), unit: z.enum(['inf', 'tank', 'art', 'air', 'ship', 'sub']) }),
  z.object({ k: z.literal('stance'), v: z.enum(['guard', 'attack', 'rally']) }),
  z.object({ k: z.literal('rally'), x: c, y: c }),
  z.object({ k: z.literal('strike'), x: c, y: c }),
  z.object({ k: z.literal('war'), city: z.number().int().min(0).max(15), goal: z.enum(['land', 'tribute', 'regime']) }),
  z.object({ k: z.literal('peace'), city: z.number().int().min(0).max(15) }),
  z.object({ k: z.literal('pact'), city: z.number().int().min(0).max(15), on: z.boolean() }),
  z.object({
    k: z.literal('exile'),
    id: z.enum(['settle', 'job', 'oped', 'probe', 'canvass']),
    city: z.number().int().min(0).max(15),
    job: z.string().max(14).optional(),
  }),
  z.object({ k: z.literal('tax'), income: pct, property: pct, business: pct }),
  z.object({ k: z.literal('policy'), id: z.string().max(24), on: z.boolean() }),
  z.object({ k: z.literal('school'), id: z.string().max(24) }),
  z.object({ k: z.literal('deputy'), active: z.boolean(), taxes: z.boolean(), policies: z.boolean() }),
  z.object({ k: z.literal('deputyReplace') }),
  z.object({ k: z.literal('crisis'), id: z.number().int(), choice: z.number().int().min(0).max(5) }),
  z.object({ k: z.literal('bid'), id: z.number().int(), subsidy: z.number().int().min(0).max(1e6) }),
  z.object({
    k: z.literal('candidate'),
    city: z.number().int().min(0).max(15),
    promises: z.array(z.string().max(24)).max(4),
  }),
  z.object({
    k: z.literal('action'),
    id: z.enum([
      'meeting',
      'debate',
      'buyvotes',
      'visit',
      'party',
      'raid',
      'pact',
      'breakpact',
      'embezzle',
      'launder',
      'audit',
      'smear',
      'ads',
      'petition',
    ]),
    city: z.number().int().min(0).max(15).optional(),
  }),
]);
export type Command = z.infer<typeof Command>;

export const ClientMsg = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('hello'),
    name: z.string().trim().min(2).max(24),
    pass: z.string().min(4).max(72),
    cityName: z.string().trim().max(24).optional(),
  }),
  z.object({ t: z.literal('cmd'), n: z.number().int(), cmd: Command }),
  z.object({ t: z.literal('speed'), v: z.number().min(0).max(16) }),
  z.object({ t: z.literal('agent'), id: z.number().int() }),
  z.object({ t: z.literal('building'), id: z.number().int() }),
  z.object({ t: z.literal('people'), city: z.number().int(), q: z.string().max(40) }),
  z.object({ t: z.literal('layer'), id: z.string().max(12) }),
  z.object({ t: z.literal('lapse'), city: z.number().int().min(0).max(15), on: z.boolean() }),
  z.object({ t: z.literal('chat'), id: z.number().int(), text: z.string().trim().min(1).max(240) }),
]);
export type ClientMsg = z.infer<typeof ClientMsg>;

export interface BuildingDTO {
  id: number;
  type: BType;
  x: number;
  y: number;
  lv: number;
  v: number;
  city: number;
  on: 0 | 1;
  fire: 0 | 1 /** seed, style, decade of construction, floors, strength */;
  g: number;
  s: number;
  e: number;
  f: number;
  hp: number;
}
/** Military unit: position in cells. */
export interface UnitDTO {
  i: number;
  k: UnitKind;
  c: number;
  x: number;
  y: number;
  h: number;
}
export type FxDTO =
  | { k: 'boom' | 'hit' | 'down'; x: number; y: number; r: number }
  | { k: 'shot'; x: number; y: number; X: number; Y: number; u: UnitKind | 'sam' };
export interface WarDTO {
  id: number;
  a: number;
  b: number;
  goal: Goal;
  start: number;
  fatigue: [number, number];
  land: [number, number];
  dead: [number, number];
  losses: [number, number];
}
export interface AnnalDTO {
  y: number;
  pop: number;
  mood: number;
  trust: number;
  mayor: string;
  note: string;
}
export interface TripDTO {
  i: number;
  m: 0 | 1 | 2;
  p: number[];
  s: number;
  d: number;
  c: number;
}
export interface NewsDTO {
  id: number;
  tick: number;
  city: number;
  kind: NewsKind;
  text: string;
  x?: number;
  y?: number;
  big?: boolean;
  who?: number;
}
export type NewsKind = 'life' | 'politics' | 'crime' | 'economy' | 'weather' | 'city' | 'region' | 'war' | 'science';
export interface CandidateDTO {
  id: number;
  name: string;
  promises: string[];
  poll: number;
  player: boolean;
  incumbent: boolean;
  you?: boolean;
}
export interface CrisisDTO {
  id: number;
  title: string;
  text: string;
  until: number;
  choices: { label: string; hint: string }[];
}
export interface GangDTO {
  id: number;
  name: string;
  members: number;
  power: number;
  x: number;
  y: number;
}
export interface HistoryDTO {
  t: number[];
  pop: number[];
  money: number[];
  trust: number[];
  crime: number[];
  mood: number[];
}
export interface CityDTO {
  id: number;
  name: string;
  x: number;
  y: number;
  mayor: string;
  mayorPlayer: boolean;
  founded: boolean;
  linked: boolean;
  pop: number;
  homeless: number;
  adults: number;
  employed: number;
  unemployment: number;
  kids: number;
  seniors: number;
  vacancy: number;
  jobs: number;
  mood: number;
  trust: number;
  crime: number;
  pollution: number;
  edu: number;
  health: number;
  traffic: number;
  cars: number;
  money: number;
  income: Record<string, number>;
  expense: Record<string, number>;
  taxes: { income: number; property: number; business: number };
  policies: string[];
  school: string;
  schooled: number;
  cover: Partial<Record<ServiceKey, number>>;
  power: [number, number];
  water: [number, number];
  demand: [number, number, number];
  prison: [number, number];
  mafia: { name: string; power: number };
  gangs: GangDTO[];
  faiths: number[];
  opinions: number[];
  election: { day: number; campaign: boolean; candidates: CandidateDTO[] };
  promises: string[];
  mandate: number;
  land: number;
  history?: HistoryDTO;
  relations: number[];
  trend: string;
  plu: Plu;
  tech: { done: string[]; cur: string; pts: number; rate: number };
  army: Record<UnitKind, number>;
  might: number;
  allies: number[];
  shelter: number;
  annals?: AnnalDTO[];
  /** What the city learned: measured effect of its past facilities, and progress of its brains. */
  culture: { lessons: Record<string, number>; steps: number; error: number };
  /** Reserved for the city's mayor. */
  mine?: {
    secret: number;
    dirt: number;
    pact: boolean;
    crises: CrisisDTO[];
    deputy: DeputyDTO;
    cooldowns: Record<string, number>;
    stance: Stance;
    rally: [number, number] | null;
    mines: number[];
    slots: Record<string, [number, number]>;
  };
}
export interface DeputyDTO {
  name: string;
  agent: number;
  competence: number;
  honesty: number;
  loyalty: number;
  ambition: number;
  active: boolean;
  taxes: boolean;
  policies: boolean;
}
export interface ContractDTO {
  id: number;
  title: string;
  desc: string;
  need: string;
  reward: number;
  days: number;
  until: number;
  winner: number;
  bids: Record<number, number>;
  scores: Record<number, number>;
}
export interface AgentDTO {
  id: number;
  name: string;
  sex: number;
  age: number;
  city: number;
  job: string;
  wage: number;
  work: number;
  home: number;
  edu: number;
  money: number;
  car: boolean;
  faith: number;
  devotion: number;
  hobby: number;
  act: string;
  place: string;
  at: number;
  needs: Record<string, number>;
  mood: number;
  trust: number;
  op: number[];
  traits: Record<string, number>;
  why: [string, number][];
  thought: string;
  mem: { d: number; t: string; v: number }[];
  partner: [number, string] | null;
  kids: [number, string][];
  parents: [number, string][];
  friends: [number, string, number][];
  habits: [string, number][];
  gang: string;
  jail: boolean;
  record: number;
  alive: boolean;
  vote: string;
}
export interface PersonLine {
  id: number;
  name: string;
  age: number;
  job: string;
  mood: number;
  tag: string;
}
export interface BuildingInfoDTO {
  id: number;
  type: BType;
  name: string;
  city: number;
  lv: number;
  on: boolean;
  why: string;
  residents: PersonLine[];
  workers: PersonLine[];
  cap: number;
  jobs: number;
  owner: string;
  cash: number;
  value: number;
  pollution: number;
}
export interface ReportDTO {
  days: number;
  realHours: number;
  before: Record<string, number>;
  after: Record<string, number>;
  stillMayor: boolean;
  mayor: string;
  news: NewsDTO[];
  lapse?: { city: string; campaign: string[] };
  annals: AnnalDTO[];
}
export interface MeDTO {
  id: number;
  name: string;
  city: number;
  reputation: number;
  terms: number;
  candidate: number;
  anchor: number[];
  home: number;
  job: string;
  fund: number;
  ban: number;
  cooldowns: Record<string, number>;
  canLapse: boolean;
}

export type ServerMsg =
  | {
      t: 'welcome';
      me: MeDTO;
      tick: number;
      msPerTick: number;
      speed: number;
      map: { h: string; tree: string; road: string; zone: string; owner: string; wall: string };
      units: UnitDTO[];
      wars: WarDTO[];
      buildings: BuildingDTO[];
      trips: TripDTO[];
      cities: CityDTO[];
      news: NewsDTO[];
      contracts: ContractDTO[];
      weather: WeatherDTO;
      report: ReportDTO | null;
    }
  | { t: 'tick'; tick: number; ms: number; speed: number; trips: TripDTO[] }
  | { t: 'map'; cells: number[]; up: BuildingDTO[]; rm: number[] }
  | { t: 'cities'; cities: CityDTO[]; contracts: ContractDTO[]; me: MeDTO; weather: WeatherDTO; wars: WarDTO[] }
  | { t: 'units'; u: UnitDTO[]; fx: FxDTO[] }
  | { t: 'crowd'; l: number[] }
  | { t: 'lapse'; on: boolean; city: number }
  | { t: 'chat'; id: number; text: string; local: boolean }
  | { t: 'news'; items: NewsDTO[] }
  | { t: 'ack'; n: number; ok: boolean; msg: string; cost: number }
  | { t: 'agent'; a: AgentDTO | null }
  | { t: 'building'; b: BuildingInfoDTO | null }
  | { t: 'people'; list: PersonLine[]; total: number }
  | { t: 'layer'; id: string; data: string }
  | { t: 'say'; text: string }
  | { t: 'error'; msg: string };
export interface WeatherDTO {
  kind: Weather;
  temp: number;
  wind: number;
}
