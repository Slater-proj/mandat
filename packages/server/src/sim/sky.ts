/** How the sky shapes a day: where people go, how they travel, and what they remember of it. */
import {
  FEAST_GUARD,
  FEAST_STYLES,
  FEASTS,
  type FeastKey,
  feastOf,
  feastOn,
  townDay,
  type Weather,
} from '@mandat/shared';
import { mark, remember } from './people.ts';
import type { Agent, Building, City, World } from './world.ts';

/** Appetite for going out, 1 on an ordinary day. */
const OUTSIDE: Record<Weather, number> = {
  clear: 1.1,
  cloudy: 1,
  drizzle: 0.9,
  rain: 0.75,
  storm: 0.5,
  hail: 0.35,
  wind: 0.75,
  fog: 0.85,
  snow: 0.7,
  coldsnap: 0.55,
  heatwave: 0.75,
};
export function outside(w: World, c: City, age: number): number {
  const k = w.weather.kind;
  // Snow keeps adults in and brings every child out.
  const v = k === 'snow' && age < 15 ? 1.3 : OUTSIDE[k];
  return v * (c.smog ? 0.65 : 1);
}
/** Would a sensible person cycle or ride a motorbike today? */
export const fairWeather = (w: World, c: City) => outside(w, c, 30) > 0.84 && w.weather.temp > 4 && w.snowpack < 30;
/** Speed of traffic under this sky. */
export const roadPace = (w: World) =>
  ({ snow: 1.4, coldsnap: 1.2, hail: 1.4, fog: 1.25, storm: 1.2, rain: 1.08 })[w.weather.kind as string] ?? 1;
/** Schools stay closed when buses cannot get through. */
export const snowDay = (w: World, c: City) => w.snowpack > (c.policies.includes('snowplows') ? 85 : 55);

/** Small moments, good and bad, that only this weather could give. */
export function skyMoment(w: World, a: Agent, c: City, b: Building | undefined) {
  if (!w.rng.chance(0.05)) return;
  const age = w.age(a),
    k = w.weather.kind,
    t = w.weather.temp,
    park = b?.type === 'park';
  if (age < 15 && w.snowpack > 8) return remember(w, a, 'Bataille de boules de neige mémorable', 12);
  if (k === 'heatwave' || (k === 'clear' && t > 24)) {
    if (c.river < 45) return remember(w, a, 'Baignade interdite : la rivière est sale', -8);
    if (c.river > 65) return remember(w, a, 'Baignade dans la rivière', 10);
  }
  if (park && k === 'clear' && t > 16) return remember(w, a, 'Pique-nique au soleil', 8);
  if (k === 'storm' || k === 'hail') return remember(w, a, 'Trempé·e jusqu’aux os', -6);
  if (c.smog) return remember(w, a, 'Impossible de respirer dehors', -8);
  if (k === 'coldsnap') remember(w, a, 'Un froid à fendre les pierres', -4);
}

// --- Festivals -----------------------------------------------------------------------------------
/** Season of the sky when it follows a clock of its own, -1 when it goes with the calendar. */
export const skySeason = (w: World) => (w.free ? w.sky.season : -1);
export const feastToday = (w: World, c: City, day = w.day): FeastKey | null =>
  w.opts.festivals ? feastOn(day, townDay(c.id, w.seed), skySeason(w)) : null;
/** Nobody works today, except those a town cannot do without. */
export const dayOff = (c: City) => c.fete === FEASTS.noel.name || c.fete === FEASTS.town.name;
export function feteDaily(w: World, c: City) {
  const k = feastToday(w, c);
  c.fete = '';
  if (k) {
    const f = feastOf(k),
      style = FEAST_STYLES[c.feasts.style],
      bill = Math.round(c.pop * (style.cost + (c.feasts.guard ? FEAST_GUARD : 0))),
      sky = w.weather.kind;
    if (c.pop > 60 && c.money > bill + 1200 && !w.wars.some((q) => q.a === c.id || q.b === c.id)) {
      if (sky === 'storm' || sky === 'hail') {
        w.say(c.id, 'life', `${f.name} : annulation à ${c.name}, le ciel en a décidé autrement`);
        c.boost -= 0.5;
      } else {
        c.fete = f.name;
        c.money -= bill;
      }
    }
  }
  curiosity(w, c);
}
/** Fireworks over the town hall, on the nights that deserve them: at midnight for the new year, after dark otherwise. */
export function feteHourly(w: World) {
  const h = Math.floor(w.cal.hour);
  // The rockets wait for a real night when the sky has one.
  if (w.free && w.sky.hour > 7 && w.sky.hour < 20) return;
  for (const g of w.gatherings) {
    if (g.kind !== 'feast' || !g.feast || !feastOf(g.feast).sky || g.sour === 2 || w.tick < g.at || w.tick > g.until)
      continue;
    if (g.feast === 'year' ? h !== 0 : h < 21) continue;
    const c = w.cities[g.city];
    for (let k = 0; k < (c.feasts.style === 'grand' ? 14 : c.feasts.style === 'sober' ? 4 : 8); k++)
      w.fx.push({
        k: 'firework',
        x: c.x + w.rng.range(-3, 6),
        y: c.y + w.rng.range(-3, 6),
        r: w.rng.range(0.7, 1.4),
      });
  }
}
/** Little stories without any consequence, or almost. */
const CURIOUS: ((w: World, c: City) => string)[] = [
  (_w, c) => {
    c.boost += 1.5;
    return 'Un cerf traverse la place de la mairie en pleine matinée, puis repart';
  },
  () => 'Des lumières immobiles observées toute la nuit au-dessus des champs. Personne n’explique',
  (_w, c) => {
    c.boost += 1;
    return 'Le chat de la mairie, disparu depuis une semaine, rentre avec un autre chat';
  },
  (w, c) => {
    const v = w.rng.int(4, 18) * 100;
    c.money += v;
    return `Des ouvriers déterrent un coffre sous un trottoir : ${v.toLocaleString('fr-FR')} € pour la ville`;
  },
  (_w, c) => {
    c.boost += 2;
    c.money += 1200;
    return 'Une équipe de cinéma tourne trois jours en ville et loue tout l’hôtel';
  },
  (w, c) => {
    const l = [...w.people(c.id)].filter((a) => w.age(a) >= 18 && !a.jail);
    if (!l.length) return 'Une citrouille de 412 kilos bat le record régional';
    const a = w.rng.pick(l);
    remember(w, a, 'Sa citrouille géante a battu le record régional', 16);
    return `${w.name(a)} bat le record régional avec une citrouille de 412 kilos`;
  },
  (w, c) => {
    const l = [...w.people(c.id)].filter((a) => w.age(a) >= 18 && a.money < 3000 && !a.jail);
    if (!l.length) return 'Le gros lot de la loterie régionale n’a pas été réclamé';
    const a = w.rng.pick(l);
    a.money += 25000;
    mark(w, a, 'A gagné 25 000 € à la loterie');
    remember(w, a, 'A gagné à la loterie', 34);
    return `${w.name(a)} gagne 25 000 € à la loterie`;
  },
  () => 'Quelqu’un tricote des écharpes aux statues. La mairie nie toute implication',
];
function curiosity(w: World, c: City) {
  if (c.pop > 80 && w.rng.chance(0.014 * w.opts.festivals)) w.say(c.id, 'life', w.rng.pick(CURIOUS)(w, c));
}
