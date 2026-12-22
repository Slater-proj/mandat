/**
 * Cerveaux neuronaux des habitants. Entièrement local, sans dépendance ni appel extérieur.
 *
 * Chaque ville possède un petit réseau (22 entrées, 16 neurones, 14 sorties) : sa « culture », c'est-à-dire ce que ses habitants
 * ont collectivement appris. Pour une situation donnée, il estime ce que chaque activité rapportera en bien-être, tout de suite
 * et ensuite. Il est livré pré-entraîné (`npm run entrainer`), puis continue d'apprendre pendant toute la partie (SARSA) :
 * à chaque décision, l'habitant compare ce qu'il espérait de la précédente et ce qu'il a vraiment vécu.
 * Par-dessus, chacun a ses habitudes personnelles : ce qui lui réussit mieux, ou moins bien, qu'aux autres.
 */
import { ADULT } from '@mandat/shared';
import type { Act, Agent, City, World } from './world.ts';
import { PRETRAINED } from './brain-weights.ts';

export const BRAIN_ACTS: Act[] = ['sleep', 'home', 'eat', 'shop', 'work', 'study', 'leisure', 'worship', 'social', 'clinic', 'protest', 'campaign', 'crime', 'shelter'];
export const IN = 22, HID = 16, OUT = BRAIN_ACTS.length, SIZE = IN * HID + HID + HID * OUT + OUT;
const INDEX = new Map(BRAIN_ACTS.map((a, i) => [a, i])), GAMMA = 0.8;
export const actIndex = (a: Act) => INDEX.get(a) ?? -1;
/** Réglages : gain = poids du réseau dans la décision, rate = vitesse d'apprentissage. Modifiés seulement par l'outil d'entraînement. */
export const BRAIN = { gain: 320, cap: 60, rate: 0.004, share: 0.35, habit: 1 };

export interface Brain { w: number[]; steps: number; /** erreur moyenne glissante de prédiction */ err: number }
export const newBrain = (): Brain => ({ w: [...PRETRAINED], steps: 0, err: 0.1 });
// Fonction d'activation sans fonction transcendante : résultat identique sur toutes les machines.
const act = (x: number) => x / (1 + (x < 0 ? -x : x));
/** Crime, manifestation, campagne : affaires de loyauté ou de conviction, pas de confort. Le réseau y pèse peu. */
const WILL = BRAIN_ACTS.map((a) => (a === 'crime' || a === 'protest' || a === 'campaign' || a === 'shelter' ? 0.12 : 1));
const hid = new Float64Array(HID), raw = new Float64Array(HID);

