/**
 * Public money in the hands of real people. The way a mayor handles it follows from who they are (see the shared table);
 * here are its consequences: gifts before a vote, money that evaporates, accounts handed over to a successor, lessons
 * learned the hard way, and the State stepping in when nothing else worked.
 */
import { BUILDINGS, DAYS_PER_YEAR, type PurseId, purseDef, purseFrom } from '@mandat/shared';
import { tale } from './heritage.ts';
import { clamp } from './rng.ts';
import type { Agent, Building, City, World } from './world.ts';

const total = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const eur = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;
const takings = (c: City) => Math.max(200, total(c.income));

/** Days a town spends under guardianship. */
export const TUTELAGE = 2 * DAYS_PER_YEAR;
export const guarded = (w: World, c: City) => (c.cool.tutelage ?? 0) > w.day;

export const purseOfAgent = (a: Agent): PurseId => purseFrom(a.tr, a.edu);
/** Whoever holds the purse today: the prefect, the mayor, or the deputy of an absent player. */
export function purseOf(w: World, c: City): PurseId {
  if (guarded(w, c)) return 'steward';
  const a = w.agents.get(c.player ? c.deputy.agent : c.mayorAgent);
  return a ? purseOfAgent(a) : 'steady';
}
/** Below this the State no longer waits: a village and a metropolis do not drown at the same depth. */
export const abyss = (c: City) => -Math.max(40000, takings(c) * 3);

/** The State pays the debt, and takes the keys. */
export function rescue(w: World, c: City) {
  c.money = -5000;
  c.boost -= 12;
  c.projects = [];
  c.cool.tutelage = w.day + TUTELAGE;
  w.say(
    c.id,
    'economy',
    `L’État éponge la dette de ${c.name} et la met sous tutelle pour deux ans. Humiliation publique.`,
    {
      big: true,
    },
  );
  tale(w, c, `La ville est mise sous tutelle : un préfet tient la caisse à la place de ${c.mayorName}.`);
}
/** Share of a public building the country pays for after a natural disaster. */
const SOLIDARITY = 0.6;
/** Notes a public building lost to a natural disaster; the money comes the next morning. */
export function claim(c: City, b: Building) {
  const d = BUILDINGS[b.type];
  if (b.dead || b.firm || d.cat === 'zone' || !d.cost) return;
  c.cool.relief = (c.cool.relief ?? 0) + d.cost * SOLIDARITY;
}
export function reliefDaily(w: World, c: City) {
  const v = Math.round(c.cool.relief ?? 0);
  if (!v) return;
  delete c.cool.relief;
  c.money += v;
  w.say(c.id, 'economy', `Catastrophe naturelle reconnue : ${c.name} reçoit ${eur(v)} pour reconstruire`, {
    big: true,
  });
}
/** What a mayor does with money beyond running the town. */
export function purseDaily(w: World, c: City) {
  if (c.player || !c.mayorAgent || c.pop < 40) return;
  const m = w.agents.get(c.mayorAgent);
  if (!m) return;
  const k = purseDef(purseOf(w, c)),
    day = takings(c);
  // Invoices a little too high, paid to a cousin's company.
  if (k.leak) {
    const v = Math.round(day * k.leak);
    c.money -= v;
    c.secret += v;
    c.expense['Frais divers'] = v;
    c.dirt = clamp(c.dirt + 0.34);
  }
  // The vote is near and the polls are bad: some open the tap.
  const left = c.electionDay - w.day;
  if (k.gifts && left > 0 && left <= 14 && c.trust < 62 && (c.cool.gifts ?? 0) <= w.day && c.money > day * -k.denial) {
    const v = Math.min(day * k.gifts * clamp((68 - c.trust) / 20, 0.3, 1.2), Math.max(0, c.money) + day * k.denial);
    c.cool.gifts = w.day + 20;
    if (v > 150) {
      c.money -= v;
      let n = 0;
      for (const a of w.people(c.id)) if (w.age(a) >= 18) n++;
      for (const a of w.people(c.id))
        if (w.age(a) >= 18) {
          a.money += v / n;
          // Those who read the accounts are not fooled.
          a.trust = clamp(a.trust + (a.edu >= 2 && a.tr.con > 55 ? -1.5 : 3));
        }
      w.say(c.id, 'politics', `À ${left} jours du vote, ${c.mayorName} distribue ${eur(v)} de primes à ${c.name}`);
    }
  }
  // Nobody forgets the month when the wages could not be paid: bad accounts end up teaching.
  if (c.money < 0 && w.day % 4 === 0) {
    m.tr.con = clamp(m.tr.con + 0.45);
    if (m.tr.con > 60 && (c.cool.lesson ?? 0) <= w.day) {
      c.cool.lesson = w.day + 5 * DAYS_PER_YEAR;
      w.say(c.id, 'politics', `${c.mayorName} reconnaît ses erreurs de gestion et promet de compter chaque euro`);
    }
  }
}
/** Accounts handed over when somebody else takes the chair: the debt stays, and so does the name of whoever left it. */
export function handover(w: World, c: City, from: string) {
  if (c.pop < 60 || !from || from === c.mayorName) return;
  const days = c.money / takings(c);
  if (days < -0.8) tale(w, c, `${from} laisse une dette de ${eur(-c.money)} à ${c.mayorName}.`);
  else if (days > 8) tale(w, c, `${from} laisse à ${c.mayorName} une caisse pleine : ${eur(c.money)}.`);
}
/** What the state of the accounts adds to a candidate's appeal: a town in debt looks for somebody who can count. */
export function credible(c: City, a: Agent, voter: Agent): number {
  const days = c.money / takings(c);
  if (days > -0.5) return 0;
  const k = purseDef(purseOfAgent(a)),
    // The better schooled read the programme to the last page.
    reads = 0.4 + voter.edu * 0.3;
  return clamp(-days, 0, 3) * (k.foresight * 0.35 - k.denial * 4) * reads;
}
