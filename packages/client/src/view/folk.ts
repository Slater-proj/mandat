/** People and vehicles of the map: where each one is on this picture, and what they do there. */

import {
  BAND,
  type BuildingDTO,
  bodyOf,
  bodyOfTruck,
  cx,
  cy,
  firmOfTruck,
  HAUL_HUES,
  haulerOf,
  idx,
  inMap,
  isGreen,
  isLorry,
  isTruck,
  kicks,
  pointAt,
  TICKS_PER_HOUR,
  YOUNG,
} from '@mandat/shared';
import * as T from 'three';
import { fire, now, S } from '../state.ts';
import { GATES } from './access.ts';
import { wheeled } from './bodywork.ts';
import type { Kind } from './cast.ts';
import { chase, HUNTING } from './chase.ts';
import type { Hull } from './contact.ts';
import { type Deed, TALL } from './crowd.ts';
import { Coach, Cycle, type Hold } from './cycle.ts';
import { against, type Dress, dressOf, jersey } from './dress.ts';
import { WHITE } from './essences.ts';
import { type CarKind, FLEET, isCar, PAINT, vehicle } from './fleet.ts';
import { CARS, FOLK, stroll } from './gaits.ts';
import { ganger } from './gangers.ts';
import { isGesture } from './gestures.ts';
import { placed } from './hulls.ts';
import { boarding, guide, inside, type Journey, reach } from './journeys.ts';
import { doorOf, keyOf, kindOf, ownerOf, stands } from './kerb.ts';
import { STROLL } from './leisure.ts';
import { uni } from './look.ts';
import { inLine, jostle, rank, square, type Walker } from './manners.ts';
import { bus } from './models.ts';
import { type Astride, CRANK } from './mount.ts';
import { shutBy, shutNow } from './onlookers.ts';
import { FISHING, WATCHING } from './outdoors.ts';
import type { Sign } from './parade.ts';
import { LINE, whereabouts } from './pavement.ts';
import { IN_LINE, type Spot } from './play.ts';
import { ASTRIDE, SEATED } from './poses.ts';
import { putLamps } from './raising.ts';
import { axis, beside, blocks, kept, LANE } from './repairs.ts';
import { busy, craned, step, steps } from './rise.ts';
import { Saloon } from './saloon.ts';
import { seaside } from './seaside.ts';
import { atWork, LIFT } from './sirens.ts';
import { AIR, bulkOf } from './solids.ts';
import { aside } from './squares.ts';
import { hash } from './surface.ts';
import { HGV, links, planOf } from './traffic.ts';
import { HOLDS, LISTENING, type Moment, moment, place, platform, reply, Seats } from './tribune.ts';
import { bike, kick, moto } from './twowheels.ts';
import type { View } from './view.ts';
import {
  atDoor,
  CHILDHOOD,
  commutes,
  doing,
  GUESTS,
  HUSH,
  type Paced,
  pastime,
  SEATED_ACTS,
  SHARED,
  SMALL,
  STAND,
  TODDLER,
  WAITING,
} from './yardstick.ts';

