/**
 * The film of a town: from its first house to today in half a minute, drawn as a model on a table. The years, the
 * inhabitants and what the chronicles remember go by with it; one can stop, or pull the thread of time by hand.
 */
import { BUILDINGS, type BuildingDTO, type CityDTO, idx, inMap, isMarvel, MAP, WATER } from '@mandat/shared';
import { Pause, Play, RotateCcw, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { notify, S, send } from '../state.ts';
import { dateOf, dayNow, nf, plural } from './bits.tsx';
import { type Film, film, type Lot, pave, risen } from './chronology.ts';

/** Seconds of the film, by the size of the town. */
const lasts = (n: number) => Math.min(34, 14 + Math.sqrt(n) * 0.5);
type Faces = readonly [top: string, left: string, right: string];
const shade = (h: number, s: number, l: number): Faces => [
    `hsl(${h} ${s}% ${l}%)`,
    `hsl(${h} ${s}% ${l * 0.82}%)`,
    `hsl(${h} ${s}% ${l * 0.62}%)`,
  ],
  /** Several paints of the same family: no two neighbours look stamped. */
  paints = (h: number, s: number, l: number) => [-5, 0, 4, 8].map((d) => shade(h + d, s, l + d * 0.7)),
  LOOK: Record<string, Faces[]> = {
    // Tiled roofs for the houses; the blocks and the towers are rendered in the colours of stone.
    res: [...paints(14, 44, 56), ...paints(28, 38, 62)],
    flats: [...paints(34, 34, 78), ...paints(24, 26, 70), ...paints(48, 16, 82)],
    com: paints(205, 40, 62),
    off: paints(212, 30, 70),
    ind: paints(32, 26, 52),
    energy: paints(46, 34, 58),
    health: paints(150, 24, 74),
    edu: paints(44, 56, 68),
    order: paints(222, 30, 66),
    defense: paints(84, 16, 48),
    industry: paints(26, 30, 50),
    marvel: paints(44, 78, 62),
    other: paints(220, 10, 84),
  },
  LAWN = 'hsl(104 34% 47%)';
const looksOf = (b: BuildingDTO) =>
    isMarvel(b.type)
      ? LOOK.marvel
      : b.type === 'res' && b.lv > 1
        ? LOOK.flats
        : (LOOK[b.type] ?? LOOK[BUILDINGS[b.type].cat] ?? LOOK.other),
  GREEN = new Set(['park', 'garden', 'farm', 'pitch', 'cemetery', 'reserve', 'square']),
  /** Storeys, as the town shows them. */
  tallOf = (b: BuildingDTO) => (GREEN.has(b.type) ? 0 : isMarvel(b.type) ? 9 : Math.max(1, b.f || b.lv * 2));

interface Scene {
  play: Film;
  roads: Map<number, number>;
  lots: BuildingDTO[];
  box: readonly [x0: number, y0: number, x1: number, y1: number];
}
function stage(c: CityDTO, born: Map<number, number>): Scene | null {
  const lots = [...S.buildings.values()]
    .filter((b) => b.city === c.id && born.has(b.id))
    .sort((a, b) => a.x + a.y + a.n - (b.x + b.y + b.n));
  if (!lots.length) return null;
  const play = film(
      lots.map((b): Lot => ({ id: b.id, born: born.get(b.id)!, x: b.x + b.n / 2, y: b.y + b.n / 2 })),
      [c.x, c.y],
      dayNow(),
    ),
    roads = new Set<number>(),
    first = new Map<number, number>();
  let [x0, y0, x1, y1] = [MAP, MAP, 0, 0];
  for (const b of lots) {
    x0 = Math.min(x0, b.x - 3);
    y0 = Math.min(y0, b.y - 3);
    x1 = Math.max(x1, b.x + b.n + 3);
    y1 = Math.max(y1, b.y + b.n + 3);
    const p = play.at.get(b.id)!;
    for (let x = b.x - 1; x <= b.x + b.n; x++)
      for (let y = b.y - 1; y <= b.y + b.n; y++)
        if (inMap(x, y) && S.road[idx(x, y)]) first.set(idx(x, y), Math.min(first.get(idx(x, y)) ?? 1, p));
  }
  [x0, y0, x1, y1] = [Math.max(0, x0), Math.max(0, y0), Math.min(MAP, x1), Math.min(MAP, y1)];
  const start: number[] = [];
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = idx(x, y);
      if (!S.road[i] || S.owner[i] !== c.id + 1) continue;
      roads.add(i);
      if (Math.abs(x - c.x) + Math.abs(y - c.y) < 5) start.push(i);
    }
  return {
    play,
    roads: pave(roads, start, (i) => first.get(i) ?? Infinity, idx(0, 1) - idx(0, 0)),
    lots,
    box: [x0, y0, x1, y1],
  };
}
/** Draws the model. The land never changes: it is painted once, aside. */
class Table {
  private land = document.createElement('canvas');
  private u = 1;
  private ox = 0;
  private oy = 0;
  constructor(
    private g: CanvasRenderingContext2D,
    private s: Scene,
    private w: number,
    private h: number,
  ) {
    const [x0, y0, x1, y1] = s.box,
      [W, D] = [x1 - x0, y1 - y0];
    // Half the width of a cell on screen, so that the whole town fits with room for its towers.
    this.u = Math.min(w / (W + D), (h * 0.86) / ((W + D) * 0.5));
    this.ox = w / 2 - ((W - D) / 2) * this.u;
    this.oy = h * 0.55 - ((W + D) / 4) * this.u;
    this.land.width = w;
    this.land.height = h;
    this.ground(this.land.getContext('2d')!);
  }
  private at(x: number, y: number, z = 0): [number, number] {
    const [x0, y0] = this.s.box;
    return [this.ox + (x - x0 - (y - y0)) * this.u, this.oy + (x - x0 + (y - y0)) * this.u * 0.5 - z * this.u];
  }
  private face(g: CanvasRenderingContext2D, c: string, l: [number, number][]) {
    g.fillStyle = c;
    g.beginPath();
    for (const [x, y] of l) g.lineTo(x, y);
    g.fill();
  }
  /** One flat cell. A hair wider than it is: no line of light between two of them. */
  private tile(g: CanvasRenderingContext2D, x: number, y: number, n: number, c: string, e = 0.02) {
    this.face(g, c, [
      this.at(x - e, y - e),
      this.at(x + n + e, y - e),
      this.at(x + n + e, y + n + e),
      this.at(x - e, y + n + e),
    ]);
  }
  private ground(g: CanvasRenderingContext2D) {
    const [x0, y0, x1, y1] = this.s.box;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = idx(x, y),
          high = S.h[i],
          wet = high < WATER,
          lit = (inMap(x + 1, y) ? high - S.h[idx(x + 1, y)] : 0) * 1.6;
        this.tile(
          g,
          x,
          y,
          1,
          wet
            ? `hsl(203 44% ${Math.max(38, 58 - (WATER - high) * 4)}%)`
            : `hsl(${92 - Math.min(30, high * 0.8)} ${Math.max(14, 34 - high * 0.4)}% ${Math.max(36, Math.min(70, 58 + lit + high * 0.2))}%)`,
        );
      }
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = idx(x, y);
        if (!S.tree[i] || S.at[i] || S.road[i]) continue;
        const [a, b] = this.at(x + 0.5, y + 0.5, 0.2);
        g.fillStyle = `hsl(${112 + (i % 5) * 4} 32% ${30 + (i % 3) * 4}%)`;
        g.beginPath();
        g.arc(a, b, this.u * 0.42, 0, 7);
        g.fill();
      }
  }
  draw(p: number) {
    const { g } = this;
    g.clearRect(0, 0, this.w, this.h);
    g.drawImage(this.land, 0, 0);
    for (const [i, at] of this.s.roads) if (at <= p) this.tile(g, i % MAP, Math.floor(i / MAP), 1, '#5b6068');
    for (const b of this.s.lots) {
      const at = this.s.play.at.get(b.id)!;
      if (at > p) continue;
      const tall = tallOf(b);
      if (!tall) {
        this.tile(g, b.x, b.y, b.n, LAWN, -0.04);
        continue;
      }
      const looks = looksOf(b),
        [top, left, right] = looks[b.id % looks.length],
        fresh = p - at < 0.015,
        // A storey is three metres and a cell fourteen: the towers keep their true shape.
        z = tall * 0.23 * risen(p, at, tall),
        // A large plot is mostly a yard: its building stands in the middle of it.
        e = b.n > 1 && !isMarvel(b.type) ? b.n * 0.2 : b.type === 'res' && b.lv === 1 ? 0.2 : 0.08,
        [X, Y, U, V] = [b.x + e, b.y + e, b.x + b.n - e, b.y + b.n - e];
      if (b.n > 1) this.tile(g, b.x, b.y, b.n, BUILDINGS[b.type].cat === 'energy' ? '#b9b4a6' : '#c9ccc4', -0.05);
      // Its shadow, towards the north-east as in the town.
      const q = Math.min(2.2, z * 0.7);
      g.globalAlpha = 0.2;
      this.face(g, '#0e1a38', [
        this.at(X, Y),
        this.at(X + q, Y - q),
        this.at(U + q, Y - q),
        this.at(U + q, V - q),
        this.at(U, V),
      ]);
      g.globalAlpha = 1;
      this.face(g, left, [this.at(X, V), this.at(U, V), this.at(U, V, z), this.at(X, V, z)]);
      this.face(g, right, [this.at(U, Y), this.at(U, V), this.at(U, V, z), this.at(U, Y, z)]);
      this.face(g, fresh ? '#fff3c4' : top, [this.at(X, Y, z), this.at(U, Y, z), this.at(U, V, z), this.at(X, V, z)]);
    }
  }
}
/** What was written about a day: the last line of the chronicles before it. */
const told = (c: CityDTO, day: number) => {
  const l = [
    ...(c.tales ?? []),
    ...(c.annals ?? []).filter((a) => a.note).map((a): [number, string] => [yearDay(a.y), a.note]),
  ].sort((a, b) => a[0] - b[0]);
  return l.filter(([d]) => d <= day).at(-1)?.[1] ?? '';
};
const FIRST = +dateOf(0),
  yearDay = (y: number) => (y - FIRST + 1) * 24;
