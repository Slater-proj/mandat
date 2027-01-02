/** Client/server network contract. Every incoming command is validated by these schemas. */

import { z } from 'zod';
import {
  GOALS,
  type Goal,
  MAX_GROUP,
  ORDER_KEYS,
  type Posture,
  type Stance,
  UNIT_KINDS,
  type UnitKind,
} from './army.ts';
import { type BuilderDTO, type SiteDTO, TENDER_KEYS, type Tender, type WorksiteDTO } from './building.ts';
import { type CallKind, type Duty, SERVICES, type Service } from './calls.ts';
import type { BType, Plu, Roadworks, ServiceKey, Weather } from './catalog.ts';
import { ARTICLES, type ArticleId, type CharterDTO, SPEECH_THEMES, type Theme, TONES, type Tone } from './charter.ts';
import { type CouncilDTO, type DebateDTO, type PaperDTO, REPLIES, type RumourDTO, type RumourReply } from './civic.ts';
import { MAP, MAX_H } from './constants.ts';
import { MAX_BEND, MAX_COURSE, SHAPE_KEYS, type Shape } from './course.ts';
import type { CraftDTO, CraftId, TalentId } from './crafts.ts';
import { CREED_LINES, type CreedDTO } from './creeds.ts';
import { BRUSH_KEYS, DIG, DIG_MAX, HAND_SITE, HANDWORK, MAX_BRUSH, NET_KEYS, RAZE_KEYS } from './edit.ts';
import { HALL_YARDS, HALLS, type Work } from './evolve.ts';
import { FEAST_WAYS, type FeastDTO } from './feasts.ts';
import { type FinanceDTO, LENDER_KEYS } from './finance.ts';
import { MAX_FLOORS } from './floors.ts';
import type { GatheringDTO } from './gatherings.ts';
import type { HamletDTO } from './hamlets.ts';
import { HAUL_KINDS, type HaulerDTO, type HaulKind } from './haulers.ts';
import { type Bond, CULTURE_IDS, type CultureId, type Feud, type MindId } from './heritage.ts';
import type { HumourId } from './humours.ts';
import {
  type IndustryDTO,
  MAX_TARIFF,
  type MarketDTO,
  MEASURE_KEYS,
  type MeasureId,
  type WrathDTO,
} from './industry.ts';
import { LAB_FUNDS } from './lab.ts';
import type { PlaceDTO } from './land.ts';
import { LANDSCAPES } from './land.ts';
import type { Album, LoreDTO } from './legends.ts';
import type { HeirloomDTO, ListingDTO } from './listing.ts';
import { type Feeling, GESTURES, type Gesture, type MoveReason } from './lives.ts';
import type { MainsCare } from './mains.ts';
import { MEDIA_ACTS, type PressDTO } from './media.ts';
import {
  GAME_SWITCH_KEYS,
  type GameSwitch,
  type GreenLevel,
  type NatureYear,
  type Replant,
  type Three,
  type Toil,
} from './nature.ts';
import type { NeedId, NeedsDTO } from './needs.ts';
import type { PlaneDTO } from './planes.ts';
import type { PlunderDTO } from './plunder.ts';
import type { PurseId } from './purse.ts';
import { LOCAL_KEYS, type QuarterDTO } from './quarter.ts';
import { RESOURCE_KEYS, type Resource, type Stock } from './resources.ts';
import { MISSIONS, type MissionId, type OrbitDTO, type SagaDTO } from './saga.ts';
import type { SightDTO } from './sights.ts';
import { DEAL_KINDS, FURNITURE, type HouseDTO, type PlayMode, POWERS, type TreatyDTO } from './society.ts';
import { BEDS, CENTRES, GROUNDS, PLANTINGS, SEATS } from './squares.ts';
import { STAR_ACTS, type StarDTO } from './stars.ts';
import { type FeatId, type QuestDTO, SCENARIO_KEYS, type ScenarioId } from './story.ts';
import type { TrailGoal } from './trails.ts';
import { type Air, type LineDTO, MAX_STOPS, MAX_VEHICLES, type RouteDTO } from './transport.ts';
import type { StrikeDTO, UnionDTO } from './unions.ts';
import { MARCH_ANSWERS, type MarchDTO, SQUAT_ANSWERS, type SquatDTO } from './unrest.ts';
import type { CounselDTO, VisionDTO } from './vision.ts';
import type { Animal, Death, Options } from './wild.ts';

const c = z
  .number()
  .int()
  .min(0)
  // Read at the time of the message: the next world may have another size.
  .refine((v) => v < MAP);
const rect = { x0: c, y0: c, x1: c, y1: c };
const three = z.union([z.literal(0), z.literal(1), z.literal(2)]),
  four = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
/** A line drawn from one point to another, in one of the shapes of `course`. */
const drawn = {
  ...rect,
  shape: z.enum(SHAPE_KEYS as [Shape, ...Shape[]]).optional(),
  bend: z.number().int().min(0).max(MAX_BEND).optional(),
  turn: z.boolean().optional(),
  pts: z.array(z.number().int().min(0)).max(MAX_COURSE).optional(),
};
// The browser never compiles schemas: probing for it would trip the content security policy.
if ('document' in globalThis) z.config({ jitless: true });
const unit = z.enum(UNIT_KINDS as [UnitKind, ...UnitKind[]]);
const pct = z.number().min(0).max(30);
const res = z.enum(RESOURCE_KEYS as [Resource, ...Resource[]]);
const Tax = z.object({ k: z.literal('tax'), income: pct, property: pct, business: pct }),
  Policy = z.object({ k: z.literal('policy'), id: z.string().max(24), on: z.boolean() });
/** Cells of a site worked by hand, counted row by row from its corner. */
const handCells = z
  .array(
    z
      .number()
      .int()
      .min(0)
      .max(HAND_SITE ** 2 - 1),
  )
  .max(HAND_SITE ** 2);
