/** What can be done with a building once it stands: enlarge, modernise, repair, restyle; and train troops in a base. */
import {
  BASES,
  BEDS,
  BUILDINGS,
  type BuildingInfoDTO,
  CENTRES,
  DRESS_COST,
  eraHue,
  eraName,
  GROUNDS,
  type GreenLook,
  genOf,
  greenLook,
  HALL_COST,
  HALL_ROOFS,
  HALL_WALLS,
  HALL_YARDS,
  HALLS,
  hallLook,
  isGreen,
  isMarvel,
  MAX_EXT,
  matterOf,
  PLANTINGS,
  packGreen,
  packHall,
  SEATS,
  WORKS,
  type Work,
} from '@mandat/shared';
import { useEffect, useState } from 'preact/hooks';
import { cmd, fire, isGod, myCity, S } from '../state.ts';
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
  const house = b.type === 'res' || b.type === 'com' || b.type === 'off' || b.type === 'ind' || !!b.listing?.since;
  return (
    <>
      {b.type === 'hall' && own && !b.listing?.since && <HallStyle key={b.look} look={b.look} />}
      {isGreen(b.type) && own && !b.listing?.since && <Compose key={`${b.id} ${b.look}`} b={b} />}
      <Sec t="Évolution">
        <p class="tags">
          <span style={{ borderColor: `hsl(${eraHue(b.gen) * 360} 60% 45%)` }}>{eraName(b.gen)}</span>
          <span>{b.ext ? `${b.ext} extension${b.ext > 1 ? 's' : ''}` : 'Taille d’origine'}</span>
          {!isMarvel(b.type) && !isGreen(b.type) && (
            <span title={matterOf(b.m).note}>
              {b.rag ? 'Rafistolé avec des planches et de la tôle' : matterOf(b.m).name}
            </span>
          )}
        </p>
        <Bar label="Usure" v={b.wear} bad />
        {house && !b.ruined && !b.listing?.since && (
          <p class="muted">
            Ses propriétaires le rénovent, le modernisent et l’agrandissent quand ils en ont les moyens.
          </p>
        )}
        {b.rise && own && (
          <>
            <button
              type="button"
              class="card"
              disabled={!!b.rise.why || c.money < b.rise.price}
              onClick={() => {
                const at = S.buildings.get(b.id);
                if (at) cmd({ k: 'densify', x0: at.x, y0: at.y, x1: at.x, y1: at.y });
              }}
            >
              <b>
                {b.lv > 2 ? 'Ajouter des étages' : 'Passer à l’étape supérieure'}
                {!b.rise.why && ` : ${eur(b.rise.price)}`}
              </b>
              <small>
                {b.rise.why ||
                  'La ville paie une partie des travaux au lieu d’attendre que le quartier attire les promoteurs.'}
              </small>
            </button>
            {b.rise.floors > 0 && (
              <p class="muted">
                {b.rise.floors > 1 ? `${b.rise.floors} étages aujourd’hui.` : 'De plain-pied aujourd’hui.'}
              </p>
            )}
          </>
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
            {(isGreen(b.type) ? (['repair'] as const) : (Object.keys(WORKS) as Work[])).map((k) => {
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
/** The mayor as a gardener: every choice shows on the map at once, and is paid for at the end. */
function Compose({ b }: { b: BuildingInfoDTO }) {
  const was = greenLook(b.look, S.buildings.get(b.id)?.v ?? 0),
    [l, set] = useState(was),
    price = DRESS_COST * BUILDINGS[b.type].size ** 2,
    same = packGreen(l) === packGreen(was),
    money = myCity()?.money ?? 0;
  const show = (q: GreenLook | null) => {
    S.draft = q && { id: b.id, look: packGreen(q) };
    fire('draft');
  };
  useEffect(() => () => show(null), []);
  const pick = (k: keyof GreenLook, i: number) => {
    const q = { ...l, [k]: i };
    set(q);
    show(q);
  };
  const chips = (name: string, list: readonly string[], k: keyof GreenLook) => (
    <>
      <h4>{name}</h4>
      <div class="chips">
        {list.map((h, i) => (
          <button
            type="button"
            key={h}
            class={l[k] === i ? 'on' : ''}
            aria-pressed={l[k] === i}
            onClick={() => pick(k, i)}
          >
            {h}
          </button>
        ))}
      </div>
    </>
  );
  return (
    <Sec t="Composer ce lieu">
      <p class="muted">Chaque choix se voit tout de suite sur la carte. Rien n’est payé avant le début des travaux.</p>
      {chips('Au centre', CENTRES, 'centre')}
      {chips('Au sol', GROUNDS, 'ground')}
      {chips('Plantations', PLANTINGS, 'plants')}
      {chips('Pour s’installer', SEATS, 'seats')}
      <h4>Fleurs</h4>
      <div class="swatches">
        {BEDS.map((h, i) => (
          <button
            type="button"
            key={h}
            class={l.bloom === i ? 'on' : ''}
            style={{ background: h }}
            aria-label={`Fleurs ${i + 1}`}
            aria-pressed={l.bloom === i}
            onClick={() => pick('bloom', i)}
          />
        ))}
      </div>
      <button
        type="button"
        class="btn wide"
        disabled={same || money < price}
        onClick={() => cmd({ k: 'compose', id: b.id, ...l })}
      >
        {same ? 'Choisissez un sol, des plantes, un monument' : `Lancer les travaux (${eur(price)})`}
      </button>
    </Sec>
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
