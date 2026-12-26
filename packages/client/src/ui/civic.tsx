/** Public life: municipal council, rumours, live debate and the local newspaper. */
import {
  type CityDTO,
  type DebateDTO,
  GROUP_COLORS,
  GROUPS,
  type PaperDTO,
  PROMISES,
  REPLIES,
  type RoundDTO,
  type RumourDTO,
  type RumourReply,
  TICKS_PER_DAY,
} from '@mandat/shared';
import { Ear, Mic, Send } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { cmd, notify, openAgent, S, send, setLayer } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, Chart, dateOf, days, eur, nf, plural, Sec, since } from './bits.tsx';

// --- Council ------------------------------------------------------------------------------------
/** Order of the groups around the room: neighbours stay distinguishable for every kind of eyesight. */
const ROOM = [1, 4, 0, 3, 2];
/** Seats of an assembly in rows, listed from left to right. */
function benches(n: number): [number, number][] {
  const rows = n > 9 ? 2 : 1,
    out: [number, number, number][] = [];
  const first = rows === 1 ? n : Math.round(n * 0.42);
  for (let r = 0; r < rows; r++) {
    const k = r ? n - first : first,
      R = rows === 1 ? 82 : 58 + r * 38;
    for (let i = 0; i < k; i++) {
      const t = k === 1 ? 0.5 : i / (k - 1);
      out.push([130 - Math.cos(Math.PI * t) * R, 112 - Math.sin(Math.PI * t) * R, t]);
    }
  }
  return out.sort((a, b) => a[2] - b[2]).map(([x, y]) => [x, y]);
}
export function Council({ c }: { c: CityDTO }) {
  const k = c.council,
    [at, setAt] = useState(0),
    l = [...k.seats].sort((a, b) => ROOM.indexOf(a.group) - ROOM.indexOf(b.group) || a.id - b.id),
    pos = benches(l.length),
    s = l.find((q) => q.id === at);
  if (!l.length)
    return (
      <p class="muted">
        Pas encore de conseil : il est élu dès qu’une centaine d’habitants vit ici. D’ici là, le maire décide seul.
      </p>
    );
  return (
    <>
      <p class="muted">
        Élu à la proportionnelle parmi les habitants. Il vote les ordonnances et toute hausse d’impôt au-delà de 10 %.
      </p>
      <svg class="chamber" viewBox="0 0 260 126">
        <title>Conseil municipal</title>
        {l.map((q, i) => (
          // biome-ignore lint/a11y/useSemanticElements: an SVG shape cannot be a button element
          <g
            key={q.id}
            role="button"
            tabIndex={0}
            aria-label={`${q.name}, ${GROUPS[q.group]}`}
            onClick={() => setAt(q.id)}
            onKeyDown={(e) => e.key === 'Enter' && setAt(q.id)}
          >
            <title>{`${q.name}, ${GROUPS[q.group]}`}</title>
            <circle cx={pos[i][0]} cy={pos[i][1]} r="17" fill="transparent" />
            <circle
              cx={pos[i][0]}
              cy={pos[i][1]}
              r="11"
              fill={GROUP_COLORS[q.group]}
              class={at === q.id ? 'seat on' : 'seat'}
            />
          </g>
        ))}
        <text x="130" y="112" text-anchor="middle">
          {l.length} sièges
        </text>
      </svg>
      <ul class="legend">
        {ROOM.map((g) => {
          const n = l.filter((q) => q.group === g).length;
          return n ? (
            <li key={g}>
              <i style={{ background: GROUP_COLORS[g] }} />
              {GROUPS[g]} <b>{n}</b>
            </li>
          ) : null;
        })}
      </ul>
      {s ? (
        <div class="box">
          <button type="button" class="link big" onClick={() => openAgent(s.id)}>
            {s.name}
          </button>
          <small>{GROUPS[s.group]}</small>
          <Bar label="Estime pour le maire" v={s.trust} />
          {c.mine && (
            <div class="cards">
              <button
                type="button"
                class="card"
                disabled={!k.talks}
                onClick={() => cmd({ k: 'lobby', seat: s.id, how: 'talk' })}
              >
                <b>Prendre un café</b>
                <small>{k.talks ? `Encore ${plural(k.talks, 'entretien')} aujourd’hui` : 'Revenez demain'}</small>
              </button>
              <button type="button" class="card" onClick={() => cmd({ k: 'lobby', seat: s.id, how: 'gift' })}>
                <b>Aider son quartier</b>
                <small>700 €. Les plus honnêtes le prendront mal.</small>
              </button>
            </div>
          )}
        </div>
      ) : (
        <p class="muted">Touchez un siège pour savoir qui l’occupe.</p>
      )}
    </>
  );
}
/** Expected outcome of a vote, and the way round it. */
export function Tally({ c, id }: { c: CityDTO; id: string }) {
  const n = c.council.votes?.[id],
    t = c.council.seats.length;
  if (n === undefined || !t || n * 2 > t) return null;
  return (
    <p class="tally">
      {c.policies.includes(id) ? 'Abrogation' : 'Adoption'} impossible aujourd’hui : {n} voix sur {t}.{' '}
      <button type="button" class="link" disabled={!!c.council.force} onClick={() => cmd({ k: 'force', id })}>
        {c.council.force ? `Passage en force possible dans ${days(c.council.force)}` : 'Passer en force'}
      </button>
    </p>
  );
}

