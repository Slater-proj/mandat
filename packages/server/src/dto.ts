/** Translates the internal world into what the client sees. Never expose another city's secrets here. */

import type { SagaDTO, ShapedDTO, WeatherDTO } from '@mandat/shared';
import {
  type AgentDTO,
  ARTICLE_IDS,
  BUILDINGS,
  type BuildingDTO,
  type BuildingInfoDTO,
  CHILD,
  type CityDTO,
  CLASSES,
  CRAFT_IDS,
  CROOKS,
  chargeable,
  cx,
  cy,
  type DebateDTO,
  GOALS_OF_LIFE,
  GRADES,
  HOMES,
  humourOf,
  idx,
  isTunable,
  LEASABLE,
  ledger,
  listRoom,
  type MeDTO,
  NATIVE,
  ORIGINS,
  type PersonLine,
  type PurseId,
  protoName,
  RES_NAMES,
  ROAD_CAPACITY,
  ROOTS,
  type RumourDTO,
  SHIFTS,
  type Stock,
  type TagDTO,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  temper,
  tradeOf,
  UNITS,
  type UnitKind,
  WAYS,
  type WarDTO,
  type WildDTO,
} from '@mandat/shared';
import { lore } from './sim/ages.ts';
import { shieldOf } from './sim/atom.ts';
import { bathers, beachOf } from './sim/beach.ts';
import { isAdult } from './sim/beasts.ts';
import { mercy, resentment } from './sim/bonds.ts';
import { BRAIN_ACTS } from './sim/brain.ts';
import { appetite, BUNKER, burns, coalOf } from './sim/bunkers.ts';
import { charterDTO } from './sim/charter.ts';
import { supplyLayer } from './sim/city.ts';
import { councilState, forecast } from './sim/council.ts';
import { craftsDTO, lureFor, plansFor, teacher } from './sim/crafts.ts';
import { creedsDTO } from './sim/creeds.ts';
import { crisisDTO } from './sim/crises.ts';
import { riseOf } from './sim/densify.ts';
import { kindOf } from './sim/districts.ts';
import { industryDTO, leasePrice } from './sim/economy.ts';
import { buildingPrice, classOf, landPrice, settled } from './sim/estate.ts';
import { patina, rescuePrice, workPrice } from './sim/evolve.ts';
import { feeling } from './sim/feelings.ts';
import { fileDTO, projectDTO } from './sim/files.ts';
import { creditOf, financeOf, revenue } from './sim/finance.ts';
import { attending, feastsDTO } from './sim/gatherings.ts';
import { dinnerPrice, extensionPrice, homePrice, mayorPay, quote, resale, welcome } from './sim/house.ts';
import { gameDTO } from './sim/hunting.ts';
import { loreDTO } from './sim/legends.ts';
import { listingDTO, patrimony } from './sim/listing.ts';
import { goalProgress } from './sim/lives.ts';
import { levelOf, officers, present } from './sim/marches.ts';
import { pressDTO } from './sim/media.ts';
import { helpFor } from './sim/meet.ts';
import { tight } from './sim/narrow.ts';
import { homeNeeds, needsDTO, needsLayer } from './sim/needs.ts';
import { badNeighbour } from './sim/nuisance.ts';
import { officeOf } from './sim/office.ts';
import { blastDTO, sightsDTO } from './sim/onlookers.ts';
import { parkingOf } from './sim/parking.ts';
import { plantOf, sunOf } from './sim/plants.ts';
import { purseOf, purseOfAgent } from './sim/purse.ts';
import { questDTO } from './sim/quest.ts';
import { marked } from './sim/ranger.ts';
import { heading } from './sim/regime.ts';
import { RoadNet } from './sim/roads.ts';
import { rank, salary } from './sim/roles.ts';
import { rumourLayer, told } from './sim/rumours.ts';
import { siteDTO, worksiteDTO } from './sim/sites.ts';
import { slopesOf } from './sim/ski.ts';
import { ear } from './sim/speech.ts';
import { planesDTO } from './sim/squadron.ts';
import { starsDTO } from './sim/stars.ts';
import { takingsOf } from './sim/takings.ts';
import { thought } from './sim/thoughts.ts';
import { walksOf } from './sim/trails.ts';
import { toll, unionsDTO } from './sim/unions.ts';
import { asks } from './sim/voice.ts';
import { might, slots, unitsOf } from './sim/war.ts';
import { bedsOf, isWard, patients } from './sim/wards.ts';
import { runningCost, storage } from './sim/works.ts';
import {
  type Agent,
  type Building,
  type City,
  type Debate,
  type Herd,
  type Player,
  type Rumour,
  siteTicks,
  type World,
} from './sim/world.ts';

