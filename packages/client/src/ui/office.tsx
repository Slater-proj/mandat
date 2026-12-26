/** Ideas, of one person or of a whole town, and the town hall as a visitor sees it. */
import { AXES, AXIS_LABEL, type Axis, type BuildingInfoDTO, PROMISES } from '@mandat/shared';
import { openAgent, S } from '../state.ts';
import { Bar, plural, Sec } from './bits.tsx';

/** Where somebody stands between two ideas, in words. */
const leaning = (x: Axis, v: number) => {
  const k = Math.abs(v),
    side = AXIS_LABEL[x][v > 0 ? 1 : 0];
  return k < 12 ? 'Sans avis' : k < 35 ? `Plutôt ${side.toLowerCase()}` : k < 65 ? side : `Très ${side.toLowerCase()}`;
};
/** One line per axis: the bar grows from the middle towards the side it leans to. `zoom`: averages stay close to zero. */
export function Ideas({ v, zoom = 1 }: { v: number[]; zoom?: number }) {
  return (
    <>
      {AXES.map((x, i) => {
        const k = Math.max(-100, Math.min(100, (v[i] ?? 0) * zoom));
        return (
          <div class="axis" key={x}>
            <b>{leaning(x, k)}</b>
            <i role="img" aria-label={`${AXIS_LABEL[x][0]} ou ${AXIS_LABEL[x][1]} : ${leaning(x, k)}`}>
              <u style={{ left: `${50 + Math.min(0, k) * 0.5}%`, width: `${Math.max(1.5, Math.abs(k) * 0.5)}%` }} />
            </i>
            <span>{AXIS_LABEL[x][0]}</span>
            <span>{AXIS_LABEL[x][1]}</span>
          </div>
        );
      })}
    </>
  );
}
const WINGS: [number, string][] = [
  [-60, 'Très à gauche'],
  [-28, 'À gauche'],
  [-9, 'Centre gauche'],
  [9, 'Au centre'],
  [28, 'Centre droit'],
  [60, 'À droite'],
  [101, 'Très à droite'],
];
export function Office({ b }: { b: BuildingInfoDTO }) {
  const o = b.office,
    c = S.cities[b.city];
  if (!o || !c) return null;
  return (
    <Sec t="Le maire">
      <div class="office">
        <span>
          {o.agent ? (
            <button type="button" class="link big" onClick={() => openAgent(o.agent)}>
              {o.name}
            </button>
          ) : (
            <b>{o.name}</b>
          )}
          <br />
          <small class="muted">
            {o.mandate > 1 ? `${o.mandate}e mandat` : '1er mandat'}
            {o.years > 0 && `, depuis ${plural(o.years, 'an')}`}
          </small>
        </span>
        <blockquote>{o.thought}</blockquote>
      </div>
      <Bar label="Confiance des habitants" v={o.trust} />
      <h4>Bord politique : {WINGS.find(([m]) => o.wing < m)![1].toLowerCase()}</h4>
      <div class="wing">
        <i style={{ left: `${50 + o.wing * 0.48}%` }} />
      </div>
      <p class="ends">
        <span>Gauche</span>
        <span>Droite</span>
      </p>
      {o.mind ? <p>{o.mind}</p> : <p class="muted">D’après les ordonnances en vigueur dans la ville.</p>}
      <details class="more">
        <summary>Ses idées, sujet par sujet</summary>
        <Ideas v={o.axes} />
      </details>
      <h4>Ses projets</h4>
      {o.works.length ? (
        o.works.map((q, i) => (
          <Bar
            key={`${q.b}${i}`}
            label={q.name}
            v={q.pct}
            note={q.stage === 'building' ? 'en chantier' : `${q.pct} % payés`}
          />
        ))
      ) : (
        <p class="muted">Aucun grand chantier en cours.</p>
      )}
      {o.needs.length > 0 && <p class="muted">Ce que la ville attend encore : {o.needs.join(', ').toLowerCase()}.</p>}
      {o.promises.length > 0 && (
        <>
          <h4>Ses promesses</h4>
          <ul class="list">
            {o.promises.map(([k, kept]) => (
              <li key={k} class={kept ? 'pos' : 'neg'}>
                <b>{PROMISES[k].name}</b>
                <small>{kept ? 'Tenue à ce jour' : 'Pas encore tenue'}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sec>
  );
}