export const Command = z.discriminatedUnion('k', [
  z.object({
    k: z.literal('road'),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    /** Replaces existing roads by this one, wider or narrower, without laying anything new. */
    swap: z.boolean().optional(),
    /** On the ground, on a bridge or in a tunnel: see carriage.ts. */
    pass: z.enum(['auto', 'over', 'under']).optional(),
    ...drawn,
  }),
  /** Interchange on a motorway. */
  z.object({ k: z.literal('exit'), x: c, y: c }),
  /** A village founded away from the town, the middle of its street there. */
  z.object({ k: z.literal('hamlet'), x: c, y: c }),
  /** Lays or removes a single utility: a cable, a water main, a gas pipe. */
  z.object({ k: z.literal('net'), net: z.enum(NET_KEYS as [string, ...string[]]), on: z.boolean(), ...rect }),
  z.object({ k: z.literal('rail'), two: z.boolean().optional(), ...drawn }),
  z.object({
    k: z.literal('zone'),
    zone: z.number().int().min(0).max(4),
    ...rect,
    /** Most floors allowed there. 0: the rules of the whole town. Left out: whatever was painted stays. */
    floors: z.number().int().min(0).max(MAX_FLOORS).optional(),
    /** Buy the free land beyond the border that the drawing covers. */
    buy: z.boolean().optional(),
  }),
  z.object({
    k: z.literal('build'),
    type: z.string().max(12),
    x: c,
    y: c,
    /** Pay for it little by little instead of at once. */
    plan: z.boolean().optional(),
    /** Overbill the project and pocket the difference. */
    rig: z.boolean().optional(),
    /** Buy the free land it stands on, beyond the border. */
    buy: z.boolean().optional(),
  }),
  z.object({ k: z.literal('dropProject'), id: z.number().int() }),
  z.object({
    k: z.literal('tune'),
    id: z.number().int(),
    mode: z.number().int().min(0).max(4).optional(),
    fund: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    shut: z.boolean().optional(),
  }),
  z.object({ k: z.literal('permits'), v: z.union([z.literal(0), z.literal(1), z.literal(2)]) }),
  z.object({ k: z.literal('file'), id: z.number().int(), v: z.enum(['yes', 'no', 'bribe']) }),
  z.object({
    k: z.literal('deal'),
    city: z.number().int().min(0).max(15),
    kind: z.enum(DEAL_KINDS as [string, ...string[]]),
    sell: z.boolean(),
    amount: z.number().min(0).max(2000),
    price: z.number().min(0).max(20000),
  }),
  z.object({ k: z.literal('treaty'), id: z.number().int(), yes: z.boolean() }),
  z.object({ k: z.literal('role'), id: z.string().max(14) }),
  /** Starts a campaign or a challenge; an empty name gives up. */
  z.object({ k: z.literal('quest'), id: z.enum(['', ...SCENARIO_KEYS]) }),
  /** Answers the scene on screen. */
  z.object({ k: z.literal('scene'), choice: z.number().int().min(0).max(2) }),
  z.object({ k: z.literal('bulldoze'), only: z.enum(RAZE_KEYS as [string, ...string[]]).optional(), ...rect }),
  z.object({
    k: z.literal('brush'),
    mode: z.enum(BRUSH_KEYS as [string, ...string[]]),
    x: c,
    y: c,
    size: z.number().int().min(1).max(MAX_BRUSH),
    force: z.number().int().min(1).max(3),
    /** Other end of a slope, opposite corner of a platform. */
    x2: c.optional(),
    y2: c.optional(),
    /** Height wanted by the tools that flatten; that of the first cell when left out. */
    to: z.number().int().min(0).max(MAX_H).optional(),
    /** Same number for a whole stroke: undone in one go. */
    stroke: z.number().int().min(0).max(1e9).optional(),
  }),
  /** What a machine did on its site: see `DIG`. Cells are counted row by row from the corner of the site. */
  z.object({
    k: z.literal('earth'),
    x: c,
    y: c,
    /** Change of height at each measure: all those of a cell, then the next cell. Only cells that moved: [cell, measures]. */
    d: z
      .array(
        z.tuple([
          z
            .number()
            .int()
            .min(0)
            .max(HAND_SITE ** 2 - 1),
          z.array(z.number().int().min(-DIG_MAX).max(DIG_MAX)).length(DIG * DIG),
        ]),
      )
      .max(HAND_SITE ** 2),
    /** Streets torn open: [cell, percent]. */
    r: z
      .array(
        z.tuple([
          z
            .number()
            .int()
            .min(0)
            .max(HAND_SITE ** 2 - 1),
          z.number().int().min(1).max(100),
        ]),
      )
      .max(HAND_SITE ** 2)
      .optional(),
    /** Buildings bitten into: [building, percent on the ground]. */
    b: z
      .array(z.tuple([z.number().int(), z.number().int().min(1).max(100)]))
      .max(40)
      .optional(),
    /** Cells whose trees were knocked down. */
    f: z
      .array(
        z
          .number()
          .int()
          .min(0)
          .max(HAND_SITE * HAND_SITE - 1),
      )
      .max(HAND_SITE * HAND_SITE)
      .optional(),
    /** Cells whose street was rolled again, and cells whose grass was cut. */
    m: handCells.optional(),
    l: handCells.optional(),
    /** New streets laid by the paver: [cell, percent of its tarmac that was rolled]. */
    s: z
      .array(
        z.tuple([
          z
            .number()
            .int()
            .min(0)
            .max(HAND_SITE ** 2 - 1),
          z.number().int().min(0).max(100),
        ]),
      )
      .max(HAND_SITE ** 2)
      .optional(),
    /** Cells under the wires hung between poles planted by hand. */
    w: handCells.optional(),
    /** Heaps of rubble taken away. */
    c: z.array(z.number().int()).max(40).optional(),
    /** Building sites that moved on: [building, cubic metres dug from its pit, loads set down by the crane]. */
    u: z
      .array(z.tuple([z.number().int(), z.number().min(0).max(5000), z.number().int().min(0).max(HANDWORK.loads)]))
      .max(8)
      .optional(),
  }),
  /** News from the player who leads a unit in person: place, posture, and hits since the last message. */
  z.object({
    k: z.literal('lead'),
    u: z.number().int(),
    x: z
      .number()
      .min(0)
      .refine((v) => v <= MAP),
    y: z
      .number()
      .min(0)
      .refine((v) => v <= MAP),
    s: z.number().int().min(0).max(2),
    /** Says they are behind a wall or a pile of logs, see works.ts; the comrades hold their fire, fire or pin down. */
    cover: z.boolean().optional(),
    squad: z.number().int().min(0).max(2).optional(),
    /** Dresses the wounds of the squad; throws smoke at X, Y. */
    aid: z.boolean().optional(),
    smoke: z.boolean().optional(),
    /** Engineers pile sandbags in front of them, in this direction. */
    build: z.number().min(-10).max(10).optional(),
    /** Hits on a unit or on a building. */
    n: z.number().int().min(0).max(12).optional(),
    foe: z.number().int().optional(),
    at: z.number().int().optional(),
    /** With the second weapon: machine gun of a tank, carbine of a gunner. */
    small: z.boolean().optional(),
    /** A grenade, and where it lands. */
    nade: z.boolean().optional(),
    X: z
      .number()
      .min(0)
      .refine((v) => v <= MAP)
      .optional(),
    Y: z
      .number()
      .min(0)
      .refine((v) => v <= MAP)
      .optional(),
    off: z.boolean().optional(),
  }),
  /** Gives back the resident the player was driving, where they stopped. */
  z.object({ k: z.literal('leave'), id: z.number().int(), x: c, y: c }),
  /** What the resident led by the player does to somebody, or at a door. `v`: speed of the car, in m/s. */
  z.object({
    k: z.literal('deed'),
    id: z.number().int(),
    do: z.enum(['talk', 'aid', 'buy', 'rob', 'hit', 'crash']),
    who: z.number().int().optional(),
    b: z.number().int().optional(),
    v: z.number().min(0).max(80).optional(),
    /** Hit on foot, on the way to their car or not. */
    foot: z.boolean().optional(),
    x: c,
    y: c,
  }),
  z.object({
    k: z.literal('loan'),
    from: z.enum(LENDER_KEYS),
    city: z.number().int().min(-1).max(15),
    sum: z.number().int().min(500).max(5e6),
    days: z.union([z.literal(24), z.literal(48), z.literal(96)]),
  }),
  /** Pays a loan back before its time. */
  z.object({ k: z.literal('repay'), id: z.number().int() }),
  /** A line drawn stop after stop, or changes to an existing one (`id`). Without stops, only its service changes. */
  z.object({
    k: z.literal('route'),
    id: z.number().int().optional(),
    type: z.enum(['bus', 'tram', 'metro']),
    stops: z
      .array(
        z
          .number()
          .int()
          .min(0)
          .refine((v) => v < MAP * MAP),
      )
      .min(2)
      .max(MAX_STOPS)
      .optional(),
    veh: z.number().int().min(1).max(MAX_VEHICLES).optional(),
  }),
  z.object({ k: z.literal('dropRoute'), id: z.number().int() }),
  /** Industry and trade: look for deposits, rule each stock, trade on the world market, sign contracts, set customs. */
  z.object({ k: z.literal('survey'), x: c, y: c }),
  z.object({ k: z.literal('rule'), r: res, v: z.enum(['auto', 'keep', 'sell']) }),
  z.object({ k: z.literal('spot'), r: res, n: z.number().int().min(1).max(2000), buy: z.boolean() }),
  z.object({ k: z.literal('contract'), id: z.number().int(), yes: z.boolean() }),
  /** Transport companies of the town hall: open one, buy or sell vehicles, give it a standing order, close it. */
  z.object({
    k: z.literal('haul'),
    do: z.enum(['open', 'fleet', 'order', 'close']),
    kind: z.enum(HAUL_KINDS as [HaulKind, ...HaulKind[]]).optional(),
    id: z.number().int().optional(),
    n: z.number().int().min(1).max(8).optional(),
    order: z
      .object({ k: z.enum(RESOURCE_KEYS as [Resource, ...Resource[]]), to: z.number().int().min(-1).max(8) })
      .nullable()
      .optional(),
  }),
  z.object({ k: z.literal('tariff'), v: z.number().int().min(0).max(MAX_TARIFF) }),
  /** Hands a plant to a private company, or buys it back. */
  z.object({ k: z.literal('lease'), id: z.number().int(), on: z.boolean() }),
  z.object({ k: z.literal('list'), id: z.number().int(), on: z.boolean() }),
  /** Demolition with charges, tomorrow morning, or called off. */
  z.object({ k: z.literal('blast'), id: z.number().int(), on: z.boolean() }),
  /** Answer to a power beyond the map, and orders before or during a disaster. */
  z.object({ k: z.literal('threat'), do: z.enum(['pay', 'talk', 'refuse']) }),
  z.object({ k: z.literal('measure'), id: z.enum(MEASURE_KEYS as [MeasureId, ...MeasureId[]]) }),
  /** Districts: found one, paint or erase its cells, name it, vote one of its laws, dissolve it. */
  z.object({ k: z.literal('quarter'), name: z.string().trim().min(1).max(24) }),
  z.object({ k: z.literal('quarterPaint'), id: z.number().int(), ...rect }),
  z.object({ k: z.literal('quarterName'), id: z.number().int(), name: z.string().trim().min(1).max(24) }),
  z.object({ k: z.literal('quarterLaw'), id: z.number().int(), law: z.enum(LOCAL_KEYS), on: z.boolean() }),
  z.object({ k: z.literal('quarterDrop'), id: z.number().int() }),
  z.object({ k: z.literal('undo') }),
  z.object({ k: z.literal('redo') }),
  z.object({ k: z.literal('tree'), ...rect }),
  /** What may be done to the trees of a rectangle (FOREST_PLANS), then the other choices about nature: one at a time. */
  /** Small houses make way for blocks of flats. */
  z.object({ k: z.literal('densify'), ...rect }),
  z.object({ k: z.literal('forest'), ...rect, v: four }),
  z.object({
    k: z.literal('wild'),
    plant: three.optional(),
    green: four.optional(),
    quota: three.optional(),
    wardens: three.optional(),
    sw: z.enum(GAME_SWITCH_KEYS as [GameSwitch, ...GameSwitch[]]).optional(),
    on: z.boolean().optional(),
  }),
  z.object({ k: z.literal('annex'), ...rect }),
  z.object({ k: z.literal('wall'), ...rect }),
  z.object({ k: z.literal('minefield'), ...rect }),
  /** Lays the surface of the streets of a rectangle again. `all`: of the street under its first corner, whole. */
  z.object({ k: z.literal('mend'), ...rect, all: z.boolean().optional() }),
  /** Replaces the cables and pipes under those same streets, and how the town looks after them from day to day. */
  z.object({ k: z.literal('remain'), ...rect, all: z.boolean().optional() }),
  z.object({ k: z.literal('mains'), v: z.union([z.literal(0), z.literal(1), z.literal(2)]) }),
  /** Who sends help out, and one vehicle sent to a call by the mayor (`from`: a house, 0 for the closest). */
  z.object({ k: z.literal('duty'), s: z.enum(SERVICES), v: z.union([z.literal(0), z.literal(1), z.literal(2)]) }),
  z.object({ k: z.literal('dispatch'), call: z.number().int(), s: z.enum(SERVICES), from: z.number().int().min(0) }),
  /** What the town hall answers to a march, or to the people living in an empty building. */
  z.object({ k: z.literal('march'), id: z.number().int(), v: z.enum(MARCH_ANSWERS) }),
  /** A yes to what a union asks for: a real change, or a word to keep. */
  z.object({
    k: z.literal('union'),
    u: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    v: z.enum(['grant', 'word']),
  }),
  /** Something the mayor asks of a newsroom: 0 the newspaper, 1 the radio, 2 the television. */
  z.object({
    k: z.literal('media'),
    m: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    v: z.enum(MEDIA_ACTS),
  }),
  z.object({ k: z.literal('creeds'), v: z.enum(CREED_LINES) }),
  z.object({ k: z.literal('feasts'), v: z.enum(FEAST_WAYS), guard: z.boolean() }),
  z.object({ k: z.literal('star'), id: z.number().int(), v: z.enum(STAR_ACTS) }),
  z.object({ k: z.literal('plane'), b: z.number().int(), i: z.number().int().min(0) }),
  z.object({ k: z.literal('squat'), b: z.number().int(), v: z.enum(SQUAT_ANSWERS) }),
  z.object({ k: z.literal('roadworks'), v: z.union([z.literal(0), z.literal(1), z.literal(2)]) }),
  z.object({
    k: z.literal('plu'),
    style: z.number().int().min(0).max(5),
    height: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    green: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    lots: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8)]),
  }),
  /** Looks for this at once (steps that lead there included), puts it last on the list, or takes it off. */
  z.object({ k: z.literal('tech'), id: z.string().max(12), do: z.enum(['now', 'queue', 'drop']).optional() }),
  /** Money the town puts on the table for its laboratory: see LAB_FUNDS. */
  z.object({
    k: z.literal('lab'),
    fund: z
      .number()
      .int()
      .min(0)
      .max(LAB_FUNDS.length - 1),
  }),
  /** Crafts of the city: what to learn first, plans to buy, a master to lure away. Then the talents of the mayor. */
  z.object({
    k: z.literal('craft'),
    do: z.enum(['focus', 'buy', 'poach']),
    id: z.string().max(12),
    city: z.number().int().min(0).max(9).optional(),
  }),
  z.object({ k: z.literal('talent'), id: z.string().max(12) }),
  z.object({ k: z.literal('recruit'), unit }),
  z.object({ k: z.literal('disband'), unit }),
  /** Takes a unit off the production line. */
  z.object({ k: z.literal('unqueue'), id: z.number().int() }),
  /** Orders to chosen units: to a place, or against one unit (`foe`) or building (`target`). */
  z.object({
    k: z.literal('order'),
    ids: z.array(z.number().int()).min(1).max(MAX_GROUP),
    v: z.enum(ORDER_KEYS),
    x: c.optional(),
    y: c.optional(),
    foe: z.number().int().optional(),
    target: z.number().int().optional(),
  }),
  z.object({ k: z.literal('stance'), v: z.enum(['guard', 'attack', 'rally']) }),
  z.object({ k: z.literal('rally'), x: c, y: c }),
  z.object({ k: z.literal('strike'), x: c, y: c }),
  /** Atomic weapons: build a warhead, give them all up, answer by itself or not, fire. */
  z.object({ k: z.literal('atom'), do: z.enum(['forge', 'disarm', 'answer']), on: z.boolean().optional() }),
  z.object({ k: z.literal('nuke'), x: c, y: c }),
  z.object({
    k: z.literal('orbit'),
    id: z.enum(Object.keys(MISSIONS) as [MissionId, ...MissionId[]]),
    /** Partner sharing the bill, -1 to go alone. */
    pal: z.number().int().min(-1).max(15),
  }),
  z.object({
    k: z.literal('war'),
    city: z.number().int().min(0).max(15),
    goal: z.enum(Object.keys(GOALS) as [Goal, ...Goal[]]),
  }),
  z.object({ k: z.literal('peace'), city: z.number().int().min(0).max(15) }),
  z.object({ k: z.literal('loot'), do: z.enum(['take', 'back', 'plea']), id: z.number().int().positive() }),
  z.object({ k: z.literal('pact'), city: z.number().int().min(0).max(15), on: z.boolean() }),
  /** Between a lord and its subjects: `city` is the subject, or anything when it speaks for itself. */
  z.object({
    k: z.literal('bond'),
    city: z.number().int().min(0).max(15),
    do: z.enum(['revolt', 'plead', 'share', 'loosen', 'tighten', 'free']),
    v: z.number().min(0).max(1).optional(),
  }),
  z.object({ k: z.literal('folk'), id: z.enum(CULTURE_IDS as [CultureId, ...CultureId[]]) }),
  z.object({
    k: z.literal('exile'),
    id: z.enum(['settle', 'job', 'oped', 'probe', 'canvass', 'resign', 'takeover']),
    city: z.number().int().min(0).max(15),
    job: z.string().max(14).optional(),
  }),
  Tax,
  Policy,
  z.object({
    k: z.literal('rumour'),
    id: z.number().int(),
    v: z.enum(Object.keys(REPLIES) as [RumourReply, ...RumourReply[]]),
  }),
  z.object({
    k: z.literal('meet'),
    id: z.number().int(),
    do: z.enum(Object.keys(GESTURES) as [Gesture, ...Gesture[]]),
  }),
  z.object({ k: z.literal('tender'), rule: z.enum(TENDER_KEYS) }),
  z.object({
    k: z.literal('site'),
    id: z.number().int(),
    do: z.enum(['rush', 'night', 'firm']),
    firm: z.number().int().min(0).optional(),
  }),
  z.object({ k: z.literal('improve'), id: z.number().int(), do: z.enum(['extend', 'renew', 'repair']) }),
  z.object({
    k: z.literal('hall'),
    shape: z
      .number()
      .int()
      .min(0)
      .max(HALLS.length - 1),
    wall: z.number().int().min(0).max(7),
    roof: z.number().int().min(0).max(7),
    yard: z
      .number()
      .int()
      .min(0)
      .max(HALL_YARDS.length - 1),
  }),
  z.object({
    k: z.literal('compose'),
    id: z.number().int(),
    centre: z
      .number()
      .int()
      .min(0)
      .max(CENTRES.length - 1),
    ground: z
      .number()
      .int()
      .min(0)
      .max(GROUNDS.length - 1),
    plants: z
      .number()
      .int()
      .min(0)
      .max(PLANTINGS.length - 1),
    seats: z
      .number()
      .int()
      .min(0)
      .max(SEATS.length - 1),
    bloom: z
      .number()
      .int()
      .min(0)
      .max(BEDS.length - 1),
  }),
  z.object({ k: z.literal('lobby'), seat: z.number().int(), how: z.enum(['talk', 'gift']) }),
  z.object({ k: z.literal('force'), id: z.string().max(24) }),
  /** Changes one article of the charter: by vote of the council or of everybody, or alone. */
  z.object({
    k: z.literal('charter'),
    id: z.enum(Object.keys(ARTICLES) as [ArticleId, ...ArticleId[]]),
    on: z.boolean(),
    how: z.enum(['council', 'people', 'decree']),
  }),
  /** Inaugural speech: tone, subject, and a promise or none. */
  z.object({
    k: z.literal('address'),
    tone: z.enum(Object.keys(TONES) as [Tone, ...Tone[]]),
    theme: z.enum(Object.keys(SPEECH_THEMES) as [Theme, ...Theme[]]),
    vow: z.string().max(24),
  }),
  z.object({ k: z.literal('speech'), text: z.string().trim().min(1).max(240) }),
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
      'concert',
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

