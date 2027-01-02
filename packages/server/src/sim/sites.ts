/**
 * Building sites. Anything that is being built, raised, saved from ruin or renovated has one: it goes from phase to
 * phase, by day, as far as its crew and what the lorries brought allow. `Building.ready` stays the word of the calendar:
 * a site keeps it in the future as long as there is work left, and whoever sets it to the past ends the works at once.
 */
import {
  type Bill,
  type BType,
  BUILDINGS,
  billOf,
  bulk,
  clampRate,
  crewFor,
  HANDWORK,
  isMarvel,
  JOBS,
  type JobKind,
  MATERIAL_NAMES,
  MATERIALS,
  type Material,
  type Phase,
  phaseAt,
  pitOf,
  reachOf,
  SITE_DAY,
  type SiteDTO,
  type SiteWait,
  sharesOf,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  TRUCKLOAD,
  type WorksiteDTO,
} from '@mandat/shared';
import { award, firmName, firmOf, offersFor, onAccident, onDone, staffOf } from './builders.ts';
import { cutOff, priceNow } from './economy.ts';
import { patch } from './matter.ts';
import { no, ok, type Result } from './result.ts';
import { send } from './trucks.ts';
import { consume } from './works.ts';
import { type Building, type City, manor, type World } from './world.ts';

/** A delivery that was ordered: it is ready to be loaded at tick `at`, at a building of the town or at the edge (0). */
export interface Due {
  k: Material;
  n: number;
  at: number;
  from: number;
  /** On its way: the lorry that carries it. */
  by: number;
  /** Paid to come at once, even at night. */
  now?: 1;
}
export interface Site {
  k: JobKind;
  /** Builders in charge, 0 for craftsmen of the region. */
  firm: number;
  bill: Bill;
  /** Hours of work from nothing to the end, and share done. */
  hours: number;
  u: number;
  /** Size in houses, crew wanted, and what the chosen offer does to the pace and to the care. */
  m: number;
  crew: number;
  pace: number;
  risk: number;
  got: Partial<Record<Material, number>>;
  due: Due[];
  wait: SiteWait;
  miss: Material | '';
  /** Tick it last stopped, hours spent waiting for something nobody can send, tick until which an accident closes it. */
  since: number;
  stuck: number;
  hurt: number;
  /** A night team was paid. */
  night: boolean;
  start: number;
  /** Tick promised on the first day. */
  plan: number;
  /** Tick its progress was last counted. */
  at: number;
  /** Tick the mayor last lent a hand, at the wheel of a machine. */
  hand?: number;
}
/** Works of the town hall: its own buildings, and those it looks after since they were listed. */
export const isPublic = (b: Building) => BUILDINGS[b.type].cat !== 'zone' || !!b.listed;
/** The building is closed while such works last; the others go on around those inside. */
export const closes = (k: JobKind) => k === 'new' || k === 'fix' || k === 'wing' || k === 'gear';

// --- Opening ------------------------------------------------------------------------------------------
/** Hours of work a small job takes when the building stays open. */
const AROUND: Partial<Record<JobKind, (m: number) => number>> = {
  raise: (m) => 7 + m * 2.2,
  mend: (m) => 5 + Math.min(14, m * 1.2),
};
/** Opens the site of a building. Works that close it take the time `Building.ready` was set to. */
export function begin(w: World, b: Building, k: JobKind): Site | null {
  if (w.divine || b.type === 'cabin') return null;
  const c = w.cities[b.city],
    m = bulk(b.type, b.lv, b.n, manor(b)),
    round = isMarvel(b.type),
    // Works by the clock used to go on at night. Those by day go a little faster, and stop in the evening.
    hours = Math.max(2, AROUND[k]?.(m) ?? ((b.ready - w.tick) / TICKS_PER_HOUR) * (round ? 1 : 0.7)),
    s: Site = {
      k,
      firm: 0,
      bill: billOf(b, k, manor(b)),
      hours: Math.round(hours * 100) / 100,
      u: 0,
      m: Math.round(m * 100) / 100,
      crew: crewFor(m, k),
      pace: 1,
      risk: 1,
      got: {},
      due: [],
      wait: '',
      miss: '',
      since: w.tick,
      stuck: 0,
      hurt: 0,
      night: round,
      start: w.tick,
      plan: 0,
      at: w.tick,
    };
  b.site = s;
  award(w, c, b, s);
  supply(w, c, b, s);
  // Nobody promises to the hour: a shower and a slow lorry are part of the price.
  s.plan = Math.round(w.tick + (eta(w, b, s) - w.tick) * 1.2) + (isPublic(b) ? 20 : 8) * TICKS_PER_HOUR;
  if (closes(k)) b.ready = eta(w, b, s);
  w.dirtyBuildings.add(b.id);
  return s;
}

