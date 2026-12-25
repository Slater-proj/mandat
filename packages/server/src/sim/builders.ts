/**
 * Construction firms. Each is somebody's: it lives in a workshop turned into a yard, employs residents, owns mixers,
 * tippers and a crane or two, and lives from the sites it wins. Where there is none, or when all are busy, craftsmen of
 * the region come: nothing ever waits for a firm to exist.
 */
import {
  type BidDTO,
  BUILDINGS,
  type BuilderDTO,
  HAUL_HUES,
  isMarvel,
  MAX_BUILDERS,
  SKILL_KEYS,
  SKILLS,
  type Skill,
  TENDERS,
  type Tender,
  TICKS_PER_HOUR,
  YARD,
} from '@mandat/shared';
import { call } from './calls.ts';
import { apply } from './commands.ts';
import { remember, setJob } from './people.ts';
import { clamp } from './rng.ts';
import { closes, isPublic, type Site } from './sites.ts';
import { parkedAt, scrap } from './trucks.ts';
import type { Agent, Building, City, World } from './world.ts';

/** A firm as it is saved. */
export interface Firm {
  id: number;
  city: number;
  name: string;
  hue: number;
  skill: Skill;
  /** Workshop it works from, sets of machines, and what people say of its work, 0 to 100. */
  base: number;
  n: number;
  rep: number;
  fund: number;
  done: number;
  late: number;
  hurt: number;
  /** Its founder, days in the red, and the sites it was awarded. */
  who: number;
  red: number;
  sites: number[];
  note: string;
}
/** Price of a set of machines, its cost per day, and what a site pays per house built. */
const SET = 900,
  RUN = 16,
  PAY = 75;

export const firmOf = (w: World, id: number) => (id ? w.builders.find((f) => f.id === id) : undefined);
export const firmsOf = (w: World, city: number) => w.builders.filter((f) => f.city === city);
export const firmName = (w: World, id: number) => firmOf(w, id)?.name ?? 'Artisans de la région';
export const staffOf = (w: World, f: Firm): number[] => {
  const b = w.buildings.get(f.base);
  return b && !b.dead ? b.work : [];
};
/** Sites a firm can run at the same time. */
const room = (f: Firm) => f.n * 2 + 1;

// --- Tenders -----------------------------------------------------------------------------------------
/** Trade a site calls for. */
export function skillFor(b: Building, s: Pick<Site, 'k'>): Skill {
  if (s.k === 'fix' || s.k === 'mend' || s.k === 'gear') return 'old';
  return BUILDINGS[b.type].cat === 'zone' && b.lv < 3 ? 'house' : 'public';
}
/** What each builder would ask for this site. Craftsmen of the region always answer: dearer, neither good nor bad. */
export function offersFor(w: World, c: City, b: Building, s: Pick<Site, 'k' | 'm'>): BidDTO[] {
  const want = skillFor(b, s),
    l: BidDTO[] = [{ firm: 0, name: 'Artisans de la région', price: 1.02, pace: 1, rep: 58 }];
  for (const f of firmsOf(w, c.id)) {
    const staff = staffOf(w, f).length,
      busy = f.sites.length / room(f);
    // A house builder does not raise a cathedral with one mixer.
    if (!staff || busy >= 1 || (s.m > 14 && f.n < 2) || (isMarvel(b.type) && f.n < 3)) continue;
    const fit = f.skill === want;
    l.push({
      firm: f.id,
      name: f.name,
      price: Math.round((1 + (f.rep - 60) / 400 + busy * 0.08 - (fit ? 0.05 : 0)) * 100) / 100,
      pace:
        Math.round((0.94 + Math.min(1, staff / 6) * 0.12 + (fit ? 0.1 : 0) + (f.n - 1) * 0.03 - busy * 0.12) * 100) /
        100,
      rep: Math.round(f.rep),
    });
  }
  return l;
}
/** How careful a builder works, from its reputation and from what the town asked for. */
const CARE: Record<Tender, number> = { sure: 0.7, cheap: 1.6, fast: 1.3, local: 1 },
  HASTE: Record<Tender, number> = { sure: 1, cheap: 0.86, fast: 1.33, local: 1 };
