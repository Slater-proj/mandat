/**
 * A riot: the crowd stops marching and holds the street. Those who only came to walk go home; the others pile up what
 * they find, set cars on fire and throw stones. If there are officers, the two sides face each other along the way, and
 * the line moves with their numbers, their nerve and the barricades between them. Both sides are people of the town:
 * those who fall are wounded for real, and those who are caught go to prison for real.
 */
import { alongWay, cx, cy, idx, TICKS_PER_HOUR } from '@mandat/shared';
import { call } from './calls.ts';
import { harm } from './hazards.ts';
import { force, headAt, type March, officers, present, smash } from './marches.ts';
import { arrest } from './mind.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

/** Hours a riot can last, hours before the State lends its officers, and what they cost the town for one hour. */
const LONG = 9,
  HELP = 2,
  PAID = 22;
/** Cells between two barricades, and how many the crowd has the time and the furniture for. */
const APART = 0.9,
  PILES = 4;
/** Minutes between two exchanges, in ticks. */
const VOLLEY = 2;

/** Straight street both sides need to face each other, in cells. */
const ROOM = 2.6;
/**
 * Where the crowd stands when it wants to be at `s`. Facing officers, both sides look for a straight piece of street:
 * nobody holds a line around a corner.
 */
function stand(m: March, s: number): number {
  const N = m.way.length - 1;
  if (m.answer !== 'escort' && m.answer !== 'disperse') return clamp(s, 0, N);
  const top = Math.max(0, N - ROOM),
    straight = (at: number) => {
      const a = Math.floor(at),
        b = Math.min(N, Math.ceil(at + ROOM));
      return b - a < 2 || Math.abs(m.way[b] - m.way[a]) === (b - a) * Math.abs(m.way[a + 1] - m.way[a]);
    };
  const from = clamp(s, 0, top);
  for (let d = 0; d < 5; d += 0.25)
    for (const q of [from - d, from + d]) if (q >= 0 && q <= top && straight(q)) return q;
  return from;
}
/** The march is over, the riot begins. */
export function rise(w: World, c: City, m: March, l: Agent[]) {
  // Not at the meeting point: they have to be on their way, with a street to hold.
  if (m.war || headAt(w, m) < 1.5) return;
  m.front = stand(m, headAt(w, m));
  m.war = w.tick;
  m.until = w.tick + LONG * TICKS_PER_HOUR;
  // Parents, elders and the merely tired have seen enough.
  const stay = l.filter((a) => w.age(a) < 60 && a.tr.agr + (60 - a.trust) * 0.5 > 38 && a.need.health > 35);
  for (const a of l) if (!stay.includes(a)) w.wake(a, w.tick + 1 + (a.id % 5));
  m.who = stay.map((a) => a.id);
  build(w, c, m, stay);
}
/** A barricade across the street: pallets, bins, a bus shelter. */
function build(w: World, c: City, m: March, l: Agent[]) {
  if (m.bars.length >= PILES || l.length < 8) return;
  // One in front of them, then others behind, to fall back on.
  let s = m.front + 0.35;
  while (m.bars.some((b) => Math.abs(b.s - s) < APART * 0.9)) s -= APART;
  if (s < 0.2) return;
  m.bars.push({ s, hp: 100, fire: w.weather.kind !== 'rain' && w.weather.kind !== 'storm' && w.rng.chance(0.6) });
  c.money -= 160;
}
/** Every tick of a riot: what flies, who falls. Called from the engine, see riotTick. */
function volley(w: World, c: City, m: March, l: Agent[]) {
  const r = w.rng,
    cops = officers(w, m),
    p = alongWay(m.way, m.front),
    d = Math.round(p.a * 100) / 100,
    fx = (t: 'throw' | 'gas' | 'water' | 'charge') => w.fx.push({ k: 'street', t, x: p.x, y: p.y, d });
  if (!cops) return;
  fx('throw');
  // Stones, bottles, and now and then something that burns.
  if (r.chance(clamp((l.length * m.heat) / (cops * 900), 0.04, 0.45))) {
    const id = m.squad.length ? r.pick(m.squad) : 0,
      a = w.agents.get(id);
    m.fallen++;
    if (a) {
      m.squad = m.squad.filter((x) => x !== id);
      if (!harm(w, a, r.range(12, 38), 'Une pierre reçue en plein service', 'émeute') && r.chance(0.5)) aid(w, c, m, a);
    } else m.lent = Math.max(0, m.lent - 1);
  }
  if (m.answer === 'escort') {
    if (r.chance(0.4)) fx('gas');
    return;
  }
  fx(r.chance(0.35) && cops >= 6 ? 'water' : 'gas');
  if (l.length && r.chance(clamp((cops * 3) / l.length, 0.05, 0.6))) {
    const a = r.pick(l);
    m.hurt++;
    if (!harm(w, a, r.range(8, 34), 'La rue, le gaz et le pavé', 'émeute')) {
      if (r.chance(0.5)) aid(w, c, m, a);
      w.wake(a, w.tick + 1);
    }
    m.who = m.who.filter((x) => x !== a.id);
  }
}
/** An ambulance comes for whoever cannot get up. */
const aid = (w: World, c: City, m: March, a: Agent) =>
  call(w, c, 'malaise', { i: m.way[Math.max(0, Math.floor(m.front) - 1)], who: a });
