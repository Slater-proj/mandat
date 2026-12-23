/**
 * A tiny language model that understands what players write, in French, typos included.
 *
 * Bag of hashed words, word pairs and character trigrams, fed to a softmax classifier: the fastText recipe without
 * its dependency. It learns its own corpus (`corpus.ts`) in a fraction of a second at first use, so no opaque weights
 * live in the repository. Fixed seed: the same sentence always means the same thing, which keeps the world replayable.
 */
import { Rng } from './rng.ts';

const DIM = 1 << 13,
  EPOCHS = 5,
  RATE = 0.35;
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9%€]+/g, ' ')
    .trim();
/** Words too common to carry meaning on their own. */
const DULL = new Set(
  'a ai as au aux avec avez c ce ces cette ci d dans de des du elle en est et etre eux il ils j je l la le les leur lui m ma mais me mes moi mon notre nos nous on ou par pour qu que qui s sa se ses si son sont sur t ta te tes toi ton tu un une va vais vos votre vous y tres bien plus tout tous toute toutes faut faire veux allons vont'.split(
    ' ',
  ),
);
const NO = new Set(['ne', 'n', 'pas', 'jamais', 'aucun', 'aucune', 'sans', 'ni']);
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % DIM;
};
/** Features of a sentence. Inside a negation words get a mark: "ne pas fermer" must not look like "fermer". */
export function features(text: string): number[] {
  const l = norm(text).split(' ').filter(Boolean),
    out = new Set<number>();
  let left = 0,
    prev = '';
  for (const word of l) {
    if (NO.has(word)) {
      left = 3;
      out.add(hash('!'));
      continue;
    }
    if (DULL.has(word)) continue;
    const w = left-- > 0 ? `!${word}` : word;
    // A plural or a feminine is the same word.
    const root = w.length > 4 ? w.replace(/(es|s|x|e)$/, '') : w;
    out.add(hash(`w${root}`));
    out.add(hash(`p${root.slice(0, w[0] === '!' ? 6 : 5)}`));
    if (prev) out.add(hash(`b${prev}_${root}`));
    prev = root;
    const p = `<${word}>`;
    for (let i = 0; i + 3 <= p.length; i++) out.add(hash(`c${w[0] === '!' ? '!' : ''}${p.slice(i, i + 3)}`));
  }
  return [...out];
}

export interface Guess {
  label: string;
  /** Confidence, 0 to 1. */
  p: number;
}
export class Reader {
  readonly labels: string[];
  private w: Float32Array;
  /** Learns pairs [label, sentence]. */
  constructor(corpus: [string, string][], seed = 11) {
    this.labels = [...new Set(corpus.map((c) => c[0]))];
    const n = this.labels.length,
      r = new Rng(seed),
      at = new Map(this.labels.map((l, i) => [l, i])),
      set = corpus.map(([l, t]) => ({ y: at.get(l)!, f: features(t) }));
    this.w = new Float32Array(DIM * n);
    for (let e = 0; e < EPOCHS; e++) {
      r.shuffle(set);
      const rate = RATE * (1 - e / EPOCHS);
      for (const { y, f } of set) {
        const p = this.soft(f),
          g = rate / Math.sqrt(f.length || 1);
        for (let k = 0; k < n; k++) {
          const d = g * ((k === y ? 1 : 0) - p[k]);
          for (const i of f) this.w[i * n + k] += d;
        }
      }
    }
  }
  private soft(f: number[]): number[] {
    const n = this.labels.length,
      s = new Array<number>(n).fill(0),
      z = 1 / Math.sqrt(f.length || 1);
    for (const i of f) for (let k = 0; k < n; k++) s[k] += this.w[i * n + k] * z;
    const m = Math.max(...s);
    let t = 0;
    for (let k = 0; k < n; k++) {
      s[k] = Math.exp(s[k] - m);
      t += s[k];
    }
    for (let k = 0; k < n; k++) s[k] /= t;
    return s;
  }
  /** Every label, most likely first. */
  rank(text: string): Guess[] {
    const f = features(text);
    if (!f.length) return [];
    return this.soft(f)
      .map((p, i) => ({ label: this.labels[i], p }))
      .sort((a, b) => b.p - a.p);
  }
}
