/**
 * Earthworks as pure arithmetic: which heights a stroke of a terrain tool leaves behind. The server digs them, the browser
 * shows them beforehand, and since both ask here, what one sees is what one gets.
 */
import { CELLS, cx, cy, idx, inMap, MAP, MAX_H, WATER } from './constants.ts';
import { type Brush, EARTH } from './edit.ts';

export interface Stroke {
  mode: Brush;
  x: number;
  y: number;
  size: number;
  force: number;
  to?: number;
  /** Other end of a slope, opposite corner of a platform. */
  x2?: number;
  y2?: number;
}
/** Steepest slope left by each strength, in steps of height per cell: gentle, natural, cliff. */
const TALUS = [0, 1, 2, 4];
/** How far earth may slide beyond the brush. */
const SLIDE = 14;
/** Largest platform, in cells, and longest slope. */
export const MAX_PAD = 1600,
  MAX_RAMP = 80;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const dome = (d: number) => (d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d));

/** Is this slope or this platform too big for one site? Or ''. */
export function oversize(s: Stroke): string {
  if (s.x2 === undefined || s.y2 === undefined) return '';
  const [dx, dy] = [Math.abs(s.x2 - s.x), Math.abs(s.y2 - s.y)];
  if (s.mode === 'pad' && (dx + 1) * (dy + 1) > MAX_PAD) return 'Plate-forme trop grande';
  return s.mode === 'ramp' && Math.hypot(dx, dy) > MAX_RAMP ? 'Pente trop longue : faites-la en deux fois' : '';
}
/**
 * New height of every cell one touch of a tool changes. `can`: may this cell be dug at all? Loose earth never stands
 * steeper than its angle of repose: hills spread by themselves.
 */
export function sculpt(height: ArrayLike<number>, can: (i: number) => boolean, s: Stroke): Map<number, number> {
  const at = idx(s.x, s.y),
    r = s.size,
    next = new Map<number, number>(),
    H = (i: number) => next.get(i) ?? height[i],
    set = (i: number, h: number) => {
      const v = clamp(Math.round(h), 0, MAX_H);
      if (can(i) && v !== H(i)) next.set(i, v);
    },
    mid = height[at],
    [X, Y] = [s.x2 ?? s.x, s.y2 ?? s.y];
  if (oversize(s)) return next;
  if (s.mode === 'pad') {
    const to = s.to ?? mid,
      core = new Set<number>();
    for (let y = Math.min(s.y, Y); y <= Math.max(s.y, Y); y++)
      for (let x = Math.min(s.x, X); x <= Math.max(s.x, X); x++) core.add(idx(x, y));
    for (const i of core) set(i, to);
    slide(height, next, H, set, TALUS[s.force], core, (x, y) =>
      Math.hypot(
        Math.max(Math.min(s.x, X) - x, 0, x - Math.max(s.x, X)),
        Math.max(Math.min(s.y, Y) - y, 0, y - Math.max(s.y, Y)),
      ),
    );
    return next;
  }
  if (s.mode === 'ramp') {
    const [dx, dy] = [X - s.x, Y - s.y],
      L = dx * dx + dy * dy,
      end = height[idx(X, Y)],
      core = new Set<number>();
    if (!L) return next;
    for (let y = Math.min(s.y, Y) - r; y <= Math.max(s.y, Y) + r; y++)
      for (let x = Math.min(s.x, X) - r; x <= Math.max(s.x, X) + r; x++) {
        const t = ((x - s.x) * dx + (y - s.y) * dy) / L;
        if (!inMap(x, y) || t < 0 || t > 1 || Math.abs((x - s.x) * dy - (y - s.y) * dx) / Math.sqrt(L) > r - 0.4)
          continue;
        core.add(idx(x, y));
        set(idx(x, y), mid + (end - mid) * t);
      }
    slide(height, next, H, set, TALUS[s.force], core, (x, y) => {
      const t = clamp(((x - s.x) * dx + (y - s.y) * dy) / L, 0, 1);
      return Math.hypot(x - s.x - dx * t, y - s.y - dy * t) - r;
    });
    return next;
  }
  const disc: [number, number][] = [];
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (inMap(s.x + x, s.y + y) && Math.hypot(x, y) <= r - 0.4)
        disc.push([idx(s.x + x, s.y + y), Math.hypot(x, y) / r]);
  // Two waves around the centre are enough for a natural outline: nothing dug by hand is a perfect circle.
  const [p1, p2] = [(s.x * 7 + s.y * 13) % 6.28, (s.x * 3 + s.y * 5) % 6.28],
    wavy = (i: number, d: number) => {
      const a = Math.atan2(cy(i) - s.y, cx(i) - s.x);
      return d * (1 + 0.16 * Math.sin(a * 3 + p1) + 0.1 * Math.sin(a * 5 + p2));
    };
  switch (s.mode) {
    case 'raise':
    case 'lower': {
      // The centre leads by one step per touch, the rest of the brush follows in a dome.
      const way = s.mode === 'raise' ? 1 : -1,
        lead = mid + way * s.force;
      for (const [i, d] of disc) {
        const h = lead - way * Math.min(TALUS[s.force], 2) * r * 0.45 * d * d;
        if ((h - height[i]) * way > 0) set(i, h);
      }
      break;
    }
    case 'level': {
      const to = s.to ?? mid;
      for (const [i] of disc) set(i, height[i] + clamp(to - height[i], -s.force, s.force));
      break;
    }
    case 'smooth':
      for (const [i] of disc) {
        let t = 0,
          n = 0;
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++)
            if (inMap(cx(i) + x, cy(i) + y)) {
              t += height[idx(cx(i) + x, cy(i) + y)];
              n++;
            }
        set(i, t / n);
      }
      break;
    case 'hill':
      for (const [i, d] of disc) set(i, height[i] + dome(wavy(i, d)) * (1 + r * 0.32 * s.force));
      break;
    case 'mountain': {
      const top = 3 + r * 0.75 * s.force;
      for (const [i, d] of disc) {
        // Ridges run down from the summit, ravines between them.
        const a = Math.atan2(cy(i) - s.y, cx(i) - s.x),
          ridge = 0.78 + 0.22 * Math.cos(a * 4 + p1 + d * 2.5) + 0.09 * Math.cos(a * 9 + p2);
        set(i, height[i] + (1 - Math.min(1, wavy(i, d))) ** 1.15 * top * (d < 0.12 ? 1 : ridge));
      }
      break;
    }
    case 'lake':
      for (const [i, d] of disc) {
        const e = wavy(i, d);
        if (e < 0.98) set(i, Math.min(height[i], WATER - 1 - Math.floor((1 - e) * s.force)));
      }
      break;
  }
  if (s.mode !== 'level' && s.mode !== 'smooth')
    slide(
      height,
      next,
      H,
      set,
      s.mode === 'mountain' ? 5 : TALUS[s.force],
      null,
      (x, y) => Math.hypot(x - s.x, y - s.y) - r,
    );
  return next;
}
/**
 * Earth slides until no neighbour differs by more than the slope allowed: up or down, whichever moved. `core`: cells
 * whose height was asked for, and which stay where they are. `far`: distance from the works.
 */
