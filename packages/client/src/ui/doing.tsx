/**
 * What somebody is really doing, as the map shows it. The town decides by ten minutes and may already count them as
 * arrived; on the map they are still on the way: the sheet always tells what one sees.
 */
import { ACTS, CHILD, type TagDTO } from '@mandat/shared';
import { useEffect, useState } from 'preact/hooks';
import { on, S, sky, tags } from '../state.ts';
import { afoot, inside, type Journey } from '../view/journeys.ts';

const BY = ['à pied', 'en voiture', 'en bus', 'à vélo', 'à moto'];
/** What one does at home, by the hour. */
const HOME: [number, string[]][] = [
  [9, ['Prépare sa journée', 'Prend un café', 'Écoute la radio']],
  [12, ['Fait le ménage', 'Lit le journal', 'Bricole', 'Étend le linge']],
  [14, ['Range la cuisine', 'Fait une pause', 'Lit un livre']],
  [18, ['Jardine ou bricole', 'Lit un livre', 'Téléphone à un proche', 'Fait le ménage']],
  [20, ['Prépare le dîner', 'Aide aux devoirs', 'Prend une douche', 'Regarde les informations']],
  [24, ['Regarde un film', 'Lit un livre', 'Joue aux cartes', 'Discute au salon']],
];
/** Seconds are not needed here: an activity picked by the hour stays the same for that hour. */
const pick = (l: string[], id: number, h: number) => l[(id * 7 + Math.floor(h)) % l.length];

export interface Doing {
  /** What, and where or towards where. */
  what: string;
  where: string;
}
export function doing(a: TagDTO): Doing {
  const j = S.trips.get(a.id) as Journey | undefined,
    where = a.place;
  if (j && !a.jail) {
    if (inside(j) && !j.next) return { what: 'S’apprête à partir', where: '' };
    if (afoot(j)) {
      if (j.o) return { what: 'Promène son chien', where: 'autour du quartier' };
      const bag = j.h === 1 ? (j.m === 1 ? ', les courses dans le coffre' : ', avec ses courses') : '',
        to = j.next || !a.at ? '' : `→ ${where}`;
      return { what: `En route ${BY[j.m] ?? ''}${bag}`, where: to };
    }
  }
  const { hour } = sky(),
    grown = a.age >= CHILD;
  if (a.act === 'work' && a.shift.startsWith('8') && hour >= 12.25 && hour < 13.25)
    return { what: 'Pause déjeuner', where };
  if (a.act === 'home' && a.at === a.home && a.at)
    return { what: grown ? pick(HOME.find(([h]) => hour < h)![1], a.id, hour) : 'Joue à la maison', where };
  if (a.act === 'leisure' && !grown) return { what: 'Joue', where };
  return { what: ACTS[a.act] ?? a.act, where };
}
/** Name and business of whoever the mouse rests on, beside it. */
export function HoverTag() {
  const [, again] = useState(0);
  useEffect(() => on('tag', () => again((n) => n + 1)), []);
  const t = S.tag,
    a = t && tags.get(t.id)?.a;
  if (!t || !a) return null;
  const { what, where } = doing(a),
    left = t.x > innerWidth - 260;
  return (
    <div
      class="hover-tag"
      role="tooltip"
      style={{
        left: left ? 'auto' : `${t.x + 16}px`,
        right: left ? `${innerWidth - t.x + 16}px` : 'auto',
        top: `${Math.min(t.y + 14, innerHeight - 90)}px`,
      }}
    >
      <b translate={false}>{a.name}</b>
      <span>{a.age} ans</span>
      {a.job && <span>{a.job}</span>}
      <span>
        {what}
        {where && (/^→/.test(where) ? ` ${where}` : ` · ${where}`)}
      </span>
    </div>
  );
}
