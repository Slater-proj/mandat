/**
 * Objectives of the players: the campaign and its choices, the challenges and their clock, the ambitions.
 * Nothing here cheats: a chapter moves on because the city really has what it asks for, and a choice changes the same
 * things a crisis would (money, evidence, trust, the river, the mafia).
 */

import {
  type Aim,
  CAMPAIGNS,
  CHAPTERS,
  type Command,
  ENDURE,
  type EndingId,
  FEAT_KEYS,
  type FeatId,
  featOf,
  HOLD,
  isCampaign,
  MAP,
  type Mark,
  type Metric,
  type Part,
  POWERS_FAR,
  PROOF,
  type QuestDTO,
  SCENARIO_KEYS,
  SCENARIOS,
  type ScenarioId,
  type WrathId,
} from '@mandat/shared';
import { no, ok, type Result } from './commands.ts';
import { shareOf } from './concrete.ts';
import { fame } from './crafts.ts';
import { owed, revenue } from './finance.ts';
import { ignite, igniteTree } from './fire.ts';
import { connect, expand, place } from './governor.ts';
import { quake } from './hazards.ts';
import { knowsVein, veinUnder } from './minerals.ts';
import { household, isAdult, mark, moveCity, remember } from './people.ts';
import { homestead } from './pioneers.ts';
import { newDeputy } from './politics.ts';
import { threaten } from './powers.ts';
import { clamp } from './rng.ts';
import { whisper } from './rumours.ts';
import { might } from './war.ts';
import type { Agent, City, Player, Quest, World } from './world.ts';
import { brew } from './wrath.ts';

/** A challenge begins once the town is alive: nobody can fail with an empty map. */
const ALIVE = 60;
/** Days between two blows in the endurance challenge. */
const BLOW = 6;
/** A chapter lasts at least this long, even in a city that already has everything. */
const BREATH = 2;

// --- Measuring ------------------------------------------------------------------------------------
/** What an aim looks at. Not a number when the player has no city: no comparison holds then. */
export function measure(w: World, p: Player, m: Metric): number {
  if (m === 'home') return p.house.tier;
  if (m === 'medals') return SCENARIO_KEYS.filter((k) => k !== 'story' && p.medals[k]).length;
  if (m === 'mayor') return p.city >= 0 ? 1 : 0;
  const c = w.cities[p.city];
  if (!c) return Number.NaN;
  if (m.startsWith('b:')) return w.of(c.id, m.slice(2) as never).filter((b) => b.ready <= w.tick && !b.dead).length;
  switch (m) {
    case 'jobless':
      return c.adults ? 100 * (1 - c.employed / Math.max(1, c.adults - c.seniors)) : 100;
    case 'health':
      return c.cover.health ?? 0;
    case 'smoke':
      return c.pollution;
    case 'mafia':
      return c.mafia.power;
    case 'power':
      return c.power[1] ? 100 * (c.power[0] / c.power[1] - 1) : c.power[0] ? 100 : 0;
    case 'tech':
      return c.tech.done.length;
    // Borrowed money is not money raised.
    case 'money':
      return c.money - owed(c);
    case 'terms':
      return c.mandate;
    case 'allies':
      return c.allies.length;
    case 'land':
      return shareOf(c);
    case 'exports':
      return (c.income['Ventes de ressources'] ?? 0) + (c.income.Concessions ?? 0);
    case 'might':
      return might(w, c.id);
    case 'veins':
      return w.veins.filter((v) => knowsVein(c, v)).length;
    case 'digs':
      return (['mine', 'well', 'rig'] as const).flatMap((t) => w.of(c.id, t)).filter((b) => b.on && veinUnder(w, b))
        .length;
    case 'plants':
      return PLANTS.flatMap((t) => w.of(c.id, t)).filter((b) => b.on && b.work.length).length;
    case 'reach':
      return c.allies.length + w.lost.filter((q) => q.why === 'absorbed' && q.by === c.name).length;
    // Counted since the campaign began.
    case 'kept':
    case 'stood':
    case 'endured':
      return c[m] - (p.quest?.base[m] ?? 0);
    default:
      return c[m as 'pop' | 'money' | 'trust' | 'mood' | 'crime' | 'homeless' | 'river' | 'bio'];
  }
}
/** Same rounding as on screen: 55 % displayed is 55 % reached. */
export const met = (w: World, p: Player, a: Aim, goal = a.v) => {
  const v = Math.round(measure(w, p, a.m));
  return a.less ? v <= goal : v >= goal;
};
const PLANTS = ['steelworks', 'refinery', 'chipworks', 'carworks'] as const;
const aimsOf = (q: Quest): Aim[] =>
  q.list.length ? q.list : q.id === 'story' ? (CHAPTERS[q.step]?.aims ?? []) : SCENARIOS[q.id].aims;