const r = Math.round,
  r1 = (v: number) => Math.round(v * 10) / 10;
const rounded = (s: Stock) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, r(v)])) as Stock;
export const buildingDTO = (b: Building): BuildingDTO => ({
  id: b.id,
  type: b.type,
  x: b.x,
  y: b.y,
  lv: b.lv,
  v: b.v,
  city: b.city,
  on: b.on ? 1 : 0,
  fire: b.fire,
  n: b.n,
  g: b.g,
  s: b.s,
  e: b.e,
  f: b.f,
  hp: r(b.hp),
  q: b.q,
  st: b.dead ? 2 : b.why === 'En chantier' ? 1 : 0,
  w: r(b.wild),
  age: patina(b),
  ext: b.ext,
  gen: b.gen,
  m: b.mat,
  ...(b.rag && { rag: 1 as const }),
  look: b.look,
  till: b.why === 'En chantier' && !b.dead ? b.ready : 0,
  long: b.why === 'En chantier' && !b.dead ? siteTicks(b) : 0,
  ...(b.site && { site: siteDTO(b.site) }),
  ...(b.away === 1 && { down: 1 as const }),
  ...(b.listed && { l: 1 as const }),
});
/** Young of the year, drawn smaller than their parents. */
const cubs = (w: World, h: Herd) => h.m.reduce((n, m) => n + (isAdult(w, h.k, m) ? 0 : 1), 0);
export const wildDTO = (w: World): WildDTO => ({
  herds: w.herds.map((h) => ({
    i: h.id,
    k: h.k,
    x: r1(h.x),
    y: r1(h.y),
    n: h.m.length,
    c: cubs(w, h),
    s: h.s,
    f: h.f,
  })),
  crews: w.crews.map((k) => ({
    i: k.id,
    k: k.k,
    x: r1(k.x),
    y: r1(k.y),
    b: k.busy ? 1 : 0,
    ...(k.way.length > 1 && { p: RoadNet.corners(k.way) }),
    ...(k.back && { r: 1 as const }),
    h: k.base,
    o: k.call,
    w: k.staff,
    ...(k.rider && { a: k.rider }),
  })),
  planes: planesDTO(w),
  calls: w.calls.map((q) => ({
    i: q.id,
    k: q.k,
    c: q.city,
    at: q.i,
    b: q.b,
    who: q.who,
    s: q.at,
    u: q.until,
    d: q.done,
    ...(q.from !== undefined && { f: q.from }),
  })),
  marches: w.marches.map((m) => ({
    i: m.id,
    c: m.city,
    k: m.cause,
    at: m.at,
    u: m.until,
    way: m.way,
    v: m.answer,
    l: levelOf(m),
    w: w.tick < m.at ? [] : present(w, m).map((a) => a.id),
    p: officers(w, m),
    b: m.broken,
    j: m.jailed,
    s: m.union,
    ...(m.war ? { f: Math.round(m.front * 100) / 100 } : {}),
    bars: m.bars.map((b): [number, number, boolean] => [Math.round(b.s * 100) / 100, Math.round(b.hp), b.fire]),
    h: [m.hurt, m.fallen, m.cars] as [number, number, number],
  })),
  stars: starsDTO(w),
  sights: sightsDTO(w),
  gatherings: w.gatherings
    .filter((g) => w.tick >= g.at - TICKS_PER_DAY)
    .map((g) => ({
      i: g.id,
      c: g.city,
      k: g.kind,
      b: g.b,
      at: g.at,
      u: g.until,
      s: g.name,
      w: w.tick < g.at - TICKS_PER_HOUR ? [] : attending(w, g).map((a) => (w.age(a) < CHILD ? -a.id : a.id)),
      ...(g.pair.length === 1 && { o: g.pair[0] }),
      ...(g.pair.length > 1 ? { pair: [g.pair[0], g.pair[1]] as [number, number] } : {}),
      ...(g.way.length ? { way: g.way } : {}),
      ...(g.feast && { f: g.feast }),
      ...(g.sour && w.tick >= g.at && { z: g.sour }),
    })),
  squats: w.squats.map((s) => ({
    b: s.b,
    c: s.city,
    n: s.who.length,
    w: s.who.filter((id) => w.agents.get(id)?.at === s.b),
    s: s.since,
    v: s.answer,
  })),
  wrecks: w.wrecks.map((k) => k.i),
  heaps: w.heaps.map((h) => [h.x, h.y, h.a]),
  hulks: w.hulks.map((h) => ({ x: h.x, y: h.y, a: h.a, k: h.k, s: h.at })),
  flood: w.flood,
  dry: r(w.dry),
  snow: r(w.snowpack),
  ice: Math.round(w.ice * 100),
  ruins: w.ruins.map(({ day, ...q }) => ({ ...q, w: r(q.w), age: w.day - day })),
  hamlets: w.hamlets.map(({ since: _, ...h }) => ({ ...h, city: w.owner[idx(h.x, h.y)] - 1 })),
  lore: loreDTO(w),
  heat: [...w.heat].flatMap(([i, h]) => [i, Math.max(1, Math.ceil(h))]),
});
/** The forecast travels as hours from now: only the server knows what time it is in the sky. */
export const weatherDTO = (w: World): WeatherDTO => ({
  kind: w.weather.kind,
  temp: w.weather.temp,
  wind: Math.round(w.weather.wind * 100) / 100,
  dir: w.weather.dir,
  next: w.weather.next.map(([k, at]) => [k, Math.max(0, Math.round((at - w.tick) / TICKS_PER_HOUR))]),
});
export const warsDTO = (w: World): WarDTO[] =>
  w.wars.map((k) => ({
    id: k.id,
    a: k.a,
    b: k.b,
    goal: k.goal,
    start: k.start,
    fatigue: [r(k.fatigue[0]), r(k.fatigue[1])],
    land: k.land,
    dead: k.dead,
    losses: k.losses,
  }));
