/** État reçu du serveur + état d'interface. Le client n'invente jamais de règle de jeu : il affiche et demande. */
import { useEffect, useState } from 'preact/hooks';
import { CELLS, TICKS_PER_DAY, type AgentDTO, type BuildingDTO, type BuildingInfoDTO, type CityDTO, type ClientMsg, type Command, type ContractDTO, type MeDTO, type NewsDTO, type PersonLine, type ReportDTO, type ServerMsg, type TripDTO, type WeatherDTO } from '@mandat/shared';

export type PanelId = 'ville' | 'budget' | 'politique' | 'lois' | 'region' | 'habitants' | 'ombre' | 'journal' | 'reglages';
export type Tool = { k: 'road'; level: 1 | 2 } | { k: 'zone'; zone: number } | { k: 'build'; type: string } | { k: 'bulldoze' } | { k: 'terraform'; mode: 'up' | 'down' | 'flat' } | { k: 'tree' } | { k: 'annex' };
const u8 = () => new Uint8Array(CELLS);
export const S = {
  status: 'offline' as 'offline' | 'login' | 'live', error: '', me: null as MeDTO | null, tick: 0, ms: 0, speed: 1,
  h: u8(), tree: u8(), road: u8(), zone: u8(), owner: u8(), at: new Int32Array(CELLS), buildings: new Map<number, BuildingDTO>(), trips: new Map<number, TripDTO>(),
  cities: [] as CityDTO[], contracts: [] as ContractDTO[], news: [] as NewsDTO[], weather: { kind: 'clair', temp: 15, wind: 0.4 } as WeatherDTO, report: null as ReportDTO | null,
  agent: null as AgentDTO | null, building: null as BuildingInfoDTO | null, people: { list: [] as PersonLine[], total: 0 }, layerId: '', layer: null as Uint8Array | null,
  panel: '' as PanelId | '', tool: null as Tool | null, toasts: [] as { id: number; text: string; bad: boolean }[], follow: 0, viewCity: 0,
  opts: { shadows: true, dayNight: true, ...JSON.parse(localStorage.getItem('mandat.opts') ?? '{}') } as { shadows: boolean; dayNight: boolean },
};
type Hook = 'map' | 'reset' | 'layer' | 'tool' | 'news';
const hooks = new Map<Hook, ((x?: unknown) => void)[]>(), subs = new Set<() => void>();
export const on = (h: Hook, f: (x?: never) => void) => { hooks.set(h, [...(hooks.get(h) ?? []), f as (x?: unknown) => void]); };
const fire = (h: Hook, x?: unknown) => hooks.get(h)?.forEach((f) => f(x));
let queued = false;
export function notify() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; subs.forEach((f) => f()); }); } }
export function useS() { const [, f] = useState(0); useEffect(() => { const g = () => f((n) => n + 1); subs.add(g); return () => { subs.delete(g); }; }, []); return S; }
export const myCity = (): CityDTO | undefined => (S.me && S.me.city >= 0 ? S.cities[S.me.city] : undefined);
export const seenCity = (): CityDTO | undefined => S.cities[S.viewCity] ?? S.cities[0];

