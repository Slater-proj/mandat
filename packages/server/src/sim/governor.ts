/**
 * Autonomous mayor: runs neighbouring cities, and acts as the deputy when the player is away.
 * It sees the same data as the player and acts through the same commands.
 */

import {
  ATOM,
  type BType,
  BUILDINGS,
  CELLS,
  CLASH,
  COST,
  cx,
  cy,
  DAYS_PER_YEAR,
  fallsOf,
  filled,
  headrace,
  idx,
  inMap,
  isCarPark,
  isGreen,
  isHarbour,
  isTunable,
  LEAN,
  LEASABLE,
  MAP,
  MAX_COURSE,
  MISSION_IDS,
  MISSIONS,
  mindOf,
  NET_KEYS,
  NETS,
  outlookOf,
  PICKY,
  POLICIES,
  purseDef,
  slopeMax,
  taken,
  WATER,
} from '@mandat/shared';
import { forge } from './atom.ts';
import { beachOf } from './beach.ts';
import { foreman } from './builders.ts';
import { annex, apply, siteIssue, toShow } from './commands.ts';
import { lockOf, priceHere, study } from './crafts.ts';
import { RAID, raid } from './crime.ts';
import { rel } from './crises.ts';
import { expropriation } from './estate.ts';
import { maintain } from './evolve.ts';
import { unsafe } from './files.ts';
import { revenue } from './finance.ts';
import { dreamOfHeights, ofHamlet } from './hamlets.ts';
import { taste } from './heritage.ts';
import { lever, nestEgg, sealed, vital } from './levers.ts';
import { conserve } from './listing.ts';
import { largest, plotsFor, steep } from './lots.ts';
import { legacy } from './marvels.ts';
import { cellsOf, type Deposit, veinUnder } from './minerals.ts';
import { crave } from './needs.ts';
import { missionIssue, orbitPlan } from './orbit.ts';
import { hunted } from './parking.ts';
import { becalmed, CALM, gust, powerOf } from './plants.ts';
import { KEPT } from './politics.ts';
import { grantFor, knows } from './progress.ts';
import { guarded, purseOf } from './purse.ts';
import { tend } from './ranger.ts';
import { clamp } from './rng.ts';
import { RoadNet } from './roads.ts';
import { planFor } from './roadworks.ts';
import { setting } from './settings.ts';
import { alpine } from './ski.ts';
import { industrialist, lineBuilder, townPlanner, treasurer, unclog } from './steward.ts';
import { tidying } from './tidy.ts';
import { scenic } from './trails.ts';
import { around, beside, quay, sides, stops } from './transport.ts';
import { atWar, military } from './war.ts';
import { type Building, type City, type Persona, staked, type World } from './world.ts';

interface Plan {
  persona: Persona;
  reserve: number;
  taxes: boolean;
  policies: boolean /** May sign alliances and wars. */;
  military?: boolean;
}
/** Average output of a windmill, and above which price a facility is paid by instalments. */
/** Authority a city must already know before a mayor dares each of these. */
const STEEP: Record<string, number> = {
  press: 34,
  conscription: 30,
  closed: 38,
  cult: 44,
  oneParty: 52,
  martial: 60,
};
const LARGE = 8500,
  /** Windmills beyond which even a poor town saves for a real plant. */
  MILLS = 7,
  /** Crime or mafia, out of a hundred, that no mayor can look away from. */
  ALARM = 42;
const has = (w: World, c: City, t: BType) => w.of(c.id, t).length;

/**
 * One year in two, a large and quiet city run by an autonomous mayor puts money aside for something bigger than itself:
 * the stars for some, the bomb for those who trust nobody.
 */
function dream(w: World, c: City): { build: BType; save: number } | null {
  if (c.player || c.best < 4 || c.mood < 47 || atWar(w, c.id) || (w.cal.year + c.id) % 2) return null;
  const { persona: p } = c,
    own = (t: BType) => w.of(c.id, t).length > 0;
  if (w.opts.atom && c.rule > 50 && p.security > 15 && !lockOf(w, c, 'silo'))
    return { build: 'silo', save: own('silo') ? (c.heads ? 0 : ATOM.cost) : priceHere(w, c, 'silo') };
  if (lockOf(w, c, 'spaceport')) return null;
  const m = MISSION_IDS.find((k) => !missionIssue(w, c, k));
  if (own('spaceport')) return m ? { build: 'spaceport', save: MISSIONS[m].cost } : null;
  return { build: 'spaceport', save: priceHere(w, c, 'spaceport') };
}
/** Works done for pleasure: never two at once. */
const TREATS = new Set<BType>(
  'stadium sports nursery library cemetery pool museum zoo fair riviera ski cinema bowling arcade gym range pitch mall'.split(
    ' ',
  ) as BType[],
);
/**
 * What makes a town pleasant once it works: paid out of a comfortable surplus, and only if the town can also run it. Never
 * instead of a school or a station, which `govern` has already looked at.
 */
