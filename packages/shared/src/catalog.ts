/** Game catalogue: buildings, policies, promises, etc. Single source shared by client and server. */
import { type MarvelId, marvelDefs } from './marvels.ts';

export type BType =
  | MarvelId
  | 'res'
  | 'com'
  | 'off'
  | 'ind'
  | 'hall'
  | 'coal'
  | 'wind'
  | 'solar'
  | 'water'
  | 'police'
  | 'fire'
  | 'clinic'
  | 'school'
  | 'univ'
  | 'park'
  | 'garden'
  | 'square'
  | 'plaza'
  | 'esplanade'
  | 'stadium'
  | 'culture'
  | 'temple'
  | 'prison'
  | 'bus'
  | 'mine'
  | 'port'
  | 'airport'
  | 'fusion'
  | 'barracks'
  | 'airbase'
  | 'navy'
  | 'sam'
  | 'bunker'
  | 'arms'
  | 'nest'
  | 'turret'
  | 'pulse'
  | 'radar'
  | 'silo'
  | 'spaceport'
  | 'farm'
  | 'vfarm'
  | 'lumber'
  | 'well'
  | 'rig'
  | 'steelworks'
  | 'refinery'
  | 'chipworks'
  | 'carworks'
  | 'exchange'
  | 'quarry'
  | 'depot'
  | 'market'
  | 'dump'
  | 'recycler'
  | 'hospital'
  | 'courthouse'
  | 'rescue'
  | 'reserve'
  | 'cabin'
  | 'gasworks'
  | 'biogas'
  | 'gasplant'
  | 'hydro'
  | 'mill'
  | 'sewer'
  | 'station'
  | 'intl'
  | 'fountain'
  | 'statue'
  | 'wheel'
  | 'arch'
  | 'glasshouse'
  | 'observatory'
  | 'proto'
  | 'lighthouse'
  | 'memorial'
  | 'library'
  | 'nursery'
  | 'pool'
  | 'cinema'
  | 'bowling'
  | 'arcade'
  | 'gym'
  | 'range'
  | 'pitch'
  | 'mall'
  | 'museum'
  | 'sports'
  | 'zoo'
  | 'fair'
  | 'ski'
  | 'lookout'
  | 'trail'
  | 'riviera'
  | 'cemetery'
  | 'carpark'
  | 'garage';
export type ServiceKey = 'police' | 'fire' | 'health' | 'edu' | 'study' | 'leisure' | 'green' | 'faith' | 'transit';

export interface BDef {
  name: string;
  /** A 'wonder' is earned by an ambition, a 'marvel' is bought and stands once on the map (see marvels.ts). */
  cat: 'zone' | 'energy' | 'services' | 'leisure' | 'order' | 'economy' | 'defense' | 'wonder' | 'marvel';
  /** Side of the plot, in cells. One already built keeps the plot it was given (Building.n). */
  size: number;
  cost: number;
  upkeep: number;
  jobs: number[];
  cap: number[];
  edu: number;
  power: number;
  water: number;
  /** Same convention as power, on the gas network. */
  gas: number;
  pollution: number;
  service?: ServiceKey;
  radius?: number;
  desc: string;
  /** Must be on the waterside. */ shore?: boolean /** Minimum altitude. */;
  minH?: number /** Required technology. */;
  tech?: string;
}
const b = (
  name: string,
  cat: BDef['cat'],
  size: number,
  cost: number,
  upkeep: number,
  jobs: number[],
  o: Partial<BDef> = {},
): BDef => ({
  name,
  cat,
  size,
  cost,
  upkeep,
  jobs,
  cap: [0],
  edu: 0,
  power: -2,
  water: -2,
  gas: 0,
  pollution: 0,
  desc: '',
  ...o,
});

