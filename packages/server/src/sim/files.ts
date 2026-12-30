/** The mayor's desk: permits, requests from citizens and companies, brown envelopes, and projects paid over time. */

import {
  type BType,
  BUILDINGS,
  climbs,
  DAYS_PER_YEAR,
  type FileDTO,
  isMarvel,
  joinEstate,
  POLICIES,
  type ProjectDTO,
} from '@mandat/shared';
import { apply, breakGround } from './commands.ts';
import { blockFor, rebuildAt } from './densify.ts';
import { revenue } from './finance.ts';
import { place } from './governor.ts';
import { floorsAt, lifted, stuck } from './heights.ts';
import { debunk, fileText, honour } from './legends.ts';
import { nestEgg, vital } from './levers.ts';
import { candidate, grantOf, list, plaque } from './listing.ts';
import { note } from './moves.ts';
import { makeAgent, mark, remember, setHome } from './people.ts';
import { purseOf } from './purse.ts';
import { clamp } from './rng.ts';
import { begin } from './sites.ts';
import { insulate, LETTER, soundproof, within } from './thunder.ts';
import { restore } from './works.ts';
import type { Agent, Building, City, Dossier, World } from './world.ts';

const DELAY = 7;
const MAX_FILES = 5;

interface Template {
  title: string;
  text: (w: World, c: City, f: Dossier) => string;
  yes: string;
  no: string;
  /** Chance per day when the condition holds. */
  p: number;
  /** Returns the building concerned (0 for none), or null when the matter is irrelevant. */
  when: (w: World, c: City) => number | null;
  cost?: (c: City) => number;
  bribe?: (c: City) => number;
  accept: (w: World, c: City, f: Dossier) => void;
  refuse?: (w: World, c: City, f: Dossier) => void;
}
const neighbours = (w: World, b: Building | undefined, r: number): Agent[] =>
  b
    ? [...w.people(b.city)].filter((a) => {
        const h = w.buildings.get(a.home);
        return h && Math.hypot(h.x - b.x, h.y - b.y) < r;
      })
    : [];
const sway = (l: Agent[], v: number) => {
  for (const a of l) a.trust = clamp(a.trust + v);
};
/** A public facility citizens miss: the city pays, the governor's eye finds the place. */
const missing = (t: BType, title: string, text: string, need: (c: City) => boolean): Template => ({
  title,
  text: () => text,
  yes: 'Lancer le chantier',
  no: 'Pas maintenant',
  p: 0.09,
  when: (w, c) => (need(c) && !w.of(c.id, t).length ? 0 : null),
  cost: () => BUILDINGS[t].cost,
  accept: (w, c) => {
    if (place(w, c, t, { reserve: 0 })) c.boost += 3;
    // The mayor said yes and nothing was built: they must know why.
    else
      w.say(c.id, 'city', `Chantier impossible (${BUILDINGS[t].name.toLowerCase()}) : aucun terrain ne convient`, {
        big: c.player > 0,
      });
  },
  refuse: (_w, c) => {
    c.boost -= 1.5;
  },
});

