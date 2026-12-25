/** Beliefs of the town: how many follow each current, how tense they are, and the line of the town hall. */
import { type CityDTO, CREED_CHOICES, CREED_LINES, FAITHS, HOT, TALKS, tensionName } from '@mandat/shared';
import { cmd, isGod, myCity } from '../state.ts';
import { Bar, eur, nf, Sec } from './bits.tsx';

export function Creeds({ c }: { c: CityDTO }) {
  const mine = isGod() || myCity()?.id === c.id,
    { l, line, spirit } = c.creeds;
  return (
    <Sec t="Courants spirituels">
      <Bar label="Place de la foi dans la ville" v={spirit} />
      <Bar label={FAITHS[0]} v={c.faiths[0]} max={Math.max(1, c.pop)} note={nf(c.faiths[0])} />
      {l.slice(1).map((q, i) => (
        <article class="creed" key={FAITHS[i + 1]}>
          <Bar label={FAITHS[i + 1]} v={c.faiths[i + 1]} max={Math.max(1, c.pop)} note={nf(c.faiths[i + 1])} />
          <small class={q.h >= HOT ? 'bad' : ''}>
            {tensionName(q.h)}, {q.t ? 'a son lieu de culte' : 'sans lieu de culte'}
          </small>
        </article>
      ))}
      {mine && (
        <ul class="choices">
          {CREED_LINES.map((v) => (
            <li key={v}>
              <span>
                <b>{CREED_CHOICES[v].name}</b>
                <small>{CREED_CHOICES[v].desc}</small>
              </span>
              {v === line ? (
                <em>Choisi</em>
              ) : (
                <button type="button" class="btn small" onClick={() => cmd({ k: 'creeds', v })}>
                  {v === 'talk' ? `${eur(Math.round((c.pop / 100) * TALKS))} par jour` : 'Choisir'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Sec>
  );
}
