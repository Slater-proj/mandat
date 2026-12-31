/** Mayor's desk, economy of a city, treaties between cities. */
import {
  BUILDINGS,
  type CityDTO,
  CLASSES,
  DEAL_DAYS,
  DEAL_KINDS,
  DEALS,
  type DealKind,
  type Society,
  TICKS_PER_DAY,
} from '@mandat/shared';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { cmd, myCity, notify, S, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, days, eur, nf, plural, Sec, Sheet } from './bits.tsx';
import { Builders } from './site.tsx';
import { Deals, Ground, Market } from './trade.tsx';

const today = () => Math.floor(S.tick / TICKS_PER_DAY),
  close = () => setPanel(S.panel),
  one = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const PERMITS = [
  ['Tout accepter', 'Les promoteurs bâtissent sans vous consulter. Rapide, parfois laid.'],
  ['Les dossiers sensibles', 'Seuls les projets qui dérangent arrivent sur ce bureau.'],
  ['Tout examiner', 'Rien ne sort de terre sans votre signature. Les chantiers ralentissent.'],
] as const;

export function Desk({ c, view }: { c: CityDTO; view: View }) {
  const m = c.mine;
  if (!m) return null;
  return (
    <Sheet
      title="Votre bureau"
      sub={m.files.length ? `${plural(m.files.length, 'dossier')} en attente à ${c.name}` : c.name}
      onClose={close}
    >
      {!m.files.length && (
        <p class="muted">Aucun dossier. Promoteurs, riverains et artisans reviendront bien assez tôt.</p>
      )}
      {m.files.map((f) => (
        <article class="contract" key={f.id}>
          <b>{f.title}</b>
          <p>{f.text}</p>
          <p class="tags">
            {f.cost > 0 && <span>Coût : {eur(f.cost)}</span>}
            <span>Réponse sous {days(Math.max(1, f.until - today()))}</span>
          </p>
          <div class="cards">
            <button type="button" class="card" onClick={() => cmd({ k: 'file', id: f.id, v: 'yes' })}>
              <b>Accepter</b>
              <small>{f.yes}</small>
            </button>
            <button type="button" class="card" onClick={() => cmd({ k: 'file', id: f.id, v: 'no' })}>
              <b>Refuser</b>
              <small>{f.no}</small>
            </button>
            {f.bribe > 0 && (
              <button type="button" class="card dark" onClick={() => cmd({ k: 'file', id: f.id, v: 'bribe' })}>
                <b>Accepter l’enveloppe</b>
                <small>{eur(f.bribe)} en liquide, et une preuve de plus contre vous</small>
              </button>
            )}
          </div>
          {f.x > 0 && (
            <button type="button" class="link" onClick={() => view.look(f.x, f.y, 11)}>
              Voir sur place
            </button>
          )}
        </article>
      ))}
      <Sec t="Projets de construction">
        {!m.projects.length && (
          <p class="muted">
            Dans le menu Construire, choisissez « Projet » : la ville met de l’argent de côté chaque jour et lance le
            chantier une fois la somme réunie.
          </p>
        )}
        {m.projects.map((p) => (
          <div class="contract" key={p.id}>
            <Bar
              label={`${BUILDINGS[p.type].name}${p.rig ? ' (surfacturé)' : ''}`}
              v={p.paid}
              max={p.cost}
              note={`${eur(p.paid)} sur ${eur(p.cost)}`}
            />
            <p class="row">
              <button type="button" class="link" onClick={() => view.look(p.x, p.y, 12)}>
                Voir l’emplacement
              </button>
              <button type="button" class="link" onClick={() => cmd({ k: 'dropProject', id: p.id })}>
                Abandonner
              </button>
            </p>
          </div>
        ))}
      </Sec>
      <Builders c={c} view={view} />
      <Sec t="Permis de construire">
        <div class="cards one">
          {PERMITS.map(([t, d], i) => (
            <button
              type="button"
              key={t}
              class={`card ${m.permits === i ? 'on' : ''}`}
              aria-pressed={m.permits === i}
              onClick={() => cmd({ k: 'permits', v: i as 0 | 1 | 2 })}
            >
              <b>{t}</b>
              <small>{d}</small>
            </button>
          ))}
        </div>
      </Sec>
    </Sheet>
  );
}
const LIVES: [keyof Society, string][] = [
  ['pupils', 'Écoliers'],
  ['students', 'Étudiants'],
  ['workers', 'Au travail'],
  ['jobless', 'Sans emploi'],
  ['retired', 'Retraités'],
  ['homeless', 'Sans-abri'],
  ['crooks', 'Délinquants'],
  ['dealers', 'Trafiquants'],
  ['addicts', 'Toxicomanes'],
  ['inmates', 'Détenus'],
  ['wild', 'Ermites et chasseurs'],
];
const TABS = [
  ['life', 'Vie locale'],
  ['market', 'Marché'],
  ['ground', 'Gisements'],
  ['deals', 'Contrats'],
] as const;
export function Economy({ c, view }: { c: CityDTO; view: View }) {
  const tabs = (
    <div class="chips tabs">
      {TABS.map(([k, l]) => (
        <button
          type="button"
          key={k}
          class={S.ecoTab === k ? 'on' : ''}
          aria-pressed={S.ecoTab === k}
          onClick={() => {
            S.ecoTab = k;
            notify();
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
  switch (S.ecoTab) {
    case 'market':
      return <Market c={c} tabs={tabs} />;
    case 'ground':
      return <Ground c={c} view={view} tabs={tabs} />;
    case 'deals':
      return <Deals c={c} tabs={tabs} />;
    default:
      return <Local c={c} tabs={tabs} />;
  }
}
function Local({ c, tabs }: { c: CityDTO; tabs: ComponentChildren }) {
  const n = Math.max(
    1,
    c.classes.reduce((a, b) => a + b, 0),
  );
  return (
    <Sheet title="Économie" sub={`Ce qui se gagne et se partage à ${c.name}`} onClose={close}>
      {tabs}
      <Sec t="Immobilier">
        <div class="kpis">
          <div>
            <b>{Math.round(c.realty.index * 100)}</b>
            <span>indice des prix (100 = normal)</span>
          </div>
          <div>
            <b>{eur(c.realty.rent)}</b>
            <span>loyer moyen par jour</span>
          </div>
          <div>
            <b>{one(c.realty.empty * 100)} %</b>
            <span>logements vides</span>
          </div>
          <div>
            <b>{nf(c.realty.sales)}</b>
            <span>ventes récentes</span>
          </div>
        </div>
        <p class="muted">
          Trop peu de logements : les loyers montent et les plus modestes partent. Plafond des loyers et logements
          sociaux se décident dans les ordonnances. Le calque « Prix du terrain » montre les quartiers recherchés.
        </p>
      </Sec>
      <Sec t="Classes sociales">
        <div class="stack" aria-hidden="true">
          {c.classes.map((v, i) => (
            <i key={CLASSES[i]} class={`k${i}`} style={{ flex: Math.max(0.001, v) }} />
          ))}
        </div>
        <ul class="rank">
          {CLASSES.map((k, i) => (
            <li key={k}>
              <span class="key">
                <i class={`k${i}`} />
                {k}
              </span>
              <b>
                {nf(c.classes[i])} ({Math.round((100 * c.classes[i]) / n)} %)
              </b>
            </li>
          ))}
        </ul>
        <Bar label="Inégalités" v={c.gini * 100} bad note={`${Math.round(c.gini * 100)} sur 100`} />
        <p class="muted">Au-delà de 48, la colère et la délinquance montent.</p>
        <Bar label="Salaires des entreprises" v={c.till[0]} max={120} note={`${c.till[0]} % de la grille`} />
        <Bar label="Retraites et allocations" v={c.till[1]} max={160} note={`${c.till[1]} % du barème`} />
        <p class="muted">
          Les entreprises paient avec ce que les habitants dépensent et ce qu’elles vendent dehors. Les cotisations
          paient les retraites ; l’État complète.
        </p>
      </Sec>
      <Sec t="Déchets">
        <Bar
          label="Sacs dans les rues"
          v={c.waste}
          max={Math.max(200, c.pop)}
          bad
          note={`${nf(c.waste)}, ${nf(c.handled)} traités par jour`}
        />
        <p class="muted">
          Rats, maladies et mauvaise humeur suivent les ordures. Déchèterie, recyclage ou accord avec une voisine.
        </p>
      </Sec>
      <Sec t="Qui vit ici">
        <ul class="rank">
          {LIVES.filter(([k]) => c.society[k]).map(([k, l]) => (
            <li key={k}>
              {l}
              <b>{nf(c.society[k])}</b>
            </li>
          ))}
        </ul>
        <Bar label="Drogue en circulation" v={c.drugs} bad />
      </Sec>
    </Sheet>
  );
}
/** Agreements between cities: list, answers, and a form to propose one. */
export function Treaties() {
  const mine = myCity(),
    others = S.cities.filter((c) => c.founded && c.id !== mine?.id),
    [to, setTo] = useState(-1),
    [k, setK] = useState<DealKind>('energy'),
    [sell, setSell] = useState(true),
    [n, setN] = useState(40),
    [p, setP] = useState(1),
    d = DEALS[k],
    city = to >= 0 ? to : (others[0]?.id ?? -1),
    price = Math.round(n * d.fair * p),
    name = (i: number) => S.cities[i]?.name ?? 'une ville';
  return (
    <Sec t="Accords entre villes">
      {!S.treaties.length && <p class="muted">Aucun accord en cours.</p>}
      {S.treaties.map((t) => {
        const D = DEALS[t.kind],
          ours = mine && (t.a === mine.id || t.b === mine.id);
        return (
          <div class="contract" key={t.id}>
            <b>{D.name}</b>
            <p>
              {D.flow
                ? `${name(t.a)} fournit ${nf(t.amount)} ${D.unit} par jour à ${name(t.b)} pour ${eur(t.price)}.`
                : `${name(t.a)} et ${name(t.b)}.`}
            </p>
            <small>
              {t.wait >= 0 ? `${name(t.wait)} doit répondre` : `Encore ${days(Math.max(0, t.until - today()))}`}
            </small>
            {ours && (
              <div class="row">
                {t.wait === mine.id && (
                  <button type="button" class="btn" onClick={() => cmd({ k: 'treaty', id: t.id, yes: true })}>
                    Signer
                  </button>
                )}
                <button type="button" class="btn ghost" onClick={() => cmd({ k: 'treaty', id: t.id, yes: false })}>
                  {t.wait === mine.id ? 'Refuser' : t.wait >= 0 ? 'Retirer l’offre' : 'Rompre'}
                </button>
              </div>
            )}
          </div>
        );
      })}
      {mine && !!others.length && (
        <div class="contract">
          <b>Proposer un accord</b>
          <div class="chips">
            {others.map((c) => (
              <button type="button" key={c.id} class={city === c.id ? 'on' : ''} onClick={() => setTo(c.id)}>
                {c.name} ({Math.round(mine.relations[c.id])} %)
              </button>
            ))}
          </div>
          <div class="chips">
            {DEAL_KINDS.map((x) => (
              <button
                type="button"
                key={x}
                class={k === x ? 'on' : ''}
                aria-pressed={k === x}
                onClick={() => {
                  setK(x);
                  setN(Math.min(n, DEALS[x].max || n));
                }}
              >
                {DEALS[x].name}
              </button>
            ))}
          </div>
          <p class="muted">{d.desc}</p>
          {d.flow && (
            <>
              <div class="chips two">
                <button type="button" class={sell ? 'on' : ''} onClick={() => setSell(true)}>
                  Nous vendons
                </button>
                <button type="button" class={sell ? '' : 'on'} onClick={() => setSell(false)}>
                  Nous achetons
                </button>
              </div>
              <label class="slider">
                <span>
                  Quantité par jour
                  <b>
                    {nf(n)} {d.unit}
                  </b>
                </span>
                <input
                  type="range"
                  min="5"
                  max={d.max}
                  step="5"
                  value={n}
                  onInput={(e) => setN(+e.currentTarget.value)}
                />
              </label>
              <label class="slider">
                <span>
                  Prix par jour<b>{eur(price)}</b>
                </span>
                <input
                  type="range"
                  min="0.3"
                  max="2.5"
                  step="0.05"
                  value={p}
                  onInput={(e) => setP(+e.currentTarget.value)}
                />
              </label>
              <small>
                {Math.abs(p - 1) < 0.08
                  ? 'Prix du marché'
                  : `${Math.round(Math.abs(p - 1) * 100)} % ${p > 1 ? 'au-dessus' : 'en dessous'} du marché`}
                . Il faut une route entre les deux villes.
              </small>
            </>
          )}
          <div class="row">
            <button
              type="button"
              class="btn"
              onClick={() => cmd({ k: 'deal', city, kind: k, sell, amount: d.flow ? n : 0, price: d.flow ? price : 0 })}
            >
              {k === 'embargo' ? 'Décréter l’embargo' : `Proposer pour ${DEAL_DAYS} jours`}
            </button>
          </div>
        </div>
      )}
    </Sec>
  );
}
