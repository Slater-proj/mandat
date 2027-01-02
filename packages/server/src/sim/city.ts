/** Daily life of a city: utilities, services, demography, jobs, budget, growth. */

import {
  ADULT,
  type BType,
  BUILDINGS,
  CELLS,
  CYCLES,
  cx,
  cy,
  DAYS_PER_YEAR,
  depth,
  draws,
  evaded,
  faultOf,
  idx,
  isGreen,
  joinEstate,
  levelOver,
  MAP,
  matterOf,
  NET_KEYS,
  NETS,
  type Net,
  ORIGINS,
  oneOff,
  POLICIES,
  RAIL_UPKEEP,
  RETIRE,
  ROAD_UPKEEP,
  regimeAt,
  rosterOf,
  SCHOOLS,
  type ServiceKey,
  STYLES,
  SUPPLY,
  stacked,
  tradeOf,
} from '@mandat/shared';
import { airDaily, chill, paint, smogDaily } from './air.ts';
import { fits, suits } from './careers.ts';
import { affinity, lawCost, solace } from './charter.ts';
import { talent } from './crafts.ts';
import { districtsDaily } from './districts.ts';
import { customs } from './economy.ts';
import { appeal, budgetOf, estateDaily, gradeFor, landPrice, payHome, selfBuilder, settled } from './estate.ts';
import { vigour } from './evolve.ts';
import { openFile, upgrade } from './files.ts';
import { owed, serviceDebt } from './finance.ts';
import { docksDaily } from './garage.ts';
import { remote } from './grid.ts';
import { ofHamlet } from './hamlets.ts';
import { ownResult } from './haulers.ts';
import { allowed, floorsAt, stuck, towers } from './heights.ts';
import { alms } from './legends.ts';
import { has, holding, lever } from './levers.ts';
import { ceiling, charm, listingDaily, patrimony } from './listing.ts';
import { openTrack, plotAt, steep, vacant, wanted } from './lots.ts';
import { swayed } from './media.ts';
import { go } from './mind.ts';
import { departures, note, surge, turnYear, waveMark } from './moves.ts';
import { call, comfort, needsDaily, settle, storeys, thirst } from './needs.ts';
import { nuisanceDaily } from './nuisance.ts';
import { served } from './orbit.ts';
import { parkingDaily } from './parking.ts';
import { befriend, household, isActive, makeAgent, mark, remember, removeAgent, setHome, setJob } from './people.ts';
import { CALM, gasOf, gust, powerOf, raceOf, waterOf } from './plants.ts';
import { knows } from './progress.ts';
import { abyss, guarded, rescue } from './purse.ts';
import { local, localCost, localFeel } from './quarters.ts';
import { clamp } from './rng.ts';
import { routesCost, stopsCover } from './routes.ts';
import { doubt, worry } from './rumours.ts';
import { furnish } from './settings.ts';
import { hands } from './strikes.ts';
import { skyIncome } from './takings.ts';
import {
  BENEFIT,
  closeTill,
  comfortOf,
  grant,
  isPrivate,
  LIVING,
  openTill,
  PENSION,
  payday,
  profit,
  ROUGH,
  spend,
} from './till.ts';
import { fares } from './transport.ts';
import { flow, partners } from './treaties.ts';
import { reflect } from './views.ts';
import { upkeep } from './war.ts';
import {
  abandon,
  efficiency,
  filth,
  modeOf,
  productionDaily,
  restore,
  runningCost,
  underConstruction,
} from './works.ts';
import {
  type Agent,
  type Building,
  type Call,
  type City,
  cityV3,
  manor,
  siteTicks,
  spread,
  staked,
  type World,
} from './world.ts';
import { strain } from './wrath.ts';

/** Production and use of one connected network. */
interface Flow {
  has: number;
  used: number;
  /** Panels on it have gone dark for the night. */
  dusk?: boolean;
}
const shortage = (n: Flow) =>
  n.dusk ? 'Électricité insuffisante la nuit' : n.has ? 'Électricité insuffisante' : NETS.power.gone;
/** What a broken pipe or cable nearby deprives a building of. Hospitals, fire stations and barracks have their own generator. */
function cutOff(b: Building, l: Call[]): string {
  const d = BUILDINGS[b.type];
  if (b.road < 0 || (d.power >= 0 && d.water >= 0)) return '';
  for (const q of l) {
    const f = faultOf(q.k)!;
    if (Math.max(Math.abs(cx(b.road) - cx(q.i)), Math.abs(cy(b.road) - cy(q.i))) > f.reach) continue;
    if (f.net === 'water' ? d.water < 0 && d.power <= 0 : d.power < 0 && !VITAL.has(d.cat)) return f.why;
  }
  return '';
}
/** Plants that may stand far from any street, and then need a line. */
const LONE = new Set<BType>(['wind', 'solar', 'hydro', 'mill']);
/** What is left of the current once cables and transformers have taken their share, as on a real grid. */
const CARRIED = 0.94;
/** Categories that keep their lights on when there is not enough for all. */
const VITAL = new Set<string>(['services', 'order', 'defense']);
/**
 * Each utility balances production and demand per connected network: along the streets, which carry all three, and
 * along the lines and pipes laid on their own (see grid.ts).
 */
export function utilities(w: World) {
  const cold = chill(w),
    extra = w.cities.map((c) => strain(w, c)),
    nets: Record<Net, Map<number, Flow>> = { power: new Map(), water: new Map(), gas: new Map() };
  /** Network a building draws from or feeds. Unplugged buildings share a network where nothing flows. */
  const at = (b: Building, k: Net): Flow => {
    const c = w.grid.tap(b, k);
    let n = nets[k].get(c);
    if (!n) nets[k].set(c, (n = { has: 0, used: 0 }));
    return n;
  };
  const add = (b: Building, k: Net, v: number) => {
    const n = at(b, k);
    // Nothing leaves a plant without a cable or a pipe.
    if (w.grid.tap(b, k)) n.has += v;
  };
  const off = (b: Building) => b.dead || b.shut || underConstruction(w, b) || (b.road < 0 && !remote(b));
  for (const c of w.cities) {
    c.power = [0, 0];
    c.water = [0, 0];
    c.gas = [0, 0];
  }
  const heat = w.weather.kind === 'heatwave';
  for (const b of w.buildings.values()) {
    b.road = w.access(b);
    if (off(b)) continue;
    const g = gasOf(b),
      d = BUILDINGS[b.type],
      p = d.gas < 0 ? 0 : powerOf(w, b);
    if (g > 0) {
      add(b, 'gas', g);
      w.cities[b.city].gas[0] += g;
    }
    if (d.power > 0 && d.gas >= 0) {
      add(b, 'power', p * CARRIED);
      // Counted on: what is left once the sun is down.
      w.cities[b.city].power[0] += (b.type === 'solar' ? powerOf(w, b, true) : p) * CARRIED;
      if (b.type === 'solar' && !p) at(b, 'power').dusk = true;
    }
  }
  // Energy and water sold or bought under treaties leave or enter at the town hall.
  for (const c of w.cities) {
    const hall = w.of(c.id, 'hall')[0];
    if (!hall || hall.road < 0) continue;
    const p = flow(w, c.id, 'energy'),
      q = flow(w, c.id, 'water'),
      g = flow(w, c.id, 'gas');
    add(hall, 'gas', g);
    add(hall, 'power', p);
    add(hall, 'water', q);
    c.gas[0] += g;
    c.power[0] += p;
    c.water[0] += q;
  }
  // Gas power plants are served first: they run only if the network can feed them.
  const starved = new Map<number, string>();
  for (const b of w.buildings.values()) {
    const d = BUILDINGS[b.type];
    if (d.gas >= 0 || off(b)) continue;
    const n = at(b, 'gas'),
      c = w.cities[b.city];
    c.gas[1] -= d.gas;
    if (n.used - d.gas > n.has) {
      starved.set(b.id, n.has ? 'Gaz insuffisant' : NETS.gas.gone);
      continue;
    }
    n.used -= d.gas;
    if (d.power > 0) {
      const p = powerOf(w, b) * CARRIED;
      add(b, 'power', p);
      c.power[0] += p;
    }
  }
  // Then the pumps: without current, no water leaves the ground, however long the pipes.
  for (const b of w.buildings.values()) {
    const d = BUILDINGS[b.type];
    if (d.water <= 0 || off(b)) continue;
    const n = at(b, 'power'),
      need = Math.max(0, -d.power);
    w.cities[b.city].power[1] += need;
    if (n.used + need > n.has) {
      starved.set(b.id, shortage(n));
      continue;
    }
    n.used += need;
    const q = waterOf(w, b);
    add(b, 'water', q);
    w.cities[b.city].water[0] += q;
  }
  w.flows = nets;
  const cuts = w.calls.filter((q) => faultOf(q.k)?.why);
  // Load shedding: hospitals, fire stations and barracks are served first, then everybody else by seniority.
  const first: Building[] = [],
    then: Building[] = [];
  for (const b of w.buildings.values()) (VITAL.has(BUILDINGS[b.type].cat) ? first : then).push(b);
  for (const b of first.concat(then)) {
    const d = BUILDINGS[b.type];
    if (b.dead) continue;
    let why = '';
    if (b.type === 'cabin') why = '';
    else if (underConstruction(w, b)) why = 'En chantier';
    else if (b.shut) why = 'Fermé par la mairie';
    else if (w.flooded.has(w.cellOf(b)) && b.type !== 'hall') why = 'Inondé';
    else if (b.type === 'rig' && b.road < 0) why = 'Aucun port en service';
    else if (b.road < 0 && !remote(b)) why = 'Aucune route';
    else if (starved.has(b.id)) why = starved.get(b.id)!;
    else if (b.type === 'mill' && !raceOf(w, b)) why = 'Le ruisseau ne passe plus ici';
    else if (LONE.has(b.type) && !w.grid.tap(b, 'power')) why = 'Aucune ligne électrique';
    else if (d.water > 0) why = w.grid.tap(b, 'water') ? '' : 'Aucune canalisation';
    else {
      const power = at(b, 'power'),
        water = at(b, 'water'),
        gas = at(b, 'gas'),
        k =
          b.type === 'res'
            ? Math.max(1, b.res.length)
            : b.type === 'com' || b.type === 'ind' || b.type === 'off'
              ? b.lv * spread(b) * stacked(b)
              : 1;
      const city = w.cities[b.city],
        // Thick walls: less to heat in winter, less to cool in summer.
        leak = b.type === 'res' && knows(city, 'insulation') ? 0.65 : 1;
      // Homes heat with gas when the pipe reaches them, with electricity otherwise.
      let warm = 0;
      if (b.type === 'res' && cold) {
        const g = b.lv * 1.6 * cold * leak;
        if (city.gas[0]) city.gas[1] += g;
        if (gas.used + g <= gas.has) gas.used += g;
        else warm = cold * 0.24 * leak;
      } else if (b.type === 'ind' && gas.has) {
        const g = b.lv * 1.2;
        city.gas[1] += g;
        gas.used += Math.min(g, Math.max(0, gas.has - gas.used));
      }
      // Air conditioning in summer, solar tiles all year long.
      const comfort =
        b.type === 'res'
          ? (heat ? 1 + city.ac * leak : 1 + warm) * (knows(city, 'solarRoofs') ? 0.5 : 1) * matterOf(b.mat).draw
          : 1;
      const p = d.power < 0 ? -d.power * k * comfort * (b.type === 'res' ? extra[b.city].power : 1) : 0,
        q = d.water < 0 ? -d.water * k * extra[b.city].water : 0,
        c = w.cities[b.city];
      c.power[1] += p;
      c.water[1] += q;
      if (d.power < 0 && !isGreen(b.type)) {
        const now = p * draws(b.type, w.cal.hour);
        if (power.used + now > power.has) why = shortage(power);
        else power.used += now;
      }
      if (!why && d.water < 0 && !isGreen(b.type)) {
        if (water.used + q > water.has) why = water.has ? 'Eau insuffisante' : NETS.water.gone;
        else water.used += q;
      }
    }
    if (!why && cuts.length) why = cutOff(b, cuts);
    if (b.type === 'hall') why = why === 'Aucune route' ? why : '';
    const on = !why && !b.fire;
    if (on !== b.on || why !== b.why) {
      b.on = on;
      b.why = why;
      w.dirtyBuildings.add(b.id);
    }
  }
  for (const c of w.cities) {
    const hall = w.of(c.id, 'hall')[0] ?? w.of(c.id, 'res')[0];
    c.linked = !!hall && hall.road >= 0 && w.roads.exitFor(hall.road) >= 0;
    for (const p of [c.power, c.water, c.gas]) {
      p[0] = Math.round(p[0]);
      p[1] = Math.round(p[1]);
    }
  }
}

