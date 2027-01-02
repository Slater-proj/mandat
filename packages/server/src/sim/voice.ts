/**
 * What people say, and how. The facts come from their own life and from the town; the tone from their character. The same
 * question asked twice does not get the same sentence, and nobody speaks of themselves as if they were somebody else.
 * Display only: nothing here changes the simulation, nor draws from its random numbers.
 */
import {
  AXES,
  type Axis,
  BUILDINGS,
  cultureOf,
  FAITHS,
  GOALS_OF_LIFE,
  HOBBIES,
  humourDef,
  humourOf,
  WEATHERS,
} from '@mandat/shared';
import { classOf } from './estate.ts';
import { feeling } from './feelings.ts';
import { badNeighbour } from './nuisance.ts';
import { pitches } from './persuade.ts';
import { that, told } from './rumours.ts';
import { thought } from './thoughts.ts';
import { atWar } from './war.ts';
import type { Agent, City, Player, World } from './world.ts';

/** Ways of speaking. */
type Tone = 'gruff' | 'warm' | 'shy' | 'sly' | 'proud' | 'grave' | 'plain';
export function toneOf(a: Agent): Tone {
  const t = a.tr,
    l: [Tone, number][] = [
      ['gruff', t.agr - 60],
      ['warm', Math.min(t.soc - 56, 58 - t.agr)],
      ['shy', 38 - t.soc],
      ['sly', 36 - t.hon],
      ['proud', t.amb - 66],
      ['grave', t.con - 68],
    ];
  const best = l.sort((x, y) => y[1] - x[1])[0];
  return best[1] > 0 ? best[0] : 'plain';
}
const OPEN: Record<Tone, string[]> = {
  gruff: ['Bon. ', 'Écoutez. ', 'Je vais être direct. ', 'Pff. '],
  warm: ['Ah, c’est gentil de demander. ', 'Vous savez… ', 'Oh, venez, je vous raconte. '],
  shy: ['Euh… ', 'Je ne sais pas trop… ', 'Oh. '],
  sly: ['Entre nous… ', 'Ça reste entre nous ? ', 'Hm. '],
  proud: ['Vous tombez bien. ', 'Je vais vous dire. ', 'Bonne question. '],
  grave: ['Voyons. ', 'Soyons précis. ', 'À vrai dire… '],
  plain: ['Eh bien… ', 'Ma foi… ', ''],
};
const CLOSE: Record<Tone, string[]> = {
  gruff: [' Voilà, c’est dit.', ' Et je pèse mes mots.', ' Autre chose ?'],
  warm: [' Et vous, ça va ?', ' Repassez quand vous voulez.', ' Ça fait du bien d’en parler.'],
  shy: [' Enfin, je crois.', ' Désolé·e, je parle trop.', ''],
  sly: [' Vous n’avez rien entendu.', ' Je dis ça, je ne dis rien.', ''],
  proud: [' Et ce n’est qu’un début.', ' Retenez mon nom.', ''],
  grave: [' Les faits sont là.', ' J’y ai réfléchi longtemps.', ''],
  plain: ['', '', ''],
};
/** A number drawn from who speaks, when, and what was asked. */
const seed = (w: World, a: Agent, text: string) => {
  let s = a.id * 7919 + w.day * 104729 + 17;
  for (const ch of text) s = (s * 31 + ch.charCodeAt(0)) % 2147483647;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
};
const ISSUE: Record<Axis, [string, string]> = {
  eco: [
    'On ne mange pas des arbres. Il faut des usines, du travail',
    'Sans rivière propre et sans forêt, le reste ne vaut rien',
  ],
  security: [
    'Qu’on laisse les gens respirer, un policier à chaque coin de rue n’a jamais rendu personne heureux',
    'D’abord la sécurité. Sans elle, rien ne tient',
  ],
  social: [
    'Que chacun se débrouille, c’est comme ça qu’on avance',
    'On ne laisse personne sur le bord de la route, c’est tout',
  ],
  tradition: [
    'Il faut que ça bouge, on vit encore comme nos grands-parents',
    'On a des racines ici. Ce serait bien de s’en souvenir',
  ],
  liberty: ['À la ville de prendre les choses en main', 'Moins la mairie s’en mêle, mieux je me porte'],
};
export interface Talk {
  w: World;
  a: Agent;
  c: City;
  p: Player;
  /** The one asking runs this town. */
  boss: boolean;
  /** The one answering does. */
  self: boolean;
  r: () => number;
}
/** « de le » does not exist in French. */
const ofThe = (s: string) => (s.startsWith('le ') ? `du ${s.slice(3)}` : `de ${s}`);
type Said = string | false | null | undefined | 0;
const first = (w: World, id: number) => w.agents.get(id)?.first ?? '';
/** How this person is tied to somebody else: said in their own words. */
function tie(a: Agent, b: Agent): string {
  const him = b.sex === 0;
  if (a.partner === b.id) return him ? 'mon mari' : 'ma femme';
  if (a.parents.includes(b.id)) return him ? 'mon père' : 'ma mère';
  if (a.kids.includes(b.id)) return him ? 'mon fils' : 'ma fille';
  if (a.parents.some((q) => b.parents.includes(q))) return him ? 'mon frère' : 'ma sœur';
  const f = a.friends.find((q) => q[0] === b.id);
  if (f) return f[1] < 0 ? 'quelqu’un que j’évite' : f[1] > 45 ? 'quelqu’un de très cher' : 'une connaissance';
  if (a.job && a.job === b.job) return 'un visage du travail';
  if (a.home && a.home === b.home) return 'quelqu’un de mon immeuble';
  return '';
}
/** Somebody named in the question, looked for among those this person can know. */
export function named(w: World, a: Agent, text: string): Agent | null {
  const words = new Set(text.split(/[^\p{L}-]+/u).filter((q) => q.length > 2)),
    plain = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
  let best: Agent | null = null,
    top = 0;
  for (const b of w.people(a.city)) {
    if (b === a) continue;
    const f = words.has(plain(b.first)),
      l = words.has(plain(b.last));
    if (!f && !l) continue;
    // A first name alone only means somebody close.
    const s = (f && l ? 10 : 0) + (tie(a, b) ? 5 : 0) + (f ? 1 : 0);
    if (s > top) {
      top = s;
      best = b;
    }
  }
  return top >= 5 ? best : null;
}
function ofSomebody({ w, a }: Talk, b: Agent): Said[] {
  const t = tie(a, b),
    k = a.friends.find((q) => q[0] === b.id)?.[1] ?? 0,
    who = `${b.first}${t ? `, c’est ${t}` : ''}`,
    job = b.title ? `${b.first} travaille comme ${b.title}` : `${b.first} n’a pas de travail en ce moment`;
  if (!t) return [`${w.name(b)} ? De nom, sans plus.`, `On se croise. ${job}, je crois.`];
  if (k < 0)
    return [`${b.first} ? Changeons de sujet.`, `${b.first} et moi, on ne se parle plus. Et c’est très bien ainsi.`];
  return [
    `${who}. ${b.mood < 40 ? 'Ça ne va pas fort, en ce moment.' : 'Ça va plutôt bien, je touche du bois.'}`,
    `${who}. ${job}.`,
    a.partner === b.id && `${b.first} ? Sans ${b.sex ? 'elle' : 'lui'}, je ne sais pas où je serais.`,
  ];
}
/** What each subject inspires. Several sentences that all fit: one is drawn. */
const SAY: Record<string, (t: Talk) => Said[]> = {
  war({ w, a, c, self }) {
    const k = atWar(w, c.id);
    if (!k)
      return a.op[1] > 25
        ? [
            'Une ville sans défense, c’est une ville à prendre. Pensez-y.',
            'Une caserne de plus ne ferait de mal à personne.',
          ]
        : ['Tant qu’on ne parle pas de guerre, je dors bien.', 'Les armes, moins j’en vois, mieux je me porte.'];
    const o = w.cities[k.a === c.id ? k.b : k.a].name;
    if (self) return [`Chaque nuit je compte ceux que j’envoie contre ${o}. Je n’ai pas le droit de trembler.`];
    return a.op[1] > 20
      ? [`${o} l’a cherché. Qu’on en finisse, et vite.`, `Donnez-nous de quoi tenir, et ${o} regrettera.`]
      : [
          `Chaque sirène me retourne le ventre. Faites la paix avec ${o}.`,
          'Je descends à l’abri avec un sac et une photo. Voilà ma vie.',
        ];
  },
  rumeur({ w, a }) {
    const q = [...a.rum].sort((x, y) => y[1] - x[1])[0],
      r = q && w.rumours.find((k) => k.id === q[0]);
    if (!q || !r)
      return a.tr.soc > 55
        ? ['Rien de neuf, et pourtant j’écoute.', 'Calme plat. Même au café, on parle du temps.']
        : ['Je ne me mêle pas des affaires des autres.'];
    const by = first(w, q[3]),
      what = that(told(r, q[2]));
    return [
      `${by ? `${by} m’a dit ${what}` : `On m’a dit ${what}`}. ${
        q[1] > 65
          ? 'Moi, j’y crois.'
          : q[1] > 35
            ? 'Il n’y a pas de fumée sans feu, non ?'
            : 'Je n’y crois pas une seconde.'
      }`,
    ];
  },
  maire(t) {
    const { w, a, c, self, boss, p } = t,
      kin = c.mayorAgent ? w.agents.get(c.mayorAgent) : undefined;
    if (self) {
      const fans = c.trust,
        dream = c.promises.length
          ? 'Mes promesses, je les relis chaque matin'
          : 'Je n’ai rien promis que je ne puisse tenir';
      return [
        `Le maire ? C’est moi. ${fans > 60 ? 'On me salue dans la rue, je ne m’y habitue pas.' : fans > 40 ? 'Certains m’aiment, d’autres moins. C’est le métier.' : 'Et je sais ce qu’on dit dans mon dos.'}`,
        `Vous l’avez devant vous. ${dream}.`,
        `Je dirige ${c.name}, alors ne me demandez pas d’être objectif·ve. ${c.money < 0 ? 'Les caisses sont vides, c’est mon plus gros souci.' : 'La ville tient debout, et j’en suis fier·ère.'}`,
      ];
    }
    if (kin && tie(a, kin) && kin.partner !== 0 && /mon |ma /.test(tie(a, kin)))
      return [
        `${kin.first} ? C’est ${tie(a, kin)}, voyons. Je ne vais pas en dire du mal.`,
        `Vous parlez de ${tie(a, kin)}. À la maison, on évite la politique.`,
      ];
    if (c.candidates.some((q) => q.name === w.name(a)))
      return [
        `Je me présente contre ${boss ? 'vous' : c.mayorName}. Vous devinez ce que j’en pense.`,
        'Votez pour moi, et on en reparle.',
      ];
    const who = boss ? 'Vous' : c.mayorName,
      v = boss ? ['faites', 'avez', 'êtes', 'vous'] : ['fait', 'a', 'est', 'lui'],
      tax = c.taxes.income > 11;
    if (a.trust > 68)
      return [
        `Honnêtement ? ${who} ${v[0]} du bon travail.`,
        `${who} ${v[2]} à l’écoute. Ce n’est pas si courant.`,
        c.candidates.length && a.vote === c.mayorName && `${who} ${v[1]} ma voix.`,
      ];
    if (a.trust < 32)
      return [
        `${who} ? Je n’y crois plus.${tax ? ' Avec ces impôts, en plus.' : ''}`,
        a.tr.agr > 58
          ? 'Dehors, et vite.'
          : `J’ai fait confiance une fois. ${boss ? 'Pas deux.' : 'On ne m’y reprendra pas.'}`,
        c.scandals > 0 && `Avec toutes ces affaires ? ${who} ${boss ? 'devriez' : 'devrait'} avoir honte.`,
      ];
    return [
      `J’attends de voir.${c.promises.length ? ' Des promesses, on en a entendu.' : ''}`,
      `${who} ${v[0]} ce que ${boss ? 'vous pouvez' : 'n’importe qui ferait'}. Rien de bien, rien de grave.`,
      p.city < 0 && 'Pourquoi, vous comptez vous présenter ?',
    ];
  },
  famille({ w, a }) {
    const kids = a.kids.map((k) => first(w, k)).filter(Boolean),
      love = first(w, a.partner);
    if (a.due) return ['On attend un heureux événement. Je n’en dors plus.', 'Bientôt un de plus à la maison !'];
    if (love)
      return [
        `${love} et moi, on tient bon.${kids.length ? ` Et ${kids.slice(0, 2).join(' et ')} ${kids.length > 1 ? 'grandissent' : 'grandit'} trop vite.` : ' Les enfants, on verra.'}`,
        `${love} me supporte, c’est dire.`,
      ];
    if (kids.length)
      return [
        `J’élève ${kids[0]} comme je peux.`,
        `Il n’y a que moi pour ${kids.slice(0, 2).join(' et ')}. On s’en sort.`,
      ];
    return a.tr.soc > 55
      ? ['Personne à la maison, mais du monde au café.', 'Le cœur est libre. Faites passer le mot.']
      : ['Je vis seul·e. Ça me va, la plupart du temps.', 'Le silence, on s’y attache.'];
  },
  travail({ w, a, c, self }) {
    const age = w.age(a),
      b = w.buildings.get(a.job);
    if (self)
      return [
        `Maire de ${c.name}, à plein temps et sans dimanche.`,
        'Des dossiers, des mains à serrer, des colères à calmer. Et je recommence.',
      ];
    if (a.job && b)
      return [
        `Je suis ${a.title}, ${Math.round(a.wage)} € par jour. ${a.money < 200 ? 'Et pourtant le mois est trop long.' : a.tr.amb > 60 ? 'Mais je vise plus haut.' : 'On s’y fait.'}`,
        b.owner === a.id
          ? 'C’est ma boutique. J’ouvre avant tout le monde et je ferme après.'
          : `${a.title[0].toUpperCase()}${a.title.slice(1)}. ${a.need.energy < 40 ? 'Je rentre sur les genoux.' : 'Les collègues sont corrects.'}`,
      ];
    if (age >= 64)
      return [
        'La retraite ! J’ai donné, à mon tour de regarder les autres courir.',
        'Je ne travaille plus, et je n’ai jamais eu autant à faire.',
      ];
    if (age < 18)
      return ['Je suis encore à l’école.', 'Plus tard ? Je ne sais pas. Pas comme mes parents, en tout cas.'];
    if (classOf(w, a) >= 3)
      return [
        'Je vis de ce que j’ai. Travailler pour quoi faire ?',
        'Mes affaires tournent sans moi. C’est le but, non ?',
      ];
    return [
      `Je cherche. ${c.jobs > c.employed + 5 ? 'Il y a des places, mais jamais pour moi.' : 'Il n’y a rien ici.'}`,
      'On me dit de repasser. Je repasse.',
    ];
  },
  argent({ w, a, c }) {
    const k = classOf(w, a);
    return [
      a.money < 200
        ? 'Je compte chaque pièce. Vous connaissez le prix du pain ?'
        : k > 2
          ? 'Je ne me plains pas. Ce serait indécent.'
          : 'On ne roule pas sur l’or, mais on mange à notre faim.',
      c.taxes.income > 11
        ? `${c.taxes.income} % d’impôt ! On travaille pour la mairie, ma parole.`
        : `${c.taxes.income} % d’impôt, ça reste raisonnable. Tant que ça ne monte pas.`,
      w.agents.get(a.partner) && 'À deux salaires, ça passe. Tout juste.',
    ];
  },
  quartier({ w, a }) {
    const h = w.buildings.get(a.home),
      i = h ? w.cellOf(h) : 0,
      bad = h && badNeighbour(w, i);
    if (!h) return ['Mon quartier ? Je dors dehors.', 'Un banc, un porche. Voilà mon adresse.'];
    if (!h.on) return [`${h.why || 'Plus rien ne marche'} chez moi. Commencez par là.`];
    const l: Said[] = [
      w.danger[i] > 30 && 'Le soir, je rentre vite. Les rues ne sont pas sûres.',
      w.pollution[i] > 30 && 'L’air pique la gorge. On ferme les fenêtres.',
      bad && `Vivre à côté ${ofThe(bad.name)}… Vous en voudriez, vous, sous vos fenêtres ?`,
      w.cover.health[i] < 20 && 'Le premier médecin est à l’autre bout de la ville.',
      a.job > 0 && h.ask > 60 && `${Math.round(h.ask)} € de loyer par jour. Pour ça, je voudrais au moins la vue.`,
    ].filter(Boolean);
    if (l.length) return l;
    return w.cover.green[i] > 40
      ? [
          'On est bien. Le parc est à deux pas.',
          'Des arbres, des voisins corrects. Je ne bougerais pour rien au monde.',
        ]
      : ['C’est correct. Un peu de vert ne ferait pas de mal.', 'Ça va. Un peu gris, mais ça va.'];
  },
  loisir({ a }) {
    return [
      `Moi, c’est ${HOBBIES[a.hobby]}. ${a.need.fun < 45 ? 'Mais je n’ai plus une minute à moi.' : 'Dès que je peux.'}`,
      `${HOBBIES[a.hobby][0].toUpperCase()}${HOBBIES[a.hobby].slice(1)}, toujours. ${a.tr.soc > 55 ? 'Avec les copains, c’est mieux.' : 'Seul·e, au calme.'}`,
    ];
  },
  souvenir({ a }) {
    const m = [...a.mem].sort((x, y) => Math.abs(y.v) - Math.abs(x.v)),
      s = a.story.at(-1);
    return [
      m[0] && `${m[0].t}. ${m[0].v > 0 ? 'Le plus beau moment depuis longtemps.' : 'Je n’ai pas digéré.'}`,
      m[1] && `${m[1].t}. ${m[1].v > 0 ? 'J’en souris encore.' : 'Ça m’a coûté.'}`,
      s && `${s[1]}. C’est ce jour-là que ma vie a tourné.`,
      !m.length && !s && 'Rien d’extraordinaire. Ça viendra peut-être.',
    ];
  },
  roots({ a }) {
    return a.faith
      ? [`${FAITHS[a.faith]}, oui. ${a.devotion > 60 ? 'Ça me tient debout.' : 'De loin en loin.'}`]
      : ['Je crois surtout à ce que je vois.', 'La foi, je la laisse à ceux qui en ont besoin.'];
  },
  envie({ w, a, self, c }) {
    const h = w.buildings.get(a.home),
      i = h ? w.cellOf(h) : 0,
      n = a.need,
      age = w.age(a);
    if (self)
      return [
        c.money < 5000 ? 'De l’argent. Tout le reste en découle.' : 'Du temps. Tout le monde veut tout, tout de suite.',
        'Qu’on me laisse finir ce que j’ai commencé.',
      ];
    const l: [number, string][] = [
      [n.health, w.cover.health[i] < 30 ? 'Un médecin dans le quartier.' : 'La santé, simplement.'],
      [n.fun, 'Un endroit où se changer les idées.'],
      [n.social, 'Voir du monde. On vit les uns à côté des autres.'],
      [a.job || age > 63 || age < 18 || classOf(w, a) > 2 ? 100 : 20, 'Un travail. Un vrai.'],
      [a.money < 200 ? 25 : 100, 'Finir le mois sans compter.'],
      [h ? 100 : 0, 'Un toit.'],
      [100 - w.danger[i], 'Rentrer chez moi le soir sans me retourner.'],
    ];
    return [l.sort((x, y) => x[0] - y[0])[0][1], a.goal && `Ce que je veux, au fond ? ${GOALS_OF_LIFE[a.goal]}.`];
  },
  salut({ a, r }) {
    return a.mood > 62
      ? ['Bonjour ! Belle journée, non ?', 'Ah, bonjour ! Ça va très bien, et vous ?']
      : a.mood > 42
        ? ['Bonjour. Ça va, on fait aller.', 'Bonjour. Je n’ai pas à me plaindre.']
        : [
            a.tr.agr > 58 ? 'Qu’est-ce que vous voulez ?' : 'Bof. J’ai connu mieux.',
            r() < 0.5 && 'Bonjour. Pas terrible, si vous voulez savoir.',
          ];
  },
  identite({ w, a, c, self }) {
    return [
      self
        ? `${w.name(a)}, maire de ${c.name}. Vous ne m’avez pas reconnu·e ?`
        : `${w.name(a)}, ${w.age(a)} ans.${a.title ? ` ${a.title[0].toUpperCase()}${a.title.slice(1)}.` : ''} ${a.origin < 0 ? 'Né·e ici.' : `Je suis arrivé·e à ${c.name} avec une valise.`}`,
      `On m’appelle ${a.first}. ${a.tr.soc > 55 ? 'Tout le monde me connaît, par ici.' : 'Vous êtes de la mairie ?'}`,
    ];
  },
  action({ w, a }) {
    const b = w.buildings.get(a.at),
      at = b ? BUILDINGS[b.type].name.toLowerCase() : '';
    const now: Record<string, string> = {
      work: 'Je travaille, ça se voit, non ?',
      study: 'Je suis en cours. Chut.',
      eat: 'Je mange un morceau.',
      shop: 'Je fais mes courses. Tout a encore augmenté.',
      leisure: 'Je me détends un peu.',
      worship: 'Je me recueille.',
      social: 'Je vois des amis.',
      clinic: 'J’attends le médecin.',
      protest: 'Je manifeste. Et je ne suis pas près de rentrer.',
      gather: 'Je fais la fête. Venez, il reste de la place !',
      listen: 'J’écoute le maire. Enfin, j’essaie : chut.',
      home: 'Rien. Je suis chez moi, et c’est très bien.',
      sleep: 'Je dormais.',
      hunt: 'Je suis sur une piste. Parlez moins fort.',
      crime: 'Moi ? Rien. Je me promène.',
      deal: 'J’attends quelqu’un.',
      brawl: 'Ce n’est pas le moment !',
      shelter: 'Je me mets à l’abri, faites-en autant !',
    };
    return [
      `${now[a.act] ?? 'Je prends l’air.'}${at && b?.type !== 'res' && a.act === 'leisure' ? ` On est bien, ici : ${at}.` : ''}`,
    ];
  },
  sante({ w, a }) {
    const h = w.buildings.get(a.home);
    return a.need.health < 45
      ? [
          w.cover.health[h ? w.cellOf(h) : 0] < 20
            ? 'Pas bien, non. Et pas un médecin à la ronde.'
            : 'Je me soigne. Ça prend le temps que ça prend.',
        ]
      : w.age(a) > 65
        ? ['Les genoux, le dos… Mais la tête va bien.', 'À mon âge, se lever est déjà une victoire.']
        : ['Solide comme un roc.', 'La santé, ça va. Je touche du bois.'];
  },
  crime({ w, a, c }) {
    if (a.crook > 1 || a.gang) return ['La police ? Connais pas.', 'Vous posez beaucoup de questions, vous.'];
    const h = w.buildings.get(a.home);
    return h && w.danger[w.cellOf(h)] > 30
      ? [
          'On a mis un deuxième verrou. Ça vous répond ?',
          'Des bandes, le soir, en bas. On baisse les yeux et on passe.',
        ]
      : [
          c.crime > 40 ? 'Chez moi ça va, mais la ville, la nuit…' : 'On laisse encore la porte ouverte, c’est dire.',
          'Les policiers font ce qu’ils peuvent.',
        ];
  },
  meteo({ w, a }) {
    return [
      `${WEATHERS[w.weather.kind] ?? 'Un drôle de temps'}, ${Math.round(w.weather.temp)} degrés. ${w.weather.temp > 28 ? 'On étouffe.' : w.weather.temp < 3 ? 'Couvrez-vous.' : 'On a vu pire.'}`,
      a.hobby === 1 ? 'Le jardin, lui, sait toujours quel temps il fait.' : 'Le temps ? Il passe.',
    ];
  },
  idees({ a }) {
    let k = 0;
    a.op.forEach((v, i) => {
      if (Math.abs(v) > Math.abs(a.op[k])) k = i;
    });
    return Math.abs(a.op[k]) < 18
      ? ['La politique, moi… Tant que l’eau coule au robinet.', 'Je ne suis d’aucun bord. Je regarde ce qui marche.']
      : [`${ISSUE[AXES[k]][a.op[k] > 0 ? 1 : 0]}.`];
  },
  avenir({ a, w }) {
    return [
      a.goal ? `${GOALS_OF_LIFE[a.goal]}. Tout le reste, c’est du vent.` : 'Je prends les jours comme ils viennent.',
      w.age(a) > 60
        ? 'L’avenir, je le laisse aux jeunes.'
        : a.tr.amb > 60
          ? 'Dans dix ans, vous me demanderez rendez-vous.'
          : 'Une petite vie tranquille, ça me suffirait.',
    ];
  },
  merci: () => ['Pas de quoi.', 'C’est normal.', 'Oh, je vous en prie.'],
  flatte: ({ a }) =>
    a.tr.agr > 62 || a.tr.hon > 75
      ? ['Gardez vos compliments.', 'Vous voulez quelque chose, vous.']
      : ['Arrêtez, je vais rougir.', 'C’est la meilleure chose qu’on m’ait dite de la semaine.'],
  insulte: ({ a }) =>
    a.tr.agr > 55
      ? ['Répétez ça ?', 'Dégagez avant que je m’énerve.', 'C’est vous qui dites ça ? Regardez-vous.']
      : ['Il n’y a pas besoin d’être méchant.', 'Je préfère m’en aller.', 'Vous avez passé une mauvaise journée ?'],
  blague: ({ a, c }) =>
    a.mood < 40
      ? ['Je n’ai pas le cœur à rire.']
      : [`Une blague ? Le budget de ${c.name}.`, 'C’est un maire qui entre dans un café… Non, vous la connaissez.'],
  ville({ w, c }) {
    const o = w.cities.filter((q) => q.founded && q.id !== c.id).sort((x, y) => y.pop - x.pop)[0];
    return [
      o
        ? `${o.name} ? ${(c.relations[o.id] ?? 50) < 35 ? 'Des voleurs de terres. Je n’y mets plus les pieds.' : 'J’y ai de la famille. C’est plus grand, mais on s’y perd.'}`
        : `Il n’y a que ${c.name}, et ça me suffit.`,
      `${c.name}, je la connais par cœur. ${c.pop > 250 ? 'Elle pousse trop vite à mon goût.' : 'Tout le monde s’y dit bonjour.'}`,
    ];
  },
  animaux: ({ a }) => [
    a.act === 'hunt' || a.way
      ? 'Un bon chasseur ne prend que ce qu’il mange.'
      : 'Les cerfs ne s’approchent plus. Ils ont compris, eux.',
    'Le chien du voisin aboie, mais il n’a jamais mordu.',
  ],
};
/** A full reply. `again`: the same subject was just raised. */
export function speech(w: World, a: Agent, p: Player, theme: string, text: string, again = false): string {
  const c = w.cities[a.city],
    r = seed(w, a, text),
    age = w.age(a),
    t: Talk = { w, a, c, p, r, boss: c.player === p.id, self: c.mayorAgent === a.id && !c.player },
    pick = <T>(l: T[]) => l[Math.floor(r() * l.length)];
  if (age < 7) {
    const l = [
      a.need.fun < 50 ? 'Tu veux jouer avec moi ?' : 'Maman dit que tu es important. C’est vrai ?',
      'J’ai vu un lapin ! Un énorme !',
      'Pourquoi tu poses des questions ?',
    ];
    return pick(l);
  }
  const who = named(w, a, text),
    l = (who ? ofSomebody(t, who) : (SAY[theme]?.(t) ?? [thought(w, a)])).filter((q): q is string => !!q),
    core = pick(l) ?? thought(w, a),
    tone = toneOf(a),
    f = feeling(w, a).key;
  if (theme === 'insulte' || theme === 'merci') return core;
  let open = '',
    close = '';
  if (again) open = pick(['Encore ? ', 'Je vous l’ai déjà dit. ', 'Vous insistez. ']);
  else if (age < 14) open = pick(['Ben… ', 'Euh… ', '']);
  else if (r() < 0.55) open = pick(OPEN[tone]);
  if (r() < 0.42) close = pick(age < 14 ? CLOSE[tone] : [...humourDef(humourOf(a.id, a.tr)).says]);
  else if (r() < 0.3) close = pick(CLOSE[tone]);
  else if (r() < 0.16 && !t.self) close = ` ${pick([...cultureOf(c.folk).sayings])}`;
  if (!close && r() < 0.35)
    close =
      f === 'rage'
        ? ' Et ne me demandez pas de sourire.'
        : f === 'sad'
          ? ' Enfin. Peu importe.'
          : f === 'tired'
            ? ' Pardon, je tombe de sommeil.'
            : f === 'joy'
              ? ' La vie est belle, parfois.'
              : '';
  if (t.boss && a.trust < 32 && !close) close = ' Mais ça, vous le saviez déjà.';
  return `${open}${core}${close}`;
}
/** Questions worth asking this very person. */
export function asks(w: World, a: Agent): string[] {
  const c = w.cities[a.city],
    l: string[] = [];
  if (c.mayorAgent === a.id && !c.player) l.push('Comment allez-vous diriger la ville ?', 'De quoi avez-vous besoin ?');
  else l.push('Que pensez-vous du maire ?');
  const f = feeling(w, a);
  if (f.key === 'sad' || f.key === 'worry' || f.key === 'fear') l.push('De quoi avez-vous besoin ?');
  if (a.rum.length) l.push('Quelle est la dernière rumeur ?');
  const love = w.agents.get(a.partner);
  if (love) l.push(`Comment va ${love.first} ?`);
  if (a.job) l.push('Et le travail ?');
  else l.push('Que faites-vous de vos journées ?');
  l.push('Comment est votre quartier ?', 'Quelles sont vos idées ?', 'Votre meilleur souvenir ?', 'Et l’avenir ?');
  // Something to say, and not only to ask: what this person would like to hear.
  const say = c.player > 0 && w.age(a) >= 16 ? pitches(w, a) : [];
  return [...say, ...new Set(l)].slice(0, 7);
}
