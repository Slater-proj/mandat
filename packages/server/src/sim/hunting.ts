/**
 * People and wild animals. The town sets the rules (season, quota, wardens); hunters who respect them keep the herds in
 * check, poachers do not. Every shot teaches the animals nearby to keep away, every quiet year brings them closer.
 * Boars eat the fields, wolves the sheep, cars hit both: somebody pays, nurses or shoots.
 */
import {
  ANIMAL_KEYS,
  ANIMALS,
  type Animal,
  AXES,
  CALM,
  type CityDTO,
  GAME_SWITCH_KEYS,
  GAME_SWITCHES,
  type GameSwitch,
  HERDERS,
  HOBBIES,
  NURSING,
  natureYear,
  PERMIT,
  QUOTAS,
  SHEEP,
  WARDENS,
} from '@mandat/shared';
import type { Beast } from './beasts.ts';
import { addHerd, count, fell, goodSpot, isPredator, shoot, tell } from './fauna.ts';
import { blockAt, capacity } from './habitat.ts';
import { harm } from './hazards.ts';
import { arrest } from './mind.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { shift } from './views.ts';
import type { Agent, Building, City, Herd, World } from './world.ts';

/** Hobbies that take people out of town. */
export const HUNTERS = HOBBIES.indexOf('chasse'),
  ANGLERS = HOBBIES.indexOf('pêche'),
  WATCHERS = HOBBIES.indexOf('photo animalière');
const ECO = AXES.indexOf('eco'),
  TRADITION = AXES.indexOf('tradition');
/** What a hunter may take. */
export const QUARRY: Animal[] = ['deer', 'boar', 'chamois', 'rabbit', 'goose', 'duck', 'fox'];
/** Those who trample and eat the crops, and those who come for the sheep. */
const RAIDERS: Partial<Record<Animal, number>> = { boar: 0.014, deer: 0.006, goose: 0.002 };
const near = (h: { x: number; y: number }, b: Building, r: number) =>
  Math.hypot(h.x - b.x - b.n / 2, h.y - b.y - b.n / 2) < r;

// --- Season, permits, poachers ----------------------------------------------------------------
/** Autumn and winter for everybody, and drives against the boars in spring where the mayor wants them. */
export const inSeason = (w: World, c: City) =>
  c.policies.includes('hunting') && (w.cal.season === 3 || w.cal.season === 0 || c.game.quota === 2);