const goalsFor = (w: World, p: Player, id: ScenarioId) =>
  SCENARIOS[id].aims.map((a) => (a.grow ? Math.max(a.v, Math.round(measure(w, p, a.m) * a.grow) || 0) : a.v));

// --- Cast -----------------------------------------------------------------------------------------
const ROLE: Record<Part, { score: (w: World, a: Agent) => number; note: string }> = {
  press: {
    score: (w, a) => (w.age(a) < 60 ? a.tr.hon + a.tr.soc * 0.6 + a.edu * 14 : 0),
    note: 'Enquête sur l’usine Vauclair',
  },
  doc: {
    score: (w, a) => a.edu * 25 + a.tr.con * 0.4 + (w.buildings.get(a.job)?.type === 'clinic' ? 200 : 0),
    note: 'A donné l’alerte dans l’affaire des fûts',
  },
  old: { score: (w, a) => w.age(a), note: 'A rapporté la clé de l’usine Vauclair' },
};
/** The person who plays a part. Someone else takes over when they die, leave, or go to prison. */
function cast(w: World, c: City, q: Quest, k: Part): Agent | null {
  const now = w.agents.get(q.cast[k] ?? 0);
  if (now && now.city === c.id && !now.jail) return now;
  const taken = new Set([...Object.values(q.cast), c.deputy.agent, c.boss]),
    pool = [...w.people(c.id)].filter((a) => isAdult(w, a) && !a.jail && !a.way && !a.gang && !taken.has(a.id));
  let best: Agent | null = null,
    top = -1;
  for (const a of pool) {
    const s = ROLE[k].score(w, a);
    if (s > top) {
      top = s;
      best = a;
    }
  }
  if (!best) return null;
  if (q.cast[k] && k === 'press')
    w.say(c.id, 'life', `${w.name(best)} reprend l’enquête sur l’usine Vauclair`, { who: best.id });
  q.cast[k] = best.id;
  mark(w, best, ROLE[k].note);
  return best;
}

