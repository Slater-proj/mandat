/** What explosives do to the ground: a bowl, and the earth thrown out of it in a ring. */
import { cx, cy, idx, inMap, MAX_H, WATER } from '@mandat/shared';
import { clamp } from './rng.ts';
import type { World } from './world.ts';

/** Earth stays put under what still stands, and one step around it. */
const held = (w: World, i: number) => {
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      if (!inMap(cx(i) + a, cy(i) + b)) continue;
      const j = idx(cx(i) + a, cy(i) + b);
      if (w.at[j] || w.road[j] || w.rail[j] || w.span[j]) return true;
    }
  return false;
};
/** A shell or a bomb. Holes stay shallow however long the shelling lasts: loose earth slides back. */
export function pit(w: World, x: number, y: number, r: number, force: number) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    R = Math.ceil(r + 1.2),
    depth = clamp(force / 26, 0.5, 3);
  for (let b = -R; b <= R; b++)
    for (let a = -R; a <= R; a++) {
      const d = Math.hypot(a, b);
      if (d > r + 1.2 || !inMap(X + a, Y + b)) continue;
      const i = idx(X + a, Y + b);
      if (w.isWater(i) || w.at[i] || w.road[i] || w.rail[i] || w.span[i]) continue;
      let sum = 0,
        n = 0;
      for (const [e, f] of [
        [3, 0],
        [-3, 0],
        [0, 3],
        [0, -3],
      ])
        if (inMap(X + a + e, Y + b + f)) {
          sum += w.height[idx(X + a + e, Y + b + f)];
          n++;
        }
      const around = sum / Math.max(1, n),
        move = d <= r ? -depth * (1 - (d / (r + 0.4)) ** 2) : depth * 0.3,
        whole = Math.trunc(move) + (w.rng.chance(Math.abs(move % 1)) ? Math.sign(move) : 0),
        to = clamp(
          w.height[i] + whole,
          Math.max(WATER, Math.floor(around) - 3),
          Math.min(MAX_H, Math.ceil(around) + 2),
        );
      if (d <= r) w.zone[i] = 0;
      // Clamping never moves the ground the other way.
      if (Math.sign(to - w.height[i]) === Math.sign(whole)) w.height[i] = to;
      w.touch(i);
    }
}
/** The bomb: a hole hundreds of metres wide with a raised lip. Where it reaches the water table, a dead lake. */
export function abyss(w: World, x: number, y: number, r = 7.5, deep = 8) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    R = Math.ceil(r + 4),
    ring: number[] = [];
  for (let a = 0; a < 6.28; a += 0.3) {
    const [u, v] = [Math.round(X + Math.cos(a) * r), Math.round(Y + Math.sin(a) * r)];
    if (inMap(u, v)) ring.push(w.height[idx(u, v)]);
  }
  const base = ring.reduce((s, h) => s + h, 0) / Math.max(1, ring.length);
  for (let b = -R; b <= R; b++)
    for (let a = -R; a <= R; a++) {
      if (!inMap(X + a, Y + b)) continue;
      const i = idx(X + a, Y + b),
        // Never a perfect circle.
        d = Math.hypot(a, b) * (0.93 + 0.07 * Math.sin(Math.atan2(b, a) * 3 + X)) + w.rng.range(-0.2, 0.2);
      if (d > r + 4) continue;
      if (d < r && w.rail[i]) w.setRail(i, 0);
      if (d < r && w.span[i]) w.setSpan(i, 0);
      if (held(w, i)) continue;
      const now = w.height[i];
      let to = now;
      if (d < r) {
        const t = d / r;
        to = Math.min(now, base + 1.6 - (deep + 1.6) * (1 - t ** 2.2));
      } else if (!w.isWater(i)) to = now + 1.9 * (1 - (d - r) / 4) ** 1.6;
      w.height[i] = clamp(Math.round(to), 0, MAX_H);
      if (d < r + 1) {
        w.tree[i] = 0;
        w.zone[i] = 0;
      }
      w.touch(i);
    }
  w.landVersion++;
  // Maps remember it. A second bomb nearby widens the same wound.
  if (!w.places.some((p) => p.k === 'crater' && Math.hypot(p.x - X, p.y - Y) < r)) {
    const near = w.cities
      .filter((c) => c.founded)
      .sort((p, q) => Math.hypot(p.x - X, p.y - Y) - Math.hypot(q.x - X, q.y - Y))[0];
    w.places.push({
      k: 'crater',
      name: near ? `Cratère de ${near.name}` : 'Le Cratère',
      x: X,
      y: Y,
      r: Math.ceil(r + 4),
    });
  }
}
