/**
 * « Tester ma machine » : the camera flies over the busiest town, first close, then from higher and higher, in one or
 * several qualities of picture. What matters is not the average but the slow pictures: those are the ones one feels.
 */
export type Look = 0 | 1 | 2;
export interface Run {
  look: Look;
  shadows: boolean;
  /** Length of each picture in milliseconds, for each height of flight. */
  shots: number[][];
  /** Share of that time spent preparing the picture, before the graphics card draws it. */
  cpu: number;
}
export interface Verdict {
  look: Look;
  shadows: boolean;
  /** Pictures per second of each quality tried. */
  tried: { look: Look; shadows: boolean; fps: number; low: number }[];
  /** What holds the picture back in the quality above the chosen one, or in the lightest one. */
  why: string;
  advice: string;
}
export const HEIGHTS = [
  { zoom: 9, name: 'de près' },
  { zoom: 26, name: 'à hauteur de quartier' },
  { zoom: 80, name: 'de haut' },
] as const;
export const LOOKS = ['Faible', 'Moyen', 'Ultra'] as const;
/** Smooth enough to choose a quality for good: most pictures, and nearly all the slow ones too. */
const GOOD = 40,
  FAIR = 24;

const sorted = (l: number[]) => [...l].sort((a, b) => a - b);
/** Usual pace, and pace of the slowest pictures in twenty. */
export function pace(l: number[]): { fps: number; low: number } {
  if (!l.length) return { fps: 0, low: 0 };
  const s = sorted(l),
    at = (k: number) => 1000 / Math.max(1, s[Math.min(s.length - 1, Math.floor(s.length * k))]);
  return { fps: at(0.5), low: at(0.95) };
}
/** The hardest height decides: a game that crawls when one looks closely is a game that crawls. */
function worst(r: Run) {
  const l = r.shots.map(pace);
  let k = 0;
  l.forEach((p, i) => {
    if (p.fps < l[k].fps) k = i;
  });
  return { ...l[k], k };
}
export const smooth = (r: Run) => {
  const p = worst(r);
  return p.fps >= GOOD && p.low >= FAIR;
};
/** What to try next, or null once the answer is known. */
export function next(runs: Run[]): { look: Look; shadows: boolean } | null {
  if (!runs.length) return { look: 1, shadows: true };
  const last = runs[runs.length - 1],
    tried = (look: Look, shadows: boolean) => runs.some((r) => r.look === look && r.shadows === shadows);
  if (smooth(last)) {
    // One step up, unless that step has already failed.
    const up = (last.look + 1) as Look;
    return last.look < 2 && !tried(up, true) ? { look: up, shadows: true } : null;
  }
  if (last.look === 2) return null;
  if (last.look === 1) return { look: 0, shadows: true };
  return last.shadows ? { look: 0, shadows: false } : null;
}
/** `card`: false when the browser found no graphics card and the processor draws everything. */
export function verdict(runs: Run[], card = true): Verdict {
  const rank = (r: Run) => r.look * 2 + (r.shadows ? 1 : 0),
    ok = runs.filter(smooth).sort((a, b) => rank(b) - rank(a))[0],
    pick = ok ?? [...runs].sort((a, b) => worst(b).fps - worst(a).fps)[0],
    // The first quality that failed says what is missing.
    fail = runs.filter((r) => !smooth(r)).sort((a, b) => rank(a) - rank(b))[0],
    p = worst(pick),
    tried = runs
      .map((r) => ({ look: r.look, shadows: r.shadows, fps: Math.round(worst(r).fps), low: Math.round(worst(r).low) }))
      .sort((a, b) => a.look - b.look || +a.shadows - +b.shadows);
  let why = 'Rien : même la plus belle image reste fluide.';
  if (fail) {
    const f = worst(fail),
      where = HEIGHTS[f.k].name,
      jerks = f.fps >= GOOD;
    why = !card
      ? 'Le navigateur n’utilise aucune carte graphique : c’est le processeur qui dessine tout.'
      : jerks
        ? `En ${LOOKS[fail.look].toLowerCase()}, l’image est rapide mais saccade par moments, surtout ${where}.`
        : fail.cpu > 0.6
          ? `En ${LOOKS[fail.look].toLowerCase()}, c’est le processeur qui peine, surtout ${where} : fermer d’autres programmes peut aider.`
          : `En ${LOOKS[fail.look].toLowerCase()}, c’est la carte graphique qui limite, surtout ${where}.`;
  }
  const advice =
    p.fps >= GOOD
      ? 'Votre appareil tient bien ce réglage.'
      : p.fps >= FAIR
        ? 'Jouable, sans être parfaitement fluide.'
        : 'Votre appareil est juste. Vérifiez que le navigateur utilise bien la carte graphique (« accélération matérielle »).';
  return { look: pick.look, shadows: pick.shadows, tried, why, advice };
}

