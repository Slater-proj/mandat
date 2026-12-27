/**
 * What the open ground offers to whoever is shot at: dry-stone walls, log piles, sandbags, concrete barriers. Each cell
 * has its own from the map alone, so that the soldier who crouches behind one on a screen and the server that reckons
 * what a bullet is worth look at the same wall. Lengths in cells.
 */
import { cx, cy, idx, inMap } from './constants.ts';

export type ParapetKind = 'bags' | 'stone' | 'jersey' | 'logs' | 'rock' | 'crates' | 'bales';
export interface ParapetShape {
  /** Half length, half thickness, height. */
  long: number;
  wide: number;
  tall: number;
}
/** From metres to cells: fourteen to a cell, as for people and houses. */
const size = (long: number, wide: number, tall: number): ParapetShape => ({
  long: long / 14,
  wide: wide / 14,
  tall: tall / 14,
});
export const PARAPETS: Record<ParapetKind, ParapetShape> = {
  bags: size(1.4, 0.32, 1.08),
  stone: size(2.6, 0.24, 0.94),
  jersey: size(1.55, 0.3, 0.92),
  logs: size(1.9, 0.62, 1.25),
  rock: size(0.85, 0.62, 1.25),
  crates: size(0.85, 0.45, 1),
  bales: size(1.3, 0.62, 1.2),
};
export interface Parapet extends ParapetShape {
  kind: ParapetKind;
  /** Cell it belongs to: one at most in each. */
  i: number;
  x: number;
  y: number;
  /** Direction its thin side faces. */
  a: number;
}
/** What has to be known about the map: the same layers on both sides of the network. */
export interface Ground {
  at: ArrayLike<number>;
  road: ArrayLike<number>;
  rail: ArrayLike<number>;
  wall: ArrayLike<number>;
  tree: ArrayLike<number>;
  owner: ArrayLike<number>;
  wet: (i: number) => boolean;
}
/** A number from 0 to 1 that belongs to a cell. */
const lot = (i: number, k: number) => {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const NEXT = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const,
  TOWN: ParapetKind[] = ['jersey', 'bags', 'crates', 'jersey', 'bags'],
  FIELDS: ParapetKind[] = ['stone', 'stone', 'bales', 'logs', 'bags'],
  WILD: ParapetKind[] = ['rock', 'rock', 'logs', 'stone'];
export function workAt(g: Ground, i: number): Parapet | null {
  if (g.at[i] || g.road[i] || g.rail[i] || g.wall[i] || g.tree[i] > 2 || g.wet(i)) return null;
  const x = cx(i),
    y = cy(i);
  let built = false;
  for (const [a, b] of NEXT) {
    if (!inMap(x + a, y + b)) return null;
    const j = idx(x + a, y + b);
    if (g.at[j] || g.road[j] || g.wall[j]) built = true;
  }
  const owned = g.owner[i] > 0,
    l = built ? TOWN : owned ? FIELDS : WILD;
  if (lot(i, 0) > (built ? 0.3 : owned ? 0.2 : 0.13)) return null;
  const kind = l[Math.floor(lot(i, 1) * l.length)],
    quarter = Math.floor(lot(i, 2) * 4) * (Math.PI / 4),
    s = PARAPETS[kind];
  return {
    kind,
    i,
    // Never across the edge of the cell: the next one may be a street.
    x: x + 0.5 + (lot(i, 3) - 0.5) * 0.36,
    y: y + 0.5 + (lot(i, 4) - 0.5) * 0.36,
    a: quarter + (lot(i, 5) - 0.5) * 0.3,
    long: s.long * (0.85 + lot(i, 6) * 0.3),
    wide: s.wide,
    tall: s.tall * (0.94 + lot(i, 7) * 0.12),
  };
}
/** The works around a point, nearest cells only. */
export function worksNear(g: Ground, x: number, y: number, r = 1): Parapet[] {
  const l: Parapet[] = [],
    X = Math.floor(x),
    Y = Math.floor(y);
  for (let b = -r; b <= r; b++)
    for (let a = -r; a <= r; a++) {
      const w = inMap(X + a, Y + b) ? workAt(g, idx(X + a, Y + b)) : null;
      if (w) l.push(w);
    }
  return l;
}
/** Distance from a point to the outline of a work, 0 inside. */
export function gapTo(w: Pick<Parapet, 'x' | 'y' | 'a' | 'long' | 'wide'>, x: number, y: number) {
  const s = Math.sin(w.a),
    c = Math.cos(w.a),
    dx = x - w.x,
    dy = y - w.y;
  return Math.hypot(Math.max(0, Math.abs(dx * c - dy * s) - w.long), Math.max(0, Math.abs(dx * s + dy * c) - w.wide));
}
/** Close enough to hide behind it: an arm's length. */
export const HUG = 1.1 / 14;
export const hidden = (g: Ground, x: number, y: number) => worksNear(g, x, y).some((w) => gapTo(w, x, y) < HUG);