/** Map of a utility: where its pipes run, whether anything flows in them, and which buildings go without. */
export function supplyLayer(w: World, k: Net): Uint8Array {
  const l = new Uint8Array(w.net.length),
    comp = w.grid.of(k),
    { bit } = NETS[k];
  for (let i = 0; i < l.length; i++) if (w.net[i] & bit) l[i] = w.flows[k].get(comp[i])?.has ? SUPPLY.live : SUPPLY.dry;
  for (const b of w.buildings.values()) {
    if (b.dead || underConstruction(w, b)) continue;
    const d = BUILDINGS[b.type],
      makes = d[k] > 0,
      // Homes and factories burn gas when a pipe brings it, but live without.
      wants = d[k] < 0 || (k === 'gas' && (b.type === 'res' || b.type === 'ind'));
    if (!makes && (!wants || isGreen(b.type))) continue;
    const c = w.grid.tap(b, k),
      f = w.flows[k].get(c),
      cut = !b.on && LACKS[k].test(b.why),
      state = makes
        ? c
          ? SUPPLY.source
          : SUPPLY.apart
        : cut
          ? c && f?.has
            ? SUPPLY.short
            : SUPPLY.apart
          : c && f?.has
            ? SUPPLY.served
            : k === 'gas' && d.gas >= 0
              ? SUPPLY.none
              : SUPPLY.apart;
    if (state) for (const i of w.footprint(b.x, b.y, b.n)) l[i] = state;
  }
  return l;
}
/**
 * Savings needed before buying a car. One is enough for most households: the second is for couples who both work and can
 * afford it, and grown-up children wait until they have a home of their own.
 */
function carPrice(w: World, a: Agent): number {
  const had = (id: number) => {
      const q = w.agents.get(id);
      return !!q?.car && q.home === a.home;
    },
    mate = w.agents.get(a.partner);
  if (mate && had(a.partner)) return a.job && mate.job ? 14000 : Infinity;
  return a.parents.some(had) ? 9000 : 3800;
}
/** Reasons a building gives when it goes without. */
const LACKS: Record<Net, RegExp> = { power: /lectri|courant/i, water: /eau/i, gas: /gaz/i };

/** Recomputes heat maps: services, pollution, land value, traffic. */
export function maps(w: World) {
  for (const k of Object.keys(w.cover) as ServiceKey[]) w.cover[k].fill(0);
  for (const b of w.buildings.values()) {
    const d = BUILDINGS[b.type];
    if (d.service && b.on) {
      const force = efficiency(w, b),
        lay = w.cover[d.service];
      paint(b.x + ((b.n - 1) >> 1), b.y + ((b.n - 1) >> 1), d.radius!, (i, k) => {
        const v = Math.min(100, 125 * Math.sqrt(k) * force);
        if (v > lay[i]) lay[i] = v;
      });
    }
  }
  stopsCover(w);
  w.roads.watch();
  parkingDaily(w);
  docksDaily(w);
  // Asked once per town, not once per cell. The last one stands for nobody's land.
  const flows = [...w.cities.map((c) => (knows(c, 'signals') ? 0.44 : 0.55)), 0.55],
    calms = [...w.cities.map((c) => (knows(c, 'forensics') ? 0.92 : 0.94)), 0.94];
  for (let i = 0; i < CELLS; i++) {
    const o = w.owner[i] ? w.owner[i] - 1 : w.cities.length;
    w.traffic[i] *= flows[o];
    w.danger[i] *= calms[o] - w.cover.police[i] * 0.0008 - (local(w, i, 'cameras') ? 0.09 : 0);
    if (w.at[i] && local(w, i, 'nightlife')) w.danger[i] = Math.min(100, w.danger[i] + 0.6);
  }
  airDaily(w);
  nuisanceDaily(w);
  for (let i = 0; i < CELLS; i++) {
    const oc = w.owner[i] ? w.cities[w.owner[i] - 1] : undefined;
    const c = w.cover;
    w.value[i] = clamp(
      32 +
        c.green[i] * 0.14 +
        c.leisure[i] * 0.09 +
        c.health[i] * 0.08 +
        c.edu[i] * 0.08 +
        c.transit[i] * 0.07 +
        c.police[i] * 0.05 -
        w.pollution[i] * 0.55 -
        w.noise[i] * 0.09 -
        w.nuisance[i] * 0.42 +
        (w.standing[i] ? (w.standing[i] - 1.5) * 3.5 : 0) -
        w.danger[i] * 0.35 +
        (w.height[i] - 5) * 1.5 +
        (oc ? depth(oc.tech.done, 'build') * 0.8 : 0) +
        (oc ? (oc.plu.green - 1) * 3 + (oc.plu.height === 1 ? 3 : 0) : 0) +
        (local(w, i, 'heritage') ? 6 : local(w, i, 'towers') ? -3 : 0),
    );
  }
  charm(w);
  districtsDaily(w);
}

