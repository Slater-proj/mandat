/**
 * Strategic council: a language model, near or far, asked once in a while where a city should go. It speaks to any server
 * that follows the "chat completions" format (Ollama, LM Studio, Groq, Gemini, Mistral, OpenRouter...).
 *
 * Four promises:
 *  - the game never waits for it and never needs it: the reasoning of sim/vision.ts answers first, always;
 *  - it decides nothing by itself: answers are checked, then go through `apply()` like the orders of a player;
 *  - only figures of the city leave the server. No player name, no city name, no conversation;
 *  - the key stays here: never logged, never sent to a browser, never sent in clear or through a redirection.
 */
import {
  AXES,
  AXIS_LABEL,
  type CounselDTO,
  type IdeaDTO,
  POLICIES,
  VISION_KEYS,
  VISIONS,
  type VisionId,
} from '@mandat/shared';
import { z } from 'zod';
import { CONFIG } from './config.ts';
import { apply } from './sim/commands.ts';
import { creditOf } from './sim/finance.ts';
import { declare, weigh } from './sim/vision.ts';
import { atWar, might } from './sim/war.ts';
import type { City, Persona, World } from './sim/world.ts';

const total = (o: Record<string, number>) => Math.round(Object.values(o).reduce((a, b) => a + b, 0)),
  /** One line of plain text: what a model writes ends up on the screen of every player. */
  line = (max: number) =>
    z
      .string()
      .transform((s) =>
        s
          .replace(/[\p{C}<>«»"]+/gu, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, max),
      )
      .pipe(z.string().min(3));
const Law = z.object({ id: z.string().max(24), on: z.boolean() });
const Choice = z.object({ direction: z.enum(VISION_KEYS), discours: line(170), loi: Law.nullish().catch(null) });
const Advice = z.object({
  analyse: line(420),
  idees: z
    .array(
      z.object({
        titre: line(70),
        pourquoi: line(220),
        loi: Law.nullish().catch(null),
        impot: z.number().min(0).max(20).nullish().catch(null),
      }),
    )
    .max(8)
    .transform((l) => l.slice(0, 3)),
});

/** A note with its meaning: small models misread bare numbers, and called a crime rate of 3 "high". */
const note = (v: number, good = true) => {
  const n = Math.round(v),
    k = good ? 100 - n : n;
  return `${n}/100, ${k < 20 ? 'très bon' : k < 40 ? 'bon' : k < 60 ? 'moyen' : k < 80 ? 'mauvais' : 'très mauvais'}`;
};
/** The city in figures. This is all that ever leaves the server. */
export function digest(w: World, c: City): string {
  const foe = w.cities.filter((o) => o.founded && o.id !== c.id).map((o) => Math.round(might(w, o.id)));
  return JSON.stringify({
    habitants: c.pop,
    sans_abri: c.homeless,
    humeur: note(c.mood),
    confiance: note(c.trust),
    criminalite: note(c.crime, false),
    gangs: c.gangs.length,
    pollution: note(c.pollution, false),
    riviere: note(c.river),
    couverture_services: Object.fromEntries(Object.entries(c.cover).map(([k, v]) => [k, note(v ?? 0)])),
    caisse: Math.round(c.money),
    recettes_par_jour: total(c.income),
    depenses_par_jour: total(c.expense),
    dette: creditOf(w, c).debt,
    note: creditOf(w, c).note,
    impots: { revenu: c.taxes.income, foncier: c.taxes.property, entreprises: c.taxes.business },
    en_guerre: atWar(w, c.id),
    force_armee: Math.round(might(w, c.id)),
    force_des_voisines: foe,
    lois_en_vigueur: c.policies,
  });
}
/** Names say enough: with their descriptions, a small model on a processor spent half a minute reading them. */
const laws = () =>
  Object.entries(POLICIES)
    .map(([k, d]) => `${k} (${d.name})`)
    .join(', ');
const RULES = `Tu conseilles un maire dans un jeu de gestion de ville. Ne parle que de problèmes visibles dans les chiffres donnés. Réponds en français, uniquement par un objet JSON valide, sans texte autour.`;

/** Character of a mayor in words, strongest convictions first. */
function temper(p: Persona): string {
  const l = AXES.filter((k) => Math.abs(p[k]) > 20)
    .sort((a, b) => Math.abs(p[b]) - Math.abs(p[a]))
    .map((k) => `${Math.abs(p[k]) > 55 ? 'très ' : ''}${AXIS_LABEL[k][p[k] > 0 ? 1 : 0].toLowerCase()}`);
  return l.join(', ') || 'modéré en tout';
}
/** First JSON object found in a reply: small models like to chat around it. */
export function parse(text: string): unknown {
  const s = text.replace(/<think>[\s\S]*?<\/think>/g, ''),
    a = s.indexOf('{'),
    b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try {
    return JSON.parse(s.slice(a, b + 1));
  } catch {
    return null;
  }
}
/** A key only travels encrypted, or stays on the local network. */
export function safeUrl(url: string, key: string): boolean {
  try {
    const u = new URL(url),
      // Numbers only: "10.example.com" is not a machine of the house.
      near =
        !u.hostname.includes('.') ||
        (/^[\d.]+$/.test(u.hostname) && /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(u.hostname));
    return u.protocol === 'https:' || (u.protocol === 'http:' && (near || !key));
  } catch {
    return false;
  }
}

export interface AdvisorConfig {
  url: string;
  key: string;
  model: string;
  timeout: number;
  /** Requests allowed per real day: free offers count them. */
  daily: number;
}
export class Advisor {
  private calls: number[] = [];
  private running = false;
  private restUntil = 0;
  private json = true;
  private last = '';
  answered = 0;
  constructor(
    private cfg: AdvisorConfig = {
      url: CONFIG.aiUrl,
      key: CONFIG.aiKey,
      model: CONFIG.aiModel,
      timeout: CONFIG.aiTimeout,
      daily: CONFIG.aiDaily,
    },
    private log: (...a: unknown[]) => void = () => {},
  ) {
    if (cfg.url && !this.on)
      log(
        'Conseil IA désactivé : AI_URL doit commencer par https:// (ou désigner une machine du réseau local), et AI_MODEL être rempli',
      );
  }
  get on() {
    return !!this.cfg.url && !!this.cfg.model && safeUrl(this.cfg.url, this.cfg.key);
  }
  /** For the administration console. The key is never part of it. */
  get status() {
    if (!this.on) return 'Conseil IA : raisonnement intégré (aucun modèle branché)';
    const rest = Math.ceil((this.restUntil - Date.now()) / 60000);
    return `Conseil IA : ${this.cfg.model} (${new URL(this.cfg.url).host}), ${this.used()}/${this.cfg.daily} demandes en 24 h, ${this.answered} réponses utiles${this.last ? `, dernier souci : ${this.last}` : ''}${rest > 0 ? `, en pause ${rest} min` : ''}`;
  }
  private used() {
    const since = Date.now() - 86400000;
    this.calls = this.calls.filter((t) => t > since);
    return this.calls.length;
  }
  /** Room for one more question? Mayors of the computer leave a third of the quota to players. */
  private ready(share = 1) {
    return this.on && !this.running && Date.now() > this.restUntil && this.used() < this.cfg.daily * share;
  }
  private async ask(system: string, user: string): Promise<unknown> {
    this.running = true;
    this.calls.push(Date.now());
    try {
      const send = () =>
        fetch(`${this.cfg.url.replace(/\/+$/, '')}/chat/completions`, {
          method: 'POST',
          // A redirection would carry the key to an unknown place.
          redirect: 'error',
          headers: {
            'content-type': 'application/json',
            ...(this.cfg.key ? { authorization: `Bearer ${this.cfg.key}` } : {}),
          },
          signal: AbortSignal.timeout(this.cfg.timeout * 1000),
          body: JSON.stringify({
            model: this.cfg.model,
            temperature: 0.6,
            max_tokens: 1200,
            ...(this.json ? { response_format: { type: 'json_object' } } : {}),
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: user },
            ],
          }),
        });
      let r = await send();
      if (r.status === 400 && this.json) {
        // Some servers do not know this option: ask again without it, and remember.
        this.json = false;
        this.calls.push(Date.now());
        r = await send();
      }
      if (!r.ok) {
        const wait = Number(r.headers.get('retry-after')) || (r.status === 429 ? 900 : r.status < 500 ? 3600 : 300);
        this.rest(`réponse ${r.status}`, Math.min(86400, wait));
        return null;
      }
      const body = (await r.json()) as { choices?: { message?: { content?: unknown } }[] };
      const out = parse(String(body.choices?.[0]?.message?.content ?? ''));
      if (!out) this.last = 'réponse illisible';
      return out;
    } catch (e) {
      const name = (e as Error).name;
      this.rest(name === 'TimeoutError' ? 'trop lent' : 'injoignable', 300);
      return null;
    } finally {
      this.running = false;
    }
  }
  private rest(why: string, seconds: number) {
    if (why !== this.last) this.log(`Conseil IA : ${why}, le raisonnement intégré prend le relais`);
    this.last = why;
    this.restUntil = Date.now() + seconds * 1000;
  }

  /** Called once a game day: refines the latest direction taken by a mayor of the computer. */
  async review(w: World, current: () => boolean): Promise<City | null> {
    if (!this.ready(0.67)) return null;
    const c = w.cities.find(
      (q) => q.founded && !q.player && q.vision.speech && !q.vision.ai && w.day - q.vision.since < 6,
    );
    if (!c) return null;
    const p = c.persona,
      since = c.vision.since,
      // Measured with a model of 3 billion parameters: left alone, it sends every mayor the same way. The game keeps the
      // three directions that make sense for this mayor and this town; the model settles between them, in its own words.
      l = weigh(w, c),
      open = [...VISION_KEYS].sort((a, b) => l[b] - l[a]).slice(0, 3);
    const raw = await this.ask(
      `${RULES}\nLe maire est un personnage de fiction. Choisis sa direction pour deux ans parmi les trois possibles, selon la situation ET ses convictions, puis fais-le parler avec caractère.\nLois possibles, id (nom) : ${laws()}.\nFormat : {"direction":"une des directions","discours":"une phrase de moins de 25 mots, dite par le maire, concrète, sans chiffre","loi":{"id":"id de loi","on":true} ou null}`,
      `Ce maire est ${temper(p)}.\nVille : ${digest(w, c)}\nDirections possibles : ${open.map((k) => `${k} = ${VISIONS[k][0]} (${VISIONS[k][1]}), urgence ${Math.max(0, Math.round(l[k]))}`).join(' ; ')}.`,
    );
    // The world went on meanwhile: another save, another mayor, another direction.
    if (!raw || !current() || c.player || c.vision.since !== since) return null;
    const a = Choice.safeParse(raw);
    if (!a.success || !open.includes(a.data.direction)) {
      this.last = 'réponse hors format';
      // Asked once, not every day until the next review.
      c.vision.ai = true;
      return null;
    }
    this.answered++;
    this.last = '';
    declare(w, c, a.data.direction, a.data.discours, true);
    const law = a.data.loi;
    if (law && Object.hasOwn(POLICIES, law.id) && c.policies.includes(law.id) !== law.on)
      apply(w, c, { k: 'policy', id: law.id, on: law.on });
    return c;
  }

  /** Advice to a player. Nothing is done: the player signs, or not. */
  async counsel(w: World, c: City, first?: (r: CounselDTO) => void): Promise<CounselDTO> {
    const own = builtin(w, c);
    if (!this.ready()) return own;
    // Something to read at once: the model may take a minute.
    first?.({ ...own, wait: true });
    const raw = await this.ask(
      `${RULES}\nDonne une analyse franche de la situation, puis trois idées, la plus utile d’abord. Quand une idée est une loi de la liste, donne son id. Quand c’est un impôt sur le revenu, donne le taux de 0 à 20.\nLois possibles, id (nom) : ${laws()}.\nFormat : {"analyse":"deux phrases","idees":[{"titre":"court","pourquoi":"une phrase","loi":{"id":"id","on":true} ou null,"impot":nombre ou null}]}`,
      `Ville : ${digest(w, c)}`,
    );
    const a = Advice.safeParse(raw);
    if (!raw || !a.success || !a.data.idees.length) return own;
    this.answered++;
    this.last = '';
    return {
      ok: true,
      text: a.data.analyse,
      by: this.cfg.model,
      ideas: a.data.idees.map(({ titre, pourquoi, loi, impot }) => {
        const idea: IdeaDTO = { title: titre, why: pourquoi };
        if (loi && Object.hasOwn(POLICIES, loi.id) && c.policies.includes(loi.id) !== loi.on) {
          idea.cmd = { k: 'policy', id: loi.id, on: loi.on };
          // Players read names, not identifiers.
          idea.title = POLICIES[loi.id].name;
        } else if (impot != null && Math.abs(impot - c.taxes.income) >= 0.5)
          idea.cmd = { k: 'tax', ...c.taxes, income: Math.round(impot * 2) / 2 };
        return idea;
      }),
    };
  }
}

