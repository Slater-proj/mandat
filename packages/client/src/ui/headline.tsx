/**
 * What nobody should miss, at the top of the screen and above every panel: a disaster, a war, the day of a vote. It stays
 * for a while on the clock of the player, whatever the pace of the town, and needs no sound.
 */
import type { NewsDTO } from '@mandat/shared';
import * as I from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { on, type PanelId, S, send, setPanel, toast } from '../state.ts';
import type { View } from '../view/view.ts';

/** Seconds on screen, and how many at once. */
const SHOWN = 12,
  MOST = 2;
interface Flash {
  id: number;
  kind: 'weather' | 'war' | 'vote';
  text: string;
  x?: number;
  y?: number;
  /** Pace the player had before the town slowed down for this. */
  was?: number;
  end: number;
}
const ICON = { weather: I.TriangleAlert, war: I.Swords, vote: I.Vote };
/** Why the clock went back to its normal pace by itself, and where the mayor can act before it is too late. */
const STAKE = {
  weather: 'Le temps est revenu à ×1 : les secours et l’argent d’urgence se décident maintenant.',
  war: 'Le temps est revenu à ×1 : une ville sans ordres se défend mal.',
  vote: 'Le temps est revenu à ×1 : il reste un jour pour convaincre, après il sera trop tard.',
};
const DO = { weather: 'Diriger les secours', war: 'Donner des ordres', vote: 'Faire campagne' };
const DESK: Record<Flash['kind'], PanelId> = { weather: 'rescue', war: 'defense', vote: 'politics' };
/** Worth a banner: only what is both serious and sudden. */
export const grave = (n: NewsDTO) => !!n.big && (n.kind === 'weather' || n.kind === 'war');

export function Headline({ view }: { view: View }) {
  const [l, setL] = useState<Flash[]>([]);
  useEffect(() => {
    const add = (f: Flash[]) => f.length && setL((o) => [...o, ...f].slice(-MOST)),
      end = () => performance.now() + SHOWN * 1000,
      offNews = on('news', ((items: NewsDTO[]) =>
        add(
          items
            .filter(grave)
            .map((n) => ({ id: n.id, kind: n.kind as 'weather' | 'war', text: n.text, x: n.x, y: n.y, end: end() })),
        )) as never),
      offSlow = on('slow', ((m: { was: number; why: 'vote' | 'alert' | 'lead' }) => {
        if (m.why === 'lead') return toast('Vous menez une unité : le temps est revenu à ×1.');
        if (m.why === 'vote')
          add([{ id: -performance.now(), kind: 'vote', text: 'Les habitants votent demain', was: m.was, end: end() }]);
        // The news that slowed the town down is already there: it only learns how to speed up again.
        else setL((o) => o.map((f, i) => (i === o.length - 1 ? { ...f, was: m.was } : f)));
      }) as never),
      t = setInterval(
        () => setL((o) => (o.some((f) => f.end < performance.now()) ? o.filter((f) => f.end > performance.now()) : o)),
        500,
      );
    return () => {
      offNews();
      offSlow();
      clearInterval(t);
    };
  }, []);
  if (!l.length || S.lapse) return null;
  const drop = (id: number) => setL((o) => o.filter((f) => f.id !== id));
  return (
    <div class="bulletin" role="alert">
      {l.map((f) => {
        const Ic = ICON[f.kind];
        return (
          <div key={f.id} class={f.kind}>
            <Ic size={24} aria-hidden="true" />
            <p>
              <b>{f.text}</b>
              {f.was && <small>{STAKE[f.kind]}</small>}
            </p>
            {f.was && (
              <button type="button" class="btn" onClick={() => setPanel(DESK[f.kind])}>
                {DO[f.kind]}
              </button>
            )}
            {f.x !== undefined && (
              <button type="button" class="btn" onClick={() => view.look(f.x!, f.y!, 13)}>
                Voir
              </button>
            )}
            {f.was && (
              <button
                type="button"
                class="btn"
                onClick={() => {
                  send({ t: 'speed', v: f.was! });
                  drop(f.id);
                }}
              >
                Reprendre ×{f.was}
              </button>
            )}
            <button type="button" class="x" aria-label="Fermer" onClick={() => drop(f.id)}>
              <I.X size={18} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
