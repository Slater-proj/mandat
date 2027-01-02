/** Streets, lamps and buildings of the map, put up piece by piece without a jerk. */

import {
  type BuildingDTO,
  CELL,
  cx,
  cy,
  greenLook,
  HIGHLAND,
  idx,
  inHamlet,
  inMap,
  isGreen,
  isOpen,
  isTrack,
  MAP,
  packGreen,
  RULE_REST,
  taken,
  venueOf,
  WATER,
} from '@mandat/shared';
import * as T from 'three';
import { now, S } from '../state.ts';
import { covered, paved } from './bends.ts';
import { construct, dress, Raw, scaffold, veil } from './build.ts';
import { sweep } from './drafting.ts';
import type { Job } from './errands.ts';
import { PLAIN } from './essences.ts';
import { FLUES } from './estates.ts';
import { hold } from './grove.ts';
import { bars, opened, stands } from './kerb.ts';
import { setGroom } from './look.ts';
import { make, planOf } from './make.ts';
import { variants, type Yard } from './models.ts';
import { ablaze, burning, facesOf } from './openings.ts';
import { halts, platforms } from './platforms.ts';
import { inWorks, step, steps, turned } from './rise.ts';
import { readRules } from './rules.ts';
import { snug, snugly, spare } from './snug.ts';
import { HEAD } from './streetlight.ts';
import { DARK, hash, MEND } from './surface.ts';
import { landed } from './terrain.ts';
import { berthing, facing, onAvenue } from './traffic.ts';
import { vacant } from './vacant.ts';
import type { View } from './view.ts';
import { survey as surveyed } from './walls.ts';
import { BUMPER, CH, CITY, FIRES, M1, N, NC, zoned } from './yardstick.ts';

