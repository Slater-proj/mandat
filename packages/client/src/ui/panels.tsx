import {
  ACTS,
  type AgentDTO,
  articleOf,
  BONDS,
  BUILDINGS,
  CELL_M,
  type CityDTO,
  CLASH,
  DAYS_PER_YEAR,
  EDU,
  estateName,
  evaded,
  FAITHS,
  FEELINGS,
  FUNDS,
  HELD_COST,
  HOBBIES,
  hoursOf,
  humourDef,
  isOpen,
  LEAN,
  MAX_PROMISES,
  MODES,
  opensIn,
  type PersonLine,
  POLICIES,
  PROMISES,
  purseDef,
  restOf,
  SCHOOLS,
  START_YEAR,
  siblings,
  starCost,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  UNITS_OF,
  VEIN_KEYS,
  VEINS,
} from '@mandat/shared';
import { Crosshair, MapPin, Search } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import {
  closeInfo,
  cmd,
  isGod,
  logout,
  myCity,
  notify,
  now,
  openAgent,
  openBuilding,
  S,
  saveOpts,
  seenCity,
  send,
  setLayer,
  setPanel,
  toast,
} from '../state.ts';
import { isFlow, isReach, tally } from '../view/beacons.ts';
import type { View } from '../view/view.ts';
import { TestButton } from './bench.tsx';
import { Bar, Chart, dateOf, dayNow, days, eur, nf, plural, Sec, Sheet, Switch, short } from './bits.tsx';
import { Constitution, convened, Settled } from './charter.tsx';
import { Council, Gazette, Rumours, Tally } from './civic.tsx';
import { Crafts } from './crafts.tsx';
import { Creeds } from './creeds.tsx';
import { Desk, Economy, Treaties } from './desk.tsx';
import { doing } from './doing.tsx';
import { Evolve, Recruit } from './evolve.tsx';
import { Face } from './face.tsx';
import { Feasts } from './feasts.tsx';
import { Garrison } from './garrison.tsx';
import { Hangar } from './hangar.tsx';
import { Folk, Roots } from './heritage.tsx';
import { Me } from './home.tsx';
import { Lab } from './lab.tsx';
import { Nature, Population } from './life.tsx';
import { Media } from './media.tsx';
import { Heirlooms, HomeNeeds, Listing, Needs } from './needs.tsx';
import { Ideas, Office } from './office.tsx';
import { Counsel, Loans, Quarters, Vision } from './plan.tsx';
import { Spoils } from './plunder.tsx';
import { Chroniques, Defense, Exil, Gestures, Habits, Talk, Urbanisme } from './power.tsx';
import { Quests } from './quest.tsx';
import { Regime } from './regime.tsx';
import { Rescue, Squad } from './rescue.tsx';
import { Launchpad } from './saga.tsx';
import { Lend, Worksite } from './site.tsx';
import { Transport } from './sky.tsx';
import { Stars, starLine } from './stars.tsx';
import { Networks, Upkeep } from './street.tsx';
import { Tongues } from './tongue.tsx';
import { Twin } from './twin.tsx';
import { Squat, Unions } from './unrest.tsx';
import { Wheel } from './wheel.tsx';
import { WorldPanel } from './world.tsx';

export const LAYERS: [string, string][] = [
  ['territory', 'Territoires'],
  ['veins', 'Gisements'],
  ['needs', 'Besoins'],
  ['value', 'Attractivité'],
  ['standing', 'Niveau de vie'],
  ['price', 'Prix du terrain'],
  ['pollution', 'Pollution'],
  ['noise', 'Bruit'],
  ['nuisance', 'Nuisances'],
  ['danger', 'Insécurité'],
  ['traffic', 'Trafic'],
  ['rumour', 'Rumeurs'],
  ['power', 'Électricité'],
  ['water', 'Eau'],
  ['gas', 'Gaz'],
  ['underground', 'Vue en coupe'],
  ['police', 'Police'],
  ['fire', 'Pompiers'],
  ['health', 'Soins'],
  ['edu', 'Écoles'],
  ['study', 'Université'],
  ['green', 'Parcs'],
  ['leisure', 'Loisirs'],
  ['transit', 'Bus'],
  ['faith', 'Spirituel'],
];
const LAYER_GROUPS: [string, (id: string) => boolean][] = [
  ['Eau, gaz, électricité', (id) => isFlow(id) || id === 'underground'],
  ['Zones d’action des services', isReach],
  ['La ville', (id) => !isFlow(id) && !isReach(id) && id !== 'underground'],
];
/** What the colours of the current layer mean, and what the town lacks. */
function Legend() {
  const id = S.layerId,
    c = myCity(),
    flow = isFlow(id);
  if (!flow && !isReach(id)) return null;
  const n = c && S.layer ? tally(id, c.id) : null,
    [made, used] = isFlow(id) && c ? c[id] : [0, 0];
  return (
    <>
      <ul class="hues">
        {(flow
          ? [
              ['#1f6fd0', 'Production'],
              ['#40c4ff', 'Réseau alimenté'],
              ['#787e86', 'Réseau vide'],
              ['#42b670', 'Bâtiment servi'],
              ['#f09628', 'Pas assez pour lui'],
              ['#d8342b', 'Pas raccordé'],
            ]
          : [
              ['#1f6fd0', 'Bâtiment qui rend le service'],
              ['#1f8c64', 'Bien couvert'],
              ['#8fd0b4', 'En limite de zone'],
              ['#d8342b', 'Logement trop loin'],
            ]
        ).map(([hue, name]) => (
          <li key={name}>
            <i style={{ background: hue }} />
            {name}
          </li>
        ))}
      </ul>
      {n && flow && (
        <p class={used > made || n.lacks ? 'state off' : 'state'}>
          {used > made
            ? `Il manque ${nf(used - made)} sur ${nf(used)} : construisez de quoi produire.`
            : n.lacks
              ? `Assez pour tous, mais ${nf(n.lacks)} bâtiment${n.lacks > 1 ? 's' : ''} sans rien : prolongez le réseau jusqu’à ${n.lacks > 1 ? 'eux' : 'lui'}.`
              : `${nf(used)} utilisés sur ${nf(made)} : tout le monde est servi.`}
        </p>
      )}
      {n && !flow && (
        <p class={n.lacks ? 'state off' : 'state'}>
          {n.source
            ? n.lacks
              ? `${nf(n.lacks)} logement${n.lacks > 1 ? 's' : ''} hors de portée : ajoutez-en un près des toits rouges.`
              : 'Tous les logements sont à portée.'
            : 'Aucun bâtiment ne rend ce service.'}
        </p>
      )}
    </>
  );
}
/** How far a building serves, and what it can send out. */
function Reach({ id }: { id: number }) {
  const b = S.buildings.get(id),
    d = b && BUILDINGS[b.type],
    units = (b && b.type !== 'hall' && UNITS_OF[b.type]) || 0;
  if (!b || !d || b.st || (!d.service && !units)) return null;
  const out = S.wild.crews.filter((k) => k.h === b.id).length,
    s = d.service;
  return (
    <Sec t="Zone d’action">
      {s && (
        <p>Sert les habitants jusqu’à {nf(d.radius! * CELL_M)} m. Plus un logement est près, mieux il est servi.</p>
      )}
      {units > 0 && (
        <p>
          {`${units} véhicule${units > 1 ? 's' : ''} d’intervention, dont ${out} dehors. Pour en avoir plus, il en faut un autre.`}
        </p>
      )}
      {s && (
        <button type="button" class="btn ghost" aria-pressed={S.layerId === s} onClick={() => setLayer(s)}>
          {S.layerId === s ? 'Masquer la zone' : 'Voir la zone sur la carte'}
        </button>
      )}
    </Sec>
  );
}
export const Layers = () => (
  <>
    <Legend />
    {LAYER_GROUPS.map(([title, of]) => (
      <section key={title} class="layers">
        <h4>{title}</h4>
        <div class="chips">
          {LAYERS.filter(([k]) => of(k)).map(([k, l]) => (
            <button
              type="button"
              key={k}
              class={S.layerId === k ? 'on' : ''}
              aria-pressed={S.layerId === k}
              onClick={() => setLayer(k)}
            >
              {l}
            </button>
          ))}
        </div>
      </section>
    ))}
    {S.layerId === 'veins' && (
      <ul class="hues">
        {VEIN_KEYS.map((k) => (
          <li key={k}>
            <i style={{ background: VEINS[k].hue }} />
            {VEINS[k].name}
          </li>
        ))}
      </ul>
    )}
  </>
);
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
export const net = (c: CityDTO) => sum(c.income) - sum(c.expense);
const close = () => setPanel(S.panel);
/** Observers and gods have no life in town: neither job nor candidacy. */
const living = () => S.me?.mode === 'mayor' || S.me?.mode === 'citizen';

