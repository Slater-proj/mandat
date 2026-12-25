/**
 * The inaugural speech. A new mayor picks a tone, a subject and, if they dare, a promise; those who have finished their
 * day walk to the square to hear it. Nothing is drawn at random: everybody listens with their own life, and the same words
 * are cheered in one town and booed in the next.
 */
import {
  ADULT,
  AXES,
  type Axis,
  CAMPAIGN_DAYS,
  GATHER_AT,
  GRACE,
  PART,
  PARTS,
  PROMISES,
  SPEAK_AT,
  SPEECH_THEMES,
  type SpeechDTO,
  speechLines,
  type Theme,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  TONES,
  type Tone,
} from '@mandat/shared';
import { tale } from './heritage.ts';
import { has } from './levers.ts';
import { align, remember } from './people.ts';
import { KEPT, personal } from './politics.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { shift } from './views.ts';
import type { Agent, Building, City, World } from './world.ts';

/** Most a mayor has to keep a promise made on the square. */
const LONGEST = 48;
/** A taste for faces, stable and personal: even a poor line keeps its faithful, even a great one leaves some cold. */
const taste = (a: Agent) => (((a.id * 7919) % 17) - 8) * 1.3;

function toneFeel(c: City, a: Agent, t: Tone): number {
  switch (t) {
    case 'unite':
      return 3 + (a.tr.soc - 50) * 0.28 - Math.max(0, 48 - c.trust) * 0.7;
    case 'firm':
      return a.op[1] * 0.16 - a.op[4] * 0.14 + clamp((c.crime - 16) * 0.5, -5, 12);
    case 'humble':
      return (a.tr.hon - 50) * 0.16 + c.scandals * 6 + Math.max(0, 52 - c.trust) * 0.6 - Math.max(0, c.mood - 58) * 0.4;
    case 'dream':
      return 1 + (c.mood - 53) * 0.7 + (a.tr.amb - 50) * 0.16 - (a.money < 400 ? 9 : 0);
  }
}
const themeFeel = (w: World, c: City, a: Agent, t: Theme) =>
  align(a, SPEECH_THEMES[t].vec) * 0.45 + clamp(personal(w, c, a, SPEECH_THEMES[t].about), -12, 24) * 0.5 - 1;
function vowFeel(w: World, c: City, a: Agent, p: string, easy: boolean): number {
  // Silence is not a crime. The scrupulous even like it.
  if (!p) return (a.tr.hon - 56) * 0.2;
  return (
    3 +
    clamp(personal(w, c, a, p), -14, 26) * 0.6 +
    align(a, PROMISES[p].vec) * 0.25 -
    // Promising what is already there fools nobody.
    (easy ? 8 : 0) +
    (c.promises.includes(p) ? 3 : 0)
  );
}
/** How well this mayor speaks, and how much one wants to believe them. */
const voice = (w: World, c: City) => {
  const p = w.players.find((q) => q.id === c.player),
    m = w.agents.get(c.mayorAgent);
  return p ? (p.reputation - 50) * 0.1 : ((m?.tr.cha ?? 50) - 50) * 0.12;
};
/** Before the first word: how much they trust, their taste, and the reserve anybody has towards a new mayor. */
const lean = (a: Agent) => (a.trust - 55) * 0.2 + taste(a) - 5;

/** Subjects people wait for tonight, most pressing first, and whether each promise already holds. */
export function awaited(w: World, c: City): [string, boolean][] {
  const l = Object.keys(PROMISES).map((k): [string, number] => {
    let s = 0;
    for (const a of w.people(c.id))
      if (w.age(a) >= ADULT) s += clamp(personal(w, c, a, k), -14, 26) + align(a, PROMISES[k].vec) * 0.2;
    return [k, s];
  });
  return l.sort((x, y) => y[1] - x[1]).map(([k]) => [k, KEPT[k](c)]);
}
/** Share of adults each tone and each subject would please tonight, in percent. The mayor is told, and still has to choose. */
export function ear(w: World, c: City) {
  const l = [...w.people(c.id)].filter((a) => w.age(a) >= ADULT),
    v = voice(w, c),
    share = (f: (a: Agent) => number) =>
      l.length ? Math.round((100 * l.filter((a) => f(a) + lean(a) + v > 0).length) / l.length) : 0;
  return {
    vows: awaited(w, c),
    likes: Object.fromEntries(
      (Object.keys(SPEECH_THEMES) as Theme[]).map((t) => [t, share((a) => themeFeel(w, c, a, t))]),
    ) as Record<Theme, number>,
    tones: Object.fromEntries(
      (Object.keys(TONES) as Tone[]).map((t) => [t, share((a) => toneFeel(c, a, t))]),
    ) as Record<Tone, number>,
  };
}
/** Day a promise made today will be judged: before the campaign, and never later than two years. */
const judgement = (w: World, c: City) => Math.max(w.day + 10, Math.min(w.day + LONGEST, c.electionDay - CAMPAIGN_DAYS));