/** Estimation pour toutes les activités d'un coup : environ 600 multiplications. */
export function predict(b: Brain, f: ArrayLike<number>, out: Float64Array = new Float64Array(OUT)) {
  const w = b.w; let k = 0;
  for (let h = 0; h < HID; h++) { let s = w[IN * HID + h]; for (let i = 0; i < IN; i++) s += w[k++] * f[i]; raw[h] = s; hid[h] = act(s); }
  k = IN * HID + HID;
  for (let o = 0; o < OUT; o++) { let s = w[IN * HID + HID + HID * OUT + o]; for (let h = 0; h < HID; h++) s += w[k++] * hid[h]; out[o] = s; }
  return out;
}
/** Dernières estimations brutes : réutilisées par `reflect`, pour n'évaluer le réseau qu'une fois par décision. */
const last = new Float64Array(OUT);
/** Une seule sortie, en laissant les neurones cachés prêts pour l'apprentissage. */
function one(w: number[], f: ArrayLike<number>, a: number) {
  for (let h = 0, k = 0; h < HID; h++) { let s = w[IN * HID + h]; for (let i = 0; i < IN; i++) s += w[k++] * f[i]; raw[h] = s; hid[h] = act(s); }
  let s = w[IN * HID + HID + HID * OUT + a]; for (let h = 0, k = IN * HID + HID + a * HID; h < HID; h++) s += w[k++] * hid[h]; return s;
}
/** Un pas de gradient sur une seule activité. Renvoie l'erreur avant correction. */
export function learn(b: Brain, f: ArrayLike<number>, a: number, target: number, rate = BRAIN.rate): number {
  const e = Math.max(-1, Math.min(1, target - one(b.w, f, a))), w = b.w, base = IN * HID + HID + a * HID, g = rate * e;
  for (let h = 0; h < HID; h++) {
    const d = 1 + Math.abs(raw[h]), back = (g * w[base + h]) / (d * d);
    w[base + h] += g * hid[h]; w[IN * HID + h] += back;
    for (let i = 0, k = h * IN; i < IN; i++, k++) w[k] += back * f[i];
  }
  w[IN * HID + HID + HID * OUT + a] += g;
  b.steps++; b.err += (Math.abs(e) - b.err) * 0.0005;
  return e;
}
/** Bien-être ressenti, entre -1 et 0 : un seul besoin au plus bas pèse davantage que plusieurs petits manques. */
export function wellbeing(a: Agent) {
  const n = a.need, g = (v: number, k: number) => { const x = (100 - v) / 100; return x * x * k; };
  return -(g(n.energy, 0.24) + g(n.food, 0.24) + g(n.social, 0.16) + g(n.fun, 0.14) + g(n.health, 0.18) + (a.faith ? g(n.faith, 0.0006 * a.devotion) : 0));
}
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Ce que perçoit l'habitant, ramené entre -1 et 1. Arrondi, car conservé jusqu'à la prochaine décision. */
export function perceive(w: World, a: Agent, c: City, hour: number, weekend: boolean): number[] {
  const n = a.need, age = w.age(a), h = w.buildings.get(a.home), i = h ? w.cellOf(h) : -1, k = w.weather.kind, x = hour / 24;
  const l = [
    n.energy / 100, n.food / 100, n.social / 100, n.fun / 100, a.faith ? n.faith / 100 : 1, n.health / 100,
    // Heure en ondes triangulaires (matin/soir, jour/nuit).
    Math.abs(((x + 0.25) % 1) * 4 - 2) - 1, Math.abs(((x + 0.5) % 1) * 4 - 2) - 1, weekend ? 1 : 0,
    k === 'orage' || k === 'neige' ? 1 : k === 'pluie' || k === 'canicule' ? 0.5 : 0,
    age / 90, age < ADULT ? 1 : 0, Math.min(1, Math.max(-0.2, a.money / 4000)), a.job ? 1 : 0, a.mood / 100,
    a.tr.soc / 100, a.tr.con / 100, a.tr.agr / 100, i >= 0 ? w.danger[i] / 100 : 1, i >= 0 ? w.cover.leisure[i] / 100 : 0, a.partner ? 1 : 0, c.alert > w.tick ? 1 : 0,
  ];
  for (let j = 0; j < IN; j++) l[j] = r2(l[j]);
  return l;
}
/**
 * Avis du réseau sur chaque activité, centré sur la moyenne : positif = meilleure idée que d'habitude dans cette situation.
 * Borné, pour orienter les choix sans effacer les besoins vitaux ni les traits de caractère.
 */
export function advice(b: Brain, f: number[], a: Agent, out: Float64Array) {
  predict(b, f, last); let m = 0; for (let i = 0; i < OUT; i++) m += last[i]; m /= OUT;
  for (let i = 0; i < OUT; i++) out[i] = Math.max(-BRAIN.cap, Math.min(BRAIN.cap, (last[i] - m) * BRAIN.gain)) * WILL[i] + (a.hab[i] ?? 0) * BRAIN.habit;
  return out;
}
/** Tire la leçon de l'activité précédente. `next` : activité qui suit. À appeler juste après `advice`, dont on reprend les estimations. */
export function reflect(w: World, a: Agent, c: City, f: number[], next: number) {
  const k = actIndex(a.act), now = wellbeing(a);
  if (a.lf && k >= 0) {
    const gain = Math.max(-0.6, Math.min(0.6, now - a.lw + a.lr)), q = next >= 0 ? last[next] : 0, target = gain + GAMMA * q;
    const surprise = Math.max(-1, Math.min(1, target - a.lq));
    // L'habitude personnelle suit la surprise : « ça me réussit mieux que ne le dit la culture locale ».
    a.hab[k] = r2(Math.max(-9, Math.min(9, (a.hab[k] ?? 0) * 0.985 + surprise * 0.9)));
    if (w.rng.chance(BRAIN.share)) learn(c.brain, a.lf, k, target);
  }
  a.lf = f; a.lw = r2(now); a.lr = 0; a.lq = next >= 0 ? Math.round(last[next] * 1e4) / 1e4 : 0;
}
