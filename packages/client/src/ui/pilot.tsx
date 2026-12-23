/** What the player sees at the controls: gauges, the keys that matter, and buttons for thumbs on a phone. */
import * as I from 'lucide-preact';
import type { JSX } from 'preact';
import { toast, useS } from '../state.ts';
import type { View } from '../view/view.ts';
import { eur } from './bits.tsx';

type Pad = Parameters<View['pilot']['press']>[0];
const touch = matchMedia('(pointer: coarse)').matches;

export function Controls({ view }: { view: View }) {
  useS();
  const p = view.pilot,
    d = p.dash;
  if (!d) return null;
  const dig = d.kind === 'digger',
    arm = dig && d.tool === 'arm',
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
    keys: [string, string][] = dig
      ? [
          ['Z S', arm ? 'tendre, ramener le bras' : 'avancer, reculer'],
          ['Q D', arm ? 'pivoter le bras' : 'tourner'],
          [
            'E A',
            arm ? 'lever, enfoncer' : d.machine === 'dozer' ? 'lever, baisser la lame' : 'lever, baisser le godet',
          ],
          ['Espace', 'vider'],
          ...(d.machine === 'loader' ? ([['X', arm ? 'godet avant' : 'bras arrière']] as [string, string][]) : []),
          ['C', 'changer de vue'],
        ]
      : [
          ['Z S', d.kind === 'car' ? 'accélérer, freiner' : 'marcher'],
          ['Q D', 'tourner'],
          ['Espace', d.kind === 'car' ? 'frein à main' : 'courir'],
          ['F', d.kind === 'car' ? 'descendre' : 'remonter en voiture'],
          ...(d.kind === 'car' ? ([['H', 'klaxonner']] as [string, string][]) : []),
          ['C', 'changer de vue'],
        ];
  return (
    <section class="pilot" aria-label="Commandes">
      <header>
        <div class="card">
          <b>{d.name}</b>
          {dig ? (
            <>
              <span class="meter" role="img" aria-label={`Godet plein à ${Math.round(d.load * 100)} %`}>
                <i style={{ width: `${Math.min(100, d.load * 100)}%` }} />
              </span>
              <small>
                {d.up || d.down
                  ? `Sur la carte : ${d.down} m³ creusés, ${d.up} m³ remblayés, ${eur(d.cost)}`
                  : 'Creusez ou poussez la terre : le relief ira sur la carte.'}
              </small>
            </>
          ) : (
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
      {touch ? (
        <>
          <div class="pads l">
            {hold('go', arm ? 'Tendre' : 'Avancer', <I.ChevronUp />, 'n')}
            {hold('left', 'Gauche', <I.ChevronLeft />, 'w')}
            {hold('right', 'Droite', <I.ChevronRight />, 'e')}
            {hold('back', arm ? 'Ramener' : 'Reculer', <I.ChevronDown />, 's')}
          </div>
          <div class="pads r">
            {dig && hold('up', 'Lever', <I.ArrowUpFromLine />)}
            {dig && hold('down', 'Baisser', <I.ArrowDownToLine />)}
            {hold('tip', dig ? 'Vider' : 'Freiner ou courir', dig ? <I.PackageOpen /> : <I.OctagonMinus />)}
            {dig && d.machine === 'loader' && (
              <button
                type="button"
                class="pad"
                aria-label={arm ? 'Godet avant' : 'Bras arrière'}
                onClick={() => p.arm()}
              >
                <I.Repeat />
              </button>
            )}
            {!dig && (
              <button type="button" class="pad" aria-label="Descendre ou remonter" onClick={() => p.step()}>
                <I.DoorOpen />
              </button>
            )}
            <button type="button" class="pad" aria-label="Changer de vue" onClick={() => p.swap()}>
              <I.Eye />
            </button>
          </div>
        </>
      ) : (
        <ul class="keys">
          {keys.map(([k, t]) => (
            <li key={k}>
              <kbd>{k}</kbd> {t}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
/** In the terrain toolbox: climb into a machine at the centre of the picture. */
export function Climb({ view }: { view: View }) {
  const go = (k: 'loader' | 'dozer') => {
    const e = view.pilot.dig(k);
    if (e) toast(e, true);
  };
  return (
    <div class="how chips">
      <button type="button" onClick={() => go('loader')} title="Godet avant et bras arrière">
        Conduire le tractopelle
      </button>
      <button type="button" onClick={() => go('dozer')} title="Pousser, niveler, abattre les arbres">
        Conduire le bulldozer
      </button>
    </div>
  );
}
