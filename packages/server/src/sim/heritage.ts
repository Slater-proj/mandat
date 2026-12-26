/**
 * Peoples, faiths and long memories. Whoever grows up in a town takes some of its culture; towns that think alike drift
 * closer; an offence becomes a grudge with a name and a date, kept alive by incidents until somebody makes peace.
 */
import {
  type BType,
  CAUSES,
  type CauseId,
  CULTURE_IDS,
  type CultureId,
  cultureOf,
  DAYS_PER_YEAR,
  FAITHS,
  type Feud,
  gulf,
  type MindId,
  mindFrom,
  mindOf,
} from '@mandat/shared';
import { has } from './levers.ts';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

/** From this much rancor on, a grudge has a name; below the second figure, it is over. */
const NAMED = 20,
  OVER = 8,
  /** Days between two incidents of the same grudge, at least. */
  PAUSE = 16;

/** One more line in the story a town tells about itself. The founding one and the latest ones are kept. */
export function tale(w: World, c: City, text: string) {
  c.tales.push([w.day, text]);
  if (c.tales.length > 24) c.tales.splice(1, 1);
}
/** A people nobody here belongs to yet, if there is one left. */
export function newFolk(w: World): CultureId {
  const free = CULTURE_IDS.filter((k) => !w.cities.some((c) => c.folk === k));
  return w.rng.pick(free.length ? free : CULTURE_IDS);
}
export const legend = (w: World, c: City) => w.rng.pick(cultureOf(c.folk).myths).replaceAll('%', c.name);

/** Averages of each trait: a way of thinking shows in what is out of the ordinary. */
const USUAL = { amb: 48, soc: 52, hon: 62, agr: 34, con: 55, cha: 50 };
export function mindOfAgent(a: Agent): MindId {
  const t = { ...a.tr };
  for (const k of Object.keys(USUAL) as (keyof typeof USUAL)[]) t[k] += 50 - USUAL[k];
  return mindFrom(t);
}
/** What helps to keep each promise. */
const BUILT_FOR: Record<string, readonly BType[]> = {
  healthcare: ['clinic', 'hospital'],
  schooling: ['school'],
  safety: ['police'],
  transport: ['bus'],
  greenCity: ['park', 'garden'],
  culture: ['culture', 'stadium', 'park'],
  roots: ['temple'],
};
/** How much sooner than others this town wants a building: its culture, then whoever runs it. */
export const taste = (c: City, t: BType) =>
  (cultureOf(c.folk).wants[t] ?? 1) *
  (c.player ? 1 : (mindOf(c.mind).wants[t] ?? 1)) *
  // A mayor who gave their word in public builds what keeps it.
  (c.charter.vow && BUILT_FOR[c.charter.vow.p]?.includes(t) ? 1.35 : 1);
/** Appetite for war and trade, 1 being ordinary. */
export const belligerence = (c: City) => Math.min(2.6, cultureOf(c.folk).war * mindOf(c.mind).war);
export const commerce = (c: City) => cultureOf(c.folk).trade * (c.player ? 1 : mindOf(c.mind).trade);

/** What a town does to the ideas and faith of somebody who arrives, or is born, in it. */
export function raise(w: World, a: Agent, born: boolean) {
  const c = w.cities[a.city];
  if (!c) return;
  const K = cultureOf(c.folk),
    pull = born ? 0.22 : 0.5;
  (['eco', 'security', 'social', 'tradition', 'liberty'] as const).forEach((k, i) => {
    a.op[i] = Math.round(clamp(a.op[i] + (K.lean[k] ?? 0) * pull, -100));
  });
  if (!born && a.faith && w.rng.chance(0.6)) a.faith = K.faith;
}

