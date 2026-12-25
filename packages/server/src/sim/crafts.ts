/**
 * What a city knows how to do. Knowledge comes from people at work, spreads between friendly towns, and rests on a few
 * masters. Money can hurry it along: plans bought abroad, a master lured away. Neighbours play by the same rules.
 */

import {
  type BType,
  BUILDINGS,
  CRAFT_CUT,
  CRAFT_IDS,
  CRAFT_RANKS,
  CRAFT_XP,
  CRAFTS,
  type CraftDTO,
  type CraftId,
  craftLevel,
  FAST,
  FRIEND,
  fameFor,
  HIGH,
  isMarvel,
  MASTERY,
  mayorLevel,
  NEEDS,
  opensAt,
  PRACTICE,
  planPrice,
  poachPrice,
  priceOf,
  TALENTS,
  type TalentId,
  TICKS_PER_DAY,
  talentIssue,
  UNIT_NEEDS,
  UNITS,
  type UnitKind,
} from '@mandat/shared';
import { grudge } from './heritage.ts';
import { lever } from './levers.ts';
import { household, mark, moveCity } from './people.ts';
import { cratesOf } from './plunder.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import type { Agent, City, Player, World } from './world.ts';

export const mayorOf = (w: World, c: City) => (c.player ? w.players.find((p) => p.id === c.player) : undefined);
export const talent = (w: World, c: City, t: TalentId) => !!c.player && !!mayorOf(w, c)?.talents.includes(t);
export const levelOf = (c: City, k: CraftId) => craftLevel(c.crafts[k]);
/** Is learning part of the game here? Gods and sandbox worlds build what they like. */
const open = (w: World) => w.divine || !w.opts.progress;
const need = (k: CraftId, level: number) =>
  `Savoir-faire nécessaire : ${CRAFTS[k].name}, niveau ${level} (${CRAFT_RANKS[level].toLowerCase()})`;
/** What the city must learn before this building, or ''. */
export function lockOf(w: World, c: City, t: BType): string {
  const q = NEEDS[t];
  return !q || open(w) || levelOf(c, q[0]) >= q[1] || cratesOf(w, c, t) ? '' : need(...q);
}
export function unitLock(w: World, c: City, k: UnitKind): string {
  const l = UNIT_NEEDS[k];
  return !l || open(w) || levelOf(c, 'arms') >= l ? '' : need('arms', l);
}
/** Towers and motorways call for seasoned builders. */
export const canRise = (w: World, c: City) => open(w) || levelOf(c, 'build') >= HIGH;
export const canSpeed = (w: World, c: City) => open(w) || levelOf(c, 'build') >= FAST;
/** Price of a building here: practice and address books make it cheaper. */
export function priceHere(w: World, c: City, t: BType, owned = w.of(c.id, t).length): number {
  // Paid for by the operation that brought it.
  if (cratesOf(w, c, t)) return 0;
  const k = PRACTICE[t],
    cut = (k && w.opts.progress ? 1 - CRAFT_CUT * levelOf(c, k) : 1) * (talent(w, c, 'frugal') ? 0.92 : 1);
  const dirty = (BUILDINGS[t].pollution ?? 0) > 0 ? lever(c, 'heavy') : 1;
  return Math.round(priceOf(t, owned) * cut * dirty);
}

