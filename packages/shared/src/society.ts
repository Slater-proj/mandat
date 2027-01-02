/** Social classes, treaties between cities, player modes, and the player's own home. */

export const CLASSES = ['Précaire', 'Populaire', 'Moyenne', 'Aisée', 'Fortunée'] as const;
/** Standing of a home: decides its size, its garden and who wants to live there. */
export const GRADES = ['Logement social', 'Logement modeste', 'Belle maison', 'Villa'] as const;

/** What two cities can sign. `flow`: something moves every day, in exchange for a price. */
export const DEALS = {
  energy: {
    name: 'Électricité',
    unit: 'kW',
    flow: true,
    fair: 0.9,
    max: 600,
    desc: 'Vendre un surplus de courant, ou en acheter sans bâtir de centrale.',
  },
  gas: {
    name: 'Gaz',
    unit: 'm³',
    flow: true,
    fair: 0.8,
    max: 500,
    desc: 'Un gazoduc le long de la route, sans terminal à construire.',
  },
  water: { name: 'Eau potable', unit: 'm³', flow: true, fair: 0.7, max: 600, desc: 'Une conduite entre deux réseaux.' },
  waste: {
    name: 'Traitement des déchets',
    unit: 'sacs',
    flow: true,
    fair: 0.5,
    max: 900,
    desc: 'Le vendeur traite les déchets de l’acheteur dans ses propres centres.',
  },
  food: {
    name: 'Denrées',
    unit: 'unités',
    flow: true,
    fair: 2,
    max: 500,
    desc: 'Des camions chaque matin, à prix fixe.',
  },
  wood: { name: 'Bois', unit: 'unités', flow: true, fair: 5, max: 200, desc: 'Approvisionne les chantiers.' },
  stone: { name: 'Pierre', unit: 'unités', flow: true, fair: 6, max: 200, desc: 'Approvisionne les chantiers.' },
  ore: {
    name: 'Fer',
    unit: 'unités',
    flow: true,
    fair: 9,
    max: 200,
    desc: 'Fait tourner les ateliers et les aciéries.',
  },
  coal: {
    name: 'Charbon',
    unit: 'unités',
    flow: true,
    fair: 5,
    max: 300,
    desc: 'Pour les centrales et les hauts-fourneaux.',
  },
  copper: { name: 'Cuivre', unit: 'unités', flow: true, fair: 11, max: 150, desc: 'Pour l’électronique.' },
  oil: {
    name: 'Pétrole',
    unit: 'unités',
    flow: true,
    fair: 12,
    max: 200,
    desc: 'À raffiner chez celui qui a la raffinerie.',
  },
  steel: { name: 'Acier', unit: 'unités', flow: true, fair: 28, max: 120, desc: 'Pour les véhicules et les armes.' },
  fuel: {
    name: 'Carburant',
    unit: 'unités',
    flow: true,
    fair: 25,
    max: 150,
    desc: 'Les pompes de la ville voisine sont peut-être vides.',
  },
  chips: {
    name: 'Électronique',
    unit: 'unités',
    flow: true,
    fair: 66,
    max: 60,
    desc: 'Peu de poids, beaucoup de valeur.',
  },
  weapons: {
    name: 'Armes',
    unit: 'unités',
    flow: true,
    fair: 140,
    max: 30,
    desc: 'On vend rarement des armes à quelqu’un sans choisir un camp.',
  },
  trade: {
    name: 'Libre-échange',
    unit: '',
    flow: false,
    fair: 0,
    max: 0,
    desc: 'Les commerces des deux villes gagnent de nouveaux clients. Relation de 50 % nécessaire.',
  },
  science: {
    name: 'Coopération scientifique',
    unit: '',
    flow: false,
    fair: 0,
    max: 0,
    desc: 'Recherche accélérée de 15 % des deux côtés. Relation de 55 % nécessaire.',
  },
  police: {
    name: 'Police commune',
    unit: '',
    flow: false,
    fair: 0,
    max: 0,
    desc: 'Les mafias n’ont plus de refuge chez le voisin. Relation de 55 % nécessaire.',
  },
  twin: {
    name: 'Jumelage',
    unit: '',
    flow: false,
    fair: 0,
    max: 0,
    desc: 'Échanges scolaires et fêtes : relations et moral en hausse. Relation de 60 % nécessaire.',
  },
  truce: {
    name: 'Pacte de non-agression',
    unit: '',
    flow: false,
    fair: 0,
    max: 0,
    desc: 'Aucune guerre possible tant qu’il dure.',
  },
  embargo: {
    name: 'Embargo',
    unit: '',
    flow: false,
    fair: 0,
    max: 0,
    desc: 'Décision unilatérale : tout commerce cesse, les relations plongent.',
  },
} as const;
export type DealKind = keyof typeof DEALS;
export const DEAL_KINDS = Object.keys(DEALS) as DealKind[];
/** Length of a treaty, in days. */
export const DEAL_DAYS = 48;
/** `a` provides to `b` for flowing goods; `price` is what `b` pays each day. */
export interface TreatyDTO {
  id: number;
  kind: DealKind;
  a: number;
  b: number;
  amount: number;
  price: number;
  until: number;
  /** City that still has to answer, or -1 once signed. */
  wait: number;
}

