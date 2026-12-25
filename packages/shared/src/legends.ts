/**
 * Legends: what a region sees once in several years, for a few minutes, and talks about for much longer. Nothing here
 * is ever needed, nothing here hurts. All the texts, and the pace of each apparition.
 *
 * In the texts, `$` is the town nearest to the scene and `@` the witness.
 */

export const LEGEND_IDS = [
  'yeti',
  'bigfoot',
  'lake',
  'saucer',
  'stag',
  'ship',
  'wisps',
  'beast',
  'kraken',
  'rider',
  'dragon',
] as const;
export type LegendId = (typeof LEGEND_IDS)[number];

export interface Legend {
  name: string;
  /** Where and when to look, told to whoever has not met it yet. */
  hint: string;
  /** Written in the album once it has been met. */
  tale: string;
  /** Vague news while it is there: whoever reads it may still go and see. */
  glimpse: string;
  /** What the witness says the next day. */
  said: string;
  /** What the sceptic answers, and the detail that does not fit. */
  science: string;
  odd: string;
  /** Line left in the history of the town, and inscription of the statue. */
  history: string;
  statue: string;
  /** Pace in metres per second, stops included in the path of the client. 0: it does not travel. */
  pace: number;
  /** Cells of its way. */
  way: number;
  /** Footprints left behind. */
  prints?: 'foot' | 'paw' | 'hoof';
}
export const LEGENDS: Record<LegendId, Legend> = {
  yeti: {
    name: 'Le yéti',
    hint: 'Là-haut, là où la neige tient. Il n’aime ni les routes ni les remonte-pentes.',
    tale: 'Il marche contre le vent, sans se presser. Il s’est arrêté une fois, il a regardé la vallée, puis la neige l’a repris.',
    glimpse: 'Une silhouette blanche aperçue sur les hauteurs, au-dessus de $',
    said: '« Il était grand comme deux hommes. Il m’a vu, et c’est lui qui a eu l’air gêné », raconte @',
    science: '« Un ours debout, de loin, dans la neige. Le cerveau fait le reste »',
    odd: 'Les empreintes mesurent quarante-deux centimètres, et aucun ours ne marche si longtemps sur deux pattes',
    history: 'L’hiver où l’on vit le yéti au-dessus de $. Les bergers lui laissent encore un fromage.',
    statue: 'Au grand marcheur des neiges',
    pace: 1.15,
    way: 17,
    prints: 'foot',
  },
  bigfoot: {
    name: 'Grand-Pied',
    hint: 'Au plus profond des vieilles forêts, loin des tronçonneuses.',
    tale: 'Il traverse la clairière à grands pas souples, les bras ballants. Il tourne la tête, une seule fois. Puis il n’y a plus que des branches qui bougent.',
    glimpse: 'Quelque chose de grand et de poilu traverserait les bois, du côté de $',
    said: '« J’ai cru à un voisin en manteau de fourrure. Puis il a enjambé la clôture sans la voir », raconte @',
    science: '« Un sanglier, un contre-jour et beaucoup d’imagination »',
    odd: 'Une touffe de poils roux analysée trois fois ne correspond à aucun animal connu',
    history: 'Grand-Pied traversa les bois de $. Il n’a rien cassé, ce qui n’est pas le cas des curieux.',
    statue: 'À notre plus discret voisin',
    pace: 1.35,
    way: 19,
    prints: 'foot',
  },
  lake: {
    name: 'La bête du lac',
    hint: 'Un grand lac, une eau calme, un peu de brume. Il faut savoir attendre.',
    tale: 'D’abord trois vagues qui ne vont pas dans le même sens que les autres. Ensuite un cou, très haut, et un regard doux.',
    glimpse: 'Des remous inexplicables au milieu du lac, près de $',
    said: '« Trois bosses, un cou long comme une perche, et elle a plongé sans une éclaboussure », raconte @',
    science: '« Un tronc à la dérive, poussé par le vent »',
    odd: 'Il n’y avait pas de vent ce jour-là, et les troncs remontent rarement le courant',
    history: 'La bête du lac se montra près de $. Depuis, les pêcheurs rejettent la plus belle prise.',
    statue: 'À celle qui nage sans faire de vagues',
    pace: 1.5,
    way: 20,
  },
  saucer: {
    name: 'Les visiteurs',
    hint: 'Une nuit claire, un champ bien plat, pas trop loin des maisons.',
    tale: 'Des lumières qui tournent sans bruit, un rayon posé sur l’herbe, trois petites silhouettes qui ramassent un caillou. Elles avaient l’air ravies.',
    glimpse: 'Des lumières tournent sans un bruit au-dessus des champs, près de $',
    said: '« Ils ont pris un caillou, ils se sont salués, et ils sont repartis. Très polis », raconte @',
    science: '« Un ballon-sonde. C’est toujours un ballon-sonde »',
    odd: 'Le cercle couché dans l’herbe est parfait au centimètre près, et la météo n’avait lancé aucun ballon',
    history:
      'Des visiteurs se posèrent près de $, prirent un caillou et repartirent. On attend toujours la carte postale.',
    statue: 'Revenez quand vous voulez',
    pace: 0,
    way: 1,
  },
  stag: {
    name: 'Le cerf blanc',
    hint: 'À la lisière d’un vieux bois, à l’heure où il ne fait ni jour ni nuit.',
    tale: 'Blanc des sabots aux bois, il sort de la lisière comme s’il était attendu. Les autres bêtes se taisent. Là où il passe, l’herbe semble plus claire.',
    glimpse: 'Un grand cerf tout blanc à la lisière des bois, près de $',
    said: '« Il m’a regardé, et je n’ai plus eu froid », raconte @',
    science: '« Un cas d’albinisme, un sur trente mille. C’est rare, ce n’est pas magique »',
    odd: 'Les albinos ont les yeux rouges. Les siens étaient dorés, tout le monde est d’accord là-dessus',
    history: 'Le cerf blanc sortit des bois de $. On dit que celui qui le croise revient toujours au pays.',
    statue: 'Au roi de la lisière',
    pace: 0.95,
    way: 13,
    prints: 'hoof',
  },
  ship: {
    name: 'Le vaisseau fantôme',
    hint: 'Au large, la nuit, quand la brume se lève sur la mer.',
    tale: 'Toutes voiles dehors et pas un souffle de vent. Des lanternes vertes, un pont vide, et une cloche qui sonne le quart pour personne.',
    glimpse: 'Un vieux trois-mâts sans pavillon passe au large de $',
    said: '« J’ai lu son nom sur la coque. Il a coulé il y a deux cents ans », raconte @',
    science: '« Un mirage. L’air froid sur l’eau tiède courbe la lumière »',
    odd: 'Un mirage ne sonne pas la cloche. Toute la côte l’a entendue',
    history: 'Le vaisseau fantôme passa au large de $. Le phare lui a répondu, par politesse.',
    statue: 'À l’équipage qui n’est jamais rentré',
    pace: 1.7,
    way: 24,
  },
  wisps: {
    name: 'Les feux follets',
    hint: 'Au bord de l’eau, dans les terres basses, par une nuit douce et sans vent.',
    tale: 'Des flammes bleues, hautes comme la main, qui s’écartent quand on avance et reviennent quand on recule. Elles jouent, il n’y a pas d’autre mot.',
    glimpse: 'De petites flammes bleues dansent au bord de l’eau, près de $',
    said: '« Je ne savais plus où j’étais. Je les ai suivies, et elles m’ont mené devant ma porte », raconte @',
    science: '« Du gaz des marais qui brûle tout seul. On sait cela depuis deux siècles »',
    odd: 'Le gaz des marais ne fait pas la ronde, et ne s’arrête pas quand on applaudit',
    history: 'Les feux follets dansèrent au bord de l’eau, près de $. Personne ne s’est perdu cette nuit-là.',
    statue: 'Aux lanternes de personne',
    pace: 0.35,
    way: 6,
  },
  beast: {
    name: 'La Bête',
    hint: 'Entre bois et pâtures, au crépuscule. Elle regarde, elle ne mord pas.',
    tale: 'Plus haute qu’un loup, le dos rayé de noir, la queue comme un fouet. Elle a longé la lisière, elle a flairé l’air du village, et elle a fait demi-tour.',
    glimpse: 'Une bête énorme, au dos rayé, longe les pâtures près de $',
    said: '« Un loup ? Non. Un loup ne vous regarde pas comme s’il vous connaissait », raconte @',
    science: '« Un grand chien échappé. Vérifiez vos clôtures »',
    odd: 'Aucun chien ne manque, et aucun mouton non plus. C’est bien cela qui inquiète',
    history: 'La Bête rôda près de $ sans toucher à un mouton. Les vieux disent qu’elle montait la garde.',
    statue: 'À la Bête, qui n’a mangé personne',
    pace: 1.7,
    way: 24,
    prints: 'paw',
  },
  kraken: {
    name: 'Le kraken',
    hint: 'En haute mer, là où l’eau est noire. On ne voit d’abord qu’une ombre.',
    tale: 'Une ombre plus large que le port, sous l’eau, qui respire. Puis un bras se lève, goûte l’air, et se recouche.',
    glimpse: 'Une ombre immense glisse sous la mer, au large de $',
    said: '« J’ai coupé le moteur et je n’ai plus bougé. Il est passé dessous. Cela a duré longtemps », raconte @',
    science: '« Un banc de sardines, très dense, vu d’un petit bateau »',
    odd: 'Les sardines ne laissent pas de marques rondes, larges comme des assiettes, sur la coque',
    history: 'Le kraken passa sous les bateaux de $ et n’en retourna aucun. On lève encore son verre à sa santé.',
    statue: 'À celui d’en dessous',
    pace: 0.6,
    way: 8,
  },
  rider: {
    name: 'Le cavalier sans tête',
    hint: 'Une nuit d’automne ou de brume, sur la lande, à l’écart des lampadaires.',
    tale: 'Le cheval est noir, le manteau aussi. À hauteur de visage, il n’y a rien. Il porte une lanterne, comme s’il cherchait quelque chose. On devine quoi.',
    glimpse: 'Un cavalier à la lanterne traverse la lande, près de $',
    said: '« J’ai dit bonsoir, par réflexe. Il a soulevé son chapeau. Il n’y avait rien dessous », raconte @',
    science: '« Un reconstituteur mal éclairé, avec un col trop haut »',
    odd: 'Le club des reconstituteurs a répondu : ils étaient tous au repas annuel, et ils ont des photos',
    history: 'Le cavalier sans tête traversa la lande près de $. Un objet trouvé l’attend toujours à la mairie.',
    statue: 'Il cherche encore. Aidez-le',
    pace: 1.5,
    way: 22,
    prints: 'hoof',
  },
  dragon: {
    name: 'Le dragon',
    hint: 'Au-dessus du plus haut sommet, quand le soleil se lève ou se couche.',
    tale: 'Trois tours du sommet, les ailes grandes ouvertes, sans un battement de trop. Un souffle de feu vers le ciel. Il n’y avait que du ciel à brûler.',
    glimpse: 'Un très grand oiseau tourne autour du sommet, au-dessus de $',
    said: '« Ce n’était pas un oiseau. Les oiseaux n’allument pas les nuages », raconte @',
    science: '« Un deltaplane au soleil couchant, et un public bien disposé »',
    odd: 'Au sommet, la neige a fondu en rond, sur trente mètres. Le club de deltaplane décline toute responsabilité',
    history:
      'Un dragon fit trois fois le tour du sommet, au-dessus de $. Il pleuvait des étincelles, et pas une maison n’a brûlé.',
    statue: 'Au dernier. Ou au premier',
    pace: 11,
    way: 1,
  },
};
/** Real seconds in a tick of the town at its usual speed: what turns metres per second into a way through the map. */
export const TICK_S = 90 / 144;
/** Where a legend is along its way, in cells, `t` ticks after it appeared, if it never stopped. */
export const stride = (k: LegendId, t: number, cell: number) => (LEGENDS[k].pace * t * TICK_S) / cell;

/** One apparition: who, from when to when (ticks), its way (x, y, x, y...) and a number of its own. */
export interface ApparitionDTO {
  i: number;
  k: LegendId;
  from: number;
  until: number;
  way: number[];
  seed: number;
}
/**
 * What is left behind: footprints and flattened grass that fade, a statue that stays, and the camp of the curious.
 * `day`, `until`: from fresh to gone, -1 for ever. `way`: where the footprints go.
 */
export interface MarkDTO {
  t: 'prints' | 'circle' | 'statue' | 'camp' | 'scorch';
  k: LegendId;
  x: number;
  y: number;
  day: number;
  until: number;
  n: number;
  way?: number[];
}
export interface LoreDTO {
  now: ApparitionDTO | null;
  marks: MarkDTO[];
}
/** A page of the album: 1 told by others, 2 seen with one's own eyes; and the day. */
export type Album = Partial<Record<LegendId, [1 | 2, number]>>;
