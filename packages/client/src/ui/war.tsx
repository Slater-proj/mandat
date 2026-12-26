/** What a soldier, a gunner or a pilot sees over the battlefield: sights, magazine, breath, orders, and every command. */
import * as I from 'lucide-preact';
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { KITS } from '../drive/arsenal.ts';
import { type Act, CONTROLS, type Seat } from '../drive/hands.ts';
import { type Fighter, RADIO, type Scope } from '../view/fighter.ts';
import './war.css';

const touch = matchMedia('(pointer: coarse)').matches;
/** What the eye looks through: the rest of the picture is black, as in a real tube. */
function Lens({ w }: { w: Scope }) {
  if (!w.lens) return null;
  const wide = w.lens === 'glass';
  return (
    <svg class="lens" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <mask id="hole">
          <rect x="-400" y="-400" width="800" height="800" fill="#fff" />
          {wide ? (
            <>
              <circle cx={-26} r={62} />
              <circle cx={26} r={62} />
            </>
          ) : w.lens === 'gunner' ? (
            <rect x={-92} y={-66} width={184} height={132} rx={26} />
          ) : (
            <circle r={74} />
          )}
        </mask>
        <radialGradient id="edge" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="76">
          <stop offset="0.82" stop-color="#000" stop-opacity="0" />
          <stop offset="1" stop-color="#000" stop-opacity="0.75" />
        </radialGradient>
      </defs>
      <rect x="-400" y="-400" width="800" height="800" fill="#050606" mask="url(#hole)" />
      {w.lens !== 'gunner' && !wide && <circle r={76} fill="url(#edge)" />}
      {w.lens === 'scope' && (
        <g class="mil">
          <path d="M-74 0H-22M22 0H74M0 22V74M0-74V-22" class="fat" />
          <path d="M-22 0H-1.4M1.4 0H22M0 1.4V22M0-22V-1.4" />
          {[-16, -12, -8, -4, 4, 8, 12, 16].map((k) => (
            <path key={k} d={`M${k}-1.1V1.1M-1.1 ${k}H1.1`} />
          ))}
          <circle r={0.45} class="dot" />
        </g>
      )}
      {w.lens === 'tube' && (
        <g class="mil green">
          <path d="M-74 0H-9M9 0H74M0-74V-9M0 9V74" />
          <path d="M-9-9H-4M4-9H9M-9 9H-4M4 9H9M-9-9V-4M-9 4V9M9-9V-4M9 4V9" />
        </g>
      )}
      {w.lens === 'gunner' && (
        <g class="mil green">
          <path d="M-40 0H-6M6 0H40M0 6V30M0-30V-6" />
          <path d="M0-2 2 1.4H-2Z" class="dot" />
          {[10, 18, 26].map((k) => (
            <path key={k} d={`M${-k * 0.22} ${k}H${k * 0.22}`} />
          ))}
        </g>
      )}
      {w.lens === 'glass' && (
        <g class="mil">
          <path d="M-20 0H20M0-6V6M-15-2V2M-10-3V3M-5-2V2M5-2V2M10-3V3M15-2V2" />
        </g>
      )}
      {w.range > 0 && w.lens !== 'scope' && (
        <text y={w.lens === 'gunner' ? 56 : 52} class="far">
          {w.range} m
        </text>
      )}
    </svg>
  );
}
function Cross({ w }: { w: Scope }) {
  const t = performance.now(),
    bare = !w.lens && !w.aim && !w.task && !w.cook && w.radio === null;
  return (
    <svg class="sight" viewBox="-100 -100 200 200" aria-hidden="true">
      {bare &&
        [0, 90, 180, 270].map((a) => (
          <line key={a} x1={0} x2={0} y1={-w.open - 8} y2={-w.open - 1} transform={`rotate(${a})`} />
        ))}
      {w.hit > 0 &&
        t - w.hit < 180 &&
        [45, 135, 225, 315].map((a) => (
          <line key={a} class="hit" x1={0} x2={0} y1={-15} y2={-7} transform={`rotate(${a})`} />
        ))}
    </svg>
  );
}
/** Arcs around the middle: where the last shots came from. */
function Danger({ w, a }: { w: Scope; a: number }) {
  const t = performance.now();
  return (
    <svg class="danger" viewBox="-100 -100 200 200" aria-hidden="true">
      {w.from.map((q) => {
        const k = 1 - (t - q.t) / 1500;
        return k > 0 ? (
          <path
            key={q.t}
            d="M-20-82A84 84 0 0 1 20-82L16-74A76 76 0 0 0 -16-74Z"
            style={{ opacity: k }}
            transform={`rotate(${((a - q.a) * 180) / Math.PI})`}
          />
        ) : null;
      })}
    </svg>
  );
}
function Radar({ w }: { w: Scope }) {
  return (
    <svg class="radar" viewBox="-42 -42 84 84" role="img" aria-label="Radar">
      <circle r={38} />
      <path d="M0-5 4 4 0 2-4 4Z" class="me" />
      {w.dots.map((o, i) => (
        <circle key={i} class={o.f ? 'foe' : 'pal'} cx={(o.x / 14) * 38} cy={(-o.y / 14) * 38} r={2.6} />
      ))}
    </svg>
  );
}
/** Standing, crouching, flat: the outline of the body. */
const BODIES = [
  'M9 3a2 2 0 1 0 .01 0M7 7h4l1 7-1.5.5V21H7.600V14.500L6 14Z',
  'M9 8a2 2 0 1 0 .01 0M6.500 12h5l1 4 2 1v4h-2v-3l-4-1-1 4H5l1-5Z',
  'M3 17a2 2 0 1 0 .01 0M6 17.500l8 .500 6 2v1.500H6Z',
];
function State({ w, foot }: { w: Scope; foot: boolean }) {
  return (
    <div class="body">
      {foot && (
        <svg
          viewBox="0 0 22 24"
          class={w.cover && w.low ? 'safe' : ''}
          role="img"
          aria-label={['Debout', 'Accroupi', 'Couché'][w.low]}
        >
          <path d={BODIES[w.low]} />
        </svg>
      )}
      <div>
        <span class="bar" role="img" aria-label={`Santé : ${Math.round(w.hp)} %`}>
          <i class={w.hp < 35 ? 'low' : 'fit'} style={{ width: `${w.hp}%` }} />
        </span>
        {foot && (
          <span class="bar thin" role="img" aria-label={`Souffle : ${Math.round(w.breath * 100)} %`}>
            <i class={w.breath < 0.2 ? 'low' : ''} style={{ width: `${(w.aim ? w.air : w.breath) * 100}%` }} />
          </span>
        )}
        <small>
          {foot ? `${w.men} ${w.men > 1 ? 'soldats' : 'soldat'}` : `Blindage ${Math.round(w.hp)} %`}
          {w.rest ? ', arme posée' : w.cover && w.low ? ', à couvert' : ''}
        </small>
      </div>
    </div>
  );
}
function Ammo({ w, foot }: { w: Scope; foot: boolean }) {
  return (
    <div class="ammo2">
      <small>
        {w.gun}
        {w.mode ? `, ${w.mode.toLowerCase()}` : ''}
      </small>
      <b class={w.left <= w.clip * 0.2 ? 'few' : ''}>
        {w.left}
        <small> / {w.stock}</small>
      </b>
      <span class="kitline">
        {foot && (
          <>
            <i title="Grenades">
              <I.Bomb size={15} /> {w.nade}
            </i>
            <i title="Pansements">
              <I.Cross size={15} /> {w.aid}
            </i>
          </>
        )}
        <i title="Fumigènes">
          <I.Cloud size={15} /> {w.fog}
        </i>
      </span>
    </div>
  );
}
/** Orders on the radio: seven slices around the hand. */
function Wheel({ w, call }: { w: Scope; call: (i: number) => void }) {
  if (w.radio === null) return null;
  const n = RADIO.length;
  return (
    <div class="wheel2" role="menu" aria-label="Ordres par radio">
      {RADIO.map(([t, who], i) => {
        const a = (i / n) * Math.PI * 2;
        return (
          <button
            type="button"
            role="menuitem"
            key={t}
            class={`${i === w.radio ? 'on' : ''} ${i < 3 && w.squad === [1, 2, 0][i] ? 'set' : ''}`}
            style={{ left: `${50 + Math.sin(a) * 35}%`, top: `${50 - Math.cos(a) * 37}%` }}
            onClick={() => call(i)}
          >
            {t}
            <small>{who}</small>
          </button>
        );
      })}
      <span>Radio</span>
    </div>
  );
}
/** Every command of this seat, for the hand that plays: keyboard, gamepad or thumbs. */
function Help({ war, w, seat }: { war: Fighter; w: Scope; seat: Seat }) {
  if (!w.help) return null;
  const pages = [...new Set(CONTROLS[seat].map((c) => c.page))];
  return (
    <div class="veil help2">
      <div class="modal" role="dialog" aria-label="Commandes et équipement">
        <button type="button" class="x" aria-label="Fermer" onClick={() => (w.help = false)}>
          <I.X size={20} />
        </button>
        <h2>{seat === 'foot' ? 'Équipement et commandes' : 'Commandes'}</h2>
        {w.kits.length > 1 && (
          <div class="kits">
            {w.kits.map((k) => (
              <button
                type="button"
                key={k}
                class={k === w.kit ? 'on' : ''}
                aria-pressed={k === w.kit}
                onClick={() => war.choose(k)}
              >
                <b>{KITS[k].name}</b>
                <small>
                  {KITS[k].desc} {KITS[k].load} kg.
                </small>
              </button>
            ))}
          </div>
        )}
        <div class="pages">
          {pages.map((p) => (
            <section key={p}>
              <h3>{p}</h3>
              <dl>
                {CONTROLS[seat]
                  .filter((c) => c.page === p)
                  .map((c) => (
                    <div key={c.t}>
                      <dt>{c.t}</dt>
                      <dd>
                        {touch ? (
                          <kbd>{c.tap}</kbd>
                        ) : (
                          <>
                            <kbd>{c.key}</kbd>
                            {c.pad && <kbd class="padkey">{c.pad}</kbd>}
                          </>
                        )}
                      </dd>
                    </div>
                  ))}
              </dl>
            </section>
          ))}
        </div>
        {!touch && <p class="soft">À gauche le clavier, à droite la manette. Échap rend la souris.</p>}
      </div>
    </div>
  );
}
/** A stick under the left thumb: it is born where the thumb lands. */
function Stick({ war }: { war: Fighter }) {
  const at = useRef<{ x: number; y: number } | null>(null),
    knob = useRef<HTMLElement>(null),
    move = (x: number, y: number) => {
      war.hands.stick(x, y);
      if (knob.current) knob.current.style.transform = `translate(${x * 44}px, ${-y * 44}px)`;
    },
    end = () => {
      at.current = null;
      move(0, 0);
    };
  return (
    <div
      class="thumb-stick"
      role="application"
      aria-label="Marcher : poussez à fond pour courir"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        at.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }}
      onPointerMove={(e) => {
        if (!at.current) return;
        const x = (e.clientX - at.current.x) / 52,
          y = -(e.clientY - at.current.y) / 52,
          l = Math.max(1, Math.hypot(x, y));
        move(x / l, y / l);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <i ref={knob} />
    </div>
  );
}
function Thumbs({ war, seat, w }: { war: Fighter; seat: Seat; w: Scope }) {
  const h = war.hands,
    hold = (a: Act, t: string, icon: JSX.Element, cls = '') => (
      <button
        type="button"
        class={`pad ${cls}`}
        aria-label={t}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          h.press(a, true);
        }}
        onPointerUp={() => h.press(a, false)}
        onPointerCancel={() => h.press(a, false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {icon}
      </button>
    ),
    flip = (a: Act, t: string, icon: JSX.Element, on: boolean, cls = '') => (
      <button
        type="button"
        class={`pad ${cls} ${on ? 'on' : ''}`}
        aria-label={t}
        aria-pressed={on}
        onClick={() => h.press(a, !h.held(a))}
      >
        {icon}
      </button>
    ),
    tap = (a: Act, t: string, icon: JSX.Element, cls = '') => (
      <button type="button" class={`pad ${cls}`} aria-label={t} onClick={() => h.tap(a)}>
        {icon}
      </button>
    ),
    foot = seat === 'foot';
  return (
    <>
      <Stick war={war} />
      <div class="thumbs">
        {hold('fire', 'Feu', <I.Flame />, 'hot fire')}
        {flip('aim', 'Viser', <I.Crosshair />, h.held('aim'), 'eye')}
        {foot && tap('jump', 'Sauter', <I.ArrowUp />, 'jump')}
        {seat === 'hull' && hold('brake', 'Frein', <I.OctagonMinus />, 'jump')}
        {tap('reload', 'Recharger', <I.RotateCw />, 'reload')}
        {foot && tap('crouch', 'Accroupi', <I.ChevronDown />, 'crouch')}
        {foot && tap('prone', 'Couché', <I.ChevronsDown />, 'prone')}
        {seat === 'air' && hold('up', 'Monter', <I.ArrowUpFromLine />, 'crouch')}
        {seat === 'air' && hold('down', 'Descendre', <I.ArrowDownToLine />, 'prone')}
      </div>
      <div class="tray">
        {foot && hold('nade', 'Grenade', <I.Bomb size={19} />)}
        {tap('swap', foot ? 'Arme' : 'Munition', <I.Repeat size={19} />)}
        {tap('fog', 'Fumigène', <I.Cloud size={19} />)}
        {foot && tap('aid', 'Pansement', <I.Cross size={19} />)}
        {foot && hold('leanL', 'Pencher à gauche', <I.CornerUpLeft size={19} />)}
        {foot && hold('leanR', 'Pencher à droite', <I.CornerUpRight size={19} />)}
        {foot && tap('bipod', 'Bipied', <I.Tent size={19} />)}
        {foot && tap('mode', 'Cadence', <I.ListOrdered size={19} />)}
        {foot && tap('melee', 'Crosse', <I.Hand size={19} />)}
        {foot && tap('glass', 'Jumelles', <I.Binoculars size={19} />)}
        {w.kit === 'engineer' && tap('build', 'Pelle', <I.Shovel size={19} />)}
        {flip('radio', 'Radio', <I.Radio size={19} />, h.held('radio'))}
        {tap('view', 'Vue', <I.Eye size={19} />)}
        {tap('help', 'Aide', <I.CircleHelp size={19} />)}
      </div>
    </>
  );
}
export function War({ war, seat }: { war: Fighter; seat: Seat }) {
  const w = war.scope,
    t = performance.now(),
    hurt = w.hurt ? Math.max(0, 1 - (t - w.hurt) / 900) : 0,
    foot = seat === 'foot',
    call = (i: number) => {
      war.hands.press('radio', false);
      w.radio = null;
      war.call(i);
    };
  return (
    <div class={`war ${w.lens ? 'through' : ''}`}>
      <div class="fear" style={{ opacity: w.stress * 0.85 }} />
      <div class="wound" style={{ opacity: hurt * 0.75 + (w.hp < 30 ? 0.28 : 0) }} />
      <Lens w={w} />
      <Cross w={w} />
      <Danger w={w} a={war.a} />
      {w.mark && !w.lens && <i class="mark" style={{ left: `${w.mark[0]}px`, top: `${w.mark[1]}px` }} />}
      {w.lens === 'gunner' && w.mark && (
        <i class="mark small" style={{ left: `${w.mark[0]}px`, top: `${w.mark[1]}px` }} />
      )}
      <Radar w={w} />
      {(w.task || w.cook > 0) && (
        <div class={`task ${w.cook > 0 ? 'hot' : ''}`}>
          <small>{w.cook > 0 ? 'Grenade dégoupillée' : w.task}</small>
          <span class="bar">
            <i style={{ width: `${(w.cook > 0 ? w.cook / 4 : w.loading) * 100}%` }} />
          </span>
        </div>
      )}
      {w.climb && !w.task && !w.cook && (
        <p class="hint">
          {!touch && <kbd>Espace</kbd>} {w.climb}
        </p>
      )}
      <State w={w} foot={foot} />
      <Ammo w={w} foot={foot} />
      <Wheel w={w} call={call} />
      {touch ? (
        <Thumbs war={war} seat={seat} w={w} />
      ) : (
        !w.lens && (
          <p class="more">
            <kbd>F1</kbd> commandes{w.kits.length > 1 ? ' et équipement' : ''}
          </p>
        )
      )}
      <Help war={war} w={w} seat={seat} />
    </div>
  );
}
