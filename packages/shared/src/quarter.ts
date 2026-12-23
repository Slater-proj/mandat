/** Districts: a mayor draws them on the map, names them, and gives each its own laws. */
export type LocalLaw =
  'calm' | 'lowEmission' | 'heritage' | 'towers' | 'rentCap' | 'nightlife' | 'cameras' | 'freeZone' | 'noFactory';
export interface LocalDef {
  name: string;
  desc: string;
  /** Daily cost for each inhabitant of the district. */
  perCap: number;
  /** Who likes it: same axes as the laws of the city. */
  vec: Partial<Record<'eco' | 'security' | 'social' | 'tradition' | 'liberty', number>>;
}
export const LOCAL_LAWS: Record<LocalLaw, LocalDef> = {
  calm: {
    name: 'Zone apaisée',
    desc: 'Trente à l’heure : moitié moins de bruit et d’accidents, mais les commerces vendent un peu moins.',
    perCap: 0.15,
    vec: { eco: 14, social: 8, liberty: -8 },
  },
  lowEmission: {
    name: 'Zone à faibles émissions',
    desc: 'Les vieux moteurs restent dehors : l’air s’éclaircit, et plus d’habitants laissent leur voiture.',
    perCap: 0.25,
    vec: { eco: 26, liberty: -16, social: -6 },
  },
  heritage: {
    name: 'Secteur sauvegardé',
    desc: 'Aucune tour. Le charme fait monter la valeur des terrains et le plaisir d’y vivre.',
    perCap: 0.3,
    vec: { tradition: 28, liberty: -6 },
  },
  towers: {
    name: 'Grande hauteur',
    desc: 'Les promoteurs construisent haut et vite. Beaucoup de logements, moins de charme.',
    perCap: 0,
    vec: { liberty: 18, tradition: -22, eco: -4 },
  },
  rentCap: {
    name: 'Loyers encadrés',
    desc: 'Les loyers restent bas ici. Les propriétaires construisent moins volontiers.',
    perCap: 0.2,
    vec: { social: 28, liberty: -18 },
  },
  nightlife: {
    name: 'Vie nocturne',
    desc: 'Terrasses et concerts : un cinquième de ventes en plus, du bruit, et quelques bagarres.',
    perCap: 0.1,
    vec: { liberty: 20, tradition: -16, security: -8 },
  },
  cameras: {
    name: 'Vidéosurveillance',
    desc: 'L’insécurité recule vite dans le quartier. Tout le monde se sait filmé.',
    perCap: 0.45,
    vec: { security: 28, liberty: -26 },
  },
  freeZone: {
    name: 'Zone franche',
    desc: 'Aucune taxe sur les entreprises du quartier : elles s’y installent en premier.',
    perCap: 0,
    vec: { liberty: 16, social: -10 },
  },
  noFactory: {
    name: 'Sans usine',
    desc: 'Aucun atelier ni usine ne peut plus ouvrir ici.',
    perCap: 0,
    vec: { eco: 18, social: 4, liberty: -8 },
  },
};
export const LOCAL_KEYS = Object.keys(LOCAL_LAWS) as [LocalLaw, ...LocalLaw[]];
/** Laws that cannot live in the same streets. */
export const LOCAL_CLASH: [LocalLaw, LocalLaw][] = [
  ['heritage', 'towers'],
  ['calm', 'nightlife'],
];
export const MAX_QUARTERS = 8,
  MAX_LOCAL = 4;
/** One colour per district, apart from each other and readable on grass. */
export const QUARTER_HUES = ['#3b6fd4', '#d4553b', '#c79a1e', '#2f9a75', '#8a56c2', '#c2568f', '#4a9fc4', '#7a7f3a'];
export interface QuarterDTO {
  id: number;
  name: string;
  laws: LocalLaw[];
  /** Measured every day. */
  cells: number;
  pop: number;
  mood: number;
  trust: number;
  rent: number;
  noise: number;
  danger: number;
  pollution: number;
  /** Share of residents in favour of each law, 0 to 100. */
  polls: Record<LocalLaw, number>;
}
