/** The economy beyond the shops: world market, deposits and their companies, contracts with foreign powers. */
import {
  type CityDTO,
  CYCLES,
  MAX_ORDERS,
  MAX_TARIFF,
  MISSES,
  type OrderDTO,
  POWERS_FAR,
  RESOURCE_KEYS,
  RESOURCES,
  type Resource,
  RULES,
  type StockRule,
  SURVEY,
  VEINS,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { type ComponentChildren, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { cmd, openBuilding, S, setLayer, setPanel, setTool } from '../state.ts';
import type { View } from '../view/view.ts';
import { Bar, Chart, dateOf, dayNow, days, eur, nf, plural, Sec, Sheet } from './bits.tsx';

const close = () => setPanel(S.panel),
  one = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 }),
  price = (k: Resource) => RESOURCES[k].price * (S.market?.prices[k] ?? 1);
/** Change over the last eight days, in per cent. */
const drift = (k: Resource) => {
  const h = S.market?.hist[k] ?? [],
    a = h[Math.max(0, h.length - 5)];
  return a ? Math.round((100 * (S.market!.prices[k] * 100 - a)) / a) : 0;
};
function Trend({ v }: { v: number }) {
  return v > 1 ? (
    <>
      <I.TrendingUp size={14} aria-hidden="true" /> +{v} %
    </>
  ) : v < -1 ? (
    <>
      <I.TrendingDown size={14} aria-hidden="true" /> −{-v} %
    </>
  ) : (
    <>stable</>
  );
}
function Ware({ c, k }: { c: CityDTO; k: Resource }) {
  const h = S.market?.hist[k] ?? [],
    m = c.mine?.industry,
    [n, setN] = useState(20),
    rule = m?.rules[k] ?? 'auto';
  return (
    <div class="ware">
      <p class="muted">{RESOURCES[k].desc}</p>
      <Chart
        xs={h.map((_, i) => dayNow() - 2 * (h.length - 1 - i))}
        ys={h.map((v) => (v / 100) * RESOURCES[k].price)}
        fmt={(v) => `${one(v)} €`}
        label={dateOf}
      />
      {m && (
        <>
          <fieldset class="chips" aria-label="Consigne">
            {(Object.keys(RULES) as StockRule[]).map((v) => (
              <button
                type="button"
                key={v}
                class={rule === v ? 'on' : ''}
                aria-pressed={rule === v}
                onClick={() => cmd({ k: 'rule', r: k, v })}
              >
                {RULES[v]}
              </button>
            ))}
          </fieldset>
          <label class="slider">
            <span>
              Quantité
              <b>
                {nf(n)}, environ {eur(n * price(k))}
              </b>
            </span>
            <input type="range" min="5" max="200" step="5" value={n} onInput={(e) => setN(+e.currentTarget.value)} />
          </label>
          <div class="row">
            <button type="button" class="btn" onClick={() => cmd({ k: 'spot', r: k, n, buy: true })}>
              Acheter
            </button>
            <button
              type="button"
              class="btn ghost"
              disabled={c.stock[k] < 1}
              onClick={() => cmd({ k: 'spot', r: k, n: Math.min(n, Math.floor(c.stock[k])), buy: false })}
            >
              Vendre
            </button>
          </div>
        </>
      )}
    </div>
  );
}
export function Market({ c, tabs }: { c: CityDTO; tabs: ComponentChildren }) {
  const M = S.market,
    m = c.mine?.industry,
    [at, setAt] = useState<Resource | ''>(''),
    [duty, setDuty] = useState<number | null>(null);
  if (!M) return null;
  const y = CYCLES[M.cycle];
  return (
    <Sheet title="Économie" sub="Le marché mondial" onClose={close}>
      {tabs}
      <Sec t={y.name}>
        <p>{y.desc}</p>
        {M.shock && (
          <p class="warn">
            <b>{M.shock.text}.</b> Encore {days(Math.max(1, M.shock.until - dayNow()))}.
          </p>
        )}
      </Sec>
      <Sec t="Matières et produits">
        <table class="res wares">
          <thead>
            <tr>
              <th>Matière</th>
              <th>Stock</th>
              <th>Hier</th>
              <th>Prix</th>
              <th>8 jours</th>
            </tr>
          </thead>
          <tbody>
            {RESOURCE_KEYS.map((k) => {
              const d = c.made[k] - c.used[k],
                rule = m?.rules[k];
              return (
                <Fragment key={k}>
                  <tr class={at === k ? 'on' : ''}>
                    <td>
                      <button
                        type="button"
                        class="link"
                        aria-expanded={at === k}
                        onClick={() => setAt(at === k ? '' : k)}
                      >
                        {RESOURCES[k].name}
                      </button>
                      {rule && <small>{RULES[rule].toLowerCase()}</small>}
                    </td>
                    <td>{nf(c.stock[k])}</td>
                    <td class={d < 0 ? 'bad' : d > 0 ? 'good' : ''}>
                      {d > 0 ? '+' : ''}
                      {nf(d)}
                    </td>
                    <td>{one(price(k))} €</td>
                    <td>
                      <Trend v={drift(k)} />
                    </td>
                  </tr>
                  {at === k && (
                    <tr class="more">
                      <td colSpan={5}>
                        <Ware c={c} k={k} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        <p class="muted">
          Place disponible : {nf(c.storage)} par matière. Ce qui manque aux usines est importé, plus cher.
        </p>
      </Sec>
      {m && (
        <Sec t="Convois et douane">
          <Bar
            label="Convois sortis hier"
            v={m.freight[0]}
            max={m.freight[1]}
            bad
            note={`${nf(m.freight[0])} sur ${nf(m.freight[1])}`}
          />
          <p class="muted">Gare, port et aéroport en service font sortir plus de marchandises chaque jour.</p>
          <label class="slider">
            <span>
              Droits de douane<b>{duty ?? m.tariff} %</b>
            </span>
            <input
              type="range"
              min="0"
              max={MAX_TARIFF}
              value={duty ?? m.tariff}
              onInput={(e) => setDuty(+e.currentTarget.value)}
              onChange={(e) => {
                cmd({ k: 'tariff', v: +e.currentTarget.value });
                setDuty(null);
              }}
            />
          </label>
          <p class="muted">
            Ils rapportent et protègent vos boutiques, mais la vie devient plus chère et l’étranger se vexe.
          </p>
        </Sec>
      )}
    </Sheet>
  );
}
const SITES: Record<string, string> = {
  mine: 'Mine',
  quarry: 'Carrière',
  well: 'Puits',
  rig: 'Plateforme',
  steelworks: 'Aciérie',
  refinery: 'Raffinerie',
  chipworks: 'Électronique',
  carworks: 'Automobile',
};
export function Ground({ c, view, tabs }: { c: CityDTO; view: View; tabs: ComponentChildren }) {
  const m = c.mine?.industry,
    sites = [...S.buildings.values()].filter((b) => b.city === c.id && SITES[b.type]);
  return (
    <Sheet title="Économie" sub={`Ce que cache le sol de ${c.name}`} onClose={close}>
      {tabs}
      <Sec
        t="Gisements connus"
        right={
          <button type="button" class="link" onClick={() => setLayer('veins')}>
            Voir sur la carte
          </button>
        }
      >
        {!m && <p class="muted">Chaque ville garde ses cartes géologiques pour elle.</p>}
        {m && !m.veins.length && (
          <p class="muted">Aucun pour l’instant. Des géologues peuvent chercher n’importe où, même au large.</p>
        )}
        <ul class="veins">
          {m?.veins.map((v) => (
            <li key={v.id}>
              <button type="button" onClick={() => view.look(v.x, v.y, 26)}>
                <i style={{ background: VEINS[v.k].hue }} />
                <span>
                  <b>{VEINS[v.k].name}</b>
                  <small>
                    {v.k === 'stone' ? 'Affleurement' : v.sea ? 'En mer' : 'À terre'},{' '}
                    {v.part > 0 ? `${nf(v.left)} restants (${v.part} %)` : 'épuisé'}
                  </small>
                </span>
                <I.LocateFixed size={18} aria-label="Montrer" />
              </button>
            </li>
          ))}
        </ul>
        {m && (
          <button type="button" class="btn" disabled={m.rest > 0} onClick={() => setTool({ k: 'survey' })}>
            {m.rest > 0 ? `Géologues au repos, ${days(m.rest)}` : `Prospecter (${eur(SURVEY.cost)})`}
          </button>
        )}
        <p class="muted">
          Mines sur le charbon et les métaux, carrières sur la roche, puits sur le pétrole et le gaz, plateformes en mer
          avec un port à portée.
        </p>
      </Sec>
      <Sec t="Mines, puits et usines">
        {!sites.length && <p class="muted">Rien encore. Ces bâtiments se trouvent dans l’onglet Économie du bas.</p>}
        <ul class="rank">
          {sites.map((b) => {
            const f = m?.firms.find((q) => q.id === b.id);
            return (
              <li key={b.id}>
                <button type="button" class="link" onClick={() => openBuilding(b.id)}>
                  {SITES[b.type]}
                </button>
                <b>{f ? `société, ${eur(f.due)} par jour` : b.on ? 'mairie' : 'à l’arrêt'}</b>
              </li>
            );
          })}
        </ul>
      </Sec>
    </Sheet>
  );
}
const far = (v: number) => (v < 25 ? 'hostile' : v < 45 ? 'froide' : v < 65 ? 'correcte' : 'chaleureuse');
function Order({ o, c }: { o: OrderDTO; c: CityDTO }) {
  const usual = price(o.k),
    gap = Math.round(100 * (o.price / usual - 1)),
    ours = o.city === c.id;
  return (
    <article class="contract">
      <b>{POWERS_FAR[o.power].name}</b>
      <p>
        {o.sell ? 'Livrer' : 'Recevoir'} {nf(o.amount)} {RESOURCES[o.k].name.toLowerCase()} par jour à {one(o.price)} €
        l’unité, soit {eur(o.amount * o.price)} par jour.
      </p>
      <p class="tags">
        <span>{ours ? `Encore ${days(o.left)}` : `Pendant ${days(o.days)}`}</span>
        {ours ? (
          <span class={o.missed ? 'bad' : ''}>
            {plural(o.missed, 'livraison manquée', 'livraisons manquées')} sur {MISSES} tolérées
          </span>
        ) : (
          <span>
            {Math.abs(gap) < 2
              ? 'Au prix du jour'
              : `${Math.abs(gap)} % ${gap > 0 ? 'au-dessus' : 'en dessous'} du marché`}
          </span>
        )}
        {!ours && <span>Vous en produisez {nf(c.made[o.k])}</span>}
        {o.dark && <span class="bad">Acheteur sous embargo</span>}
      </p>
      {c.mine && (
        <div class="row">
          {ours ? (
            <button type="button" class="btn ghost" onClick={() => cmd({ k: 'contract', id: o.id, yes: false })}>
              Rompre
            </button>
          ) : (
            <button type="button" class="btn" onClick={() => cmd({ k: 'contract', id: o.id, yes: true })}>
              Signer
            </button>
          )}
        </div>
      )}
    </article>
  );
}
export function Deals({ c, tabs }: { c: CityDTO; tabs: ComponentChildren }) {
  const l = S.market?.orders ?? [],
    ours = l.filter((o) => o.city === c.id),
    open = l.filter((o) => o.city < 0),
    m = c.mine?.industry;
  return (
    <Sheet title="Économie" sub="Contrats avec l’étranger" onClose={close}>
      {tabs}
      <Sec t={`Contrats signés (${ours.length} sur ${MAX_ORDERS})`}>
        {!ours.length && <p class="muted">Aucun. Un contrat tenu jusqu’au bout améliore les relations.</p>}
        {ours.map((o) => (
          <Order key={o.id} o={o} c={c} />
        ))}
      </Sec>
      <Sec t="Offres ouvertes à toutes les villes">
        {!open.length && <p class="muted">Personne ne cherche rien aujourd’hui.</p>}
        {open.map((o) => (
          <Order key={o.id} o={o} c={c} />
        ))}
      </Sec>
      <Sec t="Puissances étrangères">
        {POWERS_FAR.map((p, i) => (
          <article class="contract" key={p.name}>
            <b>{p.name}</b>
            <p>{p.desc}</p>
            <small>
              Achète : {p.buys.map((k) => RESOURCES[k].name.toLowerCase()).join(', ')}. Vend :{' '}
              {p.sells.map((k) => RESOURCES[k].name.toLowerCase()).join(', ')}.
            </small>
            {m && <Bar label="Relation" v={m.far[i]} note={`${far(m.far[i])}, ${Math.round(m.far[i])} %`} />}
          </article>
        ))}
      </Sec>
    </Sheet>
  );
}