/** Needs to mood, health, ageing, births, deaths. */
export function population(w: World, c: City) {
  const reign = regimeAt(c.rule);
  const r = w.rng,
    list = [...w.people(c.id)];
  const taxAvg = (c.taxes.income * 2 + c.taxes.property) / 3,
    dirty = filth(c),
    cold = chill(w),
    heat = w.weather.kind === 'heatwave',
    remote = knows(c, 'telehealth') ? 0.25 : 0,
    frail = knows(c, 'longevity') ? 0.022 : 0.035;
  openTill(w, c);
  for (const a of list) {
    if (!w.agents.has(a.id)) continue;
    const age = w.age(a),
      h = w.buildings.get(a.home),
      i = h ? w.cellOf(h) : idx(c.x, c.y),
      n = a.need,
      cov = w.cover;
    if (
      r.chance(
        (0.014 +
          dirty * 0.002 +
          w.pollution[i] * 0.0003 +
          (100 - c.river) * 0.00004 +
          (cold && h && !h.on ? 0.02 * cold : 0) +
          Math.max(0, age - 50) * 0.0004 +
          (w.cal.season === 0 ? 0.004 : 0)) *
          w.opts.illness *
          0.92 ** depth(c.tech.done, 'life'),
      ) &&
      !(knows(c, 'medicine') && r.chance(0.5))
    )
      n.health = clamp(n.health - r.range(12, 48)); // illness
    // Heatwaves wear out the elderly, unless their home is air-conditioned.
    if (heat && age > 66) n.health = clamp(n.health - 1.6 * (1 - c.ac));
    n.health = clamp(
      n.health +
        0.5 -
        w.pollution[i] * 0.035 -
        Math.max(0, age - 58) * frail +
        remote +
        cov.health[i] * 0.018 -
        (h ? (h.on ? 0 : 1.2) : 3) +
        (w.of(c.id, 'hospital').length ? 0.25 : 0) -
        (n.food < 25 ? 2 : 0),
      0,
      100 - Math.max(0, age - 55) * 0.5,
    );
    let m = 0;
    for (const e of a.mem) m += e.v * Math.exp(-(w.day - e.d) / 22);
    const basic =
      (n.energy + n.food + n.social + n.fun + n.health) / 5 + (a.faith ? (n.faith - 60) * a.devotion * 0.0012 : 0);
    // Those who chose the woods are at home there: no neighbours, no noise.
    const place = a.way ? 10 : h ? (w.value[i] - 44) * 0.28 + (h.on ? 0 : -14) : -26,
      money = age >= ADULT ? clamp((a.money - 250) / 220, -9, 7) : 0;
    const target = clamp(
      basic * 0.62 +
        6 +
        ((a.id * 7919) % 25) -
        12 +
        place +
        money +
        clamp(m * 0.35, -20, 16) -
        w.danger[i] * 0.12 -
        (h ? w.nuisance[i] * 0.14 : 0) -
        dirty * 0.9 -
        Math.max(0, 50 - c.river) * 0.03 -
        a.addict * 0.12 -
        (heat ? 2.5 * (1 - c.ac) : 0) +
        (a.rum.length ? worry(w, a) : 0) +
        (c.policies.includes('traditions') ? 2.5 : 0) +
        (c.policies.includes('curfew') ? -3 : 0) +
        reign.mood +
        solace(c, a) +
        (h?.type === 'res' ? comfort(h) : 0) -
        // A bill nobody can forget, every single day.
        Math.max(0, taxAvg - 11) * 0.7,
    );
    a.mood += (target - a.mood) * 0.3;
    reflect(w, c, a, age);
    // Material life
    if (age >= ADULT && !a.jail && !a.way) {
      if (a.job && a.workDay >= w.day - 1)
        a.money += payday(w, c, a, c.policies.includes('minWage') ? 95 : 0) * (1 - c.taxes.income / 100);
      if (age >= RETIRE) grant(c, a, PENSION);
      else if (!a.job) grant(c, a, BENEFIT);
      // Bread first, then the rent: whoever has nothing left owes it, and the owner waits.
      const ate = spend(w, a, h ? LIVING : ROUGH),
        roof = h ? payHome(w, c, a, h) : 1;
      if ((ate < ROUGH || roof < 0.99) && r.chance(0.03)) remember(w, a, 'Fins de mois impossibles', -12);
      spend(w, a, comfortOf(a));
      if (c.policies.includes('wealthTax') && a.money > 18000) {
        const due = (a.money - 18000) * 0.006;
        a.money -= due;
        c.trade.exports += due;
      }
      if (!a.car && a.money > carPrice(w, a) && r.chance(0.06 + (a.op[0] < 0 ? 0.05 : 0))) {
        spend(w, a, 3200);
        a.car = true;
        remember(w, a, 'A acheté sa première voiture', 12);
      }
      if (a.car && a.money < -300 && r.chance(0.05)) {
        a.car = false;
        a.money += 900;
        c.till.firms -= 900;
        remember(w, a, 'A dû vendre sa voiture', -10);
      }
    }
    // Life stages, once a year
    if ((w.day - a.born) % DAYS_PER_YEAR === 0) birthday(w, c, a, age);
    if (a.job && (age >= RETIRE || a.jail)) {
      if (!a.jail) {
        mark(w, a, `Retraite, après une vie de ${a.title}`);
        remember(w, a, 'Départ à la retraite', 14);
      }
      setJob(w, a, null);
    }
    if (a.jail && a.jail <= w.day) {
      a.jail = 0;
      w.wake(a, w.tick);
      mark(w, a, 'Sortie de prison');
      remember(w, a, 'Sortie de prison', 10);
      // Rehabilitation programmes give a second chance to one inmate out of two.
      const second = w.of(c.id, 'prison').some((b) => b.on && b.mode === 1);
      if (second && r.chance(0.5)) {
        a.crook = 0;
        a.deeds = 0;
        a.tr.hon = clamp(a.tr.hon + 12);
      }
      if (r.chance(second ? 0.7 : 0.25)) a.gang = leaveGang(c, a);
    }
    // Birth: nine months separate the wish from the cradle.
    const p = a.partner ? w.agents.get(a.partner) : undefined;
    if (a.due && a.due <= w.day) deliver(w, c, a);
    else if (
      a.sex === 1 &&
      p &&
      !a.due &&
      age >= 20 &&
      age <= 42 &&
      a.kids.length < 4 &&
      h &&
      r.chance(0.0052 * (1.2 - a.kids.length * 0.25) * (a.mood > 45 ? 1.3 : 0.6) * (cradled(w, h) ? 1.25 : 1))
    ) {
      a.due = w.day + PREGNANCY;
      a.sire = p.id;
      remember(w, a, 'Attend un enfant', 18);
      remember(w, p, 'Va devenir parent', 16);
    }
    if (p && a.id < p.id) {
      const f = a.friends.find((q) => q[0] === p.id);
      if (f && f[1] < 4 && a.mood < 42 && r.chance(0.03)) {
        a.partner = p.partner = 0;
        mark(w, a, `Séparation avec ${w.name(p)}`);
        mark(w, p, `Séparation avec ${w.name(a)}`);
        remember(w, a, `Séparation avec ${w.name(p)}`, -26);
        remember(w, p, `Séparation avec ${w.name(a)}`, -26);
      } else if (!f || f[1] < 60) befriend(w, a, p, 1.5);
    }
    // Death
    if (n.health <= 1 || r.chance(Math.exp((age - 86) / 7.5) / DAYS_PER_YEAR))
      die(w, c, a, n.health <= 1 ? 'maladie' : 'vieillesse');
    else trust(w, c, a, i, taxAvg);
  }
  closeTill(w, c);
}
/** Three quarters of a year, in days. */
const PREGNANCY = Math.round(DAYS_PER_YEAR * 0.75);
/** A nursery within reach of a home: having a child looks less like jumping off a cliff. */
const cradled = (w: World, h: Building) =>
  w.of(h.city, 'nursery').some((b) => b.on && Math.hypot(b.x - h.x, b.y - h.y) <= BUILDINGS.nursery.radius!);
/** The child is born, even if the father has died or left since. Twins, now and then. */
function deliver(w: World, c: City, a: Agent) {
  const r = w.rng,
    p = w.agents.get(a.sire),
    h = w.buildings.get(a.home);
  a.due = a.sire = 0;
  for (let n = r.chance(0.02) ? 2 : 1; n > 0; n--) {
    const k = makeAgent(w, c.id, 0, { last: p && r.chance(0.5) ? p.last : a.last, parents: p ? [a, p] : [a] });
    // Born today, and not some time during the past year.
    k.born = w.day;
    if (h) setHome(w, k, h);
    k.at = h?.id ?? 0;
    w.wake(k, w.tick + 6);
    c.flows.born++;
    for (const q of p ? [a, p] : [a]) {
      mark(w, q, `Naissance de ${k.first}`);
      remember(w, q, `Naissance de ${k.first}`, 34);
    }
    if (r.chance(0.1)) w.say(c.id, 'life', `Naissance de ${w.name(k)}`, { who: k.id });
  }
}
const leaveGang = (c: City, a: Agent) => {
  for (const g of c.gangs) g.members = g.members.filter((x) => x !== a.id);
  return 0;
};

