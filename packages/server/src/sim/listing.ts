/**
 * Listed buildings. Nothing may raise, enlarge, replace or pull down what is listed; it still ages, and somebody has to
 * pay for its roof. War, fire and time can take it all the same: the town then mourns it.
 */
import {
  BUILDINGS,
  CHARM,
  cultureOf,
  DAYS_PER_YEAR,
  HALO,
  idx,
  inMap,
  isMarvel,
  LIST_FROM,
  type ListingDTO,
  listRoom,
  SHABBY,
  SHAME,
  WORTHY,
} from '@mandat/shared';
import { apply } from './commands.ts';
import { mark, remember } from './people.ts';
import { local } from './quarters.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, Building, City, World } from './world.ts';

const AGED: Partial<Record<string, number>> = {
  hall: 30,
  temple: 26,
  culture: 24,
  library: 24,
  museum: 24,
  market: 22,
  station: 22,
  univ: 20,
  school: 18,
  stadium: 14,
  clinic: 12,
  cemetery: 20,
  cabin: 16,
};
/** Marvels and wonders are born worth keeping. Anything else has to stand the test of time first. */
const great = (b: Building) => isMarvel(b.type) || BUILDINGS[b.type].cat === 'wonder',
  age = (w: World, b: Building) => Math.max(0, w.day - b.born) / DAYS_PER_YEAR;
/** How much a building is worth keeping, 0 to 100: what it is, how well it was built, and how long it has stood. */
export function merit(w: World, b: Building): number {
  const cat = BUILDINGS[b.type].cat,
    kind = isMarvel(b.type)
      ? 65
      : cat === 'wonder'
        ? 50
        : b.type === 'res'
          ? 8 + b.q * 6 + (b.n > 1 ? 6 : 0)
          : b.type === 'com' || b.type === 'off' || b.type === 'ind'
            ? 12
            : (AGED[b.type] ?? 4);
  return Math.round(clamp(kind + Math.min(40, age(w, b) * 9) + (local(w, w.cellOf(b), 'heritage') ? 8 : 0)));
}
/** What the town pays each day towards its upkeep. */
export const grantOf = (b: Building) =>
  isMarvel(b.type) ? 40 : Math.round(5 + 4 * Math.min(b.n, 4) ** 2 * b.lv ** 0.8);
/** Study, plaque and paperwork. */
export const studyCost = (b: Building) => 300 + grantOf(b) * 20;
const standing = (c: City) => c.heirlooms.filter((h) => !h.lost);
/** Why this building cannot be listed today, or ''. */
export function listIssue(w: World, c: City, b: Building | undefined): string {
  if (!b || b.city !== c.id) return 'Ce bâtiment n’est pas à vous';
  if (b.listed) return 'Déjà classé';
  if (b.dead) return 'Une ruine : sauvez-la d’abord';
  if (b.ready > w.tick) return 'Attendez la fin du chantier';
  if (c.pop < LIST_FROM) return `Il faut ${LIST_FROM} habitants pour parler de patrimoine`;
  if (standing(c).length >= listRoom(c.pop))
    return `Votre ville peut classer ${listRoom(c.pop)} bâtiment${listRoom(c.pop) > 1 ? 's' : ''} à sa taille : le compte y est`;
  if ((c.cool[`list-${b.id}`] ?? 0) > w.day) return 'Déclassé il y a peu : les experts ne reviendront pas avant un an';
  const m = merit(w, b);
  if (m < WORTHY || age(w, b) < (great(b) ? 0 : 1))
    return `Trop récent ou trop ordinaire : intérêt ${m} sur 100, il en faut ${WORTHY}. L’âge compte beaucoup.`;
  return '';
}
/** The name on the plaque: whoever owned it, lived there or worked there gives theirs. */
export function plaque(w: World, b: Building): string {
  const who = w.agents.get(b.owner) ?? w.agents.get(b.res[0]) ?? w.agents.get(b.work[0]),
    of = who ? ` ${who.last}` : '';
  if (b.type === 'res') return b.lv > 1 ? `Immeuble${of}` : b.q > 2 ? `Villa${of}` : `Maison${of}`;
  if (b.type === 'com') return b.lv > 1 ? `Galerie${of}` : `Boutique${of}`;
  if (b.type === 'off') return `Bureaux${of}`;
  if (b.type === 'ind') return `Atelier${of}`;
  return BUILDINGS[b.type].name;
}
const around = (w: World, b: Building, r: number): Agent[] =>
  [...w.people(b.city)].filter((a) => {
    const h = w.buildings.get(a.home);
    return !!h && Math.hypot(h.x - b.x, h.y - b.y) <= r;
  });
