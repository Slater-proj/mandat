/** What the street wants tonight: a march to answer, and what to do about people living in an empty building. */
import {
  alongWay,
  headOf,
  MARCH_ANSWERS,
  MARCH_CHOICES,
  REHOUSED,
  SIGNED,
  SLOGANS,
  SQUAT_ANSWERS,
  SQUAT_CHOICES,
  type SquatAnswer,
  TICKS_PER_HOUR,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, isGod, myCity, S } from '../state.ts';
import type { View } from '../view/view.ts';
import { eur, plural, Sec } from './bits.tsx';

const MOOD = ['Foule calme', 'Foule tendue', 'Émeute'] as const;
/** The march of one's own town, from the notice given the day before to the last banner folded. */
export function March({ view }: { view: View }) {
  const c = myCity(),
    m = c && S.wild.marches.find((q) => q.c === c.id),
    [open, setOpen] = useState(!matchMedia('(max-width: 760px), (max-height: 520px)').matches);
  if (!c || !m || S.panel || S.agent || S.building || S.tool || S.lapse || S.wrath) return null;
  const before = S.tick < m.at,
    wait = Math.max(1, Math.round((m.at - S.tick) / TICKS_PER_HOUR)),
    p = alongWay(m.way, headOf(m, S.tick));
  return (
    <aside class={`alarm ${open ? '' : 'shut'}`} aria-label={`Manifestation : ${SLOGANS[m.k]}`}>
      <button type="button" class="q-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <I.Megaphone size={24} aria-hidden="true" />
        <span>
          <b>« {SLOGANS[m.k]} »</b>
          <small>
            {before
              ? `Manifestation dans ${plural(wait, 'heure')}`
              : `${plural(m.w.length, 'personne')}. ${MOOD[m.l]}${m.b ? `, ${plural(m.b, 'vitrine cassée', 'vitrines cassées')}` : ''}${m.j ? `, ${plural(m.j, 'arrestation')}` : ''}`}
          </small>
        </span>
        {open ? <I.ChevronUp size={18} /> : <I.ChevronDown size={18} />}
      </button>
      {open && (
        <div>
          <ul>
            {MARCH_ANSWERS.map((v) => (
              <li key={v}>
                <span>
                  <b>{MARCH_CHOICES[v].name}</b>
                  <small>{MARCH_CHOICES[v].desc}</small>
                </span>
                {m.v === v ? (
                  <em>
                    <I.Check size={16} /> Choisi
                  </em>
                ) : (
                  <button type="button" class="btn" onClick={() => cmd({ k: 'march', id: m.i, v })}>
                    Choisir
                  </button>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            class="link"
            onClick={() => {
              const at = view.streets.heads.get(m.i);
              view.look(at?.x ?? p.x, at?.z ?? p.y, 5);
            }}
          >
            {before ? 'Voir le point de rendez-vous' : 'Voir le cortège'}
          </button>
        </div>
      )}
    </aside>
  );
}
/** On the sheet of an abandoned building somebody lives in. */
export function Squat({ b }: { b: { id: number } }) {
  const s = S.wild.squats.find((q) => q.b === b.id);
  if (!s) return null;
  const mine = isGod() || myCity()?.id === s.c,
    price: Record<SquatAnswer, string> = {
      leave: 'Laisser',
      sign: `${eur(SIGNED * s.n)} / jour`,
      house: eur(REHOUSED * s.n),
      evict: 'Envoyer',
    };
  return (
    <Sec t="Immeuble occupé" right={<b>{plural(s.n, 'personne')}</b>}>
      <p>
        Des gens sans logement vivent ici.{' '}
        {s.v === 'evict'
          ? 'La police a reçu l’ordre d’évacuer.'
          : s.v === 'sign'
            ? 'Une convention les protège.'
            : 'Personne ne leur en a donné le droit.'}
      </p>
      <ul class="choices">
        {SQUAT_ANSWERS.map((v) => (
          <li key={v}>
            <span>
              <b>{SQUAT_CHOICES[v].name}</b>
              <small>{SQUAT_CHOICES[v].desc}</small>
            </span>
            {s.v === v ? (
              <em>
                <I.Check size={16} /> En cours
              </em>
            ) : (
              <button type="button" class="btn small" disabled={!mine} onClick={() => cmd({ k: 'squat', b: b.id, v })}>
                {price[v]}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Sec>
  );
}
