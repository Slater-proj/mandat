/**
 * What the language model learns from: a small grammar of what a mayor may say, and what one may ask a neighbour.
 * To teach it a new subject, add a few words here: nothing to compile, nothing to download.
 */
import { Rng } from './rng.ts';
import { Reader } from './words.ts';

/** Per promise: verbs in favour, verbs against, and what they apply to. Verbs change side with the subject. */
const SAY: Record<string, { pro: string; con: string; on: string; free: string; bad: string }> = {
  lowTaxes: {
    pro: 'baisser|réduire|diminuer|alléger|supprimer|geler|diviser par deux|ne pas augmenter|n’augmenter jamais|bloquer|rendre',
    con: 'augmenter|relever|hausser|doubler|monter|créer|alourdir|ne pas baisser',
    on: 'les impôts|la taxe foncière|les taxes|la fiscalité|vos impôts|l’impôt sur le revenu|les prélèvements|la pression fiscale|les charges',
    free: 'moins de taxes et plus d’argent dans vos poches|vous rendre du pouvoir d’achat|votre argent vous appartient|la mairie vous prend trop d’argent|stop au matraquage fiscal|baissons les impôts des familles|moins d’impôts pour tout le monde',
    bad: 'les riches doivent payer davantage|il faudra payer plus|tout le monde devra contribuer davantage à l’impôt|une nouvelle taxe est nécessaire',
  },
  healthcare: {
    pro: 'ouvrir|construire|financer|développer|renforcer|recruter|agrandir|défendre|ne pas fermer|garantir',
    con: 'fermer|supprimer|réduire|privatiser|abandonner|couper dans|ne pas financer',
    on: 'un hôpital|des cliniques|les médecins|des infirmières|les soins|la santé|les urgences|un centre de soins|le dispensaire|des docteurs|la maternité',
    free: 'chacun doit pouvoir se faire soigner|personne ne doit attendre des mois pour voir un docteur|soigner tout le monde|la santé avant tout|un médecin dans chaque quartier|vos parents malades seront bien soignés',
    bad: 'la santé coûte trop cher|on a trop de médecins|les malades n’ont qu’à aller ailleurs',
  },
  schooling: {
    pro: 'ouvrir|construire|rénover|financer|développer|recruter|soutenir|agrandir|ne pas fermer|garantir',
    con: 'fermer|supprimer|réduire|abandonner|couper dans|ne pas financer',
    on: 'des écoles|les classes|des professeurs|l’éducation|la cantine|l’université|les enseignants|un collège|des crèches|les instituteurs|le lycée|l’apprentissage',
    free: 'chaque enfant mérite une bonne école|nos enfants d’abord|l’avenir se joue à l’école|apprendre à lire à tous|des élèves moins nombreux par classe|la réussite de nos enfants|instruire la jeunesse',
    bad: 'l’école coûte trop cher|il y a trop de profs|les enfants peuvent marcher jusqu’à la ville voisine',
  },
  safety: {
    pro: 'combattre|punir|réduire|baisser|chasser|arrêter|éradiquer|lutter contre|en finir avec|faire reculer',
    con: 'tolérer|laisser faire|excuser|ignorer|ne pas combattre',
    on: 'la criminalité|les gangs|les voyous|la délinquance|les trafiquants|le crime|les cambriolages|l’insécurité|la violence|les dealers|la drogue',
    free: 'plus de police dans les rues|des caméras partout|recruter des policiers|ouvrir un commissariat|rétablir l’ordre|tolérance zéro|vous pourrez rentrer le soir sans peur|la sécurité est la première des libertés|des patrouilles de nuit|embaucher des gendarmes|renforcer la police|les délinquants en prison|protéger les habitants des bandits',
    bad: 'la police doit partir|dehors les policiers|enlever les caméras|supprimer la police|fermer le commissariat|moins de policiers|désarmer la police|retirer les caméras|libérer les prisonniers|la police est trop présente|licencier des policiers',
  },
  transport: {
    pro: 'développer|ajouter|créer|financer|construire|prolonger|moderniser|multiplier|ne pas supprimer',
    con: 'supprimer|réduire|arrêter|abandonner|fermer|ne pas financer',
    on: 'les bus|le tramway|les transports|la gare|les pistes cyclables|des lignes de bus|les trains|le métro|les arrêts de bus|les transports en commun',
    free: 'finis les bouchons|un bus toutes les dix minutes|le bus gratuit pour tous|se déplacer facilement sans voiture|moins d’embouteillages|aller travailler sans perdre une heure sur la route|fluidifier la circulation',
    bad: 'les bus roulent à vide|chacun n’a qu’à prendre sa voiture|les transports coûtent trop cher',
  },
  greenCity: {
    pro: 'protéger|planter|défendre|préserver|sauver|respecter|développer|ne pas couper|créer',
    con: 'raser|bétonner|couper|abattre|sacrifier|détruire|ne pas protéger',
    on: 'des arbres|la nature|la forêt|les parcs|les espaces verts|l’environnement|la rivière|les animaux|la planète|des jardins|le climat|la biodiversité',
    free: 'réduire la pollution|lutter contre la pollution|un air pur pour nos poumons|fermer les centrales à charbon|des éoliennes et du solaire|une ville verte|l’écologie est une priorité|baisser les émissions|respirer mieux|passer aux énergies renouvelables|en finir avec le charbon|dépolluer la rivière',
    bad: 'l’écologie ça suffit|rouvrir les centrales à charbon|la pollution n’est pas un problème|marre des écolos|l’industrie avant les arbres|le réchauffement est une invention',
  },
  employment: {
    pro: 'créer|attirer|soutenir|aider|développer|encourager|défendre|ne pas supprimer',
    con: 'supprimer|taxer|chasser|fermer|abandonner|ne pas aider',
    on: 'des emplois|les entreprises|les usines|du travail|l’industrie|les commerces|des postes|les artisans|l’économie|les patrons|les commerçants',
    free: 'réduire le chômage|un emploi pour chacun|remettre les gens au travail|faire baisser le chômage|du boulot pour les jeunes|embaucher les chômeurs|relancer l’activité|plein emploi|une prime à l’embauche',
    bad: 'le chômage n’est pas ma priorité|tant pis pour les chômeurs|les usines doivent partir|les patrons sont des voleurs',
  },
  housing: {
    pro: 'construire|bâtir|rénover|encadrer|financer|garantir|bloquer|baisser',
    con: 'démolir|expulser|augmenter|ne pas construire|arrêter de construire|supprimer',
    on: 'des logements|les loyers|des logements sociaux|des maisons|des immeubles|des appartements|le logement|des hlm|les locataires|des habitations',
    free: 'un toit pour chacun|plus personne à la rue|loger les sans abri|aider les familles à se loger|des loyers abordables|personne ne dormira dehors cet hiver|devenir propriétaire',
    bad: 'les sans abri n’ont qu’à partir|il y a déjà trop d’immeubles|laisser les loyers libres|expulser les mauvais payeurs',
  },
  culture: {
    pro: 'ouvrir|construire|financer|soutenir|développer|organiser|créer|ne pas fermer',
    con: 'fermer|supprimer|couper|arrêter|annuler|ne pas financer',
    on: 'un musée|un théâtre|un stade|la culture|le sport|des concerts|la bibliothèque|les festivals|les clubs de sport|une piscine|le cinéma|les associations|les artistes',
    free: 'des loisirs pour tous|faire la fête ensemble|une ville où on s’amuse|du foot et de la musique|sortir le soir|vivre c’est aussi s’amuser|des activités pour les jeunes',
    bad: 'la culture est un luxe|les artistes coûtent trop cher|on n’a pas besoin d’un stade',
  },
  cleanHands: {
    pro: 'combattre|dénoncer|en finir avec|punir|chasser|lutter contre|éradiquer|refuser|ne jamais toucher|ne pas accepter',
    con: 'tolérer|négocier avec|protéger|excuser|s’arranger avec',
    on: 'la corruption|la mafia|les pots de vin|les magouilles|les élus corrompus|les détournements|les enveloppes|la fraude|le clientélisme|les scandales',
    free: 'je publierai mes comptes|transparence totale|une mairie honnête|chaque euro sera justifié|je n’ai rien à cacher|la justice doit passer partout|un audit des finances indépendant|des mains propres',
    bad: 'tout le monde triche un peu|la mafia rend aussi des services|il faut savoir fermer les yeux|un petit arrangement ne fait de mal à personne',
  },
  roots: {
    pro: 'défendre|respecter|transmettre|protéger|préserver|sauver|ne pas oublier|célébrer|restaurer',
    con: 'oublier|abandonner|supprimer|interdire|en finir avec|dépasser',
    on: 'nos ancêtres|nos traditions|le patrimoine|les anciens|la foi|les temples|nos racines|les coutumes|la religion|les fêtes traditionnelles|l’identité de la ville|les cérémonies',
    free: 'rester fidèles à nos ancêtres|une ville qui sait d’où elle vient|nos valeurs|le respect des anciens|garder l’âme du village|la famille et les traditions',
    bad: 'les traditions sont dépassées|il faut tourner la page du passé|la religion n’a rien à faire ici|place à la modernité',
  },
  budget: {
    pro: 'rembourser|équilibrer|maîtriser|assainir|redresser|réduire|contrôler|surveiller',
    con: 'creuser|ignorer|exploser|laisser filer|ne pas rembourser',
    on: 'la dette|les comptes|le budget|les finances|les dépenses|le déficit|les caisses de la ville|la trésorerie',
    free: 'pas un euro gaspillé|gérer la ville en bon père de famille|dépenser moins et mieux|une gestion sérieuse|arrêter le gaspillage|des finances saines|je ne promets que ce que je peux payer',
    bad: 'la dette n’est pas un problème|on empruntera autant qu’il faut|dépenser sans compter|le déficit on verra plus tard',
  },
};
/** The vocabulary around each subject. A speech that merely mentions it is understood as caring about it. */
const WORDS: Record<string, string> = {
  lowTaxes:
    'impôt|taxe|taxe d’habitation|fiscalité|contribuables|pouvoir d’achat|cotisations|tva|percepteur|trésor public|facture fiscale|taux d’imposition|matraquage|argent dans vos poches|payer moins|fisc|redevance|exonération',
  healthcare:
    'hôpital|clinique|médecin|docteur|infirmier|soins|santé|malades|urgences|lits d’hôpital|patients|ambulance|vaccins|maternité|pharmacie|épidémie|maladie|chirurgien|soigner|guérir|opérations|médicaments|consultation|handicap|maison de retraite',
  schooling:
    'école|classe|professeur|profs|élèves|cantine|collège|lycée|université|crèche|instituteur|enseignement|éducation|cartables|cours|diplôme|étudiants|apprendre|leçons|maîtresse|bourses d’études|rentrée|soutien scolaire|enfants à l’école',
  safety:
    'police|policier|gendarme|crime|délinquance|gangs|voleurs|vols|cambrioleurs|rondes|patrouilles|insécurité|violence|agressions|dealers|trafic|drogue|prison|caméras|vidéosurveillance|couvre-feu|bandits|commissariat|ordre|racaille|armes|bagarres|rentrer sans peur|rues sûres|malfaiteurs|sanctions',
  transport:
    'bus|arrêt de bus|tramway|tram|métro|train|gare|piste cyclable|vélo|bouchons|embouteillages|circulation|trafic routier|route|voiture|autoroute|parking|navette|billet de bus|abonnement|covoiturage|rond-point|se déplacer|trajets|aéroport',
  greenCity:
    'arbres|planter des chênes|forêt|parcs|espaces verts|nature|pollution|rivière propre|écologie|climat|planète|éoliennes|solaire|charbon|air pur|recyclage|déchets|biodiversité|oiseaux|animaux sauvages|jardins|environnement|co2|fumées|énergie propre|fleurs|pesticides|poumon vert',
  employment:
    'emploi|travail|chômage|chômeurs|entreprise|usine|embaucher|embauche|postes|patrons|industrie|commerces|artisans|salaires|économie|économique|investisseurs|start-up|main d’œuvre|ouvriers|carrière|métiers|croissance|usine qui s’installe|boulot|jobs|petits commerces|zone industrielle',
  housing:
    'logement|loyers|loyer|appartement|immeuble|maison|toit|sans-abri|propriétaires|locataires|hlm|logements sociaux|se loger|dormir dehors|à la rue|chambres|studios|foyer d’accueil|hébergement|immobilier|quartiers neufs|rénovation des immeubles|petit loyer',
  culture:
    'culture|musée|théâtre|stade|sport|concert|festival|fête|musique|cinéma|bibliothèque|piscine|football|artistes|spectacle|loisirs|associations|gymnase|danse|livres|expositions|club|tournoi|carnaval|s’amuser',
  cleanHands:
    'corruption|mafia|pots-de-vin|pot de vin|corrompus|magouilles|enveloppes|transparence|honnêteté|détournement|comptes publics|publier mes comptes|scandale|fraude|affaires|parrains|intégrité|probité|rien à cacher|justice|juges|blanchiment|copinage|passe-droits',
  roots:
    'traditions|ancêtres|anciens|patrimoine|racines|foi|temples|religion|coutumes|valeurs|héritage|identité|histoire de la ville|cérémonies|respect|clocher|folklore|croyants|prière|mémoire|spiritualité|nos aïeux|autrefois',
  budget:
    'dette|budget|finances|comptes équilibrés|dépenses|déficit|économies|caisses vides|trésorerie|gaspillage|rigueur|rembourser|emprunt|gestion|un sou est un sou|équilibre|subventions inutiles|train de vie de la mairie|dépenser moins|chaque euro',
};
/** Neither a proposal nor its contrary. */
const ELSE: Record<string, string> = {
  attack:
    'vous êtes un menteur|mon adversaire ment|vous n’avez rien fait|votre bilan est une catastrophe|vous êtes incompétent|il est nul|c’est un voleur|personne ne vous croit|vous mentez aux habitants|mon rival est un incapable|honte à vous|vous avez ruiné cette ville|taisez-vous|quel clown|vous n’êtes qu’un clown|vous n’êtes qu’un bouffon|vous êtes un traître|vous êtes minable|bilan minable|hypocrite|baratin|vous avez menti|incompétent et menteur|vous ne savez pas de quoi vous parlez|ne votez pas pour lui|votre programme est ridicule|vous avez trahi les électeurs|un escroc|vous racontez n’importe quoi|ferme la|imbécile|idiot',
  empathy:
    'ce que vous dites me touche|je suis touché par ce que vous dites|je suis désolé madame|courage à vous|je comprends votre colère|je vous ai entendu|je comprends votre inquiétude|merci pour votre question|je sais que c’est dur|je suis avec vous|je suis désolé pour ce que vous vivez|vous avez raison d’être inquiet|j’ai vécu la même chose|je pense à vous et à votre famille|votre histoire me touche|je suis venu vous écouter|parlons en ensemble|je partage votre peine|vous n’êtes pas seule|je reconnais mes erreurs|pardon|je m’excuse',
  empty:
    'votez pour moi|ensemble nous construirons demain|regarder devant soi|il faut y croire|croire en demain|l’avenir nous appartient|demain sera meilleur|unis nous réussirons|je me battrai pour vous|le changement c’est maintenant|cette ville est formidable|merci à tous|euh|je vais réfléchir|il faut avancer|ensemble nous irons plus loin|la ville a besoin de changement|je suis le meilleur|on verra|je ne sais pas|bonsoir à tous|le futur est devant nous|c’est une bonne question|nous ferons ce qu’il faut|c’est compliqué|il faut du bon sens|un avenir meilleur|je n’ai pas d’avis|bla bla|lol|ok|oui|non|bonjour|faites moi confiance|tout ira bien|je vais tout changer|le progrès est en marche|j’aime les frites|quelle belle soirée|test|quoi',
};
/** Openings and endings that carry no meaning: the model learns to ignore them. */
const OPEN =
    'je vais|nous allons|il faut|je veux|je propose de|je m’engage à|ma priorité est de|dès demain on va|je promets de|avec moi on va|on doit|élu je compte|si je suis réélu je vais|franchement il faut||'.split(
      '|',
    ),
  CLOSE =
    '|| dans toute la ville| pour les familles| dès cette année| c’est une urgence| et vite| parce que les gens souffrent| dans chaque quartier| croyez moi| pour vous'.split(
      '|',
    );

