/** Wars between cities: units in the field, bombing, sieges, occupation, peace. */

import {
  BASE_CAP,
  BASES,
  type Base,
  type BType,
  BUILDINGS,
  cx,
  cy,
  type Goal,
  mindOf,
  type Order,
  QUEUE,
  ROUNDS,
  regimeAt,
  TECHS,
  UNITS,
  type UnitKind,
} from '@mandat/shared';
import { absorb, fall, scarred, tide } from './ages.ts';
import { despair } from './atom.ts';
import {
  atWar,
  campaign,
  cell,
  d2,
  dusk,
  enemyOf,
  flies,
  hall,
  hostile,
  isLand,
  isSea,
  mid,
  post,
  side,
  stirring,
  unitsOf,
  warTick,
} from './battle.ts';
import { release, ruleOver, subdue } from './bonds.ts';
import { fame, learn, lockOf, mayorOf, talent, unitLock } from './crafts.ts';
import { openCrisis, rel } from './crises.ts';
import { closed, heldBy, isFoot, nooks, roomLeft, stepOut, vacate } from './garrison.ts';
import { belligerence, feudOf, grudge, tale } from './heritage.ts';
import { has, lever } from './levers.ts';
import { patch } from './matter.ts';
import { remember } from './people.ts';
import { victory } from './plunder.ts';
import { impeach } from './politics.ts';
import { knows } from './progress.ts';
import { clamp } from './rng.ts';
import { debrief, fortified, muster } from './tactics.ts';
import { signed } from './treaties.ts';
import type { Building, City, Unit, War, World } from './world.ts';

export { atWar, boom, hurt, unitsOf, warTick } from './battle.ts';
export const might = (w: World, c: number) =>
  unitsOf(w, c).reduce((s, u) => s + (UNITS[u.k].cost / 1000) * (0.4 + (0.6 * u.hp) / UNITS[u.k].hp), 0) +
  fortified(w, c);
// --- Recruitment ---
/** Units housed or under construction, and room for them, per kind of base. */
export function slots(w: World, c: City): Record<Base, [number, number]> {
  const n = Object.fromEntries(BASES.map((b) => [b, 0])) as Record<Base, number>,
    more = regimeAt(c.rule).slots * lever(c, 'slots');
  for (const u of unitsOf(w, c.id)) if (w.buildings.get(u.base)?.type !== 'hall') n[UNITS[u.k].base]++;
  for (const q of c.queue) n[UNITS[q.k].base]++;
  return Object.fromEntries(
    BASES.map((b) => [b, [n[b], Math.round(w.of(c.id, b).filter((x) => x.on).length * BASE_CAP[b] * more)]]),
  ) as Record<Base, [number, number]>;
}
/** Weapons one unit takes from the city's own arsenal, when there are enough. */
export const armsFor = (k: UnitKind) => Math.ceil(UNITS[k].cost / 900);
export const unitCost = (w: World, c: City, k: UnitKind) =>
  Math.round(
    UNITS[k].cost *
      (c.stock.weapons >= armsFor(k) ? 0.68 : 1) *
      (talent(w, c, 'quarter') ? 0.88 : 1) *
      regimeAt(c.rule).army *
      lever(c, 'units') *
      (c.policies.includes('conscription') && UNITS[k].skin === 'foot' ? 0.67 : 1) *
      (flies({ k } as Unit) && knows(c, 'drones') ? 0.7 : 1),
  );
