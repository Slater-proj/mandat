import type {
  Aim,
  Animal,
  AnnalDTO,
  CrewKind,
  FxDTO,
  Goal,
  HouseDTO,
  LifeGoal,
  MeasureId,
  Metric,
  MoveReason,
  Net,
  Options,
  PaperDTO,
  PlayMode,
  Plu,
  Resource,
  RoundDTO,
  RumourKind,
  RumourReply,
  Shift,
  Society,
  Stance,
  Stock,
  StockRule,
  ThreatDTO,
  TreatyDTO,
  UnitDTO,
  UnitKind,
  Vec,
  Way,
  WrathDTO,
} from '@mandat/shared';
import {
  type Air,
  ALL_NETS,
  type Album,
  ASH,
  ageOf,
  BASIN,
  type Bond,
  type BType,
  BUILDINGS,
  type CallKind,
  CELLS,
  CRAFT_IDS,
  type CraftId,
  CULTURE_IDS,
  type CultureId,
  calendar,
  climbs,
  craftLevel,
  crowdFor,
  cultureOf,
  cx,
  cy,
  DAYS_PER_YEAR,
  DRAUGHT,
  type Duty,
  defaultOptions,
  type EraId,
  EXT,
  emptyStock,
  type FallenDTO,
  type FeastStyle,
  type FeatId,
  type Feud,
  frontOf,
  genOf,
  grounded,
  HIGHWAY,
  type HistoryDTO,
  harbourAt,
  idx,
  inMap,
  isGreen,
  isHarbour,
  joinEstate,
  type Landscape,
  LEAN,
  type LineDTO,
  type LoanDTO,
  type Loot,
  lowest,
  MAP,
  type Mark,
  MIND_IDS,
  MISSIONS,
  type MindId,
  type MissionId,
  marvelHours,
  marvelOf,
  matterKnown,
  mindFrom,
  type NewsDTO,
  type NewsKind,
  OPEN_AIR,
  OPTION_KEYS,
  type OrbitDTO,
  type Order,
  offQuay,
  type Part,
  type PlaceDTO,
  POWERS_FAR,
  packHall,
  type QuarterDTO,
  type QuestDTO,
  ROAD_CAPACITY,
  type Roadworks,
  type RouteDTO,
  RULE_REST,
  type RuinDTO,
  raiseHours,
  resize,
  rowBeside,
  type SalvoDTO,
  type ScenarioId,
  type Service,
  type ServiceKey,
  type Side,
  type Spoil,
  STEEL,
  STROLL_IN,
  stacked,
  type TalentId,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type TripDTO,
  takeHours,
  taken,
  UNITS,
  VETERANCY,
  type VisionDTO,
  vetOf,
  WATCH,
  WATER,
  type Weather,
} from '@mandat/shared';
import type { Beach } from './beach.ts';
import { type Beast, blankEco, blankTally, type Eco, stranger } from './beasts.ts';
import { type Brain, newBrain } from './brain.ts';
import type { Firm } from './builders.ts';
import { crafted, FAME_START, talent } from './crafts.ts';
import { newCreeds } from './creeds.ts';
import { type Market, newMarket } from './economy.ts';
import type { Journal } from './edit.ts';
import { buried } from './garrison.ts';
import type { Gathering } from './gatherings.ts';
import type { Facts } from './gazette.ts';
import { generateTerrain } from './geography.ts';
import { Grid } from './grid.ts';
import { emptyHabitat, type Habitat, sense } from './habitat.ts';
import type { Hamlet } from './hamlets.ts';
import type { Hauler } from './haulers.ts';
import { newHouse } from './house.ts';
import type { Hulk } from './hulks.ts';
import { seedAway } from './journeys.ts';
import type { Heap } from './lead.ts';
import { type Mains, newMains, oldPipes } from './mains.ts';
import type { March } from './marches.ts';
import { newPress } from './media.ts';
import { migrate2, type Save } from './migrate.ts';
import { bare, type Deposit, enrich, seedVeins } from './minerals.ts';
import { blankFlows, type Wave } from './moves.ts';
import type { Sight } from './onlookers.ts';
import { beds, type Rill, wear } from './rills.ts';
import { clamp, Rng } from './rng.ts';
import { RoadNet } from './roads.ts';
import { reachable } from './routes.ts';
import type { Site } from './sites.ts';
import type { Slope } from './ski.ts';
import type { Plane } from './squadron.ts';
import type { Squat } from './squats.ts';
import type { Star } from './stars.ts';
import { type General, newGeneral } from './tactics.ts';
import { reached, seedFlora } from './terrain.ts';
import { newTill, type Till } from './till.ts';
import type { Walk } from './trails.ts';
import { loadsOf, type Run } from './trucks.ts';
import {
  type CityV21,
  type Lore,
  legendsPlayer,
  legendsV21,
  migrate20,
  needsBuilding,
  needsV21,
  newLore,
} from './upgrade21.ts';
import { type CityV22, migrate21, strikesV22 } from './upgrade22.ts';
import { CONVICTION } from './views.ts';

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
  | 'shelter'
  | 'hunt'
  | 'fish'
  | 'watch'
  | 'forage'
  | 'wander'
  | 'deal'
  | 'heist'
  | 'rehab'
  | 'beach'
  | 'dog'
  | 'listen'
  | 'gather'
  | 'guard';
export interface Memory {
  d: number;
  t: string;
  v: number;
  /** Cell where it happened, when the place itself is remembered (see witness.ts). */
  i?: number;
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
  /** Savings lent to the town (see finance.ts). */
  bond: number;
  car: boolean;
  faith: number;
  devotion: number;
  hobby: number;
  tr: { amb: number; soc: number; hon: number; agr: number; con: number; cha: number };
  op: number[];
  /** What they believe deep down: opinions of the day wander around it, and only life changes it (see views.ts). */
  core: number[];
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
  /** Block in which they have bought the flat they live in. */
  flat?: number;
  /** What they still owe the bank for it. */
  loan?: number;
  /** When the dog last went out, for those who have one. */
  walk?: number;
  vote: string;
  /** Learning: habits, last perceived situation, well-being and gain at the time of the last choice. */
  hab: number[];
  lf: number[] | null;
  lw: number;
  lr: number;
  lq: number;
  /** Life story: origin (index in ORIGINS, -1 if born here), milestones, and what they long for. */
  origin: number;
  story: [number, string][];
  goal: LifeGoal | '';
  /** Rung on the ladder of crime (0 to 5) and offences committed. */
  crook: number;
  deeds: number;
  /** Life outside society, if any. */
  way: Way | '';
  /** Drug dependence, 0 to 100. */
  addict: number;
  /** Buildings owned, to live in or to let. */
  owns: number[];
  /** Last vote actually cast. */
  ballot: string;
  shift: Shift;
  /** Pregnancy: day of the birth and father, 0 when there is none. */
  due: number;
  sire: number;
  /** Rumours known: [rumour, belief 0 to 100, version, who told it]. */
  rum: [number, number, number, number][];
}
export interface Building {
  /** A marvel on the move: 1 being taken down, 2 being put up again from its crates. */
  away?: 0 | 1 | 2;
  /** Water bombers based here, see squadron.ts. */
  planes?: Plane[];
  id: number;
  type: BType;
  x: number;
  y: number;
  lv: number;
  v: number;
  /** Side of its plot, in cells. The catalogue may change its mind later: what stands keeps its size. */
  n: number;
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
  /** Chosen way of running (index in MODES), daily funding (0 to 2), closed by the mayor. */
  mode: number;
  fund: 0 | 1 | 2;
  shut: boolean;
  /** Tick at which the construction site is finished. */
  ready: number;
  /** Day it was abandoned (0: in use) and how far nature has taken it back, 0 to 100. */
  dead: number;
  wild: number;
  /** Current a place of worship belongs to (index in FAITHS). */
  creed?: number;
  /** Yesterday's result, in words. */
  out: string;
  /** Standing of a home (index in GRADES), rent asked per adult and per day, player who lives there. */
  q: number;
  ask: number;
  keep: number;
  /** Wings added, generation of its equipment, wear from 0 to 100, and chosen appearance (see evolve.ts). */
  ext: number;
  gen: number;
  wear: number;
  look: number;
  /** What its walls are made of (rank in matter.ts), and whether they were mended with whatever was at hand. */
  mat: number;
  rag: boolean;
  /** Days without a street or a track to its door. */
  cut?: number;
  /** Homes: how well the needs of its people are met, 0 to 100, slowly (see needs.ts). */
  ease: number;
  /** Patients at the moment, counted every hour, and tick when it was last said to be swamped (see wards.ts). */
  ward?: number;
  swamped?: number;
  /** Coal in the yard of a power plant (see bunkers.ts). */
  fuel?: number;
  /** Day it was listed as part of the heritage, 0 when it is not (see listing.ts). */
  listed: number;
  /** Private company running the plant: its treasury, and what it owes the city each day. */
  firm: { cash: number; due: number } | null;
  /** Works under way: phase, crew, materials (see sites.ts). */
  site?: Site;
}
/** Level people can use: the new floors only count once they are finished. */
export const levelOf = (b: Building) => (b.site?.k === 'raise' ? Math.max(1, b.lv - 1) : b.lv);
/**
 * How many ordinary plots a large one is worth, in people and in work. A villa in its grounds is one home however wide
 * the lawn; elsewhere car parks and courtyards take their share. Public buildings already count their size.
 */
export const spread = (b: Building) =>
  b.n < 2 || BUILDINGS[b.type].cat !== 'zone' || manor(b) ? 1 : b.n * b.n * (b.type === 'res' ? 0.85 : 0.6);
/** A house alone in its grounds. */
export const manor = (b: Building) => b.type === 'res' && b.n > 1 && b.lv === 1;
/** Ground set aside for works still being paid for. Nobody else builds there, or months of savings end in a refund. */
export const staked = (w: World, c: City) => new Set(c.projects.flatMap((q) => w.footprint(q.x, q.y, q.n)));
/** Every town starts with a hall unlike its neighbours'. Mayors change it as they like. */
export const hallOf = (city: number) =>
  packHall({
    shape: [0, 1, 3, 5][city % 4],
    wall: [0, 1, 5, 2][city % 4],
    roof: [0, 1, 2, 4][city % 4],
    yard: city % 6,
  });
