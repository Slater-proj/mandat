/**
 * Citizens' mind: utility AI.
 * At the end of each activity, a citizen scores every option from their needs, character, the hour, the weather, distance
 * and the political situation, then chooses. The three best scores are kept and visible in the game.
 */

import {
  ADULT,
  type BType,
  BUILDINGS,
  CELLS,
  CHILD,
  cx,
  cy,
  HOBBY_BEST,
  HOBBY_PLACE,
  hoursOf,
  idx,
  inMap,
  isOpen,
  type Load,
  levelOver,
  MATCH,
  OUTINGS,
  peril,
  type Rest,
  ROAD_TIME,
  regimeAt,
  restOf,
  SHIFTS,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type TripDTO,
  type TripMode,
  venueOf,
  YARD,
} from '@mandat/shared';
import { beachOf, swimWeather } from './beach.ts';
import { actIndex, advice, OUT, perceive, reflect } from './brain.ts';
import { dayWork, workplace } from './builders.ts';
import { call } from './calls.ts';
import { prayers } from './creeds.ts';
import { cycles, rackNear, rides } from './garage.ts';
import { haven, heldBy } from './garrison.ts';
import { awaited, betroth, eager, enjoyed } from './gatherings.ts';
import { crash, crashRisk, shaken, streets } from './hazards.ts';
import { bent, gaitOf, reckless, warmth, zeal } from './humours.ts';
import { ANGLERS, angling, goesHunting, HUNTERS, outing, WATCHERS, watching } from './hunting.ts';
import { lever } from './levers.ts';
import { climb, DRIVE, sell } from './lives.ts';
import { marching, of } from './marches.ts';
import { marvelsOf } from './marvels.ts';
import { drawn, saw } from './onlookers.ts';
import { goingOut, outingHour, party, pay, stay } from './outings.ts';
import { circled, park, unpark } from './parking.ts';
import { befriend, mark, remember } from './people.ts';
import { local } from './quarters.ts';
import { clamp } from './rng.ts';
import { RoadNet } from './roads.ts';
import { lineFor } from './routes.ts';
import { gossip } from './rumours.ts';
import { onSlopes, slopesCall } from './ski.ts';
import { dayOff, fairWeather, outside, roadPace, skyMoment, snowDay } from './sky.ts';
import { calling, invited } from './speech.ts';
import { refuge } from './squats.ts';
import { escort } from './stars.ts';
import { away } from './strikes.ts';
import { spend } from './till.ts';
import { onTrail, trailCall } from './trails.ts';
import { harden, shift } from './views.ts';
import { booked, care, hasRoom, isWard } from './wards.ts';
import { dread, haunted } from './witness.ts';
import type { Act, Agent, Building, City, World } from './world.ts';

/**
 * What somebody could do now: activity, score, place, duration in hours. One table for everybody, filled again at every
 * decision: a town takes tens of thousands of them a day.
 */
const what: Act[] = [],
  score: number[] = [],
  where: (Building | null)[] = [],
  long: number[] = [];
let offers = 0;
function offer(act: Act, value: number, place: Building | null, hours: number) {
  what[offers] = act;
  score[offers] = value;
  where[offers] = place;
  long[offers++] = hours;
}
/** The best offer, these two apart. The first one wins a tie. -1 when nothing is left. */
function best(but: number, nor: number) {
  let b = -1;
  for (let i = 0; i < offers; i++) if (i !== but && i !== nor && (b < 0 || score[i] > score[b])) b = i;
  return b;
}
/** Notes the reason number `k` of a decision, for whoever asks. */
function why(a: Agent, k: number, i: number) {
  if (i < 0) {
    a.why.length = Math.min(a.why.length, k);
    return;
  }
  const v = Math.round(score[i]),
    q = a.why[k];
  if (!q) a.why[k] = [what[i], v];
  else {
    q[0] = what[i];
    q[1] = v;
  }
}
const H = TICKS_PER_HOUR;
/** Most dangerous cell there can be (see `peril`). */
const WORST = 10;
/** Free time that does the body good. */
const HEALTHY = new Set<BType>(['park', 'garden', 'stadium', 'sports', 'pool', 'ski', 'gym', 'pitch', 'trail']);
/** Index of the hikers in HOBBIES. */
const HIKING = 5;
/** Younger than this, nobody goes out alone except to school. */
export const LITTLE = 6;
/** Hour at which children are expected in bed. */
const BEDTIME = 20.5;
/** Those who have a dog, for life: about one household in six. */
export const hasDog = (a: Agent) => a.id % 9 === 4;
/** What parents do with the little ones at their side. */
const TOGETHER = new Set<Act>(['leisure', 'social', 'shop', 'beach', 'worship', 'clinic']);

