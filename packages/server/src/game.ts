/** Connects the simulation to real time, connected players and disk. */

import { scrypt as _s, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Command, SkyDTO } from '@mandat/shared';
import {
  CHILD,
  ClientMsg,
  type Landscape,
  OPTIONS,
  type OptionKey,
  type PlayMode,
  type Power,
  type ReportDTO,
  ROUNDS,
  resize,
  type ServerMsg,
  SIGHTS,
  seated,
  sight,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  YOUNG,
} from '@mandat/shared';
import type { WebSocket } from 'ws';
import { Advisor } from './advisor.ts';
import { demoDTO, ecoDTO, growthOf } from './census.ts';
import { CONFIG } from './config.ts';
import {
  agentDTO,
  buildingDTO,
  buildingInfo,
  cityDTO,
  digsDTO,
  layer,
  meDTO,
  people,
  sagaDTO,
  tagDTO,
  warsDTO,
  weatherDTO,
  wildDTO,
} from './dto.ts';
import { Registry } from './registry.ts';
import { petition } from './sim/actions.ts';
import { resettle, vacant } from './sim/ages.ts';
import { stirring } from './sim/battle.ts';
import { buildersDTO } from './sim/builders.ts';
import { apply, type Result, runCandidate } from './sim/commands.ts';
import { chatReader, speechReader, understand } from './sim/corpus.ts';
import { deed } from './sim/deeds.ts';
import { marketDTO } from './sim/economy.ts';
import { createWorld, step } from './sim/engine.ts';
import { exile } from './sim/exile.ts';
import { moved, vehicles } from './sim/garage.ts';
import { godApply, miracle } from './sim/god.ts';
import { release } from './sim/hands.ts';
import { haulersDTO } from './sim/haulers.ts';
import { houseCmd, newHouse } from './sim/house.ts';
import { leadOf } from './sim/lead.ts';
import { sighted } from './sim/legends.ts';
import { rocks } from './sim/minerals.ts';
import { speak } from './sim/persuade.ts';
import { plunderDTO } from './sim/plunder.ts';
import { begin, questAct } from './sim/quest.ts';
import { clamour } from './sim/riot.ts';
import { roleAct } from './sim/roles.ts';
import { refreshLines } from './sim/transport.ts';
import { round } from './sim/war.ts';
import { looks } from './sim/wardrobe.ts';
import { type City, encodeLayer, type Player, playerV2, playerV3, unitDTO, type World } from './sim/world.ts';
import * as store from './store.ts';
import { talk, tenor } from './talk.ts';
import { twin } from './twin.ts';
import { Tickets } from './web.ts';

/** What people do away from every building: shown although the server keeps them at home. */
const OUTDOORS = new Set<string>(['hunt', 'fish', 'watch']);
const scrypt = promisify(_s) as (p: string, s: string, n: number) => Promise<Buffer>;
const newKey = () => randomBytes(6).toString('hex');
/** Shortest time worth a round of battle in real time, in ms: see `skirmish`. */
const ROUND_MS = 1000;
/** Whoever speeds up again after a warning is left alone for this long, in ms. */
const BRAKE_MS = 60_000;
/** Least time between two messages about the map while the town runs fast, in ms. */
const FLUSH_MS = 250;
/** Ticks in error, one after the other, before the server gives up. */
const FAULTS = 20;
/** Time on the wall of the host, in hours. */
const hourNow = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
};
export const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
interface Client {
  ws: WebSocket;
  ip: string;
  player: Player | null;
  budget: number;
  /** Last news from a unit led in person: they come several times per second, outside the budget. */
  led: number;
  busy: boolean;
  /** Waiting for the adviser. */
  asking?: boolean;
  chat: { id: number; l: { role: 'user' | 'assistant'; content: string }[] };
}

/** Town where someone without a home is received. In an empty region, the place where there will be one. */
const refuge = (w: World) => w.rng.pick(w.cities.filter((q) => q.founded))?.id ?? 0;
export class Game {
  world!: World;
  /** Bans, whitelist, welcome message and journal of administration. */
  house = new Registry();
  /** Administration console, plugged in by index.ts. */
  console?: (line: string) => Promise<string>;
  clients = new Set<Client>();
  speed = 1;
  paused = false;
  lastSave = 0;
  busy = false;
  stopping = false;
  /** Fast-forward for a former mayor until the next campaign. */
  lapse: {
    p: Player;
    city: number;
    from: number;
    sent: number;
    full: number;
    snap: Record<string, number> | null;
  } | null = null;
  /** Council of mayors, by a language model or by the built-in reasoning. */
  advisor = new Advisor(undefined, log);
  private reviewed = -1;
  private due = 0;
  private lastDay = -1;
  private lastCities = 0;
  private fails = new Map<string, { n: number; t: number }>();
  perf = 0;
  private timer?: NodeJS.Timeout;

