/**
 * The marvels of the world. Each stands once on the whole map: whoever starts it first keeps every other mayor from it,
 * until it is pulled down. They cost years of savings, take months to build, and bring visitors from the whole region.
 */
import type { BDef, ServiceKey } from './catalog.ts';

export interface Marvel {
  name: string;
  /** Where the original stands. */
  from: string;
  desc: string;
  size: number;
  cost: number;
  upkeep: number;
  /** Guides, guards, and the offices of a tower. */
  jobs: number;
  /** Visitors it draws, 1 for a good museum. */
  draw: number;
  /** Level of the builders it calls for. */
  craft: number;
  service?: ServiceKey;
  shore?: boolean;
}
const m = (
  name: string,
  from: string,
  size: number,
  cost: number,
  upkeep: number,
  jobs: number,
  draw: number,
  craft: number,
  desc: string,
  o: Partial<Marvel> = {},
): Marvel => ({ name, from, size, cost, upkeep, jobs, draw, craft, desc, ...o });

export const MARVELS = {
  // --- Towers ---
  eiffel: m(
    'Tour Eiffel',
    'Paris, 1889',
    5,
    180000,
    260,
    14,
    3,
    4,
    'Dix-huit mille pièces de fer, et tout le monde veut monter. Scintille la nuit.',
  ),
  empire: m(
    'Empire State Building',
    'New York, 1931',
    3,
    165000,
    220,
    40,
    2.1,
    4,
    'Bâti en quatre cent dix jours. Son mât attend toujours un dirigeable.',
  ),
  chrysler: m(
    'Chrysler Building',
    'New York, 1930',
    3,
    150000,
    200,
    34,
    1.9,
    4,
    'Sept soleils d’acier, et une flèche assemblée en secret.',
  ),
  burj: m(
    'Burj Khalifa',
    'Dubaï, 2010',
    4,
    260000,
    380,
    52,
    2.8,
    5,
    'La plus haute de toutes : on y voit deux fois le soleil se coucher.',
  ),
  taipei: m(
    'Taipei 101',
    'Taipei, 2004',
    3,
    170000,
    230,
    38,
    1.9,
    4,
    'Huit bourgeons de huit étages : le chiffre porte bonheur.',
  ),
  petronas: m(
    'Tours Petronas',
    'Kuala Lumpur, 1998',
    4,
    190000,
    270,
    46,
    2.1,
    4,
    'Deux tours en étoile, un pont dans le ciel.',
  ),
  shard: m(
    'The Shard',
    'Londres, 2012',
    3,
    145000,
    200,
    32,
    1.7,
    4,
    'Huit feuilles de verre qui ne se touchent jamais.',
  ),
  flatiron: m(
    'Flatiron Building',
    'New York, 1902',
    2,
    60000,
    90,
    18,
    1.2,
    3,
    'Une part de gâteau de vingt-deux étages, au coin de la rue.',
  ),
  cntower: m('Tour CN', 'Toronto, 1976', 3, 150000, 190, 16, 2, 4, 'On marche dehors, en rond, tout en haut.'),
  marina: m(
    'Marina Bay Sands',
    'Singapour, 2010',
    5,
    200000,
    320,
    44,
    2.3,
    4,
    'Un navire posé sur trois hôtels, avec sa piscine et ses arbres.',
  ),
  shanghai: m(
    'Tour de Shanghai',
    'Shanghai, 2015',
    3,
    220000,
    320,
    48,
    2.2,
    5,
    'Elle se tord d’un tiers de tour pour laisser passer les typhons.',
  ),
  bosco: m(
    'Bosco Verticale',
    'Milan, 2014',
    3,
    80000,
    150,
    10,
    1.4,
    3,
    'Une forêt sur des balcons : l’air du quartier s’en ressent.',
    { service: 'green' },
  ),
  // --- Ancient and sacred ---
  colosseum: m(
    'Colisée',
    'Rome, 80',
    5,
    130000,
    180,
    12,
    2.8,
    3,
    'Cinquante mille places, et des siècles d’histoires qui finissent mal.',
  ),
  parthenon: m(
    'Parthénon',
    'Athènes, 432 av. J.-C.',
    4,
    90000,
    110,
    8,
    2.1,
    3,
    'Aucune ligne n’y est droite, et l’œil n’y voit que des droites.',
  ),
  giza: m(
    'Pyramides de Gizeh',
    'Le Caire, 2560 av. J.-C.',
    6,
    210000,
    150,
    12,
    3,
    3,
    'Les plus vieilles, et les dernières debout. Le Sphinx garde l’entrée.',
  ),
  angkor: m(
    'Angkor Vat',
    'Siem Reap, 1150',
    5,
    140000,
    170,
    10,
    2.2,
    3,
    'Cinq tours en bouton de lotus derrière leurs douves.',
    { service: 'faith' },
  ),
  stonehenge: m(
    'Stonehenge',
    'Salisbury, 2500 av. J.-C.',
    3,
    45000,
    50,
    4,
    1.5,
    2,
    'Personne ne sait vraiment pourquoi. C’est ce qui attire.',
  ),
  moai: m(
    'Moaï de Rapa Nui',
    'Île de Pâques, 1250',
    3,
    45000,
    50,
    4,
    1.4,
    2,
    'Sept géants tournés vers les vivants, le dos à la mer.',
  ),
  petra: m(
    'Trésor de Pétra',
    'Jordanie, Ier siècle',
    3,
    75000,
    90,
    6,
    1.9,
    3,
    'Un temple taillé dans la falaise rose, au bout d’un défilé.',
  ),
  pisa: m(
    'Tour de Pise',
    'Pise, 1372',
    2,
    55000,
    80,
    6,
    1.7,
    2,
    'Le sol a cédé au troisième étage. On a continué quand même.',
  ),
  taj: m(
    'Taj Mahal',
    'Agra, 1653',
    5,
    170000,
    210,
    12,
    2.7,
    4,
    'Vingt mille ouvriers, vingt-deux ans, pour une seule femme.',
  ),
  basil: m(
    'Saint-Basile',
    'Moscou, 1561',
    3,
    85000,
    110,
    6,
    1.8,
    3,
    'Neuf églises serrées, neuf coupoles, pas deux pareilles.',
    { service: 'faith' },
  ),
  sagrada: m(
    'Sagrada Família',
    'Barcelone, 1882',
    4,
    175000,
    220,
    12,
    2.5,
    4,
    'Cent quarante ans de chantier. Le vôtre ira plus vite.',
    { service: 'faith' },
  ),
  notredame: m(
    'Notre-Dame',
    'Paris, 1345',
    4,
    125000,
    170,
    10,
    2.4,
    3,
    'Deux tours, trois roses, et une flèche revenue du feu.',
    { service: 'faith' },
  ),
  heaven: m(
    'Temple du Ciel',
    'Pékin, 1420',
    4,
    95000,
    120,
    8,
    1.8,
    3,
    'Du bois, pas un clou. L’empereur y demandait la pluie.',
    { service: 'faith' },
  ),
  himeji: m(
    'Château de Himeji',
    'Himeji, 1609',
    4,
    105000,
    130,
    8,
    1.8,
    3,
    'Le héron blanc : un labyrinthe que personne n’a jamais pris.',
  ),
  // --- Emblems ---
  liberty: m(
    'Statue de la Liberté',
    'New York, 1886',
    3,
    110000,
    130,
    8,
    2.4,
    3,
    'Du cuivre de deux millimètres et demi sur un squelette d’Eiffel.',
  ),
  corcovado: m(
    'Christ Rédempteur',
    'Rio de Janeiro, 1931',
    3,
    95000,
    100,
    6,
    2.2,
    3,
    'Il embrasse toute la ville. La foudre le touche trois fois par an.',
    { service: 'faith' },
  ),
  bigben: m('Big Ben', 'Londres, 1859', 4, 130000, 180, 14, 2.1, 3, 'Une cloche fêlée donne l’heure à tout un pays.'),
  opera: m(
    'Opéra de Sydney',
    'Sydney, 1973',
    5,
    185000,
    290,
    18,
    2.6,
    4,
    'Un million de tuiles, taillées dans une même sphère. Se bâtit au bord de l’eau.',
    { shore: true },
  ),
  atomium: m(
    'Atomium',
    'Bruxelles, 1958',
    3,
    80000,
    110,
    8,
    1.6,
    3,
    'Un cristal de fer grossi cent soixante-cinq milliards de fois.',
  ),
  louvre: m(
    'Louvre',
    'Paris, 1793',
    4,
    160000,
    260,
    20,
    2.8,
    4,
    'Un palais, une pyramide, et une file d’attente célèbre.',
    { service: 'edu' },
  ),
} as const satisfies Record<string, Marvel>;
export type MarvelId = keyof typeof MARVELS;
export const MARVEL_KEYS = Object.keys(MARVELS) as MarvelId[];
export const isMarvel = (t: string): t is MarvelId => t in MARVELS;
export const marvelOf = (t: string): Marvel | undefined => (MARVELS as Record<string, Marvel>)[t];

