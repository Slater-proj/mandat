/**
 * The style sheet is one namespace: two parts of the interface that pick the same class break each other in silence, and a
 * class nobody wrote leaves a button that looks like plain text. Both happened; neither shows in any other test.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '../src'),
  UI = join(SRC, 'ui'),
  bare = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ''),
  sheets = [join(SRC, 'styles.css'), ...readdirSync(UI).flatMap((f) => (f.endsWith('.css') ? [join(UI, f)] : []))].map(
    (f) => bare(readFileSync(f, 'utf8')),
  );

/** Rules of the first level, outside of media queries: selector and declarations. */
function rules(css: string) {
  const out: [string, Record<string, string>][] = [];
  let depth = 0,
    head = '',
    body = '';
  for (const ch of css) {
    if (ch === '{') {
      if (depth++) body += ch;
    } else if (ch === '}') {
      if (--depth) body += ch;
      else {
        if (!head.trim().startsWith('@'))
          out.push([
            head.trim(),
            Object.fromEntries(
              body
                .split(';')
                .map((l) => l.split(':'))
                .filter((l) => l.length > 1)
                .map(([k, ...v]) => [k.trim(), v.join(':').trim()]),
            ),
          ]);
        head = body = '';
      }
    } else if (depth) body += ch;
    else if (ch === ';') head = '';
    else head += ch;
  }
  return out;
}

describe('feuille de style', () => {
  it('ne définit jamais deux fois la même classe de deux façons', () => {
    const seen = new Map<string, Record<string, string>>(),
      clash: string[] = [];
    for (const css of sheets)
      for (const [sel, own] of rules(css)) {
        if (!/^\.[\w-]+$/.test(sel)) continue;
        const old = seen.get(sel);
        if (old) for (const k in own) if (old[k] !== undefined && old[k] !== own[k]) clash.push(`${sel} { ${k} }`);
        seen.set(sel, { ...old, ...own });
      }
    expect(clash).toEqual([]);
  });
  it('connaît chaque classe que l’interface emploie', () => {
    const known = new Set(sheets.join('\n').match(/\.[a-zA-Z][\w-]*/g)),
      lost = readdirSync(UI)
        .filter((f) => f.endsWith('.tsx'))
        .flatMap((f) =>
          [...readFileSync(join(UI, f), 'utf8').matchAll(/<button[^>]*?class="([^"]+)"/g)].flatMap((m) =>
            m[1]
              .split(' ')
              .filter((c) => !known.has(`.${c}`))
              .map((c) => `${f} : ${c}`),
          ),
        );
    expect(lost).toEqual([]);
  });
  it('habille vraiment les grands boutons', () => {
    // `big` only means something inside the news, the menu and next to `link`.
    const l = readdirSync(UI).filter((f) => f.endsWith('.tsx') && f !== 'menu.tsx');
    for (const f of l) expect(readFileSync(join(UI, f), 'utf8'), f).not.toMatch(/<button[^>]*class="big"/);
  });
});