/** power / water: positive = production, negative = consumption. jobs/cap indexed by level (1..3). */
export const BUILDINGS: Record<BType, BDef> = {
  res: b('Logement', 'zone', 1, 0, 0, [0, 0, 0], {
    cap: [5, 12, 26],
    power: -1,
    water: -1,
    desc: 'Maison, immeuble puis tour selon la demande.',
  }),
  com: b('Commerce', 'zone', 1, 0, 0, [3, 7, 15], { desc: 'Boutiques, cafés et bureaux ouverts par des habitants.' }),
  off: b('Bureaux', 'zone', 1, 0, 0, [6, 14, 30], {
    edu: 1,
    power: -3,
    desc: 'Banques, études, agences et studios : des emplois calmes et bien payés, pour qui a fait des études.',
  }),
  ind: b('Industrie', 'zone', 1, 0, 0, [6, 11, 18], {
    power: -4,
    water: -3,
    pollution: 5,
    desc: 'Ateliers et usines : beaucoup d’emplois, de la pollution.',
  }),
  hall: b('Mairie', 'order', 2, 0, 60, [6], { edu: 1, desc: 'Siège du pouvoir. Lieu des manifestations.' }),
  coal: b('Centrale thermique', 'energy', 4, 9000, 90, [10], {
    power: 420,
    pollution: 22,
    desc: '420 kW, très polluante. Brûle du charbon chaque jour : le vôtre, ou celui du marché.',
  }),
  wind: b('Éolienne', 'energy', 1, 3200, 25, [1], {
    power: 70,
    water: 0,
    edu: 1,
    desc: '70 kW propres. Production variable selon le vent.',
  }),
  solar: b('Parc solaire', 'energy', 4, 11000, 55, [3], {
    power: 190,
    water: 0,
    edu: 1,
    desc: '190 kW propres en plein jour, moins en hiver. Rien la nuit, sauf avec le stockage géant.',
  }),
  water: b('Station de pompage', 'energy', 1, 3500, 50, [3], {
    water: 330,
    power: -6,
    desc: 'Alimente environ 300 habitants.',
  }),
  police: b('Commissariat', 'order', 1, 5000, 210, [9], {
    service: 'police',
    radius: 20,
    edu: 1,
    desc: 'Fait reculer la criminalité et disperse les rixes.',
  }),
  fire: b('Caserne', 'order', 1, 4500, 150, [7], {
    service: 'fire',
    radius: 21,
    desc: 'Éteint les incendies avant qu’ils se propagent.',
  }),
  prison: b('Prison', 'order', 3, 13000, 300, [12], {
    cap: [40],
    desc: '40 places. Sans prison, les détenus sont relâchés.',
  }),
  clinic: b('Centre de soins', 'services', 1, 6000, 230, [10], {
    service: 'health',
    radius: 21,
    edu: 2,
    desc: 'Soigne, vaccine et allonge la vie.',
  }),
  school: b('Groupe scolaire', 'services', 2, 7000, 220, [11], {
    service: 'edu',
    radius: 22,
    cap: [90],
    edu: 2,
    desc: '90 élèves. Applique le programme scolaire choisi.',
  }),
  univ: b('Université', 'services', 3, 18000, 420, [16], {
    service: 'study',
    radius: 42,
    cap: [120],
    edu: 2,
    desc: 'Forme les cadres, ingénieurs et médecins.',
  }),
  bus: b('Dépôt de bus', 'services', 2, 5500, 190, [8], {
    service: 'transit',
    radius: 26,
    desc: 'Transport public : moins de voitures, moins de bouchons.',
  }),
  carpark: b('Parking', 'services', 2, 1500, 25, [0], {
    power: -1,
    water: 0,
    desc: '32 places en plein air. Qui trouve à se garer ne tourne plus dans le quartier.',
  }),
  garage: b('Parking à étages', 'services', 2, 7500, 110, [2], {
    power: -4,
    water: 0,
    desc: '140 places sur cinq niveaux, pour les centres où l’on tourne en rond.',
  }),
  park: b('Parc', 'leisure', 1, 900, 14, [0], {
    service: 'green',
    radius: 9,
    power: 0,
    water: -1,
    pollution: -4,
    desc: 'Verdure, promenades et rencontres. On y vient à pied : pas besoin de route contre le terrain.',
  }),
  garden: b('Jardin public', 'leisure', 2, 2600, 30, [1], {
    service: 'green',
    radius: 14,
    power: 0,
    water: -2,
    pollution: -9,
    desc: 'Quatre fois la place d’un parc : allées, massifs et vieux arbres, à composer soi-même.',
  }),
  square: b('Placette', 'leisure', 1, 1100, 9, [0], {
    service: 'leisure',
    radius: 7,
    power: 0,
    water: 0,
    desc: 'Un coin dégagé entre deux façades : une fontaine, une statue, un arbre, des bancs. À composer soi-même.',
  }),
  plaza: b('Place', 'leisure', 2, 3600, 26, [0], {
    service: 'leisure',
    radius: 13,
    power: -1,
    water: -1,
    desc: 'Le cœur d’un quartier, devant une église, une école ou des boutiques. Sol, plantes et monument au choix.',
  }),
  esplanade: b('Grande place', 'leisure', 3, 8200, 58, [1], {
    service: 'leisure',
    radius: 20,
    power: -2,
    water: -2,
    desc: 'La place où toute la ville se retrouve, devant sa mairie. Sol, plantes et monument au choix.',
  }),
  stadium: b('Stade', 'leisure', 8, 12000, 190, [24], {
    service: 'leisure',
    radius: 26,
    desc: 'Sport, concerts et fierté locale. Une petite ville à lui seul.',
  }),
  culture: b('Centre culturel', 'leisure', 1, 5200, 120, [6], {
    service: 'leisure',
    radius: 18,
    edu: 1,
    desc: 'Théâtre, musique et bibliothèque.',
  }),
  temple: b('Lieu de culte', 'leisure', 1, 3000, 30, [2], {
    service: 'faith',
    radius: 20,
    desc: 'Le courant qui en manque le plus s’y installe et le bâtit à sa façon : flèche, coupoles, toits en pagode…',
  }),
  fusion: b('Réacteur à fusion', 'energy', 4, 42000, 520, [14], {
    power: 1400,
    edu: 3,
    tech: 'fusion',
    desc: '1 400 kW sans fumée. L’aboutissement d’une longue recherche.',
  }),
  mine: b('Mine à ciel ouvert', 'economy', 5, 8000, 60, [16], {
    power: -8,
    pollution: 9,
    minH: 7,
    desc: 'Sur un gisement connu, elle en tire le minerai. Ailleurs, seule une colline donne un peu de fer.',
  }),
  port: b('Port', 'economy', 8, 26000, 170, [22], {
    power: -9,
    pollution: 2,
    shore: true,
    desc: 'Un quai de 110 mètres en eau profonde : cargos sous les portiques, ferries, bateaux de pêche. Se bâtit sur le rivage, en partie gagné sur l’eau.',
  }),
  airport: b('Aéroport régional', 'economy', 12, 32000, 260, [16], {
    power: -9,
    pollution: 5,
    edu: 1,
    desc: 'Piste, huit places et une flotte de quatre avions au plus : chacun ouvre une ligne. Rapporte selon la taille et le moral de la ville.',
  }),
  barracks: b('Base militaire', 'defense', 3, 9000, 160, [14], {
    desc: 'Forme et abrite dix unités à pied : fantassins, lance-missiles, génie.',
  }),
  airbase: b('Base aérienne', 'defense', 5, 16000, 240, [12], { edu: 1, power: -6, desc: 'Abrite 5 escadrilles.' }),
  navy: b('Base navale', 'defense', 6, 19000, 240, [14], {
    shore: true,
    desc: 'Un quai et une cale sèche. Abrite 5 navires ou sous-marins. Se bâtit sur le rivage, en partie gagné sur l’eau.',
  }),
  sam: b('Défense aérienne', 'defense', 1, 7000, 110, [5], {
    radius: 13,
    power: -5,
    water: -1,
    edu: 1,
    desc: 'Abat avions et missiles dans un rayon de 13 cases.',
  }),
  bunker: b('Abri souterrain', 'defense', 1, 3800, 30, [1], {
    cap: [160],
    radius: 14,
    water: -1,
    desc: 'Protège 160 habitants des bombardements.',
  }),
  arms: b('Usine d’armement', 'defense', 3, 11000, 190, [16], {
    power: -8,
    pollution: 2,
    desc: 'Construit et abrite huit véhicules. Peut aussi fabriquer des armes à vendre, avec acier et électronique.',
  }),
  nest: b('Nid de mitrailleuses', 'defense', 1, 1800, 20, [2], {
    power: -1,
    water: 0,
    radius: 4,
    desc: 'Arrête l’infanterie à 4 cases. Peu de chose contre un char.',
  }),
  turret: b('Tourelle antichar', 'defense', 1, 3600, 38, [2], {
    power: -3,
    water: 0,
    radius: 5,
    desc: 'Perce les blindés à 5 cases. S’éteint avec le courant.',
  }),
  pulse: b('Tour à impulsion', 'defense', 1, 9000, 90, [3], {
    power: -18,
    water: 0,
    radius: 6,
    tech: 'shield',
    edu: 1,
    desc: 'Une décharge qui foudroie tout ce qui approche à 6 cases. Dévore l’électricité.',
  }),
  radar: b('Centre de commandement', 'defense', 2, 8500, 130, [8], {
    power: -8,
    edu: 1,
    radius: 30,
    desc: 'Voit venir l’ennemi : les défenses portent un quart plus loin et l’alerte est donnée un jour plus tôt.',
  }),
  silo: b('Silo atomique', 'defense', 3, 30000, 340, [10], {
    power: -14,
    edu: 2,
    tech: 'atom',
    desc: 'Fabrique et garde deux ogives. Les voisins hésitent à vous attaquer, et vous évitent.',
  }),
  spaceport: b('Centre spatial', 'economy', 12, 58000, 420, [26], {
    power: -24,
    edu: 3,
    desc: 'Essaie des moteurs, assemble des fusées et les lance. Dix missions, du banc d’essai à l’Arche.',
  }),
  farm: b('Ferme', 'economy', 6, 4200, 30, [10], {
    power: -1,
    water: -5,
    desc: 'Nourrit environ 200 habitants. Récolte selon la saison et la pluie. Attire renards et sangliers.',
  }),
  vfarm: b('Ferme verticale', 'economy', 1, 14000, 160, [9], {
    power: -22,
    water: -4,
    edu: 1,
    tech: 'vertical',
    desc: 'Récolte égale toute l’année, sans terre ni pesticides.',
  }),
  lumber: b('Scierie', 'economy', 3, 3600, 30, [9], {
    power: -3,
    radius: 9,
    desc: 'Abat les arbres adultes dans un rayon de 9 cases. Placez-la près d’une forêt.',
  }),
  quarry: b('Carrière', 'economy', 5, 5200, 40, [12], {
    power: -5,
    pollution: 4,
    minH: 12,
    desc: 'Taille la pierre des chantiers dans un affleurement rocheux, ou au flanc d’une montagne.',
  }),
  well: b('Puits de forage', 'economy', 2, 7500, 70, [6], {
    power: -6,
    pollution: 4,
    desc: 'Pompe le pétrole ou le gaz d’un gisement connu, à terre.',
  }),
  rig: b('Plateforme en mer', 'economy', 3, 24000, 190, [14], {
    power: 0,
    water: 0,
    pollution: 3,
    desc: 'Pompe un gisement sous l’eau. Produit deux fois plus qu’un puits. Se pose entièrement sur l’eau.',
  }),
  steelworks: b('Aciérie', 'economy', 4, 17000, 210, [22], {
    power: -26,
    water: -8,
    pollution: 13,
    desc: 'Change fer et charbon en acier. Ce qui manque à la ville est acheté au marché.',
  }),
  refinery: b('Raffinerie', 'economy', 4, 19000, 220, [16], {
    power: -18,
    water: -8,
    pollution: 12,
    edu: 1,
    desc: 'Change le pétrole en carburant.',
  }),
  chipworks: b('Usine électronique', 'economy', 3, 26000, 260, [20], {
    power: -30,
    water: -12,
    pollution: 2,
    edu: 2,
    desc: 'Change cuivre, cobalt et or en électronique. Propre, exigeante, très demandée.',
  }),
  carworks: b('Usine automobile', 'economy', 5, 32000, 310, [34], {
    power: -28,
    water: -8,
    pollution: 5,
    edu: 1,
    desc: 'Assemble des véhicules avec acier, électronique et marchandises.',
  }),
  exchange: b('Bourse de commerce', 'economy', 2, 13000, 150, [12], {
    power: -4,
    edu: 2,
    desc: 'Trois fois moins de frais sur le marché mondial, et des contrats plus avantageux.',
  }),
  depot: b('Entrepôt', 'economy', 2, 3800, 35, [7], { desc: 'Conserve 900 unités de plus de chaque ressource.' }),
  market: b('Halle du marché', 'economy', 2, 4600, 45, [10], {
    service: 'leisure',
    radius: 14,
    desc: 'La nourriture se gaspille moins, les producteurs vendent mieux.',
  }),
  dump: b('Déchèterie', 'services', 3, 3400, 90, [8], {
    pollution: 3,
    desc: 'Traite les déchets d’environ 450 habitants. Sans elle, la ville se salit.',
  }),
  recycler: b('Centre de recyclage', 'services', 3, 15000, 210, [14], {
    power: -12,
    edu: 1,
    tech: 'sorting',
    desc: 'Traite les déchets de 1 200 habitants et en tire des marchandises.',
  }),
  hospital: b('Hôpital', 'services', 3, 21000, 620, [30], {
    service: 'health',
    radius: 40,
    power: -14,
    water: -10,
    edu: 2,
    desc: 'Chirurgie et urgences : sauve les blessés graves. Porte très loin.',
  }),
  courthouse: b('Tribunal', 'order', 2, 12000, 240, [13], {
    edu: 2,
    desc: 'Juge vite et bien : moins de récidive, mafia affaiblie.',
  }),
  rescue: b('Aérodrome de la sécurité civile', 'order', 5, 21000, 260, [12], {
    power: -5,
    edu: 1,
    desc: 'Piste, bassin et hangars pour quatre bombardiers d’eau, deux à la livraison. Ils écopent sur l’eau et combattent les feux de forêt de toute la région, et les grands incendies de la ville.',
  }),
  reserve: b('Maison de la nature', 'leisure', 2, 4400, 80, [6], {
    service: 'green',
    radius: 14,
    pollution: -4,
    desc: 'Soigne et protège les animaux : les hardes prospèrent autour.',
  }),
  cabin: b('Cabane isolée', 'zone', 1, 0, 0, [0], {
    cap: [2],
    power: 0,
    water: 0,
    desc: 'Quelqu’un a choisi de vivre loin de tout.',
  }),
  gasworks: b('Terminal gazier', 'energy', 2, 5200, 95, [4], {
    gas: 320,
    pollution: 2,
    edu: 1,
    desc: 'Alimente chauffage et usines en gaz. Sans lui, les logements se chauffent à l’électricité. Bien l’entretenir évite les fuites.',
  }),
  biogas: b('Méthaniseur', 'energy', 2, 7400, 80, [5], {
    gas: 130,
    pollution: 1,
    desc: 'Transforme les déchets de 200 habitants en gaz local.',
  }),
  gasplant: b('Centrale à gaz', 'energy', 3, 12500, 190, [9], {
    power: 340,
    gas: -110,
    pollution: 8,
    edu: 1,
    desc: '340 kW, trois fois moins de fumée que le charbon. S’arrête sans gaz.',
  }),
  hydro: b('Centrale au fil de l’eau', 'energy', 3, 16000, 90, [5], {
    power: 260,
    water: 0,
    edu: 1,
    desc: 'Dévie une partie d’une rivière vers trois turbines, et la lui rend plus bas : 230 à 340 kW propres selon le débit. Plus après la pluie, moins en pleine sécheresse. Se bâtit le long d’une rivière.',
  }),
  mill: b('Petite centrale hydraulique', 'energy', 1, 4200, 30, [1], {
    power: 45,
    water: 0,
    edu: 1,
    desc: 'Capte un ruisseau en amont et le fait descendre dans un tuyau : plus la chute est haute et le débit fort, plus elle produit. Au bord d’un torrent ou d’une cascade.',
  }),
  sewer: b('Station d’épuration', 'services', 2, 5600, 85, [5], {
    power: -5,
    water: 0,
    pollution: 1,
    desc: 'Nettoie les eaux usées de 500 habitants : rivière propre, poissons et baignades.',
  }),
  station: b('Gare', 'services', 2, 9500, 170, [14], {
    service: 'transit',
    radius: 24,
    power: -6,
    desc: 'Pose des rails jusqu’à une autre gare ou jusqu’au bord de la carte : des trains circulent, des voyageurs arrivent.',
  }),
  intl: b('Aéroport international', 'economy', 18, 84000, 640, [48], {
    power: -30,
    water: -8,
    pollution: 7,
    edu: 1,
    desc: 'Longue piste, cinq avions de ligne et autant de places pour ceux des autres. Foule de voyageurs, mais bruyant : loin des logements.',
  }),
  // Monuments: one of each per city, unlocked by the ambitions of its mayor (see story.ts).
  fountain: b('Grande fontaine', 'wonder', 1, 2500, 12, [0], {
    service: 'leisure',
    radius: 12,
    power: -1,
    water: -3,
    desc: 'Le rendez-vous de toute la ville. Les enfants y jettent des pièces, les chiens aussi.',
  }),
  statue: b('Statue de la fondation', 'wonder', 1, 4000, 8, [0], {
    service: 'leisure',
    radius: 12,
    power: 0,
    water: 0,
    desc: 'Un cheval, une épée, un regard au loin. Toute ressemblance avec le maire est fortuite.',
  }),
  wheel: b('Grande roue', 'wonder', 2, 14000, 90, [0], {
    service: 'leisure',
    radius: 30,
    power: -8,
    water: 0,
    desc: 'La ville vue d’en haut, pour le prix d’une glace. Elle tourne, et s’illumine la nuit.',
  }),
  arch: b('Arc de la ville', 'wonder', 2, 20000, 40, [0], {
    service: 'leisure',
    radius: 26,
    power: -1,
    water: 0,
    desc: 'Une porte monumentale qui ne mène nulle part, et que tout le monde franchit.',
  }),
  glasshouse: b('Grande serre', 'wonder', 3, 12000, 60, [0], {
    service: 'green',
    radius: 24,
    pollution: -10,
    power: -4,
    water: -4,
    desc: 'Une jungle sous verre au milieu de la ville. Il y fait bon, même en janvier.',
  }),
  observatory: b('Observatoire', 'wonder', 1, 9000, 45, [0], {
    service: 'edu',
    radius: 26,
    power: -2,
    water: 0,
    desc: 'Une coupole tournée vers les étoiles. Les nuits claires, on y fait la queue. À bâtir à l’écart des lumières de la ville.',
  }),
  lighthouse: b('Phare', 'wonder', 1, 7000, 25, [0], {
    service: 'leisure',
    radius: 18,
    power: -3,
    water: 0,
    desc: 'Guide les bateaux et rassure les terriens : son faisceau balaie la ville toute la nuit. Se dresse au bord de la mer.',
  }),
  // One for each far discovery, see proto.ts.
  proto: b('Prototype', 'wonder', 1, 6500, 20, [0], {
    service: 'leisure',
    radius: 14,
    power: -2,
    water: 0,
    desc: 'La dernière découverte de la ville, exposée en pleine rue. Une par découverte « Au-delà », et jamais deux pareilles.',
  }),
  memorial: b('Mémorial Vauclair', 'wonder', 1, 3000, 5, [0], {
    service: 'faith',
    radius: 24,
    power: 0,
    water: 0,
    desc: 'Quatre cents noms sur une pierre sombre, et toujours des fleurs fraîches.',
  }),
  library: b('Médiathèque', 'services', 1, 3600, 80, [5], {
    service: 'edu',
    radius: 13,
    edu: 1,
    desc: 'Lecture, écrans et salles d’étude. Qui la fréquente apprend plus vite.',
  }),
  nursery: b('Crèche', 'services', 1, 3200, 95, [6], {
    radius: 14,
    edu: 1,
    desc: 'Les couples qui habitent à moins de 14 cases osent davantage avoir un enfant.',
  }),
  pool: b('Piscine', 'leisure', 2, 6500, 130, [6], {
    service: 'leisure',
    radius: 18,
    power: -5,
    water: -9,
    desc: 'Bassin couvert et bassin de plein air. On en sort en meilleure santé, et rafraîchi l’été.',
  }),
  cinema: b('Cinéma', 'leisure', 2, 7800, 110, [6], {
    service: 'leisure',
    radius: 22,
    power: -8,
    desc: 'Quatre séances par jour, une file sous les néons et un film nouveau chaque semaine. Plein les soirs de pluie.',
  }),
  bowling: b('Bowling', 'leisure', 2, 6900, 95, [5], {
    service: 'leisure',
    radius: 18,
    power: -6,
    desc: 'Six pistes sous une verrière. On y vient en bande, le soir et le week-end.',
  }),
  arcade: b('Laser et salle de jeux', 'leisure', 2, 6200, 95, [5], {
    service: 'leisure',
    radius: 18,
    power: -9,
    desc: 'Bornes d’arcade d’un côté, labyrinthe de laser game de l’autre. Les adolescents y vivraient.',
  }),
  gym: b('Gymnase', 'leisure', 2, 4800, 65, [3], {
    service: 'leisure',
    radius: 17,
    power: -4,
    desc: 'Terrain couvert, tapis de course et mur d’escalade. Ouvert tôt : on y passe avant le travail.',
  }),
  range: b('Stand de tir', 'leisure', 2, 4200, 60, [3], {
    service: 'leisure',
    radius: 14,
    power: -2,
    desc: 'Six postes, une butte de terre et des règles strictes. Bruyant : loin des chambres.',
  }),
  pitch: b('Terrain de football', 'leisure', 3, 3400, 40, [2], {
    service: 'leisure',
    radius: 16,
    power: -2,
    desc: 'Le club du quartier : on y joue le soir sous les projecteurs, on y crie le dimanche.',
  }),
  mall: b('Centre commercial', 'leisure', 4, 24000, 290, [20], {
    service: 'leisure',
    radius: 30,
    power: -16,
    water: -6,
    desc: 'Deux allées de boutiques sous une verrière, une fontaine et un grand parking. Noir de monde le samedi.',
  }),
  museum: b('Musée', 'leisure', 2, 9500, 140, [8], {
    service: 'leisure',
    radius: 24,
    edu: 2,
    desc: 'Raconte la ville et ses vieilles histoires. Attire les visiteurs de toute la région.',
  }),
  sports: b('Terrains de sport', 'leisure', 2, 2600, 35, [2], {
    service: 'leisure',
    radius: 14,
    power: -1,
    desc: 'Tennis, basket et piste. Modeste, mais toujours plein.',
  }),
  zoo: b('Parc animalier', 'leisure', 4, 15000, 230, [14], {
    service: 'leisure',
    radius: 28,
    pollution: -4,
    edu: 1,
    desc: 'Éléphants, girafes et zèbres en enclos. Les enfants en rêvent, les visiteurs paient.',
  }),
  fair: b('Parc d’attractions', 'leisure', 4, 19000, 260, [18], {
    service: 'leisure',
    radius: 34,
    power: -14,
    desc: 'Montagnes russes, manège et tour de chute. Recettes les beaux jours, vacarme pour les voisins.',
  }),
  ski: b('Station de ski', 'leisure', 3, 16000, 240, [16], {
    service: 'leisure',
    radius: 26,
    power: -12,
    desc: 'Téléphérique, pistes et chalet d’altitude. À bâtir au pied d’un sommet. Skieurs l’hiver, randonneurs l’été.',
  }),
  lookout: b('Belvédère des chutes', 'leisure', 2, 6500, 75, [6], {
    service: 'leisure',
    radius: 16,
    power: -3,
    desc: 'Terrasse panoramique, longues-vues et salon de thé face à la chute. À bâtir tout près d’une chute ou d’une cascade.',
  }),
  trail: b('Départ de sentier', 'leisure', 1, 1200, 14, [1], {
    service: 'leisure',
    radius: 9,
    power: 0,
    desc: 'Un panneau, un abri, et un chemin balisé en boucle vers la chute, le sommet, le lac ou la forêt des environs.',
  }),
  riviera: b('Station balnéaire', 'leisure', 3, 14000, 210, [14], {
    service: 'leisure',
    radius: 24,
    power: -9,
    water: -8,
    shore: true,
    desc: 'Grand hôtel, promenade et jetée au bord de l’eau. Vit d’une plage propre et des étés chauds.',
  }),
  cemetery: b('Cimetière', 'services', 2, 1800, 20, [1], {
    service: 'faith',
    radius: 16,
    power: 0,
    water: 0,
    desc: 'Un endroit où se souvenir. Le deuil des familles y est moins lourd.',
  }),
  ...marvelDefs(),
};
export const BTYPES = Object.keys(BUILDINGS) as BType[];
export const BUILDABLE = BTYPES.filter((t) => !['res', 'com', 'off', 'ind', 'hall', 'cabin'].includes(t));
export const RES_NAMES = ['Maison', 'Immeuble', 'Tour d’habitation'];
export const COM_NAMES = ['Boutique', 'Galerie marchande', 'Immeuble de bureaux'];
export const IND_NAMES = ['Atelier', 'Usine', 'Complexe industriel'];

