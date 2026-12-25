/** The aircraft of an airfield: each with its name, its hours and what it is doing, and the order book. */
import { FLEETS, fleetRoom, isFleetBase, planeName, TICKS_PER_DAY } from '@mandat/shared';
import { cmd, isGod, S } from '../state.ts';
import { Bar, eur, plural, Sec } from './bits.tsx';

export function Hangar({ id }: { id: number }) {
  const b = S.buildings.get(id);
  if (!b || b.st || !isFleetBase(b.type)) return null;
  const l = S.wild.planes.filter((t) => t.b === id),
    today = Math.floor(S.tick / TICKS_PER_DAY),
    mine = isGod() || b.city === S.me?.city,
    { name, price, old, check, wait } = FLEETS[b.type],
    water = b.type === 'rescue',
    room = fleetRoom(b.type, b.n),
    doing = (t: (typeof l)[number]) => {
      if (t.o) return 'En mission';
      if (t.d && t.d > today) return `${t.h ? 'En révision' : 'Livraison'}, encore ${plural(t.d - today, 'jour')}`;
      if (water) return 'Prêt à décoller';
      const q = S.lines.find((k) => k.id === t.l);
      if (!q) return 'Sans ligne : il attend';
      return `${q.on ? 'Vole' : 'Cloué au sol'} vers ${q.b < 0 ? 'l’étranger' : S.cities[q.b]?.name}`;
    };
  return (
    <Sec t={name}>
      {l.map((t) => (
        <article class="outlet" key={t.i}>
          <header>
            <b>{planeName(t.i, b.type)}</b>
            <small>{doing(t)}</small>
          </header>
          <Bar label="Usure" v={Math.min(100, Math.round((t.h / old) * 100))} bad />
          <p class="muted">
            {plural(t.h, 'heure')} de vol, {plural(t.n, water ? 'largage' : 'vol')}.{' '}
            {t.h > old
              ? 'Il a fait son temps : ses révisions durent quatre jours.'
              : `Prochaine révision dans ${plural(check - (t.h % check), 'heure')} de vol.`}
          </p>
          {mine && !t.o && (
            <button type="button" class="link" onClick={() => cmd({ k: 'plane', b: id, i: t.i })}>
              Vendre cet avion
            </button>
          )}
        </article>
      ))}
      {!l.length && (
        <p class="muted">{water ? 'Aucun avion : la région devra envoyer les siens.' : 'Aucun avion : aucun vol.'}</p>
      )}
      {!water && (
        <p class="muted">
          Chaque avion tient une ligne. Un avion de réserve évite d’annuler les vols un jour de révision.
        </p>
      )}
      {mine && l.length < room && (
        <button type="button" class="btn" onClick={() => cmd({ k: 'plane', b: id, i: 0 })}>
          Commander un avion ({eur(price)}, {plural(wait, 'jour')})
        </button>
      )}
    </Sec>
  );
}