/** How far around the player a town has to stand before it is shown, in cells: more than fits in the first picture. */
export const AROUND = 48;
export function* buildRoads(view: View): Job {
  sweep(view);
  setGroom(S.lawn, S.wood, S.tree);
  readRules();
  yield* view.ways.build(S.lines);
  yield;
  view.islands.build((x, z) => view.yRoad(x, z));
  view.halts.geometry.dispose();
  view.halts.geometry = platforms(halts(S.lines), (x, z) => view.yRoad(x, z));
  view.traffic.gate();
  yield;
  view.life.buildWalls();
  view.life.buildLines();
  yield;
  view.alps.dirty = true;
  yield* landed(view);
  if (view.wasUnder) view.life.underground(true);
  yield;
  putLamps(view);
}
/** What the streets owe to the buildings along them: gates, garages and the walls that hold the plots. */
export function frontage(): number {
  let s = 17;
  // Traffic lights come with the people.
  for (const c of S.cities) s = (Math.imul(s, 31) + Math.round(c.pop / 50)) | 0;
  for (const b of S.buildings.values()) {
    for (const n of [b.id, b.lv, b.n, b.v, b.ext, b.look, b.st, b.gen]) s = (Math.imul(s, 31) + (+n || 0)) | 0;
    for (let i = 0; i < b.type.length; i++) s = (Math.imul(s, 31) + b.type.charCodeAt(i)) | 0;
  }
  return s;
}
/** Where the lamp post of a cell of street stands, from its corner: none when every spot is in somebody's way. */
export function lampAt(x: number, y: number): [number, number] | null {
  const to = (a: number, b: number) => inMap(x + a, y + b) && S.road[idx(x + a, y + b)] > 0,
    // On the outside of a bend, never on the tarmac.
    u = +to(-1, 0) - +to(1, 0),
    w = +to(0, -1) - +to(0, 1),
    // How far from the middle, on the outer side of a corner: its pavement turns with it.
    far = u && w ? 0.15 : 0.4;
  if (u && w && opened(x, y)) return null;
  // Along a straight street, or across the bottom of a dead end, it slides a little to leave the garages free.
  const slideX = !u && (!!w || (to(-1, 0) && !to(0, -1))),
    slideZ = !w && !(!u && to(-1, 0)),
    spot = (s: number, side: number): [number, number] => [
      0.5 + (u || (slideX ? s : side)) * far,
      0.5 + (w || (slideZ ? s : side)) * far,
    ];
  // On the other pavement when this one has a gate all along.
  for (const side of [-1, 1])
    for (const s of [-1, 1, -0.4, 0.4]) {
      const [a, b] = spot(s, side);
      if (!bars(x + a, y + b)) return [a, b];
    }
  return null;
}
/** Lamp posts, on the pavement, clear of the gates and garages known so far. */
export function putLamps(view: View) {
  view.gated = stands.gates;
  view.lamped = performance.now();
  view.traffic.posts(true);
  let lp = 0;
  for (let i = 0; i < N && lp < 9000; i++) {
    const lv = S.road[i];
    // Lamps light streets where people live, and motorways.
    if (!lv || S.h[i] < WATER || !(paved[i] || lv === 3) || isTrack(S.surf[i]) || (cx(i) + cy(i) * 2) % 3) continue;
    const x = cx(i),
      y = cy(i),
      spot = lampAt(x, y);
    if (!spot) continue;
    const [a, b] = spot,
      h = view.yRoad(x + a, y + b) - 0.012;

    // The head of the lamp leans over the road: its pool is there, not in the middle of the cell.
    view.m4.makeTranslation(x + a + (0.5 - a) * 0.4, view.yRoad(x + 0.5, y + 0.5) + 0.035, y + b + (0.5 - b) * 0.4);
    view.lamps.setMatrixAt(lp, view.m4);
    view.m4.makeRotationY(Math.atan2(b - 0.5, 0.5 - a)).setPosition(x + a, h, y + b);
    view.posts.setMatrixAt(lp++, view.m4);
  }
  view.lamps.count = view.posts.count = lp;
  view.posts.instanceMatrix.needsUpdate = true;
  view.lamps.instanceMatrix.needsUpdate = true;
  view.shopHours = -1;
  view.shock?.hide();
  // Nobody leans a bicycle against a lamp post that was not there before.
  stands.recheck(S.buildings.keys());
}
/** Tells the map of lights where the lamps stand, and which shops still light the pavement at this hour. */
export function lightUp(view: View, hour: number, rest: 0 | 1 | 2) {
  const l = view.streetlight;
  // A street without power is a dark street.
  const cuts = S.wild.calls.filter((c) => c.k === 'outage');
  l.begin();
  for (let i = 0; i < view.posts.count; i++) {
    view.posts.getMatrixAt(i, view.m4);
    // Knocked down: dark.
    if (!view.m4.elements[5]) continue;
    view.v.set(0.075, HEAD, 0).applyMatrix4(view.m4);
    if (cuts.some((c) => Math.abs(cx(c.at) + 0.5 - view.v.x) + Math.abs(cy(c.at) + 0.5 - view.v.z) < DARK)) continue;
    l.put(view.v.x, view.v.y, view.v.z);
  }
  for (const b of S.buildings.values()) {
    if ((b.type !== 'com' && !venueOf(b.type)) || !b.on || b.st || !isOpen(b, hour, rest)) continue;
    const rot = view.facing(b),
      out = b.n / 2 + 0.05;
    for (let k = 0; k < b.n; k++) {
      const u = k + 0.5 - b.n / 2,
        x = b.x + b.n / 2 + Math.sin(rot) * out + Math.cos(rot) * u,
        z = b.y + b.n / 2 + Math.cos(rot) * out - Math.sin(rot) * u;
      l.put(x, view.yAt(x, z) + 0.2, z, 0.4);
    }
  }
  l.end();
}
/** Name of the drawing of a building: whoever has the same one shares it. */
export function modelOf(b: BuildingDTO): string {
  const n0 = b.n,
    // The town hall looks as its mayor likes, and dresses according to the regime.
    v0 =
      b.type === 'hall'
        ? b.look + mood(b.city) * 4096
        : b.type === 'proto'
          ? b.look
          : isGreen(b.type)
            ? packGreen(greenLook(S.draft?.id === b.id ? S.draft.look : b.look, b.v)) + (b.v % 6) * 0x20000
            : (b.v % variants(b.type)) + berthing(b);
  return `${b.type}:${b.lv}:${v0}:${n0}:${b.ext}:${b.gen < 2 || b.st === 2 ? 0 : b.gen}:${+onAvenue(b, n0) + (b.rag ? 2 : 0)}${inWorks(b) ? `:${step(b, now())}:${steps(b)}` : ''}`;
}
export function drawModel(view: View, k: string): T.BufferGeometry {
  const had = view.drawn.get(k);
  if (had) {
    view.drawn.delete(k);
    return had;
  }
  return snug(make(k));
}
/** What has to be drawn for the first time before the buildings can be put in place. */
export function unseen(view: View): string[] {
  const l = new Set<string>();
  for (const b of S.buildings.values())
    if (!zoned(b) && !view.razed.has(b.id)) {
      const k = modelOf(b);
      if (!view.groups.has(k)) l.add(k);
    }
  return [...l];
}
/** A new building takes tens of milliseconds to draw: on another core, or a slice at a time, never within a single picture. */
export function* raiseAll(view: View, l: string[]): Job {
  for (const g of view.drawn.values()) g.dispose();
  view.drawn.clear();
  // Whatever stands around the player comes first: they need not wait for the other end of the region.
  const far = new Map<string, number>();
  for (const b of S.buildings.values())
    if (!zoned(b)) {
      const k = modelOf(b);
      far.set(k, Math.min(far.get(k) ?? 1e9, view.away(b.x, b.y)));
    }
  l.sort((a, b) => (far.get(a) ?? 1e9) - (far.get(b) ?? 1e9));
  view.workshop.order(l);
  view.late = new Set(l);
  for (const k of l) {
    if (!view.settled && (far.get(k) ?? 1e9) > AROUND) {
      buildBuildings(view);
      view.settled = true;
      yield;
    }
    let g = view.workshop.collect(k);
    while (g === undefined) {
      yield 'wait';
      g = view.workshop.collect(k);
    }
    view.drawn.set(k, g ?? drawModel(view, k));
    view.late.delete(k);
    if (!g) yield;
  }
  buildBuildings(view);
  view.settled = true;
}
export function buildBuildings(view: View) {
  view.plaques.update((b) => view.yBase(b.x, b.y, b.n), facing);
  const by = new Map<string, number[]>();
  let nb = 0;
  view.smokers = [];
  view.embers = null;
  for (const b of S.buildings.values()) {
    if (zoned(b) || view.razed.has(b.id)) continue;
    const k = modelOf(b);
    let l = by.get(k);
    if (!l) by.set(k, (l = []));
    l.push(b.id);
  }
  for (const [k, g] of view.groups)
    if (!by.has(k)) {
      g.mesh.count = 0;
      g.ids = [];
      // A step of a building site is hardly ever seen again: a long game would keep thousands of them.
      if (k.split(':')[8]) {
        view.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        g.mesh.dispose();
        view.groups.delete(k);
      }
    }
  for (const [k, ids] of by) {
    let g = view.groups.get(k);
    // Still being drawn on another core.
    if (!g && view.late.has(k)) continue;
    const all = k.split(':')[8];
    if (!g || g.mesh.instanceMatrix.count < ids.length) {
      const geo = g?.mesh.geometry ?? drawModel(view, k);
      if (g) {
        view.scene.remove(g.mesh);
        g.mesh.dispose();
      }
      const mesh = spare(view.inst(geo, view.bMat, Math.ceil(ids.length * 1.5) + 8));
      mesh.castShadow = true;
      g = { mesh, ids, shown: [] };
      view.groups.set(k, g);
    }
    g.ids = ids;
    g.mesh.count = ids.length;
    if (!g.mesh.geometry.boundingBox) g.mesh.geometry.computeBoundingBox();
    const roof = g.mesh.geometry.boundingBox!.max.y * 0.92;
    const shape = g.mesh.geometry,
      yard = shape.userData.yard as Yard | undefined;
    if (yard?.mouth) yard.plan ??= () => planOf(shape);
    for (const id of ids) {
      view.roofs.set(id, roof);
      if (yard) stands.ground(id, yard);
      // Another floor, a wing: the walls are not where they were.
      if (view.kinds.get(id) !== k) {
        view.kinds.set(id, k);
        stands.recheck([id]);
      }
    }
    if (all)
      for (const id of ids)
        view.decks.set(id, turned(g.mesh.geometry.userData.floor, view.facing(S.buildings.get(id)!)));
    ids.forEach((id, i) => {
      const b = S.buildings.get(id)!,
        n = b.n,
        x = b.x + n / 2,
        z = b.y + n / 2,
        y = view.yBase(b.x, b.y, n);
      const rot = view.facing(b);
      view.m4.compose(view.v.set(x, y, z), view.q.setFromAxisAngle(view.up, rot), view.s3.set(1, 1, 1));
      g!.mesh.setMatrixAt(i, view.m4);
      const j = (0.93 + hash(b.id) * 0.1) * (b.hp < 85 ? 0.42 + b.hp / 150 : 1);
      view.c.setRGB(j, j, j);
      if (b.st === 2) view.c.setRGB(0.5 - b.w * 0.0012, 0.52, 0.42 - b.w * 0.001);
      else if (!b.on && b.st !== 1 && b.type !== 'hall') view.c.setRGB(0.62, 0.62, 0.66);
      // Public buildings share their drawing: age only dulls them, more in blue than in red.
      else if (b.age) view.c.setRGB(j * (1 - b.age * 0.05), j * (1 - b.age * 0.06), j * (1 - b.age * 0.085));
      g!.mesh.setColorAt(i, view.c);
      if (b.type === 'wind' && !b.st && nb < 400) view.windmills[nb++] = [x, y + 2, z, rot];
      if (b.on && FLUES[b.type] && view.smokers.length < 200) {
        for (const [a, h, c, r = 0.06] of b.n > 2 ? FLUES[b.type] : [[0.45, 1.35, -0.42] as const])
          view.smokers.push({ at: new T.Vector3(a, h, c).applyAxisAngle(view.up, rot).add(view.v.set(x, y, z)), r });
      }
    });
    g.mesh.instanceMatrix.needsUpdate = true;
    if (g.mesh.instanceColor) g.mesh.instanceColor.needsUpdate = true;
    g.mesh.boundingSphere = null;
    hold(g.mesh);
    g.shown = ids.map((_, i) => i);
  }
  view.framed = '';
  for (const c of view.chunks)
    for (const s of c.smoke) if (view.smokers.length < 230) view.smokers.push({ at: s, r: 0.045 });
  // Badly hit buildings keep smoking until they are repaired.
  view.wounded = [];
  for (const b of S.buildings.values())
    if (b.hp < 45 && !b.st && !b.fire && view.wounded.length < 90)
      view.wounded.push([b.x + b.n / 2, view.yBase(b.x, b.y, b.n) + (b.n > 1 ? 0.4 : 0.3 * b.lv), b.y + b.n / 2, b.n]);
  view.windmills.length = nb;
  view.blade.count = nb;
}
/** 0: ordinary town hall. 1: garlands of a free city. 2: banners of a hard regime. */
export function mood(city: number) {
  const r = S.cities[city]?.rule ?? RULE_REST;
  return r >= 60 ? 2 : r < 18 ? 1 : 0;
}
/** Redraws every fire at its present strength: buildings by age of the blaze, woods by heat. */
export function kindleAll(view: View) {
  view.hearths = [];
  let told = 0;
  for (const b of S.buildings.values()) {
    if (!b.fire) continue;
    const n = b.n,
      [x, z, y] = [b.x + n / 2, b.y + n / 2, view.yBase(b.x, b.y, n)],
      age = Math.min(1.4, 0.45 + b.fire * 0.18);
    // After a raid, a few houses are enough to tell: the others only glow through the roof.
    if (told++ > 24) {
      kindle(view, x, y + (n > 1 ? 0.2 : 0.25 * b.lv), z, n * 0.42, (1.2 + b.lv * 0.35) * age, 3 + n);
      continue;
    }
    const shape = view.shape(b.id),
      many = Math.round(3 + b.fire * 3 + n),
      at = (i: number) => hash(b.id * 3.7 + i * 17.3),
      found = ablaze((X, Z) => view.solids.top(X, Z), x, z, n, y, many, 2 + n + Math.round(b.fire / 2), at),
      // It comes out of the windows first, wherever they are known one by one, then through the roof.
      holes = shape ? burning(facesOf(shape), many, hash(b.id)) : [];
    // Not drawn yet.
    if (!shape || !found.roof.length)
      kindle(view, x, y + (n > 1 ? 0.2 : 0.25 * b.lv), z, n * 0.42, (1.2 + b.lv * 0.35) * age, 3 + n);
    for (const [X, Y, Z, wide] of holes.length ? holes : found.walls.map((q) => [...q, 0.12] as const))
      if (view.hearths.length < FIRES)
        view.hearths.push([X, Y, Z, Math.min(0.9, wide * 2.6 + 0.12) * (0.75 + hash(X * 7 + Y * 13 + Z) * 0.5)]);
    for (const [i, [X, Y, Z]] of found.roof.entries())
      if (view.hearths.length < FIRES)
        view.hearths.push([X, Y, Z, (0.9 + b.lv * 0.25) * age * (0.6 + at(i + 300) * 0.6)]);
  }
  const heat = S.wild.heat;
  for (let k = 0; k < heat.length; k += 2) {
    const i = heat[k],
      x = cx(i) + 0.5,
      z = cy(i) + 0.5;
    kindle(
      view,
      x,
      view.yAt(x, z),
      z,
      0.42,
      (0.6 + heat[k + 1] * 0.55) * (0.85 + hash(i) * 0.4),
      1 + heat[k + 1] * 0.75,
    );
  }
}
/** Adds a small group of flames around a point. */
export function kindle(view: View, x: number, y: number, z: number, spread: number, size: number, n: number) {
  for (let j = 0; j < n && view.hearths.length < FIRES; j++) {
    const h = hash(x * 13 + z * 7 + j * 31);
    view.hearths.push([x + (h - 0.5) * spread * 2, y, z + (hash(h * 99) - 0.5) * spread * 2, size * (0.6 + h * 0.6)]);
  }
}
/** Takes down the scaffolding of finished facades. */
export function unveil(view: View, sec: number) {
  for (const [id, end] of view.mending) {
    const k = view.home.get(id);
    if (sec < end && k !== undefined) continue;
    view.mending.delete(id);
    if (k !== undefined) view.stale.add(k);
  }
}
/** Sites that have gained a floor since they were drawn. */
export function rise(view: View) {
  for (const id of view.sites) {
    const b = S.buildings.get(id);
    if (!b) continue;
    const s = step(b, now()),
      was = view.reached.get(id);
    if (s === was) continue;
    view.reached.set(id, s);
    if (was === undefined) continue;
    if (zoned(b)) view.stale.add(((b.y / CH) | 0) * NC + ((b.x / CH) | 0));
    else view.dirty.b = true;
  }
  for (const id of view.reached.keys())
    if (!view.sites.has(id)) {
      view.reached.delete(id);
      view.decks.delete(id);
    }
}
/** Only affected blocks are redrawn. */
export function touch(view: View, m: { cells: number[]; rm: number[]; up: BuildingDTO[] }) {
  const mark = (x: number, y: number) => {
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      if (inMap(x + a, y + b)) view.stale.add((((y + b) / CH) | 0) * NC + (((x + a) / CH) | 0));
  };
  for (let i = 0; i < m.cells.length; i += CELL) mark(cx(m.cells[i]), cy(m.cells[i]));
  for (const b of m.up) if (zoned(b)) mark(b.x, b.y);
  for (const b of m.up) {
    if (inWorks(b)) view.sites.add(b.id);
    else if (view.sites.delete(b.id) && !b.st) view.life.built(b);
  }
  for (const b of m.up)
    if (!b.st && !b.age && (view.aged.get(b.id) ?? 0) > 1) view.mending.set(b.id, performance.now() / 1000 + MEND);
  for (const id of m.rm) {
    view.sites.delete(id);
    view.aged.delete(id);
    const k = view.home.get(id);
    if (k !== undefined) view.stale.add(k);
  }
}
/** In a village, or in a town that is still one: the houses there are not those of a city. */
export function rustic(b: { x: number; y: number; city: number }) {
  if (inHamlet(S.wild.hamlets, idx(b.x, b.y))) return true;
  if ((S.cities[b.city]?.age ?? 0) > 1) return false;
  // Nor at the foot of a block of flats: the town has come that far.
  for (let y = b.y - CITY; y <= b.y + CITY; y++)
    for (let x = b.x - CITY; x <= b.x + CITY; x++)
      if (inMap(x, y) && (S.buildings.get(S.at[idx(x, y)])?.lv ?? 0) > 1) return false;
  return true;
}
/** One block of houses, two rows of plots at a time. */
export function* buildChunk(view: View, key: number): Job {
  const K = view.chunks[key],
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
        fallow(view, k, x, y);
        // Not a building: a click there selects nothing, but its triangles must be counted.
        if (k.p.length / 9 > (from.at(-1) ?? 0)) {
          ids.push(0);
          feet.push(0);
          from.push(k.p.length / 9);
        }
        continue;
      }
      if (!zoned(b) || view.razed.has(b.id)) continue;
      const rot = view.facing(b),
        c = Math.round(Math.cos(rot)),
        s = Math.round(Math.sin(rot)),
        h = view.yBase(x, y, 1);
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
            view.facing(o) === rot &&
            Math.abs(view.yBase(o.x, o.y, 1) - h) < 0.12
          );
        },
        road = (d: number) => {
          const q = [x + d * c, y - d * s];
          return inMap(q[0], q[1]) && S.road[idx(q[0], q[1])] > 0;
        };
      const hurt = (b.hp < 100 ? 0.45 + b.hp / 180 : 1) * (b.st === 2 ? 0.7 : 1) * (b.type === 'res' && !b.q ? 0.9 : 1),
        shade = (0.95 + hash(b.id) * 0.08) * hurt;
      k.at(x + 0.5, h, y + 0.5, rot, b.g, shade, !b.on || b.hp < 40);
      const near = {
        left: joins(-1),
        right: joins(1),
        corner: (road(1) ? 1 : road(-1) ? -1 : 0) as -1 | 0 | 1,
        green: S.cities[b.city]?.plu.green ?? 1,
        high: S.h[idx(b.x, b.y)] >= HIGHLAND,
        rustic: rustic(b),
      };
      if (inWorks(b)) {
        view.decks.set(b.id, scaffold(k, b, near, step(b, now())));
        // Nobody parks on a building site: the old drive is under the foundations.
        grounds.push([b.id, null]);
        ids.push(b.id);
        feet.push(h);
        from.push(k.p.length / 9);
        continue;
      }
      view.aged.set(b.id, b.age);
      const drawn = k.p.length;
      for (const [a, u, w] of construct(k, b, near))
        if (b.on && b.st !== 2) smoke.push(new T.Vector3(x + 0.5 + a * c + w * s, h + u, y + 0.5 - a * s + w * c));
      grounds.push([b.id, k.yard]);
      if (view.mending.has(b.id)) veil(k, drawn / 3);
      dress(k, b, hash(b.id * 3.3) < (S.cities[b.city]?.ac ?? 0), drawn);
      if (k.yard)
        Object.assign(k.yard, {
          sig: k.p.length - drawn,
          plan: () => {
            const q = view.shape(b.id);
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
  const shape = ids.length ? yield* snugly(k.build()) : new T.BufferGeometry();
  if (ids.length) shape.computeBoundingSphere();
  for (const id of K.ids) if (view.home.get(id) === key) view.home.delete(id);
  for (const id of ids) if (id) view.home.set(id, key);
  Object.assign(K, { ids, from, feet, smoke });
  view.dirty.b = true;
  K.mesh.geometry.dispose();
  K.mesh.visible = K.ids.length > 0 && !view.wasUnder;
  K.mesh.geometry = shape;
  // Only now do the walls stand where the picture shows them.
  for (const [id, yard] of grounds) stands.ground(id, yard);
  stands.recheck(ids);
}
/** Dresses an empty, level plot inside a town, close to a street. */
export function fallow(view: View, k: Raw, x: number, y: number) {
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
  if (near > 2 || view.cleared.has(i)) return;
  const c = [0, 1, M1, M1 + 1].map((q) => view.corner[y * M1 + x + q]);
  if (Math.max(...c) - Math.min(...c) > 0.5) return;
  k.mat = PLAIN;
  k.at(x + 0.5, 0.006, y + 0.5, ((hash(i) * 4) | 0) * (Math.PI / 2), i * 97 + 5);
  const [from, trees] = [k.p.length, k.trees.length];
  vacant(k, view.season === 0);
  // Laid on the ground as it is: whatever stands there follows the slope.
  for (let q = from; q < k.p.length; q += 3) k.p[q + 1] += view.yAt(k.p[q], k.p[q + 2]);
  for (let q = trees; q < k.trees.length; q += 7) k.trees[q + 1] += view.yAt(k.trees[q], k.trees[q + 2]);
}