export function trend(c: City, tick = 0): string {
  if (!c.founded) return 'Site vierge';
  if (!c.linked) return 'Isolée du monde';
  if (tick < c.alert) return 'Sous les bombes';
  if (c.crises.length) return 'Sous tension';
  if (c.candidates.length) return 'En campagne';
  if (c.money < 0) return 'Endettée';
  if (c.crime > 30) return 'Dangereuse';
  if (c.mafia.power > 45) return 'Sous influence';
  if (c.trust < 35) return 'En colère';
  if (c.mood > 68) return 'Heureuse';
  if (c.demand[0] > 40) return 'En plein essor';
  return 'Stable';
}
const debateDTO = (d: Debate): DebateDTO => ({ rival: d.rival, rounds: d.rounds, i: d.i, gain: d.gain });
/** What everybody repeats is public. Whether it is true, only the mayor knows. */
function rumourDTO(w: World, q: Rumour, own: boolean): RumourDTO {
  const s = q.traced ? w.agents.get(q.from) : undefined;
  return {
    id: q.id,
    kind: q.kind,
    text: told(q, q.ver),
    heard: q.heard,
    believe: q.bel,
    days: w.day - q.day,
    curve: q.curve,
    ...(own && !q.target
      ? { used: q.used, real: q.real, ...(s ? { source: [s.id, w.name(s)] as [number, string] } : {}) }
      : {}),
  };
}
export const sagaDTO = (w: World): SagaDTO => ({
  era: w.era.k,
  since: w.era.since,
  log: w.era.log,
  dim: Math.round(w.dim),
  lost: w.lost,
  firsts: w.firsts,
  salvos: w.salvos,
});
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0),
  knack = (w: World, id: number): PurseId => {
    const a = w.agents.get(id);
    return a ? purseOfAgent(a) : 'steady';
  },
  /** Nobody introduces themselves as a crook: that way of handling money stays blank until a scandal. */
  plain = (k: PurseId, known: boolean): PurseId | '' => (k === 'crooked' && !known ? '' : k);