/** Entry ticket, in euros per visitor. */
export const TICKET = 2.4;
/** How far a marvel is felt by those who live near it, in cells. */
export const AURA = 18;
/** Works of a marvel, in hours: from four days to eleven. */
export const marvelHours = (d: Marvel) => Math.round(72 + d.cost / 1300);

/** Builders each marvel calls for: see NEEDS in crafts.ts. */
export const marvelNeeds = () =>
  Object.fromEntries(MARVEL_KEYS.map((k) => [k, ['build', MARVELS[k].craft] as const])) as Record<
    MarvelId,
    readonly ['build', number]
  >;
/** The same tables as any other building, so that nothing else has to know about them. */
export const marvelDefs = () =>
  Object.fromEntries(
    MARVEL_KEYS.map((k): [MarvelId, BDef] => {
      const d: Marvel = MARVELS[k];
      return [
        k,
        {
          name: d.name,
          cat: 'marvel',
          size: d.size,
          cost: d.cost,
          upkeep: d.upkeep,
          jobs: [d.jobs],
          cap: [0],
          edu: d.jobs > 16 ? 2 : 0,
          power: -Math.round(4 + d.jobs / 3),
          water: -Math.round(3 + d.jobs / 5),
          gas: 0,
          pollution: 0,
          service: d.service ?? 'leisure',
          radius: AURA,
          desc: `${d.from}. ${d.desc}`,
          shore: d.shore,
        },
      ];
    }),
  ) as Record<MarvelId, BDef>;
