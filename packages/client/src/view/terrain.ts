/** The ground of the map: heights, banks, colours of the soil and of the layers laid over it. */

import {
  ASH,
  BRUSHES,
  type BType,
  BUILDINGS,
  balance,
  brinks,
  CELL_M,
  COST,
  cx,
  cy,
  DIG_UNIT,
  EXTRACTS,
  earthBill,
  HAMLET,
  HIGHWAY,
  HS,
  hamletAt,
  heightOf,
  idx,
  inMap,
  isTrack,
  lift,
  MAP,
  NUISANCE,
  opposite,
  oversize,
  planCost,
  planExit,
  STEP_M3,
  type Study,
  SURVEY,
  sculpt,
  snowline,
  study as survey,
  TICKS_PER_DAY,
  VEINS,
  WATER,
  whiteAt,
} from '@mandat/shared';
import * as T from 'three';
import { isGod, myCity, S } from '../state.ts';
import { along } from './almanac.ts';
import { fare, isFlow, isReach } from './beacons.ts';
import { covered } from './bends.ts';
import { chisel } from './cataract.ts';
import {
  advice,
  advise,
  cells,
  drawRoute,
  estimate,
  foresee,
  haunt,
  leads,
  present,
  refused,
  stroked,
  wilds,
} from './drafting.ts';
import type { Job } from './errands.ts';
import { patch } from './flora.ts';
import { grading } from './grade.ts';
import { stands } from './kerb.ts';
import { crags, ROUGH } from './lift.ts';
import { setDug, uni } from './look.ts';
import { exits, fold, shaped } from './outland.ts';
import { anchor, bother, gives, lane, levelled, plot, verdict, within } from './placing.ts';
import { knollAt } from './planting.ts';
import { block, carve, rounding, STEPS } from './round.ts';
import { cellsOf } from './routing.ts';
import { hash } from './surface.ts';
import { shade, TINTS } from './tints.ts';
import { quays } from './traffic.ts';
import type { View } from './view.ts';
import {
  bendName,
  built,
  CH,
  HUES,
  heights,
  LINE_HUES,
  M1,
  N,
  NC,
  PLAN_TINT,
  quote,
  SEA,
  SITE,
  SUPPLY_TINT,
  smallHomes,
  soften,
  type Tip,
  tint,
  ZONE_TINT,
} from './yardstick.ts';