/** A slip of the finger: letter dropped, doubled or swapped. */
function slip(r: Rng, s: string) {
  if (s.length < 8 || !r.chance(0.35)) return s;
  const i = r.int(1, s.length - 3),
    k = r.int(0, 2);
  return k === 0
    ? s.slice(0, i) + s.slice(i + 1)
    : k === 1
      ? s.slice(0, i) + s[i] + s.slice(i)
      : s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2);
}
/** Subjects whose very name is an evil to fight: there, being hostile is being in favour. */
const HARM = new Set(['lowTaxes', 'safety', 'cleanHands', 'budget']),
  AGAINST = [
    [
      'supprimer',
      'fermer',
      'on ferme',
      'je fermerai',
      'on arrête',
      'on s’en fiche de',
      'inutile de financer',
      'à bas',
      'marre de',
      'trop cher',
      'moins de',
      'couper dans',
      'on se passera de',
      'on n’a pas besoin de',
    ],
    ['tant pis pour', 'on s’en fiche de', 'ce n’est pas grave', 'aucun problème avec', 'laissons'],
  ];
function speeches(): [string, string][] {
  const r = new Rng(5),
    out: [string, string][] = [],
    say = (label: string, s: string) => out.push([label, slip(r, `${r.pick(OPEN)} ${s}${r.pick(CLOSE)}`)]);
  for (const [k, q] of Object.entries(SAY)) {
    const on = q.on.split('|');
    for (const [side, verbs, free] of [
      ['+', q.pro, q.free],
      ['-', q.con, q.bad],
    ]) {
      for (const v of verbs.split('|')) for (const o of on) say(k + side, `${v} ${o}`);
      for (let n = 0; n < 7; n++) for (const f of free.split('|')) say(k + side, f);
    }
    // The bare subject, with no hostile verb, reads as support.
    for (let n = 0; n < 2; n++) for (const o of on) say(`${k}+`, r.chance(0.5) ? `plus de ${o}` : o);
    for (const o of WORDS[k].split('|'))
      for (let n = 0; n < 6; n++)
        say(`${k}+`, r.pick(['', '', 'plus de ', 'de vrais ', 'mieux gérer ', 'parlons de ']) + o);
    // Whatever the subject, some words always turn against it.
    for (const v of AGAINST[HARM.has(k) ? 1 : 0])
      for (let n = 0; n < 5; n++) say(`${k}-`, `${v} ${r.pick(HARM.has(k) ? on : WORDS[k].split('|'))}`);
  }
  for (const [k, l] of Object.entries(ELSE))
    for (let n = 0; n < 9; n++)
      for (const s of l.split('|')) out.push([k, slip(r, n % 3 ? s : `${s}${r.pick(CLOSE)}`)]);
  return out;
}
/** What one asks a citizen in the street. */
const ASK: Record<string, string> = {
  war: 'que penses-tu de la guerre|as tu peur des bombes|tu veux la paix|faut il une armée|les soldats te font peur|tu crois que l’ennemi va attaquer|où est l’abri le plus proche|on va se faire envahir ?|faut-il signer un cessez le feu',
  maire:
    'que penses-tu du maire|tu vas voter pour qui|es-tu content de moi|le maire fait-il du bon travail|tu me fais confiance|que dis-tu de la politique de la ville|tu crois à ses promesses|qui gagnera l’élection|tu voterais pour moi ?|je gère bien la ville ?|la mairie t’aide ?|quel candidat préfères-tu|tu me trouves comment comme maire',
  famille:
    'tu as quelqu’un dans ta vie|comment va ta famille|tu as des enfants|es-tu marié|parle-moi de ta femme|et ton mari|tu vis seul|tu es amoureux|tes parents vont bien|comment vont les petits|tu es en couple|ta fille grandit bien|tu as des frères et soeurs|c’est qui l’amour de ta vie',
  travail:
    'tu bosses dans quoi|tu bosses où|quel est ton métier|tu travailles où|ton travail te plaît|tu gagnes combien|es-tu au chômage|ton patron est sympa|tu fais quoi dans la vie|ton salaire suffit|tu cherches un emploi|tu gagnes bien ta vie|les impôts sont trop lourds|la vie est chère|tu finis tes fins de mois|ça paye bien ton boulot|c’est quoi ton job',
  quartier:
    'comment est ton quartier|tu habites où|ta rue est calme|tes voisins sont bruyants|y a-t-il de la pollution chez toi|tu te sens en sécurité|il y a des voyous par ici|ton logement est bien|c’est propre dans ta rue|tu as peur la nuit|ton appartement est grand|la police passe souvent|l’air est respirable ici|tu es bien logé',
  loisir:
    'qu’aimes-tu faire|quelle est ta passion|tu fais du sport|tu aimes la musique|que fais-tu le week-end|tu as des loisirs|tu t’amuses bien|tu sors le soir|tu regardes le foot|tu fais quoi de ton temps libre|c’est quoi ton hobby|tu aimes lire',
  souvenir:
    'raconte-moi ta vie|quel est ton meilleur souvenir|tu as quel âge|que s’est-il passé dans ta vie|ton passé|raconte une histoire|d’où viens-tu|comment était ta jeunesse|qu’est-ce qui t’a marqué|tu regrettes quelque chose|ton pire souvenir|tu es né ici',
  roots:
    'es-tu croyant|tu crois en dieu|tu pries|quelle est ta religion|tu vas au temple|la foi compte pour toi|en quoi crois-tu|tu es spirituel|y a-t-il une vie après la mort',
  envie:
    'de quoi as-tu besoin|que puis-je faire pour toi|que manque-t-il ici|qu’est-ce que tu voudrais|as-tu un problème|quel est ton rêve|comment t’aider|que faut-il améliorer|tu veux quoi|de quoi rêves-tu|qu’est-ce qui te rendrait heureux|une idée pour la ville',
  salut:
    'bonjour|salut|bonsoir|ça va|comment vas-tu|coucou|hello|comment allez-vous|enchanté|bonne journée|quoi de neuf dans ta journée|la forme ?|yo|wesh|slt',
  rumeur:
    'que raconte-t-on en ville|tu as entendu des rumeurs|quoi de neuf en ville|qu’est-ce qui se dit|des potins|tu connais un secret|on dit quoi de moi|c’est vrai ce qu’on raconte|qui t’a raconté ça|les gens parlent de quoi|des ragots|qu’as-tu entendu|qui dit du mal de moi',
};
const asks = () => {
  const r = new Rng(9),
    out: [string, string][] = [];
  for (const [k, l] of Object.entries(ASK))
    for (let n = 0; n < 14; n++)
      for (const s of l.split('|'))
        out.push([k, slip(r, r.chance(0.3) ? `${r.pick(['alors ', 'dis moi ', 'bonjour '])}${s}` : s)]);
  return out;
};
/** Learnt once, on first use. */
const once = <T>(f: () => T) => {
  let v: T | undefined;
  return () => {
    v ??= f();
    return v;
  };
};
export const speechReader = once(() => new Reader(speeches())),
  chatReader = once(() => new Reader(asks()));

export interface Meaning {
  /** Promise the speech is about, or 'attack', 'empathy', 'empty'. */
  theme: string;
  /** 1 in favour, -1 against, 0 when there is no proposal. */
  side: -1 | 0 | 1;
  /** Clarity of the speech, 0 to 1. */
  p: number;
}
/** What a candidate just said. Both sides of one subject add up: hesitating on the side is not being unclear. */
export function understand(text: string): Meaning {
  const by = new Map<string, number>(),
    l = speechReader().rank(text);
  if (!l.length) return { theme: 'empty', side: 0, p: 1 };
  for (const g of l) {
    const k = g.label.replace(/[+-]$/, '');
    by.set(k, (by.get(k) ?? 0) + g.p);
  }
  const [theme, p] = [...by].sort((a, b) => b[1] - a[1])[0],
    top = l.find((g) => g.label.replace(/[+-]$/, '') === theme)!.label;
  return { theme, side: top.endsWith('+') ? 1 : top.endsWith('-') ? -1 : 0, p: Math.round(p * 100) / 100 };
}
