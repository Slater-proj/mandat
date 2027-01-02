/** Measures and small rules shared by the parts of the map view. */

import {
  CELL_M,
  COST,
  carries,
  climbs,
  HS,
  isGreen,
  MAP,
  mendCost,
  NETS,
  type Network,
  ON_DUTY,
  QUARTER_HUES,
  ROUTE_HUES,
  SUBMARINE,
  sight,
  TRADE,
  type TripDTO,
  WATER,
  wearOf,
  ZONES,
} from '@mandat/shared';
import * as T from 'three';
import { S, type Tool } from '../state.ts';
import { covered } from './bends.ts';
import type { Deed } from './crowd.ts';
import type { FallKind } from './elements.ts';
import type { Job } from './errands.ts';
import type { Journey } from './journeys.ts';
import { BEYOND } from './look.ts';
import { source } from './outland.ts';
import { pose } from './poses.ts';
import type { Moment } from './tribune.ts';

export const SEA = (WATER - 0.45) * HS,
  M1 = MAP + 1,
  N = MAP * MAP;
/** Colours of the tools on the ground. */
/** Forest plans on the map: selective, clear-cut, protected. */
export const PLAN_TINT: [number, number, number][] = [
  [0, 0, 0],
  [255, 201, 51],
  [226, 88, 72],
  [70, 190, 150],
];
export const ZONE_TINT = [
    [0, 0, 0],
    [70, 190, 95],
    [60, 130, 235],
    [240, 180, 50],
    [150, 110, 235],
  ],
  NET_TINT = { power: [255, 207, 74], water: [63, 159, 208], gas: [226, 128, 60] };
export const tint = (t: Tool) =>
  t.k === 'zone'
    ? ZONE_TINT[t.zone]
    : t.k === 'net'
      ? NET_TINT[t.net]
      : t.k === 'brush'
        ? [150, 205, 120]
        : [255, 201, 51];
export const rgb = (l: readonly string[]) => l.map((c) => [1, 3, 5].map((k) => Number.parseInt(c.slice(k, k + 2), 16))),
  HUES = rgb(QUARTER_HUES),
  LINE_HUES = rgb(ROUTE_HUES);