// --- Materials ----------------------------------------------------------------------------------------
/** Where the town keeps each material, best place first. */
const SOURCES: Record<Material, BType[]> = {
  stone: ['quarry', 'depot', 'recycler', 'market'],
  wood: ['lumber', 'depot', 'market'],
  steel: ['steelworks', 'depot', 'market'],
  copper: ['mine', 'depot', 'market'],
  goods: ['depot', 'market', 'ind', 'com'],
};
function sourceOf(w: World, c: City, b: Building, k: Material): Building | undefined {
  for (const t of SOURCES[k]) {
    const l = w.of(c.id, t).filter((q) => q.on && q.road >= 0 && q.id !== b.id && !q.site);
    if (l.length)
      return l.reduce((p, q) => (Math.hypot(q.x - b.x, q.y - b.y) < Math.hypot(p.x - b.x, p.y - b.y) ? q : p));
  }
  return undefined;
}
const sum = (l: { k: Material; n: number }[], k: Material) => l.reduce((s, q) => s + (q.k === k ? q.n : 0), 0);
/** Units of a material the works need until the end of a phase. */
const upTo = (bill: Bill, k: Material, phase: number) =>
  bill.reduce((s, q, i) => s + (i <= phase ? (q[k] ?? 0) : 0), 0);
/** Days without a road or under a blockade before a site makes do with what can be found around. */
const MAKE_DO = 48;
/**
 * The foreman orders one phase ahead, whole lorries when he can. The stock of the town goes first, unless the mayor keeps
 * it; the world market fills in, later and at its price. Developers pay the town for what they take from it.
 */