export const FILES: Record<string, Template> = {
  tower: {
    title: 'Permis : surélévation',
    text: (w, _c, f) => {
      const b = w.buildings.get(f.at);
      return `${f.who} veut remplacer ${b?.type === 'com' ? 'une galerie' : b?.type === 'off' ? 'des bureaux' : b?.type === 'ind' ? 'une usine' : 'un immeuble'} par un bâtiment bien plus haut. Des logements et des emplois en plus, des voisins privés de soleil.`;
    },
    yes: 'Accorder le permis',
    no: 'Refuser',
    p: 0,
    when: () => null,
    bribe: (c) => 600 + c.pop * 2,
    accept: (w, c, f) => {
      const b = w.buildings.get(f.at);
      if (!b || b.dead || stuck(w, w.cities[b.city], b)) return;
      upgrade(w, b);
      sway(neighbours(w, b, 4), -4);
      c.boost += 0.5;
    },
    refuse: (w, _c, f) => sway(neighbours(w, w.buildings.get(f.at), 4), 4),
  },
  densify: {
    title: 'Démolir pour bâtir plus haut',
    text: (w, c, f) => {
      const b = w.buildings.get(f.at),
        q = b && blockFor(w, c, b),
        n = q?.homes.length ?? 0,
        who = q?.homes.reduce((s, h) => s + h.res.length, 0) ?? 0;
      return n > 1
        ? `${f.who} rachète ${n} petites maisons pour élever un immeuble à leur place. ${who} habitants seraient relogés ailleurs en ville.`
        : `${f.who} rachète une petite maison pour élever un immeuble à sa place. ${who} habitants seraient relogés ailleurs en ville.`;
    },
    yes: 'Signer les démolitions',
    no: 'Garder les maisons',
    p: 0,
    when: () => null,
    bribe: (c) => 500 + c.pop * 1.5,
    accept: (w, c, f) => {
      if (!rebuildAt(w, c, f.at))
        w.say(c.id, 'city', 'Le promoteur renonce : le terrain n’est plus disponible', { x: c.x, y: c.y });
    },
    refuse: (w, _c, f) => sway(neighbours(w, w.buildings.get(f.at), 4), 3),
  },
  ruin: {
    title: 'Bâtiment à l’abandon',
    text: (_w, _c, f) =>
      `${f.who} propose de retaper un bâtiment livré aux ronces, si la ville paie la moitié des travaux.`,
    yes: 'Participer aux travaux',
    no: 'Laisser la nature faire',
    p: 0.06,
    when: (w, c) =>
      [...w.buildings.values()].find((b) => b.city === c.id && b.dead && b.wild < 70 && b.type !== 'cabin')?.id ?? null,
    cost: () => 700,
    accept: (w, _c, f) => {
      const b = w.buildings.get(f.at);
      if (b?.dead) restore(w, b);
    },
  },
  clinic: missing(
    'clinic',
    'Pétition pour un dispensaire',
    'Deux cents signatures : les malades font la route jusqu’à la ville voisine.',
    (c) => c.pop > 60,
  ),
  school: missing(
    'school',
    'Les parents s’impatientent',
    'Les enfants traînent dehors faute d’école. Les parents occupent le hall de la mairie.',
    (c) => c.kids > 12,
  ),
  fire: missing(
    'fire',
    'Pas un seul camion de pompiers',
    'Les assureurs menacent de quitter la ville. Un incendie se propagerait sans personne pour l’arrêter.',
    (c) => c.pop > 70,
  ),
  dump: missing(
    'dump',
    'Des sacs plein les rues',
    'Les poubelles débordent, les rats prospèrent. Les commerçants réclament une déchèterie.',
    (c) => c.waste > c.pop * 3 && c.pop > 90,
  ),
  rescue: missing(
    'rescue',
    'La forêt inquiète',
    'Les gardes forestiers demandent une base de bombardiers d’eau avant l’été.',
    (c) => c.pop > 220,
  ),
  listing: {
    title: 'Une pétition pour de vieilles pierres',
    text: (w, _c, f) => {
      const b = w.buildings.get(f.at);
      return `L’association du patrimoine demande le classement de « ${b ? plaque(w, b) : 'ce bâtiment'} ». Elle a payé l’étude. Il ne pourra plus être agrandi, remplacé ni démoli, rien ne montera plus haut à côté, et la ville versera ${b ? grantOf(b) : 0} € par jour pour son entretien.`;
    },
    yes: 'Le classer',
    no: 'Refuser',
    p: 0.025,
    when: (w, c) => candidate(w, c, 40)?.id ?? null,
    accept: (w, c, f) => {
      list(w, c, f.at, true, true);
    },
    refuse: (w, c, f) => {
      // They will not come back for the same walls this year.
      c.cool[`list-${f.at}`] = w.day + DAYS_PER_YEAR;
      c.boost -= 0.8;
      sway(neighbours(w, w.buildings.get(f.at), 5), -4);
    },
  },
  hunt: {
    title: 'Trop de sangliers',
    text: () =>
      'Les agriculteurs demandent l’ouverture de la chasse. Les défenseurs des animaux campent déjà devant la mairie.',
    yes: 'Autoriser la chasse',
    no: 'Protéger les animaux',
    p: 0.02,
    when: (w, c) =>
      !c.policies.includes('hunting') &&
      w.herds.filter((h) => h.k === 'boar' && Math.hypot(h.x - c.x, h.y - c.y) < 50).length > 1
        ? 0
        : null,
    accept: (w, c) => {
      apply(w, c, { k: 'policy', id: 'hunting', on: true });
    },
    refuse: (w, c) => {
      for (const a of w.people(c.id)) a.trust = clamp(a.trust + a.op[0] * 0.05);
    },
  },
  film: {
    title: 'Un tournage en ville',
    text: () => 'Un studio veut bloquer le centre pendant trois jours pour une course-poursuite. Il paie bien.',
    yes: 'Fermer les rues',
    no: 'Refuser',
    p: 0.015,
    when: (_w, c) => (c.pop > 120 ? 0 : null),
    accept: (w, c) => {
      c.money += 1800 + c.pop * 4;
      const hall = w.of(c.id, 'hall')[0];
      if (hall?.road >= 0) w.traffic[hall.road] += 90;
      w.say(c.id, 'city', `Silence, on tourne à ${c.name}`, { big: true });
    },
  },
  refugees: {
    title: 'Des familles cherchent un refuge',
    text: () => 'Trois familles ont tout perdu dans une crue, loin d’ici. Elles demandent l’hospitalité.',
    yes: 'Les accueillir',
    no: 'Fermer la porte',
    p: 0.02,
    when: (_w, c) => (c.pop > 60 && c.cap - c.pop > 8 ? 0 : null),
    cost: () => 600,
    accept: (w, c) => {
      const homes = w.of(c.id, 'res').filter((b) => b.on && w.cap(b) - b.res.length > 1);
      for (let k = 0; k < 6 && homes.length; k++) {
        const a = makeAgent(w, c.id, w.rng.int(4, 50)),
          h = homes[k % homes.length];
        setHome(w, a, h);
        a.at = h.id;
        remember(w, a, `${c.name} nous a ouvert ses portes`, 34);
        mark(w, a, `Accueilli·e à ${c.name} après une crue`);
        note(c, 'in', 'far', 1);
      }
      for (const a of w.people(c.id)) a.trust = clamp(a.trust + a.op[2] * 0.05);
    },
    refuse: (w, c) => {
      for (const a of w.people(c.id)) a.trust = clamp(a.trust - a.op[2] * 0.04);
    },
  },
  nightclub: {
    title: 'Une boîte de nuit au centre',
    text: (_w, _c, f) =>
      `${f.who} demande une licence jusqu’à l’aube. La jeunesse applaudit, les riverains beaucoup moins.`,
    yes: 'Accorder la licence',
    no: 'Refuser',
    p: 0.015,
    when: (w, c) => (c.pop > 150 ? (w.of(c.id, 'com')[0]?.id ?? null) : null),
    bribe: (c) => 400 + c.pop,
    accept: (w, c, f) => {
      const b = w.buildings.get(f.at);
      if (b) b.cash += 900;
      for (const a of w.people(c.id)) a.trust = clamp(a.trust + (w.age(a) < 30 ? 5 : -2));
      c.drugs += 5;
    },
  },
  toxic: {
    title: 'Des fûts sans étiquette',
    text: (_w, _c, f) => `${f.who} cherche un terrain discret pour « entreposer » des fûts industriels. Très discret.`,
    yes: 'Signer sans lire',
    no: 'Appeler la police',
    p: 0.012,
    when: (_w, c) => (c.pop > 180 ? 0 : null),
    bribe: (c) => 1500 + c.pop * 3,
    accept: (_w, c) => {
      c.waste += c.pop * 3;
      c.dirt = clamp(c.dirt + 5);
    },
    refuse: (_w, c) => {
      c.mafia.power = clamp(c.mafia.power - 3);
      c.boost += 1;
    },
  },
  club: {
    title: 'Le club sportif au bord du gouffre',
    text: () => 'Sans un coup de pouce, l’équipe ne finira pas la saison. Les supporters attendent votre réponse.',
    yes: 'Renflouer le club',
    no: 'Qu’il se débrouille',
    p: 0.02,
    when: (w, c) => w.of(c.id, 'stadium')[0]?.id ?? null,
    cost: (c) => 800 + c.pop * 2,
    accept: (w, c) => {
      for (const a of w.people(c.id)) if (a.hobby === 0) a.trust = clamp(a.trust + 9);
      c.boost += 1;
    },
    refuse: (w, c) => {
      for (const a of w.people(c.id)) if (a.hobby === 0) a.trust = clamp(a.trust - 9);
    },
  },
  rockets: {
    title: 'Les riverains du centre spatial',
    text: () =>
      'Murs qui tremblent, vitres fendues, enfants réveillés : les voisins du pas de tir demandent du double vitrage pour chaque logement à portée des moteurs.',
    yes: 'Payer les travaux',
    no: 'C’est le prix du progrès',
    p: 0.5,
    when: (w, c) => (c.orbit.anger >= LETTER && !c.orbit.soft ? (w.of(c.id, 'spaceport')[0]?.id ?? null) : null),
    accept: (w, c) => {
      const pad = w.of(c.id, 'spaceport')[0];
      if (pad) insulate(w, c, pad);
    },
    refuse: (w, c) => {
      const pad = w.of(c.id, 'spaceport')[0];
      c.orbit.anger += 14;
      if (pad) sway(within(w, c, pad, 'giant'), -6);
    },
  },
  plows: {
    title: 'Routes verglacées',
    text: () => 'Les accidents se multiplient sur la neige. Le chef de la voirie réclame des chasse-neige.',
    yes: 'Équiper la voirie',
    no: 'Attendre le printemps',
    p: 0.12,
    when: (w, c) => (w.weather.kind === 'snow' && c.pop > 80 && !c.policies.includes('snowplows') ? 0 : null),
    accept: (w, c) => {
      apply(w, c, { k: 'policy', id: 'snowplows', on: true });
    },
  },
  legend: {
    title: 'On a vu quelque chose',
    text: (w, c) => fileText(w, c),
    yes: 'Commander une statue',
    no: 'Publier l’avis de la scientifique',
    p: 0,
    when: () => null,
    cost: () => 900,
    accept: (w, c) => honour(w, c),
    refuse: (w, c) => debunk(w, c),
  },
};
const COMPANIES = [
  'Verane Immobilier',
  'Groupe Kastel',
  'Maison Orsati',
  'Bâti-Nord',
  'Horizon & Fils',
  'Delcourt Promotion',
  'Coopérative des Halles',
];