export function cityDTO(w: World, c: City, p: Player | null, hist: boolean): CityDTO {
  const f = [0, 0, 0, 0],
    op = [0, 0, 0, 0, 0];
  let n = 0;
  for (const a of w.people(c.id)) {
    f[a.faith]++;
    for (let i = 0; i < 5; i++) op[i] += a.op[i];
    n++;
  }
  const own = !!p && c.player === p.id,
    sand = c.founded ? beachOf(w, c) : null,
    slopes = c.founded ? slopesOf(w, c) : [];
  const o: CityDTO = {
    id: c.id,
    name: c.name,
    x: c.x,
    y: c.y,
    mayor: c.mayorName,
    mayorPlayer: c.player > 0,
    founded: c.founded,
    linked: c.linked,
    matter: c.matter,
    swept: c.policies.includes('snowplows'),
    beach: sand && {
      x: cx(sand.road),
      y: cy(sand.road),
      cells: sand.cells,
      q: sand.q,
      why: sand.why,
      guests: bathers(w, c),
    },
    trails: (c.founded ? walksOf(w, c) : []).map(({ b, path, half, goal, x, y, name, seen }) => ({
      b,
      path,
      half,
      goal,
      x,
      y,
      name,
      seen,
    })),
    slopes: slopes.map((s) => ({
      b: s.b,
      x: s.peak.x,
      y: s.peak.y,
      run: s.run,
      snow: Math.round(s.snow * 100),
      m: s.mode,
      seen: s.seen,
    })),
    pop: c.pop,
    homeless: c.homeless,
    adults: c.adults,
    employed: c.employed,
    unemployment: c.adults ? r(100 * (1 - c.employed / Math.max(1, c.adults - c.seniors))) : 0,
    kids: c.kids,
    seniors: c.seniors,
    vacancy: Math.max(0, c.cap - c.pop),
    jobs: c.jobs,
    mood: r(c.mood),
    trust: r(c.trust),
    crime: r(c.crime),
    pollution: r(c.pollution),
    edu: r(c.edu),
    health: r(c.health),
    traffic: r(c.traffic),
    parking: parkingOf(w, c),
    cars: c.cars,
    money: r(c.money),
    income: c.income,
    expense: c.expense,
    taxes: c.taxes,
    policies: c.policies,
    school: c.school,
    schooled: c.schooled,
    cover: c.cover,
    power: c.power,
    ...(sunOf(w, c) && { sun: sunOf(w, c) }),
    water: c.water,
    gas: c.gas,
    air: c.air,
    river: r(c.river),
    noise: r(c.noise),
    smog: c.smog,
    fete: c.fete,
    demand: c.demand.map(r) as [number, number, number, number],
    prison: [c.prisoners, c.prisonCap],
    mafia: { name: c.mafia.name, power: r(c.mafia.power) },
    gangs: c.gangs.map((g) => ({
      id: g.id,
      name: g.name,
      members: g.members.length,
      power: r(g.power),
      x: g.x,
      y: g.y,
    })),
    faiths: f,
    opinions: op.map((x) => r(x / Math.max(1, n))),
    election: {
      day: c.electionDay,
      campaign: c.candidates.length > 0,
      candidates: c.candidates.map((k) => ({
        id: k.id,
        name: k.name,
        promises: k.promises,
        poll: k.poll,
        purse: k.player ? '' : plain(knack(w, k.id), false),
        player: k.player > 0,
        incumbent: k.player ? k.player === c.player : !c.player && k.id === c.mayorAgent,
        you: !!p && k.player === p.id,
        ...(p && k.player === p.id && c.debate?.cand === k.id ? { debate: debateDTO(c.debate) } : {}),
      })),
    },
    promises: c.promises,
    mandate: c.mandate,
    land: c.land,
    relations: c.relations.map(r),
    trend: trend(c, w.tick),
    plu: c.plu,
    roadworks: c.roadworks,
    duty: c.duty,
    sos: { ...c.sos, wait: r1(c.sos.wait) },
    streets: c.streets,
    mended: c.mended,
    mains: { care: c.mains.care, state: c.mains.state, cost: c.mains.cost },
    woods: { plant: c.woods.plant, bare: c.woods.bare, kept: c.woods.kept, grown: c.woods.grown, marked: marked(c) },
    greens: { ...c.greens, pruned: r(c.greens.pruned), leaves: r(c.greens.leaves) },
    game: gameDTO(w, c),
    unions: unionsDTO(w, c),
    creeds: creedsDTO(w, c),
    feasts: feastsDTO(w, c),
    press: pressDTO(w, c, !!p && (c.player === p.id || p.admin)),
    stoppage: c.stoppage ? { u: c.stoppage.u, day: c.stoppage.day, ...toll(w, c) } : null,
    nature: c.nature,
    tech: { ...c.tech, pts: r(c.tech.pts) },
    crafts: craftsDTO(w, c),
    army: Object.fromEntries((Object.keys(UNITS) as UnitKind[]).map((k) => [k, 0])) as Record<UnitKind, number>,
    might: r(might(w, c.id)),
    age: c.age,
    best: c.best,
    lore: lore(c),
    witness: Math.round(c.witness * 100),
    heads: c.heads,
    pariah: Math.max(0, c.pariah - w.day),
    orbit: c.orbit,
    allies: c.allies,
    folk: c.folk,
    mind: c.player ? '' : c.mind,
    purse: c.player ? '' : plain(purseOf(w, c), c.scandals > 0),
    ledger: ledger(c.money, revenue(c), sum(c.income) - sum(c.expense)),
    guarded: Math.max(0, (c.cool.tutelage ?? 0) - w.day),
    tales: c.tales,
    feuds: c.feuds.map((f) => ({ ...f, heat: r(c.rancor[f.city]) })),
    bond: c.bond && {
      ...c.bond,
      unrest: r(c.bond.unrest),
      paid: r(c.bond.paid),
      trend: Math.round(resentment(w, c) * 100) / 100,
      mercy: Math.round(mercy(w, c) * 100),
    },
    roots: Math.max(0, ROOTS - (w.day - c.since)),
    shelter: c.shelter,
    rule: r(c.rule),
    lean: r(heading(w, c)),
    dissent: r(c.dissent),
    stock: rounded(c.stock),
    storage: storage(w, c),
    made: rounded(c.made),
    used: rounded(c.used),
    prices: w.prices,
    sealed: c.sealed,
    bio: r(c.bio),
    measures: c.measures,
    realty: { ...c.realty, index: Math.round(c.realty.index * 100) / 100, rent: r1(c.realty.rent) },
    credit: creditOf(w, c),
    quarters: c.quarters,
    routes: w.routes.filter((q) => q.city === c.id).map(({ now: _n, live: _l, day: _d, ...q }) => q),
    vision: c.vision,
    gini: c.gini,
    till: [Math.round((c.till.pay || 1) * 100), Math.round(c.till.aid * 100)],
    classes: c.classes,
    needs: needsDTO(c),
    heirlooms: c.heirlooms,
    heritage: { room: listRoom(c.pop), ...patrimony(w, c) },
    waste: r(c.waste),
    handled: c.handled,
    drugs: r(c.drugs),
    ac: Math.round(c.ac * 100) / 100,
    society: c.society,
    paper: c.papers[0]?.n ?? 0,
    rumours: w.rumours.filter((q) => q.city === c.id && q.heard > 0).map((q) => rumourDTO(w, q, own)),
    council: {
      seats: c.council.map((s) => {
        const a = w.agents.get(s.id);
        return { id: s.id, name: a ? w.name(a) : 'Siège vacant', group: s.g, trust: r(a?.trust ?? 0) };
      }),
      ...(own ? { votes: forecast(w, c), ...councilState(w, c) } : {}),
    },
    charter: charterDTO(w, c, own, ARTICLE_IDS, () => ear(w, c)),
    culture: { lessons: c.lessons, steps: c.brain.steps, error: r(c.brain.err * 1000) / 1000 },
  };
  // Other cities' submarines stay secret.
  for (const u of unitsOf(w, c.id)) if (u.k !== 'sub' || (p && c.player === p.id)) o.army[u.k]++;
  if (hist) {
    o.history = c.history;
    o.annals = c.annals;
  }
  if (p && c.player === p.id)
    o.mine = {
      soil: r(c.soil),
      focus: c.focus,
      plans: Object.fromEntries(
        CRAFT_IDS.map((k) => [k, [plansFor(w, c, k), teacher(w, c, k)?.id ?? -1]]),
      ) as NonNullable<CityDTO['mine']>['plans'],
      lures: CRAFT_IDS.flatMap((k) =>
        w.cities.flatMap((q) => (q !== c && q.masters[k] ? [{ k, city: q.id, price: lureFor(w, c, q, k) }] : [])),
      ),
      lureDay: Math.max(0, (c.cool.poach ?? 0) - w.day),
      stance: c.stance,
      rally: c.rally,
      mines: c.mines,
      forge: c.forge,
      answer: c.answer,
      shield: Math.round(shieldOf(w, c) * 100),
      slots: slots(w, c),
      queue: c.queue.map((q) => ({
        id: q.id,
        k: q.k,
        base: q.base,
        done: r(100 * (1 - q.left / UNITS[q.k].hours)),
      })),
      posture: c.general.plan.k,
      odds: c.general.plan.odds,
      finance: financeOf(w, c),
      industry: industryDTO(w, c),
      secret: r(c.secret),
      dirt: r(c.dirt),
      pact: c.mafia.pact,
      permits: c.permits,
      tender: c.tender,
      files: c.files.map((f) => fileDTO(w, c, f)),
      projects: c.projects.map(projectDTO),
      tight: tight(w, c),
      crises: c.crises.map((k) => crisisDTO(c, k)),
      deputy: { ...c.deputy, purse: plain(knack(w, c.deputy.agent), c.deputy.honesty < 30 && c.dirt > 20) },
      cooldowns: Object.fromEntries(
        Object.entries(c.cool)
          .filter(([k]) => k.startsWith(`${p.id}:`))
          .map(([k, v]) => [k.split(':')[1], Math.max(0, v - w.day)]),
      ),
    };
  return o;
}
export const meDTO = (w: World, p: Player, canLapse = false): MeDTO => ({
  id: p.id,
  name: p.name,
  // Who watches holds no office on screen. Their town waits for them, run by the deputy.
  city: p.mode === 'watch' ? -1 : p.city,
  seat: p.mode === 'watch' ? p.city : -1,
  fresh: p.fresh,
  reputation: r(p.reputation),
  terms: p.terms,
  candidate: w.cities.find((c) => c.candidates.some((k) => k.player === p.id))?.id ?? -1,
  anchor: w.cities.map((c) => r(p.anchor[c.id] ?? 0)),
  home: p.home,
  job: p.job,
  fund: r(p.fund),
  ban: Math.max(0, p.ban - w.day),
  cooldowns: Object.fromEntries(Object.entries(p.cool).map(([k, v]) => [k, Math.max(0, v - w.day)])),
  canLapse,
  rank: rank(p),
  xp: p.xp[p.job] ?? 0,
  shops: p.shops,
  mode: p.mode,
  house: p.house,
  prices: housePrices(w, p),
  host: p.admin,
  canTake: w.opts.takeover > 0 && p.city < 0,
  quest: p.mode === 'watch' || p.mode === 'god' ? null : questDTO(w, p),
  medals: p.medals,
  feats: p.feats,
  album: p.album,
  fame: p.fame,
  talents: p.talents,
});
/** Property prices where the player lives. */
function housePrices(w: World, p: Player) {
  const c = w.cities[p.city >= 0 ? p.city : p.home] ?? w.cities[0];
  return {
    homes: HOMES.map((_, i) => homePrice(c, i)),
    extend: p.house.city >= 0 ? extensionPrice(w.cities[p.house.city], p.house) : 0,
    resale: p.house.city >= 0 ? resale(w, p.house) : 0,
    pay: p.city >= 0 ? mayorPay(w.cities[p.city]) : r(salary(w, p)),
    decor: quote(p),
    dinner: [dinnerPrice(p.house), r(welcome(p.house))] as [number, number],
  };
}
const line = (w: World, a: Agent): PersonLine => {
  const g = w.age(a),
    c = w.cities[a.city];
  return {
    id: a.id,
    name: w.name(a),
    age: g,
    job:
      a.title ||
      (g < 3
        ? 'en bas âge'
        : g < 18
          ? 'élève'
          : g >= 64
            ? 'à la retraite'
            : g < 23 && a.edu === 2 && !a.job
              ? 'étudiant·e'
              : 'sans emploi'),
    mood: r(a.mood),
    tag:
      a.id === c.mayorAgent
        ? 'maire'
        : a.id === c.deputy.agent
          ? 'bras droit'
          : c.candidates.some((k) => k.id === a.id)
            ? 'candidat·e'
            : a.jail
              ? 'en prison'
              : a.crook
                ? CROOKS[a.crook]
                : a.way
                  ? WAYS[a.way]
                  : a.addict > 40
                    ? 'dépendant·e'
                    : a.gang
                      ? 'gang'
                      : a.home
                        ? ''
                        : 'sans-abri',
  };
};
/** What shows when the mouse rests on somebody. */
export function tagDTO(w: World, a: Agent | undefined): TagDTO | null {
  if (!a) return null;
  const b = w.buildings.get(a.at);
  return {
    id: a.id,
    name: w.name(a),
    age: w.age(a),
    job: line(w, a).job,
    act: a.act,
    at: a.at,
    home: a.home,
    place: b ? name(b) : 'Dehors',
    jail: a.jail > 0,
    shift: a.job ? `${SHIFTS[a.shift]} h` : '',
  };
}
export function agentDTO(w: World, a: Agent | undefined): AgentDTO | null {
  if (!a) return null;
  const nm = (id: number): [number, string] => {
      const q = w.agents.get(id);
      return q ? [id, w.name(q)] : [0, 'Disparu·e'];
    },
    b = w.buildings.get(a.at),
    l = line(w, a),
    feel = feeling(w, a);
  return {
    id: a.id,
    name: w.name(a),
    sex: a.sex,
    age: w.age(a),
    city: a.city,
    job: l.job,
    wage: a.wage,
    work: a.job,
    home: a.home,
    edu: a.edu,
    money: r(a.money),
    car: a.car,
    faith: a.faith,
    devotion: a.devotion,
    hobby: a.hobby,
    act: a.act,
    place: b ? name(b) : 'Dehors',
    at: a.at,
    needs: Object.fromEntries(Object.entries(a.need).map(([k, v]) => [k, r(v)])),
    mood: r(a.mood),
    trust: r(a.trust),
    op: a.op.map(r),
    traits: Object.fromEntries(Object.entries(a.tr).map(([k, v]) => [k, r(v)])),
    why: a.why,
    thought: thought(w, a),
    feel: feel.key,
    feelWhy: feel.why,
    asks: asks(w, a),
    help: helpFor(w, a),
    met: a.mem.some((m) => m.d === w.day && m.t.startsWith('Le maire ')),
    mem: [...a.mem].reverse(),
    partner: a.partner ? nm(a.partner) : null,
    kids: a.kids.map(nm).filter((x) => x[0]),
    parents: a.parents.map(nm).filter((x) => x[0]),
    friends: a.friends.filter((f) => w.agents.has(f[0])).map((f) => [...nm(f[0]), r(f[1])] as [number, string, number]),
    habits: a.hab
      .map((v, i) => [BRAIN_ACTS[i] as string, v] as [string, number])
      .filter((x) => Math.abs(x[1]) > 0.8)
      .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
      .slice(0, 5),
    gang: w.cities[a.city].gangs.find((g) => g.id === a.gang)?.name ?? '',
    jail: a.jail > 0,
    record: a.record,
    alive: true,
    vote: w.cities[a.city].candidates.length ? a.vote : '',
    ballot: a.ballot,
    origin: a.origin < 0 ? NATIVE : ORIGINS[a.origin].text,
    story: a.story,
    klass: CLASSES[classOf(w, a)],
    owns: a.owns.length + (settled(w, a) && !a.owns.includes(a.home) ? 1 : 0),
    loan: r(a.loan ?? 0),
    rent: r(w.buildings.get(a.home)?.ask ?? 0),
    goal: a.goal ? GOALS_OF_LIFE[a.goal] : '',
    goalPct: r(goalProgress(w, a)),
    temper: temper(a.tr),
    humour: humourOf(a.id, a.tr),
    crook: CROOKS[a.crook],
    way: a.way ? WAYS[a.way] : '',
    addict: r(a.addict),
    shift: a.job ? `${SHIFTS[a.shift]} h – ${(SHIFTS[a.shift] + 8) % 24} h` : '',
  };
}
export const name = (b: Building) =>
  tradeOf(b.type, b.lv, b.g, b.look)?.name ??
  (b.type === 'proto' && b.look ? protoName(b.look) : null) ??
  (b.type === 'res' ? RES_NAMES : null)?.[b.lv - 1] ??
  BUILDINGS[b.type].name;
