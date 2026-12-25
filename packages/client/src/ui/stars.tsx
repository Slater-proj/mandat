/** Famous people of a town: what they do, who knows them, and what the town hall may do about it. */
import { BACK_DAYS, type CityDTO, ESCORT_COST, MEDAL_COST, renown, STAR_ARTS, type StarDTO } from '@mandat/shared';
import { cmd, isGod, myCity, openAgent, S } from '../state.ts';
import { Bar, dayNow, eur, Sec, Switch } from './bits.tsx';

/** Where people would turn round on them, the town they live in aside. */
const beyond = (s: StarDTO) =>
  S.cities
    .filter((c) => c.id !== s.c && s.f[c.id] >= 30)
    .map((c) => c.name)
    .join(', ');
export const starLine = (s: StarDTO) =>
  `${STAR_ARTS[s.a].who}, ${renown(Math.max(...s.f))}${s.w ? `, connu pour « ${s.w} »` : ''}`;

export function Stars({ c }: { c: CityDTO }) {
  const mine = isGod() || myCity()?.id === c.id,
    l = S.wild.stars.filter((s) => s.c === c.id);
  if (!l.length) return null;
  return (
    <Sec t="Célébrités">
      {l.map((s) => {
        const far = beyond(s),
          left = s.k - dayNow();
        return (
          <article class="creed star" key={s.i}>
            <button type="button" class="link big" onClick={() => openAgent(s.i)}>
              {s.n}
            </button>
            <small>{starLine(s)}</small>
            <Bar label={`Renommée à ${c.name}`} v={s.f[c.id]} />
            <small>
              {s.g.length ? `${s.g.length} garde${s.g.length > 1 ? 's' : ''} du corps` : 'Sort sans garde du corps'}
              {far && `, connu aussi à ${far}`}
              {s.m && ', médaille de la ville'}
              {s.b > 0 && `, arrêté par ${s.l.length} admirateurs en ce moment`}
            </small>
            {mine && (
              <>
                <Switch
                  label={`Escorte de police, ${eur(ESCORT_COST)} par jour`}
                  on={s.e}
                  set={() => cmd({ k: 'star', id: s.i, v: 'escort' })}
                />
                <div class="row">
                  <button
                    type="button"
                    class="btn small"
                    disabled={left > 0}
                    title={`Une fois tous les ${BACK_DAYS} jours. Une vedette qui n’aime pas votre politique refuse, et le dit.`}
                    onClick={() => cmd({ k: 'star', id: s.i, v: 'back' })}
                  >
                    {left > 0 ? `Soutien dans ${left} j` : 'Demander son soutien'}
                  </button>
                  {!s.m && (
                    <button type="button" class="btn small" onClick={() => cmd({ k: 'star', id: s.i, v: 'medal' })}>
                      Remettre la médaille, {eur(MEDAL_COST)}
                    </button>
                  )}
                </div>
              </>
            )}
          </article>
        );
      })}
    </Sec>
  );
}
