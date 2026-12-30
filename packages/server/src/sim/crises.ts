/** The mayor's dilemmas. Adding a card = adding an entry here, nothing else to touch. */

import type { ArticleId, CrisisDTO } from '@mandat/shared';
import { landFor, outcry, raise } from './aftermath.ts';
import { ruleOver } from './bonds.ts';
import { strike } from './charter.ts';
import { tipOff } from './media.ts';
import { remember } from './people.ts';
import { clamp } from './rng.ts';
import { aim, atWar, declareWar, edge, endWar } from './war.ts';
import type { City, Crisis, World } from './world.ts';

type Fx = (w: World, c: City, k: Crisis) => void;
interface Choice {
  label: string;
  hint: string;
  fx: Fx /** Affinity used when the deputy or an NPC mayor decides. */;
  security?: number;
  social?: number;
  crook?: number;
  cost?: number;
}
interface Def {
  title: string;
  text: (c: City, k: Crisis) => string;
  when: (w: World, c: City) => number;
  choices: Choice[];
}
const op = (w: World, c: City, axis: number, plus: number, other = 0) => {
  for (const a of w.people(c.id)) a.trust = clamp(a.trust + (a.op[axis] / 100) * plus + other);
};
const all = (w: World, c: City, t: string, v: number, p = 0.35) => {
  for (const a of w.people(c.id)) if (w.rng.chance(p)) remember(w, a, t, v);
};
/** The factory is built for real, here or in the town that did not say no. */
function settle(w: World, c: City, sizes: number[], lv: 1 | 2 | 3, refused?: City) {
  const b = raise(w, c, 'ind', sizes, lv);
  if (!b) return;
  w.say(
    refused?.id ?? c.id,
    'economy',
    refused
      ? `Refusée à ${refused.name}, l’usine s’installe à ${c.name} : ${w.jobsOf(b)} emplois`
      : `Le chantier de l’usine commence à ${c.name} : ${w.jobsOf(b)} emplois à la clé`,
    { x: b.x, y: b.y, big: (refused ?? c).player > 0 },
  );
}
const big = (c: City, b: number) => Math.round((b * (0.5 + c.pop / 220)) / 100) * 100;

