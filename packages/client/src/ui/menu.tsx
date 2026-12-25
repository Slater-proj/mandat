/** Main menu: go on, open another game, begin a new one. And the first question asked to whoever comes with a new game. */
import { type GameDTO, LANDSCAPE_NAMES, LANDSCAPES, type PlayMode, type ScenarioId, SIZES } from '@mandat/shared';
import * as I from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { logout, notify, S, send, setPanel } from '../state.ts';
import { nf, plural } from './bits.tsx';
import { Modes } from './lobby.tsx';
import { GamePick } from './quest.tsx';

const sizeOf = (side: number) => SIZES.find((s) => s.side === side)?.name ?? `${side} cases`;
export function setMenu(on: boolean) {
  S.menu = on;
  if (on && S.me?.host) send({ t: 'games', act: 'list' });
  notify();
}
const when = (ms: number) =>
  new Date(ms).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function Row({ g }: { g: GameDTO }) {
  const [ask, setAsk] = useState<'' | 'load' | 'drop' | 'name'>(''),
    [name, setName] = useState(g.name);
  return (
    <li class={g.on ? 'now' : ''}>
      <I.Map size={22} aria-hidden="true" />
      <div>
        {ask === 'name' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) send({ t: 'games', act: 'rename', id: g.id, name: name.trim() });
              setAsk('');
            }}
          >
            <input
              aria-label="Nom de la partie"
              maxLength={40}
              value={name}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </form>
        ) : (
          <b>{g.name}</b>
        )}
        <small>
          Carte {sizeOf(g.side).toLowerCase()}, année {g.year}, {plural(g.pop, 'habitant')}
        </small>
        <small>{g.on ? 'En cours sur le serveur' : `Rangée le ${when(g.saved)}`}</small>
        {ask === 'load' && (
          <p class="ask">
            La partie en cours sera rangée, telle quelle. Tous les joueurs connectés changeront de carte.
          </p>
        )}
        {ask === 'drop' && <p class="ask">Cette partie sera effacée pour de bon.</p>}
      </div>
      <span class="acts">
        {ask === 'load' || ask === 'drop' ? (
          <>
            <button
              type="button"
              class={ask === 'drop' ? 'btn danger' : 'btn'}
              onClick={() => {
                send({ t: 'games', act: ask, id: g.id });
                setAsk('');
              }}
            >
              {ask === 'load' ? 'Ouvrir' : 'Effacer'}
            </button>
            <button type="button" class="btn ghost" onClick={() => setAsk('')}>
              Annuler
            </button>
          </>
        ) : (
          <>
            {!g.on && (
              <button type="button" class="btn" onClick={() => setAsk('load')}>
                Ouvrir
              </button>
            )}
            <button type="button" class="icon" aria-label={`Renommer ${g.name}`} onClick={() => setAsk('name')}>
              <I.Pencil size={17} />
            </button>
            {!g.on && (
              <button type="button" class="icon" aria-label={`Effacer ${g.name}`} onClick={() => setAsk('drop')}>
                <I.Trash2 size={17} />
              </button>
            )}
          </>
        )}
      </span>
    </li>
  );
}
function NewGame({ back }: { back: () => void }) {
  const [name, setName] = useState(''),
    [side, setSide] = useState(160),
    [kind, setKind] = useState<(typeof LANDSCAPES)[number] | ''>(''),
    [seed, setSeed] = useState(''),
    [virgin, setVirgin] = useState(false),
    [busy, setBusy] = useState(false);
  // The list only comes back here when the new game could not be made.
  useEffect(() => setBusy(false), [S.games]);
  return (
    <form
      class="new-game"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        send({
          t: 'games',
          act: 'new',
          name: name.trim() || undefined,
          side,
          kind,
          virgin,
          seed: /^\d{1,9}$/.test(seed) ? +seed : undefined,
        });
      }}
    >
      <label>
        Nom de la partie
        <input maxLength={40} placeholder="Ma région" value={name} onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <fieldset>
        <legend>Taille de la carte</legend>
        <div class="sizes">
          {SIZES.map((s) => (
            <button
              type="button"
              key={s.side}
              class={side === s.side ? 'on' : ''}
              aria-pressed={side === s.side}
              onClick={() => setSide(s.side)}
            >
              <i style={{ width: `${s.side / 6}px`, height: `${s.side / 6}px` }} />
              <b>{s.name}</b>
              <small>{plural(s.towns, 'ville')}</small>
            </button>
          ))}
        </div>
        <p>{SIZES.find((s) => s.side === side)!.desc}</p>
      </fieldset>
      <fieldset>
        <legend>Au premier matin</legend>
        <div class="chips two">
          {[
            [false, 'Région habitée'],
            [true, 'Terre vierge'],
          ].map(([v, l]) => (
            <button
              type="button"
              key={String(v)}
              class={virgin === v ? 'on' : ''}
              aria-pressed={virgin === v}
              onClick={() => setVirgin(v as boolean)}
            >
              {l}
            </button>
          ))}
        </div>
        <p>
          {virgin
            ? 'Personne n’a jamais vécu ici. Des colons arrivent un à un, bâtissent une cabane, et leurs hameaux deviennent des villes. Idéal pour observer, ou pour « Partir de rien ».'
            : 'Des villes voisines ont déjà leur maire, leurs habitants et leur caractère.'}
        </p>
      </fieldset>
      <div class="pair">
        <label>
          Paysage
          <select value={kind} onChange={(e) => setKind(e.currentTarget.value as typeof kind)}>
            <option value="">Au hasard</option>
            {LANDSCAPES.map((k) => (
              <option key={k} value={k}>
                {LANDSCAPE_NAMES[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Graine
          <input
            inputMode="numeric"
            placeholder="Au hasard"
            maxLength={9}
            value={seed}
            onInput={(e) => setSeed(e.currentTarget.value)}
          />
        </label>
      </div>
      <p class="muted">La partie en cours est rangée et vous attendra dans la liste.</p>
      <footer>
        <button type="button" class="btn ghost" onClick={back}>
          Retour
        </button>
        <button type="submit" class="btn" disabled={busy}>
          {busy ? 'Création de la région…' : 'Commencer'}
        </button>
      </footer>
    </form>
  );
}
export function MainMenu() {
  const [page, setPage] = useState<'' | 'games' | 'new'>(''),
    host = !!S.me?.host;
  useEffect(() => {
    if (S.menu && host) send({ t: 'games', act: 'list' });
    if (!S.menu) setPage('');
  }, [S.menu]);
  if (!S.menu || !S.me) return null;
  const go = (panel: 'settings' | 'world' | 'me') => {
    setMenu(false);
    if (S.panel !== panel) setPanel(panel);
  };
  return (
    <div class="veil menu-veil">
      <div class="modal menu" role="dialog" aria-label="Menu principal">
        <header>
          <div class="plaque">
            <span>MANDAT</span>
          </div>
          <small>{S.game}</small>
          <button type="button" class="icon" aria-label="Fermer le menu" onClick={() => setMenu(false)}>
            <I.X size={20} />
          </button>
        </header>
        {!page && (
          <nav>
            <button type="button" class="big" onClick={() => setMenu(false)}>
              <I.Play size={20} /> Reprendre
            </button>
            <button type="button" disabled={!host} onClick={() => setPage('new')}>
              <I.Plus size={20} /> Nouvelle partie
            </button>
            <button type="button" disabled={!host} onClick={() => setPage('games')}>
              <I.FolderOpen size={20} /> Mes parties
              {!!S.games && <small>{S.games.length}</small>}
            </button>
            <button
              type="button"
              onClick={() => {
                go('me');
                // The role sits at the bottom of a long page: bring it into view once the page is there.
                setTimeout(() => document.getElementById('role')?.scrollIntoView({ block: 'start' }), 60);
              }}
            >
              <I.UserRound size={20} /> Changer de rôle
            </button>
            <button type="button" onClick={() => go('settings')}>
              <I.Settings size={20} /> Réglages et graphismes
            </button>
            <button type="button" onClick={() => go('world')}>
              <I.Globe size={20} /> Règles du monde
            </button>
            <button type="button" onClick={logout}>
              <I.LogOut size={20} /> Se déconnecter
            </button>
            {!host && <p class="muted">Créer ou ouvrir une partie est réservé aux administrateurs du serveur.</p>}
          </nav>
        )}
        {page === 'games' && (
          <>
            <ul class="games">{S.games ? S.games.map((g) => <Row key={g.id} g={g} />) : <li>Lecture…</li>}</ul>
            <p class="muted">Le serveur fait vivre une seule partie à la fois. Les autres dorment sans vieillir.</p>
            <footer>
              <button type="button" class="btn ghost" onClick={() => setPage('')}>
                Retour
              </button>
              <button type="button" class="btn" onClick={() => setPage('new')}>
                Nouvelle partie
              </button>
            </footer>
          </>
        )}
        {page === 'new' && <NewGame back={() => setPage('')} />}
      </div>
    </div>
  );
}
/** A new game keeps the accounts, not the towns: everybody chooses again how to take part. */
export function Arrival() {
  const [mode, setMode] = useState<PlayMode>('mayor'),
    [quest, setQuest] = useState<ScenarioId | ''>(''),
    [city, setCity] = useState('');
  if (!S.me?.fresh || S.menu) return null;
  return (
    <div class="veil">
      <form
        class="modal arrival"
        onSubmit={(e) => {
          e.preventDefault();
          send({
            t: 'mode',
            v: mode,
            cityName: city.trim() || undefined,
            quest: (mode === 'mayor' && quest) || undefined,
          });
        }}
      >
        <h2>{S.game}</h2>
        <p class="muted">
          {plural(S.cities.filter((c) => c.founded).length, 'ville')} et {nf(S.cities.reduce((n, c) => n + c.pop, 0))}{' '}
          habitants vivent déjà ici. Quelle place prenez-vous ?
        </p>
        <Modes v={mode} set={setMode} />
        {mode === 'mayor' && <GamePick v={quest} set={setQuest} />}
        {mode === 'mayor' && (
          <label>
            Nom de votre ville
            <input
              maxLength={24}
              placeholder="Nouvelle-Aube"
              value={city}
              onInput={(e) => setCity(e.currentTarget.value)}
            />
          </label>
        )}
        <footer>
          <button type="submit" class="btn">
            Commencer
          </button>
        </footer>
      </form>
    </div>
  );
}