function comforts(w: World, c: City, plan: Plan) {
  // One treat at a time, next to the works that keep the town going.
  if (c.projects.length > 2 || c.projects.some((q) => TREATS.has(q.type)) || w.threat?.city === c.id) return;
  if (unsafe(w, c, 'police') || unsafe(w, c, 'prison')) return;
  const P = c.pop,
    p = plan.persona,
    sight = () => scenic(w, c),
    want: [BType, number][] = [
      ['sports', P > 90 ? 0.8 + P / 700 : 0],
      ['nursery', P > 130 ? 0.8 + P / 900 : 0],
      ['library', P > 150 ? 0.8 + P / 900 : 0],
      ['cemetery', P > 180 ? 0.9 + p.tradition / 300 : 0],
      ['stadium', filled('stadium', P) ? 0.6 + P / 1400 : 0],
      ['pool', filled('pool', P) ? 0.8 + P / 1600 : 0],
      ['pitch', P > 170 ? 0.7 + P / 900 : 0],
      ['gym', filled('gym', P) ? 0.7 + P / 1300 : 0],
      ['cinema', filled('cinema', P) ? 0.8 + P / 1500 : 0],
      ['bowling', filled('bowling', P) ? 0.7 + P / 1800 : 0],
      ['arcade', filled('arcade', P) ? 0.7 + P / 1900 : 0],
      ['range', filled('range', P) ? 0.6 + p.security / 220 : 0],
      ['mall', filled('mall', P) ? 0.7 + P / 2400 - p.eco / 300 : 0],
      ['museum', filled('museum', P) ? 1 : 0],
      ['zoo', filled('zoo', P) ? 1 + p.eco / 400 : 0],
      ['fair', filled('fair', P) ? 1 : 0],
      // A clean beach and warm summers: the neighbours would pay for that.
      ['riviera', P > 200 && (beachOf(w, c)?.q ?? 0) > 62 ? 1 + p.eco / 500 : 0],
      // A mountain at the door is a trade like another.
      // Water that falls, a summit, a deep wood: people want to go and see.
      ['trail', P > 110 && sight().walks ? 0.9 + P / 1200 : 0],
      ['lookout', P > 200 && sight().falls ? 1 + p.eco / 600 : 0],
      ['ski', P > 160 && alpine(w, c) ? 1 + p.eco / 500 : 0],
    ],
    spare = net(c),
    heed = purseDef(purseOf(w, c)).heed;
  // What is missed most comes first, whatever the list says: a town with everything but a pool builds a pool.
  const lack = want
    .map(([t, q]) => [t, q * (c.lessons[t] ?? 1) * taste(c, t) + crave(w, c, t) - w.of(c.id, t).length] as const)
    .filter(([t, q]) => q >= 0.5 && !lockOf(w, c, t) && (c.cool[`site-${t}`] ?? 0) <= w.day)
    .sort((a, b) => b[1] - a[1]);
  for (const [t] of lack) {
    const price = priceHere(w, c, t, w.of(c.id, t).length);
    // Paid day after day, like all large works.
    if (c.money < 300 || spare < BUILDINGS[t].upkeep * 1.5 * heed + price / 60) continue;
    if (!place(w, c, t, { ...plan, later: true })) {
      // No room for this one: the next on the list may be smaller.
      c.cool[`site-${t}`] = w.day + 12;
      continue;
    }
    c.cool.comfort = w.day + DAYS_PER_YEAR / 4;
    return;
  }
}
/** Some mayors build because it is needed, others because they woke up with an idea. */
function whim(w: World, c: City, plan: Plan) {
  const t = w.rng.pick([
    'park',
    'plaza',
    'garden',
    'culture',
    'stadium',
    'temple',
    'wheel',
    'arch',
    'glasshouse',
    'zoo',
    'fair',
    'museum',
  ] as BType[]);
  if (!filled(t, c.pop)) return;
  if (lockOf(w, c, t) || c.projects.length || c.money < priceHere(w, c, t) * 1.8 + plan.reserve) return;
  if (place(w, c, t, { ...plan, later: BUILDINGS[t].cost > LARGE }))
    w.say(c.id, 'politics', `${c.mayorName} a eu une idée cette nuit : ${BUILDINGS[t].name.toLowerCase()} à ${c.name}`);
}
export function govern(w: World, c: City, plan: Plan) {
  const goal = dream(w, c);
  if (goal) {
    if (!w.of(c.id, goal.build).length && !c.projects.some((q) => q.type === goal.build))
      place(w, c, goal.build, { reserve: 2500 });
    plan = { ...plan, reserve: plan.reserve + Math.min(goal.save, Math.max(0, c.money - 1500)) };
  }
  const { persona: p } = plan,
    k = purseDef(purseOf(w, c)),
    r = w.rng;
  // Under guardianship nothing new is ordered but what keeps the town alive.
  const day = revenue(c);
  plan = { ...plan, reserve: Math.max(plan.reserve * k.save, day * k.cushion) * (guarded(w, c) ? 3 : 1) };
  // A less competent ruler lets days slip by.
  if (!r.chance((0.45 + p.skill / 180) * (c.player ? 1 : Math.min(1.4, w.opts.rivals)))) return;
  if (!c.linked && !connect(w, c)) return;
  mend(w, c);
  military(w, c, p, (t) => place(w, c, t, plan), !!plan.military);
  // Plants under construction or being paid for count: no point in ordering the same one every morning.
  const coming = (u: 'power' | 'water') => {
    let s = 0;
    // Panels light nobody's evening until the town knows how to keep the sun.
    const vain = (t: BType) => u === 'power' && t === 'solar' && !knows(c, 'storage');
    for (const b of w.buildings.values())
      if (b.city === c.id && b.ready > w.tick && !vain(b.type))
        s += Math.max(0, BUILDINGS[b.type][u]) * (b.type === 'wind' ? CALM : 1);
    for (const q of c.projects) if (!vain(q.type)) s += Math.max(0, BUILDINGS[q.type][u]);
    return s;
  };
  // Judged on an average day: a calm morning is no reason to buy yet another windmill.
  let lull = 0;
  for (const b of w.of(c.id, 'wind')) if (b.on) lull += BUILDINGS.wind.power * (CALM - gust(w));
  // A river plant without a river is a mistake of the past: something better is built first, then it comes down.
  const idle = w.of(c.id, 'hydro').filter((b) => !b.listed && becalmed(w, b)),
    idles = idle.reduce((s, b) => s + (b.on ? powerOf(w, b) : 0), 0);
  if (idle.length && c.power[0] + lull - idles > c.power[1] * 1.2 + 30) {
    const { x, y } = idle[0];
    if (apply(w, c, { k: 'bulldoze', only: 'building', x0: x, y0: y, x1: x, y1: y }).ok)
      w.say(c.id, 'politics', `${c.name} démonte une centrale hydraulique construite loin de toute rivière`, { x, y });
  }
  const supply = c.power[0] + lull - idles + coming('power'),
    dark = c.power[1] > 0 && supply < c.power[1] * 1.04 + 20;
  if (supply < c.power[1] * 1.25 + 45) {
    // The best of what this town knows how to build: whoever waits for a gas plant out of reach ends up with fifteen windmills.
    const kinds: BType[] = [
        ...(knows(c, 'fusion') && c.pop > 700 ? (['fusion'] as const) : []),
        ...(p.eco > 15 && knows(c, 'storage') ? (['solar'] as const) : []),
        ...(c.gas[0] - c.gas[1] > 120 ? (['gasplant'] as const) : []),
        'coal',
        ...(knows(c, 'storage') ? (['solar'] as const) : []),
      ],
      big = kinds.find((t) => !lockOf(w, c, t)) ?? kinds[0];
    // A town that keeps growing saves for a real plant, preferably on a river; windmills are for emergencies.
    // It may be paid for alongside one other site, never two power stations at once.
    // With long sites already on the list, whoever has the money pays for it at once instead of adding one more windmill.
    // A pump on the list is no power station, and a lone windmill does not put a real plant off.
    const none = !c.projects.some((q) => BUILDINGS[q.type].power > 0 && q.type !== 'wind'),
      mills = has(w, c, 'wind') + c.projects.filter((q) => q.type === 'wind').length,
      // A dozen windmills is enough: from there on, the savings go to a real plant, unless lights are going out.
      forest = mills >= 12,
      later = { ...plan, later: c.projects.length < 2 || supply < c.power[1] * 1.1 },
      plant =
        c.pop > 170 &&
        !lockOf(w, c, big) &&
        none &&
        // In the dark with a dozen windmills already, a town has nothing better to save for.
        (net(c) > BUILDINGS[big].cost / (mills < MILLS ? 30 : forest ? 240 : 90) || (forest && dark));
    if (plant && ((r.chance(0.5) && place(w, c, 'hydro', later)) || place(w, c, big, later))) {
      /* On its way. */
    } else if (
      (forest ? supply < c.power[1] * 0.85 : dark || c.pop <= 170) &&
      !place(w, c, 'mill', plan) &&
      !place(w, c, 'wind', plan) &&
      none &&
      supply < c.power[1] * 1.1
    )
      place(w, c, 'wind', { ...plan, later: true });
  }
  // A poor town pays for its pump day after day, before anything else: without it, nothing gets built.
  const drink = c.water[0] + coming('water');
  if (drink < c.water[1] * 1.25 + 30 && !place(w, c, 'water', plan) && drink < c.water[1] * 1.1)
    place(w, c, 'water', { ...plan, later: true });
  orbitPlan(w, c, 1500);
  if (goal?.build === 'silo' && !c.heads && !c.forge && c.money > ATOM.cost + 2500) forge(w, c);
  const n = (t: BType) => has(w, c, t) + c.projects.filter((q) => q.type === t).length,
    P = c.pop,
    hunt = hunted(w, c),
    /** What was promised and is not there yet comes sooner than the town alone would ask for. */
    word = (p: string) => (c.promises.includes(p) && !KEPT[p](c) ? 1.35 : 1),
    want: [BType, number][] = [
      ['clinic', (P / 260 + (P > 45 ? 0.5 : 0)) * word('healthcare')],
      ['school', (c.kids / 85 + (P > 55 ? 0.5 : 0)) * word('schooling')],
      ['fire', P / 420 + (P > 75 ? 0.5 : 0)],
      // One more station where every street is already watched changes nothing: what is missing then is a cell.
      [
        'police',
        (P / 300 + (P > 70 ? 0.5 : 0) + ((c.cover.police ?? 0) < 90 ? c.crime / 60 : 0) + p.security / 160) *
          word('safety'),
      ],
      ['park', (P / 70 + p.eco / 60) * word('greenCity')],
      // The first one comes early, while there is still room before the town hall.
      ['square', P > 45 ? P / 330 + 0.6 : 0],
      ['plaza', P > 120 ? P / 900 + 0.6 : 0],
      ['garden', P > 260 ? P / 800 + 0.5 + p.eco / 250 : 0],
      ['esplanade', P > 650 ? 0.8 + P / 4000 : 0],
      ['culture', (P / 420 + (P > 110 ? 0.4 : 0)) * word('culture')],
      ['temple', (P / 500 + (P > 90 ? 0.3 : 0) + p.tradition / 200) * word('roots')],
      ['bus', (P / 480 + (P > 160 ? 0.3 : 0) + p.eco / 250 + (P > 220 ? c.traffic / 90 : 0)) * word('transport')],
      // Drivers going round in circles ask for a car park, and downtown for one with floors.
      ['carpark', P > 160 && hunt.n > 6 ? n('carpark') + (n('carpark') < P / 160 ? Math.min(1.5, hunt.n / 16) : 0) : 0],
      ['garage', P > 520 && hunt.n > 25 ? n('garage') + (n('garage') < P / 500 ? Math.min(1.5, hunt.n / 45) : 0) : 0],
      // Gangs left free to recruit are what drowns a town: the more members, the sooner the cells.
      [
        'prison',
        P > 260 || (P > 120 && c.crime > 50)
          ? 0.7 + (c.prisoners + c.crime) / 60 + c.gangs.reduce((n, g) => n + g.members.length, 0) / 16
          : 0,
      ],
      // Research drives everything else: it comes before the next stadium.
      ['univ', P > 260 ? 1.7 + P / 800 : 0],
      ['stadium', filled('stadium', P) ? 0.6 + P / 1400 : 0],
      ['port', P > 200 ? 1 + P / 500 : 0],
      ['airport', P > 480 ? 0.9 + P / 800 : 0],
      ['farm', P > 55 ? P / 260 + 0.45 : 0],
      [
        'dump',
        P > 100 ? Math.min(P / 260 + 1.2, Math.max(P / 480 + 0.4, n('dump') + clamp(c.waste / P - 1.2, 0, 1))) : 0,
      ],
      ['lumber', P > 90 ? 1.1 - p.eco / 200 : 0],
      ['quarry', P > 160 ? 1.05 - p.eco / 200 : 0],
      ['market', P > 180 ? P / 900 + 0.4 : 0],
      ['depot', P > 260 ? 0.8 : 0],
      ['hospital', P > 420 ? 0.5 + P / 1600 : 0],
      ['courthouse', P > 340 ? 0.5 + c.crime / 80 + p.honest / 400 : 0],
      ['rescue', P > 300 ? 0.55 + p.eco / 300 + (w.flames.size ? 0.4 : 0) : 0],
      ['gasworks', P > 210 ? Math.max(1.05, c.gas[1] / 260 + 0.3) - p.eco / 400 : 0],
      ['biogas', P > 300 && p.eco > 10 ? 0.8 : 0],
      ['sewer', P > 150 ? P / 560 + 0.35 + (c.river < 55 ? 0.5 : 0) : 0],
      // A station is worth more once there is another one to go to.
      [
        'station',
        P > 300 ? 1.4 + P / 1500 + (w.cities.some((o) => o.id !== c.id && w.of(o.id, 'station').length) ? 0.4 : 0) : 0,
      ],
      ['intl', P > 850 && n('airport') ? 1 : 0],
      ['reserve', P > 200 && p.eco > 10 ? 0.8 : 0],
      ['recycler', knows(c, 'sorting') && P > 500 ? 0.9 : 0],
      ['vfarm', knows(c, 'vertical') && P > 500 ? 0.8 : 0],
    ];
  // Experience: a facility that made people happy here is requested earlier next time.
  // What people miss most, class by class, comes on top.
  for (const q of want) q[1] = q[1] * (c.lessons[q[0]] ?? 1) * taste(c, q[0]) + crave(w, c, q[0]);
  // Two things no mayor, however odd, leaves a small town without: a doctor, and somewhere to learn to read;
  // nor without a fire engine, as soon as one house can set the next street alight. And once
  // the streets are lost, a police station and a cell come before an airport: a town can shrink under the old threshold and drown there.
  const basic = (t: BType) =>
    (!n(t) &&
      (((t === 'school' || t === 'clinic') && P > 90) ||
        (t === 'fire' && P > 180) ||
        // Streets full from wall to wall: the first buses do more than any wider road.
        (t === 'bus' && P > 380 && c.traffic > 26))) ||
    (unsafe(w, c, t) && !c.projects.some((q) => q.type === t));
  for (const q of want) if (basic(q[0])) q[1] = Math.max(q[1], 1) + 1;
  const open = want.filter(([t]) => !lockOf(w, c, t)),
    shut = want.filter(([t, q]) => q >= 0.5 && lockOf(w, c, t)).map((q) => q[0]);
  // What the city cannot build yet, it learns first. A human mayor decides alone what the city studies.
  if (!c.player) study(w, c, shut, plan.reserve);
  if (!c.player && r.chance(mindOf(c.mind).whim * 0.12)) whim(w, c, plan);
  if (!c.player && !guarded(w, c) && w.threat?.city !== c.id) {
    const t = legacy(w, c, net(c));
    if (t && !place(w, c, t, { ...plan, later: true })) c.cool.marvel = w.day + DAYS_PER_YEAR;
  }
  let saving = 0,
    // A town hall with a thousand clerks follows more than one file a day.
    hands = 1 + Math.floor(P / 3000);
  const more = Math.floor(P / 2500);
  open.sort((a, b) => n(a[0]) - a[1] - (n(b[0]) - b[1]));
  for (const [t, q] of open)
    if (q - n(t) >= 0.5 && (c.cool[`site-${t}`] ?? 0) <= w.day) {
      const price = priceHere(w, c, t, n(t)),
        // A city devoured by crime does not keep its savings under the mattress, nor spend them on a dump.
        urgent = q - n(t) >= 1.3,
        kept = urgent ? Math.min(300, plan.reserve) : plan.reserve;
      // Nobody ever has the price of a university in cash: large works are paid day after day.
      // Nor of a station, as long as streets and lots swallow every coin.
      // Unless the money is there and the need is pressing, as after an earthquake.
      const now = urgent && c.money > price * 1.4 + kept;
      if ((P > 200 || basic(t)) && !now && (price > LARGE || (price > 2500 && c.money < price + kept))) {
        // What cannot wait is paid for alongside whatever is already under way: factories always find a reason to come first.
        // A mine has its own budget (see steward.ts) and does not make a school wait.
        const under = c.projects.filter((q) => !LEASABLE.includes(q.type)).length;
        if (c.projects.some((q) => q.type === t) || net(c) < price / 130) continue;
        if (under > (basic(t) ? 2 : urgent ? 1 : 0) + more) {
          // The queue is full of dreams while the streets are lost: the least advanced one gives up its place, money back.
          const dream = unsafe(w, c, t) && c.projects.filter((q) => !vital(q.type)).sort((a, b) => a.paid - b.paid)[0];
          if (!dream || !apply(w, c, { k: 'dropProject', id: dream.id }).ok) continue;
        }
        if (place(w, c, t, { ...plan, later: true })) {
          if (--hands < 1) break;
          continue;
        }
        c.cool[`site-${t}`] = w.day + 12;
        continue;
      }
      if (c.money > price + kept && (urgent || net(c) > BUILDINGS[t].upkeep * 0.6 * k.heed - 60)) {
        // Nowhere to put it: forget it for half a year instead of blocking everything else.
        // Just short of money, since plots have a price too: keep saving.
        // What is pressing is not held back by the savings set aside for a dream.
        if (!place(w, c, t, { ...plan, reserve: kept })) {
          if (c.money > price * 1.3 + kept + 1200) c.cool[`site-${t}`] = w.day + 12;
          else saving = price * 1.3;
        } else if (--hands > 0) continue;
        break;
      }
      // Saving for what the city needs most: new districts wait, unless people have nowhere to live.
      if (c.money <= price + kept && (urgent || (c.money > 1000 && r.chance(0.8)))) {
        saving = price;
        break;
      }
    }
  // Something is always missing in a town: pleasure gets its turn twice a year, not what is left over.
  if ((c.cool.comfort ?? 0) <= w.day) comforts(w, c, plan);
  if (r.chance(0.08)) tuneBuildings(w, c, p);
  if (Math.max(c.crime, c.mafia.power) > ALARM) cleanup(w, c, p);
  foreman(w, c, p, plan.reserve);
  if (!c.player && r.chance(0.35)) maintain(w, c, saving || plan.reserve);
  conserve(w, c, plan.reserve);
  // Once a week the road menders take up what leads nowhere.
  if (!c.player && w.day % 7 === c.id % 7)
    for (const i of tidying(w, c, 3))
      apply(w, c, { k: 'bulldoze', only: 'road', x0: cx(i), y0: cy(i), x1: cx(i), y1: cy(i) });
  if (r.chance(0.2)) railway(w, c, plan.reserve);
  if (r.chance(0.2)) platforms(w, c);
  // A great project that takes years to pay does not keep a town from a village in the meantime.
  if (!c.player && !saving && r.chance(0.3)) dreamOfHeights(w, c, Math.min(plan.reserve, 4000));
  if (P > 520 && c.money > 9000 + plan.reserve && r.chance(0.06)) motorway(w, c);
  // Extend the city when lots run short. The heart of a block has no street: nothing will ever open a door there.
  const lots = [0, 0, 0, 0];
  for (let i = 0; i < CELLS; i++)
    if (
      w.owner[i] === c.id + 1 &&
      w.zone[i] &&
      !w.at[i] &&
      !w.road[i] &&
      w.roadBeside(cx(i), cy(i), 1) >= 0 &&
      !ofHamlet(w, i)
    )
      lots[w.zone[i] - 1]++;
  const need = lots.map((l, z) => (c.demand[z] > 4 ? c.demand[z] / 18 + 2 - l : -5)),
    z = need.indexOf(Math.max(...need));
  // A town lives by growing: a wanted district pays for itself, so it never waits for the next public building.
  // Under a golden rule, two times in three the streets wait until the savings are there: or they never would be.
  if (need[z] > 0 && c.money > 900 + Math.min(plan.reserve, 600) && (c.money > nestEgg(c) || r.chance(0.35))) {
    expand(w, c, z);
    // Booming towns open two sites at once.
    if (c.demand[z] > 45 && need[z] > 4 && c.money > 2500 + plan.reserve) expand(w, c, z);
  }
  if (!c.player || plan.policies) tend(w, c, p, plan.reserve);
  if (!c.player) {
    treasurer(w, c, saving);
    townPlanner(w, c, p);
    if (r.chance(0.1)) {
      c.roadworks = c.mains.care = planFor(c);
      c.plu.lots = plotsFor(c);
      const f = grantFor(c);
      if (f !== c.tech.fund) apply(w, c, { k: 'lab', fund: f });
    }
    lineBuilder(w, c, p, plan.reserve);
    unclog(w, c, plan.reserve);
    // Something to be proud of: a prosperous town shows what it has just found.
    if (c.money > BUILDINGS.proto.cost * 3 + plan.reserve && r.chance(0.1) && toShow(w, c)) place(w, c, 'proto', plan);
    industrialist(w, c, p, plan.reserve + saving, (t, v) =>
      t === 'rig'
        ? !!v && platform(w, c, v)
        : v
          ? outskirts(w, c, t, { ...plan, later: true }, v)
          : place(w, c, t, { ...plan, later: BUILDINGS[t].cost > LARGE }),
    );
  }
  if (plan.taxes) {
    const t = { ...c.taxes },
      flow = net(c);
    // Raised in the red, and a little when schools and stations keep being postponed.
    if (
      // Whoever denies the hole also refuses to say the word tax.
      (flow < 0 && c.money < (k.denial > 1 ? -day * k.denial * 0.5 : 12000)) ||
      (saving > c.money + flow * 8 && flow < 1000 && t.income < 11 && r.chance(0.25))
    ) {
      t.income = Math.min(15, t.income + 0.5);
      t.property = Math.min(14, t.property + 0.5);
      t.business = Math.min(13, t.business + 0.25);
    } else if (k.gifts > 1 && c.trust < 66 && c.electionDay - w.day < DAYS_PER_YEAR && t.income > 6 && r.chance(0.3)) {
      // Lower taxes this year, whoever pays for them next year.
      t.income -= 0.5;
      t.property = Math.max(6, t.property - 0.5);
    } else if (c.money > 45000 && flow > 400) {
      t.income = Math.max(5 + Math.max(0, p.social / 40), t.income - 0.5);
      t.business = Math.max(6, t.business - 0.25);
    }
    // Their word on taxes holds for as long as the coffers do: homes pay for it rather than wages.
    if (c.promises.includes('lowTaxes') && c.money > 1500) {
      if (t.income > c.taxes.income && t.income > 8) t.income = Math.max(8, c.taxes.income);
      else if (t.income > 8 && r.chance(0.4)) {
        t.income = Math.max(8, t.income - 0.5);
        t.property = Math.min(14, t.property + 0.25);
      }
    }
    if (t.income !== c.taxes.income || t.business !== c.taxes.business) apply(w, c, { k: 'tax', ...t });
  }
  // No new promises while the coffers are empty.
  if (plan.policies && r.chance(0.05) && P > 80 && c.money > 0) {
    const l = Object.entries(POLICIES)
      .map(([id, d]) => {
        let s = 0;
        for (const k in d.vec)
          s += ((d.vec as Record<string, number>)[k] * (p as unknown as Record<string, number>)[k]) / 100;
        if (id === 'rentCap' || id === 'socialHousing') s += (c.realty.index - 1.2) * 14;
        if (id === 'minWage' || id === 'wealthTax') s += (c.gini - 0.5) * 60;
        if (id === 'injection') s += c.society.addicts * 1.2;
        if (id === 'snowplows' && w.cal.season === 0) s += 14;
        if (id === 'altTraffic') s += c.smog ? 22 : -6;
        if (id === 'boilers') s += c.air.heating > 35 && c.pollution > 14 ? 14 : -4;
        if (id === 'quietNights') s += (c.noise - 14) * 1.2;
        if (id === 'firebans' && w.flames.size) s += 12;
        if (id === 'antimafia') s += (c.mafia.power * p.honest) / 90;
        if (id === 'mediators') s += c.gangs.length * 9;
        // Nobody wakes up in a dictatorship: each hard law calls for the one before it.
        if (id in STEEP) s -= Math.max(0, STEEP[id] - c.rule) * 5 + 14;
        // Fear of the street: some tighten their grip, others open a window.
        if ((LEAN[id] ?? 0) > 5) s += (c.dissent - 30) * (p.security - 25) * 0.008 + (atWar(w, c.id) ? 8 : 0);
        if ((LEAN[id] ?? 0) < 0) s += Math.max(0, c.dissent - 40) * (p.social + p.liberty + 40) * 0.006;
        if (CLASH.some(([a, b]) => (a === id && c.policies.includes(b)) || (b === id && c.policies.includes(a))))
          s -= 60;
        // What the charter settled is no longer the mayor's to decide.
        if (sealed(c, id, !c.policies.includes(id))) return [id, 0] as [string, number];
        // What earlier attempts taught this town hall.
        s += ((c.lessons[`p:${id}`] ?? 1) - 1) * 40;
        return [id, s] as [string, number];
      })
      .sort((a, b) => b[1] - a[1]);
    const add = l.find(([id, s]) => s > 14 && !c.policies.includes(id) && (c.cool[`thrift-${id}`] ?? 0) <= w.day);
    const bad = l.find(([id, s]) => s < -8 && c.policies.includes(id));
    if (bad) {
      apply(w, c, { k: 'policy', id: bad[0], on: false });
    } else if (add && c.policies.length < 6 && net(c) > (k.denial > 1 ? -day * 0.06 : 150)) {
      // The council may well refuse: only what was voted makes the news.
      if (apply(w, c, { k: 'policy', id: add[0], on: true }).ok)
        w.say(c.id, 'politics', `${c.name} adopte : ${POLICIES[add[0]].name}`);
    }
    if (r.chance(0.04)) {
      // A mayor only changes the rules if they clash with their convictions: the city keeps a unity of style.
      const like =
        knows(c, 'materials') && p.tradition < 10
          ? [5]
          : p.tradition > 25
            ? [0, 1, 2]
            : p.eco > 25
              ? [3]
              : p.tradition < -15
                ? [4, 5]
                : [0, 1, 2, 3, 4];
      c.plu = {
        style: like.includes(c.plu.style) ? c.plu.style : r.pick(like),
        height: p.tradition > 45 ? 2 : 3,
        green: p.eco > 25 ? 2 : p.liberty > 30 ? 0 : 1,
        lots: plotsFor(c),
      };
    }
    if (r.chance(0.12))
      c.school =
        p.tradition > 30
          ? 'discipline'
          : p.social > 30
            ? 'civics'
            : p.liberty > 30
              ? 'science'
              : r.pick(['balanced', 'trades', 'arts']);
  }
  for (const k of w.contracts)
    if (k.winner < 0 && !(c.id in k.bids) && c.money > 6000 + plan.reserve && r.chance(0.5))
      apply(w, c, {
        k: 'bid',
        id: k.id,
        subsidy: Math.round(Math.min(k.reward * k.days * r.range(0.05, 0.3), c.money * 0.15)),
      });
  if (r.chance(0.02)) {
    const o = r.pick(w.cities.filter((q) => q.id !== c.id && q.founded));
    if (o) {
      const near = Math.hypot(o.x - c.x, o.y - c.y) < 70;
      rel(w, c, o.id, r.range(-7, near ? 5 : 8));
    }
  }
}
/** A town slipping into the hands of gangs: its police comes before savings, then the raid. Who takes bribes looks away. */
function cleanup(w: World, c: City, p: Persona) {
  if (p.honest < -40 && c.crime < 60) return;
  for (const b of w.of(c.id, 'police')) if (!b.fund) apply(w, c, { k: 'tune', id: b.id, mode: b.mode, fund: 1 });
  if (c.mafia.pact || c.money < RAID + 600 || (c.cool.raid ?? 0) > w.day || !w.of(c.id, 'police').length) return;
  c.cool.raid = w.day + 14;
  raid(w, c);
}
/** Runs public buildings according to convictions and to the state of the treasury. */
function tuneBuildings(w: World, c: City, p: Persona) {
  const l = [...w.buildings.values()].filter((b) => b.city === c.id && !b.dead && isTunable(b.type));
  if (!l.length) return;
  const b = w.rng.pick(l);
  let fund: 0 | 1 | 2 = c.money < 2000 ? 0 : c.money > 40000 && p.social > 10 ? 2 : 1,
    mode = b.mode;
  if (b.type === 'police') mode = p.security > 40 ? 2 : p.liberty > 20 ? 1 : 0;
  else if (b.type === 'coal') mode = p.eco > 20 && c.money > 15000 ? 2 : 0;
  else if (b.type === 'clinic')
    mode = c.society.addicts > 12 && l.filter((q) => q.type === 'clinic').length > 1 ? 2 : p.social > 45 ? 1 : 0;
  else if (b.type === 'prison') mode = p.social > 15 ? 1 : 0;
  else if (b.type === 'farm') mode = p.eco > 35 ? 2 : p.eco < -35 ? 1 : 0;
  else if (b.type === 'lumber') mode = p.eco > 45 ? 2 : p.eco < -30 && p.skill < 70 ? 1 : 0;
  else if (b.type === 'gasworks' || b.type === 'sewer') mode = c.money > 12000 && p.skill > 60 ? 1 : 0;
  else if (b.type === 'univ') mode = p.tradition < 0 ? 1 : 0;
  if (b.type === 'police' && c.crime > ALARM * 0.7) fund ||= 1;
  if (mode !== b.mode || fund !== b.fund) apply(w, c, { k: 'tune', id: b.id, mode, fund });
}
const net = (c: City) =>
  Object.values(c.income).reduce((a, b) => a + b, 0) - Object.values(c.expense).reduce((a, b) => a + b, 0);

