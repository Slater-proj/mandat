/** What can be done with a building once it stands: enlarge, modernise, repair, restyle; and train troops in a base. */
import {
  BASES,
  type BuildingInfoDTO,
  eraHue,
  eraName,
  genOf,
  HALL_COST,
  HALL_ROOFS,
  HALL_WALLS,
  HALL_YARDS,
  HALLS,
  hallLook,
  MAX_EXT,
  packHall,
  WORKS,
  type Work,
} from '@mandat/shared';
import { useState } from 'preact/hooks';
import { cmd, isGod, myCity, S } from '../state.ts';
import { Bar, eur, Sec } from './bits.tsx';
import { Lines } from './command.tsx';

const mine = (b: BuildingInfoDTO) => myCity()?.id === b.city || isGod();

/** Training line of a base, on the base itself. */
export function Recruit({ b }: { b: BuildingInfoDTO }) {
  const c = S.cities[b.city];
  if (!(BASES as string[]).includes(b.type) || !c?.mine || !mine(b)) return null;
  return (
    <Sec t="Former des unités">
      <Lines c={c} only={b.type} />
      <p class="muted">
        Les recrues sortent sur le parvis de la base. Sélectionnez-les sur la carte, ou passez en mode commandement,
        pour leur donner des ordres.
      </p>
    </Sec>
  );
}
export function Evolve({ b }: { b: BuildingInfoDTO }) {
  const c = S.cities[b.city],
    own = mine(b),
    next = genOf(c?.tech.done ?? []),
    done: Record<Work, string> = {
      extend: `Déjà ${MAX_EXT} ailes : le terrain est plein.`,
      renew: next > b.gen ? '' : 'À la pointe. La recherche ouvrira la suite.',
      repair: 'En parfait état.',
    };
  if (b.type === 'cabin' || !c) return null;
  const house = b.type === 'res' || b.type === 'com' || b.type === 'ind' || !!b.listing?.since;
  return (
    <>
      {b.type === 'hall' && own && !b.listing?.since && <HallStyle key={b.look} look={b.look} />}
      <Sec t="Évolution">
        <p class="tags">
          <span style={{ borderColor: `hsl(${eraHue(b.gen) * 360} 60% 45%)` }}>{eraName(b.gen)}</span>
          <span>{b.ext ? `${b.ext} extension${b.ext > 1 ? 's' : ''}` : 'Taille d’origine'}</span>
        </p>
        <Bar label="Usure" v={b.wear} bad />
        {house && !b.ruined && !b.listing?.since && (
          <p class="muted">
            Ses propriétaires le rénovent, le modernisent et l’agrandissent quand ils en ont les moyens.
          </p>
        )}
        {b.ruined && (
          <p class="muted">
            Ruine : plus elle attend, plus elle coûte cher à sauver. Un habitant peut la racheter pour la retaper, ou la
            ville s’en charge.
          </p>
        )}
        {own && b.ruined && (
          <button
            type="button"
            class="btn wide"
            disabled={c.money < b.works.repair}
            onClick={() => cmd({ k: 'improve', id: b.id, do: 'repair' })}
          >
            Sauver ce bâtiment : {eur(b.works.repair)}
          </button>
        )}
        {own && !house && !b.ruined && (
          <div class="cards one">
            {(Object.keys(WORKS) as Work[]).map((k) => {
              const p = b.works[k];
              return (
                <button
                  type="button"
                  class="card"
                  key={k}
                  disabled={!p || c.money < p}
                  onClick={() => cmd({ k: 'improve', id: b.id, do: k })}
                >
                  <b>
                    {WORKS[k].name}
                    {p > 0 && ` : ${eur(p)}`}
                  </b>
                  <small>{p ? WORKS[k].note : done[k]}</small>
                </button>
              );
            })}
          </div>
        )}
      </Sec>
    </>
  );
}
function HallStyle({ look }: { look: number }) {
  const [open, setOpen] = useState(false),
    [l, set] = useState(hallLook(look)),
    now = packHall(l) === look;
  const swatches = (name: string, list: readonly string[], k: 'wall' | 'roof') => (
    <>
      <h4>{name}</h4>
      <div class="swatches">
        {list.map((h, i) => (
          <button
            type="button"
            key={h}
            class={l[k] === i ? 'on' : ''}
            style={{ background: h }}
            aria-label={`${name} ${i + 1}`}
            aria-pressed={l[k] === i}
            onClick={() => set({ ...l, [k]: i })}
          />
        ))}
      </div>
    </>
  );
  const chips = (name: string, list: readonly string[], k: 'shape' | 'yard') => (
    <>
      <h4>{name}</h4>
      <div class="chips">
        {list.map((h, i) => (
          <button
            type="button"
            key={h}
            class={l[k] === i ? 'on' : ''}
            aria-pressed={l[k] === i}
            onClick={() => set({ ...l, [k]: i })}
          >
            {h}
          </button>
        ))}
      </div>
    </>
  );
  if (!open)
    return (
      <button type="button" class="btn wide" onClick={() => setOpen(true)}>
        Transformer la mairie
      </button>
    );
  return (
    <Sec t="Architecture de la mairie">
      {chips('Style', HALLS, 'shape')}
      {swatches('Murs', HALL_WALLS, 'wall')}
      {swatches('Toits', HALL_ROOFS, 'roof')}
      {chips('Place', HALL_YARDS, 'yard')}
      <button type="button" class="btn wide" disabled={now} onClick={() => cmd({ k: 'hall', ...l })}>
        {now ? 'Choisissez un style, des couleurs ou une place' : `Lancer les travaux (${eur(HALL_COST)})`}
      </button>
    </Sec>
  );
}
