/**
 * Holding a building: a squad goes in, piles up sandbags and fires from the windows. The walls take most of what is meant
 * for it, and end up falling on it. Fire, engineers, guns, an assault or a long siege are the ways to get it out.
 */
import {
  BAGS,
  type BType,
  BUILDINGS,
  bastionOf,
  coverIn,
  cx,
  cy,
  FOOT,
  INDEMNITY,
  idx,
  inMap,
  UNITS,
} from '@mandat/shared';
import {
  atWar,
  campaign,
  cell,
  d2,
  enemyOf,
  engage,
  fullHp,
  gap,
  hall,
  isLand,
  mid,
  occupy,
  prey,
  side,
  unitsOf,
  wound,
} from './battle.ts';
import { apply } from './commands.ts';
import { go } from './mind.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import { shift } from './views.ts';
import type { Agent, Building, City, Unit, War, World } from './world.ts';

export const isFoot = (u: Unit) => FOOT.includes(u.k);
/** How well each squad fights from room to room. */
const GRIP: Partial<Record<Unit['k'], number>> = { inf: 1, eng: 0.85, rocket: 0.4 };
const CLOSE = {
    /** Strength lost to a blow, and ticks between two of them. */
    blow: 5,
    pace: 3,
    /** Whoever holds the stairs hits harder. */
    stairs: 1.45,
    /** Share of strength under which the defenders jump out of a window. */
    quit: 0.25,
  },
  /** Hours without a way out before a garrison runs out of everything, and before it gives up. */
  DRY = 30,
  YIELD = 54;