/** Raises a building by one level, with a construction site. */
export function upgrade(w: World, b: Building) {
  if (b.listed || b.site) return;
  if (b.lv > 2) {
    // Same tower, more floors: those below keep their people while the crane works.
    const f = climbs(b.type) ? lifted(w, b) : b.f;
    if (f <= b.f) return;
    b.f = f;
    b.born = w.day;
    w.dirtyBuildings.add(b.id);
    begin(w, b, 'mend');
    return;
  }
  b.lv++;
  b.born = w.day;
  b.v = w.rng.int(0, 5);
  Object.assign(b, w.design(b.city, b.type, b.lv, b.n, floorsAt(w, b.x, b.y, b.n)));
  // Whoever rebuilds a street does it with one plan.
  joinEstate(b, w.buildings.values());
  w.dirtyBuildings.add(b.id);
  begin(w, b, 'raise');
}
const priceOfQuiet = (w: World, c: City, at: number) => {
  const pad = w.buildings.get(at);
  return pad ? soundproof(w, c, pad) : 0;
};
export function openFile(w: World, c: City, key: string, at: number) {
  if (c.files.length >= MAX_FILES || c.files.some((f) => f.key === key && (key !== 'tower' || f.at === at))) return;
  const t = FILES[key];
  c.files.push({
    id: w.id(),
    key,
    until: w.day + DELAY,
    at,
    who: w.rng.pick(COMPANIES),
    // Envelopes appear more often where the mayor is known to accept them.
    bribe: t.bribe && w.rng.chance(0.35 + c.dirt / 200) ? Math.round(t.bribe(c) / 50) * 50 : 0,
    cost: Math.round(key === 'rockets' ? priceOfQuiet(w, c, at) : (t.cost?.(c) ?? 0)),
  });
}
export function decideFile(w: World, c: City, id: number, v: 'yes' | 'no' | 'bribe'): string {
  const f = c.files.find((q) => q.id === id);
  if (!f) return 'Ce dossier est clos';
  const t = FILES[f.key];
  if (v === 'bribe' && !f.bribe) return 'Personne ne vous a rien proposé';
  if (v !== 'no' && f.cost > Math.max(0, c.money))
    return `Il manque ${Math.round(f.cost - c.money).toLocaleString('fr-FR')} €`;
  c.files = c.files.filter((q) => q !== f);
  if (v === 'no') {
    t.refuse?.(w, c, f);
    return 'Dossier refusé';
  }
  // Facilities are paid by the build order itself.
  if (f.cost && !(f.key in BUILDINGS)) c.money -= f.cost;
  t.accept(w, c, f);
  if (v === 'bribe') {
    c.secret += f.bribe;
    c.dirt = clamp(c.dirt + 6);
    return `Dossier accepté. ${f.bribe.toLocaleString('fr-FR')} € rejoignent votre caisse noire.`;
  }
  return 'Dossier accepté';
}
export function filesDaily(w: World, c: City) {
  projectsDaily(w, c);
  if (!c.player) {
    c.files = [];
    return;
  }
  for (const f of [...c.files])
    if (f.until <= w.day) {
      // An unanswered file is settled by the deputy if they are in charge, refused otherwise.
      const yes = c.deputy.active && c.money > f.cost * 3 + 2000;
      decideFile(w, c, f.id, yes ? 'yes' : 'no');
    }
  for (const [key, t] of Object.entries(FILES)) {
    if (!t.p || !w.rng.chance(t.p)) continue;
    const at = t.when(w, c);
    if (at !== null) openFile(w, c, key, at);
  }
}
export const fileDTO = (w: World, c: City, f: Dossier): FileDTO => {
  const t = FILES[f.key],
    b = w.buildings.get(f.at);
  return {
    id: f.id,
    title: t.title,
    text: t.text(w, c, f),
    yes: t.yes,
    no: t.no,
    bribe: f.bribe,
    cost: f.cost,
    until: f.until,
    x: b?.x ?? -1,
    y: b?.y ?? -1,
  };
};