/** Connects the city to the map edge by the cheapest path (bucketed Dijkstra). */
/** Repairs what a storm, a war or a hasty bulldozer cut, as soon as a building runs dry because of it. */
function mend(w: World, c: City) {
  for (const k of NET_KEYS) {
    if (![...w.buildings.values()].some((b) => b.city === c.id && !b.dead && b.why === NETS[k].gone)) continue;
    let left = 150;
    for (let i = 0; i < CELLS && left; i++) {
      if (!w.road[i] || w.net[i] & NETS[k].bit || w.owner[i] !== c.id + 1) continue;
      const at = { x0: cx(i), y0: cy(i), x1: cx(i), y1: cy(i) };
      if (!apply(w, c, { k: 'net', net: k, on: true, ...at }).ok) return;
      left--;
    }
  }
}
/** Would paving `j` after `i` lay asphalt right beside a street that is already there? */
function doubles(w: World, i: number, j: number) {
  if (w.road[j]) return false;
  const s = Math.abs(j - i) === 1 ? MAP : 1;
  return [s, -s].some((k) => w.road[i + k] > 0 && w.road[j + k] > 0);
}
/** Close to town, an avenue follows the lines on which the next blocks will be drawn. */
const offGrid = (c: City, x: number, y: number, a: number) =>
  Math.hypot(x - c.x, y - c.y) < 34 && (a ? (y - c.y) % c.axis.by !== 0 : (x - c.x) % c.axis.bx !== 0);