/** May this person go hunting now, and would they go without asking? */
export function goesHunting(w: World, c: City, a: Agent): boolean {
  if (inSeason(w, c) && c.game.left !== 0) return true;
  return a.tr.hon < 30 && a.id % 3 === w.day % 3;
}
/** Animals a town may take in one season: a share of what lives here, divided among those who hunt. */
function allowance(w: World, c: City) {
  const all = QUARRY.reduce((s, k) => s + (w.eco.rare.includes(k) ? 0 : count(w, k)), 0),
    towns = Math.max(1, w.cities.filter((q) => q.founded && q.policies.includes('hunting')).length);
  return Math.max(2, Math.round((all * QUOTAS[c.game.quota].share) / towns));
}
/** Fear spreads with the noise of a gun. */
export function scare(w: World, x: number, y: number, r: number, v: number) {
  for (const h of w.herds) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < r) h.f = Math.round(clamp(h.f + v * (1 - d / r)));
  }
}
/** A day in the woods with a gun. Returns what came back in the bag. */
export function outing(w: World, c: City, a: Agent): Animal | null {
  const home = w.buildings.get(a.home),
    r = w.rng,
    y = c.nature.now,
    // Those who live in the woods ask nobody and take little.
    legal = !!a.way || (inSeason(w, c) && c.game.left !== 0);
  if (!home) return null;
  if (!legal && r.chance(WARDENS[c.game.wardens].catch)) {
    y.caught++;
    a.money -= 120;
    c.money += 120;
    remember(w, a, 'Le garde m’a confisqué mon fusil', -12);
    if (a.record > 1) arrest(w, a, c, 'braconnage');
    else a.record++;
    tell(w, `poach-${c.id}`, 20, `Braconnier pris sur le fait dans les bois de ${c.name}`, home.x, home.y);
    return null;
  }
  const game = shoot(w, home.x, home.y, a.way ? 24 : 40);
  if (game) {
    if (legal) y.taken++;
    else y.poached++;
    if (!a.way && legal && c.game.left > 0) c.game.left--;
  }
  if (!a.way) mishap(w, c, a, home, legal);
  return game;
}
/** A shot in the bushes, and it was not a boar. Wardens teach where to stand. */
function mishap(w: World, c: City, a: Agent, home: Building, legal: boolean) {
  const r = w.rng,
    p = 0.004 * w.opts.accidents * (legal ? [1, 0.6, 0.4][c.game.wardens] : 1.6);
  if (!r.chance(p)) return;
  const l = w.agents.of(c.id),
    q = l[r.int(0, l.length - 1)],
    // Walkers are at risk on Sundays, the hunters themselves every other day.
    hit = q.id !== a.id && !q.jail && w.age(q) > 12 && (w.cal.weekend || r.chance(0.35)) ? q : a,
    name = w.name(hit),
    dead = harm(w, hit, r.range(35, 90), 'Une balle perdue, un jour de chasse', 'accident de chasse');
  c.nature.now.hurt++;
  c.boost -= dead ? 1.5 : 0.6;
  w.say(
    c.id,
    'city',
    `Accident de chasse près de ${c.name} : ${name} ${dead ? 'n’a pas survécu' : 'est blessé·e'}${hit === a ? '' : ', en pleine promenade'}`,
    { x: home.x, y: home.y, who: dead ? undefined : hit.id, big: dead },
  );
  for (let t = 0; t < 10; t++) {
    const o = l[r.int(0, l.length - 1)];
    if (!o || o.op[TRADITION] > 30) continue;
    shift(o, ECO, 1);
    if (legal) o.trust = clamp(o.trust - 1);
  }
}

/** A few hours by the water. In autumn a salmon may bite; a filthy river gives nothing worth eating. */
export function angling(w: World, c: City, a: Agent) {
  const home = w.buildings.get(a.home),
    n = a.need,
    run = w.herds.find((h) => h.k === 'salmon' && h.m.length > 3 && !!home && near(h, home, 40));
  n.fun = clamp(n.fun + 40);
  n.social = clamp(n.social + 8);
  if (c.river < 30) {
    if (w.rng.chance(0.2)) {
      n.health = clamp(n.health - 6);
      shift(a, ECO, 2);
      remember(w, a, 'Je n’ai sorti de la rivière qu’un poisson mort', -8);
    }
    return;
  }
  if (!w.rng.chance(c.river / 160)) return;
  n.food = clamp(n.food + 35);
  a.money += 6;
  if (run && !w.eco.rare.includes('salmon') && w.rng.chance(0.25)) {
    fell(w, run, 'hunt');
    remember(w, a, 'Un saumon plus long que mon bras', 12);
  }
}
/** Hours behind a lens, without a noise. The animals get used to it, and so does the heart. */
export function watching(w: World, c: City, a: Agent) {
  const home = w.buildings.get(a.home),
    n = a.need,
    seen = home && w.herds.find((h) => !h.s && near(h, home, 34) && h.f < 30 + w.rng.next() * 70);
  n.fun = clamp(n.fun + (seen ? 48 : 22));
  n.health = clamp(n.health + 2);
  if (!seen) return;
  seen.f = clamp(seen.f - 1);
  if (w.rng.chance(0.12)) {
    shift(a, ECO, 1);
    remember(w, a, `Vu de près, sans bouger : ${ANIMALS[seen.k].one.toLowerCase()}`, 9);
    tell(
      w,
      'photo',
      24,
      `Belle photo dans le journal : ${ANIMALS[seen.k].one.toLowerCase()} surpris près de ${c.name}`,
      seen.x,
      seen.y,
    );
  }
}

