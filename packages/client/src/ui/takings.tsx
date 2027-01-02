/** « Rapporté hier » : what a station, a port, an airport or a space centre earned, line by line. */
import type { BuildingInfoDTO } from '@mandat/shared';
import { eur, Sec } from './bits.tsx';

const EARNS = new Set(['station', 'port', 'airport', 'intl', 'spaceport']);
export function Takings({ b }: { b: BuildingInfoDTO }) {
  if (!b.takings.length)
    return EARNS.has(b.type) && b.on ? (
      <Sec t="Rapporté hier">
        <p class="muted">
          {b.type === 'spaceport'
            ? 'Rien encore : le premier satellite ouvrira les ventes.'
            : 'Rien : aucune ligne n’a transporté de voyageurs ni de marchandises.'}
        </p>
      </Sec>
    ) : null;
  const all = b.takings.reduce((s, q) => s + q.v, 0);
  return (
    <Sec t="Rapporté hier">
      <p>
        <b>{eur(all)}</b>
        {b.type === 'spaceport' && !b.on && ', moitié moins qu’avec un centre en service'}
      </p>
      <ul class="list">
        {b.takings.map((q, i) => (
          <li key={i}>
            <b>{q.name}</b>
            <small>{eur(q.v)}</small>
          </li>
        ))}
      </ul>
    </Sec>
  );
}
