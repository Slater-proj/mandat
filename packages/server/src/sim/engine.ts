/** Main loop: advances the world by one tick, without any I/O. */

import {
  CELLS,
  crowdFor,
  cultureOf,
  cx,
  cy,
  DAYS_PER_YEAR,
  type Landscape,
  LIFT_OFF,
  MAP,
  MIND_IDS,
  resize,
  SITE_DAY,
  STEEL,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import { agesDaily } from './ages.ts';
import { atomDaily, atomTick } from './atom.ts';
import { bondsDaily } from './bonds.ts';
import { buildersDaily } from './builders.ts';
import { burnHourly } from './bunkers.ts';
import { charterDaily } from './charter.ts';
import { dailyCity, family, maps, stats, utilities } from './city.ts';
import { apply } from './commands.ts';
import { landDaily } from './concrete.ts';
import { contractsDaily } from './contracts.ts';
import { councilDaily } from './council.ts';
import { careerDaily, craftsDaily } from './crafts.ts';
import { creedLine, creedsDaily } from './creeds.ts';
import { crimeDaily, MAFIAS } from './crime.ts';
import { crisesDaily } from './crises.ts';
import { debateDaily } from './debate.ts';
import { rebuildDaily } from './densify.ts';
import { directorDaily } from './director.ts';
import { marketDaily } from './economy.ts';
import { wearDaily } from './evolve.ts';
import { exileDaily } from './exile.ts';
import { mainsDaily } from './faults.ts';
import { faunaDaily, faunaTick, seedFauna } from './fauna.ts';
import { filesDaily } from './files.ts';
import { floraDaily } from './flora.ts';
import { forestryDaily, forestryHourly } from './forestry.ts';
import { foundersDaily } from './founders.ts';
import { frontierDaily } from './frontier.ts';
import { gardensDaily, gardensHourly } from './gardens.ts';
import { gatheringsDaily, gatheringsHourly } from './gatherings.ts';
import { gazetteDaily } from './gazette.ts';
import { connect, deputyPlan, expand, govern, place } from './governor.ts';
import { hamletsDaily } from './hamlets.ts';
import { haulersDaily, lorriesHourly } from './haulers.ts';
import { hazardsDaily, hazardsHourly, hazardsTick } from './hazards.ts';
import { heritageDaily, legend, newFolk, tale } from './heritage.ts';
import { humoursDaily } from './humours.ts';
import { wildDaily } from './hunting.ts';
import { legendsDaily, legendsTick } from './legends.ts';
import { nestEgg } from './levers.ts';
import { livesDaily, seedHermits } from './lives.ts';
import { paveEstates, stranded } from './lots.ts';
import { marchesDaily, marchesHourly, of as marchOf, temper } from './marches.ts';
import { marvelsDaily } from './marvels.ts';
import { matterDaily } from './matter.ts';
import { handler, mediaDaily } from './media.ts';
import { complete, decide } from './mind.ts';
import { hearsay } from './minerals.ts';
import { wavesDaily } from './moves.ts';
import { skyTick } from './nature.ts';
import { sightsHourly } from './onlookers.ts';
import { orbitDaily, orbitTick } from './orbit.ts';
import { makeAgent } from './people.ts';
import { pioneersDaily } from './pioneers.ts';
import { lootDaily, lootHourly } from './plunder.ts';
import { atDesk, install, newDeputy, personaOf, politicsDaily } from './politics.ts';
import { powersDaily, powersTick } from './powers.ts';
import { progressDaily } from './progress.ts';
import { purseDaily, reliefDaily } from './purse.ts';
import { quartersDaily } from './quarters.ts';
import { questsDaily } from './quest.ts';
import { regimeDaily } from './regime.ts';
import { renewalDaily } from './renewal.ts';
import { rills } from './rills.ts';
import { riotTick } from './riot.ts';
import { streetsDaily } from './roadworks.ts';
import { rumoursDaily } from './rumours.ts';
import { sitesHourly } from './sites.ts';
import { feteDaily, feteHourly } from './sky.ts';
import { speechTick, vowDaily } from './speech.ts';
import { fleetOrder, squadronDaily } from './squadron.ts';
import { deal, squatsDaily } from './squats.ts';
import { starsDaily, starsHourly } from './stars.ts';
import { austerity } from './steward.ts';
import { refreshLines, transportDaily } from './transport.ts';
import { treatiesDaily } from './treaties.ts';
import { cartHourly, coalHourly, crewsOut, runsTick } from './trucks.ts';
import { parley, unionsDaily } from './unions.ts';
import { cityV21 } from './upgrade21.ts';
import { cityV22 } from './upgrade22.ts';
import { caution, steered, visionDaily } from './vision.ts';
import { produce, warDaily, warTick } from './war.ts';
import { wardsHourly } from './wards.ts';
import { derelictDaily } from './works.ts';
import {
  type City,
  cityV2,
  cityV3,
  cityV4,
  cityV5,
  cityV6,
  cityV8,
  cityV9,
  cityV10,
  cityV16,
  type Player,
  World,
} from './world.ts';
import { prepare, wrathDaily, wrathHourly, wrathTick } from './wrath.ts';

const NAMES = [
  'Valmont',
  'Port-Lune',
  'Clairac',
  'Montferrand-le-Neuf',
  'Sainte-Aube',
  'Rocheval',
  'Hauteville',
  'Brumecourt',
  'Saint-Florent-des-Eaux',
  'Castelnoir',
  'Aigremont',
  'Fontgrise',
  'Merlecombe',
];
export interface EngineOpts {
  /** Is a player connected to this city? */
  present: (city: City) => boolean;
  /** Is this player connected? Yes, unless told otherwise. */
  online?: (p: Player) => boolean;
}

/**
 * A region at its first morning. `side`: one of SIZES; `kind`: landscape, drawn when left out; `virgin`: nobody has ever
 * lived there, and settlers will come one at a time.
 */
export function createWorld(seed: number, side = 160, kind?: Landscape, virgin = false): World {
  resize(side);
  const w = new World(seed, false, kind),
    r = w.rng,
    names = [...r.shuffle(NAMES.slice(0, 8)), ...NAMES.slice(8)];
  w.tick = 8 * TICKS_PER_HOUR; // the world wakes up at 8 am
  w.opts.people = crowdFor(side);
  w.sites.forEach((s, i) => {
    const c = blankCity(w, i, i ? names[i] : 'Votre ville');
    c.founded = i > 0 && !virgin;
    w.cities.push(c);
    for (let k = 0; k < CELLS; k++) if (Math.hypot(cx(k) - s.x, cy(k) - s.y) < HOMELAND) w.owner[k] = i + 1;
    if (c.founded) found(w, c, c.name);
  });
  seedFauna(w);
  utilities(w);
  maps(w);
  rills(w);
  return w;
}
/** A site with nothing on it yet, and the character of whoever will run it. */
export function blankCity(w: World, i: number, name: string): City {
  const r = w.rng,
    s = w.sites[i];
  const c: City = {
    id: i,
    name,
    x: s.x,
    y: s.y,
    founded: false,
    linked: false,
    matter: STEEL,
    pinch: 0,
    player: 0,
    mayorAgent: 0,
    mayorName: 'Intérim',
    persona: {
      eco: r.int(-60, 70),
      security: r.int(-40, 70),
      social: r.int(-50, 70),
      tradition: r.int(-60, 60),
      liberty: r.int(-50, 60),
      honest: r.int(20, 90),
      skill: r.int(55, 95),
    },
    money: 60000,
    income: {},
    expense: {},
    taxes: { income: 9, property: 9, business: 9 },
    policies: [],
    school: 'balanced',
    schooled: 100,
    cover: {},
    pop: 0,
    homeless: 0,
    adults: 0,
    employed: 0,
    kids: 0,
    seniors: 0,
    jobs: 0,
    cap: 0,
    cars: 0,
    mood: 60,
    trust: 50,
    crime: 4,
    crimes: 0,
    pollution: 0,
    edu: 45,
    health: 85,
    traffic: 0,
    power: [0, 0],
    water: [0, 0],
    demand: [60, 10, 20, 0],
    prisonCap: 0,
    prisoners: 0,
    mafia: { name: MAFIAS[i % MAFIAS.length], power: 3, pact: false },
    gangs: [],
    secret: 0,
    dirt: 0,
    scandals: 0,
    deputy: {
      agent: 0,
      name: 'Dominique Vasseur',
      competence: 62,
      honesty: 64,
      loyalty: 70,
      ambition: 45,
      active: true,
      taxes: true,
      policies: false,
    },
    crises: [],
    cool: {},
    electionDay: w.opts.term * DAYS_PER_YEAR + i * 9,
    candidates: [],
    promises: [],
    mandate: 1,
    mandateStart: 0,
    bankruptDays: 0,
    relations: w.sites.map(() => 50),
    history: { t: [], pop: [], money: [], trust: [], crime: [], mood: [] },
    boost: 0,
    land: 0,
    buzz: 0,
    // Blocks deep enough for two rows of homes back to back, with their gardens: three cells between two streets is a lane.
    axis: { bx: r.int(6, 9), by: r.pick([4, 5, 5]) },
    ...cityV2(w.sites.length, i),
    ...cityV3(),
    ...cityV4(),
    ...cityV5(),
    ...cityV6(),
    ...cityV8(),
    ...cityV9(),
    ...cityV10(),
    ...cityV16(newFolk(w), r.pick(MIND_IDS)),
    ...cityV21(),
    ...cityV22(w.day),
  };
  {
    const q = c.persona;
    c.plu = {
      // A people builds the way it always has.
      style: r.chance(0.75) ? cultureOf(c.folk).style : r.int(0, 4),
      height: 3,
      green: q.eco > 25 ? 2 : q.liberty > 25 ? 0 : 1,
      lots: q.tradition > 45 ? 2 : 4,
    };
  }
  return c;
}
/** Founds a city: central square, town hall and, for NPCs, a first district. */
export function found(w: World, c: City, name: string, player = 0) {
  c.founded = true;
  c.name = name;
  tale(w, c, legend(w, c));
  hearsay(w, c);
  c.electionDay = w.day + w.opts.term * DAYS_PER_YEAR + c.id * 9;
  c.mandateStart = w.day;
  const x = c.x,
    y = c.y;
  // Streets around the hall. A neighbour's lie on its own grid, or the next block would lay a second street alongside.
  // The two avenues of the town cross at its corner; the other two sides are streets like any other.
  const deep = player ? 3 : c.axis.by,
    wide = player ? 3 : c.axis.bx;
  for (let b = 0; b <= deep; b++)
    for (let a = 0; a <= wide; a++) {
      const i = (y + b) * MAP + x + a;
      w.height[i] = Math.max(4, w.height[i]);
      if (!a || !b || a === wide || b === deep) w.setRoad(i, player || !a || !b ? 2 : 1);
    }
  for (const i of w.footprint(x + 1, y + 1, 2)) w.height[i] = Math.max(4, w.height[i]);
  w.addBuilding(c.id, 'hall', x + 1, y + 1).ready = 0;
  if (player) {
    seedHermits(w, c, (age) => makeAgent(w, c.id, age), 1);
    return;
  }
  connect(w, c);
  for (const z of [0, 2, 1, 0]) expand(w, c, z);
  place(w, c, 'wind', { reserve: 0 });
  place(w, c, 'wind', { reserve: 0 });
  place(w, c, 'water', { reserve: 0 });
  const m = makeAgent(w, c.id, w.rng.int(34, 58));
  m.edu = 3;
  install(w, c, 0, m.id, []);
  newDeputy(w, c);
  seedHermits(w, c, (age) => makeAgent(w, c.id, age), 2);
  // The first buildings were ready before the game began.
  for (const b of w.buildings.values()) if (b.city === c.id) b.ready = 0;
}

/** Radius of the land granted to a new town. The rest is up to it. */
const HOMELAND = 15;
export function step(w: World, o: EngineOpts) {
  w.tick++;
  skyTick(w);
  runsTick(w);
  if (w.tick % TICKS_PER_HOUR === 0) {
    hazardsHourly(w);
    wardsHourly(w);
    lorriesHourly(w);
    if ((w.tick / TICKS_PER_HOUR) % 24 === SITE_DAY[0]) crewsOut(w);
    cartHourly(w, (w.tick / TICKS_PER_HOUR) % 24);
    burnHourly(w);
    coalHourly(w, (w.tick / TICKS_PER_HOUR) % 24);
    sitesHourly(w);
    lootHourly(w);
    wrathHourly(w);
    feteHourly(w);
    forestryHourly(w);
    gardensHourly(w);
    produce(w);
    marchesHourly(w);
    gatheringsHourly(w);
    sightsHourly(w);
    starsHourly(w);
    if ((w.tick / TICKS_PER_HOUR) % 24 === LIFT_OFF) for (const c of w.cities) if (c.founded) orbitDaily(w, c);
  }
  for (const id of w.due()) {
    // Someone earlier in the list may have ended their days.
    const a = w.agents.get(id);
    if (!a) continue;
    w.trips.delete(id);
    complete(w, a);
    if (w.agents.has(id)) decide(w, a);
  }
  warTick(w);
  atomTick(w);
  orbitTick(w);
  powersTick(w);
  wrathTick(w);
  faunaTick(w);
  hazardsTick(w);
  if (w.marches.length) riotTick(w);
  speechTick(w);
  legendsTick(w, () => w.players.some(o.online ?? (() => true)));
  // Drivers hear about jams within two hours, not the day after.
  if (w.tick % (TICKS_PER_HOUR * 2) === 0) w.roads.watch();
  if (w.tick % (TICKS_PER_HOUR * 3) === 0) {
    utilities(w);
    refreshLines(w);
  }
  daily(w, o);
  rills(w);
}
type Job = (w: World, o: EngineOpts) => void;
/**
 * The daily reckoning, spread over the small hours: one of these jobs per tick from midnight on, so that nobody ever feels
 * it. The tick alone says which job is next, hence nothing to save, and a world reloaded at any moment resumes exactly.
 */
const REGION: Job[] = [
  maps,
  (w) => {
    floraDaily(w);
    forestryDaily(w);
    gardensDaily(w);
    faunaDaily(w);
    legendsDaily(w);
    wildDaily(w);
    hazardsDaily(w);
  },
  (w) => {
    wrathDaily(w);
    marketDaily(w);
    landDaily(w);
    streetsDaily(w);
    mainsDaily(w);
    for (const c of w.cities)
      if (c.founded) {
        stranded(w, c);
        paveEstates(w, c);
      }
    derelictDaily(w);
    wearDaily(w);
    renewalDaily(w);
    for (const c of w.cities) if (c.founded) rebuildDaily(w, c);
    treatiesDaily(w);
    lootDaily(w);
  },
  transportDaily,
  (w, o) => {
    for (const c of w.cities) if (c.founded) quartersDaily(w, c);
    directorDaily(w);
    contractsDaily(w);
    wavesDaily(w);
    warDaily(w);
    matterDaily(w);
    exileDaily(w);
    atomDaily(w);
    powersDaily(w, o.present);
    agesDaily(w);
    pioneersDaily(w);
    starsDaily(w);
  },
  (w) => {
    heritageDaily(w);
    bondsDaily(w);
    frontierDaily(w);
    hamletsDaily(w);
  },
];
type CityJob = (w: World, c: City, o: EngineOpts) => void;
/** Then every town in turn: its people, its public life, its mayor. */
const TOWN: CityJob[] = [
  (w, c) => {
    const m = w.agents.get(c.mayorAgent);
    if (m && !c.player) c.persona = personaOf(m);
    atDesk(w, c);
    if (c.player && !w.agents.has(c.deputy.agent) && c.pop > 20) newDeputy(w, c);
    dailyCity(w, c);
  },
  (w, c) => {
    reliefDaily(w, c);
    feteDaily(w, c);
    gatheringsDaily(w, c);
    creedsDaily(w, c);
    squadronDaily(w, c);
    marvelsDaily(w, c);
    livesDaily(w, c);
    humoursDaily(w, c);
    crimeDaily(w, c);
    crisesDaily(w, c);
    rumoursDaily(w, c);
    mediaDaily(w, c);
    councilDaily(w, c);
    debateDaily(w, c);
    politicsDaily(w, c);
    unionsDaily(w, c);
    marchesDaily(w, c);
    squatsDaily(w, c);
  },
  (w, c, o) => {
    gazetteDaily(w, c);
    regimeDaily(w, c);
    charterDaily(w, c);
    vowDaily(w, c);
    progressDaily(w, c);
    craftsDaily(w, c);
    filesDaily(w, c);
    visionDaily(w, c);
    rule(w, c, o);
  },
];
const LAST: Job[] = [
  (w, o) => {
    haulersDaily(w);
    buildersDaily(w);
    questsDaily(w, o.online ?? (() => true));
    careerDaily(w);
  },
];
/** Marches of the day and occupied buildings, answered by whoever governs in the absence of a player. */
function street(w: World, c: City) {
  const m = marchOf(w, c);
  if (m) apply(w, c, { k: 'march', id: m.id, v: temper(w, c, m) });
  const line = creedLine(c);
  if (line !== c.creeds.line) apply(w, c, { k: 'creeds', v: line });
  const plane = fleetOrder(w, c);
  if (plane) apply(w, c, { k: 'plane', ...plane });
  const u = parley(w, c);
  if (u) apply(w, c, { k: 'union', ...u });
  // The deputy speaks to the press with their own honesty, an NPC mayor with theirs.
  const q = handler(w, c, c.player ? c.deputy.honesty : c.persona.honest);
  if (q) apply(w, c, { k: 'media', m: q.m as 0 | 1 | 2, v: q.v });
  deal(w, c);
}
/** Who decides in this town today: its NPC mayor, its deputy, or nobody when the player is there. */
function rule(w: World, c: City, o: EngineOpts) {
  // A god living here builds by hand: the NPC mayor only steps in when they are away.
  if (!c.player && o.present(c)) return;
  if (!c.player) {
    purseDaily(w, c);
    austerity(w, c);
    foundersDaily(w, c);
    street(w, c);
    govern(w, c, {
      persona: steered(c),
      reserve: caution(c) + nestEgg(c),
      taxes: true,
      policies: true,
      military: true,
    });
    return;
  }
  const here = o.present(c),
    d = c.deputy;
  // The deputy takes over as soon as the mayor disconnects.
  if (!here && d.active) {
    govern(w, c, deputyPlan(c));
    prepare(w, c);
    street(w, c);
    if (d.honesty < 40 && c.money > 4000 && w.rng.chance(0.04)) {
      c.money -= 600;
      c.dirt = Math.min(100, c.dirt + 1.5);
    }
  }
  d.loyalty = Math.max(0, Math.min(100, d.loyalty + (here ? 0.25 : -0.06 * (d.ambition / 50))));
}
/** Ticks the reckoning takes in this world. */
export const reckoning = (w: World) => REGION.length + w.cities.length * TOWN.length + LAST.length;
function daily(w: World, o: EngineOpts) {
  let k = w.tick % TICKS_PER_DAY;
  if (k < REGION.length) return REGION[k](w, o);
  k -= REGION.length;
  if (k < w.cities.length * TOWN.length) {
    const c = w.cities[Math.floor(k / TOWN.length)];
    if (c.founded) TOWN[k % TOWN.length](w, c, o);
    return;
  }
  LAST[k - w.cities.length * TOWN.length]?.(w, o);
}

export { family, stats };
