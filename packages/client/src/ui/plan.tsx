/** Planning a city: loans, districts and their laws, bus and tram lines, and the adviser. */
import {
  type CityDTO,
  cx,
  cy,
  instalment,
  LENDERS,
  LOCAL_KEYS,
  LOCAL_LAWS,
  type LocalLaw,
  MAX_LOCAL,
  MAX_QUARTERS,
  MAX_ROUTES,
  MAX_VEHICLES,
  METRO_POP,
  type OfferDTO,
  QUARTER_HUES,
  type QuarterDTO,
  ROUTE_HUES,
  ROUTES,
  type RouteDTO,
  rateFor,
  TERMS,
  VISIONS,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { cmd, fire, isGod, myCity, notify, S, send, setTool, startRoute, tint } from '../state.ts';
import { sketch } from '../view/routing.ts';
import type { View } from '../view/view.ts';
import { Bar, days, eur, nf, plural, Sec, Switch } from './bits.tsx';
import { ForestBar } from './nature.tsx';

const pct = (v: number) => `${(v * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`,
  years = (d: number) => plural(d / 24, 'an');

// --- Loans ------------------------------------------------------------------------------------------------
export function Loans({ c }: { c: CityDTO }) {
  const f = c.mine?.finance,
    [open, setOpen] = useState('');
  if (!f)
    return (
      <Sec t="Dette">
        <p>
          Note {c.credit.note}. {c.credit.debt ? `${eur(c.credit.debt)} à rembourser.` : 'Aucune dette.'}
        </p>
      </Sec>
    );
  return (
    <Sec t="Emprunts" right={<b class={`note n${c.credit.note[0]}`}>{c.credit.note}</b>}>
      <p class="muted">
        {f.debt ? `${eur(f.debt)} restent à rembourser. ` : 'Aucune dette. '}
        Votre note fixe les taux : {f.score} sur 100.
      </p>
      <details class="why">
        <summary>Comment cette note est calculée</summary>
        <ul>
          {f.why.map(([t, v]) => (
            <li key={t}>
              <span>{t}</span>
              <b class={v < 0 ? 'bad' : 'good'}>
                {v > 0 ? '+' : ''}
                {v}
              </b>
            </li>
          ))}
        </ul>
      </details>
      {f.loans.length > 0 && (
        <ul class="lines">
          {f.loans.map((l) => (
            <li key={l.id}>
              <I.Landmark size={20} />
              <span>
                <b>
                  {l.k === 'city' ? S.cities[l.from]?.name : LENDERS[l.k].name}, {eur(l.sum)}
                </b>
                <small>
                  {eur(l.daily)} par jour, encore {days(l.left)}
                  {l.missed > 0 && `. ${plural(l.missed, 'échéance manquée', 'échéances manquées')} de suite`}
                </small>
              </span>
              <button type="button" class="link" onClick={() => cmd({ k: 'repay', id: l.id })}>
                Solder
              </button>
            </li>
          ))}
        </ul>
      )}
      <div class="offers">
        {f.offers.map((o) => {
          const key = `${o.k}${o.from}`;
          return (
            <Offer
              key={key}
              o={o}
              score={f.score}
              open={open === key}
              toggle={() => setOpen(open === key ? '' : key)}
            />
          );
        })}
      </div>
    </Sec>
  );
}
function Offer({ o, score, open, toggle }: { o: OfferDTO; score: number; open: boolean; toggle: () => void }) {
  const [part, setPart] = useState(0.5),
    [days, setDays] = useState<(typeof TERMS)[number]>(48),
    d = LENDERS[o.k],
    sum = Math.max(500, Math.round((o.max * part) / 100) * 100),
    rate = rateFor(o.k, score, days / 24),
    daily = instalment(sum, rate, days);
  return (
    <div class={`offer ${open ? 'on' : ''}`}>
      <button type="button" disabled={!o.max} aria-expanded={open} onClick={toggle}>
        <span>
          <b>{o.k === 'city' ? S.cities[o.from]?.name : d.name}</b>
          <small>{o.max ? d.desc : o.why}</small>
        </span>
        {o.max > 0 && <em>jusqu’à {eur(o.max)}</em>}
      </button>
      {open && o.max > 0 && (
        <div>
          <label class="slider">
            <span>
              Somme <b>{eur(sum)}</b>
            </span>
            <input
              type="range"
              min="0.05"
              max="1"
              step="0.05"
              value={part}
              onInput={(e) => setPart(+e.currentTarget.value)}
            />
          </label>
          <fieldset class="chips" aria-label="Durée">
            {TERMS.map((t) => (
              <button
                type="button"
                key={t}
                class={days === t ? 'on' : ''}
                aria-pressed={days === t}
                onClick={() => setDays(t)}
              >
                {years(t)}
              </button>
            ))}
          </fieldset>
          <p>
            Taux de {pct(rate)} par an : <b>{eur(daily)} par jour</b>, soit {eur(daily * days)} en tout.
          </p>
          <p class="muted">{d.risk}</p>
          <button
            type="button"
            class="btn"
            onClick={() => {
              cmd({ k: 'loan', from: o.k, city: o.from, sum, days });
              toggle();
            }}
          >
            Emprunter {eur(sum)}
          </button>
        </div>
      )}
    </div>
  );
}

// --- Districts ----------------------------------------------------------------------------------------------
const hue = (q: QuarterDTO) => QUARTER_HUES[(q.id - 1) % QUARTER_HUES.length];
export function Quarters({ c }: { c: CityDTO }) {
  const own = !!c.mine,
    [name, setName] = useState('');
  // The map shows the districts as long as this page is open.
  useEffect(() => {
    tint('quarters');
    return () => tint('');
  }, []);
  return (
    <>
      <p class="muted">
        Un quartier garde les lois de la ville et y ajoute les siennes. Dessinez-le sur la carte, puis choisissez ses
        règles : ceux qui y vivent les jugeront.
      </p>
      {!c.quarters.length && !own && <p>Cette ville n’a pas découpé son territoire.</p>}
      {c.quarters.map((q) => (
        <Quarter key={q.id} q={q} own={own} />
      ))}
      {own && c.quarters.length < MAX_QUARTERS && (
        <form
          class="inline"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            cmd({ k: 'quarter', name: name.trim() });
            setName('');
          }}
        >
          <input
            aria-label="Nom du nouveau quartier"
            placeholder="Nom du nouveau quartier"
            maxLength={24}
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
          />
          <button type="submit" class="btn" disabled={!name.trim()}>
            Créer
          </button>
        </form>
      )}
    </>
  );
}
function Quarter({ q, own }: { q: QuarterDTO; own: boolean }) {
  const [more, setMore] = useState(false),
    [sure, setSure] = useState(false),
    law = (k: LocalLaw) => (
      <Switch
        key={k}
        label={LOCAL_LAWS[k].name}
        desc={LOCAL_LAWS[k].desc}
        side={`${q.polls[k]} % pour`}
        on={q.laws.includes(k)}
        set={(on) => own && cmd({ k: 'quarterLaw', id: q.id, law: k, on })}
      />
    );
  return (
    <section class="sec quarter" style={{ '--hue': hue(q) }}>
      <h3>
        <span>{q.name}</span>
        <small>{q.cells ? plural(q.pop, 'habitant') : 'à dessiner'}</small>
      </h3>
      {q.cells > 0 && (
        <div class="mini">
          <Bar label="Humeur" v={q.mood} />
          <Bar label="Confiance" v={q.trust} />
          <Bar label="Insécurité" v={q.danger} bad />
          <Bar label="Bruit" v={q.noise} bad />
          <Bar label="Pollution" v={q.pollution} bad />
          <Bar label="Loyer" v={q.rent} max={80} bad note={eur(q.rent)} />
        </div>
      )}
      {q.laws.map(law)}
      {own && (
        <div class="row">
          <button type="button" class="btn ghost" onClick={() => setTool({ k: 'quarterPaint', id: q.id })}>
            <I.Brush size={17} /> Dessiner
          </button>
          {q.cells > 0 && (
            <button type="button" class="btn ghost" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? 'Masquer les règles' : 'Choisir des règles'}
            </button>
          )}
          <button
            type="button"
            class="link"
            onClick={() => (sure ? cmd({ k: 'quarterDrop', id: q.id }) : setSure(true))}
            onBlur={() => setSure(false)}
          >
            {sure ? 'Confirmer' : 'Dissoudre'}
          </button>
        </div>
      )}
      {more && (
        <>
          <p class="muted">{MAX_LOCAL} règles au plus. Le pourcentage est celui des habitants du quartier.</p>
          {LOCAL_KEYS.filter((k) => !q.laws.includes(k)).map(law)}
        </>
      )}
    </section>
  );
}

