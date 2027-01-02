/** Marks on the map for what a mayor should not have to look for: what has just been destroyed, and streets that are full. */
import { BUILDINGS, cx, cy, idx } from '@mandat/shared';
import * as I from 'lucide-preact';
import { myCity, openStreet, S } from '../state.ts';
import type { View } from '../view/view.ts';

/** Days a ruin is pointed at, and marks shown at once: after a bombing, the smoke says enough. */
const FRESH = 3,
  MOST = 10;
export function Marks({ view }: { view: View }) {
  const c = myCity();
  if (!c) return null;
  const ruins = S.wild.ruins
      .filter((q) => q.age < FRESH && !q.cart && S.owner[idx(q.x, q.y)] === c.id + 1)
      .sort((a, b) => a.age - b.age)
      .slice(0, MOST),
    tight = c.mine?.tight ?? [];
  if (!ruins.length && !tight.length) return null;
  const hold = (key: string, x: number, z: number) => (e: HTMLElement | null) => {
    if (e) view.marks.set(key, { e, x, z });
    else view.marks.delete(key);
  };
  return (
    <div class="labels marks">
      {ruins.map((q) => (
        <button
          type="button"
          key={`r${q.i}`}
          class="lost"
          ref={hold(`r${q.i}`, q.x + q.n / 2, q.y + q.n / 2)}
          onClick={() => view.look(q.x + q.n / 2, q.y + q.n / 2, 9)}
        >
          <I.HousePlug size={15} aria-hidden="true" />
          <span>
            <b>{BUILDINGS[q.t].name}</b>
            <small>{q.why || 'détruit'}</small>
          </span>
        </button>
      ))}
      {tight.map((q) => (
        <button
          type="button"
          key={`t${q.at}`}
          class="full"
          ref={hold(`t${q.at}`, cx(q.at) + 0.5, cy(q.at) + 0.5)}
          onClick={() => {
            openStreet(q.at);
            view.look(cx(q.at), cy(q.at), 14);
          }}
        >
          <I.TrafficCone size={15} aria-hidden="true" />
          <span>
            <b>{q.lv === 1 ? 'Rue trop petite' : 'Avenue saturée'}</b>
            <small>{`${q.load} % de sa capacité`}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