/** Calls the town to the square, this evening or tomorrow. */
export function announce(w: World, c: City, tone: Tone, theme: Theme, vow: string): Result {
  const h = c.charter;
  if (h.since < 0) return no('Il n’y a pas encore assez de monde pour un discours');
  if (h.spoke) return no('Vous avez déjà parlé. On vous attend aux actes.');
  if (w.day - h.since >= GRACE) return no('Le moment est passé : un discours d’investiture se fait en début de mandat');
  if (vow && !PROMISES[vow]) return no('Promesse inconnue');
  if (c.policies.includes('martial')) return no('La loi martiale interdit les rassemblements, même le vôtre');
  if (!w.of(c.id, 'hall').length) return no('La ville n’a plus de mairie');
  const late = w.tick % TICKS_PER_DAY >= (GATHER_AT - 1) * TICKS_PER_HOUR,
    day = w.day + (late ? 1 : 0);
  h.spoke = true;
  h.speech = {
    tone,
    theme,
    vow,
    days: vow ? judgement(w, c) - w.day : 0,
    by: c.mayorName,
    who: c.player ? 0 : c.mayorAgent,
    mandate: c.mandate,
    at: day * TICKS_PER_DAY + SPEAK_AT * TICKS_PER_HOUR,
    heard: 0,
    shares: [],
    crowd: 0,
    won: 0,
  };
  w.say(
    c.id,
    'politics',
    `${c.mayorName} parlera ${late ? 'demain' : 'ce soir'} à ${SPEAK_AT} heures devant la mairie de ${c.name}`,
    { x: c.x, y: c.y },
  );
  return ok(`La place vous attend ${late ? 'demain' : 'ce soir'} à ${SPEAK_AT} heures`);
}
/** Is it time to go to the square? Hours left there, 0 otherwise. */
export function calling(w: World, c: City): number {
  const s = c.charter.speech;
  if (!s || s.heard >= PARTS.length) return 0;
  const start = s.at - (SPEAK_AT - GATHER_AT) * TICKS_PER_HOUR,
    end = s.at + PARTS.length * PART;
  return w.tick >= start && w.tick < end - PART ? (end - w.tick) / TICKS_PER_HOUR : 0;
}
/** One in so many is told about it: a square only holds so many people. */
export const invited = (c: City, a: Agent) => a.id !== c.mayorAgent && a.id % Math.ceil(c.pop / 420) === 0;
/** Those who have reached the square. */
function square(w: World, c: City, hall: Building): Agent[] {
  const l: Agent[] = [];
  for (const a of w.people(c.id)) {
    if (a.act !== 'listen' || a.at !== hall.id) continue;
    const t = w.trips.get(a.id);
    if (!t || t.s + t.d <= w.tick) l.push(a);
  }
  return l;
}
export function speechTick(w: World) {
  for (const c of w.cities) {
    const s = c.charter.speech;
    if (!s || s.heard >= PARTS.length || w.tick < s.at + (s.heard + 1) * PART) continue;
    const hall = w.of(c.id, 'hall')[0];
    if (!c.founded || !hall) {
      c.charter.speech = null;
      continue;
    }
    deliver(w, c, s, hall);
  }
}
const feel = (w: World, c: City, a: Agent, s: SpeechDTO, part: number, easy: boolean) =>
  part === 0 ? toneFeel(c, a, s.tone) : part === 1 ? themeFeel(w, c, a, s.theme) : vowFeel(w, c, a, s.vow, easy);
