/** What the player sees at the controls: gauges, the keys that matter, and buttons for thumbs on a phone. */
import * as I from 'lucide-preact';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { layout, type Seat, type Tap } from '../drive/controls.ts';
import { MACHINES, type Machine } from '../drive/specs.ts';
import { S, saveOpts, toast, useS } from '../state.ts';
import type { Scope } from '../view/fighter.ts';
import { NAMES } from '../view/pilot.ts';
import type { View } from '../view/view.ts';
import type { Cab, Thumb } from '../view/yard.ts';
import { eur } from './bits.tsx';

type Pad = Parameters<View['pilot']['press']>[0];
const touch = matchMedia('(pointer: coarse)').matches;

export const USES: Record<Machine, string> = {
  shovel: 'Creuser profond, casser le rocher, abattre les arbres',
  dozer: 'Pousser, niveler, défoncer le sol dur',
  wheeler: 'Charger vite de gros volumes',
  loader: 'Charger devant, creuser une tranchée derrière',
  truck: 'Transporter et déverser la terre',
  tractor: 'Labourer, herser, faucher, tirer une remorque',
  roller: 'Tasser et lisser',
  grader: 'Raboter une plateforme au centimètre',
  crane: 'Lever rochers et troncs',
};
type Keys = [string, string][];
/** What each key does, for the seat the player is in. */
function guide(d: NonNullable<View['pilot']['dash']>): Keys {
  const eye: Keys = [['V', 'changer de vue']];
  if (d.kind === 'war') {
    const w = d.war,
      shoot: Keys = [
        ['Clic', 'tirer'],
        ['Clic droit', 'viser'],
        ['R', 'recharger'],
      ];
    if (d.seat === 'foot')
      return [
        ['ZQSD', 'marcher'],
        ['Maj', 'courir'],
        ['Espace', 'sauter'],
        ['C', 'accroupi, couché, debout'],
        ...shoot,
        ...(w && w.nade > 0 ? ([['G', 'grenade']] as Keys) : []),
        ...eye,
      ];
    if (d.seat === 'hull')
      return [['Z S', 'avancer, reculer'], ['Q D', 'tourner'], ['Souris', 'tourelle'], ...shoot, ...eye];
    return [['ZQSD', 'incliner'], ['E A', 'monter, descendre'], ...shoot, ...eye];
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
/** Crosshair, hit marker, radar and the red edge of a wound. */
function Sight({ w }: { w: Scope }) {
  const t = performance.now(),
    hurt = Math.max(0, 1 - (t - w.hurt) / 900),
    ring = 38;
  return (
    <>
      <div class="wound" style={{ opacity: w.hurt ? hurt * 0.8 + (w.hp < 30 ? 0.25 : 0) : 0 }} />
      <svg class="sight" viewBox="-100 -100 200 200" aria-hidden="true">
        {!w.aim &&
          [0, 90, 180, 270].map((a) => (
            <line key={a} x1={0} x2={0} y1={-w.open - 9} y2={-w.open - 1} transform={`rotate(${a})`} />
          ))}
        {w.hit > 0 &&
          t - w.hit < 180 &&
          [45, 135, 225, 315].map((a) => (
            <line key={a} class="hit" x1={0} x2={0} y1={-15} y2={-7} transform={`rotate(${a})`} />
          ))}
      </svg>
      {w.mark && <i class="mark" style={{ left: `${w.mark[0]}px`, top: `${w.mark[1]}px` }} />}
      <svg class="radar" viewBox="-42 -42 84 84" role="img" aria-label="Radar">
        <circle r={ring} />
        <path d="M0-5 4 4 0 2-4 4Z" class="me" />
        {w.dots.map((o, i) => (
          <circle key={i} class={o.f ? 'foe' : 'pal'} cx={(o.x / 14) * ring} cy={(-o.y / 14) * ring} r={2.6} />
        ))}
      </svg>
      <div class="card ammo">
        <b>
          {w.loading ? 'Recharge' : w.left} <small>/ {w.clip}</small>
        </b>
        <small>{w.gun}</small>
        {w.loading > 0 && (
          <span class="meter">
            <i style={{ width: `${w.loading * 100}%` }} />
          </span>
        )}
        {w.nade > 0 && <small>{w.nade >= 1 ? 'Grenade prête' : 'Grenade : patientez'}</small>}
      </div>
    </>
  );
}
/** Short names of the orders that have no stick on a phone: first way, second way. */
const WAYS: Record<string, [string, string]> = {
  angle: ['Lame ↷', 'Lame ↶'],
  rip: ['Ripper ↑', 'Ripper ↓'],
  shift: ['Lame →', 'Lame ←'],
  legs: ['Pieds ↓', 'Pieds ↑'],
  lean: ['Outil ↷', 'Outil ↶'],
};
const TAPS: Partial<Record<Tap['id'], JSX.Element>> = {
  act: <I.Grab />,
  arm: <I.Repeat />,
  spin: <I.Vibrate />,
  tool: <I.Wrench />,
  right: <I.RotateCcw />,
};
/** Words around a stick: what each way does, for this seat. */
function words(seat: Seat, x: Thumb, y: Thumb): [string, string, string, string] {
  const l = layout(seat).levers,
    a = l.find((v) => v.touch === x),
    b = l.find((v) => v.touch === y);
  return [b?.plus ?? '', a?.plus ?? '', b?.minus ?? '', a?.minus ?? ''];
}
/** A stick under a thumb: it goes back to the middle when the thumb leaves. */
function Stick({ view, x, y, seat }: { view: View; x: Thumb; y: Thumb; seat: Seat }) {
  const [at, set] = useState<[number, number]>([0, 0]),
    w = words(seat, x, y),
    move = (e: PointerEvent & { currentTarget: HTMLDivElement }) => {
      const r = e.currentTarget.getBoundingClientRect(),
        k = r.width / 2 - 22,
        a = (e.clientX - r.left - r.width / 2) / k,
        b = (r.top + r.height / 2 - e.clientY) / k,
        n = Math.max(1, Math.hypot(a, b)),
        // A dead middle, then slow at first: an excavator is a matter of centimetres.
        ease = (v: number) => (Math.abs(v) < 0.14 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.14) / 0.86) ** 1.5);
      set([a / n, b / n]);
      view.pilot.thumb(x, ease(a / n));
      view.pilot.thumb(y, ease(b / n));
    },
    free = () => {
      set([0, 0]);
      view.pilot.thumb(x, 0);
      view.pilot.thumb(y, 0);
    };
  if (!w.some(Boolean)) return null;
  return (
    <div
      class="stick"
      role="application"
      aria-label={w.filter(Boolean).join(', ')}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
      onPointerUp={free}
      onPointerCancel={free}
      onContextMenu={(e) => e.preventDefault()}
    >
      {(['u', 'r', 'd', 'l'] as const).map((k, i) => (
        // The verb is enough: the whole order is read aloud.
        <small class={k} key={k}>
          {w[i].split(/[ ,]/)[0]}
        </small>
      ))}
      <i style={{ transform: `translate(${at[0] * 38}px, ${-at[1] * 38}px)` }} />
    </div>
  );
}
const Dial = ({ name, k, text, bad }: { name: string; k: number; text: string; bad?: boolean }) => (
  <li>
    <span>{name}</span>
    <span class="meter" role="img" aria-label={`${name} : ${text}`}>
      <i class={bad ? 'low' : ''} style={{ width: `${Math.max(0, Math.min(100, k * 100))}%` }} />
    </span>
    <b>{text}</b>
  </li>
);
/** Gauges of a machine, and what to do now. */
function Board({ view, c, load, speed }: { view: View; c: Cab; load: number; speed: number }) {
  const k = c.seat.kind;
  return (
    <>
      <ul class="dials">
        <Dial name="Moteur" k={c.rpm / (c.rated * 1.12)} text={`${Math.round(c.rpm / 50) * 50} tr/min`} />
        {k !== 'roller' && k !== 'crane' && (
          <Dial name="Charge" k={load} text={`${Math.round(load * 100)} %`} bad={load > 1.02} />
        )}
        <Dial name="Gazole" k={c.fuel} text={`${Math.round(c.fuel * 100)} %`} bad={c.fuel < 0.12} />
        <Dial name="Eau" k={(c.heat - 20) / 100} text={`${Math.round(c.heat)} °C`} bad={c.heat > 103} />
      </ul>
      <small>
        {Math.round(speed)} km/h, {c.gear}
        {c.tool && `, ${c.tool.toLowerCase()}`}
        {c.spin && (k === 'roller' ? ', vibration' : ', prise de force')}
        {c.park && ', frein serré'}
      </small>
      {c.warn ? (
        <p class="warn" role="alert">
          {c.warn}
        </p>
      ) : (
        c.hint && (
          <p class="hint">
            {c.hint}
            <button
              type="button"
              class="link"
              onClick={() => {
                S.opts.lesson = false;
                saveOpts();
                view.pilot.yard?.learnt();
              }}
            >
              Je sais faire
            </button>
          </p>
        )
      )}
    </>
  );
}
/** Thumb on the right half of a phone turns the head; these are the buttons around it. */
export function Controls({ view }: { view: View }) {
  useS();
  const p = view.pilot,
    d = p.dash,
    [more, setMore] = useState(!touch && innerWidth > 760);
  if (!d) return null;
  const dig = d.kind === 'digger',
    war = d.kind === 'war',
    lifts = war && d.seat === 'air',
    yard = p.yard,
    cab = dig ? d.cab : null,
    seat = cab?.seat,
    plan = seat ? layout(seat) : null,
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
      {d.war && <Sight w={d.war} />}
      <header>
        <div class="card">
          <b>{d.name}</b>
          {d.war && (
            <>
              <span class="meter life" role="img" aria-label={`État : ${Math.round(d.war.hp)} %`}>
                <i style={{ width: `${d.war.hp}%` }} class={d.war.hp < 35 ? 'low' : ''} />
              </span>
              <small>
                {d.war.men ? `${d.war.men} ${d.war.men > 1 ? 'soldats' : 'soldat'}` : `${Math.round(d.speed)} km/h`}
                {d.war.war ? '' : ', en patrouille : la ville est en paix'}
              </small>
            </>
          )}
          {dig && (
            <>
              {cab && <Board view={view} c={cab} load={d.load} speed={d.speed} />}
              <small class="crew">
                {d.up || d.down
                  ? `Sur la carte : ${d.down} m³ creusés, ${d.up} m³ remblayés, ${eur(d.cost)}`
                  : 'La terre remuée ira sur la carte : votre équipe prolonge chacun de vos gestes, huit fois plus gros.'}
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
      {yard && plan && seat ? (
        <>
          {touch && (
            <>
              <div class="pads l">
                <Stick view={view} x="lx" y="ly" seat={seat} />
              </div>
              <div class="pads r">
                <Stick view={view} x="rx" y="ry" seat={seat} />
              </div>
              <div class="knobs">
                {plan.levers
                  .filter((v) => WAYS[v.q])
                  .flatMap((v) =>
                    [1, -1].map((w) => (
                      <button
                        type="button"
                        class="pad"
                        key={v.q + w}
                        aria-label={w > 0 ? v.plus : v.minus}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          yard.held.set(v.q, w);
                        }}
                        onPointerUp={() => yard.held.delete(v.q)}
                        onPointerCancel={() => yard.held.delete(v.q)}
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        {WAYS[v.q][w > 0 ? 0 : 1]}
                      </button>
                    )),
                  )}
                {plan.taps
                  .filter((t) => TAPS[t.id])
                  .map((t) => (
                    <button
                      type="button"
                      class={`pad ${t.id === 'right' || (t.id === 'spin' && cab?.spin) ? 'hot' : ''}`}
                      key={t.id}
                      aria-label={t.label}
                      onPointerDown={() => t.id === 'act' && yard.held.set('act', 1)}
                      onPointerUp={() => t.id === 'act' && yard.held.delete('act')}
                      onPointerCancel={() => yard.held.delete('act')}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={() => yard.tap(t.id)}
                    >
                      {TAPS[t.id]}
                    </button>
                  ))}
                {tap('Changer de vue', <I.Eye />, () => p.swap())}
                {tap('Toutes les commandes', <I.CircleHelp />, () => setMore(!more))}
              </div>
            </>
          )}
          {(more || !touch) && (
            <div class={`keys ${touch ? 'over' : ''}`}>
              {!touch && (
                <button type="button" class="link" aria-expanded={more} onClick={() => setMore(!more)}>
                  {more ? 'Masquer les commandes' : 'Commandes'}
                </button>
              )}
              {more && !touch && (
                <ul>
                  {yard.help().map(([k, t]) => (
                    <li key={k + t}>
                      <kbd>{k}</kbd> {t}
                    </li>
                  ))}
                </ul>
              )}
              {more && touch && (
                <div class="chips">
                  {plan.taps.map((t) => (
                    <button type="button" key={t.id} onClick={() => yard.tap(t.id)}>
                      {t.label}
                    </button>
                  ))}
                  <button type="button" onClick={() => setMore(false)}>
                    Fermer
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      ) : touch ? (
        <>
          <div class="pads l">
            {hold('go', 'Avancer', <I.ChevronUp />, 'n')}
            {hold('left', 'Gauche', <I.ChevronLeft />, 'w')}
            {hold('right', 'Droite', <I.ChevronRight />, 'e')}
            {hold('back', 'Reculer', <I.ChevronDown />, 's')}
          </div>
          <div class="pads r">
            {lifts && hold('up', 'Lever', <I.ArrowUpFromLine />)}
            {lifts && hold('down', 'Baisser', <I.ArrowDownToLine />)}
            {war && hold('fire', 'Tirer', <I.Flame />, 'hot')}
            {war && hold('aim', 'Viser', <I.Crosshair />)}
            {war && tap('Recharger', <I.RotateCw />, () => p.reload())}
            {war && d.seat === 'foot' && hold('run', 'Courir', <I.ChevronsUp />)}
            {war && d.seat === 'foot' && tap('Se baisser', <I.ArrowDownNarrowWide />, () => p.crouch())}
            {d.war && d.war.nade > 0 && tap('Grenade', <I.Bomb />, () => p.grenade())}
            {!war && hold('tip', 'Freiner ou courir', <I.OctagonMinus />)}
            {!war && tap('Descendre ou remonter', <I.DoorOpen />, () => p.step())}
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
