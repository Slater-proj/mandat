/**
 * Where the money goes. What households spend in rent, food, cars and comfort feeds the firms of the town; the firms pay
 * private wages out of it, along with what they sell outside; a share of every wage feeds the social fund, which pays
 * pensions and benefits, and the State makes up for what is missing. Nobody is paid with money that does not exist, and
 * nothing vanishes under a ceiling: a town whose shops are empty pays badly, and hires at a better wage once it sells.
 */
import { BUILDINGS, CYCLES } from '@mandat/shared';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

export interface Till {
  /** What the firms of the town hold together, and the fund of pensions and benefits. */
  firms: number;
  social: number;
  /** Private wages, pensions and benefits, against the scale: 1 when all goes well, 0 before the first day. */
  pay: number;
  aid: number;
  /** Of the last day: private wages, pensions and benefits, sold outside, given by the State. */
  wages: number;
  due: number;
  /** What a full scale would have cost. */
  need: number;
  sold: number;
  state: number;
  /** Paid by the town and the State to those who work for them; gone elsewhere, for goods and machines. */
  public: number;
  away: number;
}
export const newTill = (): Till => ({
  firms: 0,
  social: 0,
  pay: 0,
  aid: 1,
  wages: 0,
  due: 0,
  need: 0,
  sold: 0,
  state: 0,
  public: 0,
  away: 0,
});
/** Share of a wage paid on top of it, for the old and those without work. */
export const SHARED = 0.15;
/** A pension, a benefit, and what a day costs with a roof and without. */
export const PENSION = 52,
  BENEFIT = 30,
  LIVING = 16,
  ROUGH = 8;
/** Days of wages the firms like to keep ahead, and days of pensions for the fund. */
const AHEAD = 6;
/** What the firms sell outside, against their wages, in an ordinary year. */
const OUTSIDE = 0.38;
/** Share of what they hold beyond that, put every day into machines that come from outside. */
const INVEST = 0.08;
/** Debt nobody lends beyond. */
export const FLOOR = -400;

/** Share of what is bought that is made in town: phones and coffee come from elsewhere. */
export const LOCAL = 0.6;
/** What the firms of the town keep of a sale; the rest pays for what came from outside. */
export function sell(c: City, sum: number) {
  c.till.firms += sum * LOCAL;
  c.till.away += sum * (1 - LOCAL);
}
/** Money spent in town: it goes to those who sell. */
export function spend(w: World, a: Agent, v: number) {
  const sum = Math.max(0, Math.min(v, a.money - FLOOR)),
    c = w.cities[a.city];
  a.money -= sum;
  if (c) sell(c, sum);
  return sum;
}
/** What the owner of a business keeps of a day before the profit is shared, twice a good wage, and their part of the rest. */
const LIVING_WELL = 200,
  OWNER = 0.35;
/** A day of profit: past a good living, those who did the work have their share. */
export function profit(w: World, owner: Agent, staff: number[], sum: number) {
  const l = staff.map((id) => w.agents.get(id)).filter((a): a is Agent => !!a && a !== owner),
    own = l.length ? Math.min(sum, LIVING_WELL + Math.max(0, sum - LIVING_WELL) * OWNER) : sum;
  owner.money += own;
  for (const a of l) a.money += (sum - own) / l.length;
}
/** Is this wage paid by a firm, or by the town and the State? */
export const isPrivate = (w: World, a: Agent) => {
  const b = w.buildings.get(a.job);
  return !!b && BUILDINGS[b.type].cat === 'zone';
};
/** Comfort, holidays, a new kitchen: savings are made to be spent, more slowly by the careful. Per day. */
export const comfortOf = (a: Agent) => Math.max(0, a.money - 1200) * (0.011 - a.tr.con * 0.00007);

/** Before anybody is paid: what the firms and the fund can afford today. */
export function openTill(w: World, c: City) {
  const t = c.till;
  if (!t.pay) {
    // A town that starts, or that comes from an older game: everything is in order.
    let wages = 0;
    for (const a of w.people(c.id)) if (a.job && isPrivate(w, a)) wages += a.wage;
    t.firms = wages * AHEAD;
    t.social = wages * 0.4;
    t.wages = wages;
    t.pay = 1;
  }
  const ease = (is: number, fund: number, day: number, low: number, high: number) =>
    day > 0 ? clamp(is + (clamp(fund / (day * AHEAD), low, high) - is) * 0.12, low, high) : 1;
  t.pay = ease(t.pay, t.firms, t.wages / t.pay, 0.75, 1.2);
  t.need = t.due / t.aid;
  t.aid = ease(t.aid, t.social, t.need, 0.85, 1.6);
  t.wages = t.due = t.sold = t.state = t.public = t.away = 0;
}
/** Pays somebody for their day. Returns what the payslip said, before the tax of the town. */
export function payday(w: World, c: City, a: Agent, least: number): number {
  const t = c.till,
    own = isPrivate(w, a),
    v = Math.max(a.wage * (own ? t.pay : 1), least),
    // A fund that is full asks for less.
    extra = v * SHARED * clamp(2 - t.social / Math.max(1, t.need * AHEAD * 2), 0, 1.15);
  if (own) {
    t.firms -= v + extra;
    t.wages += v;
  } else {
    t.state += extra;
    t.public += v;
  }
  t.social += extra;
  return v;
}
/** A pension or a benefit, out of the fund. */
export function grant(c: City, a: Agent, v: number) {
  const t = c.till,
    sum = v * t.aid;
  a.money += sum;
  t.social -= sum;
  t.due += sum;
}
/** Once everybody has been paid: the outside buys what the town makes, and the State fills the holes. */
export function closeTill(w: World, c: City) {
  const t = c.till;
  // High wages make dear goods.
  t.sold = t.wages * OUTSIDE * CYCLES[w.market.cycle].sales * clamp(1.6 - t.pay * 0.6, 0.8, 1.2);
  t.firms += t.sold;
  const tools = Math.max(0, t.firms - t.wages * AHEAD) * INVEST;
  t.firms -= tools;
  t.away += tools;
  // What nobody can lend is lent by the State, to firms as to pensioners. It does so without a word, and often.
  const short = Math.max(0, -t.firms) + Math.max(0, t.due * 2 - t.social);
  t.firms = Math.max(0, t.firms);
  t.social = Math.max(t.social, t.due * 2);
  t.state += short;
}