// --- Bus and tram lines ---------------------------------------------------------------------------------------
export function Lines({ c, view }: { c: CityDTO; view: View }) {
  const own = !!c.mine;
  useEffect(() => {
    tint('routes');
    return () => tint('');
  }, []);
  return (
    <Sec t="Vos lignes tracées à la main">
      {c.routes.map((r) => (
        <Line key={r.id} r={r} own={own} view={view} />
      ))}
      {own && c.routes.length < MAX_ROUTES && (
        <div class="row">
          <button type="button" class="btn ghost" onClick={() => startRoute('bus')}>
            <I.Bus size={17} /> Tracer un bus
          </button>
          <button type="button" class="btn ghost" onClick={() => startRoute('tram')}>
            <I.TramFront size={17} /> Tracer un tramway
          </button>
          <button
            type="button"
            class="btn ghost"
            disabled={!isGod() && c.pop < METRO_POP}
            title={c.pop < METRO_POP ? `À partir de ${METRO_POP} habitants` : undefined}
            onClick={() => startRoute('metro')}
          >
            <I.TrainFrontTunnel size={17} /> Creuser un métro
          </button>
        </div>
      )}
      {!c.routes.length && (
        <p class="muted">
          Sans ligne tracée, chaque dépôt fait sa propre tournée. Dès la première, vos lignes la remplacent.
        </p>
      )}
    </Sec>
  );
}
function Line({ r, own, view }: { r: RouteDTO; own: boolean; view: View }) {
  const l = S.lines.find((q) => q.route === r.id),
    n = r.riders.reduce((a, b) => a + b, 0),
    top = Math.max(1, ...r.riders),
    [sure, setSure] = useState(false);
  return (
    <div class="route" style={{ '--hue': ROUTE_HUES[r.hue] }}>
      <h4>
        {r.k === 'metro' ? (
          <I.TrainFrontTunnel size={18} />
        ) : r.k === 'tram' ? (
          <I.TramFront size={18} />
        ) : (
          <I.Bus size={18} />
        )}
        {r.name}
        <small class={l && !l.on ? 'bad' : ''}>
          {l && !l.on ? l.why : `${plural(n, 'voyageur')} hier, ${r.cash >= r.cost ? '+' : ''}${eur(r.cash - r.cost)}`}
        </small>
      </h4>
      {/* Boardings stop by stop: one look tells which one is in the wrong place. */}
      <ol class="stops" aria-label={`Montées par arrêt : ${r.riders.join(', ')}`}>
        {r.riders.map((v, i) => (
          <li key={r.stops[i]} title={`Arrêt ${i + 1} : ${plural(v, 'montée')}`}>
            <i style={{ height: `${4 + (26 * v) / top}px` }} />
            <span>{v}</span>
          </li>
        ))}
      </ol>
      <div class="row">
        <button
          type="button"
          class="link"
          onClick={() => {
            const m = r.stops[r.stops.length >> 1];
            view.look(cx(m), cy(m), 26);
          }}
        >
          Voir
        </button>
        {own && (
          <>
            <button
              type="button"
              class="step"
              aria-label="Un véhicule de moins"
              disabled={r.veh < 2}
              onClick={() => cmd({ k: 'route', id: r.id, type: r.k, veh: r.veh - 1 })}
            >
              <I.Minus size={16} />
            </button>
            <span>{plural(r.veh, 'véhicule')}</span>
            <button
              type="button"
              class="step"
              aria-label="Un véhicule de plus"
              disabled={r.veh >= MAX_VEHICLES}
              onClick={() => cmd({ k: 'route', id: r.id, type: r.k, veh: r.veh + 1 })}
            >
              <I.Plus size={16} />
            </button>
            <button type="button" class="link" onClick={() => startRoute(r.k, r)}>
              Modifier le tracé
            </button>
            <button
              type="button"
              class="link"
              onClick={() => (sure ? cmd({ k: 'dropRoute', id: r.id }) : setSure(true))}
              onBlur={() => setSure(false)}
            >
              {sure ? 'Confirmer' : 'Supprimer'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
/** Bar shown while drawing on the map: what the line is worth so far, and the button that opens it. */
export function Drawing() {
  const t = S.tool;
  if (t?.k === 'quarterPaint') {
    const q = (myCity() ?? S.cities[S.viewCity])?.quarters.find((k) => k.id === (t.id || S.painted));
    return (
      <div class="drawing">
        <p>
          <b>{q?.name ?? 'Quartier'}</b> Glissez sur la carte pour {t.id ? 'ajouter' : 'retirer'} des rues et des
          maisons.
        </p>
        <fieldset class="chips" aria-label="Action">
          <button
            type="button"
            class={t.id ? 'on' : ''}
            aria-pressed={!!t.id}
            onClick={() => setTool({ k: 'quarterPaint', id: t.id || S.painted })}
          >
            Ajouter
          </button>
          <button
            type="button"
            class={t.id ? '' : 'on'}
            aria-pressed={!t.id}
            onClick={() => {
              if (t.id) S.painted = t.id;
              setTool({ k: 'quarterPaint', id: 0 });
            }}
          >
            Retirer
          </button>
        </fieldset>
        <button type="button" class="btn" onClick={() => setTool(null)}>
          Terminé
        </button>
      </div>
    );
  }
  if (t?.k === 'forest') return <ForestBar v={t.v} />;
  if (t?.k !== 'route') return null;
  const R = S.route,
    s = sketch(R.k, R.stops, R.id),
    town = isGod() ? S.viewCity : S.me?.city,
    deep = R.k === 'metro',
    depot = deep || [...S.buildings.values()].some((b) => b.type === 'bus' && b.city === town),
    lack = isGod() ? 0 : s.cost - (myCity()?.money ?? 0);
  return (
    <div class="drawing">
      <p>
        <b>{ROUTES[R.k].name}</b>{' '}
        {!depot
          ? 'Il faut d’abord un dépôt de bus (Services).'
          : R.stops.length < 2
            ? `Touchez une rue pour poser chaque ${deep ? 'station : le tunnel passe tout droit, sous les maisons.' : 'arrêt, dans l’ordre.'} Retouchez le dernier pour l’enlever.`
            : R.held >= 0
              ? `${deep ? 'Station' : 'Arrêt'} en main : touchez sa nouvelle place, ou retouchez-${deep ? 'la' : 'le'} pour l’enlever.`
              : s.why ||
                (lack > 0 && `Il manque ${eur(lack)} pour ouvrir cette ligne.`) ||
                `${plural(R.stops.length, deep ? 'station' : 'arrêt')}, ${s.path.length} cases. À deux pas : de quoi loger ${nf(s.homes)} personnes, ${nf(s.jobs)} emplois.`}
      </p>
      <button
        type="button"
        class="btn ghost"
        disabled={!R.stops.length}
        onClick={() => {
          R.stops = R.stops.slice(0, -1);
          R.held = -1;
          fire('tool');
          notify();
        }}
      >
        <I.Undo2 size={17} /> Retirer le dernier
      </button>
      <button
        type="button"
        class="btn"
        disabled={R.stops.length < 2 || !!s.why || !depot || lack > 0}
        onClick={() => {
          cmd({ k: 'route', type: R.k, stops: R.stops, ...(R.id ? { id: R.id } : {}) });
          setTool(null);
        }}
      >
        {R.id ? 'Appliquer' : 'Ouvrir la ligne'} {s.cost > 0 && `(${eur(s.cost)})`}
      </button>
    </div>
  );
}

// --- Adviser ----------------------------------------------------------------------------------------------------
export function Counsel({ c }: { c: CityDTO }) {
  const r = S.counsel;
  if (!c.mine || S.me?.mode !== 'mayor') return null;
  return (
    <Sec t="Votre conseiller">
      {r === 'wait' ? (
        <p class="twin" role="status">
          <I.LoaderCircle size={17} class="spin" /> Il relit les chiffres de la ville…
        </p>
      ) : (
        r && (
          <div class="counsel">
            <p>{r.text}</p>
            {r.ideas.map((i, n) => (
              <div key={`${n}${i.title}`}>
                <span>
                  <b>{i.title}</b>
                  <small>{i.why}</small>
                </span>
                {i.cmd && (
                  <button type="button" class="btn ghost" onClick={() => i.cmd && cmd(i.cmd)}>
                    {i.cmd.k === 'tax' ? `Passer à ${i.cmd.income} %` : i.cmd.on ? 'Voter' : 'Abroger'}
                  </button>
                )}
              </div>
            ))}
            <small class="muted">
              {r.wait
                ? 'Premier avis, calculé par le jeu. Le modèle de langage relit le dossier…'
                : r.by
                  ? `Avis rédigé par le modèle ${r.by}. Il peut se tromper : vous seul·e signez.`
                  : 'Avis calculé par le jeu.'}
            </small>
          </div>
        )
      )}
      <button
        type="button"
        class="link"
        disabled={r === 'wait' || r?.wait}
        onClick={() => {
          S.counsel = 'wait';
          send({ t: 'counsel' });
          notify();
        }}
      >
        <I.MessageCircleQuestion size={16} />{' '}
        {r && r !== 'wait' ? 'Redemander un avis' : 'Que feriez-vous à ma place ?'}
      </button>
    </Sec>
  );
}
/** Where another mayor wants to go, in their own words. */
export function Vision({ c }: { c: CityDTO }) {
  if (c.mine || !c.vision.speech) return null;
  return (
    <blockquote class="vision">
      <p>« {c.vision.speech} »</p>
      <footer>
        {c.mayor}. Cap choisi : {VISIONS[c.vision.k][0].toLowerCase()}. {VISIONS[c.vision.k][1]}
        {c.vision.ai && ' Décision prise avec un modèle de langage.'}
      </footer>
    </blockquote>
  );
}
