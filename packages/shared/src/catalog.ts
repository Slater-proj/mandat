/** Catalogue du jeu : bâtiments, ordonnances, promesses, etc. Source unique, partagée client/serveur. */
export type BType = 'res' | 'com' | 'ind' | 'hall' | 'coal' | 'wind' | 'solar' | 'water' | 'police' | 'fire' | 'clinic'
  | 'school' | 'univ' | 'park' | 'stadium' | 'culture' | 'temple' | 'prison' | 'bus'
  | 'mine' | 'port' | 'airport' | 'fusion' | 'barracks' | 'airbase' | 'navy' | 'sam' | 'bunker';
export type ServiceKey = 'police' | 'fire' | 'health' | 'edu' | 'leisure' | 'green' | 'faith' | 'transit';

export interface BDef {
  name: string; cat: 'zone' | 'energie' | 'services' | 'loisirs' | 'ordre' | 'economie' | 'defense'; size: 1 | 2; cost: number; upkeep: number;
  jobs: number[]; cap: number[]; edu: number; power: number; water: number; pollution: number;
  service?: ServiceKey; radius?: number; desc: string;
  /** Au bord de l'eau obligatoire. */ shore?: boolean; /** Altitude minimale. */ minH?: number; /** Technologie requise. */ tech?: string;
}
const b = (name: string, cat: BDef['cat'], size: 1 | 2, cost: number, upkeep: number, jobs: number[], o: Partial<BDef> = {}): BDef =>
  ({ name, cat, size, cost, upkeep, jobs, cap: [0], edu: 0, power: -2, water: -2, pollution: 0, desc: '', ...o });