/** Gives a site to the best offer, by the rule of the town for its own buildings, by habit for the others. */
export function award(w: World, c: City, b: Building, s: Site, firm?: number) {
  const old = firmOf(w, s.firm);
  if (old) old.sites = old.sites.filter((i) => i !== b.id);
  const ours = isPublic(b),
    rule: Tender = ours ? c.tender : 'local',
    score = (o: BidDTO) =>
      // Listed walls go to those who know old stone, whatever the rule says.
      (b.listed && firmOf(w, o.firm)?.skill === 'old' ? 200 : 0) +
      (rule === 'cheap'
        ? -o.price * 100
        : rule === 'fast'
          ? o.pace * 100
          : (rule === 'local' && o.firm ? 40 : 0) + o.rep + o.pace * 20),
    l = offersFor(w, c, b, s).filter((o) => firm === undefined || o.firm === firm),
    o = l.length ? l.reduce((p, q) => (score(q) > score(p) ? q : p)) : { firm: 0, pace: 1, rep: 58 },
    f = firmOf(w, o.firm);
  s.firm = o.firm;
  s.pace = Math.round(o.pace * (ours && firm === undefined ? HASTE[rule] : 1) * 100) / 100;
  s.risk = Math.round((ours ? CARE[rule] : 1) * (1.6 - o.rep / 100) * 100) / 100;
  if (f) f.sites.push(b.id);
}
/** What the rule of the town adds to the price of its own works, or takes off it. */
export const tenderPrice = (c: City, cost: number) => Math.round(cost * (TENDERS[c.tender].price - 1));

// --- On the site ---------------------------------------------------------------------------------------
/** Where a builder goes this morning: one of the sites of the firm, or the yard when there is none. */
export function workplace(w: World, a: Agent, b: Building): Building {
  if (b.look !== YARD) return b;
  const f = w.builders.find((q) => q.base === b.id);
  if (!f?.sites.length) return b;
  const at = w.buildings.get(f.sites[(a.id + w.cal.day) % f.sites.length]);
  return at?.site && at.road >= 0 ? at : b;
}
/** What a day of a builder brings in: real work on a site, odd jobs at the yard. */
export const dayWork = (a: Agent, b: Building) => (a.at !== b.id ? 1.1 : 0.45);
/** One hour of danger. True when somebody got hurt: the site closes until the inspector has been. */
export function onAccident(w: World, c: City, b: Building, s: Site): boolean {
  if (!w.rng.chance(0.00055 * Math.sqrt(s.crew) * s.risk)) return false;
  const f = firmOf(w, s.firm),
    crew = f ? staffOf(w, f).map((i) => w.agents.get(i)!) : [],
    a = crew.find((q) => q.at === b.id) ?? (crew.length ? w.rng.pick(crew) : undefined),
    grave = w.rng.chance(0.3);
  if (f) {
    f.hurt++;
    f.rep = clamp(f.rep - (grave ? 8 : 4));
    f.fund -= grave ? 220 : 60;
    f.note = 'Un accident du travail : l’inspection est passée';
  }
  if (a) {
    a.need.health = clamp(a.need.health - (grave ? w.rng.range(30, 55) : w.rng.range(8, 22)), 5);
    remember(w, a, 'Tombé·e d’un échafaudage', -16);
    if (a.at === b.id) call(w, c, 'work', { b, who: a });
  }
  w.say(c.id, 'city', `Accident sur un chantier de ${c.name}${a ? ` : ${w.name(a)} blessé·e` : ''}, travaux arrêtés`, {
    x: b.x,
    y: b.y,
    ...(a && { who: a.id }),
  });
  return true;
}
/** The keys are handed over: the bill, the reputation, and what was done too fast. */
export function onDone(w: World, c: City, b: Building, s: Site) {
  const f = firmOf(w, s.firm),
    late = w.tick - s.plan > 6 * TICKS_PER_HOUR,
    sloppy = w.rng.chance(0.1 * s.risk * s.risk);
  if (sloppy) b.wear = Math.max(b.wear, Math.round(w.rng.range(8, 20)));
  if (!f) return;
  f.sites = f.sites.filter((i) => i !== b.id);
  const turn = s.m * { new: 1, raise: 0.8, fix: 0.6, wing: 0.4, gear: 0.35, mend: 0.25 }[s.k],
    price = 40 + PAY * Math.min(turn, 8 + turn * 0.3) * (late ? 0.85 : 1);
  f.done++;
  f.fund += price * 0.82;
  c.leases += price * 0.18;
  if (late) f.late++;
  f.rep = clamp(f.rep + (late ? -3 : ((100 - f.rep) / 100) * 3) - (sloppy ? 5 : 0));
  f.note = `${closes(s.k) ? 'A livré' : 'A terminé'} : ${BUILDINGS[b.type].name.toLowerCase()}${late ? ', en retard' : sloppy ? ', malfaçons' : ''}`;
}

