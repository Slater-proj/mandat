/**
 * Objectives: the campaign, the challenges, and the ambitions that unlock monuments.
 * Pure content. What the choices do is in the server's `quest.ts`; how texts are filled in is `tell`, below.
 */
import type { BType } from './catalog.ts';

export type Metric =
  | 'pop'
  | 'money'
  | 'trust'
  | 'mood'
  | 'crime'
  | 'jobless'
  | 'homeless'
  | 'health'
  | 'river'
  | 'smoke'
  | 'mafia'
  | 'power'
  | 'tech'
  | 'terms'
  | 'allies'
  | 'home'
  | 'medals'
  | 'mayor'
  | 'land'
  | 'bio'
  | 'exports'
  | 'might'
  /** Deposits found, sites on a deposit, factories at work, foreign contracts honoured. */
  | 'veins'
  | 'digs'
  | 'plants'
  | 'kept'
  /** Cities allied or absorbed, foreign threats and disasters lived through since the start. */
  | 'reach'
  | 'stood'
  | 'endured'
  | `b:${BType}`;
/** Something to reach: at least `v`, or at most when `less`. `grow` raises the bar for a city that is already large. */
export interface Aim {
  m: Metric;
  v: number;
  less?: boolean;
  grow?: number;
  text: string;
  unit?: '%' | '€';
}

// --- The campaign -------------------------------------------------------------------------------
/** Inhabitants who play a part. They are real citizens, chosen when the story needs them. */
export type Part = 'press' | 'doc' | 'old';
export type Mark =
  | 'kept'
  | 'public'
  | 'burnt'
  | 'open'
  | 'patient'
  | 'closed'
  | 'dug'
  | 'concrete'
  | 'sample'
  | 'sold'
  | 'refused'
  | 'trap'
  | 'probe'
  | 'lie'
  | 'guard'
  | 'oath'
  | 'exiled'
  | 'council'
  | 'testify'
  | 'judges'
  | 'deal';