/** Pays for a unit and puts it on a production line. Returns what stands in the way, or ''. */
export function recruit(w: World, c: City, k: UnitKind): string {
  const d = UNITS[k],
    [n, max] = slots(w, c)[d.base],
    cost = unitCost(w, c, k);
  if (d.tech && !knows(c, d.tech)) return `Recherche nécessaire : ${TECHS[d.tech].name}`;
  const lock = unitLock(w, c, k);
  if (lock) return lock;
  if (n >= max)
    return max
      ? 'Bases pleines : construisez-en une autre'
      : `Il faut d’abord : ${BUILDINGS[d.base].name.toLowerCase()} en service`;
  const lines = w.of(c.id, d.base).filter((b) => b.on),
    load = (b: Building) => c.queue.reduce((s, q) => s + (q.base === b.id ? 1 : 0), 0),
    b = lines.sort((x, y) => load(x) - load(y) || x.id - y.id)[0];
  if (load(b) >= QUEUE) return 'La chaîne est pleine : attendez une livraison';
  if (d.base === 'navy' && !post(w, b, 0, k)) return 'Aucun accès à l’eau';
  if (c.money < cost) return `Il manque ${Math.round(cost - c.money).toLocaleString('fr-FR')} €`;
  c.money -= cost;
  if (c.stock.weapons >= armsFor(k)) c.stock.weapons -= armsFor(k);
  c.queue.push({ id: w.id(), k, base: b.id, left: d.hours, cost });
  return '';
}
/** Takes a unit off the line. What is not built yet is refunded. */
export function unqueue(c: City, id: number): boolean {
  const q = c.queue.find((x) => x.id === id);
  if (!q) return false;
  c.queue = c.queue.filter((x) => x !== q);
  c.money += Math.round((q.cost * q.left) / UNITS[q.k].hours);
  return true;
}
/** Production lines, every hour: each base builds the first unit of its own list. */
export function produce(w: World) {
  for (const c of w.cities) {
    if (!c.queue.length) continue;
    const speed =
        regimeAt(c.rule).drill * lever(c, 'drill') * (atWar(w, c.id) ? 1.6 : 1) * (talent(w, c, 'drill') ? 1.25 : 1),
      busy = new Set<number>();
    for (const q of [...c.queue]) {
      const b = w.buildings.get(q.base);
      // The factory was bombed: the order moves to another one, or is refunded.
      if (!b || b.city !== c.id || b.dead) {
        const o = w.of(c.id, UNITS[q.k].base)[0];
        if (o) q.base = o.id;
        else unqueue(c, q.id);
        continue;
      }
      if (busy.has(b.id) || !b.on) continue;
      busy.add(b.id);
      q.left -= speed;
      if (q.left > 0) continue;
      c.queue = c.queue.filter((x) => x !== q);
      enlist(w, c, q.k, b);
    }
  }
}
/** A unit reports for duty in front of its base. */
export function enlist(w: World, c: City, k: UnitKind, b: Building, share = 1): Unit | null {
  let n = 0;
  for (const u of w.units.values()) if (u.base === b.id) n++;
  const p = post(w, b, n, k);
  if (!p) return null;
  const u: Unit = {
    id: w.id(),
    k,
    city: c.id,
    x: p.x,
    y: p.y,
    h: 0,
    hp: UNITS[k].hp * share,
    base: b.id,
    cd: 0,
    tx: p.x,
    ty: p.y,
    mode: 'base',
    xp: talent(w, c, 'elite') ? 30 : 0,
    sup: 0,
    fort: 0,
    dug: 0,
    cut: 0,
    ord: null,
  };
  w.units.set(u.id, u);
  return u;
}
/** Place of the n-th unit in a formation: a tight spiral, never two on the same spot. */
export const spot = (n: number) => {
  // Golden angle by quarter turns of a unit square: no trigonometry, so the same result on every machine.
  const r = Math.sqrt(n) * 0.62,
    t = (n * 0.381966) % 1,
    q = Math.floor(t * 4),
    f = t * 4 - q,
    [a, b] = [1 - f, f],
    L = Math.hypot(a, b),
    [x, y] = [
      [a, b],
      [-b, a],
      [-a, -b],
      [b, -a],
    ][q];
  return { dx: Math.round(((x * r) / L) * 100) / 100, dy: Math.round(((y * r) / L) * 100) / 100 };
};
/** Orders of the mayor to chosen units. */
export function order(
  w: World,
  c: City,
  o: { ids: number[]; v: Order; x?: number; y?: number; foe?: number; target?: number },
): string {
  const war = atWar(w, c.id),
    foe = war ? enemyOf(war, c.id) : -1,
    l = [...new Set(o.ids)].map((i) => w.units.get(i)).filter((u): u is Unit => !!u && u.city === c.id);
  if (!l.length) return 'Aucune unité à vous dans ce groupe';
  if (o.v === 'free') {
    for (const u of l) {
      // Headquarters inherits the houses they hold; in peace, everybody goes home.
      if (u.fort && war && u.ord) u.ord.hq = true;
      else {
        if (u.fort) stepOut(w, u);
        u.ord = null;
      }
    }
    return '';
  }
  if (o.v === 'leave') {
    if (!l.some((u) => u.fort)) return 'Ces unités ne tiennent aucun bâtiment';
    for (const u of l)
      if (u.fort) {
        stepOut(w, u);
        u.ord = { ...stay(u), k: 'hold', dx: 0, dy: 0, foe: 0, target: 0 };
      }
    return '';
  }
  if (o.v === 'enter') return shelterIn(w, c, l, o.target ?? 0);
  if (o.v === 'hold') {
    for (const u of l) if (u.k !== 'air' && !u.fort) u.ord = { ...stay(u), k: 'hold', dx: 0, dy: 0, foe: 0, target: 0 };
    return '';
  }
  const prey = o.foe ? w.units.get(o.foe) : undefined,
    b = o.target ? w.buildings.get(o.target) : undefined;
  if ((prey && prey.city !== foe) || (b && !hostile(w, b, c.id, foe))) return 'Cette cible n’est pas ennemie';
  if ((o.foe && !prey) || (o.target && !b)) return 'La cible n’existe plus';
  const at = prey ?? (b ? mid(b) : o.x !== undefined && o.y !== undefined ? { x: o.x, y: o.y } : null);
  if (!at) return 'Désignez un endroit';
  const i = cell(at),
    land = w.owner[i] - 1;
  if (land >= 0 && land !== c.id && land !== foe && !c.allies.includes(land))
    return `Ce territoire appartient à ${w.cities[land].name} : il faudrait lui déclarer la guerre`;
  let n = 0;
  for (const u of l.sort((x, y) => UNITS[y.k].hp - UNITS[x.k].hp)) {
    if (isSea(u) !== w.isWater(i) && !flies(u) && !prey && !b) continue;
    if (u.k === 'air' && o.v !== 'attack') continue;
    if (prey && UNITS[u.k].vs[UNITS[prey.k].skin] === 0) continue;
    if (u.fort) stepOut(w, u);
    const s = stay(u);
    u.ord = {
      k: o.v,
      x: cx(i),
      y: cy(i),
      fx: s.x,
      fy: s.y,
      ...spot(n++),
      foe: prey?.id ?? 0,
      target: b?.id ?? 0,
    };
  }
  return n ? '' : 'Ces unités ne peuvent pas aller là';
}
/** Somebody else's soldiers are in there. */
const lost = (w: World, b: Building, me: number) => {
  const h = heldBy(w, b.id);
  return h >= 0 && h !== me;
};
/** Sends troops on foot into a building, and those it cannot take into the ones around it. */
function shelterIn(w: World, c: City, l: Unit[], id: number): string {
  const b = w.buildings.get(id);
  if (!b) return 'Désignez un bâtiment';
  const why = closed(w, c, b);
  if (why) return why;
  const foot = l.filter((u) => isFoot(u) && u.fort !== b.id);
  if (!foot.length)
    return l.some((u) => u.fort) ? 'Ils y sont déjà' : 'Seules les troupes à pied entrent dans un bâtiment';
  // An assault takes everybody it can get; a house to hold only takes as many as it has room for.
  const taken = lost(w, b, c.id),
    due = new Map<number, number>();
  for (const u of w.units.values())
    if (u.city === c.id && !u.fort && u.ord?.k === 'enter' && !l.includes(u))
      due.set(u.ord.target, (due.get(u.ord.target) ?? 0) + 1);
  const spots = taken
    ? [b]
    : [
        b,
        ...nooks(
          w,
          mid(b).x,
          mid(b).y,
          5,
          (q) =>
            q !== b &&
            !closed(w, c, q) &&
            !lost(w, q, c.id) &&
            (q.city !== c.id || BUILDINGS[q.type].cat !== 'zone' || b.type === q.type),
        ),
      ];
  let n = 0,
    at = 0,
    room = taken ? foot.length : Math.max(0, roomLeft(w, b) - (due.get(b.id) ?? 0));
  for (const u of foot) {
    while (room <= 0 && ++at < spots.length) room = roomLeft(w, spots[at]) - (due.get(spots[at].id) ?? 0);
    if (room <= 0) break;
    room--;
    n++;
    if (u.fort) stepOut(w, u);
    const m = mid(spots[at]);
    u.ord = {
      ...stay(u),
      k: 'enter',
      x: Math.floor(m.x),
      y: Math.floor(m.y),
      dx: 0,
      dy: 0,
      foe: 0,
      target: spots[at].id,
    };
  }
  return n ? '' : 'Plus de place dans ce bâtiment ni autour';
}
const stay = (u: Unit) => {
  const i = cell(u);
  return { x: cx(i), y: cy(i), fx: cx(i), fy: cy(i) };
};

