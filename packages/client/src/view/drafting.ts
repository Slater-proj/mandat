/** What a tool is about to do: the draft, its price, its reasons, and the order given to the server. */

import {
  BRUSHES,
  type Brush,
  type BType,
  BUILDINGS,
  type Command,
  type Shape as Course,
  climb,
  climbs,
  cx,
  cy,
  DECK,
  HIGHWAY,
  heightOf,
  idx,
  inMap,
  isHarbour,
  legs,
  MAP,
  MAX_COURSE,
  MAX_STOPS,
  type Stroke,
  type Study,
  taken,
  trace,
  WATER,
  ZONES,
} from '@mandat/shared';
import * as T from 'three';
import { say } from '../lang/index.ts';
import { ask, cmd, isGod, myCity, notify, power, S, setTool, type Tool, toast } from '../state.ts';
import { setWear } from './look.ts';
import { model } from './models.ts';
import { anchor, served, spots, type Verdict, wharf } from './placing.ts';
import { insert, kerb, sketch, smooth, snap } from './routing.ts';
import { berthing, facing } from './traffic.ts';
import type { View } from './view.ts';
import { LINE_HUES, type Tip } from './yardstick.ts';

export function present(view: View, s: Study | null, digs: View['digs']) {
  const at = view.hover,
    footing = at >= 0 && S.tool?.k === 'brush' ? S.h[at] : -1,
    key = [s?.length, s?.slope, s?.cost, s?.why, s?.ground[0], digs?.dig, digs?.fill, footing].join();
  view.study = s;
  view.digs = digs;
  view.footing = footing;
  if (key === view.told) return;
  view.told = key;
  notify();
}
export function course(
  t: Tool,
  a: number,
  b: number,
  how: { shape: Course; bend?: number; turn?: boolean; pts?: number[] },
) {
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
export function stroked(view: View, mode: Brush, a: number, b: number): Stroke {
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
    : { mode, x: cx(b), y: cy(b), size, force, to: to >= 0 ? to : view.drag ? view.toLevel : S.h[b] };
}
export function foresee(view: View, lines: number[][], t: Tool | null) {
  if (view.ribbon) {
    view.ribbon.geometry.dispose();
    view.ribbon.visible = false;
  }
  if (lines[0].length < 2) return;
  if (!view.ribbon) {
    view.ribbon = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthTest: false }),
    );
    view.ribbon.frustumCulled = false;
    view.ribbon.renderOrder = 5;
    view.scene.add(view.ribbon);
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
      for (const s of [-1, 1]) pos.push(x + sx * s, view.yRoad(x + sx * s, z + sz * s) + 0.03, z + sz * s);
      if (k) ix.push(v - 2, v - 1, v, v - 1, v + 1, v);
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  view.ribbon.geometry = g;
  view.ribbon.visible = true;
}
/** Does the track being drawn touch a station, or rails already there? */
export function leads(l: number[]) {
  return [l[0], l[l.length - 1]].some((i) =>
    [1, -1, MAP, -MAP].some((d) => S.rail[i + d] > 0 || S.buildings.get(S.at[i + d])?.type === 'station'),
  );
}
/** The ground as whoever founds a village reads it. */
export function wilds(me: number) {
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
export function drawRoute(view: View, set: (i: number, r: number, g: number, b: number, a: number) => void) {
  const R = S.route,
    at = view.hover >= 0 ? kerb(view.hover) : -1,
    key = `${R.k}${R.id}:${R.stops.join()}:${view.stamp}`;
  if (view.plan.key !== key) view.plan = { key, s: sketch(R.k, R.stops, R.id) };
  const s = view.plan.s!,
    h = LINE_HUES[(R.id ? (myCity()?.routes.find((q) => q.id === R.id)?.hue ?? 0) : 0) % LINE_HUES.length];
  for (const i of s.near) set(i, h[0], h[1], h[2], S.at[i] ? 125 : 45);
  for (const i of s.path) set(i, h[0], h[1], h[2], 235);
  R.stops.forEach((i, n) => {
    if (n === R.held) set(i, 255, 201, 51, 255);
    else set(i, 255, 255, 255, 255);
  });
  if (at >= 0) set(at, 120, 235, 150, 250);
}
/** Good places for this tool, computed again only when the map or the tool changes. */
export function advice(view: View, t: Tool | null): Uint8Array | null {
  if (!t || S.layerId || (t.k !== 'build' && !(t.k === 'zone' && t.zone))) return null;
  const key = `${t.k === 'build' ? t.type : 'zone'}:${view.stamp}`;
  if (view.fits.key !== key) view.fits = { key, map: t.k === 'build' ? spots(t.type as BType) : served() };
  return view.fits.map;
}
/** Draws the future building, green where it fits and red where it does not. */
export function haunt(view: View, type: BType | '', at: number, v: Verdict | null) {
  if (!type) {
    if (view.ghost) view.ghost.visible = false;
    return;
  }
  const n = BUILDINGS[type].size,
    quay = isHarbour(type)
      ? berthing({ x: cx(at), y: cy(at), n, type, look: wharf(type, cx(at), cy(at)).side + 1 })
      : 0,
    key = `${type}${quay}`;
  if (view.ghostKey !== key) {
    view.ghostKey = key;
    const mat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.8 });
    if (view.ghost) {
      view.ghost.geometry.dispose();
      (view.ghost.material as T.Material).dispose();
      view.scene.remove(view.ghost);
    }
    view.ghost = new T.Mesh(model(type, 1, quay), mat);
    view.ghost.renderOrder = 4;
    view.scene.add(view.ghost);
  }
  const g = view.ghost!,
    m = g.material as T.MeshLambertMaterial;
  m.color.set(v?.why ? '#ff8a7a' : '#d8ffe0');
  m.emissive.set(v?.why ? '#5a0c06' : '#0c3a18');
  g.visible = true;
  g.position.set(cx(at) + n / 2, view.yBase(cx(at), cy(at), n) + 0.03, cy(at) + n / 2);
  g.rotation.y = facing({ x: cx(at), y: cy(at) }, n);
}
export function advise(view: View, t: Tip | null) {
  view.tipAt = t;
  if (!view.tip) {
    view.tip = document.createElement('div');
    view.tip.className = 'aim';
    view.tip.setAttribute('role', 'status');
    view.el.after(view.tip);
  }
  const e = view.tip;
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
        onclick: () => confirm(view),
      }),
    );
}
/** Lays the line from `a` to `b`, and holds its end for the next one. */
export function lineTo(view: View, a: number, b: number) {
  const l = cells(view, S.tool!, a, b);
  use(view, a, b);
  const n = l.length;
  view.going = n > 1 ? [cx(l[n - 1]) - cx(l[n - 2]), cy(l[n - 1]) - cy(l[n - 2])] : [0, 0];
  view.chain = S.edit.shape === 'free' ? -1 : b;
  S.edit.turn = false;
}
export function confirm(view: View) {
  if (view.pinned < 0 || S.tool?.k !== 'build') return;
  use(view, view.pinned, view.pinned);
  view.pinned = -1;
  view.dirty.over = true;
}
/** Would the server say no here? Only a hint for the eye: the server alone decides. */
export function refused(t: Tool, i: number, own: boolean, god: boolean): boolean {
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
export function estimate(v: number) {
  if (v === S.edit.quote) return;
  S.edit.quote = v;
  notify();
}
/** End of a line under the hand, drawn to the street or the track beside it. */
export function hook(view: View, t: Tool | null, i: number) {
  if (i < 0 || !view.draws(t) || (S.edit.shape === 'free' && !S.edit.draft.on)) return i;
  return snap(i, t!.k === 'rail' ? S.rail : S.edit.pass === 'over' ? S.road.map((v, k) => v || S.span[k]) : S.road);
}
/** Which way the bend goes: straight on from the last stretch, unless the player turned it over. */
export function side(view: View, a: number, b: number): boolean {
  const [dx, dy] = [cx(b) - cx(a), cy(b) - cy(a)],
    [gx, gy] = view.going,
    wide = Math.abs(dx) >= Math.abs(dy);
  let turn = false;
  if (a === view.chain && (gx || gy)) {
    if (gx && dx * gx > 0) turn = !wide;
    else if (gy && dy * gy > 0) turn = wide;
  }
  return turn !== S.edit.turn;
}
export function sweep(view: View) {
  view.swept = S.cities.map((c) => +c.swept).join('');
  setWear(S.surf, (i) => S.road[i] > 0 && S.road[i] < HIGHWAY && !S.cities[S.owner[i] - 1]?.swept);
}
export function lace(view: View, a: number, b: number): number[] {
  const key = `${a},${b},${view.stamp}`,
    beside = (i: number) => [1, -1, MAP, -MAP].some((d) => S.road[i + d] > 0);
  if (key !== view.laced.key)
    view.laced = {
      key,
      l: climb(
        S.h,
        (i) => !!(S.at[i] || S.wall[i] || (S.rail[i] && !S.road[i])) || S.h[i] < WATER,
        cx(a),
        cy(a),
        cx(b),
        cy(b),
        // Neither beside a street, which it would melt into, nor along a brook.
        (i) => (S.road[i] ? 0 : beside(i) ? 3 : 0) + (view.streams.wet(cx(i) + 0.5, cy(i) + 0.5) ? 3 : 0),
      ),
    };
  return view.laced.l;
}
export function cells(view: View, t: NonNullable<typeof S.tool>, a: number, b: number): number[] {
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
    return S.edit.shape === 'free' && view.trail.length
      ? view.trail
      : S.edit.shape === 'climb'
        ? lace(view, a, b)
        : trace(S.edit.shape, x0, y0, x1, y1, S.edit.bend, side(view, a, b));
  if (t.k === 'wall' || (t.k === 'net' && !S.edit.remove)) return legs(x0, y0, x1, y1).map(([x, y]) => idx(x, y));
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) r.push(idx(x, y));
  return r;
}
export function use(view: View, a: number, b: number) {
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
    if (BRUSHES[t.mode].line && a !== b) cmd({ k: 'brush', ...stroked(view, t.mode, a, b) });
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
    view.dirty.over = true;
    notify();
    return;
  }
  // One village at a time: its tool is put away once it is founded.
  if (t.k === 'hamlet') return ask({ k: 'hamlet', x: r.x1, y: r.y1 }, (ok) => ok && setTool(null));
  cmd(
    (t.k === 'net'
      ? { ...t, on: !S.edit.remove, ...r }
      : t.k === 'road' || t.k === 'rail'
        ? course(t, a, b, {
            shape: S.edit.shape,
            ...(S.edit.shape === 'corner' && { bend: S.edit.bend, turn: side(view, a, b) }),
            ...(S.edit.shape === 'free' && view.trail.length > 1 && { pts: view.trail.slice(0, MAX_COURSE) }),
            ...(S.edit.shape === 'climb' && { pts: lace(view, a, b).slice(0, MAX_COURSE) }),
          })
        : t.k === 'rally' || t.k === 'strike' || t.k === 'nuke' || t.k === 'survey' || t.k === 'exit'
          ? { k: t.k, x: r.x1, y: r.y1 }
          : t.k === 'build'
            ? {
                k: 'build',
                type: t.type,
                x: cx(view.pinned >= 0 ? b : anchor(t.type as BType, b)),
                y: cy(view.pinned >= 0 ? b : anchor(t.type as BType, b)),
                buy: true,
                ...(S.deal && !isGod() ? { [S.deal]: true } : {}),
              }
            : t.k === 'zone'
              ? { ...t, ...r, buy: true, ...(climbs(ZONES[t.zone]) && { floors: S.edit.floors }) }
              : { ...t, ...r }) as Command,
  );
}
