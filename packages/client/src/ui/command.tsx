/** Command of the army on the map: chosen units, orders, production lines. The server decides what is possible. */
import {
  BASES,
  type Base,
  type BType,
  BUILDINGS,
  type CityDTO,
  craftLevel,
  LEAD,
  MAX_GROUP,
  ORDERS,
  type Order,
  POSTURE_KEYS,
  POSTURES,
  QUEUE,
  STANCES,
  type Stance,
  TECHS,
  UNIT_KINDS,
  UNIT_NEEDS,
  UNITS,
  type UnitKind,
  VETERANCY,
} from '@mandat/shared';
import * as I from 'lucide-preact';
import { cmd, myCity, notify, S, select, setCommand, setTool, toast } from '../state.ts';
import { onFoot } from '../view/garrison.ts';
import type { View } from '../view/view.ts';
import { eur, plural } from './bits.tsx';
import { insideNote } from './garrison.tsx';

export const UNIT_ICON: Record<UnitKind, typeof I.Swords> = {
  inf: I.Users,
  rocket: I.Rocket,
  eng: I.Wrench,
  tank: I.Shield,
  heavy: I.ShieldHalf,
  art: I.Target,
  aa: I.Crosshair,
  heli: I.Helicopter,
  air: I.Plane,
  ship: I.Ship,
  sub: I.Anchor,
};
const VERBS: [Order, typeof I.Swords, string][] = [
  ['move', I.Move, ''],
  ['attack', I.Swords, 'X'],
  ['enter', I.DoorOpen, 'G'],
  ['leave', I.LogOut, 'L'],
  ['hold', I.ShieldCheck, 'H'],
  ['patrol', I.Repeat, 'P'],
  ['free', I.Flag, 'E'],
];
const own = () => [...S.units.values()].filter((u) => u.c === S.me?.city);