/** A group of wild animals of one species. */
export interface Herd {
  id: number;
  k: Animal;
  x: number;
  y: number;
  /** Its animals, one by one (see beasts.ts). */
  m: Beast[];
  tx: number;
  ty: number;
  /** Hunger of predators, 0 to 100. */
  hunger: number;
  /** 0 awake, 1 hibernating, 2 on a long flight. */
  s: 0 | 1 | 2;
  /** Fear of people it has learned, 0 to 100 (see hunting.ts). */
  f: number;
}
/** A wild animal being nursed: its town, and the day it goes home. */
export interface Patient {
  k: Animal;
  m: Beast;
  city: number;
  until: number;
}
/** Emergency vehicle. `base` is the building it returns to, 0 when it comes from the region. */
export interface Crew {
  id: number;
  k: CrewKind;
  city: number;
  base: number;
  x: number;
  y: number;
  /** Remaining cells to drive through (vehicles) or target cell (planes). */
  path: number[];
  target: number;
  busy: boolean;
  back: boolean;
  /** The whole way of this leg, for those who watch it go. */
  way: number[];
  /** Call it answers, 0 for a fire in the woods or the snow; ticks of work left, and who is on board. */
  call: number;
  left: number;
  staff: number[];
  /** Water bomber it flies, tick of its take-off, drops of this mission. */
  plane?: number;
  since?: number;
  drops?: number;
  /** Patient on the stretcher, on the way to hospital. */
  rider?: number;
}
/** Somebody needs help: see calls.ts. */
export interface Call {
  id: number;
  k: CallKind;
  city: number;
  /** Street cell where they are waited for. */
  i: number;
  /** Building, person in trouble and culprit, 0 when there is none. */
  b: number;
  who: number;
  by: number;
  at: number;
  until: number;
  /** Services that have done their part. */
  done: Service[];
  /** The mayor sent somebody in person. */
  mine: boolean;
  /** Town that lent a hand. */
  from?: number;
}
export interface Project {
  id: number;
  type: BType;
  x: number;
  y: number;
  /** Side of the plot. */
  n: number;
  cost: number;
  paid: number;
  rig: boolean;
}
/** A decision waiting on the mayor's desk: `key` points to a template in files.ts. */
export interface Dossier {
  id: number;
  key: string;
  until: number;
  /** Building or cell concerned. */
  at: number;
  who: string;
  bribe: number;
  cost: number;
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
  /** Experience, see VETERANCY. */
  xp: number;
  /** Fear of bullets, 0 to 1: troops on foot crouch, then lie flat. */
  sup: number;
  /** Building it holds (0: none), sandbags in place from 0 to 1, hours spent surrounded in it (see garrison.ts). */
  fort: number;
  dug: number;
  cut: number;
  /** Personal orders, null when headquarters decides. */
  ord: UnitOrder | null;
}
/** Destination, where it started from, place in the formation, and prey if any. */
export interface UnitOrder {
  k: Exclude<Order, 'free' | 'leave'>;
  x: number;
  y: number;
  fx: number;
  fy: number;
  dx: number;
  dy: number;
  /** Unit or building to destroy, or building to hold, 0 for none. */
  foe: number;
  target: number;
  /** Given by headquarters, which takes it back when it likes. */
  hq?: boolean;
}
/** What a fallen building leaves behind, until somebody clears it. */
export interface Ruin extends Omit<RuinDTO, 'age'> {
  day: number;
}
export interface War {
  id: number;
  a: number;
  b: number;
  goal: Goal;
  start: number;
  /** Round of battle it began at: a campaign is counted in rounds, whatever the pace of the town (see `campaign`). */
  since: number;
  fatigue: [number, number];
  land: [number, number];
  dead: [number, number];
  losses: [number, number];
  siege: [number, number];
  took: number[];
  asked: number;
}
/** The laboratory of a town: see shared/lab.ts. */
export interface Tech {
  done: string[];
  /** Days since the last school closed among the ruins (see matter.ts). */
  fade: number;
  /** Being looked for, and what comes next, in order. */
  cur: string;
  queue: string[];
  pts: number;
  /** Points a day the town finds by itself, then with the help of its budget. */
  base: number;
  rate: number;
  /** Grant voted (rank in LAB_FUNDS), and what it really cost today. */
  fund: number;
  cost: number;
  /** Researchers at work. */
  team: number;
}
export const newTech = (): Tech => ({
  done: [],
  fade: 0,
  cur: 'grid',
  queue: [],
  pts: 0,
  base: 0,
  rate: 0,
  fund: 0,
  cost: 0,
  team: 0,
});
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
  /** Image left by what they said in debates. */
  stand: Vec;
}
/** A story on its way through a city. Who knows it is written in each citizen's `rum`. */
export interface Rumour {
  id: number;
  city: number;
  kind: RumourKind;
  /** Person it is about, and candidate number when it targets one (0: the town hall). */
  about: string;
  target: number;
  /** Citizen who said it first. */
  from: number;
  day: number;
  real: boolean;
  curve: number[];
  peak: number;
  used: RumourReply[];
  traced: boolean;
  /** Yesterday's count: share who heard, share who believe, most common version. */
  heard: number;
  bel: number;
  ver: number;
}
export interface Seat {
  id: number;
  g: number;
  /** Favours owed to the mayor. */
  fav: number;
}
export interface Debate {
  day: number;
  cand: number;
  rival: string;
  against: number;
  rounds: RoundDTO[];
  i: number;
  gain: number;
}
export interface Gang {
  id: number;
  name: string;
  x: number;
  y: number;
  power: number;
  members: number[];
}
/** Comings and goings of a year, with their reasons, births, deaths and total age at death. */
export interface Flows {
  in: Partial<Record<MoveReason, number>>;
  out: Partial<Record<MoveReason, number>>;
  born: number;
  died: number;
  years: number;
}
export interface City extends CityV21, CityV22 {
  id: number;
  name: string;
  x: number;
  y: number;
  founded: boolean;
  linked: boolean;
  /** What it builds with today (rank in matter.ts), and days since better became out of reach. */
  matter: number;
  pinch: number;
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
  /** Homes, shops, workshops, offices. */
  demand: [number, number, number, number];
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
  /** Loans still running, and what past ones left in the memory of lenders, -50 to 20 (see finance.ts). */
  loans: LoanDTO[];
  credit: number;
  quarters: QuarterDTO[];
  vision: VisionDTO;
  relations: number[];
  history: HistoryDTO;
  boost: number;
  land: number;
  buzz: number;
  axis: { bx: number; by: number };
  brain: Brain;
  plu: Plu;
  /** Upkeep of the streets: see ROADWORKS. */
  roadworks: Roadworks;
  /** Who decides to send help, service by service. */
  duty: Record<Service, Duty>;
  /** Calls answered in time, calls missed, and hours it usually takes. */
  sos: { done: number; lost: number; wait: number };
  /** State of the streets, 0 to 100, and what the road crew spent today. */
  streets: number;
  mended: number;
  /** Upkeep of the networks (see faults.ts). */
  mains: Mains;
  tech: Tech;
  stance: Stance;
  /** Units being built: hours left, and price paid. */
  queue: { id: number; k: UnitKind; base: number; left: number; cost: number }[];
  /** The head of the army, a small network (see tactics.ts). */
  general: General;
  /** Authority, 0 to 100, and dissent it breeds (see regime.ts). */
  rule: number;
  dissent: number;
  rally: [number, number] | null;
  strikes: number[];
  mines: number[];
  allies: number[];
  rancor: number[];
  /** Its people, the story it tells about itself, its named grudges and who it answers to (see heritage.ts, bonds.ts). */
  folk: CultureId;
  tales: [day: number, text: string][];
  feuds: Feud[];
  bond: Bond | null;
  /** How its present mayor thinks. */
  mind: MindId;
  truce: number;
  alert: number;
  shelter: number;
  annals: AnnalDTO[];
  /** Experience in each craft, earned yesterday, craft learned first, and the person who embodies each one. */
  crafts: Record<CraftId, number>;
  gains: Record<CraftId, number>;
  focus: CraftId | '';
  masters: Partial<Record<CraftId, number>>;
  lessons: Record<string, number>;
  trial: { t: string; day: number; v: number; ref: number } | null;
  stock: Stock;
  made: Stock;
  used: Stock;
  /** Money made or spent on the resource market today. */
  trade: { imports: number; exports: number; local: number };
  waste: number;
  handled: number;
  drugs: number;
  ac: number;
  society: Society;
  /** 0: everything is automatic. 1: large permits need the mayor. 2: every renovation does. */
  permits: 0 | 1 | 2;
  files: Dossier[];
  projects: Project[];
  /** Housing market: price index, average rent, share of empty homes, recent sales. */
  realty: { index: number; rent: number; empty: number; sales: number };
  /** Inequality of wealth (Gini, 0 to 1) and adults in each class. */
  gini: number;
  /** Firms, pensions and wages: see till.ts. */
  till: Till;
  classes: number[];
  /** Money moved by treaties today. */
  deals: { in: number; out: number };
  /** Crime boss, if there is one. */
  boss: number;
  gas: [number, number];
  air: Air;
  /** Cleanliness of the river, 0 to 100, and noise around homes. */
  river: number;
  noise: number;
  smog: boolean;
  fete: string;
  /** How the mayor wants the feasts of the calendar, and whether the police watches over them. */
  feasts: { style: FeastStyle; guard: boolean };
  /** Earth dug and kept for the next embankment, in steps of height. */
  soil: number;
  /** Demography of this year and of the last one. */
  flows: Flows;
  lastFlows: Flows;
  council: Seat[];
  debate: Debate | null;
  /** Newspaper: latest issues first, figures of the previous one, people already portrayed. */
  papers: PaperDTO[];
  /** Age reached, best ever, day of foundation, largest population, days spent almost empty (see ages.ts). */
  age: number;
  best: number;
  since: number;
  peak: number;
  lean: number;
  /** Last day of war here (-1: never), and share of adults who lived through it. */
  scar: number;
  witness: number;
  /** Warheads ready, days left on the next one, automatic answer to a strike, end of the disgrace (see atom.ts). */
  heads: number;
  forge: number;
  answer: boolean;
  pariah: number;
  orbit: OrbitDTO;
  facts: Facts | null;
  portraits: number[];
  rules: Partial<Record<Resource, StockRule>>;
  tariff: number;
  far: number[];
  hauled: number;
  leases: number;
  gasSaved: number;
  sealed: number;
  bio: number;
  measures: MeasureId[];
  surveys: number;
  kept: number;
  stood: number;
  endured: number;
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
  /** Experience in each role, and shops owned. */
  xp: Record<string, number>;
  shops: number[];
  mode: PlayMode;
  /** May use the administration panel and change world settings. */
  admin: boolean;
  house: HouseDTO;
  /** Campaign or challenge under way, best medal of each, ambitions fulfilled (see quest.ts). */
  quest: Quest | null;
  medals: Partial<Record<ScenarioId, number>>;
  feats: FeatId[];
  /** Legends heard of, or met (see legends.ts). */
  album: Album;
  /** Fame earned in office, talents chosen with it, and hundreds of inhabitants already celebrated. */
  fame: number;
  talents: TalentId[];
  crowd: number;
  /** City whose seat was taken last, and the ambitions it already fulfilled that day: those are nobody's merit. */
  took: number;
  bequest: FeatId[];
  /** Came with a new game, has not said yet how they want to play. */
  fresh: boolean;
}
export interface Quest {
  id: ScenarioId;
  city: number;
  /** Day the clock started, -1 while the town is still too small. */
  start: number;
  /** Day of the last step of the story. */
  since: number;
  step: number;
  scene: boolean;
  marks: Mark[];
  cast: Partial<Record<Part, number>>;
  /** Weight of the evidence gathered. Never shown: the verdict is a surprise. */
  proof: number;
  goals: number[];
  /** Aims of the act or horizon under way, and what the counters said when it began. */
  list: Aim[];
  base: Partial<Record<Metric, number>>;
  held: number;
  ending: QuestDTO['ending'];
  medal: number;
}
/** A drawn line. `now`: boardings of the day at each stop; `live`: most a stop can take today, 0 when nothing runs. */
export interface Route extends RouteDTO {
  day: number;
  now: number[];
  live?: number;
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

const LAYERS = [
  'height',
  'tree',
  'road',
  'zone',
  'tall',
  'owner',
  'wall',
  'flora',
  'burn',
  'rail',
  'span',
  'over',
  'flow',
  'net',
  'forage',
  'fallout',
  'quarter',
  'surf',
  'pipes',
  'wood',
  'lawn',
] as const;

/** Everyone alive, and who lives in which town without asking all the others. */
class Register extends Map<number, Agent> {
  /** Goes up with every birth, death or move between towns. */
  moves = 0;
  private lists: Agent[][] = [];
  private drawn = -1;
  override set(id: number, a: Agent) {
    this.moves = (this.moves ?? 0) + 1;
    return super.set(id, a);
  }
  override delete(id: number) {
    this.moves++;
    return super.delete(id);
  }
  of(city: number): Agent[] {
    if (this.drawn !== this.moves) {
      this.drawn = this.moves;
      this.lists = [];
      for (const a of this.values()) (this.lists[a.city] ??= []).push(a);
    }
    return this.lists[city] ?? [];
  }
}

/** Cells the machines may leave shaped by hand, at most. */
const MOST_DIGS = 3000;

export class World {
  tick = 0;
  seed: number;
  rng: Rng;
  nextId = 1;
  height!: Uint8Array;
  tree!: Uint8Array;
  road = new Uint8Array(CELLS);
  zone = new Uint8Array(CELLS);
  /** Most floors allowed on this ground, 0 to follow the rules of the town (see heights.ts). */
  tall = new Uint8Array(CELLS);
  owner = new Uint8Array(CELLS); /** 0 nothing, otherwise rampart strength (1 to 100) */
  wall = new Uint8Array(CELLS);
  /** Tree species (see SPECIES). */
  flora = new Uint8Array(CELLS);
  /** Forest fire: 1 to 60 hours of burning, 100 to 200 scorched ground. */
  burn = new Uint8Array(CELLS);
  /** Railway: 1 single track, 2 double track. A track may cross a road: that is a level crossing. */
  rail = new Uint8Array(CELLS);
  /** Second level: 1 to 3 on a slope, 4 on a bridge that streets and tracks pass under, 5 to 8 for tunnels. */
  span = new Uint8Array(CELLS);
  /** What the second level carries: see `overOf` in shared/carriage.ts. */
  over = new Uint8Array(CELLS);
  /** Way through each cell of motorway: see `Lanes` in shared/carriage.ts. */
  flow = new Uint8Array(CELLS);
  /** Utilities buried or hung over a cell: bits of NETS. */
  net = new Uint8Array(CELLS);
  /** What there is to eat for grazing animals, 0 to 200 (see fauna.ts). */
  forage = new Uint8Array(CELLS);
  /** Radioactive dust, 0 to 250 (see atom.ts). */
  fallout = new Uint8Array(CELLS);
  /** District number, 0 for none (see quarters.ts). */
  quarter = new Uint8Array(CELLS);
  /** State of the streets: see `TRACK` in shared/constants.ts. */
  surf = new Uint8Array(CELLS);
  /** Age of what runs under or over each cell: 0 new, 100 at the end of its life (see faults.ts). */
  pipes = new Uint8Array(CELLS);
  /** Choices of the towns for their forests and how fresh the stumps are, then the height of mown grass (nature.ts). */
  wood = new Uint8Array(CELLS);
  lawn = new Uint8Array(CELLS);
  at = new Int32Array(CELLS); // id of the building standing on the cell
  pollution = new Float32Array(CELLS);
  value = new Float32Array(CELLS);
  traffic = new Float32Array(CELLS);
  danger = new Float32Array(CELLS);
  /** Recomputed every day, not saved. */
  noise = new Float32Array(CELLS);
  /** Average class of the residents around each cell, 0 where nobody lives (see districts.ts). */
  standing = new Float32Array(CELLS);
  /** Bad neighbours felt in each cell (see nuisance.ts). */
  nuisance = new Float32Array(CELLS);
  cover: Record<ServiceKey, Uint8Array>;
  /** What each connected network makes and uses, by component (see grid.ts). Worked out again at every balance, never saved. */
  flows: Record<Net, Map<number, { has: number; used: number }>> = {
    power: new Map(),
    water: new Map(),
    gas: new Map(),
  };
  agents = new Register();
  buildings = new Map<number, Building>();
  cities: City[] = [];
  players: Player[] = [];
  contracts: Contract[] = [];
  units = new Map<number, Unit>();
  wars: War[] = [];
  news: NewsDTO[] = [];
  weather: {
    kind: Weather;
    temp: number;
    wind: number;
    until: number;
    dir: number;
    next: [Weather, number][];
    began?: number;
  } = {
    kind: 'clear',
    temp: 14,
    wind: 0.4,
    until: 0,
    dir: 0.6,
    next: [],
  };
  opts: Options = defaultOptions();
  /** Rounds of battle fought so far: about one a second for whoever watches, several within ten minutes of the town. */
  beat = 0;
  /**
   * Trails and ski runs of the day, as they were first read from the ground. Saved: read again at noon on ground that has
   * changed since, they could lead elsewhere, and a reloaded game would go its own way.
   */
  outings = noOutings();
  /** Beaches of the day, one by town (see beach.ts). */
  shore: { day: number; list: (Beach | null)[] } = { day: -1, list: [] };
  /** Rise of the water in height steps, soaked ground, snow on the hills, dryness of the forest. */
  flood = 0;
  wet = 20;
  snowpack = 0;
  /** Ice on rivers, lakes and along the coast: 0 open water, 1 a hard winter. */
  ice = 0;
  dry = 30;
  herds: Herd[] = [];
  /** Wounded animals in care, and cells of the region laid bare by clear cuts. */
  ward: Patient[] = [];
  bared = 0;
  /** Distant event that puts families on the road, if any. */
  wave: Wave | null = null;
  /** Migrants currently beyond the map, waiting for their season. */
  away: Partial<Record<Animal, Beast[]>> = {};
  /** Census of the wild: births, deaths and their causes, curves. */
  eco: Eco = blankEco();
  /** Legends of the region (see legends.ts). */
  lore: Lore;
  /** What animals sense, refreshed every day. */
  habitat: Habitat = emptyHabitat();
  crews: Crew[] = [];
  /** Calls for help still open. */
  calls: Call[] = [];
  /** Crowds in the street, and people living in empty buildings. */
  marches: March[] = [];
  /** What people stop to look at (see onlookers.ts). */
  sights: Sight[] = [];
  squats: Squat[] = [];
  /** Concerts, street parties and weddings to come or under way. */
  gatherings: Gathering[] = [];
  stars: Star[] = [];
  /** Day before which nobody in the region plans an attack again. */
  dread = 0;
  /** Transport companies, and a number that moves with their fleets (see haulers.ts). */
  haulers: Hauler[] = [];
  /** Construction firms, and their vehicles on the road (see builders.ts, trucks.ts). */
  builders: Firm[] = [];
  runs: Run[] = [];
  hauls = 0;
  /** Crashed cars: cell and tick of removal. */
  wrecks: { i: number; until: number }[] = [];
  /** Shells of cars burnt or carried away (see hulks.ts). */
  hulks: Hulk[] = [];
  /** Sandbags piled up by engineers led in person (see lead.ts). */
  heaps: Heap[] = [];
  /** Current price of each resource compared with its usual price. */
  prices: Stock = emptyStock(1);
  /** Economic weather of the world and its contracts (see economy.ts), deposits, powers and skies that threaten. */
  market: Market = newMarket();
  veins: Deposit[] = [];
  /** What the map maker wrote: ranges, lakes, rivers. */
  places: PlaceDTO[] = [];
  /** First beds of the streams, see rills.ts. */
  rills: Rill[] = [];
  /** Goes up when a stream changes its course. */
  placesVersion = 0;
  threat: ThreatDTO | null = null;
  wrath: WrathDTO | null = null;
  treaties: TreatyDTO[] = [];
  /** How dramatic recent days were, 0 to 100 (see director.ts). */
  tension = 0;
  /** The long story: era, missiles in flight, dust in the sky, cities that are no more, firsts in space. */
  era: { k: EraId; since: number; log: [EraId, number][] } = { k: 'dawn', since: 0, log: [] };
  salvos: SalvoDTO[] = [];
  dim = 0;
  lost: FallenDTO[] = [];
  firsts: Partial<Record<MissionId, string>> = {};
  rumours: Rumour[] = [];
  /** Rubble on the map, and the ruin lying on each cell (its number, 0 for none). */
  ruins: Ruin[] = [];
  /** Villages founded by the towns. */
  hamlets: Hamlet[] = [];
  /** Marvels carried off after a war, and rights of the last winners. See plunder.ts. */
  loot: Loot[] = [];
  spoils: Spoil[] = [];
  rubble = new Int32Array(CELLS);
  /**
   * Ground shaped by the machines: sixteen measures a cell on top of the relief of the map (see `DIG`), and the day of the
   * work. The lists are replaced, never written into: undoing keeps the old ones.
   */
  digs = new Map<number, [number[], number]>();
  /** Cells whose measures changed since the last message. */
  freshDigs = new Set<number>();
  /** Scheduled transport, derived from stations, tracks, ports and airports (see transport.ts). */
  lines: LineDTO[] = [];
  /** Bus and tram lines drawn by mayors, and the cells from which people walk to each of them (one bit per line). */
  routes: Route[] = [];
  near = new Uint32Array(CELLS);
  linesKey = '';
  /** Lines already inaugurated: the news are told once. */
  opened: string[] = [];
  /** Plane that flies each air route, and the day they were last handed out. */
  pilots: Record<string, number> = {};
  /** Bumped whenever a track is laid or removed. */
  railVersion = 1;
  /** Bumped by earthworks: shores move, and shipping lines with them. */
  landVersion = 1;
  /** Undo history of each player, never saved (see edit.ts). */
  journal = new Map<number, Journal>();
  /** Intensity of burning cells, 0 to 4: follows `flames`. */
  heat = new Map<number, number>();
  /** True while a god-mode command runs: no compensation, no construction delay. */
  divine = false;
  roads: RoadNet;
  grid: Grid;
  /** Cells on fire and cells under water: derived from the layers, rebuilt on load. */
  flames = new Set<number>();
  flooded = new Set<number>();
  // --- transient data, broadcast then emptied by the network layer ---
  trips = new Map<number, TripDTO>();
  /** Ticks before somebody on the way gets there, 0 for whoever has arrived. Rules ask this, never the trip itself. */
  onTheWay(id: number): number {
    const t = this.trips.get(id);
    return t ? Math.max(0, t.s + t.d - this.tick) : 0;
  }
  newTrips: TripDTO[] = [];
  /** Cars at rest: building where each driver left theirs, and how many stand at each building. */
  parked = new Map<number, number>();
  /** What waits outside for those who are out: they go home with what they came with (1 car, 3 bicycle, 4 motorbike). */
  rides = new Map<number, 1 | 3 | 4>();
  /** What the crowd adds to the time each cell of street takes, 0 to 4: drivers know which ones are blocked. */
  crowd = new Uint8Array(CELLS);
  lots = new Map<number, number>();
  /** Bicycles of the town, by rack: see garage.ts. */
  docks = new Map<number, number>();
  /** Drivers who found no room, by destination, and what car parks brought to each town today. */
  seek = new Map<number, number>();
  fees: number[] = [];
  dirtyCells = new Set<number>();
  dirtyBuildings = new Set<number>();
  removed: number[] = [];
  freshNews: NewsDTO[] = [];
  fx: FxDTO[] = [];
  /** Forget what was waiting to be sent: nobody is watching this world. */
  hush() {
    this.newTrips = [];
    this.freshNews = [];
    this.fx = [];
    this.removed = [];
    this.dirtyCells.clear();
    this.freshDigs.clear();
    this.greened.clear();
    this.dirtyBuildings.clear();
  }
  bVersion = 1;
  /** Who has something to do at a given tick: nobody else is even looked at. Rebuilt after loading. */
  private diary = new Map<number, number[]>();
  private diaryDay = -1;
  /** Books the next decision of a citizen. The only way to change `next` once they live in the world. */
  wake(a: Agent, tick: number) {
    a.next = tick;
    this.note(a);
  }
  private note(a: Agent) {
    const t = Math.max(a.next, this.tick + 1),
      l = this.diary.get(t);
    if (l) l.push(a.id);
    else this.diary.set(t, [a.id]);
  }
  /** One of the parents is in the same place. */
  parentAt(a: Agent) {
    return a.parents.some((id) => {
      const p = this.agents.get(id);
      return !!p && p.at === a.at && (a.at !== 0 || p.act === 'beach');
    });
  }
  /** Citizens due now, oldest identifier first, each of them once. */
  due(): number[] {
    if (this.diaryDay !== this.day) {
      // A fresh page every day also catches whoever was changed by hand, in a test or a tool.
      this.diaryDay = this.day;
      this.diary.clear();
      this.tick--;
      for (const a of this.agents.values()) this.note(a);
      this.tick++;
    }
    const l = this.diary.get(this.tick);
    if (!l) return [];
    this.diary.delete(this.tick);
    l.sort((p, q) => p - q);
    return l.filter((id, i) => id !== l[i - 1] && (this.agents.get(id)?.next ?? Infinity) <= this.tick);
  }
  private typeCache: Partial<Record<BType, Building[]>>[] = [];
  private typeVersion = 0;

