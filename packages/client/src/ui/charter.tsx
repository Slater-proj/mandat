/** The charter of a town, article by article, and the evening a mayor speaks to the square. */
import {
  ARTICLE_IDS,
  ARTICLE_THEMES,
  type ArticleDTO,
  type ArticleId,
  type ArticleTheme,
  ASSENTS,
  type Assent,
  articleOf,
  CHARTER_FROM,
  type CharterDTO,
  type CityDTO,
  FAITHS,
  PARTS,
  POLICIES,
  PROMISES,
  RERUN,
  REVISION,
  rivals,
  SPEAK_AT,
  SPEECH_THEMES,
  speechLines,
  type Theme,
  TICKS_PER_DAY,
  TONES,
  type Tone,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { cmd, myCity, S, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { dateOf, dayNow, days, eur, nf, plural, Sec, Sheet } from './bits.tsx';

type Desk = NonNullable<CharterDTO['desk']>;
const HOW: Record<Assent, string> = {
  council: 'voté par le conseil',
  people: 'voté par les habitants',
  decree: 'imposé par décret',
};
const ordinal = (n: number) => (n === 1 ? 'premier' : String(n));

/** Two-sided, always: what the article gives, then what it takes. */
function Sides({ id }: { id: ArticleId }) {
  const d = articleOf(id);
  return (
    <ul class="pros">
      {d.good.map((x) => (
        <li key={x} class="good">
          {x}
        </li>
      ))}
      {d.bad.map((x) => (
        <li key={x} class="bad">
          {x}
        </li>
      ))}
      {d.lean !== 0 && (
        <li class="tilt">
          Pousse vers {d.lean > 0 ? 'l’autorité' : 'les libertés'} ({Math.abs(d.lean)})
        </li>
      )}
      {(d.holds || d.bars) && (
        <li class="tilt">
          {[
            d.holds && `Garantit : ${POLICIES[d.holds].name.toLowerCase()}, un tiers moins cher`,
            d.bars && `Interdit : ${d.bars.map((b) => POLICIES[b].name.toLowerCase()).join(', ')}`,
          ]
            .filter(Boolean)
            .join('. ')}
        </li>
      )}
    </ul>
  );
}
/** The ways to get a change through, each with the result to expect and its price. */
function Vote({ c, k, id, on }: { c: CityDTO; k: Desk; id: ArticleId; on: boolean }) {
  const [seats, people] = k.votes[id] ?? [0, 0],
    more = !k.right,
    shut =
      k.wait > 0 ? `Possible dans ${days(k.wait)}` : more && c.trust < REVISION.need ? 'Trop peu de confiance' : '',
    ways: [Assent, string, boolean, boolean][] = [
      [
        'council',
        k.seats ? `${seats} voix pour sur ${k.seats}. Il en faut ${k.need}.` : 'Pas encore de conseil',
        k.seats > 0,
        seats >= k.need,
      ],
      [
        'people',
        `Environ ${people} % de oui${k.poll ? `. ${eur(k.poll)}${c.money < k.poll ? ', la caisse n’y suffit pas' : ''}` : ', à main levée'}`,
        c.money >= k.poll,
        people > 50,
      ],
    ];
  if (k.decree) ways.push(['decree', 'Passe toujours. La colère monte, le tribunal guette.', true, true]);
  return (
    <div class="ways">
      {more && (
        <p class="muted">
          Ce mandat a déjà changé un article. Une révision de plus coûte {REVISION.trust} points de confiance et
          refroidit le conseil.
        </p>
      )}
      {ways.map(([w, t, can, good]) => (
        <button
          type="button"
          key={w}
          class={`card way ${good ? 'yes' : 'non'}`}
          disabled={!!shut || !can}
          onClick={() => cmd({ k: 'charter', id, on, how: w })}
        >
          <b>{ASSENTS[w].name}</b>
          <small>{shut || t}</small>
        </button>
      ))}
    </div>
  );
}
/** One article in force, as written on the wall of the town hall. */
function Written({ c, a, n }: { c: CityDTO; a: ArticleDTO; n: number }) {
  const [open, setOpen] = useState(false),
    d = articleOf(a.id),
    k = c.charter.desk,
    liked = c.charter.liked[a.id] ?? 0;
  return (
    <li>
      <button type="button" class="art" aria-expanded={open} onClick={() => setOpen(!open)}>
        <small>Article {ordinal(n)}</small>
        <b>
          {d.name}
          {a.id === 'creed' && c.charter.creed ? ` : ${FAITHS[c.charter.creed].toLowerCase()}` : ''}
        </b>
        <q>{d.text}</q>
        <span class="by">
          {dateOf(a.day)}, sous {a.by}, {HOW[a.way]}. {liked} % des habitants l’approuvent.
        </span>
      </button>
      {open && (
        <div class="art-b">
          <Sides id={a.id} />
          {k && (
            <>
              <h4>Retirer cet article</h4>
              <Vote c={c} k={k} id={a.id} on={false} />
            </>
          )}
        </div>
      )}
    </li>
  );
}
/** An article one could write. Opens to show both sides, then the vote to expect. */
function Draft({ c, id, k }: { c: CityDTO; id: ArticleId; k: Desk }) {
  const [open, setOpen] = useState(false),
    d = articleOf(id),
    gone = rivals(
      c.charter.articles.map((a) => a.id),
      id,
    ),
    small = c.pop < d.from,
    [seats, people] = k.votes[id] ?? [0, 0],
    likely = (k.seats > 0 && seats >= k.need) || people > 50;
  return (
    <div class={`draft ${open ? 'open' : ''}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>
          <b>{d.name}</b>
          <small>{d.text}</small>
        </span>
        <em class={small ? '' : likely ? 'yes' : 'non'}>
          {small ? `dès ${d.from} hab.` : likely ? 'à portée' : 'mal parti'}
        </em>
      </button>
      {open && (
        <div class="art-b">
          <Sides id={id} />
          {gone.length > 0 && (
            <p class="swap">
              <I.Replace size={15} aria-hidden="true" /> Remplace « {gone.map((g) => articleOf(g).name).join(' », « ')}{' '}
              »
            </p>
          )}
          {!small && <Vote c={c} k={k} id={id} on />}
        </div>
      )}
    </div>
  );
}
/** Where the mandate stands with the charter, in one sentence. */
const standing = (k: Desk) =>
  k.right
    ? k.wait > 0
      ? `La ville vient de dire non. Le sujet revient dans ${days(k.wait)}.`
      : 'Ce mandat peut changer un article : en écrire un, ou en retirer un. Rien ne presse, et ne rien changer est aussi un choix.'
    : 'Vous avez utilisé la révision de ce mandat. La prochaine viendra avec le mandat suivant.';

export function Constitution({ c, close }: { c: CityDTO; close: () => void }) {
  const h = c.charter,
    k = h.desk,
    s = h.speech,
    limit = h.articles.some((a) => a.id === 'limit');
  return (
    <Sheet title="Constitution" sub="Les règles au-dessus des lois. Une seule change par mandat." onClose={close}>
      {k && !k.open ? (
        <Sec t="Pas encore de charte">
          <p>
            À {nf(c.pop)} habitants, on s’arrange entre voisins. La charte s’ouvrira à {CHARTER_FROM} habitants : vous
            pourrez alors parler sur la place et écrire un premier article.
          </p>
        </Sec>
      ) : (
        <>
          {!!k?.speak && <Invite k={k} />}
          <div class="parchment">
            <h3>Charte de {c.name}</h3>
            {h.articles.length ? (
              <ol>
                {h.articles.map((a, i) => (
                  <Written key={a.id} c={c} a={a} n={i + 1} />
                ))}
              </ol>
            ) : (
              <p>Page blanche. {k ? 'Le premier article portera votre nom.' : 'Personne n’a encore rien gravé ici.'}</p>
            )}
          </div>
          {limit && (
            <p class="warn">
              Au-delà de deux mandats de suite, il faut {RERUN} % de confiance pour se représenter. Aujourd’hui :{' '}
              {Math.round(c.trust)} %, {c.mandate}
              {c.mandate > 1 ? 'e' : 'er'} mandat.
            </p>
          )}
          {h.vow && (
            <Sec t="Parole donnée sur la place">
              <p>
                <b>{PROMISES[h.vow.p].name}.</b> {PROMISES[h.vow.p].desc}
              </p>
              <p class="muted">La ville jugera dans {days(Math.max(1, h.vow.due - dayNow()))}.</p>
            </Sec>
          )}
          {s && s.heard >= PARTS.length && (
            <Sec t="Dernier discours">
              <p>
                {s.by}, {TONES[s.tone].name.toLowerCase()}, {SPEECH_THEMES[s.theme].name.toLowerCase()} :{' '}
                <b>{s.won} %</b> de la place conquise, {plural(s.crowd, 'personne')} venue{s.crowd > 1 ? 's' : ''}{' '}
                écouter.
                {!!k?.glow &&
                  ` Le conseil s’en souvient : votes ${k.glow > 0 ? 'plus faciles' : 'plus difficiles'} pour quelques jours.`}
              </p>
            </Sec>
          )}
          {k && (
            <Sec t="Réviser la charte">
              <p class="muted">{standing(k)}</p>
              {(Object.keys(ARTICLE_THEMES) as ArticleTheme[]).map((t) => (
                <div class="theme" key={t}>
                  <h4>{ARTICLE_THEMES[t]}</h4>
                  {ARTICLE_IDS.filter((id) => articleOf(id).theme === t && !h.articles.some((a) => a.id === id)).map(
                    (id) => (
                      <Draft key={id} c={c} id={id} k={k} />
                    ),
                  )}
                </div>
              ))}
            </Sec>
          )}
        </>
      )}
    </Sheet>
  );
}
const Invite = ({ k }: { k: Desk }) => (
  <div class="invite">
    <I.Megaphone size={22} aria-hidden="true" />
    <div>
      <b>La place vous attend</b>
      <small>
        Un discours d’investiture se fait dans les premiers jours du mandat : encore {days(k.speak)}. Réussi, il rend la
        révision de la charte plus facile.
      </small>
    </div>
    <button type="button" class="btn" onClick={() => compose(true)}>
      Préparer le discours
    </button>
  </div>
);

// --- Writing the speech ----------------------------------------------------------------------------------------------
let writing = false,
  redraw = () => {};
/** Opens or closes the notes of the speech, from anywhere. */
export const compose = (on: boolean) => {
  writing = on;
  redraw();
};
const Pulse = ({ v }: { v?: number }) => (
  <i class="pulse" aria-hidden="true">
    <u style={{ width: `${v ?? 0}%` }} class={(v ?? 0) >= 55 ? 'ok' : (v ?? 0) >= 40 ? 'mid' : 'low'} />
  </i>
);
function Notes({ c, k }: { c: CityDTO; k: Desk }) {
  const top = <K extends string>(l: Partial<Record<K, number>>, all: K[]) =>
      all.reduce((a, b) => ((l[b] ?? 0) > (l[a] ?? 0) ? b : a)),
    tones = Object.keys(TONES) as Tone[],
    themes = Object.keys(SPEECH_THEMES) as Theme[],
    [tone, setTone] = useState<Tone>('unite'),
    [theme, setTheme] = useState<Theme>(() => top(k.likes, themes)),
    [vow, setVow] = useState(''),
    // What people wait for, and one promise that costs nothing, for whoever dares.
    offers = [...k.vows.filter(([, done]) => !done).slice(0, 3), ...k.vows.filter(([, done]) => done).slice(0, 1)],
    left = Math.max(10, Math.min(48, c.election.day - 10 - dayNow())),
    lines = speechLines({ tone, theme, vow, days: left, mandate: c.mandate }, c.id);
  return (
    <div class="veil">
      <div class="modal wide podium" role="dialog" aria-label="Discours d’investiture">
        <header>
          <I.Megaphone size={18} aria-hidden="true" />
          <b>Discours d’investiture</b>
          <button type="button" class="x" onClick={() => compose(false)} aria-label="Fermer">
            <I.X size={20} />
          </button>
        </header>
        <fieldset>
          <legend>Le ton</legend>
          <div class="cards">
            {tones.map((t) => (
              <button
                type="button"
                key={t}
                class={`card ${tone === t ? 'on' : ''}`}
                aria-pressed={tone === t}
                onClick={() => setTone(t)}
              >
                <b>{TONES[t].name}</b>
                <small>{TONES[t].desc}</small>
                <Pulse v={k.tones[t]} />
                <small class="v">{k.tones[t] ?? 0} % d’oreilles favorables</small>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Le sujet</legend>
          <div class="cards three">
            {themes.map((t) => (
              <button
                type="button"
                key={t}
                class={`card ${theme === t ? 'on' : ''}`}
                aria-pressed={theme === t}
                onClick={() => setTheme(t)}
              >
                <b>{SPEECH_THEMES[t].name}</b>
                <Pulse v={k.likes[t]} />
                <small class="v">{k.likes[t] ?? 0} %</small>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>La promesse</legend>
          <p class="muted">
            Jugée dans {days(left)}, devant tout le monde. Tenue, elle vous grandit ; oubliée, elle vous suit.
          </p>
          <div class="cards">
            {offers.map(([id, done]) => (
              <button
                type="button"
                key={id}
                class={`card ${vow === id ? 'on' : ''}`}
                aria-pressed={vow === id}
                onClick={() => setVow(id)}
              >
                <b>{PROMISES[id].name}</b>
                <small>{PROMISES[id].desc}</small>
                {done && <small class="v">Déjà vrai : peu de risque, peu d’applaudissements.</small>}
              </button>
            ))}
            <button type="button" class={`card ${vow ? '' : 'on'}`} aria-pressed={!vow} onClick={() => setVow('')}>
              <b>Ne rien promettre</b>
              <small>Sans risque. Les plus honnêtes apprécient.</small>
            </button>
          </div>
        </fieldset>
        <blockquote>
          {lines.map((l, i) => (
            <p key={PARTS[i]}>{l}</p>
          ))}
        </blockquote>
        <footer>
          <small>Votre voix portera devant la mairie, à {SPEAK_AT} heures.</small>
          <button
            type="button"
            class="btn"
            onClick={() => {
              cmd({ k: 'address', tone, theme, vow });
              compose(false);
              setPanel('');
            }}
          >
            Convoquer la place
          </button>
        </footer>
      </div>
    </div>
  );
}
/** Brings the camera in front of the town hall. On a phone the square stays above the words. */
const square = (c: CityDTO, view: View) => {
  const b = [...S.buildings.values()].find((q) => q.type === 'hall' && q.city === c.id);
  if (!b) return;
  const a = view.facing(b),
    low = innerWidth <= 760 ? 0.4 : 0;
  view.look(b.x + b.n / 2 + Math.sin(a) * 1.2 + low, b.y + b.n / 2 + Math.cos(a) * 1.2 + low, 3.6);
};
const ANSWERS: [number, string][] = [
  [75, 'La place gronde de joie'],
  [58, 'On applaudit'],
  [42, 'Des murmures, dans les deux sens'],
  [25, 'Quelques sifflets'],
  [0, 'On siffle'],
];
const answer = (v: number) => ANSWERS.find(([k]) => v >= k)![1];
/** The evening itself: the words arrive one part after the other, and the square answers each of them. */
function Live({ c, view, close }: { c: CityDTO; view: View; close: () => void }) {
  const s = c.charter.speech!,
    over = s.heard >= PARTS.length,
    lines = speechLines(s, c.id),
    // The part being spoken is on screen while the square has not answered yet.
    said = Math.min(PARTS.length, s.heard + 1);
  return (
    <section class="live" aria-label={`Discours de ${s.by}`}>
      <header>
        <I.Mic size={17} aria-hidden="true" />
        <b>{over ? `La place de ${c.name} se vide` : `En direct de la place, ${c.name}`}</b>
        <button type="button" class="x" onClick={close} aria-label="Fermer">
          <I.X size={18} />
        </button>
      </header>
      <ol aria-live="polite">
        {lines.slice(0, said).map((l, i) => (
          <li key={PARTS[i]} class={i === s.heard ? 'now' : ''}>
            <q>{l}</q>
            {s.shares[i] !== undefined && (
              <small class={s.shares[i] >= 58 ? 'good' : s.shares[i] < 42 ? 'bad' : ''}>
                {answer(s.shares[i])} : {s.shares[i]} %
              </small>
            )}
          </li>
        ))}
      </ol>
      <footer>
        <small>
          {over
            ? `${plural(s.crowd, 'personne')} sur la place, ${s.won} % de conquis.${
                c.charter.vow ? ` Promesse jugée dans ${days(Math.max(1, c.charter.vow.due - dayNow()))}.` : ''
              }`
            : `${plural(s.crowd, 'personne')} écoute${s.crowd > 1 ? 'nt' : ''}`}
        </small>
        {over && c.charter.desk?.right ? (
          <button
            type="button"
            class="btn"
            onClick={() => {
              close();
              setPanel('charter');
            }}
          >
            Écrire dans la charte
          </button>
        ) : (
          <button type="button" class="btn" onClick={() => square(c, view)}>
            Voir la place
          </button>
        )}
      </footer>
    </section>
  );
}
/** Everything the charter brings to the screen outside its own page. */
export function Tribune({ view }: { view: View }) {
  const [, tick] = useState(0),
    [out, setOut] = useState(''),
    [later, setLater] = useState(-1),
    [met, setMet] = useState('');
  useEffect(() => {
    redraw = () => tick((n) => n + 1);
    return () => {
      redraw = () => {};
    };
  }, []);
  const c = myCity(),
    k = c?.charter.desk,
    s = c?.charter.speech,
    key = s ? `${c!.id}:${s.at}` : '',
    on = !!s && s.heard < PARTS.length && S.tick >= s.at - 3;
  useEffect(() => {
    if (on) setMet(key);
  }, [on, key]);
  if (!c || S.report || S.lapse) return null;
  if (writing && k?.speak) return <Notes c={c} k={k} />;
  if (s && met === key && out !== key && !S.panel && !S.agent && !S.building)
    return <Live c={c} view={view} close={() => setOut(key)} />;
  if (!k?.speak || later === c.mandate || S.panel || S.agent || S.building || S.tool || c.mine?.crises.length)
    return null;
  return (
    <div class="crisis-pill tribune">
      <button type="button" onClick={() => compose(true)}>
        <I.Megaphone size={17} aria-hidden="true" />
        Discours d’investiture
      </button>
      <button type="button" class="x" onClick={() => setLater(c.mandate)} aria-label="Plus tard">
        <I.X size={16} />
      </button>
    </div>
  );
}
/** A reminder under an ordinance the charter has settled. */
export function Settled({ c, id }: { c: CityDTO; id: string }) {
  const a = c.charter.articles.find((q) => {
    const d = articleOf(q.id);
    return d.holds === id || d.bars?.includes(id);
  });
  return a ? (
    <small class="lean">
      {articleOf(a.id).holds === id ? 'Garantie' : 'Interdite'} par la charte : « {articleOf(a.id).name} »
    </small>
  ) : null;
}
/** When people were called to the square, for the page of political life. */
export const convened = (c: CityDTO) => {
  const s = c.charter.speech;
  return s && s.heard < PARTS.length
    ? `${s.by} parle devant la mairie ${Math.floor(s.at / TICKS_PER_DAY) > dayNow() ? 'demain' : 'ce soir'} à ${SPEAK_AT} heures.`
    : '';
};