let ws: WebSocket | null = null, seq = 1, cred: { name: string; pass: string; cityName?: string } | null = null, retry = 0;
export const send = (m: ClientMsg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
export const cmd = (c: Command) => send({ t: 'cmd', n: seq++, cmd: c });
let tid = 1;
export function toast(text: string, bad = false) { if (!text) return; const id = tid++; S.toasts = [...S.toasts.slice(-3), { id, text, bad }]; notify(); setTimeout(() => { S.toasts = S.toasts.filter((t) => t.id !== id); notify(); }, 4200); }
export function login(name: string, pass: string, cityName?: string) { cred = { name, pass, cityName }; S.error = ''; S.status = 'login'; notify(); open(); }
export function logout() { cred = null; ws?.close(); location.reload(); }
function open() {
  if (ws && ws.readyState <= 1) { if (ws.readyState === 1 && cred) send({ t: 'hello', ...cred }); return; }
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => { retry = 0; if (cred) send({ t: 'hello', ...cred }); };
  ws.onmessage = (e) => receive(JSON.parse(e.data));
  ws.onclose = (e) => { const was = S.status; if (e.code >= 4000) { cred = null; S.error = e.reason; } S.status = 'offline'; if (cred && was !== 'offline') { if (was === 'login' && retry > 2) { S.error = 'Serveur injoignable'; cred = null; } else setTimeout(() => { S.status = 'login'; open(); }, Math.min(8000, 500 * 2 ** retry++)); } notify(); };
}
/** Horloge lissée : le serveur donne le tick, on interpole entre deux. */
let clock = 0, clockAt = 0;
export const now = () => { const t = clock + (S.ms ? Math.min(1.6, (performance.now() - clockAt) / S.ms) : 0); return t; };
const bin = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const sizeOf = (t: string) => (['hall', 'coal', 'solar', 'prison', 'school', 'univ', 'stadium'].includes(t) ? 2 : 1);
function mark(b: BuildingDTO, v: number) { const n = sizeOf(b.type); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) S.at[(b.y + y) * 160 + b.x + x] = v; }
function receive(m: ServerMsg) {
  switch (m.t) {
    case 'welcome':
      S.status = 'live'; S.me = m.me; S.tick = clock = m.tick; clockAt = performance.now(); S.ms = m.msPerTick; S.speed = m.speed;
      S.h = bin(m.map.h); S.tree = bin(m.map.tree); S.road = bin(m.map.road); S.zone = bin(m.map.zone); S.owner = bin(m.map.owner);
      S.buildings = new Map(m.buildings.map((b) => [b.id, b])); S.at.fill(0); for (const b of m.buildings) mark(b, b.id); S.trips = new Map(m.trips.map((t) => [t.i, t]));
      S.cities = m.cities; S.news = m.news; S.contracts = m.contracts; S.weather = m.weather; if (m.report) S.report = m.report; S.viewCity = m.me.city >= 0 ? m.me.city : m.cities.find((c) => c.founded)?.id ?? 0;
      if (cred) sessionStorage.setItem('mandat.name', cred.name); fire('reset'); break;
    case 'tick': S.tick = clock = m.tick; clockAt = performance.now(); S.ms = m.ms; S.speed = m.speed; for (const t of m.trips) S.trips.set(t.i, t); if (m.tick % 24 === 0) for (const [k, t] of S.trips) if (t.s + t.d < m.tick - 1) S.trips.delete(k); if (m.tick % 6 && !m.trips.length) return; if (m.tick % 6) return; break;
    case 'map': { for (let i = 0; i < m.cells.length; i += 6) { const c = m.cells[i]; S.h[c] = m.cells[i + 1]; S.tree[c] = m.cells[i + 2]; S.road[c] = m.cells[i + 3]; S.zone[c] = m.cells[i + 4]; S.owner[c] = m.cells[i + 5]; } for (const id of m.rm) { const b = S.buildings.get(id); if (b) { mark(b, 0); S.buildings.delete(id); } } for (const b of m.up) { S.buildings.set(b.id, b); mark(b, b.id); } fire('map', m); return; }
    case 'cities': S.cities = m.cities.map((c, i) => ({ ...c, history: c.history ?? S.cities[i]?.history })); S.contracts = m.contracts; S.me = m.me; S.weather = m.weather; break;
    case 'news': S.news = [...S.news, ...m.items].slice(-300); fire('news', m.items); break;
    case 'ack': if (!m.ok || m.msg) toast(m.msg, !m.ok); return;
    case 'agent': S.agent = m.a; if (!m.a) { S.follow = 0; toast('Cette personne n’est plus en ville', true); } break;
    case 'building': S.building = m.b; break;
    case 'people': S.people = m; break;
    case 'layer': if (m.id === S.layerId) { S.layer = bin(m.data); fire('layer'); } return;
    case 'say': toast(`Annonce : ${m.text}`); return;
    case 'error': if (S.status === 'login') { S.error = m.msg; S.status = 'offline'; cred = null; ws?.close(); } else toast(m.msg, true); break;
  }
  notify();
}
export function setPanel(p: PanelId | '') { S.panel = S.panel === p ? '' : p; if (S.panel) { S.agent = null; S.building = null; } notify(); }
export function setTool(t: Tool | null) { S.tool = t; if (t) { S.agent = null; S.building = null; S.panel = ''; } fire('tool'); notify(); }
export function setLayer(id: string) { S.layerId = id === S.layerId ? '' : id; S.layer = null; if (S.layerId) send({ t: 'layer', id: S.layerId }); fire('layer'); notify(); }
export function openAgent(id: number) { S.building = null; S.panel = ''; send({ t: 'agent', id }); }
export function openBuilding(id: number) { S.agent = null; S.panel = ''; S.follow = 0; send({ t: 'building', id }); }
export function closeInfo() { S.agent = null; S.building = null; S.follow = 0; notify(); }
export function saveOpts() { localStorage.setItem('mandat.opts', JSON.stringify(S.opts)); fire('tool'); notify(); }
setInterval(() => { if (S.status !== 'live') return; if (S.agent) send({ t: 'agent', id: S.agent.id }); if (S.building) send({ t: 'building', id: S.building.id }); if (S.layerId) send({ t: 'layer', id: S.layerId }); }, 2500);
export { TICKS_PER_DAY };
