/**
 * Trades: who works where. Every building type has a roster of posts, filled in proportion to their weight, so that a
 * stadium really employs players, coaches, guards, groundskeepers and snack sellers. Shops and factories first pick a
 * trade (bakery, garage, brewery...) from their unique seed, then use the roster of that trade.
 */
import { YARD } from './building.ts';
import type { BType } from './catalog.ts';

/** Working hours: start hour of each shift. A shift lasts eight hours; `night` crosses midnight. */
export const SHIFTS = { dawn: 5, day: 8, late: 13, evening: 16, night: 21 } as const;
export type Shift = keyof typeof SHIFTS;
/** Personality trait that makes someone good at (and drawn to) a post. */
export type Trait = 'amb' | 'soc' | 'hon' | 'agr' | 'con' | 'cha';
export interface Post {
  name: string;
  /** Share of the staff holding this post. */
  weight: number;
  /** Minimum education, 0 to 3. */
  edu: number;
  shift: Shift;
  /** Daily wage bonus. */
  pay: number;
  trait?: Trait;
}
export interface Trade {
  name: string;
  posts: Post[];
}

/** Compact notation: "name|weight|edu|shift|pay|trait". */
const roster = (...lines: string[]): Post[] =>
  lines.map((line) => {
    const [name, weight, edu, shift, pay, trait] = line.split('|');
    return { name, weight: +weight, edu: +edu, shift: shift as Shift, pay: +pay, trait: trait as Trait | undefined };
  });
const trade = (name: string, ...lines: string[]): Trade => ({ name, posts: roster(...lines) });