/** What the test needs from the picture. */
export interface Stage {
  zoom: number;
  yaw: number;
  yawTo: number;
  target: { x: number; z: number };
  hold: boolean;
  cost: { cpu: number };
}
const SHOT = 2800,
  /** The first moments of a quality are spent building it, not showing it. */
  WARM = 900;

export class Bench {
  private runs: Run[] = [];
  private from = 0;
  private shot = -1;
  private last = 0;
  private busy = 0;
  private spent = 0;
  private home: { zoom: number; yaw: number; x: number; z: number };
  constructor(
    private s: Stage,
    private town: { x: number; z: number },
    private wear: (look: Look, shadows: boolean) => void,
    private tell: (done: number, text: string) => void,
    private end: (v: Verdict | null) => void,
    private card = true,
  ) {
    this.home = { zoom: s.zoom, yaw: s.yawTo, x: s.target.x, z: s.target.z };
    s.hold = true;
    this.begin();
  }
  private begin() {
    const n = next(this.runs);
    if (!n) return this.stop(verdict(this.runs, this.card));
    this.runs.push({ ...n, shots: HEIGHTS.map(() => []), cpu: 0 });
    this.wear(n.look, n.shadows);
    this.shot = 0;
    this.from = 0;
    this.busy = this.spent = 0;
  }
  /** Gives the camera back where it was. */
  stop(v: Verdict | null) {
    Object.assign(this.s, { zoom: this.home.zoom, yawTo: this.home.yaw, hold: false });
    this.s.target.x = this.home.x;
    this.s.target.z = this.home.z;
    this.end(v);
  }
  /** One picture. */
  tick(ms: number) {
    const r = this.runs[this.runs.length - 1],
      H = HEIGHTS[this.shot];
    if (!this.from) this.from = this.last = ms;
    const t = ms - this.from,
      dt = ms - this.last;
    this.last = ms;
    if (t > WARM && dt > 0) {
      r.shots[this.shot].push(dt);
      this.spent += dt;
      this.busy += Math.min(dt, this.s.cost.cpu);
    }
    const k = t / SHOT,
      a = k * 2.2 + this.shot * 2;
    this.s.zoom = H.zoom;
    this.s.target.x = this.town.x + Math.cos(a) * H.zoom * 0.35;
    this.s.target.z = this.town.z + Math.sin(a) * H.zoom * 0.35;
    // Three qualities at most, three heights each.
    this.tell(
      Math.min(0.99, (this.runs.length - 1 + (this.shot + Math.min(1, k)) / HEIGHTS.length) / 3),
      `${LOOKS[r.look]}${r.shadows ? '' : ' sans ombres'}, vue ${H.name}`,
    );
    // A very slow device needs a few pictures at least, not a given time.
    if (t < SHOT || (r.shots[this.shot].length < 4 && t < SHOT * 3)) return;
    this.from = 0;
    if (++this.shot < HEIGHTS.length) return;
    r.cpu = this.spent ? this.busy / this.spent : 0;
    this.begin();
  }
}
