/** Calendar of the feasts of a town: what comes next, how the mayor wants it, and what people think of it. */
import { type CityDTO, FEAST_GUARD, FEAST_STYLES, FEAST_WAYS, feastOf, TICKS_PER_DAY } from '@mandat/shared';
import { cmd, isGod, myCity, S } from '../state.ts';
import { eur, Sec, Switch } from './bits.tsx';

const MOOD = [
  'La ville a le cœur à faire la fête.',
  'Beaucoup trouvent que ce n’est pas le moment : attendez-vous à des sifflets.',
  'La colère couve : sans police ni gestes d’apaisement, la prochaine fête risque de mal tourner.',
];
const when = (day: number) => {
  const left = day - Math.floor(S.tick / TICKS_PER_DAY);
  return left === 0 ? 'aujourd’hui' : left === 1 ? 'demain' : `dans ${left} jours`;
};
export function Feasts({ c }: { c: CityDTO }) {
  const mine = isGod() || myCity()?.id === c.id,
    { style, guard, next, sour } = c.feasts,
    bill = (v: keyof typeof FEAST_STYLES) => Math.round(c.pop * (FEAST_STYLES[v].cost + (guard ? FEAST_GUARD : 0)));
  if (!next.length) return null;
  return (
    <Sec t="Fêtes">
      <ul class="choices">
        {next.map(([k, day]) => {
          const f = feastOf(k);
          return (
            <li key={day}>
              <span>
                <b>{k === 'town' ? `Fête de ${c.name}` : f.name}</b>
                <small>
                  {Math.floor(f.from)} h, {f.plan}
                </small>
              </span>
              <em>{when(day)}</em>
            </li>
          );
        })}
      </ul>
      <small class={sour === 2 ? 'bad' : ''}>{MOOD[sour]}</small>
      {mine && (
        <>
          <ul class="choices">
            {FEAST_WAYS.map((v) => (
              <li key={v}>
                <span>
                  <b>{FEAST_STYLES[v].name}</b>
                  <small>{FEAST_STYLES[v].desc}</small>
                </span>
                {v === style ? (
                  <em>{eur(bill(v))} par fête</em>
                ) : (
                  <button type="button" class="btn small" onClick={() => cmd({ k: 'feasts', v, guard })}>
                    {eur(bill(v))} par fête
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Switch label="Police autour des fêtes" on={guard} set={(on) => cmd({ k: 'feasts', v: style, guard: on })} />
        </>
      )}
    </Sec>
  );
}