export const COST = {
  wall: 90,
  minefield: 60,
  street: 25,
  avenue: 60,
  bridge: 260,
  // Tracks and motorways: price left to the city, the region pays the other half. Per carriageway, one cell wide.
  highway: 45,
  viaduct: 130,
  tunnel: 210,
  rail: 19,
  railBridge: 105,
  zone: 8,
  bulldoze: 6,
  terra: 28,
  annex: 14,
  tree: 6,
};
/** Roads by level: none, street, avenue, motorway. */
export const ROAD_NAMES = ['', 'Rue', 'Avenue', 'Autoroute'];
export const ROAD_UPKEEP = [0, 0.35, 0.9, 1.7];
export const RAIL_UPKEEP = 0.5;
/** Price of laying the surface of one cell again when it is ruined, by road level. */
export const MEND = [0, 38, 90, 120];
/** State of a street, by `stageOf`. */
export const STAGES = ['Chaussée en bon état', 'Chaussée usée', 'Chaussée fissurée', 'Nids-de-poule'];
/** Care taken of the streets. `from`: wear at which the road crew comes by itself, 0 for never. */
export const ROADWORKS = [
  { name: 'Sur demande', desc: 'Rien n’est réparé sans votre ordre. Gratuit, jusqu’aux nids-de-poule.', from: 0 },
  { name: 'Entretien courant', desc: 'L’équipe voirie refait les chaussées fissurées.', from: 60 },
  {
    name: 'Entretien soigné',
    desc: 'Les rues sont refaites avant de se fissurer : plus cher, toujours lisses.',
    from: 34,
  },
] as const;
export type Roadworks = 0 | 1 | 2;
/** Vehicles a cell absorbs before it jams, and time needed to cross it (a street is 1). */
/**
 * Places under the building, reached by a ramp from the street, where more people come than its ground could ever hold:
 * about one for three visitors at the busiest hour. For a plot of the usual size.
 */
