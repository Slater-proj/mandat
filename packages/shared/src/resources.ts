/** Raw materials, production options of each building, and personal projects. */
import type { BType } from './catalog.ts';

export const RESOURCES = {
  food: { name: 'Nourriture', price: 2, desc: 'Fermes, ports et marchés. Chaque habitant en mange tous les jours.' },
  wood: { name: 'Bois', price: 5, desc: 'Scieries. Il faut de vrais arbres autour, et ils repoussent lentement.' },
  stone: { name: 'Pierre', price: 6, desc: 'Carrières. Sert à bâtir et creuse la colline.' },
  ore: { name: 'Fer', price: 9, desc: 'Mines. Les ateliers et les aciéries le transforment.' },
  coal: { name: 'Charbon', price: 5, desc: 'Brûlé dans les centrales thermiques, indispensable à l’acier.' },
  copper: { name: 'Cuivre', price: 11, desc: 'Il faut du cuivre partout où passe un courant.' },
  oil: { name: 'Pétrole', price: 12, desc: 'Puits et plateformes. Se vend brut, vaut bien plus une fois raffiné.' },
  gas: { name: 'Gaz naturel', price: 7, desc: 'Remplace le gaz que la ville achète chaque jour.' },
  gold: { name: 'Or', price: 60, desc: 'Rare. En réserve, il rassure les prêteurs.' },
  cobalt: { name: 'Cobalt', price: 28, desc: 'Batteries et électronique : tout le monde en veut.' },
  uranium: { name: 'Uranium', price: 40, desc: 'Nécessaire aux ogives. Ses acheteurs posent peu de questions.' },
  goods: { name: 'Marchandises', price: 14, desc: 'Sorties des ateliers, vendues dans vos commerces ou exportées.' },
  steel: { name: 'Acier', price: 28, desc: 'Fer et charbon. La base des véhicules et des armes.' },
  fuel: { name: 'Carburant', price: 25, desc: 'Pétrole raffiné. Vos automobilistes en achètent tous les jours.' },
  chips: { name: 'Électronique', price: 66, desc: 'Cuivre, cobalt et un peu d’or.' },
  cars: { name: 'Véhicules', price: 112, desc: 'Acier, électronique et marchandises.' },
  weapons: { name: 'Armes', price: 140, desc: 'Équipent vos troupes à moindre prix, ou partent chez les autres.' },
} as const;
export type Resource = keyof typeof RESOURCES;
export const RESOURCE_KEYS = Object.keys(RESOURCES) as Resource[];
export type Stock = Record<Resource, number>;
export const emptyStock = (v = 0): Stock => Object.fromEntries(RESOURCE_KEYS.map((k) => [k, v])) as Stock;
/** Storage without any warehouse, and what each warehouse adds. */
export const STORAGE = 400;
export const STORAGE_DEPOT = 900;

/** Daily budget level of a public building: running costs and results follow. */
export const FUNDS = [
  { name: 'Réduits', cost: 0.6, effect: 0.72 },
  { name: 'Normaux', cost: 1, effect: 1 },
  { name: 'Renforcés', cost: 1.5, effect: 1.22 },
] as const;