/** power / water : positif = production, négatif = consommation. jobs/cap indexés par niveau (1..3). */
export const BUILDINGS: Record<BType, BDef> = {
  res: b('Logement', 'zone', 1, 0, 0, [0, 0, 0], { cap: [5, 12, 26], power: -1, water: -1, desc: 'Maison, immeuble puis tour selon la demande.' }),
  com: b('Commerce', 'zone', 1, 0, 0, [3, 7, 15], { desc: 'Boutiques, cafés et bureaux ouverts par des habitants.' }),
  ind: b('Industrie', 'zone', 1, 0, 0, [6, 11, 18], { power: -4, water: -3, pollution: 5, desc: 'Ateliers et usines : beaucoup d’emplois, de la pollution.' }),
  hall: b('Mairie', 'ordre', 2, 0, 60, [6], { edu: 1, desc: 'Siège du pouvoir. Lieu des manifestations.' }),
  coal: b('Centrale thermique', 'energie', 2, 9000, 170, [10], { power: 420, pollution: 22, desc: '420 MW, bon marché mais très polluante.' }),
  wind: b('Éolienne', 'energie', 1, 3200, 25, [1], { power: 70, water: 0, edu: 1, desc: '70 MW propres. Production variable selon le vent.' }),
  solar: b('Parc solaire', 'energie', 2, 11000, 55, [3], { power: 190, water: 0, edu: 1, desc: '190 MW propres, moins en hiver.' }),
  water: b('Station de pompage', 'energie', 1, 3500, 50, [3], { water: 330, power: -6, desc: 'Alimente environ 300 habitants.' }),
  police: b('Commissariat', 'ordre', 1, 5000, 210, [9], { service: 'police', radius: 20, edu: 1, desc: 'Fait reculer la criminalité et disperse les rixes.' }),
  fire: b('Caserne', 'ordre', 1, 4500, 150, [7], { service: 'fire', radius: 21, desc: 'Éteint les incendies avant qu’ils se propagent.' }),
  prison: b('Prison', 'ordre', 2, 13000, 300, [12], { cap: [40], desc: '40 places. Sans prison, les détenus sont relâchés.' }),
  clinic: b('Centre de soins', 'services', 1, 6000, 230, [10], { service: 'health', radius: 21, edu: 2, desc: 'Soigne, vaccine et allonge la vie.' }),
  school: b('Groupe scolaire', 'services', 2, 7000, 220, [11], { service: 'edu', radius: 22, cap: [90], edu: 2, desc: '90 élèves. Applique le programme scolaire choisi.' }),
  univ: b('Université', 'services', 2, 18000, 420, [16], { cap: [120], edu: 2, desc: 'Forme les cadres, ingénieurs et médecins.' }),
  bus: b('Dépôt de bus', 'services', 1, 5500, 190, [8], { service: 'transit', radius: 26, desc: 'Transport public : moins de voitures, moins de bouchons.' }),
  park: b('Parc', 'loisirs', 1, 900, 14, [0], { service: 'green', radius: 9, power: 0, water: -1, pollution: -4, desc: 'Verdure, promenades et rencontres.' }),
  stadium: b('Stade', 'loisirs', 2, 12000, 190, [8], { service: 'leisure', radius: 26, desc: 'Sport, concerts et fierté locale.' }),
  culture: b('Centre culturel', 'loisirs', 1, 5200, 120, [6], { service: 'leisure', radius: 18, edu: 1, desc: 'Théâtre, musique et bibliothèque.' }),
  temple: b('Maison spirituelle', 'loisirs', 1, 3000, 30, [2], { service: 'faith', radius: 20, desc: 'Lieu partagé par tous les courants spirituels.' }),
  fusion: b('Réacteur à fusion', 'energie', 2, 42000, 520, [14], { power: 1400, edu: 3, tech: 'fusion', desc: '1 400 MW sans fumée. L’aboutissement d’une longue recherche.' }),
  mine: b('Mine à ciel ouvert', 'economie', 2, 8000, 60, [16], { power: -8, pollution: 9, minH: 7, desc: 'Rapporte chaque jour et creuse la colline. Terrain élevé obligatoire.' }),
  port: b('Port', 'economie', 2, 11000, 90, [12], { power: -5, pollution: 2, shore: true, desc: 'Pêche et commerce fluvial. Au bord de l’eau.' }),
  airport: b('Aérodrome', 'economie', 2, 24000, 260, [16], { power: -9, pollution: 5, edu: 1, desc: 'Visiteurs et affaires : rapporte selon la taille et le moral de la ville.' }),
  barracks: b('Base militaire', 'defense', 2, 9000, 160, [14], { desc: 'Abrite 8 unités terrestres.' }),
  airbase: b('Base aérienne', 'defense', 2, 16000, 240, [12], { edu: 1, power: -6, desc: 'Abrite 5 escadrilles.' }),
  navy: b('Base navale', 'defense', 2, 15000, 220, [12], { shore: true, desc: 'Abrite 5 navires ou sous-marins. Au bord de l’eau.' }),
  sam: b('Défense aérienne', 'defense', 1, 7000, 110, [5], { radius: 13, power: -5, water: -1, edu: 1, desc: 'Abat avions et missiles dans un rayon de 13 cases.' }),
  bunker: b('Abri souterrain', 'defense', 1, 3800, 30, [1], { cap: [160], radius: 14, water: -1, desc: 'Protège 160 habitants des bombardements.' }),
};
export const BTYPES = Object.keys(BUILDINGS) as BType[];
export const BUILDABLE = BTYPES.filter((t) => !['res', 'com', 'ind', 'hall'].includes(t));
export const RES_NAMES = ['Maison', 'Immeuble', 'Tour d’habitation'];
export const COM_NAMES = ['Boutique', 'Galerie marchande', 'Immeuble de bureaux'];
export const IND_NAMES = ['Atelier', 'Usine', 'Complexe industriel'];

export const COST = { wall: 90, minefield: 60, street: 25, avenue: 60, bridge: 260, zone: 8, bulldoze: 6, terra: 45, annex: 14, tree: 6 };
export const ROAD_UPKEEP = [0, 0.35, 0.9];
export const ZONES = ['', 'res', 'com', 'ind'] as const;

/** Axes d'opinion, de -100 à 100. */
export const AXES = ['eco', 'secu', 'social', 'tradition', 'liberte'] as const;
export type Axis = (typeof AXES)[number];
export const AXIS_LABEL: Record<Axis, [string, string]> = {
  eco: ['Productiviste', 'Écologiste'], secu: ['Permissif', 'Sécuritaire'], social: ['Individualiste', 'Solidaire'],
  tradition: ['Progressiste', 'Traditionnel'], liberte: ['Interventionniste', 'Libéral'],
};
export type Vec = Partial<Record<Axis, number>>;