/** Militia: volunteer citizens, raised for the length of a war and then returned to civilian life. Defending is easier than attacking. */
export const militia = (c: City, defends: boolean) =>
  Math.min(
    24,
    Math.floor((c.pop / (defends ? 80 : 170)) * (c.policies.includes('conscription') ? 2 : 1) * lever(c, 'militia')),
  );
function levy(w: World, c: City, defends: boolean) {
  const H = hall(w, c.id);
  if (!H) return;
  const n = militia(c, defends);
  for (let i = 0; i < n; i++) {
    const u = enlist(w, c, 'inf', H, 0.8);
    if (!u) return;
    // In a ring around the town hall.
    const a = w.rng.range(0, 6.28);
    u.x = u.tx = H.x + 1 + Math.sin(a) * 2.4;
    u.y = u.ty = H.y + 1 + Math.cos(a) * 2.4;
  }
  if (n) w.say(c.id, 'war', `${n * 5} volontaires prennent les armes à ${c.name}`);
}
// --- Diplomacy ---
export function canDeclare(w: World, c: City, o: City): string {
  if (o && signed(w, c.id, o.id, 'truce')) return 'Un pacte de non-agression vous lie';
  if (!o?.founded || o.id === c.id) return 'Choisissez une autre ville';
  if (atWar(w, c.id) || atWar(w, o.id)) return 'Une guerre est déjà en cours';
  if (c.bond) return `${w.cities[c.bond.lord].name} décide de vos guerres : révoltez-vous d’abord`;
  if (o.bond?.lord === c.id) return `${o.name} vous est déjà soumise`;
  if (o.bond) return `${o.name} est protégée par ${w.cities[o.bond.lord].name} : c’est elle qu’il faut affronter`;
  if (c.allies.includes(o.id)) return 'Rompez d’abord votre alliance';
  if (Math.max(c.truce, o.truce) > w.day) return `Trêve encore ${Math.max(c.truce, o.truce) - w.day} jours`;
  if (o.pop < 60) return 'Cette ville est trop petite pour être une menace';
  if (!unitsOf(w, c.id).length) return 'Vous n’avez pas d’armée';
  if (has(c, 'peace') && !w.divine) return 'Votre charte l’interdit : « Ville de paix »';
  return '';
}
export function declareWar(w: World, a: City, b: City, goal: Goal) {
  w.wars.push({
    id: w.id(),
    a: a.id,
    b: b.id,
    goal,
    start: w.day,
    since: w.beat,
    fatigue: [0, 0],
    land: [0, 0],
    dead: [0, 0],
    losses: [0, 0],
    siege: [0, 0],
    took: [],
    asked: 0,
  });
  rel(w, a, b.id, -60);
  grudge(w, a, b.id, 15, 'war');
  grudge(w, b, a.id, goal === 'free' ? 25 : 45, goal === 'free' ? 'revolt' : 'war');
  tale(w, a, `Guerre contre ${b.name}`);
  tale(w, b, `Guerre contre ${a.name}`);
  const p = w.players.find((q) => q.id === a.player);
  if (p) p.reputation = clamp(p.reputation - 6);
  for (const x of w.people(a.id)) x.trust = clamp(x.trust + (x.op[1] - x.op[2]) * 0.09 - 5); // hawks applaud, others do not
  for (const x of w.people(b.id)) if (w.rng.chance(0.4)) remember(w, x, `${a.name} nous a déclaré la guerre`, -18);
  b.boost += 9;
  muster(w, w.wars[w.wars.length - 1]);
  levy(w, a, false);
  levy(w, b, true); // rally round the flag
  if (!b.player) b.stance = 'guard';
  if (!a.player) a.stance = 'attack';
  for (const id of b.allies) {
    const o = w.cities[id];
    if (o?.founded && o.money > 6000) {
      const v = Math.round(o.money * 0.15);
      o.money -= v;
      b.money += v;
      w.say(o.id, 'war', `${o.name} envoie ${v.toLocaleString('fr-FR')} € d’aide à son alliée ${b.name}`, {
        big: true,
      });
      rel(w, o, a.id, -30);
    }
  }
  w.say(a.id, 'war', `${a.name} déclare la guerre à ${b.name}`, { big: true });
  w.say(b.id, 'war', `${b.name} est attaquée par ${a.name}`, { big: true });
}
export function endWar(w: World, k: War, winner: number, why: string) {
  if (!w.wars.includes(k)) return;
  debrief(w, k, winner, edge(w, k, k.a));
  scarred(w, w.cities[k.a], w.cities[k.b]);
  w.wars = w.wars.filter((q) => q !== k);
  const A = w.cities[k.a],
    B = w.cities[k.b];
  // Occupied land stays with the winner only if that was their war goal; otherwise it is returned.
  for (let i = 0; i < k.took.length; i += 3) {
    const [c, from, to] = k.took.slice(i, i + 3),
      keep = winner === to - 1 && (k.goal === 'land' || winner === k.b);
    if (!keep && w.owner[c] === to) {
      w.owner[c] = from;
      w.touch(c);
    }
  }
  for (const c of [A, B]) {
    c.truce = w.day + 72;
    c.alert = 0;
    c.strikes = [];
    c.stance = 'guard';
    c.crises = c.crises.filter((q) => q.key !== 'peace');
    vacate(w, c.id);
    for (const u of unitsOf(w, c.id)) {
      u.ord = null;
      if (w.buildings.get(u.base)?.type === 'hall') w.units.delete(u.id);
      else if (u.mode !== 'base') u.mode = 'back';
    }
  }
  if (winner < 0) {
    // Nobody won: whoever fought for its freedom keeps half of it.
    if (k.goal === 'free' && A.bond) {
      ruleOver(w, B, A.id, 'share', 0.05);
      ruleOver(w, B, A.id, 'loosen');
    }
    A.boost -= 3;
    B.boost -= 1;
    for (const c of [A, B]) w.say(c.id, 'war', `Cessez-le-feu entre ${A.name} et ${B.name} : ${why}`, { big: true });
    return;
  }
  victory(w, w.cities[winner], w.cities[enemyOf(k, winner)], winner !== k.a);
  fame(w, mayorOf(w, w.cities[winner]), 150);
  learn(w, w.cities[winner], 'arms', 60);
  const W = w.cities[winner],
    L = w.cities[enemyOf(k, winner)],
    pay = Math.max(0, Math.round(L.money * (k.goal === 'tribute' && winner === k.a ? 0.34 : 0.12)));
  L.money -= pay;
  W.money += pay;
  W.boost += 8;
  L.boost -= 12;
  grudge(w, L, W.id, 30, 'defeat');
  tale(w, W, `Victoire sur ${L.name}`);
  rel(w, W, L.id, -20);
  for (const c of [W, L])
    w.say(
      c.id,
      'war',
      `${W.name} l’emporte sur ${L.name} : ${why}${pay ? `, ${pay.toLocaleString('fr-FR')} € de réparations` : ''}`,
      { big: true },
    );
  for (const a of w.people(W.id)) if (w.rng.chance(0.3)) remember(w, a, `Victoire contre ${L.name}`, 16);
  for (const a of w.people(L.id)) if (w.rng.chance(0.5)) remember(w, a, `Défaite contre ${W.name}`, -22);
  // Beating one's own lord is enough to be free, whatever the war was about.
  if (W.bond?.lord === L.id) release(w, W, 'seized');
  if (winner !== k.a) {
    // Whoever attacked and lost is at the mercy of the other; old enemies are not given a third chance.
    const { spoils } = mindOf(W.mind),
      again = (feudOf(W, L.id)?.wars ?? 0) + (feudOf(L, W.id)?.wars ?? 0) > 1;
    if (!W.player && !W.bond && !L.bond && W.pop > L.pop * 0.4 && (again || w.rng.chance(0.4)))
      if (spoils === 'vassal' || spoils === 'colony') subdue(w, W, L, spoils);
      else if (again && spoils !== 'none') subdue(w, W, L, 'vassal');
    if (k.goal === 'free' && L.bond) {
      ruleOver(w, W, L.id, 'tighten');
      L.bond.unrest = 45;
    }
    return;
  }
  if (k.goal === 'regime') impeach(w, L, `la défaite militaire face à ${W.name}`);
  else if (k.goal === 'absorb') absorb(w, W, L);
  else if (k.goal === 'vassal' || k.goal === 'colony') subdue(w, W, L, k.goal);
  else if (k.goal === 'raze') {
    fall(w, L, 'razed', W);
    // Nobody signs anything with those who did this, and their own people are ashamed.
    W.pariah = Math.max(W.pariah, w.day + 168);
    W.boost -= 14;
    for (const o of w.cities) if (o.founded && o !== W) rel(w, W, o.id, -32);
    for (const a of w.people(W.id)) a.trust = clamp(a.trust - 8 + a.op[1] * 0.06);
  }
}
/** Balance of power as seen by a city: positive if the war is going its way. */
export function edge(w: World, k: War, c: number) {
  const s = side(k, c),
    o = enemyOf(k, c);
  return (
    (might(w, c) - might(w, o)) * 1.5 +
    (k.losses[1 - s] - k.losses[s]) * 5 +
    (k.land[s] - k.land[1 - s]) * 0.3 +
    (k.fatigue[1 - s] - k.fatigue[s]) * 0.4
  );
}
export function askPeace(w: World, k: War, from: City): string {
  const o = w.cities[enemyOf(k, from.id)],
    e = edge(w, k, o.id);
  if (o.player) {
    if (k.asked > w.day) return 'Votre dernière offre attend une réponse';
    k.asked = w.day + 1;
    openCrisis(w, o, 'peace');
    return 'Offre transmise au maire adverse';
  }
  if (e < 12 || k.fatigue[side(k, o.id)] > 45) {
    endWar(w, k, -1, 'les deux camps sont épuisés');
    return 'La paix est signée';
  }
  const v = Math.round(Math.max(3000, from.money * 0.2));
  if (from.money >= v) {
    from.money -= v;
    o.money += v;
    endWar(w, k, -1, `${from.name} achète la paix ${v.toLocaleString('fr-FR')} €`);
    return `Paix obtenue contre ${v.toLocaleString('fr-FR')} €`;
  }
  return `${o.name} est en position de force et refuse`;
}