function supply(w: World, c: City, b: Building, s: Site) {
  const { phase } = phaseAt(s.k, s.u),
    ours = isPublic(b),
    sealed = cutOff(w, c);
  let blocked = false;
  for (const k of MATERIALS) {
    const had = (s.got[k] ?? 0) + sum(s.due, k),
      all = upTo(s.bill, k, 4),
      soon = upTo(s.bill, k, phase + 1);
    if (soon <= had + 1e-6) continue;
    let n = all - had <= TRUCKLOAD ? all - had : soon - had;
    const kept = c.rules[k] === 'keep' && !ours,
      own = kept ? 0 : Math.min(n, Math.floor(c.stock[k] * 2) / 2);
    if (own > 0) {
      if (ours) consume(w, c, k, own);
      else {
        c.stock[k] -= own;
        c.used[k] += own;
        c.trade.local += own * priceNow(w, k) * 0.9;
      }
      order(w, s, k, own, sourceOf(w, c, b, k)?.id ?? 0, w.tick);
      n -= own;
    }
    if (n <= 1e-6) continue;
    // Nothing comes from the world without a road, and nobody delivers a town that does not pay.
    if (sealed || (ours && c.money < -4000)) {
      blocked = true;
      if (s.stuck < MAKE_DO) continue;
      if (ours) c.trade.imports += n * priceNow(w, k) * 1.8;
      arrive(s, k, n);
      continue;
    }
    if (ours) consume(w, c, k, n);
    const heavy = k === 'steel' || k === 'copper',
      // When the whole world wants the same thing, everybody waits.
      rare = (w.market.shock?.f[k] ?? 1) > 1.3 ? TICKS_PER_DAY : 0;
    order(w, s, k, n, 0, w.tick + rare + TICKS_PER_HOUR * (heavy ? 4 : 1) * (ours ? 2 : 1));
  }
  s.stuck = blocked ? s.stuck + 1 : 0;
}
function order(w: World, s: Site, k: Material, n: number, from: number, at: number) {
  for (let left = n; left > 1e-6; left -= TRUCKLOAD)
    s.due.push({ k, n: Math.min(TRUCKLOAD, left), at: Math.max(w.tick, at), from, by: 0 });
}
const arrive = (s: Site, k: Material, n: number) => {
  s.got[k] = Math.round(((s.got[k] ?? 0) + n) * 100) / 100;
};
/** A lorry unloads. */
export function unload(w: World, id: number, by: number, k: Material, n: number) {
  const b = w.buildings.get(id),
    s = b?.site;
  if (!b || !s) return;
  s.due = s.due.filter((q) => q.by !== by);
  arrive(s, k, n);
  w.dirtyBuildings.add(b.id);
}
/** Lorries leave by day. What fits in the back of the van needs none, and nobody drives where no road goes. */
function dispatch(w: World, c: City, b: Building, s: Site, hour: number) {
  const late = !s.night && (hour < SITE_DAY[0] - 1 || hour >= SITE_DAY[1] - 1);
  for (const q of [...s.due]) {
    if (q.by || q.at > w.tick || (late && !q.now)) continue;
    const by = q.n < 1.6 ? 0 : send(w, c, b, s, q);
    if (by > 0) q.by = by;
    else if (!by) {
      s.due.splice(s.due.indexOf(q), 1);
      arrive(s, q.k, q.n);
    }
  }
}

/** Phase under way. */
export const phaseOf = (s: Site) => phaseAt(s.k, s.u).phase;

