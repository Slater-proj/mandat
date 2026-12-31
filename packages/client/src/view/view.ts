import { aside, Islands, Rests } from './squares.ts';
/** Isometric rendering: terrain, water, roads, buildings, traffic, day/night, weather, tools. */

import {
  ASH,
  BAND,
  BRUSHES,
  type Brush,
  type BType,
  BUILDINGS,
  type BuildingDTO,
  balance,
  bastionOf,
  bodyOf,
  bodyOfTruck,
  brinks,
  CELL,
  CELL_M,
  CELLS,
  COST,
  type Command,
  type Shape as Course,
  carries,
  climb,
  climbs,
  cx,
  cy,
  DECK,
  DIG_UNIT,
  EXTRACTS,
  earthBill,
  extend,
  firmOfTruck,
  GARDENS,
  type Ground,
  gapTo,
  genOf,
  greenLook,
  HAMLET,
  HAUL_HUES,
  HIGHLAND,
  HIGHWAY,
  HS,
  hamletAt,
  haulerOf,
  heightOf,
  idx,
  inHamlet,
  inMap,
  isGreen,
  isHarbour,
  isLorry,
  isOpen,
  isTrack,
  isTruck,
  kicks,
  legs,
  lift,
  MAP,
  MAX_BEND,
  MAX_BRUSH,
  MAX_COURSE,
  MAX_GROUP,
  MAX_NODES,
  MAX_STOPS,
  mendCost,
  NETS,
  type Network,
  NUISANCE,
  ON_DUTY,
  opposite,
  oversize,
  packGreen,
  planCost,
  planExit,
  pointAt,
  QUARTER_HUES,
  ROUTE_HUES,
  RULE_REST,
  restOf,
  STEP_M3,
  type Stroke,
  type Study,
  SUBMARINE,
  SUPPLY,
  SURVEY,
  sculpt,
  sight,
  snowline,
  sunHeight,
  study as survey,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  TRADE,
  TREELINE,
  type TripDTO,
  taken,
  trace,
  UNITS,
  UNMOWN,
  VEINS,
  venueOf,
  WATER,
  wearOf,
  whiteAt,
  workAt,
  YOUNG,
  ZONES,
} from '@mandat/shared';
import * as T from 'three';
import { type Level, measure } from '../drive/power.ts';
import type { Soil } from '../drive/soil.ts';
import { say } from '../lang/index.ts';
import {
  ask,
  closeInfo,
  cmd,
  fire,
  hoverOn,
  isGod,
  myCity,
  notify,
  now,
  on,
  openAgent,
  openBuilding,
  openLorry,
  openStreet,
  power,
  S,
  saveOpts,
  select,
  setCommand,
  setTool,
  sky as skyNow,
  type Tool,
  toast,
  waking,
} from '../state.ts';
import { Access, GATES } from './access.ts';
import { along, awake, lean, mostly, phase, turning } from './almanac.ts';
import { Alps } from './alps.ts';
import { Altitude } from './altitude.ts';
import { audit } from './audit.ts';
import { Beacons, fare, isFlow, isReach } from './beacons.ts';
import { Bench, LOOKS } from './bench.ts';
import { bend, covered, length, paved } from './bends.ts';
import { wheeled } from './bodywork.ts';
import { construct, dress, Raw, scaffold, veil } from './build.ts';
import { livery, white } from './camo.ts';
import type { Kind } from './cast.ts';
import { Cataracts, chisel } from './cataract.ts';
import { chase, HUNTING } from './chase.ts';
import { CLAD } from './cladding.ts';
import { Contact, type Hull } from './contact.ts';
import { Crowd, type Deed, TALL } from './crowd.ts';
import { Coach, Cycle, type Hold } from './cycle.ts';
import { against, type Dress, dressOf, jersey } from './dress.ts';
import { soft } from './dust.ts';
import { Ease, giveUp, type Step } from './ease.ts';
import { Fall, type FallKind, flames } from './elements.ts';
import { Errands, finish, type Job } from './errands.ts';
import { FLUES } from './estates.ts';
import { FACADE, POOL, pools } from './facade.ts';
import { Fair } from './fair.ts';
import {
  type CarKind,
  FLEET,
  headlight,
  headlightMat,
  hueOf,
  isCar,
  PAINT,
  type VehicleKind,
  vehicle,
  vehicleOf,
} from './fleet.ts';
import {
  BED,
  BLOOM,
  CATTAIL,
  CRAG,
  HAY,
  HAZEL,
  HERBS,
  herbTint,
  patch,
  RUBBLE,
  STACK,
  STUMP,
  GRASS as TUFT,
  undergrowth,
} from './flora.ts';
import { LEAVES, leaves } from './foliage.ts';
import { CARS, CREST, EVEN, FOLK, GAIT, GUEST, stroll } from './gaits.ts';
import { ganger } from './gangers.ts';
import { garrisonOf, onFoot } from './garrison.ts';
import { isGesture } from './gestures.ts';
import { grading } from './grade.ts';
import { cull, type Grove, grove, hold, type Planted, Sight, sift } from './grove.ts';
import { HandTools, TOOLS_SEEN, type Work } from './handtools.ts';
import { placed } from './hulls.ts';
import { advance, boarding, guide, inside, type Journey, reach } from './journeys.ts';
import { bars, doorOf, keyOf, kindOf, opened, ownerOf, stands } from './kerb.ts';
import { Legends } from './legends.ts';
import { STROLL } from './leisure.ts';
import { sheet as shopNames } from './lettering.ts';
import { Life } from './life.ts';
import { crags, ROUGH } from './lift.ts';
import {
  BEYOND,
  banked,
  bare,
  bush,
  column,
  conifer,
  Finish,
  MEADOW as GRASS,
  groundMat,
  leafy,
  NOISE,
  oak,
  pine,
  post,
  setDug,
  setGroom,
  setWear,
  slim,
  specks,
  uni,
  waterMat,
  willow,
  worn,
} from './look.ts';
import { inLine, jostle, rank, type Walker } from './manners.ts';
import { Mist } from './mist.ts';
import { blades, bus, model, variants, type Yard } from './models.ts';
import { type Astride, CRANK } from './mount.ts';
import { shutBy, shutNow } from './onlookers.ts';
import { lifted, type Shape } from './openings.ts';
import { FISHING, Outdoors, WATCHING } from './outdoors.ts';
import { outline } from './outline.ts';
import { type Sign, Streets } from './parade.ts';
import { LINE, whereabouts } from './pavement.ts';
import { Penstocks } from './penstock.ts';
import { Pilot } from './pilot.ts';
import { anchor, bother, gives, lane, plot, served, spots, type Verdict, verdict, wharf, within } from './placing.ts';
import { Planner } from './planner.ts';
import { Plans } from './plans.ts';
import { Plaques } from './plaques.ts';
import { halts, platforms } from './platforms.ts';
import { IN_LINE, Play, type Spot } from './play.ts';
import { ASTRIDE, pose, SEATED } from './poses.ts';
import { Rambles } from './rambles.ts';
import { land, open, sky, street, swap, twin, walls, weather } from './real.ts';
import { Relief } from './relief.ts';
import { axis, beside, blocks, kept, LANE } from './repairs.ts';
import { Riders } from './riders.ts';
import { busy, craned, type Floor, inWorks, step, steps, turned, works } from './rise.ts';
import { between, block, carve, rounding, STEPS } from './round.ts';
import { cellsOf, insert, kerb, type Sketch, sketch, smooth, snap } from './routing.ts';
import { readRules } from './rules.ts';
import { Saloon } from './saloon.ts';
import { Scenery } from './scenery.ts';
import { type Figure, seaside } from './seaside.ts';
import { Shock } from './shock.ts';
import { atWork, LIFT, roll } from './sirens.ts';
import { type Felled, Site } from './site.ts';
import { type Bulk, bulkOf, MAN, type Pole, Solids, TRACKED } from './solids.ts';
import { Steps } from './steps.ts';
import { Streams } from './streams.ts';
import { HEAD, Streetlight } from './streetlight.ts';
import { Terraces } from './terraces.ts';
import { thrift } from './thrift.ts';
import { shade, TINTS } from './tints.ts';
import { berthing, facing, HGV, links, onAvenue, planOf, quays, Traffic } from './traffic.ts';
import { HOLDS, LISTENING, type Moment, moment, place, platform, reply, Seats, shut } from './tribune.ts';
import { afar, bike, crankset, helmet, kick, moto } from './twowheels.ts';
import { vacant } from './vacant.ts';
import { survey as surveyed, Walls } from './walls.ts';
import { Warmup } from './warm.ts';
import { Ways } from './ways.ts';
import { THATCH, WRAP } from './wrap.ts';

const SEA = (WATER - 0.45) * HS,
  M1 = MAP + 1,
  N = MAP * MAP;
/** Colours of the tools on the ground. */
/** Forest plans on the map: selective, clear-cut, protected. */
const PLAN_TINT: [number, number, number][] = [
  [0, 0, 0],
  [255, 201, 51],
  [226, 88, 72],
  [70, 190, 150],
];
const ZONE_TINT = [
    [0, 0, 0],
    [70, 190, 95],
    [60, 130, 235],
    [240, 180, 50],
    [150, 110, 235],
  ],
  NET_TINT = { power: [255, 207, 74], water: [63, 159, 208], gas: [226, 128, 60] };
const tint = (t: Tool) =>
  t.k === 'zone'
    ? ZONE_TINT[t.zone]
    : t.k === 'net'
      ? NET_TINT[t.net]
      : t.k === 'brush'
        ? [150, 205, 120]
        : [255, 201, 51];
const rgb = (l: readonly string[]) => l.map((c) => [1, 3, 5].map((k) => Number.parseInt(c.slice(k, k + 2), 16))),
  HUES = rgb(QUARTER_HUES),
  LINE_HUES = rgb(ROUTE_HUES);
/** Rough price of a tool on one cell, for the label next to it. The server does the real accounts. */
function quote(t: Tool, i: number): number {
  const sea = S.h[i] < WATER;
  switch (t.k) {
    case 'road': {
      if (S.edit.swap ? !S.road[i] || S.road[i] === t.level : S.road[i] >= t.level) return 0;
      return sea ? COST.bridge : [0, COST.street, COST.avenue, COST.highway][t.level];
    }
    case 'rail': {
      const more = Math.max(0, (t.two ? 2 : 1) - S.rail[i]);
      return ((sea ? COST.railBridge : COST.rail) * more * (t.two ? 1 : 1.3)) / 2;
    }
    case 'net':
      if (S.edit.remove) return S.net[i] & NETS[t.net].bit ? 2 : 0;
      return S.net[i] & NETS[t.net].bit ? 0 : NETS[t.net].cost * (sea ? SUBMARINE : 1);
    case 'zone':
      return (t.zone && !S.road[i] && S.zone[i] !== t.zone ? COST.zone : 0) + (S.owner[i] || !t.zone ? 0 : COST.annex);
    case 'tree':
      return S.tree[i] || S.road[i] ? 0 : COST.tree;
    case 'wall':
      return S.wall[i] || S.road[i] ? 0 : COST.wall;
    case 'annex':
      return S.owner[i] ? 0 : COST.annex;
    case 'forest':
    case 'densify':
      return 0;
    case 'mend':
      return mendCost(S.road[i], S.surf[i]);
    default:
      return 0;
  }
}
/** Small houses a drawing covers, for the label next to it. */
/** What the ground under a zone can carry, next to the limit being painted. */
function heights(zone: number, l: number[]): string {
  if (!climbs(ZONES[zone]) || !S.worth) return '';
  const best = Math.max(...l.map((i) => (S.owner[i] ? carries(S.worth![i]) : 2))),
    most = S.edit.floors;
  return most > best
    ? `, le sol porte ${best} étages aujourd’hui, ${most} permis`
    : most
      ? `, jusqu’à ${most} étages`
      : `, le sol porte ${best} étages`;
}
function smallHomes(l: number[]): string {
  const s = new Set<number>();
  for (const i of l) {
    const b = S.buildings.get(S.at[i]);
    if (b?.type === 'res' && b.lv === 1 && !b.l) s.add(b.id);
  }
  return s.size > 1 ? `${s.size} petites maisons` : s.size ? '1 petite maison' : 'aucune petite maison';
}
/** The network as shared/carriage.ts reads it to plan works. Layers are replaced on arrival: read again each time. */
const SITE: Network = {
  get road() {
    return S.road;
  },
  get flow() {
    return S.flow;
  },
  get span() {
    return S.span;
  },
  get over() {
    return S.over;
  },
  get rail() {
    return S.rail;
  },
  get at() {
    return S.at;
  },
  wet: (i) => S.h[i] < WATER,
};
const mobile = matchMedia('(pointer: coarse)').matches;
/** Light left by each sky, colour of the horizon, what falls, and the veil over the picture. */
const DIM: Record<string, number> = {
    storm: 0.46,
    hail: 0.6,
    rain: 0.78,
    drizzle: 0.84,
    cloudy: 0.88,
    snow: 0.88,
    fog: 0.86,
    wind: 0.95,
  },
  AIR: Record<string, string> = {
    storm: '#6f818e',
    hail: '#8a99a6',
    rain: '#8fa3b0',
    drizzle: '#a5b5be',
    fog: '#c9d3d9',
    snow: '#c9d3d9',
    coldsnap: '#b9d4ea',
    heatwave: '#e9d9b0',
  },
  FALL: Record<string, FallKind> = {
    drizzle: { v: 17, size: 0, streak: 0.022, op: 0.34, col: '#e4f0fa', drift: 5, sway: 0, many: 0.45 },
    rain: { v: 30, size: 0, streak: 0.034, op: 0.5, col: '#e4f0fa', drift: 11, sway: 0, many: 0.8 },
    storm: { v: 38, size: 0, streak: 0.042, op: 0.6, col: '#e4f0fa', drift: 20, sway: 0, many: 1 },
    hail: { v: 44, size: 4, streak: 0, op: 0.95, col: '#ffffff', drift: 9, sway: 0, many: 0.45 },
    snow: { v: 2.6, size: 4, streak: 0, op: 0.9, col: '#ffffff', drift: 4, sway: 0.5, many: 0.6 },
    wind: { v: 1.5, size: 3, streak: 0, op: 0.8, col: '#b08a4a', drift: 19, sway: 0.9, many: 0.05 },
    // Ice needles driven along the ground, then the dust of a land that has not seen rain.
    coldsnap: { v: 1.1, size: 2, streak: 0, op: 0.75, col: '#f4faff', drift: 17, sway: 0.7, many: 0.3 },
    heatwave: { v: 0.4, size: 2, streak: 0, op: 0.5, col: '#e2c08a', drift: 5, sway: 1, many: 0.12 },
  },
  VEIL: Record<string, [string, number]> = {
    fog: ['222,229,233', 0.13],
    heatwave: ['255,196,110', 0.1],
    coldsnap: ['190,220,255', 0.13],
    hail: ['200,212,222', 0.12],
  };
/** Seven arcs, seen from the camera. */
/**
 * A bow of light: colours melt into one another, the sky is brighter inside, a fainter second bow turns the other way
 * round, and its feet dissolve in the rain. It stands somewhere in the country, and stays there.
 */
function rainbow() {
  const m = new T.Mesh(
    new T.PlaneGeometry(2.7, 1.5, 1, 1).translate(0, 0.62, 0),
    new T.ShaderMaterial({
      uniforms: { uGlow: { value: 0 }, uNoise: uni.noise },
      vertexShader:
        'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uGlow; uniform sampler2D uNoise; varying vec2 vP;
vec3 hue(float t) {
  // Red outside, violet inside: three overlapping bells, as the eye mixes them.
  vec3 c = exp(-pow((vec3(t) - vec3(0.80, 0.50, 0.22)) / vec3(0.24, 0.20, 0.19), vec3(2.0)));
  c.r += 0.35 * exp(-pow((t - 0.03) / 0.10, 2.0));
  return c * smoothstep(-0.12, 0.12, t) * smoothstep(1.14, 0.88, t);
}
void main() {
  float r = length(vP), n = texture2D(uNoise, vP * 0.23 + 0.3).r, foot = smoothstep(-0.06, 0.34, vP.y);
  vec3 c = hue((r - 0.92) / 0.09) * 0.4 + hue(1.0 - (r - 1.17) / 0.12) * 0.08;
  c += vec3(0.05, 0.055, 0.06) * smoothstep(0.93, 0.6, r);
  gl_FragColor = vec4(c * uGlow * foot * (0.62 + n * 0.6), 1.0);
}`,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  );
  m.renderOrder = 4;
  m.visible = false;
  return m;
}
/** Nobody presses the grass down when the map is seen from above. */
const NOWHERE = { x: -99, z: -99 };
/** Closest the eye can get: half the height of the image, in cells. */
const CLOSE = 1.2;
/** Widest view: the whole region, whatever its size. */
const REACH = Math.max(130, MAP * 0.82),
  /** Above this zoom a tree is two pixels wide. */
  HIGH = 105;
/** Time given to the building of the town between two breaths of the page, on arrival, in ms. */
const SLICE = 45;
/** Most fires drawn at once. */
const FIRES = 2600;
/** Puffs of smoke above all chimneys. */
const FUMES = 230 * 8;
/** While time flies, works of the whole region wait this long for one another before the land is redrawn, in ms. */
const GATHER = 9000;
const CH = 16,
  NC = Math.ceil(MAP / CH);
/** Drawn block by block with its neighbours. Larger plots have a plan of their own, see parcels.ts. */
const zoned = (b: { type: string; n: number }) =>
  b.n < 2 && (b.type === 'res' || b.type === 'com' || b.type === 'off' || b.type === 'ind');
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Around a power cut, how far the street lamps are out, in cells. */
const DARK = 7;
/** Shared material: vertex colours, night glow and computed windows. `tint`: only white takes the instance colour. */
function lit(o: T.MeshLambertMaterialParameters = {}, tint = false, leaf = false, sleek = false) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...o });
  m.customProgramCacheKey = () => (leaf ? 'leaf' : tint ? 'tint' : 'lit'); // Without its own key, three.js would share one program between both materials.
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uNight: uni.night,
      uTurf: uni.turf,
      uTurfK: uni.turfK,
      uSnow: uni.snow,
      uWhite: uni.white,
      uTime: uni.time,
      uStride: uni.stride,
      uNoise: uni.noise,
      uSoil: uni.soil,
      uLeaf: leaves,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float glow, trod; attribute vec3 win; varying float vGlow; varying vec3 vWin; varying vec3 vN0; varying vec3 vL; varying vec2 vG; uniform float uTime, uCold, uStride;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vGlow = glow; vWin = win; vN0 = normal; vL = position;
#ifdef USE_INSTANCING
vG = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xz;
#else
vG = (modelMatrix * vec4(position, 1.0)).xz;
#endif`,
      );
    if (leaf) {
      s.uniforms.uGust = uni.gust;
      s.uniforms.uGrove = uni.grove;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uGust, uGrove;')
        .replace('vL = position;', `vL = position;\n${BREEZE}`);
    }
    if (tint)
      s.vertexShader = s.vertexShader
        .replace('#include <color_vertex>', `#include <color_vertex>\n${ROLES_C}`)
        .replace('vL = position;', `vL = position;\n${ROLES}`);
    s.uniforms.uAwake = uni.awake;
    s.uniforms.uHour = uni.hour;
    s.uniforms.uRest = uni.rest;
    s.uniforms.uRelief = uni.relief;
    s.uniforms.uNames = { value: shopNames() };
    s.uniforms.uGold = uni.gold;
    s.uniforms.uBare = uni.bare;
    s.uniforms.uCold = uni.cold;
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uNight, uAwake, uHour, uGold, uBare, uTime; varying float vGlow; varying vec3 vWin; varying vec3 vN0; varying vec3 vL; varying vec2 vG; uniform sampler2D uSoil; uniform vec3 uTurf, uWhite; uniform float uTurfK, uSnow; float lamp = 0.0, sod = 0.0;${NOISE}${GRASS}${LEAVES}${FACADE}${WRAP}${THATCH}${CLAD}`,
      )
      .replace('#include <color_fragment>', leaf ? LEAF : WINDOWS)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += max(vGlow, 0.0) * uNight * mix(vec3(1.0,0.72,0.36), diffuseColor.rgb, 0.35) * 1.25 + lamp * uNight * bulb + sign3 * uNight * 0.8;',
      );
  };
  return leaf || tint ? m : twin(m, () => walls({ side: o.side }, sleek));
}
/** Wind in the leaves: gusts cross the map; trunks hardly move, grass lies down. `win.y`: how supple, 0 for a tree. */
const BREEZE = `
#ifdef USE_INSTANCING
{
  vec2 foot = instanceMatrix[3].xz; float along = dot(foot, uGust.xy), supple = win.y > 0.0 ? win.y : 0.16;
  float gust = 0.55 + 0.45 * sin(along * 0.33 - uTime * (0.8 + uGust.z)) * sin(foot.x * 0.21 + foot.y * 0.13 + uTime * 0.31);
  float flutter = sin(uTime * (2.1 + supple * 1.6) + foot.x * 3.7 + foot.y * 5.1 + position.y * 4.0);
  float reach = position.y * position.y / (0.22 + position.y), push = (0.05 + uGust.z * 0.75) * supple * reach * (gust * 1.25 + flutter * 0.32);
  vec3 lean = transpose(mat3(instanceMatrix)) * vec3(uGust.x, 0.0, uGust.y); float size = length(instanceMatrix[1].xyz);
  transformed.xz += lean.xz / (size * size) * push * size; transformed.y -= abs(push) * supple * 0.35;
  vWin = vec3(0.0);
  if (win.y <= 0.0 && distance(foot, uGrove.xy) < uGrove.z) transformed = vec3(0.0, -90.0, 0.0);
}
#endif`;
/** Animals (see beasts.ts): 21 legs, 22 wings, 23 head. Small ones trot faster, birds glide between two beats. */
const BEAST = `
    // trod: phase of the step, from the distance really covered (see Life.put). Feet stay where they are put.
    float down = max(0.0, win.y - position.y), quick = trod > 0.0 ? trod : ph * (win.y > 0.0 && k == 21.0 ? clamp(0.075 / win.y, 0.75, 2.2) : 1.0), reach = trod > 0.0 ? asin(sin(quick) * ${CREST}) * ${EVEN.toFixed(5)} : sin(quick);
    if (k == 21.0) { float fold = max(0.0, cos(quick) * side) * amp; transformed.z += reach * win.x * down * amp; transformed.z -= fold * max(0.0, win.y * 0.5 - position.y) * 0.9; transformed.y += fold * down * 0.22; }
    else if (k == 22.0) {
      float t = uTime * 9.0 * win.x + hc * 50.0, rest = smoothstep(-0.2, 0.55, sin(uTime * 0.42 * win.x + hc * 31.0)), beat = sin(t) * rest + 0.12, x = abs(position.x), hand = max(0.0, x - win.y);
      transformed.y += x * beat * 0.75 + hand * (sin(t - 1.0) * rest * 0.7 - 0.1); transformed.x *= 1.0 - 0.16 * abs(beat); transformed.z -= hand * 0.25 * max(0.0, sin(t)) * rest;
    } else if (k == 23.0) {
      // Head down to feed, then up again to listen; it nods with the step.
      float feed = still * smoothstep(0.05, 0.45, sin(uTime * 0.33 + hc * 80.0)), a = feed * 1.15 + sin(ph * 2.0) * 0.05 * walk, c = cos(a), s = sin(a); vec2 d = vec2(position.z - win.x, position.y - win.y);
      transformed.z = win.x + d.x * c + d.y * s; transformed.y = win.y + d.y * c - d.x * s; }
    else if (k == 24.0) {
      // A wheel: how far the car has gone, over its radius.
      float t = mod(trod / win.x, 6.28319), c = cos(t), s = sin(t); vec2 d = vec2(position.y - win.x, position.z - win.y);
      transformed.y = win.x + d.x * c - d.y * s; transformed.z = win.y + d.y * c + d.x * s;
    }
    else transformed.y += abs(cos(quick)) * 0.003 * amp;`;
/** The role of each part is in win.z. People have their own material, see crowd.ts. */
const ROLES = `
#ifdef USE_INSTANCING_COLOR
if (win.z < -0.5) {
  float hc = fract(dot(instanceColor.rgb, vec3(91.7, 47.3, 73.1))), k = floor(0.5 - win.z), gait = length(instanceMatrix[1].xyz) / length(instanceMatrix[0].xyz);
  // The height of the animal says what it does (see GAIT): it stands, walks or runs.
  float walk = smoothstep(1.004, 1.009, gait), run = step(1.015, gait) * walk, still = 1.0 - walk;
  float ph = uStride * (1.0 + run * 0.55) + hc * 60.0, side = sign(win.x), amp = walk * (1.0 + run * 0.5); vWin = vec3(0.0);
  ${BEAST}
}
#endif`;
const ROLES_C = `
#ifdef USE_INSTANCING_COLOR
if (win.z < -0.5 && win.z > -23.5) vColor.rgb = color.rgb * instanceColor.rgb;
else {
  if (min(color.r, min(color.g, color.b)) < 0.97) vColor.rgb = color.rgb;
  // Burnt armour: see Life.units.
  float soot = clamp((length(instanceMatrix[0].xyz) / length(instanceMatrix[2].xyz) - 1.0005) * 33.0, 0.0, 0.9); vColor.rgb = mix(vColor.rgb, vec3(0.022, 0.02, 0.018), soot * (0.75 + 0.25 * sin(position.x * 60.0) * sin(position.z * 45.0)));
}
#endif`;
/** Facade and roof materials in world coordinates: no extra triangle or texture. They fade with distance. */
const SURFACE = `
if (vGlow < -0.5) {
  float mt = floor(0.5 - vGlow), loose; vec2 lay = wrapped(vN0, vL, vWin, 6.6667, loose); float tx = lay.x, ty = -lay.y, fw = fwidth(tx) + fwidth(ty), sh = 1.0, flatTop = step(0.97, vN0.y);
  if (mt > 0.5 && mt < 2.5 && abs(vN0.y) < 0.12) mt = 8.0; // No tiles on a wall.
  #define SEEN(p) (1.0 - smoothstep(0.25, 0.7, fw / (p)))
  #define JOINT(x, p, w) (1.0 - smoothstep((w), (w) + fw * 0.7, min(fract((x) / (p)), 1.0 - fract((x) / (p))) * (p)))
  float grain = texture2D(uNoise, vec2(tx + vL.z * 0.31, ty + vL.z * 0.17) * 0.9).r - 0.5, soft = texture2D(uNoise, vec2(tx, ty) * 0.11 + vL.xz * 0.013).r - 0.5; sh += grain * 0.10 + soft * 0.22;
  if (mt > 3.5 && mt < 4.5 && flatTop > 0.5) sh *= 1.0 - 0.45 * JOINT(vL.x, 0.03, 0.0018) * SEEN(0.02) + (fract(sin(floor(vL.x / 0.03) * 45.1) * 9731.3) - 0.5) * 0.2;
  else if (mt < 6.0 && flatTop > 0.5) sh += (texture2D(uNoise, vL.xz * 1.7).g - 0.5) * 0.16;
  else if (mt < 1.5) { float row = fract(ty / 0.026); sh *= 1.0 + SEEN(0.026) * (row * 0.30 - 0.20) + SEEN(0.03) * 0.10 * sin(tx * 209.0) + (fract(sin(floor(ty / 0.026) * 12.9 + floor(tx / 0.03) * 78.2) * 43758.5) - 0.5) * 0.16 * SEEN(0.03); }
  else if (mt < 2.5) sh *= 1.0 - 0.26 * JOINT(tx, 0.055, 0.0022) * SEEN(0.03) + 0.05 * (fract(sin(floor(tx / 0.055) * 91.7) * 4375.5) - 0.5);
  else if (mt < 3.5) { float r = floor(ty / 0.021), bx = tx + mod(r, 2.0) * 0.024; float j = max(JOINT(ty, 0.021, 0.0014), JOINT(bx, 0.048, 0.0014)) * SEEN(0.018); sh *= 1.0 + (fract(sin(r * 12.9 + floor(bx / 0.048) * 78.2) * 43758.5) - 0.5) * 0.34 * SEEN(0.03); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.49, 0.42), j * 0.55); }
  else if (mt < 4.5) sh *= 1.0 - 0.34 * JOINT(tx, 0.034, 0.0016) * SEEN(0.022) + (fract(sin(floor(tx / 0.034) * 45.1) * 9731.3) - 0.5) * 0.22 * SEEN(0.05);
  else if (mt < 5.5) { float r = floor(ty / 0.068), bx = tx + mod(r, 2.0) * 0.075; sh *= (1.0 - 0.17 * max(JOINT(ty, 0.068, 0.002), JOINT(bx, 0.15, 0.002)) * SEEN(0.03)) * (1.0 + (fract(sin(r * 7.1 + floor(bx / 0.15) * 31.2) * 4358.5) - 0.5) * 0.09); }
  else if (mt < 6.5) sh *= (1.0 - 0.16 * max(JOINT(vL.x, 0.1, 0.0022), JOINT(vL.z, 0.1, 0.0022)) * SEEN(0.04)) * (1.0 + (fract(sin(floor(vL.x / 0.1) * 12.9 + floor(vL.z / 0.1) * 78.2) * 43758.5) - 0.5) * 0.12);
  else if (mt < 7.5) sh += (texture2D(uNoise, vL.xz * 1.4).r - 0.5) * 0.5 + (texture2D(uNoise, vL.xz * 5.0).g - 0.5) * 0.35;
  else if (mt > 8.5 && mt < 9.5) {
    // A lawn is the ground of the map itself, only better kept: it has no edge where the plot ends.
    float px = fwidth(vG.x) + fwidth(vG.y); sod = 1.0; sh = 1.0 + (step(0.5, fract((vG.x + vG.y) * 5.0)) - 0.5) * 0.05 * (1.0 - smoothstep(0.03, 0.12, px)) * flatTop;
    diffuseColor.rgb = patches(meadow(texture2D(uSoil, vG / ${MAP}.0).rgb, vG, 1.0 - smoothstep(0.02, 0.16, px), 1.0 - smoothstep(0.006, 0.05, px), uSnow), vG, uSnow); diffuseColor.rgb = mix(diffuseColor.rgb, uWhite * (0.92 + fbm(vG * 0.6) * 0.14), drift(vG, uSnow));
  } else if (mt > 14.5) {
    // Materials of another age, or of the bad years: see cladding.ts.
    diffuseColor.rgb = clad(mt, lay, diffuseColor.rgb); sign3 += cladLight; sh = 1.0 + soft * 0.12;
  } else if (mt > 13.5) {
    sh = thatched(vec2(tx, -ty)) + 0.04;
  } else if (mt > 12.5) {
    // Bare rock: broken in blocks, darker in the cracks.
    float crag = texture2D(uNoise, vL.xz * 0.7 + vL.y * vec2(0.23, 0.61)).r, vein = texture2D(uNoise, vec2(tx * 1.9, ty * 3.1)).g;
    sh = 0.62 + crag * 0.42 + vein * 0.34;
  } else if (mt > 11.5) {
    // Polished marble and steel: hardly a vein.
    sh = 1.0 + soft * 0.10;
  } else if (mt > 10.5) {
    // Water of a pool: a net of light that drifts, brighter where two ripples cross.
    vec2 w1 = vL.xz * 7.0 + uTime * vec2(0.09, 0.05), w2 = vL.zx * 5.6 - uTime * vec2(0.06, 0.08);
    float net = abs(texture2D(uNoise, w1 * 0.12).r - texture2D(uNoise, w2 * 0.12).g), k = 1.0 - smoothstep(0.0, 0.09, net);
    sh = 0.94 + k * 0.5 * (1.0 - smoothstep(0.03, 0.14, fw));
  } else if (mt > 9.5) {
    // Garden trees and shrubs: a third of them are evergreen, the others turn and lose their leaves, each in its time.
    vec2 lf = leafy(vL * 1.5, vN0); sh = 0.15 + lf.r * 1.35; float own = texture2D(uNoise, vG * 0.13).g, falls = smoothstep(0.40, 0.46, own);
    float turned = falls * smoothstep(own * 0.5, own * 0.5 + 0.35, uGold), lost = falls * smoothstep(own * 0.5, own * 0.5 + 0.35, uBare);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.62, 0.30, 0.04), vec3(0.42, 0.09, 0.03), step(0.55, own)), turned * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.14, 0.10), lost * 0.7); if (lf.g < lost * 0.62) discard;
  }
  diffuseColor.rgb *= sh;
}`;
/** Window grid: vWin = (bay, floor, kind + random). Kind above 10: power cut. */
const WINDOWS = `#include <color_fragment>
${SURFACE}
{ float gr = smoothstep(0.09, 0.18, diffuseColor.g - max(diffuseColor.r, diffuseColor.b * 1.8)), lm = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(diffuseColor.rgb, uTurf * lm / max(0.05, dot(uTurf, vec3(0.2126, 0.7152, 0.0722))) * 0.85, gr * uTurfK * (1.0 - sod)); diffuseColor.rgb = mix(diffuseColor.rgb, uWhite, drift(vG, uSnow * 1.2) * (1.0 - sod) * (1.0 - 0.94 * step(0.0005, vGlow) * step(vGlow, 0.0015)) * smoothstep(0.45, 0.8, vN0.y) * (1.0 - 0.88 * step(0.97, vN0.y) * (1.0 - smoothstep(0.09, 0.14, lm)))); }
if (vWin.z > 0.5) {
  float kd = floor(vWin.z), off = step(9.5, kd); kd -= off * 10.0; float flat6 = step(5.5, kd), who = kd - flat6 * 5.0; kd -= flat6 * 4.0; vec2 c = floor(vWin.xy), f = fract(vWin.xy), fw = fwidth(vWin.xy) + 1e-4;
  float house = floor(fract(vWin.z) * 512.0), rn = fract(sin(dot(c, vec2(12.9898, 78.233)) + house * 1.7) * 43758.5453);
  vec3 r = kd < 1.5 ? vec3(0.23, 0.24, 0.8) : kd < 2.5 ? vec3(0.47, 0.14, 0.9) : kd < 3.5 ? vec3(0.43, 0.08, 0.72) : kd < 4.5 ? vec3(0.17, 0.22, 0.8) : vec3(0.44, 0.42, 0.86);
  float dx = abs(f.x - 0.5), m = (1.0 - smoothstep(r.x - fw.x, r.x + fw.x, dx)) * smoothstep(r.y - fw.y, r.y + fw.y, f.y) * (1.0 - smoothstep(r.z - fw.y, r.z + fw.y, f.y));
  float far = smoothstep(0.45, 1.1, max(fw.x, fw.y)); m = mix(m, 2.0 * r.x * (r.z - r.y), far);
  // Whatever is painted goes with the wall: each building has its own shutters, and smoked, bronze or blue panes.
  vec3 wall = max(vColor.rgb, vec3(0.004)); float wl = dot(wall, vec3(0.3, 0.59, 0.11)), pot = fract(dot(vColor.rgb, vec3(91.7, 47.3, 73.1)));
  vec3 shutter = shutterOf(vColor.rgb);
  if (kd > 3.5 && kd < 4.5) { float s = step(r.x + 0.02, dx) * step(dx, 0.34) * step(r.y, f.y) * step(f.y, r.z) * (1.0 - far); diffuseColor.rgb = mix(diffuseColor.rgb, shutter, s); }
  if (kd > 2.5 && kd < 3.5) diffuseColor.rgb = board(diffuseColor.rgb, c, f, fw, house);
  vec3 glass = kd > 2.5 && kd < 3.5 ? mix(vec3(0.30, 0.34, 0.36), vec3(0.85, 0.74, 0.5), rn * 0.6) : mix(vec3(0.10, 0.17, 0.25), vec3(0.34, 0.50, 0.62), f.y * 0.55 + rn * 0.35);
  if (kd > 1.5 && kd < 2.5) glass = mix(glass, dot(glass, vec3(0.3, 0.59, 0.11)) * mix(vec3(1.0), vec3(wall.r, wall.g, min(wall.b, wall.g)) / wl, 0.4), 0.2 + pot * 0.6) * mix(0.72, 1.06, smoothstep(0.05, 0.5, wl));
  float fr = (1.0 - smoothstep(r.x + 0.055, r.x + 0.055 + fw.x, dx)) * smoothstep(r.y - 0.075 - fw.y, r.y - 0.075, f.y) * (1.0 - smoothstep(r.z + 0.05, r.z + 0.05 + fw.y, f.y)) * (1.0 - far);
  if (kd < 1.5 || (kd > 3.5 && kd < 4.5)) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.78, 0.72), fr * 0.75); diffuseColor.rgb *= 1.0 - 0.35 * fr * step(f.y, r.y - 0.045); }
  glass *= 1.0 - 0.5 * smoothstep(r.z - 0.16, r.z, f.y); if (kd < 1.5 || kd > 3.5) glass = mix(glass, vec3(0.72, 0.68, 0.60), step(0.55, fract(rn * 7.0)) * step(r.x * 0.45, dx) * 0.7);
  float mull = kd < 2.5 && kd > 1.5 ? 0.0 : (1.0 - smoothstep(0.0, 0.025 + fw.x, dx)) * (1.0 - far); diffuseColor.rgb = mix(diffuseColor.rgb, glass, m * (1.0 - mull * 0.5));
  vec3 bare = diffuseColor.rgb; diffuseColor.rgb = dress(bare, kd, c, f, fw, dx, far, house, rn, r); m *= 1.0 - smoothstep(0.02, 0.12, distance(bare, diffuseColor.rgb)) * step(1.0, c.y) * 0.8;
  lamp = m * (1.0 - off) * mix(litAt(rn, who, uHour), litFar(who, uHour, uAwake), far) * (0.45 + rn * 0.6); bulb = mix(bulbOf(rn, uTime), vec3(0.96, 0.68, 0.38), far);
  // Drawn curtains let less light out.
  if (kd < 1.5 || kd > 3.5) lamp *= 1.0 - 0.6 * step(0.55, fract(rn * 7.0)) * step(r.x * 0.45, dx) * (1.0 - far);
  sign3 *= (1.0 - off) * max(0.25, min(1.0, uAwake * 1.9));
}`;
/** Foliage: heaped leaves, snow on top. Trunks are brown, and keep their bark. */
const LEAF = `#include <color_fragment>
{ float fw = fwidth(vL.x) + fwidth(vL.y) + fwidth(vL.z), near = 1.0 - smoothstep(0.012, 0.09, fw); bool green = vGlow < -9.5 && vGlow > -10.5;
  if (green) {
    vec2 leaf = leafy(vL, vN0); diffuseColor.rgb *= mix(1.02, 0.30 + leaf.r * 1.14, 0.35 + near * 0.65);
    // The outline is torn into leaves: a crown never ends like the edge of a ball.
    if (abs(normalize(vNormal).z) < (0.72 - leaf.g) * 0.75 * near) discard;
    // Foliage is duller than one remembers: what shines is the light on it.
    diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11))), diffuseColor.rgb, 0.78);
    // Leaves on the bright side let some of the light through.
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.08, 0.70), leaf.g * max(vN0.y, 0.0) * 0.6);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, uWhite, drift(vG * 2.0 + vL.y * 3.0, uSnow) * smoothstep(0.1, 0.6, vN0.y) * 0.85); }`;
/** Number of tree geometries: conifer, broadleaf, slim, pine, bush, bare. */
const SHAPES = 9;
/** How long the scaffolding of a mended facade stays, in seconds. */
const MEND = 50;
/** How wide a street is seen by somebody standing in it, in cells: see relief.ts. */
const STREET = 4;
/** The map is planted by squares: this many each way, this many cells wide. */
const SECTORS = 8,
  SECTOR = Math.ceil(MAP / SECTORS);
interface Wood {
  shape: number;
  /** Loses its leaves in winter. */
  fall: boolean;
  size: number;
  wide: number;
  tall: number;
  /** Colours for winter, spring, summer and autumn. */
  leaf: string[][];
}
const TRUNK = ['#7c6a58', '#6d5c4b', '#87776a'];
const wood = (shape: number, fall: boolean, size: number, wide: number, tall: number, ...leaf: string[][]): Wood => ({
  shape,
  fall,
  size,
  wide,
  tall,
  leaf,
});
/** Look of each species, in the order of SPECIES. */
const BARE = 5;
const FROSTED = new T.Color(0.9, 1, 1.12);
const WOODS: Wood[] = [
  wood(1, true, 1, 1, 1, TRUNK, ['#8cb35a', '#7ba850'], ['#5b8a40', '#6b9a46'], ['#b8762f', '#bd9438']),
  wood(
    6,
    true,
    1.2,
    1.12,
    1,
    TRUNK,
    ['#86ac52', '#79a04a'],
    ['#4f7d38', '#5b8a40', '#46743a'],
    ['#a8682c', '#8f5a2a', '#b98336'],
  ),
  wood(
    1,
    true,
    1.18,
    0.95,
    1.18,
    ['#8b8780', '#9a968e'],
    ['#9cc463', '#8fb959'],
    ['#5f9244', '#6a9c49'],
    ['#c98a35', '#b56a2c', '#d39a40'],
  ),
  wood(
    2,
    true,
    1.05,
    1,
    1.05,
    ['#aaa398', '#b9b2a6'],
    ['#a5c968', '#98bf60'],
    ['#82ab52', '#90b55c'],
    ['#e3bb45', '#d9a838'],
  ),
  wood(
    3,
    false,
    1.25,
    1,
    1.05,
    ['#4c6b4c', '#577653'],
    ['#517a4c', '#5d8453'],
    ['#4a7347', '#567e4c'],
    ['#4c7046', '#587a4c'],
  ),
  wood(
    0,
    false,
    1.12,
    1,
    1.12,
    ['#35553f', '#3d5f47'],
    ['#41704a', '#4a7a50'],
    ['#35603f', '#3d6b45', '#467549'],
    ['#38613f', '#416a46'],
  ),
  wood(7, true, 1.05, 1.15, 1, TRUNK, ['#a9c878', '#b6cf82'], ['#86a862', '#93b36c'], ['#c4b455', '#b3a94e']),
  wood(
    1,
    true,
    0.8,
    1,
    1,
    ['#6b4a42', '#7a574c'],
    ['#f3c9d6', '#f7dde4', '#edb7c8'],
    ['#5f8f48', '#6a9a50'],
    ['#c4502e', '#d06a35', '#a83f2c'],
  ),
  wood(
    4,
    true,
    1.15,
    1,
    1,
    ['#80756a', '#8f8475'],
    ['#cdd9a6', '#a6c274', '#dbe2bd'],
    ['#6c8f4c', '#7a9c55'],
    ['#94793c', '#a5683a'],
  ),
  wood(
    8,
    true,
    1.35,
    1,
    1.12,
    ['#cfc9bc', '#bdb6a8'],
    ['#93bb58', '#86ae50'],
    ['#5e8f45', '#699a4b'],
    ['#e0b93f', '#cfa738'],
  ),
  // Maple: the fire of autumn.
  wood(
    1,
    true,
    1.05,
    1.05,
    1,
    TRUNK,
    ['#a3b84f', '#b5b257'],
    ['#5f9340', '#6c9c48'],
    ['#c8442a', '#d9622b', '#b5342b', '#e08a34'],
  ),
  // Larch: the only conifer that turns to gold and stands bare in winter.
  wood(
    0,
    true,
    1.1,
    0.85,
    1.1,
    ['#8a7661', '#7a6754'],
    ['#a9cc70', '#9ac263'],
    ['#6f9f55', '#7dab5e'],
    ['#dba63a', '#cf9330', '#e3b54e'],
  ),
  // Chestnut: wide, dark, and white with candles in spring.
  wood(
    6,
    true,
    1.3,
    1.2,
    0.95,
    TRUNK,
    ['#a8c477', '#b9ca90', '#8fb45c'],
    ['#41702f', '#4c7c37'],
    ['#a5742f', '#8c5f2a'],
  ),
  // Ash: tall and airy, the last to wake up in spring, yellow for a week in autumn.
  wood(
    1,
    true,
    1.2,
    0.95,
    1.15,
    ['#9b958a', '#8a857b'],
    ['#a8bd7c', '#97b06b'],
    ['#6f9d55', '#7ba75f'],
    ['#d8c65a', '#c9b44e'],
  ),
  // Alder: dark, by the water, and green until its leaves fall.
  wood(
    2,
    true,
    0.95,
    1.25,
    0.92,
    ['#5f4d42', '#6d584a'],
    ['#7d9c52', '#6f8f48'],
    ['#40693a', '#4a7340'],
    ['#5c7440', '#6b7a45'],
  ),
  // Rowan: small, red with berries before it is red with leaves.
  wood(
    1,
    true,
    0.72,
    0.95,
    1.05,
    TRUNK,
    ['#a9c878', '#d6dcb4'],
    ['#6f9a4c', '#7f9a4a', '#b0713c'],
    ['#d2452c', '#e0672f', '#c23a34'],
  ),
  // Linden: a full dome, pale with flowers in early summer.
  wood(
    1,
    true,
    1.3,
    1.08,
    1.1,
    TRUNK,
    ['#a6cb68', '#98bf5c'],
    ['#7fae52', '#8fb75c', '#a3bf66'],
    ['#e0c345', '#d2ae3a'],
  ),
  // Cypress: a dark flame, the same all year round.
  wood(
    8,
    false,
    0.95,
    0.8,
    1,
    ['#2f4b38', '#36543f'],
    ['#3a5e42', '#42684a'],
    ['#335540', '#3b5f46'],
    ['#345440', '#3c5c45'],
  ),
  // Crab apple: low and crooked, all white and pink for ten days.
  wood(
    6,
    true,
    0.68,
    1.1,
    1.05,
    TRUNK,
    ['#fbeef0', '#f6d5de', '#ffffff'],
    ['#6d9950', '#7ba45a'],
    ['#c9a03e', '#b9803a', '#c4583a'],
  ),
];
/** Trees that turn up alone among the others: neither cypress nor willow, which have a place of their own. */
const STRAYS = [1, 2, 3, 4, 5, 10, 13, 16];
/** Zoned plots have their own materials; the empty ones are drawn plain. */
const PLAIN = new Map<string, number>();
const MEADOW = [
  ['#d9463a', '#e2553f', '#a9b85f'],
  ['#9a7fd0', '#8a72c4', '#b79be0'],
  ['#f2c84b', '#e6d14f', '#c2b96a'],
  ['#f4efe2', '#f3b3c3', '#a9c46f'],
];
const WHITE = new T.Color('#ffffff');
/** Colours of the map of a utility, by state of the cell (see SUPPLY). */
const SUPPLY_TINT: ([number, number, number, number] | undefined)[] = [];
SUPPLY_TINT[SUPPLY.live] = [64, 196, 255, 190];
SUPPLY_TINT[SUPPLY.dry] = [120, 126, 134, 190];
SUPPLY_TINT[SUPPLY.served] = [66, 182, 112, 175];
SUPPLY_TINT[SUPPLY.short] = [240, 150, 40, 220];
SUPPLY_TINT[SUPPLY.apart] = [216, 52, 43, 210];
SUPPLY_TINT[SUPPLY.source] = [31, 111, 208, 220];

/** Binomial blur of an RGBA square, in place, edges repeated. */
function* soften(d: Uint8Array, n: number): Job {
  const line = new Float32Array(n);
  for (const [step, next] of [
    [4, n * 4],
    [n * 4, 4],
  ])
    for (let c = 0; c < 3; c++)
      for (let l = 0; l < n; l++) {
        const o = l * next + c,
          at = (i: number) => d[o + (i < 0 ? 0 : i >= n ? n - 1 : i) * step];
        for (let i = 0; i < n; i++) line[i] = (at(i - 2) + 4 * at(i - 1) + 6 * at(i) + 4 * at(i + 1) + at(i + 2)) / 16;
        for (let i = 0; i < n; i++) d[o + i * step] = line[i];
        if (l % 64 === 63) yield;
      }
}
/** Flat frame around the map, one vertex per cell corner. Heights come from the map itself, mirrored. */
function outskirts() {
  const n = MAP + BEYOND * 2 + 1,
    pos = new Float32Array(n * n * 3),
    uv = new Float32Array(n * n * 2),
    ix: number[] = [];
  for (let b = 0; b < n; b++)
    for (let a = 0; a < n; a++) {
      const i = b * n + a,
        x = a - BEYOND,
        z = b - BEYOND;
      pos[i * 3] = x;
      pos[i * 3 + 2] = z;
      uv[i * 2] = x / MAP;
      uv[i * 2 + 1] = z / MAP;
      if (a < n - 1 && b < n - 1 && !(x >= 0 && x < MAP && z >= 0 && z < MAP))
        ix.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * n * 3), 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setIndex(ix);
  return g;
}

interface Tip {
  /** Corner of the plot, and its side: the label stands above its middle. */
  at: number;
  n: number;
  text: string;
  bad: boolean;
  /** Show the button that builds. */
  ask: boolean;
}
/** Tinted ground with the lines of the grid: strong on the cells that matter, fading away from the pointer. */
function overlay(map: T.Texture, u: { uPen: { value: T.Vector4 } }) {
  const m = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  m.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, u);
    h.fragmentShader = `uniform vec4 uPen;\n${h.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      if (uPen.z > 0.0) {
        vec2 cell = vMapUv * ${MAP}.0, f = abs(fract(cell) - 0.5), w = fwidth(cell) * 1.2;
        float line = max(smoothstep(0.5 - w.x, 0.5, f.x), smoothstep(0.5 - w.y, 0.5, f.y)) * uPen.z,
          near = 1.0 - smoothstep(uPen.w * 0.4, uPen.w, distance(cell, uPen.xy)),
          k = line * max(diffuseColor.a * 0.8, near * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), diffuseColor.a > 0.0 ? k : 1.0);
        diffuseColor.a = max(diffuseColor.a, k);
      }`,
    );
  };
  return m;
}
/** The same activities for the people of the map. */
const pastime = (act: number, id: number, young: boolean, at: string): Deed => {
  const d = doing(act, id, young, at);
  return d === 'shout' ? 'cheer' : d === 'talk' && id % 5 === 0 ? 'phone' : d;
};
/** On the way to their job or back: that is when people wear its clothes in the street. */
const commutes = (id: number, t?: TripDTO): boolean => {
  const n = t && S.looks.get(id),
    garb = n ? wearOf(n).garb : 'plain';
  if (!t || !ON_DUTY.has(garb) || garb === 'apron') return false;
  return [t.f, t.t].some((b) => !!b && TRADE[S.buildings.get(b)?.type ?? 'res'] === garb);
};
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
/** Where a plot is cut to know what bars the way of a car: hub, bumper, wing. */
const BUMPER = [0.05, 0.055, 0.09, 0.1] as const;
const STAND = pose();
/** What an activity of the simulation looks like: same order as `sendCrowd` on the server. */
/** Rank of 'clinic' in that list. */
const WAITING = sight('clinic');
/** A square where nothing is said yet. */
const HUSH: Moment = { up: true, on: false, talks: false, part: -1, share: 50 };
const doing = (act: number, id: number, young: boolean, at: string) =>
  young
    ? 'play'
    : act === 1
      ? 'shout'
      : act === 7
        ? 'shout'
        : act === 10
          ? 'work'
          : act === 2 || act === 5 || act === 11
            ? 'talk'
            : isGreen(at) && id % 3 === 0
              ? 'talk'
              : id % 4 === 0
                ? 'phone'
                : 'idle';
