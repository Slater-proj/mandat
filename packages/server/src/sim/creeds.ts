/**
 * Beliefs, when they bring people together and when they set them apart. Nothing in a belief makes it dangerous: tension
 * comes from what its followers live through, no work, no place of their own, a town that points at them, old quarrels.
 * A town that schools, employs and talks keeps it low for ever. One that does nothing ends up with fights in front of
 * the temples and, very rarely, with a morning nobody forgets.
 */
import { ADULT, AXES, BLIND, type CreedDTO, type CreedLine, FAITHS, HOT, HOUSE_OF, TALKS } from '@mandat/shared';
import { call } from './calls.ts';
import { ignite } from './fire.ts';
import { harm } from './hazards.ts';
import { has } from './levers.ts';
import { arrest } from './mind.ts';
import { remember } from './people.ts';
import { ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { shift } from './views.ts';
import { startle } from './witness.ts';
import type { Agent, Building, City, World } from './world.ts';

const SECURITY = AXES.indexOf('security');
export interface Creeds {
  line: CreedLine;
  /** Tension of each current, 0 to 100, in the order of FAITHS. */
  heat: number[];
  /** What each current still holds against the town, after blows and insults. Fades within months. */
  sore: number[];
  spirit: number;
}
export const newCreeds = (): Creeds => ({
  line: 'leave',
  heat: FAITHS.map(() => 8),
  sore: FAITHS.map(() => 0),
  spirit: 0,
});
/** Fewest followers for a current to weigh on the street. */
const FEW = 8;
/** Temples of the town that belong to a current. */
export const housesOf = (w: World, c: City, f: number): Building[] =>
  w.of(c.id, 'temple').filter((b) => b.creed === f && !b.dead);
/** Where this citizen prays: at home with their own, and among others only if they do not mind. */
export function prayers(w: World, a: Agent): Building[] {
  const l = w.of(a.city, 'temple'),
    own = l.filter((b) => b.creed === a.faith);
  return own.length || a.devotion > 70 ? own : l;
}
/** A new place of worship goes to the current that lacks one the most, and is built its own way. */
export function dedicate(w: World, c: City, n: number[]) {
  for (const b of w.of(c.id, 'temple')) {
    if (b.creed) continue;
    let best = 0;
    for (let f = 1; f < n.length; f++) {
      const need = n[f] / (1 + housesOf(w, c, f).length * 2);
      if (!best || need > n[best] / (1 + housesOf(w, c, best).length * 2)) best = f;
    }
    b.creed = best || 1;
    b.v = HOUSE_OF[b.creed];
    w.dirtyBuildings.add(b.id);
  }
}
export function creedsDaily(w: World, c: City) {
  const n = FAITHS.map(() => 0),
    lost = FAITHS.map(() => 0),
    out = FAITHS.map(() => 0),
    zeal = FAITHS.map(() => 0),
    school = FAITHS.map(() => 0),
    adults = FAITHS.map(() => 0),
    k = c.creeds;
  for (const a of w.people(c.id)) {
    const f = a.faith;
    n[f]++;
    zeal[f] += a.devotion;
    if (w.age(a) < ADULT) continue;
    adults[f]++;
    if (!a.job && w.age(a) < 62) out[f]++;
    if (a.trust < 40) lost[f]++;
    if (a.edu >= 2) school[f]++;
  }
  dedicate(w, c, n);
  k.spirit = Math.round(zeal.reduce((s, v) => s + v, 0) / Math.max(1, c.pop));
  if (k.line === 'talk') c.money -= Math.round((c.pop / 100) * TALKS);
  for (let f = 1; f < FAITHS.length; f++) {
    k.sore[f] *= 0.985;
    if (n[f] < FEW) {
      k.heat[f] *= 0.97;
      continue;
    }
    const m = Math.max(1, adults[f]),
      goal =
        (out[f] / m) * 58 +
        (lost[f] / m) * 26 +
        Math.max(0, zeal[f] / n[f] - 50) * 0.35 +
        (housesOf(w, c, f).length ? 0 : 9) +
        (has(c, 'secular') ? 7 : 0) +
        (c.charter.creed && c.charter.creed !== f ? 13 : 0) +
        (k.line === 'watch' ? 6 : k.line === 'talk' ? -15 : 0) +
        k.sore[f] -
        (school[f] / m) * 20 -
        4;
    k.heat[f] = clamp(k.heat[f] + (goal - k.heat[f]) * 0.035 + w.rng.range(-0.5, 0.5));
  }
  if (c.pop < 150 || w.wars.some((q) => q.a === c.id || q.b === c.id)) return;
  const f = k.heat.indexOf(Math.max(...k.heat.slice(1)), 1);
  if (k.heat[f] > HOT && (c.cool.creed ?? 0) <= w.day && w.rng.chance((k.heat[f] - HOT) * 0.0016)) quarrel(w, c, f, n);
  // Once in the life of a town, and never twice in two years anywhere.
  if (k.heat[f] > BLIND && w.day >= w.dread && w.rng.chance((k.heat[f] - BLIND) * 0.0004)) dread(w, c, f);
}
const hard = (w: World, c: City, f: number) =>
  [...w.people(c.id)]
    .filter((a) => a.faith === f && w.age(a) >= 16 && w.age(a) < 60 && !a.jail && !a.way)
    .sort((a, b) => b.devotion - b.trust + b.tr.agr - (a.devotion - a.trust + a.tr.agr) || a.id - b.id);
/** Two groups who can no longer pass each other on the pavement. */
function quarrel(w: World, c: City, f: number, n: number[]) {
  const k = c.creeds,
    foes = k.heat.map((h, i) => (i && i !== f && n[i] >= FEW ? h : -1)),
    o = foes.indexOf(Math.max(...foes));
  if (foes[o] < 30) return;
  const size = clamp(Math.round(c.pop / 130), 3, 14),
    l = [hard(w, c, f).slice(0, size), hard(w, c, o).slice(0, size)],
    place = housesOf(w, c, o)[0] ?? housesOf(w, c, f)[0] ?? w.of(c.id, 'hall')[0];
  if (!place || l.some((q) => q.length < 3)) return;
  c.cool.creed = w.day + 9;
  const guard = (c.cover.police ?? 0) / 100;
  let hurt = 0;
  for (const side of l)
    for (const a of side) {
      a.trust = clamp(a.trust - 3);
      if (w.rng.chance(0.3 - guard * 0.15)) {
        hurt++;
        if (harm(w, a, w.rng.range(8, 30), 'Blessé·e dans une bagarre devant un lieu de culte', 'une rixe')) continue;
      } else if (guard > 0.4 && w.rng.chance(0.12)) arrest(w, a, c, 'violences');
      remember(w, a, `Affrontement avec des fidèles : ${FAITHS[side === l[0] ? o : f]}`, -10);
    }
  k.sore[f] = Math.min(40, k.sore[f] + 5);
  k.sore[o] = Math.min(40, k.sore[o] + 7);
  c.boost -= 1.2;
  call(w, c, 'brawl', { b: place, who: l[0][0], by: l[1][0] });
  w.say(
    c.id,
    'crime',
    `Heurts à ${c.name} entre ${FAITHS[f]} et ${FAITHS[o]} : ${hurt ? `${hurt} blessé${hurt > 1 ? 's' : ''}` : 'la police sépare les deux camps'}`,
    { x: place.x, y: place.y, big: c.player > 0 },
  );
}
/** Years between two attacks, for the whole region. */
const YEARS = 96;
/** A handful of people have decided to strike. Most of the time somebody hears of it first. */
function dread(w: World, c: City, f: number) {
  const k = c.creeds,
    l = hard(w, c, f).slice(0, w.rng.int(1, 3)),
    seen = (c.cover.police ?? 0) * 0.0045 + (k.line === 'watch' ? 0.38 : 0);
  if (!l.length) return;
  w.dread = w.day + YEARS;
  if (w.rng.chance(clamp(seen, 0.05, 0.9))) {
    for (const a of l) arrest(w, a, c, 'projet d’attentat');
    k.heat[f] -= 14;
    c.boost += 1;
    w.say(
      c.id,
      'crime',
      `Attentat déjoué à ${c.name} : ${l.length === 1 ? 'une arrestation' : `${l.length} arrestations`} à l’aube`,
      {
        big: c.player > 0,
        who: l[0].id,
      },
    );
    return;
  }
  // Where people are, right now.
  const crowd = new Map<number, Agent[]>();
  for (const a of w.people(c.id)) {
    if (!a.at || a.jail || w.onTheWay(a.id)) continue;
    const b = w.buildings.get(a.at);
    if (!b || b.type === 'res' || b.creed === f) continue;
    crowd.set(b.id, [...(crowd.get(b.id) ?? []), a]);
  }
  const [id, there] = [...crowd].sort((p, q) => q[1].length - p[1].length || p[0] - q[0])[0] ?? [
    w.of(c.id, 'hall')[0]?.id ?? 0,
    [],
  ];
  const b = w.buildings.get(id);
  if (!b) return;
  let dead = 0,
    hurt = 0;
  for (const a of there) {
    if (!w.rng.chance(0.55)) continue;
    if (harm(w, a, w.rng.range(12, 108), 'Blessé·e dans un attentat', 'un attentat')) dead++;
    else hurt++;
  }
  w.fx.push({ k: 'boom', x: b.x + b.n / 2, y: b.y + b.n / 2, r: 1.5 });
  startle(w, c, 'blast', b.road);
  b.hp = Math.max(18, b.hp - 45);
  w.dirtyBuildings.add(b.id);
  ignite(w, b);
  call(w, c, 'fire', { b });
  for (const a of l) if (w.agents.has(a.id)) arrest(w, a, c, 'attentat');
  for (const a of w.people(c.id)) {
    shift(a, SECURITY, w.rng.range(1, 5));
    a.trust = clamp(a.trust - 4);
  }
  c.boost -= 9;
  // The whole current pays for the act of a few: that is how it starts again.
  k.sore[f] = Math.min(40, k.sore[f] + 16);
  k.heat[f] -= 25;
  w.say(
    c.id,
    'crime',
    `Attentat à ${c.name} : ${dead ? `${dead} mort${dead > 1 ? 's' : ''}, ` : ''}${hurt} blessé${hurt > 1 ? 's' : ''}. La ville se fige`,
    { x: b.x, y: b.y, big: true },
  );
}
export function setLine(c: City, v: CreedLine): Result {
  c.creeds.line = v;
  return ok(
    v === 'talk'
      ? 'Les responsables des cultes acceptent de se voir'
      : v === 'watch'
        ? 'Des hommes discrets prennent des notes'
        : 'La mairie ne s’en mêle plus',
  );
}
/** What an NPC mayor or a deputy does about it. */
export function creedLine(c: City): CreedLine {
  const top = Math.max(...c.creeds.heat.slice(1)),
    p = c.persona;
  if (top < 34) return 'leave';
  if (top > 60 && p.security > 20) return 'watch';
  return p.skill > 35 || p.social > 10 ? 'talk' : p.security > 0 ? 'watch' : 'leave';
}
export const creedsDTO = (w: World, c: City): CreedDTO => ({
  line: c.creeds.line,
  spirit: c.creeds.spirit,
  l: c.creeds.heat.map((h, f) => ({ h: Math.round(h), t: f > 0 && housesOf(w, c, f).length > 0 })),
});
