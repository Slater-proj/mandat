/**
 * What a visitor learns at the town hall: which side its mayor stands on, what they are building, which promises they keep,
 * and what is on their mind this morning. Only public things: nobody reads here who takes bribes or dreams of the bomb.
 */
import {
  AXES,
  BUILDINGS,
  DAYS_PER_YEAR,
  ENOUGH,
  mindOf,
  NEED_IDS,
  NEEDS_OF_LIFE,
  type OfficeDTO,
  POLICIES,
} from '@mandat/shared';
import { atWar } from './battle.ts';
import { KEPT } from './politics.ts';
import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

const eur = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;

/** Ideas of a mayor, -100 to 100 on each axis. A player is judged on the laws of the town, not on what they say. */
export function ideas(c: City): number[] {
  if (!c.player) return AXES.map((a) => Math.round(c.persona[a]));
  return AXES.map((a) => {
    const l = c.policies.map((k) => POLICIES[k]?.vec[a] ?? 0).filter(Boolean);
    // One law is a hint, five are a conviction.
    return Math.round(clamp(l.reduce((s, v) => s + v, 0) / Math.max(2, Math.sqrt(l.length) * 1.4), -100, 100));
  });
}
/** Left (-100) to right (100), as people put it when they sum somebody up in one word. */
export const wing = ([eco, security, social, tradition, liberty]: number[]) =>
  Math.round(clamp((security * 0.5 + tradition * 0.55 + liberty * 0.5 - social * 0.9 - eco * 0.35) / 1.6, -100, 100));

/** What keeps them awake, the most pressing first: how much, and how they put it. */
function worries(w: World, c: City): [number, string][] {
  const out = c.adults ? 100 * (1 - c.employed / Math.max(1, c.adults - c.seniors)) : 0,
    p = c.persona,
    tough = p.security > 15,
    kind = p.social > 15,
    left = c.electionDay - w.day,
    foe = atWar(w, c.id);
  return [
    [foe ? 200 : 0, 'Nous sommes en guerre. Tout le reste attendra que les nôtres soient rentrés.'],
    [c.stoppage ? 120 : 0, 'La ville est en grève. J’écoute, mais il faudra bien que chacun fasse un pas.'],
    [
      c.money < 0 ? 95 + c.bankruptDays : 0,
      kind
        ? `Il manque ${eur(-c.money)} dans la caisse. Je refuse que les plus modestes paient pour cela.`
        : `Il manque ${eur(-c.money)} dans la caisse. Il faut dépenser moins, tout de suite.`,
    ],
    [
      c.crime * 1.7,
      tough
        ? 'Les rues ne sont plus sûres. Il me faut des policiers, et des cellules.'
        : 'Trop de jeunes tournent mal. La police seule n’y suffira pas : il faut du travail et des écoles.',
    ],
    [
      Math.min(90, out * 3.2),
      kind
        ? 'Tant de gens sans travail… Chaque chantier doit d’abord servir à embaucher.'
        : 'Le chômage recule quand les entreprises s’installent. Faisons-leur de la place.',
    ],
    [Math.min(90, c.homeless * 7), 'Des familles dorment dehors. Il faut des logements avant l’hiver.'],
    [
      c.pollution * 1.5,
      p.eco > 0
        ? 'On tousse en ouvrant ses fenêtres. Cette ville doit apprendre à respirer.'
        : 'L’air n’est pas bon, c’est vrai. Mais ces usines font vivre la moitié de la ville.',
    ],
    [c.traffic * 1.3, 'Les bouchons nous volent une heure par jour. Il faut des bus, et de meilleurs carrefours.'],
    [(60 - c.streets) * 1.6, 'Nos rues tombent en morceaux. L’entretien ne se voit pas, sauf quand il manque.'],
    [
      c.water[0] < c.water[1] || c.power[0] < c.power[1] ? 85 : 0,
      'Le courant et l’eau manquent par endroits. Rien d’autre ne compte tant que ce n’est pas réglé.',
    ],
    [(45 - c.trust) * 2.2, 'Ils ne me croient plus. Je dois sortir de ce bureau et aller les voir.'],
    [left > 0 && left <= 14 ? 48 : 0, `Plus que ${left} jours avant le vote. On me jugera sur ce que j’ai fait.`],
    [c.mood > 66 ? 30 : 0, 'Les gens sourient dans la rue. C’est pour ces matins-là que je fais ce métier.'],
    [
      18,
      p.tradition > 0
        ? 'Rien de grave aujourd’hui. Une ville bien tenue, c’est d’abord une ville où l’on se connaît.'
        : 'Rien de grave aujourd’hui. C’est le moment de préparer la ville de demain.',
    ],
  ];
}
export function officeOf(w: World, c: City): OfficeDTO | null {
  if (!c.founded) return null;
  const axes = ideas(c),
    works = c.projects.map((q) => ({
      b: q.type,
      name: BUILDINGS[q.type].name,
      pct: Math.round((100 * q.paid) / Math.max(1, q.cost)),
      stage: 'saving' as const,
    })),
    sites = [...w.buildings.values()]
      .filter((b) => b.city === c.id && b.ready > w.tick && BUILDINGS[b.type].cat !== 'zone')
      .map((b) => ({ b: b.type, name: BUILDINGS[b.type].name, pct: 100, stage: 'building' as const }));
  return {
    agent: c.player ? 0 : c.mayorAgent,
    name: c.mayorName,
    player: c.player > 0,
    mandate: c.mandate,
    years: Math.floor((w.day - c.mandateStart) / DAYS_PER_YEAR),
    trust: Math.round(c.trust),
    axes,
    wing: wing(axes),
    mind: c.player ? null : mindOf(c.mind).desc,
    works: [...sites, ...works].slice(0, 6),
    // What people here still miss, and that no site answers yet.
    needs: NEED_IDS.filter((k) => (c.needs.met[k] ?? 100) < ENOUGH && c.needs.since[k] !== undefined)
      .sort((a, b) => (c.needs.met[a] ?? 0) - (c.needs.met[b] ?? 0))
      .slice(0, 3)
      .map((k) => NEEDS_OF_LIFE[k].name),
    promises: c.promises.map((k) => [k, KEPT[k]?.(c) ?? false]),
    thought: worries(w, c).reduce((a, b) => (b[0] > a[0] ? b : a))[1],
  };
}