/** What each base is building, with its price list. One line per base, as in the classics of the genre. */
/** Everything a town can train, base by base. `only`: the kind of base opened on the map. */
export function Lines({ c, small = false, only }: { c: CityDTO; small?: boolean; only?: string }) {
  const m = c.mine;
  if (!m) return null;
  return (
    <div class={`forming ${small ? 'small' : ''}`}>
      {BASES.map((b: Base) => {
        const [n, max] = m.slots[b] ?? [0, 0],
          line = m.queue.filter((q) => UNITS[q.k].base === b),
          name = BUILDINGS[b as BType].name;
        if ((!max && small) || (only && b !== only)) return null;
        return (
          <section key={b}>
            <h4>
              {name}
              <small>{max ? `${n + line.length} sur ${max} places` : 'à construire (onglet Armée)'}</small>
            </h4>
            {max > 0 && (
              <div class="units">
                {UNIT_KINDS.filter((k) => UNITS[k].base === b).map((k) => {
                  const u = UNITS[k],
                    Ic = UNIT_ICON[k],
                    wait = line.filter((q) => q.k === k),
                    front = line[0]?.k === k ? line[0] : undefined,
                    need = S.options.progress ? (UNIT_NEEDS[k] ?? 0) : 0,
                    tech =
                      craftLevel(c.crafts.arms.xp) < need
                        ? `Armes ${need}`
                        : u.tech && !c.tech.done.includes(u.tech)
                          ? `Recherche : ${TECHS[u.tech].name}`
                          : '',
                    full = n + line.length >= max || line.length >= QUEUE;
                  return (
                    <div class="unit" key={k}>
                      <button
                        type="button"
                        disabled={!!tech || full || c.money < u.cost}
                        title={`${u.name} : ${u.desc} ${u.upkeep} € par jour, ${u.hours} h de formation.`}
                        aria-label={`Former : ${u.name}`}
                        onClick={() => cmd({ k: 'recruit', unit: k })}
                      >
                        {tech ? <I.Lock size={20} /> : <Ic size={20} />}
                        <b>{u.name}</b>
                        <small>{tech ? tech : small ? eur(u.cost) : `${u.role}, ${eur(u.cost)}`}</small>
                        {front && <i style={{ width: `${front.done}%` }} />}
                        {c.army[k] > 0 && <em>{c.army[k]}</em>}
                      </button>
                      {wait.length > 0 && (
                        <button
                          type="button"
                          class="less"
                          aria-label={`Annuler une commande : ${u.name}`}
                          title="Annuler et se faire rembourser"
                          onClick={() => cmd({ k: 'unqueue', id: wait[wait.length - 1].id })}
                        >
                          {wait.length} en cours <I.X size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
const touch = matchMedia('(pointer: coarse)').matches;
/** Bar at the bottom of the screen while the mayor commands. */
export function Command({ view }: { view: View }) {
  const c = myCity();
  if (!S.command || !c?.mine) return null;
  const all = own(),
    sel = all.filter((u) => S.sel.has(u.i)),
    kinds = UNIT_KINDS.map((k) => [k, sel.filter((u) => u.k === k)] as const).filter((x) => x[1].length),
    ids = sel.map((u) => u.i),
    vet = sel.filter((u) => u.r > 0).length,
    health = sel.length ? Math.round(sel.reduce((a, u) => a + u.h, 0) / sel.length) : 0,
    say = (v: Order) => {
      if (v === 'hold' || v === 'free' || v === 'leave') cmd({ k: 'order', ids, v });
      else {
        S.verb = S.verb === v ? '' : v;
        notify();
      }
    };
  return (
    <section class="build command" aria-label="Commandement">
      <div class="tools">
        <div class="head">
          <p>
            {S.verb ? (
              <>
                <b>{ORDERS[S.verb][0]} :</b>{' '}
                {S.verb === 'enter'
                  ? 'désignez une maison ou un bâtiment à tenir.'
                  : 'désignez l’endroit ou la cible sur la carte.'}
              </>
            ) : sel.length ? (
              <>
                <b>{plural(sel.length, 'unité')}</b>, en état à {health} %{vet ? `, dont ${vet} d’expérience` : ''}.{' '}
                {insideNote(ids)}
                {touch
                  ? 'Touchez la carte pour les envoyer, un bâtiment pour l’occuper.'
                  : 'Clic droit pour les envoyer, sur un bâtiment pour l’occuper.'}
              </>
            ) : all.length ? (
              touch ? (
                'Touchez une unité, ou entourez-en plusieurs avec Cadre.'
              ) : (
                'Tracez un cadre autour des unités, ou double-cliquez pour prendre toutes celles du même type.'
              )
            ) : (
              'Aucune unité. Formez-en ci-dessous.'
            )}
          </p>
          <span class="chips">
            {touch && (
              <button
                type="button"
                class={S.lasso ? 'on' : ''}
                aria-pressed={S.lasso}
                onClick={() => {
                  S.lasso = !S.lasso;
                  notify();
                }}
              >
                Cadre
              </button>
            )}
            <button
              type="button"
              disabled={!all.length}
              onClick={() => select(all.slice(0, MAX_GROUP).map((u) => u.i))}
            >
              Tout prendre
            </button>
            <button type="button" onClick={() => setCommand(false)}>
              Quitter
            </button>
          </span>
        </div>
        {sel.length === 1 && LEAD[sel[0].k] && (
          <button
            type="button"
            class="btn wide"
            title="Voir par ses yeux, marcher, piloter et tirer vous-même"
            onClick={() => {
              const e = view.pilot.lead(sel[0].i);
              if (e) toast(e, true);
            }}
          >
            <I.Gamepad2 size={18} /> Prendre les commandes
          </button>
        )}
        {sel.length > 0 && (
          <div class="orders">
            {kinds.map(([k, l]) => {
              const Ic = UNIT_ICON[k];
              return (
                <button
                  type="button"
                  key={k}
                  class="squad"
                  title={`${UNITS[k].name} : ${VETERANCY[Math.max(...l.map((u) => u.r))].name.toLowerCase()} au mieux. Ne garder que ce type.`}
                  onClick={() => {
                    select(l.map((u) => u.i));
                    view.look(l[0].x, l[0].y);
                  }}
                >
                  <Ic size={18} />
                  <b>{l.length}</b>
                  <span>{UNITS[k].name}</span>
                </button>
              );
            })}
            <span class="gap" />
            {VERBS.filter(([v]) =>
              v === 'enter' ? sel.some(onFoot) : v === 'leave' ? sel.some((u) => u.b) : true,
            ).map(([v, Ic, key]) => (
              <button
                type="button"
                key={v}
                class={S.verb === v ? 'on' : ''}
                aria-pressed={S.verb === v}
                title={`${ORDERS[v][1]}${key ? ` (touche ${key})` : ''}`}
                onClick={() => say(v)}
              >
                <Ic size={18} />
                <span>{ORDERS[v][0]}</span>
              </button>
            ))}
          </div>
        )}
        {!sel.length && <Lines c={c} small />}
      </div>
    </section>
  );
}
/** Plan for everyone who has no personal order. */
export function Plan({ c, war }: { c: CityDTO; war: boolean }) {
  const m = c.mine!;
  return (
    <>
      <button type="button" class="btn wide" onClick={() => setCommand(true)}>
        <I.Crosshair size={18} /> Commander sur la carte
      </button>
      <div class="cards one">
        {(Object.entries(STANCES) as [Stance, string][]).map(([k, l]) => (
          <button
            type="button"
            key={k}
            class={`card ${m.stance === k ? 'on' : ''}`}
            aria-pressed={m.stance === k}
            onClick={() => (k === 'rally' && !m.rally ? setTool({ k: 'rally' }) : cmd({ k: 'stance', v: k }))}
          >
            <b>{l}</b>
          </button>
        ))}
      </div>
      <p class="muted">
        Le plan général vaut pour les unités sans ordre personnel.
        {war && m.stance === 'attack' && ` L’état-major a choisi : ${POSTURES[m.posture].toLowerCase()}.`}
      </p>
      {war && m.odds.length > 0 && (
        <details class="why" open>
          <summary>Ce que l’état-major a imaginé</summary>
          <p class="muted">
            Avant de décider, il joue plusieurs jours de bataille sur sa table, une fois par plan. 100 : victoire
            certaine, 0 : désastre. À une ou deux unités près, il garde son plan.
          </p>
          <ul>
            {POSTURE_KEYS.map((k, i) => (
              <li key={k} class={k === m.posture ? 'on' : ''}>
                <span>{POSTURES[k]}</span>
                <b>{m.odds[i]}</b>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div class="row">
        <button type="button" class="btn ghost" onClick={() => setTool({ k: 'rally' })}>
          Placer le ralliement
        </button>
        {war && (
          <button type="button" class="btn ghost" onClick={() => setTool({ k: 'strike' })}>
            Désigner une frappe
          </button>
        )}
      </div>
    </>
  );
}