export const BURIED: Partial<Record<BType, number>> = {
  ...{ stadium: 160, mall: 120, hospital: 60, univ: 60, station: 80, airport: 80, intl: 300, fair: 120, zoo: 80 },
  ...{ cinema: 40, bowling: 24, arcade: 16, gym: 16, pool: 30, museum: 40, market: 40, sports: 20, hall: 20 },
  ...{ courthouse: 20, school: 12, exchange: 30, opera: 140, louvre: 120, marina: 160, eiffel: 80, atomium: 60 },
  ...{ empire: 120, chrysler: 120, burj: 180, petronas: 180, shard: 120, shanghai: 160, flatiron: 30 },
  ...{ cntower: 60, colosseum: 60, bosco: 60 },
};
/** Places marked on the ground of each facility, and of a plot of `n` cells a side: see lots.test.ts, which counts them. */
export const MARKED: Partial<Record<BType, number>> = {
  ...{ stadium: 32, fusion: 4, mine: 6, port: 22, airport: 38, navy: 9, spaceport: 50, refinery: 6, chipworks: 3 },
  ...{ hospital: 4, rescue: 17, gasplant: 5, intl: 248, pitch: 3, mall: 30, ski: 9, lookout: 4, riviera: 6 },
};
export const MARKED_ZONE: Partial<Record<BType, readonly number[]>> = {
  res: [0, 0, 8, 14, 19, 19, 30, 30, 42],
  com: [0, 0, 5, 5, 18, 18, 87, 87, 202],
  off: [0, 0, 5, 5, 18, 18, 87, 87, 202],
  ind: [0, 0, 4, 6, 8, 8, 13, 13, 17],
};
/** Places in each kind of car park. */
export const CAR_PARKS: Partial<Record<BType, number>> = { carpark: 20, garage: 140 };
export const isCarPark = (t: BType) => t in CAR_PARKS;
export const ROAD_CAPACITY = [1, 36, 90, 240];
export const ROAD_TIME = [1, 1, 0.75, 0.5];
export const HIGHWAY = 3;
export const ZONES = ['', 'res', 'com', 'ind', 'off'] as const;