// --- ground geometry ---
export function softened(c: Float32Array) {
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
export function levels() {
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
export function* raiseGround(view: View): Job {
  view.ways.survey();
  stands.survey();
  yield;
  // Tracks need the same earthworks as roads.
  const ways = S.road.map((r, i) => r || S.rail[i] || covered[i]),
    g0 = yield* grading(S.h, ways, S.at, MAP, WATER, levels(), quays(), S.road);
  chisel(g0.ground, M1, S.h, (i) => !!ways[i] || S.at[i] > 0);
  const c = g0.ground.map(lift),
    plain = !view.fine;
  // Not where somebody has levelled the ground, a street, a village, a resort, nor in the bed of a torrent.
  const calm = gentle(ways);
  for (let y = 0; y < M1; y++)
    for (let x = 0; x < M1; x++) {
      const i = y * M1 + x;
      if (g0.ground[i] > ROUGH && calm[i]) c[i] += crags(x, y, g0.ground[i]) * calm[i];
    }
  if (plain) dent(c);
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
    soft = softened(c).map(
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
  const lay = view.fine ? yield* curve(view, c) : null;
  yield;
  // In place, all at once. Only blocks whose ground moved are redrawn.
  const old = view.corner.slice();
  view.corner.set(c);
  view.dented = plain;
  const moved = (x: number, y: number) =>
      inMap(x, y) && Math.abs((pads[idx(x, y)] || 0) - (view.pads[idx(x, y)] || 0)) > 0.004,
    pads = g0.pads.map(lift);
  for (let i = 0; i < c.length; i++) view.deck[i] = Math.max(lift(g0.deck[i]), SEA + 0.12);
  for (let y = 0; y < MAP; y += CH)
    for (let x = 0; x < MAP; x += CH) {
      let ch = false;
      for (let b = y; b <= y + CH && !ch; b++)
        for (let a = x; a <= x + CH; a++)
          if (Math.abs(old[b * M1 + a] - c[b * M1 + a]) > 0.004 || moved(a, b)) {
            ch = true;
            break;
          }
      if (ch) view.stale.add((y / CH) * NC + x / CH);
    }
  // Each building now stands level with the street of its gate, and not on the highest corner of its plot.
  view.pads.set(pads);
  const g = view.ground.geometry,
    p = g.attributes.position as T.BufferAttribute,
    ix = g.index!,
    bd = view.bed.image.data as Uint8Array;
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
  view.bed.needsUpdate = true;
  // The player may have left the ground in the meantime.
  if (lay && view.fine) {
    lay();
    view.scenery?.relief();
  }
  yield* landed(view);
  view.dirty.tree = view.dirty.b = true;
  yield;
  // The land beyond the edge mirrors the region.
  view.exits = exits(
    (x, z) => view.yAt(x, z, view.deck),
    (x, z) => view.yAt(x, z),
    SEA,
  );
  const out = view.beyond.geometry,
    op = out.attributes.position as T.BufferAttribute,
    on = out.attributes.normal as T.BufferAttribute;
  for (let i = 0; i < op.count; i++) {
    if (i % 12000 === 11999) yield;
    const x = op.getX(i),
      z = op.getZ(i),
      k = fold(z) * M1 + fold(x);
    op.setY(i, c[k]);
    if ((x < 0 || z < 0 || x > MAP || z > MAP) && shaped(view.exits, x, z).k > 0) {
      // Levelled for a way that leaves the map.
      const a = view.yOut(x - 1, z) - view.yOut(x + 1, z),
        b = view.yOut(x, z - 1) - view.yOut(x, z + 1),
        l = Math.hypot(a, 2, b);
      op.setY(i, view.yOut(x, z));
      on.setXYZ(i, a / l, 2 / l, b / l);
      continue;
    }
    on.setXYZ(i, nn.getX(k) * (x < 0 || x > MAP ? -1 : 1), nn.getY(k), nn.getZ(k) * (z < 0 || z > MAP ? -1 : 1));
  }
  op.needsUpdate = on.needsUpdate = true;
}
/** How far the rock may break at each corner of the map: 0 by a way, a building or a torrent, 1 a few steps away. */
export function gentle(ways: ArrayLike<unknown>) {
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
export function dent(c: Float32Array) {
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
/** Gives the map its own angular ground back. */
export function flatten(view: View) {
  for (const m of view.tiles) {
    m.geometry.dispose();
    view.scene.remove(m);
  }
  view.tiles = [];
  view.fine = null;
  view.ground.visible = true;
}
/** Rounds the ground above these corners. The result is put in place by the function it returns. */
export function* curve(view: View, corner: Float32Array): Generator<void, () => void, void> {
  const fine = new Float32Array((MAP * STEPS + 1) ** 2),
    hard = new Uint8Array(M1 * M1);
  for (let i = 0; i < N; i++)
    if (built(i)) {
      const a = cy(i) * M1 + cx(i);
      hard[a] = hard[a + 1] = hard[a + M1] = hard[a + M1 + 1] = 1;
    }
  const curved = yield* rounding(corner, hard, MAP, fine, (i) => !!(S.road[i] || S.rail[i] || covered[i]));
  if (!view.dented) carve(fine, curved, MAP, S.digs, DIG_UNIT, built);
  const tiles: T.Mesh[] = [],
    size = 20;
  for (let z = 0; z < MAP; z += size)
    for (let x = 0; x < MAP; x += size) {
      yield;
      const m = new T.Mesh(block(fine, curved, MAP, x, z, size), view.ground.material);
      m.receiveShadow = true;
      tiles.push(m);
    }
  return () => {
    // The scenery holds on to the array itself.
    const keep = view.fine;
    flatten(view);
    if (keep) keep.set(fine);
    view.fine = keep ?? fine;
    view.ground.visible = false;
    view.tiles = tiles;
    view.scene.add(...tiles);
  };
}
/** The land has its new shape: water and walls follow it. */
export function* landed(view: View): Job {
  const banks = shores(view);
  if (banks !== view.banked) {
    yield* view.streams.dig((x, z) => view.yAt(x, z), view.ways);
    view.banked = banks;
    view.cataracts.build(
      (x, z) => view.yAt(x, z),
      view.streams.soak,
      (i) => S.road[i] > 0 || S.rail[i] > 0 || S.at[i] > 0,
    );
  }
  yield;
  yield* view.terraces.build(S.buildings.values(), view);
  view.penstocks.build((x, z) => view.yAt(x, z));
  if (view.rambles) view.rambles.dirty = true;
}
/**
 * Everything the streams and the falls are drawn from: their course, and the ground and the ways beside them. A house
 * built at the other end of the region is no reason to dig every bed again.
 */
export function shores(view: View): string {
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
      mix(view.corner[cy(i) * M1 + cx(i)]);
    }
  // On foot the ground is drawn finer, with every hole that was dug.
  if (view.fine) for (const [i, l] of S.digs) if (near[i]) for (const v of l) mix(v + i * 0.01);
  return `${+!!view.fine}:${s}`;
}
/** Layer fingerprint: avoids recomputing everything when a message does not concern it. */
export function print(...l: ArrayLike<number>[]) {
  let s = 17;
  for (const a of l) for (let i = 0; i < N; i++) s = (Math.imul(s, 31) + a[i]) | 0;
  return s;
}
/** Colours of the ground, a few rows at a time. The picture keeps the old ones until all is ready. */
export function* paintGround(view: View): Job {
  setDug(S.digs, S.dugOn, Math.floor(S.tick / TICKS_PER_DAY));
  const slide = (l: number[][]) =>
      [0, 1, 2].map((c) =>
        along(
          l.map((q) => q[c]),
          view.turn,
        ),
      ),
    tf = slide([
      [118, 124, 88],
      [112, 150, 66],
      [124, 146, 66],
      [122, 138, 72],
    ]);
  uni.turf.value.setRGB(tf[0] / 255, tf[1] / 255, tf[2] / 255, T.SRGBColorSpace);
  uni.turfK.value = along([0.85, 0.65, 0.65, 0.85], view.turn);
  const d = view.easel,
    // Hoarfrost only: the snow itself is laid by the shader.
    snow = along([0.1, 0, 0, 0], view.turn),
    W = MAP * 2;
  const G = slide([
      [138, 142, 108],
      [116, 158, 78],
      [128, 154, 78],
      [132, 146, 80],
    ]),
    summit = snowline(view.turn);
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
      const stone = h < WATER ? 0 : Math.min(1, knollAt((x + 0.5) / 2, (y + 0.5) / 2) * 2.2);
      if (stone > 0) {
        r += (186 - r) * stone * 0.8;
        g += (176 - g) * stone * 0.8;
        b += (142 - b) * stone * 0.8;
      }
      const run = view.alps.piste.has(i);
      if (run && h < 24) {
        // Mown under the snow, and a lighter green all summer long.
        r += (136 - r) * 0.45;
        g += (172 - g) * 0.45;
        b += (92 - b) * 0.45;
      }
      if (run && h > 6 && view.alps.boost(i)) {
        // Snow cannons whiten a run before the rest. Everywhere else the shader lays the snow, by altitude.
        const t = whiteAt(h + n / 5, summit - view.alps.boost(i));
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
  (view.gTex.image.data as Uint8Array).set(d);
  view.gTex.needsUpdate = true;
}
/** Overlay: zones, territories, heat maps and tool preview. */
export function paintOver(view: View) {
  const d = view.oTex.image.data as Uint8Array,
    t = S.tool,
    xray = S.layerId === 'underground',
    god = isGod(),
    me = S.me && S.me.city >= 0 ? S.me.city + 1 : -1,
    L = S.layer,
    terr = S.layerId === 'territory',
    towns = t?.k === 'quarterPaint' || S.tint === 'quarters';
  d.fill(0);
  const fit = advice(view, t),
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
  if (t?.k === 'route') drawRoute(view, set);
  else if (S.tint === 'routes')
    for (const c of S.cities)
      for (const r of c.routes) {
        const l = S.lines.find((q) => q.route === r.id),
          h = LINE_HUES[r.hue % LINE_HUES.length];
        if (l) for (const i of cellsOf(l.p)) set(i, h[0], h[1], h[2], l.on ? 235 : 120);
        for (const i of r.stops) set(i, 255, 255, 255, 250);
      }
  if (t) for (const i of myCity()?.mine?.mines ?? []) set(i, 226, 60, 50, 230);
  const at = view.pinned >= 0 ? view.pinned : view.hover;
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
      spot = view.pinned >= 0 ? at : anchor(type, at),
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
    estimate(0);
    haunt(view, type, spot, v);
    const reach = v.why || !R ? 0 : within(type, spot).length,
      lots = god || type === 'rig' ? 0 : l.filter((i) => !S.owner[i]).length;
    tip = {
      at: spot,
      n: BUILDINGS[type].size,
      text:
        v.why ||
        [
          lots && `Terrain acheté au passage, ${lots * COST.annex} €`,
          !god && levelled(type, cx(spot), cy(spot)),
          access.length && `Rue prolongée devant l’entrée, ${access.length * COST.street} €`,
          gives(type, spot),
          reach && `${reach} bâtiment${reach > 1 ? 's' : ''} à portée`,
          ill.homes &&
            `${ill.homes} logement${ill.homes > 1 ? 's' : ''} gêné${ill.homes > 1 ? 's' : ''} : ${NUISANCE[type]!.how}`,
        ]
          .filter(Boolean)
          .join('. '),
      bad: !!v.why,
      ask: view.pinned >= 0 && !v.why,
    };
  } else {
    haunt(view, '', 0, null);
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
      const q = hamletAt(wilds(me), cx(at), cy(at)),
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
      const s = stroked(view, t.mode, view.drag ? idx(view.drag.x, view.drag.y) : at, at),
        can = (i: number) => !S.at[i] && (god || S.owner[i] === me);
      earth = sculpt(S.h, can, s);
      const { up, down } = balance(S.h, earth),
        big = oversize(s),
        price = god ? 0 : Math.round(earthBill(myCity()?.mine?.soil ?? 0, up, down).cost);
      for (const i of cells(view, t, at, at)) set(i, 255, 255, 255, can(i) ? 90 : 0);
      for (const [i, h] of earth)
        if (h > S.h[i]) set(i, 250, 184, 60, 150);
        else set(i, 92, 158, 242, 150);
      digs = { dig: down * STEP_M3, fill: up * STEP_M3 };
      estimate(price);
      const wrong = big || (can(at) ? '' : 'Hors de votre terrain, ou déjà bâti');
      if (BRUSHES[t.mode].line ? view.drag : wrong)
        tip = {
          at,
          n: 1,
          text:
            wrong ||
            (t.mode === 'pad'
              ? `${(Math.abs(cx(at) - view.drag!.x) + 1) * CELL_M} × ${(Math.abs(cy(at) - view.drag!.y) + 1) * CELL_M} m`
              : `${Math.round(Math.hypot(cx(at) - view.drag!.x, cy(at) - view.drag!.y) * CELL_M)} m`) +
              (price ? `, ≈ ${price.toLocaleString('fr-FR')} €` : ''),
          bad: !!wrong,
          ask: false,
        };
    } else if (t && t.k !== 'route' && (at >= 0 || view.drafting)) {
      const draft = view.drafting,
        list = draft ? view.planner.ahead(at) : cells(view, t, view.root >= 0 ? view.root : at, at),
        from = draft ? list[0] : view.root >= 0 ? view.root : at,
        drawing = draft ? list.length > 1 : view.root >= 0;
      if (view.draws(t) && drawing && list.length > 1)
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
          bad = refused(t, i, own, god),
          z = tint(t);
        if (!bad) price += quote(t, i);
        else stop++;
        if (bad) set(i, 226, 60, 50, 190);
        else set(i, z[0], z[1], z[2], 225);
      }
      // Both ends of a line stand out: that is where the eye checks the alignment.
      if (drawing && list.length > 1 && t.k !== 'zone')
        for (const i of [list[0], list[list.length - 1]])
          if (!refused(t, i, god || S.owner[i] === me, god)) set(i, 255, 255, 255, 235);
      estimate(god ? 0 : price);
      const wrong = study?.why || works?.why || '',
        lost = t.k === 'rail' && drawing && list.length > 1 && !leads(list);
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
              : `${list.length * CELL_M} m${view.draws(t) && !draft && S.edit.shape === 'corner' ? `, virage ${bendName(S.edit.bend, cx(at) - cx(from), cy(at) - cy(from))}` : ''}`;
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
  if (!earth) present(view, study, null);
  else present(view, null, digs);
  view.plans.ground(S.h, earth);
  view.plans.pins(view.drafting ? S.edit.draft.nodes : [], S.edit.draft.sel);
  const line = view.drafting
    ? view.planner.ahead(at)
    : view.draws(t) && at >= 0 && view.root >= 0
      ? cells(view, t!, view.root, at)
      : [];
  foresee(view, t?.k === 'road' && t.level === HIGHWAY ? [line, line.length > 1 ? opposite(line) : []] : [line], t);
  // On a touch screen no pointer hovers: the start of the line has to show by itself.
  if (view.chain >= 0 && view.draws(t)) set(view.chain, 255, 255, 255, 250);
  if (at >= 0) view.mesh.uPen.value.set(cx(at) + 0.5, cy(at) + 0.5, t ? 1 : 0, t?.k === 'build' ? 18 : 13);
  else view.mesh.uPen.value.z = t && !xray ? 0.6 : 0;
  advise(view, tip);
  view.over.visible =
    !!t || !!S.layerId || !!S.tint || (me > 0 && S.zone.some((z, i) => z > 0 && !S.at[i] && S.owner[i] === me));
  view.oTex.needsUpdate = true;
}
