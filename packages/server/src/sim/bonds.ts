/**
 * Domination that lasts. A beaten town may keep its mayor and pay, or become a colony: heavier tribute, raw materials
 * taken away, somebody else's culture on the walls. Resentment builds up for years, faster than a garrison can hold it
 * once its lord is weak or busy elsewhere, and ends in freedom granted, freedom seized, or a people that has forgotten.
 */
import { BONDS, type BondKind, cultureOf, DAYS_PER_YEAR, gulf, mindOf, type Resource } from '@mandat/shared';
import { openCrisis, rel } from './crises.ts';
import { revenue } from './finance.ts';
import { grudge, tale } from './heritage.ts';
import { mark, remember } from './people.ts';
import { no, ok, type Result } from './result.ts';
import { clamp } from './rng.ts';
import { breakPact, declareWar, might } from './war.ts';
import type { City, World } from './world.ts';

const RAW: Resource[] = ['food', 'wood', 'ore', 'coal', 'copper', 'oil'].filter(Boolean) as Resource[];
/** Years after which a quiet colony has forgotten what it was. */
const FORGET = 7;
export const subjects = (w: World, c: City) => w.cities.filter((o) => o.founded && o.bond?.lord === c.id);
const years = (w: World, day: number) => (w.day - day) / DAYS_PER_YEAR;