// --- Choices --------------------------------------------------------------------------------------
interface Choice {
  proof?: number;
  cost?: number;
  /** Mood of the city, evidence against the town hall, mafia, reputation of the mayor. */
  boost?: number;
  dirt?: number;
  mafia?: number;
  fame?: number;
  act?: (w: World, c: City, p: Player, q: Quest) => void;
}
const alarm = (w: World, c: City, q: Quest) => {
  const a = cast(w, c, q, 'doc');
  if (a) whisper(w, c, 'water', a);
};
const CHOICES: Record<Mark, Choice> = {
  kept: { proof: 1 },
  public: { proof: 1, boost: 3, mafia: 2 },
  burnt: {},
  open: { proof: 2, boost: 2, mafia: 3 },
  patient: { proof: 1 },
  closed: {
    dirt: 5,
    boost: -2,
    mafia: -3,
    act: (w, c, p, q) => {
      const a = cast(w, c, q, 'press');
      if (!a) return;
      a.trust = clamp(a.trust - 40);
      remember(w, a, `${p.name} m’a fermé la porte des archives`, -24);
    },
  },
  dug: {
    proof: 2,
    cost: 9000,
    boost: 3,
    fame: 3,
    act: (_w, c) => {
      c.river = clamp(c.river + 22);
    },
  },
  concrete: { cost: 1500, dirt: 8, act: (w, c, _p, q) => alarm(w, c, q) },
  sample: { proof: 3, boost: -2, act: (w, c, _p, q) => alarm(w, c, q) },
  sold: {
    proof: -2,
    dirt: 12,
    mafia: 4,
    act: (_w, c) => {
      c.money += 25000;
    },
  },
  refused: { proof: 1, boost: 3, mafia: 8, fame: 4 },
  trap: { proof: 3, dirt: 4, mafia: 4 },
  probe: { proof: 2, cost: 3500, mafia: -6 },
  guard: { proof: 1, cost: 2000, fame: 2 },
  lie: { proof: -1, dirt: 6, boost: 1 },
  oath: { proof: 3 },
  council: { proof: 2, boost: 4, mafia: 3 },
  exiled: {
    proof: -1,
    cost: 3000,
    dirt: 4,
    act: (w, c, _p, q) => {
      const a = w.agents.get(q.cast.old ?? 0),
        to = w.cities.find((o) => o.founded && o.id !== c.id);
      if (a && to) {
        mark(w, a, `A quitté ${c.name} en emportant un secret`);
        moveCity(w, household(w, a), to);
      }
    },
  },
  testify: {
    proof: 1,
    boost: 2,
    act: (_w, c, p, q) => {
      if (p.reputation >= 45) q.proof++;
      // The other side read the accounts too.
      if (q.marks.includes('sold')) c.dirt = clamp(c.dirt + 10);
    },
  },
  judges: {},
  deal: {
    dirt: 15,
    act: (_w, c) => {
      c.money += 40000;
    },
  },
};
/** What happens in town when a chapter opens. */
const OPENING: Record<number, (w: World, c: City, q: Quest) => void> = {
  2: (_w, c) => {
    c.river = Math.max(12, c.river - 38);
  },
  4: (w, c, q) => {
    if (q.marks.includes('closed')) q.proof -= 2;
    const hall = w.of(c.id, 'hall')[0] ?? c,
      near = [...w.of(c.id, 'com'), ...w.of(c.id, 'res')]
        .filter((b) => !b.dead)
        .sort((a, b) => Math.hypot(a.x - hall.x, a.y - hall.y) - Math.hypot(b.x - hall.x, b.y - hall.y))[0];
    if (near) ignite(w, near);
  },
};
const ENDS: Record<EndingId, Omit<Choice, 'cost' | 'proof'> & { news: string }> = {
  justice: {
    boost: 10,
    mafia: -25,
    fame: 15,
    news: 'L’héritier Vauclair est condamné : quatre cents noms retrouvés',
    act: (_w, c) => {
      c.money += 30000;
    },
  },
  doubt: { boost: 4, fame: 5, news: 'Affaire Vauclair : relaxe au tribunal, des fleurs sur le terrain de l’usine' },
  ashes: { boost: -6, fame: -4, news: 'Affaire Vauclair : le dossier est classé' },
  silence: { fame: -6, news: 'Affaire Vauclair : un accord dont personne ne publie les termes' },
};
function effect(w: World, c: City, p: Player, q: Quest, x: Choice) {
  c.money -= x.cost ?? 0;
  c.boost += x.boost ?? 0;
  c.dirt = clamp(c.dirt + (x.dirt ?? 0));
  c.mafia.power = clamp(c.mafia.power + (x.mafia ?? 0));
  p.reputation = clamp(p.reputation + (x.fame ?? 0));
  q.proof += x.proof ?? 0;
  x.act?.(w, c, p, q);
}
const verdict = (q: Quest): EndingId =>
  q.marks.includes('deal') ? 'silence' : q.proof >= PROOF.won ? 'justice' : q.proof >= PROOF.known ? 'doubt' : 'ashes';