function slide(
  height: ArrayLike<number>,
  next: Map<number, number>,
  H: (i: number) => number,
  set: (i: number, h: number) => void,
  talus: number,
  core: ReadonlySet<number> | null,
  far: (x: number, y: number) => number,
) {
  let edge = [...next.keys()];
  for (let round = 0; round < SLIDE && edge.length; round++) {
    const moved = new Set<number>();
    for (const i of edge)
      for (const d of [1, -1, MAP, -MAP]) {
        const j = i + d;
        if (j < 0 || j >= CELLS || Math.abs(cx(j) - cx(i)) > 1 || core?.has(j)) continue;
        if (far(cx(j), cy(j)) > SLIDE) continue;
        const gap = H(i) - H(j),
          rose = H(i) > height[i];
        // Only the side that was worked on moves its neighbours: a hand-made hill must not drag down natural cliffs.
        if (rose && gap > talus) set(j, H(i) - talus);
        else if (!rose && -gap > talus) set(j, H(i) + talus);
        else continue;
        if (next.has(j)) moved.add(j);
      }
    edge = [...moved];
  }
}
/** Earth to dig and to bring for these heights, in steps. */
export function balance(height: ArrayLike<number>, want: ReadonlyMap<number, number>) {
  let down = 0,
    up = 0;
  for (const [i, h] of want) {
    if (h > height[i]) up += h - height[i];
    else down += height[i] - h;
  }
  return { up, down };
}
/** Digging pays for the machines and fills the spoil heap of the town; filling draws on it before buying earth. */
export function earthBill(soil: number, up: number, down: number) {
  const reuse = Math.min(up, soil + down);
  return { cost: down * EARTH.dig + reuse * EARTH.reuse + (up - reuse) * EARTH.fill, soil: soil + down - reuse };
}
/** What one step of height on one cell weighs in lorries: 14 m by 14 m, as high as a storey. */
export const STEP_M3 = 940;