/** Lists a building or gives it back to the ordinary. `gift`: an association has already paid for the study. */
export function list(w: World, c: City, id: number, on: boolean, gift = false): Result {
  const b = w.buildings.get(id);
  if (!on) return drop(w, c, b);
  const why = listIssue(w, c, b);
  if (why || !b) return no(why);
  const cost = gift || w.divine ? 0 : studyCost(b);
  if (cost > Math.max(0, c.money)) return no(`Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`);
  c.money -= cost;
  const name = plaque(w, b);
  b.listed = Math.max(1, w.day);
  c.heirlooms.push({ id: b.id, name, t: b.type, x: b.x, y: b.y, day: w.day, by: gift ? 'people' : 'mayor', lost: 0 });
  w.dirtyBuildings.add(b.id);
  // Those who love old stones are grateful; an owner may see it as an honour or as a chain.
  for (const a of w.people(c.id)) if (a.op[3] > 15) a.trust = clamp(a.trust + a.op[3] * 0.03);
  const o = w.agents.get(b.owner);
  if (o) {
    const chain = o.op[4] > 35;
    remember(
      w,
      o,
      chain ? 'Sa maison est classée : plus le droit d’y toucher' : 'Son bâtiment est classé',
      chain ? -8 : 12,
    );
    if (!chain) mark(w, o, `${name} est classé au patrimoine`);
  }
  for (const a of around(w, b, HALO + 1)) if (a !== o) remember(w, a, `${name} est protégé, juste à côté`, 6);
  w.say(c.id, 'city', `${c.name} classe un bâtiment : ${name}`, { x: b.x, y: b.y });
  return ok(`${name} : classé. ${grantOf(b)} € par jour pour l’entretenir.`, cost);
}
function drop(w: World, c: City, b: Building | undefined): Result {
  if (!b || b.city !== c.id || !b.listed) return no('Ce bâtiment n’est pas classé');
  const h = c.heirlooms.find((q) => q.id === b.id);
  b.listed = 0;
  c.heirlooms = c.heirlooms.filter((q) => q !== h);
  c.cool[`list-${b.id}`] = w.day + DAYS_PER_YEAR;
  w.dirtyBuildings.add(b.id);
  if (w.divine) return ok('Déclassé');
  const name = h?.name ?? plaque(w, b);
  c.boost -= 3;
  for (const a of w.people(c.id)) a.trust = clamp(a.trust - 1 - Math.max(0, a.op[3]) * 0.06);
  for (const a of around(w, b, CHARM)) remember(w, a, `${name} n’est plus protégé`, -9);
  w.say(c.id, 'politics', `${c.name} déclasse ${name} : les promoteurs se frottent les mains`, { x: b.x, y: b.y });
  return ok(`${name} n’est plus protégé. Les amoureux des vieilles pierres s’en souviendront.`);
}

// --- What it changes around ------------------------------------------------------------------------
/** Distance in cells between the edges of a plot and a building. */
const gap = (x: number, y: number, n: number, b: { x: number; y: number }, m: number) =>
  Math.max(b.x - (x + n - 1), x - (b.x + m - 1), b.y - (y + n - 1), y - (b.y + m - 1), 0);
/** Highest level allowed on a plot by the listed buildings around it. 9 when there is none. */
export function ceiling(w: World, c: City, x: number, y: number, n: number, self = 0): number {
  let v = 9;
  for (const h of c.heirlooms) {
    if (h.lost || h.id === self) continue;
    const b = w.buildings.get(h.id);
    if (b && gap(x, y, n, b, b.n) <= HALO) v = Math.min(v, b.lv);
  }
  return v;
}
/** How well a listed building is looked after, 0 to 1. */
const care = (b: Building) =>
  b.dead ? 0 : 1 - clamp((Math.max(b.wear, 100 - b.hp) - SHABBY) / (SHAME - SHABBY), 0, 1);
/** Its charm raises the ground around it: called once the map of values is drawn. */
export function charm(w: World) {
  const glow = new Map<number, number>();
  for (const c of w.cities)
    for (const h of c.heirlooms) {
      const b = h.lost ? undefined : w.buildings.get(h.id);
      if (!b) continue;
      const k = care(b) * (0.6 + merit(w, b) / 160);
      for (let y = b.y - CHARM; y < b.y + b.n + CHARM; y++)
        for (let x = b.x - CHARM; x < b.x + b.n + CHARM; x++) {
          if (!inMap(x, y)) continue;
          const v = 9 * k * (1 - gap(x, y, 1, b, b.n) / (CHARM + 1)),
            i = idx(x, y);
          // Two listed houses side by side do not make their street twice as dear.
          if (v > (glow.get(i) ?? 0)) glow.set(i, v);
        }
    }
  for (const [i, v] of glow) w.value[i] = clamp(w.value[i] + v);
}
/** Visitors and bills of one day. */
export function patrimony(w: World, c: City): { seen: number; income: number; cost: number } {
  let sum = 0,
    cost = 0;
  for (const h of c.heirlooms) {
    const b = h.lost ? undefined : w.buildings.get(h.id);
    if (!b) continue;
    cost += grantOf(b);
    // Marvels sell their own tickets.
    if (!isMarvel(b.type)) sum += merit(w, b) * care(b);
  }
  const far = c.linked ? w.cities.reduce((s, q) => s + (q.id === c.id ? 0 : q.pop), 0) * 0.25 : 0,
    // The second one is seen on the way to the first: visitors do not multiply with plaques.
    seen = Math.round((c.pop * 0.04 + far * 0.05) * (1 - Math.exp(-sum / 150)));
  return { seen, income: seen * 2, cost };
}
/** Listed buildings in good order count as a place of culture. */
export const lively = (w: World, c: City) =>
  c.heirlooms.filter((h) => !h.lost && care(w.buildings.get(h.id) ?? ({ dead: 1 } as Building)) > 0.5).length > 1;