/** Opinion axes, from -100 to 100. */
export const AXES = ['eco', 'security', 'social', 'tradition', 'liberty'] as const;
export type Axis = (typeof AXES)[number];
export const AXIS_LABEL: Record<Axis, [string, string]> = {
  eco: ['Productiviste', 'Écologiste'],
  security: ['Permissif', 'Sécuritaire'],
  social: ['Individualiste', 'Solidaire'],
  tradition: ['Progressiste', 'Traditionnel'],
  liberty: ['Interventionniste', 'Libéral'],
};
export type Vec = Partial<Record<Axis, number>>;

export interface PolicyDef {
  name: string;
  desc: string;
  perCap: number;
  vec: Vec;
}
/** perCap: daily cost per citizen (negative = revenue). */
export const POLICIES: Record<string, PolicyDef> = {
  recycling: {
    name: 'Tri et recyclage',
    desc: 'Réduit la pollution de 20 %.',
    perCap: 0.5,
    vec: { eco: 60, liberty: -10 },
  },
  lowEmission: {
    name: 'Zone à faibles émissions',
    desc: 'Moins de voitures, l’air est plus sain.',
    perCap: 0.2,
    vec: { eco: 70, liberty: -45 },
  },
  freeBus: {
    name: 'Bus gratuits',
    desc: 'Deux fois plus de voyageurs dans les bus.',
    perCap: 1,
    vec: { eco: 35, social: 50 },
  },
  bikeShare: {
    name: 'Vélos en libre-service',
    desc: 'Huit vélos à la mairie, aux parcs, aux écoles et à la gare : moins de voitures sur les petits trajets.',
    perCap: 0.35,
    vec: { eco: 45, social: 15 },
  },
  cctv: {
    name: 'Vidéosurveillance',
    desc: 'Criminalité en baisse, libertés aussi.',
    perCap: 0.7,
    vec: { security: 65, liberty: -30 },
  },
  curfew: {
    name: 'Couvre-feu nocturne',
    desc: 'Moins de rixes la nuit, commerces et moral en souffrent.',
    perCap: 0.2,
    vec: { security: 80, liberty: -75 },
  },
  antimafia: {
    name: 'Cellule anti-mafia',
    desc: 'Affaiblit la mafia chaque jour. Elle le sait.',
    perCap: 1,
    vec: { security: 45, social: 10 },
  },
  housingAid: {
    name: 'Aide au logement',
    desc: 'Attire et retient les ménages modestes.',
    perCap: 1.2,
    vec: { social: 75, liberty: -25 },
  },
  freeZone: {
    name: 'Zone franche',
    desc: 'Les entreprises s’implantent plus vite, taxes réduites.',
    perCap: 0.6,
    vec: { liberty: 70, social: -40 },
  },
  mediators: {
    name: 'Médiateurs de quartier',
    desc: 'Détourne les jeunes des gangs.',
    perCap: 0.7,
    vec: { social: 60, security: -10 },
  },
  traditions: {
    name: 'Fêtes et traditions',
    desc: 'Moral et tourisme en hausse.',
    perCap: 0.5,
    vec: { tradition: 60 },
  },
  equality: {
    name: 'Charte d’égalité',
    desc: 'Vie sociale plus ouverte, tradition bousculée.',
    perCap: 0.1,
    vec: { tradition: -60, social: 25 },
  },
  transparency: {
    name: 'Transparence totale',
    desc: 'La corruption devient très risquée.',
    perCap: 0.2,
    vec: { social: 20, liberty: 20 },
  },
  roundabouts: {
    name: 'Ronds-points',
    desc: 'Les carrefours où cela tient deviennent des ronds-points : plus de feux, moitié moins d’accidents, moins de bouchons.',
    perCap: 0.45,
    vec: { liberty: 15, tradition: -15 },
  },
  snowplows: {
    name: 'Déneigement des rues',
    desc: 'Des chasse-neige sortent dès les premiers flocons : trois fois moins d’accidents.',
    perCap: 0.4,
    vec: { social: 15, security: 10 },
  },
  hunting: {
    name: 'Chasse autorisée',
    desc: 'En automne et en hiver, avec un quota. Moins de sangliers dans les champs et sur les routes, des hardes plus méfiantes, quelques accidents.',
    perCap: 0,
    vec: { tradition: 35, eco: -50 },
  },
  firebans: {
    name: 'Feux interdits en été',
    desc: 'Deux fois moins de départs de feu en forêt.',
    perCap: 0.1,
    vec: { eco: 30, liberty: -15 },
  },
  rentCap: {
    name: 'Encadrement des loyers',
    desc: 'Les loyers restent abordables, mais les promoteurs bâtissent moins.',
    perCap: 0.1,
    vec: { social: 45, liberty: -30 },
  },
  socialHousing: {
    name: 'Logements sociaux',
    desc: 'Quatre logements neufs sur dix ont un loyer plafonné.',
    perCap: 0.9,
    vec: { social: 55, tradition: -10 },
  },
  minWage: {
    name: 'Salaire minimum municipal',
    desc: 'Personne ne gagne moins de 95 € par jour. Les petits commerces souffrent.',
    perCap: 0,
    vec: { social: 50, liberty: -20 },
  },
  wealthTax: {
    name: 'Impôt sur la fortune',
    desc: 'Réduit les écarts et remplit les caisses. Certains riches s’en vont.',
    perCap: 0,
    vec: { social: 45, liberty: -35 },
  },
  freePress: {
    name: 'Presse libre et protégée',
    desc: 'Les journalistes enquêtent, y compris sur vous. La confiance grandit, la dissidence s’éteint.',
    perCap: 0.2,
    vec: { liberty: 65, security: -20 },
  },
  referendum: {
    name: 'Référendums citoyens',
    desc: 'Les habitants tranchent les grandes questions. Le conseil est plus facile à convaincre.',
    perCap: 0.2,
    vec: { liberty: 50, social: 30, tradition: -10 },
  },
  asylum: {
    name: 'Ville ouverte',
    desc: 'Accueil et papiers pour tous ceux qui arrivent : plus d’habitants, plus vite.',
    perCap: 0.5,
    vec: { social: 45, liberty: 35, tradition: -50 },
  },
  press: {
    name: 'Contrôle de la presse',
    desc: 'La gazette relit ses titres à la mairie. Les scandales s’étouffent, la colère se cache.',
    perCap: 0.3,
    vec: { security: 40, liberty: -85 },
  },
  closed: {
    name: 'Frontières fermées',
    desc: 'On n’entre et on ne sort qu’avec un visa. Les départs cessent, les arrivées aussi.',
    perCap: 0.4,
    vec: { security: 45, liberty: -60, tradition: 35 },
  },
  conscription: {
    name: 'Service militaire',
    desc: 'Chaque jeune passe par la caserne : unités un tiers moins chères, milices doublées.',
    perCap: 0.4,
    vec: { security: 60, tradition: 40, liberty: -50 },
  },
  cult: {
    name: 'Culte du maire',
    desc: 'Portraits, fanfares et statues. La confiance monte, le ridicule aussi.',
    perCap: 0.7,
    vec: { tradition: 40, liberty: -70, security: 20 },
  },
  martial: {
    name: 'Loi martiale',
    desc: 'L’armée tient la rue : ni manifestation, ni grève, ni élection tant qu’elle dure.',
    perCap: 0.9,
    vec: { security: 75, liberty: -100, social: -30 },
  },
  oneParty: {
    name: 'Parti unique',
    desc: 'Le conseil approuve, l’élection confirme. Il ne reste que la rue pour dire non.',
    perCap: 0.2,
    vec: { liberty: -100, security: 45, social: -20 },
  },
  altTraffic: {
    name: 'Circulation alternée',
    desc: 'Un jour sur deux sans voiture quand l’air devient mauvais. Efficace, et très commenté.',
    perCap: 0.1,
    vec: { eco: 45, liberty: -40 },
  },
  boilers: {
    name: 'Prime au chauffage propre',
    desc: 'Le chauffage et les cheminées polluent deux fois moins l’hiver.',
    perCap: 0.6,
    vec: { eco: 35, social: 20 },
  },
  quietNights: {
    name: 'Nuits tranquilles',
    desc: 'Pas de vols ni de trains de marchandises la nuit : un tiers de bruit en moins, moins de recettes.',
    perCap: 0.1,
    vec: { social: 20, liberty: -15 },
  },
  injection: {
    name: 'Aide au sevrage',
    desc: 'Les toxicomanes décrochent plus vite, les dealers perdent des clients.',
    perCap: 0.5,
    vec: { social: 45, tradition: -30 },
  },
};

