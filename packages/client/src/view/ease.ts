/**
 * Keeps the picture smooth without spoiling it for nothing. Frames are watched a second or two at a time; only a computer
 * that stays slow gives something up, sharpness first, the look of the game last, and it gets it back once all is well.
 * Loading, a tab left in the background or an avalanche of work say nothing about the graphics card: they do not count.
 */
export type Step = 'sharp' | 'look' | 'flat' | 'lean' | 'soft';
/** What may be given up, in order. `ratio`: pixels of the screen per pixel of the page. `look`: 0 when the player chose. */
export const giveUp = (ratio: number, look: number, shadows: boolean): Step[] => [
  ...Array<Step>(Math.max(0, Math.ceil((ratio - 1) * 2 - 1e-6))).fill('sharp'),
  ...Array<Step>(look).fill('look'),
  ...(shadows ? (['flat'] as Step[]) : []),
  'lean',
  'soft',
  'soft',
];
const SLOW = 24,
  GOOD = 44,
  /** The town is being built, its files are on their way. */
  OPENING = 12e3,
  SETTLE = 3500,
  EXCUSE = 9e3,
  /** Slow periods in a row before anything changes, and patience before trying the finer picture again, in ms. */
  ROW = 3,
  PATIENCE = 25e3;

export class Ease {
  /** Things given up so far. */
  depth = 0;
  fps = 60;
  private last = 0;
  private from = 0;
  private n = 0;
  private sum = 0;
  private top = 0;
  private slow = 0;
  private good = 0;
  private patience = PATIENCE;
  private work = 0;
  /** One more frame at `ms`. `busy`: something heavy is being prepared. Returns the change to make: 1 gives up, -1 takes back. */
  frame(ms: number, busy: boolean, most: number): -1 | 0 | 1 {
    if (!this.from) this.from = ms + OPENING;
    const d = this.last ? ms - this.last : 0;
    this.last = ms;
    if (ms < this.from) return 0;
    // A job is an excuse for a while; a computer that never finishes one is slow.
    this.work = busy ? this.work + d : 0;
    if (busy && this.work < EXCUSE) {
      this.clear();
      return 0;
    }
    this.n++;
    this.sum += d;
    this.top = Math.max(this.top, d);
    if (this.sum < 1500 || this.n < 5) return 0;
    // The longest frame is left out: it is a hiccup, or the time spent in another tab.
    const f = ((this.n - 1) * 1000) / Math.max(1, this.sum - this.top),
      time = this.sum - this.top;
    this.clear();
    this.fps = f;
    this.slow = f < SLOW ? this.slow + 1 : 0;
    this.good = f > GOOD ? this.good + time : 0;
    if (this.slow >= ROW && this.depth < most) {
      // It did not hold: the next attempt waits longer.
      this.patience = Math.min(600e3, this.patience * 2);
      return this.change(1, ms);
    }
    if (this.depth && this.good > this.patience) return this.change(-1, ms);
    return 0;
  }
  private change(by: 1 | -1, ms: number) {
    this.depth += by;
    this.slow = this.good = 0;
    this.pause(ms, SETTLE);
    return by;
  }
  private clear() {
    this.n = this.sum = this.top = 0;
  }
  pause(ms: number, time: number) {
    this.clear();
    this.from = Math.max(this.from, ms + time);
  }
  /** The player chose something else: everything is offered again. */
  reset() {
    this.depth = this.slow = this.good = 0;
    this.patience = PATIENCE;
    if (this.last) this.pause(this.last, SETTLE);
  }
}
