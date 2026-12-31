/**
 * What the player does to others in the skin of a resident: a word, a purchase, a hand held out, a theft, a blow, a
 * collision. It has the same weight as when the residents do it themselves: money changes hands, people are hurt,
 * witnesses remember and talk, the emergency services come, and the police may well be waiting.
 */
import {
  ADULT,
  BUILDINGS,
  type Command,
  cx,
  cy,
  idx,
  inMap,
  isOpen,
  restOf,
  TICKS_PER_HOUR,
  venueOf,
} from '@mandat/shared';
import { call } from './calls.ts';
import { die } from './city.ts';
import { no, ok, type Result } from './commands.ts';
import { arrest } from './mind.ts';
import { pay } from './outings.ts';
import { befriend, remember } from './people.ts';
import { clamp } from './rng.ts';
import { dayOff } from './sky.ts';
import type { Agent, Building, City, Player, World } from './world.ts';

type Deed = Extract<Command, { k: 'deed' }>;
export type Done = Result & { taken?: boolean };
/** The other person, or the door, has to be this close, in cells: the map and the screen never quite agree. */
const NEAR = 4;
/** Below this speed, in m/s, a bumper only pushes; above the second one, few people get up again. */
const HARD = 3,
  DEADLY = 14;

/** The resident the player leads, if they may: one of their town, alive and free. */
export function led(w: World, p: Player, id: number): Agent | string {
  const a = w.agents.get(id);
  if (!a) return 'Cette personne n’est plus là';
  if (p.mode !== 'god' && a.city !== (p.city >= 0 ? p.city : p.home)) return 'Cette personne vit dans une autre ville';
  if (a.jail) return 'Cette personne est en prison';
  return a;
}
/** The nearest piece of street: that is where help is called to. */
function street(w: World, x: number, y: number): number {
  let best = -1,
    bd = 1e9;
  for (let b = -3; b <= 3; b++)
    for (let a = -3; a <= 3; a++) {
      const X = x + a,
        Y = y + b;
      if (!inMap(X, Y) || !w.road[idx(X, Y)]) continue;
      const d = a * a + b * b;
      if (d < bd) [best, bd] = [idx(X, Y), d];
    }
  return best;
}
const close = (b: Building, x: number, y: number) =>
  Math.max(b.x - x, 0, x - b.x - b.n + 1) + Math.max(b.y - y, 0, y - b.y - b.n + 1) <= NEAR;
/** Is this person really around? Those on their way are believed on the word of the screen, which sees them. */
const around = (w: World, o: Agent, x: number, y: number) => {
  const b = w.buildings.get(o.at);
  return w.onTheWay(o.id) || !b || close(b, x, y);
};
/** Eyes of the police on this corner, and what they make of it. A witness may already have spoken. */
function caught(w: World, c: City, a: Agent, i: number, risk: number, why: string): boolean {
  if (a.jail) return true;
  const eyes = risk + (w.cover.police[i] / 100) * 0.3 + (c.policies.includes('cctv') ? 0.12 : 0);
  if (!w.rng.chance(eyes)) return false;
  arrest(w, a, c, why);
  return a.jail > 0;
}
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;