// --- Projects paid little by little ------------------------------------------------------
/** The town is short of what this plant or pump makes. Nothing opens until it is there. */
const lacking = (c: City, t: BType) =>
  (BUILDINGS[t].power > 0 && c.power[0] < c.power[1]) || (BUILDINGS[t].water > 0 && c.water[0] < c.water[1]);
/** Streets nobody watches: no station in a real town, or no free cell while crime runs. A cinema can wait, and so can a port. */
export const unsafe = (w: World, c: City, t: BType) =>
  t === 'police'
    ? !w.of(c.id, t).length && (c.pop > 200 || (c.pop > 120 && c.crime > 42))
    : t === 'prison' && c.pop > 120 && c.crime > 42 && c.prisoners >= c.prisonCap * 0.95;
/** Works that answer what is going wrong right now. */
function pressing(c: City, t: BType): boolean {
  if (t === 'prison' || t === 'police' || t === 'courthouse') return c.crime > 34;
  if (lacking(c, t)) return true;
  if (t === 'clinic' || t === 'hospital') return (c.cover.health ?? 100) < 55;
  return false;
}
export function projectsDaily(w: World, c: City) {
  // First things first: while the town burns, the car factory can wait. A mayor out of their depth pays a bit of everything.
  // Current and water come first whoever holds the purse, with the first station and the first cell of a town losing its streets.
  const dry = c.player ? [] : c.projects.filter((p) => lacking(c, p.type) || unsafe(w, c, p.type)),
    hot = dry.length ? dry : c.player || purseOf(w, c) === 'lost' ? [] : c.projects.filter((p) => pressing(c, p.type)),
    share = hot.length ? 0.45 : 0.25;
  for (const p of hot.length ? hot : [...c.projects]) {
    // A marvel is paid out of what is really to spare: two days of revenue always stay in the till.
    const free = c.money - (isMarvel(p.type) ? revenue(c) * 2 : 0) - (vital(p.type) ? 0 : nestEgg(c)),
      pay = Math.min(p.cost - p.paid, p.cost / 8, Math.max(0, free) * share);
    p.paid += pay;
    c.money -= pay;
    if (p.paid < p.cost - 1) continue;
    c.projects = c.projects.filter((q) => q !== p);
    // The site is bought back at its normal price by the usual command: same rules for everyone.
    c.money += p.cost;
    const res = breakGround(w, c, p);
    if (res.ok) w.say(c.id, 'city', `Le chantier commence : ${BUILDINGS[p.type].name}`, { x: p.x, y: p.y, big: true });
    // An autonomous town looks for another plot. A player chooses their own.
    else if (c.player || !place(w, c, p.type as BType, { reserve: 0 }))
      w.say(c.id, 'city', `Projet annulé (${res.msg.toLowerCase()}) : la ville est remboursée`, { x: p.x, y: p.y });
  }
}
export const projectDTO = (p: City['projects'][number]): ProjectDTO => ({ ...p, paid: Math.round(p.paid) });
export { POLICIES };
