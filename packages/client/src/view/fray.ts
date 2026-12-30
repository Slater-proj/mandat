/**
 * A riot seen from the street: barricades made of whatever was within reach, burnt cars, stones and bottles in the air,
 * gas, and the water cannon behind a line of shields. The server tells where the two sides stand, what burns and who is
 * there (see riot.ts); how each of them moves between two messages is decided here.
 */
import type { MarchDTO } from '@mandat/shared';
import * as T from 'three';
import { S } from '../state.ts';
import { crew } from './crew.ts';
import type { Deed } from './crowd.ts';
import { hash } from './gaits.ts';
import type { Streets } from './parade.ts';

const PAINTS = ['#b9bfc3', '#a8322b', '#2f4f80', '#e4e6e6', '#3b4046'];

/** Cells between the crowd and the shields; width of the street people can use. */
const GAP = 1.55,
  HALF = 0.4;
/** Seconds a stone flies, and the length of one thrower's round: run up, aim, throw, fall back. */
const FLIES = 1.15;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Crowd and police of one riot, at this image. */
export function fray(st: Streets, m: MarchDTO, near: (x: number, z: number) => boolean, rush: number) {
  const v = st.v,
    T0 = st.t,
    front = m.f ?? 0,
    tip = st.on(m.way, front, 0);
  st.heads.set(m.i, tip);
  if (!near(tip.x, tip.z)) return;
  const l = m.w.filter((id) => !S.trips.has(id)),
    // People keep clear of their own heaps.
    clear = (s: number) => {
      for (const [b] of m.bars) if (Math.abs(b - s) < 0.2) return b - 0.21;
      return s;
    },
    // Whoever passes a heap walks round it, along the houses.
    round = (s: number, side: number) => {
      let k = 0;
      for (const [b] of m.bars) k = Math.max(k, 1 - Math.max(0, Math.abs(b - s) - 0.12) / 0.2);
      return k > 0 ? side + ((side < 0 ? -0.5 : 0.5) - side) * ease(Math.min(1, k)) : side;
    },
    faced = m.p > 0;
  l.forEach((id, i) => {
    const h = (k: number) => hash(id * k + 0.7),
      row = Math.floor(i / 7),
      period = 4.6 + h(3.1) * 3.4,
      beat = ((T0 + h(5.3) * period) % period) / period,
      throws = faced && i < 26 && rush < 0.05,
      side0 = (((i % 7) - 3) / 3) * HALF + (h(1.9) - 0.5) * 0.1,
      home = clear(front - 0.12 - row * 0.2 + (h(2.3) - 0.5) * 0.16);
    let s = home,
      act: Deed | undefined,
      turn = (h(6.1) - 0.5) * 0.9;
    if (rush > 0.05) {
      s = home - rush * (1 + h(7.7) * 0.7) * Math.max(0.15, 1 - row / 14);
      turn = Math.PI;
      act = 'run';
    } else if (throws) {
      // Out to the edge of the heap, one throw, and back among the others.
      const ahead = Math.min(front + 0.37, ...m.bars.map(([b]) => (b > home ? b : 1e9))),
        edge = Math.max(home + 0.04, ahead - 0.21 + h(8.3) * 0.04),
        out = beat < 0.24 ? ease(beat / 0.24) : beat < 0.52 ? 1 : beat < 0.76 ? 1 - ease((beat - 0.52) / 0.24) : 0;
      s = home + (edge - home) * out;
      act = beat < 0.24 ? 'run' : beat < 0.4 ? 'aim' : beat < 0.52 ? 'hurl' : beat < 0.76 ? 'run' : 'boo';
      turn = beat >= 0.52 && beat < 0.76 ? Math.PI : 0;
      const t = ((beat - 0.42) * period) / FLIES;
      if (t > 0 && t < 1.6) shot(st, m, id, edge, side0, t);
    } else act = h(4.4 + Math.floor(T0 / 6)) < 0.45 ? 'boo' : h(9.1) < 0.4 ? 'cheer' : 'idle';
    const p = st.on(m.way, s, throws ? side0 : round(s, side0));
    v.walker(id, p.x, v.yRoad(p.x, p.z) - 0.012, p.z, p.a + turn, act);
  });
  for (const [b, hp, lit] of m.bars) {
    const p = st.on(m.way, b, 0),
      y = v.yRoad(p.x, p.z),
      k = 0.62 + (hp / 100) * 0.38;
    st.put('pile', p.x, y - (1 - k) * 0.03, p.z, p.a + (Math.floor(b * 7) % 2 ? Math.PI : 0), 1, k, 1);
    if (lit)
      for (let i = 0; i < 9; i++) {
        const q = st.on(m.way, b + (hash(i + b) - 0.5) * 0.07, (i - 4) * 0.075 + (hash(i * 3.3 + b) - 0.5) * 0.05);
        // Many low flames and one or two tall ones, taller than a man where the tyres are.
        st.fires.push([q.x, y + 0.045, q.z, (0.13 + hash(i * 5.1 + b) ** 3 * 0.26) * k]);
      }
  }
  if (faced) shields(st, m, front, rush);
  crew(st, m, front + (faced ? GAP : 0.6), true);
}
/** A stone or a bottle on its way to the shields, then on the ground. */
function shot(st: Streets, m: MarchDTO, id: number, from: number, side: number, t: number) {
  const round = Math.floor(st.t / 7) + id,
    fire = hash(round * 1.7) < 0.16,
    a = st.on(m.way, from + 0.04, side),
    b = st.on(m.way, (m.f ?? 0) + GAP - 0.1 + hash(round) * 0.2, side * 0.7 + (hash(round * 2.3) - 0.5) * 0.3),
    f = Math.min(1, t),
    x = a.x + (b.x - a.x) * f,
    z = a.z + (b.z - a.z) * f,
    y = st.v.yRoad(x, z) + 0.004 + (1 - f) * 0.13 + Math.sin(Math.PI * f) * 0.34;
  if (t < 1) st.put(fire ? 'bottle' : 'stone', x, y, z, id, 1, 1, 1, t * 14);
  else if (fire) for (let i = 0; i < 3; i++) st.fires.push([b.x + (i - 1) * 0.045, y, b.z, 0.3 * (1.6 - t) + 0.12]);
  else st.put('stone', b.x, st.v.yRoad(b.x, b.z) + 0.004, b.z, id);
}
/** Three ranks of shields across the street, those who fire gas behind them, then the water cannon. */
function shields(st: Streets, m: MarchDTO, front: number, rush: number) {
  const v = st.v,
    wide = 10,
    line = front + GAP - rush * 1.25,
    ranks = Math.min(3, Math.ceil(m.p / wide)),
    truck = m.p >= 12,
    // The whole line turns as one: every rank is placed from the middle of the first.
    c = st.on(m.way, line, 0),
    [sin, cos] = [Math.sin(c.a), Math.cos(c.a)];
  for (let i = 0; i < Math.min(m.p, 60); i++) {
    const rank = Math.floor(i / wide),
      held = rank < ranks,
      mates = Math.min(wide, m.p - rank * wide),
      // The reserve waits on the pavements, on both sides of the lorry.
      side = held ? ((i % wide) - (mates - 1) / 2) * 0.079 : (i % 2 ? 1 : -1) * (0.31 + ((i >> 1) % 2) * 0.09),
      back = held ? rank * 0.13 : 0.55 + Math.floor((i - ranks * wide) / 4) * 0.14,
      p = held
        ? { x: c.x + sin * back + cos * side, z: c.z + cos * back - sin * side, a: c.a }
        : st.on(m.way, line + back, side),
      y = v.yRoad(p.x, p.z),
      a = p.a + Math.PI;
    v.hand(8e6 + m.i * 80 + i, 'swat', p.x, y, p.z, a, rush > 0.05 ? 'run' : held ? 'guard' : 'idle');
    if (held && rank < 2) st.put('shield', p.x + Math.sin(a) * 0.036, y + 0.02, p.z + Math.cos(a) * 0.036, a);
  }
  if (!truck) return;
  const p = st.on(m.way, line + 0.85, 0),
    a = p.a + Math.PI;
  st.put('cannon', p.x, v.yRoad(p.x, p.z), p.z, a);
  const jet = st.last('water');
  if (jet === undefined || jet > 7) return;
  // The water leaves the nozzle in a tight stream, bends, and breaks up on the crowd.
  const sweep = Math.sin(st.t * 0.9) * 0.24,
    power = Math.min(1, jet * 1.5) * Math.min(1, (7 - jet) * 1.2);
  for (let i = 0; i < 110; i++) {
    const g = (i / 110 + st.t * 1.4) % 1,
      s = line + 0.72 - g * (GAP + 0.95) * power,
      q = st.on(m.way, s, sweep * g + (hash(i * 2.7) - 0.5) * 0.09 * g * g);
    st.puffs.push([
      q.x,
      v.yRoad(q.x, q.z) + 0.187 + Math.sin(g * 2.6) * 0.1 - g * g * 0.2,
      q.z,
      0.009 + g * g * 0.07,
      0.12 + g * g * 0.62,
    ]);
  }
}
/** A car set on fire at the edge of the street: flames for a while, then a black shell. */
export function torched(st: Streets, o: { x: number; z: number; d: number }, age: number, stays: number) {
  const v = st.v,
    side = hash(o.x * 3.1 + o.z) < 0.5 ? 1 : -1,
    x = o.x + Math.cos(o.d) * 0.29 * side,
    z = o.z - Math.sin(o.d) * 0.29 * side,
    y = v.yRoad(x, z),
    burnt = Math.min(1, age / 28),
    c = new T.Color(PAINTS[Math.floor(hash(o.z * 7.7) * PAINTS.length)]).lerp(new T.Color('#2a2421'), burnt);
  // Tyres gone, the shell sits lower.
  st.put('wreck', x, y - burnt * 0.009, z, o.d + (side < 0 ? Math.PI : 0), 1, 1, 1, 0, `#${c.getHexString()}`);
  const heat = Math.min(1, age / 4) * Math.min(1, Math.max(0, (stays * 0.45 - age) / 14));
  if (heat < 0.04) return;
  for (const [u, w, k] of [
    [0.09, 0, 0.5],
    [0, 0.02, 0.75],
    [-0.08, -0.015, 0.55],
  ])
    st.fires.push([
      x + Math.sin(o.d) * u + Math.cos(o.d) * w,
      y + 0.05,
      z + Math.cos(o.d) * u - Math.sin(o.d) * w,
      heat * k * (0.9 + hash(u) * 0.3),
    ]);
}
/** What is left of a car after a bomb, or after the water has gone: where the server says, for as long as it says. */
export function shell(
  st: Streets,
  h: { x: number; y: number; a: number; k: 'burnt' | 'swept'; s: number },
  tick: number,
) {
  const y = st.v.yRoad(h.x, h.y),
    paint = new T.Color(PAINTS[Math.floor(hash(h.y * 7.7 + h.x) * PAINTS.length)]),
    swept = h.k === 'swept';
  // Soot, or mud up to the windows.
  paint.lerp(new T.Color(swept ? '#8a7658' : '#2a2421'), swept ? 0.55 : 0.94);
  const lean = swept ? (hash(h.x * 5.1) - 0.5) * 0.3 : 0;
  st.put('wreck', h.x, y - (swept ? 0.004 : 0.009), h.y, h.a, 1, 1, 1, lean, `#${paint.getHexString()}`);
  // It burns for an hour or two.
  const heat = swept ? 0 : Math.max(0, 1 - (tick - h.s) / 10);
  if (heat < 0.06) return;
  for (const [u, k] of [
    [0.09, 0.5],
    [0, 0.8],
    [-0.08, 0.55],
  ])
    st.fires.push([h.x + Math.sin(h.a) * u, y + 0.05, h.y + Math.cos(h.a) * u, heat * k * (0.9 + hash(u + h.x) * 0.3)]);
}
/** Gas: three canisters rolling, each with a cloud that grows, leans with the wind and thins out. */
export function gassed(st: Streets, o: { x: number; z: number; d: number; at: number }, age: number) {
  const v = st.v,
    wx = Math.cos(S.weather.dir) * S.weather.wind,
    wz = Math.sin(S.weather.dir) * S.weather.wind;
  for (let i = 0; i < 3; i++) {
    const back = 0.25 + hash(o.at + i * 3.7) * 0.9,
      side = (hash(o.at * 1.3 + i) - 0.5) * 0.55,
      X = o.x - Math.sin(o.d) * back + Math.cos(o.d) * side,
      Z = o.z - Math.cos(o.d) * back - Math.sin(o.d) * side,
      f = Math.min(1, age / 1.1);
    const x = o.x + Math.sin(o.d) * GAP * (1 - f) + (X - o.x) * f,
      z = o.z + Math.cos(o.d) * GAP * (1 - f) + (Z - o.z) * f,
      y = v.yRoad(x, z) + 0.004;
    st.put('can', x, y + Math.sin(Math.PI * f) * 0.42, z, age * (f < 1 ? 11 : 0) + i);
    if (f < 1) {
      st.puffs.push([x, y + Math.sin(Math.PI * f) * 0.42, z, 0.03, 0.3]);
      continue;
    }
    for (let j = 0; j < 7; j++) {
      const g = (age * 0.11 + j / 7 + i * 0.05) % 1,
        fade = Math.max(0, 1 - age / 15);
      if (fade * (1 - g) < 0.05) continue;
      st.puffs.push([
        X + wx * g * 0.9 + (hash(j + i * 9) - 0.5) * 0.3 * g,
        y + 0.02 + g * 0.17,
        Z + wz * g * 0.9 + (hash(j * 5 + i) - 0.5) * 0.3 * g,
        0.05 + g * 0.3,
        Math.max(g, 1 - fade),
      ]);
    }
  }
}
