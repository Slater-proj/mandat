/**
 * Marvels taken after a victory. One operation: engineers number the stones and take them down, a convoy carries the
 * crates, and the winner puts everything up again on a plot of its own. There is never more than one of each marvel: from
 * the scaffolding to the last stone, the line kept in `w.loot` stands for it, and whoever has the crates has the marvel.
 */
import {
  backPrice,
  haulPrice,
  isMarvel,
  type Loot,
  type MarvelId,
  marvelOf,
  mindOf,
  type PlunderDTO,
  pleaPrice,
  raiseHours,
  roadHours,
  rooted,
  SPOILS_DAYS,
  TICKS_PER_HOUR,
  takeHours,
} from '@mandat/shared';
import { rel } from './crises.ts';
import { place } from './governor.ts';
import { feudOf, grudge, tale } from './heritage.ts';
import { marvelsOf } from './marvels.ts';
import { remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { RoadNet } from './roads.ts';
import { atWar, unitsOf } from './war.ts';
import type { Building, City, World } from './world.ts';

const def = (l: { t: MarvelId }) => marvelOf(l.t)!;
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
/** Crates of a marvel that wait for a plot in this town. */
export const cratesOf = (w: World, c: City, t: string): Loot | undefined =>
  w.loot.find((l) => l.t === t && l.phase === 'crates' && l.to === c.id);
/** The town whose lorries or sheds hold this marvel, when it stands nowhere. */
export const packedBy = (w: World, t: string): City | undefined => {
  const l = w.loot.find((q) => q.t === t && (q.phase === 'road' || q.phase === 'crates'));
  return l && w.cities[l.to];
};
/** Being taken down: its owner cannot touch it any more. */
export const leaving = (w: World, b: Building) => w.loot.some((l) => l.b === b.id && l.phase === 'taking');

// --- After the war -------------------------------------------------------------------------------------------------
/** The peace is signed: the winner may help itself, and what was stolen from it comes home first. */
export function victory(w: World, W: City, L: City, asked: boolean) {
  if (!W.founded || !L.founded) return;
  for (const l of w.loot)
    if (l.from === W.id && l.to === L.id && !l.home) {
      const pay = Math.min(Math.max(0, L.money), backPrice(def(l)));
      L.money -= pay;
      sendBack(w, l);
      tell(w, l, `La paix l’exige, une merveille rentre à ${W.name} : ${def(l).name}`);
    }
  if (!marvelsOf(w, L.id).some((b) => !whyNot(w, b))) return;
  w.spoils = w.spoils.filter((s) => s.city !== W.id || s.from !== L.id);
  w.spoils.push({ city: W.id, from: L.id, asked, until: w.day + SPOILS_DAYS });
  if (W.player)
    w.say(
      W.id,
      'war',
      `Le vainqueur se sert : une merveille de ${L.name} peut être emportée pendant ${SPOILS_DAYS} jours`,
      { x: L.x, y: L.y, big: true },
    );
}
/** Why this marvel stays where it is, or ''. */
function whyNot(w: World, b: Building): string {
  const d = marvelOf(b.type);
  if (!d || b.dead) return 'Ce n’est pas une merveille debout';
  if (rooted(b.type)) return `${d.name} : cette merveille tient au sol, elle ne se démonte pas`;
  if (w.loot.some((l) => l.b === b.id && l.phase === 'taking')) return 'Elle est déjà en cours de démontage';
  if (b.ready > w.tick) return 'Elle est encore en chantier';
  if (b.fire) return 'Elle brûle : éteignez d’abord l’incendie';
  return '';
}
const engineers = (w: World, c: City) => unitsOf(w, c.id).some((u) => u.k === 'eng');
/** Price for this town to carry this marvel off. */
export const fare = (w: World, c: City, t: MarvelId) => haulPrice(marvelOf(t)!, engineers(w, c));
const tell = (w: World, l: Loot, text: string) => {
  const b = w.buildings.get(l.b),
    at = b ?? w.cities[l.to];
  w.say(l.to, 'region', text, { x: at.x, y: at.y, big: true });
};

/** Puts the scaffolding up. The town keeps its marvel until the last crate is closed. */
export function take(w: World, c: City, b: Building | undefined): Result {
  if (!b || !isMarvel(b.type)) return no('Choisissez une merveille');
  const s = w.spoils.find((q) => q.city === c.id && q.from === b.city && q.until > w.day);
  if (!s) return no('Il faut avoir gagné une guerre contre cette ville, il y a moins de six jours');
  if (atWar(w, c.id, b.city)) return no('Finissez d’abord la guerre');
  const why = whyNot(w, b);
  if (why) return no(why);
  if (w.loot.some((l) => l.to === c.id && l.phase !== 'stands')) return no('Une merveille à la fois sur les routes');
  const d = marvelOf(b.type)!,
    L = w.cities[b.city],
    cost = fare(w, c, b.type);
  if (c.money < cost) return no(`Il manque ${euros(cost - c.money)}`);
  c.money -= cost;
  w.spoils = w.spoils.filter((q) => q !== s);
  const was = w.loot.find((l) => l.b === b.id && l.phase === 'stands'),
    l: Loot = was ?? {
      id: w.id(),
      t: b.type,
      phase: 'taking',
      b: b.id,
      from: b.city,
      to: c.id,
      home: false,
      since: 0,
      until: 0,
      hp: 100,
      way: [],
      plea: null,
    };
  if (!was) w.loot.push(l);
  l.to = c.id;
  // Taken from a thief by its first owner: justice, not theft.
  l.home = l.from === c.id;
  l.plea = null;
  scaffold(w, l, b);
  if (!l.home) shame(w, L, c, d.name);
  c.boost += 3;
  w.say(c.id, 'region', `${c.name} démonte une merveille de ${L.name} pour l’emporter : ${d.name}`, {
    x: b.x,
    y: b.y,
    big: true,
  });
  return ok(`Démontage : ${takeHours(d)} heures, puis la route`, cost);
}
function scaffold(w: World, l: Loot, b: Building) {
  l.phase = 'taking';
  l.b = b.id;
  l.since = w.tick;
  l.until = b.ready = w.tick + takeHours(def(l)) * TICKS_PER_HOUR;
  b.away = 1;
  w.dirtyBuildings.add(b.id);
}
/** What it costs to be a thief: an old town does not forget its stones, and the others count theirs. */
function shame(w: World, L: City, c: City, name: string) {
  grudge(w, L, c.id, 45, 'loot');
  rel(w, L, c.id, -35);
  for (const o of w.cities) if (o.founded && o !== L && o !== c) rel(w, o, c.id, -7);
  L.boost -= 8;
  tale(w, L, `${c.name} emporte notre merveille, pierre par pierre : ${name}`);
  tale(w, c, `Une merveille prise à ${L.name} : ${name}`);
  for (const a of w.people(L.id)) if (w.rng.chance(0.4)) remember(w, a, `A vu partir en caisses : ${name}`, -18);
  // At home some are proud, others would rather look away.
  for (const a of w.people(c.id)) a.trust = clamp(a.trust + (a.op[1] > 20 ? 2 : a.op[1] < -20 ? -4 : 0));
}

// --- On its way ----------------------------------------------------------------------------------------------------
function depart(w: World, l: Loot, x: number, y: number, door: number) {
  const c = w.cities[l.to],
    gate = w.of(c.id, 'hall')[0]?.road ?? -1,
    p = door >= 0 && gate >= 0 ? w.roads.path(door, gate) : null;
  l.phase = 'road';
  l.b = 0;
  l.way = p && p.length > 1 ? RoadNet.corners(p) : [];
  l.since = w.tick;
  // By sea and by air when no road leads there: a long way round.
  l.until = w.tick + roadHours(p ? p.length : Math.hypot(c.x - x, c.y - y) * 2.5) * TICKS_PER_HOUR;
}
function arrive(w: World, l: Loot) {
  const c = w.cities[l.to],
    d = def(l),
    rough = w.weather.kind === 'storm' || w.weather.kind === 'snow' ? 8 : 0,
    // Long roads, bad weather and plain bad luck: stones get chipped, never lost.
    lost = Math.round(w.rng.range(0, 6) + rough + (w.rng.chance(0.18) ? w.rng.range(10, 28) : 0));
  l.phase = 'crates';
  l.hp = Math.max(40, l.hp - lost);
  l.since = l.until = w.tick;
  l.way = [];
  w.say(
    c.id,
    'city',
    `Une merveille arrive à ${c.name} en caisses numérotées : ${d.name}${lost > 9 ? `. Le voyage l’a abîmée : état ${l.hp} %` : ''}. Il reste à choisir où la remonter`,
    { x: c.x, y: c.y, big: true },
  );
}
/** The crates are opened on a new site: called by the usual works, which cost nothing this time. */
export function remount(w: World, l: Loot, b: Building) {
  l.phase = 'stands';
  l.b = b.id;
  b.hp = l.hp;
  b.away = 2;
  if (!w.divine) b.ready = w.tick + raiseHours(def(l)) * TICKS_PER_HOUR;
  l.since = w.tick;
  l.until = b.ready;
}
/** Turns it round, wherever it is. */
function sendBack(w: World, l: Loot) {
  const b = w.buildings.get(l.b),
    holder = w.cities[l.to];
  l.plea = null;
  if (l.phase === 'taking') {
    // Still where it belongs: the scaffolding comes down.
    if (b) undress(w, b);
    drop(w, l);
    return;
  }
  l.to = l.from;
  l.home = true;
  if (l.phase === 'stands' && b && !b.dead) scaffold(w, l, b);
  else depart(w, l, holder.x, holder.y, w.of(holder.id, 'hall')[0]?.road ?? -1);
}
function undress(w: World, b: Building) {
  b.away = 0;
  b.ready = w.tick;
  w.dirtyBuildings.add(b.id);
}
const drop = (w: World, l: Loot) => {
  w.loot = w.loot.filter((q) => q !== l);
};
export function lootHourly(w: World) {
  if (!w.loot.length) return;
  for (const l of [...w.loot]) {
    const b = w.buildings.get(l.b);
    if (l.phase === 'taking' || l.phase === 'stands') {
      // Burnt, bombed or left to the weeds: there is none any more, and anybody may build it.
      if (!b || b.dead) {
        drop(w, l);
        continue;
      }
      if (l.phase === 'stands') {
        l.to = b.city;
        if (b.ready > w.tick) continue;
        b.away = 0;
        if (l.from === b.city) {
          if (l.home) homecoming(w, l);
          drop(w, l);
        } else if (l.from < 0) drop(w, l);
      } else if (b.city === l.to) {
        // Both towns are one now.
        undress(w, b);
        if (l.home || l.from < 0) drop(w, l);
        else l.phase = 'stands';
      } else if (w.tick >= l.until) {
        l.hp = Math.min(l.hp, Math.round(b.hp));
        const { x, y, road } = b;
        w.removeBuilding(b);
        depart(w, l, x, y, road);
      }
    } else if (l.phase === 'road' && w.tick >= l.until) arrive(w, l);
  }
}
function homecoming(w: World, l: Loot) {
  const c = w.cities[l.to];
  c.boost += 5;
  tale(w, c, `La merveille est revenue : ${def(l).name}`);
}
/** A town is no more. `by`: the one that takes what it had. */
export function lootClosed(w: World, c: City, by?: City) {
  w.spoils = w.spoils.filter((s) => s.city !== c.id && s.from !== c.id);
  for (const l of [...w.loot]) {
    if (l.to === c.id && l.phase !== 'stands') {
      const b = w.buildings.get(l.b),
        heir = by ?? (l.from >= 0 && l.from !== c.id && w.cities[l.from].founded ? w.cities[l.from] : undefined);
      if (l.phase === 'taking') {
        // Nobody comes for it any more.
        if (b && !b.dead && (!by || by.id === b.city)) {
          undress(w, b);
          if (b.city === l.from || l.home) drop(w, l);
          else {
            l.phase = 'stands';
            l.to = b.city;
          }
        } else if (by) l.to = by.id;
      } else if (!heir) drop(w, l);
      else {
        l.to = heir.id;
        l.home = l.from === heir.id;
        if (l.phase === 'road') l.way = [];
      }
    }
    // Another town may be founded under the same number one day: it has no claim.
    if (l.from === c.id) {
      l.from = -1;
      l.home = false;
      l.plea = null;
    }
  }
}

// --- Giving it back ------------------------------------------------------------------------------------------------
/** The holder sends it home, out of remorse, by calculation, or because it is paid for. */
export function giveBack(w: World, c: City, id: number): Result {
  const l = w.loot.find((q) => q.id === id);
  if (!l || l.to !== c.id || l.home) return no('Cette merveille n’est pas entre vos mains');
  const o = l.from >= 0 ? w.cities[l.from] : undefined;
  if (!o?.founded) return no('La ville d’où elle vient n’existe plus');
  if (atWar(w, c.id, o.id)) return no('Pas en temps de guerre');
  const d = def(l),
    paid = !!l.plea && l.plea.until > w.day && o.money >= l.plea.sum,
    cost = l.phase === 'taking' ? 0 : paid ? 0 : backPrice(d);
  if (l.phase === 'stands' && (w.buildings.get(l.b)?.ready ?? 0) > w.tick) return no('Elle est encore en chantier');
  if (c.money < cost) return no(`Il manque ${euros(cost - c.money)}`);
  c.money -= cost;
  if (paid) {
    o.money -= l.plea!.sum;
    c.money += l.plea!.sum;
  }
  sendBack(w, l);
  // A gift heals more than a sale.
  const heal = paid ? 28 : 45;
  o.rancor[c.id] = clamp((o.rancor[c.id] ?? 0) - heal);
  rel(w, o, c.id, paid ? 18 : 32);
  if (!paid) for (const q of w.cities) if (q.founded && q !== o && q !== c) rel(w, q, c.id, 5);
  c.boost -= 2;
  o.boost += 6;
  const f = feudOf(o, c.id);
  tale(w, c, `Une merveille rendue à ${o.name} : ${d.name}`);
  w.say(
    c.id,
    'region',
    `${c.name} rend sa merveille à ${o.name} : ${d.name}${f ? '. La rancune retombe d’un cran' : ''}`,
    {
      x: o.x,
      y: o.y,
      big: true,
    },
  );
  return ok(`La merveille repart pour ${o.name}`, cost - (paid ? pleaPrice(d) : 0));
}
/** The first town asks for it, money in hand. Another player decides when they like, a mayor of the computer at once. */
export function reclaim(w: World, c: City, id: number): Result {
  const l = w.loot.find((q) => q.id === id);
  if (!l || l.from !== c.id || l.home) return no('Rien à réclamer');
  const o = w.cities[l.to],
    sum = pleaPrice(def(l));
  if (atWar(w, c.id, o.id)) return no('Faites d’abord la paix');
  if (l.phase === 'taking') return no('Les ouvriers sont encore à l’œuvre : trop tôt pour en parler');
  if (c.money < sum) return no(`Il faut pouvoir offrir ${euros(sum)}`);
  if ((c.cool.plea ?? 0) > w.day) return no(`${o.name} vient de répondre : attendez quelques jours`);
  c.cool.plea = w.day + 5;
  l.plea = { sum, until: w.day + 6 };
  if (o.player) {
    w.say(o.id, 'region', `${c.name} offre ${euros(sum)} pour retrouver sa merveille : ${def(l).name}`, {
      x: o.x,
      y: o.y,
      big: true,
    });
    return ok(`Offre de ${euros(sum)} envoyée à ${o.name}`);
  }
  if (!yields(w, o, c)) {
    l.plea = null;
    return no(`${o.name} refuse : ses habitants s’y sont attachés. De meilleures relations, ou une armée, aideraient`);
  }
  return giveBack(w, o, l.id).ok ? ok(`${o.name} accepte, contre ${euros(sum)}`, sum) : no(`${o.name} n’est pas prête`);
}
/** Would this mayor part with it? Friends, and those who fear the other side. */
const yields = (w: World, o: City, c: City) =>
  (o.relations[c.id] ?? 50) > (mindOf(o.mind).war > 1.4 ? 78 : 48) ||
  unitsOf(w, c.id).length > unitsOf(w, o.id).length * 2 + 4;

// --- Mayors of the computer ----------------------------------------------------------------------------------------
export function lootDaily(w: World) {
  w.spoils = w.spoils.filter((s) => s.until > w.day && w.cities[s.city].founded && w.cities[s.from].founded);
  for (const s of [...w.spoils]) {
    const c = w.cities[s.city],
      m = mindOf(c.mind),
      foe = w.cities[s.from];
    // They never help themselves in the town of a player who did not start the war.
    if (c.player || (foe.player && !s.asked) || m.spoils === 'none') continue;
    if (!w.rng.chance(0.12 * m.war + (feudOf(c, foe.id) ? 0.12 : 0))) continue;
    const l = marvelsOf(w, foe.id)
      .filter((b) => !whyNot(w, b) && isMarvel(b.type) && c.money > fare(w, c, b.type) * 1.4)
      .sort((p, q) => marvelOf(q.type)!.draw - marvelOf(p.type)!.draw || p.id - q.id);
    if (l.length) take(w, c, l[0]);
  }
  for (const l of [...w.loot]) {
    const c = w.cities[l.to],
      o = l.from >= 0 ? w.cities[l.from] : undefined;
    if (l.phase === 'crates' && !c.player) place(w, c, l.t, { reserve: 0 });
    if (!o || l.home || l.phase === 'taking') continue;
    // Seeing it on the postcards of others keeps the wound open.
    if (w.day % 8 === l.id % 8) grudge(w, o, c.id, 4, 'loot');
    if (atWar(w, o.id, c.id)) continue;
    if (!c.player && (mindOf(c.mind).spoils === 'none' || (c.relations[o.id] ?? 0) > 72) && w.rng.chance(0.03))
      giveBack(w, c, l.id);
    else if (!o.player && o.money > pleaPrice(def(l)) * 2.5 && w.rng.chance(0.04)) reclaim(w, o, l.id);
  }
}
export const plunderDTO = (w: World, city: number): PlunderDTO => ({
  loot: w.loot,
  spoils: w.spoils.filter((s) => s.city === city && s.until > w.day),
});