/**
 * What a campaign pays (money, fame) is due once per town and per chapter: dropping it to start over must not pay twice.
 * Returns true the first time only.
 */
const giftKey = (p: Player, q: Quest) => `gift:${p.id}:${q.id}`;
const paidSteps = (c: City, p: Player, q: Quest) => c.cool[giftKey(p, q)] ?? 0;
function firstTime(c: City, p: Player, q: Quest): boolean {
  if (paidSteps(c, p, q) > q.step) return false;
  c.cool[giftKey(p, q)] = q.step + 1;
  return true;
}

// --- Commands of the player -------------------------------------------------------------------------
export function questAct(w: World, p: Player, m: Extract<Command, { k: 'quest' | 'scene' }>): Result {
  if (p.mode === 'watch' || p.mode === 'god') return no('Il faut une vie en ville pour cela');
  if (m.k === 'scene') return answer(w, p, m.choice);
  if (!m.id) {
    const q = p.quest;
    if (!q) return no('Aucune partie en cours');
    // The region paid for a town that grows: who gives up hands the advance back.
    const c = w.cities[p.city];
    if (q.id === 'rush' && q.start >= 0 && !q.ending && c?.id === q.city) c.money -= ADVANCE;
    p.quest = null;
    return ok('Vous refermez le dossier. Il restera dans le tiroir.');
  }
  return begin(w, p, m.id as ScenarioId);
}
export function begin(w: World, p: Player, id: ScenarioId): Result {
  const s = SCENARIOS[id],
    c = w.cities[p.city];
  if (p.quest) return no('Terminez ou abandonnez d’abord votre partie en cours');
  if (s.citizen && c) return no('Ce défi se joue sans mairie');
  if (!s.citizen && !c) return no('Il faut être maire pour cela');
  // From nothing means from nothing: a town that already lives has another story to tell.
  const lone = id === 'pioneer';
  if (lone && (c.pop > 12 || w.of(c.id, 'res').length > 2)) return no('« Partir de rien » se joue sur un terrain vide');
  const story = id === 'story',
    acts = isCampaign(id) || id === 'horizon';
  p.quest = {
    id,
    city: p.city,
    start: story || acts || lone || s.citizen ? w.day : -1,
    since: w.day,
    step: 0,
    scene: story || acts,
    marks: [],
    cast: {},
    proof: 0,
    goals: goalsFor(w, p, id),
    list: [],
    base: c ? { kept: c.kept, stood: c.stood, endured: c.endured } : {},
    held: 0,
    ending: '',
    medal: 0,
  };
  if (acts) p.quest.list = isCampaign(id) ? CAMPAIGNS[id][0].aims : horizon(w, p, c);
  // An empty site gets a first district, the same as any neighbouring city at its foundation.
  if (lone) {
    homestead(w, c);
    connect(w, c);
    newDeputy(w, c);
  } else if (c && !story && c.pop < 20 && !w.of(c.id, 'res').length) {
    const cash = Math.max(c.money, 25000);
    c.money = 1e6;
    connect(w, c);
    for (const z of [0, 2, 1, 0]) expand(w, c, z);
    for (const t of ['wind', 'wind', 'water'] as const) place(w, c, t, { reserve: 0 });
    c.money = cash;
  }
  return ok(
    !acts && !story && !lone && !s.citizen && c.pop < ALIVE ? `Le défi commencera à ${ALIVE} habitants` : s.start,
  );
}
function answer(w: World, p: Player, choice: number): Result {
  const q = p.quest;
  if (!q) return no('Aucune partie en cours');
  if (q.ending) {
    p.quest = null;
    return ok('');
  }
  // An act is read, not answered.
  if (q.list.length && q.scene) {
    q.scene = false;
    q.since = w.day;
    return ok('');
  }
  const c = w.cities[p.city],
    s = q.id === 'story' && q.scene ? CHAPTERS[q.step].choices[choice] : undefined;
  if (!s || !c) return no('Rien à décider pour l’instant');
  const x = CHOICES[s.mark];
  if (x.cost && c.money < x.cost) return no(`Il faut ${x.cost.toLocaleString('fr-FR')} €`);
  q.marks.push(s.mark);
  q.scene = false;
  q.since = w.day;
  const cash = c.money,
    fresh = firstTime(c, p, q);
  effect(w, c, p, q, x);
  if (fresh) fame(w, p, 40);
  else if (c.money > cash) {
    c.money = cash;
    return ok('Cette somme, la ville l’a déjà touchée la première fois');
  }
  return ok('Votre choix restera dans les mémoires');
}