export function connect(w: World, c: City): boolean {
  if (atWar(w, c.id) && w.rng.chance(0.7)) return false;
  const own: number[] = [];
  for (let i = 0; i < CELLS; i++) if (w.road[i] && w.owner[i] === c.id + 1) own.push(i);
  // From the streets of the hall: a stretch left by the town of old may well reach the edge and serve nobody.
  const hall = w.of(c.id, 'hall').find((b) => b.road >= 0),
    joined = hall ? own.filter((i) => w.roads.joined(hall.road, i)) : [],
    start = joined.length ? joined : own;
  if (!start.length) return false;
  const dist = new Float64Array(CELLS).fill(1e9),
    prev = new Int32Array(CELLS).fill(-1),
    B: number[][] = [[]];
  let end = -1;
  for (const s of start) {
    dist[s] = 0;
    B[0].push(s);
  }
  out: for (let d = 0; d < B.length; d++)
    for (const i of B[d] ?? []) {
      if (dist[i] < d) continue;
      const x = cx(i),
        y = cy(i);
      if ((x === 0 || y === 0 || x === MAP - 1 || y === MAP - 1) && !w.isWater(i)) {
        end = i;
        break out;
      }
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (!inMap(x + a, y + b)) continue;
        const j = idx(x + a, y + b);
        if (w.at[j] || (w.owner[j] && w.owner[j] !== c.id + 1 && !w.road[j])) continue;
        const turn = prev[i] >= 0 && i - prev[i] !== j - i ? 2 : 0,
          k =
            d +
            (w.road[j] ? 1 : w.isWater(j) ? 22 : 4 + Math.abs(w.height[j] - w.height[i]) * 5) +
            turn +
            (doubles(w, i, j) ? 16 : 0) +
            (offGrid(c, x, y, a) ? 6 : 0);
        if (k < dist[j]) {
          dist[j] = k;
          prev[j] = i;
          (B[k] ??= []).push(j);
        }
      }
    }
  if (end < 0) return false;
  const path: number[] = [];
  for (let i = end; i >= 0; i = prev[i]) if (!w.road[i]) path.push(i);
  const cost = path.reduce((s, i) => s + (w.isWater(i) ? COST.bridge : COST.avenue), 0);
  if (c.money < cost * 0.7) return false;
  c.money -= cost;
  for (const i of path) w.setRoad(i, 2);
  w.say(c.id, 'region', `${c.name} ouvre sa route vers l’extérieur`, { big: true });
  return true;
}