/** Width of the edge of the screen that pushes the map, in pixels. */
const RIM = 16;
/** What the bend of a line looks like, in words: its radius in metres, once it fits between both ends. */
const bendName = (r: number, dx: number, dy: number) => {
  const m = Math.min(Math.abs(dx), Math.abs(dy)),
    R = Math.min(r, m);
  return !m ? 'aucun' : R ? `de ${R * CELL_M} m` : 'à angle droit';
};
/** Bicycles of the town. */
const SHARED = '#25b365';
/** Height of children compared with adults: under thirteen, and those who still hold a hand. */
const CHILDHOOD = 0.74,
  TODDLER = 0.56,
  /** Whoever still holds a hand, compared with the scanned children. */
  SMALL = 0.78;

/** Something stands or runs on this cell: its ground is not for machines to shape. */
const built = (i: number) => !!(S.road[i] || S.rail[i] || S.at[i] || S.wall[i] || covered[i]);

/** Cells around a house where a building of several floors makes the place a town. */
const CITY = 4;
/** Vehicles of the region that come for a site: site yellow, like machines on hire everywhere. */
const GUESTS = { hue: -1 };
/** Attitudes of somebody who has a seat, a saddle or a rope: they stay where the game puts them. */
/** One arm's length from the door they leave or reach: somebody pushes it. */
const ARM = 0.07,
  atDoor = (t: Journey | undefined) =>
    !!t && t.m === 0 && !t.w && ((!!t.t && t.L - t.e < ARM) || (!!t.f && !t.from && t.e < ARM));
