/** Language of the player: chosen in the settings, else that of the browser. French is what the game is written in. */
import { options, type VNode } from 'preact';
import type { Tongue } from './tongue.ts';

export type Lang = 'fr' | 'en';
let tongue: Tongue | null = null;
export const guess = (): Lang => (/^fr/i.test(navigator.language ?? 'fr') ? 'fr' : 'en');
export const lang = (): Lang => (tongue ? 'en' : 'fr');
/** A text as this player reads it. Whatever does not go through the interface (pictures, canvas) asks here. */
export const say = (s: string): string => (tongue ? tongue.say(s) : s);
export async function speak(l: Lang) {
  if (l === 'en') {
    const [{ Tongue }, { default: en }] = await Promise.all([import('./tongue.ts'), import('./en.json')]);
    tongue = new Tongue(en as Record<string, string>);
  } else tongue = null;
  document.documentElement.lang = l;
}

const READ = ['title', 'aria-label', 'aria-valuetext', 'placeholder', 'alt', 'label', 'aria-description'] as const;
/** Neighbouring pieces of text make one sentence: it is translated whole, and put where the first piece was. */
function sentences(l: unknown[]): unknown[] {
  let run: number[] = [];
  const out = [...l],
    end = () => {
      if (run.length) {
        const s = run.map((k) => l[k]).join(''),
          e = say(s);
        if (e !== s)
          run.forEach((k, n) => {
            out[k] = n ? null : e;
          });
      }
      run = [];
    };
  l.forEach((c, k) => {
    if (typeof c === 'string' || typeof c === 'number') run.push(k);
    // Nothing is drawn for these: they do not cut a sentence.
    else if (c !== null && c !== undefined && typeof c !== 'boolean') end();
  });
  end();
  return out;
}
const before = options.vnode;
options.vnode = (v: VNode) => {
  if (tongue && typeof v.type === 'string') {
    const p = v.props as Record<string, unknown>;
    // Words of the players themselves are theirs.
    if (p.translate !== false) {
      for (const k of READ) if (typeof p[k] === 'string') p[k] = say(p[k]);
      const c = p.children;
      if (typeof c === 'string') p.children = say(c);
      else if (Array.isArray(c)) p.children = sentences(c);
    }
  }
  before?.(v);
};
