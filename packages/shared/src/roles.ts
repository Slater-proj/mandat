/** Lives a player can lead when not mayor. Rules live in the server (sim/roles.ts); this only describes them. */
export interface RoleAct {
  name: string;
  desc: string;
  /** Days before it can be repeated. */
  wait: number;
  /** Minimum rank. */
  rank?: number;
}
export interface Role {
  name: string;
  desc: string;
  acts: Record<string, RoleAct>;
}
export const ROLES: Record<string, Role> = {
  association: {
    name: 'Responsable associatif',
    desc: 'On vous connaît vite dans le quartier : votre implantation monte deux fois plus vite.',
    acts: {
      soup: { name: 'Organiser une soupe populaire', desc: 'Nourrit et réconforte les plus pauvres', wait: 3 },
      befriend: { name: 'Fête des voisins', desc: 'Fait naître des amitiés dans la rue', wait: 4 },
    },
  },
  journalist: {
    name: 'Journaliste',
    desc: 'Vous fouillez les dossiers du maire et racontez la ville.',
    acts: {
      portrait: { name: 'Portrait d’un habitant', desc: 'Un inconnu devient fier de lui', wait: 2 },
      underworld: { name: 'Infiltrer le milieu', desc: 'Affaiblit la mafia. Elle peut se venger', wait: 7, rank: 2 },
    },
  },
  entrepreneur: {
    name: 'Entrepreneur',
    desc: 'Vous rachetez des commerces et encaissez leurs bénéfices chaque jour.',
    acts: {
      buyshop: { name: 'Racheter un commerce', desc: 'Une boutique du quartier, au prix du marché', wait: 2 },
      hire: { name: 'Embaucher un chômeur', desc: 'Il s’en souviendra longtemps', wait: 2 },
      sellshop: { name: 'Revendre un commerce', desc: 'Au prix du marché', wait: 1 },
    },
  },
  advisor: {
    name: 'Conseiller politique',
    desc: 'Votre réputation personnelle se rétablit et le maire vous écoute.',
    acts: { suggest: { name: 'Souffler une idée au maire', desc: 'Fait adopter une ordonnance populaire', wait: 8 } },
  },
  ranger: {
    name: 'Garde forestier',
    desc: 'La forêt, les bêtes et le feu : vous veillez sur ce qui ne vote pas.',
    acts: {
      plant: { name: 'Replanter une parcelle', desc: 'Une trentaine d’arbres autour de la ville', wait: 2 },
      release: { name: 'Relâcher des animaux', desc: 'Une harde repart dans les bois', wait: 6 },
      firebreak: { name: 'Combattre le feu', desc: 'Éteint des foyers en forêt, ou débroussaille', wait: 1 },
    },
  },
  inspector: {
    name: 'Inspecteur·rice de police',
    desc: 'Vous traquez dealers et braqueurs, quitte à déranger la mairie.',
    acts: {
      patrol: { name: 'Patrouiller la nuit', desc: 'Les rues se calment', wait: 1 },
      sting: { name: 'Monter une souricière', desc: 'Arrête un criminel confirmé', wait: 4 },
      kingpin: { name: 'Faire tomber le parrain', desc: 'Long, risqué, historique', wait: 14, rank: 3 },
    },
  },
  doctor: {
    name: 'Médecin de quartier',
    desc: 'On vous confie sa santé, puis ses secrets.',
    acts: {
      rounds: { name: 'Tournée à domicile', desc: 'Soigne les plus malades', wait: 1 },
      detox: { name: 'Accompagner un sevrage', desc: 'Aide des toxicomanes à décrocher', wait: 3 },
    },
  },
  boss: {
    name: 'Chef de bande',
    desc: 'L’argent rentre vite. La police aussi, parfois.',
    acts: {
      racket: { name: 'Racketter les commerces', desc: 'De l’argent, de la peur', wait: 2 },
      smuggle: { name: 'Faire entrer une cargaison', desc: 'Gros profit, la drogue se répand', wait: 5 },
      bribe: { name: 'Corrompre la mairie', desc: '2 000 € : la police regarde ailleurs', wait: 8, rank: 2 },
      heist: { name: 'Braquer une banque', desc: 'Le coup d’une vie, ou la prison', wait: 16, rank: 3 },
    },
  },
};
export const RANKS = ['Débutant', 'Reconnu', 'Confirmé', 'Respecté', 'Légende'];
/** Successful actions needed to reach each rank. */
export const RANK_XP = [0, 6, 18, 40, 80];
export const rankOf = (xp: number) => RANK_XP.filter((v) => xp >= v).length;