// --- Work ---------------------------------------------------------------------------------------------
const hourOf = (tick: number) => Math.floor((tick % TICKS_PER_DAY) / TICKS_PER_HOUR);
const byDay = (hour: number) => hour >= SITE_DAY[0] && hour < SITE_DAY[1];
/** What the sky lets a crew do. A crane does not turn in a storm. */
function sky(w: World, phase: Phase): number {
  const k = w.weather.kind;
  if (k === 'storm' || k === 'hail' || (w.wrath && w.tick >= w.wrath.from && w.wrath.k !== 'freeze')) return 0;
  if (k === 'snow' || k === 'coldsnap') return phase === 1 ? 0.6 : 0.8;
  return k === 'wind' && (phase === 2 || phase === 3) ? 0.8 : 1;
}
/** Tick at which the works should end if nothing goes wrong from now on. */
function eta(w: World, b: Building, s: Site): number {
  let left = ((1 - s.u) * s.hours) / Math.max(0.3, s.pace),
    t = w.tick;
  const late = s.due.reduce((m, q) => Math.max(m, q.at), 0);
  if (s.wait === 'mat' && late > t) t = late + 3;
  if (s.hurt > t) t = s.hurt;
  if (!s.night)
    for (let i = 0; i < 400 && left > 0; i++) {
      const h = (t % TICKS_PER_DAY) / TICKS_PER_HOUR;
      if (h < SITE_DAY[0]) t += Math.ceil((SITE_DAY[0] - h) * TICKS_PER_HOUR);
      else if (h >= SITE_DAY[1]) t += Math.ceil((24 - h + SITE_DAY[0]) * TICKS_PER_HOUR);
      else {
        const v = Math.min(left, SITE_DAY[1] - h);
        left -= v;
        t += Math.ceil(v * TICKS_PER_HOUR);
      }
    }
  else t += Math.ceil(left * TICKS_PER_HOUR);
  // Never in the past while there is something left to do.
  return Math.max(t, w.tick + TICKS_PER_HOUR + 1, b.site === s && s.wait === 'mat' ? w.tick + 2 * TICKS_PER_HOUR : 0);
}
/** One hour on every site. */
export function sitesHourly(w: World) {
  const hour = hourOf(w.tick);
  for (const b of [...w.buildings.values()]) {
    let s = b.site;
    if (!s) {
      // Every way of building something ends here: the first hour of its works, somebody opens the site.
      // A marvel taken down or put up again after a war has its own crew and brings its own stones (see plunder.ts).
      if (b.ready <= w.tick || b.dead || w.divine || b.type === 'cabin' || b.away) continue;
      s = begin(w, b, 'new') ?? undefined;
      if (!s) continue;
    }
    if (b.dead || w.divine || (closes(s.k) && b.ready <= w.tick) || (s.k === 'raise' && b.lv < 2)) {
      finish(w, b, s, true);
      continue;
    }
    toil(w, w.cities[b.city], b, s, hour);
  }
}
function toil(w: World, c: City, b: Building, s: Site, hour: number) {
  const was = `${s.wait}${s.miss}${phaseAt(s.k, s.u).phase}`,
    open = s.night || byDay(hour);
  supply(w, c, b, s);
  dispatch(w, c, b, s, hour);
  const { phase } = phaseAt(s.k, s.u),
    ground = sky(w, phase),
    firm = firmOf(w, s.firm),
    // Its yard burnt down, or everybody left: somebody else will finish.
    idle = !!firm && !staffOf(w, firm).length;
  let wait: SiteWait = '',
    miss: Material | '' = '',
    rate = 0;
  if (s.hurt > w.tick) wait = 'hurt';
  else if (!open) wait = 'night';
  else if (!ground) wait = 'sky';
  else if (idle) wait = 'crew';
  else {
    const v = (s.pace * ground) / s.hours,
      far = reachOf(s.k, s.bill, s.got),
      to = Math.min(1, s.u + v, far.u);
    if (to >= 1 - 1e-9) {
      finish(w, b, s, false);
      return;
    }
    if (to - s.u < v * 0.05) {
      wait = 'mat';
      miss = far.miss;
    } else rate = v / TICKS_PER_HOUR;
    s.u = to;
    if (rate && onAccident(w, c, b, s)) {
      s.hurt = w.tick + 8 * TICKS_PER_HOUR;
      wait = 'hurt';
    }
  }
  if (idle && open && w.tick - s.since > 10 * TICKS_PER_HOUR) {
    award(w, c, b, s, 0);
    wait = '';
  }
  // A wait has a beginning; the night does not count as one, nor does it end one.
  if (wait !== s.wait && !(wait === 'night' && s.wait === 'mat') && !(s.wait === 'night' && wait === 'mat'))
    s.since = w.tick;
  s.wait = wait;
  s.miss = miss;
  s.at = w.tick;
  if (closes(s.k)) b.ready = eta(w, b, s);
  if (`${wait}${miss}${phaseAt(s.k, s.u).phase}` !== was || (rate && hour % 4 === 0)) w.dirtyBuildings.add(b.id);
}
/**
 * A machine driven by the mayor lent a hand: `dug` cubic metres out of the pit, `loads` set down by the crane. Neither
 * goes further than its own phase, nor than what the lorries brought. Returns the hours of work saved.
 */