export function deed(w: World, p: Player, q: Deed): Done {
  const a = led(w, p, q.id);
  if (typeof a === 'string') return no(a);
  const c = w.cities[a.city],
    i = street(w, q.x, q.y),
    o = q.who ? w.agents.get(q.who) : undefined,
    b = q.b ? w.buildings.get(q.b) : undefined;
  if (i < 0) return no('Trop loin de la ville');
  if (q.who && (!o || o === a || o.jail || !around(w, o, q.x, q.y))) return no('Cette personne n’est plus là');
  if (q.b && (!b || b.dead || !close(b, q.x, q.y))) return no('Trop loin de cette porte');
  // Whoever is led does nothing else in the meantime.
  w.wake(a, Math.max(a.next, w.tick + TICKS_PER_HOUR));
  switch (q.do) {
    case 'talk':
      return o ? greet(w, p, a, o) : no('Personne à qui parler');
    case 'aid':
      return o ? aid(w, c, a, o, i) : no('Personne à secourir');
    case 'buy':
      return b ? buy(w, a, b) : no('Rien à acheter ici');
    case 'rob':
      return b ? burgle(w, c, a, b, i) : o ? mug(w, c, a, o, i) : no('Rien à voler ici');
    case 'hit':
      return o ? strike(w, c, a, o, i) : no('Personne en face');
    case 'crash':
      return collide(w, c, a, o, i, q.v ?? 0, q.foot);
  }
}
/** Good morning. A friend is made a word at a time, never twice in the same hour. */
function greet(w: World, p: Player, a: Agent, o: Agent): Done {
  const f = a.friends.find((z) => z[0] === o.id)?.[1] ?? 0,
    warm = o.tr.soc * 0.5 + f * 0.4 + (o.mood - 50) * 0.3;
  if (p.cool.met === o.id && w.tick - (p.cool.metAt ?? 0) < TICKS_PER_HOUR) return ok('');
  Object.assign(p.cool, { met: o.id, metAt: w.tick });
  befriend(w, a, o, warm > 12 ? 5 : -1);
  o.need.social = clamp(o.need.social + 6);
  a.need.social = clamp(a.need.social + 6);
  return ok(
    f < -30
      ? `${w.name(o)} vous reconnaît, et se détourne`
      : f > 40
        ? `${w.name(o)} vous serre la main`
        : warm > 12
          ? `${w.name(o)} vous sourit`
          : `${w.name(o)} vous salue à peine`,
  );
}
/** First aid. It counts for whoever is really hurt, until the ambulance takes over. */
function aid(w: World, c: City, a: Agent, o: Agent, i: number): Done {
  if (o.need.health > 55) return no(`${w.name(o)} va bien`);
  const good = w.buildings.get(a.job)?.type,
    gain = good === 'hospital' || good === 'clinic' || good === 'fire' ? 22 : 11;
  o.need.health = clamp(o.need.health + gain);
  befriend(w, a, o, 25);
  remember(w, o, `Secouru·e par ${w.name(a)}`, 16, i);
  remember(w, a, `A porté secours à ${w.name(o)}`, 12, i);
  if (o.need.health < 40) call(w, c, 'malaise', { i, who: o });
  return ok(`Vous portez secours à ${w.name(o)}${o.need.health < 40 ? ' et appelez une ambulance' : ''}`);
}
/** A till like any other: what is paid here is earned there. */
function buy(w: World, a: Agent, b: Building): Done {
  const venue = venueOf(b.type),
    name = BUILDINGS[b.type].name,
    rest = restOf(w.cal.day, dayOff(w.cities[b.city]));
  if (b.type !== 'com' && !venue) return no('Rien à acheter ici');
  if (!b.on || b.ready > w.tick) return no(`${name} : fermé`);
  if (!isOpen(b, w.cal.hour, rest)) return no(`${name} : fermé à cette heure`);
  const price = b.type === 'com' ? Math.min(Math.max(8, a.money * 0.02), 60) : venue!.price;
  if (a.money < price) return no(`${w.name(a)} n’a pas ${euros(price)} sur soi`);
  if (b.type === 'com') {
    a.money -= price;
    b.cash += price;
    a.need.food = clamp(a.need.food + 30);
  } else pay(w, a, b, price);
  a.need.fun = clamp(a.need.fun + (venue ? 24 : 8));
  return ok(`${name} : ${euros(price)} dépensés, il reste ${euros(a.money)}`);
}
function guilt(w: World, c: City, a: Agent, i: number) {
  a.deeds++;
  c.crimes++;
  w.danger[i] = Math.min(100, w.danger[i] + 14);
}
const nabbed = (w: World, a: Agent, text: string): Done => ({
  ...ok(`${text} : ${w.name(a)} finit la journée au poste, puis en cellule`),
  taken: true,
});
/** Hands in somebody's pockets. The strong and the angry do not let go. */
function mug(w: World, c: City, a: Agent, o: Agent, i: number): Done {
  if (w.age(o) < ADULT) return no('Pas un enfant');
  guilt(w, c, a, i);
  befriend(w, a, o, -45);
  remember(w, o, `Volé·e dans la rue par ${w.name(a)}`, -20, i);
  const held = w.rng.chance(0.25 + o.tr.agr * 0.004),
    loot = held ? 0 : Math.round(Math.min(Math.max(0, o.money) * 0.2, w.rng.range(15, 180)));
  o.money -= loot;
  a.money += loot;
  call(w, c, 'assault', { i, who: o, by: a });
  if (loot) w.say(c.id, 'crime', `Vol à l’arraché en pleine rue à ${c.name}`, { x: cx(i), y: cy(i), who: o.id });
  if (caught(w, c, a, i, held ? 0.2 : 0.06, 'vol avec violence')) return nabbed(w, a, 'Pris·e sur le fait');
  return ok(
    held ? `${w.name(o)} se débat et crie : rien pris` : `${euros(loot)} volés à ${w.name(o)}. On a pu vous voir`,
  );
}
/** Through the door of a shop or of a house while nobody looks. */
function burgle(w: World, c: City, a: Agent, b: Building, i: number): Done {
  const shop = b.type === 'com',
    owner = b.res.length ? w.agents.get(b.res[0]) : undefined;
  if (!shop && !owner) return no('Rien à voler ici');
  // The locks are changed, for two days.
  for (const k in c.cool) if (k.startsWith('rob') && c.cool[k] <= w.day) delete c.cool[k];
  if (c.cool[`rob${b.id}`]) return no('Tout est sous clé depuis le dernier vol');
  c.cool[`rob${b.id}`] = w.day + 2;
  guilt(w, c, a, i);
  const inside = shop
      ? isOpen(b, w.cal.hour, restOf(w.cal.day, dayOff(c)))
      : b.res.some((id) => w.agents.get(id)?.at === b.id),
    most = shop ? Math.max(0, b.cash) * 0.15 : Math.max(0, owner!.money) * 0.12,
    loot = Math.round(Math.min(most, w.rng.range(60, 700)));
  if (shop) b.cash -= loot;
  else {
    owner!.money -= loot;
    remember(w, owner!, 'Cambriolé·e', -22, w.cellOf(b));
  }
  a.money += loot;
  call(w, c, 'burglary', { b, by: a, who: owner });
  // The victim tells the papers, who never print a name before the police has one.
  if (loot)
    w.say(
      c.id,
      'crime',
      shop
        ? `Vol dans un commerce de ${c.name} : ${euros(loot)} disparus`
        : `Maison cambriolée à ${c.name} : ${euros(loot)} disparus`,
      { x: b.x, y: b.y },
    );
  if (caught(w, c, a, i, inside ? 0.3 : 0.05, 'cambriolage')) return nabbed(w, a, 'L’alarme a sonné');
  return ok(loot ? `${euros(loot)} emportés. Mieux vaut ne pas traîner` : 'La caisse était vide');
}
/** A blow. Some give it back. */
function strike(w: World, c: City, a: Agent, o: Agent, i: number): Done {
  guilt(w, c, a, i);
  o.need.health = clamp(o.need.health - w.rng.range(4, 14), 5);
  befriend(w, a, o, -40);
  remember(w, o, `Frappé·e par ${w.name(a)}`, -18, i);
  const back = o.tr.agr > 45 && w.age(o) >= ADULT;
  if (back) a.need.health = clamp(a.need.health - w.rng.range(3, 12), 5);
  call(w, c, 'assault', { i, who: o, by: a });
  if (caught(w, c, a, i, 0.08, 'violences')) return nabbed(w, a, 'Une patrouille passait');
  return ok(back ? `${w.name(o)} rend le coup` : `${w.name(o)} recule, sous le choc`);
}
/** A car, and somebody on foot or at another wheel. The energy goes with the square of the speed. */
function collide(w: World, c: City, a: Agent, o: Agent | undefined, i: number, v: number, afoot?: boolean): Done {
  if (v < HARD) return ok('');
  const force = v * v * 0.32,
    foot = !!o && (afoot ?? !drives(w, o));
  a.need.health = clamp(a.need.health - (foot ? 0 : force * 0.12), 8);
  if (!o) return ok('');
  o.need.health = clamp(o.need.health - force * (foot ? 1 : 0.3), 3);
  remember(w, o, foot ? 'Renversé·e par une voiture' : 'Percuté·e en voiture', -24, i);
  remember(w, a, foot ? `A renversé ${w.name(o)}` : 'Accident de voiture', -18, i);
  befriend(w, a, o, -30);
  w.traffic[i] += 20;
  call(w, c, 'crash', { i, who: o, by: a });
  c.crimes += foot ? 1 : 0;
  if (foot && v > DEADLY && w.rng.chance(Math.min(0.7, (v - DEADLY) * 0.08))) {
    const name = w.name(o);
    die(w, c, o, 'accident de la route');
    w.say(c.id, 'crime', `${name} meurt renversé·e par une voiture`, { x: cx(i), y: cy(i), big: true });
    if (caught(w, c, a, i, 0.5, 'homicide involontaire')) return nabbed(w, a, `${name} n’a pas survécu`);
    return ok(`${name} n’a pas survécu. La police cherche la voiture`);
  }
  if (foot && caught(w, c, a, i, v > 8 ? 0.3 : 0.08, 'blessures involontaires'))
    return nabbed(w, a, `${w.name(o)} est à terre`);
  return ok(foot ? `${w.name(o)} est à terre : portez-lui secours` : `Accrochage avec ${w.name(o)}`);
}
/** Is this person at a wheel right now? */
const drives = (w: World, o: Agent) => w.onTheWay(o.id) > 0 && (w.trips.get(o.id)?.m ?? 0) > 0;