/**
 * Streets of a town founded again on its ruins: those of old rarely touch the new ones. Joins each street that serves a
 * home to the hall, since power and water follow the asphalt. The settlers pave it themselves, at no cost.
 */
export function rejoin(w: World, c: City) {
  const hall = [...w.buildings.values()].find((b) => b.city === c.id && b.type === 'hall' && !b.dead);
  if (!hall || hall.road < 0) return;
  const flood = () => {
    const seen = new Set([hall.road]);
    for (const i of seen)
      for (const j of [i + 1, i - 1, i + MAP, i - MAP])
        if (j >= 0 && j < CELLS && w.road[j] && Math.abs(cx(j) - cx(i)) < 2) seen.add(j);
    return seen;
  };
  let town = flood();
  for (const b of w.buildings.values()) {
    if (b.city !== c.id || b.type !== 'res' || b.dead || b.road < 0 || town.has(b.road)) continue;
    const way = route(
      [...town],
      (i) => i === b.road,
      (j, i) =>
        w.at[j] || w.isWater(j) || (w.owner[j] && w.owner[j] !== c.id + 1)
          ? -1
          : w.road[j]
            ? 1
            : 3 + Math.abs(w.height[j] - w.height[i]) * 4,
      160,
    );
    for (const i of way) if (!w.road[i]) w.setRoad(i, 1);
    if (way.length) town = flood();
  }
}

/**
 * Cheapest way to lay something linear between two sets of cells (bucketed Dijkstra), as straight as reasonable.
 * `step` returns the cost of a cell, or a negative number where nothing can pass.
 */
export function route(
  starts: number[],
  goal: (i: number, cost: number) => boolean,
  step: (j: number, from: number) => number,
  limit = 1e9,
  /** Where to go in the end, when the goal only compared places on the way. */
  chosen?: () => number,
): number[] {
  const dist = new Float64Array(CELLS).fill(1e9),
    prev = new Int32Array(CELLS).fill(-1),
    B: number[][] = [[...starts]];
  const back = (i: number) => {
    const p: number[] = [];
    for (let k = i; k >= 0; k = prev[k]) p.push(k);
    return p.reverse();
  };
  for (const s of starts) dist[s] = 0;
  for (let d = 0; d < B.length && d <= limit; d++)
    for (const i of B[d] ?? []) {
      if (dist[i] < d) continue;
      if (goal(i, d)) return back(chosen?.() ?? i);
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (!inMap(cx(i) + a, cy(i) + b)) continue;
        const j = idx(cx(i) + a, cy(i) + b),
          s = step(j, i);
        if (s < 0) continue;
        const k = d + s + (prev[i] >= 0 && i - prev[i] !== j - i ? 5 : 0);
        if (k < dist[j]) {
          dist[j] = k;
          prev[j] = i;
          (B[k] ??= []).push(j);
        }
      }
    }
  const end = chosen?.() ?? -1;
  return end >= 0 ? back(end) : [];
}
const atEdge = (i: number) => cx(i) === 0 || cy(i) === 0 || cx(i) === MAP - 1 || cy(i) === MAP - 1;

/** Noisy, dirty or smelly: kept away from homes. */
const NASTY = new Set<BType>([
  'well',
  'steelworks',
  'refinery',
  'carworks',
  'sewer',
  'gasworks',
  'biogas',
  'farm',
  'lumber',
  'depot',
  'quarry',
  'mine',
  'dump',
  'recycler',
  'airport',
  'airbase',
  'intl',
  'arms',
  'spaceport',
]);
const nasty = (t: BType) => BUILDINGS[t].pollution > 2.5 || NASTY.has(t);
/** How far from its streets a town goes to find a large plot, and how many plots it compares. */
const REACH = 26,
  SITES = 70;

/**
 * Large works do not fit in a block: looks around the town for a wide, flat, empty plot, buys it, and lays the street
 * that leads to it. Fields and quarries end up in the country, hospitals next to the last houses, ports on the water.
 */