/** Shops by level: 1 corner shop, 2 arcade, 3 office block. */
export const SHOPS: Trade[][] = [
  [
    trade(
      'Boulangerie',
      'boulanger·ère|2|1|dawn|8|con',
      'pâtissier·ère|1|1|dawn|10',
      'vendeur·se en boulangerie|2|0|day|0|soc',
    ),
    trade('Café', 'barman·maid|2|0|evening|2|soc', 'serveur·se|3|0|day|0|soc', 'cuisinier·ère|1|1|day|6'),
    trade(
      'Restaurant',
      'chef·fe de cuisine|1|1|late|22|amb',
      'commis de cuisine|2|0|late|0',
      'serveur·se|3|0|evening|0|soc',
      'sommelier·ère|1|1|evening|12',
    ),
    trade('Épicerie', 'épicier·ère|2|0|day|4|con', 'livreur·se|1|0|day|0', 'caissier·ère|2|0|late|0'),
    trade('Salon de coiffure', 'coiffeur·se|3|1|day|2|soc', 'barbier|1|1|day|2', 'esthéticien·ne|1|1|day|2'),
    trade('Pharmacie', 'pharmacien·ne|1|3|day|34|con', 'préparateur·rice en pharmacie|2|2|day|10'),
    trade('Librairie', 'libraire|2|2|day|4', 'relieur·se|1|1|day|4|con'),
    trade('Garage', 'garagiste|2|1|day|10', 'carrossier·ère|1|1|day|8', 'dépanneur·se|1|1|night|14'),
    trade('Fleuriste', 'fleuriste|3|1|dawn|0|cha', 'livreur·se|1|0|day|0'),
    trade('Boucherie', 'boucher·ère|2|1|dawn|10', 'charcutier·ère|1|1|dawn|8', 'vendeur·se|1|0|day|0|soc'),
    trade('Cabinet vétérinaire', 'vétérinaire|1|3|day|36', 'auxiliaire vétérinaire|2|1|day|4|soc'),
    trade('Atelier d’artiste', 'peintre|1|1|day|0|cha', 'céramiste|1|1|day|0', 'galeriste|1|2|late|14|soc'),
  ],
  [
    trade(
      'Supermarché',
      'caissier·ère|3|0|day|0',
      'magasinier·ère|2|0|dawn|2',
      'chef·fe de rayon|1|1|day|14|amb',
      'agent de sécurité|1|0|evening|6|agr',
      'agent d’entretien|1|0|night|2',
    ),
    trade(
      'Cinéma',
      'projectionniste|1|1|evening|6',
      'ouvreur·se|2|0|evening|0',
      'vendeur·se de pop-corn|2|0|evening|0|soc',
      'programmateur·rice|1|2|day|14',
    ),
    trade(
      'Salle de sport',
      'coach sportif·ve|3|1|late|8|soc',
      'masseur·se|1|1|late|8',
      'agent d’accueil|2|0|day|0|soc',
    ),
    trade(
      'Hôtel',
      'réceptionniste|2|1|day|4|soc',
      'veilleur·se de nuit|1|0|night|8',
      'femme·valet de chambre|3|0|day|0',
      'concierge|1|1|late|12|cha',
      'cuisinier·ère|1|1|late|6',
    ),
    trade(
      'Grand magasin',
      'vendeur·se|4|0|day|2|soc',
      'étalagiste|1|1|dawn|6',
      'styliste|1|2|day|18|cha',
      'vigile|1|0|late|6|agr',
    ),
    trade('Quincaillerie', 'conseiller·ère en bricolage|3|1|day|4', 'cariste|2|0|dawn|4', 'serrurier·ère|1|1|day|10'),
    trade(
      'Marché couvert',
      'maraîcher·ère|3|0|dawn|4',
      'fromager·ère|1|1|dawn|8',
      'poissonnier·ère|1|0|dawn|8',
      'placier|1|1|dawn|8',
    ),
    trade(
      'Club de jazz',
      'musicien·ne|3|1|evening|4|cha',
      'barman·maid|2|0|evening|4|soc',
      'videur·se|1|0|night|8|agr',
      'ingénieur·e du son|1|2|evening|16',
    ),
  ],
  [
    trade(
      'Banque',
      'conseiller·ère bancaire|5|2|day|20|soc',
      'analyste financier·ère|3|3|day|48|amb',
      'agent de sécurité|2|0|day|6|agr',
      'directeur·rice d’agence|1|3|day|70|amb',
      'agent d’entretien|1|0|night|2',
    ),
    trade(
      'Cabinet d’avocats',
      'avocat·e|4|3|day|60|cha',
      'assistant·e juridique|3|2|day|12',
      'notaire|1|3|day|64|con',
      'secrétaire|2|1|day|4',
    ),
    trade(
      'Agence numérique',
      'développeur·se|5|3|day|40',
      'designer|2|2|day|26|cha',
      'chef·fe de projet|2|3|day|36|amb',
      'technicien·ne réseau|1|2|night|20',
    ),
    trade(
      'Assurances',
      'courtier·ère|4|2|day|24|soc',
      'expert·e en sinistres|2|2|day|20|hon',
      'actuaire|1|3|day|56',
      'téléconseiller·ère|4|1|late|2',
    ),
    trade(
      'Rédaction du journal',
      'journaliste|4|2|day|16|hon',
      'photographe|2|1|late|10',
      'rédacteur·rice en chef|1|3|late|44|amb',
      'imprimeur·se|2|1|night|12',
    ),
    trade(
      'Cabinet d’architectes',
      'architecte|3|3|day|46|cha',
      'dessinateur·rice|3|2|day|16',
      'géomètre|2|2|day|18|con',
      'maquettiste|1|1|day|6',
    ),
    trade(
      'Studio de jeux',
      'programmeur·se de jeux|4|3|late|34',
      'graphiste|3|2|late|22',
      'testeur·se|3|1|late|2',
      'scénariste|1|2|late|18|cha',
    ),
  ],
];
/** Offices by level: 1 practice, 2 agency, 3 headquarters. Tall ones share the trades of the towers above. */
export const OFFICES: Trade[][] = [
  [
    trade(
      'Étude notariale',
      'notaire|1|3|day|64|con',
      'clerc de notaire|2|2|day|16|con',
      'secrétaire|2|1|day|4',
      'agent d’entretien|1|0|night|2',
    ),
    trade(
      'Cabinet comptable',
      'expert·e-comptable|1|3|day|52|hon',
      'comptable|3|2|day|16|con',
      'assistant·e|1|1|day|4',
    ),
    trade(
      'Agence immobilière',
      'agent immobilier|3|1|day|14|soc',
      'gestionnaire de biens|1|2|day|14',
      'secrétaire|1|1|day|4',
    ),
    trade('Cabinet d’infirmiers', 'infirmier·ère|3|2|day|18|soc', 'secrétaire médical·e|1|1|day|4'),
  ],
  [
    trade(
      'Bureau d’études',
      'ingénieur·e|3|3|day|42',
      'technicien·ne d’études|3|2|day|18|con',
      'dessinateur·rice|2|2|day|16',
      'assistant·e|1|1|day|4',
    ),
    trade(
      'Agence de publicité',
      'concepteur·rice|3|2|day|22|cha',
      'graphiste|2|2|day|18',
      'chef·fe de clientèle|2|2|day|24|soc',
      'standardiste|1|1|day|2',
    ),
    trade(
      'Centre d’appels',
      'téléconseiller·ère|6|1|day|2|soc',
      'superviseur·se|1|2|day|18|amb',
      'technicien·ne réseau|1|2|day|18',
    ),
    trade(
      'Maison d’édition',
      'éditeur·rice|2|3|day|30|cha',
      'correcteur·rice|2|2|day|12|con',
      'attaché·e de presse|1|2|day|18|soc',
      'magasinier·ère|1|0|day|2',
    ),
  ],
  SHOPS[2].filter((t) => t.name !== 'Hôtel'),
];
/** Factories by level: 1 workshop, 2 plant, 3 industrial complex. */
export const FACTORIES: Trade[][] = [
  [
    trade('Menuiserie', 'menuisier·ère|3|1|day|8|con', 'ébéniste|1|1|day|14', 'apprenti·e|2|0|day|0'),
    trade('Brasserie', 'brasseur·se|2|1|day|10', 'embouteilleur·se|3|0|dawn|2', 'livreur·se|1|0|day|2'),
    trade('Imprimerie', 'imprimeur·se|3|1|late|8', 'relieur·se|2|1|day|4', 'infographiste|1|2|day|14'),
    trade('Atelier de confection', 'couturier·ère|4|0|day|2|con', 'modéliste|1|2|day|14', 'repasseur·se|2|0|day|0'),
    trade('Forge', 'forgeron·ne|2|1|day|12', 'soudeur·se|3|1|day|10', 'manœuvre|2|0|day|0'),
  ],
  [
    trade(
      'Usine agroalimentaire',
      'ouvrier·ère de conditionnement|5|0|dawn|2',
      'opérateur·rice de cuve|2|1|late|6',
      'contrôleur·se qualité|1|2|day|14|con',
      'mécanicien·ne de maintenance|2|1|night|14',
    ),
    trade(
      'Fonderie',
      'fondeur·se|4|0|dawn|12',
      'pontier·ère|2|1|late|12',
      'métallurgiste|1|3|day|34',
      'chef·fe d’équipe|1|1|day|18|amb',
    ),
    trade(
      'Usine de meubles',
      'monteur·se|4|0|day|4',
      'scieur·se|2|0|dawn|6',
      'designer industriel·le|1|3|day|30',
      'cariste|2|0|late|4',
    ),
    trade(
      'Usine électronique',
      'assembleur·se|5|1|day|4|con',
      'électronicien·ne|2|2|day|18',
      'ingénieur·e procédés|1|3|day|40',
    ),
  ],
  [
    trade(
      'Usine automobile',
      'ouvrier·ère à la chaîne|6|0|dawn|6',
      'soudeur·se|3|1|late|12',
      'peintre industriel·le|2|1|late|10',
      'ingénieur·e automobile|2|3|day|44',
      'délégué·e syndical·e|1|1|day|8|cha',
    ),
    trade(
      'Laboratoire pharmaceutique',
      'technicien·ne de laboratoire|5|2|day|16|con',
      'chimiste|3|3|day|46',
      'agent de conditionnement|4|0|late|4',
      'responsable qualité|1|3|day|40|hon',
    ),
    trade(
      'Usine robotique',
      'roboticien·ne|3|3|day|50',
      'automaticien·ne|4|2|day|22',
      'monteur·se|5|1|late|8',
      'veilleur·se de nuit|1|0|night|8',
    ),
  ],
];
const pick = (list: Trade[], seed: number) => list[Math.abs(Math.imul(seed, 2654435761) >>> 8) % list.length];