/** Rough price of a tool on one cell, for the label next to it. The server does the real accounts. */
export function quote(t: Tool, i: number): number {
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
export function heights(zone: number, l: number[]): string {
  if (!climbs(ZONES[zone]) || !S.worth) return '';
  const best = Math.max(...l.map((i) => (S.owner[i] ? carries(S.worth![i]) : 2))),
    most = S.edit.floors;
  return most > best
    ? `, le sol porte ${best} étages aujourd’hui, ${most} permis`
    : most
      ? `, jusqu’à ${most} étages`
      : `, le sol porte ${best} étages`;
}
export function smallHomes(l: number[]): string {
  const s = new Set<number>();
  for (const i of l) {
    const b = S.buildings.get(S.at[i]);
    if (b?.type === 'res' && b.lv === 1 && !b.l) s.add(b.id);
  }
  return s.size > 1 ? `${s.size} petites maisons` : s.size ? '1 petite maison' : 'aucune petite maison';
}
/** The network as shared/carriage.ts reads it to plan works. Layers are replaced on arrival: read again each time. */
export const SITE: Network = {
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
export const mobile = matchMedia('(pointer: coarse)').matches;
/** Light left by each sky, colour of the horizon, what falls, and the veil over the picture. */
export const DIM: Record<string, number> = {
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
/** Nobody presses the grass down when the map is seen from above. */
export const NOWHERE = { x: -99, z: -99 };
/** Closest the eye can get: half the height of the image, in cells. */
export const CLOSE = 1.2;
/** Widest view: the whole region, whatever its size. */
export const REACH = Math.max(130, MAP * 0.82),
  /** Above this zoom a tree is two pixels wide. */
  HIGH = 105;
/** Time given to the building of the town between two breaths of the page, on arrival, in ms. */
export const SLICE = 45;
/** Most fires drawn at once. */
export const FIRES = 2600;
/** Puffs of smoke above all chimneys. */
export const FUMES = 230 * 8;
/** While time flies, works of the whole region wait this long for one another before the land is redrawn, in ms. */
export const GATHER = 9000;
/** The same in the street, for whatever is further from the player than `BESIDE` cells. */
export const UNHURRIED = 20_000,
  BESIDE = 16;
export const CH = 16,
  NC = Math.ceil(MAP / CH);
/** Drawn block by block with its neighbours. Larger plots have a plan of their own, see parcels.ts. */
export const zoned = (b: { type: string; n: number }) =>
  b.n < 2 && (b.type === 'res' || b.type === 'com' || b.type === 'off' || b.type === 'ind');
/** Colours of the map of a utility, by state of the cell (see SUPPLY). */
export const SUPPLY_TINT: ([number, number, number, number] | undefined)[] = [];

/** Binomial blur of an RGBA square, in place, edges repeated. */
export function* soften(d: Uint8Array, n: number): Job {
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
/** Flat frame around the map, one vertex per cell corner. Heights and colours come from the map itself: see outland.ts. */
export function outskirts() {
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
      const [u, v] = source(x, z);
      uv[i * 2] = u / MAP;
      uv[i * 2 + 1] = v / MAP;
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

export interface Tip {
  /** Corner of the plot, and its side: the label stands above its middle. */
  at: number;
  n: number;
  text: string;
  bad: boolean;
  /** Show the button that builds. */
  ask: boolean;
}
/** Tinted ground with the lines of the grid: strong on the cells that matter, fading away from the pointer. */
export function overlay(map: T.Texture, u: { uPen: { value: T.Vector4 } }) {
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
export const pastime = (act: number, id: number, young: boolean, at: string): Deed => {
  const d = doing(act, id, young, at);
  return d === 'shout' ? 'cheer' : d === 'talk' && id % 5 === 0 ? 'phone' : d;
};
/** On the way to their job or back: that is when people wear its clothes in the street. */
export const commutes = (id: number, t?: TripDTO): boolean => {
  const n = t && S.looks.get(id),
    garb = n ? wearOf(n).garb : 'plain';
  if (!t || !ON_DUTY.has(garb) || garb === 'apron') return false;
  return [t.f, t.t].some((b) => !!b && TRADE[S.buildings.get(b)?.type ?? 'res'] === garb);
};
export const CALM = matchMedia('(prefers-reduced-motion: reduce)');
export { BUMPER } from './walls.ts';
export const STAND = pose();
/** What an activity of the simulation looks like: same order as `sendCrowd` on the server. */
/** Rank of 'clinic' in that list. */
export const WAITING = sight('clinic');
/** A square where nothing is said yet. */
export const HUSH: Moment = { up: true, on: false, talks: false, part: -1, share: 50 };
export const doing = (act: number, id: number, young: boolean, at: string) =>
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
export const RIM = 16;
/** What the bend of a line looks like, in words: its radius in metres, once it fits between both ends. */
export const bendName = (r: number, dx: number, dy: number) => {
  const m = Math.min(Math.abs(dx), Math.abs(dy)),
    R = Math.min(r, m);
  return !m ? 'aucun' : R ? `de ${R * CELL_M} m` : 'à angle droit';
};
/** Bicycles of the town. */
export const SHARED = '#25b365';
/** Height of children compared with adults: under thirteen, and those who still hold a hand. */
export const CHILDHOOD = 0.74,
  TODDLER = 0.56,
  /** Whoever still holds a hand, compared with the scanned children. */
  SMALL = 0.78;

/** Something stands or runs on this cell: its ground is not for machines to shape. */
export const built = (i: number) => !!(S.road[i] || S.rail[i] || S.at[i] || S.wall[i] || covered[i]);

/** Cells around a house where a building of several floors makes the place a town. */
export const CITY = 4;
/** Vehicles of the region that come for a site: site yellow, like machines on hire everywhere. */
export const GUESTS = { hue: -1 };
/** Attitudes of somebody who has a seat, a saddle or a rope: they stay where the game puts them. */
/** One arm's length from the door they leave or reach: somebody pushes it. */
export const ARM = 0.07,
  atDoor = (t: Journey | undefined) =>
    !!t && t.m === 0 && !t.w && ((!!t.t && t.L - t.e < ARM) || (!!t.f && !t.from && t.e < ARM));
export const SEATED_ACTS = new Set(['sit', 'ride', 'moto', 'kick', 'ski', 'board', 'climb']);
/** Where a walker is, which way they face, and how far they are from the middle of the street. */
export interface Paced {
  x: number;
  z: number;
  a: number;
  off: number;
  /** How far along the way this was, in cells. */
  e: number;
}
/** Rhythm of a held terrain brush, in milliseconds. */
export const BEAT = 150;

/** The usual view from above, in radians. */
export const TILT = Math.atan2(100, 130);