// --- Daily review ---
/** One besieger for so many soldiers left to the besieged, or the ring around the hall does not hold. */
const HOLD = 4;
export function warDaily(w: World) {
  for (const c of w.cities) {
    if (!c.founded) continue;
    const cap = w.of(c.id, 'bunker').filter((b) => b.on).length * BUILDINGS.bunker.cap[0];
    c.shelter = Math.round(100 * Math.min(1, cap / Math.max(1, c.pop)));
    for (let i = 0; i < c.rancor.length; i++) c.rancor[i] = Math.max(0, c.rancor[i] - 0.03); // it takes a generation to forget
    for (const b of w.buildings.values())
      if (b.city === c.id && b.hp < 100 && !b.dead && !b.fire && !atWar(w, c.id)) {
        // Holes are closed one by one, with whatever is at hand.
        if (b.hp < 75) patch(w, b, true);
        b.hp = Math.min(100, b.hp + 4);
        if (b.hp === 100 || w.day % 4 === 0) w.dirtyBuildings.add(b.id);
      }
    const up = unitsOf(w, c.id);
    if (c.money < -3000 && up.length && w.rng.chance(0.25)) {
      w.units.delete(w.rng.pick(up).id);
    }
  }
}
/**
 * One round of battle: a second of the players' at the usual pace. Everything a war is made of is counted in rounds: marches,
 * shots, sieges, weariness. The town plays ROUNDS of them in a tick whatever its speed, so that the same war ends the same
 * way at ×1, at ×16 and in a simulation without a screen.
 */