export function helped(w: World, b: Building, dug: number, loads: number): number {
  const s = b.site;
  if (!s || b.dead || (s.hand !== undefined && w.tick - s.hand < HANDWORK.rest * TICKS_PER_HOUR)) return 0;
  const l = sharesOf(s.k),
    end = (p: Phase) => l.slice(0, p + 1).reduce((t, v) => t + v, 0),
    { phase } = phaseAt(s.k, s.u);
  let to = s.u;
  if (dug > 0 && phase === 0) to = Math.min(end(0), s.u + l[0] * Math.min(1, dug / pitOf(b.n)));
  if (loads > 0 && (phase === 2 || phase === 3))
    to = Math.min(end(3), s.u + (Math.min(loads, HANDWORK.loads) * HANDWORK.load) / s.hours);
  // The last hour belongs to the crew: it is theirs to hand over the keys.
  to = Math.min(to, reachOf(s.k, s.bill, s.got).u);
  const hours = (to - s.u) * s.hours;
  if (hours <= 0.01) return 0;
  s.u = to;
  s.at = w.tick;
  s.hand = w.tick;
  if (closes(s.k)) b.ready = eta(w, b, s);
  w.dirtyBuildings.add(b.id);
  return hours;
}
/** Closes a site whose building somebody has already opened, without waiting for the hour. */
export function settle(w: World, b: Building) {
  if (b.site && closes(b.site.k) && b.ready <= w.tick) finish(w, b, b.site, true);
}
/** The keys. `forced`: something else ended the works, nobody is thanked nor blamed. */
export function finish(w: World, b: Building, s: Site, forced: boolean) {
  b.site = undefined;
  if (s.k === 'mend') {
    patch(w, b, b.hp < 75);
    b.wear = 0;
    b.hp = Math.max(b.hp, 100);
  }
  if (closes(s.k) && b.ready > w.tick) b.ready = w.tick;
  if (!forced) onDone(w, w.cities[b.city], b, s);
  w.dirtyBuildings.add(b.id);
}

// --- Orders of the town hall --------------------------------------------------------------------------
/** What is still to come for this phase and the next one. */
const missing = (s: Site) => {
  const { phase } = phaseAt(s.k, s.u);
  return MATERIALS.map((k) => ({ k, n: upTo(s.bill, k, phase + 1) - (s.got[k] ?? 0) })).filter((q) => q.n > 0.01);
};
const rushPrice = (w: World, s: Site) => {
  const l = missing(s);
  return l.length ? Math.round((120 + l.reduce((t, q) => t + q.n * priceNow(w, q.k) * 0.7, 0)) / 10) * 10 : 0;
};
const shiftPrice = (s: Site) => (s.night ? 0 : Math.round((60 + (1 - s.u) * s.hours * s.crew * 5) / 10) * 10);
export function siteOrder(w: World, c: City, q: { id: number; do: 'rush' | 'night' | 'firm'; firm?: number }): Result {
  const b = w.buildings.get(q.id),
    s = b?.site;
  if (!b || !s || b.city !== c.id) return no('Aucun chantier à vous ici');
  if (!isPublic(b)) return no('Ce chantier est privé : son propriétaire décide');
  const pay = (v: number) => {
    if (c.money < v) return false;
    c.money -= v;
    w.dirtyBuildings.add(b.id);
    return true;
  };
  if (q.do === 'rush') {
    const cost = rushPrice(w, s);
    if (!cost) return no('Tout est déjà sur place');
    if (!pay(cost)) return no(`Il faut ${cost.toLocaleString('fr-FR')} €`);
    // Whatever was ordered and has not left yet comes with the rest, tonight if need be, from wherever it can be found.
    const l = missing(s);
    for (const { k, n } of l) {
      const rolling = sum(
        s.due.filter((d) => d.by),
        k,
      );
      s.due = s.due.filter((d) => d.k !== k || d.by);
      if (n <= rolling) continue;
      // By helicopter where no lorry can pass.
      if (cutOff(w, c)) arrive(s, k, n - rolling);
      else s.due.push({ k, n: Math.min(TRUCKLOAD * 2, n - rolling), at: w.tick, from: 0, by: 0, now: 1 });
      if (n - rolling > TRUCKLOAD * 2) arrive(s, k, n - rolling - TRUCKLOAD * 2);
    }
    dispatch(w, c, b, s, hourOf(w.tick));
    s.stuck = 0;
    return ok('Livraison en urgence : les camions sont en route', cost);
  }
  if (q.do === 'night') {
    if (s.night) return no('On y travaille déjà jour et nuit');
    const cost = shiftPrice(s);
    if (!pay(cost)) return no(`Il faut ${cost.toLocaleString('fr-FR')} €`);
    s.night = true;
    b.ready = closes(s.k) ? eta(w, b, s) : b.ready;
    return ok('Une équipe de nuit prend le relais', cost);
  }
  if (q.firm === undefined || q.firm === s.firm) return no('Cette entreprise est déjà sur place');
  if (q.firm && !offersFor(w, c, b, s).some((o) => o.firm === q.firm))
    return no('Cette entreprise a trop de chantiers');
  const cost = switchPrice(s);
  if (!pay(cost)) return no(`Il faut ${cost.toLocaleString('fr-FR')} €`);
  award(w, c, b, s, q.firm);
  s.since = w.tick;
  return ok(`${firmName(w, s.firm)} : le chantier change de mains`, cost);
}
/** Breaking a contract costs a part of the works that are left. */
const switchPrice = (s: Site) => Math.round((100 + s.m * 60 * (1 - s.u)) / 10) * 10;