// --- Every day ---
export function craftsDaily(w: World, c: City) {
  const work = Object.fromEntries(CRAFT_IDS.map((k) => [k, 0])) as Record<CraftId, number>,
    best: Partial<Record<CraftId, Agent>> = {},
    skill = (a: Agent) => a.edu * 14 + a.tr.con * 0.5 + Math.min(40, w.age(a)) * 0.5;
  for (const b of w.buildings.values()) {
    if (b.city !== c.id || b.dead) continue;
    // A site finished since yesterday: everybody who worked on it learned something.
    if (b.ready > w.tick - TICKS_PER_DAY && b.ready <= w.tick) work.build += 4 + b.n * 3;
    const k = PRACTICE[b.type];
    if (!k || !b.on) continue;
    work[k] += 0.6;
    for (const id of b.work) {
      const a = w.agents.get(id);
      if (!a) continue;
      work[k] += 0.6 + a.edu * 0.2;
      if (!best[k] || skill(a) > skill(best[k])) best[k] = a;
    }
  }
  for (const u of w.units.values()) if (u.city === c.id) work.arms += 1 + u.xp * 0.02;
  const bonus = talent(w, c, 'guild') ? 1.25 : 1;
  for (const k of CRAFT_IDS) {
    const master = keepMaster(w, c, k, best[k]);
    let gain = Math.sqrt(work[k]) * bonus * (master ? 1.3 : 1) * (c.focus === k ? 2 : c.focus ? 0.85 : 1);
    // Good neighbours talk: what one knows ends up known by the other.
    for (const o of w.cities)
      if (o !== c && o.founded && c.relations[o.id] > FRIEND.relation && o.crafts[k] > c.crafts[k])
        gain += Math.min(2, (o.crafts[k] - c.crafts[k]) * 0.004);
    c.gains[k] = Math.round(gain * 10) / 10;
    learn(w, c, k, gain);
  }
}
/** Adds experience, and celebrates what it opens. */
export function learn(w: World, c: City, k: CraftId, v: number) {
  const before = levelOf(c, k);
  c.crafts[k] = Math.round(Math.min(CRAFT_XP[CRAFT_XP.length - 1] * 1.5, c.crafts[k] + v) * 100) / 100;
  for (let l = before + 1; l <= levelOf(c, k); l++) {
    const { buildings, units } = opensAt(k, l),
      // Marvels keep their capitals, and are counted: a dozen names would hide the news.
      wonders = buildings.filter(isMarvel).length,
      list = [
        ...buildings.filter((t) => !isMarvel(t)).map((t) => BUILDINGS[t].name),
        ...units.map((u) => UNITS[u].name),
      ].map((s) => s.toLowerCase());
    if (wonders) list.push(wonders > 1 ? `${wonders} merveilles` : 'une merveille');
    c.boost += 1.5;
    fame(w, mayorOf(w, c), 30 * l);
    if (w.opts.progress)
      w.say(
        c.id,
        'science',
        `${CRAFTS[k].name} : ${c.name} compte désormais des ${CRAFT_RANKS[l].toLowerCase()}${list.length ? `. Nouveau : ${list.join(', ')}` : ''}`,
        { big: l > 1 },
      );
  }
}
/** The best worker of a craft gives it a face. When they go, a pupil takes over, or something is lost. */
function keepMaster(w: World, c: City, k: CraftId, heir?: Agent): Agent | null {
  if (levelOf(c, k) < MASTERY) return null;
  const now = w.agents.get(c.masters[k] ?? 0);
  if (now && now.city === c.id && !now.jail) return now;
  const gone = !!c.masters[k];
  delete c.masters[k];
  if (gone && !heir && !talent(w, c, 'heirs')) {
    // Nobody at the workshop to learn the last secrets. What was already common practice stays.
    c.crafts[k] = Math.max(CRAFT_XP[levelOf(c, k) - 1], c.crafts[k] * 0.92);
    w.say(c.id, 'life', `${CRAFTS[k].name} : le maître est parti sans élève, une partie de son savoir avec lui`);
  }
  if (!heir) return null;
  c.masters[k] = heir.id;
  mark(w, heir, `Maître du savoir-faire « ${CRAFTS[k].name} » de ${c.name}`);
  if (gone) w.say(c.id, 'life', `${w.name(heir)} prend la suite : ${CRAFTS[k].name}`, { who: heir.id });
  return heir;
}

// --- What money can do ---
/** A friend who knows more than we do. */
export const teacher = (w: World, c: City, k: CraftId) =>
  w.cities.find(
    (o) => o.founded && o !== c && c.relations[o.id] >= FRIEND.relation && craftLevel(o.crafts[k]) > levelOf(c, k),
  );
export const plansFor = (w: World, c: City, k: CraftId) =>
  planPrice(c.crafts[k], (talent(w, c, 'haggle') ? 0.75 : 1) * (teacher(w, c, k) ? FRIEND.rate : 1));
export const lureFor = (w: World, c: City, o: City, k: CraftId) =>
  Math.round(poachPrice(levelOf(o, k)) * (talent(w, c, 'haggle') ? 0.75 : 1));