// --- Life of a firm ------------------------------------------------------------------------------------
function close(w: World, f: Firm) {
  scrap(w, f.id);
  w.builders = w.builders.filter((q) => q !== f);
  for (const id of f.sites) {
    const b = w.buildings.get(id);
    if (b?.site?.firm === f.id) {
      b.site.firm = 0;
      award(w, w.cities[f.city], b, b.site);
    }
  }
  const base = w.buildings.get(f.base);
  if (base?.look !== YARD) return;
  base.look = 0;
  w.dirtyBuildings.add(base.id);
  retrain(w, base);
}
/** The same people, with the trades of the new business. */
function retrain(w: World, b: Building) {
  for (const id of [...b.work]) {
    const a = w.agents.get(id);
    if (!a) continue;
    const boss = b.owner === id;
    a.title = '';
    setJob(w, a, b);
    if (boss) b.owner = id;
  }
}
export function buildersDaily(w: World) {
  for (const f of [...w.builders]) {
    const c = w.cities[f.city],
      b = w.buildings.get(f.base);
    f.sites = f.sites.filter((i) => w.buildings.get(i)?.site?.firm === f.id);
    if (!c.founded || !b || b.dead || b.city !== c.id || b.type !== 'ind') {
      close(w, f);
      continue;
    }
    // The till of the workshop pays the wages; the firm makes up for the quiet weeks.
    f.fund -= f.n * RUN;
    if (b.cash < 40 && f.fund > 0) {
      const v = Math.min(f.fund, 60 - b.cash);
      f.fund -= v;
      b.cash += v;
    }
    const boss = w.agents.get(f.who);
    if (boss && f.fund > SET * 3) {
      const v = (f.fund - SET * 3) * 0.05;
      boss.money += v;
      f.fund -= v;
    }
    f.rep += (55 - f.rep) * 0.004;
    if (f.fund > SET * 1.6 && f.n < 4 && f.sites.length >= room(f) - 1) {
      f.fund -= SET;
      f.n++;
      f.note = 'Achète une grue et des camions';
    }
    f.red = f.fund < 0 ? f.red + 1 : 0;
    if (f.red <= 6) continue;
    if (f.n > 1) {
      f.n--;
      f.red = 0;
      f.fund += SET * 0.5;
      f.note = 'Revend une partie de ses machines';
    } else {
      close(w, f);
      w.say(c.id, 'economy', `${f.name} dépose le bilan : carnet de commandes vide`, { x: b.x, y: b.y });
      if (boss) remember(w, boss, 'Mon entreprise n’a pas survécu', -18);
    }
  }
  for (const c of w.cities) if (c.founded) venture(w, c);
}
/** Somebody with a workshop and a taste for concrete. The trade nobody practises here yet comes first. */
function venture(w: World, c: City) {
  const mine = firmsOf(w, c.id),
    r = w.rng;
  if (c.pop < 70 || mine.length >= Math.min(MAX_BUILDERS, 1 + Math.floor(c.pop / 280)) || !r.chance(0.07)) return;
  if (mine.length && !mine.every((f) => f.sites.length)) return;
  const garages = new Set(w.haulers.map((h) => h.base)),
    shops = w
      .of(c.id, 'ind')
      .filter(
        (b) =>
          b.on &&
          !b.dead &&
          b.lv === 1 &&
          b.n === 1 &&
          !b.look &&
          !b.site &&
          b.road >= 0 &&
          b.work.length > 1 &&
          !garages.has(b.id),
      );
  // A town does not turn its only workshop into a yard.
  if (shops.length < 2) return;
  const base = shops[r.int(0, shops.length - 1)],
    boss = w.agents.get(base.owner) ?? w.agents.get(base.work[0]),
    skill = SKILL_KEYS.find((k) => !mine.some((f) => f.skill === k)) ?? 'house',
    used = new Set(mine.map((f) => f.hue)),
    hues = HAUL_HUES.map((_, i) => i).filter((i) => !used.has(i)),
    f: Firm = {
      id: 1 + w.builders.reduce((m, q) => Math.max(m, q.id), 0),
      city: c.id,
      name: `${r.pick(SKILLS[skill].first)} ${boss?.last ?? c.name}`,
      hue: r.pick(hues),
      skill,
      base: base.id,
      n: 1,
      rep: r.int(48, 66),
      fund: 500,
      done: 0,
      late: 0,
      hurt: 0,
      who: boss?.id ?? 0,
      red: 0,
      sites: [],
      note: 'Cherche ses premiers chantiers',
    };
  base.look = YARD;
  base.born = w.day;
  w.builders.push(f);
  retrain(w, base);
  w.dirtyBuildings.add(base.id);
  if (boss) remember(w, boss, 'Ma propre entreprise de construction', 16);
  w.say(c.id, 'economy', `${f.name} ouvre à ${c.name} : ${SKILLS[skill].name.toLowerCase()}`, { x: base.x, y: base.y });
}