export function outskirts(
  w: World,
  c: City,
  t: BType,
  plan: { reserve: number; later?: boolean; near?: boolean },
  on?: Deposit,
): boolean {
  const d = BUILDINGS[t],
    n = d.size,
    hall = w.of(c.id, 'hall')[0],
    me = c.id + 1,
    kept = staked(w, c),
    free = (i: number) =>
      (!w.owner[i] || w.owner[i] === me) &&
      !kept.has(i) &&
      !w.at[i] &&
      !w.wall[i] &&
      !w.rail[i] &&
      !taken(w.span[i]) &&
      (isHarbour(t) || w.height[i] >= WATER),
    W1 = MAP + 1,
    // Running sums: any square is judged empty, wooded or lived-in with four readings.
    busy = new Int32Array(W1 * W1),
    lived = new Int32Array(W1 * W1);
  if (!hall || hall.road < 0) return false;
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const i = idx(x, y),
        k = (y + 1) * W1 + x + 1,
        sum = (l: Int32Array) => l[k - 1] + l[k - W1] - l[k - W1 - 1];
      busy[k] = sum(busy) + (free(i) && !w.road[i] ? (w.zone[i] ? 1 : 0) : 100);
      lived[k] = sum(lived) + (w.at[i] || (w.zone[i] && w.owner[i] === me) ? 1 : 0);
    }
  const total = (l: Int32Array, x0: number, y0: number, x1: number, y1: number) => {
    const a = Math.max(0, x0),
      b = Math.max(0, y0),
      e = Math.min(MAP, x1),
      f = Math.min(MAP, y1);
    return l[f * W1 + e] - l[b * W1 + e] - l[f * W1 + a] + l[b * W1 + a];
  };
  const comp = w.roads.components(),
    starts: number[] = [];
  for (let i = 0; i < CELLS; i++) if (w.road[i] && w.owner[i] === me && comp[i] === comp[hall.road]) starts.push(i);
  let best: { x: number; y: number; end: number; score: number } | null = null,
    seen = 0;
  const bad = nasty(t),
    far0 = plan.near ? 6 : 14,
    tried = new Set<number>();
  const judge = (i: number, far: number) => {
    const X = cx(i),
      Y = cy(i);
    for (const s of [0, n >> 1, n - 1])
      for (const [x, y] of [
        [X + 1, Y - s],
        [X - n, Y - s],
        [X - s, Y + 1],
        [X - s, Y - n],
      ]) {
        if (x < 1 || y < 1 || x + n >= MAP || y + n >= MAP || tried.has(idx(x, y))) continue;
        tried.add(idx(x, y));
        if (on && Math.hypot(on.x - x - (n - 1) / 2, on.y - y - (n - 1) / 2) > on.r) continue;
        const taken = total(busy, x, y, x + n, y + n);
        // A few zoned lots can be bought back, not a whole district.
        if (taken > n) continue;
        // Rockets are heard from afar: their pad looks for a place without neighbours.
        if (t === 'spaceport' && total(lived, x - far0, y - far0, x + n + far0, y + n + far0) > 3) continue;
        const f = w.footprint(x, y, n);
        let lo = 99,
          hi = 0,
          own = 0,
          trees = 0;
        for (const j of f) {
          lo = Math.min(lo, w.height[j]);
          hi = Math.max(hi, w.height[j]);
          if (w.owner[j] === me) own++;
          trees += w.tree[j];
        }
        if ((!isHarbour(t) && hi - lo > slopeMax(n)) || siteIssue(w, c, t, x, y)) continue;
        seen++;
        const dist = Math.hypot(x + n / 2 - c.x, y + n / 2 - c.y),
          near = total(lived, x - 3, y - 3, x + n + 3, y + n + 3),
          score =
            -far * 2.2 -
            (hi - lo) * 2 -
            taken * 4 -
            (t === 'lumber' ? 0 : trees * 0.12) +
            own * 0.25 -
            (bad ? near * 0.8 + Math.abs(dist - 22) * 0.8 : dist * 1.1 - Math.min(near, 14) * 0.5) +
            w.rng.range(0, 4) -
            (FRAIL.has(t) ? Math.min(60, w.nuisance[idx(x, y)]) * 0.9 : 0);
        if ((!best || score > best.score) && (isHarbour(t) || !steep(w, x, y, n))) best = { x, y, end: i, score };
      }
    return seen >= (on ? 8 : SITES);
  };
  const p = route(
    starts,
    judge,
    (j, i) => (free(j) && w.height[j] >= WATER ? (w.road[j] ? 1 : 3 + Math.abs(w.height[j] - w.height[i]) * 4) : -1),
    REACH * (on ? 7 : 3),
    () => best?.end ?? -1,
  );
  if (!p.length || !best) return false;
  const site = best as { x: number; y: number },
    fresh = p.filter((i) => !w.road[i]).length,
    buy = [...p, ...w.footprint(site.x, site.y, n)].filter((i) => !w.owner[i]).length,
    price = plan.later ? 0 : priceHere(w, c, t) * 1.1 + (d.cat === 'energy' ? 0 : plan.reserve);
  if (c.money < price + buy * COST.annex + fresh * COST.street * 1.2 + 200) return false;
  const turns = RoadNet.corners(p);
  const wild = p.some((i) => !w.owner[i]);
  for (let k = 1; k < turns.length; k++) {
    const seg = { x0: cx(turns[k - 1]), y0: cy(turns[k - 1]), x1: cx(turns[k]), y1: cy(turns[k]) };
    // A country road nobody owns has to be taken over too: land beside it would not touch the territory otherwise.
    if (wild) apply(w, c, { k: 'annex', ...seg });
    if (fresh) apply(w, c, { k: 'road', level: 1, ...seg });
  }
  apply(w, c, { k: 'annex', x0: site.x, y0: site.y, x1: site.x + n - 1, y1: site.y + n - 1 });
  return apply(w, c, { k: 'build', type: t, ...site, plan: plan.later }).ok;
}
/** Plants a platform over a deposit at sea, as close to its middle as the shore allows. */
function platform(w: World, c: City, v: Deposit): boolean {
  const n = BUILDINGS.rig.size;
  for (const i of cellsOf(v).sort(
    (a, b) => Math.hypot(cx(a) - v.x, cy(a) - v.y) - Math.hypot(cx(b) - v.x, cy(b) - v.y),
  ))
    if (
      apply(w, c, {
        k: 'build',
        type: 'rig',
        x: Math.max(0, cx(i) - (n >> 1)),
        y: Math.max(0, cy(i) - (n >> 1)),
        plan: true,
      }).ok
    )
      return true;
  return false;
}
/** Brings every line of the town alongside its station: rails never stop at the corner of a building. */
export function platforms(w: World, c: City) {
  const free = (i: number) =>
    !w.at[i] && !w.wall[i] && !w.road[i] && !w.isWater(i) && (!w.owner[i] || w.owner[i] === c.id + 1);
  for (const b of w.of(c.id, 'station')) {
    const l = quay(w, b, free);
    if (!l) continue;
    const two = l.some((i) => w.rail[i] > 1),
      [a, z] = [l[0], l[l.length - 1]];
    apply(w, c, { k: 'rail', x0: cx(a), y0: cy(a), x1: cx(z), y1: cy(z), pts: l, two });
  }
}
/** Joins the station to the closest railway: another city's station, an existing track, or the edge of the map. */
export function railway(w: World, c: City, reserve: number): boolean {
  const linked = (b: Building, far: boolean) =>
      w.lines.some((l) => l.k === 'train' && stops(l).includes(b.id) && (!far || (l.b >= 0 && l.b !== l.a))),
    all = w.of(c.id, 'station'),
    alone = all.find((b) => !linked(b, false)),
    // Once served by the national network, a rich city pays for a line to its neighbour.
    s = alone ?? (c.money > 14000 + reserve ? all.find((b) => !linked(b, true)) : undefined);
  if (!s) return false;
  const free = (i: number) => !w.at[i] && !w.wall[i],
    reach = around(s, 2, (i) => beside(s, 2, i) && free(i) && (!w.owner[i] || w.owner[i] === c.id + 1)),
    // A second line leaves from the platform already there: trains run through the station.
    laid = around(s, 2, (i) => w.rail[i] > 0),
    // Otherwise a straight platform first, and the bend beyond it. The canopies stand on the side away from the street.
    off = (l: number[]) => (s.road < 0 ? 0 : Math.hypot(cx(l[1]) - cx(s.road), cy(l[1]) - cy(s.road))),
    clear = (i: number) =>
      free(i) && !w.road[i] && !w.isWater(i) && (!w.owner[i] || w.owner[i] === c.id + 1) && !w.rail[i],
    leave = (ok: (i: number) => boolean) => {
      const p = laid.length ? route(laid, ok, step) : [];
      if (p.length) return p;
      for (const side of sides(s).sort((a, b) => off(b) - off(a))) {
        const back = [...side].reverse(),
          // Room for the buffers past the platform is welcome, not required.
          berths = [side, back, side.slice(1), back.slice(1)].filter((l) => l.every(clear)),
          q = berths.length ? route([...new Set(berths.map((l) => l[l.length - 1]))], ok, step) : [],
          fit = berths.find((l) => l[l.length - 1] === q[0] && !l.slice(0, -1).some((i) => q.includes(i)));
        if (fit) return [...fit.slice(0, -1), ...q];
      }
      return route(reach, ok, step);
    },
    ends = new Set<number>();
  for (const o of w.cities) {
    if (o.id === c.id || (c.relations[o.id] ?? 50) < 40) continue;
    for (const b of w.of(o.id, 'station')) for (const i of around(b, 2, free)) if (beside(b, 2, i)) ends.add(i);
  }
  const step = (j: number, i: number) => {
      if (!free(j)) return -1;
      const o = w.owner[j];
      if (o && o !== c.id + 1 && (w.zone[j] || (c.relations[o - 1] ?? 50) < 40)) return -1;
      const hill = Math.abs(w.height[j] - w.height[i]);
      // Tracks avoid slopes, water, districts, and running along a street.
      return w.rail[j]
        ? 1
        : 5 + hill * 9 + (w.isWater(j) ? 26 : 0) + (w.road[j] ? (w.road[i] ? 40 : 7) : 0) + (w.zone[j] ? 14 : 0);
    },
    // A neighbour is worth a detour; the rest of the country is the fallback.
    near = ends.size ? leave((i) => ends.has(i)) : [],
    away = alone ? leave(atEdge) : [],
    p = near.length && (!alone || near.length < away.length * 2 + 30) ? near : away;
  if (p.length < 4) return false;
  const cost = p.reduce((n, i) => n + (w.rail[i] ? 0 : w.isWater(i) ? COST.railBridge : COST.rail), 0);
  // A station without a single train is money asleep: its first line only leaves the week's wages in the till.
  if (c.money < cost + Math.min(reserve, alone ? 400 : 4000)) return false;
  // In one go: either the whole line gets built or none of it. Half a railway leads nowhere.
  const a = p[0],
    b = p[p.length - 1];
  return p.length <= MAX_COURSE && apply(w, c, { k: 'rail', x0: cx(a), y0: cy(a), x1: cx(b), y1: cy(b), pts: p }).ok;
}
/** Turns the empty stretch of the way out of town into a motorway. */
export function motorway(w: World, c: City): boolean {
  const hall = w.of(c.id, 'hall')[0],
    exit = hall?.road >= 0 ? w.roads.exitFor(hall.road) : -1,
    p = exit >= 0 ? w.roads.path(hall.road, exit) : null;
  if (!p) return false;
  // The longest stretch in the open, along which nobody has a front door.
  const open = (i: number) =>
    w.road[i] === 2 &&
    !w.flow[i] &&
    Math.hypot(cx(i) - c.x, cy(i) - c.y) > 13 &&
    [1, -1, MAP, -MAP].every((d) => !w.at[i + d]) &&
    (!w.owner[i] || w.owner[i] === c.id + 1);
  let l: number[] = [],
    run: number[] = [];
  for (const i of p) {
    run = open(i) ? [...run, i] : [];
    if (run.length > l.length) l = run;
  }
  if (l.length < 9 || l.length * COST.highway * 2 > c.money * 0.7) return false;
  // The second carriageway goes on whichever side is free.
  const done = [l, [...l].reverse()].some(
    (q) =>
      apply(w, c, {
        k: 'road',
        level: 3,
        x0: cx(q[0]),
        y0: cy(q[0]),
        x1: cx(q[q.length - 1]),
        y1: cy(q[q.length - 1]),
        pts: q,
      }).ok,
  );
  if (done) w.say(c.id, 'region', `${c.name} inaugure son autoroute`, { x: cx(l[0]), y: cy(l[0]), big: true });
  return done;
}

