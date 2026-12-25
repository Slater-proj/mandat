/**
 * The local media: a newspaper, then a radio, then a television as the town grows. Each has an owner, a line and
 * readers of its own. Names are invented. Same words for the server and the screen.
 */
export const MEDIA = [
  { id: 'paper', name: 'Journal', from: 25, price: 2400, verb: 'écrit' },
  { id: 'radio', name: 'Radio', from: 260, price: 5200, verb: 'annonce' },
  { id: 'tv', name: 'Télévision', from: 620, price: 9800, verb: 'montre' },
] as const;
/** Who owns it, and so whom it is afraid to displease. */
export const PRESS_OWNERS = {
  free: {
    name: 'Indépendant',
    desc: 'Appartient à ses journalistes. Il vérifie, il enquête, il dit ce qui va et ce qui ne va pas.',
  },
  town: {
    name: 'Municipal',
    desc: 'Payé par la mairie. Toujours aimable avec elle, et de moins en moins cru quand la ville va mal.',
  },
  boss: { name: 'Privé', desc: 'Appartient à un patron de la ville. Il défend d’abord ses affaires et ses impôts.' },
} as const;
export type PressOwner = keyof typeof PRESS_OWNERS;

export const MEDIA_ACTS = ['talk', 'ads', 'gag', 'divert', 'buy', 'free'] as const;
export type MediaAct = (typeof MEDIA_ACTS)[number];
/** What a mayor can do with a newsroom. `shady`: leaves a trace somebody may find. */
export const MEDIA_CHOICES: Record<MediaAct, { name: string; desc: string; shady?: true }> = {
  talk: {
    name: 'Accorder un entretien',
    desc: 'Des questions sans filet. Honnête, vous y gagnez. Si une enquête vous vise, c’est le moment de tout dire avant elle.',
  },
  ads: {
    name: 'Acheter des pages de publicité',
    desc: 'La ligne s’adoucit quelque temps, et le public s’en rend compte.',
  },
  gag: {
    name: 'Faire pression',
    desc: 'L’enquête en cours est enterrée. Si cela se sait, l’affaire devient bien pire.',
    shady: true,
  },
  divert: {
    name: 'Faire diversion',
    desc: 'Une histoire énorme occupe la une : pendant quelques jours, on ne parle plus du reste. Le média y perd son crédit.',
    shady: true,
  },
  buy: {
    name: 'Racheter pour la ville',
    desc: 'Le média devient municipal, à la charge du budget. Ses enquêtes s’arrêtent, ses lecteurs se méfient.',
  },
  free: {
    name: 'Rendre son indépendance',
    desc: 'La rédaction devient propriétaire de son titre. Elle retrouve son crédit, et ses questions.',
  },
};
/** Cost of a municipal newsroom, per day and per inhabitant, and what one pays for its pages. */
export const PRESS_KEEP = 0.05;
export const adPrice = (pop: number, m: number) => Math.round((180 + pop * 0.9) * (1 + m * 0.6));

/** Something a newsroom is looking into. */
export interface DigDTO {
  /** Which newsroom, the journalist, how far they are (percent), and what about. */
  m: number;
  who: number;
  name: string;
  p: number;
  about: string;
}
export interface MediaDTO {
  name: string;
  own: PressOwner;
  /** Its owner when it is private, and the person who runs the newsroom. */
  boss?: { id: number; name: string };
  chief?: { id: number; name: string };
  /** Its line towards the town hall, -100 to 100; how much it is believed, and the share of adults who follow it. */
  tone: number;
  cred: number;
  reach: number;
  /** Today's headline: the same news as the others, told its own way. */
  title: string;
  x?: number;
  y?: number;
  who?: number;
  /** Price of a page and of the whole title; 0 when the act makes no sense. */
  ads: number;
  buy: number;
  /** Day from which the mayor may ask something of it again. */
  next: number;
}
export interface PressDTO {
  l: MediaDTO[];
  /** Only the town hall concerned knows that somebody is asking questions. */
  dig: DigDTO | null;
  /** Until this day an enormous story hides the others. */
  noise: number;
}
export const lineName = (t: number) =>
  t > 55
    ? 'Dévoué à la mairie'
    : t > 18
      ? 'Bienveillant'
      : t > -18
        ? 'Neutre'
        : t > -55
          ? 'Critique'
          : 'Hostile à la mairie';
