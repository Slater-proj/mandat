/** Front door: name, password, and the way the player wants to take part. */

import { MODES_OF_PLAY, type PlayMode, type ScenarioId } from '@mandat/shared';
import { Eye, House, Landmark, Sparkles } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { login, S } from '../state.ts';
import { nf } from './bits.tsx';
import { GamePick } from './quest.tsx';
import { Tongues } from './tongue.tsx';

export const MODE_ICON = { mayor: Landmark, citizen: House, watch: Eye, god: Sparkles } as const;
export const MODE_KEYS = Object.keys(MODES_OF_PLAY) as PlayMode[];

export function Modes({ v, set }: { v: PlayMode; set: (m: PlayMode) => void }) {
  return (
    <div class="modes">
      {MODE_KEYS.map((k) => {
        const Ic = MODE_ICON[k];
        return (
          <button type="button" key={k} aria-pressed={v === k} class={v === k ? 'on' : ''} onClick={() => set(k)}>
            <Ic size={20} />
            <b>{MODES_OF_PLAY[k].name}</b>
          </button>
        );
      })}
      <p>{MODES_OF_PLAY[v].desc}</p>
    </div>
  );
}
/** What the server said before anybody signs in (see boot.ts). */
const carte = (window as { carte?: { name: string; year: number; pop: number } }).carte;
export function Login() {
  const known = sessionStorage.getItem('mandat.name') ?? '',
    [n, setN] = useState(known),
    [p, setP] = useState(''),
    [c, setC] = useState(''),
    [fresh, setFresh] = useState(!known),
    [mode, setMode] = useState<PlayMode>('mayor'),
    [quest, setQuest] = useState<ScenarioId | ''>('story'),
    [caught, setCaught] = useState(-1),
    busy = S.status === 'login';
  // After a stop, the town first lives the time it missed. That can last minutes: say so rather than look broken.
  useEffect(() => {
    if (!busy) return setCaught(-1);
    const ask = () =>
        fetch('/healthz', { cache: 'no-store' })
          .then((r) => r.json())
          .then((j) => setCaught(j.ready === false ? Math.floor((j.done ?? 0) * 100) : -1))
          .catch(() => setCaught(-1)),
      t = setInterval(ask, 1000);
    return () => clearInterval(t);
  }, [busy]);
  return (
    <main class="login">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          login(
            n.trim(),
            p,
            fresh && mode === 'mayor' ? c.trim() || undefined : undefined,
            fresh ? mode : undefined,
            fresh && mode === 'mayor' ? quest || undefined : undefined,
          );
        }}
      >
        <div class="plaque xl">
          <span>MANDAT</span>
        </div>
        <Tongues />
        <p class="pitch">Une ville qui vit, vote et complote, même sans vous.</p>
        {carte?.name && (
          <p class="muted">
            Partie en cours : <b>{carte.name}</b>, année {carte.year}, {nf(carte.pop)} habitants
          </p>
        )}
        <div class="chips two">
          <button type="button" class={fresh ? 'on' : ''} aria-pressed={fresh} onClick={() => setFresh(true)}>
            Première visite
          </button>
          <button type="button" class={fresh ? '' : 'on'} aria-pressed={!fresh} onClick={() => setFresh(false)}>
            J’ai déjà un compte
          </button>
        </div>
        <div class="pair">
          <label>
            Votre nom
            <input
              required
              minLength={2}
              maxLength={24}
              autocomplete="username"
              value={n}
              onInput={(e) => setN(e.currentTarget.value)}
            />
          </label>
          <label>
            Mot de passe
            <input
              required
              type="password"
              minLength={4}
              maxLength={72}
              autocomplete={fresh ? 'new-password' : 'current-password'}
              value={p}
              onInput={(e) => setP(e.currentTarget.value)}
            />
          </label>
        </div>
        {fresh && <Modes v={mode} set={setMode} />}
        {fresh && mode === 'mayor' && <GamePick v={quest} set={setQuest} />}
        {fresh && mode === 'mayor' && (
          <label>
            Nom de votre ville
            <input maxLength={24} placeholder="Nouvelle-Aube" value={c} onInput={(e) => setC(e.currentTarget.value)} />
          </label>
        )}
        {S.error && (
          <p class="err" role="alert">
            {S.error}
          </p>
        )}
        {caught >= 0 && (
          <p class="muted" role="status">
            La ville rattrape le temps passé à l’arrêt : {caught} %. Vous entrerez dès que c’est fini.
          </p>
        )}
        <button type="submit" class="btn" disabled={busy}>
          {busy ? 'Connexion…' : 'Entrer'}
        </button>
        <small class="muted">
          {fresh
            ? 'Vous pourrez changer de rôle plus tard, sans tout recommencer.'
            : 'Vous retrouvez votre rôle et votre maison.'}
        </small>
      </form>
    </main>
  );
}
