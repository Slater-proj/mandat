/** The newsrooms of the town: the same day told three ways, who owns whom, and what a mayor can do about it. */
import {
  type CityDTO,
  lineName,
  MEDIA,
  MEDIA_ACTS,
  MEDIA_CHOICES,
  type MediaAct,
  type MediaDTO,
  PRESS_KEEP,
  PRESS_OWNERS,
  TICKS_PER_DAY,
} from '@mandat/shared';
import { cmd, isGod, myCity, notify, openAgent, S } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, eur, plural, Sec } from './bits.tsx';

/** Acts that mean something for this newsroom today. */
const open = (c: CityDTO, q: MediaDTO, m: number): MediaAct[] =>
  MEDIA_ACTS.filter((v) =>
    v === 'gag' ? c.press.dig?.m === m : v === 'buy' ? q.own !== 'town' : v === 'free' ? q.own === 'town' : true,
  );
const Name = ({ q }: { q: { id: number; name: string } }) => (
  <button type="button" class="link" onClick={() => openAgent(q.id)}>
    {q.name}
  </button>
);

export function Media({ c, view }: { c: CityDTO; view: View }) {
  const mine = isGod() || myCity()?.id === c.id,
    today = Math.floor(S.tick / TICKS_PER_DAY),
    { l, dig, noise } = c.press,
    coming = MEDIA[l.length];
  const go = (q: MediaDTO) => {
    if (q.x !== undefined && q.y !== undefined) {
      view.look(q.x, q.y, 9);
      notify();
    } else if (q.who) openAgent(q.who);
  };
  return (
    <Sec t={`La presse à ${c.name}`}>
      {dig && l[dig.m] && (
        <article class="dig">
          <b>On enquête sur vous</b>
          <p>
            <Name q={{ id: dig.who, name: dig.name }} />, de {l[dig.m].name}, épluche {dig.about}. Tout dire avant la
            parution coûte bien moins cher qu’un scandale.
          </p>
          <Bar label="Avancement" v={dig.p} bad />
        </article>
      )}
      {noise > today && (
        <p class="tally">Une histoire énorme occupe la ville encore {plural(noise - today, 'jour')}.</p>
      )}
      {l.map((q, m) => (
        <article class="outlet" key={MEDIA[m].id}>
          <header>
            <b>{q.name}</b>
            <small>
              {MEDIA[m].name}, {PRESS_OWNERS[q.own].name.toLowerCase()}
            </small>
          </header>
          <h4>
            {q.x !== undefined || q.who ? (
              <button type="button" class="link" onClick={() => go(q)}>
                {q.title.replaceAll(' : ', '\u00a0: ')}
              </button>
            ) : (
              q.title.replaceAll(' : ', '\u00a0: ')
            )}
          </h4>
          <p>
            {lineName(q.tone)}.{' '}
            {q.boss ? (
              <>
                Propriétaire : <Name q={q.boss} />.{' '}
              </>
            ) : null}
            {q.chief ? (
              <>
                Rédaction : <Name q={q.chief} />.
              </>
            ) : null}
          </p>
          <Bar label="Audience" v={q.reach} />
          <Bar label="Crédibilité" v={q.cred} />
          <p class="muted">
            {PRESS_OWNERS[q.own].desc}
            {q.own === 'town' ? ` Coût : ${eur(Math.round(c.pop * PRESS_KEEP))} par jour.` : ''}
          </p>
          {mine && (
            <ul class="choices">
              {open(c, q, m).map((v) => {
                const wait = v !== 'buy' && v !== 'free' ? q.next - today : 0,
                  price = v === 'ads' ? q.ads : v === 'buy' ? q.buy : 0;
                return (
                  <li key={v}>
                    <span>
                      <b>{MEDIA_CHOICES[v].name}</b>
                      <small>{MEDIA_CHOICES[v].desc}</small>
                    </span>
                    <button
                      type="button"
                      class="btn small"
                      disabled={wait > 0}
                      onClick={() => cmd({ k: 'media', m: m as 0 | 1 | 2, v })}
                    >
                      {wait > 0 ? `Dans ${wait} j` : price ? eur(price) : 'Choisir'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      ))}
      {coming && (
        <p class="muted">
          {coming.name} : à partir de {coming.from} habitants.
        </p>
      )}
    </Sec>
  );
}