export interface SchoolDef {
  name: string;
  desc: string;
  cost: number;
  vec: Vec;
}
export const SCHOOLS: Record<string, SchoolDef> = {
  balanced: { name: 'Équilibré', desc: 'Aucune spécialité, aucun mécontent.', cost: 1, vec: {} },
  science: {
    name: 'Sciences et numérique',
    desc: 'Plus d’étudiants à l’université.',
    cost: 1.35,
    vec: { liberty: 15, tradition: -20 },
  },
  trades: {
    name: 'Métiers et apprentissage',
    desc: 'Les jeunes trouvent un emploi plus vite.',
    cost: 1.1,
    vec: { eco: -10, tradition: 10 },
  },
  civics: {
    name: 'Civisme et vivre-ensemble',
    desc: 'Moins d’agressivité, moins de gangs.',
    cost: 1.1,
    vec: { social: 30 },
  },
  arts: {
    name: 'Arts et sport',
    desc: 'Des habitants plus heureux et créatifs.',
    cost: 1.25,
    vec: { tradition: -10, social: 10 },
  },
  discipline: {
    name: 'Discipline et tradition',
    desc: 'Respect de l’ordre, moins de fantaisie.',
    cost: 0.95,
    vec: { tradition: 45, security: 25 },
  },
};