/** How a player takes part. */
export const MODES_OF_PLAY = {
  mayor: { name: 'Maire', desc: 'Fondez une ville ou faites-vous élire. Budget, promesses, conflits et élections.' },
  citizen: {
    name: 'Habitant',
    desc: 'Un métier, une maison, une réputation. Rien n’interdit de viser la mairie plus tard.',
  },
  watch: { name: 'Observateur', desc: 'Regardez vivre les villes, sans intervenir.' },
  god: { name: 'Mode dieu', desc: 'Construire, détruire, déclencher : sans argent, sans élection et sans limite.' },
} as const;
export type PlayMode = keyof typeof MODES_OF_PLAY;

/** Homes a player can own, from cheapest to grandest. Prices follow the housing market of the city. */
export const HOMES = [
  {
    name: 'Chambre meublée',
    price: 0,
    rent: 6,
    w: 4,
    h: 4,
    grow: 0,
    desc: 'Un lit, une fenêtre, un voisin qui ronfle.',
  },
  { name: 'Studio', price: 1800, rent: 0, w: 5, h: 4, grow: 1, desc: 'Petit, mais à vous.' },
  { name: 'Appartement', price: 6500, rent: 0, w: 6, h: 6, grow: 2, desc: 'De la place pour recevoir.' },
  { name: 'Maison', price: 16000, rent: 0, w: 8, h: 7, grow: 3, desc: 'Un jardin, une boîte aux lettres à votre nom.' },
  { name: 'Villa', price: 42000, rent: 0, w: 10, h: 8, grow: 3, desc: 'On la montre du doigt depuis la route.' },
  {
    name: 'Hôtel particulier',
    price: 110000,
    rent: 0,
    w: 12,
    h: 10,
    grow: 3,
    desc: 'La réussite, en pierre de taille.',
  },
] as const;
/** Furniture: footprint in tiles, comfort and prestige brought. `wall`: must stand against a back wall. */
export const FURNITURE = {
  bed: { name: 'Lit simple', price: 80, w: 1, h: 2, comfort: 6, style: 0, wall: false },
  bigbed: { name: 'Grand lit', price: 420, w: 2, h: 2, comfort: 14, style: 3, wall: false },
  table: { name: 'Table', price: 90, w: 2, h: 1, comfort: 3, style: 1, wall: false },
  chair: { name: 'Chaise', price: 25, w: 1, h: 1, comfort: 1, style: 0, wall: false },
  sofa: { name: 'Canapé', price: 380, w: 2, h: 1, comfort: 9, style: 3, wall: false },
  kitchen: { name: 'Cuisine équipée', price: 900, w: 3, h: 1, comfort: 12, style: 4, wall: true },
  stove: { name: 'Réchaud', price: 60, w: 1, h: 1, comfort: 3, style: 0, wall: true },
  shelf: { name: 'Bibliothèque', price: 160, w: 2, h: 1, comfort: 4, style: 4, wall: true },
  desk: { name: 'Bureau', price: 220, w: 2, h: 1, comfort: 4, style: 3, wall: false },
  tv: { name: 'Écran', price: 450, w: 2, h: 1, comfort: 7, style: 2, wall: true },
  plant: { name: 'Grande plante', price: 45, w: 1, h: 1, comfort: 2, style: 2, wall: false },
  rug: { name: 'Tapis', price: 120, w: 2, h: 2, comfort: 3, style: 3, wall: false },
  lamp: { name: 'Lampadaire', price: 70, w: 1, h: 1, comfort: 2, style: 1, wall: false },
  bath: { name: 'Baignoire', price: 700, w: 2, h: 1, comfort: 10, style: 4, wall: true },
  fireplace: { name: 'Cheminée', price: 1600, w: 2, h: 1, comfort: 12, style: 9, wall: true },
  piano: { name: 'Piano', price: 2800, w: 2, h: 2, comfort: 6, style: 16, wall: false },
  billiard: { name: 'Billard', price: 2200, w: 3, h: 2, comfort: 9, style: 10, wall: false },
  statue: { name: 'Statue', price: 4500, w: 1, h: 1, comfort: 0, style: 22, wall: false },
  aquarium: { name: 'Aquarium', price: 1300, w: 2, h: 1, comfort: 5, style: 9, wall: true },
  ac: { name: 'Climatiseur', price: 520, w: 1, h: 1, comfort: 6, style: 0, wall: true },
} as const;
export type FurnitureKey = keyof typeof FURNITURE;
export interface PlacedItem {
  k: FurnitureKey;
  x: number;
  y: number;
  /** Quarter turn: width and depth are swapped. */
  r: 0 | 1;
}
export interface HouseDTO {
  city: number;
  tier: number;
  /** Extensions already built. Each adds two tiles of width and one of depth. */
  ext: number;
  items: PlacedItem[];
  /** Building shown on the map, 0 for a room or a flat. */
  b: number;
}
export const roomSize = (h: { tier: number; ext: number }) => ({
  w: HOMES[h.tier].w + h.ext * 2,
  h: HOMES[h.tier].h + h.ext,
});
const box = (i: PlacedItem) => {
  const f = FURNITURE[i.k];
  return i.r ? { w: f.h, h: f.w } : { w: f.w, h: f.h };
};
/** Can this piece of furniture stand here? Rugs go under everything. Shared so that the client can preview it. */
export function fits(house: { tier: number; ext: number; items: PlacedItem[] }, it: PlacedItem, skip = -1): boolean {
  const room = roomSize(house),
    s = box(it);
  if (it.x < 0 || it.y < 0 || it.x + s.w > room.w || it.y + s.h > room.h) return false;
  if (FURNITURE[it.k].wall && it.y !== 0 && it.x !== 0) return false;
  return house.items.every((o, n) => {
    if (n === skip || (o.k === 'rug') !== (it.k === 'rug')) return true;
    const t = box(o);
    return it.x + s.w <= o.x || o.x + t.w <= it.x || it.y + s.h <= o.y || o.y + t.h <= it.y;
  });
}
export const comfortOf = (items: PlacedItem[]) => {
  // The tenth chair brings less than the first one.
  const seen = new Map<string, number>();
  let comfort = 0,
    style = 0;
  for (const i of items) {
    const n = (seen.get(i.k) ?? 0) + 1;
    seen.set(i.k, n);
    comfort += FURNITURE[i.k].comfort / n;
    style += FURNITURE[i.k].style / n;
  }
  return { comfort: Math.round(comfort), style: Math.round(style) };
};
/** Miracles and plagues of the god mode. */
export const POWERS = {
  forest: { name: 'Forêt', desc: 'Des arbres surgissent' },
  herd: { name: 'Animaux', desc: 'Une harde apparaît' },
  fire: { name: 'Incendie', desc: 'Met le feu à cet endroit' },
  quake: { name: 'Séisme', desc: 'La terre tremble ici' },
  crash: { name: 'Accident', desc: 'Deux voitures se percutent dans cette rue' },
  bolt: { name: 'Foudre', desc: 'Un éclair, précis' },
  flood: { name: 'Crue', desc: 'Les rivières montent' },
  legend: { name: 'Légende', desc: 'Fait paraître la légende qui se plaît à cet endroit' },
  calm: { name: 'Apaiser', desc: 'Éteint, assèche, répare tout' },
  gold: { name: 'Prospérité', desc: '50 000 € à la ville' },
  joy: { name: 'Bonheur', desc: 'La ville rayonne' },
  sun: { name: 'Soleil', desc: 'Grand beau temps' },
  rain: { name: 'Pluie', desc: 'Il pleut' },
  snow: { name: 'Neige', desc: 'Il neige' },
  storm: { name: 'Orage', desc: 'Le ciel se fâche' },
  meteor: { name: 'Météorite', desc: 'Un rocher tombe ici et creuse un cratère' },
} as const;
export type Power = keyof typeof POWERS;