const Item = z.object({
  k: z.enum(Object.keys(FURNITURE) as [string, ...string[]]),
  x: z.number().int().min(0).max(30),
  y: z.number().int().min(0).max(30),
  r: z.union([z.literal(0), z.literal(1)]),
});
/** What a player does with their own home. */
export const HouseCmd = z.discriminatedUnion('do', [
  z.object({ do: z.literal('buy'), tier: z.number().int().min(0).max(5) }),
  z.object({ do: z.literal('extend') }),
  z.object({ do: z.literal('item'), item: Item }),
  z.object({ do: z.literal('move'), n: z.number().int().min(0).max(99), item: Item }),
  z.object({ do: z.literal('sell'), n: z.number().int().min(0).max(99) }),
  z.object({ do: z.literal('dinner') }),
  z.object({ do: z.literal('decorate') }),
]);
export type HouseCmd = z.infer<typeof HouseCmd>;
const Mode = z.enum(['mayor', 'citizen', 'watch', 'god']);
export const ClientMsg = z.discriminatedUnion('t', [
  z.object({ t: z.literal('house'), n: z.number().int(), cmd: HouseCmd }),
  z.object({
    t: z.literal('mode'),
    v: Mode,
    cityName: z.string().trim().max(24).optional(),
    quest: z.enum(SCENARIO_KEYS as [ScenarioId, ...ScenarioId[]]).optional(),
  }),
  /** Games kept by the server. One runs, the others wait on the disk. */
  z.object({
    t: z.literal('games'),
    act: z.enum(['list', 'load', 'new', 'drop', 'rename']),
    id: z.string().max(40).optional(),
    name: z.string().trim().max(40).optional(),
    side: z.number().int().optional(),
    kind: z.enum(['', ...LANDSCAPES]).optional(),
    /** Land where nobody has ever lived. */
    virgin: z.boolean().optional(),
    seed: z.number().int().min(0).max(4294967295).optional(),
  }),
  /** Back after the server opened another game: the pass replaces the password, once. */
  z.object({ t: z.literal('resume'), pass: z.string().max(64) }),
  z.object({
    t: z.literal('power'),
    n: z.number().int(),
    k: z.enum(Object.keys(POWERS) as [string, ...string[]]),
    x: c,
    y: c,
  }),
  /** A legend was on the screen of the player: its number. */
  z.object({ t: z.literal('sight'), i: z.number().int() }),
  z.object({ t: z.literal('admin'), line: z.string().trim().min(1).max(300) }),
  z.object({ t: z.literal('shout'), text: z.string().trim().min(1).max(200) }),
  z.object({ t: z.literal('option'), key: z.string().max(14), v: z.number().min(0).max(5000) }),
  z.object({
    t: z.literal('hello'),
    name: z.string().trim().min(2).max(24),
    pass: z.string().min(4).max(72),
    cityName: z.string().trim().max(24).optional(),
    mode: Mode.optional(),
    /** Campaign or challenge to start with, for a new player. */
    quest: z.enum(SCENARIO_KEYS as [ScenarioId, ...ScenarioId[]]).optional(),
  }),
  z.object({ t: z.literal('cmd'), n: z.number().int(), cmd: Command }),
  z.object({ t: z.literal('speed'), v: z.number().min(0).max(16) }),
  z.object({ t: z.literal('agent'), id: z.number().int() }),
  /** Name and business of somebody, without opening their file. */
  z.object({ t: z.literal('tag'), id: z.number().int() }),
  z.object({ t: z.literal('building'), id: z.number().int() }),
  z.object({ t: z.literal('people'), city: z.number().int(), q: z.string().max(40) }),
  z.object({ t: z.literal('layer'), id: z.string().max(12) }),
  z.object({ t: z.literal('eco') }),
  /** What would this decision change? Answered by a copy of the world (see twin.ts). */
  z.object({ t: z.literal('twin'), cmd: z.union([Policy, Tax]) }),
  /** Ask the adviser what to do now (see advisor.ts). */
  z.object({ t: z.literal('counsel') }),
  /** A pass to download the world, or to bring another one. */
  z.object({ t: z.literal('ticket') }),
  z.object({ t: z.literal('paper'), city: z.number().int() }),
  /** What would voters understand? Asked while typing. */
  z.object({ t: z.literal('grasp'), text: z.string().trim().min(1).max(240) }),
  z.object({ t: z.literal('demo'), city: z.number().int() }),
  /** The day each building of a town was born, for the film of its growth. */
  z.object({ t: z.literal('growth'), city: z.number().int() }),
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
  /** Hours since the blaze started, 0 when nothing burns. */
  fire: number;
  /** Side of its plot, in cells. */
  n: number;
  /** Seed, style, decade of construction, floors, strength. */
  g: number;
  s: number;
  e: number;
  f: number;
  hp: number;
  /** Standing of a home, 0 to 3. */
  q: number;
  /** 0 normal, 1 under construction, 2 derelict. */
  st: 0 | 1 | 2;
  /** The works take it down. */
  down?: 1;
  /** How far nature has taken it back, 0 to 100. */
  w: number;
  /** Wear that shows on its walls: 0 like new, 4 falling to pieces. */
  age: number;
  /** Wings added, generation of equipment, chosen look (see evolve.ts). */
  ext: number;
  gen: number;
  /** What its walls are made of (rank in matter.ts); `rag`: mended with boards and sheet metal. */
  m: number;
  rag?: 1;
  look: number;
  /** Works under way: tick at which they end, and how many ticks such works take from nothing. 0 otherwise. */
  till: number;
  long: number;
  /** The site itself: phase, pace, what it waits for. */
  site?: SiteDTO;
  /** Listed as part of the heritage: a plaque by the door. */
  l?: 1;
}
/** Military unit: position in cells. */
export interface UnitDTO {
  i: number;
  k: UnitKind;
  c: number;
  x: number;
  y: number;
  /** Strength left, 0 to 100, and experience (index in VETERANCY). */
  h: number;
  r: number;
  /** Under fire: 0 standing, 1 crouching, 2 flat on the ground. Only for troops on foot. */
  s: number;
  /** Building it holds, sandbags in place (0 to 9), and whether it is surrounded and short of everything. */
  b?: number;
  w?: number;
  d?: 1;
}
/** What is left of a building: rubble on its whole plot, until somebody clears it. */
/** An axis too small for its cars: its fullest cell, how many cells, street or avenue, load in percent. */
export interface TightDTO {
  at: number;
  n: number;
  lv: 1 | 2;
  load: number;
}
export interface RuinDTO {
  i: number;
  x: number;
  y: number;
  n: number;
  t: BType;
  lv: number;
  g: number;
  /** How far plants have covered it, 0 to 100. */
  w: number;
  /** Days since it fell, and what brought it down. */
  age: number;
  why?: string;
  /** Lorries still to fill, and how many there were, once somebody clears it. */
  cart?: number;
  loads?: number;
}
export type FxDTO =
  | {
      k:
        | 'boom'
        | 'hit'
        | 'down'
        | 'collapse'
        | 'raze'
        | 'mend'
        | 'bolt'
        | 'drop'
        | 'quake'
        | 'crash'
        | 'firework'
        | 'launch'
        | 'nuke'
        | 'meteor'
        | 'smoke';
      x: number;
      y: number;
      r: number;
      /** The building that falls, so that it can be seen falling. */
      id?: number;
    }
  /** People at work with plants. `d`: the way a tree falls or a slope slides, in radians. */
  | { k: 'toil'; t: Toil; x: number; y: number; d: number }
  /** A march that turns bad: a charge, a shop window (`d`: the shop), a burning bin. Otherwise `d` is a direction. */
  | {
      k: 'street';
      t: 'charge' | 'smash' | 'bin' | 'throw' | 'gas' | 'water' | 'car' | 'shot';
      x: number;
      y: number;
      d: number;
    }
  | { k: 'shot'; x: number; y: number; X: number; Y: number; u: UnitKind | 'sam' | 'nest' | 'turret' | 'pulse' };
/** Emergency vehicles on the move. */
export type CrewKind = 'truck' | 'plane' | 'ambulance' | 'plow' | 'patrol' | 'van';
/** A wild species as naturalists count it. */
export interface SpeciesDTO {
  k: Animal;
  /** Here now, beyond the map, young, and what the land could feed. */
  n: number;
  away: number;
  young: number;
  room: number;
  curve: number[];
  born: number;
  came: number;
  left: number;
  dead: Partial<Record<Death, number>>;
  /** Drift of each gene since the world began, -1 to 1. */
  genes: number[];
  rare: boolean;
  sick: boolean;
  asleep: boolean;
}
export interface EcoDTO {
  days: number[];
  /** Births and deaths cover the last full year once there is one. */
  full: boolean;
  list: SpeciesDTO[];
}
/** Ages of a city, ten years per step, and a year of comings and goings. */
export interface DemoDTO {
  city: number;
  women: number[];
  men: number[];
  expecting: number;
  /** Adults who live in what their household owns, in per cent. */
  own: number;
  born: number;
  died: number;
  /** Average age at death, 0 when nobody died. */
  span: number;
  in: Partial<Record<MoveReason, number>>;
  out: Partial<Record<MoveReason, number>>;
  full: boolean;
  /** Distant event sending families here, or ''. */
  wave: string;
}
export interface CrewDTO {
  i: number;
  k: CrewKind;
  x: number;
  y: number;
  /** At work on the spot. */
  b: 0 | 1;
  /** Corners of the way it drives, and whether this is the way back. Planes have none. */
  p?: number[];
  r?: 1;
  /** House it comes from, call it answers, who is on board. */
  h: number;
  o: number;
  w: number[];
  /** Patient taken to hospital. */
  a?: number;
}
export interface CallDTO {
  i: number;
  k: CallKind;
  c: number;
  /** Street cell, building. */
  at: number;
  b: number;
  who: number;
  s: number;
  u: number;
  d: Service[];
  /** Town that lent a hand. */
  f?: number;
}
/** Everything alive or urgent outside buildings. Herds: id, species, x, y, size, young, state (1 asleep, 2 flying), fear of people. Crews: id, kind, x, y, busy. */
export interface WildDTO {
  herds: { i: number; k: Animal; x: number; y: number; n: number; c: number; s: 0 | 1 | 2; f: number }[];
  crews: CrewDTO[];
  planes: PlaneDTO[];
  calls: CallDTO[];
  marches: MarchDTO[];
  squats: SquatDTO[];
  gatherings: GatheringDTO[];
  /** What people stop to look at. */
  sights: SightDTO[];
  stars: StarDTO[];
  /** Cells blocked by a crashed car. */
  wrecks: number[];
  /** Shells of cars, burnt or left there by the water. `s`: since when. */
  hulks: { x: number; y: number; a: number; k: 'burnt' | 'swept'; s: number }[];
  /** Sandbags piled up by engineers: middle and direction. */
  heaps: [number, number, number][];
  /** Rise of the water, in height steps. */
  flood: number;
  /** Dryness of the forest, 0 to 100. */
  dry: number;
  /** Snow lying on the ground, 0 to 100. */
  snow: number;
  /** Ice on still water, 0 to 100. */
  ice: number;
  /** Intensity of each burning cell, from 1 (smouldering) to 4 (inferno): [cell, intensity, cell, intensity...]. */
  heat: number[];
  ruins: RuinDTO[];
  hamlets: HamletDTO[];
  /** What nobody believes, and what it left behind (see legends.ts). */
  lore: LoreDTO;
}
/** A decision waiting on the mayor's desk. */
export interface FileDTO {
  id: number;
  title: string;
  text: string;
  yes: string;
  no: string;
  bribe: number;
  cost: number;
  until: number;
  x: number;
  y: number;
}
export interface ProjectDTO {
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
/** How many people live each kind of life. */
export type Society = Record<
  | 'pupils'
  | 'students'
  | 'workers'
  | 'jobless'
  | 'retired'
  | 'homeless'
  | 'crooks'
  | 'dealers'
  | 'addicts'
  | 'inmates'
  | 'wild',
  number
>;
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
/** On foot, by car, by bus, by bike, by motorbike, and the lorries of the transport companies. */
export type TripMode = 0 | 1 | 2 | 3 | 4 | 5;
/** In the hand of a walker: 1 shopping, 2 a school bag, 3 a briefcase, 4 flowers. */
export type Load = 1 | 2 | 3 | 4;
export interface TripDTO {
  i: number;
  /** Child on the way. */
  y?: 1;
  /** Holding the hand of this person, who makes the same trip. */
  w?: number;
  /** Way of walking, when it is not the ordinary one (see HUMOURS). */
  g?: number;
  /** What they carry, when it says where they come from or go to. */
  h?: Load;
  m: TripMode;
  p: number[];
  s: number;
  d: number;
  c: number;
  /** Buildings at both ends, when there are any. */
  f?: number;
  t?: number;
  /** Out with the dog. */
  o?: 1;
  /** Drives badly: too fast, no signals, late through the lights. */
  b?: 1;
  /** Load of a lorry; without it, it runs empty. */
  k?: Resource;
  /** On a bicycle of the town, taken from one rack and left at another. */
  r?: 1;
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
  purse: PurseId | '';
  player: boolean;
  incumbent: boolean;
  you?: boolean;
  debate?: DebateDTO;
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
export interface SlopeDTO {
  b: number;
  x: number;
  y: number;
  run: number[];
  snow: number;
  /** Mode of the resort (see MODES), and visitors of the day. */
  m: number;
  seen: number;
}
export interface TrailDTO {
  b: number;
  /** Cells from the trailhead and back to it; `half`: where one stops to look. */
  path: number[];
  half: number;
  goal: TrailGoal;
  x: number;
  y: number;
  name: string;
  /** Walkers of the day. */
  seen: number;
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
  /** What it builds with today (rank in matter.ts). */
  matter: number;
  /** Ploughs clear its streets when it snows. */
  swept: boolean;
  /** Where people swim: street, sand, quality from 0 to 100 and what spoils it. */
  beach: { x: number; y: number; cells: number[]; q: number; why: string; guests: number } | null;
  /** Ski resorts: building, summit of the cable car, run from top to bottom, share of it under snow (0 to 100). */
  slopes: SlopeDTO[];
  /** Walking trails, from the trailhead round to it again. */
  trails: TrailDTO[];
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
  /** Drivers who went round in circles for want of a place, and places in the car parks: taken, built. */
  parking: [number, number, number];
  cover: Partial<Record<ServiceKey, number>>;
  /** What can be counted on in the evening, and the demand at its highest. */
  power: [number, number];
  /** Added by the panels in broad daylight, when nothing keeps it for the night. */
  sun?: number;
  water: [number, number];
  gas: [number, number];
  /** Where dirty air comes from (shares, 0 to 100), cleanliness of the river, and noise around homes. */
  air: Air;
  river: number;
  noise: number;
  /** Smog alert in force, name of the festival of the day. */
  smog: boolean;
  fete: string;
  /** Homes, shops, workshops, offices. */
  demand: [number, number, number, number];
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
  /** Upkeep plan (index in ROADWORKS), state of the streets from 0 to 100, and what the crew spent today. */
  roadworks: Roadworks;
  /** Same for what runs under the streets: plan, state from 0 to 100, spent yesterday. */
  mains: { care: MainsCare; state: number; cost: number };
  duty: Record<Service, Duty>;
  sos: { done: number; lost: number; wait: number };
  streets: number;
  mended: number;
  /** Forests, gardens and hunting: choices, state (see nature.ts), and the year so far then the last one. */
  woods: { plant: Replant; bare: number; kept: number; grown: number; marked: number[] };
  greens: {
    level: GreenLevel;
    trim: number;
    pruned: number;
    leaves: number;
    wild: number;
    lawns: number;
    cost: number;
  };
  game: {
    quota: Three;
    wardens: Three;
    left: number;
    open: boolean;
    raids: number;
    ward: number;
    clinic: boolean;
  } & Record<GameSwitch, boolean>;
  /** The three unions, in the order of UNIONS, and the strike announced or under way. */
  unions: UnionDTO[];
  press: PressDTO;
  creeds: CreedDTO;
  feasts: FeastDTO;
  stoppage: StrikeDTO | null;
  nature: { now: NatureYear; last: NatureYear };
  /** `base`: points a day the town finds by itself; `rate`: with what the budget adds, for `cost` a day. */
  tech: {
    done: string[];
    cur: string;
    pts: number;
    rate: number;
    base: number;
    queue: string[];
    fund: number;
    cost: number;
    team: number;
  };
  crafts: Record<CraftId, CraftDTO>;
  army: Record<UnitKind, number>;
  might: number;
  age: number;
  best: number;
  /** Sum of the levels of its crafts, share of adults who have lived through a war. */
  lore: number;
  witness: number;
  /** Warheads, as far as anybody knows. */
  heads: number;
  pariah: number;
  orbit: OrbitDTO;
  allies: number[];
  /** Its people, how its mayor thinks (empty for a player), its story, grudges (with their strength) and lord. */
  folk: CultureId;
  mind: MindId | '';
  /** How its mayor handles money: empty for a player, and as long as nobody knows. Then what the accounts look like. */
  purse: PurseId | '';
  ledger: string;
  /** Days left under guardianship of the State. */
  guarded: number;
  tales: [day: number, text: string][];
  feuds: (Feud & { heat: number })[];
  bond: (Bond & { trend: number; mercy: number }) | null;
  /** Days left to choose the origins of the town. */
  roots: number;
  shelter: number;
  /** Authority, 0 (liberal democracy) to 100 (dictatorship), where it is heading, and dissent. */
  rule: number;
  lean: number;
  dissent: number;
  stock: Stock;
  storage: number;
  /** Units made and used yesterday. */
  made: Stock;
  used: Stock;
  realty: { index: number; rent: number; empty: number; sales: number };
  /** Share of its land under concrete, and what still lives there, 0 to 100. */
  sealed: number;
  bio: number;
  /** Orders given for the disaster under way. */
  measures: MeasureId[];
  /** Note of the credit agency, and everything the city still owes. */
  credit: { note: string; debt: number };
  quarters: QuarterDTO[];
  routes: RouteDTO[];
  /** Where its mayor wants to take it. */
  vision: VisionDTO;
  gini: number;
  /** Private wages, then pensions and benefits, in percent of the scale. */
  till: [number, number];
  classes: number[];
  /** What each class expects, and how far it has it. */
  needs: NeedsDTO;
  /** Listed buildings, and those it lost; how many it may list; visitors and daily cost. */
  heirlooms: HeirloomDTO[];
  heritage: { room: number; seen: number; income: number; cost: number };
  /** Tons waiting in the streets, and tons handled per day. */
  waste: number;
  handled: number;
  /** Market price of each resource, compared with its usual price. */
  prices: Stock;
  drugs: number;
  /** Share of homes with air conditioning, 0 to 1. */
  ac: number;
  society: Society;
  annals?: AnnalDTO[];
  rumours: RumourDTO[];
  council: CouncilDTO;
  /** Rules above the laws, last speech and the promise made in it (see charter.ts). */
  charter: CharterDTO;
  /** Number of the latest issue of the local newspaper. */
  paper: number;
  /** What the city learned: measured effect of its past facilities, and progress of its brains. */
  culture: { lessons: Record<string, number>; steps: number; error: number };
  /** Reserved for the city's mayor. */
  mine?: {
    /** Earth on the spoil heap, in steps of height: it makes the next fill cheaper. */
    soil: number;
    /** Craft learned first, price of the plans of each, and masters to lure: craft, city, price. */
    focus: CraftId | '';
    plans: Record<CraftId, [price: number, friend: number]>;
    lures: { k: CraftId; city: number; price: number }[];
    lureDay: number;
    secret: number;
    dirt: number;
    pact: boolean;
    crises: CrisisDTO[];
    deputy: DeputyDTO;
    cooldowns: Record<string, number>;
    stance: Stance;
    rally: [number, number] | null;
    mines: number[];
    forge: number;
    answer: boolean;
    /** Odds of stopping a missile, 0 to 100. */
    shield: number;
    slots: Record<string, [number, number]>;
    /** Production lines: unit, base it is built in, share done (0 to 100). */
    queue: { id: number; k: UnitKind; base: number; done: number }[];
    /** What headquarters is trying to do with the units nobody commands. */
    posture: Posture;
    /** What the staff expects of each posture, 0 to 100, in the order of POSTURE_KEYS. Empty before the first look. */
    odds: number[];
    finance: FinanceDTO;
    industry: IndustryDTO;
    permits: 0 | 1 | 2;
    /** How the builders of the town hall are chosen (see building.ts). */
    tender: Tender;
    files: FileDTO[];
    projects: ProjectDTO[];
    /** Streets that are full, the worst first. */
    tight: TightDTO[];
  };
}
export interface DeputyDTO {
  purse: PurseId | '';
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
/** The little there is to say about somebody the mouse rests on. */
export type TagDTO = Pick<AgentDTO, 'id' | 'name' | 'age' | 'job' | 'act' | 'at' | 'home' | 'place' | 'jail' | 'shift'>;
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
  /** The emotion on the face, and what caused it. */
  feel: Feeling;
  feelWhy: string;
  /** Questions worth asking, and what a mayor could provide. */
  asks: string[];
  help: 'roof' | 'job' | '';
  /** Already met by the mayor today. */
  met: boolean;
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
  /** Last ballot cast, in words. */
  ballot: string;
  /** Origin, then the milestones of a life. */
  origin: string;
  story: [number, string][];
  klass: string;
  owns: number;
  /** What the bank still has to get back for their flat. */
  loan: number;
  rent: number;
  goal: string;
  goalPct: number;
  temper: string[];
  /** What others make of them. */
  humour: HumourId;
  /** Rung on the ladder of crime, and way of life outside society. */
  crook: string;
  way: string;
  addict: number;
  shift: string;
}
export interface PersonLine {
  id: number;
  name: string;
  age: number;
  job: string;
  mood: number;
  tag: string;
}
/** The town hall seen by whoever pushes its door: who governs, where they stand, what they are building and thinking. */
export interface OfficeDTO {
  /** The mayor among the citizens, 0 for a player. */
  agent: number;
  name: string;
  player: boolean;
  mandate: number;
  /** Full years spent in this term. */
  years: number;
  trust: number;
  /** Ideas on each axis, -100 to 100, and the wing they add up to: -100 far left, 100 far right. */
  axes: number[];
  wing: number;
  /** How they think, for the mayors who are not players. */
  mind: string | null;
  works: { b: BType; name: string; pct: number; stage: 'saving' | 'building' }[];
  needs: string[];
  promises: [string, boolean][];
  thought: string;
}
/** What a plant gives, and the state of the network it feeds. */
export interface PlantDTO {
  net: 'power' | 'water' | 'gas';
  now: number;
  rated: number;
  /** Everything the network receives, and what is drawn from it. */
  has: number;
  used: number;
  linked: boolean;
  /** Small hydro: height of its fall in metres, and a lake above it. */
  drop?: number;
  lake?: boolean;
  /** A river plant from before the rule, where no river runs. */
  still?: boolean;
  /** Solar parks: 0 in daylight, 1 after sunset, 2 when batteries carry the town through the night. */
  night?: number;
  /** Windmills: birds that live within reach of the blades. */
  birds?: number;
}
/** One thing a site earned money with yesterday. */
export interface TakingDTO {
  name: string;
  v: number;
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
  /** Its building site, when there is one. */
  site: WorksiteDTO | null;
  cap: number;
  jobs: number;
  owner: string;
  grade: string;
  /** Kind of district around a home, and its worst neighbour. */
  district: string;
  beside: { name: string; how: string } | null;
  rent: number;
  price: number;
  cash: number;
  value: number;
  pollution: number;
  mode: number;
  fund: 0 | 1 | 2;
  shut: boolean;
  tunable: boolean;
  /** Town halls only. */
  office?: OfficeDTO;
  plant: PlantDTO | null;
  /** What it brought in yesterday; empty for whatever earns nothing of its own. */
  takings: TakingDTO[];
  /** Coal in the yard of a power plant, what the yard holds, and how many days that makes. */
  coal: { n: number; all: number; days: number } | null;
  /** Surgeries and hospitals: patients, and beds. */
  beds: { n: number; all: number } | null;
  /** What it achieved yesterday, in words. */
  output: string;
  upkeep: number;
  /** Wings, generation, wear, and the price of each piece of work (0: nothing to do). */
  ext: number;
  gen: number;
  m: number;
  rag?: 1;
  wear: number;
  /** Derelict: only good for being saved or pulled down. */
  ruined: boolean;
  look: number;
  works: Record<Work, number>;
  /** One step higher, for homes, shops, offices and workshops: what the town pays, or why it cannot be. */
  rise: { price: number; why: string; floors: number } | null;
  /** Homes: patience of its people (0 to 100), highest class living there, and each need they voice (0 to 100). */
  listing: ListingDTO | null;
  /** Demolition with charges, for the town it belongs to: price, tick of the blast if one is planned, or why not. */
  blast?: { cost: number; at: number; swept: boolean; why: string };
  home: { ease: number; klass: string; list: [NeedId, number][] } | null;
  /** Plants that a company may run: is one doing so, its treasury, what it owes the city each day, and the price asked. */
  firm: { on: boolean; cash: number; due: number; price: number } | null;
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
  /** Rank in the current role (1 to 5), experience, shops owned. */
  rank: number;
  xp: number;
  shops: number[];
  mode: PlayMode;
  house: HouseDTO;
  /** Prices of the player's market: homes by tier, next extension, resale value, daily pay. */
  /** `decor`: pieces a decorator would add today and their price. `dinner`: price, and reputation it would bring. */
  prices: {
    homes: number[];
    extend: number;
    resale: number;
    pay: number;
    decor: [number, number];
    dinner: [number, number];
  };
  /** The host may change world settings. */
  host: boolean;
  canTake: boolean;
  quest: QuestDTO | null;
  /** Best medal of each challenge (1 gold to 3 bronze), best ending of the campaign, ambitions fulfilled. */
  medals: Partial<Record<ScenarioId, number>>;
  feats: FeatId[];
  /** Legends heard of (1) or seen (2), and the day. */
  album: Album;
  /** Town kept warm by the deputy while its mayor watches, or -1. */
  seat: number;
  /** Has not chosen yet how to take part in this game. */
  fresh: boolean;
  /** Fame of the mayor, and talents chosen with it. */
  fame: number;
  talents: TalentId[];
}
/** Numbers sent per changed cell in a `map` message. Written and read with this constant, never by hand. */
export const CELL = 18;

/** Days lived by the copies of the world, and what is compared at the end. */
export const TWIN_DAYS = 12;
export const TWIN_KEYS = ['mood', 'trust', 'money', 'crime', 'pollution', 'pop', 'dissent'] as const;
export type TwinKey = (typeof TWIN_KEYS)[number];
export interface TwinDTO {
  ok: boolean;
  msg: string;
  /** Average difference made by the decision; `sure` when every pair of futures agrees on its direction. */
  gaps: { k: TwinKey; v: number; sure: boolean }[];
}
/** Ground of a cell shaped by the machines: its measures (see `DIG`), and the day. No measure: it is as it was. */
export type ShapedDTO = [number, number[], number];
export type ServerMsg =
  | { t: 'twin'; r: TwinDTO }
  | { t: 'counsel'; r: CounselDTO }
  | { t: 'ticket'; key: string }
  | {
      t: 'welcome';
      me: MeDTO;
      tick: number;
      msPerTick: number;
      side: number;
      game: string;
      sky: SkyDTO;
      speed: number;
      map: {
        h: string;
        tree: string;
        road: string;
        zone: string;
        tall: string;
        owner: string;
        wall: string;
        flora: string;
        burn: string;
        fallout: string;
        rail: string;
        span: string;
        over: string;
        flow: string;
        net: string;
        quarter: string;
        surf: string;
        wood: string;
        lawn: string;
        /** Ground shaped by the machines. */
        digs: ShapedDTO[];
      };
      /** Names of the region, and the course of its mountain streams. */
      places: PlaceDTO[];
      wild: WildDTO;
      saga: SagaDTO;
      options: Options;
      units: UnitDTO[];
      wars: WarDTO[];
      buildings: BuildingDTO[];
      trips: TripDTO[];
      /** Same as the `rest` message, complete. */
      rest: number[];
      /** Same as the `looks` message, complete. */
      looks: number[];
      cities: CityDTO[];
      news: NewsDTO[];
      contracts: ContractDTO[];
      treaties: TreatyDTO[];
      plunder: PlunderDTO;
      lines: LineDTO[];
      haulers: HaulerDTO[];
      builders: BuilderDTO[];
      weather: WeatherDTO;
      market: MarketDTO;
      wrath: WrathDTO | null;
      report: ReportDTO | null;
    }
  | { t: 'games'; l: GameDTO[] }
  /** Another game is on: load the page again, and come back with this pass. */
  | { t: 'move'; pass: string }
  | { t: 'tick'; tick: number; ms: number; speed: number; sky: SkyDTO; trips: TripDTO[] }
  | { t: 'map'; cells: number[]; up: BuildingDTO[]; rm: number[]; digs?: ShapedDTO[] }
  | {
      t: 'cities';
      cities: CityDTO[];
      treaties: TreatyDTO[];
      plunder: PlunderDTO;
      contracts: ContractDTO[];
      me: MeDTO;
      weather: WeatherDTO;
      market: MarketDTO;
      wrath: WrathDTO | null;
      wars: WarDTO[];
      saga: SagaDTO;
    }
  | { t: 'wild'; wild: WildDTO }
  | { t: 'places'; places: PlaceDTO[] }
  | { t: 'lines'; lines: LineDTO[]; haulers: HaulerDTO[]; builders: BuilderDTO[] }
  | { t: 'admin'; text: string; ok: boolean }
  | { t: 'shout'; who: string; text: string; id: number }
  | { t: 'online'; players: { name: string; mode: PlayMode; city: number; admin: boolean }[]; motd: string }
  | { t: 'options'; options: Options }
  | { t: 'units'; u: UnitDTO[]; fx: FxDTO[] }
  /** Lawns and stumps that changed: cell, `wood`, `lawn` (see nature.ts), and so on. */
  | { t: 'green'; l: number[] }
  | { t: 'crowd'; l: number[] }
  /** What stands where: vehicle (owner * 8 + kind, below zero for the town's bicycles), building, vehicle, building... */
  | { t: 'rest'; l: number[] }
  /** Residents and what they look like, as pairs; 0 for whoever is gone. See wardrobe.ts. */
  | { t: 'looks'; l: number[] }
  | { t: 'lapse'; on: boolean; city: number }
  /** `v`: trust won or lost by what was just said to them. */
  | { t: 'chat'; id: number; text: string; local: boolean; v?: number }
  | { t: 'news'; items: NewsDTO[] }
  /** The town went back to ×1 by itself: pace it had, and what for. */
  | { t: 'slow'; was: number; why: 'vote' | 'alert' | 'lead' }
  | { t: 'ack'; n: number; ok: boolean; msg: string; cost: number; taken?: boolean }
  | { t: 'agent'; a: AgentDTO | null }
  | { t: 'tag'; a: TagDTO | null }
  | { t: 'building'; b: BuildingInfoDTO | null }
  | { t: 'people'; list: PersonLine[]; total: number }
  | { t: 'layer'; id: string; data: string }
  | { t: 'eco'; e: EcoDTO }
  | { t: 'paper'; city: number; l: PaperDTO[] }
  | { t: 'grasp'; text: string; theme: string; side: number; p: number }
  | { t: 'demo'; d: DemoDTO }
  /** Building, day; building, day… */
  | { t: 'growth'; city: number; lots: number[] }
  | { t: 'say'; text: string }
  | { t: 'error'; msg: string };
/** Hour, season with how much of it has gone (0 winter begins, 3.99 autumn ends) and hours that pass in a real second. */
export type SkyDTO = [number, number, number];
export interface GameDTO {
  id: string;
  name: string;
  side: number;
  /** Year reached, inhabitants, date of the save in milliseconds. */
  year: number;
  pop: number;
  saved: number;
  on: boolean;
}
export interface WeatherDTO {
  kind: Weather;
  temp: number;
  wind: number;
  /** Direction the wind blows to, in radians. */
  dir: number;
  /** What comes next: kind, and hours of the sky before it does. */
  next: [Weather, number][];
}