/** What a good secretary general would say, without any model. */
export function builtin(w: World, c: City): CounselDTO {
  const l = weigh(w, c, { eco: 0, security: 0, social: 0, tradition: 0, liberty: 0, honest: 0, skill: 0 }),
    top = [...VISION_KEYS].sort((a, b) => l[b] - l[a]).slice(0, 3),
    law = (id: string) =>
      POLICIES[id] && !c.policies.includes(id) ? ({ k: 'policy', id, on: true } as const) : undefined,
    gap = total(c.income) - total(c.expense),
    n = (v: number) => Math.round(v).toLocaleString('fr-FR');
  const say: Record<VisionId, () => IdeaDTO> = {
    grow: () => ({
      title: c.homeless ? 'Loger ceux qui attendent' : 'Ouvrir de nouveaux terrains',
      why: `${c.homeless ? `${c.homeless} personnes sans toit. ` : ''}Tracez des zones d’habitation le long d’une rue déjà raccordée à l’eau et au courant.`,
    }),
    green: () => ({
      title: 'Faire baisser la pollution',
      why: `L’air est à ${n(c.pollution)}/100. Le tri est la mesure la moins chère ; des arbres autour des usines aident aussi.`,
      cmd: law('recycling'),
    }),
    care: () => ({
      title: 'Rapprocher les services',
      why: `Soins : ${n(c.cover.health ?? 0)} % de la ville couverte, écoles : ${n(c.cover.edu ?? 0)} %. Construisez là où la carte des services est vide.`,
    }),
    order: () => ({
      title: 'Reprendre la rue',
      why: `Criminalité à ${n(c.crime)}/100${c.gangs.length ? `, ${c.gangs.length} gang${c.gangs.length > 1 ? 's' : ''}` : ''}. Un commissariat dans la zone rouge vaut mieux que deux au centre.`,
    }),
    trade: () => ({
      title: 'Créer des emplois',
      why: 'Trop d’adultes cherchent du travail. Ajoutez des commerces près des logements et des ateliers près de la gare.',
    }),
    arms: () => ({
      title: 'Ne pas rester sans défense',
      why: 'Une voisine est nettement mieux armée que vous. Une caserne et une alliance coûtent moins cher qu’une occupation.',
    }),
    save: () =>
      gap < 0 && c.taxes.income < 14
        ? {
            title: 'Combler le déficit',
            why: `Il manque ${n(-gap)} € par jour. Deux points d’impôt y aident ; la confiance baissera un peu.`,
            cmd: { k: 'tax', ...c.taxes, income: Math.min(20, c.taxes.income + 2) },
          }
        : {
            title: 'Rembourser avant de bâtir',
            why: `Votre note est ${creditOf(w, c).note}. Chaque emprunt soldé la relève et fait baisser le taux du suivant.`,
          },
  };
  return {
    ok: true,
    text: `${n(c.pop)} habitants, ${n(c.trust)} % de confiance, ${gap < 0 ? `un déficit de ${n(-gap)}` : `un excédent de ${n(gap)}`} € par jour. ${VISIONS[top[0]][1]}`,
    ideas: top.map((k) => say[k]()),
    by: '',
  };
}
