/** Who the people of a town are, what they believe, what they hold against others, and who they answer to. */
import {
  BONDS,
  CAUSES,
  type CityDTO,
  CULTURE_IDS,
  type CultureId,
  cultureOf,
  DAYS_PER_YEAR,
  FAITHS,
  gulf,
  mindOf,
  purseDef,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { cmd, myCity, S } from '../state.ts';
import { Bar, dateOf, dayNow, days, eur, plural, Sec } from './bits.tsx';
import { Displacements } from './plunder.tsx';

const ICON: Record<CultureId, typeof I.X> = {
  mason: I.Pyramid,
  sailor: I.Anchor,
  warden: I.Castle,
  grove: I.TreeDeciduous,
  guild: I.Handshake,
  scholar: I.BookOpen,
  herder: I.Wheat,
  ember: I.Hammer,
};
const years = (day: number) => Math.floor((dayNow() - day) / DAYS_PER_YEAR);
const lasting = (day: number) => {
  const y = years(day);
  return y ? `depuis ${plural(y, 'an')}` : 'depuis cette année';
};
/** Faith shared by most believers, and how many share it. */
const creed = (c: CityDTO) => {
  const top = Math.max(...c.faiths.slice(1)),
    all = c.faiths.reduce((a, b) => a + b, 0) || 1;
  return top ? `${FAITHS[c.faiths.indexOf(top, 1)]} (${Math.round((100 * top) / all)} %)` : 'aucune qui domine';
};
const kinship = (a: CityDTO, b: CityDTO) => {
  const g = gulf(a.folk, b.folk);
  return g < 0.35
    ? 'Vous vous comprenez à demi-mot'
    : g < 0.65
      ? 'Vous vous comprenez, avec un effort'
      : 'Tout vous oppose';
};

/** Chosen once, while the first houses go up. */
export function Roots({ c }: { c: CityDTO }) {
  const [on, setOn] = useState<CultureId>(c.folk),
    k = cultureOf(on);
  if (!c.roots || myCity()?.id !== c.id) return null;
  return (
    <Sec t="D’où viennent vos habitants ?">
      <div class="cards">
        {CULTURE_IDS.map((id) => {
          const Icon = ICON[id];
          return (
            <button
              type="button"
              key={id}
              class={`card ${on === id ? 'on' : ''}`}
              aria-pressed={on === id}
              onClick={() => setOn(id)}
            >
              <Icon size={20} />
              <b>{cultureOf(id).name}</b>
            </button>
          );
        })}
      </div>
      <p>
        {k.desc} Foi la plus répandue : {FAITHS[k.faith]}.
      </p>
      <button type="button" class="btn" disabled={on === c.folk} onClick={() => cmd({ k: 'folk', id: on })}>
        {on === c.folk ? 'Ce sont les vôtres' : `Fonder la ville des ${k.name}`}
      </button>
      <p class="muted">Encore {days(c.roots)} pour choisir. Après, l’histoire est écrite.</p>
    </Sec>
  );
}

/** Tribute, resentment and the way out, from whichever side one looks. */
function Yoke({ c }: { c: CityDTO }) {
  const [sure, setSure] = useState(''),
    b = c.bond,
    mine = myCity(),
    B = b && BONDS[b.kind];
  if (!b || !B) return null;
  const lord = S.cities[b.lord],
    share = Math.round(b.share * 100),
    ask = (id: string, label: string, go: () => void) => (
      <button
        type="button"
        class={`btn ${sure === id ? 'danger' : 'ghost'}`}
        onClick={() => {
          if (sure === id) {
            go();
            setSure('');
          } else setSure(id);
        }}
      >
        {sure === id ? 'Confirmer' : label}
      </button>
    );
  return (
    <div class="yoke">
      <p>
        <I.Link2 size={16} />
        <span>
          <b>
            {B.name} de {lord.name}
          </b>{' '}
          {lasting(b.since)}. {B.desc}
        </span>
      </p>
      <Bar
        label="Colère"
        v={b.unrest}
        bad
        note={`${b.unrest} %, ${b.trend > 0.05 ? 'elle monte' : b.trend < -0.05 ? 'elle retombe' : 'stable'}`}
      />
      <p class="tags">
        <span>Tribut : {share} % des recettes</span>
        <span>Déjà versé : {eur(b.paid)}</span>
      </p>
      {mine?.id === c.id && (
        <>
          <div class="row">
            <button type="button" class="btn" onClick={() => cmd({ k: 'bond', city: b.lord, do: 'plead' })}>
              Demander l’indépendance
            </button>
            {ask('revolt', 'Se soulever', () => cmd({ k: 'bond', city: b.lord, do: 'revolt' }))}
          </div>
          <small>
            {lord.mayorPlayer ? 'Un autre joueur en décidera.' : `Chances d’un oui : ${b.mercy} %.`} Un soulèvement
            ouvre une guerre, sauf si {lord.name} se bat déjà ailleurs.
          </small>
        </>
      )}
      {mine?.id === b.lord && (
        <>
          <label class="slider">
            <span>
              Tribut<b>{share} %</b>
            </span>
            <input
              type="range"
              min="0"
              max={B.max * 100}
              step="1"
              value={share}
              onChange={(e) => cmd({ k: 'bond', city: c.id, do: 'share', v: +e.currentTarget.value / 100 })}
            />
          </label>
          <div class="row">
            {b.kind === 'colony' ? (
              <button type="button" class="btn ghost" onClick={() => cmd({ k: 'bond', city: c.id, do: 'loosen' })}>
                Rendre son autonomie
              </button>
            ) : (
              ask('tighten', 'En faire une colonie', () => cmd({ k: 'bond', city: c.id, do: 'tighten' }))
            )}
            {ask('free', 'Libérer', () => cmd({ k: 'bond', city: c.id, do: 'free' }))}
          </div>
        </>
      )}
    </div>
  );
}
function Feuds({ c }: { c: CityDTO }) {
  if (!c.feuds.length) return null;
  return (
    <ul class="feuds">
      {c.feuds.map((f) => {
        const o = S.cities[f.city];
        return (
          <li key={f.city}>
            <Bar label={`Rancune contre ${o.name}, ${lasting(f.since)}`} v={f.heat} bad />
            <small>
              {CAUSES[f.cause].replace('@', o.name)}.{f.wars > 0 && ` ${plural(f.wars, 'guerre')}.`}
              {f.acts > 0 && ` ${plural(f.acts, 'incident')} depuis.`}
            </small>
          </li>
        );
      })}
    </ul>
  );
}
/** Card of a town: its people, its mayor's turn of mind, its bonds, its grudges and the story it tells. */
export function Folk({ c }: { c: CityDTO }) {
  const k = cultureOf(c.folk),
    Icon = ICON[c.folk],
    mine = myCity(),
    m = c.mind ? mindOf(c.mind) : null;
  return (
    <div class="folk">
      <p class="who">
        <Icon size={20} />
        <span>
          <b>{k.name}</b>
          <small>{k.desc}</small>
        </span>
      </p>
      <blockquote>« {k.motto} »</blockquote>
      <p class="tags">
        <span>Foi : {creed(c)}</span>
        {mine && mine.id !== c.id && <span>{kinship(mine, c)}</span>}
      </p>
      {m && (
        <p>
          <b>{c.mayor}</b>, tempérament <b>{m.name.toLowerCase()}</b>. {m.desc}
        </p>
      )}
      <p>
        Comptes : <b>{c.ledger.toLowerCase()}</b>.{' '}
        {c.guarded > 0
          ? `Sous tutelle encore ${days(c.guarded)} : un préfet tient la caisse, plus personne ne lui prête.`
          : c.purse && (
              <>
                Gestion <b>{purseDef(c.purse).name.toLowerCase()}</b>. {purseDef(c.purse).desc}
              </>
            )}
      </p>
      <Yoke c={c} />
      <Feuds c={c} />
      <Displacements c={c} />
      {c.tales.length > 0 && (
        <details>
          <summary>Son histoire, en {plural(c.tales.length, 'date')}</summary>
          <ol class="annals">
            {[...c.tales].reverse().map(([d, t], i) => (
              <li key={`${d}-${i}`}>
                <b>{dateOf(d)}</b>
                <div>{t}</div>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
