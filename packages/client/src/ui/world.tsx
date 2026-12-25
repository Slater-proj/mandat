/** The shared world: players online, chat, world options and administration console. */
import { MODES_OF_PLAY, OPTION_KEYS, OPTIONS, type OptionKey } from '@mandat/shared';
import { Download, Send, Upload } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { S, send, setPanel, worldFile } from '../state.ts';
import { nf, Sec, Sheet } from './bits.tsx';

function Players() {
  const [t, setT] = useState('');
  return (
    <>
      {S.motd && <blockquote>{S.motd}</blockquote>}
      <Sec t="En ligne">
        <ul class="rank">
          {S.online.map((p) => (
            <li key={p.name}>
              <span>
                {p.name}
                {p.admin && <small> (admin)</small>}
              </span>
              <b>{p.city >= 0 ? `Maire de ${S.cities[p.city]?.name}` : MODES_OF_PLAY[p.mode].name}</b>
            </li>
          ))}
        </ul>
      </Sec>
      <Sec t="Discussion">
        {S.shouts.length ? (
          <ul class="chat" aria-live="polite">
            {S.shouts.slice(-14).map((m, i) => (
              <li key={i} class={m.who === S.me?.name ? 'me' : ''} translate={false}>
                {m.who !== S.me?.name && <b>{m.who} </b>}
                {m.text}
              </li>
            ))}
          </ul>
        ) : (
          <p class="muted">Rien pour l’instant. Tous les joueurs connectés liront votre message.</p>
        )}
        <form
          class="row say"
          onSubmit={(e) => {
            e.preventDefault();
            if (t.trim()) send({ t: 'shout', text: t.trim().slice(0, 200) });
            setT('');
          }}
        >
          <input
            aria-label="Message aux joueurs"
            placeholder="Message aux joueurs"
            maxLength={200}
            value={t}
            onInput={(e) => setT(e.currentTarget.value)}
          />
          <button type="submit" class="btn" aria-label="Envoyer" disabled={!t.trim()}>
            <Send size={17} />
          </button>
        </form>
      </Sec>
    </>
  );
}
function Options() {
  const groups = [...new Set(OPTION_KEYS.map((k) => OPTIONS[k].group))],
    host = !!S.me?.host;
  return (
    <>
      {!host && <p class="muted">Seuls les administrateurs peuvent modifier ces réglages.</p>}
      {groups.map((g) => (
        <Sec t={g} key={g}>
          {OPTION_KEYS.filter((k) => OPTIONS[k].group === g).map((k: OptionKey) => {
            const o = OPTIONS[k],
              v = S.options[k] ?? o.base,
              step = 'step' in o ? o.step : 0.25;
            if ('choices' in o)
              return (
                <label class="slider" key={k}>
                  <span>{o.name}</span>
                  <select
                    disabled={!host}
                    value={v}
                    onChange={(e) => send({ t: 'option', key: k, v: +e.currentTarget.value })}
                  >
                    {!o.choices.some(([n]) => n === v) && <option value={v}>{v}</option>}
                    {o.choices.map(([n, label]) => (
                      <option value={n} key={n}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <small>{o.desc}</small>
                </label>
              );
            return (
              <label class="slider" key={k}>
                <span>
                  {o.name}
                  <b>{step >= 1 ? nf(v) : v === 0 ? 'aucun' : `× ${v.toLocaleString('fr-FR')}`}</b>
                </span>
                <input
                  type="range"
                  disabled={!host}
                  min={'min' in o ? o.min : 0}
                  max={o.max}
                  step={step}
                  value={v}
                  onChange={(e) => send({ t: 'option', key: k, v: +e.currentTarget.value })}
                />
                <small>{o.desc}</small>
              </label>
            );
          })}
        </Sec>
      ))}
    </>
  );
}
const QUICK = [
  ['État du monde', 'status'],
  ['Joueurs', 'players'],
  ['Sauvegarder', 'save'],
  ['Exclusions', 'bans'],
  ['Journal', 'log 20'],
  ['Aide', 'help'],
];
/** The world as a file: to keep, to move to another server, or to bring back. */
function WorldFile() {
  const [bring, setBring] = useState<File | null>(null),
    [said, setSaid] = useState('');
  return (
    <div class="world-file">
      <div class="row">
        <button
          type="button"
          class="btn ghost"
          onClick={async () => {
            const a = document.createElement('a');
            a.href = await worldFile();
            a.download = '';
            a.click();
          }}
        >
          <Download size={17} /> Télécharger le monde
        </button>
        <label class="btn ghost">
          <Upload size={17} /> Importer un monde
          <input
            type="file"
            accept=".gz,application/gzip"
            onChange={(e) => {
              setBring(e.currentTarget.files?.[0] ?? null);
              setSaid('');
            }}
          />
        </label>
      </div>
      <small>Le fichier contient tout, comptes compris : gardez-le pour vous.</small>
      {bring && (
        <div class="row">
          <p>
            Remplacer le monde actuel par « {bring.name} » ? L’actuel sera sauvegardé, et tous les joueurs devront se
            reconnecter.
          </p>
          <button
            type="button"
            class="btn danger"
            onClick={async () => {
              const f = bring;
              setBring(null);
              setSaid('Envoi en cours…');
              const r = await fetch(await worldFile(), { method: 'POST', body: f }).catch(() => null);
              setSaid(r ? await r.text() : 'Le serveur ne répond pas');
            }}
          >
            Remplacer
          </button>
        </div>
      )}
      {said && <p role="status">{said}</p>}
    </div>
  );
}
function Admin() {
  const [t, setT] = useState(''),
    go = (line: string) => line.trim() && send({ t: 'admin', line: line.trim() });
  return (
    <>
      <div class="chips">
        {QUICK.map(([l, q]) => (
          <button type="button" key={q} onClick={() => go(q)}>
            {l}
          </button>
        ))}
      </div>
      <WorldFile />
      <form
        class="row say"
        onSubmit={(e) => {
          e.preventDefault();
          go(t);
          setT('');
        }}
      >
        <input
          aria-label="Commande"
          placeholder="Commande, par exemple : skip 24"
          value={t}
          maxLength={300}
          onInput={(e) => setT(e.currentTarget.value)}
        />
        <button type="submit" class="btn" aria-label="Exécuter" disabled={!t.trim()}>
          <Send size={17} />
        </button>
      </form>
      {[...S.console].reverse().map((l, i) => (
        <pre key={S.console.length - i} class={l.ok ? '' : 'bad'}>
          {l.text}
        </pre>
      ))}
    </>
  );
}
export function WorldPanel() {
  const [tab, setTab] = useState<'players' | 'options' | 'admin'>('players');
  return (
    <Sheet title="Monde" sub="Un seul monde, partagé par tous les joueurs" onClose={() => setPanel(S.panel)}>
      <div class="chips tabs">
        <button type="button" class={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>
          Joueurs
        </button>
        <button type="button" class={tab === 'options' ? 'on' : ''} onClick={() => setTab('options')}>
          Options
        </button>
        {S.me?.host && (
          <button type="button" class={tab === 'admin' ? 'on' : ''} onClick={() => setTab('admin')}>
            Administration
          </button>
        )}
      </div>
      {tab === 'players' ? <Players /> : tab === 'options' ? <Options /> : <Admin />}
    </Sheet>
  );
}