/** `L` loses its freedom to `W`. */
export function subdue(w: World, W: City, L: City, kind: BondKind) {
  for (const id of [...L.allies]) breakPact(w, L, w.cities[id]);
  // Whoever ruled over others brings them along.
  for (const o of subjects(w, L)) if (o !== W && o.bond) o.bond.lord = W.id;
  L.bond = { lord: W.id, kind, since: w.day, share: BONDS[kind].share, unrest: kind === 'colony' ? 34 : 18, paid: 0 };
  grudge(w, L, W.id, 20, 'yoke');
  tale(w, L, `${L.name} devient ${BONDS[kind].name.toLowerCase()} de ${W.name}`);
  tale(w, W, `${W.name} soumet ${L.name}`);
  for (const a of w.people(L.id)) if (w.rng.chance(0.12)) mark(w, a, `${L.name} est tombée sous la coupe de ${W.name}`);
  w.say(L.id, 'war', `${L.name} devient ${BONDS[kind].name.toLowerCase()} de ${W.name}. Tribut quotidien.`, {
    big: true,
  });
}
/** The end of it. `how` says who decided. */
export function release(w: World, c: City, how: 'granted' | 'seized' | 'gone') {
  const b = c.bond;
  if (!b) return;
  const L = w.cities[b.lord],
    n = Math.max(1, Math.round(years(w, b.since)));
  c.bond = null;
  c.boost += how === 'seized' ? 14 : 8;
  if (how === 'granted') {
    rel(w, c, L.id, 26);
    c.rancor[L.id] = clamp(c.rancor[L.id] - 30);
  } else if (how === 'seized') {
    L.boost -= 8;
    grudge(w, L, c.id, 24, 'revolt');
  }
  const text = `${c.name} est libre, après ${n} an${n > 1 ? 's' : ''} sous ${L.name}`;
  tale(w, c, text);
  if (L.founded) tale(w, L, `${c.name} échappe à ${L.name}`);
  for (const a of w.people(c.id)) if (w.rng.chance(0.25)) remember(w, a, `L’indépendance de ${c.name}`, 24);
  w.say(c.id, 'region', text, { big: true, x: c.x, y: c.y });
}
/** Up in arms. A lord already at war elsewhere has nobody to send. */
export function revolt(w: World, c: City): Result {
  if (!c.bond) return no('Personne ne vous domine');
  const L = w.cities[c.bond.lord];
  if (w.wars.some((k) => k.a === c.id || k.b === c.id)) return no('Une guerre est déjà en cours');
  for (const a of w.people(c.id)) if (w.rng.chance(0.3)) remember(w, a, `Le soulèvement contre ${L.name}`, 10);
  if (w.wars.some((k) => k.a === L.id || k.b === L.id)) {
    release(w, c, 'seized');
    return ok(`${L.name} se bat ailleurs : personne ne vient vous retenir. ${c.name} est libre.`);
  }
  tale(w, c, `${c.name} se soulève contre ${L.name}`);
  declareWar(w, c, L, 'free');
  return ok('Le drapeau est hissé sur la mairie. C’est la guerre d’indépendance.');
}
/** Odds that a lord run by the computer lets go when asked. */
export function mercy(w: World, c: City): number {
  const b = c.bond;
  if (!b) return 0;
  const L = w.cities[b.lord],
    m = mindOf(L.mind);
  return clamp(
    0.06 +
      (c.relations[L.id] - 40) / 260 +
      years(w, b.since) * 0.02 +
      b.unrest / 500 +
      (m.spoils === 'none' ? 0.4 : m.spoils === 'colony' ? -0.15 : 0),
    0.01,
    0.9,
  );
}
export function plead(w: World, c: City): Result {
  const b = c.bond;
  if (!b) return no('Personne ne vous domine');
  const L = w.cities[b.lord];
  if ((c.cool.plead ?? 0) > w.day) return no(`${L.name} ne veut plus en entendre parler avant quelques semaines`);
  c.cool.plead = w.day + 20;
  if (L.player) {
    openCrisis(w, L, 'freedom');
    const k = L.crises.find((q) => q.key === 'freedom');
    if (k) k.data = { id: c.id, name: c.name };
    return ok('Votre demande est sur le bureau du maire');
  }
  if (w.rng.chance(mercy(w, c))) {
    release(w, c, 'granted');
    return ok(`${L.name} accepte. ${c.name} est libre.`);
  }
  b.unrest = clamp(b.unrest + 8);
  return ok(`${L.name} refuse. Dans les rues, on a entendu la réponse.`);
}
/** Orders of the lord. */
export function ruleOver(w: World, L: City, id: number, how: 'share' | 'loosen' | 'tighten' | 'free', v = 0): Result {
  const c = w.cities[id],
    b = c?.bond;
  if (!b || b.lord !== L.id) return no('Cette ville ne dépend pas de vous');
  if (how === 'free') {
    release(w, c, 'granted');
    return ok(`${c.name} vous doit sa liberté`);
  }
  if (how === 'share') {
    const s = clamp(v, 0, BONDS[b.kind].max);
    if (s > b.share) b.unrest = clamp(b.unrest + (s - b.share) * 80);
    b.share = s;
    return ok(`Tribut fixé à ${Math.round(s * 100)} % des recettes`);
  }
  const to: BondKind = how === 'loosen' ? 'vassal' : 'colony';
  if (b.kind === to) return no('C’est déjà le cas');
  b.kind = to;
  b.share = Math.min(b.share, BONDS[to].max);
  b.unrest = clamp(b.unrest + (to === 'colony' ? 25 : -22));
  tale(w, c, `${c.name} devient ${BONDS[to].name.toLowerCase()} de ${L.name}`);
  return ok(`${c.name} est désormais votre ${BONDS[to].name.toLowerCase()}`);
}
/** How much resentment grows in a day; negative when the grip, the habit or the kindness of the lord wins. */
export function resentment(w: World, c: City): number {
  const b = c.bond;
  if (!b) return 0;
  const L = w.cities[b.lord],
    busy = w.wars.some((k) => k.a === L.id || k.b === L.id),
    grip = (clamp(might(w, L.id) - might(w, c.id), 0, 40) / 40) * (busy ? 0.15 : 0.5),
    habit = Math.min(0.35, years(w, b.since) * 0.03);
  return (
    BONDS[b.kind].anger * (0.3 + b.share * 2.4 + gulf(c.folk, L.folk) * 0.5) +
    (50 - c.mood) / 110 -
    grip -
    habit -
    (b.share < 0.02 ? 0.45 : 0)
  );
}
const ACTS = [
  'Un dépôt de # brûle dans la nuit à @. Personne n’a rien vu',
  'Les murs de @ se couvrent de slogans contre #',
  'Les cheminots de @ égarent trois wagons destinés à #',
  'À @, on chante l’hymne interdit devant la mairie',
];
function resist(w: World, c: City, L: City) {
  const loss = Math.round(Math.min(Math.max(0, L.money) * 0.02, 1500));
  L.money -= loss;
  L.boost -= 0.6;
  grudge(w, L, c.id, 2, 'revolt');
  w.say(c.id, 'region', w.rng.pick(ACTS).replaceAll('#', L.name).replaceAll('@', c.name), { big: true });
}
function forget(w: World, c: City, L: City) {
  if (!c.bond) return;
  c.folk = L.folk;
  c.bond.kind = 'vassal';
  c.bond.share = Math.min(c.bond.share, BONDS.vassal.max);
  tale(w, c, `À ${c.name}, on ne parle plus que des ${cultureOf(L.folk).name}. L’ancienne culture s’est éteinte`);
  w.say(c.id, 'region', `${c.name} a adopté la culture de ${L.name}, sa métropole`, { big: true });
}
export function bondsDaily(w: World) {
  for (const c of w.cities) {
    const b = c.bond;
    if (!b) continue;
    const L = w.cities[b.lord];
    if (!c.founded || !L.founded || L === c) {
      if (c.founded) release(w, c, 'gone');
      else c.bond = null;
      continue;
    }
    if (w.wars.some((k) => k.goal === 'free' && k.a === c.id)) continue;
    // The bill, every morning.
    const pay = c.money > 0 ? Math.round(Math.min(c.money, revenue(c) * b.share)) : 0;
    c.money -= pay;
    L.money += pay;
    c.deals.out += pay;
    L.deals.in += pay;
    b.paid += pay;
    if (b.kind === 'colony')
      for (const k of RAW) {
        const v = Math.min(c.stock[k] ?? 0, (c.made[k] ?? 0) * 0.35);
        if (!(v > 0)) continue;
        c.stock[k] -= v;
        L.stock[k] += v;
      }
    b.unrest = clamp(b.unrest + resentment(w, c));
    if (w.day % 8 === 0) c.boost -= (b.unrest / 100) * (b.kind === 'colony' ? 1.6 : 0.8);
    if (b.unrest > 38 && w.rng.chance((b.unrest / 100) * 0.05)) resist(w, c, L);
    if (b.kind === 'colony' && years(w, b.since) > FORGET && b.unrest < 30 && c.folk !== L.folk) forget(w, c, L);
    // The lord adjusts.
    if (!L.player && w.rng.chance(0.03)) {
      const m = mindOf(L.mind);
      if (m.spoils === 'none' && w.rng.chance(0.35)) {
        release(w, c, 'granted');
        continue;
      }
      if (b.unrest > 60 && m.spoils !== 'colony') ruleOver(w, L, c.id, 'share', b.share - 0.05);
      else if (b.unrest < 30 && m.spoils !== 'none') ruleOver(w, L, c.id, 'share', b.share + 0.03);
    }
    if (c.player || b.unrest < 72 || !w.rng.chance(0.05)) continue;
    // One last letter, then the barricades.
    if ((c.cool.plead ?? 0) <= w.day) plead(w, c);
    else revolt(w, c);
  }
}