/** Those whom smoke and lorries harm most: nobody opens a school against the fence of a tip. */
const FRAIL = new Set<BType>([
  'school',
  'clinic',
  'hospital',
  'park',
  'garden',
  'univ',
  'library',
  'pool',
  'culture',
  'temple',
]);
/** Homes and frail places within three cells of a plot. */
function neighbours(w: World, x: number, y: number, n: number) {
  let k = 0;
  for (const i of w.footprint(x - 3, y - 3, n + 6)) {
    const b = w.at[i] ? w.buildings.get(w.at[i]) : undefined;
    if (b && !b.dead && (b.type === 'res' || FRAIL.has(b.type))) k++;
  }
  return k;
}
/** Finds the best free spot along a connected road. */
/**
 * A town built up to its last plot still needs a police station: the mayor buys out one small house where the service is
 * missed most, a ruin if there is one. Same price and same anger as when a player does it.
 */
function makeRoom(w: World, c: City, t: BType, plan: { reserve: number; later?: boolean }): boolean {
  const d = BUILDINGS[t];
  if (d.size > 1 || !d.service || c.pop < 260) return false;
  const lay = w.cover[d.service];
  let best: Building | null = null,
    top = -1e9;
  for (const b of w.of(c.id, 'res')) {
    if (b.n > 1 || b.lv > 1 || b.listed || b.site || b.fire || b.road < 0 || ofHamlet(w, w.cellOf(b))) continue;
    const s = (b.dead ? 25 : 0) - lay[w.cellOf(b)] * 0.55 - Math.hypot(b.x - c.x, b.y - c.y) * 0.3 - b.res.length * 2;
    if (s > top) [top, best] = [s, b];
  }
  if (!best) return false;
  const { x, y } = best,
    due = best.dead ? 0 : expropriation(w, best) * lever(c, 'seize');
  if (c.money < due + 200 + (plan.later ? 0 : priceHere(w, c, t) + plan.reserve)) return false;
  if (!apply(w, c, { k: 'bulldoze', only: 'building', x0: x, y0: y, x1: x, y1: y }).ok) return false;
  return apply(w, c, { k: 'build', type: t, x, y, plan: plan.later }).ok;
}
/** Megawatts from which a fall beats a windmill. */
const WORTH = 40;
/** The best fall of its own land next to a street, or -1. */
function fallFor(w: World, c: City): number {
  const seen = new Set<number>(),
    kept = staked(w, c);
  let best = WORTH - 1,
    at = -1;
  for (const p of w.places) {
    if (!p.line) continue;
    for (let k = 0; k + 1 < p.line.length; k += 2)
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const [x, y] = [Math.round(p.line[k]) + a, Math.round(p.line[k + 1]) + b];
          if (!inMap(x, y)) continue;
          const i = idx(x, y);
          if (seen.has(i)) continue;
          seen.add(i);
          if (w.owner[i] !== c.id + 1 || kept.has(i) || w.at[i] || w.road[i] || w.rail[i] || w.wall[i] || w.isWater(i))
            continue;
          if (taken(w.span[i]) || w.roadBeside(x, y, 1) < 0) continue;
          const mw = headrace(w.places, w.height, x, y)?.mw ?? 0;
          if (mw > best && !siteIssue(w, c, 'mill', x, y)) [best, at] = [mw, i];
        }
  }
  return at;
}
export function place(w: World, c: City, t: BType, plan: { reserve: number; later?: boolean }): boolean {
  const d = BUILDINGS[t];
  if (lockOf(w, c, t)) return false;
  if (!plan.later && c.money < priceHere(w, c, t) + (d.cat === 'energy' ? 0 : plan.reserve)) return false;
  // The nearest knoll that nobody digs yet, before the side of a mountain.
  if (t === 'quarry') {
    const used = new Set([...w.buildings.values()].filter((b) => b.type === t).map((b) => veinUnder(w, b)?.id)),
      l = w.veins
        .filter((v) => v.k === 'stone' && v.left > v.size * 0.1 && !used.has(v.id))
        .map((v) => [v, Math.hypot(v.x - c.x, v.y - c.y)] as const)
        .filter(([, far]) => far < 60)
        .sort((a, b) => a[1] - b[1]);
    for (const [v] of l.slice(0, 3)) if (outskirts(w, c, t, plan, v)) return true;
  }
  if (t === 'mill') {
    const at = fallFor(w, c);
    return at >= 0 && apply(w, c, { k: 'build', type: t, x: cx(at), y: cy(at), plan: plan.later }).ok;
  }
  if (d.size > 2 && !isGreen(t)) {
    if (outskirts(w, c, t, plan)) return true;
    // No desert within reach: closer, and too bad for those who sleep there.
    if (t === 'spaceport' && outskirts(w, c, t, { ...plan, near: true })) return true;
    if (d.shore || d.minH || PICKY.has(t) || t === 'lumber' || t === 'ski') c.lessons[t] = 0.6;
    return false;
  }
  const comp = w.roads.components(),
    hall = w.of(c.id, 'hall')[0],
    main = hall?.road >= 0 ? comp[hall.road] : 0,
    dirty = nasty(t),
    lay = d.service ? w.cover[d.service] : null,
    // A car park stands where people look for one.
    spot = isCarPark(t) ? hunted(w, c).at : null,
    kept = staked(w, c),
    falls = t === 'lookout' ? fallsOf(w.places, w.height) : [],
    R = 46;
  let best = -1e9,
    bx = -1,
    by = -1,
    tried = 0;
  for (let y = Math.max(0, c.y - R); y < Math.min(MAP - 1, c.y + R); y++)
    for (let x = Math.max(0, c.x - R); x < Math.min(MAP - 1, c.x + R); x++) {
      if (w.owner[idx(x, y)] !== c.id + 1) continue;
      if (!inMap(x + d.size - 1, y + d.size - 1)) continue;
      const f = w.footprint(x, y, d.size);
      if (
        f.some(
          (i) =>
            w.owner[i] !== c.id + 1 ||
            kept.has(i) ||
            w.at[i] ||
            w.road[i] ||
            w.rail[i] ||
            taken(w.span[i]) ||
            w.wall[i] ||
            w.height[i] < WATER,
        )
      )
        continue;
      if ((d.shore || d.minH || PICKY.has(t) || t === 'lumber' || t === 'ski') && siteIssue(w, c, t, x, y)) continue;
      if (t === 'lookout' && !outlookOf(falls, x, y, d.size)) continue;
      const h = f.map((i) => w.height[i]);
      if (Math.max(...h) - Math.min(...h) > slopeMax(d.size)) continue;
      const rd = isGreen(t) ? w.strollFrom(x, y, d.size) : w.roadBeside(x, y, d.size);
      if (rd < 0 || comp[rd] !== main) continue;
      const dist = Math.hypot(x - c.x, y - c.y);
      let s =
        d.cat === 'defense' && t !== 'bunker' && t !== 'sam'
          ? -Math.abs(dist - 14)
          : dirty
            ? Math.min(dist, 24) * 2.4
            : d.cat === 'energy'
              ? Math.min(dist, 14)
              : -dist * (lay ? 0.7 : 1);
      // A station wants open country for its tracks, not the middle of a block.
      if (t === 'station') s -= Math.abs(dist - 13) * 1.5;
      if (isGreen(t)) s = s * 0.5 + setting(w, t, x, y, d.size);
      if (spot) s = -(Math.abs(x - spot.x) + Math.abs(y - spot.y)) * 2;
      if (lay) s -= lay[idx(x, y)] * 0.55;
      s -= f.filter((i) => w.zone[i]).length * (isGreen(t) ? 2 : 6);
      if (dirty) s -= Math.min(16, neighbours(w, x, y, d.size)) * 2.5;
      else if (FRAIL.has(t)) s -= Math.min(60, w.nuisance[idx(x, y)]) * 0.9;
      s += w.rng.range(0, 6);
      // Looking for a way through the hills takes time: only for a plot that would be chosen.
      if (t === 'trail' && (s <= best || ++tried > 15 || siteIssue(w, c, t, x, y))) continue;
      if (s > best && !steep(w, x, y, d.size)) {
        best = s;
        bx = x;
        by = y;
      }
    }
  // No square is worth having in the middle of nowhere.
  if (bx < 0 && isGreen(t)) return false;
  if (bx < 0 && (d.shore || d.size > 1) && outskirts(w, c, t, plan)) return true;
  if (bx < 0 && (d.shore || d.minH || PICKY.has(t) || t === 'lumber' || t === 'lookout' || t === 'trail')) {
    c.lessons[t] = 0.6;
    return false;
  }
  if (bx < 0 && makeRoom(w, c, t, plan)) return true;
  if (bx < 0) {
    expand(w, c, dirty ? 2 : 0, true);
    return false;
  }
  return apply(w, c, { k: 'build', type: t, x: bx, y: by, plan: plan.later }).ok;
}