function peopled(c: CityDTO, day: number) {
  const h = c.history;
  if (!h?.t.length) return 0;
  let i = h.t.findIndex((d) => d > day);
  if (i < 0) i = h.t.length;
  return i ? h.pop[i - 1] : 0;
}
/** Puts the film of a town on, or takes it off below zero. */
export function watch(city: number) {
  S.film = city;
  notify();
}
/** On screen while a town is chosen. */
export function Growth() {
  const c = S.cities[S.film];
  if (!c) return null;
  return <Show key={c.id} c={c} close={() => watch(-1)} />;
}
function Show({ c, close }: { c: CityDTO; close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    table = useRef<Table | null>(null),
    [scene, setScene] = useState<Scene | null>(null),
    [p, setP] = useState(0),
    [on, setOn] = useState(true),
    head = useRef(0),
    lots = S.growth?.city === c.id ? S.growth.lots : null;
  useEffect(() => send({ t: 'growth', city: c.id }), [c.id]);
  useEffect(() => {
    if (!lots) return;
    const born = new Map<number, number>();
    for (let i = 0; i < lots.length; i += 2) born.set(lots[i], lots[i + 1]);
    setScene(stage(c, born));
  }, [lots]);
  useEffect(() => {
    const el = canvas.current,
      g = el?.getContext('2d');
    if (!el || !g || !scene) return;
    const k = Math.min(2, devicePixelRatio || 1);
    el.width = Math.round(el.clientWidth * k);
    el.height = Math.round(el.clientHeight * k);
    table.current = new Table(g, scene, el.width, el.height);
    table.current.draw(head.current);
  }, [scene]);
  useEffect(() => {
    if (!on || !scene) return;
    let was = performance.now(),
      id = 0;
    const step = (now: number) => {
      head.current = Math.min(1, head.current + (now - was) / 1000 / lasts(scene.lots.length));
      was = now;
      table.current?.draw(head.current);
      setP(head.current);
      if (head.current >= 1) setOn(false);
      else id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [on, scene]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.code === 'Escape' && close();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const day = scene ? scene.play.dayAt(p) : 0,
    pop = p >= 1 ? c.pop : peopled(c, day),
    seen = scene ? scene.lots.filter((b) => scene.play.at.get(b.id)! <= p).length : 0,
    again = () => {
      if (p >= 1) head.current = 0;
      setOn(!on);
    };
  return (
    <div class="veil">
      <div class="modal growth" role="dialog" aria-label={`${c.name}, de la première maison à aujourd’hui`}>
        <header>
          <h2>{c.name}</h2>
          <b class="year">{scene ? dateOf(Math.floor(day)) : ''}</b>
          <button type="button" class="x" aria-label="Fermer" onClick={close}>
            <X size={20} />
          </button>
        </header>
        <div class="table">
          <canvas ref={canvas} />
          {!scene && <p class="muted">{lots ? 'Cette ville n’a encore rien bâti.' : 'On déplie la maquette…'}</p>}
          <p class="told" key={scene ? told(c, day) : ''}>
            {scene ? told(c, day) : ''}
          </p>
        </div>
        <footer>
          <button type="button" class="x" aria-label={on ? 'Arrêter' : p >= 1 ? 'Revoir' : 'Lire'} onClick={again}>
            {on ? <Pause size={20} /> : p >= 1 ? <RotateCcw size={20} /> : <Play size={20} />}
          </button>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(p * 1000)}
            aria-label="Date"
            onInput={(e) => {
              head.current = +e.currentTarget.value / 1000;
              setP(head.current);
              setOn(false);
              table.current?.draw(head.current);
            }}
          />
          <small>
            {pop > 0 && `${plural(pop, 'habitant')}, `}
            {nf(seen)} {seen > 1 ? 'bâtiments' : 'bâtiment'}
          </small>
        </footer>
      </div>
    </div>
  );
}