const SEATED_ACTS = new Set(['sit', 'ride', 'moto', 'kick', 'ski', 'board', 'climb']);
/** Where a walker is, which way they face, and how far they are from the middle of the street. */
interface Paced {
  x: number;
  z: number;
  a: number;
  off: number;
}
/** Rhythm of a held terrain brush, in milliseconds. */
const BEAT = 150;
export class View {
  r: T.WebGLRenderer;
  scene = new T.Scene();
  cam = new T.OrthographicCamera(-1, 1, 1, -1, -260, 600);
  target = new T.Vector3(MAP / 2, 1, MAP / 2);
  zoom = 26;
  yaw = Math.PI / 4;
  yawTo = Math.PI / 4;
  private corner = new Float32Array(M1 * M1);
  private deck = new Float32Array(M1 * M1);
  /** Level of the platform under each cell, NaN where nothing is built. */
  private pads = new Float32Array(N).fill(Number.NaN);
  private sig = [0];
  private ground!: T.Mesh;
  private over!: T.Mesh;
  private gTex: T.DataTexture;
  private oTex: T.DataTexture;
  readonly ways: Ways;
  private sea: T.Mesh;
  /** Land beyond the map: its own reflection, so that rivers and hills carry on. */
  private beyond!: T.Mesh;
  private groups = new Map<
    string,
    { mesh: T.InstancedMesh; ids: number[] /** Rank in `ids` of each one in the picture. */; shown: number[] }
  >();
  private trees: T.InstancedMesh[] = [];
  private leaf!: T.Material;
  private wood: T.BufferGeometry[][] = [];
  /** Level of detail of the trees: 0 close, 1 usual, 2 from the sky, 3 from so high that one stands for two. */
  private lod = 0;
  /** Undergrowth, rocks and reeds, hidden from afar. */
  private herbs: T.InstancedMesh[] = [];
  private sprigs = new Map<number, T.BufferGeometry>();
  /** Fires: x, y, z, size. Matrices are rebuilt every frame so that each one flickers. */
  private hearths: [number, number, number, number][] = [];
  private water = 0;
  /** Time of the last easing of snow and water, in seconds. */
  private eased = 0;
  private blade: T.InstancedMesh;
  private actors: T.InstancedMesh[] = [];
  /** Vehicles from far away, and the same ones made for close views, one per kind of actor, built when first needed. */
  private bare: T.BufferGeometry[] = [];
  private dressed: (T.BufferGeometry | null)[] = [];
  private close = false;
  /** From where a car is six pixels long, a few boxes in its colours: see outline.ts. */
  private tiny: T.BufferGeometry[] = [];
  private speck = (i: number) => (this.tiny[i] ??= outline(this.bare[i]));
  private distant = false;
  /** Closer than this, one can tell a rim from a disc. */
  private tune(n: number[]) {
    const close = this.zoom < (S.opts.look ? 13 : 8) || this.pilot.on,
      distant = !close && this.zoom > 22;
    if (close !== this.close || distant !== this.distant) {
      this.close = close;
      this.distant = distant;
      if (!close)
        for (let i = 1; i < this.actors.length; i++) this.actors[i].geometry = distant ? this.speck(i) : this.bare[i];
    }
    if (!close) return;
    // One new model per picture at most: nobody feels it.
    for (let i = 1; i < this.actors.length; i++) {
      if (!n[i]) continue;
      const kind = i === 1 ? 'sedan' : i === 5 ? 'volt' : FLEET[i - 5],
        rest = i >= this.idle,
        two =
          i === 3 || i === this.idle ? bike : i === 4 || i === this.idle + 1 ? moto : i >= this.idle + 2 ? kick : null;
      if (this.dressed[i]) this.actors[i].geometry = this.dressed[i]!;
      else {
        this.actors[i].geometry = this.dressed[i] =
          i === 2
            ? wheeled(() => bus(true))
            : two
              ? two(rest && i !== this.idle + 2)
              : wheeled(() => vehicle(kind, true));
        return;
      }
    }
  }
  /** Where each car was when last drawn close by, and how far it had gone. */
  private covered = new Map<number, [x: number, z: number, way: number]>();
  /** Wheels turn with the ground covered: forwards, backwards, and not at all at the lights. */
  private roll(k: number, i: number, id: number, x: number, z: number, a: number, big: number) {
    const m = this.actors[k],
      g = m.geometry;
    let w = g.getAttribute('trod') as T.InstancedBufferAttribute | undefined;
    if (!w) {
      w = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count), 1);
      w.setUsage(T.DynamicDrawUsage);
      g.setAttribute('trod', w);
    }
    const o = this.covered.get(id);
    if (!o) {
      if (this.covered.size > 3000) this.covered.clear();
      this.covered.set(id, [x, z, hash(id)]);
    } else {
      const far = (x - o[0]) * Math.sin(a) + (z - o[1]) * Math.cos(a);
      if (Math.abs(far) < 1) o[2] = (o[2] + far / big) % 60;
      [o[0], o[1]] = [x, z];
    }
    w.setX(i, o?.[2] ?? 0);
    w.needsUpdate = true;
  }
  private actorIds: number[][] = [[], [], [], [], [], [], [], [], [], [], ...FLEET.slice(1).map(() => [])];
  traffic!: Traffic;
  /** Fire report of the server already drawn. */
  private embers: unknown = null;
  private lamps: T.InstancedMesh;
  private streetlight = new Streetlight(MAP, 9000 + 2500);
  private shopHours = -1;
  private flames: T.InstancedMesh;
  private blaze: ReturnType<typeof flames>;
  private smoke: T.InstancedMesh;
  /** Colour and opacity of each puff of smoke. */
  private fume = new T.InstancedBufferAttribute(new Float32Array(FUMES * 4), 4);
  /** Mouth of each chimney, and how wide the plume leaves it. */
  private smokers: { at: T.Vector3; r: number }[] = [];
  private finish!: Finish;
  private bed = new T.DataTexture(new Uint8Array(M1 * M1), M1, M1, T.RedFormat);
  private posts!: T.InstancedMesh; /** True: keep the chosen quality even if the device struggles (screenshots). */
  hold = false;
  /** Images since the last look at the pace. */
  private since = 0;
  /** Picture in use: 0 low, 1 medium, 2 ultra. -1 before the first image. */
  private look3 = -1;
  /** Steps given up because the machine could not follow. Only when the player left the choice to us. */
  /** What the player chose last, and what is given up to keep the picture smooth: see ease.ts. */
  private picked = -2;
  private ease = new Ease();
  private steps: Step[] = [];
  /** Shadows given up for the same reason. */
  private flat = false;
  /** Simple trees and bare meadows: what is left to give when the processor does all the drawing. */
  private lean = false;
  private seen = 0; /** Target altitude: the camera stays centred on the ground, even very close. */
  private lift = 1.7;
  private sun = new T.DirectionalLight(0xffffff, 3);
  private hemi = new T.HemisphereLight(0xcfe6ff, 0x8a9a6a, 1.4);
  private rain = new Fall(hash);
  private mark: T.Mesh;
  private chunks: { mesh: T.Mesh; ids: number[]; from: number[]; feet: number[]; smoke: T.Vector3[] }[] = [];
  private stale = new Set<number>();
  private home = new Map<number, number>();
  life!: Life;
  private relief!: Relief;
  /** The model each building of `groups` was last drawn with. */
  private kinds = new Map<number, string>();
  /** Where nobody can stand: see walls.ts. */
  readonly walls = new Walls(
    (id) => this.shape(id),
    (b) => this.yBase(b.x, b.y, b.n),
  );
  legends!: Legends;
  private alps!: Alps;
  private rambles!: Rambles;
  private plaques!: Plaques;
  private wasUnder = false;
  /** Pointer of the building grid: x, z, strength, reach. */
  private mesh = { uPen: { value: new T.Vector4(0, 0, 0, 14) } };
  /** The building about to be placed, drawn where it would stand. */
  private ghost: T.Mesh | null = null;
  private ghostKey = '';
  /** Where a finger left the ghost, waiting for a confirmation. -1: nowhere. */
  private pinned = -1;
  /** Good places for the tool in hand, kept until the map changes. */
  private fits: { key: string; map: Uint8Array } = { key: '', map: new Uint8Array(0) };
  private stamp = 0;
  private dirty = { h: true, road: true, b: true, tree: true, ground: true, over: true };
  private hover = -1;
  private drag: { x: number; y: number } | null = null;
  private keys = new Set<string>();
  private season = -1;
  private turn = 0;
  private hue = new T.Color();
  private frames = 0;
  private warm!: Warmup;
  private slowT = 0;
  private lastOver = 0;
  private m4 = new T.Matrix4();
  private q = new T.Quaternion();
  private v = new T.Vector3();
  private s3 = new T.Vector3();
  private c = new T.Color();
  private up = new T.Vector3(0, 1, 0);
  private eu = new T.Euler();
  /** Umbrellas of this frame: x, y, z, heading, owner. */
  private wet: number[] = [];

  get canvas() {
    return this.el;
  }
  constructor(private el: HTMLCanvasElement) {
    this.r = new T.WebGLRenderer({
      canvas: el,
      antialias: !mobile || devicePixelRatio < 2.5,
      powerPreference: 'high-performance',
    });
    this.r.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = T.PCFShadowMap;
    this.r.toneMapping = T.NeutralToneMapping;
    this.r.toneMappingExposure = 1.22;
    this.r.shadowMap.autoUpdate = false;
    this.finish = new Finish(this.r);
    this.bed.magFilter = this.bed.minFilter = T.LinearFilter;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(mobile ? 1536 : 4096);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 2;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.gTex = new T.DataTexture(new Uint8Array(MAP * MAP * 16), MAP * 2, MAP * 2);
    this.gTex.colorSpace = T.SRGBColorSpace;
    this.gTex.wrapS = this.gTex.wrapT = T.MirroredRepeatWrapping;
    uni.soil.value = this.gTex;
    this.gTex.magFilter = T.LinearFilter;
    this.gTex.minFilter = T.LinearFilter;
    this.oTex = new T.DataTexture(new Uint8Array(N * 4), MAP, MAP);
    this.oTex.colorSpace = T.SRGBColorSpace;
    this.oTex.magFilter = T.NearestFilter;
    this.oTex.minFilter = T.LinearFilter;
    const g = new T.BufferGeometry(),
      pos = new Float32Array(M1 * M1 * 3),
      uv = new Float32Array(M1 * M1 * 2),
      ix = new Uint32Array(N * 6);
    for (let y = 0; y < M1; y++)
      for (let x = 0; x < M1; x++) {
        const i = y * M1 + x;
        pos[i * 3] = x;
        pos[i * 3 + 2] = y;
        uv[i * 2] = x / MAP;
        uv[i * 2 + 1] = y / MAP;
      }
    for (let i = 0; i < N; i++) {
      const a = cy(i) * M1 + cx(i);
      ix.set([a, a + M1, a + 1, a + 1, a + M1, a + M1 + 1], i * 6);
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(ix, 1));
    this.ground = new T.Mesh(
      g,
      twin(groundMat(this.gTex), () => land(this.gTex)),
    );
    this.ground.receiveShadow = true;
    this.ground.frustumCulled = false;
    this.over = new T.Mesh(g, overlay(this.oTex, this.mesh));
    this.over.frustumCulled = false;
    this.over.renderOrder = 3;
    const wm = waterMat(this.bed, SEA / HS);
    this.bed.wrapS = this.bed.wrapT = T.MirroredRepeatWrapping;
    const wg = new T.PlaneGeometry(MAP + BEYOND * 2, MAP + BEYOND * 2);
    wg.rotateX(-Math.PI / 2);
    wg.translate(MAP / 2, SEA, MAP / 2);
    this.sea = new T.Mesh(wg, wm);
    this.sea.receiveShadow = true;
    this.beyond = new T.Mesh(outskirts(), this.ground.material);
    this.beyond.frustumCulled = false;
    this.ways = new Ways(
      (x, z) => this.yRoad(x, z),
      (x, z, i) => (Number.isFinite(this.pads[i]) ? this.yBase(cx(i), cy(i), 1) + 0.02 : this.yAt(x, z)),
      (order) => {
        const o = { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order };
        return twin(worn(new T.MeshLambertMaterial(o)), () => street(o));
      },
    );
    const L = lit();
    const F = lit({}, false, true);
    this.leaf = F;
    this.wood = [mobile, true].map((l) => [
      conifer(l),
      leafy(l),
      slim(l),
      pine(l),
      bush(l),
      bare(l),
      oak(l),
      willow(l),
      column(l),
    ]);
    this.wood.push(specks(), specks(true));
    this.posts = this.inst(post(), L, 9000);
    this.posts.castShadow = true;
    this.posts.userData.hard = true;
    this.posts.name = 'lamp post';
    this.blade = this.inst(blades(), L, 400);
    const A = lit({}, true),
      V = lit({}, false, false, true);
    this.actors = [
      // People have a drawing of their own, see crowd.ts: this place only keeps the ranks of the others.
      this.inst(new T.BufferGeometry(), A, 1),
      this.inst(vehicle('sedan'), A, 2500),
      this.inst(bus(), V, 1200),
      this.inst(afar(bike), A, 500),
      this.inst(afar(moto), A, 400),
      this.inst(vehicle('volt'), A, 2500),
      // One more kind of actor per model of the fleet, in the order of FLEET.
      ...FLEET.slice(1).map((k) => this.inst(vehicle(k), A, 1200)),
      this.inst(
        afar(() => bike(true)),
        A,
        1500,
      ),
      this.inst(
        afar(() => moto(true)),
        A,
        600,
      ),
      this.inst(afar(kick), A, 400),
      this.inst(
        afar(() => kick(true)),
        A,
        700,
      ),
    ];
    this.actors.forEach((m, k) => {
      m.name = `${k === 3 || k === 4 || k >= this.idle ? 'two' : 'car'}:${k}`;
      m.userData.hard = k > 0;
    });
    for (let i = 0; i < NC * NC; i++) {
      const mesh = new T.Mesh(new T.BufferGeometry(), this.bMat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      this.scene.add(mesh);
      this.chunks.push({ mesh, ids: [], from: [], feet: [], smoke: [] });
    }
    this.streams = new Streams(
      this.scene,
      twin(banked(groundMat(this.gTex)), () => banked(land(this.gTex))),
    );
    this.cataracts = new Cataracts(this.scene);
    this.terraces = new Terraces(this.scene, this.bMat);
    this.penstocks = new Penstocks(this.scene, this.bMat);
    this.mist = new Mist(this.scene, this.bed, HS);
    this.relief = new Relief(this.scene, this);
    stands.clear = (x, z) => {
      const built = this.walls.sure(x, z);
      return built === null ? null : !built;
    };
    stands.posts = (x, z) => this.poles(x, z, 0.5);
    this.life = new Life(this, this.bMat, A, livery(lit({}, true)));
    this.outdoors = new Outdoors(this, this.bMat);
    this.streets = new Streets(this, this.bMat);
    this.fair = new Fair(this, this.bMat);
    this.play = new Play(this, this.bMat);
    this.alps = new Alps(this, this.life, this.bMat);
    this.rambles = new Rambles(this, this.bMat);
    this.legends = new Legends(this);
    this.scene.add(this.legends.group);
    this.plaques = new Plaques(this.scene, this.bMat);
    this.pilot = new Pilot(this);
    this.people = new Crowd(this.scene);
    this.tools = new HandTools(this.scene, this.bMat);
    this.helmets = [this.inst(helmet(false), A, 500), this.inst(helmet(true), A, 400)];
    this.cranks = this.inst(crankset(), A, 500);
    this.traffic = new Traffic(this.scene, V, (x, z) => this.yRoad(x, z));
    this.bare = this.actors.map((a) => a.geometry);
    for (const a of this.actors) a.castShadow = true;
    this.beams = this.inst(headlight(), headlightMat(), 900);
    this.beams.receiveShadow = false;
    this.beams.renderOrder = 3;
    this.drops = this.inst(
      new T.RingGeometry(0.84, 1, 20).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#dcebf5',
        transparent: true,
        opacity: 0.5,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      1100,
    );
    this.drops.receiveShadow = false;
    const lg = new T.PlaneGeometry(POOL, POOL);
    lg.rotateX(-Math.PI / 2);
    this.lamps = this.inst(lg, pools(), 9000);
    this.shock = new Shock(
      this.scene,
      this.posts,
      this.lamps,
      S.bare,
      MAP,
      (x, z, d, late) => this.outdoors.begin({ t: 'blown', x, y: z, d, late }),
      () => this.putLamps(),
    );
    this.lamps.renderOrder = 2;
    this.blaze = flames(FIRES);
    this.flames = this.inst(this.blaze.geometry, this.blaze.material, FIRES);
    this.flames.renderOrder = 3;
    this.smoke = this.inst(new T.PlaneGeometry(1, 1).setAttribute('look', this.fume), soft('#ffffff', 1, true), FUMES);
    this.smoke.renderOrder = 4;
    this.mark = new T.Mesh(
      new T.RingGeometry(0.16, 0.22, 24).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#ffc933', depthTest: false, transparent: true, toneMapped: false }),
    );
    this.mark.renderOrder = 9;
    this.mark.visible = false;
    this.veil.className = 'haze';
    el.after(this.veil);
    this.scene.add(
      this.bow,
      this.ground,
      this.over,
      this.sea,
      this.beyond,
      this.ways.group,
      this.rain.group,
      this.mark,
    );
    addEventListener('resize', () => this.resize());
    this.resize();
    this.input();
    on('reset', () => {
      stands.reset();
      this.tread.clear();
      this.all();
      this.sites = new Set([...S.buildings.values()].filter(inWorks).map((b) => b.id));
      for (let i = 0; i < NC * NC; i++) this.stale.add(i);
      const c = S.cities[S.viewCity];
      if (c && !S.follow) this.look(c.x + 2, c.y + 2, S.me?.city === S.viewCity ? 17 : 24);
    });
    on('map', (m?: never) => {
      this.touch(m as unknown as { cells: number[]; rm: number[]; up: BuildingDTO[] });
      // Grass changes with nature only: no need to repaint everything when a shop opens.
      this.outdoors.forget();
      this.dirty.h = this.dirty.road = this.dirty.b = this.dirty.tree = this.dirty.ground = this.dirty.over = true;
      this.stamp++;
    });
    on('green', (grown?: never) => {
      setGroom(S.lawn, S.wood, S.tree);
      if (grown) this.dirty.tree = true;
    });
    on('layer', () => {
      this.beacons.read();
      this.dirty.over = true;
    });
    on('rest', () => stands.survey());
    on('draft', () => {
      this.dirty.b = true;
    });
    on('tool', () => {
      this.dirty.over = true;
      this.hover = this.pinned = -1;
      // From one kind of street to another the line goes on; any other tool drops it.
      if (!this.draws(S.tool)) this.chain = -1;
      if (!this.draws(S.tool)) this.planner.clear();
    });
    this.islands = new Islands(this.scene, this.bMat);
    this.halts.material = this.bMat;
    this.halts.castShadow = this.halts.receiveShadow = true;
    this.halts.frustumCulled = false;
    this.scene.add(this.halts);
    this.beacons = new Beacons(this.scene, (x, z) => Math.max(this.yAt(x, z), this.yRoad(x, z)));
    this.plans = new Plans(this.scene, MAX_NODES, (x, z) => this.yRoad(x, z));
    this.warm = new Warmup(this.r);
    const { shadowMap } = this.r,
      cast = shadowMap.render;
    shadowMap.render = (...a: Parameters<typeof cast>) => {
      if (!shadowMap.enabled || !shadowMap.needsUpdate) return;
      const back = this.plainly();
      cast.apply(shadowMap, a);
      back();
    };
    this.r.setAnimationLoop((t) => this.frame(t));
  }
  private inst(g: T.BufferGeometry, m: T.Material, n: number) {
    const i = new T.InstancedMesh(g, m, n);
    i.count = 0;
    i.frustumCulled = false;
    i.receiveShadow = true;
    this.scene.add(i);
    return i;
  }
  all() {
    for (const k in this.dirty) this.dirty[k as keyof typeof this.dirty] = true;
    this.urgent = true;
    for (const j of ['relief', 'roads', 'ground', 'woods']) this.errands.drop(j);
    this.sig[0] = Number.NaN;
  }
  look(x: number, z: number, zoom?: number) {
    this.target.set(x, 1, z);
    if (zoom) this.zoom = zoom;
  }
  resize() {
    this.r.setSize(innerWidth, innerHeight, false);
  }

  // --- ground geometry ---
  private softened(c: Float32Array) {
    let from = c;
    const at = (x: number, y: number) => from[Math.min(MAP, Math.max(0, y)) * M1 + Math.min(MAP, Math.max(0, x))];
    for (let n = 0; n < 2; n++) {
      const to = new Float32Array(c.length);
      for (let y = 0; y < M1; y++)
        for (let x = 0; x < M1; x++)
          to[y * M1 + x] =
            at(x, y) * 0.36 +
            (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) * 0.11 +
            (at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) * 0.05;
      from = to;
    }
    return from;
  }
  /** Street and track along a station lie at the same height, which the station then takes. */
  private levels() {
    const l: number[][] = [];
    for (const b of S.buildings.values()) {
      if (b.type !== 'station') continue;
      const g: number[] = [];
      for (let k = 0; k < b.n; k++)
        for (const [x, y] of [
          [b.x + k, b.y - 1],
          [b.x + k, b.y + b.n],
          [b.x - 1, b.y + k],
          [b.x + b.n, b.y + k],
        ])
          if (inMap(x, y) && (S.rail[idx(x, y)] || S.road[idx(x, y)]) && S.h[idx(x, y)] >= WATER) g.push(idx(x, y));
      if (g.length > 1) l.push(g);
    }
    return l;
  }
  /**
   * Ground, embankments and light on the slopes, a few rows at a time. Everything is worked out apart,
   * then put in place in one go: nobody sees half a hill.
   */
  private *heights(): Job {
    this.ways.survey();
    stands.survey();
    yield;
    // Tracks need the same earthworks as roads.
    const ways = S.road.map((r, i) => r || S.rail[i] || covered[i]),
      g0 = yield* grading(S.h, ways, S.at, MAP, WATER, this.levels(), quays(), S.road);
    chisel(g0.ground, M1, S.h, (i) => !!ways[i] || S.at[i] > 0);
    const c = g0.ground.map(lift),
      plain = !this.fine;
    // Not where somebody has levelled the ground, a street, a village, a resort, nor in the bed of a torrent.
    const calm = this.gentle(ways);
    for (let y = 0; y < M1; y++)
      for (let x = 0; x < M1; x++) {
        const i = y * M1 + x;
        if (g0.ground[i] > ROUGH && calm[i]) c[i] += crags(x, y, g0.ground[i]) * calm[i];
      }
    if (plain) this.dent(c);
    yield;
    // Each cell is split along its flattest diagonal and lighting follows a softened relief: no shards on slopes.
    const drop = (i: number) =>
        Math.max(
          Math.abs(c[i] - c[i + 1]),
          Math.abs(c[i] - c[i + M1]),
          Math.abs(c[i] - c[i - 1]),
          Math.abs(c[i] - c[i - M1]),
        ) / HS || 0,
      // High up, and along a cliff, the edges stay sharp.
      soft = this.softened(c).map(
        (v, i) => v + (c[i] - v) * Math.min(0.85, Math.max(0, (g0.ground[i] - 11) / 8, (drop(i) - 1.8) / 1.6)),
      ),
      split = new Uint32Array(N * 6),
      slope = new Float32Array(M1 * M1 * 3),
      at = (x: number, y: number) => soft[Math.min(MAP, Math.max(0, y)) * M1 + Math.min(MAP, Math.max(0, x))];
    yield;
    for (let y = 0; y < M1; y++) {
      if (y % 32 === 31) yield;
      for (let x = 0; x < M1; x++) {
        const i = y * M1 + x;
        if (x < MAP && y < MAP) {
          const b = i + 1,
            e = i + M1,
            f = e + 1,
            // Under a street, along the diagonal that lies lower: earth never comes up through the tarmac.
            fall = ways[y * MAP + x] ? c[i] + c[f] < c[b] + c[e] : Math.abs(c[i] - c[f]) < Math.abs(c[b] - c[e]),
            o = (y * MAP + x) * 6;
          split[o] = i;
          split[o + 1] = e;
          split[o + 2] = fall ? f : b;
          split[o + 3] = fall ? i : b;
          split[o + 4] = fall ? f : e;
          split[o + 5] = fall ? b : f;
        }
        const dx =
            (at(x - 1, y) * 2 +
              at(x - 2, y) +
              at(x - 1, y - 1) +
              at(x - 1, y + 1) -
              at(x + 1, y) * 2 -
              at(x + 2, y) -
              at(x + 1, y - 1) -
              at(x + 1, y + 1)) /
            12,
          dz =
            (at(x, y - 1) * 2 +
              at(x, y - 2) +
              at(x - 1, y - 1) +
              at(x + 1, y - 1) -
              at(x, y + 1) * 2 -
              at(x, y + 2) -
              at(x - 1, y + 1) -
              at(x + 1, y + 1)) /
            12,
          l = Math.hypot(dx, 1, dz);
        slope[i * 3] = dx / l;
        slope[i * 3 + 1] = 1 / l;
        slope[i * 3 + 2] = dz / l;
      }
    }
    const lay = this.fine ? yield* this.curve(c) : null;
    yield;
    // In place, all at once. Only blocks whose ground moved are redrawn.
    const old = this.corner.slice();
    this.corner.set(c);
    this.dented = plain;
    const moved = (x: number, y: number) =>
        inMap(x, y) && Math.abs((pads[idx(x, y)] || 0) - (this.pads[idx(x, y)] || 0)) > 0.004,
      pads = g0.pads.map(lift);
    for (let i = 0; i < c.length; i++) this.deck[i] = Math.max(lift(g0.deck[i]), SEA + 0.12);
    for (let y = 0; y < MAP; y += CH)
      for (let x = 0; x < MAP; x += CH) {
        let ch = false;
        for (let b = y; b <= y + CH && !ch; b++)
          for (let a = x; a <= x + CH; a++)
            if (Math.abs(old[b * M1 + a] - c[b * M1 + a]) > 0.004 || moved(a, b)) {
              ch = true;
              break;
            }
        if (ch) this.stale.add((y / CH) * NC + x / CH);
      }
    // Each building now stands level with the street of its gate, and not on the highest corner of its plot.
    this.pads.set(pads);
    const g = this.ground.geometry,
      p = g.attributes.position as T.BufferAttribute,
      ix = g.index!,
      bd = this.bed.image.data as Uint8Array;
    for (let i = 0; i < c.length; i++) {
      p.array[i * 3 + 1] = c[i];
      bd[i] = Math.min(255, g0.ground[i] * 20);
    }
    p.needsUpdate = true;
    (ix.array as Uint32Array).set(split);
    ix.needsUpdate = true;
    const nn = (g.attributes.normal as T.BufferAttribute) ?? new T.BufferAttribute(new Float32Array(M1 * M1 * 3), 3);
    nn.array.set(slope);
    g.setAttribute('normal', nn);
    nn.needsUpdate = true;
    this.bed.needsUpdate = true;
    // The player may have left the ground in the meantime.
    if (lay && this.fine) {
      lay();
      this.scenery?.relief();
    }
    yield* this.landed();
    this.dirty.tree = this.dirty.b = true;
    yield;
    // The land beyond the edge mirrors the region.
    const out = this.beyond.geometry,
      op = out.attributes.position as T.BufferAttribute,
      on = out.attributes.normal as T.BufferAttribute,
      fold = (v: number) => (v < 0 ? -v : v > MAP ? 2 * MAP - v : v);
    for (let i = 0; i < op.count; i++) {
      if (i % 12000 === 11999) yield;
      const x = op.getX(i),
        z = op.getZ(i),
        k = fold(z) * M1 + fold(x);
      op.setY(i, c[k]);
      on.setXYZ(i, nn.getX(k) * (x < 0 || x > MAP ? -1 : 1), nn.getY(k), nn.getZ(k) * (z < 0 || z > MAP ? -1 : 1));
    }
    op.needsUpdate = on.needsUpdate = true;
  }
  /** The corners of the map already carry the works of the machines: the ground is drawn without its finer grid. */
  private dented = false;
  /** How far the rock may break at each corner of the map: 0 by a way, a building or a torrent, 1 a few steps away. */
  private gentle(ways: ArrayLike<unknown>) {
    const k = new Float32Array(M1 * M1).fill(1),
      near = 4,
      calm = (x: number, y: number) => {
        for (let b = Math.max(0, y - near); b <= Math.min(MAP, y + 1 + near); b++)
          for (let a = Math.max(0, x - near); a <= Math.min(MAP, x + 1 + near); a++) {
            const d = Math.max(x - a, a - x - 1, y - b, b - y - 1, 0),
              i = b * M1 + a;
            k[i] = Math.min(k[i], Math.max(0, d - 1) / (near - 1));
          }
      };
    for (let i = 0; i < N; i++) if (S.h[i] > ROUGH - 2 && (ways[i] || S.at[i])) calm(cx(i), cy(i));
    // The shelf of a great fall holds its river: no gully drains it.
    for (const q of brinks(S.places))
      for (let b = -8; b <= 8; b++)
        for (let a = -8; a <= 8; a++) {
          const [x, y] = [Math.round(q.x) + a, Math.round(q.y) + b];
          if (inMap(x, y) && a * a + b * b < 70) calm(x, y);
        }
    for (const p of S.places)
      if (p.line)
        for (let q = 0; q < p.line.length; q += 2) {
          const [x, y] = [Math.floor(p.line[q] + 0.5), Math.floor(p.line[q + 1] + 0.5)];
          if (inMap(x, y) && S.h[idx(x, y)] > ROUGH - 2) calm(x, y);
        }
    return k;
  }
  /** Works of the machines on the plain ground, one height for each corner: what they did around it, on average. */
  private dent(c: Float32Array) {
    for (const [i, l] of S.digs) {
      if (built(i)) continue;
      const by = (l.reduce((a, b) => a + b, 0) / l.length) * DIG_UNIT * 0.25;
      for (const k of [0, 1, M1, M1 + 1]) {
        const [x, y] = [cx(i) + (k % M1), cy(i) + (k >= M1 ? 1 : 0)];
        if ([0, 1].some((a) => [0, 1].some((b) => inMap(x - a, y - b) && built(idx(x - a, y - b))))) continue;
        c[y * M1 + x] += by;
      }
    }
  }
  /** Finer ground while the player stands on it, and its pieces. */
  private fine: Float32Array | null = null;
  private tiles: T.Mesh[] = [];
  /** Gives the map its own angular ground back. */
  private flatten() {
    for (const m of this.tiles) {
      m.geometry.dispose();
      this.scene.remove(m);
    }
    this.tiles = [];
    this.fine = null;
    this.ground.visible = true;
  }
  /** Rounds the ground above these corners. The result is put in place by the function it returns. */
  private *curve(corner: Float32Array): Generator<void, () => void, void> {
    const fine = new Float32Array((MAP * STEPS + 1) ** 2),
      hard = new Uint8Array(M1 * M1);
    for (let i = 0; i < N; i++)
      if (built(i)) {
        const a = cy(i) * M1 + cx(i);
        hard[a] = hard[a + 1] = hard[a + M1] = hard[a + M1 + 1] = 1;
      }
    const curved = yield* rounding(corner, hard, MAP, fine, (i) => !!(S.road[i] || S.rail[i] || covered[i]));
    if (!this.dented) carve(fine, curved, MAP, S.digs, DIG_UNIT, built);
    const tiles: T.Mesh[] = [],
      size = 20;
    for (let z = 0; z < MAP; z += size)
      for (let x = 0; x < MAP; x += size) {
        yield;
        const m = new T.Mesh(block(fine, curved, MAP, x, z, size), this.ground.material);
        m.receiveShadow = true;
        tiles.push(m);
      }
    return () => {
      // The scenery holds on to the array itself.
      const keep = this.fine;
      this.flatten();
      if (keep) keep.set(fine);
      this.fine = keep ?? fine;
      this.ground.visible = false;
      this.tiles = tiles;
      this.scene.add(...tiles);
    };
  }
  /** The land has its new shape: water and walls follow it. */
  private *landed(): Job {
    const banks = this.banks();
    if (banks !== this.banked) {
      yield* this.streams.dig((x, z) => this.yAt(x, z), this.ways);
      this.banked = banks;
      this.cataracts.build(
        (x, z) => this.yAt(x, z),
        this.streams.soak,
        (i) => S.road[i] > 0 || S.rail[i] > 0 || S.at[i] > 0,
      );
    }
    yield;
    yield* this.terraces.build(S.buildings.values(), this);
    this.penstocks.build((x, z) => this.yAt(x, z));
    if (this.rambles) this.rambles.dirty = true;
  }
  private banked = '';
  /**
   * Everything the streams and the falls are drawn from: their course, and the ground and the ways beside them. A house
   * built at the other end of the region is no reason to dig every bed again.
   */
  private banks(): string {
    // On foot the ground is finer than what is read here.
    if (this.fine) return `${this.frames}`;
    const near = new Uint8Array(N);
    let s = 17;
    const mix = (v: number) => {
        s = (Math.imul(s, 31) + Math.round(v * 500)) | 0;
      },
      mark = (x: number, y: number, r: number) => {
        for (let b = Math.floor(y) - r; b <= Math.ceil(y) + r; b++)
          for (let a = Math.floor(x) - r; a <= Math.ceil(x) + r; a++) if (inMap(a, b)) near[idx(a, b)] = 1;
      };
    for (const p of S.places) {
      for (const v of p.line ?? []) mix(v);
      for (let k = 0; k < (p.line?.length ?? 0); k += 2) mark(p.line![k], p.line![k + 1], 3);
      for (const [l, ...cells] of p.pools ?? []) {
        mix(l);
        for (const i of cells) mark(cx(i), cy(i), 3);
      }
    }
    for (const q of brinks(S.places)) {
      for (const v of [q.x, q.y, q.r, q.way]) mix(v);
      mark(q.x, q.y, 10);
    }
    for (let i = 0; i < N; i++)
      if (near[i]) {
        for (const v of [
          S.h[i],
          S.road[i],
          S.rail[i],
          S.span[i],
          S.over[i],
          +isTrack(S.surf[i]),
          +covered[i],
          +(S.at[i] > 0),
        ])
          mix(v);
        mix(this.corner[cy(i) * M1 + cx(i)]);
      }
    return `${s}`;
  }
  /** Does a stream or a river run here? */
  brook(x: number, z: number) {
    return this.streams.wet(x, z) || this.yAt(x, z) < SEA + 0.01;
  }
  yAt(x: number, z: number, c = this.corner) {
    if (this.fine && c === this.corner) return between(this.fine, MAP, x, z);
    const X = Math.min(MAP - 0.001, Math.max(0, x)),
      Z = Math.min(MAP - 0.001, Math.max(0, z)),
      a = X | 0,
      b = Z | 0,
      u = X - a,
      v = Z - b,
      i = b * M1 + a;
    return (c[i] * (1 - u) + c[i + 1] * u) * (1 - v) + (c[i + M1] * (1 - u) + c[i + M1 + 1] * u) * v;
  }
  yRoad(x: number, z: number) {
    // Beyond the edge, the land is a mirror of the region.
    if (x < 0 || z < 0 || x > MAP || z > MAP) {
      const fold = (v: number) => Math.min(MAP - 0.01, v < 0 ? -v : v > MAP ? 2 * MAP - v : v);
      return Math.max(this.yAt(fold(x), fold(z)), SEA) + 0.03;
    }
    const i = idx(Math.min(MAP - 1, Math.max(0, x | 0)), Math.min(MAP - 1, Math.max(0, z | 0)));
    // Whoever is in a yard stands on its floor, not on the earth under it.
    if (Number.isFinite(this.pads[i])) return this.yBase(cx(i), cy(i), 1) + 0.02;
    return (S.road[i] || S.rail[i] || covered[i] ? this.yAt(x, z, this.deck) : Math.max(this.yAt(x, z), SEA)) + 0.03;
  }
  /** Layer fingerprint: avoids recomputing everything when a message does not concern it. */
  private print(...l: ArrayLike<number>[]) {
    let s = 17;
    for (const a of l) for (let i = 0; i < N; i++) s = (Math.imul(s, 31) + a[i]) | 0;
    return s;
  }
  /** Floor of a building, level with the street its gate opens on. */
  yBase(x: number, y: number, n: number) {
    const own = this.pads[idx(x, y)];
    if (Number.isFinite(own)) return Math.max(own, SEA) + 0.01;
    let m = 0;
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) m = Math.max(m, this.corner[(y + b) * M1 + x + a]);
    // Platforms stand on the sea, not on its bottom.
    return Math.max(m, SEA) + 0.01;
  }

  /** Colours of the ground, a few rows at a time. The picture keeps the old ones until all is ready. */
  private *paintGround(): Job {
    setDug(S.digs, S.dugOn, Math.floor(S.tick / TICKS_PER_DAY));
    const slide = (l: number[][]) =>
        [0, 1, 2].map((c) =>
          along(
            l.map((q) => q[c]),
            this.turn,
          ),
        ),
      tf = slide([
        [118, 124, 88],
        [112, 150, 66],
        [124, 146, 66],
        [122, 138, 72],
      ]);
    uni.turf.value.setRGB(tf[0] / 255, tf[1] / 255, tf[2] / 255, T.SRGBColorSpace);
    uni.turfK.value = along([0.85, 0.65, 0.65, 0.85], this.turn);
    const d = this.easel,
      // Hoarfrost only: the snow itself is laid by the shader.
      snow = along([0.1, 0, 0, 0], this.turn),
      W = MAP * 2;
    const G = slide([
        [138, 142, 108],
        [116, 158, 78],
        [128, 154, 78],
        [132, 146, 80],
      ]),
      summit = snowline(this.turn);
    const cones = S.places.filter((p) => p.k === 'volcano'),
      craters = S.places.filter((p) => p.k === 'crater'),
      shore = new Uint8Array(N);
    for (let i = 0; i < N; i++)
      if (S.h[i] < WATER)
        for (let b = -2; b <= 2; b++)
          for (let a = -2; a <= 2; a++) if (inMap(cx(i) + a, cy(i) + b)) shore[idx(cx(i) + a, cy(i) + b)] = 1; // Sand only lines the water.
    yield;
    // How deep in the woods each cell is: 1 when trees stand all around.
    const wood = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let t = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++)
          if (inMap(cx(i) + a, cy(i) + b)) t += Math.min(2, S.tree[idx(cx(i) + a, cy(i) + b)]) * (a || b ? 1 : 2);
      wood[i] = Math.min(1, t / 13);
    }
    for (let y = 0; y < W; y++) {
      if (y % 4 === 3) yield;
      for (let x = 0; x < W; x++) {
        const i = idx(x >> 1, y >> 1),
          h = S.h[i],
          n = hash(x * 3.1 + y * 517.7) * 8 - 4;
        let r = G[0],
          g = G[1],
          b = G[2];
        if (h < WATER) {
          r = 196 - (WATER - h) * 26;
          g = 184 - (WATER - h) * 18;
          b = 138;
        } else if (h === WATER && shore[i]) {
          r = 224;
          g = 208;
          b = 156;
        } else if (h > 9) {
          // Pastures climb until the slope or the cold bares the rock.
          const X = x >> 1,
            Y = y >> 1,
            steep = Math.max(
              Math.abs(S.h[idx(Math.min(MAP - 1, X + 1), Y)] - S.h[idx(Math.max(0, X - 1), Y)]),
              Math.abs(S.h[idx(X, Math.min(MAP - 1, Y + 1))] - S.h[idx(X, Math.max(0, Y - 1))]),
            ),
            t = Math.min(1, Math.max((steep - 4) / 4, 0)),
            // Short grass of the high pastures, duller and drier with the height.
            dry = Math.min(1, (h - 9) / 12);
          r += (130 - r) * dry;
          g += (147 - g) * dry;
          b += (86 - b) * dry;
          r += (142 - r) * t;
          g += (136 - g) * t;
          b += (126 - b) * t;
        } else {
          r -= (h - 5) * 3;
          g -= (h - 5) * 3;
        }
        // Thin dry soil over the stone of the knolls.
        const stone = h < WATER ? 0 : Math.min(1, this.knollAt((x + 0.5) / 2, (y + 0.5) / 2) * 2.2);
        if (stone > 0) {
          r += (186 - r) * stone * 0.8;
          g += (176 - g) * stone * 0.8;
          b += (142 - b) * stone * 0.8;
        }
        const run = this.alps.piste.has(i);
        if (run && h < 24) {
          // Mown under the snow, and a lighter green all summer long.
          r += (136 - r) * 0.45;
          g += (172 - g) * 0.45;
          b += (92 - b) * 0.45;
        }
        if (run && h > 6 && this.alps.boost(i)) {
          // Snow cannons whiten a run before the rest. Everywhere else the shader lays the snow, by altitude.
          const t = whiteAt(h + n / 5, summit - this.alps.boost(i));
          r += (240 - r) * t;
          g += (244 - g) * t;
          b += (248 - b) * t;
        }
        for (const v of craters) {
          // Glassy black at the bottom, then ash thrown outwards in uneven rays.
          const dx = x / 2 - v.x,
            dy = y / 2 - v.y,
            R = v.r ?? 11,
            q = Math.hypot(dx, dy) / R,
            ray = 1 + Math.sin(Math.atan2(dy, dx) * 9 + v.x) * 0.16 + Math.sin(Math.atan2(dy, dx) * 23) * 0.09;
          if (q > 1.9) continue;
          const k = Math.min(0.94, Math.max(0, (1.75 * ray - q) * 1.15 + n / 40)),
            tone = q < 0.55 ? 0 : Math.min(1, (q - 0.55) * 2);
          r += (52 + 62 * tone - r) * k;
          g += (46 + 56 * tone - g) * k;
          b += (43 + 50 * tone - b) * k;
        }
        if (h > 5)
          for (const v of cones) {
            // Old lava: dark near the crater, hidden by meadows further down.
            const q = 1 - Math.hypot(x / 2 - v.x, y / 2 - v.y) / ((v.r ?? 20) * 0.8);
            if (q <= 0) continue;
            const k = Math.min(0.72, q * 1.3 + n / 30) * (h > 24 ? 0.35 : 1);
            r += (74 - r) * k;
            g += (66 - g) * k;
            b += (64 - b) * k;
          }
        if (S.burn[i]) {
          // Embers first, then black ground that slowly heals.
          const q = S.burn[i] < ASH ? 0.85 : Math.min(0.88, 0.25 + (S.burn[i] - ASH) / 170);
          r += (44 - r) * q;
          g += (39 - g) * q;
          b += (36 - b) * q;
        }
        if (S.fallout[i] > 8) {
          // Sick ground: nothing grows there, and the eye must see it at once.
          const q = Math.min(0.62, S.fallout[i] / 230 + 0.12);
          r += (142 - r) * q;
          g += (146 - g) * q;
          b += (66 - b) * q;
        }
        if (S.scar[i]) {
          const q = (S.scar[i] / 255) * 0.75;
          r += (74 - r) * q;
          g += (64 - g) * q;
          b += (56 - b) * q;
        }
        if (wood[i] > 0.1 && h >= WATER && !S.road[i] && !S.at[i] && !S.zone[i]) {
          // Little light reaches the ground of a wood: red needles under conifers, dead leaves and moss under the others.
          const nd = S.flora[i] === 4 || S.flora[i] === 5,
            // Glades and mossy hollows: large soft patches where the grass holds on.
            open = patch(x / 2, y / 2, 5, 4),
            k = wood[i] ** 1.3 * (0.28 + open * 0.55 + n * 0.02) * (h > 15 ? 0.4 : 1);
          r += ((nd ? 118 : 104) - r) * k;
          g += ((nd ? 104 : 112) - g) * k;
          b += ((nd ? 66 : 62) - b) * k;
        }
        if (S.zone[i] && !S.at[i]) {
          r += (182 - r) * 0.3;
          g += (160 - g) * 0.3;
          b += (118 - b) * 0.3;
        }
        if (h >= WATER && snow) {
          r += (244 - r) * snow;
          g += (248 - g) * snow;
          b += (252 - b) * snow;
        }
        const k = (y * W + x) * 4;
        d[k] = r + n;
        d[k + 1] = g + n;
        d[k + 2] = b + n;
        d[k + 3] = 255;
      }
    }
    // Beaches, undergrowth and rock are decided cell by cell: a soft brush hides the squares.
    yield* soften(d, W);
    yield* soften(d, W);
    (this.gTex.image.data as Uint8Array).set(d);
    this.gTex.needsUpdate = true;
  }
  /** When each long job was last started. */
  private redrawn = new Map<string, number>();
  private *buildRoads(): Job {
    this.sweep();
    setGroom(S.lawn, S.wood, S.tree);
    readRules();
    yield* this.ways.build(S.lines);
    yield;
    this.islands.build((x, z) => this.yRoad(x, z));
    this.halts.geometry.dispose();
    this.halts.geometry = platforms(halts(S.lines), (x, z) => this.yRoad(x, z));
    this.traffic.gate();
    yield;
    this.life.buildWalls();
    this.life.buildLines();
    yield;
    this.alps.dirty = true;
    yield* this.landed();
    if (this.wasUnder) this.life.underground(true);
    yield;
    this.putLamps();
  }
  /** Gates the lamp posts already keep clear of. */
  private gated = 0;
  /** Lamp posts, on the pavement, clear of the gates and garages known so far. */
  private putLamps() {
    this.gated = stands.gates;
    this.traffic.posts(true);
    let lp = 0;
    for (let i = 0; i < N && lp < 9000; i++) {
      const lv = S.road[i];
      // Lamps light streets where people live, and motorways.
      if (!lv || S.h[i] < WATER || !(paved[i] || lv === 3) || isTrack(S.surf[i]) || (cx(i) + cy(i) * 2) % 3) continue;
      const x = cx(i),
        y = cy(i),
        to = (a: number, b: number) => inMap(x + a, y + b) && S.road[idx(x + a, y + b)] > 0,
        // On the outside of a bend, never on the tarmac.
        u = +to(-1, 0) - +to(1, 0),
        w = +to(0, -1) - +to(0, 1),
        // How far from the middle, on the outer side of a corner: its pavement turns with it.
        far = u && w ? 0.15 : 0.4;
      if (u && w && opened(x, y)) continue;
      // Along a straight street it slides a little to leave the garages free.
      const slideX = !u && to(-1, 0) && !(!w && to(0, -1)),
        slideZ = !w && !(!u && to(-1, 0)),
        slide = (s: number) => [0.5 + (u || (slideX ? s : -1)) * far, 0.5 + (w || (slideZ ? s : -1)) * far],
        [a, b] = [-1, 1, -0.4, 0.4].map(slide).find(([a, b]) => !bars(x + a, y + b)) ?? slide(-1),
        h = this.yRoad(x + a, y + b) - 0.012;

      // The head of the lamp leans over the road: its pool is there, not in the middle of the cell.
      this.m4.makeTranslation(x + a + (0.5 - a) * 0.4, this.yRoad(x + 0.5, y + 0.5) + 0.035, y + b + (0.5 - b) * 0.4);
      this.lamps.setMatrixAt(lp, this.m4);
      this.m4.makeRotationY(Math.atan2(b - 0.5, 0.5 - a)).setPosition(x + a, h, y + b);
      this.posts.setMatrixAt(lp++, this.m4);
    }
    this.lamps.count = this.posts.count = lp;
    this.posts.instanceMatrix.needsUpdate = true;
    this.lamps.instanceMatrix.needsUpdate = true;
    this.shopHours = -1;
    this.shock?.hide();
    // Nobody leans a bicycle against a lamp post that was not there before.
    stands.recheck(S.buildings.keys());
  }
  /** Tells the map of lights where the lamps stand, and which shops still light the pavement at this hour. */
  private lightUp(hour: number, rest: 0 | 1 | 2) {
    const l = this.streetlight;
    // A street without power is a dark street.
    const cuts = S.wild.calls.filter((c) => c.k === 'outage');
    l.begin();
    for (let i = 0; i < this.posts.count; i++) {
      this.posts.getMatrixAt(i, this.m4);
      // Knocked down: dark.
      if (!this.m4.elements[5]) continue;
      this.v.set(0.075, HEAD, 0).applyMatrix4(this.m4);
      if (cuts.some((c) => Math.abs(cx(c.at) + 0.5 - this.v.x) + Math.abs(cy(c.at) + 0.5 - this.v.z) < DARK)) continue;
      l.put(this.v.x, this.v.y, this.v.z);
    }
    for (const b of S.buildings.values()) {
      if ((b.type !== 'com' && !venueOf(b.type)) || !b.on || b.st || !isOpen(b, hour, rest)) continue;
      const rot = this.facing(b),
        out = b.n / 2 + 0.05;
      for (let k = 0; k < b.n; k++) {
        const u = k + 0.5 - b.n / 2,
          x = b.x + b.n / 2 + Math.sin(rot) * out + Math.cos(rot) * u,
          z = b.y + b.n / 2 + Math.cos(rot) * out - Math.sin(rot) * u;
        l.put(x, this.yAt(x, z) + 0.2, z, 0.4);
      }
    }
    l.end();
  }
  /** Name of the drawing of a building: whoever has the same one shares it. */
  private modelOf(b: BuildingDTO): string {
    const n0 = b.n,
      // The town hall looks as its mayor likes, and dresses according to the regime.
      v0 =
        b.type === 'hall'
          ? b.look + this.mood(b.city) * 4096
          : b.type === 'proto'
            ? b.look
            : isGreen(b.type)
              ? packGreen(greenLook(S.draft?.id === b.id ? S.draft.look : b.look, b.v)) + (b.v % 6) * 0x20000
              : (b.v % variants(b.type)) + berthing(b);
    return `${b.type}:${b.lv}:${v0}:${n0}:${b.ext}:${b.gen < 2 || b.st === 2 ? 0 : b.gen}:${+onAvenue(b, n0) + (b.rag ? 2 : 0)}${inWorks(b) ? `:${step(b, now())}:${steps(b)}` : ''}`;
  }
  /** Drawings made in advance, a few milliseconds at a time. */
  private drawn = new Map<string, T.BufferGeometry>();
  private sketch(k: string): T.BufferGeometry {
    const had = this.drawn.get(k);
    if (had) {
      this.drawn.delete(k);
      return had;
    }
    const [t, lv, v, size, ext, gen, av, at, all] = k.split(':');
    return all
      ? works(t, +lv, +v, +size, +ext, +gen, +at, +all)
      : model(t, +lv, +v, +size, +ext, +gen, (+av & 1) === 1, +av > 1);
  }
  /** What has to be drawn for the first time before the buildings can be put in place. */
  private unseen(): string[] {
    const l = new Set<string>();
    for (const b of S.buildings.values())
      if (!zoned(b) && !this.razed.has(b.id)) {
        const k = this.modelOf(b);
        if (!this.groups.has(k)) l.add(k);
      }
    return [...l];
  }
  /** A new building takes tens of milliseconds to draw: never within a single picture. */
  private *raiseAll(l: string[]): Job {
    for (const g of this.drawn.values()) g.dispose();
    this.drawn.clear();
    for (const k of l) {
      this.drawn.set(k, this.sketch(k));
      yield;
    }
    this.buildBuildings();
  }
  private buildBuildings() {
    this.plaques.update((b) => this.yBase(b.x, b.y, b.n), facing);
    const by = new Map<string, number[]>();
    let nb = 0;
    this.smokers = [];
    this.embers = null;
    for (const b of S.buildings.values()) {
      if (zoned(b) || this.razed.has(b.id)) continue;
      const k = this.modelOf(b);
      let l = by.get(k);
      if (!l) by.set(k, (l = []));
      l.push(b.id);
    }
    for (const [k, g] of this.groups)
      if (!by.has(k)) {
        g.mesh.count = 0;
        g.ids = [];
        // A step of a building site is hardly ever seen again: a long game would keep thousands of them.
        if (k.split(':')[8]) {
          this.scene.remove(g.mesh);
          g.mesh.geometry.dispose();
          g.mesh.dispose();
          this.groups.delete(k);
        }
      }
    for (const [k, ids] of by) {
      let g = this.groups.get(k);
      const all = k.split(':')[8];
      if (!g || g.mesh.instanceMatrix.count < ids.length) {
        const geo = g?.mesh.geometry ?? this.sketch(k);
        if (g) {
          this.scene.remove(g.mesh);
          g.mesh.dispose();
        }
        const mesh = this.inst(geo, this.bMat, Math.ceil(ids.length * 1.5) + 8);
        mesh.castShadow = true;
        g = { mesh, ids, shown: [] };
        this.groups.set(k, g);
      }
      g.ids = ids;
      g.mesh.count = ids.length;
      if (!g.mesh.geometry.boundingBox) g.mesh.geometry.computeBoundingBox();
      const roof = g.mesh.geometry.boundingBox!.max.y * 0.92;
      const shape = g.mesh.geometry,
        yard = shape.userData.yard as Yard | undefined;
      if (yard?.mouth)
        yard.plan ??= () =>
          surveyed({ geo: shape, from: 0, to: (shape.index ?? shape.attributes.position).count / 3, at: null }, BUMPER);
      for (const id of ids) {
        this.roofs.set(id, roof);
        if (yard) stands.ground(id, yard);
        // Another floor, a wing: the walls are not where they were.
        if (this.kinds.get(id) !== k) {
          this.kinds.set(id, k);
          stands.recheck([id]);
        }
      }
      if (all)
        for (const id of ids)
          this.decks.set(id, turned(g.mesh.geometry.userData.floor, this.facing(S.buildings.get(id)!)));
      ids.forEach((id, i) => {
        const b = S.buildings.get(id)!,
          n = b.n,
          x = b.x + n / 2,
          z = b.y + n / 2,
          y = this.yBase(b.x, b.y, n);
        const rot = this.facing(b);
        this.m4.compose(this.v.set(x, y, z), this.q.setFromAxisAngle(this.up, rot), this.s3.set(1, 1, 1));
        g!.mesh.setMatrixAt(i, this.m4);
        const j = (0.93 + hash(b.id) * 0.1) * (b.hp < 85 ? 0.42 + b.hp / 150 : 1);
        this.c.setRGB(j, j, j);
        if (b.st === 2) this.c.setRGB(0.5 - b.w * 0.0012, 0.52, 0.42 - b.w * 0.001);
        else if (!b.on && b.st !== 1 && b.type !== 'hall') this.c.setRGB(0.62, 0.62, 0.66);
        // Public buildings share their drawing: age only dulls them, more in blue than in red.
        else if (b.age) this.c.setRGB(j * (1 - b.age * 0.05), j * (1 - b.age * 0.06), j * (1 - b.age * 0.085));
        g!.mesh.setColorAt(i, this.c);
        if (b.type === 'wind' && !b.st && nb < 400) this.windmills[nb++] = [x, y + 2, z, rot];
        if (b.on && FLUES[b.type] && this.smokers.length < 200) {
          for (const [a, h, c, r = 0.06] of b.n > 2 ? FLUES[b.type] : [[0.45, 1.35, -0.42] as const])
            this.smokers.push({ at: new T.Vector3(a, h, c).applyAxisAngle(this.up, rot).add(this.v.set(x, y, z)), r });
        }
      });
      g.mesh.instanceMatrix.needsUpdate = true;
      if (g.mesh.instanceColor) g.mesh.instanceColor.needsUpdate = true;
      g.mesh.boundingSphere = null;
      hold(g.mesh);
      g.shown = ids.map((_, i) => i);
    }
    this.framed = '';
    for (const c of this.chunks)
      for (const s of c.smoke) if (this.smokers.length < 230) this.smokers.push({ at: s, r: 0.045 });
    // Badly hit buildings keep smoking until they are repaired.
    this.wounded = [];
    for (const b of S.buildings.values())
      if (b.hp < 45 && !b.st && !b.fire && this.wounded.length < 90)
        this.wounded.push([
          b.x + b.n / 2,
          this.yBase(b.x, b.y, b.n) + (b.n > 1 ? 0.4 : 0.3 * b.lv),
          b.y + b.n / 2,
          b.n,
        ]);
    this.windmills.length = nb;
    this.blade.count = nb;
  }
  /** Material of a building that breaks: seen from inside too. */
  shell() {
    return lit({ side: T.DoubleSide });
  }
  /** Places that smoke because of the damage they took: x, y, z, size. */
  wounded: [number, number, number, number][] = [];
  /** 0: ordinary town hall. 1: garlands of a free city. 2: banners of a hard regime. */
  private mood(city: number) {
    const r = S.cities[city]?.rule ?? RULE_REST;
    return r >= 60 ? 2 : r < 18 ? 1 : 0;
  }
  private moods = '';
  private rounds = '';
  /** Redraws every fire at its present strength: buildings by age of the blaze, woods by heat. */
  private kindleAll() {
    this.hearths = [];
    for (const b of S.buildings.values()) {
      if (!b.fire) continue;
      const n = b.n,
        age = Math.min(1.8, 0.5 + b.fire * 0.22);
      this.kindle(
        b.x + n / 2,
        this.yBase(b.x, b.y, n) + (n > 1 ? 0.2 : 0.25 * b.lv),
        b.y + n / 2,
        n * 0.42,
        (1.2 + b.lv * 0.35) * age,
        3 + n,
      );
    }
    const heat = S.wild.heat;
    for (let k = 0; k < heat.length; k += 2) {
      const i = heat[k],
        x = cx(i) + 0.5,
        z = cy(i) + 0.5;
      this.kindle(
        x,
        this.yAt(x, z),
        z,
        0.42,
        (0.6 + heat[k + 1] * 0.55) * (0.85 + hash(i) * 0.4),
        1 + heat[k + 1] * 0.75,
      );
    }
  }
  /** Adds a small group of flames around a point. */
  private kindle(x: number, y: number, z: number, spread: number, size: number, n: number) {
    for (let j = 0; j < n && this.hearths.length < FIRES; j++) {
      const h = hash(x * 13 + z * 7 + j * 31);
      this.hearths.push([x + (h - 0.5) * spread * 2, y, z + (hash(h * 99) - 0.5) * spread * 2, size * (0.6 + h * 0.6)]);
    }
  }
  /** Facades face the street. */
  facing(b: BuildingDTO) {
    return facing(b, b.n);
  }
  /** Building sites in progress, to celebrate the day they open. */
  private sites = new Set<number>();
  /** Step at which each site was last drawn, and the height its walls have reached. */
  private reached = new Map<number, number>();
  readonly decks = new Map<number, Floor>();
  /** Wear each house was last drawn with, and until when (in seconds) its facade stays behind scaffolding once mended. */
  private aged = new Map<number, number>();
  private mending = new Map<number, number>();
  /** Takes down the scaffolding of finished facades. */
  private unveil(sec: number) {
    for (const [id, end] of this.mending) {
      const k = this.home.get(id);
      if (sec < end && k !== undefined) continue;
      this.mending.delete(id);
      if (k !== undefined) this.stale.add(k);
    }
  }
  /** Sites that have gained a floor since they were drawn. */
  private rise() {
    for (const id of this.sites) {
      const b = S.buildings.get(id);
      if (!b) continue;
      const s = step(b, now()),
        was = this.reached.get(id);
      if (s === was) continue;
      this.reached.set(id, s);
      if (was === undefined) continue;
      if (zoned(b)) this.stale.add(((b.y / CH) | 0) * NC + ((b.x / CH) | 0));
      else this.dirty.b = true;
    }
    for (const id of this.reached.keys())
      if (!this.sites.has(id)) {
        this.reached.delete(id);
        this.decks.delete(id);
      }
  }
  /** Only affected blocks are redrawn. */
  private touch(m: { cells: number[]; rm: number[]; up: BuildingDTO[] }) {
    const mark = (x: number, y: number) => {
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        if (inMap(x + a, y + b)) this.stale.add((((y + b) / CH) | 0) * NC + (((x + a) / CH) | 0));
    };
    for (let i = 0; i < m.cells.length; i += CELL) mark(cx(m.cells[i]), cy(m.cells[i]));
    for (const b of m.up) if (zoned(b)) mark(b.x, b.y);
    for (const b of m.up) {
      if (inWorks(b)) this.sites.add(b.id);
      else if (this.sites.delete(b.id) && !b.st) this.life.built(b);
    }
    for (const b of m.up)
      if (!b.st && !b.age && (this.aged.get(b.id) ?? 0) > 1) this.mending.set(b.id, performance.now() / 1000 + MEND);
    for (const id of m.rm) {
      this.sites.delete(id);
      this.aged.delete(id);
      const k = this.home.get(id);
      if (k !== undefined) this.stale.add(k);
    }
  }
  /** In a village, or in a town that is still one: the houses there are not those of a city. */
  private rustic(b: { x: number; y: number; city: number }) {
    if (inHamlet(S.wild.hamlets, idx(b.x, b.y))) return true;
    if ((S.cities[b.city]?.age ?? 0) > 1) return false;
    // Nor at the foot of a block of flats: the town has come that far.
    for (let y = b.y - CITY; y <= b.y + CITY; y++)
      for (let x = b.x - CITY; x <= b.x + CITY; x++)
        if (inMap(x, y) && (S.buildings.get(S.at[idx(x, y)])?.lv ?? 0) > 1) return false;
    return true;
  }
  /** Which towns are villages, and where the others are: their houses are drawn again when that changes. */
  private countryside = '';
  /** One block of houses, two rows of plots at a time. */
  private *buildChunk(key: number): Job {
    const K = this.chunks[key],
      X = (key % NC) * CH,
      Y = ((key / NC) | 0) * CH,
      k = new Raw();
    const ids: number[] = [],
      from: number[] = [],
      // Height each house was drawn at: the ground may have moved since, until this block is drawn again.
      feet: number[] = [],
      grounds: [number, Yard | null][] = [],
      smoke: T.Vector3[] = [];
    for (let y = Y; y < Math.min(MAP, Y + CH); y++) {
      for (let x = X; x < Math.min(MAP, X + CH); x++) {
        // House by house: a street of them takes longer than a picture lasts.
        if (x > X || y > Y) yield;
        const b = S.buildings.get(S.at[idx(x, y)]);
        if (!b) {
          this.fallow(k, x, y);
          // Not a building: a click there selects nothing, but its triangles must be counted.
          if (k.p.length / 9 > (from.at(-1) ?? 0)) {
            ids.push(0);
            feet.push(0);
            from.push(k.p.length / 9);
          }
          continue;
        }
        if (!zoned(b) || this.razed.has(b.id)) continue;
        const rot = this.facing(b),
          c = Math.round(Math.cos(rot)),
          s = Math.round(Math.sin(rot)),
          h = this.yBase(x, y, 1);
        // Party walls: same city, same scale, same street alignment, level ground.
        const joins = (d: number) => {
            const q = [x + d * c, y - d * s];
            if (!inMap(q[0], q[1])) return false;
            const o = S.buildings.get(S.at[idx(q[0], q[1])]);
            return (
              !!o &&
              b.lv === 2 &&
              o.lv === 2 &&
              o.type !== 'ind' &&
              zoned(o) &&
              b.type !== 'ind' &&
              this.facing(o) === rot &&
              Math.abs(this.yBase(o.x, o.y, 1) - h) < 0.12
            );
          },
          road = (d: number) => {
            const q = [x + d * c, y - d * s];
            return inMap(q[0], q[1]) && S.road[idx(q[0], q[1])] > 0;
          };
        const hurt =
            (b.hp < 100 ? 0.45 + b.hp / 180 : 1) * (b.st === 2 ? 0.7 : 1) * (b.type === 'res' && !b.q ? 0.9 : 1),
          shade = (0.95 + hash(b.id) * 0.08) * hurt;
        k.at(x + 0.5, h, y + 0.5, rot, b.g, shade, !b.on || b.hp < 40);
        const near = {
          left: joins(-1),
          right: joins(1),
          corner: (road(1) ? 1 : road(-1) ? -1 : 0) as -1 | 0 | 1,
          green: S.cities[b.city]?.plu.green ?? 1,
          high: S.h[idx(b.x, b.y)] >= HIGHLAND,
          rustic: this.rustic(b),
        };
        if (inWorks(b)) {
          this.decks.set(b.id, scaffold(k, b, near, step(b, now())));
          // Nobody parks on a building site: the old drive is under the foundations.
          grounds.push([b.id, null]);
          ids.push(b.id);
          feet.push(h);
          from.push(k.p.length / 9);
          continue;
        }
        this.aged.set(b.id, b.age);
        const drawn = k.p.length;
        for (const [a, u, w] of construct(k, b, near))
          if (b.on && b.st !== 2) smoke.push(new T.Vector3(x + 0.5 + a * c + w * s, h + u, y + 0.5 - a * s + w * c));
        grounds.push([b.id, k.yard]);
        if (this.mending.has(b.id)) veil(k, drawn / 3);
        dress(k, b, hash(b.id * 3.3) < (S.cities[b.city]?.ac ?? 0), drawn);
        if (k.yard)
          Object.assign(k.yard, {
            sig: k.p.length - drawn,
            plan: () => {
              const q = this.shape(b.id);
              return (
                q &&
                surveyed(
                  {
                    ...q,
                    at: new T.Matrix4()
                      .makeRotationY(rot)
                      .setPosition(x + 0.5, h, y + 0.5)
                      .invert(),
                  },
                  BUMPER,
                )
              );
            },
          });
        ids.push(b.id);
        feet.push(h);
        from.push(k.p.length / 9);
      }
    }
    yield;
    const shape = ids.length ? k.build() : new T.BufferGeometry();
    if (ids.length) shape.computeBoundingSphere();
    for (const id of K.ids) if (this.home.get(id) === key) this.home.delete(id);
    for (const id of ids) if (id) this.home.set(id, key);
    Object.assign(K, { ids, from, feet, smoke });
    this.dirty.b = true;
    K.mesh.geometry.dispose();
    K.mesh.visible = K.ids.length > 0 && !this.wasUnder;
    K.mesh.geometry = shape;
    // Only now do the walls stand where the picture shows them.
    for (const [id, yard] of grounds) stands.ground(id, yard);
    stands.recheck(ids);
  }
  /** Dresses an empty, level plot inside a town, close to a street. */
  private fallow(k: Raw, x: number, y: number) {
    const i = idx(x, y);
    if (
      !S.owner[i] ||
      S.road[i] ||
      S.rail[i] ||
      covered[i] ||
      taken(S.span[i]) ||
      S.tree[i] ||
      S.wall[i] ||
      S.burn[i] ||
      S.h[i] < WATER
    )
      return;
    if (hash(i * 29 + 3) > 0.72) return;
    let near = 9;
    for (let b = -2; b <= 2; b++)
      for (let a = -2; a <= 2; a++)
        if (inMap(x + a, y + b) && S.road[idx(x + a, y + b)]) near = Math.min(near, Math.abs(a) + Math.abs(b));
    if (near > 2 || this.cleared.has(i)) return;
    const c = [0, 1, M1, M1 + 1].map((q) => this.corner[y * M1 + x + q]);
    if (Math.max(...c) - Math.min(...c) > 0.5) return;
    k.mat = PLAIN;
    k.at(x + 0.5, 0.006, y + 0.5, ((hash(i) * 4) | 0) * (Math.PI / 2), i * 97 + 5);
    const [from, trees] = [k.p.length, k.trees.length];
    vacant(k, this.season === 0);
    // Laid on the ground as it is: whatever stands there follows the slope.
    for (let q = from; q < k.p.length; q += 3) k.p[q + 1] += this.yAt(k.p[q], k.p[q + 2]);
    for (let q = trees; q < k.trees.length; q += 7) k.trees[q + 1] += this.yAt(k.trees[q], k.trees[q + 2]);
  }
  private windmills: [number, number, number, number][] = [];
  private bMat = lit();
  /** Where the k-th tree of a cell stands. */
  trunk(i: number, k: number): [number, number] {
    if (k < 3) return [cx(i) + 0.18 + hash(i + k * 101) * 0.64, cy(i) + 0.18 + hash(i * 3 + k * 77) * 0.64];
    // The crowd of a closed forest fills the corners of the cell, where the first ones never stand.
    const q = (k + i) % 4;
    return [
      cx(i) + (q & 1 ? 0.82 : 0.02) + hash(i + k * 53) * 0.16,
      cy(i) + (q & 2 ? 0.82 : 0.02) + hash(i * 5 + k * 29) * 0.16,
    ];
  }
  /** Trees drawn on a cell. One stage of the simulation is a few trunks; deep in a forest the crowns touch each other. */
  stems(i: number) {
    const t = S.tree[i];
    if (t < 2) return t;
    const x = cx(i),
      y = cy(i);
    let around = 0;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) if ((a || b) && inMap(x + a, y + b) && S.tree[idx(x + a, y + b)] > 1) around++;
    return t + (around > 6 ? 4 : around > 4 ? 2 : around > 2 ? 1 : 0);
  }
  /** Cells lent to a building site, which draws their trees itself. */
  private cleared = new Set<number>();
  private felled: Felled[] = [];
  /** Undergrowth of these cells, by kind. */
  private weeds: Planted[][] = [];
  /** How many times cells were lent or given back: whatever grows there is drawn again. */
  private clearings = 0;
  readonly pilot: Pilot;
  get paint() {
    return this.bMat;
  }
  openSite(soil: Soil, x0: number, z0: number, cells: number[]) {
    this.cleared = new Set(cells);
    this.clearings++;
    this.wild();
    this.felled = [];
    this.weeds = HERBS.map(() => []);
    this.errands.drop('woods');
    finish(this.grow());
    const r = this.scenery;
    return new Site(
      this.scene,
      soil,
      x0,
      z0,
      this.gTex,
      r?.leaf ?? this.leaf,
      r?.shapes ?? this.wood[0],
      this.felled,
      // Tall grass is already the business of the blades.
      this.weeds.flatMap((l, k) => {
        const g = r?.bush(k);
        return g && l.length ? [{ shape: g, tall: k === HAZEL ? 0.3 : 0.15, crown: 0.13, l }] : [];
      }),
      this.pilot.level,
      r?.shade,
    );
  }
  /** Flowers of empty plots are drawn with the houses: those of a site go when it opens, and come back when it closes. */
  private wild() {
    for (const i of this.cleared) this.stale.add(((cy(i) / CH) | 0) * NC + ((cx(i) / CH) | 0));
    this.dirty.b = true;
  }
  /** The player takes the controls of something, or gives them back. */
  hands(on: boolean) {
    this.over.visible = !on;
    this.noon = this.yaw;
    if (!on) this.plain();
    if (!on && this.cleared.size) {
      this.wild();
      this.cleared.clear();
      this.clearings++;
      this.dirty.tree = true;
    }
  }
  /** Height of a building above its base, as it was drawn. */
  private roofs = new Map<number, number>();
  /** Buildings a machine has started on: the pieces are drawn by the site, no longer by the town. */
  readonly razed = new Set<number>();
  /** Takes a building out of the picture of the town, or gives it back. */
  raze(id: number, on = true) {
    if (on === this.razed.has(id)) return;
    const k = this.home.get(id),
      b = S.buildings.get(id);
    if (on) {
      this.razed.add(id);
      this.hide(id);
    } else this.razed.delete(id);
    if (k !== undefined) this.stale.add(k);
    else if (b) this.stale.add(((b.y / CH) | 0) * NC + ((b.x / CH) | 0));
    this.dirty.b = true;
  }
  /** The block of houses is drawn again a little later: until then this one shrinks to nothing. */
  hide(id: number) {
    const q = this.shape(id);
    if (!q || q.at || q.geo.index) return;
    const p = q.geo.getAttribute('position') as T.BufferAttribute;
    (p.array as Float32Array).fill(-90, q.from * 9, q.to * 9);
    p.needsUpdate = true;
  }
  /** Every building the town still draws. */
  private *whole() {
    for (const b of S.buildings.values()) if (!this.razed.has(b.id)) yield b;
  }
  /** A building exactly as it is seen now, frames and balconies included, for whoever is going to break it. */
  carved(id: number): Shape | null {
    const q = this.shape(id);
    return q && lifted(q, this.relief.trim(id));
  }
  /** Street furniture that stands on the ground, for whoever may run into it. */
  get upright(): T.InstancedMesh[] {
    if (!this.hard.length) this.hard = this.scene.children.filter((o) => o.userData.hard) as T.InstancedMesh[];
    return this.hard;
  }
  /** Triangles of a building, as drawn at this moment. */
  shape(id: number): Shape | null {
    const k = this.home.get(id);
    if (k !== undefined) {
      const K = this.chunks[k],
        i = K.ids.indexOf(id);
      return i < 0
        ? null
        : { geo: K.mesh.geometry, from: i ? K.from[i - 1] : 0, to: K.from[i], at: null, y: K.feet[i] };
    }
    for (const g of this.groups.values()) {
      const i = g.ids.indexOf(id);
      if (i < 0) continue;
      const geo = g.mesh.geometry,
        // As it stands, in the picture or not.
        at = new T.Matrix4().fromArray((g.mesh.userData.grove as Grove).matrices, i * 16);
      return { geo, from: 0, to: (geo.index ?? geo.getAttribute('position')).count / 3, at, y: at.elements[13] };
    }
    return null;
  }
  tall(b: BuildingDTO) {
    return this.roofs.get(b.id) ?? 0.3 + b.lv * 0.15;
  }
  *targets(me: number) {
    yield* this.life.field.marks(me);
    const war = S.wars.find((w) => w.a === me || w.b === me);
    if (war) yield* this.life.garrisons.marks(war.a === me ? war.b : war.a);
  }
  /** Direction of the sun while the player is on the ground: a real sky does not turn with the head. */
  private noon = 0;
  scenery: Scenery | null = null;
  /** Dress of the map itself: photographed in ultra, painted otherwise. */
  private plain() {
    this.dress(this.look3 > 1 ? (mobile ? 1 : 2) : 0, true);
  }
  /** Speed of the lives on show: 0 on pause, 1 at the normal speed, more when time runs. */
  beat = 1;
  /** Seconds lived by the people of the map: this clock stops with the game. */
  lived = 0;
  private felt = 0;
  /** Seconds lived since the last picture. */
  private lap = 0;
  private pulse(sec: number) {
    const dt = Math.min(0.1, Math.max(0, sec - this.felt));
    this.felt = sec;
    this.lap = dt * this.beat;
    // At a second for a minute people walk as they do in life. When time runs faster they hurry, up to what still looks human.
    this.beat = S.ms && S.status === 'live' ? Math.min(5, Math.max(1, (10_000 / S.ms) ** 0.6)) : 0;
    this.lived += dt * this.beat;
    uni.stride.value = (uni.stride.value + dt * this.beat * 9.2) % 6283.185;
    advance(S.trips, dt * this.beat);
    roll(S.runs, dt * this.beat);
  }
  /** What the automatic choice rests upon, told to the player: the card found, and the picture it gets. */
  found() {
    const p = measure(mobile),
      best = [0, 1, 1, 2][p.level],
      now = Math.max(0, this.look3);
    return `Trouvé : ${p.name}. Image choisie : ${LOOKS[best]}${now < best ? `, allégée en ${LOOKS[now]} pour rester fluide` : ''}.`;
  }
  /** Follows the choice of the player, or what the graphics card can do. */
  private paintwork() {
    const pick = S.opts.look,
      best = pick >= 0 ? pick : [0, 1, 1, 2][measure(mobile).level];
    // Another choice of the player: whatever had been given up is offered again.
    if (pick !== this.picked) {
      this.picked = pick;
      this.ease.reset();
    }
    // Never below the pixels of the page: a blurred picture is worse than a slow one. A little finer than that even at
    // the lowest level, for screens that Windows enlarges.
    const finest = Math.min(devicePixelRatio, best ? (mobile ? 1.75 : 2) : 1.5);
    this.steps = giveUp(finest, pick < 0 ? best : 0, S.opts.shadows);
    const gone = this.steps.slice(0, this.ease.depth),
      n = best - gone.filter((s) => s === 'look').length,
      ratio = Math.max(Math.min(1, finest), finest - gone.filter((s) => s === 'sharp').length * 0.5);
    this.flat = gone.includes('flat');
    this.lean = n === 0 || gone.includes('lean');
    if (this.r.getPixelRatio() !== ratio) {
      this.r.setPixelRatio(ratio);
      this.resize();
    }
    if (n === this.look3) return;
    this.look3 = n;
    this.people.open(mobile ? Math.min(1, n) : n, n > 1);
    this.life.field.people.ranks.open(mobile ? Math.min(1, n) : n, n > 1);
    this.relief.level = n;
    if (!this.pilot.on) this.plain();
    this.clothe();
  }
  /** Grass, leaves and reflections around the player, as far as the graphics card allows. */
  dress(level: Level, map = false) {
    this.finish.sharp = level > 1;
    uni.vivid.value = level && map ? 1 : 0;
    // The same film whatever the graphics card; plainer lights need less of it.
    uni.film.value = map ? (level ? 1 : 0.7) : 0;
    if (level && map) uni.white.value.set(0.74, 0.88, 1.08);
    else uni.white.value.set(0.88, 0.92, 0.97);
    this.cast.open((map ? [0, 0, mobile ? 8 : 24] : [0, mobile ? 6 : 9, 18, 30])[map ? this.look3 : level] ?? 0);
    swap(this.scene, level > 0);
    // A film for the eye on the ground; on the map, colours keep their name.
    this.r.toneMapping = level && !map ? T.ACESFilmicToneMapping : T.NeutralToneMapping;
    this.r.toneMappingExposure = level ? (map ? 1.12 : 0.95) : 1.22;
    // The margins are shares of the depth seen by the sun. Those of the map follow the zoom.
    this.sun.shadow.normalBias = 0.004;
    this.sun.shadow.bias = -0.00007;
    if (level) void open(level > 2 && !mobile ? 1024 : 512);
    else sky.on.value = 0;
    if (!!level !== !!this.fine) {
      if (level) {
        const g = this.curve(this.corner);
        let r = g.next();
        while (!r.done) r = g.next();
        r.value();
      } else this.flatten();
      // Holes and heaps are measured differently on each of the two grounds.
      if (S.digs.size) {
        this.sig[0] = Number.NaN;
        this.dirty.h = true;
      }
      // Whatever grows follows the ground.
      this.errands.start('woods', this.grow());
      finish(this.landed());
    }
    this.scenery?.dispose();
    this.scenery = level
      ? new Scenery(
          this.scene,
          this.r,
          () => this.trees,
          () => this.season,
          this.fine!,
          this.gTex,
          level,
        )
      : null;
    this.clothe();
  }
  /** Forests and undergrowth: with leaves around the player, simple on the map. */
  private clothe() {
    for (const [l, tree] of [
      [this.trees, true],
      [this.herbs, false],
    ] as const)
      for (const m of l) {
        if ((this.pilot.on || this.lod < 2) && this.scenery?.clothe(m, tree)) continue;
        m.geometry = tree ? this.wood[this.lod][m.userData.kind] : this.sprig(m.userData.herb);
        m.material = this.leaf;
        m.customDepthMaterial = undefined;
      }
    this.thinned = '';
  }
  private thinned = '';
  /**
   * On foot, only the groves around are drawn with their leaves: those further away take the shape they have on the wide
   * map. Without it, a street under trees costs more than the whole town seen from above.
   */
  private thin() {
    const { x, z } = this.pilot.cam.position,
      rich = this.scenery,
      key = `${Math.round(x / 3)},${Math.round(z / 3)}`;
    if (key === this.thinned) return;
    this.thinned = key;
    const beyond = (m: T.InstancedMesh, reach: number) => {
      if (!m.boundingSphere) m.computeBoundingSphere();
      const { center, radius } = m.boundingSphere!;
      return Math.hypot(center.x - x, center.z - z) - radius > reach;
    };
    // Undergrowth that far is thinner than a pixel.
    for (const m of this.herbs) m.userData.lost = beyond(m, (rich?.horizon ?? 9) * 0.8);
    for (const m of this.trees) {
      const far = beyond(m, rich?.horizon ?? 9),
        kind = m.userData.kind,
        mass = this.wood[2][kind];
      m.geometry = rich ? (far ? rich.mass(kind, mass) : rich.crown(kind)) : far ? mass : this.wood[this.lod][kind];
    }
  }
  /** Bodies of the people near the player. */
  get cast() {
    return this.life.field.people.cast;
  }
  get shake() {
    return CALM.matches ? 0 : this.life.shake;
  }
  whereIs(t: Journey) {
    return this.along(t, t.e / (t.L || 1));
  }
  jolt(k: number) {
    this.life.shake = Math.max(this.life.shake, k);
  }
  readonly solids = new Solids(this);
  /** Soldiers on their feet around a point, one by one. */
  men(x: number, z: number): Bulk[] {
    return this.life.field
      .standing(x, z)
      .map((m) => ({ x: m.x, z: m.z, a: m.a, y: this.yRoad(m.x, m.z) - 0.02, ...MAN, unit: -1 }));
  }
  /** Lamp posts, traffic lights and signs that still stand around a point. */
  poles(x: number, z: number, r: number): Pole[] {
    const e = this.posts.instanceMatrix.array,
      l = this.traffic.poles(x, z, r);
    for (let i = 0; i < this.posts.count; i++) {
      const X = e[i * 16 + 12],
        Z = e[i * 16 + 14];
      if (Math.abs(X - x) > r || Math.abs(Z - z) > r || e[i * 16 + 5] < 0.5) continue;
      l.push({
        x: X,
        z: Z,
        fell: (a) => {
          this.m4.compose(
            this.v.set(X, e[i * 16 + 13] + 0.02, Z),
            this.q.setFromEuler(new T.Euler(1.5, a, 0, 'YXZ')),
            this.s3.setScalar(1),
          );
          this.posts.setMatrixAt(i, this.m4);
          this.posts.instanceMatrix.needsUpdate = true;
        },
      });
    }
    return l;
  }
  /** What a squad goes around here, or nothing when it is seen from too far to matter. */
  around(x: number, z: number, id: number) {
    const e = this.cam.position;
    if (Math.abs(e.x - x) + Math.abs(e.z - z) > 16 || e.y > this.yAt(x, z) + 8) return undefined;
    const hulls = this.near({ x, z }, id);
    return (X: number, Z: number) =>
      this.solids.solid(X, Z) ||
      hulls.some((o) => {
        const s = Math.sin(o.a),
          c = Math.cos(o.a),
          u = X - o.x,
          w = Z - o.z;
        return Math.abs(u * c - w * s) < o.wide + 0.02 && Math.abs(u * s + w * c) < o.long + 0.02;
      });
  }
  /** Vehicles around the player, as drawn on the last frame. */
  near(p: { x: number; z: number }, me: number): Bulk[] {
    const l: Bulk[] = [];
    for (let k = 1; k < this.actors.length; k++)
      for (let i = 0; i < this.actors[k].count; i++) {
        if (this.actorIds[k][i] === me) continue;
        const e = this.actors[k].instanceMatrix.array,
          x = e[i * 16 + 12],
          z = e[i * 16 + 14];
        if (Math.abs(x - p.x) + Math.abs(z - p.z) > 0.8) continue;
        const g = this.actors[k].geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        const b = g.boundingBox!,
          big = Math.hypot(e[i * 16 + 4], e[i * 16 + 5], e[i * 16 + 6]);
        l.push({
          x,
          z,
          a: Math.atan2(e[i * 16 + 8], e[i * 16 + 10]),
          long: (b.max.z - b.min.z) * 0.5 * big,
          wide: (b.max.x - b.min.x) * 0.5 * big,
          y: e[i * 16 + 13],
          tall: b.max.y * big,
          who: this.actorIds[k][i],
        });
      }
    for (const [key, r] of this.rides)
      if (Number.parseInt(key, 10) !== me && Math.abs(r.x - p.x) + Math.abs(r.z - p.z) < 0.8)
        l.push({ ...bulkOf(r.s, r.x, r.z), who: Number.parseInt(key, 10) || 0 });
    // Nobody drives through a tank either.
    // Soldiers are counted one by one, see `men`.
    for (const u of S.units.values())
      if (u.i !== me && u.up < 0.3 && UNITS[u.k].skin !== 'foot' && !u.b)
        if (Math.abs(u.X - p.x) + Math.abs(u.Z - p.z) < 0.6)
          l.push({ x: u.X, z: u.Z, a: u.a, y: u.Y, unit: u.i, ...TRACKED });
    return l;
  }
  /** Long jobs under way, done a few milliseconds at a time. */
  private errands = new Errands();
  private lastMs = 0;
  private bench: Bench | null = null;
  /** Flies over the busiest town to find the finest picture that stays smooth here. */
  test() {
    const c = [...S.cities].sort((a, b) => b.pop - a.pop)[0],
      kept = { look: S.opts.look, shadows: S.opts.shadows };
    if (this.bench || !c || this.pilot.on) return;
    S.follow = 0;
    S.panel = '';
    this.keys.clear();
    this.bench = new Bench(
      this,
      { x: c.x + 2, z: c.y + 2 },
      (look, shadows) => {
        Object.assign(S.opts, { look, shadows });
        // Whatever was given up on the way is put back: each quality is tried at its best.
        this.ease.reset();
        this.look3 = -1;
      },
      (done, text) => {
        S.bench = { done, text, verdict: null };
        if (this.frames % 8 === 0) notify();
      },
      (v) => {
        this.bench = null;
        Object.assign(S.opts, v ? { look: v.look, shadows: v.shadows } : kept);
        this.look3 = -1;
        S.bench = v ? { done: 1, text: '', verdict: v } : null;
        saveOpts();
      },
      measure(mobile).level > 0,
    );
    S.bench = { done: 0, text: 'Préparation', verdict: null };
    notify();
  }
  cancelTest() {
    this.bench?.stop(null);
  }
  private easel = new Uint8Array(MAP * MAP * 16);
  /** The game has just opened, or changed region: nothing is worth waiting for. */
  private urgent = true;
  /** Sectors of forest and undergrowth: each has its own print, and is only planted again when something changed in it. */
  private sectors = Array.from({ length: SECTORS * SECTORS }, () => ({
    sig: Number.NaN,
    trees: [] as T.InstancedMesh[],
    herbs: [] as T.InstancedMesh[],
  }));
  /** Shape of a small plant at this season. */
  private sprig(k: number) {
    const { make, naked } = HERBS[k],
      bare = naked && this.season === 0,
      at = bare ? k + HERBS.length : k;
    let g = this.sprigs.get(at);
    if (!g) this.sprigs.set(at, (g = bare ? naked() : make()));
    return g;
  }
  private forest() {
    this.trees = this.sectors.flatMap((q) => q.trees);
    this.herbs = this.sectors.flatMap((q) => q.herbs);
  }
  /** Everything the plants of a sector depend on. The cells around it count: they make its shores and edges. */
  private sectorPrint(X: number, Y: number) {
    let s =
      phase(this.turn) * 7 +
      this.wasSnow * 3 +
      this.clearings * 1009 +
      (this.fine ? 499 : 0) +
      S.cities.reduce((n, c) => n * 2 + +GARDENS[c.greens.level].beds, 0) * 7919;
    const add = (v: number) => {
      s = (Math.imul(s, 31) + v) | 0;
    };
    for (let y = Math.max(0, Y - 1); y < Math.min(MAP, Y + SECTOR + 1); y++)
      for (let x = Math.max(0, X - 1); x < Math.min(MAP, X + SECTOR + 1); x++) {
        const i = idx(x, y);
        add(S.tree[i] + S.flora[i] * 5 + (S.burn[i] ? (S.burn[i] < ASH ? 90 : 60) : 0));
        add(
          (S.road[i] || S.rail[i] || S.at[i] || covered[i] || taken(S.span[i]) ? 1 : 0) +
            (S.zone[i] || S.wall[i] ? 2 : 0) +
            (S.owner[i] ? 4 : 0) +
            S.h[i] * 8,
        );
        add((S.wood[i] >> 6) + (S.lawn[i] >= UNMOWN ? 4 : S.lawn[i] ? 8 : 0));
        add(Math.round(this.corner[y * M1 + x] * 200) + (S.digs.has(i) ? 4096 : 0));
      }
    return s;
  }
  /** Plants again whatever changed, one sector at a time. */
  private *grow(): Job {
    for (let k = 0; k < this.sectors.length; k++) {
      const X = (k % SECTORS) * SECTOR,
        Y = ((k / SECTORS) | 0) * SECTOR,
        q = this.sectors[k],
        s = this.sectorPrint(X, Y);
      if (k % 16 === 15) yield;
      if (s === q.sig) continue;
      yield* this.sow(q, X, Y);
      // Only once it is planted: a job started over in between comes back to it.
      q.sig = s;
      this.forest();
      this.scenery?.stale();
      this.clothe();
      this.framed = '';
      yield;
    }
  }
  /**
   * One tree of a cell, of age `t` (1 to 3): leaves its place in `m4` and its colour in `c`, returns the shape of its
   * crown.
   */
  oneTree(i: number, k: number, t: number, burnt = false, snow = this.wasSnow / 9, frost = 0): number {
    const look = WOODS[S.flora[i]] ?? WOODS[0];
    const h = hash(i * 7 + k * 31),
      [a, b] = this.trunk(i, k),
      // A few neighbours of another species: no wood is ever pure.
      w = hash(i * 17 + k * 5) < 0.12 ? WOODS[STRAYS[(h * STRAYS.length) | 0]] : look,
      // Each tree has its own calendar: a wood never turns in one night.
      own = turning(this.turn, hash(i * 23 + k * 11)),
      sees = own.k > 0.5 ? own.next : own.season,
      kind = burnt || (w.fall && sees === 0) ? (w.shape === 4 ? 4 : BARE) : w.shape,
      sc = (0.6 + hash(i * 13 + k) * 0.55) * (0.62 + t * 0.2) * w.size;
    this.m4.compose(
      this.v.set(a, this.yAt(a, b) - 0.02, b),
      this.q.setFromAxisAngle(this.up, h * 6),
      this.s3.set(sc * w.wide, sc * w.tall, sc * w.wide),
    );
    if (burnt) this.c.set('#2b2623');
    else {
      const pick = hash(i + k * 3),
        of = (q: number) => {
          const l = w.leaf[q] ?? w.leaf[2];
          return l[(pick * l.length) | 0];
        };
      // Bare wood has the colour of bark: leaves never fade into it, they fall.
      if (w.fall && (own.season === 0 || own.next === 0)) this.c.set(of(sees));
      else this.c.set(of(own.season)).lerp(this.hue.set(of(own.next)), own.k);
      this.c.multiplyScalar(0.92 + hash(i * 2 + k) * 0.18);
    }
    if (kind !== BARE && (snow > 0.3 || frost > 0.2))
      this.c.lerp(FROSTED, Math.max(snow * 0.4, frost * (w.shape === 3 ? 0.52 : 0.2)));
    return kind;
  }
  /** What `oneTree` just worked out. */
  get lastTree() {
    return this.m4;
  }
  get lastTint() {
    return this.c;
  }
  /** Geometry of such a tree and the matter of its leaves, for one that is about to fall. */
  timber(kind: number): [T.BufferGeometry, T.Material] {
    return [this.wood[this.lod][kind], this.leaf];
  }
  private *sow(q: { trees: T.InstancedMesh[]; herbs: T.InstancedMesh[] }, X: number, Y: number): Job {
    const put: Planted[][] = Array.from({ length: SHAPES }, () => []),
      herb: Planted[][] = HERBS.map(() => []),
      snow = this.wasSnow / 9,
      line = snowline(this.turn),
      felled: typeof this.felled = [];
    for (let y = Y; y < Math.min(MAP, Y + SECTOR); y++) {
      if (y > Y) yield;
      for (let x = X; x < Math.min(MAP, X + SECTOR); x++) {
        const i = idx(x, y),
          t = S.tree[i];
        if (S.road[i] || S.rail[i] || S.at[i] || covered[i] || taken(S.span[i]) || this.alps.piste.has(i)) continue;
        const burnt = S.burn[i] > 0,
          hidden = this.cleared.has(i),
          // Up there it lies much longer than in the valley.
          frost = whiteAt(S.h[i], line);
        this.plant(i, hidden ? this.weeds : herb, 0, Math.max(snow, frost), burnt);
        if (!t) continue;
        for (let k = 0, all = this.stems(i); k < all; k++) {
          const root = this.trunk(i, k);
          if (this.streams.wet(...root) || this.rambles.on(...root)) continue;
          const kind = this.oneTree(i, k, t, burnt, snow, frost);
          const o = { m: this.m4.clone(), c: this.c.clone() };
          if (hidden) felled.push({ kind, ...o, cell: i });
          else put[kind].push(o);
        }
      }
    }
    yield;
    this.felled.push(...felled);
    for (const m of [...q.trees, ...q.herbs]) {
      this.scene.remove(m);
      m.dispose();
    }
    q.trees = [];
    q.herbs = [];
    put.forEach((l, kind) => {
      if (!l.length) return;
      const m = grove(this.wood[this.lod][kind], this.leaf, l);
      m.userData.kind = kind;
      m.castShadow = m.receiveShadow = true;
      m.visible = !this.wasUnder;
      this.scene.add(m);
      q.trees.push(m);
    });
    herb.forEach((l, k) => {
      if (!l.length) return;
      const m = grove(this.sprig(k), this.leaf, l);
      m.userData.herb = k;
      m.userData.far = HERBS[k].far * (mobile ? 0.7 : 1);
      m.castShadow = HERBS[k].shadow && !mobile;
      m.receiveShadow = true;
      m.visible = false;
      this.scene.add(m);
      q.herbs.push(m);
    });
  }
  /** What the picture shows, and for which camera the plants were last sorted. */
  private sight = new Sight();
  private framed = '';
  /** Keeps only the plants in sight. Far away nearly everything is: nothing is sorted then. */
  private frameGroves(hand: boolean) {
    const near = !hand && this.zoom < HIGH,
      // The wider the picture, the further the camera goes before plants are sorted again: `aim` leaves the margin for it.
      pace = Math.max(1, this.zoom / 24),
      key = near
        ? [
            this.target.x / pace,
            this.target.z / pace,
            this.lift,
            this.yaw * 12,
            this.tilt * 12,
            Math.log(this.zoom) * 12,
            innerWidth / innerHeight,
          ]
            .map(Math.round)
            .join() + this.scenery?.sown
        : `all${this.zoom > HIGH}`;
    // Vehicles and walkers are sorted at each picture, plants when the camera has moved by a cell.
    this.sight.walk(hand ? this.pilot.cam : null, hand ? [30, 45, 80, 140][this.scenery?.level ?? 0] : 0);
    if (hand) this.sight.on = false;
    else this.sight.aim(this.cam, 3 + this.zoom * 0.08);
    if (key === this.framed) return;
    this.framed = key;
    if (this.scenery) for (const m of this.scenery.near) cull(m, this.sight);
    const was = this.sight.on;
    if (!near) this.sight.on = false;
    for (const l of [this.trees, this.herbs])
      for (const m of l)
        if (m.userData.far === undefined || this.zoom < m.userData.far || !near)
          cull(m, this.sight, l === this.trees && !hand && this.zoom > HIGH);
    for (const g of this.groups.values()) if (g.ids.length) g.shown = sift(g.mesh, this.sight);
    this.sight.on = was;
  }
  /** Colours of the meadow this cell belongs to, if any. One eleven-cell square in four holds one. */
  private meadow(i: number, x: number, y: number) {
    const own = turning(this.turn, hash(i * 3 + 1)),
      sees = own.k > 0.5 ? own.next : own.season;
    if ((sees !== 1 && sees !== 2) || S.h[i] > 8) return null;
    const X = (x / 11) | 0,
      Y = (y / 11) | 0,
      s = hash(X * 131 + Y * 17 + 5);
    if (s > 0.26) return null;
    const d = Math.hypot(x - X * 11 - 3 - hash(s * 91) * 5, (y - Y * 11 - 3 - hash(s * 57) * 5) * 1.3);
    return d < 2.2 + hash(s * 33) * 2.4 + hash(i) * 0.9 ? MEADOW[(hash(s * 71) * MEADOW.length) | 0] : null;
  }
  /** What foresters and gardeners leave on a cell: stumps and piles of logs, grass gone wild, flower beds. */
  private tended(i: number, x: number, y: number, to: { m: T.Matrix4; c: T.Color }[][], sector: number, snow: number) {
    const put = (k: number, a: number, b: number, turn: number, size: number, tint: string[] | null) => {
      if (!tint) return;
      this.m4.compose(
        this.v.set(a, this.yAt(a, b), b),
        this.q.setFromAxisAngle(this.up, turn),
        this.s3.setScalar(HERBS[k].size * size),
      );
      this.c.set(tint[(hash(i * 3 + a * 91) * tint.length) | 0]);
      if (snow > 0.3) this.c.lerp(WHITE, snow * 0.6);
      to[sector + k].push({ m: this.m4.clone(), c: this.c.clone() });
    };
    const age = S.wood[i] >> 6;
    if (age && S.tree[i] < 3)
      for (let k = S.tree[i]; k < 4; k++) {
        const [a, b] = this.trunk(i, k),
          // A cut greys within two seasons.
          pale = herbTint(STUMP, 0);
        put(
          STUMP,
          a,
          b,
          hash(i + k) * 6,
          0.8 + hash(i * 3 + k) * 0.5,
          age > 2 ? pale : ['#b29d7c', '#a08c6e', '#94836a'],
        );
      }
    if (age === 3 && hash(i * 11 + 5) < 0.3) put(STACK, x + 0.5, y + 0.5, hash(i * 7) * 6, 1, herbTint(STACK, 0));
    if (!S.lawn[i]) return;
    const own = turning(this.turn, hash(i * 41)),
      season = own.k > 0.5 ? own.next : own.season;
    if (S.lawn[i] >= UNMOWN)
      for (let k = 0; k < 7; k++) {
        const a = x + 0.06 + hash(i * 5 + k * 13) * 0.88,
          b = y + 0.06 + hash(i * 9 + k * 17) * 0.88;
        put(HAY, a, b, hash(i + k * 3) * 6, 0.8 + hash(i * 2 + k) * 0.6, herbTint(HAY, season));
        if (k < 3 && hash(i * 7 + k) < 0.6)
          put(BLOOM, b - y + x, a - x + y, hash(i + k) * 6, 0.9, herbTint(BLOOM, season));
      }
    else if (GARDENS[S.cities[S.owner[i] - 1]?.greens.level ?? 0].beds && hash(i * 19 + 3) < 0.22)
      put(BED, x + 0.5, y + 0.5, ((hash(i) * 4) | 0) * 1.57, 1, herbTint(BED, season));
  }
  /** The ground as `workAt` reads it: where low walls and sandbags stand. */
  get land(): Ground {
    const { at, road, rail, wall, tree, owner } = S;
    return { at, road, rail, wall, tree, owner, wet: (i) => this.yAt(cx(i) + 0.5, cy(i) + 0.5) < SEA };
  }
  /** How bare the rock is at a point: 1 in the heart of a knoll, 0 away from any. Its outline is never a circle. */
  private knollAt(x: number, y: number) {
    let v = 0;
    for (const p of S.places)
      if (p.k === 'rock' && Math.abs(p.x + 0.5 - x) < 6 && Math.abs(p.y + 0.5 - y) < 6)
        v = Math.max(v, 1 - Math.hypot(p.x + 0.5 - x, p.y + 0.5 - y) / (p.r! * (0.72 + patch(x, y, 1.7, 9) * 0.6)));
    return v;
  }
  /** What the waves broke off a cliff: blocks at its foot, half under water, and whole needles left standing in front. */
  private fallen(i: number, to: { m: T.Matrix4; c: T.Color }[][], sector: number, snow: number) {
    const x = cx(i),
      y = cy(i),
      h = S.h[i];
    if (h > WATER + 4 || S.wall[i] || S.zone[i]) return;
    let wet = h < WATER ? 1 : 0,
      open = 0,
      wall = 0,
      a = 0,
      b = 0;
    for (const [p, q] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (!inMap(x + p, y + q)) return;
      const n = idx(x + p, y + q);
      if (S.at[n] || S.road[n]) return;
      if (S.h[n] < WATER) wet = 1;
      if (S.h[n] <= WATER) open++;
      if (S.h[n] >= Math.max(h, WATER) + 3) {
        wall++;
        a += p;
        b += q;
      }
    }
    if (!wet) return;
    const put = (k: number, u: number, v: number, wide: number, tall: number, sunk: number) => {
      // At the foot of the wall, never hanging on its face.
      if (wall && this.yAt(u, v) > SEA + 0.3) return;
      this.m4.compose(
        this.v.set(u, Math.max(this.yAt(u, v), SEA - 0.05) - sunk, v),
        this.q.setFromAxisAngle(this.up, hash(i * 7 + u * 31) * 6.3),
        this.s3.set(wide, tall, wide),
      );
      const t = HERBS[k].tint[0];
      // Wet stone is darker than the dry rock of the hills.
      this.c
        .set(t[(hash(i + k + u) * t.length) | 0])
        .lerp(this.hue.set('#a79c92'), 0.6)
        .multiplyScalar(0.8 + hash(i * 3 + v) * 0.16);
      if (snow > 0.3) this.c.lerp(WHITE, snow * 0.4);
      to[sector + k].push({ m: this.m4.clone(), c: this.c.clone() });
    };
    if (h > WATER && open === 4) {
      // A needle and the lower one that leans on it.
      const s = 1.15 + hash(i * 13) * 0.5;
      put(CRAG, x + 0.5, y + 0.5, s, s * (1.35 + hash(i * 17) * 0.9), 0.05);
      put(CRAG, x + 0.18 + hash(i * 19) * 0.6, y + 0.8, s * 0.6, s * 0.8, 0.05);
      return;
    }
    if (!wall || hash(i * 5 + 1) < 0.25) return;
    // Against the wall, thinning out towards the open water.
    for (let k = 0, n = 2 + ((hash(i * 11) * 4) | 0); k < n; k++) {
      const off = 0.42 - hash(i * 3 + k * 7) ** 1.6 * 0.75,
        side = (hash(i * 9 + k * 13) - 0.5) * 0.95,
        u = x + 0.5 + Math.sign(a) * off + (a ? 0 : side) + (a && b ? side * 0.4 : 0),
        v = y + 0.5 + Math.sign(b) * off + (b ? (a ? -side * 0.4 : 0) : side);
      if (k) put(RUBBLE, u, v, 0.3 + hash(i + k * 23) * 0.3, 0.3 + hash(i + k * 29) * 0.3, 0.02);
      else put(CRAG, u, v, 0.4 + hash(i * 23) * 0.35, 0.45 + hash(i * 29) * 0.5, 0.05);
    }
  }
  /** Undergrowth of one cell nobody has built on. */
  private plant(i: number, to: { m: T.Matrix4; c: T.Color }[][], sector: number, snow: number, burnt: boolean) {
    this.fallen(i, to, sector, snow);
    if (S.h[i] < WATER || S.zone[i] || S.wall[i]) return;
    const x = cx(i),
      y = cy(i);
    this.tended(i, x, y, to, sector, snow);
    let shore = false,
      edge = false;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (!inMap(x + a, y + b)) continue;
      const q = idx(x + a, y + b);
      if (S.h[i] <= WATER + 1 && S.h[q] < WATER) shore = true;
      if (S.tree[q]) edge = true;
    }
    let n = i * 23 + 7;
    const low = workAt(this.land, i),
      draw = () => hash((n += 17)),
      // Poppies, lavender, rape: whole meadows bloom in spring and summer.
      bloom = !S.tree[i] && !shore && !burnt && !snow ? this.meadow(i, x, y) : null,
      l = undergrowth(
        x,
        y,
        {
          height: S.h[i],
          knoll: this.knollAt(x + 0.5, y + 0.5),
          trees: S.tree[i],
          edge,
          shore,
          meadow: !!bloom,
          burnt,
          town: S.owner[i] > 0,
        },
        draw,
      );
    for (const k of l) {
      const own = turning(this.turn, hash(i * 41 + k * 13)),
        tint = k === BLOOM && bloom ? bloom : herbTint(k, own.k > 0.5 ? own.next : own.season);
      if (!tint) continue;
      let a = x + 0.04 + draw() * 0.92,
        b = y + 0.04 + draw() * 0.92;
      if (k === CATTAIL) {
        // Reeds have their feet in the water, or just out of it.
        const off = (p: number, q: number) => Math.abs(this.yAt(p, q) - SEA + 0.02);
        for (let t = 0; t < 6 && off(a, b) > 0.05; t++) {
          const p = x - 0.3 + draw() * 1.6,
            q = y - 0.3 + draw() * 1.6;
          if (p > 0 && q > 0 && p < MAP && q < MAP && off(p, q) < off(a, b)) [a, b] = [p, q];
        }
        if (off(a, b) > 0.1) continue;
      } else if (this.streams.wet(a, b) || this.rambles.on(a, b)) continue;
      // No hazel grows through a wall of stones or a heap of sandbags.
      if (k !== TUFT && k !== BLOOM && low && gapTo(low, a, b) < 0.13) continue;
      this.m4.compose(
        this.v.set(a, this.yAt(a, b) - 0.01, b),
        this.q.setFromAxisAngle(this.up, draw() * 6.3),
        this.s3.setScalar(HERBS[k].size * (0.72 + draw() * 0.65)),
      );
      this.c.set(tint[(draw() * tint.length) | 0]).multiplyScalar(0.92 + draw() * 0.16);
      if (snow > 0.3) this.c.lerp(WHITE, snow * 0.45);
      to[sector + k].push({ m: this.m4.clone(), c: this.c.clone() });
    }
  }
  /** Overlay: zones, territories, heat maps and tool preview. */
  private paintOver() {
    const d = this.oTex.image.data as Uint8Array,
      t = S.tool,
      xray = S.layerId === 'underground',
      god = isGod(),
      me = S.me && S.me.city >= 0 ? S.me.city + 1 : -1,
      L = S.layer,
      terr = S.layerId === 'territory',
      towns = t?.k === 'quarterPaint' || S.tint === 'quarters';
    d.fill(0);
    const fit = this.advice(t),
      mined = S.layerId === 'veins' || t?.k === 'survey' || (t?.k === 'build' && EXTRACTS.includes(t.type as BType));
    const set = (i: number, r: number, g: number, b: number, a: number) => {
        d[i * 4] = r;
        d[i * 4 + 1] = g;
        d[i * 4 + 2] = b;
        d[i * 4 + 3] = a;
      },
      Z = ZONE_TINT,
      TC = [
        [255, 201, 51],
        [226, 88, 72],
        [72, 170, 150],
        [150, 100, 200],
      ];
    for (let i = 0; i < N; i++) {
      if (xray) {
        // Streets and buildings show as a faint plan, those without a service stand out in red.
        const b = S.at[i] ? S.buildings.get(S.at[i]) : null;
        if (b) b.on ? set(i, 235, 240, 245, 120) : set(i, 226, 60, 50, 170);
        else if (S.road[i]) set(i, 190, 200, 210, 70);
        continue;
      }
      if (L && isFlow(S.layerId)) {
        const c = SUPPLY_TINT[L[i]];
        if (c) set(i, ...c);
        else if (S.at[i]) set(i, 235, 240, 245, 60);
        continue;
      }
      if (L && isReach(S.layerId)) {
        // One hue, stronger near the station; homes out of reach stand out in red.
        const v = Math.min(1, L[i] / 160),
          b = S.at[i] ? S.buildings.get(S.at[i]) : null,
          k = b ? fare(b, S.layerId, L) : '';
        if (k === 'lacks') set(i, 216, 52, 43, 200);
        else if (v > 0.03) set(i, ...shade(S.layerId, v));
        continue;
      }
      if (L && S.layerId) {
        const v = Math.min(1, L[i] / 160);
        if (v > 0.03 && TINTS[S.layerId] && (S.layerId !== 'traffic' || S.road[i])) set(i, ...shade(S.layerId, v));
        continue;
      }
      if (S.layerId === 'veins') set(i, 20, 30, 50, S.h[i] < WATER ? 70 : 105);
      if (terr && S.owner[i]) {
        const c = TC[(S.owner[i] - 1) % 4];
        set(i, c[0], c[1], c[2], 105);
      }
      if (t?.k === 'forest' && S.owner[i] === me) {
        const plan = S.wood[i] & 3,
          tint = PLAN_TINT[plan];
        if (plan) set(i, tint[0], tint[1], tint[2], S.tree[i] ? 150 : 90);
        continue;
      }
      if (towns && S.quarter[i] && S.owner[i]) {
        const c = HUES[(S.quarter[i] - 1) % HUES.length],
          // A darker edge draws the border.
          edge = [1, -1, MAP, -MAP].some((d) => S.quarter[i + d] !== S.quarter[i] || S.owner[i + d] !== S.owner[i]);
        set(i, c[0], c[1], c[2], edge ? 215 : 105);
        continue;
      }
      // Zoned land wears its colour, solid while a zone waits for builders, light once it is built on.
      if (S.zone[i] && (t?.k === 'zone' || (!S.at[i] && (t || S.owner[i] === me)))) {
        const c = Z[S.zone[i]];
        // While zoning, the stronger the colour, the higher one may build.
        set(i, c[0], c[1], c[2], t?.k === 'zone' ? (S.at[i] ? 80 : 150) + Math.min(75, S.tall[i] * 4) : t ? 130 : 26);
        continue;
      }
      if (fit?.[i] === 2) {
        // Land that may be zoned is white: a colour here would read as something already decided.
        if (t!.k === 'zone') set(i, 255, 255, 255, 80);
        else set(i, 96, 214, 130, 105);
        continue;
      }
      if (t && !god && S.owner[i] !== me) set(i, 20, 30, 50, S.owner[i] ? 130 : 70);
    }
    if (t?.k === 'route') this.drawRoute(set);
    else if (S.tint === 'routes')
      for (const c of S.cities)
        for (const r of c.routes) {
          const l = S.lines.find((q) => q.route === r.id),
            h = LINE_HUES[r.hue % LINE_HUES.length];
          if (l) for (const i of cellsOf(l.p)) set(i, h[0], h[1], h[2], l.on ? 235 : 120);
          for (const i of r.stops) set(i, 255, 255, 255, 250);
        }
    if (t) for (const i of myCity()?.mine?.mines ?? []) set(i, 226, 60, 50, 230);
    const at = this.pinned >= 0 ? this.pinned : this.hover;
    let tip: Tip | null = null,
      earth: Map<number, number> | null = null,
      digs: View['digs'] = null,
      study: Study | null = null;
    if (mined) {
      for (const v of myCity()?.mine?.industry.veins ?? []) {
        const h = parseInt(VEINS[v.k].hue.slice(1), 16);
        for (let y = Math.floor(v.y - v.r); y <= v.y + v.r; y++)
          for (let x = Math.floor(v.x - v.r); x <= v.x + v.r; x++) {
            const D = Math.hypot(x - v.x, y - v.y);
            if (D > v.r || !inMap(x, y)) continue;
            // White edge: a dark vein on dark ground would not show.
            if (D > v.r - 1) set(idx(x, y), 255, 255, 255, 210);
            else set(idx(x, y), h >> 16, (h >> 8) & 255, h & 255, v.part > 0 ? 225 : 90);
            if (idx(x, y) === at)
              tip = { at, n: 1, text: `${VEINS[v.k].name}, ${v.part} % restant`, bad: false, ask: false };
          }
      }
    }
    const found = tip;
    if (t?.k === 'build' && at >= 0) {
      const type = t.type as BType,
        spot = this.pinned >= 0 ? at : anchor(type, at),
        v = verdict(type, cx(spot), cy(spot)),
        l = plot(cx(spot), cy(spot), BUILDINGS[type].size),
        R = BUILDINGS[type].radius;
      if (R) {
        const X = cx(spot) + BUILDINGS[type].size / 2,
          Y = cy(spot) + BUILDINGS[type].size / 2;
        for (let y = -R; y <= R; y++)
          for (let x = -R; x <= R; x++) {
            const D = Math.hypot(x, y),
              a = Math.floor(X + x),
              b = Math.floor(Y + y);
            if (D > R || !inMap(a, b)) continue;
            const i = idx(a, b);
            set(i, 90, 190, 240, D > R - 1 ? 200 : S.at[i] ? 120 : 55);
          }
      }
      // Orange, stronger near the site: where residents will complain.
      const ill = bother(type, spot);
      for (const [i, k] of ill.cells) set(i, 236, 112, 44, 40 + k * 150);
      for (const i of l)
        if (v.why && (v.bad.has(i) || !v.bad.size)) set(i, 226, 60, 50, 210);
        else if (v.why) set(i, 240, 170, 60, 190);
        else set(i, 96, 224, 140, 215);
      const access = v.why ? [] : lane(type, cx(spot), cy(spot));
      for (const i of access) set(i, 120, 132, 146, 230);
      this.estimate(0);
      this.haunt(type, spot, v);
      const reach = v.why || !R ? 0 : within(type, spot).length,
        lots = god || type === 'rig' ? 0 : l.filter((i) => !S.owner[i]).length;
      tip = {
        at: spot,
        n: BUILDINGS[type].size,
        text:
          v.why ||
          [
            lots && `Terrain acheté au passage, ${lots * COST.annex} €`,
            access.length && `Rue prolongée devant l’entrée, ${access.length * COST.street} €`,
            gives(type, spot),
            reach && `${reach} bâtiment${reach > 1 ? 's' : ''} à portée`,
            ill.homes &&
              `${ill.homes} logement${ill.homes > 1 ? 's' : ''} gêné${ill.homes > 1 ? 's' : ''} : ${NUISANCE[type]!.how}`,
          ]
            .filter(Boolean)
            .join('. '),
        bad: !!v.why,
        ask: this.pinned >= 0 && !v.why,
      };
    } else {
      this.haunt('', 0, null);
      if (t?.k === 'survey' && at >= 0) {
        const R = SURVEY.reach;
        for (let y = -R; y <= R; y++)
          for (let x = -R; x <= R; x++) {
            const D = Math.hypot(x, y),
              [a, b] = [cx(at) + x, cy(at) + y];
            if (D <= R && inMap(a, b)) set(idx(a, b), 255, 201, 51, D > R - 1 ? 230 : 60);
          }
        tip = found ?? { at, n: 1, text: `Prospecter ici, ${SURVEY.cost} €`, bad: false, ask: false };
      } else if (t?.k === 'hamlet' && at >= 0) {
        // The village as it would stand: street, chapel and fountain, shop, homes.
        const q = hamletAt(this.wilds(me), cx(at), cy(at)),
          bad = !!q.why,
          put = (l: number[], r: number, g: number, b: number) => {
            for (const i of l)
              if (bad) set(i, 226, 60, 50, 170);
              else set(i, r, g, b, 225);
          };
        put(q.street, 255, 201, 51);
        put(q.homes, 120, 235, 150);
        put([q.chapel, q.fountain], 150, 150, 255);
        put([q.shop], 92, 190, 242);
        tip = {
          at,
          n: 1,
          text:
            q.why ||
            `Village de ${q.homes.length} maisons, ${HAMLET.cost.toLocaleString('fr-FR')} € et la route qui y mène`,
          bad,
          ask: false,
        };
      } else if (t?.k === 'brush' && at >= 0) {
        const s = this.stroked(t.mode, this.drag ? idx(this.drag.x, this.drag.y) : at, at),
          can = (i: number) => !S.at[i] && (god || S.owner[i] === me);
        earth = sculpt(S.h, can, s);
        const { up, down } = balance(S.h, earth),
          big = oversize(s),
          price = god ? 0 : Math.round(earthBill(myCity()?.mine?.soil ?? 0, up, down).cost);
        for (const i of this.cells(t, at, at)) set(i, 255, 255, 255, can(i) ? 90 : 0);
        for (const [i, h] of earth)
          if (h > S.h[i]) set(i, 250, 184, 60, 150);
          else set(i, 92, 158, 242, 150);
        digs = { dig: down * STEP_M3, fill: up * STEP_M3 };
        this.estimate(price);
        const wrong = big || (can(at) ? '' : 'Hors de votre terrain, ou déjà bâti');
        if (BRUSHES[t.mode].line ? this.drag : wrong)
          tip = {
            at,
            n: 1,
            text:
              wrong ||
              (t.mode === 'pad'
                ? `${(Math.abs(cx(at) - this.drag!.x) + 1) * CELL_M} × ${(Math.abs(cy(at) - this.drag!.y) + 1) * CELL_M} m`
                : `${Math.round(Math.hypot(cx(at) - this.drag!.x, cy(at) - this.drag!.y) * CELL_M)} m`) +
                (price ? `, ≈ ${price.toLocaleString('fr-FR')} €` : ''),
            bad: !!wrong,
            ask: false,
          };
      } else if (t && t.k !== 'route' && (at >= 0 || this.drafting)) {
        const draft = this.drafting,
          list = draft ? this.planner.ahead(at) : this.cells(t, this.root >= 0 ? this.root : at, at),
          from = draft ? list[0] : this.root >= 0 ? this.root : at,
          drawing = draft ? list.length > 1 : this.root >= 0;
        if (this.draws(t) && drawing && list.length > 1)
          study = survey(
            list,
            t.k === 'road' && !(S.edit.swap && t.level < HIGHWAY) ? t.level : 0,
            S.edit.pass,
            SITE,
            S.h,
            S.tree,
          );

        let price = 0,
          stop = 0;
        const works =
          t.k === 'exit'
            ? planExit(at, SITE)
            : t.k !== 'road' || list.length < 2 || (S.edit.swap && t.level < HIGHWAY)
              ? null
              : study!.plan;
        // Bridges in blue, tunnels in purple, ground in the colour of the tool.
        if (works && !works.why) {
          for (const [i] of works.ground) set(i, 255, 201, 51, 215);
          for (const [i, h] of works.up) {
            const deep = heightOf(h) < 0,
              q = 110 + Math.abs(heightOf(h)) * 30;
            if (deep) set(i, 150, 90, 230, q);
            else set(i, 70, 150, 255, q);
          }
          price = planCost(works, SITE);
        }
        for (const i of list) {
          if (works && !works.why && (t.k === 'exit' || !S.at[i])) continue;
          const own = god || S.owner[i] === me,
            bad = this.refused(t, i, own, god),
            z = tint(t);
          if (!bad) price += quote(t, i);
          else stop++;
          if (bad) set(i, 226, 60, 50, 190);
          else set(i, z[0], z[1], z[2], 225);
        }
        // Both ends of a line stand out: that is where the eye checks the alignment.
        if (drawing && list.length > 1 && t.k !== 'zone')
          for (const i of [list[0], list[list.length - 1]])
            if (!this.refused(t, i, god || S.owner[i] === me, god)) set(i, 255, 255, 255, 235);
        this.estimate(god ? 0 : price);
        const wrong = study?.why || works?.why || '',
          lost = t.k === 'rail' && drawing && list.length > 1 && !this.leads(list);
        if (t.k === 'exit' && works)
          tip = {
            at,
            n: 1,
            text: works.why || `Échangeur : entrée et sortie dans les deux sens, ${price.toLocaleString('fr-FR')} €`,
            bad: !!works.why,
            ask: false,
          };
        if (drawing && list.length > 1) {
          const w = Math.abs(cx(at) - cx(from)) + 1,
            h = Math.abs(cy(at) - cy(from)) + 1,
            size =
              t.k === 'zone' ||
              t.k === 'annex' ||
              t.k === 'quarterPaint' ||
              t.k === 'bulldoze' ||
              t.k === 'mend' ||
              t.k === 'densify' ||
              t.k === 'forest'
                ? `${w} × ${h}${t.k === 'densify' ? `, ${smallHomes(list)}` : t.k === 'zone' ? heights(t.zone, list) : ''}`
                : `${list.length * CELL_M} m${this.draws(t) && !draft && S.edit.shape === 'corner' ? `, virage ${bendName(S.edit.bend, cx(at) - cx(from), cy(at) - cy(from))}` : ''}`;
          tip = {
            at: at >= 0 ? at : list[list.length - 1],
            n: 1,
            text: `${size}${price && !god ? `, ≈ ${Math.round(price).toLocaleString('fr-FR')} €` : ''}${stop ? `, ${stop} impossible${stop > 1 ? 's' : ''}` : ''}${wrong ? `. ${wrong}` : ''}${lost ? '. Ne touche encore aucune gare' : ''}`,
            bad: stop === list.length || !!wrong,
            ask: false,
          };
        }
      }
    }
    if (!earth) this.present(study, null);
    else this.present(null, digs);
    this.plans.ground(S.h, earth);
    this.plans.pins(this.drafting ? S.edit.draft.nodes : [], S.edit.draft.sel);
    const line = this.drafting
      ? this.planner.ahead(at)
      : this.draws(t) && at >= 0 && this.root >= 0
        ? this.cells(t!, this.root, at)
        : [];
    this.foresee(t?.k === 'road' && t.level === HIGHWAY ? [line, line.length > 1 ? opposite(line) : []] : [line], t);
    // On a touch screen no pointer hovers: the start of the line has to show by itself.
    if (this.chain >= 0 && this.draws(t)) set(this.chain, 255, 255, 255, 250);
    if (at >= 0) this.mesh.uPen.value.set(cx(at) + 0.5, cy(at) + 0.5, t ? 1 : 0, t?.k === 'build' ? 18 : 13);
    else this.mesh.uPen.value.z = t && !xray ? 0.6 : 0;
    this.advise(tip);
    this.over.visible =
      !!t || !!S.layerId || !!S.tint || (me > 0 && S.zone.some((z, i) => z > 0 && !S.at[i] && S.owner[i] === me));
    this.oTex.needsUpdate = true;
  }
  /** What the drafting table beside the map reads: the line under study, the ground under the hand, earth to move. */
  study: Study | null = null;
  footing = -1;
  digs: { dig: number; fill: number } | null = null;
  private readonly planner = new Planner(
    S.edit.draft,
    () => S.edit.bend,
    (a, b) => this.lace(a, b),
  );
  private plans!: Plans;
  /** Is a road being laid out point by point? */
  private get drafting() {
    return S.edit.draft.on && this.draws(S.tool);
  }
  private present(s: Study | null, digs: View['digs']) {
    const at = this.hover,
      footing = at >= 0 && S.tool?.k === 'brush' ? S.h[at] : -1,
      key = [s?.length, s?.slope, s?.cost, s?.why, s?.ground[0], digs?.dig, digs?.fill, footing].join();
    this.study = s;
    this.digs = digs;
    this.footing = footing;
    if (key === this.told) return;
    this.told = key;
    notify();
  }
  private told = '';
  /** Gives up the plan on the table. */
  forget() {
    this.planner.clear();
    this.dirty.over = true;
    notify();
  }
  dropNode() {
    this.planner.drop();
    this.dirty.over = true;
    notify();
  }
  /** Sends the plan to the works, in one piece: a single undo takes it back. It stays on the table when refused. */
  layDraft() {
    const t = S.tool;
    if (!t || !this.drafting || !this.planner.ready) return;
    const l = this.planner.path;
    ask(this.course(t, l[0], l[l.length - 1], { shape: 'free', pts: l }), (ok) => ok && this.forget());
  }
  private course(t: Tool, a: number, b: number, how: { shape: Course; bend?: number; turn?: boolean; pts?: number[] }) {
    return {
      ...t,
      x0: cx(a),
      y0: cy(a),
      x1: cx(b),
      y1: cy(b),
      ...how,
      ...(t.k === 'road' && (S.edit.swap && t.level < HIGHWAY ? { swap: true } : { pass: S.edit.pass })),
    } as Command;
  }
  /** One touch of the terrain tool in hand, from `a` (where a slope or a platform starts) to `b`. */
  private stroked(mode: Brush, a: number, b: number): Stroke {
    const { size, force, to } = S.edit;
    return BRUSHES[mode].line
      ? {
          mode,
          x: cx(a),
          y: cy(a),
          x2: cx(b),
          y2: cy(b),
          size,
          force,
          ...(to >= 0 && mode === 'pad' && { to }),
        }
      : { mode, x: cx(b), y: cy(b), size, force, to: to >= 0 ? to : this.drag ? this.toLevel : S.h[b] };
  }
  /** The road being drawn, as it will really lie: cells alone would show a staircase where there will be a curve. */
  private ribbon: T.Mesh | null = null;
  private foresee(lines: number[][], t: Tool | null) {
    if (this.ribbon) {
      this.ribbon.geometry.dispose();
      this.ribbon.visible = false;
    }
    if (lines[0].length < 2) return;
    if (!this.ribbon) {
      this.ribbon = new T.Mesh(
        new T.BufferGeometry(),
        new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthTest: false }),
      );
      this.ribbon.frustumCulled = false;
      this.ribbon.renderOrder = 5;
      this.scene.add(this.ribbon);
    }
    const half = t?.k === 'rail' ? 0.12 : t?.k === 'road' && t.level === 1 ? 0.17 : 0.25,
      pos: number[] = [],
      ix: number[] = [];
    for (const l of lines) {
      if (l.length < 2) continue;
      const line = smooth(l),
        first = pos.length / 3;
      line.forEach(([x, z], k) => {
        const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]],
          n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          [sx, sz] = [(-(b[1] - a[1]) / n) * half, ((b[0] - a[0]) / n) * half],
          v = first + k * 2;
        for (const s of [-1, 1]) pos.push(x + sx * s, this.yRoad(x + sx * s, z + sz * s) + 0.03, z + sz * s);
        if (k) ix.push(v - 2, v - 1, v, v - 1, v + 1, v);
      });
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    this.ribbon.geometry = g;
    this.ribbon.visible = true;
  }
  /** Does the track being drawn touch a station, or rails already there? */
  private leads(l: number[]) {
    return [l[0], l[l.length - 1]].some((i) =>
      [1, -1, MAP, -MAP].some((d) => S.rail[i + d] > 0 || S.buildings.get(S.at[i + d])?.type === 'station'),
    );
  }
  /** The ground as whoever founds a village reads it. */
  private wilds(me: number) {
    return {
      h: S.h,
      road: S.road,
      halls: S.cities.filter((c) => c.founded),
      hamlets: S.wild.hamlets,
      taken: (i: number) =>
        !!S.at[i] ||
        !!S.rail[i] ||
        !!S.wall[i] ||
        !!S.zone[i] ||
        !!S.flow[i] ||
        taken(S.span[i]) ||
        (S.owner[i] > 0 && S.owner[i] !== me),
    };
  }
  /** The line in progress: streets it takes, stops, and everything within walking distance. */
  private drawRoute(set: (i: number, r: number, g: number, b: number, a: number) => void) {
    const R = S.route,
      at = this.hover >= 0 ? kerb(this.hover) : -1,
      key = `${R.k}${R.id}:${R.stops.join()}:${this.stamp}`;
    if (this.plan.key !== key) this.plan = { key, s: sketch(R.k, R.stops, R.id) };
    const s = this.plan.s!,
      h = LINE_HUES[(R.id ? (myCity()?.routes.find((q) => q.id === R.id)?.hue ?? 0) : 0) % LINE_HUES.length];
    for (const i of s.near) set(i, h[0], h[1], h[2], S.at[i] ? 125 : 45);
    for (const i of s.path) set(i, h[0], h[1], h[2], 235);
    R.stops.forEach((i, n) => {
      if (n === R.held) set(i, 255, 201, 51, 255);
      else set(i, 255, 255, 255, 255);
    });
    if (at >= 0) set(at, 120, 235, 150, 250);
  }
  private plan: { key: string; s: Sketch | null } = { key: '', s: null };
  /** Good places for this tool, computed again only when the map or the tool changes. */
  private advice(t: Tool | null): Uint8Array | null {
    if (!t || S.layerId || (t.k !== 'build' && !(t.k === 'zone' && t.zone))) return null;
    const key = `${t.k === 'build' ? t.type : 'zone'}:${this.stamp}`;
    if (this.fits.key !== key) this.fits = { key, map: t.k === 'build' ? spots(t.type as BType) : served() };
    return this.fits.map;
  }
  /** Draws the future building, green where it fits and red where it does not. */
  private haunt(type: BType | '', at: number, v: Verdict | null) {
    if (!type) {
      if (this.ghost) this.ghost.visible = false;
      return;
    }
    const n = BUILDINGS[type].size,
      quay = isHarbour(type)
        ? berthing({ x: cx(at), y: cy(at), n, type, look: wharf(type, cx(at), cy(at)).side + 1 })
        : 0,
      key = `${type}${quay}`;
    if (this.ghostKey !== key) {
      this.ghostKey = key;
      const mat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.8 });
      if (this.ghost) {
        this.ghost.geometry.dispose();
        (this.ghost.material as T.Material).dispose();
        this.scene.remove(this.ghost);
      }
      this.ghost = new T.Mesh(model(type, 1, quay), mat);
      this.ghost.renderOrder = 4;
      this.scene.add(this.ghost);
    }
    const g = this.ghost!,
      m = g.material as T.MeshLambertMaterial;
    m.color.set(v?.why ? '#ff8a7a' : '#d8ffe0');
    m.emissive.set(v?.why ? '#5a0c06' : '#0c3a18');
    g.visible = true;
    g.position.set(cx(at) + n / 2, this.yBase(cx(at), cy(at), n) + 0.03, cy(at) + n / 2);
    g.rotation.y = facing({ x: cx(at), y: cy(at) }, n);
  }
  /** Small label beside the pointer: size, price, or what is wrong. On a touch screen, also the button that builds. */
  private tip: HTMLDivElement | null = null;
  private tipAt: Tip | null = null;
  private advise(t: Tip | null) {
    this.tipAt = t;
    if (!this.tip) {
      this.tip = document.createElement('div');
      this.tip.className = 'aim';
      this.tip.setAttribute('role', 'status');
      this.el.after(this.tip);
    }
    const e = this.tip;
    e.hidden = !t || (!t.text && !t.ask);
    if (!t || e.hidden) return;
    e.classList.toggle('no', t.bad);
    e.replaceChildren();
    if (t.text) e.append(Object.assign(document.createElement('span'), { textContent: say(t.text) }));
    if (t.ask)
      e.append(
        Object.assign(document.createElement('button'), {
          type: 'button',
          textContent: say('Construire ici'),
          onclick: () => this.confirm(),
        }),
      );
  }
  /** Lays the line from `a` to `b`, and holds its end for the next one. */
  private lineTo(a: number, b: number) {
    const l = this.cells(S.tool!, a, b);
    this.use(a, b);
    const n = l.length;
    this.going = n > 1 ? [cx(l[n - 1]) - cx(l[n - 2]), cy(l[n - 1]) - cy(l[n - 2])] : [0, 0];
    this.chain = S.edit.shape === 'free' ? -1 : b;
    S.edit.turn = false;
  }
  private confirm() {
    if (this.pinned < 0 || S.tool?.k !== 'build') return;
    this.use(this.pinned, this.pinned);
    this.pinned = -1;
    this.dirty.over = true;
  }
  /** Would the server say no here? Only a hint for the eye: the server alone decides. */
  private refused(t: Tool, i: number, own: boolean, god: boolean): boolean {
    switch (t.k) {
      case 'power':
      case 'rally':
      case 'survey':
      case 'bulldoze':
      case 'exit':
      case 'hamlet':
        return false;
      case 'mend':
        return S.road[i] > 0 && !own;
      case 'forest':
      case 'densify':
        return !own;
      case 'zone':
        // Built or not, the limit of floors of ground already zoned that way can still change.
        if (own && climbs(ZONES[t.zone]) && S.zone[i] === t.zone) return false;
        return (!own && !(t.zone && !S.owner[i])) || S.at[i] > 0 || S.h[i] < WATER;
      case 'annex':
        return own && !god;
      case 'quarterPaint':
        return !own || S.h[i] < WATER;
      case 'net':
        return S.owner[i] > 0 && !own;
      case 'road':
      case 'rail':
        return S.at[i] > 0 || (S.span[i] > 0 && Math.abs(heightOf(S.span[i])) < DECK) || (S.owner[i] > 0 && !own);
      case 'strike':
      case 'nuke':
        return S.owner[i] === 0 || own;
      case 'brush':
        return !own || S.at[i] > 0;
      default:
        return (
          !own ||
          S.at[i] > 0 ||
          S.h[i] < WATER ||
          (t.k === 'build' && (S.road[i] > 0 || S.rail[i] > 0 || taken(S.span[i])))
        );
    }
  }
  private estimate(v: number) {
    if (v === S.edit.quote) return;
    S.edit.quote = v;
    notify();
  }
  /** A line is drawn by dragging, or from click to click: this is where the next stretch starts. */
  private chain = -1;
  /** Direction in which the last stretch arrived: the next one goes on the same way. */
  private going: [number, number] = [0, 0];
  private readonly draws = (t: Tool | null) => t?.k === 'road' || t?.k === 'rail';
  /** End of a line under the hand, drawn to the street or the track beside it. */
  private hook(t: Tool | null, i: number) {
    if (i < 0 || !this.draws(t) || (S.edit.shape === 'free' && !S.edit.draft.on)) return i;
    return snap(i, t!.k === 'rail' ? S.rail : S.edit.pass === 'over' ? S.road.map((v, k) => v || S.span[k]) : S.road);
  }
  /** Start of the line in progress, if any. */
  private get root() {
    if (this.drafting) return -1;
    return this.drag ? idx(this.drag.x, this.drag.y) : this.draws(S.tool) ? this.chain : -1;
  }
  /** Which way the bend goes: straight on from the last stretch, unless the player turned it over. */
  private side(a: number, b: number): boolean {
    const [dx, dy] = [cx(b) - cx(a), cy(b) - cy(a)],
      [gx, gy] = this.going,
      wide = Math.abs(dx) >= Math.abs(dy);
    let turn = false;
    if (a === this.chain && (gx || gy)) {
      if (gx && dx * gx > 0) turn = !wide;
      else if (gy && dy * gy > 0) turn = wide;
    }
    return turn !== S.edit.turn;
  }
  /** Widens or tightens the bend of the line in progress. */
  bend(by: number) {
    const e = S.edit;
    e.shape = 'corner';
    e.bend = Math.max(0, Math.min(MAX_BEND, e.bend + by));
    this.dirty.over = true;
    notify();
  }
  /** Puts the bend on the other side of the line. */
  flip() {
    S.edit.turn = !S.edit.turn;
    S.edit.shape = 'corner';
    this.dirty.over = true;
    notify();
  }
  /** Towns whose ploughs were out when the streets were last looked at. */
  private swept = '';
  private sweep() {
    this.swept = S.cities.map((c) => +c.swept).join('');
    setWear(S.surf, (i) => S.road[i] > 0 && S.road[i] < HIGHWAY && !S.cities[S.owner[i] - 1]?.swept);
  }
  /** A mountain road between two points; kept while neither moves. */
  private laced = { key: '', l: [] as number[] };
  private lace(a: number, b: number): number[] {
    const key = `${a},${b},${this.stamp}`,
      beside = (i: number) => [1, -1, MAP, -MAP].some((d) => S.road[i + d] > 0);
    if (key !== this.laced.key)
      this.laced = {
        key,
        l: climb(
          S.h,
          (i) => !!(S.at[i] || S.wall[i] || (S.rail[i] && !S.road[i])) || S.h[i] < WATER,
          cx(a),
          cy(a),
          cx(b),
          cy(b),
          // Neither beside a street, which it would melt into, nor along a brook.
          (i) => (S.road[i] ? 0 : beside(i) ? 3 : 0) + (this.streams.wet(cx(i) + 0.5, cy(i) + 0.5) ? 3 : 0),
        ),
      };
    return this.laced.l;
  }
  private cells(t: NonNullable<typeof S.tool>, a: number, b: number): number[] {
    const x0 = cx(a),
      y0 = cy(a),
      x1 = cx(b),
      y1 = cy(b),
      r: number[] = [];
    if (
      t.k === 'route' ||
      t.k === 'rally' ||
      t.k === 'strike' ||
      t.k === 'nuke' ||
      t.k === 'power' ||
      t.k === 'survey' ||
      t.k === 'exit' ||
      t.k === 'hamlet'
    )
      return [b];
    if (t.k === 'brush') {
      const n = S.edit.size;
      for (let y = -n; y <= n; y++)
        for (let x = -n; x <= n; x++)
          if (Math.hypot(x, y) <= n - 0.4 && inMap(x1 + x, y1 + y)) r.push(idx(x1 + x, y1 + y));
      return r;
    }
    if (t.k === 'road' || t.k === 'rail')
      return S.edit.shape === 'free' && this.trail.length
        ? this.trail
        : S.edit.shape === 'climb'
          ? this.lace(a, b)
          : trace(S.edit.shape, x0, y0, x1, y1, S.edit.bend, this.side(a, b));
    if (t.k === 'wall' || (t.k === 'net' && !S.edit.remove)) return legs(x0, y0, x1, y1).map(([x, y]) => idx(x, y));
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) r.push(idx(x, y));
    return r;
  }
  private use(a: number, b: number) {
    const t = S.tool!,
      r = { x0: cx(a), y0: cy(a), x1: cx(b), y1: cy(b) };
    if (t.k === 'power') {
      power(t.type, r.x1, r.y1);
      return;
    }
    if (!myCity() && !isGod()) {
      toast('Vous n’êtes pas maire', true);
      return;
    }
    if (t.k === 'brush') {
      if (BRUSHES[t.mode].line && a !== b) cmd({ k: 'brush', ...this.stroked(t.mode, a, b) });
      return;
    }
    if (t.k === 'route') {
      const i = kerb(b),
        R = S.route,
        l = R.stops,
        near = l.findIndex((s) => Math.abs(cx(s) - cx(b)) + Math.abs(cy(s) - cy(b)) < 2);
      if (R.held >= 0) {
        // In hand: put down somewhere else, or taken away when one points at it again.
        if (near === R.held) R.stops = l.filter((_, n) => n !== R.held);
        else if (i >= 0 && !l.includes(i)) R.stops = l.map((s, n) => (n === R.held ? i : s));
        else toast('Posez les arrêts sur une rue', true);
        R.held = -1;
      } else if (near === l.length - 1 && near >= 0) R.stops = l.slice(0, -1);
      else if (near >= 0) R.held = near;
      else if (i < 0) toast('Posez les arrêts sur une rue', true);
      else if (l.length >= MAX_STOPS) toast(`${MAX_STOPS} arrêts au maximum`, true);
      else R.stops = insert(l, i, sketch(R.k, l, R.id));
      this.dirty.over = true;
      notify();
      return;
    }
    // One village at a time: its tool is put away once it is founded.
    if (t.k === 'hamlet') return ask({ k: 'hamlet', x: r.x1, y: r.y1 }, (ok) => ok && setTool(null));
    cmd(
      (t.k === 'net'
        ? { ...t, on: !S.edit.remove, ...r }
        : t.k === 'road' || t.k === 'rail'
          ? this.course(t, a, b, {
              shape: S.edit.shape,
              ...(S.edit.shape === 'corner' && { bend: S.edit.bend, turn: this.side(a, b) }),
              ...(S.edit.shape === 'free' && this.trail.length > 1 && { pts: this.trail.slice(0, MAX_COURSE) }),
              ...(S.edit.shape === 'climb' && { pts: this.lace(a, b).slice(0, MAX_COURSE) }),
            })
          : t.k === 'rally' || t.k === 'strike' || t.k === 'nuke' || t.k === 'survey' || t.k === 'exit'
            ? { k: t.k, x: r.x1, y: r.y1 }
            : t.k === 'build'
              ? {
                  k: 'build',
                  type: t.type,
                  x: cx(this.pinned >= 0 ? b : anchor(t.type as BType, b)),
                  y: cy(this.pinned >= 0 ? b : anchor(t.type as BType, b)),
                  buy: true,
                  ...(S.deal && !isGod() ? { [S.deal]: true } : {}),
                }
              : t.k === 'zone'
                ? { ...t, ...r, buy: true, ...(climbs(ZONES[t.zone]) && { floors: S.edit.floors }) }
                : { ...t, ...r }) as Command,
    );
  }
  // --- terrain brush: works as long as the button or the finger stays down ---
  private stroke = 0;
  private toLevel = 0;
  private press?: ReturnType<typeof setInterval>;
  private sculpt() {
    const t = S.tool,
      i = this.hover;
    if (t?.k !== 'brush' || i < 0) return;
    cmd({ k: 'brush', ...this.stroked(t.mode, i, i), stroke: this.stroke });
  }
  /** Brush on the ground: a first touch at once, then a steady rhythm. */
  private grab(at: number) {
    this.lay();
    this.stroke = Math.floor(Math.random() * 1e9) + 1;
    this.toLevel = S.h[Math.max(0, this.hover)];
    const B = S.tool?.k === 'brush' && BRUSHES[S.tool.mode];
    if (!B || B.line) return;
    this.sculpt();
    this.due = at + BEAT;
    if (!B.stamp) this.press = setInterval(() => this.catchUp(), BEAT);
  }
  /** Timers starve while a slow machine draws: the ground follows how long the button was held, not how many pictures were drawn. */
  private due = 0;
  private catchUp(now = performance.now()) {
    for (let n = 0; n < 8 && this.due <= now && S.tool?.k === 'brush' && this.hover >= 0; n++, this.due += BEAT)
      this.sculpt();
    this.due = Math.max(this.due, now - BEAT);
  }
  private lay(at?: number) {
    if (this.press) this.catchUp(at);
    clearInterval(this.press);
    this.press = undefined;
  }

  // --- input: mouse, touch, keyboard ---
  private ray = new T.Raycaster();
  private aim(x: number, y: number) {
    this.ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.cam);
  }
  private pick(x: number, y: number): number {
    this.aim(x, y);
    const { origin: o, direction: d } = this.ray.ray;
    let h = 1.5,
      X = 0,
      Z = 0;
    for (let i = 0; i < 8; i++) {
      const t = (h - o.y) / d.y;
      X = o.x + d.x * t;
      Z = o.z + d.z * t;
      if (X < 0 || Z < 0 || X >= MAP || Z >= MAP) break;
      h = Math.max(SEA, this.yAt(X, Z));
    }
    return inMap(Math.floor(X), Math.floor(Z)) ? idx(Math.floor(X), Math.floor(Z)) : -1;
  }
  private pan(dx: number, dy: number) {
    const k = this.zoom / innerHeight,
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw),
      // A low eye sees the land squeezed: the same gesture covers more of it.
      up = (dy * k * 1.07) / Math.sin(this.tilt);
    this.target.x = Math.min(MAP, Math.max(0, this.target.x - c * dx * k - s * up));
    this.target.z = Math.min(MAP, Math.max(0, this.target.z + s * dx * k - c * up));
    S.follow = 0;
    this.free = true;
  }
  /** Where the eye is carried by a rocket one is watching leave, and whether the player took it back. */
  private soar = new T.Vector3();
  private height = new Altitude(this.scene);
  private free = false;
  private follow(sec: number, hand: boolean) {
    const d = this.life.gaze(sec),
      dt = Math.min(1, Math.max(0, sec - this.eyedAt));
    this.eyedAt = sec;
    if (!d) this.free = false;
    // Whoever is building, following somebody or looking from afar is left alone.
    if (d && !hand && !this.free && !S.tool && !S.follow && this.zoom < 70) {
      const [x, y, z] = d.at;
      this.eyed.set(x - this.target.x, y - this.lift, z - this.target.z).multiplyScalar(d.hold);
      this.soar.lerp(this.eyed, 1 - Math.exp(-dt * 11));
    } else this.soar.multiplyScalar(Math.exp(-dt * 3));
    if (this.soar.lengthSq() < 1e-4) this.soar.set(0, 0, 0);
  }
  private eyedAt = 0;
  private eyed = new T.Vector3();
  // --- command of the army ---
  /** Unit drawn closest to a point of the screen, within reach of a finger. `mine`: ours, or theirs. */
  private unitAt(x: number, y: number, mine: boolean) {
    const me = S.me?.city ?? -1;
    let best = 0,
      bd = mobile ? 34 : 24;
    for (const u of S.units.values()) {
      if ((u.c === me) !== mine) continue;
      const [a, b] = this.onScreen(u.X, u.Y + 0.08, u.Z),
        d = Math.hypot(a - x, b - y);
      if (d < bd) {
        bd = d;
        best = u.i;
      }
    }
    return best;
  }
  private onScreen(x: number, y: number, z: number): [number, number] {
    this.v.set(x, y, z).project(this.cam);
    return [((this.v.x + 1) / 2) * innerWidth, ((1 - this.v.y) / 2) * innerHeight];
  }
  private box: { x: number; y: number; X: number; Y: number } | null = null;
  private frameBox = document.createElement('div');
  private drawBox() {
    const b = this.box,
      e = this.frameBox;
    if (!e.isConnected) {
      e.className = 'lasso';
      this.el.after(e);
    }
    e.hidden = !b || Math.hypot(b.X - b.x, b.Y - b.y) < 8;
    if (!b || e.hidden) return;
    Object.assign(e.style, {
      left: `${Math.min(b.x, b.X)}px`,
      top: `${Math.min(b.y, b.Y)}px`,
      width: `${Math.abs(b.X - b.x)}px`,
      height: `${Math.abs(b.Y - b.y)}px`,
    });
  }
  private takeBox(add: boolean) {
    const b = this.box!,
      me = S.me?.city ?? -1,
      l: number[] = [];
    for (const u of S.units.values()) {
      if (u.c !== me) continue;
      const [x, y] = this.onScreen(u.X, u.Y, u.Z);
      if (x >= Math.min(b.x, b.X) && x <= Math.max(b.x, b.X) && y >= Math.min(b.y, b.Y) && y <= Math.max(b.y, b.Y))
        l.push(u.i);
    }
    select(l.slice(0, MAX_GROUP), add);
  }
  private lastTap = { id: 0, t: 0 };
  /** A tap on the field: chooses a unit, or gives the pending order. */
  private tapField(x: number, y: number, add: boolean, touch: boolean) {
    const own = S.verb ? 0 : this.unitAt(x, y, true);
    if (own) {
      const now = performance.now(),
        u = S.units.get(own)!;
      // Twice on the same unit: all of its kind in sight.
      if (this.lastTap.id === own && now - this.lastTap.t < 420) {
        select(
          [...S.units.values()]
            .filter((o) => {
              if (o.c !== u.c || o.k !== u.k) return false;
              const [a, b] = this.onScreen(o.X, o.Y, o.Z);
              return a > 0 && b > 0 && a < innerWidth && b < innerHeight;
            })
            .map((o) => o.i)
            .slice(0, MAX_GROUP),
        );
      } else if (add && S.sel.has(own)) {
        S.sel.delete(own);
        notify();
      } else select([own], add);
      this.lastTap = { id: own, t: now };
      return;
    }
    if (S.sel.size && (touch || S.verb)) this.orderAt(x, y);
    else if (!add) select([]);
  }
  /** The obvious order for what is under the pointer: shoot at an enemy, otherwise go there. */
  orderAt(x: number, y: number) {
    if (!S.sel.size) return;
    const at = this.pick(x, y),
      me = S.me?.city ?? -1,
      war = S.wars.find((k) => k.a === me || k.b === me),
      foe = war ? (war.a === me ? war.b : war.a) : -1,
      prey = this.unitAt(x, y, false),
      hit = at >= 0 ? S.buildings.get(S.at[at]) : undefined,
      ids = [...S.sel];
    const walks = ids.some((i) => S.units.get(i) && onFoot(S.units.get(i)!)),
      host = hit ? garrisonOf(hit).city : -1;
    // On a building: troops on foot go and hold it, or storm it; the others only fire at what is not ours.
    if (
      hit &&
      walks &&
      hit.st !== 1 &&
      (S.verb === 'enter' ||
        (!S.verb &&
          !!bastionOf(hit).rooms &&
          (hit.city === me || hit.city === foe) &&
          (foe >= 0 || BUILDINGS[hit.type].cat !== 'zone') &&
          !(hit.type === 'hall' && hit.city === foe)))
    ) {
      cmd({ k: 'order', ids, v: 'enter', target: hit.id });
      this.life.flag(hit.x + hit.n / 2, hit.y + hit.n / 2, host >= 0 && host !== me);
      S.verb = '';
      notify();
      return;
    }
    if (S.verb === 'enter') toast('Désignez un bâtiment où des hommes à pied peuvent entrer', true);
    else if (prey && S.units.get(prey)!.c === foe) cmd({ k: 'order', ids, v: 'attack', foe: prey });
    else if (hit && hit.city === foe && S.verb !== 'move') cmd({ k: 'order', ids, v: 'attack', target: hit.id });
    else if (at >= 0) cmd({ k: 'order', ids, v: S.verb || 'move', x: cx(at), y: cy(at) });
    if (at >= 0) this.life.flag(cx(at) + 0.5, cy(at) + 0.5, prey || (hit && hit.city === foe) || S.verb === 'attack');
    S.verb = '';
    notify();
  }
  private groups9 = new Map<string, number[]>();
  /** Keyboard of the commander. Returns true when the key was used. */
  private commandKey(v: KeyboardEvent, k: string): boolean {
    if (/^[1-9]$/.test(k)) {
      if (v.ctrlKey || v.metaKey) this.groups9.set(k, [...S.sel]);
      else select((this.groups9.get(k) ?? []).filter((i) => S.units.has(i)));
      return true;
    }
    if (v.ctrlKey || v.metaKey) return false;
    const ids = [...S.sel];
    if (k === 'escape') {
      if (S.verb) {
        S.verb = '';
        notify();
      } else if (S.sel.size) select([]);
      else setCommand(false);
    } else if (!ids.length) return false;
    else if (k === 'h') cmd({ k: 'order', ids, v: 'hold' });
    else if (k === 'e') cmd({ k: 'order', ids, v: 'free' });
    else if (k === 'l') cmd({ k: 'order', ids, v: 'leave' });
    else if (k === 'x' || k === 'p' || k === 'g') {
      S.verb = k === 'x' ? 'attack' : k === 'g' ? 'enter' : 'patrol';
      notify();
    } else return false;
    return true;
  }
  /** Whoever is drawn closest to a point of the screen, on foot or at the wheel; below zero, the owner of what is parked. */
  private bodyAt(x: number, y: number, reach: number): number {
    // People first: the hit area is generous, fingers included.
    let best = 0,
      bd = reach;
    if (this.zoom < 45)
      this.people.each((id, px, py, pz) => {
        // At the waist: that is where one aims, not at the feet.
        this.v.set(px, py + 0.07, pz).project(this.cam);
        const d = Math.hypot(((this.v.x + 1) / 2) * innerWidth - x, ((1 - this.v.y) / 2) * innerHeight - y);
        if (id > 0 && d < bd) {
          bd = d;
          best = id;
        }
      });
    // Somebody on foot under the finger is never lost to the car beside them.
    if (this.zoom < 45 && !best)
      for (let k = 0; k < this.actors.length; k++)
        for (let i = 0; i < this.actors[k].count; i++) {
          if (!this.actorIds[k][i]) continue; // a scheduled bus is nobody in particular
          this.actors[k].getMatrixAt(i, this.m4);
          this.v.setFromMatrixPosition(this.m4).project(this.cam);
          const d = Math.hypot(((this.v.x + 1) / 2) * innerWidth - x, ((1 - this.v.y) / 2) * innerHeight - y);
          if (d < bd) {
            bd = d;
            best = this.actorIds[k][i];
          }
        }
    return best;
  }
  /** The mouse has stopped on the map: the name of whoever is there comes up beside it. */
  private rest = 0;
  private leave() {
    clearTimeout(this.rest);
    hoverOn(0, 0, 0);
  }
  private restAt(x: number, y: number) {
    clearTimeout(this.rest);
    const idle = () => !S.tool && !S.command && !this.pilot.on && this.zoom < 30;
    if (S.tag && (!idle() || Math.hypot(S.tag.x - x, S.tag.y - y) > 26)) hoverOn(0, 0, 0);
    if (!idle()) return;
    this.rest = window.setTimeout(() => {
      const id = idle() ? this.bodyAt(x, y, 16) : 0;
      hoverOn(id > 0 && id < GUEST && !isLorry(id) ? id : 0, x, y);
    }, 130);
  }
  private click(x: number, y: number) {
    // A soldier of ours: the mayor takes command.
    if (this.zoom < 60) {
      const u = this.unitAt(x, y, true);
      if (u && myCity() && S.units.get(u)) {
        const [a, b] = this.onScreen(S.units.get(u)!.X, S.units.get(u)!.Y, S.units.get(u)!.Z);
        if (Math.hypot(a - x, b - y) < 16) {
          setCommand(true);
          select([u]);
          return;
        }
      }
    }
    const best = this.bodyAt(x, y, mobile ? 38 : 24);
    if (best >= GUEST) {
      toast('Quelqu’un d’une autre ville, venu pour la journée');
      return;
    }
    if (isLorry(Math.abs(best))) {
      openLorry(Math.abs(best));
      return;
    }
    if (best) {
      // A parked car leads to its owner.
      openAgent(Math.abs(best));
      return;
    }
    this.aim(x, y);
    let hit = 0,
      hd = 1e9;
    for (const g of this.groups.values())
      if (g.mesh.count)
        for (const h of this.ray.intersectObject(g.mesh, false))
          if (h.distance < hd && h.instanceId !== undefined) {
            hd = h.distance;
            hit = g.ids[g.shown[h.instanceId]];
          }
    for (const K of this.chunks)
      if (K.ids.length)
        for (const h of this.ray.intersectObject(K.mesh, false))
          if (h.distance < hd && h.faceIndex != null) {
            hd = h.distance;
            hit = K.ids[K.from.findIndex((e) => h.faceIndex! < e)];
          }
    const at = hit ? -1 : this.pick(x, y);
    if (hit) openBuilding(hit);
    else if (at >= 0 && S.road[at]) openStreet(at);
    else closeInfo();
  }
  private input() {
    const e = this.el,
      pts = new Map<number, { x: number; y: number }>();
    let moved = 0,
      start = -1,
      head: { x: number; y: number } | null = null,
      panning = false,
      pinch = 0;
    e.addEventListener('contextmenu', (v) => v.preventDefault());
    e.addEventListener('pointerdown', (v) => {
      // A mouse that is locked, or about to be, already belongs to the picture: capturing it as well is an error.
      if (!this.pilot.grabs || v.pointerType !== 'mouse') e.setPointerCapture(v.pointerId);
      if (this.pilot.on) {
        head = { x: v.clientX, y: v.clientY };
        return;
      }
      pts.set(v.pointerId, { x: v.clientX, y: v.clientY });
      moved = 0;
      // The wheel pressed down turns and tilts the view; otherwise the browser would start scrolling by itself.
      this.orbiting = v.button === 1 && pts.size === 1;
      if (this.orbiting) v.preventDefault();
      panning = !S.tool || v.button !== 0 || pts.size > 1;
      this.box =
        S.command && !S.tool && v.button === 0 && pts.size === 1 && (v.pointerType === 'mouse' || S.lasso)
          ? { x: v.clientX, y: v.clientY, X: v.clientX, Y: v.clientY }
          : null;
      this.drawBox();
      (document.activeElement as HTMLElement)?.blur?.();
      if (pts.size > 1) {
        this.drag = null;
        start = -1;
        pinch = 0;
        this.lay();
        this.dirty.over = true;
      } else if (!panning) {
        const raw = this.pick(v.clientX, v.clientY);
        if (S.tool?.k === 'brush' && S.edit.probe) {
          // Reading a height: nothing is dug this time.
          if (raw >= 0) S.edit.to = S.h[raw];
          S.edit.probe = false;
          start = -1;
          this.dirty.over = true;
          notify();
          return;
        }
        if (this.drafting) {
          start = -1;
          if (raw < 0) return;
          const reach = Math.max(1, this.zoom / 60) * (v.pointerType === 'mouse' ? 1 : 1.5),
            p = this.planner,
            wrong = p.press(p.node(raw, reach) >= 0 || p.path.includes(raw) ? raw : this.hook(S.tool, raw), reach);
          if (wrong) toast(wrong, true);
          this.hover = raw;
          this.dirty.over = true;
          notify();
          return;
        }
        start = this.hook(S.tool, raw);
        this.hover = start;
        if (moved < 8 && S.tool?.k === 'build' && this.pinned >= 0) {
          const n = BUILDINGS[S.tool.type as BType].size;
          if (!plot(cx(this.pinned), cy(this.pinned), n).includes(start)) this.pinned = -1;
        }
        if (start >= 0) this.drag = { x: cx(start), y: cy(start) };
        this.trail = start >= 0 ? [start] : [];
        if (S.tool?.k === 'brush' && start >= 0) this.grab(v.timeStamp);
        this.dirty.over = true;
      }
    });
    e.addEventListener('pointermove', (v) => {
      if (this.pilot.on) {
        if (head) this.pilot.turn(v.clientX - head.x, v.clientY - head.y);
        if (head) head = { x: v.clientX, y: v.clientY };
        return;
      }
      const p = pts.get(v.pointerId);
      if (!p) {
        if (v.pointerType === 'mouse') this.restAt(v.clientX, v.clientY);
        if (S.tool) this.setHover(this.hook(S.tool, this.pick(v.clientX, v.clientY)));
        return;
      }
      const dx = v.clientX - p.x,
        dy = v.clientY - p.y;
      p.x = v.clientX;
      p.y = v.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (this.orbiting) {
        if (moved >= 4) this.orbit(dx, dy);
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()],
          d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoom = Math.min(REACH, Math.max(CLOSE, this.zoom * (pinch / d)));
        pinch = d;
        this.pan(dx / 2, dy / 2);
      } else if (this.box) {
        this.box.X = v.clientX;
        this.box.Y = v.clientY;
        this.drawBox();
      } else if (panning) this.pan(dx, dy);
      else {
        const i = this.hook(S.tool, this.pick(v.clientX, v.clientY));
        if (this.drafting && this.planner.move(i)) notify();
        this.setHover(i);
      }
    });
    const end = (v: PointerEvent) => {
      head = null;
      if (!pts.delete(v.pointerId)) return;
      this.lay(v.timeStamp);
      this.planner.release();
      if (pts.size) {
        panning = true;
        moved = 99;
        return;
      }
      if (this.orbiting) {
        this.orbiting = false;
        // Pressed without moving: back to the usual view.
        if (moved < 4) this.square();
        moved = 99;
        this.box = null;
        return;
      }
      if (v.type === 'pointerup') {
        const t = S.tool;
        if (!panning && t?.k === 'build' && v.pointerType !== 'mouse' && BUILDINGS[t.type as BType].size > 1) {
          // A finger hides what it touches: large works are shown first, then confirmed.
          if (this.hover >= 0) {
            const n = BUILDINGS[t.type as BType].size,
              again = this.pinned >= 0 && moved < 8 && plot(cx(this.pinned), cy(this.pinned), n).includes(this.hover);
            if (again) this.confirm();
            else this.pinned = anchor(t.type as BType, this.hover);
          }
        } else if (!panning && t && this.draws(t) && start >= 0 && this.hover >= 0) {
          // A click starts a line, the next one ends it and starts another; dragging does both at once.
          if (start !== this.hover) this.lineTo(start, this.hover);
          else if (this.chain >= 0 && this.chain !== start) this.lineTo(this.chain, start);
          else if (this.chain === start) this.chain = -1;
          else {
            this.chain = start;
            this.going = [0, 0];
          }
        } else if (!panning && t && start >= 0 && this.hover >= 0) this.use(start, this.hover);
        else if (t && v.button === 2 && moved < 8 && this.chain >= 0) this.chain = -1;
        else if (v.button === 2 && moved < 8 && this.drafting && S.edit.draft.nodes.length) this.dropNode();
        // Right click puts the tool down, as everywhere else. Dragging with it still moves the map.
        else if (t && v.button === 2 && moved < 8) setTool(null);
        else if (S.command && !t) {
          if (this.box && moved >= 8) {
            this.takeBox(v.shiftKey);
            S.lasso = false;
          } else if (moved < 8 && v.button === 2) this.orderAt(v.clientX, v.clientY);
          else if (moved < 8 && v.button === 0)
            this.tapField(v.clientX, v.clientY, v.shiftKey, v.pointerType !== 'mouse');
        } else if (panning && moved < (v.pointerType === 'mouse' ? 8 : 14) && v.button === 0 && !S.tool)
          this.click(v.clientX, v.clientY);
      }
      this.box = null;
      this.drawBox();
      start = -1;
      this.drag = null;
      pinch = 0;
      if (mobile) this.hover = -1;
      this.dirty.over = true;
    };
    e.addEventListener('pointerdown', () => this.leave());
    e.addEventListener('pointerleave', () => this.leave());
    e.addEventListener('pointerup', end);
    e.addEventListener('pointercancel', end);
    e.addEventListener(
      'wheel',
      (v) => {
        v.preventDefault();
        if (this.pilot.on) return;
        // The wheel always zooms. With Shift held down it shapes what the tool in hand is about to do.
        if (v.shiftKey && S.tool) {
          // Browsers turn a shifted wheel sideways.
          const by = (v.deltaY || v.deltaX) < 0 ? 1 : -1;
          if (S.tool.k === 'brush') this.resizeBrush(by);
          else if (this.drafting && S.edit.draft.weave === 'square') {
            S.edit.bend = Math.max(0, Math.min(MAX_BEND, S.edit.bend + by));
            this.dirty.over = true;
            notify();
          } else if (!this.drafting && this.draws(S.tool) && S.edit.shape !== 'free') this.bend(by);
          return;
        }
        this.zoom = Math.min(REACH, Math.max(CLOSE, this.zoom * Math.exp(v.deltaY * 0.0011)));
      },
      { passive: false },
    );
    const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '');
    addEventListener('keydown', (v) => {
      if (typing() || this.pilot.on) return;
      const k = v.key.toLowerCase();
      if (S.command && !S.tool && this.commandKey(v, k)) {
        v.preventDefault();
        return;
      }
      if (this.drafting && S.edit.draft.nodes.length) {
        // The plan on the table comes first: keys shape it before they touch the town.
        const undo = (v.ctrlKey || v.metaKey) && k === 'z',
          act =
            k === 'enter'
              ? () => this.layDraft()
              : k === 'delete' || k === 'backspace' || undo
                ? () => this.dropNode()
                : k === 'escape'
                  ? () => this.forget()
                  : null;
        if (undo) S.edit.draft.sel = -1;
        if (act) {
          v.preventDefault();
          v.stopImmediatePropagation();
          act();
          return;
        }
      }
      if ((v.ctrlKey || v.metaKey) && (k === 'z' || k === 'y') && (myCity() || isGod())) {
        v.preventDefault();
        cmd({ k: k === 'y' || v.shiftKey ? 'redo' : 'undo' });
      }
      if (v.ctrlKey || v.metaKey) return;
      if (k === 'a' || k === 'q') {
        /* AZERTY and QWERTY: arrow keys recommended */
      }
      if (this.root >= 0 && this.draws(S.tool)) {
        // Shaping the line in progress: tighter, wider, other side, let go.
        const by = { '+': 1, '=': 1, '-': -1, pageup: 1, pagedown: -1 }[k];
        if (by) this.bend(by);
        else if (k === 'tab' || k === 'f') {
          v.preventDefault();
          this.flip();
        } else if (k === 'escape' && this.chain >= 0) {
          this.chain = -1;
          this.dirty.over = true;
          v.stopImmediatePropagation();
        }
      }
      if (k === 'r') this.rotate(1);
      this.keys.add(k);
    });
    addEventListener('keyup', (v) => this.keys.delete(v.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
    // The edges of the screen push the map, whatever the tool in hand and even in the middle of a line.
    addEventListener('pointermove', (v) => {
      this.rim = v.pointerType === 'mouse' ? { x: v.clientX, y: v.clientY, map: v.target === e } : null;
    });
    document.documentElement.addEventListener('mouseleave', () => {
      this.rim = null;
      this.leave();
    });
  }
  /** Where the mouse is, and whether nothing but the map lies under it. */
  private rim: { x: number; y: number; map: boolean } | null = null;
  /** Seconds the mouse has spent on an edge: crossing it on the way to a menu moves nothing. */
  private leant = 0;
  private leantAt = 0;
  private brink(ms: number) {
    const q = this.rim,
      dt = Math.min(0.1, (ms - this.leantAt) / 1000);
    this.leantAt = ms;
    if (!q || S.opts.edge === false || this.pilot.on || this.box !== null) return;
    // Over a menu only the very last pixels count.
    const w = q.map ? RIM : 2,
      push = (v: number, size: number) => (v < w ? 1 : v >= size - w ? -1 : 0),
      x = push(q.x, innerWidth),
      y = push(q.y, innerHeight);
    if (!x && !y) {
      this.leant = 0;
      return;
    }
    this.leant += dt;
    if (this.leant < 0.18) return;
    const v = 760 * dt * Math.min(1, (this.leant - 0.18) * 2.5) * (x && y ? 0.75 : 1);
    this.pan(x * v, y * v);
    // The ground slides under a mouse that does not move: what the tool shows has to follow.
    if (S.tool) {
      const i = this.hook(S.tool, this.pick(q.x, q.y));
      if (this.drafting && this.planner.move(i)) notify();
      this.setHover(i);
    }
  }
  resizeBrush(d: number) {
    S.edit.size = Math.min(MAX_BRUSH, Math.max(1, S.edit.size + d));
    this.dirty.over = true;
    notify();
  }
  /** The view is being turned by hand. */
  private orbiting = false;
  /** Angle of the eye above the horizon: the usual one, the one asked for, the one of this picture. */
  private static readonly TILT = Math.atan2(100, 130);
  private tiltTo = View.TILT;
  private tilt = View.TILT;
  /** Turns the view around what is in the middle of the screen, and lowers or raises the eye. */
  private orbit(dx: number, dy: number) {
    this.yawTo -= dx * 0.0065;
    this.yaw = this.yawTo;
    this.tiltTo = Math.min(1.5, Math.max(0.3, this.tiltTo + dy * 0.005));
  }
  /** Straight again: the nearest of the four usual views. */
  private square() {
    const q = Math.PI / 2,
      from = Math.PI / 4;
    this.yawTo = Math.round((this.yawTo - from) / q) * q + from;
    this.tiltTo = View.TILT;
  }
  rotate(d: number) {
    this.yawTo += (d * Math.PI) / 2;
  }
  /** Cells under the hand since the button went down, for lines drawn freely. */
  private trail: number[] = [];
  private setHover(i: number) {
    if (i !== this.hover) {
      if (this.drag && i >= 0) extend(this.trail, cx(i), cy(i));
      if (this.drag && (cx(i) !== this.drag.x || cy(i) !== this.drag.y)) this.pinned = -1;
      this.hover = i;
      this.dirty.over = true;
    }
  }

  // --- render loop ---
  private jostled = 0;
  /** Seconds since the last picture. */
  private lapse = 0;
  private moveActors(t: number, sec: number) {
    const n = this.actors.map(() => 0),
      wide = this.zoom > 75;
    this.mark.visible = false;
    this.wet = [];
    this.tools.begin();
    this.people.begin(
      sec,
      this.cell,
      this.pilot.on ? { x: this.pilot.cam.position.x, z: this.pilot.cam.position.z } : null,
    );
    this.walls.begin();
    this.contact.begin(Math.min(0.1, Math.max(0, sec - this.jostled)) * Math.max(1, Math.min(3, this.beat)));
    this.access.begin();
    this.people.cold = Math.min(1, Math.max(0, (13 - S.weather.temp) / 14));
    this.held = [];
    // Vehicles first, moving and parked: people keep clear of where they are on this picture, not of where they were on the last one.
    this.traffic.hurdle = this.pilot.hurdle;
    this.kept.clear();
    for (const g of S.wild.gatherings) if (g.way && t > g.at - TICKS_PER_HOUR) for (const i of g.way) this.kept.add(i);
    for (const s of S.wild.sights) if (shutNow(s, t)) for (const i of shutBy(s)) this.kept.add(i);
    this.traffic.shut = this.seats.size || this.kept.size ? this.closed : null;
    stands.feast = this.traffic.shut;
    this.traffic.blocks = blocks(this.paving);
    stands.close(kept(this.traffic.blocks));
    for (const [k, id, x, z, a, pitch, lean] of this.pilot.actors()) this.actor(n, k, id, x, z, a, pitch, lean);
    this.traffic.gaze = {
      x: this.pilot.on ? this.pilot.cam.position.x : this.target.x,
      z: this.pilot.on ? this.pilot.cam.position.z : this.target.z,
      r: this.pilot.on ? 40 : this.zoom * 2 + 14,
    };
    this.traffic.update(
      t,
      sec,
      this.zoom,
      (k, id, x, z, a, pitch, lean, up) => this.actor(n, k === HGV ? 1 : k, id, x, z, a, pitch, lean, up),
      this.beat,
      (x, z) => this.sight.has(x, this.lift, z),
    );
    this.standing(n);
    this.actors.forEach((a, k) => {
      if (k) a.count = n[k];
    });
    this.survey();
    // People step aside for each other before anybody is drawn.
    const walkers: (Walker & { tr: Journey; was: number; p: Paced })[] = [],
      // Children by the hand: they walk beside their parent, on the side of the houses.
      led: Journey[] = [];
    if (!wide)
      for (const tr of S.trips.values()) {
        if (tr.m || tr.rest || inside(tr) || tr.i === this.pilot.who) continue;
        if (guide(S.trips, tr)) {
          led.push(tr);
          continue;
        }
        // Far out of the picture: no need to know exactly where.
        const by = this.along(tr, tr.e / (tr.L || 1));
        if (!this.sight.has(by.x, this.lift, by.z, 2.2) && S.follow !== tr.i && S.agent?.id !== tr.i) continue;
        const p = this.pace(tr, tr.e, tr.side);
        if (!this.sight.has(p.x, this.lift, p.z, 0.3) && S.follow !== tr.i && S.agent?.id !== tr.i) continue;
        walkers.push({ id: tr.i, x: p.x, z: p.z, a: p.a, side: tr.side, tr, was: tr.side, p });
      }
    this.lapse = Math.min(0.1, Math.max(0, sec - this.jostled));
    this.tread.begin(this.lapse * Math.min(3, this.beat));
    jostle(walkers, this.lapse * Math.min(2, this.beat));
    this.jostled = sec;
    if (!wide)
      for (const { tr, side, was, p: q } of walkers) {
        tr.side = side;
        const p = side === was ? q : this.pace(tr, tr.e, side),
          street = p.off < 0.27;
        this.tread.mark(tr.i, p.x, p.z, p.a, tr.t);
        if (street && !this.solid) this.traffic.meet(p.x, p.z);
        this.actor(n, 0, tr.i, p.x, p.z, p.a, 0, 0, 0, tr.y ? CHILDHOOD : 1);
        const [sin, cos] = [Math.sin(p.a), Math.cos(p.a)];
        if (tr.h && this.zoom < 45 && !this.pilot.on)
          this.held.push(p.x, this.yRoad(p.x, p.z), p.z, p.a, tr.i, tr.h, tr.y ? CHILDHOOD : 1);
        // Out with the dog, a step ahead on the leash.
        if (tr.o) this.life.zoo.leads.push(p.x + cos * 0.08 + sin * 0.13, p.z - sin * 0.08 + cos * 0.13, p.a, tr.i, 1);
      }
    const hands = new Map<number, number>();
    for (const tr of led) {
      const by = guide(S.trips, tr)!,
        k = hands.get(by.i) ?? 0,
        p = this.pace(by, by.e, by.side),
        // The first on one side, the second on the other, the next ones behind.
        off = k % 2 ? -0.062 : 0.062,
        late = 0.012 + (k >> 1) * 0.09,
        x = p.x - Math.cos(p.a) * off - Math.sin(p.a) * late,
        z = p.z + Math.sin(p.a) * off - Math.cos(p.a) * late;
      hands.set(by.i, k + 1);
      this.tread.mark(tr.i, x, z, p.a, tr.t);
      this.actor(n, 0, tr.i, x, z, p.a, 0, 0, 0, TODDLER);
    }
    if (!wide) this.board(n);
    this.crowd(n, wide);
    if (!wide && !this.wasUnder) seaside(this, this.life, this.bather);
    if (!this.wasUnder) this.alps.update(this.lap, this.bather);
    if (!this.wasUnder) this.rambles.update(this.bather);
    this.cataracts.update(this.target.x, this.target.z, this.zoom);
    if (!wide && !this.wasUnder) this.legends.people(this.bather, this.larger * FOLK);
    if (this.rides.size) this.park();
    this.people.end();
    this.tools.end();
    this.protect();
    this.contact.end();
    this.life.umbrellas(this.wet);
    this.life.loads(this.held);
    this.beams.count = this.shine;
    this.beams.instanceMatrix.needsUpdate = true;
    (this.beams.material as T.MeshBasicMaterial).opacity = Math.max(0, uni.night.value - 0.25) * 0.75;
    this.shine = 0;
    this.tune(n);
    this.actors.forEach((a, k) => {
      a.count = n[k];
      a.instanceMatrix.needsUpdate = true;
      if (a.instanceColor) a.instanceColor.needsUpdate = true;
    });
  }
  /** Places one walker or vehicle, in its own colours. */
  private actor(
    n: number[],
    k: number,
    id: number,
    x: number,
    z: number,
    a: number,
    pitch: number,
    lean: number,
    up = 0,
    size = 1,
  ) {
    if (n[k] >= this.actors[k].instanceMatrix.count || size <= 0) return;
    if (k && this.traffic.shut && this.closed(x, z)) return;
    // Out of the picture: nothing to draw, unless it is being followed.
    if (!(this.sight.has(x, this.lift, z, 0.15) && this.sight.ahead(x, z)) && S.follow !== id && S.agent?.id !== id)
      return;
    if (!k) ({ x, z, a } = this.feet(id, x, this.yRoad(x, z) + up, z, a));
    else if (this.pilot.on) {
      const s = this.pilot.street.moved(id, x, z);
      if (s) [x, z, a] = [x + s.x, z + s.z, a + s.a];
    }
    const big = Math.max(0.01, size) * this.larger * (k === 3 || k === 4 || k >= this.idle ? 1 : CARS),
      blow = k ? this.shock.lift(x, z) : null,
      y = this.yRoad(x, z) + up + (blow?.up ?? 0);
    if (blow) {
      pitch += blow.pitch;
      lean += blow.roll;
    }
    if (!k) {
      const t = S.trips.get(id),
        look = this.clothes(id, !!(t?.w || t?.y), commutes(id, t));
      if (/rain|drizzle|hail/.test(S.weather.kind) && id % 4 && this.zoom < 40) this.wet.push(x, y, z, a, id);
      const child = t?.w ? TODDLER : t?.y ? CHILDHOOD : 1;
      if (!this.folks(id, look, x, y - 0.02, z, a, atDoor(t) ? 'door' : undefined, STAND, child))
        this.body(id, look, x, y - 0.012, z, a, t?.w ? SMALL : 1);
      if (id && !this.pilot.on && (S.follow === id || S.agent?.id === id)) this.circle(id, x, y, z);
      return;
    }
    // Below zero: at rest, nobody inside. It looks exactly as it does on the road.
    const who = Math.abs(id),
      firm = k === 1 && isLorry(who) ? S.haulers.find((h) => h.id === haulerOf(who)) : undefined,
      yard = k === 1 && isTruck(who) ? (S.builders.find((f) => f.id === firmOfTruck(who)) ?? GUESTS) : undefined,
      model = yard ? bodyOfTruck(who) : firm ? bodyOf(who, firm.order) : 'sedan',
      still = k >= this.idle ? k - this.idle + 3 : 0,
      // Somebody in the saddle, or a machine that waits.
      ridden = !still && (k === 3 || k === 4),
      // Some have a scooter where others have a bicycle; those the town lends are all the same.
      kicked = (k === 3 || still === 3) && kicks(who) && !S.trips.get(id)?.r;
    const own = k === 1 && !firm && !yard ? this.carOf(who, x, z) : null,
      near = own?.kind ?? model;
    if (k && this.pilot.on && isCar(near) && this.ride(still || k, id, x, y, z, a, pitch, lean, near, own?.colour))
      return;
    if (k && k !== 3 && id >= 0 && !still) this.beam(x, y, z, a, big);
    // Cars follow the technology of the town they drive in, a few more with each generation.
    if (k === 1) {
      if (near === 'volt') k = 5;
      else if (near !== 'sedan') k = 5 + FLEET.indexOf(near);
    }
    this.m4.compose(
      this.v.set(x, y, z),
      this.q.setFromEuler(this.eu.set(pitch, a, lean, 'YXZ')),
      this.s3.setScalar(big),
    );
    if (kicked) k = this.idle + (still ? 3 : 2);
    if (n[k] >= this.actors[k].instanceMatrix.count) return;
    this.actors[k].setMatrixAt(n[k], this.m4);
    if (this.close && !still) this.roll(k, n[k], id, x, z, a, big);
    this.c.setHSL(hash(who), 0.12 + hash(who + 9) * 0.55, 0.16 + hash(who + 4) * 0.45);
    if (kicked) this.c.setHSL(hash(who), hash(who + 9) * 0.5, 0.12 + hash(who + 4) * 0.7);
    else if (k === 3 || still === 3) {
      if (still ? !who : S.trips.get(id)?.r) this.c.set(SHARED).offsetHSL(0, 0, (hash(who) - 0.5) * 0.05);
    } else if (k === 1 || k > 3)
      this.c.set(
        yard
          ? (HAUL_HUES[yard.hue] ?? '#e8b23a')
          : firm
            ? HAUL_HUES[firm.hue]
            : (own?.colour ?? PAINT[Math.floor(hash(who + 5) * PAINT.length)]),
      );
    if (k === 2) this.c.set('#fff');
    if (ridden) this.rider(id, kicked ? 'kick' : k === 3 ? 'ride' : 'moto', x, y, z, a, pitch, lean);
    this.actors[k].setColorAt(n[k], this.c);
    this.actorIds[k][n[k]++] = id;
    if (id && !this.pilot.on && (S.follow === id || S.agent?.id === id)) this.circle(id, x, y, z);
  }
  /** Factor for people and vehicles alike when the camera draws back, so that they stay visible and in proportion. */
  get larger() {
    return this.pilot.on ? 1 : Math.max(1, Math.min(1.45, this.zoom / 22));
  }
  /** The people of the map with real bodies: see crowd.ts. */
  people!: Crowd;
  /** What somebody wears right now. */
  private worn = new Map<number, { n: number; d: Dress }>();
  /** Whoever rides leans with the machine, feet on the pedals and hands on the bar. */
  private rider(id: number, act: Astride, x: number, y: number, z: number, a: number, pitch: number, lean: number) {
    if (!this.body(id, this.clothes(id, false, commutes(id, S.trips.get(id))), x, y, z, a, 1, act, pitch, lean)) return;
    if (act === 'ride' && this.pushed < this.cranks.instanceMatrix.count) {
      // The machine is where `m4` left it; its pedals follow the feet.
      this.push.makeRotationX(this.people.stroke(id) * Math.PI * 2).setPosition(0, CRANK.y, CRANK.z);
      this.cranks.setMatrixAt(this.pushed, this.push.premultiply(this.m4));
      this.cranks.setColorAt(this.pushed++, WHITE);
    }
    const o = this.people.crown(id);
    if (o) this.casks.push([o.x, o.y, o.z, o.q, o.size, act === 'moto' ? 1 : 0, id]);
  }
  private push = new T.Matrix4();
  /** Helmets of this picture: place, heading, size of the head, model, owner. */
  private casks: [number, number, number, T.Quaternion, number, number, number][] = [];
  private helmets!: T.InstancedMesh[];
  private cranks!: T.InstancedMesh;
  private pushed = 0;
  private protect() {
    const n = [0, 0];
    for (const [x, y, z, q, size, k, id] of this.casks) {
      const m = this.helmets[k];
      if (n[k] >= m.instanceMatrix.count) continue;
      this.m4.compose(this.v.set(x, y, z), q, this.s3.setScalar(size));
      m.setMatrixAt(n[k], this.m4);
      m.setColorAt(n[k]++, this.c.set(PAINT[Math.floor(hash(Math.abs(id) + 31) * PAINT.length)]));
    }
    this.casks.length = 0;
    this.cranks.count = this.pushed;
    this.cranks.instanceMatrix.needsUpdate = true;
    this.pushed = 0;
    this.helmets.forEach((m, k) => {
      m.count = n[k];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }
  /** The same person for the bodies around the player. */
  private garb(id: number, dress: Dress) {
    return { kind: dress.kind, woman: dress.woman, dress, worn: against(id, dress.kind, '', this.people.cold) };
  }
  /** Somebody known only by their trade: a builder, a fireman. */
  private trades = new Map<string, Dress>();
  private trade(id: number, kind: Kind): Dress {
    const key = kind + id;
    let d = this.trades.get(key);
    if (!d) {
      if (this.trades.size > 3000) this.trades.clear();
      d = { ...dressOf(id, undefined, false), kind };
      this.trades.set(key, d);
    }
    return d;
  }
  clothes(id: number, young = false, atWork = false, off = false): Dress {
    const l = S.looks.get(id) ?? 0,
      n = l * 8 + +young + +atWork * 2 + +off * 4,
      had = this.worn.get(id);
    if (had?.n === n) return had.d;
    const w = l ? wearOf(l) : undefined,
      q = young
        ? { woman: w?.woman ?? id % 2 === 0, garb: 'pupil' as const, means: w?.means ?? 1, age: 0 as const }
        : w,
      d = dressOf(id, off && q ? { ...q, garb: 'plain' } : q, atWork);
    if (this.worn.size > 6000) this.worn.clear();
    this.worn.set(id, { n, d });
    return d;
  }
  // --- What is solid ------------------------------------------------------------------------------
  /** Everything that stands in the street and everybody in it: see contact.ts. */
  readonly contact = new Contact(
    (x, z) => this.walls.solid(x, z),
    (x, z) => this.walls.aside(x, z),
    (x, z) => this.rooted(x, z),
  );
  private roots = new Map<number, Hull[]>();
  /** Trunks of a cell, measured once until the ground changes. */
  private rooted(x: number, z: number): readonly Hull[] {
    if (!inMap(x, z)) return [];
    const i = idx(x, z);
    let l = this.roots.get(i);
    if (!l) {
      l = [];
      if (S.tree[i] && !S.road[i] && !S.at[i])
        for (let k = 0, n = this.stems(i); k < n; k++) {
          const [tx, tz] = this.trunk(i, k);
          l.push({ x: tx, z: tz, a: 0, long: 0.014, wide: 0.014, y: this.yAt(tx, tz) - 0.1, tall: 0.5 });
        }
      this.roots.set(i, l);
    }
    return l;
  }
  private hard: T.InstancedMesh[] = [];
  /** Writes down where vehicles have just gone, and what the last picture left standing: everybody is kept out of it. */
  private survey() {
    // Gates come with the models of the buildings, after the streets.
    if (this.frames % 60 === 0 && this.gated !== stands.gates) this.putLamps();
    if (this.frames % 90 === 0 || !this.hard.length) {
      this.roots.clear();
      this.hard = this.scene.children.filter((o) => o.userData.hard) as T.InstancedMesh[];
    }
    this.pilot.fell();
    this.contact.clear();
    if (!this.solid) return;
    const R = this.pilot.on ? 12 : this.zoom * 1.8 + 3,
      { x, z } = this.pilot.on ? this.pilot.cam.position : this.target;
    for (const m of this.hard) for (const h of placed(m, x, z, R)) this.contact.add(h);
    for (const [, r] of this.rides) this.contact.add({ ...bulkOf(r.s, r.x, r.z), y: r.s.group.position.y });
    for (const o of this.pilot.hurdle)
      this.contact.add({ x: o.x, z: o.z, a: o.a, long: o.l, wide: o.w, y: this.yRoad(o.x, o.z), tall: 0.2 });
  }
  /** What goes through what on this picture: see audit.ts. */
  audit(R = 12) {
    const { x, z } = this.target;
    return audit(
      this.hard,
      this.contact,
      // A garage door is a hole in the wall for as long as somebody drives through it.
      (X, Z) =>
        this.walls.solid(X, Z) && !this.traffic.doors.some(([u, w]) => Math.abs(u - X) + Math.abs(w - Z) < 0.35),
      (X, Z) => this.yRoad(X, Z),
      ...([x, z, R] as const),
    );
  }
  /** Every way in and out of a parking place around here that a wall bars. */
  drill(R = 12) {
    return this.traffic.drill(
      ...([this.target.x, this.target.z, R] as const),
      (X, Z) => this.walls.solid(X, Z, true),
      (X, Z) => this.poles(X, Z, 0.5),
    );
  }
  /** Points of the screen one cell takes. */
  get cell() {
    return this.pilot.on ? 400 : (innerHeight * this.r.getPixelRatio()) / this.zoom;
  }
  /** Seen from high above a body is a dot: nobody could tell. */
  private get solid() {
    return !this.wasUnder && (this.pilot.on || this.zoom < 45);
  }
  /** Where the feet of somebody really are, when the game wants them there. */
  private feet(id: number, x: number, y: number, z: number, a: number, act?: string, lying = 0) {
    if (!this.solid) return { x, y, z, a };
    const h = this.pilot.on ? this.pilot.street.at(id) : undefined;
    if (h) {
      this.contact.sit(id, h.x, y, h.z, h.a);
      this.traffic.meet(h.x, h.z);
      return { x: h.x, y: this.yRoad(h.x, h.z) + (h.down ? 0.008 : -0.012), z: h.z, a: h.a };
    }
    if (lying || id === this.pilot.who || (act && SEATED_ACTS.has(act))) {
      this.contact.sit(id, x, y, z, a);
      return { x, y, z, a };
    }
    const s = this.contact.step(id, x, y, z, a),
      from = this.yRoad(x, z);
    // Drivers see them where they really stand.
    this.traffic.meet(s.x, s.z);
    // On a plot the ground is flat; in the street it goes with the slope and the kerb.
    return { x: s.x, y: Math.abs(y - from) < 0.08 ? y + this.yRoad(s.x, s.z) - from : y, z: s.z, a: s.a };
  }
  private body(
    id: number,
    look: Dress | Kind,
    x: number,
    y: number,
    z: number,
    a: number,
    size = 1,
    act?: Deed,
    lying = 0,
    roll = 0,
  ) {
    if (!lying && this.pilot.on && this.pilot.street.at(id)?.down) lying = -Math.PI / 2;
    const big = this.larger,
      d = typeof look === 'string' ? this.trade(id, look) : look;
    return this.people.put(id, d, x, y, z, a, size * big, act, lying, this.beat, roll);
  }
  /** The ring on the ground around whoever is followed. */
  private circle(id: number, x: number, y: number, z: number) {
    if (this.pilot.on) return;
    this.mark.position.set(x, y + 0.03, z);
    this.mark.scale.setScalar(1 + Math.sin(performance.now() / 180) * 0.15 + this.zoom / 40);
    this.mark.visible = true;
    if (S.follow === id) this.target.lerp(this.v.set(x, 1, z), 0.12);
  }
  /** Pools of light that vehicles push ahead of them, at night. */
  private beams!: T.InstancedMesh;
  private shine = 0;
  beam(x: number, y: number, z: number, a: number, big: number) {
    if (uni.night.value < 0.25 || this.zoom > 60 || this.shine >= this.beams.instanceMatrix.count) return;
    this.m4.compose(
      this.v.set(x + Math.sin(a) * 0.13 * big, y + 0.012, z + Math.cos(a) * 0.13 * big),
      this.q.setFromEuler(this.eu.set(0, a, 0, 'YXZ')),
      this.s3.setScalar(big),
    );
    this.beams.setMatrixAt(this.shine++, this.m4);
  }
  /** The car of a resident: its model follows the technology of the town, its colour their taste. */
  carOf(who: number, x: number, z: number): { kind: VehicleKind | 'volt'; colour: string } {
    const q = S.owner[idx(Math.floor(x), Math.floor(z))],
      gen = q ? genOf(S.cities[q - 1]?.tech.done ?? []) : 0,
      n = S.looks.get(who),
      wear = n ? wearOf(n) : undefined,
      own = vehicleOf(hash(who * 1.7 + 2), wear),
      // The vans of the firms stay what they are.
      kind = gen > 1 && !hueOf(own, 0, wear) && hash(who * 3.1) < (gen - 1) * 0.22 ? 'volt' : own;
    return {
      kind,
      colour: (kind !== 'volt' && hueOf(kind, hash(who + 11), wear)) || PAINT[Math.floor(hash(who + 5) * PAINT.length)],
    };
  }
  /** Detailed vehicles for the nearest ones, taken back once they are gone. */
  private rides = new Map<string, { s: Saloon | Cycle | Coach; x: number; z: number; v: number; seen: number }>();
  private ride(
    k: number,
    id: number,
    x: number,
    y: number,
    z: number,
    a: number,
    pitch: number,
    roll: number,
    kind: CarKind,
    colour = '#fff',
  ) {
    const c = this.pilot.cam.position,
      d = Math.hypot(x - c.x, z - c.z),
      most = this.scenery ? [0, 3, 7, 12][this.scenery.level] : 0,
      // Nobody rides a detailed bicycle without a body of their own.
      two = k > 2;
    // Someone may own a car and a bicycle, both parked nearby; the bicycles of the town belong to nobody.
    const own = id ? `${id}/${two ? 2 : 1}` : `${x.toFixed(2)},${z.toFixed(2)}`;
    let r = this.rides.get(own);
    if (two && !this.pilot.bodies) return false;
    if (d > (r ? 4 : 3.4) || (!r && this.rides.size >= most)) return false;
    if (!r) {
      const n = Math.abs(id);
      r = {
        s: k === 1 ? new Saloon(kind, colour) : k === 2 ? new Coach(n) : new Cycle(n, k === 4),
        x,
        z,
        v: 0,
        seen: 0,
      };
      this.rides.set(own, r);
      this.scene.add(r.s.group);
    }
    // The helmet is on a head, or nowhere.
    if (r.s instanceof Cycle) r.s.worn(id > 0);
    const now = performance.now() / 1000,
      dt = Math.min(0.1, Math.max(0.001, now - this.rolled)),
      step = Math.hypot(x - r.x, z - r.z);
    r.v += (Math.min(3, step / dt) - r.v) * Math.min(1, dt * 12);
    r.s.update({ x, y, z, a, pitch, roll, v: r.v, steer: -roll * 0.5 }, dt, r.v < 0.05);
    r.x = x;
    r.z = z;
    r.seen = this.frames;
    // A negative number: parked, nobody inside.
    if ((two || d < 1.8) && this.pilot.bodies && id > 0) {
      const at = r.s.driver();
      const drawn = this.cast.put(
        {
          key: `d${id}`,
          ...this.garb(id, this.clothes(id)),
          self: { ...at.hands, feet: (at as Hold).feet, seen: true },
          eye: at.eye,
        },
        at.seat.x,
        at.seat.y,
        at.seat.z,
        a,
        1,
        two ? ASTRIDE : SEATED,
        d,
      );
      r.s.group.visible = drawn || !two;
      if (two && !drawn) return false;
    }
    return true;
  }
  /** Time of the last picture, for wheels and pedals. */
  private rolled = 0;
  private park() {
    this.rolled = performance.now() / 1000;
    for (const [id, r] of this.rides)
      if (!this.pilot.on || r.seen < this.frames - 1) {
        r.s.dispose();
        this.rides.delete(id);
      }
  }
  /** Draws somebody near the player with a real body. False: the crowd will do. */
  private folks(
    id: number,
    look: Dress | Kind,
    x: number,
    y: number,
    z: number,
    a: number,
    act?: string,
    o = STAND,
    size = 1,
  ) {
    const c = this.pilot.cam.position;
    return (
      this.pilot.bodies &&
      this.pilot.on &&
      // Gestures are drawn with their tools, by the crowd.
      !(act && isGesture(act)) &&
      this.cast.put(
        { key: `p${id}`, ...this.garb(id, typeof look === 'string' ? this.trade(id, look) : look), act },
        x,
        y,
        z,
        a,
        size,
        o,
        Math.hypot(x - c.x, z - c.z),
      )
    );
  }
  private tread = new Steps();
  private access = new Access(
    (b, from, to) => this.walls.way(b, from, to),
    (b, from, to) => this.walls.sees(b, from, to),
  );
  /** Buildings in the picture a moment ago: only there can people be seen coming out. */
  private watched = new Set<number>();
  /** Place and heading of somebody on foot after `e` cells, along the pavement, from one door to the other. */
  private pace(tr: Journey, e: number, side: number): Paced {
    // Between the kerb and the plots, shoulders included: nobody walks on the garden walls.
    const way = planOf(tr),
      lane = (s: number) => s * Math.min(0.455, LINE - 0.03 + hash(tr.i) * 0.07 + side * (s < 0 ? -1 : 1)),
      [A, B] = (tr.doors ??= [tr.f, tr.t].map((id) => {
        const b = id ? S.buildings.get(id) : undefined;
        return b ? doorOf(b) : null;
      })),
      last = this.tread.last(tr.i),
      at = (d: number) => {
        const { d: q, s } = whereabouts(way, Math.max(0, Math.min(tr.L, d))),
          p = this.along(tr, q / (tr.L || 1)),
          off = lane(s);
        let x = p.x - Math.cos(p.a) * off,
          z = p.z + Math.sin(p.a) * off;
        for (const [o, gone] of [
          [A, q],
          [B, tr.L - q],
        ] as const) {
          if (!o) continue;
          const reach = Math.min(tr.L / 2, Math.max(0.5, Math.hypot(o.x - p.x, o.z - p.z)));
          if (gone >= reach) continue;
          const u = gone / reach,
            w = u * (2 - u);
          x = o.x + (x - o.x) * w;
          z = o.z + (z - o.z) * w;
        }
        return { x, z, a: p.a };
      };
    // Whoever was already outside starts from there, not from the door.
    if (last && tr.e < 0.05 && !tr.from) tr.from = { x: last.x, z: last.z, a: last.a };
    const p = at(e),
      q = at(Math.min(tr.L, e + 0.04)),
      o = at(Math.max(0, e - 0.04)),
      far = Math.hypot(q.x - o.x, q.z - o.z),
      late = tr.from ? Math.max(0, 1 - e / 0.6) : 0,
      mid = this.along(tr, whereabouts(way, e).d / (tr.L || 1));
    if (tr.from && late) {
      p.x += (tr.from.x - p.x) * late;
      p.z += (tr.from.z - p.z) * late;
    }
    return {
      x: p.x,
      z: p.z,
      a: far > 0.01 ? Math.atan2(q.x - o.x, q.z - o.z) : p.a,
      // Distance to the middle of the street: below a quarter of a cell, one is among the cars.
      off: Math.max(Math.abs(p.x - mid.x), Math.abs(p.z - mid.z)),
    };
  }
  /** Drivers walk to their car before it starts, and from it to the door once it has stopped. */
  private board(n: number[]) {
    if (this.zoom > 45) return;
    for (const j of S.trips.values()) {
      const u = boarding(j);
      if (u === null) continue;
      const b = S.buildings.get((j.age < 0 ? j.f : j.t) ?? 0),
        s = b && (j.age < 0 ? stands.where(keyOf(j.i, j.m), b.id) : j.ends?.to);
      if (!b || !s) continue;
      const d = doorOf(b),
        out = j.age < 0 ? 0 : Math.PI;
      // Parked in another street: nobody cuts through the houses to get there.
      if (Math.hypot(s.x - d.x, s.z - d.z) > b.n / 2 + 1.4) continue;
      const far = Math.hypot(s.x - d.x, s.z - d.z);
      if (reach(j, far)) continue;
      const // To the door of the car, on the side one comes from; right up to a bicycle.
        side =
          j.m === 1 || j.m === 5 ? (Math.cos(s.a) * (d.x - s.x) - Math.sin(s.a) * (d.z - s.z) < 0 ? -0.115 : 0.115) : 0,
        [X, Z] = [s.x + Math.cos(s.a) * side, s.z - Math.sin(s.a) * side],
        // The last second: they turn, bend and slide in behind the wheel, or the same the other way round.
        w = Math.min(1, u),
        x = d.x + (X - d.x) * w,
        z = d.z + (Z - d.z) * w;
      if (u > 1) {
        const v = u - 1,
          k = v * v * (3 - 2 * v),
          px = X + (s.x - X) * k * 0.75,
          pz = Z + (s.z - Z) * k * 0.75;
        this.body(
          j.i,
          this.clothes(j.i),
          px,
          this.yRoad(px, pz) - 0.012 - k * 0.02,
          pz,
          s.a,
          1,
          v > 0.35 ? 'sit' : undefined,
        );
        continue;
      }
      this.tread.mark(j.i, x, z, 0, j.t);
      this.actor(n, 0, j.i, x, z, Math.atan2(s.x - d.x, s.z - d.z) + out, 0, 0);
    }
  }
  /** Everything on wheels that waits for its owner. */
  private standing(n: number[]) {
    if (this.wasUnder) return;
    const R = this.zoom * 1.8 + 4,
      // Bicycles of the town: the server counts them where they are going. Here each one waits for its rider.
      coming = new Map<number, number>();
    for (const j of S.trips.values())
      for (const q of [j, j.next]) if (q?.r && q.t && !(q === j && j.rest)) coming.set(q.t, (coming.get(q.t) ?? 0) + 1);
    for (const [key, at] of S.rest) {
      if (key < 0 && coming.get(at)) {
        coming.set(at, coming.get(at)! - 1);
        continue;
      }
      const j = key > 0 ? S.trips.get(key >> 3) : undefined,
        b = S.buildings.get(j ? ((j.rest ? j.t : j.f) ?? at) : at);
      if (!b || Math.abs(b.x - this.target.x) + Math.abs(b.y - this.target.z) > R) continue;
      const s = stands.where(key, at);
      if (!s) continue;
      const kind = kindOf(key),
        // A car park has floors; along the street the ground decides.
        up = s.y === undefined ? 0 : this.yBase(b.x, b.y, b.n) + s.y - this.yRoad(s.x, s.z);
      this.actor(
        n,
        kind === 1 || kind === 5 ? 1 : kind === 3 ? this.idle : this.idle + 1,
        -ownerOf(key),
        s.x,
        s.z,
        s.a,
        0,
        0,
        up,
      );
    }
  }
  /** Models without a rider: bicycle, then motorbike. */
  private readonly idle = 5 + FLEET.length; // Then a scooter with somebody on it, and one on its stand.
  /** One more figure, drawn in its own colours: on the sand, in the water, after game. */
  private bather: Figure = (id, x, y, z, a, gait, size, rx, deed) => {
    const tall = size / (this.larger * FOLK),
      act = deed ?? (gait === GAIT.stand ? 'idle' : undefined),
      // Nobody skis in uniform, nor in a suit.
      look = this.clothes(id, tall < 0.9, false, !!deed);
    ({ x, y, z, a } = this.feet(id, x, y, z, a, act, rx));
    this.body(id, look, x, y, z, a, tall < 0.9 ? 1 : tall, act, -rx);
  };
  /** What walkers carry, see `Life.loads`. */
  private held: number[] = [];
  /** Answers already heard, so that each is played once. */
  private answered = new Map<number, string>();
  private seats = new Map<number, Seats>();
  /** The street is closed where people listen to the mayor: nothing drives through them. */
  /** Streets kept for a feast at this moment: read once per picture, asked for by everybody on the road. */
  private kept = new Set<number>();
  private closed = (x: number, z: number) => {
    if (this.kept.size && this.kept.has(idx(Math.floor(x), Math.floor(z)))) return true;
    for (const [id, s] of this.seats) {
      const b = S.buildings.get(id);
      if (!b) continue;
      const a = this.facing(b),
        [u, v] = [x - b.x - b.n / 2, z - b.y - b.n / 2];
      if (shut(u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), s.all, b.n)) return true;
    }
    return false;
  };
  /** Platforms in the picture tonight, with the mayor on them. Who is up there, and what each square is doing. */
  private speakers(near: Set<number>) {
    const who = new Set<number>(),
      at = new Map<number, Moment>(),
      l: [number, number, number, number][] = [];
    for (const c of S.cities) {
      const s = c.charter.speech;
      if (!s) continue;
      const m = moment(s, S.tick);
      if (!m.up) continue;
      const b = [...S.buildings.values()].find((q) => q.type === 'hall' && q.city === c.id);
      if (!b || !near.has(b.id)) continue;
      at.set(b.id, m);
      const rot = this.facing(b),
        d = platform(b.n),
        x = b.x + b.n / 2 + Math.sin(rot) * d,
        z = b.y + b.n / 2 + Math.cos(rot) * d,
        y = this.yBase(b.x, b.y, b.n) + 0.03;
      l.push([x, y, z, rot]);
      const key = `${s.at}:${m.part}`;
      if (m.part >= 0 && this.answered.get(c.id) !== key) {
        this.answered.set(c.id, key);
        fire('noise', [{ k: 'answer', x, y: z, r: m.share / 100 }]);
      }
      if (!m.on) continue;
      const id = s.who || -(9e6 + c.id),
        X = x - Math.sin(rot) * 0.015,
        Z = z - Math.cos(rot) * 0.015,
        look = this.clothes(id),
        act = m.talks ? 'speak' : 'idle';
      who.add(id);
      if (!this.folks(id, look, X, y + 0.042, Z, rot, act)) this.body(id, look, X, y + 0.042, Z, rot, 1, act);
    }
    this.life.podiums(l);
    return { who, at };
  }
  /** Place of everybody who queues, as drawn: they step forward when the first one goes in. */
  private queued = new Map<number, number>();
  /** Those who have arrived: in the park, on a terrace, at the protest, in the school yard. */
  private crowd(n: number[], wide: boolean) {
    const out = wide || this.wasUnder ? null : chase(this, this.life, this.bather, this.life.zoo.startle);
    const signs: Sign[] = [],
      l = S.crowd,
      // From very close, a gathering still belongs to a building whose corner is off the picture.
      R = Math.max(4, this.zoom * 1.5);
    if (wide || this.wasUnder) {
      this.outdoors.draw(true, 0);
      this.streets.draw(true, 0, signs);
      this.fair.draw(true, 0);
      this.play.draw(true);
      this.life.signs(signs);
      this.life.podiums([]);
      return;
    }
    // Gatherings are counted first, so that everybody has a place in the rows.
    const all = new Map<number, number>(),
      stood = new Map<number, number>(),
      waits = new Map<number, number>(),
      queued = new Map<number, number>(),
      near = new Set<number>(),
      // Places gained per picture: two a second.
      pace = this.lapse * 2;
    for (const b of S.buildings.values())
      if (Math.abs(b.x - this.target.x) + Math.abs(b.y - this.target.z) <= R) near.add(b.id);
    const rally = this.speakers(near);
    this.streets.gather();
    this.fair.gather();
    this.play.gather(near);
    for (const id of [...this.seats.keys()]) if (!rally.at.has(id)) this.seats.delete(id);
    for (const id of rally.at.keys()) {
      const came: number[] = [],
        passing: number[] = [];
      for (let i = 0; i < l.length; i += 3)
        if (l[i + 1] === id && !S.trips.has(l[i])) ((l[i + 2] & (YOUNG - 1)) === LISTENING ? came : passing).push(l[i]);
      const s = this.seats.get(id) ?? new Seats();
      s.fill([...came, ...passing].slice(0, HOLDS));
      this.seats.set(id, s);
    }
    for (let i = 0; i < l.length; i += 3)
      if ((l[i + 2] & (YOUNG - 1)) === 1 && !this.streets.out.has(l[i]))
        all.set(l[i + 1], (all.get(l[i + 1]) ?? 0) + 1);
    for (let i = 0; i < l.length; i += 3) {
      const id = l[i],
        b = S.buildings.get(l[i + 1]),
        young = l[i + 2] >= YOUNG,
        act = l[i + 2] & (YOUNG - 1),
        // Whatever brought them to the town hall, they listen as well.
        seats = this.seats.get(b?.id ?? -1),
        hears = !!seats;
      if (
        !b ||
        S.trips.has(id) ||
        id === this.pilot.who ||
        rally.who.has(id) ||
        out?.has(id) ||
        this.streets.out.has(id) ||
        this.fair.out.has(id) ||
        act === FISHING ||
        act === WATCHING ||
        (b.type === 'ski' && this.alps.away(id, b)) ||
        (b.type === 'trail' && this.rambles.away(id, b)) ||
        // Those who found no game go home the short way.
        (act === HUNTING && b.type === 'res') ||
        Math.abs(b.x - this.target.x) + Math.abs(b.y - this.target.z) > R
      )
        continue;
      if (seats && seats.at(id) < 0) continue;
      // On the rides of the fair: walking to a seat, or carried by it.
      const aboard = b.type === 'fair' && act !== 1 ? this.onRide(b, id, young) : null;
      if (aboard === 'seated') continue;
      // In a game, at a counter, in the line of the cinema: that place is known.
      const game =
        aboard ??
        (isGreen(b.type)
          ? act !== 7 && !young && !hears
            ? this.rests.at(b, id, this.lived)
            : undefined
          : act < 11 || act === IN_LINE
            ? this.play.spot(b, id, act)
            : undefined);
      if (game === null) continue;
      const k = b.n,
        // Up in the stands: one gets there out of sight.
        climbs = !!game && 'climb' in game && game.climb === true,
        rot = this.facing(b),
        c = Math.cos(rot),
        s = Math.sin(rot),
        r2 = hash(id * 1.7 + 3),
        walk = STROLL[b.type],
        open = !!walk || isGreen(b.type) || b.type === 'hall',
        play = act === 7 || (young && isGreen(b.type)),
        ticket = act === WAITING || (act === 3 && b.type === 'com') ? (waits.get(b.id) ?? 0) : -1,
        // The clinic calls one after the other; a shop only has a queue once two customers are looking around.
        turn = act === WAITING ? ticket : ticket - 2;
      if (ticket >= 0) waits.set(b.id, ticket + 1);
      const line = turn >= 0 && turn < 12;
      // The others are inside.
      if (turn >= 12) continue;
      // Everybody goes from one spot to the next and stops there a while: a bench, a friend, a shop window.
      let mx = 0,
        mz = 0,
        wx: number,
        wz: number,
        v = 0.17,
        every = 11 + r2 * 9;
      if ((act > 11 && act !== WAITING && !hears) || b.type === 'cabin') {
        // Hunters and hermits roam the woods around their cabin.
        [mx, mz, wx, wz, v, every] = [0, 0, 3.2, 3.2, 0.2, 26 + r2 * 20];
      } else if (isGreen(b.type)) wx = wz = k / 2 - BAND - 0.02;
      else if (walk && act !== 1) [mx, mz, wx, wz] = walk;
      else if (act === 8) [mz, wx, wz] = [k * 0.27, k * 0.42, k * 0.18];
      else if (act === 1) [mz, wx, wz, every] = [k / 2 + 0.42, 0.9, 0.36, 1e5];
      else [mz, wx, wz, every] = [k / 2 - 0.02, k * 0.43, 0.05, 24 + r2 * 30];
      if (play) [v, every] = [0.42, 2.6 + r2 * 2];
      const go = stroll(id, this.lived, every, wx, wz, v);
      let x = mx + go.x,
        z = mz + go.z;
      if (act === 1 || hears) {
        const q = seats ? seats.at(id) : (stood.get(b.id) ?? 0),
          at = seats ? place(q, seats.all, k) : rank(q, all.get(b.id) ?? 1, k);
        stood.set(b.id, q + 1);
        // In rows, but not on parade.
        x = at.x + (r2 - 0.5) * 0.03;
        z = at.z + (hash(id * 2.3) - 0.5) * 0.03;
      }
      // One walks around the pond of a square, not across it.
      if (isGreen(b.type) && !hears) [x, z] = aside(b, x, z);
      let face = go.a,
        still = !go.on;
      if (game) {
        ({ x, z, a: face } = game);
        still = true;
      }
      if (line) {
        const was = this.queued.get(id) ?? turn,
          at = was + Math.sign(turn - was) * Math.min(pace, Math.abs(turn - was)),
          p = inLine(Math.floor(at), k),
          q = inLine(Math.ceil(at), k);
        queued.set(id, at);
        x = p.x + (q.x - p.x) * (at % 1) + (r2 - 0.5) * 0.015;
        z = p.z + (q.z - p.z) * (at % 1);
        face = p.a + (r2 - 0.5) * 0.5;
        still = at === turn;
      }
      // Listeners turn towards whoever speaks.
      if (hears) face = Math.atan2(-x, platform(k) - z);
      const seen = this.tread.last(id),
        fresh = !seen && !this.watched.has(b.id),
        door = doorOf(b),
        foot = climbs && !this.play.seated.has(id) && !fresh && this.zoom < 45 ? this.play.stairs(b, id) : null,
        X0 = foot?.x ?? b.x + k / 2 + x * c + z * s,
        Z0 = foot?.z ?? b.y + k / 2 - x * s + z * c,
        // Through the door and around the furniture, never through the glass.
        bend =
          GATES[b.type] && this.zoom < 45
            ? this.access.into(b.id, id, [X0, Z0], fresh ? null : [seen?.x ?? door.x, seen?.z ?? door.z])
            : null;
      if (climbs && !bend && !this.play.seated.has(id)) {
        // Up the stairs behind the wall, and out among the seats.
        this.play.seated.add(id);
        this.tread.mark(id, b.x + k / 2 + x * c + z * s, b.y + k / 2 - x * s + z * c, face + rot, b.id);
        continue;
      }
      const goal = act === 1 && !hears ? rot + Math.PI : face + rot,
        at = this.tread.put(
          id,
          bend?.[0] ?? X0,
          bend?.[1] ?? Z0,
          goal,
          b.id,
          // Listeners come from the street, never through the platform.
          this.watched.has(b.id) && !hears ? door : null,
          young ? 1 : 0,
        ),
        // Benches, kiosks, flower tubs, bicycles: one walks around them. Those who play have their own place.
        real =
          game || bend
            ? at
            : this.feet(
                id,
                at.x,
                this.yRoad(at.x, at.z),
                at.z,
                at.a,
                still ? pastime(act, id, young, b.type) : undefined,
              ),
        { x: X, z: Z, a: dir } = real,
        steps = (game && !(climbs && !bend)) || bend ? this.play.footing(b, X, Z) : null,
        y =
          steps !== null
            ? steps
            : game
              ? this.yBase(b.x, b.y, k) + (game.y ?? 0.03)
              : open && act !== 1 && !hears
                ? this.yBase(b.x, b.y, k) + 0.03
                : Math.max(this.yBase(b.x, b.y, k) + 0.01, this.yRoad(X, Z) - 0.02),
        said = hears && !at.go ? reply(id, rally.at.get(b.id) ?? HUSH) : undefined;
      if (game && !at.go && !bend) this.play.there(b.id, id);
      const worn = this.clothes(id, young, act === 10),
        look = game && 'kit' in game && game.kit ? jersey(id, worn, ...game.kit) : worn;
      if (this.pilot.on) {
        if (
          this.folks(
            id,
            look,
            X,
            y,
            Z,
            dir,
            said ??
              (game
                ? at.go || bend
                  ? undefined
                  : game.act
                : still && !at.go
                  ? doing(act, id, young, b.type)
                  : undefined),
          )
        )
          continue;
      }
      const deed = said
        ? said
        : game
          ? at.go || bend
            ? undefined
            : game.act
          : !at.go && (still || act === 1)
            ? pastime(act, id, young, b.type)
            : undefined;
      if (act === 1 && !hears && id % 2 && signs.length < 300) signs.push([X, y, Z, rot]);
      if (S.follow === id || S.agent?.id === id) this.circle(id, X, y, Z);
      this.body(id, look, X, y, Z, dir, 1, deed);
    }
    this.queued = queued;
    this.watched = near;
    this.riders.sweep((id) => !!this.tread.last(id));
    this.tread.end(
      (at, id, q) => {
        const b = S.buildings.get(at);
        if (!b) return null;
        if (this.play.seated.delete(id)) {
          const f = this.play.stairs(b, id);
          Object.assign(q, { x: f.x, z: f.z });
        }
        const door = doorOf(b),
          p = GATES[b.type] ? this.access.out(at, id, [q.x, q.z], [door.x, door.z]) : null;
        return p ? { x: p[0], z: p[1], via: true } : door;
      },
      (id, q) => {
        if (id === this.pilot.who || S.trips.has(id)) return;
        const b = S.buildings.get(q.b),
          y = b ? this.play.footing(b, q.x, q.z) : null;
        this.actor(n, 0, id, q.x, q.z, q.a, 0, 0, y === null ? 0 : y - this.yRoad(q.x, q.z), q.data ? CHILDHOOD : 1);
      },
    );
    // Builders, in their yellow jackets, on every site one can see.
    for (const id of this.sites) {
      const b = S.buildings.get(id);
      if (!b || this.razed.has(id) || Math.abs(b.x - this.target.x) + Math.abs(b.y - this.target.z) > R) continue;
      // At night, in a storm or without material, the site is empty.
      if (!busy(b)) continue;
      const floor = this.decks.get(id);
      if (!floor) continue;
      const k = b.n,
        ground = this.yBase(b.x, b.y, k),
        site = {
          id,
          phase: b.site?.phase ?? 2,
          crane: craned(b),
          // Nobody walks on a finished roof: at the last step they work around the building.
          open: step(b, now()) < steps(b) - 1,
        };
      for (let i = 0; i < (b.site ? Math.min(b.site.crew, 3 + k * 2) : 2 + k); i++) {
        const o = ganger(floor, site, i, this.lived, TALL * this.larger);
        if (o) this.labour(-(id * 16 + i), b.x + k / 2 + o.x, ground + o.y, b.y + k / 2 + o.z, o.a, o.act, o.work);
      }
    }
    this.gangs(R);
    this.outdoors.draw(false, this.lapse);
    this.rescuers(R);
    this.streets.draw(false, this.lapse, signs);
    this.fair.draw(false, this.lapse);
    this.play.draw(false);
    this.life.signs(signs);
  }
  outdoors!: Outdoors;
  shock!: Shock;
  streets!: Streets;
  fair!: Fair;
  play!: Play;
  private rests = new Rests();
  /** Platforms along the tracks. */
  private halts = new T.Mesh();
  private islands!: Islands;
  /** Somebody of this town in the street, in their own clothes, walking or not. */
  walker(id: number, x: number, y: number, z: number, a: number, act?: Deed) {
    ({ x, y, z, a } = this.feet(id, x, y, z, a, act));
    if (S.follow === id || S.agent?.id === id) this.circle(id, x, y, z);
    const look = this.clothes(id);
    if (!this.folks(id, look, x, y, z, a, act)) this.body(id, look, x, y, z, a, 1, act);
  }
  /** Somebody of this moment, in the clothes of this moment: a musician, a bride. */
  guest(id: number, look: Dress, x: number, y: number, z: number, a: number, act?: Deed) {
    ({ x, y, z, a } = this.feet(id, x, y, z, a, act));
    if (!this.folks(id, look, x, y, z, a, act)) this.body(id, look, x, y, z, a, 1, act);
  }
  /** Top of the head of somebody drawn on this picture, for a hat. */
  crown = (id: number) => this.people.crown(id);
  /** A child of this town at play. */
  kid(id: number, x: number, y: number, z: number, a: number, act?: Deed) {
    const look = this.clothes(id, true);
    ({ x, y, z, a } = this.feet(id, x, y, z, a, act));
    if (!this.folks(id, look, x, y, z, a, act, STAND, CHILDHOOD)) this.body(id, look, x, y, z, a, CHILDHOOD, act);
  }
  get zoo() {
    return this.life.zoo;
  }
  /** Somebody of this town who stands still outdoors, dressed as usual. */
  idler(id: number, x: number, y: number, z: number, a: number) {
    this.bather(id, x, y - 0.012, z, a, GAIT.stand, this.larger * FOLK, 0);
  }
  /** Somebody in a yellow jacket at a gesture of the trade, with what it takes in their hands and at their feet. */
  labour(id: number, x: number, y: number, z: number, a: number, act: Deed, work?: Work) {
    if (this.folks(id, 'builder', x, y, z, a, act)) return;
    this.body(id, 'builder', x, y, z, a, 1, act);
    if (!isGesture(act) || (this.zoom > TOOLS_SEEN && !this.pilot.on)) return;
    const q = this.people.labour(id, act);
    if (q) this.tools.hold(act, q.u, q.m, work);
  }
  private tools!: HandTools;
  /** Somebody of the trades at work. */
  hand(id: number, kind: Kind, x: number, y: number, z: number, a: number, act?: Deed, work?: Work) {
    ({ x, y, z, a } = this.feet(id, x, y - 0.012, z, a, act));
    if (act && isGesture(act)) return this.labour(id, x, y, z, a, act, work);
    this.body(id, kind, x, y, z, a, 1, act);
  }
  /** The lamp post nearest to a point, within `far`. */
  lampAt(x: number, z: number, far: number): [number, number] | null {
    const e = this.posts.instanceMatrix.array;
    let best: [number, number] | null = null;
    for (let i = 0; i < this.posts.count; i++) {
      const d = Math.hypot(e[i * 16 + 12] - x, e[i * 16 + 14] - z);
      if (d < far) [far, best] = [d, [e[i * 16 + 12], e[i * 16 + 14]]];
    }
    return best;
  }
  /** Road crews at work: where, and until when. */
  readonly paving: { x: number; z: number; till: number }[] = [];
  /** Two workers of the road crew with their cones, for as long as the tarmac cools. */
  /** Those who got out of the vehicle, at work beside it, and the one they came for. */
  private rescuers(R: number) {
    for (const r of S.runs.values()) {
      if (!atWork(r) || r.kind === 'van') continue;
      const p = pointAt(r.p, r.L),
        a = Math.atan2(p.dx, p.dy),
        [X, Z] = [p.x + 0.5, p.y + 0.5],
        kind = r.kind === 'truck' ? 'fire' : r.kind === 'patrol' ? 'police' : 'medic',
        q = S.wild.calls.find((o) => o.i === r.call);
      if (Math.abs(X - this.target.x) + Math.abs(Z - this.target.z) > R) continue;
      // They step out one after the other, on the pavement side, and stand in front of the bonnet.
      const put = (f: number, s: number, id: number, k: Dress | Kind, turn: number, act?: Deed, lying = 0, up = 0) => {
        // Somebody on their back: the feet are half a body away from the middle, and the back rests on the ground.
        const half = lying ? 0.063 : 0,
          x = X + Math.sin(a) * f - Math.cos(a) * s + Math.sin(a + turn) * half,
          z = Z + Math.cos(a) * f + Math.sin(a) * s + Math.cos(a + turn) * half,
          q = this.feet(id, x, this.yRoad(x, z) - 0.012 + up + (lying ? 0.02 : 0), z, a + turn, act, lying);
        this.body(id, k, q.x, q.y, q.z, q.a, 1, act, lying && -Math.PI / 2);
      };
      if (r.rider && r.lift) {
        // Along the pavement side to the back doors, one at each end of the stretcher, then in.
        const t = Math.min(1, r.lift / (LIFT - 0.6)),
          f = 0.42 - Math.min(1, t / 0.75) * 0.82,
          s = t < 0.75 ? 0.24 : 0.24 * (1 - (t - 0.75) / 0.25);
        if (r.lift > LIFT - 0.5) continue;
        put(f, s, -r.rider, this.clothes(r.rider), 0, undefined, 1, 0.04);
        const x = X + Math.sin(a) * f - Math.cos(a) * s,
          z = Z + Math.cos(a) * f + Math.sin(a) * s;
        this.streets.beds.push({ x, y: this.yRoad(x, z), z, a });
        for (const i of [0, 1]) put(f + (i ? 0.11 : -0.11), s, r.staff[i] ?? 9e6 + r.crew * 2 + i, kind, Math.PI);
        continue;
      }
      // A jammed crossing: one of them walks to the middle and takes over from the lights, the other calls it in.
      const cross = kind === 'police' && q?.k === 'jam' && r.rest > 1.5 ? q.at : -1;
      if (cross >= 0 && links(cross) > 2) {
        const id = r.staff[0] ?? 9e6 + r.crew * 2,
          axis = this.traffic.conduct(cross),
          [x, z] = [cx(cross) + 0.5, cy(cross) + 0.5],
          o = this.feet(id, x, this.yRoad(x, z) - 0.012, z, axis ? Math.PI / 2 : 0, 'conduct', 0);
        this.body(
          id,
          kind,
          o.x,
          o.y,
          o.z,
          o.a,
          1,
          Math.hypot(o.x - x, o.z - z) > 0.05 ? undefined : (performance.now() / 2200) % 1 < 0.5 ? 'conduct' : 'beckon',
          0,
        );
      }
      // A crash: one of them stands on the line beside it, and lets one side through after the other.
      const jolt = kind === 'police' && q?.k === 'crash' && r.rest > 1.5 && S.wild.wrecks.includes(q.at) ? q.at : -1;
      if (jolt >= 0) {
        const id = r.staff[0] ?? 9e6 + r.crew * 2,
          side = this.traffic.flag(jolt),
          b = axis(jolt),
          [x, z] = beside(jolt, b, 0.46, LANE - 0.13),
          // Facing those who are called, both arms out while the passage empties.
          south = Math.abs(Math.sin(b)) > 0.5 ? Math.PI / 2 : 0,
          o = this.feet(id, x, this.yRoad(x, z) - 0.012, z, south + (side === 1 ? 0 : Math.PI), 'conduct', 0),
          there = Math.hypot(o.x - x, o.z - z) < 0.05,
          act = there ? (side < 0 || (performance.now() / 1500) % 1 < 0.4 ? 'conduct' : 'beckon') : undefined;
        this.body(id, kind, o.x, o.y, o.z, o.a, 1, act, 0);
      }
      // Firemen go to the metal itself, the others stay beside their vehicle.
      const metal = kind === 'fire' && q?.k === 'crash';
      for (let i = cross >= 0 || jolt >= 0 ? 1 : 0; i < 2; i++)
        if (r.rest > 1 + i * 0.8)
          put(
            (metal ? [0.42, 0.5] : [0.36, 0.44])[i],
            (metal ? [0.02, 0.2] : [0.17, 0.32])[i],
            r.staff[i] ?? 9e6 + r.crew * 2 + i,
            kind,
            [-1.2, 2.2][i],
            i === 0 && kind !== 'police' ? 'work' : 'note',
          );
      const who = q?.who || r.rider;
      if (kind === 'medic' && who) put(0.42, 0.22, -who, this.clothes(who), 1.6, undefined, 1);
    }
  }
  /** Visitors on the rides of a funfair, see riders.ts. */
  private riders = new Riders();
  private onRide(b: BuildingDTO, id: number, young: boolean): 'seated' | Spot | null {
    const t = this.life.fairs.get(b.id);
    if (!t) return null;
    const rot = this.facing(b),
      [c, s] = [Math.cos(rot), Math.sin(rot)],
      [X, Z] = [b.x + b.n / 2, b.y + b.n / 2],
      was = this.tread.last(id),
      [dx, dz] = was ? [was.x - X, was.z - Z] : [0, 0],
      r = this.riders.turn(b.id, id, t, was && { x: dx * c - dz * s, z: dx * s + dz * c });
    if (!r) return null;
    if (!r.on) return { ...r, act: 'idle' as Deed };
    const [x, z] = [X + r.x * c + r.z * s, Z - r.x * s + r.z * c],
      y = this.yBase(b.x, b.y, b.n) + r.y;
    // Once off, they walk from where the ride left them.
    this.tread.mark(id, x, z, r.a + rot, b.id);
    if (S.follow === id || S.agent?.id === id) this.circle(id, x, y, z);
    this.body(id, this.clothes(id, young), x, y, z, r.a + rot, 1, r.astride ? 'moto' : 'sit', r.pitch);
    return 'seated';
  }
  /** Those who repair the street: diggers in their trench, electricians at their cabinet, road menders on the new tarmac. */
  private gangs(R: number) {
    for (const o of this.life.repairs.hands) {
      if (Math.abs(o.x - this.target.x) + Math.abs(o.z - this.target.z) > R) continue;
      this.hand(o.id, 'builder', o.x, this.yRoad(o.x, o.z), o.z, o.a, o.act, o.work);
    }
  }
  /** The ground turns transparent: networks, cellars, shelters and galleries show. */
  private under(on: boolean) {
    this.wasUnder = on;
    const g = this.ground.material as T.MeshLambertMaterial;
    g.transparent = on;
    g.opacity = on ? 0.16 : 1;
    g.depthWrite = !on;
    g.needsUpdate = true;
    this.beyond.visible = this.sea.visible = this.ways.group.visible = !on;
    for (const t of this.trees) t.visible = !on;
    for (const c of this.chunks) c.mesh.visible = !on && c.ids.length > 0;
    for (const q of this.groups.values()) q.mesh.visible = !on;
    this.blade.visible = this.smoke.visible = this.posts.visible = !on;
    for (const m of [...this.helmets, this.cranks]) m.visible = !on;
    for (const a of this.actors) a.visible = !on;
    this.beams.visible = !on;
    this.people.hide(on);
    this.tools.hide(on);
    this.plaques.hide(on);
    this.traffic.hide(on);
    this.life.underground(on);
  }
  get below() {
    return this.wasUnder;
  }
  private along(t: TripDTO, f: number) {
    const q = bend(t.p, f * length(t.p));
    return { x: q.x, z: q.z, a: Math.atan2(q.dx, q.dz) };
  }

  /** Are shadows drawn, and the finish? What the player or the computer asks for comes as soon as it is ready. */
  private shaded = true;
  private finished = true;
  private manner(ms: number): boolean {
    const shaded = S.opts.shadows && !this.flat,
      fine = this.look3 > 0 && !this.wasUnder,
      put = (s: boolean, f: boolean) => {
        this.r.shadowMap.enabled = this.sun.castShadow = s;
        this.r.setRenderTarget(f ? this.finish.main : null);
      },
      ok = this.warm.turn(`${+shaded}${+fine}`, this.scene, this.lens, ms, (asked) =>
        asked ? put(shaded, fine) : put(this.shaded, this.finished),
      );
    if (ok) [this.shaded, this.finished] = [shaded, fine];
    this.r.shadowMap.enabled = this.sun.castShadow = this.shaded;
    return ok;
  }
  /**
   * What casts a shadow is drawn a second time for it. A shadow only keeps an outline: leaves and door handles are left
   * out of that second drawing, unless one is close enough to tell. Returns how to put everything back.
   */
  private plainly(): () => void {
    if (this.pilot.on || this.zoom < 5) return () => {};
    const undo: (() => void)[] = [],
      far = this.lod > 0;
    for (const m of this.trees) {
      const ball = m.boundingSphere,
        // Up close, only the shadows that fall into the picture deserve every leaf.
        out = ball && this.sight.misses(ball.center.x, ball.center.y, ball.center.z, ball.radius);
      if (this.lod > 2 || !(far || out)) continue;
      const { geometry, customDepthMaterial } = m;
      m.geometry = this.wood[2][m.userData.kind];
      m.customDepthMaterial = undefined;
      undo.push(() => {
        m.geometry = geometry;
        m.customDepthMaterial = customDepthMaterial;
      });
    }
    if (this.zoom > 18)
      for (const m of this.herbs)
        if (m.castShadow) {
          m.castShadow = false;
          undo.push(() => {
            m.castShadow = true;
          });
        }
    if (!this.distant)
      this.actors.forEach((m, i) => {
        const { geometry } = m;
        if (!i || !m.count) return;
        m.geometry = this.zoom > 9 ? this.speck(i) : this.bare[i];
        undo.push(() => {
          m.geometry = geometry;
        });
      });
    return () => {
      for (const f of undo) f();
    };
  }
  /** The town is being built behind a veil. Tells how far it is, and returns false once there is something to see. */
  private arrive(ms: number): boolean {
    const D = this.dirty,
      { errands: e, stale } = this,
      left =
        +(D.h || e.busy('relief')) * 3 +
        +(D.ground || e.busy('ground')) +
        +(D.road || e.busy('roads')) * 2 +
        +(D.b || e.busy('models')) * 5 +
        +(D.tree || e.busy('woods')) * 2 +
        (stale.size / (NC * NC)) * 4;
    if (left < 0.001 && !e.busy()) {
      // Everything stands: what remains is for the graphics card to learn its materials.
      if (this.manner(ms)) this.warm.step(this.scene, this.lens, this.finished ? this.finish.main : null, ms);
      if (!this.warm.pending) {
        this.urgent = false;
        // The first pictures of a town say nothing about the computer.
        this.ease.pause(ms, 9000);
        waking(1);
        return false;
      }
    }
    this.ease.pause(ms, 3500);
    waking(Math.min(0.98, 1 - left / 17 - (this.warm.pending ? 0.04 : 0)));
    return true;
  }
  private frame(ms: number) {
    this.r.info.autoReset = false;
    this.r.info.reset();
    const cpu = performance.now();
    const live = S.status === 'live',
      D = this.dirty,
      t = now(),
      cal = skyNow(),
      sec = ms / 1000;
    uni.time.value = sec % 3600;
    uni.gust.value.set(Math.cos(S.weather.dir), Math.sin(S.weather.dir), Math.min(1, S.weather.wind));
    if (live) {
      // Snow settles and melts gradually, at the same pace on slow devices; the ground is repainted by steps.
      const ease = 1 - Math.exp(-Math.min(5, sec - this.eased) * 0.8);
      this.eased = sec;
      if (this.swept !== S.cities.map((c) => +c.swept).join('')) this.sweep();
      const lying = Math.min(1, S.wild.snow / 22);
      uni.line.value.set(lift(snowline(this.turn)), lift(TREELINE + 5));
      uni.snow.value += (lying * 0.88 - uni.snow.value) * ease;
      white.value = Math.min(1, uni.snow.value * 1.6);
      const step = Math.round(uni.snow.value * 9);
      // The plots of the towns follow the seasons too.
      const most = mostly(cal.turn);
      if ((most === 0) !== (this.season === 0))
        for (const [q, c] of this.chunks.entries()) if (c.ids.includes(0)) this.stale.add(q);
      uni.gold.value = along([0, 0, 0, 1], cal.turn);
      uni.bare.value = cal.season === 3 ? lean(cal.turn) : cal.season === 0 ? 1 - lean(cal.turn) : 0;
      if (phase(cal.turn) !== phase(this.turn) || most !== this.season || step !== this.wasSnow) {
        this.season = most;
        this.turn = cal.turn;
        this.wasSnow = step;
        D.ground = D.tree = true;
      }
      uni.cold.value = S.weather.temp < 9 ? 1 : 0;
      this.water += (S.wild.flood - this.water) * ease;
      uni.flood.value = this.water;
      this.sea.position.y = this.water * HS;
      // Long jobs are spread over many pictures. On arrival nothing else is drawn meanwhile: they get all the time.
      const arriving = this.urgent && S.at.length > 0,
        start = (name: string, job: Job) => this.errands.start(name, job),
        moving = () => this.errands.busy('relief'),
        // Time flies, and somewhere in the region a house goes up every second: the land is redrawn for several of them
        // at once. A mayor with a tool in hand sees their own works at once.
        rush = S.ms > 0 && S.ms < 300 && !S.tool,
        ripe = (name: string, wait = GATHER) => {
          if (this.urgent || !rush || ms - (this.redrawn.get(name) ?? -1e9) > wait) {
            this.redrawn.set(name, ms);
            return true;
          }
          return false;
        };
      if (D.h && !moving() && ripe('relief')) {
        const s = this.print(S.h, S.road, S.at, S.rail, S.span, S.over, S.flow) + S.shapes + S.courses * 0.37;
        if (s !== this.sig[0]) {
          this.sig[0] = s;
          start('relief', this.heights());
        }
        D.h = false;
      }
      if (!moving() && this.alps.read()) D.ground = D.tree = true;
      if (!moving() && this.rambles.read()) D.tree = true;
      if (D.ground && !this.errands.busy('ground') && ripe('ground')) {
        start('ground', this.paintGround());
        D.ground = false;
      }
      // Streets, houses and trees stand on the ground: they wait until it is ready.
      if (D.road && !moving() && !this.errands.busy('roads') && ripe('roads')) {
        start('roads', this.buildRoads());
        D.road = false;
        // Ways in reach the kerb of the street as it is now.
        D.b = true;
      }
      if ((S.layerId === 'underground') !== this.wasUnder) this.under(!this.wasUnder);
      if (!moving())
        for (const q of this.stale) {
          if (this.errands.busy('block')) break;
          this.stale.delete(q);
          if (arriving && performance.now() - cpu < SLICE) finish(this.buildChunk(q));
          else start('block', this.buildChunk(q));
        }
      if (D.b && !moving() && !this.errands.busy('models') && ripe('models', 1500)) {
        const l = this.unseen();
        if (l.length) start('models', this.raiseAll(l));
        else this.buildBuildings();
        D.b = false;
      }
      if (this.embers !== S.wild) {
        this.embers = S.wild;
        this.kindleAll();
      }
      if (D.tree && !moving() && !this.errands.busy('woods') && ripe('woods')) {
        start('woods', this.grow());
        D.tree = false;
      }
      // A fifth of the picture's own time: imperceptible on a fast device, and a slow one still gets there.
      this.errands.step(arriving ? SLICE : Math.min(60, Math.max(4, (ms - this.lastMs) * 0.2)));
      this.lastMs = ms;
      if (arriving && this.arrive(ms)) return;
      if (D.over && ms - this.lastOver > 30) {
        this.paintOver();
        D.over = false;
        this.lastOver = ms;
      }
      if (this.frames % 40 === 0) {
        this.rise();
        this.unveil(performance.now() / 1000);
      }
      this.moveActors(t, sec);
      if (this.frames % 90 === 0) {
        const m = S.cities.map((c) => this.mood(c.id)).join();
        if (m !== this.moods) D.b = true;
        this.moods = m;
        // Roundabouts come and go with the vote of the council.
        const o = S.cities.map((c) => +c.policies.includes('roundabouts')).join();
        if (o !== this.rounds && this.rounds) {
          this.sig[0] = Number.NaN;
          D.h = D.road = true;
        }
        this.rounds = o;
        const v = `${S.cities.map((c) => +(c.age < 2))}/${S.wild.hamlets.map((h) => h.id)}`;
        if (v !== this.countryside && this.countryside) {
          for (let i = 0; i < NC * NC; i++) this.stale.add(i);
          // Streets too: those of a village have no painted line.
          this.sig[0] = Number.NaN;
          D.h = D.road = true;
        }
        this.countryside = v;
      }
      this.life.update(sec, uni.night.value);
      this.shock.update(sec);
      // On the ground, the walls of the street around: nearer than ever, so with all their edges.
      const eye = this.pilot.on ? this.pilot.cam.position : this.target;
      this.relief.frame(this.whole(), eye.x, eye.z, this.pilot.on ? STREET : this.zoom);
      this.legends.update(sec, this.look3, this.wasUnder);
      this.life.gale.update(sec, t, this.zoom, this.target);
      this.life.meteor.update(sec, t);
      this.climate(sec);
      if (this.frames % 900 === 0) {
        let any = false;
        for (let i = 0; i < N; i++)
          if (S.scar[i]) {
            S.scar[i] -= Math.min(S.scar[i], 6);
            any = true;
          }
        if (any) D.ground = true;
      }
    } else {
      this.yaw += 0.0006;
      this.yawTo = this.yaw;
    }
    if (document.visibilityState === 'visible') this.bench?.tick(ms);
    // Camera
    const hand = this.pilot.on,
      k = this.keys,
      sp = 9;
    if (hand) {
      k.clear();
      this.zoom = 12;
    }
    this.brink(ms);
    if (k.has('arrowleft')) this.pan(sp, 0);
    if (k.has('arrowright')) this.pan(-sp, 0);
    if (k.has('arrowup')) this.pan(0, sp);
    if (k.has('arrowdown')) this.pan(0, -sp);
    if (k.has('+') || k.has('=')) this.zoom = Math.max(CLOSE, this.zoom * 0.98);
    if (k.has('-')) this.zoom = Math.min(REACH, this.zoom * 1.02);
    this.yaw += (this.yawTo - this.yaw) * 0.14;
    const a = innerWidth / innerHeight,
      z = this.zoom / 2;
    this.cam.left = -z * a;
    this.cam.right = z * a;
    this.cam.top = z;
    this.cam.bottom = -z;
    const gy = Math.max(SEA, this.yAt(this.target.x, this.target.z));
    this.lift += (gy - this.lift) * (Math.abs(gy - this.lift) > 4 ? 1 : 0.12);
    this.follow(sec, hand);
    const [X, Y, Z] = [this.target.x + this.soar.x, this.lift + this.soar.y, this.target.z + this.soar.z];
    // From far away a low eye would look through the land behind it.
    const low = Math.min(View.TILT, 0.3 + Math.max(0, this.zoom - 12) * 0.012);
    this.tilt += (Math.max(low, this.tiltTo) - this.tilt) * 0.2;
    const [flat, up] = [Math.cos(this.tilt) * 164, Math.sin(this.tilt) * 164];
    this.cam.position.set(X + Math.sin(this.yaw) * flat, Y + up, Z + Math.cos(this.yaw) * flat);
    this.cam.lookAt(X, Y, Z);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.height.update(this.cam, this.eyed.set(X, Y, Z), this.soar.y, 1 - uni.night.value);
    this.frameGroves(hand);
    this.plans.update(this.zoom);
    this.beacons.update(this.zoom, this.cam.quaternion);
    this.pulse(sec);
    this.paintwork();
    if (!hand && this.scenery) this.scenery.update(this.target.x, this.target.z, NOWHERE, 0, this.zoom);
    if (hand) this.pilot.update(Math.min(0.1, Math.max(0, sec - this.drove)), sec);
    this.cast.flush(sec);
    this.drove = sec;
    // On the ground, the pilot shakes the head itself, with whatever it holds.
    if (!hand && this.life.shake > 0.01 && !CALM.matches) {
      const e = this.lens,
        q = this.life.shake;
      e.position.x += (Math.random() - 0.5) * q;
      e.position.y += (Math.random() - 0.5) * q;
      e.updateMatrixWorld();
    }
    // The sun follows the clock of the town at every speed; only a leap over whole years stays in one light.
    const cyc = S.opts.dayNight && !S.lapse,
      h = cyc ? cal.hour : 15.5,
      el = sunHeight(h, cal.turn),
      day = Math.min(1, Math.max(0, el * 2.6 + 0.25)),
      dusk = Math.max(0, 1 - Math.abs(el - 0.08) * 4),
      W = S.weather.kind,
      // The light follows the clouds over several seconds: no sky changes like a lamp being switched off.
      // In seconds and not in frames: a slow telephone sees the same dusk as a fast one.
      lag = Math.min(1.5, Math.max(0, sec - this.lit)),
      ease = (pace: number) => 1 - Math.exp(-lag * pace),
      dim = (this.gloom += ((DIM[W] ?? 1) - this.gloom) * ease(0.7));
    this.lit = sec;
    uni.awake.value = awake(h);
    uni.hour.value = h;
    uni.rest.value = restOf(Math.floor(now() / TICKS_PER_DAY)) ? 1 : 0;
    uni.night.value += (1 - day - uni.night.value) * ease(2.4);
    const nt = uni.night.value,
      az = (hand ? this.noon : this.yaw) - 1.12 + ((Math.min(20, Math.max(6, h)) - 13) / 8) * 0.5,
      alt = 0.3 + Math.max(0.05, el) * 0.5;
    // The sun stays on the left of the image: one lit facade, one in shade, and ground shadows always visible.
    uni.sun.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt));
    uni.eye.value.set(Math.sin(this.yaw) * flat, hand ? 45 : up, Math.cos(this.yaw) * flat).normalize();
    this.sun.position.copy(this.target).addScaledVector(uni.sun.value, 90);
    this.sun.target.position.copy(this.target);
    this.sun.color
      .set('#ffecc8')
      .lerp(this.c.set('#ff9a55'), dusk * 0.6)
      .lerp(this.c.set('#b4c2e6'), nt);
    this.sun.intensity = (3.9 - nt * 2.35) * dim;
    uni.sunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.4);
    this.hemi.color.set('#ccdcf2').lerp(this.c.set('#8e9dc6'), nt);
    this.hemi.groundColor.set('#8d8468').lerp(this.c.set('#474e6c'), nt);
    this.hemi.intensity = 1.55 - (1 - dim) * 0.75 + nt * 0.45;
    this.c
      .copy(this.airy.lerp(this.c.set(AIR[W] ?? '#a9cbe0'), ease(0.7)))
      .lerp(new T.Color('#e8a98a'), dusk * 0.35 * (1 - nt))
      .lerp(new T.Color('#141d3d'), nt * 0.92);
    this.scene.background = this.bg.copy(this.c);
    uni.air.value.copy(this.c);
    let glow = 1;
    if (hand || this.scenery) {
      // Real light: the sky does the filling, the sun does the rest.
      if (this.frames % 30 === 0) swap(this.scene, true);
      const grey = W !== 'clear' && W !== 'heatwave';
      weather(nt > 0.6 ? 'night' : grey ? 'grey' : dusk > 0.35 || el < 0.3 ? 'dusk' : 'fair', 1 / 30);
      sky.clear.value += ((grey ? 0 : 1) - sky.clear.value) * ease(0.7);
      sky.turn.value = az;
      sky.dim.value = (1 - nt * 0.8) * (0.6 + dim * 0.4);
      this.scenery?.shine(hand ? this.pilot.beam() : null, nt);
      if (sky.on.value) {
        glow = 0.35;
        // Up close, the grass and the walls around throw a little light back into every shadow.
        this.hemi.intensity = hand ? 0.62 - nt * 0.37 : 0.3 + nt * 1;
        this.sun.intensity = (1.1 + ((hand ? 5.2 : 4.6) - 1.1) * sky.clear.value) * (1 - nt) + nt * (hand ? 0.35 : 1.7);
        // A warmer sun over the map: the blue of the sky already fills every shadow.
        if (!hand) this.sun.color.multiply(this.c.setRGB(1.14, 0.98, 0.76));
        this.scene.environmentIntensity = hand ? 1 : 0.7 + nt * 0.1;
        uni.sunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.3);
      }
    }
    (this.lamps.material as T.ShaderMaterial).uniforms.uOn.value = nt * glow;
    this.lamps.visible = nt > 0.03 && uni.wet.value > 0.03;
    if (nt > 0.03) {
      const half = Math.floor(h * 2) + S.wild.calls.reduce((n, c) => (c.k === 'outage' ? n * 31 + c.i : n), 0) * 100;
      if (half !== this.shopHours) {
        this.shopHours = half;
        this.lightUp(h, restOf(Math.floor(now() / TICKS_PER_DAY)));
      }
    }
    this.streetlight.update(this.r, nt, hand ? 0.8 : 2.9);
    const sc = this.sun.shadow.camera,
      q = hand ? 11 : Math.min(100, this.zoom * Math.max(1, a) * 0.72 + 4);
    sc.left = -q;
    sc.right = q;
    sc.top = q;
    sc.bottom = -q;
    sc.near = hand ? 40 : 1;
    sc.far = hand ? 130 : 260;
    if (!hand) {
      // Margins of a pixel or so of the shadow, whatever the zoom: any more, and people lose the shadow of their feet.
      const dot = (q * 2) / this.sun.shadow.mapSize.x;
      this.sun.shadow.normalBias = 0.003 + dot * 1.1;
      this.sun.shadow.bias = -(0.004 + dot * 1.2) / (sc.far - sc.near);
    }
    sc.updateProjectionMatrix();
    // Effects
    for (let i = 0; i < this.windmills.length; i++) {
      const [x, y, zz, r] = this.windmills[i];
      this.m4.compose(
        this.v.set(x + Math.sin(r) * 0.14, y, zz + Math.cos(r) * 0.14),
        this.q.setFromEuler(new T.Euler(0, r, sec * (0.6 + S.weather.wind * 2.4) + i)),
        this.s3.setScalar(1),
      );
      this.blade.setMatrixAt(i, this.m4);
    }
    this.blade.instanceMatrix.needsUpdate = true;
    let ns = 0;
    if (this.zoom < 70)
      for (let i = 0; i < this.smokers.length; i++)
        for (let j = 0; j < 8; j++) {
          const f = (sec * 0.11 + j / 8 + hash(i)) % 1,
            { at: o, r } = this.smokers[i],
            // Steam from a cooling tower fills its mouth, climbs high and is white; smoke leaves as a thread.
            steam = r > 0.2,
            // It rises fast, then bends with the wind, spreads and thins out.
            lean = f * f * (0.5 + S.weather.wind * 2.6),
            sway = Math.sin(sec * 0.7 + i + f * 7) * 0.06 * f;
          this.m4.compose(
            this.v.set(
              o.x + lean * Math.cos(S.weather.dir) + sway,
              o.y + r * 0.7 + (1 - (1 - f) ** 1.7) * (steam ? 1.9 : 1.15),
              o.z + lean * Math.sin(S.weather.dir) - sway,
            ),
            this.q.identity(),
            this.s3.setScalar(r * 2 + f * (steam ? 1.3 : 0.95)),
          );
          const tone = steam ? 0.95 : 0.62 + 0.3 * f + hash(i * 7) * 0.08;
          this.fume.setXYZW(ns, tone, tone, tone * 1.02, (steam ? 0.62 : 0.5) * Math.min(1, f * 9) * (1 - f) ** 1.4);
          this.smoke.setMatrixAt(ns++, this.m4);
        }
    // Gas and smoke in the street, close to the ground.
    for (const [x, y, z, size, f] of [...this.streets.puffs, ...this.fair.puffs]) {
      if (ns >= this.smoke.instanceMatrix.count) break;
      this.m4.compose(this.v.set(x, y, z), this.q.identity(), this.s3.setScalar(size * 2));
      this.fume.setXYZW(ns, 0.93, 0.94, 0.92, 0.55 * Math.min(1, f * 6) * (1 - f));
      this.smoke.setMatrixAt(ns++, this.m4);
    }
    this.fume.needsUpdate = true;
    this.smoke.count = ns;
    this.smoke.instanceMatrix.needsUpdate = true;
    this.blaze.time.value = sec % 1000;
    this.blaze.lean.value = 0.45 * S.weather.wind * Math.cos(S.weather.dir + this.yaw);
    const lit = this.streets.fires.length ? [...this.hearths, ...this.streets.fires].slice(0, FIRES) : this.hearths;
    lit.forEach(([x, y, zz, s], i) => {
      this.flames.setMatrixAt(i, this.m4.makeScale(s * 0.36, s * 0.52, s * 0.36).setPosition(x, y, zz));
    });
    this.flames.count = lit.length;
    this.flames.instanceMatrix.needsUpdate = true;
    this.life.soot(lit, sec);
    this.fall(W, live, sec);
    this.splash(W, live, sec);
    // Shadows refresh one frame in three, and on every camera move. Far away, trees are simplified.
    const cam = this.target.x * 7 + this.target.z * 13 + this.zoom * 31 + this.yaw * 101;
    if (this.frames % 3 === 0 || Math.abs(cam - this.seen) > 1e-3) this.r.shadowMap.needsUpdate = true;
    this.seen = cam;
    const lod = hand
      ? this.lean
        ? 1
        : 0
      : this.zoom > HIGH
        ? 3
        : this.lean || this.zoom > 34
          ? 2
          : this.zoom > 12
            ? 1
            : 0;
    for (const h of this.herbs)
      h.visible = !this.lean && this.zoom < h.userData.far && !this.wasUnder && !(hand && h.userData.lost);
    if (lod !== this.lod) {
      this.lod = lod;
      this.clothe();
    }
    if (hand) this.thin();
    this.manner(ms);
    this.warm.step(this.scene, this.lens, this.finished ? this.finish.main : null, ms);
    thrift(this.scene);
    if (this.finished)
      this.finish.render(this.scene, this.lens, W === 'clear' || W === 'heatwave' ? 0.13 * day : 0.2 * day);
    else this.r.render(this.scene, this.lens);
    this.ways.far(this.zoom);
    this.posts.visible = this.zoom < 45 && !this.wasUnder;
    this.frames++;
    if (live) this.placeLabels();
    this.placeTip();
    this.cost.calls = this.r.info.render.calls;
    this.cost.tris = this.r.info.render.triangles;
    this.cost.cpu += (performance.now() - cpu - this.cost.cpu) * 0.1;
    // Adaptive quality: if the device struggles, resolution goes first.
    this.since++;
    // Every second or so, and every three seconds at worst: a slow device must not wait a minute for help.
    if (this.since >= 60 || (this.since > 5 && ms - this.slowT > 3000)) {
      const f = (this.since * 1000) / (ms - this.slowT);
      this.since = 0;
      this.fps = f;
      this.slowT = ms;
      if (hand && f < 24 && !this.hold && this.pilot.slower(f)) return;
    }
    // On the ground the player's own scenery is lightened first, see above.
    if (!this.hold && !this.bench) this.ease.frame(ms, this.errands.busy(), this.steps.length);
  }
  /** Rain, snow, hail or leaves in the wind: one cloud of points, carried by the same wind as smoke. */
  private fall(W: string, live: boolean, sec: number) {
    this.rain.update(
      live ? FALL[S.weather.temp <= 0 && /rain|storm|drizzle/.test(W) ? 'snow' : W] : undefined,
      sec,
      S.weather.wind,
      S.weather.dir,
      this.zoom,
      this.target,
      this.r.getPixelRatio(),
      1 - uni.night.value * 0.6,
    );
    // Rainbow: the sun comes back right after the rain.
    if (W !== this.sky) {
      if (/rain|storm|drizzle|hail/.test(this.sky) && (W === 'clear' || W === 'cloudy')) {
        this.bowUntil = sec + 110;
        // Opposite the sun, over the country beyond the town one is looking at.
        const a = Math.atan2(
          -this.sun.position.x + this.sun.target.position.x,
          -this.sun.position.z + this.sun.target.position.z,
        );
        this.bow.position.set(this.target.x + Math.sin(a) * 15, SEA - 0.5, this.target.z + Math.cos(a) * 15);
        this.bow.rotation.y = a;
        this.bow.scale.setScalar(17);
      }
      this.sky = W;
    }
    const left = this.bowUntil - sec,
      glow = Math.min(1, left / 25, (110 - left) / 12) * (1 - uni.night.value);
    this.bow.visible = left > 0 && glow > 0.02;
    if (this.bow.visible) {
      this.bow.material.uniforms.uGlow.value = glow;
    }
    // Veil over the picture: fog, smog, dust of a heatwave, blue of a deep frost.
    const smog = S.cities[S.viewCity]?.smog,
      dim = S.saga.dim,
      v =
        live && dim > 8
          ? ['92,80,70', 0.1 + dim * 0.0032]
          : live
            ? smog
              ? ['196,164,104', 0.24]
              : VEIL[W]
            : undefined,
      key = v ? `${v[0]},${v[1]}` : '';
    if (key !== this.veiled) {
      this.veiled = key;
      this.veil.style.opacity = v ? '1' : '0';
      if (v)
        this.veil.style.background = `linear-gradient(rgba(${v[0]},${v[1]}), rgba(${v[0]},${(v[1] as number) * 0.55}) 60%, rgba(${v[0]},${v[1]}))`;
    }
  }
  /**
   * Rings where drops hit, around the point one looks at: a hand wide on the film of water of a street, wider on a pond,
   * and none at all on a lawn, which drinks them.
   */
  private splash(W: string, live: boolean, sec: number) {
    const many = { drizzle: 260, rain: 700, storm: 1100, hail: 500 }[W] ?? 0,
      R = this.zoom * 0.95,
      wet = live && many > 0 && S.weather.temp > 0 && this.zoom < 9 && !this.lean && !this.wasUnder;
    this.drops.count = wet ? many : 0;
    if (!wet) return;
    for (let i = 0; i < many; i++) {
      // Each ring lives a third of a second, then the next one appears somewhere else.
      const u = sec * 2.9 + hash(i * 3.7),
        k = Math.floor(u),
        f = u - k,
        x = Math.floor(this.target.x) + (hash(i + k * 1.37) * 2 - 1) * R,
        z = Math.floor(this.target.z) + (hash(i * 1.9 + k * 2.11 + 9) * 2 - 1) * R,
        inside = x >= 1 && z >= 1 && x <= MAP - 2 && z <= MAP - 2,
        y = inside ? this.yRoad(x, z) : 0,
        pond = y < SEA,
        s = pond ? 0.004 + f * 0.024 : 0.002 + f * 0.0085;
      if (!inside || !(pond || S.road[idx(Math.floor(x), Math.floor(z))])) {
        this.drops.setMatrixAt(i, this.m4.makeScale(0, 0, 0));
        continue;
      }
      this.m4.makeScale(s, 1, s).setPosition(x, Math.max(SEA, y) + 0.014, z);
      this.drops.setMatrixAt(i, this.m4);
      this.drops.setColorAt(i, this.c.setScalar((1 - f) * (1 - uni.night.value * 0.6)));
    }
    this.drops.instanceMatrix.needsUpdate = true;
    if (this.drops.instanceColor) this.drops.instanceColor.needsUpdate = true;
  }
  private drops!: T.InstancedMesh;
  /** When the light was last computed. */
  private lit = 0;
  private gloom = 1;
  private airy = new T.Color('#a9cbe0');
  private sky = '';
  private airAt = 0;
  /** Slow traces of the weather: fog in the valleys, soaked ground, ice on the water. */
  private climate(sec: number) {
    const dt = Math.min(0.5, Math.max(0, sec - this.airAt)),
      W = S.weather,
      to = (u: { value: number }, aim: number, pace: number) => {
        u.value += (aim - u.value) * (1 - Math.exp(-dt * pace));
      },
      rain = W.temp > 0 ? ({ storm: 1, rain: 0.8, hail: 0.6, drizzle: 0.45 }[W.kind as string] ?? 0) : 0;
    this.airAt = sec;
    to(uni.wet, rain, rain > uni.wet.value ? 0.25 : 0.05);
    to(uni.ice, S.wild.ice / 100, 0.5);
    // Mist also rises from the water on calm, cold mornings.
    const h = (now() / 6) % 24;
    this.mist.update(
      W.kind === 'fog' ? 1 : W.kind === 'clear' && W.wind < 0.3 && W.temp < 12 && h > 4.5 && h < 8.5 ? 0.35 : 0,
      dt,
    );
  }
  private bowUntil = 0;
  private bow = rainbow();
  private veiled = '';
  private veil = document.createElement('div');
  private streams!: Streams;
  private cataracts!: Cataracts;
  /** How loud the falls are where the player looks, 0 to 1. */
  get roar(): number {
    return this.cataracts.roar(this.target.x, this.target.z, this.zoom);
  }
  private readonly beacons: Beacons;
  private terraces!: Terraces;
  private penstocks!: Penstocks;
  private mist!: Mist;
  labels: (HTMLElement | null)[] = [];
  names: (HTMLElement | null)[] = [];
  /** Name plates of the villages. */
  readonly signs = new Map<number, HTMLElement>();
  /** Pins over the calls for help, by call. */
  readonly pins = new Map<number, HTMLElement>();
  /** Marks of the town over ruins and full streets, see ui/marks.tsx. */
  readonly marks = new Map<string, { e: HTMLElement; x: number; z: number }>();
  private placeTip() {
    const t = this.tipAt,
      e = this.tip;
    if (!t || !e || e.hidden) return;
    const x = cx(t.at) + t.n / 2,
      z = cy(t.at) + t.n / 2;
    this.v.set(x, this.yAt(x, z) + 0.6 + t.n * 0.28, z).project(this.cam);
    e.style.transform = `translate(${Math.round(((this.v.x + 1) / 2) * innerWidth)}px, ${Math.round(((1 - this.v.y) / 2) * innerHeight)}px) translate(-50%, -100%)`;
  }
  private placeLabels() {
    for (const q of S.wild.calls) {
      const e = this.pins.get(q.i);
      if (!e) continue;
      const x = cx(q.at) + 0.5,
        z = cy(q.at) + 0.5;
      this.v.set(x, this.yAt(x, z) + 0.9, z).project(this.cam);
      // Seen from very far, one would only see pins.
      const on = this.zoom < 90 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (on)
        e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
    for (const { e, x, z } of this.marks.values()) {
      this.v.set(x, this.yAt(x, z) + 1.75, z).project(this.cam);
      const on = this.zoom < 70 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (on)
        e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
    S.places.forEach((p, i) => {
      const e = this.names[i];
      if (!e) return;
      // Written on the map only from high above, like an atlas.
      const on = this.zoom > 40;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (!on) return;
      this.v.set(p.x, Math.max(SEA, this.yAt(p.x, p.y)) + 0.6, p.y).project(this.cam);
      e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -50%)`;
    });
    for (const h of S.wild.hamlets) {
      const e = this.signs.get(h.id);
      if (!e) continue;
      const on = this.zoom > 22;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (!on) continue;
      this.v.set(h.x + 0.5, this.yAt(h.x, h.y) + 1.2, h.y + 0.5).project(this.cam);
      e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
    for (const c of S.cities) {
      const e = this.labels[c.id];
      if (!e) continue;
      const on = this.zoom > 48;
      e.style.visibility = on ? 'visible' : 'hidden';
      if (!on) continue;
      this.v.set(c.x + 2, 6, c.y + 2).project(this.cam);
      e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px, ${((1 - this.v.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
    }
  }
  /** Cost of the last frame: draw calls, triangles, CPU milliseconds. */
  cost = { calls: 0, tris: 0, cpu: 0 };
  fps = 60;
  private bg = new T.Color();
  private wasSnow = 0;
  /** Time of the last step at the wheel, in seconds. */
  private drove = 0;
  /** The camera in use: from the sky, or from the driver's seat. */
  get lens(): T.OrthographicCamera | T.PerspectiveCamera {
    return this.pilot.on ? this.pilot.cam : this.cam;
  }
}

/** Atlas of 32 tiles: 16 junctions for the street, 16 for the avenue. */
export { CELLS };