/** What makes one residential block unlike the next: a corner kept for facilities, shops, a square, a lane, gardens. */
function character(w: World, c: City, x0: number, y0: number, x1: number, y1: number) {
  const r = w.rng,
    wide = x1 - x0,
    deep = y1 - y0,
    zone = (z: number, a: number, b: number, e: number, f: number) =>
      apply(w, c, { k: 'zone', zone: z, x0: a, y0: b, x1: e, y1: f }),
    green = (x: number, y: number) => {
      const q = idx(x, y);
      if (w.at[q] || w.road[q] || w.isWater(q)) return;
      w.zone[q] = 0;
      w.tree[q] = r.int(1, 2);
      w.touch(q);
    },
    kind = r.pick([
      'corner',
      'corner',
      'corner',
      'shops',
      'plain',
      c.plu.green ? 'square' : 'plain',
      wide > 6 ? 'lane' : 'shops',
      c.plu.green === 2 ? 'gardens' : 'parade',
    ]);
  if (kind === 'corner') zone(0, x1 - 2, y0 + 1, x1 - 1, y0 + 2);
  else if (kind === 'shops') zone(2, x0 + 1, y0 + 1, x0 + 2, y0 + 1);
  else if (kind === 'parade') zone(2, x0 + 1, y0 + 1, x1 - 1, y0 + 1);
  else if (kind === 'square') {
    // A few trees in the middle of the front, homes all around.
    const m = (x0 + x1) >> 1;
    for (let y = y0 + 1; y < Math.min(y1, y0 + 3); y++) for (let x = m; x < m + 2; x++) green(x, y);
  } else if (kind === 'lane') {
    // A narrow street cuts long blocks in two.
    const m = x0 + r.int(3, wide - 3);
    apply(w, c, { k: 'road', level: 1, x0: m, y0, x1: m, y1 });
  } else if (kind === 'gardens' && deep > 3) for (let x = x0 + 1; x < x1; x += 2) green(x, y0 + 2);
}
/** Opens a new block: buys land, roads around it, zoning inside. */
export function expand(w: World, c: City, zone: number, blank = false): boolean {
  const { bx, by } = c.axis,
    comp = w.roads.components(),
    hall = w.of(c.id, 'hall')[0],
    main = hall?.road >= 0 ? comp[hall.road] : 0,
    kept = staked(w, c),
    r = w.rng;
  let best = -1e9,
    bi = 0,
    bj = 0,
    ok = false;
  const N = 9;
  for (let j = -N * 2; j <= N * 2; j++)
    for (let i = -N; i <= N; i++) {
      const x0 = c.x + i * bx,
        y0 = c.y + j * by,
        x1 = x0 + bx,
        y1 = y0 + by;
      if (!inMap(x0, y0) || !inMap(x1, y1)) continue;
      let free = 0,
        touch = 0,
        bad = 0,
        newRoad = 0;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const q = idx(x, y),
            o = w.owner[q];
          if (o && o !== c.id + 1) {
            bad = 9;
            break;
          }
          if (x === x0 || x === x1 || y === y0 || y === y1) {
            if (w.rail[q]) bad += 3;
            if (w.road[q]) {
              if (comp[q] === main) touch++;
            } else {
              newRoad++;
              if (w.isWater(q)) bad++;
              if (w.at[q] || w.wall[q]) bad += 3;
              // A street through the future school would send its money back.
              if (kept.has(q)) bad += 9;
            }
          } else if (
            !w.road[q] &&
            !w.rail[q] &&
            !taken(w.span[q]) &&
            !w.at[q] &&
            !w.zone[q] &&
            !w.isWater(q) &&
            !kept.has(q)
          )
            free++;
        }
      const tot = (bx - 1) * (by - 1);
      if (bad > 3 || !touch || free < tot * 0.55 || newRoad === 0) continue;
      const d = Math.hypot((i + 0.5) * bx, (j + 0.5) * by),
        pol = w.pollution[idx(x0 + 1, y0 + 1)];
      const s =
        -d +
        free * 0.35 -
        bad * 2 +
        (zone === 0 ? -pol * 0.5 : zone === 1 ? -d * 0.25 : d * 0.55 + pol * 0.4) +
        r.range(0, 5);
      if (s > best) {
        best = s;
        bi = i;
        bj = j;
        ok = true;
      }
    }
  if (!ok) return false;
  const x0 = c.x + bi * bx,
    y0 = c.y + bj * by,
    x1 = x0 + bx,
    y1 = y0 + by,
    land: number[] = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) if (w.owner[idx(x, y)] !== c.id + 1) land.push(idx(x, y));
  const purse = c.money;
  if (land.length && !annex(w, c, land).ok) return false;
  for (const [a, b, e, f] of [
    [x0, y0, x1, y0],
    [x0, y1, x1, y1],
    [x0, y0, x0, y1],
    [x1, y0, x1, y1],
  ])
    apply(w, c, {
      k: 'road',
      level: (a === e && a === c.x) || (b === f && b === c.y) ? 2 : 1,
      x0: a,
      y0: b,
      x1: e,
      y1: f,
    });
  if (!blank) {
    apply(w, c, { k: 'zone', zone: zone + 1, x0: x0 + 1, y0: y0 + 1, x1: x1 - 1, y1: y1 - 1 });
    // Shops on the street side, homes behind: lively districts rather than dead zones.
    // A town large enough for a supermarket gives it the depth it needs.
    const row = y0 + 1 + largest(w, c, 1);
    if (zone === 1 && row < y1) apply(w, c, { k: 'zone', zone: 1, x0: x0 + 1, y0: row, x1: x1 - 1, y1: y1 - 1 });
    // Garden city: a planted court at the heart of the block.
    if (zone === 0 && c.plu.green === 2 && by > 3)
      for (let x = x0 + 2; x < x1 - 1; x++) {
        const q = idx(x, y0 + 2);
        if (!w.at[q] && w.zone[q]) {
          w.zone[q] = 0;
          w.tree[q] = r.int(1, 3);
          w.touch(q);
        }
      }
    if (zone === 0) character(w, c, x0, y0, x1, y1);
    // Developers who will sell the plots pay for most of the streets.
    c.money += (purse - c.money) * DEVELOPERS;
  }
  return true;
}
/** Share of a new district paid by those who will build it. */
const DEVELOPERS = 0.6;
/** The deputy's plan: cautious, limited to delegated powers. */
export function deputyPlan(c: City): Plan {
  return {
    persona: {
      ...c.persona,
      honest: c.deputy.honesty,
      skill: Math.min(100, c.deputy.competence + (knows(c, 'assistant') ? 20 : 0)),
    },
    reserve: clamp(c.money * 0.25, 1500, 12000),
    taxes: c.deputy.taxes,
    policies: c.deputy.policies,
  };
}