export function round(w: World) {
  warTick(w);
  if (w.wars.length && dusk(w)) review(w);
}
/** What is left of the rounds of this tick: the server may have played some of them already, one by one. */
export function battle(w: World) {
  round(w);
  if (stirring(w)) while (w.beat % ROUNDS) round(w);
  else w.beat = Math.ceil(w.beat / ROUNDS) * ROUNDS;
}
/** The day of a campaign ends: weariness, sieges, surrender. */
export function review(w: World) {
  for (const k of [...w.wars]) {
    const A = w.cities[k.a],
      B = w.cities[k.b],
      len = Math.round(campaign(w, k));
    for (const [s, c] of [
      [0, A],
      [1, B],
    ] as const) {
      k.fatigue[s] = clamp(k.fatigue[s] + 0.9 + k.dead[s] * 0.05 + (s ? 0 : 0.35));
      c.boost -= 0.25 + k.fatigue[s] * 0.006;
    }
    for (const [s, c, o] of [
      [0, A, B],
      [1, B, A],
    ] as const) {
      const H = hall(w, o.id);
      if (!H) continue;
      const us = unitsOf(w, c.id).filter((u) => isLand(u) && u.k !== 'eng' && d2(u, H) < 5).length,
        theirs = unitsOf(w, o.id).filter(isLand),
        def = theirs.filter((u) => d2(u, H) < 9).length;
      // A handful of volunteers may slip through; they do not hold a town whose army is whole.
      k.siege[s] = us > def && us * HOLD >= theirs.length ? k.siege[s] + 1 : 0;
      if (k.siege[s] === 1) w.say(o.id, 'war', `La mairie de ${o.name} est encerclée`, { big: true, x: H.x, y: H.y });
      if (k.siege[s] >= 4) {
        endWar(w, k, c.id, 'la mairie est tombée');
        break;
      }
    }
    if (!w.wars.includes(k)) continue;
    if (len > 2 && !unitsOf(w, A.id).length) {
      endWar(w, k, B.id, `l’armée de ${A.name} est détruite`);
      continue;
    }
    if (len > 60) {
      endWar(w, k, -1, 'aucun camp ne peut plus avancer');
      continue;
    }
    for (const [c, s] of [
      [A, 0],
      [B, 1],
    ] as const)
      if (
        !c.player &&
        w.wars.includes(k) &&
        len > 6 &&
        w.rng.chance(0.12) &&
        (edge(w, k, c.id) < -14 || k.fatigue[s] > 55)
      )
        askPeace(w, k, c);
  }
}
/** Military policy of an autonomous mayor or deputy: protect first, attack rarely. */
/** What a balanced column looks like, for ten units. Reality is compared with it, and the largest gap is filled first. */
const COLUMN: Partial<Record<UnitKind, number>> = {
  inf: 3,
  tank: 2.4,
  rocket: 1.6,
  art: 1.2,
  aa: 0.8,
  heavy: 1.2,
  heli: 1.1,
  eng: 0.5,
  air: 0.9,
  ship: 0.4,
  sub: 0.3,
};
/** One purchase of the general staff: a wall of guns if threatened, the missing factory, or the missing unit. */
function arm(
  w: World,
  c: City,
  build: (t: BType) => void,
  o: { k: War | undefined; threat: number; rich: number; bold: number },
) {
  const n = (t: BType) => w.of(c.id, t).length + c.projects.filter((q) => q.type === t).length,
    r = w.rng;
  if (!n('barracks')) {
    if (o.rich > BUILDINGS.barracks.cost) build('barracks');
    return;
  }
  const wish: [BType, boolean][] = [
    ['nest', o.threat > 8 && n('nest') < 2 + c.pop / 300],
    ['sam', o.threat > 14 && !n('sam')],
    ['bunker', o.threat > 14 && c.shelter < 45],
    ['arms', c.pop > 300 && !n('arms')],
    ['turret', o.threat > 18 && n('turret') < 1 + c.pop / 350],
    ['radar', n('turret') + n('nest') > 3 && !n('radar')],
    ['airbase', c.pop > 420 && o.bold > 15 && !n('airbase')],
    ['pulse', o.threat > 24 && n('pulse') < 1 && knows(c, 'shield')],
    ['navy', c.pop > 480 && o.bold > 25 && !n('navy') && r.chance(0.2)],
  ];
  // A city under attack buys soldiers first; in peace, whatever is missing gets built one thing at a time.
  if (r.chance(o.k ? 0.15 : 0.5))
    for (const [t, need] of wish)
      if (need && !lockOf(w, c, t) && o.rich > BUILDINGS[t].cost * 1.2) {
        build(t);
        return;
      }
  const have = unitsOf(w, c.id),
    total = Math.max(1, have.length + c.queue.length),
    room = slots(w, c),
    // The other side's fleet and planes decide how much we need against them.
    foe = o.k ? unitsOf(w, enemyOf(o.k, c.id)) : [],
    sky = foe.length ? foe.filter(flies).length / foe.length : 0;
  let best: UnitKind | null = null,
    gap = -1e9;
  for (const k of Object.keys(COLUMN) as UnitKind[]) {
    const d = UNITS[k];
    if (
      room[d.base][0] >= room[d.base][1] ||
      (d.tech && !knows(c, d.tech)) ||
      unitLock(w, c, k) ||
      unitCost(w, c, k) > o.rich + 1500
    )
      continue;
    const got = have.filter((u) => u.k === k).length + c.queue.filter((q) => q.k === k).length,
      g = COLUMN[k]! * (k === 'aa' || k === 'rocket' ? 1 + sky * 3 : 1) - (got / total) * 10 + r.range(0, 1.5);
    if (g > gap) {
      gap = g;
      best = k;
    }
  }
  if (best) recruit(w, c, best);
}
export function military(
  w: World,
  c: City,
  p: { security: number; social: number; honest: number },
  build: (t: BType) => void,
  free: boolean,
) {
  const r = w.rng,
    k = atWar(w, c.id),
    foes = w.cities.filter((o) => o.founded && o.id !== c.id && !c.allies.includes(o.id)),
    me = might(w, c.id),
    threat = Math.max(
      0,
      ...foes.map((o) => might(w, o.id) * (1.25 - (c.relations[o.id] ?? 50) / 100) + c.rancor[o.id] * 0.15),
    );
  if (c.pop < 170) return;
  const want = k ? me + 12 : threat * 0.9 + Math.max(0, p.security) * 0.22 + c.pop / 60,
    // A town arms with what it can spare, not with a fortune it never has.
    rich = c.money - (k ? 1200 : 1800 + c.pop * 2);
  const inc = Object.values(c.income).reduce((a, b) => a + b, 0),
    up = upkeep(w, c);
  // Hard regimes spend more on uniforms than on schools.
  const share = 0.09 + c.rule * 0.0012;
  if (rich > 0 && me < want && (k || up < inc * share)) arm(w, c, build, { k, threat, rich, bold: p.security });
  if (!free) return;
  if (k) {
    despair(w, c, edge(w, k, c.id), p.security);
    // Attacking or not is the general's business from here on.
    return;
  }
  // Alliances between cities that like each other; breakups when tempers rise.
  if (r.chance(0.02) && !c.bond)
    for (const o of foes)
      if (!o.player && (c.relations[o.id] ?? 50) > 72 && c.allies.length < 1 && o.allies.length < 1 && !o.bond) {
        c.allies.push(o.id);
        o.allies.push(c.id);
        w.say(c.id, 'region', `${c.name} et ${o.name} signent une alliance défensive`, { big: true });
        break;
      }
  for (const id of c.allies) if ((c.relations[id] ?? 50) < 40) breakPact(w, c, w.cities[id]);
  const taste = w.opts.wars * tide(w).war * (1 - c.witness * 0.75) * belligerence(c),
    hate = p.security * 0.4 - p.social * 0.25 - p.honest * 0.15;
  if (w.day < 45 || !r.chance(0.05 * taste)) return;
  for (const o of foes)
    if (
      !canDeclare(w, c, o) &&
      // Nobody attacks a city that can answer with fire from the sky, or almost nobody.
      (!o.heads || r.chance(0.08)) &&
      (c.relations[o.id] ?? 50) - c.rancor[o.id] * 0.6 + r.range(0, 12) < 28 + hate * 0.3 + envy(c, o) &&
      me + militia(c, false) * 0.9 > (might(w, o.id) + militia(o, true) * 0.9) * 0.82
    ) {
      if (o.player) {
        openCrisis(w, o, 'ultimatum');
        const q = o.crises.find((x) => x.key === 'ultimatum');
        if (q) q.data = { id: c.id, name: c.name };
      } else declareWar(w, c, o, aim(w, c, o));
      return;
    }
}
/** A town hemmed in by a larger neighbour ends up looking over the fence. */
const envy = (c: City, o: City) => clamp((o.land - c.land) / 40, 0, 12);
/** What an NPC mayor fights for: the harder the regime and the older the grudge, the worse. */
export function aim(w: World, c: City, o: City): Goal {
  const r = w.rng;
  if (c.rule > 72 && c.rancor[o.id] > 75 && r.chance(0.4)) return 'raze';
  if (c.rule > 48 && c.pop > o.pop && r.chance(0.5)) return 'absorb';
  // What a mayor does with a beaten town says who they are. After two wars, nobody signs a mere ceasefire.
  const { spoils } = mindOf(c.mind);
  if ((feudOf(c, o.id)?.wars ?? 0) > 1 && spoils !== 'none') return spoils === 'colony' ? 'colony' : 'vassal';
  if (spoils !== 'none' && c.pop > o.pop * 0.7 && r.chance(0.65)) return spoils;
  return r.pick(['land', 'tribute', 'regime'] as Goal[]);
}
export function breakPact(w: World, c: City, o: City) {
  c.allies = c.allies.filter((x) => x !== o.id);
  o.allies = o.allies.filter((x) => x !== c.id);
  w.say(c.id, 'region', `L’alliance entre ${c.name} et ${o.name} est rompue`, { big: true });
}
export const upkeep = (w: World, c: City) =>
  unitsOf(w, c.id).reduce((s, u) => s + UNITS[u.k].upkeep * (atWar(w, c.id) ? 1.4 : 1), 0);