export interface PolicyDef { name: string; desc: string; perCap: number; vec: Vec }
/** perCap : coût quotidien par habitant (négatif = recette). */
export const POLICIES: Record<string, PolicyDef> = {
  recyclage: { name: 'Tri et recyclage', desc: 'Réduit la pollution de 20 %.', perCap: 0.5, vec: { eco: 60, liberte: -10 } },
  zfe: { name: 'Zone à faibles émissions', desc: 'Moins de voitures, l’air est plus sain.', perCap: 0.2, vec: { eco: 70, liberte: -45 } },
  busgratuit: { name: 'Bus gratuits', desc: 'Deux fois plus de voyageurs dans les bus.', perCap: 1, vec: { eco: 35, social: 50 } },
  videosurveillance: { name: 'Vidéosurveillance', desc: 'Criminalité en baisse, libertés aussi.', perCap: 0.7, vec: { secu: 65, liberte: -30 } },
  couvrefeu: { name: 'Couvre-feu nocturne', desc: 'Moins de rixes la nuit, commerces et moral en souffrent.', perCap: 0.2, vec: { secu: 80, liberte: -75 } },
  antimafia: { name: 'Cellule anti-mafia', desc: 'Affaiblit la mafia chaque jour. Elle le sait.', perCap: 1, vec: { secu: 45, social: 10 } },
  aidelogement: { name: 'Aide au logement', desc: 'Attire et retient les ménages modestes.', perCap: 1.2, vec: { social: 75, liberte: -25 } },
  zonefranche: { name: 'Zone franche', desc: 'Les entreprises s’implantent plus vite, taxes réduites.', perCap: 0.6, vec: { liberte: 70, social: -40 } },
  mediateurs: { name: 'Médiateurs de quartier', desc: 'Détourne les jeunes des gangs.', perCap: 0.7, vec: { social: 60, secu: -10 } },
  fetes: { name: 'Fêtes et traditions', desc: 'Moral et tourisme en hausse.', perCap: 0.5, vec: { tradition: 60 } },
  mariagepourtous: { name: 'Charte d’égalité', desc: 'Vie sociale plus ouverte, tradition bousculée.', perCap: 0.1, vec: { tradition: -60, social: 25 } },
  transparence: { name: 'Transparence totale', desc: 'La corruption devient très risquée.', perCap: 0.2, vec: { social: 20, liberte: 20 } },
};

export interface SchoolDef { name: string; desc: string; cost: number; vec: Vec }
export const SCHOOLS: Record<string, SchoolDef> = {
  equilibre: { name: 'Équilibré', desc: 'Aucune spécialité, aucun mécontent.', cost: 1, vec: {} },
  sciences: { name: 'Sciences et numérique', desc: 'Plus d’étudiants à l’université.', cost: 1.35, vec: { liberte: 15, tradition: -20 } },
  metiers: { name: 'Métiers et apprentissage', desc: 'Les jeunes trouvent un emploi plus vite.', cost: 1.1, vec: { eco: -10, tradition: 10 } },
  civisme: { name: 'Civisme et vivre-ensemble', desc: 'Moins d’agressivité, moins de gangs.', cost: 1.1, vec: { social: 30 } },
  arts: { name: 'Arts et sport', desc: 'Des habitants plus heureux et créatifs.', cost: 1.25, vec: { tradition: -10, social: 10 } },
  discipline: { name: 'Discipline et tradition', desc: 'Respect de l’ordre, moins de fantaisie.', cost: 0.95, vec: { tradition: 45, secu: 25 } },
};