// --- Day after day ----------------------------------------------------------------------------------
/** What the region pays up front to the town that grows fastest. */
const ADVANCE = 15000;
const SETUP: Partial<Record<ScenarioId, (w: World, c: City) => void>> = {
  debt: (_w, c) => {
    c.money = Math.min(c.money, -14000);
  },
  godfather: (w, c) => {
    c.mafia.power = 65;
    const l = [...w.people(c.id)]
      .filter((a) => isAdult(w, a) && w.age(a) < 40 && !a.gang && !a.jail && !a.way && a.id !== c.deputy.agent)
      .sort((a, b) => b.tr.agr - a.tr.agr);
    for (const [n, name] of ['Les Clés', 'La Consigne'].entries()) {
      const crew = l.slice(n * 4, n * 4 + 4),
        h = w.buildings.get(crew[0]?.home ?? 0);
      if (!h || c.gangs.some((g) => g.name === name)) continue;
      const g = { id: w.id(), name, x: h.x, y: h.y, power: 35, members: crew.map((a) => a.id) };
      c.gangs.push(g);
      for (const a of crew) {
        a.gang = g.id;
        mark(w, a, `A rejoint ${name}`);
      }
    }
  },
  lungs: (w, c) => {
    const cash = c.money;
    c.money = 1e6;
    let n = w.of(c.id, 'coal').length;
    for (let i = 0; i < 4 && n < 2; i++) if (place(w, c, 'coal', { reserve: 0 })) n++;
    c.money = cash;
    for (const b of w.of(c.id, 'coal')) b.ready = Math.min(b.ready, w.tick);
    if (n) for (const b of [...w.of(c.id, 'wind')]) w.removeBuilding(b);
  },
  rush: (_w, c) => {
    c.money += ADVANCE;
  },
};
/** Nature strikes the city of the endurance challenge, a little harder each time. */
function blow(w: World, c: City, nth: number) {
  const r = w.rng,
    hit = r.pick(
      [...w.of(c.id, 'res'), ...w.of(c.id, 'com'), ...w.of(c.id, 'off'), ...w.of(c.id, 'ind')].filter((b) => !b.dead),
    );
  if (!hit) return;
  if (nth % 4 === 3)
    quake(w, clamp(hit.x + r.int(-9, 9), 3, MAP - 4), clamp(hit.y + r.int(-9, 9), 3, MAP - 4), 0.3 + nth * 0.03);
  else {
    w.fx.push({ k: 'bolt', x: hit.x, y: hit.y, r: 1 });
    ignite(w, hit);
    for (let i = 0; i < 3 + nth; i++)
      igniteTree(w, clamp(hit.y + r.int(-12, 12), 0, MAP - 1) * MAP + clamp(hit.x + r.int(-12, 12), 0, MAP - 1));
    w.say(c.id, 'weather', `La foudre tombe sur ${c.name}`, { x: hit.x, y: hit.y, big: true });
  }
}
function finish(w: World, p: Player, q: Quest, won: boolean) {
  const s = SCENARIOS[q.id],
    t = w.day - q.start,
    c = w.cities[p.city >= 0 ? p.city : p.home];
  q.ending = won ? 'won' : 'lost';
  q.scene = true;
  if (!won) return;
  q.medal = s.days ? 1 + s.days.findIndex((d) => t <= d) : 1 + [70, 58, 0].findIndex((v) => (c?.trust ?? 0) >= v);
  // A medal counts once, and a better one for the difference: a town that has everything must not win it every week.
  const old = p.medals[q.id],
    worth = [0, 150, 100, 60];
  if (!old || q.medal < old) {
    fame(w, p, (worth[q.medal] ?? 0) - (worth[old ?? 0] ?? 0));
    p.medals[q.id] = q.medal;
    p.reputation = clamp(p.reputation + (old ? 2 * (old - q.medal) : 10 - q.medal * 2));
  }
  if (c?.founded) w.say(c.id, 'politics', `${p.name} relève le défi « ${s.name} »`, { big: true });
}
function challengeDaily(w: World, p: Player, q: Quest) {
  const s = SCENARIOS[q.id],
    c = w.cities[p.city];
  if (!s.citizen && !c) return finish(w, p, q, false);
  if (q.start < 0) {
    if (c.pop < ALIVE) return;
    q.start = w.day;
    SETUP[q.id]?.(w, c);
    q.goals = goalsFor(w, p, q.id);
    w.say(c.id, 'politics', `${c.name} : ${s.start}`, { big: true });
    return;
  }
  const t = w.day - q.start,
    good = s.aims.every((a, i) => met(w, p, a, q.goals[i]));
  if (q.id === 'storms') {
    if (t && t % BLOW === 0 && t < ENDURE) blow(w, c, t / BLOW);
    if (t >= ENDURE) finish(w, p, q, good);
    return;
  }
  q.held = good ? q.held + 1 : 0;
  if (q.held >= (s.citizen ? 1 : HOLD)) finish(w, p, q, true);
  else if (t >= s.days![2]) finish(w, p, q, false);
}
/** Aims written for the city as it is today: three things a little further than where it stands. */
export function horizon(w: World, p: Player, c: City): Aim[] {
  const r = w.rng,
    now = (m: Metric) => Math.round(measure(w, p, m)) || 0,
    step = (v: number, k: number, unit: number) => Math.ceil((v * k) / unit) * unit,
    full = c.pop > w.opts.people * 0.8,
    n = (v: number) => v.toLocaleString('fr-FR'),
    up = (m: Metric, v: number, text: string, unit?: '%' | '€'): Aim => ({ m, v, text, ...(unit ? { unit } : {}) }),
    down = (m: Metric, v: number, text: string, unit?: '%'): Aim => ({
      m,
      v,
      less: true,
      text,
      ...(unit ? { unit } : {}),
    }),
    pool: Aim[] = [];
  const add = (ok: boolean, a: Aim) => ok && pool.push(a);
  const people = step(Math.max(60, c.pop), 1.15, 10),
    cash = step(Math.max(20000, now('money')), 1.3, 5000),
    sales = step(Math.max(400, now('exports')), 1.25, 100),
    force = step(Math.max(8, now('might')), 1.3, 1),
    land = Math.floor(now('land') + 2);
  add(!full, up('pop', people, `${n(people)} habitants`));
  add(true, up('money', cash, `${n(cash)} € en caisse`, '€'));
  add(c.pop > 150, up('exports', sales, `Exporter pour ${n(sales)} € par jour`, '€'));
  add(c.pop > 300, up('might', force, `Une armée de force ${force}`));
  add(land <= 90, up('land', land, `Tenir ${land} % de la carte`, '%'));
  add(c.mood < 70, up('mood', Math.round(c.mood) + 4, `${Math.round(c.mood) + 4} % d’humeur`, '%'));
  add(c.trust < 72, up('trust', Math.round(c.trust) + 4, `${Math.round(c.trust) + 4} % de confiance`, '%'));
  add(c.bio < 68, up('bio', Math.round(c.bio) + 5, `${Math.round(c.bio) + 5} % de biodiversité`, '%'));
  add(c.river < 85, up('river', Math.round(c.river) + 7, `Rivière propre à ${Math.round(c.river) + 7} %`, '%'));
  add(
    c.pollution > 9,
    down('smoke', Math.round(c.pollution * 0.82), `Pollution sous ${Math.round(c.pollution * 0.82)}`),
  );
  add(c.crime > 12, down('crime', Math.round(c.crime * 0.8), `Criminalité sous ${Math.round(c.crime * 0.8)} %`, '%'));
  add(
    now('jobless') > 7,
    down('jobless', Math.round(now('jobless') * 0.75), `Chômage sous ${Math.round(now('jobless') * 0.75)} %`, '%'),
  );
  add(c.linked && c.pop > 120, up('kept', 1, 'Honorer un contrat étranger jusqu’au bout'));
  add(w.opts.wrath > 0, up('endured', 1, 'Traverser la prochaine catastrophe'));
  // Never three aims of growth: a city is more than a curve.
  return r.shuffle(pool).slice(0, 3);
}
/** What the world throws at the city when an act needs it. Waits a few days, and lets chance do it first. */
const SKIES: Partial<Record<number, WrathId>> = { 1: 'hurricane', 2: 'deluge', 3: 'scorch', 4: 'freeze' };
function stir(w: World, p: Player, q: Quest, c: City) {
  if (w.day - q.since < 4 || q.scene) return;
  if (q.id === 'wildsky' && SKIES[q.step] && !w.wrath && measure(w, p, 'endured') < q.step) brew(w, SKIES[q.step]!, c);
  if (q.id === 'empire' && q.step === 3 && !w.threat && measure(w, p, 'stood') < 1)
    threaten(w, c, POWERS_FAR.length - 1);
}
function actsDaily(w: World, p: Player, q: Quest) {
  const c = w.cities[p.city];
  if (!c) return;
  q.city = c.id;
  stir(w, p, q, c);
  if (q.scene) return;
  q.held = q.list.every((a) => met(w, p, a)) ? q.held + 1 : 0;
  if (!q.held || w.day - q.since < BREATH) return;
  q.held = 0;
  q.since = w.day;
  const l = isCampaign(q.id) ? CAMPAIGNS[q.id] : null;
  if (!l || firstTime(c, p, q)) {
    c.money += l ? l[q.step].gift : Math.round(revenue(c) * 1.2);
    fame(w, p, 40);
  }
  if (l && q.step + 1 >= l.length) return finish(w, p, q, true);
  q.step++;
  q.scene = true;
  if (l) q.list = l[q.step].aims;
  else {
    q.base = { kept: c.kept, stood: c.stood, endured: c.endured };
    q.list = horizon(w, p, c);
    if (q.step % 5 === 0) w.say(c.id, 'politics', `${c.name} franchit son ${q.step}e horizon`, { big: true });
  }
}
function storyDaily(w: World, p: Player, q: Quest) {
  const c = w.cities[p.city];
  // Between two town halls, the story waits.
  if (!c) return;
  q.city = c.id;
  const s = CHAPTERS[q.step];
  if (s.who && s.who !== 'deputy' && s.who !== 'heir') cast(w, c, q, s.who);
  if (q.scene) return;
  q.held = s.aims.every((a) => met(w, p, a)) ? q.held + 1 : 0;
  if (!q.held || w.day - q.since < BREATH) return;
  q.held = 0;
  q.since = w.day;
  q.scene = true;
  if (q.step + 1 < CHAPTERS.length) {
    q.step++;
    for (const k of ['press', 'doc', 'old'] as const) if (q.step >= { press: 1, doc: 2, old: 5 }[k]) cast(w, c, q, k);
    OPENING[q.step]?.(w, c, q);
    w.say(c.id, 'politics', `Affaire Vauclair : ${CHAPTERS[q.step].title.toLowerCase()}`, { big: true });
    return;
  }
  const e = verdict(q),
    { news, ...x } = ENDS[e];
  q.ending = e;
  q.medal = 1 + (['justice', 'doubt', 'ashes', 'silence'] as const).indexOf(e);
  const cash = c.money,
    again = p.medals.story === 1;
  p.medals.story = Math.min(p.medals.story ?? 9, q.medal);
  effect(w, c, p, q, x);
  // The reward of the state is paid once.
  if (again) c.money = Math.min(c.money, cash);
  if (e === 'justice' || e === 'doubt') earn(w, p, 'truth');
  w.say(c.id, 'politics', news, { big: true });
}
function earn(w: World, p: Player, id: FeatId) {
  if (p.feats.includes(id)) return;
  p.feats.push(id);
  fame(w, p, 50);
  p.reputation = clamp(p.reputation + 1);
  const c = w.cities[p.city];
  if (c) w.say(c.id, 'politics', `${c.name} : ${featOf(id).name.toLowerCase()}, une ambition de ${p.name} se réalise`);
}
/** Ambitions of a person, whatever their office. */
const OWN = new Set<FeatId>(['dream', 'medal']);
/** `online`: is this player connected? The clock of a challenge stops while they are away. */
export function questsDaily(w: World, online: (p: Player) => boolean) {
  for (const p of w.players) {
    if (p.mode === 'watch' || p.mode === 'god' || p.fresh) continue;
    const done = (id: FeatId) => featOf(id).aims.length > 0 && featOf(id).aims.every((a) => met(w, p, a));
    // What a town had before its new mayor is not their work. It counts again once lost and won back.
    if (p.took !== p.city) {
      p.took = p.city;
      p.bequest = p.city < 0 ? [] : FEAT_KEYS.filter((id) => !p.feats.includes(id) && !OWN.has(id) && done(id));
    } else p.bequest = p.bequest.filter(done);
    // Nor does the work of the deputy while nobody is at the desk.
    if (online(p))
      for (const id of FEAT_KEYS)
        if (!p.feats.includes(id) && !p.bequest.includes(id) && (p.city >= 0 || OWN.has(id)) && done(id))
          earn(w, p, id);
    const q = p.quest;
    if (!q || q.ending) continue;
    if (q.id === 'story') storyDaily(w, p, q);
    else if (q.list.length) {
      if (online(p)) actsDaily(w, p, q);
    } else if (online(p)) challengeDaily(w, p, q);
    else if (q.start >= 0) q.start++;
  }
}

