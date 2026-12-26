/** Where a city stands between liberal democracy and dictatorship, and what it changes. */
import { articleOf, type CityDTO, LEAN, POLICIES, REGIMES, regimeAt, UNREST, UPRISING } from '@mandat/shared';
import { Bar, Sec } from './bits.tsx';

export function Regime({ c }: { c: CityDTO }) {
  const r = regimeAt(c.rule),
    to = regimeAt(c.lean),
    drift = c.lean - c.rule,
    tilt = c.charter.articles.reduce((s, a) => s + articleOf(a.id).lean, 0),
    why = c.policies
      .filter((k) => LEAN[k])
      .sort((a, b) => Math.abs(LEAN[b]) - Math.abs(LEAN[a]))
      .slice(0, 5);
  return (
    <Sec t="Régime">
      <p>
        <b>{r.name}.</b> {r.desc}
      </p>
      <div class="reign" role="img" aria-label={`Autorité : ${Math.round(c.rule)} sur 100`}>
        {REGIMES.map((x, i) => (
          <i
            key={x.id}
            class={x.id === r.id ? 'on' : ''}
            style={{ flexGrow: (REGIMES[i + 1]?.from ?? 100) - x.from }}
            title={x.name}
          />
        ))}
        <b style={{ left: `${c.rule}%` }} />
        {Math.abs(drift) > 2 && <u style={{ left: `${c.lean}%` }} />}
      </div>
      <div class="reign-t">
        <span>Libertés</span>
        <span>Autorité</span>
      </div>
      <p class="muted">
        {Math.abs(drift) <= 2
          ? 'La ville est stable : ses lois correspondent à son régime.'
          : to.id === r.id
            ? `Elle glisse vers ${drift > 0 ? 'plus d’autorité' : 'plus de libertés'}.`
            : `Avec ces lois, elle deviendra : ${to.name.toLowerCase()}.`}
        {why.length > 0 &&
          ` En cause : ${why.map((k) => `${POLICIES[k].name.toLowerCase()} (${LEAN[k] > 0 ? '+' : '−'}${Math.abs(LEAN[k])})`).join(', ')}.`}
        {tilt !== 0 && ` La charte y ajoute ${tilt > 0 ? '+' : '−'}${Math.abs(tilt)}.`}
      </p>
      <ul class="pros">
        {r.good.map((x) => (
          <li key={x} class="good">
            {x}
          </li>
        ))}
        {r.bad.map((x) => (
          <li key={x} class="bad">
            {x}
          </li>
        ))}
      </ul>
      {(c.dissent > 5 || r.from >= 42) && (
        <>
          <Bar label="Dissidence" v={c.dissent} bad />
          <p class="muted">
            {c.dissent >= UPRISING
              ? 'La ville est au bord du soulèvement.'
              : c.dissent >= UNREST
                ? 'Des rassemblements se forment. Desserrez l’étau, ou assumez la suite.'
                : 'Elle monte quand les libertés reculent et que la vie se dégrade.'}
          </p>
        </>
      )}
    </Sec>
  );
}