function birthday(w: World, c: City, a: Agent, age: number) {
  const r = w.rng;
  if (age === 6) a.edu = Math.max(a.edu, 0);
  if (age === ADULT) {
    const sch = w.cover.edu[w.cellOf(w.buildings.get(a.home) ?? ({ x: c.x, y: c.y } as Building))] / 100;
    a.edu = r.chance(0.25 + sch * 0.6 + a.tr.con * 0.002 + (knows(c, 'eschool') ? 0.15 : 0)) ? 2 : 1;
    a.money = r.int(100, 700);
    mark(w, a, a.edu === 2 ? 'A obtenu son bac' : 'A quitté l’école sans diplôme');
    remember(w, a, a.edu === 2 ? 'A obtenu son bac' : 'Entre dans la vie active sans le bac', a.edu === 2 ? 16 : -4);
    if (c.school === 'trades' && r.chance(0.7)) a.tr.con = clamp(a.tr.con + 6);
  }
  if (
    age === 22 &&
    a.edu === 2 &&
    !a.job &&
    w.of(c.id, 'univ').some((u) => u.on) &&
    r.chance(c.school === 'science' ? 0.85 : 0.6)
  ) {
    a.edu = 3;
    mark(w, a, 'Diplôme universitaire');
    remember(w, a, 'Diplôme universitaire en poche', 22);
  }
  // Leaving the family home
  if (age >= 21 && age < 30 && a.home && a.parents.some((p) => w.agents.get(p)?.home === a.home) && r.chance(0.5)) {
    const v = freeHome(w, c, 1, a);
    if (v && v.id !== a.home) {
      setHome(w, a, v);
      remember(w, a, 'Premier logement à soi', 15);
    }
  }
}
export function die(w: World, c: City, a: Agent, why: string) {
  // Somewhere to go and remember: grief weighs a quarter less.
  const rest = w.of(c.id, 'cemetery').some((b) => b.on) ? 0.75 : 1;
  for (const id of [a.partner, ...a.kids, ...a.parents]) {
    const k = w.agents.get(id);
    if (!k) continue;
    mark(w, k, `Décès de ${w.name(a)}`);
    remember(w, k, `Décès de ${w.name(a)}`, -38 * rest);
  }
  for (const [id, v] of a.friends)
    if (v > 45) {
      const k = w.agents.get(id);
      if (k) remember(w, k, `Décès de ${w.name(a)}, un proche`, -16 * rest);
    }
  c.flows.died++;
  c.flows.years += w.age(a);
  if (a.id === c.boss) c.boss = 0;
  if (a.id === c.mayorAgent) {
    w.say(c.id, 'politics', `${c.name} pleure ${w.name(a)}, maire en exercice`, { big: true });
    c.mayorAgent = 0;
    c.electionDay = Math.min(c.electionDay, w.day + 11);
  } else if (a.id === c.deputy.agent) c.deputy.agent = 0;
  else if (w.rng.chance(0.05)) w.say(c.id, 'life', `${w.name(a)} s’éteint à ${w.age(a)} ans (${why})`);
  c.candidates = c.candidates.filter((k) => k.id !== a.id);
  removeAgent(w, a);
}
/** Trust in the mayor: lived results + affinity with their policies + memories. */
function trust(w: World, c: City, a: Agent, i: number, tax: number) {
  if (w.age(a) < 16) return;
  let pol = 0;
  for (const p of c.policies) {
    const v = POLICIES[p].vec;
    for (const k in v)
      pol +=
        (a.op[['eco', 'security', 'social', 'tradition', 'liberty'].indexOf(k)] * (v as Record<string, number>)[k]) /
        100;
  }
  // The rules above the laws: everybody has an opinion on them too.
  pol += affinity(c, a);
  const sv = SCHOOLS[c.school].vec;
  for (const k in sv)
    pol +=
      (a.op[['eco', 'security', 'social', 'tradition', 'liberty'].indexOf(k)] * (sv as Record<string, number>)[k]) /
      160;
  const st = STYLES[c.plu.style].vec;
  for (const k in st)
    pol +=
      (a.op[['eco', 'security', 'social', 'tradition', 'liberty'].indexOf(k)] * (st as Record<string, number>)[k]) /
      150;
  const cov = w.cover,
    serv = (cov.health[i] + cov.police[i] + cov.edu[i] + cov.fire[i]) / 400;
  // Affinity with the (NPC) mayor's ideas, and wear of power.
  if (!c.player) {
    const p = c.persona,
      m = [p.eco, p.security, p.social, p.tradition, p.liberty];
    for (let k = 0; k < 5; k++) pol += (a.op[k] * m[k]) / 130;
  }
  const wear = Math.min(16, (w.day - c.mandateStart + (c.mandate - 1) * 96) * 0.045) * lever(c, 'wear');
  const target = clamp(
    49 -
      wear +
      (a.mood - 55) * 0.6 +
      clamp((pol + localFeel(w, a, i)) * 0.24, -20, 20) -
      (tax - 9) * 1.7 * (1 + a.op[4] / 200) +
      (serv - 0.45) * 16 -
      (a.job || w.age(a) >= RETIRE || w.age(a) < 20 ? 0 : 7) -
      w.danger[i] * 0.1 * (1 + a.op[1] / 150) -
      (a.home ? w.nuisance[i] * 0.16 : 0) +
      c.boost -
      c.scandals * 3 +
      // Portraits on every wall convince those who read little.
      (c.policies.includes('cult') ? 6 - a.edu * 2.5 : 0) +
      (c.policies.includes('freePress') ? 2 : 0) +
      lever(c, 'trust') -
      (a.rum.length ? doubt(w, a) : 0) +
      swayed(w, c, a),
  );
  a.trust += (target - a.trust) * 0.1;
}