function Ville({ c, view }: { c: CityDTO; view: View }) {
  const [m, setM] = useState<'pop' | 'money' | 'trust' | 'mood' | 'crime'>('pop'),
    h = c.history,
    cov = c.cover;
  return (
    <Sheet title={c.name} sub={`${c.trend}. Maire : ${c.mayor}`} onClose={close}>
      <div class="kpis">
        <div>
          <b>{nf(c.pop)}</b>
          <span>habitants</span>
        </div>
        <div>
          <b>{c.unemployment} %</b>
          <span>chômage</span>
        </div>
        <div>
          <b>{nf(c.vacancy)}</b>
          <span>logements libres</span>
        </div>
        <div>
          <b class={c.homeless ? 'bad' : ''}>{c.homeless}</b>
          <span>sans-abri</span>
        </div>
      </div>
      <Roots c={c} />
      <Vision c={c} />
      <Counsel c={c} />
      <Heirlooms c={c} view={view} />
      <Sec t="Évolution">
        <div class="chips">
          {(
            [
              ['pop', 'Population'],
              ['money', 'Caisse'],
              ['trust', 'Confiance'],
              ['mood', 'Humeur'],
              ['crime', 'Criminalité'],
            ] as const
          ).map(([k, l]) => (
            <button type="button" key={k} class={m === k ? 'on' : ''} onClick={() => setM(k)}>
              {l}
            </button>
          ))}
        </div>
        {h && (
          <Chart
            xs={h.t}
            ys={h[m]}
            fmt={(v) => (m === 'pop' ? nf(v) : m === 'money' ? eur(v) : `${v} %`)}
            label={dateOf}
          />
        )}
      </Sec>
      <Sec t="Demande">
        <Bar label="Logements" v={Math.max(0, c.demand[0])} />
        <Bar label="Commerces" v={Math.max(0, c.demand[1])} />
        <Bar label="Industries" v={Math.max(0, c.demand[2])} />
        <Bar label="Bureaux" v={Math.max(0, c.demand[3])} />
        {S.me?.city === c.id && (
          <p class="muted">Tracez des zones là où la demande est haute : les promoteurs s’occupent du reste.</p>
        )}
      </Sec>
      <Sec t="Réseaux">
        <Bar
          label="Électricité utilisée"
          v={c.power[1]}
          max={c.power[0]}
          bad
          note={`${nf(c.power[1])} / ${nf(c.power[0])} MW`}
        />
        <Bar
          label="Eau utilisée"
          v={c.water[1]}
          max={c.water[0]}
          bad
          note={`${nf(c.water[1])} / ${nf(c.water[0])} m³`}
        />
        {c.gas[1] + c.gas[0] > 0 && (
          <Bar label="Gaz" v={c.gas[1]} max={c.gas[0]} bad note={`${nf(c.gas[1])} / ${nf(c.gas[0])}`} />
        )}
      </Sec>
      <Sec t="Qualité de vie">
        <Bar label="Humeur" v={c.mood} />
        <Bar label="Santé" v={c.health} />
        <Bar label="Niveau d’études" v={c.edu} />
        <Bar label="Criminalité" v={c.crime} bad />
        <Bar label="Pollution" v={c.pollution} bad />
        <Bar label="Embouteillages" v={c.traffic} bad />
      </Sec>
      <Sec t="Habitants desservis">
        <Bar label="Soins" v={cov.health ?? 0} />
        <Bar label="Enfants scolarisés" v={c.schooled} />
        <Bar label="Police" v={cov.police ?? 0} />
        <Bar label="Pompiers" v={cov.fire ?? 0} />
        <Bar label="Bus" v={cov.transit ?? 0} />
        <Bar label="Parcs" v={cov.green ?? 0} />
        <Bar label="Culture et sport" v={cov.leisure ?? 0} />
        <Bar label="Lieu spirituel" v={cov.faith ?? 0} />
      </Sec>
      <Creeds c={c} />
      <Feasts c={c} />
      <Stars c={c} />
    </Sheet>
  );
}
function Budget({ c }: { c: CityDTO }) {
  const [t, setT] = useState(c.taxes),
    own = !!c.mine,
    n = net(c),
    Row = ([k, v]: [string, number]) => (
      <tr key={k}>
        <td>{k}</td>
        <td>{eur(v)}</td>
      </tr>
    ),
    dirty = JSON.stringify(t) !== JSON.stringify(c.taxes);
  return (
    <Sheet title="Budget" sub={`${eur(c.money)} en caisse`} onClose={close}>
      <div class={`net ${n < 0 ? 'neg' : ''}`}>
        <b>
          {n >= 0 ? '+' : ''}
          {eur(n)}
        </b>
        <span>par jour</span>
      </div>
      <Sec t="Impôts">
        {(
          [
            ['income', 'Revenu des habitants'],
            ['property', 'Foncier'],
            ['business', 'Entreprises'],
          ] as const
        ).map(([k, l]) => (
          <label class="slider" key={k}>
            <span>
              {l}
              <b>{t[k]} %</b>
            </span>
            <input
              type="range"
              min="0"
              max="25"
              step="0.5"
              disabled={!own}
              value={t[k]}
              onInput={(e) => setT({ ...t, [k]: +e.currentTarget.value })}
            />
          </label>
        ))}
        <p class="muted">
          Au-delà de 9 %, chaque point coûte de la confiance.
          {Math.max(t.income, t.property, t.business) > 12 &&
            ` Au-delà de 12 %, une partie n’est plus déclarée : ${Math.round(evaded(Math.max(t.income, t.property, t.business)) * 100)} % au taux le plus haut.`}
        </p>
        {own && dirty && (
          <button type="button" class="btn" onClick={() => cmd({ k: 'tax', ...t })}>
            Appliquer ces taux
          </button>
        )}
        {own && dirty && <Twin of={`t:${Object.values(t).join()}`} cmd={{ k: 'tax', ...t }} />}
      </Sec>
      <Loans c={c} />
      <Sec t="Recettes du jour">
        <table>
          <tbody>
            {Object.entries(c.income).map(Row)}
            <tr class="tot">
              <td>Total</td>
              <td>{eur(sum(c.income))}</td>
            </tr>
          </tbody>
        </table>
      </Sec>
      <Sec t="Dépenses du jour">
        <table>
          <tbody>
            {Object.entries(c.expense).map(Row)}
            <tr class="tot">
              <td>Total</td>
              <td>{eur(sum(c.expense))}</td>
            </tr>
          </tbody>
        </table>
      </Sec>
      <Upkeep />
      <Networks />
      <Networks />
    </Sheet>
  );
}
function Lois({ c }: { c: CityDTO }) {
  const own = !!c.mine,
    [tab, setTab] = useState<'laws' | 'quarters' | 'council' | 'plu' | 'tech'>('laws');
  return (
    <Sheet
      title="Décisions"
      sub={own ? 'Chaque choix plaît aux uns et irrite les autres.' : `Politique menée par ${c.mayor}`}
      onClose={close}
    >
      <div class="chips tabs">
        {(
          [
            ['laws', 'Ordonnances'],
            ['quarters', 'Quartiers'],
            ['council', 'Conseil'],
            ['plu', 'Urbanisme'],
          ] as const
        ).map(([k, l]) => (
          <button
            type="button"
            key={k}
            class={tab === k ? 'on' : ''}
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === 'quarters' ? (
        <Quarters c={c} />
      ) : tab === 'council' ? (
        <Council c={c} />
      ) : tab === 'plu' ? (
        <Urbanisme c={c} />
      ) : (
        <>
          <Regime c={c} />
          <Sec t="Programme scolaire">
            <div class="cards">
              {Object.entries(SCHOOLS).map(([k, s]) => (
                <button
                  type="button"
                  key={k}
                  disabled={!own}
                  class={`card ${c.school === k ? 'on' : ''}`}
                  aria-pressed={c.school === k}
                  onClick={() => cmd({ k: 'school', id: k })}
                >
                  <b>{s.name}</b>
                  <small>{s.desc}</small>
                </button>
              ))}
            </div>
          </Sec>
          <Sec t="Ordonnances">
            {Object.entries(POLICIES).map(([k, p]) => (
              <div key={k}>
                <Switch
                  label={p.name}
                  desc={p.desc}
                  side={`${eur(p.perCap * c.pop * (c.charter.articles.some((a) => articleOf(a.id).holds === k) ? HELD_COST : 1))}/j`}
                  on={c.policies.includes(k)}
                  set={(v) => own && cmd({ k: 'policy', id: k, on: v })}
                />
                {LEAN[k] && (
                  <small class="lean">
                    {LEAN[k] > 0 ? 'Autorité' : 'Libertés'} +{Math.abs(LEAN[k])}
                    {CLASH.filter((x) => x.includes(k)).map((x) => {
                      const o = x[0] === k ? x[1] : x[0];
                      return c.policies.includes(o) ? `, incompatible avec « ${POLICIES[o].name} »` : '';
                    })}
                  </small>
                )}
                <Settled c={c} id={k} />
                <Tally c={c} id={k} />
                {own && <Twin of={`p:${k}`} cmd={{ k: 'policy', id: k, on: !c.policies.includes(k) }} />}
              </div>
            ))}
          </Sec>
        </>
      )}
    </Sheet>
  );
}
function Program({ city, start, label }: { city: number; start: string[]; label: string }) {
  const [p, setP] = useState<string[]>(start),
    tog = (k: string) => setP(p.includes(k) ? p.filter((x) => x !== k) : p.length < MAX_PROMISES ? [...p, k] : p);
  return (
    <>
      <p class="muted">{MAX_PROMISES} promesses au plus. Elles seront vérifiées à la fin du mandat.</p>
      <div class="cards">
        {Object.entries(PROMISES).map(([k, d]) => (
          <button
            type="button"
            key={k}
            class={`card ${p.includes(k) ? 'on' : ''}`}
            aria-pressed={p.includes(k)}
            onClick={() => tog(k)}
          >
            <b>{d.name}</b>
            <small>{d.desc}</small>
          </button>
        ))}
      </div>
      <button type="button" class="btn" disabled={!p.length} onClick={() => cmd({ k: 'candidate', city, promises: p })}>
        {label}
      </button>
    </>
  );
}
const Act = ({ id, t, d, cd }: { id: Parameters<typeof act>[0]; t: string; d: string; cd?: number }) => (
  <button type="button" class="card" disabled={!!cd} onClick={() => act(id)}>
    <b>{t}</b>
    <small>{cd ? `De nouveau possible dans ${days(cd)}` : d}</small>
  </button>
);
const act = (id: Extract<Parameters<typeof cmd>[0], { k: 'action' }>['id']) => cmd({ k: 'action', id });
function Politique({ c }: { c: CityDTO }) {
  const left = c.election.day - dayNow(),
    own = c.mine,
    me = c.election.candidates.find((k) => k.you),
    cd = own?.cooldowns ?? {},
    d = own?.deputy;
  return (
    <Sheet title="Vie politique" sub={`${c.mayor}, ${c.mandate}${c.mandate > 1 ? 'e' : 'er'} mandat`} onClose={close}>
      <div class="vote">
        <b>{Math.max(0, left)}</b>
        <span>
          {left > 1 ? 'jours' : 'jour'} avant l’élection{S.ms ? '' : ' (temps figé)'}
        </span>
      </div>
      {convened(c) && <p class="tally">{convened(c)}</p>}
      {c.charter.vow && (
        <p class="tally">
          Promesse de la place : {PROMISES[c.charter.vow.p].name.toLowerCase()}, jugée dans{' '}
          {days(Math.max(1, c.charter.vow.due - dayNow()))}.
        </p>
      )}
      {S.me && S.me.city < 0 && living() && <Exil c={c} />}
      <Sec t="Confiance des habitants">
        <Bar label={`Envers ${c.mayor}`} v={c.trust} />
        {S.me && <Bar label="Votre réputation personnelle" v={S.me.reputation} />}
      </Sec>
      <Unions c={c} />
      <Rumours c={c} />
      {c.election.campaign && (
        <Sec t="Intentions de vote">
          {[...c.election.candidates]
            .sort((a, b) => b.poll - a.poll)
            .map((k) => (
              <div class="cand" key={k.id}>
                <Bar
                  label={`${k.name}${k.you ? ' (vous)' : k.incumbent ? ' (sortant)' : ''}`}
                  v={k.poll}
                  note={`${k.poll.toLocaleString('fr-FR')} %`}
                />
                <small>
                  {k.promises.map((p) => PROMISES[p].name).join(', ')}
                  {k.purse && `. Gestion ${purseDef(k.purse).name.toLowerCase()}`}
                </small>
                {k.id > 0 && (
                  <button type="button" class="link" onClick={() => openAgent(k.id)}>
                    Voir sa vie
                  </button>
                )}
              </div>
            ))}
        </Sec>
      )}
      {c.election.campaign && me && (
        <Sec t="Faire campagne">
          <div class="cards">
            <Act id="meeting" t="Tenir un meeting" d="Gagne de l’élan, chaque jour" cd={cd.meeting} />
            <Act
              id="debate"
              t="Débat télévisé"
              d="Trois questions, vos mots, toute la ville pour juger"
              cd={cd.debate}
            />
            <Act
              id="smear"
              t="Lancer une rumeur"
              d="Elle court d’ami en ami. Ou se retourne contre vous."
              cd={cd.smear}
            />
            {!own && (
              <Act
                id="ads"
                t="Campagne d’affichage"
                d={`1 500 € sur vos ${eur(S.me?.fund ?? 0)} de fonds`}
                cd={cd.ads}
              />
            )}
            <Act id="buyvotes" t="Acheter des voix" d="Illégal. Efficace. Dangereux." cd={cd.buyvotes} />
          </div>
        </Sec>
      )}
      {(own || (c.election.campaign && living())) && (
        <Sec t={own ? 'Votre programme' : 'Se présenter ici'}>
          <Program
            key={`${c.id}${me ? 1 : 0}`}
            city={c.id}
            start={me?.promises ?? (own ? c.promises : [])}
            label={
              me
                ? 'Modifier mon programme'
                : c.election.campaign
                  ? 'Déposer ma candidature'
                  : 'Enregistrer pour la campagne'
            }
          />
        </Sec>
      )}
      {!own && S.me && S.me.city < 0 && living() && !c.election.campaign && (
        <Sec t="Brusquer le calendrier">
          <p class="muted">
            Les candidatures ouvrent dix jours avant l’élection. Si la population est mécontente et vous connaît bien,
            une pétition peut l’avancer.
          </p>
          <button type="button" class="btn" onClick={() => cmd({ k: 'action', id: 'petition', city: c.id })}>
            Lancer une pétition
          </button>
        </Sec>
      )}
      {!!c.promises.length && (
        <Sec t="Promesses du mandat en cours">
          <ul class="list">
            {c.promises.map((p) => (
              <li key={p}>
                <b>{PROMISES[p].name}</b>
                <small>{PROMISES[p].desc}</small>
              </li>
            ))}
          </ul>
        </Sec>
      )}
      {d && (
        <Sec t="Votre bras droit">
          <p>
            <button type="button" class="link big" onClick={() => d.agent && openAgent(d.agent)}>
              {d.name}
            </button>{' '}
            dirige la ville dès que vous vous déconnectez.
          </p>
          {d.purse && (
            <p>
              Gestion <b>{purseDef(d.purse).name.toLowerCase()}</b>. {purseDef(d.purse).desc}
            </p>
          )}
          <Bar label="Compétence" v={d.competence} />
          <Bar label="Loyauté" v={d.loyalty} />
          <Bar label="Ambition" v={d.ambition} bad />
          <Switch
            label="Gouverner en mon absence"
            desc="Construire, réparer, étendre la ville"
            on={d.active}
            set={(v) => cmd({ k: 'deputy', active: v, taxes: d.taxes, policies: d.policies })}
          />
          <Switch
            label="Peut modifier les impôts"
            on={d.taxes}
            set={(v) => cmd({ k: 'deputy', active: d.active, taxes: v, policies: d.policies })}
          />
          <Switch
            label="Peut changer ordonnances et école"
            on={d.policies}
            set={(v) => cmd({ k: 'deputy', active: d.active, taxes: d.taxes, policies: v })}
          />
          <div class="cards">
            <Act id="audit" t="Faire auditer" d="Révèle un éventuel détournement (1 000 €)" cd={cd.audit} />
            <button type="button" class="card" onClick={() => cmd({ k: 'deputyReplace' })}>
              <b>Remplacer</b>
              <small>Prime de départ : 1 500 €</small>
            </button>
          </div>
        </Sec>
      )}
      {own && (
        <Sec t="Sur le terrain">
          <div class="cards">
            <Act id="visit" t="Visiter un quartier" d="Regagne la confiance des riverains" cd={cd.visit} />
            <Act id="party" t="Offrir une fête" d={`Tout le monde s’amuse (${eur(1200 + c.pop * 9)})`} cd={cd.party} />
            <Act
              id="concert"
              t="Inviter une vedette"
              d={`Demain soir au stade, devant toute la ville (${eur(starCost(c.pop))})`}
              cd={cd.concert}
            />
          </div>
        </Sec>
      )}
      <Sec t="Sensibilité de la population">
        <p class="muted">
          Moyenne des idées de tous les habitants. Elle bouge avec ce qu’ils vivent et ce qu’ils lisent.
        </p>
        <Ideas v={c.opinions} zoom={1.6} />
      </Sec>
    </Sheet>
  );
}
function Region({ view }: { view: View }) {
  const [sub, setSub] = useState<Record<number, number>>({}),
    mine = myCity();
  return (
    <Sheet title="Région" sub={`${plural(S.cities.length, 'ville')}, un seul territoire à se partager`} onClose={close}>
      <Sec t="Villes">
        {S.cities.map((c) => (
          <div class={`city ${S.viewCity === c.id ? 'on' : ''}`} key={c.id}>
            <button
              type="button"
              class="city-h"
              onClick={() => {
                S.viewCity = c.id;
                view.look(c.x + 2, c.y + 2, 26);
                notify();
              }}
            >
              <MapPin size={18} />
              <span>
                <b>{c.name}</b>
                <small>{c.founded ? `${c.mayor}. ${c.trend}` : 'Terrain sans fondateur'}</small>
              </span>
            </button>
            {c.founded && (
              <dl>
                <div>
                  <dt>Habitants</dt>
                  <dd>{nf(c.pop)}</dd>
                </div>
                <div>
                  <dt>Caisse</dt>
                  <dd>{short(c.money)}</dd>
                </div>
                <div>
                  <dt>Humeur</dt>
                  <dd>{c.mood} %</dd>
                </div>
                <div>
                  <dt>Terres</dt>
                  <dd>{nf(c.land)}</dd>
                </div>
                {mine && mine.id !== c.id && (
                  <div>
                    <dt>Relation</dt>
                    <dd>{mine.relations[c.id]} %</dd>
                  </div>
                )}
              </dl>
            )}
            {c.founded && (
              <details class="more" open={S.viewCity === c.id || !!c.bond}>
                <summary>
                  Peuple, croyances et histoire
                  {c.bond && ` (${BONDS[c.bond.kind].name.toLowerCase()} de ${S.cities[c.bond.lord].name})`}
                </summary>
                <Folk c={c} />
              </details>
            )}
          </div>
        ))}
        <button
          type="button"
          class="btn ghost"
          aria-pressed={S.layerId === 'territory'}
          onClick={() => setLayer('territory')}
        >
          {S.layerId === 'territory' ? 'Masquer les territoires' : 'Afficher les territoires'}
        </button>
      </Sec>
      <Treaties />
      <Sec t="Marchés et appels d’offres">
        {!S.contracts.length && <p class="muted">Aucun marché ouvert pour l’instant.</p>}
        {S.contracts.map((k) => {
          const open = k.winner < 0,
            v = sub[k.id] ?? (mine && k.bids[mine.id]) ?? 1000;
          return (
            <div class="contract" key={k.id}>
              <b>{k.title}</b>
              <p>{k.desc}</p>
              <p class="tags">
                <span>{eur(k.reward)} par jour</span>
                <span>{days(k.days)}</span>
                <span>Critère : {k.need.toLowerCase()}</span>
              </p>
              {open ? (
                <>
                  <small>Clôture dans {days(Math.max(1, k.until - dayNow()))}</small>
                  <ul class="rank">
                    {S.cities
                      .filter((c) => c.founded && c.id in k.scores)
                      .sort((a, b) => k.scores[b.id] - k.scores[a.id])
                      .map((c) => (
                        <li key={c.id}>
                          {c.name}
                          <b>{c.id in k.bids ? `${k.scores[c.id]} pts` : 'n’a pas répondu'}</b>
                        </li>
                      ))}
                  </ul>
                  {mine && (
                    <div class="row">
                      <label class="slider">
                        <span>
                          Votre mise<b>{eur(v)}</b>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max={Math.max(1000, Math.min(20000, mine.money))}
                          step="250"
                          value={v}
                          onInput={(e) => setSub({ ...sub, [k.id]: +e.currentTarget.value })}
                        />
                      </label>
                      <button type="button" class="btn" onClick={() => cmd({ k: 'bid', id: k.id, subsidy: v })}>
                        {mine.id in k.bids ? 'Réviser' : 'Répondre'}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <small>Attribué à {S.cities[k.winner]?.name ?? 'personne'}</small>
              )}
            </div>
          );
        })}
      </Sec>
    </Sheet>
  );
}
export const People = ({ l }: { l: PersonLine[] }) => (
  <ul class="people">
    {l.map((p) => (
      <li key={p.id}>
        <button type="button" onClick={() => openAgent(p.id)}>
          <i class={p.mood > 62 ? 'ok' : p.mood > 42 ? 'mid' : 'low'} />
          <span>
            <b>{p.name}</b>
            <small>
              {p.age} ans, {p.job}
            </small>
          </span>
          {p.tag && <em>{p.tag}</em>}
        </button>
      </li>
    ))}
  </ul>
);
function Habitants({ c, tabs }: { c: CityDTO; tabs: ComponentChildren }) {
  const [q, setQ] = useState(''),
    [init, setInit] = useState(-1);
  if (init !== c.id) {
    setInit(c.id);
    send({ t: 'people', city: c.id, q });
  }
  return (
    <Sheet title="Habitants" sub={`${plural(S.people.total, 'personne')} à ${c.name}`} onClose={close}>
      {tabs}
      <label class="search">
        <Search size={18} />
        <input
          placeholder="Nom, métier, gang, candidat…"
          value={q}
          onInput={(e) => {
            setQ(e.currentTarget.value);
            send({ t: 'people', city: c.id, q: e.currentTarget.value.slice(0, 40) });
          }}
        />
      </label>
      {S.people.list.length ? (
        <People l={S.people.list} />
      ) : (
        <p class="muted">Personne ne correspond à cette recherche.</p>
      )}
    </Sheet>
  );
}
function Ombre({ c, view }: { c: CityDTO; view: View }) {
  const m = c.mine,
    cd = m?.cooldowns ?? {},
    nm = c.mafia.name[0].toUpperCase() + c.mafia.name.slice(1);
  return (
    <Sheet title="Zones d’ombre" sub="Ce que les rapports officiels ne disent pas" onClose={close}>
      <Sec t="Grand banditisme">
        <Bar label={`Emprise : ${nm}`} v={c.mafia.power} bad />
        <Bar label="Criminalité" v={c.crime} bad />
        <p class="muted">
          Prison :{' '}
          {c.prison[1] ? `${c.prison[0]} détenus pour ${c.prison[1]} places` : 'aucune, les condamnés sont relâchés'}.
        </p>
      </Sec>
      <Sec t="Gangs">
        {!c.gangs.length && <p class="muted">Aucune bande organisée connue.</p>}
        <ul class="people">
          {c.gangs.map((g) => (
            <li key={g.id}>
              <button type="button" onClick={() => view.look(g.x, g.y, 14)}>
                <i class="low" />
                <span>
                  <b>{g.name}</b>
                  <small>
                    {plural(g.members, 'membre')}, influence {g.power} %
                  </small>
                </span>
                <Crosshair size={16} />
              </button>
            </li>
          ))}
        </ul>
      </Sec>
      {m && (
        <>
          <Sec t="Vos secrets">
            <div class="kpis two">
              <div>
                <b>{eur(m.secret)}</b>
                <span>caisse noire</span>
              </div>
              <div>
                <b class={m.dirt > 40 ? 'bad' : ''}>{m.dirt} %</b>
                <span>preuves contre vous</span>
              </div>
            </div>
            <p class="muted">
              Plus les preuves s’accumulent, plus un scandale devient probable. Au-delà de 82 %, il vaut destitution.
            </p>
          </Sec>
          <Sec t="Agir">
            <div class="cards">
              <Act id="raid" t="Lancer une descente" d="Frappe mafia et gangs (4 000 €)" cd={cd.raid} />
              {m.pact ? (
                <Act id="breakpact" t="Rompre le pacte" d="Ils ont gardé des copies" cd={cd.breakpact} />
              ) : (
                <Act id="pact" t="Pactiser avec la mafia" d="Argent occulte chaque jour" cd={cd.pact} />
              )}
              <Act id="embezzle" t="Détourner des fonds" d="Du budget vers la caisse noire" cd={cd.embezzle} />
              <Act id="launder" t="Blanchir" d="De la caisse noire vers le budget" cd={cd.launder} />
            </div>
          </Sec>
        </>
      )}
    </Sheet>
  );
}
const KIND: Record<string, string> = {
  life: 'Carnet',
  politics: 'Politique',
  crime: 'Faits divers',
  economy: 'Économie',
  weather: 'Météo',
  city: 'Ville',
  region: 'Région',
  war: 'Guerre',
  science: 'Recherche',
};
export function NewsList({ items, view }: { items: typeof S.news; view: View }) {
  return (
    <ul class="news">
      {items.map((n) => (
        <li key={n.id} class={n.big ? 'big' : ''}>
          <small>
            {KIND[n.kind]}, {dateOf(Math.floor(n.tick / TICKS_PER_DAY))}
          </small>
          <p>{n.text}</p>
          <span>
            {n.x !== undefined && (
              <button
                type="button"
                class="link"
                onClick={() => {
                  view.look(n.x!, n.y!, 13);
                }}
              >
                Voir sur la carte
              </button>
            )}
            {n.who && (
              <button type="button" class="link" onClick={() => openAgent(n.who!)}>
                Qui est-ce ?
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
function Journal({ view }: { view: View }) {
  const [k, setK] = useState(''),
    [tab, setTab] = useState(0),
    c = seenCity(),
    l = S.news
      .filter((n) => !k || n.kind === k)
      .filter((n, i, q) => q.findLastIndex((z) => z.text === n.text && z.tick === n.tick) === i)
      .slice(-120)
      .reverse();
  return (
    <Sheet title="Journal" onClose={close}>
      <div class="chips tabs">
        {['La Gazette', 'Médias', 'En direct', 'Chroniques'].map((t, i) => (
          <button
            type="button"
            key={t}
            class={tab === i ? 'on' : ''}
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 && c ? (
        <Gazette c={c} view={view} />
      ) : tab === 1 && c ? (
        <Media c={c} view={view} />
      ) : tab === 3 && c ? (
        <Chroniques c={c} />
      ) : (
        <>
          <div class="chips">
            <button type="button" class={!k ? 'on' : ''} onClick={() => setK('')}>
              Tout
            </button>
            {Object.entries(KIND).map(([a, b]) => (
              <button type="button" key={a} class={k === a ? 'on' : ''} onClick={() => setK(a)}>
                {b}
              </button>
            ))}
          </div>
          {l.length ? <NewsList items={l} view={view} /> : <p class="muted">Rien à signaler.</p>}
        </>
      )}
    </Sheet>
  );
}
const Reglages = ({ view }: { view: View }) => (
  <Sheet title="Réglages" onClose={close}>
    <TestButton view={view} />
    <p class="muted">
      Un survol de la ville de trente secondes, puis le jeu choisit la plus belle image qui reste fluide.
    </p>
    <div class="row">
      <span>Langue</span>
      <Tongues />
    </div>
    <label class="row">
      <span>Graphismes</span>
      <select
        value={S.opts.look}
        onChange={(e) => {
          S.opts.look = +e.currentTarget.value;
          saveOpts();
        }}
      >
        <option value={-1}>Selon la carte graphique</option>
        <option value={0}>Faible</option>
        <option value={1}>Moyen</option>
        <option value={2}>Ultra</option>
      </select>
    </label>
    <p class="muted">
      {
        [
          'Réglage automatique : l’image s’allège seule si l’appareil peine.',
          'Le plus léger, pour les appareils sans carte graphique.',
          'Ombres de contact, lueurs et arbres détaillés.',
          'Matières photographiées, vrais feuillages, herbe et reflets du ciel. Demande une bonne carte graphique.',
        ][S.opts.look + 1]
      }
      {S.opts.look < 0 && ` ${view.found()}`}
    </p>
    <label class="row">
      <span>Décor de la prise en main</span>
      <select
        value={S.opts.deep ?? -1}
        onChange={(e) => {
          S.opts.deep = +e.currentTarget.value;
          saveOpts();
        }}
      >
        <option value={-1}>Selon la carte graphique</option>
        <option value={1}>Léger</option>
        <option value={2}>Beau</option>
        <option value={3}>Maximal</option>
      </select>
    </label>
    <details>
      <summary>Aux commandes</summary>
      <label class="row">
        <span>Vitesse du regard</span>
        <input
          type="range"
          min={0.3}
          max={2.5}
          step={0.1}
          value={S.opts.sense ?? 1}
          onInput={(e) => {
            S.opts.sense = +e.currentTarget.value;
            saveOpts();
          }}
        />
      </label>
      <label class="row">
        <span>Champ de vision</span>
        <input
          type="range"
          min={-15}
          max={25}
          step={1}
          value={S.opts.fov ?? 0}
          onInput={(e) => {
            S.opts.fov = +e.currentTarget.value;
            saveOpts();
          }}
        />
      </label>
      <Switch
        label="Regard inversé"
        desc="Tirer la souris vers soi lève les yeux"
        on={!!S.opts.invert}
        set={(v) => {
          S.opts.invert = v;
          saveOpts();
        }}
      />
      <Switch
        label="Balancement de la marche"
        desc="À couper si l’image vous donne mal au cœur"
        on={S.opts.bob !== false}
        set={(v) => {
          S.opts.bob = v;
          saveOpts();
        }}
      />
      <Switch
        label="Aides à la conduite des engins"
        desc="La lame garde sa hauteur et le godet reste droit. Sans elles, tout est entre vos mains."
        on={S.opts.assist !== false}
        set={(v) => {
          S.opts.assist = v;
          saveOpts();
        }}
      />
      <Switch
        label="Leviers américains (SAE)"
        desc="Échange la flèche et le balancier entre les deux mains"
        on={!!S.opts.sae}
        set={(v) => {
          S.opts.sae = v;
          saveOpts();
        }}
      />
      <Switch
        label="Conseils pas à pas"
        desc="Une consigne à la fois, pour apprendre chaque engin"
        on={S.opts.lesson !== false}
        set={(v) => {
          S.opts.lesson = v;
          saveOpts();
        }}
      />
    </details>
    <Switch
      label="Ombres portées"
      desc="À couper sur un appareil ancien"
      on={S.opts.shadows}
      set={(v) => {
        S.opts.shadows = v;
        saveOpts();
      }}
    />
    <Switch
      label="Défiler au bord de l’écran"
      desc="La souris contre un bord déplace la carte, même avec un outil en main"
      on={S.opts.edge !== false}
      set={(v) => {
        S.opts.edge = v;
        saveOpts();
      }}
    />
    <Switch
      label="Cycle jour et nuit"
      on={S.opts.dayNight}
      set={(v) => {
        S.opts.dayNight = v;
        saveOpts();
      }}
    />
    <Switch
      label="Sons"
      desc="Vent, oiseaux, circulation, orage : ce que l’on entendrait là où vous regardez"
      on={S.opts.sound}
      set={(v) => {
        S.opts.sound = v;
        saveOpts();
      }}
    />
    {S.opts.sound && (
      <label class="slider">
        <span>
          Volume <b>{Math.round(S.opts.volume * 100)} %</b>
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={S.opts.volume}
          onInput={(e) => {
            S.opts.volume = +e.currentTarget.value;
            saveOpts();
          }}
        />
      </label>
    )}
    <Sec t="Commandes">
      <ul class="list">
        <li>
          <b>Souris</b>
          <small>
            Glisser pour se déplacer, molette pour zoomer, clic sur une personne ou un bâtiment. Molette enfoncée :
            tourner et incliner la vue ; un simple clic dessus la remet droite.
          </small>
        </li>
        <li>
          <b>Outil actif</b>
          <small>
            Clic gauche pour tracer, clic droit pour se déplacer, Échap pour quitter. Maj et molette règlent le virage
            ou la taille du pinceau.
          </small>
        </li>
        <li>
          <b>Tactile</b>
          <small>Deux doigts pour se déplacer et zoomer quand un outil est actif.</small>
        </li>
        <li>
          <b>Clavier</b>
          <small>Flèches, + et −, R pour tourner la vue.</small>
        </li>
      </ul>
    </Sec>
    <p class="muted">
      {S.me?.name}, connecté·e au monde de {START_YEAR + Math.floor(dayNow() / DAYS_PER_YEAR)}.
    </p>
    <button type="button" class="btn ghost" onClick={logout}>
      Se déconnecter
    </button>
  </Sheet>
);

export function Panels({ view }: { view: View }) {
  const c = seenCity();
  if (!c) return null;
  switch (S.panel) {
    case 'city':
      return <Ville c={c} view={view} />;
    case 'needs':
      return <Needs key={c.id} c={c} view={view} />;
    case 'budget':
      return <Budget key={c.id} c={c} />;
    case 'laws':
      return <Lois c={c} />;
    case 'charter':
      return <Constitution key={c.id} c={c} close={close} />;
    case 'politics':
      return <Politique c={c} />;
    case 'defense':
      return <Defense key={c.id} c={c} view={view} />;
    case 'region':
      return <Region view={view} />;
    case 'citizens':
      return <Population key={c.id} c={c} list={(tabs) => <Habitants c={c} tabs={tabs} />} />;
    case 'shadow':
      return <Ombre c={c} view={view} />;
    case 'news':
      return <Journal view={view} />;
    case 'settings':
      return <Reglages view={view} />;
    case 'desk':
      return <Desk c={myCity() ?? c} view={view} />;
    case 'economy':
      return <Economy c={c} view={view} />;
    case 'me':
      return <Me />;
    case 'nature':
      return <Nature c={c} view={view} />;
    case 'rescue':
      return <Rescue c={c} view={view} />;
    case 'wheel':
      return <Wheel view={view} />;
    case 'transport':
      return <Transport c={c} view={view} />;
    case 'world':
      return <WorldPanel />;
    case 'crafts':
      return <Crafts view={view} />;
    case 'quests':
      return <Quests view={view} />;
    case 'lab':
      return <Lab c={c} />;
  }
  return null;
}
const NEED: Record<string, string> = {
    energy: 'Énergie',
    food: 'Faim',
    social: 'Lien social',
    fun: 'Loisirs',
    faith: 'Spirituel',
    health: 'Santé',
  },
  TRAIT: Record<string, string> = {
    amb: 'Ambition',
    soc: 'Sociabilité',
    hon: 'Honnêteté',
    agr: 'Agressivité',
    con: 'Rigueur',
    cha: 'Charisme',
  };
/** Options of one public building: way of working, daily budget, closure. Editable by its mayor or a god. */
function Tune({ b }: { b: NonNullable<typeof S.building> }) {
  if (!b.tunable) return null;
  const own = myCity()?.id === b.city || isGod(),
    modes = MODES[b.type];
  if (!own) return modes ? <p class="muted">Fonctionnement : {modes[b.mode]?.name.toLowerCase()}.</p> : null;
  return (
    <>
      {modes && (
        <Sec t="Fonctionnement">
          <div class="cards one">
            {modes.map((m, i) => (
              <button
                type="button"
                key={m.name}
                class={`card ${b.mode === i ? 'on' : ''}`}
                aria-pressed={b.mode === i}
                onClick={() => tune(b.id, { mode: i })}
              >
                <b>{m.name}</b>
                <small>{m.desc}</small>
              </button>
            ))}
          </div>
        </Sec>
      )}
      <Sec t={`Moyens (${eur(b.upkeep)} par jour)`}>
        <div class="chips">
          {FUNDS.map((f, i) => (
            <button
              type="button"
              key={f.name}
              class={b.fund === i ? 'on' : ''}
              aria-pressed={b.fund === i}
              onClick={() => tune(b.id, { fund: i as 0 | 1 | 2 })}
            >
              {f.name}
            </button>
          ))}
        </div>
        {b.type !== 'hall' && (
          <Switch
            label="Ouvert"
            desc="Fermé, il ne coûte presque rien, et ses employés cherchent ailleurs"
            on={!b.shut}
            set={(v) => tune(b.id, { shut: !v })}
          />
        )}
      </Sec>
    </>
  );
}
/** The housing estate a home belongs to. */
function Estate({ id }: { id: number }) {
  const b = S.buildings.get(id),
    n = b?.type === 'res' ? siblings(b, S.buildings.values()) : 0;
  if (!b || n < 3) return null;
  return (
    <p>
      {estateName(b)} : {n} logements du même modèle.
    </p>
  );
}
/** « 8 h 30 » */
const at = (h: number) => `${Math.floor(h) % 24} h${h % 1 ? ` ${Math.round((h % 1) * 60)}` : ''}`;
/** Are the doors open, until when, and otherwise when to come back. */
function Doors({ id }: { id: number }) {
  const b = S.buildings.get(id);
  if (!b?.on || b.st) return null;
  const tick = now(),
    day = Math.floor(tick / TICKS_PER_DAY),
    hour = (tick % TICKS_PER_DAY) / TICKS_PER_HOUR,
    h = hoursOf(b, restOf(day));
  if (h === undefined) return null;
  const wait = opensIn(b, hour, day),
    open = isOpen(b, hour, restOf(day)),
    then = Math.floor((hour + wait) / 24);
  return (
    <p class="tags">
      <span>
        {open
          ? `Ouvert jusqu’à ${at(h![1])}`
          : `Fermé, ouvre ${then > 1 ? `dans ${then} jours ` : then ? 'demain ' : ''}à ${at((hour + wait + 0.001) % 24)}`}
      </span>
    </p>
  );
}
/** Who runs the plant: the town hall, or a company that pays for the right. */
function Firm({ b }: { b: NonNullable<typeof S.building> }) {
  const f = b.firm;
  if (!f) return null;
  const own = myCity()?.id === b.city,
    turn = (on: boolean) => {
      cmd({ k: 'lease', id: b.id, on });
      openBuilding(b.id);
    };
  return (
    <Sec t={f.on ? 'Dirigé par une société' : 'Dirigé par la mairie'}>
      <p class="muted">
        {f.on
          ? `Elle paie les salaires, garde ce qu’elle vend et verse ${eur(f.due)} par jour à la ville. Trésorerie : ${eur(f.cash)}.`
          : 'La ville paie l’entretien et garde tout ce qui sort. Une société peut prendre la suite : elle paie tout de suite, puis une part de ses ventes.'}
      </p>
      {own && (
        <button type="button" class="btn ghost" onClick={() => turn(!f.on)}>
          {f.on ? `Racheter pour ${eur(f.price)}` : `Céder pour ${eur(f.price)}`}
        </button>
      )}
    </Sec>
  );
}
/** The sheet is not live: ask for it again once the server has applied the change. */
const tune = (id: number, o: { mode?: number; fund?: 0 | 1 | 2; shut?: boolean }) => {
  cmd({ k: 'tune', id, ...o });
  openBuilding(id);
};
/** The two things one wants to know first: what they do in life, and what they are doing now. */
function Now({ a }: { a: AgentDTO }) {
  const [, tick] = useState(0),
    at = S.buildings.get(a.work),
    { what, where } = doing(a);
  // They leave, walk and arrive between two pieces of news from the server.
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, []);
  return (
    <dl class="life-now">
      <dt>En ce moment</dt>
      <dd aria-live="polite">
        <b>{what}</b>
        {where && <span>{where}</span>}
      </dd>
      <dt>Métier</dt>
      <dd>
        <b>{a.job[0].toUpperCase() + a.job.slice(1)}</b>
        {at && (
          <button type="button" class="link" onClick={() => openBuilding(at.id)}>
            {BUILDINGS[at.type].name}
          </button>
        )}
        {a.shift && <span>{a.shift}</span>}
      </dd>
    </dl>
  );
}
export function Info({ view }: { view: View }) {
  const a = S.agent,
    b = S.building,
    P = ([id, n]: [number, string, ...unknown[]]) => (
      <button type="button" class="link" key={id} onClick={() => openAgent(id)}>
        {n}
      </button>
    );
  if (a) {
    const home = S.buildings.get(a.home),
      go = () => {
        S.follow = S.follow === a.id ? 0 : a.id;
        const at = S.buildings.get(a.at);
        if (S.follow && at && !S.trips.has(a.id)) view.look(at.x, at.y);
        if (S.follow) {
          S.follow = a.id;
          view.zoom = Math.min(view.zoom, 12);
        }
        notify();
      };
    return (
      <Sheet key={a.id} title={a.name} sub={`${a.age} ans, ${S.cities[a.city]?.name}`} onClose={closeInfo}>
        <div class="who">
          <Face id={a.id} sex={a.sex} age={a.age} mood={a.mood} feel={a.feel} name={a.name} size={96} />
          <blockquote>{a.thought}</blockquote>
        </div>
        <Now a={a} />
        {S.wild.stars
          .filter((s) => s.i === a.id)
          .map((s) => (
            <p class="feel" key={s.i}>
              <b>Célèbre</b>
              <span>{starLine(s)}</span>
            </p>
          ))}
        <p class="feel">
          <b class={`f-${a.feel}`}>{FEELINGS[a.feel]}</b>
          {a.feelWhy && <span>{a.feelWhy}</span>}
        </p>
        <p class="humour">
          <b>{humourDef(a.humour).name}</b> {humourDef(a.humour).desc}
        </p>
        <p class="tags">
          <span>{a.klass}</span>
          {a.temper.map((t) => (
            <span key={t}>{t}</span>
          ))}
          {a.crook && <span>{a.crook}</span>}
          {a.way && <span>{a.way}</span>}
          {a.addict > 20 && <span>dépendant</span>}
        </p>
        <div class="row">
          <button type="button" class="btn" aria-pressed={S.follow === a.id} onClick={go}>
            {S.follow === a.id ? 'Ne plus suivre' : 'Suivre'}
          </button>
          {(isGod() || a.city === (S.me?.city ?? -1) || a.city === S.me?.home) && S.me?.mode !== 'watch' && (
            <button
              type="button"
              class="btn ghost"
              title={a.age >= 18 ? 'Conduire sa voiture, ou marcher en ville' : 'Marcher en ville'}
              onClick={() => {
                const e = view.pilot.embody(a);
                if (e) toast(e, true);
              }}
            >
              Prendre sa place
            </button>
          )}
          {home && (
            <button
              type="button"
              class="btn ghost"
              onClick={() => {
                view.look(home.x, home.y, 12);
                openBuilding(home.id);
              }}
            >
              Son logement
            </button>
          )}
        </div>
        <Talk key={a.id} a={a} />
        <Gestures a={a} />
        <Sec t="Son histoire">
          <p>{a.origin}</p>
          {a.goal && <Bar label={`Son projet : ${a.goal}`} v={a.goalPct} />}
          <ul class="list">
            {a.story.map(([d, t], i) => (
              <li key={i}>
                <b>{t}</b>
                <small>{dateOf(d)}</small>
              </li>
            ))}
          </ul>
        </Sec>
        <Sec t="Pourquoi ce choix ?">
          {a.why.map(([k, v], i) => (
            <Bar key={k + i} label={ACTS[k]} v={v} max={Math.max(...a.why.map((x) => x[1]), 1)} note={String(v)} />
          ))}
          <p class="muted">
            Ses trois meilleures options au moment de décider : ses besoins, son caractère, l’avis du réseau de neurones
            de sa ville et ses habitudes.
          </p>
        </Sec>
        <Habits a={a} />
        <Sec t="État">
          <Bar label="Humeur" v={a.mood} />
          <Bar label="Confiance envers le maire" v={a.trust} />
          {Object.entries(a.needs)
            .filter(([k]) => k !== 'faith' || a.faith)
            .map(([k, v]) => (
              <Bar key={k} label={k === 'food' ? 'Satiété' : NEED[k]} v={v} />
            ))}
        </Sec>
        <Sec t="Vie">
          <dl class="facts">
            <div>
              <dt>Argent</dt>
              <dd>{eur(a.money)}</dd>
            </div>
            <div>
              <dt>Salaire</dt>
              <dd>{a.wage ? `${eur(a.wage)} par jour` : 'aucun'}</dd>
            </div>
            <div>
              <dt>Logement</dt>
              <dd>{a.owns ? 'propriétaire' : a.rent ? `${eur(a.rent)} de loyer par jour` : 'aucun loyer'}</dd>
            </div>
            <div>
              <dt>Études</dt>
              <dd>{EDU[a.edu]}</dd>
            </div>
            <div>
              <dt>Voiture</dt>
              <dd>{a.car ? 'oui' : 'non'}</dd>
            </div>
            <div>
              <dt>Passion</dt>
              <dd>{HOBBIES[a.hobby]}</dd>
            </div>
            <div>
              <dt>Courant</dt>
              <dd>{FAITHS[a.faith]}</dd>
            </div>
            {a.gang && (
              <div>
                <dt>Gang</dt>
                <dd>{a.gang}</dd>
              </div>
            )}
            {a.record > 0 && (
              <div>
                <dt>Casier</dt>
                <dd>{plural(a.record, 'affaire')}</dd>
              </div>
            )}
            {a.vote && (
              <div>
                <dt>Vote prévu</dt>
                <dd>{a.vote}</dd>
              </div>
            )}
            {a.ballot && (
              <div>
                <dt>Dernier vote</dt>
                <dd>{a.ballot}</dd>
              </div>
            )}
          </dl>
        </Sec>
        <Sec t="Proches">
          <p class="kin">
            {a.partner && <>En couple avec {P(a.partner)}. </>}
            {!!a.kids.length && <>Enfants : {a.kids.map((k) => P(k))}. </>}
            {!!a.parents.length && <>Parents : {a.parents.map((k) => P(k))}. </>}
          </p>
          <ul class="rank">
            {[...a.friends]
              .sort((x, y) => y[2] - x[2])
              .map((f) => (
                <li key={f[0]}>
                  {P(f)}
                  <b class={f[2] < 0 ? 'bad' : ''}>{f[2] < 0 ? 'rival' : f[2] > 45 ? 'ami proche' : 'connaissance'}</b>
                </li>
              ))}
          </ul>
        </Sec>
        <Sec t="Souvenirs">
          <ul class="list">
            {a.mem.map((m, i) => (
              <li key={i} class={m.v < 0 ? 'neg' : 'pos'}>
                <b>{m.t}</b>
                <small>{dateOf(m.d)}</small>
              </li>
            ))}
          </ul>
        </Sec>
        <Sec t="Caractère">
          {Object.entries(a.traits).map(([k, v]) => (
            <Bar key={k} label={TRAIT[k]} v={v} bad={k === 'agr'} />
          ))}
        </Sec>
        <Sec t="Idées">
          <p class="muted">
            Ce que cette personne pense aujourd’hui : ses rencontres, ses lectures et sa vie la font changer d’avis.
          </p>
          <Ideas v={a.op} />
        </Sec>
      </Sheet>
    );
  }
  if (b)
    return (
      <Sheet key={b.id} title={b.name} sub={S.cities[b.city]?.name} onClose={closeInfo}>
        <p class={`state ${b.on ? '' : 'off'}`}>{b.on ? 'En service' : b.why || 'Hors service'}</p>
        {b.output && <p>{b.output}</p>}
        <Office b={b} />
        <Worksite key={`w${b.id}`} b={b} />
        <Lend id={b.id} view={view} />
        <Garrison id={b.id} />
        <Launchpad id={b.id} view={view} />
        <Hangar id={b.id} />
        <Spoils b={b} />
        <Doors id={b.id} />
        <Reach id={b.id} />
        <Estate id={b.id} />
        {b.beside && (
          <p class="state off">
            Les habitants se plaignent : {b.beside.name} est trop près ({b.beside.how}).
          </p>
        )}
        {(b.grade || b.price > 0) && (
          <p class="tags">
            {b.grade && <span>{b.grade}</span>}
            {b.district && <span>{b.district}</span>}
            {b.rent > 0 && <span>Loyer : {eur(b.rent)} par jour</span>}
            {b.price > 0 && <span>Valeur : {eur(b.price)}</span>}
          </p>
        )}
        <Squat b={b} />
        <HomeNeeds b={b} />
        <Listing key={`l${b.id}`} b={b} />
        <Recruit b={b} />
        <Evolve b={b} />
        <Squad id={b.id} view={view} />
        <Tune b={b} />
        <Firm b={b} />
        <Bar label="Attractivité du quartier" v={b.value} />
        <Bar label="Pollution" v={b.pollution} bad />
        {b.owner && (
          <p>
            Tenu par <b>{b.owner}</b>, {eur(b.cash)} de trésorerie.
          </p>
        )}
        {b.cap > 0 && (
          <Sec t={`Habitants (${b.residents.length} sur ${b.cap})`}>
            <People l={b.residents} />
          </Sec>
        )}
        {b.jobs > 0 && (
          <Sec t={`Employés (${b.workers.length} sur ${b.jobs})`}>
            <People l={b.workers} />
          </Sec>
        )}
      </Sheet>
    );
  return null;
}
