/**
 * Where power lies. Authority drifts, day after day, towards what ordinances, the police and the army make of the city.
 * Order bought that way has a price: dissent, which grows out of sight and ends in the street, or in a coup.
 */
import { articleOf, CAMPAIGN_DAYS, LEAN, RULE_REST, regimeAt, UNREST, UPRISING } from '@mandat/shared';
import { atWar, unitsOf } from './battle.ts';
import { liberate, suspend } from './charter.ts';
import { rel } from './crises.ts';
import { has, lever } from './levers.ts';
import { remember } from './people.ts';
import { impeach } from './politics.ts';
import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

/** Authority these rules lead to, 0 to 100. */
export function heading(w: World, c: City): number {
  let v = RULE_REST;
  for (const p of c.policies) v += LEAN[p] ?? 0;
  for (const q of c.charter.articles) v += articleOf(q.id).lean;
  // Tough police stations, a discipline school, soldiers at every corner: habits matter as much as laws.
  const cops = w.of(c.id, 'police');
  if (cops.length) v += (cops.filter((b) => b.mode === 2).length / cops.length) * 7;
  if (c.school === 'discipline') v += 4;
  if (c.school === 'civics') v -= 5;
  v += Math.min(12, (unitsOf(w, c.id).length / Math.max(60, c.pop)) * 140);
  return clamp(v);
}
/** Moves the city towards its regime, feeds or calms dissent, and draws the consequences. */
export function regimeDaily(w: World, c: City) {
  if (c.pop < 30) return;
  const was = regimeAt(c.rule),
    to = heading(w, c);
  c.rule = clamp(c.rule + Math.max(-1.2, Math.min(1.2, (to - c.rule) * 0.08)));
  const now = regimeAt(c.rule);
  if (now !== was) {
    w.say(
      c.id,
      'politics',
      now.from > was.from
        ? `${c.name} se durcit : ${now.name.toLowerCase()}`
        : `${c.name} respire : ${now.name.toLowerCase()}`,
      { big: true },
    );
    // Neighbours judge. Democracies distrust strongmen, strongmen distrust everybody.
    for (const o of w.cities)
      if (o !== c && o.founded) rel(w, c, o.id, (Math.abs(o.rule - was.from) - Math.abs(o.rule - now.from)) / 6);
  }
  const press = c.policies.includes('press') ? 0.7 : c.policies.includes('freePress') ? 1.15 : 1,
    // Order weighs on those who are unhappy, and on those who were taught to think.
    load = Math.max(0, c.rule - 45) * 0.055 + Math.max(0, 48 - c.trust) * 0.05 + Math.max(0, 45 - c.mood) * 0.03,
    grip = c.policies.includes('martial') ? 0.55 : 1,
    calm = 0.9 + Math.max(0, 40 - c.rule) * 0.03 + (c.policies.includes('cult') ? 0.35 : 0) - lever(c, 'dissent');
  c.dissent = clamp(c.dissent + load * press * grip * (0.7 + c.edu / 160) - calm);
  if (c.dissent > UPRISING) uprising(w, c);
  else if (c.dissent > UNREST && w.rng.chance(0.12)) unrest(w, c);
  if (c.rule > 60) coup(w, c);
}
/** Tracts, whistles at night, arrests: a warning before the storm. */
function unrest(w: World, c: City) {
  const l = [...w.people(c.id)].filter((a) => a.trust < 40 && w.age(a) > 17 && !a.jail);
  if (!l.length) return;
  const a = w.rng.pick(l);
  c.boost -= 0.8;
  c.buzz = Math.min(100, c.buzz + 6);
  if (c.rule > 60 && w.rng.chance(0.6)) {
    a.jail = w.day + 6;
    for (const f of a.friends) {
      const o = w.agents.get(f[0]);
      if (o) {
        o.trust = clamp(o.trust - 9);
        remember(w, o, `${w.name(a)} a été arrêté·e pour ses idées`, -20);
      }
    }
    c.dissent = clamp(c.dissent + 1.5);
    w.say(c.id, 'politics', `${w.name(a)} arrêté·e à ${c.name} pour un tract`, { who: a.id });
  } else w.say(c.id, 'politics', `Des tracts contre ${c.mayorName} circulent à ${c.name}`, { who: a.id });
}
/** The street rises. Soldiers may hold it, at a price that nobody forgets. */
function uprising(w: World, c: City) {
  if ((c.cool.uprising ?? 0) > w.day) return;
  c.cool.uprising = w.day + 14;
  const troops = unitsOf(w, c.id).filter((u) => u.k === 'inf' || u.k === 'tank').length + w.of(c.id, 'police').length,
    crowd = (c.pop / 90) * (c.dissent / 80) * w.rng.range(0.6, 1.4);
  if (c.rule > 42 && troops > crowd) {
    c.dissent = clamp(c.dissent - 24);
    c.rule = clamp(c.rule + 3);
    c.boost -= 9;
    for (const a of w.people(c.id)) if (w.rng.chance(0.4)) remember(w, a, 'A vu la troupe disperser la foule', -26);
    for (const o of w.cities) if (o !== c && o.founded) rel(w, c, o.id, -8);
    w.say(c.id, 'politics', `Soulèvement écrasé à ${c.name} : la troupe tient la place de la mairie`, { big: true });
    return;
  }
  // Nobody is left to obey: the regime falls with its laws.
  liberate(w, c);
  c.policies = c.policies.filter((p) => (LEAN[p] ?? 0) <= 4);
  c.rule = Math.min(c.rule, 34);
  c.dissent = 12;
  w.say(c.id, 'politics', `Révolution à ${c.name} : la foule entre dans la mairie`, { big: true });
  for (const a of w.people(c.id))
    if (w.rng.chance(0.5)) remember(w, a, 'Était sur la place le jour de la révolution', 22);
  impeach(w, c, 'la rue l’a emporté');
  c.boost += 6;
}
/** Generals who are paid late, or sent to lose a war, start having ideas. */
function coup(w: World, c: City) {
  const army = unitsOf(w, c.id).length;
  if (army < 6 || c.pop < 200 || (c.cool.coup ?? 0) > w.day) return;
  const war = atWar(w, c.id),
    lost = war ? war.losses[war.a === c.id ? 0 : 1] : 0,
    p = (c.money < 0 ? 0.012 : 0) + (lost > 8 ? 0.008 : 0) + (c.dissent > 60 ? 0.004 : 0);
  // Professionals serve; they do not rule.
  if (!p || !w.rng.chance(has(c, 'pro') ? p * 0.25 : p)) return;
  c.cool.coup = w.day + 96;
  suspend(w, c, 'martial');
  if (!c.policies.includes('martial')) c.policies.push('martial');
  c.rule = clamp(c.rule + 8);
  w.say(c.id, 'politics', `Putsch à ${c.name} : les chars devant la mairie, des élections sont promises`, {
    big: true,
  });
  impeach(w, c, 'l’état-major a pris le pouvoir');
  // Officers promise a vote, one day.
  c.electionDay = w.day + CAMPAIGN_DAYS + 20;
}
/** Is the next election more than a formality? */
export const rigged = (c: City) => c.policies.includes('oneParty');
