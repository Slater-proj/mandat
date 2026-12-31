/** Mouse, fingers and keyboard on the map. */

import {
  BRUSHES,
  type BType,
  BUILDINGS,
  cx,
  cy,
  extend,
  idx,
  inMap,
  isLorry,
  MAP,
  MAX_BEND,
  MAX_GROUP,
} from '@mandat/shared';
import * as T from 'three';
import {
  closeInfo,
  cmd,
  hoverOn,
  isGod,
  myCity,
  notify,
  openAgent,
  openBuilding,
  openLorry,
  openStreet,
  S,
  select,
  setCommand,
  setTool,
  toast,
} from '../state.ts';
import { confirm, hook, lineTo, stroked, use } from './drafting.ts';
import { GUEST } from './gaits.ts';
import { anchor, plot } from './placing.ts';
import type { View } from './view.ts';
import { BEAT, CLOSE, mobile, REACH, RIM, SEA, TILT } from './yardstick.ts';

export function mould(view: View) {
  const t = S.tool,
    i = view.hover;
  if (t?.k !== 'brush' || i < 0) return;
  cmd({ k: 'brush', ...stroked(view, t.mode, i, i), stroke: view.stroke });
}
/** Brush on the ground: a first touch at once, then a steady rhythm. */
export function grab(view: View, at: number) {
  lay(view);
  view.stroke = Math.floor(Math.random() * 1e9) + 1;
  view.toLevel = S.h[Math.max(0, view.hover)];
  const B = S.tool?.k === 'brush' && BRUSHES[S.tool.mode];
  if (!B || B.line) return;
  mould(view);
  view.due = at + BEAT;
  if (!B.stamp) view.press = setInterval(() => catchUp(view), BEAT);
}
export function catchUp(view: View, now = performance.now()) {
  for (let n = 0; n < 8 && view.due <= now && S.tool?.k === 'brush' && view.hover >= 0; n++, view.due += BEAT)
    mould(view);
  view.due = Math.max(view.due, now - BEAT);
}
export function lay(view: View, at?: number) {
  if (view.press) catchUp(view, at);
  clearInterval(view.press);
  view.press = undefined;
}
export function aim(view: View, x: number, y: number) {
  view.ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), view.cam);
}
export function pick(view: View, x: number, y: number): number {
  aim(view, x, y);
  const { origin: o, direction: d } = view.ray.ray;
  let h = 1.5,
    X = 0,
    Z = 0;
  for (let i = 0; i < 8; i++) {
    const t = (h - o.y) / d.y;
    X = o.x + d.x * t;
    Z = o.z + d.z * t;
    if (X < 0 || Z < 0 || X >= MAP || Z >= MAP) break;
    h = Math.max(SEA, view.yAt(X, Z));
  }
  return inMap(Math.floor(X), Math.floor(Z)) ? idx(Math.floor(X), Math.floor(Z)) : -1;
}
export function pan(view: View, dx: number, dy: number) {
  const k = view.zoom / innerHeight,
    s = Math.sin(view.yaw),
    c = Math.cos(view.yaw),
    // A low eye sees the land squeezed: the same gesture covers more of it.
    up = (dy * k * 1.07) / Math.sin(view.tilt);
  view.target.x = Math.min(MAP, Math.max(0, view.target.x - c * dx * k - s * up));
  view.target.z = Math.min(MAP, Math.max(0, view.target.z + s * dx * k - c * up));
  S.follow = 0;
  view.free = true;
}
export function follow(view: View, sec: number, hand: boolean) {
  const d = view.life.gaze(sec),
    dt = Math.min(1, Math.max(0, sec - view.eyedAt));
  view.eyedAt = sec;
  if (!d) view.free = false;
  // Whoever is building, following somebody or looking from afar is left alone.
  if (d && !hand && !view.free && !S.tool && !S.follow && view.zoom < 70) {
    const [x, y, z] = d.at;
    view.eyed.set(x - view.target.x, y - view.lift, z - view.target.z).multiplyScalar(d.hold);
    view.soar.lerp(view.eyed, 1 - Math.exp(-dt * 11));
  } else view.soar.multiplyScalar(Math.exp(-dt * 3));
  if (view.soar.lengthSq() < 1e-4) view.soar.set(0, 0, 0);
}
// --- command of the army ---
/** Unit drawn closest to a point of the screen, within reach of a finger. `mine`: ours, or theirs. */
export function unitAt(view: View, x: number, y: number, mine: boolean) {
  const me = S.me?.city ?? -1;
  let best = 0,
    bd = mobile ? 34 : 24;
  for (const u of S.units.values()) {
    if ((u.c === me) !== mine) continue;
    const [a, b] = onScreen(view, u.X, u.Y + 0.08, u.Z),
      d = Math.hypot(a - x, b - y);
    if (d < bd) {
      bd = d;
      best = u.i;
    }
  }
  return best;
}
export function onScreen(view: View, x: number, y: number, z: number): [number, number] {
  view.v.set(x, y, z).project(view.cam);
  return [((view.v.x + 1) / 2) * innerWidth, ((1 - view.v.y) / 2) * innerHeight];
}
export function drawBox(view: View) {
  const b = view.box,
    e = view.frameBox;
  if (!e.isConnected) {
    e.className = 'lasso';
    view.el.after(e);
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
export function takeBox(view: View, add: boolean) {
  const b = view.box!,
    me = S.me?.city ?? -1,
    l: number[] = [];
  for (const u of S.units.values()) {
    if (u.c !== me) continue;
    const [x, y] = onScreen(view, u.X, u.Y, u.Z);
    if (x >= Math.min(b.x, b.X) && x <= Math.max(b.x, b.X) && y >= Math.min(b.y, b.Y) && y <= Math.max(b.y, b.Y))
      l.push(u.i);
  }
  select(l.slice(0, MAX_GROUP), add);
}
/** A tap on the field: chooses a unit, or gives the pending order. */
export function tapField(view: View, x: number, y: number, add: boolean, touch: boolean) {
  const own = S.verb ? 0 : unitAt(view, x, y, true);
  if (own) {
    const now = performance.now(),
      u = S.units.get(own)!;
    // Twice on the same unit: all of its kind in sight.
    if (view.lastTap.id === own && now - view.lastTap.t < 420) {
      select(
        [...S.units.values()]
          .filter((o) => {
            if (o.c !== u.c || o.k !== u.k) return false;
            const [a, b] = onScreen(view, o.X, o.Y, o.Z);
            return a > 0 && b > 0 && a < innerWidth && b < innerHeight;
          })
          .map((o) => o.i)
          .slice(0, MAX_GROUP),
      );
    } else if (add && S.sel.has(own)) {
      S.sel.delete(own);
      notify();
    } else select([own], add);
    view.lastTap = { id: own, t: now };
    return;
  }
  if (S.sel.size && (touch || S.verb)) view.orderAt(x, y);
  else if (!add) select([]);
}
/** Keyboard of the commander. Returns true when the key was used. */
export function commandKey(view: View, v: KeyboardEvent, k: string): boolean {
  if (/^[1-9]$/.test(k)) {
    if (v.ctrlKey || v.metaKey) view.groups9.set(k, [...S.sel]);
    else select((view.groups9.get(k) ?? []).filter((i) => S.units.has(i)));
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
export function bodyAt(view: View, x: number, y: number, reach: number): number {
  // People first: the hit area is generous, fingers included.
  let best = 0,
    bd = reach;
  if (view.zoom < 45)
    view.people.each((id, px, py, pz) => {
      // At the waist: that is where one aims, not at the feet.
      view.v.set(px, py + 0.07, pz).project(view.cam);
      const d = Math.hypot(((view.v.x + 1) / 2) * innerWidth - x, ((1 - view.v.y) / 2) * innerHeight - y);
      if (id > 0 && d < bd) {
        bd = d;
        best = id;
      }
    });
  // Somebody on foot under the finger is never lost to the car beside them.
  if (view.zoom < 45 && !best)
    for (let k = 0; k < view.actors.length; k++)
      for (let i = 0; i < view.actors[k].count; i++) {
        if (!view.actorIds[k][i]) continue; // a scheduled bus is nobody in particular
        view.actors[k].getMatrixAt(i, view.m4);
        view.v.setFromMatrixPosition(view.m4).project(view.cam);
        const d = Math.hypot(((view.v.x + 1) / 2) * innerWidth - x, ((1 - view.v.y) / 2) * innerHeight - y);
        if (d < bd) {
          bd = d;
          best = view.actorIds[k][i];
        }
      }
  return best;
}
export function leave(view: View) {
  clearTimeout(view.rest);
  hoverOn(0, 0, 0);
}
export function restAt(view: View, x: number, y: number) {
  clearTimeout(view.rest);
  const idle = () => !S.tool && !S.command && !view.pilot.on && view.zoom < 30;
  if (S.tag && (!idle() || Math.hypot(S.tag.x - x, S.tag.y - y) > 26)) hoverOn(0, 0, 0);
  if (!idle()) return;
  view.rest = window.setTimeout(() => {
    const id = idle() ? bodyAt(view, x, y, 16) : 0;
    hoverOn(id > 0 && id < GUEST && !isLorry(id) ? id : 0, x, y);
  }, 130);
}
export function click(view: View, x: number, y: number) {
  // A soldier of ours: the mayor takes command.
  if (view.zoom < 60) {
    const u = unitAt(view, x, y, true);
    if (u && myCity() && S.units.get(u)) {
      const [a, b] = onScreen(view, S.units.get(u)!.X, S.units.get(u)!.Y, S.units.get(u)!.Z);
      if (Math.hypot(a - x, b - y) < 16) {
        setCommand(true);
        select([u]);
        return;
      }
    }
  }
  const best = bodyAt(view, x, y, mobile ? 38 : 24);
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
  aim(view, x, y);
  let hit = 0,
    hd = 1e9;
  for (const g of view.groups.values())
    if (g.mesh.count)
      for (const h of view.ray.intersectObject(g.mesh, false))
        if (h.distance < hd && h.instanceId !== undefined) {
          hd = h.distance;
          hit = g.ids[g.shown[h.instanceId]];
        }
  for (const K of view.chunks)
    if (K.ids.length)
      for (const h of view.ray.intersectObject(K.mesh, false))
        if (h.distance < hd && h.faceIndex != null) {
          hd = h.distance;
          hit = K.ids[K.from.findIndex((e) => h.faceIndex! < e)];
        }
  const at = hit ? -1 : pick(view, x, y);
  if (hit) openBuilding(hit);
  else if (at >= 0 && S.road[at]) openStreet(at);
  else closeInfo();
}
export function input(view: View) {
  const e = view.el,
    pts = new Map<number, { x: number; y: number }>();
  let moved = 0,
    start = -1,
    head: { x: number; y: number } | null = null,
    panning = false,
    pinch = 0;
  e.addEventListener('contextmenu', (v) => v.preventDefault());
  e.addEventListener('pointerdown', (v) => {
    // A mouse that is locked, or about to be, already belongs to the picture: capturing it as well is an error.
    if (!view.pilot.grabs || v.pointerType !== 'mouse') e.setPointerCapture(v.pointerId);
    if (view.pilot.on) {
      head = { x: v.clientX, y: v.clientY };
      return;
    }
    pts.set(v.pointerId, { x: v.clientX, y: v.clientY });
    moved = 0;
    // The wheel pressed down turns and tilts the view; otherwise the browser would start scrolling by itself.
    view.orbiting = v.button === 1 && pts.size === 1;
    if (view.orbiting) v.preventDefault();
    panning = !S.tool || v.button !== 0 || pts.size > 1;
    view.box =
      S.command && !S.tool && v.button === 0 && pts.size === 1 && (v.pointerType === 'mouse' || S.lasso)
        ? { x: v.clientX, y: v.clientY, X: v.clientX, Y: v.clientY }
        : null;
    drawBox(view);
    (document.activeElement as HTMLElement)?.blur?.();
    if (pts.size > 1) {
      view.drag = null;
      start = -1;
      pinch = 0;
      lay(view);
      view.dirty.over = true;
    } else if (!panning) {
      const raw = pick(view, v.clientX, v.clientY);
      if (S.tool?.k === 'brush' && S.edit.probe) {
        // Reading a height: nothing is dug this time.
        if (raw >= 0) S.edit.to = S.h[raw];
        S.edit.probe = false;
        start = -1;
        view.dirty.over = true;
        notify();
        return;
      }
      if (view.drafting) {
        start = -1;
        if (raw < 0) return;
        const reach = Math.max(1, view.zoom / 60) * (v.pointerType === 'mouse' ? 1 : 1.5),
          p = view.planner,
          wrong = p.press(p.node(raw, reach) >= 0 || p.path.includes(raw) ? raw : hook(view, S.tool, raw), reach);
        if (wrong) toast(wrong, true);
        view.hover = raw;
        view.dirty.over = true;
        notify();
        return;
      }
      start = hook(view, S.tool, raw);
      view.hover = start;
      if (moved < 8 && S.tool?.k === 'build' && view.pinned >= 0) {
        const n = BUILDINGS[S.tool.type as BType].size;
        if (!plot(cx(view.pinned), cy(view.pinned), n).includes(start)) view.pinned = -1;
      }
      if (start >= 0) view.drag = { x: cx(start), y: cy(start) };
      view.trail = start >= 0 ? [start] : [];
      if (S.tool?.k === 'brush' && start >= 0) grab(view, v.timeStamp);
      view.dirty.over = true;
    }
  });
  e.addEventListener('pointermove', (v) => {
    if (view.pilot.on) {
      if (head) view.pilot.turn(v.clientX - head.x, v.clientY - head.y);
      if (head) head = { x: v.clientX, y: v.clientY };
      return;
    }
    const p = pts.get(v.pointerId);
    if (!p) {
      if (v.pointerType === 'mouse') restAt(view, v.clientX, v.clientY);
      if (S.tool) setHover(view, hook(view, S.tool, pick(view, v.clientX, v.clientY)));
      return;
    }
    const dx = v.clientX - p.x,
      dy = v.clientY - p.y;
    p.x = v.clientX;
    p.y = v.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (view.orbiting) {
      if (moved >= 4) orbit(view, dx, dy);
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()],
        d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) view.zoom = Math.min(REACH, Math.max(CLOSE, view.zoom * (pinch / d)));
      pinch = d;
      pan(view, dx / 2, dy / 2);
    } else if (view.box) {
      view.box.X = v.clientX;
      view.box.Y = v.clientY;
      drawBox(view);
    } else if (panning) pan(view, dx, dy);
    else {
      const i = hook(view, S.tool, pick(view, v.clientX, v.clientY));
      if (view.drafting && view.planner.move(i)) notify();
      setHover(view, i);
    }
  });
  const end = (v: PointerEvent) => {
    head = null;
    if (!pts.delete(v.pointerId)) return;
    lay(view, v.timeStamp);
    view.planner.release();
    if (pts.size) {
      panning = true;
      moved = 99;
      return;
    }
    if (view.orbiting) {
      view.orbiting = false;
      // Pressed without moving: back to the usual view.
      if (moved < 4) square(view);
      moved = 99;
      view.box = null;
      return;
    }
    if (v.type === 'pointerup') {
      const t = S.tool;
      if (!panning && t?.k === 'build' && v.pointerType !== 'mouse' && BUILDINGS[t.type as BType].size > 1) {
        // A finger hides what it touches: large works are shown first, then confirmed.
        if (view.hover >= 0) {
          const n = BUILDINGS[t.type as BType].size,
            again = view.pinned >= 0 && moved < 8 && plot(cx(view.pinned), cy(view.pinned), n).includes(view.hover);
          if (again) confirm(view);
          else view.pinned = anchor(t.type as BType, view.hover);
        }
      } else if (!panning && t && view.draws(t) && start >= 0 && view.hover >= 0) {
        // A click starts a line, the next one ends it and starts another; dragging does both at once.
        if (start !== view.hover) lineTo(view, start, view.hover);
        else if (view.chain >= 0 && view.chain !== start) lineTo(view, view.chain, start);
        else if (view.chain === start) view.chain = -1;
        else {
          view.chain = start;
          view.going = [0, 0];
        }
      } else if (!panning && t && start >= 0 && view.hover >= 0) use(view, start, view.hover);
      else if (t && v.button === 2 && moved < 8 && view.chain >= 0) view.chain = -1;
      else if (v.button === 2 && moved < 8 && view.drafting && S.edit.draft.nodes.length) view.dropNode();
      // Right click puts the tool down, as everywhere else. Dragging with it still moves the map.
      else if (t && v.button === 2 && moved < 8) setTool(null);
      else if (S.command && !t) {
        if (view.box && moved >= 8) {
          takeBox(view, v.shiftKey);
          S.lasso = false;
        } else if (moved < 8 && v.button === 2) view.orderAt(v.clientX, v.clientY);
        else if (moved < 8 && v.button === 0)
          tapField(view, v.clientX, v.clientY, v.shiftKey, v.pointerType !== 'mouse');
      } else if (panning && moved < (v.pointerType === 'mouse' ? 8 : 14) && v.button === 0 && !S.tool)
        click(view, v.clientX, v.clientY);
    }
    view.box = null;
    drawBox(view);
    start = -1;
    view.drag = null;
    pinch = 0;
    if (mobile) view.hover = -1;
    view.dirty.over = true;
  };
  e.addEventListener('pointerdown', () => leave(view));
  e.addEventListener('pointerleave', () => leave(view));
  e.addEventListener('pointerup', end);
  e.addEventListener('pointercancel', end);
  e.addEventListener(
    'wheel',
    (v) => {
      v.preventDefault();
      if (view.pilot.on) return;
      // The wheel always zooms. With Shift held down it shapes what the tool in hand is about to do.
      if (v.shiftKey && S.tool) {
        // Browsers turn a shifted wheel sideways.
        const by = (v.deltaY || v.deltaX) < 0 ? 1 : -1;
        if (S.tool.k === 'brush') view.resizeBrush(by);
        else if (view.drafting && S.edit.draft.weave === 'square') {
          S.edit.bend = Math.max(0, Math.min(MAX_BEND, S.edit.bend + by));
          view.dirty.over = true;
          notify();
        } else if (!view.drafting && view.draws(S.tool) && S.edit.shape !== 'free') view.bend(by);
        return;
      }
      view.zoom = Math.min(REACH, Math.max(CLOSE, view.zoom * Math.exp(v.deltaY * 0.0011)));
    },
    { passive: false },
  );
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '');
  addEventListener('keydown', (v) => {
    if (typing() || view.pilot.on) return;
    const k = v.key.toLowerCase();
    if (S.command && !S.tool && commandKey(view, v, k)) {
      v.preventDefault();
      return;
    }
    if (view.drafting && S.edit.draft.nodes.length) {
      // The plan on the table comes first: keys shape it before they touch the town.
      const undo = (v.ctrlKey || v.metaKey) && k === 'z',
        act =
          k === 'enter'
            ? () => view.layDraft()
            : k === 'delete' || k === 'backspace' || undo
              ? () => view.dropNode()
              : k === 'escape'
                ? () => view.forget()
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
    if (view.root >= 0 && view.draws(S.tool)) {
      // Shaping the line in progress: tighter, wider, other side, let go.
      const by = { '+': 1, '=': 1, '-': -1, pageup: 1, pagedown: -1 }[k];
      if (by) view.bend(by);
      else if (k === 'tab' || k === 'f') {
        v.preventDefault();
        view.flip();
      } else if (k === 'escape' && view.chain >= 0) {
        view.chain = -1;
        view.dirty.over = true;
        v.stopImmediatePropagation();
      }
    }
    if (k === 'r') view.rotate(1);
    view.keys.add(k);
  });
  addEventListener('keyup', (v) => view.keys.delete(v.key.toLowerCase()));
  addEventListener('blur', () => view.keys.clear());
  // The edges of the screen push the map, whatever the tool in hand and even in the middle of a line.
  addEventListener('pointermove', (v) => {
    view.rim = v.pointerType === 'mouse' ? { x: v.clientX, y: v.clientY, map: v.target === e } : null;
  });
  document.documentElement.addEventListener('mouseleave', () => {
    view.rim = null;
    leave(view);
  });
}
export function brink(view: View, ms: number) {
  const q = view.rim,
    dt = Math.min(0.1, (ms - view.leantAt) / 1000);
  view.leantAt = ms;
  if (!q || S.opts.edge === false || view.pilot.on || view.box !== null) return;
  // Over a menu only the very last pixels count.
  const w = q.map ? RIM : 2,
    push = (v: number, size: number) => (v < w ? 1 : v >= size - w ? -1 : 0),
    x = push(q.x, innerWidth),
    y = push(q.y, innerHeight);
  if (!x && !y) {
    view.leant = 0;
    return;
  }
  view.leant += dt;
  if (view.leant < 0.18) return;
  const v = 760 * dt * Math.min(1, (view.leant - 0.18) * 2.5) * (x && y ? 0.75 : 1);
  pan(view, x * v, y * v);
  // The ground slides under a mouse that does not move: what the tool shows has to follow.
  if (S.tool) {
    const i = hook(view, S.tool, pick(view, q.x, q.y));
    if (view.drafting && view.planner.move(i)) notify();
    setHover(view, i);
  }
}
/** Turns the view around what is in the middle of the screen, and lowers or raises the eye. */
export function orbit(view: View, dx: number, dy: number) {
  view.yawTo -= dx * 0.0065;
  view.yaw = view.yawTo;
  view.tiltTo = Math.min(1.5, Math.max(0.3, view.tiltTo + dy * 0.005));
}
/** Straight again: the nearest of the four usual views. */
export function square(view: View) {
  const q = Math.PI / 2,
    from = Math.PI / 4;
  view.yawTo = Math.round((view.yawTo - from) / q) * q + from;
  view.tiltTo = TILT;
}
export function setHover(view: View, i: number) {
  if (i !== view.hover) {
    if (view.drag && i >= 0) extend(view.trail, cx(i), cy(i));
    if (view.drag && (cx(i) !== view.drag.x || cy(i) !== view.drag.y)) view.pinned = -1;
    view.hover = i;
    view.dirty.over = true;
  }
}