  /** Side of the map, name given to this game and key of its file (see store.ts). */
  side = MAP;
  title = '';
  key = '';

  constructor(seed: number, blank = false, kind?: Landscape) {
    this.seed = seed;
    this.rng = new Rng(seed);
    this.lore = newLore(seed);
    const mk = () => new Uint8Array(CELLS);
    this.cover = {
      police: mk(),
      fire: mk(),
      health: mk(),
      edu: mk(),
      study: mk(),
      leisure: mk(),
      green: mk(),
      faith: mk(),
      transit: mk(),
    };
    this.roads = new RoadNet(this);
    this.grid = new Grid(this);
    if (!blank) {
      const t = generateTerrain(this.rng, kind);
      this.height = t.height;
      this.tree = t.tree;
      this.flora = t.flora;
      this.sites = t.sites;
      this.places = t.places;
      wear(t.places, t.height);
      this.rills = beds(t.places, t.height);
      this.veins = seedVeins(seed, t.height);
      bare(this.veins, this.tree);
    }
  }
  sites: { x: number; y: number }[] = [];

  get day() {
    return Math.floor(this.tick / TICKS_PER_DAY);
  }
  /** Asked several times by every decision: worked out once per tick. */
  private page = calendar(0);
  private pageTick = 0;
  get cal() {
    if (this.pageTick !== this.tick) {
      this.pageTick = this.tick;
      this.page = calendar(this.tick);
    }
    return this.page;
  }
  /** What one sees by the window: hour of the sun, season of the sky, and the same with how much of it has gone. */
  get sky() {
    const { hour, season } = this.cal,
      // Winter is made of the last month and the first two.
      year = ((this.tick / TICKS_PER_DAY) % DAYS_PER_YEAR) / DAYS_PER_YEAR;
    return { hour, season, turn: (year * 4 + 1 / 3) % 4 };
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
  /** Lawns and stumps to tell the players about: far lighter than `touch`, nothing is rebuilt for them. */
  readonly greened = new Set<number>();
  touch(i: number) {
    this.dirtyCells.add(i);
  }
  /** Shapes the ground of a cell, or levels it again. The oldest works are the first that nobody can see any more. */
  dig(i: number, l: number[] | null) {
    this.redig(i, l?.some(Boolean) ? [l, this.day] : undefined);
  }
  /** Puts back exactly what was there: undoing tells works apart by the very list they left. */
  redig(i: number, d: [number[], number] | undefined) {
    if (!this.digs.delete(i) && !d) return;
    if (d) this.digs.set(i, d);
    if (this.digs.size > MOST_DIGS) this.dig(this.digs.keys().next().value!, null);
    this.freshDigs.add(i);
  }
  /** Lays, changes or (level 0) removes a road. A new road brings every utility with it, and takes them away. */
  setRoad(i: number, lv: number, flow = 0) {
    if (!lv || !this.road[i]) {
      this.net[i] = lv ? ALL_NETS : 0;
      this.pipes[i] = 0;
    }
    this.road[i] = lv;
    this.flow[i] = flow;
    if (lv) this.dig(i, null);
    // Freshly laid, or gone.
    this.surf[i] = 0;
    this.tree[i] = 0;
    this.zone[i] = 0;
    this.wall[i] = 0;
    this.touch(i);
    this.roads.bump();
    this.grid.bump();
  }
  setNet(i: number, bits: number) {
    this.net[i] = bits;
    this.touch(i);
    this.grid.bump();
  }
  setSpan(i: number, high: number, over = 0) {
    this.span[i] = high;
    this.over[i] = high ? over : 0;
    if (taken(high) && !this.road[i] && !this.at[i]) this.tree[i] = this.zone[i] = this.wall[i] = 0;
    this.touch(i);
    this.roads.bump();
  }
  setRail(i: number, tracks: number) {
    this.rail[i] = tracks;
    if (tracks) {
      this.dig(i, null);
      this.tree[i] = 0;
      this.zone[i] = 0;
      this.wall[i] = 0;
    }
    this.touch(i);
    this.railVersion++;
  }

  /** Buildings in use of a city by type (derelict ones excluded, index cached as long as nothing changes). */
  of(city: number, type: BType): Building[] {
    if (this.typeVersion !== this.bVersion) {
      this.typeCache = this.cities.map(() => ({}));
      this.typeVersion = this.bVersion;
      for (const b of this.buildings.values()) {
        if (b.dead) continue;
        const t = (this.typeCache[b.city] ??= {});
        (t[b.type] ??= []).push(b);
      }
    }
    return this.typeCache[city]?.[type] ?? [];
  }
  private open: { at: number; l: Building[][] } = { at: -1, l: [] };
  /** Parks, gardens and squares of a town, all together. */
  greens(city: number): Building[] {
    if (this.open.at !== this.bVersion) this.open = { at: this.bVersion, l: [] };
    return (this.open.l[city] ??= OPEN_AIR.flatMap((t) => this.of(city, t)));
  }
  footprint(x: number, y: number, size: number) {
    const r: number[] = [];
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) r.push(idx(x + dx, y + dy));
    return r;
  }
  /** Cell of street in front of a plot, the closest to its middle, or -1. */
  roadBeside(x: number, y: number, size: number): number {
    // Nobody has a front door on a motorway.
    const side = frontOf(this.road, x, y, size);
    if (side === -1) return -1;
    let best = -1,
      bd = Infinity;
    rowBeside(x, y, size, side).forEach((i, k) => {
      const d = Math.abs(k - (size - 1) / 2);
      if (d < bd && i >= 0 && this.road[i] && this.road[i] < HIGHWAY) {
        bd = d;
        best = i;
      }
    });
    return best;
  }
  /** Nearest street from which people walk to a square or a park over free ground, or -1. */
  strollFrom(x: number, y: number, n: number): number {
    const near = this.roadBeside(x, y, n);
    if (near >= 0) return near;
    let edge = this.footprint(x, y, n);
    const seen = new Set(edge);
    for (let d = 0; d < STROLL_IN && edge.length; d++) {
      const next: number[] = [];
      for (const i of edge)
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (!inMap(cx(i) + a, cy(i) + b)) continue;
          const j = i + a + b * MAP;
          if (seen.has(j)) continue;
          seen.add(j);
          if (this.road[j] && this.road[j] < 3) return j;
          const at = this.at[j] && this.buildings.get(this.at[j]);
          if (this.road[j] || this.wall[j] || this.rail[j] || this.isWater(j) || (at && !isGreen(at.type))) continue;
          next.push(j);
        }
      edge = next;
    }
    return -1;
  }
  /** Street a building opens on. Crews of a platform at sea leave from the closest port. */
  access(b: Building): number {
    if (isGreen(b.type)) return this.strollFrom(b.x, b.y, b.n);
    if (b.type !== 'rig') return this.roadBeside(b.x, b.y, b.n);
    let best = -1,
      bd = Infinity;
    for (const p of this.of(b.city, 'port')) {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (p.road >= 0 && p.ready <= this.tick && d < bd) {
        bd = d;
        best = p.road;
      }
    }
    return best;
  }
  addBuilding(city: number, type: BType, x: number, y: number, n = BUILDINGS[type].size): Building {
    const def = BUILDINGS[type],
      cells = this.footprint(x, y, n);
    const b: Building = {
      id: this.id(),
      type,
      x,
      y,
      lv: 1,
      v: this.rng.int(0, 5),
      n,
      city,
      on: type === 'hall',
      why: '',
      fire: 0,
      born: this.day,
      road: isGreen(type) ? this.strollFrom(x, y, n) : this.roadBeside(x, y, n),
      cash: 0,
      owner: 0,
      res: [],
      work: [],
      hp: 100,
      ...buildingV3(),
      ...this.design(city, type, 1),
    };
    // Platforms stand on legs: the sea floor is left alone. A harbour is won over the shore.
    if (!this.wharf(b) && n > 1 && type !== 'rig') {
      const m = Math.round(cells.reduce((s, i) => s + this.height[i], 0) / cells.length);
      for (const i of cells) this.height[i] = m;
      this.bank(x, y, n, m);
    }
    for (const i of cells) {
      if (this.rubble[i]) this.clearRuin(this.rubble[i]);
      this.at[i] = b.id;
      this.dig(i, null);
      this.tree[i] = 0;
      this.wall[i] = 0;
      if (def.cat !== 'zone') this.zone[i] = 0;
      this.touch(i);
    }
    b.gen = this.cities[city] ? genOf(this.cities[city].tech.done) : 0;
    if (type === 'hall') b.look = hallOf(city);
    // Construction site: nothing works before the end of the works.
    b.ready = this.divine
      ? 0
      : this.tick +
        Math.round(
          siteTicks(b) *
            (def.cat !== 'zone' && talent(this, this.cities[city], 'swift') ? 0.67 : 1) *
            (this.cities[city]?.tech.done.includes('prefab') && def.cat !== 'marvel' ? 0.8 : 1),
        );
    if (b.ready > this.tick) b.why = 'En chantier';
    this.buildings.set(b.id, b);
    this.bVersion++;
    this.dirtyBuildings.add(b.id);
    return b;
  }
  /** Levels the platform of a harbour just above the water and dredges the basin in front of its quay. */
  private wharf(b: Building): boolean {
    if (!isHarbour(b.type, b.n)) return false;
    const free = (i: number) => !this.at[i] && !this.road[i] && !this.rail[i] && !this.wall[i] && !this.span[i],
      { side } = harbourAt(this.height, this.road, free, b.x, b.y, b.n);
    if (side < 0) return false;
    b.look = side + 1;
    for (const i of this.footprint(b.x, b.y, b.n)) this.height[i] = WATER;
    this.bank(b.x, b.y, b.n, WATER);
    for (let far = 0; far < BASIN; far++)
      for (let k = 0; k < b.n; k++) {
        const i = offQuay(b, side as Side, k, far);
        if (this.height[i] <= WATER - DRAUGHT) continue;
        this.height[i] = WATER - DRAUGHT;
        this.dig(i, null);
        this.tree[i] = this.zone[i] = 0;
        this.touch(i);
      }
    // Shores have moved: shipping lines must follow.
    this.landVersion++;
    return true;
  }
  /** Banks around a large site: free ground next to it slopes away one step per cell instead of ending in a cliff. */
  private bank(x: number, y: number, n: number, m: number) {
    for (let ring = 1; ring <= 3; ring++)
      for (let b = -ring; b < n + ring; b++)
        for (let a = -ring; a < n + ring; a++) {
          const edge = Math.max(-a, a - n + 1, -b, b - n + 1);
          if (edge !== ring || !inMap(x + a, y + b)) continue;
          const i = idx(x + a, y + b),
            h = this.height[i];
          if (this.at[i] || this.road[i] || this.rail[i] || this.wall[i] || h < WATER) continue;
          const to = Math.max(WATER, m - ring, Math.min(m + ring, h));
          if (to === h) continue;
          this.height[i] = to;
          this.touch(i);
        }
  }
  /** Design of a new or renovated building: unique seed, planning style, period, number of floors. */
  /** `most`: floors asked for there, 0 to let the builders decide. */
  design(city: number, type: BType, lv: number, n = 1, most = 0) {
    const r = this.rng,
      p = this.cities[city]?.plu ?? { style: 0, height: 3, green: 1, lots: 2 };
    // Some owners do as they please: the city keeps its surprises.
    const s = r.chance(0.88) ? p.style : r.int(0, 4),
      e = Math.floor(this.cal.year / 10) * 10,
      c = this.cities[city],
      // The first towers of a town are modest; a city of five thousand builds the tallest.
      grand = c ? clamp((c.pop - 900) / 4000, 0, 1) : 0;
    const f =
      type === 'res'
        ? lv === 1
          ? r.int(1, 2)
          : lv === 2
            ? r.int(3, 5) + (p.green === 0 ? 1 : 0)
            : r.int(8, 10) + Math.round(grand * 6)
        : type === 'com'
          ? lv === 1
            ? r.int(1, 2)
            : lv === 2
              ? r.int(3, 4)
              : r.int(10, 12) + Math.round(grand * 10)
          : type === 'off'
            ? lv === 1
              ? r.int(2, 3)
              : lv === 2
                ? r.int(4, 6)
                : r.int(10, 12) + Math.round(grand * 10)
            : lv;
    const low = lowest(type, lv),
      floors = !most || !climbs(type) ? f : lv > 2 ? Math.max(low, most) : clamp(f, low, Math.max(low, most));
    // Shopping centres and factories are wide and low.
    return {
      g: r.int(1, 1e6),
      mat: c?.matter ?? STEEL,
      rag: false,
      s,
      e,
      f: n > 1 && type !== 'res' ? r.int(1, 2) : floors,
    };
  }
  /** Everyone leaves the building: homes and jobs are lost. */
  evict(b: Building) {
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
    b.res = [];
    b.work = [];
    b.owner = 0;
  }
  /** The building falls: everyone sees it go down, and its rubble stays. */
  wreck(b: Building, why = '') {
    this.fx.push({ k: 'collapse', x: b.x + b.n / 2, y: b.y + b.n / 2, r: b.n + b.lv * 0.4, id: b.id });
    if (this.units.size) buried(this, b);
    this.removeBuilding(b);
    this.heap(b, false, why);
  }
  /** Leaves the rubble of a building on its plot. `cart`: lorries are already on their way for it. */
  heap(b: Building, cart = false, why = '') {
    // A lawn or a cabin leaves nothing worth clearing.
    if (isGreen(b.type) || b.type === 'cabin') return;
    const q: Ruin = { i: b.id, x: b.x, y: b.y, n: b.n, t: b.type, lv: b.lv, g: b.g, w: b.dead ? 25 : 0, day: this.day };
    if (why) q.why = why;
    if (cart) q.cart = q.loads = loadsOf(q);
    this.ruins.push(q);
    for (const i of this.footprint(q.x, q.y, q.n)) this.rubble[i] = q.i;
  }
  /** Rubble is carted away. */
  clearRuin(id: number) {
    const q = this.ruins.find((r) => r.i === id);
    if (!q) return;
    this.ruins = this.ruins.filter((r) => r !== q);
    for (const i of this.footprint(q.x, q.y, q.n)) if (this.rubble[i] === id) this.rubble[i] = 0;
  }
  removeBuilding(b: Building) {
    for (const i of this.footprint(b.x, b.y, b.n)) {
      this.at[i] = 0;
      this.touch(i);
    }
    this.evict(b);
    this.buildings.delete(b.id);
    this.bVersion++;
    this.dirtyBuildings.delete(b.id);
    this.removed.push(b.id);
  }
  cap(b: Building) {
    if (b.dead || b.keep) return 0;
    // A room more under the roof, a floor more on a tower.
    return b.type === 'res'
      ? Math.round(BUILDINGS.res.cap[levelOf(b) - 1] * (1 + 0.2 * b.ext) * spread(b) * stacked(b))
      : b.type === 'cabin'
        ? BUILDINGS.cabin.cap[0]
        : 0;
  }
  /**
   * Cars a street takes before its queue stops clearing. A village leaves for work at the same hour; the more people a
   * town has, the more they spread over the day: shifts, shops, deliveries at night. The same avenue then serves far
   * more of them. `kind`: when it is not the street itself, but what passes above.
   */
  carries(i: number, kind = this.road[i]) {
    const o = this.owner[i];
    return ROAD_CAPACITY[kind] * (o ? clamp(Math.sqrt(this.cities[o - 1].pop / 600), 1, 6) : 1);
  }
  jobsOf(b: Building) {
    // A plant out on its own is watched from town: nobody can walk there.
    if (b.dead || b.road < 0) return 0;
    const j = BUILDINGS[b.type].jobs;
    return Math.round(j[Math.min(levelOf(b), j.length) - 1] * (1 + EXT.jobs * b.ext) * spread(b) * stacked(b));
  }
  cellOf(b: Building) {
    return idx(b.x, b.y);
  }
  /** Citizens of a city. */
  *people(city: number) {
    const all = this.agents,
      v = all.moves;
    for (const a of all.of(city)) {
      // Somebody died or left since the list was drawn up?
      if (all.moves !== v && (a.city !== city || all.get(a.id) !== a)) continue;
      yield a;
    }
  }
}