export interface PromiseDef { name: string; desc: string; vec: Vec }
export const PROMISES: Record<string, PromiseDef> = {
  impots: { name: 'Baisser les impôts', desc: 'Impôt sur le revenu à 8 % ou moins en fin de mandat.', vec: { liberte: 60, social: -20 } },
  sante: { name: 'Des soins pour tous', desc: '75 % des habitants couverts par un centre de soins.', vec: { social: 45 } },
  ecole: { name: 'L’école d’abord', desc: '80 % des enfants scolarisés.', vec: { social: 30 } },
  securite: { name: 'Tolérance zéro', desc: 'Criminalité sous 20.', vec: { secu: 70 } },
  transports: { name: 'Une ville qui circule', desc: '60 % des habitants desservis par le bus.', vec: { eco: 25, social: 20 } },
  vert: { name: 'Ville verte', desc: 'Pollution sous 15 et 50 % des habitants près d’un parc.', vec: { eco: 75 } },
  emploi: { name: 'Plein emploi', desc: 'Chômage sous 7 %.', vec: { liberte: 25, eco: -15 } },
  logement: { name: 'Un toit pour chacun', desc: 'Au moins 6 % de logements libres et aucun sans-abri.', vec: { social: 60 } },
  culture: { name: 'Culture et sport partout', desc: '65 % des habitants près d’un lieu de loisirs.', vec: { tradition: -10, social: 15 } },
  mainspropres: { name: 'Mains propres', desc: 'Mafia sous 15 et aucun scandale.', vec: { secu: 25, social: 15 } },
  foi: { name: 'Racines et spiritualité', desc: '60 % des habitants près d’une maison spirituelle.', vec: { tradition: 70 } },
  budget: { name: 'Gestion sérieuse', desc: 'Trésorerie positive et aucun jour de faillite.', vec: { liberte: 40 } },
};
export const MAX_PROMISES = 4;

/** Courants spirituels fictifs, pour ne caricaturer aucune religion réelle. */
export const FAITHS = ['Sans courant', 'Voie de la Lumière', 'Cercle des Ancêtres', 'Souffle du Vivant'];
export const HOBBIES = ['football', 'jardinage', 'lecture', 'musique', 'cuisine', 'randonnée', 'jeux vidéo', 'théâtre', 'pêche', 'peinture', 'fitness', 'bricolage'];
/** Lieu favori de chaque loisir (même ordre que HOBBIES). */
export const HOBBY_PLACE: (BType | 'home')[] = ['stadium', 'park', 'culture', 'culture', 'com', 'park', 'home', 'culture', 'park', 'culture', 'stadium', 'home'];

export const EDU = ['Sans diplôme', 'Formation de base', 'Bac', 'Université'];
export const ACTS: Record<string, string> = {
  sleep: 'Dort', work: 'Travaille', study: 'Étudie', eat: 'Mange chez soi', shop: 'Fait des courses', leisure: 'Profite de ses loisirs',
  worship: 'Se recueille', social: 'Voit des proches', clinic: 'Se fait soigner', crime: 'Trafique', protest: 'Manifeste',
  campaign: 'Fait campagne', home: 'Se repose', jail: 'En prison', arrive: 'Emménage', brawl: 'Se bat', shelter: 'S’abrite',
};
export type Weather = 'clair' | 'nuageux' | 'pluie' | 'orage' | 'neige' | 'canicule' | 'brouillard';

// --- Urbanisme : le règlement que suivent les promoteurs, et que lit le générateur de bâtiments -----------------
export interface StyleDef { name: string; desc: string; vec: Vec; tech?: string }
export const STYLES: StyleDef[] = [
  { name: 'Classique', desc: 'Pierre claire, balcons, toits de zinc.', vec: { tradition: 25 } },
  { name: 'Briques', desc: 'Faubourgs ouvriers, pignons et tuiles.', vec: { social: 15, tradition: 10 } },
  { name: 'Méridional', desc: 'Enduits ocre, volets, tuiles rondes.', vec: { tradition: 15, liberte: 10 } },
  { name: 'Bois', desc: 'Bardages, terrasses et toits plantés.', vec: { eco: 30, tradition: -5 } },
  { name: 'Contemporain', desc: 'Béton clair, verre et volumes décalés.', vec: { liberte: 20, tradition: -20 } },
  { name: 'Futur', desc: 'Courbes, façades actives, jardins suspendus.', vec: { eco: 15, tradition: -35 }, tech: 'materiaux' },
];
export const HEIGHTS = ['', 'Maisons', 'Immeubles', 'Tours'];
export const GREENS = ['Dense', 'Équilibré', 'Cité-jardin'];
export interface Plu { style: number; height: 1 | 2 | 3; green: 0 | 1 | 2 }