export const CRISES: Record<string, Def> = {
  charter: {
    title: 'La charte contestée',
    when: () => 0,
    text: (_c, k) =>
      `L’opposition saisit le tribunal : « ${k.data.name} » n’aurait jamais dû entrer dans la charte. Une foule attend sur les marches.`,
    choices: [
      {
        label: 'Défendre l’article',
        hint: 'Il reste. La colère aussi.',
        security: 0.7,
        fx: (w, c) => {
          c.boost -= 3;
          c.dissent = clamp(c.dissent + 5);
          for (const a of w.people(c.id)) a.trust = clamp(a.trust - 1.5);
        },
      },
      {
        label: 'Retirer l’article',
        hint: 'Le calme revient. Votre révision est perdue.',
        social: 0.6,
        fx: (w, c, k) => {
          strike(w, c, k.data.id as ArticleId);
          c.boost += 2;
          c.dissent = clamp(c.dissent - 5);
        },
      },
      {
        label: 'Acheter la paix',
        hint: 'Des compensations pour les plaignants',
        cost: 2500,
        social: 0.2,
        security: 0.2,
        fx: (_w, c) => {
          c.money -= big(c, 2500);
          c.boost -= 0.5;
        },
      },
    ],
  },
  developer: {
    title: 'L’enveloppe du promoteur',
    when: (_w, c) => (c.pop > 60 ? 1 : 0),
    text: (c) =>
      `Un promoteur veut bâtir sans permis en règle. Il a laissé une enveloppe de ${big(c, 6000)} € sur votre bureau.`,
    choices: [
      {
        label: 'Garder l’enveloppe',
        hint: 'Caisse noire en hausse, risque de scandale',
        crook: 1,
        fx: (w, c) => {
          c.secret += big(c, 6000);
          c.dirt = clamp(c.dirt + 13);
          tipOff(w, c, 0.3);
        },
      },
      {
        label: 'Refuser poliment',
        hint: 'Rien ne se passe',
        fx: (_w, c) => {
          c.boost += 0.5;
        },
      },
      {
        label: 'Le dénoncer publiquement',
        hint: 'Confiance en hausse, la mafia s’en souviendra',
        security: 0.6,
        fx: (w, c) => {
          c.boost += 5;
          c.mafia.power = clamp(c.mafia.power - 4);
          c.dirt = clamp(c.dirt - 5);
          w.say(c.id, 'politics', `${c.mayorName} dénonce une tentative de corruption`, { big: c.player > 0 });
        },
      },
    ],
  },
  strike: {
    title: 'Grève générale',
    // From a real town on, unions call their own strikes: see unions.ts.
    when: (_w, c) => (c.pop >= 110 ? 0 : c.trust < 42 && c.employed > 40 ? 2 : 0.15),
    text: () => 'Les syndicats bloquent la ville. Ils réclament des hausses de salaire et du respect.',
    choices: [
      {
        label: 'Négocier et payer',
        hint: 'Coûteux, apaise les salariés',
        social: 1,
        cost: 5000,
        fx: (w, c) => {
          c.money -= big(c, 5000);
          c.boost += 5;
          op(w, c, 2, 6);
        },
      },
      {
        label: 'Attendre que ça passe',
        hint: 'L’économie ralentit',
        fx: (w, c) => {
          c.boost -= 5;
          for (const b of w.buildings.values())
            if (b.city === c.id && (b.type === 'com' || b.type === 'ind')) b.cash -= 160;
        },
      },
      {
        label: 'Envoyer la police',
        hint: 'Les partisans de l’ordre applaudissent, les autres non',
        security: 1,
        fx: (w, c) => {
          op(w, c, 1, 14, -4);
          all(w, c, 'La police a chargé les grévistes', -14);
          outcry(w, c, 'employment', 20);
        },
      },
    ],
  },
  epidemic: {
    title: 'Épidémie',
    when: (_w, c) => ((c.cover.health ?? 0) < 50 ? 1.2 : 0.5) * (c.pop > 80 ? 1 : 0),
    text: () => 'Un virus se répand. Les soignants vous demandent une décision ce soir.',
    choices: [
      {
        label: 'Confiner la ville',
        hint: 'Moins de malades, économie au ralenti',
        security: 0.4,
        social: 0.5,
        cost: 2500,
        fx: (w, c) => {
          for (const a of w.people(c.id)) a.need.health = clamp(a.need.health - w.rng.range(0, 10));
          c.boost -= 3;
          c.money -= big(c, 2500);
        },
      },
      {
        label: 'Vacciner en urgence',
        hint: 'Cher et très efficace',
        social: 1,
        cost: 8000,
        fx: (w, c) => {
          c.money -= big(c, 8000);
          for (const a of w.people(c.id)) a.need.health = clamp(a.need.health - w.rng.range(0, 5));
          c.boost += 5;
        },
      },
      {
        label: 'Minimiser',
        hint: 'Gratuit, mais des gens peuvent mourir',
        crook: 0.5,
        fx: (w, c) => {
          for (const a of w.people(c.id))
            a.need.health = clamp(a.need.health - w.rng.range(5, 42) * (w.age(a) > 55 ? 1.5 : 1));
          all(w, c, 'La mairie a minimisé l’épidémie', -16);
          c.boost -= 4;
          outcry(w, c, 'healthcare', 16);
        },
      },
    ],
  },
  mafia: {
    title: 'Une invitation à dîner',
    when: (_w, c) => (c.mafia.power > 24 && !c.mafia.pact ? 1.6 : 0),
    text: (c) =>
      `${c.mafia.name[0].toUpperCase() + c.mafia.name.slice(1)} vous invite dans une villa. Ils proposent « de l’ordre dans les rues » contre votre discrétion.`,
    choices: [
      {
        label: 'Accepter le pacte',
        hint: 'Revenu occulte quotidien, compromission croissante',
        crook: 1,
        fx: (_w, c) => {
          c.mafia.pact = true;
          c.dirt = clamp(c.dirt + 10);
          c.crime *= 0.85;
        },
      },
      {
        label: 'Décliner',
        hint: 'Ils n’aiment pas qu’on leur dise non',
        fx: (w, c) => {
          const b = w.of(c.id, 'com');
          if (b.length && w.rng.chance(0.6)) {
            const t = w.rng.pick(b);
            t.fire = 1;
            w.dirtyBuildings.add(t.id);
            w.say(c.id, 'crime', 'Un commerce incendié en guise d’avertissement', { x: t.x, y: t.y, big: true });
          }
        },
      },
      {
        label: 'Y aller avec un micro',
        hint: 'Coup de filet possible, représailles possibles',
        security: 1,
        fx: (w, c) => {
          if (w.rng.chance(0.55)) {
            c.mafia.power *= 0.45;
            c.boost += 9;
            w.say(c.id, 'crime', `Coup de filet historique contre ${c.mafia.name}`, { big: true });
          } else {
            c.boost -= 3;
            c.mafia.power = clamp(c.mafia.power + 8);
            w.say(c.id, 'crime', `Le piège tendu à ${c.mafia.name} a échoué`, { big: true });
          }
        },
      },
    ],
  },
  scandal: {
    title: 'La presse a des documents',
    when: () => 0,
    text: () => 'Un journaliste publie demain une enquête sur vos comptes. Il vous propose de réagir.',
    choices: [
      {
        label: 'Reconnaître et s’excuser',
        hint: 'Dur aujourd’hui, propre demain',
        social: 0.5,
        fx: (_w, c) => {
          c.boost -= 5;
          c.dirt *= 0.3;
          c.secret *= 0.4;
        },
      },
      {
        label: 'Tout nier',
        hint: 'Pile ou face',
        crook: 0.6,
        fx: (w, c) => {
          if (w.rng.chance(0.5)) c.boost += 3;
          else {
            c.boost -= 13;
            w.say(c.id, 'politics', `Les preuves tombent : ${c.mayorName} a menti`, { big: true });
          }
        },
      },
      {
        label: 'Accuser votre bras droit',
        hint: 'Il ou elle ne vous le pardonnera pas',
        crook: 0.4,
        fx: (w, c) => {
          c.boost -= 2;
          c.dirt *= 0.6;
          c.deputy.loyalty = clamp(c.deputy.loyalty - 45);
          w.say(c.id, 'politics', `${c.mayorName} accuse ${c.deputy.name}`, { big: true });
        },
      },
      {
        label: 'Acheter le silence',
        hint: 'Puise dans la caisse noire',
        crook: 1,
        fx: (_w, c) => {
          if (c.secret >= 4000) {
            c.secret -= 4000;
            c.boost += 6;
            c.dirt = clamp(c.dirt + 9);
          } else c.boost -= 8;
        },
      },
    ],
  },
  factory: {
    title: 'Une usine veut s’installer',
    // Nobody asks for a permit where there is no room for a factory.
    when: (w, c) => (c.pop > 100 && landFor(w, c, 'ind', 2) >= 0 ? 1 : 0),
    text: () =>
      'Un industriel promet des emplois et une belle prime d’installation. Les riverains craignent pour leur air. Le chantier commencerait cette nuit.',
    choices: [
      {
        label: 'L’accueillir',
        hint: 'Une grande usine, une prime, et la colère des écologistes',
        fx: (w, c) => {
          c.money += big(c, 9000);
          op(w, c, 0, -13, 1);
          settle(w, c, [3, 2], 3);
          outcry(w, c, 'greenCity');
        },
      },
      {
        label: 'Exiger une usine propre',
        hint: 'Une usine plus petite, une prime réduite',
        social: 0.5,
        fx: (w, c) => {
          c.money += big(c, 3000);
          op(w, c, 0, 4, 1);
          settle(w, c, [2], 2);
        },
      },
      {
        label: 'Refuser',
        hint: 'Les écologistes vous soutiennent, une ville voisine l’accueillera peut-être',
        fx: (w, c) => {
          op(w, c, 0, 12, -1);
          const o = w.cities.find(
            (q) => q.founded && q !== c && !q.player && q.pop > 100 && landFor(w, q, 'ind', 2) >= 0,
          );
          if (o && w.rng.chance(0.6)) settle(w, o, [3, 2], 3, c);
        },
      },
    ],
  },
  schooling: {
    title: 'Le programme fait débat',
    when: (w, c) => (w.of(c.id, 'school').length ? 0.8 : 0),
    text: () =>
      'Des parents demandent plus d’autorité à l’école, d’autres plus de liberté. Les deux camps occupent le préau.',
    choices: [
      { label: 'Soutenir l’autorité', hint: 'Plaît aux traditionnels', security: 0.6, fx: (w, c) => op(w, c, 3, 13) },
      { label: 'Soutenir la liberté', hint: 'Plaît aux progressistes', social: 0.6, fx: (w, c) => op(w, c, 3, -13) },
      {
        label: 'Organiser un débat public',
        hint: 'Coûte un peu, calme les esprits',
        cost: 1500,
        fx: (_w, c) => {
          c.money -= big(c, 1500);
          c.boost += 2;
        },
      },
    ],
  },
  festival: {
    title: 'Un grand festival',
    when: (_w, c) => (c.pop > 90 ? 0.9 : 0),
    text: () => 'Un producteur propose trois jours de musique au cœur de la ville. Il faut avancer les frais.',
    choices: [
      {
        label: 'Financer',
        hint: 'Moral en hausse, recettes incertaines',
        cost: 4500,
        social: 0.4,
        fx: (w, c) => {
          c.money += Math.round(big(c, 4500) * (w.rng.next() * 1.9 - 1));
          c.boost += 5;
          for (const a of w.people(c.id)) a.need.fun = 100;
          w.say(c.id, 'city', `${c.name} vibre au rythme du festival`);
        },
      },
      {
        label: 'Refuser',
        hint: 'Les jeunes râlent',
        fx: (_w, c) => {
          c.boost -= 1.5;
        },
      },
    ],
  },
  border: {
    title: 'Dispute de voisinage',
    when: (w, c) => (w.cities.filter((o) => o.founded).length > 1 && c.pop > 80 ? 0.8 : 0),
    text: (_c, k) => `${k.data.name} accuse votre ville de lui voler ses familles et ses entreprises.`,
    choices: [
      {
        label: 'Proposer une alliance',
        hint: 'Relations en hausse, petit chèque',
        cost: 2500,
        social: 0.6,
        fx: (w, c, k) => {
          c.money -= big(c, 2500);
          rel(w, c, +k.data.id, 22);
        },
      },
      {
        label: 'Répliquer sèchement',
        hint: 'Vos habitants adorent, eux moins',
        security: 0.5,
        fx: (w, c, k) => {
          c.boost += 3;
          rel(w, c, +k.data.id, -24);
        },
      },
    ],
  },
  peace: {
    title: 'Une offre de paix',
    when: () => 0,
    text: () =>
      'Un émissaire ennemi attend dans votre antichambre. Il propose de cesser le feu ce soir, sans vainqueur.',
    choices: [
      {
        label: 'Signer la paix',
        hint: 'Les combats cessent, chacun rentre chez soi',
        social: 1,
        fx: (w, c) => {
          const k = atWar(w, c.id);
          if (k) endWar(w, k, -1, 'les deux maires ont signé');
        },
      },
      {
        label: 'Refuser',
        hint: 'Vous pensez pouvoir gagner',
        security: 0.7,
        fx: (_w, c) => {
          c.boost -= 1;
        },
      },
    ],
  },
  ultimatum: {
    title: 'Un ultimatum',
    when: () => 0,
    text: (c, k) =>
      `${k.data.name ?? 'Une ville voisine'} masse ses troupes et exige ${big(c, 5000).toLocaleString('fr-FR')} €. En cas de refus, ce sera la guerre.`,
    choices: [
      {
        label: 'Payer',
        hint: 'Humiliant, mais personne ne meurt',
        social: 0.6,
        cost: 5000,
        fx: (w, c, k) => {
          const v = big(c, 5000),
            o = w.cities[+k.data.id];
          c.money -= v;
          if (o) o.money += v;
          c.boost -= 5;
          c.truce = Math.max(c.truce, w.day + 48);
        },
      },
      {
        label: 'Refuser',
        hint: 'La guerre éclate aussitôt',
        security: 1,
        fx: (w, c, k) => {
          const o = w.cities[+k.data.id];
          if (o?.founded && !atWar(w, c.id) && !atWar(w, o.id)) declareWar(w, o, c, aim(w, o, c));
        },
      },
    ],
  },
  freedom: {
    title: 'Ils veulent être libres',
    when: () => 0,
    text: (_c, k) =>
      `Une délégation de ${k.data.name ?? 'votre possession'} demande l’indépendance. Elle est venue à pied, avec un drapeau plié dans un sac.`,
    choices: [
      {
        label: 'Accorder l’indépendance',
        hint: 'Plus de tribut, mais une amie pour longtemps',
        social: 1,
        fx: (w, c, k) => void ruleOver(w, c, +k.data.id, 'free'),
      },
      {
        label: 'Alléger le joug',
        hint: 'Tribut réduit de moitié, colonie ramenée au rang de vassale',
        fx: (w, c, k) => {
          const b = w.cities[+k.data.id]?.bond;
          if (!b) return;
          ruleOver(w, c, +k.data.id, 'share', b.share / 2);
          ruleOver(w, c, +k.data.id, 'loosen');
        },
      },
      {
        label: 'Refuser',
        hint: 'La colère va monter là-bas',
        security: 1,
        fx: (w, _c, k) => {
          const b = w.cities[+k.data.id]?.bond;
          if (b) b.unrest = clamp(b.unrest + 14);
        },
      },
    ],
  },
  camp: {
    title: 'Des familles à la rue',
    when: (_w, c) => (c.homeless > 4 ? 2.5 : 0),
    text: (c) => `${c.homeless} personnes dorment dehors. Les riverains et les associations vous interpellent.`,
    choices: [
      {
        label: 'Ouvrir un gymnase',
        hint: 'Solidaire et coûteux',
        social: 1,
        cost: 3000,
        fx: (w, c) => {
          c.money -= big(c, 3000);
          op(w, c, 2, 9, 1);
          for (const a of w.people(c.id))
            if (!a.home) {
              a.need.health = clamp(a.need.health + 20);
              a.mood += 12;
            }
        },
      },
      {
        label: 'Évacuer',
        hint: 'L’ordre avant tout',
        security: 1,
        fx: (w, c) => {
          op(w, c, 1, 9, -2);
          for (const a of w.people(c.id)) if (!a.home) remember(w, a, 'Expulsé·e par la mairie', -30);
          outcry(w, c, 'housing', 14);
        },
      },
      {
        label: 'Bâtir des logements d’urgence',
        hint: 'Le chantier commence ce soir',
        social: 1.1,
        cost: 9000,
        fx: (w, c) => {
          c.money -= big(c, 9000);
          op(w, c, 2, 6, 1);
          const b = raise(w, c, 'res', [2, 1], 2);
          if (b) w.say(c.id, 'city', `Des logements d’urgence sortent de terre à ${c.name}`, { x: b.x, y: b.y });
        },
      },
    ],
  },
};
export function rel(w: World, c: City, id: number, v: number) {
  const o = w.cities[id];
  if (!o) return;
  c.relations[id] = clamp((c.relations[id] ?? 50) + v);
  o.relations[c.id] = clamp((o.relations[c.id] ?? 50) + v);
}