/** Troops in a building, whoever they fight for. */
export function* within(w: World, id: number) {
  if (id) for (const u of w.units.values()) if (u.fort === id) yield u;
}
/** Town whose soldiers hold a building, -1 for nobody. */
export function heldBy(w: World, id: number): number {
  for (const u of within(w, id)) return u.city;
  return -1;
}
/** Squads that can still go in. */
export function roomLeft(w: World, b: Building) {
  let n = b.dead || b.ready > w.tick ? 0 : bastionOf(b).rooms;
  for (const _ of within(w, b.id)) n--;
  return n;
}
/** Damage that reaches a squad in its building: the more the walls have suffered, the less they stop. */
export function wallsOf(w: World, u: Unit): number {
  const b = w.buildings.get(u.fort);
  if (!b) return 1;
  const k = coverIn(bastionOf(b).stuff, u.dug);
  return k + (1 - k) * 0.45 * (1 - b.hp / 100);
}
/** Why a squad cannot go into this building, or ''. */
export function closed(w: World, c: City, b: Building): string {
  const k = atWar(w, c.id),
    foe = k ? enemyOf(k, c.id) : -1;
  if (!bastionOf(b).rooms) return 'Ce bâtiment ne peut pas être tenu';
  if (b.dead) return 'Ce bâtiment menace ruine';
  if (b.ready > w.tick) return 'Ce bâtiment est encore en chantier';
  if (b.fire) return 'Ce bâtiment brûle';
  if (b.city !== c.id && b.city !== foe) return 'Ce bâtiment n’est ni à vous, ni à l’ennemi';
  if (b.city === foe && b.type === 'hall') return 'La mairie ne se prend que par le siège : tenez les maisons autour';
  if (!k && BUILDINGS[b.type].cat === 'zone')
    return 'En temps de paix, seuls les bâtiments publics s’ouvrent aux soldats';
  return '';
}
/** Buildings around a point that can take somebody in, closest first. */
export function nooks(w: World, x: number, y: number, r: number, ok: (b: Building) => boolean): Building[] {
  const seen = new Set<number>(),
    l: [number, Building][] = [];
  for (let b = -Math.ceil(r); b <= r; b++)
    for (let a = -Math.ceil(r); a <= r; a++) {
      if (!inMap(Math.floor(x) + a, Math.floor(y) + b)) continue;
      const id = w.at[idx(Math.floor(x) + a, Math.floor(y) + b)];
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const q = w.buildings.get(id);
      if (!q || !bastionOf(q).rooms || !ok(q)) continue;
      const d = d2(mid(q), { x, y });
      if (d <= r) l.push([d, q]);
    }
  return l.sort((p, q) => p[0] - q[0] || p[1].id - q[1].id).map((q) => q[1]);
}
/** Where one stands when coming out: the street, or the first free ground around. */
function doorstep(w: World, b: Building): { x: number; y: number } {
  if (b.road >= 0) return { x: cx(b.road) + 0.5, y: cy(b.road) + 0.5 };
  for (let r = 1; r < 5; r++)
    for (let y = -r; y < b.n + r; y++)
      for (let x = -r; x < b.n + r; x++) {
        if (!inMap(b.x + x, b.y + y)) continue;
        const i = idx(b.x + x, b.y + y);
        if (!w.at[i] && !w.isWater(i) && !w.wall[i]) return { x: b.x + x + 0.5, y: b.y + y + 0.5 };
      }
  return mid(b);
}
/** A squad comes out. */
export function stepOut(w: World, u: Unit) {
  const b = w.buildings.get(u.fort);
  u.fort = u.dug = u.cut = 0;
  if (!b) return;
  const p = doorstep(w, b);
  u.x = p.x + ((u.id * 37) % 60) / 100 - 0.3;
  u.y = p.y + ((u.id * 53) % 60) / 100 - 0.3;
}
/** Somewhere to stay while soldiers are at home: a shelter, or any public roof. */
export function haven(w: World, a: Agent): Building | null {
  const from = w.buildings.get(a.home);
  for (const t of ['bunker', 'temple', 'school', 'culture', 'hall'] as BType[]) {
    let best: Building | null = null,
      bd = 1e9;
    for (const b of w.of(a.city, t)) {
      const d = from ? d2(b, from) : 0;
      if (b.on && !b.fire && d < bd && heldBy(w, b.id) < 0) {
        bd = d;
        best = b;
      }
    }
    if (best) return best;
  }
  return null;
}
/** The door opens on soldiers: whoever is inside picks up a coat and leaves. */
function clearOut(w: World, b: Building, by: City) {
  const c = w.cities[b.city],
    ours = by === c,
    to = new Set([...b.res, ...b.work]);
  let paid = 0;
  for (const id of to) {
    const a = w.agents.get(id);
    if (!a) continue;
    const lives = a.home === b.id;
    if (ours) {
      // Soldiers in one's kitchen, even friendly ones, are remembered; the town pays for it.
      if (lives) {
        remember(w, a, 'L’armée a pris position chez nous', -8);
        a.trust = clamp(a.trust - 2);
        if (c.money > paid + INDEMNITY) {
          a.money += INDEMNITY;
          paid += INDEMNITY;
        }
      }
    } else {
      remember(
        w,
        a,
        lives ? 'Chassé·e de chez soi par des soldats' : 'Des soldats ont pris le lieu de travail',
        lives ? -26 : -12,
      );
      shift(a, 1, lives ? 5 : 2);
    }
    if (a.at !== b.id || a.jail) continue;
    w.trips.delete(a.id);
    go(w, a, 'shelter', haven(w, a), w.rng.range(2, 5));
  }
  c.money -= paid;
}
/** Through the door. The place must be free of enemies. */
function moveIn(w: World, u: Unit, b: Building) {
  const first = heldBy(w, b.id) < 0;
  u.fort = b.id;
  u.dug = u.cut = 0;
  const m = mid(b);
  u.x = m.x + ((u.id * 37) % 30) / 100 - 0.15;
  u.y = m.y + ((u.id * 53) % 30) / 100 - 0.15;
  if (!first) return;
  if (atWar(w, u.city)) clearOut(w, b, w.cities[u.city]);
  if (b.city !== u.city)
    w.say(b.city, 'war', `Des soldats de ${w.cities[u.city].name} tiennent ${placeName(b)}`, { x: b.x, y: b.y });
}
export const placeName = (b: Building) =>
  b.type === 'res'
    ? b.lv > 1
      ? 'un immeuble'
      : 'une maison'
    : b.type === 'com'
      ? 'un commerce'
      : b.type === 'off'
        ? 'des bureaux'
        : b.type === 'ind'
          ? 'un atelier'
          : `un bâtiment (${BUILDINGS[b.type].name.toLowerCase()})`;