export function buildingInfo(w: World, b: Building | undefined): BuildingInfoDTO | null {
  if (!b) return null;
  const L = (ids: number[]) =>
      ids
        .map((i) => w.agents.get(i)!)
        .filter(Boolean)
        .map((a) => line(w, a)),
    o = w.agents.get(b.owner),
    i = w.cellOf(b);
  return {
    id: b.id,
    type: b.type,
    name: name(b),
    city: b.city,
    lv: b.lv,
    on: b.on,
    why: b.fire ? 'En feu !' : b.why,
    grade: b.type === 'res' ? GRADES[b.q] : '',
    district: b.type === 'res' ? kindOf(w, i) : '',
    beside: b.type === 'res' ? (badNeighbour(w, i) ?? null) : null,
    rent: r(b.ask),
    price: BUILDINGS[b.type].cat === 'zone' ? buildingPrice(w, b) : 0,
    mode: b.mode,
    fund: b.fund,
    shut: b.shut,
    tunable: isTunable(b.type) && !b.dead && !b.firm,
    output: b.out,
    plant: b.dead || b.ready > w.tick ? null : plantOf(w, b),
    takings: b.dead ? [] : takingsOf(w, b),
    coal: burns(b)
      ? { n: Math.round(coalOf(b)), all: BUNKER, days: Math.round((coalOf(b) / appetite(b)) * 10) / 10 }
      : null,
    beds: isWard(b) && b.on && !b.dead ? { n: patients(b), all: bedsOf(w, b) } : null,
    upkeep: r(runningCost(b, w.cities[b.city])),
    ext: b.ext,
    gen: b.gen,
    m: b.mat,
    ...(b.rag && { rag: 1 as const }),
    wear: r(b.wear),
    ruined: b.dead > 0,
    look: b.look,
    rise: riseOf(w, b),
    works: {
      extend: workPrice(w.cities[b.city], b, 'extend'),
      renew: workPrice(w.cities[b.city], b, 'renew'),
      repair: b.dead && b.type !== 'cabin' ? rescuePrice(b) : workPrice(w.cities[b.city], b, 'repair'),
    },
    site: worksiteDTO(w, b),
    listing: listingDTO(w, b),
    ...(chargeable(b.type, b.lv, b.n, b.f) && b.type !== 'hall' ? { blast: blastDTO(w, w.cities[b.city], b) } : {}),
    home: b.type === 'res' && b.res.length && !b.dead ? homeNeeds(w, b) : null,
    ...(b.type === 'hall' ? { office: officeOf(w, w.cities[b.city]) ?? undefined } : {}),
    residents: L(b.res),
    workers: L(b.work),
    cap: w.cap(b),
    jobs: w.jobsOf(b),
    owner: o ? w.name(o) : '',
    cash: r(b.cash),
    value: r(w.value[i]),
    pollution: r(w.pollution[i]),
    firm: LEASABLE.includes(b.type)
      ? { on: !!b.firm, cash: r(b.firm?.cash ?? 0), due: b.firm?.due ?? 0, price: leasePrice(b, !b.firm) }
      : null,
  };
}
export function people(w: World, city: number, q: string): { list: PersonLine[]; total: number } {
  const s = q.trim().toLowerCase(),
    l: PersonLine[] = [];
  for (const a of w.people(city)) {
    const x = line(w, a);
    if (!s || `${x.name} ${x.job} ${x.tag}`.toLowerCase().includes(s)) l.push(x);
  }
  l.sort((a, b) => (b.tag ? 1 : 0) - (a.tag ? 1 : 0) || a.name.localeCompare(b.name));
  return { list: l.slice(0, 80), total: l.length };
}
/** Ground shaped by the machines in these cells: no measure where it was levelled again. */
export const digsDTO = (w: World, l: Iterable<number>): ShapedDTO[] =>
  [...l].map((i) => {
    const d = w.digs.get(i);
    return [i, d?.[0] ?? [], d?.[1] ?? 0];
  });
