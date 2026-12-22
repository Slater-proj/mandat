/** Relie la simulation au temps réel, aux joueurs connectés et au disque. */
import { randomBytes, scrypt as _s, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { WebSocket } from 'ws';
import { ClientMsg, TICKS_PER_DAY, type ReportDTO, type ServerMsg } from '@mandat/shared';
import { CONFIG } from './config.ts';
import { apply, runCandidate, type Result } from './sim/commands.ts';
import { petition } from './sim/actions.ts';
import { createWorld, found, step } from './sim/engine.ts';
import { encodeLayer, type City, type Player, type World } from './sim/world.ts';
import { agentDTO, buildingDTO, buildingInfo, cityDTO, layer, meDTO, people } from './dto.ts';
import * as store from './store.ts';

const scrypt = promisify(_s) as (p: string, s: string, n: number) => Promise<Buffer>;
export const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
interface Client { ws: WebSocket; ip: string; player: Player | null; budget: number; busy: boolean }

export class Game {
  world!: World; clients = new Set<Client>(); speed = 1; paused = false; lastSave = 0; busy = false; stopping = false;
  private due = 0; private lastDay = -1; private lastCities = 0; private fails = new Map<string, { n: number; t: number }>(); perf = 0; private timer?: NodeJS.Timeout;

  async init() {
    const s = await store.load();
    if (s) {
      this.world = s.world; log(`Monde chargé : jour ${this.world.day}, ${this.world.agents.size} habitants`);
      const missed = Math.min(CONFIG.catchupDays, (Date.now() - s.savedAt) / 1000 / CONFIG.idleDaySeconds);
      if (missed > 0.01) await this.skip(missed, 'Rattrapage du temps d’arrêt');
    } else await this.fresh(CONFIG.seed || randomBytes(4).readUInt32LE());
    this.lastSave = Date.now(); this.due = performance.now(); this.loop();
  }
  async fresh(seed: number) { this.world = createWorld(seed); log(`Nouveau monde créé, graine ${seed}`); await store.save(this.world); }
  get active() { return [...this.clients].some((c) => c.player); }
  get msPerTick() { return (this.active ? (CONFIG.daySeconds * 1000) / (this.speed || 1) : CONFIG.idleDaySeconds * 1000) / TICKS_PER_DAY; }
  private present = (c: City) => [...this.clients].some((k) => k.player && k.player.id === c.player);

  /** Avance rapide par tranches, sans bloquer les connexions. */
  async skip(days: number, why = 'Avance rapide') {
    if (this.busy) throw new Error('Une avance rapide est déjà en cours');
    this.busy = true; let n = Math.round(days * TICKS_PER_DAY); log(`${why} : ${days.toFixed(1)} jours de jeu`);
    try { while (n > 0) { const t = performance.now(); while (n > 0 && performance.now() - t < 40) { step(this.world, { present: this.present }); n--; } this.flushIdle(); await new Promise((r) => setImmediate(r)); } } finally { this.busy = false; this.due = performance.now(); }
    this.resync();
  }
  private flushIdle() { const w = this.world; w.newTrips = []; w.dirtyCells.clear(); w.dirtyBuildings.clear(); w.removed = []; w.freshNews = []; }

  private loop = () => {
    if (this.stopping) return;
    const now = performance.now(), ms = this.msPerTick; let k = 0;
    if (this.busy || this.paused || (this.active && this.speed === 0)) this.due = now + ms;
    while (now >= this.due && k < 6) { const t = performance.now(); step(this.world, { present: this.present }); this.perf = this.perf * 0.98 + (performance.now() - t) * 0.02; this.due += ms; k++; this.broadcastTick(); }
    if (now - this.due > 2000) this.due = now; // machine trop lente : on ne s'acharne pas
    if (this.active && (this.world.day !== this.lastDay || now - this.lastCities > 2000)) this.broadcastCities();
    if (Date.now() - this.lastSave > CONFIG.autosaveMin * 60000) { this.lastSave = Date.now(); store.save(this.world).catch((e) => log('Échec de sauvegarde', e)); }
    for (const c of this.clients) c.budget = Math.min(60, c.budget + 1.5);
    this.timer = setTimeout(this.loop, Math.max(5, Math.min(50, this.due - performance.now())));
  };
  send(c: Client, m: ServerMsg) { if (c.ws.readyState === 1 && c.ws.bufferedAmount < 8e6) c.ws.send(JSON.stringify(m)); }
  private all(m: ServerMsg) { const s = JSON.stringify(m); for (const c of this.clients) if (c.player && c.ws.readyState === 1 && c.ws.bufferedAmount < 8e6) c.ws.send(s); }
  private broadcastTick() { if (this.active) { this.all({ t: 'tick', tick: this.world.tick, ms: this.paused || !this.speed ? 0 : this.msPerTick, speed: this.speed, trips: this.world.newTrips }); this.world.newTrips = []; this.flushMap(); } else this.flushIdle(); }
  private flushMap() {
    const w = this.world;
    if (w.dirtyCells.size || w.dirtyBuildings.size || w.removed.length) { const cells: number[] = []; for (const i of w.dirtyCells) cells.push(i, w.height[i], w.tree[i], w.road[i], w.zone[i], w.owner[i]); this.all({ t: 'map', cells, up: [...w.dirtyBuildings].map((i) => w.buildings.get(i)!).filter(Boolean).map(buildingDTO), rm: w.removed }); w.dirtyCells.clear(); w.dirtyBuildings.clear(); w.removed = []; }
    if (w.freshNews.length) { this.all({ t: 'news', items: w.freshNews }); w.freshNews = []; }
  }
  broadcastCities() { const w = this.world, hist = w.day !== this.lastDay; this.lastDay = w.day; this.lastCities = performance.now(); for (const c of this.clients) if (c.player) this.sendCities(c, hist); }
  private sendCities(c: Client, hist: boolean) { const w = this.world, p = c.player!; this.send(c, { t: 'cities', cities: w.cities.map((k) => cityDTO(w, k, p, hist)), contracts: w.contracts, me: meDTO(w, p), weather: w.weather }); }
  resync() { for (const c of this.clients) if (c.player) this.welcome(c, null); }
  say(text: string) { this.all({ t: 'say', text }); }

  connect(ws: WebSocket, ip: string) {
    const c: Client = { ws, ip, player: null, budget: 40, busy: false }; this.clients.add(c);
    ws.on('message', (d) => { this.message(c, d.toString()).catch((e) => { log('Message refusé', (e as Error).message); this.send(c, { t: 'error', msg: 'Message invalide' }); }); });
    ws.on('close', () => { this.clients.delete(c); if (c.player && ![...this.clients].some((k) => k.player === c.player)) this.leave(c.player); if (!this.active) { this.speed = 1; this.due = performance.now() + this.msPerTick; } });
    ws.on('error', () => ws.close());
  }
  private snapshot(p: Player) { const c = this.world.cities[p.city]; return c ? { city: c.id, pop: c.pop, money: Math.round(c.money), trust: Math.round(c.trust), crime: Math.round(c.crime), mood: Math.round(c.mood), land: c.land } : null; }
  private leave(p: Player) { p.lastSeen = this.world.tick; p.lastReal = Date.now(); p.snap = this.snapshot(p); log(`${p.name} s’en va, ${p.city >= 0 ? `${this.world.cities[p.city].deputy.name} prend le relais` : 'sans mandat'}`); this.lastSave = Date.now(); store.save(this.world).catch((e) => log('Échec de sauvegarde', e)); }

  private async message(c: Client, raw: string) {
    if (--c.budget < 0) return;
    const r = ClientMsg.safeParse(JSON.parse(raw)); if (!r.success) { this.send(c, { t: 'error', msg: 'Commande invalide' }); return; }
    const m = r.data, w = this.world;
    if (m.t === 'hello') { if (!c.busy && !c.player) { c.busy = true; try { await this.login(c, m); } finally { c.busy = false; } } return; }
    const p = c.player; if (!p) return;
    switch (m.t) {
      case 'cmd': {
        let res: Result;
        if (this.busy) res = { ok: false, msg: 'Le monde avance, un instant…', cost: 0 };
        else if (m.cmd.k === 'candidate') res = runCandidate(w, p, m.cmd.city, m.cmd.promises);
        else if (m.cmd.k === 'action' && m.cmd.id === 'petition') res = petition(w, p, m.cmd.city ?? -1);
        else { const city = m.cmd.k === 'action' ? w.cities.find((q) => q.candidates.some((k) => k.player === p.id)) ?? w.cities[p.city] : w.cities[p.city]; const target = m.cmd.k === 'action' && !['meeting', 'debate', 'buyvotes', 'smear'].includes(m.cmd.id) ? w.cities[p.city] : city; res = target ? apply(w, target, m.cmd, p) : { ok: false, msg: 'Vous n’êtes plus maire : présentez-vous à une élection', cost: 0 }; }
        this.send(c, { t: 'ack', n: m.n, ...res }); this.flushMap(); this.sendCities(c, false); break;
      }
      case 'speed': if (p.city >= 0 || ![...this.clients].some((k) => k.player && k.player.city >= 0)) { this.speed = [0, 1, 2, 4, 8, 16].includes(m.v) ? m.v : 1; this.due = performance.now() + this.msPerTick; this.all({ t: 'tick', tick: w.tick, ms: this.speed ? this.msPerTick : 0, speed: this.speed, trips: [] }); } else this.send(c, { t: 'error', msg: 'Le maire en ligne règle le temps' }); break;
      case 'agent': this.send(c, { t: 'agent', a: agentDTO(w, w.agents.get(m.id)) }); break;
      case 'building': this.send(c, { t: 'building', b: buildingInfo(w, w.buildings.get(m.id)) }); break;
      case 'people': if (w.cities[m.city]) this.send(c, { t: 'people', ...people(w, m.city, m.q) }); break;
      case 'layer': { const l = layer(w, m.id); if (l) this.send(c, { t: 'layer', id: m.id, data: encodeLayer(l) }); break; }
    }
  }
  private async login(c: Client, m: Extract<ClientMsg, { t: 'hello' }>) {
    const f = this.fails.get(c.ip); if (f && f.n >= 8 && Date.now() - f.t < 300000) { this.send(c, { t: 'error', msg: 'Trop d’essais, patientez cinq minutes' }); return; }
    const w = this.world; let p = w.players.find((q) => q.name.toLowerCase() === m.name.toLowerCase());
    if (p) {
      const h = await scrypt(m.pass, p.salt, 32);
      if (!timingSafeEqual(h, Buffer.from(p.hash, 'hex'))) { if (this.fails.size > 5000) this.fails.clear(); this.fails.set(c.ip, { n: (f?.n ?? 0) + 1, t: Date.now() }); this.send(c, { t: 'error', msg: 'Mot de passe incorrect pour ce nom' }); return; }
    } else {
      if (!CONFIG.registration) { this.send(c, { t: 'error', msg: 'Les inscriptions sont fermées sur ce serveur' }); return; }
      if (w.players.length >= 500) { this.send(c, { t: 'error', msg: 'Serveur complet' }); return; }
      const h = await this.hash(m.pass);
      if (w.players.some((q) => q.name.toLowerCase() === m.name.toLowerCase())) { this.send(c, { t: 'error', msg: 'Ce nom vient d’être pris' }); return; }
      p = { id: w.id(), name: m.name, ...h, city: -1, reputation: 50, terms: 0, lastSeen: w.tick, lastReal: Date.now(), snap: null }; w.players.push(p);
      const free = w.cities.find((q) => !q.founded);
      if (free) { free.player = p.id; free.mayorName = p.name; p.city = free.id; p.terms = 1; found(w, free, m.cityName || 'Nouvelle-Aube', p.id); w.say(free.id, 'politique', `${p.name} fonde ${free.name}`, { big: true }); }
      log(`Nouveau joueur : ${p.name}`);
    }
    c.player = p; this.fails.delete(c.ip); this.due = Math.min(this.due, performance.now() + this.msPerTick);
    this.welcome(c, this.report(p)); log(`${p.name} se connecte`);
  }
  async hash(pass: string) { const salt = randomBytes(16).toString('hex'); return { salt, hash: (await scrypt(pass, salt, 32)).toString('hex') }; }
  /** « Pendant votre absence » : avant/après et grands événements. */
  private report(p: Player): ReportDTO | null {
    const w = this.world, days = Math.floor((w.tick - p.lastSeen) / TICKS_PER_DAY); if (!p.snap || days < 1) return null;
    const city = p.snap.city, c = w.cities[city], after = { pop: c.pop, money: Math.round(c.money), trust: Math.round(c.trust), crime: Math.round(c.crime), mood: Math.round(c.mood), land: c.land };
    return { days, realHours: Math.round((Date.now() - p.lastReal) / 360000) / 10, before: p.snap, after, stillMayor: p.city === city, mayor: c.mayorName, news: [...w.news.filter((n) => n.tick > p.lastSeen && n.big && n.city === city).slice(-30).reverse(), ...w.news.filter((n) => n.tick > p.lastSeen && n.big && n.city !== city && n.kind === 'politique').slice(-8).reverse()] };
  }
  private welcome(c: Client, report: ReportDTO | null) {
    const w = this.world, p = w.players.find((q) => q.id === c.player!.id); if (!p) { c.ws.close(); return; } c.player = p;
    this.send(c, { t: 'welcome', me: meDTO(w, p), tick: w.tick, msPerTick: this.speed ? this.msPerTick : 0, speed: this.speed, map: { h: encodeLayer(w.height), tree: encodeLayer(w.tree), road: encodeLayer(w.road), zone: encodeLayer(w.zone), owner: encodeLayer(w.owner) }, buildings: [...w.buildings.values()].map(buildingDTO), trips: [...w.trips.values()], cities: w.cities.map((k) => cityDTO(w, k, p, true)), news: w.news.slice(-80), contracts: w.contracts, weather: w.weather, report });
  }
  async stop() { if (this.stopping) return; this.stopping = true; clearTimeout(this.timer); for (const c of this.clients) if (c.player) { const p = c.player; p.lastSeen = this.world.tick; p.lastReal = Date.now(); p.snap = this.snapshot(p); } const n = await store.save(this.world); log(`Monde sauvegardé (${(n / 1024).toFixed(0)} Ko)`); for (const c of this.clients) c.ws.close(1001, 'Arrêt du serveur'); }
}