/** Close enough to the door. */
const DOOR = 1.15;
/** A squad on its way in. True while it still has something to do about it, false once inside or when it must give up. */
export function goIn(w: World, u: Unit, walk: (b: Building) => void): boolean {
  const o = u.ord!,
    b = w.buildings.get(o.target),
    c = w.cities[u.city];
  if (!b || closed(w, c, b)) return false;
  if (gap(u, b) > DOOR) {
    walk(b);
    return true;
  }
  const inside = heldBy(w, b.id);
  if (inside >= 0 && inside !== u.city) {
    storm(w, u, b);
    return true;
  }
  if (roomLeft(w, b) > 0) {
    moveIn(w, u, b);
    return true;
  }
  // Full: the house next door will do.
  const next = nooks(
    w,
    u.x,
    u.y,
    4,
    (q) => !closed(w, c, q) && q !== b && roomLeft(w, q) > 0 && !foes(w, q, u.city),
  )[0];
  if (!next) return false;
  o.target = next.id;
  return true;
}
const foes = (w: World, b: Building, me: number) => {
  const h = heldBy(w, b.id);
  return h >= 0 && h !== me;
};
const pick = (w: World, l: Unit[]) => (l.length ? w.rng.pick(l) : null);
const blow = (w: World, u: Unit) => CLOSE.blow * (GRIP[u.k] ?? 0.4) * (u.sup > 0.6 ? 0.7 : 1) * w.rng.range(0.6, 1.4);
/** Those who fight at the door to get in. */
const stormers = (w: World, b: Building, foe: number) => {
  const l: Unit[] = [];
  for (const u of w.units.values())
    if (u.city === foe && u.ord?.k === 'enter' && u.ord.target === b.id && !u.fort && gap(u, b) <= DOOR) l.push(u);
  return l;
};
/** Room by room, with grenades. Walls no longer protect anybody. */
function storm(w: World, u: Unit, b: Building) {
  u.mode = 'combat';
  if (w.beat % CLOSE.pace !== u.id % CLOSE.pace) return;
  const e = pick(w, [...within(w, b.id)]);
  if (!e) return;
  w.fx.push({ k: 'shot', x: u.x, y: u.y, X: e.x, Y: e.y, u: u.k });
  // Behind sandbags, one still holds a little better.
  if (wound(w, e, blow(w, u) * (1 - 0.15 * e.dug))) return;
  if (e.hp < fullHp(e) * CLOSE.quit) flee(w, e);
}
/** Out by the back, without the wish to return. */
function flee(w: World, u: Unit) {
  stepOut(w, u);
  u.sup = 1;
  u.ord = null;
}
/** One tick of a squad that holds a building. */
export function garrison(w: World, u: Unit, k: War | undefined) {
  const b = w.buildings.get(u.fort),
    foe = k ? enemyOf(k, u.city) : -1;
  if (!b || (b.city !== u.city && b.city !== foe)) {
    stepOut(w, u);
    if (u.ord?.k === 'enter') u.ord = null;
    return;
  }
  // Smoke first, flames next: nobody holds a burning house for long.
  if (b.fire) {
    if (w.beat % 6 === u.id % 6 && wound(w, u, fullHp(u) * 0.05 * Math.min(4, b.fire))) return;
    if (b.fire > 1) {
      flee(w, u);
      return;
    }
  }
  u.mode = k ? 'combat' : 'route';
  if (u.dug < 1) u.dug = Math.min(1, Math.round((u.dug + (u.k === 'eng' ? 2 : 1) / BAGS.ticks) * 1000) / 1000);
  if (!k) return;
  if (w.beat % 6 === u.id % 6 && besieged(w, u, b, k)) return;
  const d = UNITS[u.k];
  if (w.beat % CLOSE.pace === u.id % CLOSE.pace) {
    const s = pick(w, stormers(w, b, foe));
    if (s) {
      w.fx.push({ k: 'shot', x: u.x, y: u.y, X: s.x, Y: s.y, u: u.k });
      wound(w, s, blow(w, u) * CLOSE.stairs);
    }
  }
  if (!u.cd) {
    const t = prey(w, u, foe, d.range + bastionOf(b).reach, d.vs, true);
    if (t) engage(w, u, t);
  }
  if (u.city !== b.city) occupy(w, u, k);
}
/** Enemies all around and nobody to break through: cartridges run out, then hope. True when the squad is gone. */
function besieged(w: World, u: Unit, b: Building, k: War): boolean {
  let them = 0,
    us = 0;
  for (const o of w.units.values()) {
    if (!isLand(o)) continue;
    const d = d2(o, u);
    if (o.city === u.city) {
      if (!o.fort && o.k !== 'art' && d < 8) us++;
    } else if (d < 5) them++;
  }
  u.cut = them > 2 && them > us * 2 ? u.cut + 1 : Math.max(0, u.cut - 3);
  if (u.cut <= DRY) return false;
  if (u.cut === DRY + 1)
    w.say(u.city, 'war', `Une garnison de ${w.cities[u.city].name} est encerclée et manque de tout`, {
      x: b.x,
      y: b.y,
    });
  if (u.cut < YIELD || u.hp > fullHp(u) * 0.65) {
    u.hp = Math.max(1, u.hp - fullHp(u) * 0.015);
    return false;
  }
  // They come out with their hands up: lost for the army, not for their families.
  w.units.delete(u.id);
  k.losses[side(k, u.city)]++;
  w.say(u.city, 'war', `Encerclée, une garnison de ${w.cities[u.city].name} se rend`, { x: b.x, y: b.y });
  return true;
}
/** Shots at a garrison also break its building. `v`: damage as against anybody, before the walls. */
export const batters = (u: Unit) => (UNITS[u.k].vs.wall ?? 1) * UNITS[u.k].dmg * 0.42;
/** The building comes down on whoever held it. */
export function buried(w: World, b: Building) {
  for (const u of [...within(w, b.id)]) {
    const p = doorstep(w, b);
    u.fort = u.dug = u.cut = 0;
    if (u.ord?.k === 'enter') u.ord = null;
    u.x = p.x + ((u.id * 37) % 60) / 100 - 0.3;
    u.y = p.y + ((u.id * 53) % 60) / 100 - 0.3;
    wound(w, u, fullHp(u) * w.rng.range(0.45, 1.25));
  }
}
/** Peace: everybody gives the houses back. */
export function vacate(w: World, c: number) {
  for (const u of unitsOf(w, c)) if (u.fort) stepOut(w, u);
}