// --- Fields and flocks -------------------------------------------------------------------------
/** Share of the harvest of a farm that wild animals eat today, 0 to 0.35. */
export function raid(w: World, b: Building): number {
  let s = 0;
  for (const h of w.herds) {
    const k = RAIDERS[h.k];
    if (k && h.s === 0 && near(h, b, 6)) s += h.m.length * k * (1.2 - h.f / 140);
  }
  return Math.min(0.35, s);
}
/** Wolves, lynx and bears look at the closest flock when they are hungry. */
function attacks(w: World, c: City, farms: Building[]) {
  const r = w.rng,
    g = c.game;
  for (const h of w.herds) {
    if (!isPredator(h.k) || h.k === 'fox' || h.s || !h.m.length || h.hunger < 35) continue;
    const b = farms.find((q) => near(h, q, 11));
    // Animals that learned to fear people think twice.
    if (!b || !r.chance(0.16 * (h.hunger / 100) * (1.3 - h.f / 110) * (g.herders ? 0.25 : 1))) continue;
    const dead = h.k === 'lynx' ? 1 : r.int(1, 4),
      name = ANIMALS[h.k].one.toLowerCase();
    c.nature.now.sheep += dead;
    h.hunger = clamp(h.hunger - 45);
    for (const m of h.m) m.e = clamp(m.e + 25);
    if (g.comp) g.cost += dead * SHEEP;
    for (const id of b.work) {
      const a = w.agents.get(id);
      if (!a) continue;
      a.trust = clamp(a.trust - (g.comp ? 1 : 4));
      if (!g.comp) shift(a, ECO, -2);
      if (r.chance(0.5)) remember(w, a, 'Le matin où j’ai trouvé le troupeau attaqué', -14);
    }
    let shot = false;
    if (g.cull && r.chance(0.4)) {
      shot = true;
      h.m.pop();
      w.eco.now[h.k].dead.hunt = (w.eco.now[h.k].dead.hunt ?? 0) + 1;
      scare(w, h.x, h.y, 16, 40);
      const l = w.agents.of(c.id);
      for (let t = 0; t < 10; t++) {
        const a = l[r.int(0, l.length - 1)];
        if (a.op[ECO] > 30) a.trust = clamp(a.trust - 2);
      }
    }
    tell(
      w,
      `flock-${c.id}`,
      8,
      `${dead} brebis tuée${dead > 1 ? 's' : ''} par un prédateur (${name}) à ${c.name}${shot ? ', l’éleveur a tiré' : g.comp ? ', l’éleveur sera indemnisé' : ', l’éleveur réclame une aide'}`,
      b.x,
      b.y,
    );
  }
}

// --- Care ----------------------------------------------------------------------------------------
/** Place where wounded animals are looked after. */
const clinic = (w: World, c: City) => w.of(c.id, 'reserve').find((b) => b.on) ?? w.of(c.id, 'zoo').find((b) => b.on);
/** An animal hit by a car may be picked up instead of dying there. */
export function rescued(w: World, h: Herd): Beast | null {
  if (!w.cities.some((c) => c.game.care) || h.m.length < 1) return null;
  const c = w.cities.find((q) => q.founded && q.game.care && clinic(w, q) && Math.hypot(q.x - h.x, q.y - h.y) < 45);
  if (!c || w.ward.length > 11 || !w.rng.chance(0.45)) return null;
  const m = h.m.splice(w.rng.int(0, h.m.length - 1), 1)[0];
  w.ward.push({ k: h.k, m, city: c.id, until: w.day + w.rng.int(3, 7) });
  c.money -= NURSING;
  tell(
    w,
    `care-${c.id}`,
    6,
    `Animal blessé sur la route (${ANIMALS[h.k].one.toLowerCase()}) : ${c.name} le soigne`,
    h.x,
    h.y,
  );
  return m;
}
function release(w: World) {
  if (!w.ward.length) return;
  const out = w.ward.filter((q) => q.until <= w.day);
  if (!out.length) return;
  w.ward = w.ward.filter((q) => q.until > w.day);
  for (const q of out) {
    const c = w.cities[q.city],
      b = clinic(w, c),
      // Back among its own if they are close, else in the best corner around.
      kin = w.herds.find((h) => h.k === q.k && !h.s && Math.hypot(h.x - c.x, h.y - c.y) < 50),
      at = goodSpot(w, q.k, b?.x ?? c.x, b?.y ?? c.y, 22, 14);
    q.m.e = 80;
    if (kin) kin.m.push(q.m);
    else if (at) addHerd(w, q.k, at[0], at[1], [q.m]);
    else continue;
    c.nature.now.cared++;
    c.boost += 0.15;
    const x = kin?.x ?? at![0],
      y = kin?.y ?? at![1];
    tell(
      w,
      `free-${c.id}`,
      10,
      `Soigné et guéri, un animal (${ANIMALS[q.k].one.toLowerCase()}) retrouve la nature sous les yeux des écoliers de ${c.name}`,
      x,
      y,
    );
  }
}