export function freeHome(w: World, c: City, need: number, a?: Agent): Building | null {
  let best: Building | null = null,
    bs = -1e9;
  for (const b of w.of(c.id, 'res')) {
    const free = w.cap(b) - b.res.length;
    if (free < need || !b.on || (a && b.ask > budgetOf(w, a) * 1.6)) continue;
    const s =
      (a ? appeal(w, a, b) : w.value[w.cellOf(b)] - b.ask) +
      w.rng.range(0, 14) -
      (free - need) * 0.4 -
      (a?.job ? Math.min(25, Math.abs(b.x - (w.buildings.get(a.job)?.x ?? b.x))) * 0.3 : 0);
    if (s > bs) {
      bs = s;
      best = b;
    }
  }
  return best;
}
function housing(w: World, c: City) {
  for (const a of w.people(c.id)) {
    if (a.way) continue;
    const age = w.age(a);
    if (age < ADULT) {
      if (!a.home) {
        const p = a.parents.map((q) => w.agents.get(q)).find((q) => q?.home && q.city === c.id);
        const h = p && w.buildings.get(p.home);
        if (h) setHome(w, a, h);
        else if (!a.parents.some((q) => w.agents.get(q)?.city === c.id)) {
          const v = freeHome(w, c, 1);
          if (v) setHome(w, a, v);
        }
      }
      continue;
    }
    const h = w.buildings.get(a.home),
      p = a.partner ? w.agents.get(a.partner) : undefined;
    const apart = p && p.city === c.id && p.home !== a.home;
    const crowded = h && h.res.length > w.cap(h) && w.rng.chance(0.3);
    // Rent too heavy, or means that call for something better: people move.
    const tight = h && h.ask > budgetOf(w, a) * 1.15 && !settled(w, a) && w.rng.chance(0.06);
    if (h && !apart && !crowded && !tight && !w.rng.chance(a.mood < 34 ? 0.02 : 0.004)) continue;
    const fam = household(w, a),
      // Requisitioned homes go to whoever sleeps outside, whatever the rent.
      v = freeHome(w, c, fam.length, !h && has(c, 'requisition') ? undefined : a);
    if (v) {
      for (const f of fam) if (f.home !== v.id) setHome(w, f, v);
      if (h || w.rng.chance(0.3)) remember(w, a, tight ? 'Un loyer enfin raisonnable' : 'Nouveau logement', 9);
    }
  }
}
function jobs(w: World, c: City) {
  const open: Building[] = [];
  for (const b of w.buildings.values())
    if (b.city === c.id && b.on) {
      const n = w.jobsOf(b) - b.work.length;
      for (let k = 0; k < n; k++) open.push(b);
    }
  // Natural turnover: individual resignations and dismissals.
  for (const a of w.people(c.id))
    if (a.job && a.id !== c.mayorAgent && w.rng.chance(0.004 + (a.tr.con < 30 ? 0.006 : 0))) {
      const b = w.buildings.get(a.job);
      if (b?.owner !== a.id) {
        setJob(w, a, null);
        remember(w, a, 'A perdu son emploi', -14);
      }
    }
  // Those who made it leave the mud to others, unless the place is theirs.
  for (const a of w.people(c.id)) {
    const b = a.job ? w.buildings.get(a.job) : undefined;
    if (!b || b.owner === a.id || a.id === c.mayorAgent || (a.id + w.day) % 5) continue;
    if (
      fits(
        w,
        a,
        b.type,
        rosterOf(b.type, b.lv, b.g, b.look).find((p) => p.name === a.title),
      )
    )
      continue;
    remember(w, a, `N’est plus ${a.title} : trouve mieux à faire`, 4);
    setJob(w, a, null);
    open.push(b);
  }
  if (!open.length) return;
  w.rng.shuffle(open);
  // Skilled positions first, so that doctors and teachers find their place.
  open.sort((a, b) => BUILDINGS[b.type].edu - BUILDINGS[a.type].edu);
  const seek = [...w.people(c.id)]
    .filter(
      (a) =>
        !a.job &&
        !w.stars.some((s) => s.id === a.id || s.guards.includes(a.id)) &&
        !a.way &&
        isActive(w, a) &&
        !(w.age(a) < 22 && a.edu === 2 && w.of(c.id, 'univ').length && a.tr.con > 50),
    )
    .sort((a, b) => b.edu - a.edu || a.addict - b.addict);
  for (const a of seek) {
    // A past, a passion or a former trade makes some doors more tempting than others.
    const drawn = ORIGINS[a.origin]?.drawn,
      dream = a.goal === 'star' ? ['culture', 'stadium'] : [],
      fit = open.findIndex(
        (b) =>
          BUILDINGS[b.type].edu <= a.edu && suits(w, a, b.type) && (drawn?.includes(b.type) || dream.includes(b.type)),
      ),
      k =
        fit >= 0
          ? fit
          : open.findIndex((b) => suits(w, a, b.type) && BUILDINGS[b.type].edu <= a.edu + (w.rng.chance(0.25) ? 1 : 0));
    if (k < 0) continue;
    if (!w.rng.chance(0.16 + a.edu * 0.03 + (c.school === 'trades' ? 0.06 : 0))) continue;
    setJob(w, a, open.splice(k, 1)[0]);
    if (!a.story.length || w.rng.chance(0.3)) mark(w, a, `Devient ${a.title}`);
    remember(w, a, `Embauché·e comme ${a.title}`, 12);
    if (!open.length) break;
  }
  // Ambition: an employee can take over the shop they work in.
  for (const b of w.of(c.id, 'com'))
    if (!b.owner && b.work.length) {
      const a = w.agents.get(w.rng.pick(b.work));
      if (a && a.tr.amb > 55 && a.money > 1500) {
        b.owner = a.id;
        spend(w, a, 1200);
        a.title = `à la tête de : ${tradeOf(b.type, b.lv, b.g, b.look)!.name.toLowerCase()}`;
        mark(w, a, 'A ouvert son propre commerce');
        a.wage += 20;
        remember(w, a, 'A ouvert son propre commerce', 24);
        if (w.rng.chance(0.2)) w.say(c.id, 'economy', `${w.name(a)} ouvre son commerce`, { who: a.id, x: b.x, y: b.y });
      }
    }
}
function business(w: World, c: City): number {
  const net = served(w, c, 'relay');
  let sales = 0;
  for (const t of ['com', 'ind', 'off'] as const)
    for (const b of w.of(c.id, t)) {
      const turn =
        hands(w, b) *
        64 *
        CYCLES[w.market.cycle].sales *
        (1 + (c.tariff * 0.002 - (c.tariff > 15 ? (c.tariff - 15) * 0.006 : 0))) *
        (1 + partners(w, c.id, 'trade') * 0.04) *
        regimeAt(c.rule).trade *
        lever(c, 'trade') *
        (c.policies.includes('curfew') && t === 'com' ? 0.85 : 1) *
        (net && t === 'com' ? 1.12 : 1) *
        (t !== 'com' ? 1 : local(w, w.cellOf(b), 'nightlife') ? 1.2 : local(w, w.cellOf(b), 'calm') ? 0.94 : 1);
      const exempt = local(w, w.cellOf(b), 'freeZone');
      if (!exempt) sales += turn;
      b.cash -=
        b.work.length * (24 + (exempt ? 0 : c.taxes.business * 0.9) + (c.policies.includes('minWage') ? 5 : 0)) +
        8 +
        c.mafia.power * (t === 'com' ? 0.12 : 0.03);
      const o = w.agents.get(b.owner);
      // What is a fortune for a corner shop is one good day for a factory.
      const scale = spread(b) * stacked(b);
      if (b.cash > 600 * scale && o) {
        const d = (b.cash - 600 * scale) * 0.3;
        b.cash -= d;
        // The owner and the staff are paid out of what the town spent, like everybody else.
        profit(w, o, b.work, d);
        c.till.firms -= d;
      } else if (b.cash > 1500 * scale) b.cash = 1500 * scale;
      if (b.cash < -900 * scale && w.day - b.born > 12) {
        if (o) {
          remember(w, o, 'Son commerce a fait faillite', -32);
          w.say(c.id, 'economy', `Faillite : le commerce de ${w.name(o)} ferme`, { who: o.id, x: b.x, y: b.y });
        }
        // A listed shop is kept open by its grant: it neither shrinks nor closes.
        if (b.listed) b.cash = 0;
        else if (b.lv > 1) {
          b.lv--;
          b.cash = 0;
          if (b.site?.k === 'raise') b.site = undefined;
          while (b.work.length > w.jobsOf(b)) {
            const a = w.agents.get(b.work[b.work.length - 1])!;
            setJob(w, a, null);
            remember(w, a, 'Licencié·e', -20);
          }
          w.dirtyBuildings.add(b.id);
        } else abandon(w, b);
      }
    }
  return sales;
}

export function stats(w: World, c: City) {
  const s = cityV3().society;
  let pop = 0,
    homeless = 0,
    adults = 0,
    emp = 0,
    act = 0,
    grads = 0,
    kids = 0,
    sen = 0,
    mood = 0,
    tr = 0,
    trn = 0,
    health = 0,
    cars = 0,
    jail = 0,
    school = 0,
    edu = 0,
    din = 0,
    pol = 0;
  const cov: Record<string, number> = {
    police: 0,
    fire: 0,
    health: 0,
    edu: 0,
    leisure: 0,
    green: 0,
    faith: 0,
    transit: 0,
  };
  let danger = 0,
    housed = 0;
  for (const a of w.people(c.id)) {
    const g = w.age(a);
    pop++;
    mood += a.mood;
    health += a.need.health;
    if (a.car) cars++;
    if (a.jail) {
      jail++;
      s.inmates++;
    } else if (a.way) s.wild++;
    else if (a.job) s.workers++;
    else if (g < ADULT) s.pupils++;
    else if (g >= RETIRE) s.retired++;
    else if (g < 23 && a.edu === 2) s.students++;
    else s.jobless++;
    if (a.crook || a.gang) s.crooks++;
    if (a.crook === 2 || a.crook === 4) s.dealers++;
    if (a.addict > 25) s.addicts++;
    if (g < ADULT) {
      kids++;
      if (g >= 4 && a.home && w.cover.edu[w.cellOf(w.buildings.get(a.home)!)] > 20) school++;
    } else {
      adults++;
      edu += a.edu;
      if (g >= RETIRE) sen++;
      else if (!a.jail && !a.way) {
        act++;
        if (a.edu > 1) grads++;
      }
      // Stars and their guards have a living, if not an office.
      if (a.job || (w.stars.length && w.stars.some((s) => s.id === a.id || s.guards.includes(a.id)))) emp++;
    }
    if (g >= 16) {
      tr += a.trust;
      trn++;
    }
    const h = w.buildings.get(a.home);
    if (!h) {
      if (!a.jail) homeless++;
      continue;
    }
    const i = w.cellOf(h);
    housed++;
    danger += w.danger[i];
    pol += w.pollution[i];
    din += w.noise[i];
    for (const k in cov) if (w.cover[k as ServiceKey][i] > 22) cov[k]++;
  }
  let jobsN = 0,
    cap = 0,
    land = 0;
  for (const b of w.buildings.values())
    if (b.city === c.id) {
      if (b.on) jobsN += w.jobsOf(b);
      cap += w.cap(b);
    }
  for (let i = 0; i < CELLS; i++) if (w.owner[i] === c.id + 1) land++;
  const P = Math.max(1, pop),
    seats = w.of(c.id, 'school').filter((b) => b.on).length * BUILDINGS.school.cap[0],
    pupils = Math.max(1, kids * 0.8);
  c.pop = pop;
  c.homeless = homeless;
  s.homeless = homeless;
  c.society = s;
  c.adults = adults;
  c.employed = emp;
  c.kids = kids;
  c.seniors = sen;
  c.jobs = jobsN;
  c.cap = cap;
  c.cars = cars;
  c.prisoners = jail;
  c.land = land;
  // Air conditioners appear on façades when it gets hot, faster where people have means.
  if (w.weather.kind === 'heatwave') c.ac = clamp(c.ac + 0.02 + (c.employed / Math.max(1, adults)) * 0.025, 0, 0.9);
  // A new wing holds that many more, like the ward of a hospital.
  c.prisonCap = w.of(c.id, 'prison').reduce((n, b) => n + (b.on ? Math.round(CELLS_OF_A_PRISON * vigour(b)) : 0), 0);
  c.mood = pop ? mood / P : 50;
  c.trust = trn ? tr / trn : 50;
  c.health = pop ? health / P : 80;
  c.edu = adults ? (edu / adults / 3) * 100 : 40;
  c.pollution = housed ? pol / housed : 0;
  c.noise = housed ? din / housed : 0;
  smogDaily(w, c);
  c.schooled = kids ? Math.round(100 * Math.min(1, seats / pupils) * Math.min(1, school / pupils)) : 100;
  c.crimes *= 0.86;
  c.crime +=
    (clamp(
      (c.crimes / Math.max(120, P)) * 260 +
        (housed ? danger / housed : 0) * 1.5 +
        c.gangs.reduce((s, g) => s + g.power, 0) * 0.08,
    ) -
      c.crime) *
    0.25;
  c.cover = {};
  for (const k in cov) c.cover[k as ServiceKey] = Math.round((100 * cov[k]) / Math.max(1, housed));
  let t = 0,
    tn = 0;
  for (const b of w.of(c.id, 'res'))
    if (b.road >= 0) {
      t += w.traffic[b.road] / w.carries(b.road);
      tn++;
    }
  c.traffic = clamp(tn ? (t / tn) * 40 : 0);
  // Demand: housing if the city attracts, shops and industry according to available labour.
  const empty = Math.max(0, jobsN - emp) / Math.max(14, jobsN),
    scale = 9 / (1 + pop / 160),
    free = cap - pop,
    attract = attractiveness(c),
    idle = act - emp;
  const ind = w.of(c.id, 'ind').length,
    com = w.of(c.id, 'com').length,
    off = w.of(c.id, 'off').reduce((n, b) => n + w.jobsOf(b), 0),
    res = w.of(c.id, 'res').length;
  const [shops, plants] = thirst(c);
  c.demand = [
    clamp((attract - 34) * 2 * room(w) + empty * 60 - (free / (cap + 12)) * 260 + (pop < 40 ? 45 : 0), -100, 100),
    clamp(
      18 +
        (res * 0.42 - com) * scale +
        (idle * 130) / (act + 20) -
        empty * 260 -
        (c.taxes.business - 9) * 4 +
        shops +
        lever(c, 'shops'),
      -100,
      100,
    ),
    clamp(
      14 +
        (res * 0.3 - ind) * scale +
        (idle * 150) / (act + 20) -
        empty * 260 -
        (c.taxes.business - 9) * 5 +
        plants +
        (c.policies.includes('freeZone') ? 22 : 0) +
        lever(c, 'plants'),
      -100,
      100,
    ),
    // Companies come for people with diplomas, once a town is large enough to hear of.
    P < OFFICE_POP
      ? -100
      : clamp(
          (grads * 0.45 - off) * (90 / (20 + grads * 0.45)) +
            (idle * 60) / (act + 20) -
            empty * 260 -
            (c.taxes.business - 9) * 4 +
            (served(w, c, 'relay') ? 8 : 0),
          -100,
          100,
        ),
  ];
}
/** The world fills up: immigration slows down near the population cap. */
export const room = (w: World) => clamp((1 - w.agents.size / limit(w)) * 1.6, 0, 1);
export function attractiveness(c: City) {
  const un = c.adults ? 1 - c.employed / Math.max(1, c.adults - c.seniors) : 0;
  return clamp(
    c.mood * 0.55 +
      27 +
      (regimeAt(c.rule).pull - 1) * 26 -
      un * 45 -
      c.crime * 0.22 -
      (c.taxes.income - 9) * 1.6 +
      (c.policies.includes('housingAid') ? 7 : 0) +
      lever(c, 'attract') +
      (c.pop < 60 ? 14 : 0) +
      call(c) +
      c.boost * 0.2,
  );
}