export function openCrisis(w: World, c: City, key: string, data: Crisis['data'] = {}) {
  if (c.crises.some((k) => k.key === key)) return;
  const k: Crisis = { id: w.id(), key, until: w.day + 3, data };
  if (key === 'border') {
    const l = w.cities.filter((q) => q.id !== c.id && q.founded);
    if (!l.length) return;
    const o = w.rng.pick(l);
    k.data = { id: o.id, name: o.name };
  }
  if (c.player) {
    c.crises.push(k);
    w.say(c.id, 'politics', `Décision attendue : ${CRISES[key].title}`);
  } else resolve(w, c, k, pickNpc(w, c, k));
}
export function resolve(w: World, c: City, k: Crisis, i: number) {
  const d = CRISES[k.key],
    ch = d.choices[Math.min(i, d.choices.length - 1)];
  c.crises = c.crises.filter((q) => q !== k);
  ch.fx(w, c, k);
  return ch.label;
}
export function pickNpc(w: World, c: City, k: Crisis): number {
  // Nobody sells off a war they are winning.
  if (k.key === 'peace') {
    const q = atWar(w, c.id);
    return q && edge(w, q, c.id) > 6 ? 1 : 0;
  }
  const p = c.persona,
    honest = c.player ? c.deputy.honesty : p.honest;
  let b = 0,
    s = -1e9;
  CRISES[k.key].choices.forEach((q, i) => {
    const u =
      (q.security ?? 0) * p.security * 0.5 +
      (q.social ?? 0) * (p.social * 0.5 + 12) +
      (q.crook ?? 0) * (46 - honest) * 1.5 -
      // Reluctant when it would empty the coffers, and out of the question on credit unless nothing else is left.
      (q.cost && c.money < big(c, q.cost) * 2 ? (c.money < big(c, q.cost) ? 200 : 60) : 0) +
      w.rng.range(0, 28);
    if (u > s) {
      s = u;
      b = i;
    }
  });
  return b;
}
export function crisesDaily(w: World, c: City) {
  for (const k of [...c.crises])
    if (k.until <= w.day) {
      const l = resolve(w, c, k, pickNpc(w, c, k));
      w.say(
        c.id,
        'politics',
        `Sans réponse du maire, ${c.deputy.name} tranche « ${CRISES[k.key].title} » : ${l.toLowerCase()}`,
        { big: true },
      );
    }
  if (c.pop > 35 && c.crises.length < 2 && w.rng.chance(0.13)) {
    const l = Object.entries(CRISES)
      .map(([k, d]) => [k, d.when(w, c)] as [string, number])
      .filter((x) => x[1] > 0);
    let t = w.rng.next() * l.reduce((s, x) => s + x[1], 0);
    for (const [k, v] of l)
      if ((t -= v) <= 0) {
        openCrisis(w, c, k);
        break;
      }
  }
}
export const crisisDTO = (c: City, k: Crisis): CrisisDTO => ({
  id: k.id,
  title: CRISES[k.key].title,
  text: CRISES[k.key].text(c, k),
  until: k.until,
  choices: CRISES[k.key].choices.map((q) => ({
    label: q.label,
    hint: q.hint + (q.cost ? ` (${big(c, q.cost).toLocaleString('fr-FR')} €)` : ''),
  })),
});