export interface PromiseDef {
  name: string;
  desc: string;
  vec: Vec;
}
export const PROMISES: Record<string, PromiseDef> = {
  lowTaxes: {
    name: 'Baisser les impôts',
    desc: 'Impôt sur le revenu à 8 % ou moins en fin de mandat.',
    vec: { liberty: 60, social: -20 },
  },
  healthcare: {
    name: 'Des soins pour tous',
    desc: '75 % des habitants couverts par un centre de soins.',
    vec: { social: 45 },
  },
  schooling: { name: 'L’école d’abord', desc: '80 % des enfants scolarisés.', vec: { social: 30 } },
  safety: { name: 'Tolérance zéro', desc: 'Criminalité sous 20.', vec: { security: 70 } },
  transport: {
    name: 'Une ville qui circule',
    desc: '60 % des habitants desservis par le bus.',
    vec: { eco: 25, social: 20 },
  },
  greenCity: { name: 'Ville verte', desc: 'Pollution sous 15 et 50 % des habitants près d’un parc.', vec: { eco: 75 } },
  employment: { name: 'Plein emploi', desc: 'Chômage sous 7 %.', vec: { liberty: 25, eco: -15 } },
  housing: {
    name: 'Un toit pour chacun',
    desc: 'Au moins 6 % de logements libres et aucun sans-abri.',
    vec: { social: 60 },
  },
  culture: {
    name: 'Culture et sport partout',
    desc: '65 % des habitants près d’un lieu de loisirs.',
    vec: { tradition: -10, social: 15 },
  },
  cleanHands: { name: 'Mains propres', desc: 'Mafia sous 15 et aucun scandale.', vec: { security: 25, social: 15 } },
  roots: {
    name: 'Racines et spiritualité',
    desc: '60 % des habitants près d’une maison spirituelle.',
    vec: { tradition: 70 },
  },
  budget: { name: 'Gestion sérieuse', desc: 'Trésorerie positive et aucun jour de faillite.', vec: { liberty: 40 } },
};
export const MAX_PROMISES = 4;

/** Fictional spiritual currents, so as not to caricature any real religion. */
export const FAITHS = [
  'Sans courant',
  'Voie de la Lumière',
  'Cercle des Ancêtres',
  'Souffle du Vivant',
  'Veilleurs des Flots',
  'Raison commune',
];
export const HOBBIES = [
  'football',
  'jardinage',
  'lecture',
  'musique',
  'cuisine',
  'randonnée',
  'jeux vidéo',
  'théâtre',
  'pêche',
  'peinture',
  'fitness',
  'bricolage',
  'chasse',
  'photo animalière',
  'astronomie',
  'vélo',
];
/** Favourite place of each hobby (same order as HOBBIES). */
export const HOBBY_PLACE: (BType | 'home')[] = [
  'stadium',
  'park',
  'culture',
  'culture',
  'com',
  'park',
  'home',
  'culture',
  'park',
  'culture',
  'stadium',
  'home',
  'park',
  'reserve',
  'home',
  'park',
];
/** Places made for a hobby (same order as HOBBIES): whoever has one nearby goes there first. */
export const HOBBY_BEST: Partial<Record<number, BType[]>> = {
  0: ['sports', 'pitch'],
  2: ['library'],
  6: ['library', 'arcade'],
  9: ['museum'],
  10: ['pool', 'sports', 'gym'],
  5: ['trail', 'lookout'],
  13: ['zoo', 'lookout'],
};
/** Where children drag their parents on a free day. */
export const OUTINGS: BType[] = ['fair', 'zoo', 'pool', 'museum', 'cinema', 'bowling', 'arcade', 'lookout'];

export const EDU = ['Sans diplôme', 'Formation de base', 'Bac', 'Université'];
export const ACTS: Record<string, string> = {
  sleep: 'Dort',
  work: 'Travaille',
  study: 'Étudie',
  eat: 'Mange chez soi',
  shop: 'Fait des courses',
  leisure: 'Profite de ses loisirs',
  worship: 'Se recueille',
  social: 'Voit des proches',
  clinic: 'Se fait soigner',
  crime: 'Trafique',
  protest: 'Manifeste',
  listen: 'Écoute le discours',
  gather: 'À la fête',
  guard: 'Veille sur une vedette',
  campaign: 'Fait campagne',
  home: 'Se repose',
  jail: 'En prison',
  arrive: 'Emménage',
  brawl: 'Se bat',
  shelter: 'S’abrite',
  hunt: 'Chasse',
  fish: 'Pêche au bord de l’eau',
  watch: 'Observe les animaux',
  forage: 'Cueille en forêt',
  wander: 'Marche seul·e dans la nature',
  deal: 'Vend de la drogue',
  heist: 'Prépare un braquage',
  rehab: 'Suit une cure',
  beach: 'À la plage',
  dog: 'Promène son chien',
};
export const WEATHERS = {
  clear: 'Ciel dégagé',
  cloudy: 'Nuageux',
  drizzle: 'Bruine',
  rain: 'Pluie',
  storm: 'Orage',
  hail: 'Grêle',
  wind: 'Grand vent',
  fog: 'Brouillard',
  snow: 'Neige',
  coldsnap: 'Grand froid',
  heatwave: 'Canicule',
} as const;
export type Weather = keyof typeof WEATHERS;