// --- Every day --------------------------------------------------------------------------------------
export function wildDaily(w: World) {
  for (const h of w.herds) {
    // Quiet people nearby teach trust; far from everybody, the memory of guns fades slowly.
    const seen = w.habitat.human[blockAt(h.x, h.y)] > 0.06;
    h.f = Math.round(clamp(h.f + (h.f > CALM ? -2 : seen ? -0.6 : 0.6) + w.rng.next() - 0.5, 4, 100));
  }
  release(w);
  for (const c of w.cities) {
    if (!c.founded) continue;
    const g = c.game;
    // Paid through the budget of the day (see city.ts); what is owed starts again from nothing.
    g.cost = WARDENS[g.wardens].price;
    if (w.cal.day % 24 === 0) c.nature = { now: natureYear(), last: c.nature.now };
    const farms = w.of(c.id, 'farm').filter((b) => b.on);
    if (g.herders) g.cost += farms.length * HERDERS;
    if (farms.length && w.opts.wildlife) attacks(w, c, farms);
    if (!inSeason(w, c)) g.left = -1;
    else if (g.left < 0) {
      g.left = allowance(w, c);
      // Everyone who hunts buys a permit on opening day.
      const n = w.agents.of(c.id).filter((a) => a.hobby === HUNTERS && w.age(a) >= 18).length;
      if (w.cal.season === 3) g.cost -= n * PERMIT;
      if (w.cal.season === 3)
        tell(w, `opening-${c.id}`, 12, `Ouverture de la chasse à ${c.name} : ${g.left} animaux au plus`, c.x, c.y);
    }
  }
}
// --- Choices of the mayor ----------------------------------------------------------------------------
export interface GameOrder {
  quota?: 0 | 1 | 2;
  wardens?: 0 | 1 | 2;
  sw?: GameSwitch;
  on?: boolean;
}
export function setGame(w: World, c: City, o: GameOrder): Result {
  const g = c.game;
  if (o.sw) {
    if (!GAME_SWITCH_KEYS.includes(o.sw)) return no('Règle inconnue');
    if (o.sw === 'care' && o.on && !clinic(w, c))
      return no('Il faut une maison de la nature ou un parc animalier pour les soigner');
    g[o.sw] = !!o.on;
    return ok(`${GAME_SWITCHES[o.sw].name} : ${o.on ? 'oui' : 'non'}`);
  }
  if (o.wardens !== undefined) {
    g.wardens = o.wardens;
    return ok(WARDENS[o.wardens].name);
  }
  if (o.quota === undefined) return no('Rien à changer');
  if (g.quota !== o.quota) {
    // What was already taken this season still counts.
    const before = g.left >= 0 ? Math.max(0, allowance(w, c) - g.left) : 0;
    g.quota = o.quota;
    if (g.left >= 0) g.left = Math.max(0, allowance(w, c) - before);
  }
  return ok(`Quota de chasse : ${QUOTAS[o.quota].name.toLowerCase()}`);
}
export const gameDTO = (w: World, c: City): CityDTO['game'] => {
  const { cost: _, ...g } = c.game;
  return {
    ...g,
    open: inSeason(w, c),
    raids: Math.round(100 * Math.max(0, ...w.of(c.id, 'farm').map((b) => raid(w, b)))),
    ward: w.ward.filter((q) => q.city === c.id).length,
    clinic: !!clinic(w, c),
  };
};
/** Animals the region could do without, for the mayor's eyes: how full the land is, by species. */
export const crowded = (w: World) =>
  ANIMAL_KEYS.filter((k) => QUARRY.includes(k) && count(w, k) > capacity(w, k) * 1.15);