/** A line of text, or a line told only to those who made (or, with `!`, did not make) a choice. */
export type Line = string | [Mark | `!${Mark}`, string];
export interface Scene {
  title: string;
  who?: Part | 'deputy' | 'heir';
  lines: Line[];
  choices: { mark: Mark; label: string; hint: string }[];
}
export interface Chapter extends Scene {
  /** What must be true, together, for the story to move on. */
  aims: Aim[];
}
export const HEIR = 'Armand Vauclair';
export const CHAPTERS: Chapter[] = [
  {
    title: 'Une lettre sous la porte',
    who: 'deputy',
    lines: [
      'La première nuit, quelqu’un a glissé une enveloppe sous la porte de la mairie. Pas de timbre. Une écriture qui tremble.',
      '« Avant $city, il y avait Vauclair : une usine, quatre cents familles, un clocher. Tout a brûlé en une nuit. On vous a dit que ce terrain était vierge. Demandez-vous qui vous l’a dit. »',
      '$deputy relit la lettre deux fois, puis la repose loin de la fenêtre.',
    ],
    choices: [
      { mark: 'kept', label: 'La garder sous clé', hint: 'Une première pièce au dossier, sans bruit' },
      { mark: 'public', label: 'La lire en public', hint: 'La confiance monte. Quelqu’un, quelque part, écoute' },
      { mark: 'burnt', label: 'La brûler', hint: 'Un souci de moins. Une preuve de moins aussi' },
    ],
    aims: [
      { m: 'pop', v: 35, text: 'Accueillir 35 habitants' },
      { m: 'power', v: 10, text: 'Garder une réserve de courant', unit: '%' },
      { m: 'b:clinic', v: 1, text: 'Ouvrir un centre de soins' },
    ],
  },
  {
    title: 'Une question de trop',
    who: 'press',
    lines: [
      '$press ne passe pas inaperçu[press:|e] : toujours un carnet, toujours une question de plus.',
      '« J’ai retrouvé une photo. L’usine Vauclair, la veille de l’incendie. Au premier rang, des enfants. Quatre cents familles, et pas une plaque, pas une ligne dans les registres. »',
      [
        'public',
        '« Vous avez lu cette lettre devant tout le monde. C’est pour ça que je viens vous voir vous, et pas la région. »',
      ],
      ['burnt', '« On raconte que vous avez brûlé du courrier, le premier soir. J’espère que c’était une facture. »'],
      '« Alors, vous m’aidez, ou vous me surveillez ? »',
    ],
    choices: [
      {
        mark: 'open',
        label: 'Ouvrir les archives',
        hint: 'L’enquête avance vite, et tout le monde le saura',
      },
      { mark: 'patient', label: 'Demander un peu de temps', hint: 'Ni ami, ni ennemi : l’enquête avance lentement' },
      { mark: 'closed', label: 'Lui fermer la porte', hint: 'La mafia apprécie la discrétion. La presse, moins' },
    ],
    aims: [
      { m: 'pop', v: 90, text: 'Atteindre 90 habitants' },
      { m: 'b:school', v: 1, text: 'Bâtir un groupe scolaire' },
      { m: 'jobless', v: 25, less: true, text: 'Ramener le chômage sous 25 %', unit: '%' },
    ],
  },
  {
    title: 'Les fûts',
    who: 'doc',
    lines: [
      'En creusant une tranchée, une équipe a percé un fût rouillé. Derrière, il y en a d’autres : alignés, numérotés, soigneusement enterrés. « V. & Fils » sur chaque couvercle.',
      '$doc a fait bouillir l’eau du quartier sans attendre votre accord. « Je soigne des toux qui n’ont pas de nom. Maintenant, j’ai une idée du nom. »',
      ['closed', 'Une équipe de $press filmait déjà depuis le trottoir d’en face.'],
    ],
    choices: [
      {
        mark: 'dug',
        label: 'Tout déterrer, au grand jour',
        hint: '9 000 €. La rivière se remet, le dossier s’épaissit',
      },
      {
        mark: 'concrete',
        label: 'Couler une dalle de béton',
        hint: '1 500 €. On n’en parle plus, sauf si quelqu’un parle',
      },
      { mark: 'sample', label: 'Confier un échantillon à la presse', hint: 'Une preuve solide, et une belle frayeur' },
    ],
    aims: [
      { m: 'river', v: 72, text: 'Retrouver une rivière propre', unit: '%' },
      { m: 'health', v: 60, text: 'Mettre les soins à portée de tous', unit: '%' },
      { m: 'pop', v: 130, text: 'Atteindre 130 habitants' },
    ],
  },
  {
    title: 'L’héritier',
    who: 'heir',
    lines: [
      'Une voiture trop propre pour nos rues. $heir en descend, parle bas et sourit longtemps.',
      '« Mon père a commis des erreurs. Je viens les réparer : vingt-cinq mille euros pour votre ville, une fondation, un nom sur une façade. En échange, une seule chose. Laissez les morts se reposer. »',
      ['dug', '« Ces fûts… vous auriez pu m’appeler. Entre gens raisonnables, on s’appelle. »'],
      ['concrete', '« J’ai beaucoup apprécié votre dalle. Un travail propre. »'],
    ],
    choices: [
      { mark: 'sold', label: 'Prendre l’argent', hint: '25 000 €, et une dette qui ne figure dans aucun livre' },
      { mark: 'refused', label: 'Le raccompagner à sa voiture', hint: 'La ville est fière. Ses amis, contrariés' },
      {
        mark: 'trap',
        label: 'Accepter, micro allumé',
        hint: '25 000 € sous scellés : une preuve, si personne ne parle',
      },
    ],
    aims: [
      { m: 'pop', v: 190, text: 'Atteindre 190 habitants' },
      { m: 'money', v: 12000, text: 'Mettre 12 000 € de côté, sans lui', unit: '€' },
      { m: 'b:fire', v: 1, text: 'Équiper la ville d’une caserne' },
    ],
  },
  {
    title: 'La nuit des archives',
    who: 'press',
    lines: [
      'Trois heures du matin, la sirène. Le feu a pris au rez-de-chaussée, là où dormaient les cartons. Un incendie, encore.',
      [
        '!closed',
        '$press est ressorti[press:|e] avec un carton dans les bras et de la suie jusqu’aux yeux. « Celui-là, il ne l’aura pas. »',
      ],
      [
        'closed',
        'Il ne reste rien. $press regarde les cendres, puis vous. « Vous voyez. Il suffisait d’ouvrir une porte. »',
      ],
      ['sold', 'Dans votre poche, un message sans numéro : « Voilà une affaire réglée. V. »'],
    ],
    choices: [
      { mark: 'probe', label: 'Ouvrir une enquête', hint: '3 500 €. Quelqu’un a bien acheté cette essence' },
      { mark: 'guard', label: 'Protéger les témoins', hint: '2 000 €. Les langues se délient' },
      { mark: 'lie', label: 'Parler d’un court-circuit', hint: 'Les gens dorment mieux. Vous, un peu moins' },
    ],
    aims: [
      { m: 'b:police', v: 1, text: 'Ouvrir un commissariat' },
      { m: 'crime', v: 26, less: true, text: 'Ramener la criminalité sous 26 %', unit: '%' },
      { m: 'mood', v: 52, text: 'Rassurer : une humeur d’au moins 52 %', unit: '%' },
    ],
  },
  {
    title: 'La dernière clé',
    who: 'old',
    lines: [
      '$old habite ici depuis plus longtemps que la plupart des murs. [old:Il|Elle] pose une clé rouillée sur votre bureau.',
      '« J’avais seize ans. On m’a dit de fermer les ateliers à double tour, pour que personne ne vole l’outillage. Je ne savais pas qu’il y avait du monde dedans. La lettre, c’était moi. »',
      ['burnt', '« Vous l’avez brûlée, on voyait la flamme depuis la place. Je reviens quand même. »'],
      ['guard', '« Si vos agents n’étaient pas devant ma porte, je n’aurais pas ouvert la mienne. »'],
    ],
    choices: [
      { mark: 'oath', label: 'Recueillir son témoignage', hint: 'La pièce qui manquait au dossier' },
      { mark: 'council', label: 'L’inviter au conseil municipal', hint: 'La ville entière écoute. Lui aussi' },
      { mark: 'exiled', label: 'Lui offrir une retraite au loin', hint: '3 000 €. C’est plus sûr. Surtout pour vous' },
    ],
    aims: [
      { m: 'trust', v: 56, text: 'Gagner 56 % de confiance', unit: '%' },
      { m: 'pop', v: 280, text: 'Atteindre 280 habitants' },
      { m: 'homeless', v: 6, less: true, text: 'Loger presque tout le monde : 6 sans-abri au plus' },
    ],
  },
  {
    title: 'Le procès',
    who: 'heir',
    lines: [
      'La région accepte d’ouvrir le dossier, à une condition : que $city ait un tribunal pour le juger. $heir s’installe déjà au premier rang, entre trois avocats.',
      [
        'sold',
        'Un avocat se penche vers vous. « Le virement de la fondation porte votre signature. Pensez-y au moment de parler. »',
      ],
      ['trap', 'À part vous, personne ne sait ce que contient la bande, dans le coffre de la mairie.'],
      '$deputy vous tend votre écharpe. « Quoi que vous fassiez, ce sera dans les livres. »',
    ],
    choices: [
      { mark: 'testify', label: 'Témoigner en personne', hint: 'Votre parole pèse autant que votre réputation' },
      { mark: 'judges', label: 'Laisser faire les juges', hint: 'Le dossier parlera, s’il est assez épais' },
      { mark: 'deal', label: 'Négocier un accord secret', hint: '40 000 €. Et plus personne n’en saura rien' },
    ],
    aims: [
      { m: 'b:courthouse', v: 1, text: 'Bâtir un tribunal' },
      { m: 'trust', v: 50, text: 'Garder 50 % de confiance', unit: '%' },
    ],
  },
];
/** Proof needed for a conviction, and for the truth to be known even without one. */
export const PROOF = { won: 10, known: 5 };
export type EndingId = 'justice' | 'doubt' | 'ashes' | 'silence';
export const ENDINGS: Record<EndingId, { title: string; lines: Line[] }> = {
  justice: {
    title: 'Les noms sur la pierre',
    lines: [
      'Coupable. Le mot traverse la salle, sort sur la place et fait le tour de la ville avant midi.',
      [
        'council',
        '$old écoute le verdict debout. Personne ne lui a demandé de se lever. Tout le monde s’est levé après.',
      ],
      ['oath', '$old serre la clé rouillée une dernière fois, puis la laisse sur le banc.'],
      '$heir verse des réparations. $press publie quatre cents noms, un par ligne, sans commentaire.',
      'La ville veut un mémorial. Vous pouvez maintenant le bâtir.',
    ],
  },
  doubt: {
    title: 'Faute de preuves',
    lines: [
      'Le tribunal hésite trois jours, puis relâche $heir faute de preuves suffisantes. Sa voiture part sans klaxonner.',
      'Mais les habitants, eux, ont entendu. Un matin, des fleurs apparaissent là où se trouvait l’usine. Il y en a de nouvelles chaque jour.',
      'La ville veut un mémorial. Vous pouvez maintenant le bâtir.',
    ],
  },
  ashes: {
    title: 'Des cendres',
    lines: [
      'Affaire classée. Le dossier tenait dans une chemise en carton, presque vide.',
      ['burnt', 'On reparle d’une lettre brûlée le premier soir.'],
      ['lie', 'On reparle de ce court-circuit que personne n’a jamais retrouvé.'],
      '$press referme son carnet. « J’écrirai quand même. Ça prendra plus de temps, c’est tout. »',
    ],
  },
  silence: {
    title: 'Le prix du silence',
    lines: [
      'L’accord tient sur une page. L’argent arrive le lendemain, sous un intitulé sans intérêt.',
      '$heir vous serre la main un peu trop longtemps. « Vous irez loin. »',
      'Certains soirs, quelqu’un glisse une enveloppe vide sous la porte de la mairie.',
    ],
  },
};