export function layer(w: World, id: string): Uint8Array | null {
  // Land prices have no table of their own: they follow attractiveness and the local market.
  if (id === 'price') return Uint8Array.from(w.value, (_, i) => (w.owner[i] ? Math.min(160, landPrice(w, i) / 14) : 0));
  if (id === 'rumour') return rumourLayer(w);
  if (id === 'needs') return needsLayer(w);
  if (id === 'standing') return Uint8Array.from(w.standing, (v) => (v ? 20 + v * 35 : 0));
  if (id === 'power' || id === 'water' || id === 'gas') return supplyLayer(w, id);
  const src =
    id === 'noise'
      ? w.noise
      : id === 'nuisance'
        ? w.nuisance
        : id === 'pollution'
          ? w.pollution
          : id === 'value'
            ? w.value
            : id === 'danger'
              ? w.danger
              : id === 'traffic'
                ? w.traffic
                : (w.cover as Record<string, Uint8Array>)[id];
  if (!src) return null;
  // Red is a full street, whatever the size of the town: a small street of a small town is full at 36.
  if (id === 'traffic')
    return Uint8Array.from(src, (v, i) => Math.min(255, (v * 2.5 * ROAD_CAPACITY[1]) / Math.max(1, w.carries(i, 1))));
  return Uint8Array.from(src, (v) => Math.min(v * 1.6, 160));
}