// --- Headquarters --------------------------------------------------------------------------------------------------
/** How far from the town hall houses are worth holding: those inside count when the enemy tries to surround it. */
const RING = 6,
  /** Same thing for the attacker, who counts less far. */
  NEAR = 4.4;
/**
 * What the general does with houses, every time it looks at the map: hold those around its own town hall when the enemy
 * comes, those around the enemy's during a siege, give up those about to fall, and take back what the enemy holds.
 * Everything goes through the same orders as a player's.
 */
export function quarters(w: World, k: War, c: City) {
  const foe = enemyOf(k, c.id),
    H = hall(w, c.id),
    F = hall(w, foe),
    all = unitsOf(w, c.id),
    them = unitsOf(w, foe).filter((u) => isLand(u) && u.k !== 'eng'),
    send = (l: Unit[], b: Building) => {
      if (!l.length) return;
      apply(w, c, { k: 'order', ids: l.map((u) => u.id), v: 'enter', target: b.id });
      for (const u of l) if (u.ord?.k === 'enter') u.ord.hq = true;
    };
  if (!H || !F) return;
  const hh = mid(H),
    ff = mid(F),
    plan = c.general.plan.k,
    intruders = them.filter((e) => w.owner[cell(e)] === c.id + 1 || d2(e, hh) < 22),
    away = plan === 'home' || plan === 'mass';
  // Those whose house is about to fall, or who have nothing left to do there.
  for (const u of all) {
    if (!u.ord?.hq) continue;
    const b = w.buildings.get(u.fort || u.ord.target),
      mine = b?.city === c.id;
    if (
      !b ||
      (u.fort && (b.hp < 28 || u.hp < fullHp(u) * 0.28)) ||
      (mine ? !intruders.length : away) ||
      (mine && !intruders.some((e) => d2(e, mid(b)) < 26))
    ) {
      if (u.fort) apply(w, c, { k: 'order', ids: [u.id], v: 'leave' });
      u.ord = null;
    }
  }
  const foot = all.filter((u) => isFoot(u) && !u.ord && !u.fort && u.hp > fullHp(u) * 0.45);
  if (!foot.length) return;
  if (retake(w, c, foe, foot, all, send)) return;
  // Guns bring houses down: against many of them, only a few squads go in, one per house.
  const guns = them.filter((u) => u.k === 'art').length / Math.max(1, them.length),
    fits = (b: Building) =>
      b.hp > 45 &&
      !closed(w, c, b) &&
      roomLeft(w, b) > 0 &&
      !foes(w, b, c.id) &&
      (!c.player || BUILDINGS[b.type].cat !== 'zone'),
    fill = (at: { x: number; y: number }, r: number, near: Unit[], share: number, ok: (b: Building) => boolean) => {
      const inside = all.filter((u) => u.ord?.hq && d2(u, at) < r + 4).length;
      let left = Math.floor((near.length + inside) * share) - inside;
      if (left <= 0) return;
      const x = intruders.length ? intruders.reduce((s, e) => s + e.x, 0) / intruders.length : at.x,
        y = intruders.length ? intruders.reduce((s, e) => s + e.y, 0) / intruders.length : at.y,
        worth = (b: Building) => {
          const q = bastionOf(b);
          return (
            q.rooms * (guns > 0.25 ? 0.1 : 0.4) +
            q.reach * 2 -
            coverIn(q.stuff, 1) * 5 +
            b.hp / 60 -
            // On the side they come from, and not too far from what is defended.
            d2(mid(b), { x, y }) * 0.12 -
            Math.max(0, d2(mid(b), at) - 3) * 0.5
          );
        };
      const spots = nooks(w, at.x, at.y, r, (b) => ok(b) && fits(b)).sort((p, q) => worth(q) - worth(p) || p.id - q.id);
      for (const b of spots) {
        if (left <= 0 || !near.length) return;
        const m = mid(b),
          n = Math.min(left, guns > 0.25 ? 1 : roomLeft(w, b));
        near.sort((p, q) => d2(p, m) - d2(q, m) || p.id - q.id);
        send(near.splice(0, n), b);
        left -= n;
      }
    };
  if (intruders.length)
    fill(
      hh,
      RING,
      foot.filter((u) => u.k !== 'eng' && d2(u, hh) < 14),
      guns > 0.25 ? 0.2 : 0.4,
      (b) => b.city === c.id,
    );
  if (!away && campaign(w, k) >= 1)
    fill(
      ff,
      NEAR,
      foot.filter((u) => u.k !== 'eng' && !u.ord && d2(u, ff) < 8),
      0.4,
      (b) => b.city === foe && b !== F,
    );
}
/** Assault on a house held by the enemy, when there are enough of us. Guns and tanks open it first if there are any. */
function retake(w: World, c: City, foe: number, foot: Unit[], all: Unit[], send: (l: Unit[], b: Building) => void) {
  const held = new Map<number, number>();
  for (const e of w.units.values())
    if (e.fort && e.city === foe)
      held.set(e.fort, (held.get(e.fort) ?? 0) + e.hp * (GRIP[e.k] ?? 0.4) * (1.4 + 0.2 * e.dug));
  for (const [id, hard] of held) {
    const b = w.buildings.get(id)!,
      m = mid(b);
    if (closed(w, c, b)) continue;
    const near = foot
      .filter((u) => u.k !== 'rocket' && d2(u, m) < 7 && u.sup < 0.6)
      .sort((p, q) => d2(p, m) - d2(q, m) || p.id - q.id);
    if (!near.length) continue;
    const guns = all.some((u) => d2(u, m) < 9 && (u.k === 'art' || u.k === 'tank' || u.k === 'heavy'));
    if (guns && b.hp > 60) continue;
    const l: Unit[] = [];
    let force = 0;
    for (const u of near) {
      if (force >= hard * 1.35 || l.length > 6) break;
      l.push(u);
      force += u.hp * (GRIP[u.k] ?? 0.4);
    }
    if (force < hard * 1.35) continue;
    send(l, b);
    return true;
  }
  return false;
}