/** Everything heard so far, as one opinion. */
function verdict(w: World, c: City, a: Agent, s: SpeechDTO, easy: boolean): number {
  let u = 0;
  for (let k = 0; k < 3; k++) u += feel(w, c, a, s, k, easy);
  return u / 3;
}
/** One more part of the speech is over: the square answers. */
function deliver(w: World, c: City, s: SpeechDTO, hall: Building) {
  const there = square(w, c, hall),
    // With nobody on the square, only the clerk listens, and the paper prints it all the same.
    crowd = there.length > 4 ? there : [...w.people(c.id)].filter((a) => w.age(a) >= ADULT),
    easy = !!s.vow && KEPT[s.vow](c),
    v = voice(w, c),
    last = s.heard === PARTS.length - 1,
    hears = (a: Agent) => (last ? verdict(w, c, a, s, easy) : feel(w, c, a, s, s.heard, easy)) + lean(a) * 0.8 + v,
    won = crowd.filter((a) => hears(a) > 0).length;
  s.crowd = Math.max(s.crowd, there.length);
  s.shares.push(crowd.length ? Math.round((100 * won) / crowd.length) : 0);
  s.heard++;
  if (last) conclude(w, c, s, new Set(there), easy, v);
}
/** The square empties, the evening paper prints, and words have weight. */
function conclude(w: World, c: City, s: SpeechDTO, there: Set<Agent>, easy: boolean, v: number) {
  const h = c.charter,
    main = Object.entries(SPEECH_THEMES[s.theme].vec).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0],
    axis = AXES.indexOf(main[0] as Axis);
  s.won = s.shares[s.shares.length - 1];
  for (const a of w.people(c.id)) {
    if (w.age(a) < 14) continue;
    const u = verdict(w, c, a, s, easy) + lean(a) * 0.8 + v;
    if (!there.has(a)) {
      // They read about it, or hear it told by a neighbour.
      a.trust = clamp(a.trust + clamp(u * 0.1, -1.5, 2));
      continue;
    }
    a.trust = clamp(a.trust + clamp(u * 0.3, -5, 6));
    if (Math.abs(u) > 5) shift(a, axis, Math.sign(u) * Math.sign(main[1]) * 0.8);
    if (Math.abs(u) > 9)
      remember(
        w,
        a,
        u > 0 ? `A applaudi ${s.by} sur la place` : `A sifflé ${s.by} sur la place`,
        u > 0 ? Math.min(12, u) : -Math.min(10, -u),
      );
  }
  c.boost += clamp((s.won - 50) * 0.08, -4, 4);
  h.glow = clamp((s.won - 50) * 0.3, -7, 8);
  if (s.won > 60) c.dissent = clamp(c.dissent - 2);
  const p = w.players.find((q) => q.id === c.player);
  if (p) p.reputation = clamp(p.reputation + clamp((s.won - 50) * 0.06, -2, 2.5));
  if (s.vow) h.vow = { p: s.vow, due: Math.max(w.day + 5, Math.floor(s.at / TICKS_PER_DAY) + s.days), easy };
  const line = speechLines(s, c.id)[1];
  w.say(
    c.id,
    'politics',
    s.won >= 62
      ? `${c.name} applaudit ${s.by} : « ${line} »`
      : s.won >= 42
        ? `${s.by} partage la place de ${c.name} : « ${line} »`
        : `${s.by} hué·e devant la mairie de ${c.name} : « ${line} »`,
    { big: true, x: c.x, y: c.y, who: c.mayorAgent || undefined },
  );
  if (s.won >= 72) tale(w, c, `Le soir où ${s.by} a soulevé la place`);
  else if (s.won < 28) tale(w, c, `Le soir où ${s.by} a parlé sous les sifflets`);
}
/** A promise made in public is judged in public. */
export function vowDaily(w: World, c: City) {
  const v = c.charter.vow;
  if (!v) return;
  if (v.due - w.day === 8 && !KEPT[v.p](c) && c.player)
    w.say(c.id, 'politics', `Plus que huit jours pour tenir la promesse de la place : ${PROMISES[v.p].name}`, {
      big: true,
    });
  if (v.due > w.day) return;
  c.charter.vow = null;
  const kept = KEPT[v.p](c),
    // A free press has a long memory.
    k = kept ? (v.easy ? 1.2 : 4) : has(c, 'press') ? -6 : -4,
    p = w.players.find((q) => q.id === c.player);
  for (const a of w.people(c.id)) a.trust = clamp(a.trust + k);
  c.boost += k * 0.7;
  if (p) p.reputation = clamp(p.reputation + k * 1.2);
  w.say(
    c.id,
    'politics',
    kept
      ? `Parole tenue à ${c.name} : « ${PROMISES[v.p].name} »`
      : `Parole non tenue à ${c.name} : « ${PROMISES[v.p].name} ». ${c.mayorName} s’en explique mal`,
    { big: true, x: c.x, y: c.y },
  );
  tale(w, c, `${c.mayorName} ${kept ? 'a tenu' : 'n’a pas tenu'} sa promesse : ${PROMISES[v.p].name.toLowerCase()}`);
}
