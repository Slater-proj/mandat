/**
 * Drawings of buildings made on the other cores of the computer. A port or a stadium takes a quarter of a second, a town of
 * thirty years more than a thousand drawings: the picture goes on meanwhile.
 */
import type * as T from 'three';
import { type Parcel, unpack } from './parcelled.ts';

/** What is needed of a `Worker`. */
export interface Hand {
  onmessage: ((e: MessageEvent<{ k: string; o?: Parcel; e?: string }>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  postMessage(k: string): void;
  terminate(): void;
}
/** Never all the cores: one draws the picture, one runs the rest of the computer. */
const crew = () => Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2));
/** Drawings asked in advance to each hand: the picture only hears of what is done between two frames, long ones then. */
const AHEAD = 8;

export class Workshop {
  private hands: { w: Hand; busy: Set<string> }[] = [];
  private queue: string[] = [];
  private made = new Map<string, T.BufferGeometry>();
  /** Drawings no hand could make. */
  private left = new Set<string>();
  private closed = false;
  constructor(
    private hire: () => Hand = () =>
      new Worker(new URL('./maker.ts', import.meta.url), { type: 'module' }) as unknown as Hand,
    private most = crew,
  ) {}
  /** Starts on these drawings. What was asked before and never collected is forgotten. */
  order(l: readonly string[]) {
    for (const g of this.made.values()) g.dispose();
    this.made.clear();
    this.left.clear();
    this.queue = [...l];
    try {
      while (!this.closed && this.hands.length < Math.min(this.most(), l.length)) this.employ();
    } catch {
      // No background threads here: the picture does everything itself, as before.
      this.close();
    }
    this.share();
  }
  /** The drawing, once made; `null` when nobody can make it; `undefined` as long as it is under way. */
  collect(k: string): T.BufferGeometry | null | undefined {
    const g = this.made.get(k);
    if (g) {
      this.made.delete(k);
      return g;
    }
    return this.closed || this.left.has(k) ? null : undefined;
  }
  close() {
    this.closed = true;
    for (const { w } of this.hands) w.terminate();
    this.hands = [];
  }
  private employ() {
    const w = this.hire(),
      h = { w, busy: new Set<string>() };
    w.onmessage = ({ data: { k, o, e } }) => {
      if (!h.busy.delete(k)) return;
      if (o) this.made.set(k, unpack(o));
      else {
        if (e) console.warn(k, e);
        this.left.add(k);
      }
      this.share();
    };
    // It never started, or ran out of memory: whatever it held is drawn here.
    w.onerror = () => this.close();
    this.hands.push(h);
  }
  /** Once the town stands, one hand is enough for the buildings to come: each of them holds a copy of the whole library. */
  private rest() {
    for (const h of this.hands.slice(1)) if (!h.busy.size) h.w.terminate();
    this.hands = this.hands.filter((h, i) => !i || h.busy.size > 0);
  }
  private share() {
    for (let turn = 0; turn < AHEAD; turn++)
      for (const h of this.hands) {
        if (h.busy.size > turn) continue;
        const k = this.queue.shift();
        if (k === undefined) return this.rest();
        h.busy.add(k);
        h.w.postMessage(k);
      }
  }
}
