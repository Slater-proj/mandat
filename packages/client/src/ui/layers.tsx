/** Layers of the map: which one is on, what its colours mean, and what the town lacks. */
import { VEIN_KEYS, VEINS } from '@mandat/shared';
import * as I from 'lucide-preact';
import { useState } from 'preact/hooks';
import { myCity, S, setLayer } from '../state.ts';
import { isFlow, isReach, tally } from '../view/beacons.ts';
import { css, TINTS } from '../view/tints.ts';
import { nf } from './bits.tsx';

const ICONS: Record<string, typeof I.X> = {
  territory: I.Flag,
  veins: I.Pickaxe,
  needs: I.ListChecks,
  value: I.Star,
  standing: I.Gem,
  price: I.Euro,
  pollution: I.CloudFog,
  noise: I.Volume2,
  nuisance: I.Frown,
  danger: I.TriangleAlert,
  traffic: I.TrafficCone,
  rumour: I.MessageCircle,
  power: I.Zap,
  water: I.Droplets,
  gas: I.Fuel,
  underground: I.Construction,
  police: I.Shield,
  fire: I.Flame,
  health: I.HeartPulse,
  edu: I.School,
  study: I.GraduationCap,
  green: I.Trees,
  leisure: I.Drama,
  transit: I.Bus,
  faith: I.Church,
};
export const LAYERS: [string, string, typeof I.X][] = Object.entries(TINTS).map(([k, t]) => [k, t.name, ICONS[k]]);
const GROUPS: [string, (id: string) => boolean][] = [
  ['Zones d’action des services', isReach],
  ['Eau, gaz, électricité', (id) => isFlow(id) || id === 'underground'],
  ['La ville', (id) => !isFlow(id) && !isReach(id) && id !== 'underground'],
];
const Hues = ({ l }: { l: [string, string][] }) => (
  <ul class="hues">
    {l.map(([hue, name]) => (
      <li key={name}>
        <i style={{ background: hue }} />
        {name}
      </li>
    ))}
  </ul>
);
const Scale = ({ id }: { id: string }) => {
  const t = TINTS[id];
  return t.low ? (
    <p class="scale">
      <i style={{ background: `linear-gradient(90deg, ${css(t.from)}, ${css(t.to)})` }} />
      <span>{t.low}</span>
      <span>{t.high}</span>
    </p>
  ) : null;
};
/** What the colours of the layer mean, and what the town lacks. `brief`: only what fits beside the map. */
function Legend({ brief = false }: { brief?: boolean }) {
  const id = S.layerId,
    c = myCity(),
    flow = isFlow(id),
    reach = isReach(id);
  if (!TINTS[id]) return null;
  const n = (flow || reach) && c && S.layer ? tally(id, c.id) : null,
    [made, used] = isFlow(id) && c ? c[id] : [0, 0];
  return (
    <>
      {!brief && <p class="muted">{TINTS[id].tells}</p>}
      <Scale id={id} />
      {flow && !brief && (
        <Hues
          l={[
            ['#1f6fd0', 'Production'],
            ['#40c4ff', 'Réseau alimenté'],
            ['#787e86', 'Réseau vide'],
            ['#42b670', 'Bâtiment servi'],
            ['#f09628', 'Pas assez pour lui'],
            ['#d8342b', 'Pas raccordé'],
          ]}
        />
      )}
      {reach && !brief && (
        <Hues
          l={[
            [css(TINTS[id].to), 'Bâtiment qui rend le service'],
            ['#d8342b', 'Logement trop loin'],
          ]}
        />
      )}
      {id === 'veins' && <Hues l={VEIN_KEYS.map((k) => [VEINS[k].hue, VEINS[k].name])} />}
      {n && flow && (
        <p class={used > made || n.lacks ? 'state off' : 'state'}>
          {used > made
            ? `Il manque ${nf(used - made)} sur ${nf(used)} : construisez de quoi produire.`
            : n.lacks
              ? `Assez pour tous, mais ${nf(n.lacks)} bâtiment${n.lacks > 1 ? 's' : ''} sans rien : prolongez le réseau jusqu’à ${n.lacks > 1 ? 'eux' : 'lui'}.`
              : `${nf(used)} utilisés sur ${nf(made)} : tout le monde est servi.`}
        </p>
      )}
      {n && reach && (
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
/** The button of the bar, its panel, and the card that stays beside the map while a layer is on. */
export function LayerButton() {
  const [open, setOpen] = useState(false),
    on = S.layerId && TINTS[S.layerId] ? S.layerId : '',
    Icon = ICONS[on] ?? I.Layers;
  return (
    <>
      <button
        type="button"
        class={`lay ${on || open ? 'on' : ''}`}
        aria-expanded={open}
        aria-label="Calques"
        onClick={() => setOpen(!open)}
      >
        <I.Layers size={21} />
        <span>Calques</span>
      </button>
      {open && (
        <div class="pop">
          <header>
            <b>Calques</b>
            {on && (
              <button type="button" class="link" onClick={() => setLayer(on)}>
                Éteindre
              </button>
            )}
            <button type="button" class="x" aria-label="Fermer" onClick={() => setOpen(false)}>
              <I.X size={18} />
            </button>
          </header>
          <Legend />
          {GROUPS.map(([title, of]) => (
            <section key={title} class="layers">
              <h4>{title}</h4>
              <div class="chips">
                {LAYERS.filter(([k]) => of(k)).map(([k, name, Sign]) => (
                  <button
                    type="button"
                    key={k}
                    class={on === k ? 'on' : ''}
                    aria-pressed={on === k}
                    title={TINTS[k].tells}
                    onClick={() => setLayer(k)}
                  >
                    <i class="hue" style={{ background: css(TINTS[k].to) }}>
                      <Sign size={13} />
                    </i>
                    {name}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {on && !open && (
        <aside class="lit" aria-label={`Calque : ${TINTS[on].name}`}>
          <header>
            <button type="button" class="what" onClick={() => setOpen(true)}>
              <i class="hue" style={{ background: css(TINTS[on].to) }}>
                <Icon size={13} />
              </i>
              <b>{TINTS[on].name}</b>
            </button>
            <button type="button" class="x" aria-label="Éteindre le calque" onClick={() => setLayer(on)}>
              <I.X size={16} />
            </button>
          </header>
          <Legend brief />
        </aside>
      )}
    </>
  );
}