/** Share of the current and water asked for that the town can provide on an average day, whichever is scarcer. */
export function supplied(w: World, c: City): number {
  let wind = 0;
  for (const b of w.of(c.id, 'wind')) if (b.on) wind += BUILDINGS.wind.power * (CALM - gust(w));
  return Math.min((c.power[0] + wind) / Math.max(1, c.power[1]), c.water[0] / Math.max(1, c.water[1]));
}
/** What the town hears about a large site: middling, then big. */
const PLOT_NAMES = [
  ['un domaine', 'un grand ensemble'],
  ['un supermarché', 'un centre commercial'],
  ['une usine', 'un complexe industriel'],
  ['des bureaux', 'un quartier d’affaires'],
];
/** People a prison holds as built. */
const CELLS_OF_A_PRISON = 40;
/** Inhabitants from which companies open offices of their own. */
const OFFICE_POP = 150;
/** Developers build on served zones, good districts densify. */
function growth(w: World, c: City) {
  if (!c.linked) return;
  const lots: number[][] = [[], [], [], []];
  // The whole map: a city may cover it all one day.
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const i = idx(x, y);
      // A village fills at its own pace, see hamlets.ts.
      if (vacant(w, c, i) && !ofHamlet(w, i)) lots[w.zone[i] - 1].push(i);
    }
  const kept = staked(w, c),
    T = ['res', 'com', 'ind', 'off'] as const;
  // Short of current or water, sites open more rarely; far too short, none does.
  const open = clamp((supplied(w, c) - 0.85) / 0.15, 0, 1);
  if (open < 1 && c.player && c.pop > 40 && Math.max(...c.demand) > 5 && (c.cool.dry ?? 0) <= w.day) {
    c.cool.dry = w.day + 6;
    const dry = c.water[0] / Math.max(1, c.water[1]) < c.power[0] / Math.max(1, c.power[1]);
    w.say(
      c.id,
      'city',
      dry
        ? `Les chantiers attendent : l’eau manque à ${c.name}`
        : `Les chantiers attendent : le courant manque à ${c.name}`,
      { x: c.x, y: c.y },
    );
  }
  for (let z = 0; z < T.length; z++) {
    if (c.demand[z] <= 0 || !w.rng.chance(open)) continue;
    let n = 1 + Math.floor((c.demand[z] / 100) * (3 + c.pop / 70)) + (c.pop < 40 && z === 0 ? 2 : 0);
    if (z === 2 && c.policies.includes('freeZone')) n++;
    // Builders go where their property is safe.
    const safe = lever(c, 'lots');
    if (safe && w.rng.chance(Math.abs(safe))) n += Math.sign(safe);
    const l = lots[z]
      .filter(
        (i) =>
          !kept.has(i) &&
          w.roadBeside(cx(i), cy(i), 1) >= 0 &&
          !(z === 2 && (local(w, i, 'noFactory') || ceiling(w, c, cx(i), cy(i), 1) < 9)),
      )
      .map((i) => [
        i,
        (z === 2 ? -w.value[i] * 0.2 : w.value[i] * 0.5) +
          (z && local(w, i, 'freeZone') ? 40 : 0) -
          (!z && local(w, i, 'rentCap') ? 14 : 0) -
          Math.hypot(cx(i) - c.x, cy(i) - c.y) * 1.6 +
          w.rng.range(0, 14),
      ])
      .sort((a, b) => b[1] - a[1]);
    // Derelict buildings in good districts are bought back first.
    const ruin = [...w.buildings.values()].find((b) => b.city === c.id && b.dead && b.type === T[z] && b.wild < 60);
    if (ruin && c.demand[z] > 12 && w.rng.chance(0.25)) {
      restore(w, ruin);
      n--;
    }
    // Garden-city rule: some lots become squares at the developer's expense.
    if (z === 0 && c.policies.includes('rentCap') && w.rng.chance(0.3)) n--;
    // Land away from the street waits for a track. One a day per kind of zone: the heart fills after the edge.
    if (l.length < n + 3 && lots[z].length > l.length) openTrack(w, c, z, (i) => kept.has(i));
    for (const [i] of l) {
      if (n-- <= 0) break;
      // A larger plot may have taken this ground a moment ago.
      if (!vacant(w, c, i)) {
        n++;
        continue;
      }
      if (z === 0 && c.pop > 60 && w.rng.chance(c.plu.green * 0.025)) {
        const b = w.addBuilding(c.id, 'park', cx(i), cy(i));
        b.look = furnish(w, c, b);
        continue;
      }
      // A family with means builds its own house; otherwise a developer decides what sells here.
      const owner = !z && w.rng.chance(0.35) ? selfBuilder(w, c, i) : null;
      let size = wanted(w, c, z, i, owner),
        at = i;
      for (; size > 1; size--) {
        at = plotAt(w, c, i, size, (j) => kept.has(j));
        if (at >= 0) break;
      }
      if (size < 2) {
        if (steep(w, cx(i), cy(i), 1)) continue;
        at = i;
      }
      const b = w.addBuilding(c.id, T[z], cx(at), cy(at), size);
      if (size > 1) {
        // One large plot answers the demand of several.
        n -= size - 1;
        if (!owner) {
          if (!z)
            b.lv =
              Math.min(allowed(w, c, b.x, b.y, b.n), storeys(c), ceiling(w, c, b.x, b.y, b.n)) > 2 &&
              towers(w, c, T[z], b.x, b.y, b.n, b.id)
                ? 3
                : 2;
          Object.assign(b, w.design(c.id, T[z], b.lv, size, floorsAt(w, b.x, b.y, size)));
        }
        b.ready = w.divine ? 0 : w.tick + siteTicks(b);
        if (size > 2 || z)
          w.say(c.id, 'economy', `Le chantier commence : ${PLOT_NAMES[z][size > 2 ? 1 : 0]}`, { x: b.x, y: b.y });
      }
      if (z) continue;
      if (owner) oneOff(b);
      else joinEstate(b, w.buildings.values());
      b.q = size > 1 && !owner ? Math.min(1, gradeFor(w, c, i)) : gradeFor(w, c, i, owner ?? undefined);
      if (owner) {
        spend(w, owner, landPrice(w, i, c.realty.index) * size * size + (2600 + b.q * 1400) * (size > 1 ? 1.5 : 1));
        b.owner = owner.id;
        owner.owns.push(b.id);
        c.realty.sales++;
        mark(w, owner, b.q === 3 ? 'A fait construire une villa' : 'A fait construire sa maison');
      }
    }
    if (c.demand[z] > 6 && c.pop > 90 && w.rng.chance(l.length > 5 ? 0.4 : 0.85)) {
      const up = w
        .of(c.id, T[z])
        .filter(
          (b) =>
            b.on &&
            !(b.lv > 1 && local(w, w.cellOf(b), 'heritage')) &&
            !ofHamlet(w, w.cellOf(b)) &&
            w.day - b.born > 8 &&
            !stuck(w, c, b),
        );
      if (up.length) {
        // Developers go first where they are allowed to build high.
        const far = (b: Building) => Math.hypot(b.x - c.x, b.y - c.y) - (local(w, w.cellOf(b), 'towers') ? 60 : 0);
        up.sort((a, b) => far(a) - far(b));
        const b = up[w.rng.int(0, Math.min(up.length - 1, 7))];
        // The mayor may want to sign large permits personally.
        if (c.player && (c.permits === 2 || (c.permits === 1 && b.lv > 1))) openFile(w, c, 'tower', b.id);
        else upgrade(w, b);
      }
    }
  }
}
/** Hard limit of the machine (MAX_AGENTS), softened by the world option. */
export const limit = (w: World) => Math.min(w.opts.people, Math.max(LIMITS.maxAgents, 0));
export const LIMITS = { maxAgents: 60000 };
/** A town that once had so many people, and has almost none left, is dying: see `agesDaily`. */
export const GHOST = 120;
function migration(w: World, c: City) {
  const free = c.cap - c.pop,
    att = attractiveness(c),
    r = w.rng,
    gate = c.policies.includes('closed') ? 0.3 : c.policies.includes('asylum') ? 1.35 : 1;
  // The very first settlers do not read statistics: empty houses are enough for them.
  const ghost = c.pop < 40 && c.peak >= GHOST,
    // Nobody is a pioneer in a town that others have just fled: whoever comes there has read the statistics.
    young = c.pop < 40 && !ghost,
    // Around a lone cabin people settle one family at a time, and not every day.
    slow = w.day - (c.cool.lone ?? -99) < 24;
  if (c.linked && free > 2 && (young || (c.demand[0] > -45 && att > 30)) && w.agents.size < limit(w)) {
    if (ghost && !r.chance(clamp((att - 40) / 60, 0, 1))) return departures(w, c);
    let n = Math.min(Math.ceil(free / 4), Math.max(0, Math.floor((att - 30) / 10 + c.pop / 160 + r.next()))); // families per day
    n = Math.max(
      w.opts.immigration ? (young ? (slow ? (r.chance(0.6) ? 1 : 0) : 4) : c.pop < 140 && att > 45 ? 2 : 0) : 0,
      Math.round((n * room(w) + r.next() * 0.4) * w.opts.immigration * surge(w) * gate),
    ); // pioneers always come
    // Whoever hires is heard far away: most of those who come already have a job waiting.
    const posts = young ? [] : w.rng.shuffle(openings(w, c));
    while (n-- > 0) family(w, c, r.chance(0.7) ? posts.pop() : undefined);
  }
  departures(w, c);
}
/** One entry for each post that nobody holds. */
const openings = (w: World, c: City): Building[] =>
  [...w.buildings.values()].flatMap((b) =>
    b.city === c.id && b.on ? Array<Building>(Math.max(0, w.jobsOf(b) - b.work.length)).fill(b) : [],
  );
