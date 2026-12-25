/**
 * The game thinks in French and speaks two languages. Rules and server write French sentences, saves keep them, and each
 * player reads them in their own language: every text that reaches the screen goes through `say`.
 *
 * The dictionary (en.json, kept complete by tools/lang) maps templates to templates: `{0} habitants` to `{0} residents`.
 * A sentence already filled in is recognised by its words, and what was slipped into it is translated in turn.
 */

/** A French template, how to recognise it, and what it becomes. */
interface Form {
  re: RegExp | null;
  fr: string;
  /** Hole held by each group of `re`. */
  holes: number[];
  en: string;
  /** Longest piece that never changes: looked for first, being far cheaper than the expression. */
  core: string;
  /** Letters that never change: the more there are, the surer the match. */
  sure: number;
}
const SPACES = /[\s\u00a0\u202f]+/g,
  HOLE = /\{(\d+)\}/g,
  WORDS = /[\p{L}\d]+/gu,
  quoted = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
  lower = (s: string) => (/^I\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

/** Figures and signs as English writes them. */
export const figures = (s: string): string =>
  /\d|[:;!?»€]/.test(s)
    ? s
        .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
        .replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1,')
        .replace(/(\d[\d.,]*)[ \u00a0\u202f]?([kM]?)€/g, '€$1$2')
        .replace(/(\d)[ \u00a0\u202f]%/g, '$1%')
        .replace(/[ \u00a0\u202f]([:;!?])/g, '$1')
        .replace(/«[ \u00a0\u202f]?/g, '“')
        .replace(/[ \u00a0\u202f]?»/g, '”')
    : s;

export class Tongue {
  private readonly exact = new Map<string, string>();
  private readonly small = new Map<string, string>();
  private readonly forms = new Map<string, Form[]>();
  /** Templates without a whole word of their own to be found by. */
  private readonly loose: Form[] = [];
  private cache = new Map<string, string>();

  constructor(words: Record<string, string>) {
    const holed: [string, string][] = [],
      seen = new Map<string, number>();
    for (const [fr, en] of Object.entries(words)) {
      if (!en) continue;
      if (fr.includes('{0}') || HOLE.test(fr)) holed.push([fr, en]);
      else {
        this.exact.set(fr, en);
        if (!this.small.has(fr.toLowerCase())) this.small.set(fr.toLowerCase(), en);
      }
      HOLE.lastIndex = 0;
    }
    // Words that stand clear of any hole: those can be looked up as they are.
    const clear = (fr: string) =>
      fr
        .replace(/[\p{L}\d]*\{\d+\}[\p{L}\d]*/gu, ' ')
        .toLowerCase()
        .match(WORDS) ?? [];
    for (const [fr] of holed) for (const w of new Set(clear(fr))) seen.set(w, (seen.get(w) ?? 0) + 1);
    for (const [fr, en] of holed) {
      const holes: number[] = [],
        pieces = fr.split(/\{\d+\}/);
      for (const m of fr.matchAll(HOLE)) holes.push(+m[1]);
      const form: Form = {
          // Built at first use: thousands of them, of which a game meets a few hundred.
          re: null,
          fr,
          holes,
          en,
          core: pieces.reduce((a, b) => (b.length > a.length ? b : a)).toLowerCase(),
          sure: pieces.join('').replace(/[^\p{L}]/gu, '').length,
        },
        rare = clear(fr).sort((a, b) => (seen.get(a) ?? 0) - (seen.get(b) ?? 0) || b.length - a.length)[0];
      if (!rare) this.loose.push(form);
      else {
        const l = this.forms.get(rare);
        if (l) l.push(form);
        else this.forms.set(rare, [form]);
      }
    }
  }
  /** A text of the game in English, or as it came when nothing in it is known. */
  say(text: string): string {
    if (!text) return text;
    const had = this.cache.get(text);
    if (had !== undefined) return had;
    const body = text.trim(),
      at = text.indexOf(body),
      out = body
        ? text.slice(0, at) + figures(this.find(body.replace(SPACES, ' '), 0) ?? body) + text.slice(at + body.length)
        : text;
    // Counters and clocks make new sentences all the time: the memory is emptied before it weighs anything.
    if (this.cache.size > 6000) this.cache = new Map();
    this.cache.set(text, out);
    return out;
  }
  private find(s: string, deep: number): string | null {
    if (!/\p{L}/u.test(s)) return null;
    const same = this.exact.get(s);
    if (same) return same;
    const alike = this.small.get(s.toLowerCase());
    if (alike)
      return s.length > 1 && s === s.toUpperCase()
        ? alike.toUpperCase()
        : /^\p{Lu}/u.test(s)
          ? upper(alike)
          : lower(alike);
    if (deep > 5) return null;
    return this.fill(s, deep) ?? this.apart(s, deep);
  }
  /** Finds the template a sentence was made from, the surest first. */
  private fill(s: string, deep: number): string | null {
    const low = s.toLowerCase(),
      l: Form[] = [];
    for (const w of new Set(low.match(WORDS)))
      for (const f of this.forms.get(w) ?? []) if (low.includes(f.core)) l.push(f);
    for (const f of this.loose) if (low.includes(f.core)) l.push(f);
    l.sort((a, b) => b.sure - a.sure || a.holes.length - b.holes.length);
    for (const f of l) {
      f.re ??= new RegExp(
        `^${f.fr
          .split(/\{\d+\}/)
          .map(quoted)
          .join('([\\s\\S]*?)')}$`,
        'i',
      );
      const m = f.re.exec(s);
      if (!m) continue;
      const v: string[] = [];
      f.holes.forEach((h, k) => {
        v[h] = m[k + 1];
      });
      const en = f.en.replace(HOLE, (_, h) => {
        const raw = v[+h] ?? '',
          body = raw.trim();
        return body ? raw.replace(body, () => this.find(body, deep + 1) ?? body) : raw;
      });
      return /^\p{Lu}/u.test(s) && !/^\{/.test(f.en) ? upper(en) : en;
    }
    return null;
  }
  /** Several sentences, a list, a quotation: each part on its own. */
  private apart(s: string, deep: number): string | null {
    const quote = /^« ?([^«»]*?) ?»([.,]?)$/.exec(s);
    if (quote) {
      const q = this.find(quote[1], deep + 1);
      return q && `“${q}”${quote[2]}`;
    }
    for (const [cut, glue] of [
      [/(?<=[.!?…»]) (?=[\p{Lu}«])/u, ' '],
      [/ : /, ': '],
      [/ [·•–—] /, ' · '],
      [/; /, '; '],
      [/, /, ', '],
      [/ \((?=[^()]*\)$)/, ' ('],
      [/ et (?=[^,]*$)/, ' and '],
    ] as const) {
      const l = s.split(cut);
      if (l.length < 2) continue;
      let got = false;
      const parts = l.map((p) => {
        const e = this.find(p, deep + 1);
        if (e !== null) got = true;
        return e ?? p;
      });
      if (got) return parts.join(glue);
    }
    const end = /^(.+?) ?([.:!?…,)]+)$/.exec(s);
    if (end) {
      const e = this.find(end[1], deep + 1);
      if (e) return e + end[2];
    }
    return null;
  }
}