// --- Challenges -----------------------------------------------------------------------------------
export type ScenarioId =
  | 'story'
  | 'blackgold'
  | 'empire'
  | 'worldcity'
  | 'wildsky'
  | 'horizon'
  | 'debt'
  | 'godfather'
  | 'lungs'
  | 'rush'
  | 'storms'
  | 'comeback'
  | 'pioneer';
export interface Scenario {
  name: string;
  desc: string;
  /** Situation found on arrival, in a sentence. */
  start: string;
  aims: Aim[];
  /** Days allowed for a gold, a silver and a bronze medal. 0: no clock. */
  days: [number, number, number] | null;
  /** For someone without a town hall. */
  citizen?: boolean;
}
export const SCENARIOS: Record<ScenarioId, Scenario> = {
  story: {
    name: 'Les cendres de Vauclair',
    desc: 'La campagne : sept chapitres, des choix qui restent, quatre fins. Ses personnages sont vos habitants.',
    start: 'On vous a dit que ce terrain était vierge.',
    aims: [],
    days: null,
  },
  blackgold: {
    name: 'L’or noir',
    desc: 'Campagne en cinq actes : trouver ce que cache le sol, l’extraire, le transformer, le vendre, et vivre après.',
    start: 'Sous vos pieds, il y a de quoi se disputer.',
    aims: [],
    days: null,
  },
  empire: {
    name: 'La table des maires',
    desc: 'Campagne en cinq actes : d’une petite ville qu’on oublie à celle que ses voisines suivent, de gré ou de force.',
    start: 'On a mal orthographié votre nom sur le carton d’invitation.',
    aims: [],
    days: null,
  },
  worldcity: {
    name: 'La ville-monde',
    desc: 'Campagne en quatre actes : grandir jusqu’à recouvrir la carte, sans étouffer dessous.',
    start: 'Le plan de la ville ne tient plus sur une page.',
    aims: [],
    days: null,
  },
  wildsky: {
    name: 'Le ciel n’est plus le même',
    desc: 'Campagne en cinq actes : ouragan, déluge, canicule, grand froid. Prévoir, protéger, réparer, recommencer.',
    start: 'Les anciens disent qu’ils n’ont jamais vu ça. Ils le disent de plus en plus souvent.',
    aims: [],
    days: null,
  },
  horizon: {
    name: 'Horizon sans fin',
    desc: 'Des objectifs écrits pour votre ville telle qu’elle est, puis d’autres, toujours un peu plus loin. Ne se termine jamais.',
    start: 'La suite n’est écrite nulle part.',
    aims: [],
    days: null,
  },
  debt: {
    name: 'La caisse est vide',
    desc: 'La mairie doit 14 000 € et la patience des créanciers s’use. Remboursez, sans perdre la ville.',
    start: 'Le coffre contient une araignée et trois factures.',
    aims: [
      { m: 'money', v: 20000, text: 'Réunir 20 000 €', unit: '€' },
      { m: 'trust', v: 45, text: 'Garder 45 % de confiance', unit: '%' },
    ],
    days: [46, 64, 96],
  },
  godfather: {
    name: 'La ville du parrain',
    desc: 'La mafia tient la ville et deux gangs tiennent les rues. Reprenez-les, par la loi ou autrement.',
    start: 'Hier soir, quelqu’un a réglé votre addition. Vous ne savez pas qui.',
    aims: [
      { m: 'mafia', v: 25, less: true, text: 'Ramener la mafia sous 25 %', unit: '%' },
      { m: 'crime', v: 25, less: true, text: 'Ramener la criminalité sous 25 %', unit: '%' },
    ],
    days: [42, 64, 100],
  },
  lungs: {
    name: 'Poumon noir',
    desc: 'Deux centrales au charbon chauffent la ville et l’étouffent. Changez d’énergie sans éteindre la lumière.',
    start: 'Le linge sèche gris, et tout le monde trouve cela normal.',
    aims: [
      { m: 'b:coal', v: 0, less: true, text: 'Démolir toutes les centrales thermiques' },
      { m: 'smoke', v: 12, less: true, text: 'Ramener la pollution sous 12' },
      { m: 'power', v: 5, text: 'Garder du courant pour tous', unit: '%' },
      { m: 'pop', v: 180, text: 'Compter au moins 180 habitants' },
    ],
    days: [34, 50, 84],
  },
  rush: {
    name: 'La course à la métropole',
    desc: 'La région finance la ville qui grandit le plus vite. Grandir, oui, mais pas n’importe comment.',
    start: 'Un ruban, un discours, et déjà des familles qui attendent.',
    aims: [
      { m: 'pop', v: 420, grow: 1.6, text: 'Atteindre la population demandée' },
      { m: 'mood', v: 55, text: 'Garder 55 % d’humeur', unit: '%' },
      { m: 'homeless', v: 8, less: true, text: 'Pas plus de 8 sans-abri' },
    ],
    days: [54, 72, 100],
  },
  storms: {
    name: 'L’année de tous les dangers',
    desc: 'Foudre, incendies, secousses : tous les six jours, la nature frappe votre ville. Tenez deux ans.',
    start: 'Les oiseaux sont partis hier. Tous en même temps.',
    aims: [
      { m: 'pop', v: 90, grow: 1, text: 'Ne pas perdre d’habitants' },
      { m: 'trust', v: 45, text: 'Garder 45 % de confiance', unit: '%' },
      { m: 'b:fire', v: 1, text: 'Disposer d’une caserne' },
    ],
    days: null,
  },
  comeback: {
    name: 'La reconquête',
    desc: 'Pas de mairie, pas d’équipe : un nom, un métier et des voisins. Faites-vous élire quelque part.',
    start: 'Votre nom, au dos d’une carte de visite barrée.',
    aims: [{ m: 'mayor', v: 1, text: 'Gagner une élection' }],
    days: [110, 170, 260],
    citizen: true,
  },
  pioneer: {
    name: 'Partir de rien',
    desc: 'Une cabane, un chemin, une famille et peu d’argent. Faites-en un bourg où l’on a envie de rester. Se joue sur un terrain vide.',
    start: 'Il n’y a rien ici. C’est exactement ce que vous cherchiez.',
    aims: [
      { m: 'pop', v: 150, text: 'Réunir 150 habitants' },
      { m: 'b:school', v: 1, text: 'Ouvrir une école' },
      { m: 'mood', v: 50, text: 'Garder 50 % d’humeur', unit: '%' },
      { m: 'money', v: 5000, text: 'Garder 5 000 € d’avance', unit: '€' },
    ],
    days: [48, 72, 120],
  },
};
export const SCENARIO_KEYS = Object.keys(SCENARIOS) as ScenarioId[];
/** Length of the endurance challenge, and how long the aims of the others must hold together. */
export const ENDURE = 48,
  HOLD = 3;