export function craftAct(w: World, c: City, m: { do: 'focus' | 'buy' | 'poach'; id: string; city?: number }): Result {
  if (!(m.id in CRAFTS)) return no('Savoir-faire inconnu');
  const k = m.id as CraftId;
  if (!w.opts.progress) return no('Tout est déjà ouvert dans ce monde');
  if (m.do === 'focus') {
    c.focus = c.focus === k ? '' : k;
    return ok(c.focus ? `Priorité à l’apprentissage : ${CRAFTS[k].name}` : 'Les savoir-faire avancent à parts égales');
  }
  const poor = (n: number) => `Il manque ${Math.round(n - c.money).toLocaleString('fr-FR')} €`;
  if (m.do === 'buy') {
    const price = plansFor(w, c, k),
      friend = teacher(w, c, k);
    if (!price) return no('Il ne reste rien à acheter : inventez');
    if (c.money < price) return no(poor(price));
    c.money -= price;
    if (friend) friend.money += price / 2;
    learn(w, c, k, CRAFT_XP[levelOf(c, k)] - c.crafts[k]);
    return ok(friend ? `Plans achetés à ${friend.name}` : 'Plans et formateurs arrivent de la capitale', price);
  }
  const o = w.cities[m.city ?? -1],
    a = o && w.agents.get(o.masters[k] ?? 0);
  if (!o || o === c || !a || a.city !== o.id) return no('Aucun maître à débaucher là-bas');
  if ((c.cool.poach ?? 0) > w.day) return no('Vos recruteurs se font oublier quelques jours');
  if (!w.of(c.id, 'res').some((b) => b.res.length < w.cap(b))) return no('Aucun logement libre pour l’accueillir');
  const price = lureFor(w, c, o, k);
  if (c.money < price) return no(poor(price));
  c.money -= price;
  c.cool.poach = w.day + 12;
  // Secrets travel in people's heads.
  const gift = Math.max(20, (o.crafts[k] - c.crafts[k]) * 0.35);
  delete o.masters[k];
  moveCity(w, household(w, a), c);
  mark(w, a, `A quitté ${o.name} pour enseigner à ${c.name}`);
  learn(w, c, k, gift);
  if (levelOf(c, k) >= MASTERY) c.masters[k] = a.id;
  for (const [x, y] of [
    [c, o],
    [o, c],
  ])
    x.relations[y.id] = clamp(x.relations[y.id] - 12);
  grudge(w, o, c.id, 6, 'insult');
  w.say(o.id, 'region', `${c.name} débauche ${w.name(a)}, maître du savoir-faire « ${CRAFTS[k].name} »`, {
    big: true,
    who: a.id,
  });
  return ok(`${w.name(a)} s’installe à ${c.name}`, price);
}
/** An NPC mayor spends spare money on what blocks them. Same doors, same prices. */
export function study(w: World, c: City, wish: BType[], reserve: number) {
  const k = wish.map((t) => NEEDS[t]).find((q) => q && levelOf(c, q[0]) < q[1])?.[0];
  c.focus = k ?? '';
  if (k && c.money > plansFor(w, c, k) * 1.5 + reserve + 4000 && w.rng.chance(0.15))
    craftAct(w, c, { do: 'buy', id: k });
}
export const craftsDTO = (w: World, c: City): Record<CraftId, CraftDTO> =>
  Object.fromEntries(
    CRAFT_IDS.map((k) => {
      const a = w.agents.get(c.masters[k] ?? 0);
      return [
        k,
        {
          xp: Math.floor(c.crafts[k]),
          gain: c.gains[k],
          ...(a ? { master: { id: a.id, name: w.name(a), sex: a.sex, age: w.age(a) } } : {}),
        },
      ];
    }),
  ) as Record<CraftId, CraftDTO>;

// --- The mayor ---
/** Fame, and a word when it earns a new talent. */
export function fame(w: World, p: Player | undefined, v: number) {
  if (!p) return;
  const before = mayorLevel(p.fame);
  p.fame += v;
  if (mayorLevel(p.fame) > before && p.city >= 0 && w.opts.progress)
    w.say(p.city, 'politics', `La réputation de ${p.name} grandit : un nouveau talent à choisir`);
}
export function careerDaily(w: World) {
  for (const p of w.players) {
    const c = w.cities[p.city];
    if (!c || p.mode !== 'mayor') continue;
    // Being liked every day counts as much as great deeds; a growing town as well.
    fame(w, p, (c.trust > 55 ? 2 : 0) + (c.mood > 60 ? 1 : 0));
    const step = Math.floor(c.pop / 100);
    if (step > p.crowd) {
      fame(w, p, 25 * (step - p.crowd));
      p.crowd = step;
    }
    if (p.talents.includes('voice')) c.boost += 0.2;
    if (p.talents.includes('envoy'))
      for (const o of w.cities)
        if (o !== c && o.founded) {
          c.relations[o.id] = clamp(c.relations[o.id] + 0.12);
          o.relations[c.id] = clamp(o.relations[c.id] + 0.12);
        }
  }
}
export function pickTalent(p: Player, id: string): Result {
  if (!(id in TALENTS)) return no('Talent inconnu');
  const t = id as TalentId,
    issue = talentIssue(t, p.fame, p.talents);
  if (issue) return no(issue);
  p.talents.push(t);
  return ok(`Talent acquis : ${TALENTS[t].name}`);
}

// --- Older saves ---
/** A city that already runs a hospital knows how to run a hospital. */
export function crafted(types: Iterable<BType>, units: Iterable<UnitKind>, pop: number): Record<CraftId, number> {
  const o = Object.fromEntries(CRAFT_IDS.map((k) => [k, Math.min(100, pop * 0.25)])) as Record<CraftId, number>,
    at = (k: CraftId, l: number) => {
      if (l) o[k] = Math.max(o[k], CRAFT_XP[l - 1]);
    };
  o.arms = 0;
  for (const t of types) if (NEEDS[t]) at(...(NEEDS[t] as [CraftId, number]));
  for (const u of units) at('arms', UNIT_NEEDS[u] ?? 0);
  return o;
}
export const FAME_START = (terms: number) => fameFor(Math.min(3, terms));
