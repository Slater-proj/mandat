/**
 * What characters do to a town: small deeds, good or bad, that others remember. The kind feed strangers, the wicked spoil
 * a neighbour's year, the odd ones hold a speech to the pigeons, and a good professional trains whoever works next to them.
 */
import { ADULT, type HumourId, humourDef, humourOf } from '@mandat/shared';
import { befriend, remember } from './people.ts';
import { clamp } from './rng.ts';
import type { Agent, City, World } from './world.ts';

export const nature = (a: Agent): HumourId => humourOf(a.id, a.tr);
/** What somebody's character adds to the appeal of an activity. */
export const bent = (a: Agent) => humourDef(nature(a)).acts;
export const warmth = (a: Agent) => humourDef(nature(a)).warmth;
export const zeal = (a: Agent) => humourDef(nature(a)).work;

/** Way of walking, when it is out of the ordinary. */
export const gaitOf = (a: Agent) => {
  const g = humourDef(nature(a)).gait;
  return g ? { g } : undefined;
};
/** Those who drive too fast, forget to signal and go through when the lights have just changed. */
export const reckless = (a: Agent) => a.tr.con < 24 || (a.tr.agr > 70 && a.tr.con < 45) || a.addict > 40;
/** Odds that a character shows on a given day. */
const SHOWS = 0.022;
/** Somebody who shares a roof, a workplace or a friendship with this person. */
function around(w: World, a: Agent): Agent | undefined {
  const l = [
      ...(w.buildings.get(a.job)?.work ?? []),
      ...(w.buildings.get(a.home)?.res ?? []),
      ...a.friends.map((f) => f[0]),
    ].filter((id) => id !== a.id),
    o = l.length ? w.agents.get(w.rng.pick(l)) : undefined;
  return o && o.city === a.city && !o.jail ? o : undefined;
}
const ODD = [
  'a prononcé un discours de deux heures devant les pigeons de la place. Ils sont restés',
  'a repeint son vélo aux couleurs de chaque voisin, sans leur demander',
  'distribue des cartes d’un pays qui n’existe pas. La capitale a l’air charmante',
  'a demandé un permis de construire pour un nuage',
  'marche à reculons depuis lundi, « pour voir venir »',
  'a épousé symboliquement la fontaine de la mairie',
];
type Deed = (w: World, c: City, a: Agent) => string | undefined;
const DEEDS: Partial<Record<HumourId, Deed>> = {
  kind(w, c, a) {
    // Whoever sleeps outside or has nothing left, first.
    let poor: Agent | undefined;
    for (const q of w.people(c.id))
      if (q !== a && w.age(q) >= ADULT && (!q.home || q.money < 60)) {
        poor = q;
        break;
      }
    const o = poor ?? around(w, a);
    if (!o) return;
    const gift = poor && a.money > 300 ? Math.round(Math.min(200, a.money * 0.1)) : 0;
    a.money -= gift;
    o.money += gift;
    o.mood = clamp(o.mood + 8);
    remember(w, o, gift ? `${w.name(a)} m’a aidé·e sans rien demander` : `${w.name(a)} a été là quand il fallait`, 12);
    befriend(w, a, o, 8);
    return gift ? `${w.name(a)} partage ses économies avec ${w.name(o)}, sans un mot` : undefined;
  },
  wicked(w, _c, a) {
    const o = around(w, a);
    if (!o) return;
    o.mood = clamp(o.mood - 9);
    remember(w, o, `Les méchancetés de ${w.name(a)}`, -13);
    befriend(w, a, o, -14);
    a.tr.hon = clamp(a.tr.hon - 0.3);
    return w.rng.chance(0.3) ? `Des lettres anonymes empoisonnent la vie de ${w.name(o)}` : undefined;
  },
  mad(w, _c, a) {
    const o = around(w, a);
    a.need.fun = clamp(a.need.fun + 25);
    if (o) remember(w, o, `Une conversation étrange avec ${w.name(a)}`, 3);
    return `${w.name(a)} ${w.rng.pick(ODD)}`;
  },
  pro(w, _c, a) {
    const b = w.buildings.get(a.job),
      o = b && b.work.length > 1 ? w.agents.get(w.rng.pick(b.work)) : undefined;
    if (!b) return;
    b.cash += 40;
    a.wage = Math.round(a.wage * 1.015);
    if (!o || o === a) return;
    o.tr.con = clamp(o.tr.con + 1.5);
    remember(w, o, `${w.name(a)} m’a appris le métier`, 8);
    return;
  },
  clown(w, _c, a) {
    for (let i = 0; i < 3; i++) {
      const o = around(w, a);
      if (!o) continue;
      o.mood = clamp(o.mood + 5);
      o.need.fun = clamp(o.need.fun + 12);
      befriend(w, a, o, 4);
    }
    return w.rng.chance(0.15)
      ? `${w.name(a)} improvise un spectacle dans la rue : on rit jusqu’au bout du quartier`
      : undefined;
  },
  grump(w, _c, a) {
    const o = around(w, a);
    if (o) o.trust = clamp(o.trust - 3);
    return w.rng.chance(0.12) ? `${w.name(a)} écrit sa trentième lettre de réclamation à la mairie` : undefined;
  },
  shark(w, _c, a) {
    const o = around(w, a);
    if (!o || o.money < 400) return;
    const v = Math.round(Math.min(400, o.money * 0.12));
    o.money -= v;
    a.money += v;
    remember(w, o, `${w.name(a)} m’a vendu du vent`, -11);
    befriend(w, a, o, -8);
    return w.rng.chance(0.2) ? `${w.name(o)} a acheté à ${w.name(a)} un appartement qui n’existe pas` : undefined;
  },
  brave(w, c, a) {
    c.crimes = Math.max(0, c.crimes - 1);
    remember(w, a, 'Je me suis interposé·e', 9);
    const o = around(w, a);
    if (o) befriend(w, a, o, 6);
    return w.rng.chance(0.3) ? `${w.name(a)} s’interpose dans une agression et met le voleur en fuite` : undefined;
  },
  dreamer(_w, _c, a) {
    a.need.fun = clamp(a.need.fun + 18);
    a.mood = clamp(a.mood + 3);
    return;
  },
};
export function humoursDaily(w: World, c: City) {
  let told = (c.cool.deed ?? 0) > w.day;
  for (const a of w.people(c.id)) {
    if (a.jail || w.age(a) < 15 || !w.rng.chance(SHOWS)) continue;
    const text = DEEDS[nature(a)]?.(w, c, a);
    if (!text || told) continue;
    told = true;
    c.cool.deed = w.day + 3;
    const b = w.buildings.get(a.home);
    w.say(c.id, 'life', text, { who: a.id, ...(b && { x: b.x, y: b.y }) });
  }
}