/**
 * Many follow somebody they love: a son who joined the town, the parents who stayed there. Finds who among a few people
 * could be a parent or a child of `a`, and ties them. Returns that person.
 */
function tie(w: World, c: City, a: Agent): Agent | undefined {
  const r = w.rng,
    homes = w.of(c.id, 'res'),
    g = w.age(a),
    apart = (old: number, young: number) => old - young >= 20 && old - young <= 42;
  for (let k = 0; k < 8 && homes.length; k++) {
    const l = r.pick(homes).res,
      x = l.length ? w.agents.get(r.pick(l)) : undefined;
    if (!x || x.city !== c.id) continue;
    const old = w.age(x),
      [up, down] = apart(old, g) && x.kids.length < 5 ? [x, a] : apart(g, old) && old >= ADULT ? [a, x] : [];
    if (!up || !down || down.parents.length) continue;
    const other = w.agents.get(up.partner);
    for (const p of [up, ...(other && w.age(other) - w.age(down) >= 18 ? [other] : [])]) {
      down.parents.push(p.id);
      p.kids.push(down.id);
    }
    a.last = x.last;
    befriend(w, a, x, 40);
    return x;
  }
  return undefined;
}
/** A family arrives from outside by road. `post`: where one of them has been hired already. */
export function family(w: World, c: City, post?: Building): Agent[] {
  const r = w.rng,
    k = r.next(),
    size = k < 0.34 ? 1 : k < 0.6 ? 2 : k < 0.85 ? 3 : 4,
    home = freeHome(w, c, size);
  if (!home) return [];
  const age = r.int(20, size === 1 ? 58 : 44),
    a = makeAgent(w, c.id, age),
    fam = [a];
  // Nobody hires a doctor who never studied.
  if (post && age >= ADULT + BUILDINGS[post.type].edu * 2)
    a.edu = Math.max(a.edu, BUILDINGS[post.type].edu) as typeof a.edu;
  if (size > 1) {
    const b = makeAgent(w, c.id, clamp(age + r.int(-6, 6), 20, 70), {
      sex: r.chance(0.93) ? ((1 - a.sex) as 0 | 1) : a.sex,
    });
    a.partner = b.id;
    b.partner = a.id;
    befriend(w, a, b, 70);
    fam.push(b);
  }
  const kin = r.chance(0.35) ? tie(w, c, a) : undefined;
  if (size > 1) {
    const b = fam[1];
    for (let q = 2; q < size; q++)
      fam.push(makeAgent(w, c.id, r.int(0, Math.min(16, Math.max(0, age - 20))), { last: a.last, parents: [a, b] }));
  }
  settle(w, c, fam);
  if (kin) mark(w, a, `Rejoint sa famille à ${c.name}`);
  const exit = w.roads.exitFor(home.road),
    from = waveMark(w);
  const hired = !!post && a.edu >= BUILDINGS[post.type].edu && suits(w, a, post.type);
  if (hired) setJob(w, a, post);
  note(c, 'in', from ? 'far' : hired ? 'work' : 'region', fam.length);
  for (const f of fam) {
    setHome(w, f, home);
    if (from) mark(w, f, from);
    mark(w, f, `Arrivée à ${c.name}`);
    remember(w, f, `Arrivée à ${c.name}`, 15);
    go(w, f, 'arrive', home, 1, exit);
  }
  if (hired) {
    mark(w, a, `Vient à ${c.name} pour un poste : ${a.title}`);
    if (c.player && r.chance(0.12))
      w.say(
        c.id,
        'life',
        `${fam.length > 1 ? `La famille ${a.last}` : w.name(a)} s’installe à ${c.name} : un poste l’attendait (${a.title})`,
        {
          who: a.id,
        },
      );
  }
  return fam;
}

/**
 * Running the town hall and helping those in need. Each newcomer costs a little more than the last up to a real town;
 * beyond, a large administration runs at a steady price, or no town would ever outgrow its own offices.
 */
export const paperwork = (pop: number) => {
  const p = Math.min(pop, BUREAU);
  return pop * 3.5 + 0.0045 * (p * p + (pop - p) * 2 * BUREAU);
};
const BUREAU = 900;