// --- Grudges ---------------------------------------------------------------------------------
export const feudOf = (c: City, o: number) => c.feuds.find((f) => f.city === o);
/** `c` has something more to hold against town `o`. */
export function grudge(w: World, c: City, o: number, v: number, cause: CauseId) {
  c.rancor[o] = clamp((c.rancor[o] ?? 0) + v);
  const f = feudOf(c, o);
  if (f) {
    // A war or a yoke overshadows an old story of hedges.
    if (cause !== f.cause && (cause === 'yoke' || cause === 'defeat' || cause === 'loot')) f.cause = cause;
    if (cause === 'war') f.wars++;
    return;
  }
  if (c.rancor[o] < NAMED) return;
  c.feuds.push({ city: o, cause, since: w.day, wars: cause === 'war' ? 1 : 0, acts: 0 });
  tale(w, c, `Début de la rancune contre ${w.cities[o].name}. ${CAUSES[cause].replace('@', w.cities[o].name)}`);
}
/** Pinpricks, seen from the town that suffers them. `#` offends, `@` is offended. */
const INCIDENTS = [
  'Des inconnus venus de # ont repeint la statue de la place de @ pendant la nuit',
  'Le match entre # et @ finit en bagarre générale, les deux équipes rentrent sous escorte',
  'Une foire de # affiche @ comme « ville à vendre ». Personne ne rit à @',
  'Des commerçants de # refusent de servir les clients de @',
  'Le journal de # publie la liste des défaites de @, en première page',
  'Un convoi de @ rentre sans ses roues, après une nuit garé à #',
];
function incident(w: World, c: City, f: Feud) {
  const o = w.cities[f.city],
    text = w.rng.pick(INCIDENTS).replaceAll('#', o.name).replaceAll('@', c.name);
  f.acts++;
  c.rancor[o.id] = clamp(c.rancor[o.id] + 3);
  c.relations[o.id] = clamp(c.relations[o.id] - 3);
  o.relations[c.id] = clamp(o.relations[c.id] - 2);
  // Being insulted together brings people together.
  c.boost += 0.4;
  w.say(c.id, 'region', text, { big: f.acts % 4 === 1 });
}
function reconcile(w: World, c: City, f: Feud) {
  const o = w.cities[f.city],
    years = Math.max(1, Math.round((w.day - f.since) / DAYS_PER_YEAR)),
    back = feudOf(o, c.id);
  c.feuds = c.feuds.filter((q) => q !== f);
  c.rancor[o.id] = Math.min(c.rancor[o.id], OVER);
  if (back) back.acts++;
  const text = `${c.name} tourne la page avec ${o.name}, après ${years} an${years > 1 ? 's' : ''} de rancune`;
  tale(w, c, text);
  w.say(c.id, 'region', text, { big: true });
}
function feudsDaily(w: World, c: City) {
  // Whatever the offence was, a deep enough rancor ends up with a name.
  c.rancor.forEach((v, o) => {
    if (v >= NAMED && w.cities[o]?.founded && !feudOf(c, o)) grudge(w, c, o, 0, 'insult');
  });
  for (const f of [...c.feuds]) {
    const o = w.cities[f.city],
      v = c.rancor[f.city];
    if (!o.founded) {
      if (v < NAMED || w.day - f.since > 4 * DAYS_PER_YEAR) c.feuds = c.feuds.filter((q) => q !== f);
      continue;
    }
    if (v < OVER) {
      reconcile(w, c, f);
      continue;
    }
    if (w.wars.some((k) => k.a === c.id || k.b === c.id) || (c.cool.feud ?? 0) > w.day) continue;
    // Kind mayors on both sides, and years without blood: somebody ends up writing a letter.
    const calm = (2 - belligerence(c)) * (2 - belligerence(o));
    if (!c.player && c.relations[o.id] > 45 && w.rng.chance(0.004 * Math.max(0, calm))) {
      c.rancor[o.id] = clamp(v - 25);
      c.cool.feud = w.day + PAUSE;
      w.say(c.id, 'region', `${c.mayorName} invite le maire de ${o.name} à dîner : la rancune recule`, { big: true });
    } else if (w.rng.chance((v / 100) * 0.05)) {
      incident(w, c, f);
      c.cool.feud = w.day + PAUSE;
    }
  }
}

// --- Beliefs ---------------------------------------------------------------------------------
/** People change faith for love, for friendship, after a blow, or because the temple is next door. */
function beliefs(w: World, c: City) {
  const home = cultureOf(c.folk).faith;
  for (const a of w.people(c.id)) {
    if (w.age(a) < 14 || !w.rng.chance(0.012)) continue;
    const near = w.agents.get(a.partner) ?? w.agents.get(a.friends[0]?.[0] ?? 0);
    if (a.faith && a.devotion < 40 && a.op[3] < -10) {
      a.faith = 0;
      a.devotion = 0;
    } else if (near && near.faith !== a.faith && near.devotion > a.devotion) {
      a.faith = near.faith;
      a.devotion = Math.max(20, Math.round(near.devotion * 0.6));
    } else if (!a.faith && a.op[3] > 5 && (c.cover.faith ?? 0) > 40) {
      a.faith = home;
      a.devotion = 35;
    }
  }
}
/** The faith most people share, if one stands out. */
export function mainFaith(w: World, c: City): number {
  const n = FAITHS.map(() => 0);
  for (const a of w.people(c.id)) n[a.faith]++;
  const top = n.indexOf(Math.max(...n.slice(1)), 1);
  return n[top] > 0 ? top : 0;
}
/** How a charter sounds next door. */
const welcome = (c: City) => (has(c, 'peace') ? 6 : 0) + (has(c, 'asylum') ? 3 : 0) - (has(c, 'levy') ? 4 : 0);
export function heritageDaily(w: World) {
  for (const c of w.cities) {
    if (!c.founded) continue;
    feudsDaily(w, c);
    if (w.day % 6 === c.id % 6) beliefs(w, c);
    if (w.day % 4) continue;
    // Neighbours drift towards what they have in common, or not, minus what they hold against each other.
    for (const o of w.cities) {
      if (o === c || !o.founded || w.wars.some((k) => [k.a, k.b].includes(c.id) && [k.a, k.b].includes(o.id))) continue;
      const rest = 60 - gulf(c.folk, o.folk) * 26 - (c.rancor[o.id] ?? 0) * 0.35 + welcome(c) + welcome(o),
        d = rest - c.relations[o.id];
      if (Math.abs(d) > 4) c.relations[o.id] = clamp(c.relations[o.id] + Math.sign(d) * 0.4);
    }
  }
}
