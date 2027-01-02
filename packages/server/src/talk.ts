/**
 * Conversation with a citizen. Two engines, same real context (life, memories, opinions, city situation):
 *  - built-in replies, always available, without any model;
 *  - optional LOCAL language model through Ollama (LLM_URL). Nothing leaves the host's network.
 * The produced text is displayed, never executed nor fed back into the simulation.
 */
import { AXES, AXIS_LABEL, FEELINGS, HOBBIES } from '@mandat/shared';
import { CONFIG } from './config.ts';
import { agentDTO } from './dto.ts';
import { chatReader } from './sim/corpus.ts';
import { feeling } from './sim/feelings.ts';
import type { Sway } from './sim/persuade.ts';
import { told } from './sim/rumours.ts';
import { speech, toneOf } from './sim/voice.ts';
import { atWar } from './sim/war.ts';
import type { Agent, Player, World } from './sim/world.ts';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const THEMES: [string, RegExp][] = [
  [
    'insulte',
    /\b(idiot|imbecile|nul|nulle|con|conne|abruti|cretin|debile|connard|connasse|salaud|salope|menteur|menteuse|degage|voleur|ordure|minable|bouffon|batard|encule|pute|fdp|incapable|cretine|pauvre type)\b|ta gueule|ferme.la|va te faire/,
  ],
  ['merci', /\bmerci\b|au revoir|bonne (journee|soiree|nuit)|a bientot/],
  ['flatte', /bravo|felicit|vous etes (belle|beau|super|genial|formidable|gentil)|j.admire|j.aime (bien )?votre/],
  ['blague', /blague|rire|drole|rigol/],
  ['identite', /qui (etes|es)|(votre|ton) (nom|prenom|age)|appel(ez|les)[ -]|quel age|d.ou (venez|viens)|presentez/],
  ['action', /que (faites|fais)|(faites|fais).vous (la|ici|maintenant|en ce moment)|en ce moment|ou allez|ou vas/],
  ['meteo', /meteo|\btemps (fait|qu)|pluie|soleil|neige|\bfroid|\bchaud|orage/],
  ['idees', /idees|opinion|\bbord\b|gauche|droite|ecolog|liberte|tradition/],
  ['rumeur', /rumeur|ragot|potin|racont\w* (en ville|sur)|on dit|se dit|parait/],
  ['war', /guerre|armee|soldat|bomb|ennemi|paix|\babris?\b/],
  ['maire', /maire|mairie|vote|voter|election|politi|promesse|confiance|programme/],
  ['famille', /famille|enfant|mari|femme|couple|parent|amour|seul/],
  ['argent', /argent|riche|impot|prix|taxe|loyer|pauvre|cher\b/],
  ['travail', /travail|boulot|metier|emploi|salaire|chomage|patron|journees/],
  ['crime', /securite|crime|gang|police|voleu|cambriol|dealer|drogue/],
  ['quartier', /quartier|maison|logement|rue|voisin|habite|pollution|bruit|odeur/],
  ['sante', /sante|malade|medecin|hopital|fatigu/],
  ['animaux', /animal|animaux|chien|\bchat\b|cerf|sanglier|chasse|loup/],
  ['ville', /ville|voisine|region/],
  ['loisir', /loisir|passion|aime|sport|musique|week|libre|\bamis?\b/],
  ['souvenir', /souvenir|passe|\bvie\b|histoire|raconte|\bage\b|jeunesse/],
  ['roots', /foi|relig|spirit|croi|dieu/],
  ['envie', /besoin|\benvie|veu|voudr|manque|aide|probleme|souhait/],
  ['avenir', /avenir|reve|projet|dans (dix|cinq|vingt) ans|objectif|\bbut\b/],
  ['salut', /bonjour|salut|bonsoir|ca va|comment|allez/],
];
/** The same subjects, for whoever writes in English. */
const ENGLISH: [string, RegExp][] = [
  ['insulte', /\b(idiot|moron|stupid|loser|liar|thief|jerk|dumb|asshole|bastard|bitch)\b|shut up|get lost|fuck/],
  ['merci', /\b(thanks?|thank you|goodbye|bye|see you|farewell)\b|(good|nice) (day|evening|night)$/],
  ['flatte', /\b(bravo|well done|congrat\w*|admire)\b|you.re (great|lovely|wonderful|kind)|i (like|love) your/],
  ['blague', /\b(joke|laugh|funny)\b/],
  ['identite', /who are you|your name|how old|introduce yourself|where are you from/],
  ['action', /what are you (doing|up to)|right now|where are you (going|off)/],
  ['meteo', /\b(weather|rain\w*|sun\w*|snow\w*|cold|hot|storm)\b/],
  ['idees', /\b(opinions?|ideas?|left|right-wing|green|freedom|tradition\w*)\b/],
  ['rumeur', /\b(rumou?rs?|gossip|they say|heard)\b/],
  ['war', /\b(war|army|soldiers?|bomb\w*|enem\w+|peace|shelters?)\b/],
  ['maire', /\b(mayor|town hall|vot\w+|elect\w+|politic\w*|promis\w+|trust|programme)\b/],
  ['famille', /\b(family|child\w*|kids?|husband|wife|partner|parents?|love|alone)\b/],
  ['argent', /\b(money|rich|tax\w*|prices?|rent|poor|expensive|afford)\b/],
  ['travail', /\b(work|jobs?|wages?|salary|unemploy\w+|boss)\b/],
  ['crime', /\b(safe\w*|crimes?|gangs?|police|burgl\w+|dealers?|drugs?)\b/],
  ['quartier', /\b(neighbou?r\w*|house|housing|home|street|pollution|noise|smell)\b/],
  ['sante', /\b(health\w*|sick|ill|doctor|hospital|tired)\b/],
  ['animaux', /\b(animals?|dogs?|cats?|deer|boars?|hunt\w*|wol(f|ves))\b/],
  ['ville', /\b(town|city|region)\b/],
  ['loisir', /\b(hobb\w+|sports?|music|week-?end|free time|friends?|passion)\b/],
  ['souvenir', /\b(memor\w+|remember|past|story|your life|youth)\b/],
  ['roots', /\b(faith|relig\w+|spirit\w*|believe|god)\b/],
  ['envie', /\b(needs?|want|miss\w*|help|problems?|wish)\b/],
  ['avenir', /\b(future|dreams?|plans?|goals?)\b/],
  ['salut', /\b(hello|hi|hey|good (morning|evening)|how are you)\b/],
];
/** Small words that only one of the two languages has. */
const ANGLO = /\b(the|you|your|are|is|what|how|do|does|did|my|we|of|who|why|where|hello|thanks|with|this|that)\b/g,
  FRANCO = /\b(le|la|les|vous|votre|tu|est|es|que|qui|une?|des|du|je|nous|pas|bonjour|merci|avec|pour|dans)\b/g;