// --- Mayors and deputies ---------------------------------------------------------------------------------
/** How a mayor runs the works of the town: a rule that looks like them, and a hand when a site stands still. */
export function foreman(w: World, c: City, p: { honest: number; skill: number; social: number }, reserve: number) {
  if (w.rng.chance(0.05)) {
    const rule: Tender =
      c.money < 1500
        ? 'cheap'
        : p.honest < 30
          ? 'local'
          : p.social > 60 && firmsOf(w, c.id).length
            ? 'local'
            : c.money > 25000 && p.skill > 60
              ? 'fast'
              : 'sure';
    if (rule !== c.tender) apply(w, c, { k: 'tender', rule });
  }
  for (const b of w.of(c.id, 'hall').length ? w.buildings.values() : []) {
    const s = b.site;
    if (!s || b.city !== c.id || !isPublic(b) || s.wait !== 'mat') continue;
    if (w.tick - s.since < (110 - p.skill) * 2 || c.money < reserve * 0.5 + 1200) continue;
    apply(w, c, { k: 'site', id: b.id, do: 'rush' });
    return;
  }
}
export const buildersDTO = (w: World): BuilderDTO[] =>
  w.builders.map((f) => {
    const boss = w.agents.get(f.who);
    return {
      id: f.id,
      city: f.city,
      name: f.name,
      hue: f.hue,
      skill: f.skill,
      base: f.base,
      staff: staffOf(w, f).length,
      n: f.n,
      at: parkedAt(w, f),
      rep: Math.round(f.rep),
      fund: Math.round(f.fund / 50) * 50,
      done: f.done,
      late: f.late,
      hurt: f.hurt,
      jobs: f.sites.length,
      boss: boss ? w.name(boss) : '',
      note: f.note,
    };
  });