/** Closer than this, one can tell a rim from a disc. */
export function tune(view: View, n: number[]) {
  const close = view.zoom < (S.opts.look ? 13 : 8) || view.pilot.on,
    // A scooter is a quarter of a car: seen from half as high, it is already a dash.
    distant = close ? 0 : view.zoom > 22 ? 2 : view.zoom > 11 ? 1 : 0,
    light = (i: number) => i === 3 || i === 4 || i >= view.idle;
  if (close !== view.close || distant !== view.distant) {
    view.close = close;
    view.distant = distant;
    if (!close)
      for (let i = 1; i < view.actors.length; i++)
        view.actors[i].geometry = distant > (light(i) ? 0 : 1) ? view.speck(i) : view.bare[i];
  }
  if (!close) return;
  // One new model per picture at most: nobody feels it.
  for (let i = 1; i < view.actors.length; i++) {
    if (!n[i]) continue;
    const kind = i === 1 ? 'sedan' : i === 5 ? 'volt' : FLEET[i - 5],
      rest = i >= view.idle,
      two =
        i === 3 || i === view.idle ? bike : i === 4 || i === view.idle + 1 ? moto : i >= view.idle + 2 ? kick : null;
    if (view.dressed[i]) view.actors[i].geometry = view.dressed[i]!;
    else {
      view.actors[i].geometry = view.dressed[i] =
        i === 2
          ? wheeled(() => bus(true))
          : two
            ? two(rest && i !== view.idle + 2)
            : wheeled(() => vehicle(kind, true));
      return;
    }
  }
}
/** Wheels turn with the ground covered: forwards, backwards, and not at all at the lights. */
export function spin(view: View, k: number, i: number, id: number, x: number, z: number, a: number, big: number) {
  const m = view.actors[k],
    g = m.geometry;
  let w = g.getAttribute('trod') as T.InstancedBufferAttribute | undefined;
  if (!w) {
    w = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count), 1);
    w.setUsage(T.DynamicDrawUsage);
    g.setAttribute('trod', w);
  }
  const o = view.covered.get(id);
  if (!o) {
    if (view.covered.size > 3000) view.covered.clear();
    view.covered.set(id, [x, z, hash(id)]);
  } else {
    const far = (x - o[0]) * Math.sin(a) + (z - o[1]) * Math.cos(a);
    if (Math.abs(far) < 1) o[2] = (o[2] + far / big) % 60;
    [o[0], o[1]] = [x, z];
  }
  w.setX(i, o?.[2] ?? 0);
  w.needsUpdate = true;
}
export function moveActors(view: View, t: number, sec: number) {
  const n = view.actors.map(() => 0),
    wide = view.zoom > 75;
  view.mark.visible = false;
  view.wet = [];
  view.tools.begin();
  view.people.begin(
    sec,
    view.cell,
    view.pilot.on ? { x: view.pilot.cam.position.x, z: view.pilot.cam.position.z } : null,
  );
  view.walls.begin();
  view.afar.begin(view.pilot.on ? view.pilot.cam : null);
  view.contact.begin(Math.min(0.1, Math.max(0, sec - view.jostled)) * Math.max(1, Math.min(3, view.beat)));
  view.access.begin();
  view.people.cold = Math.min(1, Math.max(0, (13 - S.weather.temp) / 14));
  view.held = [];
  // Vehicles first, moving and parked: people keep clear of where they are on this picture, not of where they were on the last one.
  view.traffic.hurdle = view.pilot.hurdle;
  view.kept.clear();
  for (const g of S.wild.gatherings) if (g.way && t > g.at - TICKS_PER_HOUR) for (const i of g.way) view.kept.add(i);
  for (const s of S.wild.sights) if (shutNow(s, t)) for (const i of shutBy(s)) view.kept.add(i);
  view.traffic.shut = view.seats.size || view.kept.size ? view.closed : null;
  stands.feast = view.traffic.shut;
  view.traffic.blocks = blocks(view.paving);
  stands.close(kept(view.traffic.blocks));
  for (const [k, id, x, z, a, pitch, lean] of view.pilot.actors()) actor(view, n, k, id, x, z, a, pitch, lean);
  view.traffic.gaze = {
    x: view.pilot.on ? view.pilot.cam.position.x : view.target.x,
    z: view.pilot.on ? view.pilot.cam.position.z : view.target.z,
    r: view.pilot.on ? 40 : view.zoom * 2 + 14,
    foot: view.pilot.on,
  };
  view.traffic.update(
    t,
    sec,
    view.zoom,
    (k, id, x, z, a, pitch, lean, up) => actor(view, n, k === HGV ? 1 : k, id, x, z, a, pitch, lean, up),
    view.haste,
    (x, z) => view.sight.has(x, view.lift, z) && view.sight.ahead(x, z),
  );
  standing(view, n);
  view.actors.forEach((a, k) => {
    if (k) a.count = n[k];
  });
  lookAround(view);
  // People step aside for each other before anybody is drawn.
  const walkers: (Walker & { tr: Journey; was: number; p: Paced })[] = [],
    // Children by the hand: they walk beside their parent, on the side of the houses.
    led: Journey[] = [],
    share = view.share.now;
  if (!wide)
    for (const tr of S.trips.values()) {
      if (tr.m || tr.rest || inside(tr) || tr.i === view.pilot.who) continue;
      const hand = guide(S.trips, tr);
      if (share < 1 && hash((hand ?? tr).i) > share && S.follow !== tr.i && S.agent?.id !== tr.i) continue;
      if (hand) {
        led.push(tr);
        continue;
      }
      // Thousands of people walk in the region: those far from the player are looked for again a little later.
      if ((view.later.get(tr) ?? 0) > sec) continue;
      const followed = S.follow === tr.i || S.agent?.id === tr.i,
        // Seen from above: found again each in their turn, and carried straight on in between.
        old = view.turns > 1 && !followed ? view.paces.get(tr) : undefined;
      if (old && (view.frames + tr.i) % view.turns) {
        const p = onward(old, tr.e);
        if (view.sight.has(p.x, view.lift, p.z, 0.3))
          walkers.push({ id: tr.i, x: p.x, z: p.z, a: p.a, side: tr.side, tr, was: tr.side, p });
        continue;
      }
      // Far out of the picture: no need to know exactly where.
      const by = view.along(tr, tr.e / (tr.L || 1));
      if (!followed) {
        if (!view.sight.has(by.x, view.lift, by.z, 2.2)) {
          // Two screens away: nobody gets here before the next time somebody looks.
          if (!view.pilot.on) view.later.set(tr, sec + 0.25 + (tr.i % 8) * 0.02);
          else {
            // On foot one turns round in a blink, but nobody makes out a face three hundred metres away.
            const d = view.sight.far(by.x, by.z);
            if (d > 20) view.later.set(tr, sec + Math.min(3, (d - 12) / 12) + (tr.i % 8) * 0.02);
            else if (d > 8) view.later.set(tr, sec + 0.12 + (tr.i % 4) * 0.02);
          }
          continue;
        }
        const off = view.sight.beyond(by.x, by.z);
        if (off) {
          view.later.set(tr, sec + Math.min(1, off / 12));
          continue;
        }
      }
      const far = view.pilot.on ? view.sight.far(by.x, by.z) : 0,
        // Two hundred metres away, a step is less than a pixel: one picture in four finds them again, each in their turn.
        kept = far > NEARBY && !followed ? view.paces.get(tr) : undefined,
        // Nearer than that, one in two is carried straight on: a stride is far too short for anybody to notice.
        p =
          kept && (view.frames + tr.i) & (far > HAZY ? 3 : 1)
            ? far > HAZY
              ? kept
              : onward(kept, tr.e)
            : pace(view, tr, tr.e, tr.side, far > HAZY || view.turns > 1);
      if (far > NEARBY || view.turns > 1) view.paces.set(tr, p);
      if (!followed && !view.sight.has(p.x, view.lift, p.z, 0.3)) continue;
      walkers.push({ id: tr.i, x: p.x, z: p.z, a: p.a, side: tr.side, tr, was: tr.side, p });
    }
  view.share.count(walkers.length, view.crowdest);
  view.lapse = Math.min(0.1, Math.max(0, sec - view.jostled));
  view.tread.begin(view.lapse * Math.min(3, view.beat));
  jostle(walkers, view.lapse * Math.min(2, view.beat));
  view.jostled = sec;
  if (!wide)
    for (const { tr, side, was, p: q } of walkers) {
      tr.side = side;
      const p = side === was ? q : view.turns > 1 ? shoulder(q, side - was) : pace(view, tr, tr.e, side),
        street = p.off < 0.27;
      view.tread.mark(tr.i, p.x, p.z, p.a, tr.t);
      if (street && !view.solid) view.traffic.meet(p.x, p.z);
      actor(view, n, 0, tr.i, p.x, p.z, p.a, 0, 0, 0, tr.y ? CHILDHOOD : 1);
      const [sin, cos] = [Math.sin(p.a), Math.cos(p.a)];
      if (tr.h && view.zoom < 45 && !view.pilot.on)
        view.held.push(p.x, view.yRoad(p.x, p.z), p.z, p.a, tr.i, tr.h, tr.y ? CHILDHOOD : 1);
      // Out with the dog, a step ahead on the leash.
      if (tr.o) view.life.zoo.leads.push(p.x + cos * 0.08 + sin * 0.13, p.z - sin * 0.08 + cos * 0.13, p.a, tr.i, 1);
    }
  const hands = new Map<number, number>();
  for (const tr of led) {
    const by = guide(S.trips, tr)!,
      k = hands.get(by.i) ?? 0,
      p = pace(view, by, by.e, by.side),
      // The first on one side, the second on the other, the next ones behind.
      off = k % 2 ? -0.062 : 0.062,
      late = 0.012 + (k >> 1) * 0.09,
      x = p.x - Math.cos(p.a) * off - Math.sin(p.a) * late,
      z = p.z + Math.sin(p.a) * off - Math.cos(p.a) * late;
    hands.set(by.i, k + 1);
    view.tread.mark(tr.i, x, z, p.a, tr.t);
    actor(view, n, 0, tr.i, x, z, p.a, 0, 0, 0, TODDLER);
  }
  if (!wide) board(view, n);
  crowd(view, n, wide);
  if (!wide && !view.wasUnder) seaside(view, view.life, view.bather);
  if (!view.wasUnder) view.alps.update(view.lap, view.bather);
  if (!view.wasUnder) view.rambles.update(view.bather);
  view.cataracts.update(view.target.x, view.target.z, view.zoom);
  if (!wide && !view.wasUnder) view.legends.people(view.bather, view.larger * FOLK);
  if (view.rides.size) park(view);
  view.people.end();
  view.tools.end();
  protect(view);
  view.contact.end();
  view.life.umbrellas(view.wet);
  view.life.loads(view.held);
  view.beams.count = view.shine;
  view.beams.instanceMatrix.needsUpdate = true;
  (view.beams.material as T.MeshBasicMaterial).opacity = Math.max(0, uni.night.value - 0.25) * 0.75;
  view.shine = 0;
  tune(view, n);
  view.afar.end();
  view.actors.forEach((a, k) => {
    a.count = n[k];
    a.instanceMatrix.needsUpdate = true;
    if (a.instanceColor) a.instanceColor.needsUpdate = true;
  });
}
/** Places one walker or vehicle, in its own colours. */
export function actor(
  view: View,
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
  if (n[k] >= view.actors[k].instanceMatrix.count || size <= 0) return;
  if (k && view.traffic.shut && view.closed(x, z)) return;
  // Out of the picture: nothing to draw, unless it is being followed.
  if (!(view.sight.has(x, view.lift, z, 0.15) && view.sight.ahead(x, z)) && S.follow !== id && S.agent?.id !== id)
    return;
  // From afar nobody sees who steps aside for whom.
  if (!k) {
    if (!view.pilot.on || view.sight.far(x, z) < HAZY * 1.5)
      ({ x, z, a } = feet(view, id, x, view.yRoad(x, z) + up, z, a));
  } else if (view.pilot.on) {
    const s = view.pilot.street.moved(id, x, z);
    if (s) [x, z, a] = [x + s.x, z + s.z, a + s.a];
  }
  const big = Math.max(0.01, size) * view.larger * (k === 3 || k === 4 || k >= view.idle ? 1 : CARS),
    blow = k ? view.shock.lift(x, z) : null,
    y = view.yRoad(x, z) + up + (blow?.up ?? 0);
  if (blow) {
    pitch += blow.pitch;
    lean += blow.roll;
  }
  if (!k) {
    const t = S.trips.get(id),
      look = view.clothes(id, !!(t?.w || t?.y), commutes(id, t));
    if (/rain|drizzle|hail/.test(S.weather.kind) && id % 4 && view.zoom < 40) view.wet.push(x, y, z, a, id);
    const child = t?.w ? TODDLER : t?.y ? CHILDHOOD : 1;
    if (!folks(view, id, look, x, y - 0.02, z, a, atDoor(t) ? 'door' : undefined, STAND, child))
      body(view, id, look, x, y - 0.012, z, a, t?.w ? SMALL : 1);
    if (id && !view.pilot.on && (S.follow === id || S.agent?.id === id)) circle(view, id, x, y, z);
    return;
  }
  // Below zero: at rest, nobody inside. It looks exactly as it does on the road.
  const who = Math.abs(id),
    firm = k === 1 && isLorry(who) ? S.haulers.find((h) => h.id === haulerOf(who)) : undefined,
    yard = k === 1 && isTruck(who) ? (S.builders.find((f) => f.id === firmOfTruck(who)) ?? GUESTS) : undefined,
    model = yard ? bodyOfTruck(who) : firm ? bodyOf(who, firm.order) : 'sedan',
    still = k >= view.idle ? k - view.idle + 3 : 0,
    // Somebody in the saddle, or a machine that waits.
    ridden = !still && (k === 3 || k === 4),
    // Some have a scooter where others have a bicycle; those the town lends are all the same.
    kicked = (k === 3 || still === 3) && kicks(who) && !S.trips.get(id)?.r;
  const own = k === 1 && !firm && !yard ? view.carOf(who, x, z) : null,
    near = own?.kind ?? model;
  if (k && view.pilot.on && isCar(near) && ride(view, still || k, id, x, y, z, a, pitch, lean, near, own?.colour))
    return;
  if (k && k !== 3 && id >= 0 && !still) view.beam(x, y, z, a, big);
  // Cars follow the technology of the town they drive in, a few more with each generation.
  if (k === 1) {
    if (near === 'volt') k = 5;
    else if (near !== 'sedan') k = 5 + FLEET.indexOf(near);
  }
  view.m4.compose(view.v.set(x, y, z), view.q.setFromEuler(view.eu.set(pitch, a, lean, 'YXZ')), view.s3.setScalar(big));
  if (kicked) k = view.idle + (still ? 3 : 2);
  if (n[k] >= view.actors[k].instanceMatrix.count) return;
  const tier = view.afar.tier(x, z, k === 3 || k === 4 || k >= view.idle);
  if (!tier) view.actors[k].setMatrixAt(n[k], view.m4);
  if (view.close && !still && !tier) spin(view, k, n[k], id, x, z, a, big);
  view.c.setHSL(hash(who), 0.12 + hash(who + 9) * 0.55, 0.16 + hash(who + 4) * 0.45);
  if (kicked) view.c.setHSL(hash(who), hash(who + 9) * 0.5, 0.12 + hash(who + 4) * 0.7);
  else if (k === 3 || still === 3) {
    if (still ? !who : S.trips.get(id)?.r) view.c.set(SHARED).offsetHSL(0, 0, (hash(who) - 0.5) * 0.05);
  } else if (k === 1 || k > 3)
    view.c.set(
      yard
        ? (HAUL_HUES[yard.hue] ?? '#e8b23a')
        : firm
          ? HAUL_HUES[firm.hue]
          : (own?.colour ?? PAINT[Math.floor(hash(who + 5) * PAINT.length)]),
    );
  if (k === 2) view.c.set('#fff');
  if (ridden) rider(view, id, kicked ? 'kick' : k === 3 ? 'ride' : 'moto', x, y, z, a, pitch, lean);
  if (tier) {
    view.afar.put(k, tier, view.m4, view.c);
    return;
  }
  view.actors[k].setColorAt(n[k], view.c);
  view.actorIds[k][n[k]++] = id;
  if (id && !view.pilot.on && (S.follow === id || S.agent?.id === id)) circle(view, id, x, y, z);
}
/** Whoever rides leans with the machine, feet on the pedals and hands on the bar. */
export function rider(
  view: View,
  id: number,
  act: Astride,
  x: number,
  y: number,
  z: number,
  a: number,
  pitch: number,
  lean: number,
) {
  if (!body(view, id, view.clothes(id, false, commutes(id, S.trips.get(id))), x, y, z, a, 1, act, pitch, lean)) return;
  if (act === 'ride' && view.pushed < view.cranks.instanceMatrix.count) {
    // The machine is where `m4` left it; its pedals follow the feet.
    view.push.makeRotationX(view.people.stroke(id) * Math.PI * 2).setPosition(0, CRANK.y, CRANK.z);
    view.cranks.setMatrixAt(view.pushed, view.push.premultiply(view.m4));
    view.cranks.setColorAt(view.pushed++, WHITE);
  }
  const o = view.people.crown(id);
  if (o) view.casks.push([o.x, o.y, o.z, o.q, o.size, act === 'moto' ? 1 : 0, id]);
}
export function protect(view: View) {
  const n = [0, 0];
  for (const [x, y, z, q, size, k, id] of view.casks) {
    const m = view.helmets[k];
    if (n[k] >= m.instanceMatrix.count) continue;
    view.m4.compose(view.v.set(x, y, z), q, view.s3.setScalar(size));
    m.setMatrixAt(n[k], view.m4);
    m.setColorAt(n[k]++, view.c.set(PAINT[Math.floor(hash(Math.abs(id) + 31) * PAINT.length)]));
  }
  view.casks.length = 0;
  view.cranks.count = view.pushed;
  view.cranks.instanceMatrix.needsUpdate = true;
  view.pushed = 0;
  view.helmets.forEach((m, k) => {
    m.count = n[k];
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
}
/** The same person for the bodies around the player. */
export function garb(view: View, id: number, dress: Dress) {
  return { kind: dress.kind, woman: dress.woman, dress, worn: against(id, dress.kind, '', view.people.cold) };
}
export function trade(view: View, id: number, kind: Kind): Dress {
  const key = kind + id;
  let d = view.trades.get(key);
  if (!d) {
    if (view.trades.size > 3000) view.trades.clear();
    d = { ...dressOf(id, undefined, false), kind };
    view.trades.set(key, d);
  }
  return d;
}
/** Trunks of a cell, measured once until the ground changes. */
export function rooted(view: View, x: number, z: number): readonly Hull[] {
  if (!inMap(x, z)) return [];
  const i = idx(x, z);
  let l = view.roots.get(i);
  if (!l) {
    l = [];
    if (S.tree[i] && !S.road[i] && !S.at[i])
      for (let k = 0, n = view.stems(i); k < n; k++) {
        const [tx, tz] = view.trunk(i, k);
        l.push({ x: tx, z: tz, a: 0, long: 0.014, wide: 0.014, y: view.yAt(tx, tz) - 0.1, tall: 0.5 });
      }
    view.roots.set(i, l);
  }
  return l;
}
/** Writes down where vehicles have just gone, and what the last picture left standing: everybody is kept out of it. */
export function lookAround(view: View) {
  // Gates come with the models of the buildings, after the streets. In seconds and not in pictures: a slow machine would
  // leave a lamp post in front of a garage for a quarter of a minute.
  const now = performance.now();
  if (view.gated !== stands.gates && now - view.lamped > 1000) putLamps(view);
  if (now - view.listed > 1500 || !view.hard.length) {
    view.listed = now;
    view.roots.clear();
    view.hard = view.scene.children.filter((o) => o.userData.hard) as T.InstancedMesh[];
  }
  view.pilot.fell();
  view.contact.clear();
  if (!view.solid) return;
  const R = view.pilot.on ? 12 : view.zoom * 1.8 + 3,
    { x, z } = view.pilot.on ? view.pilot.cam.position : view.target;
  for (const m of view.hard) for (const h of placed(m, x, z, R)) view.contact.add(h);
  for (const [, r] of view.rides) view.contact.add({ ...bulkOf(r.s, r.x, r.z), y: r.s.group.position.y });
  for (const o of view.pilot.hurdle)
    view.contact.add({ x: o.x, z: o.z, a: o.a, long: o.l, wide: o.w, y: view.yRoad(o.x, o.z), tall: 0.2 });
}
/** Where the feet of somebody really are, when the game wants them there. */
export function feet(view: View, id: number, x: number, y: number, z: number, a: number, act?: string, lying = 0) {
  if (!view.solid) return { x, y, z, a };
  const h = view.pilot.on ? view.pilot.street.at(id) : undefined;
  if (h) {
    view.contact.sit(id, h.x, y, h.z, h.a);
    view.traffic.meet(h.x, h.z);
    return { x: h.x, y: view.solids.stairs(h.x, h.z) + (h.down ? 0.008 : -AIR), z: h.z, a: h.a };
  }
  if (lying || id === view.pilot.who || (act && SEATED_ACTS.has(act))) {
    view.contact.sit(id, x, y, z, a);
    return { x, y, z, a };
  }
  const s = view.contact.step(id, x, y, z, a, undefined, view.turns > 1 && (view.frames + id) % view.turns !== 0),
    from = view.yRoad(x, z);
  // Drivers see them where they really stand.
  view.traffic.meet(s.x, s.z);
  // On a plot the ground is flat; in the street it goes with the slope and the kerb.
  return {
    x: s.x,
    y: Math.abs(y - from) < 0.08 ? y + (view.pilot.on ? view.solids.stairs(s.x, s.z) : view.yRoad(s.x, s.z)) - from : y,
    z: s.z,
    a: s.a,
  };
}
export function body(
  view: View,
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
  if (!lying && view.pilot.on && view.pilot.street.at(id)?.down) lying = -Math.PI / 2;
  const big = view.larger,
    d = typeof look === 'string' ? trade(view, id, look) : look;
  return view.people.put(id, d, x, y, z, a, size * big, act, lying, view.beat, roll);
}
/** The ring on the ground around whoever is followed. */
export function circle(view: View, id: number, x: number, y: number, z: number) {
  if (view.pilot.on) return;
  view.mark.position.set(x, y + 0.03, z);
  view.mark.scale.setScalar(1 + Math.sin(performance.now() / 180) * 0.15 + view.zoom / 40);
  view.mark.visible = true;
  if (S.follow === id) view.target.lerp(view.v.set(x, 1, z), 0.12);
}
export function ride(
  view: View,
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
  const c = view.pilot.cam.position,
    d = Math.hypot(x - c.x, z - c.z),
    most = view.scenery ? [0, 3, 7, 12][view.scenery.level] : 0,
    // Nobody rides a detailed bicycle without a body of their own.
    two = k > 2;
  // Someone may own a car and a bicycle, both parked nearby; the bicycles of the town belong to nobody.
  const own = id ? `${id}/${two ? 2 : 1}` : `${x.toFixed(2)},${z.toFixed(2)}`;
  let r = view.rides.get(own);
  if (two && !view.pilot.bodies) return false;
  if (d > (r ? 4 : 3.4) || (!r && view.rides.size >= most)) return false;
  if (!r) {
    const n = Math.abs(id);
    r = {
      s: k === 1 ? new Saloon(kind, colour) : k === 2 ? new Coach(n) : new Cycle(n, k === 4),
      x,
      z,
      v: 0,
      seen: 0,
    };
    view.rides.set(own, r);
    view.scene.add(r.s.group);
  }
  // The helmet is on a head, or nowhere.
  if (r.s instanceof Cycle) r.s.worn(id > 0);
  const now = performance.now() / 1000,
    dt = Math.min(0.1, Math.max(0.001, now - view.rolled)),
    step = Math.hypot(x - r.x, z - r.z);
  r.v += (Math.min(3, step / dt) - r.v) * Math.min(1, dt * 12);
  r.s.update({ x, y, z, a, pitch, roll, v: r.v, steer: -roll * 0.5 }, dt, r.v < 0.05);
  r.x = x;
  r.z = z;
  r.seen = view.frames;
  // A negative number: parked, nobody inside.
  if ((two || d < 1.8) && view.pilot.bodies && id > 0) {
    const at = r.s.driver();
    const drawn = view.cast.put(
      {
        key: `d${id}`,
        ...garb(view, id, view.clothes(id)),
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
export function park(view: View) {
  view.rolled = performance.now() / 1000;
  for (const [id, r] of view.rides)
    if (!view.pilot.on || r.seen < view.frames - 1) {
      r.s.dispose();
      view.rides.delete(id);
    }
}
/** Draws somebody near the player with a real body. False: the crowd will do. */
export function folks(
  view: View,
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
  const c = view.pilot.cam.position;
  return (
    view.pilot.bodies &&
    view.pilot.on &&
    // Gestures are drawn with their tools, by the crowd.
    !(act && isGesture(act)) &&
    view.cast.put(
      { key: `p${id}`, ...garb(view, id, typeof look === 'string' ? trade(view, id, look) : look), act },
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
/** Place and heading of somebody on foot after `e` cells, along the pavement, from one door to the other. */
/** From how far, in cells, passers-by are only followed roughly. */
const HAZY = 14,
  NEARBY = 5;
/** `rough`: far away, the way of the street is the way they look. */
/** A step further the way they were going, since the last time they were looked for. */
const onward = (p: Paced, e: number): Paced => {
  const d = Math.max(0, Math.min(0.4, e - p.e));
  return d ? { ...p, x: p.x + Math.sin(p.a) * d, z: p.z + Math.cos(p.a) * d } : p;
};
/** A shoulder's width to the side, for whoever makes room. */
const shoulder = (p: Paced, d: number): Paced => ({ ...p, x: p.x - Math.cos(p.a) * d, z: p.z + Math.sin(p.a) * d });
export function pace(view: View, tr: Journey, e: number, side: number, rough = false): Paced {
  // Between the kerb and the plots, shoulders included: nobody walks on the garden walls.
  const way = planOf(tr),
    lane = (s: number) => s * Math.min(0.455, LINE - 0.03 + hash(tr.i) * 0.07 + side * (s < 0 ? -1 : 1)),
    [A, B] = (tr.doors ??= [tr.f, tr.t].map((id) => {
      const b = id ? S.buildings.get(id) : undefined;
      return b ? doorOf(b) : null;
    })),
    last = view.tread.last(tr.i),
    at = (d: number) => {
      const { d: q, s } = whereabouts(way, Math.max(0, Math.min(tr.L, d))),
        p = view.along(tr, q / (tr.L || 1)),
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
    q = rough ? p : at(Math.min(tr.L, e + 0.04)),
    o = rough ? p : at(Math.max(0, e - 0.04)),
    far = Math.hypot(q.x - o.x, q.z - o.z),
    late = tr.from ? Math.max(0, 1 - e / 0.6) : 0,
    mid = view.along(tr, whereabouts(way, e).d / (tr.L || 1));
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
    e,
  };
}
/** Drivers walk to their car before it starts, and from it to the door once it has stopped. */
export function board(view: View, n: number[]) {
  if (view.zoom > 45) return;
  const R = view.pilot.on ? 26 : view.zoom * 1.8 + 6;
  for (const j of S.trips.values()) {
    const u = boarding(j);
    if (u === null) continue;
    const b = S.buildings.get((j.age < 0 ? j.f : j.t) ?? 0);
    if (!b || Math.abs(b.x - view.target.x) + Math.abs(b.y - view.target.z) > R) continue;
    const s = b && (j.age < 0 ? stands.where(keyOf(j.i, j.m), b.id) : j.ends?.to);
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
      body(
        view,
        j.i,
        view.clothes(j.i),
        px,
        view.yRoad(px, pz) - 0.012 - k * 0.02,
        pz,
        s.a,
        1,
        v > 0.35 ? 'sit' : undefined,
      );
      continue;
    }
    view.tread.mark(j.i, x, z, 0, j.t);
    actor(view, n, 0, j.i, x, z, Math.atan2(s.x - d.x, s.z - d.z) + out, 0, 0);
  }
}
/** Everything on wheels that waits, as last looked for: the arguments of `actor`. */
interface Parked {
  key: number;
  k: number;
  id: number;
  x: number;
  z: number;
  a: number;
  up: number;
}
const parked: { at: number; many: number; l: Parked[] } = { at: -1, many: 0, l: [] };
/** Everything on wheels that waits for its owner. */
export function standing(view: View, n: number[]) {
  if (view.wasUnder) return;
  // They do not move: from above, four times a second is enough, unless one has just come or gone.
  const now = performance.now();
  if (now - parked.at > (view.turns < 2 && !view.pilot.on ? 100 : 250) || parked.many !== S.rest.size) {
    parked.at = now;
    parked.many = S.rest.size;
    parked.l = waiting(view);
  }
  for (const p of parked.l) if (S.rest.has(p.key)) actor(view, n, p.k, p.id, p.x, p.z, p.a, 0, 0, p.up);
}
function waiting(view: View): Parked[] {
  const l: Parked[] = [],
    R = view.zoom * 1.8 + 4,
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
    if (!b || Math.abs(b.x - view.target.x) + Math.abs(b.y - view.target.z) > R) continue;
    const s = stands.where(key, at);
    if (!s) continue;
    const kind = kindOf(key),
      // A car park has floors; along the street the ground decides.
      up = s.y === undefined ? 0 : view.yBase(b.x, b.y, b.n) + s.y - view.yRoad(s.x, s.z);
    l.push({
      key,
      k: kind === 1 || kind === 5 ? 1 : kind === 3 ? view.idle : view.idle + 1,
      id: -ownerOf(key),
      x: s.x,
      z: s.z,
      a: s.a,
      up,
    });
  }
  return l;
}
/** Platforms in the picture tonight, with the mayor on them. Who is up there, and what each square is doing. */
export function speakers(view: View, near: Set<number>) {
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
    const rot = view.facing(b),
      d = platform(b.n),
      x = b.x + b.n / 2 + Math.sin(rot) * d,
      z = b.y + b.n / 2 + Math.cos(rot) * d,
      y = view.yBase(b.x, b.y, b.n) + 0.03;
    l.push([x, y, z, rot]);
    const key = `${s.at}:${m.part}`;
    if (m.part >= 0 && view.answered.get(c.id) !== key) {
      view.answered.set(c.id, key);
      fire('noise', [{ k: 'answer', x, y: z, r: m.share / 100 }]);
    }
    if (!m.on) continue;
    const id = s.who || -(9e6 + c.id),
      X = x - Math.sin(rot) * 0.015,
      Z = z - Math.cos(rot) * 0.015,
      look = view.clothes(id),
      act = m.talks ? 'speak' : 'idle';
    who.add(id);
    if (!folks(view, id, look, X, y + 0.042, Z, rot, act)) body(view, id, look, X, y + 0.042, Z, rot, 1, act);
  }
  view.life.podiums(l);
  return { who, at };
}
/** People side by side in front of a shop, per cell of its width. */
const ABREAST = 14;
/** Those who have arrived: in the park, on a terrace, at the protest, in the school yard. */
export function crowd(view: View, n: number[], wide: boolean) {
  const out = wide || view.wasUnder ? null : chase(view, view.life, view.bather, view.life.zoo.startle);
  const signs: Sign[] = [],
    l = S.crowd,
    // From very close, a gathering still belongs to a building whose corner is off the picture.
    R = Math.max(4, view.zoom * 1.5);
  if (wide || view.wasUnder) {
    view.outdoors.draw(true, 0);
    view.streets.draw(true, 0, signs);
    view.fair.draw(true, 0);
    view.play.draw(true);
    view.life.signs(signs);
    view.life.podiums([]);
    return;
  }
  // Gatherings are counted first, so that everybody has a place in the rows.
  const all = new Map<number, number>(),
    stood = new Map<number, number>(),
    waits = new Map<number, number>(),
    queued = new Map<number, number>(),
    // Those who stand about in front of each building.
    before = new Map<number, number>(),
    near = new Set<number>(),
    // Places gained per picture: two a second.
    pace = view.lapse * 2;
  for (const b of S.buildings.values())
    if (Math.abs(b.x - view.target.x) + Math.abs(b.y - view.target.z) <= R) near.add(b.id);
  const rally = speakers(view, near);
  view.streets.gather();
  view.fair.gather();
  view.play.gather(near);
  for (const id of [...view.seats.keys()]) if (!rally.at.has(id)) view.seats.delete(id);
  for (const id of rally.at.keys()) {
    const came: number[] = [],
      passing: number[] = [];
    for (let i = 0; i < l.length; i += 3)
      if (l[i + 1] === id && !S.trips.has(l[i])) ((l[i + 2] & (YOUNG - 1)) === LISTENING ? came : passing).push(l[i]);
    const s = view.seats.get(id) ?? new Seats();
    s.fill([...came, ...passing].slice(0, HOLDS));
    view.seats.set(id, s);
  }
  for (let i = 0; i < l.length; i += 3)
    if ((l[i + 2] & (YOUNG - 1)) === 1 && !view.streets.out.has(l[i])) all.set(l[i + 1], (all.get(l[i + 1]) ?? 0) + 1);
  for (let i = 0; i < l.length; i += 3) {
    const id = l[i],
      b = S.buildings.get(l[i + 1]),
      young = l[i + 2] >= YOUNG,
      act = l[i + 2] & (YOUNG - 1),
      // Whatever brought them to the town hall, they listen as well.
      seats = view.seats.get(b?.id ?? -1),
      hears = !!seats;
    if (
      !b ||
      S.trips.has(id) ||
      id === view.pilot.who ||
      rally.who.has(id) ||
      out?.has(id) ||
      view.streets.out.has(id) ||
      view.fair.out.has(id) ||
      act === FISHING ||
      act === WATCHING ||
      (b.type === 'ski' && view.alps.away(id, b)) ||
      (b.type === 'trail' && view.rambles.away(id, b)) ||
      // Those who found no game go home the short way.
      (act === HUNTING && b.type === 'res') ||
      Math.abs(b.x - view.target.x) + Math.abs(b.y - view.target.z) > R
    )
      continue;
    if (seats && seats.at(id) < 0) continue;
    // On the rides of the fair: walking to a seat, or carried by it.
    const aboard = b.type === 'fair' && act !== 1 ? onRide(view, b, id, young) : null;
    if (aboard === 'seated') continue;
    // In a game, at a counter, in the line of the cinema: that place is known.
    const game =
      aboard ??
      (isGreen(b.type)
        ? act !== 7 && !young && !hears
          ? view.rests.at(b, id, view.lived)
          : undefined
        : act < 11 || act === IN_LINE
          ? view.play.spot(b, id, act)
          : undefined);
    if (game === null) continue;
    const k = b.n,
      // Up in the stands: one gets there out of sight.
      climbs = !!game && 'climb' in game && game.climb === true,
      rot = view.facing(b),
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
    else {
      const q = before.get(b.id) ?? 0,
        spot = b.type === 'hall' && !hears ? square(q, k) : null;
      before.set(b.id, q + 1);
      // A feast day fills the square, not the street. Those for whom there is no room are inside.
      if (!game && !hears && !line && (b.type === 'hall' ? !spot : q >= k * ABREAST)) continue;
      if (spot) [mx, mz, wx, wz, every] = [spot.x, spot.z, 0.025, 0.025, 24 + r2 * 30];
      else [mz, wx, wz, every] = [k / 2 - 0.02, k * 0.43, 0.05, 24 + r2 * 30];
    }
    if (play) [v, every] = [0.42, 2.6 + r2 * 2];
    const go = stroll(id, view.lived, every, wx, wz, v);
    let x = mx + go.x,
      z = mz + go.z;
    if (act === 1 || hears) {
      const q = seats ? seats.at(id) : (stood.get(b.id) ?? 0),
        crowded = all.get(b.id) ?? 1,
        // A protest gathers on the square; the street is for those who no longer fit there.
        at = seats
          ? place(q, seats.all, k)
          : b.type === 'hall' && square(crowded - 1, k)
            ? square(q, k)!
            : rank(q, crowded, k);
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
      const was = view.queued.get(id) ?? turn,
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
    const seen = view.tread.last(id),
      fresh = !seen && !view.watched.has(b.id),
      door = doorOf(b),
      foot = climbs && !view.play.seated.has(id) && !fresh && view.zoom < 45 ? view.play.stairs(b, id) : null,
      X0 = foot?.x ?? b.x + k / 2 + x * c + z * s,
      Z0 = foot?.z ?? b.y + k / 2 - x * s + z * c,
      // In the garden of a villa, from close enough to see it: around the pool.
      side = act === 8 && view.zoom < 12 ? view.solids.dry(X0, Z0) : null,
      // Through the door and around the furniture, never through the glass.
      bend =
        GATES[b.type] && view.zoom < 45
          ? view.access.into(b.id, id, [X0, Z0], fresh ? null : [seen?.x ?? door.x, seen?.z ?? door.z])
          : null;
    if (climbs && !bend && !view.play.seated.has(id)) {
      // Up the stairs behind the wall, and out among the seats.
      view.play.seated.add(id);
      view.tread.mark(id, b.x + k / 2 + x * c + z * s, b.y + k / 2 - x * s + z * c, face + rot, b.id);
      continue;
    }
    const goal = act === 1 && !hears ? rot + Math.PI : face + rot,
      at = view.tread.put(
        id,
        bend?.[0] ?? side?.[0] ?? X0,
        bend?.[1] ?? side?.[1] ?? Z0,
        goal,
        b.id,
        // Listeners come from the street, never through the platform.
        view.watched.has(b.id) && !hears ? door : null,
        young ? 1 : 0,
      ),
      // Benches, kiosks, flower tubs, bicycles: one walks around them. Those who play have their own place.
      real =
        game || bend
          ? at
          : feet(
              view,
              id,
              at.x,
              view.yRoad(at.x, at.z),
              at.z,
              at.a,
              still ? pastime(act, id, young, b.type) : undefined,
            ),
      { x: X, z: Z, a: dir } = real,
      steps = (game && !(climbs && !bend)) || bend ? view.play.footing(b, X, Z) : null,
      y =
        steps !== null
          ? steps
          : game
            ? view.yBase(b.x, b.y, k) + (game.y ?? 0.03)
            : open && act !== 1 && !hears
              ? view.yBase(b.x, b.y, k) + 0.03
              : Math.max(view.yBase(b.x, b.y, k) + 0.01, view.yRoad(X, Z) - 0.02),
      said = hears && !at.go ? reply(id, rally.at.get(b.id) ?? HUSH) : undefined;
    if (game && !at.go && !bend) view.play.there(b.id, id);
    const worn = view.clothes(id, young, act === 10),
      look = game && 'kit' in game && game.kit ? jersey(id, worn, ...game.kit) : worn;
    if (view.pilot.on) {
      if (
        folks(
          view,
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
    if (S.follow === id || S.agent?.id === id) circle(view, id, X, y, Z);
    body(view, id, look, X, y, Z, dir, 1, deed);
  }
  view.queued = queued;
  view.watched = near;
  view.riders.sweep((id) => !!view.tread.last(id));
  view.tread.end(
    (at, id, q) => {
      const b = S.buildings.get(at);
      if (!b) return null;
      if (view.play.seated.delete(id)) {
        const f = view.play.stairs(b, id);
        Object.assign(q, { x: f.x, z: f.z });
      }
      const door = doorOf(b),
        p = GATES[b.type] ? view.access.out(at, id, [q.x, q.z], [door.x, door.z]) : null;
      return p ? { x: p[0], z: p[1], via: true } : door;
    },
    (id, q) => {
      if (id === view.pilot.who || S.trips.has(id)) return;
      const b = S.buildings.get(q.b),
        y = b ? view.play.footing(b, q.x, q.z) : null;
      actor(view, n, 0, id, q.x, q.z, q.a, 0, 0, y === null ? 0 : y - view.yRoad(q.x, q.z), q.data ? CHILDHOOD : 1);
    },
  );
  // Builders, in their yellow jackets, on every site one can see.
  for (const id of view.sites) {
    const b = S.buildings.get(id);
    if (!b || view.razed.has(id) || Math.abs(b.x - view.target.x) + Math.abs(b.y - view.target.z) > R) continue;
    // At night, in a storm or without material, the site is empty.
    if (!busy(b)) continue;
    const floor = view.decks.get(id);
    if (!floor) continue;
    const k = b.n,
      ground = view.yBase(b.x, b.y, k),
      site = {
        id,
        phase: b.site?.phase ?? 2,
        crane: craned(b),
        // Nobody walks on a finished roof: at the last step they work around the building.
        open: step(b, now()) < steps(b) - 1,
      };
    for (let i = 0; i < (b.site ? Math.min(b.site.crew, 3 + k * 2) : 2 + k); i++) {
      const o = ganger(floor, site, i, view.lived, TALL * view.larger);
      if (o) view.labour(-(id * 16 + i), b.x + k / 2 + o.x, ground + o.y, b.y + k / 2 + o.z, o.a, o.act, o.work);
    }
  }
  gangs(view, R);
  view.outdoors.draw(false, view.lapse);
  rescuers(view, R);
  view.streets.draw(false, view.lapse, signs);
  view.fair.draw(false, view.lapse);
  view.play.draw(false);
  view.life.signs(signs);
}
/** Two workers of the road crew with their cones, for as long as the tarmac cools. */
/** Those who got out of the vehicle, at work beside it, and the one they came for. */
export function rescuers(view: View, R: number) {
  for (const r of S.runs.values()) {
    if (!atWork(r) || r.kind === 'van') continue;
    const p = pointAt(r.p, r.L),
      a = Math.atan2(p.dx, p.dy),
      [X, Z] = [p.x + 0.5, p.y + 0.5],
      kind = r.kind === 'truck' ? 'fire' : r.kind === 'patrol' ? 'police' : 'medic',
      q = S.wild.calls.find((o) => o.i === r.call);
    if (Math.abs(X - view.target.x) + Math.abs(Z - view.target.z) > R) continue;
    // They step out one after the other, on the pavement side, and stand in front of the bonnet.
    const put = (f: number, s: number, id: number, k: Dress | Kind, turn: number, act?: Deed, lying = 0, up = 0) => {
      // Somebody on their back: the feet are half a body away from the middle, and the back rests on the ground.
      const half = lying ? 0.063 : 0,
        x = X + Math.sin(a) * f - Math.cos(a) * s + Math.sin(a + turn) * half,
        z = Z + Math.cos(a) * f + Math.sin(a) * s + Math.cos(a + turn) * half,
        q = feet(view, id, x, view.yRoad(x, z) - 0.012 + up + (lying ? 0.02 : 0), z, a + turn, act, lying);
      body(view, id, k, q.x, q.y, q.z, q.a, 1, act, lying && -Math.PI / 2);
    };
    if (r.rider && r.lift) {
      // Along the pavement side to the back doors, one at each end of the stretcher, then in.
      const t = Math.min(1, r.lift / (LIFT - 0.6)),
        f = 0.42 - Math.min(1, t / 0.75) * 0.82,
        s = t < 0.75 ? 0.24 : 0.24 * (1 - (t - 0.75) / 0.25);
      if (r.lift > LIFT - 0.5) continue;
      put(f, s, -r.rider, view.clothes(r.rider), 0, undefined, 1, 0.04);
      const x = X + Math.sin(a) * f - Math.cos(a) * s,
        z = Z + Math.cos(a) * f + Math.sin(a) * s;
      view.streets.beds.push({ x, y: view.yRoad(x, z), z, a });
      for (const i of [0, 1]) put(f + (i ? 0.11 : -0.11), s, r.staff[i] ?? 9e6 + r.crew * 2 + i, kind, Math.PI);
      continue;
    }
    // A jammed crossing: one of them walks to the middle and takes over from the lights, the other calls it in.
    const cross = kind === 'police' && q?.k === 'jam' && r.rest > 1.5 ? q.at : -1;
    if (cross >= 0 && links(cross) > 2) {
      const id = r.staff[0] ?? 9e6 + r.crew * 2,
        axis = view.traffic.conduct(cross),
        [x, z] = [cx(cross) + 0.5, cy(cross) + 0.5],
        o = feet(view, id, x, view.yRoad(x, z) - 0.012, z, axis ? Math.PI / 2 : 0, 'conduct', 0);
      body(
        view,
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
        side = view.traffic.flag(jolt),
        b = axis(jolt),
        [x, z] = beside(jolt, b, 0.46, LANE - 0.13),
        // Facing those who are called, both arms out while the passage empties.
        south = Math.abs(Math.sin(b)) > 0.5 ? Math.PI / 2 : 0,
        o = feet(view, id, x, view.yRoad(x, z) - 0.012, z, south + (side === 1 ? 0 : Math.PI), 'conduct', 0),
        there = Math.hypot(o.x - x, o.z - z) < 0.05,
        act = there ? (side < 0 || (performance.now() / 1500) % 1 < 0.4 ? 'conduct' : 'beckon') : undefined;
      body(view, id, kind, o.x, o.y, o.z, o.a, 1, act, 0);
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
    if (kind === 'medic' && who) put(0.42, 0.22, -who, view.clothes(who), 1.6, undefined, 1);
  }
}
export function onRide(view: View, b: BuildingDTO, id: number, young: boolean): 'seated' | Spot | null {
  const t = view.life.fairs.get(b.id);
  if (!t) return null;
  const rot = view.facing(b),
    [c, s] = [Math.cos(rot), Math.sin(rot)],
    [X, Z] = [b.x + b.n / 2, b.y + b.n / 2],
    was = view.tread.last(id),
    [dx, dz] = was ? [was.x - X, was.z - Z] : [0, 0],
    r = view.riders.turn(b.id, id, t, was && { x: dx * c - dz * s, z: dx * s + dz * c });
  if (!r) return null;
  if (!r.on) return { ...r, act: 'idle' as Deed };
  const [x, z] = [X + r.x * c + r.z * s, Z - r.x * s + r.z * c],
    y = view.yBase(b.x, b.y, b.n) + r.y;
  // Once off, they walk from where the ride left them.
  view.tread.mark(id, x, z, r.a + rot, b.id);
  if (S.follow === id || S.agent?.id === id) circle(view, id, x, y, z);
  body(view, id, view.clothes(id, young), x, y, z, r.a + rot, 1, r.astride ? 'moto' : 'sit', r.pitch);
  return 'seated';
}
/** Those who repair the street: diggers in their trench, electricians at their cabinet, road menders on the new tarmac. */
export function gangs(view: View, R: number) {
  for (const o of view.life.repairs.hands) {
    if (Math.abs(o.x - view.target.x) + Math.abs(o.z - view.target.z) > R) continue;
    view.hand(o.id, 'builder', o.x, view.yRoad(o.x, o.z), o.z, o.a, o.act, o.work);
  }
}
