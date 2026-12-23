/** The digital twin: what a decision would change, lived in advance by copies of the real inhabitants. */
import { TWIN_DAYS, type TwinKey } from '@mandat/shared';
import * as I from 'lucide-preact';
import { foresee, S } from '../state.ts';
import { nf } from './bits.tsx';

/** Name, unit, whether more is better, and the smallest change worth a word. */
const LOOK: Record<TwinKey, [string, string, boolean, number]> = {
  mood: ['Humeur', ' points', true, 0.4],
  trust: ['Confiance', ' points', true, 0.4],
  money: ['Caisse', ' €', true, 60],
  crime: ['Criminalité', ' points', false, 0.4],
  pollution: ['Pollution', ' points', false, 0.3],
  pop: ['Habitants', '', true, 1],
  dissent: ['Contestation', ' points', false, 0.4],
};
export function Twin({ of, cmd }: { of: string; cmd: Parameters<typeof foresee>[1] }) {
  const t = S.twin?.of === of ? S.twin : null;
  if (!t)
    return (
      <button type="button" class="link foresee" disabled={!!S.twin && !S.twin.r} onClick={() => foresee(of, cmd)}>
        <I.FlaskConical size={15} /> Essayer sur le jumeau
      </button>
    );
  if (!t.r)
    return (
      <p class="twin" role="status">
        <I.LoaderCircle size={17} class="spin" /> Vos habitants vivent {TWIN_DAYS} jours dans six copies de la région…
      </p>
    );
  if (!t.r.ok) return <p class="twin">{t.r.msg}</p>;
  const l = t.r.gaps.filter((g) => Math.abs(g.v) >= LOOK[g.k][3]);
  return (
    <div class="twin">
      <small>Dans {TWIN_DAYS} jours, par rapport à ne rien faire</small>
      {l.length ? (
        <ul>
          {l.map((g) => {
            const [name, unit, more] = LOOK[g.k];
            return (
              <li key={g.k}>
                <span>{name}</span>
                <b class={g.sure ? (g.v > 0 === more ? 'good' : 'bad') : ''}>
                  {g.v > 0 ? '+' : ''}
                  {g.k === 'money' || g.k === 'pop' ? nf(g.v) : g.v.toLocaleString('fr-FR')}
                  {unit}
                </b>
                <small>{g.sure ? 'net' : 'incertain'}</small>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Rien de sensible en si peu de temps.</p>
      )}
    </div>
  );
}