// --- Recherche : des progrès lents, qui changent la ville sur des décennies -------------------------------------
export interface TechDef { name: string; desc: string; cost: number; year: number }
/** cost : points produits par les universités. Passé l'année indiquée, le savoir est public et coûte deux fois moins. */
export const TECHS: Record<string, TechDef> = {
  reseau: { name: 'Réseau intelligent', desc: '25 % d’électricité en plus.', cost: 350, year: 2036 },
  mobilite: { name: 'Mobilité électrique', desc: 'Le trafic ne pollue presque plus.', cost: 500, year: 2040 },
  medecine: { name: 'Médecine préventive', desc: 'On tombe deux fois moins malade.', cost: 650, year: 2045 },
  materiaux: { name: 'Matériaux vivants', desc: 'Débloque le style Futur, industrie plus propre.', cost: 800, year: 2050 },
  drones: { name: 'Essaims de drones', desc: 'Aviation plus précise et moins chère.', cost: 700, year: 2048 },
  bouclier: { name: 'Bouclier antimissile', desc: 'La défense aérienne touche deux fois plus souvent.', cost: 900, year: 2055 },
  assistant: { name: 'Assistant municipal', desc: 'Le bras droit gouverne nettement mieux.', cost: 1000, year: 2055 },
  fusion: { name: 'Fusion compacte', desc: 'Débloque le réacteur à fusion.', cost: 1800, year: 2070 },
};

// --- Armée --------------------------------------------------------------------------------------------------------
export type UnitKind = 'inf' | 'tank' | 'art' | 'air' | 'ship' | 'sub';
export interface UnitDef { name: string; cost: number; upkeep: number; hp: number; dmg: number; range: number; speed: number; base: 'barracks' | 'airbase' | 'navy'; desc: string }
/** speed en cases par tick de 10 minutes. */
export const UNITS: Record<UnitKind, UnitDef> = {
  inf: { name: 'Fantassins', cost: 900, upkeep: 16, hp: 45, dmg: 6, range: 1.8, speed: 0.24, base: 'barracks', desc: 'Peu chers, tiennent le terrain.' },
  tank: { name: 'Blindés', cost: 3200, upkeep: 48, hp: 120, dmg: 15, range: 2.8, speed: 0.34, base: 'barracks', desc: 'Percent murs et lignes.' },
  art: { name: 'Artillerie', cost: 2800, upkeep: 40, hp: 45, dmg: 20, range: 9, speed: 0.18, base: 'barracks', desc: 'Frappe de loin et retourne le sol.' },
  air: { name: 'Escadrille', cost: 4200, upkeep: 62, hp: 70, dmg: 46, range: 1.5, speed: 1.7, base: 'airbase', desc: 'Bombarde n’importe où, craint la défense aérienne.' },
  ship: { name: 'Frégate', cost: 5200, upkeep: 70, hp: 170, dmg: 18, range: 8, speed: 0.36, base: 'navy', desc: 'Bombarde les rives.' },
  sub: { name: 'Sous-marin', cost: 6000, upkeep: 74, hp: 90, dmg: 42, range: 5, speed: 0.3, base: 'navy', desc: 'Invisible, redoutable contre les navires.' },
};
export const BASE_CAP = { barracks: 8, airbase: 5, navy: 5 } as const;
export const GOALS = { terres: ['Conquérir des terres', 'Le terrain occupé vous reste après la victoire.'], tribut: ['Exiger un tribut', 'Le vaincu verse un tiers de sa caisse.'], regime: ['Renverser le maire', 'Le maire vaincu est destitué.'] } as const;
export type Goal = keyof typeof GOALS;
export const STANCES = { garde: 'Défendre la ville', attaque: 'Marcher sur l’ennemi', ralliement: 'Tenir le point de ralliement' } as const;
export type Stance = keyof typeof STANCES;

// --- Vie d'un ancien maire ----------------------------------------------------------------------------------------
export const EXILE_JOBS: Record<string, { name: string; desc: string }> = {
  association: { name: 'Responsable associatif', desc: 'On vous connaît vite dans le quartier : implantation accélérée.' },
  journaliste: { name: 'Journaliste', desc: 'Vous fouillez les dossiers du maire et le fragilisez.' },
  entrepreneur: { name: 'Entrepreneur', desc: 'Vous amassez de quoi financer une campagne d’affichage.' },
  conseil: { name: 'Conseiller politique', desc: 'Votre réputation personnelle se rétablit.' },
};
/** Implantation minimale pour se présenter, et pour lancer une pétition. */
export const ANCHOR_RUN = 25, ANCHOR_PETITION = 45, BAN_DAYS = 48;
