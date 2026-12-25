/** What the street wants tonight: a march to answer, and what to do about people living in an empty building. */
import {
  alongWay,
  type CityDTO,
  DEMANDS,
  headOf,
  MARCH_ANSWERS,
  MARCH_CHOICES,
  type MarchDTO,
  REHOUSED,
  SIGNED,
  SLOGANS,
  SQUAT_ANSWERS,
  SQUAT_CHOICES,
  type SquatAnswer,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  UNIONS,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, isGod, myCity, S } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, eur, plural, Sec } from './bits.tsx';

const MOOD = ['Foule calme', 'Foule tendue', 'Émeute'] as const;
/** What a riot has cost so far, in the words of the evening news. */
const damage = (m: MarchDTO) =>
  [
    m.b && plural(m.b, 'vitrine cassée', 'vitrines cassées'),
    m.h[2] && plural(m.h[2], 'voiture brûlée', 'voitures brûlées'),
    m.h[0] && `${plural(m.h[0], 'blessé')} dans la foule`,
    m.h[1] && plural(m.h[1], 'policier blessé', 'policiers blessés'),
    m.j && plural(m.j, 'arrestation'),
  ].filter(Boolean);
/** The march of one's own town, from the notice given the day before to the last banner folded. */
export function March({ view }: { view: View }) {
  const c = myCity(),
    m = c && S.wild.marches.find((q) => q.c === c.id),
    [open, setOpen] = useState(!matchMedia('(max-width: 760px), (max-height: 520px)').matches);
  if (!c || !m || S.panel || S.agent || S.building || S.tool || S.lapse || S.wrath) return null;
  const before = S.tick < m.at,
    wait = Math.max(1, Math.round((m.at - S.tick) / TICKS_PER_HOUR)),
    p = alongWay(m.way, headOf(m, S.tick)),
    u = m.s >= 0 ? UNIONS[m.s] : null,
    ask = m.s >= 0 ? c.unions[m.s] : null,
    toll = damage(m);
  return (
    <aside class={`alarm ${open ? '' : 'shut'}`} aria-label={`${u ? 'Grève' : 'Manifestation'} : ${SLOGANS[m.k]}`}>
      <button type="button" class="q-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <I.Megaphone size={24} aria-hidden="true" />
        <span>
          <b>« {SLOGANS[m.k]} »</b>
          <small>
            {before
              ? `${u ? `Grève, ${u.short} : cortège` : 'Manifestation'} dans ${wait > 30 ? plural(Math.round(wait / 24), 'jour') : plural(wait, 'heure')}`
              : `${plural(m.w.length, 'personne')}. ${m.f !== undefined ? 'Guérilla urbaine' : MOOD[m.l]}`}
          </small>
        </span>
        {open ? <I.ChevronUp size={18} /> : <I.ChevronDown size={18} />}
      </button>
      {open && (
        <div>
          {!!toll.length && <p>{toll.join(', ')}</p>}
          {c.stoppage && (
            <p>
              {c.stoppage.day > Math.floor(S.tick / TICKS_PER_DAY)
                ? 'Ne travailleront pas ce jour-là'
                : 'Au travail, il manque'}{' '}
              : <b>{plural(c.stoppage.n, 'personne')}</b>, {c.stoppage.p} % des postes.
            </p>
          )}
          <ul>
            {u && ask?.k && (
              <li>
                <span>
                  <b>Signer un accord</b>
                  <small>{DEMANDS[ask.k].deal}</small>
                </span>
                <button type="button" class="btn" onClick={() => cmd({ k: 'union', u: m.s as 0 | 1 | 2, v: 'grant' })}>
                  {ask.cost ? eur(ask.cost) : 'Signer'}
                </button>
              </li>
            )}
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
/** The three unions of a town: how many they are, how they feel, what they want, and what the mayor can do about it. */
export function Unions({ c }: { c: CityDTO }) {
  const mine = isGod() || myCity()?.id === c.id,
    today = Math.floor(S.tick / TICKS_PER_DAY),
    s = c.stoppage;
  return (
    <Sec t="Syndicats">
      {s && (
        <p class="tally">
          {s.u >= 0 ? UNIONS[s.u].name : 'Des habitants'} en grève{' '}
          {s.day > today ? `dans ${plural(s.day - today, 'jour')}` : s.day === today ? 'aujourd’hui' : 'hier'} :{' '}
          {plural(s.n, 'personne')}, {s.p} % des postes.
        </p>
      )}
      {UNIONS.map((u, i) => {
        const q = c.unions[i];
        return (
          <article class="union" key={u.id} style={{ '--camp': u.color }}>
            <header>
              <b>{u.name}</b>
              <small>
                {u.who}, {plural(q.n, 'membre')}
              </small>
            </header>
            <Bar label="Colère" v={q.a} bad />
            {q.k ? (
              <>
                <p>
                  <b>{DEMANDS[q.k].name}.</b> {DEMANDS[q.k].deal}
                </p>
                {q.word > today && (
                  <p class="muted">Ils attendent votre geste avant {plural(q.word - today, 'jour')}.</p>
                )}
                {mine && (
                  <footer>
                    <button
                      type="button"
                      class="btn"
                      onClick={() => cmd({ k: 'union', u: i as 0 | 1 | 2, v: 'grant' })}
                    >
                      Accepter{q.cost ? ` (${eur(q.cost)})` : ''}
                    </button>
                    {!q.word && (
                      <button
                        type="button"
                        class="btn ghost"
                        onClick={() => cmd({ k: 'union', u: i as 0 | 1 | 2, v: 'word' })}
                      >
                        Donner sa parole
                      </button>
                    )}
                  </footer>
                )}
              </>
            ) : (
              <p class="muted">Rien à réclamer en ce moment. {u.act}</p>
            )}
          </article>
        );
      })}
    </Sec>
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