// --- Rumours ------------------------------------------------------------------------------------
export function Rumours({ c }: { c: CityDTO }) {
  return (
    <Sec
      t="Ce qui se raconte"
      right={
        c.rumours.length ? (
          <button type="button" class="link" onClick={() => setLayer('rumour')}>
            {S.layerId === 'rumour' ? 'Masquer la carte' : 'Voir sur la carte'}
          </button>
        ) : undefined
      }
    >
      {c.rumours.length ? (
        c.rumours.map((r) => <Rumour key={r.id} r={r} c={c} />)
      ) : (
        <p class="muted">Pas de rumeur en ce moment. Ça ne durera pas.</p>
      )}
    </Sec>
  );
}
function Rumour({ r, c }: { r: RumourDTO; c: CityDTO }) {
  const now = S.tick / TICKS_PER_DAY;
  return (
    <div class="box rumour">
      <p class="hear">
        <Ear size={18} aria-hidden="true" /> « {r.text.charAt(0).toUpperCase() + r.text.slice(1)}. »
      </p>
      <Bar label="En ont entendu parler" v={r.heard} note={`${nf(r.heard)} %`} />
      {r.curve.length <= 2 && (
        <Bar label="Y croient" v={r.believe} bad={r.kind !== 'treasure'} note={`${nf(r.believe)} %`} />
      )}
      {r.curve.length > 2 && (
        <Chart
          xs={r.curve.map((_, i) => now - (r.curve.length - 1 - i))}
          ys={r.curve}
          fmt={(v) => `${nf(v)} % y croient`}
          label={(x) => {
            const d = Math.round(now - x);
            return d ? `il y a ${since(d)}` : 'aujourd’hui';
          }}
        />
      )}
      {r.used && (
        <>
          <p class="muted">
            {r.real ? 'Entre nous : c’est vrai.' : 'Entre nous : c’est faux.'}
            {r.source && (
              <>
                {' '}
                Première personne à l’avoir dit :{' '}
                <button type="button" class="link" onClick={() => openAgent(r.source![0])}>
                  {r.source[1]}
                </button>
                .
              </>
            )}
          </p>
          <div class="cards">
            {(Object.keys(REPLIES) as RumourReply[])
              .filter((k) => k !== 'admit' || r.real)
              .map((k) => (
                <button
                  type="button"
                  key={k}
                  class="card"
                  disabled={r.used!.includes(k) || c.money < REPLIES[k].cost}
                  onClick={() => cmd({ k: 'rumour', id: r.id, v: k })}
                >
                  <b>{REPLIES[k].name}</b>
                  <small>
                    {r.used!.includes(k)
                      ? 'Déjà fait'
                      : `${REPLIES[k].desc}${REPLIES[k].cost ? ` (${eur(REPLIES[k].cost)})` : ''}`}
                  </small>
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

// --- Debate -------------------------------------------------------------------------------------
const themeName = (t: string) =>
  t === 'attack'
    ? 'une attaque'
    : t === 'empathy'
      ? 'de l’écoute'
      : t === 'empty'
        ? 'rien de précis'
        : PROMISES[t]?.name;
const Grasp = ({ g }: { g: { theme: string; side: number; p: number } }) => (
  <>
    <b>{themeName(g.theme)}</b>
    {g.side ? (g.side > 0 ? ', pour' : ', contre') : ''}
    {g.p < 0.45 ? ' (peu clair)' : ''}
  </>
);
/** The player speaks in their own words; the city answers. */
export function DebateStage() {
  const c = S.cities.find((q) => q.election.candidates.some((k) => k.you && k.debate)),
    d = c?.election.candidates.find((k) => k.you)?.debate,
    [seen, setSeen] = useState(0),
    [out, setOut] = useState('');
  // A finished debate stays on screen until it is closed; an old one never comes back.
  const live = !!d && d.i < d.rounds.length,
    key = d ? `${c!.id}:${d.rival}:${c!.election.day}:${d.rounds[0].id}` : '';
  useEffect(() => {
    if (live) setOut(key);
  }, [live, key]);
  useEffect(() => setSeen(0), [key]);
  if (!c || !d || S.report || (!live && out !== key)) return null;
  const at = Math.min(seen, d.rounds.length - 1),
    r = d.rounds[at];
  return (
    <div class="veil">
      <div class="modal wide debate" role="dialog" aria-label="Débat télévisé">
        <header>
          <Mic size={18} aria-hidden="true" />
          <b>En direct de {c.name}</b>
          <span>
            Question {at + 1} sur {d.rounds.length}
          </span>
        </header>
        <p class="ask">
          <button type="button" class="link" onClick={() => openAgent(r.id)}>
            {r.who}
          </button>
          <q>{r.q}</q>
        </p>
        <p class="them">
          <b>{d.rival}</b>
          <q>{r.rival}</q>
        </p>
        {r.said ? (
          <Verdict
            r={r}
            d={d}
            last={at === d.rounds.length - 1}
            next={() => (at === d.rounds.length - 1 ? setOut('') : setSeen(at + 1))}
          />
        ) : (
          <Speech key={at} theme={r.theme} />
        )}
      </div>
    </div>
  );
}
function Speech({ theme }: { theme: string }) {
  const [t, setT] = useState(''),
    wait = useRef(0),
    g = S.grasp.text === t.trim() ? S.grasp : null;
  const type = (v: string) => {
    setT(v);
    clearTimeout(wait.current);
    if (v.trim()) wait.current = window.setTimeout(() => send({ t: 'grasp', text: v.trim() }), 220);
  };
  return (
    <form
      class="speech"
      onSubmit={(e) => {
        e.preventDefault();
        if (t.trim()) cmd({ k: 'speech', text: t.trim() });
      }}
    >
      <label>
        <span>Votre réponse, avec vos mots</span>
        <textarea
          value={t}
          maxLength={240}
          rows={3}
          placeholder={`« ${PROMISES[theme].name} » : que feriez-vous, concrètement ?`}
          onInput={(e) => type(e.currentTarget.value)}
        />
      </label>
      <p class="grasp" aria-live="polite">
        {g ? (
          <>
            Les électeurs comprendront : <Grasp g={g} />
          </>
        ) : (
          'Soyez précis : une proposition vaut mieux qu’un slogan.'
        )}
      </p>
      <button type="submit" class="btn" disabled={!t.trim()}>
        <Send size={16} aria-hidden="true" />
        Répondre
      </button>
    </form>
  );
}
function Verdict({ r, d, last, next }: { r: RoundDTO; d: DebateDTO; last: boolean; next: () => void }) {
  return (
    <>
      <p class="you">
        <b>Vous</b>
        <q>{r.said}</q>
      </p>
      <div class="score">
        <b>{r.score} %</b>
        <span>des électeurs préfèrent votre réponse. Ils ont compris : {r.got && <Grasp g={r.got} />}.</span>
      </div>
      <div class="crowd">
        {r.groups?.map(([l, v]) => (
          <Bar key={l} label={l} v={v} />
        ))}
      </div>
      <ul class="voices">
        {r.voices?.map((v) => (
          <li key={v.id + v.text} class={v.good ? 'good' : 'bad'}>
            <q>{v.text}</q>
            <button type="button" class="link" onClick={() => openAgent(v.id)}>
              {v.name}
            </button>
          </li>
        ))}
      </ul>
      <footer>
        <small>
          {last ? `Bilan du débat : ${d.gain >= 0 ? '+' : ''}${d.gain.toLocaleString('fr-FR')} d’élan` : ''}
        </small>
        <button type="button" class="btn" onClick={next}>
          {last ? 'Quitter le plateau' : 'Question suivante'}
        </button>
      </footer>
    </>
  );
}

// --- Newspaper ----------------------------------------------------------------------------------
export function Gazette({ c, view }: { c: CityDTO; view: View }) {
  const [n, setN] = useState(0),
    l = S.papers.city === c.id ? S.papers.l : [],
    p = l[n];
  useEffect(() => {
    send({ t: 'paper', city: c.id });
    setN(0);
  }, [c.id, c.paper]);
  if (!p) return <p class="muted">Le premier numéro paraîtra quand la ville comptera assez de lecteurs.</p>;
  const go = (q: { x?: number; y?: number; who?: number }) => {
    if (q.x !== undefined && q.y !== undefined) {
      view.look(q.x, q.y, 9);
      notify();
    } else if (q.who) openAgent(q.who);
  };
  return (
    <article class="paper">
      <header>
        <h3>{p.name}</h3>
        <p>
          <span>N° {p.n}</span>
          <span>{dateOf(p.day)}</span>
        </p>
      </header>
      <h4>{(p.x !== undefined && p.y !== undefined) || p.who ? <Go q={p} t={p.title} go={go} /> : p.title}</h4>
      {p.photo && (
        <figure class="blur">
          <div>
            <img src={view.legends.portrait(p.photo.k, 256, p.photo.n)} alt="Une silhouette, très floue" />
          </div>
          <figcaption>
            {p.photo.text} {p.photo.note}
          </figcaption>
        </figure>
      )}
      <p class="lead">{p.lead}</p>
      <dl>
        {p.figures.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>
              {nf(f.v)}
              {f.unit && ` ${f.unit}`}
              <small class={!f.d ? '' : f.d > 0 === f.up ? 'good' : 'bad'}>
                {f.d ? `${f.d > 0 ? '+' : '−'}${nf(Math.abs(f.d))}` : 'stable'}
              </small>
            </dd>
          </div>
        ))}
      </dl>
      {p.briefs.map((b) => (
        <section key={b.text}>
          <h5>{b.title}</h5>
          <p>{(b.x !== undefined && b.y !== undefined) || b.who ? <Go q={b} t={b.text} go={go} /> : b.text}</p>
        </section>
      ))}
      <Person title="Portrait" q={p.portrait} />
      <Person title="Courrier des lecteurs" q={p.letter} />
      <section>
        <h5>Côté nature</h5>
        <p>{p.corner}</p>
      </section>
      {p.whisper && (
        <section>
          <h5>Entendu au marché</h5>
          <p>{p.whisper}</p>
        </section>
      )}
      <footer>
        <button type="button" class="link" disabled={n >= l.length - 1} onClick={() => setN(n + 1)}>
          Numéro précédent
        </button>
        <button type="button" class="link" disabled={!n} onClick={() => setN(n - 1)}>
          Numéro suivant
        </button>
      </footer>
    </article>
  );
}
type Spot = { x?: number; y?: number; who?: number };
const Go = ({ q, t, go }: { q: Spot; t: string; go: (q: Spot) => void }) => (
  <button type="button" class="link" onClick={() => go(q)}>
    {t}
  </button>
);
const Person = ({ title, q }: { title: string; q: PaperDTO['portrait'] }) =>
  q && (
    <section>
      <h5>{title}</h5>
      <p>
        <button type="button" class="link" onClick={() => openAgent(q.id)}>
          {q.name}
        </button>
        . {q.text}
      </p>
    </section>
  );