/** Length of the works, in ticks. */
export function siteTicks(b: Building) {
  const d = BUILDINGS[b.type],
    hours =
      b.type === 'cabin'
        ? 0
        : b.away
          ? (b.away === 1 ? takeHours : raiseHours)(marvelOf(b.type)!)
          : marvelOf(b.type)
            ? marvelHours(marvelOf(b.type)!)
            : d.cat === 'zone'
              ? (5 + b.lv * 4) * (1 + (b.n - 1) * 0.35) * stacked(b) ** 0.7
              : isGreen(b.type)
                ? 3 + b.n * b.n
                : b.n === 1
                  ? 12
                  : d.cost > 15000
                    ? 36
                    : 22;
  return hours * TICKS_PER_HOUR;
}
const b64 = (a: Uint8Array | Float32Array | Int32Array) =>
  Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
export const encodeLayer = b64;

export interface Outings {
  day: number;
  walks: Record<string, Walk | null>;
  slopes: Record<string, Slope | null>;
  /** Towns at the foot of a real summit. Empty until somebody asks. */
  high: boolean[];
}
function noOutings(day = -1): Outings {
  return { day, walks: {}, slopes: {}, high: [] };
}
/** Those of today: every morning they are read from the ground again. */
export function outingsOf(w: World): Outings {
  if (w.outings.day !== w.day) w.outings = noOutings(w.day);
  return w.outings;
}
/** Where lines start, once the works are over. */
export const TERMINALS = ['station', 'port', 'airport', 'intl'] as const;
/** What the lines depend on: they are drawn again when it changes. */
export function linesDue(w: World): string {
  // A terminal gets its lines the day it opens: nothing else changes in the town at that moment.
  let opened = 0;
  for (const c of w.cities) for (const t of TERMINALS) for (const b of w.of(c.id, t)) if (b.ready <= w.tick) opened++;
  return `${w.roads.version}/${w.railVersion}/${w.landVersion}/${w.bVersion}/${w.hauls}/${opened}`;
}
export function serialize(w: World): string {
  return JSON.stringify({
    v: 31,
    side: w.side,
    tick: w.tick,
    seed: w.seed,
    rng: w.rng.state,
    nextId: w.nextId,
    sites: w.sites,
    layers: Object.fromEntries(LAYERS.map((l) => [l, b64(w[l])])),
    traffic: b64(w.traffic),
    crowd: b64(w.crowd),
    parked: [...w.parked],
    rides: [...w.rides],
    docks: [...w.docks],
    seek: [...w.seek],
    pollution: b64(w.pollution),
    value: b64(w.value),
    standing: b64(w.standing),
    nuisance: b64(w.nuisance),
    noise: b64(w.noise),
    danger: b64(w.danger),
    // Animals act on what they sensed this morning, not on what is true right now.
    habitat: Object.fromEntries(Object.entries(w.habitat).map(([k, v]) => [k, b64(v)])),
    cover: Object.fromEntries(Object.entries(w.cover).map(([k, v]) => [k, b64(v)])),
    agents: [...w.agents.values()],
    // Whoever is in the street when the server stops is still there when it starts again.
    trips: [...w.trips.values()].filter((t) => t.s + t.d > w.tick).sort((a, b) => a.i - b.i),
    buildings: [...w.buildings.values()],
    cities: w.cities,
    players: w.players,
    contracts: w.contracts,
    units: [...w.units.values()],
    wars: w.wars,
    news: w.news,
    weather: w.weather,
    // With what each earned last night: the towns are paid in the morning. Always written in the same order.
    lines: w.lines.map((l) => Object.fromEntries(Object.entries(l).sort(([a], [b]) => (a < b ? -1 : 1)))),
    // Buses go where the streets were clear the day their line was drawn: read again, it stays that way.
    drawn: w.linesKey === linesDue(w),
    // In the order they were lit: a fire read again must burn as it would have.
    digs: [...w.digs],
    fires: [...w.flames].map((i) => [i, w.heat.get(i) ?? 1]),
    ...Object.fromEntries(FIELDS.map((k) => [k, w[k]])),
  });
}
/** Plain fields of the living world, saved as they are. */
const FIELDS = [
  'opts',
  'flood',
  'wet',
  'snowpack',
  'ice',
  'dry',
  'herds',
  'away',
  'wave',
  'eco',
  'crews',
  'calls',
  'marches',
  'squats',
  'gatherings',
  'sights',
  'stars',
  'dread',
  'haulers',
  'builders',
  'runs',
  'wrecks',
  'hulks',
  'heaps',
  'prices',
  'treaties',
  'tension',
  'rumours',
  'opened',
  'pilots',
  'ruins',
  'hamlets',
  'loot',
  'spoils',
  'era',
  'salvos',
  'dim',
  'lost',
  'firsts',
  'routes',
  'market',
  'veins',
  'places',
  'rills',
  'threat',
  'wrath',
  'title',
  'key',
  'beat',
  'outings',
  'shore',
  'fees',
  'lore',
  'bared',
  'ward',
] as const;
export function deserialize(json: string): World {
  const d = JSON.parse(json);
  resize(d.side ?? 160);
  if (d.v === 1) migrate1(d);
  if (d.v === 2) {
    migrate2(d);
    // Everything version 0.3 brought to life starts from a sensible default.
    for (const a of d.agents) Object.assign(a, { ...agentV3(), ...a });
    for (const b of d.buildings) Object.assign(b, buildingV3());
    for (const c of d.cities) Object.assign(c, cityV3());
    d.players.forEach((p: Player, i: number) => {
      Object.assign(p, playerV3(), { mode: p.city >= 0 ? 'mayor' : 'citizen', admin: i === 0 });
    });
    const height = new Uint8Array(Buffer.from(d.layers.height, 'base64'));
    d.layers.flora = b64(seedFlora(height));
    d.layers.burn = b64(new Uint8Array(CELLS));
    const fresh = new World(d.seed, true);
    for (const k of FIELDS) d[k] = fresh[k];
  }
  if (d.v === 3) migrate3(d);
  if (d.v === 4) migrate4(d);
  if (d.v === 5) migrate5(d);
  if (d.v === 6) migrate6(d);
  if (d.v === 7) migrate7(d);
  if (d.v === 8) migrate8(d);
  if (d.v === 9) migrate9(d);
  if (d.v === 10) migrate10(d);
  if (d.v === 11) migrate11(d);
  if (d.v === 12) migrate12(d);
  if (d.v === 13) migrate13(d);
  if (d.v === 14) migrate14(d);
  if (d.v === 15) migrate15(d);
  if (d.v === 16) migrate16(d);
  if (d.v === 17) migrate17(d);
  if (d.v === 18) migrate18(d);
  if (d.v === 19) migrate19(d);
  if (d.v === 20) migrate20(d);
  // Worlds saved while 1.8 was being written lack what came last.
  if (d.v === 21 && d.cities.some((c: City) => !c.heirlooms)) needsV21(d);
  if (d.v >= 21 && !d.lore) legendsV21(d);
  if (d.v === 21) migrate21(d);
  if (d.v === 22 && d.cities.some((c: City) => !c.unions)) strikesV22(d);
  d.gatherings ??= [];
  d.hamlets ??= [];
  for (const c of d.cities as City[]) {
    c.orbit.aloft ??= 0;
    c.orbit.anger ??= 0;
    c.orbit.soft ??= 0;
    c.orbit.probe ??= 0;
    c.orbit.fall ??= 0;
    c.orbit.wreck ??= 'stand';
    // Steps added since: whoever has a satellite once lit an engine on a stand.
    for (let i = 0; i < c.orbit.done.length; i++) {
      const d = MISSIONS[c.orbit.done[i]];
      if ('after' in d && !c.orbit.done.includes(d.after)) c.orbit.done.push(d.after);
    }
  }
  d.stars ??= [];
  d.dread ??= 0;
  d.ice ??= 0;
  if (!d.veins.some((v: Deposit) => v.k === 'stone')) knollsV22(d);
  for (const c of d.cities) {
    c.creeds ??= newCreeds();
    c.feasts ??= { style: 'plain', guard: false };
    c.mains ??= newMains();
    c.duty.works ??= 0;
    c.tech = { ...newTech(), ...c.tech };
    // Later versions put steps before what a town already knew: it knows them too.
    c.tech.done = grounded(c.tech.done);
  }
  d.layers.pipes ??= oldPipes(d.layers.surf);
  d.pilots ??= {};
  // Newsrooms came a little later still.
  for (const c of d.cities) c.press ??= newPress();
  if (d.v === 22) migrate22(d);
  if (d.v === 23) migrate23(d);
  if (d.v === 24) migrate24(d);
  if (d.v === 25) migrate25(d);
  if (d.v === 26) migrate26(d);
  if (d.v === 27) migrate27(d);
  if (d.v === 28) migrate28(d);
  if (d.v === 29) migrate29(d);
  if (d.v === 30) migrate30(d);
  if (d.v !== 31) throw new Error(`Version de sauvegarde inconnue : ${d.v}`);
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
    ...Object.fromEntries(FIELDS.map((k) => [k, d[k]])),
  });
  // Options added by later versions get their default value.
  const opts = defaultOptions();
  const kept = w.opts as Partial<Options>;
  for (const k of OPTION_KEYS) if (Number.isFinite(kept[k])) opts[k] = kept[k]!;
  w.opts = opts;
  w.beat ??= w.tick;
  w.outings ??= noOutings();
  w.shore ??= { day: -1, list: [] };
  // Until 1.9 the sky could run on a clock of its own: its forecast means nothing on the one everybody shares now.
  if (d.free) Object.assign(w.weather, { until: w.tick + 6 * TICKS_PER_HOUR, next: [], began: w.tick });
  w.rng.state = d.rng;
  for (const q of w.ruins) for (const i of w.footprint(q.x, q.y, q.n)) w.rubble[i] = q.i;
  for (const l of LAYERS) w[l] = u8(d.layers[l]);
  // Before 1.9 streams never moved: their first bed is the one they have.
  if (!w.rills) {
    // Before 1.9, streams ran over the bumps of the ground.
    wear(w.places, w.height, (i) => !w.at[i] && !w.road[i] && !w.rail[i] && !w.wall[i]);
    w.rills = beds(w.places, w.height);
  }
  w.traffic = f32(d.traffic);
  w.crowd = u8(d.crowd);
  w.trips = new Map((d.trips ?? []).map((t: TripDTO) => [t.i, t]));
  w.lines = d.lines ?? [];
  w.parked = new Map(d.parked);
  w.rides = new Map(d.rides);
  w.docks = new Map(d.docks);
  w.seek = new Map(d.seek);
  for (const at of w.parked.values()) w.lots.set(at, (w.lots.get(at) ?? 0) + 1);
  w.pollution = f32(d.pollution);
  w.value = f32(d.value);
  // Absent before 1.2: all three are worked out again on the first morning.
  if (d.standing) w.standing = f32(d.standing);
  if (d.nuisance) w.nuisance = f32(d.nuisance);
  if (d.noise) w.noise = f32(d.noise);
  w.danger = f32(d.danger);
  for (const k of Object.keys(d.cover)) w.cover[k as ServiceKey] = u8(d.cover[k]);
  for (const a of d.agents) w.agents.set(a.id, a);
  for (const b of d.buildings as Building[]) {
    w.buildings.set(b.id, b);
    for (const i of w.footprint(b.x, b.y, b.n)) w.at[i] = b.id;
  }
  w.digs = new Map(d.digs ?? []);
  for (const [i, h] of (d.fires ?? []) as [number, number][]) {
    w.flames.add(i);
    w.heat.set(i, h);
  }
  // Saves older than that list: every fire is an ordinary one.
  for (let i = 0; i < CELLS; i++)
    if (w.burn[i] && w.burn[i] < ASH && !w.flames.has(i)) {
      w.flames.add(i);
      w.heat.set(i, 1);
    }
  w.flooded = reached(w.height, w.wall, Math.floor(w.flood + 0.25));
  for (const u of d.units) w.units.set(u.id, u);
  w.wars = d.wars;
  reachable(w);
  w.roads.bump();
  if (d.habitat) for (const k of Object.keys(d.habitat)) w.habitat[k as keyof Habitat] = f32(d.habitat[k]);
  else sense(w);
  if (d.drawn) w.linesKey = linesDue(w);
  return w;
}
/** v6 (0.6) to v7 (0.7): campaign, challenges and ambitions. */
/** Plots before version 0.8, when nothing was wider than two cells except the international airport. */
const PLOTS_V7: Partial<Record<BType, number>> = Object.fromEntries([
  ...'hall coal solar prison school univ stadium fusion mine port airport barracks airbase navy farm quarry recycler'
    .split(' ')
    .map((t) => [t, 2]),
  ...'hospital courthouse rescue gasplant hydro station wheel arch glasshouse'.split(' ').map((t) => [t, 2]),
  ['intl', 4],
]);
const rescueV20 = () => ({
  duty: { fire: 0, police: 0, health: 0, works: 0 } as Record<Service, Duty>,
  sos: { done: 0, lost: 0, wait: 0 },
});
/** v19 to v20 (both 1.6): streets wear out, plots have a size of their own, and help answers calls. */
function migrate19(d: Save) {
  d.v = 20;
  // Those who were on their way are back at the station.
  d.crews = [];
  d.calls = [];
  d.haulers = [];
  // Houses built one by one since the beginning find their estate, in the order they were built. Nothing tells any more
  // which ones a family designed for itself.
  const seen: Building[] = [];
  for (const b of d.buildings as Building[]) {
    if (b.type !== 'res') continue;
    joinEstate(b, seen);
    seen.push(b);
  }
  const road = new Uint8Array(Buffer.from(d.layers.road, 'base64'));
  // What is already there is neither new nor in ruins.
  d.layers.surf = b64(road.map((r, i) => (r ? 4 + ((i * 37) % 26) : 0)));
  // Older motorways are a single road driven both ways: they stay as they are.
  d.layers.over = b64(new Uint8Array(road.length));
  d.layers.flow = b64(new Uint8Array(road.length));
  for (const c of d.cities) {
    c.plu.lots = c.pop > 500 ? 4 : 2;
    Object.assign(c, { roadworks: 1, streets: 85, mended: 0, ...rescueV20() });
  }
}
/** v18 (1.5) to v19 (1.6): the town may own bicycles. */
function migrate18(d: Save) {
  d.v = 19;
  d.docks = [];
}
/** v24 to v25: regions that kept the ceiling written for their map get the new one, four times as high. A chosen figure stays. */
function migrate24(d: Save) {
  const side = d.side ?? 160;
  if (d.opts?.people === Math.min(8000, Math.round((5000 * side * side) / 160 ** 2 / 100) * 100))
    d.opts.people = crowdFor(side);
  d.v = 25;
}
/** v29 to v30: a war is counted in rounds of battle, no longer in days of the town. */
function migrate29(d: Save) {
  d.v = 30;
  const day = Math.floor(d.tick / TICKS_PER_DAY);
  for (const k of d.wars) k.since ??= (d.beat ?? d.tick) - (day - k.start) * WATCH;
  for (const c of d.cities) c.till ??= newTill();
}
/** v30 to v31: sandbags stay where they were piled up. */
function migrate30(d: Save) {
  d.v = 31;
  d.heaps = [];
}
/** v28 to v29: walls remember what they are made of. */
function migrate28(d: Save) {
  d.v = 29;
  for (const b of d.buildings) {
    b.mat ??= STEEL;
    b.rag ??= false;
  }
  for (const c of d.cities) {
    c.tech.fade = 0;
    c.matter = matterKnown(c.tech.done);
    c.pinch = 0;
  }
}
/** v27 to v28: burnt cars stay where they are until somebody clears them. */
function migrate27(d: Save) {
  d.v = 28;
  d.hulks = [];
}
/** v26 to v27: people stop to look at what happens in the street. */
function migrate26(d: Save) {
  d.v = 27;
  d.sights = [];
}
/** v25 to v26: ruins remember what brought the walls down. Those of before do not know. */
function migrate25(d: Save) {
  d.v = 26;
}
/** v23 to v24: limits of height street by street, and a zone for offices. */
function migrate23(d: Save) {
  d.layers.tall = b64(new Uint8Array(Buffer.from(d.layers.zone, 'base64').length));
  for (const c of d.cities) c.demand[3] ??= 0;
  d.v = 24;
}
/** v22 to v23: regions left at the old ceiling of 3 000 people get the one their map deserves. A chosen figure stays. */
function migrate22(d: Save) {
  if (d.opts?.people === 3000) d.opts.people = crowdFor(d.side ?? 160);
  d.v = 23;
}
/** v17 (1.4) to v18 (1.5): people go home with what they came with. Cars were the only thing left outside until then. */
function migrate17(d: Save) {
  d.v = 18;
  d.rides = (d.parked as [number, number][]).map(([id]) => [id, 1]);
}
/** v16 (1.3) to v17 (1.4): cars take room. The streets are empty on the first morning, and fill up by themselves. */
function migrate16(d: Save) {
  d.v = 17;
  d.crowd = b64(new Uint8Array(CELLS));
  d.parked = [];
  d.seek = [];
  d.fees = [];
}
/** v15 (1.2) to v16 (1.3): every town gets a people, a way of thinking and a memory. */
function migrate15(d: Save) {
  d.v = 16;
  // New species start unknown: they come from outside, one after the other, wherever the land suits them.
  for (const k of ['horse', 'chamois', 'lynx', 'duck', 'squirrel'] as const) {
    d.eco.now[k] = blankTally();
    d.eco.last[k] = blankTally();
    d.eco.n[k] = d.eco.t.map(() => 0);
  }
  const mayors = new Map<number, Agent>(d.agents.map((a: Agent) => [a.id, a]));
  for (const c of d.cities) {
    const k = CULTURE_IDS[(d.seed + c.id * 3) % CULTURE_IDS.length],
      m = mayors.get(c.mayorAgent);
    Object.assign(c, cityV16(k, m ? mindFrom(m.tr) : MIND_IDS[(d.seed + c.id) % MIND_IDS.length]));
    if (c.founded) c.tales.push([c.since ?? 0, cultureOf(k).myths[(d.seed + c.id) % 3].replaceAll('%', c.name)]);
  }
}
/** v14 to v15 (both 1.2): buildings wear out, grow and are modernised; town halls have a look of their own. */
function migrate14(d: Save) {
  d.v = 15;
  for (const b of d.buildings) {
    Object.assign(b, buildingV15());
    // What stands is as worn as it is old, up to a point.
    b.wear = Math.min(40, Math.max(0, Math.floor(d.tick / TICKS_PER_DAY) - b.born) * 0.2);
    if (b.type === 'hall') b.look = hallOf(b.city);
  }
}
/** v13 to v14 (both 1.2): single tracks and viaducts. All tracks were double until then. */
function migrate13(d: Save) {
  d.v = 14;
  const rail = Buffer.from(d.layers.rail, 'base64');
  d.layers.rail = b64(new Uint8Array(rail.map((v) => (v ? 2 : 0))));
  d.layers.span = b64(new Uint8Array(rail.length));
}
/** v12 (1.1) to v13 (1.2): the sky gets its own clock. */
function migrate12(d: Save) {
  d.v = 13;
  d.side = 160;
  d.title = '';
  d.key = '';
  // Their towns were theirs before anybody kept count.
  for (const p of d.players) Object.assign(p, { took: p.city, bequest: [], fresh: false });
}
/** v11 (1.0) to v12 (1.1): soldiers know fear. */
function migrate11(d: Save) {
  d.v = 12;
  for (const u of d.units) u.sup = 0;
}
/** v10 to v11 (both 1.0): named places. A region drawn before them has none, and keeps its relief. */
function migrate10(d: Save) {
  d.v = 11;
  d.places ??= [];
}
/** Early v22: more deposits, and knolls of bare rock, except where something already stands. */
function knollsV22(d: Save) {
  const read = (k: string) => new Uint8Array(Buffer.from(d.layers[k], 'base64')),
    [height, tree, used] = [read('height'), read('tree'), read('road')];
  for (const b of d.buildings)
    for (let y = b.y; y < b.y + b.n; y++) for (let x = b.x; x < b.x + b.n; x++) used[idx(x, y)] = 1;
  enrich(d as unknown as Parameters<typeof enrich>[0], height, (i) => used[i] > 0);
  bare(d.veins, tree);
  d.layers.tree = b64(tree);
}
/** v9 (0.9) to v10 (1.0): deposits, a world market, powers beyond the map, great disasters. */
function migrate9(d: Save) {
  d.v = 10;
  const fresh = new World(d.seed, true);
  d.market = fresh.market;
  d.threat = null;
  d.wrath = null;
  d.veins = seedVeins(d.seed, new Uint8Array(Buffer.from(d.layers.height, 'base64')));
  d.prices = { ...emptyStock(1), ...d.prices };
  for (const b of d.buildings) b.firm = null;
  for (const c of d.cities) {
    Object.assign(c, cityV10());
    for (const k of ['stock', 'made', 'used'] as const) c[k] = { ...emptyStock(0), ...c[k] };
  }
  for (const p of d.players) if (p.quest) Object.assign(p.quest, { list: [], base: {} });
}
/** v8 (0.8) to v9 (0.9): loans, districts, lines drawn by hand, a direction for each city. */
function migrate8(d: Save) {
  d.v = 9;
  d.layers.quarter = b64(new Uint8Array(CELLS));
  d.routes = [];
  for (const a of d.agents) Object.assign(a, agentV9());
  for (const c of d.cities) {
    Object.assign(c, cityV9());
    c.general.plan.odds = [];
  }
}
/** v7 (0.7) to v8 (0.8): every building has its own plot, armies take orders, cities have a regime. */
function migrate7(d: Save) {
  d.v = 8;
  for (const b of d.buildings) b.n = PLOTS_V7[b.type as BType] ?? 1;
  for (const c of d.cities) {
    Object.assign(c, cityV8());
    for (const q of c.projects) q.n = PLOTS_V7[q.type as BType] ?? 1;
    // A city already has a character: its regime starts from its laws, not from zero.
    c.rule = clamp(RULE_REST + c.policies.reduce((s: number, p: string) => s + (LEAN[p] ?? 0), 0));
  }
  // Opinions had all melted into the same soup: convictions are drawn again around what is left of them.
  const dice = new Rng((d.seed ^ 0x5eed) | 0);
  for (const a of d.agents) {
    a.core = a.op.map((v: number) => Math.round(clamp(v + dice.gauss(0, CONVICTION), -100, 100)));
    a.op = [...a.core];
  }
  for (const u of d.units) Object.assign(u, { xp: 0, ord: null });
  for (const c of d.cities) {
    const own = <T extends { city: number }>(l: T[]) => l.filter((q) => q.city === c.id);
    c.crafts = crafted(
      own(d.buildings as Building[]).map((b) => b.type),
      own(d.units as Unit[]).map((u) => u.k),
      c.pop,
    );
  }
  for (const p of d.players)
    Object.assign(p, playerV8(), { fame: FAME_START(p.terms), crowd: Math.floor((d.cities[p.city]?.pop ?? 0) / 100) });
  d.ruins = [];
  d.layers.fallout = b64(new Uint8Array(CELLS));
  Object.assign(d, {
    era: { k: 'rise', since: Math.floor(d.tick / TICKS_PER_DAY), log: [] },
    salvos: [],
    dim: 0,
    lost: [],
    firsts: {},
  });
  // The present age is taken as already celebrated.
  for (const c of d.cities) {
    c.age = c.best = ageOf(
      c.pop,
      CRAFT_IDS.reduce((n, k) => n + craftLevel(c.crafts[k]), 0),
    );
    c.peak = c.pop;
  }
}
function migrate6(d: Save) {
  d.v = 7;
  for (const p of d.players) Object.assign(p, playerV7());
}
/** v5 (0.5) to v6 (0.6): rumours, council, debates, newspaper. */
function migrate5(d: Save) {
  d.v = 6;
  d.rumours = [];
  for (const a of d.agents) Object.assign(a, agentV6());
  for (const c of d.cities) {
    Object.assign(c, cityV6());
    for (const k of c.candidates) k.stand = {};
  }
}
/** v4 (0.4) to v5 (0.5): utilities of their own, grazing land. */
function migrate4(d: Save) {
  d.v = 5;
  const road = new Uint8Array(Buffer.from(d.layers.road, 'base64'));
  d.layers.net = b64(road.map((r) => (r ? ALL_NETS : 0)));
  d.layers.forage = b64(new Uint8Array(CELLS).fill(90));
  for (const c of d.cities) Object.assign(c, cityV5());
  for (const a of d.agents) Object.assign(a, agentV5());
  d.wave = null;
  // Herds were plain numbers: each animal now gets an age, a sex and genes of its own.
  const w = new World(d.seed + d.tick, true);
  w.tick = d.tick;
  d.herds = d.herds.map(({ n, ...h }: Herd & { n: number }) => ({
    ...h,
    s: 0,
    m: Array.from({ length: n }, () => stranger(w, h.k)),
  }));
  seedAway(w);
  d.away = w.away;
  d.eco = blankEco();
}
/** v3 (0.3) to v4 (0.4): railways, gas, air quality, forecasts. */
function migrate3(d: Save) {
  d.v = 4;
  d.layers.rail = b64(new Uint8Array(CELLS));
  d.weather = { dir: 0.6, next: [], ...d.weather };
  d.opened = [];
  for (const c of d.cities) Object.assign(c, cityV4());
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
  plu: { style: id % 5, height: 3, green: 1, lots: 4 } as Plu,
  roadworks: 1 as Roadworks,
  ...rescueV20(),
  streets: 100,
  mended: 0,
  mains: newMains(),
  tech: newTech(),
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
export const agentV3 = () => ({
  origin: -1,
  story: [] as [number, string][],
  goal: '' as LifeGoal | '',
  crook: 0,
  deeds: 0,
  way: '' as Way | '',
  addict: 0,
  ballot: '',
  owns: [] as number[],
  shift: 'day' as Shift,
});
/** Fields added by 0.8. */
export const cityV8 = () => ({
  queue: [] as City['queue'],
  general: newGeneral(),
  rule: RULE_REST,
  dissent: 5,
  crafts: noCraft(),
  gains: noCraft(),
  focus: '' as City['focus'],
  masters: {} as City['masters'],
  age: 0,
  best: 0,
  since: 0,
  peak: 0,
  lean: 0,
  scar: -1,
  witness: 0,
  heads: 0,
  forge: 0,
  answer: true,
  pariah: 0,
  orbit: {
    done: [],
    cur: '',
    left: 0,
    pal: -1,
    flights: 0,
    fails: 0,
    aloft: 0,
    anger: 0,
    soft: 0,
    probe: 0,
    fall: 0,
    wreck: 'stand',
  } as OrbitDTO,
});
const noCraft = () => Object.fromEntries(CRAFT_IDS.map((k) => [k, 0])) as Record<CraftId, number>;
export const playerV8 = () => ({
  fame: 0,
  talents: [] as TalentId[],
  crowd: 0,
  took: -1,
  bequest: [] as FeatId[],
  fresh: false,
});
export const buildingV15 = () => ({ ext: 0, gen: 0, wear: 0, look: 0 });
export const buildingV3 = () => ({
  mode: 0,
  fund: 1 as 0 | 1 | 2,
  shut: false,
  ready: 0,
  dead: 0,
  wild: 0,
  out: '',
  q: 1,
  ask: 0,
  keep: 0,
  firm: null as { cash: number; due: number } | null,
  ...needsBuilding(),
  ...buildingV15(),
  mat: STEEL,
  rag: false,
});
export const cityV3 = () => ({
  // A town starts with bread and planks, not with gold.
  stock: { ...emptyStock(), food: 80, wood: 80, stone: 80, ore: 80, goods: 80 },
  made: emptyStock(),
  used: emptyStock(),
  trade: { imports: 0, exports: 0, local: 0 },
  waste: 0,
  handled: 0,
  drugs: 0,
  ac: 0.05,
  society: {
    pupils: 0,
    students: 0,
    workers: 0,
    jobless: 0,
    retired: 0,
    homeless: 0,
    crooks: 0,
    dealers: 0,
    addicts: 0,
    inmates: 0,
    wild: 0,
  } as Society,
  permits: 0 as 0 | 1 | 2,
  files: [] as Dossier[],
  projects: [] as Project[],
  realty: { index: 1, rent: 15, empty: 0.1, sales: 0 },
  gini: 0.3,
  till: newTill(),
  classes: [0, 0, 0, 0, 0],
  deals: { in: 0, out: 0 },
  boss: 0,
});
export const cityV4 = () => ({
  gas: [0, 0] as [number, number],
  air: { traffic: 0, industry: 0, energy: 0, heating: 0, fire: 0 } as Air,
  river: 95,
  noise: 0,
  smog: false,
  fete: '',
  feasts: { style: 'plain' as FeastStyle, guard: false },
});
export const cityV5 = () => ({
  soil: 0,
  flows: blankFlows(),
  lastFlows: blankFlows(),
});
export const cityV6 = () => ({
  council: [] as Seat[],
  debate: null as Debate | null,
  papers: [] as PaperDTO[],
  facts: null as Facts | null,
  portraits: [] as number[],
});
/** Fields added by 0.9. */
export const agentV9 = () => ({ bond: 0 });
export const cityV9 = () => ({
  loans: [] as LoanDTO[],
  credit: 0,
  quarters: [] as QuarterDTO[],
  vision: { k: 'grow', speech: '', since: 0, ai: false } as VisionDTO,
});
/** Fields added by 1.0. */
export const cityV10 = () => ({
  trade: { imports: 0, exports: 0, local: 0 },
  /** What the mayor asks of each stock, customs, and relation with each power beyond the map. */
  rules: {} as Partial<Record<Resource, StockRule>>,
  tariff: 0,
  far: POWERS_FAR.map(() => 50),
  /** Weight carried today, owed by companies today, share of the gas that did not have to be bought. */
  hauled: 0,
  leases: 0,
  gasSaved: 0,
  /** Share of the land under concrete, and biodiversity, 0 to 100 (see concrete.ts). */
  sealed: 0,
  bio: 60,
  measures: [] as MeasureId[],
  surveys: 0,
  /** Foreign contracts honoured, foreign threats and great disasters lived through. */
  kept: 0,
  stood: 0,
  endured: 0,
});
/** Fields added by 1.3. */
export const cityV16 = (folk: CultureId, mind: MindId) => ({
  folk,
  mind,
  tales: [] as [number, string][],
  feuds: [] as Feud[],
  bond: null as Bond | null,
});
export const agentV6 = () => ({ rum: [] as Agent['rum'] });
export const agentV5 = () => ({ due: 0, sire: 0 });
export const playerV7 = () => ({
  quest: null as Quest | null,
  medals: {} as Player['medals'],
  feats: [] as FeatId[],
});
export const playerV3 = () => ({
  xp: {} as Record<string, number>,
  shops: [] as number[],
  mode: 'mayor' as PlayMode,
  admin: false,
  house: newHouse(-1),
  ...playerV7(),
  ...playerV8(),
  ...legendsPlayer(),
});
export type { Resource };
/** `low`: posture chosen by a player who leads the unit in person. */
export const unitDTO = (u: Unit, low = 0): UnitDTO => ({
  i: u.id,
  k: u.k,
  c: u.city,
  x: Math.round(u.x * 100) / 100,
  y: Math.round(u.y * 100) / 100,
  h: Math.round((100 * u.hp) / (UNITS[u.k].hp * VETERANCY[vetOf(u.xp)].hp)),
  r: vetOf(u.xp),
  s: UNITS[u.k].skin !== 'foot' || u.sup < 0.25 ? low : u.sup < 0.6 ? Math.max(1, low) : 2,
  ...(u.fort && { b: u.fort, w: Math.round(u.dug * 9), ...(u.cut > 12 && { d: 1 as const }) }),
});
export { cx, cy, idx, inMap, MAP };
