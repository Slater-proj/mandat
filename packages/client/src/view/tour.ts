/**
 * Second half of « Tester ma machine »: six scenes of everyday play, a few seconds each, with the setting the flight over
 * the town proposed. The hour, the rain and the battle are only for show: the town itself knows nothing of it.
 */
import { type Row, row, type Shot } from './gauge.ts';

export interface Scene {
  id: 'country' | 'town' | 'night' | 'rain' | 'battle' | 'foot';
  name: string;
  /** Height of the camera, and how far it wanders. */
  zoom: number;
  roam: number;
  hour: number;
  sky: 'clear' | 'rain';
}
export const SCENES: readonly Scene[] = [
  { id: 'country', name: 'Campagne', zoom: 18, roam: 4, hour: 11, sky: 'clear' },
  { id: 'town', name: 'Ville dense', zoom: 8, roam: 3, hour: 11, sky: 'clear' },
  { id: 'night', name: 'Ville, la nuit', zoom: 11, roam: 3, hour: 23, sky: 'clear' },
  { id: 'rain', name: 'Pluie', zoom: 10, roam: 3, hour: 15, sky: 'rain' },
  { id: 'battle', name: 'Bataille', zoom: 10, roam: 1.5, hour: 11, sky: 'clear' },
  { id: 'foot', name: 'À pied', zoom: 0, roam: 0, hour: 11, sky: 'clear' },
];
/** What the tour needs from the game. */
export interface Set {
  /** Sets the scene. A sentence when it cannot be shown. */
  open(s: Scene): string;
  /** Moves the camera, `t` from 0 to 1. */
  move(s: Scene, t: number, ms: number): void;
  close(s: Scene): void;
  /** Something heavy is being prepared: the scene has not begun. */
  busy(): boolean;
  /** Cost of the last picture. */
  cost(): { cpu: number; calls: number; tris: number };
  /** Answers of the graphics card since the last picture. */
  card(): number[];
}
export const LAST = 4600,
  WARM = 900,
  /** A scene that is never ready is measured as it is. */
  PATIENCE = 5000;

export class Tour {
  readonly rows: Row[] = [];
  readonly missing: string[] = [];
  private i = -1;
  private open = false;
  private born = 0;
  private from = 0;
  private last = 0;
  private shot: Shot = { ms: [], cpu: [], gpu: [], calls: [], tris: [] };
  constructor(
    private set: Set,
    private tell: (done: number, text: string) => void,
    private end: () => void,
    private scenes: readonly Scene[] = SCENES,
  ) {}
  /** One picture. */
  tick(ms: number) {
    if (!this.open && !this.next(ms)) return;
    const s = this.scenes[this.i],
      dt = ms - this.last,
      gpu = this.set.card();
    this.last = ms;
    if (!this.from) {
      // The place is being drawn for the first time: it does not count, and is not hidden either.
      const waited = ms - this.born;
      this.set.move(s, 0, ms);
      this.tell(this.i / this.scenes.length, s.name);
      if (waited < WARM || (this.set.busy() && waited < PATIENCE)) return;
      this.from = ms;
      return;
    }
    const t = (ms - this.from) / LAST,
      c = this.set.cost(),
      q = this.shot;
    if (dt > 0) {
      q.ms.push(dt);
      q.cpu.push(c.cpu);
      q.calls.push(c.calls);
      q.tris.push(c.tris);
      q.gpu.push(...gpu);
    }
    this.set.move(s, Math.min(1, t), ms);
    this.tell((this.i + Math.min(1, t)) / this.scenes.length, s.name);
    // A very slow device needs a few pictures at least, not a given time.
    if (t < 1 || (q.ms.length < 5 && t < 3)) return;
    this.rows.push(row(s.id, s.name, q));
    this.set.close(s);
    this.open = false;
  }
  private next(ms: number): boolean {
    while (++this.i < this.scenes.length) {
      const s = this.scenes[this.i],
        no = this.set.open(s);
      if (no) {
        this.missing.push(`${s.name} (${no})`);
        continue;
      }
      this.open = true;
      this.born = this.last = ms;
      this.from = 0;
      this.shot = { ms: [], cpu: [], gpu: [], calls: [], tris: [] };
      return true;
    }
    this.end();
    return false;
  }
  /** Given up half way. */
  stop() {
    if (this.open) this.set.close(this.scenes[this.i]);
    this.open = false;
    this.i = this.scenes.length;
  }
}
/**
 * Shows a value in place of the real one for a while. What the server sends meanwhile is kept, and comes back with
 * `undo`.
 */
export function pretend<O extends object, K extends keyof O>(o: O, k: K, show: (real: O[K]) => O[K]): () => void {
  let real = o[k];
  Object.defineProperty(o, k, {
    get: () => show(real),
    set: (v: O[K]) => {
      real = v;
    },
    configurable: true,
    enumerable: true,
  });
  return () => Object.defineProperty(o, k, { value: real, writable: true, configurable: true, enumerable: true });
}