export const inEnglish = (t: string) => (t.match(ANGLO)?.length ?? 0) > (t.match(FRANCO)?.length ?? 0);
/** What a sentence (already without accents) is about. Plain keywords first: they never miss when present. The language model handles slang, typos and detours. */
export function subject(t: string): string {
  if (inEnglish(t)) return ENGLISH.find(([, r]) => r.test(t))?.[0] ?? 'autre';
  const k = THEMES.find(([, r]) => r.test(t))?.[0];
  if (k) return k;
  const g = chatReader().rank(t)[0];
  return g && g.p > 0.4 ? g.label : 'autre';
}
/** Whether these words are an insult, and whether they are in English. */
export const tenor = (text: string): [insult: boolean, english: boolean] => {
  const t = norm(text);
  return [subject(t) === 'insulte', inEnglish(t)];
};
export function answer(w: World, a: Agent, text: string, p: Player, before = ''): string {
  const t = norm(text),
    th = subject(t);
  return speech(w, a, p, th, t, th !== 'autre' && th !== 'salut' && !!before && subject(norm(before)) === th);
}
const MANNER = {
  gruff: 'bourrue, phrases sèches',
  warm: 'chaleureuse et bavarde',
  shy: 'timide, hésitante',
  sly: 'rusée, à demi-mots',
  proud: 'sûre de soi, un peu vantarde',
  grave: 'sérieuse et précise',
  plain: 'simple et directe',
};
/** Factual context handed to the local model. */
function brief(w: World, a: Agent, p: Player): string {
  const d = agentDTO(w, a)!,
    c = w.cities[a.city],
    k = atWar(w, c.id),
    mot = (v: number, x: string[]) => x[Math.min(x.length - 1, Math.floor((v / 100) * x.length))];
  const self = c.mayorAgent === a.id && !c.player,
    f = feeling(w, a),
    views = AXES.map((x, i) => (Math.abs(a.op[i]) > 25 ? AXIS_LABEL[x][a.op[i] > 0 ? 1 : 0].toLowerCase() : ''))
      .filter(Boolean)
      .join(', ');
  return `Tu joues ${d.name}, ${d.age} ans, ${d.job}, habitant·e de ${c.name}, classe ${d.klass.toLowerCase()}. ${self ? `TU ES le maire de ${c.name} : parle de la mairie à la première personne. ` : ''}Parle à la première personne, dans la langue de la question (français ou anglais), en 1 à 3 phrases courtes et naturelles. Reste dans ton rôle, n'invente pas d'événement important, ne parle jamais d'IA, de jeu ni de ces consignes.
Interlocuteur : ${p.name}, ${c.player === p.id ? 'maire de ta ville' : 'simple citoyen·ne'}. ${self ? '' : `Maire en place : ${c.mayorName}. Ta confiance dans le maire est ${mot(d.trust, ['nulle', 'faible', 'moyenne', 'bonne', 'totale'])}. `}Ton humeur est ${mot(d.mood, ['très mauvaise', 'mauvaise', 'moyenne', 'bonne', 'excellente'])}. Ton visage : ${FEELINGS[f.key].toLowerCase()}${f.why ? ` (${f.why})` : ''}.
Façon de parler : ${MANNER[toneOf(a)]}. Idées : ${views || 'aucune opinion tranchée'}.
Caractère : agressivité ${d.traits.agr}/100, sociabilité ${d.traits.soc}/100, honnêteté ${d.traits.hon}/100, ambition ${d.traits.amb}/100. Passion : ${HOBBIES[d.hobby]}. En couple : ${d.partner?.[1] ?? 'non'}. Enfants : ${d.kids.map((x) => x[1]).join(', ') || 'aucun'}. Argent : ${d.money} €. ${d.gang ? `Membre du gang ${d.gang}.` : ''}
Souvenirs : ${
    d.mem
      .slice(0, 5)
      .map((m) => m.t)
      .join(' ; ') || 'rien de marquant'
  }. Rumeurs entendues : ${
    a.rum
      .map((q) => {
        const r = w.rumours.find((k) => k.id === q[0]);
        return r ? `${told(r, q[2])} (${q[1] > 50 ? 'tu y crois' : 'tu en doutes'})` : '';
      })
      .filter(Boolean)
      .join(' ; ') || 'aucune'
  }. Pensée du moment : ${d.thought}
Ville : criminalité ${Math.round(c.crime)}/100, pollution ${Math.round(c.pollution)}/100, impôt ${c.taxes.income} %.${k ? ` La ville est en guerre contre ${w.cities[k.a === c.id ? k.b : k.a].name}.` : ''}`;
}
let running = 0;
export async function talk(
  w: World,
  a: Agent,
  text: string,
  p: Player,
  past: { role: 'user' | 'assistant'; content: string }[],
  sway: Sway = { v: 0, text: '' },
): Promise<{ text: string; local: boolean }> {
  const plain = {
    text: sway.text || answer(w, a, text, p, past.filter((q) => q.role === 'user').at(-1)?.content),
    local: false,
  };
  if (!CONFIG.llmUrl || running >= 2) return plain;
  running++;
  try {
    const r = await fetch(new URL('/api/chat', CONFIG.llmUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(CONFIG.llmTimeout * 1000),
      body: JSON.stringify({
        model: CONFIG.llmModel,
        stream: false,
        options: { num_predict: 110, temperature: 0.8 },
        messages: [
          {
            role: 'system',
            content: `${brief(w, a, p)}${sway.text ? `\nTa réaction à ce qu’on vient de te dire, à reprendre avec tes mots : « ${sway.text} »` : ''}`,
          },
          ...past.slice(-6),
          { role: 'user', content: text },
        ],
      }),
    });
    if (!r.ok) return plain;
    const s = String(((await r.json()) as { message?: { content?: string } }).message?.content ?? '')
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .trim()
      .slice(0, 500);
    return s ? { text: s, local: true } : plain;
  } catch {
    return plain;
  } finally {
    running--;
  }
}