// --- For the client -----------------------------------------------------------------------------------
export function siteDTO(s: Site): SiteDTO {
  const { phase } = phaseAt(s.k, s.u),
    working = !s.wait,
    before = (k: Material) => upTo(s.bill, k, phase - 1),
    pile: SiteDTO['pile'] = {};
  for (const k of MATERIALS) {
    const need = upTo(s.bill, k, Math.min(4, phase + 1)) - before(k);
    if (need > 0) pile[k] = Math.round(clampRate(((s.got[k] ?? 0) - before(k)) / need) * 20) / 20;
  }
  return {
    k: s.k,
    p: Math.round(s.u * 1000) / 1000,
    at: s.at,
    rate: working ? Math.round((s.pace / s.hours / TICKS_PER_HOUR) * 1e6) / 1e6 : 0,
    phase,
    wait: s.wait,
    miss: s.miss,
    firm: s.firm,
    crew: s.crew,
    pile,
  };
}
export function worksiteDTO(w: World, b: Building): WorksiteDTO | null {
  const s = b.site;
  if (!s) return null;
  const c = w.cities[b.city],
    ours = isPublic(b),
    end = closes(s.k) ? b.ready : eta(w, b, s);
  return {
    ...siteDTO(s),
    need: s.bill,
    got: s.got,
    due: s.due.map((q) => ({
      k: q.k,
      n: q.n,
      from: q.from ? BUILDINGS[w.buildings.get(q.from)?.type ?? 'depot'].name : 'le marché mondial',
      at: q.by ? 0 : q.at,
    })),
    end,
    since: s.since,
    night: s.night,
    ours,
    sealed: cutOff(w, c),
    rush: ours ? rushPrice(w, s) : 0,
    shift: ours ? shiftPrice(s) : 0,
    late: Math.max(0, Math.round((end - s.plan) / TICKS_PER_HOUR)),
    firmName: firmName(w, s.firm),
    change: ours ? switchPrice(s) : 0,
    offers: ours ? offersFor(w, c, b, s) : [],
  };
}
/** What the sign on the fence says, for the news and the advisers. */
export const waitText = (s: Site) =>
  s.wait === 'mat' && s.miss
    ? MATERIAL_NAMES[s.miss].wait
    : {
        '': '',
        mat: 'en attente',
        crew: 'sans équipe',
        sky: 'arrêté par le temps',
        hurt: 'arrêté après un accident',
        night: '',
      }[s.wait];
export const jobName = (s: Site) => JOBS[s.k].name;
