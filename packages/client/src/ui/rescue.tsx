/** Emergencies: open calls, who can go, and who decides. Also the pins over the map and the part of a station's sheet. */
import {
  type BuildingDTO,
  type CallDTO,
  callDef,
  comers,
  cx,
  cy,
  DUTIES,
  type Duty,
  HOUSES,
  SERVICE_NAMES,
  SERVICES,
  type Service,
  TICKS_PER_HOUR,
  UNITS_OF,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { cmd, isGod, myCity, openAgent, S, setPanel } from '../state.ts';
import type { View } from '../view/view.ts';
import { plural, Sec, Sheet } from './bits.tsx';

const VEHICLE: Record<Service, string> = { fire: 'truck', police: 'patrol', health: 'ambulance', works: 'van' };
const ICON = {
  fire: I.Flame,
  crash: I.CarFront,
  assault: I.UserX,
  burglary: I.DoorOpen,
  heist: I.Banknote,
  brawl: I.Users,
  shooting: I.Siren,
  malaise: I.HeartPulse,
  work: I.HardHat,
  trapped: I.LifeBuoy,
  noise: I.Volume2,
  jam: I.TrafficCone,
  cellar: I.Droplets,
  slope: I.MountainSnow,
  drown: I.Waves,
  march: I.Megaphone,
  squat: I.DoorClosed,
  burst: I.Droplet,
  gasleak: I.Wind,
  outage: I.ZapOff,
} as const;
const BADGE: Record<Service, typeof I.Flame> = { fire: I.Flame, police: I.Shield, health: I.Cross, works: I.Wrench };

const crewOn = (q: CallDTO, s: Service) => S.wild.crews.find((k) => k.o === q.i && k.k === VEHICLE[s] && !k.r);
const outOf = (b: { id: number }) => S.wild.crews.filter((k) => k.h === b.id);
const housesOf = (city: number, s: Service) =>
  [...S.buildings.values()].filter((b) => b.city === city && HOUSES[s].includes(b.type));
const free = (b: BuildingDTO) => (b.on ? Math.max(0, (UNITS_OF[b.type] ?? 0) - outOf(b).length) : 0);
/** Calls of a town, the most pressing first. */
export const callsOf = (city: number) => S.wild.calls.filter((q) => q.c === city).sort((a, b) => a.u - b.u);
/** Calls that wait for a decision of the mayor. */
export const pendingCalls = () => {
  const c = myCity();
  if (!c) return 0;
  return callsOf(c.id).filter((q) => callDef(q.k).need.some((s) => c.duty[s] && !q.d.includes(s) && !crewOn(q, s)))
    .length;
};
const left = (q: CallDTO) => Math.max(0, (q.u - S.tick) / TICKS_PER_HOUR);
const urgency = (q: CallDTO) => (q.k === 'fire' ? 1 : Math.max(0, Math.min(1, left(q) / callDef(q.k).hours)));

function CallRow({ q, view, from }: { q: CallDTO; view?: View; from?: BuildingDTO }) {
  const d = callDef(q.k),
    Icon = ICON[q.k],
    ours = isGod() || myCity()?.id === q.c;
  return (
    <li class={`call ${urgency(q) < 0.4 ? 'late' : ''}`}>
      <div class="call-t">
        <Icon size={18} aria-hidden="true" />
        <b>{d.name}</b>
        <small>{q.k === 'fire' ? 'le feu progresse' : `encore ${Math.max(1, Math.round(left(q)))} h`}</small>
        {view && (
          <button type="button" class="link" onClick={() => view.look(cx(q.at), cy(q.at), 9)}>
            Voir
          </button>
        )}
        {q.f !== undefined && <small class="tag ok">Renfort de {S.cities[q.f]?.name}</small>}
        {q.who > 0 && (
          <button type="button" class="link" onClick={() => openAgent(q.who)}>
            Victime
          </button>
        )}
      </div>
      {q.k !== 'fire' && (
        <div class="bar-b">
          <i
            style={{ width: `${urgency(q) * 100}%` }}
            class={urgency(q) < 0.34 ? 'low' : urgency(q) < 0.6 ? 'mid' : 'ok'}
          />
        </div>
      )}
      <div class="row">
        {comers(q.k)
          .filter((s) => !from || HOUSES[s].includes(from.type))
          .map((s) => {
            const k = crewOn(q, s),
              B = BADGE[s],
              able = from ? free(from) : housesOf(q.c, s).reduce((n, b) => n + free(b), 0);
            if (q.d.includes(s) || k)
              return (
                <span key={s} class={`tag ${q.d.includes(s) ? 'ok' : ''}`}>
                  <B size={14} aria-hidden="true" />
                  {SERVICE_NAMES[s].unit} : {q.d.includes(s) ? 'terminé' : k!.b ? 'sur place' : 'en route'}
                </span>
              );
            return (
              <button
                type="button"
                key={s}
                class="btn small"
                disabled={!ours || !able}
                title={able ? undefined : 'Aucune équipe disponible'}
                onClick={() => cmd({ k: 'dispatch', call: q.i, s, from: from?.id ?? 0 })}
              >
                <B size={14} aria-hidden="true" />
                {able ? `Envoyer : ${SERVICE_NAMES[s].unit.toLowerCase()}` : `${SERVICE_NAMES[s].name} : personne`}
              </button>
            );
          })}
      </div>
    </li>
  );
}
export function Rescue({ c, view }: { c: NonNullable<ReturnType<typeof myCity>>; view: View }) {
  const l = callsOf(c.id),
    mine = isGod() || myCity()?.id === c.id,
    n = c.sos.done + c.sos.lost;
  return (
    <Sheet title="Secours" sub={c.name} onClose={() => setPanel('')}>
      <Sec t="Appels en cours" right={<b>{l.length || 'aucun'}</b>}>
        {l.length ? (
          <ul class="calls">
            {l.map((q) => (
              <CallRow key={q.i} q={q} view={view} />
            ))}
          </ul>
        ) : (
          <p class="muted">Tout est calme. Accidents, feux, agressions ou malaises apparaîtront ici et sur la carte.</p>
        )}
      </Sec>
      <Sec t="Qui décide des départs ?">
        {SERVICES.map((s) => {
          const h = housesOf(c.id, s),
            all = h.reduce((t, b) => t + (b.on ? (UNITS_OF[b.type] ?? 0) : 0), 0),
            B = BADGE[s];
          return (
            <div key={s} class="duty">
              <p>
                <B size={16} aria-hidden="true" /> <b>{SERVICE_NAMES[s].name}</b>{' '}
                <small>
                  {all
                    ? `${plural(
                        h.reduce((t, b) => t + free(b), 0),
                        'équipe prête',
                        'équipes prêtes',
                      )} sur ${all}`
                    : 'aucune équipe en ville'}
                </small>
              </p>
              <div class="chips">
                {DUTIES.map((d, v) => (
                  <button
                    type="button"
                    key={d.name}
                    class={c.duty[s] === v ? 'on' : ''}
                    aria-pressed={c.duty[s] === v}
                    disabled={!mine}
                    title={d.desc}
                    onClick={() => cmd({ k: 'duty', s, v: v as Duty })}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <p class="muted">
          « Vous d’abord » vous laisse deux heures pour choisir l’équipe. Une intervention que vous lancez vous-même
          compte davantage aux yeux des habitants.
        </p>
      </Sec>
      <Sec t="Bilan">
        <p>
          {n
            ? `${plural(c.sos.done, 'intervention')} à temps, ${plural(c.sos.lost, 'appel manqué', 'appels manqués')}. Il faut en moyenne ${Math.max(1, Math.round(c.sos.wait))} h pour tout régler.`
            : 'Aucune intervention pour l’instant.'}
        </p>
      </Sec>
    </Sheet>
  );
}
/** On the sheet of a fire station, a police station or a hospital. */
export function Squad({ id, view }: { id: number; view: View }) {
  const b = S.buildings.get(id),
    s = b && SERVICES.find((q) => HOUSES[q].includes(b.type));
  if (!b || !s) return null;
  const out = outOf(b),
    l = callsOf(b.city).filter((q) => comers(q.k).includes(s) && !q.d.includes(s));
  return (
    <Sec t="Équipes" right={<b>{plural(free(b), 'prête')}</b>}>
      {out.map((k) => {
        const q = S.wild.calls.find((o) => o.i === k.o);
        return (
          <p key={k.i} class="muted">
            {SERVICE_NAMES[s].unit} : {k.r ? 'rentre' : k.b ? 'sur place' : 'en route'}
            {q ? `, ${callDef(q.k).name.toLowerCase()}` : ''}{' '}
            <button type="button" class="link" onClick={() => view.look(k.x, k.y, 9)}>
              Suivre
            </button>
            {k.w.map((who, i) => (
              <button type="button" class="link" key={who} onClick={() => openAgent(who)}>
                {i ? 'Équipier·ère' : 'Au volant'}
              </button>
            ))}
          </p>
        );
      })}
      {l.length ? (
        <ul class="calls">
          {l.map((q) => (
            <CallRow key={q.i} q={q} view={view} from={b} />
          ))}
        </ul>
      ) : (
        !out.length && <p class="muted">Aucun appel : chacun est à son poste.</p>
      )}
      <button type="button" class="link" onClick={() => setPanel('rescue')}>
        Tous les appels de la ville
      </button>
    </Sec>
  );
}
/** A pin over each call, moved every frame by the 3D view. Those that wait for the mayor pulse. */
export function Pins({ view }: { view: View }) {
  const me = myCity();
  return (
    <div class="labels pins">
      {S.wild.calls.map((q) => {
        const Icon = ICON[q.k],
          waits = me?.id === q.c && callDef(q.k).need.some((s) => me.duty[s] && !q.d.includes(s) && !crewOn(q, s));
        return (
          <button
            type="button"
            key={q.i}
            class={`${urgency(q) < 0.4 ? 'late' : ''} ${waits ? 'waits' : ''}`}
            aria-label={callDef(q.k).name}
            title={callDef(q.k).name}
            ref={(e) => {
              if (e) view.pins.set(q.i, e);
              else view.pins.delete(q.i);
            }}
            onClick={() => {
              S.viewCity = q.c;
              setPanel('rescue');
              view.look(cx(q.at), cy(q.at), Math.min(view.zoom, 11));
            }}
          >
            <Icon size={16} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