  async init() {
    // The language model learns its corpus now, not in the middle of someone's debate.
    speechReader();
    chatReader();
    const s = await store.open(log);
    if (s) {
      this.world = s.world;
      this.world.key ||= newKey();
      this.world.title ||= 'Première partie';
      log(`Monde chargé : jour ${this.world.day}, ${this.world.agents.size} habitants`);
      const missed = Math.min(CONFIG.catchupDays, ((Date.now() - s.savedAt) / 86400_000) * this.pace);
      if (missed > 0.01) await this.skip(missed, 'Rattrapage du temps d’arrêt', CONFIG.catchupMin * 60_000);
    } else await this.fresh(CONFIG.seed || randomBytes(4).readUInt32LE());
    this.lastSave = Date.now();
    this.due = performance.now();
    this.loop();
  }
  async fresh(seed: number) {
    this.world = this.create(seed, CONFIG.side);
    await store.save(this.world);
  }
  create(seed: number, side = 160, kind?: Landscape, name = '', virgin = false): World {
    const w = createWorld(seed, side, kind, virgin);
    w.key = newKey();
    w.title = name || `Région ${seed % 1000}`;
    log(`Nouveau monde créé, graine ${seed}, ${side} cases de côté`);
    return w;
  }
  get active() {
    return [...this.clients].some((c) => c.player);
  }
  /** Seconds of the town in one second of the players', at ×1, then when nobody is there. */
  private get pace() {
    const o = this.world.opts;
    return this.active
      ? CONFIG.daySeconds
        ? 86400 / CONFIG.daySeconds
        : o.pace
      : CONFIG.idleDaySeconds
        ? 86400 / CONFIG.idleDaySeconds
        : o.alone || o.pace;
  }
  get msPerTick() {
    return 86400_000 / TICKS_PER_DAY / this.pace / (this.active ? this.speed || 1 : 1);
  }
  /** One tick: the town, its sky, and everything that lives under it. There is only one clock. */
  private advance() {
    this.guard(() => step(this.world, { present: this.present, online: this.online }));
    this.rounds = 0;
  }
  /** Called when the simulation cannot go on: index.ts leaves without saving. */
  fatal: (e: unknown) => void = (e) => {
    throw e;
  };
  /** Errors met without a single good tick between them. */
  private faults = 0;
  /**
   * A mistake in one corner of the town must not stop the whole world: the tick is given up, the next one goes on. The
   * save from before is kept aside, and too many errors in a row end the server rather than spoil it.
   */
  private guard(work: () => void) {
    try {
      work();
      this.faults = 0;
    } catch (e) {
      this.faults++;
      log(`ERREUR dans la simulation, tick ${this.world.tick}`, e);
      if (this.faults > FAULTS) return this.fatal(e);
      if (!this.aside) {
        this.aside = true;
        store
          .keepAside()
          .then((f) => f && log('Sauvegarde gardée avant erreur', f))
          .catch((x) => log('Copie de secours impossible', x));
      }
    }
  }
  private aside = false;
  /** Riots have no rounds of their own: those of the eye alone. */
  private rounds = 0;
  private marched = 0;
  /**
   * A tick is ten minutes of the town and ROUNDS of battle: they are spread over the time it lasts, so that soldiers move
   * instead of jumping, and the tick plays what is left of them. In real time a tick lasts ten minutes of the players' too:
   * a round then stays a second.
   */
  private skirmish(now: number) {
    const w = this.world,
      riot = w.marches.some((m) => m.war),
      war = w.units.size > 0 && stirring(w),
      all = Math.max(1, Math.round(this.msPerTick / ROUND_MS / ROUNDS)) * ROUNDS,
      gap = this.msPerTick / all;
    // Too fast for the eye: the tick does it all at once.
    if (gap < 40 || !(war || riot)) return;
    const due = Math.min(all - 1, Math.floor((1 - (this.due - now) / this.msPerTick) * all));
    if (this.rounds >= due) return;
    this.guard(() => {
      while (this.rounds < due) {
        this.rounds++;
        if (war) round(w);
        if (riot) clamour(w, this.rounds);
      }
    });
    if (this.active && now - this.marched > FLUSH_MS) {
      this.marched = now;
      this.sendUnits();
      this.flushMap();
    }
  }
  /** Real time: ticks the town is behind the clock on the wall of the host. It walks towards it, never back. */
  private get late() {
    if (this.pace !== 1 || (this.active && this.speed !== 1)) return 0;
    const d =
      (Math.floor(hourNow() * TICKS_PER_HOUR) - (this.world.tick % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
    return d < TICKS_PER_DAY - 6 ? d : 0;
  }
  private present = (c: City) =>
    [...this.clients].some(
      (k) =>
        k.player &&
        ((k.player.id === c.player && k.player.mode !== 'watch') ||
          (k.player.mode === 'god' && k.player.home === c.id)),
    );

  private online = (p: Player) => [...this.clients].some((k) => k.player === p);

  /** Share of the fast-forward already lived, for whoever waits at the door. */
  done = 0;
  /** Sliced fast-forward that never blocks connections. */
  /** `most`: real time it may take, in milliseconds. */
  async skip(days: number, why = 'Avance rapide', most = Number.POSITIVE_INFINITY) {
    if (this.busy) throw new Error('Une avance rapide est déjà en cours');
    this.busy = true;
    let n = Math.round(days * TICKS_PER_DAY);
    const all = n,
      from = performance.now();
    log(`${why} : ${days.toFixed(1)} jours de jeu`);
    try {
      while (n > 0) {
        const t = performance.now();
        if (t - from > most) {
          log(`${why} : arrêt après ${Math.round(most / 60_000)} min, ${(n / TICKS_PER_DAY).toFixed(1)} jours laissés`);
          break;
        }
        while (n > 0 && performance.now() - t < 40) {
          this.advance();
          n--;
        }
        this.done = Math.max(1 - n / all, (performance.now() - from) / most);
        this.flushIdle();
        await new Promise((r) => setImmediate(r));
      }
    } finally {
      this.busy = false;
      this.due = performance.now();
    }
    this.resync();
  }
  private flushIdle() {
    this.world.hush();
  }

  private loop = () => {
    if (this.stopping) return;
    if (this.lapse && !this.busy) {
      this.lapseStep();
      this.timer = setTimeout(this.loop, 18);
      return;
    }
    const now = performance.now(),
      ms = this.msPerTick;
    let k = 0;
    // Somebody has just chosen another pace, or has just come back: the next tick does not wait for the end of a slow one.
    if (this.due > now + ms) this.due = now + ms;
    if (this.busy || this.paused || (this.active && this.speed === 0)) this.due = now + ms;
    else if (this.late > 1) this.due = Math.min(this.due, now);
    else if (now < this.due) this.skirmish(now);
    while (now >= this.due && k < 6) {
      const t = performance.now();
      this.advance();
      this.perf = this.perf * 0.98 + (performance.now() - t) * 0.02;
      this.due += ms;
      k++;
      this.broadcastTick();
    }
    if (this.world.day !== this.reviewed && !this.busy) {
      this.reviewed = this.world.day;
      const w = this.world;
      this.advisor
        .review(w, () => this.world === w && !this.stopping)
        .catch((e) => log('Conseil IA', (e as Error).message));
    }
    if (now - this.due > 2000) this.due = now; // Machine too slow: do not insist.
    if (this.active && (this.world.day !== this.lastDay || now - this.lastCities > 2000)) this.broadcastCities();
    if (Date.now() - this.lastSave > CONFIG.autosaveMin * 60000) {
      this.lastSave = Date.now();
      store.save(this.world).catch((e) => log('Échec de sauvegarde', e));
    }
    for (const c of this.clients) c.budget = Math.min(60, c.budget + 1.5);
    this.timer = setTimeout(this.loop, Math.max(5, Math.min(50, this.due - performance.now())));
  };
  send(c: Client, m: ServerMsg) {
    if (c.ws.readyState === 1 && c.ws.bufferedAmount < 8e6) c.ws.send(JSON.stringify(m));
  }
  private all(m: ServerMsg) {
    const s = JSON.stringify(m);
    for (const c of this.clients) if (c.player && c.ws.readyState === 1 && c.ws.bufferedAmount < 8e6) c.ws.send(s);
  }
  private broadcastTick() {
    if (this.active) {
      this.all({
        t: 'tick',
        tick: this.world.tick,
        ms: this.paused || !this.speed ? 0 : this.msPerTick,
        speed: this.speed,
        sky: this.skyNow(),
        trips: this.world.newTrips,
      });
      this.world.newTrips = [];
      const why = this.grave();
      // Each message about the map makes the pages redraw: at ×16 four a second are plenty, changes wait for the next one.
      const now = performance.now();
      if (why || this.msPerTick > FLUSH_MS || now - this.flushed > FLUSH_MS) {
        this.flushed = now;
        this.flushMap();
      }
      this.sendUnits();
      this.sendWild();
      if (why) this.brake(why);
    } else this.flushIdle();
  }
  /** Votes already announced, and when the town last slowed down by itself. */
  private called = new Set<string>();
  private braked = -BRAKE_MS;
  private flushed = 0;
  /** Something a player would be sorry to have missed at ×16: the eve of a vote, a disaster or a war at home. */
  private grave(): 'vote' | 'alert' | null {
    const w = this.world;
    if (this.speed <= 1) return null;
    const home = new Set([...this.clients].flatMap((c) => (c.player ? [Math.max(c.player.city, c.player.home)] : [])));
    for (const id of home) {
      const c = w.cities[id],
        key = `${id}:${c?.electionDay}`;
      if (!c?.candidates.length || c.electionDay - w.day > 1 || this.called.has(key)) continue;
      this.called.add(key);
      return 'vote';
    }
    if (performance.now() - this.braked < BRAKE_MS) return null;
    return w.freshNews.some((n) => n.big && (n.kind === 'weather' || n.kind === 'war') && home.has(n.city))
      ? 'alert'
      : null;
  }
  private brake(why: 'vote' | 'alert' | 'lead') {
    const was = this.speed;
    this.braked = performance.now();
    this.speed = 1;
    this.tell();
    this.all({ t: 'slow', was, why });
  }
  /** A new pace: the next tick is due at that pace from now on, and every page knows it. */
  private tell() {
    this.due = performance.now() + this.msPerTick;
    this.all({
      t: 'tick',
      tick: this.world.tick,
      ms: this.paused || !this.speed ? 0 : this.msPerTick,
      speed: this.speed,
      sky: this.skyNow(),
      trips: [],
    });
  }
  /** Hour and season of the sky (2.5: the middle of summer), and how many hours pass in a second. */
  private skyNow(): SkyDTO {
    const { hour, turn } = this.world.sky,
      still = this.paused || !this.speed;
    return [
      Math.round(hour * 1000) / 1000,
      Math.min(3.999, Math.round(turn * 1000) / 1000),
      still ? 0 : 24000 / (this.msPerTick * TICKS_PER_DAY),
    ];
  }
  private sendUnits(force = false) {
    const w = this.world;
    if (
      force ||
      w.fx.length ||
      (w.units.size && (w.wars.length || w.tick % 24 === 0 || [...w.units.values()].some((u) => u.mode !== 'base')))
    )
      this.all({ t: 'units', u: [...w.units.values()].map((u) => unitDTO(u, leadOf(w, u)?.s)), fx: w.fx });
    w.fx = [];
  }
  private linesSent = '';
  /** Named places the players already know: how many, and which course the streams had. */
  private placesSent = '';
  private sendWild() {
    const w = this.world;
    if (!this.active) return;
    if (w.tick % 3 === 0) this.all({ t: 'wild', wild: wildDTO(w) });
    const places = `${w.places.length}/${w.placesVersion}`;
    if (places !== this.placesSent) {
      if (this.placesSent) this.all({ t: 'places', places: [...w.places, ...rocks(w)] });
      this.placesSent = places;
    }
    // Timetables change with the weather and the works: sent only then, vehicles need nothing more.
    const haulers = haulersDTO(w),
      builders = buildersDTO(w),
      key = JSON.stringify([w.lines, haulers, builders]);
    if (key !== this.linesSent) {
      this.linesSent = key;
      this.all({ t: 'lines', lines: w.lines, haulers, builders });
    }
  }
  /** Who is connected: sent whenever it changes. */
  private sendOnline() {
    const seen = new Set<Player>();
    for (const c of this.clients) if (c.player) seen.add(c.player);
    this.all({
      t: 'online',
      players: [...seen].map((p) => ({ name: p.name, mode: p.mode, city: p.city, admin: p.admin })),
      motd: this.house.data.motd,
    });
  }
  /** People visible away from home: [citizen, building, activity]. */
  /** What stands where, as every client knows it. */
  private rest = new Map<number, number>();
  private looks = new Map<number, number>();
  private restOf: World | null = null;
  private sendRest() {
    if (this.restOf !== this.world) return;
    const now = vehicles(this.world),
      l = moved(this.rest, now);
    this.rest = now;
    if (l.length) this.all({ t: 'rest', l });
  }
  /** Once a day: people age, change jobs, make a fortune, arrive and die. */
  private sendLooks() {
    if (this.restOf !== this.world) return;
    const now = looks(this.world),
      l = moved(this.looks, now);
    this.looks = now;
    if (l.length) this.all({ t: 'looks', l });
  }
  private sendCrowd() {
    const w = this.world,
      l: number[] = [],
      // Whoever waits for the next film stands outside; the others are in the dark.
      show = new Map<string, number>(SIGHTS.map((k, i) => [k, i]));
    // Large worlds are thinned out evenly: every city keeps its crowd, not only the first ones.
    const thin = Math.ceil(w.agents.size / 1800);
    for (const a of w.agents.values()) {
      let k = show.get(a.act) ?? -1;
      if (k < 0 || (!a.at && a.act !== 'beach')) continue;
      const at = w.buildings.get(a.at)?.type;
      // A team is on the grass with all its players.
      if (a.act === 'work' && at !== 'stadium' ? a.id % 5 : a.id % thin) continue;
      const t = w.trips.get(a.id);
      if (t && t.s + t.d > w.tick) continue;
      if (!OUTDOORS.has(a.act) && at === 'res') continue;
      if (at === 'cinema' && a.act === 'leisure' && !seated(a.since, w.tick)) k = sight('queue');
      // Children are drawn smaller, and play.
      // On the sand there is no building: the town takes its place, below zero.
      l.push(a.id, a.at || -1 - a.city, w.age(a) < CHILD ? k + YOUNG : k);
      if (l.length >= 2700) break;
    }
    this.all({ t: 'crowd', l });
  }
  // --- Fast-forward: watching the years go by ---
  /** Is a mayor at work right now? They own the clock then. */
  private get governed() {
    return [...this.clients].some((k) => k.player && k.player.city >= 0 && k.player.mode !== 'watch');
  }
  private canLapse(p: Player) {
    return (p.city < 0 || p.mode === 'watch') && !this.governed;
  }
  startLapse(p: Player, city: number): string {
    const c = this.world.cities[city];
    if (!c?.founded) return 'Ville inconnue';
    if (this.lapse) return 'Un accéléré est déjà en cours';
    if (!this.canLapse(p))
      return p.city >= 0
        ? 'Un maire en fonction ne peut pas sauter le temps'
        : 'Un maire est en ligne : le temps lui appartient';
    if (c.candidates.length) return 'La campagne est déjà ouverte';
    this.lapse = { p, city, from: this.world.tick, sent: 0, full: 0, snap: this.snapshot(p, city) };
    this.all({ t: 'lapse', on: true, city });
    return '';
  }
  private lapseStep() {
    const L = this.lapse!,
      w = this.world,
      t0 = performance.now(),
      max = 11;
    let n = 0,
      // Nobody fast-forwards the world for someone who left.
      stop = !this.online(L.p) || !this.canLapse(L.p) || w.tick - L.from > 240 * TICKS_PER_DAY;
    while (!stop && n < max && performance.now() - t0 < 32) {
      this.advance();
      n++;
      if (w.cities[L.city].candidates.length) stop = true;
    }
    w.newTrips = [];
    if (t0 - L.sent > 200) {
      L.sent = t0;
      this.all({ t: 'tick', tick: w.tick, ms: 2, speed: this.speed, sky: this.skyNow(), trips: [] });
      this.flushMap();
      this.sendUnits();
    }
    if (t0 - L.full > 900) {
      L.full = t0;
      this.broadcastCities();
    }
    if (stop) this.endLapse();
  }
  endLapse() {
    const L = this.lapse;
    if (!L) return;
    this.lapse = null;
    const w = this.world;
    this.due = performance.now() + this.msPerTick;
    this.all({ t: 'lapse', on: false, city: L.city });
    this.flushMap();
    this.sendUnits(true);
    for (const c of this.clients)
      if (c.player)
        this.welcome(
          c,
          c.player.id === L.p.id && L.snap
            ? this.digest(L.p, L.snap, L.from, {
                city: w.cities[L.city].name,
                campaign: w.cities.filter((q) => q.candidates.length).map((q) => q.name),
              })
            : null,
        );
  }
  private flushMap() {
    const w = this.world;
    if (w.dirtyCells.size || w.dirtyBuildings.size || w.removed.length || w.freshDigs.size) {
      const cells: number[] = [];
      for (const i of w.dirtyCells)
        cells.push(
          i,
          w.height[i],
          w.tree[i],
          w.road[i],
          w.zone[i],
          w.owner[i],
          w.wall[i],
          w.flora[i],
          w.burn[i],
          w.rail[i],
          w.span[i],
          w.net[i],
          w.fallout[i],
          w.quarter[i],
          w.surf[i],
          w.over[i],
          w.flow[i],
          w.tall[i],
        );
      this.all({
        t: 'map',
        cells,
        up: [...w.dirtyBuildings]
          .map((i) => w.buildings.get(i)!)
          .filter(Boolean)
          .map(buildingDTO),
        rm: w.removed,
        digs: w.freshDigs.size ? digsDTO(w, w.freshDigs) : undefined,
      });
      w.freshDigs.clear();
      w.dirtyCells.clear();
      w.dirtyBuildings.clear();
      w.removed = [];
    }
    if (w.greened.size) {
      this.all({ t: 'green', l: [...w.greened].flatMap((i) => [i, w.wood[i], w.lawn[i]]) });
      w.greened.clear();
    }
    if (w.freshNews.length) {
      this.all({ t: 'news', items: w.freshNews });
      w.freshNews = [];
    }
  }
  broadcastCities() {
    const w = this.world,
      hist = w.day !== this.lastDay;
    this.lastDay = w.day;
    this.lastCities = performance.now();
    for (const c of this.clients) if (c.player) this.sendCities(c, hist);
    if (!this.lapse) {
      this.sendCrowd();
      this.sendRest();
      if (hist) this.sendLooks();
    }
  }
  private sendCities(c: Client, hist: boolean) {
    const w = this.world,
      p = c.player!;
    this.send(c, {
      t: 'cities',
      cities: w.cities.map((k) => cityDTO(w, k, p, hist)),
      contracts: w.contracts,
      me: meDTO(w, p, this.canLapse(p)),
      treaties: w.treaties.filter((t) => t.wait < 0 || t.a === p.city || t.b === p.city),
      plunder: plunderDTO(w, p.city),
      weather: weatherDTO(w),
      market: marketDTO(w),
      wrath: w.wrath,
      wars: warsDTO(w),
      saga: sagaDTO(w),
    });
  }
  resync() {
    for (const c of this.clients) if (c.player) this.welcome(c, null);
  }
  say(text: string) {
    this.all({ t: 'say', text });
  }

  /** Passes for the world file, given to administrators only. */
  tickets = new Tickets();
  /** An administrator brings another world: the present one is backed up first. */
  async replace(buf: Buffer): Promise<string> {
    if (this.busy) throw new Error('le monde avance, réessayez dans un instant');
    this.busy = true;
    const before = this.world;
    let world: World;
    try {
      if (this.lapse) this.endLapse();
      await store.shelve(before);
      const { world: next, name, file } = await store.accept(buf);
      world = next;
      this.world = world;
      if (!world.players.some((p) => p.admin)) throw new Error('aucun administrateur dans ce monde');
      world.key = newKey();
      world.title ||= 'Monde importé';
      this.forget();
      await file();
      await store.save(world);
      log(`Monde remplacé par ${name}`);
    } catch (e) {
      this.world = before;
      resize(before.side);
      throw e;
    } finally {
      this.busy = false;
      this.due = performance.now();
    }
    // Accounts live in the world: everybody signs in again, and nobody from the old one leaves its mark on the new one.
    for (const c of [...this.clients]) {
      c.player = null;
      c.ws.close(4001, 'Nouveau monde');
    }
    return `Monde du jour ${world.day} en place. L’ancien est rangé dans les parties.`;
  }

  // --- Several games: one runs, the others sleep on the disk ---
  private passes = new Map<string, { name: string; until: number }>();
  /** Another world: what was sent or done for the last one says nothing about it. */
  private forget() {
    this.speed = 1;
    this.lastDay = this.reviewed = -1;
    this.linesSent = '';
    this.placesSent = '';
  }
  /** Changes the world under everybody's feet. Each page loads again and comes back with a pass of its own. */
  async swap(make: () => World | Promise<World>) {
    if (this.busy) throw new Error('Le monde avance, réessayez dans un instant');
    this.busy = true;
    const old = this.world;
    try {
      if (this.lapse) this.endLapse();
      await store.shelve(old);
      const w = await make();
      // Accounts follow their owners from one game to the next; towns and careers do not.
      for (const p of old.players)
        if (!w.players.some((q) => q.name.toLowerCase() === p.name.toLowerCase())) w.players.push(this.account(w, p));
      for (const p of w.players) p.admin ||= !!old.players.find((q) => q.admin && q.name === p.name);
      this.world = w;
      this.forget();
      await store.save(w);
    } catch (e) {
      this.world = old;
      resize(old.side);
      throw e;
    } finally {
      this.busy = false;
      this.due = performance.now();
    }
    for (const [k, s] of this.passes) if (s.until < Date.now()) this.passes.delete(k);
    for (const c of [...this.clients]) {
      if (!c.player) {
        c.ws.close(4001, 'Une autre partie vient de commencer');
        continue;
      }
      const pass = randomBytes(24).toString('hex');
      this.passes.set(pass, { name: c.player.name, until: Date.now() + 60000 });
      this.send(c, { t: 'move', pass });
      // Nobody from the old world leaves its mark on the new one.
      c.player = null;
    }
    log(`Partie « ${this.world.title} » ouverte`);
  }
  private account(w: World, p: Pick<Player, 'name' | 'salt' | 'hash' | 'admin'>): Player {
    const home = w.cities.find((c) => c.founded)?.id ?? 0;
    return {
      id: w.id(),
      name: p.name,
      salt: p.salt,
      hash: p.hash,
      city: -1,
      reputation: 50,
      terms: 0,
      lastSeen: w.tick,
      lastReal: Date.now(),
      snap: null,
      ...playerV2(w.cities.length),
      ...playerV3(),
      home,
      house: newHouse(home),
      admin: p.admin,
      mode: 'watch',
      fund: 900,
      fresh: true,
    };
  }
  private async games(c: Client, p: Player, m: Extract<ClientMsg, { t: 'games' }>) {
    if (!p.admin) return this.send(c, { t: 'error', msg: 'Réservé aux administrateurs' });
    try {
      if (m.act === 'new') {
        const seed = m.seed ?? randomBytes(4).readUInt32LE();
        this.house.audit(p.name, `nouvelle partie ${m.name ?? ''}`);
        return await this.swap(() => this.create(seed, m.side, m.kind || undefined, m.name, m.virgin));
      }
      if (m.act === 'load' && m.id && m.id !== this.world.key) {
        this.house.audit(p.name, `partie ${m.id}`);
        return await this.swap(() => store.openGame(m.id!));
      }
      if (m.act === 'drop' && m.id && m.id !== this.world.key) await store.dropGame(m.id);
      if (m.act === 'rename' && m.id && m.name) {
        if (m.id === this.world.key) this.world.title = m.name;
        else await store.renameGame(m.id, m.name);
      }
    } catch (e) {
      this.send(c, { t: 'error', msg: (e as Error).message });
    }
    this.send(c, { t: 'games', l: await store.listGames(this.world) });
  }
  /** One twin at a time: the real world comes first. */
  private twinOf: Client | null = null;
  private async think(c: Client, p: Player, cmd: Command) {
    const city = this.world.cities[p.city],
      answer = (msg: string) => this.send(c, { t: 'twin', r: { ok: false, msg, gaps: [] } });
    if (!city || p.mode !== 'mayor') return answer('Réservé aux maires');
    if (this.busy || this.lapse) return answer('Le monde avance, un instant…');
    if (this.twinOf) return answer('Une autre simulation est en cours, réessayez dans un instant');
    this.twinOf = c;
    try {
      const w = this.world,
        alive = () => this.clients.has(c) && !this.stopping && this.world === w;
      this.send(c, { t: 'twin', r: await twin(w, city.id, cmd, alive) });
    } finally {
      this.twinOf = null;
    }
  }

  private async counsel(c: Client, p: Player) {
    const city = this.world.cities[p.city];
    if (!city || p.mode !== 'mayor') return this.send(c, { t: 'error', msg: 'Réservé aux maires' });
    if (c.asking) return;
    c.asking = true;
    try {
      this.send(c, {
        t: 'counsel',
        r: await this.advisor.counsel(this.world, city, (r) => this.send(c, { t: 'counsel', r })),
      });
    } finally {
      c.asking = false;
    }
  }

  connect(ws: WebSocket, ip: string) {
    const c: Client = { ws, ip, player: null, budget: 40, led: 0, busy: false, chat: { id: 0, l: [] } };
    this.clients.add(c);
    ws.on('message', (d) => {
      this.message(c, d.toString()).catch((e) => {
        log('Message refusé', (e as Error).message);
        this.send(c, { t: 'error', msg: 'Message invalide' });
      });
    });
    ws.on('close', () => {
      this.clients.delete(c);
      if (c.player && ![...this.clients].some((k) => k.player === c.player)) this.leave(c.player);
      this.sendOnline();
      if (!this.active) {
        // The pace somebody chose is still there when the page comes back; only a pause ends with the last player.
        this.speed ||= 1;
        this.due = performance.now() + this.msPerTick;
      }
    });
    ws.on('error', () => ws.close());
  }
  private snapshot(p: Player, city = p.city >= 0 ? p.city : p.home): Record<string, number> | null {
    const c = this.world.cities[city];
    return c?.founded
      ? {
          city: c.id,
          mayor: p.city === c.id ? 1 : 0,
          pop: c.pop,
          money: Math.round(c.money),
          trust: Math.round(c.trust),
          crime: Math.round(c.crime),
          mood: Math.round(c.mood),
          land: c.land,
        }
      : null;
  }
  private leave(p: Player) {
    p.lastSeen = this.world.tick;
    p.lastReal = Date.now();
    p.snap = this.snapshot(p);
    log(
      `${p.name} s’en va, ${p.city >= 0 ? `${this.world.cities[p.city].deputy.name} prend le relais` : 'sans mandat'}`,
    );
    this.lastSave = Date.now();
    store.save(this.world).catch((e) => log('Échec de sauvegarde', e));
  }

  private async message(c: Client, raw: string) {
    if (c.budget <= 0) return;
    const r = ClientMsg.safeParse(JSON.parse(raw));
    if (r.success && r.data.t === 'cmd' && r.data.cmd.k === 'lead') {
      if (Date.now() - c.led < 100) return;
      c.led = Date.now();
    } else c.budget--;
    if (!r.success) {
      this.send(c, { t: 'error', msg: 'Commande invalide' });
      return;
    }
    const m = r.data,
      w = this.world;
    if (m.t === 'hello') {
      if (!c.busy && !c.player) {
        c.busy = true;
        try {
          await this.login(c, m);
        } finally {
          c.busy = false;
        }
      }
      return;
    }
    if (m.t === 'resume') {
      const s = this.passes.get(m.pass),
        q = s && s.until > Date.now() && w.players.find((k) => k.name === s.name);
      this.passes.delete(m.pass);
      if (q && !c.player) this.enterRoom(c, q, '');
      else c.ws.close(4001, 'Reconnectez-vous');
      return;
    }
    const p = c.player;
    if (!p) return;
    switch (m.t) {
      case 'games':
        await this.games(c, p, m);
        break;
      case 'cmd': {
        let res: Result;
        if (this.busy) res = { ok: false, msg: 'Le monde avance, un instant…', cost: 0 };
        else if (p.mode === 'watch') res = { ok: false, msg: 'Vous observez : choisissez un rôle pour agir', cost: 0 };
        else if (m.cmd.k === 'leave') res = release(w, p, m.cmd);
        else if (m.cmd.k === 'deed') res = deed(w, p, m.cmd);
        else if (p.mode === 'god') res = godApply(w, w.cities[p.home], m.cmd, p);
        else if (m.cmd.k === 'role') res = roleAct(w, p, m.cmd.id);
        else if (m.cmd.k === 'quest' || m.cmd.k === 'scene') res = questAct(w, p, m.cmd);
        else if (m.cmd.k === 'candidate') res = runCandidate(w, p, m.cmd.city, m.cmd.promises);
        else if (m.cmd.k === 'exile') res = exile(w, p, m.cmd);
        else if (m.cmd.k === 'action' && m.cmd.id === 'petition') res = petition(w, p, m.cmd.city ?? -1);
        else {
          const city =
            m.cmd.k === 'action' || m.cmd.k === 'speech'
              ? (w.cities.find((q) => q.candidates.some((k) => k.player === p.id)) ?? w.cities[p.city])
              : w.cities[p.city];
          const target =
            m.cmd.k === 'action' && !['meeting', 'debate', 'buyvotes', 'smear', 'ads'].includes(m.cmd.id)
              ? w.cities[p.city]
              : city;
          res = target
            ? apply(w, target, m.cmd, p)
            : { ok: false, msg: 'Vous n’êtes plus maire : présentez-vous à une élection', cost: 0 };
        }
        this.send(c, { t: 'ack', n: m.n, ...res });
        if (m.cmd.k === 'lead') {
          // Nobody aims at people who run sixteen times too fast.
          if (this.speed > 1 && !m.cmd.off) this.brake('lead');
          break;
        }
        this.flushMap();
        this.sendCities(c, false);
        break;
      }
      case 'house':
        if (p.mode === 'god' || p.mode === 'watch')
          this.send(c, { t: 'ack', n: m.n, ok: false, msg: 'Il faut une vie en ville pour cela', cost: 0 });
        else {
          this.send(c, { t: 'ack', n: m.n, ...houseCmd(w, p, m.cmd as Parameters<typeof houseCmd>[2]) });
          this.flushMap();
          this.sendCities(c, false);
        }
        break;
      case 'power':
        this.send(c, {
          t: 'ack',
          n: m.n,
          ...(p.mode === 'god'
            ? miracle(w, m.k as Power, m.x, m.y)
            : { ok: false, msg: 'Réservé au mode dieu', cost: 0 }),
        });
        this.flushMap();
        break;
      case 'sight': {
        const text = sighted(w, p, m.i);
        if (text) {
          this.send(c, { t: 'ack', n: 0, ok: true, msg: text, cost: 0 });
          this.sendCities(c, false);
        }
        break;
      }
      case 'mode': {
        const e = this.enter(p, m.v, m.cityName ?? '');
        if (!e && m.quest) {
          const q = begin(w, p, m.quest);
          if (!q.ok) this.send(c, { t: 'say', text: q.msg });
        }
        if (e) this.send(c, { t: 'error', msg: e });
        else for (const k of this.clients) if (k.player === p) this.welcome(k, null);
        this.sendOnline();
        break;
      }
      case 'option': {
        const def = OPTIONS[m.key as OptionKey];
        if (!p.admin || !def) {
          this.send(c, { t: 'error', msg: 'Réservé aux administrateurs' });
          break;
        }
        w.opts[m.key as OptionKey] = Math.max('min' in def ? def.min : 0, Math.min(def.max, m.v));
        this.house.audit(p.name, `option ${m.key} = ${m.v}`);
        this.all({ t: 'options', options: w.opts });
        // The hands of the clock follow at once.
        if (m.key === 'pace') {
          // A choice made in the game wins over the one the machine started with.
          CONFIG.daySeconds = 0;
          this.tell();
        }
        break;
      }
      case 'twin':
        await this.think(c, p, m.cmd);
        break;
      case 'counsel':
        await this.counsel(c, p);
        break;
      case 'ticket':
        if (p.admin) {
          this.house.audit(p.name, 'accès au fichier du monde');
          this.send(c, { t: 'ticket', key: this.tickets.give() });
        } else this.send(c, { t: 'error', msg: 'Réservé aux administrateurs' });
        break;
      case 'admin':
        if (!p.admin || !this.console) {
          this.send(c, { t: 'admin', ok: false, text: 'Réservé aux administrateurs' });
          break;
        }
        this.house.audit(p.name, m.line);
        await this.console(m.line).then(
          (text) => this.send(c, { t: 'admin', ok: true, text }),
          (e: Error) => this.send(c, { t: 'admin', ok: false, text: e.message }),
        );
        break;
      case 'shout':
        if (this.house.muted(p.name)) this.send(c, { t: 'error', msg: 'Un administrateur vous a rendu muet' });
        else this.all({ t: 'shout', who: p.name, text: m.text, id: p.id });
        break;
      case 'lapse': {
        if (!m.on) {
          if (this.lapse?.p.id === p.id) this.endLapse();
          break;
        }
        const e = this.startLapse(p, m.city);
        if (e) this.send(c, { t: 'error', msg: e });
        break;
      }
      case 'chat': {
        const a = w.agents.get(m.id);
        if (!a || c.busy) break;
        c.busy = true;
        try {
          if (c.chat.id !== a.id) c.chat = { id: a.id, l: [] };
          const past = c.chat.l;
          const s = speak(w, p, a.id, m.text, ...tenor(m.text)),
            q = await talk(w, a, m.text, p, past, s);
          past.push({ role: 'user', content: m.text }, { role: 'assistant', content: q.text });
          if (past.length > 12) past.splice(0, 2);
          this.send(c, { t: 'chat', id: a.id, ...q, v: Math.round(s.v) });
        } finally {
          c.busy = false;
        }
        break;
      }
      case 'speed':
        if ((p.city >= 0 && p.mode !== 'watch') || !this.governed) {
          this.speed = [0, 1, 2, 4, 8, 16].includes(m.v) ? m.v : 1;
          this.tell();
        } else this.send(c, { t: 'error', msg: 'Le maire en ligne règle le temps' });
        break;
      case 'agent':
        this.send(c, { t: 'agent', a: agentDTO(w, w.agents.get(m.id)) });
        break;
      case 'tag':
        this.send(c, { t: 'tag', a: tagDTO(w, w.agents.get(m.id)) });
        break;
      case 'building':
        this.send(c, { t: 'building', b: buildingInfo(w, w.buildings.get(m.id)) });
        break;
      case 'people':
        if (w.cities[m.city]) this.send(c, { t: 'people', ...people(w, m.city, m.q) });
        break;
      case 'eco':
        this.send(c, { t: 'eco', e: ecoDTO(w) });
        break;
      case 'paper':
        if (w.cities[m.city]) this.send(c, { t: 'paper', city: m.city, l: w.cities[m.city].papers });
        break;
      case 'grasp':
        this.send(c, { t: 'grasp', text: m.text, ...understand(m.text) });
        break;
      case 'demo': {
        const d = demoDTO(w, m.city);
        if (d) this.send(c, { t: 'demo', d });
        break;
      }
      case 'growth':
        if (w.cities[m.city]) this.send(c, { t: 'growth', city: m.city, lots: growthOf(w, m.city) });
        break;
      case 'layer': {
        const l = layer(w, m.id);
        if (l) this.send(c, { t: 'layer', id: m.id, data: encodeLayer(l) });
        break;
      }
    }
  }
  /** Changes the way a player takes part. Returns a refusal, or ''. */
  enter(p: Player, mode: PlayMode, cityName: string): string {
    const w = this.world;
    if (mode === 'god' && !(w.opts.god === 2 || (w.opts.god === 1 && p.admin)))
      return 'Le mode dieu est réservé aux administrateurs de ce monde';
    p.fresh = false;
    // Watching is a pause, not a resignation: the deputy keeps the town, and its mayor finds it again.
    if (mode === 'watch' || (mode === 'mayor' && p.city >= 0)) {
      p.mode = mode;
      if (p.home < 0 || !w.cities[p.home]?.founded) p.home = p.city >= 0 ? p.city : refuge(w);
      if (p.house.city < 0) p.house = newHouse(p.home);
      return '';
    }
    if (p.city >= 0) {
      const c = w.cities[p.city];
      exile(w, p, { k: 'exile', id: 'resign', city: c.id });
    }
    const free = vacant(w);
    if (free && (mode === 'mayor' || mode === 'god') && p.city < 0) {
      resettle(w, free, cityName || 'Nouvelle-Aube', p.id);
      w.say(free.id, 'politics', `${p.name} fonde ${free.name}`, { big: true });
      p.home = free.id;
      p.anchor[free.id] = 100;
      if (mode === 'mayor') {
        free.player = p.id;
        free.mayorName = p.name;
        // A person wants to see the files that matter; NPC mayors let developers build.
        free.permits = 1;
        p.city = free.id;
        p.terms = Math.max(1, p.terms);
      }
    }
    if (p.home < 0 || !w.cities[p.home]?.founded) p.home = refuge(w);
    if (p.house.city < 0) p.house = newHouse(p.home);
    // Without a free site, a would-be mayor starts as a citizen and runs for office.
    p.mode = mode === 'mayor' && p.city < 0 ? 'citizen' : mode;
    return '';
  }
  private async login(c: Client, m: Extract<ClientMsg, { t: 'hello' }>) {
    const f = this.fails.get(c.ip);
    if (f && f.n >= 8 && Date.now() - f.t < 300000) {
      this.send(c, { t: 'error', msg: 'Trop d’essais, patientez cinq minutes' });
      return;
    }
    const w = this.world,
      closed = this.house.refuse(m.name, c.ip),
      /** Checking a password takes time: another game may have begun meanwhile, where this account means nothing. */
      moved = () => {
        if (this.world === w) return false;
        c.ws.close(4001, 'Une autre partie vient de commencer');
        return true;
      };
    if (closed) {
      this.send(c, { t: 'error', msg: closed });
      return;
    }
    let p = w.players.find((q) => q.name.toLowerCase() === m.name.toLowerCase()),
      notice = '';
    if (p) {
      const h = await scrypt(m.pass, p.salt, 32);
      if (moved()) return;
      if (!timingSafeEqual(h, Buffer.from(p.hash, 'hex'))) {
        if (this.fails.size > 5000) this.fails.clear();
        // Read again: many attempts may have been under way at once. An old failure does not count for ever.
        const last = this.fails.get(c.ip);
        this.fails.set(c.ip, { n: last && Date.now() - last.t < 300000 ? last.n + 1 : 1, t: Date.now() });
        this.send(c, { t: 'error', msg: 'Mot de passe incorrect pour ce nom' });
        return;
      }
    } else {
      if (!CONFIG.registration) {
        this.send(c, { t: 'error', msg: 'Les inscriptions sont fermées sur ce serveur' });
        return;
      }
      if (w.players.length >= 500) {
        this.send(c, { t: 'error', msg: 'Serveur complet' });
        return;
      }
      const h = await this.hash(m.pass);
      if (moved()) return;
      if (w.players.some((q) => q.name.toLowerCase() === m.name.toLowerCase())) {
        this.send(c, { t: 'error', msg: 'Ce nom vient d’être pris' });
        return;
      }
      p = { ...this.account(w, { name: m.name, ...h, admin: false }), mode: 'mayor', fresh: false };
      w.players.push(p);
      // The first player to arrive owns the world.
      p.admin = w.players.length === 1;
      p.fund = 900;
      const want = m.mode ?? 'mayor';
      notice = this.enter(p, want, m.cityName ?? '');
      if (notice) {
        this.enter(p, 'citizen', '');
        notice += '. Vous commencez comme habitant.';
      } else if (want === 'mayor' && p.mode !== 'mayor')
        notice =
          'Aucun terrain libre à fonder : vous commencez comme habitant, la mairie se gagne aux élections. L’histoire et les défis vous attendront dans « Objectifs ».';
      if (m.quest && !notice) {
        const q = begin(w, p, m.quest);
        if (!q.ok) notice = q.msg;
      }
      log(`Nouveau joueur : ${p.name}`);
    }
    const online = new Set([...this.clients].map((k) => k.player).filter((q) => q && q !== p)).size;
    if (online >= CONFIG.maxPlayers && !p.admin) {
      this.send(c, { t: 'error', msg: `Serveur complet : ${CONFIG.maxPlayers} joueurs en ligne` });
      return;
    }
    this.fails.delete(c.ip);
    this.enterRoom(c, p, notice);
  }
  private enterRoom(c: Client, p: Player, notice: string) {
    c.player = p;
    this.due = Math.min(this.due, performance.now() + this.msPerTick);
    this.welcome(c, this.report(p));
    if (notice) this.send(c, { t: 'say', text: notice });
    log(`${p.name} se connecte`);
    this.sendOnline();
  }
  async hash(pass: string) {
    const salt = randomBytes(16).toString('hex');
    return { salt, hash: (await scrypt(pass, salt, 32)).toString('hex') };
  }
  /** "While you were away": before/after and major events. */
  private report(p: Player): ReportDTO | null {
    return p.snap ? this.digest(p, p.snap, p.lastSeen) : null;
  }
  private digest(p: Player, snap: Record<string, number>, since: number, lapse?: ReportDTO['lapse']): ReportDTO | null {
    const w = this.world,
      days = Math.floor((w.tick - since) / TICKS_PER_DAY);
    // Back after an hour: nothing to tell. But whoever asked for the campaign is told it is there, even the same day.
    if (days < 1 && !lapse) return null;
    const city = snap.city,
      c = w.cities[city],
      after = {
        pop: c.pop,
        money: Math.round(c.money),
        trust: Math.round(c.trust),
        crime: Math.round(c.crime),
        mood: Math.round(c.mood),
        land: c.land,
      };
    return {
      days,
      realHours: Math.round((Date.now() - p.lastReal) / 360000) / 10,
      before: snap,
      after,
      lapse,
      annals: c.annals.slice(-Math.max(1, Math.ceil(days / 24))),
      stillMayor: p.city === city,
      mayor: c.mayorName,
      news: [
        ...w.news
          .filter((n) => n.tick > since && n.big && n.city === city)
          .slice(-30)
          .reverse(),
        ...w.news
          .filter((n) => n.tick > since && n.big && n.city !== city && (n.kind === 'politics' || n.kind === 'war'))
          .slice(-8)
          .reverse(),
      ],
    };
  }
  private welcome(c: Client, report: ReportDTO | null) {
    refreshLines(this.world);
    const w = this.world,
      p = w.players.find((q) => q.id === c.player!.id);
    if (!p) {
      c.ws.close();
      return;
    }
    c.player = p;
    // Everybody follows the same list, sent once in full and then change by change.
    if (this.restOf !== w) {
      this.rest = vehicles(w);
      this.looks = looks(w);
      this.restOf = w;
    }
    this.send(c, {
      t: 'welcome',
      me: meDTO(w, p, this.canLapse(p)),
      tick: w.tick,
      msPerTick: this.speed ? this.msPerTick : 0,
      side: w.side,
      game: w.title,
      speed: this.speed,
      sky: this.skyNow(),
      map: {
        h: encodeLayer(w.height),
        tree: encodeLayer(w.tree),
        road: encodeLayer(w.road),
        zone: encodeLayer(w.zone),
        tall: encodeLayer(w.tall),
        owner: encodeLayer(w.owner),
        wall: encodeLayer(w.wall),
        flora: encodeLayer(w.flora),
        burn: encodeLayer(w.burn),
        fallout: encodeLayer(w.fallout),
        quarter: encodeLayer(w.quarter),
        surf: encodeLayer(w.surf),
        wood: encodeLayer(w.wood),
        lawn: encodeLayer(w.lawn),
        digs: digsDTO(w, w.digs.keys()),
        rail: encodeLayer(w.rail),
        span: encodeLayer(w.span),
        over: encodeLayer(w.over),
        flow: encodeLayer(w.flow),
        net: encodeLayer(w.net),
      },
      units: [...w.units.values()].map((u) => unitDTO(u, leadOf(w, u)?.s)),
      wars: warsDTO(w),
      buildings: [...w.buildings.values()].map(buildingDTO),
      trips: [...w.trips.values()],
      rest: [...this.rest].flat(),
      looks: [...this.looks].flat(),
      cities: w.cities.map((k) => cityDTO(w, k, p, true)),
      news: w.news.slice(-80),
      contracts: w.contracts,
      treaties: w.treaties.filter((t) => t.wait < 0 || t.a === p.city || t.b === p.city),
      plunder: plunderDTO(w, p.city),
      lines: w.lines,
      haulers: haulersDTO(w),
      builders: buildersDTO(w),
      weather: weatherDTO(w),
      market: marketDTO(w),
      wrath: w.wrath,
      places: [...w.places, ...rocks(w)],
      wild: wildDTO(w),
      saga: sagaDTO(w),
      options: w.opts,
      report,
    });
  }
  async stop() {
    if (this.stopping) return;
    this.stopping = true;
    clearTimeout(this.timer);
    // Stopped before the save was even read: there is nothing to write.
    if (!this.world) return;
    for (const c of this.clients)
      if (c.player) {
        const p = c.player;
        p.lastSeen = this.world.tick;
        p.lastReal = Date.now();
        p.snap = this.snapshot(p);
      }
    const n = await store.save(this.world);
    log(`Monde sauvegardé (${(n / 1024).toFixed(0)} Ko)`);
    for (const c of this.clients) c.ws.close(1001, 'Arrêt du serveur');
  }
}