/** A builders' yard, whatever the workshop was before (see building.ts). */
export const BUILDERS: Trade = trade(
  'Entreprise de construction',
  'maçon·ne|4|0|day|10',
  'grutier·ère|1|1|day|18|con',
  'charpentier·ère|2|1|day|14',
  'couvreur·se|1|1|day|14',
  'conducteur·rice d’engins|2|0|day|12',
  'chef·fe de chantier|1|2|day|28|amb',
);
/** Rosters of every other building. */
export const ROSTERS: Partial<Record<BType, Post[]>> = {
  hall: roster(
    'secrétaire de mairie|2|1|day|4|con',
    'juriste municipal·e|1|3|day|34',
    'urbaniste|1|3|day|30',
    'huissier|1|0|day|2',
    'agent d’état civil|1|1|day|4|soc',
  ),
  coal: roster(
    'chauffeur·se de chaudière|4|0|dawn|10',
    'électricien·ne|3|1|late|12',
    'rondier·ère de nuit|2|0|night|12',
    'ingénieur·e thermicien·ne|1|3|day|40',
  ),
  wind: roster('technicien·ne éolien·ne|1|1|day|16'),
  mill: roster('gardien·ne de chute|1|1|day|16'),
  solar: roster('technicien·ne solaire|2|1|day|12', 'électricien·ne|1|1|day|12'),
  fusion: roster(
    'physicien·ne|4|3|day|60',
    'technicien·ne de réacteur|5|2|late|26|con',
    'opérateur·rice de nuit|3|2|night|34',
    'agent de sécurité|2|0|evening|10',
  ),
  water: roster('fontainier·ère|2|1|day|8', 'hydrologue|1|3|day|28'),
  police: roster(
    'gardien·ne de la paix|4|1|day|10|agr',
    'policier·ère de nuit|3|1|night|18|agr',
    'enquêteur·rice|2|2|day|24|con',
    'maître-chien|1|1|evening|14',
    'commissaire|1|3|day|52|hon',
  ),
  fire: roster(
    'sapeur-pompier|4|0|day|12|con',
    'pompier de garde|3|0|night|18|con',
    'secouriste|2|1|evening|14',
    'capitaine des pompiers|1|2|day|34',
  ),
  rescue: roster(
    'pilote de bombardier d’eau|3|2|day|46',
    'mécanicien·ne avion|3|1|day|16',
    'guetteur·se incendie|2|0|late|6',
    'coordinateur·rice des secours|1|3|day|38|con',
  ),
  prison: roster(
    'surveillant·e pénitentiaire|5|1|day|12|agr',
    'surveillant·e de nuit|3|1|night|20',
    'éducateur·rice|2|2|day|12|soc',
    'aumônier|1|1|day|4',
    'directeur·rice de prison|1|3|day|48',
  ),
  courthouse: roster(
    'juge|2|3|day|66|hon',
    'greffier·ère|3|2|day|14|con',
    'procureur·e|1|3|day|62|amb',
    'avocat·e commis·e d’office|2|3|day|34|cha',
    'huissier·ère de justice|1|2|day|22',
  ),
  clinic: roster(
    'médecin généraliste|2|3|day|58|con',
    'infirmier·ère|4|2|day|14|soc',
    'infirmier·ère de nuit|2|2|night|24',
    'sage-femme|1|2|evening|20',
    'secrétaire médical·e|1|1|day|2',
  ),
  hospital: roster(
    'chirurgien·ne|3|3|day|96|con',
    'urgentiste|3|3|night|74',
    'infirmier·ère|8|2|day|16|soc',
    'aide-soignant·e|6|1|evening|6|soc',
    'anesthésiste|1|3|day|80',
    'ambulancier·ère|3|1|late|10',
    'brancardier|2|0|day|4',
    'psychologue|1|3|day|34|soc',
    'cuisinier·ère|1|0|dawn|2',
    'agent d’entretien|2|0|night|4',
  ),
  school: roster(
    'instituteur·rice|5|2|day|12|soc',
    'professeur·e|3|3|day|22',
    'surveillant·e|2|1|day|0',
    'cantinier·ère|2|0|day|0',
    'directeur·rice d’école|1|3|day|30|amb',
    'concierge|1|0|dawn|2',
  ),
  univ: roster(
    'professeur·e d’université|4|3|day|50',
    'chercheur·se|6|3|day|38|con',
    'bibliothécaire|2|2|late|10',
    'assistant·e de laboratoire|3|2|day|12',
    'jardinier·ère|1|0|dawn|0',
    'agent d’accueil|1|0|day|0|soc',
  ),
  bus: roster(
    'conducteur·rice de bus|5|0|day|8',
    'conducteur·rice du soir|3|0|late|12',
    'mécanicien·ne|1|1|night|14',
    'contrôleur·se|1|0|day|4|agr',
  ),
  park: roster('jardinier·ère|1|0|day|2'),
  stadium: roster(
    'joueur·se professionnel·le|7|0|late|60|amb',
    'entraîneur·e|1|1|late|54|cha',
    'préparateur·rice physique|1|2|late|24',
    'kinésithérapeute|1|3|late|30',
    'agent de sécurité|3|0|evening|6|agr',
    'jardinier·ère de pelouse|2|0|dawn|4|con',
    'agent d’entretien|2|0|night|2',
    'vendeur·se de snack|3|0|evening|0|soc',
    'billettiste|2|0|evening|0',
    'speaker|1|1|evening|16|cha',
    'arbitre|1|1|evening|22|hon',
  ),
  culture: roster(
    'comédien·ne|3|1|evening|4|cha',
    'musicien·ne|2|1|evening|4|cha',
    'bibliothécaire|1|2|day|8',
    'régisseur·se|1|1|evening|10',
    'guide|1|1|day|2|soc',
  ),
  library: roster(
    'bibliothécaire|3|2|day|8|con',
    'médiateur·rice numérique|1|1|day|6',
    'agent d’accueil|1|0|day|0|soc',
  ),
  nursery: roster(
    'puériculteur·rice|3|1|dawn|8|soc',
    'éducateur·rice de jeunes enfants|2|1|day|10|soc',
    'cuisinier·ère de crèche|1|0|day|2',
  ),
  pool: roster('maître·sse-nageur·se|3|1|day|8|con', 'technicien·ne des bassins|1|1|dawn|8', 'caissier·ère|2|0|day|0'),
  cinema: roster(
    'projectionniste|1|1|late|6|con',
    'hôte·sse de caisse|2|0|late|0|soc',
    'ouvreur·se|2|0|evening|0|soc',
    'directeur·rice de salle|1|2|late|16|cha',
  ),
  bowling: roster(
    'mécanicien·ne de pistes|1|1|late|8|con',
    'barman·maid|2|0|evening|2|soc',
    'hôte·sse d’accueil|2|0|late|0|soc',
  ),
  arcade: roster(
    'animateur·rice de laser game|2|0|late|2|cha',
    'technicien·ne de bornes|1|1|day|8',
    'caissier·ère|2|0|evening|0',
  ),
  gym: roster('professeur·e de sport|2|1|day|8|soc', 'gardien·ne de gymnase|1|0|evening|1'),
  range: roster('moniteur·rice de tir|2|1|day|10|con', 'armurier·ère|1|1|day|9|hon'),
  pitch: roster('entraîneur·se|1|1|evening|6|cha', 'gardien·ne de stade|1|0|day|1'),
  mall: roster(
    'vendeur·se|6|0|day|0|soc',
    'vendeur·se du soir|4|0|late|1|soc',
    'agent de sécurité|2|0|late|3|agr',
    'agent d’entretien|2|0|dawn|0',
    'responsable de boutique|3|1|day|12|amb',
    'directeur·rice de centre|1|3|day|34|amb',
  ),
  museum: roster(
    'conservateur·rice|1|3|day|30|con',
    'restaurateur·rice d’art|1|2|day|18',
    'guide de musée|2|1|day|4|soc',
    'gardien·ne de salle|3|0|day|1',
    'veilleur·se de nuit|1|0|night|4',
  ),
  garage: roster('gardien·ne de parking|1|0|night|2', 'agent de stationnement|1|0|day|2'),
  sports: roster('animateur·rice sportif·ve|1|1|day|4|soc', 'gardien·ne de gymnase|1|0|evening|1'),
  zoo: roster(
    'soigneur·se animalier·ère|6|1|dawn|6|con',
    'vétérinaire du parc|1|3|day|34',
    'jardinier·ère paysagiste|2|0|dawn|3',
    'animateur·rice nature|2|1|day|4|soc',
    'caissier·ère|2|0|day|0',
  ),
  fair: roster(
    'opérateur·rice de manège|6|0|day|2|con',
    'mécanicien·ne d’attractions|2|1|dawn|14|con',
    'mascotte|1|0|day|2|cha',
    'vendeur·se de barbe à papa|3|0|day|0|soc',
    'agent de sécurité|2|0|evening|4',
  ),
  ski: roster(
    'pisteur·se secouriste|3|1|day|14|con',
    'moniteur·rice de ski|4|1|day|10|soc',
    'conducteur·rice de téléphérique|3|1|day|12|con',
    'conducteur·rice de dameuse|2|0|night|14',
    'loueur·se de skis|2|0|day|0|soc',
    'cuisinier·ère d’altitude|2|1|day|6',
  ),
  lookout: roster(
    'guide des chutes|2|1|day|6|soc',
    'serveur·se en terrasse|2|0|day|0|soc',
    'agent de sécurité|1|0|day|3',
    'agent d’entretien|1|0|dawn|0',
  ),
  trail: roster('garde des sentiers|1|0|day|2|con'),
  riviera: roster(
    'réceptionniste|2|1|day|6|soc',
    'femme ou valet de chambre|3|0|dawn|2|con',
    'sauveteur·se en mer|2|1|day|14|con',
    'cuisinier·ère de grand hôtel|2|1|evening|12',
    'serveur·se de plage|3|0|day|0|soc',
    'croupier·ère|1|1|night|16|cha',
  ),
  cemetery: roster('fossoyeur·se|1|0|dawn|4|con', 'marbrier·ère|1|1|day|8'),
  temple: roster('guide spirituel·le|1|1|day|4|hon', 'gardien·ne du temple|1|0|dawn|0'),
  mine: roster(
    'mineur·se|8|0|dawn|18',
    'conducteur·rice d’engins|4|1|day|14',
    'artificier·ère|1|1|day|24|con',
    'géologue|1|3|day|38',
    'porion|1|1|dawn|24|amb',
  ),
  quarry: roster(
    'carrier·ère|5|0|dawn|14',
    'tailleur·se de pierre|3|1|day|14|con',
    'conducteur·rice de pelle|2|1|day|12',
    'artificier·ère|1|1|day|24',
  ),
  lumber: roster(
    'bûcheron·ne|5|0|dawn|12',
    'scieur·se|3|0|day|8',
    'débardeur·se|1|0|day|8',
    'garde forestier·ère|1|2|day|16|hon',
  ),
  farm: roster(
    'ouvrier·ère agricole|4|0|dawn|2',
    'agriculteur·rice|2|1|dawn|12|con',
    'berger·ère|1|0|dawn|2',
    'vacher·ère|1|0|dawn|4',
    'saisonnier·ère|2|0|day|0',
  ),
  vfarm: roster('agronome|2|3|day|36', 'technicien·ne de culture|5|1|day|10', 'récolteur·se|3|0|dawn|4'),
  depot: roster(
    'cariste|3|0|day|4',
    'magasinier·ère|2|0|late|4',
    'logisticien·ne|1|2|day|20',
    'vigile de nuit|1|0|night|10|agr',
  ),
  dump: roster('éboueur|4|0|dawn|10', 'agent de tri|2|0|day|4', 'gardien·ne de déchèterie|1|0|day|2'),
  recycler: roster(
    'opérateur·rice de tri|4|0|day|8',
    'chimiste des matériaux|1|3|day|38',
    'conducteur·rice de broyeur|2|1|late|10',
    'éboueur|3|0|dawn|10',
  ),
  market: roster(
    'maraîcher·ère|4|0|dawn|4',
    'fromager·ère|2|1|dawn|8',
    'poissonnier·ère|2|0|dawn|8',
    'rôtisseur·se|1|0|day|4',
    'placier|1|1|dawn|8',
  ),
  reserve: roster(
    'garde-chasse|2|1|dawn|10|hon',
    'biologiste|1|3|day|30',
    'soigneur·se animalier·ère|2|1|day|4|soc',
    'guide nature|1|1|day|2|soc',
  ),
  port: roster(
    'docker|5|0|dawn|10',
    'marin-pêcheur|4|0|dawn|10',
    'grutier·ère|1|1|day|18',
    'capitaine de port|1|2|day|40',
    'mareyeur·se|1|0|dawn|8',
  ),
  gasworks: roster(
    'technicien·ne gaz|2|1|day|20|con',
    'chef·fe de quart|1|2|night|34|con',
    'soudeur·se de conduites|1|1|day|22',
  ),
  biogas: roster(
    'conducteur·rice de digesteur|2|1|day|14',
    'chauffeur·se de benne|2|0|dawn|6',
    'biologiste|1|3|day|40',
  ),
  gasplant: roster(
    'opérateur·rice de turbine|4|1|day|24|con',
    'ingénieur·e thermicien·ne|2|3|day|60|con',
    'mécanicien·ne|3|1|night|20',
  ),
  hydro: roster(
    'éclusier·ère|2|1|day|14|con',
    'ingénieur·e hydraulicien·ne|1|3|day|58',
    'plongeur·se d’entretien|2|1|day|26',
  ),
  sewer: roster('égoutier·ère|3|0|dawn|14', 'chimiste de l’eau|1|3|day|44', 'électromécanicien·ne|1|1|day|18'),
  station: roster(
    'conducteur·rice de train|3|1|dawn|34|con',
    'contrôleur·se|3|1|day|14|soc',
    'aiguilleur·se|2|1|night|24|con',
    'guichetier·ère|2|0|day|2|soc',
    'agent d’entretien des voies|3|0|night|10',
    'chef·fe de gare|1|2|day|40|cha',
  ),
  intl: roster(
    'pilote long-courrier|6|3|day|110|con',
    'hôte·sse de l’air|9|1|day|16|cha',
    'bagagiste|10|0|dawn|4',
    'contrôleur·se aérien·ne|5|3|late|64|con',
    'agent de sûreté|7|0|night|8',
    'mécanicien·ne avion|5|1|night|28',
    'douanier·ère|3|1|day|16',
    'vendeur·se en boutique|3|0|late|2|soc',
  ),
  airport: roster(
    'bagagiste|3|0|dawn|4',
    'hôte·sse de l’air|3|1|day|12|cha',
    'pilote de ligne|2|3|day|88|con',
    'contrôleur·se aérien·ne|2|3|late|60|con',
    'agent de sûreté|3|0|day|6',
    'mécanicien·ne avion|2|1|night|24',
    'barman·maid|1|0|late|2',
  ),
  barracks: roster(
    'soldat|8|0|day|8|agr',
    'sergent|3|1|day|20',
    'cuisinier·ère|1|0|dawn|4',
    'officier|1|3|day|48|amb',
    'armurier·ère|1|1|day|14',
  ),
  airbase: roster(
    'pilote de chasse|3|2|day|70|amb',
    'mécanicien·ne avion|5|1|day|18',
    'opérateur·rice radar|3|2|night|28',
    'officier|1|3|day|48',
  ),
  navy: roster(
    'matelot|6|0|day|10',
    'plongeur·se|2|1|day|26',
    'officier de marine|2|3|day|50|amb',
    'mécanicien·ne naval·e|2|1|late|18',
  ),
  silo: roster('physicien·ne|2|3|day|58', 'officier·ère de tir|4|2|night|40|con', 'garde du silo|4|0|evening|16'),
  spaceport: roster(
    'ingénieur·e des fusées|8|3|day|62',
    'astronome|3|3|night|46',
    'technicien·ne de pas de tir|10|2|day|34',
    'gardien·ne du site|5|0|evening|14',
  ),
  sam: roster('opérateur·rice radar|3|2|night|26|con', 'artilleur·se|2|1|day|14'),
  bunker: roster('gardien·ne d’abri|1|0|day|4'),
};
const FALLBACK = roster('employé·e|1|0|day|0');

/** Trade of a shop or factory: fixed by its seed and level. */
export const tradeOf = (type: BType, level: number, seed: number, look = 0): Trade | null =>
  type === 'com'
    ? pick(SHOPS[level - 1], seed)
    : type === 'off'
      ? pick(OFFICES[level - 1], seed)
      : type === 'ind'
        ? look === YARD
          ? BUILDERS
          : pick(FACTORIES[level - 1], seed)
        : null;
export const rosterOf = (type: BType, level: number, seed: number, look = 0): Post[] =>
  tradeOf(type, level, seed, look)?.posts ?? ROSTERS[type] ?? FALLBACK;
/** Every distinct profession in the game. */
export const PROFESSIONS = [
  ...new Set(
    [...[...SHOPS, ...OFFICES, ...FACTORIES, [BUILDERS]].flat().map((t) => t.posts), ...Object.values(ROSTERS)]
      .flat()
      .map((p) => p.name),
  ),
];
