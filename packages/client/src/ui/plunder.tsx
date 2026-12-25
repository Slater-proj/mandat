/** Marvels on the move: what a winner may carry off, where the crates are, and how to give one back. */
import {
  type BuildingInfoDTO,
  backPrice,
  type CityDTO,
  haulPrice,
  isMarvel,
  type Loot,
  marvelOf,
  pleaPrice,
  rooted,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  takeHours,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, S, setTool } from '../state.ts';
import { eur, plural, Sec } from './bits.tsx';

const mine = () => S.me?.city ?? -1,
  town = (i: number) => S.cities[i]?.name ?? 'une ville disparue';
/** Crates of this marvel wait in our town: it is put up again for nothing. */
export const crated = (t: string) => S.plunder.loot.find((l) => l.t === t && l.phase === 'crates' && l.to === mine());
/** Time left, in words. */
function left(l: Loot) {
  const h = Math.max(1, Math.ceil((l.until - S.tick) / TICKS_PER_HOUR));
  return h < 48 ? `${h} h` : plural(Math.round(h / 24), 'jour');
}
/** What asks for a second press: it cannot be undone. */
function Sure({ label, note, off, go }: { label: string; note?: string; off?: boolean; go: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <button
      type="button"
      class="btn"
      disabled={off}
      onClick={() => {
        if (sure) go();
        setSure(!sure);
      }}
    >
      {sure ? `Confirmer${note ? ` : ${note}` : ''}` : label}
    </button>
  );
}
/** One displaced marvel, and what the reader may do about it. */
function Displaced({ l }: { l: Loot }) {
  const d = marvelOf(l.t)!,
    me = mine(),
    c = S.cities[me],
    where = {
      taking: `en démontage, encore ${left(l)}`,
      road: `${l.way.length ? 'sur la route' : 'par la mer et les airs'} vers ${town(l.to)}, encore ${left(l)}`,
      crates: `en caisses à ${town(l.to)}`,
      stands: `remontée à ${town(l.to)}`,
    }[l.phase],
    plea = l.plea && l.plea.until * TICKS_PER_DAY > S.tick ? l.plea : null,
    own = l.to === me,
    theirs = l.from === me && !own;
  return (
    <div class="yoke">
      <p>
        <I.Package size={16} />
        <span>
          <b>{d.name}</b>, {where}.{' '}
          {l.home ? 'Elle rentre chez elle.' : l.from >= 0 ? `Prise à ${town(l.from)}.` : 'Sa ville n’existe plus.'}
          {l.hp < 95 && ` État : ${l.hp} %.`}
        </span>
      </p>
      {own && l.phase === 'crates' && (
        <button type="button" class="btn" onClick={() => setTool({ k: 'build', type: l.t })}>
          <I.MapPin size={18} /> Choisir où la remonter (gratuit, {d.size} sur {d.size} cases)
        </button>
      )}
      {own && !l.home && l.from >= 0 && (
        <>
          <Sure
            label={
              plea
                ? `La rendre contre ${eur(plea.sum)}`
                : l.phase === 'taking'
                  ? 'Renoncer, et la laisser à sa ville'
                  : `La rendre : ${eur(backPrice(d))}`
            }
            note="elle repart"
            off={!plea && l.phase !== 'taking' && (c?.money ?? 0) < backPrice(d)}
            go={() => cmd({ k: 'loot', do: 'back', id: l.id })}
          />
          <small>
            {plea ? `${town(l.from)} paie ce prix pour la retrouver. ` : ''}Tant qu’elle est chez vous, la rancune de{' '}
            {town(l.from)} ne retombe pas. La rendre sans rien demander l’apaise plus qu’une vente.
          </small>
        </>
      )}
      {theirs && !l.home && l.phase !== 'taking' && (
        <>
          <button
            type="button"
            class="btn"
            disabled={(c?.money ?? 0) < pleaPrice(d)}
            onClick={() => cmd({ k: 'loot', do: 'plea', id: l.id })}
          >
            La réclamer contre {eur(pleaPrice(d))}
          </button>
          <small>Gagner une guerre contre {town(l.to)} la fait aussi revenir, à ses frais.</small>
        </>
      )}
    </div>
  );
}
/** In the sheet of a town: every displaced marvel it lost or holds. */
export function Displacements({ c }: { c: CityDTO }) {
  const l = S.plunder.loot.filter((q) => q.to === c.id || q.from === c.id);
  return (
    <>
      {l.map((q) => (
        <Displaced key={q.id} l={q} />
      ))}
    </>
  );
}
/** In the sheet of a marvel: the offer made to a winner, or the story of these stones. */
export function Spoils({ b }: { b: BuildingInfoDTO }) {
  if (!isMarvel(b.type)) return null;
  const d = marvelOf(b.type)!,
    me = mine(),
    l = S.plunder.loot.find((q) => q.b === b.id),
    right = S.plunder.spoils.find((q) => q.city === me && q.from === b.city);
  if (!l && !right) return null;
  const eng = [...S.units.values()].some((u) => u.c === me && u.k === 'eng'),
    price = haulPrice(d, eng);
  return (
    <Sec t={right ? 'Prise de guerre' : 'Merveille déplacée'}>
      {l && <Displaced l={l} />}
      {right &&
        l?.phase !== 'taking' &&
        (rooted(b.type) ? (
          <p class="muted">Celle-ci ne se démonte pas : elle tient au sol.</p>
        ) : (
          <>
            <p>
              Vous avez gagné : ses pierres peuvent partir pour {town(me)}. Vos équipes les numérotent, un convoi les
              emporte, et vous choisissez où la remonter.
            </p>
            <p class="tags">
              <span>{takeHours(d)} h de démontage</span>
              <span>{eng ? 'Par votre génie' : 'Par des entreprises, faute de génie : 35 % plus cher'}</span>
              <span>Encore {plural(Math.max(1, right.until - Math.floor(S.tick / TICKS_PER_DAY)), 'jour')}</span>
            </p>
            <Sure
              label={`Emporter cette merveille : ${eur(price)}`}
              note="toute la région s’en souviendra"
              off={(S.cities[me]?.money ?? 0) < price}
              go={() => cmd({ k: 'loot', do: 'take', id: b.id })}
            />
            <small>
              {town(b.city)} vous en voudra tant qu’elle ne l’aura pas retrouvée, et les autres villes vous feront moins
              confiance. La route peut l’abîmer.
            </small>
          </>
        ))}
    </Sec>
  );
}
