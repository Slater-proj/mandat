/** What the player sees at the controls: gauges, the keys that matter, and buttons for thumbs on a phone. */
import * as I from 'lucide-preact';
import type { JSX } from 'preact';
import { MACHINES, type Machine } from '../drive/digger.ts';
import { toast, useS } from '../state.ts';
import { NAMES } from '../view/pilot.ts';
import type { View } from '../view/view.ts';
import { eur } from './bits.tsx';
import { War } from './war.tsx';

type Pad = Parameters<View['pilot']['press']>[0];
const touch = matchMedia('(pointer: coarse)').matches;

export const USES: Record<Machine, string> = {
  loader: 'Charger, creuser une tranchée',
  dozer: 'Pousser, niveler, abattre les arbres',
  shovel: 'Creuser profond, charger le camion',
  truck: 'Transporter et déverser la terre',
  roller: 'Tasser et lisser',
};
type Keys = [string, string][];
/** What each key does, for the seat the player is in. */
function guide(d: NonNullable<View['pilot']['dash']>): Keys {
  const eye: Keys = [['V', 'changer de vue']];
  if (d.kind === 'digger') {
    if (d.tool === 'arm')
      return [
        ['Z S', 'tendre, ramener le bras'],
        ['Q D', 'pivoter'],
        ['E A', 'lever, enfoncer'],
        ['Espace', 'vider'],
        ['X', d.machine === 'loader' ? 'godet avant' : 'rouler'],
        ...eye,
      ];
    const l: Keys = [
      ['Z S', 'avancer, reculer'],
      ['Q D', 'tourner'],
    ];
    if (d.machine === 'loader' || d.machine === 'dozer')
      l.push(['E A', d.machine === 'dozer' ? 'lever, baisser la lame' : 'lever, baisser le godet']);
    if (d.machine === 'loader') l.push(['Espace', 'vider']);
    if (d.machine === 'truck') l.push(['Espace', 'lever la benne']);
    if (d.machine === 'loader' || d.machine === 'shovel')
      l.push(['X', d.machine === 'loader' ? 'bras arrière' : 'travailler avec le bras']);
    return [...l, ...eye];
  }
  const car = d.kind === 'car';
  if (!car && d.eye === 'seat')
    return [
      ['Souris', 'regarder (cliquez d’abord)'],
      ['ZQSD', 'marcher'],
      ['Espace', 'courir'],
      ['F', 'remonter en voiture'],
      ...eye,
    ];
  return [
    ['Z S', car ? 'accélérer, freiner' : 'marcher'],
    ['Q D', 'tourner'],
    ['Espace', car ? 'frein à main' : 'courir'],
    ['F', car ? 'descendre' : 'remonter en voiture'],
    ...(car ? ([['H', 'klaxonner']] as Keys) : []),
    ...eye,
  ];
}
/** Thumb on the right half of a phone turns the head; these are the buttons around it. */
export function Controls({ view }: { view: View }) {
  useS();
  const p = view.pilot,
    d = p.dash;
  if (!d) return null;
  const dig = d.kind === 'digger',
    war = d.kind === 'war',
    arm = dig && d.tool === 'arm',
    armed = dig && (d.machine === 'loader' || d.machine === 'shovel'),
    lifts = dig && (arm || d.machine === 'loader' || d.machine === 'dozer'),
    hold = (k: Pad, label: string, icon: JSX.Element, cls = '') => (
      <button
        type="button"
        class={`pad ${cls}`}
        aria-label={label}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          p.press(k, true);
        }}
        onPointerUp={() => p.press(k, false)}
        onPointerCancel={() => p.press(k, false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {icon}
      </button>
    ),
    tap = (label: string, icon: JSX.Element, run: () => void) => (
      <button type="button" class="pad" aria-label={label} onClick={run}>
        {icon}
      </button>
    );
  return (
    <section class="pilot" aria-label="Commandes">
      {p.war && <War war={p.war} seat={d.seat} />}
      <header>
        <div class="card">
          <b>{d.name}</b>
          {d.war && (
            <small>
              {d.seat === 'foot' ? '' : `${Math.round(d.speed)} km/h, `}
              {d.war.war ? 'en guerre' : 'en patrouille : la ville est en paix'}
            </small>
          )}
          {dig && (
            <>
              {d.machine !== 'roller' && (
                <span class="meter" role="img" aria-label={`Chargé à ${Math.round(d.load * 100)} %`}>
                  <i style={{ width: `${Math.min(100, d.load * 100)}%` }} />
                </span>
              )}
              <small>
                {d.up || d.down
                  ? `Sur la carte : ${d.down} m³ creusés, ${d.up} m³ remblayés, ${eur(d.cost)}`
                  : 'Creusez ou poussez la terre : le relief ira sur la carte.'}
              </small>
            </>
          )}
          {!dig && !war && (
            <small>
              {Math.round(d.speed)} km/h{d.kind === 'car' && d.body < 97 ? `, carrosserie ${Math.round(d.body)} %` : ''}
            </small>
          )}
        </div>
        <div class="ends">
          <button type="button" class="btn" disabled={d.busy} onClick={() => p.finish(true)}>
            <I.Check size={18} />
            {dig ? 'Terminer le chantier' : 'Rendre la main'}
          </button>
          {dig && (
            <button type="button" class="btn ghost" disabled={d.busy} onClick={() => p.finish(false)}>
              Tout abandonner
            </button>
          )}
        </div>
      </header>
      {d.fleet.length > 1 && (
        <nav class="fleet" aria-label="Engins du chantier">
          {d.fleet.map((m) => (
            <button
              type="button"
              key={m}
              class={m === d.machine ? 'on' : ''}
              aria-pressed={m === d.machine}
              title={USES[m]}
              onClick={() => p.ride(m)}
            >
              {!touch && <kbd>{MACHINES.indexOf(m) + 1}</kbd>}
              {NAMES[m]}
            </button>
          ))}
        </nav>
      )}
      {war ? null : touch ? (
        <>
          <div class="pads l">
            {hold('go', arm ? 'Tendre' : 'Avancer', <I.ChevronUp />, 'n')}
            {hold('left', 'Gauche', <I.ChevronLeft />, 'w')}
            {hold('right', 'Droite', <I.ChevronRight />, 'e')}
            {hold('back', arm ? 'Ramener' : 'Reculer', <I.ChevronDown />, 's')}
          </div>
          <div class="pads r">
            {lifts && hold('up', 'Lever', <I.ArrowUpFromLine />)}
            {lifts && hold('down', 'Baisser', <I.ArrowDownToLine />)}
            {dig && (arm || d.machine === 'loader' || d.machine === 'truck') && hold('tip', 'Vider', <I.PackageOpen />)}
            {armed && tap(arm ? 'Quitter le bras' : 'Prendre le bras', <I.Repeat />, () => p.arm())}
            {!dig && !war && hold('tip', 'Freiner ou courir', <I.OctagonMinus />)}
            {!dig && !war && tap('Descendre ou remonter', <I.DoorOpen />, () => p.step())}
            {tap('Changer de vue', <I.Eye />, () => p.swap())}
          </div>
        </>
      ) : (
        <ul class="keys">
          {guide(d).map(([k, t]) => (
            <li key={k}>
              <kbd>{k}</kbd> {t}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
/** Said before, not after: this mode asks for a real graphics card. */
export function Gate({ view }: { view: View }) {
  const g = view.pilot.gate;
  if (!g) return null;
  return (
    <div class="veil">
      <div class="modal" role="dialog" aria-label="Machine trop juste">
        <h2>Votre machine risque de peiner</h2>
        <p>
          La prise en main dessine la ville à hauteur d’homme et demande une carte graphique. Le navigateur n’en utilise
          pas d’assez rapide ici ({g.power.name}).
        </p>
        <p>
          Si votre ordinateur en a une, activez l’accélération matérielle dans les réglages du navigateur et branchez le
          portable au secteur. Sinon, vous pouvez jouer avec un décor allégé : l’image sera saccadée.
        </p>
        <div class="choices">
          <button type="button" onClick={() => view.pilot.refuse()}>
            <b>Rester sur la carte</b>
            <small>Le jeu continue comme avant</small>
          </button>
          <button type="button" onClick={g.go}>
            <b>Essayer quand même</b>
            <small>Décor allégé</small>
          </button>
        </div>
      </div>
    </div>
  );
}
/** In the terrain toolbox: climb into a machine at the centre of the picture. */
export function Climb({ view }: { view: View }) {
  return (
    <div class="how chips">
      {MACHINES.map((k) => (
        <button
          type="button"
          key={k}
          title={USES[k]}
          onClick={() => {
            const e = view.pilot.dig(k);
            if (e) toast(e, true);
          }}
        >
          {NAMES[k]}
        </button>
      ))}
    </div>
  );
}
