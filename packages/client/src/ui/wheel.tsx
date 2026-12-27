/** Everything one can drive, walk or lead in person, in one place: machines, a resident and their car, soldiers and tanks. */
import { CELL_M, LEAD, UNITS, type UnitKind } from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { MACHINES, type Machine } from '../drive/specs.ts';
import { isGod, myCity, openAgent, S, setPanel, toast } from '../state.ts';
import { CHORES, waiting } from '../view/chores.ts';
import { NAMES } from '../view/pilot.ts';
import type { View } from '../view/view.ts';
import { plural, Sec, Sheet } from './bits.tsx';
import { USES } from './pilot.tsx';

const say = (e: string) => {
  if (e) toast(e, true);
};
const ICONS: Record<Machine, typeof I.Truck> = {
  shovel: I.Shovel,
  dozer: I.Mountain,
  wheeler: I.PackagePlus,
  loader: I.Forklift,
  truck: I.Truck,
  tractor: I.Tractor,
  roller: I.Cylinder,
  grader: I.Ruler,
  crane: I.Construction,
  paver: I.Layers,
  marker: I.PaintRoller,
  poler: I.UtilityPole,
};
/** Asks who this resident is, and takes their place once the answer is there. */
function live(view: View, id: number) {
  openAgent(id);
  let left = 40;
  const t = setInterval(() => {
    const a = S.agent;
    if (a?.id === id) {
      clearInterval(t);
      say(view.pilot.embody(a));
    } else if (--left < 0) {
      clearInterval(t);
      toast('Cette personne ne répond pas', true);
    }
  }, 80);
}
/** Somebody of this town who is out right now, by car or on foot. The closest to the centre of the picture. */
function somebody(view: View, town: number, mode: number): number {
  let best = 0,
    d = 1e9;
  for (const t of S.trips.values()) {
    if (t.m !== mode || t.c !== town || t.rest || t.i > 1e8) continue;
    const p = view.whereIs(t),
      q = Math.hypot(p.x - view.target.x, p.z - view.target.z);
    if (q < d) {
      d = q;
      best = t.i;
    }
  }
  return best;
}
/** Work that waits in the town, each with the machine made for it. */
function Waiting({ view, town }: { view: View; town: number }) {
  // Read once, when the sheet opens: the list does not jump under the finger.
  const [l] = useState(() => waiting(town, view.target.x, view.target.z));
  if (!l.length) return null;
  return (
    <Sec t="Travaux qui attendent">
      <p class="muted">
        De vrais travaux de votre ville : ce que vous faites ici, l’équipe municipale n’a plus à le faire.
      </p>
      <ul class="lines">
        {l.map((c) => {
          const q = CHORES[c.k],
            Ic = ICONS[q.machine];
          return (
            <li key={`${c.k}${c.id}`}>
              <Ic size={20} />
              <span>
                <b>{q.name}</b>
                <small>
                  {NAMES[q.machine]}
                  {c.what && `, ${c.what}`}, à{' '}
                  {Math.max(10, Math.round(Math.hypot(c.x - view.target.x, c.z - view.target.z) * CELL_M))} m
                </small>
              </span>
              <button type="button" class="link" onClick={() => say(view.pilot.dig(q.machine, c))}>
                Y aller
              </button>
            </li>
          );
        })}
      </ul>
    </Sec>
  );
}
export function Wheel({ view }: { view: View }) {
  const town = isGod() ? S.viewCity : (S.me?.city ?? -1) >= 0 ? S.me!.city : (S.me?.home ?? 0),
    driver = somebody(view, town, 1),
    walker = somebody(view, town, 0),
    army = new Map<UnitKind, number[]>();
  for (const u of S.units.values()) if (u.c === S.me?.city && LEAD[u.k]) army.set(u.k, [...(army.get(u.k) ?? []), u.i]);
  return (
    <Sheet title="Aux commandes" sub="Conduisez, creusez ou marchez vous-même" onClose={() => setPanel('')}>
      {(isGod() || myCity()) && <Waiting view={view} town={town} />}
      {(isGod() || myCity()) && (
        <Sec t="Au chantier">
          <p class="muted">
            Le chantier s’ouvre sur le terrain libre le plus proche de l’écran. La terre creusée ou poussée reste sur la
            carte.
          </p>
          <ul class="lines">
            {MACHINES.map((k) => {
              const Ic = ICONS[k];
              return (
                <li key={k}>
                  <Ic size={20} />
                  <span>
                    <b>{NAMES[k]}</b>
                    <small>{USES[k]}</small>
                  </span>
                  <button type="button" class="link" onClick={() => say(view.pilot.dig(k))}>
                    Monter
                  </button>
                </li>
              );
            })}
          </ul>
        </Sec>
      )}
      <Sec t="En ville">
        <ul class="lines">
          <li class={driver ? '' : 'off'}>
            <I.CarFront size={20} />
            <span>
              <b>Au volant</b>
              <small>{driver ? 'La voiture qui roule le plus près' : 'Personne ne roule en ce moment'}</small>
            </span>
            <button type="button" class="link" disabled={!driver} onClick={() => live(view, driver)}>
              Conduire
            </button>
          </li>
          <li class={walker ? '' : 'off'}>
            <I.Footprints size={20} />
            <span>
              <b>Dans la peau d’un passant</b>
              <small>{walker ? 'La personne la plus proche' : 'Personne ne marche en ce moment'}</small>
            </span>
            <button type="button" class="link" disabled={!walker} onClick={() => live(view, walker)}>
              Prendre sa place
            </button>
          </li>
        </ul>
        <p class="muted">Vous pouvez aussi toucher n’importe quel habitant, puis « Prendre sa place ».</p>
      </Sec>
      <Sec t="À l’armée">
        {army.size ? (
          <ul class="lines">
            {[...army].map(([k, l]) => (
              <li key={k}>
                <I.Shield size={20} />
                <span>
                  <b>{UNITS[k].name}</b>
                  <small>{plural(l.length, 'unité')}</small>
                </span>
                <button type="button" class="link" onClick={() => say(view.pilot.lead(l[0]))}>
                  Diriger
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p class="muted">Recrutez des unités dans Défense : soldats, chars et avions se dirigent ensuite d’ici.</p>
        )}
      </Sec>
    </Sheet>
  );
}