// --- Planning: the rules developers follow, read by the building generator ---
export interface StyleDef {
  name: string;
  desc: string;
  vec: Vec;
  tech?: string;
}
export const STYLES: StyleDef[] = [
  { name: 'Classique', desc: 'Pierre claire, balcons, toits de zinc.', vec: { tradition: 25 } },
  { name: 'Briques', desc: 'Faubourgs ouvriers, pignons et tuiles.', vec: { social: 15, tradition: 10 } },
  { name: 'Méridional', desc: 'Enduits ocre, volets, tuiles rondes.', vec: { tradition: 15, liberty: 10 } },
  { name: 'Bois', desc: 'Bardages, terrasses et toits plantés.', vec: { eco: 30, tradition: -5 } },
  { name: 'Contemporain', desc: 'Béton clair, verre et volumes décalés.', vec: { liberty: 20, tradition: -20 } },
  {
    name: 'Futur',
    desc: 'Courbes, façades actives, jardins suspendus.',
    vec: { eco: 15, tradition: -35 },
    tech: 'materials',
  },
];
export const HEIGHTS = ['', 'Maisons', 'Immeubles', 'Tours'];
export const GREENS = ['Dense', 'Équilibré', 'Cité-jardin'];
export interface Plu {
  style: number;
  height: 1 | 2 | 3;
  green: 0 | 1 | 2;
  /** Side of the largest plot a developer may ask for, in cells. */
  lots: Lots;
}
/** Plot sizes a planning rule may allow. */
export const LOTS = [1, 2, 4, 8] as const;
export type Lots = (typeof LOTS)[number];
export const LOT_NAMES: Record<Lots, string> = {
  1: 'Petites parcelles',
  2: 'Immeubles et villas',
  4: 'Grands ensembles',
  8: 'Centres commerciaux',
};

// --- Research: slow progress that changes the city over decades ---
export interface TechDef {
  name: string;
  desc: string;
  cost: number;
  year: number;
}
/** cost: points produced by universities. After the given year the knowledge is public and costs half as much. */
export const TECHS: Record<string, TechDef> = {
  insulation: {
    name: 'Isolation renforcée',
    desc: 'Se chauffer et se rafraîchir demande un tiers d’énergie en moins.',
    cost: 160,
    year: 2030,
  },
  eschool: { name: 'École numérique', desc: 'Plus de jeunes obtiennent leur bac.', cost: 170, year: 2030 },
  prefab: {
    name: 'Préfabrication',
    desc: 'Les chantiers vont 20 % plus vite. On bâtit en bois lamellé.',
    cost: 180,
    year: 2031,
  },
  signals: {
    name: 'Feux intelligents',
    desc: 'Les rues absorbent un quart de voitures en plus avant de bloquer.',
    cost: 190,
    year: 2031,
  },
  pipes: { name: 'Canalisations connectées', desc: '20 % d’eau en plus, sans nouvelle pompe.', cost: 200, year: 2032 },
  soil: { name: 'Sols vivants', desc: 'Les fermes récoltent 25 % de plus.', cost: 210, year: 2032 },
  forensics: {
    name: 'Police scientifique',
    desc: 'L’insécurité retombe plus vite après un délit.',
    cost: 230,
    year: 2033,
  },
  asphalt: { name: 'Enrobés durables', desc: 'Les routes s’usent un tiers moins vite.', cost: 320, year: 2035 },
  telehealth: {
    name: 'Suivi médical à distance',
    desc: 'Tout le monde se remet plus vite, même loin d’un centre de soins.',
    cost: 420,
    year: 2038,
  },
  filters: {
    name: 'Filtres industriels',
    desc: 'Usines et centrales polluent un quart de moins.',
    cost: 480,
    year: 2039,
  },
  armour: {
    name: 'Blindage composite',
    desc: 'Véhicules, navires et avions encaissent 20 % de dégâts en moins.',
    cost: 600,
    year: 2044,
  },
  storage: {
    name: 'Stockage géant',
    desc: 'Des batteries gardent le soleil de midi pour la nuit : les panneaux éclairent la ville à toute heure. Éoliennes : 30 % de plus.',
    cost: 750,
    year: 2047,
  },
  longevity: {
    name: 'Médecine régénérative',
    desc: 'On vieillit en meilleure santé, et plus longtemps.',
    cost: 1200,
    year: 2060,
  },
  grid: { name: 'Réseau intelligent', desc: '25 % d’électricité en plus.', cost: 350, year: 2036 },
  mobility: { name: 'Mobilité électrique', desc: 'Le trafic ne pollue presque plus.', cost: 500, year: 2040 },
  medicine: { name: 'Médecine préventive', desc: 'On tombe deux fois moins malade.', cost: 650, year: 2045 },
  materials: {
    name: 'Matériaux vivants',
    desc: 'Débloque le style Futur et les façades plantées, industrie plus propre.',
    cost: 800,
    year: 2050,
  },
  drones: { name: 'Essaims de drones', desc: 'Aviation plus précise et moins chère.', cost: 700, year: 2048 },
  shield: {
    name: 'Bouclier antimissile',
    desc: 'La défense aérienne touche deux fois plus souvent.',
    cost: 900,
    year: 2055,
  },
  assistant: { name: 'Assistant municipal', desc: 'Le bras droit gouverne nettement mieux.', cost: 1000, year: 2055 },
  atom: { name: 'Fission militaire', desc: 'Débloque le silo atomique. On ne désapprend pas.', cost: 1300, year: 2060 },
  fusion: { name: 'Fusion compacte', desc: 'Débloque le réacteur à fusion.', cost: 1800, year: 2070 },
  solarRoofs: {
    name: 'Tuiles solaires',
    desc: 'Les logements produisent la moitié de leur courant. Toits et façades en verre solaire.',
    cost: 300,
    year: 2034,
  },
  vertical: { name: 'Agriculture verticale', desc: 'Débloque la ferme verticale.', cost: 450, year: 2038 },
  sorting: { name: 'Tri optique', desc: 'Débloque le centre de recyclage.', cost: 400, year: 2036 },
  autonomous: {
    name: 'Voitures autonomes',
    desc: 'Cinq fois moins d’accidents, circulation plus fluide.',
    cost: 900,
    year: 2050,
  },
  robotics: {
    name: 'Robotique souple',
    desc: 'Les usines produisent 50 % de plus. Les murs se réparent seuls.',
    cost: 850,
    year: 2052,
  },
  sentinel: {
    name: 'Forêt connectée',
    desc: 'Les feux sont repérés dès la première fumée : secours deux fois plus rapides.',
    cost: 550,
    year: 2042,
  },
};

// --- Life of a former mayor ---
/** Minimum local roots to run for office, and to launch a petition. */
export const ANCHOR_RUN = 25,
  ANCHOR_PETITION = 45,
  BAN_DAYS = 48;

/** The region pays part of the first infrastructure of each kind: what a small town could never afford alone. */
export const GRANTS: Partial<Record<BType, number>> = {
  gasworks: 0.6,
  sewer: 0.6,
  station: 0.7,
  spaceport: 0.3,
  hydro: 0.4,
  intl: 0.35,
};
/** Works that may stand far from any street, at the end of a line or of a pipe. */
export const REMOTE = new Set<BType>([
  'wind',
  'solar',
  'water',
  'hydro',
  'mill',
  'nest',
  'turret',
  'pulse',
  'sam',
  'radar',
]);
/** Steepest ground a site can be levelled on, in steps of height: big works start with big earthworks. */
export const slopeMax = (size: number) => (size > 4 ? 6 : size > 2 ? 4 : 2);
/** Price of a building for a city that already owns `owned` of them. */
export const priceOf = (t: BType, owned: number) => Math.round(BUILDINGS[t].cost * (owned ? 1 : 1 - (GRANTS[t] ?? 0)));