export const MEDALS = ['', 'Or', 'Argent', 'Bronze'] as const;

// --- Ambitions ------------------------------------------------------------------------------------
export interface Feat {
  name: string;
  desc: string;
  aims: Aim[];
  /** Monument it unlocks. */
  gift?: BType;
}
const pop = (v: number): Aim => ({ m: 'pop', v, text: `${v} habitants` });
export const FEATS = {
  village: { name: 'Un village', desc: 'Les gens se saluent par leur prénom.', aims: [pop(60)], gift: 'fountain' },
  town: { name: 'Une vraie ville', desc: 'On peut s’y perdre, un peu.', aims: [pop(250)], gift: 'statue' },
  city: { name: 'Une grande ville', desc: 'On vient de loin pour s’y perdre.', aims: [pop(550)], gift: 'wheel' },
  metropolis: { name: 'Une métropole', desc: 'Les autres villes parlent de vous.', aims: [pop(900)], gift: 'arch' },
  savings: {
    name: 'Bas de laine',
    desc: 'Personne ne sait où vous les cachez.',
    aims: [{ m: 'money', v: 60000, text: '60 000 € en caisse', unit: '€' }, pop(100)],
  },
  loved: {
    name: 'En odeur de sainteté',
    desc: 'On vous arrête dans la rue, et c’est agréable.',
    aims: [{ m: 'trust', v: 72, text: '72 % de confiance', unit: '%' }, pop(150)],
  },
  cheer: {
    name: 'La bonne humeur',
    desc: 'Même les lundis.',
    aims: [{ m: 'mood', v: 70, text: '70 % d’humeur', unit: '%' }, pop(150)],
  },
  safe: {
    name: 'Portes ouvertes',
    desc: 'On ne ferme plus à clé.',
    aims: [{ m: 'crime', v: 9, less: true, text: 'Criminalité sous 9 %', unit: '%' }, pop(200)],
  },
  clear: {
    name: 'Eau claire, air pur',
    desc: 'Les pêcheurs se taisent, bon signe.',
    aims: [
      { m: 'river', v: 88, text: 'Rivière propre à 88 %', unit: '%' },
      { m: 'smoke', v: 6, less: true, text: 'Pollution sous 6' },
      pop(200),
    ],
    gift: 'glasshouse',
  },
  work: {
    name: 'Du travail pour tous',
    desc: 'Le bureau de chômage expose des tableaux.',
    aims: [{ m: 'jobless', v: 4, less: true, text: 'Chômage sous 4 %', unit: '%' }, pop(200)],
  },
  curious: {
    name: 'Des chercheurs qui trouvent',
    desc: 'Trois découvertes, et un café renversé.',
    aims: [{ m: 'tech', v: 3, text: 'Trois technologies' }],
    gift: 'observatory',
  },
  allies: {
    name: 'Bons voisins',
    desc: 'On se prête les échelles.',
    aims: [{ m: 'allies', v: 1, text: 'Une alliance' }],
  },
  rails: {
    name: 'Quai numéro un',
    desc: 'Le premier train est à l’heure.',
    aims: [{ m: 'b:station', v: 1, text: 'Une gare' }],
  },
  again: { name: 'Encore vous', desc: 'Réélu·e, donc.', aims: [{ m: 'terms', v: 2, text: 'Deux mandats' }] },
  dream: {
    name: 'Chez soi',
    desc: 'Avec de la place pour recevoir.',
    aims: [{ m: 'home', v: 2, text: 'Un appartement à vous' }],
  },
  medal: {
    name: 'Une médaille',
    desc: 'N’importe laquelle, elles brillent toutes.',
    aims: [{ m: 'medals', v: 1, text: 'Un défi réussi' }],
    gift: 'lighthouse',
  },
  truth: { name: 'Les noms sur la pierre', desc: 'La campagne, jusqu’à la vérité.', aims: [], gift: 'memorial' },
} as const satisfies Record<string, Feat>;
export type FeatId = keyof typeof FEATS;
export const FEAT_KEYS = Object.keys(FEATS) as FeatId[];
export const featOf = (id: FeatId): Feat => FEATS[id];
/** The ambition that unlocks each monument. */
export const GIFTS = Object.fromEntries(
  FEAT_KEYS.flatMap((k) => (featOf(k).gift ? [[featOf(k).gift, k]] : [])),
) as Partial<Record<BType, FeatId>>;

