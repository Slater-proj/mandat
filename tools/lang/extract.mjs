/**
 * Finds every French text the game may show, wherever it is written: rules, server and interface. A text with holes
 * becomes a template, `{0} habitants`, with one number per value slipped into it.
 *
 *   node tools/lang/extract.mjs            what has no English yet; exits with 1 if there is any
 *   node tools/lang/extract.mjs --all      every text, as JSON
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'rolldown/parseAst';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DIRS = ['packages/shared/src', 'packages/server/src', 'packages/client/src'];
/** Never on a player's screen: tools of the developer, the console of the server, the dictionary itself, bones. */
const SKIP = /\/(tools|lang)\/|\.d\.ts$|\/(audit|cli|gestures|index|lettering|mount)\.ts$|\/shaders?\//;
/** Attributes and fields that hold names for the machine, not words for people. */
const CODED = new Set(
  'class className style key id type href src for d fill stroke viewBox role rel target method points transform icon k t0 also lang font hue color col tint tone from cat kind tech shape'.split(
    ' ',
  ),
);
/** Fields whose value is always shown, even a single small word. */
const SHOWN = new Set(
  'name names desc label title text how gone note say hint sub effect does verb noun one many plural singular word words short long placeholder alt'.split(
    ' ',
  ),
);
const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );
/** What JSX makes of the line breaks of its source. */
const squeeze = (s) => {
  const l = s.split(/\r\n|\n|\r/);
  if (l.length === 1) return s;
  return l
    .map((x, i) => (i ? x.trimStart() : x))
    .map((x, i) => (i < l.length - 1 ? x.trimEnd() : x))
    .filter(Boolean)
    .join(' ');
};
const WORD = /\p{L}{2,}/u;
const french = (s, shown) => {
  const t = s.replace(/\{\d+\}/g, ' ').trim();
  if (!WORD.test(t)) return false;
  // The outline of an icon, a font.
  if (/^M[\d.]+ [\d.]+[ a-zA-Z]|px system-ui/.test(t)) return false;
  if (/^(url|hsl|rgba?|linear-gradient|radial-gradient|translate|scale|rotate|M|L)\(/.test(t)) return false;
  if (
    /[{}=]|(?<! );|gl_|vec[234]|\bfloat\b|https?:|^\.(?! )|^#|^\/|\/\/|=>|^data:|\.(png|glb|bin|jpg|webp|ts|js|json|css|tmp)\b/.test(
      t,
    )
  )
    return false;
  if (/[À-ÿœŒ’«»…]/.test(t)) return true;
  // Keys of the keyboard, fonts, bones.
  if (/^(Key[A-Z]|Digit\d|Numpad\w*|Arrow\w+|\d+ [\d.]+px .*|wss?|\w+-\w+-\w+)$/.test(t)) return false;
  if (/^[a-z][\w-]*( [a-z][\w-]*)*$/.test(t) && !shown) return false;
  if (/^[a-z]+[A-Z]\w*$|^[A-Z_\d]+$/.test(t) && !shown) return false;
  return shown || / /.test(t) || /^[A-Z][a-z]+/.test(t);
};
const strip = (n) => {
  while (n && /^(TSAsExpression|TSSatisfiesExpression|TSNonNullExpression|ParenthesizedExpression)$/.test(n.type))
    n = n.expression;
  return n;
};
const hasJsx = (n) => {
  if (!n || typeof n !== 'object') return false;
  if (Array.isArray(n)) return n.some(hasJsx);
  if (n.type === 'JSXElement' || n.type === 'JSXFragment') return true;
  return Object.entries(n).some(([k, v]) => k !== 'loc' && typeof v === 'object' && hasJsx(v));
};
/** Every text of one file, as [template, line]. */
export function scan(code, name) {
  const out = [],
    ast = parseAst(code, { lang: name.endsWith('x') ? 'tsx' : 'ts' }),
    line = (p) => code.slice(0, p).split('\n').length,
    put = (s, at, shown) => {
      const add = (raw) => {
        const t = raw.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
        if (french(t, shown)) out.push([t, line(at)]);
      };
      let k = Math.max(-1, ...[...s.matchAll(/\{(\d+)\}/g)].map((m) => +m[1]));
      // Stories have their own holes: `$old` for a name, `[old:Il|Elle]` for what agrees with it, `#`, `@`, `%` for towns.
      const t = s
        .replace(/\[\w+:([^\]]*)\]/g, (_, l) => {
          for (const w of l.split('|')) add(w);
          return `{${++k}}`;
        })
        .replace(/\$[a-z]{2,}/g, () => `{${++k}}`)
        .replace(/(?<![\d}&][\s\u00a0\u202f]?)(?<!\w)[#@$%](?![\w{])/g, () => `{${++k}}`);
      // Tables written as text: one entry per cell.
      for (const cell of t.split(/[|\n]/)) add(cell);
    };
  /** `a + b + c` and templates, as one text with holes; or null when it is something else. */
  const flat = (n) => {
    n = strip(n);
    if (n?.type === 'Literal' && typeof n.value === 'string') return [n.value];
    if (n?.type === 'TemplateLiteral')
      return n.quasis.flatMap((q, i) =>
        i < n.expressions.length ? [q.value.cooked, n.expressions[i]] : [q.value.cooked],
      );
    if (n?.type === 'BinaryExpression' && n.operator === '+') {
      const [a, b] = [flat(n.left), flat(n.right)];
      if (a || b) return [...(a ?? [n.left]), ...(b ?? [n.right])];
    }
    return null;
  };
  const text = (parts) => {
    let k = 0;
    return parts.map((p) => (typeof p === 'string' ? p : `{${k++}}`)).join('');
  };
  /** Are the attributes being read those of one of our components? */
  let component = false;
  const walk = (n, shown) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) {
      for (const x of n) walk(x, shown);
      return;
    }
    switch (n.type) {
      case 'ImportDeclaration':
      case 'ExportAllDeclaration':
      case 'TSTypeAliasDeclaration':
      case 'TSInterfaceDeclaration':
      case 'TSTypeAnnotation':
      case 'TSTypeParameterInstantiation':
      case 'TSTypeParameterDeclaration':
      case 'TSEnumDeclaration':
      case 'ThrowStatement':
        return;
      case 'TSAsExpression':
      case 'TSSatisfiesExpression':
        walk(n.expression, shown);
        return;
      case 'Literal':
      case 'TemplateLiteral':
      case 'BinaryExpression': {
        const p = flat(n);
        if (p) {
          put(text(p), n.start, shown);
          for (const x of p) if (typeof x !== 'string') walk(x, true);
          return;
        }
        if (/^[!=]==?$|^in$/.test(n.operator)) {
          for (const x of [n.left, n.right]) if (strip(x).type !== 'Literal') walk(x, false);
          return;
        }
        break;
      }
      case 'CallExpression': {
        const f = n.callee,
          m = f.type === 'MemberExpression' ? (f.property.name ?? '') : (f.name ?? '');
        walk(f, false);
        // Names given to the machine: events, elements, storage, keys.
        const coded =
          /^(on|off|fire|querySelector\w*|getElementById|addEventListener|getItem|setItem|createElement|includes|startsWith|endsWith|indexOf|split|closest|getAttribute|setAttribute|literal|enum|RegExp|log|warn|error|test|get|has|matchMedia|getContext|replace|replaceAll)$/.test(
            m,
          );
        for (const a of n.arguments) if (!coded || !flat(a) || /[À-ÿ]/.test(text(flat(a)))) walk(a, false);
        return;
      }
      case 'Property': {
        const k = n.key.name ?? n.key.value;
        if (!n.computed && n.key.type === 'Literal') put(String(n.key.value), n.key.start, false);
        else if (n.computed) walk(n.key, false);
        // Fields in capitals or with an accent are shown as they are written.
        else if (/[À-ÿ]/.test(k) || /^[A-Z][a-z]+$/.test(k)) put(k, n.key.start, false);
        const f = flat(n.value);
        if (CODED.has(k) && f && !/[À-ÿ’]/.test(text(f))) return;
        walk(n.value, SHOWN.has(k));
        return;
      }
      case 'MemberExpression':
        walk(n.object, false);
        if (n.computed) walk(n.property, false);
        else if (/^[A-Z][a-z]+$/.test(n.property.name) && n.object.name && /^(inc|exp|o)$/.test(n.object.name))
          put(n.property.name, n.property.start, false);
        return;
      case 'JSXAttribute': {
        const k = n.name.name;
        // The outline of a drawing on an element, a description on one of our components.
        if (CODED.has(k) && !(k === 'd' && component)) {
          if (n.value?.type === 'JSXExpressionContainer') return;
          if (!/[À-ÿ’]/.test(n.value?.value ?? '')) return;
        }
        walk(n.value, true);
        return;
      }
      case 'JSXElement':
      case 'JSXFragment': {
        if (n.openingElement) {
          component = /^[A-Z]/.test(n.openingElement.name.name ?? '');
          for (const a of n.openingElement.attributes) {
            const mine = component;
            walk(a, false);
            component = mine;
          }
        }
        let run = [];
        const end = () => {
          if (run.length) put(text(run), n.start, true);
          run = [];
        };
        for (const c of n.children) {
          if (c.type === 'JSXText') {
            const s = squeeze(c.value ?? c.raw);
            if (s) run.push(s);
          } else if (c.type === 'JSXExpressionContainer') {
            const e = strip(c.expression);
            if (e.type === 'JSXEmptyExpression') continue;
            const p = hasJsx(e) ? null : flat(e);
            if (hasJsx(e)) end();
            else if (p) run.push(...p);
            else run.push(e);
            if (hasJsx(e)) walk(e, true);
            else for (const x of p ?? [e]) if (typeof x !== 'string') walk(x, true);
          } else {
            end();
            walk(c, false);
          }
        }
        end();
        return;
      }
      case 'ConditionalExpression':
        walk(n.test, false);
        walk(n.consequent, shown);
        walk(n.alternate, shown);
        return;
      case 'LogicalExpression':
        walk(n.left, shown);
        walk(n.right, shown);
        return;
      case 'ArrayExpression':
        walk(n.elements, shown);
        return;
      case 'SwitchCase':
        walk(n.consequent, false);
        return;
    }
    for (const [k, v] of Object.entries(n)) if (k !== 'loc' && typeof v === 'object') walk(v, false);
  };
  walk(ast.body, false);
  return out;
}
/** Every text of the game: template → where it was first seen. */
export function every() {
  const all = new Map();
  for (const d of DIRS)
    for (const f of files(join(ROOT, d)).sort()) {
      const name = relative(ROOT, f).replaceAll('\\', '/');
      if (SKIP.test(`/${name}`) && !/shared\/src\/index/.test(name)) continue;
      for (const [t, l] of scan(readFileSync(f, 'utf8'), name)) if (!all.has(t)) all.set(t, `${name}:${l}`);
    }
  return all;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = every();
  if (process.argv.includes('--all')) console.log(JSON.stringify(Object.fromEntries(all), null, 1));
  else {
    const { default: en } = await import('../../packages/client/src/lang/en.json', { with: { type: 'json' } }).catch(
        () => ({ default: {} }),
      ),
      lost = [...all].filter(([t]) => !(t in en));
    for (const [t, at] of lost) console.log(`${at}  ${t}`);
    console.log(`${all.size} textes, ${lost.length} sans anglais`);
    process.exitCode = lost.length ? 1 : 0;
  }
}
