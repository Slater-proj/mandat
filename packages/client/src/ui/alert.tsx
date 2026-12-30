/** What cannot wait: a sky about to fall, and a letter with a wax seal. */
import {
  MEASURE_KEYS,
  MEASURES,
  POWERS_FAR,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  WRATHS,
  type WrathId,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, myCity, S } from '../state.ts';
import { dayNow, days, eur, plural } from './bits.tsx';
import { sceneOpen } from './quest.tsx';

export const WRATH_ICON: Record<WrathId, typeof I.X> = {
  hurricane: I.CloudLightning,
  tornado: I.Tornado,
  freeze: I.ThermometerSnowflake,
  scorch: I.ThermometerSun,
  deluge: I.CloudRainWind,
  meteor: I.Orbit,
};
const wait = (ticks: number) =>
  ticks < TICKS_PER_DAY * 2
    ? plural(Math.max(1, Math.round(ticks / TICKS_PER_HOUR)), 'heure')
    : days(Math.round(ticks / TICKS_PER_DAY));

/** Disaster on its way or under way, with the orders a mayor can give. */
export function Sky() {
  const q = S.wrath,
    c = myCity(),
    [open, setOpen] = useState(!matchMedia('(max-width: 760px), (max-height: 520px)').matches);
  if (!q || S.tick >= q.until || S.panel || S.agent || S.building || S.tool || S.lapse) return null;
  const Ic = WRATH_ICON[q.k],
    d = WRATHS[q.k],
    here = S.tick >= q.from;
  return (
    <aside class={`alarm ${open ? '' : 'shut'}`} aria-label={`Alerte : ${d.name}`}>
      <button type="button" class="q-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Ic size={24} aria-hidden="true" />
        <span>
          <b>{d.name}</b>
          <small>{here ? `Encore ${wait(q.until - S.tick)}` : `Dans ${wait(q.from - S.tick)}`}</small>
        </span>
        {open ? <I.ChevronUp size={18} /> : <I.ChevronDown size={18} />}
      </button>
      {open && (
        <div>
          <p>{d.desc}</p>
          {here && q.hurt > 0 && (
            <p>
              {plural(q.hurt, 'bâtiment touché', 'bâtiments touchés')}
              {q.lost > 0 && `, ${plural(q.lost, 'détruit')}`}.
            </p>
          )}
          {c?.mine && (
            <ul>
              {MEASURE_KEYS.filter((m) => (MEASURES[m].on as readonly WrathId[]).includes(q.k)).map((m) => {
                const o = MEASURES[m],
                  on = c.measures.includes(m);
                return (
                  <li key={m}>
                    <span>
                      <b>{o.name}</b>
                      <small>{o.desc}</small>
                    </span>
                    {on ? (
                      <em>
                        <I.Check size={16} /> En place
                      </em>
                    ) : (
                      <button type="button" class="btn" onClick={() => cmd({ k: 'measure', id: m })}>
                        {o.perCap ? eur(o.perCap * Math.max(40, c.pop)) : 'Ordonner'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
/** An ultimatum from beyond the map, then the days spent under fire. */
export function Ultimatum() {
  const t = S.market?.threat,
    c = myCity(),
    [hide, setHide] = useState('');
  if (!t || !c || t.city !== c.id || S.report || S.lapse || sceneOpen()) return null;
  const P = POWERS_FAR[t.power],
    fire = t.stage === 'strikes',
    key = `${t.power}${t.stage}${t.tribute}`,
    left = days(Math.max(1, t.until - dayNow())),
    due = Math.round(t.tribute * (fire ? 1.5 : 1));
  if (hide === key)
    return (
      <button type="button" class="crisis-pill war" onClick={() => setHide('')}>
        <I.Siren size={17} />
        {fire ? `Sous les missiles, encore ${left}` : `Ultimatum, ${left}`}
      </button>
    );
  return (
    <div class="veil">
      <div class="modal" role="dialog" aria-label={`Ultimatum : ${P.name}`}>
        <h2>{fire ? `${P.name} frappe ${c.name}` : `${P.name} exige ${eur(t.tribute)}`}</h2>
        <p>
          {fire
            ? `Aucun camion ne sort, aucun bateau n’entre. ${plural(t.hit, 'missile a touché', 'missiles ont touché')} la ville, ${plural(t.shot, 'a été abattu', 'ont été abattus')}. Tenez encore ${left}.`
            : `${P.desc} Vous avez ${left} pour répondre. Ensuite, les missiles.`}
        </p>
        <div class="choices">
          <button type="button" onClick={() => cmd({ k: 'threat', do: 'pay' })}>
            <b>Payer {eur(due)}</b>
            <small>Tout s’arrête. Les habitants n’aiment pas, et l’adresse circulera.</small>
          </button>
          {!t.talked && (
            <button type="button" onClick={() => cmd({ k: 'threat', do: 'talk' })}>
              <b>Négocier</b>
              <small>Une seule tentative. De bonnes relations, des alliés et une armée pèsent lourd.</small>
            </button>
          )}
          {!fire && (
            <button type="button" onClick={() => cmd({ k: 'threat', do: 'refuse' })}>
              <b>Refuser</b>
              <small>
                Blocus et missiles pendant quelques jours. Batteries antiaériennes et abris sauvent des vies.
              </small>
            </button>
          )}
        </div>
        <footer>
          <button type="button" class="link" onClick={() => setHide(key)}>
            {fire ? 'Retour à la ville' : 'Plus tard'}
          </button>
        </footer>
      </div>
    </div>
  );
}