// --- What travels to the client --------------------------------------------------------------------
export interface CastDTO {
  id: number;
  name: string;
  sex: number;
  age: number;
}
export interface QuestDTO {
  id: ScenarioId;
  /** Chapter, from 0. */
  step: number;
  /** Is a scene waiting for an answer? */
  scene: boolean;
  marks: Mark[];
  cast: Partial<Record<Part | 'deputy', CastDTO>>;
  city: string;
  aims: { now: number; goal: number; ok: boolean }[];
  /** The aims themselves, in words: the endless mode writes its own. */
  list: Aim[];
  /** Days since the start, days left before failure (-1: no limit), days the aims have held. */
  day: number;
  left: number;
  held: number;
  /** Verdict waiting to be read: an ending of the campaign, or the result of a challenge. */
  ending: EndingId | 'won' | 'lost' | '';
  medal: number;
  /** Has this town already received what the act in progress pays? */
  paid: boolean;
  /** The clock of a challenge starts once the town is alive. */
  wait: boolean;
}
/** Fills in a text: `$press` is a name, `[press:il|elle]` agrees with the person. */
export function tell(text: string, q: Pick<QuestDTO, 'cast' | 'city'>): string {
  return text
    .replace(/\[(\w+):([^|\]]*)\|([^\]]*)\]/g, (_, k: Part, m: string, f: string) => (q.cast[k]?.sex ? f : m))
    .replace(/\$(\w+)/g, (_, k: string) =>
      k === 'city' ? q.city : k === 'heir' ? HEIR : (q.cast[k as Part]?.name ?? 'Quelqu’un'),
    );
}
/** The lines of a scene, for someone who made these choices. */
export const linesFor = (l: Line[], marks: Mark[]) =>
  l.flatMap((x) => {
    if (typeof x === 'string') return [x];
    const no = x[0][0] === '!',
      m = (no ? x[0].slice(1) : x[0]) as Mark;
    return marks.includes(m) !== no ? [x[1]] : [];
  });