/** What a tax really brings in. */
const due = (base: number, rate: number) => ((base * rate) / 100) * (1 - evaded(rate));
function budget(w: World, c: City, sales: number, special: number) {
  const inc: Record<string, number> = {},
    exp: Record<string, number> = {};
  let wages = 0,
    val = 0;
  for (const a of w.people(c.id)) if (a.wage) wages += a.wage * (isPrivate(w, a) ? c.till.pay : 1);
  for (const b of w.buildings.values())
    if (b.city === c.id) {
      const d = BUILDINGS[b.type];
      if (b.dead) continue;
      if (d.cat === 'zone')
        val +=
          (manor(b) ? b.n * 1.6 : spread(b)) *
          b.lv *
          95 *
          (0.6 + w.value[w.cellOf(b)] / 90) *
          // A villa pays more than a council flat of the same size.
          (b.type === 'res' ? 0.88 + b.q * 0.07 : 1);
      else {
        const k = {
          energy: 'Réseaux',
          services: 'Services',
          leisure: 'Loisirs',
          order: 'Ordre public',
          economy: 'Équipements',
          defense: 'Défense',
          wonder: 'Monuments',
          marvel: 'Merveilles',
        }[d.cat as string]!;
        if (b.dead || b.firm || underConstruction(w, b)) continue;
        exp[k] =
          (exp[k] ?? 0) +
          runningCost(b, c) *
            (b.type === 'school' ? SCHOOLS[c.school].cost : b.type === 'temple' ? lever(c, 'altar') : 1);
      }
    }
  inc['Impôt sur le revenu'] = due(wages, c.taxes.income);
  inc['Taxe foncière'] = due(val, c.taxes.property) * lever(c, 'value');
  if (has(c, 'hunt')) inc['Permis de chasse'] = c.pop * 0.15;
  inc['Taxe sur les entreprises'] = due(sales, c.taxes.business);
  // The State helps young towns onto their feet, then lets go of their hand.
  inc['Dotation de l’État'] = 180 + c.pop * 1.7 + 420 * clamp(1 - c.pop / 700, 0, 1) * clamp(c.pop / 60, 0, 1);
  // Whoever was bailed out pays the State back with what it no longer receives.
  if (guarded(w, c)) inc['Dotation de l’État'] *= 0.4;
  const con = w.contracts.filter((k) => k.winner === c.id && k.days > 0);
  if (con.length) inc['Marchés remportés'] = con.reduce((s, k) => s + k.reward, 0);
  const lines = fares(w, c);
  let harbour = 0;
  for (const b of w.of(c.id, 'port')) if (b.on) harbour += hands(w, b) * 15;
  if (c.deals.in) inc['Accords entre villes'] = c.deals.in;
  if (c.deals.out) exp['Accords entre villes'] = c.deals.out;
  // Already paid when the treaties were settled: shown, not counted twice.
  c.money += c.deals.out - c.deals.in;
  c.deals = { in: 0, out: 0 };
  const old = patrimony(w, c);
  if (old.income) inc['Visites du patrimoine'] = old.income;
  if (old.cost) exp['Bâtiments classés'] = old.cost;
  if (c.realty.sales > 0.5) inc['Droits de mutation'] = c.realty.sales * 45 * c.realty.index;
  if (c.trade.exports) inc['Ventes de ressources'] = c.trade.exports;
  if (c.trade.imports) exp['Achats de ressources'] = c.trade.imports;
  if (c.trade.local) inc['Ventes aux habitants et ateliers'] = c.trade.local;
  if (c.leases) inc.Concessions = c.leases;
  const gate = customs(w, c);
  if (gate) inc['Droits de douane'] = gate;
  const gawkers = alms(w, c);
  if (gawkers) inc['Curieux de passage'] = gawkers;
  c.leases = 0;
  c.trade = { imports: 0, exports: 0, local: 0 };
  if (special > 0) inc['Recettes des établissements'] = special;
  if (harbour) inc.Port = harbour;
  if (w.fees[c.id]) inc.Stationnement = w.fees[c.id];
  w.fees[c.id] = 0;
  if (lines) inc['Trains, bateaux et avions'] = lines;
  const sky = skyIncome(w, c);
  if (sky) inc['Satellites et vols spatiaux'] = sky;
  const trucks = ownResult(w, c);
  if (trucks) (trucks > 0 ? inc : exp)['Compagnies de transport'] = Math.abs(trucks);
  if (c.gas[1] && w.of(c.id, 'gasworks').length)
    exp['Achat de gaz'] = Math.min(c.gas[0], c.gas[1]) * 0.35 * (1 - c.gasSaved);
  const arm = upkeep(w, c);
  if (arm) exp['Solde des troupes'] = arm;
  const runs = routesCost(w, c),
    around = localCost(c);
  if (runs) exp['Bus et tramways'] = runs;
  if (around) exp['Règles de quartier'] = around;
  let road = 0;
  for (let i = 0; i < CELLS; i++) if (w.road[i] && w.owner[i] === c.id + 1) road += ROAD_UPKEEP[w.road[i]];
  for (let i = 0; i < CELLS; i++)
    if (w.owner[i] === c.id + 1) {
      road += (RAIL_UPKEEP * w.rail[i]) / 2;
      // Concrete in the air costs twice as much to look after.
      if (w.span[i]) road += ROAD_UPKEEP[levelOver(w.over[i])] * 2;
    }
  // Networks under a street are part of it; those of their own need crews and clearings.
  for (let i = 0; i < CELLS; i++)
    if (w.net[i] && !w.road[i] && w.owner[i] === c.id + 1)
      for (const k of NET_KEYS) if (w.net[i] & NETS[k].bit) road += NETS[k].upkeep;
  exp['Voirie et rails'] = road;
  if (c.mended) exp['Réfection des rues'] = c.mended;
  if (c.mains.cost) exp['Entretien des réseaux'] = c.mains.cost;
  if (c.tech.cost) exp.Laboratoires = c.tech.cost;
  if (c.greens.cost) exp['Parcs et jardins'] = c.greens.cost;
  if (c.game.cost) (c.game.cost > 0 ? exp : inc)['Gardes, chasse et troupeaux'] = Math.abs(c.game.cost);
  exp['Administration et aides'] = paperwork(c.pop) * (talent(w, c, 'ledger') ? 0.9 : 1);
  if (c.money > 0 && talent(w, c, 'yield')) inc.Placements = Math.min(600, Math.max(0, c.money - owed(c)) * 0.004);
  const pol = c.policies.reduce((s, p) => s + lawCost(p, !!holding(c, p)) * c.pop, 0);
  if (pol) exp.Ordonnances = pol;
  if (c.money < 0) exp['Intérêts de la dette'] = -c.money * 0.004;
  if (c.loans.length) exp['Remboursement des emprunts'] = serviceDebt(w, c);
  if (!c.linked && !c.pop) for (const k in exp) exp[k] *= 0.3;
  for (const o of [inc, exp]) for (const k in o) o[k] = Math.round(o[k]);
  const net = Object.values(inc).reduce((a, b) => a + b, 0) - Object.values(exp).reduce((a, b) => a + b, 0);
  c.money += net;
  c.income = inc;
  c.expense = exp;
  // A debt is judged against city size: more than one day of revenue is serious.
  const dread = -Math.max(4000, Object.values(inc).reduce((a, b) => a + b, 0) * 1.1);
  if (c.money < dread) {
    c.bankruptDays++;
    if (c.bankruptDays % 24 === 1)
      w.say(c.id, 'economy', `${c.name} est en quasi-faillite, l’État s’inquiète`, { big: true });
    c.boost = Math.max(-25, c.boost - 0.8);
    if (c.money < abyss(c)) rescue(w, c);
  }
}

/** Popularity that lasts, in points of trust. */
const FAME = 12;
export function dailyCity(w: World, c: City) {
  if (w.day % DAYS_PER_YEAR === 0) turnYear(c);
  estateDaily(w, c);
  // Wide gaps between rich and poor wear out civic peace.
  c.boost -= clamp((c.gini - 0.5) * 1.2, 0, 0.5);
  housing(w, c);
  jobs(w, c);
  const sales = business(w, c),
    special = productionDaily(w, c);
  population(w, c);
  migration(w, c);
  stats(w, c);
  needsDaily(w, c);
  growth(w, c);
  listingDaily(w, c);
  budget(w, c, sales, special);
  // The way public buildings are run is felt in the streets.
  let feel = 0;
  const seen = new Set<string>();
  for (const b of w.buildings.values())
    if (b.city === c.id && b.on && b.mode && !seen.has(b.type)) {
      seen.add(b.type);
      feel += modeOf(b).mood ?? 0;
    }
  c.boost += feel - filth(c) * 0.05;
  c.boost *= 0.955;
  // Nobody stays a hero, nor a villain, for ever: beyond a few points, habit sets in quickly.
  c.boost -= (c.boost - clamp(c.boost, -FAME, FAME)) * 0.12;
  c.buzz *= 0.9;
  // The square alone does not bring a mayor down: angry people protest, and that must not feed on itself.
  c.boost += clamp(c.buzz * 0.02, -0.4, 1);
  if (w.day % 2 === 0) {
    const h = c.history;
    h.t.push(w.day);
    h.pop.push(c.pop);
    h.money.push(Math.round(c.money));
    h.trust.push(Math.round(c.trust));
    h.crime.push(Math.round(c.crime));
    h.mood.push(Math.round(c.mood));
    if (h.t.length > 480)
      for (const k of Object.keys(h) as (keyof typeof h)[]) h[k] = h[k].filter((_, i) => i % 2 === 0 || i > 360);
  }
}
