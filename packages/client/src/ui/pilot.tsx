/** What the player sees at the controls: gauges, the keys that matter, and buttons for thumbs on a phone. */
import { CONDEMNED } from '@mandat/shared';
import * as I from 'lucide-preact';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { brief, cap, layout, type Seat, type Tap } from '../drive/controls.ts';
import { MACHINES, type Machine } from '../drive/specs.ts';
import { S, saveOpts, toast, useS } from '../state.ts';
import { CHORES } from '../view/chores.ts';
import { NAMES } from '../view/pilot.ts';
import type { View } from '../view/view.ts';
import type { Cab, Thumb } from '../view/yard.ts';
import { eur } from './bits.tsx';
import { Talk } from './power.tsx';
import { War } from './war.tsx';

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
  paver: 'Poser l’enrobé d’une rue neuve',
  marker: 'Peindre les lignes blanches et les passages',
  poler: 'Forer, planter des poteaux et tirer la ligne',
};
type Keys = [string, string][];
/** A key drawn on the screen: what it is called, what it does, and whether a finger is on it. */
interface Key {
  code: string;
  does: string;
}
/** Keys as they lie under the two hands: a cross for each, and the others in a row. */
function hands(d: NonNullable<View['pilot']['dash']>, seat: Seat | undefined): { l: Key[]; r: Key[]; more: Key[] } {
  const key = (code: string, does: string): Key => ({ code, does });
  if (!seat) {
    const bike = d.kind === 'bike';
    return {
      l: [
        key('KeyW', bike ? 'gaz' : 'avancer'),
        key('KeyS', bike ? 'freiner' : 'reculer'),
        key('KeyA', 'gauche'),
        key('KeyD', 'droite'),
      ],
      r: [],
      more: bike
        ? [key('Space', 'frein'), key('KeyB', 'descendre'), key('KeyV', 'vue')]
        : [
            key('KeyB', d.prompt || 'monter'),
            key('KeyC', 'planter un piquet'),
            key('KeyG', 'appeler la moto'),
            key('Space', 'courir'),
            key('KeyV', 'vue'),
          ],
    };
  }
  const { levers, taps } = layout(seat),
    all = levers.flatMap((v) => [key(v.keys[0], v.plus), key(v.keys[1], v.minus)]),
    of = (l: string[]) => l.flatMap((c) => all.filter((k) => k.code === c));
  return {
    l: of(['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG']),
    r: of(['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']),
    more: [
      ...taps
        .filter((t) => !['lights', 'horn', 'engine', 'gearup', 'geardown'].includes(t.id))
        .map((t) => key(t.key, t.label)),
      key('Space', 'frein'),
      key('KeyB', 'descendre'),
      key('KeyV', 'vue'),
    ],
  };
}
/** Where each key lies on the drawing: column, row. */
const PLACE: Record<string, [number, number]> = {
  KeyQ: [1, 1],
  KeyW: [2, 1],
  KeyE: [3, 1],
  KeyR: [4, 1],
  KeyT: [5, 1],
  KeyA: [1, 2],
  KeyS: [2, 2],
  KeyD: [3, 2],
  KeyF: [4, 2],
  KeyG: [5, 2],
  ArrowUp: [2, 1],
  ArrowLeft: [1, 2],
  ArrowDown: [2, 2],
  ArrowRight: [3, 2],
};
/** The keyboard under the player's hands: only the keys that do something here, lit while they are held. */
function Caps({ view, seat }: { view: View; seat: Seat | undefined }) {
  const d = view.pilot.dash!,
    h = hands(d, seat),
    cross = (l: Key[], cls: string, label: string) =>
      l.length > 0 && (
        <ul class={`caps ${cls}`} aria-label={label}>
          {l.map((k) => (
            <li
              key={k.code}
              class={view.pilot.down(k.code) ? 'on' : ''}
              style={{ gridColumn: PLACE[k.code][0], gridRow: PLACE[k.code][1] }}
              title={k.does}
            >
              <kbd>{cap(k.code)}</kbd>
              <small>{brief(k.does)}</small>
            </li>
          ))}
        </ul>
      );
  return (
    <>
      <div class="hand l">{cross(h.l, '', 'Main gauche')}</div>
      <div class="hand r">{cross(h.r, 'arrows', 'Main droite')}</div>
      <ul class="caps row" aria-label="Autres touches">
        {h.more.map((k) => (
          <li key={k.code} class={view.pilot.down(k.code) ? 'on' : ''}>
            <kbd>{cap(k.code)}</kbd>
            <small>{k.does}</small>
          </li>
        ))}
      </ul>
    </>
  );
}
/** What each key does, for the seat the player is in. */
function guide(d: NonNullable<View['pilot']['dash']>): Keys {
  const eye: Keys = [['V', 'changer de vue']];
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
  dig: <I.Shovel />,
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
/** What turns on with the big button, by machine. */
const SPINS: Partial<Record<Machine, string>> = {
  roller: 'vibration',
  paver: 'pose en cours',
  marker: 'pistolet ouvert',
  poler: 'forage',
};
/** Gauges of a machine, and what to do now. */
function Board({ view, c, load, speed }: { view: View; c: Cab; load: number; speed: number }) {
  const k = c.seat.kind;
  return (
    <>
      <ul class="dials">
        <Dial name="Moteur" k={c.rpm / (c.rated * 1.12)} text={`${Math.round(c.rpm / 50) * 50} tr/min`} />
        {!['roller', 'crane', 'paver', 'marker', 'poler'].includes(k) && (
          <Dial name="Charge" k={load} text={`${Math.round(load * 100)} %`} bad={load > 1.02} />
        )}
        <Dial name="Gazole" k={c.fuel} text={`${Math.round(c.fuel * 100)} %`} bad={c.fuel < 0.12} />
        {c.line !== null && (
          <Dial
            name="Cordeau"
            k={0.5 + c.line / 60}
            text={Math.abs(c.line) < 3 ? 'à niveau' : c.line > 0 ? `${c.line} cm trop haut` : `${-c.line} cm trop bas`}
            bad={Math.abs(c.line) > 25}
          />
        )}
        {c.stock >= 0 && (
          <Dial
            name={k === 'paver' ? 'Enrobé' : 'Poteaux'}
            k={c.stock}
            text={`${Math.round(c.stock * 100)} %`}
            bad={c.stock < 0.15}
          />
        )}
        <Dial name="Eau" k={(c.heat - 20) / 100} text={`${Math.round(c.heat)} °C`} bad={c.heat > 103} />
      </ul>
      <small>
        {Math.round(speed)} km/h, {c.gear}
        {c.tool && `, ${c.tool.toLowerCase()}`}
        {c.spin && `, ${SPINS[k] ?? 'prise de force'}`}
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
  const dig = d.kind === 'digger' || !!p.yard,
    war = d.kind === 'war',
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
              {d.job && (
                <div class={`task ${d.job.done >= 1 ? 'done' : ''}`}>
                  <b>
                    {CHORES[d.job.k].name}
                    <span>{Math.floor(d.job.done * 100)} %</span>
                  </b>
                  <i style={{ width: `${d.job.done * 100}%` }} />
                  <small>{d.job.done >= 1 ? CHORES[d.job.k].done : (d.job.tip ?? CHORES[d.job.k].how)}</small>
                </div>
              )}
              {cab && <Board view={view} c={cab} load={d.load} speed={d.speed} />}
              {!cab && <small>{Math.round(d.speed)} km/h</small>}
              <small class="crew">
                {d.up + d.down >= 1
                  ? `Sur la carte : ${Math.round(d.down)} m³ creusés, ${Math.round(d.up)} m³ remblayés, ${eur(d.cost)}`
                  : 'Tout ce que vous creusez, versez ou démolissez ici restera sur la carte.'}
              </small>
              {d.razed > 0 && (
                <small class="crew">
                  {d.razed >= CONDEMNED * 100
                    ? `Bâtiment à terre à ${d.razed} % : il sera démoli`
                    : `Bâtiment à terre à ${d.razed} % : en dessous de ${CONDEMNED * 100} %, il sera réparé`}
                </small>
              )}
              {d.ripped > 0 && <small class="crew">Rue arrachée : elle disparaîtra de la carte</small>}
            </>
          )}
          {!dig && !war && (
            <small>
              {Math.round(d.speed)} km/h{d.kind === 'car' && d.body < 97 ? `, carrosserie ${Math.round(d.body)} %` : ''}
            </small>
          )}
        </div>
        {d.fleet.length > 1 && (
          <nav class="fleet" aria-label="Engins du chantier">
            {d.fleet.map((m) => (
              <button
                type="button"
                key={m}
                class={cab && m === d.machine ? 'on' : ''}
                aria-pressed={!!cab && m === d.machine}
                title={USES[m]}
                onClick={() => p.ride(m)}
              >
                {!touch && MACHINES.indexOf(m) < 9 && <kbd>{MACHINES.indexOf(m) + 1}</kbd>}
                {NAMES[m]}
              </button>
            ))}
          </nav>
        )}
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
      {d.prompt && !touch && (
        <p class="prompt" role="status">
          <kbd>{cap('KeyB')}</kbd> {d.prompt}
        </p>
      )}
      {!yard && !war && <Offers view={view} touch={touch} />}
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
                      onPointerDown={() => (t.id === 'act' || t.id === 'dig') && yard.held.set(t.id, 1)}
                      onPointerUp={() => yard.held.delete(t.id)}
                      onPointerCancel={() => yard.held.delete(t.id)}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={() => yard.tap(t.id)}
                    >
                      {TAPS[t.id]}
                    </button>
                  ))}
                {tap('Descendre', <I.DoorOpen />, () => p.step())}
                {tap('Changer de vue', <I.Eye />, () => p.swap())}
                {tap('Toutes les commandes', <I.CircleHelp />, () => setMore(!more))}
              </div>
            </>
          )}
          {!touch && more && !p.pads.state && <Caps view={view} seat={seat} />}
          {!touch && (
            <button type="button" class="link aid" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? 'Masquer les touches' : 'Afficher les touches'}
            </button>
          )}
          {more && !touch && p.pads.state && (
            <ul class="keys">
              {yard.help().map(([k, t]) => (
                <li key={k + t}>
                  <kbd>{k}</kbd> {t}
                </li>
              ))}
            </ul>
          )}
          {more && touch && (
            <div class="keys over chips">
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
        </>
      ) : war ? null : touch ? (
        <>
          <div class="pads l">
            {hold('go', 'Avancer', <I.ChevronUp />, 'n')}
            {hold('left', 'Gauche', <I.ChevronLeft />, 'w')}
            {hold('right', 'Droite', <I.ChevronRight />, 'e')}
            {hold('back', 'Reculer', <I.ChevronDown />, 's')}
          </div>
          <div class="pads r">
            {hold('tip', 'Freiner ou courir', <I.OctagonMinus />)}
            {tap('Descendre ou remonter', <I.DoorOpen />, () => p.step())}
            {yard && d.kind === 'foot' && tap('Planter un piquet', <I.MapPin />, () => p.peg())}
            {yard && d.kind === 'foot' && tap('Appeler la moto', <I.Bike />, () => p.bikeUp())}
            {tap('Changer de vue', <I.Eye />, () => p.swap())}
          </div>
        </>
      ) : yard ? (
        <Caps view={view} seat={undefined} />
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
/** What can be done to whoever is there, or at the door, and the conversation under way. */
function Offers({ view, touch }: { view: View; touch: boolean }) {
  const l = view.pilot.street.offers();
  return (
    <>
      {l.length > 0 && (
        <nav class="offers" aria-label="Que faire ici">
          {l.map((o, i) => (
            <button type="button" key={o.text} onClick={o.run}>
              {!touch && <kbd>{i + 1}</kbd>}
              {o.text}
            </button>
          ))}
        </nav>
      )}
      {S.agent && (
        <aside class="card words">
          <Talk key={S.agent.id} a={S.agent} />
        </aside>
      )}
    </>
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