// --- For the client -----------------------------------------------------------------------------------
export function questDTO(w: World, p: Player): QuestDTO | null {
  const q = p.quest;
  if (!q) return null;
  const c = w.cities[p.city >= 0 ? p.city : p.home],
    s = SCENARIOS[q.id],
    d = w.agents.get(c?.deputy.agent ?? 0),
    who: QuestDTO['cast'] = {
      deputy: { id: d?.id ?? 0, name: c?.deputy.name ?? '', sex: d?.sex ?? 0, age: d ? w.age(d) : 45 },
    };
  for (const [k, id] of Object.entries(q.cast)) {
    const a = w.agents.get(id);
    if (a) who[k as Part] = { id, name: w.name(a), sex: a.sex, age: w.age(a) };
  }
  const t = Math.max(0, w.day - q.start);
  return {
    id: q.id,
    step: q.step,
    scene: q.scene,
    marks: q.marks,
    cast: who,
    city: c?.name ?? '',
    list: aimsOf(q),
    aims: aimsOf(q).map((a, i) => {
      const goal = q.id === 'story' || q.list.length ? a.v : q.goals[i],
        v = Math.round(measure(w, p, a.m));
      return { now: Number.isFinite(v) ? v : 0, goal, ok: met(w, p, a, goal) };
    }),
    day: q.start < 0 ? 0 : t,
    left: q.id === 'storms' ? ENDURE - t : s.days && q.start >= 0 ? Math.max(0, s.days[2] - t) : -1,
    held: q.held,
    ending: q.ending,
    medal: q.medal,
    paid: !!c && isCampaign(q.id) && paidSteps(c, p, q) > q.step,
    wait: q.start < 0,
  };
}
