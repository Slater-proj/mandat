/** Building sites and those who run them: the sheet of a site, and the firms of a town with the rule of its tenders. */
import {
  type BidDTO,
  BUILDINGS,
  type BuilderDTO,
  type BuildingDTO,
  type BuildingInfoDTO,
  bodyOfTruck,
  type CityDTO,
  firmOfTruck,
  HAUL_HUES,
  JOBS,
  MATERIAL_NAMES,
  MATERIALS,
  type Material,
  PHASES,
  RESOURCES,
  SKILLS,
  TENDER_KEYS,
  TENDERS,
  type WorksiteDTO,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { closeInfo, cmd, isGod, now, openBuilding, S, setPanel, toast } from '../state.ts';
import { CHORES, choreOf } from '../view/chores.ts';
import { inWorks, progress } from '../view/rise.ts';
import type { View } from '../view/view.ts';
import { eur, nf, plural, Sec, Sheet } from './bits.tsx';
import { BODIES } from './haulers.tsx';

const mine = (city: number) => city === (S.me?.city ?? -1) && S.me?.mode !== 'watch';
/** Ticks in words: hours, then days. */
const time = (ticks: number) => {
  const h = Math.max(1, Math.round(ticks / 6));
  return h < 30 ? `${h} h` : plural(Math.round(h / 24), 'jour');
};
/** Why nobody works, and what can be done about it. Nothing to say at night: everybody sleeps. */
function reason(s: WorksiteDTO): [string, string] | null {
  if (s.wait === 'mat') {
    const m = s.miss ? MATERIAL_NAMES[s.miss] : null,
      what = m ? m.name.toLowerCase() : 'des matériaux',
      coming = s.due.find((d) => d.k === s.miss);
    return [
      `Chantier arrêté, ${m?.wait ?? 'en attente'}`,
      s.sealed
        ? `Rien n’arrive de l’extérieur : pas de route vers le monde, ou un blocus. ${s.ours ? 'Une livraison d’urgence passe quand même.' : 'Les artisans finiront par se débrouiller, lentement.'}`
        : coming
          ? coming.at
            ? `La commande part de : ${coming.from.toLowerCase()}, dans ${time(coming.at - now())}.`
            : 'Le camion est en route.'
          : `Il manque ${what}. ${m ? `Avec ${m.from} en ville, l’attente serait plus courte.` : ''}`,
    ];
  }
  if (s.wait === 'crew')
    return [
      'Chantier arrêté, sans équipe',
      'L’entreprise n’a plus personne : des artisans de la région prennent le relais demain.',
    ];
  if (s.wait === 'sky')
    return ['Arrêté par le temps', 'Les grues ne tournent pas sous l’orage. Le travail reprend avec l’éclaircie.'];
  if (s.wait === 'hurt')
    return ['Arrêté après un accident', 'L’inspection du travail est sur place. Le chantier rouvre dans la journée.'];
  return null;
}
function Bids({ id, s }: { id: number; s: WorksiteDTO }) {
  const [open, setOpen] = useState(false),
    l = s.offers.filter((o: BidDTO) => o.firm !== s.firm);
  if (!l.length) return null;
  if (!open)
    return (
      <button type="button" class="link" onClick={() => setOpen(true)}>
        Changer d’entreprise
      </button>
    );
  return (
    <ul class="bids">
      {l.map((o) => (
        <li key={o.firm}>
          <span>
            <b>{o.name}</b>
            <small>
              réputation {o.rep}, {o.pace >= 1.05 ? 'rapide' : o.pace < 0.95 ? 'lente' : 'dans les temps'}
            </small>
          </span>
          <button type="button" class="btn ghost" onClick={() => cmd({ k: 'site', id, do: 'firm', firm: o.firm })}>
            Lui confier ({eur(s.change)})
          </button>
        </li>
      ))}
    </ul>
  );
}
/** In the sheet of a building: where its works have got to, what they wait for, who does them. */
export function Worksite({ b }: { b: BuildingInfoDTO }) {
  const s = b.site;
  if (!s) return null;
  const seen = S.buildings.get(b.id),
    u = seen?.site ? progress(seen, now()) : s.p,
    why = reason(s),
    total = (k: Material) => s.need.reduce((t, p) => t + (p[k] ?? 0), 0),
    list = MATERIALS.filter((k) => total(k) > 0),
    firm = S.builders.find((f) => f.id === s.firm),
    give = s.ours && mine(b.city);
  return (
    <Sec t={JOBS[s.k].name} right={<small class="muted">{Math.round(u * 100)} %</small>}>
      <ol class="phases">
        {PHASES.map((p, i) =>
          i < JOBS[s.k].from ? null : (
            <li key={p.name} class={i < s.phase ? 'done' : i === s.phase ? 'now' : ''} title={p.name}>
              <i />
              {i === s.phase && <span>{p.name}</span>}
            </li>
          ),
        )}
      </ol>
      {why ? (
        <p class="halt">
          <I.TriangleAlert size={18} />
          <span>
            <b>{why[0]}.</b> {why[1]}
          </span>
        </p>
      ) : (
        <p class="muted">
          {s.wait === 'night'
            ? `L’équipe reprend à 6 h. Fin prévue dans ${time(s.end - now())}`
            : `Fin prévue dans ${time(s.end - now())}`}
          {s.late > 5 && `, avec ${time(s.late * 6)} de retard`}.
        </p>
      )}
      {list.length > 0 && (
        <ul class="loads">
          {list.map((k) => {
            const got = Math.min(total(k), s.got[k] ?? 0),
              road = s.due.some((d) => d.k === k && !d.at);
            return (
              <li key={k}>
                <span>
                  {MATERIAL_NAMES[k].name}
                  {road && <I.Truck size={14} aria-label="En route" />}
                </span>
                <span class="bar-b">
                  <i class={s.miss === k ? 'low' : 'ok'} style={{ width: `${(100 * got) / total(k)}%` }} />
                </span>
                <b>
                  {nf(got)} / {nf(total(k))} t
                </b>
              </li>
            );
          })}
        </ul>
      )}
      <p class="crewline">
        <i style={{ background: firm ? HAUL_HUES[firm.hue] : '#e8b23a' }} />
        {firm ? (
          <button type="button" class="link" onClick={() => openBuilding(firm.base)}>
            {firm.name}
          </button>
        ) : (
          s.firmName
        )}
        <span class="muted">
          {plural(s.crew, 'ouvrier')}
          {s.night ? ', jour et nuit' : ''}
        </span>
      </p>
      {give && (
        <div class="site-acts">
          {s.wait === 'mat' && s.rush > 0 && (
            <button type="button" class="btn" onClick={() => cmd({ k: 'site', id: b.id, do: 'rush' })}>
              Livrer en urgence ({eur(s.rush)})
            </button>
          )}
          {s.shift > 0 && (
            <button type="button" class="btn ghost" onClick={() => cmd({ k: 'site', id: b.id, do: 'night' })}>
              Équipe de nuit ({eur(s.shift)})
            </button>
          )}
          <Bids id={b.id} s={s} />
        </div>
      )}
    </Sec>
  );
}
/** A machine of the town could move this along: the pit to dig, pallets to lift, or walls nobody wants any more. */
export function Lend({ id, view }: { id: number; view: View }) {
  const b = S.buildings.get(id),
    c = b && (isGod() || mine(b.city)) ? choreOf(b, b.city) : null;
  if (!c) return null;
  const q = CHORES[c.k];
  return (
    <button
      type="button"
      class="btn ghost"
      onClick={() => {
        const e = view.pilot.dig(q.machine, c);
        if (e) toast(e, true);
      }}
    >
      <I.Construction size={18} />
      {q.name} aux commandes
    </button>
  );
}
function FirmLine({ f, view }: { f: BuilderDTO; view: View }) {
  const b = S.buildings.get(f.base);
  return (
    <div class="route" style={{ '--hue': HAUL_HUES[f.hue] }}>
      <h4>
        <I.HardHat size={18} />
        {f.name}
        <small>réputation {f.rep}</small>
      </h4>
      <p class="muted">
        {SKILLS[f.skill].short}, {plural(f.staff, 'employé')}. {plural(f.jobs, 'chantier')} en cours,{' '}
        {plural(f.done, 'livré')}
        {f.late > 0 && `, dont ${f.late} en retard`}
        {f.hurt > 0 && `, ${plural(f.hurt, 'accident')}`}. {f.note}.
      </p>
      {b && (
        <div class="row">
          <button
            type="button"
            class="link"
            onClick={() => {
              view.look(b.x + 0.5, b.y + 0.5, 12);
              openBuilding(b.id);
            }}
          >
            Voir l’entreprise
          </button>
        </div>
      )}
    </div>
  );
}
/** Sites that stand still for a reason somebody can do something about come first. */
const rank = (b: BuildingDTO) => {
  const s = b.site;
  return s && (s.wait === 'mat' || s.wait === 'crew' || s.wait === 'hurt') ? 0 : 1;
};
const ours = (b: BuildingDTO) => BUILDINGS[b.type].cat !== 'zone' || !!b.l;
/** Works of a town: its own sites, how its builders are chosen, and the firms that live there. */
export function Builders({ c, view }: { c: CityDTO; view: View }) {
  const all = [...S.buildings.values()].filter((b) => b.city === c.id && b.site && inWorks(b)),
    l = all.filter(ours).sort((a, b) => rank(a) - rank(b)),
    homes = all.length - l.length,
    firms = S.builders.filter((f) => f.city === c.id),
    yours = mine(c.id),
    rule = c.mine?.tender ?? 'sure';
  return (
    <>
      <Sec t="Chantiers en cours">
        {!l.length && <p class="muted">Aucun chantier de la ville.</p>}
        {l.slice(0, 8).map((b) => {
          const s = b.site!,
            still = !rank(b);
          return (
            <button
              key={b.id}
              type="button"
              class="siteline"
              onClick={() => {
                view.look(b.x + b.n / 2, b.y + b.n / 2, 12);
                openBuilding(b.id);
              }}
            >
              <span>
                {BUILDINGS[b.type].name}
                <small class={still ? 'bad' : ''}>
                  {still
                    ? s.wait === 'mat' && s.miss
                      ? MATERIAL_NAMES[s.miss].wait
                      : s.wait === 'crew'
                        ? 'sans équipe'
                        : 'arrêté après un accident'
                    : PHASES[s.phase].name}
                </small>
              </span>
              <b>{Math.round(progress(b, now()) * 100)} %</b>
            </button>
          );
        })}
        {homes > 0 && <p class="muted">Et {plural(homes, 'chantier privé', 'chantiers privés')} dans la ville.</p>}
      </Sec>
      <Sec t="Marchés publics">
        <div class="chips">
          {TENDER_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              class={rule === k ? 'on' : ''}
              disabled={!yours}
              onClick={() => cmd({ k: 'tender', rule: k })}
            >
              {TENDERS[k].name}
            </button>
          ))}
        </div>
        <p class="muted">{TENDERS[rule].desc}</p>
        {firms.map((f) => (
          <FirmLine key={f.id} f={f} view={view} />
        ))}
        {!firms.length && (
          <p class="muted">
            Aucune entreprise ici : des artisans de la région viennent. Avec quelques ateliers, quelqu’un finira par se
            lancer.
          </p>
        )}
      </Sec>
    </>
  );
}
/** The mixer, the tipper or the van somebody clicked on. */
export function TruckSheet({ i }: { i: number }) {
  const f = S.builders.find((q) => q.id === firmOfTruck(i)),
    t = S.trips.get(i),
    moving = t && !t.rest && t.age >= 0,
    b = t?.t ? S.buildings.get(t.t) : undefined,
    body = bodyOfTruck(i);
  return (
    <Sheet title={BODIES[body]} sub={f?.name ?? 'Artisans de la région'} onClose={closeInfo}>
      <p>
        {!moving
          ? 'À l’arrêt.'
          : t.k
            ? `Transporte : ${t.t && b?.site ? RESOURCES[t.k].name.toLowerCase() : 'des gravats'}, vers ${b ? BUILDINGS[b.type].name.toLowerCase() : 'l’extérieur'}.`
            : body === 'van'
              ? `Emmène l’équipe vers ${b ? BUILDINGS[b.type].name.toLowerCase() : 'la région'}.`
              : `Roule à vide vers ${b ? BUILDINGS[b.type].name.toLowerCase() : 'l’extérieur'}.`}
      </p>
      {f && (
        <div class="row">
          <button type="button" class="btn ghost" onClick={() => openBuilding(f.base)}>
            L’entreprise
          </button>
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              closeInfo();
              setPanel('desk');
            }}
          >
            Les chantiers
          </button>
        </div>
      )}
    </Sheet>
  );
}