// --- Every day --------------------------------------------------------------------------------------
export function listingDaily(w: World, c: City) {
  let feel = 0;
  for (const h of [...c.heirlooms]) {
    if (h.lost) continue;
    const b = w.buildings.get(h.id);
    if (!b) {
      mourn(w, c, h);
      continue;
    }
    if (b.city !== c.id) {
      // Walls that changed hands with the land keep their plaque.
      c.heirlooms = c.heirlooms.filter((q) => q !== h);
      w.cities[b.city].heirlooms.push(h);
      continue;
    }
    const k = care(b);
    feel += k > 0.5 ? 0.03 : -0.06;
    if (k < 0.1 && c.player && (c.cool[`shame-${b.id}`] ?? 0) <= w.day) {
      c.cool[`shame-${b.id}`] = w.day + 24;
      w.say(c.id, 'city', `${h.name}, bâtiment classé, tombe en morceaux : il faut le restaurer`, { x: b.x, y: b.y });
    }
  }
  c.boost += clamp(feel, -0.3, 0.2);
}
function mourn(w: World, c: City, h: City['heirlooms'][number]) {
  h.lost = Math.max(1, w.day);
  c.boost -= 2;
  for (const a of w.people(c.id)) {
    const home = w.buildings.get(a.home),
      near = !!home && Math.hypot(home.x - h.x, home.y - h.y) <= CHARM;
    if (near || a.op[3] > 25) remember(w, a, `${h.name} n’est plus là`, near ? -16 : -9);
  }
  w.say(c.id, 'city', `${c.name} pleure ${h.name}, bâtiment classé, détruit`, { x: h.x, y: h.y, big: true });
  // A town remembers a few of its losses, not all of them.
  const gone = c.heirlooms.filter((q) => q.lost);
  if (gone.length > 5) c.heirlooms = c.heirlooms.filter((q) => q !== gone[0]);
}
/** What an association would fight for today, if anything. */
export function candidate(w: World, c: City, least = 40): Building | null {
  if (c.pop < LIST_FROM || standing(c).length >= listRoom(c.pop)) return null;
  let best: Building | null = null,
    top = least - 1;
  for (const b of w.buildings.values()) {
    if (b.city !== c.id || b.listed || b.dead || b.ready > w.tick || (!great(b) && age(w, b) < 2)) continue;
    const m = merit(w, b);
    // Every town has a hall: only an old one deserves a plaque before the houses around it.
    if (b.type === 'hall' && m < 60) continue;
    if (m > top && !((c.cool[`list-${b.id}`] ?? 0) > w.day)) {
      top = m;
      best = b;
    }
  }
  return best;
}
/** How a mayor who is not human looks after old stones: by conviction, by culture, and never on an empty purse. */
export function conserve(w: World, c: City, reserve: number) {
  if (c.player) return;
  const r = w.rng;
  for (const h of standing(c)) {
    const b = w.buildings.get(h.id);
    if (!b || b.site || b.ready > w.tick || (b.wear < SHABBY + 5 && !b.dead && b.hp > 60)) continue;
    if (c.money > 1500 && r.chance(0.3) && apply(w, c, { k: 'improve', id: b.id, do: 'repair' }).ok) return;
  }
  const love = c.persona.tradition / 140 + (cultureOf(c.folk).lean.tradition ?? 0) / 90;
  if (love < -0.25 && c.money < 0 && standing(c).length && r.chance(0.01)) {
    apply(w, c, { k: 'list', id: r.pick(standing(c)).id, on: false });
    return;
  }
  if (!r.chance(0.08) || standing(c).length >= Math.ceil(listRoom(c.pop) * clamp(0.4 + love, 0.1, 1))) return;
  const b = candidate(w, c, 40 - love * 14);
  if (b && c.money > studyCost(b) * 1.6 + reserve * 0.3) apply(w, c, { k: 'list', id: b.id, on: true });
}

// --- For the client -----------------------------------------------------------------------------------
export function listingDTO(w: World, b: Building): ListingDTO | null {
  const c = w.cities[b.city];
  if (!c || b.keep) return null;
  return {
    since: b.listed,
    name: c.heirlooms.find((h) => h.id === b.id && !h.lost)?.name ?? '',
    merit: merit(w, b),
    cost: studyCost(b),
    grant: grantOf(b),
    issue: b.listed ? '' : listIssue(w, c, b),
  };
}