/** Between two hours: stones and gas every twenty minutes. */
export function riotTick(w: World) {
  for (const m of w.marches) if (m.war && w.tick % VOLLEY === 0) volley(w, w.cities[m.city], m, present(w, m));
}
/** Between two volleys that count, the street does not hold its breath: what flies and hurts nobody, for the eye alone. */
export function clamour(w: World, round: number) {
  for (const m of w.marches) {
    if (!m.war || (round + m.city) % 4 || !officers(w, m)) continue;
    w.fx.push({ k: 'street', t: round % 12 ? 'throw' : 'gas', ...at(m) });
  }
}
/** One hour of a riot. False once the street is quiet again. */
export function fight(w: World, c: City, m: March, l: Agent[]): boolean {
  const r = w.rng,
    n = l.length,
    hours = Math.floor((w.tick - m.war) / TICKS_PER_HOUR),
    called = m.answer === 'disperse' || m.answer === 'escort';
  if (n < 6 || w.tick >= m.until || c.policies.includes('martial')) return false;
  // Once called for help, the State sends buses of officers. It also sends the bill.
  if (called && hours >= HELP && !m.lent) {
    m.lent = clamp(Math.round(n / 5), 8, 60);
    w.say(c.id, 'crime', `${m.lent} policiers de l’État arrivent en renfort à ${c.name}`, { big: c.player > 0 });
  }
  c.money -= m.lent * PAID;
  const power = force(w, m, n);
  // Fatigue, rain and the night wear the crowd down, and being looked at without a word keeps it going.
  m.heat = clamp(m.heat - 2 - hours * 0.8 - (w.weather.kind === 'rain' ? 5 : 0) + r.range(-3, 4));
  if (hours % 2 === 1) build(w, c, m, l);
  burn(w, c, m, l, power);
  smash(w, c, m, l, power);
  if (m.answer === 'disperse') {
    const bar = m.bars.reduce((s, b) => Math.max(s, b.hp), 0),
      push = power * r.range(0.6, 1.3) - (n / 260) * (m.heat / 80) - bar / 260;
    if (push > 0) {
      w.fx.push({ k: 'street', t: 'charge', ...at(m) });
      m.front = stand(m, m.front - push * 3);
      for (const b of m.bars) if (b.s > m.front - 0.5) b.hp -= 45 + push * 60;
      m.bars = m.bars.filter((b) => b.hp > 0);
      for (const a of l)
        if (r.chance(0.1 * power)) {
          m.jailed++;
          m.who = m.who.filter((x) => x !== a.id);
          arrest(w, a, c, 'violences en manifestation');
        } else if (r.chance(0.12 * power)) {
          // They have had enough, and slip away by the side streets.
          m.who = m.who.filter((x) => x !== a.id);
          w.wake(a, w.tick + 1 + (a.id % 4));
        }
    } else m.front = stand(m, m.front - push);
  } else if (!called) {
    // Nobody in front of them: they go as far as they like, to the door of the town hall.
    m.front = stand(m, m.front + 1.2);
    if (m.answer === 'hear') m.heat = clamp(m.heat - 6);
    if (m.front >= m.way.length - 1.2) ransack(w, c, n);
  }
  return m.heat > 30;
}
const at = (m: March) => {
  const p = alongWay(m.way, m.front);
  return { x: p.x, y: p.y, d: Math.round(p.a * 100) / 100 };
};
/** Cars parked along the way: each belongs to somebody, who finds it burnt in the morning. */
function burn(w: World, c: City, m: March, l: Agent[], power: number) {
  if (w.rng.chance(power * 0.6) || w.rng.chance(1 - clamp(l.length / 70, 0.15, 0.8))) return;
  const s = Math.max(0, m.front - w.rng.range(0.5, 3)),
    i = m.way[Math.floor(s)],
    near = new Set<number>();
  for (const b of w.buildings.values())
    if (b.city === c.id && b.road >= 0 && Math.abs(cx(b.road) - cx(i)) + Math.abs(cy(b.road) - cy(i)) < 5)
      for (const id of b.res) near.add(id);
  const owner = [...near].map((id) => w.agents.get(id)).find((a) => a?.car),
    p = alongWay(m.way, s);
  if (!owner) return;
  owner.car = false;
  m.cars++;
  remember(w, owner, 'Ma voiture a brûlé pendant l’émeute', -26);
  owner.trust = clamp(owner.trust - 6);
  w.fx.push({ k: 'street', t: 'car', x: p.x, y: p.y, d: Math.round(p.a * 100) / 100 });
  const q = idx(p.x | 0, p.y | 0);
  w.danger[q] = Math.min(100, w.danger[q] + 20);
}
/** The town hall itself, when nobody defends it. */
function ransack(w: World, c: City, n: number) {
  const hall = w.of(c.id, 'hall')[0];
  if (!hall || (c.cool.ransack ?? 0) > w.day) return;
  c.cool.ransack = w.day + 1;
  hall.hp = Math.max(25, hall.hp - n / 6);
  hall.wear = clamp(hall.wear + 20);
  c.money -= 600 + n * 6;
  w.dirtyBuildings.add(hall.id);
  w.fx.push({ k: 'street', t: 'smash', x: hall.x + hall.n / 2, y: hall.y + hall.n / 2, d: hall.id });
  w.say(c.id, 'crime', `La mairie de ${c.name} saccagée par les émeutiers`, {
    x: hall.x,
    y: hall.y,
    big: true,
  });
}
