/** Transport companies: those of the town and what they carry, the ones of the town hall and their orders, and the lorry somebody clicked on. */
import {
  BUILDINGS,
  bodyOf,
  type CityDTO,
  HAUL_HUES,
  HAUL_KINDS,
  HAULERS,
  type HaulerDTO,
  type HaulKind,
  type HaulOrder,
  haulerOf,
  isTruck,
  type LorryBody,
  MAX_HAULERS,
  RESALE,
  RESOURCE_KEYS,
  RESOURCES,
  type Resource,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { closeInfo, cmd, isGod, myCity, openBuilding, S, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { eur, nf, plural, Sec, Sheet } from './bits.tsx';
import { TruckSheet } from './site.tsx';

const ICON = { road: I.Truck, rail: I.Container, sea: I.Ship, air: I.Plane } satisfies Record<HaulKind, unknown>;
export const BODIES: Record<LorryBody, string> = {
  lorry: 'Camion bâché',
  tipper: 'Camion-benne',
  tanker: 'Camion-citerne',
  logger: 'Grumier',
  carrier: 'Porte-voitures',
  mixer: 'Toupie à béton',
  flatbed: 'Plateau-grue',
  van: 'Fourgon d’équipe',
};
const fleet = (h: HaulerDTO) => plural(h.n, HAULERS[h.k].one, HAULERS[h.k].many);

/** What a company of the town hall carries, and where. Nothing chosen: it finds its loads by itself. */
function Order({ h }: { h: HaulerDTO }) {
  const o = h.order,
    set = (order: HaulOrder | null) => cmd({ k: 'haul', do: 'order', id: h.id, order }),
    places = S.cities.filter((c) => c.founded && c.id !== h.city);
  return (
    <div class="row">
      <label>
        Chargement{' '}
        <select
          value={o?.k ?? ''}
          onChange={(e) => {
            const k = e.currentTarget.value as Resource | '';
            set(k ? { k, to: o?.to ?? -1 } : null);
          }}
        >
          <option value="">Au mieux</option>
          {RESOURCE_KEYS.map((k) => (
            <option key={k} value={k}>
              {RESOURCES[k].name}
            </option>
          ))}
        </select>
      </label>
      {o && (
        <label>
          vers{' '}
          <select value={o.to} onChange={(e) => set({ k: o.k, to: +e.currentTarget.value })}>
            <option value={-1}>Le reste du monde</option>
            {places.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
function Company({ h, mine, view }: { h: HaulerDTO; mine: boolean; view: View }) {
  const [sure, setSure] = useState(false),
    d = HAULERS[h.k],
    Ic = ICON[h.k],
    b = S.buildings.get(h.base);
  return (
    <div class="route" style={{ '--hue': HAUL_HUES[h.hue] }}>
      <h4>
        <Ic size={18} />
        {h.name}
        <small class={h.cash < 0 ? 'bad' : ''}>
          {fleet(h)}, {nf(h.moved)} t hier, {h.cash >= 0 ? '+' : ''}
          {eur(h.cash)}
        </small>
      </h4>
      <p class="muted">
        {h.note}
        {!h.own && ` · entreprise privée, ${eur(h.fund)} en caisse`}
      </p>
      {mine && h.own && h.cash < 0 && h.moved < (h.n * d.room) / 2 && (
        <p class="bad">
          {h.n > 1
            ? 'Trop de véhicules pour ce qu’il y a à transporter : vendez-en, ou donnez une commande.'
            : 'Presque rien à transporter : donnez une commande, ou attendez que les usines produisent plus.'}
        </p>
      )}
      {mine && h.own && <Order h={h} />}
      <div class="row">
        {b && (
          <button type="button" class="link" onClick={() => view.look(b.x + b.n / 2, b.y + b.n / 2, 14)}>
            Voir la base
          </button>
        )}
        {mine && h.own && (
          <>
            <button
              type="button"
              class="step"
              aria-label={`Vendre un ${d.one}`}
              title={`Revente : ${eur(d.price * RESALE)}`}
              disabled={h.n < 2}
              onClick={() => cmd({ k: 'haul', do: 'fleet', id: h.id, n: h.n - 1 })}
            >
              <I.Minus size={16} />
            </button>
            <span>{fleet(h)}</span>
            <button
              type="button"
              class="step"
              aria-label={`Acheter un ${d.one}`}
              title={eur(d.price)}
              disabled={h.n >= d.most}
              onClick={() => cmd({ k: 'haul', do: 'fleet', id: h.id, n: h.n + 1 })}
            >
              <I.Plus size={16} />
            </button>
            <button
              type="button"
              class="link"
              onClick={() => (sure ? cmd({ k: 'haul', do: 'close', id: h.id }) : setSure(true))}
            >
              {sure ? `Confirmer la vente (${eur(h.n * d.price * RESALE)})` : 'Fermer'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
export function Companies({ c, view }: { c: CityDTO; view: View }) {
  const all = S.haulers.filter((h) => h.city === c.id),
    mine = isGod() || myCity()?.id === c.id,
    left = HAUL_KINDS.filter((k) => !all.some((h) => h.own && h.k === k));
  return (
    <Sec t="Compagnies de transport">
      {!all.length && (
        <p>
          Personne ne transporte encore de marchandises ici. Des entreprises naîtront quand les commerces se
          multiplieront ; la mairie peut aussi créer la sienne.
        </p>
      )}
      {all.map((h) => (
        <Company key={h.id} h={h} mine={mine} view={view} />
      ))}
      {mine && all.length < MAX_HAULERS && left.length > 0 && (
        <>
          <h4>Créer une compagnie municipale</h4>
          <ul class="lines">
            {left.map((k) => {
              const d = HAULERS[k],
                Ic = ICON[k],
                ready = [...S.buildings.values()].some(
                  (b) => b.city === c.id && b.on && (d.base as readonly string[]).includes(b.type),
                );
              return (
                <li key={k} class={ready ? '' : 'off'}>
                  <Ic size={20} />
                  <span>
                    <b>{d.name}</b>
                    <small>{ready ? d.desc : `Il faut ${d.where} en service`}</small>
                  </span>
                  <button
                    type="button"
                    class="link"
                    disabled={!ready}
                    onClick={() => cmd({ k: 'haul', do: 'open', kind: k })}
                  >
                    {eur(d.price)}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sec>
  );
}
/** The lorry somebody clicked on. */
export function LorrySheet() {
  const i = S.lorry,
    h = i ? S.haulers.find((q) => q.id === haulerOf(i)) : undefined;
  if (i && isTruck(i)) return <TruckSheet i={i} />;
  if (!h) return null;
  const t = S.trips.get(i),
    moving = t && !t.rest && t.age >= 0,
    name = (id?: number) => {
      const b = id ? S.buildings.get(id) : undefined;
      return b ? BUILDINGS[b.type].name.toLowerCase() : 'l’extérieur';
    },
    base = S.buildings.get(h.base);
  return (
    <Sheet title={BODIES[bodyOf(i, h.order)]} sub={h.name} onClose={closeInfo}>
      <p>
        {!moving
          ? 'À l’arrêt, entre deux chargements.'
          : t.k
            ? `Livre : ${RESOURCES[t.k].name.toLowerCase()}, vers ${name(t.t)}.`
            : `Roule à vide vers ${name(t.t)}.`}
      </p>
      <p class="muted">
        {fleet(h)} dans cette compagnie {h.own ? 'municipale' : 'privée'}, {nf(h.moved)} t hier. {h.note}.
      </p>
      <div class="row">
        {base && (
          <button type="button" class="btn ghost" onClick={() => openBuilding(base.id)}>
            Sa base
          </button>
        )}
        <button
          type="button"
          class="btn ghost"
          onClick={() => {
            closeInfo();
            setPanel('transport');
          }}
        >
          Toutes les compagnies
        </button>
      </div>
    </Sheet>
  );
}
