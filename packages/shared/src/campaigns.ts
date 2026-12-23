/**
 * Campaigns in acts. Unlike a challenge, no clock: an act ends when the city really has what it asks for, and the next one
 * opens with something that happens in the world (see `OPEN` in the server's quest.ts). The endless mode writes its own
 * aims from what the city already is: it lives in the server, only its words are here.
 */
import type { Aim, ScenarioId } from './story.ts';

export interface Act {
  title: string;
  text: string;
  aims: Aim[];
  /** Money received when the act ends. */
  gift: number;
}
export type CampaignId = Extract<ScenarioId, 'blackgold' | 'empire' | 'worldcity' | 'wildsky'>;
const pop = (v: number): Aim => ({ m: 'pop', v, text: `${v} habitants` });
const mood = (v: number): Aim => ({ m: 'mood', v, text: `Garder ${v} % d’humeur`, unit: '%' });

export const CAMPAIGNS: Record<CampaignId, Act[]> = {
  blackgold: [
    {
      title: 'Ce que disent les cailloux',
      text: 'Un géologue à la retraite pose une pierre sur votre bureau. Elle est lourde, elle brille un peu. « Il y en a d’autres. Je ne sais plus où. »',
      aims: [{ m: 'veins', v: 2, text: 'Repérer deux gisements' }, pop(90)],
      gift: 6000,
    },
    {
      title: 'Le premier trou',
      text: 'Creuser coûte cher, ne pas creuser aussi. Les gens regardent la colline autrement depuis ce matin.',
      aims: [{ m: 'digs', v: 1, text: 'Exploiter un gisement' }, mood(48)],
      gift: 9000,
    },
    {
      title: 'Vendre la terre, ou ce qu’on en fait',
      text: 'Les camions partent pleins et reviennent vides. À l’autre bout, quelqu’un transforme votre terre et vous la revend cinq fois plus cher.',
      aims: [
        { m: 'plants', v: 1, text: 'Faire tourner une usine de transformation' },
        { m: 'exports', v: 900, text: 'Exporter pour 900 € par jour', unit: '€' },
      ],
      gift: 12000,
    },
    {
      title: 'Parole donnée',
      text: 'Des acheteurs venus de très loin veulent la même chose, chaque matin, sans exception. Ils ont apporté leur propre stylo.',
      aims: [
        { m: 'kept', v: 2, text: 'Honorer deux contrats étrangers jusqu’au bout' },
        { m: 'exports', v: 1600, text: 'Exporter pour 1 600 € par jour', unit: '€' },
      ],
      gift: 15000,
    },
    {
      title: 'Après nous',
      text: 'Le géologue revient. Il ne regarde plus les pierres, il regarde la rivière. « Et maintenant ? »',
      aims: [
        { m: 'money', v: 60000, text: '60 000 € d’avance', unit: '€' },
        { m: 'river', v: 45, text: 'Rivière propre à 45 %', unit: '%' },
        mood(52),
      ],
      gift: 20000,
    },
  ],
  empire: [
    {
      title: 'Une chaise à la table',
      text: 'À la réunion des maires, on vous a donné la chaise près du radiateur. Celle des petites villes.',
      aims: [pop(260), { m: 'trust', v: 48, text: 'Garder 48 % de confiance', unit: '%' }],
      gift: 7000,
    },
    {
      title: 'Des amis, ou presque',
      text: 'On ne gouverne pas ses voisins sans leur avoir serré la main au moins une fois.',
      aims: [{ m: 'reach', v: 1, text: 'Une ville alliée ou rattachée' }, pop(420)],
      gift: 12000,
    },
    {
      title: 'Ceux qui comptent',
      text: 'Un journal étranger imprime le nom de votre ville. Sans faute, cette fois.',
      aims: [
        pop(750),
        { m: 'exports', v: 1500, text: 'Exporter pour 1 500 € par jour', unit: '€' },
        { m: 'might', v: 25, text: 'Une armée de force 25' },
      ],
      gift: 18000,
    },
    {
      title: 'La lettre',
      text: 'Papier épais, cachet de cire, trois lignes. Quelqu’un, au-delà de la carte, trouve que vous avez beaucoup grandi.',
      aims: [
        { m: 'stood', v: 1, text: 'Sortir d’un ultimatum étranger' },
        { m: 'trust', v: 45, text: 'Garder 45 % de confiance', unit: '%' },
      ],
      gift: 20000,
    },
    {
      title: 'La région, c’est vous',
      text: 'À la réunion des maires, on vous demande maintenant où vous voulez vous asseoir.',
      aims: [{ m: 'reach', v: 2, text: 'Deux villes alliées ou rattachées' }, pop(1000)],
      gift: 30000,
    },
  ],
  worldcity: [
    {
      title: 'Encore une rue',
      text: 'Un enfant vous demande où finit la ville. Vous montrez du doigt. Il y a déjà une grue.',
      aims: [pop(400), { m: 'land', v: 5, text: 'Tenir 5 % de la carte', unit: '%' }],
      gift: 9000,
    },
    {
      title: 'Le dernier champ',
      text: 'Le fermier signe, compte les billets, puis demande s’il peut garder l’arbre.',
      aims: [
        pop(800),
        { m: 'land', v: 12, text: 'Tenir 12 % de la carte', unit: '%' },
        { m: 'bio', v: 35, text: 'Garder 35 % de biodiversité', unit: '%' },
      ],
      gift: 16000,
    },
    {
      title: 'La chaleur des murs',
      text: 'Il fait trois degrés de plus en ville. Personne n’a voté pour.',
      aims: [
        pop(1200),
        { m: 'smoke', v: 22, less: true, text: 'Pollution sous 22' },
        { m: 'bio', v: 30, text: 'Garder 30 % de biodiversité', unit: '%' },
      ],
      gift: 24000,
    },
    {
      title: 'La ville-monde',
      text: 'On peut maintenant marcher deux jours sans en sortir. Certains le font, pour voir.',
      aims: [
        pop(1700),
        { m: 'land', v: 25, text: 'Tenir un quart de la carte', unit: '%' },
        { m: 'bio', v: 25, text: 'Garder 25 % de biodiversité', unit: '%' },
        mood(48),
      ],
      gift: 40000,
    },
  ],
  wildsky: [
    {
      title: 'Le baromètre',
      text: 'Celui de la mairie était bloqué depuis 1961. Il a bougé cette nuit.',
      aims: [pop(120), { m: 'b:fire', v: 1, text: 'Une caserne en service' }],
      gift: 7000,
    },
    {
      title: 'Trois jours pour clouer les volets',
      text: 'La radio lui a donné un prénom. C’est mauvais signe, quand on leur donne un prénom.',
      aims: [
        { m: 'endured', v: 1, text: 'Traverser un ouragan' },
        { m: 'trust', v: 45, text: 'Garder 45 % de confiance', unit: '%' },
      ],
      gift: 14000,
    },
    {
      title: 'La rivière dans la salle à manger',
      text: 'Il pleut depuis si longtemps que les canards ont l’air soucieux.',
      aims: [
        { m: 'endured', v: 2, text: 'Traverser un déluge' },
        { m: 'homeless', v: 12, less: true, text: 'Pas plus de 12 sans-abri' },
      ],
      gift: 14000,
    },
    {
      title: 'Quarante à l’ombre',
      text: 'On ne trouve plus un ventilateur à vendre. Ni d’ombre, d’ailleurs.',
      aims: [
        { m: 'endured', v: 3, text: 'Traverser une canicule' },
        { m: 'power', v: 5, text: 'Garder du courant pour tous', unit: '%' },
      ],
      gift: 14000,
    },
    {
      title: 'Le grand blanc',
      text: 'Le silence d’abord. Puis les tuyaux.',
      aims: [
        { m: 'endured', v: 4, text: 'Traverser un grand froid' },
        { m: 'homeless', v: 4, less: true, text: 'Presque personne dehors' },
        { m: 'pop', v: 200, text: 'Compter encore 200 habitants' },
      ],
      gift: 25000,
    },
  ],
};
export const CAMPAIGN_KEYS = Object.keys(CAMPAIGNS) as CampaignId[];
export const isCampaign = (id: ScenarioId): id is CampaignId => id in CAMPAIGNS;
/** Words that open a new horizon. */
export const HORIZONS = [
  'Il reste toujours une carte au-dessus de la carte.',
  'On vous demande si c’est fini. Vous regardez par la fenêtre.',
  'Le registre de la mairie est plein. On en ouvre un autre.',
  'Quelqu’un a déplacé la ligne d’arrivée. C’est vous.',
  'Une nouvelle génération ne se souvient plus du début.',
];