/** A week of sales is made in the five or six days when the shop is open and its staff there. */
const OPEN_WEEK = 1.25;
/** Offices close two days in seven, and their graduates cost more: a day at the desk must bring in the rest. */
const DESK_WEEK = 1.45;
/** Days when a team stays at home: the place is shut, or it is the turn of this one to rest while others keep it open. */
function resting(a: Agent, b: Building, day: number, rest: Rest): boolean {
  if (b.type === 'ind' || b.type === 'hall' || b.type === 'school' || b.type === 'univ') return rest > 0;
  if (b.type !== 'com' && b.type !== 'mall' && !venueOf(b.type)) return false;
  return hoursOf(b, rest) === null || (!rest && a.id % 5 === day % 7);
}
function nearest(w: World, a: Agent, list: Building[], ok?: (b: Building, far: number) => boolean): Building | null {
  const from = w.buildings.get(a.at) ?? w.buildings.get(a.home);
  let best: Building | null = null,
    bd = 1e9;
  const n = Math.min(list.length, 7);
  for (let k = 0; k < n; k++) {
    const b = list.length <= 7 ? list[k] : w.rng.pick(list);
    let d = from ? Math.abs(b.x - from.x) + Math.abs(b.y - from.y) : 0;
    if (!b.on || (ok && !ok(b, d))) continue;
    // A place where something happened to them is further away than it looks; one they loved is closer.
    if (scared) d -= dread(w, a, b) * 0.6;
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}
/** Whoever decides now carries the memory of a place (see `dread`). */
let scared = false;
/** What they go to whatever happened there. */
const BOUND = new Set<Act>(['home', 'sleep', 'eat', 'dog', 'work', 'study', 'clinic', 'shelter', 'jail']);
const tip = new Float64Array(OUT);
const isNight = (h: number) => h >= 22 || h < 6;
/** Breakfast, lunch, dinner: one is hungry at other hours too, but sits down at these. */
const mealtime = (h: number) => (h >= 6 && h < 8.5) || (h >= 11.5 && h < 14) || (h >= 18.5 && h < 21);

/** Still at the age of playing. */
const young = (w: World, id: number) => {
  const k = w.agents.get(id);
  return !!k && w.age(k) < CHILD;
};
export function decide(w: World, a: Agent) {
  const c = w.cities[a.city],
    cal = w.cal,
    h = cal.hour,
    r = w.rng,
    n = a.need,
    age = w.age(a),
    home = w.buildings.get(a.home) ?? refuge(w, a);
  const little = age < LITTLE;
  scared = haunted(a);
  // The little ones stay with the parent who took them out, until that parent moves.
  if (little && home && a.at !== home.id && a.act !== 'study' && w.parentAt(a)) {
    go(w, a, a.act, w.buildings.get(a.at) ?? null, 0.5);
    return;
  }
  if (a.jail) {
    go(w, a, 'jail', w.of(a.city, 'prison')[0] ?? null, 24);
    return;
  }
  const bad = outside(w, c, age),
    holiday = dayOff(c),
    free = cal.weekend || holiday,
    rest = restOf(cal.day, holiday),
    // Still open once there, on foot: eighteen cells an hour.
    up = (b: Building, far = 0) => isOpen(b, h + 0.5 + far / 18, rest);
  offers = 0;
  const gap = (v: number) => {
    const g = 100 - v;
    return (g * g) / 100;
  };
  const tomorrow = restOf(cal.day + 1),
    // Children go to bed early. So does whoever works in the morning, except for a night out now and then.
    dark = isNight(h) || (age < CHILD && h >= BEDTIME),
    late = h >= 21 && !tomorrow && a.shift !== 'evening' ? 0.4 : 1;
  // Sleep: tiredness counts, night even more.
  offer(
    'sleep',
    gap(n.energy) * 0.9 + (dark ? (age < CHILD ? 90 : 55) : -25),
    home,
    dark ? clamp((h >= BEDTIME ? 30.5 - h : 6.5 - h) + r.range(0, 1), 1.5, 10.5) : 2,
  );
  offer('home', 12 + (home ? 6 : 0) + (100 - a.tr.soc) * 0.08, home, r.range(1, 2.5));
  offer('eat', gap(n.food) * 0.95 + (mealtime(h) ? 20 : -4), home, 0.7);
  if (home && age >= 12 && hasDog(a) && bad > 0.5 && h >= 6 && h < 23 && w.tick - (a.walk ?? 0) > 7 * H)
    // Morning and evening, whatever else there is to do; in between, when there is time.
    offer('dog', h < 9 || h >= 17 ? 78 : 40, home, 0);
  const curfew = c.policies.includes('curfew') && isNight(h) ? 0.3 : 1;
  if (age >= 14 && h > 8 && h < 23) {
    // The large shopping centre is for days off, the corner shop for the rest.
    const mall =
        w.of(a.city, 'mall').length && r.chance(free ? 0.5 : 0.15) ? nearest(w, a, w.of(a.city, 'mall'), up) : null,
      shop = mall ?? nearest(w, a, w.of(a.city, 'com'), up);
    if (shop && a.money + (age < ADULT ? 60 : 0) > 20)
      offer(
        'shop',
        (gap(n.food) * 0.75 + gap(n.fun) * 0.3 + 10 + (free && h > 9.5 && h < 19 ? 9 : 0)) * (mall ? 1 : bad) * curfew,
        shop,
        // The shutter comes down on nobody.
        Math.min(mall ? r.range(1, 2.2) : r.range(0.6, 1.6), (hoursOf(shop, rest)?.[1] ?? 24) - h),
      );
  }
  // Work: conscientious people never miss a day.
  if (a.job && a.workDay !== cal.day && !away(w, c, a.id)) {
    const b = w.buildings.get(a.job);
    if (b) {
      // Everyone keeps the hours of their trade, give or take an hour.
      const start = SHIFTS[a.shift] + (a.id % 3) * 0.5 - 0.5,
        off = a.shift !== 'night' && resting(a, b, cal.day, rest),
        // Half an hour to sweep up once the shutters are down, and home.
        shut = b.type === 'com' && a.shift !== 'night' ? (hoursOf(b, rest)?.[1] ?? 48) + 0.5 : 48;
      if (!off && h >= start - 1 && h <= start + 3)
        offer(
          'work',
          72 + a.tr.con * 0.35 - (n.health < 30 ? 60 : 0) - (c.boost < -20 ? 10 : 0),
          workplace(w, a, b),
          Math.min(clamp(start + 8.5 - h, 4, 9), Math.max(1, shut - h)),
        );
    }
  }
  if (age >= 4 && age < 23 && a.workDay !== cal.day && !cal.weekend && !holiday && h >= 7 && h <= 11 && !a.job) {
    const s =
      age < 18 ? nearest(w, a, w.of(a.city, 'school')) : a.edu === 3 ? null : nearest(w, a, w.of(a.city, 'univ'));
    if (s && !snowDay(w, c)) offer('study', 82 + a.tr.con * 0.2, s, clamp(16 - h, 3, 8));
  }
  if (h >= 8 && h < (age < CHILD ? BEDTIME - 0.5 : 23.5) && !little) {
    const pl = HOBBY_PLACE[a.hobby];
    let p = pl === 'home' ? home : nearest(w, a, pl === 'park' ? w.greens(a.city) : w.of(a.city, pl as BType));
    // A place made for it is better, when the town has one within reach.
    for (const t of HOBBY_BEST[a.hobby] ?? []) p = nearest(w, a, w.of(a.city, t), up) ?? p;
    // Children play outside whenever they can, and one parent in the family often watches over them.
    const small = age < CHILD,
      watch = !small && a.kids.length > 0 && a.kids.some((k) => young(w, k)) && r.chance(0.45);
    if ((small || watch) && h < 20) {
      p = nearest(w, a, w.greens(a.city)) ?? p;
      // On a day off, something better than the sandbox.
      if (cal.weekend && r.chance(0.4)) p = nearest(w, a, w.of(a.city, r.pick(OUTINGS)), up) ?? p;
    }
    // People show their marvels to their children, and to themselves.
    if (cal.weekend && bad > 0.5) {
      const l = marvelsOf(w, a.city).filter((b) => b.on);
      if (l.length && r.chance(0.3)) p = r.pick(l);
    }
    // Rain on the picnic: a museum or a covered market will do.
    if (bad < 0.7 && (pl === 'park' || pl === 'stadium'))
      p = nearest(w, a, w.of(a.city, 'culture'), up) ?? nearest(w, a, w.of(a.city, 'market'), up) ?? home;
    if (p && !up(p)) p = null;
    if (!p) p = nearest(w, a, w.greens(a.city)) ?? nearest(w, a, w.of(a.city, 'com'), up);
    offer('leisure', (gap(n.fun) * 0.9 + 8) * (pl === 'home' ? 1 : bad * late) * curfew, p, r.range(1.2, 3));
    // Out for the evening, or for the day: a film, a game, a stroll among the shops.
    if (outingHour(h, free) && (age >= CHILD || (free && h < 18))) {
      const v = goingOut(w, a, age, h, free, bad);
      if (v)
        offer(
          'leisure',
          (gap(n.fun) * 0.9 + 15 + a.tr.soc * 0.08 + (free ? 9 : 0)) * curfew * late,
          v,
          stay(w, v, h, free),
        );
    }
    // The match of the week: those who play themselves would not miss it, the others come for the company.
    if (cal.day % 7 === MATCH.day && h >= MATCH.from - 1.5 && h < MATCH.to - 0.5 && bad > 0.4) {
      const s = nearest(w, a, w.of(a.city, 'stadium'), up);
      if (s?.on && a.job !== s.id && !w.gatherings.some((g) => g.b === s.id && g.at - w.tick < 9 * H))
        offer(
          'leisure',
          (18 + gap(n.fun) * 0.7 + (pl === 'stadium' ? 26 : 0) + a.tr.soc * 0.16) * bad,
          s,
          Math.max(0.5, MATCH.to - h + r.range(0, 0.4)),
        );
    }
    // A swim, when the sun is out and the water clean.
    if (h >= 10 && h < 19.5) {
      const swim = swimWeather(w, c);
      if (swim)
        offer('beach', gap(n.fun) * 0.95 + swim + (small ? 12 : 0) + (cal.weekend ? 6 : 0), null, r.range(2, 4));
    }
    // Up the mountain: on skis while the snow lasts, on foot in summer.
    if (h >= 8.5 && h < 18) {
      const lift = nearest(w, a, w.of(a.city, 'ski')),
        pull = lift && age < 72 ? slopesCall(w, c, lift) : 0;
      if (pull)
        offer(
          'leisure',
          gap(n.fun) * 0.95 + pull + (a.hobby === HIKING ? 9 : 0) + (cal.weekend ? 7 : -4),
          lift,
          r.range(2, 4.5),
        );
    }
    // A walk in the wild: along the path to the falls, up to the summit, round the lake.
    if (h >= 8 && h < 18.5 && age > 4 && age < 82) {
      const start = nearest(w, a, w.of(a.city, 'trail')),
        pull = start ? trailCall(w, c, start) : 0;
      if (pull)
        offer(
          'leisure',
          gap(n.fun) * 0.85 + pull + (a.hobby === HIKING ? 13 : a.hobby === 13 ? 7 : 0) + (cal.weekend ? 6 : -5),
          start,
          r.range(1, 2.5),
        );
    }
    // Too hot to think: the pools fill up.
    if (w.weather.temp > 26 && h >= 9.5 && h < 21) {
      const pool = nearest(w, a, w.of(a.city, 'pool'), up);
      if (pool) offer('leisure', gap(n.fun) * 0.9 + (w.weather.temp - 18) * 1.3, pool, r.range(1.5, 3.5));
    }
    if (c.fete && h >= 14) {
      const hall = w.of(a.city, 'hall')[0];
      if (hall) offer('leisure', (34 + gap(n.fun) * 0.5 + a.tr.soc * 0.2) * bad, hall, r.range(1.5, 4));
    }
    // The mayor speaks tonight: most of those who are free want to see that face up close.
    const talk = age >= 14 ? calling(w, c) : 0;
    if (talk && invited(c, a)) {
      const hall = w.of(a.city, 'hall')[0];
      if (hall) offer('listen', (62 + Math.abs(a.trust - 50) * 0.5 + a.tr.soc * 0.25) * bad, hall, talk);
    }
    if (a.faith && a.devotion > 30) {
      const t = nearest(w, a, prayers(w, a));
      if (t) offer('worship', gap(n.faith) * a.devotion * 0.009 + (cal.weekend ? 12 : 0), t, 1.2);
    }
    const own = a.parents.length || a.kids.length ? relative(w, a, h) : null;
    if (own && r.chance(cal.weekend ? 0.7 : 0.22))
      // Sunday lunch at the parents', or an evening at a grown child's: weeks apart weigh more than any friend.
      offer(
        'social',
        (gap(n.social) * (0.55 + a.tr.con * 0.004) + 9 + (cal.weekend ? 8 : 0)) * curfew * late,
        w.buildings.get(own.home) ?? null,
        r.range(2, 4),
      );
    else if (a.friends.length || a.partner) {
      // Nobody rings at the door of someone who is out, or about to leave: people call first.
      let fb: Building | undefined;
      for (let k = 0; k < 4 && !fb && a.friends.length; k++) {
        const f = w.agents.get(r.pick(a.friends)[0]);
        if (f?.home && f.city === a.city && receives(w, f, h)) fb = w.buildings.get(f.home);
      }
      const place =
        r.chance(0.5) && fb
          ? fb
          : (nearest(w, a, w.of(a.city, 'com'), up) ?? nearest(w, a, w.greens(a.city)) ?? fb ?? null);
      if (place) offer('social', (gap(n.social) * (0.5 + a.tr.soc * 0.008) + 6) * curfew * late, place, r.range(1, 3));
    }
    if (n.health < 60) {
      // Many a town has a hospital and no surgery.
      const [near, big] = [w.of(a.city, 'clinic'), w.of(a.city, 'hospital')],
        free = (b: Building) => hasRoom(w, b),
        k = nearest(w, a, near, free) ?? nearest(w, a, big, free) ?? nearest(w, a, big) ?? nearest(w, a, near);
      if (k) offer('clinic', gap(n.health) * 1.5 + 20, k, free(k) ? 1.5 : 3);
    }
    if (
      age >= 16 &&
      h > 13 &&
      h < 20 &&
      a.trust < 28 &&
      !c.policies.includes('martial') &&
      // Those who march have their own hours, and nobody stands calmly beside a riot.
      !(w.marches.length && of(w, c)) &&
      (c.boost < 0 || c.trust < 34)
    ) {
      const hall = w.of(a.city, 'hall')[0];
      if (hall) offer('protest', (45 - a.trust) * 1.3 + a.tr.agr * 0.35 - 12, hall, 2);
    }
    const day = w.gatherings.length ? awaited(w, a) : null;
    if (day) offer('gather', eager(day.g, a), w.buildings.get(day.g.b) ?? null, day.h);
    const seen = w.sights.length ? drawn(w, a) : null;
    if (seen) offer('gather', 70 + a.tr.soc * 0.2, seen.b, seen.h);
    const walk = w.marches.length ? marching(w, c, a) : 0;
    if (walk) {
      const hall = w.of(a.city, 'hall')[0];
      if (hall) offer('protest', 130 - a.trust * 0.5, hall, walk);
    }
    if (age >= ADULT && c.candidates.length && h > 16) {
      const mine = c.candidates.some((k) => k.id === a.id),
        fan = a.vote && a.tr.soc > 62;
      if (mine || fan) {
        const p2 = nearest(w, a, w.of(a.city, 'com'), up) ?? w.of(a.city, 'hall')[0] ?? null;
        offer('campaign', mine ? 85 : 34, p2, 2);
      }
    }
  }
  if (age >= 15 && isNight(h) && (a.gang || a.tr.hon < (a.job ? 22 : 38))) {
    const target = nearest(w, a, w.of(a.city, r.chance(0.6) ? 'com' : 'res'));
    if (target)
      offer(
        'crime',
        (30 - a.tr.hon) * 0.8 +
          a.tr.agr * 0.3 +
          (a.gang ? 38 : 0) +
          (a.money < 100 ? 25 : 0) +
          (a.mood < 45 ? 14 : 0) +
          r.range(38, 88) * regimeAt(c.rule).crime * lever(c, 'crime') -
          w.cover.police[w.cellOf(target)] * 0.25,
        target,
        1.5,
      );
  }
  if (a.way) outdoors(w, a, h, home);
  else if (a.hobby === HUNTERS && h > 6 && h < 19 && age >= ADULT && goesHunting(w, c, a))
    offer('hunt', gap(n.fun) * 0.8 + 14, home, 3);
  else if (a.hobby === ANGLERS && h > 5 && h < 20 && cal.season) offer('fish', gap(n.fun) * 0.8 + 12, home, 3);
  else if (a.hobby === WATCHERS && h > 5 && h < 20) offer('watch', gap(n.fun) * 0.8 + 12, home, 2.5);
  if (a.addict > 25 && h > 8 && h < 19) {
    const k = w.of(a.city, 'clinic').find((b) => b.on && b.mode === 2);
    if (k || c.policies.includes('injection'))
      offer('rehab', a.addict * 0.55, k ?? nearest(w, a, w.of(a.city, 'clinic')) ?? home, 2);
  }
  if (a.crook === 2 || a.crook === 4)
    if (h >= 17 || h < 3)
      offer('deal', 46 + a.tr.amb * 0.3, nearest(w, a, r.chance(0.5) ? w.greens(a.city) : w.of(a.city, 'com')), 2.5);
  if (a.crook === 3 && isNight(h) && (c.cool.heist ?? 0) <= w.day) {
    const bank = w.of(a.city, 'com').find((b) => b.lv === 3 && b.on);
    if (bank && r.chance(0.04 * w.opts.crime)) offer('heist', 110, bank, 2);
  }
  if (c.alert > w.tick) {
    // Sirens: everyone runs for shelter, except hotheads.
    const b = nearest(w, a, w.of(a.city, 'bunker'));
    offer('shelter', 95 + (b ? 20 : 0) - a.tr.agr * 0.35, b ?? home, 1.5);
  }
  // The city's network and personal habits nuance raw needs.
  const f = perceive(w, a, c, h, cal.weekend);
  advice(c.brain, f, a, tip);
  const drive = a.goal ? DRIVE[a.goal] : undefined,
    own = bent(a);
  // and a touch of the unexpected
  for (let i = 0; i < offers; i++) {
    const q = what[i],
      k = actIndex(q);
    score[i] += r.range(0, 9) + (k >= 0 ? tip[k] : 0) + (drive?.[q] ?? 0) + (own[q] ?? 0);
    // Once bitten: that square, that street, that bar, not tonight.
    if (scared && where[i] && !BOUND.has(q)) score[i] += dread(w, a, where[i]!);
  }
  // Only the podium matters: no need to sort the rest.
  const one = best(-1, -1),
    two = best(one, -1),
    three = best(one, two);
  // Written over rather than replaced, like the memory of the network.
  why(a, 0, one);
  why(a, 1, two);
  why(a, 2, three);
  let act = what[one],
    place = where[one];
  const hours = long[one];
  // Soldiers hold the place: people go where there are none.
  if (place && w.wars.length && heldBy(w, place.id) >= 0) {
    place = haven(w, a);
    if (act === 'work' || act === 'study') act = 'shelter';
  }
  // The dog waits too: nobody comes and goes through a door that soldiers hold.
  if (act === 'dog' && home && w.wars.length && heldBy(w, home.id) >= 0) {
    place = haven(w, a);
    act = 'shelter';
  }
  reflect(w, a, c, f, actIndex(act));
  if (act === 'dog' && home) {
    stroll(w, a, home);
    return;
  }
  // Children are home before bedtime.
  const early = age < CHILD && h < BEDTIME && place !== home;
  go(w, a, act, place, early ? Math.max(0.4, Math.min(hours, BEDTIME - 0.5 - h)) : hours);
  if (act === 'social' && place && place !== home && place.type === 'res') expected(w, a, place, h);
  if (act === 'leisure' && place && place !== home && venueOf(place.type)) bring(w, a, place, h, hours);
}
/** Around the block with the dog, and back: a real way through the streets, with no other goal. */
function stroll(w: World, a: Agent, home: Building) {
  if (a.at !== home.id) {
    // Straight home first: somebody is waiting behind the door.
    go(w, a, 'home', home, 0);
    return;
  }
  a.act = 'dog';
  a.since = a.walk = w.tick;
  let way: number[] | null = null;
  for (let k = 0; k < 6 && !way; k++) {
    const x = cx(home.road) + w.rng.int(-7, 7),
      y = cy(home.road) + w.rng.int(-7, 7),
      i = inMap(x, y) ? idx(x, y) : -1;
    if (i < 0 || !w.road[i] || Math.abs(x - cx(home.road)) + Math.abs(y - cy(home.road)) < 4) continue;
    const out = w.roads.drive(home.road, i, 0),
      back = w.roads.drive(i, home.road, 5);
    if (out && back && out.length < 16 && out.concat(back).every((q) => q < CELLS && w.road[q] < 3))
      way = out.concat(back.slice(1));
  }
  const d = way ? Math.max(2, Math.round(way.length / 3)) : 2;
  if (way) {
    const g = gaitOf(a),
      t: TripDTO = {
        i: a.id,
        ...g,
        o: 1,
        m: 0,
        p: RoadNet.corners(way),
        s: w.tick,
        d,
        c: a.city,
        f: home.id,
        t: home.id,
      };
    w.trips.set(a.id, t);
    w.newTrips.push(t);
  }
  w.wake(a, w.tick + d + 1);
}
/** Nobody goes bowling alone: those who are free come along, and leave together. */
function bring(w: World, a: Agent, b: Building, h: number, hours: number) {
  const l = party(
    w,
    a,
    b,
    (f) => w.tick - f.since >= H && receives(w, f, h) && (w.age(f) >= CHILD || h + hours < BEDTIME),
  );
  for (const f of l) {
    complete(w, f);
    // Whoever has just died, moved out or been arrested stays behind.
    if (!w.agents.has(f.id) || f.city !== a.city || f.jail) continue;
    go(w, f, 'leisure', b, hours);
    befriend(w, a, f, 2);
  }
  const friend = l.find((f) => w.agents.has(f.id) && w.age(f) >= CHILD);
  if (friend && w.rng.chance(0.08)) remember(w, a, `Une sortie ${venueOf(b.type)!.to} avec ${w.name(friend)}`, 9);
}
/** At home, awake, and free for the next two hours. */
function receives(w: World, f: Agent, h: number) {
  if (f.at !== f.home || f.jail || f.act === 'sleep' || f.act === 'work') return false;
  if (!f.job || f.workDay === w.cal.day) return true;
  const start = SHIFTS[f.shift] - 1.5;
  return h + 2 < start || h > start + 5;
}
/** Somebody of the family who lives elsewhere in town and is in: a parent, or a child who has left home. */
function relative(w: World, a: Agent, h: number): Agent | null {
  const near: Agent[] = [];
  for (const id of [...a.parents, ...a.kids]) {
    const f = w.agents.get(id);
    if (f?.home && f.home !== a.home && f.city === a.city && w.buildings.has(f.home) && receives(w, f, h)) near.push(f);
  }
  return near.length ? w.rng.pick(near) : null;
}
/** The friend one is on the way to see stays in: at least until the guest has sat down for a while. */
function expected(w: World, a: Agent, b: Building, h: number) {
  const until = w.tick + w.onTheWay(a.id) + H;
  for (const id of [...a.parents, ...a.kids, ...a.friends.map((f) => f[0])]) {
    const f = w.agents.get(id);
    if (f?.home !== b.id || !receives(w, f, h)) continue;
    if (f.next < until) w.wake(f, until);
    return;
  }
}

/** Days of those who live in the woods: no office hours, but game, berries and long walks. */
function outdoors(w: World, a: Agent, h: number, home: Building | null) {
  if (h < 5 || h > 21) return;
  const n = a.need;
  offer('wander', (100 - n.fun) * 0.6 + 26, home, w.rng.range(1.5, 4));
  offer('forage', (100 - n.food) * 0.7 + (a.way === 'forager' ? 26 : 10) - (w.cal.season === 0 ? 14 : 0), home, 2.5);
  if (a.way === 'hunter') offer('hunt', (100 - n.food) * 0.6 + 30, home, 3.5);
}
/** What somebody has in hand on the way from `was` to `act`. Nothing most of the time. */
export function load(id: number, was: Act, act: Act, to: Building | null): Load | undefined {
  if (was === 'shop') return 1;
  if (act === 'study' || was === 'study') return 2;
  if (to?.type === 'cemetery' || (act === 'social' && id % 5 === 0)) return 4;
  return (act === 'work' || was === 'work') && id % 3 === 0 ? 3 : undefined;
}
/** The little ones who leave with this adult: from home for an outing, and back home whatever happens next. */
function family(w: World, a: Agent, act: Act, place: Building | null): Agent[] {
  if (!a.kids.length || w.age(a) < ADULT) return [];
  const out = a.at !== a.home,
    h = w.cal.hour;
  if (!(out && place?.id === a.home) && (!TOGETHER.has(act) || h < 8 || h > BEDTIME - 1.5)) return [];
  return a.kids.flatMap((id) => {
    const k = w.agents.get(id);
    return k && k.home === a.home && k.at === a.at && w.age(k) < LITTLE && k.act !== 'sleep' ? [k] : [];
  });
}
/** Cells beyond which a driver takes the car: with something or somebody to carry, and with empty hands. */
const NEXT_DOOR = 9,
  A_WALK = 18;
/** Starts the trip (car, bus or on foot), then the activity. */
export function go(w: World, a: Agent, act: Act, place: Building | null, hours: number, fromCell = -1) {
  // The beach is no building: people leave the road at its closest street, and come back to it.
  const sand = act === 'beach' ? (beachOf(w, w.cities[a.city])?.road ?? -1) : -1,
    came = a.act === 'beach' ? (beachOf(w, w.cities[a.city])?.road ?? -1) : -1,
    h = load(a.id, a.act, act, place),
    kids = fromCell < 0 ? family(w, a, act, place) : [],
    // Guards never leave their star: same way, one step behind.
    guards = fromCell < 0 && place ? escort(w, a) : [];
  a.act = act;
  a.since = w.tick;
  if (act === 'clinic' && place && place.id !== a.at) booked(place);
  let travel = 0;
  // Nothing waits outside for someone who is at home.
  if (a.at === a.home) {
    w.rides.delete(a.id);
    unpark(w, a);
  }
  const from = fromCell >= 0 ? fromCell : came >= 0 ? came : (w.buildings.get(a.at)?.road ?? -1),
    goal = place ? (place.id !== a.at ? place.road : -1) : sand;
  let to = goal;
  if (from >= 0 && to >= 0) {
    let path = w.roads.drive(from, to, a.id % 8);
    if (path && path.length > 1) {
      unpark(w, a);
      const c = w.cities[a.city],
        age = w.age(a);
      let len = path.length,
        jam = 0;
      for (const i of path) if (i < CELLS) jam += w.traffic[i] / w.carries(i);
      jam /= len;
      const line = lineFor(w, from, to),
        bus = !!line || (w.cover.transit[from] > 0 && w.cover.transit[to] > 0),
        // Clean-air districts turn old engines away at either end of the trip.
        shut = local(w, from, 'lowEmission') || local(w, to, 'lowEmission');
      const fair = fairWeather(w, c),
        moto = rides(a, age),
        cyclist = cycles(a, age),
        // Nobody starts a car for the next street, except with children, shopping, bad legs or bad weather.
        afar = kids.length || h || age > 68 || !fair ? NEXT_DOOR : A_WALK;
      const wantCar =
        a.car &&
        len > afar &&
        age >= ADULT &&
        !(shaken(w, a) && w.rng.chance(0.6)) &&
        // Whoever likes cycling does, car or not.
        !(cyclist && fair && !kids.length && len < 26 && w.rng.chance(0.6)) &&
        !((shut || c.policies.includes('lowEmission')) && w.rng.chance(0.5)) &&
        !(c.smog && c.policies.includes('altTraffic') && (a.id + w.day) % 2);
      // Bumper to bumper, or with nowhere to stop at the other end, the bus looks better.
      const hard = Math.min(0.35, jam * 0.14) + (place && (w.seek.get(place.id) ?? 0) > 2 ? 0.15 : 0);
      const own = w.rides.get(a.id),
        away = fromCell < 0 && a.at !== a.home;
      let m: TripMode = away
        ? // Out already: back with what waits outside, or else by bus or on foot.
          (own ?? (bus && len > 8 ? 2 : 0))
        : fromCell >= 0 ||
            (wantCar && !(bus && w.rng.chance((c.policies.includes('freeBus') ? 0.6 : 0.3) + (line ? 0.25 : 0) + hard)))
          ? fair && moto && fromCell < 0 && !kids.length
            ? 4
            : 1
          : fair && cyclist && !kids.length && len > 5 && len < 30
            ? 3
            : bus && len > 8
              ? 2
              : 0;
      // The town lends bicycles to those who have nothing with them: from one rack to another.
      const start = fromCell < 0 ? w.buildings.get(a.at) : undefined;
      let racks: [Building, Building] | null = null;
      if ((m === 0 || m === 2) && !own && start && place && fair && !kids.length && age > 14 && age < 70)
        if (len > 5 && len < 28 && c.policies.includes('bikeShare') && w.rng.chance(0.5)) {
          const [A, B] = [rackNear(w, c, start, true), rackNear(w, c, place, false)];
          if (A && B && A !== B) {
            w.docks.set(A.id, w.docks.get(A.id)! - 1);
            w.docks.set(B.id, (w.docks.get(B.id) ?? 0) + 1);
            racks = [A, B];
            m = 3;
          }
        }
      let stop = place;
      if (place?.id === a.home || racks) w.rides.delete(a.id);
      else if (m === 1 || m === 3 || m === 4) w.rides.set(a.id, m);
      if (m === 2 && line) line.r.now[line.a]++;
      let time = 0,
        lost = 0;
      if (m === 1 && place && place.id !== a.home && fromCell < 0) {
        const spot = park(w, a, place);
        if (spot && spot !== place) {
          // The car stops at the car park; the last steps are on foot.
          const way = w.roads.drive(from, spot.road, a.id % 8);
          if (way && way.length > 1) {
            path = way;
            to = spot.road;
            stop = spot;
            len = way.length;
            lost = 1;
          }
        } else if (!spot) {
          circled(w, place);
          lost = 3;
          for (const i of path.slice(-6)) if (i < CELLS) w.traffic[i] += 1.5;
          if (w.rng.chance(0.03)) remember(w, a, 'A tourné longtemps pour se garer', -5);
        }
      }
      jam = 0;
      // Under the ground nobody is in the way of anybody.
      const deep = m === 2 && line?.r.k === 'metro',
        load = deep ? 0 : [0, 1, 0.12, 0.03, 0.35][m];
      for (const i of path) {
        // Up on a viaduct nobody meets the streets below.
        const kind = i < CELLS ? w.road[i] : levelOver(w.over[i - CELLS]);
        if (i < CELLS) jam += w.traffic[i] / w.carries(i, kind);
        time += ROAD_TIME[kind];
        if (load && i < CELLS) w.traffic[i] += load;
      }
      // Roundabouts keep things moving.
      jam = Math.min(1.6, jam / len) * (c.policies.includes('roundabouts') ? 0.85 : 1);
      // Two wheels slip through traffic; only engines enjoy faster roads.
      const slow = roadPace(w),
        engine = !deep && (m === 1 || m === 2 || m === 4);
      travel = Math.max(
        2,
        Math.round(
          ((engine ? time : len) / (deep ? 12 : [3, 9.4, 6.6, 6.5, 10.5][m])) *
            (engine ? 1 + jam * (m === 4 ? 0.35 : 1) : 1) *
            slow,
        ),
      );
      travel += lost;
      if (jam > 0.9 && w.rng.chance(0.05)) {
        a.need.fun = clamp(a.need.fun - 6);
        if (w.rng.chance(0.1)) remember(w, a, 'Encore coincé·e dans les bouchons', -8);
      }
      const rash = (m === 1 || m === 4) && reckless(a),
        // Where it could go wrong: any cell of the way, junctions without a sign more than others.
        spot =
          (m === 1 || m === 4) &&
          fromCell < 0 &&
          w.rng.chance(crashRisk(w, c) * WORST * (m === 4 ? 2.5 : 1) * (rash ? 4 : 1))
            ? w.rng.pick(path)
            : CELLS;
      if (spot < CELLS && w.rng.chance((peril(streets(w), spot) / WORST) * (local(w, spot, 'calm') ? 0.4 : 1))) {
        crash(w, a, c, spot, rash);
        w.rides.delete(a.id);
        unpark(w, a);
        // Out on the street, with a helper or waiting for one: no longer in the place they had just left.
        place = null;
        a.at = 0;
        hours = 3;
        travel = Math.max(1, travel >> 1);
      }
      const t: TripDTO = {
        i: a.id,
        ...(age < CHILD && { y: 1 as const }),
        ...(!m && age >= CHILD && gaitOf(a)),
        // Shopping goes in the boot, or in the basket of the bicycle.
        ...(h && (!m || h === 1) && { h }),
        ...(rash && { b: 1 as const }),
        m,
        p: RoadNet.corners(path),
        s: w.tick,
        d: travel,
        c: a.city,
        ...(start && { f: racks?.[0].id ?? start.id }),
        ...(place && stop && { t: racks?.[1].id ?? stop.id }),
        ...(racks && { r: 1 as const }),
      };
      w.trips.set(a.id, t);
      w.newTrips.push(t);
      // Hand in hand: the little ones walk the same way, one step behind. In a car or a bus they are on the back seat.
      if (!m && place)
        for (const k of [...kids, ...guards]) {
          const q: TripDTO = { ...t, i: k.id, w: a.id };
          if (kids.includes(k)) q.y = 1;
          delete q.h;
          w.trips.set(k.id, q);
          w.newTrips.push(q);
        }
    }
  }
  a.lr -= Math.min(0.12, travel * 0.004); // time lost on the road counts
  if (place) a.at = place.id;
  else if (sand >= 0) a.at = 0;
  // The doors close at the same time for everybody, those who arrive late included.
  let least = 3;
  if (place && act !== 'work' && (act === 'shop' || venueOf(place.type))) {
    const shut = hoursOf(place, restOf(w.day, dayOff(w.cities[a.city])))?.[1] ?? 48;
    hours = Math.min(hours, shut - w.cal.hour - travel / H);
    // Too late to be worth it: one has a look, and turns round.
    if (hours * H < least) least = 1;
  }
  w.wake(a, w.tick + travel + Math.max(least, Math.round(hours * H)));
  if (place)
    for (const g of guards) {
      complete(w, g);
      if (!w.agents.has(g.id) || g.jail) continue;
      Object.assign(g, { act: 'guard', since: w.tick, at: a.at });
      w.wake(g, a.next + 1);
    }
  if (place || sand >= 0)
    for (const k of kids) {
      complete(w, k);
      if (!w.agents.has(k.id)) continue;
      // Shopping is no game, but the outing is.
      k.act = place?.id === a.home ? 'home' : act === 'beach' ? 'beach' : 'leisure';
      k.since = w.tick;
      k.at = a.at;
      // The parent decides first, a moment before.
      w.wake(k, a.next + 1);
    }
}

/** Effects of the activity that just ended on the citizen and the world. */
export function complete(w: World, a: Agent) {
  const n = a.need,
    hrs = Math.min(24, (w.tick - a.since) / H),
    c = w.cities[a.city],
    r = w.rng,
    b = w.buildings.get(a.at);
  const sleeping = a.act === 'sleep';
  n.energy = clamp(n.energy + (sleeping ? hrs * 13 : -hrs * (a.act === 'work' ? 5 : 4)));
  n.food = clamp(n.food - hrs * (sleeping ? 2 : 4.5));
  n.social = clamp(n.social - hrs * (0.6 + a.tr.soc * 0.014));
  n.fun = clamp(n.fun - hrs * 1.7);
  n.faith = clamp(n.faith - hrs * 0.5);
  switch (a.act) {
    case 'eat':
      n.food = clamp(n.food + 62);
      if (w.age(a) >= ADULT) spend(w, a, 5);
      break;
    case 'dog':
      n.fun = clamp(n.fun + 12);
      n.health = clamp(n.health + 1.5);
      n.social = clamp(n.social + 5);
      break;
    case 'home':
      n.fun = clamp(n.fun + 8);
      n.energy = clamp(n.energy + 6);
      if (a.partner || a.kids.length) n.social = clamp(n.social + 8);
      // The whole house is a playground.
      if (w.age(a) < LITTLE) {
        n.fun = clamp(n.fun + 26);
        n.social = clamp(n.social + 22);
      }
      break;
    case 'shop': {
      const spend = Math.min(Math.max(8, a.money * 0.06), 90);
      if (w.age(a) >= ADULT) a.money -= spend;
      if (b?.type === 'com') b.cash += spend;
      else if (b?.type === 'mall') pay(w, a, b, spend);
      n.food = clamp(n.food + 50);
      n.fun = clamp(n.fun + 14);
      meet(w, a, 0.25);
      break;
    }
    case 'work':
      // The day counted is the one the shift began on, so that night workers can come back the next evening.
      a.workDay = Math.floor(a.since / TICKS_PER_DAY);
      a.lr += Math.min(0.4, a.wage / 420);
      meet(w, a, 0.4);
      n.social = clamp(n.social + 14);
      {
        const till = w.buildings.get(a.job);
        if (till && till.look === YARD && till.type === 'ind')
          till.cash += (26 + a.edu * 9 + a.tr.con * 0.12) * zeal(a) * dayWork(a, till);
        else if (b && (b.type === 'ind' || b.type === 'com' || b.type === 'off'))
          b.cash +=
            (26 + a.edu * 9 + a.tr.con * 0.12) *
            zeal(a) *
            (b.type === 'com' ? OPEN_WEEK : b.type === 'off' ? DESK_WEEK : 1);
      }
      break;
    case 'study':
      a.workDay = w.cal.day;
      a.lr += 0.18;
      meet(w, a, 0.6);
      n.social = clamp(n.social + 24);
      n.fun = clamp(n.fun + (c.school === 'arts' ? 16 : 6));
      study(w, a, c);
      break;
    case 'leisure':
      n.fun = clamp(n.fun + 58);
      if (b?.type !== 'res') skyMoment(w, a, c, b);
      if (b && b.type !== 'res') {
        meet(w, a, 0.45);
        n.health = clamp(n.health + (HEALTHY.has(b.type) ? 3 : 0));
        // Ninety minutes of shouting with the whole town.
        if (b.type === 'stadium' && w.cal.day % 7 === MATCH.day) {
          n.fun = clamp(n.fun + 14);
          n.social = clamp(n.social + 12);
        }
        if (venueOf(b.type)) {
          pay(w, a, b);
          n.fun = clamp(n.fun + 14);
          n.social = clamp(n.social + 12);
          // Some evenings are worth telling, and coming back for.
          if (n.fun > 70 && r.chance(0.04))
            remember(w, a, `Un moment inoubliable : ${BUILDINGS[b.type].name}`, 9, w.cellOf(b));
        }
        // Reading for pleasure still teaches something.
        if (b.type === 'library') a.tr.con = clamp(a.tr.con + 0.15);
        else if (b.type === 'ski') onSlopes(w, a, c, b);
        else if (b.type === 'trail') onTrail(w, a, b);
        else if (b.type === 'com') {
          const s = Math.min(30, a.money);
          a.money -= s;
          b.cash += s;
        }
      }
      break;
    case 'beach': {
      const k = beachOf(w, c);
      n.fun = clamp(n.fun + 72);
      n.social = clamp(n.social + 26);
      n.health = clamp(n.health + 2);
      if (k && k.q < 60 && r.chance(0.12)) {
        n.health = clamp(n.health - 9);
        remember(w, a, `Une plage gâchée : ${k.why || 'trop de monde'}`, -8);
      } else if (r.chance(0.07)) remember(w, a, 'Une belle journée à la plage', 11);
      // The sea is not a swimming pool: children, the old, and the days of wind.
      if (k && r.chance(0.002 + (w.age(a) > 62 || w.age(a) < CHILD ? 0.003 : 0) + w.weather.wind * 0.004))
        if (call(w, c, 'drown', { i: k.road, who: a })) {
          n.health = clamp(n.health - 18, 4);
          remember(w, a, 'Emporté·e par le courant', -16);
        }
      break;
    }
    case 'worship':
      n.faith = 100;
      n.social = clamp(n.social + 14);
      a.tr.hon = clamp(a.tr.hon + 0.1);
      meet(w, a, 0.5);
      break;
    case 'social':
      n.social = clamp(n.social + 60);
      n.fun = clamp(n.fun + 22);
      if (!reunion(w, a, b)) meet(w, a, 1);
      break;
    case 'clinic':
      if (b && isWard(b)) {
        const well = care(w, b);
        n.health = clamp(n.health + 38 * well);
        if (well < 0.8) remember(w, a, 'Des heures sur un brancard, faute de lit', -9);
      } else n.health = clamp(n.health + 38);
      spend(w, a, 15);
      break;
    case 'protest':
      // One voice among many: a large town has more people in the square, not a worse mayor.
      c.buzz -= 0.6 * Math.min(1, 300 / Math.max(1, c.pop));
      n.social = clamp(n.social + 10);
      meet(w, a, 0.6);
      if (a.tr.agr > 72 && r.chance(0.02)) {
        w.say(c.id, 'politics', `Échauffourées devant la mairie : ${w.name(a)} interpellé·e`, {
          who: a.id,
          x: b?.x,
          y: b?.y,
        });
        a.record++;
      }
      break;
    case 'gather':
      if (!saw(w, a)) enjoyed(w, a);
      meet(w, a, 0.9);
      break;
    case 'listen':
      n.social = clamp(n.social + 16);
      n.fun = clamp(n.fun + 10);
      meet(w, a, 0.7);
      break;
    case 'campaign': {
      const k = c.candidates.find((q) => q.id === a.id) ?? c.candidates.find((q) => q.name === a.vote);
      if (k) k.push += a.id === k.id ? 0.35 : 0.06;
      meet(w, a, 0.8);
      break;
    }
    case 'crime':
      doCrime(w, a, c, b);
      break;
    case 'wander':
      n.fun = clamp(n.fun + 50);
      n.social = clamp(n.social + 22); // the forest is company enough
      n.health = clamp(n.health + 2);
      break;
    case 'forage':
      n.food = clamp(n.food + 48);
      n.fun = clamp(n.fun + 14);
      a.money += r.int(0, 14);
      break;
    case 'hunt': {
      n.fun = clamp(n.fun + 34);
      const home = w.buildings.get(a.home),
        game = home ? outing(w, c, a) : null;
      if (game) {
        n.food = clamp(n.food + 70);
        a.money += game === 'rabbit' ? 12 : 45;
        if (r.chance(0.08)) remember(w, a, 'Une belle prise en forêt', 9);
      } else n.food = clamp(n.food + 18);
      break;
    }
    case 'fish':
      angling(w, c, a);
      break;
    case 'watch':
      watching(w, c, a);
      break;
    case 'deal':
      sell(w, c, a);
      climb(w, a);
      if (b && r.chance(0.02 + w.cover.police[w.cellOf(b)] * 0.0006)) arrest(w, a, c, 'trafic de drogue');
      break;
    case 'heist':
      heist(w, a, c, b);
      break;
    case 'rehab':
      a.addict = clamp(a.addict - 7);
      n.social = clamp(n.social + 12);
      n.health = clamp(n.health + 4);
      break;
  }
}
function study(_w: World, a: Agent, c: City) {
  const s = c.school;
  if (s === 'civics' || s === 'discipline') a.tr.agr = clamp(a.tr.agr - 0.12);
  if (s === 'civics') shift(a, 2, 0.12);
  if (s === 'discipline') {
    shift(a, 3, 0.18);
    a.tr.con = clamp(a.tr.con + 0.08);
  }
  if (s === 'science') shift(a, 3, -0.1);
}
/** A family back round the same table: those who stayed are as glad as the one who came. */
function reunion(w: World, a: Agent, b?: Building): boolean {
  if (b?.type !== 'res' || b.id === a.home) return false;
  const l = [...a.parents, ...a.kids].flatMap((id) => {
    const f = w.agents.get(id);
    return f && f.home === b.id && f.at === b.id ? [f] : [];
  });
  if (!l.length) return false;
  for (const f of l) {
    f.need.social = clamp(f.need.social + 30);
    f.need.fun = clamp(f.need.fun + 12);
    if (a.rum.length || f.rum.length) gossip(w, a, f);
  }
  a.need.social = clamp(a.need.social + 12);
  const f = l[0];
  if (w.age(f) >= CHILD && w.rng.chance(0.06)) {
    remember(w, a, `Un repas en famille chez ${w.name(f)}`, 10);
    remember(w, f, `Une visite de ${w.name(a)}`, 11);
  }
  return true;
}
/** Meets someone present in the same place: friendship, quarrel, and contagion of ideas. */
function meet(w: World, a: Agent, p: number) {
  if (!w.rng.chance(p)) return;
  const b = w.buildings.get(a.at);
  if (!b) return;
  const pool = b.type === 'res' ? b.res : b.work.length > 1 && w.rng.chance(0.6) ? b.work : a.friends.map((f) => f[0]);
  const o = pool.length ? w.agents.get(w.rng.pick(pool)) : undefined;
  if (!o || o.id === a.id || o.city !== a.city) return;
  let diff = 0;
  for (let i = 0; i < a.op.length; i++) diff += Math.abs(a.op[i] - o.op[i]);
  const like = 9 - diff / 26 - Math.max(0, a.tr.agr - 55) * 0.12 + (warmth(a) + warmth(o)) * 0.6 + w.rng.range(-4, 4);
  befriend(w, a, o, like);
  if (a.rum.length || o.rum.length) gossip(w, a, o);
  if (like > 0)
    for (let i = 0; i < a.op.length; i++) {
      const d = (o.op[i] - a.op[i]) * 0.005;
      a.op[i] += d;
      o.op[i] -= d;
    }
  // Those who cannot stand each other leave more convinced than before.
  else if (like < -5) harden(a, o);
  if (like < -9 && w.rng.chance(0.12)) remember(w, a, `Dispute avec ${w.name(o)}`, -10);
  // Singles: love can grow out of real closeness.
  const g = w.age(a),
    h = w.age(o),
    f = a.friends.find((q) => q[0] === o.id);
  if (
    !a.partner &&
    !o.partner &&
    g >= 19 &&
    h >= 19 &&
    Math.abs(g - h) < 13 &&
    f &&
    f[1] > 26 &&
    w.rng.chance(0.3) &&
    !a.parents.some((q) => o.parents.includes(q)) &&
    !a.kids.includes(o.id) &&
    !o.kids.includes(a.id)
  ) {
    a.partner = o.id;
    o.partner = a.id;
    mark(w, a, `En couple avec ${w.name(o)}`);
    mark(w, o, `En couple avec ${w.name(a)}`);
    remember(w, a, `S’est mis·e en couple avec ${w.name(o)}`, 28);
    remember(w, o, `S’est mis·e en couple avec ${w.name(a)}`, 28);
    if (w.opts.festivals && w.rng.chance(0.4)) betroth(w, a, o);
  }
}
/** Once or twice a year in the whole region, someone tries the coup of a lifetime. */
function heist(w: World, a: Agent, c: City, b?: Building) {
  if (!b || (c.cool.heist ?? 0) > w.day) return;
  c.cool.heist = w.day + 20;
  a.deeds += 5;
  c.crimes += 4;
  w.danger[w.cellOf(b)] = 100;
  if (w.rng.chance(0.4 + w.cover.police[w.cellOf(b)] * 0.004)) {
    w.say(c.id, 'crime', `Braquage déjoué à ${c.name} : ${w.name(a)} pris·e sur le fait`, {
      x: b.x,
      y: b.y,
      who: a.id,
      big: true,
    });
    arrest(w, a, c, 'braquage');
    return;
  }
  call(w, c, 'heist', { b, by: a });
  const loot = w.rng.int(3000, 9000);
  a.money += loot;
  b.cash -= 900;
  mark(w, a, `A réussi un braquage de ${loot.toLocaleString('fr-FR')} €`);
  w.say(c.id, 'crime', `Braquage à ${c.name} : ${loot.toLocaleString('fr-FR')} € envolés`, {
    x: b.x,
    y: b.y,
    big: true,
  });
}
function doCrime(w: World, a: Agent, c: City, b?: Building) {
  const i = b ? w.cellOf(b) : 0,
    cop = w.cover.police[i],
    gain = w.rng.int(40, 260);
  a.money += gain;
  a.lr += gain / 1500;
  a.deeds++;
  climb(w, a);
  c.crimes++;
  w.danger[i] = Math.min(100, w.danger[i] + 14);
  if (b?.type === 'com') b.cash -= gain;
  if (a.gang) {
    const g = c.gangs.find((q) => q.id === a.gang);
    if (g) g.power = clamp(g.power + 0.3);
  }
  if (b?.res.length) {
    const v = w.agents.get(w.rng.pick(b.res));
    if (v) {
      remember(w, v, 'Cambriolé·e pendant la nuit', -22, i);
      shift(v, 1, 6);
    }
  }
  if (w.rng.chance(0.06 + cop * 0.0016 + (c.policies.includes('cctv') ? 0.08 : 0))) arrest(w, a, c, 'trafic');
  else if (b && w.rng.chance(0.12)) call(w, c, 'burglary', { b, by: a });
}
export function arrest(w: World, a: Agent, c: City, why: string) {
  a.record++;
  a.lr -= 0.5;
  if (c.prisoners < c.prisonCap) {
    a.jail = w.day + Math.round((6 + a.record * 5) * (w.of(c.id, 'courthouse').some((b) => b.on) ? 1.3 : 1));
    c.prisoners++;
    mark(w, a, `Condamné·e à la prison pour ${why}`);
    remember(w, a, `Condamné·e pour ${why}`, -30, w.buildings.get(a.at)?.road);
    if (w.rng.chance(0.35)) w.say(c.id, 'crime', `${w.name(a)} écroué·e pour ${why}`, { who: a.id });
  } else remember(w, a, `Arrêté·e puis relâché·e faute de place en prison`, 4);
}
export function coordsOf(i: number) {
  return { x: cx(i), y: cy(i) };
}
export const placeName = (b?: Building) => (b ? BUILDINGS[b.type].name : 'Dehors');
