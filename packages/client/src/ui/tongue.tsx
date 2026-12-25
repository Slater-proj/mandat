/** Choice of the language: on the front page and in the settings. Each name is written in its own language. */
import { type Lang, speak } from '../lang/index.ts';
import { S, saveOpts } from '../state.ts';

const NAMES: [Lang, string][] = [
  ['fr', 'Français'],
  ['en', 'English'],
];
export function Tongues() {
  return (
    <div class="chips two" translate={false}>
      {NAMES.map(([l, name]) => (
        <button
          type="button"
          key={l}
          lang={l}
          translate={false}
          class={S.opts.lang === l ? 'on' : ''}
          aria-pressed={S.opts.lang === l}
          onClick={async () => {
            await speak(l);
            S.opts.lang = l;
            saveOpts();
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
