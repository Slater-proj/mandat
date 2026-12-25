/**
 * The report of « Tester ma machine »: what was measured, in figures, and what it means, in plain words. Nothing here
 * touches the screen or the network, and nothing says who plays: the player reads it, copies it if they like, and that is all.
 */
import { LOOKS, type Look, pace, type Verdict } from './bench.ts';

/** What happened on screen during one scene, picture by picture. */
export interface Shot {
  /** From one picture to the next, in milliseconds. */
  ms: number[];
  /** Work of the processor for each picture. */
  cpu: number[];
  /** Work of the graphics card, when the browser tells it. */
  gpu: number[];
  calls: number[];
  tris: number[];
}
export interface Row {
  id: string;
  name: string;
  med: number;
  p95: number;
  worst: number;
  cpu: number;
  gpu: number | null;
  calls: number;
  tris: number;
  frames: number;
}
export interface Device {
  card: string;
  /** False when the processor draws everything. */
  real: boolean;
  /** « Chrome 141, Windows ». */
  browser: string;
  phone: boolean;
  cores: number;
  /** Gigabytes announced by the browser, rounded by it. */
  memory: number | null;
  screen: [number, number];
  ratio: number;
}
export interface Setting {
  look: Look;
  shadows: boolean;
  /** Size of the picture really computed. */
  picture: [number, number];
}
export interface Report {
  device: Device;
  /** The setting the scenes were shown with. */
  setting: Setting;
  tried: Verdict['tried'];
  rows: Row[];
  /** Scenes that could not be shown, and why. */
  missing: string[];
  /** Milliseconds there and back to the server of the game. */
  server: { med: number; worst: number } | null;
  /** Megabytes used by the page, when the browser tells it. */
  heap: number | null;
  /** The setting to choose. */
  advice: { look: Look; shadows: boolean };
  title: string;
  text: string;
  why: string;
  version: string;
}
const sorted = (l: readonly number[]) => [...l].sort((a, b) => a - b),
  rank = (l: readonly number[], k: number) =>
    l.length ? sorted(l)[Math.min(l.length - 1, Math.floor(l.length * k))] : 0;
export const median = (l: readonly number[]) => rank(l, 0.5);
export function row(id: string, name: string, s: Shot): Row {
  return {
    id,
    name,
    med: median(s.ms),
    p95: rank(s.ms, 0.95),
    worst: s.ms.length ? Math.max(...s.ms) : 0,
    cpu: median(s.cpu),
    gpu: s.gpu.length > 2 ? median(s.gpu) : null,
    calls: Math.round(median(s.calls)),
    tris: Math.round(median(s.tris)),
    frames: s.ms.length,
  };
}
/** Pictures per second that count as smooth, then as playable. */
const SMOOTH = 40,
  FAIR = 24;
const fps = (r: Row) => 1000 / Math.max(1, r.med);
/** What holds a slow scene back. A card that says nothing is guessed from the time the processor leaves. */
export const limit = (r: Row): 'cpu' | 'gpu' =>
  r.gpu !== null ? (r.cpu >= r.gpu ? 'cpu' : 'gpu') : r.cpu > r.med * 0.6 ? 'cpu' : 'gpu';
/** Pictures per second of the screen itself: no game goes faster. Null when nothing was fast enough to tell. */
export function refresh(rows: readonly Row[]): number | null {
  const best = Math.min(...rows.map((r) => r.med));
  if (!Number.isFinite(best) || best > 17.6) return null;
  const hz = 1000 / best;
  return [60, 75, 90, 120, 144, 165, 240].reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a));
}
/**
 * The setting to choose. The flight over the town proposed one; scenes that crawl with it ask for one less. An honest
 * answer also says when the machine could do more than what the screen shows.
 */
