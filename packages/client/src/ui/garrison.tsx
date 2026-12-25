/** Sheet of a building that troops hold, or could hold: who is inside, what the walls are worth, in and out. */
import { BUILDINGS, coverIn, MEN, STUFF } from '@mandat/shared';
import * as I from 'lucide-preact';
import { cmd, S, select, setCommand } from '../state.ts';
import { garrisonOf, onFoot } from '../view/garrison.ts';
import { plural, Sec } from './bits.tsx';

export function Garrison({ id }: { id: number }) {
  const b = S.buildings.get(id),
    me = S.me?.city ?? -1;
  if (!b || b.st) return null;
  const g = garrisonOf(b),
    war = S.wars.find((w) => w.a === me || w.b === me),
    foe = war ? (war.a === me ? war.b : war.a) : -1,
    held = g.city >= 0,
    mine = g.city === me,
    ours = b.city === me,
    free = [...S.units.values()]
      .filter((u) => u.c === me && !u.b && onFoot(u) && u.k !== 'eng')
      .sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)),
    may =
      g.rooms > 0 &&
      (ours ? !!war || BUILDINGS[b.type].cat !== 'zone' : b.city === foe && b.type !== 'hall') &&
      free.length > 0;
  if (!held && !may) return null;
  const stop = Math.round((1 - coverIn(g.stuff, held ? g.dug : 1)) * 100),
    left = g.rooms - (mine ? g.units.length : 0),
    n = Math.min(held && !mine ? 5 : left, free.length),
    send = () => cmd({ k: 'order', ids: free.slice(0, n).map((u) => u.i), v: 'enter', target: b.id });
  return (
    <Sec
      t={
        held
          ? mine
            ? 'Tenu par vos soldats'
            : `Tenu par les soldats de ${S.cities[g.city]?.name}`
          : 'Tenir ce bâtiment'
      }
    >
      {held && (
        <p class={mine ? 'state' : 'state off'}>
          {plural(g.men, 'soldat')} en {plural(g.units.length, 'escouade')}, sur {g.rooms} places d’escouade
          {g.cut ? '. Encerclés, ils vont manquer de tout.' : ''}
        </p>
      )}
      <p class="muted">
        {STUFF[g.stuff].name} : {held ? 'arrête' : 'arrêtera'} {stop} % des coups{!held && ', sacs de sable en place'}.
        {g.reach > 0.2 && ` Depuis les étages, on tire ${Math.round((g.reach / 1.8) * 100)} % plus loin.`}
        {held && b.hp < 60 && ' Les murs sont près de céder.'}
      </p>
      {held && !mine && (
        <p class="muted">
          Pour les déloger : artillerie ou chars contre les murs, fumigènes du génie, assaut à plusieurs contre un, ou
          encerclement.
        </p>
      )}
      {!held && ours && war && b.type === 'res' && (
        <p class="muted">Les habitants iront ailleurs le temps des combats. La ville leur verse une indemnité.</p>
      )}
      <div class="row">
        {may && n > 0 && (
          <button type="button" class="btn" onClick={send}>
            <I.DoorOpen size={18} />{' '}
            {held && !mine ? `Donner l’assaut (${plural(n, 'escouade')})` : `Y envoyer ${plural(n, 'escouade')}`}
          </button>
        )}
        {mine && (
          <>
            <button
              type="button"
              class="btn ghost"
              onClick={() => {
                const ids = g.units.map((u) => u.i);
                setCommand(true);
                select(ids);
              }}
            >
              <I.Users size={18} /> Les choisir
            </button>
            <button
              type="button"
              class="btn ghost"
              onClick={() => cmd({ k: 'order', ids: g.units.map((u) => u.i), v: 'leave' })}
            >
              <I.LogOut size={18} /> Faire sortir
            </button>
          </>
        )}
      </div>
    </Sec>
  );
}
/** One line for the command bar about chosen troops who hold something. */
export function insideNote(ids: number[]): string {
  const l = ids.map((i) => S.units.get(i)).filter((u) => u?.b),
    houses = new Set(l.map((u) => u!.b)).size,
    men = l.reduce((n, u) => n + MEN[u!.k as 'inf'], 0);
  if (!l.length) return '';
  const cut = l.some((u) => u!.d) ? ', encerclés' : '';
  return `${men} soldats au plus dans ${plural(houses, 'bâtiment')}${cut}. `;
}
