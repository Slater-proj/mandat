/** Gangs, brawls, mafia, corruption and scandals. */

import { MAP, regimeAt } from '@mandat/shared';
import { call } from './calls.ts';
import { die } from './city.ts';
import { openCrisis } from './crises.ts';
import { lever } from './levers.ts';
import { arrest } from './mind.ts';
import { mark, remember } from './people.ts';
import { impeach } from './politics.ts';
import { clamp } from './rng.ts';
import { partners } from './treaties.ts';
import type { Agent, City, World } from './world.ts';

const NAMES = [
  'Les Corbeaux',
  'La Meute',
  'Quai 9',
  'Les Enfants du Béton',
  'Bloc Rouge',
  'Les Funambules',
  'La Dalle',
  'Minuit Passé',
  'Les Chiens Fous',
  'Néon',
];
export const MAFIAS = ['la famille Orsati', 'le Cercle Verane', 'les Kovarski', 'la Maison Delcourt'];

export function crimeDaily(w: World, c: City) {
  const r = w.rng;
  // Recruitment: angry young people, out of work, in poorly policed streets.
  const social = c.policies.includes('mediators') ? 0.45 : 1;
  for (const a of w.people(c.id)) {
    const g = w.age(a);
    if (a.way || a.gang || a.jail || g < 15 || g > 34 || a.tr.hon > 58) continue;
    const h = w.buildings.get(a.home);
    if (!h) continue;
    const i = w.cellOf(h),
      risk =
        Math.max(0, a.tr.agr - 18) *
        0.0016 *
        (1.25 - w.cover.police[i] / 100) *
        social *
        (a.mood < 45 ? 2 : 1) *
        (a.job ? 0.35 : 1) *
        w.opts.crime *
        // Glaring inequality breeds resentment.
        (1 + Math.max(0, c.gini - 0.48) * 2.2) *
        (a.friends.some((f) => f[1] > 0 && w.agents.get(f[0])?.gang) ? 3 : 1);
    if (!r.chance(risk)) continue;
    // A divided city: some would rather found their own gang than join the closest one.
    let gang =
      c.gangs.length < 3 && c.pop > 150 && r.chance(0.22)
        ? undefined
        : c.gangs
            .filter((q) => Math.hypot(q.x - h.x, q.y - h.y) < 16)
            .sort((p, q) => Math.hypot(p.x - h.x, p.y - h.y) - Math.hypot(q.x - h.x, q.y - h.y))[0]; // the neighbourhood gang
    if (!gang) {
      if (c.gangs.length >= 4 || c.pop < 70) continue;
      gang = {
        id: w.id(),
        name: r.pick(NAMES.filter((n) => !w.cities.some((o) => o.gangs.some((q) => q.name === n)))) ?? 'Les Autres',
        x: h.x,
        y: h.y,
        power: 10,
        members: [],
      };
      c.gangs.push(gang);
      w.say(c.id, 'crime', `Une bande se forme à ${c.name} : ${gang.name}`, { x: h.x, y: h.y });
    }
    gang.members.push(a.id);
    a.gang = gang.id;
    mark(w, a, `A rejoint ${gang.name}`);
    remember(w, a, `A rejoint ${gang.name}`, 6);
  }
  for (const g of c.gangs) {
    g.members = g.members.filter((id) => w.agents.has(id));
    const cop = w.cover.police[g.y * MAP + g.x];
    g.power = clamp(g.power + (g.members.length * 2.2 + c.mafia.power * 0.12 - g.power) * 0.08 - cop * 0.012);
    for (const id of [...g.members]) {
      const a = w.agents.get(id)!;
      if ((a.job && r.chance(0.007)) || w.age(a) > 38 || (c.policies.includes('mediators') && r.chance(0.012))) {
        a.gang = 0;
        g.members = g.members.filter((x) => x !== id);
        mark(w, a, `A quitté ${g.name}`);
        remember(w, a, `A quitté ${g.name}`, 9);
      }
    }
  }
  c.gangs = c.gangs.filter((g) => {
    if (g.members.length) return true;
    w.say(c.id, 'crime', `${g.name} n’existe plus`);
    return false;
  });
  if (c.gangs.length > 1 && r.chance((0.02 + c.crime * 0.001) * w.opts.crime)) brawl(w, c);
  mafia(w, c);
}
export function brawl(w: World, c: City) {
  const r = w.rng,
    pick = (l: number[]) =>
      l
        .map((i) => w.agents.get(i)!)
        .filter((a) => a && !a.jail)
        .slice(0, 6),
    [g, h] = r.shuffle(c.gangs.filter((q) => pick(q.members).length > 1));
  if (!g || !h) return;
  const A = pick(g.members),
    B = pick(h.members);
  const x = Math.round((g.x + h.x) / 2),
    y = Math.round((g.y + h.y) / 2),
    cell = y * MAP + x,
    cop = w.cover.police[cell];
  let hurt = 0,
    dead = 0,
    jail = 0;
  for (const a of [...A, ...B]) {
    a.need.health = clamp(a.need.health - r.range(4, 34));
    hurt++;
    remember(w, a, `Rixe contre ${a.gang === g.id ? h.name : g.name}`, -9);
    if (r.chance(0.018)) {
      dead++;
      die(w, c, a, 'rixe');
    } else if (r.chance(0.12 + cop * 0.004)) {
      const n = c.prisoners;
      arrest(w, a, c, 'violences');
      if (c.prisoners > n) jail++;
    }
  }
  const s = A.reduce((t, a) => t + a.tr.agr, 0) + g.power * 3,
    q = B.reduce((t, a) => t + a.tr.agr, 0) + h.power * 3,
    win = r.chance(s / (s + q)) ? g : h,
    lose = win === g ? h : g;
  win.power = clamp(win.power + 8);
  lose.power = clamp(lose.power - 9);
  w.danger[cell] = 100;
  c.crimes += 3;
  call(w, c, 'brawl', { i: near(w, c, x, y), who: A[0], by: B[0] });
  c.boost -= dead ? 2 : 0.8;
  w.say(
    c.id,
    'crime',
    `Rixe entre ${g.name} et ${h.name} : ${hurt} blessés${dead ? `, ${dead} mort${dead > 1 ? 's' : ''}` : ''}${jail ? `, ${jail} arrestations` : ''}`,
    { x, y, big: dead > 0 },
  );
}
/** Street closest to a place, for those who have to get there. */
function near(w: World, c: City, x: number, y: number) {
  const b = w
    .of(c.id, 'res')
    .filter((q) => q.road >= 0)
    .sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
  return b?.road ?? -1;
}
export const RAID = 4000;
/** Dawn raid on the mafia and the gangs. The better the police covers the town, the fewer are warned in time. */
export function raid(w: World, c: City): boolean {
  c.money -= RAID;
  if (c.mafia.pact) {
    c.mafia.pact = false;
    c.dirt = clamp(c.dirt + 12);
  }
  if (!w.rng.chance(0.35 + (c.cover.police ?? 0) / 220)) {
    c.mafia.power = clamp(c.mafia.power + 5);
    w.say(c.id, 'crime', `Descente ratée à ${c.name}`, {});
    return false;
  }
  c.mafia.power *= 0.55;
  for (const g of c.gangs) g.power *= 0.6;
  c.boost += 5;
  w.say(c.id, 'crime', `Opération coup de poing à ${c.name} : ${c.mafia.name} vacille`, { big: true });
  return true;
}
function mafia(w: World, c: City) {
  const m = c.mafia,
    r = w.rng,
    cop = c.cover.police ?? 0;
  const target = clamp(
    (c.pop > 80 ? 24 : 0) +
      c.crime * 0.8 * regimeAt(c.rule).crime +
      c.gangs.reduce((s, g) => s + g.power, 0) * 0.14 +
      c.dirt * 0.3 +
      c.drugs * 0.15 -
      partners(w, c.id, 'police') * 6 +
      (m.pact ? 32 : 0) -
      w.of(c.id, 'courthouse').reduce((s, b) => s + (b.on ? (b.mode === 1 ? 16 : 8) : 0), 0) -
      cop * 0.08 -
      (c.policies.includes('antimafia') ? 16 : 0) -
      (c.policies.includes('transparency') ? 8 : 0),
  );
  m.power += (target * Math.min(1.6, w.opts.crime) - m.power) * 0.035;
  if (m.pact) {
    const cut = Math.round(m.power * 6 + c.pop * 0.6);
    c.secret += cut;
    c.dirt = clamp(c.dirt + 0.55);
  } else if (m.power > 45 && r.chance(0.02)) {
    const shops = w.of(c.id, 'com');
    if (shops.length) {
      const b = r.pick(shops);
      b.cash -= 400;
      w.danger[w.cellOf(b)] = 90;
      w.say(c.id, 'crime', `${m.name[0].toUpperCase() + m.name.slice(1)} rackette les commerçants`, { x: b.x, y: b.y });
    }
  }
  // A dishonest NPC mayor eventually yields to temptation.
  if (!c.player && c.persona.honest < 40 && r.chance(0.01)) {
    m.pact = !m.pact || r.chance(0.6);
    c.dirt = clamp(c.dirt + 4);
  }
  // Scandal: the more compromised the mayor, the closer the press gets.
  c.dirt = clamp(c.dirt - 0.12);
  const press =
    (c.policies.includes('transparency') ? 2.4 : 1) *
    (c.policies.includes('freePress') ? 1.5 : c.policies.includes('press') ? 0.3 : 1) *
    lever(c, 'graft');
  if (c.dirt > 12 && r.chance(((c.dirt - 8) / 100) ** 2 * 0.09 * press)) scandal(w, c);
}
export function scandal(w: World, c: City) {
  c.scandals++;
  c.boost -= 9 + c.dirt * 0.12;
  if (c.dirt > 82 || (c.scandals >= 3 && c.trust < 35)) {
    impeach(w, c, 'la justice a réuni les preuves de corruption');
    return;
  }
  if (c.player) openCrisis(w, c, 'scandal');
  else {
    c.dirt *= 0.6;
    w.say(c.id, 'politics', `Affaire de corruption à ${c.name} : ${c.mayorName} éclaboussé·e`, { big: true });
  }
}
export const gangster = (a: Agent) => a.gang > 0;
