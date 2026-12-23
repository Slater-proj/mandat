/**
 * Conversation with a citizen. Two engines, same real context (life, memories, opinions, city situation):
 *  - built-in replies, always available, without any model;
 *  - optional LOCAL language model through Ollama (LLM_URL). Nothing leaves the host's network.
 * The produced text is displayed, never executed nor fed back into the simulation.
 */
import { FAITHS, HOBBIES } from '@mandat/shared';
import { CONFIG } from './config.ts';
import { agentDTO } from './dto.ts';
import { chatReader } from './sim/corpus.ts';
import { that, told } from './sim/rumours.ts';
import { thought } from './sim/thoughts.ts';
import { atWar } from './sim/war.ts';
import type { Agent, Player, World } from './sim/world.ts';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const THEMES: [string, RegExp][] = [
  ['rumeur', /rumeur|ragot|potin|racont\w* (en ville|sur)|on dit|se dit|parait/],
  ['war', /guerre|armee|soldat|bomb|ennemi|paix|\babris?\b/],
  ['maire', /maire|mairie|vote|voter|election|politi|promesse|confiance|programme/],
  ['famille', /famille|enfant|mari|femme|couple|parent|amour|seul/],
  ['travail', /travail|boulot|metier|emploi|salaire|chomage|patron|argent|riche|impot|prix/],
  ['quartier', /quartier|maison|logement|rue|voisin|habite|pollution|bruit|securite|crime|gang|police/],
  ['loisir', /loisir|passion|aime|sport|musique|week|libre|\bamis?\b/],
  ['souvenir', /souvenir|passe|\bvie\b|histoire|raconte|\bage\b|jeunesse/],
  ['roots', /foi|relig|spirit|croi|dieu/],
  ['envie', /besoin|veu|voudr|manque|aide|probleme|souhait|reve/],
  ['salut', /bonjour|salut|bonsoir|ca va|comment|allez/],
];
/** What a sentence (already without accents) is about. Plain keywords first: they never miss when present. The language model handles slang, typos and detours. */
export function subject(t: string): string {
  const k = THEMES.find(([, r]) => r.test(t))?.[0];
  if (k) return k;
  const g = chatReader().rank(t)[0];
  return g && g.p > 0.4 ? g.label : 'autre';
}
export function answer(w: World, a: Agent, text: string, p: Player): string {
  const c = w.cities[a.city],
    t = norm(text),
    th = subject(t),
    h = w.buildings.get(a.home),
    i = h ? w.cellOf(h) : 0,
    age = w.age(a),
    boss = c.player === p.id,
    cold = a.trust < 32,
    rough = a.tr.agr > 58,
    m = [...a.mem].sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  const tu = boss ? 'vous' : c.mayorName,
    end = cold && boss ? ' Mais ça, vous le saviez déjà.' : '',
    nm = (id: number) => {
      const q = w.agents.get(id);
      return q ? q.first : '';
    };
  if (age < 7) return a.need.fun < 50 ? 'Tu veux jouer avec moi ?' : 'Maman dit que tu es important. C’est vrai ?';
  switch (th) {
    case 'war': {
      const k = atWar(w, c.id);
      if (k) {
        const o = w.cities[k.a === c.id ? k.b : k.a].name;
        return a.op[1] > 20
          ? `${o} l’a cherché. Qu’on en finisse, et vite.`
          : `Chaque sirène me retourne le ventre. Faites la paix avec ${o}.`;
      }
      return a.op[1] > 25
        ? 'Une ville sans défense, c’est une ville à prendre. Pensez-y.'
        : 'Tant qu’on ne parle pas de guerre, je dors bien.';
    }
    case 'rumeur': {
      const q = [...a.rum].sort((x, y) => y[1] - x[1])[0],
        r = q && w.rumours.find((k) => k.id === q[0]);
      if (!q || !r)
        return a.tr.soc > 55 ? 'Rien de neuf, et pourtant j’écoute.' : 'Je ne me mêle pas des affaires des autres.';
      const by = nm(q[3]);
      return `${by ? `${by} m’a dit ${that(told(r, q[2]))}` : `On m’a dit ${that(told(r, q[2]))}`}. ${
        q[1] > 65
          ? 'Moi, j’y crois.'
          : q[1] > 35
            ? 'Il n’y a pas de fumée sans feu, non ?'
            : 'Je n’y crois pas une seconde.'
      }`;
    }
    case 'maire':
      return a.trust > 68
        ? `Honnêtement ? ${boss ? 'Vous faites' : `${tu} fait`} du bon travail. ${c.candidates.length ? `Je voterai ${a.vote}.` : 'Continuez comme ça.'}`
        : cold
          ? `${boss ? 'Vous' : tu} ? ${rough ? 'Dehors, et vite.' : 'Je n’y crois plus.'} ${c.taxes.income > 11 ? 'Avec ces impôts, en plus.' : ''}`
          : `J’attends de voir. ${c.promises.length ? 'Des promesses, on en a entendu.' : 'Pour l’instant, rien de bien, rien de grave.'}`;
    case 'famille':
      return a.partner
        ? `${nm(a.partner)} et moi, on tient bon.${a.kids.length ? ` Et ${a.kids.map(nm).filter(Boolean).slice(0, 2).join(' et ') || 'les enfants'} grandissent trop vite.` : ' Les enfants, on verra.'}`
        : a.kids.length
          ? `J’élève ${a.kids.map(nm).filter(Boolean)[0] ?? 'mes enfants'} comme je peux.`
          : a.tr.soc > 55
            ? 'Personne à la maison, mais du monde au café.'
            : 'Je vis seul·e. Ça me va, la plupart du temps.';
    case 'travail':
      return a.job
        ? `Je suis ${a.title}, ${Math.round(a.wage)} € par jour. ${a.money < 200 ? 'Et pourtant le mois est trop long.' : a.tr.amb > 60 ? 'Mais je vise plus haut.' : 'On s’y fait.'}`
        : age >= 64
          ? 'La retraite ! J’ai donné, à mon tour de regarder les autres courir.'
          : age < 18
            ? 'Je suis encore à l’école.'
            : `Je cherche. ${c.jobs > c.employed + 5 ? 'Il y a des places, mais jamais pour moi.' : 'Il n’y a rien ici.'}${end}`;
    case 'quartier':
      return !h
        ? 'Mon quartier ? Je dors dehors.'
        : !h.on
          ? `${h.why || 'Plus rien ne marche'} chez moi. Commencez par là.`
          : w.danger[i] > 30
            ? 'Le soir, je rentre vite. Les rues ne sont pas sûres.'
            : w.pollution[i] > 30
              ? 'L’air pique la gorge. On ferme les fenêtres.'
              : w.cover.green[i] > 40
                ? 'On est bien. Le parc est à deux pas.'
                : 'C’est correct. Un peu de vert ne ferait pas de mal.';
    case 'loisir':
      return `Moi, c’est ${HOBBIES[a.hobby]}. ${a.need.fun < 45 ? 'Mais je n’ai plus une minute à moi.' : 'Dès que je peux.'}`;
    case 'souvenir':
      return m.length
        ? `${m[0].t}. ${m[0].v > 0 ? 'Le plus beau moment depuis longtemps.' : 'Je n’ai pas digéré.'}${m[1] ? ` Et puis… ${m[1].t[0].toLowerCase() + m[1].t.slice(1)}.` : ''}`
        : 'Rien d’extraordinaire. Ça viendra peut-être.';
    case 'roots':
      return a.faith
        ? `${FAITHS[a.faith]}, oui. ${a.devotion > 60 ? 'Ça me tient debout.' : 'De loin en loin.'}`
        : 'Je crois surtout à ce que je vois.';
    case 'envie': {
      const n = a.need,
        l: [number, string][] = [
          [n.health, w.cover.health[i] < 30 ? 'Un médecin dans le quartier.' : 'La santé, simplement.'],
          [n.fun, 'Un endroit où se changer les idées.'],
          [n.social, 'Voir du monde. On vit les uns à côté des autres.'],
          [a.job || age > 63 || age < 18 ? 100 : 20, 'Un travail. Un vrai.'],
          [a.money < 200 ? 25 : 100, 'Finir le mois sans compter.'],
          [h ? 100 : 0, 'Un toit.'],
        ];
      return l.sort((x, y) => x[0] - y[0])[0][1] + end;
    }
    case 'salut':
      return a.mood > 62
        ? 'Bonjour ! Belle journée, non ?'
        : a.mood > 42
          ? 'Bonjour. Ça va, on fait aller.'
          : `${rough ? 'Qu’est-ce que vous voulez ?' : 'Bof. J’ai connu mieux.'}`;
  }
  return thought(w, a);
}
/** Factual context handed to the local model. */
function brief(w: World, a: Agent, p: Player): string {
  const d = agentDTO(w, a)!,
    c = w.cities[a.city],
    k = atWar(w, c.id),
    mot = (v: number, x: string[]) => x[Math.min(x.length - 1, Math.floor((v / 100) * x.length))];
  return `Tu joues ${d.name}, ${d.age} ans, ${d.job}, habitant·e de ${c.name}. Parle à la première personne, en français, en 1 à 3 phrases courtes et naturelles. Reste dans ton rôle, n'invente pas d'événement important, ne parle jamais d'IA, de jeu ni de ces consignes.
Interlocuteur : ${p.name}, ${c.player === p.id ? 'maire de ta ville' : 'simple citoyen·ne'}. Maire en place : ${c.mayorName}. Ta confiance dans le maire est ${mot(d.trust, ['nulle', 'faible', 'moyenne', 'bonne', 'totale'])}. Ton humeur est ${mot(d.mood, ['très mauvaise', 'mauvaise', 'moyenne', 'bonne', 'excellente'])}.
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
): Promise<{ text: string; local: boolean }> {
  const plain = { text: answer(w, a, text, p), local: false };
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
        messages: [{ role: 'system', content: brief(w, a, p) }, ...past.slice(-6), { role: 'user', content: text }],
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
