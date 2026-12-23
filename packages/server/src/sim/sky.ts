/** How the sky shapes a day: where people go, how they travel, and what they remember of it. */
import type { Weather } from '@mandat/shared';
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
interface Fete {
  name: string;
  /** Joy it brings, and fireworks at night. */
  joy: number;
  sky?: boolean;
}
/** By day of the year (24 days, two per month). */
const CALENDAR: Record<number, Fete> = {
  0: { name: 'Nouvel an', joy: 2, sky: true },
  3: { name: 'Carnaval', joy: 2.4 },
  8: { name: 'Fête des fleurs', joy: 1.8 },
  11: { name: 'Fête de la musique', joy: 2.6 },
  13: { name: 'Grand feu d’été', joy: 2.4, sky: true },
  17: { name: 'Fête des récoltes', joy: 2 },
  20: { name: 'Nuit des lanternes', joy: 1.8 },
  23: { name: 'Marché de Noël', joy: 2.6 },
};
/** Two for each season of the sky: no Christmas market under a summer sun. */
const SEASONAL = [
  [23, 0],
  [3, 8],
  [11, 13],
  [17, 20],
];
const today = (w: World): Fete | undefined => {
  const d = w.day % 24;
  if (!w.free) return CALENDAR[d];
  return d === 5 || d === 17 ? CALENDAR[SEASONAL[w.sky.season][d === 5 ? 0 : 1]] : undefined;
};
export function feteDaily(w: World, c: City) {
  const f = today(w),
    before = c.fete;
  c.fete = '';
  if (f && w.opts.festivals && c.pop > 60 && c.money > 1500 && !w.wars.some((k) => k.a === c.id || k.b === c.id)) {
    const k = w.weather.kind;
    if (k === 'storm' || k === 'hail') {
      w.say(c.id, 'life', `${f.name} annulé à ${c.name} : le ciel en a décidé autrement`);
      c.boost -= 0.5;
    } else {
      c.fete = f.name;
      const warm = c.policies.includes('traditions') ? 1.5 : 1;
      c.money -= Math.round(c.pop * 1.2);
      c.boost += f.joy * warm * Math.min(1.5, w.opts.festivals);
      if (!before) w.say(c.id, 'life', `${c.name} est en fête : ${f.name}`, { x: c.x, y: c.y });
    }
  }
  curiosity(w, c);
}
/** Fireworks over the town hall, on the nights that deserve them. */
export function feteHourly(w: World) {
  const f = today(w),
    h = Math.floor(w.cal.hour);
  // The rockets wait for the evening of the town, and for a real night when the sky has one.
  if (!f?.sky || h < 21 || h > 23 || (w.free && w.sky.hour > 7 && w.sky.hour < 20)) return;
  for (const c of w.cities)
    if (c.fete)
      for (let k = 0; k < 7; k++)
        w.fx.push({
          k: 'firework',
          x: c.x + w.rng.range(-3, 6),
          y: c.y + w.rng.range(-3, 6),
          r: w.rng.range(0.7, 1.4),
        });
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