export interface Mode {
  name: string;
  desc: string;
  /** Multipliers, 1 by default. */
  cost?: number;
  effect?: number;
  pollution?: number;
  /** Daily income in euros per employee. */
  income?: number;
  /** Effect on the mood of the city, per day. */
  mood?: number;
}
/** The first mode is the default one. Everything here is read by the server: see `modeOf` in sim/works.ts. */
export const MODES: Partial<Record<BType, Mode[]>> = {
  hall: [
    { name: 'Horaires classiques', desc: 'Ni zèle ni scandale.' },
    {
      name: 'Guichets ouverts tard',
      desc: 'Les habitants apprécient, les agents coûtent plus.',
      cost: 1.8,
      mood: 0.08,
    },
    { name: 'Mairie numérique', desc: 'Économe, mais les anciens s’y perdent.', cost: 0.5, mood: -0.05 },
  ],
  coal: [
    { name: 'Régime normal', desc: 'Équilibre entre courant et fumée.' },
    {
      name: 'Pleine puissance',
      desc: '25 % de courant en plus, 60 % de pollution en plus.',
      effect: 1.25,
      pollution: 1.6,
      cost: 1.15,
    },
    {
      name: 'Filtres renforcés',
      desc: 'Deux fois moins de fumée, mais bien plus cher.',
      effect: 0.92,
      pollution: 0.5,
      cost: 1.7,
    },
  ],
  gasworks: [
    { name: 'Pression normale', desc: 'Des rondes chaque semaine.' },
    { name: 'Entretien renforcé', desc: 'Quatre fois moins de fuites.', cost: 1.4 },
  ],
  sewer: [
    { name: 'Filtration simple', desc: 'L’eau ressort claire.' },
    { name: 'Traitement complet', desc: '40 % d’eaux usées traitées en plus.', cost: 1.5, effect: 1.4 },
  ],
  hydro: [
    { name: 'Débit naturel', desc: 'Une passe à poissons, un courant régulier.' },
    {
      name: 'Vannes fermées',
      desc: '25 % de courant en plus, les poissons ne remontent plus.',
      effect: 1.25,
      mood: -0.05,
    },
  ],
  station: [
    { name: 'Voyageurs et fret', desc: 'Un train sur deux transporte des marchandises.' },
    { name: 'Tout pour les voyageurs', desc: 'Plus de visiteurs, moins de fret.', cost: 1.15, mood: 0.06 },
    { name: 'Priorité au fret', desc: 'Moins de camions en ville, plus de bruit la nuit.', cost: 0.9, mood: -0.05 },
  ],
  intl: [
    { name: 'Lignes régulières', desc: 'Affaires, familles et correspondances.' },
    {
      name: 'Vols de nuit',
      desc: 'Un tiers de recettes en plus, des nuits blanches autour.',
      effect: 1.33,
      mood: -0.12,
    },
  ],
  water: [
    { name: 'Pression normale', desc: 'L’eau coule.' },
    { name: 'Haute pression', desc: '20 % d’eau en plus, usure plus rapide.', effect: 1.2, cost: 1.5 },
  ],
  police: [
    { name: 'Patrouilles mixtes', desc: 'Un peu de tout.' },
    { name: 'Police de proximité', desc: 'Moins de coups de filet, plus de confiance.', effect: 0.92, mood: 0.1 },
    { name: 'Manière forte', desc: 'Très efficace, très mal vécue.', effect: 1.25, mood: -0.12 },
  ],
  fire: [
    { name: 'Garde classique', desc: 'Deux camions prêts à partir.' },
    { name: 'Prévention', desc: 'Visites dans les immeubles : moins de départs de feu.', cost: 1.3 },
    { name: 'Volontaires', desc: 'Bien moins cher, un camion de moins.', cost: 0.55, effect: 0.8 },
  ],
  rescue: [
    { name: 'Alerte météo', desc: 'Les avions décollent au premier feu.' },
    { name: 'Surveillance aérienne', desc: 'Repère les fumées plus tôt.', cost: 1.4, effect: 1.3 },
  ],
  clinic: [
    { name: 'Sur rendez-vous', desc: 'Fonctionnement habituel.' },
    { name: 'Soins gratuits', desc: 'Plus personne ne renonce à se soigner.', cost: 1.5, effect: 1.12, mood: 0.12 },
    { name: 'Centre d’addictologie', desc: 'Aide à décrocher, un peu moins de soins courants.', effect: 0.88 },
  ],
  hospital: [
    { name: 'Hôpital général', desc: 'Toutes les spécialités.' },
    { name: 'Urgences renforcées', desc: 'Sauve plus de blessés, coûte plus.', cost: 1.35, effect: 1.15 },
    {
      name: 'Clinique privée',
      desc: 'Rapporte, mais les plus modestes restent dehors.',
      effect: 0.78,
      income: 26,
      mood: -0.12,
    },
  ],
  school: [
    { name: 'Classes de trente', desc: 'La norme.' },
    { name: 'Petites classes', desc: 'Les élèves réussissent mieux.', cost: 1.5, effect: 1.2, mood: 0.06 },
    { name: 'Ouvert le soir', desc: 'Aide aux devoirs : moins de jeunes dans la rue.', cost: 1.25, mood: 0.05 },
  ],
  univ: [
    { name: 'Enseignement', desc: 'Des diplômés d’abord.' },
    { name: 'Recherche', desc: '40 % de points de recherche en plus.', cost: 1.3, effect: 1.4 },
  ],
  bus: [
    { name: 'Réseau de jour', desc: 'Du matin au soir.' },
    { name: 'Bus de nuit', desc: 'Les travailleurs de nuit vous remercient.', cost: 1.35, mood: 0.08 },
  ],
  spaceport: [
    { name: 'Tir ordinaire', desc: 'Une sirène, un compte à rebours, et chacun se bouche les oreilles.' },
    {
      name: 'Périmètre évacué',
      desc: 'Avant chaque tir, les voisins sont mis à l’abri et les pompiers en place : un accident ne tue plus personne.',
      cost: 1.35,
    },
    {
      name: 'Déluge et merlons',
      desc: 'Un mur d’eau sous les moteurs et des talus autour du site : un tiers de bruit et de vitres cassées en moins.',
      cost: 1.6,
    },
  ],
  stadium: [
    { name: 'Billets abordables', desc: 'Tout le monde vient.' },
    { name: 'Loges de luxe', desc: 'Des recettes, moins d’ambiance.', effect: 0.8, income: 22, mood: -0.05 },
    { name: 'Entrée gratuite', desc: 'La ville entière chante.', cost: 1.6, effect: 1.2, mood: 0.12 },
  ],
  culture: [
    { name: 'Programmation variée', desc: 'Un peu pour chacun.' },
    { name: 'Scène populaire', desc: 'Salles pleines, critiques vides.', income: 10, effect: 0.95 },
    { name: 'Entrée libre', desc: 'La culture pour tous.', cost: 1.5, effect: 1.2, mood: 0.08 },
  ],
  library: [
    { name: 'Horaires de bureau', desc: 'Ouverte quand vous travaillez.' },
    { name: 'Ouverte le soir', desc: 'Les étudiants et les insomniaques vous remercient.', cost: 1.4, effect: 1.25 },
  ],
  pool: [
    { name: 'Tarif familial', desc: 'Des enfants, du chlore, des cris.' },
    { name: 'Club nautique', desc: 'Les lignes d’eau se paient.', income: 14, effect: 0.85 },
    { name: 'Entrée libre', desc: 'Tout le quartier se baigne.', cost: 1.5, effect: 1.2, mood: 0.08 },
  ],
  cinema: [
    { name: 'Grand public', desc: 'Des explosions, des rires, du maïs soufflé.' },
    { name: 'Art et essai', desc: 'Trois spectateurs en ressortent changés.', income: -4, effect: 1.1, mood: 0.05 },
    { name: 'Avant-premières', desc: 'Tapis rouge et billets plus chers.', cost: 1.4, income: 16 },
  ],
  mall: [
    { name: 'Boutiques variées', desc: 'Des chaussures, des téléphones, encore des chaussures.' },
    { name: 'Grandes marques', desc: 'Vitrines sublimes, loyers aussi.', cost: 1.3, income: 9 },
    { name: 'Boutiques d’ici', desc: 'Les artisans de la ville ont leur allée.', income: -3, effect: 1.15, mood: 0.08 },
  ],
  museum: [
    { name: 'Collection permanente', desc: 'La ville, de sa fondation à hier.' },
    { name: 'Grandes expositions', desc: 'On vient de loin, et on paie.', cost: 1.5, income: 34 },
    { name: 'Gratuit le dimanche', desc: 'Des familles entières découvrent la peinture.', cost: 1.2, mood: 0.07 },
  ],
  zoo: [
    { name: 'Parc de visite', desc: 'Du pop-corn et des girafes.' },
    {
      name: 'Conservation',
      desc: 'Moins de spectacle : la faune sauvage de la région s’en porte mieux.',
      effect: 0.85,
    },
  ],
  riviera: [
    { name: 'Plage pour tous', desc: 'Des familles, des pelles et des seaux.' },
    { name: 'Palace', desc: 'Peu de monde, de très grosses notes.', cost: 1.35, income: 30, mood: -0.03 },
    { name: 'Colonies de vacances', desc: 'La ville offre la mer aux enfants.', cost: 1.2, effect: 0.9, mood: 0.08 },
  ],
  ski: [
    { name: 'Domaine familial', desc: 'La neige qui tombe, et rien de plus.' },
    {
      name: 'Canons à neige',
      desc: 'La saison dure plus longtemps et commence plus bas. L’eau et l’électricité se paient.',
      cost: 1.45,
      mood: -0.02,
    },
    {
      name: 'Ski nocturne',
      desc: 'Pistes éclairées jusqu’à vingt-deux heures.',
      cost: 1.2,
      effect: 1.15,
    },
  ],
  lookout: [
    { name: 'Visite libre', desc: 'Une terrasse, des longues-vues, et tout le temps qu’on veut.' },
    {
      name: 'Visites guidées et illuminations',
      desc: 'La chute éclairée à la nuit tombée. Moins de monde, des billets plus chers.',
      cost: 1.35,
    },
  ],
  trail: [
    { name: 'Curiosités', desc: 'Vers ce que la région a de plus beau : une chute d’abord, s’il y en a une.' },
    { name: 'Sommet', desc: 'Le chemin grimpe en lacets jusqu’au plus haut point des environs.' },
    { name: 'Promenade facile', desc: 'Peu de pente, vers la forêt ou le bord de l’eau. Pour les familles.' },
  ],
  fair: [
    { name: 'Saison ordinaire', desc: 'Il tourne quand il fait beau.' },
    {
      name: 'Nocturnes',
      desc: 'Des lumières jusqu’à minuit, et des voisins furieux.',
      cost: 1.25,
      income: 26,
      mood: -0.05,
    },
    { name: 'Billet solidaire', desc: 'Même les plus pauvres montent dans le grand huit.', cost: 1.3, mood: 0.12 },
  ],
  prison: [
    { name: 'Régime classique', desc: 'Peines exécutées.' },
    { name: 'Réinsertion', desc: 'Deux fois moins de récidive.', cost: 1.4 },
    { name: 'Travail forcé', desc: 'Rapporte, et endurcit les détenus.', cost: 0.6, mood: -0.05 },
  ],
  courthouse: [
    { name: 'Justice ordinaire', desc: 'Les affaires suivent leur cours.' },
    { name: 'Pôle anticorruption', desc: 'La mafia recule. Vos secrets aussi.', cost: 1.3, effect: 1.3 },
    { name: 'Comparutions rapides', desc: 'Plus de condamnés, parfois innocents.', effect: 1.15, mood: -0.08 },
  ],
  farm: [
    { name: 'Polyculture', desc: 'Rendement sûr.' },
    {
      name: 'Intensif',
      desc: '40 % de récolte en plus, sols et rivières pollués.',
      effect: 1.4,
      pollution: 6,
      cost: 1.1,
    },
    { name: 'Biologique', desc: 'Moins de volume, produits vendus plus cher.', effect: 0.75, income: 14, mood: 0.05 },
  ],
  lumber: [
    { name: 'Coupe et replantation', desc: 'Un jeune arbre remplace chaque arbre abattu.' },
    {
      name: 'Coupe rase',
      desc: '60 % de bois en plus. Derrière, le sol est nu : pentes instables, animaux partis, sauf si vous replantez.',
      effect: 1.6,
    },
    {
      name: 'Coupe douce',
      desc: 'Un arbre çà et là, 40 % de bois en moins. La forêt et la faune restent.',
      effect: 0.6,
      mood: 0.03,
    },
  ],
  quarry: [
    { name: 'Extraction normale', desc: 'Rythme régulier.' },
    {
      name: 'Tirs de mine',
      desc: '50 % de pierre en plus, poussière et vacarme.',
      effect: 1.5,
      pollution: 1.7,
      mood: -0.06,
    },
  ],
  mine: [
    { name: 'Rythme normal', desc: 'Les équipes tournent.' },
    {
      name: 'Cadence maximale',
      desc: '40 % de minerai en plus, davantage d’accidents.',
      effect: 1.4,
      pollution: 1.4,
      mood: -0.05,
    },
  ],
  arms: [
    { name: 'Pour nos troupes', desc: 'Construit et abrite les véhicules de la ville.' },
    {
      name: 'Pour la vente',
      desc: 'Transforme acier et électronique en armes. L’argent rentre, les pacifistes sortent.',
      cost: 1.2,
      mood: -0.05,
    },
  ],
  refinery: [
    { name: 'Raffinage normal', desc: 'La torche brûle nuit et jour.' },
    {
      name: 'Dépollution renforcée',
      desc: 'Trois fois moins de fumée, un peu moins de rendement.',
      effect: 0.9,
      pollution: 0.35,
      cost: 1.35,
    },
  ],
  steelworks: [
    { name: 'Hauts-fourneaux', desc: 'La méthode de toujours.' },
    { name: 'Fours électriques', desc: 'Bien moins de fumée, coûte plus.', pollution: 0.4, cost: 1.5 },
  ],
  rig: [
    { name: 'Exploitation prudente', desc: 'Contrôles chaque semaine.' },
    { name: 'Débit maximal', desc: '35 % en plus. Une marée noire n’arrive qu’aux autres.', effect: 1.35, mood: -0.03 },
  ],
  dump: [
    { name: 'Collecte simple', desc: 'On ramasse et on stocke.' },
    { name: 'Incinérateur', desc: 'Traite 50 % de plus, fume beaucoup.', effect: 1.5, pollution: 2.5 },
    {
      name: 'Tri à la source',
      desc: 'Moins de volume, un peu de matière récupérée.',
      effect: 0.85,
      cost: 1.2,
      pollution: 0.4,
      mood: 0.04,
    },
  ],
  port: [
    { name: 'Pêche et fret', desc: 'Moitié poissons, moitié conteneurs.' },
    { name: 'Tout pour le fret', desc: 'Rapporte plus, nourrit moins.', income: 10, effect: 0.4 },
    { name: 'Port de pêche', desc: 'Deux fois plus de poisson.', income: -12, effect: 2 },
  ],
  airport: [
    { name: 'Lignes régulières', desc: 'Affaires et famille.' },
    { name: 'Vols à bas coût', desc: 'Foule de touristes, bruit permanent.', income: 14, pollution: 1.5, mood: -0.06 },
  ],
  park: [
    { name: 'Pelouses tondues', desc: 'Pique-niques et ballons.' },
    { name: 'Jardin sauvage', desc: 'On laisse pousser : moins cher, la faune revient.', cost: 0.4, effect: 0.9 },
  ],
  reserve: [
    { name: 'Protection stricte', desc: 'La faune d’abord.' },
    { name: 'Écotourisme', desc: 'Des visiteurs, des bêtes plus farouches.', income: 24, effect: 0.7 },
  ],
};
/** Buildings whose options can be set by the mayor. */
export const isTunable = (type: BType) =>
  type !== 'res' && type !== 'com' && type !== 'off' && type !== 'ind' && type !== 'cabin';