export function conclude(
  v: Verdict,
  rows: Row[],
  device: Pick<Device, 'real'>,
): Pick<Report, 'advice' | 'title' | 'text' | 'why'> {
  const slow = rows.filter((r) => fps(r) < FAIR || r.p95 > 1000 / 12).sort((a, b) => b.med - a.med),
    rough = rows.filter((r) => fps(r) < SMOOTH).sort((a, b) => b.med - a.med),
    // One scene out of six may be hard: two say that the setting is too high.
    down = slow.length > 1 && (v.look > 0 || v.shadows),
    look = (down && v.look ? v.look - 1 : v.look) as Look,
    shadows = down && !v.look ? false : v.shadows,
    names = (l: Row[]) => l.map((r) => r.name.toLowerCase()).join(', '),
    name = `${LOOKS[look]}${shadows ? '' : ' sans ombres'}`,
    crawl = !!slow.length,
    title = `Réglage conseillé : ${name}`,
    // Time left in a picture for a screen of 60 per second.
    load = rows.length ? Math.max(...rows.map((r) => Math.max(r.cpu, r.gpu ?? 0))) : 0;
  let text: string;
  if (!device.real)
    text =
      'Le navigateur dessine sans carte graphique. Activez « accélération matérielle » dans ses réglages, puis refaites le test : tout ira bien plus vite.';
  else if (down)
    text = `En ${LOOKS[v.look].toLowerCase()}, ${names(slow)} : trop lent. Un cran en dessous sera plus agréable.`;
  else if (crawl) text = `Agréable presque partout. Seule scène difficile : ${names(slow)}.`;
  else if (rough.length) text = `Jouable partout, un peu moins fluide ici : ${names(rough)}.`;
  else if (look === 2 && load && load < 8) text = 'Fluide partout, et votre machine a encore de la marge.';
  else text = 'Fluide dans toutes les scènes.';
  const w = [...rows].sort((a, b) => b.med - a.med)[0],
    hitch = rows.filter((r) => r.worst > 120 && r.worst > r.med * 4).sort((a, b) => b.worst - a.worst)[0];
  let why = v.why;
  if (w && fps(w) < SMOOTH)
    why =
      limit(w) === 'cpu'
        ? `C’est le processeur qui limite (${tenth(w.cpu)} ms par image, scène « ${w.name.toLowerCase()} »).`
        : w.gpu !== null
          ? `C’est la carte graphique qui limite (${tenth(w.gpu)} ms par image, scène « ${w.name.toLowerCase()} »).`
          : `C’est sans doute la carte graphique qui limite, surtout dans la scène « ${w.name.toLowerCase()} ».`;
  if (hitch)
    why += ` Un à-coup de ${Math.round(hitch.worst)} ms a été vu dans la scène « ${hitch.name.toLowerCase()} ».`;
  return { advice: { look, shadows }, title, text, why };
}
export const tenth = (n: number) => (n < 100 ? n.toFixed(1) : String(Math.round(n))).replace('.', ',');
/** Thousands or millions of triangles, in few characters. */
export const thousands = (n: number) =>
  n >= 1e6 ? `${tenth(n / 1e6)} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : String(n);
/** « Chrome 141, Windows »: enough to help, too little to recognise anybody. */
export function browserOf(agent: string): string {
  const [, name, v] =
      /(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS|Chrome)\/(\d+)/.exec(
        // Chrome is named by nearly everybody: whoever says something else first is something else.
        agent.replace(/Chrome\/\d+[\d.]*(?=.*(Edg|OPR|SamsungBrowser)\/)/, ''),
      ) ??
      (/Version\/(\d+).*Safari/.exec(agent)
        ? ['', 'Safari', /Version\/(\d+)/.exec(agent)![1]]
        : ['', 'navigateur inconnu', '']),
    known: Record<string, string> = {
      Edg: 'Edge',
      OPR: 'Opera',
      SamsungBrowser: 'Samsung Internet',
      FxiOS: 'Firefox',
      CriOS: 'Chrome',
    },
    os = /Android/.test(agent)
      ? 'Android'
      : /iPhone|iPad/.test(agent)
        ? 'iOS'
        : /Windows/.test(agent)
          ? 'Windows'
          : /Mac OS/.test(agent)
            ? 'macOS'
            : /CrOS/.test(agent)
              ? 'ChromeOS'
              : /Linux/.test(agent)
                ? 'Linux'
                : 'système inconnu';
  return `${known[name] ?? name}${v ? ` ${v}` : ''}, ${os}`;
}
/** The report as text to paste in a message. No name, no town, no address: only the machine. */
export function written(r: Report): string {
  const d = r.device,
    hz = refresh(r.rows),
    line = (q: Row) =>
      [
        q.name.padEnd(13),
        tenth(q.med).padStart(6),
        tenth(q.p95).padStart(6),
        tenth(q.worst).padStart(6),
        tenth(q.cpu).padStart(6),
        (q.gpu === null ? '-' : tenth(q.gpu)).padStart(6),
        String(q.calls).padStart(6),
        thousands(q.tris).padStart(7),
      ].join(' ');
  return [
    `MANDAT ${r.version}, rapport de performance`,
    `Appareil : ${d.phone ? 'téléphone ou tablette' : 'ordinateur'}, ${d.cores} cœurs${d.memory ? `, ${d.memory} Go annoncés` : ''}`,
    `Carte : ${d.card}`,
    `Navigateur : ${d.browser}`,
    `Écran : ${d.screen.join(' x ')}, ${tenth(d.ratio)} point par pixel${hz ? `, ${hz} Hz` : ''}`,
    `Image calculée : ${r.setting.picture.join(' x ')}`,
    `Réglage mesuré : ${LOOKS[r.setting.look]}, ${r.setting.shadows ? 'avec' : 'sans'} ombres`,
    `Survol : ${r.tried.map((t) => `${LOOKS[t.look]}${t.shadows ? '' : ' sans ombres'} ${t.fps} images/s (au plus lent ${t.low})`).join(' ; ')}`,
    `Serveur : ${r.server ? `${Math.round(r.server.med)} ms (au pire ${Math.round(r.server.worst)})` : 'pas de réponse'}`,
    ...(r.heap ? [`Mémoire de la page : ${Math.round(r.heap)} Mo`] : []),
    '',
    'En ms par image   méd.   95 %   pire   proc.  carte appels triangles',
    ...r.rows.map(line),
    ...(r.missing.length ? [`Non mesuré : ${r.missing.join(' ; ')}`] : []),
    ...(r.rows.some((q) => q.gpu !== null) ? [] : ['Temps de la carte : ce navigateur ne le donne pas.']),
    '',
    `${r.title}. ${r.text} ${r.why}`,
  ].join('\n');
}
/** Pace of a scene in words, for the table. */
export const feel = (r: Row): 'bien' | 'moyen' | 'lent' =>
  fps(r) >= SMOOTH && r.p95 < 60 ? 'bien' : fps(r) >= FAIR ? 'moyen' : 'lent';
export const speed = (r: Row) => Math.round(fps(r));
export { pace };
