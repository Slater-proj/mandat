/** Forests, meadows, gardens and hedges: what grows where, and when it is planted again. */

import {
  ASH,
  cx,
  cy,
  GARDENS,
  gapTo,
  idx,
  inMap,
  MAP,
  snowline,
  taken,
  UNMOWN,
  WATER,
  whiteAt,
  workAt,
} from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { phase, turning } from './almanac.ts';
import { covered } from './bends.ts';
import type { Job } from './errands.ts';
import { MEADOW, SECTOR, SECTORS, WHITE } from './essences.ts';
import {
  BED,
  BLOOM,
  CATTAIL,
  CRAG,
  HAY,
  HERBS,
  herbTint,
  patch,
  RUBBLE,
  STACK,
  STUMP,
  GRASS as TUFT,
  undergrowth,
} from './flora.ts';
import { cull, grove, type Planted, sift } from './grove.ts';
import { clear, image, thins, WOODS_OUT } from './outland.ts';
import { lost, seen } from './snug.ts';
import { hash, SHAPES } from './surface.ts';
import type { View } from './view.ts';
import { HIGH, M1, mobile, SEA } from './yardstick.ts';

/** Shape of a small plant at this season. */
export function sprig(view: View, k: number) {
  const { make, naked } = HERBS[k],
    bare = naked && view.season === 0,
    at = bare ? k + HERBS.length : k;
  let g = view.sprigs.get(at);
  if (!g) view.sprigs.set(at, (g = bare ? naked() : make()));
  return g;
}
export function forest(view: View) {
  view.trees = view.sectors.flatMap((q) => q.trees);
  view.herbs = view.sectors.flatMap((q) => q.herbs);
}
/** Everything the plants of a sector depend on. The cells around it count: they make its shores and edges. */
export function sectorPrint(view: View, X: number, Y: number) {
  let s =
    phase(view.turn) * 7 +
    view.wasSnow * 3 +
    view.clearings * 1009 +
    view.exits.reduce((n, e) => n * 31 + e.x * 163 + e.z, 0) * 13 +
    (view.fine ? 499 : 0) +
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
      add(Math.round(view.corner[y * M1 + x] * 200) + (S.digs.has(i) ? 4096 : 0));
    }
  return s;
}
/** Plants again whatever changed, one sector at a time. */
export function* grow(view: View): Job {
  for (let k = 0; k < view.sectors.length; k++) {
    const X = (k % SECTORS) * SECTOR,
      Y = ((k / SECTORS) | 0) * SECTOR,
      q = view.sectors[k],
      s = sectorPrint(view, X, Y);
    if (k % 16 === 15) yield;
    if (s === q.sig) continue;
    yield* sow(view, q, X, Y);
    // Only once it is planted: a job started over in between comes back to it.
    q.sig = s;
    forest(view);
    view.scenery?.stale();
    view.clothe();
    view.framed = '';
    yield;
  }
}
export function* sow(view: View, q: { trees: T.InstancedMesh[]; herbs: T.InstancedMesh[] }, X: number, Y: number): Job {
  const put: Planted[][] = Array.from({ length: SHAPES }, () => []),
    herb: Planted[][] = HERBS.map(() => []),
    snow = view.wasSnow / 9,
    line = snowline(view.turn),
    felled: View['felled'] = [];
  for (let y = Y; y < Math.min(MAP, Y + SECTOR); y++) {
    if (y > Y) yield;
    for (let x = X; x < Math.min(MAP, X + SECTOR); x++) {
      const i = idx(x, y),
        t = S.tree[i];
      if (S.road[i] || S.rail[i] || S.at[i] || covered[i] || taken(S.span[i]) || view.alps.piste.has(i)) continue;
      const burnt = S.burn[i] > 0,
        hidden = view.cleared.has(i),
        // Up there it lies much longer than in the valley.
        frost = whiteAt(S.h[i], line);
      plant(view, i, hidden ? view.weeds : herb, 0, Math.max(snow, frost), burnt);
      if (!t) continue;
      for (let k = 0, all = view.stems(i); k < all; k++) {
        const root = view.trunk(i, k);
        if (view.streams.wet(...root) || view.rambles.on(...root)) continue;
        const kind = view.oneTree(i, k, t, burnt, snow, frost);
        const o = { m: view.m4.clone(), c: view.c.clone() };
        if (hidden) felled.push({ kind, ...o, cell: i });
        else {
          put[kind].push(o);
          outside(view, o, put[kind], i * 7 + k);
        }
      }
    }
  }
  yield;
  view.felled.push(...felled);
  for (const m of [...q.trees, ...q.herbs]) {
    view.scene.remove(m);
    m.dispose();
  }
  q.trees = [];
  q.herbs = [];
  put.forEach((l, kind) => {
    if (!l.length) return;
    const m = grove(view.wood[view.lod][kind], view.leaf, l);
    m.userData.kind = kind;
    m.castShadow = m.receiveShadow = true;
    m.visible = !view.wasUnder;
    view.scene.add(m);
    q.trees.push(m);
  });
  herb.forEach((l, k) => {
    if (!l.length) return;
    const m = grove(sprig(view, k), view.leaf, l);
    m.userData.herb = k;
    m.userData.far = HERBS[k].far * (mobile ? 0.7 : 1);
    m.castShadow = HERBS[k].shadow && !mobile;
    m.receiveShadow = true;
    m.visible = false;
    view.scene.add(m);
    q.herbs.push(m);
  });
}
const turned = new T.Matrix4();
/** Woods go on behind the edge: trees like those of the map stand there, none of them where its twin would give it away. */
function outside(view: View, o: Planted, to: Planted[], seed: number) {
  const [x, y, z] = [o.m.elements[12], o.m.elements[13], o.m.elements[14]],
    flips = (v: number) => [v, ...(v < WOODS_OUT ? [-v] : []), ...(v > MAP - WOODS_OUT ? [2 * MAP - v] : [])];
  for (const fx of flips(x))
    for (const fz of flips(z)) {
      if (fx === x && fz === z) continue;
      const at = image(fx, fz),
        X = at[0] + (hash(seed + fx) - 0.5) * 2.2,
        Z = at[1] + (hash(seed + fz + 7) - 0.5) * 2.2,
        far = Math.max(-X, X - MAP, -Z, Z - MAP),
        ground = far > 0.1 ? view.yOut(X, Z) : 0;
      if (far <= 0.1 || ground < SEA + 0.05) continue;
      if (hash(seed + far * 3) > 0.9 * thins(far) || !clear(view.exits, X, Z)) continue;
      const m = o.m
        .clone()
        .multiply(turned.makeRotationY(hash(seed + 3) * 6.28))
        .scale(view.s3.setScalar(0.72 + hash(seed + 5) * 0.5))
        .setPosition(X, y + ground - view.yAt(x, z), Z);
      to.push({ m, c: o.c });
    }
}
/** Keeps only the plants in sight. Far away nearly everything is: nothing is sorted then. */
export function frameGroves(view: View, hand: boolean) {
  const near = !hand && view.zoom < HIGH,
    // The wider the picture, the further the camera goes before plants are sorted again: `aim` leaves the margin for it.
    pace = Math.max(1, view.zoom / 24),
    key = near
      ? [
          view.target.x / pace,
          view.target.z / pace,
          view.lift,
          view.yaw * 12,
          view.tilt * 12,
          Math.log(view.zoom) * 12,
          innerWidth / innerHeight,
        ]
          .map(Math.round)
          .join() + view.scenery?.sown
      : `all${view.zoom > HIGH}`;
  // Vehicles and walkers are sorted at each picture, plants when the camera has moved by a cell.
  view.sight.walk(hand ? view.pilot.cam : null, hand ? [30, 40, 55, 80][view.scenery?.level ?? 0] : 0);
  const { camera, mapSize } = view.sun.shadow,
    tall = view.r.domElement.height;
  seen.shadow = lost((camera.right - camera.left) / mapSize.x);
  seen.lost = hand ? null : lost(view.zoom / tall);
  // On the ground, `faceGroves` sorts them once the pilot has moved the head.
  if (hand) {
    view.sight.on = false;
    return;
  }
  view.sight.aim(view.cam, 3 + view.zoom * 0.08);
  if (key === view.framed) return;
  view.framed = key;
  if (view.scenery) for (const m of view.scenery.near) cull(m, view.sight);
  const was = view.sight.on;
  if (!near) view.sight.on = false;
  for (const l of [view.trees, view.herbs])
    for (const m of l)
      if (m.userData.far === undefined || view.zoom < m.userData.far || !near)
        cull(m, view.sight, l === view.trees && !hand && view.zoom > HIGH);
  for (const g of view.groups.values()) if (g.ids.length) g.shown = sift(g.mesh, view.sight);
  view.sight.on = was;
}
/** The same on the ground, from the eye of the player: half of a great town stands behind it. */
export function faceGroves(view: View) {
  const { cam } = view.pilot,
    e = cam.matrixWorld.elements,
    key = `eye${[e[12], e[13], e[14], e[8] * 12, e[9] * 12, e[10] * 12, cam.fov / 4, cam.aspect * 4].map(Math.round).join()}${view.scenery?.sown}`;
  if (key === view.framed) return;
  view.framed = key;
  view.sight.face(cam);
  if (view.scenery) for (const m of view.scenery.near) cull(m, view.sight);
  for (const l of [view.trees, view.herbs]) for (const m of l) cull(m, view.sight);
  // What a pixel covers a cell away: the small pieces of distant buildings are thinner than that.
  const pixel = (2 * Math.tan((cam.fov * Math.PI) / 360)) / view.r.domElement.height,
    { x, z } = cam.position;
  for (const g of view.groups.values()) {
    if (!g.ids.length) continue;
    g.shown = sift(g.mesh, view.sight);
    const M = g.mesh.instanceMatrix.array,
      b = g.mesh.geometry.boundingBox!,
      wide = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * Math.SQRT2;
    let near = 1e9;
    for (let i = 0; i < g.mesh.count; i++) near = Math.min(near, Math.hypot(M[i * 16 + 12] - x, M[i * 16 + 14] - z));
    g.mesh.userData.lost = lost(Math.max(0, near - wide) * pixel);
  }
  for (const { mesh } of view.chunks) {
    const ball = mesh.geometry.boundingSphere;
    if (ball)
      mesh.userData.lost = lost(Math.max(0, Math.hypot(ball.center.x - x, ball.center.z - z) - ball.radius) * pixel);
  }
  view.sight.face(null);
}
/** Colours of the meadow this cell belongs to, if any. One eleven-cell square in four holds one. */
export function meadow(view: View, i: number, x: number, y: number) {
  const own = turning(view.turn, hash(i * 3 + 1)),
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
export function tended(
  view: View,
  i: number,
  x: number,
  y: number,
  to: { m: T.Matrix4; c: T.Color }[][],
  sector: number,
  snow: number,
) {
  const put = (k: number, a: number, b: number, turn: number, size: number, tint: string[] | null) => {
    if (!tint) return;
    view.m4.compose(
      view.v.set(a, view.yAt(a, b), b),
      view.q.setFromAxisAngle(view.up, turn),
      view.s3.setScalar(HERBS[k].size * size),
    );
    view.c.set(tint[(hash(i * 3 + a * 91) * tint.length) | 0]);
    if (snow > 0.3) view.c.lerp(WHITE, snow * 0.6);
    to[sector + k].push({ m: view.m4.clone(), c: view.c.clone() });
  };
  const age = S.wood[i] >> 6;
  if (age && S.tree[i] < 3)
    for (let k = S.tree[i]; k < 4; k++) {
      const [a, b] = view.trunk(i, k),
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
  const own = turning(view.turn, hash(i * 41)),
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
/** How bare the rock is at a point: 1 in the heart of a knoll, 0 away from any. Its outline is never a circle. */
export function knollAt(x: number, y: number) {
  let v = 0;
  for (const p of S.places)
    if (p.k === 'rock' && Math.abs(p.x + 0.5 - x) < 6 && Math.abs(p.y + 0.5 - y) < 6)
      v = Math.max(v, 1 - Math.hypot(p.x + 0.5 - x, p.y + 0.5 - y) / (p.r! * (0.72 + patch(x, y, 1.7, 9) * 0.6)));
  return v;
}
/** What the waves broke off a cliff: blocks at its foot, half under water, and whole needles left standing in front. */
export function fallen(view: View, i: number, to: { m: T.Matrix4; c: T.Color }[][], sector: number, snow: number) {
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
    if (wall && view.yAt(u, v) > SEA + 0.3) return;
    view.m4.compose(
      view.v.set(u, Math.max(view.yAt(u, v), SEA - 0.05) - sunk, v),
      view.q.setFromAxisAngle(view.up, hash(i * 7 + u * 31) * 6.3),
      view.s3.set(wide, tall, wide),
    );
    const t = HERBS[k].tint[0];
    // Wet stone is darker than the dry rock of the hills.
    view.c
      .set(t[(hash(i + k + u) * t.length) | 0])
      .lerp(view.hue.set('#a79c92'), 0.6)
      .multiplyScalar(0.8 + hash(i * 3 + v) * 0.16);
    if (snow > 0.3) view.c.lerp(WHITE, snow * 0.4);
    to[sector + k].push({ m: view.m4.clone(), c: view.c.clone() });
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
export function plant(
  view: View,
  i: number,
  to: { m: T.Matrix4; c: T.Color }[][],
  sector: number,
  snow: number,
  burnt: boolean,
) {
  fallen(view, i, to, sector, snow);
  if (S.h[i] < WATER || S.zone[i] || S.wall[i]) return;
  const x = cx(i),
    y = cy(i);
  tended(view, i, x, y, to, sector, snow);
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
  const low = workAt(view.land, i),
    draw = () => hash((n += 17)),
    // Poppies, lavender, rape: whole meadows bloom in spring and summer.
    bloom = !S.tree[i] && !shore && !burnt && !snow ? meadow(view, i, x, y) : null,
    l = undergrowth(
      x,
      y,
      {
        height: S.h[i],
        knoll: knollAt(x + 0.5, y + 0.5),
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
    const own = turning(view.turn, hash(i * 41 + k * 13)),
      tint = k === BLOOM && bloom ? bloom : herbTint(k, own.k > 0.5 ? own.next : own.season);
    if (!tint) continue;
    let a = x + 0.04 + draw() * 0.92,
      b = y + 0.04 + draw() * 0.92;
    if (k === CATTAIL) {
      // Reeds have their feet in the water, or just out of it.
      const off = (p: number, q: number) => Math.abs(view.yAt(p, q) - SEA + 0.02);
      for (let t = 0; t < 6 && off(a, b) > 0.05; t++) {
        const p = x - 0.3 + draw() * 1.6,
          q = y - 0.3 + draw() * 1.6;
        if (p > 0 && q > 0 && p < MAP && q < MAP && off(p, q) < off(a, b)) [a, b] = [p, q];
      }
      if (off(a, b) > 0.1) continue;
    } else if (view.streams.wet(a, b) || view.rambles.on(a, b)) continue;
    // No hazel grows through a wall of stones or a heap of sandbags.
    if (k !== TUFT && k !== BLOOM && low && gapTo(low, a, b) < 0.13) continue;
    view.m4.compose(
      view.v.set(a, view.yAt(a, b) - 0.01, b),
      view.q.setFromAxisAngle(view.up, draw() * 6.3),
      view.s3.setScalar(HERBS[k].size * (0.72 + draw() * 0.65)),
    );
    view.c.set(tint[(draw() * tint.length) | 0]).multiplyScalar(0.92 + draw() * 0.16);
    if (snow > 0.3) view.c.lerp(WHITE, snow * 0.45);
    to[sector + k].push({ m: view.m4.clone(), c: view.c.clone() });
  }
}
